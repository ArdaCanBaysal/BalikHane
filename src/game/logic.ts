// Saf oyun kuralları: fiyat, zar, tavanlar, maliyetler. React ve Three'den habersizdir; denge botu da bunu kullanır.
import { AGAC, AGAC_BY_ID, type Dugum, type Etki } from '../data/agac';
import { DAY_LENGTH,
  ACHIEVEMENTS, BAITS, BOAT, BUILDING_BY_ID, CLEAN, CLICK_TABLE, COST, FISHING, FURNACE, GATHER, GOLD_SPOT, HATS, HIRE_REQ, HIRE_TUGLA, HIRE_TUGLA_GROWTH, LEVEL_ROLL, MARKET_DEMAND, MASTERY, MASTERY_MAX, MAX_LEVEL, OFFLINE, PRICE, RAIL, RODS, SIZES,
  SUB_MAX, TOOL_AFTER_15, VILLAGE_REP, type BaitId, type BuildingId, type HatPassiveKind, type MasteryId, type Mats,
} from '../data/balance';
import { FESTIVAL_BONUS } from '../data/events';
import { quirkMult } from '../data/quirks';
import { ADA_SART, FISH, REGIONS, fishByLevel, regionOfLevel, type Behavior } from '../data/fish';
import { FURNACE_MAX, pk, stockCount, type DemandKind, type Game, type NpcClass } from './state';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const pw = (c: { base: number; growth: number }, lvl: number) => Math.round(c.base * Math.pow(c.growth, lvl));
const tal = (g: Game, id: string) => g.meta.talents[id] ?? 0;
const trait = (g: Game, id: string) => g.meta.trait === id;

// ---------- değer ----------
export const basePrice = (level: number) => PRICE.base * Math.pow(PRICE.growth, level - 1);
/** Yığın anahtarının çarpansız değeri (boy, soyma, temiz av dahil). */
export function rawValue(key: string) {
  const { level, z, k, a, q } = pk(key);
  return basePrice(level) * SIZES[z].value * (k === 't' ? CLEAN.tidyMult : k === 's' ? CLEAN.mult : 1) * (a ? CLEAN.cleanCatch : 1) * quirkMult(q);
}
export function regionComplete(g: Game, r: number) {
  for (let l = REGIONS[r].min; l <= REGIONS[r].max; l++) if (!g.meta.log[l]) return false;
  return true;
}
/** Çevrimdışı/NPC simülasyonu çalışırken true: şapka pasifleri uygulanmaz (çevrimdışı gelir artmasın). */
export const sim = { offline: false };
/** Takılı şapkanın bu türdeki pasifi (yoksa 0). Aynı anda tek şapka takılı olduğu için tek yerde toplanır. */
export function hatPassive(g: Game, kind: HatPassiveKind): number {
  if (sim.offline) return 0;
  const h = hatDef(g.meta.hat);
  return h.passive.kind === kind ? h.passive.value : 0;
}
export const fotdMult = (g: Game) => (2 + g.build.denizFeneri * 0.5) * (1 + hatPassive(g, 'fotd'));
/** Satış çarpanı: pazar, müze, başarımlar, şapkalar, yetenekler, kıyı özelliği, günün balığı. */
export function saleMult(g: Game, level: number, seller = false) {
  let m = 1 + g.build.pazar * 0.05;
  m *= 1 + g.meta.museum.length * 0.01;
  m *= 1 + Object.keys(g.meta.ach).length * 0.01;
  m *= 1 + hatPassive(g, 'sell');
  m *= 1 + tal(g, 'value') * 0.1;
  m *= 1 + Math.min(10, tal(g, 'harvest')) * 0.05;
  m *= 1 + g.mastery.value * 0.03;
  m *= 1 + toolBonus(g) * TOOL_AFTER_15.bonusPerLvl;
  if (regionComplete(g, regionOfLevel(level))) m *= 1.1;
  if (trait(g, 'zengin')) m *= 1.15;
  if (trait(g, 'sakin')) m *= 0.95;
  if (level === g.day.fotd) m *= fotdMult(g);
  if (seller) m *= 1 + g.npc.seller.haggle * 0.02;
  if (g.event?.id === 'festival' && !sim.offline) m *= 1 + FESTIVAL_BONUS;
  return m;
}
export const keyValue = (g: Game, key: string, seller = false) => rawValue(key) * saleMult(g, pk(key).level, seller) * (pk(key).k === 'r' ? 1 : 1 + agacEtki(g, 'soyDeger')) * (pk(key).level > 50 ? 1 + agacEtki(g, 'adaDeger') : 1);
export const marketDemandMultiplier = (kind: DemandKind) => MARKET_DEMAND.multipliers[kind];
export function matchesMarketDemand(kind: DemandKind, key: string, behavior: Behavior | null) {
  const p = pk(key);
  if (kind === 'big') return p.z >= 1;
  if (kind === 'clean_catch') return p.a === 1;
  if (kind === 'cleaned') return p.k !== 'r';
  return behavior !== null && fishByLevel(p.level).behavior === behavior;
}

