// Garip balıklar: normal balığın üstüne takılan nadir, komik aksesuarlar. Yalnız görsel + küçük satış primi.
// Stok anahtarındaki 4. alan bit alanıdır: bit0 = temiz av, bit1..3 = garip tür indisi (0 = yok). Eski kayıtlar (0/1) aynen geçerlidir.
export interface Quirk { id: string; name: string; emoji: string; mult: number }
/** İndis 1'den başlar (0 = garip değil). Yeni tür eklemek: sona satır ekle (en çok 7). */
export const QUIRKS: readonly Quirk[] = [
  { id: 'biyik', name: 'Bıyıklı', emoji: '🥸', mult: 1.15 },
  { id: 'sapka', name: 'Şapkalı', emoji: '🎩', mult: 1.2 },
  { id: 'gozluk', name: 'Gözlüklü', emoji: '🕶️', mult: 1.15 },
  { id: 'kravat', name: 'Kravatlı', emoji: '👔', mult: 1.2 },
  { id: 'yosun', name: 'Pırıltılı Yosunlu', emoji: '✨', mult: 1.25 },
  { id: 'tekgoz', name: 'Tek Gözlü', emoji: '👁️', mult: 1.1 },
  { id: 'sedef', name: 'Sedefli', emoji: '🐚', mult: 1.25 }, // yalnız adaların iç göllerinde (Buz Gölü, Lagün)
];
export const SEDEF = 7, SEDEF_CHANCE = 0.1;
export const QUIRK_CHANCE = 0.005; // oyuncu avında: binde 5
export const QUIRK_CHANCE_NPC = 0.0004; // NPC avında çok daha nadir
export const quirkMult = (q: number) => (q > 0 && q <= QUIRKS.length ? QUIRKS[q - 1].mult : 1);
export function rollQuirk(chance: number, rnd: () => number = Math.random) {
  return rnd() < chance ? 1 + Math.floor(rnd() * (QUIRKS.length - 1)) : 0;
}
