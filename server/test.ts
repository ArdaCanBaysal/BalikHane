// Uçtan uca test: gerçek HTTP + ws istemcileri, geçici DB, rastgele boş port.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import WebSocket from 'ws';
import { startServer } from './index';
import { BAITS, MASTERY_MAX } from '../src/data/balance';
import { SPOT } from '../src/three/layout';
import { passengerCapacity } from './boat';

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
function boatCmd(c: Client, action: string, args: Record<string, unknown> = {}) {
  c.msgs.length = 0;
  c.ws.send(JSON.stringify({ t: 'boat', action, ...args }));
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
  const d = await api('POST', '/register', { username: 'oyuncuD', password: 'parola-d' });
  check('dört kullanıcı kaydı', a.status === 201 && b.status === 201 && c.status === 201 && d.status === 201);
  const [A, B, C, D] = [a, b, c, d].map((x) => x.body.token as string);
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

  console.log('ortak gemi sunucu kuralları');
  check('gövde kapasitesi 2/3/4/6', [1, 2, 3, 4].map(passengerCapacity).join('/') === '2/3/4/6');
  const madeBoat = await api('POST', '/worlds', { name: 'Gemi test' }, A);
  const boatWorld = madeBoat.body.world.id as string;
  for (const token of [B, C, D]) await api('POST', '/worlds/join', { code: madeBoat.body.world.inviteCode }, token);
  sql((db) => {
    const row = db.prepare('SELECT shared_json FROM worlds WHERE id = ?').get(boatWorld) as { shared_json: string };
    const shared = JSON.parse(row.shared_json);
    shared.boat.hull = 1;
    shared.coins = 1_000_000;
    db.prepare('UPDATE worlds SET shared_json = ? WHERE id = ?').run(JSON.stringify(shared), boatWorld);
  });
  let ba = await enter(boatWorld, A), bb = await enter(boatWorld, B);
  const bc = await enter(boatWorld, C), bd = await enter(boatWorld, D);
  for (const client of [ba, bb, bc, bd]) client.ws.send(JSON.stringify({ t: 'pos', p: [SPOT.boat.x, 0, SPOT.boat.z, 0] }));
  await sleep(150);
  boatCmd(ba, 'board');
  const boardedA = await until(ba, (m) => m.t === 'boat');
  check('ilk binen kaptan olur', boardedA?.boat.captain === a.body.user.id && boardedA.boat.passengers.length === 1);
  boatCmd(bb, 'board');
  await until(bb, (m) => m.t === 'boat');
  boatCmd(bc, 'board');
  check('gövde kapasitesi sunucuda uygulanır', !!(await until(bc, (m) => m.t === 'reject' && m.reason === 'dolu')));
  boatCmd(bb, 'steer', { x: SPOT.boat.x + 1, z: SPOT.boat.z });
  check('yalnız kaptan sürebilir', !!(await until(bb, (m) => m.t === 'reject' && m.reason === 'kaptan-degil')));
  bd.ws.send(JSON.stringify({ t: 'pos', p: [0, 0, 40, 0] }));
  await sleep(120);
  boatCmd(bd, 'board');
  check('iskele dışında gemiye binilemez', !!(await until(bd, (m) => m.t === 'reject' && m.reason === 'iskele-degil')));

  cmd(bb, 'buyBait', BAITS[1].id);
  const baitBought = await until(bb, (m) => m.t === 'snap' && m.personal);
  const baitCount = baitBought?.personal.bait.counts[BAITS[1].id] ?? 0;
  cmd(bb, 'catchFish', { level: 1, z: 0, clean: false, off: 0, toHold: true });
  const fishKept = await until(bb, (m) => m.t === 'snap' && m.personal?.hold['1|0|r|0'] === 1);
  cmd(bb, 'consumeBait');
  const baitCast = await until(bb, (m) => m.t === 'snap' && m.personal?.bait.counts[BAITS[1].id] === baitCount - 1);
  await sleep(1200);
  boatCmd(ba, 'steer', { x: SPOT.boat.x + 10, z: SPOT.boat.z });
  const underway = await until(ba, (m) => m.t === 'boat' && m.boat.moving);
  const recoveredHook = await until(bb, (m) => m.t === 'boat' && m.event?.type === 'hookRecovered');
  const baitRecovered = await until(bb, (m) => m.t === 'snap' && m.personal?.bait.counts[BAITS[1].id] === baitCount);
  check('harekette yolcu oltası/yemi kayıpsız toplanır', !!baitCast && !!underway && recoveredHook?.event.userId === b.body.user.id && !!baitRecovered);
  check('tutulmuş balık hareketle kaybolmaz', !!fishKept && bb.msgs.some((m) => m.t === 'snap' && m.personal?.hold['1|0|r|0'] === 1));
  cmd(bb, 'consumeBait');
  check('hareketli yolcu olta atamaz', !!(await until(bb, (m) => m.t === 'reject' && m.reason === 'uygulanamadi')) && baitRecovered?.personal.bait.counts[BAITS[1].id] === baitCount);
  boatCmd(bb, 'leave');
  check('yalnız iskelede inilir', !!(await until(bb, (m) => m.t === 'reject' && m.reason === 'hareket-ediyor')));
  boatCmd(ba, 'steer', { x: SPOT.boat.x + 10, z: SPOT.boat.z });
  const stoppedAtSea = await until(ba, (m) => m.t === 'boat' && !m.boat.moving && !m.boat.docked);
  cmd(bb, 'consumeBait');
  const stationaryCast = await until(bb, (m) => m.t === 'snap' && m.personal?.bait.counts[BAITS[1].id] === baitCount - 1);
  check('gemi durunca yolcu olta atabilir', !!stoppedAtSea && !!stationaryCast);
  boatCmd(bb, 'leave');
  check('durmuş olsa da yalnız iskelede inilir', !!(await until(bb, (m) => m.t === 'reject' && m.reason === 'iskele-degil')));
  ba.ws.close();
  await ba.closed;
  const returned = await until(bb, (m) => m.t === 'boat' && m.boat.docked);
  const captainPromoted = returned?.boat.captain === b.body.user.id && returned.boat.passengers.length === 1;
  cmd(bb, 'consumeBait');
  const fishAfterDisconnect = await until(bb, (m) => m.t === 'snap' && m.personal?.hold['1|0|r|0'] === 1);
  check('kaptan kopunca gemi iskeleye döner, yolcu ve balığı korunur', !!returned && captainPromoted && !!fishAfterDisconnect);
  ba = await enter(boatWorld, A);
  ba.ws.send(JSON.stringify({ t: 'pos', p: [SPOT.boat.x, 0, SPOT.boat.z, 0] }));
  await sleep(150);
  boatCmd(ba, 'board');
  await until(ba, (m) => m.t === 'boat');
  cmd(bb, 'catchFish', { level: 1, z: 0, clean: false, off: 0, toHold: true });
  cmd(ba, 'catchFish', { level: 1, z: 0, clean: false, off: 0, toHold: true });
  await until(bb, (m) => m.t === 'snap' && m.personal?.hold['1|0|r|0'] === 2);
  await until(ba, (m) => m.t === 'snap' && m.personal?.hold['1|0|r|0'] === 1);
  cmd(bb, 'catchFish', { level: 1, z: 0, clean: false, off: 0, toHold: false });
  cmd(bc, 'catchFish', { level: 1, z: 0, clean: false, off: 0, toHold: false });
  await until(bb, (m) => m.t === 'snap' && m.personal?.kova['1|0|r|0'] === 1);
  await until(bc, (m) => m.t === 'snap' && m.personal?.kova['1|0|r|0'] === 1);
  cmd(bb, 'stormLoss');
  const stormB = await until(bb, (m) => m.t === 'snap' && m.personal?.hold['1|0|r|0'] === undefined && m.personal?.kova['1|0|r|0'] === 1);
  const stormA = await until(ba, (m) => m.t === 'snap' && m.personal?.hold['1|0|r|0'] === undefined);
  cmd(bc, 'escaped');
  const stormShore = await until(bc, (m) => m.t === 'snap' && m.personal?.kova['1|0|r|0'] === 1);
  check('fırtına tüm gemi yolcularının ambarını etkiler, kovayı ve kıyıdakini etkilemez', !!stormA && !!stormB && !!stormShore);

  boatCmd(bb, 'leave');
  await until(bb, (m) => m.t === 'boat' && m.boat.passengers.length === 1);
  await sleep(1200);
  boatCmd(ba, 'steer', { x: SPOT.boat.x + 10, z: SPOT.boat.z });
  await until(bc, (m) => m.t === 'boat' && !m.boat.docked);
  bc.msgs.length = 0;
  ba.ws.close();
  await ba.closed;
  const dockSeenByShore = await until(bc, (m) => m.t === 'boat' && m.boat.docked && m.boat.captain === null && m.boat.passengers.length === 0);
  check('tek kaptan kopunca kıyıdaki de geminin iskeleye döndüğünü görür', !!dockSeenByShore);

  await leaveWs(bb);
  await leaveWs(bc);
  await leaveWs(bd);

  const e = await api('POST', '/register', { username: 'oyuncuE', password: 'parola-e' });
  const f = await api('POST', '/register', { username: 'oyuncuF', password: 'parola-f' });
  const g = await api('POST', '/register', { username: 'oyuncuG', password: 'parola-g' });
  const allTokens = [A, B, C, D, e.body.token as string, f.body.token as string, g.body.token as string];
  async function checkHullCapacity(hull: number, cap: number) {
    const madeHull = await api('POST', '/worlds', { name: `Gemi gövde ${hull}` }, allTokens[0]);
    const wid = madeHull.body.world.id as string;
    for (const token of allTokens.slice(1, cap + 1)) await api('POST', '/worlds/join', { code: madeHull.body.world.inviteCode }, token);
    sql((db) => {
      const row = db.prepare('SELECT shared_json FROM worlds WHERE id = ?').get(wid) as { shared_json: string };
      const shared = JSON.parse(row.shared_json);
      shared.boat.hull = hull;
      db.prepare('UPDATE worlds SET shared_json = ? WHERE id = ?').run(JSON.stringify(shared), wid);
    });
    const clients = await Promise.all(allTokens.slice(0, cap + 1).map((token) => enter(wid, token)));
    for (const cl of clients) cl.ws.send(JSON.stringify({ t: 'pos', p: [SPOT.boat.x, 0, SPOT.boat.z, 0] }));
    await sleep(150);
    let boardedOk = true;
    for (let i = 0; i < cap; i++) {
      boatCmd(clients[i], 'board');
      const m = await until(clients[i], (x) => x.t === 'boat' && x.boat.passengers.length === i + 1);
      if (!m) boardedOk = false;
    }
    boatCmd(clients[cap], 'board');
    const rejected = await until(clients[cap], (x) => x.t === 'reject' && x.reason === 'dolu');
    check(`gövde ${hull} kapasitesi ${cap} uygulanır`, boardedOk && !!rejected);
    for (const cl of clients) await leaveWs(cl);
  }
  await checkHullCapacity(2, 3);
  await checkHullCapacity(3, 4);
  await checkHullCapacity(4, 6);

  console.log('ustalık komutları');
  const mw1 = (await api('POST', '/worlds', { name: 'Ustalik 1' }, A)).body.world.id as string;
  const ma1 = await enter(mw1, A);
  cmd(ma1, 'buyMastery', 'yok');
  check('geçersiz ustalık reddedilir', !!(await until(ma1, (m) => m.t === 'reject' && m.reason === 'gecersiz')));
  cmd(ma1, 'buyMastery', 'value');
  check('yetersiz para ile ustalık reddedilir', !!(await until(ma1, (m) => m.t === 'reject' && m.reason === 'uygulanamadi')));
  await leaveWs(ma1);

  const mw2 = (await api('POST', '/worlds', { name: 'Ustalik 2' }, A)).body.world.id as string;
  sql((db) => {
    const row = db.prepare('SELECT shared_json FROM worlds WHERE id = ?').get(mw2) as { shared_json: string };
    db.prepare('UPDATE worlds SET shared_json = ? WHERE id = ?').run(JSON.stringify({ ...JSON.parse(row.shared_json), coins: 10_000_000_000_000 }), mw2);
  });
  const ma2 = await enter(mw2, A);
  cmd(ma2, 'buyMastery', 'value');
  check('yeterli para ile ustalık alınır', !!(await until(ma2, (m) => m.t === 'snap' && m.shared.mastery?.value === 1 && m.shared.coins < 10_000_000_000_000)));
  await leaveWs(ma2);

  const mw3 = (await api('POST', '/worlds', { name: 'Ustalik 3' }, A)).body.world.id as string;
  sql((db) => {
    const row = db.prepare('SELECT shared_json FROM worlds WHERE id = ?').get(mw3) as { shared_json: string };
    const shared = JSON.parse(row.shared_json);
    shared.coins = 1e20;
    shared.mastery.value = MASTERY_MAX;
    db.prepare('UPDATE worlds SET shared_json = ? WHERE id = ?').run(JSON.stringify(shared), mw3);
  });
  const ma3 = await enter(mw3, A);
  cmd(ma3, 'buyMastery', 'value');
  check('tavandaki ustalık reddedilir', !!(await until(ma3, (m) => m.t === 'reject' && m.reason === 'uygulanamadi')));
  await leaveWs(ma3);

  console.log('yeni tavanlar');
  const cw = (await api('POST', '/worlds', { name: 'Tavanlar' }, A)).body.world.id as string;
  sql((db) => {
    const row = db.prepare('SELECT shared_json FROM worlds WHERE id = ?').get(cw) as { shared_json: string };
    const shared = JSON.parse(row.shared_json);
    shared.coins = 1e20;
    shared.rep = 5000;
    shared.mats = { wood: 1e6, stone: 1e6, iron: 1e6, tugla: 1e6 };
    shared.build.pazar = 12;
    shared.build.lonca = 5;
    shared.queueLvl = 10;
    shared.rod.reel = 20;
    shared.rod.line = 20;
    shared.bucket = 30;
    shared.npc.fisher.n = 1;
    shared.npc.fisher.speed = 30;
    shared.npc.seller.n = 1;
    shared.npc.seller.haggle = 15;
    db.prepare('UPDATE worlds SET shared_json = ? WHERE id = ?').run(JSON.stringify(shared), cw);
  });
  const caCap = await enter(cw, A);
  cmd(caCap, 'build', 'pazar');
  check('pazar 13 komutu kabul edilir', !!(await until(caCap, (m) => m.t === 'snap' && m.shared.build.pazar === 13)));
  cmd(caCap, 'buyQueue');
  check('kuyruk 11 komutu kabul edilir', !!(await until(caCap, (m) => m.t === 'snap' && m.shared.queueLvl === 11)));
  cmd(caCap, 'build', 'lonca');
  check('lonca 6 komutu kabul edilir', !!(await until(caCap, (m) => m.t === 'snap' && m.shared.build.lonca === 6)));
  cmd(caCap, 'classUp', 'fisher', 'speed');
  check('köylü hızı 31 komutu kabul edilir', !!(await until(caCap, (m) => m.t === 'snap' && m.shared.npc.fisher.speed === 31)));
  cmd(caCap, 'classUp', 'seller', 'haggle');
  check('satıcı pazarlık 16 komutu kabul edilir', !!(await until(caCap, (m) => m.t === 'snap' && m.shared.npc.seller.haggle === 16)));
  cmd(caCap, 'buyRod', 'reel');
  check('makara 21 komutu kabul edilir', !!(await until(caCap, (m) => m.t === 'snap' && m.shared.rod.reel === 21)));
  cmd(caCap, 'buyRod', 'line');
  check('misina 21 komutu kabul edilir', !!(await until(caCap, (m) => m.t === 'snap' && m.shared.rod.line === 21)));
  cmd(caCap, 'buyBucket');
  check('kova 31 komutu kabul edilir', !!(await until(caCap, (m) => m.t === 'snap' && m.shared.bucket === 31)));
  await leaveWs(caCap);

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
