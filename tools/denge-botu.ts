// Denge botu: basit bir oyuncu modeliyle oyunu hızlıca oynar ve dönüm noktalarına kaçıncı saatte vardığını yazar.
// Mini oyunlar ve yürüme süreleri sabit sürelerle temsil edilir. Çalıştır: npm run denge
import { BOAT, BUILDINGS, CLEAN_QUALITY } from '../src/data/balance';
import { REGIONS, fishByLevel } from '../src/data/fish';
import { act } from '../src/game/actions';
import { benchSlots, buildCost, canPay, clicksFor, hireCost, kovaCap, lineCost, matPrice, npcCap, npcCount, regionUnlocked, rollLevel, rollSize, shoreCap, villageLevel, workerSlots } from '../src/game/logic';
import { freshGame, pk, stockCount } from '../src/game/state';
import { emptyReport, tick } from '../src/game/tick';

const g = freshGame();
let t = 0;
const marks: string[] = [];
const seen = new Set<string>();
const mark = (name: string) => { if (!seen.has(name)) { seen.add(name); marks.push(`${(t / 3600).toFixed(1).padStart(6)} sa  ${name}`); } };
const spend = (dt: number) => { for (let x = 0; x < dt; x += 1) tick(g, 1); t += dt; };
const bestRegion = () => { let r = 0; for (let i = 0; i < 5; i++) if (regionUnlocked(g, i)) r = i; return r; };
const botCleanQuality = () => {
  const targetHits = 3 + Math.floor(Math.random() * 3);
  const emptyClicks = Math.floor(Math.random() * 3);
  return targetHits >= CLEAN_QUALITY.minTargetHits
    && emptyClicks / (targetHits + emptyClicks) <= CLEAN_QUALITY.maxEmptyClickRate;
};

function buyMats(cost: { wood?: number; stone?: number; iron?: number }) {
  for (const k of ['wood', 'stone', 'iron'] as const) {
    const need = (cost[k] ?? 0) - g.mats[k];
    if (need > 0 && g.coins > matPrice(g, k) * need * 3) act.buyMat(g, k, need);
  }
}

function shop() {
  for (let again = true, guard = 0; again && guard < 60; guard++) {
    again = false;
    if (g.knife.lvl < g.rod.lvl && act.buyKnife(g, 'lvl')) again = true;
    if (act.buyRod(g, 'lvl')) again = true;
    for (const p of ['reel', 'line', 'luck'] as const) if (g.rod[p] < g.rod.lvl / 2.5 && act.buyRod(g, p)) again = true;
    if (g.bucket < 8 + g.rod.lvl / 3 && act.buyBucket(g)) again = true;
    if (g.benches < benchSlots(g) && act.buyBench(g)) again = true;
    for (const b of BUILDINGS) {
      if (g.build[b.id] >= b.max || villageLevel(g) < b.vlvl) continue;
      const c = buildCost(g, b.id);
      if (g.coins < c.coins * 1.5) continue;
      buyMats(c);
      if (canPay(g, c) && act.build(g, b.id, b)) { again = true; mark(`${b.name} ${g.build[b.id]}`); }
    }
    if (npcCount(g) < npcCap(g)) {
      const f = g.npc.fisher.n, c = g.npc.cleaner.n, p = g.npc.porter.n;
      const slots = workerSlots(g);
      const workerReady = g.npc.worker.n === 0 && slots.wood + slots.stone + slots.iron > 0;
      const cls = p < Math.ceil(f / 2) ? 'porter' : c < Math.min(g.benches, f) ? 'cleaner' : g.npc.seller.n < 1 + f / 4 ? 'seller' : workerReady ? 'worker' : 'fisher';
      if (g.coins > hireCost(g, cls) * 2 && act.hire(g, cls)) {
        again = true;
        mark(cls === 'worker' ? 'İlk işçi' : `İlk ${cls}`);
      }
    }
    if (g.npc.fisher.n > 0) {
      if (g.npc.fisher.mastery < g.rod.lvl && act.classUp(g, 'fisher', 'mastery')) again = true;
      if (g.npc.cleaner.mastery < g.knife.lvl && act.classUp(g, 'cleaner', 'mastery')) again = true;
      for (const [cls, stat] of [['fisher', 'speed'], ['cleaner', 'speed'], ['porter', 'cap'], ['porter', 'speed'], ['seller', 'speed'], ['fisher', 'bucket']] as const) {
        if (g.npc[cls].n > 0 && g.coins > 30000 && act.classUp(g, cls, stat)) again = true;
      }
      if (g.npc.cleaner.n > 0 && g.rail.npcToMarket) act.setRule(g, { npcToMarket: false });
    }
    for (let r = 0; r < 5; r++) if (!g.rail.lines[r] && g.npc.fisher.assign[r] > 0) {
      buyMats(lineCost(g));
      if (act.buyLine(g, r)) {
        again = true;
        mark(g.rail.lines.filter(Boolean).length === 1 ? `İlk ray: ${REGIONS[r].name}` : `Ray hattı ${REGIONS[r].name}`);
      }
    }
    const hullCost = BOAT.hullCost[g.boat.hull + 1];
    if (hullCost) buyMats(hullCost);
    if (act.buyHull(g)) {
      again = true;
      mark(g.boat.hull === 1 ? 'İlk tekne: Sandal' : `Tekne gövdesi ${g.boat.hull}`);
    }
    for (const s of ['wagons', 'speed', 'cap'] as const) if (g.coins > 1e6 && act.railUp(g, s)) again = true;
  }
}

