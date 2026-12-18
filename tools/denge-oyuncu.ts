// Oyuncu modeli: oyunu gerçek kurallarla, elle yapılan işleri sabit sürelerle temsil ederek oynar.
// Yeni bir uğraş (gelir ya da malzeme kaynağı) eklersen burada oyuncuya da yaptır.
import { CLEAN_QUALITY, FURNACE, GATHER, TALENTS, type Mats } from '../src/data/balance';
import { fishByLevel } from '../src/data/fish';
import { act, ensureContractOffers } from '../src/game/actions';
import {
  buildCost, clicksFor, furnaceSlots, gatherClicks, hireTugla, hutUpCost, kovaCap, matPrice, pearlsForMigrate,
  regionUnlocked, rollLevel, rollSize, villageLevel, workerSlots,
} from '../src/game/logic';
import { freshGame, pk, stockCount, type Game } from '../src/game/state';
import { tick } from '../src/game/tick';
import { gatherYield } from '../src/game/gatherYield';
import { OFFERS, progress } from './denge-katalog';

export interface Profile {
  name: string;
  /** elci: eksik odun/taşı kendisi toplar · isci: önce satın alır ya da işçiyi bekler */
  style: 'elci' | 'isci';
  /** null: hiç göç etmez. Sayı: tur bu saati geçince (ve köy 8 olunca) göç eder. */
  migrateAfter: number | null;
}
export interface Result {
  profile: Profile;
  /** satın alma olmadan geçen en uzun süre (sn) ve başladığı an */
  maxGap: number; gapAt: number;
  /** her tur için hedef ilerlemeye tur başından itibaren ulaşma süresi (sn); runs[0] ilk tur */
  runs: Record<string, number>[];
  /** KURAL.azamiBosluk'u aşan bütün boşluklar (sn) */
  gaps: { at: number; len: number }[];
  migrations: { at: number; pearls: number }[];
  snaps: string[];
  bestProgress: number;
  manualMin: number;
  purchases: number;
}

export const GOALS = [0.5, 0.65, 0.8, 0.9] as const;

/** Elle toplama: bir ağaç/kayanın süresi ve verimi. Toplama mekaniği değişince YALNIZ burası güncellenir. */
const fresh = freshGame();
export function gatherModel(g: Game, kind: 'wood' | 'stone') {
  const base = kind === 'wood' ? 8.5 : 12.0; // 4 nokta tıklamalı toplama ölçümü (tools/toplama-olcum.ts)
  const normalYield = gatherYield(g.knife.tool);
  return {
    sec: base * gatherClicks(g, kind) / gatherClicks(fresh, kind),
    yield: normalYield * (1 + GATHER.goldChance * (GATHER.goldMultiplier - 1)),
  };
}

