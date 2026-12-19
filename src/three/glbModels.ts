// Hunyuan3D ile üretilmiş GLB modeller (public/models/, ~/BalikHane-modeller/araclar/isle_hepsi.sh üretir).
// Oyun açılmadan önce models/index.json'daki hepsi yüklenir; yoksa (tek dosyalık build, file://) kod modelleri kullanılır.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { registerSharedMaterial } from './palette';
import { sharedGeometry } from './primitives';

const cache = new Map<string, THREE.Object3D>();

/** Modelleri yükler; hata olursa sessizce boş kalır (kod modelleri devrede). */
export async function loadModels(onProgress?: (done: number, total: number) => void): Promise<void> {
  const base = import.meta.env.BASE_URL + 'models/';
  let names: string[];
  try {
    const r = await fetch(base + 'index.json');
    if (!r.ok) return;
    names = await r.json();
  } catch { return; }
  const loader = new GLTFLoader();
  let done = 0;
  await Promise.all(names.map(async (n) => {
    try {
      const g = await loader.loadAsync(base + n + '.glb');
      g.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        sharedGeometry('glb:' + n + ':' + m.uuid, () => m.geometry); // sökülürken atılmasın: aynı geometri her kopyada ortak
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.metalness = 0; mat.roughness = 0.9; mat.flatShading = true;
        if (n.startsWith('kit_') || n.startsWith('arsa_')) mat.side = THREE.DoubleSide; // ince paneller tek yüzlü üretiliyor
        registerSharedMaterial(mat);
        m.castShadow = true; m.receiveShadow = true;
      });
      cache.set(n, g.scene);
    } catch { /* bozuk dosya: o model kod çizimine düşer */ }
    onProgress?.(++done, names.length);
  }));
}

export const hasModel = (name: string) => cache.has(name);

/** Ortak geometri/malzemeli kopya; yoksa null. */
export function glbModel(name: string): THREE.Group | null {
  const src = cache.get(name);
  if (!src) return null;
  const g = new THREE.Group();
  g.add(src.clone(true));
  g.userData.glb = name;
  return g;
}

/** Modeli taban ortası pivotla, zemindeki en geniş kenarı `width` olacak şekilde ölçekler. */
export function fitWidth(o: THREE.Object3D, width: number): THREE.Object3D {
  const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3());
  o.scale.multiplyScalar(width / Math.max(s.x, s.z, 1e-3));
  return o;
}

/** Yükseklik ölçütüyle ölçekler (ağaç, karakter, fener gibi uzun nesneler). */
export function fitHeight(o: THREE.Object3D, height: number): THREE.Object3D {
  const b = new THREE.Box3().setFromObject(o);
  o.scale.multiplyScalar(height / Math.max(b.max.y - b.min.y, 1e-3));
  return o;
}

/** Ada göre ilk bulunan modeli döndürür (ör. ['lonca_L1', 'lonca_L2']). */
export function firstModel(names: string[]): THREE.Group | null {
  for (const n of names) { const g = glbModel(n); if (g) return g; }
  return null;
}

/**
 * Kod modelinin yerine GLB koyar: GLB, kod modelinin sınır kutusuna (genişlik ya da yükseklik) oturtulur,
 * böylece yerleşim/çarpışma değerleri değişmez. Model yoksa kod modeli döner.
 */
export function swapFit<T extends THREE.Object3D>(code: T, glb: THREE.Group | null, by: 'width' | 'height' = 'width'): T | THREE.Group {
  if (!glb) return code;
  code.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(code), s = b.getSize(new THREE.Vector3());
  // ölçek iç düğüme: çağıran kodlar dış grubun scale'ini (ör. ağaç boyu çeşitlemesi) setScalar ile ezebiliyor
  const inner = glb.children[0];
  const gb0 = new THREE.Box3().setFromObject(glb), g0 = gb0.getSize(new THREE.Vector3());
  const f = by === 'width' ? Math.max(s.x, s.z) / Math.max(g0.x, g0.z, 1e-3) : s.y / Math.max(g0.y, 1e-3);
  inner.scale.multiplyScalar(f);
  glb.updateMatrixWorld(true);
  const gb = new THREE.Box3().setFromObject(glb); // tabanı kod modelinin tabanına hizala (ör. çalılar ortadan konumlanıyor)
  inner.position.y += b.min.y - code.position.y - gb.min.y;
  glb.position.copy(code.position); glb.rotation.copy(code.rotation);
  glb.userData = { ...code.userData, glb: glb.userData.glb };
  return glb;
}

/** `prefix` ile başlayan modellerden birini (deterministik) seçer: doğa çeşitlemesi için. */
export function pickModel(prefix: string, k: number): THREE.Group | null {
  const list = [...cache.keys()].filter((n) => n.startsWith(prefix)).sort();
  return list.length ? glbModel(list[Math.abs(Math.floor(k)) % list.length]) : null;
}
