// Fırtınada teknenin otomatik pilot rotası: açık denizden iskeleye, adanın etrafından dolaşarak.
// Saf matematik (Three'ye bağlı değil) ki tools/test-tekne-rota.ts ile sınanabilsin.
import { SPOT } from './layout';

export const ROUTE_RING = 102; // adanın çevresindeki güvenli su halkası yarıçapı
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Teknenin şu an gitmesi gereken hedef nokta. Halkaya çıkar → halka üzerinde iskele açısına döner → iskeleye girer. */
export function routeTarget(x: number, z: number): { x: number; z: number; docking: boolean } {
  const dock = SPOT.boat;
  const dDock = Math.hypot(x - dock.x, z - dock.z);
  const d = Math.hypot(x, z);
  const thD = Math.atan2(dock.x, dock.z), th = Math.atan2(x, z);
  const dth = wrap(thD - th);
  // iskeleye yakın ve açık suda: doğrudan gir
  if (dDock < 32 || (Math.abs(dth) < 0.1 && d >= ROUTE_RING - 6)) {
    // iskele ucu (x≤3, z≤83) batıda: güneyden gelen tekne önce doğudaki yaklaşma noktasına girer
    if (z > 82 && x < 7) return { x: 10, z: 90, docking: false };
    return { x: dock.x, z: dock.z, docking: true };
  }
  const R = Math.max(d, ROUTE_RING);
  const a = th + Math.sign(dth || 1) * Math.min(Math.abs(dth), 0.3);
  // halkanın dışına çıkmadan önce yarıçapı ROUTE_RING'e doğru yumuşakça getir (içerdeysek dışarı it)
  const r = d < ROUTE_RING ? Math.min(ROUTE_RING + 4, d + 14) : R;
  return { x: Math.sin(a) * r, z: Math.cos(a) * r, docking: false };
}

/** yaw'ı hedef yöne dt kadar çevirir (rad/sn sınırlı). Teknenin ileri yönü (sin yaw, cos yaw). */
export function steerYaw(yaw: number, x: number, z: number, tx: number, tz: number, dt: number, rate = 0.9) {
  const want = Math.atan2(tx - x, tz - z);
  const dy = wrap(want - yaw);
  return yaw + Math.max(-rate * dt, Math.min(rate * dt, dy));
}
