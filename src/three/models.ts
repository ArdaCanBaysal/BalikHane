// Kodla üretilen low-poly modeller: karakter, olta, tekne, binalar, tezgâh, ray, ağaç, kaya.
import { registerSeasonMat } from './seasons';
import * as THREE from 'three';
import { glbModel, pickModel, swapFit } from './glbModels';
import type { RodId } from '../data/balance';
import { boatFlagDef, boatPaintDef, rodSkinDef, type BoatFlag } from '../data/cosmetics';
import { groundH, hash, railY, roadCrossings, TUNNEL_D, WATER_Y } from './layout';
import {
  PALETTE,
  ROUGHNESS,
  glowMat,
  glowMats,
  isSharedMaterial,
  registerSharedMaterial,
  std,
  vertexStd,
  type MatOpts,
} from './palette';
import { getTexture } from './textures';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ball, box, cyl, mesh, shadows, sharedGeometry } from './primitives';

export { ball, box, cyl, isSharedGeometry, mesh, shadows } from './primitives';
export { makeCharacter, type Character, type CharacterBuild, type CharacterOptions, type HatStyle, type NpcOutfit, type PackStyle } from './humans';

export { glowMats, isSharedMaterial, std, type MatOpts };
export { KNIFE_NAMES, ROD_NAMES } from './gearNames';

export function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function makeLabel(text: string, scale = 3, color = '#fff'): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.font = '800 58px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(10,30,45,0.8)'; ctx.lineJoin = 'round';
  ctx.strokeText(text, 256, 64);
  ctx.fillStyle = color; ctx.fillText(text, 256, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: tex, depthWrite: false, toneMapped: false, fog: false });
  material.userData.disposeOnRemoval = true;
  const s = new THREE.Sprite(material);
  s.userData.label = true; // World.fadeLabels: sis/fırtınada solar
  s.scale.set(scale, scale / 4, 1);
  return s;
}

export function gradientColors(geo: THREE.BufferGeometry, low: number, high: number) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const pos = geo.attributes.position;
  const a = new THREE.Color(low), b = new THREE.Color(high), c = new THREE.Color();
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    c.copy(a).lerp(b, (pos.getY(i) - bb.min.y) / Math.max(0.001, bb.max.y - bb.min.y));
    arr.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
export const leafMat = registerSeasonMat('leaf', registerSharedMaterial(vertexStd({ roughness: ROUGHNESS.foliage })));
const ROCK_MOSS = 0x6f8c4a, ROCK_SAND = 0xcdbb8e;
const rockMat = registerSharedMaterial(vertexStd({ roughness: 1 }));
export const roofMat = registerSharedMaterial(vertexStd({ roughness: ROUGHNESS.foliage, map: getTexture('roof', 4, 2) }));
const dim = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex();
const trunkMat = registerSharedMaterial(vertexStd({ roughness: ROUGHNESS.matte }));
const berryMat = registerSharedMaterial(vertexStd({ roughness: ROUGHNESS.matte }));
const reedMat = registerSharedMaterial(vertexStd({ roughness: ROUGHNESS.foliage, side: THREE.DoubleSide }));
const trunkGeo = (key: string, rt: number, rb: number, h: number, seg: number) =>
  sharedGeometry(key, () => gradientColors(new THREE.CylinderGeometry(rt, rb, h, seg), dim(PALETTE.wood.bark, 0.5), PALETTE.wood.bark));
const warm = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).lerp(new THREE.Color(0x7a6a58), 0.22).getHex();
const fract = (x: number) => x - Math.floor(x);

export function makePine(rnd: () => number) {
  const k = rnd();
  return swapFit(makePineCode(rnd), pickModel('agac_cam_', k * 7), 'height');
}
function makePineCode(rnd: () => number) {
  const t = new THREE.Group();
  t.add(mesh(trunkGeo('pine-trunk2', 0.12, 0.26, 1.7, 8), trunkMat, 0, 0.85, 0));
  let r = 0;
  for (let i = 0; i < 5; i++) {
    r = i < 4 ? rnd() : fract(r * 7.31);
    const radius = 1.4 - i * 0.27, h = 1.35 - i * 0.05, v = Math.floor(r * 3) % 3;
    const geo = sharedGeometry(`pine-tier:${i}:${v}`, () => {
      const g = new THREE.ConeGeometry(radius, h, 10, 1);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < p.count; k++) {
        if (p.getY(k) > 0) continue;
        const x = p.getX(k), z = p.getZ(k), n = hash(Math.round(x * 40) + v * 11, Math.round(z * 40) + i * 5);
        const s = 1 + (n - 0.5) * 0.3;
        p.setXYZ(k, x * s, -h / 2 + (n > 0.5 ? -0.12 : 0), z * s);
      }
      return gradientColors(g, dim(PALETTE.terrain.pineLow, 0.85 + v * 0.1), dim(PALETTE.terrain.pineHigh, 0.9 + v * 0.07));
    });
    const m = mesh(geo, leafMat, 0, 1.5 + i * 0.72, 0);
    m.rotation.set((fract(r * 13) - 0.5) * 0.1, r * 3, (fract(r * 29) - 0.5) * 0.1);
    t.add(m);
  }
  return t;
}
const LEAFY_BLOBS: [number, number, number, number][] = [[0, 2.9, 0, 1.3], [0.85, 2.35, 0.3, 0.9], [-0.75, 2.5, -0.3, 0.95], [0.1, 3.65, -0.2, 0.85], [-0.2, 2.35, 0.85, 0.8], [0.45, 3.35, 0.55, 0.55]];
export function makeLeafy(rnd: () => number, low: number = PALETTE.terrain.leafLow, high: number = PALETTE.terrain.leafHigh) {
  const k = rnd();
  return swapFit(makeLeafyCode(rnd, low, high), pickModel('agac_yaprakli_', k * 7), 'height');
}
function makeLeafyCode(rnd: () => number, low: number, high: number) {
  const t = new THREE.Group();
  t.add(mesh(trunkGeo('leafy-trunk2', 0.16, 0.3, 2, 8), trunkMat, 0, 1, 0));
  for (const [x, y, z] of LEAFY_BLOBS.slice(1, 3)) {
    const len = Math.hypot(x, y - 1.6, z), br = mesh(trunkGeo(`branch:${len.toFixed(2)}`, 0.05, 0.1, len, 6), trunkMat, x / 2, 1.6 + (y - 1.6) / 2, z / 2);
    br.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y - 1.6, z).normalize());
    t.add(br);
  }
  LEAFY_BLOBS.forEach(([x, y, z, r], bi) => {
    const tint = 0.9 + (bi % 3) * 0.07;
    const geo = sharedGeometry(`leafy2:${r}:${low}:${high}:${bi % 3}`, () => {
      const g = new THREE.IcosahedronGeometry(r, 1);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + (hash(p.getX(i) * 9, p.getY(i) * 7) - 0.5) * 0.25), p.getY(i) * 0.85, p.getZ(i) * (1 + (hash(p.getZ(i) * 5, p.getY(i) * 3) - 0.5) * 0.25));
      return gradientColors(g, dim(low, tint), dim(high, tint + 0.03));
    });
    const m = mesh(geo, leafMat, x, y, z);
    m.rotation.y = bi < 5 ? rnd() * 3 : bi;
    t.add(m);
  });
  return t;
}
function rockGeo(v: number, low: number, high: number) {
  return sharedGeometry(`rock2:${v}:${low}:${high}`, () => {
    const base = [new THREE.IcosahedronGeometry(1, 1), new THREE.DodecahedronGeometry(1, 0), new THREE.OctahedronGeometry(1, 1), new THREE.IcosahedronGeometry(1, 1)][v];
    const sx = [1, 1.15, 1.25, 0.9][v], sy = [0.72, 0.8, 0.62, 0.85][v], sz = [1, 0.95, 0.8, 1.2][v];
    const g = base.index ? base.toNonIndexed() : base;
    g.deleteAttribute('uv');
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (hash(Math.round(x * 20) + v * 7, Math.round(y * 20 + z * 33)) - 0.5) * 0.4;
      p.setXYZ(i, x * k * sx, Math.max(y * k * sy, -0.4), z * k * sz);
    }
    g.computeVertexNormals();
    const n = g.attributes.normal as THREE.BufferAttribute;
    const col = new Float32Array(p.count * 3), c = new THREE.Color(), a = new THREE.Color(low), b = new THREE.Color(high), top = new THREE.Color(v === 3 ? ROCK_SAND : ROCK_MOSS);
    for (let f = 0; f < p.count; f += 3) {
      const cy = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3;
      const t = Math.min(1, Math.max(0, (cy + 0.4) / 1.1 + (hash(f, v + 3) - 0.5) * 0.7));
      c.copy(a).lerp(b, t);
      if (n.getY(f) > 0.55 && (v === 1 || v === 3 || (v === 0 && hash(f, 9) > 0.3))) c.lerp(top, v === 3 ? 0.4 : 0.55);
      for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (f + k) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  });
}
export function makeRock(s: number, rnd: () => number, low: number = PALETTE.stone.base, high: number = PALETTE.stone.rockHigh) {
  const r = rnd();
  const glb = glbModel(r < 0.7 ? 'kaya_buyuk' : 'kaya_orta'); // kaya_kucuk dev bir küreye benziyordu: kullanılmıyor
  if (glb) { const o = swapFit(rockCode(1, r, low, high), glb); o.scale.setScalar(s); return o; } // kod kayası gibi: boyut dış ölçekte, çağıranlar onu değiştirebilir
  return rockCode(s, r, low, high);
}
/** Kayayı zemine oturtur: tabanı, ayak izinin en alçak noktasının biraz altına iner (yamaçta bir kenarı havada kalmasın). */
export function seatRock(k: THREE.Object3D, x: number, z: number, sink = 0.12) {
  k.position.set(x, 0, z); k.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(k), R = Math.min(b.max.x - b.min.x, b.max.z - b.min.z) * 0.42;
  let h = groundH(x, z);
  for (let i = 0; i < 8; i++) h = Math.min(h, groundH(x + Math.cos(i * 0.785) * R, z + Math.sin(i * 0.785) * R));
  k.position.y = h - b.min.y - sink * (b.max.y - b.min.y);
}
function rockCode(s: number, r: number, low: number, high: number) {
  const m = mesh(rockGeo(Math.floor(r * 1000 + s * 13) % 4, warm(low, 0.3), warm(high, 0.4)), rockMat);
  m.scale.setScalar(s);
  m.rotation.y = r * 6;
  return m;
}
/** Çalı: ana top + küçük top + (bazı varyantlarda) meyve/çiçek. variant: tam sayı. */
export function makeBush(s: number, variant: number): THREE.Group {
  return swapFit(makeBushCode(s, variant), pickModel('cali_', variant)) as THREE.Group;
}
function makeBushCode(s: number, variant: number): THREE.Group {
  const g = new THREE.Group();
  const v = ((Math.floor(variant) % 3) + 3) % 3;
  g.add(mesh(sharedGeometry(`bush:${v}`, () => {
    const a = new THREE.IcosahedronGeometry(1, 1), b = new THREE.IcosahedronGeometry(0.6, 0);
    const p = a.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const k = 1 + (hash(Math.round(p.getX(i) * 20) + v, Math.round(p.getY(i) * 20 + p.getZ(i) * 33)) - 0.5) * 0.3; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k); }
    b.translate(0.7 * (v - 1 || 1), -0.15, 0.35 - v * 0.3);
    return mergeGeometries([gradientColors(a, PALETTE.terrain.leafLow, PALETTE.terrain.bushHigh), gradientColors(b, dim(PALETTE.terrain.leafLow, 1.05), dim(PALETTE.terrain.bushHigh, 0.95))])!;
  }), leafMat));
  if (v > 0) {
    g.add(mesh(sharedGeometry(`bush-berry:${v}`, () => {
      const col = v === 1 ? 0xd9473f : 0xf3e27a;
      const parts = [[0.35, 0.64, 0.5], [-0.4, 0.58, 0.55], [0.1, 0.74, -0.45]].map(([x, y, z]) => gradientColors(new THREE.OctahedronGeometry(0.13, 0).translate(x, y, z), col, col));
      return mergeGeometries(parts)!;
    }), berryMat));
  }
  g.scale.setScalar(s);
  return g;
}
/** Sazlık: 4-5 yaprak + (bazılarında) kamış başı; tek geometri, 3 varyant. */
export function makeReedClump(variant: number): THREE.Mesh {
  const v = ((Math.floor(variant) % 3) + 3) % 3;
  return mesh(sharedGeometry(`reeds:${v}`, () => {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4 + v, d = 0.08 + (i % 2) * 0.1, hgt = 0.8 + ((i * 37 + v * 11) % 10) / 10 * 0.9;
      const g = gradientColors(new THREE.ConeGeometry(0.045, hgt, 4).translate(0, hgt / 2, 0), dim(PALETTE.terrain.reed, 0.7), dim(PALETTE.terrain.reed, 1.2));
      g.rotateZ(Math.cos(a) * 0.15).rotateX(Math.sin(a) * 0.15).translate(Math.cos(a) * d, 0, Math.sin(a) * d);
      parts.push(g);
      if (i === 1 + v % 2) parts.push(gradientColors(new THREE.CapsuleGeometry(0.05, 0.22, 2, 5).translate(0, hgt * 0.85, 0).rotateZ(Math.cos(a) * 0.15).rotateX(Math.sin(a) * 0.15).translate(Math.cos(a) * d, 0, Math.sin(a) * d), PALETTE.terrain.reedTip, PALETTE.terrain.reedTip));
    }
    return mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g))!;
  }), reedMat);
}

