// Erişim testi: doğuş noktasından oyuncunun yürüme kuralıyla (eğim <= 0.85, iskele serbest) her bina, kulübe, iskele ve iş yerine ulaşılabiliyor mu.
// Çalıştır: npx tsx tools/erisim-testi.ts
import * as L from '../src/three/layout';
const S = 0.5, N = 640, O = -160, idx = (i: number, j: number) => j * N + i, P = (i: number) => O + i * S;
const ok = (x: number, z: number, fx: number, fz: number) => L.pierAt(x, z) || (L.isLand(x, z) && !(Math.abs(L.groundH(x, z) - L.groundH(fx, fz)) / Math.hypot(x - fx, z - fz) > 0.85 && !L.pierAt(fx, fz, 1.5)));
const seen = new Uint8Array(N * N), q: number[] = [];
const si = Math.round((L.SPOT.spawn.x - O) / S), sj = Math.round((L.SPOT.spawn.z - O) / S); seen[idx(si, sj)] = 1; q.push(idx(si, sj));
while (q.length) { const k = q.pop()!, i = k % N, j = (k / N) | 0;
  for (const [di, dj] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= N || b >= N || seen[idx(a, b)]) continue;
    if (ok(P(a), P(b), P(i), P(j))) { seen[idx(a, b)] = 1; q.push(idx(a, b)); } } }
const reach = (x: number, z: number, r0: number, r1: number) => { for (let r = r0; r <= r1; r += 0.25) for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2, i = Math.round((x + Math.cos(a) * r - O) / S), j = Math.round((z + Math.sin(a) * r - O) / S); if (seen[idx(i, j)]) return true; } return false; };
let bad = 0, n = 0; const chk = (ad: string, v: boolean) => { n++; if (!v) { bad++; console.log('  ULAŞILAMIYOR', ad); } };
for (const [k, s] of Object.entries(L.SLOTS)) chk('bina ' + k, reach(s.x, s.z, s.r + 0.3, s.r + 3));
L.KULUBE_SLOTS.forEach((s, k) => chk('kulube' + k, reach(s.x, s.z + L.HUT.hz, 0.3, 2.5)));
L.PIERS.forEach((p) => chk('iskele ' + p.name, reach(p.x, p.z, 0, 2)));
for (const [k, s] of Object.entries(L.SPOT)) if (k !== 'boat') chk('yer ' + k, reach((s as any).x, (s as any).z, 0, ((s as any).r ?? 0) + 2.5));
let tot = 0; for (let k = 0; k < N * N; k++) tot += seen[k];
console.log(`erişim: ${n - bad}/${n} hedefe yürünerek ulaşılıyor, erişilen alan ${(tot * S * S / 1000).toFixed(1)} bin m²`);
if (bad) process.exit(1);
