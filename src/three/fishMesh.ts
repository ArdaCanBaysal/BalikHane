// Kodla üretilen low-poly balık modelleri. Balık +X'e bakar, boyu ~1 birimdir.
import * as THREE from 'three';
import { glbModel } from './glbModels';
import { isSharedGeometry } from './primitives';
import { SIZES } from '../data/balance';
import { fishByLevel, type FishShape } from '../data/fish';

const SHAPES: Record<FishShape, { h: number; t: number; tail: number }> = {
  ince: { h: 0.11, t: 0.07, tail: 0.2 },
  klasik: { h: 0.16, t: 0.09, tail: 0.24 },
  yuvarlak: { h: 0.25, t: 0.09, tail: 0.22 },
  yassi: { h: 0.3, t: 0.045, tail: 0.15 },
  uzun: { h: 0.08, t: 0.06, tail: 0.17 },
  iri: { h: 0.23, t: 0.15, tail: 0.28 },
  yilan: { h: 0.055, t: 0.05, tail: 0.1 },
  ahtapot: { h: 0.24, t: 0.2, tail: 0 },
  kalamar: { h: 0.13, t: 0.12, tail: 0 },
};
type TailKind = 'fork' | 'lunate' | 'fan' | 'ribbon';
type DorsalKind = 'std' | 'spiky' | 'round' | 'long';
const FINS: Record<FishShape, { tail: TailKind; dorsal: DorsalKind }> = {
  ince: { tail: 'lunate', dorsal: 'std' },
  klasik: { tail: 'fork', dorsal: 'spiky' },
  yuvarlak: { tail: 'fan', dorsal: 'round' },
  yassi: { tail: 'fan', dorsal: 'long' },
  uzun: { tail: 'fork', dorsal: 'long' },
  iri: { tail: 'fan', dorsal: 'round' },
  yilan: { tail: 'ribbon', dorsal: 'long' },
  ahtapot: { tail: 'fan', dorsal: 'std' },
  kalamar: { tail: 'fan', dorsal: 'std' },
};
const BILL = new Set(['kilic', 'yelken', 'marlin', 'zargana']);
const BIG_FIN = new Set(['yelken', 'camgoz', 'kirlangic']);
const FLESH = new THREE.Color(0xf1ecf2); // soyulmuş balık: sedefli beyaz
const BARBEL = new Set(['sazan', 'yayin']);
const FINLETS = new Set(['uskumru', 'palamut', 'lufer', 'torik', 'akya', 'orkinos']);
const SNOUT = new Set(['kilkuyruk', 'yilanbaligi', 'engerek', 'kurek']);

interface FishData { geo: THREE.BufferGeometry; ny: Float32Array; pat: Float32Array; jit: Float32Array; sheen: boolean; back: THREE.Color; mid: THREE.Color; belly: THREE.Color }

