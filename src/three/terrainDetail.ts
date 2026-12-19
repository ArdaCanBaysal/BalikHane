// Arazi ayrıntıları: istinat duvarları, rampa merdivenleri, falez/koy kayaları ve deniz kayalıkları (hepsi sabit, tek malzeme).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { coveD, groundH, hash, islandR, cliffW, PIERS, pierAt, rampSegs, STAIR_GRADE, type Ramp, slopeAt, WATER_Y } from './layout';
import { makeRock, rng } from './models';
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
  const len = Math.hypot(L, dh), pitch = -Math.atan2(dh, L), midY = hAt(0.5), ch = r.wood ? 0.3 : 0.7;
  for (const sd of [-1, 1]) {
    const x = sd * (w / 2 - 0.08), xc = sd * (w / 2);
    if (r.wood) { box(0.1, ch, len, x, midY - 0.18, L / 2, PALETTE.wood.cedar, 0.85, pitch); box(0.4, 0.7, len, xc + sd * 0.1, midY - 0.1, L / 2, stone[0], 0.85, pitch); }
    else box(0.4, ch, len, x, midY + 0.02, L / 2, stone[(sd + 3) % 3], 0.68, pitch);
    const nP = r.wood || n >= 8 ? Math.max(2, Math.round(L / 1.8) + 1) : 0;
    for (let i = 0; i < nP; i++) {
      const u = i / (nP - 1), y = hAt(u);
      box(0.08, 1.0, 0.08, x, y + 0.42, L * u, PALETTE.wood.cedar, 0.85);
    }
    if (nP) box(0.035, 0.035, len, x, midY + 0.88, L / 2, ROPE, 0.9, pitch);
    if (!nP) { for (const u of [0, 1]) box(0.3, 0.3, 0.3, x, hAt(u) + 0.62, L * u, PALETTE.stone.mid, 1.0); }
  }
  return out;
}

export function makeTerrainDetail(): THREE.Group {
  const out = new THREE.Group();
  const rnd = rng(33);
  const geos: THREE.BufferGeometry[] = [];
  const m4 = new THREE.Matrix4(), ex = new THREE.Vector3(), ez = new THREE.Vector3(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), pp = new THREE.Vector3();
  const stones = [PALETTE.stone.mid, PALETTE.stone.rockMid, PALETTE.stone.base, PALETTE.stone.rockHigh];

  // --- istinat duvarları: eğim > ~35° olan kara hücrelerine eğime yaslı taş blok ---
  for (let x = -96; x <= 96; x += 1.5) for (let z = -96; z <= 96; z += 1.5) {
    const px = x + (hash(x, z) - 0.5) * 0.5, pz = z + (hash(z, x) - 0.5) * 0.5, h = groundH(px, pz);
    if (h < 0.1 || cliffW(px, pz) > 0.35 || coveD(px, pz) < 5 || pierAt(px, pz, 2) || slopeAt(px, pz) < 0.7) continue;
    const gx = (groundH(px + 0.4, pz) - groundH(px - 0.4, pz)) / 0.8, gz = (groundH(px, pz + 0.4) - groundH(px, pz - 0.4)) / 0.8;
    n.set(-gx, 1, -gz).normalize();
    ex.crossVectors(up, n).normalize(); ez.crossVectors(ex, n);
    const sl = Math.min(2.4, 1.2 + Math.hypot(gx, gz) * 0.5);
    m4.makeBasis(ex, n, ez).setPosition(pp.set(px, h, pz).addScaledVector(n, 0.1));
    const k = 0.88 + hash(px * 3, pz * 3) * 0.2, base = stones[Math.floor(hash(px, pz * 2) * 4)];
    geos.push(colored(new THREE.BoxGeometry(1.7, 0.32, sl), tone(base, k * 0.82), tone(base, k * 1.05)).applyMatrix4(m4));
  }
  // --- rampa merdivenleri: yürüme yüzeyi düz rampa kalır; basamaklar rampanın ortasında oturur (ayak <= ~0.1 yüksekte/gömülü) ---
  for (const r of rampSegs()) if (r.grade >= STAIR_GRADE) geos.push(...buildStairs(r));
  if (geos.length) { const w = new THREE.Mesh(mergeGeometries(geos.map((g) => g.toNonIndexed()))!, mat); w.name = 'terrainDetail'; w.userData.dynamic = true; w.castShadow = true; w.receiveShadow = true; out.add(w); }

  // --- falez ve koy kayaları (gri/kahve), deniz kayalıkları ---
  const brown = [0x8a7866, 0x7d7266, 0x9a8f80];
  for (let i = 0, placed = 0; i < 4000 && placed < 90; i++) {
    const a = rnd() * Math.PI * 2, r = islandR(a) - 6 + rnd() * 9, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const cove = rnd() < 0.3, cx = 52 + rnd() * 18, cz = 50.7 + (rnd() < 0.5 ? -1 : 1) * (6 + rnd() * 2.5);
    const px = cove ? cx : x, pz = cove ? cz : z, h = groundH(px, pz);
    if ((!cove && cliffW(px, pz) < 0.5) || h < -1.2 || h > 6.5 || pierAt(px, pz, 3)) continue;
    const s = 0.9 + rnd() * 1.6, k = makeRock(s, rnd, brown[placed % 3], PALETTE.stone.rockHigh);
    k.scale.set(s * (0.9 + rnd() * 0.5), s * (0.8 + rnd() * 0.9), s * (0.9 + rnd() * 0.5));
    k.position.set(px, Math.max(h, WATER_Y - 0.2) + s * 0.15, pz);
    out.add(k); placed++;
  }
  const stacks: [number, number][] = [];
  for (const th of [-2.5, -2.1, -1.75, -1.3, -0.95, -0.6]) { const rr = islandR(th) + 5 + rnd() * 4; stacks.push([Math.cos(th) * rr, Math.sin(th) * rr]); }
  stacks.push([76, 43], [80, 58], [74, 61]);
  for (const [x, z] of stacks) {
    if (groundH(x, z) > -1.2 || PIERS.some((p) => Math.hypot(x - p.x, z - p.z) < 10)) continue;
    const s = 1.3 + rnd() * 0.9, k = makeRock(s, rnd, brown[Math.floor(rnd() * 3)], PALETTE.stone.rockHigh);
    k.scale.set(s * 0.85, s * (2.2 + rnd() * 1.6), s * 0.85);
    k.position.set(x, WATER_Y + s * 1.25, z);
    out.add(k);
  }
  return out;
}
