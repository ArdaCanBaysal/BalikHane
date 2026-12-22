// Uzaklık seviyeli (THREE.LOD) sabit modelleri (ağaç, çalı, lamba) model+seviye başına tek InstancedMesh'e toplar.
// Yüzlerce ağaç ayrı ayrı çizilince her biri ayrı çizim çağrısı (gölge geçişinde bir daha) oluyordu; bu, kare süresinin
// çoğunu CPU'da yiyordu. Burada her ağaç kameraya uzaklığına göre bir seviyenin örnek listesine yazılır (kamera 2 m
// kıpırdadıkça yeniden dağıtılır: birkaç yüz uzaklık hesabı).
import * as THREE from 'three';
import { LOD_D } from './glbModels';

interface Part { geo: THREE.BufferGeometry; mat: THREE.Material; cast: boolean; recv: boolean; mats: THREE.Matrix4[]; im?: THREE.InstancedMesh }
interface Kind { pos: THREE.Vector3[]; levels: Part[][] }

/** root altındaki LOD'ları (skip'in seçtiği atalar altındakiler hariç) örneklemeye çevirir; LOD nesneleri sahneden çıkar. */
export function instanceLods(root: THREE.Object3D, skip: (o: THREE.Object3D) => boolean, far = 420): void {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const lods: THREE.LOD[] = [];
  const walk = (o: THREE.Object3D) => {
    if (skip(o) || !o.visible) return;
    if ((o as THREE.LOD).isLOD) { lods.push(o as THREE.LOD); return; }
    for (const c of o.children) walk(c);
  };
  walk(root);
  const kinds = new Map<string, Kind>();
  for (const lod of lods) {
    if (lod.matrixWorld.determinant() <= 0) continue; // aynalı: örneklemede yüzler ters döner, olduğu gibi kalsın
    const levels = lod.levels.map((l) => { const ms: THREE.Mesh[] = []; l.object.traverse((o) => { if ((o as THREE.Mesh).isMesh) ms.push(o as THREE.Mesh); }); return ms; });
    if (levels.some((ms) => !ms.length || ms.some((m) => Array.isArray(m.material)))) continue;
    const key = levels.map((ms) => ms.map((m) => m.geometry.uuid + ':' + (m.material as THREE.Material).uuid).join(',')).join('|');
    let k = kinds.get(key);
    if (!k) { k = { pos: [], levels: levels.map((ms) => ms.map((m) => ({ geo: m.geometry, mat: m.material as THREE.Material, cast: m.castShadow, recv: m.receiveShadow, mats: [] }))) }; kinds.set(key, k); }
    k.pos.push(new THREE.Vector3().setFromMatrixPosition(lod.matrixWorld).applyMatrix4(inv));
    levels.forEach((ms, i) => ms.forEach((m, j) => k!.levels[i][j].mats.push(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld))));
    lod.removeFromParent();
  }
  if (!kinds.size) return;
  const last = new THREE.Vector3(1e9, 0, 0), lastDir = new THREE.Vector3(), dir = new THREE.Vector3(), local = new THREE.Vector3();
  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), sphere = new THREE.Sphere(new THREE.Vector3(), 9);
  let haveFrustum = false;
  const assign = (cam: THREE.Vector3) => {
    local.copy(cam).applyMatrix4(inv);
    for (const k of kinds.values()) {
      const lv = k.pos.map((p) => { const d = p.distanceTo(local); if (d > far) return -1; if (haveFrustum && d > 25) { sphere.center.copy(p).applyMatrix4(root.matrixWorld); sphere.center.y += 4; if (!frustum.intersectsSphere(sphere)) return -1; } let l = 0; while (l < k.levels.length - 1 && d >= LOD_D[l]) l++; return l; });
      k.levels.forEach((parts, i) => {
        for (const part of parts) {
          let c = 0;
          for (let t = 0; t < lv.length; t++) if (lv[t] === i) part.im!.setMatrixAt(c++, part.mats[t]);
          part.im!.count = c; part.im!.instanceMatrix.needsUpdate = true;
        }
      });
    }
  };
  const hook = (_r: THREE.WebGLRenderer, _s: THREE.Scene, cam: THREE.Camera) => {
    if (!(cam as THREE.PerspectiveCamera).isPerspectiveCamera) return;
    const p = cam.getWorldPosition(new THREE.Vector3()); cam.getWorldDirection(dir);
    if (p.distanceToSquared(last) < 4 && dir.dot(lastDir) > 0.995) return;
    last.copy(p); lastDir.copy(dir);
    // görüş alanı dışındakiler (25 m'den yakın olanlar hariç: gölgeleri görüşe düşebilir) çizilmez; kenarda pay bırakmak için alan biraz geniş
    pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(pv); for (const pl of frustum.planes) pl.constant += 6; haveFrustum = true;
    assign(p);
  };
  for (const k of kinds.values()) k.levels.forEach((parts, lv) => { for (const part of parts) {
    const im = new THREE.InstancedMesh(part.geo, part.mat, part.mats.length);
    im.castShadow = part.cast && lv < 2; // uzak ağaçlar gölge kutusunun (±38 m) dışında kalır; gölge geçişinde boşuna çizilmesin
    im.receiveShadow = part.recv;
    im.frustumCulled = false; // örnekler adaya yayılı: tek sınır küresi bir işe yaramaz
    im.onBeforeRender = hook as THREE.Object3D['onBeforeRender'];
    im.userData.dynamic = true; im.userData.yerler = part.mats; // bütün örnekler (sınama)
    part.im = im; root.add(im);
  } });
  assign(new THREE.Vector3(0, 30, 0).applyMatrix4(root.matrixWorld)); // ilk kareden önce bir dağılım
}
