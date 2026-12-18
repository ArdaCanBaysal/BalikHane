// Dünya üyelikleri: oluştur, listele, katıl, ayar değiştir, ayrıl.
import { randomBytes } from 'node:crypto';
import { HttpError, RateLimiter, type User } from './auth';
import { transaction, type Db, type WorldRow } from './db';
import { freshShared } from './split';

export interface WorldInfo { id: string; name: string; owner: boolean; inviteCode: string; sahipYokkenGirilebilir: boolean; lastActive: number }

const info = (w: WorldRow, user: User): WorldInfo => ({
  id: w.id, name: w.name, owner: w.owner === user.id, inviteCode: w.invite_code,
  sahipYokkenGirilebilir: !!w.open_when_away, lastActive: w.last_active,
});

function checkName(v: unknown): string {
  const name = typeof v === 'string' ? v.trim() : '';
  if (name.length < 1 || name.length > 48) throw new HttpError(400, 'Dünya adı 1-48 karakter olmalı');
  return name;
}
function checkOpen(v: unknown): boolean {
  if (typeof v !== 'boolean') throw new HttpError(400, 'sahipYokkenGirilebilir true/false olmalı');
  return v;
}

export function makeWorlds(db: Db) {
  const badCodes = new RateLimiter(15, 10 * 60_000);
  const get = (id: string) => db.prepare('SELECT * FROM worlds WHERE id = ?').get(id) as unknown as WorldRow | undefined;
  const isMember = (id: string, userId: number) => !!db.prepare('SELECT 1 FROM members WHERE world_id = ? AND user_id = ?').get(id, userId);
  const forMember = (id: string, user: User): WorldRow => {
    const w = get(id);
    if (!w || !isMember(id, user.id)) throw new HttpError(404, 'Dünya bulunamadı');
    return w;
  };

  return {
    get, isMember,
    list(user: User): WorldInfo[] {
      const rows = db.prepare('SELECT w.* FROM worlds w JOIN members m ON m.world_id = w.id WHERE m.user_id = ? ORDER BY w.updated_at DESC').all(user.id) as unknown as WorldRow[];
      return rows.map((w) => info(w, user));
    },
    create(user: User, body: Record<string, unknown>): WorldInfo {
      const name = checkName(body.name);
      const open = body.sahipYokkenGirilebilir === undefined ? true : checkOpen(body.sahipYokkenGirilebilir);
      const id = randomBytes(9).toString('base64url');
      const now = Date.now();
      transaction(db, () => {
        db.prepare('INSERT INTO worlds (id, name, owner, invite_code, open_when_away, shared_json, updated_at, last_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          .run(id, name, user.id, randomBytes(9).toString('base64url'), open ? 1 : 0, JSON.stringify(freshShared()), now, now);
        db.prepare('INSERT INTO members (world_id, user_id) VALUES (?, ?)').run(id, user.id);
      });
      return info(get(id)!, user);
    },
    join(user: User, body: Record<string, unknown>): WorldInfo {
      const code = body.code;
      if (typeof code !== 'string' || !code) throw new HttpError(400, 'Davet kodu gerekli');
      const key = String(user.id);
      if (badCodes.blocked(key)) throw new HttpError(429, 'Çok fazla hatalı kod, sonra tekrar dene');
      const w = db.prepare('SELECT * FROM worlds WHERE invite_code = ?').get(code.trim()) as unknown as WorldRow | undefined;
      if (!w) { badCodes.hit(key); throw new HttpError(404, 'Davet kodu geçersiz'); }
      db.prepare('INSERT OR IGNORE INTO members (world_id, user_id) VALUES (?, ?)').run(w.id, user.id);
      return info(w, user);
    },
    update(user: User, id: string, body: Record<string, unknown>): WorldInfo {
      const w = forMember(id, user);
      if (w.owner !== user.id) throw new HttpError(403, 'Ayarları yalnızca dünya sahibi değiştirebilir');
      const name = body.name === undefined ? w.name : checkName(body.name);
      const open = body.sahipYokkenGirilebilir === undefined ? !!w.open_when_away : checkOpen(body.sahipYokkenGirilebilir);
      db.prepare('UPDATE worlds SET name = ?, open_when_away = ? WHERE id = ?').run(name, open ? 1 : 0, id);
      return info(get(id)!, user);
    },
    /** Sahip ayrılırsa sahiplik en eski üyeye geçer; son üye ayrılırsa dünya silinir. */
    leave(user: User, id: string): { deleted: boolean } {
      const w = forMember(id, user);
      return transaction(db, () => {
        db.prepare('DELETE FROM members WHERE world_id = ? AND user_id = ?').run(id, user.id);
        const next = db.prepare('SELECT user_id FROM members WHERE world_id = ? ORDER BY rowid LIMIT 1').get(id) as { user_id: number } | undefined;
        if (!next) { db.prepare('DELETE FROM worlds WHERE id = ?').run(id); return { deleted: true }; }
        if (w.owner === user.id) db.prepare('UPDATE worlds SET owner = ? WHERE id = ?').run(next.user_id, id);
        return { deleted: false };
      });
    },
  };
}

export type Worlds = ReturnType<typeof makeWorlds>;
