// Köy ve pazar binalarının 3D modelleri (önü +Z'ye bakar).
import * as THREE from 'three';
import type { BuildingId } from '../data/balance';
import { gradientColors, lantern, makeCrate, makeLabel, makeRock, rng, roofMat, windowGlass } from './models';
import { PALETTE, ROUGHNESS, glowMat, registerSharedMaterial, std, vertexStd } from './palette';
import { ball, box, cyl, mesh, shadows } from './primitives';
import { getTexture, getTextureIfAvailable } from './textures';

const bhRoofMat = registerSharedMaterial(vertexStd({ roughness: ROUGHNESS.foliage, map: getTexture('roof', 10, 3) }));

function roof(r: number, h: number, lo: number, hi: number, y: number) {
  const m = mesh(gradientColors(new THREE.ConeGeometry(r, h, 4), lo, hi), roofMat, 0, y + h / 2, 0);
  m.rotation.y = Math.PI / 4;
  return m;
}

/** Tek bir pencere çerçevesi, camı, pervazı ve isteğe bağlı kepenk/çiçeklik. */
function addWindow(
  g: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  opts: { size?: number; shutters?: boolean; flowers?: boolean } = {},
) {
  const s = opts.size ?? 0.8;
  const gSize = s * 0.8;
  const wg = new THREE.Group();
  wg.position.set(x, y, z);
  wg.rotation.y = rotY;
  wg.add(
    box(s, s, 0.08, PALETTE.wall.linen, 0, 0, 0),
    mesh(new THREE.BoxGeometry(gSize, gSize, 0.1), windowGlass, 0, 0, 0.01),
    box(0.05, gSize, 0.12, PALETTE.wall.linen, 0, 0, 0.01),
    box(gSize, 0.05, 0.12, PALETTE.wall.linen, 0, 0, 0.01),
    box(s + 0.1, 0.1, 0.18, PALETTE.wood.oakDark, 0, -s / 2 - 0.04, 0.06, { map: getTexture('pier', 1, 1) }),
  );
  if (opts.shutters) {
    const shW = s * 0.34;
    const wood = getTexture('pier', 1, 2);
    for (const side of [-1, 1]) {
      wg.add(box(shW, s * 0.96, 0.06, PALETTE.wood.oak, side * (s / 2 + shW / 2 + 0.03), 0, 0.02, { map: wood }));
    }
  }
  if (opts.flowers) {
    wg.add(box(s + 0.1, 0.16, 0.24, PALETTE.wood.oakDark, 0, -s / 2 - 0.07, 0.1, { map: getTexture('pier', 1, 1) }));
    for (let k = 0; k < 3; k++) wg.add(ball(0.09, PALETTE.accent.windowFlowers[k], -0.25 + k * 0.25, -s / 2 + 0.07, 0.12));
  }
  g.add(wg);
}

function house(o: {
  w: number;
  d: number;
  h: number;
  wall: number;
  lo: number;
  hi: number;
  chimney?: boolean;
  windows?: number;
  door?: number;
  sideWindows?: boolean;
}) {
  const g = new THREE.Group();
  const { w, d, h } = o;
  const wallTex = getTextureIfAvailable('wall', 2, 2) ?? null;
  const stoneTex = getTexture('stone', 3, 1);
  const woodTex = getTexture('pier', 1, 2);

  // Taş temel + duvar gövdesi + köşe ahşap dikmeleri + saçak kirişi
  g.add(
    box(w + 0.3, 0.4, d + 0.3, PALETTE.stone.warm, 0, 0.2, 0, { roughness: ROUGHNESS.matte, map: stoneTex }),
    box(w, h, d, o.wall, 0, 0.4 + h / 2, 0, { map: wallTex }),
    box(w + 0.24, 0.1, d + 0.24, PALETTE.wood.dark, 0, 0.4 + h - 0.03, 0, { map: getTexture('pier', 3, 1) }),
  );
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(box(0.16, h, 0.16, PALETTE.wood.oakDark, sx * (w / 2 - 0.04), 0.4 + h / 2, sz * (d / 2 - 0.04), { map: woodTex }));
    }
  }

  // Çatı ve mahya tepeliği
  const roofH = Math.max(w, d) * 0.52;
  const r = roof(Math.max(w, d) * 0.92, roofH, o.lo, o.hi, 0.4 + h);
  r.scale.set(w >= d ? 1 : w / d, 1, d >= w ? 1 : d / w);
  g.add(r, box(0.24, 0.12, 0.24, PALETTE.wood.dark, 0, 0.4 + h + roofH, 0, { map: woodTex }));

  if (o.chimney) {
    g.add(
      box(0.5, 1.2, 0.5, PALETTE.stone.brick, w * 0.26, h + 1.5, -d * 0.15, { map: getTexture('stone', 1, 2) }),
      box(0.6, 0.12, 0.6, PALETTE.stone.brickCap, w * 0.26, h + 2.12, -d * 0.15, { map: getTexture('stone', 1, 1) }),
    );
  }

  // Ön kapı: çerçeve, kanat, menteşe, kulp, taş basamak ve kapı üstü sundurma
  const fz = d / 2;
  g.add(
    box(0.95, 1.7, 0.08, PALETTE.wood.charred, 0, 1.25, fz + 0.01),
    box(0.8, 1.55, 0.1, o.door ?? PALETTE.wood.oakDark, 0, 1.22, fz + 0.02, { map: woodTex }),
    box(0.5, 0.05, 0.11, PALETTE.metal.ironDark, -0.1, 1.65, fz + 0.025),
    box(0.5, 0.05, 0.11, PALETTE.metal.ironDark, -0.1, 0.88, fz + 0.025),
    ball(0.045, PALETTE.metal.gold, 0.28, 1.2, fz + 0.09, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }),
    box(1.2, 0.14, 0.5, PALETTE.stone.warm, 0, 0.42, fz + 0.25, { map: getTexture('stone', 1, 1) }),
    box(1.18, 0.1, 0.28, PALETTE.wood.dark, 0, 2.12, fz + 0.14, { map: getTexture('pier', 1, 1) }),
  );

  // Ön pencereler (kepenk ve çiçeklik ile)
  const n = o.windows ?? 2;
  for (let i = 0; i < n; i++) {
    const wx = (i % 2 ? 1 : -1) * (w * 0.32) * (i < 2 ? 1 : 0.62);
    const wy = i < 2 ? 1.75 : h - 0.3;
    addWindow(g, wx, wy, fz, 0, { shutters: i < 2 && w >= 3.6, flowers: i < 2 });
  }

  // Yan duvar pencereleri
  if (o.sideWindows !== false && w >= 3.0 && d >= 3.0) {
    addWindow(g, -w / 2, 1.75, 0, -Math.PI / 2, { size: 0.72, shutters: true });
    addWindow(g, w / 2, 1.75, 0, Math.PI / 2, { size: 0.72, shutters: true });
  }

  return g;
}

