// Performans: hareket etmeyen küçük parçaları (aynı malzeme + gölge ayarı) tek geometriye birleştirir.
// Görünüm aynı kalır; çizim çağrısı ve sahne düğümü sayısı düşer. Hücreler kare culling'i korur.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seasonMats } from './seasons';

const sigCache = new WeakMap<THREE.Material, string>();
function materialKey(m: THREE.Material): string | null {
  if (!(m instanceof THREE.MeshStandardMaterial) || m.type !== 'MeshStandardMaterial' || m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile || seasonMats.leaf.includes(m) || seasonMats.ground.includes(m)) return null;
  let s = sigCache.get(m);
  if (s === undefined) {
    // Aynı görünümlü ama ayrı örnekler (ör. her tahta için std(...,{map})) tek malzemede toplanır.
    s = [m.color.getHex(), m.roughness, m.metalness, m.emissive.getHex(), m.emissiveIntensity, m.flatShading, m.side, m.vertexColors, m.map?.uuid, m.opacity, m.transparent, m.depthWrite, m.fog, m.envMapIntensity, m.alphaTest].join('|');
    sigCache.set(m, s);
  }
  return s;
}

/**
 * root altındaki sabit Mesh'leri (InstancedMesh, gizli, aynalı ölçekli, userData.dynamic ve skip ile seçilenler hariç)
 * root'un yerel uzayında birleştirir. cell > 0 ise parçalar cell × cell metrelik karelere bölünür.
 * Not: malzemeler imza ile birleştiği için birleşen parçaların malzemesi sonradan ayrı ayrı değiştirilemez
 * (ortak/kayıtlı malzemeler — gece parıltısı, mevsim — örnek olarak aynı kaldığı için etkilenmez).
 */
export function mergeStatic(root: THREE.Object3D, cell = 0, skip?: (o: THREE.Object3D) => boolean) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const rel = new THREE.Matrix4();
  type Item = { mesh: THREE.Mesh; matrix: THREE.Matrix4 };
  const buckets = new Map<string, { mat: THREE.Material; cast: boolean; recv: boolean; items: Item[] }>();
  const mats = new Map<string, THREE.Material>();

  const walk = (o: THREE.Object3D) => {
    if (!o.visible || o.userData.dynamic || (o as THREE.LOD).isLOD || skip?.(o)) return; // LOD: seviyeler birleşirse hepsi birden çizilir
    const m = o as THREE.Mesh;
    if (m.isMesh && m.children.length === 0 && !(m as THREE.InstancedMesh).isInstancedMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && !Array.isArray(m.material) && m.renderOrder === 0 && m.geometry.attributes.position && !(m.geometry.attributes.position as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) {
      rel.multiplyMatrices(inv, m.matrixWorld);
      const sig = materialKey(m.material);
      const geo = m.geometry;
      const interleaved = Object.values(geo.attributes).some((a) => (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute);
      if (rel.determinant() > 0 && !geo.morphAttributes.position && !interleaved) {
        let mat = m.material;
        if (sig !== null) { mat = mats.get(sig) ?? m.material; mats.set(sig, mat); }
        const e = rel.elements;
        const cx = cell > 0 ? `${Math.floor(e[12] / cell)},${Math.floor(e[14] / cell)}` : '';
        const key = [mat.uuid, m.castShadow, m.receiveShadow, cx, !!geo.index, Object.keys(geo.attributes).sort().join()].join('/');
        let b = buckets.get(key);
        if (!b) buckets.set(key, (b = { mat, cast: m.castShadow, recv: m.receiveShadow, items: [] }));
        b.items.push({ mesh: m, matrix: rel.clone() });
        return;
      }
    }
    for (const c of o.children) walk(c);
  };
  for (const c of root.children) walk(c);

  for (const b of buckets.values()) {
    if (b.items.length < 2) continue;
    const geos = b.items.map(({ mesh, matrix }) => mesh.geometry.clone().applyMatrix4(matrix));
    const merged = mergeGeometries(geos);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    for (const { mesh } of b.items) mesh.parent?.remove(mesh);
    const out = new THREE.Mesh(merged, b.mat);
    out.castShadow = b.cast; out.receiveShadow = b.recv;
    out.matrixAutoUpdate = false;
    root.add(out);
  }
}

/**
 * Eklemli bir hiyerarşide (karakter) her düğümün doğrudan çocuk Mesh'lerini kendi yerel uzayında,
 * aynı malzeme (keep'tekiler örnek, diğerleri imza ile) + gölge ayarına göre birleştirir. Düğümler (kemikler) korunur.
 */
export function mergeChildren(node: THREE.Object3D, skip?: Set<THREE.Object3D>, keep?: Set<THREE.Material>) {
  if (skip?.has(node)) return;
  const buckets = new Map<string, THREE.Mesh[]>();
  for (const o of node.children) {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.children.length || !m.visible || m.userData.dynamic || Array.isArray(m.material) || m.renderOrder !== 0 || (m as THREE.InstancedMesh).isInstancedMesh) continue;
    m.updateMatrix();
    if (m.matrix.determinant() <= 0 || m.geometry.morphAttributes.position || Object.values(m.geometry.attributes).some((a) => (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute)) continue;
    const sig = keep?.has(m.material) ? null : materialKey(m.material);
    const key = [sig ?? m.material.uuid, m.castShadow, m.receiveShadow, !!m.geometry.index, Object.keys(m.geometry.attributes).sort().join()].join('/');
    const b = buckets.get(key);
    if (b) b.push(m); else buckets.set(key, [m]);
  }
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map((m) => m.geometry.clone().applyMatrix4(m.matrix));
    const merged = mergeGeometries(geos);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const out = new THREE.Mesh(merged, list[0].material);
    out.castShadow = list[0].castShadow; out.receiveShadow = list[0].receiveShadow;
    out.matrixAutoUpdate = false;
    for (const m of list) node.remove(m);
    node.add(out);
  }
  for (const c of node.children) mergeChildren(c, skip, keep);
}
