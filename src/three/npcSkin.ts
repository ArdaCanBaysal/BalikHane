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
