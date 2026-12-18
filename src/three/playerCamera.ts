import * as THREE from 'three';
import { audio } from '../audio';
import { getUi } from '../game/ui';
import { BENCHES, PIER_Y, groundH, isLand, pierAt, WATER_Y } from './layout';
import { cameraEase, smoothCameraValue, smoothCameraVector } from './playerFeedback';

export const WALK = 4.4, RUN = 7.4;

export interface PlayerCameraContext {
  camera: THREE.PerspectiveCamera;
  scenery: { obstacles: { x: number; z: number; r: number }[] };
  village: { obstacles: { x: number; z: number; r: number }[] };
  player: { group: THREE.Group };
  pos: THREE.Vector3;
  vel: THREE.Vector2;
  camPos: THREE.Vector3;
  cameraOffset: THREE.Vector3;
  keys: Set<string>;
  yaw: number;
  pitch: number;
  facing: number;
  walkT: number;
  sprintBlend: number;
  smoothYaw: number;
  smoothPitch: number;
  dist: number;
  targetDist: number;
  camDist: number;
  viewBlend: number;
  camBlend: number;
  boatMode: boolean;
  cleaning: { benchIndex: number };
  gatherTarget: THREE.Vector3 | null;
}

const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;

function cameraClipDist(world: PlayerCameraContext, target: THREE.Vector3, eye: THREE.Vector3): number {
  const dx = eye.x - target.x, dz = eye.z - target.z;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return 1;
  const totalLen = Math.hypot(dx, eye.y - target.y, dz);
  const minT = Math.min(1, 0.65 / Math.max(0.001, totalLen));
  let bestT = 1;
  const checkObstacles = (obstacles: PlayerCameraContext['scenery']['obstacles']) => {
    for (const o of obstacles) {
      const r = o.r + 0.32;
      const maxH = o.r >= 2.2 ? 9.5 : 5.5;
      const ox = target.x - o.x, oz = target.z - o.z;
      const c = ox * ox + oz * oz - r * r;
      const b = ox * dx + oz * dz;
      if (c > 0 && b < 0) {
        const disc = b * b - lenSq * c;
        if (disc >= 0) {
          const tHit = (-b - Math.sqrt(disc)) / lenSq;
          if (tHit >= 0 && tHit < bestT) {
            const yHit = lerp(target.y, eye.y, tHit);
            if (yHit < maxH) bestT = Math.max(minT, tHit);
          }
        }
      } else if (c <= 0 && Math.hypot(eye.x - o.x, eye.z - o.z) < r && eye.y < maxH) {
        bestT = Math.min(bestT, minT);
      }
    }
  };
  checkObstacles(world.scenery.obstacles);
  checkObstacles(world.village.obstacles);
  return bestT;
}

export class PlayerCamera {
  private cameraForward = new THREE.Vector3();
  private fpForward = new THREE.Vector3();
  private fpEye = new THREE.Vector3();
  private fpLook = new THREE.Vector3();
  private cameraTarget = new THREE.Vector3();
  private desiredEye = new THREE.Vector3();
  private tpEye = new THREE.Vector3();
  private cameraEye = new THREE.Vector3();
  private cameraLook = new THREE.Vector3();
  private scratchA = new THREE.Vector3();
  private scratchB = new THREE.Vector3();

