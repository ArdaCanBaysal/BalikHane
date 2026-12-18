// Kasa havuzu, tohumlu sonuç, tekrar→sikke ve tekne görünümü kaydı. Çalıştır: npx tsx tools/test-sandik.ts
import { BOAT_FLAGS, BOAT_PAINTS } from '../src/data/cosmetics';
import { CRATE_ITEMS, RARITY_WEIGHT, crateItem, rollCrateItem, seeded } from '../src/data/crates';
import { act, hooks } from '../src/game/actions';
import { parseSave } from '../src/game/parse';
import { freshGame } from '../src/game/state';

hooks.toast = () => {}; hooks.changed = () => {}; hooks.persist = () => {}; hooks.sfx = () => {};
let fail = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'OK   ' : 'HATA ') + m); if (!c) fail++; };

ok(rollCrateItem(seeded(42)).id === rollCrateItem(seeded(42)).id, 'aynı tohum aynı ödül');
{
  const cnt: Record<string, number> = {}; const N = 40000;
  for (let i = 0; i < N; i++) { const r = rollCrateItem(seeded(i * 7919 + 13)).rarity; cnt[r] = (cnt[r] ?? 0) + 1; }
  const tot = Object.values(RARITY_WEIGHT).reduce((a, b) => a + b, 0);
  ok(Object.entries(RARITY_WEIGHT).every(([r, w]) => Math.abs((cnt[r] ?? 0) / N - w / tot) < 0.02), 'nadirlik dağılımı ağırlıklara yakın: ' + JSON.stringify(cnt));
}
{
  const g = freshGame();
  const seen = new Set<string>();
  let dupeCoins = 0, newCount = 0;
  for (let i = 0; i < 4000; i++) {
    const r = act.openCrate(g, 'float', i) as { id: string; dupe: boolean; coins: number };
    seen.add(r.id);
    if (r.dupe) dupeCoins += r.coins; else if (['hat', 'skin', 'paint', 'flag'].includes(crateItem(r.id)!.kind)) newCount++;
  }
  ok(seen.size === CRATE_ITEMS.length, `tüm ${CRATE_ITEMS.length} ödül çıkabiliyor`);
  ok(dupeCoins > 0 && newCount > 0, 'ilk çıkış kozmetiği ekler, tekrar sikkeye döner');
  ok(g.meta.hats.some((h) => h === 'korsan') && g.meta.boatFlags.includes('korsan'), 'şapka ve bayrak koleksiyona girdi');
}
{
  const g = freshGame();
  act.setBoatLook(g, { name: 'Mavi <b>Yıldırım</b> çok uzun bir ad olsun', paint: 'mor', flag: 'korsan' });
  ok(g.boat.name.length <= 20 && !g.boat.name.includes('<'), 'ad 20 karaktere kısıldı: ' + g.boat.name);
  ok(g.boat.paint === 'varsayilan' && g.boat.flag === 'duz', 'sahip olunmayan boya/bayrak seçilemez');
  g.meta.boatPaints.push('mor'); g.meta.boatFlags.push('korsan');
  act.setBoatLook(g, { paint: 'mor', flag: 'korsan' });
  ok(g.boat.paint === 'mor' && g.boat.flag === 'korsan', 'sahip olunan seçilir');
  const p = parseSave(JSON.stringify(g))!;
  ok(p.boat.paint === 'mor' && p.meta.boatPaints.includes('mor') && p.boat.name === g.boat.name, 'kayıt gidiş-dönüş');
  const eski = JSON.parse(JSON.stringify(g)); delete eski.boat.name; delete eski.boat.paint; delete eski.boat.flag; delete eski.meta.boatPaints; delete eski.meta.boatFlags; eski.boat.fuel = 55; eski.boat.range = 100;
  const q = parseSave(JSON.stringify(eski))!;
  ok(q.boat.paint === 'varsayilan' && q.boat.flag === 'duz' && q.meta.boatPaints.length === BOAT_PAINTS.filter((x) => x.source === 'start').length && q.meta.boatFlags.length === BOAT_FLAGS.filter((x) => x.source === 'start').length, 'eski kayıt (yakıt alanlı) varsayılanlarla yüklenir');
}
{
  const g = freshGame();
  for (let i = 0; i < 3000 && g.maps.length < 4; i++) act.weird(g);
  ok(g.maps.length > 0 && g.maps.length <= 4 && new Set(g.maps).size === g.maps.length, 'şişe avı hazine haritası verebilir (tekrarsız, en çok 4): ' + g.maps.join());
  const spot = g.maps[0];
  ok(act.digMap(g, spot) === true && !g.maps.includes(spot), 'kazı haritayı tüketir');
  ok(act.digMap(g, spot) === false, 'aynı harita ikinci kez kullanılamaz');
  g.maps = [1, 2]; const p = parseSave(JSON.stringify(g))!; ok(p.maps.join() === '1,2', 'harita kayıt gidiş-dönüş');
  const bad = JSON.parse(JSON.stringify(g)); bad.maps = [99, -1, 'x', 3, 3]; ok(parseSave(JSON.stringify(bad))!.maps.join() === '3', 'bozuk harita girdileri temizlenir');
  const eski = JSON.parse(JSON.stringify(g)); delete eski.maps; ok(parseSave(JSON.stringify(eski))!.maps.length === 0, 'maps alanı olmayan eski kayıt yüklenir');
}
if (fail) { console.log(`\n${fail} test BAŞARISIZ`); process.exit(1); } else console.log('\ntüm sandık/tekne testleri geçti');
