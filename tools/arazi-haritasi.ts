// @ts-nocheck — Node aracı; projede @types/node yok (tsx ile çalışır)
// Arazi yükseklik haritası: boyanabilir PNG <-> oyunun okuduğu veri (src/three/araziVeri.ts).
//   npx tsx tools/arazi-haritasi.ts iceri     boyanmış tools/arazi/yukseklik.png'yi oyuna aktarır
//   npx tsx tools/arazi-haritasi.ts guncelle  layout.ts değişince: formülü yeniden hesaplar, elle boyanan farkı üstüne ekler
//   npx tsx tools/arazi-haritasi.ts kontrol   formül, PNG ve oyun verisi birbirini tutuyor mu (test)
// Ayrıntı: tools/arazi/README.md
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { ARAZI_OFS, ARAZI_OLCEK, GRID, araziCoz, formulArazi } from '../src/three/layout';

const D = new URL('./arazi/', import.meta.url), PNG = new URL('yukseklik.png', D), TABAN = new URL('taban.png', D);
const VERI = new URL('../src/three/araziVeri.ts', import.meta.url);
const son = (m: string): never => { console.error('HATA: ' + m); process.exit(1); };

const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const parca = (ad: string, veri: Buffer) => {
  const t = Buffer.concat([Buffer.from(ad, 'latin1'), veri]), o = Buffer.alloc(t.length + 8);
  o.writeUInt32BE(veri.length, 0); t.copy(o, 4); o.writeUInt32BE(crc(t), t.length + 4); return o;
};
/** 16 bit gri PNG (Sub süzgeci). */
function pngYaz(u: Uint16Array): Buffer {
  const S = GRID * 2 + 1, raw = Buffer.alloc(S * GRID), ihdr = Buffer.alloc(13);
  for (let j = 0; j < GRID; j++) {
    const o = j * S; raw[o] = 1;
    for (let i = 0; i < GRID; i++) {
      const v = u[j * GRID + i], p = i ? u[j * GRID + i - 1] : 0;
      raw[o + 1 + i * 2] = (v >> 8) - (p >> 8); raw[o + 2 + i * 2] = (v & 255) - (p & 255);
    }
  }
  ihdr.writeUInt32BE(GRID, 0); ihdr.writeUInt32BE(GRID, 4); ihdr[8] = 16;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), parca('IHDR', ihdr), parca('IDAT', deflateSync(raw, { level: 9 })), parca('IEND', Buffer.alloc(0))]);
}
/** 16 bit PNG okur (gri, gri+alfa, RGB, RGBA; renklide ilk kanal). 8 bit reddedilir: basamaklı arazi üretir. */
function pngOku(f: URL): Uint16Array {
  const b = readFileSync(f), dat: Buffer[] = []; let w = 0, h = 0, bit = 0, tip = 0, il = 0;
  for (let o = 8; o < b.length;) {
    const n = b.readUInt32BE(o), ad = b.toString('latin1', o + 4, o + 8), v = b.subarray(o + 8, o + 8 + n);
    if (ad === 'IHDR') { w = v.readUInt32BE(0); h = v.readUInt32BE(4); bit = v[8]; tip = v[9]; il = v[12]; } else if (ad === 'IDAT') dat.push(v);
    o += n + 12;
  }
  if (w !== GRID || h !== GRID) son(`PNG ${w}×${h}; ${GRID}×${GRID} olmalı (yeniden boyutlandırma)`);
  const kanal = ({ 0: 1, 2: 3, 4: 2, 6: 4 } as Record<number, number>)[tip];
  if (bit !== 16 || !kanal || il) son('PNG 16 bit, gri ve geçmesiz (non-interlaced) kaydedilmeli');
  const raw = inflateSync(Buffer.concat(dat)), bpp = kanal * 2, S = w * bpp, px = Buffer.alloc(S * h), out = new Uint16Array(w * h);
  for (let j = 0; j < h; j++) {
    const fl = raw[j * (S + 1)];
    for (let i = 0; i < S; i++) {
      const a = i >= bpp ? px[j * S + i - bpp] : 0, u = j ? px[(j - 1) * S + i] : 0, c = i >= bpp && j ? px[(j - 1) * S + i - bpp] : 0;
      const pa = Math.abs(u - c), pb = Math.abs(a - c), pc = Math.abs(a + u - 2 * c);
      px[j * S + i] = raw[j * (S + 1) + 1 + i] + (fl === 1 ? a : fl === 2 ? u : fl === 3 ? (a + u) >> 1 : fl === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? u : c) : 0);
    }
  }
  for (let k = 0; k < out.length; k++) out[k] = px.readUInt16BE(k * bpp);
  return out;
}
const formul = () => Uint16Array.from(formulArazi(), (h) => Math.max(0, Math.min(65535, Math.round((h + ARAZI_OFS) * ARAZI_OLCEK))));
/** Oyun verisi: satır farkı, düşük/yüksek bayt ayrı, zlib, base64. */
function veriYaz(u: Uint16Array) {
  const N = u.length, b = Buffer.alloc(N * 2);
  for (let k = 0; k < N; k++) { const d = (u[k] - (k ? u[k - 1] : 0)) & 65535, z = ((d << 1) ^ (d & 32768 ? 65535 : 0)) & 65535; b[k] = z & 255; b[N + k] = z >> 8; }
  const s = deflateSync(b, { level: 9 }).toString('base64');
  writeFileSync(VERI, `// ÜRETİLDİ (tools/arazi-haritasi.ts): elle düzenleme. Kaynak: tools/arazi/yukseklik.png\nexport const ARAZI_VERI = '${s}';\n`);
  console.log(`araziVeri.ts yazıldı (${Math.round(s.length / 1024)} KB)`);
}
const farkSay = (a: ArrayLike<number>, b: ArrayLike<number>, pay: number) => { let n = 0; for (let k = 0; k < a.length; k++) if (Math.abs(a[k] - b[k]) > pay) n++; return n; };

const komut = process.argv[2];
if (komut === 'iceri') { const u = pngOku(PNG); veriYaz(u); console.log(`elle boyanan hücre: ${farkSay(u, pngOku(TABAN), 0)}`); }
else if (komut === 'guncelle') {
  const yeni = formul(), son_ = yeni.slice(); let boya = 0;
  if (existsSync(PNG) && existsSync(TABAN)) {
    const p = pngOku(PNG), t = pngOku(TABAN);
    for (let k = 0; k < p.length; k++) if (p[k] !== t[k]) { son_[k] = Math.max(0, Math.min(65535, yeni[k] + p[k] - t[k])); boya++; }
  }
  writeFileSync(TABAN, pngYaz(yeni)); writeFileSync(PNG, pngYaz(son_)); veriYaz(son_); console.log(`elle boyanan ${boya} hücre korundu`);
} else if (komut === 'kontrol') {
  const p = pngOku(PNG), oyun = araziCoz(), a = farkSay(formul(), pngOku(TABAN), 1), b = farkSay(p, oyun, 0);
  if (a) son(`layout.ts formülü ${a} hücrede değişmiş: "guncelle" çalıştır`);
  if (b) son(`yukseklik.png oyuna aktarılmamış (${b} hücre): "iceri" çalıştır`);
  console.log('ARAZİ HARİTASI GÜNCEL');
} else son('komut: iceri | guncelle | kontrol');
