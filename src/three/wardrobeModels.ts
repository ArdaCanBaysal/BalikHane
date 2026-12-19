// Gardırop kataloğundaki tüm parçaların low-poly 3B modelleri (yalnız görsel, güç vermez).
import * as THREE from 'three';
import { WARDROBE, type WardrobeCategory } from '../data/cosmetics';
import type { Character } from './humans';
import { glowMat, isSharedMaterial, PALETTE, registerSharedMaterial, ROUGHNESS, std, type MatOpts } from './palette';
import { box, cyl, isSharedGeometry, mesh, shadows, sharedGeometry } from './primitives';

const GOLD = { metalness: 0.65, roughness: ROUGHNESS.metalBrushed };
const METAL = { metalness: 0.72, roughness: ROUGHNESS.metalBrushed };
const FABRIC = { roughness: ROUGHNESS.fabric };
const wMatCache = new Map<string, THREE.MeshStandardMaterial>();
function wstd(color: number, opts?: MatOpts): THREE.MeshStandardMaterial {
  if (!opts) return std(color);
  const key = `${color}:${opts.roughness ?? ''}:${opts.metalness ?? ''}`;
  let m = wMatCache.get(key);
  if (!m) { m = registerSharedMaterial(std(color, opts)); wMatCache.set(key, m); }
  return m;
}
const SILHOUETTE_MAT = registerSharedMaterial(new THREE.MeshStandardMaterial({ color: 0x0b1620, roughness: 0.95, metalness: 0.05 }));

function disposeGroup(g: THREE.Object3D) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (!isSharedGeometry(m.geometry)) m.geometry.dispose();
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) if (!isSharedMaterial(mat)) mat.dispose();
  });
}

function slotGroup(parent: THREE.Object3D, key: string): THREE.Group {
  let g = parent.userData[key] as THREE.Group | undefined;
  if (!g) {
    g = new THREE.Group();
    g.userData.dynamic = true;
    parent.userData[key] = g;
    parent.add(g);
  } else {
    disposeGroup(g);
    g.clear();
  }
  return g;
}

