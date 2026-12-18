// Kayıt kodu: localStorage kaydıyla aynı veri (Game JSON'u), yalnızca UTF-8 + base64 sarılı.
// Tarayıcıdan bağımsız; testler Node'da çalıştırır.
import { parseSave } from './parse';
import type { Game } from './state';

export type Decoded = { game: Game; error?: undefined } | { game?: undefined; error: string };

export function encodeSave(g: Game): string {
  let bin = '';
  for (const b of new TextEncoder().encode(JSON.stringify(g))) bin += String.fromCharCode(b);
  return btoa(bin);
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function decodeSave(text: string): Decoded {
  // satır kaydırmalı ya da baştan/sondan boşluklu yapıştırılan kodlar da açılsın
  let code = text.replace(/[\s\u200b]+/g, '');
  if (!code) return { error: 'Kod boş: önce kayıt kodunu kutuya yapıştır.' };
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(code)) return { error: 'base64 çözülemedi: kodda geçersiz karakter var.' };
  if (code.length % 4 === 1) code = code.slice(0, -1); // yalnız kesik kodda olur; aşağıda "eksik" diye yakalanır
  let json: string;
  try {
    json = new TextDecoder().decode(Uint8Array.from(atob(code), (c) => c.charCodeAt(0)));
  } catch {
    return { error: 'base64 çözülemedi.' };
  }

  let s: unknown;
  try {
    s = JSON.parse(json);
  } catch {
    if (json.startsWith('{') && !json.endsWith('}')) {
      return { error: `Kod eksik: sonu kesilmiş (${code.length} karakter). Kodun tamamını kopyala; çok uzun kodlar terminalde ya da bazı sohbetlerde kesilir.` };
    }
    return { error: 'JSON okunamadı: kod bozuk.' };
  }
  if (!isRecord(s)) return { error: 'JSON okunamadı: içinde kayıt yok.' };

  const v = s.v ?? s.version;
  // daha yeni sürümün kodu: bildiğimiz alanları al, eksikleri varsayılanla doldur
  const newer = typeof v === 'number' && v > 2 && isRecord(s.rod);
  if (v !== undefined && v !== 1 && v !== 2 && !newer) return { error: `Sürüm uyumsuz: ${String(v)}.` };
  const game = parseSave(newer ? JSON.stringify({ ...s, v: 2, version: undefined }) : json);
  if (game) return { game };
  return { error: v === undefined ? 'Alan eksik: v (sürüm). Bu bir Balıkhane kaydı değil.' : 'Kayıt içeriği işlenemedi.' };
}
