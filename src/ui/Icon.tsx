import { useState } from 'react';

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

export function Icon({ emoji, className = '' }: { emoji: string; className?: string }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const file = ICON_FILES[emoji];
  const src = file ? ICONS[`../assets/icons/${file}.png`] : undefined;

  if (!src || failedSrc === src) return <span className={`icon ${className}`} aria-hidden="true">{emoji}</span>;
  return <img className={`icon ${className}`} src={src} alt="" onError={() => setFailedSrc(src)} />;
}
