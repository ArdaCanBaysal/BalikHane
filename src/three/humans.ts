import * as THREE from 'three';
import type { HatStyleId } from '../data/balance';
import { applyNpcOutfit } from './npcVisuals';
import { PALETTE, ROUGHNESS, glowMat, std } from './palette';
import { box, cyl, mesh, shadows, sharedGeometry } from './primitives';
import { mergeChildren } from './mergeStatic';

export type HatStyle = HatStyleId;
export type PackStyle = 'creel' | 'yoke' | 'pouch' | 'belt' | 'bedroll' | 'none';
export type NpcOutfit = 'fisher' | 'cleaner' | 'porter' | 'seller' | 'lumber' | 'miner';
export interface CharacterBuild { torsoW?: number; torsoD?: number; shoulderX?: number }
export interface Character {
  group: THREE.Group;
  legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group;
  kneeL: THREE.Group; kneeR: THREE.Group; elbowL: THREE.Group; elbowR: THREE.Group;
  hand: THREE.Object3D; handL: THREE.Object3D; head: THREE.Group; torso: THREE.Mesh;
  hat: THREE.MeshStandardMaterial; band: THREE.MeshStandardMaterial;
  hatGroup: THREE.Group; hairGroup: THREE.Group; uniform: THREE.Group; hatStyle: HatStyle; hairStyle: number;
  mats: { shirt: THREE.MeshStandardMaterial; pants: THREE.MeshStandardMaterial; skin: THREE.MeshStandardMaterial; hair: THREE.MeshStandardMaterial };
}
export interface CharacterOptions {
  shirt: number; pants: number; skin: number; hat: number; band: number; hair?: number; hairStyle?: number;
  apron?: boolean; hatStyle?: HatStyle; pack?: PackStyle;
  outfit?: NpcOutfit; tier?: number; build?: CharacterBuild;
  /** Referans sanat ayrıntıları (hepsi isteğe bağlı): çizme/eldiven rengi, yelek, askı, önlük/tulum rengi, sakal, şapkasız. */
  boots?: number; gloves?: number; vest?: number; suspenders?: number; bib?: number; apronColor?: number;
  beard?: boolean; noHat?: boolean; kneePads?: boolean;
}
interface HatOpts { lamp: boolean; feather: boolean }