/** Pazarın dakikalık tam fiyat sınırı (sikke). */
export const marketBudget = (g: Game) => 300 * Math.pow(5, g.build.pazar) * (trait(g, 'ruzgarli') ? 0.8 : 1) * (1 + g.mastery.market * 0.05);
/** v değerinde satış için gerçekten ödenen para; bütçe aşılırsa aşan kısım yarı fiyat. */
export function marketPay(g: Game, v: number) {
  const left = Math.max(0, marketBudget(g) - g.mUsed);
  g.mUsed += v;
  marketStats.full += Math.min(v, left); marketStats.half += Math.max(0, v - left);
  return Math.min(v, left) + Math.max(0, v - left) * 0.5;
}
/** Yalnız analiz için (kayda girmez): satış değerinin tam ve yarı fiyattan giden kısmı. */
export const marketStats = { full: 0, half: 0 };

// ---------- zar ----------
export const rodDef = (g: Game) => RODS.find((r) => r.id === g.rod.selected) ?? RODS[0];
export const baitDef = (id: BaitId) => BAITS.find((b) => b.id === id) ?? BAITS[0];
export const activeBait = (g: Game) => (g.bait.selected !== 'yemsiz' && (g.bait.counts[g.bait.selected] ?? 0) > 0 ? baitDef(g.bait.selected) : BAITS[0]);
export const effLuck = (g: Game, extraLuck = 0) => clamp(g.rod.luck + tal(g, 'luck') + rodDef(g).luckBonus + agacEtki(g, 'sans') + extraLuck, 0, SUB_MAX + 5) / SUB_MAX;
export const baitTargets = (bait: BaitId, region: number, rodLvl?: number) => {
  const targets = baitDef(bait).targets;
  return FISH.filter((fish) =>
    targets.includes(fish.id) &&
    regionOfLevel(fish.level) === region &&
    (rodLvl === undefined || (
      fish.level <= Math.min(REGIONS[region].max, rodLvl + 2) &&
      (!fish.boss || rodLvl >= REGIONS[region].max - 2)
    )),
  );
};
export function regionUnlocked(g: Game, r: number) {
  if (r === 0) return true;
  if (r === 1) return g.rod.lvl >= 9 && g.boss[0];
  if (r === 2) return g.rod.lvl >= 19 && g.boss[1];
  if (r === 3) return g.boat.hull >= 1;
  const ada = ADA_SART[r]; // yeni adalar: her göç sıradakini açar, gitmek için tekne gerekir
  if (ada) return g.meta.migrations >= ada.goc && g.boat.hull >= ada.hull;
  return g.boat.hull >= 3;
}
export interface RegionReq { label: string; cur: number; need: number; ok: boolean }
const req = (label: string, cur: number, need: number): RegionReq => ({ label, cur: Math.min(cur, need), need, ok: cur >= need });
export function regionReqs(g: Game, r: number): RegionReq[] {
  const boss = (i: number) => req(`${REGIONS[i].name} patronu (${fishByLevel(REGIONS[i].max).name})`, g.boss[i] ? 1 : 0, 1);
  if (r === 1) return [req('Olta seviyesi', g.rod.lvl, 9), boss(0)];
  if (r === 2) return [req('Olta seviyesi', g.rod.lvl, 19), boss(1)];
  if (r === 3) return [req('Tekne gövdesi', g.boat.hull, 1)];
  if (r === 4) return [req('Tekne gövdesi', g.boat.hull, 3)];
  if (ADA_SART[r]) return [req('Göç', g.meta.migrations, ADA_SART[r].goc), req('Tekne gövdesi', g.boat.hull, ADA_SART[r].hull)];
  return [];
}
export const nextRegion = (g: Game): number | null => { const i = REGIONS.findIndex((x) => !regionUnlocked(g, x.id)); return i < 0 ? null : i; };
/** bölgede en az bir balık yakalandı mı (meta.log'dan) */
export const regionVisited = (g: Game, r: number) => { for (let l = REGIONS[r].min; l <= REGIONS[r].max; l++) if (g.meta.log[l]) return true; return false; };
/** açık ama henüz balık tutulmamış ilk bölge (1-4) */
export const newRegion = (g: Game): number | null => { for (let r = 1; r < REGIONS.length; r++) if (regionUnlocked(g, r) && !regionVisited(g, r)) return r; return null; };
function levelDistribution(g: Game, region: number, extraLuck = 0) {
  const R = REGIONS[region];
  const S = clamp(g.rod.lvl, R.min, R.max);
  const luck = effLuck(g, extraLuck);
  return LEVEL_ROLL.map((o) => ({
    level: clamp(S + o.off, R.min, R.max),
    chance: o.base + (o.lucky - o.base) * Math.min(1, luck),
  }));
}
/** Oyuncunun bu bölgede tutacağı balık: seviye ve oltaya göre sapma. */
export function rollLevel(g: Game, region: number, rnd: () => number = Math.random, extraLuck = 0) {
  const R = REGIONS[region];
  const S = clamp(g.rod.lvl, R.min, R.max);
  let r = rnd();
  let off = 0;
  for (const outcome of levelDistribution(g, region, extraLuck)) {
    r -= outcome.chance;
    if (r <= 0) { off = outcome.level - S; break; }
  }
  const level = clamp(S + off, R.min, R.max);
  return { level, off: level - S, weak: g.rod.lvl < R.min };
}
function sizeDistribution(g: Game, boost: number, extraLuck: number) {
  const m = (1 + effLuck(g, extraLuck)) * boost * (1 + hatPassive(g, 'size'));
  const iri = SIZES[1].chance * m * (trait(g, 'bereketli') ? 2 : 1);
  const dev = SIZES[2].chance * m, altin = SIZES[3].chance * m;
  const altinChance = Math.min(1, altin);
  const devChance = Math.min(dev, Math.max(0, 1 - altin));
  const iriChance = Math.min(iri, Math.max(0, 1 - altin - dev));
  return [Math.max(0, 1 - altin - dev - iri), iriChance, devChance, altinChance];
}
export function rollSize(g: Game, npc = false, rnd: () => number = Math.random, boost = 1, extraLuck = 0) {
  if (npc) return rnd() < 0.17 ? 1 : 0;
  const [, iriChance, devChance, altinChance] = sizeDistribution(g, boost, extraLuck);
  const r = rnd();
  return r < altinChance ? 3 : r < altinChance + devChance ? 2 : r < altinChance + devChance + iriChance ? 1 : 0;
}
export function baitExtraIncome(g: Game, bait: BaitId, region: number) {
  const def = baitDef(bait);
  const targets = baitTargets(bait, region, g.rod.lvl);
  if (def.pack <= 0 || !targets.length) return 0;
  const sizeValue = (boost: number, extraLuck: number) =>
    sizeDistribution(g, boost, extraLuck).reduce((sum, chance, size) => sum + chance * SIZES[size].value, 0);
  const catchValue = (levels: { level: number; chance: number }[], size: number) =>
    levels.reduce((sum, outcome) => sum + outcome.chance * basePrice(outcome.level) * saleMult(g, outcome.level) * size, 0);
  const plainValue = catchValue(levelDistribution(g, region), sizeValue(1, 0));
  const baitLevels = levelDistribution(g, region, def.luckBonus).map((outcome) => ({
    ...outcome,
    chance: outcome.chance * (1 - def.targetChance),
  }));
  for (const target of targets) baitLevels.push({ level: target.level, chance: def.targetChance / targets.length });
  const baitValue = catchValue(baitLevels, sizeValue(def.sizeBoost, def.luckBonus));
  return (1 - FISHING.weirdChance) * (baitValue - plainValue);
}