const banner = (color: number, x: number, y: number, z: number) => {
  const g = new THREE.Group();
  g.add(cyl(0.04, 0.04, 2.2, PALETTE.wood.dark, 0, 1.1, 0, 6), box(0.7, 0.9, 0.04, color, 0.38, 1.7, 0));
  g.position.set(x, y, z);
  return g;
};

const logPile = (x: number, z: number, n = 3) => {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < n - i; k++) {
      const l = mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.4, 8), std(PALETTE.wood.log), 0, 0.16 + i * 0.28, (k - (n - i - 1) / 2) * 0.33);
      l.rotation.z = Math.PI / 2;
      g.add(l);
    }
  }
  g.position.set(x, 0, z);
  return g;
};

export const KULUBE_WALLS = PALETTE.wall.kulube;
export const KULUBE_ROOFS = PALETTE.roof.kulube;

/** Arsa: henüz kurulmamış binanın yeri. */
export function makePlot(name: string): THREE.Group {
  const g = new THREE.Group();
  const wood = getTexture('pier', 1, 1);
  for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) g.add(cyl(0.06, 0.07, 0.7, PALETTE.wood.log, x, 0.35, z, 6, { map: wood }));
  g.add(cyl(0.06, 0.07, 1.5, PALETTE.wood.dark, 0, 0.75, 1.9, 6, { map: wood }), box(1.3, 0.5, 0.06, PALETTE.accent.signboard, 0, 1.35, 1.92, { map: wood }));
  const l = makeLabel(name, 2.4, '#ffe9a8');
  l.position.set(0, 2.3, 1.9);
  g.add(l);
  return shadows(g, true, false) as THREE.Group;
}

