// Yeni adaların çizimi: az köşeli arazi, bitki/kaya/mercan/buz, iskele, satıcı tezgâhı; bir de Derin Çukur sınır şamandıraları.
// Uzaktan yalnız arazi (ada başına tek çağrı) siluet olarak görünür; ayrıntı ADA_AYRINTI içine girince kurulur ve çizilir.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BOAT } from '../data/balance';
import { ADALAR, ADA_ADIM, ADA_N, ADA_PIERS, ADA_YARI, adaIzgara, tezgahYaw, type Ada } from './adalar';
import { glbModel } from './glbModels';
import { hash, noise } from './gurultu';
import { kokH, kokle } from './kokle';
import { WATER_Y, groundH, islandGrow, pierAt } from './layout';
import { instanceLods } from './lodInstances';
import { kemerGeo } from './kemer';
import { KEMER_L } from './kemerSekil';
import { EK_KAYA } from './tekneFizik';
import { adaKatman, adaMalzeme } from './adaYuzey';
import { mergeStatic } from './mergeStatic';
import { makeBench, rng } from './models';
import { makePier } from './scenery';

const ADA_AYRINTI = 330;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const boya = (g: THREE.BufferGeometry, hex: number, ust?: number) => { // köşe rengi (ust: yukarı bakan yüz rengi)
  const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); q.deleteAttribute('uv');
  const n = q.attributes.normal, c = new THREE.Color(hex), u = new THREE.Color(ust ?? hex), a = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) (n.getY(i) > 0.45 ? u : c).toArray(a, i * 3);
  q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q;
};
const mat = adaKatman(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, side: THREE.DoubleSide }), { doku: 0.55, ad: 'parca' });

function arazi(a: Ada): THREE.Mesh {
  const g = adaIzgara(a), n = ADA_N, P = new Float32Array(n * n * 3), N = new Float32Array(n * n * 3), I: number[] = [];
  const at = (i: number, j: number) => g[Math.max(0, Math.min(n - 1, j)) * n + Math.max(0, Math.min(n - 1, i))], v = V(0, 0, 0);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = (j * n + i) * 3;
    P[k] = i * ADA_ADIM - ADA_YARI; P[k + 1] = at(i, j); P[k + 2] = j * ADA_ADIM - ADA_YARI;
    v.set(at(i - 1, j) - at(i + 1, j), 2 * ADA_ADIM, at(i, j - 1) - at(i, j + 1)).normalize().toArray(N, k);
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const p = j * n + i, q = p + n, r = p + 1, t = q + 1;
    if (Math.max(g[p], g[q], g[r]) > -2.45) I.push(p, q, r); // düz dip: deniz tabanı zaten çiziliyor
    if (Math.max(g[q], g[t], g[r]) > -2.45) I.push(q, t, r);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setIndex(I);
  const m = new THREE.Mesh(geo, adaMalzeme(a.id, a.id === 'ucurum' ? 0.86 : 0.8));
  m.position.set(a.x, 0, a.z); m.receiveShadow = true; m.name = 'ada:' + a.id;
  return m;
}

// ---------- az köşeli parçalar ----------
const palmiye = () => {
  const p: THREE.BufferGeometry[] = [];
  { // gövde: tek parça, yukarı doğru kıvrılan boru; halkalar hafif boğumlu
    const g = new THREE.CylinderGeometry(0.12, 0.22, 5.4, 7, 14).translate(0, 2.7, 0), q = g.attributes.position;
    for (let k = 0; k < q.count; k++) { const y = q.getY(k), r = 1 + (Math.round(y / 0.386) % 2 ? 0.09 : -0.04); q.setXYZ(k, q.getX(k) * r + (y / 5.4) ** 2 * 1.15, y, q.getZ(k) * r); }
    p.push(boya(g, 0x97775a));
  }
  for (let i = 0; i < 8; i++) { // yaprak: ortadan kırılıp sarkan iki parça
    const g = new THREE.PlaneGeometry(0.75, 2.7, 2, 3).rotateX(-Math.PI / 2).translate(0, 0, 1.35), q = g.attributes.position;
    for (let k = 0; k < q.count; k++) { const z = q.getZ(k); q.setY(k, 0.32 * z - 0.24 * z * z - Math.abs(q.getX(k)) * 0.35); q.setX(k, q.getX(k) * (1 - 0.75 * (z / 2.7) ** 2)); }
    p.push(boya(g.rotateY((i / 8) * Math.PI * 2 + (i % 2) * 0.2).translate(1.15, 5.35, 0), i % 2 ? 0x5f9a46 : 0x74ad4e));
  }
  for (const [x, z] of [[1.0, 0.2], [1.3, -0.15]]) p.push(boya(new THREE.IcosahedronGeometry(0.17, 0).translate(x, 5.15, z), 0x7a5a3a));
  return mergeGeometries(p)!;
};
const mercan = () => mergeGeometries([0, 1, 2, 3, 4].map((i) => boya(new THREE.ConeGeometry(0.13, 0.8, 5).rotateX(Math.PI).translate(0, 0.4, 0).rotateZ((i - 2) * 0.38).rotateY(i * 1.3), 0xffffff)))!;
const kaya = () => { const g = new THREE.IcosahedronGeometry(1, 1), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const k = 0.78 + hash(Math.round(q.getX(i) * 50), Math.round(q.getY(i) * 50 + q.getZ(i) * 90)) * 0.4; q.setXYZ(i, q.getX(i) * k, q.getY(i) * k * 0.8, q.getZ(i) * k); } return boya(g, 0xffffff); };
const buzParca = () => boya(new THREE.CylinderGeometry(1, 1.15, 0.5, 6), 0xa9d3e2, 0xf4fafc);

