/** tapAge: tıklamanın üzerinden geçen saniye (0..0.2). */
export interface MgInput { held: boolean; tap: boolean; dir: number; tapAge?: number }
/** Ekran/girdi gecikmesi telafisi (s): oyuncu gördüğüne tıklar, simülasyon biraz ileridedir. */
export const INPUT_LAG = 0.06;
/** Pencere sonrası kabul edilen ek süre (s). */
export const GRACE = 0.15;
export interface MgParams {
  /** balık seviyesi − olta seviyesi (0 ve üstü) */
  diff: number; z: number; reel: number; line: number;
  /** >1 kolaylaştırır (sakin kıyı) */
  easy: number; storm: number; boss: boolean; pull?: number;
  /** Yetenek ağacı "Nefes": av bir kez kaybedilmekten döner. */
  nefes?: boolean;
}
export interface FightFeedback { tension: number; direction: number; surge: number }
export interface Minigame {
  name: string; activeName: string; hint: string;
  progress: number; clean: boolean; done: 'win' | 'lose' | null; loseText: string;
  readonly fight: FightFeedback;
  update(dt: number, inp: MgInput, sfx: (n: string) => void): void;
  draw(c: CanvasRenderingContext2D, W: number, H: number, t: number, thumb: HTMLImageElement | null): void;
}

type FishingResult = 'perfect' | 'good' | 'missed';
let perfectStreak = 0;
let lastResult: { kind: FishingResult; streak: number; previousStreak: number; at: number } | null = null;

export function finishMinigame(game: Minigame, sfx: (n: string) => void) {
  const kind: FishingResult = game.done === 'lose' ? 'missed' : game.clean ? 'perfect' : 'good';
  const previousStreak = perfectStreak;
  perfectStreak = kind === 'perfect' ? perfectStreak + 1 : 0;
  lastResult = { kind, streak: perfectStreak, previousStreak, at: Date.now() };
  sfx(`result-${kind}`);
}

export function drawMinigameResult(c: CanvasRenderingContext2D, W: number, H: number) {
  if (!lastResult) return;
  const age = (Date.now() - lastResult.at) / 1000;
  if (age >= 1.35) { lastResult = null; return; }
  const colors = {
    perfect: { color: '#7ed957', title: 'MÜKEMMEL!', icon: '★' },
    good: { color: '#ffc93c', title: 'İYİ AV', icon: '✓' },
    missed: { color: '#e94f37', title: 'KAÇTI!', icon: '×' },
  };
  const style = colors[lastResult.kind];
  if (age < 0.24) {
    c.fillStyle = `${style.color}${Math.round((1 - age / 0.24) * 32).toString(16).padStart(2, '0')}`;
    c.fillRect(0, 0, W, H);
  }
  const alpha = Math.min(1, age * 8, (1.35 - age) * 5);
  const w = Math.min(360, W - 32), h = 82, x = (W - w) / 2, y = H * 0.39;
  c.save();
  c.globalAlpha = Math.max(0, alpha);
  c.fillStyle = 'rgba(8,30,44,0.94)';
  c.beginPath(); c.roundRect(x, y, w, h, 16); c.fill();
  c.strokeStyle = style.color; c.lineWidth = 2.5;
  c.beginPath(); c.roundRect(x, y, w, h, 16); c.stroke();
  c.fillStyle = style.color; c.font = '900 30px system-ui'; c.textAlign = 'center';
  c.fillText(style.icon, x + 36, y + 42);
  c.fillStyle = '#fff'; c.font = '900 19px system-ui';
  c.fillText(style.title, W / 2, y + 34);
  c.fillStyle = '#dcecf5'; c.font = '700 12px system-ui';
  const streak = lastResult.kind === 'perfect'
    ? `MÜKEMMEL SERİ ×${lastResult.streak}`
    : lastResult.previousStreak > 0 ? `MÜKEMMEL SERİ BOZULDU · ×${lastResult.previousStreak}` : 'MÜKEMMEL SERİ · 0';
  c.fillText(streak, W / 2, y + 62);
  c.restore();
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const FIXED_STEP = 1 / 120;

/** Girdiyi ve fiziği kare hızından bağımsız sabit alt adımlarla yürütür. */
export function steppedUpdate(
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
    step(s, { held: inp.held || pulse > 0, tap: first && inp.tap, dir: first ? inp.dir : 0, tapAge: first ? inp.tapAge ?? 0 : 0 });
    rem -= s;
    if (pulse > 0) pulse = Math.max(0, pulse - s);
    first = false;
  }
}
/** Yeşil bölge daralması: +1'de %30, +2'de yarı; makara daralmayı azaltır. */
export const tight = (p: MgParams) => {
  const base = p.diff <= 0 ? 1 : p.diff === 1 ? 0.7 : p.diff === 2 ? 0.5 : Math.max(0.28, 0.5 - (p.diff - 2) * 0.08);
  return (1 - (1 - base) * (1 - (p.reel / 20) * 0.6)) * p.easy;
};
export const agility = (p: MgParams) => (1 + Math.max(0, p.diff) * 0.22 + (p.z >= 2 ? 0.25 : 0) + p.storm * 0.35 + (p.boss ? 0.3 : 0)) * (p.pull ?? 1);
export const need = (p: MgParams) => [1, 1.15, 1.5, 1.4][p.z] * (p.boss ? 1.2 : 1);
export const speed = (p: MgParams) => 1 + p.reel * 0.04;

