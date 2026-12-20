// Aynı dünyadaki diğer oyuncuların 3B görselleri: humans.ts modeli, şapka renkleri ve isim etiketi.
import * as THREE from 'three';
import { hatDef } from '../game/logic';
import { applyLook, makeCharacter, type Character } from '../three/humans';
import { skinPlayer, type PlayerSkin } from '../three/playerSkin';
import { boatStand, makeRod } from '../three/models';
import { applyRodWardrobe, applyWardrobe } from '../three/wardrobeModels';
import { makeCompanion, type Companion3D } from '../three/wardrobeCompanions';
import { isSharedMaterial } from '../three/palette';
import { isSharedGeometry } from '../three/primitives';
import type { BoatSnapshot } from '../../server/boat';
import { deckSeat } from '../three/sharedBoat';
import { getPeers, reportPose, smoothToward, type Smooth } from './presence';

interface Peer {
  c: Character;
  skin: PlayerSkin | null;
  label: THREE.Sprite;
  s: Smooth;
  hat: string;
  outfitKey: string;
  rod: ReturnType<typeof makeRod>;
  rodKey: string;
  walk: number;
  blend: number;
  aboard: boolean;
  companion?: Companion3D;
}
const seatPosition = new THREE.Vector3();

function disposeGroupChildren(root: THREE.Object3D, c: Character) {
  const keep = new Set<THREE.Material>([c.hat, c.band, c.mats.shirt, c.mats.pants, c.mats.skin, c.mats.hair]);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (!isSharedGeometry(m.geometry)) m.geometry.dispose();
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      if (!isSharedMaterial(mat) && !keep.has(mat)) mat.dispose();
    }
  });
}

function makeLabel(name: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 96;
  const c = canvas.getContext('2d');
  if (c) {
    c.font = '600 48px system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = Math.min(504, c.measureText(name).width + 48);
    c.fillStyle = 'rgba(12, 24, 34, 0.68)';
    c.beginPath(); c.roundRect((512 - w) / 2, 8, w, 80, 28); c.fill();
    c.fillStyle = '#fff';
    c.fillText(name, 256, 50, w - 32);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
  sprite.scale.set(1.6, 0.3, 1);
  sprite.position.y = 2.25;
  return sprite;
}

function dispose(p: Peer) {
  p.companion?.dispose();
  p.c.group.removeFromParent();
  p.label.removeFromParent();
  p.label.material.map?.dispose();
  p.label.material.dispose();
  p.c.group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (!isSharedGeometry(m.geometry)) m.geometry.dispose();
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) if (!isSharedMaterial(mat)) mat.dispose();
  });
  p.c.group.clear();
}

export class Peers {
  private map = new Map<number, Peer>();
  private activeIds = new Set<number>();

  constructor(private scene: THREE.Scene) {}

