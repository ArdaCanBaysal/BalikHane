// Bütün denge sayıları ve tablolar burada. Oyunu hızlandırmak/yavaşlatmak için bu dosyaya dokun,
// sonra `npm run denge` ile dönüm noktalarına bak.

export const MAX_LEVEL = 100;
export const SUB_MAX = 20;

export type SizeId = 'normal' | 'iri' | 'dev' | 'altin';
export interface SizeDef { id: SizeId; name: string; chance: number; value: number; work: number; scale: number; slots: number }
// Sıra önemli: kayıt anahtarında boy bu dizinin indisidir.
export const SIZES: SizeDef[] = [
  { id: 'normal', name: 'Normal', chance: 0.8, value: 1, work: 1, scale: 0.72, slots: 1 },
  { id: 'iri', name: 'İri', chance: 0.16, value: 2.5, work: 2, scale: 0.88, slots: 1 },
  { id: 'dev', name: 'Dev', chance: 0.035, value: 8, work: 4, scale: 1.08, slots: 4 },
  { id: 'altin', name: 'Altın', chance: 0.005, value: 40, work: 4, scale: 0.95, slots: 1 },
];

// Seviye zarı: olta seviyesi S ise gelen balık S+sapma. luck=1 iken ikinci sütuna kayar.
export const LEVEL_ROLL = [
  { off: -2, base: 0.10, lucky: 0.06 },
  { off: -1, base: 0.25, lucky: 0.17 },
  { off: 0, base: 0.40, lucky: 0.35 },
  { off: 1, base: 0.20, lucky: 0.30 },
  { off: 2, base: 0.05, lucky: 0.12 },
];

export const PRICE = { base: 2, growth: 1.35 };
export const CLEAN = { mult: 2.0, tidyMult: 2.4, cleanCatch: 1.15 };
export const CLEAN_QUALITY = { maxEmptyClickRate: 0.25, minTargetHits: 3 };
export const CLEAN_TARGET = {
  durationBase: 1.2, durationKnifeStep: 0.014, durationToolStep: 0.018, durationMax: 2.1,
  radiusBase: 12, radiusKnifeStep: 0.18, radiusToolStep: 0.28, radiusMax: 24,
  smallFishScale: 1.25, bigFishScale: 0.7, bossScale: 0.75, hitScale: 1.4,
  bigFishDuration: 0.72, bossDuration: 0.7,
};
// Balık başına tek üretim zarı: sv 1'de %0,325, sv 20'de %1,75 (eski tık başı %5–25'in altında).
// En fazla bir altın nokta üretildiğinden balık başı kritik beklentisi de bu oranı aşmaz.
export const GOLD_SPOT = {
  chanceBase: 0.0025, chanceStep: 0.00075, chanceMax: 0.02,
  durationBase: 0.2, durationStep: 0.025, durationMax: 0.7,
};
export const MARKET_DEMAND = {
  firstIn: 60, duration: 300, cooldown: 60, satRelief: 0.5, quotaBase: 8, quotaStep: 2, rodStep: 4, quotaMax: 20,
  multipliers: { big: 1.4, clean_catch: 1.45, cleaned: 1.35, behavior: 1.35 },
};
export const MASTER_ORDER = { coinMultiplier: 2.5 };
/**
 * Elle odun/taş toplama (4 nokta tıklamalı). Alet seviyesi nokta ömrünü/yarıçapını
 * ve yieldTiers'a göre ödülü artırır; her düğüm dört isabette tamamlanır.
 */
export const GATHER = {
  wood: { need: 4, spotLife: 2.2, spotLifeTool: 0.08, spotR: 24, spotRTool: 1.2 },
  stone: { need: 4, spotLife: 1.9, spotLifeTool: 0.08, spotR: 22, spotRTool: 1.2 },
  spotCount: 4,
  yieldTiers: [
    { level: 3, amount: 4 },
    { level: 6, amount: 8 },
    { level: 9, amount: 16 },
    { level: 12, amount: 32 },
    { level: 15, amount: 64 },
    { level: 18, amount: 128 },
    { level: 21, amount: 256 },
    { level: 24, amount: 512 },
    { level: 27, amount: 1024 },
    { level: 30, amount: 2048 },
    { level: 35, amount: 4096 },
  ],
  goldChance: 0.025,
  goldMultiplier: 4,
};
/** Balık seviyesi − bıçak seviyesi → Normal boy için tık sayısı. */
export const CLICK_TABLE: Record<number, number> = { [-3]: 1, [-2]: 2, [-1]: 3, 0: 4, 1: 6, 2: 9, 3: 14 };

