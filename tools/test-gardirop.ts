// Gardırop: kayıt göçü, şapka pasifleri, çevrimdışı etkisizlik, tuhaf av şapka seçimi. Çalıştır: npx tsx tools/test-gardirop.ts
import { HATS } from '../src/data/balance';
import { DEFAULT_OUTFIT } from '../src/data/cosmetics';
import { act, hooks } from '../src/game/actions';
import { advanceAway } from '../src/game/away';
import { hatPassive, holdCap, kovaCap, saleMult, sim } from '../src/game/logic';
import { parseSave } from '../src/game/parse';
import { freshGame } from '../src/game/state';

hooks.toast = () => {}; hooks.changed = () => {}; hooks.persist = () => {}; hooks.sfx = () => {};
let fail = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'OK   ' : 'HATA ') + m); if (!c) fail++; };

// 1) eski kayıt (outfit/rodSkins yok) sorunsuz yüklenir
{
  const g = freshGame();
  const raw = JSON.parse(JSON.stringify(g));
  delete raw.meta.outfit; delete raw.meta.rodSkins; delete raw.meta.rodSkin;
  const p = parseSave(JSON.stringify(raw));
  ok(!!p && p.meta.outfit.shirt === DEFAULT_OUTFIT.shirt && p.meta.rodSkins[0] === 'klasik' && p.meta.rodSkin === 'klasik', 'eski kayıt varsayılan görünümle yüklendi');
  raw.meta.outfit = { shirt: -5, pants: 'x', hair: 0xffffff, skin: 1e9, hairStyle: 99 };
  raw.meta.rodSkin = 'yok'; raw.meta.rodSkins = ['sarmal', 'yok'];
  const q = parseSave(JSON.stringify(raw))!;
  ok(q.meta.outfit.shirt === DEFAULT_OUTFIT.shirt && q.meta.outfit.hair === 0xffffff && q.meta.outfit.hairStyle === 1 && q.meta.rodSkin === 'klasik' && q.meta.rodSkins.includes('sarmal') && !q.meta.rodSkins.includes('yok'), 'bozuk görünüm alanları temizlendi');
}
// 2) setOutfit doğrulaması
{
  const g = freshGame();
  act.setOutfit(g, { shirt: 0x112233, hairStyle: 3, pants: 1.5 as number });
  ok(g.meta.outfit.shirt === 0x112233 && g.meta.outfit.hairStyle === 3 && g.meta.outfit.pants === DEFAULT_OUTFIT.pants, 'setOutfit geçerli alanları uygular, geçersizi yok sayar');
}
// 3) her şapkanın farklı pasifi; sayı ≥ 14; kaynaklar
{
  const sig = new Set(HATS.map((h) => h.passive.kind + ':' + h.passive.value));
  ok(HATS.length >= 14 && sig.size === HATS.length, `${HATS.length} şapka, hepsinin pasifi benzersiz`);
  ok(['sea', 'boss', 'treasure', 'event'].every((s) => HATS.some((h) => h.source === s)), 'tüm kaynak türlerinden şapka var');
  ok(HATS.every((h) => h.passive.kind !== 'sell' || h.passive.value <= 0.03), 'satış pasifleri ≤ %3');
}
// 4) pasifler uygulanır; çevrimdışı uygulanmaz
{
  const g = freshGame();
  const base = { sale: saleMult(g, 1), kova: kovaCap(g), hold: holdCap(g) };
  g.meta.hat = 'kovboy'; ok(saleMult(g, 1) > base.sale, 'kovboy satışı artırır');
  sim.offline = true; const off0 = saleMult(freshGame(), 1); ok(saleMult(g, 1) === off0, 'çevrimdışı simülasyonda şapka pasifi yok'); sim.offline = false;
  g.meta.hat = 'bandana'; ok(kovaCap(g) === base.kova + 2, 'bandana kova +2');
  g.meta.hat = 'kaptan'; ok(holdCap(g) === base.hold + 2, 'kaptan ambar +2');
  g.meta.hat = 'hasir'; ok(hatPassive(g, 'bite') === 0, 'pasif yalnız kendi türünde');
  const a = freshGame(), b = freshGame(); b.meta.hat = 'kovboy'; a.seen = b.seen = 0;
  a.npc.fisher.n = b.npc.fisher.n = 1; a.npc.fisher.assign[0] = b.npc.fisher.assign[0] = 1;
  advanceAway(a, 3600); advanceAway(b, 3600);
  ok(a.coins === b.coins && a.stats.caught === b.stats.caught && !sim.offline, 'çevrimdışı gelir şapkadan etkilenmedi');
}
// 5) tuhaf av: şapka rastgele, kalan sea şapkaları biter, başka ödül
{
  const g = freshGame();
  const seen = new Set<string>();
  for (let i = 0; i < 4000; i++) act.weird(g);
  const sea = HATS.filter((h) => h.source === 'sea').map((h) => h.id);
  ok(sea.every((id) => g.meta.hats.includes(id)), 'tüm deniz şapkaları zamanla bulundu');
  ok(!HATS.filter((h) => h.source !== 'sea' && h.source !== 'start').some((h) => g.meta.hats.includes(h.id)), 'boss/hazine/olay şapkaları denizden gelmez');
  const orders: string[] = []; for (let t = 0; t < 5; t++) { const x = freshGame(); for (let i = 0; i < 40; i++) act.weird(x); orders.push(x.meta.hats.join()); seen.add(x.meta.hats.join()); }
  ok(seen.size > 1, 'şapka sırası rastgele');
}
if (fail) { console.log(`\n${fail} test BAŞARISIZ`); process.exit(1); } else console.log('\ntüm gardırop testleri geçti');
