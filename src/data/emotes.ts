// Emote listesi (tek yer). Animasyon: three/emotes.ts. Durum bir `emote` alanından okunur (ui.emote) ki sonra ağ üstünden gönderilebilsin.
export type EmoteId = 'wave' | 'salute' | 'jump' | 'dance' | 'help' | 'fish' | 'laugh' | 'sad';
export interface EmoteDef { id: EmoteId; name: string; emoji: string; dur: number }
export const EMOTES: readonly EmoteDef[] = [
  { id: 'wave', name: 'El salla', emoji: '👋', dur: 2.6 },
  { id: 'salute', name: 'Selam', emoji: '🫡', dur: 2.2 },
  { id: 'jump', name: 'Zıpla', emoji: '🤸', dur: 1.8 },
  { id: 'dance', name: 'Dans', emoji: '💃', dur: 4.2 },
  { id: 'help', name: 'Yardım!', emoji: '🆘', dur: 3 },
  { id: 'fish', name: 'Bak balık!', emoji: '🐟', dur: 2.6 },
  { id: 'laugh', name: 'Gül', emoji: '😂', dur: 2.6 },
  { id: 'sad', name: 'Üzül', emoji: '😢', dur: 3 },
];
export const emoteDef = (id: string) => EMOTES.find((e) => e.id === id);
