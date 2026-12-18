// Oyun içi "Bildir" düğmesinin uç noktası: POST /api/feedback. Kimlik doğrulama yok, ama yalnız bu yol ve
// yalnız JSONL'e ekleme yapar: gövde ≤8 KB, IP başına dakikada 3 istek, alanlar kırpılır.
import { appendFileSync, mkdirSync } from 'node:fs';
import type { IncomingMessage } from 'node:http';
import { join, resolve } from 'node:path';
import { HttpError, RateLimiter } from './auth';

export const FEEDBACK_MAX_TEXT = 1000;
const limiter = new RateLimiter(3, 60_000);

/** Ters vekil (Tailscale Funnel) arkasında gerçek istemci adresi: yalnız yerel bağlantıdan gelen X-Forwarded-For'a güvenilir. */
export function clientIp(req: IncomingMessage): string {
  const raw = req.socket.remoteAddress ?? '?';
  const local = raw === '127.0.0.1' || raw === '::1' || raw === '::ffff:127.0.0.1';
  const fwd = local ? String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() : '';
  return fwd || raw;
}

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max) : '');

/** Teknik bilgiyi sınırlı bir ağaç olarak kırpar (derinlik ≤3, dizi ≤12, metin ≤200). */
function trim(v: unknown, depth = 0): unknown {
  if (typeof v === 'string') return clean(v, 200);
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'boolean' || v === null) return v;
  if (depth >= 3) return null;
  if (Array.isArray(v)) return v.slice(0, 12).map((x) => trim(x, depth + 1));
  if (typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>).slice(0, 30)) out[clean(k, 40)] = trim(x, depth + 1);
    return out;
  }
  return null;
}

export function handleFeedback(req: IncomingMessage, body: Record<string, unknown>, dir = process.env.FEEDBACK_DIR ?? 'feedback') {
  const ip = clientIp(req);
  if (limiter.blocked(ip)) throw new HttpError(429, 'Çok sık gönderdin, bir dakika sonra tekrar dene');
  const kind = body.kind === 'oneri' ? 'oneri' : body.kind === 'hata' ? 'hata' : null;
  const text = clean(body.text, FEEDBACK_MAX_TEXT).trim();
  if (!kind) throw new HttpError(400, 'Tür hata ya da oneri olmalı');
  if (!text) throw new HttpError(400, 'Metin boş');
  limiter.hit(ip);
  const entry = { t: new Date().toISOString(), kind, text, info: trim(body.info) };
  const root = resolve(dir);
  mkdirSync(root, { recursive: true });
  appendFileSync(join(root, 'oneriler.jsonl'), JSON.stringify(entry) + '\n', { mode: 0o600 });
  return { ok: true };
}


