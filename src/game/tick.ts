// Ekonomi simülasyonu: NPC hattı (tut → taşı → soy → sat), işçiler, gün, siparişler.
// Çevrimdışı kazanç da aynı fonksiyonun büyük adımlarla çağrılmasıdır.
import { DAY_LENGTH, FURNACE, MARKET_DEMAND, SIZES } from '../data/balance';
import { REGIONS, fishByLevel, type Behavior } from '../data/fish';
import { tickEvents } from './events';
import { QUIRK_CHANCE_NPC, rollQuirk } from '../data/quirks';
import {
  basePrice, brickRate, cleanOutCap, furnaceSlots, cleanerCps, clicksFor, machineCps, fisherInterval, keyValue, marketCap, marketPay, porterRate, queueCap, railRate,
  rawValue, regionUnlocked, rollSize, saleMult, agacEtki, sellerRate, shoreCap, workerRate, workerSlots,
} from './logic';
import { hooks } from './actions';
import { FOREMAN_MULTIPLIER, fisherForemanTask, foremanSeconds, foremanWorkerCount, type ForemanActivity, type ForemanTask } from './foreman';
import { gatherYield } from './gatherYield';
import { demandExtra, progressContract, quietSay, settleDemand } from './progress';
import { mk, pk, stockAdd, stockCount, type DemandKind, type Game, type Stock } from './state';

export interface TickReport { caught: number; moved: number; cleaned: number; sold: number; coins: number }
export const emptyReport = (): TickReport => ({ caught: 0, moved: 0, cleaned: 0, sold: 0, coins: 0 });
const DEMAND_KINDS: DemandKind[] = ['big', 'clean_catch', 'cleaned', 'behavior'];
const DEMAND_BEHAVIORS: Behavior[] = ['titrek', 'agir', 'duzenli', 'hamle', 'direncli'];

function advanceMarketDemand(g: Game, dt: number) {
  let left = dt;
  while (left >= g.marketDemand.remaining) {
    left -= g.marketDemand.remaining;
    const previous = g.marketDemand.kind;
    const available = DEMAND_KINDS.filter((kind) =>
      (kind !== 'cleaned' || g.benches > 0) &&
      (kind !== 'behavior' || g.rod.lvl >= 3),
    );
    const choices = available.filter((kind) => kind !== previous);
    const pool = choices.length ? choices : available;
    g.marketDemand.kind = pool[Math.floor(Math.random() * pool.length)];
    g.marketDemand.behavior = g.marketDemand.kind === 'behavior'
      ? DEMAND_BEHAVIORS[Math.floor(Math.random() * DEMAND_BEHAVIORS.length)] : null;
    g.marketDemand.target = MARKET_DEMAND.quotaBase + Math.min(
      MARKET_DEMAND.quotaMax - MARKET_DEMAND.quotaBase,
      Math.floor(g.rod.lvl / MARKET_DEMAND.rodStep) * MARKET_DEMAND.quotaStep,
    );
    g.marketDemand.progress = 0;
    g.marketDemand.remaining = MARKET_DEMAND.duration;
  }
  g.marketDemand.remaining -= left;
}

function bestKey(s: Stock, ok?: (key: string) => boolean): string | null {
  let best: string | null = null, bv = -1;
  for (const k in s) {
    if (ok && !ok(k)) continue;
    const v = rawValue(k);
    if (v > bv) { bv = v; best = k; }
  }
  return best;
}

/** Çiğ bir balık kıyıdan nereye gider? */
function destOf(g: Game, key: string): 'queue' | 'market' {
  if (g.benches === 0) return 'market';
  const { level, z } = pk(key);
  if (!g.rail.sorter) return g.rail.npcToMarket ? 'market' : 'queue';
  return level < g.rail.rawBelow || (g.rail.normalRaw && z === 0) ? 'market' : 'queue';
}

