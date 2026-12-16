// Arazi, iskele ve bina dokuları: src/assets altındaki üretilmiş dosyaları yükler,
// eksik dosya durumunda prosedürel CanvasTexture fallback kullanır.
import * as THREE from 'three';

export type TextureKind = 'terrain' | 'pier' | 'wall' | 'roof' | 'stone';

const ASSET_URLS = import.meta.glob(
  [
    '../assets/**/*.{png,jpg,jpeg,webp}',
    '!../assets/**/*_v[0-9]*.*',
    '!../assets/**/*-v[0-9]*.*',
    '!../assets/**/*_old.*',
    '!../assets/**/*_bak.*',
    '!../assets/**/*_copy.*',
    '!../assets/**/*_unused.*',
  ],
  {
    eager: true,
    import: 'default',
  },
) as Record<string, string>;

const MATCHERS: Record<TextureKind, RegExp> = {
  terrain: /(?:^|[\/_-])(terrain|ground|grass|sand|arazi|zemin|cimen|toprak)(?:[._-]|$)/i,
  pier: /(?:^|[\/_-])(pier|plank|planks|wood|deck|iskele|ahsap|tahta|kalas)(?:[._-]|$)/i,
  wall: /(?:^|[\/_-])(wall|plaster|stucco|facade|bina|duvar|siva)(?:[._-]|$)/i,
  roof: /(?:^|[\/_-])(roof|tile|tiles|shingle|cati|kiremit)(?:[._-]|$)/i,
  stone: /(?:^|[\/_-])(stone|rock|cobble|brick|tas|kaya)(?:[._-]|$)/i,
};

function findAssetUrl(kind: TextureKind): string | undefined {
  const entries = Object.entries(ASSET_URLS).sort(([a], [b]) => a.localeCompare(b));
  const exactRe = new RegExp(`^${kind}\\.(png|jpe?g|webp)$`, 'i');
  for (const [path, url] of entries) {
    const file = path.split('/').pop() ?? path;
    if (exactRe.test(file)) return url;
  }
  const re = MATCHERS[kind];
  for (const [path, url] of entries) {
    const file = path.split('/').pop() ?? path;
    if (re.test(file)) return url;
  }
  return undefined;
}

function hash2(x: number, y: number, seed: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

function drawProcedural(kind: TextureKind): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  if (kind === 'terrain') {
    ctx.fillStyle = '#edf2e6';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 2400; i++) {
      const x = hash2(i, 1, 1) * size;
      const y = hash2(i, 2, 1) * size;
      const r = 1 + hash2(i, 3, 1) * 2.5;
      const v = 215 + Math.floor(hash2(i, 4, 1) * 38);
      ctx.fillStyle = `rgb(${v - 8}, ${v}, ${v - 14})`;
      ctx.fillRect(x, y, r, r * 1.4);
    }
    ctx.strokeStyle = 'rgba(180, 198, 165, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 320; i++) {
      const x = hash2(i, 5, 2) * size;
      const y = hash2(i, 6, 2) * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (hash2(i, 7, 2) - 0.5) * 4, y - 4 - hash2(i, 8, 2) * 5);
      ctx.stroke();
    }
  } else if (kind === 'pier') {
    ctx.fillStyle = '#efe5d6';
    ctx.fillRect(0, 0, size, size);
    const planks = 4;
    const ph = size / planks;
    for (let p = 0; p < planks; p++) {
      const y0 = p * ph;
      const shade = 228 + Math.floor(hash2(p, 1, 3) * 22);
      ctx.fillStyle = `rgb(${shade}, ${shade - 10}, ${shade - 22})`;
      ctx.fillRect(0, y0, size, ph - 2);
      ctx.fillStyle = 'rgba(120, 88, 56, 0.35)';
      ctx.fillRect(0, y0 + ph - 2, size, 2);
      for (let g = 0; g < 18; g++) {
        const gy = y0 + 3 + hash2(p, g, 4) * (ph - 8);
        ctx.strokeStyle = `rgba(145, 110, 74, ${0.12 + hash2(g, p, 5) * 0.16})`;
        ctx.lineWidth = 1 + hash2(g, p, 6);
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(size * 0.33, gy + (hash2(g, 1, 7) - 0.5) * 4, size * 0.66, gy + (hash2(g, 2, 7) - 0.5) * 4, size, gy);
        ctx.stroke();
      }
    }
  } else if (kind === 'wall') {
    ctx.fillStyle = '#f4f1ea';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1600; i++) {
      const x = hash2(i, 1, 8) * size;
      const y = hash2(i, 2, 8) * size;
      const w = 2 + hash2(i, 3, 8) * 5;
      const v = 228 + Math.floor(hash2(i, 4, 8) * 26);
      ctx.fillStyle = `rgba(${v}, ${v - 3}, ${v - 8}, 0.45)`;
      ctx.fillRect(x, y, w, 2 + hash2(i, 5, 8) * 3);
    }
  } else if (kind === 'roof') {
    ctx.fillStyle = '#ece6de';
    ctx.fillRect(0, 0, size, size);
    const rows = 8;
    const cols = 8;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + off;
        const y = r * rh;
        const v = 216 + Math.floor(hash2(col + 10, r, 9) * 32);
        ctx.fillStyle = `rgb(${v}, ${v - 6}, ${v - 12})`;
        ctx.fillRect(x + 1, y + 1, cw - 2, rh - 2);
        ctx.fillStyle = 'rgba(110, 88, 72, 0.25)';
        ctx.fillRect(x, y + rh - 2, cw, 2);
      }
    }
  } else {
    ctx.fillStyle = '#e6e8ea';
    ctx.fillRect(0, 0, size, size);
    const rows = 6;
    const cols = 5;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + off;
        const y = r * rh;
        const v = 208 + Math.floor(hash2(col + 10, r, 10) * 36);
        ctx.fillStyle = `rgb(${v}, ${v}, ${v + 2})`;
        ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      }
    }
  }

  return c;
}

const baseTextures = new Map<TextureKind, THREE.Texture>();
const variants = new Map<string, THREE.Texture>();
const kindSubscribers = new Map<TextureKind, THREE.Texture[]>();

function configureTexture(tex: THREE.Texture, rx: number, ry: number): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function getBaseTexture(kind: TextureKind): THREE.Texture {
  const cached = baseTextures.get(kind);
  if (cached) return cached;

  // İlk karede hazır olması için prosedürel doku ile başla; dosya varsa üstüne yükle.
  const canvas = drawProcedural(kind);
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
    img.src = url;
  }

  return base;
}

/** İstenen tür ve tekrar oranıyla doku döndürür (eksik dosyada prosedürel fallback). */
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
