// Köylü isimleri (tek yer): rastgele Türkçe adlar, oyuncu yeniden adlandırabilir. Sınıf başına dizi: g.npc[cls].names[i].
export type NameClass = 'fisher' | 'cleaner' | 'porter' | 'seller' | 'worker';
export const NPC_NAME_MAX = 16;
export const NPC_NAMES = [
  'Kemal', 'Zeynep', 'Hasan', 'Ayşe', 'Mehmet', 'Fatma', 'Ali', 'Emine', 'Mustafa', 'Hatice', 'İbrahim', 'Elif',
  'Yusuf', 'Meryem', 'Osman', 'Şükriye', 'Recep', 'Hülya', 'Cemal', 'Sevim', 'Rıza', 'Gülizar', 'Tahsin', 'Nermin',
  'Selim', 'Dilek', 'Murat', 'Pembe', 'Hüseyin', 'Aysel', 'Sabri', 'Nuray', 'Bekir', 'Leyla', 'Ferit', 'Kader',
  'Cahit', 'Songül', 'Necati', 'Yıldız', 'Halil', 'Gönül', 'Tarık', 'Melek', 'Orhan', 'Sultan', 'Kadir', 'Rabia',
  'Erol', 'Nilgün', 'Veli', 'Cennet', 'Davut', 'Havva', 'Nuri', 'Bahar', 'Sinan', 'Derya', 'Turgut', 'Şehriban',
] as const;
const CLS_ORDER: NameClass[] = ['fisher', 'cleaner', 'porter', 'seller', 'worker'];

/** Kayıtlı ad yoksa sınıf+sıraya göre sabit bir varsayılan (aynı sınıfta ilk 60 köylü farklı adlı). */
export function defaultNpcName(cls: NameClass, i: number): string {
  return NPC_NAMES[(CLS_ORDER.indexOf(cls) * 13 + i * 7) % NPC_NAMES.length];
}
export const cleanNpcName = (v: unknown): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, NPC_NAME_MAX) : '');