// ---------- ÜST (8) ----------
function fillTop(out: THREE.Group, id: string) {
  const fz = 0.165;
  if (id === 'yagmur') {
    const col = 0xf2c230;
    out.add(
      mesh(sharedGeometry('wardrobe:top:yagmur', () => new THREE.CylinderGeometry(0.26, 0.24, 0.54, 12).scale(1.14, 1, 0.76)), wstd(col, FABRIC), 0, -0.02, 0),
      box(0.32, 0.08, 0.24, 0xe0aa18, 0, 0.23, -0.02, FABRIC),
      box(0.05, 0.48, 0.02, 0x3b2c12, 0, -0.01, fz + 0.02),
    );
    for (let i = 0; i < 3; i++) out.add(box(0.032, 0.032, 0.025, 0x221c14, 0, 0.14 - i * 0.13, fz + 0.03));
  } else if (id === 'orgu') {
    const col = 0xc8553d, rib = 0xe8d5b7;
    out.add(
      mesh(sharedGeometry('wardrobe:top:orgu', () => new THREE.CylinderGeometry(0.25, 0.20, 0.48, 12).scale(1.14, 1, 0.75)), wstd(col, FABRIC), 0, 0.01, 0),
      cyl(0.13, 0.14, 0.09, rib, 0, 0.25, 0, 10, FABRIC),
      mesh(sharedGeometry('wardrobe:top:orgu-rib', () => new THREE.CylinderGeometry(0.21, 0.21, 0.06, 12).scale(1.14, 1, 0.76)), wstd(rib, FABRIC), 0, -0.21, 0),
    );
    for (const s of [-1, 0, 1]) out.add(box(0.035, 0.34, 0.02, rib, s * 0.09, 0.01, fz + 0.01));
  } else if (id === 'yelek') {
    const col = 0x5c6b47, pkt = 0x455235;
    for (const s of [-1, 1]) {
      out.add(
        box(0.14, 0.44, 0.045, col, s * 0.11, -0.01, fz, FABRIC),
        box(0.10, 0.11, 0.03, pkt, s * 0.11, -0.11, fz + 0.025, FABRIC),
        box(0.09, 0.07, 0.025, pkt, s * 0.11, 0.08, fz + 0.025, FABRIC),
      );
    }
    out.add(box(0.36, 0.42, 0.04, col, 0, -0.01, -0.15, FABRIC));
  } else if (id === 'denizci') {
    const navy = 0x1d3557, white = 0xf4f6f8, red = 0xd9483b;
    out.add(mesh(sharedGeometry('wardrobe:top:slim', () => new THREE.CylinderGeometry(0.248, 0.195, 0.48, 12).scale(1.13, 1, 0.74)), wstd(white, FABRIC), 0, 0.01, 0));
    for (let i = 0; i < 4; i++) {
      const y = 0.16 - i * 0.11;
      out.add(mesh(sharedGeometry(`wardrobe:top:stripe:${i}`, () => new THREE.CylinderGeometry(0.242 - i * 0.01, 0.232 - i * 0.01, 0.045, 12).scale(1.14, 1, 0.75)), wstd(navy, FABRIC), 0, y, 0));
    }
    out.add(box(0.32, 0.04, 0.26, navy, 0, 0.22, -0.05, FABRIC), box(0.06, 0.14, 0.03, red, 0, 0.11, fz + 0.015));
  } else if (id === 'kapuson') {
    const col = 0x3b6e8c, trim = 0xe8edf2;
    out.add(
      mesh(sharedGeometry('wardrobe:top:kapuson', () => new THREE.CylinderGeometry(0.252, 0.205, 0.49, 12).scale(1.14, 1, 0.75)), wstd(col, FABRIC), 0, 0.01, 0),
      box(0.24, 0.14, 0.04, col, 0, -0.12, fz + 0.01, FABRIC),
      box(0.26, 0.14, 0.18, col, 0, 0.22, -0.14, FABRIC),
    );
    for (const s of [-1, 1]) out.add(box(0.018, 0.14, 0.018, trim, s * 0.045, 0.13, fz + 0.02));
  } else if (id === 'oduncu') {
    const red = 0xb8322c, dark = 0x1e1b18;
    out.add(mesh(sharedGeometry('wardrobe:top:slim', () => new THREE.CylinderGeometry(0.248, 0.195, 0.48, 12).scale(1.13, 1, 0.74)), wstd(red, FABRIC), 0, 0.01, 0));
    for (const s of [-1, 1]) out.add(box(0.05, 0.42, 0.02, dark, s * 0.09, 0.01, fz + 0.01), box(0.05, 0.42, 0.02, dark, s * 0.09, 0.01, -0.15));
    for (const y of [0.1, -0.06]) out.add(box(0.38, 0.045, 0.32, dark, 0, y, 0));
  } else if (id === 'ascı') {
    const white = 0xf5f2ea;
    out.add(
      box(0.32, 0.42, 0.035, white, 0, -0.11, fz, FABRIC),
      box(0.26, 0.22, 0.035, white, 0, 0.11, fz, FABRIC),
      box(0.11, 0.09, 0.03, 0xd8d3c8, 0.06, -0.14, fz + 0.02),
      box(0.38, 0.03, 0.30, white, 0, -0.10, 0, FABRIC),
    );
    for (const s of [-1, 1]) out.add(box(0.04, 0.22, 0.025, white, s * 0.09, 0.20, fz - 0.01));
  } else if (id === 'kaptan-ceket') {
    const navy = 0x1b2b4b;
    out.add(mesh(sharedGeometry('wardrobe:top:kaptan', () => new THREE.CylinderGeometry(0.258, 0.22, 0.52, 12).scale(1.15, 1, 0.76)), wstd(navy, FABRIC), 0, -0.01, 0));
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) out.add(box(0.03, 0.03, 0.02, PALETTE.metal.goldWarm, s * 0.07, 0.14 - i * 0.11, fz + 0.02, GOLD));
    for (const s of [-1, 1]) out.add(box(0.13, 0.03, 0.11, PALETTE.metal.goldWarm, s * 0.27, 0.24, 0, GOLD));
  }
}