// ---------- soyma ----------
export function clicksFor(level: number, z: number, knife: number) {
  const d = level - knife;
  const base = d <= -3 ? 1 : d >= 3 ? 14 * Math.pow(1.5, d - 3) : CLICK_TABLE[d];
  return Math.max(1, Math.ceil(base * SIZES[z].work));
}
export const clickPower = (g: Game) => (1 + tal(g, 'click') * 0.15) * (1 + agacEtki(g, 'bicakGuc')) / (1 - hatPassive(g, 'peel'));
const critLevel = (g: Game) => clamp(g.knife.crit, 0, COST.crit.max);
export const goldSpotChance = (g: Game) => critLevel(g) === 0 ? 0 : Math.min(GOLD_SPOT.chanceMax, GOLD_SPOT.chanceBase + critLevel(g) * GOLD_SPOT.chanceStep) * (takili(g, 'keskinGoz') ? 1.5 : 1) * (1 + agacEtki(g, 'altinNokta'));
export const goldSpotDuration = (g: Game) => critLevel(g) === 0 ? 0 : Math.min(GOLD_SPOT.durationMax, GOLD_SPOT.durationBase + critLevel(g) * GOLD_SPOT.durationStep);
export const autoRate = (g: Game) => (g.knife.auto > 0 ? 3 + g.knife.auto * 0.5 : 0);
/** Bir ağacı/kayayı bitirmek için gereken nokta tıkı sayısı. */
export const gatherClicks = (_g: Game, kind: 'wood' | 'stone') =>
  GATHER[kind].need;
