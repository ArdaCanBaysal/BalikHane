// Çekme mini oyunları. Balığın çekme karakterine göre dört farklı oyun gelir; patron balık üçünü art arda oynatır.
// Mantık saf: update() girdiyi alır, draw() 2D kaplamaya çizer.
import type { Behavior } from '../data/fish';

export interface MgInput { held: boolean; tap: boolean; dir: number }
export interface MgParams {
  /** balık seviyesi − olta seviyesi (0 ve üstü) */
  diff: number; z: number; reel: number; line: number;
  /** >1 kolaylaştırır (sakin kıyı) */
  easy: number; storm: number; boss: boolean;
}
export interface Minigame {
  name: string; hint: string;
  progress: number; clean: boolean; done: 'win' | 'lose' | null; loseText: string;
  update(dt: number, inp: MgInput, sfx: (n: string) => void): void;
  draw(c: CanvasRenderingContext2D, W: number, H: number, t: number, thumb: HTMLImageElement | null): void;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Yeşil bölge daralması: +1'de %30, +2'de yarı; makara daralmayı azaltır. */
const tight = (p: MgParams) => {
  const base = p.diff <= 0 ? 1 : p.diff === 1 ? 0.7 : p.diff === 2 ? 0.5 : Math.max(0.28, 0.5 - (p.diff - 2) * 0.08);
  return (1 - (1 - base) * (1 - (p.reel / 20) * 0.6)) * p.easy;
};
const agility = (p: MgParams) => 1 + Math.max(0, p.diff) * 0.22 + (p.z >= 2 ? 0.25 : 0) + p.storm * 0.35 + (p.boss ? 0.3 : 0);
const need = (p: MgParams) => [1, 1.15, 1.5, 1.4][p.z] * (p.boss ? 1.2 : 1);
const speed = (p: MgParams) => 1 + p.reel * 0.04;

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) { c.beginPath(); c.roundRect(x, y, w, Math.max(0, h), r); c.fill(); }
function progressBar(c: CanvasRenderingContext2D, x: number, y: number, h: number, p: number) {
  c.fillStyle = '#0b2433'; rr(c, x, y, 16, h, 6);
  const v = clamp(p, 0, 1);
  c.fillStyle = v > 0.6 ? '#7ed957' : v > 0.25 ? '#ffc93c' : '#e94f37';
  rr(c, x, y + h * (1 - v), 16, h * v, 6);
}
function panel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title: string) {
  c.fillStyle = 'rgba(8,30,44,0.84)'; rr(c, x, y, w, h, 16);
  c.fillStyle = '#9fc3d4'; c.font = '700 13px system-ui'; c.textAlign = 'center';
  c.fillText(title.toUpperCase(), x + w / 2, y + 20);
}

