// Görünüm verileri (yalnız görsel). Yeni renk/olta kaplaması eklemek için bu dosyaya satır eklemek yeter.
export interface Outfit { shirt: number; pants: number; hair: number; skin: number; hairStyle: number }
export const DEFAULT_OUTFIT: Outfit = { shirt: 0x2f7fb0, pants: 0x3a4a5a, hair: 0x4a2f1b, skin: 0xf4c9a0, hairStyle: 1 };
/** Önceden hazırlanmış 16 renk (gömlek/pantolon/saç için). */
export const COLOR_PALETTE: readonly number[] = [
  0x2f7fb0, 0x1f4e79, 0x3aa17e, 0x2e6b3a, 0xd9483b, 0xa3262a, 0xf2a93b, 0xf4d35e,
  0x8e5bd0, 0x5b3a8c, 0xe872a4, 0x6d6d78, 0x2b2b30, 0xf0f0ea, 0x8a5a35, 0x4a2f1b,
];
export const HAIR_PALETTE: readonly number[] = [
  0x1a1410, 0x4a2f1b, 0x7a4a22, 0xb5782f, 0xd8b45a, 0xe9e2c8, 0x8c8c94, 0xb8322c, 0x2e6b3a, 0x3a5fd0, 0x8e5bd0, 0xe872a4,
];
export const SKIN_TONES: readonly number[] = [0xfbdcc0, 0xf4c9a0, 0xe0a97a, 0xc68863, 0xa56b45, 0x7a4a2f, 0x56331f, 0x3b2314];
export const HAIR_STYLES = ['Kel', 'Kısa', 'Uzun', 'Tepe'] as const;

export type RodPattern = 'plain' | 'stripe' | 'dots' | 'spiral';
export type TreasureRarity = 'common' | 'rare' | 'epic' | 'legend';
export interface RodSkin { id: string; name: string; color: number; accent: number; pattern: RodPattern; pat: number; source: 'start' | 'treasure' | 'boss' | 'event'; rarity: TreasureRarity }
export const ROD_SKINS: readonly RodSkin[] = [
  { id: 'klasik', name: 'Klasik', color: 0, accent: 0, pattern: 'plain', pat: 0, source: 'start', rarity: 'common' },
  { id: 'kiraz', name: 'Kiraz Kırmızısı', color: 0xb02a30, accent: 0xf2d16b, pattern: 'plain', pat: 0, source: 'treasure', rarity: 'common' },
  { id: 'okyanus', name: 'Okyanus Mavisi', color: 0x1e6fb8, accent: 0x9fe0ff, pattern: 'plain', pat: 0, source: 'treasure', rarity: 'common' },
  { id: 'orman', name: 'Orman Yeşili', color: 0x2f7a46, accent: 0xd8e88a, pattern: 'plain', pat: 0, source: 'treasure', rarity: 'common' },
  { id: 'seker', name: 'Şeker Çizgili', color: 0xf5f0e6, accent: 0xd9483b, pattern: 'stripe', pat: 0xd9483b, source: 'treasure', rarity: 'rare' },
  { id: 'benekli', name: 'Benekli Mor', color: 0x6a3ea1, accent: 0xf2e26b, pattern: 'dots', pat: 0xf2e26b, source: 'treasure', rarity: 'rare' },
  { id: 'kaplan', name: 'Kaplan Çizgisi', color: 0xe0902b, accent: 0x2b2b30, pattern: 'stripe', pat: 0x2b2b30, source: 'treasure', rarity: 'rare' },
  { id: 'sarmal', name: 'Gökkuşağı Sarmalı', color: 0x2b2b30, accent: 0xffffff, pattern: 'spiral', pat: 0xff7ac8, source: 'treasure', rarity: 'epic' },
  { id: 'buz', name: 'Buz Mavisi', color: 0xbfe8ff, accent: 0xffffff, pattern: 'dots', pat: 0x5aaeea, source: 'boss', rarity: 'epic' },
  { id: 'altin', name: 'Altın Olta', color: 0xf2c14e, accent: 0xfff2b0, pattern: 'stripe', pat: 0xb8841c, source: 'treasure', rarity: 'legend' },
  { id: 'kor', name: 'Köz Kırmızısı', color: 0x2b1512, accent: 0xff7a2b, pattern: 'spiral', pat: 0xff4a1c, source: 'boss', rarity: 'epic' },
];
export const rodSkinDef = (id: string) => ROD_SKINS.find((s) => s.id === id) ?? ROD_SKINS[0];
