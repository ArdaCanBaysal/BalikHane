import * as THREE from 'three';
import { audio } from '../audio';
import { fishByLevel } from '../data/fish';
import { stockRoom } from '../game/actions';
import { autoRate, clickPower, clicksFor, critChance, rawValue } from '../game/logic';
import { pk } from '../game/state';
import { A, getG } from '../game/store';
import { getUi, setUi, toast } from '../game/ui';
import { disposeFish, makeFish, setScrape, sizeScale } from './fishMesh';
import { BENCHES } from './layout';
import { isSharedGeometry, isSharedMaterial, makeKnife } from './models';
import { cleanFeedback } from './playerFeedback';

type CleaningTarget = { src: 'kova' | 'queue'; key: string };
type SliceState = { active: boolean; dev: number; idx: number };
type Effects = {
  float: (text: string, color: string, scale?: number) => void;
  burst: (kind: number, at: THREE.Vector3, count: number, spread: number, up: number) => void;
};

const SLICE_SHAPES = new Set(['yassi', 'uzun', 'yilan', 'ahtapot', 'kalamar']);

export class Cleaning {
  readonly holder = new THREE.Group();
  private bench = -1;
  private fish: THREE.Group | null = null;
  private knife: THREE.Group | null = null;
  private knifeTier = -1;
  private benchKey = '';
  private current: CleaningTarget | null = null;
  private work = 0;
  private combo = 0;
  private lastClick = -9;
  private tidyBroken = false;
  private autoAcc = 0;
  private shake = 0;
  private slash = 0;
  private slice: SliceState = { active: false, dev: 0, idx: 0 };
  private coords = { ax: 0, ay: 0, bx: 0, by: 0 };

  constructor(private canvas: HTMLCanvasElement, private effects: Effects) {}

  get benchIndex() { return this.bench; }

  enter(i: number) {
    setUi({ mode: 'cleaning', pick: null });
    this.bench = i;
    this.benchKey = '';
    this.work = 0;
    this.holder.position.set(BENCHES[i].x, 1.06, BENCHES[i].z);
    audio.play('click');
  }

  leave() {
    setUi({ mode: 'walk', prompt2: '' });
    this.clearFish();
    if (this.knife) this.knife.visible = false;
    this.benchKey = '';
    this.bench = -1;
    this.current = null;
  }

  reset() {
    this.clearFish();
    this.removeKnife();
    this.knifeTier = -1;
    this.benchKey = '';
    this.bench = -1;
    this.current = null;
    this.work = 0;
    this.combo = 0;
    this.slice.active = false;
  }

  pointerUp() { this.slice.active = false; }

  pointerDown(mouse: { x: number; y: number }, time: number) {
    if (!this.current || !this.fish) return;
    if (this.isSlice()) {
      const line = this.sliceLine();
      if (Math.hypot(mouse.x - line.ax, mouse.y - line.ay) < 55) {
        this.slice.active = true;
        this.slice.dev = 0;
      }
      return;
    }
    this.strike(1, true, 0.75, time);
  }

  pointerMove(mouse: { x: number; y: number }, time: number) {
    if (!this.slice.active) return;
    const line = this.sliceLine(), dx = line.bx - line.ax, dy = line.by - line.ay, len = Math.hypot(dx, dy);
    this.slice.dev = Math.max(this.slice.dev, Math.abs((mouse.x - line.ax) * dy - (mouse.y - line.ay) * dx) / len);
    if (Math.hypot(mouse.x - line.bx, mouse.y - line.by) < 50) {
      this.slice.active = false;
      if (this.slice.dev < 70) {
        this.slice.idx++;
        audio.play('slice');
        this.strike(3, true, 2, time);
      } else {
        this.effects.float('Eğri kesim!', '#ffb3a7');
        audio.play('miss');
      }
    }
  }

