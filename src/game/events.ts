// Köy olayı zamanlayıcısı. Yalnızca oyuncu aktifken (tick quiet=false) olay üretir; çevrimdışı simülasyonda ilerlemez.
import { ROD_SKINS, BOAT_FLAGS, BOAT_PAINTS, WARDROBE, type TreasureRarity } from '../data/cosmetics';
import { DIG_SPOTS, MAP_MAX } from '../data/crates';
import { DAY_LENGTH } from '../data/balance';
import { EVENTS, FESTIVAL_END, FESTIVAL_START, TUCCAR_OFFERS, TUCCAR_PRICE, eventDef, nextEventGap, type EventId } from '../data/events';
import { BAITS, HATS } from '../data/balance';
import type { Game } from './state';
import { basePrice } from './logic';

export interface EventOffer { kind: 'hat' | 'skin' | 'paint' | 'flag' | 'wardrobe'; ref: string; price: number; sold: boolean }
export interface VillageEvent { id: EventId; left: number; offers: EventOffer[]; done: boolean }


/** Tüccarın satacakları: sahip olunmayan kozmetikler (boss ödülleri hariç), 4 adet. */
export function makeOffers(g: Game): EventOffer[] {
  const unit = Math.max(1, Math.round(basePrice(g.rod.lvl) * 10));
  const pool: { kind: EventOffer['kind']; ref: string; rarity: TreasureRarity }[] = [
    ...HATS.filter((h) => h.source !== 'boss' && h.source !== 'start' && !g.meta.hats.includes(h.id)).map((h) => ({ kind: 'hat' as const, ref: h.id, rarity: (h.source === 'treasure' ? 'epic' : 'rare') as TreasureRarity })),
    ...ROD_SKINS.filter((s) => s.source !== 'boss' && s.source !== 'start' && !g.meta.rodSkins.includes(s.id)).map((s) => ({ kind: 'skin' as const, ref: s.id, rarity: s.rarity })),
    ...BOAT_PAINTS.filter((p) => p.source !== 'boss' && p.source !== 'start' && !g.meta.boatPaints.includes(p.id)).map((p) => ({ kind: 'paint' as const, ref: p.id, rarity: p.rarity })),
    ...BOAT_FLAGS.filter((f) => f.source !== 'boss' && f.source !== 'start' && !g.meta.boatFlags.includes(f.id)).map((f) => ({ kind: 'flag' as const, ref: f.id, rarity: f.rarity })),
    ...WARDROBE.filter((w) => w.source === 'merchant' && !g.meta.wardrobe[w.category]?.includes(w.id)).map((w) => ({
      kind: 'wardrobe' as const,
      ref: w.id,
      rarity: (w.category === 'companion' || w.category === 'rod' ? 'rare' : 'common') as TreasureRarity,
    })),
  ];
  const out: EventOffer[] = [];
  while (out.length < TUCCAR_OFFERS && pool.length) {
    const [it] = pool.splice(Math.floor(Math.random() * pool.length), 1);
    out.push({ kind: it.kind, ref: it.ref, price: unit * TUCCAR_PRICE[it.rarity], sold: false });
  }
  return out;
}

/** Her tick'te çağrılır (yalnız quiet olmayan). Olay varsa süresi azalır; yoksa sayaç dolunca yenisi başlar. */
export function tickEvents(g: Game, dt: number, say: (t: string) => void, sfx?: (n: string) => void, fx?: (title: string, sub: string) => void) {
  const ev = g.event;
  if (ev) {
    ev.left -= dt;
    if (ev.left <= 0) {
      const d = eventDef(ev.id);
      g.event = null; g.eventT = nextEventGap();
      if (d) say(`${d.icon} ${d.name} sona erdi.`);
    }
    return;
  }
  g.eventT -= dt;
  // Festival rastgele seçilmez: akşam penceresi açılınca (sayaç yaklaşmışsa) başlar, gece sonuna kadar sürer.
  const f = g.day.t / DAY_LENGTH;
  const fest = f >= FESTIVAL_START[0] && f < FESTIVAL_START[1] && g.eventT < 400;
  if (g.eventT > 0 && !fest) return;
  const pool = EVENTS.filter((e) => e.id !== 'festival');
  const total = pool.reduce((s, e) => s + e.weight, 0);
  let x = Math.random() * total, pick = fest ? EVENTS.find((e) => e.id === 'festival')! : pool[0];
  if (!fest) for (const e of pool) { x -= e.weight; if (x <= 0) { pick = e; break; } }
  g.event = { id: pick.id, left: pick.id === 'festival' ? (FESTIVAL_END - f) * DAY_LENGTH : pick.dur, offers: pick.id === 'tuccar' ? makeOffers(g) : [], done: false };
  if (pick.id === 'tuccar' && !g.event.offers.length) { g.event = null; g.eventT = 60; return; }
  say(`${pick.icon} ${pick.name}: ${pick.desc}`);
  sfx?.('event');
  fx?.(`${pick.icon} ${pick.name}`, pick.desc);
}

/** Şişe/misafir ödülü. grantMap: hazine haritası vermeyi dener. */
export function eventReward(g: Game, id: EventId): { coins: number; baitId?: string; baitN?: number; map?: boolean } {
  const unit = basePrice(g.rod.lvl);
  const baitIds = BAITS.filter((b) => b.pack > 0).map((b) => b.id);
  if (id === 'sise') {
    const r = Math.random();
    const free = DIG_SPOTS.map((_, i) => i).filter((i) => !g.maps.includes(i));
    if (r < 0.2 && free.length && g.maps.length < MAP_MAX) { g.maps.push(free[Math.floor(Math.random() * free.length)]); return { coins: 0, map: true }; }
    if (r < 0.45) { const b = baitIds[Math.floor(Math.random() * Math.min(baitIds.length, 2))]; g.bait.counts[b] = (g.bait.counts[b] ?? 0) + 4; return { coins: 0, baitId: b, baitN: 4 }; }
    const c = Math.round(unit * 25); g.coins += c; g.earned += c; return { coins: c };
  }
  const b = baitIds[Math.floor(Math.random() * Math.min(baitIds.length, 2))];
  g.bait.counts[b] = (g.bait.counts[b] ?? 0) + 6;
  const c = Math.round(unit * 30); g.coins += c; g.earned += c;
  return { coins: c, baitId: b, baitN: 6 };
}
