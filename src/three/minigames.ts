// Çekme mini oyunları. Balığın çekme karakterine göre dört farklı oyun gelir; patron balık üçünü art arda oynatır.
// Mantık saf: update() girdiyi alır, draw() 2D kaplamaya çizer.
import type { Behavior } from '../data/fish';

export interface MgInput { held: boolean; tap: boolean; dir: number }
export interface MgParams {
  /** balık seviyesi − olta seviyesi (0 ve üstü) */
  diff: number; z: number; reel: number; line: number;
  /** >1 kolaylaştırır (sakin kıyı) */
  easy: number; storm: number; boss: boolean; pull?: number;
}
export interface Minigame {
  name: string; activeName: string; hint: string;
  progress: number; clean: boolean; done: 'win' | 'lose' | null; loseText: string;
  update(dt: number, inp: MgInput, sfx: (n: string) => void): void;
  draw(c: CanvasRenderingContext2D, W: number, H: number, t: number, thumb: HTMLImageElement | null): void;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const FIXED_STEP = 1 / 120;

/** Girdiyi ve fiziği kare hızından bağımsız sabit alt adımlarla yürütür. */
function steppedUpdate(
  dt: number,
  inp: MgInput,
  isDone: () => boolean,
  step: (s: number, subInp: MgInput) => void,
) {
  let rem = Math.min(0.1, Math.max(0, dt));
  let pulse = inp.tap && !inp.held ? 1 / 60 : 0;
  let first = true;
  while (rem > 1e-6 && !isDone()) {
    const s = Math.min(rem, FIXED_STEP);
    step(s, { held: inp.held || pulse > 0, tap: first && inp.tap, dir: first ? inp.dir : 0 });
    rem -= s;
    if (pulse > 0) pulse = Math.max(0, pulse - s);
    first = false;
  }
}
/** Yeşil bölge daralması: +1'de %30, +2'de yarı; makara daralmayı azaltır. */
const tight = (p: MgParams) => {
  const base = p.diff <= 0 ? 1 : p.diff === 1 ? 0.7 : p.diff === 2 ? 0.5 : Math.max(0.28, 0.5 - (p.diff - 2) * 0.08);
  return (1 - (1 - base) * (1 - (p.reel / 20) * 0.6)) * p.easy;
};
const agility = (p: MgParams) => (1 + Math.max(0, p.diff) * 0.22 + (p.z >= 2 ? 0.25 : 0) + p.storm * 0.35 + (p.boss ? 0.3 : 0)) * (p.pull ?? 1);
const need = (p: MgParams) => [1, 1.15, 1.5, 1.4][p.z] * (p.boss ? 1.2 : 1);
const speed = (p: MgParams) => 1 + p.reel * 0.04;

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) { c.beginPath(); c.roundRect(x, y, w, Math.max(0, h), r); c.fill(); }
function rrStroke(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, lw = 2) {
  c.lineWidth = lw; c.beginPath(); c.roundRect(x, y, w, Math.max(0, h), r); c.stroke();
}
function progressBar(c: CanvasRenderingContext2D, x: number, y: number, h: number, p: number) {
  c.fillStyle = '#0b2433'; rr(c, x, y, 18, h, 7);
  const v = clamp(p, 0, 1);
  c.fillStyle = v > 0.6 ? '#7ed957' : v > 0.25 ? '#ffc93c' : '#e94f37';
  rr(c, x + 2, y + 2 + (h - 4) * (1 - v), 14, (h - 4) * v, 5);
  c.strokeStyle = 'rgba(255,255,255,0.22)'; rrStroke(c, x, y, 18, h, 7, 1.5);
  c.fillStyle = '#dcecf5'; c.font = '700 11px system-ui'; c.textAlign = 'center';
  c.fillText(`${Math.round(v * 100)}%`, x + 9, y + h + 14);
}
function tensionMeter(c: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number, label: string, col = '#e94f37') {
  const v = clamp(ratio, 0, 1);
  c.fillStyle = '#0b2433'; rr(c, x, y, w, 8, 4);
  if (v > 0) { c.fillStyle = col; rr(c, x, y, w * v, 8, 4); }
  c.fillStyle = v > 0.65 ? '#ffb3a7' : '#9fc3d4'; c.font = '700 10px system-ui'; c.textAlign = 'center';
  c.fillText(label, x + w / 2, y - 4);
}
function badge(c: CanvasRenderingContext2D, cx: number, cy: number, text: string, bg: string, fg = '#fff') {
  c.font = '800 11px system-ui';
  const w = c.measureText(text).width + 16;
  c.fillStyle = bg; rr(c, cx - w / 2, cy - 10, w, 20, 10);
  c.fillStyle = fg; c.textAlign = 'center'; c.fillText(text, cx, cy + 4);
}
function panel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title: string) {
  c.fillStyle = 'rgba(8,30,44,0.88)'; rr(c, x, y, w, h, 16);
  c.strokeStyle = 'rgba(159,195,212,0.25)'; rrStroke(c, x, y, w, h, 16, 1.5);
  c.fillStyle = '#9fc3d4'; c.font = '700 13px system-ui'; c.textAlign = 'center';
  c.fillText(title.toUpperCase(), x + w / 2, y + 20);
}