/** Ağaçtaki/kayadaki bir noktanın ekranda kalma süresi (sn). */
export const spotLife = (g: Game, kind: 'wood' | 'stone') =>
  (GATHER[kind].spotLife + clamp(g.knife.tool, 0, COST.tool.max) * GATHER[kind].spotLifeTool) *
  (1 + hatPassive(g, 'gather') + Math.min(5, tal(g, 'gather')) * 0.08);
/** Ağaçtaki/kayadaki bir noktanın isabet yarıçapı (px). */
export const spotRadius = (g: Game, kind: 'wood' | 'stone') => (1 + agacEtki(g, kind === 'wood' ? 'odunAlan' : 'tasAlan')) * Math.min(28, GATHER[kind].spotR + clamp(g.knife.tool, 0, COST.tool.max) * GATHER[kind].spotRTool);
export const weakSpotOn = (g: Game) => spotLife(g, 'wood');
export const crackLife = (g: Game) => spotLife(g, 'stone');
export const crackRadius = (g: Game) => spotRadius(g, 'stone');
export function swingPower(_dist: number, _speed: number) { return 1; }

// ---------- tavanlar ----------
export const rodCap = (g: Game) => Math.min(MAX_LEVEL, 10 + g.build.oltaAtolyesi * 10);
export const knifeCap = (g: Game) => Math.min(MAX_LEVEL, 10 + g.build.bicakci * 10);
export const luckCap = (g: Game) => Math.min(SUB_MAX, 8 + g.build.denizFeneri * 3);
export const classCap = (g: Game) => 5 + g.build.lonca * 5;
/** kulübe başına NPC yeri: 1 + ortak kulübe seviyesi (L1 = 2 … L5 = 6) */
export const hutCap = (g: Game) => 1 + clamp(g.kulubeLvl || 1, 1, COST.kulubeLvl.max);
export const npcCap = (g: Game) => g.build.kulube * hutCap(g);
/** Kulübeleri büyütme bedeli (şu seviyeden bir üstüne) */
export function hutUpCost(g: Game): Mats {
  const c = COST.kulubeLvl, l = g.kulubeLvl - 1, m = (p: number[]) => Math.round(p[0] * Math.pow(p[1], l));
  return { coins: pw(c, l), wood: m(c.wood), stone: m(c.stone), iron: m(c.iron), tugla: m(c.tugla) };
}
export const npcCount = (g: Game) => g.npc.idle + g.npc.fisher.n + g.npc.cleaner.n + g.npc.porter.n + g.npc.seller.n + g.npc.worker.n;
export const benchSlots = (g: Game) => Math.min(10, 1 + g.build.balikhane * 2);
export const queueCap = (g: Game) => Math.max(1, g.benches) * (5 + g.queueLvl * 3);
export const cleanOutCap = (g: Game) => 20 + g.benches * 10;
export const shoreCap = (g: Game) => 20 + g.npc.fisher.bucket * 10;
export const marketCap = (g: Game) => Math.round((40 + g.build.pazar * 40) * (1 + g.mastery.market * 0.05));
export const kovaCap = (g: Game) => 10 + g.bucket * 5 + hatPassive(g, 'kova') + agacEtki(g, 'kova');
export const holdCap = (g: Game) => BOAT.hulls[g.boat.hull].hold + hatPassive(g, 'hold') + (g.boat.hull > 0 ? agacEtki(g, 'ambar') : 0);
export const holdUsed = (g: Game) => { let n = 0; for (const k in g.hold) n += g.hold[k] * (pk(k).z === 2 ? Math.max(1, 4 - g.boat.winch) : 1); return n; };
export const boatSpeed = (g: Game) => 9 * (1 + g.boat.motor * 0.1) * (1 + agacEtki(g, 'tekneHiz'));
export const workerSlots = (g: Game) => ({ wood: g.build.oduncuKampi * 2, stone: g.build.tasOcagi * 2, iron: g.build.tasOcagi >= 3 ? g.build.tasOcagi : 0, brick: g.build.tasOcagi });
/** Fırın yuvası sayısı (Taş Ocağı seviyesi). */
export const furnaceSlots = (g: Game) => clamp(g.build.tasOcagi, 0, FURNACE_MAX);
/** Ocakçı başına saniyede tuğla (oyuncunun fırın yuvasından yavaş). */
export const brickRate = (g: Game) => workerRate(g) * FURNACE.workerMult * (1 + agacEtki(g, 'tuglaHiz'));

