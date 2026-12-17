// İki oyunculu entegrasyon testi: tarayıcı istemcisinin mantığı (src/net/client.ts + remote.ts)
// gerçek sunucuya, Node'un yerleşik WebSocket'iyle bağlanır. Geçici DB, rastgele boş port.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { act } from '../src/game/actions';
import { freshGame, type Game } from '../src/game/state';
import { NetClient } from '../src/net/client';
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

function player(world: string, token: string) {
  const p = {
    g: freshGame() as Game, snaps: 0, rejects: [] as string[],
    client: null as unknown as NetClient, remote: null as unknown as Remote,
    run(name: string, ...args: unknown[]) {
      const fns = act as unknown as Record<string, (g: Game, ...a: unknown[]) => unknown>;
      return p.remote.run(p.g, name, args, () => fns[name](p.g, ...args));
    },
  };
  p.client = new NetClient({
    url: () => `ws://127.0.0.1:${port}/ws?world=${world}&token=${token}`,
    onSnap: (shared, personal) => { p.g = applySnap(p.g, shared, personal); p.snaps++; },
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
