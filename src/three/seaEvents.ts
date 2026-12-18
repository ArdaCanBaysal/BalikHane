// Tekne denizi olayları: balık sürüsü (koyu gölge, hızlı ısırma) ve yüzen sandık.
import { borrowFxLight, releaseFxLights } from './lightPool';
import * as THREE from 'three';
import { LAKE, groundH, pierAt, waterH } from './layout';

const blocked = (x: number, z: number) => groundH(x, z) > -1.5 || !!pierAt(x, z, 2.5) || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 4;
const rr = (a: number, b: number) => a + Math.random() * (b - a);

export const SCHOOL = { radius: 7, life: [70, 100], every: [50, 100], max: 1 } as const;
export const CHEST = { life: 150, every: [140, 260], pickup: 5 } as const;

interface School { group: THREE.Group; x: number; z: number; age: number; life: number; fish: THREE.Mesh[] }
interface Chest { group: THREE.Group; x: number; z: number; age: number; life: number }

export class SeaEvents {
  school: School | null = null;
  chest: Chest | null = null;
  private schoolT = rr(25, 50);
  private chestT = rr(70, 130);
  private fishGeo = new THREE.ShapeGeometry(this.fishShape()).rotateX(-Math.PI / 2);
  private fishMat = new THREE.MeshBasicMaterial({ color: 0x06141c, transparent: true, opacity: 0.55, depthWrite: false });
  constructor(private scene: THREE.Scene) {}

  private fishShape() {
    const s = new THREE.Shape();
    s.moveTo(0.6, 0); s.quadraticCurveTo(0.1, 0.3, -0.35, 0.1); s.lineTo(-0.7, 0.3); s.lineTo(-0.6, 0); s.lineTo(-0.7, -0.3); s.lineTo(-0.35, -0.1); s.quadraticCurveTo(0.1, -0.3, 0.6, 0);
    return s;
  }
  private findSpot(bx: number, bz: number, dmin: number, dmax: number) {
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2, d = rr(dmin, dmax), x = bx + Math.sin(a) * d, z = bz + Math.cos(a) * d;
      if (!blocked(x, z) && Math.hypot(x, z) > 60) return { x, z };
    }
    return null;
  }
  /** boating: oyuncu teknede mi. Olaylar yalnız teknedeyken üretilir; tekneden inince kaybolur. */
  update(dt: number, t: number, storm: number, bx: number, bz: number, boating: boolean, onToast: (s: string) => void) {
    if (!boating) { this.clear(); return; }
    if (!this.school && (this.schoolT -= dt) <= 0) {
      this.schoolT = rr(SCHOOL.every[0], SCHOOL.every[1]);
      const p = this.findSpot(bx, bz, 25, 55);
      if (p && storm < 0.2) this.spawnSchool(p.x, p.z, onToast);
    }
    if (!this.chest && (this.chestT -= dt) <= 0) {
      this.chestT = rr(CHEST.every[0], CHEST.every[1]);
      const p = this.findSpot(bx, bz, 18, 45);
      if (p && storm < 0.2) this.spawnChest(p.x, p.z, onToast);
    }
    const s = this.school;
    if (s) {
      s.age += dt;
      const fade = Math.min(1, s.age / 3, (s.life - s.age) / 5);
      this.fishMat.opacity = 0.55 * Math.max(0, fade);
      s.group.position.set(s.x, waterH(s.x, s.z, t, storm) + 0.06, s.z);
      s.fish.forEach((f, i) => {
        const a = t * (0.35 + (i % 3) * 0.05) + i * 2.4, r = SCHOOL.radius * (0.35 + ((i * 37) % 10) / 16);
        f.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        f.rotation.y = -a - Math.PI / 2;
      });
      if (s.age >= s.life) this.dropSchool();
    }
    const c = this.chest;
    if (c) {
      c.age += dt;
      const y = waterH(c.x, c.z, t, storm);
      c.group.position.set(c.x, y + 0.18 + Math.sin(t * 1.6) * 0.05, c.z);
      c.group.rotation.set(Math.sin(t * 1.3) * 0.08, t * 0.2, Math.cos(t * 1.1) * 0.08);
      c.group.scale.setScalar(Math.min(1, c.age / 1.2, (c.life - c.age) / 2));
      if (c.age >= c.life) this.dropChest();
    }
  }
  schoolAt(x: number, z: number) { const s = this.school; return !!s && s.age < s.life - 2 && Math.hypot(x - s.x, z - s.z) <= SCHOOL.radius; }
  chestNear(x: number, z: number) { const c = this.chest; return c && Math.hypot(x - c.x, z - c.z) < CHEST.pickup ? c : null; }
  takeChest() { this.dropChest(); }

  private spawnSchool(x: number, z: number, onToast: (s: string) => void) {
    const group = new THREE.Group(), fish: THREE.Mesh[] = [];
    for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(this.fishGeo, this.fishMat); m.scale.setScalar(0.8 + (i % 4) * 0.12); m.renderOrder = 1; group.add(m); fish.push(m); }
    this.scene.add(group);
    this.school = { group, x, z, age: 0, life: rr(SCHOOL.life[0], SCHOOL.life[1]), fish };
    onToast('🐟 Suda koyu bir balık sürüsü var! Oltayı üstüne at: hızlı ısırır, balık daha iyi çıkar.');
  }
  private dropSchool() { if (this.school) { this.scene.remove(this.school.group); this.school = null; } }
  private spawnChest(x: number, z: number, onToast: (s: string) => void) {
    const group = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x7a4a22, roughness: 0.7 }), gold = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.7, roughness: 0.35, emissive: 0x6a4200, emissiveIntensity: 0.4 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.6), wood), lid = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10, 1, false, 0, Math.PI), wood);
    lid.rotation.z = Math.PI / 2; lid.rotation.y = Math.PI / 2; lid.position.y = 0.22;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.64), gold), lock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.05), gold);
    lock.position.set(0, 0.1, 0.33);
    const glow = borrowFxLight(group, 0xffd070, 1.4, 7, 2); glow?.position.set(0, 0.8, 0);
    group.add(body, lid, band, lock);
    group.traverse((o) => { o.castShadow = true; });
    group.scale.setScalar(0.01);
    this.scene.add(group);
    this.chest = { group, x, z, age: 0, life: CHEST.life };
    onToast('🧰 Suda yüzen bir sandık var! Yanına git, [E] ile al.');
  }
  private dropChest() {
    const c = this.chest; if (!c) return;
    releaseFxLights(c.group);
    this.scene.remove(c.group);
    c.group.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); if (m.material) (m.material as THREE.Material).dispose(); });
    this.chest = null;
  }
  clear() { this.dropSchool(); this.dropChest(); }
}
