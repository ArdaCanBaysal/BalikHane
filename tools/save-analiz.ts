// Kayıt kodu analizi: oyundaki "Ayarlar → Dışa aktar" kodunu (base64(JSON)) okur, oyunun kendi tick/logic koduyla durumu çözümler.
// Çalıştır: npm run save-analiz -- kod.txt      (yalnızca okur; hiçbir fiyatı/oranı değiştirmez)
import { readFileSync } from 'node:fs';
import { REGIONS } from '../src/data/fish';
import { blockSummary, isMaxed, listTargets, mainBlock, marketSaturation, reportTarget } from '../src/game/analysis';
import { marketBudget, marketStats, npcCap, npcCount, porterRate, sellerRate, shoreCap, villageLevel, workerSlots, fmt, regionUnlocked } from '../src/game/logic';
import { stockCount, type Game } from '../src/game/state';
import { parseSave } from '../src/game/store';
import { bottleneck, emptyReport, tick } from '../src/game/tick';

const file = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!file) { console.error('Kullanım: npm run save-analiz -- kod.txt'); process.exit(1); }

let raw: string;
try { raw = readFileSync(file, 'utf8').trim(); } catch { console.error(`Dosya okunamadı: ${file}`); process.exit(1); }
/** base64 → metin (store.ts exportSave/importSave ile aynı kodlama). Kesik kodda son tam 4'lü bloğa kadar çözer. */
function decode(code: string): string {
  const b = code.replace(/\s+/g, '');
  try { return decodeURIComponent(escape(atob(b))); } catch {
    const cut = b.slice(0, b.length - (b.length % 4));
    const bin = atob(cut);
    // UTF-8 çok baytlı karakter ortadan bölünmüşse sondaki yarım baytları at
    for (let drop = 0; drop < 4; drop++) { try { return decodeURIComponent(escape(bin.slice(0, bin.length - drop))); } catch { /* bir bayt daha */ } }
    throw new Error('çözülemedi');
  }
}
/**
 * Kesik JSON onarımı: en üst düzeydeki son TAM alandan sonrasını atıp nesneyi kapatır.
 * Eksik kalan alanlar parseSave içinde varsayılanla dolar (kayıt yapısı değişmez).
 */
function repairTruncated(s: string): { text: string; dropped: string } | null {
  let depth = 0, inStr = false, esc = false, lastComma = -1;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') depth--;
    else if (c === ',' && depth === 1) lastComma = i;
  }
  if (lastComma < 0) return null;
  const rest = s.slice(lastComma + 1);
  const keys = [...rest.matchAll(/"([A-Za-z]*)/g)].map((m) => m[1] + (rest.includes(`"${m[1]}":`) ? '' : '…'));
  return { text: s.slice(0, lastComma) + '}', dropped: keys[0] ?? '?' };
}

let json: string;
try { json = decode(raw); } catch {
  console.error('Kayıt kodu çözülemedi: base64 değil ya da kopyalarken bozulmuş (oyundaki "Ayarlar → Dışa aktar" kodunun tamamını yapıştır).');
  process.exit(1);
}
let parsed = parseSave(json);
let warning = '';
if (!parsed) {
  let ok = true;
  try { JSON.parse(json); } catch { ok = false; }
  const fix = ok ? null : repairTruncated(json);
  parsed = fix ? parseSave(fix.text) : null;
  if (!parsed) { console.error('Kod çözüldü ama oyun kaydı olarak tanınmadı (JSON bozuk ya da kayıt sürümü bilinmiyor).'); process.exit(1); }
  warning = `UYARI: kayıt kodu KESİK (${raw.length} karakter; JSON "${fix!.dropped}" alanında kopuyor). Son tam alana kadar okundu, sonrası (meta: başarımlar/ansiklopedi/inciler, ayarlar vb.) varsayılanla dolduruldu. Oyun bu kodu "İçe aktar"da reddeder; tam kod gerekir.`;
}
const g: Game = parsed;
if (warning) console.log(warning);

// tohumlu rastgele: analiz her çalıştırmada aynı sonucu versin
let seed = 0x5EED;
Math.random = () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let v = seed;
  v = Math.imul(v ^ (v >>> 15), v | 1);
  v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
  return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
};

const h = (s: string) => console.log(`\n=== ${s} ===`);
const pct = (x: number) => `%${(x * 100).toFixed(1)}`;
const hours = (s: number) => `${(s / 3600).toFixed(1)} sa`;

