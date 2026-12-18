// Kodla üretilen low-poly modeller: karakter, olta, tekne, binalar, tezgâh, ray, ağaç, kaya.
import { registerSeasonMat } from './seasons';
import * as THREE from 'three';
import type { RodId } from '../data/balance';
import { boatFlagDef, boatPaintDef, rodSkinDef, type BoatFlag } from '../data/cosmetics';
import { hash, roadCrossings } from './layout';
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
const rockMat = registerSharedMaterial(vertexStd({ roughness: ROUGHNESS.matte, map: getTexture('stone', 2, 2) }));
export const roofMat = registerSharedMaterial(vertexStd({ roughness: ROUGHNESS.foliage, map: getTexture('roof', 4, 2) }));
const barkMat = registerSharedMaterial(std(PALETTE.wood.bark, { roughness: ROUGHNESS.matte }));

export function makePine(rnd: () => number) {
  const t = new THREE.Group();
  t.add(mesh(sharedGeometry('pine-trunk', () => new THREE.CylinderGeometry(0.12, 0.24, 1.6, 9)), barkMat, 0, 0.8, 0));
  for (let i = 0; i < 4; i++) {
    const radius = 1.35 - i * 0.28;
    const geo = sharedGeometry(`pine-leaf:${radius}`, () => gradientColors(new THREE.ConeGeometry(radius, 1.5, 11), PALETTE.terrain.pineLow, PALETTE.terrain.pineHigh));
    const m = mesh(geo, leafMat, 0, 1.6 + i * 0.82, 0);
    m.rotation.y = rnd() * 3;
    t.add(m);
  }
  return t;
}
export function makeLeafy(rnd: () => number, low: number = PALETTE.terrain.leafLow, high: number = PALETTE.terrain.leafHigh) {
  const t = new THREE.Group();
  t.add(mesh(sharedGeometry('leafy-trunk', () => new THREE.CylinderGeometry(0.16, 0.28, 2, 9)), barkMat, 0, 1, 0));
  const blobs: [number, number, number, number][] = [[0, 2.9, 0, 1.3], [0.8, 2.5, 0.3, 0.9], [-0.7, 2.6, -0.3, 0.95], [0.1, 3.6, -0.2, 0.9], [-0.2, 2.4, 0.8, 0.8]];
  for (const [x, y, z, r] of blobs) {
    const geo = sharedGeometry(`leafy:${r}:${low}:${high}`, () => {
      const g = new THREE.IcosahedronGeometry(r, 1);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + (hash(p.getX(i) * 9, p.getY(i) * 7) - 0.5) * 0.25), p.getY(i) * 0.85, p.getZ(i) * (1 + (hash(p.getZ(i) * 5, p.getY(i) * 3) - 0.5) * 0.25));
      return gradientColors(g, low, high);
    });
    const m = mesh(geo, leafMat, x, y, z);
    m.rotation.y = rnd() * 3;
    t.add(m);
  }
  return t;
}
export function makeRock(s: number, rnd: () => number, low: number = PALETTE.stone.base, high: number = PALETTE.stone.rockHigh) {
  const g = new THREE.IcosahedronGeometry(s, 1);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + (hash(Math.round(p.getX(i) * 20), Math.round(p.getY(i) * 20 + p.getZ(i) * 33)) - 0.5) * 0.35;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7, p.getZ(i) * k);
  }
  const m = mesh(gradientColors(g, low, high), rockMat);
  m.rotation.y = rnd() * 6;
  return m;
}

const lampGlass = glowMat(PALETTE.glow.lamp, PALETTE.glow.lampEmissive);
export const windowGlass = glowMat(PALETTE.glow.window, PALETTE.glow.windowEmissive);
export function lantern(x: number, y: number, z: number) {
  const g = new THREE.Group();
  g.add(box(0.26, 0.05, 0.26, PALETTE.metal.ironDark, 0, 0.2, 0), box(0.26, 0.05, 0.26, PALETTE.metal.ironDark, 0, -0.2, 0), mesh(new THREE.BoxGeometry(0.2, 0.36, 0.2), lampGlass));
  g.position.set(x, y, z);
  return g;
}
export function lampPost(x: number, z: number, h = 2.8) {
  const g = new THREE.Group();
  g.add(cyl(0.06, 0.08, h, PALETTE.wood.lampPost, 0, h / 2, 0, 8), box(0.5, 0.06, 0.06, PALETTE.wood.lampPost, 0.22, h, 0), lantern(0.42, h - 0.28, 0));
  g.position.set(x, 0, z);
  return g;
}

