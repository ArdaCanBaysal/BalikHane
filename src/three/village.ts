// Oyun durumuna göre değişen her şey: binalar, tezgâhlar, raylar, vagonlar, NPC'ler.
// sync() durumu okur ve sahneyi ona uydurur; update() her karede canlandırır.
import { glbModel, modelsVersion } from './glbModels';
import * as THREE from 'three';
import { BUILDINGS, type BuildingId } from '../data/balance';
import { villageLevel, cleanerCps } from '../game/logic';
import type { Game } from '../game/state';
import { ringAt } from './boatRoute';
import { BENCHES, DOOR_R, KULUBE_SLOTS, MACHINE_SLOTS, MARKET_CRATE, MARKET_PATH, PIERS, pierY, railY, PORTER_ROUTE, RAIL_PATHS, SLOTS, SORTER_SLOT, WATER_Y, groundH, workSpot, type Route } from './layout';
import { isSharedGeometry, isSharedMaterial, makeBench, makeBoat, boatStand, makeBuilding, makeCart, makeCharacter, makeCrate, makeKnife, makeLabel, makeMachine, makePlot, makeRod, makeSorter, makeTrack, makeWheelbarrow, makeWorkTool, type Character } from './models';
import { play, skinCharacter, type Clip, type Skin, holdLoad, reach, aimTool, aimHand } from './npcSkin';
import { makeFish } from './fishMesh';
import { registerSharedMaterial } from './palette';
import { getNpcLook, npcTier, type NpcKind, type WorkerVariant } from './npcVisuals';
import type { Obstacle } from './scenery';
import { animateSmoke } from './buildings';
import { mergeStatic } from './mergeStatic';
import { makeSpot, type LightSpot } from './lightPool';
import { defaultNpcName } from '../data/names';
import { foremanWorkerCount, fisherForemanTask, type ForemanTask } from '../game/foreman';

const NAME_R = 9;

function disposeTree(o: THREE.Object3D) {
  const materials = new Set<THREE.Material>();
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry && !isSharedGeometry(m.geometry)) m.geometry.dispose();
    if (m.material) {
      for (const material of Array.isArray(m.material) ? m.material : [m.material]) {
        if (!isSharedMaterial(material)) materials.add(material);
        if (material.userData.disposeOnRemoval && material instanceof THREE.SpriteMaterial) material.map?.dispose();
      }
    }
  });
  materials.forEach((material) => material.dispose());
}
function poseAngle(node: THREE.Object3D, axis: 'x' | 'y' | 'z', target: number, dt: number) {
  node.rotation[axis] += (target - node.rotation[axis]) * (1 - Math.exp(-12 * dt));
}
function routeLen(r: Route) { let l = 0; for (let i = 0; i < r.length - 1; i++) l += Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]); return l; }
const PORTER_ROUTE_LEN = routeLen(PORTER_ROUTE);
/** Güzergâh üzerinde d mesafesindeki nokta ve yön. */
function routeAt(r: Route, d: number, out: { x: number; z: number; ang: number }) {
  for (let i = 0; i < r.length - 1; i++) {
    const l = Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]);
    if (d <= l || i === r.length - 2) {
      const k = Math.max(0, Math.min(1, d / l));
      out.x = r[i][0] + (r[i + 1][0] - r[i][0]) * k;
      out.z = r[i][1] + (r[i + 1][1] - r[i][1]) * k;
      out.ang = Math.atan2(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]);
      return out;
    }
    d -= l;
  }
  out.x = r[0][0]; out.z = r[0][1]; out.ang = 0;
  return out;
}

/** Köylü türü -> iskeletli model ve varsayılan animasyon. */
const GRIP = 0.85; // avuçtaki eğim: sap parmaklara dik değil çapraz durur, bilek kırılmaz
/** Oltayı iki elle, ucu ileri-yukarı tutar (hafif salınım). */
export function holdRod(c: Character, s: Skin, t: number) {
  const k = Math.sin(t * 1.3) * 0.02, up: [number, number, number] = [0, 0.5 + k, 0.86];
  reach(c, s, 'Right', -0.1, 1.0 + k, 0.3); aimTool(c, s, up, [0, -0.86, 0.5]);
  reach(c, s, 'Left', -0.04, 1.12 + k, 0.5); aimHand(c, s, 'Left', [0, 0.95, 0.3], [0, -0.3, 0.95]);
}
/** Soyucu: sol el balığı tutar, sağ el bıçakla kuyruktan başa kısa sıyırışlar yapar. */
export function scrape(c: Character, s: Skin, st: number) {
  const u = (st / (Math.PI * 2)) % 1, go = u < 0.6 ? u / 0.6 : 1 - (u - 0.6) / 0.4, lift = u < 0.6 ? 0 : Math.sin(((u - 0.6) / 0.4) * Math.PI) * 0.07;
  reach(c, s, 'Left', 0.3, 1.2, 0.5); aimHand(c, s, 'Left', [-0.8, -0.1, -0.5], [-0.5, -0.2, 0.85]); // avuç balığın üstünde
  reach(c, s, 'Right', -0.2 + go * 0.22, 1.25 + lift, 0.4);
  aimTool(c, s, [0.3, -0.22, 0.93], [-0.35, -0.93, 0]); // ağız aşağıda, avuç içe-aşağı
}
const NPC_MODEL: Record<string, [string, Clip]> = {
  fisher: ['balikci', 'Fishing_Idle'], cleaner: ['temizleyici', 'Idle'], porter: ['hamal', 'Walking'],
  seller: ['satici', 'Idle'], lumber: ['oduncu', 'Idle'], miner: ['madenci', 'Idle'],
};
interface Npc { skin?: Skin; c: Character; kind: NpcKind; ph: number; idx: number; task?: ForemanTask; extra?: THREE.Object3D; label?: THREE.Sprite; labelName?: string; note?: string; foremanIcon?: THREE.Sprite }

