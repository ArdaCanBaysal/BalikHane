// Kayıt ayrıştırma ve temizleme. Tarayıcıdan bağımsız: store.ts ve server/ birlikte kullanır.
import { AGAC, AGAC_BY_ID } from '../data/agac';
import { DIG_SPOTS, MAP_MAX } from '../data/crates';
import { GULL } from '../data/gull';
import { cleanNpcName } from '../data/names';
import { EVENTS, firstEventGap } from '../data/events';
import { BOAT_FLAGS, BOAT_NAME_MAX, BOAT_PAINTS, DEFAULT_OUTFIT, ROD_SKINS, WARDROBE, WARDROBE_CATEGORIES, wardrobeItems } from '../data/cosmetics';
import { syncEarnedWardrobe } from './wardrobeUnlocks';
import { BAITS, BOAT, BUILDING_BY_ID, COST, DAY_LENGTH, FURNACE, HATS, MARKET_DEMAND, MASTERY, MASTERY_MAX, MAX_LEVEL, RAIL, RODS, SIZES, SUB_MAX, TRAITS, type BaitId, type RodId } from '../data/balance';
import { REGIONS, type Behavior } from '../data/fish';
import { ensureContractOffers } from './actions';
import { agacPuan, machineSpeedFloor } from './logic';
import { BUILD_IDS, FURNACE_MAX, WORKER_TASKS, freshGame, freshMeta, mk, type Contract, type ContractKind, type DemandKind, type Game, type Order, type Stock } from './state';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const nonNeg = (v: unknown, def = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : def);
const intRange = (v: unknown, lo: number, hi: number, def: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : def;

function fill<T>(base: T, saved: unknown): T {
  if (saved === undefined) return base;
  if (base === null) return (typeof saved === 'string' || saved === null || isRecord(saved) ? saved : null) as T;
  if (typeof base === 'number') return (typeof saved === 'number' && Number.isFinite(saved) ? saved : base) as T;
  if (typeof base === 'boolean') return (typeof saved === 'boolean' ? saved : base) as T;
  if (typeof base === 'string') return (typeof saved === 'string' ? saved : base) as T;
  if (Array.isArray(base)) return (Array.isArray(saved) ? saved : [...base]) as T;
  if (isRecord(base)) {
    if (!isRecord(saved)) return base;
    const keys = Object.keys(base);
    if (keys.length === 0) return { ...saved } as T;
    const out = { ...base, ...saved } as Record<string, unknown>;
    for (const k of keys) out[k] = fill(base[k], saved[k]);
    return out as T;
  }
  return base;
}

function isValidStockKey(key: string): boolean {
  const parts = key.split('|');
  if (parts.length !== 4) return false;
  const level = Number(parts[0]), z = Number(parts[1]), k = parts[2], a = Number(parts[3]);
  return (
    Number.isInteger(level) && level >= 1 && level <= MAX_LEVEL &&
    Number.isInteger(z) && z >= 0 && z < SIZES.length &&
    (k === 'r' || k === 's' || k === 't') &&
    Number.isInteger(a) && a >= 0 && a <= 15
  );
}

function sanitizeStock(s: unknown): Stock {
  if (!isRecord(s)) return {};
  const out: Stock = {};
  for (const [k, v] of Object.entries(s)) {
    if (isValidStockKey(k) && typeof v === 'number' && Number.isFinite(v)) {
      const n = Math.floor(v);
      if (n > 0) out[k] = n;
    }
  }
  return out;
}

const CONTRACT_KINDS = new Set<ContractKind>(['catch', 'clean', 'sell', 'catch_big']);
function sanitizeContract(raw: unknown): Contract | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'number' || !Number.isFinite(raw.id)) return null;
  if (typeof raw.kind !== 'string' || !CONTRACT_KINDS.has(raw.kind as ContractKind)) return null;
  if (typeof raw.title !== 'string' || typeof raw.desc !== 'string') return null;
  const target = typeof raw.target === 'number' && Number.isFinite(raw.target) ? Math.floor(raw.target) : 0;
  if (target < 1) return null;
  const progress = intRange(raw.progress, 0, target, 0);
  return {
    id: Math.floor(raw.id),
    title: raw.title,
    desc: raw.desc,
    tier: raw.tier === 'usta' ? 'usta' : 'normal',
    kind: raw.kind as ContractKind,
    minLevel: intRange(raw.minLevel, 0, MAX_LEVEL, 0),
    target,
    progress,
    claimed: Boolean(raw.claimed),
    rewardCoins: nonNeg(raw.rewardCoins, 0),
    rewardSpecial: nonNeg(raw.rewardSpecial, 0),
    rewardPearls: Math.floor(nonNeg(raw.rewardPearls, 0)),
    rewardRep: Math.floor(nonNeg(raw.rewardRep, 0)),
  };
}