/** Şapka şeklini out grubuna kurar (renkler hat/band malzemelerinden gelir). Gardırop için çalışırken değiştirilebilir. */
function fillHat(out: THREE.Group, style: HatStyle, hat: THREE.MeshStandardMaterial, band: THREE.MeshStandardMaterial, opt: HatOpts = { lamp: true, feather: false }) {
  out.userData.opt = opt;
  const goldM = std(PALETTE.metal.goldWarm, { metalness: 0.5, roughness: ROUGHNESS.metalBrushed });
  if (style === 'cap') {
    const visor = mesh(sharedGeometry('human:hat:cap-visor', () => new THREE.CylinderGeometry(0.21, 0.21, 0.022, 10, 1, false, -Math.PI * 0.38, Math.PI * 0.76)), hat, 0, 0.275, 0.07);
    visor.rotation.x = 0.16;
    out.add(visor, box(0.07, 0.055, 0.02, PALETTE.metal.goldWarm, 0, 0.33, 0.21, { metalness: 0.5, roughness: ROUGHNESS.metalBrushed }));
    out.add(
      mesh(sharedGeometry('human:hat:cap-body', () => new THREE.CylinderGeometry(0.205, 0.188, 0.14, 10)), hat, 0, 0.32, 0),
      mesh(sharedGeometry('human:hat:cap-top', () => new THREE.SphereGeometry(0.215, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)), hat, 0, 0.37, 0),
      mesh(sharedGeometry('human:hat:cap-band', () => new THREE.CylinderGeometry(0.192, 0.192, 0.045, 10, 1, true)), band, 0, 0.27, 0),
    );
  } else if (style === 'beanie') {
    const dome = mesh(sharedGeometry('human:hat:beanie-dome', () => new THREE.SphereGeometry(0.195, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)), hat, 0, 0.24, 0);
    dome.scale.y = 0.92;
    out.add(
      dome,
      mesh(sharedGeometry('human:hat:beanie-band', () => new THREE.CylinderGeometry(0.202, 0.202, 0.065, 10)), band, 0, 0.24, 0),
      mesh(sharedGeometry('human:hat:beanie-pom', () => new THREE.IcosahedronGeometry(0.048, 0)), band, 0, 0.43, 0),
    );
  } else if (style === 'merchant') {
    const dome = mesh(sharedGeometry('human:hat:turban', () => new THREE.SphereGeometry(0.215, 10, 7).scale(1.02, 0.8, 1.02)), hat, 0, 0.26, 0);
    const wrapGeo = sharedGeometry('human:hat:turban-wrap', () => new THREE.TorusGeometry(0.2, 0.05, 5, 12));
    const w1 = mesh(wrapGeo, hat, 0, 0.25, 0), w2 = mesh(wrapGeo, hat, 0, 0.31, 0);
    w1.rotation.x = w2.rotation.x = Math.PI / 2; w1.rotation.y = 0.0; w2.scale.set(0.84, 0.84, 1);
    const gem = mesh(sharedGeometry('human:hat:turban-gem', () => new THREE.IcosahedronGeometry(0.04, 0)), band, 0, 0.3, 0.21);
    const plume = mesh(sharedGeometry('human:hat:merch-plume', () => new THREE.ConeGeometry(0.035, 0.18, 5)), goldM, 0.04, 0.42, 0.2);
    plume.rotation.z = -0.35;
    out.add(dome, w1, w2, gem, plume);
  } else if (style === 'helmet') {
    const dome = mesh(sharedGeometry('human:hat:helmet-dome', () => new THREE.SphereGeometry(0.202, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)), hat, 0, 0.25, 0);
    dome.scale.y = 0.88;
    const lamp = mesh(sharedGeometry('human:hat:helmet-lamp', () => new THREE.CylinderGeometry(0.042, 0.050, 0.065, 8)), glowMat(PALETTE.glow.headlamp, PALETTE.glow.headlampEmissive), 0, 0.33, 0.19);
    lamp.rotation.x = Math.PI / 2;
    out.add(
      dome,
      mesh(sharedGeometry('human:hat:helmet-rim', () => new THREE.CylinderGeometry(0.23, 0.235, 0.032, 10)), band, 0, 0.255, 0.015),
    );
    if (opt.lamp) out.add(lamp);
  } else if (style === 'cowboy') {
    const brim = mesh(sharedGeometry('human:hat:cow-brim', () => new THREE.CylinderGeometry(0.34, 0.34, 0.022, 12)), hat, 0, 0.27, 0);
    brim.rotation.z = 0.08;
    out.add(
      brim,
      mesh(sharedGeometry('human:hat:cow-crown', () => new THREE.CylinderGeometry(0.15, 0.19, 0.17, 10)), hat, 0, 0.36, 0),
      mesh(sharedGeometry('human:hat:cow-band', () => new THREE.CylinderGeometry(0.192, 0.192, 0.04, 10, 1, true)), band, 0, 0.30, 0),
    );
    if (opt.feather) {
      const f = mesh(sharedGeometry('human:hat:feather', () => new THREE.ConeGeometry(0.028, 0.3, 4).scale(1, 1, 0.35)), std(0xd9483b), 0.17, 0.44, -0.02);
      f.rotation.set(0.1, 0, -0.75);
      out.add(f);
    }
  } else if (style === 'pirate') {
    const dome = mesh(sharedGeometry('human:hat:pir-dome', () => new THREE.SphereGeometry(0.205, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)), hat, 0, 0.25, 0);
    dome.scale.y = 0.9;
    const wing = mesh(sharedGeometry('human:hat:pir-wing', () => new THREE.BoxGeometry(0.62, 0.05, 0.26)), hat, 0, 0.34, 0);
    wing.rotation.z = 0.0;
    const pf = mesh(sharedGeometry('human:hat:feather', () => new THREE.ConeGeometry(0.028, 0.3, 4).scale(1, 1, 0.35)), std(0xd9483b), 0.26, 0.46, -0.02);
    pf.rotation.set(0.1, 0, -0.9);
    out.add(
      dome, wing, pf,
      box(0.07, 0.07, 0.02, 0xf2efe6, 0, 0.30, 0.2),
      box(0.02, 0.02, 0.01, 0x1d1d1f, -0.015, 0.31, 0.212), box(0.02, 0.02, 0.01, 0x1d1d1f, 0.015, 0.31, 0.212),
      box(0.075, 0.06, 0.02, 0x15110d, 0.07, 0.186, 0.172),
      mesh(sharedGeometry('human:hat:pir-band', () => new THREE.CylinderGeometry(0.208, 0.208, 0.04, 10, 1, true)), band, 0, 0.255, 0),
    );
    for (const sx of [-1, 1]) {
      const tip = box(0.12, 0.10, 0.26, 0xffffff, sx * 0.3, 0.38, 0);
      tip.material = hat; tip.rotation.z = sx * -0.5;
      out.add(tip);
    }
  } else if (style === 'crown') {
    out.add(mesh(sharedGeometry('human:hat:crown-ring', () => new THREE.CylinderGeometry(0.19, 0.18, 0.09, 10)), hat, 0, 0.34, 0));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      out.add(mesh(sharedGeometry('human:hat:crown-spike', () => new THREE.ConeGeometry(0.05, 0.14, 4)), hat, Math.sin(a) * 0.17, 0.46, Math.cos(a) * 0.17));
      out.add(mesh(sharedGeometry('human:hat:crown-gem', () => new THREE.IcosahedronGeometry(0.025, 0)), band, Math.sin(a) * 0.19, 0.345, Math.cos(a) * 0.19));
    }
  } else if (style === 'top') {
    out.add(
      mesh(sharedGeometry('human:hat:top-brim', () => new THREE.CylinderGeometry(0.28, 0.28, 0.025, 12)), hat, 0, 0.27, 0),
      mesh(sharedGeometry('human:hat:top-crown', () => new THREE.CylinderGeometry(0.17, 0.18, 0.30, 12)), hat, 0, 0.43, 0),
      mesh(sharedGeometry('human:hat:top-band', () => new THREE.CylinderGeometry(0.182, 0.182, 0.06, 12, 1, true)), band, 0, 0.32, 0),
    );
  } else if (style === 'chef') {
    const puff = mesh(sharedGeometry('human:hat:chef-puff', () => new THREE.SphereGeometry(0.22, 10, 6)), hat, 0, 0.5, 0);
    puff.scale.set(1, 0.8, 1);
    out.add(
      mesh(sharedGeometry('human:hat:chef-base', () => new THREE.CylinderGeometry(0.19, 0.19, 0.2, 10)), hat, 0, 0.38, 0),
      puff,
      mesh(sharedGeometry('human:hat:chef-band', () => new THREE.CylinderGeometry(0.195, 0.195, 0.04, 10, 1, true)), band, 0, 0.30, 0),
    );
  } else if (style === 'fez') {
    out.add(
      mesh(sharedGeometry('human:hat:fez-body', () => new THREE.CylinderGeometry(0.15, 0.185, 0.2, 10)), hat, 0, 0.36, 0),
      box(0.012, 0.16, 0.012, 0xffd75a, 0.14, 0.38, 0.08),
      mesh(sharedGeometry('human:hat:fez-tassel', () => new THREE.IcosahedronGeometry(0.03, 0)), band, 0.14, 0.29, 0.08),
    );
  } else if (style === 'cone') {
    out.add(
      mesh(sharedGeometry('human:hat:cone-body', () => new THREE.ConeGeometry(0.2, 0.5, 10)), hat, 0, 0.5, 0),
      mesh(sharedGeometry('human:hat:cone-band', () => new THREE.CylinderGeometry(0.2, 0.2, 0.05, 10, 1, true)), std(0x7a4cc2), 0, 0.27, 0),
      mesh(sharedGeometry('human:hat:cone-brim', () => new THREE.CylinderGeometry(0.33, 0.34, 0.022, 12)), hat, 0, 0.255, 0),
      mesh(sharedGeometry('human:hat:cone-star', () => new THREE.IcosahedronGeometry(0.035, 0)), band, 0, 0.76, 0),
    );
  } else if (style === 'bandana') {
    const dome = mesh(sharedGeometry('human:hat:band-dome', () => new THREE.SphereGeometry(0.196, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)), hat, 0, 0.23, 0);
    dome.scale.y = 0.8;
    out.add(
      dome,
      mesh(sharedGeometry('human:hat:band-knot2', () => new THREE.IcosahedronGeometry(0.06, 0)), hat, 0, 0.23, -0.2),
    );
    for (const sx of [-1, 1]) {
      const tail = box(0.06, 0.16, 0.02, 0xb8322c, sx * 0.05, 0.15, -0.25);
      tail.material = hat; tail.rotation.z = sx * 0.35; tail.rotation.x = 0.2;
      out.add(tail);
    }
  } else if (style === 'admiral') {
    // beyaz tepeli amiral kasketi: siyah siperlik, siyah bant, altın rozet
    const white = std(0xf4f1e8), black = std(0x1d1d22);
    const top = mesh(sharedGeometry('human:hat:adm-top', () => new THREE.CylinderGeometry(0.255, 0.21, 0.13, 12).scale(1.05, 1, 0.95)), white, 0, 0.35, 0);
    const vis = mesh(sharedGeometry('human:hat:adm-visor', () => new THREE.CylinderGeometry(0.22, 0.22, 0.02, 10, 1, false, -Math.PI * 0.38, Math.PI * 0.76)), black, 0, 0.28, 0.08);
    vis.rotation.x = 0.12;
    out.add(top, vis, mesh(sharedGeometry('human:hat:adm-band', () => new THREE.CylinderGeometry(0.212, 0.212, 0.06, 12, 1, true)), black, 0, 0.29, 0), box(0.08, 0.07, 0.02, PALETTE.metal.goldWarm, 0, 0.32, 0.215, { metalness: 0.5, roughness: ROUGHNESS.metalBrushed }));
  } else {
    const brim = mesh(sharedGeometry('human:hat:brim-rim', () => new THREE.CylinderGeometry(0.3, 0.32, 0.028, 12)), hat, 0, 0.28, 0);
    brim.rotation.x = -0.06;
    const crown = mesh(sharedGeometry('human:hat:brim-crown', () => new THREE.SphereGeometry(0.19, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2)), hat, 0, 0.28, 0);
    crown.scale.y = 0.85;
    out.add(
      brim,
      crown,
      mesh(sharedGeometry('human:hat:brim-band', () => new THREE.CylinderGeometry(0.194, 0.196, 0.05, 12, 1, true)), band, 0, 0.315, 0),
    );
  }
}

