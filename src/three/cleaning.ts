import * as THREE from 'three';
import { audio } from '../audio';
import { CLEAN_QUALITY, CLEAN_TARGET, COST, MAX_LEVEL } from '../data/balance';
import { fishByLevel } from '../data/fish';
import { stockRoom } from '../game/actions';
import { autoRate, clickPower, clicksFor, goldSpotChance, goldSpotDuration, rawValue, takili } from '../game/logic';
import { pk } from '../game/state';
import { A, getG } from '../game/store';
import { logClean } from '../game/telemetry';
import { getUi, isPaused, setUi, toast } from '../game/ui';
import { disposeFish, makeFish, setScrape, sizeScale } from './fishMesh';
import { BENCHES, soymaYeri } from './layout';
import { isSharedGeometry, isSharedMaterial, makeKnife } from './models';
import { cleanFeedback } from './playerFeedback';

type CleaningTarget = { src: 'kova' | 'queue'; key: string };
type Effects = {
  float: (text: string, color: string, scale?: number) => void;
  burst: (kind: number, at: THREE.Vector3, count: number, spread: number, up: number) => void;
};

const CRIT_RING_DURATION = 0.8;
const CRIT_PERFECT_REMAINING = [0.12, 0.22];

/** Soyma ekranındaki bıçak: sap oyuncuda, uç balıkta, ağız aşağıda; lift = vuruşta ucun kalkması. */
export function poseKnife(k: THREE.Object3D, lift: number, side = 0) {
  const y = new THREE.Vector3(0.3 + side, -0.28 + lift, -0.9).normalize(), z = new THREE.Vector3(0.75, -0.65, 0);
  z.addScaledVector(y, -z.dot(y)).normalize();
  k.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
}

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
  private autoAcc = 0;
  private pauseOffset = 0;
  private shake = 0;
  private slash = 0;
  private targetTimer = 0;
  private goldTimer = 0;
  private goldPending = false;
  private targetGold = false;
  private targetLocal = new THREE.Vector3();
  private critTimer = 0;
  private critLocal = new THREE.Vector3();
  private targetHits = 0;
  private emptyClicks = 0;
  /** analitik: bu balıkta altın nokta kaç kez çıktı / isabet / mükemmel kritik */
  private tele = { gold: 0, goldHit: 0, crit: 0 };
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  constructor(private effects: Effects) {}

  get benchIndex() { return this.bench; }

  enter(i: number) {
    setUi({ mode: 'cleaning', pick: null });
    this.pauseOffset = 0;
    this.bench = i;
    this.benchKey = '';
    this.work = 0;
    this.targetTimer = 0;
    this.goldTimer = 0;
    this.goldPending = false;
    this.targetGold = false;
    this.clearCritRing();
    this.targetHits = 0;
    this.emptyClicks = 0;
    { const y = soymaYeri(i); this.holder.position.set(y.x, 1.06 + y.dy, y.z); }
    audio.playCleaning('click');
  }

  leave() {
    setUi({ mode: 'walk', prompt2: '' });
    this.clearFish();
    if (this.knife) this.knife.visible = false;
    this.benchKey = '';
    this.bench = -1;
    this.current = null;
    this.targetTimer = 0;
    this.goldTimer = 0;
    this.goldPending = false;
    this.targetGold = false;
    this.clearCritRing();
    this.targetHits = 0;
    this.emptyClicks = 0;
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
    this.targetTimer = 0;
    this.goldTimer = 0;
    this.goldPending = false;
    this.targetGold = false;
    this.clearCritRing();
    this.targetHits = 0;
    this.emptyClicks = 0;
  }

  pointerDown(time: number, x: number, y: number, width: number, height: number, camera: THREE.Camera) {
    if (isPaused() || !this.current || !this.fish) return;
    const activeTime = time - this.pauseOffset;
    if (this.critTimer > 0) {
      const remaining = this.critTimer / CRIT_RING_DURATION;
      const perfect = remaining >= CRIT_PERFECT_REMAINING[0] && remaining <= CRIT_PERFECT_REMAINING[1];
      this.resolveCrit(activeTime, perfect ? 'perfect' : 'near');
      return;
    }
    this.pointer.set((x / width) * 2 - 1, -(y / height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, camera);
    const onFish = this.raycaster.intersectObject(this.fish, true).length > 0;
    const target = this.targetScreen(camera, width, height);
    const radius = this.targetRadius();
    if (onFish && this.targetTimer > 0 && target && Math.hypot(x - target.x, y - target.y) <= radius * CLEAN_TARGET.hitScale) {
      this.targetHits++;
      this.targetTimer = 0;
      if (this.targetGold) {
        this.tele.goldHit++;
        audio.playCleaning('hit');
        this.critTimer = CRIT_RING_DURATION;
        this.critLocal.copy(this.targetLocal);
        this.targetGold = false;
        this.goldTimer = 0;
        return;
      }
      this.targetGold = false;
      this.goldTimer = 0;
      audio.playCleaning('scrape');
      this.strike(2, true, 0.75, activeTime);
    } else {
      this.emptyClicks++;
      audio.playCleaning('click');
      if (onFish) this.strike(1, true, 0.75, activeTime);
    }
  }

  update(dt: number, time: number, held: boolean) {
    if (isPaused()) {
      this.pauseOffset += dt;
      return;
    }
    const activeTime = time - this.pauseOffset;
    const g = getG();
    const tier = Math.min(4, Math.floor((g.knife.lvl - 1) / 10));
    if (tier !== this.knifeTier) {
      this.removeKnife();
      this.knifeTier = tier;
      this.knife = makeKnife(tier);
      this.knife.position.set(-0.42, 0.32, 0.6);
      this.holder.add(this.knife);
    }
    this.slash = Math.max(0, this.slash - dt * (8 + tier * 0.8));
    if (this.knife) {
      this.knife.visible = getUi().mode === 'cleaning';
      this.knife.position.y = 0.32 + this.slash * (0.16 + tier * 0.025);
      poseKnife(this.knife, this.slash * (0.55 + tier * 0.08), this.slash * 0.12);
    }
    const target = this.benchTarget();
    const key = target ? target.src + target.key : '';
    if (key !== this.benchKey) {
      this.clearFish();
      this.benchKey = key;
      this.work = 0;
      this.targetTimer = 0;
      this.goldTimer = 0;
      this.clearCritRing();
      this.targetHits = 0;
      this.emptyClicks = 0;
      this.targetGold = false;
      this.goldPending = false;
      this.tele = { gold: 0, goldHit: 0, crit: 0 };
      this.current = target;
      if (target) {
        const chance = goldSpotChance(g);
        this.goldPending = chance > 0 && Math.random() < chance;
        const p = pk(target.key), fish = makeFish(p.level, p.z, false, p.q);
        fish.rotation.x = -Math.PI / 2;
        fish.scale.setScalar(1.25 * sizeScale(p.z));
        fish.position.y = 0.12;
        this.holder.add(fish);
        this.fish = fish;
      }
    }
    if (this.current && this.fish) {
      if (this.critTimer > 0) {
        this.critTimer = Math.max(0, this.critTimer - dt);
        if (this.critTimer === 0) this.resolveCrit(activeTime, 'miss');
      }
      this.targetTimer -= dt;
      this.goldTimer -= dt;
      if (this.goldTimer <= 0) this.targetGold = false;
      if (this.targetTimer <= 0 && this.critTimer === 0) this.moveTarget();
    }
    if (this.combo > 0 && activeTime - this.lastClick > 0.95 * this.ritim()) {
      this.combo = this.dusen(); this.lastClick = activeTime;
    }
    if (held && target && this.critTimer === 0 && autoRate(g) > 0) {
      this.autoAcc += autoRate(g) * dt;
      while (this.autoAcc >= 1 && this.current) {
        this.autoAcc -= 1;
        this.strike(1, false, 0.75, activeTime);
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
      setUi({ prompt: `${autoRate(g) > 0 ? 'Hedefe tıkla ya da basılı tut' : 'Hedefe tempolu tıkla'} · ${Math.min(need, Math.floor(this.work))}/${need} · Hedef ${this.targetHits} · Boş ${this.emptyClicks}${need > 40 ? ' · bıçak küçük!' : ''} · [E] çık` });
    } else {
      const hasQueuedRaw = Object.keys(g.queue).some((k) => pk(k).k === 'r');
      setUi({ prompt: hasQueuedRaw && stockRoom(g, 'cleanOut') < 1 ? 'Soyulmuş çıkış dolu (pazara taşı) · [E] çık' : 'Soyulacak balık yok · [E] çık' });
    }
  }

  draw(c: CanvasRenderingContext2D, width: number, height: number, camera: THREE.Camera) {
    if (getUi().mode !== 'cleaning') return;
    if (!this.current) return;
    if (this.critTimer > 0) {
      const target = this.targetScreen(camera, width, height, this.critLocal);
      if (target) {
        const radius = this.targetRadius(), left = this.critTimer / CRIT_RING_DURATION;
        c.beginPath(); c.arc(target.x, target.y, radius * 0.42, 0, Math.PI * 2);
        c.lineWidth = 2; c.strokeStyle = 'rgba(255,239,160,0.9)'; c.stroke();
        c.beginPath(); c.arc(target.x, target.y, radius * 2.4 * left, 0, Math.PI * 2);
        c.lineWidth = 4; c.strokeStyle = '#ff9d26'; c.stroke();
      }
    }
    const target = this.targetScreen(camera, width, height);
    if (target && this.targetTimer > 0) {
      const radius = this.targetRadius(), left = Math.min(1, this.targetTimer / this.targetDuration());
      c.beginPath(); c.arc(target.x, target.y, radius, 0, Math.PI * 2);
      c.fillStyle = this.targetGold ? 'rgba(255,157,38,0.48)' : 'rgba(255,214,58,0.28)'; c.fill();
      c.lineWidth = this.targetGold ? 4 : 3; c.strokeStyle = this.targetGold ? '#ff9d26' : '#ffe45c'; c.stroke();
      if (this.targetGold) {
        c.beginPath(); c.arc(target.x, target.y, radius * 0.42, 0, Math.PI * 2);
        c.fillStyle = '#fff2a1'; c.fill();
      }
      c.beginPath(); c.arc(target.x, target.y, radius + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
      c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke();
    }
    const need = this.cleanNeed(), progress = THREE.MathUtils.clamp(this.work / need, 0, 1), w = 320;
    const x = width / 2 - w / 2 - 150, y = height - 150;
    c.fillStyle = 'rgba(8,30,44,0.8)'; this.fillRoundRect(c, x, y, w, 22, 11);
    c.fillStyle = '#7ed957'; this.fillRoundRect(c, x + 3, y + 3, (w - 6) * progress, 16, 8);
    if (this.combo > 0) {
      c.fillStyle = this.combo >= 20 ? '#ffc93c' : '#fff'; c.font = `800 ${18 + this.combo * 0.6}px system-ui`; c.textAlign = 'left';
      c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,0.5)';
      const text = `KOMBO ${this.combo} · ×${(1 + Math.min(this.combo, 20) / 10).toFixed(1)}`;
      c.strokeText(text, x, y - 12); c.fillText(text, x, y - 12);
    }
  }

  private clearFish() {
    if (!this.fish) return;
    this.holder.remove(this.fish);
    disposeFish(this.fish);
    this.fish = null;
  }

  private clearCritRing() {
    this.critTimer = 0;
  }

  private resolveCrit(time: number, result: 'perfect' | 'near' | 'miss') {
    this.clearCritRing();
    if (result === 'perfect') {
      this.tele.crit++;
      this.strike(0, true, 0.75, time, this.cleanNeed());
      audio.playCleaning('crit');
      this.effects.float('KRİTİK!', '#ffc93c', 1.25);
    } else if (result === 'near') {
      this.strike(4, true, 0.75, time);
      audio.playCleaning('scrape');
    } else {
      this.strike(0, true, 0.75, time, 1);
      audio.playCleaning('miss');
    }
  }

  private targetDuration() {
    const g = getG(), p = pk(this.current!.key), boss = fishByLevel(p.level).boss;
    const base = Math.min(
      CLEAN_TARGET.durationMax,
      CLEAN_TARGET.durationBase
        + Math.min(g.knife.lvl, MAX_LEVEL) * CLEAN_TARGET.durationKnifeStep
        + Math.min(g.knife.tool, COST.tool.max) * CLEAN_TARGET.durationToolStep,
    );
    return base * (p.z >= 2 ? CLEAN_TARGET.bigFishDuration : 1) * (boss ? CLEAN_TARGET.bossDuration : 1);
  }

  private targetRadius() {
    const g = getG(), p = pk(this.current!.key), boss = fishByLevel(p.level).boss;
    const base = Math.min(
      CLEAN_TARGET.radiusMax,
      CLEAN_TARGET.radiusBase
        + Math.min(g.knife.lvl, MAX_LEVEL) * CLEAN_TARGET.radiusKnifeStep
        + Math.min(g.knife.tool, COST.tool.max) * CLEAN_TARGET.radiusToolStep,
    );
    return base * (p.z === 0 ? CLEAN_TARGET.smallFishScale : p.z >= 2 ? CLEAN_TARGET.bigFishScale : 1) * (boss ? CLEAN_TARGET.bossScale : 1);
  }

  private moveTarget() {
    this.targetLocal.set((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.07, 0);
    this.targetTimer = this.targetDuration();
    this.targetGold = this.goldPending;
    this.goldPending = false;
    this.goldTimer = this.targetGold ? goldSpotDuration(getG()) : 0;
    if (this.targetGold) { this.tele.gold++; this.targetTimer = Math.max(this.targetTimer, this.goldTimer); }
  }

  private targetScreen(camera: THREE.Camera, width: number, height: number, local = this.targetLocal) {
    if (!this.fish) return null;
    const point = this.fish.localToWorld(local.clone()).project(camera);
    if (point.z < -1 || point.z > 1) return null;
    return { x: (point.x * 0.5 + 0.5) * width, y: (-point.y * 0.5 + 0.5) * height };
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
    return queued && this.bench < BENCHES.length ? { src: 'queue', key: queued } : null; // adadaki tezgâhta yalnız kova; kuyruk balıkhanede
  }

  private cleanNeed() {
    const p = pk(this.current!.key);
    return clicksFor(p.level, p.z, getG().knife.lvl);
  }

  /** Yetenek ağacı: Ritim kombo süresini uzatır, Zincir kaçan komboyu yarıya indirir, Altın el sonraki balığa pay bırakır. */
  private altinEl = false;
  private ritim() { return takili(getG(), 'ritim') ? 1.35 : 1; }
  private dusen() { return takili(getG(), 'zincir') ? Math.floor(this.combo / 2) : 0; }
  private strike(mult: number, manual: boolean, window: number, time: number, powerOverride?: number) {
    const g = getG(), current = this.current!;
    const p = pk(current.key), need = this.cleanNeed(), hard = p.level - g.knife.lvl >= 3;
    if (manual) {
      const gap = time - this.lastClick;
      window *= this.ritim();
      if (gap < window && !hard) this.combo = Math.min(50, this.combo + 1);
      else if (gap >= window) {
        this.combo = this.dusen();
      }
      A.combo(this.combo);
    }
    this.lastClick = time;
    this.slash = 1;
    const at = this.holder.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.15, (Math.random() - 0.5) * 0.2));
    let power = powerOverride ?? clickPower(g) * mult * (1 + (manual ? Math.min(this.combo, 20) : Math.min(this.combo, 5)) / 10);
    if (mult === 1) audio.playCleaning('scrape', 1 + this.combo * 0.04);
    if (this.altinEl) { this.altinEl = false; this.work += need * 0.25; }
    this.work += power;
    this.shake = 1;
    if (this.fish) setScrape(this.fish, Math.min(1, this.work / need));
    this.effects.burst(0, at, 7, 2.6, 2.4);
    if (manual) this.effects.float(`+${power >= 10 ? Math.round(power) : power.toFixed(1)}`, '#fff');
    if (this.work < need - 0.001) return;
    const totalClicks = this.targetHits + this.emptyClicks;
    const tidy = (!hard
      && this.targetHits >= CLEAN_QUALITY.minTargetHits
      && this.emptyClicks / totalClicks <= CLEAN_QUALITY.maxEmptyClickRate) || (takili(g, 'ustaIsi') && Math.random() < 0.5);
    const rare = p.z >= 2, boss = fishByLevel(p.level).boss;
    if (!A.cleanDone(current.src, current.key, tidy, hard)) {
      if (current.src === 'queue' && stockRoom(g, 'cleanOut') < 1) toast('Soyulmuş çıkış dolu! Önce pazara taşı.');
      this.work = 0; this.benchKey = 'yenile';
      return;
    }
    logClean({ level: p.level, z: p.z, knife: g.knife.lvl, hits: this.targetHits, empty: this.emptyClicks, tidy, hard, boss, ...this.tele });
    this.altinEl = takili(g, 'altinEl');
    this.tele = { gold: 0, goldHit: 0, crit: 0 };
    audio.playCleaning(boss || rare ? 'goldcatch' : tidy ? 'tidydone' : 'done');
    cleanFeedback({ boss, rare, tidy });
    const doneAt = this.holder.position.clone().add(new THREE.Vector3(0, 0.25, 0));
    this.effects.burst(tidy || rare || boss ? 3 : 0, doneAt, boss ? 30 : rare ? 22 : tidy ? 16 : 12, 3.6, 3.8);
    this.effects.float(
      boss ? '👑 Patron soyuldu!' : rare ? (tidy ? '✨ Temiz soyma ×3' : '✨ Soyuldu ×2,5') : (tidy ? 'Temiz soyma ×3' : 'Soyuldu ×2,5'),
      boss || rare ? '#ffc93c' : tidy ? '#7ed957' : '#fff',
      boss ? 1.3 : rare || tidy ? 1.15 : 1,
    );
    this.work = 0; this.benchKey = 'yenile';
    this.targetTimer = 0; this.targetHits = 0; this.emptyClicks = 0;
  }

  private fillRoundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    c.beginPath(); c.roundRect(x, y, w, Math.max(0, h), r); c.fill();
  }
}