export function play(profile: Profile, hours: number, gapLimit: number): Result {
  let g = freshGame();
  ensureContractOffers(g);
  let t = 0, runStart = 0, lastBuy = 0, manual = 0;
  const res: Result = { profile, maxGap: 0, gapAt: 0, runs: [{}], gaps: [], migrations: [], snaps: [], bestProgress: 0, manualMin: 0, purchases: 0 };
  const noteGap = () => {
    const len = t - lastBuy;
    if (len > res.maxGap) { res.maxGap = len; res.gapAt = lastBuy; }
    if (len > gapLimit) res.gaps.push({ at: lastBuy, len });
  };
  const bought = () => { noteGap(); lastBuy = t; res.purchases++; };
  const spend = (sec: number, workWith?: 'wood' | 'stone') => {
    for (let left = sec; left > 0; left -= 1) {
      if (workWith) act.workWith(g, workWith);
      tick(g, Math.min(1, left));
    }
    t += sec;
  };

  function gather(kind: 'wood' | 'stone', n: number) {
    if (n <= 0) return;
    const m = gatherModel(g, kind);
    const nodes = Math.ceil(Math.min(n, 60) / m.yield);
    const workSec = nodes * m.sec;
    manual += workSec + 20;
    spend(workSec, kind);
    spend(20);
    const amount = Array.from({ length: nodes }, () => gatherYield(g.knife.tool, Math.random() < GATHER.goldChance))
      .reduce((sum, yieldAmount) => sum + yieldAmount, 0);
    act.gather(g, kind, amount);
  }
  /** Bedelin malzemesini sağlamaya çalışır; tuğla yalnız fırından gelir. */
  function supply(c: Mats) {
    if ((c.tugla ?? 0) > g.mats.tugla) return; // alım zaten olmaz; boşuna malzeme toplama
    for (const k of ['wood', 'stone', 'iron'] as const) {
      const need = (c[k] ?? 0) - g.mats[k];
      if (need <= 0) continue;
      const affordable = g.coins - c.coins > matPrice(g, k) * need * 2;
      if (k !== 'iron' && need <= 200 && (profile.style === 'elci' || (!affordable && g.npc.worker[k] === 0))) gather(k, need);
      else if (affordable) act.buyMat(g, k, need);
    }
  }
  /** Fırın: sıradaki alımların istediği kadar tuğla pişir. */
  function furnace() {
    act.furnaceCollect(g);
    const slots = furnaceSlots(g);
    if (!slots) return;
    let want = 0;
    if (g.build.kulube >= 1 && g.build.kulube < 10) want += buildCost(g, 'kulube').tugla ?? 0;
    if (g.build.kulube >= 10 && g.kulubeLvl < 5) want += hutUpCost(g).tugla ?? 0;
    want += hireTugla(g, 'porter') + (g.benches > 0 ? hireTugla(g, 'cleaner') : 0);
    let busy = 0;
    for (let i = 0; i < slots; i++) if (g.furnace.left[i] > 0 || g.furnace.done[i] > 0) busy++;
    const start = Math.min(slots - busy, want - g.mats.tugla - busy);
    if (start <= 0) return;
    supply({ coins: 0, stone: start * FURNACE.stone, wood: start * FURNACE.wood });
    for (let i = 0; i < start; i++) act.furnaceStart(g);
  }
  function workers() {
    const s = workerSlots(g), w = g.npc.worker;
    for (const k of ['wood', 'stone', 'iron', 'brick'] as const) while (w[k] < s[k] && act.assignWorker(g, k, 1));
    const raw = (['wood', 'stone', 'iron'] as const).filter((k) => s[k] > 0);
    const most = raw.filter((k) => w[k] > 0).sort((a, b) => g.mats[b] - g.mats[a])[0];
    const least = raw.filter((k) => w[k] < s[k]).sort((a, b) => g.mats[a] - g.mats[b])[0];
    if (most && least && most !== least && g.mats[most] >= 3 * (g.mats[least] + 10)) { act.assignWorker(g, most, -1); act.assignWorker(g, least, 1); }
  }
  /** Balıkçıları en iyi açık bölgelere dağıtır. */
  function fishers() {
    for (let r = 4; r > 0; r--) {
      if (!regionUnlocked(g, r)) continue;
      const share = Math.floor(g.npc.fisher.n / 3);
      while (g.npc.fisher.assign[r] < share && g.npc.fisher.assign[0] > 1 && act.assignFisher(g, r, 1));
    }
  }
  /** En ucuzdan başlayarak alınabilen her şeyi al. */
  function shop() {
    furnace();
    workers();
    for (let guard = 0; guard < 200; guard++) {
      const open = OFFERS.map((o) => ({ o, c: o.cost(g) })).filter((x): x is { o: typeof OFFERS[number]; c: Mats } => !!x.c && x.c.coins <= g.coins)
        .sort((a, b) => a.c.coins - b.c.coins);
      let did = false;
      for (const { o } of open) {
        const c = o.cost(g);
        if (!c || c.coins > g.coins) continue;
        supply(c);
        if (o.buy(g)) { bought(); did = true; break; }
      }
      if (!did) break;
    }
    if (g.npc.cleaner.n > 0 && g.rail.npcToMarket) act.setRule(g, { npcToMarket: false });
    fishers();
  }
  /** Gerçek oyuncu paneli istediği an açar: uzun av/soyma turunun içinde de iki dakikada bir alışveriş yapılır. */
  let lastLook = 0;
  function look() {
    if (t - lastLook < 120) return;
    lastLook = t;
    contracts();
    shop();
    talents();
    const p = progress(g);
    res.bestProgress = Math.max(res.bestProgress, p);
    for (const goal of GOALS) if (p >= goal) res.runs[res.runs.length - 1][goal] ??= t - runStart;
  }
  function talents() {
    for (let again = true; again;) {
      again = false;
      const next = TALENTS.map((x) => ({ x, cost: x.cost * ((g.meta.talents[x.id] ?? 0) + 1), lvl: g.meta.talents[x.id] ?? 0 }))
        .filter((e) => e.lvl < e.x.max && e.cost <= g.meta.pearls).sort((a, b) => a.cost - b.cost)[0];
      if (next && act.buyTalent(g, next.x.id)) { bought(); again = true; }
    }
  }
  function contracts() {
    if (g.contract && g.contract.progress >= g.contract.target) act.claimContract(g);
    ensureContractOffers(g);
    if (!g.contract && g.contractOffers[0]) {
      const best = [...g.contractOffers].sort((a, b) => Number(b.tier === 'usta') - Number(a.tier === 'usta') || b.rewardCoins - a.rewardCoins)[0];
      act.acceptContract(g, best.id);
    }
    for (const o of [...g.orders]) act.deliver(g, o.id);
  }
  function fish() {
    let r = 0;
    for (let i = 0; i < 5; i++) if (regionUnlocked(g, i)) r = i;
    let guard = 0;
    while (stockCount(g.kova) < kovaCap(g) && guard++ < 400) {
      look();
      const { level, off } = rollLevel(g, r);
      const boss = fishByLevel(level).boss && !g.boss[r];
      spend(4 + 4 + (off >= 0 ? 6 + off * 2 : 1) + (boss ? 20 : 0) + (r >= 3 ? 6 : 0));
      const ok = Math.random() < (boss ? 0.5 : [0.98, 0.97, 0.93, 0.8, 0.6][off + 2] ?? 0.9);
      if (ok) act.catchFish(g, { level, z: rollSize(g), clean: Math.random() < 0.5, off, toHold: false });
    }
    spend(r >= 3 ? 40 : 25);
  }
  function process() {
    if (g.npc.porter.n === 0 && !g.rail.lines.some(Boolean)) {
      for (let i = 0; i < 5; i++) if (stockCount(g.shore[i]) > 0) { spend(20); act.transfer(g, `shore${i}` as 'shore0', 'kova'); act.sell(g, 'kova'); }
    }
    if (g.benches > 0) {
      for (const key of Object.keys(g.kova)) {
        const p = pk(key);
        const clicks = clicksFor(p.level, p.z, g.knife.lvl);
        if (clicks > 24) continue;
        const hard = p.level - g.knife.lvl >= 3;
        for (let n = g.kova[key]; n > 0; n--) {
          spend(clicks / 6 + 0.8);
          look();
          const hits = 3 + Math.floor(Math.random() * 3), empty = Math.floor(Math.random() * 3);
          act.cleanDone(g, 'kova', key, !hard && empty / (hits + empty) <= CLEAN_QUALITY.maxEmptyClickRate, hard);
        }
      }
      spend(8);
    }
    act.sell(g, 'kova');
    if (stockCount(g.market) > 0 && g.npc.seller.n === 0) act.sell(g, 'market');
  }

  let nextSnap = 3600 * 5;
  while (t < hours * 3600) {
    fish();
    process();
    lastLook = -Infinity;
    look();
    const p = progress(g);
    if (t >= nextSnap) {
      nextSnap += t < 3600 * 20 ? 3600 * 5 : 3600 * 20;
      res.snaps.push(`${(t / 3600).toFixed(0).padStart(4)} sa · ilerleme %${(p * 100).toFixed(0)} · kazanılan ${g.earned.toExponential(1)} · olta ${g.rod.lvl} · bıçak ${g.knife.lvl} · alet ${g.knife.tool} · köy ${villageLevel(g)} · göçte inci ${pearlsForMigrate(g)} · elde inci ${g.meta.pearls}`);
    }
    if (profile.migrateAfter !== null && t - runStart >= profile.migrateAfter * 3600 && pearlsForMigrate(g) > 0) {
      const gain = pearlsForMigrate(g);
      const next = act.migrate(g);
      if (next) { g = next; ensureContractOffers(g); runStart = t; res.migrations.push({ at: t, pearls: gain }); res.runs.push({}); talents(); }
    }
  }
  noteGap();
  res.manualMin = manual / 60;
  return res;
}
