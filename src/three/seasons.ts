// Mevsim görünümü: malzeme renk çarpanları (yaprak, zemin, çimen) + düşen yaprak/kar/çiçek yaprağı parçacıkları.
import * as THREE from 'three';
import { SEASON_LOOKS, SEASON_PARTICLES, seasonPos } from '../data/seasons';

/** Mevsimle renklenen ortak malzemeler (kayıt: models/scenery/grass oluştururken). */
export const seasonMats = { leaf: [] as THREE.Material[], ground: [] as THREE.Material[] };
export function registerSeasonMat<T extends THREE.Material>(kind: keyof typeof seasonMats, m: T): T { seasonMats[kind].push(m); return m; }

/** d'yi [-W/2, W/2) aralığına sar (parçacıklar dünyada sabit, kamera çevresinde döngü yapar) */
const wrap = (d: number, W: number) => ((d % W) + W + W / 2) % W - W / 2;
const smooth = (x: number) => x * x * (3 - 2 * x);
/** p konumunda iki anahtar arasında yumuşak geçiş; p 0..4 döngüsel. */
export function blendLook(p: number): { leaf: number[]; ground: number[]; water: number[]; fall: number; fallColor: THREE.Color; fallSpeed: number; sway: number } {
  const i = Math.floor(p) % 4, j = (i + 1) % 4, k = smooth(p - Math.floor(p));
  const a = SEASON_LOOKS[i], b = SEASON_LOOKS[j];
  const mix = (x: number[], y: number[]) => x.map((v, n) => v + (y[n] - v) * k);
  const near = k < 0.5 ? a : b; // parçacık rengi: yakın mevsimin rengi
  return {
    leaf: mix(a.leaf, b.leaf), ground: mix(a.ground, b.ground), water: mix(a.water, b.water),
    fall: a.fall + (b.fall - a.fall) * k, fallColor: new THREE.Color(near.fallColor),
    fallSpeed: a.fallSpeed + (b.fallSpeed - a.fallSpeed) * k, sway: a.sway + (b.sway - a.sway) * k,
  };
}

export class Seasons {
  /** su rengi çarpanı (World ışık hesabında kullanır) */
  water = new THREE.Color(1, 1, 1);
  private pts: THREE.Points | null = null;
  private pos: Float32Array | null = null;
  private seed: Float32Array | null = null;
  private n = 0;
  private lastKey = '';
  fallAmount = 0;
  private particlesOn = true;
  /** Kalite düşünce parçacıkları kapat. */
  setParticles(on: boolean) { this.particlesOn = on; if (!on && this.pts) this.pts.visible = false; }

  constructor(scene: THREE.Scene, gfx: number) {
    this.n = SEASON_PARTICLES[gfx] ?? 0;
    if (!this.n) return;
    this.pos = new Float32Array(this.n * 3);
    this.seed = new Float32Array(this.n * 4);
    for (let i = 0; i < this.n; i++) for (let k = 0; k < 4; k++) this.seed[i * 4 + k] = Math.random();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.16, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true, fog: true, map: petalTexture(), alphaTest: 0.04 }));
    this.pts.frustumCulled = false; this.pts.visible = false;
    scene.add(this.pts);
  }

  /** enabled=false: yaz görünümü (çarpanlar 1) ve parçacık yok. */
  update(day: { n: number; t: number }, enabled: boolean, cam: THREE.Vector3, t: number, wind: number) {
    const L = enabled ? blendLook(seasonPos(day)) : null;
    const leaf = L?.leaf ?? [1, 1, 1], ground = L?.ground ?? [1, 1, 1], water = L?.water ?? [1, 1, 1];
    const key = leaf.concat(ground).map((v) => v.toFixed(3)).join(',');
    if (key !== this.lastKey) { // renk değişmediyse (yaz) malzemelere dokunma
      this.lastKey = key;
      for (const m of seasonMats.leaf) (m as THREE.MeshStandardMaterial).color.setRGB(leaf[0], leaf[1], leaf[2]);
      for (const m of seasonMats.ground) (m as THREE.MeshStandardMaterial).color.setRGB(ground[0], ground[1], ground[2]);
      this.water.setRGB(water[0], water[1], water[2]);
    }
    this.fallAmount = L?.fall ?? 0;
    const p = this.pts;
    if (!p) return;
    if (!L || L.fall < 0.02 || !this.particlesOn) { p.visible = false; return; }
    p.visible = true;
    const mat = p.material as THREE.PointsMaterial;
    mat.color.copy(L.fallColor);
    mat.size = L.fallColor.getHex() === 0xffffff ? 0.13 : 0.2;
    const live = Math.floor(this.n * L.fall), pos = this.pos!, sd = this.seed!;
    p.geometry.setDrawRange(0, live);
    const W = 36, H = 16;
    for (let i = 0; i < live; i++) {
      const s0 = sd[i * 4], s1 = sd[i * 4 + 1], s2 = sd[i * 4 + 2], s3 = sd[i * 4 + 3];
      const fall = (t * (0.7 + s0 * 0.9) * L.fallSpeed + s1 * H) % H; // yukarıdan aşağı döngü
      const sway = Math.sin(t * (0.8 + s2) + s3 * 6.28) * L.sway * 1.4 + wind * fall * 0.15;
      const bx = (s1 * 977.7 + s3 * 313.3) % 1 * W * 3, bz = (s0 * 641.1 + s2 * 733.9) % 1 * W * 3;
      pos[i * 3] = cam.x + wrap(bx - cam.x, W) + sway;
      pos[i * 3 + 1] = cam.y + H * 0.5 - fall + 1;
      pos[i * 3 + 2] = cam.z + wrap(bz - cam.z, W) + Math.cos(t * (0.6 + s0) + s2 * 6.28) * L.sway;
    }
    (p.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(scene: THREE.Scene) {
    if (this.pts) { scene.remove(this.pts); this.pts.geometry.dispose(); (this.pts.material as THREE.Material).dispose(); }
  }
}

/** Yaprak/kar tanesi: kare nokta yerine yumuşak kenarlı yaprak biçimi (kameraya yakın geçince pembe kare görünüyordu). */
let petalTex: THREE.Texture | null = null;
function petalTexture(): THREE.Texture | null {
  if (petalTex || typeof document === 'undefined') return petalTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  if (!x) return null;
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.6, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.beginPath(); x.ellipse(32, 32, 30, 19, Math.PI / 5, 0, Math.PI * 2); x.fill();
  petalTex = new THREE.CanvasTexture(c);
  return petalTex;
}
