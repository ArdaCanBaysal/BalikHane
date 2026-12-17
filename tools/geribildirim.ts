// En son 20 geri bildirimi okunur biçimde yazdırır. Çalıştır: npm run geribildirim  (klasör: FEEDBACK_DIR ya da ./feedback)
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dir = resolve(process.env.FEEDBACK_DIR ?? 'feedback');
const file = join(dir, 'oneriler.jsonl');
if (!existsSync(file)) { console.log(`Henüz geri bildirim yok (${file})`); process.exit(0); }
const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean);
const last = lines.slice(-20);
console.log(`${lines.length} kayıttan son ${last.length}:\n`);
for (const [i, line] of last.entries()) {
  try {
    const e = JSON.parse(line) as { t: string; kind: string; text: string; info?: Record<string, any> };
    const i2 = e.info ?? {};
    console.log(`━━ ${lines.length - last.length + i + 1}. ${e.kind === 'hata' ? '🐛 HATA' : '💡 ÖNERİ'} · ${new Date(e.t).toLocaleString('tr-TR')} · sürüm ${i2.surum ?? '?'}`);
    console.log(e.text.split('\n').map((l) => '   ' + l).join('\n'));
    console.log(`   — olta sv ${i2.olta?.sv ?? '?'} · bıçak sv ${i2.bicak?.sv ?? '?'} · ${i2.sikke ?? '?'} sikke · aşama ${i2.asama ?? '?'} · konum ${i2.konum ? `${i2.konum.x},${i2.konum.z}` : '?'} · gfx ${i2.gfx ?? '?'}`);
    if (i2.sonToastlar?.length) console.log(`   — son bildirimler: ${i2.sonToastlar.join(' | ')}`);
    console.log(`   — ${i2.tarayici ?? ''} · ekran ${i2.ekran ?? '?'}\n`);
  } catch { console.log(`(okunamayan satır) ${line.slice(0, 80)}\n`); }
}