const cimObek = () => mergeGeometries([0, 1, 2, 3, 4].map((i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.05, 0, 0, 0.05, 0, 0, 0, 0.42 + (i % 3) * 0.1, 0.12], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2)); return boya(g.rotateY(i * 1.26).translate(Math.sin(i * 1.26) * 0.1, 0, Math.cos(i * 1.26) * 0.1), 0xffffff); }))!;

interface Yer { x: number; y: number; z: number; s: number; ry: number; renk?: number; sy?: number }
function ornek(geo: THREE.BufferGeometry, yer: Yer[], cast = true): THREE.InstancedMesh | null {
  if (!yer.length) return null;
  const im = new THREE.InstancedMesh(geo, mat, yer.length), o = new THREE.Object3D(), c = new THREE.Color();
  yer.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.rotation.y = q.ry; o.scale.set(q.s, q.s * (q.sy ?? 1), q.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setHex(q.renk ?? 0xffffff)); });
  im.castShadow = cast; im.receiveShadow = true; im.computeBoundingSphere(); return im;
}
const BOY = new Map<string, number>();
/** Modelin ham yüksekliği (m): Yer.s burada hedef yükseklik olur. */
const boyu = (ad: string, o: THREE.Object3D) => { let h = BOY.get(ad); if (!h) { const p = o.position.clone(), r = o.rotation.y; o.position.set(0, 0, 0); o.rotation.y = 0; h = new THREE.Box3().setFromObject(o).getSize(V(0, 0, 0)).y || 1; o.position.copy(p); o.rotation.y = r; BOY.set(ad, h); } return h; };
/** Ana adanın modellerini adaya yerleştirir (Yer.s = metre olarak boy): malzeme adaya göre tonlanır/karlanır; LOD'lular örneklenir, kalanlar birleştirilir. */
function modeller(adlar: string[], yer: Yer[], katman: Parameters<typeof adaKatman>[1]): THREE.Group {
  const g = new THREE.Group(), M = new Map<THREE.Material, THREE.Material>();
  yer.forEach((q, i) => {
    const o = glbModel(adlar[i % adlar.length]); if (!o) return;
    o.traverse((c) => { const m = c as THREE.Mesh; if (!m.isMesh) return; const e = m.material as THREE.MeshStandardMaterial; let y = M.get(e); if (!y) { y = adaKatman(e, katman); M.set(e, y); } m.material = y; });
    o.position.set(q.x, q.y, q.z); o.rotation.y = q.ry; o.scale.setScalar(q.s / boyu(adlar[i % adlar.length], o)); if (adlar[0].startsWith('agac_')) kokle(o, undefined, Infinity); g.add(o);
  });
  g.updateMatrixWorld(true); mergeStatic(g, 40); instanceLods(g, () => false);
  return g;
}
function tezgah(a: Ada): THREE.Group {
  const g = new THREE.Group(), [tx, tz] = a.tezgah, x = a.x + tx, z = a.z + tz, k = (w: number, h: number, d: number, c: number, px: number, py: number, pz: number) => boya(new THREE.BoxGeometry(w, h, d).translate(px, py, pz), c);
  const tente = a.id === 'buzul' ? [0x4f86a8, 0xf0f4f6] : a.id === 'resif' ? [0xd9694a, 0xf6ead0] : [0x5b4a78, 0xd8c98a];
  const p = [k(3.2, 0.9, 0.9, 0x8a6646, 0, 0.45, 0), k(3.4, 0.1, 1.1, 0xb98d5e, 0, 0.95, 0), k(0.9, 0.12, 0.6, 0x9fc3cf, -0.8, 1.05, 0), k(0.7, 0.35, 0.6, 0x9a7448, 0.95, 1.17, 0)];
  for (const [px, pz] of [[-1.6, -0.9], [1.6, -0.9], [-1.6, 0.7], [1.6, 0.7]]) p.push(k(0.12, 2.5, 0.12, 0x6b4a34, px, 1.25, pz));
  for (let i = 0; i < 7; i++) p.push(boya(new THREE.BoxGeometry(0.52, 0.06, 2.3).rotateX(0.24).translate(-1.56 + i * 0.52, 2.62, -0.1), tente[i % 2]));
  // arkada küçük balıkhane kulübesi
  p.push(k(4.5, 0.7, 3.3, 0x8d8a84, 0, -0.27, -3.6)); // taş temel
  p.push(k(4.2, 2.4, 3, a.id === 'resif' ? 0xd2b58b : 0x7d5c40, 0, 1.2, -3.6), k(0.9, 1.8, 0.1, 0x4a3526, 0, 0.9, -2.07));
  for (const s of [-1, 1]) p.push(boya(new THREE.BoxGeometry(2.75, 0.14, 3.6).rotateZ(-s * 0.55).translate(s * 1.13, 3.02, -3.6), a.id === 'buzul' ? 0xe8f0f4 : a.id === 'resif' ? 0xb49a5c : 0x3f3b46));
  p.push(boya(new THREE.CylinderGeometry(0.01, 2.1, 1.3, 4, 1).scale(1, 1, 0.02).translate(0, 2.98, -2.12), 0x7d5c40));
  const m = new THREE.Mesh(mergeGeometries(p)!, mat); m.castShadow = m.receiveShadow = true; g.add(m);
  g.position.set(x, groundH(x, z), z); g.rotation.y = tezgahYaw(a);
  return g;
}
type Engel = { x: number; z: number; r: number };
/** Yapının içindeki noktaları (yerel [x, z, yarıçap]) yürüme engeli olarak yazar. */
function yapiEngeli(o: THREE.Object3D, L: [number, number, number][], engel: Engel[]) {
  const c = Math.cos(o.rotation.y), s = Math.sin(o.rotation.y);
  for (const [x, z, r] of L) engel.push({ x: o.position.x + x * c + z * s, z: o.position.z - x * s + z * c, r });
}
function ayrinti(a: Ada, engel: Engel[]): THREE.Group {
  /** Yerleşen parçayı engel olarak da yazar (k: gövde yarıçapı / ölçek). Dizleri geçmeyen taş engel olmaz. */
  const kati = (q: Yer | null, k: number, sabit = 0) => { const r = sabit || (q ? q.s * k : 0); if (q && r > 0.3) engel.push({ x: q.x, z: q.z, r }); return q; };
  const g = new THREE.Group(), rnd = rng(77 + a.x), dik = (x: number, z: number) => Math.hypot(groundH(x + 1, z) - groundH(x - 1, z), groundH(x, z + 1) - groundH(x, z - 1)) / 2;
  // yürüme alanı (iskele başı, göle giden geçit, ışıklı düzlük) ve buz kemerinin altı açık kalır: [x0, x1, z0, z1]
  const acik: Record<string, number[][]> = { buzul: [[13, 31, -4, 21], [15, 27, -48, -2], [-21, 29, -26, -14]], resif: [[-60, -36, -7, 14]], ucurum: [[-13, 19, 28, 46]] };
  const bos = (x: number, z: number) => !acik[a.id].some(([p, q, r, s]) => x - a.x > p && x - a.x < q && z - a.z > r && z - a.z < s) && !pierAt(x, z, 2.5) && Math.hypot(x - a.x - a.tezgah[0], z - a.z - a.tezgah[1]) > 6.5 && Math.hypot(x - a.x - a.soyma[0], z - a.z - a.soyma[1]) > 3.5;
  const sac = (n: number, f: (x: number, z: number, h: number) => Yer | null) => { const L: Yer[] = []; for (let t = 0; t < n * 14 && L.length < n; t++) { const x = a.x + (rnd() - 0.5) * 2 * ADA_YARI * 0.94, z = a.z + (rnd() - 0.5) * 2 * ADA_YARI * 0.94; if (!bos(x, z)) continue; const q = f(x, z, groundH(x, z)); if (q) L.push(q); } return L; };
  const ekle = (m: THREE.Object3D | null) => { if (m) g.add(m); };
  if (a.id === 'buzul') {
    g.add(modeller(['agac_cam_2'], sac(135, (x, z, h) => kati(h > 1.2 && h < 24 && dik(x, z) < 0.95 && rnd() < 0.25 + noise(x * 0.07, z * 0.07) ? { x, y: h - 0.15, z, s: 4.6 + rnd() * 4.2, ry: rnd() * 6 } : null, 0, 0.5)), { kar: 0.95, ton: 0xb9d0d2, ad: 'cam-kar' }));
    g.add(modeller(['kaya_buyuk', 'kaya_orta'], sac(40, (x, z, h) => kati(h > -0.6 && h < 12 && dik(x, z) < 0.6 ? { x, y: h - 0.35, z, s: 0.9 + rnd() * 2.4, ry: rnd() * 6 } : null, 0.42)), { kar: 0.95, ton: 0xa9b6c4, ad: 'kaya-kar' }));
    const yol = (x: number, z: number) => Math.abs(x - a.x - 3) < 11 && z > a.z - 15; // tekne yolu açık kalsın
    ekle(ornek(buzParca(), sac(70, (x, z, h) => (h < -1.9 && !yol(x, z) ? { x, y: WATER_Y + 0.02, z, s: 0.8 + rnd() * 2.6, ry: rnd() * 6, sy: 0.5 } : null)), false));
    // buz dağları: denizde birkaç iri parça
    ekle(ornek(kaya(), sac(9, (x, z, h) => { if (h >= -2.4 || yol(x, z)) return null; const s = 3 + rnd() * 4; EK_KAYA.push([x, z, s * 0.95]); return { x, y: WATER_Y + 0.3, z, s, ry: rnd() * 6, renk: 0xd9ecf4, sy: 1.1 + rnd() * 0.7 }; })));
    { // göle giden geçidin üstünde buzlu kaya kemer (ana adadaki kemerin biçimi, küçük)
      const ge = kemerGeo().clone(), rk = ge.attributes.rock, n = new Float32Array(rk.count * 3), ka = new THREE.Color(0x6b7f91), kr = new THREE.Color(0xeaf4ff), c = new THREE.Color();
      for (let i = 0; i < rk.count; i++) { c.copy(kr).lerp(ka, rk.getX(i)).toArray(n, i * 3); }
      ge.setAttribute('color', new THREE.BufferAttribute(n, 3)); ge.deleteAttribute('road'); ge.deleteAttribute('rock');
      const k = new THREE.Mesh(ge, adaKatman(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), { kar: 0.95, doku: 0.55, ad: 'kemer-buz' }));
      k.scale.setScalar(0.42); k.rotation.y = 0.05; k.position.set(a.x + 4 - (KEMER_L / 2) * 0.42, 0.3, a.z - 20); k.castShadow = k.receiveShadow = true; g.add(k);
    }
  } else if (a.id === 'resif') {
    ekle(ornek(palmiye(), sac(64, (x, z, h) => kati(h > 0.75 && h < 4 && dik(x, z) < 0.6 ? { x, y: kokH(x, z, 0.4) - 0.05, z, s: 0.8 + rnd() * 0.55, ry: rnd() * 6 } : null, 0, 0.35))));
    const MR = [0xf08a7a, 0xf2b45c, 0xc77fc4, 0xf6d9c9, 0x6fc2b4];
    ekle(ornek(mercan(), sac(320, (x, z, h) => (h < -0.95 && h > -1.95 && noise(x * 0.11 + 2, z * 0.11) > 0.48 ? { x, y: h - 0.05, z, s: 0.7 + rnd() * 1.1, ry: rnd() * 6, renk: MR[Math.floor(rnd() * 5)] } : null)), false));
    g.add(modeller(['kaya_orta'], sac(34, (x, z, h) => kati(h > -1.4 && h < 1.3 ? { x, y: h - 0.3, z, s: 0.5 + rnd() * 1.3, ry: rnd() * 6 } : null, 0.42)), { ton: 0xf0e0c4, ad: 'kaya-kum' }));
    ekle(ornek(cimObek(), sac(1100, (x, z, h) => (h > 1.35 && dik(x, z) < 0.6 ? { x, y: h - 0.02, z, s: 0.7 + rnd() * 0.8, ry: rnd() * 6, renk: rnd() < 0.5 ? 0x86ad45 : 0x6d9a3c } : null)), false));
    ekle(ornek(kaya(), sac(70, (x, z, h) => (h > 1.1 && dik(x, z) < 0.7 ? { x, y: h, z, s: 0.4 + rnd() * 0.6, ry: rnd() * 6, renk: rnd() < 0.5 ? 0x6f9c48 : 0x8bb358, sy: 0.8 } : null))));
    const fx = a.x - 14, fz = a.z - 47, y = groundH(fx, fz) - 0.3, f: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 5; i++) f.push(boya(new THREE.CylinderGeometry(1.25 - i * 0.12, 1.37 - i * 0.12, 1.7, 9).translate(0, 0.85 + i * 1.7, 0), i % 2 ? 0xd9694a : 0xf6efe0));
    f.push(boya(new THREE.CylinderGeometry(1.15, 1.15, 0.2, 9).translate(0, 8.6, 0), 0x6b4a34), boya(new THREE.ConeGeometry(1.1, 1.1, 9).translate(0, 10.4, 0), 0xb5503a));
    const m = new THREE.Mesh(mergeGeometries(f)!, mat); m.castShadow = true; m.position.set(fx, y, fz); engel.push({ x: fx, z: fz, r: 1.4 }); g.add(m, isik(fx, y + 9.25, fz, 0.55));
  } else {
    ekle(ornek(boya(new THREE.ConeGeometry(1, 5, 5).translate(0, 2.2, 0), 0xffffff), sac(75, (x, z, h) => { if (h <= -2.3 || h >= 14 || Math.hypot(x - a.x, z - a.z - 45) <= 19) return null; const s = 0.5 + rnd() * 1.7; if (h < -1) EK_KAYA.push([x, z, s * 0.85]); else engel.push({ x, z, r: s * 0.75 }); return { x, y: h - 0.6, z, s, ry: rnd() * 6, renk: rnd() < 0.5 ? 0x3a3640 : 0x524d57, sy: 0.6 + rnd() }; })));
    g.add(modeller(['kaya_buyuk', 'kaya_orta'], sac(44, (x, z, h) => kati(h > -0.8 && h < 12 && dik(x, z) < 0.45 ? { x, y: h - 0.45, z, s: 0.8 + rnd() * 2.4, ry: rnd() * 6 } : null, 0.42)), { ton: 0x7d7a88, doku: 0.4, ad: 'kaya-kara' }));
    const p: THREE.BufferGeometry[] = [], L: [number, number][] = [[-11, 42], [15, 42], [3, 31]]; // iskele çevresindeki ışık halkası
    for (const [x, z] of L) { engel.push({ x: a.x + x, z: a.z + z, r: 0.25 }); p.push(boya(new THREE.CylinderGeometry(0.09, 0.13, 4, 6).translate(x, groundH(a.x + x, a.z + z) + 2, z), 0x2f2b33)); g.add(isik(a.x + x, groundH(a.x + x, a.z + z) + 4.15, a.z + z, 0.32)); }
    const m = new THREE.Mesh(mergeGeometries(p)!, mat); m.position.set(a.x, 0, a.z); g.add(m);
  }
  const yapi = new THREE.Group(), r2 = rng(5);
  for (const p of ADA_PIERS) if (Math.hypot(p.x - a.x, p.z - a.z) < ADA_YARI) yapi.add(makePier(p, r2));
  yapi.updateMatrixWorld(true); mergeStatic(yapi);
  const so = makeBench(); mergeStatic(so); so.position.set(a.x + a.soyma[0], groundH(a.x + a.soyma[0], a.z + a.soyma[1]), a.z + a.soyma[1]);
  const tz = tezgah(a); g.add(yapi, tz, so);
  yapiEngeli(tz, [-1.2, -0.4, 0.4, 1.2].map((x): [number, number, number] => [x, 0, 0.6]), engel); // tezgâh
  yapiEngeli(tz, [-4.4, -3.6, -2.8].flatMap((z) => [-1.4, -0.5, 0.5, 1.4].map((x): [number, number, number] => [x, z, 0.75])), engel); // arkadaki kulübe
  yapiEngeli(so, [[-0.6, 0, 0.45], [0, 0, 0.45], [0.6, 0, 0.45]], engel);
  return g;
}
let haloDoku: THREE.CanvasTexture | null = null;
/** Işık: parlak küre + ışıma (gerçek ışık kaynağı değil; her nesnenin gölgelendirici maliyetini artırmaz). */
function isik(x: number, y: number, z: number, r: number): THREE.Group {
  if (!haloDoku) { const c = document.createElement('canvas'); c.width = c.height = 64; const k = c.getContext('2d')!, q = k.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,214,130,0.9)'); q.addColorStop(0.3, 'rgba(255,190,90,0.35)'); q.addColorStop(1, 'rgba(255,180,80,0)'); k.fillStyle = q; k.fillRect(0, 0, 64, 64); haloDoku = new THREE.CanvasTexture(c); }
  const g = new THREE.Group(), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloDoku, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.setScalar(r * 14); g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshBasicMaterial({ color: 0xffdf9a })), s); g.position.set(x, y, z); return g;
}
/** Derin Çukur sınırı: açıya göre band5 çizgisinde kırmızı-beyaz şamandıralar (tek çağrı). */
function samandiralar(): THREE.InstancedMesh {
  const geo = mergeGeometries([boya(new THREE.CylinderGeometry(0.75, 0.95, 0.9, 9).translate(0, 0.25, 0), 0xd6483a), boya(new THREE.CylinderGeometry(0.42, 0.72, 0.8, 9).translate(0, 1.1, 0), 0xf4efe4), boya(new THREE.CylinderGeometry(0.08, 0.1, 1.2, 5).translate(0, 2.0, 0), 0x33404a), boya(new THREE.IcosahedronGeometry(0.26, 0).translate(0, 2.7, 0), 0xffc93c)])!;
  const N = 44, L: Yer[] = [];
  for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2 - Math.PI, r = BOAT.band5 + islandGrow(t); L.push({ x: Math.cos(t) * r, y: WATER_Y, z: Math.sin(t) * r, s: 1.15, ry: i }); }
  return ornek(geo, L, false)!;
}

