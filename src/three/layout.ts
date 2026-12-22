// Adanın planı: kıyı çizgisi, göl, koy, iskeleler, bina yuvaları, yollar, ray güzergâhları.
// Saf veri ve geometri; hem sahne kurulumu hem oyuncu/NPC hareketi bunu kullanır.
import { unzlibSync } from 'three/examples/jsm/libs/fflate.module.js';
import { hash, noise } from './gurultu';
export { hash, noise };
import { ADALAR, ADA_DOCKS, ADA_PIERS, adaH } from './adalar';
import { ARAZI_VERI } from './araziVeri';
import { kemerEngel } from './kemerSekil';
import type { BuildingId } from '../data/balance';

export const WATER_Y = -0.6;
export function waveH(x: number, z: number, t: number, storm = 0): number {
  const a = 1 + storm * 2.2;
  return (Math.sin(x * 0.21 + t * 1.1) * 0.09 + Math.sin(z * 0.17 + t * 0.8) * 0.09 + Math.sin((x + z) * 0.43 + t * 1.7) * 0.035) * a;
}
/** Su yüzeyi: göl içinde göl seviyesi (dalgası küçük), dışında deniz. Olta, şamandıra ve sıçramalar bunu kullanır. */
export const waterH = (x: number, z: number, t: number, storm = 0) => inLake(x, z) ? LAKE_Y + waveH(x, z, t, storm) * 0.3 : WATER_Y + waveH(x, z, t, storm);
export const HMAP = 190; // yükseklik haritası ±HMAP'i kapsar (kuzeye büyüyen dağ dahil)
export const LAKE = { x: 50, z: 22, r: 9 };
/** Göl su yüzeyi: köy çekirdeğinin (7 m) hemen altında; güney ucundaki çentikten şelaleyle yarığa dökülür. */
export const LAKE_Y = 6;
export const inLake = (x: number, z: number) => Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 1.5;
export const waterLevel = (x: number, z: number) => (inLake(x, z) ? LAKE_Y : WATER_Y);
/** Şelale: gölün güney kenarındaki çentikten (x, z) yarığa döküldüğü yer; ang: yarık yönü (atan2(dx, dz)). */
export const FALL = { x: LAKE.x + 0.4, z: LAKE.z + LAKE.r + 1.2, ang: Math.atan2(4, 14) };
/** Yarık: şelalenin dibinden Kayalık Koy'un iç ucuna; tabanı deniz altında, deniz suyuyla dolar. */
const RAV = { ax: FALL.x + Math.sin(FALL.ang) * 2.4, az: FALL.z + Math.cos(FALL.ang) * 2.4, bx: 54.5, bz: 48, w: 2.3 };
export const ravineD = (x: number, z: number) => segDist(x, z, RAV.ax, RAV.az, RAV.bx, RAV.bz) - RAV.w;
/** Kayalık Koy: karaya doğru uzanan dar koy. (x,z) iç uç merkezi; kapsül ekseni +x yönünde `len` uzar (denize açılır). */
export const COVE = { x: 54, z: 50.7, r: 6.5, len: 46 };
/** Kayalık Koy (kuzey): dağın arkasında kuzeye açılan derin koy. (ax,az) iç uç, (bx,bz) ağız; yarıçap ağza doğru r0 -> r1 genişler. */
export const NCOVE = { ax: 6.5, az: -110, bx: 6.5, bz: -152, r0: 12, r1: 22 }; // iç kıyı z=-98: üst kulübe terasından (z=-67) 31 m, aradaki 4 kat terasa yetir
/** İskele/sahanlık/ray başının bağlandığı taban z (iç kıyının 7 m denizi). */
const NCZ = NCOVE.az + NCOVE.r0 - 7;
/** Koya inen zikzak yolun sahanlıkları [h, kıyıdan uzaklık, açı]: her katın ortasında, sırayla sağ/sol (yol katlarda düzleşir, aradaki duvarı merdivenle iner). Son merdiven rıhtıma batıdan varır: kasa ve ray doğudadır, düzlükleri basamakların altını oymasın. */
export const KOY_LAND = ([[14, 28.3, 0], [10.5, 21.3, -0.35], [7, 14.3, 0.35], [3.5, 7.3, -0.35]] as [number, number, number][]).map(([h, dn, a]) => ({ h, x: NCOVE.ax + (NCOVE.r0 + dn) * Math.sin(a), z: NCOVE.az + (NCOVE.r0 + dn) * Math.cos(a) }));
/** Kuzey koyun kıyısına işaretli uzaklık (<0 su içi). */
export const ncoveD = (x: number, z: number) => { const dx = NCOVE.bx - NCOVE.ax, dz = NCOVE.bz - NCOVE.az, t = Math.max(0, Math.min(1, ((x - NCOVE.ax) * dx + (z - NCOVE.az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - NCOVE.ax - dx * t, z - NCOVE.az - dz * t) - (NCOVE.r0 + (NCOVE.r1 - NCOVE.r0) * t); };
/** Koy kıyısına işaretli uzaklık (<0 su içi): kapsül ekseni boyunca. */
export const coveD = (x: number, z: number) => { const t = Math.max(0, Math.min(1, (x - COVE.x) / COVE.len)); return Math.hypot(x - COVE.x - t * COVE.len, z - COVE.z) - COVE.r; };

const sstep = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Kıyının merkezden uzaklığı (açıya göre). */
/** Adanın kuzeye (köyün arkasına) büyümesi: güney liman kıyısı değişmez. Deniz bölgeleri bu kadar dışarı kayar (seaDist). */
export const islandGrow = (theta: number) => { const d = Math.atan2(Math.sin(theta + Math.PI / 2), Math.cos(theta + Math.PI / 2)); return 50 * Math.exp(-((d / 0.9) ** 2)) + 12 * Math.exp(-((d / 1.7) ** 2)); };
/** Teknenin bölge uzaklığı: merkezden uzaklık eksi adanın o yöndeki büyümesi (güneyde eskisiyle aynı). */
export const seaDist = (x: number, z: number) => Math.hypot(x, z) - islandGrow(Math.atan2(z, x));
/** Kıyı girinti/çıkıntıları [açı (atan2(z,x)), m, açısal genişlik]: tersane (1.92) ve fener (3.11) arası ve fenerin kuzeyi. */
const COAST_FX: [number, number, number][] = [[2.22, 7, 0.07], [2.45, -8, 0.09], [2.68, 6, 0.06], [2.86, -6, 0.07], [-2.9, 7, 0.08], [-2.62, -6, 0.08]];
const islandRHesap = (theta: number) => islandGrow(theta) + 78 + 4 * Math.sin(3 * theta + 1) + 2.5 * Math.sin(5 * theta) + 8 * Math.exp(-(((theta - 1.15) / 0.6) ** 2)) // güney-doğuda liman şeridi için çıkıntı
  + COAST_FX.reduce((a, [t0, amp, w]) => { const d = Math.atan2(Math.sin(theta - t0), Math.cos(theta - t0)); return a + amp * Math.exp(-((d / w) ** 2)); }, 0); // batı kıyısında koylar ve kayalık burunlar
// Kıyı yarıçapı açılışta yüz binlerce kez soruluyor (çimen, zemin rengi): açı tablosundan okunur (sapma < 1 mm).
const IR_N = 8192, IR = new Float64Array(IR_N + 1);
for (let i = 0; i <= IR_N; i++) IR[i] = islandRHesap((i / IR_N) * Math.PI * 2 - Math.PI);
export const islandR = (theta: number) => {
  const q = ((theta + Math.PI) / (Math.PI * 2)) * IR_N, g = q - Math.floor(q / IR_N) * IR_N, i = Math.min(IR_N - 1, Math.floor(g));
  return IR[i] + (IR[i + 1] - IR[i]) * (g - i);
};
/** Ada çevresinde dağıtım (ağaç, çimen, kaya) için yarı genişlik: en geniş kıyı + payı. */
export const ISLAND_SPAN = 150;
/** Köy süslemesinin (süs ağacı, çalı, çimen) dağıtıldığı yarı genişlik: ada büyümeden önceki alan, yoğunluk korunur. */
export const VILLAGE_SPAN = 100;
/** Zemin yüksekliği (teras/rampa/tepe/falez dahil); tek kaynak: tüm yerleştirmeler, oyuncu, NPC, kamera bunu kullanır. Arazi ızgarasıyla (0.6 m) birebir. */
export function groundH(x: number, z: number): number {
  if (!HM) buildTerrain();
  const gx = (x + HMAP) / GSTEP, gz = (z + HMAP) / GSTEP;
  if (gx < 0 || gz < 0 || gx >= GRID - 1 || gz >= GRID - 1) return adaH(x, z) ?? -2.6;
  const i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j, k = j * GRID + i;
  return HM![k] * (1 - u) * (1 - v) + HM![k + 1] * u * (1 - v) + HM![k + GRID] * (1 - u) * v + HM![k + GRID + 1] * u * v;
}
/** Yüzey yüksekliği (nesne/NPC/bina yerleştirmek için): groundH ile aynı. */
export const groundY = groundH;
/** Eğim (|∇h|, 1 = 45°). */
export const slopeAt = (x: number, z: number) => Math.hypot(groundH(x + 0.4, z) - groundH(x - 0.4, z), groundH(x, z + 0.4) - groundH(x, z - 0.4)) / 0.8;
/** Kara: zemin o noktadaki su seviyesinin üstünde (göl yatağı su sayılır). */
export const isLand = (x: number, z: number) => groundH(x, z) > waterLevel(x, z) + 0.5;

export interface Pier { region: number; x: number; z: number; dx: number; dz: number; len: number; halfW: number; name: string }
/** side: kıyı kasasının ve rayın çıktığı yan (+1: (-dz,dx) yönü, -1: tersi). Yol iskele başına diğer yandan gelir. */
export interface PierDef extends Pier { side: 1 | -1 }
export const PIERS: PierDef[] = [
  { region: 0, x: 0, z: Math.round((islandR(Math.PI / 2) - 4) * 2) / 2, dx: 0, dz: 1, len: 27, halfW: 1.5, name: 'İSKELE', side: -1 }, // başı kıyıdan 4 içeride; ray doğudan, yol kuzeyden
  { region: 1, x: LAKE.x, z: LAKE.z - LAKE.r - 1.6, dx: 0, dz: 1, len: 10, halfW: 1.2, name: 'GÖL', side: 1 }, // kuzey kıyıdan göle; yol kuzeyden, ray batıdan
  { region: 2, x: NCOVE.ax, z: NCZ + 4, dx: 0, dz: -1, len: 26, halfW: 1.4, name: 'KAYALIK KOY', side: 1 }, // dağın arkasında, kuzey koyunun dibinden koya; yol güneyden (üst kulübe sokağı)
];
export const CRATE_OFF = 3.4; // kıyı kasasının iskele eksenine yan uzaklığı (yol kenarından ray payı için)
/** Kıyı kasası: iskele başının yanında, yan tarafı `side`, 2.2 geride. */
export const pierCrate = (p: PierDef) => ({ x: p.x - p.dz * CRATE_OFF * p.side - p.dx * 2.2, z: p.z + p.dx * CRATE_OFF * p.side - p.dz * 2.2 });
export const PIER_Y = 0.22;
/** İskele güverte yüksekliği: göl iskelesi göl suyunun üstünde, diğerleri deniz üstünde. */
export const pierY = (p: Pier) => (p.region === 1 ? LAKE_Y + (PIER_Y - WATER_Y) : PIER_Y);
/** (x,z) bir iskele üstündeyse güverte yüksekliği, değilse null. */
export const pierDeckAt = (x: number, z: number, pad = 0) => { const q = pierAt(x, z, pad); return q ? pierY(q.pier) : null; };
/** (x,z) bir iskelenin üstündeyse o iskeleyi ve uç yönündeki mesafeyi döndürür. */
/** Kayalık Koy iskelesinin kolları: her biri ayrı olta noktası (bölge 2). PIERS'ten ayrı: kasa/ray/stok iskele sırasına bağlıdır. */
export const COVE_ARMS: PierDef[] = ([[8, 1], [13, -1], [18, 1]] as [number, 1 | -1][]).map(([t, s]) => ({ region: 2, x: NCOVE.ax + s * 1.4, z: NCZ + 4 - t, dx: s, dz: 0, len: 5.5, halfW: 1.1, name: 'KAYALIK KOY', side: s }));
export const TUM_ISKELE: PierDef[] = [...PIERS, ...COVE_ARMS, ...ADA_PIERS];
export function pierAt(x: number, z: number, pad = 0): { pier: Pier; t: number } | null {
  for (const p of TUM_ISKELE) {
    const rx = x - p.x, rz = z - p.z;
    const t = rx * p.dx + rz * p.dz, s = Math.abs(rx * -p.dz + rz * p.dx);
    if (t > -1.5 && t < p.len - 0.3 + pad && s < p.halfW - 0.1 + pad) return { pier: p, t };
  }
  return null;
}
export const pierEnd = (p: Pier, back = 0) => ({ x: p.x + p.dx * (p.len - back), z: p.z + p.dz * (p.len - back) });

/** (ox,oz)'den (dx,dz) yönünde yürüyüp kıyı çizgisine (islandR) vardığı nokta. */
function coastAlong(ox: number, oz: number, dx: number, dz: number) {
  let lo = 0, hi = 140;
  for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2, x = ox + dx * m, z = oz + dz * m; if (Math.hypot(x, z) < islandR(Math.atan2(z, x))) lo = m; else hi = m; }
  return { x: ox + dx * lo, z: oz + dz * lo };
}
// Balıkhane kompleksi (tezgâhlar, makineler, sıralayıcı) tek parça: BH değişirse hepsi taşınır. Eski kompleks (-16,30).
const BH = { x: 22, z: 52 };
/** Balıkhane çatılı alanı (merkezden yarı ölçüler). */
export const SHED = { hx: 11.2, hz: 6.1 };
const TERSANE = coastAlong(-26, 0, 0, 1); // güney-batı kıyı; kızak (yerel -z) denize bakar
const FENER = coastAlong(0, 3, -1, 0); // batı burnu; iskele/kaya (yerel -z) denize bakar
export const SPOT = {
  balikhane: { x: BH.x, z: BH.z },
  pazar: { x: 27, z: 36 },
  pano: { x: 4.6, z: 22 },
  dolap: { x: 10.6, z: 33.2 }, // gardırop dolabı (meydanda)
  koru: { x: -46, z: 27, r: 9 },
  taslik: { x: 50, z: -38, r: 7.5 },
  boat: { x: PIERS[0].x + 4.4, z: PIERS[0].z + 19.5 }, // teknenin bağlı durduğu yer (ana iskelenin doğu yanı)
  spawn: { x: 0, z: 40 },
};
/** Teknenin yanaşabildiği yerler: boat = teknenin durduğu nokta, land = inince oyuncunun çıktığı güverte noktası, yaw = bağlıyken pruvanın yönü (iskeleye paralel, denize doğru). 0: ana iskele (fırtına dönüşü buraya). */
export const DOCKS = [
  { boat: SPOT.boat, land: { x: PIERS[0].x + 0.6, z: SPOT.boat.z }, yaw: 0 },
  { boat: { x: NCOVE.ax + 4.3, z: NCZ + 4 - 26 }, land: { x: NCOVE.ax + 0.8, z: NCZ + 4 - 24.5 }, yaw: Math.PI }, // Kayalık Koy iskele ucu
  ...ADA_DOCKS, // [2..4]: yeni adalar
];
/** Ana adadaki yanaşma yeri sayısı: otomatik dönüş rotası yalnız bunlara çizilir. */
export const ANA_DOCKS = 2;
/** Denizdeki kaya sütunları [x, z, yarıçap]: terrainDetail çizer, tekne çarpar. İlk altısı ada çevresinde, sonrakiler doğu kıyısı, son üçü Kayalık Koy ağzı (iri). */
export const SEA_STACKS: [number, number, number][] = [
  ...[-2.5, -2.1, -1.75, -1.3, -0.95, -0.6].map((th, i): [number, number, number] => { const rr = islandR(th) + 5 + hash(i, 77) * 4; return [Math.cos(th) * rr, Math.sin(th) * rr, 2.6]; }),
  [76, 43, 2.6], [80, 58, 2.6], [74, 61, 2.6], [-4, -160, 3.6], [24, -156, 4], [-17, -162, 3.4],
];
/** Deniz sütunu gerçekten denizde mi (karaya denk gelen çizilmez, çarpmaz). */
export const sutunVar = (x: number, z: number) => groundH(x, z) <= -1.2 && !PIERS.some((p) => Math.hypot(x - p.x, z - p.z) < 10);
/** Kemer ayakları ve kaya sütunlarına giriş derinliği (m; 0 = açık su). */
export function kayaEngel(x: number, z: number): number {
  let e = kemerEngel(x, z);
  for (const [sx, sz, r] of SEA_STACKS) { const d = r + 0.5 - Math.hypot(x - sx, z - sz); if (d > e && sutunVar(sx, sz)) e = d; }
  return e;
}
export const seaRockAt = (x: number, z: number): boolean => kayaEngel(x, z) > 0;
/** (x,z)'ye r içindeki yanaşma yeri (yoksa -1). */
export const dockAt = (x: number, z: number, r: number) => DOCKS.findIndex((d) => Math.hypot(x - d.boat.x, z - d.boat.z) <= r);
/** Kaptan bu uzaklıktan [F] ile yanaşır (m): dar koyda ve fiyortta tekneyi tam yerine sürmek gerekmez, tekne yerine kendisi bağlanır. */
export const YANASMA_R = 16;
/** Meydan: ağaç/çalı konmayan, yol kesişim alanı (pano, dolap, pazar, balıkhane). */
export const MEYDAN = { x0: -16, x1: 36, z0: 20, z1: 60 };
/** 10 tezgâh: iki sıra, beşer tane. Oyuncu tezgâhın güneyinde (z+) durur. */
export const BENCHES = Array.from({ length: 10 }, (_, i) => ({ x: BH.x - 7.2 + (i % 5) * 3.6, z: BH.z + (i < 5 ? 2.6 : -2.6) }));
/** i. soyma yeri: önce balıkhanedeki tezgâhlar, sonra adalardaki (ADALAR sırası). dy: tezgâh zemininin balıkhaneye göre yüksekliği. */
export const soymaYeri = (i: number): { x: number; z: number; dy: number } => {
  const a = ADALAR[i - BENCHES.length]; if (!a) return { ...BENCHES[i], dy: 0 };
  const x = a.x + a.soyma[0], z = a.z + a.soyma[1]; return { x, z, dy: groundH(x, z) - groundH(BENCHES[0].x, BENCHES[0].z) };
};

export const SLOTS: Record<Exclude<BuildingId, 'kulube'>, { x: number; z: number; ry: number; r: number }> = {
  balikhane: { x: BH.x, z: BH.z, ry: 0, r: 0 },
  pazar: { x: 27, z: 36, ry: -Math.PI / 2, r: 6.6 }, // önü batıya (yola), arkası doğuya (ray)
  // yarıçaplar: en büyük seviye çevrel dairesi (süsler dahil; bina ajanının ölçüsü)
  muze: { x: -52, z: -7, ry: 0.14, r: 6 }, // ry: cephe sokağa hafif açıyla (ızgara hissi kırılır)
  bicakci: { x: -36, z: -9.4, ry: -0.08, r: 7.6 },
  oltaAtolyesi: { x: -19, z: -7.6, ry: 0.1, r: 7.5 },
  lonca: { x: 0, z: -11, ry: 0, r: 10 },
  rayAtolyesi: { x: 22, z: -9.2, ry: -0.12, r: 7.4 },
  oduncuKampi: { x: -29, z: 12, ry: 0.5, r: 7.5 },
  tasOcagi: { x: 40, z: -12, ry: -0.6, r: 7.6 },
  tersane: { x: TERSANE.x, z: TERSANE.z + 1, ry: Math.PI, r: 11.6 }, // yerel -z (kızak) güneye, denize
  denizFeneri: { x: FENER.x - 1, z: FENER.z, ry: Math.PI / 2, r: 8.9 }, // yerel -z batıya, denize
};
/** Kapı/gövde (kara) yarıçapı: dairesi denize ya da ince tezgâha taşan yapılar için yol-kapı ve ray payı bununla ölçülür. */
export const DOOR_R: Record<string, number> = { tersane: 5.2, denizFeneri: 3.5, pazar: 1.9 };
const rd = (k: keyof typeof SLOTS) => DOOR_R[k] ?? SLOTS[k].r;
/** Denize bakan binaların önü: ağaç/kaya/çimen konmaz. Dikdörtgen: merkez, deniz yönü, uzunluk, yarı genişlik. */
export const SEA_FRONTS = (['tersane', 'denizFeneri'] as const).map((k) => {
  const s = SLOTS[k];
  return { x: s.x, z: s.z, dx: -Math.sin(s.ry), dz: -Math.cos(s.ry), len: 16, hw: 8 };
});
export function inSeaFront(x: number, z: number, pad = 0) {
  return SEA_FRONTS.some((f) => { const rx = x - f.x, rz = z - f.z, t = rx * f.dx + rz * f.dz, u = Math.abs(rx * -f.dz + rz * f.dx); return t > -5 - pad && t < f.len + pad && u < f.hw + pad; });
}
/** Kulübe en büyük taban alanı 7x6 (yarı ölçüler); yuvalar arası pay >= 1.5. */
export const HUT = { hx: 4.2, hz: 5.4 };
export const HUT_ROW1_X = [-39.5, -25, -13.5, 0, 12.5, 26.5, 38.5], HUT_ROW2_X = [-13, 0, 13];
const HZ2 = -60, SOK2 = -51; // 2. kulübe sırası ve sokağı (1. sıra S1Z kıvrımını izler)
/** Kırık çizgi (x -> z): sokaklar ızgara gibi dümdüz değil, hafifçe kıvrılır. */
const bendZ = (pts: [number, number][]) => (x: number) => { let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++; const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; return az + (bz - az) * Math.max(0, Math.min(1, (x - ax) / (bx - ax))); };
/** Ana doğu-batı caddesi ve 1. kulübe sokağının kıvrımı. */
const DBZ = bendZ([[-60, 6], [-30, 0.5], [0, 2], [30, 4.5], [66, 7]]), S1Z = bendZ([[-44, -24.5], [-13, -28], [13, -26], [54, -29.5]]);
const HUT_JIT = [1.3, -1.1, 0.6, 0, -1.4, 0.9, -0.7]; // kulübeler sokaktan aynı uzaklıkta dizilmesin
export const KULUBE_SLOTS = HUT_ROW1_X.map((x, i) => ({ x, z: S1Z(x) - 9 + HUT_JIT[i] })).concat(HUT_ROW2_X.map((x) => ({ x, z: HZ2 })));

/** Yollar: [kimlik, x0, z0, x1, z1, genişlik]. Tek kaynak: pathMask, ağaç dışlama, minimap ve test (tools/yerlesim-testi.ts) bundan türer.
 *  Kural: yollar köy bölgesindedir; raylar yalnız güney-doğu liman şeridindedir ve hiçbir yola değmez. */
export type Road = [string, number, number, number, number, number];
const HZ = PIERS[0].z, LZ = PIERS[1].z, CX = 64; // CX: doğu-batı yolunun doğu ucu (eski koy yolu hizası) // ana/göl iskele başı z; koy yolu x (koyun doğu yakası iskelesine iner)
export const ROADS: Road[] = [
  ['ana-cadde', 0, HZ, 0, DBZ(0), 3.2],
  ['lonca-yol', 0, DBZ(0), 0, SLOTS.lonca.z + 2.4, 2.2],
  ['kuzey-yol', 12.3, DBZ(12.3), 12.3, S1Z(12.3), 2.6],
  ...([[-58, -30], [-30, 0], [0, 30], [30, CX]] as [number, number][]).map(([a, b], i): Road => ['dogu-bati' + (i ? '-' + i : ''), a, DBZ(a), b, DBZ(b), 3.2]),
  ['fener', -58, DBZ(-58), SLOTS.denizFeneri.x + rd('denizFeneri') + 0.4, 2, 2.6],
  ['pazar-yol', 0, 36, SLOTS.pazar.x - 1.9, 36, 2.6],
  ['balik-yol', 0, BH.z, BH.x - SHED.hx + 0.2, BH.z, 2.6],
  ['meydan-koru', 0, 24.5, -36.5, 26.5, 2.6],
  ...([[-42, -13], [-13, 13], [13, 52]] as [number, number][]).map(([a, b], i): Road => ['kulube-sokak' + (i ? '-' + i : ''), a, S1Z(a), b, S1Z(b), 2.6]),
  ['gol-yol', LAKE.x, DBZ(LAKE.x), LAKE.x, LZ, 1.8],
  ['koy-yol', NCOVE.ax, SOK2, KOY_LAND[0].x, KOY_LAND[0].z, 2.6], // üst kulübe sokağından koyun en üst katına; sonra katlar boyunca zikzakla iner (ahşap merdiven)
  ...KOY_LAND.map((p, i): Road => { const q = KOY_LAND[i + 1] ?? { x: NCOVE.ax, z: PIERS[2].z }; return ['koy-yol' + (i + 2), p.x, p.z, q.x, q.z, 2.2]; }),
  ['kulube2-yol', 6.5, S1Z(6.5), 6.5, SOK2, 2.6],
  ['kulube2-sokak', -13, SOK2, 13, SOK2, 2.6],
  ['tas-ocagi', 40, DBZ(40), 40, SLOTS.tasOcagi.z + 2.4, 2.2],
  ['taslik-yol', 50, S1Z(50), 50, SPOT.taslik.z + SPOT.taslik.r, 2.6],
  ['tersane-yol', 0, SLOTS.tersane.z - 3.4, SLOTS.tersane.x + 3.6, SLOTS.tersane.z - 3.4, 2.6], // kapı (kuzey, doğu uç) tarafına
  ...KULUBE_SLOTS.slice(0, 7).map((k): Road => ['kulube-' + k.x, k.x, S1Z(k.x), k.x, k.z + 2.4, 1.8]),
  ...HUT_ROW2_X.map((x): Road => ['kulube2-' + x, x, SOK2, x, HZ2 + 2.4, 1.8]),
  ['muze-yol', -52, DBZ(-52), -52, SLOTS.muze.z + 3.6, 2],
  ['bicakci-yol', -40, DBZ(-40), -36, SLOTS.bicakci.z + 2.4, 2],
  ['olta-yol', -23, DBZ(-23), -19, SLOTS.oltaAtolyesi.z + 2.4, 2],
  ['ray-yol', 18, DBZ(18), 22, SLOTS.rayAtolyesi.z + 2.4, 2],
  ['oduncu-yol', -29, DBZ(-29), -29, SLOTS.oduncuKampi.z - 1.6, 2],
];
/** Yol gibi düz zeminler (balıkhane zemini, pazar zemini). rect: merkez + yarı ölçüler; circle: yarıçap hx. */
export type Zone = { id: string; kind: 'rect' | 'circle'; x: number; z: number; hx: number; hz: number };
export const PLAZAS: Zone[] = [
  { id: 'balikhane-zemin', kind: 'rect', x: BH.x, z: BH.z, hx: SHED.hx - 0.3, hz: SHED.hz - 0.5 },
  { id: 'pazar-zemin', kind: 'rect', x: SLOTS.pazar.x, z: SLOTS.pazar.z, hx: 1.7, hz: 6.9 },
];
/** Sokak lambaları: [x, z] kaba yer; lampSpot en yakın yolun kenarına oturtur. */
const LAMP_AT: [number, number][] = [[1.9, 42], [1.8, 33.8], [-1.9, 21.5], [1.8, 12], [-1.8, 4.6], [8, 3.8], [-10, 3.8], [-20, 3.8], [1.7, -3.5], [-1.7, -3.5], [14.2, -8], [6.5, 34], [-8, 37.5], [-1.9, 52], [-1.9, 62], [-1.9, 72]];
export const LAMP_GAP = 0.6; // direk merkezi ile yol kenarı arası: taş tabanı yola girmez, feneri yolu aydınlatır
export interface Lamp { x: number; z: number; ang: number; road: string }
export const LAMPS: Lamp[] = LAMP_AT.map(([x, z]) => {
  let best = 1e9, out: Lamp = { x, z, ang: 0, road: '' };
  for (const [id, ax, az, bx, bz, w] of ROADS) {
    const vx = bx - ax, vz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
    const px = ax + vx * u, pz = az + vz * u, d = Math.hypot(x - px, z - pz) || 1e-3;
    if (d - w / 2 >= best) continue;
    best = d - w / 2;
    const ux = (x - px) / d, uz = (z - pz) / d;
    out = { x: px + ux * (w / 2 + LAMP_GAP), z: pz + uz * (w / 2 + LAMP_GAP), ang: Math.atan2(uz, -ux), road: id };
  }
  return out;
});
export const PATHS: [number, number, number, number][] = ROADS.map((r) => [r[1], r[2], r[3], r[4]]);
function segDist(x: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
/** 1 = yolun üstü, 0 = çimen. Kenar keskin: yarım genişlikten ~0.4 içinde söner. */
export function pathMask(x: number, z: number) {
  let e = 99;
  for (const r of ROADS) {
    const pad = r[5] / 2 + 0.6; // maske 0.52 m ötede zaten 0: uzaktaki yollar elenir
    if (x < Math.min(r[1], r[3]) - pad || x > Math.max(r[1], r[3]) + pad || z < Math.min(r[2], r[4]) - pad || z > Math.max(r[2], r[4]) + pad) continue;
    e = Math.min(e, segDist(x, z, r[1], r[2], r[3], r[4]) - r[5] / 2);
  }
  for (const q of PLAZAS) e = Math.min(e, q.kind === 'rect' ? Math.max(Math.abs(x - q.x) - q.hx, Math.abs(z - q.z) - q.hz) : Math.hypot(x - q.x, z - q.z) - q.hx);
  if (e > 0.6) return 0;
  return 1 - sstep(e + (noise(x * 1.3, z * 1.3) - 0.5) * 0.24, 0, 0.4);
}

export type Route = [number, number][];
/** Kontrol noktası [x, z, yarıçap?]: köşe yuvarlama yarıçapı noktaya göre ezilebilir. */
export type RailPt = [number, number, number?];
/** Kıyıdan sıralayıcıya ray koridorları (güney-doğu liman şeridi): eksen hizalı düzlükler, hiçbir yola değmez.
 *  R0/R3/R4 ana iskele kasasından kuzeye, sonra doğuya şeritten sıralayıcının güneyine; R1 göl kasasından batıya,
 *  sonra güneye (x=RX); R2 koy kuzey yakası kasasından batıya RX'e; ikisi sıralayıcının doğusunda biter. */
const SORTER = { x: BH.x + SHED.hx + 0.9, z: BH.z + 2.1 }; // balıkhanenin doğu ucunda
const RX = 37.5, STRIP = 64;
const c0 = pierCrate(PIERS[0]), c1 = pierCrate(PIERS[1]);
/** Kayalık Koy hattı [x, z, ray yüksekliği]: koy kasasından doğu yarın dibinde suyun üstünde tırmanır, yarın üstünden
 *  iki zirve arasındaki geçide (~17 m), köyün doğusundan (yollara değmeden, x=68) iner, yarığı köprüyle geçip koridora bağlanır. */
const KOY_RAIL: [number, number, number][] = [
  [NCOVE.ax + 4.5, NCZ + 6.2, 0.15], [19.5, -104, 0.6], [25.5, -113, 3.5], [27, -119, 3.5], [36, -117, 4], [56, -100, 7], // rıhtım, rampa, 1. kat; 2. kat duvarında tünel ağzı (tünel doğu yamaçta çıkar)
  [66, -68, 8.5], [68, -40, 9.5], [68, -5, 7.2], [68, 34, 6.5], [61, 41, 3.5], [RX, 41, 0.15], // 0.15 = LOW_H (burada henüz tanımsız): göl hattına aynı yükseklikte bağlanır
];
/** Hatların elle verilmiş yükseklik noktaları (hat sırası -> [x, z, h]); verilmeyen hatlar sahanlıktan iner. */
const RAIL_ANCHORS: Record<number, [number, number, number][]> = { 2: KOY_RAIL };
export const RAIL_ROUTES: RailPt[][] = [
  [[c0.x, c0.z], [c0.x, STRIP], [SORTER.x, STRIP], [SORTER.x, SORTER.z + 1.5]],
  [[c1.x, c1.z + 1.1], [RX, c1.z + 1.1], [RX, SORTER.z], [SORTER.x + 1.4, SORTER.z]],
  [...KOY_RAIL.map(([x, z]): RailPt => [x, z]), [RX, SORTER.z], [SORTER.x + 1.4, SORTER.z]], // Kayalık Koy: yar dibinde estakat, iki zirve arası geçit, köyün doğusundan yarık köprüsüne
  [[c0.x, c0.z], [c0.x, STRIP], [SORTER.x, STRIP], [SORTER.x, SORTER.z + 1.5]], // tekne hatları (3, 4) R0 ile aynı koridor
  [[c0.x, c0.z], [c0.x, STRIP], [SORTER.x, STRIP], [SORTER.x, SORTER.z + 1.5]],
];
/** Sıralayıcıdan Pazar'ın arka yüzüne çıkmaz kol (yolsuz koridor). */
export const MARKET_RAIL: RailPt[] = [[SORTER.x, SORTER.z - 1.1], [SORTER.x, SPOT.pazar.z], [SPOT.pazar.x + 3, SPOT.pazar.z]]; // son nokta satıcı yerinin (pazar.x+1.2) hemen arkasında
/** Pazar rayının sonundaki teslim kasası (rayın kuzeyinde). */
export const MARKET_CRATE = { x: SPOT.pazar.x + 2.6, z: SPOT.pazar.z - 2.3 };
/** Satıcının durduğu yer (village.ts satıcıları da buradan). */
export const SELLER_SPOT = { x: SPOT.pazar.x + 0.8, z: SPOT.pazar.z };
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
/** Ray bu kadar derin bir yarmaya girecekse yarma açılmaz, tünel olur (ağız: models.addPortals). Yalnız dağ (z < -60) ve doğu kıyısı (x > 64) hattında; köy içindeki kısa yarmalar yarma kalır. */
export const TUNNEL_D = 3;
const RAIL_GRADE = 0.36; // ray en fazla merdiven kadar dik tırmanır (STAIR_GRADE..rampa 0.4)
let RAILPROF: { r: Route; s: Float32Array; top: number; anc: [number, number][] | null }[] | null = null;
/** Ray profilleri: hat başı (iskele kasası) bir sahanlıktaysa oradan RAIL_GRADE ile liman düzeyine iner. */
function railProf() {
  if (RAILPROF) return RAILPROF;
  RAILPROF = [...RAIL_PATHS, MARKET_PATH].map((r, ri) => {
    const s = new Float32Array(r.length);
    for (let i = 1; i < r.length; i++) s[i] = s[i - 1] + Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]);
    const led = LEDGES.find((p) => pD(p, r[0][0], r[0][1]) <= 1.5);
    const an = RAIL_ANCHORS[ri];
    // elle verilmiş noktalar: rota üstündeki en yakın örneğin yol uzunluğuna (s) bağlanır
    const anc = an ? an.map(([ax, az, ah]): [number, number] => { let bi = 0, bd = 1e9; r.forEach((q, i) => { const d = Math.hypot(q[0] - ax, q[1] - az); if (d < bd) { bd = d; bi = i; } }); return [s[bi], ah]; }) : null;
    return { r, s, top: led ? led.h : LOW_H, anc };
  });
  return RAILPROF;
}
/** En yakın ray noktası: uzaklık ve o noktadaki ray yüksekliği (zeminden bağımsız; yarık üstünde köprü). */
export function railNear(x: number, z: number) {
  let d = 99, h = LOW_H;
  for (const p of railProf()) for (let i = 0; i < p.r.length - 1; i++) {
    const [ax, az] = p.r[i], [bx, bz] = p.r[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), dd = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (dd < d) {
      d = dd; const s = p.s[i] + t * (p.s[i + 1] - p.s[i]);
      if (p.anc) { const a = p.anc; let k = 0; while (k < a.length - 2 && s > a[k + 1][0]) k++; h = s <= a[0][0] ? a[0][1] : s >= a[a.length - 1][0] ? a[a.length - 1][1] : lerpN(a[k][1], a[k + 1][1], (s - a[k][0]) / (a[k + 1][0] - a[k][0])); }
      else h = Math.max(LOW_H, p.top - RAIL_GRADE * Math.max(0, s - 2.5));
    }
  }
  return { d, h };
}
export const railY = (x: number, z: number) => railNear(x, z).h;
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
export const SORTER_SLOT = SORTER;
// makineler: eski kompleks (-16,30) ofsetleriyle
export const MACHINE_SLOTS = [[9, -4], [9, -2.4], [9, 2.6], [9, 4.2], [7.2, -4.5]].map(([x, z]) => ({ x: BH.x + x, z: BH.z + z }));
/** Hamalların yürüdüğü yol: iskele → ana cadde → balıkhane (orta şerit) → pazar → iskele (döngü, ışınlanma yok). */
export const PORTER_ROUTE: Route = [[0.8, HZ - 3], [0.8, BH.z], [BH.x + 6, BH.z], [0.8, BH.z], [0.8, 36.8], [SPOT.pazar.x - 4.5, 36.8], [0.8, 36.8], [0.8, HZ - 3]];

/** Teras / plato: düz üst yüzey (h). `hint` ilk öneri. Farklı yükseklikli platolar üst üste binmez (aynı yükseklikler binebilir). */
export type Plateau = { id: string; shape: 'rect' | 'circle'; x: number; z: number; hx: number; hz: number; h: number; hint: number; note: string };
export const LOW_H = 0.15; // teraslar 3.5 m arayla yükselir (konsept ölçeği); liman/ray/iskele düzeyi (iskele güvertesi 0.22)
export const PLATEAUS: Plateau[] = [
  { id: 'liman', shape: 'rect', x: 18, z: 58, hx: 22, hz: 14, h: LOW_H, hint: 0.5, note: 'liman düzeyi: balıkhane+makineler+sıralayıcı, ray şeridi (z~64), ana iskele başı; raylar bu düzeyde kalır' },
  { id: 'pazar', shape: 'rect', x: 26.5, z: 36.5, hx: 7.5, hz: 8.5, h: LOW_H, hint: 0.5, note: 'pazar tezgâhı ve pazar rayının ucu: liman düzeyinde' },
  { id: 'ray-koridoru', shape: 'rect', x: 36, z: 48, hx: 4, hz: 8, h: LOW_H, hint: 0.5, note: 'R1/R2 güney koridoru (x=36.5, z 40..56): düz, liman düzeyi; kuzeyde göl rayı tırmanır' },
  { id: 'meydan', shape: 'rect', x: 2.75, z: 30, hx: 11.5, hz: 12, h: 3.5, hint: 3.5, note: 'meydan: pano, dolap, spawn; doğu kenarı pazar terasına 3.5 m duvarla iner' },
  { id: 'meydan-bati', shape: 'rect', x: -12.375, z: 30, hx: 3.625, hz: 12, h: 3.5, hint: 3.5, note: 'meydanın batı ucu (meydanla aynı kat)' },
  { id: 'cekirdek', shape: 'rect', x: -4, z: -7.5, hx: 56, hz: 14.5, h: 7, hint: 7, note: 'köy çekirdeği: lonca, atölyeler, müze, doğu-batı yolu (z=2)' },
  { id: 'oduncu', shape: 'circle', x: -29, z: 12, hx: 9.5, hz: 9.5, h: 7, hint: 7, note: 'oduncu kampı (çekirdekle aynı yükseklik)' },
  { id: 'kulube-alt', shape: 'rect', x: 0, z: -33.75, hx: 46, hz: 8.75, h: 10.5, hint: 10.5, note: 'alt kulübe terası: 7 kulübe + 1. sokak (z=-27)' },
  { id: 'kulube-ust', shape: 'rect', x: 0, z: -58.5, hx: 18, hz: 8.5, h: 14, hint: 14, note: 'üst kulübe terası: 3 kulübe + 2. sokak (z=-45)' },
  { id: 'taslik', shape: 'circle', x: 50, z: -38, hx: 9, hz: 9, h: 10.5, hint: 10.5, note: 'taşlık (alt teras yüksekliğinde)' },
  { id: 'koru', shape: 'circle', x: -46, z: 27, hx: 11, hz: 11, h: 3.5, hint: 3.5, note: 'koru platosu (meydan düzeyi)' },
  { id: 'tersane', shape: 'circle', x: -26, z: 72, hx: 10, hz: 10, h: LOW_H, hint: 0.5, note: 'deniz seviyesine yakın kıyı platosu' },
  { id: 'fener', shape: 'circle', x: -77, z: 3, hx: 10, hz: 10, h: 7, hint: 7, note: 'batı burnu kayalığı' },
  { id: 'koy-ustu', shape: 'rect', x: 64, z: 17.5, hx: 10, hz: 19.5, h: 7, hint: 7, note: 'koyun kuzey yakası (falez üstü) ve göl çevresi; koy yolu burada' },
];
/** Köy olay yerleri [x, z]: tüccar pazarın meydan yanında, şişe/misafir ana iskele başının kıyı (ray/kasa karşısı) yanında, festival meydan ortasında. */
const _p0 = PIERS[0], _mey = PLATEAUS.find((q) => q.id === 'meydan')!;
export const EVENT_SPOTS = {
  tuccar: [_mey.x + _mey.hx - 5, SLOTS.pazar.z + 3.5], // meydanın doğu ucu (pazar terasının 3.5 m üstünde)
  festival: [_mey.x, _mey.z],
  sise: [_p0.x + _p0.dz * _p0.side * 4.5 - _p0.dx * 1.5, _p0.z - _p0.dx * _p0.side * 4.5 - _p0.dz * 1.5],
  misafir: [_p0.x + _p0.dz * _p0.side * 8 - _p0.dx * 1.5, _p0.z - _p0.dx * _p0.side * 8 - _p0.dz * 1.5],
} as const;
export const eventPos = (id: string): readonly [number, number] => EVENT_SPOTS[id as keyof typeof EVENT_SPOTS] ?? [0, 0];
/** Festival süsleri (dünya koordinatı; meydan ortasına göre): direkler, balon kazıkları, ödünç ışıklar. Yollara/dolaba basmaz (yerlesim testi). */
const _fx = _mey.x, _fz = _mey.z;
export const FESTIVAL = {
  poles: [[-10.5, -2], [0, -2], [10.5, -2], [10.5, 3.2], [0, 3.2], [-10.5, 3.2]].map(([x, z]) => [_fx + x, _fz + z] as [number, number]),
  balloons: [[-8.2, -1], [-6.2, 2.5], [-9.5, 1], [2.2, -1.5], [4.7, 1.5], [2.7, 2.2], [9.2, 0], [-6.2, -1.7], [1, 0.6], [9.7, -2.5]].map(([x, z]) => [_fx + x, _fz + z] as [number, number]),
  lights: [[-5.2, 0], [6.2, 0]].map(([x, z]) => [_fx + x, _fz + z] as [number, number]),
};
/** İskele kıyı sahanlıkları: plato üstünü keser (merdivenle inilen düz alan, iskele güvertesi düzeyinde). */
export const LEDGES: Plateau[] = [
  { id: 'gol-iskele', shape: 'circle', x: LAKE.x, z: 11.6, hx: 3.2, hz: 3.2, h: LAKE_Y + 0.75, hint: LAKE_Y + 0.75, note: 'göl iskelesi başı (göl seviyesinde)' },
  ...KOY_LAND.map((p, i): Plateau => ({ id: 'koy-kat' + (4 - i), shape: 'rect', x: p.x, z: p.z, hx: 2, hz: 2, h: p.h, hint: p.h, note: 'Kayalık Koy terası: zikzak merdivenin sahanlığı' })),
  { id: 'kuzey-koy', shape: 'rect', x: NCOVE.ax, z: NCZ + 5.5, hx: 5.5, hz: 2.2, h: LOW_H, hint: LOW_H, note: 'Kayalık Koy iskele başı: kuzey koyun dibi, dağ geçidinden merdivenle inilir' },
];
/** Plato arası geçiş yolları (merdiven/rampa yeri): id -> [alt, üst]. Rampa yüksekliği yol boyunca arazi tarafından hesaplanır (rampSegs). */
export const RAMPS: Record<string, [string, string]> = {
  'ana-cadde': ['liman', 'meydan'], // z~44-50 arası; ayrıca meydan -> çekirdek z~8-20
  'kuzey-yol': ['cekirdek', 'kulube-alt'],
  'kulube2-yol': ['kulube-alt', 'kulube-ust'],
  'meydan-koru': ['meydan', 'koru'],
  'koy-yol': ['kulube-ust', 'koy-kat4'], 'koy-yol2': ['koy-kat4', 'koy-kat3'], 'koy-yol3': ['koy-kat3', 'koy-kat2'], 'koy-yol4': ['koy-kat2', 'koy-kat1'], 'koy-yol5': ['koy-kat1', 'kuzey-koy'],
  'gol-yol': ['cekirdek', 'gol-iskele'],
  'pazar-yol': ['meydan', 'pazar'],
  'fener': ['cekirdek', 'fener'],
};

// ---------- arazi yüksekliği haritası ----------
export const GRID = 635;
const GSTEP = (HMAP * 2) / (GRID - 1);
let HM: Float32Array | null = null;
const lerpN = (a: number, b: number, t: number) => a + (b - a) * t;
type Shape = Pick<Plateau, 'shape' | 'x' | 'z' | 'hx' | 'hz'>;
const pD = (p: Shape, x: number, z: number) => p.shape === 'rect' ? Math.hypot(Math.max(Math.abs(x - p.x) - p.hx, 0), Math.max(Math.abs(z - p.z) - p.hz, 0)) : Math.max(0, Math.hypot(x - p.x, z - p.z) - p.hx);
/** Falez ağırlığı (0..1): kuzey ve kuzey-batı kıyı; liman, tersane, fener ve kumsallar hariç. */
export function cliffW(x: number, z: number) {
  let t = Math.atan2(z, x); if (t < 0) t += Math.PI * 2;
  return 1 - sstep(Math.abs(t - 4.59) - 1.14, 0, 0.3);
}
export interface Ramp { id: string; ax: number; az: number; bx: number; bz: number; w: number; ha: number; hb: number; grade: number; wood: boolean }
type RoadProf = { r: Road; len: number; h: Float32Array };
const RS = 0.5;
const WALL_W = 0.7;
const STRATA = 4.5;
/** Tepeler [x, z, yükseklik, yarıçap]: batı çayırı ve koru arkası; doğuda (70,-20) ray bu tepeyi tünelle geçer. */
const HILLS: [number, number, number, number][] = [[-66, 46, 7, 13], [-50, 62, 4, 9], [-72, -22, 6, 12], [-30, -30, 3, 8], [72, -21, 10, 8]]; // dağ kaya kademesi yüksekliği (m)
/** Dağ zirveleri [x, z, yükseklik, yarıçap]: köy üst teraslarının (z≈-67) kuzeyi. */
const PEAKS: [number, number, number, number][] = [[-42, -120, 44, 32], [56, -118, 34, 26], [-66, -92, 26, 22], [64, -88, 20, 20]]; // koyun iki yanında: arada kat kat inen koy // teras duvarının yarı genişliği (m)
let PROFS: RoadProf[] = [];
let RAMP_LIST: Ramp[] = [];
/** Rampa/merdiven yerleri (eğimli yol parçaları); arazi kurulduktan sonra dolu. */
export function rampSegs(): Ramp[] { if (!HM) buildTerrain(); return RAMP_LIST; }
export const STAIR_GRADE = 0.12; // bu eğimin üstündeki rampa parçaları merdiven
/** Merdiven koridoru: (x,z) için rampa üzerindeki yürüme yüksekliği ve koridor ağırlığı (0..1; yanak payı dahil). Yoksa null. */
function stairAt(x: number, z: number, pad: number) {
  for (const r of rampSegs()) {
    if (r.grade < STAIR_GRADE) continue;
    const dx = r.bx - r.ax, dz = r.bz - r.az, L = Math.hypot(dx, dz), t = ((x - r.ax) * dx + (z - r.az) * dz) / L, d = Math.abs(((x - r.ax) * dz - (z - r.az) * dx) / L);
    if (t < 0 || t > L || d > r.w / 2 + pad) continue;
    return { h: r.ha + (r.hb - r.ha) * (t / L), e: Math.min(t, L - t), atEnd: L - t < t, d, w: r.w };
  }
  return null;
}
/** Çizilen zemin: merdiven koridorunda arazi basamak altına indirilir (yürüme yüksekliği groundH değişmez). */
export function stairVisH(x: number, z: number, h: number): number {
  const q = stairAt(x, z, 0.7); if (!q) return h;
  const tgt = q.h - (q.atEnd ? 0.02 : 0.12) - 0.3 * sstep(q.e, 0, q.atEnd ? 0.9 : 0.6) * (q.atEnd ? 1 : 0.67), wl = 1 - sstep(q.d, q.w / 2 - 0.05, q.w / 2 + 0.6);
  return tgt < h ? lerpN(h, tgt, wl) : h;
}
/** Çim/çiçek/çakıl için merdiven koridoru (yanak payı + pad). */
export const onStair = (x: number, z: number, pad = 0.6) => !!stairAt(x, z, pad);
function anchorAt(x: number, z: number) {
  for (const p of LEDGES) if (pD(p, x, z) <= 0) return p.h;
  for (const p of PLATEAUS) if (pD(p, x, z) <= 0) return p.h;
  return NaN;
}
function buildRoadProfiles() {
  PROFS = []; RAMP_LIST = [];
  for (const r of ROADS) {
    const [id, ax, az, bx, bz, w] = r, len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / RS) + 1;
    const anc = new Float32Array(n), h = new Float32Array(n);
    const at = (i: number) => { const t = Math.min(1, (i * RS) / len); return [ax + (bx - ax) * t, az + (bz - az) * t]; };
    let i0 = -1, i1 = -1;
    for (let i = 0; i < n; i++) { const [x, z] = at(i); anc[i] = anchorAt(x, z); if (!Number.isNaN(anc[i])) { if (i0 < 0) i0 = i; i1 = i; } }
    if (i0 < 0) continue;
    for (let i = 0; i < n; i++) h[i] = i < i0 ? anc[i0] : i > i1 ? anc[i1] : anc[i];
    for (let i = i0 + 1; i <= i1; i++) {
      if (!Number.isNaN(anc[i])) continue;
      const a = i - 1; let b = i; while (Number.isNaN(anc[b])) b++;
      const ha = anc[a], hb = anc[b];
      i = b;
      if (Math.abs(ha - hb) < 0.01) { for (let k = a; k <= b; k++) h[k] = ha; continue; }
      const gap = (b - a) * RS, L = Math.max(gap, Math.abs(hb - ha) * 2.5), extra = L - gap;
      let ra = 0, rb = 0;
      for (let k = a; k >= 0 && Math.abs(anc[k] - ha) < 0.01; k--) ra += RS;
      for (let k = b; k < n && Math.abs(anc[k] - hb) < 0.01; k++) rb += RS;
      const eb = Math.min(extra / 2, rb), ea = Math.min(extra - eb, ra), eb2 = Math.min(extra - ea, rb);
      const s0 = a * RS - ea, s1 = b * RS + eb2;
      for (let k = 0; k < n; k++) { const s = k * RS; if (s >= s0 - 1e-6 && s <= s1 + 1e-6) h[k] = ha + (hb - ha) * Math.max(0, Math.min(1, (s - s0) / (s1 - s0))); }
      const u0 = s0 / len, u1 = Math.min(1, s1 / len);
      RAMP_LIST.push({ id, ax: ax + (bx - ax) * u0, az: az + (bz - az) * u0, bx: ax + (bx - ax) * u1, bz: az + (bz - az) * u1, w, ha, hb, grade: Math.abs(hb - ha) / (s1 - s0), wood: id.startsWith('koy-yol') });
    }
    PROFS.push({ r, len, h });
  }
}
function rawH(x: number, z: number, rb: number[]): number {
  const r = Math.hypot(x, z), cw = cliffW(x, z);
  let mPk = 0; // dağ kütlesi (ham): eteği kıyıyı denize doğru iter, dağ yamaçla inecek yer bulur
  for (const [px, pz, ph, pr] of PEAKS) mPk = Math.max(mPk, ph * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / (pr * pr)));
  const sd = r - islandR(Math.atan2(z, x)) + (noise(x * 0.5, z * 0.5) - 0.5) * 3 * cw - 0.75 * mPk; // >0 denizde
  if (sd > 14) return -2.6;
  let sw = 0, sh = 0, minD = 99;
  for (const p of PLATEAUS) { const d = pD(p, x, z); if (d < minD) minD = d; const w = 1 / ((d + 0.3) * (d + 0.3)); sw += w; sh += w * p.h; }
  const inl = -sd, wc = 1 / ((Math.max(inl - 2, 0) + 2) ** 2);
  sw += wc; sh += wc * cw * (3.4 + 1.8 * noise(x * 0.1 + 3, z * 0.1)); // kıyı kaynağı: falezde yüksek, kumsalda 0
  const dc = coveD(x, z);
  if (dc < 14) { const wr = (1 - sstep(dc, 6, 14)) / ((Math.max(dc, 0) + 1.5) ** 2); sw += wr; sh += wr * (3.2 + 0.8 * noise(x * 0.2, z * 0.2)); } // koy yakaları yüksek
  let h = sh / sw;
  // dağ: köyün arkasında (kuzey) yükselen kütle; platolardan uzakta, kıyıda yarla denize iner
  let m = 0;
  m = Math.min(mPk, 1.5 + 0.9 * Math.max(0, -sd) + 0.3 * Math.max(0, -sd - 12)); // kıyıya doğru kademe kademe alçalır (dağ yarla birden bitmez)
  if (m > 0.5) {
    // sırtlar (ridged gürültü) + kaya kademeleri (4.5 m'lik katmanlar, düz basamakta ağaç büyür)
    const rg = 1 - Math.abs(2 * noise(x * 0.045 + 5, z * 0.045) - 1), rg2 = 1 - Math.abs(2 * noise(x * 0.11 + 9, z * 0.11 + 3) - 1);
    const mm = m * (0.62 + 0.38 * rg + 0.16 * rg2), f = mm / STRATA, fl = Math.floor(f);
    const hm = lerpN(mm, (fl + sstep(f - fl, 0.45, 1)) * STRATA, 0.8 * sstep(mm, 3, 8));
    h = lerpN(h, Math.max(h, hm), sstep(minD, 4, 22));
  }
  // teras duvarı: farklı yükseklikte iki yakın plato arasında zemin her iki platonun düzlüğünü boşluğun ortasına kadar korur,
  // ortada ~1.4 m'lik dik duvarla iner (konseptteki istinat duvarları). Yollar sonra uygulanır: duvarı merdivenle keser.
  let dA = 99, hA = 0, dB = 99, hB = 0;
  for (const p of PLATEAUS) { const d = pD(p, x, z); if (d < dA) { if (Math.abs(p.h - hA) > 0.01) { dB = dA; hB = hA; } dA = d; hA = p.h; } else if (d < dB && Math.abs(p.h - hA) > 0.01) { dB = d; hB = p.h; } }
  if (dB < 15) h = lerpN(h, lerpN(hA, hB, sstep(dA - dB, -WALL_W, WALL_W)), (1 - sstep(dB, 9, 15)) * sstep(inl, 2, 6));
  h += (noise(x * 0.045, z * 0.045) * 0.65 + noise(x * 0.11 + 7, z * 0.11) * 0.35 - 0.5) * (3.2 + 4 * sstep(-x, 15, 45)) * sstep(minD, 5, 16) * sstep(inl, 6, 18); // açık alanlarda yumuşak tepeler (batıda daha dalgalı)
  // batı ve güney-batı tepeleri (düz çayırı kırar), doğu kıyısında ray tünelli tepe
  for (const [hx, hz, hh, hr] of HILLS) h += hh * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (hr * hr)) * sstep(minD, 3, 9) * sstep(inl, 2, 10);
  h += (noise(x * 0.9 + 2, z * 0.9) - 0.5) * 1.1 * cw * (1 - sstep(inl, 2, 8)); // falez tırtığı
  // yüksek kıyı: tek dik duvar yerine 3.5 m'lik kaya kademeleriyle denize iner (pasta dilimi görüntüsü yerine)
  { const e = Math.max(0, inl) * 0.95 / 3.5, fl = Math.floor(e), env = 0.8 + 3.5 * (fl + sstep(e - fl, 0.72, 1)), cw2 = Math.max(cw, sstep(h, 4, 8)) * (1 - sstep(inl, 26, 34)) * sstep(minD, 2, 8); // yapı platolarına dokunmaz
    if (h > env) h = lerpN(h, env, cw2); }
  h = lerpN(h, -2.6, sstep(sd, 0, 12 - 9 * cw));
  // doğu kıyısında dere ağzı: rayın altından denize iner (ray ahşap köprüyle geçer)
  { const dC = segDist(x, z, 62, 27, 96, 31) - 2.2; if (dC < 2.5) h = lerpN(h, Math.min(h, -1.6), 1 - sstep(dC, 0, 2.5)); }
  h = lerpN(h, -2.4, sstep(1 - dc, 0, 2.2));
  // Kayalık Koy (kuzey): kıyıdan dağa 3.5 m'lik kat kat teraslar (rıhtım 0.6, sonra 3.5/7/10.5/14; her kat ~5.4 m düz, 1.6 m kaya duvar), üstte dağa karışır
  const dn = ncoveD(x, z);
  if (dn < 40) {
    const st = (a: number) => sstep(dn, a, a + 1.6), hT = 0.6 + 2.9 * st(3) + 3.5 * (st(10) + st(17) + st(24)) + (noise(x * 0.3, z * 0.3) - 0.5) * 0.2;
    h = lerpN(h, lerpN(hT, Math.max(h, hT), sstep(dn, 31, 39)), sstep(-z, 67, 72) * sstep(h, -1.5, 0.5));
    h = lerpN(h, -2.4, sstep(1 - dn, 0, 2.2));
  }
  // yol koridoru: yol eğimi izler (rampa), kenarlar yumuşak
  let bw = 0, bh = 0, be = 99;
  for (const p of PROFS) {
    const [, ax, az, bx, bz, w] = p.r, dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const e = Math.hypot(x - ax - dx * t, z - az - dz * t) - w / 2 - 0.15;
    if (e > 0.9) continue;
    const ww = 1 - sstep(e, 0.1, 0.9);
    // koy merdivenleri sahanlıkta üst üste biner: ekseni yakın olan kazanır (üsttekinin ucu alttakinin ilk basamaklarını düz bırakmasın)
    if (ww > bw || (ww === bw && e < be && p.r[0].startsWith('koy-yol'))) { bw = ww; be = e; const f = (t * p.len) / RS, k = Math.min(p.h.length - 2, Math.floor(f)); bh = lerpN(p.h[k], p.h[k + 1], f - k); }
  }
  if (bw > 0) h = lerpN(h, bh, bw);
  if (x > rb[0] && x < rb[1] && z > rb[2] && z < rb[3]) { const rn = railNear(x, z), w = 1 - sstep(rn.d, 1.7, 4.6); if (w > 0 && (h - rn.h < TUNNEL_D || !(z < -60 || x > 64))) h = lerpN(h, h > rn.h || rn.h - h < 0.8 ? rn.h : h, w); } // ray koridoru: tepeyi yarar (TUNNEL_D'den derinde tünel: arazi kesilmez), küçük çukuru doldurur; derin çukurda ray estakata çıkar
  // göl: çevresinde set (su taşmaz), içinde yatak; ray koridorundan sonra (set rayla bozulmasın)
  const dL = Math.hypot(x - LAKE.x, z - LAKE.z) - LAKE.r, bank = 1 - sstep(dL, 1.6, 2.6);
  if (bank > 0) h = lerpN(h, Math.max(h, LAKE_Y + 0.6), bank);
  h = lerpN(h, LAKE_Y - 2.2, sstep(1.6 - dL, 0, 6));
  // şelale çentiği: göl suyu kenara kadar gelir; yarık: dik duvarlı, tabanı deniz altında (rayı köprüyle geçer)
  const dN = segDist(x, z, LAKE.x + 0.2, LAKE.z + LAKE.r - 1, FALL.x, FALL.z) - 1.3;
  if (dN < 1) h = Math.min(h, lerpN(h, LAKE_Y - 0.25, 1 - sstep(dN, 0, 1)));
  const dR = ravineD(x, z);
  if (dR < 2) h = lerpN(h, -1.8, 1 - sstep(dR, 0, 1.4));
  for (const p of LEDGES) h = lerpN(h, p.h, (1 - sstep(pD(p, x, z), 0, 2)) * (1 - bw)); // sahanlık yumuşatması rampa koridorunu bozmaz
  return h;
}
/** Yükseklik haritasının birimi: değer = (yükseklik + OFS) * OLCEK (16 bit, ~2 mm). */
export const ARAZI_OFS = 16, ARAZI_OLCEK = 512;
/** Gömülü yükseklik haritasını açar (tools/arazi-haritasi.ts üretir; eşzamanlı, tarayıcı ve Node). */
export function araziCoz(): Uint16Array {
  const s = atob(ARAZI_VERI), z = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) z[i] = s.charCodeAt(i);
  const b = unzlibSync(z), N = GRID * GRID, u = new Uint16Array(N);
  for (let k = 0, p = 0; k < N; k++) { const d = b[k] | (b[N + k] << 8); p = (p + ((d >>> 1) ^ -(d & 1))) & 65535; u[k] = p; }
  return u;
}
function buildTerrain() {
  buildRoadProfiles();
  const u = araziCoz(), hm = new Float32Array(u.length);
  for (let k = 0; k < u.length; k++) hm[k] = u[k] / ARAZI_OLCEK - ARAZI_OFS;
  HM = hm;
}
/** Araziyi tanımlardan (teras, yol, tepe, falez) hesaplar: ~2 sn, yalnız harita aracı kullanır. */
export function formulArazi(): Float32Array {
  buildRoadProfiles();
  const pts = [...RAIL_PATHS, MARKET_PATH].flat(), pad = 6;
  const rb = [Math.min(...pts.map((p) => p[0])) - pad, Math.max(...pts.map((p) => p[0])) + pad, Math.min(...pts.map((p) => p[1])) - pad, Math.max(...pts.map((p) => p[1])) + pad];
  const hm = new Float32Array(GRID * GRID);
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) hm[j * GRID + i] = rawH(-HMAP + i * GSTEP, -HMAP + j * GSTEP, rb);
  return hm;
}