function moveFromShore(g: Game, r: number, budget: number, rep: TickReport): number {
  const s = g.shore[r];
  let used = 0;
  let qn = stockCount(g.queue), mn = stockCount(g.market);
  const qc = queueCap(g), mc = marketCap(g);
  while (used < budget) {
    const key = bestKey(s, (k) => (destOf(g, k) === 'queue' ? qn < qc : mn < mc));
    if (!key) break;
    stockAdd(s, key, -1);
    if (destOf(g, key) === 'queue') { stockAdd(g.queue, key, 1); qn++; } else { stockAdd(g.market, key, 1); mn++; }
    used++; rep.moved++;
  }
  return used;
}
function moveCleaned(g: Game, budget: number): number {
  let used = 0, mn = stockCount(g.market);
  const mc = marketCap(g);
  while (used < budget && mn < mc) {
    const key = bestKey(g.cleanOut);
    if (!key) break;
    stockAdd(g.cleanOut, key, -1); stockAdd(g.market, key, 1);
    used++; mn++;
  }
  return used;
}

export function pickFotd(g: Game, rnd: () => number = Math.random) {
  let top = 10;
  for (let r = 0; r < REGIONS.length; r++) if (regionUnlocked(g, r)) top = REGIONS[r].max;
  top = Math.min(top, Math.max(g.rod.lvl + 2, g.npc.fisher.mastery));
  return 1 + Math.floor(rnd() * top);
}

export function newOrder(g: Game, rnd: () => number = Math.random) {
  let top = 10;
  for (let r = 0; r < REGIONS.length; r++) if (regionUnlocked(g, r)) top = REGIONS[r].max;
  top = Math.min(top, g.rod.lvl);
  const level = Math.max(1, top - Math.floor(rnd() * 8));
  const cleaned = g.benches > 0 && rnd() < 0.6;
  const count = 8 + Math.floor(rnd() * 24);
  const region = Math.floor((level - 1) / 10);
  g.orders.push({
    id: g.orderId++, level, cleaned, count, left: 600,
    reward: Math.round(count * basePrice(level) * (cleaned ? 2.5 : 1) * 1.5 * saleMult(g, level) * 1.3),
    rep: 6 + region * 4,
  });
}

