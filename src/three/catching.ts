import * as THREE from 'three';
import { sizeLabel } from '../game/actions';
import { fmt, rawValue } from '../game/logic';
import { mk } from '../game/state';
import { A } from '../game/store';
import { toast } from '../game/ui';
import { audio } from '../audio';
import { catchFeedback, catchMilestoneFeedback } from './playerFeedback';
import { makeFish, sizeScale } from './fishMesh';
import type { Bite } from './fishing';
import type { BaitDef } from '../data/balance';
import { waterH } from './layout';

interface CatchContext {
  bite: Bite;
  castBait: BaitDef;
  clean: boolean;
  boatMode: boolean;
  bobber: THREE.Group;
  line: THREE.Line;
  scene: THREE.Scene;
  t: number;
  storm: number;
  catchOrigin: THREE.Vector3;
  burst: (kind: number, at: THREE.Vector3, n: number, spread: number, up: number) => void;
  float: (text: string, color: string, scale?: number) => void;
}

export function landFish(ctx: CatchContext): {
  phase: 'caught' | 'escaped';
  timer: number;
  trophy: THREE.Group | null;
  origin: THREE.Vector3;
} {
  const b = ctx.bite;
  const caught = A.catchFish({ level: b.level, z: b.z, clean: ctx.clean, off: b.off, toHold: ctx.boatMode });
  if (!caught) {
    toast(ctx.boatMode ? 'Ambar dolu, balık geri atıldı.' : 'Kova dolu, balık geri atıldı.');
    return { phase: 'escaped', timer: 0.6, trophy: null, origin: ctx.catchOrigin };
  }
  const rare = b.z >= 2, boss = b.boss, showpiece = rare || boss || caught.sizeRecord;
  const val = rawValue(mk(b.level, b.z, 'r', ctx.clean ? 1 : 0));
  const caughtTitle = `${b.def.name} · ${sizeLabel(b.level, b.z)} (sv ${b.level})${b.baitTargeted ? ` · ${ctx.castBait.name} çekti` : ''}`;
  toast(`${caughtTitle}${ctx.clean ? ' · temiz av +%20' : ''}`);
  catchFeedback({ title: caughtTitle, value: val, boss, rare, clean: ctx.clean });
  catchMilestoneFeedback({ species: b.def.name, firstSpecies: caught.firstSpecies, sizeRecord: caught.sizeRecord, size: sizeLabel(b.level, b.z) });
  if (caught.sizeRecord) toast(`🏆 Yeni kişisel boy rekoru: ${b.def.name} · ${sizeLabel(b.level, b.z)}!`);
  if (caught.firstSpecies) audio.play('firstcatch');
  if (caught.sizeRecord) audio.play('recordcatch');
  audio.play(boss ? 'bosscatch' : rare ? 'goldcatch' : 'catch');
  const trophy = makeFish(b.level, b.z);
  if (showpiece) {
    const light = new THREE.PointLight(boss || rare ? 0xffc94a : 0x8feaff, boss ? 7 : rare ? 5 : 4, 9, 2);
    light.position.y = 0.25;
    trophy.add(light);
    trophy.userData.catchLight = light;
  }
  const origin = ctx.catchOrigin.copy(ctx.bobber.position);
  origin.y = waterH(ctx.bobber.position.x, ctx.bobber.position.z, ctx.t, ctx.storm) - 0.35;
  trophy.position.copy(origin);
  ctx.scene.add(trophy);
  ctx.burst(0, ctx.bobber.position, 18, 3.2, 4.4);
  ctx.burst(0, ctx.bobber.position, boss ? 42 : rare ? 34 : caught.sizeRecord ? 30 : 24, boss ? 6 : 4.5, boss ? 6.5 : 5.5);
  if (showpiece) ctx.burst(3, ctx.bobber.position, boss ? 36 : rare ? 22 : 20, boss ? 5.5 : 4, boss ? 6.5 : 5);
  if (boss) ctx.float(`👑 PATRON! +${fmt(val)} 🪙`, '#ffd700', 1.45);
  else if (b.z === 3) ctx.float(`✨ ALTIN! +${fmt(val)} 🪙`, '#ffc93c', 1.3);
  else if (b.z === 2) ctx.float(`🐋 DEV! +${fmt(val)} 🪙`, '#d896ff', 1.25);
  else ctx.float(`+${fmt(val)} 🪙`, ctx.clean ? '#7ed957' : '#fff', 1.05);
  ctx.bobber.visible = false;
  ctx.line.visible = false;
  return { phase: 'caught', timer: boss ? 3.2 : showpiece ? 2.6 : 1.45, trophy, origin };
}

export function updateCatch(ctx: {
  trophy: THREE.Group | null;
  bite: Bite | null;
  catchT: number;
  dt: number;
  fp: boolean;
  base: THREE.Vector3;
  yaw: number;
  t: number;
  catchOrigin: THREE.Vector3;
  fishForward: THREE.Vector3;
  fishTarget: THREE.Vector3;
  cameraOffset: THREE.Vector3;
  burst: (kind: number, at: THREE.Vector3, n: number, spread: number, up: number) => void;
}): number {
  const tr = ctx.trophy, bite = ctx.bite;
  if (!tr || !bite) return ctx.catchT;
  const catchT = ctx.catchT + ctx.dt;
  const light = tr.userData.catchLight as THREE.PointLight | undefined;
  if (light) light.intensity = (bite.boss ? 7 : bite.z >= 2 ? 5 : 4)
    * (1 - THREE.MathUtils.smoothstep(catchT, 0.12, 1.25))
    * (0.8 + Math.sin(catchT * 18) * 0.2);
  const fwd = ctx.fishForward.set(Math.sin(ctx.yaw), 0, Math.cos(ctx.yaw));
  const target = ctx.fishTarget.copy(ctx.base).addScaledVector(fwd, ctx.fp ? 1.6 : 0)
    .add(ctx.cameraOffset.set(0, ctx.fp ? 1.6 : 3.3, ctx.fp ? 0 : 0.2));
  const rise = THREE.MathUtils.smoothstep(catchT, 0, 0.48);
  tr.position.set(
    THREE.MathUtils.lerp(ctx.catchOrigin.x, target.x, rise),
    THREE.MathUtils.lerp(ctx.catchOrigin.y, target.y, rise) + Math.sin(rise * Math.PI) * 1.45,
    THREE.MathUtils.lerp(ctx.catchOrigin.z, target.z, rise),
  );
  tr.rotation.y = Math.sin(catchT * 8) * 0.16;
  tr.rotation.z = Math.sin(catchT * 22) * 0.22;
  tr.rotation.x = Math.cos(catchT * 18) * 0.12;
  tr.scale.setScalar((ctx.fp ? 1.1 : 2.4) * sizeScale(bite.z) + Math.sin(ctx.t * 6) * 0.03);
  if ((bite.boss || bite.z >= 2) && Math.random() < ctx.dt * 14) {
    ctx.burst(3, tr.position, 2, 1.8, 2.2);
  }
  return catchT;
}