h('Temel durum');
console.log(`Oyun süresi ${hours(g.stats.playTime)} · sikke ${fmt(g.coins)} · toplam kazanılan ${fmt(g.earned)} · itibar ${fmt(g.rep)} (köy sv ${villageLevel(g)}) · göç ${g.meta.migrations} · inci ${g.meta.pearls}`);
console.log(`Olta sv ${g.rod.lvl} (model ${g.rod.selected}) · makara ${g.rod.reel} · misina ${g.rod.line} · şans ${g.rod.luck} · kova ${g.bucket} · önerilen makara/misina ≈ ${(g.rod.lvl / 2.5).toFixed(1)}`);
console.log(`Bıçak sv ${g.knife.lvl} · kritik ${g.knife.crit} · basılı soyma ${g.knife.auto} · alet ${g.knife.tool} · tezgâh ${g.benches} · kuyruk ${g.queueLvl}`);
const n = g.npc;
console.log(`NPC ${npcCount(g)}/${npcCap(g)}: balıkçı ${n.fisher.n} (ustalık ${n.fisher.mastery}, hız ${n.fisher.speed}, kasa ${n.fisher.bucket}, bölgeler [${n.fisher.assign.join(',')}]) · soyucu ${n.cleaner.n} (ustalık ${n.cleaner.mastery}, hız ${n.cleaner.speed}) · hamal ${n.porter.n} (hız ${n.porter.speed}, kap ${n.porter.cap}${n.porter.cart ? ', el arabası' : ''}) · satıcı ${n.seller.n} (hız ${n.seller.speed}, pazarlık ${n.seller.haggle}) · işçi ${n.worker.n} (hız ${n.worker.speed})`);
console.log('Binalar: ' + Object.entries(g.build).map(([k, v]) => `${k} ${v}`).join(' · '));
console.log(`Tekne: gövde ${g.boat.hull} motor ${g.boat.motor} fener ${g.boat.lamp} vinç ${g.boat.winch} NPC teknesi ${g.boat.npcBoats} · ray hatları ${g.rail.lines.map((x) => (x ? 1 : 0)).join('')}`);
console.log(`Açık bölgeler: ${REGIONS.filter((r) => regionUnlocked(g, r.id)).map((r) => r.name).join(', ')}`);

h('İşçi dağılımı ve malzeme');
const ws = workerSlots(g), w = n.worker;
console.log(`Odun ${w.wood}/${ws.wood} · taş ${w.stone}/${ws.stone} · demir ${w.iron}/${ws.iron} · ocakçı ${w.brick}/${ws.brick} · boşta ${w.n - w.wood - w.stone - w.iron - w.brick} · politika ${w.policy}`);
console.log(`Stok: 🪵 ${fmt(g.mats.wood)} · 🪨 ${fmt(g.mats.stone)} · ⛓️ ${fmt(g.mats.iron)} · 🧱 ${fmt(g.mats.tugla)} · fırında ${g.furnace.left.filter((x) => x > 0).length} pişen, ${g.furnace.done.reduce((a, b) => a + b, 0)} hazır`);

h('Av ve patron');
const tries = g.stats.caught + g.stats.escaped;
console.log(`Yakalanan ${g.stats.caught} · kaçan ${g.stats.escaped} · başarı ${tries ? pct(g.stats.caught / tries) : '—'} · soyulan ${g.stats.cleaned} · satılan ${g.stats.sold}`);
console.log('Patronlar: ' + REGIONS.map((r) => `${r.name} ${g.boss[r.id] ? '✔' : regionUnlocked(g, r.id) ? '✘ (bölge açık)' : '✘'}`).join(' · '));
console.log('(Kayıtta patron deneme sayısı tutulmuyor; deneme/başarısızlık için analitik kaydı + npm run log-analiz.)');