export const FISHING = {
  waitMin: 2, waitMax: 6, biteWindow: 1.4,
  sweet: [0.68, 0.86] as [number, number], // atış barında isabet bölgesi
  weirdChance: 0.02,
};

export type RodId = 'standart' | 'hizli' | 'sansli' | 'usta';
export interface RodDef {
  id: RodId; name: string; icon: string; cost: number; desc: string;
  waitMult: number; reelBonus: number; luckBonus: number;
}
export const RODS: RodDef[] = [
  { id: 'standart', name: 'Dengeli Olta', icon: '🎣', cost: 0, desc: 'Başlangıç oltası. Dengeli atış ve çekiş.', waitMult: 1, reelBonus: 0, luckBonus: 0 },
  { id: 'hizli', name: 'Atik Kamış', icon: '⚡', cost: 120, desc: 'Balık %20 daha çabuk ısırır.', waitMult: 0.8, reelBonus: 0, luckBonus: 0 },
  { id: 'sansli', name: 'Uğurlu Olta', icon: '🍀', cost: 650, desc: '+2 şans seviyesi; iri ve nadir balık şansı artar.', waitMult: 1, reelBonus: 0, luckBonus: 2 },
  { id: 'usta', name: 'Usta Kamışı', icon: '👑', cost: 3000, desc: 'Çekme +2 makara, ısırma %15 hızlı, +1 şans.', waitMult: 0.85, reelBonus: 2, luckBonus: 1 },
];

export type BaitId = 'yemsiz' | 'solucan' | 'karides' | 'parlak';
export interface BaitDef {
  id: BaitId; name: string; icon: string; cost: number; pack: number; desc: string;
  waitMult: number; biteWindowMult: number; sizeBoost: number; luckBonus: number;
  pullMult: number; targetChance: number; targets: string[];
}
export const BAITS: BaitDef[] = [
  { id: 'yemsiz', name: 'Yemsiz', icon: '🪝', cost: 0, pack: 0, desc: 'Sınırsız, dengeli av.', waitMult: 1, biteWindowMult: 1, sizeBoost: 1, luckBonus: 0, pullMult: 1, targetChance: 0, targets: [] },
  { id: 'solucan', name: 'Solucan', icon: '🪱', cost: 5, pack: 10, desc: 'Küçük ve sık türler; kısa vuruş penceresi ve hafif çekiş.', waitMult: 0.75, biteWindowMult: 0.75, sizeBoost: 1.22, luckBonus: 0, pullMult: 0.82, targetChance: 0.38, targets: ['hamsi', 'caca', 'gumus', 'istavrit', 'sardalya', 'incikefali', 'kizilkanat', 'kupes', 'sarpa', 'uskumru', 'kalkan', 'vatoz'] },
  { id: 'karides', name: 'Karides', icon: '🦐', cost: 60, pack: 10, desc: 'Avcı türleri çeker; iri balık şansı artar, vuruş penceresi geniş ve çekiş serttir.', waitMult: 0.85, biteWindowMult: 1.1, sizeBoost: 1.45, luckBonus: 0, pullMult: 1.18, targetChance: 0.42, targets: ['zargana', 'barbun', 'sudak', 'turna', 'levrek', 'sinarit', 'akya', 'yelken', 'camgoz', 'fener'] },
  { id: 'parlak', name: 'Parlak Yem', icon: '✨', cost: 200, pack: 10, desc: 'Gösterişli ve patron türleri çeker; dev/altın şansı yüksek, vuruş uzun ama çekiş çok güçlü.', waitMult: 0.9, biteWindowMult: 1.45, sizeBoost: 2.1, luckBonus: 3, pullMult: 1.42, targetChance: 0.5, targets: ['mezgit', 'alabalik', 'yayin', 'cipura', 'mercan', 'ahtapot', 'orkinos', 'marlin', 'aybaligi', 'devkalamar'] },
];