/** Simülasyonu dt saniye ilerletir. playerAtBench: oyuncu bir tezgâhı kullanıyorsa bir soyucu bekler. */
export function tick(g: Game, dt: number, rep: TickReport = emptyReport(), playerAtBench = false, quiet = false, foremen?: readonly ForemanActivity[]): TickReport {
  const say = quiet ? quietSay : (t: string) => hooks.toast(t);
  if (quiet) g.workerAssist = { kind: null, left: 0 };
  const activities: ForemanActivity[] = quiet ? [] : (foremen ?? [g.workerAssist]).map(({ kind, left }) => ({ kind, left }));
  const assisted = (task: ForemanTask) =>
    foremanWorkerCount(g, task) > 0 ? foremanSeconds(task, dt, activities) : 0;
  const workTime = (task: ForemanTask) => dt + assisted(task) * (FOREMAN_MULTIPLIER - 1);
  advanceMarketDemand(g, dt);
  // martı: ödünç alınan balık süre dolunca (ya da çevrimdışı geçen sürede hemen) sessizce geri döner
  if (g.gull) { g.gull.left -= quiet ? 1e9 : dt; if (g.gull.left <= 0) { stockAdd(g.shore[g.gull.r], g.gull.key, 1); g.gull = null; } }
  if (!quiet) tickEvents(g, dt, say, (n) => hooks.sfx(n), (t, s) => hooks.upgrade?.({ title: t, sub: s }));
  const before = { c: rep.caught, m: rep.moved, k: rep.cleaned, s: rep.sold };
  const f = g.npc.fisher;

  // 1) balıkçılar
  let boats = g.boat.npcBoats;
  const interval = fisherInterval(g);
  for (let r = 0; r < 5; r++) {
    let n = f.assign[r];
    if (r >= 3) { n = Math.min(n, boats); boats -= n; }
    if (n <= 0 || !regionUnlocked(g, r) || f.mastery < REGIONS[r].min) continue;
    g.acc.fish[r] = Math.min(g.acc.fish[r] + (n * workTime(fisherForemanTask(r))) / interval, 50);
    const cap = shoreCap(g);
    let have = stockCount(g.shore[r]);
    // Patron türü oyuncuda kalır: oyuncu bölge patronunu yakalayana kadar NPC bir alt seviyeyi tutar.
    let lvl = Math.min(f.mastery, REGIONS[r].max);
    if (fishByLevel(lvl).boss && !g.boss[r]) lvl = Math.max(REGIONS[r].min, lvl - 1);
    while (g.acc.fish[r] >= 1) {
      g.acc.fish[r] -= 1;
      if (have >= cap) { g.acc.fish[r] = 0; break; }
      const size = rollSize(g, true);
      stockAdd(g.shore[r], mk(lvl, size, 'r', 0, rollQuirk(QUIRK_CHANCE_NPC)), 1);
      have++; rep.caught++;
      progressContract(g, 'catch', 1, say, lvl, size);
      progressContract(g, 'catch_big', 1, say, lvl, size);
    }
  }

  // 2) taşıma: önce soyulmuşlar pazara, sonra kıyıdan içeri
  const rr = railRate(g);
  g.acc.port = Math.min(g.acc.port + porterRate(g) * workTime('porter'), 400);
  if (g.rail.market) {
    g.acc.mrail = Math.min(g.acc.mrail + rr * dt, 400);
    g.acc.mrail -= moveCleaned(g, Math.floor(g.acc.mrail));
  } else g.acc.port -= moveCleaned(g, Math.floor(g.acc.port));
  for (let r = 0; r < 5; r++) {
    if (g.rail.lines[r]) {
      g.acc.rail[r] = Math.min(g.acc.rail[r] + rr * dt, 400);
      g.acc.rail[r] -= moveFromShore(g, r, Math.floor(g.acc.rail[r]), rep);
    } else if (g.acc.port >= 1) g.acc.port -= moveFromShore(g, r, Math.floor(g.acc.port), rep);
  }

  // 3) soyucular ve makineler
  const mode = g.rail.peelMode;
  const workers = mode === 'machine' ? 0 : Math.max(0, Math.min(g.npc.cleaner.n, g.benches - (playerAtBench ? 1 : 0)));
  const machines = mode === 'npc' ? 0 : g.rail.machines;
  const total = workers + machines;
  while (g.cl.length > total) {
    const idx = machines > 0 && workers < g.cl.length - machines ? workers : g.cl.length - 1;
    const [s] = g.cl.splice(idx, 1);
    if (s.key) stockAdd(g.queue, s.key, 1);
  }
  while (g.cl.length < total) g.cl.push({ key: null, left: 0 });
  const cps = cleanerCps(g), coc = cleanOutCap(g);
  let outN = stockCount(g.cleanOut);
  for (let i = 0; i < total; i++) {
    const slot = g.cl[i], machine = i >= workers;
    let budget = (machine ? machineCps(g) * dt : cps * workTime('cleaner'));
    for (let guard = 0; guard < 40 && budget > 0; guard++) {
      if (!slot.key) {
        // makineler her seviyeyi soyar; seviyelerinin üstündeki balıkta soyucu ustalığı gibi yavaşlar
        const key = bestKey(g.queue, (k) => pk(k).k === 'r');
        if (!key) break;
        const p = pk(key);
        stockAdd(g.queue, key, -1);
        slot.key = key; slot.left = clicksFor(p.level, p.z, machine ? g.rail.machineLvl : g.npc.cleaner.mastery);
      }
      const use = Math.min(budget, slot.left);
      slot.left -= use; budget -= use;
      if (slot.left > 0.0001) break;
      if (outN >= coc) break; // çıkış dolu: bekle
      const p = pk(slot.key);
      stockAdd(g.cleanOut, mk(p.level, p.z, 's', p.a, p.q), 1);
      slot.key = null; outN++; rep.cleaned++; g.stats.cleaned++;
      progressContract(g, 'clean', 1, say, p.level, p.z);
    }
  }

  // 4) satıcı
  g.mUsed = Math.max(0, g.mUsed - (300 * Math.pow(5, g.build.pazar) / 60) * dt);
  g.acc.sell = Math.min(g.acc.sell + sellerRate(g) * workTime('seller'), 400);
  while (g.acc.sell >= 1) {
    const key = bestKey(g.market);
    if (!key) { g.acc.sell = Math.min(g.acc.sell, 1); break; }
    g.acc.sell -= 1;
    stockAdd(g.market, key, -1);
    const value = keyValue(g, key, true), d = g.marketDemand;
    const wasIncomplete = d.kind !== null && d.progress < d.target;
    const paid = marketPay(g, value + demandExtra(g, key, 1, value));
    settleDemand(g, wasIncomplete, say);
    progressContract(g, 'sell', 1, say);
    g.coins += paid; g.earned += paid; rep.coins += paid; rep.sold++; g.stats.sold++;
  }

  // 5) işçiler
  const w = g.npc.worker, slots = workerSlots(g), wr = workerRate(g);
  for (const kind of ['wood', 'stone', 'iron'] as const) {
    const taskTime = kind === 'iron' ? dt : workTime(kind);
    g.acc[kind] += Math.min(w[kind], slots[kind]) * wr * (kind === 'iron' ? 0.5 : gatherYield(g.knife.tool) * (1 + g.mastery.gather * 0.03)) * (1 + agacEtki(g, kind === 'wood' ? 'odunIsci' : kind === 'stone' ? 'tasIsci' : 'demirIsci')) * taskTime;
    const n = Math.floor(g.acc[kind]);
    if (n > 0) { g.acc[kind] -= n; g.mats[kind] += n; }
  }
  g.workerAssist.left = Math.max(0, g.workerAssist.left - dt);
  if (g.workerAssist.left === 0) g.workerAssist.kind = null;
  // ocakçılar: aynı tarifle tuğla pişirir; malzeme yoksa beklerler (birikim 1 tuğlada durur)
  g.acc.brick += Math.min(w.brick, slots.brick) * brickRate(g) * workTime('brick');
  while (g.acc.brick >= 1 && g.mats.stone >= FURNACE.stone && g.mats.wood >= FURNACE.wood) {
    g.acc.brick -= 1;
    g.mats.stone -= FURNACE.stone; g.mats.wood -= FURNACE.wood; g.mats.tugla += 1;
  }
  if (g.acc.brick > 1) g.acc.brick = 1;
  // oyuncunun fırını: pişme çevrimdışı da ilerler; biten tuğla yuvada bekler (panelden "Topla")
  const fs = furnaceSlots(g);
  for (let i = 0; i < fs; i++) {
    if (g.furnace.left[i] <= 0) continue;
    g.furnace.left[i] -= dt;
    if (g.furnace.left[i] <= 0) { g.furnace.left[i] = 0; g.furnace.done[i] = 1; }
  }

  // 6) gün, siparişler, malzeme fiyatı
  g.day.t += dt;
  if (g.day.t >= DAY_LENGTH) { g.day.t -= DAY_LENGTH; g.day.n++; g.day.fotd = pickFotd(g); }
  if (g.build.lonca >= 1) {
    g.orderT -= dt;
    if (g.orderT <= 0) { g.orderT = 180; if (g.orders.length < 3) newOrder(g); }
    for (const o of g.orders) o.left -= dt;
    if (g.orders.some((o) => o.left <= 0)) g.orders = g.orders.filter((o) => o.left > 0);
  }
  g.acc.surge += dt;
  if (g.acc.surge >= 20) { g.acc.surge = 0; for (const k of ['wood', 'stone', 'iron'] as const) g.surge[k] = Math.max(0, g.surge[k] - 1); }

  // akış paneli (dakikada, yumuşatılmış)
  const a = 1 - Math.exp(-dt / 40);
  const d = [rep.caught - before.c, rep.moved - before.m, rep.cleaned - before.k, rep.sold - before.s];
  if (dt > 0) for (let i = 0; i < 4; i++) g.flow[i] += ((d[i] * 60) / dt - g.flow[i]) * a;
  for (let i = 0; i < 4; i++) if (!Number.isFinite(g.flow[i])) g.flow[i] = 0; // eski NaN'ları temizle
  g.stats.playTime += dt;
  return rep;
}

/** Hattın en dar halkası (akış panelinde kırmızı yanar). */
export function bottleneck(g: Game): number {
  if (g.npc.fisher.n === 0) return -1;
  let min = 0;
  for (let i = 1; i < 4; i++) {
    if (i === 2 && (g.benches === 0 || (g.rail.npcToMarket && !g.rail.sorter))) continue;
    if (g.flow[i] < g.flow[min] - 0.05) min = i;
  }
  return min;
}

export const sizeName = (z: number) => SIZES[z].name;
