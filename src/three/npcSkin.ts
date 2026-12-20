// Hunyuan köylüleri (public/models/npc/, araclar/rig_npc.py oyuncunun Mixamo iskeletine bağlar): kod karakterinin
// gövdesi gizlenir, iskeletli model aynı gruba oturur; alet tutan el (c.hand) modelin sağ el kemiğine taşınır.
import * as THREE from 'three';
import { glbAnimated } from './glbModels';
import type { Character } from './humans';

export type Clip = 'Idle' | 'Walking' | 'Fishing_Idle' | 'Fishing_Cast' | 'Harvesting' | 'Waving';
export interface Skin { mixer: THREE.AnimationMixer; act: Partial<Record<Clip, THREE.AnimationAction>>; cur?: Clip }

const HEIGHT = 1.72; // kod karakterinin şapkasız boyu

export function skinCharacter(c: Character, model: string, clip: Clip): Skin | null {
  const a = glbAnimated('npc/' + model);
  if (!a) return null;
  for (const k of c.group.children) k.visible = false;
  const o = a.obj;
  o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o), s = HEIGHT / Math.max(b.max.y - b.min.y, 1e-3);
  o.scale.setScalar(s); o.position.y = -b.min.y * s;
  o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.frustumCulled = false; } }); // iskeletli: kutu pozla değişir
  c.group.add(o);
  o.updateMatrixWorld(true);
  { // sol elin dinlenme yönü: +Y başparmak (öne), +Z parmaklar
    const h = o.getObjectByName('mixamorigLeftHand'), f = o.getObjectByName('mixamorigLeftForeArm');
    if (h && f) {
      const z = h.getWorldPosition(new THREE.Vector3()).sub(f.getWorldPosition(new THREE.Vector3())).normalize(), y = new THREE.Vector3(0, 0, 1).transformDirection(c.group.matrixWorld);
      y.addScaledVector(z, -y.dot(z)).normalize();
      h.userData.rest = h.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z)));
    }
  }
  const hand = o.getObjectByName('mixamorigRightHand');
  if (hand) {
    hand.add(c.hand);
    o.updateMatrixWorld(true);
    const ws = hand.getWorldScale(new THREE.Vector3()).x / Math.max(c.group.getWorldScale(new THREE.Vector3()).x, 1e-6);
    c.hand.scale.setScalar(1 / ws);
    c.hand.position.set(0, 0.09 / ws, 0.02 / ws); // avuç içi
    // alet ekseni: +Y (balta başı) başparmak yönü, +Z (ağız) parmak yönü. Dinlenme pozunda başparmak öne bakar.
    const fore = o.getObjectByName('mixamorigRightForeArm')!, wp = (x: THREE.Object3D) => x.getWorldPosition(new THREE.Vector3());
    const z = wp(hand).sub(wp(fore)).normalize(), y = new THREE.Vector3(0, 0, 1).transformDirection(c.group.matrixWorld);
    y.addScaledVector(z, -y.dot(z)).normalize();
    const want = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
    c.hand.quaternion.copy(hand.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(want));
  }
  const mixer = new THREE.AnimationMixer(o), act: Skin['act'] = {};
  for (const cl of a.clips) { const n = cl.name.replace(/_Armature$/, '') as Clip; act[n] = mixer.clipAction(cl); }
  const sk: Skin = { mixer, act };
  play(sk, clip, 0);
  mixer.update(Math.random() * 3); // aynı anda aynı adımı atmasınlar
  return sk;
}

export function play(s: Skin, clip: Clip, fade = 0.3) {
  if (s.cur === clip) return;
  const next = s.act[clip] ?? s.act.Idle;
  if (!next) return;
  const prev = s.cur ? s.act[s.cur] : undefined;
  next.reset().setEffectiveWeight(1).play();
  if (prev && prev !== next) prev.crossFadeTo(next, fade, false);
  s.cur = clip;
}

