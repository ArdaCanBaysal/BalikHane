// NPC sınıf siluetleri, kıyafet katmanları, aksesuarlar ve yükseltme kademesi görselleri.
import * as THREE from 'three';
import type { Game } from '../game/state';
import type { CharacterOptions, NpcOutfit } from './humans';
import { PALETTE, ROUGHNESS, std } from './palette';
import { box, cyl, mesh, sharedGeometry } from './primitives';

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

const RUBBER = 0xf2c230;
const BASE_LOOK: Record<NpcOutfit, CharacterOptions> = {
  fisher: {
    shirt: 0x3f8fa8, pants: 0x34557a, skin: 0xe9bb90, hat: 0xd9c27a, band: 0x2f6585, hair: 0x5a3a22, hairStyle: 1,
    hatStyle: 'brim', pack: 'bedroll', outfit: 'fisher', build: { torsoW: 1, torsoD: 1 },
  },
  cleaner: {
    shirt: 0x4f7ea3, pants: 0x3a4650, skin: 0xf0c49c, hat: 0x4f7ea3, band: 0x2f4f6a, hair: 0x2a2118, hairStyle: 1,
    apron: true, hatStyle: 'cap', pack: 'none', outfit: 'cleaner', gloves: RUBBER, boots: 0x2c3238, build: { torsoW: 0.98, torsoD: 0.98 },
  },
  porter: {
    shirt: 0xd9c7a0, pants: 0x4a3a2a, skin: 0xd9a678, hat: 0xe8dcc0, band: 0xd9483b, hair: 0x4a3322, hairStyle: 1,
    hatStyle: 'bandana', pack: 'none', outfit: 'porter', vest: 0x7a4e2b, build: { torsoW: 1.1, torsoD: 1.08 },
  },
  seller: {
    shirt: 0xc4473a, pants: 0x4a3a2a, skin: 0xe3b184, hat: 0x7a4e2b, band: 0xd9483b, hair: 0x8a7560, hairStyle: 1,
    apron: true, apronColor: 0xc9b28a, noHat: true, hatStyle: 'cowboy', pack: 'pouch', outfit: 'seller', build: { torsoW: 1.04, torsoD: 1.05 },
  },
  lumber: {
    shirt: 0x5d9c4a, pants: 0x4a5a3a, skin: 0xe0b088, hat: 0xd9c79a, band: 0x2f3438, hair: 0x5a3a22, hairStyle: 1,
    suspenders: 0x2a2f2a, hatStyle: 'helmet', pack: 'belt', outfit: 'lumber', build: { torsoW: 1.08, torsoD: 1.04 },
  },
  miner: {
    shirt: 0x6f7c85, pants: 0x3f454a, skin: 0xe0b088, hat: 0xd8a848, band: 0x4a3320, hair: 0x3a2a1c, hairStyle: 1,
    vest: 0x5c3e24, beard: true, kneePads: true, hatStyle: 'helmet', pack: 'belt', outfit: 'miner', build: { torsoW: 1.08, torsoD: 1.04 },
  },
};

export function getNpcLook(kind: NpcKind, tier: number, variant: WorkerVariant = 'lumber'): CharacterOptions {
  const key: NpcOutfit = kind === 'worker' ? variant : kind;
  const look: CharacterOptions = { ...BASE_LOOK[key], tier };
  if (tier >= 3) {
    if (key === 'fisher') Object.assign(look, { pack: 'creel', vest: 0xcdb98c, beard: true, boots: RUBBER });
    else if (key === 'cleaner') Object.assign(look, { shirt: 0xf2efe6, bib: 0x3a5f80, apron: false });
    else if (key === 'porter') Object.assign(look, { hatStyle: 'cap', hat: 0x6b5a45, band: 0x4a3a2a, beard: true });
    else if (key === 'seller') Object.assign(look, { noHat: false, pack: 'creel', beard: true, hair: 0x4a2f1b, boots: PALETTE.wood.boot });
    else if (key === 'lumber') Object.assign(look, { hat: 0xf2c230, suspenders: 0xe2b85a, beard: true });
  }
  return look;
}

