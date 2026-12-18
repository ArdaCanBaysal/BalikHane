import { useState } from 'react';
import { SVG_ICONS } from './icons';

const ICONS = import.meta.glob('../assets/icons/*.png', {
  eager: true,
  import: 'default',
  query: '?url',
}) as Record<string, string>;

const ICON_FILES: Record<string, string> = {
  '🪙': 'coin', '🦪': 'pearl', '🪵': 'wood', '🪨': 'stone', '⛓️': 'iron', '⛓': 'iron',
  '🎣': 'rod', '🔪': 'knife', '🪣': 'bucket', '⛵': 'boat', '🏘️': 'village',
  '📋': 'contract', '🎯': 'objective', '🎥': 'camera', '🎨': 'graphics',
  '⌨': 'controls', '🔊': 'sound_on', '🔇': 'sound_off', '☀️': 'weather_sun',
  '🌇': 'time_sunset', '🌙': 'time_night', '🌅': 'time_dawn', '⛈️': 'weather_storm',
  '🌧️': 'weather_rain', '🌫️': 'weather_fog', '🌀': 'reel', '🧵': 'line',
  '🍀': 'luck', '⚡': 'rod_fast', '👑': 'crown', '🪝': 'bait_none', '🪱': 'bait_worm',
  '🦐': 'bait_shrimp', '✨': 'sparkle', '✅': 'unlocked', '🔒': 'locked',
  '💥': 'crit', '✋': 'auto_clean', '🪓': 'axe', '🧰': 'bench', '📥': 'queue',
  '📜': 'scroll', '🛤️': 'rail', '🏠': 'building_cabin', '⚒️': 'building_smith',
  '⛏️': 'building_quarry', '🗼': 'building_lighthouse', '🏛️': 'building_museum',
  '👥': 'villagers', '⚙️': 'gear', '⬆️': 'upgrade', '⭐': 'mastery', '🧺': 'porter',
  '🛒': 'cart', '🚃': 'wagon', '💨': 'speed', '📦': 'cargo', '🔀': 'rail_market',
  '🧮': 'sorter', '🔦': 'lamp', '🏗️': 'winch', '🚤': 'npc_boat', '📖': 'book',
  '🏆': 'trophy', '🎩': 'hat',
};

const norm = (e: string) => e.replace(/\uFE0F/g, '');
const SVG_HTML: Record<string, string> = {};
for (const [k, v] of Object.entries(SVG_ICONS)) SVG_HTML[norm(k)] = `<g fill="none" stroke="#1c2b33" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${v}</g>`;
const FILES: Record<string, string> = {};
for (const [k, v] of Object.entries(ICON_FILES)) FILES[norm(k)] = v;

/** 'svg' | 'png' | 'emoji': simgenin hangi biçimde çizildiği (dev sayfası için) */
export const iconKind = (emoji: string) => (SVG_HTML[norm(emoji)] ? 'svg' : FILES[norm(emoji)] && ICONS[`../assets/icons/${FILES[norm(emoji)]}.png`] ? 'png' : 'emoji');

export function Icon({ emoji, className = '' }: { emoji: string; className?: string }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const key = norm(emoji);
  const svg = SVG_HTML[key];
  if (svg) return <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
  const file = FILES[key];
  const src = file ? ICONS[`../assets/icons/${file}.png`] : undefined;

  if (!src || failedSrc === src) return <span className={`icon ${className}`} aria-hidden="true">{emoji}</span>;
  return <img className={`icon ${className}`} src={src} alt="" onError={() => setFailedSrc(src)} />;
}
