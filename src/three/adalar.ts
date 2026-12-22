// Yeni adalar: yer, giriş şartı, iskele, yanaşma ve yükseklik. Çizim adaGorunum.ts'te; bu dosyayı sunucu ve testler de okur.
// Arazi groundH'ye bağlıdır (layout.ts): yürüme, tekne çarpması ve yerleştirme ana adayla aynı işlevlerden geçer.
import type { PierDef } from './layout';
import { ADA_SART } from '../data/fish';
import { noise } from './gurultu';

export type AdaId = 'buzul' | 'resif' | 'ucurum';
export interface Ada {
  id: AdaId; name: string; x: number; z: number;
  /** Ada suyunun yarıçapı: şartı tutmayan tekne burada durur. */
  su: number;
  /** Gereken tekne kademesi (data/fish ADA_SART). */
  hull: number;
  /** Adanın balık bölgesi (iskele, iç göl ve ada suları). */
  region: number;
  /** Satıcı tezgâhı (yerel x, z). */
  tezgah: [number, number];
  /** Elle soyma tezgâhı (yerel x, z); oyuncu güneyinde durur. */
  soyma: [number, number];
  /** Harita rengi. */
  renk: [number, number, number];
}
export const ADALAR: Ada[] = [
  { id: 'buzul', name: 'Buzul Fiyordu', x: -60, z: -500, su: 135, hull: ADA_SART[5].hull, region: 5, tezgah: [27, 6], soyma: [27, 13], renk: [226, 236, 242] },
  { id: 'resif', name: 'Mercan Resifi', x: 430, z: 230, su: 130, hull: ADA_SART[6].hull, region: 6, tezgah: [-47, 9], soyma: [-46, -14], renk: [239, 217, 160] },
  { id: 'ucurum', name: 'Uçurum', x: 250, z: -540, su: 120, hull: ADA_SART[7].hull, region: 7, tezgah: [9, 36], soyma: [-4, 35], renk: [84, 78, 84] },
];
const B = ADALAR[0], R = ADALAR[1], U = ADALAR[2];
/** Ada iskeleleri: [0..2] tekne iskelesi (ADALAR sırası), sonrakiler iç av alanı (Buzul gölü, Resif lagünü). */
export const ADA_PIERS: PierDef[] = [
  { region: B.region, x: B.x + 20.5, z: B.z + 12, dx: -1, dz: 0, len: 14.5, halfW: 1.4, name: 'BUZUL', side: 1 },
  { region: R.region, x: R.x - 51.5, z: R.z, dx: -1, dz: 0, len: 27.5, halfW: 1.4, name: 'RESİF', side: 1 },
  { region: U.region, x: U.x, z: U.z + 43, dx: 0, dz: 1, len: 22, halfW: 1.4, name: 'UÇURUM', side: 1 },
  { region: B.region, x: B.x + 20.5, z: B.z - 42, dx: -1, dz: 0, len: 13.5, halfW: 1.2, name: 'BUZ GÖLÜ', side: 1 },
  { region: R.region, x: R.x - 43, z: R.z, dx: 1, dz: 0, len: 20, halfW: 1.2, name: 'LAGÜN', side: 1 },
];
/** Adanın iç av alanı mı (Buz Gölü, Lagün): iri balık sık, sedefli tür. */
export const icGolIskelesi = (p: { name: string }) => p.name === ADA_PIERS[3].name || p.name === ADA_PIERS[4].name;
export const ADA_DOCKS = [
  { boat: { x: B.x + 8, z: B.z + 16.5 }, land: { x: B.x + 9, z: B.z + 12 }, yaw: -Math.PI / 2 },
  { boat: { x: R.x - 74, z: R.z + 4.4 }, land: { x: R.x - 74, z: R.z + 0.6 }, yaw: -Math.PI / 2 },
  { boat: { x: U.x + 4.4, z: U.z + 60 }, land: { x: U.x + 0.6, z: U.z + 60 }, yaw: 0 },
];

/** Izgara: yarı açıklık (m) ve adım. Çizilen az köşeli yüzey bu ızgaradır; ayak da aynı üçgenlere basar. */
export const ADA_YARI = 124, ADA_ADIM = 2, ADA_N = (ADA_YARI * 2) / ADA_ADIM + 1, DIP = -2.6;
const ss = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Kıyı kesiti: sd içeri uzaklık (m). Dışarıda sığlaşarak dibe iner. */
const kiyi = (sd: number, ust: number, sig = 0.2) => (sd < 0 ? Math.max(DIP, -0.35 + sd * sig) : Math.min(ust, -0.35 + sd * 0.42));

