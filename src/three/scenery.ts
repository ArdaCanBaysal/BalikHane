// Sabit dünya: gökyüzü, deniz, arazi, çimen, ağaçlar, kayalar, iskeleler.
import { instanceLods } from './lodInstances';
import { kemerSirt, makeKemer } from './kemer';
import { registerSeasonMat } from './seasons';
import * as THREE from 'three';
import { GATHER } from '../data/balance';
import { glbModel, swapFit } from './glbModels';
import { COVE, COVE_ARMS, coveD, HMAP, VILLAGE_SPAN, MEYDAN, hash, inSeaFront, LAKE, LAKE_Y, PIERS, PIER_Y, pierY, PLAZAS, ROADS, SPOT, groundH, stairVisH, groundY, slopeAt, cliffW, islandR, isLand, LAMPS, nearWork, noise, offWork, pathMask, pierAt, pierCrate, railDist, ncoveD, ravineD, PLATEAUS, SEA_STACKS, sutunVar } from './layout';
import { makeTerrainDetail } from './terrainDetail';
import { kokle, zeminAgi } from './kokle';
import { ball, box, cyl, gradientColors, lampPost, hangLantern, lantern, makeCrate, makeBush, makeLabel, makeLeafy, makeReedClump, makePine, makeRock, seatRock, mesh, rng, roofMat, shadows } from './models';
import { PALETTE, ROUGHNESS, std, vertexStd } from './palette';
import { getTexture } from './textures';
import { blocked, coastSd, makeGrass } from './grass';
import { mergeStatic } from './mergeStatic';
import { makeSpot, type LightSpot } from './lightPool';
import { makeHeightMap, makeWater } from './water';

export interface Obstacle { x: number; z: number; r: number }
export interface GatherSpot { dx: number; dy: number; dz: number; left: number; life: number }
/**
 * Toplanabilir ağaç/kaya. Toplama durumu kaydedilmez (sayfa yenilenince sıfırlanır).
 * hp: birikmiş tık · cd: sonraki vuruşa kalan sn · spots: tıklanabilir 4 nokta · fall: devrilme/yeniden belirme animasyonu (0 = yok)
 * base: özgün ölçek · t0: bu düğümdeki ilk vuruşun zamanı (süre ölçümü) · hits: vuruş sayısı
 */
export interface Node3 {
  x: number; z: number; obj: THREE.Object3D; hits: number; shake: number;
  hp: number; cd: number; spots: GatherSpot[]; fall: number; base: number; t0: number;
  gold: boolean; goldMarker: THREE.Object3D;
}
const node3 = (x: number, z: number, obj: THREE.Object3D): Node3 => {
  const goldMarker = makeLabel('ALTIN ✦', 1.5, '#ffd24c');
  goldMarker.position.y = 4;
  goldMarker.visible = false;
  obj.add(goldMarker);
  return { x, z, obj, hits: 0, shake: 0, hp: 0, cd: 0, spots: [], fall: 0, base: obj.scale.x, t0: -1, gold: false, goldMarker };
};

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

