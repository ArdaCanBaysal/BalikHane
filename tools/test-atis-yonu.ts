// Her iskele ucunda 72 farklı yaw için atış yönünün suya baktığını doğrular. Çalıştır: npx tsx tools/test-atis-yonu.ts
import { PIERS, isLand } from '../src/three/layout';
import { CAST_SAMPLES, shoreCastDir } from '../src/three/castDir';

let fail = 0, n = 0;
for (const p of PIERS) {
  // oyuncu iskelenin yarısından ötesinde durur (canFishHere): t = 0.5..1.0 uzunluk
  for (const frac of [0.55, 0.8, 1]) {
    const x = p.x + p.dx * p.len * frac, z = p.z + p.dz * p.len * frac;
    let fb = 0, cor = 0;
    for (let i = 0; i < 72; i++) {
      const yaw = (i / 72) * Math.PI * 2 - Math.PI;
      const d = shoreCastDir(x, z, yaw, p.dx, p.dz);
      n++; if (d.fallback) fb++; if (d.corrected) cor++;
      const land = CAST_SAMPLES.some((s) => isLand(x + d.dx * s, z + d.dz * s));
      if (land && !d.fallback) { fail++; console.log(`HATA ${p.name} yaw ${yaw.toFixed(2)}: kara`); }
      if (Math.abs(Math.hypot(d.dx, d.dz) - 1) > 1e-6) { fail++; console.log('HATA birim değil'); }
    }
    console.log(`${p.name.padEnd(12)} t=${frac}: düzeltilen ${cor}/72, iskele yönüne düşen ${fb}`);
    // iskele yönüne bakan oyuncu düzeltilmemeli
    const straight = shoreCastDir(x, z, Math.atan2(p.dx, p.dz), p.dx, p.dz);
    if (straight.corrected) { fail++; console.log(`HATA ${p.name}: iskele yönü düzeltildi`); }
  }
}
console.log(fail ? `${fail} HATA / ${n}` : `TAMAM (${n} deneme)`);
process.exit(fail ? 1 : 0);
