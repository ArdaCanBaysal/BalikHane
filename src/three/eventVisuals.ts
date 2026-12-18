// Köy olaylarının 3B görünümü: tüccar tezgâhı, festival süsleri, kıyıdaki şişe, misafir balıkçı.
import { borrowFxLight, releaseFxLights } from './lightPool';
import * as THREE from 'three';
import { eventDef, type EventId } from '../data/events';
import type { Game } from '../game/state';
import { getNpcLook } from './npcVisuals';
import { isSharedGeometry, isSharedMaterial, makeCharacter, makeLabel, makeRod, type Character } from './models';

const LAMPS: [number, number][] = [[1.9, 42], [1.8, 36], [-1.8, 24], [1.8, 12], [9, 28], [-8, 37.5]];
const COLORS = [0xe94f37, 0xffc93c, 0x4ab8ff, 0x7ed957, 0xd96bd0, 0xff8a3c];

interface Live { id: EventId; group: THREE.Group; char?: Character; balloons?: THREE.Object3D[]; bottle?: THREE.Object3D; gift?: THREE.Object3D; done: boolean }

export class EventVisuals {
  private cur: Live | null = null;
  constructor(private scene: THREE.Scene) {}

  /** g.event ile eşitler; yalnız kimlik/tamamlanma değişince yeniden kurar. */
  sync(g: Game, t: number) {
    const ev = g.event;
    if (!ev) { this.clear(); return; }
    if (!this.cur || this.cur.id !== ev.id) { this.clear(); this.cur = this.build(ev.id); this.scene.add(this.cur.group); }
    const c = this.cur;
    if (ev.done && !c.done) { c.done = true; if (c.bottle) c.bottle.visible = false; if (c.gift) c.gift.visible = false; }
    if (c.char) { c.char.group.position.y = Math.abs(Math.sin(t * 1.4)) * 0.02; c.char.head.rotation.y = Math.sin(t * 0.7) * 0.4; c.char.armR.rotation.x = ev.id === 'misafir' && !ev.done ? -0.9 + Math.sin(t * 3) * 0.4 : 0; }
    if (c.bottle && !c.done) { c.bottle.position.y = 0.12 + Math.sin(t * 2) * 0.03; c.bottle.rotation.z = Math.PI / 2.4 + Math.sin(t * 1.4) * 0.06; }
    if (c.gift && !c.done) c.gift.position.y = 0.3 + Math.abs(Math.sin(t * 2.2)) * 0.06;
    if (c.balloons) c.balloons.forEach((b, i) => { b.position.y = 3.2 + Math.sin(t * 0.9 + i * 1.7) * 0.4; b.position.x += Math.sin(t * 0.4 + i) * 0.002; });
  }

