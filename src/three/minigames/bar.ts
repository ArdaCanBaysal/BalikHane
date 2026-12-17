import { agility, badge, clamp, need, panel, progressBar, rr, rrStroke, speed, steppedUpdate, tensionMeter, tight, type MgParams, type Minigame } from './shared';

/** Takip: basılı tutarak yeşil bölgeyi balığın üstünde tut. */
export class BarGame implements Minigame {
  name = 'Takip'; get activeName() { return this.name; }
  hint = 'Basılı tut: bölge yükselir · Bırak: düşer';
  progress = 0.3; clean = true; done: Minigame['done'] = null; loseText = 'Balık hedef bölgeden çıktı, ilerleme sıfırlandı.';
  private zone: number; private zp: number; private zv = 0; private fp = 0.5; private ft = 0.5; private timer = 0; private out = 0; private tension = 0;
  constructor(private p: MgParams) { this.zone = clamp(0.3 * tight(p), 0.09, 0.42); this.zp = 0.5 - this.zone / 2; }
  get fight() { return { tension: this.tension, direction: clamp((this.ft - this.fp) * 3, -1, 1), surge: clamp(Math.abs(this.ft - this.fp) * 2, 0, 1) }; }
  update(dt: number, inp: Parameters<Minigame['update']>[1]) {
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
