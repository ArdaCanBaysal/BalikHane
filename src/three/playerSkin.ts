// Oyuncunun (ve uzaktaki oyuncuların) Hunyuan gövdesi: kod karakteri görünmez iskele olarak kalır; yürüyüş klipten,
// balık tutma / selam gibi duruşlar kod karakterinin kollarından aktarılır. Gardırop renkleri dokudaki bölgelere boyanır.
import * as THREE from 'three';
import type { Character, HatStyle } from './humans';
import { aimTool, bone, play, reach, skinCharacter, stripDrift, turn, type Skin } from './npcSkin';

export interface PlayerPose { speed: number; arms?: number; fishing?: number; whole?: boolean; rod?: THREE.Object3D }
export interface PlayerSkin { update(dt: number, p: PlayerPose): void }

const GRIP = 0.85;
const UNIFORM: Partial<Record<HatStyle, number>> = { chef: 0xf2efe6, admiral: 0x1f2f55, pirate: 0x2b4a7a };
const tmpC = new THREE.Color(), WHITE_TOP = new THREE.Color(0xf4f6f8);
function shirtColor(c: Character): THREE.Color {
  const u = UNIFORM[c.hatStyle];
  if (u !== undefined) return tmpC.setHex(u);
  const h = c.hat.color.getHex();
  return c.hatStyle === 'cap' && ((h >> 16) & 255) > 0xe0 && ((h >> 8) & 255) > 0xe0 ? WHITE_TOP : c.mats.shirt.color; // yelkenci
}

