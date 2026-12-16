// Sabit dünya: gökyüzü, deniz, arazi, çimen, ağaçlar, kayalar, iskeleler.
import * as THREE from 'three';
import { COVE, HMAP, LAKE, PIERS, PIER_Y, SLOTS, KULUBE_SLOTS, SPOT, WATER_Y, groundH, isLand, noise, pathMask, pierAt } from './layout';
import { ball, box, cyl, gradientColors, lampPost, lantern, leafMat, makeCrate, makeLabel, makeLeafy, makePine, makeRock, mesh, rng, roofMat, shadows } from './models';
import { PALETTE, ROUGHNESS, SHADING, std, vertexStd } from './palette';
import { getTexture } from './textures';

export interface Obstacle { x: number; z: number; r: number }
export interface Node3 { x: number; z: number; obj: THREE.Object3D; hits: number; shake: number }

const sstep = THREE.MathUtils.smoothstep;

// ---------- gökyüzü ----------
export function makeSky() {
  const uniforms = {
    zenith: { value: new THREE.Color(PALETTE.sky.zenith) }, horizon: { value: new THREE.Color(PALETTE.sky.horizon) },
    sunCol: { value: new THREE.Color(PALETTE.sky.sun) }, sunDir: { value: new THREE.Vector3(0.5, 0.6, 0.3).normalize() },
  };
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform vec3 zenith, horizon, sunCol, sunDir; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        vec3 col = mix(horizon, zenith, pow(clamp(d.y, 0.0, 1.0), 0.55));
        col = mix(col, horizon * 0.85, clamp(-d.y * 4.0, 0.0, 1.0));
        float s = max(dot(d, sunDir), 0.0);
        col += sunCol * (pow(s, 900.0) * 6.0 + pow(s, 14.0) * 0.3);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), m);
  sky.frustumCulled = false;
  return { sky, uniforms };
}

function makeStars() {
  const rnd = rng(99);
  const n = 900, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, y = rnd() * 0.95 + 0.05, r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * r * 850, y * 850, Math.sin(a) * r * 850], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: PALETTE.neutral.white, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
}