// ---------- ALT (5) ----------
function fillBottom(ch: Character, id: string) {
  const gTorso = slotGroup(ch.torso, 'wardrobeBottomTorso');
  const gL = slotGroup(ch.legL, 'wardrobeBottomL');
  const gR = slotGroup(ch.legR, 'wardrobeBottomR');
  const gPelvis = slotGroup(ch.group, 'wardrobeBottomPelvis');

  if (id === 'salopet') {
    const denim = 0x2d5380;
    gTorso.add(box(0.30, 0.36, 0.04, denim, 0, -0.04, 0.155, FABRIC), box(0.13, 0.09, 0.03, 0x234166, 0, -0.06, 0.175));
    for (const s of [-1, 1]) {
      gTorso.add(box(0.048, 0.44, 0.03, denim, s * 0.10, 0.02, 0.145, FABRIC), box(0.048, 0.44, 0.03, denim, s * 0.10, 0.02, -0.14, FABRIC), box(0.03, 0.03, 0.02, PALETTE.metal.goldWarm, s * 0.10, 0.13, 0.165, GOLD));
    }
    for (const leg of [gL, gR]) leg.add(cyl(0.094, 0.075, 0.36, denim, 0, -0.185, 0, 7, FABRIC));
  } else if (id === 'sort') {
    const khaki = 0xc2a878, skin = ch.mats.skin;
    for (const leg of [gL, gR]) {
      leg.add(
        cyl(0.095, 0.088, 0.24, khaki, 0, -0.12, 0, 8, FABRIC),
        mesh(sharedGeometry('wardrobe:bot:calf', () => new THREE.CylinderGeometry(0.064, 0.056, 0.28, 7)), skin, 0, -0.36, 0),
      );
    }
  } else if (id === 'kargo') {
    const olive = 0x4b5d3e, pkt = 0x3b4a30;
    gL.add(cyl(0.095, 0.078, 0.36, olive, 0, -0.185, 0, 7, FABRIC), box(0.06, 0.14, 0.12, pkt, -0.08, -0.20, 0, FABRIC));
    gR.add(cyl(0.095, 0.078, 0.36, olive, 0, -0.185, 0, 7, FABRIC), box(0.06, 0.14, 0.12, pkt, 0.08, -0.20, 0, FABRIC));
  } else if (id === 'cizmeli') {
    const brown = 0x5c4738;
    for (const leg of [gL, gR]) leg.add(cyl(0.10, 0.086, 0.36, brown, 0, -0.185, 0, 8, FABRIC), cyl(0.095, 0.095, 0.06, 0x47362a, 0, -0.33, 0, 8, FABRIC));
  } else if (id === 'etek') {
    const col = 0x3e6b89, band = 0xf0e6d2;
    gPelvis.add(
      cyl(0.19, 0.28, 0.36, col, 0, 0.68, 0, 12, FABRIC),
      cyl(0.282, 0.285, 0.04, band, 0, 0.52, 0, 12, FABRIC),
    );
  }
}

// ---------- AYAKKABI (4) ----------
function fillShoes(ch: Character, id: string) {
  for (const knee of [ch.kneeL, ch.kneeR]) {
    const g = slotGroup(knee, 'wardrobeShoes');
    if (id === 'lastik-cizme') {
      const col = 0xf2c230;
      g.add(cyl(0.082, 0.076, 0.24, col, 0, -0.24, 0, 8), box(0.125, 0.08, 0.23, col, 0, -0.398, 0.04), box(0.132, 0.026, 0.245, 0x22201d, 0, -0.448, 0.04));
    } else if (id === 'bot') {
      const col = 0x5c3a21;
      g.add(cyl(0.072, 0.072, 0.14, col, 0, -0.32, 0, 8), box(0.125, 0.08, 0.23, col, 0, -0.398, 0.04), box(0.132, 0.028, 0.245, 0x1d1a17, 0, -0.448, 0.04), box(0.06, 0.06, 0.02, 0xd8c39e, 0, -0.33, 0.07));
    } else if (id === 'sandalet') {
      const sole = 0x8b5a2b, strap = 0xc4955e;
      g.add(mesh(sharedGeometry('wardrobe:shoe:ankle', () => new THREE.CylinderGeometry(0.056, 0.052, 0.16, 7)), ch.mats.skin, 0, -0.33, 0), box(0.12, 0.032, 0.23, sole, 0, -0.438, 0.045), box(0.125, 0.025, 0.04, strap, 0, -0.405, 0.08), box(0.125, 0.025, 0.04, strap, 0, -0.405, -0.01));
    } else if (id === 'palet') {
      const col = 0x1fb5a3, trim = 0xf4d35e;
      g.add(box(0.13, 0.07, 0.16, col, 0, -0.40, 0.02), box(0.20, 0.02, 0.34, col, 0, -0.435, 0.18), box(0.21, 0.024, 0.04, trim, 0, -0.435, 0.34));
    }
  }
}

