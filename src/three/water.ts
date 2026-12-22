// Su ve kıyı görünümü: deniz, göl ve koy için low-poly dalga, derinlik rengi, kıyı köpüğü ve yükseklik haritası.
import { BOAT } from '../data/balance';
import * as THREE from 'three';
import { COVE, FALL, HMAP, LAKE, LAKE_Y, WATER_Y, groundH } from './layout';
import { PALETTE } from './palette';

export function makeHeightMap(): THREE.DataTexture {
  const N = 512;
  const data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N - 0.5) * HMAP * 2;
      const z = ((j + 0.5) / N - 0.5) * HMAP * 2;
      const h = groundH(x, z), v = Math.max(0, Math.min(255, Math.round(((h + 3) / 4) * 255))), w = Math.max(0, Math.min(255, Math.round(((h + 3) / 16) * 255)));
      data.set([v, w, v, 255], (j * N + i) * 4); // r: -3..1 m ince (deniz kıyısı), g: -3..13 m kaba (yüksek göl)
    }
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function makeWater(hmap: THREE.DataTexture) {
  const uniforms = {
    uTime: { value: 0 },
    uStorm: { value: 0 },
    uDay: { value: 1 },
    uRain: { value: 0 },
    adaMap: { value: null as THREE.Texture | null }, // en yakın yeni adanın derinliği (adaGorunum)
    adaC: { value: new THREE.Vector3(1e6, 1e6, 1) },
    hmap: { value: hmap },
    uLevel: { value: WATER_Y },
    shallow: { value: new THREE.Color(PALETTE.water.shallow) },
    deep: { value: new THREE.Color(PALETTE.water.deep) },
    skyCol: { value: new THREE.Color(PALETTE.sky.waterReflection) },
    sunCol: { value: new THREE.Color(PALETTE.sky.sun) },
    fogCol: { value: new THREE.Color(PALETTE.sky.horizon) },
    sunDir: { value: new THREE.Vector3(0.5, 0.6, 0.3).normalize() },
    fogNear: { value: 90 },
    fogFar: { value: 420 },
  };

  const waves = `
    uniform float uStorm;
    uniform sampler2D hmap, adaMap;
    uniform vec3 adaC;
    uniform float uLevel;
    // Zemin yüksekliği (groundH'nin dokusu); dalga genliği sığlıkta ve kıyıda sönsün diye.
    float groundAt(vec2 p) {
      vec2 uv = p / ${(HMAP * 2).toFixed(1)} + 0.5;
      vec2 av = (p - adaC.xy) / (adaC.z * 2.0) + 0.5;
      if (av.x > 0.0 && av.x < 1.0 && av.y > 0.0 && av.y < 1.0) return texture2D(adaMap, av).r * 4.0 - 3.0;
      return (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) ? -3.0 : (texture2D(hmap, uv).r < 0.995 ? texture2D(hmap, uv).r * 4.0 - 3.0 : texture2D(hmap, uv).g * 16.0 - 3.0);
    }
    float regionMask(vec2 p, vec2 c, float r0, float r1) {
      return 1.0 - smoothstep(r0, r1, length(p - c));
    }
    float capMask(vec2 p, vec2 a, vec2 b, float r0, float r1) {
      vec2 ab = b - a; float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
      return 1.0 - smoothstep(r0, r1, length(p - a - ab * t));
    }
    float waveH(vec2 p, float t) {
      float lakeM = regionMask(p, vec2(${LAKE.x.toFixed(1)}, ${LAKE.z.toFixed(1)}), ${(LAKE.r - 1).toFixed(1)}, ${(LAKE.r + 5).toFixed(1)});
      float coveM = capMask(p, vec2(${COVE.x.toFixed(1)}, ${COVE.z.toFixed(1)}), vec2(${(COVE.x + COVE.len).toFixed(1)}, ${COVE.z.toFixed(1)}), ${(COVE.r - 1).toFixed(1)}, ${(COVE.r + 5.5).toFixed(1)});
      float shelter = mix(1.0, 0.28, lakeM) * mix(1.0, 0.62, coveM);
      // suyun altındaki derinlik (durgun seviyeye göre): kumsalda 0 -> dalga yok, su kıyıdan taşmaz
      float shore = smoothstep(0.05, 1.5, uLevel - groundAt(p));
      float a = (1.0 + uStorm * 2.2) * shelter * shore;
      float seaW = sin(p.x * 0.21 + t * 1.1) * 0.09
        + sin(p.y * 0.17 + t * 0.8) * 0.09
        + sin((p.x + p.y) * 0.43 + t * 1.7) * 0.035;
      float ripple = (sin(p.x * 0.85 + t * 1.9) + sin(p.y * 0.95 - t * 1.5)) * 0.012 * (lakeM + coveM * 0.5) * shore;
      return seaW * a + ripple;
    }`;

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: `
      uniform float uTime;
      varying vec3 vW;
      varying float vWave;
      ${waves}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float wh = waveH(w.xz, uTime);
        w.y += wh;
        vW = w.xyz;
        vWave = wh;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform float uTime, uDay, uRain, fogNear, fogFar;
      uniform vec3 shallow, deep, skyCol, sunCol, fogCol, sunDir;
      varying vec3 vW;
      varying float vWave;
      const float BAND4 = ${BOAT.band4.toFixed(1)}, BAND5 = ${BOAT.band5.toFixed(1)};
      ${waves}
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float rainRipple(vec2 p, float t) {
        vec2 g = p * 1.8;
        vec2 id = floor(g);
        vec2 f = fract(g) - 0.5;
        float h = hash(id);
        float phase = fract(t * 1.35 + h);
        float d = length(f - (vec2(hash(id + 7.1), hash(id + 13.7)) - 0.5) * 0.45);
        float ring = smoothstep(0.06, 0.0, abs(d - phase * 0.45)) * (1.0 - phase);
        return ring * step(0.35, h);
      }
      float surf(vec2 p) {
        float base = waveH(p, uTime) + (noise(p * 1.7 + uTime * 0.6) + noise(p * 3.9 - uTime * 0.9) * 0.5) * 0.035;
        return base + rainRipple(p, uTime) * uRain * 0.05;
      }
      void main() {
        vec2 p = vW.xz;
        float e = 0.25;
        float h0 = surf(p), hx = surf(p + vec2(e, 0.0)), hz = surf(p + vec2(0.0, e));
        vec3 smoothN = normalize(vec3(-(hx - h0) / e, 1.0, -(hz - h0) / e));
        vec3 flatN = normalize(cross(dFdy(vW), dFdx(vW)));
        if (flatN.y < 0.0) flatN = -flatN;
        vec3 n = normalize(mix(flatN, smoothN, 0.12));

        vec3 V = normalize(cameraPosition - vW);
        vec2 uv = p / ${(HMAP * 2).toFixed(1)} + 0.5;
        float ground = groundAt(p);
        float depth = max(0.0, vW.y - ground);

        float lakeM = regionMask(p, vec2(${LAKE.x.toFixed(1)}, ${LAKE.z.toFixed(1)}), ${(LAKE.r - 1).toFixed(1)}, ${(LAKE.r + 5).toFixed(1)});
        float coveM = capMask(p, vec2(${COVE.x.toFixed(1)}, ${COVE.z.toFixed(1)}), vec2(${(COVE.x + COVE.len).toFixed(1)}, ${COVE.z.toFixed(1)}), ${(COVE.r - 1).toFixed(1)}, ${(COVE.r + 5.5).toFixed(1)});

        vec3 shCol = mix(shallow, shallow * vec3(0.80, 1.04, 0.85), lakeM);
        vec3 dpCol = mix(deep, deep * vec3(0.72, 1.02, 0.86), lakeM);
        shCol = mix(shCol, shallow * vec3(0.86, 0.94, 1.05), coveM);
        dpCol = mix(dpCol, deep * vec3(0.76, 0.88, 1.04), coveM);

        vec3 midCol = mix(shCol, dpCol, 0.45);
        vec3 col = mix(shCol, midCol, smoothstep(0.08, 0.72, depth));
        col = mix(col, dpCol, smoothstep(0.65, 2.05, depth));

        // Açık denizde bölge rengi: Derin Çukur (band5 ötesi) belirgin koyu lacivert, sınırı keskin (şamandıralar scenery/seaBuoys).
        float th = atan(p.y, p.x), da = atan(sin(th + 1.5707963), cos(th + 1.5707963));
        float sd = length(p) - 50.0 * exp(-(da / 0.9) * (da / 0.9)) - 12.0 * exp(-(da / 1.7) * (da / 1.7)); // = layout.seaDist
        float pit = smoothstep(-2.5, 2.5, sd - BAND5 + (noise(p * 0.12) - 0.5) * 5.0);
        col = mix(col, dpCol * vec3(0.80, 0.90, 0.98), smoothstep(-20.0, 20.0, sd - BAND4) * smoothstep(1.7, 2.35, depth));
        col = mix(col, dpCol * vec3(0.22, 0.32, 0.52), pit * smoothstep(1.7, 2.35, depth));

        float fres = pow(1.0 - max(dot(n, V), 0.0), 3.2) * (1.0 - pit * 0.35);
        col = mix(col, skyCol, fres * 0.72);

        vec3 H = normalize(sunDir + V);
        float glint = pow(max(dot(n, H), 0.0), 180.0) * 2.4 + pow(max(dot(n, H), 0.0), 24.0) * 0.25;
        col += sunCol * glint;

        float surge = sin(uTime * 1.45 - depth * 4.2 + noise(p * 0.45) * 3.0) * 0.075 * mix(1.0, 0.45, lakeM);
        float edge = depth + surge;
        float foamPat = 0.58 + 0.42 * noise(p * 2.6 + uTime * 0.55);
        float foam = smoothstep(0.42, 0.04, edge) * foamPat;
        foam += smoothstep(0.11, 0.0, abs(edge - 0.68)) * 0.38 * noise(p * 3.1 - uTime * 0.45) * mix(1.0, 0.35, lakeM);
        foam += uStorm * smoothstep(0.12, 0.32, vWave) * 0.45;
        foam += uStorm * smoothstep(0.68, 0.94, noise(p * 0.65 + uTime * 0.35)) * 0.32;

        float rainHighlight = rainRipple(p, uTime) * uRain * (0.18 + 0.25 * uDay);
        vec3 dayFoam = mix(vec3(0.95, 0.98, 1.0), sunCol * 0.4 + skyCol * 0.6, 0.32);
        vec3 nightFoam = skyCol * 0.78 + vec3(0.08, 0.13, 0.2);
        vec3 foamCol = mix(nightFoam, dayFoam, uDay);
        foamCol = mix(foamCol, fogCol * 0.82 + vec3(0.1), uStorm * 0.3);
        col = mix(col, foamCol, clamp(foam + rainHighlight, 0.0, 1.0) * 0.88);

        float alpha = mix(0.42, 0.96, smoothstep(0.0, 1.35, depth)) + foam * 0.42 + fres * 0.28;
        float fog = smoothstep(fogNear, fogFar, distance(cameraPosition, vW));
        col = mix(col, fogCol, fog);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }`,
  });

  const geo = new THREE.PlaneGeometry(2, 2, 240, 240);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const warp = (u: number) => u * (95 + 805 * Math.pow(Math.abs(u), 3));
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, warp(pos.getX(i)));
    pos.setY(i, warp(pos.getY(i)));
  }
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  const water = new THREE.Mesh(geo, material);
  water.position.y = WATER_Y;
  water.renderOrder = 2;
  water.frustumCulled = false;

  const floorMat = new THREE.MeshBasicMaterial({ color: PALETTE.water.floor });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1000, 40).rotateX(-Math.PI / 2), floorMat);
  floor.position.set(0, -2.65, 0);

  // yüksek göl: aynı su görünümü, kendi seviyesinde (uLevel)
  const lakeMat = material.clone();
  lakeMat.uniforms = { ...uniforms, uLevel: { value: LAKE_Y } };
  const lake = new THREE.Mesh(new THREE.RingGeometry(0, LAKE.r + 1.2, 48, 10).rotateX(-Math.PI / 2), lakeMat);
  lake.position.set(LAKE.x, LAKE_Y, LAKE.z);
  lake.renderOrder = 2;

  // şelale: çentikten yarığa dökülen akan su perdesi + dipte köpük
  const fallH = LAKE_Y - WATER_Y + 0.25;
  const fallMat = new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv;
      float h(float x) { return fract(sin(x * 91.7) * 4375.5); }
      void main() {
        float col = floor(vUv.x * 14.0), sp = 1.1 + h(col) * 0.9;
        float s = fract(vUv.y * 2.2 + uTime * sp + h(col + 3.0));
        float streak = smoothstep(0.0, 0.25, s) * (1.0 - smoothstep(0.55, 1.0, s));
        float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        vec3 c = mix(vec3(0.62, 0.84, 0.92), vec3(0.96, 0.99, 1.0), streak);
        gl_FragColor = vec4(c, (0.62 + 0.3 * streak) * edge);
      }`,
  });
  const fall = new THREE.Group();
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2.4, fallH, 1, 1), fallMat);
  sheet.position.set(0, (LAKE_Y + WATER_Y) / 2, 0.25); sheet.rotation.x = -0.08;
  const foam = new THREE.Mesh(new THREE.CircleGeometry(1.9, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf2fbff, transparent: true, opacity: 0.55, depthWrite: false }));
  foam.position.set(0, WATER_Y + 0.06, 1.3);
  fall.add(sheet, foam);
  fall.position.set(FALL.x, 0, FALL.z); fall.rotation.y = FALL.ang;
  fall.renderOrder = 3;

  return { water, floor, floorMat, uniforms, lake, fall };
}