export function makeKnife(tier = 0): THREE.Group {
  const t = Math.max(0, Math.min(4, tier));
  const bladeWidth = [0.07, 0.08, 0.14, 0.1, 0.13][t];
  const bladeLength = [0.3, 0.36, 0.33, 0.42, 0.4][t];
  const g = new THREE.Group();
  g.add(
    box(0.04, 0.14, 0.04, PALETTE.wood.charred, 0, 0.06, 0),
    box(0.02, bladeLength, bladeWidth, PALETTE.metal.blade, 0, 0.14 + bladeLength / 2, 0.01, { metalness: 0.85, roughness: ROUGHNESS.metalPolished }),
  );
  if (t >= 2) g.add(box(0.16, 0.035, 0.055, PALETTE.metal.steel, 0, 0.13, 0.01, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }));
  if (t === 4) {
    for (let i = 0; i < 5; i++) g.add(mesh(new THREE.ConeGeometry(0.018, 0.055, 4), std(PALETTE.metal.steel), 0.025, 0.22 + i * 0.065, -0.065));
  }
  return shadows(g, true, false) as THREE.Group;
}

export function makeWorkTool(kind: 'axe' | 'pick'): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(0.026, 0.03, 0.82, PALETTE.wood.dark, 0, 0.36, 0, 8));
  if (kind === 'axe') {
    g.add(box(0.05, 0.2, 0.26, PALETTE.metal.ironLight, 0, 0.72, 0.1, { metalness: 0.75, roughness: ROUGHNESS.metalBrushed }));
  } else {
    const head = mesh(new THREE.ConeGeometry(0.045, 0.44, 6), std(PALETTE.metal.iron, { metalness: 0.75, roughness: ROUGHNESS.metalBrushed }), 0, 0.74, 0);
    head.rotation.x = Math.PI / 2;
    g.add(head);
  }
  return shadows(g, true, false) as THREE.Group;
}

