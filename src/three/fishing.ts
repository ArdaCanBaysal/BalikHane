import { QUIRK_CHANCE, SEDEF, SEDEF_CHANCE, rollQuirk } from '../data/quirks';
import { FISHING, type BaitDef } from '../data/balance';
import { fishByLevel, regionOfLevel, REGIONS, type FishDef } from '../data/fish';
import { baitTargets, hatPassive, rollLevel, rollSize, takili, agacEtki } from '../game/logic';
import { getG } from '../game/store';

export interface Bite {
  level: number;
  z: number;
  off: number;
  boss: boolean;
  weird: boolean;
  /** garip tür (0 yok) */
  q: number;
  baitTargeted: boolean;
  def: FishDef;
}

export function rollBite(g: ReturnType<typeof getG>, region: number, day: number, storm: number, bait: BaitDef, school = false, icGol = false): Bite {
  if (Math.random() < FISHING.weirdChance * (1 + hatPassive(g, 'weird'))) return { level: 1, z: 0, off: 0, boss: false, weird: true, q: 0, baitTargeted: false, def: fishByLevel(1) };
  const rolled = rollLevel(g, region, Math.random, bait.luckBonus);
  const targets = baitTargets(bait.id, region, g.rod.lvl);
  const baitTargeted = targets.length > 0 && Math.random() < bait.targetChance;
  // balık sürüsü: ortalamadan bir seviye iyi (bölge tavanını aşmadan)
  const level = baitTargeted ? targets[Math.floor(Math.random() * targets.length)].level : school ? Math.min(REGIONS[region].max, rolled.level + 1) : rolled.level;
  const off = baitTargeted ? level - Math.min(REGIONS[region].max, Math.max(REGIONS[region].min, g.rod.lvl)) : rolled.off;
  const def = fishByLevel(level);
  const boss = def.boss && !g.boss[regionOfLevel(level)];
  const nightBoost = 1 + (1 - day) * 0.15;
  return {
    level,
    z: rollSize(g, false, Math.random, (1 + storm) * nightBoost * bait.sizeBoost * (icGol ? 1.6 : 1) * (1 + agacEtki(g, 'iri')) * (takili(g, 'sabirli') ? 1.8 : takili(g, 'seri') ? 0.6 : 1), bait.luckBonus),
    off: Math.max(off, level - g.rod.lvl),
    boss,
    weird: false,
    q: icGol && Math.random() < SEDEF_CHANCE ? SEDEF : rollQuirk(QUIRK_CHANCE), // iç göl: iri balık sık, sedefli tür yalnız burada
    baitTargeted,
    def,
  };
}
