// Kasa/sandık ödül havuzu (tek yer). Yeni ödül eklemek için items'a satır ekle; nadirlik ağırlıkları RARITY_WEIGHT'te.
import { BOAT_FLAGS, BOAT_PAINTS, ROD_SKINS, WARDROBE, type TreasureRarity, type WardrobeCategory } from './cosmetics';
import { HATS } from './balance';

export type CrateSource = 'float' | 'treasure' | 'event' | 'boss' | 'gift';
export type CrateKind = 'coins' | 'pearl' | 'mat' | 'skin' | 'hat' | 'paint' | 'flag' | 'wardrobe';
export interface CrateItem {
  id: string; kind: CrateKind; rarity: TreasureRarity; name: string; icon: string;
  /** coins: temel fiyatın katı · pearl/mat: adet · diğer: kimlik */
  amount?: number; ref?: string; mat?: 'wood' | 'stone' | 'iron';
}
export const RARITY_WEIGHT: Record<TreasureRarity, number> = { common: 62, rare: 26, epic: 9.5, legend: 2.5 };
export const RARITY_COLOR: Record<TreasureRarity, string> = { common: '#9aa3ad', rare: '#4a90e2', epic: '#a35be0', legend: '#f2b82e' };
export const RARITY_NAME: Record<TreasureRarity, string> = { common: 'Sıradan', rare: 'Nadir', epic: 'Destansı', legend: 'Efsanevi' };
/** Tekrar çıkan kozmetik, nadirliğe göre bu kadar × (balık değeri × 10) sikkeye çevrilir. */
export const DUPE_COIN: Record<TreasureRarity, number> = { common: 4, rare: 10, epic: 30, legend: 80 };
export const CRATE_STRIP_LEN = 46; // şeritte görünen kutucuk sayısı
export const CRATE_WIN_INDEX = 38; // kazanan kutucuğun şerit indisi

const hatRarity = (h: (typeof HATS)[number]): TreasureRarity => (h.source === 'boss' ? 'legend' : h.source === 'treasure' ? 'epic' : 'rare');
const WARDROBE_ICON: Record<WardrobeCategory, string> = {
  top: '👕', bottom: '👖', shoes: '🥾', accessory: '👓', hat: '🎩', rod: '🎣', tool: '🪓', companion: '🦀', boatFigure: '⚓',
};
const wardrobeRarity = (cat: WardrobeCategory, src: string): TreasureRarity => (
  cat === 'companion' || cat === 'boatFigure' ? 'epic' : src === 'treasure' || cat === 'rod' || cat === 'tool' ? 'rare' : 'common'
);
export const CRATE_ITEMS: readonly CrateItem[] = [
  { id: 'c-kucuk', kind: 'coins', rarity: 'common', name: 'Bir avuç sikke', icon: '🪙', amount: 15 },
  { id: 'c-orta', kind: 'coins', rarity: 'common', name: 'Sikke kesesi', icon: '💰', amount: 40 },
  { id: 'c-buyuk', kind: 'coins', rarity: 'rare', name: 'Dolu kese', icon: '💰', amount: 120 },
  { id: 'c-dev', kind: 'coins', rarity: 'epic', name: 'Hazine sikkeleri', icon: '🏆', amount: 400 },
  { id: 'p-1', kind: 'pearl', rarity: 'rare', name: '1 inci', icon: '🦪', amount: 1 },
  { id: 'p-3', kind: 'pearl', rarity: 'epic', name: '3 inci', icon: '🦪', amount: 3 },
  { id: 'm-odun', kind: 'mat', rarity: 'common', name: '12 odun', icon: '🪵', amount: 12, mat: 'wood' },
  { id: 'm-tas', kind: 'mat', rarity: 'common', name: '10 taş', icon: '🪨', amount: 10, mat: 'stone' },
  { id: 'm-demir', kind: 'mat', rarity: 'rare', name: '6 demir', icon: '⛓️', amount: 6, mat: 'iron' },
  ...ROD_SKINS.filter((s) => s.source === 'treasure').map((s): CrateItem => ({ id: 'skin-' + s.id, kind: 'skin', rarity: s.rarity, name: `Olta: ${s.name}`, icon: '🎣', ref: s.id })),
  ...HATS.filter((h) => h.source === 'treasure').map((h): CrateItem => ({ id: 'hat-' + h.id, kind: 'hat', rarity: hatRarity(h), name: h.name, icon: '🎩', ref: h.id })),
  ...BOAT_PAINTS.filter((p) => p.source === 'treasure').map((p): CrateItem => ({ id: 'paint-' + p.id, kind: 'paint', rarity: p.rarity, name: `Tekne boyası: ${p.name}`, icon: '🎨', ref: p.id })),
  ...BOAT_FLAGS.filter((f) => f.source === 'treasure').map((f): CrateItem => ({ id: 'flag-' + f.id, kind: 'flag', rarity: f.rarity, name: `Bayrak: ${f.name}`, icon: '🚩', ref: f.id })),
  ...WARDROBE.filter((w) => w.source === 'crate' || w.source === 'treasure').map((w): CrateItem => ({
    id: 'ward-' + w.id, kind: 'wardrobe', rarity: wardrobeRarity(w.category, w.source), name: w.name, icon: WARDROBE_ICON[w.category], ref: w.id,
  })),
];
export const crateItem = (id: string) => CRATE_ITEMS.find((x) => x.id === id);

/** Küçük, tohumlu rastgele üretici (istemci ve sunucu aynı sonucu bulsun). */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Nadirliğe göre ağırlıklı seçim; aynı nadirlik içinde eşit. */
export function rollCrateItem(rnd: () => number): CrateItem {
  const rarities = (Object.keys(RARITY_WEIGHT) as TreasureRarity[]).filter((r) => CRATE_ITEMS.some((i) => i.rarity === r));
  const total = rarities.reduce((s, r) => s + RARITY_WEIGHT[r], 0);
  let x = rnd() * total, pick = rarities[0];
  for (const r of rarities) { x -= RARITY_WEIGHT[r]; if (x <= 0) { pick = r; break; } }
  const list = CRATE_ITEMS.filter((i) => i.rarity === pick);
  return list[Math.floor(rnd() * list.length) % list.length];
}
/** Şerit: seed'den üretilen akış; WIN_INDEX'e kazanan konur (animasyon yalnız gösterim). */
export function crateStrip(rnd: () => number, win: CrateItem): CrateItem[] {
  const strip: CrateItem[] = [];
  for (let i = 0; i < CRATE_STRIP_LEN; i++) strip.push(i === CRATE_WIN_INDEX ? win : rollCrateItem(rnd));
  return strip;
}

/** Hazine haritası kazı noktaları (ada üzerinde açık alanlar; x, z). Yeni nokta eklemek: sona satır ekle. */
export const DIG_SPOTS: readonly (readonly [number, number])[] = [
  [-23, 43], [25, -47], [72, 14], [-44, -20], [10, 10], [-28, -52], [49, -14], [-53, 19], [14, 42], [-24, -44], [-14, 16], [28, 12],
];
export const DIG_TIME = 3; // sn, E basılı tutulur
export const MAP_CHANCE = 0.3; // şişe av'ında hazine haritası şansı
export const MAP_MAX = 4;
