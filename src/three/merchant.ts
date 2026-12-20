// Gezgin tüccar: pazardaki satıcının iskeletli gövdesi mor gömlek, altın önlük ve tüylü sarıkla; tezgâhı pazarın parçalarıyla mor tenteli.
import * as THREE from 'three';
import { glbModel } from './glbModels';
import type { Character } from './humans';
import { makeAwning } from './modular';
import { hangLantern } from './models';
import { bone, skinCharacter, stripDrift, type Skin } from './npcSkin';

const ROBE = 0x6a3ea1, APRON = 0xd9a032, GEMS = [0xd96bd0, 0x4ab8ff, 0x7ed957, 0xffc93c, 0xe94f37];

/** Gömlek ve önlük bölgelerini boyar; sarığın altında kalan kasket içeri basılır. */
function dress(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox!, H = b.max.y - b.min.y, p = m.geometry.attributes.position, v = new THREE.Vector3(), head = new THREE.Box3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (v.y > b.min.y + H * 0.8 && v.y < b.min.y + H * 0.9) head.expandByPoint(v); }
    const hc = head.getCenter(new THREE.Vector3()), mat = (m.material as THREE.MeshStandardMaterial).clone();
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uRobe: { value: new THREE.Color(ROBE) }, uApron: { value: new THREE.Color(APRON) }, uRest: { value: new THREE.Vector2(b.min.y, H) }, uHead: { value: new THREE.Vector2(hc.x, hc.z) } });
      sh.vertexShader = 'uniform vec2 uRest, uHead;\nvarying vec3 vP;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vP = vec3(position.x - uHead.x, position.y - uRest.x, position.z - uHead.y) / uRest.y;
  { float f = smoothstep(0.905, 0.925, vP.y); transformed.xz = mix(transformed.xz, uHead + (transformed.xz - uHead) * 0.6, f); transformed.y -= f * (vP.y - 0.905) * uRest.y * 0.3; }`);
      sh.fragmentShader = 'uniform vec3 uRobe, uApron;\nvarying vec3 vP;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  {
    vec3 q = sqrt(diffuseColor.rgb); float L = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)), ax = abs(vP.x);
    float gomlek = step(0.5, vP.y) * step(vP.y, 0.835) * smoothstep(0.26, 0.34, q.g) * smoothstep(0.55, 0.62, q.b / max(q.r, 0.01));
    float fular = step(0.7, vP.y) * step(ax, 0.06) * step(0.0, vP.z);
    gomlek = max(gomlek, step(0.585, vP.y) * step(vP.y, 0.8) * (1.0 - fular)); // kolların sıvandığı yerin üstü hep gömlek: gölgeli kıvrımlar da boyansın
    float onluk = step(0.28, vP.y) * step(vP.y, 0.585) * step(ax, 0.15) * smoothstep(0.1, 0.16, q.r - q.g) * smoothstep(0.02, -0.06, q.g - q.b - 0.08);
    diffuseColor.rgb = mix(diffuseColor.rgb, uRobe * clamp(L / 0.5, 0.35, 1.35), gomlek);
    diffuseColor.rgb = mix(diffuseColor.rgb, uRobe * 0.6, step(0.885, vP.y) * smoothstep(-0.02, 0.01, q.g - q.r)); // sarığın altındaki kasket
    diffuseColor.rgb = mix(diffuseColor.rgb, uApron * clamp(L / 0.07, 0.45, 1.3), onluk);
  }`);
    };
    mat.customProgramCacheKey = () => 'gezgin-tuccar';
    m.material = mat;
  });
}