  update(dt: number, time: number, held: boolean) {
    const g = getG();
    const tier = Math.min(4, Math.floor((g.knife.lvl - 1) / 10));
    if (tier !== this.knifeTier) {
      this.removeKnife();
      this.knifeTier = tier;
      this.knife = makeKnife(tier);
      this.knife.position.set(-0.45, 0.27, 0.32);
      this.holder.add(this.knife);
    }
    this.slash = Math.max(0, this.slash - dt * (8 + tier * 0.8));
    if (this.knife) {
      this.knife.visible = getUi().mode === 'cleaning';
      this.knife.position.y = 0.27 + this.slash * (0.16 + tier * 0.025);
      this.knife.rotation.set(Math.PI / 2 - this.slash * (0.55 + tier * 0.08), 0, -0.5 + this.slash * (0.3 + tier * 0.05));
    }
    const target = this.benchTarget();
    const key = target ? target.src + target.key : '';
    if (key !== this.benchKey) {
      this.clearFish();
      this.benchKey = key;
      this.work = 0;
      this.tidyBroken = false;
      this.current = target;
      this.slice.active = false;
      if (target) {
        const p = pk(target.key), fish = makeFish(p.level, p.z);
        fish.rotation.x = -Math.PI / 2;
        fish.scale.setScalar(1.25 * sizeScale(p.z));
        fish.position.y = 0.12;
        this.holder.add(fish);
        this.fish = fish;
      }
    }
    if (this.combo > 0 && time - this.lastClick > 0.95) {
      this.combo = 0;
      if (this.work > 0) this.tidyBroken = true;
    }
    if (held && target && !this.isSlice() && autoRate(g) > 0) {
      this.autoAcc += autoRate(g) * dt;
      while (this.autoAcc >= 1 && this.current) {
        this.autoAcc -= 1;
        this.strike(1, false, 0.75, time);
      }
    }
    this.shake = Math.max(0, this.shake - dt * 8);
    if (this.fish) {
      this.fish.position.x = (Math.random() - 0.5) * 0.06 * this.shake;
      this.fish.position.y = 0.12 + this.shake * 0.025;
      this.fish.rotation.z = Math.sin(time * 36) * this.shake * 0.1;
    }
    setUi({ combo: this.combo });
    if (target) {
      const need = this.cleanNeed();
      setUi({ prompt: `${this.isSlice() ? 'Kesik çizgiyi baştan sona sürükle' : autoRate(g) > 0 ? 'Tıkla ya da basılı tut' : 'Tempolu tıkla: kombo birikir'} · ${Math.min(need, Math.floor(this.work))}/${need}${need > 40 ? ' · bıçak küçük!' : ''} · [E] çık` });
    } else {
      const hasQueuedRaw = Object.keys(g.queue).some((k) => pk(k).k === 'r');
      setUi({ prompt: hasQueuedRaw && stockRoom(g, 'cleanOut') < 1 ? 'Soyulmuş çıkış dolu (pazara taşı) · [E] çık' : 'Soyulacak balık yok · [E] çık' });
    }
  }