/** 1) Takip: basılı tutarak yeşil bölgeyi balığın üstünde tut. */
class BarGame implements Minigame {
  name = 'Takip'; hint = 'Basılı tut: bölge yükselir · Bırak: düşer';
  progress = 0.3; clean = true; done: Minigame['done'] = null; loseText = 'Balık kurtuldu.';
  private zone: number; private zp: number; private zv = 0; private fp = 0.5; private ft = 0.5; private timer = 0; private out = 0;
  constructor(private p: MgParams) { this.zone = clamp(0.3 * tight(p), 0.09, 0.42); this.zp = 0.5 - this.zone / 2; }
  update(dt: number, inp: MgInput) {
    const ag = agility(this.p);
    this.zv += (inp.held ? 2.6 : -2.2) * dt; this.zv *= Math.pow(0.08, dt); this.zp += this.zv * dt;
    if (this.zp < 0) { this.zp = 0; this.zv = Math.max(0, -this.zv * 0.3); }
    if (this.zp > 1 - this.zone) { this.zp = 1 - this.zone; this.zv = 0; }
    this.timer -= dt;
    if (this.timer <= 0) { this.ft = clamp(this.fp + (Math.random() - 0.5) * 0.7 * ag, 0.05, 0.95); this.timer = (0.5 + Math.random() * 1.1) / ag; }
    this.fp += (this.ft - this.fp) * Math.min(1, dt * 2.6 * ag);
    const inside = this.fp >= this.zp && this.fp <= this.zp + this.zone;
    if (!inside) { this.out += dt; if (this.out > 0.35) this.clean = false; }
    this.progress += (inside ? (0.42 * speed(this.p)) / need(this.p) : -0.24 * (1 - this.p.line * 0.02)) * dt;
    if (this.progress >= 1) this.done = 'win'; else if (this.progress <= 0) this.done = 'lose';
  }
  draw(c: CanvasRenderingContext2D, W: number, H: number, _t: number, thumb: HTMLImageElement | null) {
    const bh = Math.min(380, H * 0.6), bw = 52, bx = W / 2 + Math.min(260, W * 0.3), by = (H - bh) / 2;
    panel(c, bx - 14, by - 34, bw + 58, bh + 48, this.name);
    c.fillStyle = '#1d5a78'; rr(c, bx, by, bw, bh, 8);
    const inside = this.fp >= this.zp && this.fp <= this.zp + this.zone;
    c.fillStyle = inside ? 'rgba(126,217,87,0.95)' : 'rgba(126,217,87,0.5)';
    rr(c, bx + 3, by + bh * (1 - this.zp - this.zone), bw - 6, bh * this.zone, 6);
    const fy = by + bh * (1 - this.fp);
    if (thumb?.complete) c.drawImage(thumb, bx + bw / 2 - 32, fy - 20, 64, 40);
    progressBar(c, bx + bw + 12, by, bh, this.progress);
  }
}

/** 2) Gerilim: ibreyi yeşilde tut. Kırmızıda misina kopar, altta balık kurtulur. */
class TensionGame implements Minigame {
  name = 'Gerilim'; hint = 'Basılı tut: çek · Bırak: gevşet · İbreyi yeşilde tut';
  progress = 0; clean = true; done: Minigame['done'] = null; loseText = 'Balık kurtuldu.';
  private n = 0.45; private v = 0; private red = 0; private slack = 0; private out = 0; private ph = Math.random() * 6; private jerk = 0; private jt = 1;
  private w: number; private tol: number;
  constructor(private p: MgParams) { this.w = clamp(0.3 * tight(p), 0.1, 0.4); this.tol = 0.7 + p.line * 0.12; }
  update(dt: number, inp: MgInput, sfx: (n: string) => void) {
    const ag = agility(this.p);
    this.ph += dt * 1.7 * ag;
    this.jt -= dt;
    if (this.jt <= 0) { this.jerk = (Math.random() - 0.35) * 1.6 * ag; this.jt = 0.5 + Math.random() * 1.2; }
    this.jerk *= Math.pow(0.15, dt);
    const fish = Math.sin(this.ph) * 0.45 * ag + this.jerk;
    this.v += ((inp.held ? 1.9 : -1.5) + fish) * dt; this.v *= Math.pow(0.12, dt);
    this.n = clamp(this.n + this.v * dt, 0, 1);
    if (this.n === 0 || this.n === 1) this.v = 0;
    const lo = 0.55 - this.w / 2, hi = 0.55 + this.w / 2;
    if (this.n >= lo && this.n <= hi) this.progress += ((0.2 * speed(this.p)) / need(this.p)) * dt;
    else { this.out += dt; if (this.out > 0.35) this.clean = false; }
    if (this.n > 0.9) { this.red += dt; if (Math.floor(this.red * 8) !== Math.floor((this.red - dt) * 8)) sfx('tick'); } else this.red = Math.max(0, this.red - dt * 0.5);
    if (this.n < 0.1) this.slack += dt; else this.slack = Math.max(0, this.slack - dt);
    if (this.red > this.tol) { this.done = 'lose'; this.loseText = 'Misina koptu!'; }
    else if (this.slack > 1.3) { this.done = 'lose'; this.loseText = 'Misina gevşedi, balık kurtuldu.'; }
    else if (this.progress >= 1) this.done = 'win';
  }
  draw(c: CanvasRenderingContext2D, W: number, H: number, t: number) {
    const R = Math.min(120, H * 0.2), cx = W / 2 + Math.min(280, W * 0.3), cy = H / 2 + 20;
    panel(c, cx - R - 26, cy - R - 44, R * 2 + 84, R + 96, this.name);
    const ang = (v: number) => Math.PI + v * Math.PI;
    const arc = (a: number, b: number, col: string) => { c.strokeStyle = col; c.lineWidth = 18; c.beginPath(); c.arc(cx, cy, R, ang(a), ang(b)); c.stroke(); };
    arc(0, 0.1, '#5b7f95'); arc(0.1, 0.9, '#1d5a78'); arc(0.9, 1, '#e94f37');
    arc(0.55 - this.w / 2, 0.55 + this.w / 2, '#7ed957');
    const shake = this.n > 0.9 ? Math.sin(t * 60) * 0.012 : 0;
    const a = ang(this.n + shake);
    c.strokeStyle = '#fff'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * (R + 6), cy + Math.sin(a) * (R + 6)); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, 8, 0, 7); c.fill();
    if (this.red > 0) { c.fillStyle = `rgba(233,79,55,${Math.min(1, this.red / this.tol)})`; c.font = '800 15px system-ui'; c.textAlign = 'center'; c.fillText('KOPACAK!', cx, cy + 34); }
    progressBar(c, cx + R + 30, cy - R - 10, R + 40, this.progress);
  }
}

