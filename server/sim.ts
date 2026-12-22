// Dünyaların bellekteki hali: saniyelik tick, periyodik kayıt, boşta uyku ve uyanınca çevrimdışı hesap.
import type { WebSocket } from 'ws';
import { act, hooks } from '../src/game/actions';
import { BAITS } from '../src/data/balance';
import { advanceAway } from '../src/game/away';
import { decodeSave } from '../src/game/code';
import { boatSpeed } from '../src/game/logic';
import { tick } from '../src/game/tick';
import {
  boardBoat, boatSnapshot, captainDisconnected, freshBoatSession, isAtBoatDock, leaveBoat,
  mayCastFromBoat, startBoatHook, steerBoat,
} from './boat';
import { suEngel } from '../src/three/tekneFizik';
import { HttpError, type User } from './auth';
import { parseCommand, runCommand } from './commands';
import { transaction, type Db } from './db';
import {
  composeGame, freshPersonal, limitForServer, loadPersonal, loadShared, splitGame, toParts,
  type Personal, type Shared,
} from './split';
import type { Worlds } from './worlds';

// Sunucuda ses, bildirim ve tarayıcı kaydı yok.
Object.assign(hooks, {
  toast: () => {}, sfx: () => {}, upgrade: () => {}, boss: () => {}, sell: () => {}, changed: () => {}, persist: () => {},
} satisfies typeof hooks);

interface Room {
  id: string;
  shared: Shared;
  personals: Map<number, Personal>;
  conns: Map<WebSocket, User>;
  members: { id: number; name: string }[];
  /** Bağlı oyuncuların son duruşu [x, y, z, yön]; yalnızca bellekte, diske yazılmaz. */
  poses: Map<number, number[]>;
  posDirty: boolean;
  seq: number;
  lastTick: number;
  boat: ReturnType<typeof freshBoatSession>;
  /** Uykudayken: dünyanın en son simüle edildiği an. */
  lastActive: number;
}

export const CLOSE = { left: 4001, ownerAway: 4003, full: 4004, shutdown: 1001 } as const;
export const MAX_PLAYERS = 8;
const POS_EVERY_MS = 100;