// fiyat = base × growth^seviye
export const COST = {
  rod: { base: 15, growth: 1.5 }, knife: { base: 20, growth: 1.5 },
  reel: { base: 40, growth: 2.75, max: 30 }, line: { base: 40, growth: 2.75, max: 30 }, luck: { base: 60, growth: 2.75, max: 20 },
  bucket: { base: 25, growth: 1.8, max: 50 },
  crit: { base: 50, growth: 2.75, max: 20 }, auto: { base: 80, growth: 3, max: 10 }, tool: { base: 60, growth: 2.2, max: 40 },
  queue: { base: 200, growth: 2, max: 25 },
  bench: { base: 150, growth: 3 },
  /** Kulübe seviyesi (hepsine ortak, L1→L2 ilk): sikke base×growth^(sv-1); malzeme [taban, büyüme] */
  kulubeLvl: { base: 1_500_000, growth: 3, max: 5, wood: [400, 1.6], stone: [300, 1.6], iron: [120, 1.6], tugla: [80, 1.5] },
  npcHire: { base: 150, growth: 2 },
  classUp: { base: 300, growth: 1.6, max: 50 },
  haggle: { base: 400, growth: 1.7, max: 25 },
  fisherMastery: { base: 60, growth: 1.25 }, cleanerMastery: { base: 80, growth: 1.25 }, machineLevel: { base: 400, growth: 1.5 },
  machineSpeed: { base: 200000, growth: 2, max: 30 },
};

/** 15 sonrası alet seviyeleri: 1–15 fiyatı değişmez; 16+ daha yumuşak büyür ve satış/işçi verimini artırır. */
export const TOOL_AFTER_15 = { baseLvl: 15, growth: 1.9, bonusPerLvl: 0.03 };

export const MASTERY_MAX = 100;
export type MasteryId = 'value' | 'worker' | 'gather' | 'market';
export const MASTERY: readonly { id: MasteryId; name: string; desc: string; base: number; growth: number }[] = [
  { id: 'value', name: 'Değer Ustalığı', desc: 'Balık satış değerini her seviyede +%3 artırır', base: 140_000_000_000, growth: 1.06 },
  { id: 'worker', name: 'İşçi Ustalığı', desc: 'Köylü ve işçi hızını her seviyede +%3 artırır', base: 140_000_000_000, growth: 1.06 },
  { id: 'gather', name: 'Toplama Ustalığı', desc: 'Odun ve taş toplama verimini her seviyede +%3 artırır', base: 140_000_000_000, growth: 1.06 },
  { id: 'market', name: 'Pazar Ustalığı', desc: 'Pazar tam fiyat kapasitesini her seviyede +%5 artırır', base: 140_000_000_000, growth: 1.06 },
];

export type Mats = { coins: number; wood?: number; stone?: number; iron?: number; tugla?: number };

/**
 * Tuğla: satın alınamaz, yalnız üretilir. Oyuncunun fırını (Taş Ocağı ≥ 1; yuva sayısı = Taş Ocağı seviyesi):
 * stone + wood → 1 tuğla, `time` sn. Ocakçı (işçi, brick görevi): aynı tarif, workerRate × workerMult hızında (fırından yavaş).
 */
export const FURNACE = { stone: 3, wood: 2, time: 25, workerMult: 0.25 };
/** İşe alımda tuğla: ilk alım `base`, sonraki her alım × growth (n = o sınıftaki kişi sayısı). */
export const HIRE_TUGLA: Partial<Record<'fisher' | 'cleaner' | 'porter' | 'seller' | 'worker', number>> = { porter: 4, cleaner: 5 };
export const HIRE_TUGLA_GROWTH = 1.5;
/** Sınıf kilidi: işe almak için gereken bina seviyeleri. Balıkçı serbest (ilk NPC). */
export const HIRE_REQ: Partial<Record<'fisher' | 'cleaner' | 'porter' | 'seller' | 'worker', Partial<Record<BuildingId, number>>>> = {
  porter: { kulube: 2 }, cleaner: { balikhane: 1 }, seller: { pazar: 1 },
};

