import { agility, badge, clamp, need, panel, progressBar, rr, rrStroke, speed, steppedUpdate, tensionMeter, tight, type MgParams, type Minigame } from './shared';

/** Hamle: balık bir yana fırlar; aynı yöne bas. */
export class DashGame implements Minigame {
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
  get fight() {
    const urgency = this.state === 'prompt' ? 1 - clamp(this.timer / this.window, 0, 1) : 0;
    return {
      tension: clamp(this.fails / this.maxFail * 0.6 + urgency * 0.4 + Math.abs(this.x) * 0.2, 0, 1),
      direction: this.state === 'prompt' ? this.dirn : clamp(this.x, -1, 1),
      surge: this.state === 'prompt' ? 1 : Math.abs(this.x),
    };
  }
  private fail(sfx: (n: string) => void, label: string, reason: string) {
    this.fails++; this.clean = false; this.flash = 1; this.flashOk = false; this.failLabel = label; sfx('miss');
    this.progress = Math.max(0, this.progress - 0.5 / this.N);
    if (this.fails >= this.maxFail) { this.done = 'lose'; this.loseText = reason; }
    this.state = 'wait'; this.timer = 0.6;
  }
  update(dt: number, inp: Parameters<Minigame['update']>[1], sfx: Parameters<Minigame['update']>[2]) {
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
