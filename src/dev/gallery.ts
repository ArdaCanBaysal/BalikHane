import { loadModels, preload } from '../three/glbModels';
import { kitHouse } from '../three/modular';
// Dev-only model galerisi: /gallery.html?only=<alt dize>&group=<ad>&cols=N&size=px
// Tek renderer + hücre başına scissor; oyunun ışığı (gün ışığı, hemi + güneş, ACES, PMREM gökyüzü) ve paleti.
import * as THREE from 'three';
import { HATS } from '../data/balance';
import { FISH, REGIONS } from '../data/fish';
import { makeFish } from '../three/fishMesh';
import { Gull } from '../three/gull';
import { PIERS } from '../three/layout';
import {
  lampPost, makeBench, makeBoat, makeBush, makeBuilding, makeCart, makeCharacter, makeCrate, makeKnife, makeLeafy, makeMachine,
  makePine, makePlot, makeRock, makeRod, makeSorter, makeTrack, makeWheelbarrow, makeWorkTool, mesh, rng, shadows, ball, std, type Character,
} from '../three/models';
import { PALETTE } from '../three/palette';
import { getNpcLook, type NpcKind } from '../three/npcVisuals';
import { makePier, makeSky, makeWell } from '../three/scenery';
import type { BuildingId } from '../data/balance';

type Item = { group: string; label: string; make: () => THREE.Object3D; rotY?: number };
const items: Item[] = [];
const add = (group: string, label: string, make: () => THREE.Object3D, rotY = 0) => items.push({ group, label, make, rotY });
const rnd = () => rng(7);

// --- binalar ---
const B: [BuildingId, number[]][] = [
  ['kulube', [1, 2, 3, 4, 5]], ['balikhane', [1, 2, 3, 4, 5]], ['oltaAtolyesi', [1, 2, 3, 4]], ['bicakci', [1, 2, 3, 4]],
  ['oduncuKampi', [1, 2, 3, 4, 5]], ['tasOcagi', [1, 2, 3, 4, 5]], ['pazar', [1, 2, 3, 4, 5, 6, 8, 12]], ['lonca', [1, 2, 3, 4, 5]],
  ['rayAtolyesi', [1, 2, 3]], ['tersane', [1, 2, 3, 4]], ['denizFeneri', [1, 2, 3, 4]], ['muze', [1]],
];
for (const [id, lvls] of B) for (const l of lvls) add('buildings', `${id} L${l}`, () => makeBuilding(id, l));
for (const v of [1, 2, 3, 4]) add('buildings', `kulube L3 renk${v}`, () => makeBuilding('kulube', 3, v));
add('buildings', 'makePlot (arsa)', () => makePlot('Arsa'));
add('buildings', 'pazar L1 + satici (dev)', () => { const g = new THREE.Group(); g.add(makeBuilding('pazar', 1)); const c = makeCharacter(getNpcLook('seller', 2)); c.group.position.set(0, 0, -0.8); g.add(c.group); return g; });

