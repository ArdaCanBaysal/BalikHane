import type { Game } from './state';

export type ForemanTask =
  | 'wood' | 'stone' | 'brick'
  | 'cleaner' | 'seller' | 'porter'
  | 'fisher-0' | 'fisher-1' | 'fisher-2' | 'fisher-3' | 'fisher-4';

export interface ForemanActivity { kind: ForemanTask | null; left: number }

export const FOREMAN_MULTIPLIER = 1.4;
export const FOREMAN_WINDOW = 10;

const FOREMAN_LABELS: Record<ForemanTask, string> = {
  wood: 'Oduncular',
  stone: 'Taşçılar',
  brick: 'Ocakçılar',
  cleaner: 'Soyucular',
  seller: 'Satıcılar',
  porter: 'Hamallar',
  'fisher-0': 'İskele balıkçıları',
  'fisher-1': 'Gölet balıkçıları',
  'fisher-2': 'Koy balıkçıları',
  'fisher-3': 'Açık deniz balıkçıları',
  'fisher-4': 'Açık deniz balıkçıları',
};

export function fisherForemanTask(region: number): ForemanTask {
  return `fisher-${Math.max(0, Math.min(4, Math.floor(region)))}` as ForemanTask;
}

export function foremanLabel(task: ForemanTask): string {
  return FOREMAN_LABELS[task];
}

export function foremanWorkerCount(g: Game, task: ForemanTask): number {
  switch (task) {
    case 'wood': return g.npc.worker.wood;
    case 'stone': return g.npc.worker.stone;
    case 'brick': return g.npc.worker.brick;
    case 'cleaner': return g.npc.cleaner.n;
    case 'seller': return g.npc.seller.n;
    case 'porter': return g.npc.porter.n;
    case 'fisher-0': return g.npc.fisher.assign[0] ?? 0;
    case 'fisher-1': return g.npc.fisher.assign[1] ?? 0;
    case 'fisher-2': return g.npc.fisher.assign[2] ?? 0;
    case 'fisher-3': return g.npc.fisher.assign[3] ?? 0;
    case 'fisher-4': return g.npc.fisher.assign[4] ?? 0;
  }
}

export function foremanSeconds(task: ForemanTask, dt: number, activities: readonly ForemanActivity[]): number {
  let left = 0;
  for (const activity of activities) {
    if (activity.kind === task && Number.isFinite(activity.left)) left = Math.max(left, activity.left);
  }
  return Math.min(dt, left);
}
