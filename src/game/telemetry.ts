// Oyun içi analitik kaydı (yalnızca bu tarayıcıda). Kayıt koduna/save yapısına dokunmaz: ayrı localStorage anahtarı.
// Kişisel veri yok: ilk açılışta üretilen rastgele anonim kimlik + oyun süresi. Hiçbir yere otomatik gönderilmez.
// Her şey try/catch içinde: analitik hatası oyunu etkilemez. Fiyat/oran tanımlamaz, yalnızca okur.
import { hireBlocks, villageLevel, regionUnlocked, marketBudget, marketStats } from './logic';
import { nextGoals, marketSaturation } from './analysis';
import { actListeners, getG, type ActInfo } from './store';
import type { Game, NpcClass } from './state';

const KEY = 'balikhane-log-v1';
const MAX_EVENTS = 3000;
const SNAP_EVERY = 60; // sn
const LONG_WAIT = 600; // sn: bu kadar süre hiçbir şey alınmadıysa "uzun bekleme"

export interface TeleEvent { t: number; /** oyun süresi (sn) */ pt: number; type: string; dev?: true; d: Record<string, unknown> }
interface LogFile { v: 1; id: string; enabled: boolean; created: number; events: TeleEvent[] }

/** World/cleaning'in o anki bağlamı (mini oyun adı, oltadaki balık) ve geliştirici modu etiketi. */
export const teleCtx: {
  mg: string | null;
  bite: { level: number; z: number; boss: boolean; off: number } | null;
  /** true iken yazılan olaylar "dev" etiketi alır (geliştirici paneli) */
  dev: boolean;
} = { mg: null, bite: null, dev: false };

let file: LogFile | null = null;
let dirty = false;

function randomId() {
  try {
    const a = new Uint8Array(8);
    crypto.getRandomValues(a);
    return Array.from(a, (x) => x.toString(16).padStart(2, '0')).join('');
  } catch { return Math.random().toString(16).slice(2, 18); }
}
function data(): LogFile {
  if (file) return file;
  try {
    const raw = localStorage.getItem(KEY);
    const p = raw ? JSON.parse(raw) : null;
    if (p && p.v === 1 && typeof p.id === 'string' && Array.isArray(p.events)) {
      file = { v: 1, id: p.id, enabled: p.enabled !== false, created: Number(p.created) || Date.now(), events: p.events.slice(-MAX_EVENTS) };
    }
  } catch { /* bozuk kayıt: baştan */ }
  file ??= { v: 1, id: randomId(), enabled: true, created: Date.now(), events: [] };
  return file;
}
function persist() {
  if (!dirty) return;
  try { localStorage.setItem(KEY, JSON.stringify(data())); dirty = false; } catch { /* depo dolu/yok */ }
}

export function logEvent(type: string, d: Record<string, unknown> = {}) {
  try {
    const f = data();
    if (!f.enabled) return;
    const ev: TeleEvent = { t: Date.now(), pt: Math.round(getG().stats.playTime), type, d };
    if (teleCtx.dev) ev.dev = true;
    f.events.push(ev);
    if (f.events.length > MAX_EVENTS) f.events.splice(0, f.events.length - MAX_EVENTS);
    dirty = true;
  } catch { /* yoksay */ }
}