/** 1) Takip: basılı tutarak yeşil bölgeyi balığın üstünde tut. */
class BarGame implements Minigame {
  name = 'Takip'; get activeName() { return this.name; }
  hint = 'Basılı tut: bölge yükselir · Bırak: düşer';
  progress = 0.3; clean = true; done: Minigame['done'] = null; loseText = 'Balık hedef bölgeden çıktı, ilerleme sıfırlandı.';
  private zone: number; private zp: number; private zv = 0; private fp = 0.5; private ft = 0.5; private timer = 0; private out = 0; private tension = 0;
  constructor(private p: MgParams) { this.zone = clamp(0.3 * tight(p), 0.09, 0.42); this.zp = 0.5 - this.zone / 2; }
  update(dt: number, inp: MgInput) {
    const ag = agility(this.p);
    steppedUpdate(dt, inp, () => this.done !== null, (s, sub) => {
      this.zv += (sub.held ? 2.6 : -2.2) * s; this.zv *= Math.pow(0.08, s); this.zp += this.zv * s;
      if (this.zp < 0) { this.zp = 0; this.zv = Math.max(0, -this.zv * 0.3); }
      if (this.zp > 1 - this.zone) { this.zp = 1 - this.zone; this.zv = 0; }
      this.timer -= s;
      if (this.timer <= 0) { this.ft = clamp(this.fp + (Math.random() - 0.5) * 0.7 * ag, 0.05, 0.95); this.timer = (0.5 + Math.random() * 1.1) / ag; }
      this.fp += (this.ft - this.fp) * (1 - Math.exp(-2.6 * ag * s));
      const inside = this.fp >= this.zp && this.fp <= this.zp + this.zone;
      if (!inside) { this.out += s; if (this.out > 0.35) this.clean = false; }
      this.tension = clamp(this.tension + (inside ? -1.4 : 1.1) * s, 0, 1);
      this.progress += (inside ? (0.42 * speed(this.p)) / need(this.p) : -0.24 * (1 - this.p.line * 0.02)) * s;
      if (this.progress >= 1) this.done = 'win'; else if (this.progress <= 0) this.done = 'lose';
    });
  }
  draw(c: CanvasRenderingContext2D, W: number, H: number, _t: number, thumb: HTMLImageElement | null) {
    const bh = Math.min(360, H * 0.56), bw = 56, bx = W / 2 + Math.min(260, W * 0.3), by = (H - bh) / 2;
    panel(c, bx - 18, by - 36, bw + 72, bh + 92, this.name);
    c.fillStyle = '#1d5a78'; rr(c, bx, by, bw, bh, 8);
    const inside = this.fp >= this.zp && this.fp <= this.zp + this.zone;
    const zy = by + bh * (1 - this.zp - this.zone), zh = bh * this.zone;
    c.fillStyle = inside ? 'rgba(126,217,87,0.92)' : 'rgba(126,217,87,0.45)';
    rr(c, bx + 3, zy, bw - 6, zh, 6);
    c.strokeStyle = inside ? '#e3ffd4' : '#7ed957'; rrStroke(c, bx + 3, zy, bw - 6, zh, 6, 2);
    const fy = by + bh * (1 - this.fp);
    c.strokeStyle = inside ? '#fff' : '#ffc93c'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(bx + 2, fy); c.lineTo(bx + bw - 2, fy); c.stroke();
    if (thumb?.complete) c.drawImage(thumb, bx + bw / 2 - 32, fy - 20, 64, 40);
    else { c.fillStyle = '#ffc93c'; c.beginPath(); c.arc(bx + bw / 2, fy, 8, 0, 7); c.fill(); }
    progressBar(c, bx + bw + 14, by, bh, this.progress);
    badge(c, bx + bw / 2, by + bh + 18, inside ? 'HEDEFTE' : 'DIŞARIDA!', inside ? 'rgba(126,217,87,0.28)' : 'rgba(233,79,55,0.45)', inside ? '#c8ffb0' : '#ffb3a7');
    const risk = Math.max(this.tension, this.progress < 0.3 ? 1 - this.progress / 0.3 : 0);
    tensionMeter(c, bx - 4, by + bh + 42, bw + 44, risk, `GERİLİM %${Math.round(risk * 100)}`, risk > 0.65 ? '#e94f37' : '#ffc93c');
  }
}

