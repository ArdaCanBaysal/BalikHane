// Doğal kaya kemeri ve deniz sütunları: tek parça, su geçirmez govdeler. Adanın zemin malzemesini kullanır (aynı çimen ve kaya dokusu,
// aynı renk hesabı, mevsim tonu dahil), bu yüzden çevresindeki yarlarla aynı görünür. Ayrı kaya parçası eklenmez: boşlukta duran taş olamaz.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash, noise } from './gurultu';
import { KEMER_A, KEMER_B, KEMER_D0, KEMER_D1, kemerDunya, kemerKesit } from './kemerSekil';
import { PALETTE } from './palette';

const ss = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Yatay kaya katmanı: katman başına ayrı çıkıntı, araları yumuşak (-0.5..0.5). */
const katman = (y: number, a: number) => { const q = (y + noise(a * 0.12, 3) * 1.6) / 1.7, i = Math.floor(q), f = ss(q - i, 0.72, 1); return hash(i, 5) * (1 - f) + hash(i + 1, 5) * f - 0.5; };
/** Dik kaya yüzünün girinti çıkıntısı (m): katmanlar + iri ve ince kabartı. a: yüz boyunca, y: yükseklik. */
const kabarti = (a: number, y: number) => katman(y, a) * 1.3 + (noise(a * 0.13 + 7, y * 0.16) - 0.5) * 3.4 + (noise(a * 0.5, y * 0.55 + 9) - 0.5) * 0.8;

/** Zemin malzemesinin beklediği öznitelikler (color, road, rock): makeTerrain'deki çimen/kaya renk hesabının aynısı. */
function zeminRengi(g: THREE.BufferGeometry, cimenAlt: (x: number) => number) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, N = p.count, col = new Float32Array(N * 3), road = new Float32Array(N * 3), rock = new Float32Array(N * 2);
  const gA = new THREE.Color(PALETTE.terrain.grassA), gB = new THREE.Color(PALETTE.terrain.grassB), gC = new THREE.Color(PALETTE.terrain.grassC), rA = new THREE.Color(PALETTE.stone.rockMid), rB = new THREE.Color(0x8a7360), wet = new THREE.Color(PALETTE.terrain.wetSand), c = new THREE.Color(), r = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rk = y > cimenAlt(x) ? 1 - ss(n.getY(i), 0.66, 0.84) : 1;
    c.copy(gA).lerp(gB, noise(x * 0.16, z * 0.16)).lerp(gC, noise(x * 0.9 + 9, z * 0.9) * 0.35);
    r.copy(rA).lerp(rB, noise(x * 0.25 + 4, z * 0.25) * 0.8).multiplyScalar(0.8 + hash(Math.floor((x * 0.6 + z * 0.8) / 3.2), Math.floor((y + noise(x * 0.3, z * 0.3) * 0.8) / 1.1)) * 0.35);
    c.lerp(r, rk).lerp(wet, ss(-y, 0.1, 0.9) * 0.5);
    col.set([c.r, c.g, c.b], i * 3); road[i * 3 + 2] = 1 - rk; rock[i * 2] = rk;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('road', new THREE.BufferAttribute(road, 3)); g.setAttribute('rock', new THREE.BufferAttribute(rock, 2));
  return g;
}