export function makeBuilding(id: BuildingId, level: number, variant = 0): THREE.Group {
  const g = new THREE.Group();
  const lv = Math.max(1, level);
  const rodTiers = PALETTE.accent.rodTiers;

  switch (id) {
    case 'kulube': {
      const [lo, hi] = KULUBE_ROOFS[variant % 5];
      // seviye: 2 arka ek oda, 3 üst kat, 4 baca + çiçeklik, 5 geniş gövde + bayrak/fener (büyüme arkaya ve yukarı; x en çok ±2,2)
      const w = lv >= 5 ? 3.8 : 3.2, d = lv >= 5 ? 3.4 : 3, h = lv >= 3 ? 3.5 : 2.1, wall = KULUBE_WALLS[variant % 5];
      g.add(house({ w, d, h, wall, lo, hi, chimney: lv >= 4 || variant % 2 === 0, windows: lv >= 3 ? 4 : 2 }));
      if (lv >= 2) {
        const az = -(d / 2 + 0.7), aw = w * 0.7;
        g.add(
          box(aw, 1.6, 1.4, wall, 0, 1.2, az, { map: getTextureIfAvailable('wall', 2, 2) ?? undefined }),
          box(aw + 0.3, 0.12, 1.8, lo, 0, 2.06, az, { map: getTexture('roof', 2, 1) }),
          box(0.7, 1.1, 0.06, PALETTE.wood.oakDark, aw / 4, 0.95, az + 0.72),
        );
      }
      if (lv >= 4) {
        const wood = getTexture('pier', 1, 1);
        for (const sx of [-1, 1]) {
          g.add(box(0.26, 0.16, 1.0, PALETTE.wood.oakDark, sx * (w / 2 + 0.1), 1.45, 0, { map: wood }));
          for (let k = 0; k < 3; k++) g.add(ball(0.09, PALETTE.accent.windowFlowers[k], sx * (w / 2 + 0.1), 1.58, -0.3 + k * 0.3));
        }
      }
      if (lv >= 5) {
        g.add(banner(0xb83a3a, -w / 2 + 0.1, 0.4, d / 2 + 0.5), cyl(0.04, 0.04, 0.5, PALETTE.wood.dark, w / 2 - 0.1, 2.0, d / 2 + 0.55, 6), ball(0.16, PALETTE.metal.gold, w / 2 - 0.1, 1.7, d / 2 + 0.55));
      }
      break;
    }
    case 'oltaAtolyesi': {
      g.add(house({ w: 4.4, d: 3.6, h: 2.3 + lv * 0.35, wall: PALETTE.wall.cool, lo: PALETTE.roof.blueLow, hi: PALETTE.roof.blueHigh, windows: lv >= 2 ? 4 : 2 }));
      for (let i = 0; i < 2 + lv; i++) {
        const r = cyl(0.015, 0.03, 2.6, rodTiers[i % 5], -2.6 - (i % 3) * 0.16, 1.3, 1.2 + i * 0.18, 6);
        r.rotation.z = 0.22;
        g.add(r);
      }
      g.add(box(1.2, 0.06, 0.5, PALETTE.wood.oakDark, -2.6, 0.5, 1.5), banner(PALETTE.accent.blue, 2.5, 0, 2));
      if (lv >= 2) {
        const aw = box(1.8, 0.1, 1.4, PALETTE.roof.awningBlue, -2.9, 2.2, 1.1, { map: getTexture('roof', 2, 1) });
        aw.rotation.z = 0.28;
        g.add(aw, cyl(0.05, 0.06, 2.1, PALETTE.wood.dark, -3.5, 1.05, 1.6, 8));
      }
      if (lv >= 3) {
        const dormerY = 3.2 + lv * 0.2;
        g.add(
          box(1.6, 0.9, 1.1, PALETTE.wall.cool, 0, dormerY, 1.2, { map: getTextureIfAvailable('wall', 1, 1) ?? null }),
          roof(1.3, 0.8, PALETTE.roof.blueLow, PALETTE.roof.blueHigh, dormerY + 0.45),
          lantern(1.4, 2.3, 1.95),
        );
        addWindow(g, 0, dormerY, 1.75, 0, { size: 0.55 });
      }
      if (lv >= 4) {
        g.add(
          ball(0.22, PALETTE.metal.gold, 0, 2.45, 1.92, { metalness: 0.85, roughness: ROUGHNESS.metalPolished }),
          cyl(0.06, 0.08, 2.8, PALETTE.metal.ironDark, 2.8, 1.4, -0.8, 8),
        );
      }
      break;
    }
    case 'bicakci': {
      g.add(house({ w: 4.2, d: 3.6, h: 2.2 + lv * 0.3, wall: PALETTE.wall.slate, lo: PALETTE.metal.ironDark, hi: PALETTE.stone.dark, chimney: true, door: PALETTE.wood.charred }));
      g.add(box(0.9, 0.5, 0.5, PALETTE.metal.ironDark, 2.9, 0.65, 1.6, { metalness: 0.7, roughness: ROUGHNESS.metalBrushed }), cyl(0.2, 0.28, 0.4, PALETTE.wood.charred, 2.9, 0.2, 1.6, 10));
      g.add(
        mesh(new THREE.BoxGeometry(0.8, 0.5, 0.5), glowMat(PALETTE.glow.forge, PALETTE.glow.forgeEmissive), -2.6, 0.75, 1.3),
        box(1.1, 0.5, 0.8, PALETTE.stone.base, -2.6, 0.25, 1.3, { map: getTexture('stone', 1, 1) }),
        banner(PALETTE.metal.iron, 2.5, 0, 2.6),
      );
      if (lv >= 2) {
        g.add(
          box(0.85, 1.5, 0.85, PALETTE.stone.dark, -2.6, 1.75, 1.3, { map: getTexture('stone', 1, 2) }),
          box(0.98, 0.14, 0.98, PALETTE.stone.brickCap, -2.6, 2.52, 1.3, { map: getTexture('stone', 1, 1) }),
          cyl(0.28, 0.28, 0.14, PALETTE.stone.rockHigh, 2.9, 0.45, 0.6, 14, { roughness: ROUGHNESS.matte, map: getTexture('stone', 1, 1) }),
        );
      }
      if (lv >= 3) {
        const canopy = box(1.9, 0.1, 2.2, PALETTE.metal.dark, 2.9, 2.1, 1.1, { map: getTexture('roof', 2, 2) });
        canopy.rotation.z = -0.22;
        g.add(canopy, cyl(0.06, 0.07, 2.0, PALETTE.wood.charred, 3.6, 1.0, 2.0, 8), lantern(3.6, 1.85, 2.0));
      }
      if (lv >= 4) {
        g.add(box(0.14, 1.2, 0.28, PALETTE.metal.gold, 0, 3.1, 1.9, { metalness: 0.85, roughness: ROUGHNESS.metalPolished }), box(0.45, 0.12, 0.12, PALETTE.wood.charred, 0, 2.6, 1.92));
      }
      break;
    }
    case 'lonca': {
      g.add(house({ w: 6.2, d: 4.4, h: 3 + lv * 0.25, wall: PALETTE.wall.plaster, lo: PALETTE.roof.redLow, hi: PALETTE.roof.redHigh, windows: 4, chimney: true }));
      g.add(box(2.6, 0.2, 1, PALETTE.stone.warm, 0, 0.5, 2.9, { map: getTexture('stone', 2, 1) }), box(3, 0.2, 1.4, PALETTE.stone.warm, 0, 0.3, 3.1, { map: getTexture('stone', 2, 1) }));
      for (let i = 0; i < Math.min(4, 1 + lv); i++) g.add(banner([PALETTE.accent.red, PALETTE.accent.blue, PALETTE.metal.goldWarm, PALETTE.accent.olive][i], -3.4 + i * 2.2, 0, 3));
      if (lv >= 2) {
        for (const s of [-1, 1]) g.add(cyl(0.1, 0.12, 2.4, PALETTE.wall.linen, s * 1.15, 1.6, 2.75, 10));
        g.add(box(2.8, 0.18, 1.2, PALETTE.roof.redLow, 0, 2.85, 2.65, { map: getTexture('roof', 2, 1) }));
      }
      if (lv >= 3) {
        const topY = 3.4 + lv * 0.25 + 2.8;
        g.add(
          box(1.3, 1.2, 1.3, PALETTE.wall.plaster, 0, topY, 0, { map: getTextureIfAvailable('wall', 1, 1) ?? null }),
          roof(1.1, 1.0, PALETTE.roof.redLow, PALETTE.roof.redHigh, topY + 0.6),
        );
        addWindow(g, 0, topY + 0.05, 0.65, 0, { size: 0.55 });
      }
      if (lv >= 4) {
        for (const s of [-1, 1]) {
          g.add(
            box(1.4, 2.2, 2.8, PALETTE.wall.plaster, s * 3.8, 1.5, -0.2, { map: getTextureIfAvailable('wall', 1, 2) ?? null }),
            box(1.56, 0.3, 2.96, PALETTE.stone.warm, s * 3.8, 0.15, -0.2, { map: getTexture('stone', 1, 2) }),
            roof(1.6, 1.1, PALETTE.roof.redLow, PALETTE.roof.redHigh, 2.6).translateX(s * 3.8).translateZ(-0.2),
            lantern(s * 2.2, 2.2, 2.35),
          );
          addWindow(g, s * 3.8, 1.6, 1.2, 0, { size: 0.68, shutters: true });
        }
      }
      if (lv >= 5) {
        const topY = 3.4 + lv * 0.25 + 4.45;
        g.add(ball(0.24, PALETTE.metal.gold, 0, topY, 0, { metalness: 0.9, roughness: ROUGHNESS.metalPolished }));
      }
      break;
    }
    case 'rayAtolyesi': {
      const plankTex = getTexture('pier', 2, 2);
      g.add(
        box(5.4, 0.3, 4.2, PALETTE.stone.warm, 0, 0.15, 0, { map: getTexture('stone', 3, 3) }),
        box(5.2, 2.6, 0.2, PALETTE.wood.timber, 0, 1.6, -2, { map: getTexture('pier', 3, 2) }),
        box(0.2, 2.6, 4, PALETTE.wood.timber, -2.6, 1.6, 0, { map: plankTex }),
        box(0.2, 2.6, 4, PALETTE.wood.timber, 2.6, 1.6, 0, { map: plankTex }),
        box(0.22, 2.6, 0.22, PALETTE.wood.oakDark, -2.6, 1.6, 1.95, { map: getTexture('pier', 1, 2) }),
        box(0.22, 2.6, 0.22, PALETTE.wood.oakDark, 2.6, 1.6, 1.95, { map: getTexture('pier', 1, 2) }),
      );
      addWindow(g, -2.7, 1.75, 0, -Math.PI / 2, { size: 0.72 });
      addWindow(g, 2.7, 1.75, 0, Math.PI / 2, { size: 0.72 });
      const r = mesh(gradientColors(new THREE.BoxGeometry(6, 0.25, 4.8), PALETTE.metal.gunmetal, PALETTE.metal.slate), roofMat, 0, 3.1, 0.1);
      r.rotation.x = 0.12;
      g.add(r);
      for (let i = 0; i < 1 + lv; i++) {
        const w = mesh(new THREE.TorusGeometry(0.38, 0.07, 8, 16), std(PALETTE.metal.ironDark, { metalness: 0.7, roughness: ROUGHNESS.metalBrushed }), -1.6 + i * 1.1, 0.75, -1.7);
        g.add(w);
      }
      g.add(
        box(1.6, 0.9, 0.9, PALETTE.wood.dark, 1.2, 0.75, 0),
        box(0.07, 0.08, 3, PALETTE.metal.iron, -1, 0.34, 1, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }),
        box(0.07, 0.08, 3, PALETTE.metal.iron, -0.4, 0.34, 1, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }),
      );
      if (lv >= 2) {
        g.add(
          box(5.8, 0.16, 0.2, PALETTE.metal.ironDark, 0, 2.55, 2.1, { metalness: 0.7, roughness: ROUGHNESS.metalBrushed }),
          cyl(0.08, 0.08, 2.6, PALETTE.metal.ironDark, -2.7, 1.3, 2.1, 8),
          cyl(0.08, 0.08, 2.6, PALETTE.metal.ironDark, 2.7, 1.3, 2.1, 8),
          lantern(2.4, 2.2, 2.15),
        );
      }
      if (lv >= 3) {
        g.add(
          cyl(0.24, 0.3, 2.2, PALETTE.metal.ironDark, 1.8, 3.8, -1.2, 12, { metalness: 0.6, roughness: ROUGHNESS.metalBrushed }),
          mesh(new THREE.TorusGeometry(0.45, 0.08, 8, 16), std(PALETTE.metal.brass, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }), 0, 3.65, 1.6),
        );
      }
      break;
    }
    case 'oduncuKampi': {
      for (const [x, z] of [[-1.8, -1.2], [1.8, -1.2], [-1.8, 1.2], [1.8, 1.2]]) g.add(cyl(0.09, 0.1, 2.4, PALETTE.wood.dark, x, 1.2, z, 8, { map: getTexture('pier', 1, 2) }));
      const roofW = 4.4 + (lv >= 3 ? 1.2 : 0);
      const r = mesh(gradientColors(new THREE.BoxGeometry(roofW, 0.18, 3.2), PALETTE.accent.olive, PALETTE.terrain.bushHigh), roofMat, 0, 2.5, 0);
      r.rotation.x = -0.18;
      g.add(
        r,
        box(3.8, 0.1, 0.12, PALETTE.wood.dark, 0, 2.25, 1.2, { map: getTexture('pier', 2, 1) }),
        box(3.8, 0.1, 0.12, PALETTE.wood.dark, 0, 2.65, -1.2, { map: getTexture('pier', 2, 1) }),
        cyl(0.4, 0.46, 0.5, PALETTE.wood.bark, 2.8, 0.25, 1.6, 10),
        box(0.06, 0.7, 0.06, PALETTE.wood.dark, 2.8, 0.85, 1.6),
        box(0.3, 0.2, 0.05, PALETTE.metal.iron, 2.9, 1.15, 1.6, { metalness: 0.8, roughness: ROUGHNESS.metalBrushed }),
      );
      for (let i = 0; i < Math.min(5, lv + 1); i++) g.add(logPile(-1.2 + (i % 3) * 1.3, i < 3 ? 0 : -2.6, 3));
      if (lv >= 2) g.add(box(1.5, 0.12, 0.9, PALETTE.wood.plank, -2.5, 0.45, 1.4, { map: getTexture('pier', 2, 1) }), box(1.3, 0.12, 0.8, PALETTE.wood.oak, -2.5, 0.58, 1.4, { map: getTexture('pier', 2, 1) }));
      if (lv >= 3) g.add(lantern(2.1, 2.2, 1.3), box(0.18, 2.4, 0.18, PALETTE.wood.dark, 2.5, 1.2, 1.2));
      if (lv >= 4) {
        const saw = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 18), std(PALETTE.metal.steel, { metalness: 0.85, roughness: ROUGHNESS.metalPolished }), -2.5, 0.9, 1.4);
        saw.rotation.z = Math.PI / 2;
        g.add(saw);
      }
      if (lv >= 5) {
        g.add(
          box(2.4, 1.1, 1.8, PALETTE.wood.log, 0, 3.1, -0.3, { map: getTexture('pier', 2, 1) }),
          roof(1.9, 1.0, PALETTE.accent.olive, PALETTE.terrain.bushHigh, 3.65).translateZ(-0.3),
        );
        addWindow(g, 0, 3.15, 0.6, 0, { size: 0.55 });
      }
      break;
    }
    case 'tasOcagi': {
      const rnd = rng(31);
      for (let i = 0; i < 5 + lv; i++) {
        const k = makeRock(0.9 + rnd() * 1.1, rnd);
        k.position.set(-3 + rnd() * 6, 0.5, -2.4 - rnd() * 1.4);
        g.add(k);
      }
      g.add(
        cyl(0.1, 0.12, 3.2, PALETTE.wood.dark, -1.2, 1.6, 0.6, 8, { map: getTexture('pier', 1, 2) }),
        cyl(0.1, 0.12, 3.2, PALETTE.wood.dark, 1.2, 1.6, 0.6, 8, { map: getTexture('pier', 1, 2) }),
        box(2.9, 0.16, 0.16, PALETTE.wood.dark, 0, 3.1, 0.6, { map: getTexture('pier', 2, 1) }),
        cyl(0.02, 0.02, 1.6, PALETTE.metal.ironDark, 0, 2.3, 0.6, 5),
        box(0.5, 0.4, 0.5, PALETTE.stone.quarry, 0, 1.3, 0.6, { roughness: ROUGHNESS.matte, map: getTexture('stone', 1, 1) }),
      );
      for (let i = 0; i < 2 + lv; i++) g.add(box(0.5, 0.35, 0.5, PALETTE.stone.rockHigh, 2.2 + (i % 2) * 0.55, 0.18 + Math.floor(i / 2) * 0.36, 1.6, { roughness: ROUGHNESS.matte, map: getTexture('stone', 1, 1) }));
      if (lv >= 2) g.add(box(2.8, 0.14, 0.8, PALETTE.wood.timber, 0, 0.7, -0.6, { map: getTexture('pier', 2, 1) }));
      if (lv >= 3) {
        g.add(
          box(0.5, 0.3, 0.5, PALETTE.stone.ore, -2.6, 0.15, 1.6, { metalness: 0.6, roughness: ROUGHNESS.metalBrushed }),
          box(0.5, 0.3, 0.5, PALETTE.stone.ore, -2.6, 0.45, 1.6, { metalness: 0.6, roughness: ROUGHNESS.metalBrushed }),
          lantern(-1.2, 2.7, 0.7),
        );
      }
      if (lv >= 4) {
        g.add(
          box(0.8, 1.6, 0.8, PALETTE.stone.base, -2.6, 0.8, -0.2, { map: getTexture('stone', 1, 2) }),
          box(0.92, 0.12, 0.92, PALETTE.stone.brickCap, -2.6, 1.62, -0.2, { map: getTexture('stone', 1, 1) }),
          mesh(new THREE.BoxGeometry(0.42, 0.5, 0.08), glowMat(PALETTE.glow.forge, PALETTE.glow.forgeEmissive), -2.6, 0.45, 0.21),
          cyl(0.24, 0.28, 1.2, PALETTE.metal.ironDark, -2.6, 2.0, -0.2, 10),
        );
      }
      if (lv >= 5) g.add(box(3.4, 0.35, 0.7, PALETTE.stone.warm, 0, 3.35, 0.6, { map: getTexture('stone', 2, 1) }), banner(PALETTE.accent.signboard, 1.7, 0, 0.9));
      break;
    }
    case 'tersane': {
      g.add(house({ w: 3.6, d: 3, h: 2.4, wall: PALETTE.wall.ship, lo: PALETTE.roof.harborLow, hi: PALETTE.roof.harborHigh }).translateX(-3.4));
      const ramp = box(3, 0.2, 6.5, PALETTE.wood.cedar, 1.6, 0.12, 1.2, { map: getTexture('pier', 2, 4) });
      ramp.rotation.x = 0.07;
      g.add(ramp);
      for (let i = 0; i < 4 + lv; i++) {
        const rib = mesh(new THREE.TorusGeometry(0.9, 0.06, 6, 12, Math.PI), std(PALETTE.wood.plank), 1.6, 0.75, -0.8 + i * 0.85);
        rib.rotation.z = Math.PI;
        g.add(rib);
      }
      g.add(
        box(0.12, 0.12, 5, PALETTE.wood.timber, 1.6, 0.3, 1.1, { map: getTexture('pier', 1, 3) }),
        cyl(0.08, 0.1, 3.6, PALETTE.wood.dark, 3.6, 1.8, -1.2, 8, { map: getTexture('pier', 1, 2) }),
        box(2.2, 0.1, 0.1, PALETTE.wood.dark, 2.6, 3.5, -1.2, { map: getTexture('pier', 2, 1) }),
      );
      for (let i = 1; i < lv; i++) g.add(logPile(-0.6, 1.2 + i * 0.9, 2));
      if (lv >= 2) g.add(cyl(0.08, 0.1, 4.2, PALETTE.wood.dark, 3.6, 2.1, 2.2, 8), box(2.4, 0.12, 0.12, PALETTE.wood.dark, 2.5, 4.1, 2.2), lantern(1.5, 3.7, 2.2));
      if (lv >= 3) g.add(cyl(0.06, 0.07, 4.5, PALETTE.wood.timber, 1.6, 2.4, 1.2, 8), box(0.05, 2.2, 1.4, PALETTE.wall.cream, 1.6, 3.1, 1.8));
      if (lv >= 4) {
        const shed = mesh(gradientColors(new THREE.BoxGeometry(3.8, 0.2, 5.6), PALETTE.roof.harborLow, PALETTE.roof.harborHigh), roofMat, 1.6, 4.3, 0.8);
        shed.rotation.z = -0.15;
        g.add(shed, banner(PALETTE.accent.red, -1.2, 0, 1.8));
      }
      break;
    }
    case 'denizFeneri': {
      const rnd = rng(5);
      for (let i = 0; i < 6; i++) {
        const k = makeRock(1.2 + rnd(), rnd);
        k.position.set(Math.cos(i) * 2.2, 0.2, Math.sin(i) * 2.2);
        g.add(k);
      }
      const n = 3 + lv;
      for (let i = 0; i < n; i++) {
        const rTop = 1.3 - i * 0.09;
        const rBot = 1.4 - i * 0.09;
        const cy = 0.85 + i * 1.7;
        g.add(cyl(rTop, rBot, 1.7, i % 2 ? PALETTE.accent.red : PALETTE.wall.cream, 0, cy, 0, 20, { map: getTextureIfAvailable('wall', 3, 1) ?? null }));
        if (i > 0 && i < n - 1) {
          addWindow(g, 0, cy, (rTop + rBot) / 2 - 0.02, 0, { size: 0.42 });
        }
      }
      const top = n * 1.7;
      g.add(
        cyl(1.15, 1.15, 0.2, PALETTE.metal.ironDark, 0, top + 0.1, 0, 20),
        mesh(new THREE.CylinderGeometry(0.62, 0.62, 1, 14), glowMat(PALETTE.glow.headlamp, PALETTE.glow.beaconEmissive), 0, top + 0.7, 0),
      );
      g.add(
        mesh(new THREE.ConeGeometry(1, 1, 20), std(PALETTE.accent.red, { map: getTexture('roof', 3, 1) }), 0, top + 1.7, 0),
        ball(0.12, PALETTE.metal.ironDark, 0, top + 2.3, 0),
        box(0.84, 1.52, 0.08, PALETTE.stone.warm, 0, 0.76, 1.34, { map: getTexture('stone', 1, 1) }),
        box(0.7, 1.4, 0.1, PALETTE.wood.charred, 0, 0.7, 1.36, { map: getTexture('pier', 1, 2) }),
        box(0.92, 0.1, 0.2, PALETTE.wood.dark, 0, 1.54, 1.38, { map: getTexture('pier', 1, 1) }),
      );
      if (lv >= 2) g.add(house({ w: 2.2, d: 2.0, h: 1.6, wall: PALETTE.wall.cream, lo: PALETTE.roof.kulube[0][0], hi: PALETTE.roof.kulube[0][1], windows: 1, sideWindows: false }).translateX(-1.9).translateZ(0.4));
      if (lv >= 3) g.add(mesh(new THREE.TorusGeometry(1.12, 0.05, 6, 24).rotateX(Math.PI / 2), std(PALETTE.metal.ironDark), 0, top + 0.45, 0));
      if (lv >= 4) g.add(ball(0.2, PALETTE.metal.gold, 0, top + 2.45, 0, { metalness: 0.9, roughness: ROUGHNESS.metalPolished }), cyl(1.55, 1.65, 0.9, PALETTE.stone.warm, 0, 0.45, 0, 12, { map: getTexture('stone', 3, 1) }));
      break;
    }
    case 'muze': {
      g.add(
        box(6.6, 0.5, 4.6, PALETTE.stone.marbleWarm, 0, 0.25, 0, { map: getTexture('stone', 3, 2) }),
        box(5.6, 2.8, 3.6, PALETTE.stone.marble, 0, 1.9, -0.2, { map: getTextureIfAvailable('wall', 3, 2) ?? null }),
        box(6.6, 0.4, 4.6, PALETTE.stone.marbleWarm, 0, 3.5, 0, { map: getTexture('stone', 3, 2) }),
        box(5.8, 0.24, 3.8, PALETTE.roof.kulube[1][0], 0, 3.82, -0.2, { map: getTexture('roof', 3, 2) }),
      );
      for (let i = 0; i < 5; i++) g.add(cyl(0.22, 0.25, 2.8, PALETTE.stone.marbleLight, -2.6 + i * 1.3, 1.9, 1.9, 12, { map: getTexture('stone', 1, 2) }));
      const ped = mesh(new THREE.CylinderGeometry(0.01, 3.6, 1.3, 3, 1), std(PALETTE.stone.marbleWarm, { roughness: ROUGHNESS.matte, map: getTexture('stone', 2, 1) }), 0, 4.35, 0.6);
      ped.rotation.set(0, Math.PI / 6, 0);
      ped.scale.z = 0.5;
      g.add(
        ped,
        box(1.3, 2.15, 0.1, PALETTE.stone.marbleWarm, 0, 1.56, 1.6, { map: getTexture('stone', 1, 2) }),
        box(1.1, 2, 0.12, PALETTE.wood.charred, 0, 1.5, 1.62, { map: getTexture('pier', 1, 2) }),
        ball(0.05, PALETTE.metal.gold, -0.14, 1.48, 1.7, { metalness: 0.85, roughness: ROUGHNESS.metalPolished }),
        ball(0.05, PALETTE.metal.gold, 0.14, 1.48, 1.7, { metalness: 0.85, roughness: ROUGHNESS.metalPolished }),
        box(3, 0.2, 1, PALETTE.stone.marbleStep, 0, 0.1, 2.7, { map: getTexture('stone', 2, 1) }),
      );
      addWindow(g, -2.8, 1.9, -0.2, -Math.PI / 2, { size: 0.9 });
      addWindow(g, 2.8, 1.9, -0.2, Math.PI / 2, { size: 0.9 });
      break;
    }
    case 'pazar': {
      const stalls = Math.min(3, 1 + Math.floor(lv / 3));
      const plankTex = getTexture('pier', 2, 1);
      const postTex = getTexture('pier', 1, 2);
      const stonePadTex = getTexture('stone', 2, 1);
      const backWallTex = getTextureIfAvailable('wall', 2, 1) ?? null;

      for (let s = 0; s < stalls; s++) {
        const st = new THREE.Group();
        st.add(
          box(3.6, 0.12, 2.3, PALETTE.stone.warm, 0, 0.06, -0.3, { roughness: ROUGHNESS.matte, map: stonePadTex }),
          box(3.2, 1, 1, PALETTE.wood.oak, 0, 0.52, 0, { map: plankTex }),
          box(3.5, 0.1, 1.2, PALETTE.wood.light, 0, 1.06, 0, { map: plankTex }),
          box(3.2, 1.15, 0.1, PALETTE.wall.linen, 0, 1.55, -1.25, { map: backWallTex }),
          box(3.4, 0.12, 0.14, PALETTE.wood.dark, 0, 2.15, -1.25, { map: plankTex }),
          box(0.68, 0.44, 0.05, PALETTE.wood.oakDark, -0.95, 0.58, 0.52, { map: plankTex }),
          box(0.56, 0.32, 0.06, PALETTE.wood.charred, -0.95, 0.58, 0.53),
        );
        for (const px of [-1.52, 0, 1.52]) st.add(box(0.1, 0.96, 0.08, PALETTE.wood.oakDark, px, 0.54, 0.5, { map: postTex }));
        for (const x of [-1.65, 1.65]) {
          st.add(
            cyl(0.07, 0.08, 3, PALETTE.wood.dark, x, 1.5, 0.55, 8, { map: postTex }),
            cyl(0.07, 0.08, 3.4, PALETTE.wood.dark, x, 1.7, -1.25, 8, { map: postTex }),
            box(0.08, 0.1, 1.85, PALETTE.wood.dark, x, 3.05, -0.35, { map: plankTex }),
          );
        }
        st.add(
          box(3.54, 0.1, 0.12, PALETTE.wood.dark, 0, 3.36, -1.28, { map: plankTex }),
          box(3.54, 0.08, 0.36, PALETTE.roof.kulube[0][0], 0, 3.38, -1.16, { map: getTexture('roof', 2, 1) }),
        );
        for (let i = 0; i < 8; i++) {
          const col = i % 2 ? PALETTE.wall.cream : [PALETTE.accent.coral, PALETTE.accent.blue, PALETTE.accent.green][s];
          const a = box(0.435, 0.06, 2.2, col, -1.52 + i * 0.435, 3.16, -0.35);
          a.rotation.x = -0.2;
          const flap = mesh(new THREE.CircleGeometry(0.2175, 12, Math.PI, Math.PI), std(col, { side: THREE.DoubleSide }), -1.52 + i * 0.435, 2.95, 0.73);
          st.add(a, flap);
        }
        const c1 = makeCrate(0.8), c2 = makeCrate(0.8);
        c1.group.position.set(-0.8, 1.11, 0.05);
        c2.group.position.set(0.5, 1.11, 0.05);
        st.add(c1.group, c2.group, lantern(1.5, 2.55, 0.5));
        if (lv >= 2) st.add(lantern(-1.5, 2.55, 0.5));
        if (lv >= 5) st.add(cyl(0.28, 0.24, 0.7, PALETTE.wood.timber, 1.9, 0.35, 0.5, 10, { map: plankTex }));
        st.position.set((s - (stalls - 1) / 2) * 4.2, 0, 0);
        g.add(st);
      }
      const coinY = 3.6 + (lv >= 8 ? 0.3 : 0);
      const coin = mesh(
        new THREE.CylinderGeometry(0.34 + Math.min(0.2, lv * 0.02), 0.34 + Math.min(0.2, lv * 0.02), 0.07, 22),
        std(PALETTE.metal.gold, { metalness: 0.9, roughness: ROUGHNESS.metalPolished, emissive: PALETTE.metal.goldEmissive, emissiveIntensity: 0.6 }),
        0,
        coinY,
        0.6,
      );
      coin.rotation.x = Math.PI / 2;
      g.add(coin, cyl(0.34, 0.3, 0.75, PALETTE.wood.timber, -2.6, 0.38, 1.2, 14, { map: plankTex }));
      if (lv >= 4) g.add(banner(PALETTE.accent.coral, -2.4, 0, 0.8), banner(PALETTE.metal.goldWarm, 2.4, 0, 0.8));
      if (lv >= 8) g.add(box(stalls * 4.0, 0.14, 0.14, PALETTE.metal.gold, 0, 3.45, 0.6, { metalness: 0.7, roughness: ROUGHNESS.metalBrushed }));
      break;
    }
    case 'balikhane': {
      // uzun çatı: tezgâhlar altında durur
      const W = 20, D = 10.4, H = 3.1 + lv * 0.15;
      for (const x of [-W / 2, -W / 4, 0, W / 4, W / 2]) for (const z of [-D / 2, D / 2]) g.add(cyl(0.12, 0.14, H, PALETTE.wood.dark, x, H / 2, z, 8, { map: getTexture('pier', 1, 2) }));
      g.add(
        box(W + 0.4, 0.14, 0.14, PALETTE.wood.dark, 0, H, -D / 2, { map: getTexture('pier', 6, 1) }),
        box(W + 0.4, 0.14, 0.14, PALETTE.wood.dark, 0, H, D / 2, { map: getTexture('pier', 6, 1) }),
        box(0.16, 0.16, D + 0.4, PALETTE.wood.dark, -W / 2, H, 0, { map: getTexture('pier', 1, 4) }),
        box(0.16, 0.16, D + 0.4, PALETTE.wood.dark, W / 2, H, 0, { map: getTexture('pier', 1, 4) }),
      );
      for (const s of [-1, 1]) {
        const r = mesh(gradientColors(new THREE.BoxGeometry(W + 1.6, 0.16, D / 2 + 1), PALETTE.roof.thatchLow, PALETTE.roof.thatchHigh), bhRoofMat, 0, H + 0.75, s * (D / 4 + 0.1));
        r.rotation.x = s * 0.32;
        g.add(r);
      }
      g.add(lantern(-W / 4, H - 0.4, 0), lantern(W / 4, H - 0.4, 0));
      if (lv >= 2) {
        for (const x of [-W / 4, 0, W / 4]) g.add(box(0.14, 0.14, D, PALETTE.wood.dark, x, H, 0, { map: getTexture('pier', 1, 4) }));
      }
      if (lv >= 3) {
        g.add(box(W + 1.8, 0.22, 0.36, PALETTE.wood.timber, 0, H + 1.6, 0, { map: getTexture('pier', 6, 1) }), lantern(0, H - 0.4, 0));
      }
      if (lv >= 4) {
        g.add(
          box(3.4, 0.9, 2.2, PALETTE.stone.marble, 0, H + 1.85, 0, { map: getTextureIfAvailable('wall', 2, 1) ?? null }),
          box(3.8, 0.14, 2.6, PALETTE.roof.kulube[0][0], 0, H + 2.35, 0, { map: getTexture('roof', 2, 1) }),
        );
        addWindow(g, -0.8, H + 1.88, 1.1, 0, { size: 0.55 });
        addWindow(g, 0.8, H + 1.88, 1.1, 0, { size: 0.55 });
      }
      if (lv >= 5) {
        g.add(ball(0.28, PALETTE.metal.gold, 0, H + 2.7, 0, { metalness: 0.85, roughness: ROUGHNESS.metalPolished }), banner(PALETTE.accent.blue, -W / 2, 0, D / 2 + 0.3), banner(PALETTE.accent.red, W / 2, 0, D / 2 + 0.3));
      }
      break;
    }
  }
  return shadows(g) as THREE.Group;
}
