// Performans: gece ışıkları (iskele, fener, kulübe, tekne) için sabit sayıda PointLight havuzu.
// Her ışık fragment shader'da döngüye girdiği için 20+ ışık yerine en yakın birkaçı yakılır;
// havuz boyutu hiç değişmez (ışık sayısı değişirse tüm malzemeler yeniden derlenir).
import * as THREE from 'three';

export interface LightSpot {
  x: number; y: number; z: number;
  color: number; base: number; dist: number; decay: number;
  /** Verilirse konum her karede bu nesnenin dünya konumundan alınır (tekne feneri). */
  anchor?: THREE.Object3D;
  w: number; slot: number;
}
export const makeSpot = (x: number, y: number, z: number, color: number, base: number, dist: number, decay: number): LightSpot => ({ x, y, z, color, base, dist, decay, w: 0, slot: -1 });

const ACTIVE = 6;
const POOL = 8;
const tmp = new THREE.Vector3();

// Geçici efekt ışıkları (yakalama parlaması, şişe, sandık): sahneye ışık eklemek/çıkarmak tüm malzemeleri
// yeniden derletir ve takılma yapar. Bunun yerine sahnede hep duran birkaç ışık ödünç alınır.
const fxLights: THREE.PointLight[] = [];
let fxHome: THREE.Object3D | null = null;
export function borrowFxLight(parent: THREE.Object3D, color: number, intensity: number, dist: number, decay: number) {
  const l = fxLights.find((x) => !x.userData.busy);
  if (!l) return null;
  l.userData.busy = true;
  l.color.setHex(color); l.intensity = intensity; l.distance = dist; l.decay = decay; l.position.set(0, 0, 0);
  parent.add(l);
  return l;
}
/** Nesne sahneden çıkarılmadan ÖNCE çağır: içindeki ödünç ışıkları sahneye geri koyar. */
export function releaseFxLights(o: THREE.Object3D) {
  const used: THREE.PointLight[] = [];
  o.traverse((c) => { if (c.userData.fx && c.userData.busy) used.push(c as THREE.PointLight); });
  for (const l of used) { l.userData.busy = false; l.intensity = 0; fxHome?.add(l); }
}

export class LightPool {
  private lights: THREE.PointLight[] = [];
  private owners: (LightSpot | null)[] = [];
  private order: LightSpot[] = [];
  private d = new Map<LightSpot, number>();

  constructor(scene: THREE.Scene) {
    for (let i = 0; i < POOL; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 10, 2);
      scene.add(l); this.lights.push(l); this.owners.push(null);
    }
    fxHome = scene; fxLights.length = 0;
    for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 2); l.userData.fx = true; scene.add(l); fxLights.push(l); }
  }

  /** Aday ışık noktalarını değiştirir (yeni bina/tekne); eskilerin yuvası boşalır. */
  setSpots(spots: LightSpot[]) {
    this.order = spots.slice();
    this.owners.forEach((o, i) => { if (o && !spots.includes(o)) { o.slot = -1; this.owners[i] = null; } });
  }

  /** fx, fz: odak konumu; night: 0 (gündüz) – 1 (gece). */
  update(dt: number, fx: number, fz: number, night: number) {
    const off = night < 0.002;
    if (!off || this.owners.some((o) => o)) {
      for (const s of this.order) {
        if (s.anchor) { s.anchor.getWorldPosition(tmp); s.x = tmp.x; s.y = tmp.y; s.z = tmp.z; }
        this.d.set(s, Math.hypot(s.x - fx, s.z - fz) - s.dist * 0.5);
      }
      this.order.sort((a, b) => this.d.get(a)! - this.d.get(b)!);
      const fade = Math.min(1, dt * 5);
      this.order.forEach((s, i) => { s.w += ((i < ACTIVE && !off ? 1 : 0) - s.w) * fade; if (i >= ACTIVE && s.w < 0.01 && s.slot >= 0) { this.owners[s.slot] = null; s.slot = -1; } });
      for (let k = 0; k < Math.min(ACTIVE, this.order.length) && !off; k++) {
        const s = this.order[k];
        if (s.slot >= 0) continue;
        let i = this.owners.indexOf(null);
        if (i < 0) { // yuva kalmadıysa en sönük olanı al
          i = 0; for (let j = 1; j < POOL; j++) if (this.owners[j]!.w < this.owners[i]!.w) i = j;
          this.owners[i]!.slot = -1;
        }
        this.owners[i] = s; s.slot = i;
      }
      if (off) this.order.forEach((s) => { if (s.slot >= 0) { this.owners[s.slot] = null; s.slot = -1; s.w = 0; } });
    }
    for (let i = 0; i < POOL; i++) {
      const o = this.owners[i], l = this.lights[i];
      if (!o) { l.intensity = 0; continue; }
      l.position.set(o.x, o.y, o.z); l.color.setHex(o.color); l.distance = o.dist; l.decay = o.decay;
      l.intensity = o.base * night * o.w;
    }
  }
}