let govde: THREE.BufferGeometry | null = null;
/** Kemer govdesi, yerel eksende (x = d eksen boyunca, z = s yanal). Bir kez üretilir. */
export function kemerGeo(): THREE.BufferGeometry {
  if (govde) return govde;
  const N = 190, K = 46, P: number[] = [], I: number[] = [];
  for (let i = 0; i <= N; i++) {
    const d = KEMER_D0 + ((KEMER_D1 - KEMER_D0) * i) / N, { ust, alt, w } = kemerKesit(d), orta = (ust + alt) / 2, hh = (ust - alt) / 2;
    for (let k = 0; k < K; k++) {
      const a = (k / K) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), y0 = orta + Math.sign(s) * Math.abs(s) ** 0.62 * hh, yan = Math.abs(c) ** 0.5;
      const etek = Math.max(0, ust - 3 - y0) * (alt < 0 ? 0.09 : 0.02); // ayaklar aşağı doğru genişler
      const b = kabarti(d + (c > 0 ? 0 : 211), y0) * ss(yan, 0.45, 0.85), l = w * yan + etek + b;
      const y = y0 + (s > 0.5 ? (noise(d * 0.17, l * Math.sign(c) * 0.2 + 5) - 0.5) * 0.9 : s < -0.5 ? (noise(d * 0.22, c * 2.5 + 31) - 0.5) * 1.8 + (noise(d * 0.6, c * 6 + 3) - 0.5) * 0.7 : 0);
      P.push(d, y, Math.sign(c) * Math.max(0.05, l));
    }
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + ((k + 1) % K); I.push(a, b, b + K, a, b + K, a + K); }
  for (const [i, ters] of [[0, true], [N, false]] as [number, boolean][]) { // uç kapakları (karanın içinde kalır)
    const m = P.length / 3; let sy = 0; for (let k = 0; k < K; k++) sy += P[(i * K + k) * 3 + 1];
    P.push(P[i * K * 3], sy / K, 0);
    for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + ((k + 1) % K); if (ters) I.push(m, b, a); else I.push(m, a, b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  // sarım yönü: üst yüzün normali yukarı bakmalı
  g.computeVertexNormals(); if (g.attributes.normal.getY(Math.floor(N / 2) * K + Math.floor(K / 4)) < 0) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
  g.setIndex(I);
  return (govde = zeminRengi(g, (d) => kemerKesit(d).ust - 1.6));
}
/** Yerel govdeyi kemerin yerine koyan döndürme. */
const kemerAci = Math.atan2(-(KEMER_B[1] - KEMER_A[1]), KEMER_B[0] - KEMER_A[0]);

/** Denizden yükselen kaya sütunu: deniz tabanından başlar, su çizgisindeki yarıçapı r. */
function sutunGeo(x: number, z: number, r: number, h: number): THREE.BufferGeometry {
  const K = 26, M = Math.max(10, Math.round((h + 4) / 0.75)), P: number[] = [], I: number[] = [], egX = (hash(x, 1) - 0.5) * 0.16, egZ = (hash(z, 2) - 0.5) * 0.16, sap = hash(x, z) * 90;
  for (let j = 0; j <= M; j++) {
    const y = -4 + ((h + 4) * j) / M, u = Math.max(0, y / h), R = r * (y < 0 ? 1 - y * 0.12 : (1 - 0.72 * u ** 1.25) * (j === M ? 0.45 : 1)); // taban geniş, doruk küt
    for (let k = 0; k < K; k++) {
      const a = (k / K) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = R * (1 + (noise(c * 1.6 + sap, s * 1.6 + y * 0.07) - 0.5) * 0.75) + (katman(y, sap) * 0.6 + (noise(c * 4 + sap, s * 4 + y * 0.5) - 0.5) * 0.7) * Math.min(1, R / 1.5);
      P.push(x + egX * Math.max(0, y) + c * Math.max(0.15, q), y + (j === M ? (noise(c * 3 + sap, s * 3) - 0.5) * 0.7 : 0), z + egZ * Math.max(0, y) + s * Math.max(0.15, q));
    }
  }
  for (let j = 0; j < M; j++) for (let k = 0; k < K; k++) { const a = j * K + k, b = j * K + ((k + 1) % K); I.push(a, b + K, b, a, a + K, b + K); }
  const m = P.length / 3; P.push(x + egX * h, h + 0.35, z + egZ * h); for (let k = 0; k < K; k++) I.push(m, M * K + ((k + 1) % K), M * K + k);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  return zeminRengi(g, () => 1e9);
}

/** Kemer + deniz sütunları; mat: makeTerrain'in zemin malzemesi. sutun: [x, z, yarıçap, yükseklik]. */
export function makeKemer(mat: THREE.Material, sutun: [number, number, number, number][]): THREE.Group {
  const g = new THREE.Group(), k = new THREE.Mesh(kemerGeo(), mat), s = sutun.length ? new THREE.Mesh(mergeGeometries(sutun.map((q) => sutunGeo(...q)))!, mat) : null;
  k.position.set(KEMER_A[0], 0, KEMER_A[1]); k.rotation.y = kemerAci; k.name = 'kemer';
  for (const m of [k, s]) if (m) { m.castShadow = m.receiveShadow = true; g.add(m); m.updateMatrix(); m.matrixAutoUpdate = false; }
  return g;
}

/** Sırttaki çimenli yüzeye m² başına perM2 nokta (dünya x, y, z): çimen yaprakları ve ağaçlar buraya. */
export function kemerSirt(perM2: number, tohum = 1): [number, number, number][] {
  const g = kemerGeo(), p = g.attributes.position, rd = g.attributes.road, I = g.index!, out: [number, number, number][] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3(); let q = tohum * 1000;
  const rnd = () => hash(q++ * 0.731, tohum);
  for (let t = 0; t < I.count; t += 3) {
    const i = I.getX(t), j = I.getX(t + 1), k = I.getX(t + 2); if (Math.min(rd.getZ(i), rd.getZ(j), rd.getZ(k)) < 0.6) continue;
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, j); c.fromBufferAttribute(p, k);
    const alan = n.subVectors(b, a).cross(e.subVectors(c, a)).length() / 2;
    for (let m = alan * perM2; m > 0; m--) {
      if (m < 1 && rnd() > m) break;
      let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const w = kemerDunya(a.x + (b.x - a.x) * u + (c.x - a.x) * v, a.z + (b.z - a.z) * u + (c.z - a.z) * v);
      out.push([w.x, a.y + (b.y - a.y) * u + (c.y - a.y) * v - 0.03, w.z]);
    }
  }
  return out;
}
