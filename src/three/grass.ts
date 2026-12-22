import { kemerAlti } from './kemerSekil';
import { registerSeasonMat } from './seasons';
import * as THREE from 'three';
import { coveD, VILLAGE_SPAN, KULUBE_SLOTS, LAKE, SHED, SLOTS, SPOT, groundH, hash, inSeaFront, islandR, isLand, noise, onStair, pathMask, slopeAt } from './layout';

const SPAN = VILLAGE_SPAN * 2; // köy alanı: çimen yoğunluğu ada büyümeden önceki gibi
import { rng } from './models';
import { PALETTE, SHADING } from './palette';

/** Çimen çıkmayacak yerler: bina yuvaları, tezgâhlar, taşlık. */
export function blocked(x: number, z: number, pad = 0) {
  if (kemerAlti(x, z)) return true; // kemer gövdesinin içinde kalan ağaç/çimen dallarını dışarı çıkarmasın
  for (const s of Object.values(SLOTS)) if (s.r > 0 && Math.hypot(x - s.x, z - s.z) < s.r + pad) return true;
  for (const s of KULUBE_SLOTS) if (Math.hypot(x - s.x, z - s.z) < 2.6 + pad) return true;
  if (Math.abs(x - SPOT.balikhane.x) < SHED.hx + pad && Math.abs(z - SPOT.balikhane.z) < SHED.hz + pad) return true;
  if (inSeaFront(x, z, pad)) return true; // tersane / fener önü
  if (Math.hypot(x - SPOT.taslik.x, z - SPOT.taslik.z) < SPOT.taslik.r - 1) return true;
  if (Math.hypot(x - SPOT.pazar.x, z - SPOT.pazar.z) < 6.5 + pad) return true;
  return false;
}

/** Karanın kıyıya işaretli uzaklığı (>0 kara): ada kıyısı, göl ve koy. Kumsal bandı ve çimen dışlaması bundan türer. */
export function coastSd(x: number, z: number) {
  return Math.min(islandR(Math.atan2(z, x)) - Math.hypot(x, z), Math.hypot(x - LAKE.x, z - LAKE.z) - LAKE.r, coveD(x, z));
}

