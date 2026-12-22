// Yetenek ağacı: ortadaki balıkhaneden altı dala budaklanan ağ.
// Küçük düğüm: malzemeyle seviye seviye alınır, küçük kalıcı artış verir. Usta düğüm: malzemeyle bir kez açılır, ustalık
// puanıyla takılır, bir davranışı değiştirir. İkisi de göçte silinmez; puanlar her göçte bedelsiz yeniden dağıtılır.
// Malzeme düğümün önemini izler: odun/taş (başlangıç) < demir (orta) < tuğla (usta) < inci (yol ayrımı).
import type { Mats } from './balance';

export type DalId = 'olta' | 'bicak' | 'balta' | 'kazma' | 'isci' | 'deniz';
/** Küçük düğümlerin beslediği toplamlar: değer = Σ (düğüm başına artış × seviye). */
export type Etki =
  | 'vurus' | 'iri' | 'sans' | 'gerilim' | 'kova'
  | 'bicakGuc' | 'altinNokta' | 'soyDeger'
  | 'odun' | 'odunAlan' | 'altinAgac' | 'odunIsci'
  | 'tas' | 'tasAlan' | 'altinKaya' | 'tasIsci' | 'demirIsci'
  | 'isciHiz' | 'balikciHiz' | 'soyucuHiz' | 'hamalHiz' | 'saticiHiz' | 'tuglaHiz'
  | 'tekneHiz' | 'ambar' | 'firtina' | 'adaDeger' | 'agSure';

export interface Dugum {
  id: string; dal: DalId; name: string; icon: string; desc: string;
  /** Bağlı olduğu düğüm; boşsa ortadan çıkar. */
  ust: string | null;
  cost: Mats; pearls?: number;
  /** Küçük düğüm: en yüksek seviye, seviye başına bedel çarpanı, etki ve seviye başına artış. */
  max: number; kat: number; etki?: Etki; adim?: number;
  /** Usta düğüm: takmak için ustalık puanı. */
  puan?: number;
  /** Yol ayrımı: ikisi birden takılamaz. */
  karsit?: string;
}

export const DALLAR: { id: DalId; name: string; renk: string; /** ortadan çıkış yönü (derece, 0 = sağ, 90 = yukarı) */ yon: number }[] = [
  { id: 'olta', name: 'Olta', renk: '#7fd0e8', yon: 90 },
  { id: 'bicak', name: 'Bıçak', renk: '#e8b04a', yon: 30 },
  { id: 'kazma', name: 'Kazma', renk: '#b9b2c9', yon: -30 },
  { id: 'isci', name: 'İşçiler', renk: '#f08a6a', yon: -90 },
  { id: 'balta', name: 'Balta', renk: '#8fc75c', yon: -150 },
  { id: 'deniz', name: 'Deniz', renk: '#6a9bf0', yon: 150 },
];

const yuzde = (n: number) => `%${+(n * 100).toFixed(1)}`;
type K = [id: string, ust: string | null, name: string, icon: string, etki: Etki, adim: number, max: number, cost: Mats, metin: (a: string) => string];
/** Küçük düğümler. metin'e seviye başına artış yazılır. */
const kucuk = (dal: DalId, L: K[]): Dugum[] => L.map(([id, ust, name, icon, etki, adim, max, cost, metin]) => ({ id, dal, ust, name, icon, etki, adim, max, cost, kat: 2.6, desc: metin(adim < 1 ? yuzde(adim) : String(adim)) }));
type U = [id: string, ust: string, name: string, icon: string, puan: number, cost: Mats, desc: string, karsit?: string];
const usta = (dal: DalId, L: U[]): Dugum[] => L.map(([id, ust, name, icon, puan, cost, desc, karsit]) => ({ id, dal, ust, name, icon, puan, cost, desc, karsit, pearls: karsit ? 5 : undefined, max: 1, kat: 1 }));
const c = (coins: number, wood = 0, stone = 0, iron = 0, tugla = 0): Mats => ({ coins, ...(wood && { wood }), ...(stone && { stone }), ...(iron && { iron }), ...(tugla && { tugla }) });