// ---------- AKSESUAR (8) ----------
function fillAccessory(ch: Character, id: string) {
  const gHead = slotGroup(ch.head, 'wardrobeAccHead');
  const gTorso = slotGroup(ch.torso, 'wardrobeAccTorso');

  if (id === 'yuvarlak-gozluk') {
    const rim = 0x2b241d;
    gHead.add(box(0.05, 0.014, 0.014, rim, 0, 0.185, 0.195));
    for (const s of [-1, 1]) {
      gHead.add(mesh(sharedGeometry('wardrobe:acc:round-lens', () => new THREE.TorusGeometry(0.045, 0.008, 6, 12)), wstd(rim, METAL), s * 0.068, 0.185, 0.195));
    }
  } else if (id === 'gunes-gozlugu') {
    const dark = 0x14161a, frame = 0x262930;
    gHead.add(box(0.06, 0.018, 0.018, frame, 0, 0.192, 0.195));
    for (const s of [-1, 1]) gHead.add(box(0.088, 0.055, 0.02, dark, s * 0.068, 0.188, 0.198, { roughness: 0.15, metalness: 0.4 }));
  } else if (id === 'sirt-sepeti') {
    const wicker = 0xb8864b, rim = 0x7a5228;
    gTorso.add(
      cyl(0.17, 0.13, 0.34, wicker, 0, 0.01, -0.22, 8),
      mesh(sharedGeometry('wardrobe:acc:basket-rim', () => new THREE.TorusGeometry(0.16, 0.022, 6, 10).rotateX(Math.PI / 2)), std(rim), 0, 0.18, -0.22),
    );
    for (const s of [-1, 1]) gTorso.add(box(0.04, 0.38, 0.02, rim, s * 0.10, 0.02, 0.15));
  } else if (id === 'atki') {
    const red = 0xd9483b, stripe = 0xf4e8d2;
    gTorso.add(
      cyl(0.125, 0.135, 0.09, red, 0, 0.25, 0, 10, FABRIC),
      box(0.09, 0.26, 0.035, red, 0.06, 0.10, 0.165, FABRIC),
      box(0.095, 0.04, 0.038, stripe, 0.06, 0.01, 0.166, FABRIC),
    );
  } else if (id === 'sakal') {
    const hair = ch.mats.hair;
    gHead.add(
      mesh(sharedGeometry('wardrobe:acc:beard-main', () => new THREE.SphereGeometry(0.19, 8, 6).scale(0.95, 0.65, 0.78)), hair, 0, 0.055, 0.075),
      mesh(sharedGeometry('wardrobe:acc:beard-tip', () => new THREE.ConeGeometry(0.11, 0.14, 6).rotateX(Math.PI)), hair, 0, -0.02, 0.12),
    );
  } else if (id === 'biyik') {
    const hair = ch.mats.hair;
    for (const s of [-1, 1]) {
      const m = box(0.085, 0.032, 0.035, 0xffffff, s * 0.042, 0.105, 0.185);
      m.material = hair;
      m.rotation.z = s * -0.22;
      gHead.add(m);
    }
  } else if (id === 'kabuk-kolye') {
    const cord = 0x5c3e24, shell = 0xf7e6d4, pearl = 0xffc8dd;
    gTorso.add(
      mesh(sharedGeometry('wardrobe:acc:cord', () => new THREE.TorusGeometry(0.11, 0.012, 6, 12).rotateX(Math.PI / 2)), std(cord), 0, 0.22, 0.03),
      mesh(sharedGeometry('wardrobe:acc:shell', () => new THREE.ConeGeometry(0.055, 0.07, 6).rotateX(Math.PI)), std(shell), 0, 0.14, 0.165),
      mesh(sharedGeometry('wardrobe:acc:pearl', () => new THREE.SphereGeometry(0.022, 6, 5)), wstd(pearl, { roughness: 0.2 }), 0, 0.15, 0.185),
    );
  } else if (id === 'sirt-cantasi') {
    const bag = 0x3b6e52, flap = 0x2a4f3b, strap = 0x5a3c24;
    gTorso.add(
      box(0.30, 0.38, 0.18, bag, 0, 0.0, -0.22),
      box(0.31, 0.11, 0.20, flap, 0, 0.18, -0.22),
      box(0.06, 0.06, 0.02, PALETTE.metal.goldWarm, 0, 0.13, -0.325, GOLD),
    );
    for (const s of [-1, 1]) gTorso.add(box(0.045, 0.42, 0.025, strap, s * 0.11, 0.02, 0.15));
  }
}