function fixNumArr(arr: unknown, len: number, fallback = 0): number[] {
  const src = Array.isArray(arr) ? arr : [];
  return Array.from({ length: len }, (_, i) => nonNeg(src[i], fallback));
}

function fixBoolArr(arr: unknown, len: number, fallback = false): boolean[] {
  const src = Array.isArray(arr) ? arr : [];
  return Array.from({ length: len }, (_, i) => (typeof src[i] === 'boolean' ? src[i] : fallback));
}

/** Takılı düğümler puana bağlı: tür günlüğü temizlendikten sonra (sanitizeGame sonunda) yerleştirilir. */
let agacBekleyen: string[] = [];
function sanitizeGame(g: Game): Game {
  g.coins = nonNeg(g.coins, 0);
  g.rep = nonNeg(g.rep, 0);
  g.earned = nonNeg(g.earned, 0);
  // Ustabaşı penceresi geçicidir; yeniden yüklenen/çevrimdışı oyuncuya bonus taşınmaz.
  g.workerAssist = { kind: null, left: 0 };

  g.rod.lvl = intRange(g.rod.lvl, 1, MAX_LEVEL, 1);
  g.rod.reel = intRange(g.rod.reel, 0, COST.reel.max, 0);
  g.rod.line = intRange(g.rod.line, 0, COST.line.max, 0);
  g.rod.luck = intRange(g.rod.luck, 0, SUB_MAX, 0);
  const rodIds = new Set(RODS.map((r) => r.id as string));
  const ownedRods = Array.isArray(g.rod.owned) ? g.rod.owned.filter((id): id is RodId => typeof id === 'string' && rodIds.has(id)) : [];
  if (!ownedRods.includes('standart')) ownedRods.unshift('standart');
  g.rod.owned = [...new Set(ownedRods)];
  if (typeof g.rod.selected !== 'string' || !g.rod.owned.includes(g.rod.selected)) g.rod.selected = 'standart';

  const baitIds = new Set(BAITS.map((b) => b.id as string));
  const rawCounts = isRecord(g.bait?.counts) ? g.bait.counts : {};
  const counts: Partial<Record<BaitId, number>> = {};
  for (const b of BAITS) {
    if (b.id === 'yemsiz') continue;
    counts[b.id] = Math.floor(nonNeg(rawCounts[b.id], 0));
  }
  const selBait: BaitId = typeof g.bait?.selected === 'string' && baitIds.has(g.bait.selected) ? (g.bait.selected as BaitId) : 'yemsiz';
  g.bait = {
    selected: selBait !== 'yemsiz' && (counts[selBait] ?? 0) <= 0 ? 'yemsiz' : selBait,
    counts,
  };
  g.bucket = intRange(g.bucket, 0, COST.bucket.max, 0);

  g.knife.lvl = intRange(g.knife.lvl, 1, MAX_LEVEL, 1);
  g.knife.crit = intRange(g.knife.crit, 0, COST.crit.max, 0);
  g.knife.auto = intRange(g.knife.auto, 0, COST.auto.max, 0);
  g.knife.tool = intRange(g.knife.tool, 0, COST.tool.max, 0);

  g.kova = sanitizeStock(g.kova);
  g.hold = sanitizeStock(g.hold);
  g.queue = sanitizeStock(g.queue);
  g.cleanOut = sanitizeStock(g.cleanOut);
  g.market = sanitizeStock(g.market);
  g.shore = Array.from({ length: 5 }, (_, i) => sanitizeStock(Array.isArray(g.shore) ? g.shore[i] : undefined));

  g.benches = intRange(g.benches, 0, 10, 0);
  g.queueLvl = intRange(g.queueLvl, 0, COST.queue.max, 0);
  g.kulubeLvl = intRange(g.kulubeLvl, 1, COST.kulubeLvl.max, 1);
  for (const m of MASTERY) g.mastery[m.id] = intRange(g.mastery[m.id], 0, MASTERY_MAX, 0);

  g.npc.idle = Math.floor(nonNeg(g.npc.idle, 0));
  g.npc.fisher.n = Math.floor(nonNeg(g.npc.fisher.n, 0));
  g.npc.fisher.assign = fixNumArr(g.npc.fisher.assign, 5, 0).map(Math.floor);
  g.npc.fisher.mastery = intRange(g.npc.fisher.mastery, 1, MAX_LEVEL, 1);
  g.npc.fisher.speed = intRange(g.npc.fisher.speed, 0, COST.classUp.max, 0);
  g.npc.fisher.bucket = intRange(g.npc.fisher.bucket, 0, COST.classUp.max, 0);

  g.npc.cleaner.n = Math.floor(nonNeg(g.npc.cleaner.n, 0));
  g.npc.cleaner.mastery = intRange(g.npc.cleaner.mastery, 1, MAX_LEVEL, 1);
  g.npc.cleaner.speed = intRange(g.npc.cleaner.speed, 0, COST.classUp.max, 0);

  g.npc.porter.n = Math.floor(nonNeg(g.npc.porter.n, 0));
  g.npc.porter.speed = intRange(g.npc.porter.speed, 0, COST.classUp.max, 0);
  g.npc.porter.cap = intRange(g.npc.porter.cap, 0, COST.classUp.max, 0);

  g.npc.seller.n = Math.floor(nonNeg(g.npc.seller.n, 0));
  g.npc.seller.speed = intRange(g.npc.seller.speed, 0, COST.classUp.max, 0);
  g.npc.seller.haggle = intRange(g.npc.seller.haggle, 0, COST.haggle.max, 0);

  g.npc.worker.n = Math.floor(nonNeg(g.npc.worker.n, 0));
  g.npc.worker.wood = Math.floor(nonNeg(g.npc.worker.wood, 0));
  g.npc.worker.stone = Math.floor(nonNeg(g.npc.worker.stone, 0));
  g.npc.worker.iron = Math.floor(nonNeg(g.npc.worker.iron, 0));
  g.npc.worker.speed = intRange(g.npc.worker.speed, 0, COST.classUp.max, 0);
  g.npc.worker.brick = Math.floor(nonNeg(g.npc.worker.brick, 0));
  for (const c of ['fisher', 'cleaner', 'porter', 'seller', 'worker'] as const) {
    const raw = (g.npc[c] as { names?: unknown }).names;
    const n = g.npc[c].n;
    g.npc[c].names = Array.from({ length: Math.min(n, 300) }, (_, i) => cleanNpcName(Array.isArray(raw) ? raw[i] : ''));
  }
  if (g.npc.worker.policy !== 'least' && !WORKER_TASKS.includes(g.npc.worker.policy)) g.npc.worker.policy = 'least';
  // eski kayıtta görevli sayısı kişi sayısını aşamaz
  {
    const w = g.npc.worker;
    let over = w.wood + w.stone + w.iron + w.brick - w.n;
    for (const k of ['brick', 'iron', 'stone', 'wood'] as const) { const cut = Math.min(over, w[k]); if (cut > 0) { w[k] -= cut; over -= cut; } }
  }
  g.furnace.left = fixNumArr(g.furnace?.left, FURNACE_MAX, 0).map((v) => Math.min(v, FURNACE.time));
  g.furnace.done = fixNumArr(g.furnace?.done, FURNACE_MAX, 0).map((v) => (v >= 1 ? 1 : 0));

  for (const id of BUILD_IDS) g.build[id] = intRange(g.build[id], 0, BUILDING_BY_ID[id].max, 0);

  g.rail.lines = fixBoolArr(g.rail.lines, 5, false);
  g.rail.wagons = intRange(g.rail.wagons, 0, RAIL.wagons.max, 0);
  g.rail.speed = intRange(g.rail.speed, 0, RAIL.speed.max, 0);
  g.rail.cap = intRange(g.rail.cap, 0, RAIL.cap.max, 0);
  g.rail.rawBelow = intRange(g.rail.rawBelow, 1, MAX_LEVEL, 1);
  g.rail.machines = intRange(g.rail.machines, 0, RAIL.machine.max, 0);
  g.rail.machineLvl = intRange(g.rail.machineLvl, 1, MAX_LEVEL, 1);
  g.rail.machineSpeed = intRange(g.rail.machineSpeed, 0, COST.machineSpeed.max, 0);
  if (g.rail.machines > 0) g.rail.machineSpeed = Math.max(g.rail.machineSpeed, machineSpeedFloor(g));
  if (g.rail.peelMode !== 'npc' && g.rail.peelMode !== 'machine') g.rail.peelMode = 'both';

  g.boat.hull = intRange(g.boat.hull, 0, BOAT.hulls.length - 1, 0);
  g.boat.motor = intRange(g.boat.motor, 0, BOAT.motor.max, 0);
  g.boat.lamp = intRange(g.boat.lamp, 0, BOAT.lamp.max, 0);
  g.boat.winch = intRange(g.boat.winch, 0, BOAT.winch.max, 0);
  g.boat.npcBoats = Math.floor(nonNeg(g.boat.npcBoats, 0));
  const a = g.npc.fisher.assign;
  for (let r = 4; r >= 3; r--) { const ex = Math.min(a[r], Math.max(0, a[3] + a[4] - g.boat.npcBoats)); a[r] -= ex; a[0] += ex; }

  g.mats.wood = nonNeg(g.mats.wood, 0);
  g.mats.stone = nonNeg(g.mats.stone, 0);
  g.mats.iron = nonNeg(g.mats.iron, 0);
  g.mats.tugla = Math.floor(nonNeg(g.mats.tugla, 0));
  g.surge.wood = nonNeg(g.surge.wood, 0);
  g.surge.stone = nonNeg(g.surge.stone, 0);
  g.surge.iron = nonNeg(g.surge.iron, 0);

  g.boss = fixBoolArr(g.boss, REGIONS.length, false);
  g.day.t = nonNeg(g.day.t, 60) % DAY_LENGTH;
  g.day.n = Math.max(1, Math.floor(nonNeg(g.day.n, 1)));
  g.day.fotd = intRange(g.day.fotd, 1, MAX_LEVEL, 1);

  const orders: Order[] = [];
  if (Array.isArray(g.orders)) {
    for (const o of g.orders as unknown[]) {
      if (!isRecord(o)) continue;
      if (typeof o.id !== 'number' || !Number.isFinite(o.id)) continue;
      if (typeof o.level !== 'number' || !Number.isFinite(o.level)) continue;
      const level = Math.floor(o.level);
      if (level < 1 || level > MAX_LEVEL) continue;
      const count = typeof o.count === 'number' && Number.isFinite(o.count) ? Math.floor(o.count) : 0;
      const left = typeof o.left === 'number' && Number.isFinite(o.left) ? o.left : 0;
      if (count < 1 || left <= 0) continue;
      orders.push({
        id: Math.floor(o.id),
        level,
        cleaned: Boolean(o.cleaned),
        count,
        left,
        reward: nonNeg(o.reward, 0),
        rep: nonNeg(o.rep, 0),
      });
    }
  }
  g.orders = orders;
  g.orderT = nonNeg(g.orderT, 60);
  g.orderId = Math.max(1, Math.floor(nonNeg(g.orderId, 1)));
  g.mUsed = nonNeg(g.mUsed, 0);
  const demandKinds = new Set<DemandKind>(['big', 'clean_catch', 'cleaned', 'behavior']);
  g.marketDemand.kind = typeof g.marketDemand.kind === 'string' && demandKinds.has(g.marketDemand.kind)
    ? g.marketDemand.kind : null;
  const demandBehaviors = new Set<Behavior>(['titrek', 'agir', 'duzenli', 'hamle', 'direncli']);
  g.marketDemand.behavior = typeof g.marketDemand.behavior === 'string' && demandBehaviors.has(g.marketDemand.behavior)
    ? g.marketDemand.behavior : g.marketDemand.kind === 'behavior' ? 'titrek' : null;
  const defaultDemandTarget = MARKET_DEMAND.quotaBase + Math.min(
    MARKET_DEMAND.quotaMax - MARKET_DEMAND.quotaBase,
    Math.floor(g.rod.lvl / MARKET_DEMAND.rodStep) * MARKET_DEMAND.quotaStep,
  );
  g.marketDemand.target = intRange(
    g.marketDemand.target,
    g.marketDemand.kind ? 1 : 0,
    MARKET_DEMAND.quotaMax,
    g.marketDemand.kind ? defaultDemandTarget : 0,
  );
  g.marketDemand.progress = intRange(g.marketDemand.progress, 0, g.marketDemand.target, 0);
  g.marketDemand.remaining = Math.max(0.001, nonNeg(g.marketDemand.remaining, MARKET_DEMAND.firstIn));
  if (g.marketDemand.kind === null) {
    g.marketDemand.behavior = null;
    g.marketDemand.target = 0;
    g.marketDemand.progress = 0;
  }

  const activeContract = sanitizeContract(g.contract);
  g.contract = activeContract && !activeContract.claimed ? activeContract : null;
  const offers: Contract[] = [];
  if (Array.isArray(g.contractOffers)) {
    for (const raw of g.contractOffers as unknown[]) {
      const c = sanitizeContract(raw);
      if (c && !c.claimed) offers.push(c);
    }
  }
  g.contractOffers = offers;
  g.contractId = Math.max(1, Math.floor(nonNeg(g.contractId, 1)));
  ensureContractOffers(g);

  g.acc.fish = fixNumArr(g.acc.fish, 5, 0);
  g.acc.rail = fixNumArr(g.acc.rail, 5, 0);
  g.acc.port = nonNeg(g.acc.port, 0);
  g.acc.mrail = nonNeg(g.acc.mrail, 0);
  g.acc.sell = nonNeg(g.acc.sell, 0);
  g.acc.wood = nonNeg(g.acc.wood, 0);
  g.acc.stone = nonNeg(g.acc.stone, 0);
  g.acc.iron = nonNeg(g.acc.iron, 0);
  g.acc.brick = Math.min(1, nonNeg(g.acc.brick, 0));
  g.acc.surge = nonNeg(g.acc.surge, 0);

  const cl: { key: string | null; left: number }[] = [];
  if (Array.isArray(g.cl)) {
    for (const c of g.cl as unknown[]) {
      if (!isRecord(c)) continue;
      const key = typeof c.key === 'string' && isValidStockKey(c.key) ? c.key : null;
      cl.push({ key, left: key ? nonNeg(c.left, 0) : 0 });
    }
  }
  g.cl = cl;
  g.flow = fixNumArr(g.flow, 4, 0);

  g.stats.caught = nonNeg(g.stats.caught, 0);
  g.stats.escaped = nonNeg(g.stats.escaped, 0);
  g.stats.cleaned = nonNeg(g.stats.cleaned, 0);
  g.stats.sold = nonNeg(g.stats.sold, 0);
  g.stats.playTime = nonNeg(g.stats.playTime, 0);

  const m = g.meta;
  m.pearls = Math.floor(nonNeg(m.pearls, 0));
  m.migrations = Math.floor(nonNeg(m.migrations, 0));
  if (m.trait !== null && !TRAITS.some((t) => t.id === m.trait)) m.trait = null;

  { // ağaç: bilinmeyen ya da üstü alınmamış düğüm atılır, seviye tavana kırpılır
    const a = isRecord(m.agac) ? m.agac as unknown as Record<string, unknown> : {}, sv = isRecord(a.sv) ? a.sv : {}, tk = isRecord(a.takili) ? a.takili : {};
    m.agac = { sv: {}, takili: {}, bedava: a.bedava === true };
    const koy = (ust: string | null) => { for (const d of AGAC) if (d.ust === ust) { const l = intRange(sv[d.id], 0, d.max, 0); if (l > 0) { m.agac.sv[d.id] = l; koy(d.id); } } };
    koy(null);
    agacBekleyen = AGAC.filter((d) => d.puan && m.agac.sv[d.id] && tk[d.id] === true).map((d) => d.id);
  }
  const talents: Record<string, number> = {};
  if (isRecord(m.talents)) {
    for (const [k, v] of Object.entries(m.talents)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) talents[k] = Math.floor(v);
    }
  }
  m.talents = talents;

  const museumSet = new Set<number>();
  if (Array.isArray(m.museum)) {
    for (const v of m.museum) {
      if (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX_LEVEL) museumSet.add(v);
    }
  }
  m.museum = [...museumSet];

  const hatIds = new Set(HATS.map((h) => h.id as string));
  const hats = Array.isArray(m.hats) ? m.hats.filter((h): h is string => typeof h === 'string' && hatIds.has(h)) : [];
  if (!hats.includes('hasir')) hats.unshift('hasir');
  m.hats = [...new Set(hats)];
  if (!m.hats.includes(m.hat)) m.hat = m.hats[0];

  // Gardırop: eski kayıtlarda bu alanlar yok; varsayılan ve doğrulama
  const skinIds = new Set(ROD_SKINS.map((x) => x.id));
  const skins = Array.isArray(m.rodSkins) ? m.rodSkins.filter((x): x is string => typeof x === 'string' && skinIds.has(x)) : [];
  if (!skins.includes('klasik')) skins.unshift('klasik');
  m.rodSkins = [...new Set(skins)];
  if (typeof m.rodSkin !== 'string' || !m.rodSkins.includes(m.rodSkin)) m.rodSkin = 'klasik';
  const o: Record<string, unknown> = isRecord(m.outfit) ? m.outfit : {};
  const col = (v: unknown, d: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffff ? v : d);
  const hs = typeof o.hairStyle === 'number' && Number.isInteger(o.hairStyle) && o.hairStyle >= 0 && o.hairStyle <= 3 ? o.hairStyle : DEFAULT_OUTFIT.hairStyle;
  const keepIds = (v: unknown, all: readonly { id: string; source: string }[]) => {
    const ids = new Set(all.map((x) => x.id));
    const out = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && ids.has(x)) : [];
    for (const x of all) if (x.source === 'start' && !out.includes(x.id)) out.push(x.id);
    return [...new Set(out)];
  };
  m.boatPaints = keepIds(m.boatPaints, BOAT_PAINTS);
  m.boatFlags = keepIds(m.boatFlags, BOAT_FLAGS);
  for (const category of WARDROBE_CATEGORIES) {
    const items = wardrobeItems(category);
    const valid = new Set(items.map((item) => item.id));
    const saved = isRecord(m.wardrobe) && Array.isArray(m.wardrobe[category]) ? m.wardrobe[category] : [];
    const owned = saved.filter((id): id is string => typeof id === 'string' && valid.has(id));
    for (const item of items) if (item.source === 'start' && !owned.includes(item.id)) owned.push(item.id);
    m.wardrobe[category] = [...new Set(owned)];
    const equipped = isRecord(m.wardrobeEquipped) ? m.wardrobeEquipped[category] : undefined;
    m.wardrobeEquipped[category] = typeof equipped === 'string' && m.wardrobe[category].includes(equipped)
      ? equipped
      : m.wardrobe[category][0];
  }
  g.boat.name = typeof g.boat.name === 'string' ? g.boat.name.replace(/[\u0000-\u001f<>]/g, '').slice(0, BOAT_NAME_MAX) : '';
  if (typeof g.boat.paint !== 'string' || !m.boatPaints.includes(g.boat.paint)) g.boat.paint = 'varsayilan';
  if (typeof g.boat.flag !== 'string' || !m.boatFlags.includes(g.boat.flag)) g.boat.flag = 'duz';
  m.outfit = { shirt: col(o.shirt, DEFAULT_OUTFIT.shirt), pants: col(o.pants, DEFAULT_OUTFIT.pants), hair: col(o.hair, DEFAULT_OUTFIT.hair), skin: col(o.skin, DEFAULT_OUTFIT.skin), hairStyle: hs };

  g.maps = Array.isArray(g.maps) ? [...new Set(g.maps.filter((x): x is number => Number.isInteger(x) && x >= 0 && x < DIG_SPOTS.length))].slice(0, MAP_MAX) : [];
  g.eventT = typeof g.eventT === 'number' && Number.isFinite(g.eventT) ? Math.min(3600, Math.max(0, g.eventT)) : firstEventGap();
  {
    const ev = g.event as unknown;
    const def = isRecord(ev) ? EVENTS.find((e) => e.id === ev.id) : undefined;
    if (isRecord(ev) && def && typeof ev.left === 'number' && Number.isFinite(ev.left) && ev.left > 0) {
      const refs: Record<string, Set<string>> = { hat: new Set(HATS.map((h) => h.id as string)), skin: new Set(ROD_SKINS.map((x) => x.id)), paint: new Set(BOAT_PAINTS.map((x) => x.id)), flag: new Set(BOAT_FLAGS.map((x) => x.id)), wardrobe: new Set(WARDROBE.map((w) => w.id)) };
      const offers = (Array.isArray(ev.offers) ? ev.offers : []).filter((o): o is { kind: 'hat' | 'skin' | 'paint' | 'flag' | 'wardrobe'; ref: string; price: number; sold: boolean } =>
        isRecord(o) && typeof o.kind === 'string' && !!refs[o.kind] && typeof o.ref === 'string' && refs[o.kind].has(o.ref) && typeof o.price === 'number' && Number.isFinite(o.price) && o.price > 0 && typeof o.sold === 'boolean').slice(0, 8);
      g.event = { id: def.id, left: Math.min(def.dur, ev.left), offers: def.id === 'tuccar' ? offers : [], done: ev.done === true };
    } else g.event = null;
  }
  {
    const gu = g.gull as unknown;
    g.gull = isRecord(gu) && typeof gu.key === 'string' && isValidStockKey(gu.key) && Number.isInteger(gu.r) && (gu.r as number) >= 0 && (gu.r as number) <= 2 && typeof gu.left === 'number' && Number.isFinite(gu.left)
      ? { key: gu.key, r: gu.r as number, left: Math.min(GULL.recover, Math.max(0, gu.left)) } : null;
  }
  const qs: Record<number, number> = {};
  if (isRecord(m.quirks)) for (const [k, v] of Object.entries(m.quirks)) { const i = Number(k); if (Number.isInteger(i) && i >= 1 && i <= 7 && typeof v === 'number' && v > 0) qs[i] = Math.floor(v); }
  m.quirks = qs;

  const ach: Record<string, true> = {};
  if (isRecord(m.ach)) {
    for (const [k, v] of Object.entries(m.ach)) if (v === true) ach[k] = true;
  }
  m.ach = ach;

  const log: Record<number, number[]> = {};
  if (isRecord(m.log)) {
    for (const [k, row] of Object.entries(m.log)) {
      const lvl = Number(k);
      if (Number.isInteger(lvl) && lvl >= 1 && lvl <= MAX_LEVEL && Array.isArray(row)) {
        log[lvl] = fixNumArr(row, SIZES.length, 0).map(Math.floor);
      }
    }
  }
  m.log = log;

  m.records.bestFish = nonNeg(m.records.bestFish, 0);
  m.records.bestCombo = Math.floor(nonNeg(m.records.bestCombo, 0));
  m.records.totalCaught = Math.floor(nonNeg(m.records.totalCaught, 0));
  syncEarnedWardrobe(g);

  g.settings.master = Math.max(0, Math.min(1, nonNeg(g.settings.master, 0.8)));
  g.settings.sfx = Math.max(0, Math.min(1, nonNeg(g.settings.sfx, 0.9)));
  g.settings.music = Math.max(0, Math.min(1, nonNeg(g.settings.music, 0.35)));
  g.settings.gfx = intRange(g.settings.gfx, 0, 2, 1);
  g.settings.seasons = g.settings.seasons !== false; // varsayılan açık
  g.settings.hideTasks = g.settings.hideTasks === true; // eski kayıtlarda yok = görev alanı açık
  g.guideStep = intRange(g.guideStep, 0, 9, 0);
  g.guideSeen = Array.isArray(g.guideSeen)
    ? [...new Set(g.guideSeen.filter((id): id is string => typeof id === 'string').slice(0, 128))]
    : [];
  g.guideBase = {
    caught: nonNeg(g.guideBase.caught),
    cleaned: nonNeg(g.guideBase.cleaned),
    sold: nonNeg(g.guideBase.sold),
    rod: Math.max(1, nonNeg(g.guideBase.rod, 1)),
    wood: nonNeg(g.guideBase.wood),
    buildings: nonNeg(g.guideBase.buildings),
    villagers: nonNeg(g.guideBase.villagers),
  };

  g.seen = Math.min(Date.now(), typeof g.seen === 'number' && Number.isFinite(g.seen) && g.seen > 0 ? g.seen : Date.now());
  for (const id of agacBekleyen) {
    const d = AGAC_BY_ID[id], p = agacPuan(g.meta);
    if (p.takili + d.puan! <= p.toplam && !(d.karsit && g.meta.agac.takili[d.karsit])) g.meta.agac.takili[id] = true;
  }
  agacBekleyen = [];
  return g;
}

