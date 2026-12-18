import { GRACE, INPUT_LAG, agility, badge, clamp, need, panel, progressBar, rr, rrStroke, speed, steppedUpdate, tensionMeter, tight, type MgParams, type Minigame } from './shared';

type Phase = 'pull' | 'warn' | 'run' | 'counter';

/** Koşu & Çekiş: koşarken bırak, yorulunca çek, nefesinde kritik vur. */
export class ExhaustGame implements Minigame {
  name = 'Koşu & Çekiş'; get activeName() { return this.name; }
  hint = 'Yeşilde basılı tut: çek · Kırmızıda bırak · Altında tıkla';
  progress = 0.12; clean = true; done: Minigame['done'] = null;
  loseText = 'Balığı çekmedin: uzaklaşıp kurtuldu.';
  private phase: Phase = 'pull';
  private phaseT: number;
  private tension = 0;
  private badHold = 0;
  private flash = 0;
  private tickT = 0;
  private readonly tol: number;

  constructor(private p: MgParams) {
    this.tol = 1 + p.line * 0.08;
    this.phaseT = clamp(1.5 / Math.sqrt(agility(p)), 0.95, 1.85);
  }
  get fight() {
    const surge = this.phase === 'run' ? 1 : this.phase === 'warn' ? 0.75 : this.phase === 'counter' ? 0.55 : 0.2;
    return { tension: this.tension, direction: this.phase === 'run' ? 1 : this.phase === 'pull' ? -0.35 : 0, surge };
  }

  private counterHit(sfx: (n: string) => void) {
    this.progress += (0.18 * speed(this.p)) / need(this.p);
    this.tension = Math.max(0, this.tension - 0.25);
    this.flash = 1;
    this.phase = 'pull';
    this.phaseT = clamp((1.35 + Math.random() * 0.85) / Math.sqrt(agility(this.p)) * Math.max(0.85, this.p.easy), 0.9, 2.3);
    sfx('hit');
  }

  update(dt: number, inp: Parameters<Minigame['update']>[1], sfx: Parameters<Minigame['update']>[2]) {
    const ag = agility(this.p);
    steppedUpdate(dt, inp, () => this.done !== null, (s, sub) => {
      this.flash = Math.max(0, this.flash - s * 3);
      if (this.phase === 'pull') {
        this.phaseT -= s;
        if (sub.held) {
          this.progress += (0.34 * speed(this.p) / need(this.p)) * s;
          this.tension = Math.max(0, this.tension - 0.55 * s);
        } else {
          this.progress -= 0.08 * (1 - this.p.line * 0.02) * s;
          this.tension = Math.max(0, this.tension - 0.95 * s);
        }
        if (this.phaseT <= 0) {
          this.phase = 'warn';
          this.phaseT = clamp(0.58 * Math.sqrt(tight(this.p)), 0.36, 0.70);
          sfx('tick');
        }
      } else if (this.phase === 'warn') {
        this.phaseT -= s;
        this.tension = sub.held
          ? Math.min(0.95, this.tension + (0.15 / this.tol) * s)
          : Math.max(0, this.tension - 0.7 * s);
        if (this.phaseT <= 0) {
          this.phase = 'run';
          this.phaseT = clamp((0.95 + Math.random() * 0.70) * Math.min(1.45, ag), 0.85, 2.15);
          this.tickT = 0;
          sfx('splash');
        }
      } else if (this.phase === 'run') {
        this.phaseT -= s;
        // sayaç evresine INPUT_LAG kala gelen tık, hatalı basılı tutma değil sayaç sayılır
        if (sub.tap && this.phaseT <= INPUT_LAG) { this.phaseT = 0; this.counterHit(sfx); }
        else if (sub.held) {
          this.tension += (1.15 * ag / this.tol) * s;
          this.badHold += s;
          if (this.badHold > 0.25) this.clean = false;
          if (this.tension > 0.6) {
            this.tickT += s;
            if (Math.floor(this.tickT * 8) !== Math.floor((this.tickT - s) * 8)) sfx('tick');
          } else this.tickT = 0;
          if (this.tension >= 1) {
            this.done = 'lose';
            this.loseText = 'Balık koşarken çektin: misina koptu!';
          }
        } else {
          this.tension = Math.max(0, this.tension - 0.85 * s);
          this.progress = Math.max(0.02, this.progress - 0.04 * s);
        }
        if (!this.done && this.phase === 'run' && this.phaseT <= 0) {
          this.phase = 'counter';
          this.phaseT = clamp(0.85 * Math.sqrt(tight(this.p)), 0.65, 1.0);
          sfx('pop');
        }
      } else {
        this.phaseT -= s;
        if (sub.tap) this.counterHit(sfx);
        else if (this.phaseT <= -GRACE) {
          this.phase = 'pull';
          this.phaseT = clamp((1.35 + Math.random() * 0.85) / Math.sqrt(ag) * Math.max(0.85, this.p.easy), 0.9, 2.3);
        }
      }
      if (this.progress >= 1) this.done = 'win';
      else if (this.progress <= 0 && !this.done) this.done = 'lose';
    });
  }

