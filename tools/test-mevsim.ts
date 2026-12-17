// Mevsimler: döngü, yumuşak geçiş, üretime etkisizlik. Çalıştır: npx tsx tools/test-mevsim.ts
import { SEASONS, SEASON_DAYS, SEASON_LOOKS, seasonOf, seasonPos } from '../src/data/seasons';
import { DAY_LENGTH } from '../src/data/balance';
import { parseSave } from '../src/game/parse';
import { freshGame } from '../src/game/state';
import { blendLook } from '../src/three/seasons';

let fail = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'OK   ' : 'HATA ') + m); if (!c) fail++; };
const at = (d: number, f = 0) => ({ n: d, t: f * DAY_LENGTH });
ok(seasonOf(at(1)).id === 'ilkbahar' && seasonOf(at(SEASON_DAYS + 1)).id === 'yaz' && seasonOf(at(2 * SEASON_DAYS + 1)).id === 'sonbahar' && seasonOf(at(3 * SEASON_DAYS + 1)).id === 'kis', 'dört mevsim sırayla');
ok(seasonOf(at(4 * SEASON_DAYS + 1)).id === 'ilkbahar', 'döngü başa sarar');
let maxStep = 0, prev = blendLook(0);
for (let i = 1; i <= 4 * 100; i++) {
  const cur = blendLook(i / 100);
  for (let k = 0; k < 3; k++) maxStep = Math.max(maxStep, Math.abs(cur.leaf[k] - prev.leaf[k]));
  prev = cur;
}
ok(maxStep < 0.1, `renk geçişi yumuşak (en büyük adım ${maxStep.toFixed(3)})`);
const b = blendLook(seasonPos(at(1)) + 4);
ok(b.leaf.every((v, i) => Math.abs(v - SEASON_LOOKS[0].leaf[i]) < 1e-9), 'blendLook döngüsel');
const g = parseSave(JSON.stringify(freshGame()))!;
ok(g.settings.seasons === true, 'varsayılan: mevsim görünümü açık');
const old = JSON.parse(JSON.stringify(freshGame())); delete old.settings.seasons;
ok(parseSave(JSON.stringify(old))!.settings.seasons === true, 'eski kayıt: mevsim açık');
ok(SEASONS.length === 4, 'dört mevsim tanımlı');
console.log(fail ? `\n${fail} HATA` : '\ntüm mevsim testleri geçti');
process.exit(fail ? 1 : 0);
