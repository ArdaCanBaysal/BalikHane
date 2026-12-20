// Kilitli gardırop parçalarının kazanma yolları ve eski kayıt eşitlemesi.
import type { AchId } from '../data/balance';
import { BOSS_REWARDS } from '../data/bossRewards';
import { WARDROBE } from '../data/cosmetics';
import type { Game } from './state';

/** Başarım kimliğine bağlı gardırop parçaları. */
export const ACHIEVEMENT_WARDROBE: Partial<Record<AchId, string>> = {
  yuz: 'yelek',
  ray: 'cizmeli',
  kombo50: 'atki',
  tekne: 'denizci-beresi',
  altin: 'fener-baslik',
  temizS2: 'gokkusagi',
};

/** Ansiklopedide yakalanan tür sayısına bağlı gardırop parçaları. */
export const COLLECTION_WARDROBE: readonly { count: number; id: string }[] = [
  { count: 10, id: 'cicek-taci' },
  { count: 20, id: 'oduncu' },
  { count: 30, id: 'sirt-sepeti' },
  { count: 40, id: 'sedef-alet' },
  { count: 50, id: 'altin-olta' },
];

/** Gardırop parçasını koleksiyona ekler (zaten varsa veya geçersizse false). */
export function grantWardrobeItem(g: Game, id: string): boolean {
  const item = WARDROBE.find((w) => w.id === id);
  if (!item) return false;
  const owned = g.meta.wardrobe[item.category];
  if (!owned || owned.includes(id)) return false;
  owned.push(id);
  return true;
}

/** Ansiklopedi dönüm noktalarını kontrol eder ve yeni açılan parçaları bildirir. */
export function checkCollectionWardrobe(g: Game, toast: (text: string) => void): void {
  const species = Object.keys(g.meta.log).length;
  for (const m of COLLECTION_WARDROBE) {
    if (species < m.count) continue;
    if (grantWardrobeItem(g, m.id)) {
      const item = WARDROBE.find((w) => w.id === m.id);
      if (item) toast(`👔 Koleksiyon ödülü (${m.count} tür): ${item.name} Gardırop'ta açıldı!`);
    }
  }
}

/** Usta siparişi tamamlanınca sıradaki kilitli sipariş parçasını açar. */
export function grantNextOrderWardrobe(g: Game, toast: (text: string) => void): void {
  const next = WARDROBE.find((w) => w.source === 'order' && !g.meta.wardrobe[w.category]?.includes(w.id));
  if (!next) return;
  if (grantWardrobeItem(g, next.id)) {
    toast(`👔 Usta siparişi ödülü: ${next.name} Gardırop'ta açıldı!`);
  }
}

/** Eski kayıtlarda önceden kazanılmış başarım, patron ve koleksiyon ödüllerini gardıroba işler. */
export function syncEarnedWardrobe(g: Game): void {
  for (const [achId, itemId] of Object.entries(ACHIEVEMENT_WARDROBE)) {
    if (itemId && g.meta.ach[achId]) grantWardrobeItem(g, itemId);
  }
  const species = Object.keys(g.meta.log).length;
  for (const m of COLLECTION_WARDROBE) {
    if (species >= m.count) grantWardrobeItem(g, m.id);
  }
  for (let r = 0; r < BOSS_REWARDS.length; r++) {
    if (!g.boss[r]) continue;
    for (const it of BOSS_REWARDS[r].items) {
      if (it.kind === 'wardrobe') grantWardrobeItem(g, it.ref);
    }
  }
}
