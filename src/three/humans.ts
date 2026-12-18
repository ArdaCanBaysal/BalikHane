import * as THREE from 'three';
import type { HatStyleId } from '../data/balance';
import { applyNpcOutfit } from './npcVisuals';
import { PALETTE, ROUGHNESS, glowMat, std } from './palette';
import { box, cyl, mesh, shadows, sharedGeometry } from './primitives';
import { getTexture } from './textures';
import { mergeChildren } from './mergeStatic';

export type HatStyle = HatStyleId;
export type PackStyle = 'creel' | 'yoke' | 'pouch' | 'belt';
export type NpcOutfit = 'fisher' | 'cleaner' | 'porter' | 'seller' | 'lumber' | 'miner';
export interface CharacterBuild { torsoW?: number; torsoD?: number; shoulderX?: number }
export interface Character {
  group: THREE.Group;
  legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group;
  kneeL: THREE.Group; kneeR: THREE.Group; elbowL: THREE.Group; elbowR: THREE.Group;
  hand: THREE.Object3D; handL: THREE.Object3D; head: THREE.Group; torso: THREE.Mesh;
  hat: THREE.MeshStandardMaterial; band: THREE.MeshStandardMaterial;
  hatGroup: THREE.Group; hairGroup: THREE.Group; hatStyle: HatStyle; hairStyle: number;
  mats: { shirt: THREE.MeshStandardMaterial; pants: THREE.MeshStandardMaterial; skin: THREE.MeshStandardMaterial; hair: THREE.MeshStandardMaterial };
}
export interface CharacterOptions {
  shirt: number; pants: number; skin: number; hat: number; band: number; hair?: number; hairStyle?: number;
  apron?: boolean; hatStyle?: HatStyle; pack?: PackStyle;
  outfit?: NpcOutfit; tier?: number; build?: CharacterBuild;
}

