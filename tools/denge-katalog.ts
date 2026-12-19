// Oyunda para / malzeme / inci ile alınabilen HER ŞEY burada listelenir. Denge botu "alınacak bir şey var mı,
// oyuncu ne kadar ilerledi" sorularını bu listeden yanıtlar. Yeni bir satın alma eklersen buraya da ekle:
// COST / RAIL / BOAT içine girip burada karşılığı olmayan anahtar botu hata ile durdurur.
import { BOAT, BUILDINGS, COST, MASTERY, MASTERY_MAX, RAIL, RODS, type Mats } from '../src/data/balance';
import { act } from '../src/game/actions';
import {
  benchCost, benchSlots, buildCost, classCap, hireBlocks, hireMats, hutUpCost, knifeCap, knifeCost, lineCost, luckCap, masteryBlocks, masteryCost, pw,
  regionUnlocked, rodCap, rodCost, toolCost, villageLevel,
} from '../src/game/logic';
import type { Game, NpcClass } from '../src/game/state';

export interface Offer {
  id: string;
  /** COST.x / RAIL.x / BOAT.x anahtarı (kapsam denetimi için) */
  covers: string;
  level: (g: Game) => number;
  /** Nihai tavan (bina şartından bağımsız). İlerleme yüzdesi bundan hesaplanır. */
  max: () => number;
  /** Şu an alınabilir durumdaysa bedeli; tavanda ya da kilitliyse null. Para yetip yetmediğine bakmaz. */
  cost: (g: Game) => Mats | null;
  buy: (g: Game) => boolean;
}

const coins = (n: number): Mats => ({ coins: n });
const list: Offer[] = [];
const add = (o: Offer) => list.push(o);

add({ id: 'olta', covers: 'COST.rod', level: (g) => g.rod.lvl - 1, max: () => 49, cost: (g) => (g.rod.lvl < rodCap(g) ? coins(rodCost(g)) : null), buy: (g) => act.buyRod(g, 'lvl') });
for (const p of ['reel', 'line', 'luck'] as const) {
  add({ id: p, covers: `COST.${p}`, level: (g) => g.rod[p], max: () => COST[p].max, cost: (g) => (g.rod[p] < (p === 'luck' ? luckCap(g) : COST[p].max) ? coins(pw(COST[p], g.rod[p])) : null), buy: (g) => act.buyRod(g, p) });
}
for (const r of RODS.filter((x) => x.cost > 0)) {
  add({ id: `olta-modeli-${r.id}`, covers: 'RODS', level: (g) => (g.rod.owned.includes(r.id) ? 1 : 0), max: () => 1, cost: (g) => (g.rod.owned.includes(r.id) ? null : coins(r.cost)), buy: (g) => act.buyRodModel(g, r.id) });
}
add({ id: 'kova', covers: 'COST.bucket', level: (g) => g.bucket, max: () => COST.bucket.max, cost: (g) => (g.bucket < COST.bucket.max ? coins(pw(COST.bucket, g.bucket)) : null), buy: (g) => act.buyBucket(g) });
add({ id: 'bicak', covers: 'COST.knife', level: (g) => g.knife.lvl - 1, max: () => 49, cost: (g) => (g.knife.lvl < knifeCap(g) ? coins(knifeCost(g)) : null), buy: (g) => act.buyKnife(g, 'lvl') });
for (const p of ['crit', 'auto', 'tool'] as const) {
  add({ id: p, covers: `COST.${p}`, level: (g) => g.knife[p], max: () => COST[p].max, cost: (g) => (g.knife[p] < COST[p].max ? coins(p === 'tool' ? toolCost(g) : pw(COST[p], g.knife[p])) : null), buy: (g) => act.buyKnife(g, p) });
}
add({ id: 'tezgah', covers: 'COST.bench', level: (g) => g.benches, max: () => 10, cost: (g) => (g.benches < benchSlots(g) ? coins(benchCost(g)) : null), buy: (g) => act.buyBench(g) });
add({ id: 'kuyruk', covers: 'COST.queue', level: (g) => g.queueLvl, max: () => COST.queue.max, cost: (g) => (g.benches > 0 && g.queueLvl < COST.queue.max ? coins(pw(COST.queue, g.queueLvl)) : null), buy: (g) => act.buyQueue(g) });
for (const b of BUILDINGS) {
  add({ id: `bina-${b.id}`, covers: 'BUILDINGS', level: (g) => g.build[b.id], max: () => b.max, cost: (g) => (g.build[b.id] < b.max && villageLevel(g) >= b.vlvl ? buildCost(g, b.id) : null), buy: (g) => act.build(g, b.id, b) });
}
add({ id: 'kulube-seviyesi', covers: 'COST.kulubeLvl', level: (g) => g.kulubeLvl - 1, max: () => COST.kulubeLvl.max - 1, cost: (g) => (g.build.kulube >= 10 && g.kulubeLvl < COST.kulubeLvl.max ? hutUpCost(g) : null), buy: (g) => act.upgradeHuts(g) });

