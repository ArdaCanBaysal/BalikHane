// Yetenek ağacı: veri tutarlılığı, açma/takma/dağıtma kuralları, göç, eski ve oynanmış kayıt, Nefes.
import { AGAC, AGAC_BY_ID, AGAC_YER } from '../src/data/agac';
import { FISH } from '../src/data/fish';
import { act } from '../src/game/actions';
import { agacBedel, agacEnUcuz, agacPuan, agacPuanKaynak, boatSpeed, cleanerCps, clickPower, fisherInterval, holdCap, keyValue, kovaCap, spotRadius, takili } from '../src/game/logic';
import { parseSave } from '../src/game/parse';
import { freshGame, freshMeta, mk } from '../src/game/state';
import { makeMinigame } from '../src/three/minigames';
let bad = 0; const ok = (c: boolean, m: string) => { console.log((c ? 'OK   ' : 'HATA ') + m); if (!c) bad++; };
const usta = AGAC.filter((d) => d.puan), kucuk = AGAC.filter((d) => !d.puan);
console.log(`   ${AGAC.length} düğüm: ${kucuk.length} küçük (${kucuk.reduce((a, d) => a + d.max, 0)} seviye), ${usta.length} usta (${usta.reduce((a, d) => a + d.puan!, 0)} puan)`);
ok(new Set(AGAC.map((d) => d.id)).size === AGAC.length && AGAC.every((d) => !d.ust || (AGAC_BY_ID[d.ust] && AGAC_BY_ID[d.ust].dal === d.dal)) && AGAC.every((d) => !d.karsit || AGAC_BY_ID[d.karsit].karsit === d.id), 'bağlar ve yol ayrımları tutarlı');
ok(AGAC.every((d) => !d.ust || agacBedel(d, 0).coins >= agacBedel(AGAC_BY_ID[d.ust], 0).coins), 'dışa gidildikçe pahalanır');
ok(AGAC.every((d) => (!d.pearls || !!d.karsit) && (!d.cost.tugla || d.cost.coins >= 3e6) && (!d.cost.iron || d.cost.coins >= 4e5)), 'nadir malzeme önemli düğümde');
{ let enAz = 1e9, cift = ''; for (const a of AGAC) for (const b of AGAC) if (a.id < b.id) { const p = AGAC_YER[a.id], q = AGAC_YER[b.id], u = Math.hypot(p.x - q.x, p.y - q.y); if (u < enAz) { enAz = u; cift = a.id + '–' + b.id; } } ok(enAz > 82, `düğümler çakışmıyor (en yakın ${enAz.toFixed(0)}: ${cift})`); }
const m = freshMeta(), g = freshGame(m); const zengin = () => { g.coins = 1e15; Object.assign(g.mats, { wood: 1e6, stone: 1e6, iron: 1e6, tugla: 1e6 }); m.pearls = 100; };
g.coins = 0; ok(agacPuan(m).toplam === 0 && !act.agacAc(g, 'vurus1') && !agacEnUcuz(g), 'başta puan yok, malzemesiz alınmaz');
g.coins = 5000; g.mats.wood = 40; g.mats.stone = 40; ok(agacEnUcuz(g)?.cost.coins === 500, 'en ucuz düğüm bulunur');
zengin(); ok(!act.agacAc(g, 'ciftKanca') && act.agacAc(g, 'vurus1') && g.mats.wood === 1e6 - 15, 'önce üstteki düğüm; malzeme düşer');
ok(!act.agacTak(g, 'vurus1'), 'küçük düğüm takılmaz, hemen etkir');
const once = { b: boatSpeed(g), c: clickPower(g), k: kovaCap(g), f: fisherInterval(g), w: spotRadius(g, 'wood'), h: cleanerCps(g), v: keyValue(g, mk(55, 0, 's')) }; g.boat.hull = 3; const h0 = holdCap(g);
for (let t = 0; t < 6; t++) for (const d of AGAC) act.agacAc(g, d.id);
ok(AGAC.every((d) => m.agac.sv[d.id] === d.max) && m.pearls === 100 - 20, 'hepsi son seviyeye alınır, fazlası alınmaz');
const son = { b: boatSpeed(g) / once.b, c: clickPower(g) / once.c, k: kovaCap(g) - once.k, f: once.f / fisherInterval(g), w: spotRadius(g, 'wood') / once.w, h: cleanerCps(g) / once.h, v: keyValue(g, mk(55, 0, 's')) / once.v, a: holdCap(g) - h0 };
console.log('   tam ağaç:', JSON.stringify(son, (_k, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));
ok(son.b > 1.3 && son.c > 1.5 && son.k === 15 && son.a === 15 && son.w > 1.25 && son.v > 1.25 && Object.values(son).slice(0, 2).every((x) => x < 2), 'küçük düğümlerin etkisi sınırlı ve çalışıyor');
{ const w0 = g.mats.wood; act.gather(g, 'wood', 100); ok(g.mats.wood - w0 === 220, `ağaç ödülü artar (100 → ${g.mats.wood - w0})`); }
ok(!act.agacTak(g, 'hizliAtis'), 'puansız takılmaz');
for (let l = 1; l <= 50; l++) m.log[l] = [1, 0, 0, 0]; m.migrations = 2;
ok(agacPuan(m).toplam === 50 + 15 + 4, `puan: ${JSON.stringify(agacPuanKaynak(m))}`);
const c0 = cleanerCps(g); for (const id of ['ritim', 'keskinGoz', 'zincir', 'altinEl', 'tezgahSefi']) act.agacTak(g, id);
ok(takili(g, 'tezgahSefi') && Math.abs(cleanerCps(g) / c0 - 1.35) < 1e-9 && !act.agacTak(g, 'ustaIsi'), 'Tezgâh şefi hız verir, karşıtı takılmaz');
for (const d of usta) act.agacTak(g, d.id); ok(usta.some((d) => !m.agac.takili[d.id] && !(d.karsit && m.agac.takili[d.karsit])), 'bugünkü puanla hepsi takılamaz, seçim gerekir');
g.coins = 0; ok(!act.agacDagit(g), 'göç dışında dağıtma sikke ister'); g.rep = 1e6; g.earned = 1e10;
const y = act.migrate(g)!; ok(!!y && AGAC.every((d) => y.meta.agac.sv[d.id] === d.max) && y.meta.agac.bedava, 'göçte düğümler kalır, bedelsiz dağıtma gelir');
ok(act.agacDagit(y) && Object.keys(y.meta.agac.takili).length === 0 && !y.meta.agac.bedava, 'bedelsiz dağıtma bir kez');
act.agacTak(y, 'hizliAtis'); const geri = parseSave(JSON.stringify(y))!; ok(takili(geri, 'hizliAtis') && geri.meta.agac.sv.odun3 === 5, 'kayıt gidip geliyor');
const eski = JSON.parse(JSON.stringify(y)); delete eski.meta.agac; const e = parseSave(JSON.stringify(eski))!; ok(Object.keys(e.meta.agac.sv).length === 0 && agacPuan(e.meta).toplam > 60, 'eski kayıt açılır, puanları hazır');
const hile = JSON.parse(JSON.stringify(y)); hile.meta.log = {}; hile.meta.ach = {}; hile.meta.migrations = 0; hile.meta.agac = { sv: { vurus1: 999, odun3: 5, yok: 3 }, takili: { sabirli: true, yok: true } }; const h = parseSave(JSON.stringify(hile))!; ok(h.meta.agac.sv.vurus1 === 5 && !h.meta.agac.sv.odun3 && Object.keys(h.meta.agac.takili).length === 0, 'oynanmış kayıt temizlenir');
{ const P = { diff: 6, z: 0, reel: 0, line: 0, easy: 0.6, storm: 1, boss: false }; let n = 0, sonsuz = false; const kos = (nefes: boolean) => { let t = 0; const o = makeMinigame('titrek', { ...P, nefes }); while (!o.done && t < 200) { o.update(1 / 60, { held: false, tap: false, dir: 0 }, () => {}); t += 1 / 60; } if (!o.done) sonsuz = true; return t; };
  for (let i = 0; i < 60; i++) if (kos(true) > kos(false)) n++; ok(n > 40 && !sonsuz, `Nefes avı bir kez uzatır (${n}/60), sonsuza gitmez`); }
ok(FISH.length === 80, 'tür sayısı'); console.log(bad ? `AĞAÇ TESTİ BAŞARISIZ: ${bad}` : 'AĞAÇ TESTİ GEÇTİ'); if (bad) process.exit(1);
