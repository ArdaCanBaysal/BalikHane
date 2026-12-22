// Kontratlar çevrimiçi yoldan: dört türün hepsi (usta dahil) alınır, ilerler, teslim ve iptal edilir; düğmeler tıklama olayını argüman diye yollamaz. npx tsx tools/test-kontrat.ts
import * as fs from 'node:fs';
import { parseCommand, runCommand } from '../server/commands';
import { composeGame, splitGame, toParts } from '../server/split';
import { ensureContractOffers } from '../src/game/actions';
import { freshGame, type Contract, type ContractKind } from '../src/game/state';
import { wireArgs } from '../src/net/remote';
const readdirSync = (fs as unknown as { readdirSync: (d: string) => string[] }).readdirSync;
let hata = 0; const bak = (ok: unknown, ad: string) => { if (!ok) { hata++; console.log('HATA', ad); } };
const olay = { preventDefault() {}, nativeEvent: {} };
for (const kind of ['catch', 'catch_big', 'clean', 'sell'] as ContractKind[]) for (const son of ['claimContract', 'cancelContract']) {
  const g0 = freshGame(); g0.benches = 1; ensureContractOffers(g0);
  const usta = g0.contractOffers.find((c) => c.tier === 'usta')! as Contract; Object.assign(usta, { kind, target: 2, minLevel: 0 });
  const { shared, personal } = toParts(g0);
  const yolla = (ad: string, ...a: unknown[]) => { // istemci -> JSON -> sunucu
    const c = parseCommand(ad, JSON.parse(JSON.stringify(wireArgs(ad, a)))); if (!c) return 'gecersiz';
    const g = composeGame(shared, personal), r = runCommand(g, c); splitGame(g, shared, personal); return r;
  };
  const k = () => composeGame(shared, personal).contract;
  bak(yolla('acceptContract', usta.id) !== false && k()?.tier === 'usta', `${kind}: usta siparişi alınamadı`);
  for (let i = 0; i < 2; i++) {
    yolla('catchFish', { level: 1, z: 1, clean: false, off: 0, toHold: false });
    const ham = Object.keys(composeGame(shared, personal).kova)[0];
    if (kind === 'clean' && ham) yolla('cleanDone', 'kova', ham, true, false);
    if (kind === 'sell') yolla('sell', 'kova');
  }
  bak(k()?.progress === 2, `${kind}: ilerleme ${k()?.progress}/2`);
  const inci = composeGame(shared, personal).meta.pearls, r = yolla(son, olay);
  bak(r !== 'gecersiz' && r !== false && !k(), `${kind}: ${son} -> ${String(r)}`);
  if (son === 'claimContract') bak(composeGame(shared, personal).meta.pearls > inci, `${kind}: ödül gelmedi`);
}
for (const d of ['src/ui', 'src/net', 'src']) for (const f of readdirSync(d)) if (f.endsWith('.tsx')) for (const m of fs.readFileSync(`${d}/${f}`, 'utf8').matchAll(/on[A-Z]\w*=\{A\.\w+\}/g)) bak(false, `${d}/${f}: ${m[0]} tıklama olayını komuta yollar; () => A.x() yaz`);
console.log(hata ? `${hata} hata` : 'kontratlar tamam'); process.exit(hata ? 1 : 0);
