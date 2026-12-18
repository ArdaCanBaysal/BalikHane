// Köy olayları: zamanlayıcı, çevrimdışında üretmeme, festival bonusu, tüccar, hediye. Çalıştır: npx tsx tools/test-olaylar.ts
import { EVENTS, EVENT_GAP, FESTIVAL_BONUS } from '../src/data/events';
import { act, hooks } from '../src/game/actions';
import { advanceAway } from '../src/game/away';
import { saleMult } from '../src/game/logic';
import { parseSave } from '../src/game/parse';
import { freshGame } from '../src/game/state';
import { tick } from '../src/game/tick';

hooks.toast = () => {}; hooks.changed = () => {}; hooks.persist = () => {}; hooks.sfx = () => {}; hooks.upgrade = () => {};
let fail = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'OK   ' : 'HATA ') + m); if (!c) fail++; };

{ // çevrimdışı olay üretmez
  const g = freshGame(); g.eventT = 1; g.seen = 0;
  advanceAway(g, 7200, true);
  ok(g.event === null && g.eventT === 1, 'çevrimdışı simülasyon olay üretmedi ve sayacı ilerletmedi');
}
{ // canlıda olay başlar, biter, arası 8-15 dk
  const g = freshGame(); g.eventT = 5;
  let started = 0; let gaps: number[] = []; let lastEnd = 0, t = 0;
  for (; t < 6 * 3600; t += 1) {
    const had = !!g.event; tick(g, 1);
    if (!had && g.event) { started++; if (lastEnd) gaps.push(t - lastEnd); }
    if (had && !g.event) lastEnd = t;
  }
  const seenIds = new Set<string>();
  ok(started > 8, `6 saatte ${started} olay başladı`);
  const mn = Math.min(...gaps), mx = Math.max(...gaps);
  ok(mn >= EVENT_GAP[0] - 2 && mx <= EVENT_GAP[1] + 2, `olay arası ${(mn / 60).toFixed(1)}–${(mx / 60).toFixed(1)} dk (8–15)`);
  void seenIds;
}
{ // tüm olay türleri çıkar
  const seen = new Set<string>();
  for (let i = 0; i < 300; i++) { const g = freshGame(); g.eventT = 0.5; tick(g, 1); if (g.event) seen.add(g.event.id); }
  ok(EVENTS.every((e) => seen.has(e.id)), 'her olay türü çıkabiliyor: ' + [...seen].join());
}
{ // festival bonusu küçük ve sınırlı
  const g = freshGame(); const base = saleMult(g, 1);
  g.event = { id: 'festival', left: 100, offers: [], done: false };
  ok(Math.abs(saleMult(g, 1) / base - (1 + FESTIVAL_BONUS)) < 1e-9 && FESTIVAL_BONUS <= 0.1, 'festival satışı +%10');
}
{ // tüccar
  const g = freshGame(); g.eventT = 0.1;
  for (let i = 0; i < 400 && g.event?.id !== 'tuccar'; i++) { g.event = null; g.eventT = 0.1; tick(g, 1); }
  ok(g.event?.id === 'tuccar' && g.event.offers.length > 0, 'tüccar teklifleri var');
  const o = g.event!.offers[0];
  ok(act.buyOffer(g, 0) === false, 'parasız alınamaz');
  g.coins = o.price;
  ok(act.buyOffer(g, 0) !== false && g.coins === 0 && g.event!.offers[0].sold, 'sikkeyle alınır');
  ok(act.buyOffer(g, 0) === false, 'aynı teklif ikinci kez alınamaz');
  const p = parseSave(JSON.stringify(g))!;
  ok(p.event?.id === 'tuccar' && p.event.offers.length === g.event!.offers.length, 'olay kayıt gidiş-dönüş');
}
{ // hediye
  const g = freshGame();
  g.event = { id: 'misafir', left: 200, offers: [], done: false };
  const c0 = g.coins;
  ok(act.claimEvent(g) !== false && g.event!.done && g.coins > c0, 'misafir hediyesi sikke verir');
  ok(act.claimEvent(g) === false, 'hediye bir kez alınır');
  const s = freshGame(); s.event = { id: 'sise', left: 100, offers: [], done: false };
  ok(act.claimEvent(s) !== false && s.event!.done, 'şişe ödülü alınır');
}
{ const g = freshGame(); const bad = JSON.parse(JSON.stringify(g)); bad.event = { id: 'yok', left: 5 }; bad.eventT = 'x';
  const p = parseSave(JSON.stringify(bad))!; ok(p.event === null && typeof p.eventT === 'number', 'bozuk olay verisi temizlenir'); }
{ // martı
  const mk2 = () => { const g = freshGame(); g.shore[0] = { '5|0|r|0': 2, '2|1|r|0': 1, '2|0|r|0': 1, '9|2|r|0': 1 }; return g; };
  const g = mk2();
  ok(act.gullSteal(g, 0) === true && g.shore[0]['2|0|r|0'] === undefined && g.gull?.key === '2|0|r|0', 'martı en düşük seviyeli balığı kapar');
  ok(act.gullSteal(g, 0) === false, 'aynı anda tek martı');
  const total = (x: ReturnType<typeof mk2>) => Object.values(x.shore[0]).reduce((a, b) => a + b, 0) + Object.values(x.kova).reduce((a, b) => a + b, 0);
  ok(total(g) === 4, 'toplam balık 5-1 = 4 (biri martıda)');
  ok(act.gullScare(g) === true && total(g) === 5 && g.gull === null && g.kova['2|0|r|0'] === 1, 'ürkütünce balık kovaya geri gelir');
  const h = mk2(); act.gullSteal(h, 0);
  for (let i = 0; i < 44; i++) tick(h, 1); ok(h.gull !== null, '44 sn sonra hâlâ martıda');
  tick(h, 2); ok(h.gull === null && total(h) === 5 && h.shore[0]['2|0|r|0'] === 1, '45 sn dolunca balık sessizce kasaya döndü (kayıp yok)');
  const o = mk2(); act.gullSteal(o, 0); o.seen = 0; advanceAway(o, 600, true);
  ok(o.gull === null && total(o) === 5, 'çevrimdışı geçişte balık hemen iade edilir');
  const e = freshGame(); ok(act.gullSteal(e, 0) === false, 'boş kasadan kapamaz');
  const p = mk2(); act.gullSteal(p, 0); const q = parseSave(JSON.stringify(p))!; ok(q.gull?.key === '2|0|r|0', 'martı durumu kayıt gidiş-dönüş');
  const b = JSON.parse(JSON.stringify(p)); b.gull = { key: 'x', r: 9, left: 1 }; ok(parseSave(JSON.stringify(b))!.gull === null, 'bozuk martı verisi temizlenir');
}
if (fail) { console.log(`\n${fail} test BAŞARISIZ`); process.exit(1); } else console.log('\ntüm olay testleri geçti');
