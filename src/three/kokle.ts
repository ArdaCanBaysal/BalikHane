// Ağaç oturtma: ağaç diken her yer (köy, dağ, koru, kemer sırtı, adalar) buradan geçer. Tek noktanın yüksekliğine dikilen ağaç teras kenarında,
// yamaçta ve uzakta (zemin seyrek ağla çizilirken) havada kalıyordu. Burada modelin gerçek kök çevresi, bütün uzaklık seviyelerinde, çizilen
// zeminin yakın ve uzak ağına karşı sınanır; ağaç köklerinin en boşta kalanı da toprağa girene kadar iner.
import * as THREE from 'three';
import { groundH } from './layout';

let P: ArrayLike<number> | null = null, N = 0, X0 = 0, ADIM = 1;
/** Çizilen zeminin köşe ızgarası (n×n, kare, satır satır z); scenery zemini kurunca verir. */
export function zeminAgi(konum: ArrayLike<number>, n: number, yari: number): void { P = konum; N = n; X0 = -yari; ADIM = (yari * 2) / (n - 1); }
function agH(x: number, z: number, k: number): number {
  const s = ADIM * k, gx = (x - X0) / s, gz = (z - X0) / s, i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j;
  const y = (a: number, b: number) => P![(Math.min(N - 1, (j + b) * k) * N + Math.min(N - 1, (i + a) * k)) * 3 + 1];
  return u + v < 1 ? y(0, 0) + (y(1, 0) - y(0, 0)) * u + (y(0, 1) - y(0, 0)) * v : y(1, 1) + (y(0, 1) - y(1, 1)) * (1 - u) + (y(1, 0) - y(1, 1)) * (1 - v);
}
/** Çizilen zeminin (yakın ve uzak ağın alçak olanı) yüksekliği; ana ada dışında ada yüzeyi. */
export function cizilenH(x: number, z: number): number {
  return P && Math.max(Math.abs(x), Math.abs(z)) < -X0 - ADIM * 2 ? Math.min(agH(x, z, 1), agH(x, z, 2)) : groundH(x, z);
}

const TABAN = new WeakMap<THREE.BufferGeometry, THREE.Vector3[]>();
/** Geometrinin kök çevresi: en alttaki dilimin 12 yöndeki en dış köşeleri. */
function taban(g: THREE.BufferGeometry): THREE.Vector3[] {
  let t = TABAN.get(g); if (t) return t;
  const p = g.attributes.position; let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < lo) lo = y; if (y > hi) hi = y; }
  const en: (THREE.Vector3 | null)[] = Array(12).fill(null), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); if (v.y > lo + (hi - lo) * 0.03) continue;
    const s = Math.min(11, Math.floor(((Math.atan2(v.z, v.x) + Math.PI) / (Math.PI * 2)) * 12)), e = en[s];
    if (!e || Math.hypot(v.x, v.z) > Math.hypot(e.x, e.z)) en[s] = v.clone();
  }
  t = en.filter((q): q is THREE.Vector3 => !!q); TABAN.set(g, t); return t;
}
/**
 * Yerine konmuş ağacı (konum, dönüş, ölçek verilmiş; ebeveyni dönüşümsüz) indirir. Yer ağaca uygun değilse (kökün altı `enCok` metreden
 * fazla boşsa: yar ya da teras kenarı) false döner ve ağaç dikilmez.
 */
export function kokle(t: THREE.Object3D, zemin: (x: number, z: number) => number = cizilenH, enCok = 0.9): boolean {
  t.updateMatrixWorld(true);
  const v = new THREE.Vector3(), alt = (m: THREE.Mesh) => { let lo = Infinity; for (const q of taban(m.geometry)) lo = Math.min(lo, v.copy(q).applyMatrix4(m.matrixWorld).y); return lo; };
  const parcalar = (o: THREE.Object3D) => { const L: { m: THREE.Mesh; lo: number }[] = []; o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) L.push({ m, lo: alt(m) }); }); return L; };
  const dip = (L: { lo: number }[]) => L.reduce((a, q) => Math.min(a, q.lo), Infinity);
  // uzaklık seviyelerinin kökleri aynı hizada değil (bazı uzak modeller 20-40 cm yukarıdan ya da aşağıdan başlar): ilk seviyeye hizala
  const gruplar: { m: THREE.Mesh; lo: number }[][] = [];
  t.traverse((o) => {
    const lod = o as THREE.LOD; if (!lod.isLOD) return;
    const d0 = dip(parcalar(lod.levels[0].object)), sy = v.setFromMatrixScale(lod.matrixWorld).y;
    for (const l of lod.levels) { const fark = dip(parcalar(l.object)) - d0; if (Math.abs(fark) > 0.01) { l.object.position.y -= fark / sy; l.object.updateMatrix(); l.object.updateMatrixWorld(true); } gruplar.push(parcalar(l.object)); }
  });
  if (!gruplar.length) gruplar.push(parcalar(t));
  let bos = 0;
  for (const L of gruplar) { const d = dip(L); for (const { m, lo } of L) {
    if (lo > d + 0.6) continue; // taç, meyve: kök değil
    for (const q of taban(m.geometry)) { v.copy(q).applyMatrix4(m.matrixWorld); const h = zemin(v.x, v.z); if (!Number.isFinite(h)) return false; bos = Math.max(bos, v.y - h); }
  } }
  if (bos > enCok) return false;
  t.position.y -= bos + 0.03; t.updateMatrixWorld(true);
  return true;
}
/** Gövdesi ince, modeli tek parça olanlar (palmiye) için: r yarıçaplı çevrenin en alçak noktası. */
export function kokH(x: number, z: number, r: number): number {
  let h = cizilenH(x, z); for (let i = 0; i < 8; i++) h = Math.min(h, cizilenH(x + Math.cos(i * 0.7854) * r, z + Math.sin(i * 0.7854) * r)); return h;
}
