import { GATHER } from '../data/balance';

export function gatherYield(toolLevel: number, gold = false, kind?: 'wood' | 'stone', traitId?: string | null) {
  let amount = 2;
  for (const tier of GATHER.yieldTiers) {
    if (toolLevel < tier.level) break;
    amount = tier.amount;
  }
  const base = amount * (gold ? GATHER.goldMultiplier : 1);
  if (traitId === 'tasli') {
    if (kind === 'stone') return base * 2;
    if (kind === 'wood') return Math.max(1, Math.floor(base / 2));
  }
  return base;
}

export function nextGatherTier(toolLevel: number) {
  return GATHER.yieldTiers.find((tier) => tier.level > toolLevel) ?? null;
}
