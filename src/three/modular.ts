// Modüler binalar: Hunyuan ile üretilip ızgaraya oturtulmuş parçalardan (public/models/mod/) bina kurar.
// Izgara (gerçek metre): duvar modülü 2,0 × 2,9 × 0,25; çatı 40°; binalar X boyunca w modül, Z boyunca 2 modül (4 m).
// Parça yönü: genişlik X, yukarı Y, ön yüz +Z, pivot taban ortası (araclar/isle_mod.py böyle çıkarır).
import * as THREE from 'three';
import { glbModel, hasModel, isKnown, request } from './glbModels';
import { registerSharedMaterial } from './palette';

export type Mat = 'ahsap' | 'catki' | 'tas' | 'siva' | 'tugla' | 'mermer';
export interface HouseSpec {
  w: number; // ön cephe modül sayısı (2 m)
  floors: Mat[]; // alttan üste kat malzemeleri
  roof: 'kiremit' | 'arduvaz' | 'ahsap';
  door?: number; // kapının ön cephedeki modül sırası (varsayılan orta)
  bigDoor?: boolean; // tuğla atölye: 2 modüllük büyük kapı
  giris?: boolean; // lonca: 2 modüllük taş giriş kemeri
  vitrin?: boolean; // dükkân: kapı dışındaki ön zemin kat modülleri vitrin
  tabela?: 'olta' | 'bicak' | 'lonca' | 'ray'; // kapı yanına asılı dükkân tabelası
  portik?: boolean; // müze: önde sütunlu alınlık ve basamak
  baca?: boolean;
  balkon?: boolean;
  catiPencere?: number;
  cicek?: boolean;
  temel?: boolean;
}

const MOD = 2, FH = 2.9, D = 4, PITCH = (40 * Math.PI) / 180, TEMEL = 0.4;
const RIDGE = (D / 2) * Math.tan(PITCH), OVER = 0.35; // OVER: çatı saçak taşması
const m = (n: string) => 'mod/' + n;

/** Kat malzemesine göre duvar parçası adı (mermerde pencere yok: düz duvar). */
function wall(mat: Mat, kind: 'duvar' | 'duvar_pencere' | 'duvar_kapi' | 'kose') {
  if (mat === 'mermer') return m(kind === 'duvar_kapi' ? 'mermer_kapi' : kind === 'kose' ? 'siva_kose' : 'mermer_duvar');
  if (mat === 'tugla' && kind === 'kose') return m('tas_kose'); // tugla_kose duvardan çok daha parlak turuncu çıktı
  if (mat === 'tugla' && kind === 'duvar_kapi') return m('tugla_duvar_pencere');
  return m(`${mat}_${kind}`);
}

/** Parçalar yüklü değilse yüklemeyi başlatır ve null döner (köy, yüklenince binayı yeniden kurar). */
function ready(names: Iterable<string>): boolean {
  let ok = true;
  for (const n of new Set(names)) { if (!request(n)) return false; if (!hasModel(n)) ok = false; }
  return ok;
}

export type Put = { opt?: boolean; n: string; x: number; y: number; z: number; ry?: number; sx?: number; sy?: number; sz?: number; rx?: number; rz?: number };

