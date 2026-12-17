import * as THREE from 'three';
import { waterH } from './layout';

type EffectMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

interface Ring {
  mesh: EffectMesh;
  life: number;
  duration: number;
  size: number;
}

interface Droplet {
  mesh: EffectMesh;
  velocity: THREE.Vector3;
  life: number;
  duration: number;
  size: number;
}

interface FishTrace {
  mesh: EffectMesh;
  dx: number;
  dz: number;
  life: number;
  duration: number;
}

function makeFishGeometry() {
  const fish = new THREE.Shape();
  fish.moveTo(-0.9, 0);
  fish.quadraticCurveTo(-0.45, 0.38, 0.28, 0.2);
  fish.lineTo(0.55, 0.5);
  fish.lineTo(0.49, 0.1);
  fish.lineTo(0.9, 0);
  fish.lineTo(0.49, -0.1);
  fish.lineTo(0.55, -0.5);
  fish.lineTo(0.28, -0.2);
  fish.quadraticCurveTo(-0.45, -0.38, -0.9, 0);
  return new THREE.ShapeGeometry(fish).rotateX(-Math.PI / 2);
}

export class WaterEffects {
  private rings: Ring[] = [];
  private droplets: Droplet[] = [];
  private traces: FishTrace[] = [];
  private ringGeometry = new THREE.RingGeometry(0.3, 0.38, 24).rotateX(-Math.PI / 2);
  private dropletGeometry = new THREE.SphereGeometry(0.055, 6, 4);
  private fishGeometry = makeFishGeometry();