/** Oyuncunun istek sırasındaki ilk açık sınıf (hepsi aynı kulübe yerlerini paylaşır). */
export function wantedHire(g: Game): NpcClass | null {
  const f = g.npc.fisher.n, c = g.npc.cleaner.n, p = g.npc.porter.n;
  const wish: NpcClass[] = [];
  if (p < Math.ceil(f / 2)) wish.push('porter');
  if (c < Math.min(g.benches, f)) wish.push('cleaner');
  if (g.npc.seller.n < 1 + f / 4) wish.push('seller');
  if (g.npc.worker.n < 4 && g.build.oduncuKampi + g.build.tasOcagi > 0) wish.push('worker');
  wish.push('fisher');
  return wish.find((k) => !hireBlocks(g, k).some((b) => b.kind === 'tavan' || b.kind === 'slot' || b.mat === 'tugla')) ?? null;
}
add({
  id: 'koylu', covers: 'COST.npcHire',
  level: (g) => g.npc.fisher.n + g.npc.cleaner.n + g.npc.porter.n + g.npc.seller.n + g.npc.worker.n, max: () => 60,
  cost: (g) => { const k = wantedHire(g); return k ? hireMats(g, k) : null; },
  buy: (g) => { const k = wantedHire(g); return k ? act.hire(g, k) : false; },
});

const classStats: [NpcClass, 'speed' | 'cap' | 'bucket' | 'haggle'][] = [
  ['fisher', 'speed'], ['fisher', 'bucket'], ['cleaner', 'speed'], ['porter', 'speed'], ['porter', 'cap'], ['seller', 'speed'], ['seller', 'haggle'], ['worker', 'speed'],
];
for (const [cls, stat] of classStats) {
  const def = stat === 'haggle' ? COST.haggle : COST.classUp;
  const value = (g: Game) => (g.npc[cls] as unknown as Record<string, number>)[stat];
  add({ id: `${cls}-${stat}`, covers: stat === 'haggle' ? 'COST.haggle' : 'COST.classUp', level: value, max: () => def.max, cost: (g) => (g.npc[cls].n > 0 && value(g) < Math.min(def.max, classCap(g)) ? coins(pw(def, value(g))) : null), buy: (g) => act.classUp(g, cls, stat) });
}
add({ id: 'balikci-ustalik', covers: 'COST.fisherMastery', level: (g) => g.npc.fisher.mastery - 1, max: () => 99, cost: (g) => (g.npc.fisher.n > 0 && g.npc.fisher.mastery < g.rod.lvl ? coins(pw(COST.fisherMastery, g.npc.fisher.mastery - 1)) : null), buy: (g) => act.classUp(g, 'fisher', 'mastery') });
add({ id: 'soyucu-ustalik', covers: 'COST.cleanerMastery', level: (g) => g.npc.cleaner.mastery - 1, max: () => 99, cost: (g) => (g.npc.cleaner.n > 0 && g.npc.cleaner.mastery < g.knife.lvl ? coins(pw(COST.cleanerMastery, g.npc.cleaner.mastery - 1)) : null), buy: (g) => act.classUp(g, 'cleaner', 'mastery') });

