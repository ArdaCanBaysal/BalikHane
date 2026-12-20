// Gardırop yoldaşları (yalnız peşinden gelir, güç vermez): martı, kedi, yengeç, papağan.
import * as THREE from 'three';
import { groundH } from './layout';
import { isSharedMaterial, registerSharedMaterial, ROUGHNESS, std, type MatOpts } from './palette';
import { box, cyl, isSharedGeometry, mesh, shadows, sharedGeometry } from './primitives';

export interface Companion3D {
  id: string;
  group: THREE.Group;
  update: (dt: number, t: number, targetPos: THREE.Vector3, targetYaw: number) => void;
  animatePreview: (t: number) => void;
  dispose: () => void;
}

const FLYING = new Set(['marti', 'papagan']);

const compMatCache = new Map<string, THREE.MeshStandardMaterial>();
function compMat(color: number, opts?: MatOpts): THREE.MeshStandardMaterial {
  if (!opts) return std(color);
  const key = `${color}:${opts.roughness ?? ''}:${opts.metalness ?? ''}`;
  let m = compMatCache.get(key);
  if (!m) {
    m = registerSharedMaterial(std(color, opts));
    compMatCache.set(key, m);
  }
  return m;
}

function buildSeagull(root: THREE.Group) {
  const body = new THREE.Group();
  const white = 0xf4f6f8, grey = 0x8fa1b3, beak = 0xf2b830;
  body.add(
    mesh(sharedGeometry('companion:gull:body', () => new THREE.SphereGeometry(0.14, 8, 6).scale(0.85, 0.78, 1.45)), compMat(white, { roughness: ROUGHNESS.matte })),
    mesh(sharedGeometry('companion:gull:head', () => new THREE.SphereGeometry(0.09, 7, 5)), std(white), 0, 0.08, 0.17),
    mesh(sharedGeometry('companion:gull:beak', () => new THREE.ConeGeometry(0.032, 0.14, 5).rotateX(Math.PI / 2)), std(beak), 0, 0.07, 0.28),
    box(0.14, 0.025, 0.15, grey, 0, 0.02, -0.22),
  );
  let wingL: THREE.Group | undefined;
  let wingR: THREE.Group | undefined;
  for (const s of [-1, 1]) {
    body.add(box(0.02, 0.02, 0.02, 0x1a1a1d, s * 0.055, 0.1, 0.22));
    const wing = new THREE.Group();
    wing.position.set(s * 0.1, 0.04, 0.02);
    wing.add(box(0.28, 0.025, 0.14, white, s * 0.14, 0, 0), box(0.12, 0.02, 0.11, grey, s * 0.3, 0, -0.02));
    if (s < 0) wingL = wing; else wingR = wing;
    body.add(wing);
  }
  root.add(body);
  return (t: number, moving: boolean) => {
    const flap = Math.sin(t * (moving ? 11 : 7)) * 0.52;
    if (wingL) wingL.rotation.z = flap;
    if (wingR) wingR.rotation.z = -flap;
    body.position.y = Math.sin(t * 3.2) * 0.06;
  };
}

function buildCat(root: THREE.Group) {
  const body = new THREE.Group();
  const fur = 0xe08636, cream = 0xf7dfc2, dark = 0x221d1a;
  body.add(
    box(0.22, 0.19, 0.38, fur, 0, 0.2, 0),
    box(0.14, 0.12, 0.04, cream, 0, 0.18, 0.18),
    box(0.19, 0.17, 0.18, fur, 0, 0.33, 0.2),
    box(0.08, 0.05, 0.04, cream, 0, 0.29, 0.29),
    box(0.03, 0.02, 0.02, 0xd96b78, 0, 0.31, 0.31),
  );
  for (const s of [-1, 1]) {
    body.add(
      mesh(sharedGeometry('companion:cat:ear', () => new THREE.ConeGeometry(0.045, 0.09, 4)), std(fur), s * 0.065, 0.45, 0.2),
      box(0.024, 0.03, 0.02, dark, s * 0.045, 0.35, 0.29),
    );
  }
  const legs: THREE.Object3D[] = [];
  for (const [lx, lz] of [[-0.07, 0.12], [0.07, 0.12], [-0.07, -0.13], [0.07, -0.13]]) {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.14, lz);
    leg.add(cyl(0.03, 0.026, 0.14, fur, 0, -0.07, 0, 6), box(0.05, 0.03, 0.06, cream, 0, -0.13, 0.01));
    body.add(leg);
    legs.push(leg);
  }
  const tail = new THREE.Group();
  tail.position.set(0, 0.26, -0.18);
  const tailSeg = cyl(0.022, 0.028, 0.24, fur, 0, 0.11, -0.05, 6);
  tailSeg.rotation.x = -0.45;
  tail.add(tailSeg);
  body.add(tail);
  root.add(body);
  return (t: number, moving: boolean) => {
    const amp = moving ? 0.55 : 0.05;
    legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 10 + (i % 2 ? Math.PI : 0) + (i >= 2 ? 1.2 : 0)) * amp; });
    tail.rotation.z = Math.sin(t * 4) * 0.28;
    body.position.y = moving ? Math.abs(Math.sin(t * 10)) * 0.03 : 0;
  };
}