  update(now: number, dt: number, pos: THREE.Vector3, yaw: number, boat: THREE.Group | null, snapshot: BoatSnapshot | null, hull: number) {
    reportPose(now, pos.x, pos.y, pos.z, yaw);
    const list = getPeers();
    this.activeIds.clear();
    for (const x of list) this.activeIds.add(x.id);
    for (const [id, peer] of this.map) {
      if (!this.activeIds.has(id)) { dispose(peer); this.map.delete(id); }
    }
    for (const info of list) {
      let peer = this.map.get(info.id);
      if (!peer) {
        const c = makeCharacter({ shirt: 0xc8663f, pants: 0x3a4a5a, skin: 0xf4c9a0, hat: 0xe2b85a, band: 0xd9483b });
        const skin = skinPlayer(c), label = makeLabel(info.name);
        c.group.add(label);
        const rod = makeRod();
        rod.rod.scale.setScalar(0.85);
        rod.rod.rotation.set(1.55, 0, 0);
        c.hand.add(rod.rod);
        this.scene.add(c.group);
        peer = { c, skin, label, s: { x: info.p[0], y: info.p[1], z: info.p[2], yaw: info.p[3] }, hat: '', outfitKey: '', rod, rodKey: '', walk: 0, blend: 0, aboard: false };
        this.map.set(info.id, peer);
      }
      if (peer.hat !== info.hat) {
        peer.hat = info.hat;
        const h = hatDef(info.hat);
        peer.c.hat.color.setHex(h.color); peer.c.band.color.setHex(h.band);
        if (h.style !== peer.c.hatStyle) {
          disposeGroupChildren(peer.c.hatGroup, peer.c);
          disposeGroupChildren(peer.c.uniform, peer.c);
        }
        applyLook(peer.c, { hatStyle: h.style });
      }
      if (info.outfit) {
        const ok = `${info.outfit.shirt}|${info.outfit.pants}|${info.outfit.skin}|${info.outfit.hair}|${info.outfit.hairStyle}`;
        if (peer.outfitKey !== ok) { peer.outfitKey = ok; applyLook(peer.c, info.outfit); }
      }
      if (info.wardrobe) applyWardrobe(peer.c, info.wardrobe);
      const rodId = info.wardrobe?.rod ?? 'bambu', rodSkin = info.rodSkin ?? 'klasik', rk = `${rodId}|${rodSkin}`;
      if (peer.rodKey !== rk) {
        peer.rodKey = rk;
        peer.rod.setSkin('klasik');
        peer.rod.setTier(1, 'standart');
        applyRodWardrobe(peer.rod.rod, peer.rod.stick, rodId);
        if (rodSkin !== 'klasik') peer.rod.setSkin(rodSkin);
      }
      const compId = info.wardrobe?.companion;
      if (compId !== peer.companion?.id) {
        peer.companion?.dispose();
        peer.companion = compId ? makeCompanion(compId) : undefined;
        if (peer.companion) this.scene.add(peer.companion.group);
      }
      peer.companion?.update(dt, now / 1000, peer.c.group.position, peer.c.group.rotation.y);
      const seat = snapshot && boat ? deckSeat(boatStand(boat), snapshot.passengers, info.id, hull) : null;
      if (seat && boat) {
        peer.aboard = true;
        const worldPos = boat.localToWorld(seatPosition.set(seat.x, seat.y, seat.z));
        peer.s.x = worldPos.x; peer.s.y = worldPos.y; peer.s.z = worldPos.z; peer.s.yaw = boat.rotation.y;
        peer.c.group.position.copy(worldPos);
        peer.c.group.rotation.y = boat.rotation.y;
        peer.blend = 0;
        peer.skin?.update(dt, { speed: 0 });
        continue;
      }
      if (peer.aboard) {
        peer.aboard = false;
      }
      const moved = smoothToward(peer.s, info.p, dt);
      const speed = dt > 0 ? moved / dt : 0;
      peer.blend += (Math.min(1, speed / 3) - peer.blend) * (1 - Math.exp(-10 * dt));
      peer.walk += moved * 3.2;
      const c = peer.c, sw = Math.sin(peer.walk) * 0.7 * peer.blend;
      c.group.position.set(peer.s.x, peer.s.y + Math.abs(Math.sin(peer.walk)) * 0.05 * peer.blend, peer.s.z);
      c.group.rotation.y = peer.s.yaw;
      c.legL.rotation.x = sw; c.legR.rotation.x = -sw;
      c.armL.rotation.x = -sw * 0.7; c.armR.rotation.x = sw * 0.7;
      c.kneeL.rotation.x = Math.max(0, -Math.sin(peer.walk)) * 0.7 * peer.blend;
      c.kneeR.rotation.x = Math.max(0, Math.sin(peer.walk)) * 0.7 * peer.blend;
      peer.skin?.update(dt, { speed });
    }
  }

  dispose() {
    this.map.forEach(dispose);
    this.map.clear();
  }
}