/** 3) Ritim: dönen ibre yeşil dilime gelince tıkla. */
class RhythmGame implements Minigame {
  name = 'Ritim'; hint = 'İbre yeşil dilime gelince tıkla';
  progress = 0; clean = true; done: Minigame['done'] = null; loseText = 'Ritmi kaçırdın, balık kurtuldu.';
  private a = 0; private dirn = 1; private target = 2; private misses = 0; private flash = 0; private flashOk = true;
  private width: number; private N: number; private maxMiss: number;
  constructor(private p: MgParams) {
    this.width = clamp(0.95 * tight(p), 0.3, 1.2);
    this.N = Math.round((4 + Math.max(0, p.diff) * 1.5) * need(p) / Math.sqrt(speed(p)));
    this.maxMiss = 3 + Math.floor(p.line / 5);
  }
  update(dt: number, inp: MgInput, sfx: (n: string) => void) {
    this.a += this.dirn * 2.5 * agility(this.p) * dt;
    this.flash = Math.max(0, this.flash - dt * 3);
    if (!inp.tap) return;
    let d = (this.a - this.target) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
    this.flash = 1;
    if (Math.abs(d) < this.width / 2) {
      this.progress += 1 / this.N; this.flashOk = true; sfx('hit');
      this.target = this.a + this.dirn * (Math.PI * 0.6 + Math.random() * Math.PI);
      if (Math.random() < 0.35) { this.dirn *= -1; this.target = this.a + this.dirn * (Math.PI * 0.6 + Math.random() * Math.PI); }
      if (this.progress >= 0.999) this.done = 'win';
    } else {
      this.progress = Math.max(0, this.progress - 0.5 / this.N); this.clean = false; this.flashOk = false; this.misses++; sfx('miss');
      if (this.misses >= this.maxMiss) this.done = 'lose';
    }
  }
  draw(c: CanvasRenderingContext2D, W: number, H: number) {
    const R = Math.min(96, H * 0.16), cx = W / 2 + Math.min(280, W * 0.3), cy = H / 2;
    panel(c, cx - R - 30, cy - R - 48, R * 2 + 92, R * 2 + 100, this.name);
    c.strokeStyle = '#1d5a78'; c.lineWidth = 20; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
    c.strokeStyle = this.flash > 0 ? (this.flashOk ? '#c8ffb0' : '#e94f37') : '#7ed957';
    c.beginPath(); c.arc(cx, cy, R, this.target - this.width / 2, this.target + this.width / 2); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx + Math.cos(this.a) * (R - 16), cy + Math.sin(this.a) * (R - 16)); c.lineTo(cx + Math.cos(this.a) * (R + 14), cy + Math.sin(this.a) * (R + 14)); c.stroke();
    c.fillStyle = '#fff'; c.font = '800 20px system-ui'; c.textAlign = 'center';
    c.fillText(`${Math.round(this.progress * this.N)}/${this.N}`, cx, cy + 4);
    c.font = '600 12px system-ui'; c.fillStyle = '#ffb3a7';
    c.fillText('✕'.repeat(this.misses) + '·'.repeat(Math.max(0, this.maxMiss - this.misses)), cx, cy + 24);
    progressBar(c, cx + R + 34, cy - R, R * 2, this.progress);
  }
}

