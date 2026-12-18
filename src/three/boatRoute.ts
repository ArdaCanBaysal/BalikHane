// Fırtınada teknenin otomatik pilot rotası: açık denizden iskeleye, adanın etrafından dolaşarak.
// Saf matematik (Three'ye bağlı değil) ki tools/test-tekne-rota.ts ile sınanabilsin.
import { PIERS, SPOT, pierEnd } from './layout';

const DOCK_END = pierEnd(PIERS[0]); // ana iskele ucu
export const ROUTE_RING = Math.ceil(DOCK_END.z + 16); // adanın çevresindeki güvenli su halkası yarıçapı (iskele ucunun dışında)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Teknenin şu an gitmesi gereken hedef nokta. Halkaya çıkar → halka üzerinde iskele açısına döner → iskeleye girer. */
export function routeTarget(x: number, z: number): { x: number; z: number; docking: boolean } {
  const dock = SPOT.boat;
  const dDock = Math.hypot(x - dock.x, z - dock.z);
  const d = Math.hypot(x, z);
  const thD = Math.atan2(dock.x, dock.z), th = Math.atan2(x, z);
  const dth = wrap(thD - th);
  // iskelenin batı yanında: iskele ucunu güneyden dolan (güvertenin içinden geçme)
  if (x < -1 && z > PIERS[0].z + 2 && z < DOCK_END.z + 4 && dDock < 40) return { x: -5, z: DOCK_END.z + 4, docking: false };
  // iskeleye yakın ve açık suda: doğrudan gir
  if (dDock < 32 || (Math.abs(dth) < 0.1 && d >= ROUTE_RING - 6)) {
    // iskele ucunun güneyinden gelen tekne önce doğudaki yaklaşma noktasına girer
    if (z > DOCK_END.z + 0.5 && x < 7) return { x: 10, z: DOCK_END.z + 8.5, docking: false };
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