export function villageLevel(g: Game) {
  let l = 1;
  for (let i = 1; i < VILLAGE_REP.length; i++) if (g.rep >= VILLAGE_REP[i]) l = i + 1;
  return l;
}
export const repForNext = (g: Game) => VILLAGE_REP[villageLevel(g)] ?? null;

// ---------- NPC hızları ----------
export const toolBonus = (g: Game) => Math.max(0, g.knife.tool - TOOL_AFTER_15.baseLvl);
/** Gece (köy uykuda): yetenek ağacındaki Gece vardiyası için. */
const geceMi = (g: Game) => { const f = g.day.t / DAY_LENGTH; return f > 0.65 && f < 0.985; };
const workerMasteryMult = (g: Game) => (1 + agacEtki(g, 'isciHiz')) * (takili(g, 'vardiya') && geceMi(g) ? 1.2 : 1) * (1 + g.mastery.worker * 0.03) * (1 + toolBonus(g) * TOOL_AFTER_15.bonusPerLvl);
export const fisherInterval = (g: Game) => (14 * Math.pow(0.94, g.npc.fisher.speed)) / workerMasteryMult(g) / (1 + agacEtki(g, 'balikciHiz'));
export const cleanerCps = (g: Game) => 0.4 * Math.pow(1.149, g.npc.cleaner.speed) * workerMasteryMult(g) * (takili(g, 'tezgahSefi') ? 1.35 : 1) * (1 + agacEtki(g, 'soyucuHiz'));
export const machineCps = (g: Game) => 3 * Math.pow(1.149, g.rail.machineSpeed);
export function machineSpeedFloor(g: Game) {
  const need = cleanerCps(g);
  let s = 0;
  while (3 * Math.pow(1.149, s) < need) s++;
  return s;
}
export const porterCap = (g: Game) => (2 + g.npc.porter.cap) * (g.npc.porter.cart ? 3 : 1);
// T3 ölçümü: 33/53 taşıma oranı → 36 × 33/53 ≈ 22.4 sn temel süre.
export const porterRate = (g: Game) => ((g.npc.porter.n * porterCap(g)) / (22.4 * Math.pow(0.95, g.npc.porter.speed))) * workerMasteryMult(g) * (1 + agacEtki(g, 'hamalHiz'));
export const railRate = (g: Game) => ((1 + g.rail.wagons) * (10 + g.rail.cap * 5)) / (30 * Math.pow(0.93, g.rail.speed));
export const sellerRate = (g: Game) => g.npc.seller.n * 0.15 * Math.pow(1.2, g.npc.seller.speed) * workerMasteryMult(g) * (1 + agacEtki(g, 'saticiHiz'));
export const workerRate = (g: Game) => (1 / 42) * Math.pow(1.12, g.npc.worker.speed) * workerMasteryMult(g);
export const masteryCost = (g: Game, id: MasteryId) => pw(MASTERY.find((m) => m.id === id)!, g.mastery[id]);
export function masteryBlocks(g: Game, id: MasteryId): Block[] {
  const def = MASTERY.find((m) => m.id === id);
  if (!def) return [{ kind: 'tavan', text: 'Geçersiz ustalık' }];
  if (g.mastery[id] >= MASTERY_MAX) return [{ kind: 'tavan', text: `${def.name} son seviyede (${MASTERY_MAX})` }];
  return payBlocks(g, { coins: masteryCost(g, id) });
}
export const offlineLimit = (g: Game) => (OFFLINE.baseHours + tal(g, 'offline') * 2) * 3600;
export const offlineEff = (g: Game) => Math.min(0.1, OFFLINE.maxEff, OFFLINE.eff + tal(g, 'offline') * OFFLINE.talentEff);