const ROD_TIERS = PALETTE.accent.rodTiers; // söğüt, bambu, fiberglas, karbon, titanyum
export function makeRod(): { rod: THREE.Group; tip: THREE.Object3D; bend: THREE.Group; stick: THREE.MeshStandardMaterial; setTier: (lvl: number, model?: RodId) => void; setSkin: (id: string) => void } {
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
  const tierRing = mesh(new THREE.TorusGeometry(0.026, 0.007, 6, 12), accent, 0.025, 1.15, 0);
  rod.add(tierRing);
  const tierReel = mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.045, 12), accent, 0.105, 0.45, 0);
  tierReel.rotation.z = Math.PI / 2;
  rod.add(tierReel);
  rod.add(mesh(new THREE.TorusGeometry(0.022, 0.005, 5, 10), std(PALETTE.metal.steel, { metalness: 0.8, roughness: ROUGHNESS.metalPolished }), 0.025, 0.9, 0));
  const bend = new THREE.Group();
  bend.position.y = 1.5;
  bend.add(mesh(new THREE.CylinderGeometry(0.01, 0.02, 0.9, 8), stick, 0, 0.45, 0));
  for (const y of [0.05, 0.5]) bend.add(mesh(new THREE.TorusGeometry(0.022, 0.005, 5, 10), std(PALETTE.metal.steel, { metalness: 0.8, roughness: ROUGHNESS.metalPolished }), 0.025, y, 0));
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
    tierRing.visible = t >= 1;
    tierReel.visible = t >= 2;
    bend.scale.y = 1 + t * 0.035;
    accent.color.setHex(skinAccent || modelColors[model]);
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
export function makeBoat(tier: number, look: BoatLook = {}): THREE.Group {
  const g = new THREE.Group();
  const L = [0, 1.9, 2.4, 3.2, 4.2][tier] ?? 1.9, W = [0, 0.78, 0.95, 1.25, 1.6][tier] ?? 0.78;
  const paint = boatPaintDef(look.paint ?? 'varsayilan').color;
  const hullColor = paint || (PALETTE.accent.boatHulls[tier] ?? PALETTE.accent.boatHulls[1]);
  const hg = sharedGeometry('boat-hull', () => new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2));
  const hull = mesh(hg, std(hullColor, { side: THREE.DoubleSide, roughness: ROUGHNESS.hull }));
  hull.scale.set(W, 0.72, L);
  const inner = mesh(hg, std(0x6a3f22, { side: THREE.BackSide }));
  inner.scale.set(W * 0.93, 0.66, L * 0.97);
  const rim = mesh(new THREE.TorusGeometry(1, 0.05, 8, 30).rotateX(Math.PI / 2), std(tier >= 3 ? PALETTE.accent.red : 0xf2ead8));
  rim.scale.set(W, 1, L);
  const deck = mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), std(PALETTE.wood.plank, { map: getTexture('pier', 2, 2) }), 0, -0.2, 0);
  deck.scale.set(W * 0.9, 1, L * 0.94);
  g.add(hull, inner, rim, deck, box(W * 1.7, 0.06, 0.32, PALETTE.wood.plank, 0, -0.1, -L * 0.45, { map: getTexture('pier', 2, 1) }));
  if (tier >= 2) {
    const mast = [cyl(0.05, 0.06, 2.6, PALETTE.wood.dark, 0, 1.1, L * 0.15, 8), lantern(0, 2.3, L * 0.15)];
    mast.forEach((m) => { m.userData.mast = true; });
    g.add(...mast);
  }
  if (tier >= 3) {
    // kıç kamara: oyuncunun (yaklaşık z=-0.48) arkasında, alçak; binilince World.updateBoat soluklaştırır
    const cabin = [box(W * 0.95, 0.8, L * 0.3, PALETTE.wall.cream, 0, 0.25, -L * 0.62), box(W * 1.05, 0.08, L * 0.34, PALETTE.accent.red, 0, 0.69, -L * 0.62), mesh(new THREE.BoxGeometry(W * 0.85, 0.3, 0.06), windowGlass, 0, 0.4, -L * 0.62 + L * 0.15)];
    cabin.forEach((m) => { m.userData.cabin = true; });
    g.add(...cabin);
  }
  if (tier >= 4) {
    const rig = [cyl(0.07, 0.08, 3.4, PALETTE.metal.ironDark, 0, 1.6, L * 0.45, 8), box(0.08, 0.08, 2.2, PALETTE.metal.ironDark, 0, 3.0, L * 0.45 + 0.9), cyl(0.3, 0.3, 0.5, PALETTE.metal.iron, 0, 0.1, L * 0.6, 12, { metalness: 0.6, roughness: ROUGHNESS.metalBrushed })];
    rig.forEach((m) => { m.userData.mast = true; });
    g.add(...rig);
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
  return shadows(g, true, false) as THREE.Group;
}