export class Adalar {
  readonly group = new THREE.Group();
  private kurulu = new Map<string, { arazi: THREE.Mesh; det: THREE.Group | null; hazir: number }>();
  private samandira = samandiralar();
  private doku = new Map<string, THREE.DataTexture>();
  constructor(private su: { adaMap: { value: THREE.Texture | null }; adaC: { value: THREE.Vector3 } }, private engeller: Engel[]) { this.group.add(this.samandira); }
  /** Her kare: açılıştan sonra adaları birer birer kurar, uzaklığa göre ayrıntıyı açar, suya en yakın adanın derinliğini verir. */
  update(cam: THREE.Vector3, t: number, kare: number, hazirla: (o: THREE.Object3D) => void) {
    this.samandira.position.y = Math.sin(t * 1.3) * 0.09;
    let yakin: Ada | null = null, yd = Infinity;
    ADALAR.forEach((a, i) => {
      const d = Math.hypot(cam.x - a.x, cam.z - a.z); if (d < yd) { yd = d; yakin = a; }
      let k = this.kurulu.get(a.id);
      if (!k) { if (kare < 40 + i * 25) return; k = { arazi: arazi(a), det: null, hazir: 0 }; this.kurulu.set(a.id, k); this.group.add(k.arazi); this.doku.set(a.id, derinlik(a)); }
      // ayrıntılar açılış ekranında sırayla kurulup hazırlanır (denizde ilk yaklaşmada ~400 ms takılıyordu)
      if (!k.det && (d < ADA_AYRINTI || kare > 130 + i * 25)) { k.det = ayrinti(a, this.engeller); this.group.add(k.det); k.det.visible = false; hazirla(k.det); k.hazir = kare; }
      if (k.det && kare > k.hazir + 2) k.det.visible = d < ADA_AYRINTI * 1.08;
    });
    const a = yakin as Ada | null, tex = a && this.doku.get(a.id);
    if (a && tex) { this.su.adaMap.value = tex; this.su.adaC.value.set(a.x, a.z, ADA_YARI); }
  }
}
/** Su gölgelendiricisi için ada derinliği (-3..1 m, tek kanal). */
function derinlik(a: Ada): THREE.DataTexture {
  const g = adaIzgara(a), d = new Uint8Array(g.length); for (let i = 0; i < g.length; i++) d[i] = Math.max(0, Math.min(255, Math.round(((g[i] + 3) / 4) * 255)));
  const t = new THREE.DataTexture(d, ADA_N, ADA_N, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
