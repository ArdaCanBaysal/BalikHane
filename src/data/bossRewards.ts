// Bölge patronu ilk kez yenilince verilen kalıcı ödüller (tek yer). Dizin = bölge numarası (0..4).
export interface BossReward { kind: 'hat' | 'skin' | 'paint' | 'flag' | 'wardrobe'; ref: string; label: string }
export interface BossRewardSet { items: BossReward[]; rep: number }
export const BOSS_REWARDS: readonly BossRewardSet[] = [
  { items: [{ kind: 'hat', ref: 'tac', label: 'Balıkçı Tacı' }, { kind: 'wardrobe', ref: 'yengec-taci', label: 'Gardırop: Yengeç taç' }], rep: 15 },
  { items: [{ kind: 'skin', ref: 'buz', label: 'Olta kaplaması: Buz Mavisi' }, { kind: 'wardrobe', ref: 'buz-olta', label: 'Gardırop: Buz olta' }], rep: 30 },
  { items: [{ kind: 'flag', ref: 'kaplan', label: 'Tekne bayrağı: Kaplan Çizgisi' }, { kind: 'wardrobe', ref: 'sakal', label: 'Gardırop: Sakal' }], rep: 45 },
  { items: [{ kind: 'hat', ref: 'amiral', label: 'Amiral Şapkası' }, { kind: 'wardrobe', ref: 'kaptan-ceket', label: 'Gardırop: Kaptan ceketi' }, { kind: 'wardrobe', ref: 'balina-kemigi', label: 'Gardırop: Balina kemiği olta' }], rep: 60 },
  { items: [{ kind: 'skin', ref: 'kor', label: 'Olta kaplaması: Köz Kırmızısı' }, { kind: 'paint', ref: 'altin', label: 'Tekne boyası: Altın Yaldız' }, { kind: 'flag', ref: 'tac', label: 'Tekne bayrağı: Taç' }, { kind: 'wardrobe', ref: 'lav-alet', label: 'Gardırop: Lav alet görünümü' }], rep: 100 },
];