export const AGAC: readonly Dugum[] = [
  // ---- olta ----
  ...kucuk('olta', [
    ['vurus1', null, 'Canlı yem', '🪱', 'vurus', 0.02, 5, c(800, 15), (a) => `Balık seviye başına ${a} daha çabuk vurur.`],
    ['gerilim1', 'vurus1', 'Esnek misina', '🧵', 'gerilim', 0.02, 5, c(6000, 30), (a) => `Çekişte hedef alanı seviye başına ${a} genişler.`],
    ['iri1', 'vurus1', 'Geniş iğne', '🪝', 'iri', 0.04, 5, c(6000, 30), (a) => `İri ve dev balık ihtimali seviye başına ${a} artar.`],
    ['kova1', 'gerilim1', 'Derin kova', '🪣', 'kova', 3, 5, c(9000, 45), (a) => `Kova seviye başına ${a} balık fazla alır.`],
    ['gerilim2', 'nefes', 'Çelik halka', '⚙️', 'gerilim', 0.025, 4, c(9e5, 0, 90, 25), (a) => `Çekişte hedef alanı seviye başına ${a} genişler.`],
    ['sans1', 'sezgi', 'Uğurlu düğüm', '🍀', 'sans', 0.5, 4, c(9e5, 90, 0, 25), (a) => `Olta şansı seviye başına ${a} artar.`],
    ['iri2', 'ciftKanca', 'Trofe avcısı', '🏆', 'iri', 0.06, 5, c(1.2e7, 0, 0, 90, 12), (a) => `İri ve dev balık ihtimali seviye başına ${a} artar.`],
  ]),
  ...usta('olta', [
    ['hizliAtis', 'iri1', 'Hızlı atış', '🎯', 3, c(20000, 60), 'Balık %12 daha çabuk vurur.'],
    ['sezgi', 'hizliAtis', 'Sezgi', '👁️', 4, c(120000, 90, 60), 'Balık vurduğu anda türünü ve boyunu görürsün.'],
    ['nefes', 'gerilim1', 'Nefes', '🌬️', 8, c(400000, 0, 120, 40), 'Balık tam kaçarken bir kez toparlanırsın; her avda bir hak.'],
    ['ciftKanca', 'sezgi', 'Çift kanca', '🎣', 12, c(5e6, 0, 0, 120, 30), 'Her avda %12 ihtimalle aynı türden ikinci bir balık gelir.'],
    ['sabirli', 'ciftKanca', 'Sabırlı', '🐋', 15, c(2e7, 0, 0, 0, 60), 'Yol ayrımı: balık %35 geç vurur, iri ve dev balık ihtimali %80 artar.', 'seri'],
    ['seri', 'ciftKanca', 'Seri', '⚡', 15, c(2e7, 0, 0, 0, 60), 'Yol ayrımı: balık %40 erken vurur, iri ve dev balık ihtimali %40 azalır.', 'sabirli'],
  ]),
  // ---- bıçak ----
  ...kucuk('bicak', [
    ['guc1', null, 'Bileği taşı', '🔪', 'bicakGuc', 0.03, 5, c(800, 0, 12), (a) => `Her vuruş seviye başına ${a} daha çok soyar.`],
    ['guc2', 'guc1', 'Ağır sap', '🔨', 'bicakGuc', 0.04, 5, c(9000, 40), (a) => `Her vuruş seviye başına ${a} daha çok soyar.`],
    ['deger1', 'guc1', 'Temiz fileto', '🍣', 'soyDeger', 0.01, 5, c(12000, 0, 40), (a) => `Soyulmuş balık seviye başına ${a} pahalı satılır.`],
    ['nokta1', 'keskinGoz', 'Parlak ağız', '🌟', 'altinNokta', 0.1, 4, c(9e5, 0, 90, 25), (a) => `Altın nokta seviye başına ${a} daha sık çıkar.`],
    ['guc3', 'zincir', 'Çelik ağız', '⚔️', 'bicakGuc', 0.05, 5, c(1.5e6, 0, 0, 45), (a) => `Her vuruş seviye başına ${a} daha çok soyar.`],
    ['deger2', 'altinEl', 'Usta sunumu', '🍽️', 'soyDeger', 0.015, 5, c(1.2e7, 0, 0, 90, 12), (a) => `Soyulmuş balık seviye başına ${a} pahalı satılır.`],
  ]),
  ...usta('bicak', [
    ['ritim', 'guc2', 'Ritim', '🥁', 3, c(20000, 0, 60), 'Kombo daha geç düşer: vuruşlar arasında %35 daha çok zamanın olur.'],
    ['keskinGoz', 'deger1', 'Keskin göz', '✨', 4, c(120000, 60, 90), 'Altın nokta %50 daha sık çıkar (Kritik tık gerekir).'],
    ['zincir', 'ritim', 'Zincir', '⛓️', 8, c(400000, 0, 120, 40), 'Komboyu kaçırınca sıfırlanmaz, yarıya iner.'],
    ['altinEl', 'keskinGoz', 'Altın el', '🖐️', 12, c(5e6, 0, 0, 120, 30), 'Elle soyduğun balıktan sonraki, %25 soyulmuş başlar.'],
    ['ustaIsi', 'altinEl', 'Usta işi', '👑', 15, c(2e7, 0, 0, 0, 60), 'Yol ayrımı: elle soyduğun her iki balıktan biri kendiliğinden özenli sayılır.', 'tezgahSefi'],
    ['tezgahSefi', 'altinEl', 'Tezgâh şefi', '👨‍🍳', 15, c(2e7, 0, 0, 0, 60), 'Yol ayrımı: soyucuların %35 hızlanır.', 'ustaIsi'],
  ]),
  // ---- balta ----
  ...kucuk('balta', [
    ['odun1', null, 'Keskin balta', '🪓', 'odun', 0.06, 5, c(500, 12), (a) => `Kestiğin ağaç seviye başına ${a} fazla odun verir.`],
    ['odunAlan1', 'odun1', 'Sağlam tutuş', '🧤', 'odunAlan', 0.06, 5, c(4000, 30), (a) => `Ağaçtaki vuruş noktaları seviye başına ${a} büyür.`],
    ['altinAgac1', 'odun1', 'Altın yaprak', '🍂', 'altinAgac', 0.15, 5, c(8000, 45), (a) => `Altın ağaç seviye başına ${a} daha sık çıkar.`],
    ['odunIsci1', 'odunAlan1', 'Oduncu düzeni', '🪵', 'odunIsci', 0.05, 5, c(15000, 70), (a) => `Oduncuların seviye başına ${a} hızlanır.`],
    ['odun2', 'altinAgac1', 'Çift ağızlı balta', '⚒️', 'odun', 0.08, 5, c(60000, 120, 30), (a) => `Kestiğin ağaç seviye başına ${a} fazla odun verir.`],
    ['odun3', 'devrilen', 'Demir balta', '🛠️', 'odun', 0.1, 5, c(2e6, 300, 0, 40), (a) => `Kestiğin ağaç seviye başına ${a} fazla odun verir.`],
  ]),
  ...usta('balta', [
    ['tekVurus', 'odunAlan1', 'Yarma vuruşu', '💥', 4, c(90000, 150), 'Her vuruş %25 ihtimalle iki vuruş sayılır (ağaçta).'],
    ['devrilen', 'odun2', 'Devrilen ağaç', '🌲', 9, c(1.5e6, 350, 0, 50), 'Kestiğin ağaç %30 ihtimalle komşusunu da devirir: odun iki katına çıkar.'],
  ]),
  // ---- kazma ----
  ...kucuk('kazma', [
    ['tas1', null, 'Sivri kazma', '⛏️', 'tas', 0.06, 5, c(500, 0, 10), (a) => `Kırdığın kaya seviye başına ${a} fazla taş verir.`],
    ['tasAlan1', 'tas1', 'Sağlam bilek', '💪', 'tasAlan', 0.06, 5, c(4000, 0, 25), (a) => `Kayadaki vuruş noktaları seviye başına ${a} büyür.`],
    ['altinKaya1', 'tas1', 'Altın damar', '🪙', 'altinKaya', 0.15, 5, c(8000, 0, 40), (a) => `Altın kaya seviye başına ${a} daha sık çıkar.`],
    ['tasIsci1', 'tasAlan1', 'Ocak düzeni', '🪨', 'tasIsci', 0.05, 5, c(15000, 0, 60), (a) => `Taşçıların seviye başına ${a} hızlanır.`],
    ['tas2', 'altinKaya1', 'Balyoz', '🔨', 'tas', 0.08, 5, c(60000, 30, 100), (a) => `Kırdığın kaya seviye başına ${a} fazla taş verir.`],
    ['demirIsci1', 'tasIsci1', 'Demir damarı', '⛓️', 'demirIsci', 0.06, 5, c(400000, 0, 150, 20), (a) => `Demirciler seviye başına ${a} hızlanır.`],
    ['tas3', 'demirDamari', 'Çelik kazma', '🛠️', 'tas', 0.1, 5, c(2e6, 0, 250, 40), (a) => `Kırdığın kaya seviye başına ${a} fazla taş verir.`],
  ]),
  ...usta('kazma', [
    ['catlak', 'tasAlan1', 'Çatlak bul', '💥', 4, c(90000, 0, 130), 'Her vuruş %25 ihtimalle iki vuruş sayılır (kayada).'],
    ['demirDamari', 'tas2', 'Gizli demir', '🧲', 9, c(1.5e6, 0, 300, 50), 'Elle kırdığın her kaya %20 ihtimalle demir de verir.'],
  ]),
  // ---- işçiler ----
  ...kucuk('isci', [
    ['isci1', null, 'Sıcak çorba', '🍲', 'isciHiz', 0.02, 5, c(2000, 15, 10), (a) => `Bütün köylüler seviye başına ${a} hızlanır.`],
    ['balikciHiz1', 'isci1', 'Balıkçı kahvesi', '☕', 'balikciHiz', 0.04, 5, c(9000, 40), (a) => `Balıkçıların seviye başına ${a} hızlanır.`],
    ['soyucuHiz1', 'isci1', 'Yeni önlük', '🥋', 'soyucuHiz', 0.04, 5, c(9000, 0, 35), (a) => `Soyucuların seviye başına ${a} hızlanır.`],
    ['hamalHiz1', 'balikciHiz1', 'Rahat çizme', '🥾', 'hamalHiz', 0.05, 5, c(25000, 70), (a) => `Hamalların seviye başına ${a} hızlanır.`],
    ['saticiHiz1', 'soyucuHiz1', 'Tatlı dil', '🗣️', 'saticiHiz', 0.05, 5, c(25000, 0, 60), (a) => `Satıcıların seviye başına ${a} hızlanır.`],
    ['tuglaHiz1', 'isci1', 'Körüklü fırın', '🧱', 'tuglaHiz', 0.06, 5, c(60000, 80, 80), (a) => `Tuğla işçilerin seviye başına ${a} hızlanır.`],
    ['isci2', 'vardiya', 'Bayram ikramı', '🎁', 'isciHiz', 0.03, 5, c(3e6, 0, 0, 60, 8), (a) => `Bütün köylüler seviye başına ${a} hızlanır.`],
  ]),
  ...usta('isci', [
    ['vardiya', 'tuglaHiz1', 'Gece vardiyası', '🌙', 9, c(1.5e6, 200, 200, 50), 'Köylüler gece %20 daha hızlı çalışır.'],
  ]),
  // ---- deniz ----
  ...kucuk('deniz', [
    ['tekne1', null, 'Yağlı kürek', '🛶', 'tekneHiz', 0.03, 5, c(5000, 30), (a) => `Tekne seviye başına ${a} hızlanır.`],
    ['ambar1', 'tekne1', 'Sıkı istif', '📦', 'ambar', 3, 5, c(30000, 90), (a) => `Ambar seviye başına ${a} balık fazla alır.`],
    ['firtina1', 'tekne1', 'Fırtına feneri', '🏮', 'firtina', 0.08, 5, c(30000, 0, 60), (a) => `Fırtınada av seviye başına ${a} kolaylaşır.`],
    ['tekne2', 'ambar1', 'Yelken bezi', '⛵', 'tekneHiz', 0.04, 5, c(900000, 150, 0, 25), (a) => `Tekne seviye başına ${a} hızlanır.`],
    ['ada1', 'firtina1', 'Ada pazarlığı', '🏝️', 'adaDeger', 0.03, 5, c(5e6, 0, 0, 60, 8), (a) => `Ada balıkları seviye başına ${a} pahalı satılır.`],
    ['ag1', 'genisAg', 'Hızlı örgü', '🕸️', 'agSure', 0.08, 5, c(3e7, 0, 0, 0, 25), (a) => `Ağ seviye başına ${a} daha çabuk kurur.`],
  ]),
  ...usta('deniz', [
    ['genisAg', 'ada1', 'Geniş ağ', '🥅', 9, c(1.5e7, 0, 0, 100, 25), 'Resif\'te attığın ağ %30 daha geniş açılır.'],
  ]),
];
export const AGAC_BY_ID: Record<string, Dugum> = Object.fromEntries(AGAC.map((d) => [d.id, d]));
/** sv: küçük düğüm seviyesi / usta düğüm açık mı (1) · takili: puanla etkin ustalar · bedava: bedelsiz yeniden dağıtma hakkı (göçten sonra). */
export interface AgacDurum { sv: Record<string, number>; takili: Record<string, true>; bedava: boolean }

