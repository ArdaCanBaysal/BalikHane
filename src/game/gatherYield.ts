import { GATHER } from '../data/balance';

export function gatherYield(toolLevel: number, gold = false) {
  let amount = 1;
  for (const tier of GATHER.yieldTiers) {
    if (toolLevel < tier.level) break;
    amount = tier.amount;
  }
  return amount * (gold ? GATHER.goldMultiplier : 1);
}

export function nextGatherTier(toolLevel: number) {
  return GATHER.yieldTiers.find((tier) => tier.level > toolLevel) ?? null;
}
