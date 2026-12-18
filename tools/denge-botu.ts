// Denge botu: basit bir oyuncu modeliyle oyunu hızlıca oynar ve dönüm noktalarına kaçıncı saatte vardığını yazar.
// Mini oyunlar ve yürüme süreleri sabit sürelerle temsil edilir. Çalıştır: npm run denge
import { BOAT, BUILDINGS, CLEAN_QUALITY, FURNACE, HIRE_REQ, HIRE_TUGLA } from '../src/data/balance';
import { REGIONS, fishByLevel } from '../src/data/fish';
import { act } from '../src/game/actions';
import { benchSlots, buildCost, canPay, clicksFor, furnaceSlots, gatherClicks, hireBlocks, hireCost, hireTugla, hutUpCost, kovaCap, lineCost, matPrice, npcCap, npcCount, regionUnlocked, rollLevel, rollSize, shoreCap, villageLevel, workerSlots } from '../src/game/logic';
import { freshGame, pk, stockCount, type NpcClass } from '../src/game/state';
import { emptyReport, tick } from '../src/game/tick';

// --kilitsiz: AŞAMA 2 sınıf kilitlerini ve tuğla maliyetlerini kapatır (aynı botla kilitli/kilitsiz karşılaştırma için)
const KILITSIZ = process.argv.includes('--kilitsiz');
if (KILITSIZ) {
  for (const k of Object.keys(HIRE_REQ) as (keyof typeof HIRE_REQ)[]) delete HIRE_REQ[k];
  for (const k of Object.keys(HIRE_TUGLA) as (keyof typeof HIRE_TUGLA)[]) delete HIRE_TUGLA[k];
  for (const b of BUILDINGS) delete b.tugla;
  console.log('KİLİTSİZ mod: sınıf kilitleri ve tuğla maliyetleri kapalı');
}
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

// ---------- tuğla: oyuncu fırını + elle toplama (AŞAMA 2) ----------
// Elle toplama süresi: "orta" oyuncu modeli (tools/toplama-olcum.ts) ≈ odun 9,6 sn, taş 13,4 sn; Alet seviyesiyle kısalır.
const fresh = freshGame();
const gatherSec = (kind: 'wood' | 'stone') => (kind === 'wood' ? 9.6 : 13.4) * gatherClicks(g, kind) / gatherClicks(fresh, kind);
let manualGatherSec = 0, bricksMade = 0;
function getMats(kind: 'wood' | 'stone', n: number) {
  if (n <= 0) return;
  // pahalı değilse satın al, değilse koruya/taşlığa yürüyüp elle topla
  if (g.coins > matPrice(g, kind) * n * 3 && act.buyMat(g, kind, n)) return;
  const sec = n * gatherSec(kind) + 20;
  manualGatherSec += sec;
  spend(sec);
  act.gather(g, kind, n);
}
/** Sıradaki kilitler için gereken tuğla. */
function brickWant() {
  let want = 0;
  if (g.build.kulube >= 1 && g.build.kulube < 10) want += buildCost(g, 'kulube').tugla ?? 0;
  if (g.build.kulube >= 10 && g.kulubeLvl < 5) want += hutUpCost(g).tugla ?? 0;
  if (g.npc.porter.n < Math.ceil(Math.max(1, g.npc.fisher.n) / 2)) want += hireTugla(g, 'porter');
  if (g.benches > 0 && g.npc.cleaner.n < Math.min(g.benches, Math.max(1, g.npc.fisher.n))) want += hireTugla(g, 'cleaner');
  return want;
}
function runFurnace() {
  bricksMade += act.furnaceCollect(g);
  const slots = furnaceSlots(g);
  if (!slots) return;
  const f = g.furnace;
  let inOven = 0, free = 0;
  for (let i = 0; i < slots; i++) { if (f.left[i] > 0 || f.done[i] > 0) inOven++; else free++; }
  const start = Math.min(free, brickWant() - g.mats.tugla - inOven);
  if (start <= 0) return;
  getMats('stone', start * FURNACE.stone - g.mats.stone);
  getMats('wood', start * FURNACE.wood - g.mats.wood);
  for (let i = 0; i < start; i++) act.furnaceStart(g);
}
let rejected = 0;
/**
 * Kilit zincirindeki binalar (AŞAMA 2 ile "sıradaki hedef" oldular): Taş Ocağı 1 (fırın), Kulübe 2 (hamal),
 * Pazar 1 (satıcı), Balıkhane 1 (soyucu). Gerçek oyuncu gibi bunları öne alır; malzemesi pahalıysa elle toplar.
 */
function gateBuild() {
  const gates: [Parameters<typeof buildCost>[1], number][] = [['tasOcagi', 1], ['kulube', 2], ['pazar', 1], ['balikhane', 1]];
  for (const [id, lvl] of gates) {
    const b = BUILDINGS.find((x) => x.id === id)!;
    if (g.build[id] >= lvl || villageLevel(g) < b.vlvl) continue;
    const c = buildCost(g, id);
    if (g.coins < c.coins) return; // önce bunun parasını biriktir
    getMats('wood', (c.wood ?? 0) - g.mats.wood);
    getMats('stone', (c.stone ?? 0) - g.mats.stone);
    buyMats(c);
    if ((c.tugla ?? 0) > g.mats.tugla) return; // tuğla fırında pişiyor
    if (act.build(g, id, b)) mark(`${b.name} ${g.build[id]}`); else return;
  }
}
/** Oyuncunun panelden yaptığı gibi: fazla stoklu malzemedeki işçiyi en az stoklu (yeri olan) malzemeye kaydır. */
function rebalanceWorkers() {
  const s = workerSlots(g), w = g.npc.worker;
  const raw = (['wood', 'stone', 'iron'] as const).filter((k) => s[k] > 0);
  if (raw.length < 2) return;
  const most = raw.filter((k) => w[k] > 0).sort((a, b) => g.mats[b] - g.mats[a])[0];
  const least = raw.filter((k) => w[k] < s[k]).sort((a, b) => g.mats[a] - g.mats[b])[0];
  if (!most || !least || most === least || g.mats[most] < 3 * (g.mats[least] + 10)) return;
  act.assignWorker(g, most, -1); act.assignWorker(g, least, 1);
}
const gatesPending = () => g.build.tasOcagi < 1 || g.build.kulube < 2 || g.build.pazar < 1 || g.build.balikhane < 1;

