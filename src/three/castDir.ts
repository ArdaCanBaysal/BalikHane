// Kıyıdan olta atış yönü: oyuncunun baktığı yön; orada su yoksa en yakın suya bakan yön.
import { isLand } from './layout';

export const CAST_SAMPLES = [5, 8, 11];
const STEP = (5 * Math.PI) / 180;

export interface CastDir { dx: number; dz: number; angle: number; corrected: boolean; fallback: boolean }

const wet = (x: number, z: number, a: number) => CAST_SAMPLES.every((d) => !isLand(x + Math.sin(a) * d, z + Math.cos(a) * d));

/** (x,z)'de duran, `yaw`'a bakan oyuncunun atış yönü. Su bulunamazsa (fbDx,fbDz) iskele yönü. */
export function shoreCastDir(x: number, z: number, yaw: number, fbDx: number, fbDz: number): CastDir {
  for (let k = 0; k <= 36; k++) {
    for (const s of k === 0 ? [1] : [1, -1]) {
      const a = yaw + s * k * STEP;
      if (wet(x, z, a)) return { dx: Math.sin(a), dz: Math.cos(a), angle: a, corrected: k > 0, fallback: false };
    }
  }
  return { dx: fbDx, dz: fbDz, angle: Math.atan2(fbDx, fbDz), corrected: true, fallback: true };
}
