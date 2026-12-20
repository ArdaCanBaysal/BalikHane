// Köy olaylarının 3B görünümü: tüccar tezgâhı, festival süsleri, kıyıdaki şişe, misafir balıkçı.
import { borrowFxLight, releaseFxLights } from './lightPool';
import * as THREE from 'three';
import type { EventId } from '../data/events';
import type { Game } from '../game/state';
import { getNpcLook } from './npcVisuals';
import { FESTIVAL, eventPos, groundH } from './layout';
import { makeMerchantStall, merchantObstacles, skinMerchant } from './merchant';
import type { Skin } from './npcSkin';
import { skinPlayer, type PlayerSkin } from './playerSkin';
import { applyWardrobe } from './wardrobeModels';
import { isSharedGeometry, isSharedMaterial, makeCharacter, makeLabel, makeRod, type Character } from './models';

const COLORS = [0xe94f37, 0xffc93c, 0x4ab8ff, 0x7ed957, 0xd96bd0, 0xff8a3c];

// Festival: meydanı çevreleyen ahşap direkler, aralarında halat (zincir eğrisi) ve halat üstünde renkli ampuller.
const POLES = FESTIVAL.poles;
const POLE_H = 4.6, SAG = 0.9, ROPE_N = 14, BULBS = 7, GLOWS = 3;
const BALLOONS = FESTIVAL.balloons;
const K = 2.2, CK = Math.cosh(K) - 1;
const U_UP = new THREE.Vector3(0, 1, 0), tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpC = new THREE.Color();
/** Direk tepeleri a-b arasında zincir eğrisi: u 0..1. */
function ropePt(a: number, b: number, u: number, out: THREE.Vector3) {
  const [ax, az] = POLES[a], [bx, bz] = POLES[b], top = (x: number, z: number) => groundH(x, z) + POLE_H - 0.2;
  const y = top(ax, az) + (top(bx, bz) - top(ax, az)) * u - SAG * (1 - (Math.cosh(K * (2 * u - 1)) - 1) / CK);
  return out.set(ax + (bx - ax) * u, y, az + (bz - az) * u);
}
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
interface Festival { bulbs: THREE.InstancedMesh; glows: THREE.InstancedMesh; glowMat: THREE.MeshBasicMaterial; lights: THREE.PointLight[]; strings: THREE.Mesh[]; step: number }

interface Live { gy?: number; id: EventId; group: THREE.Group; char?: Character; skin?: Skin | null; guest?: PlayerSkin | null; rod?: THREE.Object3D; balloons?: THREE.Group[]; fest?: Festival; bottle?: THREE.Object3D; gift?: THREE.Object3D; done: boolean }

export class EventVisuals {
  private cur: Live | null = null;
  private lastT = 0;
  obstacles: { x: number; z: number; r: number }[] = [];
  constructor(private scene: THREE.Scene) {}

  /** g.event ile eşitler; yalnız kimlik/tamamlanma değişince yeniden kurar. */
  sync(g: Game, t: number, night = 0) {
    const ev = g.event;
    if (!ev) { this.clear(); return; }
    if (!this.cur || this.cur.id !== ev.id) { this.clear(); this.cur = this.build(ev.id); this.scene.add(this.cur.group); }
    const c = this.cur;
    if (ev.done && !c.done) { c.done = true; if (c.bottle) c.bottle.visible = false; if (c.gift) c.gift.visible = false; }
    const dt = Math.min(0.1, Math.max(0, t - this.lastT)); this.lastT = t;
    if (c.char && c.skin) c.skin.mixer.update(dt);
    else if (c.char && c.guest && c.rod) { // oyuncunun olta tutuşu: kod kolları yön verir, gövde modeli izler
      const k = Math.sin(t * 1.3) * 0.03;
      c.char.armR.rotation.x = -1.1 + k; c.char.armL.rotation.x = -0.9 + k; c.char.elbowR.rotation.x = 0.56; c.char.elbowL.rotation.x = 0.48;
      c.rod.rotation.set(2.6, 0, 0); // olta öne-yukarı, denize doğru eğik
      c.guest.update(dt, { speed: 0, fishing: 1, rod: c.rod });
    }
    else if (c.char) { c.char.group.position.y = (c.gy ?? 0) + Math.abs(Math.sin(t * 1.4)) * 0.02; c.char.head.rotation.y = Math.sin(t * 0.7) * 0.4; c.char.armR.rotation.x = ev.id === 'misafir' && !ev.done ? -0.9 + Math.sin(t * 3) * 0.4 : 0; }
    if (c.bottle && !c.done) { c.bottle.position.y = (c.gy ?? 0) + 0.12 + Math.sin(t * 2) * 0.03; c.bottle.rotation.z = Math.PI / 2.4 + Math.sin(t * 1.4) * 0.06; }
    if (c.gift && !c.done) c.gift.position.y = (c.gift.userData.gy as number) + 0.3 + Math.abs(Math.sin(t * 2.2)) * 0.06;
    if (c.balloons && c.fest) this.animFestival(c, t, night);
  }