// ---------- ŞAPKA (10) ----------
function fillWardrobeHat(ch: Character, id: string) {
  const g = slotGroup(ch.head, 'wardrobeHat');
  if (id === 'balik-sapkasi') {
    const blue = 0x3a86ff, fin = 0xffbe0b;
    g.add(
      mesh(sharedGeometry('wardrobe:hat:fish-body', () => new THREE.SphereGeometry(0.21, 10, 6).scale(0.95, 0.72, 1.35)), std(blue), 0, 0.33, 0.02),
      mesh(sharedGeometry('wardrobe:hat:fish-tail', () => new THREE.ConeGeometry(0.11, 0.16, 4).rotateX(-Math.PI / 2)), std(fin), 0, 0.34, -0.30),
      box(0.05, 0.08, 0.14, fin, 0, 0.46, 0),
    );
    for (const s of [-1, 1]) g.add(mesh(sharedGeometry('wardrobe:hat:eye-w', () => new THREE.SphereGeometry(0.036, 6, 5)), std(0xffffff), s * 0.14, 0.36, 0.17), box(0.02, 0.02, 0.02, 0x111111, s * 0.16, 0.36, 0.19));
  } else if (id === 'ahtapot-sapkasi') {
    const purp = 0x8e5bd0, spot = 0xd9b3ff;
    g.add(mesh(sharedGeometry('wardrobe:hat:octo-head', () => new THREE.SphereGeometry(0.22, 10, 7).scale(1, 0.9, 1)), std(purp), 0, 0.36, 0));
    for (const s of [-1, 1]) g.add(mesh(sharedGeometry('wardrobe:hat:eye-m', () => new THREE.SphereGeometry(0.035, 6, 5)), std(0xffffff), s * 0.08, 0.33, 0.19), box(0.02, 0.02, 0.02, 0x111111, s * 0.08, 0.33, 0.22));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const tent = cyl(0.032, 0.015, 0.18, i % 2 ? purp : spot, Math.sin(a) * 0.19, 0.22, Math.cos(a) * 0.19, 6);
      tent.rotation.z = -Math.sin(a) * 0.35;
      tent.rotation.x = Math.cos(a) * 0.35;
      g.add(tent);
    }
  } else if (id === 'kurbaga-bere') {
    const green = 0x52b788, band = 0x2d6a4f;
    g.add(
      mesh(sharedGeometry('wardrobe:hat:frog-dome', () => new THREE.SphereGeometry(0.20, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)), wstd(green, FABRIC), 0, 0.24, 0),
      cyl(0.205, 0.205, 0.06, band, 0, 0.24, 0, 10, FABRIC),
    );
    for (const s of [-1, 1]) {
      g.add(
        mesh(sharedGeometry('wardrobe:hat:frog-eye', () => new THREE.SphereGeometry(0.065, 8, 6)), std(green), s * 0.10, 0.42, 0.08),
        mesh(sharedGeometry('wardrobe:hat:frog-iris', () => new THREE.SphereGeometry(0.038, 6, 5)), std(0xffffff), s * 0.10, 0.43, 0.13),
        box(0.022, 0.022, 0.02, 0x111111, s * 0.10, 0.43, 0.16),
      );
    }
  } else if (id === 'dalgic-maskesi') {
    const frame = 0x2b2d42, lens = 0x72efdd, tube = 0xff9f1c;
    g.add(
      box(0.28, 0.10, 0.06, frame, 0, 0.21, 0.19),
      box(0.24, 0.075, 0.03, lens, 0, 0.21, 0.21, { roughness: 0.1, metalness: 0.2 }),
      cyl(0.02, 0.02, 0.28, tube, 0.20, 0.28, 0.08, 7),
      box(0.06, 0.03, 0.03, tube, 0.18, 0.15, 0.10),
    );
  } else if (id === 'cicek-taci') {
    g.add(mesh(sharedGeometry('wardrobe:hat:flower-ring', () => new THREE.TorusGeometry(0.195, 0.025, 6, 14).rotateX(Math.PI / 2)), std(0x40916c), 0, 0.27, 0));
    const cols = [0xff5d8f, 0xffd166, 0xa0c4ff, 0xff9f1c, 0xc77dff, 0xffadad];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(mesh(sharedGeometry('wardrobe:hat:flower-bud', () => new THREE.IcosahedronGeometry(0.045, 0)), std(cols[i]), Math.sin(a) * 0.20, 0.29, Math.cos(a) * 0.20));
    }
  } else if (id === 'denizci-beresi') {
    const white = 0xf8f9fa, navy = 0x1d3557;
    g.add(
      cyl(0.24, 0.195, 0.11, white, 0, 0.30, 0, 12, FABRIC),
      cyl(0.198, 0.198, 0.045, navy, 0, 0.245, 0, 12, FABRIC),
      mesh(sharedGeometry('wardrobe:hat:sailor-pom', () => new THREE.SphereGeometry(0.038, 6, 5)), std(navy), 0, 0.37, 0),
    );
  } else if (id === 'kulaklik') {
    const band = 0x2b2d42, pad = 0xef233c;
    g.add(mesh(sharedGeometry('wardrobe:hat:hp-band', () => new THREE.TorusGeometry(0.21, 0.022, 6, 14, Math.PI)), std(band), 0, 0.21, 0));
    for (const s of [-1, 1]) g.add(cyl(0.075, 0.075, 0.06, pad, s * 0.21, 0.17, 0, 10).rotateZ(Math.PI / 2));
  } else if (id === 'yaprak-sapka') {
    const leaf = 0x52b788, stem = 0x2d6a4f;
    g.add(
      mesh(sharedGeometry('wardrobe:hat:leaf', () => new THREE.ConeGeometry(0.34, 0.14, 7)), wstd(leaf, { roughness: ROUGHNESS.foliage }), 0, 0.33, 0),
      cyl(0.018, 0.024, 0.12, stem, 0, 0.43, 0, 6),
    );
  } else if (id === 'yengec-taci') {
    const red = 0xd9483b, gold = PALETTE.metal.goldWarm;
    g.add(mesh(sharedGeometry('wardrobe:hat:crab-shell', () => new THREE.SphereGeometry(0.19, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.15, 0.7, 0.95)), std(red), 0, 0.27, 0));
    for (const s of [-1, 1]) {
      g.add(
        cyl(0.015, 0.015, 0.09, red, s * 0.07, 0.39, 0.11, 5),
        box(0.028, 0.028, 0.028, 0x111111, s * 0.07, 0.44, 0.11),
        box(0.07, 0.11, 0.06, red, s * 0.20, 0.38, 0.05),
        box(0.04, 0.05, 0.04, gold, s * 0.18, 0.45, 0.06, GOLD),
      );
    }
  } else if (id === 'fener-baslik') {
    const strap = 0x3b4252, brass = PALETTE.metal.brass;
    g.add(
      cyl(0.198, 0.198, 0.045, strap, 0, 0.24, 0, 12),
      cyl(0.045, 0.055, 0.07, brass, 0, 0.26, 0.21, 8, METAL).rotateX(Math.PI / 2),
      mesh(sharedGeometry('wardrobe:hat:lamp-bulb', () => new THREE.SphereGeometry(0.036, 7, 5)), glowMat(PALETTE.glow.headlamp, PALETTE.glow.headlampEmissive), 0, 0.26, 0.24),
    );
  }
}

