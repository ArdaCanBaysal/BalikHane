import * as THREE from 'three';
import type { Bite } from './fishing';
import { fishFeelScale } from './fishFeel';

export class FishingCameraFeedback {
  private biteKick = 0;
  private biteShake = 0;
  private biteFov = 0;
  private lookBlend = 0;
  private forward = new THREE.Vector3();
  private targetDirection = new THREE.Vector3();
  private lookTarget = new THREE.Vector3();

  get kick() {
    return this.biteKick;
  }

  get fovNarrowing() {
    return this.biteFov * 6;
  }

  triggerBite(bite: Bite) {
    this.biteKick = 1;
    this.biteFov = 1;
    this.biteShake = 0.22 * fishFeelScale(bite.level, bite.z, bite.boss);
  }

  updatePlayer(dt: number) {
    this.biteKick = Math.max(0, this.biteKick - dt * 5.5);
    this.biteFov = Math.max(0, this.biteFov - dt * 3.4);
  }

  updateCamera(
    camera: THREE.PerspectiveCamera,
    time: number,
    dt: number,
    phase: string,
    firstPersonBlend: number,
    bobber: THREE.Vector3,
  ) {
    const targetBlend = phase === 'casting' ? 0.14 : phase === 'reeling' ? 0.12 : 0;
    this.lookBlend += (targetBlend - this.lookBlend) * (1 - Math.exp(-5 * dt));
    const lookStrength = this.lookBlend * firstPersonBlend;
    if (lookStrength > 0.001) {
      camera.getWorldDirection(this.forward);
      this.targetDirection.subVectors(bobber, camera.position).normalize();
      this.forward.lerp(this.targetDirection, lookStrength);
      this.lookTarget.copy(camera.position).add(this.forward);
      camera.lookAt(this.lookTarget);
    }

    if (this.biteShake > 0) {
      const strength = this.biteShake / 0.22;
      camera.position.x += Math.sin(time * 74) * 0.045 * strength;
      camera.position.y += Math.cos(time * 91) * 0.035 * strength;
      this.biteShake = Math.max(0, this.biteShake - dt);
    }
  }

  reset() {
    this.biteKick = 0;
    this.biteFov = 0;
    this.biteShake = 0;
  }
}
