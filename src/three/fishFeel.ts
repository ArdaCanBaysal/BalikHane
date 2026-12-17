import { SIZES } from '../data/balance';
import { clamp } from './minigames/shared';

/** Sunum ölçeği; seviye ve boy/nadirlik arttıkça av daha ağır hissedilir. */
export function fishFeelScale(level: number, z: number, boss: boolean) {
  const size = SIZES[clamp(z, 0, SIZES.length - 1)];
  const sizeScale = size.scale / SIZES[0].scale;
  const levelScale = clamp((level - 1) / 49, 0, 1);
  return 0.7 + sizeScale * 0.3 + levelScale * 0.25 + (z >= 2 ? 0.1 : 0) + (boss ? 0.15 : 0);
}
