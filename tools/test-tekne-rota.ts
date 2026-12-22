// Fırtına otomatik pilotu: açık denizdeki her noktadan teknenin karaya çarpmadan iskeleye ulaştığını doğrular. Çalıştır: npx tsx tools/test-tekne-rota.ts
import { DOCKS, LAKE, groundH, pierAt, seaRockAt } from '../src/three/layout';
import { autoSpeed, routeTarget, steerYaw, Tornistan } from '../src/three/boatRoute';
import { tekneAdim, tekneEngel } from '../src/three/tekneFizik';
const HULL = 4; // en büyük tekne: en kötü durum

const blocked = (x: number, z: number) => groundH(x, z) > -1.5 || !!pierAt(x, z, 1.6) || seaRockAt(x, z) || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 3; // World.ts ile aynı engeller
let fail = 0, n = 0, maxT = 0;
const bad: string[] = [];
for (let a = 0; a < 360; a += 6) for (const d of [100, 110, 125, 150, 190, 250, 320]) {
  let x = Math.sin((a * Math.PI) / 180) * d, z = Math.cos((a * Math.PI) / 180) * d, yaw = Math.random() * 6.28, arrived = false, t = 0;
  // tekne engele değerek başlayamaz (oyunda çarpışma geri iter): 4 m içinde engel olan başlangıçlar sayılmaz
  if ([0, 1, 2, 3, 4, 5, 6, 7].some((k) => blocked(x + Math.sin(k * 0.785) * 4, z + Math.cos(k * 0.785) * 4)) || blocked(x, z)) continue;
  if (tekneEngel(x, z, yaw, HULL) > 0) continue;
  n++;
  const geri = new Tornistan();
  for (; t < 600; t += 0.05) {
    const w = routeTarget(x, z);
    const dYaw = steerYaw(yaw, x, z, w.x, w.z, 0.05) - yaw;
    const p = { x, z, yaw, speed: geri.adim(x, z, 0.05) ? -3 : 9 * 0.6 * autoSpeed(yaw + dYaw, x, z, w.x, w.z) }; // yavaş ve motor seviyesiz: en kötü durum; dönüşte oyundaki gibi yavaşlar
    tekneAdim(p, dYaw, 0.05, HULL); x = p.x; z = p.z; yaw = p.yaw;
    const near = Math.min(...DOCKS.map((d) => Math.hypot(x - d.boat.x, z - d.boat.z)));
    if (near < 6) { arrived = true; break; }
  }
  maxT = Math.max(maxT, t);
  if (!arrived) { fail++; if (bad.length < 6) bad.push(`${a}°/${d} varamadı (${x.toFixed(0)},${z.toFixed(0)})`); }
}
console.log(`${n} başlangıç noktası, ${fail} başarısız, en uzun yolculuk ${maxT.toFixed(0)} sn`);
if (fail) { console.log(bad.join('\n')); process.exit(1); } else console.log('tüm başlangıçlardan iskeleye varıldı');