// --- Hunyuan balıkları: 11 gövde; tür rengi (hue) doygun yerlere bindirilir, göz ve karın kendi renginde kalır ---
const GLB_OF: Record<FishShape, string> = {
  ince: 'iskele_L5_sardalya', klasik: 'kayalik_koy_L25_levrek', yuvarlak: 'gol_L15_sazan', yassi: 'gol_L15_sazan', uzun: 'patron_iskele_L10_koca_zargana',
  iri: 'patron_acik_deniz_L40_dev_orkinos', yilan: 'derin_cukur_L45_kilkuyruk', ahtapot: 'patron_kayalik_koy_L30_koy_ahtapotu', kalamar: 'patron_derin_cukur_L50_dev_kalamar',
};
const GLB_ID: Record<string, string> = { sazan: 'gol_L15_sazan', yayin: 'patron_gol_L20_ulu_yayin', akya: 'acik_deniz_L35_akya', palamut: 'acik_deniz_L35_akya', torik: 'acik_deniz_L35_akya', uskumru: 'acik_deniz_L35_akya', lufer: 'acik_deniz_L35_akya', fener: 'gol_L15_sazan', aybaligi: 'gol_L15_sazan' };
const OWN = new Set(['sardalya', 'sazan', 'levrek', 'akya', 'kilkuyruk', 'zargana', 'yayin', 'ahtapot', 'orkinos', 'devkalamar']); // kendi modeli var: renk değişmez
interface Skin { uScr: { value: number } }
function makeGlbFish(level: number, z: number, cleaned: boolean, quirk: number): THREE.Group | null {
  const def = fishByLevel(level), gold = z === 3, src = glbModel(GLB_ID[def.id] ?? GLB_OF[def.shape]);
  if (!src) return null;
  const g = new THREE.Group(), inner = src.children[0], sh = SHAPES[def.shape];
  src.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(src), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), k = 1.04 / s.x;
  const flat = def.shape === 'yassi' ? new THREE.Vector3(1, 1.15, 0.45) : new THREE.Vector3(1, 1, 1);
  const hold = new THREE.Group(); hold.add(src); src.position.copy(c).negate();
  hold.scale.set(k * flat.x, k * flat.y, k * flat.z); g.add(hold);
  const u = { uScr: { value: 0 }, uTint: { value: new THREE.Color().setHSL((gold ? 44 : def.hue) / 360, gold ? 0.95 : 0.55, 0.5) }, uAmt: { value: gold ? 1 : OWN.has(def.id) ? 0 : 0.85 }, uFlesh: { value: FLESH } };
  inner.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mt = (m.material as THREE.MeshStandardMaterial).clone();
    mt.roughness = gold ? 0.3 : 0.45; mt.metalness = gold ? 0.5 : 0.05;
    if (gold) { mt.emissive.set(0x6a4200); mt.emissiveIntensity = 0.35; }
    mt.onBeforeCompile = (shd) => {
      Object.assign(shd.uniforms, u);
      shd.fragmentShader = shd.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uScr; uniform float uAmt; uniform vec3 uTint; uniform vec3 uFlesh;')
        .replace('#include <map_fragment>', `#include <map_fragment>
        { float mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), mn = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
          float sat = smoothstep(0.08, 0.35, (mx - mn) / max(mx, 0.001)), lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          diffuseColor.rgb = mix(diffuseColor.rgb, uTint * (0.25 + lum * 1.9), sat * uAmt);
          diffuseColor.rgb = mix(diffuseColor.rgb, uFlesh * (0.7 + lum * 0.45), uScr * 0.88 * smoothstep(0.02, 0.12, lum)); }`);
    };
    mt.customProgramCacheKey = () => 'glb-balik';
    m.material = mt; m.castShadow = true;
  });
  if (quirk && quirk !== 6) addQuirk(g, quirk, sh, Math.min(0.045, 0.02 + sh.h * 0.12));
  g.userData.skin = { uScr: u.uScr } satisfies Skin;
  setScrape(g, cleaned ? 1 : 0);
  return g;
}

