import * as THREE from 'three';
import { GUIDE_STEPS } from '../game/guide';
import type { Game } from '../game/state';
import { BENCHES, PIERS, PIER_Y, SLOTS, SPOT, groundH, pierEnd } from './layout';
import type { Node3 } from './scenery';

const clamp = THREE.MathUtils.clamp;

/**
 * Etkin rehber adımının 3D dünya hedefini hesaplar.
 * Dünyada fiziksel bir konumu olmayan (panel) adımlarda veya rehber bitmişse false döner.
 */
export function resolveGuideTarget(
  g: Game,
  mode: string,
  trees: Node3[],
  playerPos: THREE.Vector3,
  out: THREE.Vector3,
): boolean {
  if (g.tutorialSeen || g.guideStep < 0 || g.guideStep >= GUIDE_STEPS.length) return false;
  switch (g.guideStep) {
    case 0:
    case 1: {
      const e = pierEnd(PIERS[0], 3);
      out.set(e.x, PIER_Y, e.z);
      return true;
    }
    case 2: {
      if (mode === 'fishing') return false;
      const e = pierEnd(PIERS[0], 3);
      out.set(e.x, PIER_Y, e.z);
      return true;
    }
    case 3: {
      if (mode === 'cleaning') return false;
      if (g.benches > 0) {
        const b = BENCHES[0];
        out.set(b.x, groundH(b.x, b.z), b.z + 1.25);
      } else {
        out.set(SPOT.balikhane.x, groundH(SPOT.balikhane.x, SPOT.balikhane.z), SPOT.balikhane.z);
      }
      return true;
    }
    case 4: {
      const x = SLOTS.pazar.x - 2.2, z = SLOTS.pazar.z;
      out.set(x, groundH(x, z), z);
      return true;
    }
    case 6: {
      if (mode === 'gather') return false;
      let best: Node3 | null = null;
      let bestD = Infinity;
      for (const n of trees) {
        if (n.fall > 0) continue;
        const d = Math.hypot(n.x - playerPos.x, n.z - playerPos.z);
        if (d < bestD) { bestD = d; best = n; }
      }
      if (best) out.set(best.x, groundH(best.x, best.z), best.z);
      else out.set(SPOT.koru.x, groundH(SPOT.koru.x, SPOT.koru.z), SPOT.koru.z);
      return true;
    }
    default:
      return false;
  }
}

/** Etkin rehber adımının hedef konumunda süzülen 3D ok ve zemin halkası. */
export class GuideArrow {
  private group = new THREE.Group();
  private arrow = new THREE.Group();
  private ring: THREE.Mesh;
  private ringMat: THREE.MeshBasicMaterial;
  private arrowMat: THREE.MeshStandardMaterial;
  private target = new THREE.Vector3();
  private geometries: THREE.BufferGeometry[] = [];

  constructor(private scene: THREE.Scene) {
    this.arrowMat = new THREE.MeshStandardMaterial({
      color: 0xffd24c,
      emissive: 0xffaa00,
      emissiveIntensity: 0.75,
      roughness: 0.3,
      metalness: 0.2,
    });
    const shaftGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.75, 10);
    const headGeo = new THREE.ConeGeometry(0.36, 0.65, 10);
    const ringGeo = new THREE.RingGeometry(0.55, 0.78, 28).rotateX(-Math.PI / 2);
    this.geometries.push(shaftGeo, headGeo, ringGeo);

    const shaft = new THREE.Mesh(shaftGeo, this.arrowMat);
    shaft.position.y = 0.62;
    const head = new THREE.Mesh(headGeo, this.arrowMat);
    head.rotation.x = Math.PI;
    head.position.y = 0.05;
    this.arrow.add(shaft, head);

    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd24c,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ring = new THREE.Mesh(ringGeo, this.ringMat);
    this.ring.position.y = 0.06;
    this.ring.renderOrder = 4;

    this.group.add(this.arrow, this.ring);
    this.group.visible = false;
    this.scene.add(this.group);
  }

  update(
    t: number,
    g: Game,
    opts: { started: boolean; panelOpen: boolean; mode: string; trees: Node3[]; playerPos: THREE.Vector3; cameraPos: THREE.Vector3 },
  ) {
    if (!opts.started || opts.panelOpen || !resolveGuideTarget(g, opts.mode, opts.trees, opts.playerPos, this.target)) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    this.group.position.copy(this.target);
    const dist = this.target.distanceTo(opts.cameraPos);
    const scale = clamp(dist / 24, 1, 2.2);
    this.arrow.scale.setScalar(scale);
    this.arrow.position.y = 2.4 * scale + Math.sin(t * 3.6) * 0.25;
    this.arrow.rotation.y = t * 1.8;

    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    this.ring.scale.setScalar(0.9 + pulse * 0.35);
    this.ringMat.opacity = 0.35 + (1 - pulse) * 0.45;
  }

  dispose() {
    this.scene.remove(this.group);
    this.geometries.forEach((geo) => geo.dispose());
    this.arrowMat.dispose();
    this.ringMat.dispose();
  }
}