export type BuildingId = 'kulube' | 'balikhane' | 'oltaAtolyesi' | 'bicakci' | 'oduncuKampi' | 'tasOcagi' | 'pazar' | 'lonca' | 'rayAtolyesi' | 'tersane' | 'denizFeneri' | 'muze';
export interface BuildingDef {
  id: BuildingId; name: string; icon: string; max: number; vlvl: number; desc: string;
  coins: [number, number]; wood?: [number, number]; stone?: [number, number, number?]; iron?: [number, number, number?]; tugla?: [number, number, number?]; // [taban, büyüme, hangi seviyeden itibaren]
  effect: (lvl: number) => string;
}
export const BUILDINGS: BuildingDef[] = [
  { id: 'kulube', name: 'Kulübe', icon: '🏠', max: 10, vlvl: 1, desc: 'Köylüler burada kalır. Her kulübe 2 NPC yeri açar; 10 kulübe kurulunca kulübeler 5 seviyeye kadar büyür (seviye başına +1 yer, en çok 6).', coins: [300, 2.4], wood: [10, 1.6], stone: [5, 1.6, 2], tugla: [3, 1.3, 1], effect: (l) => `NPC kapasitesi ${l * 2} (seviye 1)` },
  { id: 'balikhane', name: 'Balıkhane', icon: '🔪', max: 5, vlvl: 1, desc: 'Soyma tezgâhlarının durduğu çatı. Her seviye 2 tezgâh yeri açar.', coins: [1200, 4.2], wood: [20, 2], stone: [10, 2, 1], effect: (l) => `${Math.min(10, 1 + l * 2)} tezgâh yeri` },
  { id: 'oltaAtolyesi', name: 'Olta Atölyesi', icon: '🎣', max: 7, vlvl: 2, desc: 'Olta seviye tavanını yükseltir. 5. seviyeden sonrası göçle açılır.', coins: [1200, 30], wood: [12, 1.8], stone: [8, 1.8], iron: [6, 1.8, 1], effect: (l) => `Olta tavanı ${10 + l * 10}` },
  { id: 'bicakci', name: 'Bıçakçı', icon: '⚒️', max: 7, vlvl: 2, desc: 'Bıçak seviye tavanını yükseltir. 5. seviyeden sonrası göçle açılır.', coins: [1400, 30], wood: [10, 1.8], stone: [10, 1.8], iron: [6, 1.8, 1], effect: (l) => `Bıçak tavanı ${10 + l * 10}` },
  { id: 'oduncuKampi', name: 'Oduncu Kampı', icon: '🪓', max: 5, vlvl: 2, desc: 'İşçi sınıfını açar; işçiler burada odun keser.', coins: [500, 4.5], wood: [10, 1.65], effect: (l) => `${l * 2} oduncu yeri` },
  { id: 'tasOcagi', name: 'Taş Ocağı', icon: '⛏️', max: 5, vlvl: 3, desc: 'İşçiler taş çıkarır; tuğla fırınını ve ocakçıyı açar; 3. seviyede demir de çıkar.', coins: [1500, 5], wood: [25, 2], stone: [10, 2], effect: (l) => `${l * 2} taşçı yeri, ${l} fırın yuvası ve ocakçı yeri${l >= 3 ? ', demir açık' : ''}` },
  { id: 'pazar', name: 'Pazar', icon: '🪙', max: 18, vlvl: 2, desc: 'Dakikalık tam fiyat sınırını ve fiyatı artırır.', coins: [800, 5.5], wood: [12, 1.45], stone: [8, 1.45], iron: [6, 1.45, 3], effect: (l) => `Fiyat +%${l * 5}, kapasite ×${Math.pow(5, l).toLocaleString('tr-TR')}` },
  { id: 'lonca', name: 'Lonca', icon: '📜', max: 9, vlvl: 4, desc: 'Sipariş panosunu açar, NPC sınıf yükseltme tavanını artırır.', coins: [8000, 9], wood: [60, 2], stone: [40, 2], effect: (l) => `Sınıf yükseltme tavanı ${5 + l * 5}` },
  { id: 'rayAtolyesi', name: 'Ray Atölyesi', icon: '🛤️', max: 3, vlvl: 5, desc: '1: ray hatları · 2: dağıtıcı, ayıklayıcı, pazar rayı · 3: soyma makinesi.', coins: [15000, 20], wood: [25, 1.7], stone: [30, 1.7], iron: [15, 1.7], effect: (l) => ['—', 'Ray hatları', 'Dağıtıcı ve ayıklayıcı', 'Soyma makinesi'][l] },
  { id: 'tersane', name: 'Tersane', icon: '⛵', max: 4, vlvl: 5, desc: 'Tekneyi ve kademelerini açar; 2. seviyede balıkçılara tekne alınır.', coins: [120000, 18], wood: [45, 1.7], iron: [20, 1.7], effect: (l) => `Tekne gövdesi ${l}. kademeye kadar` },
  { id: 'denizFeneri', name: 'Deniz Feneri', icon: '🗼', max: 4, vlvl: 7, desc: 'Şans tavanını ve günün balığı bonusunu artırır.', coins: [400000, 12], stone: [300, 2], iron: [100, 2], effect: (l) => `Şans tavanı ${8 + l * 3}, günün balığı ×${2 + l * 0.5}` },
  { id: 'muze', name: 'Müze', icon: '🏛️', max: 1, vlvl: 7, desc: 'Bağışlanan her tür kalıcı +%1 gelir; göçte silinmez.', coins: [250000, 1], wood: [300, 1], stone: [300, 1], effect: () => 'Bağış açık' },
];
export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b])) as Record<BuildingId, BuildingDef>;

