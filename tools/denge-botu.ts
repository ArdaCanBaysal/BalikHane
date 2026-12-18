// Yol haritası Faz 0 bu dosyayla tamamlandı (docs/YOL-HARITASI.md).
// Denge botu: oyunu farklı oyuncu tipleriyle oynar, kuralları (denge-kurallari.ts) denetler; biri tutmazsa 1 koduyla çıkar.
// Çalıştır: npm run denge            (--hizli: kısa deneme, kurallar yine denetlenir ama sonuç bağlayıcı değildir)
//           npm run denge -- --ayrinti   (saatlik durum dökümü)
import { pearlsForMigrate } from '../src/game/logic';
import { freshGame } from '../src/game/state';
import { uncovered } from './denge-katalog';
import { KURAL, zorunlu } from './denge-kurallari';
import { GOALS, play, type Profile, type Result } from './denge-oyuncu';

const HIZLI = process.argv.includes('--hizli');
const AYRINTI = process.argv.includes('--ayrinti');
const saat = HIZLI ? 30 : KURAL.saat;

/** Aynı kod her çalıştırmada aynı sonucu versin. */
function seeded(seed: number) {
  Math.random = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let v = Math.imul(seed ^ (seed >>> 15), seed | 1);
    v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}
const h = (sec?: number) => (sec === undefined ? '  —  ' : `${(sec / 3600).toFixed(1)} sa`);
const run = (p: Profile): Result => { seeded(0xD3A6CE); return play(p, saat, KURAL.azamiBosluk); };

const fails: string[] = [];
const notes: string[] = [];
const check = (on: boolean, ok: boolean, text: string) => { if (!ok) (on ? fails : notes).push(text); };

const missing = uncovered();
check(true, missing.length === 0, `Bota eklenmemiş satın alma var: ${missing.join(', ')} (tools/denge-katalog.ts)`);

const gocsuz = [run({ name: 'göçsüz, işçiye bırakan', style: 'isci', migrateAfter: null }), run({ name: 'göçsüz, elle toplayan', style: 'elci', migrateAfter: null })];
// oyuncu göç zamanını kendisi seçer: birkaç zamanlama denenir, en iyisi sayılır
const gocen = [15, 25, 40].map((s) => run({ name: `göç (${s} saatte bir)`, style: 'isci', migrateAfter: s }));
const all = [...gocsuz, ...gocen];

for (const r of all) {
  console.log(`\n■ ${r.profile.name}: ${r.purchases} alım · en uzun boşluk ${(r.maxGap / 60).toFixed(0)} dk (${h(r.gapAt)} anında) · en yüksek ilerleme %${(r.bestProgress * 100).toFixed(0)} · elle toplama ${r.manualMin.toFixed(0)} dk`);
  r.runs.slice(0, 3).forEach((run, i) => console.log(`  ${i + 1}. tur hedefleri: ${GOALS.map((g) => `%${g * 100} → ${h(run[g])}`).join(' · ')}`));
  if (r.migrations.length) console.log(`  göçler: ${r.migrations.map((m) => `${h(m.at)} (+${m.pearls} inci)`).join(', ')}`);
  if (AYRINTI) console.log(r.snaps.join('\n'));
}

const on = zorunlu();
for (const r of all) {
  const report = (on_: boolean, gap: { at: number; len: number } | undefined) => {
    if (gap) check(on_, false, `Boş saat: "${r.profile.name}" ${h(gap.at)} anından sonra ${(gap.len / 60).toFixed(0)} dk hiçbir şey almadı (sınır ${KURAL.azamiBosluk / 60} dk)`);
  };
  report(true, r.gaps.find((x) => x.at < KURAL.y2OncesiSaat * 3600));
  report(on.yeniSeviyeler, r.gaps.find((x) => x.at >= KURAL.y2OncesiSaat * 3600));
}

for (const [earned, max] of KURAL.inciTavani) {
  const g = freshGame();
  g.earned = earned;
  const got = pearlsForMigrate(g);
  check(on.inci, got <= max, `İnci fazla: ${earned.toExponential(1)} kazançta ${got} inci (en fazla ${max})`);
}

const goal = KURAL.gocHedefi;
const base = gocsuz[0].runs[0][goal] ?? Infinity;
const best = Math.min(...gocen.map((r) => r.runs[1]?.[goal] ?? Infinity));
const ratio = base / best;
console.log(`\nGöç kazancı (%${goal * 100} ilerlemeye): ilk tur ${h(Number.isFinite(base) ? base : undefined)} / göç sonrası en iyi ikinci tur ${h(Number.isFinite(best) ? best : undefined)} = ${Number.isFinite(ratio) ? ratio.toFixed(2) + ' kat' : 'ölçülemedi'} (hedef ${KURAL.gocKazanci})`);
check(on.gocYetenekleri, ratio >= KURAL.gocKazanci, `Göç yeterince kazandırmıyor: ${Number.isFinite(ratio) ? ratio.toFixed(2) : '?'} kat (hedef ${KURAL.gocKazanci})`);
for (const r of gocsuz) check(on.yeniSeviyeler, r.bestProgress <= KURAL.gocsuzTavan, `Göç etmeden her şey bitiyor: "${r.profile.name}" %${(r.bestProgress * 100).toFixed(0)}`);

if (notes.length) console.log(`\nHEDEF (henüz zorunlu değil):\n- ${notes.join('\n- ')}`);
if (fails.length) { console.log(`\n✗ DENGE BOTU BAŞARISIZ${HIZLI ? ' (hızlı deneme)' : ''}:\n- ${fails.join('\n- ')}`); process.exit(1); }
console.log(`\n✓ Zorunlu denge kuralları tuttu${HIZLI ? ' (hızlı deneme, bağlayıcı değil)' : ''}.`);
