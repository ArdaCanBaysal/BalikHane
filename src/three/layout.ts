// Adanın planı: kıyı çizgisi, göl, koy, iskeleler, bina yuvaları, yollar, ray güzergâhları.
// Saf veri ve geometri; hem sahne kurulumu hem oyuncu/NPC hareketi bunu kullanır.
import type { BuildingId } from '../data/balance';

export const WATER_Y = -0.6;
export function waveH(x: number, z: number, t: number, storm = 0): number {
  const a = 1 + storm * 2.2;
  return (Math.sin(x * 0.21 + t * 1.1) * 0.09 + Math.sin(z * 0.17 + t * 0.8) * 0.09 + Math.sin((x + z) * 0.43 + t * 1.7) * 0.035) * a;
}
export const waterH = (x: number, z: number, t: number, storm = 0) => WATER_Y + waveH(x, z, t, storm);
export const HMAP = 150; // yükseklik haritası ±HMAP'i kapsar
export const LAKE = { x: -28, z: -33, r: 11 };
export const COVE = { x: 62, z: 2, r: 12 };

const sstep = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function hash(x: number, z: number) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
export function noise(x: number, z: number) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(hash(xi, zi), hash(xi + 1, zi), u), l(hash(xi, zi + 1), hash(xi + 1, zi + 1), u), v);
}

/** Kıyının merkezden uzaklığı (açıya göre). */
export const islandR = (theta: number) => 58 + 4 * Math.sin(3 * theta + 1) + 2.5 * Math.sin(5 * theta);
/** Zemin yüksekliği. Karada ~0, kumsalda denize doğru alçalır; göl ve koy oyuktur. */
export function groundH(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const edge = islandR(Math.atan2(z, x));
  let h = -2.6 * sstep(r, edge, edge + 12);
  const dl = Math.hypot(x - LAKE.x, z - LAKE.z);
  h = Math.min(h, -2.2 * sstep(LAKE.r + 1.2 - dl, 0, 5));
  const dc = Math.hypot(x - COVE.x, z - COVE.z);
  h = Math.min(h, -2.4 * sstep(COVE.r + 1 - dc, 0, 5));
  return h;
}
export const isLand = (x: number, z: number) => groundH(x, z) > -0.1;

export interface Pier { region: number; x: number; z: number; dx: number; dz: number; len: number; halfW: number; name: string }
export const PIERS: Pier[] = [
  { region: 0, x: 0, z: 54.5, dx: 0, dz: 1, len: 27, halfW: 1.5, name: 'İSKELE' },
  { region: 1, x: LAKE.x, z: LAKE.z + LAKE.r + 1.6, dx: 0, dz: -1, len: 10, halfW: 1.2, name: 'GÖL' },
  { region: 2, x: 47, z: 2, dx: 1, dz: 0, len: 13, halfW: 1.2, name: 'KAYALIK KOY' },
];
export const PIER_Y = 0.22;
/** (x,z) bir iskelenin üstündeyse o iskeleyi ve uç yönündeki mesafeyi döndürür. */
export function pierAt(x: number, z: number, pad = 0): { pier: Pier; t: number } | null {
  for (const p of PIERS) {
    const rx = x - p.x, rz = z - p.z;
    const t = rx * p.dx + rz * p.dz, s = Math.abs(rx * -p.dz + rz * p.dx);
    if (t > -1.5 && t < p.len - 0.3 + pad && s < p.halfW - 0.1 + pad) return { pier: p, t };
  }
  return null;
}
export const pierEnd = (p: Pier, back = 0) => ({ x: p.x + p.dx * (p.len - back), z: p.z + p.dz * (p.len - back) });

export const SPOT = {
  balikhane: { x: -16, z: 30 },
  pazar: { x: 15, z: 30 },
  pano: { x: 4.6, z: 22 },
  dolap: { x: 10.6, z: 24.4 }, // gardırop dolabı (pazarın yanı)
  koru: { x: -38, z: 22, r: 9 },
  taslik: { x: 34, z: -27, r: 7.5 },
  boat: { x: 4.4, z: 74 }, // teknenin bağlı durduğu yer
  spawn: { x: 0, z: 40 },
};
/** 10 tezgâh: iki sıra, beşer tane. Oyuncu tezgâhın güneyinde (z+) durur. */
export const BENCHES = Array.from({ length: 10 }, (_, i) => ({ x: -23.2 + (i % 5) * 3.6, z: i < 5 ? 32.6 : 27.4 }));