/** Uçurum'un iğneleri [x, z, yükseklik, taban yarıçapı]. */
const IGNE: [number, number, number, number][] = [[-6, -14, 66, 17], [-26, -4, 44, 13], [17, -22, 50, 14], [-19, -31, 36, 12], [32, -6, 33, 11], [4, -41, 28, 11], [-38, 14, 24, 9], [36, 17, 19, 8], [-30, -44, 20, 9]];
const YUKSEKLIK: Record<AdaId, (x: number, z: number) => number> = {
  buzul: (x, z) => {
    const kaba = noise(x * 0.035 + 40, z * 0.035 + 7), ince = noise(x * 0.12 + 3, z * 0.12 + 9), r = Math.hypot(x * 0.95, z);
    let h = kiyi(78 + (kaba - 0.5) * 34 - r, 3.2, 0.5);
    // iki yanda fiyort sırtları, arkada ana doruk
    if (h > 0) {
      const sirt = (cx: number, cz: number, rx: number, rz: number, H: number) => H * Math.max(0, 1 - Math.hypot((x - cx) / rx, (z - cz) / rz)) ** 0.8;
      h += Math.max(sirt(-44, 8, 30, 66, 40), sirt(50, -4, 28, 62, 34), sirt(2, -66, 46, 20, 52)) * (0.72 + kaba * 0.42) + (ince - 0.5) * 3 * ss(h, 1, 3);
    }
    // kıyı şeridi: iskele alanı ve göle giden geçit
    const duz = Math.min(Math.hypot(Math.max(0, Math.abs(x - 25) - 8), Math.max(0, Math.abs(z - 8) - 13)), Math.hypot(Math.max(0, Math.abs(x - 22) - 4.5), Math.max(0, Math.abs(z + 26) - 24)));
    h = mix(1.5, h, ss(duz, 0.5, 6));
    // fiyort: güneyden içeri giren derin su, dibinde göl (aralarında alçak buz eşiği)
    const fj = z > -9 ? Math.abs(x - 3 - 5 * Math.sin(z * 0.05)) - (12.5 + Math.max(0, z - 30) * 0.16) : Math.hypot(x - 3, (z + 9) * 1.1) - 12.5;
    const gol = Math.hypot(x - 3, z + 42) - 14;
    return mix(DIP, h, ss(Math.min(fj, gol), -1.5, 2.2));
  },
  resif: (x, z) => {
    const a = Math.atan2(z, x), r = Math.hypot(x, z), n = noise(x * 0.06 + 11, z * 0.06 + 5);
    const halka = 11 + (noise(Math.cos(a) * 2.2 + 9, Math.sin(a) * 2.2 + 4) - 0.5) * 9 - Math.abs(r - 48);
    let h = kiyi(halka, 1.7 + n * 1.5, 0.12);
    // lagün ağzı: doğuda açık geçit (adacıkları ayırır)
    h = mix(Math.min(h, -1.9), h, ss(Math.abs(Math.atan2(Math.sin(a - 0.35), Math.cos(a - 0.35))) * 48, 5, 11));
    for (const [cx, cz, cr] of [[84, -26, 10], [70, 48, 8], [-30, -86, 9]]) h = Math.max(h, kiyi(cr - Math.hypot(x - cx, z - cz) + (n - 0.5) * 5, 1.8, 0.12)); // dış adacıklar
    { const d = Math.hypot(x + 14, z + 47) / 15; if (d < 1) h = Math.max(h, 7.5 * (1 - d)); } // fener tepesi
    // resif düzlüğü: çevrede turkuaz sığlık (tekne geçer)
    return Math.max(h, mix(-1.75, DIP, ss(r + (n - 0.5) * 16, 88, 106)));
  },
  ucurum: (x, z) => {
    const kaba = noise(x * 0.06 + 21, z * 0.06 + 2), ince = noise(x * 0.2 + 5, z * 0.2 + 1);
    let h = kiyi(43 + (kaba - 0.5) * 18 - Math.hypot(x, z * 0.98), 4.5 + kaba * 5, 0.9);
    for (const [cx, cz, H, rr] of IGNE) { const d = Math.hypot(x - cx, z - cz) / rr; if (d < 1) h = Math.max(h, H * (1 - d) ** 1.35 * (0.86 + ince * 0.28)); }
    const duz = Math.hypot(Math.max(0, Math.abs(x - 3) - 13), Math.max(0, Math.abs(z - 37) - 7));
    return mix(1.6, h, ss(duz, 0.5, 5));
  },
};

