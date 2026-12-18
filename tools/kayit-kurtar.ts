// Sonu kesilmiş kayıt kodunu kurtarır: son tam değerden sonrasını atar, parantezleri kapatır,
// eksik alanlar varsayılanla dolar.  Kullanım: npx tsx tools/kayit-kurtar.ts kesik.txt > kurtarilan.txt
import { readFileSync } from 'node:fs';
import { decodeSave, encodeSave } from '../src/game/code';

export function repair(code: string): string | null {
  const trimmed = code.trim();
  const json = new TextDecoder().decode(Uint8Array.from(atob(trimmed.slice(0, trimmed.length - (trimmed.length % 4 === 1 ? 1 : 0))), (c) => c.charCodeAt(0)));
  for (let i = json.length; i > 0; i--) {
    if (json[i] !== ',') continue;
    const head = json.slice(0, i), open: string[] = [];
    let str = false;
    for (let j = 0; j < head.length; j++) {
      const c = head[j];
      if (str) { if (c === '\\') j++; else if (c === '"') str = false; }
      else if (c === '"') str = true;
      else if (c === '{') open.push('}'); else if (c === '[') open.push(']');
      else if (c === '}' || c === ']') open.pop();
    }
    const fixed = head + open.reverse().join('');
    try { JSON.parse(fixed); } catch { continue; }
    const r = decodeSave(encodeSave(JSON.parse(fixed)));
    return r.game ? encodeSave(r.game) : null;
  }
  return null;
}

if (process.argv[1]?.endsWith('kayit-kurtar.ts')) {
  const out = repair(readFileSync(process.argv[2], 'utf8'));
  if (!out) { console.error('Kurtarılamadı.'); process.exit(1); }
  console.log(out);
}