function fillHair(out: THREE.Group, style: number, hair: THREE.MeshStandardMaterial) {
  if (style <= 0) return;
  // üst kubbe alın çizgisinin üstünde biter (yüz açık kalır); ense ve favoriler ayrı parçalar
  const cap = mesh(sharedGeometry('human:hair:cap:v4', () => new THREE.SphereGeometry(0.195, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.4)), hair, 0, 0.165, -0.005);
  cap.scale.set(0.97, 1.08, 1.02);
  const nape = mesh(sharedGeometry('human:hair:nape:v4', () => new THREE.SphereGeometry(0.5, 8, 6).scale(0.4, 0.3, 0.34)), hair, 0, 0.12, -0.065);
  const fringe = mesh(sharedGeometry('human:hair:fringe:v4', () => new THREE.SphereGeometry(0.5, 7, 5).scale(0.38, 0.1, 0.2)), hair, 0, 0.262, 0.1);
  fringe.rotation.x = 0.35;
  out.add(cap, nape, fringe);
  for (const sx of [-1, 1]) out.add(mesh(sharedGeometry('human:hair:burn:v4', () => new THREE.SphereGeometry(0.5, 6, 5).scale(0.07, 0.22, 0.17)), hair, sx * 0.178, 0.19, 0.0));
  if (style === 2) {
    out.add(
      mesh(sharedGeometry('human:hair:back:v3', () => new THREE.SphereGeometry(0.5, 8, 6).scale(0.38, 0.38, 0.18)), hair, 0, 0.05, -0.15),
      mesh(sharedGeometry('human:hair:side:v3', () => new THREE.SphereGeometry(0.5, 7, 5).scale(0.12, 0.4, 0.4)), hair, -0.172, 0.12, -0.06),
      mesh(sharedGeometry('human:hair:side:v3', () => new THREE.SphereGeometry(0.5, 7, 5).scale(0.12, 0.4, 0.4)), hair, 0.172, 0.12, -0.06),
    );
  } else if (style === 3) {
    out.add(mesh(sharedGeometry('human:hair:tuft', () => new THREE.ConeGeometry(0.07, 0.2, 5)), hair, 0, 0.4, 0.04));
  }
}

