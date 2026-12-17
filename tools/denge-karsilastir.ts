// Denge botu çıktılarını karşılaştırır: her grup için dönüm noktalarının ortalama saatini ve gecikme yüzdesini yazar.
// Kullanım: npx tsx tools/denge-karsilastir.ts once=A1.txt,A2.txt kilitsiz=B1.txt,... kilitli=C1.txt,...
// (ilk grup temel alınır; her grup sonrakiyle değil temel ile kıyaslanır)
import { readFileSync } from 'node:fs';

const groups = process.argv.slice(2).map((a) => { const [name, files] = a.split('='); return { name, files: files.split(',') }; });
if (!groups.length) { console.log('Kullanım: npx tsx tools/denge-karsilastir.ts ad=dosya1,dosya2 ad2=...'); process.exit(1); }
const parse = (file: string) => {
  const m = new Map<string, number>();
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const x = line.match(/^\s*([\d.]+) sa {2}(.+)$/);
    if (x && !m.has(x[2].trim())) m.set(x[2].trim(), +x[1]);
  }
  return m;
};
const data = groups.map((gr) => ({ ...gr, runs: gr.files.map(parse) }));
const KEYS = ['Olta 10', 'Olta 20', 'Olta 30', 'Olta 40', 'Olta 50', 'Kulübe 2', 'Kulübe 3', 'Kulübe 4', 'Kulübe 5', 'Balıkhane 1', 'Balıkhane 2', 'Taş Ocağı 1', 'Taş Ocağı 2',
  'Pazar 1', 'Pazar 2', 'Pazar 3', 'İlk fisher', 'İlk porter', 'İlk cleaner', 'İlk seller', 'İlk işçi', 'İlk tuğla', 'İlk tekne: Sandal', 'Lonca 1', 'Göç açıldı (köy seviyesi 8)'];
const avg = (runs: Map<string, number>[], k: string) => {
  const v = runs.map((r) => r.get(k)).filter((x): x is number => x !== undefined);
  return v.length ? { mean: v.reduce((a, b) => a + b, 0) / v.length, n: v.length } : null;
};
const pad = (s: string, n: number) => s + ' '.repeat(Math.max(0, n - s.length));
console.log(pad('Dönüm noktası', 28) + data.map((d) => pad(d.name, 22)).join(''));
const base = data[0];
let sum = 0, cnt = 0;
for (const k of KEYS) {
  const b = avg(base.runs, k);
  const cells = data.map((d, i) => {
    const a = avg(d.runs, k);
    if (!a) return pad('—', 22);
    const tag = a.n < d.runs.length ? `(${a.n}/${d.runs.length})` : '';
    if (i === 0 || !b) return pad(`${a.mean.toFixed(1)} sa ${tag}`, 22);
    const pct = ((a.mean - b.mean) / Math.max(0.1, b.mean)) * 100;
    return pad(`${a.mean.toFixed(1)} sa ${pct >= 0 ? '+' : ''}${pct.toFixed(0)}% ${tag}`, 22);
  });
  console.log(pad(k, 28) + cells.join(''));
  const last = avg(data[data.length - 1].runs, k);
  if (b && last && b.mean <= 20 && k.startsWith('Olta')) { sum += (last.mean - b.mean) / Math.max(0.1, b.mean); cnt++; }
}
if (cnt) console.log(`\nİlk 20 saatteki olta dönüm noktalarında ortalama gecikme (${data[data.length - 1].name} / ${base.name}): ${(sum / cnt * 100).toFixed(1)}%`);