  draw(c: CanvasRenderingContext2D, width: number, height: number, time: number) {
    if (getUi().mode !== 'cleaning') return;
    if (this.current && this.isSlice()) {
      const line = this.sliceLine();
      c.setLineDash([12, 9]); c.lineWidth = 5; c.strokeStyle = this.slice.active ? '#ffc93c' : 'rgba(255,255,255,0.9)';
      c.beginPath(); c.moveTo(line.ax, line.ay); c.lineTo(line.bx, line.by); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#7ed957'; c.beginPath(); c.arc(line.ax, line.ay, 15 + Math.sin(time * 6) * 3, 0, 7); c.fill();
      c.fillStyle = '#e94f37'; c.beginPath(); c.arc(line.bx, line.by, 12, 0, 7); c.fill();
      c.fillStyle = '#0b2433'; c.font = '800 13px system-ui'; c.textAlign = 'center'; c.fillText('✂', line.ax, line.ay + 5);
    }
    if (!this.current) return;
    const need = this.cleanNeed(), progress = THREE.MathUtils.clamp(this.work / need, 0, 1), w = 320;
    const x = width / 2 - w / 2 - 150, y = height - 150;
    c.fillStyle = 'rgba(8,30,44,0.8)'; this.fillRoundRect(c, x, y, w, 22, 11);
    c.fillStyle = '#7ed957'; this.fillRoundRect(c, x + 3, y + 3, (w - 6) * progress, 16, 8);
    if (this.combo > 0) {
      c.fillStyle = this.combo >= 20 ? '#ffc93c' : '#fff'; c.font = `800 ${18 + this.combo * 0.6}px system-ui`; c.textAlign = 'left';
      c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,0.5)';
      const text = `KOMBO ${this.combo} · ×${(1 + this.combo / 10).toFixed(1)}`;
      c.strokeText(text, x, y - 12); c.fillText(text, x, y - 12);
    }
  }

  private clearFish() {
    if (!this.fish) return;
    this.holder.remove(this.fish);
    disposeFish(this.fish);
    this.fish = null;
  }

  private removeKnife() {
    if (!this.knife) return;
    this.holder.remove(this.knife);
    this.knife.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (!isSharedGeometry(mesh.geometry)) mesh.geometry.dispose();
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (!isSharedMaterial(material)) material.dispose();
      }
    });
    this.knife = null;
  }

  private benchTarget(): CleaningTarget | null {
    const g = getG(), pick = getUi().pick;
    const isRaw = (key: string) => pk(key).k === 'r';
    const queueOk = stockRoom(g, 'cleanOut') > 0;
    if (pick && isRaw(pick.key) && (pick.src === 'kova' ? g.kova[pick.key] : queueOk && g.queue[pick.key])) return pick;
    const best = (stock: Record<string, number>) => Object.keys(stock).filter(isRaw).sort((a, b) => rawValue(b) - rawValue(a))[0];
    const bucket = best(g.kova);
    if (bucket) return { src: 'kova', key: bucket };
    const queued = queueOk ? best(g.queue) : undefined;
    return queued ? { src: 'queue', key: queued } : null;
  }

  private cleanNeed() {
    const p = pk(this.current!.key);
    return clicksFor(p.level, p.z, getG().knife.lvl);
  }

  private isSlice() {
    return !!this.current && SLICE_SHAPES.has(fishByLevel(pk(this.current.key).level).shape);
  }

  private sliceLine() {
    const width = this.canvas.clientWidth, height = this.canvas.clientHeight;
    const x = width / 2 + ((this.slice.idx % 3) - 1) * Math.min(110, width * 0.1) - 20;
    const tilt = (this.slice.idx % 2 ? 1 : -1) * 22;
    this.coords.ax = x - tilt; this.coords.ay = height / 2 - 120;
    this.coords.bx = x + tilt; this.coords.by = height / 2 + 90;
    return this.coords;
  }

  private strike(mult: number, manual: boolean, window: number, time: number) {
    const g = getG(), current = this.current!;
    const p = pk(current.key), need = this.cleanNeed(), hard = p.level - g.knife.lvl >= 3;
    if (manual) {
      const gap = time - this.lastClick;
      if (gap < window && !hard) this.combo = Math.min(20, this.combo + 1);
      else if (gap >= window) {
        if (this.combo > 0 && this.work > 0) this.tidyBroken = true;
        this.combo = 0;
      }
      A.combo(this.combo);
    }
    this.lastClick = time;
    this.slash = 1;
    const at = this.holder.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.15, (Math.random() - 0.5) * 0.2));
    let power = clickPower(g) * mult * (1 + (manual ? this.combo : Math.min(this.combo, 5)) / 10);
    if (manual && Math.random() < critChance(g)) {
      power = need; this.effects.float('KRİTİK!', '#ffc93c', 1.2); audio.play('crit'); this.effects.burst(3, at, 10, 3, 3.2);
    } else if (mult === 1) audio.play('scrape', 1 + this.combo * 0.04);
    this.work += power;
    this.shake = 1;
    if (this.fish) setScrape(this.fish, Math.min(1, this.work / need));
    this.effects.burst(0, at, 7, 2.6, 2.4);
    if (manual) this.effects.float(`+${power >= 10 ? Math.round(power) : power.toFixed(1)}`, '#fff');
    if (this.work < need - 0.001) return;
    const tidy = !this.tidyBroken && !hard, rare = p.z >= 2, boss = fishByLevel(p.level).boss;
    if (!A.cleanDone(current.src, current.key, tidy, hard)) {
      if (current.src === 'queue' && stockRoom(g, 'cleanOut') < 1) toast('Soyulmuş çıkış dolu! Önce pazara taşı.');
      this.work = 0; this.tidyBroken = false; this.benchKey = 'yenile';
      return;
    }
    audio.play(boss || rare ? 'goldcatch' : tidy ? 'tidydone' : 'done');
    cleanFeedback({ boss, rare, tidy });
    const doneAt = this.holder.position.clone().add(new THREE.Vector3(0, 0.25, 0));
    this.effects.burst(tidy || rare || boss ? 3 : 0, doneAt, boss ? 30 : rare ? 22 : tidy ? 16 : 12, 3.6, 3.8);
    this.effects.float(
      boss ? '👑 Patron soyuldu!' : rare ? (tidy ? '✨ Temiz soyma ×3' : '✨ Soyuldu ×2,5') : (tidy ? 'Temiz soyma ×3' : 'Soyuldu ×2,5'),
      boss || rare ? '#ffc93c' : tidy ? '#7ed957' : '#fff',
      boss ? 1.3 : rare || tidy ? 1.15 : 1,
    );
    this.work = 0; this.tidyBroken = false; this.benchKey = 'yenile';
  }

  private fillRoundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    c.beginPath(); c.roundRect(x, y, w, Math.max(0, h), r); c.fill();
  }
}
