// Arazi ayrıntıları: istinat duvarları, rampa merdivenleri, falez/koy kayaları ve deniz kayalıkları (hepsi sabit, tek malzeme).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { groundH, hash, islandR, SEA_STACKS, cliffW, pathMask, PIERS, pierAt, railDist, rampSegs, STAIR_GRADE, type Ramp, WATER_Y } from './layout';
import { makeLeafy, makePine, makeRock, rng, seatRock } from './models';
import { glbModel } from './glbModels';
import { KEMER_A, KEMER_B, KEMER_SIRT } from './kemerSirt';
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
    const k = makeRock(s, rnd, brown[placed % 3], PALETTE.stone.rockHigh);
    k.scale.set(s * (0.9 + rnd() * 0.5), s * (0.8 + rnd() * 0.9), s * (0.9 + rnd() * 0.5));
    seatRock(k, px, pz);
    out.add(k); placed++;
  }
  const stacks: [number, number][] = SEA_STACKS.slice(0, 9).map(([x, z]) => [x, z]); // yerleri layout'ta (tekne çarpışması da oradan)
  // Kayalık Koy ağzı: denizden yükselen iri sütunlar 
  for (const [x, z, hh] of SEA_STACKS.slice(9).map(([x, z], i) => [x, z, [9, 17, 6][i]])) {
    const k = makeRock(2.4, rnd, brown[Math.floor(rnd() * 3)], PALETTE.stone.rockHigh);
    k.scale.set(2.6 + rnd(), hh / 1.6, 2.4 + rnd()); seatRock(k, x, z); k.position.y = WATER_Y - 1.5 + hh * 0.42; out.add(k);
  }
  for (const [x, z] of stacks) {
    if (groundH(x, z) > -1.2 || PIERS.some((p) => Math.hypot(x - p.x, z - p.z) < 10)) continue;
    const s = 1.3 + rnd() * 0.9, k = makeRock(s, rnd, brown[Math.floor(rnd() * 3)], PALETTE.stone.rockHigh);
    k.scale.set(s * 1.3, s * (1.5 + rnd() * 0.8), s * 1.3);
    seatRock(k, x, z);
    k.position.y = Math.max(k.position.y, WATER_Y - s * 0.5); // tepesi su üstünde kalsın
    out.add(k);
  }
  out.add(makeSeaArch(rnd));
  return out;
}