// ---------- ALET (5) ----------
const TOOL_PALETTE: Record<string, { blade: number; handle: number; trim: number; glow?: number }> = {
  'balta-kazma': { blade: PALETTE.metal.ironLight, handle: PALETTE.wood.dark, trim: PALETTE.wood.charred },
  'bakir-alet': { blade: 0xd97a41, handle: 0x6b4423, trim: 0xf2b872 },
  'deniz-celigi': { blade: 0x4ea8de, handle: 0x243b4a, trim: 0x90e0ef },
  'lav-alet': { blade: 0x2d1b18, handle: 0x1a1412, trim: 0xff6b2b, glow: 0xff4d00 },
  'sedef-alet': { blade: 0xf5f0e6, handle: 0x8b6b4f, trim: 0xf2c14e },
};

export function makeWardrobeTool(kind: 'axe' | 'pick', toolSkinId = 'balta-kazma'): THREE.Group {
  const pal = TOOL_PALETTE[toolSkinId] ?? TOOL_PALETTE['balta-kazma'];
  const g = new THREE.Group();
  const bladeMat = pal.glow
    ? glowMat(pal.blade, pal.glow)
    : wstd(pal.blade, { metalness: 0.78, roughness: ROUGHNESS.metalBrushed });
  g.add(cyl(0.026, 0.03, 0.82, pal.handle, 0, 0.36, 0, 8), cyl(0.036, 0.036, 0.12, pal.trim, 0, -0.02, 0, 8));
  if (kind === 'axe') {
    const headGeo = sharedGeometry('wardrobe:tool:axe-head', () => {
      const s = new THREE.Shape();
      s.moveTo(-0.04, -0.07); s.lineTo(-0.04, 0.07); s.lineTo(0.08, 0.07); s.lineTo(0.24, 0.13); s.lineTo(0.24, -0.13); s.lineTo(0.08, -0.07); s.closePath();
      return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }).translate(0, 0, -0.025).rotateY(-Math.PI / 2);
    });
    const head = mesh(headGeo, bladeMat, 0, 0.72, 0);
    g.add(head, box(0.06, 0.08, 0.08, pal.trim, 0, 0.72, 0, METAL));
  } else {
    g.add(box(0.06, 0.08, 0.1, pal.trim, 0, 0.74, 0, METAL));
    for (const s of [-1, 1]) {
      const tine = mesh(sharedGeometry('wardrobe:tool:pick-tine', () => new THREE.ConeGeometry(0.04, 0.26, 6)), bladeMat, 0, 0.71, s * 0.17);
      tine.rotation.x = s * (Math.PI / 2 + 0.25);
      g.add(tine);
    }
  }
  return shadows(g, true, false) as THREE.Group;
}