export const SLOTS: Record<Exclude<BuildingId, 'kulube'>, { x: number; z: number; ry: number; r: number }> = {
  balikhane: { x: -16, z: 30, ry: 0, r: 0 },
  pazar: { x: 15, z: 30, ry: -Math.PI / 2, r: 2.4 },
  muze: { x: -36, z: -5, ry: 0, r: 4.2 },
  bicakci: { x: -24, z: -5, ry: 0, r: 3.4 },
  oltaAtolyesi: { x: -12, z: -5, ry: 0, r: 3.4 },
  lonca: { x: 0, z: -6, ry: 0, r: 4.2 },
  rayAtolyesi: { x: 13, z: -5, ry: 0, r: 3.8 },
  oduncuKampi: { x: -29, z: 13, ry: 0.5, r: 3.2 },
  tasOcagi: { x: 26, z: -19, ry: -0.6, r: 3.4 },
  tersane: { x: 15, z: 47, ry: Math.PI, r: 3.6 },
  denizFeneri: { x: -49, z: 3, ry: 0, r: 2.6 },
};
export const KULUBE_SLOTS = [-21, -14, -7, 0, 7, 14, 21].map((x) => ({ x, z: -18 })).concat([-3.5, 3.5, 10.5].map((x) => ({ x, z: -27 })));