/** 2) Gerilim: ibreyi yeşilde tut. Kırmızıda misina kopar, altta balık kurtulur. */
class TensionGame implements Minigame {
  name = 'Gerilim'; get activeName() { return this.name; }
  hint = 'Basılı tut: çek · Bırak: gevşet · İbreyi yeşilde tut';
  progress = 0; clean = true; done: Minigame['done'] = null; loseText = 'Balık kurtuldu.';
  private n = 0.45; private v = 0; private red = 0; private slack = 0; private out = 0; private ph = Math.random() * 6; private jerk = 0; private jt = 1;
  private w: number; private tol: number;
  constructor(private p: MgParams) { this.w = clamp(0.3 * tight(p), 0.1, 0.4); this.tol = 0.7 + p.line * 0.12; }
  update(dt: number, inp: MgInput, sfx: (n: string) => void) {
    const ag = agility(this.p);
    steppedUpdate(dt, inp, () => this.done !== null, (s, sub) => {
      this.ph += s * 1.7 * ag;
      this.jt -= s;
      if (this.jt <= 0) { this.jerk = (Math.random() - 0.35) * 1.6 * ag; this.jt = 0.5 + Math.random() * 1.2; }
      this.jerk *= Math.pow(0.15, s);
      const fish = Math.sin(this.ph) * 0.45 * ag + this.jerk;
      this.v += ((sub.held ? 1.9 : -1.5) + fish) * s; this.v *= Math.pow(0.12, s);
      this.n = clamp(this.n + this.v * s, 0, 1);
      if (this.n === 0 || this.n === 1) this.v = 0;
      const lo = 0.55 - this.w / 2, hi = 0.55 + this.w / 2;
      if (this.n >= lo && this.n <= hi) this.progress += ((0.2 * speed(this.p)) / need(this.p)) * s;
      else { this.out += s; if (this.out > 0.35) this.clean = false; }
      if (this.n > 0.9) {
        const prev = this.red;
        this.red += s;
        if (Math.floor(this.red * 8) !== Math.floor(prev * 8)) sfx('tick');
      } else this.red = Math.max(0, this.red - s * 0.5);
      if (this.n < 0.1) this.slack += s; else this.slack = Math.max(0, this.slack - s);
      if (this.red > this.tol) { this.done = 'lose'; this.loseText = 'Aşırı gerilim: misina koptu!'; }
      else if (this.slack > 1.3) { this.done = 'lose'; this.loseText = 'Misina gevşedi: balık kurtuldu.'; }
      else if (this.progress >= 1) this.done = 'win';
    });
  }
  draw(c: CanvasRenderingContext2D, W: number, H: number, t: number) {
    const R = Math.min(120, H * 0.2), cx = W / 2 + Math.min(280, W * 0.3), cy = H / 2 + 20;
    panel(c, cx - R - 28, cy - R - 46, R * 2 + 94, R + 114, this.name);
    const ang = (v: number) => Math.PI + v * Math.PI;
    const arc = (a: number, b: number, col: string, lw = 18) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(cx, cy, R, ang(a), ang(b)); c.stroke(); };
    arc(0, 0.1, '#5b7f95'); arc(0.1, 0.9, '#1d5a78'); arc(0.9, 1, '#e94f37');
    const lo = 0.55 - this.w / 2, hi = 0.55 + this.w / 2;
    const inside = this.n >= lo && this.n <= hi;
    arc(lo, hi, inside ? '#a8ff85' : '#7ed957', inside ? 22 : 18);
    c.font = '700 10px system-ui'; c.textAlign = 'center';
    c.fillStyle = '#9fc3d4'; c.fillText('GEVŞEK', cx - R + 12, cy + 16);
    c.fillStyle = '#c8ffb0'; c.fillText('HEDEF', cx + 10, cy - R - 14);
    c.fillStyle = '#ffb3a7'; c.fillText('KOPMA', cx + R - 12, cy + 16);
    const shake = this.n > 0.9 ? Math.sin(t * 60) * 0.012 : 0;
    const a = ang(this.n + shake);
    c.strokeStyle = '#fff'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * (R + 6), cy + Math.sin(a) * (R + 6)); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, 8, 0, 7); c.fill();
    const status = this.red > 0 ? 'KOPACAK!' : this.slack > 0 ? 'GEVŞEDİ!' : inside ? 'HEDEFTE' : this.n > hi ? 'YÜKSEK GERİLİM' : 'DÜŞÜK GERİLİM';
    const sBg = this.red > 0 ? 'rgba(233,79,55,0.55)' : this.slack > 0 ? 'rgba(91,127,149,0.65)' : inside ? 'rgba(126,217,87,0.3)' : 'rgba(255,201,60,0.25)';
    const sFg = this.red > 0 ? '#ffb3a7' : inside ? '#c8ffb0' : '#ffe399';
    badge(c, cx, cy + 28, `${status} · %${Math.round(this.n * 100)}`, sBg, sFg);
    if (this.red > 0) tensionMeter(c, cx - R * 0.65, cy + 52, R * 1.3, this.red / this.tol, 'KOPMA RİSKİ', '#e94f37');
    else if (this.slack > 0) tensionMeter(c, cx - R * 0.65, cy + 52, R * 1.3, this.slack / 1.3, 'KAÇIŞ RİSKİ (GEVŞEK)', '#7bc4e8');
    else tensionMeter(c, cx - R * 0.65, cy + 52, R * 1.3, this.n, 'GERİLİM', this.n > hi ? '#ffc93c' : '#7ed957');
    progressBar(c, cx + R + 32, cy - R - 10, R + 40, this.progress);
  }
}

