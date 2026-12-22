// Tekne çarpışması: gövdenin tamamı (pruva, kıç, küpeşteler) karaya, iskeleye, kayaya ve kemer ayağına karşı sınanır. Tek kişilik oyun, çevrimiçi
// kaptan, otomatik dönüş ve test aynı işlevi kullanır. Kıyıya değen tekne sekmez; kıyı boyunca kayar ya da durur.
import { coveD, groundH, kayaEngel, LAKE, ravineD, TUM_ISKELE } from './layout';

/** Gövde yarı boyu ve yarı eni (m; ölçek 1.25 dahil), tekne kademesine göre. */
const GOVDE: [number, number][] = [[2.4, 1.2], [2.4, 1.2], [3.05, 1.45], [4.0, 1.75], [5.35, 1.95]];
export const govde = (hull: number) => GOVDE[Math.max(0, Math.min(GOVDE.length - 1, hull))];
/** Sonradan yerleşen kayalar ve buz dağları [x, z, yarıçap] (adaGorunum ekler). */
export const EK_KAYA: [number, number, number][] = [];

/** Noktanın engele giriş derinliği (m; 0 = açık su). */
export function suEngel(x: number, z: number): number {
  let e = Math.max(0, groundH(x, z) + 1.15) * 1.5;
  e = Math.max(e, kayaEngel(x, z), LAKE.r + 3 - Math.hypot(x - LAKE.x, z - LAKE.z));
  if (coveD(x, z) > 0.5) e = Math.max(e, 2.5 - ravineD(x, z)); // şelale yarığı dar: tekne giremez
  for (const p of TUM_ISKELE) {
    const rx = x - p.x, rz = z - p.z, t = rx * p.dx + rz * p.dz, s = Math.abs(rx * -p.dz + rz * p.dx);
    e = Math.max(e, Math.min(p.halfW + 0.4 - s, p.len + 0.4 - t, t + 3));
  }
  for (const [kx, kz, r] of EK_KAYA) e = Math.max(e, r - Math.hypot(x - kx, z - kz));
  return e;
}
/** Gövde çevresi örnek noktaları [boy, en] (m), ~0.5 m arayla: girintili yarın çıkıntısı iki nokta arasından içeri giremesin. */
const CEVRE = GOVDE.map(([L, W]) => {
  const o: [number, number][] = [[L, 0], [-L, 0], [-L, W * 0.6], [-L, -W * 0.6]], n = Math.ceil((L * 1.9) / 0.5);
  for (let i = 0; i <= n; i++) { const u = -0.98 + (1.93 * i) / n, w = (W + 0.2) * (u > 0.35 ? Math.sqrt(Math.max(0, 1 - ((u - 0.35) / 0.68) ** 2)) : 1); o.push([u * L, w], [u * L, -w]); }
  return o;
});
/** Gövdenin toplam giriş derinliği: 0 = tekne buraya sığar. Pruva +z yönünde (sin yaw, cos yaw). */
export function tekneEngel(x: number, z: number, yaw: number, hull: number): number {
  const s = Math.sin(yaw), c = Math.cos(yaw); let e = suEngel(x, z) * 2;
  for (const [u, v] of CEVRE[Math.max(0, Math.min(GOVDE.length - 1, hull))]) e += suEngel(x + s * u + c * v, z + c * u - s * v);
  return e;
}

export interface TekneDurum { x: number; z: number; yaw: number; speed: number }
const KAYMA = [0, 0.35, -0.35, 0.75, -0.75, 1.15, -1.15];
/** Bir adım: dönüş ve ilerleme. Çarpan hareket yapılmaz; tekne en az sapan açık yöne kayar. Engele gömülü başladıysa yalnız dışarı çıkan hareket geçer.
 *  kapali: ek yasak (ör. kilitli ada suları). */
export function tekneAdim(p: TekneDurum, dYaw: number, dt: number, hull: number, kapali?: (x: number, z: number) => boolean): void {
  let e = tekneEngel(p.x, p.z, p.yaw, hull);
  const gecer = (x: number, z: number, yaw: number) => { const n = tekneEngel(x, z, yaw, hull); if (n > 0 && n >= e - 1e-4) return false; e = n; return true; };
  if (dYaw) {
    const y = p.yaw + dYaw;
    if (gecer(p.x, p.z, y)) p.yaw = y;
    else for (const k of [1, -1]) { // dönerken gövde iskeleye değiyorsa yana açılır
      const x = p.x + Math.cos(p.yaw) * k * 1.6 * dt, z = p.z - Math.sin(p.yaw) * k * 1.6 * dt;
      if (gecer(x, z, y)) { p.x = x; p.z = z; p.yaw = y; break; }
    }
  }
  const d = p.speed * dt; if (Math.abs(d) < 1e-6) return;
  for (const a of KAYMA) {
    const k = Math.cos(a), x = p.x + Math.sin(p.yaw + a) * d * k, z = p.z + Math.cos(p.yaw + a) * d * k;
    if (kapali?.(x, z)) { p.speed *= Math.exp(-6 * dt); return; }
    if (!gecer(x, z, p.yaw)) continue;
    p.x = x; p.z = z; if (a) p.speed *= Math.exp(-(1 - k) * 5 * dt); // sürtünerek yavaşlar
    return;
  }
  p.speed *= Math.exp(-8 * dt);
}