const lampGlass = glowMat(PALETTE.glow.lamp, PALETTE.glow.lampEmissive);
export const windowGlass = glowMat(PALETTE.glow.window, PALETTE.glow.windowEmissive);
export function lantern(x: number, y: number, z: number) {
  const g = new THREE.Group();
  const roof = mesh(sharedGeometry('lantern-roof', () => new THREE.ConeGeometry(0.2, 0.14, 4).rotateY(Math.PI / 4)), std(PALETTE.metal.ironDark), 0, 0.32, 0);
  g.add(box(0.26, 0.05, 0.26, PALETTE.metal.ironDark, 0, -0.2, 0), box(0.28, 0.04, 0.28, PALETTE.metal.ironDark, 0, 0.23, 0), roof, mesh(sharedGeometry('lantern-glass', () => new THREE.BoxGeometry(0.2, 0.36, 0.2)), lampGlass));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.025, 0.4, 0.025, PALETTE.metal.ironDark, sx * 0.115, 0.02, sz * 0.115));
  g.add(cyl(0.012, 0.012, 0.1, PALETTE.metal.ironDark, 0, 0.44, 0, 4));
  g.position.set(x, y, z);
  return g;
}
/** Fener modelinin sarı camı gece kod lambalarıyla aynı şiddette parlar (cam, dokunun rengiyle ayırt edilir). */
const lampMats = new Map<THREE.Material, THREE.Material>();
function glowGlass(o: THREE.Object3D) {
  o.traverse((m) => {
    const me = m as THREE.Mesh; if (!me.isMesh) return;
    const src = me.material as THREE.MeshStandardMaterial;
    let mat = lampMats.get(src);
    if (!mat) {
      mat = src.clone();
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uGlow = { get value() { return lampGlass.emissiveIntensity; } } as THREE.IUniform;
        sh.fragmentShader = 'uniform float uGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * smoothstep(0.15, 0.35, diffuseColor.g - diffuseColor.b) * uGlow;');
      };
      mat.customProgramCacheKey = () => 'fener-cam';
      mat.userData.shared = true;
      lampMats.set(src, mat);
    }
    me.material = mat;
  });
}
/** Direğe asılan fener (iskele): levha x=0'da, kol +X'e, boy h; y = levhanın üst hizası. */
export function hangLantern(h: number): THREE.Group | null {
  const o = glbModel('duvar_feneri');
  if (!o) return null;
  const b = new THREE.Box3().setFromObject(o), k = h / (b.max.y - b.min.y), g = new THREE.Group();
  o.scale.setScalar(k); o.position.set(-b.min.x * k, -b.max.y * k, -((b.min.z + b.max.z) / 2) * k);
  glowGlass(o); g.add(o);
  return g;
}
/** Sokak lambası modeli: direk pivotta, kol +X'e; userData.head = fenerin yeri. Kolun yönü ve fener kutusu köşelerden ölçülür. */
function lampGlb(h: number): THREE.Group | null {
  const o = glbModel('lampPost');
  if (!o) return null;
  const pts: THREE.Vector3[] = [];
  o.updateMatrixWorld(true);
  o.traverse((m) => { const p = (m as THREE.Mesh).geometry?.attributes.position; if (p) for (let i = 0; i < p.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); });
  const b = new THREE.Box3().setFromPoints(pts), H = b.max.y - b.min.y, k = h / H;
  const pole = new THREE.Box3().setFromPoints(pts.filter((p) => p.y > b.min.y + H * 0.3 && p.y < b.min.y + H * 0.5)).getCenter(new THREE.Vector3());
  const far = pts.filter((p) => p.y > b.min.y + H * 0.5 && p.y < b.min.y + H * 0.76 && Math.hypot(p.x - pole.x, p.z - pole.z) > H * 0.1);
  const hb = new THREE.Box3().setFromPoints(far), hc = hb.getCenter(new THREE.Vector3());
  const yaw = Math.atan2(hc.z - pole.z, hc.x - pole.x);
  o.position.set(-pole.x, -b.min.y, -pole.z);
  const g = new THREE.Group(), spin = new THREE.Group();
  spin.add(o); spin.scale.setScalar(k); spin.rotation.y = yaw;
  const head = new THREE.Vector3(Math.hypot(hc.x - pole.x, hc.z - pole.z) * k, (hc.y - b.min.y) * k, 0);
  glowGlass(o); g.add(spin); g.userData.head = head;
  return g;
}
export function lampPost(x: number, z: number, h = 3.2) {
  const glb = lampGlb(h + 0.15);
  if (glb) { glb.position.set(x, groundH(x, z), z); return glb; }
  const g = new THREE.Group();
  const wood = PALETTE.wood.timber;
  g.add(cbox(0.34, 0.4, 0.34, PALETTE.stone.mid, 0, 0.2, 0, { roughness: ROUGHNESS.matte }), cbox(0.4, 0.06, 0.4, PALETTE.stone.rockHigh, 0, 0.43, 0, { roughness: ROUGHNESS.matte }), cyl(0.07, 0.09, h - 0.4, wood, 0, 0.4 + (h - 0.4) / 2, 0, 8), box(0.5, 0.08, 0.08, wood, 0.22, h, 0), lantern(0.42, h - 0.28, 0));
  const brace = box(0.34, 0.06, 0.06, wood, 0.15, h - 0.17, 0); brace.rotation.z = Math.PI / 4;
  g.add(brace, box(0.09, 0.1, 0.12, PALETTE.metal.ironDark, 0, h - 0.4, 0), cyl(0.012, 0.012, 0.08, PALETTE.metal.ironDark, 0.42, h - 0.06, 0, 4));
  g.position.set(x, groundH(x, z), z);
  return g;
}

/** Depodaki alet modeli: sap tabanı y0'da, boy h, ağzı +Z'ye bakacak şekilde döndürülür. */
function toolGlb(name: string, h: number, y0: number, yaw: number): THREE.Group | null {
  const g = glbModel(name);
  if (!g) return null;
  const inner = g.children[0];
  inner.rotation.y += yaw; inner.scale.multiplyScalar(h / 1.99); inner.position.y = y0;
  return shadows(g, true, false) as THREE.Group;
}
const KNIFE_YAW = [0, Math.PI / 2, 0, -Math.PI / 2, Math.PI / 2];
export function makeKnife(tier = 0): THREE.Group {
  const k = Math.max(1, Math.min(4, tier)); // makeKnife_0 bıçağı bloğa saplı geldi: 1 kullanılır
  return toolGlb('makeKnife_' + k, [0.44, 0.46, 0.5, 0.54, 0.54][Math.max(0, Math.min(4, tier))], -0.03, KNIFE_YAW[k]) ?? makeKnifeCode(tier);
}
function makeKnifeCode(tier = 0): THREE.Group {
  const t = Math.max(0, Math.min(4, tier));
  const bladeWidth = [0.07, 0.08, 0.14, 0.1, 0.13][t];
  const bladeLength = [0.3, 0.36, 0.33, 0.42, 0.4][t];
  const g = new THREE.Group();
  const blade = mesh(sharedGeometry(`knife-blade:${t}`, () => {
    const s = new THREE.Shape(), w = bladeWidth / 2;
    s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, bladeLength * 0.8); s.lineTo(-w * 0.1, bladeLength); s.lineTo(-w, bladeLength * 0.9); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }).translate(0, 0, -0.01).rotateY(-Math.PI / 2);
  }), cmat(PALETTE.metal.blade, { metalness: 0.85, roughness: ROUGHNESS.metalPolished }), 0, 0.14, 0.01);
  g.add(
    box(0.04, 0.14, 0.04, PALETTE.wood.charred, 0, 0.06, 0),
    box(0.05, 0.03, 0.05, PALETTE.metal.steel, 0, -0.015, 0, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }),
    box(0.045, 0.02, 0.045, PALETTE.metal.steel, 0, 0.1, 0, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }),
    blade,
  );
  if (t === 0) g.add(box(0.1, 0.1, 0.08, PALETTE.wood.timber, 0, 0.19, 0.01), box(0.11, 0.02, 0.09, PALETTE.wood.dark, 0, 0.25, 0.01));
  if (t >= 2) g.add(box(0.16, 0.035, 0.055, PALETTE.metal.steel, 0, 0.13, 0.01, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }));
  if (t === 4) {
    for (let i = 0; i < 5; i++) g.add(mesh(sharedGeometry('knife-spike', () => new THREE.ConeGeometry(0.018, 0.055, 4)), cmat(PALETTE.metal.steel), 0.025, 0.22 + i * 0.065, -0.065));
  }
  return shadows(g, true, false) as THREE.Group;
}

