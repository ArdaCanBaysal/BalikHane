// İniş: her yanaşma yerinde tekne sığar, kaptan YANASMA_R içinden süzülürken de inebilir; ada iskelelerinde güverte kıyıya gömülmez ve
// tezgâhlara yürünür. npx tsx tools/test-inme.ts
import { boardBoat, freshBoatSession, leaveBoat, steerBoat } from '../server/boat';
import { ADALAR, ADA_PIERS, tezgahYaw } from '../src/three/adalar';
import { DOCKS, YANASMA_R, groundH, isLand, pierAt, pierDeckAt } from '../src/three/layout';
import { suEngel, tekneEngel } from '../src/three/tekneFizik';
let hata = 0; const bak = (ok: unknown, ad: string) => { if (!ok) { hata++; console.log('HATA', ad); } };
DOCKS.forEach((d, i) => {
  for (let h = 1; h <= 4; h++) bak(tekneEngel(d.boat.x, d.boat.z, d.yaw, h) === 0, `yanaşma ${i}: kademe ${h} tekne sığmıyor`);
  bak(pierAt(d.land.x, d.land.z), `yanaşma ${i}: iniş noktası güvertede değil`);
  let n = 0;
  for (let a = 0; a < 24; a++) for (const r of [5, 10, 15]) {
    const x = d.boat.x + Math.cos(a / 24 * 6.283) * r, z = d.boat.z + Math.sin(a / 24 * 6.283) * r; if (suEngel(x, z) > 0) continue;
    const b = freshBoatSession(0); b.position = { ...d.boat }; boardBoat(b, 1, 4, true); boardBoat(b, 2, 4, true);
    bak(Array.isArray(steerBoat(b, 1, x, z, 10, 60_000)) && b.moving, `yanaşma ${i}: sürülemedi`);
    bak(leaveBoat(b, 2) === 'hareket-ediyor', `yanaşma ${i}: yolcu hareketli tekneden indi`);
    bak(leaveBoat(b, 1) === null && b.docked && !b.moving && b.position.x === d.boat.x && b.captain === 2, `yanaşma ${i}: ${r} m'den inilemedi`); n++;
  }
  console.log(`yanaşma ${i}: ${n} açık su noktasından inildi`);
  const b = freshBoatSession(0); b.position = { ...d.boat }; boardBoat(b, 1, 4, true); steerBoat(b, 1, d.boat.x + YANASMA_R + 3, d.boat.z, 10, 60_000);
  bak(leaveBoat(b, 1) !== null, `yanaşma ${i}: uzaktan inildi`);
});
for (const p of ADA_PIERS) for (let t = 0; t <= p.len; t += 0.5) for (const s of [-1, 0, 1]) { const x = p.x + p.dx * t - p.dz * s, z = p.z + p.dz * t + p.dx * s, g = groundH(x, z), d = pierDeckAt(x, z); if (d !== null) bak(g < d + 0.02, `${p.name}: güverte gömülü t=${t} zemin ${g.toFixed(2)}`); }
// yapılar düz zeminde: tezgâh ve kulübe tabanının her noktası tezgâh yüksekliğinde
for (const a of ADALAR) { const X = a.x + a.tezgah[0], Z = a.z + a.tezgah[1], c = Math.cos(tezgahYaw(a)), s = Math.sin(tezgahYaw(a)), y = groundH(X, Z); let en = 0;
  for (let lx = -2.1; lx <= 2.11; lx += 0.7) for (let lz = -5.1; lz <= 0.6; lz += 0.6) en = Math.max(en, Math.abs(groundH(X + lx * c + lz * s, Z - lx * s + lz * c) - y));
  bak(en < 0.1, `${a.name}: satıcı binasının altı ${en.toFixed(2)} m oynuyor`); }
// yürüme: playerCamera.walkable kuralı, 0.5 m adım
const gecer = (x: number, z: number, fx: number, fz: number) => !!pierAt(x, z) || (isLand(x, z) && !(Math.abs(groundH(x, z) - groundH(fx, fz)) / Math.hypot(x - fx, z - fz) > 0.85 && !pierAt(fx, fz, 1.5)));
ADALAR.forEach((a, i) => {
  const L = DOCKS[2 + i].land, gor = new Set<string>(), q: [number, number][] = [[L.x, L.z]]; let en = [99, 99];
  while (q.length) { const [x, z] = q.pop()!; en = [Math.min(en[0], Math.hypot(x - a.x - a.tezgah[0], z - a.z - a.tezgah[1])), Math.min(en[1], Math.hypot(x - a.x - a.soyma[0], z - a.z - a.soyma[1]))];
    for (const [dx, dz] of [[.5, 0], [-.5, 0], [0, .5], [0, -.5]]) { const nx = x + dx, nz = z + dz, k = nx.toFixed(1) + ',' + nz.toFixed(1); if (gor.has(k) || Math.hypot(nx - L.x, nz - L.z) > 70 || !gecer(nx, nz, x, z)) continue; gor.add(k); q.push([nx, nz]); } }
  bak(en[0] < 1.2 && en[1] < 1.2, `${a.name}: tezgâha yürünemiyor (${en.map((v) => v.toFixed(1))})`);
});
console.log(hata ? `${hata} hata` : 'iniş tamam'); process.exit(hata ? 1 : 0);
