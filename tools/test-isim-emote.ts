// Köylü adları ve emote verisi. Çalıştır: npx tsx tools/test-isim-emote.ts
import { EMOTES } from '../src/data/emotes';
import { NPC_NAMES, NPC_NAME_MAX, defaultNpcName } from '../src/data/names';
import { act, hooks } from '../src/game/actions';
import { parseSave } from '../src/game/parse';
import { freshGame } from '../src/game/state';

hooks.toast = () => {}; hooks.changed = () => {}; hooks.persist = () => {}; hooks.sfx = () => {};
let fail = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'OK   ' : 'HATA ') + m); if (!c) fail++; };

const g = freshGame(); g.npc.fisher.n = 3;
ok(act.renameNpc(g, 'fisher', 1, '  Reis Hasan  '), 'adlandırma kabul edildi');
ok(g.npc.fisher.names[1] === 'Reis Hasan', 'ad kırpıldı ve kaydedildi');
ok(act.renameNpc(g, 'fisher', 0, 'x'.repeat(40)) && g.npc.fisher.names[0].length === NPC_NAME_MAX, `ad en çok ${NPC_NAME_MAX} karakter`);
ok(act.renameNpc(g, 'fisher', 2, '<b>a</b>') && !g.npc.fisher.names[2].includes('<'), 'etiket karakterleri temizlendi');
ok(!act.renameNpc(g, 'fisher', 3, 'a') && !act.renameNpc(g, 'cleaner', 0, 'a') && !act.renameNpc(g, 'fisher', -1, 'a'), 'olmayan köylü adlandırılamaz');
const back = parseSave(JSON.stringify(g))!;
ok(back.npc.fisher.names[1] === 'Reis Hasan' && back.npc.fisher.names.length === 3, 'kayıttan geri yüklenince adlar korunur');
const old = JSON.parse(JSON.stringify(g)); for (const c of ['fisher', 'cleaner', 'porter', 'seller', 'worker']) delete old.npc[c].names;
const mig = parseSave(JSON.stringify(old))!;
ok(mig.npc.fisher.names.length === 3 && mig.npc.fisher.names.every((n: string) => n === ''), 'eski kayıt (adsız) yüklenir, varsayılan adlar kullanılır');
const set = new Set(Array.from({ length: 30 }, (_, i) => defaultNpcName('fisher', i)));
ok(set.size === 30, 'ilk 30 balıkçının varsayılan adı farklı');
ok(NPC_NAMES.every((n) => n.length <= NPC_NAME_MAX), 'varsayılan adlar sınıra sığar');
ok(EMOTES.length >= 6 && EMOTES.length <= 8 && new Set(EMOTES.map((e) => e.id)).size === EMOTES.length, 'emote sayısı 6-8, kimlikler benzersiz');
console.log(fail ? `\n${fail} HATA` : '\ntüm isim/emote testleri geçti');
process.exit(fail ? 1 : 0);
