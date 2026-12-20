// Köy ve pazar binalarının 3D modelleri (önü +Z'ye bakar).
// Düz renk + vertex color tonları (doku yok); malzemeler ve geometriler modül düzeyinde paylaşılır.
import * as THREE from 'three';
import type { BuildingId } from '../data/balance';
import { lantern, makeBoat, makeCrate, makeLabel, rng, windowGlass } from './models';
import { PALETTE, ROUGHNESS, glowMat, registerSharedMaterial, std, vertexStd } from './palette';
import { mesh, shadows, sharedGeometry as sg } from './primitives';
import { glbModel } from './glbModels';
import { kitHouse, kitParts, kitShed, makeAwning, type HouseSpec, type Put } from './modular';

const Wd = PALETTE.wood;
const St = PALETTE.stone;
const Mt = PALETTE.metal;

// ---------- paylaşılan malzemeler ve küçük kurucular ----------
const roofVC = registerSharedMaterial(vertexStd({ roughness: ROUGHNESS.foliage, side: THREE.DoubleSide }));
const rockVC = registerSharedMaterial(vertexStd({ roughness: ROUGHNESS.matte }));
const metalCache = new Map<number, THREE.MeshStandardMaterial>();
const metal = (c: number) => {
  let m = metalCache.get(c);
  if (!m) metalCache.set(c, (m = registerSharedMaterial(std(c, { metalness: 0.7, roughness: ROUGHNESS.metalBrushed }))));
  return m;
};
const gold = registerSharedMaterial(std(0xc58b35, { metalness: 0.85, roughness: ROUGHNESS.metalPolished }));
const TILE: [number, number] = [0xa23a2c, 0xcd5340]; // ~#B84232
const WOODR: [number, number] = [0x7b5033, 0x996a44];
const SLATE: [number, number] = [0x3b4e5e, 0x4c5e6e];
const mt = (c: number | THREE.Material) => (typeof c === 'number' ? std(c) : c);

