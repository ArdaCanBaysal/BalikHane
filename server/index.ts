// Balıkhane çok oyunculu sunucusu: tek süreçte /api (HTTP JSON), /ws (WebSocket) ve isteğe bağlı statik dosyalar.
import { createReadStream, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { HttpError, makeAuth, type User } from './auth';
import { openDb } from './db';
import { handleFeedback } from './feedback';
import { makeSim } from './sim';
import { makeWorlds } from './worlds';

export interface ServerOptions { port?: number; host?: string; dbPath?: string; staticDir?: string; corsOrigin?: string; feedbackDir?: string }

const MAX_BODY = 8 * 1024;
const MAX_SAVE_BODY = 128 * 1024; // kayıt kodu birkaç KB; büyüme payı
const MAX_WS_MESSAGE = 4 * 1024;
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

function readJson(req: IncomingMessage, max = MAX_BODY): Promise<Record<string, unknown>> {
  return new Promise((ok, fail) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      // Fazlasını biriktirme; gövdeyi sonuna kadar akıt ki 413 yanıtı istemciye ulaşsın.
      if (size <= max) chunks.push(c);
    });
    req.on('error', fail);
    req.on('end', () => {
      if (size > max) return fail(new HttpError(413, 'İstek çok büyük'));
      if (!size) return ok({});
      try {
        const v: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error();
        ok(v as Record<string, unknown>);
      } catch { fail(new HttpError(400, 'Geçersiz JSON')); }
    });
  });
}

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

export function startServer(opts: ServerOptions = {}) {
  const db = openDb(opts.dbPath ?? resolve('server/data/balikhane.db'));
  const auth = makeAuth(db);
  const worlds = makeWorlds(db);
  const sim = makeSim(db, worlds);
  const staticRoot = opts.staticDir ? resolve(opts.staticDir) : null;

  async function api(req: IncomingMessage, res: ServerResponse, path: string) {
    const ip = req.socket.remoteAddress ?? '?';
    const m = req.method;
    if (m === 'POST' && path === '/api/register') return json(res, 201, await auth.register(await readJson(req), ip));
    if (m === 'POST' && path === '/api/login') return json(res, 200, await auth.login(await readJson(req), ip));

    // Geri bildirim: oturumsuz, yalnız bu yol (ekleme-yalnız JSONL, hız sınırlı)
    if (m === 'POST' && path === '/api/feedback') return json(res, 201, handleFeedback(req, await readJson(req), opts.feedbackDir));

    const user: User | null = auth.userFor(/^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]);
    if (!user) throw new HttpError(401, 'Oturum gerekli');
    if (path === '/api/worlds' && m === 'GET') return json(res, 200, { worlds: worlds.list(user) });
    if (path === '/api/worlds' && m === 'POST') return json(res, 201, { world: worlds.create(user, await readJson(req)) });
    if (path === '/api/worlds/join' && m === 'POST') {
      const world = worlds.join(user, await readJson(req));
      sim.membersChanged(world.id);
      return json(res, 200, { world });
    }
    const imp = /^\/api\/worlds\/([\w-]+)\/import$/.exec(path);
    if (imp && m === 'POST') {
      sim.importSave(imp[1], user, (await readJson(req, MAX_SAVE_BODY)).code);
      return json(res, 200, { ok: true });
    }
    const one = /^\/api\/worlds\/([\w-]+)(\/leave)?$/.exec(path);
    if (one && !one[2] && m === 'PATCH') {
      const world = worlds.update(user, one[1], await readJson(req));
      sim.enforce(one[1]);
      return json(res, 200, { world });
    }
    if (one && one[2] && m === 'POST') {
      const r = worlds.leave(user, one[1]);
      sim.forget(one[1], user.id, r.deleted);
      return json(res, 200, r);
    }
    throw new HttpError(404, 'Bulunamadı');
  }

  function serveStatic(req: IncomingMessage, res: ServerResponse, path: string) {
    if (!staticRoot || (req.method !== 'GET' && req.method !== 'HEAD')) return json(res, 404, { error: 'Bulunamadı' });
    let file: string;
    try {
      file = resolve(staticRoot, '.' + decodeURIComponent(path === '/' ? '/index.html' : path));
      if (!file.startsWith(staticRoot + sep) || !statSync(file).isFile()) throw new Error();
    } catch { return json(res, 404, { error: 'Bulunamadı' }); }
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).on('error', () => res.destroy()).pipe(res);
  }

  const server = createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    if (!path.startsWith('/api/')) return void serveStatic(req, res, path);
    if (opts.corsOrigin) {
      res.setHeader('access-control-allow-origin', opts.corsOrigin);
      res.setHeader('access-control-allow-headers', 'authorization, content-type');
      res.setHeader('access-control-allow-methods', 'GET, POST, PATCH');
      if (req.method === 'OPTIONS') return void res.writeHead(204).end();
    }
    api(req, res, path).catch((e: unknown) => {
      if (e instanceof HttpError) return json(res, e.status, { error: e.message });
      console.error('api hatası:', e);
      json(res, 500, { error: 'Sunucu hatası' });
    });
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_WS_MESSAGE });
  server.on('upgrade', (req, socket, head) => {
    const refuse = (status: string) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    socket.on('error', () => socket.destroy());
    let url: URL;
    try { url = new URL(req.url ?? '/', 'http://x'); } catch { return void refuse('400 Bad Request'); }
    if (url.pathname !== '/ws') return void refuse('404 Not Found');
    const user = auth.userFor(url.searchParams.get('token'));
    if (!user) return void refuse('401 Unauthorized');
    const id = url.searchParams.get('world') ?? '';
    if (!sim.mayEnter(id, user.id)) return void refuse('403 Forbidden');
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.on('error', () => ws.terminate());
      try { sim.connect(id, ws, user); } catch (e) { console.error('dünya açılamadı:', e); ws.close(1011); }
    });
  });

  return new Promise<{ port: number; close: () => Promise<void> }>((ok, fail) => {
    server.once('error', fail);
    server.listen(opts.port ?? 4180, opts.host ?? '127.0.0.1', () => {
      ok({
        port: (server.address() as AddressInfo).port,
        close: () => new Promise<void>((done) => {
          sim.close();
          wss.close();
          server.close(() => { db.close(); done(); });
          server.closeAllConnections();
          setTimeout(() => { for (const c of wss.clients) c.terminate(); }, 500).unref();
        }),
      });
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env;
  startServer({
    port: env.PORT ? Number(env.PORT) : 4180,
    host: env.HOST || '127.0.0.1',
    dbPath: env.DB_PATH || undefined,
    staticDir: env.STATIC_DIR || undefined,
    corsOrigin: env.CORS_ORIGIN || undefined,
  }).then((s) => {
    console.log(`balıkhane sunucusu: http://${env.HOST || '127.0.0.1'}:${s.port}`);
    let closing = false;
    const stop = () => {
      if (closing) return;
      closing = true;
      s.close().then(() => process.exit(0));
      setTimeout(() => process.exit(0), 3000).unref();
    };
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
  }, (e: unknown) => { console.error('sunucu başlatılamadı:', e); process.exit(1); });
}
