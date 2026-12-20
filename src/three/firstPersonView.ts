import * as THREE from 'three';
import type { RodId } from '../data/balance';
import { makeRod } from './models';
import { applyRodWardrobe } from './wardrobeModels';

type Phase = 'idle' | 'aim' | 'casting' | 'waiting' | 'bite' | 'reeling' | 'caught' | 'escaped';

interface FirstPersonViewFrame {
  fishing: boolean;
  firstPerson: boolean;
  phase: Phase;
  rodLevel: number;
  rodId: RodId;
  rodSkin: string;
  wardrobeRod?: string;
  aimValue: number;
  time: number;
  walkT: number;
  moveBlend: number;
  biteKick: number;
  tension: number;
  rodTurn: number;
  castRod: number;
}

function makeHandArm(sleeveColor: number, skinColor: number): THREE.Group {
  const arm = new THREE.Group();
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.105, 0.42, 8),
    new THREE.MeshStandardMaterial({ color: sleeveColor, roughness: 0.9 }),
  );
  sleeve.position.set(0, -0.2, 0);
  arm.add(sleeve);
  const skin = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.85 });
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), skin);
  palm.scale.set(1, 0.72, 0.62);
  palm.position.set(0, 0.015, -0.035);
  arm.add(palm);
  const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 7, 5), skin);
  thumb.position.set(0.065, -0.005, -0.025);
  arm.add(thumb);
  return arm;
}

function makeCatchBucket(): THREE.Group {
  const bucket = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x8b5936, roughness: 0.85, side: THREE.DoubleSide });
  const rim = new THREE.MeshStandardMaterial({ color: 0xc18a58, roughness: 0.7 });
  const walls = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.34, 10, 1, true), wood);
  walls.position.y = -0.02;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 10), wood);
  base.position.y = -0.19;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.025, 6, 12), rim);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.15;
  bucket.add(walls, base, lip);
  bucket.position.set(0.42, -0.78, -1.05);
  return bucket;
}

export class FirstPersonView {
  private rod = makeRod(-1);
  private skinId = '';
  private leftHand = makeHandArm(0x2f7fb0, 0xf4c9a0);
  private rightHand = makeHandArm(0x2f7fb0, 0xf4c9a0);
  private catchBucket = makeCatchBucket();

  constructor(camera: THREE.Camera) {
    this.rod.rod.position.set(0.38, -0.5, -0.5);
    this.rod.rod.rotation.set(-0.95, 0, -0.12);
    this.rod.rod.visible = false;
    camera.add(this.rod.rod);
    this.leftHand.position.set(0.25, -0.62, -0.47);
    this.rightHand.position.set(0.43, -0.43, -0.52);
    this.leftHand.rotation.z = -0.25;
    this.rightHand.rotation.z = 0.3;
    this.leftHand.visible = false;
    this.rightHand.visible = false;
    this.catchBucket.visible = false;
    camera.add(this.leftHand, this.rightHand, this.catchBucket);
  }

  get tip() {
    return this.rod.tip;
  }

  update(frame: FirstPersonViewFrame) {
    const rodTier = Math.min(4, Math.floor((frame.rodLevel - 1) / 10));
    if (frame.rodSkin !== this.skinId) { this.skinId = frame.rodSkin; this.rod.setSkin(frame.rodSkin); }
    this.rod.setTier(frame.rodLevel, frame.rodId);
    if (frame.wardrobeRod) {
      const def = applyRodWardrobe(this.rod.rod, this.rod.stick, frame.wardrobeRod);
      if (frame.rodSkin !== 'klasik') this.rod.setSkin(frame.rodSkin);
      void def;
    }
    this.rod.rod.visible = frame.fishing && frame.firstPerson;
    const visible = frame.firstPerson && (frame.fishing || frame.phase === 'caught');
    this.leftHand.visible = visible;
    this.rightHand.visible = visible;
    this.catchBucket.visible = visible && frame.phase === 'caught';
    const breath = Math.sin(frame.time * 1.6);
    const step = Math.sin(frame.walkT) * frame.moveBlend;
    const cast = frame.phase === 'casting' ? frame.castRod : 0;
    this.leftHand.position.y = -0.62 + breath * 0.008 + step * 0.012 - cast * 0.08;
    this.rightHand.position.y = -0.43 + breath * 0.01 + step * 0.016 - cast * 0.1;
    this.leftHand.rotation.x = breath * 0.018 + step * 0.035 + cast * 0.2;
    this.rightHand.rotation.x = breath * 0.02 + step * 0.045 + cast * 0.24;
    this.rod.bend.rotation.z = -frame.tension * (0.24 - rodTier * 0.025);
    this.rod.rod.position.y = -0.5 + breath * 0.008 + step * 0.012;
    this.rod.rod.rotation.x = -0.95 + (frame.phase === 'reeling'
      ? 0.25 + Math.sin(frame.time * 24) * 0.03 + frame.tension * 0.1
      : frame.phase === 'aim' ? -frame.aimValue * 0.5
      : frame.phase === 'casting' ? frame.castRod
        : frame.phase === 'escaped' ? Math.min(1, -frame.tension) * 0.18 : breath * 0.012)
      + frame.biteKick * 0.18;
    this.rod.rod.rotation.z = -0.12 + (frame.phase === 'reeling' ? frame.rodTurn : 0)
      + step * 0.035 + Math.sin(frame.time * 0.8) * 0.012;
  }
}