/** Kemer modelinin yerleşimi (yerel +x A'dan B'ye) ve sırtındaki çimen yüzeyi. */
function kemerYeri(glb: THREE.Object3D) {
  const A = { x: KEMER_A[0], z: KEMER_A[1] }, B = { x: KEMER_B[0], z: KEMER_B[1] }, l = Math.hypot(B.x - A.x, B.z - A.z), ux = (B.x - A.x) / l, uz = (B.z - A.z) / l;
  glb.position.set(A.x, 0, A.z); glb.rotation.y = Math.atan2(-uz, ux); glb.updateMatrixWorld(true);
  return { A, ux, uz };
}
const isGrassCol = (c: THREE.Color) => c.g - c.r > 0.06;
/** Kemer sırtındaki çimen yaprakları için dünya noktaları: modelin yeşil (sırt) üçgenlerine m² başına `perM2` nokta. */
export function kemerCimen(perM2: number): [number, number, number][] {
  const glb = glbModel('kaya_kemer'); if (!glb) return [];
  kemerYeri(glb);
  const out: [number, number, number][] = [], rnd = rng(91), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), col = new THREE.Color();
  glb.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh) return;
    const g = m.geometry, pos = g.attributes.position, cl = g.attributes.color; if (!cl) return;
    const idx = g.index, tri = (idx ? idx.count : pos.count) / 3;
    for (let t = 0; t < tri; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      if (!isGrassCol(col.fromBufferAttribute(cl as THREE.BufferAttribute, i0))) continue;
      a.fromBufferAttribute(pos, i0).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(pos, i1).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(pos, i2).applyMatrix4(m.matrixWorld);
      n.subVectors(b, a).cross(c.clone().sub(a)); const area = n.length() / 2; if (n.normalize().y < 0.55) continue;
      for (let k = area * perM2; k > 0; k--) {
        if (k < 1 && rnd() > k) break;
        let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
        out.push([a.x + (b.x - a.x) * u + (c.x - a.x) * v, a.y + (b.y - a.y) * u + (c.y - a.y) * v - 0.03, a.z + (b.z - a.z) * u + (c.z - a.z) * v]);
      }
    }
  });
  return out;
}
/** Kemer sırtının rengi: zemindeki çimen dokusu (iki ölçek), zemin çimen tonuyla; kaya kısmı olduğu gibi kalır. */
function kemerCimenDokusu(glb: THREE.Object3D) {
  const tl = new THREE.TextureLoader(), rep = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; };
  const tex = tl.load(import.meta.env.BASE_URL + 'models/mod/doku_cimen_cicekli.jpg', (t) => { t.colorSpace = THREE.SRGBColorSpace; rep(t); }, undefined, () => {});
  const rock = tl.load(import.meta.env.BASE_URL + 'models/mod/doku_kaya.jpg', rep, undefined, () => {}); // yarlardaki kaya yüzey detayı (yalnız parlaklık)
  const tint = new THREE.Color(PALETTE.terrain.grassA);
  glb.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || !m.geometry.attributes.color) return;
    const mat = (m.material as THREE.MeshStandardMaterial).clone(); m.material = mat;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { tGrass: { value: tex }, tRockD: { value: rock }, uTint: { value: tint } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKW;\nvarying vec3 vKN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvKN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tGrass;\nuniform sampler2D tRockD;\nuniform vec3 uTint;\nvarying vec3 vKW;\nvarying vec3 vKN;').replace('#include <color_fragment>', `#include <color_fragment>
        float gm = smoothstep(0.03, 0.08, vColor.g - vColor.r);
        if (gm > 0.0) {
          vec3 g1 = texture2D(tGrass, vKW.xz / 4.5).rgb, g2 = texture2D(tGrass, vec2(vKW.z, -vKW.x) / 11.0 + 0.37).rgb, gt = mix(g1, g2, 0.4);
          vec3 tinted = gt * (uTint / max(dot(uTint, vec3(0.333)), 0.05)) * dot(gt, vec3(0.333)) * 0.55 + gt * 0.45;
          diffuseColor.rgb = mix(diffuseColor.rgb, tinted * 1.05, gm);
        }
        if (gm < 1.0) { // levhaların arasında görünen gövde: kaya yüzey detayı (yatay katman yönünde), hafif koyu
          float side = mix(texture2D(tRockD, vec2(vKW.x + vKW.z, vKW.y * 1.6) / 6.0).r, texture2D(tRockD, vec2(vKW.z - vKW.x, vKW.y) / 13.0 + 0.3).r, 0.35);
          float flat_ = mix(texture2D(tRockD, vKW.xz / 6.0).r, texture2D(tRockD, vKW.zx / 13.0 + 0.3).r, 0.35); // alt/üst yüz: yatay izdüşüm (uzama olmasın)
          float det = mix(side, flat_, smoothstep(0.45, 0.75, abs(vKN.y)));
          diffuseColor.rgb *= mix(1.0, det * 2.0 * 0.9, (1.0 - gm) * 0.75);
        }`);
    };
  });
}

/** Kayalık Koy'un doğu ağzındaki doğal kaya kemeri (açılış görseli gibi): dağın altındaki ilk kattan (14 m) başlar, denizde kaya ayağına
 *  iner; altı tekne boyu açık kavis, üstü çimenli ve ağaçlı. Sırtı hafif sarkar, uçlar kalın, ortası incelir. */
function makeSeaArch(rnd: () => number): THREE.Group {
  const g = new THREE.Group();
  // Blender modeli (tools/blender/kemer.py): yerel +x kemer boyunca A'dan B'ye; yoksa aşağıdaki kod kemeri
  const glb = glbModel('kaya_kemer');
  if (glb) {
    const { A, ux, uz } = kemerYeri(glb); kemerCimenDokusu(glb); g.add(glb);
    for (const [bx, by, bz] of KEMER_SIRT.slice(0, 60)) { // Blender (x, y, z) -> three yerel (x, z, -y) -> dünya
      const lx = bx, lz = -by, t = rnd() < 0.7 ? makePine(rnd) : makeLeafy(rnd);
      t.scale.setScalar(0.9 + rnd() * 0.7); t.position.set(A.x + lx * ux - lz * uz, bz - 0.1, A.z + lx * uz + lz * ux); t.rotation.y = rnd() * 6; g.add(t);
    }
    return g;
  }
  const ax = 45, az = -121, bx = -10, bz = -150, // doğu 14 m katından koy ağzının üstünden batıdaki deniz ayağına: tekne altından geçer
    len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len, sx = -dz, sz = dx;
  const N = 30, rings: [number, number, number][][] = [], tops: { x: number; z: number; y: number; w: number }[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, cx = ax + dx * len * t, cz = az + dz * len * t, bend = Math.sin(Math.PI * t);
    const top = 15 + 2 * bend - 1.5 * t + Math.sin(t * 9) * 0.35; // ortası kabarık
    const open = t < 0.12 || t > 0.8 ? 0 : Math.pow(Math.sin((Math.PI * (t - 0.12)) / 0.68), 0.55);
    const bot = WATER_Y - 3 + open * (top - 8.5 - (WATER_Y - 3)); // ortada ~8.5 m kalın kaya, altı ~7.5 m açık
    const w = 6.2 + 2.5 * (1 - bend) + (t > 0.85 ? (t - 0.85) * 10 : 0), mid = (top + bot) / 2, j = () => (rnd() - 0.5) * 0.7;
    const prof: [number, number][] = [[-w * 0.8, top], [-w * 0.3, top + 0.35], [w * 0.3, top + 0.3], [w * 0.8, top], [w + j(), top - 1.3], [w * 1.08 + j(), mid], [w * 0.92 + j(), bot + 0.8], [w * 0.45, bot], [-w * 0.45, bot], [-w * 0.92 + j(), bot + 0.8], [-w * 1.08 + j(), mid], [-w + j(), top - 1.3]];
    rings.push(prof.map(([l, y]) => [cx + sx * l, y + (y > mid ? 0 : j() * 0.5), cz + sz * l]));
    tops.push({ x: cx, z: cz, y: top, w });
  }
  const P: number[] = [], K = rings[0].length;
  const tri = (a: number[], b: number[], c: number[]) => P.push(...a, ...c, ...b); // halka sırası saat yönünde: dış yüz için ters sar
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const a = rings[i][k], b = rings[i][(k + 1) % K], c = rings[i + 1][(k + 1) % K], d = rings[i + 1][k]; tri(a, d, c); tri(a, c, b); }
  for (const [r, flip] of [[rings[0], true], [rings[N], false]] as [[number, number, number][], boolean][]) { const c = r.reduce((s, v) => [s[0] + v[0] / K, s[1] + v[1] / K, s[2] + v[2] / K], [0, 0, 0]); for (let k = 0; k < K; k++) flip ? tri(c, r[(k + 1) % K], r[k]) : tri(c, r[k], r[(k + 1) % K]); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.computeVertexNormals();
  // renk: yukarı bakan yüz çimen, gerisi yüksekliğe göre katmanlı kaya
  const nrm = geo.attributes.normal, col = new Float32Array(P.length), c = new THREE.Color();
  const grass = new THREE.Color(PALETTE.terrain.grassB), rockA = new THREE.Color(PALETTE.stone.rockMid), rockB = new THREE.Color(0x8a7360);
  for (let f = 0; f < P.length / 9; f++) {
    const ny = (nrm.getY(f * 3) + nrm.getY(f * 3 + 1) + nrm.getY(f * 3 + 2)) / 3, y = (P[f * 9 + 1] + P[f * 9 + 4] + P[f * 9 + 7]) / 3;
    if (ny > 0.55) c.copy(grass).lerp(rockA, 0.12 + rnd() * 0.12).multiplyScalar(0.72 + rnd() * 0.14); // ada çimeni tonunda (düz parlak yeşil değil)
    else c.copy(rockA).lerp(rockB, hash(Math.floor(y / 1.4), 5) * 0.8).multiplyScalar(0.78 + rnd() * 0.25 - (y < WATER_Y + 0.6 ? 0.2 : 0));
    for (let v = 0; v < 3; v++) col.set([c.r, c.g, c.b], f * 9 + v * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, vertexStd({ roughness: ROUGHNESS.matte })); m.castShadow = m.receiveShadow = true; g.add(m);
  // uçlar düz kapak gibi görünmesin: denizdeki ayağı ve kara ucunu iri kaya kütleleri sarar
  for (const [x, z, sx, sy, y] of [[bx - dx * 1.5, bz - dz * 1.5, 5.2, 7.5, 5.2], [bx + dx * 2, bz + dz * 2, 3.6, 4.5, 1.5], [ax + dx * 1, az + dz * 1, 5, 5, 11]] as number[][]) {
    const k = makeRock(1.6, rnd, PALETTE.stone.rockMid, PALETTE.stone.rockHigh); k.scale.set(sx, sy, sx * 0.9); k.position.set(x, y, z); k.rotation.y = rnd() * 6; k.castShadow = true; g.add(k);
  }
  // sırtta ağaçlar (çam ağırlıklı), uçlarda daha sık
  for (let i = 2; i < N; i += 1) {
    const q = tops[i];
    for (let n = 0; n < 2; n++) { if (rnd() < 0.2) continue;
    const off = (rnd() - 0.5) * q.w * 0.9, t = rnd() < 0.7 ? makePine(rnd) : makeLeafy(rnd);
    t.scale.setScalar(0.9 + rnd() * 0.7); t.position.set(q.x + sx * off, q.y + 0.2, q.z + sz * off); t.rotation.y = rnd() * 6; g.add(t); }
  }
  return g;
}