/** Binanın çarpışma daireleri: gövdeye (kit ölçüsüne) oturan küçük daireler; eskiden süsleri de kapsayan tek büyük daireydi. */
function bodyObs(id: string, s: { x: number; z: number; ry?: number; r?: number }, obj: THREE.Object3D | undefined, fallback: number): Obstacle[] {
  const S = obj?.scale.x ?? 1; // bazı binalar topluca büyütülür (tersane 1,2)
  const at = (lx: number, lz: number, r: number): Obstacle => { const a = s.ry ?? 0; lx *= S; lz *= S; r *= S; return { x: s.x + lx * Math.cos(a) + lz * Math.sin(a), z: s.z - lx * Math.sin(a) + lz * Math.cos(a), r }; };
  const row = (w: number, d: number, cx = 0, cz = 0) => { // w x d dikdörtgen: yarı derinlik yarıçaplı daire sırası
    const r = d / 2, n = Math.max(1, Math.ceil((w - d) / 1.4) + 1);
    const out = Array.from({ length: n }, (_, i) => at(cx + (n === 1 ? 0 : -w / 2 + r + (i * (w - d)) / (n - 1)), cz, r));
    const q = 0.45; // büyük daireler köşeyi örtmez (0,8 m açık kalır, oradan eve giriliyordu): her köşeye küçük daire
    for (const a of [-1, 1]) for (const b of [-1, 1]) out.push(at(cx + a * (w / 2 - q), cz + b * (d / 2 - q), q));
    return out;
  };
  if (id === 'oduncuKampi') return [at(-1.9, 1.3, 0.3), at(1.9, 1.3, 0.3), at(-1.9, -1.3, 0.3), at(1.9, -1.3, 0.3), at(-0.8, 0.2, 0.5), at(0.6, -0.4, 0.5)];
  if (id === 'tasOcagi') return [at(0, 0, 0.9), at(2.2, 1.2, 0.8), at(-2, 1.5, 0.8)];
  let k: THREE.Object3D | undefined;
  obj?.traverse((o) => { if (!k && o.userData.kit?.w) k = o; });
  const body = () => { // gövdenin bina içindeki gerçek yeri ve ölçeği (tersanede ev kenarda ve büyütülmüş)
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Vector3(), M = new THREE.Matrix4();
    for (let o: THREE.Object3D | null = k!; o && o !== obj; o = o.parent) { o.updateMatrix(); M.premultiply(o.matrix); }
    M.decompose(p, q, m);
    const w = k!.userData.kit.w * m.x, d = (k!.userData.kit.d ?? 4) * m.z, side = Math.abs(new THREE.Vector3(1, 0, 0).applyQuaternion(q).x) < 0.5;
    return side ? row(d, w, p.x, p.z) : row(w, d, p.x, p.z);
  };
  if (id === 'tersane') return [...(k ? body() : row(4, 4, -3.6, 1.2)), at(4.5, -0.6, 0.6), at(1.6, 0, 1.2), at(1.6, -2, 1.2), at(1.6, -4, 1.2)];
  return k ? body() : [at(0, 0, fallback / S)];
}

