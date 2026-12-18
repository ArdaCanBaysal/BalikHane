// Elle odun/taş toplama süresi modeli: oyunun gerçek formüllerini (gatherClicks, swingPower, zayıf nokta/çatlak süreleri)
// insan benzeri zamanlamayla oynatır. Gerçek fareyle oynanış değildir; dengeyi ayarlamak için yaklaşık ölçümdür.
// Çalıştır: npx tsx tools/toplama-olcum.ts
import { GATHER } from '../src/data/balance';
import { crackLife, crackRadius, gatherClicks, swingPower, weakSpotOn } from '../src/game/logic';
import { freshGame, type Game } from '../src/game/state';

const R = (a: number, b: number) => a + Math.random() * (b - a);
type Skill = { name: string; dist: [number, number]; speed: [number, number]; react: [number, number]; aim: [number, number]; aimHit: number; drag: [number, number] };
const SKILLS: Skill[] = [
  { name: 'iyi', dist: [95, 140], speed: [850, 1300], react: [0.08, 0.18], aim: [0.3, 0.5], aimHit: 0.9, drag: [0.12, 0.18] },
  { name: 'orta', dist: [55, 120], speed: [450, 1050], react: [0.15, 0.3], aim: [0.4, 0.75], aimHit: 0.7, drag: [0.15, 0.25] },
];

function wood(g: Game, s: Skill) {
  const w = GATHER.wood, need = gatherClicks(g, 'wood');
  let t = 0, hp = 0, weak = -R(...w.weakOff), swings = 0;
  const advance = (dt: number) => {
    let left = dt;
    while (left > 0) {
      const step = Math.min(0.01, left); left -= step; t += step;
      if (weak > 0) { weak -= step; if (weak <= 0) weak = -R(...w.weakOff); } else { weak += step; if (weak >= 0) weak = weakSpotOn(g); }
    }
  };
  while (hp < need - 1e-6) {
    advance(R(...s.drag)); // basılı tutup aşağı çekiş
    const p = swingPower(R(...s.dist), R(...s.speed));
    const hitWeak = weak > 0;
    if (hitWeak) weak = -R(...w.weakOff);
    hp += p * (hitWeak ? w.weakMult : 1); swings++;
    if (hp >= need - 1e-6) break;
    advance(w.cooldown + R(...s.react));
  }
  return { t, swings };
}

function stone(g: Game, s: Skill) {
  const st = GATHER.stone, need = gatherClicks(g, 'stone');
  // isabet olasılığı: alet seviyesi çatlak yarıçapını büyüttükçe artar
  const pHit = Math.min(0.97, s.aimHit * (crackRadius(g) / st.crackR) ** 0.5);
  let t = 0, hp = 0, clicks = 0;
  while (hp < need - 1e-6) {
    hp += st.first; clicks++;
    if (hp >= need - 1e-6) break;
    const aim = Math.max(st.cooldown, R(...s.aim));
    if (aim > crackLife(g)) { t += crackLife(g) + R(...s.react); continue; }
    t += aim;
    hp += Math.random() < pHit ? st.crackHit : st.crackMiss; clicks++;
    if (hp >= need - 1e-6) break;
    t += st.cooldown + R(...s.react);
  }
  return { t, clicks };
}

function spam(g: Game) {
  // düz tık / E spamı (ağaç) ve nişansız tık spamı (kaya)
  const w = GATHER.wood, st = GATHER.stone;
  const tw = Math.ceil(gatherClicks(g, 'wood') / w.tap) * (w.cooldown + 0.05);
  let hp = 0, t = 0;
  while (hp < gatherClicks(g, 'stone')) { hp += st.first; if (hp >= gatherClicks(g, 'stone')) break; t += st.cooldown + 0.05; hp += st.crackMiss; t += st.cooldown + 0.05; }
  return { tw, ts: t };
}

const avg = (f: () => number, n = 4000) => { let s = 0; for (let i = 0; i < n; i++) s += f(); return s / n; };
for (const tool of [0, 5, 10, 15]) {
  const g = freshGame(); g.knife.tool = tool;
  const line = SKILLS.map((s) => `${s.name}: odun ${avg(() => wood(g, s).t).toFixed(1)} sn (${avg(() => wood(g, s).swings).toFixed(1)} darbe), taş ${avg(() => stone(g, s).t).toFixed(1)} sn (${avg(() => stone(g, s).clicks).toFixed(1)} tık)`).join(' | ');
  const sp = spam(g);
  console.log(`Alet ${String(tool).padStart(2)} · ihtiyaç odun ${gatherClicks(g, 'wood')} taş ${gatherClicks(g, 'stone')} · ${line} | spam: odun ${sp.tw.toFixed(1)} sn, taş ${sp.ts.toFixed(1)} sn`);
}