// --- tekneler, aletler, dekor ---
for (let t = 0; t <= 4; t++) add('boats-props', `makeBoat tier ${t}${t === 0 ? ' (L=0, bozuk)' : ''}`, () => makeBoat(t));
add('boats-props', 'NPC teknesi (makeBoat 2 + balıkçı)', () => {
  const b = makeBoat(2);
  const c = makeCharacter(getNpcLook('fisher', 1));
  c.group.position.set(0, -0.15, -0.2); c.group.scale.setScalar(0.7);
  const r = makeRod(); r.rod.rotation.x = 1.9; r.rod.scale.setScalar(0.85); c.hand.add(r.rod); b.add(c.group);
  return b;
});
add('boats-props', 'makeTrack (ray)', () => makeTrack([[0, -4], [0, 2], [4, 6], [8, 6]]));
add('boats-props', 'makeCart (vagon)', () => makeCart().group);
for (const [nm, full] of [['boş', false], ['dolu', true]] as const) add('carts', `vagon: ${nm}`, () => { const c = makeCart(); c.load.visible = full; const g = new THREE.Group(); g.add(makeTrack([[0, -3], [0, 3]]), c.group); c.group.position.y = 0.12; return g; });
add('carts', 'ray: düz (makeTrack)', () => makeTrack([[-3, -1], [0, 0], [3, 1]]));
// Konsept için: gardırop (scenery.ts) ve gezgin tüccar (eventVisuals.ts) kopyaları
const bx = (w: number, h: number, d: number, c: number, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(c)); m.position.set(x, y, z); return m; };
add('misc', 'gardırop (dolap)', () => { const g = new THREE.Group(); g.add(bx(1.5, 2.1, 0.7, PALETTE.wood.oak, 0, 1.05, 0), bx(0.68, 1.9, 0.05, PALETTE.wood.walnut, -0.36, 1.05, 0.37), bx(0.68, 1.9, 0.05, PALETTE.wood.walnut, 0.36, 1.05, 0.37), bx(0.06, 0.2, 0.06, PALETTE.metal.goldWarm, -0.06, 1.05, 0.42), bx(0.06, 0.2, 0.06, PALETTE.metal.goldWarm, 0.06, 1.05, 0.42), bx(1.64, 0.1, 0.8, PALETTE.wood.dark, 0, 2.15, 0)); return g; });
add('misc', 'gezgin tüccar (karakter)', () => makeCharacter(getNpcLook('seller', 2)).group);
add('misc', 'gezgin tüccar (tezgâh + satıcı)', () => {
  const g = new THREE.Group(); const c = makeCharacter(getNpcLook('seller', 2)); c.group.position.set(0, 0, 0.9); g.add(c.group);
  g.add(bx(2.0, 0.9, 0.9, 0x7a4a22, 0, 0.45, 0)); const awn = bx(2.3, 0.1, 1.3, 0x6a3ea1, 0, 2.1, 0); awn.rotation.x = 0.18; g.add(awn);
  for (const sx of [-1, 1]) g.add(bx(0.08, 2.1, 0.08, 0x7a4a22, sx * 1.05, 1.05, 0.45));
  const cols = [0xe74c3c, 0xf1c40f, 0x2ecc71, 0x3498db, 0x9b59b6];
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshStandardMaterial({ color: cols[i], emissive: cols[i], emissiveIntensity: 0.35 })); m.position.set(-0.7 + i * 0.35, 1.0, 0.1); g.add(m); }
  return g;
}, Math.PI);
add('boats-props', 'makeWheelbarrow', () => makeWheelbarrow());
add('boats-props', 'makeSorter', () => makeSorter());
for (const l of [1, 11, 21, 31, 41]) add('boats-props', `makeMachine lvl ${l}`, () => makeMachine(l));
add('boats-props', 'makeBench', () => makeBench());
add('boats-props', 'makeCrate dolu', () => { const c = makeCrate(1.3); c.setFill(1); return c.group; });
add('boats-props', 'makeCrate yarım', () => { const c = makeCrate(1.3); c.setFill(0.5); return c.group; });
add('boats-props', 'lampPost', () => lampPost(0, 0));
add('boats-props', 'kuyu (makeWell)', () => shadows(makeWell()));
add('boats-props', `makePier (iskele ${PIERS[1].name})`, () => { const p = makePier(PIERS[1], rnd()); p.position.set(0, 0, 0); p.rotation.y = Math.PI / 2; return p; });
add('boats-props', `makePier (iskele ${PIERS[0].name}, uzun)`, () => { const p = makePier(PIERS[0], rnd()); p.position.set(0, 0, 0); p.rotation.y = Math.PI / 2; return p; });
for (const l of [1, 11, 21, 31, 41]) add('boats-props', `makeRod tier ${l}`, () => { const r = makeRod(); r.setTier(l); return r.rod; });
for (let t = 0; t <= 4; t++) add('boats-props', `makeKnife ${t}`, () => makeKnife(t));
add('boats-props', 'makeWorkTool axe', () => makeWorkTool('axe'));
add('boats-props', 'makeWorkTool pick', () => makeWorkTool('pick'));