/** extra: zemin dışı çimen yerleri (ör. kaya kemerinin sırtı), dünya koordinatında [x, y, z]. */
export function makeGrass(count: number, uTime: { value: number }, extra: [number, number, number][] = []) {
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
  const inst = new THREE.InstancedMesh(geo, material, count + extra.length);
  const d = new THREE.Object3D(), c = new THREE.Color();
  const a = new THREE.Color(PALETTE.terrain.grassBladeA), b = new THREE.Color(PALETTE.terrain.grassBladeB);
  let n = 0;
  for (let tries = 0; n < count && tries < count * 14; tries++) {
    const x = (rnd() - 0.5) * SPAN, z = (rnd() - 0.5) * SPAN;
    if (!isLand(x, z) || groundH(x, z) < -0.02 || coastSd(x, z) < 2.8 || slopeAt(x, z) > 0.6) continue;
    const pm = pathMask(x, z); // yol genişliği + yumuşak saçak: kenarda kısa tutamlar
    if (pm > 0.3 || blocked(x, z, -0.2) || onStair(x, z)) continue;
    const clump = noise(x * 0.35, z * 0.35);
    const tuft = THREE.MathUtils.smoothstep(noise(x * 0.9 + 5, z * 0.9 + 2), 0.35, 0.62); // küçük öbekler
    if (rnd() > 0.06 + tuft * 0.75 + clump * 0.2) continue;
    const variation = rnd(), fringe = pm > 0.04 ? 0.45 : 1;
    d.position.set(x, groundH(x, z), z); d.rotation.y = variation * Math.PI * 2; d.scale.setScalar((0.55 + rnd() * 0.7 + clump * 0.4) * (0.85 + variation * 0.3) * fringe); d.updateMatrix();
    inst.setMatrixAt(n, d.matrix);
    inst.setColorAt(n, c.copy(a).lerp(b, rnd() * 0.7 + clump * 0.3).multiplyScalar(0.94 + variation * 0.12));
    n++;
  }
  for (const [x, y, z] of extra) {
    const variation = rnd(), clump = noise(x * 0.35, z * 0.35);
    d.position.set(x, y, z); d.rotation.y = variation * Math.PI * 2; d.scale.setScalar((0.6 + rnd() * 0.7 + clump * 0.4) * (0.85 + variation * 0.3)); d.updateMatrix();
    inst.setMatrixAt(n, d.matrix); inst.setColorAt(n, c.copy(a).lerp(b, rnd() * 0.7 + clump * 0.3).multiplyScalar(0.94 + variation * 0.12)); n++;
  }
  // Çimen 6×6 hücreye bölünür: kamera dışındaki hücreler çizilmez (rüzgâr kayması için sınır küresi biraz genişletilir).
  const CELLS = 8, cellOf = (i: number) => {
    const a = inst.instanceMatrix.array;
    return Math.min(CELLS - 1, Math.max(0, Math.floor((a[i * 16 + 12] / SPAN + 0.5) * CELLS))) * CELLS + Math.min(CELLS - 1, Math.max(0, Math.floor((a[i * 16 + 14] / SPAN + 0.5) * CELLS)));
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
  const cols = [0xffffff, 0xfff3b0, 0xffd23f, 0xffffff, 0xf3c6d8, 0xb9a3e8];
  let k = 0;
  for (let tries = 0; k < fn && tries < 8000; tries++) {
    const cx = (rnd() - 0.5) * SPAN, cz = (rnd() - 0.5) * SPAN;
    if (!isLand(cx, cz) || coastSd(cx, cz) < 3.5 || slopeAt(cx, cz) > 0.5 || pathMask(cx, cz) > 0.02 || blocked(cx, cz) || onStair(cx, cz, 1.2) || noise(cx * 0.2 + 40, cz * 0.2) < 0.4) continue;
    const col = cols[Math.floor(rnd() * cols.length)], m = 4 + Math.floor(rnd() * 5);
    for (let j = 0; j < m && k < fn; j++) {
      const x = cx + (rnd() - 0.5) * 1.2, z = cz + (rnd() - 0.5) * 1.2;
      if (pathMask(x, z) > 0.02 || blocked(x, z) || onStair(x, z)) continue;
      d.position.set(x, groundH(x, z) + 0.2 + rnd() * 0.08, z); d.rotation.set(0, 0, 0); d.scale.setScalar(0.7 + rnd() * 0.6); d.updateMatrix();
      fl.setMatrixAt(k, d.matrix);
      fl.setColorAt(k, c.set(rnd() < 0.8 ? col : cols[Math.floor(rnd() * 3)]));
      k++;
    }
  }
  fl.count = k;
  fl.frustumCulled = false;
  // yol çakılları: tek InstancedMesh
  const pn = 900;
  const peb = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 0), new THREE.MeshLambertMaterial({ flatShading: true }), pn);
  let q = 0;
  for (let tries = 0; q < pn && tries < pn * 30; tries++) {
    const x = (rnd() - 0.5) * SPAN, z = (rnd() - 0.5) * SPAN;
    if (!isLand(x, z) || groundH(x, z) < -0.02 || pathMask(x, z) < 0.55 || blocked(x, z, 0.5) || onStair(x, z)) continue;
    d.position.set(x, groundH(x, z) + 0.01, z); d.rotation.set(rnd() * 3, rnd() * 6, 0); d.scale.set(0.7 + rnd() * 1.1, 0.4 + rnd() * 0.4, 0.7 + rnd() * 1.1); d.updateMatrix();
    peb.setMatrixAt(q, d.matrix);
    peb.setColorAt(q, c.setHSL(0.09 + hash(x, z) * 0.03, 0.15 + rnd() * 0.15, 0.5 + rnd() * 0.25));
    q++;
  }
  peb.count = q;
  peb.frustumCulled = false;
  const g = new THREE.Group();
  g.add(chunks, fl, peb);
  return g;
}