/** 3) Ritim: dönen ibre yeşil dilime gelince tıkla. */
class RhythmGame implements Minigame {
  name = 'Ritim'; get activeName() { return this.name; }
  hint = 'İbre yeşil dilime gelince tıkla';
  progress = 0; clean = true; done: Minigame['done'] = null; loseText = 'Ritmi kaçırdın, balık kurtuldu.';
  private a = 0; private dirn = 1; private target = 2; private misses = 0; private flash = 0; private flashOk = true;
  private width: number; private N: number; private maxMiss: number;
  constructor(private p: MgParams) {
    this.width = clamp(0.95 * tight(p), 0.3, 1.2);
    this.N = Math.round((4 + Math.max(0, p.diff) * 1.5) * need(p) / Math.sqrt(speed(p)));
    this.maxMiss = 3 + Math.floor(p.line / 5);
  }
  private angleDiff() {
    let d = (this.a - this.target) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  update(dt: number, inp: MgInput, sfx: (n: string) => void) {
    steppedUpdate(dt, inp, () => this.done !== null, (s, sub) => {
      this.a += this.dirn * 2.5 * agility(this.p) * s;
      this.flash = Math.max(0, this.flash - s * 3);
      if (!sub.tap) return;
      this.flash = 1;
      if (Math.abs(this.angleDiff()) < this.width / 2) {
        this.progress += 1 / this.N; this.flashOk = true; sfx('hit');
        this.target = this.a + this.dirn * (Math.PI * 0.6 + Math.random() * Math.PI);
        if (Math.random() < 0.35) { this.dirn *= -1; this.target = this.a + this.dirn * (Math.PI * 0.6 + Math.random() * Math.PI); }
        if (this.progress >= 0.999) this.done = 'win';
      } else {
        this.progress = Math.max(0, this.progress - 0.5 / this.N); this.clean = false; this.flashOk = false; this.misses++; sfx('miss');
        if (this.misses >= this.maxMiss) { this.done = 'lose'; this.loseText = `Çok fazla ıska (${this.misses}/${this.maxMiss}): ritmi kaçırdın.`; }
      }
    });
  }
  draw(c: CanvasRenderingContext2D, W: number, H: number) {
    const R = Math.min(96, H * 0.16), cx = W / 2 + Math.min(280, W * 0.3), cy = H / 2;
    panel(c, cx - R - 30, cy - R - 48, R * 2 + 98, R * 2 + 122, this.name);
    c.strokeStyle = '#1d5a78'; c.lineWidth = 20; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
    const inZone = Math.abs(this.angleDiff()) < this.width / 2;
    c.strokeStyle = this.flash > 0 ? (this.flashOk ? '#c8ffb0' : '#e94f37') : inZone ? '#b8ff99' : '#7ed957';
    c.lineWidth = inZone ? 24 : 20;
    c.beginPath(); c.arc(cx, cy, R, this.target - this.width / 2, this.target + this.width / 2); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx + Math.cos(this.a) * (R - 16), cy + Math.sin(this.a) * (R - 16)); c.lineTo(cx + Math.cos(this.a) * (R + 14), cy + Math.sin(this.a) * (R + 14)); c.stroke();
    c.fillStyle = '#fff'; c.font = '800 20px system-ui'; c.textAlign = 'center';
    c.fillText(`${Math.round(this.progress * this.N)}/${this.N}`, cx, cy + 4);
    c.fillStyle = '#9fc3d4'; c.font = '700 13px system-ui';
    c.fillText(this.dirn > 0 ? '↻ SAAT YÖNÜ' : '↺ TERS YÖN', cx, cy - 20);
    if (this.flash > 0 && !this.flashOk) badge(c, cx, cy + 26, 'ISKA!', 'rgba(233,79,55,0.65)', '#fff');
    else badge(c, cx, cy + 26, inZone ? 'ŞİMDİ TIKLA!' : 'HEDEFİ BEKLE', inZone ? 'rgba(126,217,87,0.35)' : 'rgba(29,90,120,0.6)', inZone ? '#c8ffb0' : '#9fc3d4');
    tensionMeter(c, cx - R * 0.7, cy + R + 32, R * 1.4, this.misses / this.maxMiss, `GERİLİM · HATA ${this.misses}/${this.maxMiss}`, this.misses >= this.maxMiss - 1 ? '#e94f37' : '#ffc93c');
    progressBar(c, cx + R + 36, cy - R, R * 2, this.progress);
  }
}