  draw(c: CanvasRenderingContext2D, W: number, H: number, t: number, thumb: HTMLImageElement | null) {
    const bw = Math.min(230, W * 0.42), bh = Math.min(270, H * 0.55);
    const cx = W / 2 + Math.min(260, W * 0.3), cy = H / 2;
    const x = cx - bw / 2, y = cy - bh / 2;
    panel(c, x - 14, y - 20, bw + 50, bh + 44, this.name);
    const colors = { pull: '#4b9c3f', warn: '#b67a17', run: '#ad3e36', counter: '#b58a25' };
    const labels = { pull: 'ÇEK! (BASILI TUT)', warn: 'UYARI · BIRAK!', run: 'KOŞUYOR · BIRAK!', counter: '★ ŞİMDİ TIKLA! (+KRİTİK)' };
    badge(c, cx, y + 22, labels[this.phase], colors[this.phase], '#fff');
    const arenaY = y + 48, arenaH = bh * 0.52, arenaW = bw * 0.76, arenaX = cx - arenaW / 2;
    c.fillStyle = '#123b50'; rr(c, arenaX, arenaY, arenaW, arenaH, 12);
    const shake = this.phase === 'run' ? Math.sin(t * 48) * 5 : 0;
    const fishX = cx + shake + (this.phase === 'pull' ? -arenaW * 0.18 : this.phase === 'run' ? arenaW * 0.18 : 0);
    const fishY = arenaY + arenaH / 2;
    if (thumb?.complete) c.drawImage(thumb, fishX - 36, fishY - 23, 72, 46);
    else { c.fillStyle = '#ffc93c'; c.beginPath(); c.ellipse(fishX, fishY, 20, 10, 0, 0, Math.PI * 2); c.fill(); }
    if (this.phase === 'counter') {
      c.strokeStyle = `rgba(255,201,60,${0.35 + this.phaseT * 0.5})`;
      c.lineWidth = 4;
      c.beginPath(); c.arc(fishX, fishY, 24 + (1 - clamp(this.phaseT, 0, 1)) * 30, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#ffc93c'; rr(c, arenaX + 8, arenaY + arenaH - 12, (arenaW - 16) * clamp(this.phaseT, 0, 1), 5, 2);
    }
    if (this.phase === 'warn') {
      c.strokeStyle = `rgba(255,201,60,${0.55 + Math.sin(t * 18) * 0.35})`;
      c.lineWidth = 3; rrStroke(c, x - 5, y - 5, bw + 32, bh + 14, 14, 3);
    } else if (this.phase === 'run') {
      c.fillStyle = 'rgba(233,79,55,0.12)'; rr(c, x - 5, y - 5, bw + 32, bh + 14, 14);
    } else if (this.phase === 'counter' || this.flash > 0) {
      c.strokeStyle = `rgba(255,201,60,${this.phase === 'counter' ? 0.7 : this.flash})`;
      c.lineWidth = 3; rrStroke(c, x - 5, y - 5, bw + 32, bh + 14, 14, 3);
    }
    const meterY = arenaY + arenaH + 31;
    tensionMeter(c, x + 7, meterY, bw - 14, this.tension, `MİSİNA GERİLİMİ %${Math.round(this.tension * 100)}`, this.tension > 0.75 ? '#e94f37' : '#ffc93c');
    c.strokeStyle = 'rgba(233,79,55,0.9)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(x + 7 + (bw - 14) * 0.75, meterY); c.lineTo(x + 7 + (bw - 14) * 0.75, meterY + 9); c.stroke();
    progressBar(c, x + bw + 8, y + 35, bh - 20, this.progress);
  }
}
