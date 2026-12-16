// NPC sınıf siluetleri, kıyafet katmanları, aksesuarlar ve yükseltme kademesi görselleri.
import * as THREE from 'three';
import type { Game } from '../game/state';
import type { CharacterOptions, NpcOutfit } from './humans';
import { PALETTE, ROUGHNESS } from './palette';
import { box, cyl } from './primitives';

export type NpcKind = 'fisher' | 'cleaner' | 'porter' | 'seller' | 'worker';
export type WorkerVariant = 'lumber' | 'miner';

export interface CharacterParts {
  group: THREE.Group;
  torso: THREE.Mesh;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  handL: THREE.Object3D;
}

/** NPC sınıfının yükseltme puanına göre 0–3 arası görsel kademe döndürür. */
export function npcTier(g: Game, kind: NpcKind): number {
  let score = 0;
  if (kind === 'fisher') score = (g.npc.fisher.mastery - 1) + g.npc.fisher.speed + g.npc.fisher.bucket;
  else if (kind === 'cleaner') score = (g.npc.cleaner.mastery - 1) + g.npc.cleaner.speed;
  else if (kind === 'porter') score = g.npc.porter.speed + g.npc.porter.cap + (g.npc.porter.cart ? 4 : 0);
  else if (kind === 'seller') score = g.npc.seller.speed + g.npc.seller.haggle;
  else score = g.npc.worker.speed + g.npc.worker.iron;

  if (kind === 'fisher') return score >= 18 ? 3 : score >= 9 ? 2 : score >= 3 ? 1 : 0;
  if (kind === 'cleaner') return score >= 15 ? 3 : score >= 7 ? 2 : score >= 2 ? 1 : 0;
  if (kind === 'porter') return score >= 16 ? 3 : score >= 8 ? 2 : score >= 2 ? 1 : 0;
  if (kind === 'seller') return score >= 14 ? 3 : score >= 7 ? 2 : score >= 2 ? 1 : 0;
  return score >= 10 ? 3 : score >= 5 ? 2 : score >= 1 ? 1 : 0;
}

const BASE_LOOK: Record<NpcOutfit, CharacterOptions> = {
  fisher: {
    shirt: 0x3f8fa8, pants: 0x3a4a5a, skin: 0xe9bb90, hat: 0xd9c27a, band: 0x2f6585,
    hatStyle: 'brim', pack: 'creel', outfit: 'fisher', build: { torsoW: 1, torsoD: 1 },
  },
  cleaner: {
    shirt: 0xf2efe6, pants: 0x4a5258, skin: 0xf0c49c, hat: 0xf7f3ea, band: 0x8b99a2,
    apron: true, hatStyle: 'cap', pack: 'pouch', outfit: 'cleaner', build: { torsoW: 0.98, torsoD: 0.98 },
  },
  porter: {
    shirt: 0x9a6f40, pants: 0x4a3a2a, skin: 0xd9a678, hat: 0x7a5533, band: 0xd9483b,
    hatStyle: 'beanie', pack: 'yoke', outfit: 'porter', build: { torsoW: 1.14, torsoD: 1.1 },
  },
  seller: {
    shirt: 0xc75b43, pants: 0x4a3a2a, skin: 0xe3b184, hat: 0xd9c27a, band: 0x3f7f5f,
    hatStyle: 'merchant', pack: 'pouch', outfit: 'seller', build: { torsoW: 1.04, torsoD: 1.05 },
  },
  lumber: {
    shirt: 0x5d9c4a, pants: 0x4a4a3a, skin: 0xe0b088, hat: 0xe2b85a, band: 0x2f3438,
    hatStyle: 'helmet', pack: 'belt', outfit: 'lumber', build: { torsoW: 1.08, torsoD: 1.04 },
  },
  miner: {
    shirt: 0x6f7c85, pants: 0x3f454a, skin: 0xe0b088, hat: 0xd8a848, band: 0x4a3320,
    hatStyle: 'helmet', pack: 'belt', outfit: 'miner', build: { torsoW: 1.08, torsoD: 1.04 },
  },
};

export function getNpcLook(kind: NpcKind, tier: number, variant: WorkerVariant = 'lumber'): CharacterOptions {
  const key: NpcOutfit = kind === 'worker' ? variant : kind;
  const base = BASE_LOOK[key];
  const band = tier >= 3 ? PALETTE.metal.goldWarm : tier === 2 ? PALETTE.accent.blue : base.band;
  return { ...base, band: tier >= 2 && kind === 'seller' ? 0x2f6b52 : band, tier };
}

