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
    grassA: 0x7eb855,
    grassB: 0x95c658,
    grassC: 0x8abe57,
    grassBladeA: 0x7eb855,
    grassBladeB: 0x95c658,
    path: 0xd4d99e,
    pathEdge: 0xbcc687,
    sand: 0xf0dca0,
    wetSand: 0xc2ad7e,
    mud: 0x857654,
    seaBed: 0x4c8791,
    pineLow: 0x2d5e3c,
    pineHigh: 0x518c55,
    leafLow: 0x427a44,
    leafHigh: 0x82b359,
    koruLow: 0x3d7545,
    bushHigh: 0x7eb05b,
    reed: 0x688746,
    reedTip: 0x5a3e28,
    lilyPad: 0x4b8546,
  },
  sky: {
    zenith: 0x3b7bbf,
    horizon: 0xc4dfed,
    sun: 0xfaedd2,
    waterReflection: 0xa6cee3,
  },
  water: {
    shallow: 0x52a8b5,
    deep: 0x254d6e,
    floor: 0x2d6c88,
    shadowFish: 0x0d2e42,
  },
  metal: {
    blade: 0xd8dfe6,
    steelLight: 0xdbe1e5,
    steel: 0xb6bfc4,
    titanium: 0xa6b0b8,
    ironLight: 0x96a0a8,
    iron: 0x88959e,
    slate: 0x77868f,
    gunmetal: 0x4a5258,
    dark: 0x3a4046,
    ironDark: 0x2f3438,
    carbon: 0x2a2d33,
    gold: 0xe8b948,
    goldWarm: 0xdfb354,
    goldEmissive: 0x734e0a,
    brass: 0xcfa974,
  },
  wall: {
    cream: 0xf2eee4,
    linen: 0xf0eadb,
    plaster: 0xebdec4,
    cool: 0xe1e8ec,
    ship: 0xdbe3e8,
    slate: 0x979da3,
    kulube: [0xede1c7, 0xe3d7bd, 0xf0e7d4, 0xe4d5bf, 0xebdecb] as const,
  },
  roof: {
    kulube: [
      [0xa23a2c, 0xcd5340],
      [0x36627a, 0x5687a3],
      [0x58733b, 0x7d9953],
      [0x825a3c, 0xa87f55],
      [0x64517d, 0x8a76a6],
    ] as [number, number][],
    redLow: 0xa23a2c,
    redHigh: 0xcd5340,
    blueLow: 0x36627a,
    blueHigh: 0x5687a3,
    harborLow: 0x355c73,
    harborHigh: 0x53829c,
    thatchLow: 0xa6854e,
    thatchHigh: 0xcfb272,
    awningBlue: 0x427899,
  },
  accent: {
    red: 0xc45247,
    coral: 0xcc5e54,
    buoy: 0xd15849,
    blue: 0x3b789e,
    green: 0x588a4b,
    olive: 0x59733b,
    signalGreen: 0x72bd55,
    rope: 0xd1c19d,
    signboard: 0xcfa974,
    flowerPink: 0xeb9ec2,
    flowers: [0xf5f2eb, 0xebd167, 0xeb9ec2, 0xe8a958, 0xb99ce6] as const,
    windowFlowers: [0xe67c88, 0xebd167, 0xf5f2eb] as const,
    crateFish: [0x7caac7, 0xcc7f6d, 0xbec779, 0x939ec7] as const,
    rodTiers: [0x7a5533, 0xb09b4e, 0xe0e6ea, 0x2a2d33, 0xa6b0b8] as const,
    boatHulls: [0, 0x945e3b, 0x427799, 0xede5d4, 0x355c73] as const,
    machineBodies: [0x6f777c, 0x51768c, 0x3e6b5b, 0x855a39, 0x2f3438] as const,
  },
  glow: {
    lamp: 0xf5d693,
    lampEmissive: 0xf0b254,
    window: 0xf5dfa8,
    windowEmissive: 0xedc068,
    headlamp: 0xf7eab0,
    headlampEmissive: 0xf0c756,
    beaconEmissive: 0xebbd52,
    forge: 0xf08843,
    forgeEmissive: 0xe3602b,
    machineGreen: 0x72bd55,
    machineGreenEmissive: 0x4b9438,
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