/** Kapalı ev: dört duvar, köşe direkleri, kat kornişleri, beşik çatı. Parça eksikse null. */
export function kitHouse(s: HouseSpec): THREE.Group | null {
  const W = s.w * MOD, puts: Put[] = [];
  const y0 = s.temel !== false ? TEMEL : 0;
  const door = s.door ?? Math.floor((s.w - 1) / 2);
  const topMat = s.floors[s.floors.length - 1];
  const roofMat = topMat === 'ahsap' ? 'ahsap' : 'catki';
  s.floors.forEach((mat, k) => {
    const y = y0 + k * FH;
    for (let i = 0; i < s.w; i++) {
      const x = -W / 2 + MOD / 2 + i * MOD;
      const wide = s.bigDoor || s.giris;
      const isDoor = k === 0 && (i === door || (wide && i === door + 1));
      const vit = k === 0 && s.vitrin && (mat === 'catki' || mat === 'tas') && isKnown(m(`${mat}_duvar_vitrin`));
      if (isDoor && wide) { if (i === door) puts.push(s.giris
        // gövdesi ±1,88 m, ön yüzü z=0: yan duvarlara değecek kadar genişler; basamakları temelden değil yerden başlar
        ? { n: m('lonca_giris'), x: x + MOD / 2, y: -0.06, z: D / 2 + 0.16, sx: 1.085, sy: (FH + y0 + 0.06) / 3.33 }
        : { n: m('tugla_duvar_buyuk_kapi'), x: x + MOD / 2, y, z: D / 2 }); }
      else puts.push({ n: isDoor ? wall(mat, 'duvar_kapi') : vit ? m(`${mat}_duvar_vitrin`) : wall(mat, k > 0 || i % 2 ? 'duvar_pencere' : 'duvar'), x, y, z: D / 2 });
      puts.push({ n: wall(mat, i % 2 ? 'duvar' : 'duvar_pencere'), x, y, z: -D / 2, ry: Math.PI });
    }
    for (const sx of [-1, 1]) for (let j = 0; j < 2; j++) puts.push({ n: wall(mat, k > 0 && j === 0 ? 'duvar_pencere' : 'duvar'), x: (sx * W) / 2, y, z: -D / 2 + MOD / 2 + j * MOD, ry: (sx * Math.PI) / 2 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) puts.push({ n: mat === 'mermer' ? m('tas_kose') : wall(mat, 'kose'), x: (sx * W) / 2, y, z: (sz * D) / 2 });
    if (k > 0) { // kat kornişi: iki katın birleşimini örter
      const kn = m(mat === 'ahsap' || mat === 'catki' ? 'kat_kornis_ahsap' : 'kat_kornis_tas');
      for (let i = 0; i < s.w; i++) { const x = -W / 2 + MOD / 2 + i * MOD; puts.push({ opt: true, n: kn, x, y: y - 0.12, z: D / 2 + 0.1 }, { opt: true, n: kn, x, y: y - 0.12, z: -D / 2 - 0.1, ry: Math.PI }); }
    }
  });
  // temel: iki sıra taş (yamaçta altı açılmasın); yan sıralar köşeyi de doldurur
  if (s.temel !== false) for (const y of [-0.4, -1.2]) {
    const sy = 0.8 / TEMEL;
    for (let i = 0; i < s.w; i++) {
      const x = -W / 2 + MOD / 2 + i * MOD, gir = s.giris && (i === door || i === door + 1);
      puts.push({ n: m('temel'), x, y, z: D / 2 - (gir ? 0.12 : 0), sy }, { n: m('temel'), x, y, z: -D / 2, ry: Math.PI, sy });
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) puts.push({ n: m('temel'), x: (sx * W) / 2, y, z: (sz * MOD) / 2, ry: (sx * Math.PI) / 2, sy });
  }
  // temel taşının uçları açık: köşeleri kapalı köşe taşı örter
  if (s.temel !== false) for (const sx of [-1, 1]) for (const sz of [-1, 1]) puts.push({ n: m('tas_kose'), x: (sx * W) / 2, y: -1.2, z: (sz * D) / 2, sx: 2, sy: (1.2 + TEMEL + 0.03) / 2.9, sz: 2 });
  // çatı
  const top = y0 + s.floors.length * FH;
  const alinMat = topMat === 'mermer' ? 'siva' : topMat; // alın üçgeni üst katın malzemesinden (yoksa çatkı)
  const alin = m(isKnown(m(`${alinMat}_alin`)) ? `${alinMat}_alin` : `${roofMat}_alin`);
  for (const sx of [-1, 1]) puts.push({ n: alin, x: (sx * W) / 2, y: top, z: 0, ry: (sx * Math.PI) / 2, sy: 0.93 }); // kenar taşları çatıdan taşmasın
  const ridge = m(s.roof === 'arduvaz' && isKnown(m('cati_arduvaz_mahya')) ? 'cati_arduvaz_mahya' : `${roofMat}_cati_mahya`), kenar = m('ahsap_cati_kenar'); // çatkı kenarı Hunyuan'dan eğik çıktı (1,65 m yüksek): düz tahta olan ahşabı kullan
  for (let i = 0; i < s.w; i++) puts.push({ n: ridge, x: -W / 2 + MOD / 2 + i * MOD, y: top + RIDGE - 0.05, z: 0 });
  // alın kenar tahtaları: çatı eğimi boyunca, iki uçta iki yön
  const SL = D / 2 / Math.cos(PITCH);
  if (!s.portik) for (const sx of [-1, 1]) for (const sz of [-1, 1]) puts.push({ n: kenar, x: sx * (W / 2 + OVER - 0.05), y: top + RIDGE / 2 - 0.12, z: (sz * (D / 2 + OVER)) / 2, ry: Math.PI / 2, rz: sz * PITCH, sx: (SL + OVER) / 2.61 });
  if (s.baca) puts.push({ opt: true, n: m('baca'), x: W / 2 - 1, y: top + RIDGE * 0.4, z: -D / 4 });
  if (s.catiPencere) for (let i = 0; i < s.catiPencere; i++) puts.push({ opt: true, n: m(s.roof === 'arduvaz' ? 'cati_pencere_arduvaz' : 'cati_pencere_kiremit'), x: -W / 2 + W * ((i + 1) / (s.catiPencere + 1)), y: top + 0.2, z: D / 4 });
  if (s.balkon && s.floors.length > 1) { // tahta döşeme + korkuluk (üretilen 'balkon' parçası bank gibi çıktı)
    const by = y0 + FH - 0.12;
    puts.push({ opt: true, n: m('zemin_tahta'), x: 0, y: by, z: D / 2 + 0.6, sz: 0.6 }, { opt: true, n: m('korkuluk'), x: 0, y: by + 0.1, z: D / 2 + 1.15 });
  }
  if (s.portik) {
    // revak: taş sahanlık, dört sütun, üstünde alınlık (alınlık parçasında sütun yok), önde basamak
    const PD = 1.7, zf = D / 2 + PD;
    for (let i = 0; i < s.w; i++) puts.push({ n: m('zemin_tas'), x: -W / 2 + MOD / 2 + i * MOD, y: 0, z: D / 2 + PD / 2, sy: y0 / 0.418, sz: PD / 2 });
    for (const k of [-1, -0.36, 0.36, 1]) puts.push({ n: m('mermer_sutun'), x: k * (W / 2 - 0.4), y: y0, z: zf - 0.45, sx: 0.72, sz: 0.72 });
    puts.push({ n: m('mermer_alin_sutunlu'), x: 0, y: y0 + FH, z: D / 2 + PD / 2 + 0.05, sx: W / 6 + 0.04, sy: 0.6, sz: 1.06 });
    for (let i = 0; i < 2; i++) puts.push({ opt: true, n: m('mermer_basamak'), x: (i - 0.5) * 2, y: 0, z: zf + 0.7, sy: y0 / 0.87, sz: 0.9 });
    for (const sx of [-1, 1]) puts.push({ n: m('tas_kose'), x: sx * 2.08, y: 0.1, z: zf - 0.05, rx: Math.PI / 2, sx: 1.2, sy: 1.5 / 2.9, sz: 2.1 }); // basamak yanakları: açık uçları örter
  }
  if (s.tabela) { const dx = -W / 2 + MOD / 2 + door * MOD + (s.bigDoor || s.giris ? MOD * 1.5 : MOD / 2) + 0.15; puts.push({ opt: true, n: m('tabela_' + s.tabela), x: dx, y: y0 + 2.0, z: D / 2 + 0.15 }); }
  if (s.cicek) for (let i = 0; i < s.w; i++) if (i !== door) puts.push({ opt: true, n: m('pencere_cicek'), x: -W / 2 + MOD / 2 + i * MOD, y: y0 + 0.9, z: D / 2 + 0.25 });

  const use = puts.filter((p) => !p.opt || isKnown(p.n)); // süs parçası henüz üretilmediyse atlanır
  if (!ready(use.map((p) => p.n))) return null;
  const g = new THREE.Group();
  for (const p of use) {
    const o = glbModel(p.n)!;
    o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, 'YXZ');
    o.scale.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1);
    g.add(o);
  }
  g.add(...roofSlabs(W, top, s.roof));
  g.userData.kit = { w: W, d: D };
  return g;
}