  private build(id: EventId): Live {
    const group = new THREE.Group();
    const live: Live = { id, group, done: false };
    const [px, pz] = eventDef(id)!.pos;
    if (id === 'tuccar') {
      const c = makeCharacter(getNpcLook('seller', 2));
      c.group.position.set(px, 0, pz); c.group.rotation.y = -Math.PI / 2;
      const stall = new THREE.Group();
      const wood = new THREE.MeshStandardMaterial({ color: 0x7a4a22, roughness: 0.8 });
      stall.add(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.9, 0.9), wood));
      stall.children[0].position.y = 0.45;
      const awn = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 1.3), new THREE.MeshStandardMaterial({ color: 0x6a3ea1 }));
      awn.position.set(0, 2.1, 0); awn.rotation.x = 0.18; stall.add(awn);
      for (const sx of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.1, 6), wood); post.position.set(sx * 1.05, 1.05, 0.45); stall.add(post); }
      for (let i = 0; i < 5; i++) { const g2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshStandardMaterial({ color: COLORS[i], emissive: COLORS[i], emissiveIntensity: 0.35 })); g2.position.set(-0.7 + i * 0.35, 1.0, 0.1); stall.add(g2); }
      stall.position.set(px + 1.3, 0, pz); stall.rotation.y = -Math.PI / 2;
      const lb = makeLabel('GEZGİN TÜCCAR', 2.4, '#ffe9a8'); lb.position.set(px, 2.8, pz);
      group.add(c.group, stall, lb);
      live.char = c;
    } else if (id === 'festival') {
      const bulbGeo = new THREE.SphereGeometry(0.1, 8, 6);
      for (let i = 0; i < LAMPS.length; i++) {
        const a = LAMPS[i], b = LAMPS[(i + 1) % LAMPS.length];
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 22) continue;
        const N = 12;
        for (let k = 0; k <= N; k++) {
          const u = k / N, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, y = 3.5 - Math.sin(u * Math.PI) * 0.55;
          const col = COLORS[(i + k) % COLORS.length];
          const m = new THREE.Mesh(bulbGeo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9 }));
          m.position.set(x, y, z); group.add(m);
        }
      }
      live.balloons = [];
      for (let i = 0; i < 10; i++) {
        const col = COLORS[i % COLORS.length], bx = -6 + (i * 37) % 14, bz = 24 + (i * 53) % 14;
        const bl = new THREE.Group();
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, emissive: col, emissiveIntensity: 0.15 }));
        body.scale.y = 1.2; bl.add(body);
        const str = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1.4, 3), new THREE.MeshBasicMaterial({ color: 0xffffff })); str.position.y = -1.0; bl.add(str);
        bl.position.set(bx, 3.2, bz); group.add(bl); live.balloons.push(bl);
      }
      const lb = makeLabel('🎉 FESTİVAL', 2.6, '#ffe9a8'); lb.position.set(1, 4.6, 30); group.add(lb);
    } else if (id === 'sise') {
      const glass = new THREE.MeshStandardMaterial({ color: 0x9fe0d0, transparent: true, opacity: 0.7, roughness: 0.1 });
      const bottle = new THREE.Group();
      bottle.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.34, 10), glass));
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 8), glass); neck.position.y = 0.25; bottle.add(neck);
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.034, 0.05, 8), new THREE.MeshStandardMaterial({ color: 0xb8864a })); cork.position.y = 0.35; bottle.add(cork);
      const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0xf2e6c0 })); bottle.add(scroll);
      bottle.position.set(px, 0.12, pz); bottle.rotation.z = Math.PI / 2.4;
      const glow = borrowFxLight(group, 0xaaf0ff, 1.2, 6, 2); glow?.position.set(px, 1, pz);
      const lb = makeLabel('🍾', 1.2); lb.position.set(px, 1.3, pz);
      group.add(bottle, lb); live.bottle = bottle;
    } else if (id === 'misafir') {
      const c = makeCharacter(getNpcLook('fisher', 1));
      c.group.position.set(px, 0, pz); c.group.rotation.y = Math.PI / 2 + 0.4;
      const rod = makeRod(); rod.rod.rotation.x = 1.9; c.hand.add(rod.rod);
      const gift = new THREE.Group();
      gift.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.4), new THREE.MeshStandardMaterial({ color: 0xd9483b })), new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.1), new THREE.MeshStandardMaterial({ color: 0xffd75a })));
      gift.position.set(px + 1.6, 0.3, pz + 0.3);
      const lb = makeLabel('MİSAFİR BALIKÇI', 2.2, '#ffe9a8'); lb.position.set(px, 2.5, pz);
      group.add(c.group, gift, lb); live.char = c; live.gift = gift;
    }
    group.traverse((o) => { o.castShadow = true; });
    return live;
  }
  clear() {
    if (!this.cur) return;
    releaseFxLights(this.cur.group);
    this.scene.remove(this.cur.group);
    this.cur.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry && !isSharedGeometry(m.geometry)) m.geometry.dispose();
      for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) if (!isSharedMaterial(mat)) mat.dispose();
    });
    this.cur = null;
  }
}
