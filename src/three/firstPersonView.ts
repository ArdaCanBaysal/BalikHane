import * as THREE from 'three';
import type { RodId } from '../data/balance';
import { makeRod } from './models';

type Phase = 'idle' | 'aim' | 'casting' | 'waiting' | 'bite' | 'reeling' | 'caught' | 'escaped';

interface FirstPersonViewFrame {
  fishing: boolean;
  firstPerson: boolean;
  phase: Phase;
  rodLevel: number;
  rodId: RodId;
  aimValue: number;
  time: number;
  biteKick: number;
  tension: number;
  rodTurn: number;
  castRod: number;
}

export class FirstPersonView {
  private rod = makeRod();

  constructor(camera: THREE.Camera) {
    this.rod.rod.position.set(0.38, -0.5, -0.5);
    this.rod.rod.rotation.set(-0.95, 0, -0.12);
    this.rod.rod.visible = false;
    camera.add(this.rod.rod);
  }

  get tip() {
    return this.rod.tip;
  }

  update(frame: FirstPersonViewFrame) {
    const rodTier = Math.min(4, Math.floor((frame.rodLevel - 1) / 10));
    this.rod.setTier(frame.rodLevel, frame.rodId);
    this.rod.rod.visible = frame.fishing && frame.firstPerson;
    this.rod.bend.rotation.z = -frame.tension * (0.24 - rodTier * 0.025);
    this.rod.rod.rotation.x = -0.95 + (frame.phase === 'reeling'
      ? 0.25 + Math.sin(frame.time * 24) * 0.03 + frame.tension * 0.1
      : frame.phase === 'aim' ? -frame.aimValue * 0.5
        : frame.phase === 'casting' ? frame.castRod : 0) + frame.biteKick * 0.18;
    this.rod.rod.rotation.z = -0.12 + (frame.phase === 'reeling' ? frame.rodTurn : 0);
  }
}