// ---------- maliyetler ----------
/** 50. seviyeden sonra maliyet balık değeriyle aynı hızda büyür (×1.36): ada balıkları (51–80) erişilebilir kalsın. */
const pwAda = (c: { base: number; growth: number }, lvl: number) => (lvl <= 49 ? pw(c, lvl) : Math.round(pw(c, 49) * Math.pow(1.36, lvl - 49)));
/** Bina tavanı: Olta Atölyesi ve Bıçakçı'nın 5–7. seviyeleri göçle açılır (n. göç 4+n. seviye). */
export const buildMax = (g: Game, id: BuildingId) => (id === 'oltaAtolyesi' || id === 'bicakci' ? Math.min(BUILDING_BY_ID[id].max, 4 + g.meta.migrations) : BUILDING_BY_ID[id].max);
export const rodCost = (g: Game) => pwAda(COST.rod, g.rod.lvl - 1);
export const knifeCost = (g: Game) => Math.round(pwAda(COST.knife, g.knife.lvl - 1) * (trait(g, 'bereketli') ? 1.3 : 1));
export const toolCost = (g: Game) =>
  g.knife.tool < TOOL_AFTER_15.baseLvl
    ? pw(COST.tool, g.knife.tool)
    : Math.round(pw(COST.tool, TOOL_AFTER_15.baseLvl - 1) * Math.pow(TOOL_AFTER_15.growth, g.knife.tool - (TOOL_AFTER_15.baseLvl - 1)));
export const benchCost = (g: Game) => pw(COST.bench, g.benches);
export const hireCost = (g: Game, cls: NpcClass) =>
  Math.round(pw(COST.npcHire, g.npc[cls].n) * (cls === 'seller' ? 2.5 : cls === 'worker' ? 1.5 : 1) * (trait(g, 'zengin') ? 1.25 : 1));
export function buildCost(g: Game, id: BuildingId): Mats {
  const d = BUILDING_BY_ID[id], l = g.build[id];
  const part = (p?: [number, number, number?]) => (p && l >= (p[2] ?? 0) ? Math.round(p[0] * Math.pow(p[1], l)) : 0);
  return { coins: part(d.coins), wood: part(d.wood), stone: part(d.stone), iron: part(d.iron), tugla: part(d.tugla) };
}
/** İşe alımda istenen tuğla (sınıfın ilk alımı küçük, sonra × HIRE_TUGLA_GROWTH^n). */
export const hireTugla = (g: Game, cls: NpcClass) => {
  const base = HIRE_TUGLA[cls];
  return base ? Math.round(base * Math.pow(HIRE_TUGLA_GROWTH, g.npc[cls].n)) : 0;
};
export const hireMats = (g: Game, cls: NpcClass): Mats => ({ coins: hireCost(g, cls), tugla: hireTugla(g, cls) });

