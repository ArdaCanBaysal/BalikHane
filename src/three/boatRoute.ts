// Fırtınada teknenin otomatik pilot rotası: açık denizden iskeleye, adanın etrafından dolaşarak.
// Saf matematik (Three'ye bağlı değil) ki tools/test-tekne-rota.ts ile sınanabilsin.
import { ANA_DOCKS, DOCKS, LAKE, PIERS, groundH, pierAt, pierEnd, seaRockAt } from './layout';

const DOCK_END = pierEnd(PIERS[0]); // ana iskele ucu
export const ROUTE_RING = Math.ceil(DOCK_END.z + 16); // adanın çevresindeki güvenli su halkası yarıçapı (iskele ucunun dışında)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Her yön için güvenli rota yarıçapı: o yöndeki en dış kara/kaya noktasının 16 m dışı, komşu yönlerin en büyüğü (köşe kesmesin).
 *  Ada daire değil (dağların ittiği kıyı, kuzeydeki koy, kemer ve kaya sütunları): sabit halka bazı yönlerde karaya değiyordu. */
const BINS = 360, SAFE = (() => {
  const raw = new Float32Array(BINS);
  for (let i = 0; i < BINS; i++) {
    const a = (i / BINS) * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a);
    let far = 0;
    for (let r = 20; r < 280; r += 1) { const x = sx * r, z = sz * r; if (groundH(x, z) > -1.5 || seaRockAt(x, z)) far = r; }
    raw[i] = Math.max(ROUTE_RING, far + 16);
  }
  const out = new Float32Array(BINS);
  for (let i = 0; i < BINS; i++) { let m = 0; for (let k = -20; k <= 20; k++) m = Math.max(m, raw[(i + k + BINS) % BINS]); out[i] = m; }
  return out;
})();
/** a = atan2(x, z) yönündeki güvenli rota yarıçapı. */
export const ringAt = (a: number) => SAFE[((Math.round((a / (Math.PI * 2)) * BINS) % BINS) + BINS) % BINS];

/** İskeleye uzaklık alanı: 2 m ızgarada sudan geçen, kıyıya/kayaya yaklaştıkça pahalılaşan en kısa yol (Dijkstra, iskeleden).
 *  Ada daire değil (koy, kemer, kaya sütunları, dere ağzı): sabit halka bazı yönlerde karaya değiyordu. Modül yüklenirken bir kez hesaplanır. */
const G = 2, HALF = 140, NG = HALF * 2 + 1; // ±280 m
const cellOf = (x: number, z: number) => {
  const i = Math.max(0, Math.min(NG - 1, Math.round(x / G) + HALF)), j = Math.max(0, Math.min(NG - 1, Math.round(z / G) + HALF));
  return j * NG + i;
};
/** Her iskele (DOCKS) için ayrı uzaklık alanı: fırtınada tekne en ucuz yoldan hangi iskeleye varıyorsa oraya gider (koydaysa koy iskelesi). */
const FIELDS = DOCKS.slice(0, ANA_DOCKS).map(({ boat: dock }) => {
  const n = NG * NG, block = new Uint8Array(n), clear = new Float32Array(n).fill(1e9), dist = new Float32Array(n).fill(Infinity);
  for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) {
    const x = (i - HALF) * G, z = (j - HALF) * G;
    if (Math.hypot(x - dock.x, z - dock.z) < 5) continue;
    if (groundH(x, z) > -1.5 || seaRockAt(x, z) || pierAt(x, z, 1.6) || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 3) block[j * NG + i] = 1;
  }
  // kıyıya uzaklık (hücre): çok kaynaklı BFS
  const q = new Int32Array(n); let qh = 0, qt = 0;
  for (let k = 0; k < n; k++) if (block[k]) { clear[k] = 0; q[qt++] = k; }
  while (qh < qt) { const k = q[qh++], i = k % NG, j = (k / NG) | 0, c = clear[k] + 1;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NG || b >= NG) continue; const m = b * NG + a; if (clear[m] > c) { clear[m] = c; q[qt++] = m; } } }
  // Dijkstra (ikili yığın), 8 komşu; kıyıya 2 hücreden yakın: çok pahalı, 6 hücreye kadar: biraz pahalı
  const heap: number[] = [], key = (k: number) => dist[k];
  const push = (k: number) => { heap.push(k); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (key(heap[p]) <= key(heap[c])) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
  const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && key(heap[l]) < key(heap[m])) m = l; if (r < heap.length && key(heap[r]) < key(heap[m])) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
  const start = cellOf(dock.x, dock.z); dist[start] = 0; push(start);
  const nb: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  const done = new Uint8Array(n);
  while (heap.length) {
    const k = pop(); if (done[k]) continue; done[k] = 1;
    const i = k % NG, j = (k / NG) | 0;
    for (const [di, dj, l] of nb) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NG || b >= NG) continue;
      const m = b * NG + a; if (block[m] || done[m]) continue;
      if (di && dj && (block[j * NG + a] || block[b * NG + i])) continue; // köşeden sızma
      const cl = clear[m], w = l * (1 + (cl < 2 ? 30 : cl < 10 ? (10 - cl) * 2.5 : 0));
      if (dist[k] + w < dist[m]) { dist[m] = dist[k] + w; push(m); }
    }
  }
  return dist;
});