// ---------- yerleşim: ortadan dışa, her düğüm açıyı yaprak sayısına göre paylaşır ----------
export interface Yer { x: number; y: number }
/** Halka aralığı; harita enine yayılır (ekran yatay). */
const HALKA = 118, ILK = 132, EN = 1.42, BOY = 0.92;
export const AGAC_YER: Record<string, Yer> = {};
{
  const cocuk = (id: string) => AGAC.filter((d) => d.ust === id);
  const yaprak = (id: string): number => { const k = cocuk(id); return k.length ? k.reduce((a, d) => a + yaprak(d.id), 0) : 1; };
  const yerles = (d: Dugum, a0: number, a1: number, derin: number) => {
    const a = ((a0 + a1) / 2) * (Math.PI / 180), r = ILK + derin * HALKA;
    AGAC_YER[d.id] = { x: Math.round(Math.cos(a) * r * EN), y: Math.round(-Math.sin(a) * r * BOY) };
    const k = cocuk(d.id), top = k.reduce((t, q) => t + yaprak(q.id), 0); let s = a1;
    for (const q of k) { const w = ((a1 - a0) * yaprak(q.id)) / top; yerles(q, s - w, s, derin + 1); s -= w; }
  };
  for (const b of DALLAR) for (const kok of AGAC.filter((d) => d.dal === b.id && !d.ust)) yerles(kok, b.yon - 29.5, b.yon + 29.5, 0);
}
/** Haritanın yarı genişliği (dal adları dahil). */
export const AGAC_YARI = { x: Math.max(...Object.values(AGAC_YER).map((p) => Math.abs(p.x))) + 70, y: Math.max(...Object.values(AGAC_YER).map((p) => Math.abs(p.y))) + 70 };