  updateMovement(
    world: PlayerCameraContext,
    dt: number,
    inp: THREE.Vector2,
    ui: ReturnType<typeof getUi>,
    idle: boolean,
  ): { canMove: boolean; maxSp: number; speed: number } {
    const canMove = ui.mode === 'walk' && !ui.panel && idle;
    const maxSp = world.keys.has('ShiftLeft') || world.keys.has('ShiftRight') ? RUN : WALK;
    let targetVx = 0, targetVz = 0;
    const startVx = world.vel.x, startVz = world.vel.y;
    if (canMove && inp.lengthSq() > 0) {
      inp.normalize();
      const fx = Math.sin(world.yaw), fz = Math.cos(world.yaw);
      targetVx = (fx * inp.y - fz * inp.x) * maxSp;
      targetVz = (fz * inp.y + fx * inp.x) * maxSp;
    }
    const dx = targetVx - world.vel.x, dz = targetVz - world.vel.y;
    const delta = Math.hypot(dx, dz);
    let accelTime = 0;
    if (delta > 0) {
      const targetSpeed = Math.hypot(targetVx, targetVz), speed = world.vel.length();
      const dot = targetSpeed > 0 && speed > 0
        ? (targetVx * world.vel.x + targetVz * world.vel.y) / (targetSpeed * speed)
        : 1;
      const accel = targetSpeed === 0 ? 34 : dot < 0.2 ? 48 : 28;
      accelTime = Math.min(dt, delta / accel);
      const step = accel * accelTime / delta;
      world.vel.x += dx * step;
      world.vel.y += dz * step;
    }
    const stationaryMode = !canMove && (ui.mode === 'boat' || ui.mode === 'cleaning' || ui.mode === 'gather');
    if (stationaryMode) world.vel.set(0, 0);

    const speed = world.vel.length();
    const moving = speed > 0.2;
    if (!stationaryMode && (speed > 0 || accelTime > 0)) {
      const coastTime = dt - accelTime;
      const dx = (startVx + world.vel.x) * 0.5 * accelTime + world.vel.x * coastTime;
      const dz = (startVz + world.vel.y) * 0.5 * accelTime + world.vel.y * coastTime;
      let nx = world.pos.x + dx, nz = world.pos.z + dz;
      for (const o of world.scenery.obstacles) {
        const d = Math.hypot(nx - o.x, nz - o.z), min = o.r + 0.35;
        if (d < min && d > 0.0001) { nx = o.x + ((nx - o.x) / d) * min; nz = o.z + ((nz - o.z) / d) * min; }
      }
      for (const o of world.village.obstacles) {
        const d = Math.hypot(nx - o.x, nz - o.z), min = o.r + 0.35;
        if (d < min && d > 0.0001) { nx = o.x + ((nx - o.x) / d) * min; nz = o.z + ((nz - o.z) / d) * min; }
      }
      const prevX = world.pos.x, prevZ = world.pos.z;
      const ox = world.pos.x, oz = world.pos.z;
      if (this.walkable(nx, nz, ox, oz)) { world.pos.x = nx; world.pos.z = nz; }
      else if (this.walkable(nx, oz, ox, oz)) { world.pos.x = nx; world.vel.y = 0; }
      else if (this.walkable(ox, nz, ox, oz)) { world.pos.z = nz; world.vel.x = 0; }
      else { world.vel.set(0, 0); }
      const moved = Math.hypot(world.pos.x - prevX, world.pos.z - prevZ);
      if (canMove && inp.lengthSq() > 0) world.facing = Math.atan2(targetVx, targetVz);
      if (moving && moved > 0.0001) {
        const before = Math.floor(world.walkT / Math.PI);
        world.walkT += moved * lerp(2.8, 2.2, world.sprintBlend);
        if (Math.floor(world.walkT / Math.PI) !== before) audio.play(pierAt(world.pos.x, world.pos.z) ? 'wood' : 'step');
      }
    }
    if (ui.mode !== 'boat' && !world.boatMode) {
      world.pos.y = lerp(world.pos.y, pierAt(world.pos.x, world.pos.z, 0.2) ? PIER_Y : Math.max(groundH(world.pos.x, world.pos.z), -0.1), 1 - Math.exp(-16 * dt));
    }
    return { canMove, maxSp, speed };
  }