/** Gardırop: karakter görünümünü yerinde günceller (malzeme rengi; şekil yalnız gerekirse yeniden kurulur). */
export function applyLook(ch: Character, look: { shirt?: number; pants?: number; skin?: number; hair?: number; hairStyle?: number; hatStyle?: HatStyle }) {
  if (look.shirt !== undefined) ch.mats.shirt.color.setHex(look.shirt);
  if (look.pants !== undefined) ch.mats.pants.color.setHex(look.pants);
  if (look.skin !== undefined) ch.mats.skin.color.setHex(look.skin);
  if (look.hair !== undefined) ch.mats.hair.color.setHex(look.hair);
  if (look.hairStyle !== undefined && look.hairStyle !== ch.hairStyle) {
    ch.hairStyle = look.hairStyle;
    ch.hairGroup.clear();
    fillHair(ch.hairGroup, look.hairStyle, ch.mats.hair);
    shadows(ch.hairGroup, true, false);
  }
  if (look.hatStyle !== undefined && look.hatStyle !== ch.hatStyle) {
    ch.hatStyle = look.hatStyle;
    ch.hatGroup.clear();
    fillHat(ch.hatGroup, look.hatStyle, ch.hat, ch.band, ch.hatGroup.userData.opt);
    ch.uniform.clear(); fillUniform(ch.uniform, look.hatStyle, 1, 1, ch.hat.color.getHex());
    shadows(ch.uniform, true, false);
    shadows(ch.hatGroup, true, false);
  }
}

const BAG = 0x7a5232, BAG_D = 0x5a3c24, ROLL = 0xd9c9a0, STRAP = 0x5a3c24, RUBBER = 0xf2c230;