/** Teknenin şu an gitmesi gereken hedef nokta: uzaklık alanında ~10 m ileriye kadar inişi izle. */
export function routeTarget(x: number, z: number): { x: number; z: number; docking: boolean; dock: { x: number; z: number } } {
  let k = cellOf(x, z), di0 = 0;
  for (let d = 1; d < FIELDS.length; d++) if (FIELDS[d][k] < FIELDS[di0][k]) di0 = d;
  const FIELD = FIELDS[di0], dock = DOCKS[di0].boat, dDock = Math.hypot(x - dock.x, z - dock.z);
  if (dDock < 10) return { x: dock.x, z: dock.z, docking: true, dock };
  if (!isFinite(FIELD[k])) { // kara/kayaya çok yakın ya da ızgara dışı: en yakın ulaşılabilir hücre
    let best = k, bd = Infinity; const i0 = k % NG, j0 = (k / NG) | 0;
    for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) { const a = i0 + di, b = j0 + dj; if (a < 0 || b < 0 || a >= NG || b >= NG) continue; const m = b * NG + a; if (FIELD[m] < bd) { bd = FIELD[m]; best = m; } }
    if (!isFinite(bd)) return { x: x * 0.9, z: z * 0.9, docking: false, dock }; // ızgara dışında: merkeze doğru
    k = best;
  }
  for (let s = 0; s < 5; s++) {
    const i = k % NG, j = (k / NG) | 0; let best = k;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NG || b >= NG) continue; const m = b * NG + a; if (FIELD[m] < FIELD[best]) best = m; }
    if (best === k) break; k = best;
  }
  const tx = ((k % NG) - HALF) * G, tz = (((k / NG) | 0) - HALF) * G;
  return { x: tx, z: tz, docking: dDock < 32, dock };
}

/** Otomatik pilot hız çarpanı: hedef yan/arkadaysa yavaşla ki dar suda (koy, kemer altı) dönerken kıyıya bindirmesin. */
export function autoSpeed(yaw: number, x: number, z: number, tx: number, tz: number) {
  const c = Math.cos(wrap(Math.atan2(tx - x, tz - z) - yaw));
  return Math.max(0.2, Math.min(1, 0.35 + 0.65 * c));
}

/** Otomatik pilot sıkıştı mı: 2 sn'dir yerinde sayıyorsa 2.5 sn tornistan yapar (kıyıya yaslanmış uzun tekne dönemez). */
export class Tornistan {
  private x = 0; private z = 0; private t = 0; private geri = 0;
  adim(x: number, z: number, dt: number): boolean {
    if (this.geri > 0) { this.geri -= dt; this.t = 0; this.x = x; this.z = z; return this.geri > 0; }
    if (Math.hypot(x - this.x, z - this.z) > 0.8) { this.x = x; this.z = z; this.t = 0; } else if ((this.t += dt) > 2) this.geri = 2.5;
    return false;
  }
}

/** yaw'ı hedef yöne dt kadar çevirir (rad/sn sınırlı). Teknenin ileri yönü (sin yaw, cos yaw). */
export function steerYaw(yaw: number, x: number, z: number, tx: number, tz: number, dt: number, rate = 0.9) {
  const want = Math.atan2(tx - x, tz - z);
  const dy = wrap(want - yaw);
  return yaw + Math.max(-rate * dt, Math.min(rate * dt, dy));
}
