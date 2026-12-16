// Kodla üretilen low-poly modeller: karakter, olta, tekne, binalar, tezgâh, ray, ağaç, kaya.
import * as THREE from 'three';
import type { BuildingId } from '../data/balance';
import { hash } from './layout';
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
import { getTexture, getTextureIfAvailable } from './textures';

export { glowMats, isSharedMaterial, std, type MatOpts };

const geometryCache = new Map<string, THREE.BufferGeometry>();
const sharedGeometries = new WeakSet<THREE.BufferGeometry>();

function sharedGeometry(key: string, create: () => THREE.BufferGeometry) {
  let geometry = geometryCache.get(key);
  if (!geometry) {
    geometry = create();
    geometryCache.set(key, geometry);
    sharedGeometries.add(geometry);
  }
  return geometry;
}

export const isSharedGeometry = (geometry: THREE.BufferGeometry) => sharedGeometries.has(geometry);
export function mesh(geo: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;
}
export const box = (w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0, o: MatOpts = {}) => mesh(sharedGeometry(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d)), std(color, o), x, y, z);
export const cyl = (rt: number, rb: number, h: number, color: number, x = 0, y = 0, z = 0, seg = 14, o: MatOpts = {}) => mesh(sharedGeometry(`cyl:${rt}:${rb}:${h}:${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), std(color, o), x, y, z);
export const ball = (r: number, color: number, x = 0, y = 0, z = 0, o: MatOpts = {}) => mesh(sharedGeometry(`sphere:${r}:18:14`, () => new THREE.SphereGeometry(r, 18, 14)), std(color, o), x, y, z);

export function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shadows(o: THREE.Object3D, cast = true, receive = true) {
  o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = cast; m.receiveShadow = receive; } });
  return o;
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
export const leafMat = registerSharedMaterial(vertexStd({ roughness: ROUGHNESS.foliage }));
const rockMat = registerSharedMaterial(vertexStd({ roughness: ROUGHNESS.matte, map: getTexture('stone', 2, 2) }));
export const roofMat = registerSharedMaterial(vertexStd({ roughness: ROUGHNESS.foliage, map: getTexture('roof', 4, 2) }));
const bhRoofMat = registerSharedMaterial(vertexStd({ roughness: ROUGHNESS.foliage, map: getTexture('roof', 10, 3) }));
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
const windowGlass = glowMat(PALETTE.glow.window, PALETTE.glow.windowEmissive);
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

// ---------- karakter (önü +Z'ye bakar) ----------
export type HatStyle = 'brim' | 'cap' | 'beanie' | 'merchant' | 'helmet';
export type PackStyle = 'creel' | 'yoke' | 'pouch' | 'belt';
export interface Character {
  group: THREE.Group;
  legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group;
  kneeL: THREE.Group; kneeR: THREE.Group; elbowL: THREE.Group; elbowR: THREE.Group;
  hand: THREE.Object3D; handL: THREE.Object3D; head: THREE.Group; torso: THREE.Mesh;
  hat: THREE.MeshStandardMaterial; band: THREE.MeshStandardMaterial;
}
export interface CharacterOptions {
  shirt: number; pants: number; skin: number; hat: number; band: number;
  apron?: boolean; hatStyle?: HatStyle; pack?: PackStyle;
}
export function makeCharacter(c: CharacterOptions): Character {
  const group = new THREE.Group();
  const cap = (r: number, l: number, color: number) => mesh(sharedGeometry(`capsule:${r}:${l}:6:12`, () => new THREE.CapsuleGeometry(r, l, 6, 12)), std(color));
  const jointedLimb = (r: number, color: number, x: number, y: number, upperLength: number, lowerLength: number) => {
    const upper = new THREE.Group();
    upper.position.set(x, y, 0);
    const upperPart = cap(r, upperLength, color);
    upperPart.position.y = -(upperLength / 2 + r * 0.6);
    upper.add(upperPart);
    const joint = new THREE.Group();
    joint.position.y = -(upperLength + r * 1.2);
    const lowerPart = cap(r * 0.88, lowerLength, color);
    lowerPart.position.y = -(lowerLength / 2 + r * 0.5);
    joint.add(lowerPart);
    upper.add(joint);
    group.add(upper);
    return { upper, joint };
  };
  const leftLeg = jointedLimb(0.115, c.pants, -0.15, 0.72, 0.18, 0.18);
  const rightLeg = jointedLimb(0.115, c.pants, 0.15, 0.72, 0.18, 0.18);
  const legL = leftLeg.upper, legR = rightLeg.upper;
  const kneeL = leftLeg.joint, kneeR = rightLeg.joint;
  for (const knee of [kneeL, kneeR]) {
    const boot = ball(0.14, PALETTE.wood.boot, 0, -0.32, 0.05);
    boot.scale.set(1, 0.75, 1.45);
    knee.add(boot);
  }
  const torso = cap(0.27, 0.3, c.shirt);
  torso.position.y = 1.02;
  torso.scale.z = 0.82;
  group.add(torso);
  const belt = mesh(new THREE.TorusGeometry(0.265, 0.035, 8, 20).rotateX(Math.PI / 2), std(PALETTE.wood.charred), 0, 0.8, 0);
  belt.scale.z = 0.82;
  group.add(belt);
  if (c.apron) {
    group.add(box(0.36, 0.5, 0.04, PALETTE.wall.linen, 0, 0.95, 0.225));
    group.add(box(0.06, 0.28, 0.03, PALETTE.wall.linen, -0.13, 1.24, 0.22), box(0.06, 0.28, 0.03, PALETTE.wall.linen, 0.13, 1.24, 0.22));
  }
  if (c.pack === 'creel') {
    const creel = box(0.26, 0.3, 0.2, PALETTE.wood.oak, -0.22, 0.9, -0.22, { map: getTexture('pier', 1, 1) });
    creel.rotation.y = 0.35;
    group.add(creel, box(0.05, 0.36, 0.42, PALETTE.wood.charred, -0.18, 1.12, -0.02));
  } else if (c.pack === 'yoke') {
    for (const s of [-1, 1]) group.add(box(0.08, 0.42, 0.36, PALETTE.wood.walnut, s * 0.18, 1.16, 0));
    group.add(box(0.42, 0.08, 0.14, PALETTE.wood.walnut, 0, 1.32, -0.18));
  } else if (c.pack === 'pouch') {
    const sash = box(0.1, 0.52, 0.44, c.band, 0.14, 1.08, 0.01);
    sash.rotation.z = 0.45;
    group.add(sash, ball(0.09, PALETTE.metal.goldWarm, 0.28, 0.78, 0.06, { metalness: 0.5, roughness: ROUGHNESS.metalBrushed }));
  } else if (c.pack === 'belt') {
    const roll = cyl(0.1, 0.1, 0.38, PALETTE.wood.log, 0, 1.34, -0.26, 8);
    roll.rotation.z = Math.PI / 2;
    group.add(box(0.34, 0.44, 0.22, PALETTE.wood.dark, 0, 1.08, -0.26), roll);
  }

  const leftArm = jointedLimb(0.085, c.shirt, -0.37, 1.27, 0.16, 0.16);
  const rightArm = jointedLimb(0.085, c.shirt, 0.37, 1.27, 0.16, 0.16);
  const armL = leftArm.upper, armR = rightArm.upper;
  const elbowL = leftArm.joint, elbowR = rightArm.joint;
  elbowL.add(ball(0.095, c.skin, 0, -0.29, 0));
  elbowR.add(ball(0.095, c.skin, 0, -0.29, 0));
  const handL = new THREE.Object3D();
  handL.position.set(0, -0.29, 0);
  elbowL.add(handL);
  const hand = new THREE.Object3D();
  hand.position.set(0, -0.29, 0);
  elbowR.add(hand);

  const head = new THREE.Group();
  head.position.set(0, 1.6, 0);
  group.add(head);
  const skull = ball(0.3, c.skin, 0, 0, 0);
  skull.scale.set(1, 0.95, 0.95);
  head.add(skull);
  for (const s of [-1, 1]) {
    head.add(ball(0.042, PALETTE.neutral.eyeDark, s * 0.115, 0.03, 0.262), ball(0.014, PALETTE.neutral.white, s * 0.105, 0.045, 0.297));
    head.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), std(PALETTE.neutral.blush, { transparent: true, opacity: 0.55 }), s * 0.19, -0.06, 0.21));
  }
  const smile = mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 14, Math.PI), std(PALETTE.neutral.smile), 0, -0.07, 0.275);
  smile.rotation.z = Math.PI;
  head.add(smile, ball(0.035, c.skin, 0, -0.015, 0.295));

  const hat = std(c.hat, { roughness: ROUGHNESS.fabric });
  const band = std(c.band, { roughness: ROUGHNESS.painted });
  const style = c.hatStyle ?? 'brim';
  if (style === 'cap') {
    head.add(
      mesh(new THREE.CylinderGeometry(0.32, 0.29, 0.22, 18), hat, 0, 0.26, 0),
      mesh(new THREE.SphereGeometry(0.34, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), hat, 0, 0.34, 0),
      mesh(new THREE.CylinderGeometry(0.295, 0.295, 0.07, 18, 1, true), band, 0, 0.18, 0),
    );
  } else if (style === 'beanie') {
    const dome = mesh(new THREE.SphereGeometry(0.31, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), hat, 0, 0.14, 0);
    dome.scale.y = 0.9;
    head.add(dome, mesh(new THREE.TorusGeometry(0.295, 0.045, 8, 20).rotateX(Math.PI / 2), band, 0, 0.14, 0), ball(0.07, band.color.getHex(), 0, 0.42, 0));
  } else if (style === 'merchant') {
    const crown = mesh(new THREE.CylinderGeometry(0.25, 0.31, 0.24, 16), hat, 0, 0.25, 0);
    const visor = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.035, 16, 1, false, -Math.PI * 0.4, Math.PI * 0.8), band, 0, 0.16, 0.08);
    visor.rotation.x = 0.18;
    const plume = mesh(new THREE.ConeGeometry(0.05, 0.26, 6), std(PALETTE.metal.gold, { metalness: 0.4, roughness: ROUGHNESS.metalBrushed }), 0.24, 0.34, -0.04);
    plume.rotation.z = -0.45;
    head.add(crown, visor, plume, mesh(new THREE.CylinderGeometry(0.312, 0.312, 0.06, 18, 1, true), band, 0, 0.17, 0));
  } else if (style === 'helmet') {
    const dome = mesh(new THREE.SphereGeometry(0.32, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), hat, 0, 0.15, 0);
    dome.scale.y = 0.85;
    const rim = mesh(new THREE.CylinderGeometry(0.36, 0.37, 0.04, 20), band, 0, 0.16, 0.02);
    const lamp = mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.08, 10), glowMat(PALETTE.glow.headlamp, PALETTE.glow.headlampEmissive), 0, 0.27, 0.3);
    lamp.rotation.x = Math.PI / 2;
    head.add(dome, rim, lamp);
  } else {
    const brim = mesh(new THREE.CylinderGeometry(0.52, 0.55, 0.035, 24), hat, 0, 0.2, 0);
    brim.rotation.x = -0.06;
    const crown = mesh(new THREE.SphereGeometry(0.29, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), hat, 0, 0.2, 0);
    crown.scale.y = 0.8;
    head.add(brim, crown, mesh(new THREE.CylinderGeometry(0.295, 0.3, 0.07, 22, 1, true), band, 0, 0.255, 0));
  }
  shadows(group, true, false);
  return { group, legL, legR, armL, armR, kneeL, kneeR, elbowL, elbowR, hand, handL, head, torso, hat, band };
}

export function makeKnife(): THREE.Group {
  const g = new THREE.Group();
  g.add(
    box(0.04, 0.14, 0.04, PALETTE.wood.charred, 0, 0.06, 0),
    box(0.02, 0.3, 0.07, PALETTE.metal.blade, 0, 0.28, 0.01, { metalness: 0.85, roughness: ROUGHNESS.metalPolished }),
  );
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
export const ROD_NAMES = ['Söğüt Dalı', 'Bambu Olta', 'Fiberglas Olta', 'Karbon Olta', 'Titanyum Olta'];
export const KNIFE_NAMES = ['Çakı', 'Fileto Bıçağı', 'Satır', 'Usta Bıçağı', 'Kesim Testeresi'];
export function makeRod(): { rod: THREE.Group; tip: THREE.Object3D; stick: THREE.MeshStandardMaterial; setTier: (lvl: number) => void } {
  const rod = new THREE.Group();
  const stick = std(ROD_TIERS[0], { roughness: ROUGHNESS.rodBase, metalness: 0 });
  rod.add(mesh(new THREE.CylinderGeometry(0.01, 0.03, 2.4, 8), stick, 0, 1.2, 0));
  rod.add(mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.42, 10), std(PALETTE.neutral.rodGrip), 0, 0.18, 0));
  const reel = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 16), std(PALETTE.metal.steel, { metalness: 0.85, roughness: ROUGHNESS.metalPolished }), 0.06, 0.45, 0);
  reel.rotation.z = Math.PI / 2;
  rod.add(reel);
  for (const y of [0.9, 1.5, 2.0]) rod.add(mesh(new THREE.TorusGeometry(0.022, 0.005, 5, 10), std(PALETTE.metal.steel, { metalness: 0.8, roughness: ROUGHNESS.metalPolished }), 0.025, y, 0));
  const tip = new THREE.Object3D();
  tip.position.y = 2.4;
  rod.add(tip);
  shadows(rod, true, false);
  const setTier = (lvl: number) => {
    const t = Math.min(4, Math.floor((lvl - 1) / 10));
    stick.color.setHex(ROD_TIERS[t]);
    stick.metalness = t >= 3 ? 0.7 : 0.05;
    stick.roughness = t >= 2 ? ROUGHNESS.metalBrushed : ROUGHNESS.hull;
  };
  return { rod, tip, stick, setTier };
}

// ---------- tekne ----------
export function makeBoat(tier: number): THREE.Group {
  const g = new THREE.Group();
  const L = [0, 1.9, 2.4, 3.2, 4.2][tier] ?? 1.9, W = [0, 0.78, 0.95, 1.25, 1.6][tier] ?? 0.78;
  const hullColor = PALETTE.accent.boatHulls[tier] ?? PALETTE.accent.boatHulls[1];
  const hg = new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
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
    g.add(cyl(0.05, 0.06, 2.6, PALETTE.wood.dark, 0, 1.1, L * 0.15, 8), lantern(0, 2.3, L * 0.15));
  }
  if (tier >= 3) {
    g.add(box(W * 1.1, 1.1, L * 0.55, PALETTE.wall.cream, 0, 0.4, -L * 0.3), box(W * 1.25, 0.1, L * 0.62, PALETTE.accent.red, 0, 1.0, -L * 0.3));
    g.add(mesh(new THREE.BoxGeometry(W * 1.0, 0.4, 0.06), windowGlass, 0, 0.6, -L * 0.3 + L * 0.28));
  }
  if (tier >= 4) {
    g.add(cyl(0.07, 0.08, 3.4, PALETTE.metal.ironDark, 0, 1.6, L * 0.45, 8), box(0.08, 0.08, 2.2, PALETTE.metal.ironDark, 0, 3.0, L * 0.45 + 0.9), cyl(0.3, 0.3, 0.5, PALETTE.metal.iron, 0, 0.1, L * 0.6, 12, { metalness: 0.6, roughness: ROUGHNESS.metalBrushed }));
  }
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
  const rail = std(PALETTE.metal.iron, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }), sleeper = std(PALETTE.wood.dark, { map: getTexture('pier', 1, 1) });
  for (let i = 0; i < route.length - 1; i++) {
    const [ax, az] = route[i], [bx, bz] = route[i + 1];
    const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
    const seg = new THREE.Group();
    seg.position.set((ax + bx) / 2, 0.02, (az + bz) / 2);
    seg.rotation.y = ang;
    for (const s of [-0.32, 0.32]) seg.add(mesh(new THREE.BoxGeometry(0.07, 0.08, len + 0.2), rail, s, 0.1, 0));
    const n = Math.floor(len / 0.7);
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 0.07, 0.18), sleeper, n);
    const d = new THREE.Object3D();
    for (let k = 0; k < n; k++) { d.position.set(0, 0.03, -len / 2 + (k + 0.5) * (len / n)); d.updateMatrix(); inst.setMatrixAt(k, d.matrix); }
    inst.receiveShadow = true;
    seg.add(inst);
    g.add(seg);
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

// ---------- binalar (önü +Z'ye bakar) ----------
function roof(r: number, h: number, lo: number, hi: number, y: number) {
  const m = mesh(gradientColors(new THREE.ConeGeometry(r, h, 4), lo, hi), roofMat, 0, y + h / 2, 0);
  m.rotation.y = Math.PI / 4;
  return m;
}
function house(o: { w: number; d: number; h: number; wall: number; lo: number; hi: number; chimney?: boolean; windows?: number; door?: number }) {
  const g = new THREE.Group();
  const { w, d, h } = o;
  g.add(box(w + 0.3, 0.4, d + 0.3, PALETTE.stone.warm, 0, 0.2, 0, { roughness: ROUGHNESS.matte, map: getTexture('stone', 3, 1) }), box(w, h, d, o.wall, 0, 0.4 + h / 2, 0, { map: getTextureIfAvailable('wall', 2, 2) ?? null }));
  const r = roof(Math.max(w, d) * 0.92, Math.max(w, d) * 0.52, o.lo, o.hi, 0.4 + h);
  r.scale.set(w >= d ? 1 : w / d, 1, d >= w ? 1 : d / w);
  g.add(r);
  if (o.chimney) g.add(box(0.5, 1.2, 0.5, PALETTE.stone.brick, w * 0.26, h + 1.5, -d * 0.15, { map: getTexture('stone', 1, 2) }), box(0.6, 0.12, 0.6, PALETTE.stone.brickCap, w * 0.26, h + 2.12, -d * 0.15, { map: getTexture('stone', 1, 1) }));
  const fz = d / 2;
  g.add(box(0.95, 1.7, 0.08, PALETTE.wood.charred, 0, 1.25, fz + 0.01), box(0.8, 1.55, 0.1, o.door ?? PALETTE.wood.oakDark, 0, 1.22, fz + 0.02, { map: getTexture('pier', 1, 2) }), ball(0.045, PALETTE.metal.gold, 0.28, 1.2, fz + 0.09, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }), box(1.2, 0.14, 0.5, PALETTE.stone.warm, 0, 0.42, fz + 0.25, { map: getTexture('stone', 1, 1) }));
  const n = o.windows ?? 2;
  for (let i = 0; i < n; i++) {
    const wx = (i % 2 ? 1 : -1) * (w * 0.32) * (i < 2 ? 1 : 0.62), wy = i < 2 ? 1.75 : h - 0.3;
    g.add(box(0.8, 0.8, 0.08, PALETTE.wall.linen, wx, wy, fz), mesh(new THREE.BoxGeometry(0.64, 0.64, 0.1), windowGlass, wx, wy, fz + 0.01));
    g.add(box(0.05, 0.64, 0.12, PALETTE.wall.linen, wx, wy, fz + 0.01), box(0.64, 0.05, 0.12, PALETTE.wall.linen, wx, wy, fz + 0.01));
    if (i < 2) {
      g.add(box(0.9, 0.16, 0.24, PALETTE.wood.oakDark, wx, 1.28, fz + 0.1));
      for (let k = 0; k < 3; k++) g.add(ball(0.09, PALETTE.accent.windowFlowers[k], wx - 0.25 + k * 0.25, 1.42, fz + 0.12));
    }
  }
  return g;
}
const banner = (color: number, x: number, y: number, z: number) => {
  const g = new THREE.Group();
  g.add(cyl(0.04, 0.04, 2.2, PALETTE.wood.dark, 0, 1.1, 0, 6), box(0.7, 0.9, 0.04, color, 0.38, 1.7, 0));
  g.position.set(x, y, z);
  return g;
};
const logPile = (x: number, z: number, n = 3) => {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) for (let k = 0; k < n - i; k++) {
    const l = mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.4, 8), std(PALETTE.wood.log), 0, 0.16 + i * 0.28, (k - (n - i - 1) / 2) * 0.33);
    l.rotation.z = Math.PI / 2;
    g.add(l);
  }
  g.position.set(x, 0, z);
  return g;
};

export const KULUBE_WALLS = PALETTE.wall.kulube;
export const KULUBE_ROOFS = PALETTE.roof.kulube;

/** Arsa: henüz kurulmamış binanın yeri. */
export function makePlot(name: string): THREE.Group {
  const g = new THREE.Group();
  const wood = getTexture('pier', 1, 1);
  for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) g.add(cyl(0.06, 0.07, 0.7, PALETTE.wood.log, x, 0.35, z, 6, { map: wood }));
  g.add(cyl(0.06, 0.07, 1.5, PALETTE.wood.dark, 0, 0.75, 1.9, 6, { map: wood }), box(1.3, 0.5, 0.06, PALETTE.accent.signboard, 0, 1.35, 1.92, { map: wood }));
  const l = makeLabel(name, 2.4, '#ffe9a8'); l.position.set(0, 2.3, 1.9);
  g.add(l);
  return shadows(g, true, false) as THREE.Group;
}

export function makeBuilding(id: BuildingId, level: number, variant = 0): THREE.Group {
  const g = new THREE.Group();
  const lv = Math.max(1, level);
  switch (id) {
    case 'kulube': {
      const [lo, hi] = KULUBE_ROOFS[variant % 5];
      g.add(house({ w: 3.2, d: 3, h: 2.1, wall: KULUBE_WALLS[variant % 5], lo, hi, chimney: variant % 2 === 0 }));
      break;
    }
    case 'oltaAtolyesi': {
      g.add(house({ w: 4.4, d: 3.6, h: 2.3 + lv * 0.35, wall: PALETTE.wall.cool, lo: PALETTE.roof.blueLow, hi: PALETTE.roof.blueHigh, windows: lv >= 2 ? 4 : 2 }));
      for (let i = 0; i < 2 + lv; i++) { const r = cyl(0.015, 0.03, 2.6, ROD_TIERS[i % 5], -2.6 - (i % 3) * 0.16, 1.3, 1.2 + i * 0.18, 6); r.rotation.z = 0.22; g.add(r); }
      g.add(box(1.2, 0.06, 0.5, PALETTE.wood.oakDark, -2.6, 0.5, 1.5), banner(PALETTE.accent.blue, 2.5, 0, 2));
      if (lv >= 2) {
        const aw = box(1.8, 0.1, 1.4, PALETTE.roof.awningBlue, -2.9, 2.2, 1.1, { map: getTexture('roof', 2, 1) });
        aw.rotation.z = 0.28;
        g.add(aw, cyl(0.05, 0.06, 2.1, PALETTE.wood.dark, -3.5, 1.05, 1.6, 8));
      }
      if (lv >= 3) {
        g.add(box(1.6, 0.9, 1.1, PALETTE.wall.cool, 0, 3.2 + lv * 0.2, 1.2, { map: getTextureIfAvailable('wall', 1, 1) ?? null }), roof(1.3, 0.8, PALETTE.roof.blueLow, PALETTE.roof.blueHigh, 3.65 + lv * 0.2), lantern(1.4, 2.3, 1.95));
      }
      if (lv >= 4) {
        g.add(ball(0.22, PALETTE.metal.gold, 0, 2.45, 1.92, { metalness: 0.85, roughness: ROUGHNESS.metalPolished }), cyl(0.06, 0.08, 2.8, PALETTE.metal.ironDark, 2.8, 1.4, -0.8, 8));
      }
      break;
    }
    case 'bicakci': {
      g.add(house({ w: 4.2, d: 3.6, h: 2.2 + lv * 0.3, wall: PALETTE.wall.slate, lo: PALETTE.metal.ironDark, hi: PALETTE.stone.dark, chimney: true, door: PALETTE.wood.charred }));
      g.add(box(0.9, 0.5, 0.5, PALETTE.metal.ironDark, 2.9, 0.65, 1.6, { metalness: 0.7, roughness: ROUGHNESS.metalBrushed }), cyl(0.2, 0.28, 0.4, PALETTE.wood.charred, 2.9, 0.2, 1.6, 10));
      g.add(mesh(new THREE.BoxGeometry(0.8, 0.5, 0.5), glowMat(PALETTE.glow.forge, PALETTE.glow.forgeEmissive), -2.6, 0.75, 1.3), box(1.1, 0.5, 0.8, PALETTE.stone.base, -2.6, 0.25, 1.3, { map: getTexture('stone', 1, 1) }), banner(PALETTE.metal.iron, 2.5, 0, 2.6));
      if (lv >= 2) {
        g.add(box(0.85, 1.5, 0.85, PALETTE.stone.dark, -2.6, 1.75, 1.3, { map: getTexture('stone', 1, 2) }), cyl(0.28, 0.28, 0.14, PALETTE.stone.rockHigh, 2.9, 0.45, 0.6, 14, { roughness: ROUGHNESS.matte, map: getTexture('stone', 1, 1) }));
      }
      if (lv >= 3) {
        const canopy = box(1.9, 0.1, 2.2, PALETTE.metal.dark, 2.9, 2.1, 1.1, { map: getTexture('roof', 2, 2) });
        canopy.rotation.z = -0.22;
        g.add(canopy, cyl(0.06, 0.07, 2.0, PALETTE.wood.charred, 3.6, 1.0, 2.0, 8), lantern(3.6, 1.85, 2.0));
      }
      if (lv >= 4) {
        g.add(box(0.14, 1.2, 0.28, PALETTE.metal.gold, 0, 3.1, 1.9, { metalness: 0.85, roughness: ROUGHNESS.metalPolished }), box(0.45, 0.12, 0.12, PALETTE.wood.charred, 0, 2.6, 1.92));
      }
      break;
    }
    case 'lonca': {
      g.add(house({ w: 6.2, d: 4.4, h: 3 + lv * 0.25, wall: PALETTE.wall.plaster, lo: PALETTE.roof.redLow, hi: PALETTE.roof.redHigh, windows: 4, chimney: true }));
      g.add(box(2.6, 0.2, 1, PALETTE.stone.warm, 0, 0.5, 2.9, { map: getTexture('stone', 2, 1) }), box(3, 0.2, 1.4, PALETTE.stone.warm, 0, 0.3, 3.1, { map: getTexture('stone', 2, 1) }));
      for (let i = 0; i < Math.min(4, 1 + lv); i++) g.add(banner([PALETTE.accent.red, PALETTE.accent.blue, PALETTE.metal.goldWarm, PALETTE.accent.olive][i], -3.4 + i * 2.2, 0, 3));
      if (lv >= 2) {
        for (const s of [-1, 1]) g.add(cyl(0.1, 0.12, 2.4, PALETTE.wall.linen, s * 1.15, 1.6, 2.75, 10));
        g.add(box(2.8, 0.18, 1.2, PALETTE.roof.redLow, 0, 2.85, 2.65, { map: getTexture('roof', 2, 1) }));
      }
      if (lv >= 3) {
        const topY = 3.4 + lv * 0.25 + 2.8;
        g.add(box(1.3, 1.2, 1.3, PALETTE.wall.plaster, 0, topY, 0, { map: getTextureIfAvailable('wall', 1, 1) ?? null }), roof(1.1, 1.0, PALETTE.roof.redLow, PALETTE.roof.redHigh, topY + 0.6));
      }
      if (lv >= 4) {
        for (const s of [-1, 1]) g.add(box(1.4, 2.2, 2.8, PALETTE.wall.plaster, s * 3.8, 1.5, -0.2, { map: getTextureIfAvailable('wall', 1, 2) ?? null }), roof(1.6, 1.1, PALETTE.roof.redLow, PALETTE.roof.redHigh, 2.6).translateX(s * 3.8).translateZ(-0.2), lantern(s * 2.2, 2.2, 2.35));
      }
      if (lv >= 5) {
        const topY = 3.4 + lv * 0.25 + 4.45;
        g.add(ball(0.24, PALETTE.metal.gold, 0, topY, 0, { metalness: 0.9, roughness: ROUGHNESS.metalPolished }));
      }
      break;
    }
    case 'rayAtolyesi': {
      g.add(box(5.4, 0.3, 4.2, PALETTE.stone.warm, 0, 0.15, 0, { map: getTexture('stone', 3, 3) }), box(5.2, 2.6, 0.2, PALETTE.wood.timber, 0, 1.6, -2, { map: getTexture('pier', 3, 2) }), box(0.2, 2.6, 4, PALETTE.wood.timber, -2.6, 1.6, 0, { map: getTexture('pier', 2, 2) }), box(0.2, 2.6, 4, PALETTE.wood.timber, 2.6, 1.6, 0, { map: getTexture('pier', 2, 2) }));
      const r = mesh(gradientColors(new THREE.BoxGeometry(6, 0.25, 4.8), PALETTE.metal.gunmetal, PALETTE.metal.slate), roofMat, 0, 3.1, 0.1);
      r.rotation.x = 0.12;
      g.add(r);
      for (let i = 0; i < 1 + lv; i++) { const w = mesh(new THREE.TorusGeometry(0.38, 0.07, 8, 16), std(PALETTE.metal.ironDark, { metalness: 0.7, roughness: ROUGHNESS.metalBrushed }), -1.6 + i * 1.1, 0.75, -1.7); g.add(w); }
      g.add(box(1.6, 0.9, 0.9, PALETTE.wood.dark, 1.2, 0.75, 0), box(0.07, 0.08, 3, PALETTE.metal.iron, -1, 0.34, 1, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }), box(0.07, 0.08, 3, PALETTE.metal.iron, -0.4, 0.34, 1, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }));
      if (lv >= 2) {
        g.add(box(5.8, 0.16, 0.2, PALETTE.metal.ironDark, 0, 2.55, 2.1, { metalness: 0.7, roughness: ROUGHNESS.metalBrushed }), cyl(0.08, 0.08, 2.6, PALETTE.metal.ironDark, -2.7, 1.3, 2.1, 8), cyl(0.08, 0.08, 2.6, PALETTE.metal.ironDark, 2.7, 1.3, 2.1, 8), lantern(2.4, 2.2, 2.15));
      }
      if (lv >= 3) {
        g.add(cyl(0.24, 0.3, 2.2, PALETTE.metal.ironDark, 1.8, 3.8, -1.2, 12, { metalness: 0.6, roughness: ROUGHNESS.metalBrushed }), mesh(new THREE.TorusGeometry(0.45, 0.08, 8, 16), std(PALETTE.metal.brass, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }), 0, 3.65, 1.6));
      }
      break;
    }
    case 'oduncuKampi': {
      for (const [x, z] of [[-1.8, -1.2], [1.8, -1.2], [-1.8, 1.2], [1.8, 1.2]]) g.add(cyl(0.09, 0.1, 2.4, PALETTE.wood.dark, x, 1.2, z, 8, { map: getTexture('pier', 1, 2) }));
      const r = mesh(gradientColors(new THREE.BoxGeometry(4.4 + (lv >= 3 ? 1.2 : 0), 0.18, 3.2), PALETTE.accent.olive, PALETTE.terrain.bushHigh), roofMat, 0, 2.5, 0);
      r.rotation.x = -0.18;
      g.add(r, cyl(0.4, 0.46, 0.5, PALETTE.wood.bark, 2.8, 0.25, 1.6, 10), box(0.06, 0.7, 0.06, PALETTE.wood.dark, 2.8, 0.85, 1.6), box(0.3, 0.2, 0.05, PALETTE.metal.iron, 2.9, 1.15, 1.6, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }));
      for (let i = 0; i < Math.min(5, lv + 1); i++) g.add(logPile(-1.2 + (i % 3) * 1.3, i < 3 ? 0 : -2.6, 3));
      if (lv >= 2) g.add(box(1.5, 0.12, 0.9, PALETTE.wood.plank, -2.5, 0.45, 1.4, { map: getTexture('pier', 2, 1) }), box(1.3, 0.12, 0.8, PALETTE.wood.oak, -2.5, 0.58, 1.4, { map: getTexture('pier', 2, 1) }));
      if (lv >= 3) g.add(lantern(2.1, 2.2, 1.3), box(0.18, 2.4, 0.18, PALETTE.wood.dark, 2.5, 1.2, 1.2));
      if (lv >= 4) {
        const saw = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 18), std(PALETTE.metal.steel, { metalness: 0.85, roughness: ROUGHNESS.metalPolished }), -2.5, 0.9, 1.4);
        saw.rotation.z = Math.PI / 2;
        g.add(saw);
      }
      if (lv >= 5) g.add(box(2.4, 1.1, 1.8, PALETTE.wood.log, 0, 3.1, -0.3, { map: getTexture('pier', 2, 1) }), roof(1.9, 1.0, PALETTE.accent.olive, PALETTE.terrain.bushHigh, 3.65).translateZ(-0.3));
      break;
    }
    case 'tasOcagi': {
      const rnd = rng(31);
      for (let i = 0; i < 5 + lv; i++) { const k = makeRock(0.9 + rnd() * 1.1, rnd); k.position.set(-3 + rnd() * 6, 0.5, -2.4 - rnd() * 1.4); g.add(k); }
      g.add(cyl(0.1, 0.12, 3.2, PALETTE.wood.dark, -1.2, 1.6, 0.6, 8, { map: getTexture('pier', 1, 2) }), cyl(0.1, 0.12, 3.2, PALETTE.wood.dark, 1.2, 1.6, 0.6, 8, { map: getTexture('pier', 1, 2) }), box(2.9, 0.16, 0.16, PALETTE.wood.dark, 0, 3.1, 0.6, { map: getTexture('pier', 2, 1) }), cyl(0.02, 0.02, 1.6, PALETTE.metal.ironDark, 0, 2.3, 0.6, 5), box(0.5, 0.4, 0.5, PALETTE.stone.quarry, 0, 1.3, 0.6, { roughness: ROUGHNESS.matte, map: getTexture('stone', 1, 1) }));
      for (let i = 0; i < 2 + lv; i++) g.add(box(0.5, 0.35, 0.5, PALETTE.stone.rockHigh, 2.2 + (i % 2) * 0.55, 0.18 + Math.floor(i / 2) * 0.36, 1.6, { roughness: ROUGHNESS.matte, map: getTexture('stone', 1, 1) }));
      if (lv >= 2) g.add(box(2.8, 0.14, 0.8, PALETTE.wood.timber, 0, 0.7, -0.6, { map: getTexture('pier', 2, 1) }));
      if (lv >= 3) g.add(box(0.5, 0.3, 0.5, PALETTE.stone.ore, -2.6, 0.15, 1.6, { metalness: 0.6, roughness: ROUGHNESS.metalBrushed }), box(0.5, 0.3, 0.5, PALETTE.stone.ore, -2.6, 0.45, 1.6, { metalness: 0.6, roughness: ROUGHNESS.metalBrushed }), lantern(-1.2, 2.7, 0.7));
      if (lv >= 4) g.add(box(0.8, 1.6, 0.8, PALETTE.stone.base, -2.6, 0.8, -0.2, { map: getTexture('stone', 1, 2) }), cyl(0.24, 0.28, 1.2, PALETTE.metal.ironDark, -2.6, 2.0, -0.2, 10));
      if (lv >= 5) g.add(box(3.4, 0.35, 0.7, PALETTE.stone.warm, 0, 3.35, 0.6, { map: getTexture('stone', 2, 1) }), banner(PALETTE.accent.signboard, 1.7, 0, 0.9));
      break;
    }
    case 'tersane': {
      g.add(house({ w: 3.6, d: 3, h: 2.4, wall: PALETTE.wall.ship, lo: PALETTE.roof.harborLow, hi: PALETTE.roof.harborHigh }).translateX(-3.4));
      const ramp = box(3, 0.2, 6.5, PALETTE.wood.cedar, 1.6, 0.12, 1.2, { map: getTexture('pier', 2, 4) });
      ramp.rotation.x = 0.07;
      g.add(ramp);
      for (let i = 0; i < 4 + lv; i++) { const rib = mesh(new THREE.TorusGeometry(0.9, 0.06, 6, 12, Math.PI), std(PALETTE.wood.plank), 1.6, 0.75, -0.8 + i * 0.85); rib.rotation.z = Math.PI; g.add(rib); }
      g.add(box(0.12, 0.12, 5, PALETTE.wood.timber, 1.6, 0.3, 1.1, { map: getTexture('pier', 1, 3) }), cyl(0.08, 0.1, 3.6, PALETTE.wood.dark, 3.6, 1.8, -1.2, 8, { map: getTexture('pier', 1, 2) }), box(2.2, 0.1, 0.1, PALETTE.wood.dark, 2.6, 3.5, -1.2, { map: getTexture('pier', 2, 1) }));
      for (let i = 1; i < lv; i++) g.add(logPile(-0.6, 1.2 + i * 0.9, 2));
      if (lv >= 2) g.add(cyl(0.08, 0.1, 4.2, PALETTE.wood.dark, 3.6, 2.1, 2.2, 8), box(2.4, 0.12, 0.12, PALETTE.wood.dark, 2.5, 4.1, 2.2), lantern(1.5, 3.7, 2.2));
      if (lv >= 3) g.add(cyl(0.06, 0.07, 4.5, PALETTE.wood.timber, 1.6, 2.4, 1.2, 8), box(0.05, 2.2, 1.4, PALETTE.wall.cream, 1.6, 3.1, 1.8));
      if (lv >= 4) {
        const shed = mesh(gradientColors(new THREE.BoxGeometry(3.8, 0.2, 5.6), PALETTE.roof.harborLow, PALETTE.roof.harborHigh), roofMat, 1.6, 4.3, 0.8);
        shed.rotation.z = -0.15;
        g.add(shed, banner(PALETTE.accent.red, -1.2, 0, 1.8));
      }
      break;
    }
    case 'denizFeneri': {
      const rnd = rng(5);
      for (let i = 0; i < 6; i++) { const k = makeRock(1.2 + rnd(), rnd); k.position.set(Math.cos(i) * 2.2, 0.2, Math.sin(i) * 2.2); g.add(k); }
      const n = 3 + lv;
      for (let i = 0; i < n; i++) g.add(cyl(1.3 - i * 0.09, 1.4 - i * 0.09, 1.7, i % 2 ? PALETTE.accent.red : PALETTE.wall.cream, 0, 0.85 + i * 1.7, 0, 20, { map: getTextureIfAvailable('wall', 3, 1) ?? null }));
      const top = n * 1.7;
      g.add(cyl(1.15, 1.15, 0.2, PALETTE.metal.ironDark, 0, top + 0.1, 0, 20), mesh(new THREE.CylinderGeometry(0.62, 0.62, 1, 14), glowMat(PALETTE.glow.headlamp, PALETTE.glow.beaconEmissive), 0, top + 0.7, 0));
      g.add(mesh(new THREE.ConeGeometry(1, 1, 20), std(PALETTE.accent.red), 0, top + 1.7, 0), ball(0.12, PALETTE.metal.ironDark, 0, top + 2.3, 0), box(0.7, 1.4, 0.1, PALETTE.wood.charred, 0, 0.7, 1.36, { map: getTexture('pier', 1, 2) }));
      if (lv >= 2) g.add(house({ w: 2.2, d: 2.0, h: 1.6, wall: PALETTE.wall.cream, lo: PALETTE.roof.kulube[0][0], hi: PALETTE.roof.kulube[0][1], windows: 1 }).translateX(-1.9).translateZ(0.4));
      if (lv >= 3) g.add(mesh(new THREE.TorusGeometry(1.12, 0.05, 6, 24).rotateX(Math.PI / 2), std(PALETTE.metal.ironDark), 0, top + 0.45, 0));
      if (lv >= 4) g.add(ball(0.2, PALETTE.metal.gold, 0, top + 2.45, 0, { metalness: 0.9, roughness: ROUGHNESS.metalPolished }), cyl(1.55, 1.65, 0.9, PALETTE.stone.warm, 0, 0.45, 0, 12, { map: getTexture('stone', 3, 1) }));
      break;
    }
    case 'muze': {
      g.add(box(6.6, 0.5, 4.6, PALETTE.stone.marbleWarm, 0, 0.25, 0, { map: getTexture('stone', 3, 2) }), box(5.6, 2.8, 3.6, PALETTE.stone.marble, 0, 1.9, -0.2, { map: getTextureIfAvailable('wall', 3, 2) ?? null }), box(6.6, 0.4, 4.6, PALETTE.stone.marbleWarm, 0, 3.5, 0, { map: getTexture('stone', 3, 2) }));
      for (let i = 0; i < 5; i++) g.add(cyl(0.22, 0.25, 2.8, PALETTE.stone.marbleLight, -2.6 + i * 1.3, 1.9, 1.9, 12, { map: getTexture('stone', 1, 2) }));
      const ped = mesh(new THREE.CylinderGeometry(0.01, 3.6, 1.3, 3, 1), std(PALETTE.stone.marbleWarm, { roughness: ROUGHNESS.matte, map: getTexture('stone', 2, 1) }), 0, 4.35, 0.6);
      ped.rotation.set(0, Math.PI / 6, 0); ped.scale.z = 0.5;
      g.add(ped, box(1.1, 2, 0.1, PALETTE.wood.charred, 0, 1.5, 1.62, { map: getTexture('pier', 1, 2) }), box(3, 0.2, 1, PALETTE.stone.marbleStep, 0, 0.1, 2.7, { map: getTexture('stone', 2, 1) }));
      break;
    }
    case 'pazar': {
      const stalls = Math.min(3, 1 + Math.floor(lv / 3));
      for (let s = 0; s < stalls; s++) {
        const st = new THREE.Group();
        st.add(box(3.2, 1, 1, PALETTE.wood.oak, 0, 0.5, 0, { map: getTexture('pier', 2, 1) }), box(3.5, 0.1, 1.2, PALETTE.wood.light, 0, 1.05, 0, { map: getTexture('pier', 2, 1) }));
        for (const x of [-1.65, 1.65]) st.add(cyl(0.07, 0.08, 3, PALETTE.wood.dark, x, 1.5, 0.55, 8, { map: getTexture('pier', 1, 2) }), cyl(0.07, 0.08, 3.4, PALETTE.wood.dark, x, 1.7, -1.25, 8, { map: getTexture('pier', 1, 2) }));
        for (let i = 0; i < 8; i++) {
          const col = i % 2 ? PALETTE.wall.cream : [PALETTE.accent.coral, PALETTE.accent.blue, PALETTE.accent.green][s];
          const a = box(0.435, 0.06, 2.2, col, -1.52 + i * 0.435, 3.16, -0.35);
          a.rotation.x = -0.2;
          const flap = mesh(new THREE.CircleGeometry(0.2175, 12, Math.PI, Math.PI), std(col, { side: THREE.DoubleSide }), -1.52 + i * 0.435, 2.95, 0.73);
          st.add(a, flap);
        }
        const c1 = makeCrate(0.8), c2 = makeCrate(0.8);
        c1.group.position.set(-0.8, 1.1, 0.05); c2.group.position.set(0.5, 1.1, 0.05);
        st.add(c1.group, c2.group, lantern(1.5, 2.55, 0.5));
        if (lv >= 2) st.add(lantern(-1.5, 2.55, 0.5));
        if (lv >= 5) st.add(cyl(0.28, 0.24, 0.7, PALETTE.wood.timber, 1.9, 0.35, 0.5, 10, { map: getTexture('pier', 2, 1) }));
        st.position.set((s - (stalls - 1) / 2) * 4.2, 0, 0);
        g.add(st);
      }
      const coin = mesh(new THREE.CylinderGeometry(0.34 + Math.min(0.2, lv * 0.02), 0.34 + Math.min(0.2, lv * 0.02), 0.07, 22), std(PALETTE.metal.gold, { metalness: 0.9, roughness: ROUGHNESS.metalPolished, emissive: PALETTE.metal.goldEmissive, emissiveIntensity: 0.6 }), 0, 3.6 + (lv >= 8 ? 0.3 : 0), 0.6);
      coin.rotation.x = Math.PI / 2;
      g.add(coin, cyl(0.34, 0.3, 0.75, PALETTE.wood.timber, -2.6, 0.38, 1.2, 14, { map: getTexture('pier', 2, 1) }));
      if (lv >= 4) g.add(banner(PALETTE.accent.coral, -2.4, 0, 0.8), banner(PALETTE.metal.goldWarm, 2.4, 0, 0.8));
      if (lv >= 8) g.add(box(stalls * 4.0, 0.14, 0.14, PALETTE.metal.gold, 0, 3.45, 0.6, { metalness: 0.7, roughness: ROUGHNESS.metalBrushed }));
      break;
    }
    case 'balikhane': {
      // uzun çatı: tezgâhlar altında durur
      const W = 20, D = 10.4, H = 3.1 + lv * 0.15;
      for (const x of [-W / 2, -W / 4, 0, W / 4, W / 2]) for (const z of [-D / 2, D / 2]) g.add(cyl(0.12, 0.14, H, PALETTE.wood.dark, x, H / 2, z, 8, { map: getTexture('pier', 1, 2) }));
      g.add(box(W + 0.4, 0.14, 0.14, PALETTE.wood.dark, 0, H, -D / 2, { map: getTexture('pier', 6, 1) }), box(W + 0.4, 0.14, 0.14, PALETTE.wood.dark, 0, H, D / 2, { map: getTexture('pier', 6, 1) }));
      for (const s of [-1, 1]) {
        const r = mesh(gradientColors(new THREE.BoxGeometry(W + 1.6, 0.16, D / 2 + 1), PALETTE.roof.thatchLow, PALETTE.roof.thatchHigh), bhRoofMat, 0, H + 0.75, s * (D / 4 + 0.1));
        r.rotation.x = s * 0.32;
        g.add(r);
      }
      g.add(lantern(-W / 4, H - 0.4, 0), lantern(W / 4, H - 0.4, 0));
      if (lv >= 2) {
        for (const x of [-W / 4, 0, W / 4]) g.add(box(0.14, 0.14, D, PALETTE.wood.dark, x, H, 0, { map: getTexture('pier', 1, 4) }));
      }
      if (lv >= 3) {
        g.add(box(W + 1.8, 0.22, 0.36, PALETTE.wood.timber, 0, H + 1.6, 0, { map: getTexture('pier', 6, 1) }), lantern(0, H - 0.4, 0));
      }
      if (lv >= 4) {
        g.add(box(3.4, 0.9, 2.2, PALETTE.stone.marble, 0, H + 1.85, 0, { map: getTextureIfAvailable('wall', 2, 1) ?? null }), box(3.8, 0.14, 2.6, PALETTE.roof.kulube[0][0], 0, H + 2.35, 0, { map: getTexture('roof', 2, 1) }));
      }
      if (lv >= 5) {
        g.add(ball(0.28, PALETTE.metal.gold, 0, H + 2.7, 0, { metalness: 0.85, roughness: ROUGHNESS.metalPolished }), banner(PALETTE.accent.blue, -W / 2, 0, D / 2 + 0.3), banner(PALETTE.accent.red, W / 2, 0, D / 2 + 0.3));
      }
      break;
    }
  }
  return shadows(g) as THREE.Group;
}