add({ id: 'el-arabasi', covers: 'RAIL.cart', level: (g) => (g.npc.porter.cart ? 1 : 0), max: () => 1, cost: (g) => (!g.npc.porter.cart && g.npc.porter.n > 0 ? RAIL.cart : null), buy: (g) => act.buyCart(g) });
for (let r = 0; r < 5; r++) {
  add({ id: `ray-hatti-${r}`, covers: 'RAIL.line', level: (g) => (g.rail.lines[r] ? 1 : 0), max: () => 1, cost: (g) => (!g.rail.lines[r] && g.build.rayAtolyesi >= 1 && regionUnlocked(g, r) ? lineCost(g) : null), buy: (g) => act.buyLine(g, r) });
}
for (const [what, key] of [['market', 'marketRail'], ['sorter', 'sorter']] as const) {
  add({ id: `ray-${key}`, covers: `RAIL.${key}`, level: (g) => (g.rail[what] ? 1 : 0), max: () => 1, cost: (g) => (!g.rail[what] && g.build.rayAtolyesi >= 2 ? RAIL[key] : null), buy: (g) => act.buyRailExtra(g, what) });
}
for (const s of ['wagons', 'speed', 'cap'] as const) {
  add({ id: `ray-${s}`, covers: `RAIL.${s}`, level: (g) => g.rail[s], max: () => RAIL[s].max, cost: (g) => (g.rail.lines.some(Boolean) && g.rail[s] < RAIL[s].max ? coins(pw(RAIL[s], g.rail[s])) : null), buy: (g) => act.railUp(g, s) });
}
add({ id: 'makine', covers: 'RAIL.machine', level: (g) => g.rail.machines, max: () => RAIL.machine.max, cost: (g) => (g.build.rayAtolyesi >= 3 && g.rail.machines < RAIL.machine.max ? coins(pw(RAIL.machine, g.rail.machines)) : null), buy: (g) => act.buyMachine(g) });
add({ id: 'makine-seviyesi', covers: 'COST.machineLevel', level: (g) => Math.max(0, g.rail.machineLvl - 1), max: () => 49, cost: (g) => (g.rail.machines > 0 && g.rail.machineLvl < g.knife.lvl ? coins(pw(COST.machineLevel, g.rail.machineLvl - 1)) : null), buy: (g) => act.machineUp(g) });
add({ id: 'makine-hizi', covers: 'COST.machineSpeed', level: (g) => g.rail.machineSpeed, max: () => COST.machineSpeed.max, cost: (g) => (g.rail.machines > 0 && g.rail.machineSpeed < COST.machineSpeed.max ? coins(pw(COST.machineSpeed, g.rail.machineSpeed)) : null), buy: (g) => act.machineSpeedUp(g) });

add({ id: 'tekne-govdesi', covers: 'BOAT.hullCost', level: (g) => g.boat.hull, max: () => BOAT.hulls.length - 1, cost: (g) => { const c = BOAT.hullCost[g.boat.hull + 1]; return c && g.build.tersane >= g.boat.hull + 1 ? c : null; }, buy: (g) => act.buyHull(g) });
for (const s of ['motor', 'lamp', 'winch'] as const) {
  add({ id: `tekne-${s}`, covers: `BOAT.${s}`, level: (g) => g.boat[s], max: () => BOAT[s].max, cost: (g) => (g.boat.hull > 0 && g.boat[s] < BOAT[s].max ? coins(pw(BOAT[s], g.boat[s])) : null), buy: (g) => act.boatUp(g, s) });
}
add({ id: 'balikci-teknesi', covers: 'BOAT.npcBoat', level: (g) => g.boat.npcBoats, max: () => 6, cost: (g) => (g.build.tersane >= 2 && g.boat.npcBoats < 6 ? coins(pw(BOAT.npcBoat, g.boat.npcBoats)) : null), buy: (g) => act.buyNpcBoat(g) });
for (const m of MASTERY) {
  add({
    id: `ustalik-${m.id}`, covers: `MASTERY.${m.id}`, level: (g) => g.mastery[m.id], max: () => MASTERY_MAX,
    cost: (g) => (masteryBlocks(g, m.id).some((b) => b.kind !== 'coins' && b.kind !== 'materyal') ? null : coins(masteryCost(g, m.id))),
    buy: (g) => act.buyMastery(g, m.id),
  });
}

export const OFFERS: readonly Offer[] = list;

/** Katalogda karşılığı olmayan maliyet anahtarları. Boş olmalı. */
export function uncovered(): string[] {
  const have = new Set(list.map((o) => o.covers));
  const want = [
    ...Object.keys(COST).map((k) => `COST.${k}`),
    ...Object.keys(RAIL).map((k) => `RAIL.${k}`),
    ...Object.keys(BOAT).filter((k) => !['hulls', 'band4', 'band5'].includes(k)).map((k) => `BOAT.${k}`),
  ];
  return want.filter((k) => !have.has(k));
}
/** Tek turdaki ilerleme: alınmış seviyelerin, alınabilecek bütün seviyelere oranı (0..1). */
export function progress(g: Game) {
  let got = 0, all = 0;
  for (const o of list) { const m = o.max(); got += Math.min(m, o.level(g)) / m; all += 1; }
  return got / all;
}
