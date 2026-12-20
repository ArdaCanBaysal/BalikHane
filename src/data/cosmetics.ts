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

export type WardrobeCategory = 'top' | 'bottom' | 'shoes' | 'accessory' | 'hat' | 'rod' | 'tool' | 'companion' | 'boatFigure';
export interface WardrobeItem { id: string; name: string; category: WardrobeCategory; source: 'start' | 'achievement' | 'boss' | 'crate' | 'merchant' | 'treasure' | 'order' | 'collection'; unlock: string; rodColor?: number; floatColor?: number; lineColor?: number }
export const WARDROBE: readonly WardrobeItem[] = [
  { id: 'yagmur', name: 'Sarı yağmurluk', category: 'top', source: 'start', unlock: 'Başlangıç' },
  { id: 'orgu', name: 'Örgü kazak', category: 'top', source: 'start', unlock: 'Başlangıç' },
  { id: 'yelek', name: 'Balıkçı yeleği', category: 'top', source: 'achievement', unlock: '100 balık tut (Yüz Balık başarımı)' },
  { id: 'denizci', name: 'Denizci çizgili', category: 'top', source: 'order', unlock: 'Pano’da Usta Siparişi tamamla' },
  { id: 'kapuson', name: 'Kapüşonlu', category: 'top', source: 'crate', unlock: 'Yüzen sandık veya hazine kasası' },
  { id: 'oduncu', name: 'Oduncu gömleği', category: 'top', source: 'collection', unlock: 'Ansiklopedide 20 tür yakala' },
  { id: 'ascı', name: 'Aşçı önlüğü', category: 'top', source: 'merchant', unlock: 'Gezgin tüccardan satın al' },
  { id: 'kaptan-ceket', name: 'Kaptan ceketi', category: 'top', source: 'boss', unlock: 'Açık Deniz patronunu yakala' },
  { id: 'salopet', name: 'Salopet', category: 'bottom', source: 'start', unlock: 'Başlangıç' },
  { id: 'sort', name: 'Şort', category: 'bottom', source: 'start', unlock: 'Başlangıç' },
  { id: 'kargo', name: 'Kargo pantolon', category: 'bottom', source: 'treasure', unlock: 'Hazine haritası kazısı veya kasa' },
  { id: 'cizmeli', name: 'Çizmeye sokulan pantolon', category: 'bottom', source: 'achievement', unlock: 'İlk ray hattını döşe (Demiryolcu başarımı)' },
  { id: 'etek', name: 'Etek', category: 'bottom', source: 'crate', unlock: 'Yüzen sandık veya hazine kasası' },
  { id: 'lastik-cizme', name: 'Lastik çizme', category: 'shoes', source: 'start', unlock: 'Başlangıç' },
  { id: 'bot', name: 'Bot', category: 'shoes', source: 'start', unlock: 'Başlangıç' },
  { id: 'sandalet', name: 'Sandalet', category: 'shoes', source: 'merchant', unlock: 'Gezgin tüccardan satın al' },
  { id: 'palet', name: 'Palet', category: 'shoes', source: 'treasure', unlock: 'Hazine haritası kazısı veya kasa' },
  { id: 'yuvarlak-gozluk', name: 'Yuvarlak gözlük', category: 'accessory', source: 'start', unlock: 'Başlangıç' },
  { id: 'gunes-gozlugu', name: 'Güneş gözlüğü', category: 'accessory', source: 'start', unlock: 'Başlangıç' },
  { id: 'sirt-sepeti', name: 'Sırt sepeti', category: 'accessory', source: 'collection', unlock: 'Ansiklopedide 30 tür yakala' },
  { id: 'atki', name: 'Atkı', category: 'accessory', source: 'achievement', unlock: '50 kombo yap (Ritim Ustası başarımı)' },
  { id: 'sakal', name: 'Sakal', category: 'accessory', source: 'boss', unlock: 'Koy patronunu yakala' },
  { id: 'biyik', name: 'Bıyık', category: 'accessory', source: 'crate', unlock: 'Yüzen sandık veya hazine kasası' },
  { id: 'kabuk-kolye', name: 'Deniz kabuğu kolye', category: 'accessory', source: 'treasure', unlock: 'Hazine haritası kazısı veya kasa' },
  { id: 'sirt-cantasi', name: 'Sırt çantası', category: 'accessory', source: 'order', unlock: 'Pano’da Usta Siparişi tamamla' },
  { id: 'balik-sapkasi', name: 'Balık şapka', category: 'hat', source: 'start', unlock: 'Başlangıç' },
  { id: 'ahtapot-sapkasi', name: 'Ahtapot şapka', category: 'hat', source: 'start', unlock: 'Başlangıç' },
  { id: 'kurbaga-bere', name: 'Kurbağa bere', category: 'hat', source: 'crate', unlock: 'Yüzen sandık veya hazine kasası' },
  { id: 'dalgic-maskesi', name: 'Dalgıç maskesi', category: 'hat', source: 'treasure', unlock: 'Hazine haritası kazısı veya kasa' },
  { id: 'cicek-taci', name: 'Çiçek tacı', category: 'hat', source: 'collection', unlock: 'Ansiklopedide 10 tür yakala' },
  { id: 'denizci-beresi', name: 'Denizci beresi', category: 'hat', source: 'achievement', unlock: 'İlk tekneni al (Denizci başarımı)' },
  { id: 'kulaklik', name: 'Kulaklık', category: 'hat', source: 'merchant', unlock: 'Gezgin tüccardan satın al' },
  { id: 'yaprak-sapka', name: 'Yaprak şapka', category: 'hat', source: 'order', unlock: 'Pano’da Usta Siparişi tamamla' },
  { id: 'yengec-taci', name: 'Yengeç taç', category: 'hat', source: 'boss', unlock: 'İskele patronunu yakala' },
  { id: 'fener-baslik', name: 'Fener başlık', category: 'hat', source: 'achievement', unlock: 'Altın balık tut (Altın Dokunuş başarımı)' },
  { id: 'bambu', name: 'Bambu olta', category: 'rod', source: 'start', unlock: 'Başlangıç', rodColor: 0x9b7138, floatColor: 0xe84545, lineColor: 0xf3e7c9 },
  { id: 'sakura', name: 'Sakura olta', category: 'rod', source: 'start', unlock: 'Başlangıç', rodColor: 0xc6537a, floatColor: 0xffc7dc, lineColor: 0xf4e8f0 },
  { id: 'mercan', name: 'Mercan olta', category: 'rod', source: 'treasure', unlock: 'Hazine haritası kazısı veya kasa', rodColor: 0xe36b52, floatColor: 0xffd166, lineColor: 0xffb49d },
  { id: 'buz-olta', name: 'Buz olta', category: 'rod', source: 'boss', unlock: 'Göl patronunu yakala', rodColor: 0x9cd9f2, floatColor: 0xffffff, lineColor: 0xc7efff },
  { id: 'lav', name: 'Lav olta', category: 'rod', source: 'crate', unlock: 'Yüzen sandık veya hazine kasası', rodColor: 0x4b2220, floatColor: 0xff7b24, lineColor: 0xe84a2a },
  { id: 'neon', name: 'Neon olta', category: 'rod', source: 'merchant', unlock: 'Gezgin tüccardan satın al', rodColor: 0x24233b, floatColor: 0x53ffbc, lineColor: 0xec5cff },
  { id: 'gokkusagi', name: 'Gökkuşağı olta', category: 'rod', source: 'achievement', unlock: 'Seviyenin 2 üstünde temiz av (Kusursuz başarımı)', rodColor: 0x8e5bd0, floatColor: 0xf2d14b, lineColor: 0x56c8ed },
  { id: 'korsan-olta', name: 'Korsan olta', category: 'rod', source: 'order', unlock: 'Pano’da Usta Siparişi tamamla', rodColor: 0x242329, floatColor: 0xd9483b, lineColor: 0xe7d9b8 },
  { id: 'altin-olta', name: 'Altın olta', category: 'rod', source: 'collection', unlock: 'Ansiklopedide 50 tür yakala', rodColor: 0xf2c14e, floatColor: 0xfff0a3, lineColor: 0xf6d779 },
  { id: 'balina-kemigi', name: 'Balina kemiği olta', category: 'rod', source: 'boss', unlock: 'Açık Deniz patronunu yakala', rodColor: 0xe8dfce, floatColor: 0x3d7e9c, lineColor: 0xb5dce7 },
  { id: 'balta-kazma', name: 'Balta-kazma', category: 'tool', source: 'start', unlock: 'Başlangıç' },
  { id: 'bakir-alet', name: 'Bakır alet görünümü', category: 'tool', source: 'start', unlock: 'Başlangıç' },
  { id: 'deniz-celigi', name: 'Deniz çeliği görünümü', category: 'tool', source: 'treasure', unlock: 'Hazine haritası kazısı veya kasa' },
  { id: 'lav-alet', name: 'Lav alet görünümü', category: 'tool', source: 'boss', unlock: 'Derin Çukur patronunu yakala' },
  { id: 'sedef-alet', name: 'Sedef alet görünümü', category: 'tool', source: 'collection', unlock: 'Ansiklopedide 40 tür yakala' },
  { id: 'marti', name: 'Martı yoldaş', category: 'companion', source: 'start', unlock: 'Başlangıç' },
  { id: 'kedi', name: 'Kedi yoldaş', category: 'companion', source: 'start', unlock: 'Başlangıç' },
  { id: 'yengec', name: 'Yengeç yoldaş', category: 'companion', source: 'crate', unlock: 'Yüzen sandık veya hazine kasası' },
  { id: 'papagan', name: 'Papağan yoldaş', category: 'companion', source: 'merchant', unlock: 'Gezgin tüccardan satın al' },
  { id: 'burun-capa', name: 'Çapa burun süsü', category: 'boatFigure', source: 'start', unlock: 'Başlangıç' },
  { id: 'burun-balik', name: 'Balık burun süsü', category: 'boatFigure', source: 'start', unlock: 'Başlangıç' },
  { id: 'burun-kabuk', name: 'Deniz kabuğu burun süsü', category: 'boatFigure', source: 'treasure', unlock: 'Hazine haritası kazısı veya kasa' },
];
export const WARDROBE_CATEGORIES: readonly WardrobeCategory[] = ['top', 'bottom', 'shoes', 'accessory', 'hat', 'rod', 'tool', 'companion', 'boatFigure'];
export const wardrobeItems = (category: WardrobeCategory) => WARDROBE.filter((item) => item.category === category);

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