// ---------- zemin ----------
// Yollar: arazi köşe rengine ek olarak Gemini dokuları (arnavut kaldırımı / toprak yol), dünya XZ'sinden UV.
const MAIN_ROADS = /^(ana-cadde|dogu-bati|lonca-yol|kulube-sokak|kulube2-sokak|pazar-yol|balik-yol|meydan-koru|fener|kuzey-yol)$/;
function roadKind(x: number, z: number): number {
  for (const q of PLAZAS) if (Math.abs(x - q.x) < q.hx + 1.5 && Math.abs(z - q.z) < q.hz + 1.5) return 1;
  let best = 99, kind = 0;
  for (const r of ROADS) {
    const dx = r[3] - r[1], dz = r[4] - r[2], t = Math.max(0, Math.min(1, ((x - r[1]) * dx + (z - r[2]) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(x - r[1] - dx * t, z - r[2] - dz * t) - r[5] / 2;
    if (d < best) { best = d; kind = MAIN_ROADS.test(r[0]) ? 1 : 0; }
  }
  return kind;
}
function roadTextures(mat: THREE.MeshStandardMaterial) {
  const u = { tCob: { value: null as THREE.Texture | null }, tDirt: { value: null as THREE.Texture | null }, tGrass: { value: null as THREE.Texture | null }, tRock: { value: null as THREE.Texture | null }, uRoad: { value: 0 } };
  const tl = new THREE.TextureLoader(), base = import.meta.env.BASE_URL + 'models/mod/doku_';
  let n = 0;
  const done = () => { if (++n === 4) { u.uRoad.value = 1; mat.needsUpdate = true; } };
  for (const [k, f] of [['tCob', 'arnavut'], ['tDirt', 'toprak_yol'], ['tGrass', 'cimen_cicekli'], ['tRock', 'kaya']] as const)
    tl.load(base + f + '.jpg', (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; u[k].value = t; done(); }, undefined, () => {}); // doku yoksa (tek dosya build) eski renk kalır
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 road;\nattribute vec2 rock;\nvarying vec3 vRoad;\nvarying vec2 vRoadXZ;\nvarying vec2 vRock;\nvarying vec3 vWP;\nvarying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = road;\nvRock = rock;\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvRoadXZ = vWP.xz;\nvWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tCob;\nuniform sampler2D tDirt;\nuniform sampler2D tGrass;\nuniform sampler2D tRock;\nuniform float uRoad;\nvarying vec3 vRoad;\nvarying vec2 vRoadXZ;\nvarying vec2 vRock;\nvarying vec3 vWP;\nvarying vec3 vWN;\nfloat rh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n/* dik yüzün taş deseni; u: yüz boyunca konum, built: 1 örme duvar, 0 doğal yar */\nvec3 tasYuz(vec3 renk, float u, float built) {\n  vec2 bs = mix(vec2(4.2, 1.6), vec2(0.95, 0.42), built);\n  float yy = vWP.y + (1.0 - built) * (sin(u * 0.37) * 0.35 + sin(u * 0.11 + 2.0) * 0.6);\n  float row = floor(yy / bs.y);\n  float uu = u / bs.x + row * 0.5 + (1.0 - built) * rh(vec2(row, 7.0));\n  vec2 cell = vec2(floor(uu), row), f = vec2(fract(uu), fract(yy / bs.y));\n  float tone = rh(cell);\n  float ex = min(f.x, 1.0 - f.x) * bs.x + (1.0 - built) * step(0.45, rh(cell + 9.0)) * 9.0;\n  float e = min(ex, min(f.y, 1.0 - f.y) * bs.y);\n  float mortar = 1.0 - smoothstep(0.03, mix(0.09, 0.06, built), e);\n  vec3 base = mix(renk, vec3(0.62, 0.56, 0.49), built * 0.55);\n  vec3 st = base * (0.82 + tone * 0.3) * (1.0 - 0.12 * (1.0 - smoothstep(0.05, 0.22, e)));\n  st *= 1.0 - (1.0 - built) * 0.15 * smoothstep(0.55, 1.0, f.y);\n  st = mix(st, base * 0.45, mortar * mix(0.3, 0.85, built));\n  if (uRoad > 0.5 && built < 0.5) { // doku_kaya: Poly Haven rock_face_03, CC0; yalnız parlaklık, iki ölçek\n    float d1 = texture2D(tRock, vec2(u, yy) / 7.0).r, d2 = texture2D(tRock, vec2(u * 0.63 + 0.31, yy * 0.71) / 17.0).r;\n    st *= mix(1.0, mix(d1, d2, 0.35) * 2.0, 0.6) * vec3(1.32, 1.2, 1.04); // sıcak ton: teras duvarı ve kumla uyumlu\n  }\n  return st;\n}')
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (uRoad > 0.5 && vRoad.x > 0.01) {
        vec3 cob = texture2D(tCob, vRoadXZ / 2.4).rgb, dirt = texture2D(tDirt, vRoadXZ / 3.2).rgb;
        vec3 tc = mix(dirt, cob, step(0.5, vRoad.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, tc * diffuse, vRoad.x);
      }
      if (uRoad > 0.5 && vRoad.z > 0.01) { // çimen: iki ölçekte (tekrar izi kırılsın), köşe renginin tonu korunur
        vec2 q = vRoadXZ;
        vec3 g1 = texture2D(tGrass, q / 4.5).rgb, g2 = texture2D(tGrass, vec2(q.y, -q.x) / 11.0 + 0.37).rgb;
        vec3 gt = mix(g1, g2, 0.4);
        vec3 base = diffuseColor.rgb;
        vec3 tinted = gt * (base / max(dot(base, vec3(0.333)), 0.05)) * dot(gt, vec3(0.333)) * 0.55 + gt * 0.45;
        diffuseColor.rgb = mix(base, tinted * diffuse * 1.05, vRoad.z * 0.9);
      }
      // taş: dik yüzde dünya uzayında sıra sıra blok. vRock.y=1 örme istinat duvarı (küçük düzgün blok, sıcak taş), 0 doğal yar (kalın kaya katmanı, çatlak)
      float wallW = vRock.x * smoothstep(0.32, 0.62, 1.0 - abs(vWN.y));
      if (wallW > 0.01) {
        vec2 hn = normalize(vWN.xz + vec2(1e-4, 0.0));
        float built = step(0.5, vRock.y);
        vec3 st;
        if (built > 0.5) st = tasYuz(diffuseColor.rgb, dot(vWP.xz, vec2(-hn.y, hn.x)), 1.0);
        else { // doğal yar: x ve z izdüşümü karışır. Eksen yüzeyle birlikte dönerse kavisli kayada desen girdaba dönüşüyor
          float wx = smoothstep(0.3, 0.7, abs(hn.x));
          st = wx > 0.99 ? tasYuz(diffuseColor.rgb, vWP.z, 0.0) : wx < 0.01 ? tasYuz(diffuseColor.rgb, vWP.x + 37.0, 0.0) : mix(tasYuz(diffuseColor.rgb, vWP.x + 37.0, 0.0), tasYuz(diffuseColor.rgb, vWP.z, 0.0), wx);
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, st, wallW);
      }
      float tavan = vRock.x * smoothstep(0.45, 0.8, -vWN.y); // kemerin altı: yatay izdüşümle kaya dokusu
      if (tavan > 0.01 && uRoad > 0.5) {
        float dt = mix(texture2D(tRock, vWP.xz / 9.0).r, texture2D(tRock, vWP.zx / 21.0 + 0.3).r, 0.35) * 2.0;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vColor.rgb * mix(1.0, dt, 0.3) * vec3(1.3, 1.17, 1.0), tavan);
      }`);
  };
  mat.customProgramCacheKey = () => 'ground-road';
}

const ARAZI_UZAK = 70; // m: bundan uzaktaki karolar seyrek ağla çizilir
/** Zemin karolarının ayrıntısını kameraya göre seçer (birkaç karede bir yeter). */
function araziLod(terrain: THREE.Group, x: number, z: number) {
  for (const o of terrain.children) {
    const m = o as THREE.Mesh, [yakin, uzak, x0, x1, z0, z1] = m.userData.lod as [THREE.BufferGeometry, THREE.BufferGeometry, number, number, number, number];
    const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)), f = m.geometry === uzak;
    if (d > ARAZI_UZAK + (f ? -4 : 4)) m.geometry = uzak; else m.geometry = yakin;
  }
}
function makeTerrain() {
  const geo = new THREE.PlaneGeometry(HMAP * 2, HMAP * 2, 500, 500);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const road = new Float32Array(pos.count * 3); // (yol ağırlığı, tür: 1 arnavut kaldırımı / 0 toprak, çimen ağırlığı)
  const rock = new Float32Array(pos.count * 2); // (kaya/duvar ağırlığı, 1 = örme istinat duvarı: köy ve koy terasları; kemer hattının açık deniz tarafı doğal kaya)
  const nearPlat = (x: number, z: number) => PLATEAUS.some((p) => (p.shape === 'rect' ? Math.hypot(Math.max(Math.abs(x - p.x) - p.hx, 0), Math.max(Math.abs(z - p.z) - p.hz, 0)) : Math.max(0, Math.hypot(x - p.x, z - p.z) - p.hx)) < 9);
  const gA = new THREE.Color(PALETTE.terrain.grassA), gB = new THREE.Color(PALETTE.terrain.grassB), gC = new THREE.Color(PALETTE.terrain.grassC);
  const path = new THREE.Color(PALETTE.terrain.path), pathEdge = new THREE.Color(PALETTE.terrain.pathEdge), sand = new THREE.Color(PALETTE.terrain.sand), wet = new THREE.Color(PALETTE.terrain.wetSand), bed = new THREE.Color(PALETTE.terrain.seaBed);
  const mud = new THREE.Color(PALETTE.terrain.mud), stone = new THREE.Color(PALETTE.stone.mid), rockMidC = new THREE.Color(PALETTE.stone.rockMid), rockBrown = new THREE.Color(0x8a7360);
  const c = new THREE.Color(), pc = new THREE.Color(), sandL = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = groundH(x, z);
    pos.setY(i, stairVisH(x, z, h + (h > -0.05 ? (noise(x * 0.5, z * 0.5) - 0.5) * 0.05 : 0)));
    // düz gölgeli yamalar: döndürülmüş ızgarada hücre başına ton (low-poly yüz hissi)
    const patch = hash(Math.floor((x * 0.878 - z * 0.479) / 2.6), Math.floor((x * 0.479 + z * 0.878) / 2.6));
    c.copy(gA).lerp(gB, noise(x * 0.16, z * 0.16)).lerp(gC, noise(x * 0.9 + 9, z * 0.9) * 0.35).multiplyScalar(0.92 + patch * 0.16);
    const dl = Math.hypot(x - LAKE.x, z - LAKE.z), dc = coveD(x, z), dt = Math.hypot(x - SPOT.taslik.x, z - SPOT.taslik.z);
    // kumsal bandı: ada, göl ve koy kıyısı boyunca
    const beach = 1 - sstep(coastSd(x, z) + (noise(x * 0.35 + 3, z * 0.35) - 0.5) * 2, 2, 3.2);
    if (beach > 0) c.lerp(dl < LAKE.r + 6 ? sandL.copy(sand).lerp(mud, 0.2) : sand, beach).multiplyScalar(1 - beach * (0.06 - patch * 0.06));
    if (h > -0.3) {
      const pm = Math.min(1, Math.max(0, pathMask(x, z) + (noise(x * 2.1, z * 2.1) - 0.5) * 0.3));
      if (pm > 0.02) {
        pc.copy(path).multiplyScalar(0.95 + noise(x * 3, z * 3) * 0.1 + (patch - 0.5) * 0.05)
          .lerp(pathEdge, sstep(pm, 0.3, 0.55) * (1 - sstep(pm, 0.65, 0.95)) * 0.6);
        c.lerp(pc, sstep(pm, 0.1, 0.5));
        road[i * 3] = sstep(pm, 0.15, 0.55); road[i * 3 + 1] = roadKind(x, z);
      }
    }
    c.lerp(stone, sstep(7 - dc, 0, 4) * 0.5 * (h > -0.6 ? 1 : 0.4));
    c.lerp(stone, sstep(SPOT.taslik.r + 1 - dt, 0, 3) * 0.6);
    const dip = h < -0.8 && Math.hypot(x, z) < islandR(Math.atan2(z, x)) + 14 && [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5], [1.1, 1.1], [-1.1, 1.1], [1.1, -1.1], [-1.1, -1.1]].some(([a, b]) => groundH(x + a, z + b) > h + 1.2); // yarın su altındaki dibi
    const sl = slopeAt(x, z), rk = dip ? 1 : sstep(sl, 0.55, 1.0), cwl = cliffW(x, z) * sstep(h, 0.3, 1.5) * (1 - sstep(coastSd(x, z), 4, 9));
    if (rk > 0 || cwl > 0) { // falez/dik yamaç: gri-kahve faset (küçük döndürülmüş hücre başına ton)
      // ton yüksekliğe göre katmanlanır (dik yarda yatay hücre değişmez; yoksa dikey çizgi olur): taş katmanları
      const rp = hash(Math.floor((x * 0.6 + z * 0.8) / 3.2), Math.floor((h + noise(x * 0.3, z * 0.3) * 0.8) / 1.1));
      pc.copy(rockMidC).lerp(rockBrown, noise(x * 0.25 + 4, z * 0.25) * 0.8).multiplyScalar(0.8 + rp * 0.35);
      c.lerp(pc, Math.max(rk, cwl * 0.7));
      const nc = ncoveD(x, z);
      rock[i * 2] = rk; rock[i * 2 + 1] = (nc > 1.5 && nc < 31 && z < -66 && z > -126 + (x - 3) * 0.106) || (z > -72 && ravineD(x, z) > 3 && Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.r + 3 && cwl < 0.3 && nearPlat(x, z)) ? 1 : 0;
    }
    road[i * 3 + 2] = (1 - Math.max(0, beach)) * (1 - Math.max(rk, cwl)) * (1 - road[i * 3]) * (1 - sstep(7 - dc, 0, 4) * 0.8) * (1 - sstep(SPOT.taslik.r + 1 - dt, 0, 3)) * sstep(h, -0.3, 0.05);
    c.lerp(wet, sstep(-h, 0.45, 0.7) * 0.8 * (1 - rk * 0.7));
    c.lerp(bed, sstep(-h, 0.9, 2.3) * (1 - rk)); // yar dibi kaya kalır: deniz tabanının mavisi dik yüze çizgi çizgi uzamasın
    col.set([c.r, c.g, c.b], i * 3);
  }
  zeminAgi(pos.array, 501, HMAP);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('road', new THREE.BufferAttribute(road, 3));
  geo.setAttribute('rock', new THREE.BufferAttribute(rock, 2));
  geo.computeVertexNormals();
  const mat = registerSeasonMat('ground', vertexStd({ roughness: ROUGHNESS.matte }));
  roadTextures(mat);
  // Aynı köşe tamponlarını paylaşan 10×10 karo: görünüm aynı, ama kamera dışındaki karolar çizilmez (frustum culling).
  const SEG = 500, T = 10, row = SEG + 1, src = geo.index!.array;
  const g = new THREE.Group();
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (let ty = 0; ty < T; ty++) for (let tx = 0; tx < T; tx++) {
    const x0 = Math.floor((tx * SEG) / T), x1 = Math.floor(((tx + 1) * SEG) / T), y0 = Math.floor((ty * SEG) / T), y1 = Math.floor(((ty + 1) * SEG) / T);
    const idx = new Uint32Array((x1 - x0) * (y1 - y0) * 6);
    let k = 0;
    for (let iy = y0; iy < y1; iy++) { const a = (iy * SEG + x0) * 6, b = (iy * SEG + x1) * 6; idx.set(src.subarray(a, b), k); k += b - a; }
    const tg = new THREE.BufferGeometry();
    for (const name of Object.keys(geo.attributes)) tg.setAttribute(name, geo.attributes[name]);
    tg.setIndex(new THREE.BufferAttribute(idx, 1));
    box.makeEmpty();
    for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) box.expandByPoint(v.fromBufferAttribute(pos, iy * row + ix));
    // uzak karo: iki kat seyrek ağ (üçgen ~1/4). Karo kenarındaki köşelerin hepsi kullanılır, komşu yakın karoyla arada çatlak olmaz.
    const uz: number[] = [];
    for (let iy = y0; iy < y1; iy += 2) for (let ix = x0; ix < x1; ix += 2) {
      const at = (i: number, j: number) => (iy + j) * row + ix + i, ust = iy === y0, alt = iy + 2 === y1, sol = ix === x0, sag = ix + 2 === x1;
      if (!(ust || alt || sol || sag)) { uz.push(at(0, 0), at(0, 2), at(2, 0), at(0, 2), at(2, 2), at(2, 0)); continue; }
      const h: number[] = [at(0, 0)]; if (sol) h.push(at(0, 1)); h.push(at(0, 2)); if (alt) h.push(at(1, 2)); h.push(at(2, 2)); if (sag) h.push(at(2, 1)); h.push(at(2, 0)); if (ust) h.push(at(1, 0));
      for (let i = 0; i < h.length; i++) uz.push(at(1, 1), h[i], h[(i + 1) % h.length]);
    }
    const fg = new THREE.BufferGeometry();
    for (const name of Object.keys(geo.attributes)) fg.setAttribute(name, geo.attributes[name]);
    fg.setIndex(new THREE.BufferAttribute(new Uint32Array(uz), 1));
    tg.boundingBox = box.clone(); tg.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    fg.boundingBox = tg.boundingBox; fg.boundingSphere = tg.boundingSphere;
    const m = mesh(tg, mat);
    m.userData.lod = [tg, fg, box.min.x, box.max.x, box.min.z, box.max.z];
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    g.add(m);
  }
  return g;
}

export function makeWell() {
  return swapFit(makeWellCode(), glbModel('kuyu'));
}
function makeWellCode() {
  const well = new THREE.Group();
  const stoneTones = [PALETTE.stone.rockMid, PALETTE.stone.base, PALETTE.stone.mid];
  for (let course = 0; course < 2; course++) for (let k = 0; k < 10; k++) {
    const a = ((k + course * 0.5) / 10) * Math.PI * 2, rr = course ? 0.86 : 0.94;
    const blk = box(0.62, 0.45, 0.34, stoneTones[(k + course * 2) % 3], Math.cos(a) * rr, 0.225 + course * 0.45, Math.sin(a) * rr, { roughness: ROUGHNESS.matte });
    blk.rotation.y = -a + Math.PI / 2; blk.scale.y = 0.95 + ((k * 7 + course) % 5) * 0.03;
    well.add(blk);
  }
  const wpost = (x: number) => cyl(0.07, 0.07, 2, PALETTE.wood.dark, x, 1.4, 0, 6, { map: getTexture('pier', 1, 2) });
  well.add(cyl(0.7, 0.7, 0.05, PALETTE.roof.blueLow, 0, 0.7, 0, 14), wpost(-0.8), wpost(0.8));
  const crank = cyl(0.09, 0.09, 1.6, PALETTE.wood.oakDark, 0, 1.55, 0, 8).rotateZ(Math.PI / 2);
  const rope = cyl(0.015, 0.015, 0.6, PALETTE.accent.rope, 0.15, 1.25, 0, 4);
  well.add(crank, rope, cyl(0.12, 0.1, 0.16, PALETTE.wood.timber, 0.15, 0.92, 0, 8), box(0.04, 0.04, 0.3, PALETTE.wood.oakDark, 0.85, 1.55, 0.1));
  const wr = mesh(gradientColors(new THREE.ConeGeometry(1.4, 0.8, 4), PALETTE.roof.redLow, PALETTE.roof.redHigh), roofMat, 0, 2.6, 0); wr.rotation.y = Math.PI / 4;
  well.add(wr, box(1.8, 0.1, 0.1, PALETTE.wood.dark, 0, 2.3, 0), box(0.06, 0.5, 0.06, PALETTE.wood.dark, 0.0, 1.0, 0), cyl(0.1, 0.08, 0.18, PALETTE.wood.timber, 0.15, 0.9, 0, 8));
  return well;
}

export function makePier(p: (typeof PIERS)[number], rnd: () => number) {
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
    g.add(box(p.halfW * 2 + 0.5, 0.08, 0.1, PALETTE.wood.oakDark, 0, PIER_Y - 0.4, z, { map: beamMap }));
    const brace = box(p.halfW * 2 + 0.5, 0.07, 0.07, PALETTE.wood.oakDark, 0, PIER_Y - 1.0, z, { map: beamMap });
    brace.rotation.z = 0.0;
    g.add(brace);
    for (const s of [-1, 1]) g.add(box(0.26, 0.06, 0.26, PALETTE.wood.oakDark, s * (p.halfW + 0.2), 0.72, z, { map: pileMap }));
  }
  for (const s of [-1, 1]) {
    for (let z = 1; z <= p.len - 0.5; z += 2.15) g.add(cyl(0.04, 0.05, 0.55, PALETTE.wood.oakDark, s * (p.halfW + 0.02), PIER_Y + 0.22, z, 6));
    g.add(box(0.03, 0.03, p.len - 1.5, PALETTE.accent.rope, s * (p.halfW + 0.02), PIER_Y + 0.42, (p.len + 0.5) / 2));
  }
  for (const x of [-0.18, 0.18]) g.add(box(0.04, 1.5, 0.04, PALETTE.wood.oakDark, -p.halfW - 0.1 + x * 0.0 + x * 0.5, PIER_Y - 0.55, p.len - 2.0 + x));
  for (let k = 0; k < 4; k++) g.add(box(0.04, 0.04, 0.4, PALETTE.wood.oakDark, -p.halfW - 0.1, PIER_Y - 0.1 - k * 0.3, p.len - 2.0));
  const hang = hangLantern(0.85);
  if (hang) { hang.position.set(p.halfW - 0.08, 2.75, p.len - 0.3); hang.rotation.y = Math.PI; g.add(hang, box(0.16, 2.7, 0.16, PALETTE.wood.oakDark, p.halfW, 1.55, p.len - 0.3, { map: pileMap }), box(0.22, 0.06, 0.22, PALETTE.wood.oakDark, p.halfW, 2.92, p.len - 0.3, { map: pileMap })); }
  else g.add(cyl(0.06, 0.07, 2.6, PALETTE.wood.lampPost, p.halfW, 1.5, p.len - 0.3, 8), box(0.5, 0.06, 0.06, PALETTE.wood.lampPost, p.halfW - 0.22, 2.75, p.len - 0.3), lantern(p.halfW - 0.42, 2.48, p.len - 0.3));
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
  waterFloorMat: THREE.MeshBasicMaterial;
  clouds: THREE.Group[]; cloudMat: THREE.MeshStandardMaterial;
  birds: { g: THREE.Group; wl: THREE.Mesh; wr: THREE.Mesh; r: number; h: number; sp: number; ph: number }[];
  shadowFish: { cx: number; cz: number; r: number; sp: number; ph: number }[];
  shadowFishMesh: THREE.InstancedMesh;
  obstacles: Obstacle[];
  trees: Node3[]; stones: Node3[];
  crates: { setFill: (f: number) => void }[];
  lights: LightSpot[];
  /** Zemin ayrıntısını kamera konumuna göre günceller. */
  araziLod: (x: number, z: number) => void;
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
  const { water, floor, floorMat: waterFloorMat, uniforms: waterU, lake, fall } = makeWater(hmap);
  const terrain = makeTerrain();
  terrain.matrixAutoUpdate = false; terrain.updateMatrix(); // hiç hareket etmez
  scene.add(water, floor, terrain, lake, fall);
  // kemer ve deniz sütunları zeminle aynı malzemede: doku, renk ve mevsim tonu birebir uyar
  scene.add(makeKemer((terrain.children[0] as THREE.Mesh).material as THREE.Material, SEA_STACKS.map(([x, z, r], i): [number, number, number, number] => [x, z, r, [9, 17, 5][i - 9] ?? 3.2 + hash(i, 3) * 3]).filter(([x, z]) => sutunVar(x, z))));
  world.add(makeTerrainDetail());

  // --- iskeleler ve kıyı kasaları ---
  const crates: Scenery['crates'] = [];
  const lights: LightSpot[] = [];
  const crateGroups: THREE.Object3D[] = [];
  for (const p of PIERS) {
    { const pg = makePier(p, rnd); pg.position.y += pierY(p) - PIER_Y; world.add(pg); } // göl iskelesi göl seviyesinde
    if (p.region === 2) for (const a of COVE_ARMS) world.add(makePier(a, rnd)); // Kayalık Koy kolları
    const l = makeLabel(p.name, 2.6); l.position.set(p.x + p.dx * 2, 4.6, p.z + p.dz * 2); scene.add(l);
    const c = makeCrate(1.3);
    const cp = pierCrate(p); c.group.position.set(cp.x, groundY(cp.x, cp.z), cp.z);
    c.group.rotation.y = Math.atan2(p.dx, p.dz);
    c.setFill(0);
    world.add(c.group);
    crates.push(c); crateGroups.push(c.group);
    obstacles.push({ x: c.group.position.x, z: c.group.position.z, r: 0.8 });
    lights.push(makeSpot(p.x + p.dx * (p.len - 0.3), 2.5, p.z + p.dz * (p.len - 0.3), PALETTE.glow.lampEmissive, 18, 16, 1.6));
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
  pano.position.set(SPOT.pano.x, groundY(SPOT.pano.x, SPOT.pano.z), SPOT.pano.z); pano.rotation.y = -Math.PI / 2;
  world.add(pano);
  obstacles.push({ x: SPOT.pano.x, z: SPOT.pano.z, r: 1.1 });
  const dolap = new THREE.Group();
  dolap.add(
    box(1.5, 2.1, 0.7, PALETTE.wood.oak, 0, 1.05, 0, { map: panoWood }),
    box(0.68, 1.9, 0.05, PALETTE.wood.walnut, -0.36, 1.05, 0.37), box(0.68, 1.9, 0.05, PALETTE.wood.walnut, 0.36, 1.05, 0.37),
    box(0.06, 0.2, 0.06, PALETTE.metal.goldWarm, -0.06, 1.05, 0.42), box(0.06, 0.2, 0.06, PALETTE.metal.goldWarm, 0.06, 1.05, 0.42),
    box(1.64, 0.1, 0.8, PALETTE.wood.dark, 0, 2.15, 0),
  );
  dolap.position.set(SPOT.dolap.x, groundY(SPOT.dolap.x, SPOT.dolap.z), SPOT.dolap.z); dolap.rotation.y = -Math.PI / 2;
  const dolapGlb = glbModel('gardirop');
  if (dolapGlb) { dolapGlb.children[0].scale.multiplyScalar(1.2); dolapGlb.position.copy(dolap.position); dolapGlb.rotation.y = dolap.rotation.y; }
  world.add(dolapGlb ?? dolap);
  obstacles.push({ x: SPOT.dolap.x, z: SPOT.dolap.z, r: 0.95 });
  const lw = makeLabel('GARDIROP', 1.8); lw.position.set(SPOT.dolap.x, groundY(SPOT.dolap.x, SPOT.dolap.z) + 3.0, SPOT.dolap.z); scene.add(lw);
  const l2 = makeLabel('PANO', 1.8); l2.position.set(SPOT.pano.x, groundY(SPOT.pano.x, SPOT.pano.z) + 3.3, SPOT.pano.z); scene.add(l2);
  for (const { x, z, ang } of LAMPS) { // kol yola bakar
    const lp = lampPost(x, z), head: THREE.Vector3 = lp.userData.head ?? new THREE.Vector3(0.42, 2.9, 0);
    lp.rotation.y = ang;
    lp.position.y = groundY(x, z); kokle(lp, undefined, 0.5); // merdiven yanağına basan lamba yerinde kalır
    world.add(shadows(lp));
    obstacles.push({ x, z, r: 0.25 });
    if (lights.length < 12) lights.push(makeSpot(x + Math.cos(ang) * head.x, groundY(x, z) + head.y, z - Math.sin(ang) * head.x, PALETTE.glow.lampEmissive, 18, 15, 1.6));
  }
  const well = makeWell();
  well.position.set(-7, groundY(-7, 30), 30);
  world.add(well);
  obstacles.push({ x: -7, z: 30, r: 1.3 });

  // --- koru (odun) ve taşlık (taş): tıklanabilir düğümler ---
  const trees: Node3[] = [], stones: Node3[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rnd() * 0.3, r = 2.5 + rnd() * (SPOT.koru.r - 2.5);
    const [x, z] = offWork(SPOT.koru.x + Math.cos(a) * r, SPOT.koru.z + Math.sin(a) * r, 2.6);
    if (!isLand(x, z) || pathMask(x, z) > 0.2 || railDist(x, z) < 3) continue;
    const t = i % 3 === 0 ? makePine(rnd) : makeLeafy(rnd, PALETTE.terrain.koruLow, PALETTE.terrain.bushHigh);
    mergeStatic(t);
    t.scale.setScalar(1 + rnd() * 0.5); t.position.set(x, groundY(x, z), z);
    if (!kokle(t)) continue;
    world.add(t);
    const n = node3(x, z, t);
    n.gold = rnd() < GATHER.goldChance;
    n.goldMarker.visible = n.gold;
    trees.push(n);
    obstacles.push({ x, z, r: 0.55 });
  }
  const l3 = makeLabel('KORU', 2.4); l3.position.set(SPOT.koru.x, groundY(SPOT.koru.x, SPOT.koru.z) + 7.5, SPOT.koru.z); scene.add(l3);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, r = 1.5 + rnd() * (SPOT.taslik.r - 2.5);
    const s = 1 + rnd() * 0.8;
    const [x, z] = offWork(SPOT.taslik.x + Math.cos(a) * r, SPOT.taslik.z + Math.sin(a) * r, s + 0.8);
    const k = makeRock(s, rnd, PALETTE.stone.rockMid, PALETTE.stone.light);
    seatRock(k, x, z, 0.05);
    mergeStatic(k);
    world.add(k);
    const n = node3(x, z, k);
    n.gold = rnd() < GATHER.goldChance;
    n.goldMarker.position.y = 2;
    n.goldMarker.visible = n.gold;
    stones.push(n);
    obstacles.push({ x, z, r: s * 0.85 });
  }
  const l4 = makeLabel('TAŞLIK', 2.4); l4.position.set(SPOT.taslik.x, groundY(SPOT.taslik.x, SPOT.taslik.z) + 4.5, SPOT.taslik.z); scene.add(l4);

  // --- süs ağaçları, çalılar, kayalar ---
  let placed = 0;
  for (let tries = 0; placed < 220 && tries < 9000; tries++) {
    const x = (rnd() - 0.5) * VILLAGE_SPAN * 2, z = (rnd() - 0.5) * VILLAGE_SPAN * 2;
    if (!isLand(x, z) || groundH(x, z) < -0.01 || pathMask(x, z) > 0 || railDist(x, z) < 3 || blocked(x, z, 2.2) || nearWork(x, z, 2.8)) continue;
    if (Math.abs(x) < 4 && z > 0) continue; // ana yol
    if (z > MEYDAN.z0 && z < MEYDAN.z1 && x > MEYDAN.x0 && x < MEYDAN.x1) continue; // meydan
    if (inSeaFront(x, z, 1)) continue; // tersane / fener önü
    if (Math.hypot(x - SPOT.koru.x, z - SPOT.koru.z) < SPOT.koru.r + 1) continue;
    if (pierAt(x, z, 3) || slopeAt(x, z) > 0.5) continue;
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 2.5) continue;
    if (obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 2.2)) continue;
    const t = placed % 3 === 1 ? makeLeafy(rnd) : makePine(rnd);
    t.scale.setScalar(0.85 + rnd() * 0.8); t.position.set(x, groundY(x, z), z); t.rotation.y = rnd() * 6;
    if (!kokle(t)) continue;
    world.add(t);
    obstacles.push({ x, z, r: 0.5 });
    placed++;
  }
  // dağ ormanı: köyün arkasındaki yamaçlar ve kaya basamakları (çoğu çam)
  for (let tries = 0, n = 0; n < 190 && tries < 6000; tries++) {
    const x = (rnd() - 0.5) * 230, z = -58 - rnd() * 92, h = groundH(x, z);
    if (h < 9 || slopeAt(x, z) > 0.7 || pathMask(x, z) > 0 || blocked(x, z, 2) || obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 1.6)) continue;
    const t = n % 5 === 2 ? makeLeafy(rnd) : makePine(rnd);
    t.scale.setScalar(1 + rnd() * 0.9); t.position.set(x, groundY(x, z), z); t.rotation.y = rnd() * 6;
    if (!kokle(t)) continue;
    world.add(t); obstacles.push({ x, z, r: 0.5 }); n++;
  }
  for (let i = 0; i < 260; i++) {
    const x = (rnd() - 0.5) * VILLAGE_SPAN * 2, z = (rnd() - 0.5) * VILLAGE_SPAN * 2;
    if (!isLand(x, z) || inSeaFront(x, z, 0.5) || pathMask(x, z) > 0 || railDist(x, z) < 1.2 || blocked(x, z, 0.6) || nearWork(x, z, 1.2) || slopeAt(x, z) > 0.55 || obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.6)) continue;
    const s = 0.3 + rnd() * 0.35;
    const b = makeBush(s, Math.floor(hash(x * 3.1, z * 1.7) * 3));
    b.position.set(x, groundY(x, z) + s * 0.6, z); b.rotation.y = rnd() * 6;
    world.add(b);
  }
  // kıyı ve koy kayaları
  for (let i = 0; i < 120; i++) {
    const cove = i < 34, lake = i >= 34 && i < 46;
    let x: number, z: number;
    if (cove) { x = COVE.x + rnd() * COVE.len * 0.5; z = COVE.z + (rnd() < 0.5 ? -1 : 1) * (COVE.r - 1 + rnd() * 5); } // iki yaka boyunca kayalar
    else if (lake) { const a = rnd() * Math.PI * 2, r = LAKE.r + 0.5 + rnd() * 2; x = LAKE.x + Math.cos(a) * r; z = LAKE.z + Math.sin(a) * r; }
    else { const a = rnd() * Math.PI * 2, r = islandR(a) - 4 + rnd() * 14; x = Math.cos(a) * r; z = Math.sin(a) * r; }
    const h = groundH(x, z);
    if (h < -1.7 || inSeaFront(x, z, 1) || pathMask(x, z) > 0 || railDist(x, z) < 2 || pierAt(x, z, 2.5) || false) continue;
    const s = (cove ? 0.5 : 0.4) + rnd() * 0.7;
    if (railDist(x, z) < 1.4 + s || slopeAt(x, z) > 0.6) continue;
    const k = makeRock(s, rnd);
    seatRock(k, x, z);
    world.add(k);
    if (h > -0.1) obstacles.push({ x, z, r: s * 0.9 });
  }
  // kıyı kaya kümeleri: ada çevresinde seçili noktalarda iri gri taşlar
  for (const deg of [20, 75, 130, 165, 215, 255, 300, 335]) {
    const a0 = (deg * Math.PI) / 180;
    if (pierAt(Math.cos(a0) * islandR(a0), Math.sin(a0) * islandR(a0), 7)) continue;
    for (let j = 0; j < 5; j++) {
      const a = a0 + (rnd() - 0.5) * 0.14, r = islandR(a) + (rnd() - 0.4) * 3.5, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const h = groundH(x, z);
      if (inSeaFront(x, z, 1) || pathMask(x, z) > 0 || railDist(x, z) < 2 || pierAt(x, z, 3.5) || coveD(x, z) < 6) continue;
      const s = j === 0 ? 1.3 + rnd() * 0.5 : 0.6 + rnd() * 0.7;
      if (railDist(x, z) < 1.4 + s) continue;
      const k = makeRock(s, rnd);
      seatRock(k, x, z);
      world.add(k);
      if (h > -0.1) obstacles.push({ x, z, r: s * 0.9 });
    }
  }
  // göl kenarı sazlar
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2, r = LAKE.r - 1.2 + rnd() * 2.2;
    const x = LAKE.x + Math.cos(a) * r, z = LAKE.z + Math.sin(a) * r;
    if (pierAt(x, z, 1.5)) continue;
    const reed = makeReedClump(i);
    reed.position.set(x, groundH(x, z), z);
    reed.scale.y = 0.8 + rnd() * 0.5;
    reed.rotation.set((rnd() - 0.5) * 0.15, i * 2.3, (rnd() - 0.5) * 0.15);
    world.add(reed);
  }
  // göl üstü nilüferler
  for (let i = 0; i < 16; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * (LAKE.r - 4);
    const x = LAKE.x + Math.cos(a) * r, z = LAKE.z + Math.sin(a) * r;
    if (pierAt(x, z, 2.5)) continue;
    const pad = mesh(new THREE.CircleGeometry(0.35 + rnd() * 0.25, 9, 0.5, Math.PI * 1.8).rotateX(-Math.PI / 2), std(PALETTE.terrain.lilyPad, { side: THREE.DoubleSide }), x, LAKE_Y + 0.12, z);
    pad.rotation.y = rnd() * 6;
    world.add(pad);
    if (i % 4 === 0) world.add(ball(0.09, PALETTE.accent.flowerPink, x, LAKE_Y + 0.18, z));
  }

  shadows(world);
  { const live = new Set<THREE.Object3D>([...trees, ...stones].map((n) => n.obj).concat(crateGroups)); mergeStatic(world, 24, (o) => live.has(o)); instanceLods(world, (o) => live.has(o)); }
  scene.add(makeGrass(Math.round(([26000, 80000, 150000][gfx] ?? 80000) * 1.6), waterU.uTime, kemerSirt([1.2, 3.5, 6][gfx] ?? 3.5))); // ada büyüdü: yoğunluk yaklaşık korunur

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
    mergeStatic(c);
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

  // --- su altında gezinen balık gölgeleri (InstancedMesh: tek draw call) ---
  const shadowFish: Scenery['shadowFish'] = [];
  const sm = new THREE.MeshBasicMaterial({ color: PALETTE.water.shadowFish, transparent: true, opacity: 0.38, depthWrite: false });
  const sg = new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2).scale(1, 1, 0.3);
  for (const p of PIERS) for (let i = 0; i < 5; i++) {
    shadowFish.push({ cx: p.x + p.dx * (p.len + 2 + rnd() * 5) + (rnd() - 0.5) * 6, cz: p.z + p.dz * (p.len + 2 + rnd() * 5) + (rnd() - 0.5) * 6, r: 1.5 + rnd() * 3, sp: (0.25 + rnd() * 0.4) * (i % 2 ? 1 : -1), ph: rnd() * 6 });
  }
  const shadowFishMesh = new THREE.InstancedMesh(sg, sm, shadowFish.length);
  shadowFishMesh.renderOrder = 1;
  shadowFishMesh.frustumCulled = false;
  scene.add(shadowFishMesh);

  return { sky, skyU, stars, waterU, waterFloorMat, clouds, cloudMat, birds, shadowFish, shadowFishMesh, obstacles, trees, stones, crates, lights, araziLod: (x, z) => araziLod(terrain, x, z) };
}