  constructor(private scene: THREE.Scene) {
    for (let i = 0; i < 10; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: 0xb9f2f2, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(this.ringGeometry, material);
      mesh.visible = false;
      mesh.renderOrder = 3;
      scene.add(mesh);
      this.rings.push({ mesh, life: 0, duration: 0, size: 1 });
    }
    for (let i = 0; i < 40; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: 0x9fe8ee, transparent: true, opacity: 0, depthWrite: false,
      });
      const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(this.dropletGeometry, material);
      mesh.visible = false;
      mesh.renderOrder = 3;
      scene.add(mesh);
      this.droplets.push({ mesh, velocity: new THREE.Vector3(), life: 0, duration: 0, size: 1 });
    }
    for (let i = 0; i < 6; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: 0x286b78, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(this.fishGeometry, material);
      mesh.visible = false;
      mesh.renderOrder = 2;
      scene.add(mesh);
      this.traces.push({ mesh, dx: 0, dz: 0, life: 0, duration: 0 });
    }
  }

  cast(at: THREE.Vector3) {
    this.ring(at, 1, 0.75);
    this.splash(at, 7, 1);
  }

  tease(at: THREE.Vector3, count: number) {
    const strength = Math.min(2, count);
    this.ring(at, 0.45 + strength * 0.08, 0.58);
    this.splash(at, strength, 0.55);
  }

  pull(at: THREE.Vector3, fishSize: number) {
    const impact = Math.sqrt(fishSize);
    this.ring(at, 0.7 + impact * 0.32, 0.7);
    this.splash(at, Math.round(5 * impact), impact);
  }

  exit(at: THREE.Vector3, direction: THREE.Vector3, fishSize: number) {
    const impact = Math.sqrt(fishSize);
    this.ring(at, 1.2 + impact * 0.4, 0.9);
    this.splash(at, Math.round(9 * impact), impact * 1.2);
    const length = Math.hypot(direction.x, direction.z) || 1;
    const dx = direction.x / length, dz = direction.z / length;
    for (let i = 0; i < this.traces.length; i++) {
      const trace = this.traces[i];
      trace.life = trace.duration = 0.75;
      trace.dx = dx;
      trace.dz = dz;
      trace.mesh.position.set(
        at.x - dx * (i + 1) * 0.42 * impact,
        at.y + 0.06,
        at.z - dz * (i + 1) * 0.42 * impact,
      );
      trace.mesh.rotation.y = Math.atan2(dx, dz);
      trace.mesh.scale.setScalar((0.3 + impact * 0.08) * (1 - i * 0.09));
      trace.mesh.visible = true;
    }
  }

  update(dt: number, time: number, storm: number) {
    for (const ring of this.rings) {
      if (ring.life <= 0) continue;
      ring.life = Math.max(0, ring.life - dt);
      const age = 1 - ring.life / ring.duration;
      ring.mesh.position.y = waterH(ring.mesh.position.x, ring.mesh.position.z, time, storm) + 0.05;
      ring.mesh.scale.setScalar(ring.size * (0.45 + age * 2.8));
      (ring.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - age) * 0.58;
      if (ring.life === 0) ring.mesh.visible = false;
    }
    for (const drop of this.droplets) {
      if (drop.life <= 0) continue;
      drop.life = Math.max(0, drop.life - dt);
      drop.velocity.y -= 4.5 * dt;
      drop.mesh.position.addScaledVector(drop.velocity, dt);
      const surface = waterH(drop.mesh.position.x, drop.mesh.position.z, time, storm);
      const age = 1 - drop.life / drop.duration;
      (drop.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - age) * 0.8;
      drop.mesh.scale.setScalar(drop.size * (1 - age * 0.45));
      if (drop.life === 0 || drop.mesh.position.y <= surface) drop.mesh.visible = false;
    }
    for (const trace of this.traces) {
      if (trace.life <= 0) continue;
      trace.life = Math.max(0, trace.life - dt);
      trace.mesh.position.x += trace.dx * dt * 0.22;
      trace.mesh.position.z += trace.dz * dt * 0.22;
      trace.mesh.position.y = waterH(trace.mesh.position.x, trace.mesh.position.z, time, storm) + 0.06;
      (trace.mesh.material as THREE.MeshBasicMaterial).opacity = (trace.life / trace.duration) * 0.3;
      if (trace.life === 0) trace.mesh.visible = false;
    }
  }

  clear() {
    for (const effect of this.rings) {
      effect.life = 0;
      effect.mesh.visible = false;
    }
    for (const effect of this.droplets) {
      effect.life = 0;
      effect.mesh.visible = false;
    }
    for (const effect of this.traces) {
      effect.life = 0;
      effect.mesh.visible = false;
    }
  }

  dispose() {
    this.clear();
    for (const effect of this.rings) {
      this.scene.remove(effect.mesh);
      effect.mesh.material.dispose();
    }
    for (const effect of this.droplets) {
      this.scene.remove(effect.mesh);
      effect.mesh.material.dispose();
    }
    for (const effect of this.traces) {
      this.scene.remove(effect.mesh);
      effect.mesh.material.dispose();
    }
    this.ringGeometry.dispose();
    this.dropletGeometry.dispose();
    this.fishGeometry.dispose();
  }

  private ring(at: THREE.Vector3, size: number, duration: number) {
    const ring = this.rings.find((effect) => effect.life <= 0);
    if (!ring) return;
    ring.life = ring.duration = duration;
    ring.size = size;
    ring.mesh.position.set(at.x, at.y + 0.05, at.z);
    ring.mesh.scale.setScalar(size * 0.45);
    (ring.mesh.material as THREE.MeshBasicMaterial).opacity = 0.58;
    ring.mesh.visible = true;
  }

  private splash(at: THREE.Vector3, count: number, impact: number) {
    let spawned = 0;
    for (const drop of this.droplets) {
      if (drop.life > 0) continue;
      const angle = Math.random() * Math.PI * 2;
      const speed = (0.7 + Math.random() * 1.2) * impact;
      drop.life = drop.duration = 0.35 + Math.random() * 0.3;
      drop.size = 0.65 + Math.random() * 0.6;
      drop.mesh.position.set(at.x, at.y + 0.08, at.z);
      drop.mesh.scale.setScalar(drop.size);
      drop.velocity.set(Math.cos(angle) * speed, (1.3 + Math.random() * 1.5) * impact, Math.sin(angle) * speed);
      (drop.mesh.material as THREE.MeshBasicMaterial).opacity = 0.8;
      drop.mesh.visible = true;
      if (++spawned >= count) break;
    }
  }
}
