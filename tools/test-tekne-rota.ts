// Fırtına otomatik pilotu: açık denizdeki her noktadan teknenin karaya çarpmadan iskeleye ulaştığını doğrular. Çalıştır: npx tsx tools/test-tekne-rota.ts
import { LAKE, SPOT, groundH, pierAt } from '../src/three/layout';
import { routeTarget, steerYaw } from '../src/three/boatRoute';

const blocked = (x: number, z: number) => groundH(x, z) > -1.5 || !!pierAt(x, z, 1.6) || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 3;
let fail = 0, n = 0, maxT = 0;
const bad: string[] = [];
for (let a = 0; a < 360; a += 6) for (const d of [100, 110, 125, 150, 190, 250, 320]) {
  let x = Math.sin((a * Math.PI) / 180) * d, z = Math.cos((a * Math.PI) / 180) * d, yaw = Math.random() * 6.28, hit = false, arrived = false, t = 0;
  if (blocked(x, z)) continue;
  n++;
  for (; t < 600; t += 0.05) {
    const w = routeTarget(x, z);
    yaw = steerYaw(yaw, x, z, w.x, w.z, 0.05);
    const sp = 9 * 0.6; // yavaş ve motor seviyesiz: en kötü durum
    const nx = x + Math.sin(yaw) * sp * 0.05, nz = z + Math.cos(yaw) * sp * 0.05;
    if (blocked(nx, nz)) { if (Math.hypot(x - SPOT.boat.x, z - SPOT.boat.z) > 9) hit = true; break; }
    x = nx; z = nz;
    if (Math.hypot(x - SPOT.boat.x, z - SPOT.boat.z) < 6) { arrived = true; break; }
  }
  maxT = Math.max(maxT, t);
  if (hit || !arrived) { fail++; if (bad.length < 6) bad.push(`${a}°/${d} ${hit ? 'çarptı' : 'varamadı'} (${x.toFixed(0)},${z.toFixed(0)})`); }
}
console.log(`${n} başlangıç noktası, ${fail} başarısız, en uzun yolculuk ${maxT.toFixed(0)} sn`);
if (fail) { console.log(bad.join('\n')); process.exit(1); } else console.log('tüm başlangıçlardan iskeleye varıldı');
