// Kayalık Koy kemerinin biçimi: çizim (kemer.ts), tekne çarpışması (layout.ts) ve harita aynı işlevlerden okur. three.js'e bağlı değildir (sunucu da okur).
/** Eksen uçları (oyun x, z): iki uç da 14 m'lik kara katının üstüne oturur. */
export const KEMER_A = [50, -131] as const;
export const KEMER_B = [-44, -141] as const;
const DX = KEMER_B[0] - KEMER_A[0], DZ = KEMER_B[1] - KEMER_A[1];
export const KEMER_L = Math.hypot(DX, DZ);
const UX = DX / KEMER_L, UZ = DZ / KEMER_L;
/** Eksen boyunca çizilen aralık: uçlar karanın içine gömülerek biter. */
export const KEMER_D0 = -8, KEMER_D1 = KEMER_L + 7;
/** Dünya -> kemer yereli: d eksen boyunca (A'dan B'ye), s yanal (+ açık deniz). */
export const kemerYerel = (x: number, z: number) => { const rx = x - KEMER_A[0], rz = z - KEMER_A[1]; return { d: rx * UX + rz * UZ, s: -rx * UZ + rz * UX }; };
export const kemerDunya = (d: number, s: number) => ({ x: KEMER_A[0] + d * UX - s * UZ, z: KEMER_A[1] + d * UZ + s * UX });
/** Kesit: üst, alt yükseklik ve yarı genişlik. Açıklık t 0.21–0.77 arasında; altta gövde deniz tabanına iner. */
export function kemerKesit(d: number): { ust: number; alt: number; w: number } {
  const t = Math.max(0, Math.min(1, d / KEMER_L)), bend = Math.sin(Math.PI * t), dis = Math.max(0, -d, d - KEMER_L);
  const uc = Math.max(0, 1 - Math.min(d - KEMER_D0, KEMER_D1 - d) / 10); // 1 = tam uç
  const ust = 14.15 + 9 * bend ** 1.5 - dis * 0.22 - uc ** 3 * 2;
  const o = t < 0.21 || t > 0.77 ? 0 : Math.sin((Math.PI * (t - 0.21)) / 0.56) ** 0.45;
  return { ust, alt: -4.5 + o * (ust - 6.5 + 4.5), w: (5.2 + 3 * (1 - bend) ** 2) * Math.sqrt(Math.max(0.02, 1 - uc * uc)) };
}
/** Su çizgisinde kemer ayağına giriş derinliği (m; 0 = açık). Tekne tavanı 3.5 m'den alçak yere giremez. */
export function kemerEngel(x: number, z: number): number {
  const { d, s } = kemerYerel(x, z); if (d < KEMER_D0 || d > KEMER_D1) return 0;
  const k = kemerKesit(d); if (k.alt > 3) return 0;
  return Math.max(0, k.w + 1.6 - Math.abs(s));
}
/** Kemer gövdesinin kapladığı zemin (ağaç, çimen, kaya konmaz; sırtına ayrıca dikilir). Uçlar kara katıyla aynı hizada olduğu için hariç. */
export function kemerAlti(x: number, z: number): boolean {
  const { d, s } = kemerYerel(x, z); return d > 2 && d < KEMER_L - 2 && Math.abs(s) < kemerKesit(d).w + 2.5;
}