// --- doğa ---
add('nature', 'makePine', () => makePine(rnd()));
add('nature', 'makeLeafy (varsayılan)', () => makeLeafy(rnd()));
add('nature', 'makeLeafy (koru renkleri)', () => makeLeafy(rnd(), PALETTE.terrain.koruLow, PALETTE.terrain.bushHigh));
add('nature', 'düğüm: koru ağacı (çam x1.25)', () => { const t = makePine(rnd()); t.scale.setScalar(1.25); return t; });
add('nature', 'düğüm: koru ağacı (yapraklı x1.25)', () => { const t = makeLeafy(rnd(), PALETTE.terrain.koruLow, PALETTE.terrain.bushHigh); t.scale.setScalar(1.25); return t; });
add('nature', 'makeRock s=0.6', () => makeRock(0.6, rnd()));
add('nature', 'makeRock s=1.2 (kıyı)', () => makeRock(1.2, rnd()));
add('nature', 'makeRock s=2 (koy)', () => makeRock(2, rnd()));
add('nature', 'düğüm: taş (taşlık)', () => makeRock(1.4, rnd(), PALETTE.stone.rockMid, PALETTE.stone.light));
add('nature', 'çalı (scenery.ts inline: replika)', () => {
  const b = makeBush(0.5, 1);
  b.position.y = 0.3; return shadows(b);
});
add('nature', 'çimen tutamı (grass.ts instanced: replika)', () => {
  const g = new THREE.Group();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.03, 0, 0, 0.03, 0, 0, 0.01, 0.16, 0.015, -0.03, 0, 0, 0.01, 0.16, 0.015, 0, 0.3, 0.05]), 3));
  geo.computeVertexNormals();
  const mats = [PALETTE.terrain.grassBladeA, PALETTE.terrain.grassBladeB].map((c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));
  const r = rnd();
  for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(geo, mats[i % 2]); m.position.set((r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4); m.rotation.y = r() * 6.28; m.scale.setScalar(2.2 + r()); g.add(m); }
  return g;
});
add('nature', 'saz (göl kenarı: replika)', () => {
  const g = new THREE.Group(); const r = rnd();
  for (let i = 0; i < 7; i++) { const m = mesh(new THREE.ConeGeometry(0.05, 1 + r() * 0.9, 4), std(PALETTE.terrain.reed), (r() - 0.5) * 0.4, 0.5, (r() - 0.5) * 0.4); m.rotation.set((r() - 0.5) * 0.25, 0, (r() - 0.5) * 0.25); g.add(m); }
  g.add(ball(0.09, PALETTE.accent.flowerPink, 0.3, 0.1, 0.2));
  return g;
});

// --- karakterler ---
const PLAYER = { shirt: 0x2f7fb0, pants: 0x2d4f7c, skin: 0xf4c9a0, hat: 0xe2b85a, band: 0x2f6fb0 };
/** Şapka test hücreleri: sade görünüm (sırt çantası yok, kahverengi ayakkabı, mavi gömlek, kot). */
const PLAIN = { ...PLAYER, pack: 'none' as const, boots: PALETTE.wood.boot };
/** Oyundaki village.ts ile aynı duruş + elde tutulan aletler (galeri statik poz). */
const heldPose = (c: Character, x: number, y: number, ex: number, ey: number) => { c.armR.rotation.x = x; c.armL.rotation.x = y; c.elbowR.rotation.x = ex; c.elbowL.rotation.x = ey; };
const withRod = (c: Character, tier = 1) => { const r = makeRod(); r.setTier(tier); r.rod.rotation.x = 1.9; r.rod.scale.setScalar(0.85); c.hand.add(r.rod); heldPose(c, -1.05, -0.82, 0.48, 0.4); return c; };
add('characters', 'oyuncu (varsayılan, hat+bant)', () => withRod(makeCharacter(PLAYER)).group);
add('characters', 'oyuncu (saç stili 2, şapkasız)', () => { const c = makeCharacter({ ...PLAYER, hairStyle: 2, hair: 0x4a2f1b, hatStyle: 'cap' }); c.hatGroup.visible = false; return c.group; });
for (const k of ['fisher', 'cleaner', 'porter', 'seller', 'worker'] as NpcKind[]) {
  for (const tier of [0, 3]) {
    add('characters', `NPC ${k} tier ${tier}`, () => {
      const c = makeCharacter(getNpcLook(k, tier));
      if (k === 'fisher') withRod(c, tier + 1);
      else if (k === 'cleaner') { const kn = makeKnife(tier); kn.rotation.x = Math.PI / 2; c.hand.add(kn); heldPose(c, -0.8, -0.7, 0.5, 0.4); }
      else if (k === 'porter') {
        heldPose(c, -0.92, -0.92, 0.42, 0.42);
        if (tier >= 3) { const wb = makeWheelbarrow(); c.group.add(wb); }
        else { const cr = makeCrate(0.55); cr.setFill(1); cr.group.position.set(0, 0.85, 0.42); c.group.add(cr.group); }
      } else if (k === 'worker') { const ax = makeWorkTool('axe'); ax.rotation.x = Math.PI / 2; c.hand.add(ax); heldPose(c, -1.05, -1.0, 0.35, 0.3); }
      return c.group;
    });
  }
}
add('characters', 'NPC worker (miner)', () => { const c = makeCharacter(getNpcLook('worker', 1, 'miner')); const pk = makeWorkTool('pick'); pk.rotation.x = Math.PI / 2; c.hand.add(pk); heldPose(c, -1.05, -1.0, 0.35, 0.3); return c.group; });
for (const h of HATS) add('characters', `şapka ${h.id} (${h.style})`, () => { const c: Character = makeCharacter({ ...PLAIN, hat: h.color, band: h.band, hatStyle: h.style }); return c.group; });

