import { agility, badge, clamp, panel, rr, rrStroke, steppedUpdate, tensionMeter, type MgParams, type Minigame } from './shared';

const SURE = 13, ADET = 7, DOLMA = 1.7, EN_AZ = 3, KENAR = 0.12; // KENAR: ağ duvara dayanamaz, yoksa köşede bekleyen kazanıyor
interface Balik { x: number; y: number; v: number; m: number; tut: boolean; faz: number }

/** Ağ: Mercan Resifi'nde teknede toplu av. Basılı tutunca ağ sağa, bırakınca sola kayar; ağın içinde yeterince kalan balık tutulur. */
export class AgGame implements Minigame {
  name = 'Ağ'; get activeName() { return this.name; }
  hint = 'Basılı tut: ağ sağa · Bırak: sola · Balıkları ağın içinde tut';
  progress = 0; clean = false; done: Minigame['done'] = null; loseText = 'Ağ neredeyse boş çıktı.';
  private ag: number; private ax: number; private av = 0; private kalan = SURE; private b: Balik[];
  constructor(private p: MgParams, private rnd: () => number = Math.random) {
    this.ag = clamp(0.2 * (1 + p.line * 0.008) * p.easy, 0.14, 0.32); this.ax = 0.5 - this.ag / 2;
    this.b = Array.from({ length: ADET }, (_, i) => ({ x: 0.08 + (i / (ADET - 1)) * 0.84, y: 0.15 + ((i * 3) % ADET) / ADET * 0.72, v: (rnd() < 0.5 ? -1 : 1) * (0.13 + rnd() * 0.14), m: 0, tut: false, faz: rnd() * 6 }));
  }
  /** Ağdaki balık sayısı. */
  get adet() { return this.b.filter((q) => q.tut).length; }
  get fight() { return { tension: clamp(this.adet / ADET, 0, 1) * 0.7, direction: clamp(this.av * 1.2, -1, 1), surge: clamp(Math.abs(this.av), 0, 1) }; }
  update(dt: number, inp: Parameters<Minigame['update']>[1], sfx: Parameters<Minigame['update']>[2]) {
    const ag = Math.min(1.9, 1 + (agility(this.p) - 1) * 0.45); // olta çok geride kalsa da oynanabilir kalır
    steppedUpdate(dt, inp, () => this.done !== null, (s, sub) => {
      this.av += (sub.held ? 2.3 : -2.3) * s; this.av *= Math.pow(0.12, s); this.ax += this.av * s;
      if (this.ax < KENAR) { this.ax = KENAR; this.av = Math.max(0, -this.av * 0.25); }
      if (this.ax > 1 - KENAR - this.ag) { this.ax = 1 - KENAR - this.ag; this.av = Math.min(0, -this.av * 0.25); }
      for (const q of this.b) {
        if (q.tut) { q.x = clamp(q.x + this.av * s, this.ax + 0.02, this.ax + this.ag - 0.02); continue; }
        if (this.rnd() < s * 0.55) q.v = (this.rnd() < 0.5 ? -1 : 1) * (0.13 + this.rnd() * 0.16);
        q.x += q.v * ag * s; if (q.x < 0.03 || q.x > 0.97) { q.v *= -1; q.x = clamp(q.x, 0.03, 0.97); }
        const ic = q.x > this.ax && q.x < this.ax + this.ag;
        q.m = clamp(q.m + (ic ? s / DOLMA : -s * 1.6), 0, 1);
        if (q.m >= 1) { q.tut = true; sfx('check-tick'); }
      }
      this.kalan -= s; const n = this.adet;
      this.progress = n / ADET; this.clean = n >= ADET - 1;
      if (n === ADET || this.kalan <= 0) this.done = n >= EN_AZ ? 'win' : 'lose';
    });
  }
  draw(c: CanvasRenderingContext2D, W: number, H: number, t: number) {
    const w = Math.min(460, W - 40), h = Math.min(190, H * 0.34), x = (W - w) / 2, y = Math.min(H * 0.47, H - h - 150), px = x + 14, pw = w - 28, py = y + 32, ph = h - 64;
    panel(c, x, y, w, h, `${this.name} · ${Math.max(0, Math.ceil(this.kalan))} sn`);
    const g = c.createLinearGradient(0, py, 0, py + ph); g.addColorStop(0, '#2fa3b5'); g.addColorStop(1, '#14506e');
    c.fillStyle = g; rr(c, px, py, pw, ph, 10);
    const nx = px + this.ax * pw, nw = this.ag * pw;
    c.fillStyle = 'rgba(246,234,208,0.16)'; rr(c, nx, py + 2, nw, ph - 4, 8);
    c.strokeStyle = 'rgba(246,234,208,0.5)'; c.lineWidth = 1; c.beginPath(); // örgü
    for (let k = 1; k * 13 < nw; k++) { c.moveTo(nx + k * 13, py + 3); c.lineTo(nx + k * 13, py + ph - 3); }
    for (let k = 1; k * 13 < ph; k++) { c.moveTo(nx + 2, py + k * 13); c.lineTo(nx + nw - 2, py + k * 13); }
    c.stroke(); c.strokeStyle = '#f6ead0'; rrStroke(c, nx, py + 2, nw, ph - 4, 8, 2.5);
    for (const q of this.b) {
      const fx = px + q.x * pw, fy = py + 10 + q.y * (ph - 20) + Math.sin(t * 3 + q.faz) * 2, d = (q.tut ? this.av : q.v) < 0 ? -1 : 1;
      c.fillStyle = q.tut ? '#7ed957' : '#ffb35c';
      c.beginPath(); c.ellipse(fx, fy, 10, 5.5, 0, 0, 7); c.fill();
      c.beginPath(); c.moveTo(fx - d * 8, fy); c.lineTo(fx - d * 15, fy - 5); c.lineTo(fx - d * 15, fy + 5); c.closePath(); c.fill();
      c.fillStyle = '#0b2433'; c.beginPath(); c.arc(fx + d * 5.5, fy - 1, 1.3, 0, 7); c.fill();
      if (!q.tut && q.m > 0.02) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(fx, fy, 12, -Math.PI / 2, -Math.PI / 2 + q.m * Math.PI * 2); c.stroke(); }
    }
    tensionMeter(c, px, y + h - 12, pw * 0.62, this.kalan / SURE, '', '#7fe0ff');
    badge(c, x + w - 62, y + h - 14, `${this.adet} / ${ADET} BALIK`, this.adet >= EN_AZ ? 'rgba(126,217,87,0.28)' : 'rgba(255,201,60,0.25)', this.adet >= EN_AZ ? '#c8ffb0' : '#ffe3a0');
  }
}