/** z: boy indisi (0 normal, 1 iri, 2 dev, 3 altın). */
export function makeFish(level: number, z: number, cleaned = false, quirk = 0): THREE.Group {
  const real = makeGlbFish(level, z, cleaned, quirk);
  if (real) return real;
  const def = fishByLevel(level);
  const sh = SHAPES[def.shape];
  const gold = z === 3;
  const ceph = def.shape === 'ahtapot' || def.shape === 'kalamar';
  const hue = (gold ? 46 : def.hue) / 360;
  const back = new THREE.Color().setHSL(hue, gold ? 1 : 0.6, gold ? 0.42 : 0.24);
  const mid = new THREE.Color().setHSL(hue, gold ? 1 : 0.5, gold ? 0.55 : 0.42);
  const belly = new THREE.Color().setHSL(hue, gold ? 0.95 : 0.3, gold ? 0.78 : 0.86);
  const g = new THREE.Group();

  // gövde: kuyruğa doğru incelen, burun ve solungaç hatlı küre
  let geo: THREE.BufferGeometry = new THREE.SphereGeometry(0.5, ceph ? 16 : 22, ceph ? 12 : 14);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const ny = new Float32Array(pos.count);
  const pat = new Float32Array(pos.count); // desen: 1 = koyu leke/çizgi
  const kind = level % 3;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const f = x < 0 ? 1 - 0.78 * Math.pow(-x / 0.5, 1.32) : 1 - 0.36 * Math.pow(x / 0.5, 1.85);
    const gill = !ceph && x > 0.14 && x < 0.24 ? 1.05 : 1;
    ny[i] = y * 2;
    if (kind === 1) pat[i] = y > 0.02 && Math.sin(x * 34) > 0.35 ? 1 : 0;
    else if (kind === 2) pat[i] = y > -0.05 && Math.sin(x * 47 + z * 9) * Math.sin(y * 53 + x * 11) > 0.45 ? 1 : 0;
    const wave = def.shape === 'yilan' ? Math.sin(x * 9) * 0.05 : 0;
    const cf = ceph ? 1 - 0.28 * Math.pow(Math.abs(x) / 0.5, 2) : f;
    pos.setXYZ(i, x * (ceph ? 0.55 : 0.82) + (ceph ? 0.2 : 0.08), y * cf * sh.h * 2 * gill, z * cf * sh.t * 2 * gill + wave);
  }
  // üçgenlere ayır: düz gölgeleme + her yüze küçük ton farkı = pul/faset görünümü
  const idx = geo.index!.array;
  geo = geo.toNonIndexed();
  const n3 = geo.attributes.position.count;
  const ny2 = new Float32Array(n3), pat2 = new Float32Array(n3), jit = new Float32Array(n3);
  for (let i = 0; i < n3; i++) { ny2[i] = ny[idx[i]]; pat2[i] = pat[idx[i]]; }
  for (let f = 0; f < n3 / 3; f++) {
    const r = Math.sin((f + 1) * 12.9898 + level * 78.233) * 43758.5453; // deterministik rastgele
    const j = 1 + ((r - Math.floor(r)) - 0.5) * (gold ? 0.3 : 0.16);
    jit[f * 3] = jit[f * 3 + 1] = jit[f * 3 + 2] = j;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n3 * 3), 3));
  geo.computeVertexNormals();
  const bodyMat = new THREE.MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: gold ? 0.26 : cleaned ? 0.2 : 0.32, metalness: gold ? 0.75 : cleaned ? 0.3 : 0.12,
    emissive: gold ? 0x7a4c00 : 0x000000, emissiveIntensity: gold ? 0.45 : 0,
  });
  g.add(new THREE.Mesh(geo, bodyMat));

  const finCol = cleaned ? back.clone().lerp(FLESH, 0.6) : back.clone().lerp(mid, 0.2).multiplyScalar(0.9);
  const finMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, roughness: gold ? 0.35 : 0.6, metalness: gold ? 0.6 : 0.05,
    emissive: gold ? 0x6a4200 : 0x000000, emissiveIntensity: gold ? 0.25 : 0,
  });
  const finTip = finCol.clone().lerp(belly, cleaned ? 0.1 : 0.12);
  // kalın (ekstrüde, pahlı) yüzgeç; tabandan uca renk geçişi. smooth: köşeleri yumuşatır.
  const fin = (pts: [number, number][], x: number, y: number, z = 0, rx = 0, smooth = false, depth = 0.014) => {
    const v = smooth
      ? new THREE.CatmullRomCurve3(pts.map(([px, py]) => new THREE.Vector3(px, py, 0)), true, 'centripetal').getPoints(pts.length * 5).map((p) => new THREE.Vector2(p.x, p.y))
      : pts.map(([px, py]) => new THREE.Vector2(px, py));
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(v), { depth, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 1 });
    geo.translate(0, 0, -depth / 2);
    const gp = geo.attributes.position as THREE.BufferAttribute;
    let md = 0.001;
    for (let i = 0; i < gp.count; i++) md = Math.max(md, Math.hypot(gp.getX(i), gp.getY(i)));
    const cols = new Float32Array(gp.count * 3), c = new THREE.Color();
    for (let i = 0; i < gp.count; i++) {
      c.copy(finCol).lerp(finTip, Math.min(1, Math.hypot(gp.getX(i), gp.getY(i)) / md));
      cols.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const m = new THREE.Mesh(geo, finMat);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    g.add(m);
  };
  if (ceph) {
    // kollar: gövdenin arkasından sarkan sekiz kol ve manto yakası
    const armMat = new THREE.MeshStandardMaterial({ color: finCol, roughness: 0.4 });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(sh.t * 0.88, 0.024, 6, 16), armMat);
    collar.rotation.y = Math.PI / 2;
    collar.scale.set(1, sh.h / Math.max(0.01, sh.t), 1);
    collar.position.set(-0.02, 0, 0);
    g.add(collar);
    // kollar: kıvrımlı, uca doğru incelen borular
    const tentLen = def.shape === 'kalamar' ? 0.46 : 0.4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, cy = Math.cos(a), sz = Math.sin(a), sw = (i % 2 ? 1 : -1) * 0.05;
      const x0 = -0.06, y0 = cy * sh.h * 0.5, z0 = sz * sh.t * 0.6;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x0, y0, z0),
        new THREE.Vector3(x0 - tentLen * 0.35, y0 * 1.25 + sw * 0.4, z0 * 1.3),
        new THREE.Vector3(x0 - tentLen * 0.7, y0 * 1.1 - 0.03 - sw, z0 * 1.5 + sw),
        new THREE.Vector3(x0 - tentLen, y0 * 0.7 - 0.05 + sw * 0.6, z0 * 1.4 - sw),
      ]);
      const tube = new THREE.TubeGeometry(curve, 8, 0.055, 5, false);
      const tp = tube.attributes.position as THREE.BufferAttribute, ring = 6;
      for (let k = 0; k < tp.count; k++) {
        const seg = Math.floor(k / ring), f = 1 - 0.85 * (seg / 8), cp = curve.getPoint(Math.min(1, seg / 8));
        tp.setXYZ(k, cp.x + (tp.getX(k) - cp.x) * f, cp.y + (tp.getY(k) - cp.y) * f, cp.z + (tp.getZ(k) - cp.z) * f);
      }
      tube.computeVertexNormals();
      g.add(new THREE.Mesh(tube, armMat));
    }
    if (def.shape === 'kalamar') fin([[0, 0], [0.12, 0.15], [0.26, 0], [0.12, -0.15]], 0.3, 0, 0, Math.PI / 2, false, 0.03);
  } else {
    const th = sh.h * 1.3, tl = sh.tail, fk = { ...FINS[def.shape] };
    if (FINLETS.has(def.id)) fk.tail = 'lunate';
    const big = BIG_FIN.has(def.id) || def.boss;
    const dh = sh.h * (big ? 1.95 : 0.8) + 0.05;
    if (fk.tail === 'fork') fin([[0.05, 0], [-tl * 0.5, th * 0.5], [-tl, th], [-tl * 0.7, th * 0.25], [-tl * 0.6, 0], [-tl * 0.7, -th * 0.25], [-tl, -th], [-tl * 0.5, -th * 0.5]], -0.32, 0);
    else if (fk.tail === 'lunate') fin([[0.05, 0], [-tl * 0.3, th * 0.35], [-tl * 0.9, th * 1.3], [-tl * 0.75, th * 0.4], [-tl * 0.58, 0], [-tl * 0.75, -th * 0.4], [-tl * 0.9, -th * 1.3], [-tl * 0.3, -th * 0.35]], -0.32, 0);
    else if (fk.tail === 'fan') fin([[0.05, 0], [-tl * 0.35, th * 0.55], [-tl * 0.85, th * 0.8], [-tl, 0], [-tl * 0.85, -th * 0.8], [-tl * 0.35, -th * 0.55]], -0.32, 0, 0, 0, true);
    else fin([[0.05, 0], [-tl * 0.5, th * 0.7], [-tl * 1.5, 0], [-tl * 0.5, -th * 0.7]], -0.32, 0, 0, 0, true);
    if (fk.dorsal === 'spiky') fin([[-0.2, 0], [-0.13, dh], [-0.07, dh * 0.5], [-0.01, dh * 0.85], [0.05, dh * 0.42], [0.12, dh * 0.55], [0.24, 0]], 0.02, sh.h * 0.86);
    else if (fk.dorsal === 'round') fin([[-0.2, 0], [-0.13, dh * 0.8], [0.04, dh], [0.19, dh * 0.5], [0.24, 0]], 0.02, sh.h * 0.86, 0, 0, true);
    else if (fk.dorsal === 'long') fin([[-0.3, 0], [-0.26, dh * 0.6], [-0.02, dh * 0.75], [0.2, dh * 0.5], [0.27, 0]], 0.02, sh.h * 0.86, 0, 0, true);
    else fin([[-0.2, 0], [-0.15, dh * 0.82], [0.0, dh], [0.11, dh * 0.55], [0.24, 0]], 0.02, sh.h * 0.86); // sırt
    fin([[-0.14, 0], [-0.11, -sh.h * 0.48], [0.02, -sh.h * 0.32], [0.09, 0]], -0.08, -sh.h * 0.8); // karın
    fin([[-0.08, 0], [-0.12, -sh.h * 0.35], [-0.02, -sh.h * 0.25], [0.03, 0]], -0.2, -sh.h * 0.55); // anüs yüzgeci
    // göğüs yüzgeçleri: yuvarlak yaprak
    fin([[0, 0], [-0.08, 0.06], [-0.17, 0.03], [-0.15, -0.05], [-0.06, -0.07]], 0.16, -sh.h * 0.2, sh.t * 0.88, 0.5, true, 0.01);
    fin([[0, 0], [-0.08, 0.06], [-0.17, 0.03], [-0.15, -0.05], [-0.06, -0.07]], 0.16, -sh.h * 0.2, -sh.t * 0.88, -0.5, true, 0.01);
    // solungaç kapağı çizgisi
    const gillMat = new THREE.MeshStandardMaterial({ color: back.clone().multiplyScalar(0.65), roughness: 0.4 });
    for (const s of [1, -1]) {
      const gArc = new THREE.Mesh(new THREE.TorusGeometry(sh.h * 0.55, 0.011, 5, 10, Math.PI * 0.7), gillMat);
      gArc.position.set(0.22, -sh.h * 0.05, s * sh.t * 0.82);
      gArc.rotation.y = s * 0.25;
      gArc.rotation.z = -Math.PI * 0.35;
      g.add(gArc);
    }
  }
  if (!ceph && FINLETS.has(def.id)) {
    for (let i = 0; i < 4; i++) {
      const fx = -0.1 - i * 0.065, fs = 0.05 - i * 0.004;
      fin([[0, 0], [-fs * 1.3, fs], [-fs * 1.8, 0]], fx, sh.h * (0.62 - i * 0.07), 0, 0, false, 0.01);
      fin([[0, 0], [-fs * 1.3, -fs], [-fs * 1.8, 0]], fx, -sh.h * (0.62 - i * 0.07), 0, 0, false, 0.01);
    }
  }
  if (BARBEL.has(def.id)) {
    const bm = new THREE.MeshStandardMaterial({ color: finCol, roughness: 0.5 });
    const long = def.id === 'yayin';
    for (const sd of [1, -1]) for (let k = 0; k < (long ? 2 : 1); k++) {
      const len = long ? 0.2 - k * 0.07 : 0.1;
      const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(0.44, -sh.h * 0.3 - k * 0.02, sd * sh.t * 0.35), new THREE.Vector3(0.53, -sh.h * 0.45, sd * (sh.t * 0.6 + len * 0.3)), new THREE.Vector3(0.5, -sh.h * 0.5 - len * 0.5, sd * (sh.t * 0.7 + len * 0.7))]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 6, 0.014, 4, false), bm));
    }
  }
  if (SNOUT.has(def.id)) {
    const sn = new THREE.Mesh(new THREE.ConeGeometry(sh.t * 0.55, 0.2, 6), new THREE.MeshStandardMaterial({ color: back, roughness: 0.4 }));
    sn.rotation.z = -Math.PI / 2; sn.position.set(0.5, -sh.h * 0.05, 0);
    g.add(sn);
  }
  if (gold) {
    const sp = new THREE.MeshStandardMaterial({ color: 0xfff2a0, emissive: 0xffe066, emissiveIntensity: 1.2, roughness: 0.3 });
    const spGeo = new THREE.OctahedronGeometry(0.018, 0);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(spGeo, sp);
      m.position.set(-0.3 + i * 0.13, sh.h * (1.35 + (i % 2) * 0.35), ((i % 3) - 1) * sh.t * 1.3);
      m.scale.setScalar(0.7 + (i % 3) * 0.4);
      g.add(m);
    }
  }
  if (BILL.has(def.id)) {
    const bill = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.36, 8), new THREE.MeshStandardMaterial({ color: back, roughness: 0.4 }));
    bill.rotation.z = -Math.PI / 2;
    bill.position.set(0.62, 0, 0);
    g.add(bill);
  }
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15 });
  const black = new THREE.MeshStandardMaterial({ color: 0x101014, roughness: 0.1 });
  const er = Math.min(0.045, 0.02 + sh.h * 0.12);
  for (const s of quirk === 6 ? [1] : [1, -1]) {
    const k = quirk === 6 ? 1.9 : 1;
    const e = new THREE.Mesh(new THREE.SphereGeometry(er * k, 12, 10), white);
    e.position.set(0.33, sh.h * 0.3, s * sh.t * 0.6);
    const p = new THREE.Mesh(new THREE.SphereGeometry(er * 0.58 * k, 10, 8), black);
    p.position.set(0.338, sh.h * 0.3, s * (sh.t * 0.6 + er * 0.62 * k));
    g.add(e, p);
  }
  if (quirk) addQuirk(g, quirk, sh, er);
  g.userData.fish = { geo, ny: ny2, pat: pat2, jit, sheen: cleaned || gold, back, mid, belly } satisfies FishData;
  setScrape(g, cleaned ? 1 : 0);
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