/** 4) Hamle: balık bir yana fırlar; aynı yöne bas. */
class DashGame implements Minigame {
  name = 'Hamle'; get activeName() { return this.name; }
  hint = 'Balık hangi yana fırlarsa o yöne bas: A / D ya da ← / → (ekranın sol/sağ yarısına tıkla)';
  progress = 0; clean = true; done: Minigame['done'] = null; loseText = 'Balık ani bir hamleyle kurtuldu.';
  private state: 'wait' | 'prompt' = 'wait'; private timer = 0.8; private dirn = 1; private fails = 0; private flash = 0; private flashOk = true; private x = 0;
  private failLabel = '';
  private N: number; private window: number; private maxFail: number;
  constructor(private p: MgParams) {
    this.N = Math.round((5 + Math.max(0, p.diff) * 2) * need(p) / Math.sqrt(speed(p)));
    this.window = Math.max(0.42, (1.15 - Math.max(0, p.diff) * 0.14) * tight(p) / 0.7 * 0.7) / Math.sqrt(agility(p)) + 0.25;
    this.maxFail = 3 + Math.floor(p.line / 5);
  }
  private fail(sfx: (n: string) => void, label: string, reason: string) {
    this.fails++; this.clean = false; this.flash = 1; this.flashOk = false; this.failLabel = label; sfx('miss');
    this.progress = Math.max(0, this.progress - 0.5 / this.N);
    if (this.fails >= this.maxFail) { this.done = 'lose'; this.loseText = reason; }
    this.state = 'wait'; this.timer = 0.6;
  }
  update(dt: number, inp: MgInput, sfx: (n: string) => void) {
    steppedUpdate(dt, inp, () => this.done !== null, (s, sub) => {
      this.flash = Math.max(0, this.flash - s * 3);
      this.timer -= s;
      this.x += ((this.state === 'prompt' ? this.dirn : 0) - this.x) * (1 - Math.exp(-9 * s));
      if (this.state === 'wait') {
        if (sub.dir !== 0 && this.timer < 0.3) this.fail(sfx, 'ERKEN!', 'Erken bastın! Balık henüz hamle yapmamıştı.');
        else if (this.timer <= 0) { this.state = 'prompt'; this.dirn = Math.random() < 0.5 ? -1 : 1; this.timer = Math.max(0.15, this.window + this.timer); sfx('tick'); }
      } else if (sub.dir !== 0) {
        if (sub.dir === this.dirn) {
          this.progress += 1 / this.N; this.flash = 1; this.flashOk = true; this.failLabel = ''; sfx('hit');
          this.state = 'wait'; this.timer = (0.45 + Math.random() * 0.9) / agility(this.p);
          if (this.progress >= 0.999) this.done = 'win';
        } else this.fail(sfx, 'YANLIŞ YÖN!', 'Yanlış yöne bastın! Balık ters tarafa fırladı.');
      } else if (this.timer <= 0) this.fail(sfx, 'GEÇ KALDIN!', 'Geç kaldın! Balık hamleden sıyrıldı.');
    });
  }
  draw(c: CanvasRenderingContext2D, W: number, H: number, _t: number, thumb: HTMLImageElement | null) {
    const w = Math.min(420, W * 0.5), cx = W / 2, cy = H * 0.3;
    panel(c, cx - w / 2 - 20, cy - 72, w + 76, 174, this.name);
    c.fillStyle = '#1d5a78'; rr(c, cx - w / 2, cy - 8, w, 16, 8);
    // Sol ve sağ hedef bölgeler
    const activeL = this.state === 'prompt' && this.dirn < 0;
    const activeR = this.state === 'prompt' && this.dirn > 0;
    c.fillStyle = activeL ? 'rgba(126,217,87,0.35)' : 'rgba(255,255,255,0.06)';
    rr(c, cx - w / 2, cy - 42, 74, 46, 10);
    if (activeL) { c.strokeStyle = '#7ed957'; rrStroke(c, cx - w / 2, cy - 42, 74, 46, 10, 2); }
    c.fillStyle = activeR ? 'rgba(126,217,87,0.35)' : 'rgba(255,255,255,0.06)';
    rr(c, cx + w / 2 - 74, cy - 42, 74, 46, 10);
    if (activeR) { c.strokeStyle = '#7ed957'; rrStroke(c, cx + w / 2 - 74, cy - 42, 74, 46, 10, 2); }
    c.font = '900 28px system-ui'; c.textAlign = 'center';
    c.fillStyle = activeL ? '#c8ffb0' : 'rgba(255,255,255,0.3)'; c.fillText('◀ A', cx - w / 2 + 37, cy - 10);
    c.fillStyle = activeR ? '#c8ffb0' : 'rgba(255,255,255,0.3)'; c.fillText('D ▶', cx + w / 2 - 37, cy - 10);
    const fx = cx + this.x * (w / 2 - 44);
    if (thumb?.complete) { c.save(); c.translate(fx, cy); if (this.x < -0.05) c.scale(-1, 1); c.drawImage(thumb, -40, -25, 80, 50); c.restore(); }
    else { c.fillStyle = '#ffc93c'; c.beginPath(); c.arc(fx, cy, 10, 0, 7); c.fill(); }
    if (this.state === 'prompt') {
      const k = clamp(this.timer / this.window, 0, 1);
      c.fillStyle = k < 0.35 ? '#e94f37' : '#ffc93c'; rr(c, cx - (w / 2) * k, cy + 22, w * k, 7, 3.5);
      badge(c, cx, cy - 26, this.dirn < 0 ? 'SOLA BAS!' : 'SAĞA BAS!', 'rgba(126,217,87,0.3)', '#c8ffb0');
    } else if (this.flash > 0 && !this.flashOk && this.failLabel) {
      badge(c, cx, cy - 26, this.failLabel, 'rgba(233,79,55,0.65)', '#fff');
    } else {
      badge(c, cx, cy - 26, 'HAZIRLAN...', 'rgba(29,90,120,0.65)', '#9fc3d4');
    }
    if (this.flash > 0) { c.fillStyle = this.flashOk ? `rgba(126,217,87,${this.flash * 0.45})` : `rgba(233,79,55,${this.flash * 0.45})`; rr(c, cx - w / 2 - 20, cy - 72, w + 76, 174, 16); }
    c.fillStyle = '#fff'; c.font = '800 15px system-ui'; c.textAlign = 'center';
    c.fillText(`İLERLEME ${Math.round(this.progress * this.N)}/${this.N}`, cx, cy + 52);
    tensionMeter(c, cx - 90, cy + 72, 180, this.fails / this.maxFail, `GERİLİM · HATA ${this.fails}/${this.maxFail}`, this.fails >= this.maxFail - 1 ? '#e94f37' : '#ffc93c');
    progressBar(c, cx + w / 2 + 22, cy - 42, 118, this.progress);
  }
}

/** Patron balık: üç aşama, üç farklı oyun. */
class BossGame implements Minigame {
  name = 'Patron'; get activeName() { return this.cur.activeName; }
  hint = ''; progress = 0; clean = true; done: Minigame['done'] = null; loseText = 'Patron kurtuldu. Tekrar dene!';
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
  return b === 'titrek' ? new BarGame(p) : b === 'agir' ? new TensionGame(p) : b === 'duzenli' ? new RhythmGame(p) : new DashGame(p);
}
export function makeMinigame(behavior: Behavior, p: MgParams): Minigame {
  return p.boss ? new BossGame(p, behavior) : single(behavior, p);
}
