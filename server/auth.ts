// Kullanıcı adı + parola (scrypt), rastgele oturum token'ı, basit hız sınırı. Parola hiçbir yere loglanmaz.
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Db } from './db';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const SESSION_MS = 30 * 24 * 3600 * 1000;

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export interface User { id: number; username: string }

const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

function credentials(body: Record<string, unknown>) {
  const { username, password } = body;
  if (typeof username !== 'string' || !/^[\p{L}\p{N}_.-]{3,24}$/u.test(username)) throw new HttpError(400, 'Kullanıcı adı 3-24 karakter olmalı (harf, rakam, _ . -)');
  if (typeof password !== 'string' || password.length < 6 || password.length > 256) throw new HttpError(400, 'Parola 6-256 karakter olmalı');
  return { username, password };
}

/** Sabit pencereli sayaç; yalnızca bellekte. */
export class RateLimiter {
  private hits = new Map<string, { n: number; until: number }>();
  constructor(private max: number, private windowMs: number) {}
  blocked(key: string) {
    const h = this.hits.get(key);
    if (h && h.until <= Date.now()) { this.hits.delete(key); return false; }
    return !!h && h.n >= this.max;
  }
  hit(key: string) {
    const now = Date.now();
    if (this.hits.size > 10_000) for (const [k, v] of this.hits) if (v.until <= now) this.hits.delete(k);
    const h = this.hits.get(key);
    if (h && h.until > now) h.n++; else this.hits.set(key, { n: 1, until: now + this.windowMs });
  }
  clear(key: string) { this.hits.delete(key); }
}

export function makeAuth(db: Db) {
  const loginFails = new RateLimiter(8, 10 * 60_000);
  const registrations = new RateLimiter(20, 60 * 60_000);

  function newSession(user: User) {
    const token = randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(tokenHash(token), user.id, Date.now() + SESSION_MS);
    return { token, user };
  }

  return {
    async register(body: Record<string, unknown>, ip: string) {
      const { username, password } = credentials(body);
      if (registrations.blocked(ip)) throw new HttpError(429, 'Çok fazla kayıt denemesi, sonra tekrar dene');
      registrations.hit(ip);
      const salt = randomBytes(16);
      const hash = await scrypt(password, salt, 64);
      let id: number;
      try {
        id = Number(db.prepare('INSERT INTO users (username, salt, hash, created_at) VALUES (?, ?, ?, ?)')
          .run(username, salt.toString('hex'), hash.toString('hex'), Date.now()).lastInsertRowid);
      } catch (e) {
        if (String(e).includes('UNIQUE')) throw new HttpError(409, 'Bu kullanıcı adı alınmış');
        throw e;
      }
      return newSession({ id, username });
    },
    async login(body: Record<string, unknown>, ip: string) {
      const { username, password } = credentials(body);
      const key = `${ip}|${username.toLowerCase()}`;
      if (loginFails.blocked(key)) throw new HttpError(429, 'Çok fazla hatalı deneme, 10 dakika sonra tekrar dene');
      // Sayaç scrypt'ten önce artar: paralel denemeler sınırı aşamaz. Başarıda sıfırlanır.
      loginFails.hit(key);
      const row = db.prepare('SELECT id, username, salt, hash FROM users WHERE username = ?').get(username) as { id: number; username: string; salt: string; hash: string } | undefined;
      const got = await scrypt(password, row ? Buffer.from(row.salt, 'hex') : Buffer.alloc(16), 64);
      if (!row || !timingSafeEqual(got, Buffer.from(row.hash, 'hex'))) throw new HttpError(401, 'Kullanıcı adı veya parola yanlış');
      loginFails.clear(key);
      return newSession({ id: row.id, username: row.username });
    },
    userFor(token: string | null | undefined): User | null {
      if (!token) return null;
      const row = db.prepare('SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?')
        .get(tokenHash(token), Date.now()) as User | undefined;
      return row ? { id: row.id, username: row.username } : null;
    },
  };
}