// --- balıklar ---
const bossOf = (r: number) => (r + 1) * 10;
for (const r of REGIONS) {
  const lv = r.id * 10 + 5;
  add('fish', `${r.name}: L${lv} ${FISH[lv - 1].name} (${FISH[lv - 1].shape})`, () => makeFish(lv, 0));
}
for (const r of REGIONS) add('fish', `PATRON ${r.name}: L${bossOf(r.id)} ${FISH[bossOf(r.id) - 1].name} (${FISH[bossOf(r.id) - 1].shape})`, () => makeFish(bossOf(r.id), 2));
add('fish', 'altın boy L5', () => makeFish(5, 3));
add('fish', 'soyulmuş L5', () => makeFish(5, 0, true));
add('fish', 'martı (gull.ts)', () => { const gl = new Gull(new THREE.Scene()); gl.group.visible = true; return gl.group; });
for (const f of FISH) add('fish-all', `L${f.level} ${f.name} (${f.shape})`, () => makeFish(f.level, 0));

// --- modüler binalar ---
add('kit', 'kulübe ahşap 2', () => kitHouse({ w: 2, floors: ['ahsap'], roof: 'ahsap', temel: false }) ?? new THREE.Group());
add('kit', 'kulübe arduvaz', () => kitHouse({ w: 2, floors: ['ahsap'], roof: 'arduvaz', temel: false }) ?? new THREE.Group());
add('kit', 'kulübe ahşap 3 baca', () => kitHouse({ w: 3, floors: ['ahsap'], roof: 'kiremit', temel: false }) ?? new THREE.Group());
add('kit', 'çatkı 2 kat', () => kitHouse({ w: 2, floors: ['catki', 'catki'], roof: 'kiremit', cicek: true }) ?? new THREE.Group());
add('kit', 'çatkı 3 balkon', () => kitHouse({ w: 3, floors: ['catki', 'catki'], roof: 'kiremit', balkon: true, catiPencere: 1, baca: true }) ?? new THREE.Group());

// --- sahne ---
await loadModels(); // GLB modeller varsa kod modellerinin yerine geçer
await preload('mod/');
const q = new URLSearchParams(location.search);
const only = q.get('only')?.toLowerCase();
const grp = q.get('group');
const list = items.filter((i) => (!grp || i.group === grp) && (!only || `${i.group} ${i.label}`.toLowerCase().includes(only)));
const cols = Math.max(1, Number(q.get('cols')) || 5);
const size = Math.max(64, Number(q.get('size')) || 240);
const rows = Math.max(1, Math.ceil(list.length / cols));
const W = cols * size, H = rows * size;

document.body.style.cssText = 'margin:0;background:#0f2a3a;font-family:system-ui,sans-serif';
const canvas = document.createElement('canvas');
canvas.style.cssText = `display:block;width:${W}px;height:${H}px`;
const wrap = document.createElement('div');
wrap.style.cssText = `position:relative;width:${W}px;height:${H}px`;
wrap.append(canvas);
document.body.append(wrap);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.setScissorTest(true);

const scene = new THREE.Scene();
{
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(makeSky().sky);
  scene.environment = pm.fromScene(envScene, 0, 1, 2000).texture;
  pm.dispose();
}
const hemi = new THREE.HemisphereLight(0xd4e6fa, 0x78945e, 0.6);
const sun = new THREE.DirectionalLight(0xfaedd2, 2.45);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(2048);
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
scene.add(hemi, sun, sun.target);
const ground = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x86a860, roughness: 0.95 }));
ground.receiveShadow = true;
scene.add(ground);
const clearCol = new THREE.Color(PALETTE.sky.horizon);
const SUN_DIR = new THREE.Vector3(0.5, 0.75, 0.35).normalize();
const VIEW_DIR = (() => { const e = Number(q.get("elev") ?? 0.85), a = Number(q.get("yaw") ?? 0.83); return new THREE.Vector3(Math.sin(a), e, Math.cos(a) * 1.1).normalize(); })();

