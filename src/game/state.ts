// Oyun durumunun şekli. Kayıt bu nesnenin JSON halidir.
import type { AgacDurum } from '../data/agac';
import type { BaitId, BuildingId, MasteryId, RodId } from '../data/balance';
import { MARKET_DEMAND } from '../data/balance';
import { REGIONS, type Behavior } from '../data/fish';
import { firstEventGap } from '../data/events';
import type { VillageEvent } from './events';
import { BOAT_FLAGS, BOAT_PAINTS, DEFAULT_OUTFIT, WARDROBE_CATEGORIES, wardrobeItems, type Outfit, type WardrobeCategory } from '../data/cosmetics';
import type { ForemanTask } from './foreman';

/** Balık yığını: anahtar "seviye|boy|durum|temizAv". durum: r çiğ, s soyulmuş, t temiz soyulmuş. */
export type Stock = Record<string, number>;
export type CleanState = 'r' | 's' | 't';
/** a: bit0 temiz av; q: garip tür (1..7, 0 yok) → anahtarın 4. alanında (a | q<<1). */
export const mk = (level: number, z: number, k: CleanState = 'r', a = 0, q = 0) => `${level}|${z}|${k}|${(a & 1) | (q << 1)}`;
export function pk(key: string) {
  const [l, z, k, a] = key.split('|');
  return { level: +l, z: +z, k: k as CleanState, a: +a & 1, q: +a >> 1 };
}
export const stockCount = (s: Stock) => { let n = 0; for (const k in s) n += s[k]; return n; };
export function stockAdd(s: Stock, key: string, n: number) {
  const v = (s[key] ?? 0) + n;
  if (v <= 0) delete s[key]; else s[key] = v;
}

export interface Order { id: number; level: number; cleaned: boolean; count: number; left: number; reward: number; rep: number }
export type ContractKind = 'catch' | 'clean' | 'sell' | 'catch_big';
export type DemandKind = keyof typeof MARKET_DEMAND.multipliers;
export interface MarketDemand { kind: DemandKind | null; behavior: Behavior | null; target: number; progress: number; remaining: number }
export interface Contract {
  id: number;
  title: string;
  desc: string;
  tier: 'normal' | 'usta';
  kind: ContractKind;
  minLevel: number;
  target: number;
  progress: number;
  claimed: boolean;
  rewardCoins: number;
  rewardSpecial: number;
  rewardPearls: number;
  rewardRep: number;
}

export interface Meta {
  pearls: number; talents: Record<string, number>; migrations: number; trait: string | null;
  /** yetenek ağacı (data/agac.ts) */
  agac: AgacDurum;
  museum: number[]; hats: string[]; hat: string; ach: Record<string, true>;
  /** Gardırop: karakter görünümü ve olta kaplaması (kişisel); sahip olunan kaplamalar ortaktır. */
  outfit: Outfit; rodSkins: string[]; rodSkin: string;
  wardrobe: Record<WardrobeCategory, string[]>;
  wardrobeEquipped: Record<WardrobeCategory, string>;
  /** sahip olunan tekne boyaları ve bayrakları (ortak) */
  boatPaints: string[]; boatFlags: string[];
  /** ansiklopedi: seviye -> boy başına tutulan sayı */
  log: Record<number, number[]>;
  records: { bestFish: number; bestCombo: number; totalCaught: number };
  /** ansiklopedi: garip tür indisi (1..) -> yakalanma sayısı */
  quirks: Record<number, number>;
}

