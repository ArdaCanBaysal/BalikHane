// Fiyat analizi: balance.ts maliyet formüllerinden her yükseltme türü için sv 1-20 maliyet tablosu ve
// "bu seviyeye gelmek kaç dakika kazanç ister". YALNIZCA RAPORLAR, hiçbir fiyatı değiştirmez. Çalıştır: npm run fiyat-analizi
import { BOAT, BUILDINGS, CLEAN, COST, LEVEL_ROLL, PRICE, SIZES } from '../src/data/balance';
import { REGIONS } from '../src/data/fish';
import { basePrice, clicksFor, fmt, pw } from '../src/game/logic';

// ---------- kazanç modeli (denge botuyla aynı oyuncu modeli: tools/denge-botu.ts) ----------
// Bot: balık başına 4 (atış) + 4 (bekleme) + 6 + 2·sapma sn (mini oyun), sonra soyma (tık/6 + 0,8 sn), kova başına ~25 sn yürüme.
// Değer: basePrice(seviye) × ortalama boy değeri × soyma çarpanı (yarısı temiz). Pazar doygunluğu ve NPC geliri YOK: yalnızca elle oynayan oyuncu.
const sizeEV = SIZES.reduce((a, s) => a + s.chance * s.value, 0);
const cleanEV = (CLEAN.mult + CLEAN.tidyMult) / 2 * (1 + (CLEAN.cleanCatch - 1) / 2);
const offEV = LEVEL_ROLL.reduce((a, o) => a + o.base * o.off, 0);
/** oltası L olan oyuncunun dakikalık kazancı (elle) */
export function incomePerMin(L: number) {
  const lvl = Math.max(1, L + offEV);
  const kova = 10 + Math.min(30, 8 + L / 3) * 5;
  const catchSec = 4 + 4 + 6 + Math.max(0, offEV) * 2;
  const cleanSec = clicksFor(Math.round(lvl), 0, L) / 6 + 0.8;
  const perFish = catchSec + cleanSec + 25 / kova;
  const value = basePrice(lvl) * sizeEV * cleanEV;
  return (60 * value) / perFish;
}
const dk = (coins: number, L: number) => coins / incomePerMin(L);
const fmtDk = (m: number) => (m < 1 ? '<1dk' : m < 600 ? `${m.toFixed(0)}dk` : `${(m / 60).toFixed(0)}sa`);

type Row = { name: string; cost: (n: number) => number | null; ref: (n: number) => number; note: string };
// cost(n): n. seviyeye ÇIKIŞ maliyeti (oyundaki act.* ile aynı formül); ref(n): o seviyeyi alırken tipik olta seviyesi (kazanç hızı için)
const rows: Row[] = [
  { name: 'Olta', cost: (n) => (n < 2 ? null : pw(COST.rod, n - 2)), ref: (n) => n, note: 'ref olta = n' },
  { name: 'Makara', cost: (n) => (n > COST.reel.max ? null : pw(COST.reel, n - 1)), ref: (n) => Math.round(n * 2.5), note: 'ref olta = 2,5·n (önerilen)' },
  { name: 'Misina', cost: (n) => (n > COST.line.max ? null : pw(COST.line, n - 1)), ref: (n) => Math.round(n * 2.5), note: 'ref olta = 2,5·n (önerilen)' },
  { name: 'Şans', cost: (n) => (n > COST.luck.max ? null : pw(COST.luck, n - 1)), ref: (n) => Math.round(n * 2.5), note: 'ref olta = 2,5·n' },
  { name: 'Kova', cost: (n) => (n > COST.bucket.max ? null : pw(COST.bucket, n - 1)), ref: (n) => Math.max(1, Math.round((n - 8) * 3)), note: 'ref olta = 3·(n−8) (botun kova kuralı)' },
  { name: 'Bıçak', cost: (n) => (n < 2 ? null : pw(COST.knife, n - 2)), ref: (n) => n, note: 'ref olta = n' },
  { name: 'Kritik', cost: (n) => (n > COST.crit.max ? null : pw(COST.crit, n - 1)), ref: (n) => Math.round(n * 2.5), note: 'ref olta = 2,5·n' },
  { name: 'Basılı soyma', cost: (n) => (n > COST.auto.max ? null : pw(COST.auto, n - 1)), ref: (n) => Math.round(n * 2.5), note: 'ref olta = 2,5·n' },
  { name: 'Alet', cost: (n) => (n > COST.tool.max ? null : pw(COST.tool, n - 1)), ref: (n) => Math.round(n * 2.5), note: 'ref olta = 2,5·n' },
  { name: 'Balıkçı alımı', cost: (n) => pw(COST.npcHire, n - 1), ref: (n) => 5 + n * 2, note: 'n. balıkçı; ref olta = 5+2n' },
  { name: 'Satıcı alımı', cost: (n) => Math.round(pw(COST.npcHire, n - 1) * 2.5), ref: (n) => 5 + n * 2, note: '×2,5' },
  { name: 'İşçi alımı', cost: (n) => Math.round(pw(COST.npcHire, n - 1) * 1.5), ref: (n) => 5 + n * 2, note: '×1,5' },
  { name: 'Sınıf yükseltme', cost: (n) => (n > COST.classUp.max ? null : pw(COST.classUp, n - 1)), ref: (n) => 10 + n * 2, note: 'hız/kapasite; ref olta = 10+2n' },
];