while (t < 80 * 3600 && !(g.boss[4])) {
  const r = bestRegion();
  mark(`Bölge: ${REGIONS[r].name}`);
  // bir kova dolusu balık tut
  while (stockCount(g.kova) < kovaCap(g)) {
    const { level, off } = rollLevel(g, r);
    const boss = fishByLevel(level).boss && !g.boss[r];
    spend(4 + 4 + (off >= 0 ? 6 + off * 2 : 1) + (boss ? 20 : 0) + (r >= 3 ? 6 : 0));
    const ok = Math.random() < (boss ? 0.5 : [0.98, 0.97, 0.93, 0.8, 0.6][off + 2] ?? 0.9);
    if (ok) act.catchFish(g, { level, z: rollSize(g), clean: Math.random() < 0.5, off, toHold: false });
    if (boss && ok) mark(`Patron: ${fishByLevel(level).name}`);
  }
  spend(r >= 3 ? 40 : 25); // yürü / limana dön
  if (g.benches > 0) {
    for (const key of Object.keys(g.kova)) {
      const p = pk(key);
      const clicks = clicksFor(p.level, p.z, g.knife.lvl);
      if (clicks > 24) continue;
      const hard = p.level - g.knife.lvl >= 3;
      for (let n = g.kova[key]; n > 0; n--) { spend(clicks / 6 + 0.8); act.cleanDone(g, 'kova', key, !hard && botCleanQuality(), hard); }
    }
    spend(8);
  }
  if (act.sell(g, 'kova')) mark('İlk satış');
  if (stockCount(g.market) > 0 && g.npc.seller.n === 0 && act.sell(g, 'market')) mark('İlk satış');
  for (const o of g.orders) act.deliver(g, o.id);
  shop();
  if (g.rod.lvl % 10 === 0) mark(`Olta ${g.rod.lvl}`);
  if (villageLevel(g) >= 8) mark('Göç açıldı (köy seviyesi 8)');
}
console.log(marks.join('\n'));
console.log(`\nBitiş: ${(t / 3600).toFixed(1)} saat · olta ${g.rod.lvl} · bıçak ${g.knife.lvl} · köy ${villageLevel(g)} · NPC ${npcCount(g)} · sikke ${Math.round(g.coins).toExponential(2)}`);
console.log(`Akış/dk: tutulan ${g.flow[0].toFixed(1)} taşınan ${g.flow[1].toFixed(1)} soyulan ${g.flow[2].toFixed(1)} satılan ${g.flow[3].toFixed(1)}`);

const probe = freshGame();
probe.npc.fisher.n = 1;
probe.npc.fisher.assign[0] = 1;
probe.npc.porter.n = 1;
probe.npc.seller.n = 1;
const probeReport = emptyReport();
let seed = 0xD3A6CE;
const originalRandom = Math.random;
Math.random = () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let value = seed;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
};
let firstShoreFull: number | null = null;
let shoreFullSeconds = 0;
try {
  for (let second = 1; second <= 600; second++) {
    tick(probe, 1, probeReport);
    if (stockCount(probe.shore[0]) >= shoreCap(probe)) {
      firstShoreFull ??= second;
      shoreFullSeconds++;
    }
  }
} finally {
  Math.random = originalRandom;
}
console.log(`ÖNCE · 10 dk (seed 0xD3A6CE, 1 balıkçı + 1 hamal + 1 satıcı): yakalanan ${probeReport.caught} · taşınan ${probeReport.moved} · satılan ${probeReport.sold} · kıyı deposu ilk dolum ${firstShoreFull === null ? 'yok' : `${firstShoreFull} sn`} · dolu ${shoreFullSeconds} sn`);