/** Yürüme klibindeki ileri kaymayı (doğrusal eğilim) siler: ilerlemeyi oyun veriyor. Klip ortak: bir kez işlenir. */
const noDrift = new WeakSet<THREE.AnimationClip>();
export function stripDrift(s: Skin) {
  const clip = s.act.Walking?.getClip();
  if (!clip || noDrift.has(clip)) return;
  noDrift.add(clip);
  for (const t of clip.tracks) if (/Hips\.position$/.test(t.name)) {
    const v = t.values, T = t.times, n3 = v.length - 3, d = [0, 1, 2].map((k) => v[n3 + k] - v[k]);
    for (let i = 0; i < T.length; i++) for (let k = 0; k < 3; k++) v[i * 3 + k] -= (d[k] * (T[i] - T[0])) / Math.max(T[T.length - 1] - T[0], 1e-6);
  }
}
const ARM = /(Left|Right)(Shoulder|Arm|ForeArm|Hand)\.quaternion$/;
const held = new WeakMap<THREE.AnimationClip, Map<number, THREE.AnimationClip>>();
/** Yük taşıyan köylü: Walking ve Idle'da kollar salınmaz, yükü tutar. low: 0 = önkol yatay (kasa), 1 = kollar sarkık; el arabası arada. */
export function holdLoad(s: Skin, low: number) {
  const walk = s.act.Walking?.getClip(), idle = s.act.Idle?.getClip();
  if (!walk || !idle) return;
  const q = new THREE.Quaternion(), sum = new THREE.Vector4(), v4 = new THREE.Vector4();
  for (const [n, src] of [['Walking', walk], ['Idle', idle]] as [Clip, THREE.AnimationClip][]) {
    let m = held.get(src);
    if (!m) held.set(src, m = new Map());
    let clip = m.get(low);
    if (!clip) {
      clip = src.clone();
      for (const t of clip.tracks) {
        if (/Hips\.position$/.test(t.name)) { // klip ileri doğru yürüyor: ilerlemeyi köy veriyor, kalçadaki kaymayı (doğrusal eğilim) sil
          const v = t.values, T = t.times, n3 = v.length - 3, d = [0, 1, 2].map((k) => v[n3 + k] - v[k]);
          for (let i = 0; i < T.length; i++) for (let k = 0; k < 3; k++) v[i * 3 + k] -= (d[k] * (T[i] - T[0])) / Math.max(T[T.length - 1] - T[0], 1e-6);
          continue;
        }
        if (!ARM.test(t.name)) continue;
        const w = walk.tracks.find((x) => x.name === t.name)?.values, r = idle.tracks.find((x) => x.name === t.name)?.values;
        if (!w || !r) continue;
        sum.set(0, 0, 0, 0); // yürüyüşteki ortalama (dirsek bükük) kol duruşu
        for (let i = 0; i < w.length; i += 4) { v4.set(w[i], w[i + 1], w[i + 2], w[i + 3]); sum.addScaledVector(v4, v4.dot(sum) < 0 ? -1 : 1); }
        q.set(sum.x, sum.y, sum.z, sum.w).normalize().slerp(new THREE.Quaternion(r[0], r[1], r[2], r[3]), low);
        for (let i = 0; i < t.values.length; i += 4) q.toArray(t.values, i);
      }
      m.set(low, clip);
    }
    const old = s.act[n]!, next = s.mixer.clipAction(clip);
    if (s.cur === n) { next.play(); next.time = old.time; }
    old.stop();
    s.act[n] = next;
  }
}