/** Ortak gövde üzerine sınıfa özgü siluet, kıyafet, aksesuar ve kademe detayları ekler. */
export function applyNpcOutfit(parts: CharacterParts, c: CharacterOptions) {
  const outfit = c.outfit;
  if (!outfit) return;

  const tier = c.tier ?? 0;
  const { torso, head, handL } = parts;
  const trimColor = tier >= 3 ? PALETTE.metal.goldWarm : tier === 2 ? PALETTE.metal.steelLight : tier === 1 ? PALETTE.metal.brass : c.band;
  const trimOpts = tier >= 2 ? { metalness: 0.55, roughness: ROUGHNESS.metalBrushed } : { roughness: ROUGHNESS.painted };
  const goldOpts = { metalness: 0.65, roughness: ROUGHNESS.metalPolished };
  const shoulderTrim = () => { if (tier >= 1) for (const s of [-1, 1]) torso.add(box(0.08, 0.04, 0.14, trimColor, s * 0.19, 0.25, 0, trimOpts)); };

  if (outfit === 'fisher') {
    torso.add(box(0.08, 0.1, 0.08, PALETTE.accent.buoy, 0.22, -0.2, 0.05));
    if (tier >= 3) {
      // kova kemerde, bağlı oltalar sırtta
      torso.add(
        cyl(0.085, 0.07, 0.16, 0x4a78a8, -0.26, -0.3, 0.05, 8), cyl(0.09, 0.09, 0.02, 0x2f4f6e, -0.26, -0.22, 0.05, 8), box(0.17, 0.012, 0.012, PALETTE.metal.iron, -0.26, -0.18, 0.05),
      );
      for (const s of [-1, 1]) { const r = cyl(0.012, 0.007, 0.8, PALETTE.wood.walnut, s * 0.13, 0.55, -0.3, 5); r.rotation.z = -s * 0.18; torso.add(r); }
    }
    shoulderTrim();
    if (tier >= 2) torso.add(box(0.09, 0.07, 0.04, trimColor, 0.09, -0.1, 0.17, trimOpts));
    return;
  }

  if (outfit === 'cleaner') {
    torso.add(box(0.05, 0.16, 0.08, PALETTE.stone.dark, -0.24, -0.26, 0.04)); // bıçak kılıfı
    // sol elde kesme tahtası + balık
    const board = box(0.3, 0.03, 0.2, PALETTE.wood.oak, 0, -0.08, 0.06);
    board.rotation.x = 0.65;
    const fish = mesh(sharedGeometry('npc:board-fish', () => new THREE.SphereGeometry(0.5, 8, 6).scale(0.2, 0.05, 0.065)), std(0x8aa8b8), 0, -0.1, 0.06);
    fish.rotation.x = 0.65;
    handL.add(board, fish, box(0.05, 0.03, 0.05, 0x8aa8b8, 0.12, -0.1, 0.07));
    if (tier >= 1) head.add(box(0.06, 0.045, 0.02, PALETTE.metal.gold, 0, 0.33, 0.2, goldOpts));
    return;
  }

  if (outfit === 'porter') {
    torso.add(cyl(0.07, 0.07, 0.05, PALETTE.accent.rope, -0.25, -0.18, 0.02, 8));
    shoulderTrim();
    if (tier >= 2) torso.add(box(0.12, 0.06, 0.04, trimColor, 0, -0.22, 0.145, trimOpts));
    return;
  }

  if (outfit === 'seller') {
    const scroll = cyl(0.032, 0.032, 0.22, PALETTE.wall.linen, 0.17, -0.3, 0.1, 7);
    scroll.rotation.x = 0.25;
    torso.add(scroll, cyl(0.05, 0.06, 0.09, PALETTE.metal.goldWarm, -0.23, -0.27, 0.06, 7, goldOpts));
    if (tier >= 3) {
      const band = box(0.05, 0.6, 0.03, PALETTE.wood.charred, -0.04, 0, 0.13);
      band.rotation.z = -0.6;
      torso.add(band);
      for (let i = 0; i < 3; i++) torso.add(box(0.05, 0.07, 0.05, PALETTE.metal.goldWarm, -0.16 + i * 0.1, 0.12 - i * 0.12, 0.16, goldOpts));
    }
    shoulderTrim();
    if (tier >= 2) { const medal = cyl(0.045, 0.045, 0.025, PALETTE.metal.goldWarm, 0.1, 0.1, 0.15, 8, goldOpts); medal.rotation.x = Math.PI / 2; torso.add(medal); }
    return;
  }

  // lumber / miner
  torso.add(box(0.1, 0.12, 0.08, PALETTE.wood.oakDark, -0.24, -0.25, 0.03), box(0.04, 0.2, 0.04, PALETTE.wood.walnut, 0.22, -0.28, 0.04));
  if (outfit === 'miner') torso.add(box(0.12, 0.13, 0.09, PALETTE.stone.ore, 0.24, -0.2, 0.02));
  else if (tier >= 3) {
    // sırtta kazma, elde kırmızı alet kutusu
    const handle = cyl(0.016, 0.016, 0.8, PALETTE.wood.oak, 0.11, 0.3, -0.3, 6);
    handle.rotation.z = -0.3;
    const pickHead = box(0.34, 0.05, 0.05, PALETTE.metal.ironDark, 0.23, 0.68, -0.3, { metalness: 0.5, roughness: ROUGHNESS.metalBrushed });
    pickHead.rotation.z = -0.3;
    torso.add(handle, pickHead);
    handL.add(box(0.26, 0.13, 0.12, 0xc63b30, 0, -0.1, 0), box(0.2, 0.025, 0.025, PALETTE.metal.iron, 0, -0.03, 0));
  }
  shoulderTrim();
  if (tier >= 2) torso.add(box(0.11, 0.06, 0.04, trimColor, 0, -0.22, 0.14, trimOpts));
}
