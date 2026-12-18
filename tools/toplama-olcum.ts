// Elle odun/taş toplama süresi modeli: 4 nokta tıklamalı toplama (gatherClicks, spotLife, spotRadius)
// insan benzeri zamanlamayla oynatır. Dengeyi ayarlamak için yaklaşık ölçümdür.
// Çalıştır: npx tsx tools/toplama-olcum.ts
import { gatherClicks, spotLife, spotRadius } from '../src/game/logic';
import { freshGame, type Game } from '../src/game/state';

const R = (a: number, b: number) => a + Math.random() * (b - a);
type Skill = { name: string; clickDelay: [number, number]; aimHit: number };
const SKILLS: Skill[] = [
  { name: 'iyi', clickDelay: [0.42, 0.62], aimHit: 0.94 },
  { name: 'orta', clickDelay: [0.58, 0.85], aimHit: 0.84 },
];

function gatherNode(g: Game, kind: 'wood' | 'stone', s: Skill) {
  const need = gatherClicks(g, kind);
  const baseR = spotRadius(freshGame(), kind);
  const pHit = Math.min(0.98, s.aimHit * (spotRadius(g, kind) / baseR) ** 0.35);
  let t = 0, hp = 0, clicks = 0;
  while (hp < need - 1e-6) {
    t += R(...s.clickDelay);
    clicks++;
    if (Math.random() < pHit) hp += 1;
  }
  return { t, clicks, life: spotLife(g, kind) };
}

const avg = (f: () => number, n = 4000) => { let s = 0; for (let i = 0; i < n; i++) s += f(); return s / n; };
for (const tool of [0, 5, 10, 15]) {
  const g = freshGame(); g.knife.tool = tool;
  const line = SKILLS.map((s) => `${s.name}: odun ${avg(() => gatherNode(g, 'wood', s).t).toFixed(1)} sn (${avg(() => gatherNode(g, 'wood', s).clicks).toFixed(1)} tık), taş ${avg(() => gatherNode(g, 'stone', s).t).toFixed(1)} sn (${avg(() => gatherNode(g, 'stone', s).clicks).toFixed(1)} tık)`).join(' | ');
  console.log(`Alet ${String(tool).padStart(2)} · ihtiyaç odun ${gatherClicks(g, 'wood')} taş ${gatherClicks(g, 'stone')} · ömür ${spotLife(g, 'wood').toFixed(1)}/${spotLife(g, 'stone').toFixed(1)} sn · ${line}`);
}
