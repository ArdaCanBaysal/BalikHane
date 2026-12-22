// Hunyuan3D ile üretilmiş GLB modeller (public/models/, ~/BalikHane-modeller/araclar/isle_hepsi.sh üretir).
// Oyun açılmadan önce models/index.json'daki hepsi yüklenir; yoksa (tek dosyalık build, file://) kod modelleri kullanılır.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { registerSharedMaterial } from './palette';
import { sharedGeometry } from './primitives';

const cache = new Map<string, THREE.Object3D>();
/** Uzaklık seviyeli (LOD) modeller: public/models/lod/<ad>_1.glb, _2.glb (tools/blender/sadelestir.py, dokusuz; özgünün malzemesini kullanır). */
const lodNames = new Set<string>();
export const LOD_D = [15, 40, 90]; // m: bu uzaklıktan sonra 1. / 2. / 3. seviye
const lodReady = new Map<string, THREE.Object3D[]>();
const known = new Set<string>(), pending = new Set<string>();
const anims = new Map<string, THREE.AnimationClip[]>();
const base = () => import.meta.env.BASE_URL + 'models/';
// Modeller Draco + WebP ile sıkıştırılmış (~/BalikHane-modeller/araclar/sikistir.sh); çözücü public/draco/ içinde.
const draco = new DRACOLoader().setDecoderPath(import.meta.env.BASE_URL + 'draco/').setDecoderConfig({ type: 'wasm' });
const loader = new GLTFLoader().setDRACOLoader(draco);
let version = 0;
/** Yeni bir model yüklendikçe artar; köy bunu görünce binaları yeniden kurar. */
export const modelsVersion = () => version;

// Açılışta beklenenler: doğa/eşya modelleri ve modüler bina parçaları (yoksa köy önce eski kod modelleriyle görünüp sonra değişiyor).
const EAGER = /^(npc\/|mod\/(?!tente_)|agac_|kaya_|cali_|arsa_|olta_sap_|makeBoat_tier|kuyu$|makeBench$|makeSorter$|makeWheelbarrow$|makeKnife_|makeWorkTool_|makeCart_vagon$|ray_hafif$|kutuk$|lampPost$|duvar_feneri$|gardirop$|odun_yigini$|makeMachine_|makeCrate_|sapka_tuccar$)/;
// Balıklar ilk av ekranına kadar gerekmiyor: köy açıldıktan hemen sonra arka planda yüklenir (hazır değilse kod balığı çizilir).
const LATER = /^(iskele_L5|gol_L15|kayalik_koy_L25|acik_deniz_L35|derin_cukur_L45|patron_)/;

async function load(n: string) {
  pending.add(n);
  try {
    const g = await loader.loadAsync(base() + n + '.glb');
    g.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      sharedGeometry('glb:' + n + ':' + m.uuid, () => m.geometry); // sökülürken atılmasın: aynı geometri her kopyada ortak
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.metalness = 0; mat.roughness = 0.9;
      if (n.startsWith('kit_') || n.startsWith('arsa_') || n.startsWith('mod/')) mat.side = THREE.DoubleSide; // ince paneller tek yüzlü üretiliyor
      registerSharedMaterial(mat);
      m.castShadow = true; m.receiveShadow = true;
    });
    cache.set(n, g.scene); if (g.animations.length) anims.set(n, g.animations);
    if (!LATER.test(n)) version++; // balıklar köyü yeniden kurdurmasın
  } catch { known.delete(n); /* bozuk dosya: o model kod çizimine düşer */ }
  pending.delete(n);
}

// Açılış ilerlemesi (yükleme çubuğu için): açılışta beklenen modellerden kaçı geldi.
let progDone = 0, progTotal = 0;
const progSubs = new Set<(done: number, total: number) => void>();
/** Açılış yüklemesini izler; hemen bir kez çağrılır. Dönen fonksiyon aboneliği bırakır. */
export function onLoadProgress(cb: (done: number, total: number) => void): () => void {
  progSubs.add(cb); cb(progDone, progTotal);
  return () => { progSubs.delete(cb); };
}
const tick = () => { progDone++; for (const cb of progSubs) cb(progDone, progTotal); };