/** Köy seviyesi (1–10) için gereken itibar. */
export const VILLAGE_REP = [0, 20, 50, 110, 220, 420, 800, 1500, 2800, 5000];
export const MIGRATE_VLVL = 8;

export const BOAT = {
  hulls: [
    { name: 'Tekne yok', hold: 0 },
    { name: 'Sandal', hold: 12 },
    { name: 'Takı', hold: 24 },
    { name: 'Balıkçı Teknesi', hold: 40 },
    { name: 'Trol', hold: 64 },
  ],
  hullCost: [null, { coins: 120000, wood: 40, iron: 15 }, { coins: 1200000, wood: 100, iron: 40 }, { coins: 15000000, wood: 220, iron: 90 }, { coins: 200000000, wood: 450, iron: 180 }] as (Mats | null)[],
  motor: { base: 50000, growth: 3, max: 10 }, lamp: { base: 80000, growth: 4, max: 5 }, winch: { base: 200000, growth: 6, max: 3 },
  npcBoat: { base: 300000, growth: 3 },
  band4: 118, band5: 213, // kıyıdan uzaklık (ada büyüdü, iskele ucu 82 -> 106: +24): 4. ve 5. bölgenin başladığı mesafe
};

export const RAIL = {
  line: { coins: 20000, stone: 30, iron: 15, growth: 5, matGrowth: 1.6 },
  marketRail: { coins: 150000, stone: 150, iron: 80 }, sorter: { coins: 80000, wood: 100, iron: 40 },
  cart: { coins: 5000, wood: 40, iron: 10 },
  wagons: { base: 15000, growth: 3, max: 6 }, speed: { base: 10000, growth: 2.2, max: 15 }, cap: { base: 10000, growth: 2.2, max: 15 },
  machine: { base: 500000, growth: 4, max: 5 },
};

export const TALENTS = [
  { id: 'value', name: 'Tüccar Kanı', desc: 'Bütün gelir +%10', max: 20, cost: 3 },
  { id: 'click', name: 'Usta Eli', desc: 'Tık gücü +%15', max: 10, cost: 2 },
  { id: 'luck', name: 'Uğurlu Yem', desc: 'Bedava +1 şans seviyesi', max: 5, cost: 3 },
  { id: 'offline', name: 'Gece Vardiyası', desc: 'Çevrimdışı süre +2 saat, verim +%1 (en fazla %10)', max: 4, cost: 4 },
  { id: 'start', name: 'Miras', desc: 'Başlangıç sikkesi ×10 (500\'den)', max: 5, cost: 2 },
  { id: 'starter', name: 'Eski Dostlar', desc: 'Kulübe, tezgâh, bir balıkçı ve bir soyucuyla başla', max: 1, cost: 6 },
  { id: 'rail', name: 'Hurda Demir', desc: 'Ray maliyeti −%15', max: 4, cost: 3 },
  { id: 'harvest', name: 'Bereketli Ağ', desc: 'Balık satış geliri +%5', max: 10, cost: 5 },
  { id: 'gather', name: 'Usta Toplayıcı', desc: 'Odun ve taş noktaları %8 daha uzun kalır', max: 5, cost: 3 },
] as const;
export type TalentId = (typeof TALENTS)[number]['id'];