/** Garip balık aksesuarları (indis: data/quirks.ts). Balık +X'e bakar; yüz yarı çapı sh.t, gövde yarı yüksekliği sh.h. */
function addQuirk(g: THREE.Group, q: number, sh: { h: number; t: number }, er: number) {
  const mat = (c: number, o: { metalness?: number; emissive?: number; emissiveIntensity?: number } = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o;
  };
  if (q === 7) { // sedefli: sırtta inci dizisi
    const m = mat(0xf3e9f2, { metalness: 0.2, emissive: 0xbfa8d8, emissiveIntensity: 0.35 });
    for (let i = 0; i < 5; i++) for (const s of [1, -1]) add(new THREE.SphereGeometry(0.019 - Math.abs(i - 2) * 0.003, 7, 5), m, 0.24 - i * 0.11, sh.h * (0.62 - Math.abs(i - 1.5) * 0.1), s * sh.t * 0.55);
  } else if (q === 1) { // bıyık: iki kıvrık kol
    const m = mat(0x15110d);
    for (const s of [1, -1]) {
      add(new THREE.TorusGeometry(0.06, 0.011, 5, 10, Math.PI * 1.15), m, 0.46, -sh.h * 0.16, s * 0.065, 0, 0, s > 0 ? 0.4 : 0.4);
      add(new THREE.CylinderGeometry(0.011, 0.011, 0.1, 5), m, 0.455, -sh.h * 0.1, s * 0.025, Math.PI / 2, 0, 0);
    }
  } else if (q === 2) { // silindir şapka
    const m = mat(0x1d1d22);
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.018, 12), m, 0.2, sh.h * 0.93, 0, 0, 0, -0.06);
    add(new THREE.CylinderGeometry(0.062, 0.066, 0.13, 12), m, 0.2, sh.h * 0.93 + 0.07, 0, 0, 0, -0.06);
    add(new THREE.CylinderGeometry(0.067, 0.067, 0.03, 12), mat(0xb03a48), 0.2, sh.h * 0.93 + 0.03, 0, 0, 0, -0.06);
  } else if (q === 3) { // gözlük
    const m = mat(0x15110d, { metalness: 0.4 });
    for (const s of [1, -1]) add(new THREE.TorusGeometry(er * 1.9, 0.007, 6, 14), m, 0.335, sh.h * 0.3, s * (sh.t * 0.6 + er * 1.1));
    add(new THREE.CylinderGeometry(0.006, 0.006, sh.t * 1.3, 5), m, 0.4, sh.h * 0.3, 0, Math.PI / 2, 0, 0);
    for (const s of [1, -1]) add(new THREE.CylinderGeometry(0.005, 0.005, 0.2, 5), m, 0.24, sh.h * 0.3, s * (sh.t * 0.9), 0, 0, Math.PI / 2);
  } else if (q === 4) { // kravat
    const m = mat(0xc0282d);
    add(new THREE.BoxGeometry(0.05, 0.05, 0.05), m, 0.22, -sh.h * 0.72, 0);
    const blade = add(new THREE.ConeGeometry(0.05, 0.19, 4), m, 0.2, -sh.h * 0.72 - 0.11, 0, 0, Math.PI / 4, Math.PI);
    blade.scale.z = 0.5;
  } else if (q === 5) { // pırıltılı yosun
    const m = mat(0x2e9b52, { emissive: 0x0f5a28, emissiveIntensity: 0.5 });
    for (let i = 0; i < 5; i++) {
      add(new THREE.CylinderGeometry(0.008, 0.016, 0.22, 5), m, 0.26 - i * 0.12, sh.h * 0.8, (i % 2 ? 1 : -1) * sh.t * 0.3, 0.5 * (i % 2 ? 1 : -1), 0, 0.3);
      add(new THREE.IcosahedronGeometry(0.02, 0), mat(0xfff2a0, { emissive: 0xffe066, emissiveIntensity: 1 }), 0.26 - i * 0.12, sh.h * 0.8 + 0.12, (i % 2 ? 1 : -1) * sh.t * 0.5);
    }
  }
}

