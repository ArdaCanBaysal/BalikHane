// Ortak low-poly sanat dili: renk paleti, pürüzlülük/gölgelendirme kuralları ve malzeme yardımcıları.
import * as THREE from 'three';

export type TextureKind = 'terrain' | 'pier' | 'wall' | 'roof' | 'stone';

/** Low-poly gölgelendirme ve doku kuralları. */
export const SHADING = {
  flat: true,
} as const;

export const ROUGHNESS = {
  matte: 0.95,
  foliage: 0.9,
  plank: 0.9,
  fabric: 0.9,
  wood: 0.85,
  painted: 0.72,
  hull: 0.6,
  rodBase: 0.5,
  metalBrushed: 0.38,
  fish: 0.3,
  glass: 0.3,
  metalPolished: 0.22,
} as const;

export const TEXTURE_DEFAULTS = {
  fallbackColor: '#ffffff',
  anisotropy: 4,
  colorSpace: THREE.SRGBColorSpace,
} as const;

/** Ortak low-poly renk paleti. */
export const PALETTE = {
  neutral: {
    white: 0xffffff,
    offWhite: 0xfafafa,
    eyeDark: 0x1d1d1f,
    blush: 0xf0988a,
    smile: 0x6b3a2e,
    rodGrip: 0x2a2a2a,
  },
  wood: {
    light: 0xe0bb84,
    warm: 0xc99a63,
    plank: 0xc29863,
    oak: 0xb98a55,
    cedar: 0xa9743f,
    log: 0x9a6f40,
    timber: 0x8a5c36,
    bark: 0x7a5533,
    oakDark: 0x7a5230,
    dark: 0x6a4527,
    walnut: 0x5c3e24,
    charred: 0x4a3320,
    lampPost: 0x3a2f26,
    boot: 0x3a2a1e,
    pierPlanks: [0xb07a45, 0xa36f3c, 0xbb8650, 0x9c6936] as const,
  },
  stone: {
    light: 0xc2c9cc,
    rockHigh: 0xa9b1b5,
    mid: 0x9aa0a4,
    warm: 0x8d8a84,
    rockMid: 0x7f878c,
    base: 0x6f777c,
    dark: 0x596268,
    marbleLight: 0xfaf8f2,
    marble: 0xf2efe6,
    marbleWarm: 0xe6e2d8,
    marbleStep: 0xd8d4c8,
    brick: 0x9a6b55,
    brickCap: 0x7a5444,
    ore: 0x5a4a44,
    quarry: 0x8d969b,
  },
  terrain: {
    grassA: 0x5fa648,
    grassB: 0x8fcf63,
    grassC: 0x4f9440,
    grassBladeA: 0x4f9a3f,
    grassBladeB: 0xa6dc6e,
    path: 0xd9bf8a,
    sand: 0xf2e0b2,
    wetSand: 0xc8b07c,
    mud: 0x8a7a52,
    seaBed: 0x4f97a3,
    pineLow: 0x2a6b3c,
    pineHigh: 0x58a75a,
    leafLow: 0x3f8f3f,
    leafHigh: 0x9ad65f,
    koruLow: 0x3a8a44,
    bushHigh: 0x8fd060,
    reed: 0x6f9a3f,
    reedTip: 0x5a3a22,
    lilyPad: 0x4f9a3f,
  },
  sky: {
    zenith: 0x2f7fd6,
    horizon: 0xbfe3f5,
    sun: 0xfff0cf,
    waterReflection: 0xa8d8f2,
  },
  water: {
    shallow: 0x4fd3d0,
    deep: 0x12628f,
    floor: 0x1c6f96,
    shadowFish: 0x0b3046,
  },
  metal: {
    blade: 0xdce4ea,
    steelLight: 0xdfe5e8,
    steel: 0xb9c2c8,
    titanium: 0xaab4bd,
    ironLight: 0x9aa4ac,
    iron: 0x8b99a2,
    slate: 0x7a8a94,
    gunmetal: 0x4a5258,
    dark: 0x3a4046,
    ironDark: 0x2f3438,
    carbon: 0x2a2d33,
    gold: 0xffc93c,
    goldWarm: 0xf2c14e,
    goldEmissive: 0x7a5200,
    brass: 0xd9b27a,
  },
  wall: {
    cream: 0xf7f3ea,
    linen: 0xf5efe0,
    plaster: 0xf1e3c6,
    cool: 0xe6eef2,
    ship: 0xdfe8ee,
    slate: 0x9aa0a6,
    kulube: [0xf3e6cb, 0xe9dcc0, 0xf6ecd8, 0xead9c2, 0xf1e2d0] as const,
  },
  roof: {
    kulube: [
      [0xa9412f, 0xd9694f],
      [0x2f6585, 0x4f93b5],
      [0x5d7c36, 0x8aad52],
      [0x8a5a35, 0xb98a55],
      [0x6a4f8a, 0x9a7fc0],
    ] as [number, number][],
    redLow: 0x8f2f25,
    redHigh: 0xc9553d,
    blueLow: 0x2f6585,
    blueHigh: 0x4f93b5,
    harborLow: 0x2f5f7a,
    harborHigh: 0x4f8fb0,
    thatchLow: 0xb08a4a,
    thatchHigh: 0xe0bf74,
    awningBlue: 0x3b7fa8,
  },
  accent: {
    red: 0xd9483b,
    coral: 0xe2574c,
    buoy: 0xe8503f,
    blue: 0x2f7fb0,
    green: 0x5d9c4a,
    olive: 0x5d7c36,
    signalGreen: 0x7ed957,
    rope: 0xd8c7a0,
    signboard: 0xd9b27a,
    flowerPink: 0xff9ecb,
    flowers: [0xffffff, 0xffe066, 0xff9ecb, 0xffb347, 0xc9a3ff] as const,
    windowFlowers: [0xff7a8a, 0xffe066, 0xffffff] as const,
    crateFish: [0x7fb7d9, 0xd97f6a, 0xc9d27a, 0x9aa7d6] as const,
    rodTiers: [0x7a5533, 0xb9a24a, 0xe8eef2, 0x2a2d33, 0xaab4bd] as const,
    boatHulls: [0, 0x9a5f38, 0x3f7fa8, 0xf2ead8, 0x2f5f7a] as const,
    machineBodies: [0x6f777c, 0x4f7a94, 0x3b6e5c, 0x8a5a35, 0x2f3438] as const,
  },
  glow: {
    lamp: 0xffd98a,
    lampEmissive: 0xffb84d,
    window: 0xffe6a8,
    windowEmissive: 0xffc866,
    headlamp: 0xfff2b0,
    headlampEmissive: 0xffd24c,
    beaconEmissive: 0xffc94a,
    forge: 0xff8a3a,
    forgeEmissive: 0xff5a1a,
    machineGreen: 0x7ed957,
    machineGreenEmissive: 0x4ca832,
  },
} as const;

