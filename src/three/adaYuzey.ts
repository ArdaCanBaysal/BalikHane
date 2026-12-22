// Yeni adaların yüzeyi: kar, buz, kum, çimen, volkanik kaya. Renk köşeden değil pikselde, yükseklik + eğim + dokudan seçilir;
// geçişler doğal kırılır. Dokular ana adayla ortaktır (doku_kaya: yalnız parlaklık, doku_cimen_cicekli): ek indirme yok.
import * as THREE from 'three';
import type { AdaId } from './adalar';

const bos = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); bos.needsUpdate = true; // doku gelene kadar (ya da yoksa) orta gri
const doku = { tKaya: { value: bos as THREE.Texture }, tCim: { value: bos as THREE.Texture }, uDoku: { value: 0 } };
let istendi = false;
function dokuIste() {
  if (istendi) return; istendi = true;
  const tl = new THREE.TextureLoader(), base = import.meta.env.BASE_URL + 'models/mod/doku_';
  for (const [k, f] of [['tKaya', 'kaya'], ['tCim', 'cimen_cicekli']] as const)
    tl.load(base + f + '.jpg', (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; doku[k].value = t; if (k === 'tCim') doku.uDoku.value = 1; }, undefined, () => {});
}
const VERT_BAS = '#include <common>\nvarying vec3 vWP;\nvarying vec3 vWN;';
const VERT = `#include <begin_vertex>
  { vec4 wq = vec4(transformed, 1.0); vec3 wn = objectNormal;
  #ifdef USE_INSTANCING
    wq = instanceMatrix * wq; wn = mat3(instanceMatrix) * wn;
  #endif
  vWP = (modelMatrix * wq).xyz; vWN = normalize(mat3(modelMatrix) * wn); }`;
const FRAG_BAS = `#include <common>
  varying vec3 vWP; varying vec3 vWN; uniform sampler2D tKaya, tCim; uniform float uDoku;
  float pr(vec2 q) { return texture2D(tKaya, q).r * 2.0; } // sRGB çözülmüş parlaklık, KAT ile ortalaması ~1'e çekilir
  float yum(vec2 q) { return texture2D(tKaya, q, 4.5).r * 2.0; } // bulanık (mip): yalnız geniş leke, kum tanesi yok
  float ucYuz(vec3 p, vec3 n, float s) { // üç eksenden izdüşüm: dik yüzde uzama olmaz
    vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
    return pr(p.zy / s) * w.x + pr(p.xz / s) * w.y + pr(p.xy / s) * w.z;
  }`;
/** Uzaktaki ada siste tümüyle kaybolmasın: soluk siluet kalır. */
const sis = (tavan: number) => `#ifdef USE_FOG
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, min(${tavan.toFixed(2)}, smoothstep(fogNear, fogFar, vFogDepth)));
  #endif`;

const ORTAK = `
  vec3 P = vWP, N = normalize(vWN); float h = P.y, egim = 1.0 - N.y;
  float genis = 1.0 + (yum(P.xz / 61.0) * KAT - 1.0) * 1.8, orta = 1.0 + (yum(P.xz / 23.0 + 0.3) * KAT - 1.0) * 1.8;      // geniş leke, kenar kırıcı
  float uzak = smoothstep(35.0, 170.0, vFogDepthY);
  float ince = 1.0, cok = 1.0; // uzakta yalnız iri doku, yakında yalnız ince: ortada karışır
  if (uzak < 0.99) ince = ucYuz(P, N, 5.0) * KAT;
  if (uzak > 0.01) ince = mix(ince, ucYuz(P + 7.0, N, 31.0) * KAT, uzak * 0.85);
  if (vFogDepthY < 95.0) cok = mix(ucYuz(P.yzx, N.yzx, 1.7) * KAT, 1.0, smoothstep(40.0, 95.0, vFogDepthY));     // yüzey ayrıntısı
  float kir = (orta - 1.0) * 0.5 + (genis - 1.0) * 0.35;                         // -..+ sınır oynatma
  g_N = N; float yakinlik = 1.0 - smoothstep(25.0, 90.0, vFogDepthY);`;
