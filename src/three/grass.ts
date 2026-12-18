import { registerSeasonMat } from './seasons';
import * as THREE from 'three';
import { KULUBE_SLOTS, SLOTS, SPOT, groundH, isLand, noise, pathMask } from './layout';
import { rng } from './models';
import { PALETTE, SHADING } from './palette';

/** Çimen çıkmayacak yerler: bina yuvaları, tezgâhlar, taşlık. */
export function blocked(x: number, z: number, pad = 0) {
  for (const s of Object.values(SLOTS)) if (s.r > 0 && Math.hypot(x - s.x, z - s.z) < s.r + pad) return true;
  for (const s of KULUBE_SLOTS) if (Math.hypot(x - s.x, z - s.z) < 2.6 + pad) return true;
  if (Math.abs(x - SPOT.balikhane.x) < 10.4 + pad && Math.abs(z - SPOT.balikhane.z) < 5.6 + pad) return true;
  if (Math.hypot(x - SPOT.taslik.x, z - SPOT.taslik.z) < SPOT.taslik.r - 1) return true;
  if (Math.hypot(x - SPOT.pazar.x, z - SPOT.pazar.z) < 6.5 + pad) return true;
  return false;
}

export function makeGrass(count: number, uTime: { value: number }) {
  const rnd = rng(21);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.03, 0, 0, 0.03, 0, 0, 0.01, 0.16, 0.015, -0.03, 0, 0, 0.01, 0.16, 0.015, 0, 0.3, 0.05]), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
  const material = registerSeasonMat('ground', new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float sw = sin(uTime*1.7 + instanceMatrix[3].x*0.6 + instanceMatrix[3].z*0.45) + sin(uTime*2.9 + instanceMatrix[3].x*1.3)*0.4;
      transformed.x += sw * 0.09 * position.y * 2.2; transformed.z += sw * 0.05 * position.y * 2.2;`);
  };
  const inst = new THREE.InstancedMesh(geo, material, count);
  const d = new THREE.Object3D(), c = new THREE.Color();
  const a = new THREE.Color(PALETTE.terrain.grassBladeA), b = new THREE.Color(PALETTE.terrain.grassBladeB);
  let n = 0;
  for (let tries = 0; n < count && tries < count * 5; tries++) {
    const x = (rnd() - 0.5) * 136, z = (rnd() - 0.5) * 136;
    if (!isLand(x, z) || groundH(x, z) < -0.02 || pathMask(x, z) > 0.15 || blocked(x, z, -0.2)) continue;
    const clump = noise(x * 0.35, z * 0.35);
    if (rnd() > 0.4 + clump * 0.8) continue;
    const variation = rnd();
    d.position.set(x, 0, z); d.rotation.y = variation * Math.PI * 2; d.scale.setScalar((0.55 + rnd() * 0.7 + clump * 0.4) * (0.85 + variation * 0.3)); d.updateMatrix();
    inst.setMatrixAt(n, d.matrix);
    inst.setColorAt(n, c.copy(a).lerp(b, rnd() * 0.7 + clump * 0.3).multiplyScalar(0.94 + variation * 0.12));
    n++;
  }
  // Çimen 6×6 hücreye bölünür: kamera dışındaki hücreler çizilmez (rüzgâr kayması için sınır küresi biraz genişletilir).
  const CELLS = 6, cellOf = (i: number) => {
    const a = inst.instanceMatrix.array;
    return Math.min(CELLS - 1, Math.max(0, Math.floor((a[i * 16 + 12] / 136 + 0.5) * CELLS))) * CELLS + Math.min(CELLS - 1, Math.max(0, Math.floor((a[i * 16 + 14] / 136 + 0.5) * CELLS)));
  };
  const ids: number[][] = Array.from({ length: CELLS * CELLS }, () => []);
  for (let i = 0; i < n; i++) ids[cellOf(i)].push(i);
  const chunks = new THREE.Group();
  for (const list of ids) {
    if (!list.length) continue;
    const part = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach((src, j) => {
      part.instanceMatrix.array.set(inst.instanceMatrix.array.subarray(src * 16, src * 16 + 16), j * 16);
      part.setColorAt(j, c.fromArray(inst.instanceColor!.array as Float32Array, src * 3));
    });
    part.computeBoundingSphere();
    part.boundingSphere!.radius += 0.5;
    part.receiveShadow = true;
    chunks.add(part);
  }

  const fn = Math.round(count / 110);
  const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.07, 1), new THREE.MeshLambertMaterial({ flatShading: SHADING.flat }), fn);
  const cols = PALETTE.accent.flowers;
  let k = 0;
  for (let tries = 0; k < fn && tries < fn * 30; tries++) {
    const x = (rnd() - 0.5) * 130, z = (rnd() - 0.5) * 130;
    if (!isLand(x, z) || groundH(x, z) < -0.02 || pathMask(x, z) > 0.1 || blocked(x, z) || noise(x * 0.2 + 40, z * 0.2) < 0.45) continue;
    d.position.set(x, 0.2 + rnd() * 0.08, z); d.rotation.set(0, 0, 0); d.scale.setScalar(0.7 + rnd() * 0.6); d.updateMatrix();
    fl.setMatrixAt(k, d.matrix);
    fl.setColorAt(k, c.set(cols[Math.floor(rnd() * cols.length)]));
    k++;
  }
  fl.count = k;
  fl.frustumCulled = false;
  const g = new THREE.Group();
  g.add(chunks, fl);
  return g;
}
