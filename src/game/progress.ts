// Kontrat ve pazar talebi ilerlemesi: oyuncu (actions.ts) ve NPC hattı (tick.ts) aynı mantığı kullanır.
// say = bildirim işlevi; çevrimdışı simülasyonda sessiz (noop) verilir.
import { MARKET_DEMAND } from '../data/balance';
import { regionOfLevel } from '../data/fish';
import { hatPassive, marketDemandMultiplier, matchesMarketDemand, villageLevel } from './logic';
import type { ContractKind, Game } from './state';

export type Say = (text: string) => void;
export const quietSay: Say = () => {};

export function addRep(g: Game, n: number, say: Say, sfx?: (name: string) => void) {
  const before = villageLevel(g);
  g.rep += n * (1 + hatPassive(g, 'rep'));
  const after = villageLevel(g);
  if (after > before) { say(`🏘️ Köy seviyesi ${after}! Yeni binalar açıldı.`); sfx?.('fanfare'); }
}

export function progressContract(g: Game, kind: ContractKind, amount: number, say: Say, level = 0, size = 0) {
  const c = g.contract;
  if (!c || c.claimed || c.progress >= c.target || amount <= 0) return;
  if (c.kind !== kind) return;
  if (kind === 'catch' && c.minLevel > 0 && level < c.minLevel) return;
  if (kind === 'catch_big' && size < 1) return;
  const prev = c.progress;
  c.progress = Math.min(c.target, c.progress + amount);
  if (prev < c.target && c.progress >= c.target) say(`📋 Kontrat tamamlandı: ${c.title}! Pano'dan teslim et.`);
}

/** n adet `key` balığı satılırken pazar talebini ilerletir; talep çarpanından doğan ek sikkeyi döner. */
export function demandExtra(g: Game, key: string, n: number, value: number, behaviorOk = true): number {
  const d = g.marketDemand;
  if (!behaviorOk || !d.kind || d.progress >= d.target || !matchesMarketDemand(d.kind, key, d.behavior)) return 0;
  const eligible = Math.min(n, d.target - d.progress);
  d.progress += eligible;
  return value * eligible * (marketDemandMultiplier(d.kind) - 1);
}

/** Satıştan sonra: talep az önce tamamlandıysa ödül ve sıfırlama. */
export function settleDemand(g: Game, wasIncomplete: boolean, say: Say, sfx?: (name: string) => void) {
  const d = g.marketDemand;
  if (!(wasIncomplete && d.progress >= d.target)) return false;
  addRep(g, 3 + regionOfLevel(g.rod.lvl) * 2, say, sfx);
  g.mUsed *= MARKET_DEMAND.satRelief;
  d.kind = null; d.behavior = null; d.target = 0; d.progress = 0; d.remaining = MARKET_DEMAND.cooldown;
  say('Pazar talebi tamamlandı! İtibar kazandın ve doygunluk azaldı.');
  return true;
}
