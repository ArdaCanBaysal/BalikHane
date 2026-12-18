import { MISC } from './misc';
import { RES } from './res';
import { TOWN } from './town';

/** Anahtar: emoji (U+FE0F'siz) ya da ad. Değer: 24x24 viewBox içine SVG iç işaretlemesi. */
export const SVG_ICONS: Record<string, string> = { ...RES, ...TOWN, ...MISC };