/** Yollar: [kimlik, x0, z0, x1, z1, genişlik]. Tek kaynak: pathMask, ağaç dışlama, minimap ve ray kesişimleri bundan türer. */
export type Road = [string, number, number, number, number, number];
export const ROADS: Road[] = [
  ['ana-cadde', 0, 55, 0, 2, 3.2],
  ['lonca-yol', 0, 2, 0, -1.6, 2.2],
  ['kuzey-yol', 6.7, 2, 6.7, -13, 2.6],
  ['dogu-bati', -40, 2, 46.5, 2, 3.2],
  ['fener', -40, 2, -46, 3, 2.6],
  ['meydan-dogu', -6.5, 30, 12, 30, 2.6],
  ['meydan-koru', -25.5, 25.2, -30.4, 23.3, 2.6],
  ['kulube-sokak', -27.4, -13, 34, -13, 2.6],
  ['gol-yol', -27.4, -13, -27.4, -19.4, 1.8],
  ['kulube2-yol', 3.5, -13, 3.5, -24, 2.6],
  ['kulube2-sokak', -3.5, -24, 10.5, -24, 2.6],
  ['tas-ocagi', 26, -13, 26, -15.8, 2.2],
  ['taslik-yol', 34, -13, 34, -19.6, 2.6],
  ['tersane-yol', 1, 45, 11.3, 46.9, 2.6],
  ...[-21, -14, -7, 0, 7, 14, 21].map((x): Road => ['kulube-' + x, x, -13, x, -16.2, 1.8]),
  ['muze-yol', -36, 2, -36, -0.8, 2],
  ['bicakci-yol', -24, 2, -24, -1.6, 2],
  ['olta-yol', -12, 2, -12, -1.6, 2],
  ['ray-yol', 13, 2, 13, -1.2, 2],
  ['oduncu-yol', -24.6, 2, -24.6, 13, 2],
  ['oduncu-uc', -24.6, 13, -25.9, 13, 2],
];
export const PATHS: [number, number, number, number][] = ROADS.map((r) => [r[1], r[2], r[3], r[4]]);
function segDist(x: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
/** 1 = yolun üstü, 0 = çimen. Kenar keskin: yarım genişlikten ~0.4 içinde söner. */
export function pathMask(x: number, z: number) {
  let e = 99;
  for (const r of ROADS) e = Math.min(e, segDist(x, z, r[1], r[2], r[3], r[4]) - r[5] / 2);
  // meydan ve balıkhane zemini
  e = Math.min(e, Math.max(Math.abs(x + 16) - 9.5, Math.abs(z - 30) - 4.6), Math.hypot(x - 14, z - 30) - 3.8);
  return 1 - sstep(e + (noise(x * 1.3, z * 1.3) - 0.5) * 0.24, 0, 0.4);
}

export type Route = [number, number][];
/** Kontrol noktası [x, z, yarıçap?]: köşe yuvarlama yarıçapı noktaya göre ezilebilir. */
export type RailPt = [number, number, number?];
/** Kıyıdan sıralayıcıya ray koridorları: eksen hizalı düzlükler, yollara yalnız dik kesişir. 3 ve 4 (tekne) ana iskeleyi kullanır. */
export const RAIL_ROUTES: RailPt[][] = [
  [[-2.6, 51.2], [-2.6, 44.5], [-5.2, 44.5], [-5.2, 33.6]],
  [[-26.5, -18.2], [-29.6, -18.2, 0.6], [-29.6, 7.5], [-5.2, 7.5], [-5.2, 27]],
  [[43.9, 4.6], [21, 4.6], [21, 38], [-5.2, 38], [-5.2, 33.6]],
  [[-3.9, 52.3], [-5.2, 52.3], [-5.2, 33.6]],
  [[-3.9, 52.3], [-5.2, 52.3], [-5.2, 33.6]],
];
export const MARKET_RAIL: RailPt[] = [[-5.2, 33.6], [12, 33.6]];
/** Köşeleri yuvarlar (ikinci derece Bézier, ~r yarıçap): hem ray çizimi hem vagon aynı yolu kullanır. */
export function smoothRoute(r: RailPt[], rad = 3.2, steps = 8): Route {
  const out: Route = [[r[0][0], r[0][1]]];
  for (let i = 1; i < r.length - 1; i++) {
    const [px, pz] = r[i], ax = px - r[i - 1][0], az = pz - r[i - 1][1], bx = r[i + 1][0] - px, bz = r[i + 1][1] - pz;
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    const turn = Math.acos(Math.max(-1, Math.min(1, (ax * bx + az * bz) / (la * lb))));
    const t = Math.min((r[i][2] ?? rad) * Math.tan(turn / 2), 0.45 * Math.min(la, lb));
    if (turn < 0.02 || t < 0.05) { out.push([px, pz]); continue; }
    const sx = px - (ax / la) * t, sz = pz - (az / la) * t, ex = px + (bx / lb) * t, ez = pz + (bz / lb) * t;
    for (let k = 0; k <= steps + 1; k++) {
      const u = k / (steps + 1), v = 1 - u;
      out.push([v * v * sx + 2 * u * v * px + u * u * ex, v * v * sz + 2 * u * v * pz + u * u * ez]);
    }
  }
  out.push([r[r.length - 1][0], r[r.length - 1][1]]);
  return out;
}
export const RAIL_PATHS: Route[] = RAIL_ROUTES.map((r) => smoothRoute(r));
export const MARKET_PATH: Route = smoothRoute(MARKET_RAIL);
/** (x,z) noktasının tüm ray hatlarına en kısa uzaklığı. */
export function railDist(x: number, z: number) {
  let d = 99;
  for (const r of [...RAIL_PATHS, MARKET_PATH]) for (let i = 0; i < r.length - 1; i++) d = Math.min(d, segDist(x, z, r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]));
  return d;
}
/** Rayın bir yolu kestiği yerler (yol gövdesi içindeki ardışık parça): orta nokta, ray yönü, yol içi uzunluk. */
export function roadCrossings(route: Route): { x: number; z: number; ang: number; len: number }[] {
  const out: { x: number; z: number; ang: number; len: number }[] = [];
  const open = new Map<number, { s: number; e: number }>();
  let s = 0;
  const at = (d: number) => { let acc = 0; for (let i = 0; i < route.length - 1; i++) { const l = Math.hypot(route[i + 1][0] - route[i][0], route[i + 1][1] - route[i][1]); if (d <= acc + l || i === route.length - 2) { const u = Math.max(0, Math.min(1, (d - acc) / l)); return { x: route[i][0] + (route[i + 1][0] - route[i][0]) * u, z: route[i][1] + (route[i + 1][1] - route[i][1]) * u, ang: Math.atan2(route[i + 1][0] - route[i][0], route[i + 1][1] - route[i][1]) }; } acc += l; } return { x: 0, z: 0, ang: 0 }; };
  let total = 0;
  for (let i = 0; i < route.length - 1; i++) total += Math.hypot(route[i + 1][0] - route[i][0], route[i + 1][1] - route[i][1]);
  const flush = (k: number, end: number) => { const o = open.get(k)!; open.delete(k); const m = at((o.s + end) / 2); out.push({ ...m, len: end - o.s }); };
  for (s = 0; s <= total; s += 0.1) {
    const p = at(s);
    ROADS.forEach((r, k) => {
      const inside = segDist(p.x, p.z, r[1], r[2], r[3], r[4]) <= r[5] / 2 + 0.05;
      if (inside && !open.has(k)) open.set(k, { s, e: s });
      else if (!inside && open.has(k)) flush(k, s);
    });
  }
  for (const k of [...open.keys()]) flush(k, total);
  return out;
}
export const SORTER_SLOT = { x: -5.2, z: 32.1 };
export const MACHINE_SLOTS = [
  { x: -7.0, z: 26.0 },
  { x: -7.0, z: 27.6 },
  { x: -7.0, z: 32.6 },
  { x: -7.0, z: 34.2 },
  { x: -8.8, z: 25.5 },
];
/** Hamalların yürüdüğü yol: iskele → balıkhane → pazar. */
export const PORTER_ROUTE: Route = [[0.8, 57], [0.8, 31.2], [-8, 31.2], [0.8, 31.2], [11.5, 31.2], [0.8, 31.2]];