// ---------- tekne: boya ve bayraklar ----------
export interface BoatPaint { id: string; name: string; color: number; source: 'start' | 'treasure' | 'boss' | 'event'; rarity: TreasureRarity }
/** color 0 = gövdenin kendi (kademeye göre) rengi. */
export const BOAT_PAINTS: readonly BoatPaint[] = [
  { id: 'varsayilan', name: 'Orijinal', color: 0, source: 'start', rarity: 'common' },
  { id: 'kirmizi', name: 'Kırmızı', color: 0xb8322c, source: 'start', rarity: 'common' },
  { id: 'mavi', name: 'Deniz Mavisi', color: 0x2c6fb0, source: 'start', rarity: 'common' },
  { id: 'yesil', name: 'Yosun Yeşili', color: 0x2f7a52, source: 'start', rarity: 'common' },
  { id: 'sari', name: 'Limon Sarısı', color: 0xe3b72a, source: 'start', rarity: 'common' },
  { id: 'beyaz', name: 'Beyaz', color: 0xeeeae0, source: 'start', rarity: 'common' },
  { id: 'lacivert', name: 'Derin Lacivert', color: 0x1a355b, source: 'start', rarity: 'common' },
  { id: 'turkuaz', name: 'Turkuaz', color: 0x1fa6a0, source: 'treasure', rarity: 'common' },
  { id: 'mercan', name: 'Mercan', color: 0xe36b52, source: 'treasure', rarity: 'rare' },
  { id: 'mor', name: 'Mor', color: 0x6a3ea1, source: 'treasure', rarity: 'rare' },
  { id: 'turuncu', name: 'Turuncu', color: 0xe27a24, source: 'treasure', rarity: 'rare' },
  { id: 'siyah', name: 'Gece Siyahı', color: 0x1d1d22, source: 'treasure', rarity: 'rare' },
  { id: 'pembe', name: 'Pembe', color: 0xe872a4, source: 'event', rarity: 'rare' },
  { id: 'altin', name: 'Altın Yaldız', color: 0xd9a928, source: 'boss', rarity: 'legend' },
];
export interface BoatFlag { id: string; name: string; bg: number; fg: number; pattern: 'solid' | 'hstripe' | 'vstripe' | 'diag' | 'cross'; symbol: string; source: 'start' | 'treasure' | 'boss' | 'event'; rarity: TreasureRarity }
export const BOAT_FLAGS: readonly BoatFlag[] = [
  { id: 'duz', name: 'Sade Beyaz', bg: 0xf4f1e8, fg: 0xf4f1e8, pattern: 'solid', symbol: '', source: 'start', rarity: 'common' },
  { id: 'capa', name: 'Çapa', bg: 0x1f4e79, fg: 0xf4f1e8, pattern: 'solid', symbol: '⚓', source: 'start', rarity: 'common' },
  { id: 'balik', name: 'Balık', bg: 0x2c8f6f, fg: 0xf4f1e8, pattern: 'solid', symbol: '🐟', source: 'start', rarity: 'common' },
  { id: 'dalga', name: 'Dalga', bg: 0x1f7a8c, fg: 0xf4f1e8, pattern: 'hstripe', symbol: '🌊', source: 'start', rarity: 'common' },
  { id: 'seritli', name: 'Kırmızı Şerit', bg: 0xf4f1e8, fg: 0xc0282d, pattern: 'hstripe', symbol: '', source: 'treasure', rarity: 'common' },
  { id: 'dikey', name: 'Mavi Dikey', bg: 0xf4f1e8, fg: 0x2c6fb0, pattern: 'vstripe', symbol: '', source: 'treasure', rarity: 'common' },
  { id: 'fener', name: 'Deniz Feneri', bg: 0x2b2b30, fg: 0xf2c14e, pattern: 'vstripe', symbol: '✦', source: 'treasure', rarity: 'rare' },
  { id: 'capraz', name: 'Çapraz', bg: 0xe3b72a, fg: 0x1d1d22, pattern: 'diag', symbol: '', source: 'treasure', rarity: 'rare' },
  { id: 'yildiz', name: 'Yıldız', bg: 0x1d1d22, fg: 0xffd75a, pattern: 'solid', symbol: '★', source: 'treasure', rarity: 'rare' },
  { id: 'korsan', name: 'Korsan', bg: 0x1d1d22, fg: 0xf4f1e8, pattern: 'solid', symbol: '☠', source: 'treasure', rarity: 'epic' },
  { id: 'hilal', name: 'Hilal ve Yıldız', bg: 0xc0282d, fg: 0xf4f1e8, pattern: 'solid', symbol: '☪', source: 'event', rarity: 'rare' },
  { id: 'hac', name: 'Haç', bg: 0xf4f1e8, fg: 0x2c6fb0, pattern: 'cross', symbol: '', source: 'event', rarity: 'rare' },
  { id: 'tac', name: 'Taç', bg: 0x6a3ea1, fg: 0xffd75a, pattern: 'solid', symbol: '♛', source: 'boss', rarity: 'epic' },
  { id: 'kaplan', name: 'Kaplan Çizgisi', bg: 0xe0902b, fg: 0x2b2b30, pattern: 'diag', symbol: '', source: 'boss', rarity: 'epic' },
];
export const boatPaintDef = (id: string) => BOAT_PAINTS.find((p) => p.id === id) ?? BOAT_PAINTS[0];
export const boatFlagDef = (id: string) => BOAT_FLAGS.find((f) => f.id === id) ?? BOAT_FLAGS[0];
export const BOAT_NAME_MAX = 20;