// ---------- su ----------
function makeWater(hmap: THREE.DataTexture) {
  const uniforms = {
    uTime: { value: 0 }, uStorm: { value: 0 }, hmap: { value: hmap },
    shallow: { value: new THREE.Color(PALETTE.water.shallow) }, deep: { value: new THREE.Color(PALETTE.water.deep) },
    skyCol: { value: new THREE.Color(PALETTE.sky.waterReflection) }, sunCol: { value: new THREE.Color(PALETTE.sky.sun) },
    fogCol: { value: new THREE.Color(PALETTE.sky.horizon) }, sunDir: { value: new THREE.Vector3(0.5, 0.6, 0.3).normalize() },
    fogNear: { value: 90 }, fogFar: { value: 420 },
  };
  const waves = `
    uniform float uStorm;
    float waveH(vec2 p, float t){
      float a = 1.0 + uStorm * 2.2;
      return (sin(p.x*0.21 + t*1.1)*0.09 + sin(p.y*0.17 + t*0.8)*0.09 + sin((p.x+p.y)*0.43 + t*1.7)*0.035) * a;
    }`;
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true,
    vertexShader: `uniform float uTime; varying vec3 vW; ${waves}
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); w.y += waveH(w.xz, uTime); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float uTime, fogNear, fogFar; uniform sampler2D hmap; uniform vec3 shallow, deep, skyCol, sunCol, fogCol, sunDir; varying vec3 vW; ${waves}
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float surf(vec2 p){ return waveH(p,uTime) + (noise(p*1.7 + uTime*0.6) + noise(p*3.9 - uTime*0.9)*0.5)*0.035; }
      void main(){
        vec2 p = vW.xz; float e = 0.25;
        float h0 = surf(p), hx = surf(p+vec2(e,0.0)), hz = surf(p+vec2(0.0,e));
        vec3 smoothN = normalize(vec3(-(hx-h0)/e, 1.0, -(hz-h0)/e));
        vec3 flatN = normalize(cross(dFdy(vW), dFdx(vW)));
        if (flatN.y < 0.0) flatN = -flatN;
        vec3 n = normalize(mix(flatN, smoothN, 0.14));
        vec3 V = normalize(cameraPosition - vW);
        vec2 uv = p / ${(HMAP * 2).toFixed(1)} + 0.5;
        float ground = (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) ? -3.0 : texture2D(hmap, uv).r * 4.0 - 3.0;
        float depth = max(0.0, vW.y - ground);
        vec3 col = mix(shallow, deep, smoothstep(0.12, 2.0, depth));
        float fres = pow(1.0 - max(dot(n, V), 0.0), 3.2);
        col = mix(col, skyCol, fres * 0.72);
        vec3 H = normalize(sunDir + V);
        float glint = pow(max(dot(n, H), 0.0), 180.0) * 2.4 + pow(max(dot(n, H), 0.0), 24.0) * 0.25;
        col += sunCol * glint;
        float edge = depth + sin(uTime*1.3 + p.x*0.35 + p.y*0.25)*0.06;
        float foam = smoothstep(0.42, 0.04, edge) * (0.58 + 0.42*noise(p*2.6 + uTime*0.55));
        foam += smoothstep(0.11, 0.0, abs(edge - 0.68)) * 0.35 * noise(p*3.1 - uTime*0.45);
        foam += uStorm * smoothstep(0.68, 0.94, noise(p*0.65 + uTime*0.35)) * 0.35;
        vec3 foamCol = mix(vec3(0.96), skyCol * 0.6 + vec3(0.4), 0.35);
        col = mix(col, foamCol, clamp(foam, 0.0, 1.0) * 0.88);
        float alpha = mix(0.44, 0.96, smoothstep(0.0, 1.4, depth)) + foam*0.42 + fres*0.28;
        float fog = smoothstep(fogNear, fogFar, distance(cameraPosition, vW));
        col = mix(col, fogCol, fog);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }`,
  });
  const geo = new THREE.PlaneGeometry(2, 2, 240, 240);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const warp = (u: number) => u * (95 + 805 * Math.pow(Math.abs(u), 3));
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, warp(pos.getX(i)));
    pos.setY(i, warp(pos.getY(i)));
  }
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  const water = new THREE.Mesh(geo, material);
  water.position.y = WATER_Y;
  water.renderOrder = 2;
  water.frustumCulled = false;
  return { water, uniforms };
}