/** Şapkaya özgü kıyafet parçaları (gövdeye bağlı grup; Gardırop şapka değişince yeniden doldurur). */
function fillUniform(out: THREE.Group, style: HatStyle, tw: number, td: number, hatHex: number) {
  const gold = { metalness: 0.5, roughness: ROUGHNESS.metalBrushed };
  const jacket = (col: number) => out.add(mesh(sharedGeometry(`human:jacket:${tw}:${td}`, () => new THREE.CylinderGeometry(0.245, 0.19, 0.46, 12).scale(1.12 * tw, 1, 0.74 * td)), std(col, { roughness: ROUGHNESS.fabric }), 0, 0.01, 0));
  const fz = 0.148 * td * 1.04;
  const buttons = (col: number, n: number) => { for (let i = 0; i < n; i++) for (const s of [-1, 1]) out.add(box(0.03, 0.03, 0.02, col, s * 0.07, 0.14 - i * 0.1, fz + 0.012, gold)); };
  if (style === 'chef') {
    jacket(0xf2efe6); buttons(0xcfcac0, 3);
  } else if (style === 'admiral') {
    jacket(0x1f2f55); buttons(PALETTE.metal.goldWarm, 3);
    for (const s of [-1, 1]) out.add(box(0.13, 0.03, 0.11, PALETTE.metal.goldWarm, s * 0.27 * tw, 0.24, 0, gold), box(0.12, 0.012, 0.012, 0xf2d16b, s * 0.27 * tw, 0.262, 0.04, gold));
  } else if (style === 'pirate') {
    jacket(0x2b4a7a); buttons(PALETTE.metal.goldWarm, 3);
  } else if (style === 'cap' && ((hatHex >> 16) & 255) > 0xe0 && ((hatHex >> 8) & 255) > 0xe0) {
    // yelkenci: beyaz üst, lacivert denizci yaka ve boyun atkısı
    jacket(0xf4f6f8);
    const flap = box(0.3 * tw, 0.04, 0.3, 0x1d3557, 0, 0.215, -0.04 * td); // sırt yakası
    out.add(flap, box(0.3 * tw, 0.03, 0.02, 0xffffff, 0, 0.19, -0.19 * td));
    for (const s of [-1, 1]) { const v = box(0.06, 0.22, 0.03, 0x1d3557, s * 0.07, 0.14, fz); v.rotation.z = s * 0.45; out.add(v); }
    out.add(box(0.05, 0.12, 0.03, 0xd9483b, 0, 0.04, fz + 0.012));
  }
}

