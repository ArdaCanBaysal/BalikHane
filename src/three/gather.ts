import * as THREE from 'three';
import { audio } from '../audio';
import { GATHER } from '../data/balance';
import { agacEtki, takili, gatherClicks, spotLife, spotRadius } from '../game/logic';
import type { Game } from '../game/state';
import { A, getG } from '../game/store';
import { gatherYield } from '../game/gatherYield';
import { logEvent } from '../game/telemetry';
import type { GatherSpot, Node3, Scenery } from './scenery';

type BurstFn = (kind: number, at: THREE.Vector3, count: number, spread: number, up: number) => void;
export type GatherTime = { kind: 'wood' | 'stone'; sec: number; hits: number };

const scratch = new THREE.Vector3();
const clamp = THREE.MathUtils.clamp;

export interface HudRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Ekrandaki HUD panelleri, dokunmatik düğmeler ve mini harita için kaçınma dikdörtgenlerini döndürür. */
export function getHudAvoidRects(W: number, H: number): HudRect[] {
  const rects: HudRect[] = [
    { left: Math.max(0, W - 144), top: Math.max(0, H - 172), right: W - 12, bottom: H - 40 },
  ];
  if (typeof document !== 'undefined') {
    const gameEl = document.querySelector('.game');
    const base = gameEl?.getBoundingClientRect();
    const ox = base?.left ?? 0;
    const oy = base?.top ?? 0;
    const nodes = document.querySelectorAll('.game > .hud, .game > .prompts, .game > .touch-controls');
    nodes.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        rects.push({
          left: r.left - ox,
          top: r.top - oy,
          right: r.right - ox,
          bottom: r.bottom - oy,
        });
      }
    });
    return rects;
  }
  rects.push(
    { left: 0, top: 0, right: W, bottom: 135 },
    { left: Math.max(0, W - 210), top: 0, right: W, bottom: 220 },
    { left: 0, top: Math.max(0, H - 96), right: W, bottom: H },
  );
  return rects;
}

/** Verilen 2B merkez noktasını HUD dikdörtgenlerinin ve ekran kenarlarının dışına iter. */
export function avoidHud(
  x: number,
  y: number,
  padX: number,
  padY: number,
  W: number,
  H: number,
  rects: HudRect[],
): { x: number; y: number } {
  const minX = padX + 4;
  const maxX = Math.max(minX, W - padX - 4);
  const minY = padY + 4;
  const maxY = Math.max(minY, H - padY - 4);
  let cx = clamp(x, minX, maxX);
  let cy = clamp(y, minY, maxY);

  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const r of rects) {
      const l = r.left - padX;
      const ri = r.right + padX;
      const t = r.top - padY;
      const b = r.bottom + padY;
      if (cx > l && cx < ri && cy > t && cy < b) {
        const candidates: { nx: number; ny: number; d: number }[] = [];
        if (l >= minX) candidates.push({ nx: l, ny: cy, d: Math.abs(cx - l) });
        if (ri <= maxX) candidates.push({ nx: ri, ny: cy, d: Math.abs(ri - cx) });
        if (t >= minY) candidates.push({ nx: cx, ny: t, d: Math.abs(cy - t) });
        if (b <= maxY) candidates.push({ nx: cx, ny: b, d: Math.abs(b - cy) });
        if (candidates.length > 0) {
          candidates.sort((a, other) => a.d - other.d);
          cx = candidates[0].nx;
          cy = candidates[0].ny;
          moved = true;
        }
      }
    }
    if (!moved) break;
  }
  return { x: clamp(cx, minX, maxX), y: clamp(cy, minY, maxY) };
}

function refreshGold(n: Node3, kind: 'wood' | 'stone') {
  n.gold = Math.random() < GATHER.goldChance * (1 + agacEtki(getG(), kind === 'wood' ? 'altinAgac' : 'altinKaya'));
  n.goldMarker.visible = n.gold;
}

function makeSpot(n: Node3, kind: 'wood' | 'stone', g: Game, excludeIdx = -1): GatherSpot {
  const life = spotLife(g, kind);
  const s = n.base;
  let best = { dx: 0, dy: kind === 'wood' ? 1.1 * s : 0.2 * s, dz: 0 };
  let bestDist = -1;
  for (let i = 0; i < 32; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = (0.22 + Math.random() * 0.35) * s;
    const dx = Math.cos(a) * r;
    const dz = Math.sin(a) * r;
    const dy = kind === 'wood'
      ? (0.55 + Math.random() * 1.25) * s
      : (-0.2 + Math.random() * 0.72) * s;
    let minD = 1e9;
    for (let j = 0; j < n.spots.length; j++) {
      if (j === excludeIdx) continue;
      const o = n.spots[j];
      const d = Math.hypot(dx - o.dx, dy - o.dy, dz - o.dz);
      if (d < minD) minD = d;
    }
    if (minD > bestDist) {
      bestDist = minD;
      best = { dx, dy, dz };
      if (minD >= 0.7 * s) break;
    }
  }
  return { ...best, left: life, life };
}

