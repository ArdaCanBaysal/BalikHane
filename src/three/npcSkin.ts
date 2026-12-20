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
  const hand = o.getObjectByName('mixamorigRightHand');
  if (hand) {
    hand.add(c.hand);
    o.updateMatrixWorld(true);
    const ws = hand.getWorldScale(new THREE.Vector3()).x / Math.max(c.group.getWorldScale(new THREE.Vector3()).x, 1e-6);
    c.hand.scale.setScalar(1 / ws);
    c.hand.position.set(0, 0.09 / ws, 0.02 / ws); // avuç içi
    c.hand.rotation.set(0, Math.PI, Math.PI); // kod elinde parmaklar -Y, Mixamo kemiğinde +Y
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
