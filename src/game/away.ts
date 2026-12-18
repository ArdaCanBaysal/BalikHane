// Çevrimdışı geçen sürenin saf hesabı. Tarayıcıdan bağımsız: store.ts ve server/ birlikte kullanır.
import { offlineEff, offlineLimit, sim } from './logic';
import type { Game } from './state';
import { emptyReport, tick, type TickReport } from './tick';

export interface OfflineReport extends TickReport { seconds: number }

/** g'yi yerinde ilerletir. Süre eşiğin altındaysa hiçbir şey yapmaz ve null döner. */
export function advanceAway(g: Game, seconds: number, full = false): OfflineReport | null {
  if (!Number.isFinite(seconds) || seconds < (full ? 10 : 60)) return null;
  const clamped = Math.min(seconds, full ? 2 * 3600 : offlineLimit(g));
  const used = clamped * (full ? 1 : offlineEff(g));
  const rep = emptyReport();
  const step = used > 3600 ? 4 : 2;
  sim.offline = true;
  try { for (let t = 0; t < used; t += step) tick(g, Math.min(step, used - t), rep, false, true); } finally { sim.offline = false; }
  g.seen = Math.max(g.seen, Date.now());
  return { ...rep, seconds: clamped };
}