export const TRAITS = [
  { id: 'bereketli', name: 'Bereketli Kıyı', desc: 'İri balık iki kat sık; bıçak maliyeti +%30' },
  { id: 'ruzgarli', name: 'Rüzgârlı Kıyı', desc: 'Isırma %30 hızlı; pazar kapasitesi −%20' },
  { id: 'zengin', name: 'Zengin Kıyı', desc: 'Fiyatlar +%15; NPC alımı +%25 pahalı' },
  { id: 'tasli', name: 'Taşlı Kıyı', desc: 'Elle toplamada taş iki kat ödül verir (×2); odun yarı ödül (÷2)' },
  { id: 'sakin', name: 'Sakin Kıyı', desc: 'Çekme daha kolay; balık değeri −%5' },
] as const;
export type TraitId = (typeof TRAITS)[number]['id'];

/** Şapka pasifi: aynı anda yalnız bir şapka takılı. Değerler küçük ve üst sınırlıdır (logic.ts hatPassive). */
export type HatPassiveKind = 'sell' | 'kova' | 'hold' | 'bite' | 'tension' | 'rep' | 'fotd' | 'peel' | 'weird' | 'boss' | 'size' | 'gather';
export type HatSource = 'start' | 'sea' | 'boss' | 'treasure' | 'event';
export type HatStyleId = 'brim' | 'cap' | 'beanie' | 'merchant' | 'helmet' | 'cowboy' | 'pirate' | 'crown' | 'top' | 'chef' | 'fez' | 'cone' | 'bandana' | 'admiral';
export const HAT_PASSIVE_TEXT: Record<HatPassiveKind, (v: number) => string> = {
  sell: (v) => `Satış fiyatı +%${Math.round(v * 100)}`,
  kova: (v) => `Kova kapasitesi +${v}`,
  hold: (v) => `Tekne ambarı +${v}`,
  bite: (v) => `Isırma bekleme süresi −%${Math.round(v * 100)}`,
  tension: (v) => `Misina gerilim toleransı +%${Math.round(v * 100)}`,
  rep: (v) => `İtibar kazancı +%${Math.round(v * 100)}`,
  fotd: (v) => `Günün balığı çarpanı +%${Math.round(v * 100)}`,
  peel: (v) => `Soyma tıkı −%${Math.round(v * 100)}`,
  weird: (v) => `Nadir tuhaf av şansı +%${Math.round(v * 100)}`,
  boss: (v) => `Boss mücadelesi +%${Math.round(v * 100)} kolay`,
  size: (v) => `İri balık şansı +%${Math.round(v * 100)}`,
  gather: (v) => `Odun/taş noktaları %${Math.round(v * 100)} daha uzun kalır`,
};
export interface HatDef { id: string; name: string; color: number; band: number; style: HatStyleId; source: HatSource; passive: { kind: HatPassiveKind; value: number } }
/** Yeni şapka eklemek: yalnız bu listeye satır ekle. Şekil humans.ts'te style ile seçilir. */
export const HATS: readonly HatDef[] = [
  { id: 'hasir', name: 'Hasır Şapka', color: 0xe2b85a, band: 0x2f6fb0, style: 'brim', source: 'start', passive: { kind: 'sell', value: 0.01 } },
  { id: 'kaptan', name: 'Kaptan Kasketi', color: 0x2b3a67, band: 0xf2d16b, style: 'cap', source: 'sea', passive: { kind: 'hold', value: 2 } },
  { id: 'bere', name: 'Yün Bere', color: 0xc0392b, band: 0xf5efe0, style: 'beanie', source: 'sea', passive: { kind: 'bite', value: 0.04 } },
  { id: 'yagmurluk', name: 'Sarı Yağmurluk Şapkası', color: 0xf4c430, band: 0x2f3438, style: 'brim', source: 'sea', passive: { kind: 'tension', value: 0.03 } },
  { id: 'kovboy', name: 'Kovboy Şapkası', color: 0x8a5a35, band: 0x2f3438, style: 'cowboy', source: 'sea', passive: { kind: 'sell', value: 0.02 } },
  { id: 'silindir', name: 'Silindir Şapka', color: 0x26262c, band: 0xb03a48, style: 'top', source: 'sea', passive: { kind: 'fotd', value: 0.03 } },
  { id: 'sef', name: 'Aşçı Başlığı', color: 0xf4f1e8, band: 0xd8d2c0, style: 'chef', source: 'sea', passive: { kind: 'peel', value: 0.04 } },
  { id: 'madenci', name: 'Madenci Başlığı', color: 0xe6a21f, band: 0x4a4f55, style: 'helmet', source: 'sea', passive: { kind: 'gather', value: 0.03 } },
  { id: 'bandana', name: 'Kırmızı Bandana', color: 0xb8322c, band: 0xf5efe0, style: 'bandana', source: 'sea', passive: { kind: 'kova', value: 2 } },
  { id: 'yelkenci', name: 'Yelkenci Kasketi', color: 0xf0f3f6, band: 0x2e6fb0, style: 'cap', source: 'sea', passive: { kind: 'size', value: 0.03 } },
  { id: 'fes', name: 'Köy Feski', color: 0xa3262a, band: 0xffd75a, style: 'fez', source: 'event', passive: { kind: 'rep', value: 0.05 } },
  { id: 'tuccar', name: 'Gezgin Tüccar Şapkası', color: 0x5a3b7a, band: 0xf2c14e, style: 'merchant', source: 'event', passive: { kind: 'sell', value: 0.03 } },
  { id: 'korsan', name: 'Korsan Şapkası', color: 0x1d1d22, band: 0xd9483b, style: 'pirate', source: 'treasure', passive: { kind: 'weird', value: 0.1 } },
  { id: 'kulah', name: 'Büyülü Külah', color: 0x4b3fa8, band: 0xf2e26b, style: 'cone', source: 'treasure', passive: { kind: 'bite', value: 0.05 } },
  { id: 'tac', name: 'Balıkçı Tacı', color: 0xffc93c, band: 0x7fd6ff, style: 'crown', source: 'boss', passive: { kind: 'rep', value: 0.08 } },
  { id: 'amiral', name: 'Amiral Şapkası', color: 0x1f2f55, band: 0xffd75a, style: 'admiral', source: 'boss', passive: { kind: 'boss', value: 0.08 } },
];
export const hatBonusText = (h: HatDef) => HAT_PASSIVE_TEXT[h.passive.kind](h.passive.value);