export function ensureSpots(n: Node3, kind: 'wood' | 'stone', g: Game) {
  while (n.spots.length < GATHER.spotCount) {
    n.spots.push(makeSpot(n, kind, g));
  }
}

export function finishGatherNode(
  n: Node3,
  kind: 'wood' | 'stone',
  time: number,
  gatherTimes: GatherTime[],
  fx: { burst: BurstFn; float: (text: string, color: string, scale?: number) => void },
) {
  const sec = n.t0 >= 0 ? time - n.t0 : 0;
  gatherTimes.push({ kind, sec, hits: n.hits });
  logEvent('gather', { kind, sec: +sec.toFixed(1), hits: n.hits, tool: getG().knife.tool, gold: n.gold });
  if (gatherTimes.length > 50) gatherTimes.shift();
  n.hp = 0; n.hits = 0; n.t0 = -1; n.spots.length = 0; n.cd = 0;
  n.fall = 0.001;
  const g = getG();
  const devir = kind === 'wood' && takili(g, 'devrilen') && Math.random() < 0.3;
  const amount = gatherYield(g.knife.tool, n.gold, kind, g.meta.trait) * (devir ? 2 : 1);
  if (devir) fx.float('🌲 Komşusunu da devirdi!', '#b8f08a', 1.05);
  A.gather(kind, amount);
  fx.float(n.gold ? `✨ ALTIN +${amount} ${kind === 'wood' ? 'odun' : 'taş'}` : kind === 'wood' ? `+${amount} odun 🪵` : `+${amount} taş 🪨`, '#ffe9a8');
  audio.play(kind === 'wood' ? 'fell' : 'rock-break');
  audio.play('pop');
  if (kind === 'stone') fx.burst(2, new THREE.Vector3(n.x, 0.8, n.z), 14, 5, 4);
}

function spotWorldPos(n: Node3, s: GatherSpot, out: THREE.Vector3): THREE.Vector3 {
  return out.set(n.obj.position.x + s.dx, n.obj.position.y + s.dy, n.obj.position.z + s.dz);
}

function projectSpot(
  n: Node3,
  s: GatherSpot,
  camera: THREE.Camera,
  W: number,
  H: number,
  r: number,
  rects: HudRect[],
) {
  const p = spotWorldPos(n, s, scratch).project(camera);
  if (p.z < -1 || p.z > 1) return null;
  const rawX = (p.x * 0.5 + 0.5) * W;
  const rawY = (-p.y * 0.5 + 0.5) * H;
  return avoidHud(rawX, rawY, r + 6, r + 6, W, H, rects);
}

export function clickGatherNode(
  n: Node3,
  kind: 'wood' | 'stone',
  clickX: number,
  clickY: number,
  W: number,
  H: number,
  camera: THREE.Camera,
  time: number,
  fx: { swing: () => void; burst: BurstFn; float: (text: string, color: string, scale?: number) => void },
): 'hit' | 'miss' | 'finished' {
  if (n.fall > 0) return 'miss';
  const g = getG();
  ensureSpots(n, kind, g);
  const r = spotRadius(g, kind);
  const rects = getHudAvoidRects(W, H);
  let hitIdx = -1;
  let bestD = r;
  for (let i = 0; i < n.spots.length; i++) {
    const sp = projectSpot(n, n.spots[i], camera, W, H, r, rects);
    if (!sp) continue;
    const d = Math.hypot(clickX - sp.x, clickY - sp.y);
    if (d <= bestD) {
      bestD = d;
      hitIdx = i;
    }
  }
  if (hitIdx < 0) return 'miss';

  const hitSpot = n.spots[hitIdx];
  const at = spotWorldPos(n, hitSpot, new THREE.Vector3());
  n.spots[hitIdx] = makeSpot(n, kind, g, hitIdx);

  if (n.t0 < 0) n.t0 = time;
  const cift = takili(g, kind === 'wood' ? 'tekVurus' : 'catlak') && Math.random() < 0.25;
  n.hp += cift ? 2 : 1;
  n.hits += 1;
  n.shake = 1;
  fx.swing();
  audio.play(kind === 'wood' ? 'chop' : 'mine');
  fx.burst(kind === 'wood' ? 1 : 2, at, 6, 3, 3);
  fx.float(cift ? '💥 +2' : '+1', kind === 'wood' ? '#ffd34d' : '#cfe8ff', 0.85);
  return n.hp >= gatherClicks(g, kind) - 1e-6 ? 'finished' : 'hit';
}