/** Dokudaki mavi gömlek, lacivert pantolon, ten ve saç bölgelerini karakterin renklerine boyar (gölgesi korunur). */
function tint(c: Character, root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox!, mat = (m.material as THREE.MeshStandardMaterial).clone();
    // şapkanın altında kalan saç tepesi: şapkadan taşmasın diye dinlenme pozunda içeri basılır
    const H = b.max.y - b.min.y, top = new THREE.Box3(), pa = m.geometry.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); if (v.y > b.min.y + H * 0.88) top.expandByPoint(v); }
    const tc = top.getCenter(new THREE.Vector3());
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, {
        uShirt: { get value() { return shirtColor(c); } }, uPants: { value: c.mats.pants.color }, uSkin: { value: c.mats.skin.color }, uHair: { value: c.mats.hair.color },
        uRest: { value: new THREE.Vector2(b.min.y, b.max.y - b.min.y) }, uHead: { value: new THREE.Vector2(tc.x, tc.z) },
      });
      sh.vertexShader = 'uniform vec2 uRest, uHead;\nvarying float vRest;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRest = (position.y - uRest.x) / uRest.y;\n  { float f = smoothstep(0.875, 0.9, vRest); transformed.xz = mix(transformed.xz, uHead + (transformed.xz - uHead) * 0.72, f); transformed.y -= max(0.0, vRest - 0.89) * 0.45 * uRest.y; }');
      sh.fragmentShader = 'uniform vec3 uShirt, uPants, uSkin, uHair;\nvarying float vRest;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  {
    vec3 q = sqrt(diffuseColor.rgb); float L = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2));
    float blue = smoothstep(0.08, 0.16, q.b - q.r);
    float top = max(smoothstep(0.44, 0.46, vRest), smoothstep(0.54, 0.6, q.b));
    float ten = smoothstep(0.6, 0.68, q.r) * smoothstep(0.45, 0.53, q.b) * smoothstep(0.04, 0.08, q.r - q.b);
    float sac = (1.0 - smoothstep(0.4, 0.48, q.r)) * smoothstep(0.04, 0.09, q.r - q.b) * step(0.72, vRest);
    vec3 col = diffuseColor.rgb;
    col = mix(col, uPants * clamp(L / 0.062, 0.4, 1.7), blue * (1.0 - top));
    col = mix(col, uShirt * clamp(L / 0.185, 0.4, 1.35), blue * top);
    col = mix(col, uSkin * clamp(L / 0.56, 0.4, 1.15), ten);
    col = mix(col, uHair * clamp(L / 0.026, 0.5, 1.6), sac);
    diffuseColor.rgb = col;
  }`);
    };
    mat.customProgramCacheKey = () => 'oyuncu-renk';
    m.material = mat;
  });
}

/** Şapka grubunu modelin başına oturtur (kod kafası 0,185 yarıçaplı; modelin saçı daha geniş). */
function wearHat(c: Character, root: THREE.Object3D): (() => void) | undefined {
  const head = bone(root, 'Head');
  if (!head) return;
  c.group.updateWorldMatrix(true, true);
  const inv = c.group.matrixWorld.clone().invert(), b = new THREE.Box3(), v = new THREE.Vector3();
  let H = 0;
  root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isMesh) return; const p = m.geometry.attributes.position; const pts: THREE.Vector3[] = [];
    for (let i = 0; i < p.count; i++) { m.getVertexPosition(i, v); pts.push(v.clone().applyMatrix4(m.matrixWorld).applyMatrix4(inv)); H = Math.max(H, pts[i].y); }
    for (const q of pts) if (q.y > H * 0.88) b.expandByPoint(q); });
  const k = ((b.max.x - b.min.x) / 2 / 0.185) * 1.04, at = new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y + 0.015 - 0.44 * k, (b.min.z + b.max.z) / 2 - 0.01);
  const want = new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.1), new THREE.Vector3(k, k, k)).premultiply(c.group.matrixWorld);
  head.add(c.hatGroup);
  want.premultiply(head.matrixWorld.clone().invert()).decompose(c.hatGroup.position, c.hatGroup.quaternion, c.hatGroup.scale);
  const base = c.hatGroup.position.clone(), up = new THREE.Vector3(0, c.hatGroup.scale.y, 0).applyQuaternion(c.hatGroup.quaternion);
  return () => { // alçak oturan şapkalar (sarık, bandana) gözleri kapatmasın: ön alt kenar kaş çizgisinin üstüne kalkar
    let low = 9;
    if (c.hatStyle !== 'pirate') for (const o of c.hatGroup.children) { const m = o as THREE.Mesh, p = m.geometry?.attributes.position; if (!p) continue; m.updateMatrix();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); if (v.z > 0.1 && Math.abs(v.x) < 0.12) low = Math.min(low, v.y); } }
    c.hatGroup.position.copy(base).addScaledVector(up, low < 9 ? Math.max(0, 0.26 - low) : 0);
  };
}

const a = new THREE.Vector3(), e = new THREE.Vector3(), h = new THREE.Vector3(), cur = new THREE.Vector3(), q = new THREE.Quaternion(), FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI), iq = new THREE.Quaternion();

/** Kod uzvunun (üst parça + eklem) yönlerini modelin iki kemiğine w ağırlığıyla aktarır. Kodun sağ kolu +x'te, modelinki -x'te: x aynalanır. */
function limb(c: Character, root: THREE.Object3D, up: THREE.Object3D, joint: THREE.Object3D, endY: number, b0: string, b1: string, b2: string, w: number) {
  const A = bone(root, b0), E = bone(root, b1), H = bone(root, b2);
  if (!A || !E || !H) return;
  up.updateWorldMatrix(true, true);
  const toLocal = (o: THREE.Vector3) => c.group.worldToLocal(o);
  toLocal(up.getWorldPosition(a)); toLocal(joint.getWorldPosition(e)); toLocal(joint.localToWorld(h.set(0, endY, 0)));
  const d0 = e.clone().sub(a).normalize(), d1 = h.clone().sub(e).normalize();
  for (const [B, C, d] of [[A, E, d0], [E, H, d1]] as const) {
    d.x *= -1; d.transformDirection(c.group.matrixWorld);
    B.getWorldPosition(a); C.getWorldPosition(cur).sub(a).normalize();
    turn(B, cur.clone(), cur.clone().lerp(d, w));
  }
}

export function skinPlayer(c: Character): PlayerSkin | null {
  const s: Skin | null = skinCharacter(c, 'oyuncu', 'Idle');
  if (!s) return null;
  const root = s.mixer.getRoot() as THREE.Object3D;
  tint(c, root); const seatHat = wearHat(c, root); let worn = ''; stripDrift(s);
  let arms = 0;
  return {
    update(dt, p) {
      if (worn !== c.hatStyle) { worn = c.hatStyle; seatHat?.(); }
      const moving = p.speed > 0.25;
      play(s, moving ? 'Walking' : 'Idle', 0.18);
      if (s.act.Walking) s.act.Walking.timeScale = Math.min(2.1, Math.max(0.7, p.speed / 1.9));
      s.mixer.update(dt);
      c.group.updateWorldMatrix(true, true);
      const want = Math.max(p.arms ?? 0, p.fishing ?? 0, p.whole ? 1 : 0);
      arms += (want - arms) * (1 - Math.exp(-14 * dt));
      if (arms > 0.02) {
        limb(c, root, c.armR, c.elbowR, -0.265, 'RightArm', 'RightForeArm', 'RightHand', arms);
        limb(c, root, c.armL, c.elbowL, -0.265, 'LeftArm', 'LeftForeArm', 'LeftHand', arms);
      }
      if (p.whole) {
        limb(c, root, c.legR, c.kneeR, -0.4, 'RightUpLeg', 'RightLeg', 'RightFoot', 1);
        limb(c, root, c.legL, c.kneeL, -0.4, 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 1);
        const hd = bone(root, 'Head');
        q.setFromAxisAngle(a.set(1, 0, 0).transformDirection(c.group.matrixWorld), c.head.rotation.x);
        hd.quaternion.copy(hd.parent!.getWorldQuaternion(iq).invert().multiply(q.multiply(hd.getWorldQuaternion(new THREE.Quaternion()))));
      }
      if (p.rod && (p.fishing ?? 0) > 0.05) { // olta yönü kod elinden okunur, sonra modelin eline kavratılır; sol el sapın üstünü tutar
        iq.copy(c.group.getWorldQuaternion(iq)).invert();
        c.elbowR.getWorldQuaternion(q).premultiply(iq).multiply(FLIP).multiply(new THREE.Quaternion().setFromEuler(p.rod.rotation));
        const u = new THREE.Vector3(0, 1, 0).applyQuaternion(q), ed = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
        p.rod.rotation.set(GRIP, 0, 0);
        aimTool(c, s, u.toArray(), ed.toArray());
        if (p.fishing! > 0.5) { c.group.worldToLocal(c.hand.getWorldPosition(h)).addScaledVector(u, 0.2); reach(c, s, 'Left', h.x + 0.05, h.y - 0.02, h.z); }
      }
    },
  };
}