/** 4) Hamle: balık bir yana fırlar; aynı yöne bas. */
class DashGame implements Minigame {
  name = 'Hamle'; hint = 'Balık hangi yana fırlarsa o yöne bas: A / D ya da ← / → (ekranın sol/sağ yarısına tıkla)';
  progress = 0; clean = true; done: Minigame['done'] = null; loseText = 'Balık ani bir hamleyle kurtuldu.';
  private state: 'wait' | 'prompt' = 'wait'; private timer = 0.8; private dirn = 1; private fails = 0; private flash = 0; private flashOk = true; private x = 0;
  private N: number; private window: number; private maxFail: number;
  constructor(private p: MgParams) {
    this.N = Math.round((5 + Math.max(0, p.diff) * 2) * need(p) / Math.sqrt(speed(p)));
    this.window = Math.max(0.42, (1.15 - Math.max(0, p.diff) * 0.14) * tight(p) / 0.7 * 0.7) / Math.sqrt(agility(p)) + 0.25;
    this.maxFail = 3 + Math.floor(p.line / 5);
  }
  private fail(sfx: (n: string) => void) {
    this.fails++; this.clean = false; this.flash = 1; this.flashOk = false; sfx('miss');
    this.progress = Math.max(0, this.progress - 0.5 / this.N);
    if (this.fails >= this.maxFail) this.done = 'lose';
    this.state = 'wait'; this.timer = 0.6;
  }
  update(dt: number, inp: MgInput, sfx: (n: string) => void) {
    this.flash = Math.max(0, this.flash - dt * 3);
    this.timer -= dt;
    this.x += ((this.state === 'prompt' ? this.dirn : 0) - this.x) * Math.min(1, dt * 9);
    if (this.state === 'wait') {
      if (inp.dir !== 0 && this.timer < 0.3) this.fail(sfx); // erken basma
      else if (this.timer <= 0) { this.state = 'prompt'; this.dirn = Math.random() < 0.5 ? -1 : 1; this.timer = this.window; sfx('tick'); }
    } else if (inp.dir !== 0) {
      if (inp.dir === this.dirn) {
        this.progress += 1 / this.N; this.flash = 1; this.flashOk = true; sfx('hit');
        this.state = 'wait'; this.timer = (0.45 + Math.random() * 0.9) / agility(this.p);
        if (this.progress >= 0.999) this.done = 'win';
      } else this.fail(sfx);
    } else if (this.timer <= 0) this.fail(sfx);
  }
  draw(c: CanvasRenderingContext2D, W: number, H: number, _t: number, thumb: HTMLImageElement | null) {
    const w = Math.min(420, W * 0.5), cx = W / 2, cy = H * 0.3;
    panel(c, cx - w / 2 - 20, cy - 70, w + 40, 150, this.name);
    c.fillStyle = '#1d5a78'; rr(c, cx - w / 2, cy - 8, w, 16, 8);
    const fx = cx + this.x * (w / 2 - 40);
    if (thumb?.complete) { c.save(); c.translate(fx, cy); if (this.x < -0.05) c.scale(-1, 1); c.drawImage(thumb, -40, -25, 80, 50); c.restore(); }
    if (this.state === 'prompt') {
      const k = this.timer / this.window;
      c.fillStyle = this.dirn < 0 ? '#ffc93c' : 'rgba(255,255,255,0.15)'; c.font = '900 54px system-ui'; c.textAlign = 'center';
      c.fillText('◀', cx - w / 2 + 34, cy - 18);
      c.fillStyle = this.dirn > 0 ? '#ffc93c' : 'rgba(255,255,255,0.15)';
      c.fillText('▶', cx + w / 2 - 34, cy - 18);
      c.fillStyle = '#ffc93c'; rr(c, cx - (w / 2) * k, cy + 22, w * k, 6, 3);
    }
    if (this.flash > 0) { c.fillStyle = this.flashOk ? `rgba(126,217,87,${this.flash * 0.5})` : `rgba(233,79,55,${this.flash * 0.5})`; rr(c, cx - w / 2 - 20, cy - 70, w + 40, 150, 16); }
    c.fillStyle = '#fff'; c.font = '800 16px system-ui'; c.textAlign = 'center';
    c.fillText(`${Math.round(this.progress * this.N)}/${this.N}   ${'✕'.repeat(this.fails)}${'·'.repeat(Math.max(0, this.maxFail - this.fails))}`, cx, cy + 58);
  }
}