export function updateGatherNodes(sc: Scenery, dt: number, paused: boolean, burst: BurstFn) {
  const g = getG();
  const stepSpots = (n: Node3, kind: 'wood' | 'stone') => {
    if (paused || n.fall > 0 || n.spots.length === 0) return;
    for (let i = 0; i < n.spots.length; i++) {
      n.spots[i].left -= dt;
      if (n.spots[i].left <= 0) {
        n.spots[i] = makeSpot(n, kind, g, i);
      }
    }
  };

  for (const n of sc.trees) {
    n.cd = Math.max(0, n.cd - dt);
    stepSpots(n, 'wood');
    if (n.fall > 0) {
      n.fall += dt / 0.7;
      const o = n.obj;
      if (n.fall < 1) { o.rotation.z = -Math.pow(n.fall, 2.2) * 1.45; }
      else if (n.fall < 1.6) { o.visible = false; o.rotation.z = 0; }
      else if (n.fall < 2.4) { o.visible = true; o.scale.setScalar(n.base * (0.2 + 0.8 * (n.fall - 1.6) / 0.8)); }
      else { n.fall = 0; o.visible = true; o.scale.setScalar(n.base); o.rotation.z = 0; refreshGold(n, 'wood'); }
      if (n.fall >= 1 && n.fall - dt / 0.7 < 1) burst(1, scratch.set(n.x, 0.4, n.z), 10, 5, 2);
      continue;
    }
    if (n.shake <= 0) continue;
    n.shake = Math.max(0, n.shake - dt * 4);
    n.obj.rotation.z = Math.sin(n.shake * 22) * 0.05 * n.shake;
  }

  for (const n of sc.stones) {
    n.cd = Math.max(0, n.cd - dt);
    stepSpots(n, 'stone');
    if (n.fall > 0) {
      n.fall += dt / 0.9;
      const k = n.fall < 0.35 ? 1 - 0.45 * (n.fall / 0.35) : n.fall < 1 ? 0.55 + 0.45 * ((n.fall - 0.35) / 0.65) : 1;
      n.obj.scale.setScalar(n.base * k);
      if (n.fall >= 1) { n.fall = 0; n.obj.scale.setScalar(n.base); refreshGold(n, 'stone'); }
    }
    if (n.shake <= 0) continue;
    n.shake = Math.max(0, n.shake - dt * 4);
    n.obj.rotation.z = Math.sin(n.shake * 22) * 0.05 * n.shake;
  }
}

export function drawGatherOverlay(
  c: CanvasRenderingContext2D,
  W: number,
  H: number,
  camera: THREE.Camera,
  n: Node3,
  kind: 'wood' | 'stone',
  g: Game,
  locked: boolean,
) {
  ensureSpots(n, kind, g);
  const p = scratch.set(n.x, kind === 'wood' ? 1.1 * n.base : 0.9, n.z).project(camera);
  const onScreen = p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1;
  const sx = (p.x * 0.5 + 0.5) * W;
  const sy = (-p.y * 0.5 + 0.5) * H;

  const r = spotRadius(g, kind);
  const rects = getHudAvoidRects(W, H);
  const need = gatherClicks(g, kind);
  const k = Math.max(0, Math.min(1, n.hp / need));
  const rawBx = onScreen ? sx - 34 : W / 2 - 34;
  const rawBy = onScreen ? sy - 64 : H * 0.6;
  const barPos = avoidHud(rawBx + 34, rawBy + 3, 38, 8, W, H, rects);
  const bx = barPos.x - 34;
  const by = barPos.y - 3;
  c.fillStyle = 'rgba(8,30,44,0.75)';
  c.beginPath(); c.roundRect(bx - 2, by - 2, 72, 10, 5); c.fill();
  c.fillStyle = kind === 'wood' ? '#c98a4b' : '#b9c2c9';
  c.beginPath(); c.roundRect(bx, by, 68 * k, 6, 3); c.fill();

  const fill = kind === 'wood' ? 'rgba(255,211,77,0.30)' : 'rgba(130,220,255,0.28)';
  const stroke = kind === 'wood' ? '#ffd34d' : '#8ae0ff';
  for (const s of n.spots) {
    const sp = projectSpot(n, s, camera, W, H, r, rects);
    if (!sp) continue;
    const left = Math.max(0, Math.min(1, s.left / s.life));
    c.beginPath(); c.arc(sp.x, sp.y, r, 0, Math.PI * 2);
    c.fillStyle = fill; c.fill();
    c.lineWidth = 2.5; c.strokeStyle = stroke; c.stroke();
    c.beginPath(); c.arc(sp.x, sp.y, 3.5, 0, Math.PI * 2);
    c.fillStyle = '#fff'; c.fill();
    c.beginPath(); c.arc(sp.x, sp.y, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
    c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke();
  }

  if (locked) {
    const ax = W / 2, ay = H / 2;
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath();
    c.arc(ax, ay, 7, 0, Math.PI * 2);
    c.moveTo(ax - 12, ay); c.lineTo(ax - 4, ay); c.moveTo(ax + 4, ay); c.lineTo(ax + 12, ay);
    c.moveTo(ax, ay - 12); c.lineTo(ax, ay - 4); c.moveTo(ax, ay + 4); c.lineTo(ax, ay + 12);
    c.stroke();
  }
}
