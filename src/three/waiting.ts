import * as THREE from 'three';
import { FISHING, type BaitDef } from '../data/balance';
import { getG } from '../game/store';
import { audio } from '../audio';
import { rollBite, type Bite } from './fishing';
import { waterH } from './layout';

interface WaitingContext {
  dt: number;
  timer: number;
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
  burst: (kind: number, at: THREE.Vector3, n: number, spread: number, up: number) => void;
}

export function updateWaiting(ctx: WaitingContext): { timer: number; bite: Bite | null; cancel: boolean } {
  const b = ctx.bobber.position;
  b.copy(ctx.castTo);
  b.y = waterH(b.x, b.z, ctx.t, ctx.storm) + Math.sin(ctx.t * 2.4) * 0.03;
  const timer = ctx.timer - ctx.dt;
  if (timer <= 0) {
    const bite = rollBite(getG(), ctx.region, ctx.day, ctx.storm, ctx.castBait);
    const big = bite.boss || bite.off >= 2 || bite.z >= 2;
    ctx.bobTop.color.setHex(big ? 0xff1a1a : 0xe94f37);
    ctx.bobTop.emissiveIntensity = big ? 2.5 : 0;
    ctx.burst(0, ctx.bobber.position, big ? 16 : 9, big ? 3.2 : 2.2, big ? 4 : 2.8);
    audio.play(big ? 'bigbite' : 'bite');
    return { timer: FISHING.biteWindow * ctx.castBait.biteWindowMult, bite, cancel: false };
  }
  return { timer, bite: null, cancel: ctx.moving && !ctx.boatMode };
}
