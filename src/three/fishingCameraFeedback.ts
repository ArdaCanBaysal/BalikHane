import * as THREE from 'three';
import type { Bite } from './fishing';
import { fishFeelScale } from './fishFeel';

export class FishingCameraFeedback {
  private biteKick = 0;
  private biteShake = 0;

  get kick() {
    return this.biteKick;
  }

  triggerBite(bite: Bite) {
    this.biteKick = 1;
    this.biteShake = 0.22 * fishFeelScale(bite.level, bite.z, bite.boss);
  }

  updatePlayer(dt: number) {
    this.biteKick = Math.max(0, this.biteKick - dt * 5.5);
  }

  updateCamera(camera: THREE.PerspectiveCamera, time: number, dt: number) {
    if (this.biteShake <= 0) return;
    const strength = this.biteShake / 0.22;
    camera.position.x += Math.sin(time * 74) * 0.045 * strength;
    camera.position.y += Math.cos(time * 91) * 0.035 * strength;
    this.biteShake = Math.max(0, this.biteShake - dt);
  }
}