export const telemetry = {
  enabled: () => { try { return data().enabled; } catch { return false; } },
  setEnabled(on: boolean) {
    try { const f = data(); if (!on) logEvent('telemetry', { on: false }); f.enabled = on; if (on) logEvent('telemetry', { on: true }); dirty = true; persist(); } catch { /* yoksay */ }
  },
  count: () => { try { return data().events.length; } catch { return 0; } },
  events: () => { try { return data().events; } catch { return []; } },
  clear() { try { data().events = []; dirty = true; persist(); } catch { /* yoksay */ } },
  /** hemen anlık görüntü + tıkanma ölçümü yaz (normalde 60 sn'de bir kendiliğinden) */
  snapshot: () => { try { snapshot(); } catch { /* yoksay */ } },
  /** JSON dosyası olarak indirir. */
  download() {
    try {
      snapshot();
      const f = data();
      const blob = new Blob([JSON.stringify({ ...f, exported: Date.now() })], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `balikhane-analitik-${f.id.slice(0, 6)}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { /* yoksay */ }
  },
};

// ---------- anlık görüntü ve tıkanma göstergesi ----------
/** son 5 dk için dakikalık (oyun süresi, coins, earned) örnekleri */
const samples: { pt: number; coins: number; earned: number }[] = [];
let lastBuyPt: number | null = null;
let waitLogged = false;
let lastMarket = { full: 0, half: 0 };

export function perMinute(g: Game) {
  const old = samples[0];
  if (!old || g.stats.playTime - old.pt < 30) return { earnedPerMin: null as number | null, coinDiff5: null as number | null };
  const min = (g.stats.playTime - old.pt) / 60;
  return { earnedPerMin: Math.round((g.earned - old.earned) / min), coinDiff5: Math.round(g.coins - old.coins) };
}

function snapshot() {
  const g = getG();
  samples.push({ pt: g.stats.playTime, coins: g.coins, earned: g.earned });
  while (samples.length > 6) samples.shift();
  const { earnedPerMin, coinDiff5 } = perMinute(g);
  const npc = g.npc;
  logEvent('snap', {
    coins: Math.round(g.coins), earned: Math.round(g.earned), earnedPerMin, coinDiff5, flow: g.flow.map((x) => +x.toFixed(2)),
    rod: { lvl: g.rod.lvl, reel: g.rod.reel, line: g.rod.line, luck: g.rod.luck, bucket: g.bucket, model: g.rod.selected },
    knife: { ...g.knife },
    npc: {
      fisher: { n: npc.fisher.n, mastery: npc.fisher.mastery, speed: npc.fisher.speed, bucket: npc.fisher.bucket, assign: [...npc.fisher.assign] },
      cleaner: { n: npc.cleaner.n, mastery: npc.cleaner.mastery, speed: npc.cleaner.speed },
      porter: { n: npc.porter.n, speed: npc.porter.speed, cap: npc.porter.cap, cart: npc.porter.cart },
      seller: { n: npc.seller.n, speed: npc.seller.speed, haggle: npc.seller.haggle },
      worker: { n: npc.worker.n, speed: npc.worker.speed },
    },
    workers: { wood: npc.worker.wood, stone: npc.worker.stone, iron: npc.worker.iron, brick: npc.worker.brick, policy: npc.worker.policy },
    build: { ...g.build }, mats: { ...g.mats }, benches: g.benches,
    regions: [0, 1, 2, 3, 4, 5, 6, 7].filter((r) => regionUnlocked(g, r)), boss: [...g.boss],
    vlvl: villageLevel(g), rep: Math.round(g.rep),
    boat: { ...g.boat }, rail: g.rail.lines.filter(Boolean).length,
    stats: { ...g.stats },
  });
  const goals = nextGoals(g, earnedPerMin ?? 0);
  const dm = { full: marketStats.full - lastMarket.full, half: marketStats.half - lastMarket.half };
  lastMarket = { ...marketStats };
  logEvent('block', {
    cheapest: goals.cheapest, rod: goals.rod, knife: goals.knife, building: goals.building, hoard: goals.hoard,
    market: { sat: marketSaturation(g), used: Math.round(g.mUsed), budget: Math.round(marketBudget(g)), halfShare: dm.full + dm.half > 0 ? +(dm.half / (dm.full + dm.half)).toFixed(3) : null },
  });
  if (lastBuyPt !== null && !waitLogged && g.stats.playTime - lastBuyPt >= LONG_WAIT) {
    waitLogged = true;
    logEvent('wait', { sec: Math.round(g.stats.playTime - lastBuyPt), cheapest: goals.cheapest, rod: goals.rod, knife: goals.knife, building: goals.building, hoard: goals.hoard });
  }
  persist();
}

// ---------- komut olayları (satın alma, yakalama, fırın, reddedilen işe alım) ----------
const BUY = new Set(['buyRod', 'buyRodModel', 'buyBait', 'buyBucket', 'buyKnife', 'buyBench', 'buyQueue', 'build', 'buyMat', 'hire', 'classUp',
  'agacAc', 'agacTak', 'agacDagit', 'buyCart', 'buyLine', 'buyRailExtra', 'railUp', 'buyMachine', 'machineUp', 'buyHull', 'boatUp', 'buyNpcBoat', 'buyTalent']);

function onAct({ name, args, result, g, before }: ActInfo) {
  if (BUY.has(name) && result) {
    const mats: Record<string, number> = {};
    for (const k of Object.keys(g.mats) as (keyof Game['mats'])[]) { const d = before.mats[k] - g.mats[k]; if (d > 0) mats[k] = d; }
    const what = [name, ...args.filter((a) => typeof a === 'string' || typeof a === 'number')].join(':');
    logEvent('buy', {
      what, cost: Math.round(before.coins - g.coins), mats, coinsBefore: Math.round(before.coins), coinsAfter: Math.round(g.coins),
      sinceLast: lastBuyPt === null ? null : Math.round(g.stats.playTime - lastBuyPt),
    });
    lastBuyPt = g.stats.playTime; waitLogged = false;
  } else if (name === 'hire' && !result) {
    const blocks = hireBlocks(g, args[0] as NpcClass);
    if (blocks.length) logEvent('hireRefused', { cls: args[0], kinds: [...new Set(blocks.map((b) => b.kind))], text: blocks.map((b) => b.text) });
  } else if (name === 'catchFish') {
    const c = args[0] as { level: number; z: number; off: number; toHold: boolean };
    logEvent('fish', { ok: !!result, full: !result, mg: teleCtx.mg, level: c.level, z: c.z, off: c.off, boss: !!teleCtx.bite?.boss, boat: c.toHold });
  } else if (name === 'furnaceCollect' && typeof result === 'number' && result > 0) {
    logEvent('furnace', { collected: result, tugla: g.mats.tugla });
  } else if (name === 'furnaceStart' && result) {
    logEvent('furnaceStart', { stone: before.mats.stone - g.mats.stone, wood: before.mats.wood - g.mats.wood });
  }
}

/** soyma bitti (cleaning.ts çağırır) */
export function logClean(d: { level: number; z: number; knife: number; hits: number; empty: number; tidy: boolean; hard: boolean; gold: number; goldHit: number; crit: number; boss: boolean }) {
  logEvent('clean', { ...d, diff: d.level - d.knife });
}

let started = false;
export function startTelemetry() {
  if (started || typeof window === 'undefined') return;
  started = true;
  try {
    data();
    actListeners.add(onAct);
    logEvent('session', { ua: 'tarayici', playTime: Math.round(getG().stats.playTime) });
    window.setInterval(() => { try { snapshot(); } catch { /* yoksay */ } }, SNAP_EVERY * 1000);
    window.setInterval(persist, 30_000);
    window.addEventListener('pagehide', persist);
    document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
  } catch { /* yoksay */ }
}
startTelemetry();
