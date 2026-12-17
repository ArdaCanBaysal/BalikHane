// Uçtan uca test: gerçek HTTP + ws istemcileri, geçici DB, rastgele boş port.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import WebSocket from 'ws';
import { startServer } from './index';

const dir = mkdtempSync(join(tmpdir(), 'balikhane-test-'));
const dbPath = join(dir, 'test.db');
let srv = await startServer({ port: 0, dbPath, feedbackDir: join(dir, 'fb') });
let failures = 0;
function check(name: string, ok: boolean, detail: unknown = '') {
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${ok || detail === '' ? '' : ` -> ${JSON.stringify(detail)}`}`);
  if (!ok) failures++;
}
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function api(method: string, path: string, body?: unknown, token?: string) {
  const r = await fetch(`http://127.0.0.1:${srv.port}/api${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, body: (await r.json()) as any };
}

interface Client { ws: WebSocket; msgs: any[]; closed: Promise<number> }
function connect(world: string, token: string): Promise<Client | number> {
  return new Promise((ok, fail) => {
    const ws = new WebSocket(`ws://127.0.0.1:${srv.port}/ws?world=${world}&token=${token}`);
    const msgs: any[] = [];
    const closed = new Promise<number>((r) => ws.once('close', (code) => r(code)));
    ws.on('message', (d) => msgs.push(JSON.parse(String(d))));
    ws.once('open', () => ok({ ws, msgs, closed }));
    ws.once('unexpected-response', (req, res) => { req.destroy(); ok(res.statusCode!); });
    ws.on('error', fail);
  });
}
async function enter(world: string, token: string): Promise<Client> {
  const c = await connect(world, token);
  if (typeof c === 'number') throw new Error(`bağlantı reddedildi: ${c}`);
  return c;
}
async function until(c: Client, pred: (m: any) => boolean, ms = 4000): Promise<any> {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(25)) {
    const m = c.msgs.find(pred);
    if (m) return m;
  }
  return null;
}
function cmd(c: Client, name: string, ...args: unknown[]) {
  c.msgs.length = 0;
  c.ws.send(JSON.stringify({ t: 'cmd', name, args }));
}
async function leaveWs(c: Client) { c.ws.close(); await c.closed; await sleep(150); }
function sql(fn: (db: DatabaseSync) => void) {
  const db = new DatabaseSync(dbPath);
  try { fn(db); } finally { db.close(); }
}

