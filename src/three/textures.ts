// Arazi, iskele ve bina dokuları: src/assets/scene altındaki üretilmiş dosyaları yükler,
// eksik veya hatalı dosya durumunda düz renge (1x1 beyaz doku) düşer.
import * as THREE from 'three';
import { TEXTURE_DEFAULTS, type TextureKind } from './palette';

export type { TextureKind };

const ASSET_URLS = import.meta.glob(
  [
    '../assets/scene/**/*.{png,jpg,jpeg,webp}',
    '!../assets/scene/**/*_v[0-9]*.*',
    '!../assets/scene/**/*-v[0-9]*.*',
    '!../assets/scene/**/*_old.*',
    '!../assets/scene/**/*_bak.*',
    '!../assets/scene/**/*_copy.*',
    '!../assets/scene/**/*_unused.*',
  ],
  {
    eager: true,
    import: 'default',
  },
) as Record<string, string>;

const MATCHERS: Record<TextureKind, RegExp> = {
  terrain: /(?:^|[\/_-])(terrain|ground|grass|sand|arazi|zemin|cim|cimen|toprak)(?:[._-]|$)/i,
  pier: /(?:^|[\/_-])(pier|plank|planks|wood|deck|iskele|ahsap|tahta|kalas)(?:[._-]|$)/i,
  wall: /(?:^|[\/_-])(wall|plaster|stucco|facade|bina|duvar|siva)(?:[._-]|$)/i,
  roof: /(?:^|[\/_-])(roof|tile|tiles|shingle|cati|kiremit)(?:[._-]|$)/i,
  stone: /(?:^|[\/_-])(stone|rock|cobble|brick|tas|kaya)(?:[._-]|$)/i,
};

function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/[ıİ]/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u');
}

function findAssetUrl(kind: TextureKind): string | undefined {
  const entries = Object.entries(ASSET_URLS).sort(([a], [b]) => {
    const aScene = a.includes('/scene/') ? 0 : 1;
    const bScene = b.includes('/scene/') ? 0 : 1;
    return aScene - bScene || a.localeCompare(b);
  });
  const exactRe = new RegExp(`^${kind}\\.(png|jpe?g|webp)$`, 'i');
  for (const [path, url] of entries) {
    const file = normalizeName(path.split('/').pop() ?? path);
    if (exactRe.test(file)) return url;
  }
  const re = MATCHERS[kind];
  for (const [path, url] of entries) {
    const file = normalizeName(path.split('/').pop() ?? path);
    if (re.test(file)) return url;
  }
  return undefined;
}

function makeFlatFallback(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1;
  c.height = 1;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = TEXTURE_DEFAULTS.fallbackColor;
  ctx.fillRect(0, 0, 1, 1);
  return c;
}

const baseTextures = new Map<TextureKind, THREE.Texture>();
const variants = new Map<string, THREE.Texture>();
const kindSubscribers = new Map<TextureKind, THREE.Texture[]>();

function configureTexture(tex: THREE.Texture, rx: number, ry: number): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = TEXTURE_DEFAULTS.colorSpace;
  tex.anisotropy = TEXTURE_DEFAULTS.anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function getBaseTexture(kind: TextureKind): THREE.Texture {
  const cached = baseTextures.get(kind);
  if (cached) return cached;

  // Doku yüklenemezse veya dosya yoksa 1x1 beyaz doku ile düz renge düşer.
  const canvas = makeFlatFallback();
  const base = configureTexture(new THREE.CanvasTexture(canvas), 1, 1);
  baseTextures.set(kind, base);
  kindSubscribers.set(kind, [base]);

  const url = findAssetUrl(kind);
  if (url) {
    const img = new Image();
    img.onload = () => {
      for (const t of kindSubscribers.get(kind) ?? []) {
        t.image = img;
        t.needsUpdate = true;
      }
    };
    img.onerror = () => {
      for (const t of kindSubscribers.get(kind) ?? []) {
        t.image = canvas;
        t.needsUpdate = true;
      }
    };
    img.src = url;
  }

  return base;
}

/** İstenen tür ve tekrar oranıyla doku döndürür (eksik/hatalı dosyada düz renge düşer). */
export function getTexture(kind: TextureKind, repeatX = 1, repeatY = 1): THREE.Texture {
  const key = `${kind}:${repeatX}:${repeatY}`;
  const hit = variants.get(key);
  if (hit) return hit;

  const base = getBaseTexture(kind);
  if (repeatX === 1 && repeatY === 1) {
    variants.set(key, base);
    return base;
  }

  const tex = configureTexture(base.clone(), repeatX, repeatY);
  kindSubscribers.get(kind)!.push(tex);
  variants.set(key, tex);
  return tex;
}

/** Dosyası bulunmayan dokular için harita bağlamadan mevcut materyali korur. */
export function getTextureIfAvailable(kind: TextureKind, repeatX = 1, repeatY = 1): THREE.Texture | undefined {
  return findAssetUrl(kind) ? getTexture(kind, repeatX, repeatY) : undefined;
}