  private animFestival(c: Live, t: number, night: number) {
    const f = c.fest!;
    c.balloons!.forEach((b, i) => {
      const st = b.userData.stake as THREE.Vector3, L = b.userData.len as number;
      const sx = Math.sin(t * 0.7 + i * 1.9) * 0.28, sz = Math.cos(t * 0.5 + i * 1.3) * 0.28;
      b.position.set(st.x + sx, st.y + L + Math.sin(t * 0.9 + i * 1.7) * 0.08, st.z + sz);
      const str = f.strings[i]; // ip: kazıktan balona
      tmpP.set(sx / 2, L / 2, sz / 2).add(st); str.position.copy(tmpP);
      tmpS.set(sx, L, sz).normalize(); str.quaternion.setFromUnitVectors(U_UP, tmpS);
      str.scale.set(1, Math.hypot(sx, L, sz), 1);
    });
    f.glowMat.opacity = 0.75 * night;
    const step = Math.floor(t * 1.2);
    if (step !== f.step) {
      f.step = step;
      for (let k = 0; k < f.bulbs.count; k++) f.bulbs.setColorAt(k, tmpC.setHex(COLORS[(k + step) % COLORS.length]));
      for (let k = 0; k < f.glows.count; k++) f.glows.setColorAt(k, tmpC.setHex(COLORS[(Math.round(k * (BULBS / GLOWS)) + step) % COLORS.length]));
      f.bulbs.instanceColor!.needsUpdate = true; f.glows.instanceColor!.needsUpdate = true;
    }
    // ödünç ışıklar: gece yer renkli aydınlansın (renk ampul zinciriyle birlikte döner)
    f.lights.forEach((l, i) => { l.color.setHex(COLORS[(step + i * 3) % COLORS.length]); l.intensity = 34 * night; });
  }