try {
  console.log('hesap');
  const a = await api('POST', '/register', { username: 'oyuncuA', password: 'parola-a' });
  const b = await api('POST', '/register', { username: 'oyuncuB', password: 'parola-b' });
  const c = await api('POST', '/register', { username: 'oyuncuC', password: 'parola-c' });
  check('iki (+1) kullanıcı kaydı', a.status === 201 && b.status === 201 && c.status === 201);
  const [A, B, C] = [a, b, c].map((x) => x.body.token as string);
  check('aynı ad ikinci kez alınamaz', (await api('POST', '/register', { username: 'OYUNCUA', password: 'parola-x' })).status === 409);
  check('yanlış parola reddedilir', (await api('POST', '/login', { username: 'oyuncuA', password: 'yanlis-parola' })).status === 401);
  check('doğru parola ile giriş', (await api('POST', '/login', { username: 'oyuncuA', password: 'parola-a' })).status === 200);
  check('token olmadan liste reddedilir', (await api('GET', '/worlds')).status === 401);
  check('büyük gövde reddedilir', (await api('POST', '/login', { username: 'x'.repeat(20_000) })).status === 413);
  let last = 0;
  for (let i = 0; i < 10; i++) last = (await api('POST', '/login', { username: 'oyuncuC', password: 'yanlis-parola' })).status;
  check('giriş hız sınırı', last === 429);

  console.log('dünya ve üyelik');
  const made = await api('POST', '/worlds', { name: 'Test koyu' }, A);
  check('dünya oluşturma (varsayılan: sahip yokken açık)', made.status === 201 && made.body.world.sahipYokkenGirilebilir === true);
  const W = made.body.world.id as string;
  check('geçersiz davet kodu', (await api('POST', '/worlds/join', { code: 'yok' }, B)).status === 404);
  check('davet kodu ile katılım', (await api('POST', '/worlds/join', { code: made.body.world.inviteCode }, B)).status === 200);
  check('B dünyayı listesinde görür', (await api('GET', '/worlds', undefined, B)).body.worlds.some((w: any) => w.id === W));
  check('üye olmayan ws reddedilir', (await connect(W, C)) === 403);
  check('geçersiz token ws reddedilir', (await connect(W, 'sahte')) === 401);
  check('üye olmayan ayar değiştiremez', (await api('PATCH', `/worlds/${W}`, { name: 'x' }, C)).status === 404);
  check('sahip olmayan üye ayar değiştiremez', (await api('PATCH', `/worlds/${W}`, { name: 'x' }, B)).status === 403);

  console.log('komutlar ve anlık görüntü');
  sql((db) => {
    const row = db.prepare('SELECT shared_json FROM worlds WHERE id = ?').get(W) as { shared_json: string };
    db.prepare('UPDATE worlds SET shared_json = ? WHERE id = ?').run(JSON.stringify({ ...JSON.parse(row.shared_json), coins: 1_000_000 }), W);
  });
  let ca = await enter(W, A);
  let cb = await enter(W, B);
  check('ilk snap ortak + kişisel içerir', !!(await until(cb, (m) => m.t === 'snap' && m.shared.coins === 1_000_000 && m.personal)));
  cmd(ca, 'buyBucket');
  const seenByA = await until(ca, (m) => m.t === 'snap' && m.personal && m.shared.bucket === 1);
  check('A komut sonrası snap alır', !!seenByA);
  const seenByB = await until(cb, (m) => m.t === 'snap' && m.shared.bucket === 1);
  check("A'nın satın alması B'nin snap'ine yansır", !!seenByB && seenByB.shared.coins < 1_000_000);
  check('players iki oyuncuyu içerir', !!(await until(cb, (m) => m.t === 'snap' && m.players.length === 2)));
  cmd(ca, 'catchFish', { level: 1, z: 0, clean: false, off: 0, toHold: false });
  check("A'nın tuttuğu balık A'nın kovasında", !!(await until(ca, (m) => m.t === 'snap' && m.personal?.kova['1|0|r|0'] === 1)));
  cmd(cb, 'escaped');
  check("B'nin kovası ayrı (boş)", !!(await until(cb, (m) => m.t === 'snap' && m.personal && Object.keys(m.personal.kova).length === 0)));
  cmd(cb, 'setRule', { rawBelow: 3 });
  check('beyaz listedeki nesne argümanı uygulanır', !!(await until(ca, (m) => m.t === 'snap' && m.shared.rail.rawBelow === 3)));
  for (const [label, name, args] of [
    ['listede olmayan komut', 'constructor', []],
    ['yanlış argüman tipi', 'buyMat', ['wood', 'çok']],
    ['fazla argüman', 'buyBucket', [1]],
    ['setRule ile başka alan', 'setRule', [{ machines: 99 }]],
    ['classUp ile başka alan', 'classUp', ['fisher', 'n']],
  ] as const) {
    cmd(ca, name, ...args);
    check(`${label} reddedilir`, !!(await until(ca, (m) => m.t === 'reject' && m.reason === 'gecersiz')));
  }
  cmd(cb, 'migrate');
  check('göç yalnızca sahibe açık', !!(await until(cb, (m) => m.t === 'reject' && m.reason === 'yalniz-sahip')));
  const t0 = (await until(ca, (m) => m.t === 'snap'))?.shared.day.t ?? -1;
  check('sunucu ekonomiyi çalıştırıyor (gün saati ilerler)', !!(await until(ca, (m) => m.t === 'snap' && m.shared.day.t > t0 + 0.5)));

  console.log('sahip yokken');
  await leaveWs(ca);
  check('açıkken: sahip bağlı değilken B içeride kalır', cb.ws.readyState === WebSocket.OPEN);
  await leaveWs(cb);
  cb = await enter(W, B);
  check('açıkken: sahip bağlı değilken B girebilir', cb.ws.readyState === WebSocket.OPEN);
  ca = await enter(W, A);
  check('sahip ayarı kapatır', (await api('PATCH', `/worlds/${W}`, { sahipYokkenGirilebilir: false }, A)).status === 200);
  check('kapalıyken: sahip bağlıysa B kalır', cb.ws.readyState === WebSocket.OPEN);
  ca.ws.close();
  check('kapalıyken: sahip çıkınca B çıkarılır', (await cb.closed) === 4003);
  await sleep(150);
  check('kapalıyken: sahip bağlı değilken B giremez', (await connect(W, B)) === 403);
  ca = await enter(W, A);
  cb = await enter(W, B);
  check('kapalıyken: sahip bağlanınca B girebilir', cb.ws.readyState === WebSocket.OPEN);

  console.log('yeniden başlatma');
  cmd(ca, 'buyBucket');
  check('kapanış öncesi durum', !!(await until(ca, (m) => m.t === 'snap' && m.shared.bucket === 2)));
  await srv.close();
  srv = await startServer({ port: 0, dbPath, feedbackDir: join(dir, 'fb') });
  ca = await enter(W, A);
  const back = await until(ca, (m) => m.t === 'snap' && m.personal);
  check('yeniden başlayınca ortak durum korunur', back?.shared.bucket === 2 && back?.shared.rail.rawBelow === 3, back?.shared.bucket);
  check('yeniden başlayınca kişisel durum korunur', back?.personal.kova['1|0|r|0'] === 1, back?.personal);
  check('ayar korunur', (await api('GET', '/worlds', undefined, A)).body.worlds[0].sahipYokkenGirilebilir === false);

  console.log('uyku ve çevrimdışı hesap');
  await leaveWs(ca);
  await srv.close();
  sql((db) => { db.prepare('UPDATE worlds SET last_active = ? WHERE id = ?').run(Date.now() - 3600_000, W); });
  srv = await startServer({ port: 0, dbPath, feedbackDir: join(dir, 'fb') });
  ca = await enter(W, A);
  const woke = await until(ca, (m) => m.t === 'snap' && m.personal);
  check('uyanışta geçen süre simüle edilir', woke && (woke.shared.day.t !== back.shared.day.t || woke.shared.day.n > back.shared.day.n), [back?.shared.day, woke?.shared.day]);

  console.log('geri bildirim');
  const fb = await api('POST', '/feedback', { kind: 'hata', text: 'deneme\u0000 mesajı', info: { v: 1, coins: 5, deep: { a: { b: { c: 1 } } } } });
  check('oturumsuz gönderilir', fb.status === 201, fb);
  const line = JSON.parse(readFileSync(join(dir, 'fb', 'oneriler.jsonl'), 'utf8').trim().split('\n')[0]);
  check('JSONL satırı yazıldı, kontrol karakteri temizlendi', line.kind === 'hata' && line.text === 'deneme mesajı' && line.info.coins === 5, line);
  check('geçersiz tür reddedilir', (await api('POST', '/feedback', { kind: 'x', text: 'a' })).status === 400);
  check('boş metin reddedilir', (await api('POST', '/feedback', { kind: 'oneri', text: '   ' })).status === 400);
  check('1000+ karakter kırpılır', (await api('POST', '/feedback', { kind: 'oneri', text: 'a'.repeat(3000) })).status === 201 && JSON.parse(readFileSync(join(dir, 'fb', 'oneriler.jsonl'), 'utf8').trim().split('\n')[1]).text.length === 1000);
  check('8 KB üstü reddedilir', (await api('POST', '/feedback', { kind: 'hata', text: 'x', info: { s: 'y'.repeat(9000) } })).status === 413);
  check('üçüncü kabul edilir', (await api('POST', '/feedback', { kind: 'hata', text: 'üçüncü' })).status === 201);
  check('dakikada 3 istek sınırı (dördüncü 429)', (await api('POST', '/feedback', { kind: 'hata', text: 'dördüncü' })).status === 429);
  check('başka uç yolları kapalı kalır (kimlik gerekir)', (await api('GET', '/worlds')).status === 401);

  console.log('ayrılma');
  cb = await enter(W, B);
  check('B ayrılır', (await api('POST', `/worlds/${W}/leave`, {}, B)).status === 200);
  check('ayrılan üyenin bağlantısı kapanır', (await cb.closed) === 4001);
  check('ayrılan üye tekrar giremez', (await connect(W, B)) === 403);
  check('son üye ayrılınca dünya silinir', (await api('POST', `/worlds/${W}/leave`, {}, A)).body.deleted === true);
} catch (e) {
  console.error(e);
  failures++;
} finally {
  await srv.close().catch(() => {});
  rmSync(dir, { recursive: true, force: true });
}
console.log(failures ? `\n${failures} test BAŞARISIZ` : '\ntüm testler geçti');
process.exit(failures ? 1 : 0);