/** Tezgâhın yönü (rotation.y): arkasındaki kulübe yerel -z yönünde 5.4 m uzanır. */
export const tezgahYaw = (a: Ada) => (a.id === 'ucurum' ? 0 : -Math.PI / 2);
/** Yapı zemini: tezgâh + kulübe ve soyma yeri düz zemine oturur (yamaçta kulübenin arkası havada kalmasın). */
function yapiZemini(a: Ada, f: (x: number, z: number) => number, x: number, z: number): number {
  const c = Math.cos(tezgahYaw(a)), s = Math.sin(tezgahYaw(a)), dx = x - a.tezgah[0], dz = z - a.tezgah[1], lx = dx * c - dz * s, lz = dx * s + dz * c;
  const duz = (p: [number, number]) => Math.max(1.3, Math.min(2, f(p[0], p[1])));
  let h = f(x, z);
  h = mix(duz(a.soyma), h, ss(Math.hypot(x - a.soyma[0], z - a.soyma[1]), 2.6, 5));
  return mix(duz(a.tezgah), h, ss(Math.hypot(Math.max(0, Math.abs(lx) - 2.3), Math.max(0, Math.abs(lz + 1.7) - 3.9)), 1.6, 5));
}
/** İskele başı: kıyı, güvertenin altında kalır ve karaya doğru yürünebilir rampayla yükselir (yoksa güverte kıyının içine gömülür). */
function iskeleBasi(x: number, z: number, h: number): number {
  for (const p of ADA_PIERS) {
    const rx = x - p.x, rz = z - p.z, ic = -(rx * p.dx + rz * p.dz), s = Math.abs(rx * -p.dz + rz * p.dx) - p.halfW;
    if (ic > 9 || ic < -p.len || s > 3.2) continue;
    h = mix(Math.min(h, -0.05 + 0.36 * Math.max(0, ic) + 2 * Math.max(0, ic - 4.5)), h, ss(s, 1.2, 3.2));
  }
  return h;
}
const IZGARA = new Map<AdaId, Float32Array>();
/** Adanın yükseklik ızgarası (ilk sorguda hesaplanır, satır satır z). */
export function adaIzgara(a: Ada): Float32Array {
  let g = IZGARA.get(a.id);
  if (!g) {
    const f = YUKSEKLIK[a.id]; g = new Float32Array(ADA_N * ADA_N);
    for (let j = 0; j < ADA_N; j++) for (let i = 0; i < ADA_N; i++) { const x = i * ADA_ADIM - ADA_YARI, z = j * ADA_ADIM - ADA_YARI; g[j * ADA_N + i] = iskeleBasi(a.x + x, a.z + z, yapiZemini(a, f, x, z)); }
    IZGARA.set(a.id, g);
  }
  return g;
}
/** (x,z) hangi adanın karesinde (kara ya da çevre su); yoksa null. */
export function adaAt(x: number, z: number): Ada | null {
  for (const a of ADALAR) if (Math.abs(x - a.x) < ADA_YARI && Math.abs(z - a.z) < ADA_YARI) return a;
  return null;
}
/** Tekne hangi adanın sularında (su yarıçapı içinde); yoksa null. */
export function adaSuyu(x: number, z: number): Ada | null {
  for (const a of ADALAR) if (Math.hypot(x - a.x, z - a.z) < a.su) return a;
  return null;
}
/** Ada zemini; ada karesi dışında null. PlaneGeometry köşegeniyle aynı üçgen üzerinde doğrusal. */
export function adaH(x: number, z: number): number | null {
  const a = adaAt(x, z); if (!a) return null;
  const g = adaIzgara(a), gx = (x - a.x + ADA_YARI) / ADA_ADIM, gz = (z - a.z + ADA_YARI) / ADA_ADIM;
  const i = Math.min(ADA_N - 2, Math.floor(gx)), j = Math.min(ADA_N - 2, Math.floor(gz)), u = gx - i, v = gz - j, k = j * ADA_N + i;
  return u + v < 1 ? g[k] + (g[k + 1] - g[k]) * u + (g[k + ADA_N] - g[k]) * v
    : g[k + ADA_N + 1] + (g[k + ADA_N] - g[k + ADA_N + 1]) * (1 - u) + (g[k + 1] - g[k + ADA_N + 1]) * (1 - v);
}