  update(world: PlayerCameraContext, dt: number, fovNarrowing = 0): void {
    const ui = getUi();
    if (ui.mode === 'gather' && world.gatherTarget) {
      const target = this.cameraTarget.copy(world.gatherTarget);
      const side = this.scratchA.set(world.pos.x - target.x, 0, world.pos.z - target.z);
      if (side.lengthSq() < 0.01) side.set(0, 0, 1);
      side.normalize();
      const eye = this.desiredEye.copy(target).addScaledVector(side, -5.2);
      eye.y += 2.8;
      world.camera.position.copy(eye);
      world.camera.lookAt(target);
      return;
    }
    const angK = cameraEase(dt, 24);
    const dy = Math.atan2(Math.sin(world.yaw - world.smoothYaw), Math.cos(world.yaw - world.smoothYaw));
    world.smoothYaw += dy * angK;
    world.smoothPitch = smoothCameraValue(world.smoothPitch, world.pitch, dt, 24);
    world.dist = smoothCameraValue(world.dist, world.targetDist, dt, 12);

    const cp = Math.cos(world.smoothPitch);
    const fwd = this.cameraForward.set(Math.sin(world.smoothYaw) * cp, Math.sin(world.smoothPitch), Math.cos(world.smoothYaw) * cp);
    const fpCp = Math.cos(world.pitch);
    const fpFwd = this.fpForward.set(Math.sin(world.yaw) * fpCp, Math.sin(world.pitch), Math.cos(world.yaw) * fpCp);
    smoothCameraVector(world.camPos, world.pos, dt, 7.6);

    const boat = ui.mode === 'boat' || world.boatMode;
    const fpEye = this.fpEye.copy(world.player.group.position).add(world.cameraOffset.set(0, boat ? 2.1 : 1.7, 0));
    fpEye.y += Math.sin(world.walkT * 1.4) * 0.028 * clamp(world.vel.length() / RUN, 0, 1);
    const fpLook = this.fpLook.copy(fpEye).add(fpFwd);

    const target = this.cameraTarget.copy(world.camPos).add(world.cameraOffset.set(0, boat ? 2.4 : 1.7, 0));
    const desiredEye = this.desiredEye.copy(target).addScaledVector(fwd, -world.dist);
    const clippedDist = world.dist * cameraClipDist(world, target, desiredEye);
    if (clippedDist < world.camDist) world.camDist = clippedDist;
    else world.camDist = smoothCameraValue(world.camDist, clippedDist, dt, 7);

    const tpEye = this.tpEye.copy(target).addScaledVector(fwd, -world.camDist);
    const tpFloor = pierAt(tpEye.x, tpEye.z, 0.2) ? PIER_Y : Math.max(groundH(tpEye.x, tpEye.z), WATER_Y);
    tpEye.y = Math.max(tpEye.y, tpFloor + 0.5);
    const tpLook = target;

    world.viewBlend = clamp(world.viewBlend + (ui.view === 'fp' ? dt : -dt) * 3.5, 0, 1);
    const vk = world.viewBlend * world.viewBlend * (3 - 2 * world.viewBlend);
    const eye = this.cameraEye.copy(tpEye).lerp(fpEye, vk);
    const look = this.cameraLook.copy(tpLook).lerp(fpLook, vk);
    if (vk > 0 && vk < 1) {
      const eyeFloor = pierAt(eye.x, eye.z, 0.2) ? PIER_Y : Math.max(groundH(eye.x, eye.z), WATER_Y);
      eye.y = Math.max(eye.y, eyeFloor + 0.5);
    }

    world.camBlend = clamp(world.camBlend + (ui.mode === 'cleaning' ? dt : -dt) * 2.5, 0, 1);
    if (world.camBlend > 0 && world.cleaning.benchIndex >= 0) {
      const b = BENCHES[world.cleaning.benchIndex], k = world.camBlend * world.camBlend * (3 - 2 * world.camBlend);
      eye.lerp(this.scratchA.set(b.x, 2.55, b.z + 1.5), k);
      look.lerp(this.scratchB.set(b.x, 1.06, b.z), k);
    }
    let projectionChanged = false;
    const fovEffect = fovNarrowing * vk;
    const targetFov = 60 + 4 * world.sprintBlend * vk - fovEffect;
    const fov = smoothCameraValue(world.camera.fov, targetFov, dt, fovEffect > 0 ? 12 : 8);
    if (Math.abs(world.camera.fov - fov) > 0.001) {
      world.camera.fov = fov;
      projectionChanged = true;
    }
    const near = world.viewBlend > 0 ? 0.05 : 0.1;
    if (world.camera.near !== near) {
      world.camera.near = near;
      projectionChanged = true;
    }
    if (projectionChanged) world.camera.updateProjectionMatrix();
    world.camera.position.copy(eye);
    world.camera.lookAt(look);
  }

  /** Kara ya da iskele; dik yamaç/falez/istinat duvarı (eğim > ~40°) aşılmaz, rampa ve merdiven geçilir. */
  private walkable(x: number, z: number, fx = x, fz = z): boolean {
    if (pierAt(x, z)) return true;
    return isLand(x, z) && !(Math.hypot(x - fx, z - fz) > 1e-4 && Math.abs(groundH(x, z) - groundH(fx, fz)) / Math.hypot(x - fx, z - fz) > 0.85 && !pierAt(fx, fz, 1.5));
  }
}