// ---------- engeller: bir şey neden alınamıyor? (panel, telemetri, analiz araçları ortak kullanır) ----------
export type MatKey = 'wood' | 'stone' | 'iron' | 'tugla';
export const MAT_KEYS: MatKey[] = ['wood', 'stone', 'iron', 'tugla'];
export const MAT_NAME: Record<MatKey, string> = { wood: 'odun', stone: 'taş', iron: 'demir', tugla: 'tuğla' };
export const MAT_HINT: Record<MatKey, string> = {
  wood: 'Odun için koruda ağaçtaki noktalara tıkla, Oduncu Kampı\'nda işçiye odun görevi ver ya da pazardan al.',
  stone: 'Taş için taşlıkta kayadaki noktalara tıkla, Taş Ocağı\'nda taşçı ata ya da pazardan al.',
  iron: 'Demir için Taş Ocağı 3\'te işçiye demir görevi ver ya da pazardan al.',
  tugla: 'Tuğla için Köy sekmesindeki fırında pişir (3 taş + 2 odun) ya da Taş Ocağı\'nda ocakçı ata.',
};
/** coins: para · materyal: malzeme · tavan: seviye/bina şartı · itibar: köy seviyesi · slot: kulübe/tezgâh yeri */
export type BlockKind = 'coins' | 'materyal' | 'tavan' | 'itibar' | 'slot';
export interface Block { kind: BlockKind; text: string; mat?: MatKey; missing?: number }
export function payBlocks(g: Game, c: Mats): Block[] {
  const out: Block[] = [];
  if (c.coins > g.coins) out.push({ kind: 'coins', text: `${fmt(c.coins - g.coins)} 🪙 eksik`, missing: c.coins - g.coins });
  for (const k of MAT_KEYS) {
    const need = c[k] ?? 0;
    if (need > g.mats[k]) out.push({ kind: 'materyal', mat: k, missing: need - g.mats[k], text: `${fmt(need - g.mats[k])} ${MAT_NAME[k]} eksik` });
  }
  return out;
}
export function hutUpBlocks(g: Game): Block[] {
  if (g.kulubeLvl >= COST.kulubeLvl.max) return [{ kind: 'tavan', text: `Kulübeler son seviyede (${COST.kulubeLvl.max})` }];
  if (g.build.kulube < 10) return [{ kind: 'slot', text: '10 kulübe kurulunca kulübeler büyütülebilir' }];
  return payBlocks(g, hutUpCost(g));
}
export function buildBlocks(g: Game, id: BuildingId): Block[] {
  const d = BUILDING_BY_ID[id];
  if (g.build[id] >= d.max) return [{ kind: 'tavan', text: `${d.name} son seviyede (${d.max})` }];
  const out: Block[] = [];
  const vl = villageLevel(g);
  if (vl < d.vlvl) out.push({ kind: 'itibar', text: `Köy seviyesi ${d.vlvl} gerek (şu an ${vl}, itibar ${fmt(g.rep)} / ${fmt(VILLAGE_REP[d.vlvl - 1])})`, missing: VILLAGE_REP[d.vlvl - 1] - g.rep });
  return out.concat(payBlocks(g, buildCost(g, id)));
}
const NPC_LABEL: Record<NpcClass, string> = { fisher: 'Balıkçı', cleaner: 'Soyucu', porter: 'Hamal', seller: 'Satıcı', worker: 'İşçi' };
export function hireBlocks(g: Game, cls: NpcClass): Block[] {
  const out: Block[] = [];
  const need = (ok: boolean, text: string) => { if (!ok) out.push({ kind: 'tavan', text }); };
  if (cls === 'worker') need(g.build.oduncuKampi + g.build.tasOcagi > 0, 'İşçi için Oduncu Kampı ya da Taş Ocağı gerek');
  for (const [id, lvl] of Object.entries(HIRE_REQ[cls] ?? {}) as [BuildingId, number][]) {
    need(g.build[id] >= lvl, `${NPC_LABEL[cls]} için ${BUILDING_BY_ID[id].name} ${lvl} gerek (şu an ${g.build[id]})`);
  }
  if (npcCount(g) >= npcCap(g)) out.push({ kind: 'slot', text: `Kulübe yeri dolu (${npcCount(g)}/${npcCap(g)}): ${g.build.kulube < 10 ? 'yeni Kulübe kur' : 'kulübeleri büyüt'}` });
  return out.concat(payBlocks(g, hireMats(g, cls)).map((b) => (b.mat === 'tugla' ? { ...b, text: `${NPC_LABEL[cls]} için ${b.text}` } : b)));
}
export function lineCost(g: Game): Mats {
  const n = g.rail.lines.filter(Boolean).length;
  const k = 1 - tal(g, 'rail') * 0.15;
  return { coins: Math.round(RAIL.line.coins * Math.pow(RAIL.line.growth, n) * k), stone: Math.round(RAIL.line.stone * Math.pow(RAIL.line.matGrowth, n)), iron: Math.round(RAIL.line.iron * Math.pow(RAIL.line.matGrowth, n)) };
}
export const matPrice = (g: Game, kind: 'wood' | 'stone' | 'iron') => {
  const base = { wood: 3, stone: 4, iron: 8 }[kind], min = { wood: 5, stone: 8, iron: 20 }[kind];
  return Math.max(min, Math.round(base * basePrice(g.rod.lvl) * (1 + g.surge[kind] * 0.05)));
};
export const canPay = (g: Game, c: Mats) => g.coins >= c.coins && g.mats.wood >= (c.wood ?? 0) && g.mats.stone >= (c.stone ?? 0) && g.mats.iron >= (c.iron ?? 0) && g.mats.tugla >= (c.tugla ?? 0);
export function pay(g: Game, c: Mats) {
  if (!canPay(g, c)) return false;
  g.coins -= c.coins; g.mats.wood -= c.wood ?? 0; g.mats.stone -= c.stone ?? 0; g.mats.iron -= c.iron ?? 0; g.mats.tugla -= c.tugla ?? 0;
  return true;
}