export type NpcClass = 'fisher' | 'cleaner' | 'porter' | 'seller' | 'worker';
export interface Game {
  v: 2;
  workerAssist: { kind: ForemanTask | null; left: number };
  coins: number; rep: number; earned: number;
  rod: { lvl: number; reel: number; line: number; luck: number; selected: RodId; owned: RodId[] };
  bait: { selected: BaitId; counts: Partial<Record<BaitId, number>> };
  bucket: number;
  knife: { lvl: number; crit: number; auto: number; tool: number };
  kova: Stock; hold: Stock;
  shore: Stock[]; queue: Stock; cleanOut: Stock; market: Stock;
  benches: number; queueLvl: number;
  /** tüm kulübelerin ortak seviyesi 1..5 (kulübe başına NPC yeri = 1 + seviye) */
  kulubeLvl: number;
  mastery: Record<MasteryId, number>;
  npc: {
    idle: number;
    /** names: sıra numarasına göre özel ad (boş = varsayılan, data/names.ts) */
    fisher: { n: number; assign: number[]; mastery: number; speed: number; bucket: number; names: string[] };
    cleaner: { n: number; mastery: number; speed: number; names: string[] };
    porter: { n: number; speed: number; cap: number; cart: boolean; names: string[] };
    seller: { n: number; speed: number; haggle: number; names: string[] };
    /** brick: ocakçı (tuğla pişirir) · policy: yeni alınan işçinin varsayılan görevi */
    worker: { n: number; wood: number; stone: number; iron: number; brick: number; speed: number; policy: WorkerPolicy; names: string[] };
  };
  /** Fırın: her yuva için kalan pişme süresi (sn, 0 = boş/bitti) ve yuvada bekleyen biten tuğla (0/1). Yuva sayısı = Taş Ocağı seviyesi. */
  furnace: { left: number[]; done: number[] };
  build: Record<BuildingId, number>;
  rail: { lines: boolean[]; market: boolean; sorter: boolean; wagons: number; speed: number; cap: number; rawBelow: number; normalRaw: boolean; npcToMarket: boolean; machines: number; machineLvl: number; machineSpeed: number; peelMode: 'both' | 'npc' | 'machine' };
  /** name/paint/flag: kişiselleştirme (yalnız görsel); paint ve flag kimlikleri data/cosmetics.ts'te */
  boat: { hull: number; motor: number; lamp: number; winch: number; npcBoats: number; name: string; paint: string; flag: string };
  /** tugla: yalnızca fırında/ocakçıyla üretilir, satın alınamaz */
  mats: { wood: number; stone: number; iron: number; tugla: number };
  surge: { wood: number; stone: number; iron: number };
  boss: boolean[];
  day: { t: number; n: number; fotd: number };
  orders: Order[]; orderT: number; orderId: number;
  mUsed: number;
  marketDemand: MarketDemand;
  contract: Contract | null; contractOffers: Contract[]; contractId: number;
  /** tick biriktiricileri (kesirli üretim) */
  acc: { fish: number[]; port: number; rail: number[]; mrail: number; sell: number; wood: number; stone: number; iron: number; brick: number; surge: number };
  /** çalışan soyucuların/makinelerin elindeki iş */
  cl: { key: string | null; left: number }[];
  /** dakikada: tutulan, taşınan, soyulan, satılan */
  flow: number[];
  stats: { caught: number; escaped: number; cleaned: number; sold: number; playTime: number };
  meta: Meta;
  settings: { master: number; sfx: number; music: number; gfx: number; hideTasks?: boolean; seasons?: boolean };
  tutorialSeen: boolean;
  guideStep: number;
  guideSeen: string[];
  guideBase: { caught: number; cleaned: number; sold: number; rod: number; wood: number; buildings: number; villagers: number };
  /** hazine haritaları: kazılmamış nokta indisleri (data/crates.ts DIG_SPOTS), kişisel */
  maps: number[];
  /** köy olayı (data/events.ts) ve bir sonrakine kalan süre; yalnız oyuncu aktifken işler */
  event: VillageEvent | null; eventT: number;
  /** martının ödünç aldığı balık: süre dolunca kıyı kasasına geri döner */
  gull: { key: string; r: number; left: number } | null;
  seen: number;
}

export type WorkerTask = 'wood' | 'stone' | 'iron' | 'brick';
export const WORKER_TASKS: WorkerTask[] = ['wood', 'stone', 'iron', 'brick'];
/** least: en az stoklu ham malzemeye (odun/taş/demir) ata; ya da hep belirli göreve */
export type WorkerPolicy = 'least' | WorkerTask;
export const FURNACE_MAX = 5;

export const BUILD_IDS: BuildingId[] = ['kulube', 'balikhane', 'oltaAtolyesi', 'bicakci', 'oduncuKampi', 'tasOcagi', 'pazar', 'lonca', 'rayAtolyesi', 'tersane', 'denizFeneri', 'muze'];