export type MatOpts = THREE.MeshStandardMaterialParameters & { flat?: boolean };

const matCache = new Map<string, THREE.MeshStandardMaterial>();
const glowCache = new Map<string, THREE.MeshStandardMaterial>();
const sharedMaterials = new WeakSet<THREE.Material>();

/** Gece parlayan nesneler (fener camı, pencere) buraya kaydolur; World gece-gündüze göre şiddeti ayarlar. */
export const glowMats: THREE.MeshStandardMaterial[] = [];

export function registerSharedMaterial<T extends THREE.Material>(material: T): T {
  sharedMaterials.add(material);
  return material;
}

export const isSharedMaterial = (material: THREE.Material) => sharedMaterials.has(material);

/** Ortak low-poly standart malzeme üreticisi: varsayılan flat shading ve tutarlı pürüzlülük uygular. */
export function std(color: number, o: MatOpts = {}): THREE.MeshStandardMaterial {
  const key = Object.keys(o).length ? '' : String(color);
  if (key && matCache.has(key)) return matCache.get(key)!;
  const { flat, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: ROUGHNESS.wood,
    flatShading: flat ?? SHADING.flat,
    ...rest,
  });
  if (key) {
    matCache.set(key, m);
    sharedMaterials.add(m);
  }
  return m;
}

/** Köşe renkli (gradient) low-poly yüzeyler için standart malzeme üreticisi. */
export function vertexStd(o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: SHADING.flat,
    roughness: ROUGHNESS.foliage,
    ...o,
  });
}

/** Gece/ocak parlayan ortak malzeme üreticisi. */
export function glowMat(color: number, emissive: number): THREE.MeshStandardMaterial {
  const key = `${color}:${emissive}`;
  const cached = glowCache.get(key);
  if (cached) return cached;
  const m = new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: 1,
    roughness: ROUGHNESS.glass,
    flatShading: SHADING.flat,
  });
  glowCache.set(key, m);
  glowMats.push(m);
  sharedMaterials.add(m);
  return m;
}
