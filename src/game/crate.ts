// Kasa açılışını başlatır: sonuç (seed ile) animasyondan ÖNCE belirlenir, ekran yalnız gösterir.
import type { CrateSource } from '../data/crates';
import { A } from './store';
import { getUi, setUi } from './ui';

export function openCrateUi(source: CrateSource) {
  if (getUi().crate) return;
  const seed = Math.floor(Math.random() * 2147483647);
  const res = A.openCrate(source, seed) as { id: string; dupe: boolean; coins: number } | false;
  if (!res) return;
  setUi({ crate: { source, seed, id: res.id, dupe: res.dupe, coins: res.coins } });
}
export const closeCrateUi = () => setUi({ crate: null });
