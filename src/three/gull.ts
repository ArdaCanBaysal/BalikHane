// Martı modeli ve uçuş durumları: gelir → kasadan kapar → konar → ürkütülünce (ya da süre dolunca) uçar gider.
import * as THREE from 'three';

export type GullState = 'none' | 'in' | 'grab' | 'out' | 'perched' | 'leaving';
const white = new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 0.7 });
const grey = new THREE.MeshStandardMaterial({ color: 0x8e979f, roughness: 0.7 });
const orange = new THREE.MeshStandardMaterial({ color: 0xf0a22c, roughness: 0.6 });
const dark = new THREE.MeshStandardMaterial({ color: 0x1c1c1f });
const bodyGeo = new THREE.SphereGeometry(0.26, 10, 8).scale(1.5, 0.75, 0.8);
const headGeo = new THREE.SphereGeometry(0.13, 8, 6);
const beakGeo = new THREE.ConeGeometry(0.04, 0.17, 5).rotateZ(-Math.PI / 2);
const wingGeo = new THREE.BoxGeometry(0.22, 0.02, 0.62).translate(0, 0, 0.31);
const tipGeo = new THREE.BoxGeometry(0.2, 0.021, 0.2).translate(0, 0, 0.62);
const tailGeo = new THREE.BoxGeometry(0.2, 0.02, 0.2);
const eyeGeo = new THREE.SphereGeometry(0.02, 5, 4);

export class Gull {
  state: GullState = 'none';
  readonly group = new THREE.Group();
  private wingL = new THREE.Group(); private wingR = new THREE.Group();
  private t = 0; private from = new THREE.Vector3(); private to = new THREE.Vector3(); private dur = 1;
  private held: THREE.Object3D | null = null;
  private onGrab: (() => boolean) | null = null;
  constructor(private scene: THREE.Scene) {
    const body = new THREE.Mesh(bodyGeo, white), head = new THREE.Mesh(headGeo, white);
    head.position.set(0.36, 0.1, 0);
    const beak = new THREE.Mesh(beakGeo, orange); beak.position.set(0.5, 0.08, 0);
    const tail = new THREE.Mesh(tailGeo, grey); tail.position.set(-0.4, 0.02, 0);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(eyeGeo, dark); e.position.set(0.43, 0.14, s * 0.07); this.group.add(e); }
    for (const [w, s] of [[this.wingL, -1], [this.wingR, 1]] as const) {
      w.add(new THREE.Mesh(wingGeo, white), new THREE.Mesh(tipGeo, grey));
      w.position.set(0, 0.08, 0); w.scale.z = s; this.group.add(w);
    }
    this.group.add(body, head, beak, tail);
    this.group.traverse((o) => { o.castShadow = true; });
    this.group.visible = false;
    scene.add(this.group);
  }
  private go(state: GullState, to: THREE.Vector3, dur: number) {
    this.state = state; this.from.copy(this.group.position); this.to.copy(to); this.dur = dur; this.t = 0;
  }
  /** Kasaya doğru uçuşu başlatır; kasaya varınca onGrab çağrılır (true dönerse balık alındı sayılır). */
  start(from: THREE.Vector3, crate: THREE.Vector3, perch: THREE.Vector3, onGrab: () => boolean) {
    this.group.visible = true; this.group.position.copy(from);
    this.perch = perch.clone(); this.crate = crate.clone(); this.onGrab = onGrab;
    this.go('in', this.crate.clone().setY(this.crate.y + 0.6), 4.2);
  }
  perch = new THREE.Vector3(); crate = new THREE.Vector3();
  placePerched(perch: THREE.Vector3) {
    this.group.visible = true; this.perch.copy(perch); this.group.position.copy(perch); this.state = 'perched'; this.attachFish();
  }
  private attachFish() {
    if (this.held) return;
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6).scale(2, 0.6, 0.7), new THREE.MeshStandardMaterial({ color: 0x8aa8b8, roughness: 0.4 }));
    f.position.set(0.55, -0.06, 0); this.group.add(f); this.held = f;
  }
  private dropFish() { if (this.held) { this.group.remove(this.held); this.held = null; } }
  leave(away: THREE.Vector3) { this.dropFish(); this.go('leaving', away, 3.2); }
  get perchedPos() { return this.perch; }

  update(dt: number, time: number) {
    if (this.state === 'none') return;
    this.t += dt;
    const k = Math.min(1, this.t / this.dur);
    const flying = this.state === 'in' || this.state === 'out' || this.state === 'leaving';
    if (flying) {
      const e = k * k * (3 - 2 * k);
      this.group.position.lerpVectors(this.from, this.to, e);
      if (this.state === 'in') this.group.position.y += Math.sin(k * Math.PI) * 1.4 - (1 - k) * 0; // süzülerek iner
      else this.group.position.y += Math.sin(k * Math.PI) * 1.8;
      const dx = this.to.x - this.from.x, dz = this.to.z - this.from.z;
      if (dx * dx + dz * dz > 0.01) this.group.rotation.y = Math.atan2(-dz, dx);
      const flap = Math.sin(time * 16) * 0.8;
      this.wingL.rotation.x = flap; this.wingR.rotation.x = flap;
      this.group.rotation.z = Math.sin(time * 2) * 0.08;
    }
    if (this.state === 'in' && k >= 1) {
      this.state = 'grab'; this.t = 0; this.dur = 0.45;
      if (this.onGrab?.()) { this.attachFish(); } else { this.leave(new THREE.Vector3(this.crate.x - 40, 25, this.crate.z - 40)); }
    } else if (this.state === 'grab') {
      this.wingL.rotation.x = this.wingR.rotation.x = Math.sin(time * 22) * 0.9;
      if (this.t >= this.dur && this.held) this.go('out', this.perch, 2.6);
    } else if (this.state === 'out' && k >= 1) {
      this.state = 'perched'; this.wingL.rotation.x = this.wingR.rotation.x = -1.2 + 0;
    } else if (this.state === 'perched') {
      this.wingL.rotation.x = this.wingR.rotation.x = -1.35; // kanatlar kapalı
      this.group.rotation.y += Math.sin(time * 0.9) * 0.004;
      this.group.position.y = this.perch.y + Math.max(0, Math.sin(time * 3.1)) * 0.015;
    } else if (this.state === 'leaving' && k >= 1) {
      this.state = 'none'; this.group.visible = false;
    }
  }
  dispose() {
    this.scene.remove(this.group);
  }
}