export function makeWorkTool(kind: 'axe' | 'pick'): THREE.Group {
  return toolGlb(kind === 'axe' ? 'makeWorkTool_axe' : 'makeWorkTool_pick', 0.95, -0.1, Math.PI / 2) ?? makeWorkToolCode(kind);
}
function makeWorkToolCode(kind: 'axe' | 'pick'): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(0.026, 0.03, 0.82, PALETTE.wood.dark, 0, 0.36, 0, 8), cyl(0.034, 0.034, 0.1, PALETTE.wood.charred, 0, -0.03, 0, 8));
  if (kind === 'axe') {
    g.add(mesh(sharedGeometry('axe-head', () => {
      const s = new THREE.Shape();
      s.moveTo(-0.04, -0.07); s.lineTo(-0.04, 0.07); s.lineTo(0.08, 0.07); s.lineTo(0.24, 0.13); s.lineTo(0.24, -0.13); s.lineTo(0.08, -0.07); s.closePath();
      return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }).translate(0, 0, -0.025).rotateY(-Math.PI / 2);
    }), cmat(PALETTE.metal.ironLight, { metalness: 0.75, roughness: ROUGHNESS.metalBrushed }), 0, 0.72, 0));
  } else {
    g.add(box(0.06, 0.08, 0.1, PALETTE.metal.iron, 0, 0.74, 0, { metalness: 0.75, roughness: ROUGHNESS.metalBrushed }));
    for (const s of [-1, 1]) {
      const head = mesh(sharedGeometry('pick-tine', () => new THREE.ConeGeometry(0.04, 0.26, 6)), cmat(PALETTE.metal.iron, { metalness: 0.75, roughness: ROUGHNESS.metalBrushed }), 0, 0.74 - 0.03, s * 0.17);
      head.rotation.x = s * (Math.PI / 2 + 0.25);
      g.add(head);
    }
  }
  return shadows(g, true, false) as THREE.Group;
}

const ROD_TIERS = PALETTE.accent.rodTiers; // söğüt, bambu, fiberglas, karbon, titanyum
/** side: makara ve halkaların baktığı yön (yerel ±Z). Olta elde öne uzanınca altta kalmalı: elde +1, birinci şahısta -1. */
export function makeRod(side: 1 | -1 = 1): { rod: THREE.Group; tip: THREE.Object3D; bend: THREE.Group; stick: THREE.MeshStandardMaterial; setTier: (lvl: number, model?: RodId) => void; setSkin: (id: string) => void } {
  const rod = new THREE.Group();
  const stick = std(ROD_TIERS[0], { roughness: ROUGHNESS.rodBase, metalness: 0 });
  rod.add(mesh(new THREE.CylinderGeometry(0.02, 0.03, 1.5, 8), stick, 0, 0.75, 0));
  rod.add(mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.42, 10), std(PALETTE.neutral.rodGrip), 0, 0.18, 0));
  const reel = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 16), std(PALETTE.metal.steel, { metalness: 0.85, roughness: ROUGHNESS.metalPolished }), 0.06, 0.45, 0);
  reel.rotation.z = Math.PI / 2;
  rod.add(reel);
  const accent = new THREE.MeshStandardMaterial({ color: 0xc8a45b, metalness: 0.75, roughness: ROUGHNESS.metalPolished });
  const gripBand = mesh(new THREE.TorusGeometry(0.04, 0.009, 6, 12), accent, 0, 0.34, 0);
  rod.add(gripBand);
  const tierRing = mesh(new THREE.TorusGeometry(0.026, 0.007, 6, 12), accent, 0, 1.15, side * 0.03);
  tierRing.rotation.x = Math.PI / 2;
  rod.add(tierRing);
  const tierReel = mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.045, 12), accent, 0.105, 0.45, 0);
  tierReel.rotation.z = Math.PI / 2;
  rod.add(tierReel);
  rod.add(mesh(new THREE.TorusGeometry(0.022, 0.005, 5, 10).rotateX(Math.PI / 2), std(PALETTE.metal.steel, { metalness: 0.8, roughness: ROUGHNESS.metalPolished }), 0, 0.9, side * 0.03));
  const nodes = new THREE.Group();
  for (let i = 0; i < 4; i++) nodes.add(mesh(new THREE.TorusGeometry(0.026 - i * 0.002, 0.007, 4, 8).rotateX(Math.PI / 2), cmat(0x6e5a2e), 0, 0.5 + i * 0.28, 0));
  rod.add(nodes);
  const bend = new THREE.Group();
  bend.position.y = 1.5;
  bend.add(mesh(new THREE.CylinderGeometry(0.01, 0.02, 0.9, 8), stick, 0, 0.45, 0));
  for (const y of [0.05, 0.5]) bend.add(mesh(new THREE.TorusGeometry(0.022, 0.005, 5, 10).rotateX(Math.PI / 2), std(PALETTE.metal.steel, { metalness: 0.8, roughness: ROUGHNESS.metalPolished }), 0, y, side * 0.025));
  const tip = new THREE.Object3D();
  tip.position.y = 0.9;
  bend.add(tip);
  rod.add(bend);
  shadows(rod, true, false);
  // Kaplama süsleri (yalnız görsel): çizgi / benek / sarmal; hepsi bir kez kurulur, görünürlük değişir
  const decoMat = std(0xffffff, { roughness: 0.5 });
  const stripes = new THREE.Group(), dots = new THREE.Group(), spiral = new THREE.Group();
  for (let i = 0; i < 6; i++) stripes.add(mesh(new THREE.TorusGeometry(0.0245 - i * 0.0012, 0.0055, 5, 10), decoMat, 0, 0.3 + i * 0.22, 0).rotateX(Math.PI / 2));
  for (let i = 0; i < 10; i++) { const a = i * 2.4, y = 0.32 + i * 0.12, r = 0.027 - i * 0.0012; dots.add(mesh(new THREE.SphereGeometry(0.0075, 5, 4), decoMat, Math.cos(a) * r, y, Math.sin(a) * r)); }
  for (let i = 0; i < 16; i++) { const a = i * 0.9, y = 0.3 + i * 0.07, r = 0.026 - i * 0.0008; spiral.add(mesh(new THREE.SphereGeometry(0.0065, 5, 4), decoMat, Math.cos(a) * r, y, Math.sin(a) * r)); }
  stripes.visible = dots.visible = spiral.visible = false;
  rod.add(stripes, dots, spiral);
  let skinColor = 0;
  const gripGlb = new THREE.Group(); rod.add(gripGlb);
  gripGlb.rotation.y = side * Math.PI / 2; // modelde makara -X'te: alta (side yönüne) çevir
  const codeGrip = rod.children.filter((c, i) => i === 1 || c === reel || c === gripBand || c === tierReel);
  const setSkin = (id: string) => {
    const k = rodSkinDef(id);
    skinColor = k.color;
    stripes.visible = k.pattern === 'stripe'; dots.visible = k.pattern === 'dots'; spiral.visible = k.pattern === 'spiral';
    decoMat.color.setHex(k.pat || 0xffffff);
    if (k.color) { stick.color.setHex(k.color); stick.metalness = k.rarity === 'legend' ? 0.7 : 0.1; }
    skinAccent = k.accent;
  };
  let skinAccent = 0;
  const modelColors: Record<RodId, number> = {
    standart: 0xc8a45b,
    hizli: 0x4ab8ff,
    sansli: 0x42c887,
    usta: 0xf0c34a,
  };
  const setTier = (lvl: number, model: RodId = 'standart') => {
    const t = Math.min(4, Math.floor((lvl - 1) / 10));
    rod.scale.set(1 + t * 0.025, 1 + t * 0.08, 1 + t * 0.025);
    stick.color.setHex(skinColor || ROD_TIERS[t]);
    stick.metalness = t >= 3 ? 0.7 : 0.05;
    stick.roughness = t >= 2 ? ROUGHNESS.metalBrushed : ROUGHNESS.hull;
    nodes.visible = t < 2;
    tierRing.visible = t >= 1;
    tierReel.visible = t >= 2;
    bend.scale.y = 1 + t * 0.035;
    accent.color.setHex(skinAccent || modelColors[model]);
    // Hunyuan sap + makara (olta_sap_1..4): varsa kod sapı/makarası gizlenir; kamış ve uç kodda kalır (eğilebilsin)
    const n = 'olta_sap_' + [1, 1, 2, 3, 4][t];
    if (gripGlb.userData.n !== n) {
      gripGlb.clear(); gripGlb.userData.n = n;
      const o = glbModel(n);
      if (o) {
        o.rotation.z = -Math.PI / 2; // görselde boyun solda (-X): kamış yönüne (+Y) çevir
        o.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3());
        o.scale.multiplyScalar(0.62 / Math.max(sz.y, 1e-3)); // sap boyu 0,62 m
        o.updateMatrixWorld(true);
        const b2 = new THREE.Box3().setFromObject(o);
        // eksen: makara bir yana sarktığı için kutu ortası değil, sapın dip ucunun (alt %10, makara hiç oraya inmiyor) ortası
        const top = new THREE.Box3(), v = new THREE.Vector3(), yCut = b2.min.y + (b2.max.y - b2.min.y) * 0.1;
        o.traverse((m) => { const g = (m as THREE.Mesh).geometry; if (!g) return; const pa = g.attributes.position;
          for (let i = 0; i < pa.count; i += 3) { v.fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld); if (v.y < yCut) top.expandByPoint(v); } });
        const c = top.isEmpty() ? b2.getCenter(new THREE.Vector3()) : top.getCenter(new THREE.Vector3());
        o.position.set(-c.x, -0.12 - b2.min.y, -c.z);
        gripGlb.add(o);
      }
    }
    for (const c of codeGrip) c.visible = !gripGlb.children.length;
  };
  return { rod, tip, bend, stick, setTier, setSkin };
}