function makeHeightMap() {
  const N = 256, data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = ((i + 0.5) / N - 0.5) * HMAP * 2, z = ((j + 0.5) / N - 0.5) * HMAP * 2;
    const v = Math.round(((groundH(x, z) + 3) / 4) * 255);
    data.set([v, v, v, 255], (j * N + i) * 4);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// ---------- zemin ----------
function makeTerrain() {
  const geo = new THREE.PlaneGeometry(HMAP * 2, HMAP * 2, 300, 300);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const gA = new THREE.Color(PALETTE.terrain.grassA), gB = new THREE.Color(PALETTE.terrain.grassB), gC = new THREE.Color(PALETTE.terrain.grassC);
  const path = new THREE.Color(PALETTE.terrain.path), sand = new THREE.Color(PALETTE.terrain.sand), wet = new THREE.Color(PALETTE.terrain.wetSand), bed = new THREE.Color(PALETTE.terrain.seaBed);
  const mud = new THREE.Color(PALETTE.terrain.mud), stone = new THREE.Color(PALETTE.stone.mid);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = groundH(x, z);
    pos.setY(i, h + (h > -0.05 ? (noise(x * 0.5, z * 0.5) - 0.5) * 0.05 : 0));
    c.copy(gA).lerp(gB, noise(x * 0.16, z * 0.16)).lerp(gC, noise(x * 0.9 + 9, z * 0.9) * 0.35);
    if (h > -0.3) c.lerp(path, pathMask(x, z) * (0.85 + noise(x * 3, z * 3) * 0.15));
    const dl = Math.hypot(x - LAKE.x, z - LAKE.z), dc = Math.hypot(x - COVE.x, z - COVE.z), dt = Math.hypot(x - SPOT.taslik.x, z - SPOT.taslik.z);
    const nearLake = dl < LAKE.r + 4;
    c.lerp(nearLake ? mud : sand, sstep(-h + (noise(x * 0.6, z * 0.6) - 0.5) * 0.12, 0.02, 0.2));
    c.lerp(stone, sstep(COVE.r + 7 - dc, 0, 4) * 0.75 * (h > -0.6 ? 1 : 0.4));
    c.lerp(stone, sstep(SPOT.taslik.r + 1 - dt, 0, 3) * 0.6);
    c.lerp(wet, sstep(-h, 0.45, 0.7) * 0.8);
    c.lerp(bed, sstep(-h, 0.9, 2.3));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const m = mesh(geo, vertexStd({ map: getTexture('terrain', 60, 60), roughness: ROUGHNESS.matte }));
  m.receiveShadow = true;
  return m;
}

/** Çimen çıkmayacak yerler: bina yuvaları, tezgâhlar, taşlık. */
function blocked(x: number, z: number, pad = 0) {
  for (const s of Object.values(SLOTS)) if (s.r > 0 && Math.hypot(x - s.x, z - s.z) < s.r + pad) return true;
  for (const s of KULUBE_SLOTS) if (Math.hypot(x - s.x, z - s.z) < 2.6 + pad) return true;
  if (Math.abs(x - SPOT.balikhane.x) < 10.4 + pad && Math.abs(z - SPOT.balikhane.z) < 5.6 + pad) return true;
  if (Math.hypot(x - SPOT.taslik.x, z - SPOT.taslik.z) < SPOT.taslik.r - 1) return true;
  if (Math.hypot(x - SPOT.pazar.x, z - SPOT.pazar.z) < 6.5 + pad) return true;
  return false;
}

function makeGrass(count: number, uTime: { value: number }) {
  const rnd = rng(21);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.03, 0, 0, 0.03, 0, 0, 0.01, 0.16, 0.015, -0.03, 0, 0, 0.01, 0.16, 0.015, 0, 0.3, 0.05]), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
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
    d.position.set(x, 0, z); d.rotation.y = rnd() * Math.PI * 2; d.scale.setScalar(0.55 + rnd() * 0.7 + clump * 0.4); d.updateMatrix();
    inst.setMatrixAt(n, d.matrix);
    inst.setColorAt(n, c.copy(a).lerp(b, rnd() * 0.7 + clump * 0.3));
    n++;
  }
  inst.count = n;
  inst.receiveShadow = true;
  inst.frustumCulled = false;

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
  g.add(inst, fl);
  return g;
}

function makePier(p: (typeof PIERS)[number], rnd: () => number) {
  const g = new THREE.Group();
  const w = p.halfW * 2 + 0.2;
  const plank = PALETTE.wood.pierPlanks;
  const plankMap = getTexture('pier', 2, 1);
  const beamMap = getTexture('pier', 1, 6);
  const pileMap = getTexture('pier', 1, 2);
  const n = Math.floor((p.len + 1.5) / 0.5);
  for (let i = 0; i < n; i++) {
    const b = box(w + (rnd() - 0.5) * 0.12, 0.12, 0.44, plank[i % 4], (rnd() - 0.5) * 0.05, PIER_Y - 0.06 + (rnd() - 0.5) * 0.015, -1.5 + i * 0.5 + 0.25, { roughness: ROUGHNESS.plank, map: plankMap });
    b.rotation.y = (rnd() - 0.5) * 0.02;
    g.add(b);
  }
  for (const s of [-1, 1]) g.add(box(0.14, 0.16, p.len + 1.5, PALETTE.wood.oakDark, s * (p.halfW + 0.02), PIER_Y - 0.2, (p.len - 1.5) / 2, { map: beamMap }));
  for (let z = 1; z <= p.len + 0.2; z += 4.3) {
    for (const s of [-1, 1]) {
      g.add(cyl(0.17, 0.19, 4.2, PALETTE.wood.dark, s * (p.halfW + 0.2), -1.4, z, 10, { map: pileMap }));
      g.add(mesh(new THREE.TorusGeometry(0.19, 0.035, 6, 14).rotateX(Math.PI / 2), std(PALETTE.accent.rope), s * (p.halfW + 0.2), 0.45, z));
    }
  }
  g.add(cyl(0.06, 0.07, 2.6, PALETTE.wood.lampPost, p.halfW, 1.5, p.len - 0.3, 8), box(0.5, 0.06, 0.06, PALETTE.wood.lampPost, p.halfW - 0.22, 2.75, p.len - 0.3), lantern(p.halfW - 0.42, 2.48, p.len - 0.3));
  if (p.region === 0) {
    const ring = mesh(new THREE.TorusGeometry(0.3, 0.09, 10, 22), std(PALETTE.accent.buoy), -p.halfW - 0.05, 0.75, p.len - 4.6);
    ring.rotation.y = Math.PI / 2;
    g.add(ring, cyl(0.3, 0.26, 0.6, PALETTE.wood.timber, -0.95, PIER_Y + 0.3, p.len - 0.6, 12, { map: getTexture('pier', 2, 1) }));
  }
  g.position.set(p.x, 0, p.z);
  g.rotation.y = Math.atan2(p.dx, p.dz);
  return shadows(g) as THREE.Group;
}

