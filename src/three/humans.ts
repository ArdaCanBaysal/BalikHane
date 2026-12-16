import * as THREE from 'three';
import { PALETTE, ROUGHNESS, glowMat, std } from './palette';
import { ball, box, cyl, mesh, shadows, sharedGeometry } from './primitives';
import { getTexture } from './textures';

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