  private buildFestival(group: THREE.Group, live: Live) {
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a34, roughness: 0.9, flatShading: true });
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.14, POLE_H, 6), wood, POLES.length);
    POLES.forEach(([x, z], i) => poles.setMatrixAt(i, tmpM.compose(tmpP.set(x, groundH(x, z) + POLE_H / 2, z), tmpQ.identity(), tmpS.set(1, 1, 1))));
    const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 6, 5), wood, POLES.length);
    POLES.forEach(([x, z], i) => caps.setMatrixAt(i, tmpM.compose(tmpP.set(x, groundH(x, z) + POLE_H + 0.05, z), tmpQ.identity(), tmpS.set(1, 1, 1))));
    const nR = POLES.length, rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 4), new THREE.MeshStandardMaterial({ color: 0x3b2a1a, roughness: 1 }), nR * ROPE_N);
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), nR * BULBS);
    const glowMat = new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glowMat, nR * GLOWS);
    const p0 = new THREE.Vector3(), p1 = new THREE.Vector3();
    for (let r = 0; r < nR; r++) {
      const a = r, b = (r + 1) % nR;
      for (let k = 0; k < ROPE_N; k++) {
        ropePt(a, b, k / ROPE_N, p0); ropePt(a, b, (k + 1) / ROPE_N, p1);
        tmpS.subVectors(p1, p0); const len = tmpS.length();
        rope.setMatrixAt(r * ROPE_N + k, tmpM.compose(tmpP.addVectors(p0, p1).multiplyScalar(0.5), tmpQ.setFromUnitVectors(U_UP, tmpS.normalize()), tmpS.set(1, len, 1)));
      }
      for (let k = 0; k < BULBS; k++) {
        ropePt(a, b, (k + 0.5) / BULBS, p0);
        bulbs.setMatrixAt(r * BULBS + k, tmpM.compose(p0.setY(p0.y - 0.1), tmpQ.identity(), tmpS.set(1, 1, 1)));
        bulbs.setColorAt(r * BULBS + k, tmpC.setHex(COLORS[(r + k) % COLORS.length]));
      }
      for (let k = 0; k < GLOWS; k++) { // her halat altında yerde renkli ışık lekesi
        ropePt(a, b, (k + 0.5) / GLOWS, p0);
        glows.setMatrixAt(r * GLOWS + k, tmpM.compose(p0.setY(groundH(p0.x, p0.z) + 0.07), tmpQ.identity(), tmpS.set(5.5, 1, 5.5)));
        glows.setColorAt(r * GLOWS + k, tmpC.setHex(COLORS[(r + k * 2) % COLORS.length]));
      }
    }
    for (const m of [poles, caps, rope, bulbs, glows]) { m.frustumCulled = false; m.userData.noShadow = true; }
    glows.renderOrder = 3;
    group.add(poles, caps, rope, bulbs, glows);
    // balonlar: her biri yerdeki kazığa iple bağlı
    const strMat = new THREE.MeshBasicMaterial({ color: 0xf2efe6 }), strGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 3);
    const stakeGeo = new THREE.CylinderGeometry(0.04, 0.06, 0.5, 5), weightGeo = new THREE.DodecahedronGeometry(0.2, 0);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8d8a82, flatShading: true });
    const balloonGeo = new THREE.SphereGeometry(0.34, 10, 8), knotGeo = new THREE.ConeGeometry(0.06, 0.12, 5);
    const bm = COLORS.map((col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, emissive: col, emissiveIntensity: 0.15 }));
    live.balloons = []; const strings: THREE.Mesh[] = [];
    BALLOONS.forEach(([x, z], i) => {
      const gy = groundH(x, z);
      const stake = new THREE.Mesh(stakeGeo, wood); stake.position.set(x, gy + 0.2, z);
      const wt = new THREE.Mesh(weightGeo, stoneMat); wt.position.set(x + 0.18, gy + 0.1, z); wt.scale.y = 0.6;
      const str = new THREE.Mesh(strGeo, strMat); strings.push(str);
      const bl = new THREE.Group();
      const body = new THREE.Mesh(balloonGeo, bm[i % bm.length]); body.scale.y = 1.2; bl.add(body);
      const knot = new THREE.Mesh(knotGeo, bm[i % bm.length]); knot.position.y = -0.43; knot.rotation.x = Math.PI; bl.add(knot);
      const L = 2.3 + (i % 4) * 0.35;
      bl.userData.stake = new THREE.Vector3(x, gy + 0.45, z); bl.userData.len = L + 0.45;
      group.add(stake, wt, str, bl); live.balloons!.push(bl);
    });
    const lights = FESTIVAL.lights.map(([x, z]) => { const l = borrowFxLight(group, 0xffc93c, 0, 20, 1.6); l?.position.set(x, groundH(x, z) + 3.8, z); return l; }).filter((l): l is THREE.PointLight => !!l);
    live.fest = { bulbs, glows, glowMat, strings, step: -1, lights };
    const lb = makeLabel('🎉 FESTİVAL', 2.6, '#ffe9a8'); lb.position.set(eventPos('festival')[0], groundH(eventPos('festival')[0], eventPos('festival')[1]) + 6.2, eventPos('festival')[1]); group.add(lb);
  }

  private build(id: EventId): Live {
    const group = new THREE.Group();
    const live: Live = { id, group, done: false };
    const [px, pz] = eventPos(id), gy = groundH(px, pz);
    live.gy = gy;
    if (id === 'tuccar') {
      const c = makeCharacter(getNpcLook('seller', 2)), glbStall = makeMerchantStall(), stall = glbStall ?? new THREE.Group();
      if (glbStall) { // tezgâh meydana (-X) bakar, tüccar arkasında
        c.group.position.set(px + 0.8, gy, pz); c.group.rotation.y = -Math.PI / 2;
        stall.position.set(px, gy, pz); stall.rotation.y = -Math.PI / 2;
        this.obstacles = merchantObstacles(px, pz);
      } else {
        c.group.position.set(px, gy, pz); c.group.rotation.y = -Math.PI / 2;
        const wood = new THREE.MeshStandardMaterial({ color: 0x7a4a22, roughness: 0.8 });
        stall.add(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.9, 0.9), wood));
        stall.children[0].position.y = 0.45;
        const awn = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 1.3), new THREE.MeshStandardMaterial({ color: 0x6a3ea1 }));
        awn.position.set(0, 2.1, 0); awn.rotation.x = 0.18; stall.add(awn);
        for (const sx of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.1, 6), wood); post.position.set(sx * 1.05, 1.05, 0.45); stall.add(post); }
        for (let i = 0; i < 5; i++) { const g2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshStandardMaterial({ color: COLORS[i], emissive: COLORS[i], emissiveIntensity: 0.35 })); g2.position.set(-0.7 + i * 0.35, 1.0, 0.1); stall.add(g2); }
        stall.position.set(px + 1.3, groundH(px + 1.3, pz), pz); stall.rotation.y = -Math.PI / 2;
      }
      live.skin = skinMerchant(c);
      const lb = makeLabel('GEZGİN TÜCCAR', 2.4, '#ffe9a8'); lb.position.set(px, gy + (glbStall ? 3.5 : 2.8), pz);
      group.add(c.group, stall, lb);
      live.char = c;
    } else if (id === 'festival') {
      this.buildFestival(group, live);
    } else if (id === 'sise') {
      const glass = new THREE.MeshStandardMaterial({ color: 0x9fe0d0, transparent: true, opacity: 0.7, roughness: 0.1 });
      const bottle = new THREE.Group();
      bottle.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.34, 10), glass));
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 8), glass); neck.position.y = 0.25; bottle.add(neck);
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.034, 0.05, 8), new THREE.MeshStandardMaterial({ color: 0xb8864a })); cork.position.y = 0.35; bottle.add(cork);
      const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0xf2e6c0 })); bottle.add(scroll);
      bottle.position.set(px, gy + 0.12, pz); bottle.rotation.z = Math.PI / 2.4;
      const glow = borrowFxLight(group, 0xaaf0ff, 1.2, 6, 2); glow?.position.set(px, gy + 1, pz);
      const lb = makeLabel('🍾', 1.2); lb.position.set(px, gy + 1.3, pz);
      group.add(bottle, lb); live.bottle = bottle;
    } else if (id === 'misafir') {
      // oyuncuyla aynı gövde; yabancı olduğu kıyafetinden belli olsun
      const c = makeCharacter({ ...getNpcLook('fisher', 1), shirt: 0x8a3b2e, pants: 0x3b4a30, skin: 0xe0ab80, hair: 0x9a5a2c, hat: 0x6b4a2e, band: 0xd9a032, hatStyle: 'cowboy' });
      c.group.position.set(px, gy, pz); c.group.rotation.y = Math.PI / 2 + 0.4;
      const rod = makeRod(); rod.rod.rotation.x = 1.9; c.hand.add(rod.rod);
      live.guest = skinPlayer(c);
      if (live.guest) { live.rod = rod.rod; rod.rod.scale.setScalar(0.85); applyWardrobe(c, { top: 'yelek', bottom: 'kargo', shoes: 'bot', accessory: 'sirt-cantasi' }); }
      const gift = new THREE.Group();
      gift.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.4), new THREE.MeshStandardMaterial({ color: 0xd9483b })), ...[[0.42, 0.32, 0.08], [0.08, 0.32, 0.42]].map(([w, h, d]) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: 0xffd75a }))));
      gift.position.set(px + 1.6, groundH(px + 1.6, pz + 0.3) + 0.3, pz + 0.3);
      const lb = makeLabel('MİSAFİR BALIKÇI', 2.2, '#ffe9a8'); lb.position.set(px, gy + 2.5, pz);
      group.add(c.group, gift, lb); live.char = c; live.gift = gift; gift.userData.gy = groundH(px + 1.6, pz + 0.3);
    }
    group.traverse((o) => { o.castShadow = !o.userData.noShadow; });
    return live;
  }
  clear() {
    this.obstacles = [];
    if (!this.cur) return;
    releaseFxLights(this.cur.group);
    this.scene.remove(this.cur.group);
    this.cur.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry && !isSharedGeometry(m.geometry)) m.geometry.dispose();
      for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) if (!isSharedMaterial(mat)) mat.dispose();
    });
    this.cur = null;
  }
}
