// Garip balık varyantları: anahtar uyumu, değer, ansiklopedi, kayıt. Çalıştır: npx tsx tools/test-garip-balik.ts
import { QUIRKS, rollQuirk } from '../src/data/quirks';
import { act, hooks } from '../src/game/actions';
import { rawValue } from '../src/game/logic';
import { parseSave } from '../src/game/parse';
import { freshGame, mk, pk } from '../src/game/state';

hooks.toast = () => {}; hooks.changed = () => {}; hooks.persist = () => {}; hooks.sfx = () => {};
let fail = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'OK   ' : 'HATA ') + m); if (!c) fail++; };

ok(mk(3, 1, 'r', 1) === '3|1|r|1' && mk(3, 1, 'r', 0) === '3|1|r|0', 'eski anahtarlar (temiz av 0/1) aynı kaldı');
const k = mk(3, 1, 'r', 1, 4);
ok(JSON.stringify(pk(k)) === JSON.stringify({ level: 3, z: 1, k: 'r', a: 1, q: 4 }), 'garip tür anahtardan okunuyor: ' + k);
ok(pk('3|1|r|1').q === 0 && pk('3|1|r|1').a === 1, 'eski anahtar q=0');
for (let q = 1; q <= QUIRKS.length; q++) ok(rawValue(mk(5, 0, 'r', 0, q)) / rawValue(mk(5, 0)) > 1.09 && rawValue(mk(5, 0, 'r', 0, q)) / rawValue(mk(5, 0)) <= 1.25, `${QUIRKS[q - 1].name}: değer +%${Math.round((QUIRKS[q - 1].mult - 1) * 100)} (10-25 arası)`);
{
  const g = freshGame();
  act.catchFish(g, { level: 1, z: 0, clean: true, off: 0, toHold: false, q: 2 });
  act.catchFish(g, { level: 1, z: 0, clean: false, off: 0, toHold: false });
  ok(g.kova['1|0|r|5'] === 1 && g.kova['1|0|r|0'] === 1, 'garip ve normal balık ayrı yığın');
  ok(g.meta.quirks[2] === 1, 'ansiklopedi sayacı');
  act.cleanDone(g, 'kova', '1|0|r|5', false, false);
  ok(Object.keys(g.kova).some((x) => pk(x).q === 2 && pk(x).k === 's' && pk(x).a === 1), 'soyunca garip tür ve temiz av korunur');
  const p = parseSave(JSON.stringify(g));
  ok(!!p && p.meta.quirks[2] === 1 && Object.keys(p.kova).length === Object.keys(g.kova).length, 'kayıt gidiş-dönüş');
  const eski = JSON.parse(JSON.stringify(g)); delete eski.meta.quirks;
  ok(!!parseSave(JSON.stringify(eski)), 'quirks alanı olmayan eski kayıt yüklenir');
}
{ let n = 0; const N = 200000; for (let i = 0; i < N; i++) if (rollQuirk(0.005)) n++; ok(n / N > 0.0035 && n / N < 0.0065, `oyuncu avında oran ≈ binde 5 (${(n / N * 1000).toFixed(2)}‰)`); }
if (fail) { console.log(`\n${fail} test BAŞARISIZ`); process.exit(1); } else console.log('\ntüm garip balık testleri geçti');