function migrateV1(s: Record<string, unknown>): Game {
  const g = freshGame();
  const sizes = ['normal', 'iri', 'dev', 'altin'];
  g.coins = nonNeg(s.coins, 0);
  g.rod.lvl = intRange(s.rod, 1, 10, 1);
  g.knife.lvl = intRange(s.knife, 1, 10, 1);
  g.bucket = intRange(s.basket, 0, 30, 0);
  if (isRecord(s.inventory)) {
    for (const [k, n] of Object.entries(s.inventory)) {
      if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) continue;
      const [l, size, c] = k.split('|');
      const lvl = Number(l);
      if (!Number.isInteger(lvl) || lvl < 1 || lvl > 10) continue;
      g.kova[mk(lvl, Math.max(0, sizes.indexOf(size)), c === 's' ? 's' : 'r')] = Math.floor(n);
    }
  }
  if (isRecord(s.log)) {
    for (const [l, row] of Object.entries(s.log)) {
      const lvl = Number(l);
      if (Number.isInteger(lvl) && lvl >= 1 && lvl <= 10 && isRecord(row)) {
        g.meta.log[lvl] = sizes.map((z) => Math.floor(nonNeg(row[z], 0)));
      }
    }
  }
  return sanitizeGame(g);
}

export function parseSave(raw: string): Game | null {
  try {
    const s: unknown = JSON.parse(raw);
    if (!isRecord(s)) return null;
    if (s.v === 2 || s.version === 2) return sanitizeGame(fill(freshGame(fill(freshMeta(), s.meta)), s));
    if (isRecord(s.rod) && (s.v === 1 || s.version === 1 || (s.v === undefined && s.version === undefined))) {
      return sanitizeGame(fill(freshGame(fill(freshMeta(), s.meta)), { ...s, v: 2 }));
    }
    if (s.v === 1 || s.version === 1) return migrateV1(s);
    if (s.v === undefined && s.version === undefined) {
      if (typeof s.coins === 'number' || typeof s.rod === 'number' || isRecord(s.inventory)) return migrateV1(s);
    }
  } catch { /* bozuk kayıt */ }
  return null;
}

