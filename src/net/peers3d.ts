// Aynı dünyadaki diğer oyuncuların 3B görselleri: humans.ts modeli, şapka renkleri ve isim etiketi.
import * as THREE from 'three';
import { hatDef } from '../game/logic';
import { applyLook, makeCharacter, type Character } from '../three/humans';
import { applyWardrobe } from '../three/wardrobeModels';
import { makeCompanion, type Companion3D } from '../three/wardrobeCompanions';
import { isSharedMaterial } from '../three/palette';
import { isSharedGeometry } from '../three/primitives';
import type { BoatSnapshot } from '../../server/boat';
import { passengerSeat } from '../three/sharedBoat';
import { getPeers, reportPose, smoothToward, type Smooth } from './presence';

interface Peer { c: Character; label: THREE.Sprite; s: Smooth; hat: string; walk: number; blend: number; aboard: boolean; companion?: Companion3D }
const seatPosition = new THREE.Vector3();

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
}

export class Peers {
  private map = new Map<number, Peer>();

  constructor(private scene: THREE.Scene) {}

  update(now: number, dt: number, pos: THREE.Vector3, yaw: number, boat: THREE.Group | null, snapshot: BoatSnapshot | null, hull: number) {
    reportPose(now, pos.x, pos.y, pos.z, yaw);
    const list = getPeers();
    for (const [id, peer] of this.map) {
      if (!list.some((x) => x.id === id)) { dispose(peer); this.map.delete(id); }
    }
    for (const info of list) {
      let peer = this.map.get(info.id);
      if (!peer) {
        const c = makeCharacter({ shirt: 0xc8663f, pants: 0x3a4a5a, skin: 0xf4c9a0, hat: 0xe2b85a, band: 0xd9483b });
        const label = makeLabel(info.name);
        c.group.add(label);
        this.scene.add(c.group);
        peer = { c, label, s: { x: info.p[0], y: info.p[1], z: info.p[2], yaw: info.p[3] }, hat: '', walk: 0, blend: 0, aboard: false };
        this.map.set(info.id, peer);
      }
      if (peer.hat !== info.hat) {
        peer.hat = info.hat;
        const h = hatDef(info.hat);
        peer.c.hat.color.setHex(h.color); peer.c.band.color.setHex(h.band);
        applyLook(peer.c, { hatStyle: h.style });
      }
      if (info.outfit) applyLook(peer.c, info.outfit);
      if (info.wardrobe) applyWardrobe(peer.c, info.wardrobe);
      const compId = info.wardrobe?.companion;
      if (compId && peer.companion?.id !== compId) {
        peer.companion?.dispose();
        peer.companion = makeCompanion(compId);
        this.scene.add(peer.companion.group);
      }
      peer.companion?.update(dt, now / 1000, peer.c.group.position, peer.c.group.rotation.y);
      const seat = snapshot && boat ? passengerSeat(snapshot.passengers, info.id, hull) : null;
      if (seat && boat) {
        peer.aboard = true;
        const worldPos = boat.localToWorld(seatPosition.set(seat.x, seat.y, seat.z));
        peer.s.x = worldPos.x; peer.s.y = worldPos.y; peer.s.z = worldPos.z; peer.s.yaw = boat.rotation.y;
        peer.c.group.position.copy(worldPos);
        peer.c.group.rotation.y = boat.rotation.y;
        peer.blend = 0;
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
    }
  }

  dispose() {
    this.map.forEach(dispose);
    this.map.clear();
  }
}
