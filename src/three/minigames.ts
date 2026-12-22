import type { Behavior } from '../data/fish';
import { AgGame } from './minigames/ag';
import { BarGame } from './minigames/bar';
import { DashGame } from './minigames/dash';
import { ExhaustGame } from './minigames/exhaust';
import { RhythmGame } from './minigames/rhythm';
import { TensionGame } from './minigames/tension';
import { clamp, finishMinigame, rr, rrStroke, type MgParams, type Minigame } from './minigames/shared';

export type { FightFeedback, MgInput, MgParams, Minigame } from './minigames/shared';

class ResultFeedbackGame implements Minigame {
  private recorded = false;
  constructor(private game: Minigame, private nefes = false, private yeniden?: () => Minigame) {}
  get name() { return this.game.name; } set name(v: string) { this.game.name = v; }
  get activeName() { return this.game.activeName; }
  get hint() { return this.game.hint; } set hint(v: string) { this.game.hint = v; }
  get progress() { return this.game.progress; } set progress(v: number) { this.game.progress = v; }
  get clean() { return this.game.clean; } set clean(v: boolean) { this.game.clean = v; }
  get done() { return this.game.done; } set done(v: Minigame['done']) { this.game.done = v; }
  get loseText() { return this.game.loseText; } set loseText(v: string) { this.game.loseText = v; }
  get fight() { return this.game.fight; }
  update(dt: number, inp: Parameters<Minigame['update']>[1], sfx: Parameters<Minigame['update']>[2]) {
    this.game.update(dt, inp, sfx);
    if (this.nefes && this.game.done === 'lose' && this.yeniden) { // oyun aynı türden, üçte bir ilerlemeyle yeniden başlar
      this.nefes = false; const p = this.game.progress; this.game = this.yeniden(); this.game.progress = Math.max(this.game.progress, Math.min(0.35, p)); this.game.clean = false; sfx('check-tick');
    }
    if (!this.recorded && this.game.done) {
      this.recorded = true;
      finishMinigame(this.game, sfx);
    }
  }
  draw(c: CanvasRenderingContext2D, W: number, H: number, t: number, thumb: HTMLImageElement | null) {
    this.game.draw(c, W, H, t, thumb);
  }
}

/** Patron balık: üç aşama, üç farklı oyun. */
class BossGame implements Minigame {
  name = 'Patron'; get activeName() { return this.cur.activeName; }
  hint = ''; progress = 0; clean = true; done: Minigame['done'] = null; loseText = 'Patron kurtuldu. Tekrar dene!';
  get fight() { return this.cur.fight; }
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
/** Ağ avı (Mercan Resifi): sarılmış oyun ve ağdaki balık sayısını veren iç oyun. */
export function makeNet(p: MgParams): { mg: Minigame; ag: AgGame } { const ag = new AgGame(p); return { mg: new ResultFeedbackGame(ag), ag }; }
export function makeMinigame(behavior: Behavior, p: MgParams): Minigame {
  const kur = () => (p.boss ? new BossGame(p, behavior) : single(behavior, p));
  return new ResultFeedbackGame(kur(), p.nefes && !p.boss, kur); // patronda Nefes yok
}