function fillHolsteredTool(ch: Character, toolSkinId: string) {
  const g = slotGroup(ch.torso, 'wardrobeTool');
  const tool = makeWardrobeTool('axe', toolSkinId);
  tool.scale.setScalar(0.55);
  tool.position.set(-0.22, -0.08, -0.10);
  tool.rotation.set(0.25, 0.2, 2.35);
  g.add(tool);
}

// ---------- OLTA (10) ----------
export function rodWardrobeDef(id: string) {
  const item = WARDROBE.find((w) => w.category === 'rod' && w.id === id);
  return {
    rodColor: item?.rodColor ?? 0x9b7138,
    floatColor: item?.floatColor ?? 0xe84545,
    lineColor: item?.lineColor ?? 0xf3e7c9,
  };
}

export function applyRodWardrobe(rodGroup: THREE.Group, stick: THREE.MeshStandardMaterial, rodWardrobeId: string) {
  const def = rodWardrobeDef(rodWardrobeId);
  stick.color.setHex(def.rodColor);
  if (rodGroup.userData.wardrobeRodId === rodWardrobeId) return def;
  rodGroup.userData.wardrobeRodId = rodWardrobeId;
  const g = slotGroup(rodGroup, 'wardrobeRodDeco');
  const ringGeo = sharedGeometry('wardrobe:rod:ring', () => new THREE.TorusGeometry(0.026, 0.007, 5, 8).rotateX(Math.PI / 2));
  const thinRingGeo = sharedGeometry('wardrobe:rod:thin-ring', () => new THREE.TorusGeometry(0.026, 0.006, 5, 8).rotateX(Math.PI / 2));
  if (rodWardrobeId === 'sakura') {
    for (let i = 0; i < 4; i++) g.add(mesh(sharedGeometry('wardrobe:rod:octa-s', () => new THREE.OctahedronGeometry(0.022, 0)), std(0xffb3c6), Math.cos(i * 1.6) * 0.035, 1.3 + i * 0.22, Math.sin(i * 1.6) * 0.035));
  } else if (rodWardrobeId === 'mercan') {
    for (const s of [-1, 1]) g.add(cyl(0.008, 0.014, 0.12, 0xff7b54, s * 0.03, 1.55, 0, 5).rotateZ(s * -0.5));
  } else if (rodWardrobeId === 'buz-olta') {
    g.add(mesh(sharedGeometry('wardrobe:rod:octa-l', () => new THREE.OctahedronGeometry(0.038, 0)), glowMat(0xb8f2ff, 0x5cc8ff), 0, 2.38, 0));
  } else if (rodWardrobeId === 'lav') {
    for (let i = 0; i < 4; i++) g.add(mesh(ringGeo, glowMat(0xff7b24, 0xff4500), 0, 0.45 + i * 0.3, 0));
  } else if (rodWardrobeId === 'neon') {
    for (let i = 0; i < 4; i++) g.add(mesh(ringGeo, glowMat(i % 2 ? 0x53ffbc : 0xec5cff, i % 2 ? 0x53ffbc : 0xec5cff), 0, 0.45 + i * 0.3, 0));
  } else if (rodWardrobeId === 'gokkusagi') {
    const cols = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0x6a4c93];
    cols.forEach((c, i) => g.add(mesh(thinRingGeo, std(c), 0, 0.4 + i * 0.25, 0)));
  } else if (rodWardrobeId === 'korsan-olta') {
    g.add(box(0.05, 0.05, 0.05, 0xf2efe6, 0, -0.02, 0), box(0.06, 0.02, 0.02, PALETTE.metal.goldWarm, 0, 0.38, 0, GOLD));
  } else if (rodWardrobeId === 'altin-olta') {
    stick.metalness = 0.85;
    g.add(mesh(sharedGeometry('wardrobe:rod:octa-m', () => new THREE.OctahedronGeometry(0.032, 0)), wstd(0x4ea8de, GOLD), 0, 0.38, 0.04));
  } else if (rodWardrobeId === 'balina-kemigi') {
    for (let i = 0; i < 3; i++) g.add(mesh(thinRingGeo, std(0x3d7e9c), 0, 0.5 + i * 0.35, 0));
  }
  return def;
}

