// Kodla üretilen low-poly balık modelleri. Balık +X'e bakar, boyu ~1 birimdir.
import * as THREE from 'three';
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
const BILL = new Set(['kilic', 'yelken', 'marlin', 'zargana']);
const BIG_FIN = new Set(['yelken', 'camgoz', 'kirlangic']);
const FLESH = new THREE.Color(0xf6cdbf);

interface FishData { geo: THREE.BufferGeometry; ny: Float32Array; pat: Float32Array; back: THREE.Color; mid: THREE.Color; belly: THREE.Color }

/** z: boy indisi (0 normal, 1 iri, 2 dev, 3 altın). */
export function makeFish(level: number, z: number, cleaned = false, quirk = 0): THREE.Group {
  const def = fishByLevel(level);
  const sh = SHAPES[def.shape];
  const gold = z === 3;
  const ceph = def.shape === 'ahtapot' || def.shape === 'kalamar';
  const hue = (gold ? 46 : def.hue) / 360;
  const back = new THREE.Color().setHSL(hue, gold ? 0.9 : 0.62, gold ? 0.42 : 0.3);
  const mid = new THREE.Color().setHSL(hue, gold ? 0.95 : 0.55, gold ? 0.58 : 0.52);
  const belly = new THREE.Color().setHSL(hue, gold ? 0.9 : 0.25, gold ? 0.8 : 0.9);
  const g = new THREE.Group();

  // gövde: kuyruğa doğru incelen, burun ve solungaç hatlı küre
  const geo = new THREE.SphereGeometry(0.5, 30, 20);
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
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3));
  geo.computeVertexNormals();
  const bodyMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: gold ? 0.38 : 0.32, metalness: gold ? 0.5 : 0.12,
    emissive: gold ? 0x6a4200 : 0x000000, emissiveIntensity: gold ? 0.3 : 0,
  });
  g.add(new THREE.Mesh(geo, bodyMat));

  const finCol = cleaned ? back.clone().lerp(FLESH, 0.6) : back.clone().lerp(mid, 0.35);
  const finMat = new THREE.MeshStandardMaterial({ color: finCol, roughness: 0.45, metalness: gold ? 0.6 : 0.05, side: THREE.DoubleSide, transparent: true, opacity: 0.93 });
  const fin = (pts: [number, number][], x: number, y: number, z = 0, rx = 0) => {
    const s2 = new THREE.Shape();
    s2.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s2.lineTo(pts[i][0], pts[i][1]);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s2), finMat);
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
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, len = def.shape === 'kalamar' ? 0.44 : 0.38;
      const arm = new THREE.Mesh(new THREE.ConeGeometry(0.038, len, 7), armMat);
      arm.position.set(-0.08 - len / 2, Math.cos(a) * sh.h * 0.52, Math.sin(a) * sh.t * 0.62);
      arm.rotation.z = Math.PI / 2 + Math.cos(a) * 0.38;
      arm.rotation.y = Math.sin(a) * 0.38;
      g.add(arm);
    }
    if (def.shape === 'kalamar') { fin([[0, 0], [0.16, 0.16], [0.22, 0.04], [0.2, 0]], 0.3, sh.h * 0.5); fin([[0, 0], [0.16, -0.16], [0.22, -0.04], [0.2, 0]], 0.3, -sh.h * 0.5); }
  } else {
    const th = sh.h * 1.3, tl = sh.tail;
    fin([[0.05, 0], [-tl * 0.55, th * 0.58], [-tl, th], [-tl * 0.68, 0], [-tl, -th], [-tl * 0.55, -th * 0.58]], -0.32, 0); // çatal kuyruk
    const big = BIG_FIN.has(def.id) || def.boss;
    const dh = sh.h * (big ? 1.95 : 0.8) + 0.05;
    fin([[-0.2, 0], [-0.15, dh * 0.82], [0.0, dh], [0.11, dh * 0.55], [0.24, 0]], 0.02, sh.h * 0.86); // sırt
    fin([[-0.14, 0], [-0.11, -sh.h * 0.48], [0.02, -sh.h * 0.32], [0.09, 0]], -0.08, -sh.h * 0.8); // karın
    fin([[-0.08, 0], [-0.12, -sh.h * 0.35], [-0.02, -sh.h * 0.25], [0.03, 0]], -0.2, -sh.h * 0.55); // anüs yüzgeci
    fin([[0, 0], [-0.17, 0.06], [-0.14, -0.09]], 0.16, -sh.h * 0.2, sh.t * 0.88, 0.5);
    fin([[0, 0], [-0.17, 0.06], [-0.14, -0.09]], 0.16, -sh.h * 0.2, -sh.t * 0.88, -0.5);
    // solungaç kapağı çizgisi
    const gillMat = new THREE.MeshStandardMaterial({ color: back.clone().multiplyScalar(0.65), roughness: 0.4 });
    for (const s of [1, -1]) {
      const gArc = new THREE.Mesh(new THREE.TorusGeometry(sh.h * 0.55, 0.008, 5, 10, Math.PI * 0.7), gillMat);
      gArc.position.set(0.22, -sh.h * 0.05, s * sh.t * 0.82);
      gArc.rotation.y = s * 0.25;
      gArc.rotation.z = -Math.PI * 0.35;
      g.add(gArc);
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
  g.userData.fish = { geo, ny, pat, back, mid, belly } satisfies FishData;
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
  if (q === 1) { // bıyık: iki kıvrık kol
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
  const d = fish.userData.fish as FishData;
  const col = d.geo.attributes.color as THREE.BufferAttribute;
  const c = new THREE.Color();
  for (let i = 0; i < col.count; i++) {
    const y = d.ny[i];
    if (y > 0.15) c.copy(d.mid).lerp(d.back, Math.min(1, (y - 0.15) * 1.6));
    else c.copy(d.mid).lerp(d.belly, Math.min(1, (0.15 - y) * 1.4));
    if (d.pat[i]) c.multiplyScalar(0.72);
    c.lerp(FLESH, Math.min(1, s) * 0.88);
    col.setXYZ(i, c.r, c.g, c.b);
  }
  col.needsUpdate = true;
}

export function disposeFish(fish: THREE.Object3D) {
  fish.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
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