/** Şapka şeklini out grubuna kurar (renkler hat/band malzemelerinden gelir). Gardırop için çalışırken değiştirilebilir. */
function fillHat(out: THREE.Group, style: HatStyle, hat: THREE.MeshStandardMaterial, band: THREE.MeshStandardMaterial) {
  if (style === 'cap') {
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
    const visor = mesh(sharedGeometry('human:hat:merch-visor', () => new THREE.CylinderGeometry(0.225, 0.225, 0.025, 10, 1, false, -Math.PI * 0.4, Math.PI * 0.8)), band, 0, 0.26, 0.05);
    visor.rotation.x = 0.18;
    const plume = mesh(sharedGeometry('human:hat:merch-plume', () => new THREE.ConeGeometry(0.035, 0.18, 5)), std(PALETTE.metal.gold, { metalness: 0.4, roughness: ROUGHNESS.metalBrushed }), 0.15, 0.38, -0.02);
    plume.rotation.z = -0.45;
    out.add(
      mesh(sharedGeometry('human:hat:merch-crown', () => new THREE.CylinderGeometry(0.165, 0.198, 0.16, 10)), hat, 0, 0.32, 0),
      visor,
      plume,
      mesh(sharedGeometry('human:hat:merch-band', () => new THREE.CylinderGeometry(0.20, 0.20, 0.042, 10, 1, true)), band, 0, 0.265, 0),
    );
  } else if (style === 'helmet') {
    const dome = mesh(sharedGeometry('human:hat:helmet-dome', () => new THREE.SphereGeometry(0.202, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)), hat, 0, 0.25, 0);
    dome.scale.y = 0.88;
    const lamp = mesh(sharedGeometry('human:hat:helmet-lamp', () => new THREE.CylinderGeometry(0.042, 0.050, 0.065, 8)), glowMat(PALETTE.glow.headlamp, PALETTE.glow.headlampEmissive), 0, 0.33, 0.19);
    lamp.rotation.x = Math.PI / 2;
    out.add(
      dome,
      mesh(sharedGeometry('human:hat:helmet-rim', () => new THREE.CylinderGeometry(0.23, 0.235, 0.032, 10)), band, 0, 0.255, 0.015),
      lamp,
    );
  } else if (style === 'cowboy') {
    const brim = mesh(sharedGeometry('human:hat:cow-brim', () => new THREE.CylinderGeometry(0.40, 0.40, 0.022, 12)), hat, 0, 0.27, 0);
    brim.rotation.z = 0.08;
    out.add(
      brim,
      mesh(sharedGeometry('human:hat:cow-crown', () => new THREE.CylinderGeometry(0.15, 0.19, 0.17, 10)), hat, 0, 0.36, 0),
      mesh(sharedGeometry('human:hat:cow-band', () => new THREE.CylinderGeometry(0.192, 0.192, 0.04, 10, 1, true)), band, 0, 0.30, 0),
    );
  } else if (style === 'pirate') {
    const dome = mesh(sharedGeometry('human:hat:pir-dome', () => new THREE.SphereGeometry(0.205, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)), hat, 0, 0.25, 0);
    dome.scale.y = 0.9;
    const wing = mesh(sharedGeometry('human:hat:pir-wing', () => new THREE.BoxGeometry(0.62, 0.05, 0.26)), hat, 0, 0.34, 0);
    wing.rotation.z = 0.0;
    out.add(
      dome, wing,
      box(0.07, 0.07, 0.02, 0xf2efe6, 0, 0.30, 0.2),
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
      mesh(sharedGeometry('human:hat:cone-band', () => new THREE.CylinderGeometry(0.2, 0.2, 0.05, 10, 1, true)), band, 0, 0.27, 0),
      mesh(sharedGeometry('human:hat:cone-star', () => new THREE.IcosahedronGeometry(0.035, 0)), band, 0, 0.76, 0),
    );
  } else if (style === 'bandana') {
    const dome = mesh(sharedGeometry('human:hat:band-dome', () => new THREE.SphereGeometry(0.196, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)), hat, 0, 0.23, 0);
    dome.scale.y = 0.8;
    out.add(
      dome,
      mesh(sharedGeometry('human:hat:band-knot', () => new THREE.IcosahedronGeometry(0.05, 0)), band, 0, 0.27, -0.2),
    );
    const tail = box(0.05, 0.12, 0.02, 0xb8322c, -0.04, 0.2, -0.24);
    tail.material = hat;
    out.add(tail);
  } else if (style === 'admiral') {
    const body = mesh(sharedGeometry('human:hat:adm-body', () => new THREE.CylinderGeometry(0.26, 0.26, 0.13, 12)), hat, 0, 0.33, 0);
    body.scale.set(1.5, 1, 0.78);
    const trim = mesh(sharedGeometry('human:hat:adm-trim', () => new THREE.CylinderGeometry(0.262, 0.262, 0.03, 12)), band, 0, 0.395, 0);
    trim.scale.set(1.5, 1, 0.78);
    out.add(body, trim, box(0.08, 0.08, 0.02, 0xffd75a, 0, 0.34, 0.2));
  } else {
    const brim = mesh(sharedGeometry('human:hat:brim-rim', () => new THREE.CylinderGeometry(0.34, 0.36, 0.028, 12)), hat, 0, 0.28, 0);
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
  const cap = mesh(sharedGeometry('human:hair:cap', () => new THREE.SphereGeometry(0.19, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52)), hair, 0, 0.17, -0.005);
  cap.scale.set(0.97, 1.08, 1.0);
  out.add(cap);
  if (style === 2) {
    out.add(
      mesh(sharedGeometry('human:hair:back', () => new THREE.BoxGeometry(0.3, 0.3, 0.07)), hair, 0, 0.07, -0.17),
      mesh(sharedGeometry('human:hair:side', () => new THREE.BoxGeometry(0.05, 0.2, 0.2)), hair, -0.175, 0.14, -0.07),
      mesh(sharedGeometry('human:hair:side', () => new THREE.BoxGeometry(0.05, 0.2, 0.2)), hair, 0.175, 0.14, -0.07),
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
    fillHat(ch.hatGroup, look.hatStyle, ch.hat, ch.band);
    shadows(ch.hatGroup, true, false);
  }
}

export function makeCharacter(c: CharacterOptions): Character {
  const group = new THREE.Group();
  const fabricOpts = { roughness: ROUGHNESS.fabric };
  const torsoW = c.build?.torsoW ?? 1;
  const torsoD = c.build?.torsoD ?? 1;
  const shoulderX = c.build?.shoulderX ?? 0.275 * torsoW;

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
      // Low-poly bot: bilek koncu, gövde, burun ve koyu taban
      cyl(0.062, 0.066, 0.10, PALETTE.wood.boot, 0, -0.34, 0, 7),
      box(0.115, 0.072, 0.22, PALETTE.wood.boot, 0, -0.402, 0.04),
      box(0.095, 0.045, 0.06, PALETTE.wood.boot, 0, -0.415, 0.145),
      box(0.124, 0.024, 0.235, PALETTE.wood.charred, 0, -0.448, 0.04),
    );
    upper.add(knee);
    group.add(upper);
    return { upper, knee };
  };

  const leftLeg = makeLeg(-0.115);
  const rightLeg = makeLeg(0.115);
  const legL = leftLeg.upper, legR = rightLeg.upper;
  const kneeL = leftLeg.knee, kneeR = rightLeg.knee;

  // Gövde (V-silüet low-poly; geometry ölçeklendiği için çocuk düğümler bozulmaz)
  const torsoGeo = sharedGeometry(`human:torso:v2:${torsoW}:${torsoD}`, () => {
    const g = new THREE.CylinderGeometry(0.225, 0.16, 0.50, 8);
    g.scale(1.08 * torsoW, 1, 0.66 * torsoD);
    return g;
  });
  const torso = mesh(torsoGeo, std(c.shirt, fabricOpts), 0, 1.11, 0);
  group.add(torso);

  const beltGeo = sharedGeometry(`human:belt:v2:${torsoW}:${torsoD}`, () => {
    const g = new THREE.CylinderGeometry(0.174, 0.174, 0.06, 8);
    g.scale(1.08 * torsoW, 1, 0.68 * torsoD);
    return g;
  });
  torso.add(
    mesh(beltGeo, std(PALETTE.wood.charred), 0, -0.22, 0),
    box(0.07, 0.065, 0.03, PALETTE.metal.goldWarm, 0, -0.22, 0.115 * torsoD, { metalness: 0.5, roughness: ROUGHNESS.metalBrushed }),
    cyl(0.095, 0.115, 0.04, c.shirt, 0, 0.24, 0, 8, fabricOpts),
    cyl(0.062, 0.075, 0.13, c.skin, 0, 0.31, 0, 7),
  );

  if (c.apron) {
    torso.add(
      box(0.31, 0.38, 0.035, PALETTE.wall.linen, 0, -0.14, 0.125),
      box(0.24, 0.22, 0.035, PALETTE.wall.linen, 0, 0.10, 0.125),
      box(0.045, 0.18, 0.025, PALETTE.wall.linen, -0.09, 0.21, 0.11),
      box(0.045, 0.18, 0.025, PALETTE.wall.linen, 0.09, 0.21, 0.11),
    );
  }
  if (c.pack === 'creel') {
    const creel = box(0.24, 0.28, 0.18, PALETTE.wood.oak, -0.18, -0.14, -0.18, { map: getTexture('pier', 1, 1) });
    creel.rotation.y = 0.3;
    torso.add(creel, box(0.045, 0.34, 0.26, PALETTE.wood.charred, -0.15, 0.06, -0.02));
  } else if (c.pack === 'yoke') {
    for (const s of [-1, 1]) torso.add(box(0.07, 0.36, 0.26, PALETTE.wood.walnut, s * 0.16, 0.10, 0));
    torso.add(box(0.38, 0.07, 0.12, PALETTE.wood.walnut, 0, 0.24, -0.14));
  } else if (c.pack === 'pouch') {
    const sash = box(0.08, 0.46, 0.28, c.band, 0.08, 0.02, 0.01);
    sash.rotation.z = 0.48;
    torso.add(sash, box(0.11, 0.13, 0.09, PALETTE.metal.goldWarm, 0.22, -0.24, 0.05, { metalness: 0.5, roughness: ROUGHNESS.metalBrushed }));
  } else if (c.pack === 'belt') {
    const roll = cyl(0.075, 0.075, 0.32, PALETTE.wood.log, 0, 0.24, -0.18, 7);
    roll.rotation.z = Math.PI / 2;
    torso.add(box(0.28, 0.36, 0.16, PALETTE.wood.dark, 0, 0.02, -0.18), roll);
  }

  // Eklemli kollar ve low-poly eller (hand/handL bağlantı noktaları avuç merkezinde)
  const makeArm = (side: -1 | 1) => {
    const upper = new THREE.Group();
    upper.position.set(side * shoulderX, 1.32, 0);
    upper.add(
      mesh(sharedGeometry('human:shoulder:v2', () => new THREE.IcosahedronGeometry(0.064, 0)), std(c.shirt, fabricOpts)),
      cyl(0.060, 0.050, 0.23, c.shirt, 0, -0.115, 0, 7, fabricOpts),
    );

    const elbow = new THREE.Group();
    elbow.position.y = -0.24;
    elbow.add(
      mesh(sharedGeometry('human:elbow:v2', () => new THREE.IcosahedronGeometry(0.050, 0)), std(c.shirt, fabricOpts)),
      cyl(0.048, 0.044, 0.13, c.shirt, 0, -0.065, 0, 7, fabricOpts),
      cyl(0.048, 0.048, 0.025, c.shirt, 0, -0.135, 0, 7, fabricOpts),
      cyl(0.038, 0.034, 0.09, c.skin, 0, -0.185, 0, 7),
      // El: avuç içi, parmak bloğu ve içe dönük başparmak
      box(0.062, 0.078, 0.048, c.skin, 0, -0.255, 0),
      box(0.058, 0.042, 0.042, c.skin, 0, -0.305, 0.008),
      box(0.024, 0.038, 0.026, c.skin, -side * 0.036, -0.255, 0.022),
    );

    const handAttach = new THREE.Object3D();
    handAttach.position.set(0, -0.265, 0);
    elbow.add(handAttach);

    upper.add(elbow);
    group.add(upper);
    return { upper, elbow, handAttach };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  const armL = leftArm.upper, armR = rightArm.upper;
  const elbowL = leftArm.elbow, elbowR = rightArm.elbow;
  const handL = leftArm.handAttach, hand = rightArm.handAttach;

  // Baş (oransal küçültülmüş fasetli low-poly kafa ve yüz detayları)
  const head = new THREE.Group();
  head.position.set(0, 1.48, 0);
  group.add(head);

  const skullGeo = sharedGeometry('human:skull:v2', () => {
    const g = new THREE.SphereGeometry(0.185, 8, 6);
    g.scale(0.94, 1.05, 0.98);
    return g;
  });
  head.add(
    mesh(skullGeo, std(c.skin), 0, 0.16, 0),
    box(0.032, 0.046, 0.038, c.skin, 0, 0.155, 0.185),
    box(0.064, 0.014, 0.016, PALETTE.neutral.smile, 0, 0.095, 0.168),
  );
  for (const s of [-1, 1]) {
    head.add(
      box(0.032, 0.064, 0.042, c.skin, s * 0.175, 0.16, -0.01),
      box(0.030, 0.034, 0.020, PALETTE.neutral.eyeDark, s * 0.068, 0.185, 0.165),
      box(0.011, 0.012, 0.010, PALETTE.neutral.white, s * 0.062, 0.195, 0.174),
      box(0.046, 0.013, 0.016, PALETTE.wood.charred, s * 0.068, 0.225, 0.165),
      box(0.038, 0.022, 0.012, PALETTE.neutral.blush, s * 0.115, 0.135, 0.145, { transparent: true, opacity: 0.45 }),
    );
  }

  // Şapka: değiştirilebilir grup (şekil: fillHat)
  const hat = std(c.hat, fabricOpts);
  const band = std(c.band, { roughness: ROUGHNESS.painted });
  const hatGroup = new THREE.Group();
  head.add(hatGroup);
  fillHat(hatGroup, c.hatStyle ?? 'brim', hat, band);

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

  applyNpcOutfit({ group, torso, head, armL, armR, legL, legR, handL }, c);
  shadows(group, true, false);
  mergeChildren(group, new Set([hatGroup, hairGroup]), new Set([own.shirt, own.pants, own.skin, hairMat, hat, band]));
  return { group, legL, legR, armL, armR, kneeL, kneeR, elbowL, elbowR, hand, handL, head, torso, hat, band, hatGroup, hairGroup, hatStyle: c.hatStyle ?? 'brim', hairStyle: c.hairStyle ?? 0, mats: { ...own, hair: hairMat } };
}
