// NPC satışının kontrat/pazar talebini ilerlettiğini ve 10 dk'lık AFK hattının para ürettiğini doğrular. Çalıştır: npx tsx tools/test-ilerleme.ts
import { freshGame, mk } from '../src/game/state';
import { emptyReport, tick } from '../src/game/tick';
import { stockAdd } from '../src/game/state';

let fail = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'OK   ' : 'HATA ') + m); if (!c) fail++; };

// 1) sell kontratı: NPC satıcı ilerletmeli
{
  const g = freshGame();
  g.build.pazar = 0; g.npc.seller.n = 1;
  g.contract = { id: 1, title: 'Test', desc: 't', tier: 'normal', kind: 'sell', minLevel: 0, target: 5, progress: 0, claimed: false, rewardCoins: 1, rewardSpecial: 0, rewardPearls: 0, rewardRep: 0 };
  stockAdd(g.market, mk(1, 0, 's', 0), 10);
  tick(g, 60);
  ok(g.contract.progress > 0, `sell kontratı NPC satışıyla ilerledi (${g.contract.progress}/5, satılan ${g.stats.sold})`);
}
// 2) pazar talebi NPC satışıyla ilerlemeli
{
  const g = freshGame();
  g.npc.seller.n = 1;
  g.marketDemand = { kind: 'cleaned', behavior: null, target: 3, progress: 0, remaining: 9999 };
  stockAdd(g.market, mk(1, 0, 's', 0), 10);
  tick(g, 60);
  ok(g.marketDemand.progress >= 3 || g.marketDemand.kind === null, `talep ilerledi/tamamlandı (kind=${g.marketDemand.kind}, ${g.marketDemand.progress}/${g.marketDemand.target})`);
}
// 3) catch ve clean kontratı
for (const kind of ['catch', 'clean'] as const) {
  const g = freshGame();
  g.npc.fisher = { ...g.npc.fisher, n: 3, assign: [3, 0, 0, 0, 0] };
  g.benches = 1; g.npc.cleaner.n = 1; g.npc.porter.n = 1; g.rail.npcToMarket = false;
  g.contract = { id: 1, title: 'Test', desc: 't', tier: 'normal', kind, minLevel: 0, target: 5, progress: 0, claimed: false, rewardCoins: 1, rewardSpecial: 0, rewardPearls: 0, rewardRep: 0 };
  for (let i = 0; i < 300; i++) tick(g, 1);
  ok(g.contract.progress > 0, `${kind} kontratı NPC ile ilerledi (${g.contract.progress}/5)`);
}
// 4) 10 dk sentetik AFK: 1 balıkçı, 1 hamal, 1 soyucu+tezgâh, 1 satıcı
{
  const g = freshGame();
  g.build.kulube = 1; g.benches = 1;
  g.npc.fisher = { ...g.npc.fisher, n: 1, assign: [1, 0, 0, 0, 0] };
  g.npc.porter.n = 1; g.npc.cleaner.n = 1; g.npc.seller.n = 1; g.rail.npcToMarket = false;
  const rep = emptyReport();
  for (let i = 0; i < 600; i++) tick(g, 1, rep);
  console.log('AFK 10dk rapor:', JSON.stringify(rep), 'sikke', Math.round(g.coins));
  ok(rep.coins > 0 && g.coins > 0, 'AFK hat para üretiyor');
}
process.exit(fail ? 1 : 0);