function shop() {
  runFurnace();
  if (g.mats.tugla > 0) mark('İlk tuğla');
  if (gatesPending()) gateBuild();
  rebalanceWorkers();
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
    if (g.build.kulube >= 10 && g.kulubeLvl < 5 && npcCount(g) >= npcCap(g)) {
      const c = hutUpCost(g);
      if (g.coins >= c.coins * 1.5) { buyMats(c); if (canPay(g, c) && act.upgradeHuts(g)) { again = true; mark(`Kulübe seviye ${g.kulubeLvl}`); } }
    }
    if (npcCount(g) < npcCap(g)) {
      const f = g.npc.fisher.n, c = g.npc.cleaner.n, p = g.npc.porter.n;
      const slots = workerSlots(g);
      const workerReady = g.npc.worker.n === 0 && slots.wood + slots.stone + slots.iron > 0;
      // istek sırası; kilitli sınıf (bina şartı ya da tuğla eksik) atlanır, sıradaki açık sınıf alınır
      const wish: NpcClass[] = [];
      if (p < Math.ceil(f / 2)) wish.push('porter');
      if (c < Math.min(g.benches, f)) wish.push('cleaner');
      if (g.npc.seller.n < 1 + f / 4) wish.push('seller');
      if (workerReady) wish.push('worker');
      wish.push('fisher');
      const open = wish.filter((k) => !hireBlocks(g, k).some((b) => b.kind === 'tavan' || b.mat === 'tugla'));
      if (open[0] !== wish[0]) rejected++;
      // ilk tercih kilitliyken balıkçıyla yeri doldurmak yerine en fazla 2 balıkçıda bekle
      const cls = open.find((k) => k !== 'fisher' || f < 2 || wish[0] === 'fisher') ?? null;
      if (cls && g.coins > hireCost(g, cls) * 2 && act.hire(g, cls)) {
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

const snapAt = [1, 2, 5, 10, 20, 40];
const snaps: string[] = [];
while (t < 80 * 3600 && !(g.boss[4])) {
  const r = bestRegion();
  mark(`Bölge: ${REGIONS[r].name}`);
  // bir kova dolusu balık tut
  let ovenT = t;
  while (stockCount(g.kova) < kovaCap(g)) {
    // fırın Köy panelinden her yerden yönetilir: birkaç dakikada bir topla/yeniden doldur
    if (t - ovenT >= 150) { ovenT = t; runFurnace(); }
    const { level, off } = rollLevel(g, r);
    const boss = fishByLevel(level).boss && !g.boss[r];
    spend(4 + 4 + (off >= 0 ? 6 + off * 2 : 1) + (boss ? 20 : 0) + (r >= 3 ? 6 : 0));
    const ok = Math.random() < (boss ? 0.5 : [0.98, 0.97, 0.93, 0.8, 0.6][off + 2] ?? 0.9);
    if (ok) act.catchFish(g, { level, z: rollSize(g), clean: Math.random() < 0.5, off, toHold: false });
    if (boss && ok) mark(`Patron: ${fishByLevel(level).name}`);
  }
  spend(r >= 3 ? 40 : 25); // yürü / limana dön
  // hamal yokken kıyı kasasındaki NPC balığını oyuncu kendisi taşıyıp satar
  if (g.npc.porter.n === 0 && !g.rail.lines.some(Boolean)) {
    for (let i = 0; i < 5; i++) if (stockCount(g.shore[i]) > 0) {
      spend(20);
      act.transfer(g, `shore${i}` as 'shore0', 'kova');
      act.sell(g, 'kova');
    }
  }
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
  while (snapAt.length && t >= snapAt[0] * 3600) {
    snaps.push(`${String(snapAt[0]).padStart(3)} sa · kazanılan ${g.earned.toExponential(2)} · olta ${g.rod.lvl} · bıçak ${g.knife.lvl} · köy ${villageLevel(g)} · NPC ${npcCount(g)} · tuğla ${bricksMade} · elle toplama ${(manualGatherSec / 60).toFixed(0)} dk · sikke ${g.coins.toExponential(1)} · 🪵${g.mats.wood} 🪨${g.mats.stone} ⛓️${g.mats.iron} 🧱${g.mats.tugla} · f${g.npc.fisher.n} c${g.npc.cleaner.n} p${g.npc.porter.n} s${g.npc.seller.n} w${g.npc.worker.n} · kulübe ${g.build.kulube} balıkhane ${g.build.balikhane} ocak ${g.build.tasOcagi}`);
    snapAt.shift();
  }
}
console.log(marks.join('\n'));
console.log('\nSaatlik durum:\n' + snaps.join('\n'));
console.log(`Elle toplama toplam ${(manualGatherSec / 60).toFixed(1)} dk · fırından tuğla ${bricksMade} · kilitli alım denemesi ${rejected}`);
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
