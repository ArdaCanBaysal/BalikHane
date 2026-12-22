// Tekne çarpışması: her iskelede her tekne sığar ve denize açılabilir; rastgele sürüşlerde gövde karaya, iskeleye, kayaya, kemere girmez; kemerin altından geçilir. npx tsx tools/test-tekne-carpisma.ts
import { DOCKS, groundH, LAKE, pierAt, ravineD, WATER_Y } from '../src/three/layout';
import { govde, tekneAdim, tekneEngel } from '../src/three/tekneFizik';
let hata = 0; const bak = (ok: boolean, ad: string) => { if (!ok) { hata++; console.log('HATA', ad); } };
let q = 1; const rnd = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
const DT = 1 / 30;
for (let hull = 1; hull <= 4; hull++) {
  DOCKS.forEach((d, i) => {
    bak(tekneEngel(d.boat.x, d.boat.z, d.yaw, hull) === 0, `iskele ${i} tekne ${hull}: bağlıyken engele değiyor (${tekneEngel(d.boat.x, d.boat.z, d.yaw, hull).toFixed(2)})`);
    let enUzak = 0; // ileri / geri / dönüş denemelerinden biri açığa çıkarmalı
    for (let n = 0; n < 16; n++) {
      const p = { x: d.boat.x, z: d.boat.z, yaw: d.yaw, speed: 0 }; let don = 0, gaz = 1;
      for (let t = 0; t < 40; t += DT) {
        if (rnd() < 0.02) don = Math.floor(rnd() * 3) - 1; if (rnd() < 0.008) gaz = rnd() < 0.2 ? -1 : 1;
        p.speed += (gaz * 9 - p.speed) * (1 - Math.exp(-0.9 * DT));
        tekneAdim(p, -don * DT * 0.9 * Math.min(1, Math.max(0.25, Math.abs(p.speed) / 3)), DT, hull);
        const e = tekneEngel(p.x, p.z, p.yaw, hull);
        if (e > 0) { bak(false, `iskele ${i} tekne ${hull}: gövde engelde ${e.toFixed(2)} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`); break; }
        const [L, W] = govde(hull); // bağımsız ölçü: gövdenin sık örnekleri su üstü karaya ve güverteye girmemeli
        for (let u = -0.8; u <= 0.8; u += 0.2) for (const v of [-0.8, 0, 0.8]) { const x = p.x + Math.sin(p.yaw) * L * u + Math.cos(p.yaw) * W * v, z = p.z + Math.cos(p.yaw) * L * u - Math.sin(p.yaw) * W * v; if (groundH(x, z) > WATER_Y + 0.15 || pierAt(x, z)) bak(false, `gövde içeride ${x.toFixed(1)},${z.toFixed(1)} tekne ${hull}`); }
        if (Math.hypot(p.x - LAKE.x, p.z - LAKE.z) < 60 && ravineD(p.x, p.z) < 1.5) bak(false, 'yarığa girdi');
        enUzak = Math.max(enUzak, Math.hypot(p.x - d.boat.x, p.z - d.boat.z));
        if (hata > 12) process.exit(1);
      }
    }
    bak(enUzak > 60, `iskele ${i} tekne ${hull}: açığa çıkılamıyor (${enUzak.toFixed(0)} m)`);
  });
  // koydan çıkıp kemerin altından düz geçiş
  const p = { x: 14, z: -133, yaw: Math.PI, speed: 9 }; for (let t = 0; t < 8; t += DT) tekneAdim(p, 0, DT, hull);
  bak(p.z < -195, `kemerin altından geçemedi: tekne ${hull} (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`);
}
console.log(hata ? `${hata} hata` : 'tekne çarpışması tamam'); process.exit(hata ? 1 : 0);