/** Açık sundurma (balıkhane): çatallı direkler, uzun kenarda kirişler, şekilli beşik çatı; parça eksikse null. */
export function kitShed(w: number, d: number, h: number, roof: RoofKind, pitchDeg: number, extra: Put[] = []): THREE.Group | null {
  const P: Put[] = [];
  const nx = Math.round(w / 4);
  for (let i = 0; i <= nx; i++) for (const z of [-d / 2, d / 2]) P.push({ n: 'sundurma_direk', x: -w / 2 + (i * w) / nx, y: 0, z, sx: 0.45, sy: h / 3.5, sz: 0.45 });
  for (let i = 0; i < nx; i++) for (const z of [-d / 2, d / 2]) P.push({ n: 'sundurma_kiris', x: -w / 2 + ((i + 0.5) * w) / nx, y: h - 0.3, z, sx: w / nx / 4 });
  const g = kitParts([...P, ...extra]);
  if (!g) return null;
  g.add(...roofSlabs(w, h, roof, d, (pitchDeg * Math.PI) / 180));
  return g;
}

/** Pazar tentesi (kod): dört köşe direği (Hunyuan kirişinden), hafif kavisli çizgili bez ve dilimli saçak; önde orta direk yok. */
const AWN = new Map<number, THREE.MeshStandardMaterial>();
function awningMat(color: number): THREE.MeshStandardMaterial {
  let mm = AWN.get(color);
  if (mm) return mm;
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const x = c.getContext('2d')!;
  const col = '#' + color.toString(16).padStart(6, '0');
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f4efe2' : col; x.fillRect(i * 64, 0, 64, 128); }
  // bez dokusu: hafif dikey kıvrım gölgesi
  for (let i = 0; i < 512; i++) { x.fillStyle = `rgba(0,0,0,${0.05 + 0.05 * Math.sin((i / 64) * Math.PI * 2)})`; x.fillRect(i, 0, 1, 128); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  mm = registerSharedMaterial(new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide }));
  AWN.set(color, mm);
  return mm;
}
export function makeAwning(color: number, w: number, d: number, h: number): THREE.Group | null {
  const post = 'mod/sundurma_kiris';
  if (!request(post) || !hasModel(post)) return null;
  const g = new THREE.Group(), mat = awningMat(color);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // direk: 4 m kiriş dikine, kesiti 0,13 m
    const ph = h + (sz < 0 ? 0.29 : 0.02), o = glbModel(post)!; // kiriş pivotu boyunun ortasında: dikine çevirince yarısı yere girmesin
    o.rotation.z = Math.PI / 2; o.scale.set(ph / 4, 0.3, 0.3);
    o.position.set(sx * (w / 2 - 0.04), ph / 2, sz * (d / 2 - 0.1)); g.add(o);
  }
  // bez: arkada yüksek, önde alçak; enine hafif kavis (çizgiler önden arkaya)
  const nx = 16, nz = 6, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / nz, X = (u - 0.5) * (w + 0.3), Z = (0.5 - v) * (d + 0.4);
    pos.push(X, h + 0.35 * v + 0.12 * Math.sin(Math.PI * u) - 0.04 * Math.sin(Math.PI * v), Z); uv.push(u * 2, v);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cg.setIndex(idx); cg.computeVertexNormals();
  const cloth = new THREE.Mesh(cg, mat); cloth.castShadow = true; g.add(cloth);
  // saçak: önde dilimli şerit
  const sc: number[] = [], su: number[] = [], si: number[] = [], N = 16, fz = (d + 0.4) / 2, top = h;
  for (let i = 0; i <= N * 4; i++) { const u = i / (N * 4), X = (u - 0.5) * (w + 0.3), yb = top - 0.22 - 0.07 * Math.abs(Math.sin(u * N * Math.PI)); sc.push(X, top + 0.12 * Math.sin(Math.PI * u), fz, X, yb, fz); su.push(u * 2, 1, u * 2, 0.6); }
  for (let i = 0; i < N * 4; i++) { const a = i * 2; si.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.Float32BufferAttribute(sc, 3)); vg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); vg.setIndex(si); vg.computeVertexNormals();
  g.add(new THREE.Mesh(vg, mat));
  g.traverse((o) => { o.userData.dynamic = true; });
  return g;
}