/** Ortak gövde üzerine sınıfa özgü siluet, kıyafet, aksesuar ve kademe detayları ekler. */
export function applyNpcOutfit(parts: CharacterParts, c: CharacterOptions) {
  const outfit = c.outfit;
  if (!outfit) return;

  const tier = c.tier ?? 0;
  const { torso, head, armL, armR, legL, legR } = parts;
  const trimColor = tier >= 3 ? PALETTE.metal.goldWarm : tier === 2 ? PALETTE.metal.steelLight : tier === 1 ? PALETTE.metal.brass : c.band;
  const trimOpts = tier >= 2 ? { metalness: 0.55, roughness: ROUGHNESS.metalBrushed } : { roughness: ROUGHNESS.painted };

  if (outfit === 'fisher') {
    torso.add(
      box(0.11, 0.42, 0.04, c.band, -0.09, -0.01, 0.135),
      box(0.11, 0.42, 0.04, c.band, 0.09, -0.01, 0.135),
      box(0.28, 0.07, 0.16, c.hat, 0, 0.21, 0.02),
      box(0.08, 0.10, 0.08, PALETTE.accent.buoy, 0.21, -0.18, 0.02),
    );
    for (const leg of [legL, legR]) leg.add(cyl(0.072, 0.075, 0.12, c.band, 0, -0.52, 0, 7));
    if (tier >= 1) {
      for (const s of [-1, 1]) torso.add(box(0.08, 0.05, 0.12, trimColor, s * 0.16, 0.21, 0, trimOpts));
    }
    if (tier >= 2) torso.add(box(0.09, 0.07, 0.04, trimColor, 0.09, -0.10, 0.155, trimOpts));
    if (tier >= 3) head.add(box(0.06, 0.05, 0.03, PALETTE.metal.gold, 0, 0.315, 0.205, { metalness: 0.65, roughness: ROUGHNESS.metalPolished }));
    return;
  }

  if (outfit === 'cleaner') {
    for (const arm of [armL, armR]) arm.add(cyl(0.058, 0.054, 0.09, PALETTE.wall.cool, 0, -0.18, 0, 7));
    torso.add(
      box(0.05, 0.22, 0.11, PALETTE.wall.linen, -0.21, -0.25, 0.03),
      box(0.06, 0.14, 0.06, PALETTE.stone.dark, 0.21, -0.21, -0.02),
    );
    if (tier >= 1) torso.add(box(0.28, 0.04, 0.04, trimColor, 0, 0.18, 0.135, trimOpts));
    if (tier >= 2) torso.add(box(0.05, 0.18, 0.08, trimColor, -0.20, -0.18, -0.05, trimOpts));
    if (tier >= 3) head.add(box(0.07, 0.045, 0.03, PALETTE.metal.gold, 0, 0.34, 0.195, { metalness: 0.65, roughness: ROUGHNESS.metalPolished }));
    return;
  }

  if (outfit === 'porter') {
    torso.add(
      box(0.46, 0.10, 0.22, PALETTE.wood.walnut, 0, 0.21, 0),
      box(0.32, 0.34, 0.04, PALETTE.wood.dark, 0, -0.02, 0.145),
      cyl(0.07, 0.07, 0.05, PALETTE.accent.rope, -0.25, -0.18, 0.02, 8),
    );
    if (tier >= 1) {
      for (const s of [-1, 1]) torso.add(box(0.11, 0.07, 0.26, trimColor, s * 0.19, 0.24, 0, trimOpts));
    }
    if (tier >= 2) torso.add(box(0.12, 0.06, 0.04, trimColor, 0, -0.22, 0.145, trimOpts));
    if (tier >= 3) torso.add(box(0.09, 0.09, 0.03, PALETTE.metal.gold, 0, 0.08, 0.17, { metalness: 0.65, roughness: ROUGHNESS.metalPolished }));
    return;
  }

  if (outfit === 'seller') {
    const scroll = cyl(0.032, 0.032, 0.22, PALETTE.wall.linen, -0.22, -0.16, 0.04, 7);
    scroll.rotation.x = 0.25;
    torso.add(
      box(0.12, 0.46, 0.045, c.shirt, -0.10, -0.06, 0.13),
      box(0.12, 0.46, 0.045, c.shirt, 0.10, -0.06, 0.13),
      box(0.36, 0.20, 0.16, c.shirt, 0, -0.26, -0.06),
      cyl(0.115, 0.135, 0.07, c.band, 0, 0.23, 0.01, 8),
      scroll,
    );
    if (tier >= 1) {
      for (const s of [-1, 1]) torso.add(box(0.08, 0.04, 0.14, trimColor, s * 0.17, 0.22, 0, trimOpts));
    }
    if (tier >= 2) {
      const medal = cyl(0.045, 0.045, 0.025, PALETTE.metal.goldWarm, 0, 0.10, 0.15, 8, { metalness: 0.65, roughness: ROUGHNESS.metalPolished });
      medal.rotation.x = Math.PI / 2;
      torso.add(medal);
    }
    if (tier >= 3) torso.add(box(0.37, 0.04, 0.17, PALETTE.metal.goldWarm, 0, -0.35, -0.06, { metalness: 0.55, roughness: ROUGHNESS.metalBrushed }));
    return;
  }

  // lumber / miner
  for (const s of [-1, 1]) torso.add(box(0.07, 0.44, 0.29, c.band, s * 0.10, 0, 0));
  if (outfit === 'miner') {
    torso.add(
      box(0.12, 0.15, 0.10, PALETTE.stone.ore, 0.22, -0.19, 0.02),
      box(0.07, 0.06, 0.06, PALETTE.metal.ironLight, 0.22, -0.12, 0.02, { metalness: 0.6, roughness: ROUGHNESS.metalBrushed }),
    );
  } else {
    torso.add(box(0.10, 0.14, 0.09, PALETTE.wood.oakDark, -0.22, -0.19, 0.02));
  }
  if (tier >= 1) {
    for (const s of [-1, 1]) torso.add(box(0.09, 0.05, 0.16, trimColor, s * 0.17, 0.22, 0, trimOpts));
  }
  if (tier >= 2) torso.add(box(0.11, 0.06, 0.04, trimColor, 0, -0.22, 0.14, trimOpts));
  if (tier >= 3) head.add(box(0.08, 0.04, 0.04, PALETTE.metal.gold, 0, 0.39, 0.12, { metalness: 0.65, roughness: ROUGHNESS.metalPolished }));
}