let foremanIconMaterial: THREE.SpriteMaterial | null = null;
function getForemanIconMaterial(): THREE.SpriteMaterial {
  if (foremanIconMaterial) return foremanIconMaterial;
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.font = '800 58px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(10,30,45,0.8)'; ctx.lineJoin = 'round';
  ctx.strokeText('👷', 256, 64);
  ctx.fillStyle = '#ffd34f'; ctx.fillText('👷', 256, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  foremanIconMaterial = registerSharedMaterial(new THREE.SpriteMaterial({ map: tex, depthWrite: false, toneMapped: false, fog: false }));
  return foremanIconMaterial;
}

function updateForemanIcon(group: THREE.Object3D, icon: THREE.Sprite | undefined, active: boolean) {
  if (active && !icon) {
    icon = new THREE.Sprite(getForemanIconMaterial());
    icon.scale.set(0.8, 0.2, 1);
    icon.position.set(0, 3, 0);
    group.add(icon);
  }
  if (icon) icon.visible = active;
  return icon;
}

export class Village {
  obstacles: Obstacle[] = [];
  private root = new THREE.Group();
  private built = new Map<string, { level: number; obj: THREE.Object3D; ver: number }>();
  private benches: THREE.Object3D[] = [];
  private tracks = new Map<string, THREE.Object3D>();
  private carts: { obj: THREE.Group; load: THREE.Object3D; route: Route; len: number; ph: number }[] = [];
  private cartKey = '';
  private npcs: Npc[] = [];
  private npcKey = '';
  private fishers: { npc: Npc; x: number; z: number; ang: number }[] = [];
  private cleaners: { npc: Npc }[] = [];
  private porters: { npc: Npc; ph: number; walk: number }[] = [];
  private sellers: { npc: Npc }[] = [];
  private workers: { npc: Npc; target: THREE.Group; kind: 'lumber' | 'miner'; hit: number }[] = [];
  /** r: güvenli rota halkasının (adanın biçimine göre, ringAt) dışına ek uzaklık; cur: o anki yarıçap (yumuşak) */
  private npcBoats: { obj: THREE.Group; ph: number; r: number; cur?: number; crew: Character; task: ForemanTask; foremanIcon?: THREE.Sprite; skin?: Skin }[] = [];
  private routePoint = { x: 0, z: 0, ang: 0 };
  private boatKey = '';
  private smokes: THREE.Object3D[] = [];
  hutSpots: LightSpot[] = [];
  private hutSpotCache = new Map<string, LightSpot>();
  private porterSpeed = 1;
  private railSpeed = 1;
  private fisherSpeed = 1;
  private sellerSpeed = 1;
  private cps = 0.5;
  private frameCount = 0;

  private mcrate = makeCrate(1.3);
  private mfill = 0;
  private mfillShown = -1;
  constructor(scene: THREE.Scene) {
    scene.add(this.root);
    // pazar rayının sonundaki teslim kasası: vagon varınca dolar, sonra boşalır
    this.mcrate.group.position.set(MARKET_CRATE.x, groundH(MARKET_CRATE.x, MARKET_CRATE.z), MARKET_CRATE.z); this.mcrate.group.rotation.y = Math.PI / 2; this.mcrate.setFill(0);
    this.mcrate.group.visible = false;
    this.root.add(this.mcrate.group);
  }

  private setBuilt(key: string, level: number, make: () => THREE.Object3D | null, x: number, z: number, ry: number) {
    const cur = this.built.get(key), ver = modelsVersion();
    if (cur && cur.level === level && cur.ver === ver) return; // GLB yüklendikçe (ver) yeniden kurulur
    if (cur) { this.root.remove(cur.obj); this.smokes = this.smokes.filter((s) => !cur.obj.getObjectById(s.id)); disposeTree(cur.obj); }
    const obj = make() ?? new THREE.Group();
    mergeStatic(obj);
    obj.traverse((o) => { if (o.userData.smoke) this.smokes.push(o); });
    obj.position.set(x, groundH(x, z), z); obj.rotation.y = ry;
    this.root.add(obj);
    this.built.set(key, { level, obj, ver });
  }

  private hut(i: number, lvl: number) {
    const b = makeBuilding('kulube', lvl, i);
    return b;
  }

  /** Durum değiştikçe çağrılır (saniyede birkaç kez). */
  sync(g: Game) {
    const vl = villageLevel(g);
    const obs: Obstacle[] = [];
    // binalar
    for (const def of BUILDINGS) {
      if (def.id === 'kulube') continue;
      const id = def.id as Exclude<BuildingId, 'kulube'>;
      const s = SLOTS[id];
      let lvl = g.build[id];
      if (id === 'pazar') lvl = Math.max(1, lvl + 1); // pazar tezgâhı baştan vardır
      if (id === 'balikhane') lvl = g.benches > 0 || lvl > 0 ? lvl + 1 : 0;
      const shown = lvl > 0 ? lvl : vl >= def.vlvl ? -1 : -2; // -1 arsa, -2 hiçbir şey
      this.setBuilt(id, shown, () => {
        if (shown === -2) return null;
        if (shown === -1) return id === 'balikhane' ? null : makePlot(def.name);
        const b = makeBuilding(id, id === 'pazar' ? g.build.pazar : lvl);
        if (id !== 'balikhane') { const top = new THREE.Box3().setFromObject(b).max.y; const l = makeLabel(def.name.toUpperCase(), 3); l.position.set(0, top + 1.5, 0); b.add(l); } // etiket binanın tepesinin 1.5 üstünde
        return b;
      }, s.x, s.z, s.ry);
      if (lvl > 0 && s.r > 0) obs.push(...bodyObs(id, s, this.built.get(id)?.obj, DOOR_R[id] ?? Math.min(s.r, 4)));
    }
    KULUBE_SLOTS.forEach((s, i) => {
      const has = i < g.build.kulube;
      const shown = has ? g.kulubeLvl : i === g.build.kulube ? -1 : -2;
      this.setBuilt('kulube' + i, shown, () => (shown > 0 ? this.hut(i, shown) : shown === -1 ? makePlot('Kulübe') : null), s.x, s.z, 0);
      if (has) obs.push(...bodyObs('kulube', s, this.built.get('kulube' + i)?.obj, 2.5));
    });
    const spots = KULUBE_SLOTS.flatMap((s, i) => {
      if ((this.built.get('kulube' + i)?.level ?? 0) <= 0) return [];
      const k = 'h' + i;
      if (!this.hutSpotCache.has(k)) this.hutSpotCache.set(k, makeSpot(s.x, groundH(s.x, s.z) + 1.75, s.z + 2.5, 0xffc27a, 10, 7, 2));
      return [this.hutSpotCache.get(k)!];
    });
    if (spots.length !== this.hutSpots.length || spots.some((x, i) => x !== this.hutSpots[i])) this.hutSpots = spots;
    // tezgâhlar
    while (this.benches.length < g.benches) {
      const b = makeBench(); mergeStatic(b);
      const p = BENCHES[this.benches.length];
      b.position.set(p.x, groundH(p.x, p.z), p.z);
      this.root.add(b);
      this.benches.push(b);
    }
    while (this.benches.length > g.benches) { const b = this.benches.pop()!; this.root.remove(b); disposeTree(b); }
    for (let i = 0; i < g.benches; i++) obs.push({ x: BENCHES[i].x, z: BENCHES[i].z, r: 1.15 });
    // raylar
    const want = new Map<string, Route>();
    g.rail.lines.forEach((on, r) => { if (on) want.set('r' + Math.min(r, 3), RAIL_PATHS[r]); });
    if (g.rail.market) want.set('m', MARKET_PATH);
    this.mcrate.group.visible = g.rail.market;
    for (const [k, t] of this.tracks) {
      if (!want.has(k)) { this.root.remove(t); disposeTree(t); this.tracks.delete(k); }
    }
    for (const [k, route] of want) if (!this.tracks.has(k)) { const t = makeTrack(route); mergeStatic(t, 16); this.root.add(t); this.tracks.set(k, t); }
    this.setBuilt('sorter', g.rail.sorter ? 1 : 0, () => (g.rail.sorter ? makeSorter() : null), SORTER_SLOT.x, SORTER_SLOT.z, 0);
    MACHINE_SLOTS.forEach((s, i) => {
      const shown = i < g.rail.machines ? g.rail.machineLvl : 0;
      this.setBuilt('machine' + i, shown, () => (shown > 0 ? makeMachine(shown) : null), s.x, s.z, 0);
      if (shown > 0) obs.push({ x: s.x, z: s.z, r: 0.75 });
    });
    const ck = [...want.keys()].join(',') + '|' + g.rail.wagons;
    if (ck !== this.cartKey) {
      this.cartKey = ck;
      for (const c of this.carts) { this.root.remove(c.obj); disposeTree(c.obj); }
      this.carts = [];
      for (const route of want.values()) {
        const n = Math.min(3, 1 + g.rail.wagons);
        for (let i = 0; i < n; i++) {
          const c = makeCart();
          this.root.add(c.group);
          this.carts.push({ obj: c.group, load: c.load, route, len: routeLen(route), ph: i / n });
        }
      }
    }
    this.railSpeed = 1 / Math.pow(0.93, g.rail.speed);
    this.porterSpeed = 1 / Math.pow(0.95, g.npc.porter.speed);
    this.fisherSpeed = 1 / Math.pow(0.94, g.npc.fisher.speed);
    this.sellerSpeed = Math.pow(1.2, g.npc.seller.speed);
    this.cps = cleanerCps(g);

    // NPC'ler
    const f = g.npc.fisher;
    const shownF = [0, 1, 2].map((r) => Math.min(4, f.assign[r]));
    const shownC = Math.min(g.npc.cleaner.n, g.benches, 9);
    const idleC = Math.min(g.npc.cleaner.n - shownC, BENCHES.length - g.benches); // tezgâhı olmayan soyucular: kurulmamış tezgâhın yerinde bekler
    const shownP = Math.min(6, g.npc.porter.n);
    const shownS = 1 + Math.min(2, Math.max(0, g.npc.seller.n - 1), Math.floor(g.build.pazar / 3));
    const shownWood = Math.min(3, g.npc.worker.wood);
    const shownStone = Math.min(3, g.npc.worker.stone);
    const shownIron = Math.min(3 - shownStone, g.npc.worker.iron);
    const shownB = Math.min(3, g.npc.worker.brick);
    const tiers = {
      fisher: npcTier(g, 'fisher'),
      cleaner: npcTier(g, 'cleaner'),
      porter: npcTier(g, 'porter'),
      seller: npcTier(g, 'seller'),
      worker: npcTier(g, 'worker'),
    };
    const cleanerKnifeTier = Math.min(4, Math.floor((g.npc.cleaner.mastery - 1) / 10));
    const rodTier = Math.min(4, Math.floor((f.mastery - 1) / 10));
    const key = [
      shownF, shownC, idleC, shownP, shownS, shownWood, shownStone, shownIron, shownB,
      g.npc.porter.cart, g.benches, g.build.pazar,
      tiers.fisher, tiers.cleaner, tiers.porter, tiers.seller, tiers.worker, cleanerKnifeTier, rodTier,
    ].join('|');
    if (key !== this.npcKey) {
      this.npcKey = key;
      for (const n of this.npcs) { this.root.remove(n.c.group); disposeTree(n.c.group); }
      this.npcs = []; this.fishers = []; this.cleaners = []; this.porters = []; this.sellers = []; this.workers = [];
      const counts: Record<string, number> = {};
      const add = (kind: Npc['kind'], x: number, z: number, ang: number, variant?: WorkerVariant): Npc => {
        const c = makeCharacter(getNpcLook(kind, tiers[kind], variant));
        c.group.position.set(x, groundH(x, z), z); c.group.rotation.y = ang;
                this.root.add(c.group);
        const n: Npc = { c, kind, ph: Math.random() * 6, idx: counts[kind] = (counts[kind] ?? -1) + 1 };
        const [model, clip] = NPC_MODEL[kind === 'worker' ? (variant === 'miner' ? 'miner' : 'lumber') : kind];
        n.skin = skinCharacter(c, model, clip) ?? undefined;
        this.npcs.push(n);
        return n;
      };
      shownF.forEach((n, r) => {
        const p = PIERS[r];
        for (let i = 0; i < n; i++) {
          const side = i % 2 ? 1 : -1, t = p.len * 0.3 + Math.floor(i / 2) * 2.4 + 1;
          const x = p.x + p.dx * t + -p.dz * -side * (p.halfW - 0.45), z = p.z + p.dz * t + p.dx * -side * (p.halfW - 0.45);
          const ang = Math.atan2(-p.dz * -side, p.dx * -side);
          const npc = add('fisher', x, z, ang);
          npc.task = fisherForemanTask(r);
          npc.c.group.position.y = pierY(p);
          const rod = makeRod();
          rod.setTier(f.mastery);
          rod.rod.rotation.x = npc.skin ? GRIP : 1.9; rod.rod.scale.setScalar(0.85);
          npc.c.hand.add(rod.rod);
          this.fishers.push({ npc, x, z, ang });
        }
      });
      for (let i = 0; i < shownC; i++) {
        const b = BENCHES[g.benches - 1 - i];
        const npc = add('cleaner', b.x, b.z - 0.8, 0);
        npc.task = 'cleaner';
        const knife = makeKnife(cleanerKnifeTier);
        knife.rotation.x = npc.skin ? GRIP : Math.PI / 2;
        if (npc.skin) { // önünde, tezgâhın üstünde soyulan balık
          const f = makeFish(5, 0); f.name = 'balik'; f.rotation.x = -Math.PI / 2; f.scale.setScalar(0.75); f.position.set(0.02, 1.045, 0.66); // yan yatar, tabla üstü 1,0 m
          npc.c.group.add(f);
        }
        npc.c.hand.add(knife);
        this.cleaners.push({ npc });
      }
      for (let i = 0; i < idleC; i++) { const b = BENCHES[g.benches + i]; add('cleaner', b.x, b.z - 0.4, 0).note = 'tezgâh bekliyor'; }
      for (let i = 0; i < shownP; i++) {
        const npc = add('porter', 0, 0, 0);
        npc.task = 'porter';
        if (g.npc.porter.cart) { npc.extra = makeWheelbarrow();
          if (npc.extra.userData.glb) { // model yan duruyor: tutamaklar hamala, teker öne; tutamak ucu ellerin hizasına
            npc.extra.rotation.y = Math.PI / 2;
            npc.extra.position.z = 0.2 - new THREE.Box3().setFromObject(npc.extra).min.z;
          }
          npc.c.group.add(npc.extra); }
        else { const crate = makeCrate(0.7).group; crate.rotation.y = Math.PI / 2; crate.position.set(0, 0.9, 0.38); crate.userData.carry = 0.9; npc.extra = crate; npc.c.group.add(crate); }
        if (npc.skin) holdLoad(npc.skin, g.npc.porter.cart ? 0.5 : 0);
        this.porters.push({ npc, ph: i / shownP, walk: 0 });
      }
      const ps = SLOTS.pazar;
      for (let i = 0; i < shownS; i++) {
        const npc = add('seller', ps.x + 0.8, ps.z + (i - (shownS - 1) / 2) * 4.2, -Math.PI / 2);
        npc.task = 'seller';
        this.sellers.push({ npc });
      }
      for (let i = 0; i < shownWood; i++) {
        const w = workSpot('lumber', i), npc = add('worker', w.x, w.z, w.ry, 'lumber');
        npc.task = 'wood';
        const axe = makeWorkTool('axe');
        axe.rotation.x = npc.skin ? 0 : Math.PI / 2;
        npc.c.hand.add(axe);
        this.workers.push({ npc, target: this.addTarget(npc, 'lumber'), kind: 'lumber', hit: 0 });
      }
      for (let i = 0; i < shownStone + shownIron; i++) {
        const w = workSpot('miner', i), npc = add('worker', w.x, w.z, w.ry, 'miner');
        if (i < shownStone) npc.task = 'stone';
        const pick = makeWorkTool('pick');
        pick.rotation.x = npc.skin ? 0 : Math.PI / 2;
        npc.c.hand.add(pick);
        this.workers.push({ npc, target: this.addTarget(npc, 'miner'), kind: 'miner', hit: 0 });
      }
      for (let i = 0; i < shownB; i++) {
        const npc = add('worker', SLOTS.tasOcagi.x - 3 + i * 1.6, SLOTS.tasOcagi.z + 5, 0, 'miner');
        npc.task = 'brick';
      }
    }
    // açık denizdeki balıkçı tekneleri
    const nb = Math.min(3, g.boat.npcBoats, f.assign[3] + f.assign[4]);
    const boatKey = `${nb}|${Math.min(nb, f.assign[3])}`;
    if (boatKey !== this.boatKey) {
      this.boatKey = boatKey;
      for (const b of this.npcBoats) { this.root.remove(b.obj); disposeTree(b.obj); }
      this.npcBoats = [];
      for (let i = 0; i < nb; i++) {
        const obj = makeBoat(2);
        const c = makeCharacter(getNpcLook('fisher', npcTier(g, 'fisher')));
        c.group.position.fromArray(obj.userData.stand ? boatStand(obj) : [0, -0.15, -0.2]); // güvertede ayakta, ölçek 1
        poseAngle(c.armR, 'x', -1.05, 1); poseAngle(c.armL, 'x', -0.82, 1);
        const rod = makeRod(); rod.setTier(f.mastery);
        rod.rod.rotation.x = 1.9; rod.rod.scale.setScalar(0.85);
        c.hand.add(rod.rod); obj.add(c.group);
        const skin = skinCharacter(c, 'balikci', 'Fishing_Idle') ?? undefined;
        if (skin) rod.rod.rotation.x = GRIP;
        this.root.add(obj);
        this.npcBoats.push({
          obj, crew: c, skin, ph: i * 2.1, r: 4 + i * 22,
          task: fisherForemanTask(i < f.assign[3] ? 3 : 4),
        });
      }
    }
    this.obstacles = obs;
  }

  /** Köylü adları: yalnız oyuncu yakınındayken (≤ NAME_R) görünür; ad değişince etiket yenilenir. */
  updateLabels(g: Game, px: number, pz: number) {
    const R2 = NAME_R * NAME_R;
    for (const n of this.npcs) {
      const task = n.task;
      const active = task !== undefined && task === g.workerAssist.kind && g.workerAssist.left > 0 && foremanWorkerCount(g, task) > 0;
      n.foremanIcon = updateForemanIcon(n.c.group, n.foremanIcon, active);
      const p = n.c.group.position, dx = p.x - px, dz = p.z - pz, near = dx * dx + dz * dz < R2;
      if (!near) { if (n.label) n.label.visible = false; continue; }
      const name = (g.npc[n.kind].names[n.idx] || defaultNpcName(n.kind, n.idx)) + (n.note ? ` (${n.note})` : '');
      if (n.labelName !== name) {
        if (n.label) { n.c.group.remove(n.label); disposeTree(n.label); }
        n.label = makeLabel(name, 1.5);
        n.label.position.set(0, 2.45, 0);
        n.c.group.add(n.label);
        n.labelName = name;
      }
      n.label!.visible = true;
    }
    for (const boat of this.npcBoats) {
      const active = boat.task === g.workerAssist.kind && g.workerAssist.left > 0 && foremanWorkerCount(g, boat.task) > 0;
      boat.foremanIcon = updateForemanIcon(boat.crew.group, boat.foremanIcon, active);
    }
  }

  /** Oduncu/madenci önüne vurulacak gerçek hedef: kütük ya da kaya (işçinin yerel +z yönünde, balta/kazma menzilinde). */
  private addTarget(npc: Npc, kind: 'lumber' | 'miner'): THREE.Group {
    const tg = new THREE.Group();
    const log = kind === 'lumber' ? glbModel('kutuk') : null, stone = kind === 'miner' ? glbModel('kaya_orta') : null;
    if (stone) { // vurulan kaya: 1,2 m geniş, tabanı hafif gömülü
      const b = new THREE.Box3().setFromObject(stone), k = 1.2 / Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
      stone.scale.setScalar(k); stone.position.y = -b.min.y * k - 0.06; tg.add(stone); tg.position.set(0, 0, 1.6);
    } else if (log) { log.children[0].scale.multiplyScalar(0.5); log.children[0].scale.y *= 1.35; tg.add(log); tg.position.set(0, 0, 1.35); } else if (kind === 'lumber') {
      const bark = new THREE.MeshStandardMaterial({ color: 0x7a5533, roughness: 0.9, flatShading: true });
      const cut = new THREE.MeshStandardMaterial({ color: 0xd9b37a, roughness: 0.8, flatShading: true });
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 1.05, 9), bark); trunk.position.y = 0.52;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.03, 9), cut); top.position.y = 1.05;
      const chip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.1), cut); chip.position.set(0.25, 0.02, -0.2);
      tg.add(trunk, top, chip);
      tg.position.set(0, 0, 1.4);
    } else {
      const rock = new THREE.MeshStandardMaterial({ color: 0x8d8a84, roughness: 0.95, flatShading: true });
      const ore = new THREE.MeshStandardMaterial({ color: 0x5a6a78, roughness: 0.8, flatShading: true });
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), rock); b.position.y = 0.5; b.scale.set(1.1, 0.95, 1);
      const o = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), ore); o.position.set(-0.22, 0.85, -0.35);
      tg.add(b, o);
      tg.position.set(0, 0, 1.6);
    }
    tg.traverse((o) => { o.castShadow = true; });
    npc.c.group.add(tg);
    return tg;
  }

  private isNear(x: number, z: number, px: number | undefined, pz: number | undefined, idx: number): boolean {
    if (px === undefined || pz === undefined) return true;
    const dx = x - px, dz = z - pz;
    return dx * dx + dz * dz <= 42 * 42 || (this.frameCount + idx) % 3 === 0;
  }

  update(dt: number, t: number, flow: number[], px?: number, pz?: number) {
    this.frameCount++;
    for (const n of this.npcs) n.skin?.mixer.update(dt);
    for (const b of this.npcBoats) if (b.skin) { b.skin.mixer.update(dt); holdRod(b.crew, b.skin, t + b.ph); }
    for (const f of this.fishers) if (f.npc.skin) holdRod(f.npc.c, f.npc.skin, t + f.npc.ph);
    for (const p of this.porters) if (p.npc.skin) play(p.npc.skin, p.walk > 0.3 ? 'Walking' : 'Idle');
    for (const s of this.smokes) animateSmoke(s, t);
    for (let i = 0; i < this.fishers.length; i++) {
      const f = this.fishers[i];
      if (!this.isNear(f.x, f.z, px, pz, i)) continue;
      const stepDt = px !== undefined && (f.x - px) ** 2 + (f.z - pz!) ** 2 > 42 * 42 ? dt * 3 : dt;
      const cyc = (t * 0.45 * this.fisherSpeed + f.npc.ph) % 3.2;
      const cast = cyc < 0.4 ? Math.sin((cyc / 0.4) * Math.PI) : 0;
      const tug = cyc > 2.4 ? Math.sin((cyc - 2.4) * 10) * 0.28 : 0;
      poseAngle(f.npc.c.armR, 'x', -1.05 - cast * 0.85 + tug + Math.sin(t * 2 * this.fisherSpeed + f.npc.ph) * 0.04, stepDt);
      poseAngle(f.npc.c.armL, 'x', -0.82 - cast * 0.35 + tug * 0.5, stepDt);
      poseAngle(f.npc.c.elbowR, 'x', 0.48 + cast * 0.22, stepDt);
      poseAngle(f.npc.c.elbowL, 'x', 0.4 + cast * 0.12, stepDt);
      poseAngle(f.npc.c.torso, 'x', cast * -0.14 + (cyc > 2.4 ? -0.08 : 0.03) + Math.sin(t * 1.6 + f.npc.ph) * 0.012, stepDt);
      poseAngle(f.npc.c.head, 'x', tug * 0.25 + Math.sin(t * 1.6 + f.npc.ph) * 0.04, stepDt);
    }
    for (let i = 0; i < this.cleaners.length; i++) {
      const c = this.cleaners[i], cp = c.npc.c.group.position;
      if (!this.isNear(cp.x, cp.z, px, pz, i)) continue;
      const stepDt = px !== undefined && (cp.x - px) ** 2 + (cp.z - pz!) ** 2 > 42 * 42 ? dt * 3 : dt;
      const rate = Math.min(18, 4 + this.cps * 2.2);
      const sw = Math.sin(t * rate + c.npc.ph);
      if (c.npc.skin) {
        scrape(c.npc.c, c.npc.skin, t * 4.5 + c.npc.ph);
        continue;
      }
      poseAngle(c.npc.c.armR, 'x', -1.05 + sw * 0.48, stepDt);
      poseAngle(c.npc.c.armR, 'z', -0.12 + Math.cos(t * rate + c.npc.ph) * 0.14, stepDt);
      poseAngle(c.npc.c.armL, 'x', -0.85 + Math.sin(t * rate * 0.5 + c.npc.ph) * 0.08, stepDt);
      poseAngle(c.npc.c.elbowR, 'x', 0.55 + Math.max(0, sw) * 0.12, stepDt);
      poseAngle(c.npc.c.elbowL, 'x', 0.4, stepDt);
      poseAngle(c.npc.c.torso, 'x', 0.12 + sw * 0.04 + Math.sin(t * 1.6 + c.npc.ph) * 0.012, stepDt);
      poseAngle(c.npc.c.head, 'x', 0.18 + Math.abs(sw) * 0.05, stepDt);
    }
    for (let i = 0; i < this.sellers.length; i++) {
      const s = this.sellers[i], sp = s.npc.c.group.position;
      if (!this.isNear(sp.x, sp.z, px, pz, i)) continue;
      const stepDt = px !== undefined && (sp.x - px) ** 2 + (sp.z - pz!) ** 2 > 42 * 42 ? dt * 3 : dt;
      const sw = Math.sin(t * 3.5 * this.sellerSpeed + s.npc.ph) * 0.32;
      poseAngle(s.npc.c.armR, 'x', -0.95 + sw, stepDt);
      poseAngle(s.npc.c.armL, 'x', -0.8 - sw, stepDt);
      poseAngle(s.npc.c.elbowR, 'x', 0.52, stepDt);
      poseAngle(s.npc.c.elbowL, 'x', 0.42, stepDt);
      poseAngle(s.npc.c.torso, 'x', Math.sin(t * 1.6 + s.npc.ph) * 0.014, stepDt);
      poseAngle(s.npc.c.head, 'y', Math.sin(t * 1.4 * this.sellerSpeed + s.npc.ph) * 0.18, stepDt);
    }
    for (const w of this.workers) {
      // ~1,4 sn'lik döngü: kaldır (0–0,45), vur (0,45–0,58), bekle (0,58–0,8), geri al
      const u = ((t / 1.6 + w.npc.ph) % 1 + 1) % 1; // sabit tempo: hız yükseltmesi yalnız üretimi artırır (30. seviyede hareket titremeye dönüyordu)
      const sw = u < 0.45 ? Math.sin((u / 0.45) * Math.PI * 0.5) : u < 0.58 ? 1 - (u - 0.45) / 0.13 : 0;
      const hitNow = u >= 0.58 && u < 0.6;
      if (hitNow && w.hit <= 0) w.hit = 0.28;
      if (w.hit > 0) w.hit -= dt;
      const shake = Math.max(0, w.hit) / 0.28;
      w.target.position.x = Math.sin(t * 70) * 0.03 * shake;
      w.target.scale.setScalar(1 + shake * 0.04);
      if (w.npc.skin) { // iki elle: baş üstüne kaldır, kütüğe/kayaya indir. a = sapın açısı (0: ileri yatay, 1.9: geriye yatık)
        const a = -0.12 + sw * 2.0, hy = 1.08 + sw * 0.62, hz = 0.5 - sw * 0.3, ca = Math.cos(a), sa = Math.sin(a);
        reach(w.npc.c, w.npc.skin, 'Right', -0.07, hy, hz);
        aimTool(w.npc.c, w.npc.skin, [0.04, sa, ca], [0, -ca, sa]);
        reach(w.npc.c, w.npc.skin, 'Left', 0.06, hy + sa * 0.16, hz + ca * 0.16);
        continue;
      }
      poseAngle(w.npc.c.armR, 'x', -1.05 - sw * 1.45, dt);
      poseAngle(w.npc.c.armL, 'x', -1.0 - sw * 1.4, dt);
      poseAngle(w.npc.c.elbowR, 'x', 0.35 + sw * 0.5, dt);
      poseAngle(w.npc.c.elbowL, 'x', 0.3 + sw * 0.5, dt);
      poseAngle(w.npc.c.torso, 'x', 0.22 - sw * 0.38, dt);
      poseAngle(w.npc.c.legL, 'x', -0.12, dt);
      poseAngle(w.npc.c.legR, 'x', 0.12, dt);
      poseAngle(w.npc.c.kneeL, 'x', 0.18, dt);
      poseAngle(w.npc.c.kneeR, 'x', 0.18, dt);
    }
    const busy = flow[1] > 0.2 || flow[3] > 0.2;
    for (const p of this.porters) {
      p.walk += ((busy ? 1 : 0) - p.walk) * (1 - Math.exp(-8 * dt));
      if (busy) p.ph = (p.ph + (dt * 2.6 * this.porterSpeed) / PORTER_ROUTE_LEN) % 1;
      const a = routeAt(PORTER_ROUTE, p.ph * PORTER_ROUTE_LEN, this.routePoint);
      const g = p.npc.c.group;
      const stride = t * 8 * Math.min(2.2, Math.max(1, this.porterSpeed)) + p.npc.ph;
      const bob = Math.abs(Math.sin(stride)) * 0.05 * p.walk;
      { const px = a.x + Math.sin(p.npc.ph) * 0.5, pz = a.z + Math.cos(p.npc.ph) * 0.3; g.position.set(px, groundH(px, pz) + bob, pz); }
      let d = a.ang - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      g.rotation.y += d * Math.min(1, dt * 8);
      const sw = Math.sin(stride) * 0.65 * p.walk;
      poseAngle(p.npc.c.legL, 'x', sw, dt);
      poseAngle(p.npc.c.legR, 'x', -sw, dt);
      poseAngle(p.npc.c.kneeL, 'x', Math.max(0, -sw) * 0.65, dt);
      poseAngle(p.npc.c.kneeR, 'x', Math.max(0, sw) * 0.65, dt);
      poseAngle(p.npc.c.torso, 'x', 0.1 * p.walk + Math.sin(t * 1.8 + p.npc.ph) * 0.02, dt);
      poseAngle(p.npc.c.armL, 'x', -0.92 + Math.sin(stride) * 0.08 * p.walk, dt);
      poseAngle(p.npc.c.armR, 'x', -0.92 - Math.sin(stride) * 0.08 * p.walk, dt);
      poseAngle(p.npc.c.elbowL, 'x', 0.42 + p.walk * 0.08, dt);
      poseAngle(p.npc.c.elbowR, 'x', 0.42 + p.walk * 0.08, dt);
      if (p.npc.extra) p.npc.extra.position.y = (p.npc.extra.userData.carry ?? (p.npc.extra instanceof THREE.Mesh ? 1.05 : 0)) + Math.sin(stride * 2) * 0.02 * p.walk;
    }
    for (const c of this.carts) {
      c.ph = (c.ph + (dt * 5 * this.railSpeed) / (c.len * 2)) % 1;
      const fwd = c.ph < 0.5;
      const a = routeAt(c.route, (fwd ? c.ph * 2 : (1 - c.ph) * 2) * c.len, this.routePoint);
      const ry = railY(a.x, a.z), sx = Math.sin(a.ang) * 0.4, sz = Math.cos(a.ang) * 0.4;
      c.obj.position.set(a.x, ry + 0.06, a.z);
      c.obj.rotation.order = 'YXZ'; c.obj.rotation.y = a.ang; c.obj.rotation.x = -Math.atan2(railY(a.x + sx, a.z + sz) - railY(a.x - sx, a.z - sz), 0.8); // yokuşta eğilir
      c.load.visible = fwd; // kıyıdan dolu gelir, boş döner
      if (c.route === MARKET_PATH && fwd && c.ph > 0.46) this.mfill = 1; // vagon sona vardı: kasaya boşalttı
    }
    this.mfill = Math.max(0, this.mfill - dt * 0.12);
    const mf = Math.ceil(this.mfill * 9);
    if (mf !== this.mfillShown) { this.mfillShown = mf; this.mcrate.setFill(mf / 9); }
    for (const b of this.npcBoats) {
      const a = t * 0.03 + b.ph, want = ringAt(Math.atan2(Math.cos(a), Math.sin(a))) + b.r; // ada daire değil: kemer/kaya/koyun dışından dolaş
      b.cur = b.cur === undefined ? want : b.cur + (want - b.cur) * Math.min(1, dt * 0.4);
      b.obj.position.set(Math.cos(a) * b.cur, WATER_Y + 0.35 + Math.sin(t * 1.2 + b.ph) * 0.08, Math.sin(a) * b.cur);
      b.obj.rotation.y = -a;
      b.obj.rotation.z = Math.sin(t * 1.1 + b.ph) * 0.05;
    }
  }
}
