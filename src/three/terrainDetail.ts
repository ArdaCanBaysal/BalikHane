// Arazi ayrıntıları: istinat duvarları, rampa merdivenleri, falez/koy kayaları ve deniz kayalıkları (hepsi sabit, tek malzeme).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { groundH, hash, islandR, cliffW, pathMask, pierAt, railDist, rampSegs, STAIR_GRADE, type Ramp } from './layout';
import { makeLeafy, makePine, makeRock, rng, seatRock } from './models';
import { kemerSirt } from './kemer';
import { kokle } from './kokle';
import { kemerYerel, KEMER_D0, KEMER_D1 } from './kemerSekil';
import { PALETTE, ROUGHNESS, vertexStd } from './palette';

const mat = vertexStd({ roughness: ROUGHNESS.matte, flatShading: true });
// taş dokusu: köşe rengi korunur, üç düzlemli izdüşümle arnavut taşı ayrıntısı bindirilir (basamak, istinat duvarı)
{
  const u = { tStone: { value: null as THREE.Texture | null }, uOn: { value: 0 } };
  new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'models/mod/doku_arnavut.jpg', (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; u.tStone.value = t; u.uOn.value = 1; }, undefined, () => {});
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTW;\nvarying vec3 vTN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvTN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tStone;\nuniform float uOn;\nvarying vec3 vTW;\nvarying vec3 vTN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (uOn > 0.5) {
        vec3 bw = pow(abs(vTN), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
        vec3 t = texture2D(tStone, vTW.zy / 1.6).rgb * bw.x + texture2D(tStone, vTW.xz / 1.6).rgb * bw.y + texture2D(tStone, vTW.xy / 1.6).rgb * bw.z;
        float l = dot(t, vec3(0.333));
        diffuseColor.rgb *= mix(1.0, l * 2.4, 0.75);
      }`);
  };
  mat.customProgramCacheKey = () => 'terrain-detail-stone';
}
const tone = (hex: number, k: number) => new THREE.Color(hex).multiplyScalar(k);

/** Kutuya köşe rengi verir (alt koyu, üst açık). */
function colored(g: THREE.BufferGeometry, lo: THREE.Color, hi: THREE.Color) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) { k.copy(p.getY(i) > 0 ? hi : lo); c.set([k.r, k.g, k.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

const ROPE = 0xb89a62;
/** Taş (ya da tahta) merdiven: basamak bloğu + yan taş yanaklar/kirişler + direk ve ip korkuluk. Yerel +z = a->b, sonra yaw. */
function buildStairs(r: Ramp): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const dx = r.bx - r.ax, dz = r.bz - r.az, L = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), dh = r.hb - r.ha;
  const n = Math.max(1, Math.round(Math.abs(dh) / 0.2)), run = L / n, w = r.w, down = dh < 0 ? 1 : -1; // down: inişin yönü yerel +z mi
  const hAt = (u: number) => r.ha + dh * u;
  const place = (g: THREE.BufferGeometry) => { g.rotateY(yaw).translate(r.ax, 0, r.az); out.push(g); };
  const box = (sx: number, sy: number, sz: number, x: number, y: number, z: number, c: number, k: number, pitch = 0) => {
    const g = colored(new THREE.BoxGeometry(sx, sy, sz), tone(c, k * 0.72), tone(c, k));
    if (pitch) g.rotateX(pitch);
    g.translate(x, y, z); place(g);
  };
  const stone = [PALETTE.stone.rockHigh, PALETTE.stone.mid, PALETTE.stone.base];
  for (let k = 0; k < n; k++) {
    const u = (k + 0.5) / n, top = hAt(u) + 0.02, zc = L * u, hh = 0.2 + 0.3, jit = hash(r.ax + k, r.az * 3 + 1);
    if (r.wood) {
      const tw = w - 0.3;
      for (let q = 0; q < 3; q++) box(tw, 0.06, run / 3 - 0.02, 0, top - 0.03, zc - run / 2 + run / 6 + (run / 3) * q, PALETTE.wood.plank, 0.9 + hash(k, q) * 0.2);
      box(tw, 0.2, 0.04, 0, top - 0.13, zc + down * (run / 2 - 0.02), PALETTE.wood.cedar, 0.95);
    } else {
      const g = new THREE.BoxGeometry(w - 0.3 + (jit - 0.5) * 0.1, hh, run + 0.04);
      const pa = g.attributes.position, nr = g.attributes.normal, chip = hash(k * 7 + r.ax, r.az) < 0.3;
      for (let i = 0; i < pa.count; i++) {
        if (pa.getY(i) <= 0) continue;
        const vx = pa.getX(i), vz = pa.getZ(i), nose = vz * down > 0;
        pa.setY(i, pa.getY(i) + (hash(Math.round(vx * 50) + k, Math.round(vz * 50)) - 0.5) * 0.03 - (nose ? 0.035 : 0) - (chip && nose && vx * (jit - 0.5) > 0 ? 0.07 : 0)); // yuvarlak burun, düzensiz üst, bazılarında kırık köşe
      }
      const c = stone[k % 3], kt = 0.88 + hash(k * 3 + 1, jit * 17) * 0.24, cl = new Float32Array(pa.count * 3), q = new THREE.Color();
      for (let i = 0; i < pa.count; i++) {
        q.copy(tone(c, nr.getY(i) > 0.5 ? kt * (1 + (hash(Math.round(pa.getX(i) * 9), k) - 0.5) * 0.1) : kt * 0.68)); // yan yüz (rizer) tread'den koyu
        if (chip && pa.getY(i) > 0 && pa.getZ(i) * down > 0) q.multiplyScalar(0.85);
        cl.set([q.r, q.g, q.b], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
      g.translate(0, top - hh / 2, zc); place(g);
    }
  }
  // yan yanaklar (taş) ya da kirişler (tahta): rampa boyunca eğik
  const len = Math.hypot(L, dh), pitch = -Math.atan2(dh, L), midY = hAt(0.5), ch = r.wood ? 0.3 : n >= 8 ? 0.7 : 0.45;
  for (const sd of [-1, 1]) {
    const x = sd * (w / 2 - 0.08), xc = sd * (w / 2);
    if (r.wood) { box(0.1, ch, len, x, midY - 0.18, L / 2, PALETTE.wood.cedar, 0.85, pitch); box(0.4, 0.7, len, xc + sd * 0.1, midY - 0.1, L / 2, stone[0], 0.85, pitch); }
    else box(0.4, ch, len, x, midY + 0.02, L / 2, stone[(sd + 3) % 3], 0.68, pitch);
    const nP = Math.max(2, Math.round(L / 1.8) + 1);
    for (let i = 0; i < nP; i++) {
      const u = i / (nP - 1), y = hAt(u);
      box(0.08, 1.0, 0.08, x, y + 0.42, L * u, PALETTE.wood.cedar, 0.85);
    }
    box(0.035, 0.035, len, x, midY + 0.88, L / 2, ROPE, 0.9, pitch);
  }
  return out;
}

export function makeTerrainDetail(): THREE.Group {
  const out = new THREE.Group();
  const rnd = rng(33);
  const geos: THREE.BufferGeometry[] = [];

  // --- rampa merdivenleri: yürüme yüzeyi düz rampa kalır; basamaklar rampanın ortasında oturur (ayak <= ~0.1 yüksekte/gömülü) ---
  for (const r of rampSegs()) if (r.grade >= STAIR_GRADE) geos.push(...buildStairs(r));
  if (geos.length) { const w = new THREE.Mesh(mergeGeometries(geos.map((g) => g.toNonIndexed()))!, mat); w.name = 'terrainDetail'; w.userData.dynamic = true; w.castShadow = true; w.receiveShadow = true; out.add(w); }

  // --- falez ve koy kayaları (gri/kahve), deniz kayalıkları ---
  const brown = [0x8a7866, 0x7d7266, 0x9a8f80];
  for (let i = 0, placed = 0; i < 4000 && placed < 90; i++) {
    const a = rnd() * Math.PI * 2, r = islandR(a) - 6 + rnd() * 9, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const cove = rnd() < 0.3, cx = 52 + rnd() * 18, cz = 50.7 + (rnd() < 0.5 ? -1 : 1) * (6 + rnd() * 2.5);
    const px = cove ? cx : x, pz = cove ? cz : z, h = groundH(px, pz);
    if ((!cove && cliffW(px, pz) < 0.5) || h < -1.2 || h > 16 || pierAt(px, pz, 3)) continue;
    const s = 0.5 + rnd() * 0.8;
    if (railDist(px, pz) < 1.6 + s * 1.4 || pathMask(px, pz) > 0) continue;
    // kaya düz yere otursun: tabanının altında yar kenarı varsa boşlukta kalır; kemerin ayağına da konmaz
    { const f = s * 1.3, hs = [groundH(px + f, pz), groundH(px - f, pz), groundH(px, pz + f), groundH(px, pz - f)]; if (Math.max(...hs, h) - Math.min(...hs, h) > s * 1.1) continue; }
    { const q = kemerYerel(px, pz); if (q.d > KEMER_D0 - 2 && q.d < KEMER_D1 + 2 && Math.abs(q.s) < 11) continue; }
    const k = makeRock(s, rnd, brown[placed % 3], PALETTE.stone.rockHigh);
    k.scale.set(s * (0.9 + rnd() * 0.5), s * (0.8 + rnd() * 0.9), s * (0.9 + rnd() * 0.5));
    seatRock(k, px, pz);
    out.add(k); placed++;
  }
  // kaya kemeri ve deniz sütunları kemer.ts'te (zemin malzemesiyle); burada yalnız kemerin sırtındaki ağaçlar
  const dikili: [number, number][] = [];
  const sirt = kemerSirt(14, 3), kare = new Map<string, [number, number, number][]>(), kk = (x: number, z: number) => Math.floor(x) + ',' + Math.floor(z);
  for (const q of sirt) { const k = kk(q[0], q[2]); const l = kare.get(k); if (l) l.push(q); else kare.set(k, [q]); }
  const sirtH = (x: number, z: number) => { let h = Infinity; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of kare.get(kk(x + i, z + j)) ?? []) if (Math.hypot(q[0] - x, q[2] - z) < 0.45) h = Math.min(h, q[1]); return h; }; // kemer sırtının yüzeyi; dışı: sonsuz (dikilmez)
  for (const [x, y, z] of kemerSirt(0.6, 7)) {
    if (dikili.length >= 46) break;
    if (rnd() < 0.55 || groundH(x, z) > y - 0.3 || dikili.some(([a, b]) => Math.hypot(a - x, b - z) < 3.4)) continue;
    const t = rnd() < 0.7 ? makePine(rnd) : makeLeafy(rnd);
    t.scale.setScalar(0.9 + rnd() * 0.7); t.position.set(x, y, z); t.rotation.y = rnd() * 6; if (!kokle(t, sirtH)) continue; out.add(t); dikili.push([x, z]);
  }
  return out;
}
