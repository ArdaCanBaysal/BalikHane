// Gardırop: kayıt göçü, şapka pasifleri, çevrimdışı etkisizlik, tuhaf av şapka seçimi. Çalıştır: npx tsx tools/test-gardirop.ts
import { HATS } from '../src/data/balance';
import { BOAT_FLAGS, BOAT_PAINTS, DEFAULT_OUTFIT, ROD_SKINS } from '../src/data/cosmetics';
import { BOSS_REWARDS } from '../src/data/bossRewards';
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
{ // boss ödülleri
  const g = freshGame();
  act.catchFish(g, { level: 10, z: 0, clean: false, off: 0, toHold: false });
  ok(g.boss[0] && g.meta.hats.includes('tac') && g.rep >= 15, 'ilk patron: Balıkçı Tacı + itibar');
  const hats = g.meta.hats.length; act.catchFish(g, { level: 10, z: 0, clean: false, off: 0, toHold: false });
  ok(g.meta.hats.length === hats, 'ödül tek seferlik');
  const h = freshGame(); h.boss = [true, true, true, true, false];
  act.catchFish(h, { level: 50, z: 0, clean: false, off: 0, toHold: false });
  ok(h.meta.rodSkins.includes('kor') && h.meta.boatPaints.includes('altin') && h.meta.boatFlags.includes('tac'), 'son patron: kaplama + boya + bayrak');
  const all = new Set(BOSS_REWARDS.flatMap((b) => b.items.map((i) => i.kind + ':' + i.ref)));
  const need = [...HATS.filter((x) => x.source === 'boss').map((x) => 'hat:' + x.id), ...ROD_SKINS.filter((x) => x.source === 'boss').map((x) => 'skin:' + x.id), ...BOAT_PAINTS.filter((x) => x.source === 'boss').map((x) => 'paint:' + x.id), ...BOAT_FLAGS.filter((x) => x.source === 'boss').map((x) => 'flag:' + x.id)];
  ok(need.every((x) => all.has(x)), 'kaynağı boss olan her kozmetik bir patrondan geliyor');
}
if (fail) { console.log(`\n${fail} test BAŞARISIZ`); process.exit(1); } else console.log('\ntüm gardırop testleri geçti');

// Eski (kozmetik öncesi) dünya kaydı sunucuda açılabilmeli
{
  const { freshShared, loadShared } = await import('../server/split');
  const old = JSON.parse(JSON.stringify(freshShared()));
  delete old.meta.rodSkins; delete old.meta.rodSkin; delete old.meta.outfit; delete old.meta.boatPaints; delete old.meta.quirks; delete old.gull; delete old.event;
  let okLoad = true; try { loadShared(JSON.stringify(old)); } catch { okLoad = false; }
  console.log((okLoad ? 'OK   ' : 'HATA ') + 'eski dünya kaydı (kozmetik alanları yok) yüklenir');
  if (!okLoad) process.exit(1);
}