/** Model listesini ve açılışta gereken modelleri (bir kez) yükler; hata olursa sessizce boş kalır (kod modelleri devrede). */
let ready: Promise<void> | undefined;
export const loadModels = () => (ready ??= loadAll());
async function loadAll(): Promise<void> {
  try {
    const r = await fetch(base() + 'index.json');
    if (r.ok) for (const n of (await r.json()) as string[]) known.add(n);
    const k = await fetch(base() + 'mod/index.json'); // modüler bina parçaları
    if (k.ok) for (const n of (await k.json()) as string[]) known.add('mod/' + n);
    const c = await fetch(base() + 'npc/index.json'); // iskeletli köylüler
    if (c.ok) for (const n of (await c.json()) as string[]) known.add('npc/' + n);
    const l = await fetch(base() + 'lod/index.json'); // ağaç/çalı/lamba uzak seviyeleri
    if (l.ok) for (const n of (await l.json()) as string[]) if (known.has(n)) { lodNames.add(n); for (const k of [1, 2, 3]) known.add('lod/' + n + '_' + k); }
  } catch { /* liste yok: kod modelleri */ }
  if (!known.size) return;
  const eager = [...known].filter((n) => EAGER.test(n) || n.startsWith('lod/'));
  progTotal = eager.length; for (const cb of progSubs) cb(progDone, progTotal);
  await Promise.all(eager.map((n) => load(n).finally(tick)));
  for (const n of known) if (LATER.test(n)) request(n);
}

export const hasModel = (name: string) => cache.has(name);
/** Model listede var mı (üretilmiş mi). */
export const isKnown = (name: string) => known.has(name);

/** Önekle başlayan tüm modelleri yükler (geliştirme galerisi için). */
export const preload = (prefix: string) => Promise.all([...known].filter((n) => n.startsWith(prefix) && !cache.has(n)).map(load));

/** Model listede var ama henüz yüklenmediyse yüklemeyi başlatır; true: model var (ya da yolda). */
export function request(name: string): boolean {
  if (cache.has(name)) return true;
  if (!known.has(name)) return false;
  if (!pending.has(name)) void load(name);
  return true;
}

/** Ortak geometri/malzemeli kopya; yoksa null. */
export function glbModel(name: string): THREE.Group | null {
  const src = cache.get(name);
  if (!src) return null;
  const g = new THREE.Group();
  const levels = lodLevels(name, src);
  if (levels) {
    const lod = new THREE.LOD();
    lod.addLevel(src.clone(true), 0);
    levels.forEach((l, i) => lod.addLevel(l.clone(true), LOD_D[i]));
    g.add(lod);
  } else g.add(src.clone(true));
  g.userData.glb = name;
  return g;
}

/** Uzak seviyeler (özgünün malzemesiyle); yoksa null. */
function lodLevels(name: string, src: THREE.Object3D): THREE.Object3D[] | null {
  if (!lodNames.has(name)) return null;
  let ready = lodReady.get(name);
  if (!ready) {
    let mat: THREE.Material | undefined;
    src.traverse((o) => { if (!mat && (o as THREE.Mesh).isMesh) mat = (o as THREE.Mesh).material as THREE.Material; });
    ready = [1, 2, 3].map((k) => cache.get('lod/' + name + '_' + k)).filter((o): o is THREE.Object3D => !!o);
    if (!mat || !ready.length) return null;
    for (const l of ready) l.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = mat!; });
    lodReady.set(name, ready);
  }
  return ready;
}

/** İskeletli (animasyonlu) model kopyası: iskelet de kopyalanır; yoksa null. */
export function glbAnimated(name: string): { obj: THREE.Object3D; clips: THREE.AnimationClip[] } | null {
  const src = cache.get(name);
  return src ? { obj: cloneSkinned(src), clips: anims.get(name) ?? [] } : null;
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
  for (const n of names) if (request(n)) return glbModel(n); // yoldaysa şimdilik kod modeli, gelince köy yeniden kurar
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

void loadModels(); // sayfa açılır açılmaz başlasın: oyuncu menüdeyken iner