// ---------- 10 dk NPC simülasyonu (oyuncu yokmuş gibi; hat kendi kendine) ----------
h('10 dakikalık simülasyon (yalnızca NPC hattı, oyuncu oynamıyor)');
const sim: Game = JSON.parse(JSON.stringify(g));
const before = { coins: sim.coins, earned: sim.earned, mats: { ...sim.mats }, full: marketStats.full, half: marketStats.half };
const rep = emptyReport();
let shoreFullSec = 0, marketFullSec = 0;
for (let s = 0; s < 600; s++) {
  tick(sim, 1, rep);
  if (sim.npc.fisher.n > 0 && sim.shore.some((x) => stockCount(x) >= shoreCap(sim))) shoreFullSec++;
  if (stockCount(sim.market) >= 40 + sim.build.pazar * 40) marketFullSec++;
}
const perMin = (sim.earned - before.earned) / 10;
const fullV = marketStats.full - before.full, halfV = marketStats.half - before.half;
const halfShare = fullV + halfV > 0 ? halfV / (fullV + halfV) : 0;
console.log(`Kazanç/dk ${fmt(perMin)} · satış/dk ${(rep.sold / 10).toFixed(1)} · yakalama/dk ${(rep.caught / 10).toFixed(1)} · taşıma/dk ${(rep.moved / 10).toFixed(1)} · soyma/dk ${(rep.cleaned / 10).toFixed(1)}`);
console.log(`Malzeme/10 dk: 🪵 +${sim.mats.wood - before.mats.wood} · 🪨 +${sim.mats.stone - before.mats.stone} · ⛓️ +${sim.mats.iron - before.mats.iron} · 🧱 +${sim.mats.tugla - before.mats.tugla}`);
const flowNames = ['yakalama', 'taşıma', 'soyma', 'satış'];
const bn = bottleneck(sim);
console.log(`Hat akışı/dk: ${sim.flow.map((x, i) => `${flowNames[i]} ${x.toFixed(1)}`).join(' · ')} · en dar halka: ${bn < 0 ? '— (balıkçı yok)' : flowNames[bn]}`);
console.log(`Hamal kapasitesi ${porterRate(sim).toFixed(2)} balık/sn · satıcı ${sellerRate(sim).toFixed(2)} balık/sn · kıyı deposu dolu ${shoreFullSec} sn/600 · pazar tezgâhı dolu ${marketFullSec} sn/600`);

h('Pazar doygunluğu');
console.log(`Kayıttaki an: kullanılan ${fmt(g.mUsed)} / bütçe ${fmt(marketBudget(g))} (${pct(marketSaturation(g))}) · simülasyonda satış değerinin ${pct(halfShare)}'i yarı fiyattan gitti`);

// ---------- hedefler ----------
h(`Sıradaki seviyeler (maliyet · kaç dk kazanç [${fmt(perMin)}/dk NPC hızıyla] · engel)`);
const targets = listTargets(g);
const rows = targets.map((t) => {
  const r = reportTarget(t, g, perMin);
  const mb = mainBlock(t);
  const mins = perMin > 0 ? t.cost.coins / perMin : Infinity;
  const mats = (['wood', 'stone', 'iron', 'tugla'] as const).filter((k) => (t.cost[k] ?? 0) > 0).map((k) => `${t.cost[k]}${{ wood: '🪵', stone: '🪨', iron: '⛓️', tugla: '🧱' }[k]}`).join(' ');
  return { t, r, mb, mins, mats };
});
const kindTr: Record<string, string> = { coins: 'para', materyal: 'malzeme', tavan: 'tavan', itibar: 'itibar', slot: 'slot' };
for (const x of rows) {
  if (isMaxed(x.t)) { console.log(`  ${x.t.label.padEnd(28)} son seviyede`); continue; }
  const eng = x.r.kinds.length ? x.r.kinds.map((k) => kindTr[k]).join('+') + ' · ' + x.r.text.join('; ') : 'ALINABİLİR';
  console.log(`  ${x.t.label.padEnd(28)} ${fmt(x.t.cost.coins).padStart(9)} 🪙 ${x.mats.padEnd(18)} ${Number.isFinite(x.mins) ? `${x.mins.toFixed(1)} dk`.padStart(10) : '         ∞'} · ${eng}`);
}