export function freshMeta(): Meta {
  const wardrobe = Object.fromEntries(WARDROBE_CATEGORIES.map((category) => [category, wardrobeItems(category).filter((item) => item.source === 'start').map((item) => item.id)])) as Record<WardrobeCategory, string[]>;
  const wardrobeEquipped = Object.fromEntries(WARDROBE_CATEGORIES.map((category) => [category, wardrobe[category][0]])) as Record<WardrobeCategory, string>;
  return { pearls: 0, agac: { acik: {}, takili: {}, bedava: false }, talents: {}, migrations: 0, trait: null, museum: [], hats: ['hasir'], hat: 'hasir', outfit: { ...DEFAULT_OUTFIT }, rodSkins: ['klasik'], rodSkin: 'klasik', wardrobe, wardrobeEquipped, boatPaints: BOAT_PAINTS.filter((p) => p.source === 'start').map((p) => p.id), boatFlags: BOAT_FLAGS.filter((f) => f.source === 'start').map((f) => f.id), ach: {}, log: {}, records: { bestFish: 0, bestCombo: 0, totalCaught: 0 }, quirks: {} };
}

export function freshGame(meta: Meta = freshMeta(), settings = { master: 0.8, sfx: 0.9, music: 0.35, gfx: 1 }): Game {
  const t = meta.talents;
  const starter = (t.starter ?? 0) > 0;
  const g: Game = {
    v: 2,
    workerAssist: { kind: null, left: 0 },
    coins: t.start ? 50 * Math.pow(10, t.start) : 0, rep: 0, earned: 0,
    rod: { lvl: 1, reel: 0, line: 0, luck: 0, selected: 'standart', owned: ['standart'] }, bucket: 0,
    bait: { selected: 'yemsiz', counts: { solucan: 5 } },
    knife: { lvl: 1, crit: 0, auto: 0, tool: 0 },
    kova: {}, hold: {}, shore: [{}, {}, {}, {}, {}], queue: {}, cleanOut: {}, market: {},
    benches: starter ? 1 : 0, queueLvl: 0, kulubeLvl: 1,
    mastery: { value: 0, worker: 0, gather: 0, market: 0 },
    npc: {
      idle: 0,
      fisher: { n: starter ? 1 : 0, assign: [starter ? 1 : 0, 0, 0, 0, 0], mastery: 1, speed: 0, bucket: 0, names: [] },
      cleaner: { n: starter ? 1 : 0, mastery: 1, speed: 0, names: [] },
      porter: { n: 0, speed: 0, cap: 0, cart: false, names: [] },
      seller: { n: 0, speed: 0, haggle: 0, names: [] },
      worker: { n: 0, wood: 0, stone: 0, iron: 0, brick: 0, speed: 0, policy: 'least', names: [] },
    },
    furnace: { left: Array(FURNACE_MAX).fill(0), done: Array(FURNACE_MAX).fill(0) },
    build: Object.fromEntries(BUILD_IDS.map((id) => [id, 0])) as Record<BuildingId, number>,
    rail: { lines: [false, false, false, false, false], market: false, sorter: false, wagons: 0, speed: 0, cap: 0, rawBelow: 1, normalRaw: false, npcToMarket: true, machines: 0, machineLvl: 1, machineSpeed: 0, peelMode: 'both' },
    boat: { hull: 0, motor: 0, lamp: 0, winch: 0, npcBoats: 0, name: '', paint: 'varsayilan', flag: 'duz' },
    mats: { wood: 0, stone: 0, iron: 0, tugla: 0 }, surge: { wood: 0, stone: 0, iron: 0 },
    boss: REGIONS.map(() => false),
    day: { t: 60, n: 1, fotd: 1 },
    orders: [], orderT: 60, orderId: 1, mUsed: 0,
    marketDemand: { kind: null, behavior: null, target: 0, progress: 0, remaining: MARKET_DEMAND.firstIn },
    contract: null, contractOffers: [], contractId: 1,
    acc: { fish: [0, 0, 0, 0, 0], port: 0, rail: [0, 0, 0, 0, 0], mrail: 0, sell: 0, wood: 0, stone: 0, iron: 0, brick: 0, surge: 0 },
    cl: [], flow: [0, 0, 0, 0],
    stats: { caught: 0, escaped: 0, cleaned: 0, sold: 0, playTime: 0 },
    meta, settings, tutorialSeen: false, guideStep: 0, guideSeen: [],
    guideBase: { caught: 0, cleaned: 0, sold: 0, rod: 1, wood: 0, buildings: 0, villagers: 0 },
    maps: [], event: null, eventT: firstEventGap(), gull: null, seen: Date.now(),
  };
  if (starter) g.build.kulube = 1;
  return g;
}