const levels = Array.from({ length: 20 }, (_, i) => i + 1);
const pad = (s: string, n: number) => s.padStart(n);
console.log('FİYAT ANALİZİ — balance.ts formülleri (fiyatlar DEĞİŞTİRİLMEDİ). Hücre: maliyet / dk kazanç (ref olta seviyesindeki elle kazançla).');
console.log(`Kazanç modeli (elle, pazar doygunluğu ve NPC hariç): olta 5 → ${fmt(incomePerMin(5))}/dk · 10 → ${fmt(incomePerMin(10))}/dk · 20 → ${fmt(incomePerMin(20))}/dk · 30 → ${fmt(incomePerMin(30))}/dk · 40 → ${fmt(incomePerMin(40))}/dk (PRICE ×${PRICE.growth}/sv)\n`);

console.log('Tür'.padEnd(16) + levels.map((n) => pad(`sv${n}`, 15)).join(''));
for (const r of rows) {
  const cells = levels.map((n) => {
    const c = r.cost(n);
    return pad(c === null ? '—' : `${fmt(c)}/${fmtDk(dk(c, r.ref(n)))}`, 15);
  });
  console.log(r.name.padEnd(16) + cells.join('') + `   (${r.note})`);
}

console.log('\nBinalar (seviyeye çıkış: sikke + malzeme · dk kazanç; ref olta = 6 + 6·sv):');
for (const b of BUILDINGS) {
  const part = (p: [number, number, number?] | undefined, l: number) => (p && l >= (p[2] ?? 0) ? Math.round(p[0] * Math.pow(p[1], l)) : 0);
  const cells: string[] = [];
  for (let l = 0; l < b.max; l++) {
    const c = part(b.coins, l);
    const m = [['🪵', part(b.wood, l)], ['🪨', part(b.stone, l)], ['⛓️', part(b.iron, l)], ['🧱', part(b.tugla, l)]].filter(([, v]) => (v as number) > 0).map(([i, v]) => `${v}${i}`).join('');
    cells.push(`sv${l + 1}: ${fmt(c)}${m ? '+' + m : ''} (${fmtDk(dk(c, 6 + 6 * (l + 1)))})`);
  }
  console.log(`  ${b.name.padEnd(14)} ${cells.join(' · ')}`);
}

// ---------- makara/misina/şans ile olta seviyesi karşılaştırması ----------
console.log('\nOlta seviyesi L için önerilen makara/misina = L/2,5. O seviyedeki tek bir makara yükseltmesinin bedeli, kaç olta yükseltmesine eşit?');
console.log('  L   olta L→L+1      makara sv(L/2,5)   oran(makara/olta)  makara dk   şans sv(L/2,5) dk');
for (const L of [5, 10, 15, 20, 25, 30, 35, 40, 45, 50]) {
  const rod = pw(COST.rod, L - 1), s = Math.round(L / 2.5);
  const reel = pw(COST.reel, s - 1), luck = pw(COST.luck, s - 1);
  console.log(`  ${String(L).padStart(2)}  ${fmt(rod).padStart(12)}  ${fmt(reel).padStart(16)}   ${(reel / rod).toFixed(2).padStart(15)}   ${fmtDk(dk(reel, L)).padStart(9)}   ${fmtDk(dk(luck, L)).padStart(10)}`);
}
// büyüme hızı farkı: makara ×2,75/sv ama önerilen tempo 2,5 olta sv'de 1 makara sv → olta başına ×2,75^(1/2,5)
const reelPerRod = Math.pow(COST.reel.growth, 1 / 2.5);
console.log(`  Büyüme: olta ×${COST.rod.growth}/sv · önerilen tempoda makara/misina ×${reelPerRod.toFixed(3)}/olta sv · balık değeri ×${PRICE.growth}/sv.`);

// ---------- patron bölgelerine hazırlık ----------
console.log('\nPatron hazırlığı: bölge patronu (sv 10/20/30/40/50) için olta = patron seviyesi − 2, makara ve misina = önerilen; toplam sikke ve elle kazançla süre');
let prevTot = 0;
for (const R of REGIONS) {
  const boss = R.max, L = boss - 2, s = Math.round(L / 2.5);
  let rodSum = 0; for (let n = 2; n <= L; n++) rodSum += pw(COST.rod, n - 2);
  let subSum = 0; for (let n = 1; n <= s; n++) subSum += 2 * pw(COST.reel, n - 1);
  let extra = 0, extraTxt = '';
  if (R.id === 3) { extra = BOAT.hullCost[1]!.coins; extraTxt = ` + sandal ${fmt(extra)}`; }
  if (R.id === 4) { extra = BOAT.hullCost[1]!.coins + BOAT.hullCost[2]!.coins + BOAT.hullCost[3]!.coins; extraTxt = ` + gövde 1-3 ${fmt(extra)}`; }
  const tot = rodSum + subSum + extra;
  const stepMin = dk(tot - prevTot, L);
  console.log(`  ${R.name.padEnd(12)} patron sv ${boss}: olta 1→${L} ${fmt(rodSum)} + makara&misina 0→${s} ${fmt(subSum)}${extraTxt} = ${fmt(tot)} · makara+misina payı %${((subSum / tot) * 100).toFixed(0)} · önceki bölgeden bu yana ~${fmtDk(stepMin)} elle kazanç`);
  prevTot = tot;
}
