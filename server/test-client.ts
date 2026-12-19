// İki oyunculu entegrasyon testi: tarayıcı istemcisinin mantığı (src/net/client.ts + remote.ts)
// gerçek sunucuya, Node'un yerleşik WebSocket'iyle bağlanır. Geçici DB, rastgele boş port.
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { COST } from '../src/data/balance';
import { act } from '../src/game/actions';
import { encodeSave } from '../src/game/code';
import { pw } from '../src/game/logic';
import { freshGame, type Game } from '../src/game/state';
import { NetClient, type PeerPos, type Player } from '../src/net/client';
import { connectPresence, reportPose, smoothToward } from '../src/net/presence';
import { applySnap, makeRemote, wireArgs, type Remote } from '../src/net/remote';
import { parseCommand } from './commands';
import { startServer } from './index';

const dir = mkdtempSync(join(tmpdir(), 'balikhane-istemci-test-'));
const dbPath = join(dir, 'test.db');
let srv = await startServer({ port: 0, dbPath });
const port = srv.port;
let failures = 0;
function check(name: string, ok: boolean, detail: unknown = '') {
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${ok || detail === '' ? '' : ` -> ${JSON.stringify(detail)}`}`);
  if (!ok) failures++;
}
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
async function until(cond: () => boolean, ms = 8000): Promise<boolean> {
  for (const end = Date.now() + ms; !cond(); await sleep(25)) if (Date.now() > end) return false;
  return true;
}

async function api(path: string, body: unknown, token?: string): Promise<any> {
  const r = await fetch(`http://127.0.0.1:${port}/api${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', connection: 'close', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

function addUser(name: string, token: string, world: string) {
  const db = new DatabaseSync(dbPath);
  try {
    const id = Number(db.prepare('INSERT INTO users (username, salt, hash, created_at) VALUES (?, ?, ?, ?)').run(name, 'x', 'x', Date.now()).lastInsertRowid);
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(createHash('sha256').update(token).digest('hex'), id, Date.now() + 600_000);
    db.prepare('INSERT INTO members (world_id, user_id) VALUES (?, ?)').run(world, id);
  } finally { db.close(); }
}

function player(world: string, token: string) {
  const p = {
    g: freshGame() as Game, snaps: 0, rejects: [] as string[],
    peers: [] as PeerPos[], online: [] as Player[], members: [] as Player[],
    client: null as unknown as NetClient, remote: null as unknown as Remote,
    run(name: string, ...args: unknown[]) {
      const fns = act as unknown as Record<string, (g: Game, ...a: unknown[]) => unknown>;
      return p.remote.run(p.g, name, args, () => fns[name](p.g, ...args));
    },
  };
  p.client = new NetClient({
    url: () => `ws://127.0.0.1:${port}/ws?world=${world}&token=${token}`,
    onSnap: (shared, personal, online, members, reset) => { p.g = applySnap(p.g, shared, personal, reset); p.online = online; p.members = members; p.snaps++; },
    onPos: (list) => { p.peers = list; },
    onReject: (_name, reason) => { p.rejects.push(reason); },
  });
  p.remote = makeRemote((name, args) => p.client.send(name, args));
  p.client.start();
  return p;
}
type P = ReturnType<typeof player>;
const fish = { level: 1, z: 0, clean: false, off: 0, toHold: false };
const count = (s: Record<string, number>) => Object.values(s).reduce((a, b) => a + b, 0);
const players: P[] = [];

try {
  const A: string = (await api('/register', { username: 'istemci_a', password: 'deneme-parola-1' })).token;
  const B: string = (await api('/register', { username: 'istemci_b', password: 'deneme-parola-2' })).token;
  const w = (await api('/worlds', { name: 'Deneme' }, A)).world;
  await api('/worlds/join', { code: w.inviteCode }, B);
  const a = player(w.id, A), b = player(w.id, B);
  players.push(a, b);

  console.log('istemci: bağlantı');
  check('iki oyuncu tam görüntüyle çevrimiçi olur', await until(() => a.client.status === 'online' && b.client.status === 'online'));

  console.log('istemci: kayıt kodu yükleme');
  {
    const w2 = (await api('/worlds', { name: 'Kayıt' }, A)).world;
    await api('/worlds/join', { code: w2.inviteCode }, B);
    const owner = player(w2.id, A), guest = player(w2.id, B);
    players.push(owner, guest);
    await until(() => owner.client.status === 'online' && guest.client.status === 'online');
    const code = readFileSync('tools/fixtures/tam-kayit-kodu.txt', 'utf8');
    const status = (token: string, body: unknown) => api(`/worlds/${w2.id}/import`, body, token).then(() => 200, (e: Error) => Number(e.message.split(': ')[1]));
    check('sahip olmayan yükleyemez', (await status(B, { code })) === 403);
    check('bozuk kod reddedilir', (await status(A, { code: 'merhaba' })) === 400);
    check('sahip tek oyunculu kodu yükler', (await status(A, { code })) === 200);
    check('iki oyuncu da yeni dünyayı görür', await until(() => owner.g.rod.lvl === 50 && guest.g.rod.lvl === 50 && guest.g.build.pazar === 9), guest.g.rod);
    const evil = freshGame();
    evil.npc.fisher.n = evil.npc.fisher.speed = evil.npc.cleaner.n = 1e300; evil.npc.fisher.assign = [1e300, 0, 0, 0, 0]; evil.acc.sell = 1e300;
    check('aşırı değerli kod sunucuyu kilitlemez', (await status(A, { code: encodeSave(evil) })) === 200);
    const before = owner.snaps;
    check('yükleme sonrası sunucu yayına devam eder', await until(() => owner.snaps > before + 2));
    const db = new DatabaseSync(dbPath);
    check('eski dünya yedeklendi', (db.prepare('SELECT COUNT(*) AS n FROM world_backups WHERE world_id = ?').get(w2.id) as { n: number }).n === 2);
    db.close();
    owner.client.stop(); guest.client.stop();
  }

  console.log('istemci: tahmin ve ortak durum');
  a.run('gather', 'wood', 7);
  check('komut yerelde hemen uygulanır (tahmin)', a.g.mats.wood === 7, a.g.mats);
  check('A\'nın komutu B\'ye yansır', await until(() => b.g.mats.wood === 7), b.g.mats);
  const identity = b.g, n = b.snaps;
  check('saniyelik görüntüler gelmeye devam eder', await until(() => b.snaps >= n + 2));
  check('görüntü oyun nesnesini yerinde günceller', b.g === identity);
  a.g.mats.stone = 12345;
  check('görüntü yerel sapmanın üzerine yazar', await until(() => a.g.mats.stone === 0), a.g.mats);

  console.log('istemci: kişisel durum');
  b.g.settings.master = 0.123;
  check('A balık tutar', !!a.run('catchFish', fish));
  check('balık A\'nın kovasında kalır', await until(() => a.g.stats.caught === 1 && count(a.g.kova) === 1));
  check('B\'nin kovası boş, ortak istatistik güncel', await until(() => b.g.stats.caught === 1) && count(b.g.kova) === 0);
  check('cihaz ayarları görüntüyle ezilmez', b.g.settings.master === 0.123);

  console.log('istemci: komut biçimi ve ret');
  const build = wireArgs('build', ['kulube', { max: 1, vlvl: 0, name: 'x' }]);
  check('build bina tanımını göndermez', !!parseCommand('build', JSON.parse(JSON.stringify(build))), build);
  const tr = wireArgs('transfer', ['kova', 'queue', undefined, () => true]);
  check('transfer filtresi isimle gider', tr[3] === 'raw' && !!parseCommand('transfer', JSON.parse(JSON.stringify(tr))), tr);
  a.g.coins = 1e9;
  a.run('buyBucket');
  check('sunucuda uygulanamayan komut reddedilir', await until(() => a.rejects.includes('uygulanamadi')), a.rejects);
  check('reddedilen tahmin geri alınır', await until(() => a.g.coins === b.g.coins && a.g.bucket === b.g.bucket), [a.g.coins, b.g.coins]);
  b.run('migrate');
  check('sahip olmayan göç edemez', await until(() => b.rejects.includes('yalniz-sahip')), b.rejects);

  console.log('istemci: diğer oyuncular');
  check('üye listesi iki oyuncuyu adıyla verir', await until(() => b.members.map((m) => m.name).join() === 'istemci_a,istemci_b' && b.online.length === 2), [b.members, b.online]);
  a.client.sendPos([3.5, 0, -2, 1.25]);
  check('A\'nın konumu ve yönü B\'ye ad ve şapkayla gider', await until(() => b.peers.length === 1 && b.peers[0].name === 'istemci_a' && !!b.peers[0].hat && b.peers[0].p.join() === '3.5,0,-2,1.25', 2000), b.peers);
  b.client.sendPos([9, 0, 9, 0]);
  check('herkes yalnızca diğerlerini alır', await until(() => a.peers.length === 1 && a.peers[0].name === 'istemci_b', 2000) && b.peers.every((x) => x.name !== 'istemci_b'));
  a.rejects.length = 0;
  a.run('setWardrobeItem', 'top', 'kaptan-ceket');
  a.run('setRodSkin', 'altin');
  a.run('setBoatLook', { paint: 'altin' });
  a.run('setHat', 'korsan');
  check('sahip olunmayan kozmetikler sunucuda reddedilir', await until(() => a.rejects.filter((r) => r === 'uygulanamadi').length === 4), a.rejects);
  a.run('setWardrobeItem', 'top', 'orgu');
  a.run('setWardrobeItem', 'rod', 'sakura');
  a.run('setWardrobeItem', 'companion', 'kedi');
  a.run('setWardrobeItem', 'boatFigure', 'burun-balik');
  check('kozmetik değişiklikleri diğer oyuncuya iletilir', await until(() => b.peers[0]?.wardrobe?.top === 'orgu' && b.peers[0]?.wardrobe?.rod === 'sakura' && b.peers[0]?.wardrobe?.companion === 'kedi' && b.peers[0]?.wardrobe?.boatFigure === 'burun-balik' && b.peers[0]?.rodSkin === 'klasik', 2000), b.peers[0]);
  a.run('catchFish', { level: 1, z: 3, clean: false, off: 0, toHold: false });
  a.run('setWardrobeItem', 'hat', 'fener-baslik');
  a.run('setBoatLook', { paint: 'lacivert', flag: 'dalga' });
  check('kazanılan gardırop parçası ve yeni gemi boyası/bayrağı diğer oyuncuya gider', await until(() => b.peers[0]?.wardrobe?.hat === 'fener-baslik' && b.g.boat.paint === 'lacivert' && b.g.boat.flag === 'dalga', 2000), [b.peers[0]?.wardrobe, b.g.boat]);
  a.client.sendPos([1, NaN, 1, 1]);
  await sleep(350);
  check('geçersiz konum yok sayılır', b.peers[0]?.p.join() === '3.5,0,-2,1.25', b.peers);
  b.client.stop();
  check('giden oyuncunun görseli kalkar', await until(() => a.peers.length === 0, 3000), a.peers);
  check('giden oyuncu listede çevrimdışı kalır', await until(() => a.online.length === 1 && a.members.length === 2), [a.online, a.members]);
  b.client.start();
  check('dönünce yeniden görünür', await until(() => b.client.status === 'online' && a.online.length === 2));

  const poses: number[][] = [];
  connectPresence((p) => { poses.push(p); return true; });
  for (let ms = 0; ms < 1000; ms += 16) reportPose(ms, ms, 0, 0, 0);
  check('hareket ederken gönderim 5-10 Hz', poses.length >= 5 && poses.length <= 10, poses.length);
  poses.length = 0;
  for (let ms = 2000; ms < 3900; ms += 16) reportPose(ms, 5, 0, 0, 0);
  check('dururken tekrar tekrar gönderilmez', poses.length === 1, poses.length);
  connectPresence(null);
  const s = { x: 0, y: 0, z: 0, yaw: 3 };
  smoothToward(s, [2, 0, 0, -3], 1 / 60);
  check('interpolasyon ara değer üretir, yön kısa yoldan döner', s.x > 0 && s.x < 2 && s.yaw > 3, s);
  smoothToward(s, [100, 0, 0, 0], 1 / 60);
  check('çok uzak hedefe ışınlanır', s.x === 100, s);

  console.log('istemci: aynı anda satın alma');
  // Dünyaya yalnızca bir kova yükseltmesine yetecek para koy.
  await srv.close();
  const price = pw(COST.bucket, a.g.bucket), bucket0 = a.g.bucket;
  {
    const db = new DatabaseSync(dbPath);
    const row = db.prepare('SELECT shared_json FROM worlds WHERE id = ?').get(w.id) as { shared_json: string };
    db.prepare('UPDATE worlds SET shared_json = ? WHERE id = ?').run(JSON.stringify({ ...JSON.parse(row.shared_json), coins: price }), w.id);
    db.close();
  }
  srv = await startServer({ port, dbPath });
  check('iki oyuncu da aynı bakiyeyi görür', await until(() => a.client.status === 'online' && b.client.status === 'online' && a.g.coins === price && b.g.coins === price, 20000), [a.g.coins, b.g.coins, price]);
  a.rejects.length = b.rejects.length = 0;
  a.run('buyBucket');
  b.run('buyBucket');
  check('biri geçer, diğeri reddedilir', await until(() => a.rejects.length + b.rejects.length === 1) && [...a.rejects, ...b.rejects][0] === 'uygulanamadi', [a.rejects, b.rejects]);
  check('yükseltme bir kez uygulanır, iki istemci aynı durumda', await until(() => a.g.bucket === bucket0 + 1 && b.g.bucket === bucket0 + 1 && a.g.coins === b.g.coins && a.g.coins < price), [a.g.bucket, b.g.bucket, a.g.coins, b.g.coins]);

  console.log('istemci: oyuncu sınırı');
  const extra: P[] = [];
  for (let i = 0; i < 7; i++) {
    // Kayıt hız sınırına takılmamak için kullanıcılar doğrudan DB'ye eklenir.
    addUser(`istemci_${i}`, `deneme-token-${i}`, w.id);
    const x = player(w.id, `deneme-token-${i}`);
    players.push(x);
    extra.push(x);
    if (i < 6) check(`${i + 3}. oyuncu girer`, await until(() => x.client.status === 'online'));
  }
  const ninth = extra[6];
  check('9. oyuncu "dünya dolu" alır', await until(() => ninth.client.status === 'offline' && ninth.client.reason.startsWith('Dünya dolu')), [ninth.client.status, ninth.client.reason]);
  for (const x of extra) x.client.stop();
  await sleep(300);

  console.log('istemci: kopma ve yeniden bağlanma');
  await srv.close();
  check('sunucu gidince iki istemci de bunu fark eder', await until(() => a.client.status === 'offline' && b.client.status === 'offline'));
  check('bağlantı yokken komut uygulanmaz', a.run('gather', 'wood', 100) === false && a.g.mats.wood === 7);
  srv = await startServer({ port, dbPath });
  check('sunucu dönünce otomatik bağlanırlar', await until(() => a.client.status === 'online' && b.client.status === 'online', 15000));
  const after = b.snaps;
  await until(() => b.snaps >= after + 2);
  check('kopukken verilen komut kuyruğa alınmamış', b.g.mats.wood === 7, b.g.mats);
  a.run('gather', 'wood', 1);
  check('yeniden bağlandıktan sonra komutlar çalışır', await until(() => b.g.mats.wood === 8), b.g.mats);

  console.log('istemci: dünyadan ayrılma');
  await api(`/worlds/${w.id}/leave`, {}, B);
  check('ayrılan üyenin istemcisi kapanır, yeniden denemez', await until(() => b.client.status === 'closed'), b.client.status);

  console.log('store: çevrimiçi modda yerel kayıt');
  const mem = new Map<string, string>();
  (globalThis as Record<string, unknown>).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); },
  };
  // Yol değişkende: store DOM tipleri kullanır, sunucu tsconfig'ine girmemeli.
  const storePath = '../src/game/store';
  const store = await import(storePath);
  const sent: string[] = [];
  store.enterRemote(makeRemote((name: string) => { sent.push(name); return true; }), freshGame());
  const saved = mem.get('balikhane-kayit-v2');
  check('girişte yerel oyun son kez kaydedilir', !!saved);
  store.A.gather('wood', 3);
  store.save();
  check('A.* sunucuya da gider', sent.includes('gather') && store.getG().mats.wood === 3);
  check('çevrimiçi durum yerel kaydın üzerine yazılmaz', mem.get('balikhane-kayit-v2') === saved);
  check('simulateAway çevrimiçi modda kapalı', store.simulateAway(7200, true) === null);
  store.resetAll();
  check('sıfırlama çevrimiçi modda kapalı', store.getG().mats.wood === 3);
} catch (e) {
  console.error(e);
  failures++;
} finally {
  for (const p of players) p.client.stop();
  await srv.close().catch(() => {});
  rmSync(dir, { recursive: true, force: true });
}
console.log(failures ? `\n${failures} test BAŞARISIZ` : '\ntüm istemci testleri geçti');
process.exit(failures ? 1 : 0);