export const pearlsForMigrate = (g: Game) => Math.max(0, Math.floor(20 * Math.log10(g.earned / 1e8)));
export const kovaFull = (g: Game) => stockCount(g.kova) >= kovaCap(g);
export const hatDef = (id: string) => HATS.find((h) => h.id === id) ?? HATS[0];
export const achDef = (id: string) => ACHIEVEMENTS.find((a) => a.id === id);

export function fmt(n: number): string {
  if (!isFinite(n)) return '∞';
  if (n < 10000) return Math.floor(n).toLocaleString('tr-TR');
  const units = ['', 'B', 'Mn', 'Mr', 'Tr', 'Kt'];
  let u = 0, v = n;
  while (v >= 1000 && u < units.length - 1) { v /= 1000; u++; }
  return v.toLocaleString('tr-TR', { maximumFractionDigits: v < 100 ? 1 : 0 }) + ' ' + units[u];
}

// ---------- yetenek ağacı ----------
/** Küçük düğümlerin bir etkiye toplam katkısı (ör. 0.18 = %18). Bilinen düğümlerden, seviye tavanıyla. */
export function agacEtki(g: Game, e: Etki) { const sv = g.meta.agac?.sv; let t = 0; if (sv) for (const d of ETKI[e] ?? []) t += Math.min(d.max, sv[d.id] ?? 0) * d.adim!; return t; }
const ETKI = AGAC.reduce<Partial<Record<Etki, Dugum[]>>>((m, d) => { if (d.etki) (m[d.etki] ??= []).push(d); return m; }, {});
/** Düğümün sıradaki seviyesinin bedeli: sikke ×kat, malzeme ×1.6. */
export function agacBedel(d: Dugum, sv: number): Mats {
  const k = (n: number | undefined, c: number) => (n ? Math.round(n * Math.pow(c, sv)) : undefined);
  return { coins: k(d.cost.coins, d.kat)!, wood: k(d.cost.wood, 1.6), stone: k(d.cost.stone, 1.6), iron: k(d.cost.iron, 1.6), tugla: k(d.cost.tugla, 1.6) };
}
export const agacAlinir = (g: Game, d: Dugum) => (g.meta.agac.sv[d.id] ?? 0) < d.max && (!d.ust || (g.meta.agac.sv[d.ust] ?? 0) > 0) && g.meta.pearls >= (d.pearls ?? 0) && canPay(g, agacBedel(d, g.meta.agac.sv[d.id] ?? 0));
/** Şu an alınabilen en ucuz düğüm (sikkeye göre). */
export const agacEnUcuz = (g: Game): Dugum | null => AGAC.filter((d) => agacAlinir(g, d)).sort((a, b) => agacBedel(a, g.meta.agac.sv[a.id] ?? 0).coins - agacBedel(b, g.meta.agac.sv[b.id] ?? 0).coins)[0] ?? null;
/** Düğüm etkin mi (puanla takılı). */
export function takili(g: Game, id: string) { return !!g.meta.agac?.takili[id]; }
/** Ustalık puanı kaynakları: hepsi göçte korunan kayıtlardan okunur, bu yüzden eski kayıt puanlarını hazır bulur. */
export function agacPuanKaynak(m: Game['meta']) {
  const lv = Object.keys(m.log).map(Number).filter((l) => FISH[l - 1] && m.log[l].some((n) => n > 0));
  return { tur: lv.length, patron: 3 * lv.filter((l) => FISH[l - 1].boss).length, basarim: Object.keys(m.ach).length, goc: 2 * Math.min(10, m.migrations) };
}
export function agacPuan(m: Game['meta']) {
  const k = agacPuanKaynak(m);
  return { toplam: k.tur + k.patron + k.basarim + k.goc, takili: Object.keys(m.agac.takili).reduce((a, id) => a + (AGAC_BY_ID[id]?.puan ?? 0), 0) };
}
/** Göç dışında puanları geri alma bedeli: o anki olta seviyesinin fiyatı. */
export const agacDagitBedel = (g: Game) => Math.max(1000, rodCost(g));
