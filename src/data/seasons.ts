// Mevsimler (yalnız görsel; üretim/denge etkilenmez). Mevsim oyun gününden türer: her mevsim SEASON_DAYS gün.
import { DAY_LENGTH } from './balance';

export const SEASON_DAYS = 6;
export type SeasonId = 'ilkbahar' | 'yaz' | 'sonbahar' | 'kis';
export const SEASONS: readonly { id: SeasonId; name: string; emoji: string }[] = [
  { id: 'ilkbahar', name: 'İlkbahar', emoji: '🌸' },
  { id: 'yaz', name: 'Yaz', emoji: '☀️' },
  { id: 'sonbahar', name: 'Sonbahar', emoji: '🍂' },
  { id: 'kis', name: 'Kış', emoji: '❄️' },
];

/** Döngüdeki sürekli konum: 0..4 (0 ilkbahar başı, 1 yaz başı…). Gün ilerledikçe akıcı değişir. */
export function seasonPos(day: { n: number; t: number }): number {
  const d = Math.max(0, day.n - 1) + Math.max(0, Math.min(1, day.t / DAY_LENGTH));
  return ((d / SEASON_DAYS) % 4 + 4) % 4;
}
export const seasonOf = (day: { n: number; t: number }) => SEASONS[Math.floor(seasonPos(day)) % 4];

/** Renk çarpanları [r,g,b] (köşe rengiyle çarpılır) ve parçacık: mevsim başı anahtar değerleri, aralarda yumuşak geçiş. */
export interface SeasonLook { leaf: [number, number, number]; ground: [number, number, number]; water: [number, number, number]; fall: number; fallColor: number; fallSpeed: number; sway: number }
export const SEASON_LOOKS: readonly SeasonLook[] = [
  // ilkbahar: taze açık yeşil, hafif çiçek yaprağı yağışı
  { leaf: [1.08, 1.12, 0.95], ground: [1.02, 1.08, 0.96], water: [1, 1, 1], fall: 0.25, fallColor: 0xf6c1d6, fallSpeed: 0.9, sway: 0.6 },
  // yaz: olduğu gibi
  { leaf: [1, 1, 1], ground: [1, 1, 1], water: [1, 1, 1], fall: 0, fallColor: 0xffffff, fallSpeed: 1, sway: 0.3 },
  // sonbahar: turuncu-kahve yapraklar, düşen yaprak
  { leaf: [2.5, 0.88, 0.42], ground: [1.28, 0.97, 0.72], water: [0.95, 0.97, 0.95], fall: 0.8, fallColor: 0xd9822b, fallSpeed: 1.1, sway: 1 },
  // kış: karla kaplı ağaç/zemin, kar yağışı
  { leaf: [2.7, 1.95, 3.0], ground: [1.4, 1.5, 1.7], water: [0.82, 0.92, 1.05], fall: 1, fallColor: 0xffffff, fallSpeed: 0.7, sway: 0.5 },
];
/** Parçacık sayısı (gfx 0/1/2). Düşükte yok. */
export const SEASON_PARTICLES = [0, 220, 420] as const;
