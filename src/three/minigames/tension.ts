import { agility, badge, clamp, need, panel, progressBar, speed, steppedUpdate, tensionMeter, tight, type MgParams, type Minigame } from './shared';

/** Gerilim: ibreyi yeşilde tut. Kırmızıda misina kopar, altta balık kurtulur. */
export class TensionGame implements Minigame {
  name = 'Gerilim'; get activeName() { return this.name; }
  hint = 'Basılı tut: çek · Bırak: gevşet · İbreyi yeşilde tut';
  progress = 0; clean = true; done: Minigame['done'] = null; loseText = 'Balık kurtuldu.';
  private n = 0.45; private v = 0; private red = 0; private slack = 0; private out = 0; private ph = Math.random() * 6; private jerk = 0; private jt = 1;
  private w: number; private tol: number;
  constructor(private p: MgParams) { this.w = clamp(0.3 * tight(p), 0.1, 0.4); this.tol = 0.7 + p.line * 0.12; }
  get fight() { return { tension: clamp(Math.abs(this.n - 0.55) * 1.8, 0, 1), direction: Math.sign(this.v), surge: clamp(Math.abs(this.jerk) / 1.6, 0, 1) }; }
  update(dt: number, inp: Parameters<Minigame['update']>[1], sfx: Parameters<Minigame['update']>[2]) {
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