/** 0 = pullu, 1 = tamamen soyulmuş. */
export function setScrape(fish: THREE.Group, s: number) {
  const sk = fish.userData.skin as Skin | undefined;
  if (sk) { sk.uScr.value = Math.min(1, s); return; }
  const d = fish.userData.fish as FishData;
  const col = d.geo.attributes.color as THREE.BufferAttribute;
  const c = new THREE.Color();
  for (let i = 0; i < col.count; i++) {
    const y = d.ny[i];
    if (y > -0.05) c.copy(d.mid).lerp(d.back, Math.min(1, (y + 0.05) * 2.4));
    else c.copy(d.mid).lerp(d.belly, Math.min(1, (-0.05 - y) * 2.6));
    if (d.pat[i]) c.multiplyScalar(0.8);
    c.lerp(FLESH, Math.min(1, s) * 0.9);
    c.multiplyScalar(d.jit[i]);
    if (d.sheen && s > 0.5) c.offsetHSL((d.jit[i] - 1) * 0.5, 0.15, 0);
    col.setXYZ(i, c.r, c.g, c.b);
  }
  col.needsUpdate = true;
}

export function disposeFish(fish: THREE.Object3D) {
  fish.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry && !isSharedGeometry(m.geometry)) m.geometry.dispose();
    if (m.material) (m.material as THREE.Material).dispose();
  });
}

