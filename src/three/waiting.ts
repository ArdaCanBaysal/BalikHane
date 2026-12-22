import * as THREE from 'three';
import { FISHING, type BaitDef } from '../data/balance';
import { getG } from '../game/store';
import { audio } from '../audio';
import { rollBite, type Bite } from './fishing';
import { waterH } from './layout';

interface WaitingContext {
  dt: number;
  timer: number;
  elapsed: number;
  teaseAt: number[];
  teaseIndex: number;
  twitch: number;
  t: number;
  storm: number;
  region: number;
  day: number;
  castBait: BaitDef;
  castTo: THREE.Vector3;
  bobber: THREE.Group;
  bobTop: THREE.MeshStandardMaterial;
  moving: boolean;
  boatMode: boolean;
  /** olta balık sürüsünün üstüne düştü */
  school: boolean;
  icGol: boolean;
  burst: (kind: number, at: THREE.Vector3, n: number, spread: number, up: number) => void;
}

export function scheduleWaitingTeases(duration: number): number[] {
  const count = 1 + Math.floor(Math.random() * 3);
  const start = duration * 0.2, end = duration * 0.78;
  return Array.from({ length: count }, (_, i) => {
    const spread = Math.min(0.25, duration * 0.06);
    return start + (end - start) * (i + 1) / (count + 1) + (Math.random() * 2 - 1) * spread;
  }).sort((a, b) => a - b);
}

export function makeWaitingShadow(color: number): THREE.Mesh {
  const fish = new THREE.Shape();
  fish.moveTo(-0.9, 0);
  fish.quadraticCurveTo(-0.45, 0.38, 0.28, 0.2);
  fish.lineTo(0.55, 0.5);
  fish.lineTo(0.49, 0.1);
  fish.lineTo(0.9, 0);
  fish.lineTo(0.49, -0.1);
  fish.lineTo(0.55, -0.5);
  fish.lineTo(0.28, -0.2);
  fish.quadraticCurveTo(-0.45, -0.38, -0.9, 0);
  const shadow = new THREE.Mesh(
    new THREE.ShapeGeometry(fish).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.48, depthWrite: false }),
  );
  shadow.renderOrder = 1;
  shadow.visible = false;
  return shadow;
}

export function updateWaiting(ctx: WaitingContext): { timer: number; bite: Bite | null; cancel: boolean; teaseCount: number; teaseIndex: number } {
  const b = ctx.bobber.position;
  b.copy(ctx.castTo);
  const twitchStrength = ctx.twitch > 0 ? ctx.twitch / 0.3 : 0;
  const twitchWave = Math.sin((0.3 - ctx.twitch) * 32);
  const twitch = twitchWave * twitchStrength * 0.17;
  b.y = waterH(b.x, b.z, ctx.t, ctx.storm) + Math.sin(ctx.t * 2.4) * 0.03 + twitch;
  ctx.bobber.rotation.set(twitchWave * twitchStrength * 0.12, 0, twitchWave * twitchStrength * 0.18);
  const timer = ctx.timer - ctx.dt;
  let teaseIndex = ctx.teaseIndex;
  while (teaseIndex < ctx.teaseAt.length && ctx.teaseAt[teaseIndex] <= ctx.elapsed + ctx.dt) teaseIndex++;
  const teaseCount = teaseIndex - ctx.teaseIndex;
  if (timer <= 0) {
    const bite = rollBite(getG(), ctx.region, ctx.day, ctx.storm, ctx.castBait, ctx.school, ctx.icGol);
    const big = bite.boss || bite.off >= 2 || bite.z >= 2;
    ctx.bobTop.color.setHex(big ? 0xff1a1a : 0xe94f37);
    ctx.bobTop.emissiveIntensity = big ? 2.5 : 0;
    ctx.burst(0, ctx.bobber.position, big ? 22 : 16, big ? 4.2 : 3.4, big ? 5.2 : 4.4);
    audio.play('strike', big ? 0.85 : 1);
    return { timer: FISHING.biteWindow * ctx.castBait.biteWindowMult, bite, cancel: false, teaseCount, teaseIndex };
  }
  return { timer, bite: null, cancel: ctx.moving && !ctx.boatMode, teaseCount, teaseIndex };
}
