// Köy olayları (tek yer). Yeni olay eklemek: EVENTS'e satır + game/events.ts'te başlangıç/ödül + three/eventVisuals.ts'te görünüm.
export type EventId = 'tuccar' | 'festival' | 'sise' | 'misafir';
export interface EventDef {
  id: EventId; name: string; icon: string; desc: string;
  /** süre (sn) */ dur: number; weight: number;
  /** mini harita işareti ve kıyıdaki yeri [x, z] */ pos: readonly [number, number];
  /** E ile etkileşilen olay mı (şişe, misafir) */ interact?: string;
}
export const EVENTS: readonly EventDef[] = [
  { id: 'tuccar', name: 'Gezgin Tüccar', icon: '🧙', desc: 'Pazarın yanında yarım saat kalır; kozmetik satar.', dur: 1800, weight: 3, pos: [9.5, 35.5] },
  { id: 'festival', name: 'Festival Günü', icon: '🎉', desc: 'Köy süslendi: kısa süre satış fiyatı +%10.', dur: 150, weight: 3, pos: [1, 30] },
  { id: 'sise', name: 'Kıyıya Vuran Şişe', icon: '🍾', desc: 'İskele başında bir şişe: içinden küçük ödül ya da hazine haritası çıkabilir.', dur: 420, weight: 3, pos: [4, 51.5], interact: 'Şişeyi al' },
  { id: 'misafir', name: 'Misafir Balıkçı', icon: '🎣', desc: 'Yabancı bir balıkçı kıyıda küçük bir hediye bıraktı.', dur: 300, weight: 2, pos: [-4.5, 51.5], interact: 'Hediyeyi al' },
];
export const eventDef = (id: string) => EVENTS.find((e) => e.id === id);
export const EVENT_GAP: readonly [number, number] = [480, 900]; // iki olay arası (sn), oyuncu aktifken
export const EVENT_FIRST: readonly [number, number] = [300, 480];
const rr = (a: number, b: number) => a + Math.random() * (b - a);
export const nextEventGap = () => rr(EVENT_GAP[0], EVENT_GAP[1]);
export const firstEventGap = () => rr(EVENT_FIRST[0], EVENT_FIRST[1]);
export const FESTIVAL_BONUS = 0.1; // satış fiyatına, üst sınır
export const TUCCAR_OFFERS = 4;
/** Tüccar fiyatı: balık değerinin (basePrice×10) katı, nadirliğe göre. */
export const TUCCAR_PRICE: Record<'common' | 'rare' | 'epic' | 'legend', number> = { common: 6, rare: 16, epic: 40, legend: 100 };
