import { INPUT_LAG, agility, badge, clamp, need, panel, progressBar, speed, steppedUpdate, tensionMeter, tight, type MgParams, type Minigame } from './shared';

/** Ritim: dönen ibre yeşil dilime gelince tıkla. */
export class RhythmGame implements Minigame {
  name = 'Ritim'; get activeName() { return this.name; }
  hint = 'İbre yeşil dilime gelince tıkla';
  progress = 0; clean = true; done: Minigame['done'] = null; loseText = 'Ritmi kaçırdın, balık kurtuldu.';
  private a = 0; private dirn = 1; private target = 2; private misses = 0; private flash = 0; private flashOk = true;
  private width: number; private N: number; private maxMiss: number;
  constructor(private p: MgParams) {
    this.width = clamp(0.95 * tight(p), 0.42, 1.2);
    this.N = Math.round((4 + Math.max(0, p.diff) * 1.5) * need(p) / Math.sqrt(speed(p)));
    this.maxMiss = 3 + Math.floor(p.line / 5);
  }
  get fight() {
    const timing = clamp(1 - Math.abs(this.angleDiff()) / Math.PI, 0, 1);
    return {
      tension: clamp(this.misses / this.maxMiss * 0.6 + (1 - timing) * 0.4, 0, 1),
      direction: Math.sin(this.a),
      surge: Math.abs(Math.sin(this.a)),
    };
  }
  /** Vuruş toleransı (rad): yeşil dilimin her iki ucuna eklenir; çizim de aynısını gösterir. */
  private get half() { return this.width / 2 + 0.08; }
  private angleDiff(a = this.a) {
    let d = (a - this.target) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  update(dt: number, inp: Parameters<Minigame['update']>[1], sfx: Parameters<Minigame['update']>[2]) {
    steppedUpdate(dt, inp, () => this.done !== null, (s, sub) => {
      const rate = 2.5 * agility(this.p);
      this.a += this.dirn * rate * s;
      this.flash = Math.max(0, this.flash - s * 3);
      if (!sub.tap) return;
      this.flash = 1;
      const aSeen = this.a - this.dirn * rate * ((sub.tapAge ?? 0) + INPUT_LAG);
      if (Math.abs(this.angleDiff()) < this.half || Math.abs(this.angleDiff(aSeen)) < this.half) {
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
    const inZone = Math.abs(this.angleDiff()) < this.half;
    c.strokeStyle = this.flash > 0 ? (this.flashOk ? '#c8ffb0' : '#e94f37') : inZone ? '#b8ff99' : '#7ed957';
    c.lineWidth = inZone ? 24 : 20;
    c.beginPath(); c.arc(cx, cy, R, this.target - this.half, this.target + this.half); c.stroke();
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