/** Serbest yerleşim (fener, pazar, kamp gibi ev olmayan yapılar): parça listesini kurar; parça eksikse null. */
export function kitParts(list: Put[]): THREE.Group | null {
  const use = list.filter((p) => !p.opt || isKnown(m(p.n)));
  if (!ready(use.map((p) => m(p.n)))) return null;
  const g = new THREE.Group();
  for (const p of use) {
    const o = glbModel(m(p.n))!;
    o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, 'YXZ');
    o.scale.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1);
    g.add(o);
  }
  g.userData.kit = { parts: true };
  return g;
}

// Çatı yüzeyi: Hunyuan tek eğimli paneli üretemiyor (mini beşik çatı çıkıyor). Bunun yerine şekilli levha:
// her kiremit sırası bir alttakinin üstüne biner (basamak), kiremitte sırt/oluk dalgası var; doku sıra derzleriyle hizalı.
type RoofKind = 'kiremit' | 'arduvaz' | 'ahsap';
// rep: dokunun bir tekrarı kaç metre; derz: dokuda sıra altı koyu çizginin üstten piksel konumu (2000 px'te, araclar ölçtü)
const ROOF: Record<RoofKind, { rep: number; rows: number; lip: number; derz: number; wave: number; oluk: number }> = {
  kiremit: { rep: 3, rows: 12, lip: 0.05, derz: 11, wave: 0.055, oluk: 59 },
  arduvaz: { rep: 3, rows: 12, lip: 0.035, derz: 127, wave: 0, oluk: 0 },
  ahsap: { rep: 3, rows: 12, lip: 0.045, derz: 98, wave: 0, oluk: 0 },
};
const ROOF_MATS = new Map<RoofKind, THREE.MeshStandardMaterial>();
function roofMaterial(kind: RoofKind): THREE.MeshStandardMaterial {
  let mm = ROOF_MATS.get(kind);
  if (mm) return mm;
  mm = registerSharedMaterial(new THREE.MeshStandardMaterial({ color: kind === 'kiremit' ? 0xc4562f : kind === 'arduvaz' ? 0x4f6680 : 0x8a5a33, roughness: 0.85 }));
  ROOF_MATS.set(kind, mm);
  const tl = new THREE.TextureLoader(), url = (x: string) => import.meta.env.BASE_URL + `models/mod/doku_${kind}${x}.jpg`;
  const prep = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  tl.load(url(''), (t) => { t.colorSpace = THREE.SRGBColorSpace; mm!.map = prep(t); mm!.color.set(0xffffff); mm!.needsUpdate = true; }, undefined, () => {});
  tl.load(url('_n'), (t) => { mm!.normalMap = prep(t); mm!.normalScale.set(0.8, 0.8); mm!.needsUpdate = true; }, undefined, () => {});
  return mm;
}