// --- Arayüz için küçük resimler: 3D modelden bir kez çizilip saklanır ---
let tr: THREE.WebGLRenderer | null = null;
let ts: THREE.Scene;
let tc: THREE.OrthographicCamera;
let thumbRendererFailed = false;
const thumbs = new Map<string, string>();
const fallbackThumb = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 160"><path d="M43 80c28-38 91-46 137-13l36-24v74l-36-24C134 126 71 118 43 80zm-1 0-30-29v58z" fill="#6ba6c8"/><circle cx="87" cy="69" r="5" fill="#18384a"/></svg>',
)}`;

export function fishThumb(level: number, z: number, cleaned = false): string {
  const key = `${level}|${z}|${cleaned}`;
  const hit = thumbs.get(key);
  if (hit) return hit;
  if (thumbRendererFailed) return fallbackThumb;
  let fish: THREE.Object3D | null = null;
  try {
    if (!tr) {
      tr = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      tr.setSize(256, 160);
      tr.toneMapping = THREE.ACESFilmicToneMapping;
      ts = new THREE.Scene();
      ts.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.2));
      const d = new THREE.DirectionalLight(0xffffff, 3);
      d.position.set(1, 2, 3);
      ts.add(d);
      tc = new THREE.OrthographicCamera(-0.72, 0.72, 0.45, -0.45, 0.1, 10);
      tc.position.set(0, 0.05, 3);
    }
    fish = makeFish(level, z, cleaned);
    fish.rotation.y = -0.4;
    ts.add(fish);
    tr.render(ts, tc);
    const url = tr.domElement.toDataURL('image/png');
    ts.remove(fish);
    disposeFish(fish);
    fish = null;
    thumbs.set(key, url);
    return url;
  } catch (error) {
    thumbRendererFailed = true;
    if (fish) {
      ts.remove(fish);
      disposeFish(fish);
    }
    tr?.dispose();
    tr = null;
    console.warn('Balık küçük resmi oluşturulamadı; yedek görsel kullanılıyor.', error);
    return fallbackThumb;
  }
}

export const sizeScale = (z: number) => SIZES[z].scale;