// ---------- ilk 3 darboğaz ----------
h('İlk 3 darboğaz');
const issues: { score: number; text: string }[] = [];
const idleMats: Record<string, string[]> = {};
if (halfShare > 0.1) issues.push({ score: 50 + halfShare * 100, text: `Pazar doygun: satış değerinin ${pct(halfShare)}'i yarı fiyattan gidiyor (Pazar sv ${g.build.pazar}, bütçe ${fmt(marketBudget(g))}/dk). Pazar yükseltmesi doğrudan gelir artırır.` });
if (shoreFullSec > 60) issues.push({ score: 40 + shoreFullSec / 10, text: `Kıyı deposu 10 dakikanın ${shoreFullSec} sn'sinde dolu: hamal/ray yetmiyor, balıkçı boşa çalışıyor (hamal ${n.porter.n}, ${porterRate(g).toFixed(2)} balık/sn).` });
if (bn >= 0 && sim.flow[bn] < sim.flow[0] * 0.7) issues.push({ score: 35, text: `Hattın en dar halkası ${flowNames[bn]}: ${sim.flow[bn].toFixed(1)}/dk (yakalama ${sim.flow[0].toFixed(1)}/dk).` });
for (const x of rows.filter((y) => y.t.main && !isMaxed(y.t))) {
  const mb = x.mb;
  if (!mb) continue;
  if (mb.kind === 'tavan') issues.push({ score: x.t.group === 'olta' || x.t.group === 'bicak' ? 45 : 20, text: `${x.t.label}: tavan — ${mb.text}` });
  else if (mb.kind === 'itibar') issues.push({ score: 25, text: `${x.t.label}: itibar — ${mb.text}` });
  else if (mb.kind === 'materyal') {
    const missing = x.t.blocks.filter((b) => b.kind === 'materyal' && b.mat).map((b) => b.mat!);
    const workersOn = (m: string) => (m === 'tugla' ? w.brick : m === 'wood' ? w.wood : m === 'stone' ? w.stone : w.iron);
    const idle = missing.filter((m) => workersOn(m) === 0);
    const trName: Record<string, string> = { wood: 'odun', stone: 'taş', iron: 'demir', tugla: 'tuğla' };
    for (const m of idle) (idleMats[m] ??= []).push(x.t.label);
    issues.push({ score: 30, text: `${x.t.label}: malzeme — ${x.r.text.filter((s) => s.includes('eksik') && !s.includes('🪙')).join(', ')} (işçi: ${missing.map((m) => `${trName[m]} ${workersOn(m)}`).join(', ')}${idle.length ? ` → ${idle.map((m) => trName[m]).join('/')} üreten işçi YOK` : ''})` });
  } else if (mb.kind === 'coins' && x.mins > 60) issues.push({ score: 10 + Math.min(30, x.mins / 10), text: `${x.t.label}: para — ${fmt(x.t.cost.coins)} 🪙, NPC hızıyla ~${x.mins.toFixed(0)} dk` });
}
for (const [m, list] of Object.entries(idleMats)) {
  const tr = { wood: 'odun', stone: 'taş', iron: 'demir', tugla: 'tuğla' }[m] ?? m;
  issues.push({ score: 44 + list.length, text: `${tr[0].toUpperCase() + tr.slice(1)} üreten işçi YOK ama ${list.length} ana hedef ${tr} bekliyor (${list.join(', ')}). Köylüler sekmesinden işçi kaydır${m === 'tugla' ? ' / fırını çalıştır' : ''}.` });
}
const sub = (['reel', 'line'] as const).filter((p) => g.rod[p] < g.rod.lvl / 2.5 - 1);
if (sub.length) issues.push({ score: 28, text: `${sub.map((p) => (p === 'reel' ? 'Makara' : 'Misina')).join(' ve ')} önerilenin altında (${sub.map((p) => g.rod[p]).join('/')} < ${(g.rod.lvl / 2.5).toFixed(1)}): patron/zor balıkta kaçırma artar.` });
const live = rows.filter((x) => !isMaxed(x.t) && x.t.cost.coins > 0).sort((a, b) => a.t.cost.coins - b.t.cost.coins);
if (live[0] && g.coins > live[0].t.cost.coins * 5) {
  const blocked = live.filter((x) => g.coins >= x.t.cost.coins && x.r.kinds.length > 0).length;
  if (blocked) issues.push({ score: 22, text: `Harcanamayan sikke: elde ${fmt(g.coins)} 🪙 (en ucuz hedefin ${(g.coins / live[0].t.cost.coins).toFixed(0)} katı); parası yeten ${blocked} hedef para dışı bir engelde.` });
}
const top = issues.sort((a, b) => b.score - a.score).slice(0, 3);
if (!top.length) console.log('Belirgin darboğaz yok.');
top.forEach((x, i) => console.log(`${i + 1}. ${x.text}`));
console.log(`\n(Ana hedef özetleri: ${rows.filter((x) => x.t.id === 'rod.lvl' || x.t.id === 'knife.lvl').map((x) => blockSummary(x.r)).join(' | ')})`);