// ---------- tezgâh, kasa, ray ----------
export function makeBench(): THREE.Group {
  const b = new THREE.Group();
  const wood = getTexture('pier', 2, 1);
  const legWood = getTexture('pier', 1, 2);
  b.add(box(2.4, 0.12, 1.2, PALETTE.wood.warm, 0, 0.96, 0, { map: wood }), box(1.5, 0.04, 0.85, 0xb8935f, 0, 1.04, 0, { map: wood }));
  for (const [x, z] of [[-1.05, -0.5], [1.05, -0.5], [-1.05, 0.5], [1.05, 0.5]]) b.add(box(0.12, 0.9, 0.12, PALETTE.wood.oakDark, x, 0.45, z, { map: legWood }));
  b.add(box(2.1, 0.08, 0.08, PALETTE.wood.oakDark, 0, 0.3, -0.5, { map: wood }), cyl(0.26, 0.22, 0.45, PALETTE.metal.iron, 1.5, 0.23, 0.1, 14, { metalness: 0.5, roughness: ROUGHNESS.metalBrushed }));
  b.add(box(0.34, 0.02, 0.05, PALETTE.metal.steelLight, -0.95, 1.07, 0.3, { metalness: 0.9, roughness: ROUGHNESS.metalPolished }), box(0.18, 0.04, 0.06, PALETTE.wood.charred, -0.7, 1.07, 0.3));
  return shadows(b) as THREE.Group;
}
const CRATE_FISH = PALETTE.accent.crateFish;
/** İçindeki balık miktarı fill (0–1) ile görünen kasa. */
export function makeCrate(scale = 1): { group: THREE.Group; setFill: (f: number) => void } {
  const g = new THREE.Group();
  const wood = getTexture('pier', 1, 1);
  g.add(box(0.9, 0.08, 0.65, PALETTE.wood.cedar, 0, 0.04, 0, { map: wood }));
  for (const s of [-1, 1]) g.add(box(0.9, 0.42, 0.05, PALETTE.wood.oak, 0, 0.25, s * 0.325, { map: wood }), box(0.05, 0.42, 0.65, PALETTE.wood.oak, s * 0.45, 0.25, 0, { map: wood }));
  const fish: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const f = ball(0.11, CRATE_FISH[i % 4], -0.26 + (i % 3) * 0.26, 0.14 + Math.floor(i / 3) * 0.13, (i % 2 ? 0.1 : -0.1), { roughness: ROUGHNESS.fish });
    f.scale.set(1.9, 0.6, 0.8); f.rotation.y = 0.5 - i * 0.4;
    fish.push(f); g.add(f);
  }
  g.scale.setScalar(scale);
  shadows(g);
  return { group: g, setFill: (f) => fish.forEach((m, i) => { m.visible = i < Math.ceil(f * 9); }) };
}
export function makeTrack(route: [number, number][]): THREE.Group {
  const g = new THREE.Group();
  const rail = std(PALETTE.metal.iron, { metalness: 0.45, roughness: 0.55 }), sleeper = std(PALETTE.wood.dark, { map: getTexture('pier', 1, 1) });
  const railGeo = sharedGeometry('track-rail', () => new THREE.BoxGeometry(0.07, 0.08, 1));
  const sleeperGeo = sharedGeometry('track-sleeper', () => new THREE.BoxGeometry(0.95, 0.07, 0.18));
  for (let i = 0; i < route.length - 1; i++) {
    const [ax, az] = route[i], [bx, bz] = route[i + 1];
    const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
    const seg = new THREE.Group();
    seg.position.set((ax + bx) / 2, 0.02, (az + bz) / 2);
    seg.rotation.y = ang;
    for (const s of [-0.32, 0.32]) {
      const r = mesh(railGeo, rail, s, 0.1, 0);
      r.scale.z = len + (i === 0 || i === route.length - 2 ? 0.1 : 0.02);
      seg.add(r);
    }
    const n = Math.floor(len / 0.7);
    const inst = new THREE.InstancedMesh(sleeperGeo, sleeper, n);
    const d = new THREE.Object3D();
    for (let k = 0; k < n; k++) { d.position.set(0, 0.03, -len / 2 + (k + 0.5) * (len / n)); d.updateMatrix(); inst.setMatrixAt(k, d.matrix); }
    inst.receiveShadow = true;
    seg.add(inst);
    g.add(seg);
  }
  // hemzemin geçit: yol genişliği boyunca raylar arası ve çevresi tahta kaplama
  const plankGeo = sharedGeometry('track-plank', () => new THREE.BoxGeometry(1.5, 0.06, 0.2));
  const plank = std(PALETTE.wood.oak, { map: getTexture('pier', 1, 1) });
  for (const c of roadCrossings(route)) {
    const n = Math.ceil((c.len + 0.4) / 0.26);
    const dk = new THREE.Group();
    dk.position.set(c.x, 0.065, c.z);
    dk.rotation.y = c.ang;
    for (let k = 0; k < n; k++) { const p = mesh(plankGeo, plank, 0, 0, -(n - 1) * 0.13 + k * 0.26); p.receiveShadow = true; dk.add(p); }
    g.add(dk);
  }
  return g;
}
export function makeCart(): { group: THREE.Group; load: THREE.Object3D } {
  const g = new THREE.Group();
  g.add(box(0.95, 0.5, 1.3, PALETTE.metal.slate, 0, 0.55, 0, { metalness: 0.5, roughness: ROUGHNESS.metalBrushed }), box(0.85, 0.06, 1.2, PALETTE.metal.gunmetal, 0, 0.32, 0));
  for (const [x, z] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) {
    const w = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 12), std(PALETTE.metal.ironDark), x, 0.19, z);
    w.rotation.z = Math.PI / 2;
    g.add(w);
  }
  const load = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const f = ball(0.13, CRATE_FISH[i % 4], -0.2 + (i % 2) * 0.4, 0.82 + Math.floor(i / 4) * 0.1, -0.35 + (i % 3) * 0.35, { roughness: ROUGHNESS.fish });
    f.scale.set(1.8, 0.6, 0.8); f.rotation.y = i;
    load.add(f);
  }
  g.add(load);
  shadows(g, true, false);
  return { group: g, load };
}
export function makeWheelbarrow(): THREE.Group {
  const g = new THREE.Group();
  const wood = getTexture('pier', 1, 1);
  g.add(box(0.6, 0.3, 0.8, PALETTE.wood.log, 0, 0.5, 0.5, { map: wood }), box(0.05, 0.05, 1.5, PALETTE.wood.dark, -0.28, 0.5, -0.1, { map: wood }), box(0.05, 0.05, 1.5, PALETTE.wood.dark, 0.28, 0.5, -0.1, { map: wood }));
  const w = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 12), std(PALETTE.metal.ironDark), 0, 0.2, 0.95);
  w.rotation.z = Math.PI / 2;
  g.add(w, ball(0.14, CRATE_FISH[0], 0, 0.72, 0.5, { roughness: ROUGHNESS.fish }), ball(0.13, CRATE_FISH[1], 0.12, 0.7, 0.3, { roughness: ROUGHNESS.fish }));
  return shadows(g, true, false) as THREE.Group;
}
/** Ayıklayıcı: ray kavşağında yönlendirme kutusu. */
export function makeSorter(): THREE.Group {
  const g = new THREE.Group();
  g.add(
    box(0.85, 0.75, 0.65, PALETTE.metal.gunmetal, 0, 0.38, 0, { metalness: 0.6, roughness: ROUGHNESS.metalBrushed }),
    box(0.95, 0.1, 0.75, PALETTE.metal.ironDark, 0, 0.78, 0, { metalness: 0.7, roughness: ROUGHNESS.metalBrushed }),
    cyl(0.05, 0.05, 0.45, PALETTE.metal.iron, -0.2, 0.98, 0.1, 8, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }),
    ball(0.08, PALETTE.accent.red, -0.2, 1.22, 0.1),
    cyl(0.05, 0.05, 0.35, PALETTE.metal.iron, 0.2, 0.93, -0.1, 8, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }),
    ball(0.08, PALETTE.accent.signalGreen, 0.2, 1.12, -0.1),
    mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), lampGlass, 0, 0.92, 0.26),
  );
  return shadows(g) as THREE.Group;
}
/** Soyma makinesi: seviye arttıkça gövde ve dişli ayrıntısı artar. */
export function makeMachine(lvl: number): THREE.Group {
  const g = new THREE.Group();
  const tier = Math.min(4, Math.floor((Math.max(1, lvl) - 1) / 10));
  const bodyColor = PALETTE.accent.machineBodies[tier];
  g.add(
    box(1.1, 0.85, 0.9, bodyColor, 0, 0.43, 0, { metalness: 0.55, roughness: ROUGHNESS.metalBrushed }),
    box(1.2, 0.1, 1.0, PALETTE.metal.ironDark, 0, 0.88, 0, { metalness: 0.7, roughness: ROUGHNESS.metalBrushed }),
    box(0.55, 0.24, 0.5, PALETTE.metal.iron, -0.18, 1.05, 0, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }),
    mesh(new THREE.TorusGeometry(0.18, 0.045, 6, 12), std(PALETTE.metal.brass, { metalness: 0.75, roughness: ROUGHNESS.metalBrushed }), 0.35, 0.65, 0.47),
  );
  if (tier >= 1) g.add(cyl(0.08, 0.1, 0.45, PALETTE.metal.ironDark, 0.3, 1.12, -0.2, 8, { metalness: 0.6, roughness: ROUGHNESS.metalBrushed }));
  if (tier >= 2) g.add(mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), glowMat(PALETTE.glow.machineGreen, PALETTE.glow.machineGreenEmissive), -0.35, 1.22, 0.3));
  return shadows(g) as THREE.Group;
}

export { KULUBE_ROOFS, KULUBE_WALLS, makeBuilding, makePlot } from './buildings';
