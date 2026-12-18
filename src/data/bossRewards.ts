// Bölge patronu ilk kez yenilince verilen kalıcı ödüller (tek yer). Dizin = bölge numarası (0..4).
export interface BossReward { kind: 'hat' | 'skin' | 'paint' | 'flag'; ref: string; label: string }
export interface BossRewardSet { items: BossReward[]; rep: number }
export const BOSS_REWARDS: readonly BossRewardSet[] = [
  { items: [{ kind: 'hat', ref: 'tac', label: 'Balıkçı Tacı' }], rep: 15 },
  { items: [{ kind: 'skin', ref: 'buz', label: 'Olta kaplaması: Buz Mavisi' }], rep: 30 },
  { items: [{ kind: 'flag', ref: 'kaplan', label: 'Tekne bayrağı: Kaplan Çizgisi' }], rep: 45 },
  { items: [{ kind: 'hat', ref: 'amiral', label: 'Amiral Şapkası' }], rep: 60 },
  { items: [{ kind: 'skin', ref: 'kor', label: 'Olta kaplaması: Köz Kırmızısı' }, { kind: 'paint', ref: 'altin', label: 'Tekne boyası: Altın Yaldız' }, { kind: 'flag', ref: 'tac', label: 'Tekne bayrağı: Taç' }], rep: 100 },
];