// ---------- GEMİ BURUN SÜSÜ (3) ----------
export function makeBoatFigurehead(id: string): THREE.Group {
  const g = new THREE.Group();
  if (id === 'burun-capa') {
    const iron = PALETTE.metal.iron, gold = PALETTE.metal.goldWarm;
    g.add(
      cyl(0.035, 0.035, 0.45, iron, 0, 0.12, 0, 6, METAL),
      box(0.28, 0.05, 0.05, gold, 0, 0.24, 0, GOLD),
      mesh(sharedGeometry('wardrobe:fig:anchor', () => new THREE.TorusGeometry(0.14, 0.035, 6, 10, Math.PI)), wstd(iron, METAL), 0, 0.0, 0).rotateZ(Math.PI),
    );
  } else if (id === 'burun-balik') {
    const teal = 0x2ec4b6, gold = PALETTE.metal.goldWarm;
    g.add(
      mesh(sharedGeometry('wardrobe:fig:fish-body', () => new THREE.SphereGeometry(0.14, 8, 6).scale(0.65, 0.8, 1.8)), wstd(teal, GOLD), 0, 0.12, 0.08),
      mesh(sharedGeometry('wardrobe:fig:fish-tail', () => new THREE.ConeGeometry(0.10, 0.16, 4).rotateX(Math.PI / 2)), wstd(gold, GOLD), 0, 0.12, -0.18),
      box(0.03, 0.10, 0.12, gold, 0, 0.24, 0.06, GOLD),
    );
  } else if (id === 'burun-kabuk') {
    const shell = 0xf7e1d7, pearl = 0xffcad4;
    g.add(
      mesh(sharedGeometry('wardrobe:fig:shell', () => new THREE.ConeGeometry(0.22, 0.26, 7).rotateX(Math.PI * 0.35)), std(shell), 0, 0.12, 0.04),
      mesh(sharedGeometry('wardrobe:fig:pearl', () => new THREE.SphereGeometry(0.07, 8, 6)), wstd(pearl, { roughness: 0.2 }), 0, 0.16, 0.08),
    );
  }
  return shadows(g, true, false) as THREE.Group;
}

// ---------- KARAKTERE UYGULAMA ----------
export function applyWardrobe(ch: Character, equipped: Partial<Record<WardrobeCategory, string>> | undefined) {
  if (!equipped) return;
  const key = `${equipped.top ?? ''}|${equipped.bottom ?? ''}|${equipped.shoes ?? ''}|${equipped.accessory ?? ''}|${equipped.hat ?? ''}|${equipped.tool ?? ''}`;
  if (ch.group.userData.wardrobeKey === key) return;
  ch.group.userData.wardrobeKey = key;

  const topG = slotGroup(ch.torso, 'wardrobeTop');
  if (equipped.top) fillTop(topG, equipped.top);

  if (equipped.bottom) fillBottom(ch, equipped.bottom);
  if (equipped.shoes) fillShoes(ch, equipped.shoes);
  if (equipped.accessory) fillAccessory(ch, equipped.accessory);

  if (equipped.hat) {
    ch.hatGroup.visible = false;
    fillWardrobeHat(ch, equipped.hat);
  } else {
    ch.hatGroup.visible = true;
    slotGroup(ch.head, 'wardrobeHat');
  }

  if (equipped.tool) fillHolsteredTool(ch, equipped.tool);
  shadows(ch.group, true, false);
}

/** Kilitli parçalar için koyu silüet malzemesi uygular. */
export function applySilhouette(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.material = SILHOUETTE_MAT;
  });
}