const YUZ: Record<AdaId, string> = {
  buzul: `
  // kaya: yatay katmanlı mavi-gri, çıkıntılarda kar tozu
  float kat = P.y / 2.3 + (genis - 1.0) * 1.6, kf = fract(kat);
  vec3 kaya = mix(vec3(0.24, 0.29, 0.35), vec3(0.42, 0.47, 0.53), clamp(genis - 0.45, 0.0, 1.0)) * (0.45 + 0.6 * ince) * (0.88 + 0.24 * fract(sin(floor(kat) * 12.9) * 437.5));
  kaya *= 1.0 - 0.35 * smoothstep(0.80, 1.0, kf);
  kaya = mix(kaya, vec3(0.86, 0.91, 0.96), smoothstep(0.30, 0.02, kf) * smoothstep(0.86, 0.45, egim) * 0.75);
  // kar: rüzgâr dalgası, çukurda mavi
  float ruz = pr(vec2(P.x * 0.9 + P.z * 0.35, P.z * 0.16 - P.x * 0.06) / 6.0) * KAT;
  vec3 kar = mix(vec3(0.70, 0.80, 0.91), vec3(0.93, 0.955, 0.98), clamp(0.55 + (ruz - 1.0) * 0.55 + (genis - 1.0) * 0.5, 0.0, 1.0));
  kar *= 0.965 + 0.05 * cok * yakinlik;
  kar += step(0.9965, fract(sin(dot(floor(P.xz * 16.0), vec2(127.1, 311.7))) * 43758.5)) * 0.35 * yakinlik; // pırıltı
  float kayaW = smoothstep(0.30, 0.44, egim + kir * 0.30);
  vec3 col = mix(kar, kaya, kayaW);
  // kıyı buzu: çatlaklı camgöbeği
  float cat = smoothstep(0.10, 0.0, abs(ince - 0.92)) * 0.5;
  vec3 buz = mix(vec3(0.36, 0.60, 0.70), vec3(0.62, 0.82, 0.88), clamp(orta - 0.4, 0.0, 1.0)) + cat * vec3(0.30, 0.28, 0.24);
  float buzW = 1.0 - smoothstep(0.35, 1.0, h + kir * 0.5);
  col = mix(col, buz, buzW);
  puruz = mix(mix(0.82, 0.95, kayaW), 0.28, buzW); kabart = mix(0.25, 1.0, kayaW);`,
  resif: `
  float dalga = sin(dot(P.xz, vec2(2.6, 1.5)) + (orta - 1.0) * 7.0) * 0.5 + 0.5; // rüzgâr izi
  vec3 kum = mix(vec3(0.80, 0.68, 0.47), vec3(0.93, 0.84, 0.64), clamp(0.5 + (genis - 1.0) * 0.6, 0.0, 1.0)) * (0.93 + 0.05 * dalga * yakinlik) * (0.90 + 0.10 * cok);
  kum *= mix(vec3(0.66, 0.62, 0.58), vec3(1.0), smoothstep(-0.30, 0.28, h + kir * 0.15)); // ıslak kum
  float kabuk = step(0.9975, fract(sin(dot(floor(P.xz * 7.0), vec2(12.98, 78.23))) * 43758.5)); kum = mix(kum, vec3(0.98, 0.93, 0.88), kabuk * yakinlik * 0.8);
  vec3 g1 = texture2D(tCim, P.xz / 4.5).rgb, g2 = texture2D(tCim, vec2(P.z, -P.x) / 11.0 + 0.37).rgb;
  vec3 cim = mix(vec3(0.24, 0.36, 0.10), mix(g1, g2, 0.4) * vec3(0.80, 1.06, 0.72), uDoku) * (0.85 + 0.25 * clamp(genis, 0.0, 1.6));
  cim = mix(cim, vec3(0.62, 0.54, 0.30), smoothstep(1.12, 1.5, genis) * 0.45); // kurumuş yer
  float cimW = smoothstep(0.95, 1.30, h + kir * 0.75);
  vec3 col = mix(kum, cim, cimW);
  vec3 tas = mix(vec3(0.42, 0.37, 0.30), vec3(0.66, 0.60, 0.50), clamp(genis - 0.4, 0.0, 1.0)) * (0.5 + 0.55 * ince);
  float tasW = smoothstep(0.20, 0.32, egim + kir * 0.18); col = mix(col, tas, tasW);
  // su altı: mercan kayası lekeleri, koyu yosun
  float alt = 1.0 - smoothstep(-1.05, -0.75, h);
  vec3 dip = mix(vec3(0.76, 0.74, 0.58), mix(vec3(0.44, 0.52, 0.40), vec3(0.62, 0.42, 0.40), step(1.0, orta)), smoothstep(1.0, 1.35, ince * 0.5 + genis * 0.5));
  col = mix(col, dip, alt);
  puruz = 0.94; kabart = mix(0.10, 0.8, tasW);`,
  ucurum: `
  float kat = P.y / 1.7 + (genis - 1.0) * 1.2;
  vec3 kaya = mix(vec3(0.040, 0.038, 0.050), vec3(0.105, 0.098, 0.115), clamp(genis - 0.4, 0.0, 1.0)) * (0.40 + 0.72 * ince) * (0.84 + 0.32 * fract(sin(floor(kat) * 12.9) * 437.5));
  kaya *= 1.0 - 0.45 * smoothstep(0.10, 0.0, abs(ince - 0.80)); // çatlak
  float duz = 1.0 - smoothstep(0.10, 0.26, egim + kir * 0.12);
  vec3 kul = mix(vec3(0.085, 0.078, 0.085), vec3(0.165, 0.150, 0.150), clamp(0.5 + (orta - 1.0) * 0.8, 0.0, 1.0)) * (0.82 + 0.20 * cok);
  vec3 col = mix(kaya, kul, duz);
  float liken = smoothstep(1.10, 1.38, orta * 0.55 + ince * 0.45) * (1.0 - smoothstep(16.0, 30.0, h)) * smoothstep(1.2, 2.4, h);
  col = mix(col, vec3(0.17, 0.20, 0.09), liken * 0.55);
  col *= mix(0.62, 1.0, smoothstep(0.1, 1.2, h + kir * 0.4)); // ıslak dip
  puruz = mix(0.55, 0.95, smoothstep(0.1, 1.2, h)); kabart = mix(1.0, 0.4, duz);`,
};
/** Ada arazisinin malzemesi (tavan: uzak siluetin sis sınırı). */
export function adaMalzeme(id: AdaId, tavan: number): THREE.MeshStandardMaterial {
  dokuIste();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, doku);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_BAS + '\nvarying float vFogDepthY;').replace('#include <begin_vertex>', VERT).replace('#include <fog_vertex>', '#include <fog_vertex>\nvFogDepthY = -mvPosition.z;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', FRAG_BAS + '\nvarying float vFogDepthY;\nfloat puruz; float kabart; vec3 g_N;\n#define KAT 2.35')
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ ${ORTAK}\n${YUZ[id]}\n  diffuseColor.rgb = col; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = puruz;')
      // kabartı: aynı doku bir piksel yanda yeniden okunur (üç eksenli); yalnız yakında, uzakta hiç hesaplanmaz
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float gk = kabart * 0.22 * (1.0 - smoothstep(18.0, 60.0, vFogDepthY));
          vec3 wx = dFdx(vWP), wy = dFdy(vWP), dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
          if (gk > 0.004) { float b0 = ucYuz(vWP, g_N, 5.0), bx = ucYuz(vWP + wx, g_N, 5.0) - b0, by = ucYuz(vWP + wy, g_N, 5.0) - b0;
            vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float dt = dot(dx, r1);
            normal = normalize(max(abs(dt), 1e-7) * normal - sign(dt) * (bx * r1 + by * r2) * gk); } }`)
      .replace('#include <fog_fragment>', sis(tavan));
  };
  m.customProgramCacheKey = () => 'ada-' + id;
  return m;
}
/** Var olan malzemeye doku/kar/ton katar: parçalar (köşe renkli) ve ana adanın modelleri (çam, kaya) adaya uysun.
 *  kar: yukarı bakan yüze kar (0..1); ton: renk çarpanı; doku: parlaklık ayrıntısının gücü. */
export function adaKatman(src: THREE.MeshStandardMaterial, o: { kar?: number; ton?: number; doku?: number; ad: string }): THREE.MeshStandardMaterial {
  dokuIste();
  const m = src.clone(); m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, doku);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_BAS).replace('#include <begin_vertex>', VERT);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', FRAG_BAS + '\n#define KAT 2.35').replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 N = normalize(vWN); float d = ucYuz(vWP, N, 2.6) * KAT;
        diffuseColor.rgb *= ${new THREE.Color(o.ton ?? 0xffffff).toArray().map((v) => v.toFixed(3)).join(', ').replace(/^(.*)$/, 'vec3($1)')} * mix(1.0, 0.45 + 0.55 * d, ${(o.doku ?? 0).toFixed(2)});
        float k = smoothstep(0.25, 0.62, N.y + (d - 1.0) * 0.22) * ${(o.kar ?? 0).toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.925, 0.965), k); }`);
  };
  m.customProgramCacheKey = () => 'ada-katman-' + o.ad;
  return m;
}