/** Bir çatı yüzü (ön eğim); s: saçaktan mahyaya eğim boyunca, n: yüzey normali yönünde kabarma. */
function roofSideGeometry(L: number, SL: number, kind: RoofKind, P = PITCH): THREE.BufferGeometry {
  const c = ROOF[kind], pitch = c.rep / c.rows;
  const voff = 1 - c.derz / 2000; // s=0 (saçak) bir sıra derzine denk gelsin
  const nx = c.wave ? Math.ceil(L / (c.rep / 12) * 8) : Math.ceil(L * 2);
  const ou = c.oluk / 2000, per = c.rep / 12;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const wave = (x: number) => c.wave ? c.wave * Math.abs(Math.sin((Math.PI * ((x + L / 2) / c.rep - ou)) / (per / c.rep))) : 0;
  const strip = (s0: number, n0: number, s1: number, n1: number, v0: number, v1: number) => { // x boyunca iki çizgi arası şerit
    const b = pos.length / 3;
    for (const [sv, nv, vv] of [[s0, n0, v0], [s1, n1, v1]]) for (let i = 0; i <= nx; i++) {
      const x = -L / 2 + (L * i) / nx; pos.push(x, sv, nv + wave(x)); uv.push((x + L / 2) / c.rep, sv / c.rep + vv);
    }
    for (let i = 0; i < nx; i++) idx.push(b + i, b + i + 1, b + nx + 1 + i, b + i + 1, b + nx + 2 + i, b + nx + 1 + i);
  };
  const rows = Math.ceil(SL / pitch);
  for (let r = 0; r < rows; r++) {
    const s0 = r * pitch, s1 = Math.min(SL, (r + 1) * pitch);
    strip(s0, c.lip, s1, 0, voff, voff); // sıra yüzeyi: alt ucu kalkık
    if (s1 < SL) strip(s1, 0, s1, c.lip, voff, voff + 0.004); // basamak (bir üst sıranın alt kenarı)
  }
  strip(0, -0.07, 0, c.lip, voff - 0.01, voff); // saçak alın yüzü
  const g = new THREE.BufferGeometry();
  // yerel (x, s, n) -> ön eğim: s=0 saçak, s=SL mahya; mahya noktası orijin
  for (let i = 0; i < pos.length; i += 3) {
    const sv = pos[i + 1], nv = pos[i + 2];
    pos[i + 1] = -(SL - sv) * Math.sin(P) + nv * Math.cos(P);
    pos[i + 2] = (SL - sv) * Math.cos(P) + nv * Math.sin(P);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // alt yüz: düz levha (içeriden/alttan bakınca boşluk görünmesin)
  return g;
}

function roofSlabs(W: number, top: number, kind: RoofKind, DD = D, PITCH_ = PITCH): THREE.Mesh[] {
  const PITCH = PITCH_, RIDGE = (DD / 2) * Math.tan(PITCH);
  const SL = DD / 2 / Math.cos(PITCH) + OVER, L = W + OVER * 2;
  const geo = roofSideGeometry(L, SL, kind, PITCH), mat = roofMaterial(kind);
  const under = new THREE.PlaneGeometry(L, SL);
  return [1, -1].flatMap((side) => {
    const me = new THREE.Mesh(geo, mat);
    me.position.set(0, top + RIDGE + 0.08, 0); me.scale.z = side; // arka eğim: aynalı (three.js ön yüzü kendisi çevirir)
    const un = new THREE.Mesh(under, mat); // alttan bakış
    un.rotation.set(side * PITCH + Math.PI / 2, 0, 0, 'XYZ');
    un.position.set(0, top + RIDGE + 0.01 - Math.sin(PITCH) * SL / 2, side * Math.cos(PITCH) * SL / 2);
    for (const o of [me, un]) { o.castShadow = o.receiveShadow = true; o.userData.dynamic = true; } // aynalı/dönük: birleştirme dışı
    return [me, un];
  });
}
