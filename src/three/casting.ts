import * as THREE from 'three';
import { FISHING, type BaitDef } from '../data/balance';
import { hatPassive, rodDef, takili, agacEtki } from '../game/logic';
import { A, getG } from '../game/store';
import { audio } from '../audio';
import { castFeedback } from './playerFeedback';
import { waterH } from './layout';
import { rodWardrobeDef } from './wardrobeModels';

interface CastContext {
  aim: number;
  boatMode: boolean;
  boatPos: THREE.Vector3;
  pos: THREE.Vector3;
  fishDir: THREE.Vector3;
  castFrom: THREE.Vector3;
  castTo: THREE.Vector3;
  t: number;
  storm: number;
  bobber: THREE.Group;
  line: THREE.Line;
  bobTop: THREE.MeshStandardMaterial;
  float: (text: string, color: string) => void;
}

export function castFishing(ctx: CastContext & { aimSeen?: number }): { bait: BaitDef; timer: number; perfect: boolean } {
  const g = getG();
  const bait = A.consumeBait();
  const rod = rodDef(g);
  const v = ctx.aim;
  const inSweet = (x: number) => x >= FISHING.sweet[0] - 0.02 && x <= FISHING.sweet[1] + 0.02;
  const perfect = inSweet(v) || (ctx.aimSeen !== undefined && inSweet(ctx.aimSeen));
  const base = ctx.boatMode ? ctx.boatPos : ctx.pos;
  ctx.castFrom.copy(base).add(new THREE.Vector3(0, 2.6, 0)).addScaledVector(ctx.fishDir, 0.8);
  ctx.castTo.copy(base).addScaledVector(ctx.fishDir, 5 + v * 6.5);
  ctx.castTo.x += (Math.random() - 0.5) * 1.5;
  ctx.castTo.y = waterH(ctx.castTo.x, ctx.castTo.z, ctx.t, ctx.storm);
  const windy = g.meta.trait === 'ruzgarli' ? 0.7 : 1;
  const timer = (FISHING.waitMin + Math.random() * (FISHING.waitMax - FISHING.waitMin))
    * (perfect ? 0.5 : 1 + Math.abs(v - 0.77) * 0.6)
    * windy * rod.waitMult * bait.waitMult * (1 - hatPassive(g, 'bite'))
    * (1 - agacEtki(g, 'vurus')) * (takili(g, 'hizliAtis') ? 0.88 : 1) * (takili(g, 'sabirli') ? 1.35 : takili(g, 'seri') ? 0.6 : 1);
  castFeedback(perfect);
  if (perfect) ctx.float('İsabetli atış!', '#7ed957');
  ctx.bobber.visible = true;
  ctx.line.visible = true;
  const rodStyle = rodWardrobeDef(g.meta.wardrobeEquipped.rod);
  ctx.bobTop.color.setHex(rodStyle.floatColor);
  (ctx.line.material as THREE.LineBasicMaterial).color.setHex(rodStyle.lineColor);
  ctx.bobTop.emissiveIntensity = 0;
  audio.play('cast-whip');
  return { bait, timer, perfect };
}

export function updateCasting(ctx: {
  aimT: number;
  dt: number;
  castFrom: THREE.Vector3;
  castTo: THREE.Vector3;
  bobber: THREE.Group;
  t: number;
  storm: number;
}): { aimT: number; landed: boolean } {
  const aimT = ctx.aimT + ctx.dt / 0.65;
  const flight = THREE.MathUtils.clamp((aimT - 0.24) / 0.76, 0, 1);
  const k = flight * flight * (3 - 2 * flight);
  const wy = waterH(ctx.castTo.x, ctx.castTo.z, ctx.t, ctx.storm);
  const b = ctx.bobber.position;
  b.x = THREE.MathUtils.lerp(ctx.castFrom.x, ctx.castTo.x, k);
  b.z = THREE.MathUtils.lerp(ctx.castFrom.z, ctx.castTo.z, k);
  b.y = THREE.MathUtils.lerp(ctx.castFrom.y, wy, k) + Math.sin(k * Math.PI) * 3.2;
  if (flight >= 1) {
    b.copy(ctx.castTo);
    b.y = wy;
  }
  return { aimT, landed: flight >= 1 };
}