function buildCrab(root: THREE.Group) {
  const body = new THREE.Group();
  const shell = 0xd9483b, belly = 0xf2a36b, dark = 0x1a1a1d;
  body.add(
    mesh(sharedGeometry('companion:crab:shell', () => new THREE.SphereGeometry(0.18, 8, 6).scale(1.25, 0.52, 0.95)), std(shell), 0, 0.13, 0),
    box(0.24, 0.04, 0.18, belly, 0, 0.08, 0),
  );
  let clawL: THREE.Group | undefined;
  let clawR: THREE.Group | undefined;
  for (const s of [-1, 1]) {
    body.add(
      cyl(0.014, 0.014, 0.09, shell, s * 0.07, 0.23, 0.11, 5),
      box(0.032, 0.032, 0.032, dark, s * 0.07, 0.28, 0.11),
    );
    const claw = new THREE.Group();
    claw.position.set(s * 0.18, 0.14, 0.11);
    claw.add(box(0.08, 0.06, 0.11, shell, s * 0.05, 0.03, 0.06), box(0.05, 0.04, 0.08, belly, s * 0.05, 0.06, 0.12));
    if (s < 0) clawL = claw; else clawR = claw;
    body.add(claw);
    for (let k = 0; k < 3; k++) {
      const leg = box(0.12, 0.024, 0.028, shell, s * 0.22, 0.07, 0.05 - k * 0.07);
      leg.rotation.z = -s * 0.45;
      body.add(leg);
    }
  }
  root.add(body);
  return (t: number, moving: boolean) => {
    if (clawL) clawL.rotation.x = Math.sin(t * 4.5) * 0.22 - 0.15;
    if (clawR) clawR.rotation.x = Math.cos(t * 4.5) * 0.22 - 0.15;
    body.rotation.z = moving ? Math.sin(t * 14) * 0.08 : Math.sin(t * 2.5) * 0.03;
  };
}

function buildParrot(root: THREE.Group) {
  const body = new THREE.Group();
  const green = 0x2ea853, red = 0xd94136, blue = 0x2a7de1, yellow = 0xf4c542;
  body.add(
    mesh(sharedGeometry('companion:parrot:body', () => new THREE.SphereGeometry(0.11, 8, 6).scale(0.85, 1.2, 0.9)), std(green)),
    mesh(sharedGeometry('companion:parrot:head', () => new THREE.SphereGeometry(0.085, 7, 5)), std(red), 0, 0.13, 0.04),
    mesh(sharedGeometry('companion:parrot:beak', () => new THREE.ConeGeometry(0.035, 0.08, 5).rotateX(Math.PI * 0.65)), std(yellow), 0, 0.12, 0.13),
    box(0.03, 0.07, 0.06, yellow, 0, 0.22, 0.02),
    box(0.08, 0.025, 0.22, blue, 0, -0.06, -0.14).rotateX(0.35),
  );
  let wingL: THREE.Group | undefined;
  let wingR: THREE.Group | undefined;
  for (const s of [-1, 1]) {
    body.add(box(0.02, 0.02, 0.02, 0x1a1a1d, s * 0.05, 0.15, 0.09));
    const wing = new THREE.Group();
    wing.position.set(s * 0.08, 0.04, 0);
    wing.add(box(0.22, 0.025, 0.12, green, s * 0.11, 0, 0), box(0.1, 0.02, 0.1, blue, s * 0.22, 0, -0.02));
    if (s < 0) wingL = wing; else wingR = wing;
    body.add(wing);
  }
  root.add(body);
  return (t: number, moving: boolean) => {
    const flap = Math.sin(t * (moving ? 14 : 9)) * 0.6;
    if (wingL) wingL.rotation.z = flap;
    if (wingR) wingR.rotation.z = -flap;
    body.position.y = Math.sin(t * 4) * 0.07;
  };
}

export function makeCompanion(id: string): Companion3D {
  const group = new THREE.Group();
  const animate = id === 'marti' ? buildSeagull(group)
    : id === 'kedi' ? buildCat(group)
    : id === 'yengec' ? buildCrab(group)
    : buildParrot(group);
  shadows(group, true, false);

  const pos = new THREE.Vector3();
  const desired = new THREE.Vector3();
  let initialized = false;

  return {
    id,
    group,
    update(dt, t, targetPos, targetYaw) {
      const side = FLYING.has(id) ? 0.95 : 0.78;
      const back = FLYING.has(id) ? 0.85 : 1.15;
      const dx = -Math.sin(targetYaw) * back + Math.cos(targetYaw) * side;
      const dz = -Math.cos(targetYaw) * back - Math.sin(targetYaw) * side;
      const tx = targetPos.x + dx;
      const tz = targetPos.z + dz;
      const ty = FLYING.has(id) ? targetPos.y + 1.65 : Math.max(targetPos.y, groundH(tx, tz));
      desired.set(tx, ty, tz);
      if (!initialized || pos.distanceTo(desired) > 16) {
        pos.copy(desired);
        initialized = true;
      } else {
        const k = 1 - Math.exp(-5.5 * dt);
        pos.lerp(desired, k);
      }
      const dist = Math.hypot(desired.x - pos.x, desired.z - pos.z);
      const moving = dist > 0.14;
      group.position.copy(pos);
      if (moving) {
        const wantYaw = Math.atan2(desired.x - pos.x, desired.z - pos.z);
        const dy = Math.atan2(Math.sin(wantYaw - group.rotation.y), Math.cos(wantYaw - group.rotation.y));
        group.rotation.y += dy * (1 - Math.exp(-8 * dt));
      } else {
        const dy = Math.atan2(Math.sin(targetYaw - group.rotation.y), Math.cos(targetYaw - group.rotation.y));
        group.rotation.y += dy * (1 - Math.exp(-4 * dt));
      }
      animate(t, moving);
    },
    animatePreview(t) {
      animate(t, true);
    },
    dispose() {
      group.removeFromParent();
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        if (!isSharedGeometry(m.geometry)) m.geometry.dispose();
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) if (!isSharedMaterial(mat)) mat.dispose();
      });
    },
  };
}