const errors: string[] = [];
(window as unknown as { __galleryErrors: string[]; __galleryCells: number }).__galleryErrors = errors;
(window as unknown as { __galleryCells: number }).__galleryCells = list.length;

const cells = list.map((it, idx) => {
  const x = (idx % cols) * size, y = Math.floor(idx / cols) * size;
  const label = document.createElement('div');
  label.textContent = it.label;
  label.style.cssText = `position:absolute;left:${x + 4}px;top:${y + size - 22}px;width:${size - 8}px;font:600 12px system-ui;color:#10222c;background:#ffffffcc;border-radius:4px;padding:2px 5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-sizing:border-box`;
  const border = document.createElement('div');
  border.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px;border:1px solid #00000033;box-sizing:border-box`;
  wrap.append(border, label);
  let obj: THREE.Object3D | null = null;
  try { obj = it.make(); obj.rotation.y += it.rotY ?? 0; shadows(obj, true, true); } catch (e) {
    const msg = `${it.label}: ${(e as Error).message}`; errors.push(msg); label.textContent = 'HATA ' + msg; label.style.color = '#b00';
  }
  return { x, y, obj };
});

const corners = Array.from({ length: 8 }, () => new THREE.Vector3());
const box = new THREE.Box3(), tmp = new THREE.Box3();
function bounds(o: THREE.Object3D) {
  box.makeEmpty();
  o.updateMatrixWorld(true);
  o.traverse((c) => { if ((c as THREE.Mesh).isMesh && c.visible) { tmp.setFromObject(c); if (isFinite(tmp.min.x)) box.union(tmp); } });
  return box;
}

function renderAll() {
  for (const c of cells) {
    if (!c.obj) continue;
    scene.add(c.obj);
    const b = bounds(c.obj);
    if (b.isEmpty()) { scene.remove(c.obj); continue; }
    const ctr = b.getCenter(new THREE.Vector3()), r = Math.max(0.5, b.getSize(new THREE.Vector3()).length() / 2);
    ground.scale.setScalar(Math.max(b.max.x - b.min.x, b.max.z - b.min.z, 1) * 0.75 + 0.5);
    ground.position.set(ctr.x, Math.min(0, b.min.y) - 0.002, ctr.z);
    sun.position.copy(ctr).addScaledVector(SUN_DIR, r * 4); sun.target.position.copy(ctr);
    const sc = sun.shadow.camera; sc.left = sc.bottom = -r * 1.6; sc.right = sc.top = r * 1.6; sc.near = 0.5; sc.far = r * 10; sc.updateProjectionMatrix();
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, r * 20);
    cam.position.copy(ctr).addScaledVector(VIEW_DIR, r * 6); cam.lookAt(ctr); cam.updateMatrixWorld(true);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const lo = b.min.clone(), hi = b.max.clone(); lo.y = Math.min(lo.y, 0);
    for (let i = 0; i < 8; i++) {
      corners[i].set(i & 1 ? hi.x : lo.x, i & 2 ? hi.y : lo.y, i & 4 ? hi.z : lo.z).applyMatrix4(cam.matrixWorldInverse);
      x0 = Math.min(x0, corners[i].x); x1 = Math.max(x1, corners[i].x); y0 = Math.min(y0, corners[i].y); y1 = Math.max(y1, corners[i].y);
    }
    const half = Math.max(x1 - x0, y1 - y0) / 2 * 1.25, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    cam.left = cx - half; cam.right = cx + half; cam.top = cy + half; cam.bottom = cy - half; cam.updateProjectionMatrix();
    renderer.setViewport(c.x, H - c.y - size, size, size);
    renderer.setScissor(c.x, H - c.y - size, size, size);
    renderer.setClearColor(clearCol);
    sun.shadow.needsUpdate = true;
    renderer.render(scene, cam);
    scene.remove(c.obj);
  }
}
renderAll();
// dokular geç yüklenebilir: kısa süre yenile
for (const t of [300, 1200, 3000]) setTimeout(renderAll, t);