const bx = (w: number, h: number, d: number, c: number | THREE.Material, x = 0, y = 0, z = 0) => mesh(sg(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d)), mt(c), x, y, z);
const cy = (rt: number, rb: number, h: number, c: number | THREE.Material, x = 0, y = 0, z = 0, seg = 8) => mesh(sg(`cyl:${rt}:${rb}:${h}:${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), mt(c), x, y, z);
const blob = (r: number, c: number | THREE.Material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(sg(`ico:${r}`, () => new THREE.IcosahedronGeometry(r, 0)), mt(c), x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
};
/** Düz çokgen profil (x,y) → z'de ortalanmış kalın şekil. */
const ext = (key: string, pts: [number, number][], depth: number, c: number | THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(sg(`ext:${key}:${depth}`, () => {
    const s = new THREE.Shape();
    pts.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
  }), mt(c), x, y, z);
const arcM = (r: number, tube: number, arc: number, c: number | THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(sg(`arc:${r}:${tube}:${arc}`, () => new THREE.TorusGeometry(r, tube, 5, 10, arc)), mt(c), x, y, z);
const scl = <T extends THREE.Object3D>(o: T, s: number) => { o.scale.setScalar(s); return o; };
const rot = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
const grp = (x: number, y: number, z: number, ...kids: THREE.Object3D[]) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.add(...kids);
  return g;
};
/** İki nokta arasına ince kiriş. */
const link = (p: THREE.Vector3, q: THREE.Vector3, t: number, c: number | THREE.Material) => {
  const m = mesh(sg('unitbox', () => new THREE.BoxGeometry(1, 1, 1)), mt(c));
  m.position.copy(p).add(q).multiplyScalar(0.5);
  m.scale.set(t, t, p.distanceTo(q));
  m.lookAt(q);
  return m;
};

/** Beşik çatı (sırt X boyunca): saçak taşması, sıralı kiremit (testere dişi ton) ve duvar renkli alın üçgenleri. y=0 saçak hizası. */
function roofGeo(len: number, dep: number, rise: number, ov: number, lo: number, hi: number, wall: number, N = 4) {
  return sg(`roof:${[len, dep, rise, ov, lo, hi, wall, N].join(':')}`, () => {
    const hx = len / 2 + ov, hz = dep / 2 + ov;
    const P: number[] = [], C: number[] = [];
    const A = new THREE.Color(lo), B = new THREE.Color(hi), c0 = new THREE.Color(), c1 = new THREE.Color();
    const v = (p: number[], c: THREE.Color) => { P.push(...p); C.push(c.r, c.g, c.b); };
    const quad = (a: number[], b: number[], c: number[], d: number[], ca: THREE.Color, cb: THREE.Color) => { v(a, ca); v(b, ca); v(c, cb); v(a, ca); v(c, cb); v(d, cb); };
    const cols = Math.max(2, Math.min(10, Math.round(len / 0.55)));
    const jit = (r: number, c: number) => 0.88 + 0.2 * (Math.abs(Math.sin(r * 12.9898 + c * 78.233) * 43758.5453) % 1);
    for (const s of [1, -1]) {
      for (let k = 0; k < N; k++) {
        const t0 = k / N, t1 = (k + 1) / N;
        const y0 = rise * t0, y1 = rise * t1, z0 = hz * (1 - t0) * s, z1 = hz * (1 - t1) * s;
        for (let c = 0; c < cols; c++) {
          const xa = -hx + (2 * hx * c) / cols, xb = -hx + (2 * hx * (c + 1)) / cols, j = jit(k + (s > 0 ? 0 : 50), c);
          c0.lerpColors(A, B, t0).multiplyScalar(0.64 * j);
          c1.lerpColors(A, B, t1).multiplyScalar(j);
          if (s > 0) quad([xa, y0, z0], [xb, y0, z0], [xb, y1, z1], [xa, y1, z1], c0, c1);
          else quad([xb, y0, z0], [xa, y0, z0], [xa, y1, z1], [xb, y1, z1], c0, c1);
        }
      }
    }
    const wc = new THREE.Color(wall).multiplyScalar(0.92);
    const D = dep / 2, yd = (rise * ov) / hz;
    for (const sx of [1, -1]) {
      const x = (len / 2 - 0.01) * sx;
      quad([x, 0, -D], [x, 0, D], [x, yd, D], [x, yd, -D], wc, wc);
      v([x, yd, D], wc); v([x, rise, 0], wc); v([x, yd, -D], wc);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.computeVertexNormals();
    return g;
  });
}

/** Çatı grubu: kiremit + mahya tahtası + saçak alın tahtaları. ridgeZ ise sırt Z boyunca. */
function roofGroup(w: number, d: number, rise: number, ov: number, lo: number, hi: number, wall: number, ridgeZ = false, y = 0, N = 6) {
  const len = ridgeZ ? d : w, dep = ridgeZ ? w : d;
  const g = new THREE.Group();
  g.add(
    mesh(roofGeo(len, dep, rise, ov, lo, hi, wall, N), roofVC),
    bx(len + ov * 2 + 0.2, 0.12, 0.2, Wd.dark, 0, rise + 0.04, 0),
    bx(len + ov * 2 + 0.1, 0.14, 0.1, Wd.dark, 0, 0.02, dep / 2 + ov),
    bx(len + ov * 2 + 0.1, 0.14, 0.1, Wd.dark, 0, 0.02, -(dep / 2 + ov)),
  );
  g.position.y = y - (rise * ov) / (dep / 2 + ov); // saçak duvar üstüne oturur: çatı yüzeyi duvar hizasında yt'ye değer
  if (ridgeZ) g.rotation.y = Math.PI / 2;
  return g;
}

/** Pencere: pervaz, cam (gece parlar), çıta, lento, isteğe bağlı kepenk ve çiçeklik. */
function addWindow(g: THREE.Object3D, x: number, y: number, z: number, rotY = 0, opts: { size?: number; shutters?: boolean; flowers?: boolean; trim?: number } = {}) {
  const s = opts.size ?? 0.7;
  const gs = s * 0.78;
  const trim = opts.trim ?? PALETTE.wall.linen;
  const wg = new THREE.Group();
  wg.position.set(x, y, z);
  wg.rotation.y = rotY;
  wg.add(
    bx(s + 0.16, s + 0.16, 0.08, trim, 0, 0, 0),
    bx(gs, gs, 0.1, windowGlass, 0, 0, 0.02),
    bx(0.05, gs, 0.13, trim, 0, 0, 0.03),
    bx(gs, 0.05, 0.13, trim, 0, 0, 0.03),
    bx(s + 0.3, 0.1, 0.22, St.mid, 0, -s / 2 - 0.1, 0.07),
    bx(s + 0.24, 0.08, 0.14, Wd.oakDark, 0, s / 2 + 0.1, 0.05),
  );
  if (opts.shutters) {
    const sw = s * 0.36;
    for (const side of [-1, 1]) {
      const sx = side * (s / 2 + sw / 2 + 0.1);
      wg.add(bx(sw, s + 0.1, 0.05, Wd.oak, sx, 0, 0.03), bx(sw * 0.8, 0.05, 0.07, Wd.oakDark, sx, 0, 0.04), bx(sw * 0.8, 0.05, 0.07, Wd.oakDark, sx, s * 0.28, 0.04));
    }
  }
  if (opts.flowers) {
    wg.add(bx(s + 0.14, 0.2, 0.26, Wd.oakDark, 0, -s / 2 - 0.2, 0.15), blob(0.16, PALETTE.terrain.leafLow, 0, -s / 2 - 0.06, 0.15, 3.1, 0.7, 1.1));
    for (let k = 0; k < 3; k++) wg.add(blob(0.1, PALETTE.accent.windowFlowers[k], (k - 1) * 0.26, -s / 2 + 0.03, 0.17));
  }
  g.add(wg);
}

interface HouseOpts {
  w: number; d: number; h: number; wall: number; lo: number; hi: number;
  chimney?: boolean; windows?: number; door?: number; sideWindows?: boolean;
  shutters?: boolean; flowers?: boolean; smoke?: boolean; pots?: boolean; bands?: number[]; ridgeZ?: boolean; rise?: number; ov?: number; trim?: number; canopy?: boolean; brace?: boolean; porch?: boolean;
}

function house(o: HouseOpts) {
  const g = new THREE.Group();
  const { w, d, h } = o;
  const trim = o.trim ?? Wd.oakDark;
  const y0 = 0.4, yt = y0 + h;
  const fz = d / 2;

  // taş temel: iki sıra + ön yüzde farklı tonlu taş bloklar
  g.add(bx(w + 0.3, 0.4, d + 0.3, St.warm, 0, 0.2, 0), bx(w + 0.4, 0.08, d + 0.4, St.mid, 0, 0.36, 0));
  const n = Math.max(3, Math.round(w / 0.75)), sw = (w + 0.3) / n;
  const tones = [St.mid, St.warm, St.rockMid];
  for (let i = 0; i < n; i++) g.add(bx(sw - 0.05, 0.2, 0.06, tones[i % 3], -(w + 0.3) / 2 + (i + 0.5) * sw, 0.18, (d + 0.3) / 2 + 0.02));

  // duvar, köşe dikmeleri, mertek kuşağı
  g.add(bx(w, h, d, o.wall, 0, y0 + h / 2, 0), bx(w + 0.16, 0.14, d + 0.16, Wd.dark, 0, yt - 0.05, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bx(0.2, h, 0.2, trim, sx * (w / 2), y0 + h / 2, sz * (d / 2)));
  for (const by of o.bands ?? (h >= 3.4 ? [h / 2] : [])) g.add(bx(w + 0.12, 0.16, d + 0.12, Wd.dark, 0, y0 + by, 0));
  if (o.brace !== false) for (const s of [-1, 1]) g.add(rot(bx(0.1, 0.9, 0.06, trim, s * (w / 2 - 0.45), yt - 0.65, fz + 0.02), 0, 0, -s * 0.8));

  // çatı
  const rise = o.rise ?? ((o.ridgeZ ? w : d) / 2) * 0.78;
  const ov = o.ov ?? 0.4;
  g.add(roofGroup(w, d, rise, ov, o.lo, o.hi, o.wall, o.ridgeZ, yt));

  if (o.chimney) {
    const ch = rise + 0.9;
    g.add(
      bx(0.55, ch, 0.55, St.brick, w * 0.26, yt - 0.2 + ch / 2, -d * 0.15),
      bx(0.7, 0.12, 0.7, St.brickCap, w * 0.26, yt - 0.2 + ch, -d * 0.15),
      bx(0.62, 0.08, 0.62, St.brickCap, w * 0.26, yt - 0.2 + ch - 0.45, -d * 0.15),
    );
    if (o.smoke) g.add(smoke(w * 0.26, yt - 0.2 + ch + 0.3, -d * 0.15));
  }

  // ön kapı: çerçeve, kanat, menteşe, kulp, basamak, küçük sundurma
  g.add(
    bx(0.86, 1.68, 0.1, o.door ?? Wd.oakDark, 0, 1.24, fz + 0.03), // kapı çerçeveyi zeminden lentoya doldurur
    bx(0.14, 1.72, 0.12, trim, -0.5, 1.28, fz + 0.04),
    bx(0.14, 1.72, 0.12, trim, 0.5, 1.28, fz + 0.04),
    bx(1.2, 0.16, 0.14, trim, 0, 2.16, fz + 0.04),
    bx(0.7, 0.05, 0.03, Mt.ironDark, -0.05, 1.7, fz + 0.095), // menteşe/kuşak kapı yüzeyinde
    bx(0.7, 0.05, 0.03, Mt.ironDark, -0.05, 0.85, fz + 0.095),
    blob(0.035, gold, 0.27, 1.2, fz + 0.1),
  );
  // sundurma: temel hizasında taş kaide (üstü 0.4 = kapı zemini) + ahşap kiriş; önünde eşit basamak (yükseklik 0.2, derinlik 0.3)
  const porchZ = o.porch === false ? fz + 1.25 : fz + 0.5;
  if (o.porch !== false) g.add(bx(1.5, 0.35, 0.35, St.warm, 0, 0.175, fz + 0.325), bx(1.5, 0.05, 0.37, Wd.plank, 0, 0.375, fz + 0.325), bx(1.5, 0.1, 0.06, Wd.dark, 0, 0.3, fz + 0.52));
  g.add(bx(1.3, 0.2, 0.3, St.mid, 0, 0.1, porchZ + 0.15));
  if (o.canopy !== false) {
    g.add(
      rot(bx(1.5, 0.08, 0.7, o.lo, 0, 2.42, fz + 0.3), 0.3, 0, 0),
      rot(bx(0.08, 0.5, 0.06, Wd.dark, -0.62, 2.1, fz + 0.1), 0.0, 0, 0.0),
      rot(bx(0.08, 0.5, 0.06, Wd.dark, 0.62, 2.1, fz + 0.1), 0.0, 0, 0.0),
    );
  }

  if (o.pots) for (const s of [-1, 1]) g.add(cy(0.13, 0.1, 0.22, 0xb5603a, s * (o.porch === false ? 1.4 : 1.1), 0.11, fz + 0.65, 7), blob(0.14, PALETTE.accent.windowFlowers[s > 0 ? 0 : 1], s * (o.porch === false ? 1.4 : 1.1), 0.3, fz + 0.65, 1, 0.8, 1), blob(0.24, PALETTE.terrain.leafLow, s * 1.9, 0.2, fz + 0.65, 1, 0.9, 1));
  // ön pencereler
  const nw = o.windows ?? 2;
  for (let i = 0; i < nw; i++) {
    const wx = (i % 2 ? 1 : -1) * w * 0.32 * (i < 2 ? 1 : 0.62);
    const wy = i < 2 ? 1.15 : y0 + h * 0.5 + 1.1;
    addWindow(g, wx, wy, fz, 0, { shutters: i < 2 && !!o.shutters, flowers: i < 2 && !!o.flowers });
  }
  if (o.sideWindows !== false && w >= 3.0 && d >= 3.0) {
    addWindow(g, -w / 2, 1.15, 0, -Math.PI / 2, { size: 0.65, shutters: o.shutters, flowers: o.flowers });
    addWindow(g, w / 2, 1.15, 0, Math.PI / 2, { size: 0.65, shutters: o.shutters, flowers: o.flowers });
  }
  return g;
}

// ---------- tabela ve ikonları (önü +Z; ~0.9 x 0.9 içine sığar) ----------
const iconFish = (c = 0xf0a24a) => grp(0, 0, 0,
  blob(0.34, c, 0.04, 0, 0, 1.3, 0.78, 0.28),
  ext('tail', [[0, 0], [-0.3, 0.26], [-0.3, -0.26]], 0.08, c, -0.4, 0, 0),
  ext('fin', [[0, 0], [-0.22, 0.2], [0.14, 0.2]], 0.06, c, 0.0, 0.22, 0),
  blob(0.05, 0xffffff, 0.27, 0.06, 0.1), blob(0.025, PALETTE.neutral.eyeDark, 0.29, 0.06, 0.13),
);
const iconHook = () => grp(0, 0, 0,
  rot(bx(0.06, 1.2, 0.06, Wd.light, -0.3, 0.05, 0), 0, 0, -0.55),
  bx(0.02, 0.4, 0.02, 0xe0e6ea, 0.12, 0.2, 0.01),
  bx(0.07, 0.34, 0.06, 0xdfe6ea, 0.12, -0.12, 0),
  rot(arcM(0.14, 0.035, Math.PI * 1.3, 0xdfe6ea, 0.12 - 0.14, -0.29, 0), 0, 0, Math.PI * 1.1),
  blob(0.07, PALETTE.accent.red, 0.12, 0.42, 0.02),
);
const iconAxe = () => grp(0, 0, 0,
  rot(bx(0.08, 1.1, 0.08, Wd.light, 0, 0, 0), 0, 0, -0.5),
  rot(ext('axehead', [[0, 0.2], [0.34, 0.34], [0.34, -0.14], [0, 0.0]], 0.07, Mt.steel, 0.12, 0.2, 0), 0, 0, -0.5),
  cy(0.17, 0.17, 0.12, Wd.bark, -0.3, -0.25, 0.04, 9).rotateX(Math.PI / 2),
  cy(0.12, 0.12, 0.13, Wd.light, -0.3, -0.25, 0.04, 9).rotateX(Math.PI / 2),
);
const iconPick = () => grp(0, 0, 0, rot(grp(0, 0, 0,
  bx(0.08, 1.15, 0.08, Wd.light, 0, -0.05, 0),
  rot(arcM(0.42, 0.055, Math.PI * 0.85, Mt.steel, 0, 0.18, 0), 0, 0, Math.PI * 0.075 + 0),
  bx(0.14, 0.12, 0.1, Mt.ironDark, 0, 0.58, 0),
), 0, 0, -0.5));
const iconCoin = () => grp(0, 0, 0,
  rot(cy(0.3, 0.3, 0.08, gold, 0, 0.25, 0, 14), Math.PI / 2, 0, 0),
  rot(cy(0.2, 0.2, 0.1, 0xc8962f, 0, 0.25, 0, 14), Math.PI / 2, 0, 0),
  bx(0.05, 0.9, 0.06, Wd.dark, 0, -0.1, 0), bx(0.95, 0.05, 0.06, Wd.dark, 0, -0.38, 0),
  rot(cy(0.18, 0.12, 0.04, gold, -0.4, -0.65, 0, 8), 0, 0, 0), rot(cy(0.18, 0.12, 0.04, gold, 0.4, -0.65, 0, 8), 0, 0, 0),
  bx(0.02, 0.26, 0.02, Mt.ironDark, -0.4, -0.5, 0), bx(0.02, 0.26, 0.02, Mt.ironDark, 0.4, -0.5, 0),
);
const iconShield = (c = PALETTE.accent.red) => grp(0, 0, 0,
  ext('shield', [[-0.4, 0.45], [0.4, 0.45], [0.4, -0.05], [0, -0.55], [-0.4, -0.05]], 0.07, c, 0, 0, 0),
  ext('shieldin', [[-0.3, 0.35], [0.3, 0.35], [0.3, -0.02], [0, -0.42], [-0.3, -0.02]], 0.04, 0xf0eadb, 0, 0, 0.04),
  scl(iconFish(PALETTE.accent.blue), 0.5),
);
const iconWheel = () => {
  const g = grp(0, 0, 0, rot(arcM(0.42, 0.07, Math.PI * 2, Mt.ironDark, 0, 0, 0), 0, 0, 0), cy(0.12, 0.12, 0.12, gold, 0, 0, 0.0, 8).rotateX(Math.PI / 2));
  for (let i = 0; i < 4; i++) g.add(rot(bx(0.06, 0.84, 0.06, Mt.ironDark), 0, 0, (i * Math.PI) / 4));
  g.add(bx(1.0, 0.05, 0.06, Mt.steel, 0, -0.52, 0.0), bx(1.0, 0.05, 0.06, Mt.steel, 0, -0.66, 0.0));
  return g;
};
const iconAnchor = () => grp(0, 0, 0,
  bx(0.08, 0.95, 0.07, Mt.ironDark, 0, 0, 0), bx(0.5, 0.08, 0.07, Mt.ironDark, 0, 0.25, 0),
  arcM(0.3, 0.05, Math.PI, Mt.ironDark, 0, -0.18, 0).rotateZ(Math.PI),
  blob(0.09, Mt.ironDark, 0, 0.48, 0), rot(bx(0.18, 0.05, 0.06, Mt.ironDark, -0.3, -0.18, 0), 0, 0, 0.7), rot(bx(0.18, 0.05, 0.06, Mt.ironDark, 0.3, -0.18, 0), 0, 0, -0.7),
);

/** Tabela panosu (ortada, +Z'ye bakar): koyu çerçeve + yüz + ikon. */
function board(w: number, h: number, face: number, icon: THREE.Object3D, rim: number | THREE.Material = Wd.dark) {
  const g = new THREE.Group();
  icon.position.z = 0.1;
  g.add(bx(w + 0.18, h + 0.18, 0.1, rim), bx(w, h, 0.12, face, 0, 0, 0.02), bx(w + 0.26, 0.07, 0.14, rim, 0, h / 2 + 0.1, 0), icon);
  return g;
}
/** Direğe asılı tabela: dikme, kol, iki zincir, pano. dir=+1 panoyu +x yönüne uzatır. */
function signPost(x: number, z: number, w: number, h: number, face: number, icon: THREE.Object3D, dir = 1, H = 3.1) {
  const g = grp(x, 0, z);
  const cx = dir * (w / 2 + 0.25);
  g.add(
    cy(0.07, 0.1, H, Wd.dark, 0, H / 2, 0, 6), blob(0.11, Wd.dark, 0, H + 0.04, 0),
    bx(w + 0.5, 0.1, 0.1, Wd.dark, cx, H - 0.05, 0),
    bx(0.03, 0.4, 0.03, Mt.ironDark, cx - w * 0.38, H - 0.3, 0), bx(0.03, 0.4, 0.03, Mt.ironDark, cx + w * 0.38, H - 0.3, 0),
  );
  const b = board(w, h, face, icon);
  b.position.set(cx, H - 0.5 - h / 2, 0);
  g.add(b, rot(bx(0.06, 0.6, 0.06, Wd.dark, dir * 0.28, H - 0.3, 0), 0, 0, -dir * 0.8));
  return g;
}

const banner = (color: number, x: number, y: number, z: number, h = 2.4) => {
  const g = new THREE.Group();
  g.add(cy(0.04, 0.05, h, Wd.dark, 0, h / 2, 0, 6), blob(0.07, gold, 0, h + 0.04, 0), ext('pennant', [[0, 0.5], [0.8, 0.5], [0.6, 0.25], [0.8, 0], [0, 0]], 0.04, color, 0, h - 0.6, 0));
  g.position.set(x, y, z);
  return g;
};

const logPile = (x: number, z: number, n = 3) => {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < n - i; k++) {
      g.add(rot(cy(0.16, 0.16, 1.4, Wd.log, 0, 0.16 + i * 0.28, (k - (n - i - 1) / 2) * 0.33, 7), 0, 0, Math.PI / 2));
    }
  }
  g.position.set(x, 0, z);
  return g;
};

/** Köşeli low-poly kaya kümesi parçası (vertex color tonlu, dokusuz). */
function chunk(r: number, rnd: () => number, x: number, y: number, z: number, sy = 1.2, lo: number = St.base, hi: number = St.rockHigh) {
  const geo = new THREE.IcosahedronGeometry(r, 1);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const cache = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!cache.has(key)) cache.set(key, 0.78 + rnd() * 0.42);
    const k = cache.get(key)!;
    p.setXYZ(i, p.getX(i) * k, Math.max(p.getY(i) * k, -r * 0.3) * sy, p.getZ(i) * k);
  }
  const A = new THREE.Color(lo), B = new THREE.Color(hi), c = new THREE.Color();
  const arr = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { c.lerpColors(A, B, Math.min(1, Math.max(0, (p.getY(i) / (r * sy) + 0.3) / 1.3))); arr.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  geo.deleteAttribute('uv');
  const m = mesh(geo, rockVC, x, y, z);
  m.rotation.y = rnd() * 6;
  return m;
}

const smokeMat = registerSharedMaterial(std(0xe6e6e6, { transparent: true, opacity: 0.72, depthWrite: false }));
/** Baca dumanı: 3 düşük poligonlu küre; animateSmoke ile canlanır (mergeStatic dışında kalır). */
export function animateSmoke(g: THREE.Object3D, t: number) {
  g.children.forEach((p, i) => {
    const ph = (t * 0.3 + i / 3) % 1;
    p.position.set(Math.sin(t * 0.6 + i * 2) * 0.1 + ph * 0.45, ph * 1.8, 0);
    p.scale.setScalar(0.25 + 0.85 * Math.sin(ph * Math.PI));
  });
}
function smoke(x: number, y: number, z: number) {
  const g = grp(x, y, z, blob(0.22, smokeMat), blob(0.22, smokeMat), blob(0.22, smokeMat));
  g.userData.smoke = true;
  g.userData.dynamic = true;
  animateSmoke(g, 0);
  return g;
}
const roofAt = (x: number, z: number, ...a: Parameters<typeof roofGroup>) => grp(x, 0, z, roofGroup(...a));
const barrel = (x: number, z: number, y = 0) => grp(x, y, z, cy(0.36, 0.36, 0.8, Wd.timber, 0, 0.4, 0, 8), cy(0.38, 0.38, 0.07, Mt.ironDark, 0, 0.22, 0, 8), cy(0.38, 0.38, 0.07, Mt.ironDark, 0, 0.6, 0, 8), cy(0.3, 0.3, 0.03, Wd.light, 0, 0.81, 0, 8));
const crate = (x: number, z: number, y = 0, fc = 0) => grp(x, y, z, bx(0.8, 0.6, 0.8, Wd.plank, 0, 0.3, 0), bx(0.84, 0.08, 0.84, Wd.oak, 0, 0.62, 0), blob(0.2, PALETTE.accent.crateFish[fc % 4], 0, 0.7, 0, 1.6, 0.5, 0.8));
const fishRack = (x: number, z: number, n = 4) => {
  const g = grp(x, 0, z, bx(0.1, 1.7, 0.1, Wd.dark, -n * 0.25 - 0.1, 0.85, 0), bx(0.1, 1.7, 0.1, Wd.dark, n * 0.25 + 0.1, 0.85, 0), bx(n * 0.5 + 0.4, 0.08, 0.08, Wd.dark, 0, 1.6, 0), bx(n * 0.5 + 0.4, 0.08, 0.08, Wd.dark, 0, 0.9, 0));
  for (let i = 0; i < n; i++) g.add(blob(0.18, PALETTE.accent.crateFish[i % 4], (i - (n - 1) / 2) * 0.5, 1.25, 0, 0.55, 1.6, 0.35));
  return g;
};
const fishTable = (x: number, z: number) => grp(x, 0, z,
  bx(2.6, 0.12, 1.1, Wd.light, 0, 1.0, 0), bx(0.12, 1.0, 0.9, Wd.dark, -1.15, 0.5, 0), bx(0.12, 1.0, 0.9, Wd.dark, 1.15, 0.5, 0),
  bx(0.95, 0.2, 0.7, 0x5b97bd, -0.6, 1.16, 0), bx(0.85, 0.06, 0.6, 0xe8f2f6, -0.6, 1.28, 0), bx(0.95, 0.2, 0.7, 0x5b97bd, 0.65, 1.16, 0), bx(0.85, 0.06, 0.6, 0xe8f2f6, 0.65, 1.28, 0),
  blob(0.17, PALETTE.accent.crateFish[0], -0.8, 1.38, 0, 1.6, 0.5, 0.8), blob(0.17, PALETTE.accent.crateFish[2], -0.4, 1.38, 0, 1.6, 0.5, 0.8), blob(0.17, PALETTE.accent.crateFish[1], 0.5, 1.38, 0, 1.6, 0.5, 0.8), blob(0.17, PALETTE.accent.crateFish[3], 0.85, 1.38, 0, 1.6, 0.5, 0.8),
);
const DSLATE: [number, number] = [0x2c3540, 0x5a6b7e];

function dormer(g: THREE.Group, x: number, yt: number, d: number, rise: number, ov: number, lo: number, hi: number, wall: number) {
  const hz = d / 2 + ov, zf = (d / 2) * 0.8, ry = rise * (1 - zf / hz);
  g.add(bx(0.95, 0.7, 0.9, wall, x, yt + ry, zf - 0.45), roofAt(x, zf - 0.45, 0.95, 0.9, 0.4, 0.15, lo, hi, wall, true, yt + ry + 0.35, 4));
  addWindow(g, x, yt + ry, zf + 0.01, 0, { size: 0.4 });
}

export const KULUBE_WALLS = PALETTE.wall.kulube;
export const KULUBE_ROOFS = PALETTE.roof.kulube;

/** Arsa: henüz kurulmamış binanın yeri. */
/** Arsa çiti: makePlot_arsa modelinden kesilmiş tek direk + tek halat, kare çevresine dizilir. Model yoksa false. */
function plotFence(g: THREE.Group): boolean {
  const post = glbModel('arsa_direk'), rope0 = glbModel('arsa_halat');
  if (!post || !rope0) return false;
  const H = 0.9, half = 1.6, step = 3.2 / 3;
  const pb = new THREE.Box3().setFromObject(post);
  const ps = H / Math.max(pb.max.y - pb.min.y, 1e-3);
  const rb = new THREE.Box3().setFromObject(rope0), rs = rb.getSize(new THREE.Vector3());
  const along = rs.x >= rs.z ? 'x' : 'z', len = Math.max(rs.x, rs.z), rc = rb.getCenter(new THREE.Vector3());
  const pts: [number, number][] = [];
  for (let i = 0; i < 12; i++) { // kare çevresinde 12 direk (kenar başına 3 aralık)
    const e = Math.floor(i / 3), t = -half + (i % 3) * step;
    pts.push(e === 0 ? [t, -half] : e === 1 ? [half, t] : e === 2 ? [-t, half] : [-half, -t]);
  }
  pts.forEach(([x, z], i) => {
    const p = i === 0 ? post : glbModel('arsa_direk')!;
    p.scale.setScalar(ps); p.position.set(x, 0, z); p.rotation.y = i * 1.7; g.add(p);
    const [nx, nz] = pts[(i + 1) % pts.length];
    const r = i === 0 ? rope0 : glbModel('arsa_halat')!;
    const seg = Math.hypot(nx - x, nz - z), inner = r.children[0];
    if (along === 'z') inner.rotation.y = Math.PI / 2; // uzun kenar x'e
    inner.position.copy(rc).applyEuler(inner.rotation).negate(); // halatı kendi ortasına al
    r.scale.set(seg / len, ps, ps);
    r.position.set((x + nx) / 2, H * 0.62, (z + nz) / 2); r.rotation.y = -Math.atan2(nz - z, nx - x);
    g.add(r);
  });
  return true;
}

export function makePlot(name: string): THREE.Group {
  const g = new THREE.Group();
  if (!plotFence(g)) {
    for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      g.add(cy(0.07, 0.09, 0.7, Wd.log, x, 0.35, z, 6), blob(0.1, Wd.dark, x, 0.72, z), blob(0.22, St.warm, x, 0.08, z, 1.3, 0.5, 1.3));
    }
    for (const s of [-1, 1]) g.add(bx(3.2, 0.04, 0.04, PALETTE.accent.rope, 0, 0.55, s * 1.6), bx(0.04, 0.04, 3.2, PALETTE.accent.rope, s * 1.6, 0.55, 0));
  }
  g.add(
    cy(0.06, 0.07, 1.5, Wd.dark, 0, 0.75, 1.9, 6),
    bx(1.4, 0.55, 0.08, PALETTE.accent.signboard, 0, 1.3, 1.94), bx(1.5, 0.65, 0.06, Wd.dark, 0, 1.3, 1.9),
    bx(0.8, 0.14, 0.5, Wd.plank, 1.0, 0.07, 0.3), bx(0.7, 0.14, 0.45, Wd.oak, 1.0, 0.21, 0.3),
  );
  const l = makeLabel(name, 2.4, '#ffe9a8');
  l.position.set(0, 2.3, 1.9);
  g.add(l);
  return shadows(g, true, false) as THREE.Group;
}

export function makeBuilding(id: BuildingId, level: number, variant = 0): THREE.Group {
  const g = new THREE.Group();
  const lv = Math.max(1, level);
  const rodTiers = PALETTE.accent.rodTiers;
  const R = PALETTE.roof;
  const SC: Partial<Record<BuildingId, number>> = { kulube: 1.5, oltaAtolyesi: 1.5, bicakci: 1.5, rayAtolyesi: 1.5, lonca: 1.5, oduncuKampi: 1.4, tasOcagi: 1.3, tersane: 1.2, denizFeneri: 1.2, muze: 1.25 };

  switch (id) {
    case 'kulube': {
      const [lo, hi] = KULUBE_ROOFS[variant % 5];
      // seviye: 1 tek modül, 2 arka ek oda + baca/duman, 3 ikinci kat, 4 çiçeklikler, 5 geniş 2 katlı: kat çıkmaları, veranda, bayrak/fener
      const w = lv >= 5 ? 4.6 : lv >= 4 ? 3.4 : 3.2, d = lv >= 5 ? 4.0 : lv >= 4 ? 3.2 : 3, h = lv >= 3 ? 3.9 : 2.1, wall = KULUBE_WALLS[variant % 5];
      const yt = 0.4 + h, fz = d / 2, rise = (d / 2) * 0.78;
      g.add(house({ w, d, h, wall, lo, hi, chimney: lv >= 2 || variant % 2 === 0, smoke: lv >= 2, windows: lv >= 3 ? 4 : 2, shutters: lv >= 2, flowers: lv >= 4, canopy: lv < 5, pots: true, porch: lv < 5 }));
      if (lv >= 2) {
        const az = -(d / 2 + 0.7), aw = w * 0.7;
        g.add(
          bx(aw + 0.2, 0.4, 1.6, St.warm, 0, 0.2, az), bx(aw, 1.6, 1.4, wall, 0, 1.2, az),
          bx(0.16, 1.6, 0.16, Wd.oakDark, -aw / 2, 1.2, az + 0.7), bx(0.16, 1.6, 0.16, Wd.oakDark, aw / 2, 1.2, az + 0.7),
          roofAt(0, az, aw, 1.4, 0.75, 0.3, lo, hi, wall, false, 2.0),
          bx(0.7, 1.1, 0.06, Wd.oakDark, aw / 4, 0.95, az + 0.72), bx(0.84, 0.1, 0.1, Wd.dark, aw / 4, 1.55, az + 0.74),
          cy(0.26, 0.24, 0.6, Wd.timber, -aw / 2 - 0.2, 0.7, az + 0.3, 8), cy(0.265, 0.265, 0.05, Mt.ironDark, -aw / 2 - 0.2, 0.55, az + 0.3, 8),
        );
        addWindow(g, -aw / 4, 1.2, az + 0.7, 0, { size: 0.55 });
      }
      if (lv >= 4) for (const sx of [-1, 1]) g.add(bx(0.26, 0.04, 1.0, Wd.oakDark, sx * (w / 2 + 0.1), 1.0, 0.6));
      if (lv >= 5) {
        for (const x of [-0.95, 0.95]) dormer(g, x, yt, d, rise, 0.4, lo, hi, wall);
        for (const x of [-0.85, 0.85]) g.add(cy(0.08, 0.09, 2.3, Wd.dark, x, 1.55, fz + 1.15, 6));
        g.add(bx(2.0, 0.35, 1.2, St.warm, 0, 0.175, fz + 0.65), bx(2.1, 0.05, 1.2, Wd.plank, 0, 0.375, fz + 0.65), bx(2.1, 0.1, 0.06, Wd.dark, 0, 0.3, fz + 1.23), bx(1.9, 0.1, 0.1, Wd.dark, 0, 2.7, fz + 1.15), roofAt(0, fz + 0.5, 2.1, 1.3, 0.55, 0.2, lo, hi, wall, true, 2.7, 5));
        g.add(banner(0xb83a3a, -w / 2 - 0.35, 0, fz + 0.2, 3.0), lantern(w / 2 + 0.05, 2.1, fz + 0.55), cy(0.04, 0.04, 0.5, Wd.dark, w / 2 + 0.05, 2.45, fz + 0.45, 6));
        g.add(blob(0.2, gold, 0, yt + rise + 0.28, 0), bx(0.04, 0.3, 0.04, Wd.dark, 0, yt + rise + 0.1, 0));
      }
      break;
    }
    case 'oltaAtolyesi': {
      const w = 3.6 + lv * 0.45, d = 3.3 + lv * 0.3, h = 2.3 + lv * 0.3, rf = lv >= 2 ? SLATE : WOODR, yt = 0.4 + h, fz = d / 2, rise = (d / 2) * 0.78, wallC = 0xcaa06b;
      g.add(house({ w, d, h, wall: wallC, lo: rf[0], hi: rf[1], windows: lv >= 2 ? 4 : 2, shutters: true, flowers: lv >= 3, trim: Wd.walnut, chimney: lv >= 3, smoke: lv >= 3 }));
      for (const sx of [-1, 1]) for (let z = -d / 2 + 0.3; z <= d / 2 - 0.2; z += 0.55) if (Math.abs(z) > 0.7) g.add(bx(0.05, h - 0.1, 0.06, Wd.oakDark, sx * (w / 2 + 0.03), 0.4 + h / 2, z));
      // saçaktan sarkan oltalar
      for (let i = 0; i < 2 + lv; i++) {
        const x = -w / 2 + 0.7 + i * 0.5, len = 0.9 + (i % 3) * 0.35;
        g.add(bx(0.02, len, 0.02, 0xe0e6ea, x, yt - len / 2 - 0.05, fz + 0.35), blob(0.08, i % 2 ? PALETTE.accent.red : 0xf5f2eb, x, yt - len - 0.1, fz + 0.35), rot(arcM(0.05, 0.015, Math.PI * 1.3, 0xdfe6ea, x, yt - len - 0.28, fz + 0.35), 0, 0, 0.5));
      }
      // olta rafı + duvara yaslı oltalar
      const rx = -(w / 2 + 0.5);
      g.add(bx(0.1, 1.8, 0.1, Wd.dark, rx, 0.9, 0.9), bx(0.1, 1.8, 0.1, Wd.dark, rx, 0.9, 2.0), bx(0.12, 0.1, 1.2, Wd.dark, rx, 1.7, 1.45), bx(0.12, 0.1, 1.2, Wd.dark, rx, 0.8, 1.45));
      for (let i = 0; i < 2 + lv; i++) g.add(rot(cy(0.015, 0.03, 3.0, rodTiers[i % 5], rx - 0.3 - (i % 3) * 0.1, 1.6, 0.8 + i * 0.25, 5), 0, 0, 0.25));
      g.add(signPost(w / 2 + 0.5, fz + 0.5, 1.5, 1.2, PALETTE.accent.green, iconHook(), -1, 3.6));
      const sxl = -(w / 2 + 0.9);
      if (lv === 2) {
        const aw = grp(sxl, 2.3, 0.2);
        for (let i = 0; i < 6; i++) aw.add(bx(0.3, 0.1, 2.0, i % 2 ? PALETTE.wall.cream : PALETTE.accent.blue, -0.75 + i * 0.3, 0, 0));
        aw.rotation.z = 0.28;
        g.add(aw, cy(0.05, 0.06, 2.2, Wd.dark, sxl - 0.9, 1.1, 1.1, 6), cy(0.05, 0.06, 2.0, Wd.dark, sxl - 0.9, 1.1, -0.8, 6), bx(1.2, 0.07, 0.6, Wd.oakDark, sxl, 0.6, 0.2));
      }
      if (lv >= 3) {
        g.add(bx(1.5, 2.0, 2.4, 0xb98a55, sxl, 1.4, -0.3), bx(0.7, 1.5, 0.06, Wd.oakDark, sxl, 1.15, 0.92), rot(bx(1.9, 0.12, 2.8, SLATE[0], sxl - 0.1, 2.5, -0.3), 0, 0, 0.22), crate(w / 2 + 0.9, fz + 0.2), barrel(w / 2 + 1.0, fz - 0.7));
        dormer(g, 0, yt, d, rise, 0.4, rf[0], rf[1], wallC);
        g.add(lantern(w / 2 - 0.2, 1.9, fz + 0.5));
      }
      if (lv >= 4) {
        for (const x of [-1.3, 1.3]) dormer(g, x, yt, d, rise, 0.4, rf[0], rf[1], wallC);
        const ty = yt + rise;
        g.add(cy(0.05, 0.06, 1.0, Mt.ironDark, 0, ty + 0.4, 0, 6), rot(arcM(0.3, 0.05, Math.PI * 1.3, gold, 0, ty + 0.95, 0), 0, 0, Math.PI * 0.8), banner(PALETTE.accent.blue, w / 2 - 0.1, yt - 0.3, -d / 2 + 0.2, 2.0));
      }
      break;
    }
    case 'bicakci': {
      const w = 3.4 + lv * 0.4, d = 3.2 + lv * 0.35, h = 2.2 + lv * 0.25, yt = 0.4 + h, fz = d / 2, rise = (d / 2) * 0.78;
      const stone = lv >= 2, rf = stone ? DSLATE : WOODR, wallC = stone ? 0x6f757a : 0xc79d66;
      g.add(house({ w, d, h, wall: wallC, lo: rf[0], hi: rf[1], windows: 0, sideWindows: !stone, door: Wd.charred, trim: stone ? Wd.walnut : Wd.dark, canopy: false, brace: !stone }));
      addWindow(g, w * 0.3, 1.15, fz, 0, { shutters: stone, trim: stone ? 0xcfd3d6 : undefined });
      if (stone) {
        for (let i = 1; i <= 3; i++) g.add(bx(w + 0.03, 0.05, d + 0.03, 0x555b60, 0, 0.4 + i * (h / 4), 0));
        const fx = -w * 0.3;
        g.add(bx(1.5, 1.3, 0.12, St.dark, fx, 1.05, fz + 0.07), bx(1.05, 0.85, 0.1, glowMat(PALETTE.glow.forge, PALETTE.glow.forgeEmissive), fx, 0.95, fz + 0.14), bx(1.7, 0.16, 0.34, St.base, fx, 1.78, fz + 0.14), bx(1.7, 0.14, 0.5, St.mid, fx, 0.42, fz + 0.3), blob(0.14, 0x3a3a3a, fx - 0.4, 0.55, fz + 0.4, 1, 0.6, 1), blob(0.12, 0x3a3a3a, fx + 0.35, 0.55, fz + 0.45, 1, 0.6, 1));
      } else addWindow(g, -w * 0.3, 1.15, fz, 0);
      // baca: L1 küçük tuğla, L2+ uzun taş baca
      const cx = -w * 0.28, cz = -d * 0.18, top = yt + rise + (stone ? 1.8 : 0.8), cw = stone ? 0.9 : 0.55;
      g.add(bx(cw, top - yt + 0.4, cw, stone ? St.dark : St.brick, cx, (top + yt - 0.4) / 2, cz), bx(cw + 0.18, 0.14, cw + 0.18, St.brickCap, cx, top, cz), bx(cw + 0.1, 0.08, cw + 0.1, St.brickCap, cx, top - 0.6, cz), smoke(cx, top + 0.3, cz));
      // dev bıçak tabelası
      const bxk = w * 0.42;
      const knife = grp(0, 1.2, 0, rot(grp(0, 0, 0,
        ext('bigblade', [[-0.3, 0], [-0.3, 1.5], [0.05, 2.0], [0.3, 1.0], [0.3, 0]], 0.1, Mt.blade, 0, 0.5, 0), bx(0.08, 1.7, 0.12, Mt.steel, -0.22, 1.35, 0),
        bx(0.2, 0.9, 0.16, Wd.charred, 0, -0.35, 0), bx(0.44, 0.12, 0.18, lv >= 4 ? gold : metal(Mt.iron), 0, 0.12, 0), blob(0.05, gold, 0, -0.1, 0.09), blob(0.05, gold, 0, -0.55, 0.09),
      ), 0, 0, -0.12));
      g.add(cy(0.08, 0.11, 1.3, Wd.dark, bxk, 0.65, fz + 0.6, 6), bx(0.8, 0.12, 0.14, Wd.dark, bxk, 1.2, fz + 0.6), grp(bxk, 0, fz + 0.6, knife));
      // örs + bileği taşı
      const ax = w / 2 + 0.9;
      g.add(bx(0.5, 0.45, 0.4, Wd.charred, ax, 0.22, 0.6), bx(0.95, 0.18, 0.4, metal(Mt.ironDark), ax, 0.54, 0.6), bx(0.5, 0.12, 0.3, metal(Mt.ironDark), ax, 0.4, 0.6), ext('hornA', [[0, 0], [0.45, 0], [0, 0.18]], 0.3, metal(Mt.ironDark), ax + 0.45, 0.6, 0.6));
      g.add(grp(ax, 0, -0.6, bx(0.1, 0.9, 0.1, Wd.dark, -0.4, 0.45, 0), bx(0.1, 0.9, 0.1, Wd.dark, 0.4, 0.45, 0), bx(0.9, 0.08, 0.1, Wd.dark, 0, 0.95, 0), rot(cy(0.42, 0.42, 0.14, St.rockHigh, 0, 0.62, 0, 14), 0, 0, Math.PI / 2), rot(cy(0.1, 0.1, 0.9, Mt.ironDark, 0, 0.62, 0, 6), 0, 0, Math.PI / 2)));
      g.add(barrel(-(w / 2 + 0.8), fz - 0.4), banner(Mt.iron, -(w / 2 + 0.5), 0, fz + 0.8, 2.0));
      if (lv >= 2) g.add(crate(-(w / 2 + 0.9), fz - 1.4), bx(1.0, 0.6, 0.8, 0x3a3a3a, -(w / 2 + 0.9), 0.3, 0.2));
      if (lv >= 3) {
        const canopy = bx(1.9, 0.1, 2.2, Mt.dark, ax + 0.1, 2.5, 1.4);
        canopy.rotation.z = -0.22;
        g.add(canopy, cy(0.06, 0.07, 2.3, Wd.charred, ax + 1.0, 1.15, 2.3, 6), lantern(ax + 1.0, 2.1, 2.3), bx(1.3, 0.08, 0.1, Wd.dark, ax - 0.1, 1.7, 0.2), ...[0, 1, 2].map((i) => bx(0.1, 0.5, 0.04, Mt.blade, ax - 0.55 + i * 0.5, 1.45, 0.2)));
      }
      if (lv >= 4) g.add(ext('roofknife', [[-0.1, 0], [-0.1, 0.8], [0, 1.0], [0.12, 0.7], [0.12, 0]], 0.08, gold, 0, yt + rise + 0.3, 0), bx(0.2, 0.22, 0.12, Wd.charred, 0, yt + rise + 0.1, 0), banner(PALETTE.accent.red, w / 2 - 0.1, yt - 0.3, -d / 2 + 0.2, 2.0));
      break;
    }
    case 'lonca': {
      // L1 derme çatma ahşap salon; L2 taş tabanlı kremsi ev; L3 3 katlı salon (çatı pencereleri, bayrak); L4 avlulu; L5 kuleli taş kale
      const w = [4.6, 5.2, 5.6, 5.8, 5.2][lv - 1], d = [3.4, 4.0, 4.6, 5.0, 4.6][lv - 1], h = [2.7, 3.4, 5.4, 5.6, 5.6][lv - 1];
      const wallC = lv === 1 ? 0xc89a62 : PALETTE.wall.plaster, rise = lv === 1 ? 1.6 : 1.5, yt = 0.4 + h, fz = d / 2;
      g.add(house({ w, d, h, wall: wallC, lo: TILE[0], hi: TILE[1], windows: 2, chimney: lv >= 2, ridgeZ: true, rise, ov: 0.45, shutters: lv >= 2, flowers: lv >= 3, canopy: false, trim: Wd.walnut, bands: lv >= 3 ? [2.2, 4.0] : [] }));
      if (lv >= 2) g.add(bx(w + 0.06, lv >= 5 ? 2.2 : 1.3, d + 0.06, St.warm, 0, 0.4 + (lv >= 5 ? 1.1 : 0.65), 0), bx(w + 0.14, 0.12, d + 0.14, St.mid, 0, 0.4 + (lv >= 5 ? 2.2 : 1.3), 0));
      if (lv >= 3) {
        for (const x of [-w * 0.3, w * 0.3]) for (const y of [2.95, 4.75]) addWindow(g, x, y, fz, 0, { shutters: true });
        for (const y of [2.95, 4.75]) addWindow(g, 0, y, fz, 0);
        for (const sx of [-1, 1]) for (const z of [-d * 0.25, d * 0.25]) for (const y of [2.95, 4.75]) addWindow(g, sx * w / 2, y, z, sx * Math.PI / 2, { size: 0.65, shutters: true });
      }
      // basamaklar
      g.add(bx(2.8, 0.2, 1, St.warm, 0, 0.5, fz + 0.7), bx(3.2, 0.2, 1.4, St.mid, 0, 0.3, fz + 0.9), bx(3.6, 0.2, 1.8, St.warm, 0, 0.1, fz + 1.1));
      // alındaki arma + flama
      g.add(grp(0, yt + rise * 0.42, fz + 0.02, board(lv === 1 ? 0.8 : 1.1, lv === 1 ? 0.8 : 1.1, Wd.timber, iconShield(), Wd.dark)));
      g.add(cy(0.03, 0.04, 0.9, Wd.dark, 0, yt + rise + 0.45, 0, 6), ext('flag', [[0, 0], [0.9, 0.15], [0, 0.4]], 0.04, PALETTE.accent.red, 0.45, yt + rise + 0.7, 0));
      for (let i = 0; i < Math.min(3, lv); i++) g.add(banner([PALETTE.accent.red, PALETTE.accent.blue, Mt.goldWarm][i], -w / 2 - 0.3 + (i * (w + 0.6)) / 2, 0, fz + 1.8, 2.8));
      if (lv >= 2) {
        for (const s of [-1, 1]) g.add(cy(0.12, 0.14, 2.6, PALETTE.wall.linen, s * 1.2, 1.7, fz + 1.0, 10), bx(0.34, 0.12, 0.34, PALETTE.wall.linen, s * 1.2, 3.02, fz + 1.0), bx(0.36, 0.14, 0.36, St.warm, s * 1.2, 0.42, fz + 1.0));
        g.add(roofAt(0, fz + 1.0, 2.9, 1.5, 0.6, 0.25, TILE[0], TILE[1], wallC, false, 3.1, 5), bx(2.8, 0.14, 0.14, Wd.dark, 0, 3.04, fz + 1.0));
      }
      if (lv >= 3) {
        for (const sx of [-1, 1]) for (const z of [-d * 0.22, d * 0.22]) {
          const hx = w / 2 + 0.45, x = sx * hx * 0.5, ry = rise * (1 - 0.5);
          g.add(bx(0.9, 0.7, 0.95, wallC, x, yt + ry, z), roofAt(x, z, 0.9, 0.95, 0.4, 0.15, TILE[0], TILE[1], wallC, false, yt + ry + 0.35, 4));
          addWindow(g, x + sx * 0.46, yt + ry, z, sx * Math.PI / 2, { size: 0.4 });
        }
        g.add(lantern(-1.2, 2.5, fz + 0.35), lantern(1.2, 2.5, fz + 0.35));
      }
      if (lv >= 4) {
        const zw = fz + 2.1, xw = lv >= 5 ? 3.2 : w / 2 + 0.6;
        for (const s of [-1, 1]) {
          g.add(bx(xw - 1.2, 0.9, 0.35, St.warm, s * (xw + 1.2) / 2, 0.45, zw), bx(xw - 1.1, 0.12, 0.45, St.mid, s * (xw + 1.2) / 2, 0.96, zw), bx(0.35, 0.9, zw - fz, St.warm, s * xw, 0.45, (zw + fz) / 2), bx(0.45, 0.12, zw - fz, St.mid, s * xw, 0.96, (zw + fz) / 2));
          g.add(bx(0.55, 1.7, 0.55, St.warm, s * 1.2, 0.85, zw), bx(0.7, 0.14, 0.7, St.mid, s * 1.2, 1.75, zw), blob(0.18, gold, s * 1.2, 1.98, zw), lantern(s * 1.2, 1.5, zw + 0.4));
        }
      }
      if (lv >= 5) {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          const tx = sx * 3.2, tz = sz === 1 ? fz + 0.1 : -(fz + 0.1);
          g.add(cy(0.9, 1.0, 6.2, St.warm, tx, 3.1, tz, 10), cy(0.97, 0.97, 0.16, St.mid, tx, 6.2, tz, 10), mesh(sg('towercone', () => new THREE.ConeGeometry(1.2, 1.7, 10)), std(TILE[0]), tx, 7.1, tz), cy(0.03, 0.03, 0.7, Wd.dark, tx, 8.3, tz, 5), ext('twflag', [[0, 0], [0.6, 0.12], [0, 0.3]], 0.03, PALETTE.accent.red, tx + 0.3, 8.45, tz));
          g.add(bx(0.34, 0.6, 0.06, Wd.charred, tx, 3.0, tz + sz * 0.95));
          addWindow(g, tx, 4.4, tz + sz * 0.93, sz > 0 ? 0 : Math.PI, { size: 0.45 });
        }
        g.add(blob(0.26, gold, 0, yt + rise + 1.6, 0));
      }
      break;
    }
    case 'rayAtolyesi': {
      const brick = lv >= 3, open = lv === 2, wallC = brick ? St.brick : Wd.timber, rf = lv === 1 ? WOODR : SLATE;
      g.add(bx(5.7, 0.4, 4.5, St.warm, 0, 0.2, 0), bx(5.8, 0.08, 4.6, St.mid, 0, 0.36, 0));
      if (open) g.add(bx(5.2, 1.0, 0.2, wallC, 0, 0.9, -2.0));
      else g.add(bx(5.2, 2.5, 0.2, wallC, 0, 1.8, -2.0), bx(0.2, 2.5, 4.0, wallC, -2.6, 1.8, 0), bx(0.2, 2.5, 4.0, wallC, 2.6, 1.8, 0));
      for (let i = -4; i <= 4 && lv === 1; i++) g.add(bx(0.07, 2.5, 0.05, Wd.oakDark, i * 0.58, 1.8, -1.89), bx(0.05, 2.5, 0.07, Wd.oakDark, -2.5, 1.8, i * 0.45), bx(0.05, 2.5, 0.07, Wd.oakDark, 2.5, 1.8, i * 0.45));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bx(0.3, 2.9, 0.3, Wd.walnut, sx * 2.6, 1.85, sz * 2.0));
      g.add(bx(5.5, 0.2, 0.2, Wd.walnut, 0, 3.2, 2.0), bx(5.3, 0.14, 0.2, Wd.dark, 0, 3.05, -2.0));
      g.add(roofGroup(5.0, 4.0, 1.5, 0.45, ...rf, wallC, true, 3.25, 8));
      if (open) for (const z of [-1.4, 0, 1.4]) {
        g.add(bx(5.2, 0.16, 0.16, Wd.walnut, 0, 3.15, z), bx(0.14, 1.3, 0.14, Wd.walnut, 0, 3.8, z), link(new THREE.Vector3(-2.5, 3.08, z), new THREE.Vector3(0, 4.28, z), 0.12, Wd.oakDark), link(new THREE.Vector3(2.5, 3.08, z), new THREE.Vector3(0, 4.28, z), 0.12, Wd.oakDark));
      }
      if (!open) {
        addWindow(g, -2.72, 1.3, 0, -Math.PI / 2, { size: 0.72, trim: Wd.oak });
        addWindow(g, 2.72, 1.3, 0, Math.PI / 2, { size: 0.72, trim: Wd.oak });
      }
      g.add(grp(0, 4.2, 2.1, board(1.3, 1.3, Mt.dark, iconWheel(), Wd.walnut)));
      // raylar: binanın içine giren traversli kısa ray
      for (let i = 0; i < 9; i++) g.add(bx(1.2, 0.07, 0.22, Wd.dark, 0, 0.2, -1.4 + i * 0.65), bx(1.0, 0.04, 0.2, 0x8a8f8c, 0, 0.16, -1.4 + i * 0.65));
      g.add(bx(0.08, 0.1, 5.6, metal(Mt.ironDark), -0.35, 0.28, 1.25), bx(0.08, 0.1, 5.6, metal(Mt.ironDark), 0.35, 0.28, 1.25));
      for (let i = 0; i < 1 + lv; i++) g.add(arcM(0.38, 0.07, Math.PI * 2, metal(Mt.ironDark), -1.8 + i * 0.9, 0.8, -1.5), cy(0.1, 0.1, 0.12, gold, -1.8 + i * 0.9, 0.8, -1.5, 6).rotateX(Math.PI / 2));
      g.add(bx(1.6, 0.9, 0.9, Wd.dark, 1.7, 0.85, -0.6), bx(1.7, 0.1, 1.0, Wd.oak, 1.7, 1.35, -0.6), bx(0.3, 0.3, 0.3, Mt.ironDark, 1.7, 1.55, -0.6));
      g.add(lantern(2.2, 2.35, 2.15), lantern(-2.2, 2.35, 2.15));
      if (lv === 2) g.add(bx(5.9, 0.18, 0.22, metal(Mt.ironDark), 0, 2.7, 2.05), bx(0.18, 2.5, 0.18, metal(Mt.ironDark), -2.8, 1.5, 2.1), bx(0.18, 2.5, 0.18, metal(Mt.ironDark), 2.8, 1.5, 2.1));
      if (lv >= 3) {
        for (const x of [-2.3, 0, 2.3]) g.add(bx(0.9, 2.6, 0.22, St.brick, x, 1.7, 2.0), bx(0.96, 0.12, 0.26, St.warm, x, 0.46, 2.0));
        for (const x of [-1.15, 1.15]) g.add(arcM(0.78, 0.1, Math.PI, St.light, x, 2.2, 2.08), bx(1.4, 0.7, 0.22, St.brick, x, 2.95, 2.0));
        g.add(bx(0.9, 3.4, 0.9, St.brick, 1.8, 4.5, -1.2), bx(1.1, 0.16, 1.1, St.brickCap, 1.8, 6.25, -1.2), bx(1.0, 0.1, 1.0, St.brickCap, 1.8, 5.6, -1.2), smoke(1.8, 6.5, -1.2));
      }
      break;
    }
    case 'oduncuKampi': {
      const chop = () => g.add(cy(0.4, 0.46, 0.5, Wd.bark, 2.8, 0.25, 1.9, 8), cy(0.34, 0.34, 0.02, Wd.light, 2.8, 0.51, 1.9, 8), bx(0.06, 0.7, 0.06, Wd.dark, 2.8, 0.85, 1.9), bx(0.3, 0.2, 0.05, Mt.iron, 2.9, 1.15, 1.9), bx(0.22, 0.14, 0.06, Mt.steel, 2.92, 1.2, 1.9));
      if (lv === 1) {
        // kütük duvarlı kulübe + küçük veranda
        const w = 4.0, d = 3.0;
        g.add(bx(w + 0.5, 0.3, d + 0.5, St.warm, 0, 0.15, 0));
        for (let i = 0; i < 6; i++) {
          const y = 0.5 + i * 0.4;
          g.add(rot(cy(0.2, 0.2, w + 0.5, Wd.log, 0, y, -d / 2, 7), 0, 0, Math.PI / 2));
          if (i < 5) for (const s of [-1, 1]) { const a = 0.5, b = w / 2 + 0.25; g.add(rot(cy(0.2, 0.2, b - a, Wd.log, (s * (a + b)) / 2, y, d / 2, 7), 0, 0, Math.PI / 2)); }
          else g.add(rot(cy(0.2, 0.2, w + 0.5, Wd.log, 0, y, d / 2, 7), 0, 0, Math.PI / 2));
          for (const s of [-1, 1]) g.add(rot(cy(0.2, 0.2, d + 0.5, Wd.timber, (s * w) / 2, y + 0.2, 0, 7), Math.PI / 2, 0, 0));
        }
        g.add(roofGroup(w, d, 1.2, 0.55, ...WOODR, Wd.log, false, 2.95, 8), bx(0.9, 1.75, 0.1, Wd.dark, 0, 1.4, d / 2 + 0.02), bx(0.14, 1.9, 0.14, Wd.walnut, -0.55, 1.45, d / 2 + 0.1), bx(0.14, 1.9, 0.14, Wd.walnut, 0.55, 1.45, d / 2 + 0.1), bx(1.3, 0.16, 0.14, Wd.walnut, 0, 2.4, d / 2 + 0.1));
        addWindow(g, 1.5, 1.5, d / 2 + 0.22, 0, { size: 0.6 });
        for (const x of [-0.95, 0.95]) g.add(cy(0.09, 0.1, 2.3, Wd.dark, x, 1.45, d / 2 + 1.2, 6));
        g.add(rot(bx(2.4, 0.1, 1.5, Wd.timber, 0, 2.55, d / 2 + 0.75), 0.22, 0, 0), bx(2.0, 0.14, 1.0, Wd.plank, 0, 0.37, d / 2 + 0.75));
        chop();
        g.add(logPile(-3.1, 0.2, 3), logPile(3.1, -0.9, 3));
        break;
      }
      // L2+: açık ahşap çardak, sık kiriş/çıta çatı
      const len = 4.2 + (lv >= 3 ? 1.0 : 0), by = 2.7;
      for (const [x, z] of [[-1.9, -1.2], [1.9, -1.2], [-1.9, 1.2], [1.9, 1.2]]) g.add(cy(0.12, 0.14, 2.7, Wd.dark, x, 1.35, z, 7), bx(0.5, 0.3, 0.5, St.warm, x, 0.15, z));
      for (const s of [-1, 1]) g.add(bx(len, 0.16, 0.18, Wd.dark, 0, by, s * 1.2), rot(bx(0.1, 0.8, 0.1, Wd.oakDark, s * 1.6, by - 0.4, 1.2), 0, 0, -s * 0.7), rot(bx(0.1, 0.8, 0.1, Wd.oakDark, s * 1.6, by - 0.4, -1.2), 0, 0, -s * 0.7));
      for (let i = 0; i < 9; i++) g.add(bx(0.12, 0.12, 2.8, Wd.timber, -len / 2 + 0.2 + (i * (len - 0.4)) / 8, by + 0.12, 0));
      for (let i = 0; i < 7; i++) g.add(bx(len + 0.2, 0.05, 0.22, Wd.plank, 0, by + 0.22, -1.2 + i * 0.4));
      for (let i = 0; i < Math.min(5, lv + 1); i++) g.add(logPile(-1.2 + (i % 3) * 1.3, i < 3 ? 0.2 : -2.6, lv >= 4 ? 4 : 3));
      for (const s of [-1, 1]) g.add(bx(0.03, 0.5, 0.03, Mt.ironDark, s * 0.55, 2.4, 1.22));
      g.add(grp(0, 1.65, 1.25, board(1.3, 0.85, Wd.cedar, scl(iconAxe(), 0.8))));
      chop();
      if (lv >= 2) g.add(bx(1.5, 0.9, 0.9, Wd.plank, -2.7, 0.45, 1.5), bx(1.6, 0.1, 1.0, Wd.oak, -2.7, 0.92, 1.5), bx(0.12, 0.45, 0.8, Wd.dark, -3.3, 0.23, 1.4));
      if (lv >= 3) g.add(lantern(2.2, 2.3, 1.35), bx(0.18, 2.6, 0.18, Wd.dark, 2.5, 1.3, 1.2), bx(0.5, 0.08, 0.08, Wd.dark, 2.25, 2.5, 1.2));
      if (lv >= 4) {
        g.add(bx(1.4, 0.5, 0.9, Wd.oak, -3.4, 0.62, -1.4), rot(bx(1.1, 0.07, 0.07, Wd.dark, -4.2, 0.7, -1.4), 0, 0, 0.3), rot(cy(0.35, 0.35, 0.1, Wd.dark, -3.4, 0.35, -0.9, 10), Math.PI / 2, 0, 0), rot(cy(0.35, 0.35, 0.1, Wd.dark, -3.4, 0.35, -1.9, 10), Math.PI / 2, 0, 0));
        for (let i = 0; i < 3; i++) g.add(rot(cy(0.14, 0.14, 1.1, Wd.log, -3.4 + (i - 1) * 0.3, 0.98, -1.4, 6), 0, 0, Math.PI / 2));
        g.add(rot(cy(0.42, 0.42, 0.04, metal(Mt.steel), -3.0, 0.9, 1.6, 12), 0, 0, Math.PI / 2));
      }
      if (lv >= 5) {
        for (const [x, z] of [[-1.1, -0.9], [1.1, -0.9], [-1.1, 0.7], [1.1, 0.7]]) g.add(cy(0.1, 0.11, 2.1, Wd.dark, x, by + 1.0, z, 6));
        g.add(bx(2.7, 0.16, 2.3, Wd.plank, 0, by + 2.1, -0.1), bx(2.8, 0.7, 0.08, Wd.timber, 0, by + 2.5, -1.15), bx(2.8, 0.7, 0.08, Wd.timber, 0, by + 2.5, 0.95), bx(0.08, 0.7, 2.2, Wd.timber, -1.3, by + 2.5, -0.1), bx(0.08, 0.7, 2.2, Wd.timber, 1.3, by + 2.5, -0.1));
        g.add(mesh(sg('pyr4', () => new THREE.ConeGeometry(2.0, 1.2, 4).rotateY(Math.PI / 4)), std(0x8a5230), 0, by + 3.45, -0.1), banner(PALETTE.accent.red, 0, by + 3.6, -0.1, 1.0));
        for (let i = 0; i < 7; i++) g.add(bx(0.5, 0.05, 0.05, Wd.dark, 2.15, 0.3 + i * 0.45, 0.2).rotateZ(0));
        g.add(rot(bx(0.07, 3.8, 0.07, Wd.dark, 2.0, 1.9, 0.0), 0, 0, 0.12), rot(bx(0.07, 3.8, 0.07, Wd.dark, 2.0, 1.9, 0.4), 0, 0, 0.12));
      }
      break;
    }
    case 'tasOcagi': {
      const rnd = rng(31);
      const spots: [number, number, number, number][] = [
        [-1.8, -2.5, 1.2, 0.3], [0.7, -2.9, 1.4, 0.3], [2.5, -2.3, 1.1, 0.3], [-0.4, -1.4, 0.8, 0.25], [-3.2, -1.7, 0.85, 0.25], [3.4, -1.0, 0.75, 0.2],
        [0.1, -2.8, 0.95, 1.2], [-1.8, -2.4, 0.8, 1.05], [1.9, -2.6, 0.75, 1.0], [-2.7, -3.3, 1.0, 0.4],
      ];
      const n = [4, 5, 7, 9, 10][Math.min(lv, 5) - 1];
      const lows = [St.dark, St.base, St.rockMid], highs = [St.mid, St.rockHigh, St.light];
      for (let i = 0; i < n; i++) { const [x, z, r, y] = spots[i]; g.add(chunk(r, rnd, x, y, z, 1.1, lows[i % 3], highs[(i + 1) % 3])); }
      // ahşap A-çatkı derrik (L5'te yüksek vinç)
      if (lv < 5) {
        g.add(grp(-1.6, 0, 0.4,
          rot(bx(0.14, 3.2, 0.14, Wd.dark, -0.42, 1.55, 0), 0, 0, -0.26), rot(bx(0.14, 3.2, 0.14, Wd.dark, 0.42, 1.55, 0), 0, 0, 0.26), bx(1.0, 0.1, 0.1, Wd.oakDark, 0, 1.0, 0),
          blob(0.12, Mt.ironDark, 0, 3.1, 0), bx(0.03, 1.5, 0.03, PALETTE.accent.rope, 0, 2.35, 0), bx(0.3, 0.2, 0.3, Mt.ironDark, 0, 1.55, 0), bx(0.6, 0.45, 0.6, St.quarry, 0, 1.15, 0)));
      } else {
        g.add(bx(0.4, 5.0, 0.4, Wd.timber, 2.9, 2.5, 0.6), bx(0.6, 0.3, 0.6, St.warm, 2.9, 0.15, 0.6), bx(3.6, 0.2, 0.2, Wd.dark, 1.1, 4.9, 0.6), bx(0.7, 0.5, 0.6, St.base, 3.4, 4.8, 0.6),
          link(new THREE.Vector3(2.9, 3.6, 0.6), new THREE.Vector3(-0.1, 4.9, 0.6), 0.14, Wd.oakDark), bx(0.03, 2.4, 0.03, PALETTE.accent.rope, -0.1, 3.7, 0.6), rot(arcM(0.14, 0.04, Math.PI * 1.4, Mt.ironDark, -0.1, 2.4, 0.6), 0, 0, Math.PI * 0.8), bx(0.5, 0.4, 0.5, St.quarry, -0.1, 1.8, 0.6));
      }
      // kesme taş blokları + el arabası
      for (let i = 0; i < 2 + lv; i++) g.add(bx(0.55, 0.38, 0.55, i % 2 ? St.rockHigh : St.light, 2.4 + (i % 2) * 0.6, 0.19 + Math.floor(i / 2) * 0.38, 2.0));
      g.add(grp(0.4, 0, 2.2, bx(0.8, 0.12, 0.55, Wd.oak, 0, 0.5, 0), bx(0.8, 0.3, 0.06, Wd.plank, 0, 0.62, 0.27), bx(0.8, 0.3, 0.06, Wd.plank, 0, 0.62, -0.27), rot(cy(0.22, 0.22, 0.08, Wd.dark, -0.55, 0.22, 0, 8), Math.PI / 2, 0, 0), rot(bx(0.9, 0.05, 0.05, Wd.dark, 0.7, 0.55, 0.22), 0, 0, 0.1), rot(bx(0.9, 0.05, 0.05, Wd.dark, 0.7, 0.55, -0.22), 0, 0, 0.1), blob(0.2, St.rockHigh, 0, 0.75, 0, 1.4, 0.8, 1), blob(0.15, St.light, 0.2, 0.7, 0.1)));
      g.add(signPost(3.5, 0.6, 1.0, 0.8, Mt.slate, iconPick(), -1, 2.5));
      if (lv >= 2) {
        g.add(bx(2.6, 0.14, 0.9, Wd.timber, -0.2, 0.3, -0.5), bx(0.14, 0.3, 0.14, Wd.dark, -1.3, 0.1, -0.5), bx(0.14, 0.3, 0.14, Wd.dark, 1.0, 0.1, -0.5), bx(0.08, 0.1, 2.2, metal(Mt.iron), -0.55, 0.22, 0.8), bx(0.08, 0.1, 2.2, metal(Mt.iron), 0.15, 0.22, 0.8));
        g.add(bx(0.9, 0.5, 0.7, Wd.oak, -0.2, 0.55, 0.8), bx(0.8, 0.12, 0.6, St.ore, -0.2, 0.85, 0.8), rot(cy(0.1, 0.1, 0.1, Mt.ironDark, -0.5, 0.28, 0.8, 6), 0, 0, Math.PI / 2), rot(cy(0.1, 0.1, 0.1, Mt.ironDark, 0.1, 0.28, 0.8, 6), 0, 0, Math.PI / 2));
      }
      if (lv >= 3) g.add(crate(-3.0, 1.4), crate(-2.2, 1.9), lantern(-3.2, 2.2, 0.2), bx(0.12, 2.3, 0.12, Wd.dark, -3.2, 1.15, 0.2));
      if (lv >= 4) g.add(bx(0.1, 1.5, 0.1, Wd.dark, -3.0, 0.75, -0.3), bx(0.1, 1.5, 0.1, Wd.dark, -1.9, 0.75, -0.3), bx(1.3, 0.08, 0.08, Wd.dark, -2.45, 1.4, -0.3), ...[0, 1, 2].map((i) => rot(bx(0.06, 0.9, 0.05, Wd.light, -2.8 + i * 0.35, 0.95, -0.2), 0, 0, 0.15)));
      break;
    }
    case 'tersane': {
      // yerel −z yönü denize bakar: kızak, iskele ve vinç −z'ye uzanır (su çizilmez); +z kara tarafı
      const cX = 1.6, cY = 1.18;
      const deck = kitParts([...[0, 1, 2, 3, 4].flatMap((k): Put[] => [-0.8, 0.8].map((x) => ({ n: 'zemin_tahta', x: cX + x, y: -0.06, z: 1.76 - k * 1.88, sx: 0.8, sz: 0.94 }))),
        { n: 'kasa_bos', x: -1.0, y: 0, z: 1.0, ry: 0.3 }, { n: 'fici', x: -0.9, y: 0, z: 2.0, sx: 0.8, sy: 0.8, sz: 0.8 }]);
      if (deck) g.add(deck);
      const ramp = bx(3.2, 0.2, 9.4, Wd.cedar, cX, 0.12, -2.0); ramp.visible = !deck;
      g.add(ramp, bx(0.14, 0.14, 9.2, Wd.dark, 0.3, 0.26, -2.0), bx(0.14, 0.14, 9.2, Wd.dark, 2.9, 0.26, -2.0));
      if (!deck) for (let i = 0; i < 11; i++) g.add(bx(3.2, 0.1, 0.16, Wd.timber, cX, 0.25, 2.2 - i * 0.9));
      // yapılan tekne: seviyeye göre Hunyuan teknesi, kızağın üstünde takozlarda (yoksa kod iskeleti)
      const ship = glbModel('makeBoat_tier' + Math.min(4, lv));
      if (ship) {
        const bt = makeBoat(Math.min(4, lv)), L0 = [0, 5.0, 5.6, 6.4, 7.0][Math.min(4, lv)];
        bt.updateMatrixWorld(true);
        const b0 = new THREE.Box3().setFromObject(bt), k = L0 / (b0.max.z - b0.min.z);
        bt.scale.setScalar(k); bt.rotation.y = Math.PI; // pruva denize (-z)
        bt.position.set(cX, 0.42 - b0.min.y * k, -2.0); g.add(bt);
        for (const z of [-3.6, -0.6]) for (const sx of [-1, 1]) g.add(rot(bx(0.14, 1.1, 0.14, Wd.timber, cX + sx * 0.95, 0.7, z), 0, 0, sx * 0.45));
      }
      const prof = (z: number) => 0.95 * Math.sqrt(Math.max(0.12, 1 - Math.pow((z + 1.0) / 3.4, 2)));
      const pt = (j: number, th: number) => { const z = 1.0 - 0.6 * j, R0 = prof(z); return new THREE.Vector3(cX + Math.cos(th) * R0, cY - Math.sin(th) * R0 * 0.95, z); };
      if (!ship) {
      const last = lv === 1 ? 6 : 8, THS = [0, Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.75, Math.PI];
      for (let j = 0; j <= last; j++) for (let k = 0; k < 4; k++) g.add(link(pt(j, THS[k]), pt(j, THS[k + 1]), 0.1, Wd.plank));
      for (let j = 0; j < last; j++) {
        g.add(link(pt(j, Math.PI / 2), pt(j + 1, Math.PI / 2), 0.2, Wd.timber));
        for (const th of [0, Math.PI]) g.add(link(pt(j, th), pt(j + 1, th), 0.14, Wd.oak));
        if (lv >= 2) for (const th of [Math.PI * 0.25, Math.PI * 0.75]) g.add(link(pt(j, th), pt(j + 1, th), 0.12, Wd.cedar));
        if (lv >= 3) for (const th of [Math.PI * 0.125, Math.PI * 0.375, Math.PI * 0.625, Math.PI * 0.875]) g.add(link(pt(j, th), pt(j + 1, th), 0.1, Wd.cedar));
      }
      if (lv >= 3) g.add(cy(0.06, 0.07, 3.8, Wd.timber, cX, 2.9, -0.5, 7), bx(0.05, 2.2, 1.4, PALETTE.wall.cream, cX, 3.3, 0.2));
      }
      // L1: çatkı portal vinç; L2+: yüksek ahşap vinç + iskele
      const vinc1 = lv === 1 ? kitParts([{ n: 'vinc', x: 4.2, y: 0, z: -0.6, ry: Math.PI / 2 }]) : null;
      if (vinc1) g.add(vinc1);
      else if (lv === 1) {
        g.add(bx(0.18, 3.6, 0.18, Wd.dark, 0.0, 1.8, -1.0), bx(0.18, 3.6, 0.18, Wd.dark, 3.2, 1.8, -1.0), bx(3.4, 0.18, 0.18, Wd.dark, 1.6, 3.6, -1.0), link(new THREE.Vector3(0, 2.6, -1), new THREE.Vector3(0.9, 3.6, -1), 0.1, Wd.oakDark), link(new THREE.Vector3(3.2, 2.6, -1), new THREE.Vector3(2.3, 3.6, -1), 0.1, Wd.oakDark), bx(0.03, 1.2, 0.03, PALETTE.accent.rope, 1.6, 3.0, -1.0), blob(0.14, Mt.ironDark, 1.6, 2.4, -1.0));
      } else {
        const crane = kitParts([{ n: 'vinc', x: 4.5, y: 0, z: -0.6, ry: Math.PI / 2 }, ...[0, 1, 2, 3].map((k): Put => ({ n: 'iskele', x: 4.5, y: 0, z: 0.2 - k * 1.94, ry: Math.PI / 2 }))]);
        if (crane) g.add(crane); else {
        g.add(bx(0.4, 5.6, 0.4, Wd.timber, 4.5, 2.8, -0.6), bx(3.2, 0.2, 0.2, Wd.dark, 2.9, 5.4, -0.6), link(new THREE.Vector3(4.5, 4.2, -0.6), new THREE.Vector3(1.9, 5.4, -0.6), 0.14, Wd.oakDark), bx(0.03, 2.6, 0.03, PALETTE.accent.rope, 1.9, 4.0, -0.6), rot(arcM(0.14, 0.04, Math.PI * 1.4, Mt.ironDark, 1.9, 2.6, -0.6), 0, 0, Math.PI * 0.8));
        g.add(bx(1.4, 0.14, 7.5, Wd.plank, 4.5, 0.3, -2.6), bx(1.5, 0.1, 0.12, Wd.dark, 4.5, 0.42, -6.3));
        for (let i = 0; i < 5; i++) g.add(bx(0.14, 0.9, 0.14, Wd.dark, 3.85, 0.1, 0.6 - i * 1.7), bx(0.14, 0.9, 0.14, Wd.dark, 5.15, 0.1, 0.6 - i * 1.7));
        for (let i = 0; i < 14; i++) g.add(bx(1.4, 0.03, 0.1, Wd.light, 4.5, 0.4, 0.9 - i * 0.55));
        g.add(lantern(5.1, 1.6, -1.8), bx(0.1, 1.5, 0.1, Wd.dark, 5.1, 0.95, -1.8));
        }
      }
      if (lv >= 3 && !deck) g.add(blob(0.5, Wd.cedar, 4.5, 0.55, -7.0, 0.9, 0.45, 2.4), blob(0.4, Wd.light, 4.5, 0.65, -7.0, 0.75, 0.3, 2.0), bx(0.9, 0.06, 0.1, Wd.dark, 4.5, 0.75, -7.1));
      const kulube1 = lv === 1 ? kitHouse({ w: 2, floors: ['ahsap'], roof: 'ahsap', door: 0 }) : null;
      if (lv >= 2) {
        const hk = kitHouse({ w: 2, floors: ['siva'], roof: lv >= 3 ? 'kiremit' : 'arduvaz', door: 0, baca: lv >= 3, cicek: true });
        const hs = hk ?? house({ w: 3.6, d: 3, h: 2.4, wall: PALETTE.wall.ship, lo: (lv >= 3 ? TILE : SLATE)[0], hi: (lv >= 3 ? TILE : SLATE)[1], shutters: true, trim: Wd.walnut, chimney: lv >= 3 });
        if (!hk) hs.scale.setScalar(1.25);
        hs.position.set(-3.6, 0, 1.2);
        g.add(hs); if (!hk) g.add(signPost(-1.0, 3.4, 1.3, 1.0, PALETTE.roof.harborLow, iconAnchor(), -1, 3.2)); if (!deck) g.add(crate(-1.0, 1.0), barrel(-0.9, 2.0));
      } else if (kulube1) { kulube1.position.set(-3.6, 0, 1.2); g.add(kulube1); } else g.add(bx(2.4, 1.6, 1.8, Wd.plank, -3.0, 0.8, 1.4), rot(bx(2.8, 0.1, 2.2, WOODR[0], -3.0, 1.9, 1.4), 0, 0, 0.12), crate(-1.4, 1.0));
      const logs = glbModel('odun_yigini');
      if (logs) { if (lv >= 2) { logs.position.set(-2.2, 0, -2.6); logs.rotation.y = 0.2; g.add(logs); } } else for (let i = 1; i < lv; i++) g.add(logPile(-1.6, -0.4 - i * 0.9, 2));
      if (lv >= 4 && !deck) g.add(banner(PALETTE.accent.red, -1.4, 0, 2.6, 2.6), bx(0.2, 0.9, 0.2, Wd.dark, 3.4, 0.45, -6.4), bx(0.2, 0.9, 0.2, Wd.dark, 5.6, 0.45, -6.4));
      break;
    }
    case 'denizFeneri': {
      // kaya kaide −z'de iskele kısa tahta; su çizilmez
      const rnd = rng(5);
      const nr = 6 + lv * 2;
      for (let i = 0; i < nr; i++) {
        const a = 0.3 + (i / nr) * Math.PI * 2;
        if (lv >= 2 && Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < 0.8) continue;
        const rad = 2.0 + rnd() * 0.5 + (i % 2) * 0.5;
        g.add(chunk(1.0 + rnd() * 0.7 + lv * 0.08, rnd, Math.cos(a) * rad, 0.15, Math.sin(a) * rad, 1.1, i % 2 ? St.base : St.dark, i % 3 ? St.rockHigh : St.mid));
      }
      if (lv >= 3) for (let i = 0; i < lv - 1; i++) { const a = i * 2.1 + 0.5; g.add(chunk(0.8 + rnd() * 0.3, rnd, Math.cos(a) * 1.7, 0.85, Math.sin(a) * 1.7, 1.0, St.base, St.light)); }
      const n = 3 + lv;
      for (let i = 0; i < n; i++) {
        const rTop = 1.3 - i * 0.09, rBot = 1.4 - i * 0.09, cyy = 0.85 + i * 1.7;
        g.add(cy(rTop, rBot, 1.7, i % 2 ? PALETTE.accent.red : PALETTE.wall.cream, 0, cyy, 0, 12));
        if (i > 0 && i < n - 1) addWindow(g, 0, cyy, (rTop + rBot) / 2 - 0.02, 0, { size: 0.42 });
      }
      const top = n * 1.7;
      g.add(
        cy(1.15, 1.15, 0.2, Mt.ironDark, 0, top + 0.1, 0, 12),
        mesh(sg('beacon', () => new THREE.CylinderGeometry(0.62, 0.62, 1, 12)), glowMat(PALETTE.glow.headlamp, PALETTE.glow.beaconEmissive), 0, top + 0.7, 0),
        mesh(sg('beaconcap', () => new THREE.ConeGeometry(1, 1, 12)), std(PALETTE.accent.red), 0, top + 1.7, 0), blob(0.12, Mt.ironDark, 0, top + 2.3, 0),
        bx(1.1, 1.95, 0.08, St.warm, 0, 0.98, 1.36), bx(0.96, 1.85, 0.1, Wd.charred, 0, 0.93, 1.4), bx(1.18, 0.1, 0.2, Wd.dark, 0, 1.97, 1.4),
      );
      if (lv >= 2) {
        const hs = house({ w: 2.4, d: 2.2, h: 2.0, wall: PALETTE.wall.cream, lo: TILE[0], hi: TILE[1], windows: 1, sideWindows: false, brace: false });
        hs.scale.setScalar(1.25);
        hs.position.set(-2.3, 0, 0.6);
        g.add(hs);
      }
      if (lv >= 3) g.add(mesh(sg('lamptorus', () => new THREE.TorusGeometry(1.12, 0.05, 6, 24).rotateX(Math.PI / 2)), std(Mt.ironDark), 0, top + 0.45, 0));
      if (lv >= 4) {
        g.add(blob(0.2, gold, 0, top + 2.45, 0), bx(1.3, 0.14, 3.2, Wd.plank, 0, 0.28, -4.4), bx(0.14, 0.7, 0.14, Wd.dark, -0.55, 0.15, -5.8), bx(0.14, 0.7, 0.14, Wd.dark, 0.55, 0.15, -5.8), bx(0.14, 0.7, 0.14, Wd.dark, -0.55, 0.15, -3.2), bx(0.14, 0.7, 0.14, Wd.dark, 0.55, 0.15, -3.2));
        for (let i = 0; i < 6; i++) g.add(bx(1.4, 0.03, 0.1, Wd.light, 0, 0.37, -3.0 - i * 0.5));
      }
      break;
    }
    case 'muze': {
      const mw = 0xe9dfc6, mwW = 0xd8cba9;
      g.add(
        bx(7.0, 0.25, 5.0, St.marbleStep, 0, 0.12, 0), bx(6.7, 0.25, 4.7, mwW, 0, 0.37, 0),
        bx(5.6, 2.8, 3.6, mw, 0, 1.9, -0.2), bx(6.7, 0.4, 4.7, mwW, 0, 3.5, 0),
        bx(6.8, 0.14, 4.8, St.marbleStep, 0, 3.77, 0),
      );
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) g.add(bx(0.06, 2.4, 0.4, mwW, s * 2.8, 1.9, -1.4 + k * 0.9));
      for (let i = 0; i < 5; i++) {
        const x = -2.6 + i * 1.3;
        g.add(cy(0.22, 0.25, 2.7, St.marbleLight, x, 1.85, 1.95, 10), bx(0.6, 0.12, 0.6, mwW, x, 0.56, 1.95), bx(0.62, 0.18, 0.62, mwW, x, 3.3, 1.95), bx(0.46, 0.08, 0.46, mw, x, 3.15, 1.95));
      }
      // alınlık: kiremit çatı + mermer üçgen üstünde balık iskeleti kabartması
      g.add(roofGroup(6.7, 4.7, 1.5, 0.3, ...SLATE, St.marbleWarm, true, 3.84, 8));
      const bone = 0x9d947c, py = 3.84 + 0.55, pz = 2.36;
      g.add(bx(1.8, 0.07, 0.06, bone, 0, py, pz), blob(0.17, bone, 0.95, py, pz, 1.2, 0.9, 0.5), ext('fishtail', [[0, 0], [-0.4, 0.3], [-0.4, -0.3]], 0.06, bone, -0.95, py, pz));
      for (let i = 0; i < 6; i++) { const x = -0.65 + i * 0.28, s = 0.34 - Math.abs(i - 2.2) * 0.04; g.add(rot(bx(0.05, s, 0.05, bone, x, py + s / 2 - 0.01, pz), 0, 0, 0.35), rot(bx(0.05, s, 0.05, bone, x, py - s / 2 + 0.01, pz), 0, 0, -0.35)); }
      g.add(
        bx(1.3, 2.15, 0.1, mwW, 0, 1.56, 1.6), bx(1.1, 2.0, 0.12, Wd.charred, 0, 1.5, 1.64), bx(1.5, 0.14, 0.2, mwW, 0, 2.7, 1.65),
        blob(0.05, gold, -0.14, 1.48, 1.72), blob(0.05, gold, 0.14, 1.48, 1.72), bx(3.2, 0.2, 1.2, St.marbleStep, 0, 0.1, 2.9), bx(3.0, 0.2, 0.9, St.marbleStep, 0, 0.3, 2.8),
      );
      addWindow(g, -2.82, 1.9, -0.2, -Math.PI / 2, { size: 0.9, trim: mwW });
      addWindow(g, 2.82, 1.9, -0.2, Math.PI / 2, { size: 0.9, trim: mwW });
      break;
    }
    case 'pazar': {
      const stalls = Math.min(3, 1 + Math.floor(lv / 3));
      for (let s = 0; s < stalls; s++) {
        const st = new THREE.Group();
        st.add(
          bx(3.6, 0.12, 2.3, St.warm, 0, 0.06, -0.3), bx(3.2, 1, 1, Wd.oak, 0, 0.52, 0), bx(3.5, 0.1, 1.2, Wd.light, 0, 1.06, 0),
          bx(3.2, 1.15, 0.1, PALETTE.wall.linen, 0, 1.55, -1.25), bx(3.4, 0.12, 0.14, Wd.dark, 0, 2.15, -1.25),
          bx(0.68, 0.44, 0.05, Wd.oakDark, -0.95, 0.58, 0.52), bx(0.56, 0.32, 0.06, Wd.charred, -0.95, 0.58, 0.53),
        );
        for (const px of [-1.52, 0, 1.52]) st.add(bx(0.1, 0.96, 0.08, Wd.oakDark, px, 0.54, 0.5));
        for (const x of [-1.65, 1.65]) {
          st.add(cy(0.07, 0.08, 3, Wd.dark, x, 1.5, 0.55, 7), cy(0.07, 0.08, 3.4, Wd.dark, x, 1.7, -1.25, 7), bx(0.08, 0.1, 1.85, Wd.dark, x, 3.05, -0.35), blob(0.1, Wd.dark, x, 3.08, 0.57));
        }
        st.add(bx(3.54, 0.1, 0.12, Wd.dark, 0, 3.36, -1.28), bx(3.54, 0.08, 0.36, R.kulube[0][0], 0, 3.38, -1.16), bx(3.4, 0.12, 0.12, Wd.dark, 0, 3.0, 0.57));
        for (let i = 0; i < 8; i++) {
          const col = i % 2 ? PALETTE.wall.cream : [PALETTE.accent.coral, PALETTE.accent.blue, PALETTE.accent.green][s];
          const a = bx(0.435, 0.06, 2.2, col, -1.52 + i * 0.435, 3.16, -0.35);
          a.rotation.x = -0.2;
          st.add(a, mesh(sg('flap', () => new THREE.CircleGeometry(0.2175, 8, Math.PI, Math.PI)), std(col, { side: THREE.DoubleSide }), -1.52 + i * 0.435, 2.95, 0.73));
        }
        const c1 = makeCrate(0.8), c2 = makeCrate(0.8);
        c1.group.position.set(-0.8, 1.11, 0.05);
        c2.group.position.set(0.5, 1.11, 0.05);
        st.add(c1.group, c2.group, lantern(1.5, 2.55, 0.5));
        if (lv >= 2) st.add(lantern(-1.5, 2.55, 0.5));
        if (lv >= 5) st.add(cy(0.28, 0.24, 0.7, Wd.timber, 1.9, 0.35, 0.5, 8), cy(0.3, 0.3, 0.05, Mt.ironDark, 1.9, 0.5, 0.5, 8));
        if (lv >= 6) for (let i = 0; i < 6; i++) st.add(ext('bunt', [[-0.12, 0], [0.12, 0], [0, -0.26]], 0.02, [PALETTE.accent.coral, PALETTE.accent.blue, Mt.goldWarm][i % 3], -1.25 + i * 0.5, 2.82, 0.58));
        st.position.set((s - (stalls - 1) / 2) * 4.2, 0, 0);
        g.add(st);
      }
      // tezgâhlar arasında ön kiriş; ortadan terazili tabela, üstte altın sikke
      const bw = stalls * 4.2 - 0.6;
      g.add(bx(bw, 0.14, 0.14, Wd.dark, 0, 3.0, 0.57));
      for (const s of [-1, 1]) g.add(bx(0.03, 0.4, 0.03, Mt.ironDark, s * 0.6, 2.78, 0.6));
      g.add(grp(0, 2.15, 0.6, board(1.4, 0.85, PALETTE.accent.signboard, scl(iconCoin(), 0.78))));
      const cr = 0.34 + Math.min(0.2, lv * 0.02);
      const coin = mesh(sg(`coin:${cr}`, () => new THREE.CylinderGeometry(cr, cr, 0.07, 18)), gold, 0, 3.6 + (lv >= 8 ? 0.3 : 0), 0.6);
      coin.rotation.x = Math.PI / 2;
      g.add(coin, cy(0.04, 0.05, 0.5 + (lv >= 8 ? 0.3 : 0), Wd.dark, 0, 3.3, 0.6, 5), cy(0.34, 0.3, 0.75, Wd.timber, -2.6, 0.38, 1.2, 10), cy(0.35, 0.35, 0.06, Mt.ironDark, -2.6, 0.7, 1.2, 10));
      if (lv >= 4) g.add(banner(PALETTE.accent.coral, -2.4, 0, 1.1, 3.0), banner(Mt.goldWarm, 2.4, 0, 1.1, 3.0));
      if (lv >= 8) g.add(bx(stalls * 4.0, 0.14, 0.14, gold, 0, 3.45, 0.6));
      if (lv >= 10) for (const s of [-1, 1]) g.add(blob(0.2, gold, s * (stalls * 2.1 - 0.4), 3.15, 0.57));
      break;
    }
    case 'balikhane': {
      // uzun çatı: tezgâhlar altında durur; ön yarıda (kameradan görünen) kasa, fıçı, masa, balık askısı
      const W = 20, D = 10.4, H = 4.0 + lv * 0.1, rise = 2.2;
      for (const x of [-W / 2, -W / 4, 0, W / 4, W / 2]) for (const z of [-D / 2, D / 2]) g.add(cy(0.12, 0.14, H, Wd.dark, x, H / 2, z, 6), bx(0.5, 0.2, 0.5, St.warm, x, 0.1, z));
      g.add(bx(W + 0.4, 0.16, 0.16, Wd.dark, 0, H, -D / 2), bx(W + 0.4, 0.16, 0.16, Wd.dark, 0, H, D / 2), bx(0.18, 0.18, D + 0.4, Wd.dark, -W / 2, H, 0), bx(0.18, 0.18, D + 0.4, Wd.dark, W / 2, H, 0));
      g.add(roofGroup(W + 0.6, D, rise, 0.8, ...TILE, Wd.plank, false, H + 0.05, 6));
      g.add(crate(-8.4, 4.4), crate(-8.4, 4.4, 0.62, 1), crate(-7.5, 4.9, 0, 2), fishRack(-3.2, 4.7, 4), crate(6.8, 4.5, 0, 3));
      if (lv >= 2) g.add(crate(7.7, 4.4, 0, 1), crate(8.4, 4.9), fishRack(3.2, 4.7, 4), bx(1.6, 0.5, 0.9, Wd.oak, -6.0, 0.25, 3.8));
      if (lv >= 3) g.add(barrel(8.8, 3.4), barrel(8.0, 2.6), barrel(-8.8, 3.4), barrel(-8.2, 2.6), barrel(-9.0, 2.2));
      if (lv >= 4) g.add(fishTable(-4.6, 3.6), fishTable(4.6, 3.6));
      if (lv >= 5) g.add(fishTable(0, 3.6), barrel(-6.8, 2.2), barrel(6.8, 2.0), crate(0, 4.9), crate(1.0, 4.9, 0, 1));
      g.add(lantern(-W / 4, H - 0.4, 0), lantern(W / 4, H - 0.4, 0));
      if (lv >= 2) for (const x of [-W / 4, 0, W / 4]) g.add(bx(0.16, 0.16, D, Wd.dark, x, H, 0));
      if (lv >= 2) for (const x of [-W / 4, 0, W / 4]) for (const s of [-1, 1]) g.add(rot(bx(0.12, 1.1, 0.12, Wd.oakDark, x, H - 0.6, s * (D / 2 - 0.55)), s * 0.7, 0, 0));
      if (lv >= 3) g.add(bx(W + 1.6, 0.2, 0.34, Wd.timber, 0, H + 0.05 + rise + 0.05, 0), lantern(0, H - 0.4, 0));
      if (lv >= 4) {
        // çatı üstü havalık/fener kutusu
        g.add(bx(3.4, 0.9, 1.8, Wd.plank, 0, H + rise + 0.45, 0), roofGroup(3.4, 1.8, 0.7, 0.3, ...TILE, Wd.plank, true, H + rise + 0.9));
      }
      if (lv >= 5) g.add(cy(0.04, 0.05, 1.1, Wd.dark, 0, H + rise + 2.2, 0, 5), grp(0, H + rise + 2.8, 0, blob(0.2, gold), scl(iconFish(0xc58b35), 0.8)), banner(PALETTE.accent.blue, -W / 2, 0, D / 2 + 0.3, 3.2), banner(PALETTE.accent.red, W / 2, 0, D / 2 + 0.3, 3.2));
      break;
    }
  }
  const S = SC[id] ?? 1;
  if (S !== 1) g.scale.setScalar(S);
  const kit = kitRecipe(id, lv, variant);
  if (kit) { const k = kitHouse(kit); if (k) return k; } // modüler bina (parçalar yüklenene kadar kod modeli)
  if (id === 'balikhane') { // uzun açık sundurma; kasa/fıçı/tezgâh kod modelindeki yerlerinde
    const ex: Put[] = [{ n: 'kasa_bos', x: -8.4, y: 0, z: 4.4 }, { n: 'kasa_bos', x: -7.5, y: 0, z: 4.9, ry: 1.2 }, { n: 'kasa_bos', x: 6.8, y: 0, z: 4.5, ry: 0.4 }];
    if (lv >= 2) ex.push({ n: 'kasa_bos', x: 7.7, y: 0, z: 4.4 }, { n: 'kasa_bos', x: 8.4, y: 0, z: 4.9 });
    if (lv >= 3) for (const [x, z] of [[8.8, 3.4], [8.0, 2.6], [-8.8, 3.4], [-8.2, 2.6], [-9.0, 2.2]]) ex.push({ n: 'fici', x, y: 0, z, sx: 0.8, sy: 0.8, sz: 0.8 });
    const k = kitShed(20, 10.4, 4.0 + lv * 0.1, 'kiremit', 24, ex.map((e) => ({ ...e, opt: true })));
    if (k) return k;
  }
  const parts = kitLayout(id, lv);
  if (parts) {
    const k = kitParts(parts);
    if (k && id === 'pazar') { // tenteler: satıcı z=-0,8'de, tezgâh önde
      const n = Math.min(3, Math.max(1, lv)), cols = [0xb8322c, 0x2f63b0, 0x2e7d5b];
      for (let i = 0; i < n; i++) { const a = makeAwning(cols[i % 3], 3.1, 2.4, 2.45); if (!a) return shadows(g) as THREE.Group; a.position.set((i - (n - 1) / 2) * 4.2, 0, -0.4); k.add(a); }
    }
    if (k) return k;
  }
  return shadows(g) as THREE.Group;
}

/** Ev olmayan modüler yapılar: parça adları mod/ öneksiz, konumlar bina yerel ekseninde (ön yüz +Z). */
function kitLayout(id: BuildingId, lv: number): Put[] | null {
  const P: Put[] = [];
  switch (id) {
    case 'denizFeneri': { // taban + seviye kadar gövde (beyaz/kırmızı) + galeri + lamba odası + kubbe
      let y = 0;
      P.push({ n: 'fener_taban', x: 0, y, z: 0 }); y += 2.0;
      for (let i = 0; i < Math.min(3, Math.max(1, lv)); i++) { P.push({ n: i % 2 ? 'fener_govde_kirmizi' : 'fener_govde_beyaz', x: 0, y, z: 0 }); y += 3.0; }
      P.push({ n: 'fener_galeri', x: 0, y: y - 0.1, z: 0 }); y += 1.1;
      P.push({ n: 'fener_lamba_odasi', x: 0, y, z: 0 }); y += 2.0;
      P.push({ n: 'fener_kubbe', x: 0, y: y - 0.05, z: 0 });
      return P;
    }
    case 'pazar': { // her tezgâh: tente + tezgâh, satıcılar batı yanda (-X'e bakar)
      const n = Math.min(3, Math.max(1, lv));
      // yerel x = satıcı sırası (village: dünya z'si boyunca 4.2 aralık), satıcı z = -0.8'de +z'ye (müşteriye) bakar
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 4.2;
        P.push({ n: 'tezgah', x, y: 0, z: 0.4, sx: 1.45, sy: 1.1, sz: 1.2 }); // tente kodla (makeAwning): önde orta direk olmasın
        P.push({ opt: true, n: 'fici', x: x + 1.0, y: 0, z: -2.3, sx: 0.8, sy: 0.8, sz: 0.8 }, { opt: true, n: 'kasa_bos', x: x - 1.0, y: 0, z: -2.3 });
      }
      return P;
    }
    case 'oduncuKampi': { // ahşap sundurma + kütükler + çit
      for (const [x, z] of [[-1.9, 1.3], [1.9, 1.3], [-1.9, -1.3], [1.9, -1.3]]) P.push({ n: 'sundurma_direk', x, y: 0, z, sx: 0.5, sz: 0.5 });
      P.push({ n: 'sundurma_cati_ahsap', x: 0, y: 3.2, z: 0 });
      P.push({ n: 'odun_kutugu', x: -0.8, y: 0, z: 0.2 }, { n: 'odun_kutugu', x: 0.6, y: 0, z: -0.4, ry: 1.1 });
      if (lv >= 2) P.push({ opt: true, n: 'cit', x: 0, y: 0, z: -2.6, ry: Math.PI }, { opt: true, n: 'cit', x: -3.2, y: 0, z: -1.2, ry: Math.PI / 2 });
      if (lv >= 3) P.push({ opt: true, n: 'odun_kutugu', x: 3.0, y: 0, z: 1.6 }, { opt: true, n: 'odun_kutugu', x: 3.2, y: 0, z: 0.6, ry: 0.5 });
      return P;
    }
    case 'tasOcagi': { // vinç + taş blok yığınları
      P.push({ n: 'vinc', x: 0, y: 0, z: 0, ry: -0.6 });
      P.push({ n: 'tas_blok_yigini', x: 2.2, y: 0, z: 1.2 }, { n: 'tas_blok_yigini', x: -2.0, y: 0, z: 1.5, ry: 0.8 });
      if (lv >= 2) P.push({ opt: true, n: 'tas_blok_yigini', x: 2.6, y: 0, z: -1.6, ry: 1.9 });
      if (lv >= 3) P.push({ opt: true, n: 'kasa_bos', x: -2.4, y: 0, z: -1.2 });
      return P;
    }
    default:
      return null;
  }
}

/** Modüler bina tarifleri (gerçek metre; SC ölçeği uygulanmaz). Tarifi olmayan binalar kod modeliyle çizilir. */
function kitRecipe(id: BuildingId, lv: number, variant: number): HouseSpec | null {
  const roof = (['kiremit', 'kiremit', 'arduvaz', 'kiremit', 'ahsap'] as const)[variant % 5]; // kulübeler arasında çatı çeşitliliği
  switch (id) {
    case 'kulube':
      if (lv === 1) return { w: 2, floors: ['ahsap'], roof: 'ahsap' };
      if (lv === 2) return { w: 3, floors: ['ahsap'], roof, baca: true };
      if (lv === 3) return { w: 2, floors: ['catki', 'catki'], roof, cicek: true };
      if (lv === 4) return { w: 3, floors: ['catki', 'catki'], roof, baca: true, cicek: true };
      return { w: 3, floors: ['catki', 'catki'], roof, balkon: true, catiPencere: 1, baca: true, cicek: true };
    case 'oltaAtolyesi':
      if (lv <= 1) return { w: 2, floors: ['ahsap'], roof: 'ahsap', tabela: 'olta' };
      if (lv === 2) return { w: 3, floors: ['catki'], roof: 'kiremit', vitrin: true, tabela: 'olta', cicek: true };
      return { w: 3, floors: ['tas', 'catki'], roof: 'kiremit', vitrin: true, tabela: 'olta', baca: true, cicek: true, catiPencere: lv >= 4 ? 1 : 0 };
    case 'bicakci':
      if (lv <= 1) return { w: 2, floors: ['tas'], roof: 'arduvaz', tabela: 'bicak' };
      if (lv === 2) return { w: 3, floors: ['tas'], roof: 'arduvaz', vitrin: true, tabela: 'bicak', baca: true };
      return { w: 3, floors: ['tas', 'catki'], roof: 'arduvaz', vitrin: true, tabela: 'bicak', baca: true, catiPencere: lv >= 4 ? 1 : 0 };
    case 'lonca':
      if (lv <= 1) return { w: 2, floors: ['siva'], roof: 'kiremit', door: 0, giris: true }; // giriş 2 modül: kapı yola (x=0) ortalansın diye genişlik hep çift
      if (lv === 2) return { w: 4, floors: ['siva'], roof: 'kiremit', door: 1, giris: true, tabela: 'lonca', baca: true };
      if (lv === 3) return { w: 4, floors: ['tas', 'siva'], roof: 'kiremit', door: 1, giris: true, tabela: 'lonca', baca: true };
      return { w: 6, floors: ['tas', 'siva'], roof: 'arduvaz', door: 2, giris: true, tabela: 'lonca', baca: true, catiPencere: 2, balkon: lv >= 5 };
    case 'muze':
      return { w: 3, floors: lv >= 3 ? ['mermer', 'mermer'] : ['mermer'], roof: 'arduvaz', portik: true };
    case 'rayAtolyesi':
      if (lv <= 1) return { w: 3, floors: ['tugla'], roof: 'arduvaz', door: 0, bigDoor: true, tabela: 'ray' };
      return { w: 4, floors: lv >= 3 ? ['tugla', 'tugla'] : ['tugla'], roof: 'arduvaz', door: 1, bigDoor: true, tabela: 'ray', baca: true };
    default:
      return null;
  }
}