// --- iş hareketleri: kollar iki kemikli ters kinematikle, alet yönü doğrudan verilir (hazır klipler bu işlere uymuyor) ---
const V = () => new THREE.Vector3();
const vA = V(), vE = V(), vH = V(), vT = V(), vP = V(), vD = V(), vN = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qP = new THREE.Quaternion(), mB = new THREE.Matrix4();
const bones = new WeakMap<THREE.Object3D, Map<string, THREE.Object3D>>();
export function bone(root: THREE.Object3D, n: string) {
  let m = bones.get(root);
  if (!m) bones.set(root, m = new Map());
  let b = m.get(n);
  if (!b) { b = root.getObjectByName('mixamorig' + n)!; m.set(n, b); }
  return b;
}
export function turn(b: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) {
  q1.setFromUnitVectors(from.normalize(), to.normalize());
  b.getWorldQuaternion(q2).premultiply(q1);
  b.quaternion.copy(b.parent!.getWorldQuaternion(qP).invert().multiply(q2));
  b.updateMatrixWorld(true);
}
/** Eli karakter yerelindeki (x: sol +, y: yukarı, z: ön) hedefe götürür; dirsek aşağı-dışa bakar. Mikser güncellendikten sonra çağrılır. */
export function reach(c: Character, s: Skin, side: 'Left' | 'Right', x: number, y: number, z: number) {
  const root = s.mixer.getRoot() as THREE.Object3D, A = bone(root, side + 'Arm'), E = bone(root, side + 'ForeArm'), H = bone(root, side + 'Hand');
  root.updateWorldMatrix(true, true);
  A.getWorldPosition(vA); E.getWorldPosition(vE); H.getWorldPosition(vH);
  const a = vA.distanceTo(vE), b = vE.distanceTo(vH);
  c.group.localToWorld(vT.set(x, y, z));
  vD.copy(vT).sub(vA); const d = Math.min(vD.length(), (a + b) * 0.995); vD.normalize(); vT.copy(vA).addScaledVector(vD, d);
  vP.set(side === 'Left' ? 0.6 : -0.6, -1, -0.3).transformDirection(c.group.matrixWorld); vP.addScaledVector(vD, -vP.dot(vD)).normalize();
  const k = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - k * k));
  vN.copy(vA).addScaledVector(vD, k).addScaledVector(vP, h); // yeni dirsek
  turn(A, vE.sub(vA), vP.copy(vN).sub(vA));
  E.getWorldPosition(vE); H.getWorldPosition(vH);
  turn(E, vH.sub(vE), vP.copy(vT).sub(vE));
}
/** Sağ eldeki aleti yönlendirir: up = sapın ucu, edge = ağız (karakter yereli). */
export function aimTool(c: Character, s: Skin, up: [number, number, number], edge: [number, number, number]) {
  // alet avuçta X ekseninde eğik durabilir (rotation.x): eli, alet istenen yöne bakacak şekilde geri döndür
  const u = V().set(...up).normalize(), e = V().set(...edge); e.addScaledVector(u, -e.dot(u)).normalize();
  const g = c.hand.children[c.hand.children.length - 1]?.rotation.x ?? 0, cs = Math.cos(g), sn = Math.sin(g);
  aimHand(c, s, 'Right', u.clone().multiplyScalar(cs).addScaledVector(e, -sn).toArray(), u.multiplyScalar(sn).addScaledVector(e, cs).toArray());
}
/** Eli yönlendirir: thumb = başparmak, fingers = parmaklar (karakter yereli). */
export function aimHand(c: Character, s: Skin, side: 'Left' | 'Right', up: [number, number, number], edge: [number, number, number]) {
  const root = s.mixer.getRoot() as THREE.Object3D, H = bone(root, side + 'Hand'), rest: THREE.Quaternion | undefined = side === 'Right' ? c.hand.quaternion : H.userData.rest;
  if (!rest) return;
  const y = V().set(...up).transformDirection(c.group.matrixWorld), z = V().set(...edge).transformDirection(c.group.matrixWorld);
  z.addScaledVector(y, -z.dot(y)).normalize();
  q1.setFromRotationMatrix(mB.makeBasis(V().crossVectors(y, z), y, z)).multiply(q2.copy(rest).invert());
  H.quaternion.copy(H.parent!.getWorldQuaternion(qP).invert().multiply(q1));
  H.updateMatrixWorld(true);
}