/** Oduncu / madencinin durduğu yer (i. işçi); ry: baktığı yön. */
export const workSpot = (kind: 'lumber' | 'miner', i: number): { x: number; z: number; ry: number } => kind === 'lumber'
  ? { x: SPOT.koru.x + 3 + i * 1.6, z: SPOT.koru.z - 6.5 + i * 0.8, ry: 2.6 }
  : { x: SPOT.taslik.x - 5.5 + i * 1.4, z: SPOT.taslik.z + 5 - i * 0.6, ry: 0.9 };
// işçinin kendisi ve önündeki kütük/taş: buralara ağaç, kaya, çalı konmaz
const WORK_CLEAR = (['lumber', 'miner'] as const).flatMap((k) => [0, 1, 2, 3].flatMap((i) => {
  const s = workSpot(k, i);
  return [[s.x, s.z], [s.x + Math.sin(s.ry) * 1.35, s.z + Math.cos(s.ry) * 1.35]];
}));
export const nearWork = (x: number, z: number, r: number): boolean => WORK_CLEAR.some(([a, b]) => Math.hypot(a - x, b - z) < r);
/** Noktayı işçilerden en az r uzağa, en yakın boş yere kaydırır. */
export function offWork(x: number, z: number, r: number): [number, number] {
  for (let d = 0; d < 12; d += 0.4) for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2, nx = x + Math.cos(a) * d, nz = z + Math.sin(a) * d;
    if (!nearWork(nx, nz, r)) return [nx, nz];
  }
  return [x, z];
}