export function makeCharacter(c: CharacterOptions): Character {
  const group = new THREE.Group();
  const fabricOpts = { roughness: ROUGHNESS.fabric };
  const torsoW = c.build?.torsoW ?? 1;
  const torsoD = c.build?.torsoD ?? 1;
  const shoulderX = c.build?.shoulderX ?? 0.29 * torsoW;
  const bootCol = c.boots ?? (c.outfit ? PALETTE.wood.boot : RUBBER);
  const tallBoots = c.boots !== undefined ? c.boots !== PALETTE.wood.boot : !c.outfit;
  const handCol = c.gloves ?? c.skin;
  const pack: PackStyle = c.pack ?? (c.outfit ? 'none' : 'bedroll');

  // Pelvis / kalça bloğu (bacak pivotları ile gövde arasında boşluk bırakmaz)
  const pelvisGeo = sharedGeometry(`human:pelvis:v2:${torsoW}:${torsoD}`, () => {
    const g = new THREE.CylinderGeometry(0.165, 0.145, 0.13, 8);
    g.scale(1.06 * torsoW, 1, 0.68 * torsoD);
    return g;
  });
  group.add(mesh(pelvisGeo, std(c.pants, fabricOpts), 0, 0.84, 0));

  // Eklemli bacaklar (kalça y=0.84, diz y=-0.38, taban alt yüzeyi dünya y=0.00)
  const makeLeg = (x: number) => {
    const upper = new THREE.Group();
    upper.position.set(x, 0.84, 0);
    upper.add(cyl(0.088, 0.068, 0.37, c.pants, 0, -0.185, 0, 7, fabricOpts));

    const knee = new THREE.Group();
    knee.position.y = -0.38;
    knee.add(
      mesh(sharedGeometry('human:knee:v2', () => new THREE.IcosahedronGeometry(0.066, 0)), std(c.pants, fabricOpts)),
      cyl(0.066, 0.050, 0.34, c.pants, 0, -0.17, 0, 7, fabricOpts),
      // Bot: bilek koncu (lastik çizmede dize yakın uzun), gövde, yuvarlak burun, koyu taban
      tallBoots ? cyl(0.074, 0.07, 0.2, bootCol, 0, -0.25, 0, 8) : cyl(0.062, 0.066, 0.10, bootCol, 0, -0.34, 0, 7),
      box(0.115, 0.072, 0.22, bootCol, 0, -0.402, 0.04),
      mesh(sharedGeometry('human:toe:v3', () => new THREE.SphereGeometry(0.062, 8, 6).scale(1, 0.72, 1.35)), std(bootCol), 0, -0.408, 0.125),
      tallBoots ? cyl(0.08, 0.075, 0.03, bootCol, 0, -0.145, 0, 8) : cyl(0.074, 0.07, 0.035, PALETTE.wood.charred, 0, -0.29, 0, 8),
      box(0.124, 0.024, 0.235, PALETTE.wood.charred, 0, -0.448, 0.04),
    );
    if (c.kneePads) knee.add(box(0.1, 0.1, 0.05, PALETTE.wood.charred, 0, 0.0, 0.07));
    upper.add(knee);
    group.add(upper);
    return { upper, knee };
  };

  const leftLeg = makeLeg(-0.115);
  const rightLeg = makeLeg(0.115);
  const legL = leftLeg.upper, legR = rightLeg.upper;
  const kneeL = leftLeg.knee, kneeR = rightLeg.knee;

  // Gövde (V-silüet low-poly; geometry ölçeklendiği için çocuk düğümler bozulmaz)
  const torsoGeo = sharedGeometry(`human:torso:v5:${torsoW}:${torsoD}`, () => {
    const g = new THREE.CylinderGeometry(0.235, 0.18, 0.50, 12);
    g.scale(1.12 * torsoW, 1, 0.72 * torsoD);
    return g;
  });
  const torso = mesh(torsoGeo, std(c.shirt, fabricOpts), 0, 1.11, 0);
  group.add(torso);

  const beltGeo = sharedGeometry(`human:belt:v2:${torsoW}:${torsoD}`, () => {
    const g = new THREE.CylinderGeometry(0.174, 0.174, 0.06, 8);
    g.scale(1.08 * torsoW, 1, 0.68 * torsoD);
    return g;
  });
  const fz = 0.148 * torsoD; // gövde ön yüzeyi (göğüs hizası)
  torso.add(
    mesh(beltGeo, std(PALETTE.wood.charred), 0, -0.22, 0),
    box(0.07, 0.065, 0.03, PALETTE.metal.goldWarm, 0, -0.22, 0.115 * torsoD, { metalness: 0.5, roughness: ROUGHNESS.metalBrushed }),
    cyl(0.095, 0.115, 0.04, c.shirt, 0, 0.24, 0, 8, fabricOpts),
    // yuvarlak omuz yoku
    mesh(sharedGeometry(`human:yoke:v3:${torsoW}:${torsoD}`, () => new THREE.SphereGeometry(0.2, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1 * torsoW, 0.5, 0.68 * torsoD)), std(c.shirt, fabricOpts), 0, 0.2, 0),
    cyl(0.062, 0.075, 0.13, c.skin, 0, 0.31, 0, 7),
  );
  for (const s of [-1, 1]) {
    const flap = box(0.07, 0.018, 0.05, c.shirt, s * 0.045, 0.262, 0.08 * torsoD, fabricOpts);
    flap.rotation.set(0.45, 0, -s * 0.55);
    torso.add(flap);
  }

  // Yelek: ön paneller + arka + omuz köprüsü
  if (c.vest !== undefined) {
    const v = c.vest;
    for (const s of [-1, 1]) torso.add(box(0.12, 0.42, 0.04, v, s * 0.1 * torsoW, -0.02, fz, fabricOpts));
    torso.add(box(0.34 * torsoW, 0.4, 0.035, v, 0, -0.02, -fz * 0.92, fabricOpts), box(0.03, 0.03, 0.02, PALETTE.metal.goldWarm, -0.1 * torsoW, 0.1, fz + 0.02), box(0.03, 0.03, 0.02, PALETTE.metal.goldWarm, -0.1 * torsoW, -0.04, fz + 0.02));
  }
  // Askı (salopet askıları) ve tulum önlüğü
  if (c.suspenders !== undefined) {
    for (const s of [-1, 1]) torso.add(box(0.045, 0.46, 0.03, c.suspenders, s * 0.1 * torsoW, -0.0, fz - 0.005, fabricOpts), box(0.045, 0.46, 0.03, c.suspenders, s * 0.1 * torsoW, 0, -fz * 0.92, fabricOpts));
  }
  if (c.bib !== undefined) {
    torso.add(box(0.3 * torsoW, 0.38, 0.04, c.bib, 0, -0.04, fz, fabricOpts), box(0.05, 0.1, 0.03, c.bib, -0.1 * torsoW, 0.24, fz - 0.01, fabricOpts), box(0.05, 0.1, 0.03, c.bib, 0.1 * torsoW, 0.24, fz - 0.01, fabricOpts), box(0.12, 0.08, 0.03, PALETTE.wood.walnut, 0, -0.06, fz + 0.02));
  }
  if (c.apron) {
    const ap = c.apronColor ?? PALETTE.wall.linen;
    torso.add(
      box(0.31, 0.4, 0.035, ap, 0, -0.12, 0.125 * torsoD),
      box(0.26, 0.22, 0.035, ap, 0, 0.1, 0.125 * torsoD),
      box(0.045, 0.2, 0.025, ap, -0.09, 0.2, 0.11 * torsoD),
      box(0.045, 0.2, 0.025, ap, 0.09, 0.2, 0.11 * torsoD),
      box(0.1, 0.09, 0.03, ap, 0.07, -0.2, 0.148 * torsoD),
      box(0.36, 0.03, 0.2, ap, 0, -0.12, -0.0), // bel bağı
    );
  }

  // Sırt çantası: gövde, kapak, yatak rulosu, cepler, omuz askıları
  if (pack === 'bedroll' || pack === 'creel') {
    const big = pack === 'creel';
    const pw = big ? 0.34 : 0.3;
    torso.add(
      box(pw, big ? 0.42 : 0.36, 0.17, BAG, 0, -0.02, -0.2),
      box(pw + 0.01, 0.1, 0.19, BAG_D, 0, big ? 0.22 : 0.2, -0.2),
      box(0.06, 0.06, 0.02, PALETTE.metal.goldWarm, 0, big ? 0.17 : 0.15, -0.3),
      box(0.07, 0.15, 0.1, BAG_D, -pw / 2 - 0.03, -0.12, -0.2), box(0.07, 0.15, 0.1, BAG_D, pw / 2 + 0.03, -0.12, -0.2),
    );
    const roll = cyl(0.078, 0.078, pw + 0.06, ROLL, 0, big ? 0.34 : 0.31, -0.2, 8);
    roll.rotation.z = Math.PI / 2;
    torso.add(roll, box(0.03, 0.17, 0.17, STRAP, -0.08, big ? 0.34 : 0.31, -0.2), box(0.03, 0.17, 0.17, STRAP, 0.08, big ? 0.34 : 0.31, -0.2));
    if (big) { const r2 = cyl(0.06, 0.06, pw, 0x3f6e6a, 0, -0.27, -0.2, 8); r2.rotation.z = Math.PI / 2; torso.add(r2); }
    for (const s of [-1, 1]) torso.add(box(0.045, 0.44, 0.03, STRAP, s * 0.11 * torsoW, 0.0, fz - 0.005), box(0.045, 0.022, 0.26, STRAP, s * 0.11 * torsoW, 0.292, -0.02));
  } else if (pack === 'pouch') {
    // çapraz askı + kalça çantası (seller/cleaner)
    const sash = box(0.05, 0.55, 0.03, STRAP, 0.04, 0.0, 0.125 * torsoD);
    sash.rotation.z = 0.62;
    torso.add(sash, box(0.15, 0.17, 0.1, BAG, 0.22, -0.2, 0.02), box(0.16, 0.06, 0.11, BAG_D, 0.22, -0.13, 0.02));
  } else if (pack === 'belt') {
    // küçük sırt çantası + kuşak
    torso.add(box(0.26, 0.3, 0.14, BAG, 0, 0.0, -0.18), box(0.27, 0.08, 0.16, BAG_D, 0, 0.17, -0.18));
    const roll = cyl(0.06, 0.06, 0.28, ROLL, 0, 0.27, -0.18, 8);
    roll.rotation.z = Math.PI / 2;
    torso.add(roll);
    for (const s of [-1, 1]) torso.add(box(0.04, 0.4, 0.03, STRAP, s * 0.11 * torsoW, 0.02, fz - 0.005), box(0.04, 0.022, 0.24, STRAP, s * 0.11 * torsoW, 0.292, -0.02));
  }

  // Eklemli kollar ve low-poly eller (hand/handL bağlantı noktaları avuç merkezinde)
  const makeArm = (side: -1 | 1) => {
    const upper = new THREE.Group();
    upper.position.set(side * shoulderX, 1.32, 0);
    upper.add(
      mesh(sharedGeometry('human:shoulder:v5', () => new THREE.SphereGeometry(0.078, 8, 6)), std(c.shirt, fabricOpts)),
      cyl(0.060, 0.050, 0.23, c.shirt, 0, -0.115, 0, 7, fabricOpts),
    );

    // Dirsek ekseni ters: pozitif rotation.x dirseği ÖNE büker (flip, Ry(π) ile x/z işaretini çevirir)
    const flip = new THREE.Group();
    flip.position.y = -0.24;
    flip.rotation.y = Math.PI;
    const elbow = new THREE.Group();
    elbow.add(
      mesh(sharedGeometry('human:elbow:v2', () => new THREE.IcosahedronGeometry(0.050, 0)), std(c.shirt, fabricOpts)),
      cyl(0.048, 0.044, 0.13, c.shirt, 0, -0.065, 0, 7, fabricOpts),
      cyl(0.058, 0.056, 0.04, c.shirt, 0, -0.138, 0, 8, fabricOpts), // kıvrık manşet
      cyl(0.038, 0.034, 0.09, handCol, 0, -0.185, 0, 7),
      mesh(sharedGeometry('human:hand:v5', () => new THREE.SphereGeometry(0.062, 8, 6).scale(0.95, 1.1, 0.9)), std(handCol), 0, -0.262, 0),
      mesh(sharedGeometry('human:thumb:v3', () => new THREE.IcosahedronGeometry(0.02, 0)), std(handCol), side * 0.04, -0.248, -0.02),
    );
    if (c.gloves !== undefined) elbow.add(cyl(0.052, 0.046, 0.07, handCol, 0, -0.16, 0, 8));

    const handAttach = new THREE.Object3D();
    handAttach.position.set(0, -0.265, 0);
    handAttach.rotation.y = Math.PI; // flip'i iptal et: eldeki aletler eski yönde kalır
    elbow.add(handAttach);

    flip.add(elbow);
    upper.add(flip);
    group.add(upper);
    return { upper, elbow, handAttach };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  const armL = leftArm.upper, armR = rightArm.upper;
  const elbowL = leftArm.elbow, elbowR = rightArm.elbow;
  const handL = leftArm.handAttach, hand = rightArm.handAttach;

  // Baş (fasetli low-poly kafa; kaş, burun, kulak, isteğe bağlı sakal)
  const head = new THREE.Group();
  head.position.set(0, 1.42, 0);
  head.scale.setScalar(1.18);
  group.add(head);

  const skullGeo = sharedGeometry('human:skull:v3', () => {
    const g = new THREE.SphereGeometry(0.185, 12, 9);
    g.scale(0.94, 1.05, 0.98);
    return g;
  });
  const browAt = (s: number) => { const b = box(0.055, 0.017, 0.018, PALETTE.wood.charred, s * 0.07, 0.228, 0.168); b.rotation.z = -s * 0.2; return b; };
  head.add(
    mesh(skullGeo, std(c.skin), 0, 0.16, 0),
    mesh(sharedGeometry('human:nose:v4', () => new THREE.IcosahedronGeometry(0.034, 0).scale(0.85, 1.15, 1.2)), std(c.skin), 0, 0.14, 0.186),
    box(0.06, 0.013, 0.016, PALETTE.neutral.smile, 0, 0.088, 0.17),
  );
  for (const s of [-1, 1]) {
    head.add(
      mesh(sharedGeometry('human:ear:v3', () => new THREE.IcosahedronGeometry(0.04, 0).scale(0.5, 1.1, 0.8)), std(c.skin), s * 0.182, 0.16, -0.01),
      mesh(sharedGeometry('human:eye:v3', () => new THREE.SphereGeometry(0.03, 7, 5).scale(0.9, 1.15, 0.55)), std(PALETTE.neutral.eyeDark), s * 0.068, 0.185, 0.17),
      box(0.011, 0.012, 0.010, PALETTE.neutral.white, s * 0.062, 0.196, 0.186),
      browAt(s),
    );
  }

  // Şapka: değiştirilebilir grup (şekil: fillHat)
  const hat = std(c.hat, fabricOpts);
  const band = std(c.band, { roughness: ROUGHNESS.painted });
  const hatGroup = new THREE.Group();
  head.add(hatGroup);
  hatGroup.rotation.x = -0.2; hatGroup.position.set(0, 0.0, -0.015); // şapka hafif geriye yatık: yüz görünür kalır
  fillHat(hatGroup, c.hatStyle ?? 'brim', hat, band, { lamp: c.outfit !== 'lumber', feather: c.outfit === 'seller' });
  if (c.noHat) hatGroup.visible = false;
  const uniform = new THREE.Group();
  torso.add(uniform);
  fillUniform(uniform, c.hatStyle ?? 'brim', torsoW, torsoD, c.hat);

  // Renk etiketleri: gömlek/pantolon/ten parçaları, Gardırop'ta canlı boyanabilsin diye kendi malzemesini alır
  const tagged = { shirt: [] as THREE.Mesh[], pants: [] as THREE.Mesh[], skin: [] as THREE.Mesh[] };
  const own = {
    shirt: std(c.shirt, { roughness: ROUGHNESS.fabric }),
    pants: std(c.pants, { roughness: ROUGHNESS.fabric }),
    skin: std(c.skin, { roughness: ROUGHNESS.wood }),
  };
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || o.parent === hatGroup) return;
    const hex = (m.material as THREE.MeshStandardMaterial).color?.getHex();
    const tag = hex === c.shirt ? 'shirt' : hex === c.pants ? 'pants' : hex === c.skin ? 'skin' : null;
    if (tag) { tagged[tag].push(m); m.material = own[tag]; }
  });
  const hairMat = std(c.hair ?? 0x4a2f1b, { roughness: ROUGHNESS.fabric });
  const hairGroup = new THREE.Group();
  head.add(hairGroup);
  fillHair(hairGroup, c.hairStyle ?? 0, hairMat);
  if (c.beard) {
    head.add(
      mesh(sharedGeometry('human:beard:v4', () => new THREE.SphereGeometry(0.5, 9, 6).scale(0.37, 0.24, 0.3)), hairMat, 0, 0.055, 0.075),
      mesh(sharedGeometry('human:mustache:v4', () => new THREE.SphereGeometry(0.5, 6, 4).scale(0.16, 0.05, 0.08)), hairMat, 0, 0.108, 0.178),
    );
  }

  applyNpcOutfit({ group, torso, head, armL, armR, legL, legR, handL }, c);
  shadows(group, true, false);
  mergeChildren(group, new Set([hatGroup, hairGroup, uniform]), new Set([own.shirt, own.pants, own.skin, hairMat, hat, band]));
  return { group, legL, legR, armL, armR, kneeL, kneeR, elbowL, elbowR, hand, handL, head, torso, hat, band, hatGroup, hairGroup, uniform, hatStyle: c.hatStyle ?? 'brim', hairStyle: c.hairStyle ?? 0, mats: { ...own, hair: hairMat } };
}