export function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) { c.beginPath(); c.roundRect(x, y, w, Math.max(0, h), r); c.fill(); }
export function rrStroke(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, lw = 2) {
  c.lineWidth = lw; c.beginPath(); c.roundRect(x, y, w, Math.max(0, h), r); c.stroke();
}
export function progressBar(c: CanvasRenderingContext2D, x: number, y: number, h: number, p: number) {
  c.fillStyle = '#0b2433'; rr(c, x, y, 18, h, 7);
  const v = clamp(p, 0, 1);
  c.fillStyle = v > 0.6 ? '#7ed957' : v > 0.25 ? '#ffc93c' : '#e94f37';
  rr(c, x + 2, y + 2 + (h - 4) * (1 - v), 14, (h - 4) * v, 5);
  c.strokeStyle = 'rgba(255,255,255,0.22)'; rrStroke(c, x, y, 18, h, 7, 1.5);
  c.fillStyle = '#dcecf5'; c.font = '700 11px system-ui'; c.textAlign = 'center';
  c.fillText(`${Math.round(v * 100)}%`, x + 9, y + h + 14);
}
export function tensionMeter(c: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number, label: string, col = '#e94f37') {
  const v = clamp(ratio, 0, 1);
  c.fillStyle = '#0b2433'; rr(c, x, y, w, 8, 4);
  if (v > 0) { c.fillStyle = col; rr(c, x, y, w * v, 8, 4); }
  c.fillStyle = v > 0.65 ? '#ffb3a7' : '#9fc3d4'; c.font = '700 10px system-ui'; c.textAlign = 'center';
  c.fillText(label, x + w / 2, y - 4);
}
export function badge(c: CanvasRenderingContext2D, cx: number, cy: number, text: string, bg: string, fg = '#fff') {
  c.font = '800 11px system-ui';
  const w = c.measureText(text).width + 16;
  c.fillStyle = bg; rr(c, cx - w / 2, cy - 10, w, 20, 10);
  c.fillStyle = fg; c.textAlign = 'center'; c.fillText(text, cx, cy + 4);
}
export function panel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title: string) {
  c.fillStyle = 'rgba(8,30,44,0.88)'; rr(c, x, y, w, h, 16);
  c.strokeStyle = 'rgba(159,195,212,0.25)'; rrStroke(c, x, y, w, h, 16, 1.5);
  c.fillStyle = '#9fc3d4'; c.font = '700 13px system-ui'; c.textAlign = 'center';
  c.fillText(title.toUpperCase(), x + w / 2, y + 20);
}
