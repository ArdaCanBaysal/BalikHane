import * as THREE from 'three';
import type { BaitDef } from '../data/balance';
import { regionOfLevel, type Behavior } from '../data/fish';
import { hatPassive, rodDef, takili, agacEtki } from '../game/logic';
import { A, getG } from '../game/store';
import { audio } from '../audio';
import { makeMinigame, type Minigame } from './minigames';
import type { Bite } from './fishing';
import { fishThumb } from './fishMesh';
import { waterH } from './layout';
import { fishFeelScale } from './fishFeel';

interface HookContext {
  bite: Bite;
  lastBehavior: Behavior | null;
  storm: number;
  castBait: BaitDef;
  bobber: THREE.Group;
  setThumb: (thumb: HTMLImageElement) => void;
  burst: (kind: number, at: THREE.Vector3, n: number, spread: number, up: number) => void;
  land: (clean: boolean) => void;
}

export function hookFishing(ctx: HookContext): {
  phase: 'escaped' | 'reeling' | null;
  timer: number;
  minigame: Minigame | null;
  behavior: Behavior | null;
} {
  const g = getG(), b = ctx.bite;
  const feel = fishFeelScale(b.level, b.z, b.boss);
  const impact = Math.sqrt(feel);
  ctx.burst(0, ctx.bobber.position, Math.round(14 * feel), 3 * impact, 4 * impact);
  audio.play('splash');
  if (b.weird) {
    A.weird();
    return { phase: 'escaped', timer: 0.4, minigame: null, behavior: ctx.lastBehavior };
  }
  const thumb = new Image();
  thumb.src = fishThumb(b.level, b.z);
  ctx.setThumb(thumb);
  if (b.off < 0 && !b.boss && b.z < 2) {
    ctx.land(false);
    return { phase: null, timer: 0, minigame: null, behavior: ctx.lastBehavior };
  }
  const lamp = 1 - (g.boat.lamp / 5) * 0.7;
  const behaviors: Behavior[] = ['titrek', 'agir', 'duzenli', 'hamle', 'direncli'];
  let behavior = b.def.behavior;
  if (!b.boss && behavior === ctx.lastBehavior) {
    const alternatives = behaviors.filter((candidate) => candidate !== behavior);
    behavior = alternatives[Math.floor(Math.random() * alternatives.length)] ?? behavior;
  }
  const minigame = makeMinigame(behavior, {
    diff: Math.max(0, b.off),
    z: b.z,
    reel: g.rod.reel + rodDef(g).reelBonus,
    line: g.rod.line,
    easy: (g.meta.trait === 'sakin' ? 1.15 : 1) * (1 + hatPassive(g, 'tension')) * (b.boss ? 1 + hatPassive(g, 'boss') : 1)
      * (1 + agacEtki(g, 'gerilim')) * (regionOfLevel(b.def.level) === 5 ? 0.85 : 1), // Buzul: soğukta misina sertleşir, gerilim payı daralır
    storm: ctx.storm * lamp * (1 - agacEtki(g, 'firtina')),
    boss: b.boss,
    pull: ctx.castBait.pullMult,
    nefes: takili(g, 'nefes'),
  });
  return { phase: 'reeling', timer: 0, minigame, behavior };
}

export function updateBite(ctx: {
  biteDip: number;
  timer: number;
  dt: number;
  castTo: THREE.Vector3;
  bobber: THREE.Group;
  t: number;
  storm: number;
}): { biteDip: number; timer: number } {
  const biteDip = Math.min(1, ctx.biteDip + ctx.dt * 12);
  const b = ctx.bobber.position;
  b.copy(ctx.castTo);
  b.y = waterH(b.x, b.z, ctx.t, ctx.storm) - 0.18
    - biteDip * 0.78
    + Math.sin(ctx.t * 30) * 0.035;
  return { biteDip, timer: ctx.timer - ctx.dt };
}