/** Sarığı baş kemiğine oturtur: ön kenarı kaş çizgisinde, saçtan biraz geniş. */
function wearTurban(c: Character, root: THREE.Object3D) {
  const head = bone(root, 'Head'), hat = glbModel('sapka_tuccar');
  if (!head || !hat) return;
  c.group.updateWorldMatrix(true, true);
  const inv = c.group.matrixWorld.clone().invert(), b = new THREE.Box3(), v = new THREE.Vector3(), pts: THREE.Vector3[] = [];
  let H = 0;
  root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isMesh) return; for (let i = 0; i < m.geometry.attributes.position.count; i++) { m.getVertexPosition(i, v); const q = v.clone().applyMatrix4(m.matrixWorld).applyMatrix4(inv); pts.push(q); H = Math.max(H, q.y); } });
  for (const q of pts) if (q.y > H * 0.84 && q.y < H * 0.91) b.expandByPoint(q);
  const hb = new THREE.Box3().setFromObject(hat), hs = hb.getSize(new THREE.Vector3()), hc = hb.getCenter(new THREE.Vector3());
  const k = ((b.max.x - b.min.x) * 1.16) / hs.x, g = new THREE.Group();
  hat.position.set(-hc.x, -hb.min.y, -hc.z); g.add(hat);
  const want = new THREE.Matrix4().compose(new THREE.Vector3((b.min.x + b.max.x) / 2, H * 0.915 - hs.y * k * 0.3, (b.min.z + b.max.z) / 2), new THREE.Quaternion(), new THREE.Vector3(k, k, k)).premultiply(c.group.matrixWorld);
  head.add(g);
  want.premultiply(head.matrixWorld.clone().invert()).decompose(g.position, g.quaternion, g.scale);
}

export function skinMerchant(c: Character): Skin | null {
  const s = skinCharacter(c, 'satici', 'Idle');
  if (!s) return null;
  const root = s.mixer.getRoot() as THREE.Object3D;
  dress(root); wearTurban(c, root); stripDrift(s);
  return s;
}

/** Tezgâhın çarpışma daireleri (tezgâh -X'e bakar; px, pz olay yeri). */
export const merchantObstacles = (px: number, pz: number) => [
  ...[-1.1, -0.37, 0.37, 1.1].map((z) => ({ x: px - 0.4, z: pz + z, r: 0.45 })),
  ...[-1.5, 1.5].map((z) => ({ x: px + 1.5, z: pz + z, r: 0.12 })),
  { x: px + 0.8, z: pz, r: 0.35 }, { x: px + 1.9, z: pz + 1.15, r: 0.4 }, { x: px + 1.85, z: pz - 1.05, r: 0.4 },
];

/** Tezgâh: yerel +Z müşteri yönü, tüccar z = -0,8'de durur. Modeller yoksa null (kod tezgâhı kalır). */
export function makeMerchantStall(): THREE.Group | null {
  const awn = makeAwning(ROBE, 3.1, 2.4, 2.45), table = glbModel('mod/tezgah');
  if (!awn || !table) return null;
  const g = new THREE.Group();
  awn.position.z = -0.4;
  table.scale.set(1.45, 1.1, 1.2); table.position.z = 0.4;
  g.add(awn, table);
  const put = (n: string, x: number, y: number, z: number, s: number, ry = 0) => { const o = glbModel(n); if (o) { o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = ry; g.add(o); } };
  put('mod/fici', 1.15, 0, -1.9, 0.8); put('mod/kasa_bos', -1.05, 0, -1.85, 1.1, 0.25); put('mod/kasa_bos', -1.0, 0.38, -1.85, 0.95, -0.2);
  const gem = new THREE.OctahedronGeometry(0.11, 0), top = new THREE.Box3().setFromObject(table).max.y;
  put('mod/kasa_bos', -0.75, top, 0.4, 0.8); put('mod/kasa_bos', 0.1, top, 0.4, 0.8, 0.12);
  for (let i = 0; i < 12; i++) { // iki kasa dolusu renkli taş
    const c = GEMS[i % 5], o = new THREE.Mesh(gem, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.25, flatShading: true }));
    o.position.set((i < 6 ? -0.75 : 0.1) + ((i % 3) - 1) * 0.17, top + 0.24 + (i % 2) * 0.03, 0.33 + (Math.floor(i / 3) % 2) * 0.15); o.rotation.set(i, i * 1.7, 0); g.add(o);
  }
  const lamp = hangLantern(0.42);
  if (lamp) { lamp.position.set(0.95, 2.42, 0.5); g.add(lamp); }
  return g;
}