export const ACHIEVEMENTS = [
  { id: 'ilk', name: 'İlk Av', desc: 'İlk balığını tut' },
  { id: 'yuz', name: 'Yüz Balık', desc: '100 balık tut' },
  { id: 'bin', name: 'Bin Balık', desc: '1.000 balık tut' },
  { id: 'altin', name: 'Altın Dokunuş', desc: 'Altın bir balık tut' },
  { id: 'dev', name: 'Koca Oğlan', desc: 'Dev bir balık tut' },
  { id: 'temizS2', name: 'Kusursuz', desc: 'Seviyenin 2 üstündeki balığı temiz avla' },
  { id: 'kombo50', name: 'Ritim Ustası', desc: '50 kombo yap' },
  { id: 'devSoy', name: 'İnatçı', desc: 'Bıçağından 3 seviye üstte Dev balık soy' },
  { id: 'patron1', name: 'İskelenin Efendisi', desc: 'İskele patronunu yakala' },
  { id: 'patron2', name: 'Gölün Efendisi', desc: 'Göl patronunu yakala' },
  { id: 'patron3', name: 'Koyun Efendisi', desc: 'Koy patronunu yakala' },
  { id: 'patron4', name: 'Açık Denizin Efendisi', desc: 'Açık deniz patronunu yakala' },
  { id: 'patron5', name: 'Derinlerin Efendisi', desc: 'Dev Kalamar\'ı yakala' },
  { id: 'ray', name: 'Demiryolcu', desc: 'İlk ray hattını döşe' },
  { id: 'tekne', name: 'Denizci', desc: 'İlk tekneni al' },
  { id: 'elli', name: 'Ansiklopedist', desc: '50 türün hepsini tut' },
] as const;
export type AchId = (typeof ACHIEVEMENTS)[number]['id'];

export const DAY_LENGTH = 20 * 60; // bir oyun günü (sn)
export const OFFLINE = { baseHours: 4, eff: 0.06, talentEff: 0.01, maxEff: 0.1 };