export interface Scenery {
  sky: THREE.Mesh; skyU: ReturnType<typeof makeSky>['uniforms'];
  stars: THREE.Points;
  waterU: ReturnType<typeof makeWater>['uniforms'];
  clouds: THREE.Group[]; cloudMat: THREE.MeshStandardMaterial;
  birds: { g: THREE.Group; wl: THREE.Mesh; wr: THREE.Mesh; r: number; h: number; sp: number; ph: number }[];
  shadowFish: { m: THREE.Mesh; cx: number; cz: number; r: number; sp: number; ph: number }[];
  obstacles: Obstacle[];
  trees: Node3[]; stones: Node3[];
  crates: { setFill: (f: number) => void }[];
  lights: THREE.PointLight[];
}

export function buildScenery(scene: THREE.Scene, gfx: number): Scenery {
  const obstacles: Obstacle[] = [];
  const rnd = rng(7);
  const world = new THREE.Group();
  scene.add(world);

  const { sky, uniforms: skyU } = makeSky();
  const stars = makeStars();
  scene.add(sky, stars);
  const hmap = makeHeightMap();
  const { water, uniforms: waterU } = makeWater(hmap);
  scene.add(water, makeTerrain());
  scene.add(mesh(new THREE.CircleGeometry(1000, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: PALETTE.water.floor }), 0, -2.65, 0));

  // --- iskeleler ve kıyı kasaları ---
  const crates: Scenery['crates'] = [];
  const lights: THREE.PointLight[] = [];
  for (const p of PIERS) {
    world.add(makePier(p, rnd));
    const l = makeLabel(p.name, 2.6); l.position.set(p.x + p.dx * 2, 4.6, p.z + p.dz * 2); scene.add(l);
    const c = makeCrate(1.3);
    c.group.position.set(p.x - p.dz * 2.6 - p.dx * 2.2, 0, p.z + p.dx * 2.6 - p.dz * 2.2);
    c.group.rotation.y = Math.atan2(p.dx, p.dz);
    c.setFill(0);
    world.add(c.group);
    crates.push(c);
    obstacles.push({ x: c.group.position.x, z: c.group.position.z, r: 0.8 });
    const pl = new THREE.PointLight(PALETTE.glow.lampEmissive, 0, 16, 1.6);
    pl.position.set(p.x + p.dx * (p.len - 0.3), 2.5, p.z + p.dz * (p.len - 0.3));
    scene.add(pl); lights.push(pl);
  }

  // --- meydan: sipariş panosu, fenerler, banklar, kuyu ---
  const pano = new THREE.Group();
  const panoWood = getTexture('pier', 2, 1);
  const panoPost = getTexture('pier', 1, 2);
  pano.add(
    cyl(0.08, 0.09, 2.4, PALETTE.wood.dark, -0.9, 1.2, 0, 8, { map: panoPost }),
    cyl(0.08, 0.09, 2.4, PALETTE.wood.dark, 0.9, 1.2, 0, 8, { map: panoPost }),
    box(2.1, 1.3, 0.1, PALETTE.wood.oak, 0, 1.6, 0, { map: panoWood }),
    box(2.3, 0.16, 0.5, PALETTE.roof.redLow, 0, 2.4, 0, { map: getTexture('roof', 2, 1) }),
  );
  for (let i = 0; i < 3; i++) pano.add(box(0.5, 0.65, 0.02, PALETTE.wall.cream, -0.65 + i * 0.65, 1.6 + (i % 2) * 0.1, 0.06));
  pano.position.set(SPOT.pano.x, 0, SPOT.pano.z); pano.rotation.y = -Math.PI / 2;
  world.add(pano);
  obstacles.push({ x: SPOT.pano.x, z: SPOT.pano.z, r: 1.1 });
  const l2 = makeLabel('PANO', 1.8); l2.position.set(SPOT.pano.x, 3.3, SPOT.pano.z); scene.add(l2);
  for (const [x, z] of [[-1.8, 46], [1.8, 36], [-1.8, 24], [1.8, 12], [-1.8, 4], [8, 3.6], [-10, 3.6], [-20, 3.6], [1.8, -8], [-12, -11.4], [12, -11.4], [9, 28], [-6, 36.5]]) {
    world.add(lampPost(x, z));
    obstacles.push({ x, z, r: 0.25 });
    if (lights.length < 12) { const pl = new THREE.PointLight(PALETTE.glow.lampEmissive, 0, 15, 1.6); pl.position.set(x + 0.4, 2.5, z); scene.add(pl); lights.push(pl); }
  }
  const well = new THREE.Group();
  well.add(cyl(0.9, 1, 0.8, PALETTE.stone.mid, 0, 0.4, 0, 14, { roughness: ROUGHNESS.matte, map: getTexture('stone', 4, 1) }), cyl(0.7, 0.7, 0.05, PALETTE.roof.blueLow, 0, 0.7, 0, 14), cyl(0.07, 0.07, 2, PALETTE.wood.dark, -0.8, 1.4, 0, 6, { map: getTexture('pier', 1, 2) }), cyl(0.07, 0.07, 2, PALETTE.wood.dark, 0.8, 1.4, 0, 6, { map: getTexture('pier', 1, 2) }));
  const wr = mesh(gradientColors(new THREE.ConeGeometry(1.4, 0.8, 4), PALETTE.roof.redLow, PALETTE.roof.redHigh), roofMat, 0, 2.8, 0); wr.rotation.y = Math.PI / 4;
  well.add(wr);
  well.position.set(6.5, 0, -10.5);
  world.add(well);
  obstacles.push({ x: 6.5, z: -10.5, r: 1.3 });

  // --- koru (odun) ve taşlık (taş): tıklanabilir düğümler ---
  const trees: Node3[] = [], stones: Node3[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rnd() * 0.3, r = 2.5 + rnd() * (SPOT.koru.r - 2.5);
    const x = SPOT.koru.x + Math.cos(a) * r, z = SPOT.koru.z + Math.sin(a) * r;
    if (!isLand(x, z) || pathMask(x, z) > 0.2) continue;
    const t = i % 3 === 0 ? makePine(rnd) : makeLeafy(rnd, PALETTE.terrain.koruLow, PALETTE.terrain.bushHigh);
    t.scale.setScalar(1 + rnd() * 0.5); t.position.set(x, 0, z);
    world.add(t);
    trees.push({ x, z, obj: t, hits: 0, shake: 0 });
    obstacles.push({ x, z, r: 0.55 });
  }
  const l3 = makeLabel('KORU', 2.4); l3.position.set(SPOT.koru.x, 7.5, SPOT.koru.z); scene.add(l3);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, r = 1.5 + rnd() * (SPOT.taslik.r - 2.5);
    const x = SPOT.taslik.x + Math.cos(a) * r, z = SPOT.taslik.z + Math.sin(a) * r;
    const s = 1 + rnd() * 0.8;
    const k = makeRock(s, rnd, PALETTE.stone.rockMid, PALETTE.stone.light);
    k.position.set(x, s * 0.35, z);
    world.add(k);
    stones.push({ x, z, obj: k, hits: 0, shake: 0 });
    obstacles.push({ x, z, r: s * 0.85 });
  }
  const l4 = makeLabel('TAŞLIK', 2.4); l4.position.set(SPOT.taslik.x, 4.5, SPOT.taslik.z); scene.add(l4);

  // --- süs ağaçları, çalılar, kayalar ---
  let placed = 0;
  for (let tries = 0; placed < 120 && tries < 4000; tries++) {
    const x = (rnd() - 0.5) * 132, z = (rnd() - 0.5) * 132;
    if (!isLand(x, z) || groundH(x, z) < -0.01 || pathMask(x, z) > 0 || blocked(x, z, 2.2)) continue;
    if (Math.abs(x) < 4 && z > 0) continue; // ana yol
    if (z > 20 && z < 40 && Math.abs(x) < 28) continue; // meydan
    if (Math.hypot(x - SPOT.koru.x, z - SPOT.koru.z) < SPOT.koru.r + 1) continue;
    if (pierAt(x, z, 3)) continue;
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 2.5) continue;
    if (obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 2.2)) continue;
    const t = placed % 3 === 1 ? makeLeafy(rnd) : makePine(rnd);
    t.scale.setScalar(0.85 + rnd() * 0.8); t.position.set(x, 0, z); t.rotation.y = rnd() * 6;
    world.add(t);
    obstacles.push({ x, z, r: 0.5 });
    placed++;
  }
  for (let i = 0; i < 140; i++) {
    const x = (rnd() - 0.5) * 128, z = (rnd() - 0.5) * 128;
    if (!isLand(x, z) || pathMask(x, z) > 0 || blocked(x, z, 0.6) || obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.6)) continue;
    const s = 0.3 + rnd() * 0.35;
    const b = mesh(gradientColors(new THREE.IcosahedronGeometry(s, 1), PALETTE.terrain.leafLow, PALETTE.terrain.bushHigh), leafMat, x, s * 0.6, z);
    b.scale.y = 0.8; b.rotation.y = rnd() * 6;
    world.add(b);
  }
  // kıyı ve koy kayaları
  for (let i = 0; i < 90; i++) {
    const cove = i < 34, lake = i >= 34 && i < 46;
    let x: number, z: number;
    if (cove) { const a = rnd() * Math.PI * 2, r = COVE.r - 1.5 + rnd() * 6; x = COVE.x + Math.cos(a) * r; z = COVE.z + Math.sin(a) * r; }
    else if (lake) { const a = rnd() * Math.PI * 2, r = LAKE.r + 0.5 + rnd() * 2; x = LAKE.x + Math.cos(a) * r; z = LAKE.z + Math.sin(a) * r; }
    else { const a = rnd() * Math.PI * 2, r = 54 + rnd() * 14; x = Math.cos(a) * r; z = Math.sin(a) * r; }
    const h = groundH(x, z);
    if (h < -1.7 || pathMask(x, z) > 0 || pierAt(x, z, 2.5) || (cove && Math.abs(z - 2) < 3 && x < 60)) continue;
    const s = (cove ? 0.8 : 0.45) + rnd() * (cove ? 1.9 : 1.2);
    const k = makeRock(s, rnd);
    k.position.set(x, h + s * 0.25, z);
    world.add(k);
    if (h > -0.1) obstacles.push({ x, z, r: s * 0.9 });
  }
  // göl kenarı sazlar
  const reedMat = std(PALETTE.terrain.reed);
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2, r = LAKE.r - 1.2 + rnd() * 2.2;
    const x = LAKE.x + Math.cos(a) * r, z = LAKE.z + Math.sin(a) * r;
    if (pierAt(x, z, 1.5)) continue;
    const reed = mesh(new THREE.ConeGeometry(0.05, 1 + rnd() * 0.9, 4), reedMat, x, groundH(x, z) + 0.5, z);
    reed.rotation.set((rnd() - 0.5) * 0.25, 0, (rnd() - 0.5) * 0.25);
    world.add(reed);
    if (i % 5 === 0) world.add(mesh(new THREE.CapsuleGeometry(0.05, 0.22, 3, 6), std(PALETTE.terrain.reedTip), x, groundH(x, z) + 1.15, z));
  }
  // göl üstü nilüferler
  for (let i = 0; i < 16; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * (LAKE.r - 4);
    const x = LAKE.x + Math.cos(a) * r, z = LAKE.z + Math.sin(a) * r;
    if (pierAt(x, z, 2.5)) continue;
    const pad = mesh(new THREE.CircleGeometry(0.35 + rnd() * 0.25, 9, 0.5, Math.PI * 1.8).rotateX(-Math.PI / 2), std(PALETTE.terrain.lilyPad, { side: THREE.DoubleSide }), x, WATER_Y + 0.12, z);
    pad.rotation.y = rnd() * 6;
    scene.add(pad);
    if (i % 4 === 0) scene.add(ball(0.09, PALETTE.accent.flowerPink, x, WATER_Y + 0.18, z));
  }

  shadows(world);
  scene.add(makeGrass([26000, 80000, 150000][gfx] ?? 80000, waterU.uTime));

  // --- bulutlar ---
  const clouds: THREE.Group[] = [];
  const cloudMat = std(PALETTE.neutral.white, { roughness: ROUGHNESS.matte, emissive: PALETTE.neutral.white, emissiveIntensity: 0.25, fog: false });
  for (let i = 0; i < 16; i++) {
    const c = new THREE.Group();
    const n = 4 + Math.floor(rnd() * 4);
    for (let j = 0; j < n; j++) {
      const p = mesh(new THREE.IcosahedronGeometry(3 + rnd() * 3.5, 1), cloudMat, j * 4.2 - n * 2, rnd() * 1.6, rnd() * 4 - 2);
      p.scale.y = 0.55;
      c.add(p);
    }
    c.position.set(-400 + rnd() * 800, 60 + rnd() * 40, -400 + rnd() * 800);
    c.scale.setScalar(1.4 + rnd() * 1.6);
    c.userData.sp = 0.7 + rnd() * 0.7;
    scene.add(c);
    clouds.push(c);
  }

  // --- martılar ---
  const birds: Scenery['birds'] = [];
  const bm = new THREE.MeshBasicMaterial({ color: PALETTE.neutral.offWhite, side: THREE.DoubleSide });
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, -0.14, 0, 0, 0.16, 0.95, 0, 0.02]), 3));
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    const wl = mesh(wing, bm), wrr = mesh(wing, bm);
    wrr.scale.x = -1;
    g.add(wl, wrr, mesh(new THREE.SphereGeometry(0.1, 8, 6).scale(1, 1, 2.6), bm));
    scene.add(g);
    birds.push({ g, wl, wr: wrr, r: 40 + rnd() * 50, h: 13 + rnd() * 12, sp: (0.07 + rnd() * 0.08) * (i % 2 ? 1 : -1), ph: rnd() * 6 });
  }

  // --- su altında gezinen balık gölgeleri ---
  const shadowFish: Scenery['shadowFish'] = [];
  const sm = new THREE.MeshBasicMaterial({ color: PALETTE.water.shadowFish, transparent: true, opacity: 0.38, depthWrite: false });
  const sg = new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2).scale(1, 1, 0.3);
  for (const p of PIERS) for (let i = 0; i < 5; i++) {
    const m = mesh(sg, sm);
    m.renderOrder = 1;
    scene.add(m);
    shadowFish.push({ m, cx: p.x + p.dx * (p.len + 2 + rnd() * 5) + (rnd() - 0.5) * 6, cz: p.z + p.dz * (p.len + 2 + rnd() * 5) + (rnd() - 0.5) * 6, r: 1.5 + rnd() * 3, sp: (0.25 + rnd() * 0.4) * (i % 2 ? 1 : -1), ph: rnd() * 6 });
  }

  return { sky, skyU, stars, waterU, clouds, cloudMat, birds, shadowFish, obstacles, trees, stones, crates, lights };
}
