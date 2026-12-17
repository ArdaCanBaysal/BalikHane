import type { Behavior } from '../data/fish';
import { BarGame } from './minigames/bar';
import { DashGame } from './minigames/dash';
import { ExhaustGame } from './minigames/exhaust';
import { RhythmGame } from './minigames/rhythm';
import { TensionGame } from './minigames/tension';
import { clamp, rr, rrStroke, type MgParams, type Minigame } from './minigames/shared';

export type { MgInput, MgParams, Minigame } from './minigames/shared';

/** Patron balık: üç aşama, üç farklı oyun. */
class BossGame implements Minigame {
  name = 'Patron'; get activeName() { return this.cur.activeName; }
  hint = ''; progress = 0; clean = true; done: Minigame['done'] = null; loseText = 'Patron kurtuldu. Tekrar dene!';
  private stage = 0; private cur: Minigame;
  private order: Behavior[];
  constructor(private p: MgParams, first: Behavior) {
    const all: Behavior[] = ['titrek', 'agir', 'duzenli', 'hamle', 'direncli'];
    this.order = [first, ...all.filter((b) => b !== first)].slice(0, 3);
    this.cur = single(this.order[0], p);
    this.hint = this.cur.hint;
  }
  update(dt: number, inp: Parameters<Minigame['update']>[1], sfx: Parameters<Minigame['update']>[2]) {
    this.cur.update(dt, inp, sfx);
    if (!this.cur.clean) this.clean = false;
    this.progress = (this.stage + clamp(this.cur.progress, 0, 1)) / 3;
    if (this.cur.done === 'lose') {
      this.done = 'lose';
      this.loseText = `Patron (Aşama ${this.stage + 1}/3 · ${this.cur.name}): ${this.cur.loseText}`;
    } else if (this.cur.done === 'win') {
      this.stage++;
      if (this.stage >= 3) { this.done = 'win'; return; }
      sfx('fanfare');
      this.cur = single(this.order[this.stage], { ...this.p, diff: this.p.diff + this.stage * 0.5 });
      this.hint = this.cur.hint;
    }
  }
  draw(c: CanvasRenderingContext2D, W: number, H: number, t: number, thumb: HTMLImageElement | null) {
    this.cur.draw(c, W, H, t, thumb);
    c.fillStyle = 'rgba(8,30,44,0.88)'; rr(c, W / 2 - 175, 68, 350, 50, 12);
    c.strokeStyle = 'rgba(255,201,60,0.45)'; rrStroke(c, W / 2 - 175, 68, 350, 50, 12, 1.5);
    c.fillStyle = '#ffc93c'; c.font = '800 14px system-ui'; c.textAlign = 'center';
    c.fillText(`👑 BÖLGE PATRONU · Aşama ${Math.min(3, this.stage + 1)}/3 (${this.cur.name})`, W / 2, 88);
    const bx = W / 2 - 150, bw = 260, seg = (bw - 8) / 3;
    for (let i = 0; i < 3; i++) {
      const sx = bx + i * (seg + 4);
      const fill = i < this.stage ? 1 : i === this.stage ? clamp(this.cur.progress, 0, 1) : 0;
      c.fillStyle = '#0b2433'; rr(c, sx, 98, seg, 10, 4);
      if (fill > 0) { c.fillStyle = i < this.stage ? '#7ed957' : '#ffc93c'; rr(c, sx, 98, seg * fill, 10, 4); }
    }
    c.fillStyle = '#ffe399'; c.font = '700 11px system-ui'; c.textAlign = 'left';
    c.fillText(`${Math.round(clamp(this.progress, 0, 1) * 100)}%`, bx + bw + 8, 107);
  }
}

function single(b: Behavior, p: MgParams): Minigame {
  if (b === 'titrek') return new BarGame(p);
  if (b === 'agir') return new TensionGame(p);
  if (b === 'duzenli') return new RhythmGame(p);
  if (b === 'direncli') return new ExhaustGame(p);
  return new DashGame(p);
}
export function makeMinigame(behavior: Behavior, p: MgParams): Minigame {
  return p.boss ? new BossGame(p, behavior) : single(behavior, p);
}