// ---------- tekne ----------
const flagTex = new Map<string, THREE.CanvasTexture>();
function flagTexture(f: BoatFlag): THREE.CanvasTexture {
  let t = flagTex.get(f.id);
  if (t) return t;
  const c = document.createElement('canvas'); c.width = 96; c.height = 64;
  const x = c.getContext('2d')!, css = (n: number) => '#' + n.toString(16).padStart(6, '0');
  x.fillStyle = css(f.bg); x.fillRect(0, 0, 96, 64);
  x.fillStyle = css(f.fg);
  if (f.pattern === 'hstripe') { x.fillRect(0, 10, 96, 14); x.fillRect(0, 40, 96, 14); }
  else if (f.pattern === 'vstripe') { x.fillRect(14, 0, 18, 64); x.fillRect(64, 0, 18, 64); }
  else if (f.pattern === 'diag') { x.beginPath(); x.moveTo(0, 64); x.lineTo(30, 64); x.lineTo(96, 0); x.lineTo(66, 0); x.fill(); }
  else if (f.pattern === 'cross') { x.fillRect(0, 26, 96, 12); x.fillRect(30, 0, 12, 64); }
  if (f.symbol) { x.font = '34px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = f.pattern === 'solid' ? css(f.fg) : css(f.fg); x.fillText(f.symbol, 48, 34); }
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  flagTex.set(f.id, t);
  return t;
}
export interface BoatLook { name?: string; paint?: string; flag?: string }
// Gövde: birim ölçekli (genişlik ±1, boy ±1) kesit dizisi; mesh.scale.set(W, 1, L) ile ölçeklenir.
const HULL_N = 12, HULL_M = 9, HULL_D = 0.72;
const hullW = (t: number) => (t >= 0 ? Math.pow(Math.max(0, 1 - Math.pow(t, 2)), 0.65) : 1 - 0.35 * t * t);
const hullTop = (t: number) => (t >= 0 ? 0.16 * t * t : 0.05 * t * t);
const hullDepth = (t: number) => HULL_D * (1 - 0.3 * Math.max(0, t) ** 2 - 0.1 * Math.min(0, t) ** 2);
/** t istasyonunda, y yüksekliğinde gövde yarı genişliği (birim). */
const hullHalfAt = (t: number, y: number) => {
  const k = 1 - (hullTop(t) - y) / hullDepth(t);
  return k <= 0 ? 0 : hullW(t) * Math.pow(k, 1 / 1.7);
};
function buildHull() {
  const pos: number[] = [], col: number[] = [];
  const P = (t: number, u: number) => new THREE.Vector3(u * hullW(t), hullTop(t) - hullDepth(t) * (1 - Math.pow(Math.abs(u), 1.7)), t);
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, out: THREE.Vector3, shade: number) => {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (n.dot(out) < 0) [b, c] = [c, b];
    for (const v of [a, b, c]) { pos.push(v.x, v.y, v.z); col.push(shade, shade, shade); }
  };
  const axis = new THREE.Vector3();
  for (let i = 0; i < HULL_N - 1; i++) {
    const t0 = -1 + (2 * i) / (HULL_N - 1), t1 = -1 + (2 * (i + 1)) / (HULL_N - 1);
    for (let j = 0; j < HULL_M - 1; j++) {
      const u0 = -1 + (2 * j) / (HULL_M - 1), u1 = -1 + (2 * (j + 1)) / (HULL_M - 1);
      const a = P(t0, u0), b = P(t0, u1), c = P(t1, u1), d = P(t1, u0);
      const mid = a.clone().add(c).multiplyScalar(0.5), out = mid.clone().sub(axis.set(0, -0.25, mid.z));
      const shade = mid.y < -0.34 ? 0.6 : 1;
      tri(a, b, c, out, shade); tri(a, c, d, out, shade);
    }
  }
  // kıç aynalığı
  const c0 = new THREE.Vector3(0, hullTop(-1) - hullDepth(-1) * 0.5, -1), out = new THREE.Vector3(0, 0, -1);
  for (let j = 0; j < HULL_M - 1; j++) tri(c0, P(-1, -1 + (2 * j) / (HULL_M - 1)), P(-1, -1 + (2 * (j + 1)) / (HULL_M - 1)), out, 0.85);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
function buildRim() {
  const pos: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (const s of [-1, 1]) {
    for (let i = 0; i < HULL_N - 1; i++) {
      const t0 = -1 + (2 * i) / (HULL_N - 1), t1 = -1 + (2 * (i + 1)) / (HULL_N - 1);
      const o0 = hullW(t0), o1 = hullW(t1), in0 = Math.max(0, o0 - 0.07), in1 = Math.max(0, o1 - 0.07);
      quad([s * o0, hullTop(t0) + 0.02, t0], [s * o1, hullTop(t1) + 0.02, t1], [s * in1, hullTop(t1) + 0.02, t1], [s * in0, hullTop(t0) + 0.02, t0]);
      quad([s * o0, hullTop(t0) + 0.02, t0], [s * o0, hullTop(t0) - 0.06, t0], [s * o1, hullTop(t1) - 0.06, t1], [s * o1, hullTop(t1) + 0.02, t1]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
function buildDeck() {
  const pos: number[] = [], uv: number[] = [];
  const Y = -0.2;
  for (let i = 0; i < HULL_N - 1; i++) {
    const t0 = -1 + (2 * i) / (HULL_N - 1), t1 = -1 + (2 * (i + 1)) / (HULL_N - 1);
    const h0 = hullHalfAt(t0, Y) * 0.98, h1 = hullHalfAt(t1, Y) * 0.98;
    const v = [[-h0, t0], [h0, t0], [h1, t1], [-h0, t0], [h1, t1], [-h1, t1]];
    for (const [x, z] of v) { pos.push(x, Y, z); uv.push(x * 0.9 + 0.5, z * 1.2 + 0.5); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  // normaller yukarı bakmalı
  if ((g.attributes.normal as THREE.BufferAttribute).getY(0) < 0) { g.scale(1, 1, 1); const idx = []; for (let i = 0; i < pos.length / 3; i += 3) idx.push(i, i + 2, i + 1); g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}
// Hunyuan teknelerinde su çekimi (modelin ne kadar batacağı) ve ayakta durma yeri [x, y, z] (ölçeksiz tekne yereli; güverte yüksekliği ışınla ölçüldü)
const BOAT_SINK = [0, 0, 0.4, 0.6, 0.75];
const BOAT_STAND: [number, number, number][] = [[0, -0.32, -0.48], [0, -0.18, -0.88], [0.36, 0.72, -1.12], [0, 0.84, 2.0], [0, 0.97, 2.2]];
/** Oyuncunun/balıkçının teknede duracağı yer (ölçeksiz tekne yereli). */
export const boatStand = (boat: THREE.Object3D): [number, number, number] => boat.userData.stand ?? [0, 0, -0.48];
/** Pruvanın ucu (ölçeksiz tekne yereli): burun süsü buraya takılır. */
export function boatBow(boat: THREE.Object3D): THREE.Vector3 {
  boat.updateMatrixWorld(true);
  const inv = boat.matrixWorld.clone().invert(), v = new THREE.Vector3(), out = new THREE.Vector3(0, 0, -1e3);
  boat.traverse((o) => { const m = o as THREE.Mesh, p = m.isMesh ? m.geometry.attributes.position : undefined; if (!p) return;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv); if (Math.abs(v.x) < 0.2 && v.z > out.z) out.copy(v); } });
  return out.setX(0);
}
const BOAT_YAW = [1, 1, -1, 1, 1].map((k) => k * Math.PI / 2); // modellerin pruvası farklı uçta üretildi (üstten çekimle ölçüldü)
const hullInnerMat = std(0x6a3f22, { side: THREE.BackSide });
export function makeBoat(tier: number, look: BoatLook = {}): THREE.Group {
  const g = new THREE.Group();
  const L = [1.8, 1.95, 2.5, 3.3, 4.6][tier] ?? 1.95, W = [0.8, 0.82, 0.95, 1.25, 1.6][tier] ?? 0.82;
  const paint = boatPaintDef(look.paint ?? 'varsayilan').color;
  const hullColor = paint || (tier === 0 ? 0x9a6a3a : PALETTE.accent.boatHulls[Math.max(1, tier)] ?? PALETTE.accent.boatHulls[1]);
  const hg = sharedGeometry('boat-hull2', buildHull);
  const hull = mesh(hg, std(hullColor, { vertexColors: true, roughness: ROUGHNESS.hull }));
  hull.scale.set(W, 1, L);
  const inner = mesh(hg, hullInnerMat);
  inner.scale.set(W * 0.97, 1, L * 0.98);
  inner.position.y = 0.01;
  const rim = mesh(sharedGeometry('boat-rim2', buildRim), std(tier >= 3 ? PALETTE.accent.red : 0xf2ead8, { side: THREE.DoubleSide }));
  rim.scale.set(W, 1, L);
  const deck = mesh(sharedGeometry('boat-deck2', buildDeck), std(PALETTE.wood.plank, { map: getTexture('pier', 2, 2) }));
  deck.scale.set(W, 1, L);
  const dark = PALETTE.wood.dark;
  g.add(hull, inner, rim, deck, box(W * 1.7 * 0.62, 0.06, 0.32, PALETTE.wood.plank, 0, -0.1, -L * 0.9, { map: getTexture('pier', 2, 1) }));
  // omurga ve baş bodoslama
  g.add(box(0.07, 0.09, L * 1.6, dark, 0, -HULL_D, 0.05 * L));
  const stem = box(0.08, 0.55, 0.12, dark, 0, 0.0, L * 0.97); stem.rotation.x = 0.5;
  g.add(stem);
  // oturaklar (tahta) ve kaburga dizisi
  const thwarts = tier >= 3 ? [-0.2, 0.35, 0.62] : [-0.25, 0.4];
  for (const t of thwarts) { const hw = hullHalfAt(t, -0.05) * W * 0.97; g.add(box(hw * 2, 0.05, 0.2, PALETTE.wood.oak, 0, -0.05, t * L, { map: getTexture('pier', 2, 1) })); }
  for (let k = 0; k < 4 + tier; k++) {
    const t = -0.8 + (1.5 * k) / (3 + tier), hw = hullHalfAt(t, -0.19) * W * 0.9;
    g.add(box(hw * 2, 0.03, 0.04, dark, 0, -0.185, t * L));
  }
  if (tier === 0) {
    const sail = mesh(sharedGeometry('boat-sail', () => { const sg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.3, 0), new THREE.Vector3(0, 1.9, 0), new THREE.Vector3(0, 0.3, -1.1)]); sg.computeVertexNormals(); return sg; }), cmat(0xefe4c6, { side: THREE.DoubleSide }), 0.04, 0.2, L * 0.15);
    const mast0 = [cyl(0.04, 0.05, 2.3, PALETTE.wood.dark, 0, 1.0, L * 0.15, 8), sail];
    mast0.forEach((m) => { m.userData.mast = true; });
    g.add(...mast0);
  }
  if (tier >= 3) for (const sx of [-1, 1]) for (const t of [-0.15, 0.2]) g.add(mesh(sharedGeometry('boat-tire', () => new THREE.TorusGeometry(0.11, 0.06, 6, 10).rotateY(Math.PI / 2)), cmat(0x23262a, { roughness: 0.9 }), sx * W * hullW(t) * 1.0, 0.0, t * L));
  if (tier >= 2 && tier < 4) for (const sx of [-1, 1]) g.add(box(0.34, 0.26, 0.34, PALETTE.wood.cedar, sx * W * 0.35, -0.07, L * 0.55, { map: getTexture('pier', 1, 1) }));
  if (tier >= 2) {
    const mast = [cyl(0.05, 0.06, 2.6, PALETTE.wood.dark, 0, 1.1, L * 0.15, 8), lantern(0, 2.3, L * 0.15)];
    mast.forEach((m) => { m.userData.mast = true; });
    g.add(...mast);
  }
  if (tier === 2) {
    // küçük dümen kulübesi: kıçta, alçak (binilince soluklaşır)
    const hz = -L * 0.72;
    const hs = [box(W * 0.8, 0.62, 0.55, PALETTE.wall.cream, 0, 0.12, hz), box(W * 0.92, 0.07, 0.65, PALETTE.wood.timber, 0, 0.47, hz), mesh(new THREE.BoxGeometry(W * 0.62, 0.22, 0.04), windowGlass, 0, 0.2, hz + 0.28)];
    hs.forEach((m) => { m.userData.cabin = true; });
    g.add(...hs);
  }
  if (tier >= 3) {
    // kıç kamara: oyuncunun (yaklaşık z=-0.48) arkasında, alçak; binilince World.updateBoat soluklaştırır
    const cabin = [box(W * 0.95, 0.8, L * 0.3, PALETTE.wall.cream, 0, 0.25, -L * 0.62), box(W * 1.05, 0.08, L * 0.34, PALETTE.accent.red, 0, 0.69, -L * 0.62), mesh(new THREE.BoxGeometry(W * 0.85, 0.3, 0.06), windowGlass, 0, 0.4, -L * 0.62 + L * 0.15)];
    cabin.forEach((m) => { m.userData.cabin = true; });
    g.add(...cabin);
  }
  if (tier >= 4) {
    // ırgat tamburu (direk, bom ve ağ kullanıcı isteğiyle kaldırıldı: görüşü kapatıyordu)
    g.add(cyl(0.3, 0.3, 0.5, PALETTE.metal.iron, 0, 0.1, L * 0.6, 12, { metalness: 0.6, roughness: ROUGHNESS.metalBrushed }));
  }
  // bayrak direği (kıçta) ve tekne adı
  const fd = boatFlagDef(look.flag ?? 'duz');
  const poleH = 1.7 + tier * 0.15;
  g.add(cyl(0.02, 0.02, poleH, PALETTE.wood.dark, 0, poleH / 2, -L * 0.8, 6));
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.42), new THREE.MeshBasicMaterial({ map: flagTexture(fd), side: THREE.DoubleSide }));
  cloth.position.set(0, poleH - 0.22, -L * 0.8 - 0.33); cloth.rotation.y = Math.PI / 2; cloth.name = 'flag';
  g.add(cloth);
  if (look.name) { const lb = makeLabel(look.name, 1.1); lb.position.set(0, 1.1 + tier * 0.15, 0); g.add(lb); }
  // motor
  g.add(box(0.3, 0.5, 0.3, PALETTE.metal.ironDark, 0, 0.1, -L * 0.98), cyl(0.04, 0.04, 0.7, PALETTE.metal.iron, 0, -0.35, -L * 1.02, 6));
  const ti = Math.max(0, Math.min(4, tier)), glb = glbModel('makeBoat_tier' + ti);
  if (glb) { // Hunyuan teknesi: kod gövdesi kaldırılır (etiket kalır), model kod teknesinin boyuna oturtulur
    for (const c of [...g.children]) if ((c as THREE.Mesh).isMesh) g.remove(c);
    const inner = glb.children[0];
    inner.rotation.y = BOAT_YAW[ti]; // model boyu X ekseninde: pruva +Z'ye
    glb.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(glb), sz = b.getSize(new THREE.Vector3());
    inner.scale.multiplyScalar((L * 1.95) / Math.max(sz.z, 1e-3));
    glb.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(glb);
    inner.position.set(-(b2.min.x + b2.max.x) / 2, -0.55 - BOAT_SINK[ti] - b2.min.y, -(b2.min.z + b2.max.z) / 2); // omurga su altında
    g.userData.stand = BOAT_STAND[ti];
    for (const c of [...g.children]) if (c.userData.mast) { if (ti > 2) g.remove(c); else { c.position.y -= BOAT_SINK[ti]; if (ti === 2) c.userData.sail = true; } } // kod direğinin feneri: yalnız 2. teknenin direğine denk geliyor
    if (ti === 2) { g.userData.sailClipY = -0.55 - BOAT_SINK[ti] + 0.97 * inner.scale.y; g.userData.sailMesh = glb; } // yelkenli: sürerken küpeşte üstü (direk, yelken) kesilir
    g.add(glb);
  }
  return shadows(g, true, false) as THREE.Group;
}

// ---------- tezgâh, kasa, ray ----------
const matCache = new Map<string, THREE.MeshStandardMaterial>();
/** Paylaşılan (önbellekli) malzeme: ürün ağaçlarında döngüde yeni malzeme üretmemek için. */
function cmat(color: number, o: MatOpts = {}) {
  const k = `${color}:${JSON.stringify(o, (_, v) => (v && v.isTexture ? v.uuid : v))}`;
  let m = matCache.get(k);
  if (!m) matCache.set(k, (m = registerSharedMaterial(std(color, o))));
  return m;
}
const cbox = (w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0, o: MatOpts = {}) => mesh(sharedGeometry(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d)), cmat(color, o), x, y, z);
const METAL = { metalness: 0.6, roughness: ROUGHNESS.metalBrushed };
/** Dişli: yıldız profilli ekstrüzyon, ön yüzü +z. */
function gearMesh(r: number, teeth: number, color: number, x: number, y: number, z: number, depth = 0.05) {
  const geo = sharedGeometry(`gear:${r}:${teeth}:${depth}`, () => {
    const s = new THREE.Shape(), n = teeth * 2;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, rr = i % 2 ? r * 0.8 : r; (i ? s.lineTo : s.moveTo).call(s, Math.cos(a) * rr, Math.sin(a) * rr); }
    s.closePath();
    const h = new THREE.Path(); h.absarc(0, 0, r * 0.25, 0, Math.PI * 2, true); s.holes.push(h);
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  });
  return mesh(geo, cmat(color, METAL), x, y, z);
}
/** Tekerlek: eksen x boyunca; jant + göbek + 4 kol. */
function makeWheel(r: number, x: number, y: number, z: number, color: number = PALETTE.metal.ironDark) {
  const w = new THREE.Group();
  const rim = mesh(sharedGeometry(`wheel-rim:${r}`, () => new THREE.TorusGeometry(r * 0.88, r * 0.16, 5, 12).rotateY(Math.PI / 2)), cmat(color));
  const hub = mesh(sharedGeometry(`wheel-hub:${r}`, () => new THREE.CylinderGeometry(r * 0.22, r * 0.22, r * 0.5, 8).rotateZ(Math.PI / 2)), cmat(PALETTE.metal.iron, METAL));
  w.add(rim, hub, cbox(0.025, r * 1.7, 0.03, color), cbox(0.025, 0.03, r * 1.7, color));
  w.position.set(x, y, z);
  return w;
}
export function makeBench(): THREE.Group {
  const t = glbModel('mod/tezgah'); // 2,00 x 0,85 x 1,06 m
  if (!t) return makeBenchCode();
  t.children[0].scale.multiply(new THREE.Vector3(1.1, 1 / 0.85, 0.95)); // tabla üstü 1,0 m: soyma düzeni (cleaning.ts) ve temizleyicinin elleri buna göre
  return t;
}
function makeBenchCode(): THREE.Group {
  const b = new THREE.Group();
  const wood = getTexture('pier', 2, 1);
  const legWood = getTexture('pier', 1, 2);
  const tones = [PALETTE.wood.warm, 0xb8935f, PALETTE.wood.warm, 0xa98556];
  for (let i = 0; i < 4; i++) b.add(box(2.4, 0.12, 0.29, tones[i], 0, 0.96, -0.45 + i * 0.3, { map: wood }));
  b.add(box(2.3, 0.1, 0.06, PALETTE.wood.oakDark, 0, 0.85, -0.5), box(2.3, 0.1, 0.06, PALETTE.wood.oakDark, 0, 0.85, 0.5), box(0.06, 0.1, 1.0, PALETTE.wood.oakDark, -1.1, 0.85, 0), box(0.06, 0.1, 1.0, PALETTE.wood.oakDark, 1.1, 0.85, 0));
  for (const [x, z] of [[-1.05, -0.5], [1.05, -0.5], [-1.05, 0.5], [1.05, 0.5]]) b.add(box(0.12, 0.9, 0.12, PALETTE.wood.oakDark, x, 0.45, z, { map: legWood }), box(0.16, 0.05, 0.16, PALETTE.wood.charred, x, 0.025, z));
  b.add(box(2.1, 0.08, 0.08, PALETTE.wood.oakDark, 0, 0.3, -0.5, { map: wood }), box(2.1, 0.08, 0.08, PALETTE.wood.oakDark, 0, 0.3, 0.5, { map: wood }), box(1.9, 0.04, 0.84, PALETTE.wood.warm, 0, 0.34, 0, { map: wood }), cyl(0.26, 0.22, 0.45, PALETTE.metal.iron, 1.5, 0.23, 0.1, 14, { metalness: 0.5, roughness: ROUGHNESS.metalBrushed }));
  b.add(box(0.34, 0.02, 0.05, PALETTE.metal.steelLight, -0.95, 1.03, 0.3, { metalness: 0.9, roughness: ROUGHNESS.metalPolished }), box(0.18, 0.04, 0.06, PALETTE.wood.charred, -0.7, 1.04, 0.3), box(0.16, 0.14, 0.2, PALETTE.metal.ironDark, 0.9, 1.09, -0.3, METAL), box(0.04, 0.14, 0.05, PALETTE.metal.steel, 0.9, 1.2, -0.2, METAL), box(0.3, 0.03, 0.03, PALETTE.wood.dark, 0.2, 1.045, -0.3), box(0.07, 0.07, 0.05, PALETTE.metal.steel, 0.07, 1.06, -0.3, METAL), cyl(0.1, 0.1, 0.16, PALETTE.wood.timber, -1.0, 0.08, 0.7, 10));
  return shadows(b) as THREE.Group;
}
const CRATE_FISH = PALETTE.accent.crateFish;
const fishGeo = () => sharedGeometry('fish-lo', () => new THREE.SphereGeometry(1, 8, 6));
const fishPiece = (r: number, color: number, x: number, y: number, z: number) => {
  const f = mesh(fishGeo(), cmat(color, { roughness: ROUGHNESS.fish }), x, y, z);
  f.scale.set(r * 1.9, r * 0.6, r * 0.8);
  return f;
};
/** İçindeki balık miktarı fill (0–1) ile görünen kasa. */
export function makeCrate(scale = 1): { group: THREE.Group; setFill: (f: number) => void } {
  const st = ['mod/kasa_bos', 'makeCrate_yarim', 'makeCrate_dolu'].map(glbModel);
  if (st.some((x) => !x)) return makeCrateCode(scale);
  const g = new THREE.Group();
  for (const o of st as THREE.Group[]) { // üç doluluk hâli: boş, yarım, dolu
    const b = new THREE.Box3().setFromObject(o), w = b.getSize(new THREE.Vector3());
    o.scale.setScalar((0.95 * scale) / Math.max(w.x, w.z)); if (w.z > w.x) o.rotation.y = Math.PI / 2;
    g.add(o);
  }
  const setFill = (f: number) => (st as THREE.Group[]).forEach((o, i) => { o.visible = i === (f <= 0.01 ? 0 : f < 0.6 ? 1 : 2); });
  setFill(1);
  return { group: g, setFill };
}
function makeCrateCode(scale = 1): { group: THREE.Group; setFill: (f: number) => void } {
  const g = new THREE.Group();
  const wood = getTexture('pier', 1, 1);
  g.add(box(0.9, 0.08, 0.65, PALETTE.wood.cedar, 0, 0.04, 0, { map: wood }));
  const tones = [PALETTE.wood.oak, PALETTE.wood.oakDark, PALETTE.wood.oak];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const y = 0.14 + i * 0.13;
    g.add(box(0.9, 0.115, 0.05, tones[(i + (s > 0 ? 1 : 0)) % 3], 0, y, s * 0.325, { map: wood }), box(0.05, 0.115, 0.6, tones[(i + (s > 0 ? 0 : 1)) % 3], s * 0.45, y, 0, { map: wood }));
  }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.075, 0.46, 0.075, PALETTE.wood.oakDark, x * 0.435, 0.25, z * 0.31, { map: wood }));
  g.add(box(0.04, 0.04, 0.2, PALETTE.wood.charred, 0.47, 0.34, 0), box(0.04, 0.04, 0.2, PALETTE.wood.charred, -0.47, 0.34, 0));
  const fish: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const f = fishPiece(0.11, CRATE_FISH[i % 4], -0.26 + (i % 3) * 0.26, 0.14 + Math.floor(i / 3) * 0.13, (i % 2 ? 0.1 : -0.1));
    f.rotation.y = 0.5 - i * 0.4;
    fish.push(f); g.add(f);
  }
  g.scale.set(scale, scale * 1.2, scale);
  shadows(g);
  return { group: g, setFill: (f) => fish.forEach((m, i) => { m.visible = i < Math.ceil(f * 9); }) };
}
const trackSleeperMat = registerSharedMaterial(vertexStd({ roughness: ROUGHNESS.matte }));
/** Ray modeli (2 m'lik parça) güzergâh boyunca bükülerek döşenir: kıvrımda kırık yok, arazi eğimini izler. */
function bentTrack(route: [number, number][]): THREE.Mesh | null {
  let src: THREE.Mesh | undefined;
  glbModel('ray_hafif')?.traverse((o) => { if ((o as THREE.Mesh).isMesh) src = o as THREE.Mesh; });
  if (!src) return null;
  src.updateWorldMatrix(true, false);
  let m: THREE.Object3D = src; while (m.parent) m = m.parent; m.updateMatrixWorld(true);
  const base = src.geometry.clone().applyMatrix4(src.matrixWorld); base.computeBoundingBox();
  const bb = base.boundingBox!, Lp = bb.max.x - bb.min.x, acc = [0];
  for (let i = 1; i < route.length; i++) acc.push(acc[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
  const total = acc[acc.length - 1], n = Math.max(1, Math.round(total / 1.9)), step = total / n;
  const at = (d: number): [number, number, number, number] => { // konum + birim teğet
    d = Math.max(0, Math.min(total, d));
    let i = 1; while (i < acc.length - 1 && acc[i] < d) i++;
    const l = acc[i] - acc[i - 1] || 1, u = (d - acc[i - 1]) / l, [ax, az] = route[i - 1], [bx, bz] = route[i];
    return [ax + (bx - ax) * u, az + (bz - az) * u, (bx - ax) / l, (bz - az) / l];
  };
  const p0 = base.attributes.position, parts: THREE.BufferGeometry[] = [], kz = 1.0 / (bb.max.z - bb.min.z);
  for (let k = 0; k < n; k++) {
    const g = base.clone(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const s = (k + (p0.getX(i) - bb.min.x) / Lp) * step, [x, z] = at(s), a = at(s - 0.35), b = at(s + 0.35);
      const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1, side = p0.getZ(i) * kz;
      const X = x - (tz / tl) * side, Z = z + (tx / tl) * side;
      p.setXYZ(i, X, railY(x, z) + p0.getY(i) - bb.min.y - 0.03, Z);
    }
    g.computeVertexNormals(); parts.push(g);
  }
  const mesh0 = new THREE.Mesh(mergeGeometries(parts)!, src.material);
  mesh0.receiveShadow = true; mesh0.castShadow = false;
  return mesh0;
}
export function makeTrack(route: [number, number][]): THREE.Group {
  const g = new THREE.Group(), bent = bentTrack(route);
  if (bent) { g.add(bent); addCrossings(g, route); addTrestle(g, route); addPortals(g, route); return g; }
  const rail = cmat(PALETTE.metal.iron, { metalness: 0.45, roughness: 0.55 }), sleeper = trackSleeperMat, ballast = cmat(0xa4926f, { roughness: ROUGHNESS.matte });
  const railGeo = sharedGeometry('track-rail', () => new THREE.BoxGeometry(0.07, 0.08, 1));
  const sleeperGeo = sharedGeometry('track-sleeper2', () => {
    const wood = gradientColors(new THREE.BoxGeometry(0.95, 0.07, 0.18), dim(PALETTE.wood.dark, 0.7), dim(PALETTE.wood.dark, 0.9)).toNonIndexed();
    const plate = (x: number) => gradientColors(new THREE.BoxGeometry(0.15, 0.02, 0.14).translate(x, 0.045, 0), PALETTE.metal.ironDark, PALETTE.metal.ironDark).toNonIndexed();
    return mergeGeometries([wood, plate(-0.32), plate(0.32)])!;
  });
  const ballastGeo = sharedGeometry('track-ballast', () => new THREE.BoxGeometry(1.3, 0.05, 1));
  for (let i = 0; i < route.length - 1; i++) {
    const [ax, az] = route[i], [bx, bz] = route[i + 1];
    const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
    const seg = new THREE.Group();
    const ya = railY(ax, az), yb = railY(bx, bz);
    seg.position.set((ax + bx) / 2, (ya + yb) / 2 + 0.02, (az + bz) / 2);
    seg.rotation.order = 'YXZ'; seg.rotation.y = ang; seg.rotation.x = -Math.atan2(yb - ya, len || 1);
    const bl = mesh(ballastGeo, ballast, 0, 0.0, 0); bl.scale.z = len + 0.1; bl.receiveShadow = true; seg.add(bl);
    for (const s of [-0.32, 0.32]) {
      const r = mesh(railGeo, rail, s, 0.1, 0);
      r.scale.z = len + (i === 0 || i === route.length - 2 ? 0.1 : 0.02);
      seg.add(r);
    }
    const n = Math.floor(len / 0.7);
    const inst = new THREE.InstancedMesh(sleeperGeo, sleeper, n);
    const d = new THREE.Object3D();
    for (let k = 0; k < n; k++) { d.position.set(0, 0.04, -len / 2 + (k + 0.5) * (len / n)); d.updateMatrix(); inst.setMatrixAt(k, d.matrix); }
    inst.receiveShadow = true;
    seg.add(inst);
    g.add(seg);
  }
  addCrossings(g, route);
  addTrestle(g, route); addPortals(g, route);
  return g;
}
/** Ahşap estakat: ray zeminden yükseldiği yerde (yarık köprüsü, göl yokuşu) her 1.6 m'de iki direk + kiriş. */
function addTrestle(g: THREE.Group, route: [number, number][]) {
  const wood = cmat(PALETTE.wood.oakDark, { roughness: ROUGHNESS.matte });
  const post = sharedGeometry('trestle-post', () => new THREE.BoxGeometry(0.16, 1, 0.16)), beam = sharedGeometry('trestle-beam', () => new THREE.BoxGeometry(1.4, 0.12, 0.14));
  let carry = 0;
  for (let i = 0; i < route.length - 1; i++) {
    const [ax, az] = route[i], [bx, bz] = route[i + 1], len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
    for (let s = carry; s < len; s += 1.6) {
      const x = ax + ((bx - ax) * s) / len, z = az + ((bz - az) * s) / len, top = railY(x, z) - 0.03, gh = Math.max(groundH(x, z), WATER_Y - 1.4), hh = top - gh;
      if (hh < 0.45) continue;
      const bent = new THREE.Group(); bent.position.set(x, 0, z); bent.rotation.y = ang;
      for (const sx of [-0.6, 0.6]) { const p = mesh(post, wood, sx, gh + hh / 2, 0); p.scale.y = hh; bent.add(p); }
      bent.add(mesh(beam, wood, 0, top - 0.06, 0));
      if (hh > 1.6) bent.add(mesh(beam, wood, 0, gh + hh * 0.45, 0));
      g.add(bent);
    }
    carry = (carry + Math.ceil((len - carry) / 1.6) * 1.6) - len;
  }
}
/** Tünel ağzı: ray arazinin TUNNEL_D altına girdiği/çıktığı yerde taş kemer + karanlık ağız (vagon kayaya girer). */
function addPortals(g: THREE.Group, route: [number, number][]) {
  const stone = cmat(0x8f8173, { roughness: ROUGHNESS.matte }), key = cmat(0x7a6d60, { roughness: ROUGHNESS.matte }), beamM = cmat(PALETTE.wood.oakDark, { roughness: ROUGHNESS.matte }), dark = new THREE.MeshBasicMaterial({ color: 0x050404, side: THREE.DoubleSide, fog: false });
  // kemerli ağız: iki ayak + yarım daire taş blokları (kilit taşı koyu) + içte ahşap destek çerçevesi
  const post = sharedGeometry('portal-post', () => new THREE.BoxGeometry(0.75, 2.2, 1)), vous = sharedGeometry('portal-voussoir', () => new THREE.BoxGeometry(0.62, 0.75, 1.05));
  const hole = sharedGeometry('portal-hole', () => { const s = new THREE.Shape(); s.moveTo(-1.18, 0); s.lineTo(-1.18, 2.2); s.absarc(0, 2.2, 1.18, Math.PI, 0, true); s.lineTo(1.18, 0); s.lineTo(-1.18, 0); return new THREE.ShapeGeometry(s, 12); });
  const beam = sharedGeometry('portal-beam', () => new THREE.BoxGeometry(0.18, 2.3, 0.18)), cap = sharedGeometry('portal-cap', () => new THREE.BoxGeometry(2.3, 0.18, 0.2));
  const inT = (x: number, z: number) => (z < -60 || x > 64) && groundH(x, z) - railY(x, z) > TUNNEL_D - 0.6;
  let prev: boolean | null = null;
  for (let i = 0; i < route.length - 1; i++) {
    const [ax, az] = route[i], [bx, bz] = route[i + 1], len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
    for (let s = 0; s < len; s += 0.25) {
      const x = ax + ((bx - ax) * s) / len, z = az + ((bz - az) * s) / len, t = inT(x, z);
      if (prev !== null && t !== prev) {
        const y = railY(x, z), p = new THREE.Group(); p.position.set(x, y, z); p.rotation.y = ang + (t ? 0 : Math.PI); p.translateZ(-1.8); p.position.y = railY(p.position.x, p.position.z); // ağız tünelin dışına bakar; kaya yüzünün 1.8 m önünde (panelin önüne arazi çıkmaz)
        p.add(mesh(post, stone, -1.55, 1.1, 0.2), mesh(post, stone, 1.55, 1.1, 0.2));
        for (let k = 0; k <= 8; k++) { const a = Math.PI * (k / 8), v = mesh(vous, k === 4 ? key : stone, Math.cos(a) * 1.55, 2.2 + Math.sin(a) * 1.55, 0.2); v.rotation.z = a - Math.PI / 2; p.add(v); }
        p.add(mesh(beam, beamM, -1.05, 1.15, 0.55), mesh(beam, beamM, 1.05, 1.15, 0.55), mesh(cap, beamM, 0, 2.3, 0.55));
        const hl = mesh(hole, dark, 0, 0, -0.05); hl.rotation.y = Math.PI; hl.renderOrder = 1; p.add(hl); // kemerin içinde, arkasındaki kaya yüzünün önünde: vagon karanlığa girer/karanlıktan çıkar
        g.add(p);
      }
      prev = t;
    }
  }
}
function addCrossings(g: THREE.Group, route: [number, number][]) {
  // hemzemin geçit: yol genişliği boyunca raylar arası ve çevresi tahta kaplama
  const plankGeo = sharedGeometry('track-plank', () => new THREE.BoxGeometry(1.5, 0.06, 0.2));
  const plank = std(PALETTE.wood.oak, { map: getTexture('pier', 1, 1) });
  for (const c of roadCrossings(route)) {
    const n = Math.ceil((c.len + 0.4) / 0.26);
    const dk = new THREE.Group();
    dk.position.set(c.x, groundH(c.x, c.z) + 0.065, c.z);
    dk.rotation.y = c.ang;
    for (let k = 0; k < n; k++) { const p = mesh(plankGeo, plank, 0, 0, -(n - 1) * 0.13 + k * 0.26); p.receiveShadow = true; dk.add(p); }
    g.add(dk);
  }
}
const IRON = PALETTE.metal.ironDark, STEEL = PALETTE.metal.slate;
const ICE = 0xdfeaf0;
/** Küçük balık kasası (vagon yükü): tahta gövde + buz + balık. */
function crateLoad(x: number, y: number, z: number, withFish: boolean, ang = 0) {
  const c = new THREE.Group();
  c.add(cbox(0.4, 0.3, 0.5, PALETTE.wood.cedar), cbox(0.34, 0.02, 0.44, ICE, 0, 0.15, 0), cbox(0.42, 0.04, 0.05, PALETTE.wood.oakDark, 0, 0.1, 0.2), cbox(0.42, 0.04, 0.05, PALETTE.wood.oakDark, 0, 0.1, -0.2), cbox(0.05, 0.31, 0.52, PALETTE.wood.oakDark, 0.19, 0, 0), cbox(0.05, 0.31, 0.52, PALETTE.wood.oakDark, -0.19, 0, 0));
  if (withFish) for (const dz of [-0.1, 0.12]) { const f = fishPiece(0.12, CRATE_FISH[(dz > 0 ? 1 : 0)], 0, 0.19, dz); f.rotation.y = 1.5 + dz * 3; c.add(f); }
  c.position.set(x, y, z); c.rotation.y = ang;
  return c;
}
export function makeCart(): { group: THREE.Group; load: THREE.Object3D } {
  const glb = glbModel('makeCart_vagon');
  if (!glb) return makeCartCode();
  const g = new THREE.Group(), inner = glb.children[0];
  inner.rotation.y = Math.PI / 2; inner.scale.multiplyScalar(0.86); // boy 1,7 m, tekerler 0,64 m ray açıklığında
  g.add(glb); shadows(g, true, false);
  return { group: g, load: new THREE.Group() }; // yük modelin içinde
}
function makeCartCode(): { group: THREE.Group; load: THREE.Object3D } {
  const g = new THREE.Group();
  const plank = [PALETTE.wood.timber, PALETTE.wood.cedar, PALETTE.wood.log], W = 0.95, Lh = 1.3;
  // şasi ve zemin (içi boş: zemin + 4 duvar)
  g.add(cbox(0.8, 0.07, 1.32, IRON, 0, 0.33, 0, METAL), cbox(0.86, 0.04, 1.2, PALETTE.wood.dark, 0, 0.4, 0, {}));
  for (let k = 0; k < 4; k++) g.add(cbox(0.2, 0.02, 1.2, plank[k % 3], -0.33 + k * 0.22, 0.425, 0));
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const y = 0.5 + i * 0.145, c = plank[(i + (s > 0 ? 1 : 0)) % 3];
    g.add(cbox(0.05, 0.135, Lh, c, s * (W / 2 - 0.025), y, 0), cbox(W - 0.1, 0.135, 0.05, c, 0, y, s * (Lh / 2 - 0.025)));
  }
  // demir çerçeve: üst kuşak, köşe/orta dikmeler, çapraz, perçinler
  for (const s of [-1, 1]) {
    g.add(cbox(0.07, 0.05, Lh + 0.04, STEEL, s * (W / 2), 0.84, 0, METAL), cbox(W + 0.04, 0.05, 0.07, STEEL, 0, 0.84, s * (Lh / 2), METAL), cbox(0.07, 0.05, Lh + 0.04, STEEL, s * (W / 2), 0.42, 0, METAL));
    for (const z of [-Lh / 2, -0.22, 0.22, Lh / 2]) g.add(cbox(0.07, 0.46, 0.07, STEEL, s * (W / 2), 0.62, z, METAL));
    const br = cbox(0.03, 0.04, 0.8, STEEL, s * (W / 2 + 0.01), 0.62, 0.0, METAL); br.rotation.x = s * 0.6; g.add(br);
    for (let k = 0; k < 6; k++) g.add(cbox(0.03, 0.03, 0.03, IRON, s * (W / 2 + 0.03), 0.84, -0.6 + k * 0.24));
  }
  // tampon ve çeki
  for (const s of [-1, 1]) {
    for (const x of [-0.25, 0.25]) g.add(mesh(sharedGeometry('buffer', () => new THREE.CylinderGeometry(0.05, 0.05, 0.14, 8).rotateX(Math.PI / 2)), cmat(IRON, METAL), x, 0.4, s * (Lh / 2 + 0.1)), cbox(0.05, 0.05, 0.1, IRON, x, 0.4, s * (Lh / 2 + 0.03)));
    g.add(cbox(0.06, 0.06, 0.12, IRON, 0, 0.3, s * (Lh / 2 + 0.06)));
  }
  // dingil + flanşlı tekerlekler
  for (const z of [-0.42, 0.42]) {
    g.add(mesh(sharedGeometry('axle', () => new THREE.CylinderGeometry(0.025, 0.025, 0.86, 6).rotateZ(Math.PI / 2)), cmat(IRON), 0, 0.19, z));
    for (const s of [-1, 1]) {
      g.add(makeWheel(0.19, s * 0.44, 0.19, z));
      g.add(mesh(sharedGeometry('flange', () => new THREE.CylinderGeometry(0.2, 0.2, 0.025, 10).rotateZ(Math.PI / 2)), cmat(IRON, METAL), s * 0.395, 0.19, z));
    }
  }
  // yük: üst üste balık kasaları + halat (kasa kutuları zeminden başlar)
  const load = new THREE.Group();
  for (const [x, z] of [[-0.2, -0.3], [0.2, -0.3], [-0.2, 0.3], [0.2, 0.3]]) load.add(crateLoad(x, 0.57, z, false));
  for (const z of [-0.3, 0.3]) load.add(crateLoad(0, 0.87, z, true, z * 0.2));
  load.add(cbox(0.03, 0.03, 1.1, PALETTE.accent.rope, 0.12, 1.04, 0), cbox(0.9, 0.03, 0.03, PALETTE.accent.rope, 0, 1.03, 0.05), cbox(0.03, 0.5, 0.03, PALETTE.accent.rope, 0.42, 0.7, 0.0));
  g.add(load);
  shadows(g, true, false);
  return { group: g, load };
}
export function makeWheelbarrow(): THREE.Group {
  return swapFit(makeWheelbarrowCode(), glbModel('makeWheelbarrow'), 'width') as ReturnType<typeof makeWheelbarrowCode>;
}
function makeWheelbarrowCode(): THREE.Group {
  const g = new THREE.Group();
  const wood = getTexture('pier', 1, 1);
  g.add(box(0.6, 0.3, 0.8, PALETTE.wood.log, 0, 0.5, 0.5, { map: wood }), box(0.05, 0.05, 1.5, PALETTE.wood.dark, -0.28, 0.5, -0.1, { map: wood }), box(0.05, 0.05, 1.5, PALETTE.wood.dark, 0.28, 0.5, -0.1, { map: wood }));
  g.add(box(0.64, 0.05, 0.84, PALETTE.wood.oakDark, 0, 0.66, 0.5), box(0.5, 0.04, 0.06, PALETTE.metal.ironDark, 0, 0.36, 0.5, METAL), cyl(0.03, 0.03, 0.2, PALETTE.wood.charred, -0.28, 0.5, -0.88, 6, {}).rotateZ(Math.PI / 2), cyl(0.03, 0.03, 0.2, PALETTE.wood.charred, 0.28, 0.5, -0.88, 6, {}).rotateZ(Math.PI / 2));
  for (const s of [-1, 1]) g.add(box(0.05, 0.5, 0.05, PALETTE.wood.dark, s * 0.28, 0.25, -0.5, { map: wood }), box(0.05, 0.05, 0.3, PALETTE.wood.dark, s * 0.28, 0.02, -0.5, { map: wood }), box(0.04, 0.04, 0.35, PALETTE.metal.ironDark, s * 0.17, 0.2, 0.95, METAL));
  g.add(makeWheel(0.2, 0, 0.2, 0.95));
  g.add(fishPiece(0.14, CRATE_FISH[0], 0, 0.72, 0.5), fishPiece(0.13, CRATE_FISH[1], 0.12, 0.7, 0.3));
  return shadows(g, true, false) as THREE.Group;
}
/** Ayıklayıcı: ray kavşağında yönlendirme kutusu. */
export function makeSorter(): THREE.Group {
  return swapFit(makeSorterCode(), glbModel('makeSorter'), 'width') as ReturnType<typeof makeSorterCode>;
}
function makeSorterCode(): THREE.Group {
  const g = new THREE.Group();
  g.add(
    box(0.85, 0.75, 0.65, PALETTE.metal.gunmetal, 0, 0.38, 0, { metalness: 0.6, roughness: ROUGHNESS.metalBrushed }),
    box(0.95, 0.1, 0.75, PALETTE.metal.ironDark, 0, 0.78, 0, { metalness: 0.7, roughness: ROUGHNESS.metalBrushed }),
    cyl(0.05, 0.05, 0.45, PALETTE.metal.iron, -0.2, 0.98, 0.1, 8, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }),
    ball(0.08, PALETTE.accent.red, -0.2, 1.22, 0.1),
    cyl(0.05, 0.05, 0.35, PALETTE.metal.iron, 0.2, 0.93, -0.1, 8, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }),
    ball(0.08, PALETTE.accent.signalGreen, 0.2, 1.12, -0.1),
    mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), lampGlass, 0, 0.92, 0.26),
    box(0.9, 0.05, 0.7, PALETTE.metal.ironDark, 0, 0.03, 0, METAL), box(0.7, 0.05, 0.03, PALETTE.accent.red, 0, 0.55, 0.33), box(0.7, 0.05, 0.03, PALETTE.accent.signalGreen, 0, 0.45, 0.33),
    gearMesh(0.14, 8, PALETTE.metal.brass, -0.2, 0.3, 0.325, 0.03),
  );
  for (const x of [-0.25, 0.25]) { const r = box(0.3, 0.04, 0.5, PALETTE.metal.slate, x, 0.2, 0.55, METAL); r.rotation.x = 0.35; g.add(r, box(0.34, 0.06, 0.04, PALETTE.metal.ironDark, x, 0.3, 0.33, METAL)); }
  for (const [x, z] of [[-0.4, -0.3], [0.4, -0.3], [-0.4, 0.3], [0.4, 0.3]]) g.add(box(0.05, 0.05, 0.05, PALETTE.metal.steel, x, 0.72, z, METAL));
  return shadows(g) as THREE.Group;
}
/** Boru: dikey gövde + dirsek + yatay uç. */
function pipeElbow(x: number, y: number, z: number, h: number, dir: number, color: number = PALETTE.metal.iron) {
  const g = new THREE.Group();
  g.add(mesh(sharedGeometry(`pipe:${h}`, () => new THREE.CylinderGeometry(0.06, 0.06, h, 8)), cmat(color, METAL), 0, h / 2, 0), mesh(sharedGeometry('pipe-elbow', () => new THREE.TorusGeometry(0.1, 0.06, 6, 8, Math.PI / 2)), cmat(color, METAL), dir * 0.1, h, 0).rotateZ(dir > 0 ? Math.PI / 2 : 0), mesh(sharedGeometry('pipe-end', () => new THREE.CylinderGeometry(0.07, 0.07, 0.2, 8).rotateZ(Math.PI / 2)), cmat(color, METAL), dir * 0.28, h + 0.1, 0));
  g.position.set(x, y, z);
  return g;
}
const gauge = (x: number, y: number, z: number, r = 0.08) => {
  const g = new THREE.Group();
  g.add(mesh(sharedGeometry(`gauge-r:${r}`, () => new THREE.CylinderGeometry(r * 1.2, r * 1.2, 0.03, 12).rotateX(Math.PI / 2)), cmat(PALETTE.metal.brass, METAL)), mesh(sharedGeometry(`gauge-f:${r}`, () => new THREE.CylinderGeometry(r, r, 0.03, 12).rotateX(Math.PI / 2)), cmat(PALETTE.wall.cream), 0, 0, 0.008), cbox(0.012, r * 1.4, 0.01, PALETTE.accent.red, 0, 0, 0.03));
  g.children[2].rotation.z = 0.6;
  g.position.set(x, y, z);
  return g;
};
/** Soyma makinesi: seviye arttıkça gövde ve dişli ayrıntısı artar. */
export function makeMachine(lvl: number): THREE.Group {
  const t = Math.min(4, Math.floor((Math.max(1, lvl) - 1) / 10));
  return swapFit(makeMachineCode(lvl), glbModel('makeMachine_lvl' + [1, 11, 21, 31, 31][t]), 'width') as THREE.Group;
}
function makeMachineCode(lvl: number): THREE.Group {
  const g = new THREE.Group();
  const tier = Math.min(4, Math.floor((Math.max(1, lvl) - 1) / 10));
  const bodyColor = PALETTE.accent.machineBodies[tier];
  const brass = PALETTE.metal.brass;
  g.add(
    cbox(1.1, 0.85, 0.9, bodyColor, 0, 0.43, 0, METAL),
    cbox(1.2, 0.1, 1.0, IRON, 0, 0.88, 0, METAL),
    cbox(1.2, 0.05, 1.0, IRON, 0, 0.03, 0, METAL),
    // üst gövde (kutu) ve kapak
    cbox(0.6, 0.26, 0.55, PALETTE.metal.slate, -0.2, 1.06, 0.02, METAL), cbox(0.64, 0.05, 0.59, IRON, -0.2, 1.21, 0.02, METAL),
    // ön panel: pirinç halka, dişliler, kadran, havalandırma ızgarası
    mesh(new THREE.TorusGeometry(0.18, 0.045, 6, 12), cmat(brass, METAL), 0.35, 0.65, 0.47),
    gearMesh(0.13, 8, PALETTE.metal.steel, 0.05, 0.4, 0.45),
    gearMesh(0.085, 6, brass, 0.2, 0.28, 0.45, 0.04),
    gauge(-0.32, 0.64, 0.46),
    cbox(0.04, 0.5, 0.04, IRON, -0.58, 0.45, 0.2, METAL), cbox(0.04, 0.5, 0.04, IRON, -0.58, 0.45, -0.2, METAL),
  );
  for (let k = 0; k < 4; k++) g.add(cbox(0.2, 0.025, 0.02, IRON, -0.3, 0.22 + k * 0.06, 0.455));
  for (const sx of [-1, 1]) for (const sy of [0.08, 0.8]) for (const sz of [-1, 1]) g.add(cbox(0.04, 0.04, 0.04, PALETTE.metal.steel, sx * 0.56, sy, sz * 0.43, METAL));
  for (let k = 0; k < 5; k++) g.add(cbox(0.03, 0.03, 0.03, PALETTE.metal.steel, -0.5 + k * 0.25, 0.84, 0.46, METAL));
  g.add(mesh(sharedGeometry('machine-chimney', () => new THREE.CylinderGeometry(0.08, 0.1, 0.4, 8)), cmat(IRON, METAL), 0.3, 1.1, -0.2), cbox(0.2, 0.04, 0.2, IRON, 0.3, 0.95, -0.2, METAL));
  if (tier >= 1) g.add(pipeElbow(-0.2, 1.23, 0.0, 0.25, 1));
  if (tier >= 2) g.add(mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), glowMat(PALETTE.glow.machineGreen, PALETTE.glow.machineGreenEmissive), 0.38, 1.0, 0.3), gauge(0.0, 1.0, 0.31, 0.06));
  if (tier >= 3) { g.add(makeWheel(0.17, 0.62, 0.55, -0.1, brass), pipeElbow(0.45, 0.0, 0.4, 0.5, 1), gearMesh(0.1, 6, brass, 0.42, 0.7, 0.45, 0.04)); }
  if (tier >= 4) g.add(cbox(1.14, 0.04, 0.94, brass, 0, 0.6, 0, METAL), cbox(1.14, 0.04, 0.94, brass, 0, 0.2, 0, METAL), mesh(sharedGeometry('machine-chimney', () => new THREE.CylinderGeometry(0.08, 0.1, 0.4, 8)), cmat(IRON, METAL), 0.1, 1.15, -0.25));
  return shadows(g) as THREE.Group;
}

export { KULUBE_ROOFS, KULUBE_WALLS, makeBuilding, makePlot } from './buildings';