export function makeSim(db: Db, worlds: Worlds, saveEveryMs = 12_000) {
  // Yüklenen dünya bellekte kalır; bağlantısı olmayan oda tick almaz (uykuda).
  const rooms = new Map<string, Room>();

  function load(id: string): Room {
    let room = rooms.get(id);
    if (!room) {
      const row = worlds.get(id);
      if (!row) throw new Error('dünya yok');
      room = { id, shared: loadShared(row.shared_json), personals: new Map(), conns: new Map(), members: membersOf(id), poses: new Map(), posDirty: false, seq: 0, lastTick: 0, boat: freshBoatSession(), lastActive: row.last_active };
      rooms.set(id, room);
    }
    return room;
  }

  function membersOf(id: string) {
    return db.prepare('SELECT u.id, u.username AS name FROM members m JOIN users u ON u.id = m.user_id WHERE m.world_id = ? ORDER BY m.rowid').all(id) as { id: number; name: string }[];
  }

  function personalOf(room: Room, userId: number): Personal {
    let p = room.personals.get(userId);
    if (!p) {
      const row = db.prepare('SELECT personal_json FROM members WHERE world_id = ? AND user_id = ?').get(room.id, userId) as { personal_json: string | null } | undefined;
      p = loadPersonal(row?.personal_json ?? null, room.shared);
      room.personals.set(userId, p);
    }
    return p;
  }

  function save(room: Room) {
    const now = Date.now();
    if (room.conns.size) room.lastActive = now;
    transaction(db, () => {
      db.prepare('UPDATE worlds SET shared_json = ?, updated_at = ?, last_active = ? WHERE id = ?').run(JSON.stringify(room.shared), now, room.lastActive, room.id);
      const up = db.prepare('UPDATE members SET personal_json = ? WHERE world_id = ? AND user_id = ?');
      for (const [userId, p] of room.personals) up.run(JSON.stringify(p), room.id, userId);
    });
  }

  function players(room: Room) {
    const seen = new Map<number, { id: number; name: string }>();
    for (const u of room.conns.values()) seen.set(u.id, { id: u.id, name: u.username });
    return [...seen.values()];
  }

  function snap(room: Room, ws: WebSocket, user: User, withPersonal: boolean, reset = false) {
    if (ws.readyState !== ws.OPEN) return;
    ws.send(JSON.stringify({
      t: 'snap', shared: room.shared, players: players(room), members: room.members, boat: boatSnapshot(room.boat), seq: ++room.seq, ...(reset ? { reset } : {}),
      ...(withPersonal ? { personal: personalOf(room, user.id) } : {}),
    }));
  }

  function broadcastBoat(room: Room, event?: { type: string; userId: number }) {
    const data = JSON.stringify({ t: 'boat', boat: boatSnapshot(room.boat), ...(event ? { event } : {}) });
    for (const ws of room.conns.keys()) if (ws.readyState === ws.OPEN) ws.send(data);
  }

  function refundHooks(room: Room, userIds: number[]) {
    for (const id of userIds) {
      const hook = room.boat.hooks.get(id);
      const bait = hook?.bait ? BAITS.find((b) => b.id === hook.bait)?.id : undefined;
      if (bait) {
        const personal = personalOf(room, id);
        personal.bait.counts[bait] = (personal.bait.counts[bait] ?? 0) + 1;
        if (personal.bait.selected === 'yemsiz') personal.bait.selected = bait;
      }
      room.boat.hooks.delete(id);
      room.boat.recovered.add(id);
    }
    return userIds;
  }

  function notifyRecoveredHooks(room: Room, userIds: number[]) {
    for (const id of userIds) {
      for (const [ws, user] of room.conns) if (user.id === id) snap(room, ws, user, true);
      broadcastBoat(room, { type: 'hookRecovered', userId: id });
    }
  }

  function boatMessage(room: Room, ws: WebSocket, user: User, msg: Record<string, unknown>) {
    const fail = (reason: string) => ws.send(JSON.stringify({ t: 'reject', name: 'boat', reason }));
    if (!room.conns.has(ws) || !mayEnter(room.id, user.id)) return fail('yetki');
    let recovered: number[] = [];
    if (msg.action === 'board') {
      const p = room.poses.get(user.id);
      const atDock = !!p && isAtBoatDock(p[0], p[2], room.boat.position);
      const reason = boardBoat(room.boat, user.id, room.shared.boat.hull, atDock);
      if (reason) return fail(reason);
    } else if (msg.action === 'leave') {
      const hadHook = room.boat.hooks.has(user.id);
      const reason = leaveBoat(room.boat, user.id);
      if (reason) return fail(reason);
      if (hadHook) {
        recovered = refundHooks(room, [user.id]);
        room.boat.recovered.delete(user.id);
      }
    } else if (msg.action === 'steer' && typeof msg.x === 'number' && typeof msg.z === 'number') {
      const personal = personalOf(room, user.id);
      const speed = boatSpeed(composeGame(room.shared, personal));
      const su = room.boat.position; // karaya ya da iskeleye giren konum kabul edilmez (tekne zaten oradaysa çıkabilsin)
      if (suEngel(msg.x, msg.z) > 0 && suEngel(su.x, su.z) === 0) return fail('gecersiz');
      const result = steerBoat(room.boat, user.id, msg.x, msg.z, speed, Date.now());
      if (typeof result === 'string') return fail(result);
      recovered = refundHooks(room, result);
    } else return fail('gecersiz');
    broadcastBoat(room);
    notifyRecoveredHooks(room, recovered);
  }

  /** Her alıcıya kendisi dışındaki oyuncuların duruşları. */
  function sendPoses(room: Room) {
    room.posDirty = false;
    const all = players(room).flatMap((u) => {
      const p = room.poses.get(u.id);
      if (!p) return [];
      const pe = personalOf(room, u.id), hat = pe.hat;
      return [{
        ...u,
        hat: room.shared.meta.hats.includes(hat) ? hat : room.shared.meta.hats[0],
        outfit: pe.outfit,
        rodSkin: room.shared.meta.rodSkins.includes(pe.rodSkin) ? pe.rodSkin : 'klasik',
        wardrobe: pe.wardrobeEquipped,
        p,
      }];
    });
    for (const [ws, u] of room.conns) {
      if (ws.readyState === ws.OPEN) ws.send(JSON.stringify({ t: 'pos', players: all.filter((x) => x.id !== u.id) }));
    }
  }

  function pose(room: Room, ws: WebSocket, user: User, p: unknown) {
    if (!room.conns.has(ws) || !Array.isArray(p) || p.length !== 4) return;
    if (!p.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 10_000)) return;
    room.poses.set(user.id, p as number[]);
    room.posDirty = true;
  }

  function mayEnter(id: string, userId: number): boolean {
    const row = worlds.get(id);
    if (!row || !worlds.isMember(id, userId)) return false;
    if (row.open_when_away || row.owner === userId) return true;
    const room = rooms.get(id);
    return !!room && [...room.conns.values()].some((u) => u.id === row.owner);
  }

  /** Artık içeride olmaması gerekenleri çıkarır (sahip gitti, ayar kapandı, üye ayrıldı). */
  function enforce(id: string) {
    const room = rooms.get(id);
    if (!room) return;
    for (const [ws, u] of room.conns) {
      if (mayEnter(id, u.id)) continue;
      const code = worlds.isMember(id, u.id) ? CLOSE.ownerAway : CLOSE.left;
      drop(room, ws);
      ws.close(code);
    }
  }

  function drop(room: Room, ws: WebSocket) {
    const user = room.conns.get(ws);
    if (!user) return;
    const clearForeman = () => {
      const personal = room.personals.get(user.id);
      if (personal) personal.workerAssist = { kind: null, left: 0 };
    };
    room.conns.delete(ws);
    if (![...room.conns.values()].some((u) => u.id === user.id)) {
      clearForeman();
      room.poses.delete(user.id);
      room.posDirty = true;
      const wasOnBoat = room.boat.passengers.includes(user.id);
      const recovered = refundHooks(room, captainDisconnected(room.boat, user.id));
      if (wasOnBoat) broadcastBoat(room);
      notifyRecoveredHooks(room, recovered);
    }
    if (room.conns.size === 0) { save(room); room.poses.clear(); return; } // son kişi: kaydet, uykuya geç
    enforce(room.id);
  }

  function command(room: Room, ws: WebSocket, user: User, msg: { name?: unknown; args?: unknown }) {
    const reject = (reason: string) => ws.send(JSON.stringify({ t: 'reject', name: typeof msg.name === 'string' ? msg.name.slice(0, 64) : null, reason }));
    if (!room.conns.has(ws) || !mayEnter(room.id, user.id)) return reject('yetki');
    const cmd = parseCommand(msg.name, msg.args);
    if (!cmd) return reject('gecersiz');
    const personal = personalOf(room, user.id);
    const g = composeGame(room.shared, personal);
    const rejectPersonal = (reason: string) => {
      reject(reason);
      for (const [c, u] of room.conns) if (u.id === user.id) snap(room, c, u, true);
    };
    if (cmd.name === 'consumeBait' && room.boat.passengers.includes(user.id) && !mayCastFromBoat(room.boat, user.id)) {
      return rejectPersonal('uygulanamadi');
    }
    if (cmd.name === 'catchFish') {
      const caught = cmd.args[0] as { toHold: boolean };
      const aboard = room.boat.passengers.includes(user.id);
      if ((caught.toHold && !aboard) || (aboard && room.boat.moving && room.boat.captain !== user.id) || room.boat.recovered.delete(user.id)) {
        return rejectPersonal('uygulanamadi');
      }
    }

    if (cmd.name === 'migrate') {
      if (worlds.get(room.id)?.owner !== user.id) return reject('yalniz-sahip');
      const ng = act.migrate(g);
      if (!ng) return reject('uygulanamadi');
      room.shared = toParts(ng).shared;
      // Göç turu herkes için sıfırlar; şapka, ayarlar ve öğretici durumu kişide kalır.
      const members = db.prepare('SELECT user_id FROM members WHERE world_id = ?').all(room.id) as { user_id: number }[];
      for (const { user_id } of members) {
        const old = personalOf(room, user_id);
        room.personals.set(user_id, { ...freshPersonal(), hat: old.hat, settings: old.settings, tutorialSeen: old.tutorialSeen });
      }
      save(room);
      for (const [c, u] of room.conns) snap(room, c, u, true);
      return;
    }

    let result: unknown;
    try {
      result = runCommand(g, cmd);
    } catch (e) {
      console.error(`komut hatası (${cmd.name}):`, e);
      return reject('hata');
    }
    splitGame(g, room.shared, personal);
    if (cmd.name === 'consumeBait' && room.boat.passengers.includes(user.id)) {
      const bait = typeof result === 'object' && result !== null && 'id' in result && typeof result.id === 'string' && result.id !== 'yemsiz' ? result.id : null;
      const reason = startBoatHook(room.boat, user.id, bait);
      if (reason) return reject('uygulanamadi');
    }
    if (cmd.name === 'catchFish' || cmd.name === 'escaped' || cmd.name === 'weird') room.boat.hooks.delete(user.id);
    if (cmd.name === 'stormLoss' && room.boat.passengers.includes(user.id)) {
      for (const id of room.boat.passengers) {
        if (id === user.id) continue;
        const other = personalOf(room, id);
        const otherGame = composeGame(room.shared, other);
        act.stormLoss(otherGame);
        splitGame(otherGame, room.shared, other);
      }
      for (const [c, u] of room.conns) snap(room, c, u, true);
      return;
    }
    if (cmd.name === 'setHat' || cmd.name === 'setOutfit' || cmd.name === 'setWardrobeItem' || cmd.name === 'setRodSkin') room.posDirty = true;
    if (result === false) reject('uygulanamadi');
    // Aynı kullanıcının bütün sekmeleri kişisel durumu alır; diğerleri saniyelik yayını bekler.
    for (const [c, u] of room.conns) if (u.id === user.id) snap(room, c, u, true);
  }

  const tickTimer = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (!room.conns.size) continue;
      let left = (now - room.lastTick) / 1000;
      room.lastTick = now;
      const g = composeGame(room.shared, freshPersonal());
      const online = [...new Set([...room.conns.values()].map((u) => u.id))];
      for (; left > 0;) {
        const dt = Math.min(1, left);
        const foremen = online.map((id) => personalOf(room, id).workerAssist);
        tick(g, dt, undefined, false, false, foremen);
        for (const id of online) {
          const assist = personalOf(room, id).workerAssist;
          assist.left = Math.max(0, assist.left - dt);
          if (assist.left === 0) assist.kind = null;
        }
        left -= dt;
      }
      g.seen = now;
      splitGame(g, room.shared, freshPersonal());
      for (const [ws, u] of room.conns) snap(room, ws, u, false);
    }
  }, 1000);

  const posTimer = setInterval(() => {
    for (const room of rooms.values()) if (room.posDirty && room.conns.size) sendPoses(room);
  }, POS_EVERY_MS);

  const saveTimer = setInterval(() => {
    for (const room of rooms.values()) if (room.conns.size) save(room);
  }, saveEveryMs);

  /** Tek oyunculu kayıt kodunu dünyaya yükler (yalnız sahip). Eski hal world_backups'a yedeklenir. */
  function importSave(id: string, user: User, code: unknown) {
    const row = worlds.get(id);
    if (!row || !worlds.isMember(id, user.id)) throw new HttpError(404, 'Dünya bulunamadı');
    if (row.owner !== user.id) throw new HttpError(403, 'Kayıt kodunu yalnızca dünya sahibi yükleyebilir');
    const r = decodeSave(typeof code === 'string' ? code : '');
    if (!r.game) throw new HttpError(400, r.error);
    const next = toParts(limitForServer(r.game));
    const room = load(id);
    const owner = personalOf(room, user.id);
    save(room);
    transaction(db, () => {
      db.prepare(`INSERT INTO world_backups (world_id, created_at, shared_json, members_json)
        SELECT w.id, ?, w.shared_json, (SELECT json_group_array(json_object('user_id', user_id, 'personal_json', personal_json)) FROM members WHERE world_id = w.id) FROM worlds w WHERE w.id = ?`).run(Date.now(), id);
      db.prepare('DELETE FROM world_backups WHERE world_id = ? AND id NOT IN (SELECT id FROM world_backups WHERE world_id = ? ORDER BY id DESC LIMIT 5)').run(id, id);
    });
    room.shared = next.shared;
    // ses/grafik ve öğretici cihaza ait; diğer üyelerin kişisel durumuna dokunulmaz
    room.personals.set(user.id, { ...next.personal, settings: owner.settings, tutorialSeen: owner.tutorialSeen });
    room.lastActive = room.lastTick = Date.now();
    save(room);
    for (const [c, u] of room.conns) snap(room, c, u, true, true);
  }

  return {
    mayEnter, enforce, importSave,
    membersChanged(id: string) {
      const room = rooms.get(id);
      if (room) room.members = membersOf(id);
    },
    connect(id: string, ws: WebSocket, user: User) {
      const room = load(id);
      // Aynı kullanıcının ikinci sekmesi yeni oyuncu sayılmaz.
      const inside = players(room);
      if (inside.length >= MAX_PLAYERS && !inside.some((p) => p.id === user.id)) return ws.close(CLOSE.full);
      room.members = membersOf(id);
      room.posDirty = true;
      if (!room.conns.size) {
        const g = composeGame(room.shared, freshPersonal());
        if (advanceAway(g, (Date.now() - room.lastActive) / 1000)) splitGame(g, room.shared, freshPersonal());
        room.lastTick = room.lastActive = Date.now();
      }
      room.conns.set(ws, user);
      ws.on('close', () => drop(room, ws));
      ws.on('message', (data, isBinary) => {
        let msg: unknown;
        try { msg = isBinary ? null : JSON.parse(String(data)); } catch { msg = null; }
        if (typeof msg === 'object' && msg !== null && (msg as { t?: unknown }).t === 'pos') return pose(room, ws, user, (msg as { p?: unknown }).p);
        if (typeof msg === 'object' && msg !== null && (msg as { t?: unknown }).t === 'boat') return boatMessage(room, ws, user, msg as Record<string, unknown>);
        if (typeof msg !== 'object' || msg === null || (msg as { t?: unknown }).t !== 'cmd') {
          ws.send(JSON.stringify({ t: 'reject', name: null, reason: 'gecersiz' }));
          return;
        }
        command(room, ws, user, msg);
      });
      snap(room, ws, user, true);
    },
    /** Üyelik silinmeden önce bellekteki kişisel durumu unut. */
    forget(id: string, userId: number, deleted: boolean) {
      const room = rooms.get(id);
      if (!room) return;
      room.personals.delete(userId);
      room.members = membersOf(id);
      enforce(id);
      if (deleted) rooms.delete(id);
    },
    close() {
      clearInterval(tickTimer);
      clearInterval(posTimer);
      clearInterval(saveTimer);
      for (const room of rooms.values()) {
        if (room.conns.size) save(room);
        const open = [...room.conns.keys()];
        room.conns.clear();
        for (const ws of open) ws.close(CLOSE.shutdown);
      }
      rooms.clear();
    },
  };
}