/** Patron balık: üç aşama, üç farklı oyun. */
class BossGame implements Minigame {
  name = 'Patron'; hint = ''; progress = 0; clean = true; done: Minigame['done'] = null; loseText = 'Patron kurtuldu. Tekrar dene!';
  private stage = 0; private cur: Minigame;
  private order: Behavior[];
  constructor(private p: MgParams, first: Behavior) {
    const all: Behavior[] = ['titrek', 'agir', 'duzenli', 'hamle'];
    this.order = [first, ...all.filter((b) => b !== first)].slice(0, 3);
    this.cur = single(this.order[0], p);
    this.hint = this.cur.hint;
  }
  update(dt: number, inp: MgInput, sfx: (n: string) => void) {
    this.cur.update(dt, inp, sfx);
    if (!this.cur.clean) this.clean = false;
    this.progress = (this.stage + clamp(this.cur.progress, 0, 1)) / 3;
    if (this.cur.done === 'lose') { this.done = 'lose'; this.loseText = this.cur.loseText + ' (patron)'; }
    else if (this.cur.done === 'win') {
      this.stage++;
      if (this.stage >= 3) { this.done = 'win'; return; }
      sfx('fanfare');
      this.cur = single(this.order[this.stage], { ...this.p, diff: this.p.diff + this.stage * 0.5 });
      this.hint = this.cur.hint;
    }
  }
  draw(c: CanvasRenderingContext2D, W: number, H: number, t: number, thumb: HTMLImageElement | null) {
    this.cur.draw(c, W, H, t, thumb);
    c.fillStyle = 'rgba(8,30,44,0.84)'; rr(c, W / 2 - 150, 70, 300, 44, 12);
    c.fillStyle = '#ffc93c'; c.font = '800 15px system-ui'; c.textAlign = 'center';
    c.fillText(`👑 BÖLGE PATRONU · aşama ${Math.min(3, this.stage + 1)}/3`, W / 2, 90);
    c.fillStyle = '#0b2433'; rr(c, W / 2 - 130, 98, 260, 8, 4);
    c.fillStyle = '#ffc93c'; rr(c, W / 2 - 130, 98, 260 * clamp(this.progress, 0, 1), 8, 4);
  }
}

function single(b: Behavior, p: MgParams): Minigame {
  return b === 'titrek' ? new BarGame(p) : b === 'agir' ? new TensionGame(p) : b === 'duzenli' ? new RhythmGame(p) : new DashGame(p);
}
export function makeMinigame(behavior: Behavior, p: MgParams): Minigame {
  return p.boss ? new BossGame(p, behavior) : single(behavior, p);
}
