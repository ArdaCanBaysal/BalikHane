// Analitik kaydı analizi: oyundaki "Ayarlar → Kaydı dışa aktar (JSON)" dosyasını okur.
// Çalıştır: npm run log-analiz -- balikhane-analitik-xxxx.json [--dev]   (--dev: geliştirici paneli olaylarını da say)
import { readFileSync } from 'node:fs';

type Ev = { t: number; pt: number; type: string; dev?: true; d: Record<string, any> };
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
if (!file) { console.error('Kullanım: npm run log-analiz -- dosya.json'); process.exit(1); }
let doc: { id?: string; events?: Ev[] };
try { doc = JSON.parse(readFileSync(file, 'utf8')); } catch { console.error(`Okunamadı ya da JSON değil: ${file}`); process.exit(1); }
if (!doc || !Array.isArray(doc.events)) { console.error('Bu dosya bir analitik kaydı değil (events dizisi yok).'); process.exit(1); }
const all = doc.events;
const ev = args.includes('--dev') ? all : all.filter((e) => !e.dev);
const of = (type: string) => ev.filter((e) => e.type === type);

const fmt = (n: number | null | undefined) => {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  const a = Math.abs(n);
  if (a < 1e4) return String(Math.round(n));
  const u = ['B', 'Mn', 'Mr', 'Tr', 'Ka'];
  let i = -1, v = n;
  while (Math.abs(v) >= 1000 && i < u.length - 1) { v /= 1000; i++; }
  return `${v.toFixed(1)} ${u[i]}`;
};
const mins = (s: number) => (s >= 3600 ? `${(s / 3600).toFixed(1)} sa` : `${(s / 60).toFixed(1)} dk`);
const median = (xs: number[]) => { if (!xs.length) return NaN; const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pct = (a: number, b: number) => (b ? `%${((a / b) * 100).toFixed(0)}` : '—');
const h = (s: string) => console.log(`\n=== ${s} ===`);

console.log(`Oyuncu ${doc.id?.slice(0, 8) ?? '?'} · ${ev.length} olay${all.length !== ev.length ? ` (${all.length - ev.length} dev olayı hariç)` : ''} · oyun süresi ${ev.length ? mins(Math.max(...ev.map((e) => e.pt))) : '—'}`);

// ---------- saat bazlı ilerleme ----------
h('Saat bazlı ilerleme (her saatin son anlık görüntüsü)');
const snaps = of('snap');
const byHour = new Map<number, Ev>();
for (const s of snaps) byHour.set(Math.floor(s.pt / 3600), s);
console.log(' saat   sikke        kazanılan    olta  bıçak  kazanç/dk    NPC  köy');
for (const [hr, s] of [...byHour.entries()].sort((a, b) => a[0] - b[0])) {
  const d = s.d, npc = d.npc ?? {};
  const nN = ['fisher', 'cleaner', 'porter', 'seller', 'worker'].reduce((a, k) => a + (npc[k]?.n ?? 0), 0);
  console.log(` ${String(hr).padStart(4)}   ${fmt(d.coins).padEnd(12)} ${fmt(d.earned).padEnd(12)} ${String(d.rod?.lvl ?? '—').padStart(4)}  ${String(d.knife?.lvl ?? '—').padStart(5)}  ${fmt(d.earnedPerMin).padEnd(11)} ${String(nN).padStart(4)}  ${d.vlvl ?? '—'}`);
}
if (!snaps.length) console.log('(anlık görüntü yok: oyun en az 60 sn açık kalmalı)');

// ---------- en uzun beklemeler ----------
h('En uzun beklemeler (iki alım arası) ve o sırada beklenen');
const blocks = of('block');
const blockBefore = (pt: number) => { let b: Ev | null = null; for (const x of blocks) { if (x.pt <= pt) b = x; else break; } return b; };
const desc = (r: any) => (r ? `${r.label} [${r.kinds?.length ? r.kinds.join('+') : 'alınabilir'}]${r.etaMin ? ` ~${r.etaMin} dk` : ''}` : '—');
const buys = of('buy');
const gaps = buys.filter((b) => typeof b.d.sinceLast === 'number').sort((a, b) => b.d.sinceLast - a.d.sinceLast).slice(0, 10);
for (const b of gaps) {
  const blk = blockBefore(b.pt - 1);
  console.log(`  ${mins(b.d.sinceLast).padStart(8)} → sonra alınan: ${b.d.what} (${fmt(b.d.cost)} 🪙) · beklenen: en ucuz ${desc(blk?.d.cheapest)} · olta ${desc(blk?.d.rod)} · bıçak ${desc(blk?.d.knife)} · bina ${desc(blk?.d.building)}`);
}
const waits = of('wait');
if (waits.length) {
  const kinds: Record<string, number> = {};
  for (const w of waits) for (const k of ['cheapest', 'rod', 'knife', 'building']) for (const kind of (w.d[k]?.kinds ?? [])) kinds[`${k}:${kind}`] = (kinds[`${k}:${kind}`] ?? 0) + 1;
  console.log(`  "Uzun bekleme" (10 dk+ alımsız) olayı: ${waits.length} kez · engel türleri: ${Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ') || '—'}`);
}
// engel türlerinin genel dağılımı (her 60 sn)
const kindCount: Record<string, Record<string, number>> = {};
for (const b of blocks) for (const k of ['cheapest', 'rod', 'knife', 'building']) {
  const r = b.d[k]; if (!r) continue;
  const key = r.kinds?.length ? [...r.kinds].sort().join('+') : 'alınabilir';
  (kindCount[k] ??= {})[key] = (kindCount[k][key] ?? 0) + 1;
}
if (blocks.length) {
  console.log(`  Dakika başı engel dağılımı (${blocks.length} ölçüm):`);
  for (const [k, m] of Object.entries(kindCount)) console.log(`    ${({ cheapest: 'en ucuz', rod: 'olta', knife: 'bıçak', building: 'bina' } as Record<string, string>)[k]}: ${Object.entries(m).sort((a, b) => b[1] - a[1]).map(([x, n]) => `${x} ${pct(n, blocks.length)}`).join(' · ')}`);
  const sat = blocks.map((b) => b.d.market?.halfShare).filter((x) => typeof x === 'number');
  const hoard = blocks.map((b) => b.d.hoard).filter((x) => typeof x === 'number');
  console.log(`  Pazar: satış değerinin ortalama ${sat.length ? `%${((sat.reduce((a, b) => a + b, 0) / sat.length) * 100).toFixed(0)}` : '—'}'i yarı fiyattan · elde ortalama ${hoard.length ? (hoard.reduce((a, b) => a + b, 0) / hoard.length).toFixed(1) : '—'}× en ucuz hedef fiyatı sikke`);
}

// ---------- alma süresi medyanı ----------
h('Yükseltme başına alma süresi (önceki alımdan bu yana, medyan)');
const byWhat = new Map<string, number[]>();
for (const b of buys) {
  if (typeof b.d.sinceLast !== 'number') continue;
  const k = String(b.d.what).replace(/:\d+$/, '');
  (byWhat.get(k) ?? byWhat.set(k, []).get(k)!).push(b.d.sinceLast);
}
for (const [k, xs] of [...byWhat.entries()].sort((a, b) => median(b[1]) - median(a[1]))) {
  console.log(`  ${k.padEnd(28)} ${String(xs.length).padStart(4)} alım · medyan ${mins(median(xs)).padStart(8)} · en uzun ${mins(Math.max(...xs))}`);
}
if (!buys.length) console.log('(alım olayı yok)');

// ---------- av, patron, mini oyun ----------
h('Av: mini oyun ve patron');
const fish = of('fish');
const mg = new Map<string, { ok: number; fail: number }>();
for (const f of fish) {
  if (f.d.full) continue;
  const k = f.d.mg ?? (f.d.stage === 'bite' || f.d.stage === 'waiting' ? '(vuruş kaçtı)' : '(bilinmiyor)');
  const r = mg.get(k) ?? { ok: 0, fail: 0 };
  if (f.d.ok) r.ok++; else r.fail++;
  mg.set(k, r);
}
for (const [k, r] of [...mg.entries()].sort((a, b) => b[1].fail - a[1].fail)) console.log(`  ${k.padEnd(22)} başarılı ${r.ok} · kaçan ${r.fail} · başarısızlık ${pct(r.fail, r.ok + r.fail)}`);
const bossEv = fish.filter((f) => f.d.boss && !f.d.full);
const bossBy = new Map<number, { ok: number; fail: number }>();
for (const f of bossEv) { const r = bossBy.get(f.d.level) ?? { ok: 0, fail: 0 }; if (f.d.ok) r.ok++; else r.fail++; bossBy.set(f.d.level, r); }
console.log(bossBy.size ? 'Patron denemeleri: ' + [...bossBy.entries()].map(([lvl, r]) => `sv ${lvl}: ${r.ok + r.fail} deneme, ${r.fail} başarısız`).join(' · ') : 'Patron denemesi yok.');
const full = fish.filter((f) => f.d.full).length;
if (full) console.log(`Kova/ambar dolu olduğu için geri atılan: ${full}`);

// ---------- soyma ----------
h('Soyma');
const cl = of('clean');
if (cl.length) {
  const hits = cl.reduce((a, c) => a + (c.d.hits ?? 0), 0), empty = cl.reduce((a, c) => a + (c.d.empty ?? 0), 0);
  const tidy = cl.filter((c) => c.d.tidy).length, hard = cl.filter((c) => c.d.hard).length;
  const gold = cl.reduce((a, c) => a + (c.d.gold ?? 0), 0), goldHit = cl.reduce((a, c) => a + (c.d.goldHit ?? 0), 0), crit = cl.reduce((a, c) => a + (c.d.crit ?? 0), 0);
  const rate = cl.map((c) => (c.d.hits + c.d.empty ? c.d.hits / (c.d.hits + c.d.empty) : 0));
  console.log(`  ${cl.length} balık · isabet oranı ortalaması %${((rate.reduce((a, b) => a + b, 0) / cl.length) * 100).toFixed(0)} (toplam ${hits} isabet / ${empty} boş tık) · temiz ${pct(tidy, cl.length)} · zor balık ${hard}`);
  console.log(`  Altın nokta: ${gold} kez çıktı, ${goldHit} isabet (${pct(goldHit, gold)}), ${crit} mükemmel kritik`);
  const byDiff = new Map<number, number[]>();
  for (const c of cl) (byDiff.get(c.d.diff) ?? byDiff.set(c.d.diff, []).get(c.d.diff)!).push(c.d.tidy ? 1 : 0);
  console.log('  Balık sv − bıçak → temiz oranı: ' + [...byDiff.entries()].sort((a, b) => a[0] - b[0]).map(([d, xs]) => `${d >= 0 ? '+' : ''}${d}: ${pct(xs.reduce((a, b) => a + b, 0), xs.length)} (${xs.length})`).join(' · '));
} else console.log('(soyma olayı yok)');

// ---------- diğer ----------
h('Toplama, fırın, kilitler');
const ga = of('gather');
for (const kind of ['wood', 'stone']) {
  const xs = ga.filter((g) => g.d.kind === kind).map((g) => g.d.sec);
  if (xs.length) console.log(`  ${kind === 'wood' ? 'Odun' : 'Taş'}: ${xs.length} kez · medyan ${median(xs).toFixed(1)} sn`);
}
const fu = of('furnace');
console.log(`  Fırından toplanan tuğla: ${fu.reduce((a, f) => a + (f.d.collected ?? 0), 0)} (${fu.length} toplama, ${of('furnaceStart').length} pişirme başlatma)`);
const hr = of('hireRefused');
if (hr.length) {
  const m: Record<string, number> = {};
  for (const x of hr) for (const k of x.d.kinds ?? []) m[`${x.d.cls}:${k}`] = (m[`${x.d.cls}:${k}`] ?? 0) + 1;
  console.log(`  Reddedilen işe alım: ${hr.length} · ${Object.entries(m).map(([k, n]) => `${k} ${n}`).join(', ')}`);
} else console.log('  Reddedilen işe alım yok.');
