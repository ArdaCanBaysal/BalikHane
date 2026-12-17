// 3D dünya motoru: sahne, gece-gündüz, oyuncu, kamera, etkileşimler, balık tutma, soyma, toplama, tekne.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { audio } from '../audio';
import { BAITS, BOAT, BUILDINGS, DAY_LENGTH, FISHING, SIZES, type BaitDef } from '../data/balance';
import { FISH, REGIONS, fishByLevel, regionOfLevel, type FishDef } from '../data/fish';
import { sizeLabel, stockRoom, type StockName } from '../game/actions';
import {
  autoRate, boatRange, boatSpeed, clickPower, clicksFor, critChance, fmt, gatherClicks, hatDef, holdCap, holdUsed, kovaFull, rawValue, regionUnlocked,
  rodDef, rollLevel, rollSize, villageLevel,
} from '../game/logic';
import { mk, pk, stockCount } from '../game/state';
import { A, bump, getG, setOffline, simulateAway } from '../game/store';
import { tick } from '../game/tick';
import { getUi, setUi, toast, type Tab, type Weather } from '../game/ui';
import { disposeFish, fishThumb, makeFish, setScrape, sizeScale } from './fishMesh';
import { BENCHES, COVE, KULUBE_SLOTS, LAKE, PIERS, PIER_Y, SLOTS, SPOT, WATER_Y, groundH, isLand, islandR, pierAt, waterH } from './layout';
import { makeMinigame, type Minigame } from './minigames';
import { glowMats, isSharedGeometry, isSharedMaterial, makeBoat, makeCharacter, makeRod, type Character } from './models';
import { PALETTE } from './palette';
import { cameraEase, castFeedback, catchFeedback, cleanFeedback, smoothCameraValue, smoothCameraVector } from './playerFeedback';
import { buildScenery, makeSky, type Node3, type Scenery } from './scenery';
import { Village } from './village';

type Phase = 'idle' | 'aim' | 'casting' | 'waiting' | 'bite' | 'reeling' | 'caught' | 'escaped';
interface Zone { text: string; run: () => void; click?: boolean }
interface Bite { level: number; z: number; off: number; boss: boolean; weird: boolean; baitTargeted: boolean; def: FishDef }

const WALK = 4.4, RUN = 7.4;
const SLICE_SHAPES = new Set(['yassi', 'uzun', 'yilan', 'ahtapot', 'kalamar']);
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, sstep = THREE.MathUtils.smoothstep;
const C = (hex: number) => new THREE.Color(hex);
const stepToward = (cur: number, target: number, rate: number, dt: number) => clamp(cur + Math.sign(target - cur) * Math.min(Math.abs(target - cur), dt * rate), 0, 1);
const MAP_DASH = [4, 4];
function disposeObject(o: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  o.traverse((child) => {
    const m = child as THREE.Mesh;
    if (!m.isMesh) return;
    if (!isSharedGeometry(m.geometry)) geometries.add(m.geometry);
    for (const material of Array.isArray(m.material) ? m.material : [m.material]) {
      if (!isSharedMaterial(material)) materials.add(material);
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
}
function fillRoundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.roundRect(x, y, w, Math.max(0, h), r); c.fill();
}
const PAL = {
  dayZen: C(PALETTE.sky.zenith), dayHor: C(PALETTE.sky.horizon),
  dawnZen: C(0x46639e), dawnHor: C(0xf0c2ab),
  sunsetZen: C(0x524273), sunsetHor: C(0xeb8d63),
  nightZen: C(0x101c3d), nightHor: C(0x233863),
  sun: C(0xfaedd2), sunDawn: C(0xf0bc95), sunSunset: C(0xed9264), moon: C(0xb8ccff), storm: C(0x5b6670),
  white: C(0xffffff), hemi: C(0xdde8ff),
  groundDay: C(0x78945e), groundDawn: C(0x6e605c), groundSunset: C(0x694d45), groundNight: C(0x2b3e59),
  shallow: C(PALETTE.water.shallow), deep: C(PALETTE.water.deep),
  shallowDawn: C(0x6eb0bd), deepDawn: C(0x224e70),
  shallowSunset: C(0x876c7a), deepSunset: C(0x262b52),
  shallowNight: C(0x1e4c63), deepNight: C(0x0b223b),
  stormWater: C(0x314d59),
};

export class World {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2200);
  private octx: CanvasRenderingContext2D;
  private raf = 0;
  private last = performance.now();
  private t = 0;
  private scenery: Scenery;
  private village: Village;
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private cleanups: (() => void)[] = [];
  private syncT = 0; private bumpT = 0;
  private zoneT = 0;
  private day = 1; // gün ışığı 0–1
  private storm = 0; private stormOn = false; private stormT = 200;
  private weather: Weather = 'clear'; private weatherT = 75;
  private fogAmt = 0; private rainAmt = 0;
  private hiddenAt = 0;

  // oyuncu
  private player: Character;
  private pos = new THREE.Vector3(SPOT.spawn.x, 0, SPOT.spawn.z);
  private vel = new THREE.Vector2();
  private camPos = new THREE.Vector3();
  private input = new THREE.Vector2();
  private cameraForward = new THREE.Vector3();
  private fpForward = new THREE.Vector3();
  private cameraOffset = new THREE.Vector3();
  private fpEye = new THREE.Vector3();
  private fpLook = new THREE.Vector3();
  private fishForward = new THREE.Vector3();
  private fishTarget = new THREE.Vector3();
  private lineTip = new THREE.Vector3();
  private cameraTarget = new THREE.Vector3();
  private desiredEye = new THREE.Vector3();
  private tpEye = new THREE.Vector3();
  private cameraEye = new THREE.Vector3();
  private cameraLook = new THREE.Vector3();
  private scratchA = new THREE.Vector3();
  private scratchB = new THREE.Vector3();
  private projectedBobber = new THREE.Vector3();
  private sunDirection = new THREE.Vector3();
  private lightDirection = new THREE.Vector3();
  private sunOffset = new THREE.Vector3();
  private envZenith = new THREE.Color();
  private envHorizon = new THREE.Color();
  private envSun = new THREE.Color();
  private envSkySun = new THREE.Color();
  private facing = Math.PI; private yaw = Math.PI; private pitch = -0.28;
  private smoothYaw = Math.PI; private smoothPitch = -0.28;
  private dist = 6.5; private targetDist = 6.5; private camDist = 6.5;
  private viewBlend = 0;
  private walkT = 0; private swing = 0;
  private moveBlend = 0; private sprintBlend = 0; private fishingBlend = 0;
  private keys = new Set<string>();
  private held = false; private tap = false; private dir = 0;
  private dragging = false; private locked = false;
  private mouse = { x: 0, y: 0 };
  private zoneE: Zone | null = null; private zoneF: Zone | null = null;
  private hatId = '';

  // olta
  private rod = makeRod(); private fpRod = makeRod();
  private bobber: THREE.Group; private bobTop: THREE.MeshStandardMaterial;
  private line: THREE.Line;
  private ripples: THREE.Mesh[] = [];
  private phase: Phase = 'idle';
  private timer = 0; private aimT = 0;
  private region = 0; private fishDir = new THREE.Vector3(0, 0, 1);
  private castFrom = new THREE.Vector3(); private castTo = new THREE.Vector3();
  private bite: Bite | null = null;
  private castBait: BaitDef = BAITS[0];
  private mg: Minigame | null = null;
  private escapeMsg = '';
  private trophy: THREE.Group | null = null;
  private thumb: HTMLImageElement | null = null;
  private reelTick = 0;

  // soyma
  private bench = -1;
  private benchHolder = new THREE.Group();
  private benchFish: THREE.Group | null = null;
  private benchKey = '';
  private cur: { src: 'kova' | 'queue'; key: string } | null = null;
  private work = 0; private combo = 0; private lastClick = -9; private tidyBroken = false; private autoAcc = 0;
  private shake = 0; private camBlend = 0;
  private slice: { active: boolean; dev: number; idx: number } = { active: false, dev: 0, idx: 0 };
  private sliceCoords = { ax: 0, ay: 0, bx: 0, by: 0 };
  private floats: { x: number; y: number; text: string; life: number; color: string; scale?: number }[] = [];
  private parts: { m: THREE.Mesh; v: THREE.Vector3; life: number }[][] = [[], [], [], []];

  // tekne
  private boat: THREE.Group | null = null; private boatHull = 0;
  private boatPos = new THREE.Vector3(SPOT.boat.x, WATER_Y + 0.42, SPOT.boat.z);
  private boatYaw = 0; private boatSpeed = 0; private fuel = 0;
  private rain: THREE.LineSegments;

  private outline: [number, number][] = [];
  private speedup = 1;
  private perf: [number, number] = [0, 0];
  private gameState = getG();

  constructor(private canvas: HTMLCanvasElement, private overlay: HTMLCanvasElement, private onError: (error: unknown) => void) {
    const g = getG();
    const gfx = g.settings.gfx;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = gfx > 0;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.octx = overlay.getContext('2d')!;
    const s = this.scene;
    s.fog = new THREE.Fog(PALETTE.sky.horizon, 70, 300);

    const pm = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.add(makeSky().sky);
    s.environment = pm.fromScene(envScene, 0, 1, 2000).texture;
    pm.dispose();
    this.hemi = new THREE.HemisphereLight(0xd4e6fa, 0x78945e, 0.6);
    this.sun = new THREE.DirectionalLight(0xfaedd2, 2.45);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(gfx === 0 ? 1024 : 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -38; sc.right = 38; sc.top = 38; sc.bottom = -38; sc.near = 1; sc.far = 180;
    this.sun.shadow.bias = -0.0003; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 3;
    s.add(this.hemi, this.sun, this.sun.target);

    const isWebGL2 = this.renderer.capabilities.isWebGL2;
    const canRenderHalfFloat = isWebGL2
      ? this.renderer.extensions.has('EXT_color_buffer_float')
      : this.renderer.extensions.has('EXT_color_buffer_half_float');
    const samples = gfx === 0 || !isWebGL2 ? 0 : Math.min(4, this.renderer.capabilities.maxSamples);
    const rt = new THREE.WebGLRenderTarget(1, 1, {
      samples,
      type: canRenderHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
    });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(s, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), gfx > 0 ? 0.22 : 0, 0.75, 1.05);
    this.bloom.enabled = gfx > 0;
    this.composer.addPass(this.bloom);
    this.composer.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
        void main(){ vec4 c = texture2D(tDiffuse, vUv);
          float l = dot(c.rgb, vec3(0.2126,0.7152,0.0722));
          c.rgb = mix(vec3(l), c.rgb, 1.03);
          vec2 d = vUv - 0.5; c.rgb *= 1.0 - dot(d,d) * 0.42;
          gl_FragColor = c; }`,
    }));
    this.composer.addPass(new OutputPass());

    this.scenery = buildScenery(s, gfx);
    this.village = new Village(s);
    this.village.sync(g);

    this.player = makeCharacter({ shirt: 0x2f7fb0, pants: 0x3a4a5a, skin: 0xf4c9a0, hat: 0xe2b85a, band: 0xd9483b });
    s.add(this.player.group);
    this.rod.rod.rotation.x = 1.9; this.rod.rod.visible = false;
    this.player.hand.add(this.rod.rod);
    s.add(this.camera);
    this.fpRod.rod.position.set(0.38, -0.5, -0.5); this.fpRod.rod.rotation.set(-0.95, 0, -0.12); this.fpRod.rod.visible = false;
    this.camera.add(this.fpRod.rod);

    this.bobber = new THREE.Group();
    this.bobTop = new THREE.MeshStandardMaterial({ color: 0xe94f37, roughness: 0.25, emissive: 0xff2200, emissiveIntensity: 0 });
    this.bobber.add(
      new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), this.bobTop),
      new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 })),
    );
    this.bobber.visible = false;
    s.add(this.bobber);
    for (let i = 0; i < 2; i++) {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
      r.visible = false; r.renderOrder = 3;
      s.add(r); this.ripples.push(r);
    }
    this.line = new THREE.Line(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 3), 3)),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }),
    );
    this.line.frustumCulled = false; this.line.visible = false;
    s.add(this.line, this.benchHolder);

    const pmats = [
      new THREE.MeshStandardMaterial({ color: 0xe6f6ff, side: THREE.DoubleSide, roughness: 0.2, metalness: 0.4, emissive: 0x9fd0e6, emissiveIntensity: 0.15 }),
      new THREE.MeshStandardMaterial({ color: 0xb98a55, side: THREE.DoubleSide, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0xa9b1b5, side: THREE.DoubleSide, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0xffd24c, side: THREE.DoubleSide, roughness: 0.2, metalness: 0.7, emissive: 0xffaa00, emissiveIntensity: 0.9 }),
    ];
    pmats.forEach((m, k) => {
      const count = k === 0 ? 80 : k === 3 ? 60 : 30;
      const geo = k === 0 ? new THREE.CircleGeometry(0.03, 6) : k === 3 ? new THREE.OctahedronGeometry(0.055, 0) : new THREE.BoxGeometry(0.07, 0.07, 0.07);
      for (let i = 0; i < count; i++) {
        const p = new THREE.Mesh(geo, m);
        p.visible = false; s.add(p);
        this.parts[k].push({ m: p, v: new THREE.Vector3(), life: 0 });
      }
    });

    // yağmur
    const rp = new Float32Array(800 * 6);
    for (let i = 0; i < 800; i++) { const x = (Math.random() - 0.5) * 44, y = Math.random() * 24, z = (Math.random() - 0.5) * 44; rp.set([x, y, z, x + 0.15, y - 0.9, z], i * 6); }
    this.rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rp, 3)), new THREE.LineBasicMaterial({ color: 0xcfe6f5, transparent: true, opacity: 0 }));
    this.rain.frustumCulled = false;
    s.add(this.rain);

    for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2; this.outline.push([Math.cos(a) * islandR(a), Math.sin(a) * islandR(a)]); }
    this.fuel = boatRange(g) * 3;
    this.camPos.copy(this.pos);
    this.bind();
    this.resize();
    this.raf = requestAnimationFrame(this.loop);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.cleanups.forEach((c) => c());
    if (this.boat) disposeObject(this.boat);
    this.renderer.dispose();
  }

  setGraphicsQuality(gfx: 0 | 2) {
    const g = getG();
    if (g.settings.gfx === gfx) return;
    g.settings.gfx = gfx;
    this.renderer.shadowMap.enabled = gfx > 0;
    this.sun.shadow.mapSize.setScalar(gfx === 0 ? 1024 : 2048);
    this.sun.shadow.needsUpdate = true;
    if (this.bloom) {
      this.bloom.enabled = gfx > 0;
      this.bloom.strength = gfx > 0 ? 0.32 : 0;
    }
    this.resize();
  }

  private resetForGame(g: ReturnType<typeof getG>) {
    this.gameState = g;
    this.phase = 'idle'; this.mg = null; this.bite = null; this.boatMode = false;
    this.bobber.visible = false; this.line.visible = false;
    this.clearTrophy();
    if (this.benchFish) { this.benchHolder.remove(this.benchFish); disposeFish(this.benchFish); this.benchFish = null; }
    this.benchKey = ''; this.bench = -1; this.cur = null; this.work = 0; this.combo = 0;
    this.pos.set(SPOT.spawn.x, 0, SPOT.spawn.z); this.vel.set(0, 0);
    this.camPos.copy(this.pos); this.yaw = Math.PI; this.smoothYaw = Math.PI;
    this.boatPos.set(SPOT.boat.x, WATER_Y + 0.42, SPOT.boat.z); this.boatSpeed = 0;
    this.fuel = boatRange(g) * 3;
    this.keys.clear(); this.held = false; this.tap = false; this.dir = 0;
    this.stormOn = false; this.storm = 0; this.stormT = 200; this.slice.active = false;
    this.unlock(); this.locked = false;
    setUi({ mode: 'walk', panel: null, pick: null, prompt: '', prompt2: '', combo: 0, fuel: 1, storm: false, locked: false });
  }

  // ====================================================================== girdi
  private bind() {
    const on = (target: Window | Document | HTMLElement, type: string, fn: (e: any) => void, opts?: AddEventListenerOptions) => {
      target.addEventListener(type, fn as EventListener, opts);
      this.cleanups.push(() => target.removeEventListener(type, fn as EventListener, opts));
    };
    on(window, 'resize', () => this.resize());
    on(window, 'blur', () => { this.keys.clear(); this.held = false; this.dragging = false; });
    on(document, 'visibilitychange', () => {
      if (document.hidden) this.hiddenAt = Date.now();
      else if (this.hiddenAt) { setOffline(simulateAway((Date.now() - this.hiddenAt) / 1000)); this.hiddenAt = 0; this.last = performance.now(); }
    });
    on(window, 'keydown', (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      audio.start();
      if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) this.togglePanel('yonetim'); return; }
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'Escape') this.escape();
      else if (getUi().panel) return;
      else if (e.code === 'KeyV') this.toggleView();
      else if (e.code === 'KeyE') { if (getUi().mode === 'cleaning') this.leaveCleaning(); else this.action(); }
      else if (e.code === 'KeyF') this.zoneF?.run();
      else if (e.code === 'Space') { e.preventDefault(); this.held = true; this.action(); }
      else if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.dir = -1;
      else if (e.code === 'KeyD' || e.code === 'ArrowRight') this.dir = 1;
    });
    on(window, 'keyup', (e: KeyboardEvent) => { this.keys.delete(e.code); if (e.code === 'Space') this.held = false; });
    on(this.canvas, 'pointerdown', (e: PointerEvent) => {
      audio.start();
      if (e.button !== 0 || getUi().panel) return;
      this.dragging = true; this.held = true;
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left; this.mouse.y = e.clientY - r.top;
      const ui = getUi();
      if (ui.mode === 'cleaning') { this.cleanDown(); return; }
      if (this.phase === 'reeling' && this.mg?.activeName === 'Hamle') { this.dir = this.mouse.x < r.width / 2 ? -1 : 1; return; }
      const busy = this.phase !== 'idle';
      if (this.locked || busy || this.zoneE?.click) this.action();
      else this.lock();
    });
    on(window, 'pointerup', () => { this.dragging = false; this.held = false; this.slice.active = false; });
    on(this.canvas, 'pointermove', (e: PointerEvent) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left; this.mouse.y = e.clientY - r.top;
      if (this.slice.active) this.sliceMove();
    });
    on(document, 'mousemove', (e: MouseEvent) => {
      if (!(this.locked || this.dragging) || getUi().panel || getUi().mode === 'cleaning' || this.phase === 'reeling') return;
      this.yaw -= e.movementX * 0.0032;
      const fp = getUi().view === 'fp';
      this.pitch = clamp(this.pitch - e.movementY * 0.0028, fp ? -1.4 : -1.25, fp ? 1.4 : 0.35);
    });
    on(this.canvas, 'wheel', (e: WheelEvent) => { this.targetDist = clamp(this.targetDist + Math.sign(e.deltaY) * 0.8, 3.5, 16); }, { passive: true });
    on(document, 'pointerlockchange', () => { this.locked = document.pointerLockElement === this.canvas; setUi({ locked: this.locked }); });
  }
  private lock() {
    try { const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* yoksay */ }
  }
  private unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  // ====================================================================== arayüz köprüsü
  openPanel(panel: 'yonetim' | 'pazar' | 'aktarim', opts: { tab?: Tab; xfer?: StockName } = {}) {
    this.unlock();
    this.keys.clear();
    audio.play('click');
    setUi({ panel, ...(opts.tab ? { tab: opts.tab } : {}), ...(opts.xfer ? { xfer: opts.xfer } : {}) });
  }
  togglePanel(panel: 'yonetim' | 'pazar' | 'aktarim') { if (getUi().panel === panel) setUi({ panel: null }); else this.openPanel(panel); }
  toggleView() {
    const view = getUi().view === 'tp' ? 'fp' : 'tp';
    this.pitch = view === 'fp' ? 0 : -0.28;
    setUi({ view });
  }
  private escape() {
    if (getUi().panel) setUi({ panel: null });
    else if (getUi().mode === 'cleaning') this.leaveCleaning();
    else if (this.phase === 'reeling') { this.endFishing(); toast('Av iptal edildi.'); audio.play('click'); }
    else if (this.phase === 'aim' || this.phase === 'waiting' || this.phase === 'caught') this.endFishing();
  }

  private action() {
    const ui = getUi();
    if (ui.panel || ui.mode === 'cleaning') return;
    this.tap = true;
    switch (this.phase) {
      case 'idle': this.zoneE?.run(); break;
      case 'aim': this.cast(); break;
      case 'waiting': this.escapeFish('Erken çektin, balık ürktü.', 'miss', 'Ürktü!'); break;
      case 'bite': this.hook(); break;
      case 'caught': if (this.canFishHere()) this.startAim(); else this.endFishing(); break;
    }
  }

  // ====================================================================== bölgeler
  private scanZones() {
    const g = getG(), ui = getUi(), p = this.pos;
    let e: Zone | null = null, f: Zone | null = null;
    const near = (x: number, z: number, r: number) => Math.hypot(p.x - x, p.z - z) < r;
    if (ui.mode === 'boat') {
      const d = Math.hypot(this.boatPos.x, this.boatPos.z);
      const r = d >= BOAT.band5 && g.boat.hull >= 3 ? 4 : d >= BOAT.band4 ? 3 : 0;
      this.region = r;
      if (Math.abs(this.boatSpeed) < 1.5) e = { text: `[E] Olta at · ${REGIONS[r].name} (sv ${REGIONS[r].min}–${REGIONS[r].max})`, run: () => this.startAim() };
      if (Math.hypot(this.boatPos.x - SPOT.boat.x, this.boatPos.z - SPOT.boat.z) < 9) f = { text: '[F] İskeleye yanaş', run: () => this.leaveBoat() };
      else if (d >= BOAT.band5 && g.boat.hull < 3) f = { text: 'Derin Çukur için 3. kademe gövde gerek', run: () => {} };
    } else {
      const pa = pierAt(p.x, p.z);
      if (pa) {
        const r = pa.pier.region;
        if (pa.t > pa.pier.len * 0.5) {
          this.region = r;
          e = regionUnlocked(g, r)
            ? { text: `[E] Olta at · ${REGIONS[r].name} (sv ${REGIONS[r].min}–${REGIONS[r].max})`, run: () => this.startAim() }
            : { text: `🔒 ${REGIONS[r].name}: ${REGIONS[r].unlock}`, run: () => toast(`Bu bölge kilitli: ${REGIONS[r].unlock}`) };
        }
        if (r === 0 && g.boat.hull > 0 && near(SPOT.boat.x - 2.6, SPOT.boat.z, 4.5)) f = { text: `[F] Tekneye bin (${BOAT.hulls[g.boat.hull].name})`, run: () => this.enterBoat() };
      }
      if (!f) PIERS.forEach((pier, i) => {
        const cx = pier.x - pier.dz * 2.6 - pier.dx * 2.2, cz = pier.z + pier.dx * 2.6 - pier.dz * 2.2;
        if (near(cx, cz, 2.6)) f = { text: `[F] Kıyı kasası (${stockCount(g.shore[i])} balık)`, run: () => this.openPanel('aktarim', { xfer: ('shore' + i) as StockName }) };
      });
      for (let i = 0; i < g.benches; i++) {
        const b = BENCHES[i];
        if (near(b.x, b.z + 1.25, 1.5)) {
          e = { text: '[E] Balık soy', run: () => this.enterCleaning(i) };
          f = { text: `[F] Kuyruk ve çıkış (${stockCount(g.queue)} / ${stockCount(g.cleanOut)})`, run: () => this.openPanel('aktarim', { xfer: 'queue' }) };
        }
      }
      if (!e && g.benches === 0 && near(SPOT.balikhane.x, SPOT.balikhane.z, 6)) e = { text: '[E] Tezgâh yok: ilk tezgâhı al', run: () => this.openPanel('yonetim', { tab: 'bicak' }) };
      if (near(SLOTS.pazar.x - 2.2, SLOTS.pazar.z, 3.4)) { e = { text: '[E] Pazar: sat, malzeme al', run: () => this.openPanel('pazar') }; }
      if (near(SPOT.pano.x - 1, SPOT.pano.z, 2.4)) e = { text: g.build.lonca > 0 ? `[E] Sipariş panosu (${g.orders.length})` : '[E] Pano (Lonca kurulunca siparişler gelir)', run: () => this.openPanel('yonetim', { tab: 'pano' }) };
      const node = (list: Node3[], kind: 'wood' | 'stone') => {
        let best: Node3 | null = null, bd = kind === 'wood' ? 2.3 : 2.9;
        for (const n of list) { const d = Math.hypot(p.x - n.x, p.z - n.z); if (d < bd) { bd = d; best = n; } }
        if (best) { const n = best; e = { text: `[E] / tık: ${kind === 'wood' ? 'Odun kes' : 'Taş kır'} (${n.hits}/${gatherClicks(g, kind)})`, click: true, run: () => this.gather(n, kind) }; }
      };
      if (!e) node(this.scenery.trees, 'wood');
      if (!e) node(this.scenery.stones, 'stone');
      if (!e) {
        const tabs: Partial<Record<string, Tab>> = { oltaAtolyesi: 'olta', bicakci: 'bicak', lonca: 'koyluler', rayAtolyesi: 'hat', tersane: 'tekne', muze: 'defter', denizFeneri: 'olta' };
        const vl = villageLevel(g);
        for (const def of BUILDINGS) {
          if (def.id === 'kulube' || def.id === 'pazar' || def.id === 'balikhane') continue;
          const s = SLOTS[def.id as keyof typeof SLOTS];
          if (!near(s.x, s.z, s.r + 2.6) || (g.build[def.id] === 0 && vl < def.vlvl)) continue;
          const built = g.build[def.id] > 0;
          e = { text: built ? `[E] ${def.name}` : `[E] Arsa: ${def.name} kur`, run: () => this.openPanel('yonetim', { tab: built ? tabs[def.id] ?? 'koy' : 'koy' }) };
        }
        KULUBE_SLOTS.forEach((s, i) => { if (i <= g.build.kulube && near(s.x, s.z, 4.6)) e = { text: i < g.build.kulube ? '[E] Kulübe: köylüler' : '[E] Arsa: Kulübe kur', run: () => this.openPanel('yonetim', { tab: i < g.build.kulube ? 'koyluler' : 'koy' }) }; });
      }
    }
    this.zoneE = e; this.zoneF = f;
  }
  private canFishHere() {
    const ui = getUi();
    if (ui.mode === 'boat') return true;
    const pa = pierAt(this.pos.x, this.pos.z);
    return !!pa && pa.t > pa.pier.len * 0.5 && regionUnlocked(getG(), pa.pier.region);
  }

  // ====================================================================== balık tutma
  private boatMode = false;
  private startAim() {
    const g = getG();
    this.boatMode = getUi().mode === 'boat' || this.boatMode;
    if (this.boatMode ? holdCap(g) - holdUsed(g) < 1 : kovaFull(g)) {
      toast(this.boatMode ? 'Ambar dolu! İskeleye dön ve boşalt.' : 'Kova dolu! Sat, tezgâha götür ya da kovayı büyüt.');
      audio.play('error'); this.endFishing(); return;
    }
    if (this.boatMode && this.region === 4 && this.day < 0.3 && g.boat.lamp < 1) { toast('Derin Çukur gece zifiri karanlık: tekneye fener al.'); audio.play('error'); this.endFishing(); return; }
    this.clearTrophy();
    this.escapeMsg = '';
    setUi({ mode: 'fishing' });
    if (this.boatMode) this.fishDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    else {
      const pa = pierAt(this.pos.x, this.pos.z)!;
      this.fishDir.set(pa.pier.dx, 0, pa.pier.dz);
      this.region = pa.pier.region;
    }
    this.facing = Math.atan2(this.fishDir.x, this.fishDir.z);
    if (getUi().view === 'fp') { this.yaw = this.facing; this.pitch = -0.12; }
    this.phase = 'aim'; this.aimT = 0;
    this.bobber.visible = false; this.line.visible = false;
  }
  private aimValue() { const k = (this.aimT * 1.35) % 2; return k < 1 ? k : 2 - k; }
  private cast() {
    const g = getG();
    this.castBait = A.consumeBait();
    const rod = rodDef(g);
    const v = this.aimValue();
    const perfect = v >= FISHING.sweet[0] && v <= FISHING.sweet[1];
    const base = this.boatMode ? this.boatPos : this.pos;
    this.castFrom.copy(base).add(new THREE.Vector3(0, 2.6, 0)).addScaledVector(this.fishDir, 0.8);
    this.castTo.copy(base).addScaledVector(this.fishDir, 5 + v * 6.5);
    this.castTo.x += (Math.random() - 0.5) * 1.5; this.castTo.y = waterH(this.castTo.x, this.castTo.z, this.t, this.storm);
    const windy = g.meta.trait === 'ruzgarli' ? 0.7 : 1;
    this.timer = (FISHING.waitMin + Math.random() * (FISHING.waitMax - FISHING.waitMin)) * (perfect ? 0.5 : 1 + Math.abs(v - 0.77) * 0.6) * windy * rod.waitMult * this.castBait.waitMult;
    castFeedback(perfect);
    if (perfect) this.float('İsabetli atış!', '#7ed957');
    this.aimT = 0; this.phase = 'casting';
    this.bobber.visible = true; this.line.visible = true;
    this.bobTop.color.setHex(0xe94f37); this.bobTop.emissiveIntensity = 0;
    this.swing = 1;
    audio.play('cast');
  }
  private rollBite(): Bite {
    const g = getG();
    if (Math.random() < FISHING.weirdChance) return { level: 1, z: 0, off: 0, boss: false, weird: true, baitTargeted: false, def: fishByLevel(1) };
    const rolled = rollLevel(g, this.region, Math.random, this.castBait.luckBonus);
    const targets = FISH.filter((f) => this.castBait.targets.includes(f.id) && regionOfLevel(f.level) === this.region);
    const baitTargeted = targets.length > 0 && Math.random() < this.castBait.targetChance;
    const level = baitTargeted ? targets[Math.floor(Math.random() * targets.length)].level : rolled.level;
    const off = baitTargeted ? level - Math.min(REGIONS[this.region].max, Math.max(REGIONS[this.region].min, g.rod.lvl)) : rolled.off;
    const def = fishByLevel(level);
    const boss = def.boss && !g.boss[regionOfLevel(level)];
    const nightBoost = 1 + (1 - this.day) * 0.15;
    return { level, z: rollSize(g, false, Math.random, (1 + this.storm) * nightBoost * this.castBait.sizeBoost, this.castBait.luckBonus), off: Math.max(off, level - g.rod.lvl), boss, weird: false, baitTargeted, def };
  }
  private hook() {
    const g = getG(), b = this.bite!;
    this.burst(0, this.bobber.position, 14, 3, 4);
    audio.play('splash');
    if (b.weird) { A.weird(); this.phase = 'escaped'; this.timer = 0.4; return; }
    this.thumb = new Image();
    this.thumb.src = fishThumb(b.level, b.z);
    if (b.off < 0 && !b.boss && b.z < 2) { this.mg = null; this.land(false); return; }
    const lamp = 1 - (g.boat.lamp / 5) * 0.7;
    this.mg = makeMinigame(b.def.behavior, { diff: Math.max(0, b.off), z: b.z, reel: g.rod.reel + rodDef(g).reelBonus, line: g.rod.line, easy: g.meta.trait === 'sakin' ? 1.15 : 1, storm: this.storm * lamp, boss: b.boss, pull: this.castBait.pullMult });
    this.tap = false;
    this.phase = 'reeling';
  }
  private escapeFish(msg: string, sound: 'miss' | 'fail', floatTxt: string) {
    this.phase = 'escaped';
    this.escapeMsg = msg;
    this.timer = this.mg?.done === 'lose' ? 1.35 : 0.95;
    this.burst(0, this.bobber.position, 12, 3.4, 2.8);
    this.float(floatTxt, '#ff7b6b', 1.1);
    toast(msg);
    audio.play(sound);
  }
  private land(clean: boolean) {
    const b = this.bite!;
    const ok = A.catchFish({ level: b.level, z: b.z, clean, off: b.off, toHold: this.boatMode });
    if (!ok) { toast(this.boatMode ? 'Ambar dolu, balık geri atıldı.' : 'Kova dolu, balık geri atıldı.'); this.phase = 'escaped'; this.timer = 0.6; return; }
    const rare = b.z >= 2, boss = b.boss;
    const val = rawValue(mk(b.level, b.z, 'r', clean ? 1 : 0));
    const caughtTitle = `${sizeLabel(b.level, b.z)} (sv ${b.level})${b.baitTargeted ? ` · ${this.castBait.name} çekti` : ''}`;
    toast(`${caughtTitle}${clean ? ' · temiz av +%20' : ''}`);
    catchFeedback({ title: caughtTitle, value: val, boss, rare, clean });
    audio.play(boss ? 'bosscatch' : rare ? 'goldcatch' : 'catch');
    this.trophy = makeFish(b.level, b.z);
    this.trophy.position.copy(this.bobber.position);
    this.scene.add(this.trophy);
    this.burst(0, this.bobber.position, boss ? 42 : rare ? 34 : 24, boss ? 6 : 4.5, boss ? 6.5 : 5.5);
    if (rare || boss) this.burst(3, this.bobber.position, boss ? 36 : 22, boss ? 5.5 : 4, boss ? 6.5 : 5);
    if (boss) this.float(`👑 PATRON! +${fmt(val)} 🪙`, '#ffd700', 1.45);
    else if (b.z === 3) this.float(`✨ ALTIN! +${fmt(val)} 🪙`, '#ffc93c', 1.3);
    else if (b.z === 2) this.float(`🐋 DEV! +${fmt(val)} 🪙`, '#d896ff', 1.25);
    else this.float(`+${fmt(val)} 🪙`, clean ? '#7ed957' : '#fff', 1.05);
    this.phase = 'caught'; this.timer = boss ? 3.2 : rare ? 2.6 : 2.2;
    this.bobber.visible = false; this.line.visible = false;
  }
  private endFishing() {
    this.phase = 'idle'; this.mg = null; this.escapeMsg = ''; this.castBait = BAITS[0];
    this.bobber.visible = false; this.line.visible = false;
    this.clearTrophy();
    if (getUi().mode === 'fishing') setUi({ mode: this.boatMode ? 'boat' : 'walk' });
    if (getUi().mode !== 'boat') this.boatMode = false;
  }
  private clearTrophy() { if (this.trophy) { this.scene.remove(this.trophy); disposeFish(this.trophy); this.trophy = null; } }

  private updateFishing(dt: number) {
    const b = this.bobber.position;
    const base = this.boatMode ? this.boatPos : this.pos;
    switch (this.phase) {
      case 'aim':
        this.aimT += dt;
        if (this.moveInput().lengthSq() > 0 && !this.boatMode) this.endFishing();
        break;
      case 'casting': {
        this.aimT += dt / 0.65;
        const k = Math.min(1, this.aimT);
        const wy = waterH(this.castTo.x, this.castTo.z, this.t, this.storm);
        b.x = lerp(this.castFrom.x, this.castTo.x, k);
        b.z = lerp(this.castFrom.z, this.castTo.z, k);
        b.y = lerp(this.castFrom.y, wy, k) + Math.sin(k * Math.PI) * 3;
        if (k >= 1) { this.phase = 'waiting'; audio.play('plop'); }
        break;
      }
      case 'waiting':
        b.copy(this.castTo); b.y = waterH(b.x, b.z, this.t, this.storm) + Math.sin(this.t * 2.4) * 0.03;
        this.timer -= dt;
        if (this.timer <= 0) {
          this.bite = this.rollBite();
          const big = this.bite.boss || this.bite.off >= 2 || this.bite.z >= 2;
          this.bobTop.color.setHex(big ? 0xff1a1a : 0xe94f37); this.bobTop.emissiveIntensity = big ? 2.5 : 0;
          this.burst(0, this.bobber.position, big ? 16 : 9, big ? 3.2 : 2.2, big ? 4 : 2.8);
          audio.play(big ? 'bigbite' : 'bite');
          this.phase = 'bite'; this.timer = FISHING.biteWindow * this.castBait.biteWindowMult;
        } else if (this.moveInput().lengthSq() > 0 && !this.boatMode) this.endFishing();
        break;
      case 'bite':
        b.copy(this.castTo); b.y = waterH(b.x, b.z, this.t, this.storm) - 0.18 + Math.sin(this.t * 30) * 0.05;
        this.timer -= dt;
        if (this.timer <= 0) { A.escaped(); this.escapeFish('Geç kaldın, yemi alıp gitti.', 'miss', 'Kaçtı!'); }
        break;
      case 'reeling': {
        const mg = this.mg!;
        mg.update(dt, { held: this.held, tap: this.tap, dir: this.dir }, (n) => audio.play(n));
        if (this.held) { this.reelTick -= dt; if (this.reelTick <= 0) { this.reelTick = 0.07; audio.play('reel'); } }
        b.copy(this.castTo);
        const k = clamp(mg.progress, 0, 1) * 0.8;
        b.x = lerp(this.castTo.x, base.x + this.fishDir.x * 2.5, k) + Math.sin(this.t * 5) * 0.7;
        b.z = lerp(this.castTo.z, base.z + this.fishDir.z * 2.5, k);
        b.y = waterH(b.x, b.z, this.t, this.storm) - 0.22;
        if (mg.done === 'win') this.land(mg.clean);
        else if (mg.done === 'lose') { A.escaped(); this.escapeFish(mg.loseText, 'fail', mg.loseText.includes('koptu') ? 'Misina koptu!' : 'Kaçtı!'); }
        break;
      }
      case 'caught': {
        const tr = this.trophy, fp = getUi().view === 'fp';
        if (tr && this.bite) {
          const fwd = this.fishForward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
          const target = this.fishTarget.copy(base).addScaledVector(fwd, fp ? 1.6 : 0).add(this.cameraOffset.set(0, fp ? 1.6 : 3.3, fp ? 0 : 0.2));
          tr.position.lerp(target, Math.min(1, dt * 5));
          tr.rotation.y += dt * 2.2;
          tr.scale.setScalar((fp ? 1.1 : 2.4) * sizeScale(this.bite.z) + Math.sin(this.t * 6) * 0.03);
          if ((this.bite.boss || this.bite.z >= 2) && Math.random() < dt * 14) this.burst(3, tr.position, 2, 1.8, 2.2);
        }
        this.timer -= dt;
        if (this.timer <= 0 || (this.moveInput().lengthSq() > 0 && !this.boatMode)) this.endFishing();
        break;
      }
      case 'escaped':
        this.timer -= dt;
        if (this.timer <= 0) this.endFishing();
        break;
    }
    if (this.line.visible) {
      const tip = (getUi().view === 'fp' ? this.fpRod.tip : this.rod.tip).getWorldPosition(this.lineTip);
      const attr = this.line.geometry.attributes.position as THREE.BufferAttribute;
      const sag = this.phase === 'reeling' || this.phase === 'bite' ? 0.05 : 0.9;
      for (let i = 0; i < 12; i++) {
        const k = i / 11;
        attr.setXYZ(i, lerp(tip.x, b.x, k), lerp(tip.y, b.y, k) - Math.sin(k * Math.PI) * sag, lerp(tip.z, b.z, k));
      }
      attr.needsUpdate = true;
    }
    const rip = this.bobber.visible && this.phase !== 'casting';
    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      r.visible = rip;
      if (!rip) continue;
      const k = (this.t * (this.phase === 'waiting' ? 0.45 : 1.3) + i * 0.5) % 1;
      r.position.set(b.x, waterH(b.x, b.z, this.t, this.storm) + 0.04, b.z);
      r.scale.setScalar(0.4 + k * 2.6);
      (r.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.6;
    }
  }

  // ====================================================================== soyma
  private enterCleaning(i: number) {
    this.unlock();
    this.bench = i; this.benchKey = ''; this.work = 0;
    this.benchHolder.position.set(BENCHES[i].x, 1.06, BENCHES[i].z);
    setUi({ mode: 'cleaning', pick: null });
    audio.play('click');
  }
  private leaveCleaning() {
    setUi({ mode: 'walk', prompt2: '' });
    if (this.benchFish) { this.benchHolder.remove(this.benchFish); disposeFish(this.benchFish); this.benchFish = null; }
    this.benchKey = ''; this.bench = -1; this.cur = null;
  }
  /** Tezgâhtaki balık: seçilen, yoksa kovadaki en değerli çiğ balık, o da yoksa kuyruktaki. */
  private benchTarget(): World['cur'] {
    const g = getG(), pick = getUi().pick;
    const raw = (k: string) => pk(k).k === 'r';
    const queueOk = stockRoom(g, 'cleanOut') > 0;
    if (pick && raw(pick.key) && (pick.src === 'kova' ? g.kova[pick.key] : queueOk && g.queue[pick.key])) return pick;
    const best = (s: Record<string, number>) => Object.keys(s).filter(raw).sort((a, b) => rawValue(b) - rawValue(a))[0];
    const k = best(g.kova);
    if (k) return { src: 'kova', key: k };
    const q = queueOk ? best(g.queue) : undefined;
    return q ? { src: 'queue', key: q } : null;
  }
  private cleanNeed() { const p = pk(this.cur!.key); return clicksFor(p.level, p.z, getG().knife.lvl); }
  private isSlice() { return !!this.cur && SLICE_SHAPES.has(fishByLevel(pk(this.cur.key).level).shape); }
  private sliceLine() {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    const x = W / 2 + ((this.slice.idx % 3) - 1) * Math.min(110, W * 0.1) - 20, tilt = (this.slice.idx % 2 ? 1 : -1) * 22;
    this.sliceCoords.ax = x - tilt; this.sliceCoords.ay = H / 2 - 120;
    this.sliceCoords.bx = x + tilt; this.sliceCoords.by = H / 2 + 90;
    return this.sliceCoords;
  }
  private cleanDown() {
    if (!this.cur || !this.benchFish) return;
    if (this.isSlice()) {
      const l = this.sliceLine();
      if (Math.hypot(this.mouse.x - l.ax, this.mouse.y - l.ay) < 55) { this.slice.active = true; this.slice.dev = 0; }
      return;
    }
    this.strike(1, true);
  }
  private sliceMove() {
    const l = this.sliceLine(), m = this.mouse;
    const dx = l.bx - l.ax, dy = l.by - l.ay, len = Math.hypot(dx, dy);
    this.slice.dev = Math.max(this.slice.dev, Math.abs((m.x - l.ax) * dy - (m.y - l.ay) * dx) / len);
    if (Math.hypot(m.x - l.bx, m.y - l.by) < 50) {
      this.slice.active = false;
      if (this.slice.dev < 70) { this.slice.idx++; audio.play('slice'); this.strike(3, true, 2.0); }
      else { this.float('Eğri kesim!', '#ffb3a7'); audio.play('miss'); }
    }
  }
  /** Tezgâhtaki balığa bir darbe. manual: kombo sayılır. */
  private strike(mult: number, manual: boolean, window = 0.75) {
    const g = getG(), cur = this.cur!;
    const p = pk(cur.key), need = this.cleanNeed();
    const hard = p.level - g.knife.lvl >= 3;
    if (manual) {
      const gap = this.t - this.lastClick;
      if (gap < window && !hard) this.combo = Math.min(20, this.combo + 1);
      else if (gap >= window) { if (this.combo > 0 && this.work > 0) this.tidyBroken = true; this.combo = 0; }
      A.combo(this.combo);
    }
    this.lastClick = this.t;
    const at = this.benchHolder.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.15, (Math.random() - 0.5) * 0.2));
    let power = clickPower(g) * mult * (1 + (manual ? this.combo : Math.min(this.combo, 5)) / 10);
    if (manual && Math.random() < critChance(g)) { power = need; this.float('KRİTİK!', '#ffc93c', 1.2); audio.play('crit'); this.burst(3, at, 10, 3, 3.2); }
    else if (mult === 1) audio.play('scrape', 1 + this.combo * 0.04);
    this.work += power;
    this.shake = 1;
    if (this.benchFish) setScrape(this.benchFish, Math.min(1, this.work / need));
    this.burst(0, at, 7, 2.6, 2.4);
    if (manual) this.float(`+${power >= 10 ? Math.round(power) : power.toFixed(1)}`, '#fff');
    if (this.work >= need - 0.001) {
      const tidy = !this.tidyBroken && !hard;
      const rare = p.z >= 2, boss = fishByLevel(p.level).boss;
      if (!A.cleanDone(cur.src, cur.key, tidy, hard)) {
        if (cur.src === 'queue' && stockRoom(g, 'cleanOut') < 1) toast('Soyulmuş çıkış dolu! Önce pazara taşı.');
        this.work = 0; this.tidyBroken = false; this.benchKey = 'yenile';
        return;
      }
      audio.play(boss || rare ? 'goldcatch' : tidy ? 'tidydone' : 'done');
      cleanFeedback({ boss, rare, tidy });
      const doneAt = this.benchHolder.position.clone().add(new THREE.Vector3(0, 0.25, 0));
      this.burst(tidy || rare || boss ? 3 : 0, doneAt, boss ? 30 : rare ? 22 : tidy ? 16 : 12, 3.6, 3.8);
      this.float(
        boss ? '👑 Patron soyuldu!' : rare ? (tidy ? '✨ Temiz soyma ×3' : '✨ Soyuldu ×2,5') : (tidy ? 'Temiz soyma ×3' : 'Soyuldu ×2,5'),
        boss || rare ? '#ffc93c' : tidy ? '#7ed957' : '#fff',
        boss ? 1.3 : rare || tidy ? 1.15 : 1,
      );
      this.work = 0; this.tidyBroken = false; this.benchKey = 'yenile';
    }
  }
  private updateCleaning(dt: number) {
    const g = getG();
    const tg = this.benchTarget();
    const key = tg ? tg.src + tg.key : '';
    if (key !== this.benchKey) {
      if (this.benchFish) { this.benchHolder.remove(this.benchFish); disposeFish(this.benchFish); this.benchFish = null; }
      this.benchKey = key; this.work = 0; this.tidyBroken = false; this.cur = tg; this.slice.active = false;
      if (tg) {
        const p = pk(tg.key);
        const f = makeFish(p.level, p.z);
        f.rotation.x = -Math.PI / 2;
        f.scale.setScalar(1.25 * sizeScale(p.z));
        f.position.y = 0.12;
        this.benchHolder.add(f);
        this.benchFish = f;
      }
    }
    if (this.combo > 0 && this.t - this.lastClick > 0.95) { this.combo = 0; if (this.work > 0) this.tidyBroken = true; }
    if (this.held && tg && !this.isSlice() && autoRate(g) > 0) {
      this.autoAcc += autoRate(g) * dt;
      while (this.autoAcc >= 1 && this.cur) { this.autoAcc -= 1; this.strike(1, false); }
    }
    this.shake = Math.max(0, this.shake - dt * 8);
    if (this.benchFish) this.benchFish.position.x = (Math.random() - 0.5) * 0.06 * this.shake;
    setUi({ combo: this.combo });
    if (tg) {
      const need = this.cleanNeed();
      setUi({ prompt: `${this.isSlice() ? 'Kesik çizgiyi baştan sona sürükle' : autoRate(g) > 0 ? 'Tıkla ya da basılı tut' : 'Tempolu tıkla: kombo birikir'} · ${Math.min(need, Math.floor(this.work))}/${need}${need > 40 ? ' · bıçak küçük!' : ''} · [E] çık` });
    } else {
      const hasQueuedRaw = Object.keys(g.queue).some((k) => pk(k).k === 'r');
      setUi({ prompt: hasQueuedRaw && stockRoom(g, 'cleanOut') < 1 ? 'Soyulmuş çıkış dolu (pazara taşı) · [E] çık' : 'Soyulacak balık yok · [E] çık' });
    }
  }

  // ====================================================================== toplama
  private gather(n: Node3, kind: 'wood' | 'stone') {
    const g = getG();
    n.hits++; n.shake = 1; this.swing = 1;
    this.facing = Math.atan2(n.x - this.pos.x, n.z - this.pos.z);
    audio.play(kind === 'wood' ? 'chop' : 'mine');
    this.burst(kind === 'wood' ? 1 : 2, new THREE.Vector3(lerp(this.pos.x, n.x, 0.7), 1.2, lerp(this.pos.z, n.z, 0.7)), 6, 3, 3);
    if (n.hits >= gatherClicks(g, kind)) {
      n.hits = 0;
      A.gather(kind, 1);
      this.float(kind === 'wood' ? '+1 odun 🪵' : '+1 taş 🪨', '#ffe9a8');
      audio.play('pop');
    }
  }

  // ====================================================================== tekne
  private enterBoat() {
    this.endFishing();
    this.boatMode = true;
    setUi({ mode: 'boat' });
    this.boatPos.set(SPOT.boat.x, WATER_Y + 0.42, SPOT.boat.z); this.boatYaw = 0; this.boatSpeed = 0;
    this.vel.set(0, 0);
    this.yaw = 0; this.targetDist = 11;
    this.fuel = boatRange(getG()) * 3;
    audio.play('horn');
    toast('WASD ile sür. Kıyıdan uzaklaştıkça balık seviyesi artar; durup [E] ile olta at.');
  }
  private leaveBoat() {
    this.endFishing();
    this.boatMode = false;
    setUi({ mode: 'walk', storm: false });
    this.stormOn = false;
    this.pos.set(PIERS[0].x + 0.6, PIER_Y, SPOT.boat.z);
    this.vel.set(0, 0);
    this.targetDist = 6.5;
    audio.play('horn');
    if (stockCount(getG().hold) > 0) this.openPanel('aktarim', { xfer: 'hold' });
  }
  private updateBoat(dt: number) {
    const g = getG(), ui = getUi();
    if (g.boat.hull !== this.boatHull) {
      if (this.boat) {
        this.scene.remove(this.boat);
        disposeObject(this.boat);
      }
      this.boatHull = g.boat.hull;
      this.boat = g.boat.hull > 0 ? makeBoat(g.boat.hull) : null;
      if (this.boat) { this.boat.scale.setScalar(1.25); this.scene.add(this.boat); }
    }
    if (!this.boat) return;
    const active = ui.mode === 'boat' || this.boatMode;
    if (active && ui.mode === 'boat' && !ui.panel) {
      const inp = this.moveInput();
      const max = boatSpeed(g) * (this.fuel > 0 ? 1 : 0.3);
      this.boatSpeed += (inp.y * max - this.boatSpeed) * (1 - Math.exp(-0.9 * dt));
      this.boatYaw -= inp.x * dt * 0.9 * clamp(Math.abs(this.boatSpeed) / 3, 0.25, 1);
      const nx = this.boatPos.x + Math.sin(this.boatYaw) * this.boatSpeed * dt, nz = this.boatPos.z + Math.cos(this.boatYaw) * this.boatSpeed * dt;
      if (groundH(nx, nz) > -1.5 || pierAt(nx, nz, 1.6) || Math.hypot(nx - LAKE.x, nz - LAKE.z) < LAKE.r + 3) this.boatSpeed *= -0.3;
      else {
        if (this.fuel > 0) {
          this.fuel = Math.max(0, this.fuel - Math.abs(this.boatSpeed) * dt);
          if (this.fuel === 0) toast('Yakıt bitti: kürekle yavaşça dönüyorsun.');
        }
        this.boatPos.x = nx; this.boatPos.z = nz;
      }
      // fırtına: uzak bantlarda ara sıra
      if (this.region >= 3) {
        this.stormT -= dt;
        if (this.stormT <= 0) {
          this.stormOn = !this.stormOn;
          this.stormT = this.stormOn ? 50 : 140 + Math.random() * 160;
          if (this.stormOn) { toast('⛈️ Fırtına! Çekme zorlaşır ama iri balık sıklaşır.'); audio.play('thunder'); }
          setUi({ storm: this.stormOn });
        }
      } else if (this.stormOn) { this.stormOn = false; setUi({ storm: false }); }
      setUi({ fuel: clamp(this.fuel / (boatRange(g) * 3), 0, 1), region: this.region });
    } else if (!active) {
      this.boatPos.set(SPOT.boat.x, WATER_Y + 0.42, SPOT.boat.z); this.boatYaw = 0; this.boatSpeed = 0;
    } else this.boatSpeed *= Math.pow(0.2, dt);
    const wy = waterH(this.boatPos.x, this.boatPos.z, this.t, this.storm);
    this.boatPos.y = wy + 0.42;
    const sx = Math.sin(this.boatYaw), cz = Math.cos(this.boatYaw);
    const hBow = waterH(this.boatPos.x + sx * 1.6, this.boatPos.z + cz * 1.6, this.t, this.storm);
    const hStern = waterH(this.boatPos.x - sx * 1.6, this.boatPos.z - cz * 1.6, this.t, this.storm);
    const hRight = waterH(this.boatPos.x + cz * 1.0, this.boatPos.z - sx * 1.0, this.t, this.storm);
    const hLeft = waterH(this.boatPos.x - cz * 1.0, this.boatPos.z + sx * 1.0, this.t, this.storm);
    this.boat.rotation.order = 'YXZ';
    this.boat.position.set(this.boatPos.x, wy + 0.72, this.boatPos.z);
    this.boat.rotation.set(-Math.atan2(hBow - hStern, 3.2) * 0.85, this.boatYaw, Math.atan2(hRight - hLeft, 2.0) * 0.85);
    if (active) this.pos.set(this.boatPos.x - sx * 0.6, wy + 0.5, this.boatPos.z - cz * 0.6);
  }

  // ====================================================================== oyuncu ve kamera
  private moveInput(): THREE.Vector2 {
    const k = this.keys;
    return this.input.set(
      (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0),
      (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0),
    );
  }
  private walkable(x: number, z: number) { return !!pierAt(x, z) || isLand(x, z); }
  private updatePlayer(dt: number) {
    const g = getG(), ui = getUi();
    const inp = this.moveInput();
    const startVx = this.vel.x, startVz = this.vel.y;
    const canMove = ui.mode === 'walk' && !ui.panel && this.phase === 'idle';
    const maxSp = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? RUN : WALK;
    let targetVx = 0, targetVz = 0;
    if (canMove && inp.lengthSq() > 0) {
      inp.normalize();
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      targetVx = (fx * inp.y - fz * inp.x) * maxSp;
      targetVz = (fz * inp.y + fx * inp.x) * maxSp;
    }
    const dx = targetVx - this.vel.x, dz = targetVz - this.vel.y;
    const delta = Math.hypot(dx, dz);
    let accelTime = 0;
    if (delta > 0) {
      const targetSpeed = Math.hypot(targetVx, targetVz), speed = this.vel.length();
      const dot = targetSpeed > 0 && speed > 0
        ? (targetVx * this.vel.x + targetVz * this.vel.y) / (targetSpeed * speed)
        : 1;
      const accel = targetSpeed === 0 ? 34 : dot < 0.2 ? 48 : 28;
      accelTime = Math.min(dt, delta / accel);
      const step = accel * accelTime / delta;
      this.vel.x += dx * step;
      this.vel.y += dz * step;
    }
    const stationaryMode = !canMove && (ui.mode === 'boat' || ui.mode === 'cleaning');
    if (stationaryMode) this.vel.set(0, 0);

    const speed = this.vel.length();
    const moving = speed > 0.2;
    if (!stationaryMode && (speed > 0 || accelTime > 0)) {
      const coastTime = dt - accelTime;
      const dx = (startVx + this.vel.x) * 0.5 * accelTime + this.vel.x * coastTime;
      const dz = (startVz + this.vel.y) * 0.5 * accelTime + this.vel.y * coastTime;
      let nx = this.pos.x + dx, nz = this.pos.z + dz;
      for (const o of this.scenery.obstacles) {
        const d = Math.hypot(nx - o.x, nz - o.z), min = o.r + 0.35;
        if (d < min && d > 0.0001) { nx = o.x + ((nx - o.x) / d) * min; nz = o.z + ((nz - o.z) / d) * min; }
      }
      for (const o of this.village.obstacles) {
        const d = Math.hypot(nx - o.x, nz - o.z), min = o.r + 0.35;
        if (d < min && d > 0.0001) { nx = o.x + ((nx - o.x) / d) * min; nz = o.z + ((nz - o.z) / d) * min; }
      }
      const prevX = this.pos.x, prevZ = this.pos.z;
      if (this.walkable(nx, nz)) { this.pos.x = nx; this.pos.z = nz; }
      else if (this.walkable(nx, this.pos.z)) { this.pos.x = nx; this.vel.y = 0; }
      else if (this.walkable(this.pos.x, nz)) { this.pos.z = nz; this.vel.x = 0; }
      else { this.vel.set(0, 0); }
      const moved = Math.hypot(this.pos.x - prevX, this.pos.z - prevZ);
      if (canMove && inp.lengthSq() > 0) this.facing = Math.atan2(targetVx, targetVz);
      if (moving && moved > 0.0001) {
        const before = Math.floor(this.walkT / Math.PI);
        this.walkT += moved * lerp(2.8, 2.2, this.sprintBlend);
        if (Math.floor(this.walkT / Math.PI) !== before) audio.play(pierAt(this.pos.x, this.pos.z) ? 'wood' : 'step');
      }
    }
    if (ui.mode !== 'boat' && !this.boatMode) this.pos.y = lerp(this.pos.y, pierAt(this.pos.x, this.pos.z, 0.2) ? PIER_Y : 0, 1 - Math.exp(-12 * dt));

    const p = this.player, fp = this.viewBlend >= 0.75;
    if (g.meta.hat !== this.hatId) { this.hatId = g.meta.hat; const h = hatDef(g.meta.hat); p.hat.color.setHex(h.color); p.band.color.setHex(h.band); }
    p.group.visible = this.viewBlend < 0.5 && ui.mode !== 'cleaning';
    p.group.position.copy(this.pos);
    let d = (fp ? this.smoothYaw : ui.mode === 'boat' ? this.boatYaw : this.facing) - p.group.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    p.group.rotation.y += d * (1 - Math.exp(-16 * dt));
    const blend = 1 - Math.exp(-11 * dt);
    this.moveBlend = lerp(this.moveBlend, canMove ? clamp(speed / WALK, 0, 1.15) : 0, blend);
    const sprinting = maxSp === RUN && canMove;
    this.sprintBlend = lerp(this.sprintBlend, sprinting ? clamp(speed / RUN, 0, 1) : 0, 1 - Math.exp(-8 * dt));
    const moveAmp = this.moveBlend;
    const sw = Math.sin(this.walkT) * 0.75 * moveAmp;
    const kneeL = Math.max(0, -Math.sin(this.walkT)) * 0.72 * moveAmp;
    const kneeR = Math.max(0, Math.sin(this.walkT)) * 0.72 * moveAmp;
    p.legL.rotation.x = sw; p.legR.rotation.x = -sw;
    p.kneeL.rotation.x = kneeL; p.kneeR.rotation.x = kneeR;
    const breath = Math.sin(this.t * 1.6) * 0.015;
    p.torso.rotation.x = lerp(breath, lerp(0.06, 0.14, this.sprintBlend), moveAmp);
    p.torso.rotation.y = -Math.sin(this.walkT) * 0.09 * moveAmp;
    p.group.rotation.z = Math.cos(this.walkT) * 0.035 * moveAmp;
    p.head.rotation.x = lerp(Math.sin(this.t * 1.6) * 0.02, Math.sin(this.walkT * 2) * 0.03, moveAmp);
    p.group.position.y += Math.abs(Math.sin(this.walkT)) * 0.05 * moveAmp;
    this.swing = Math.max(0, this.swing - dt * 3.5);
    const fishing = ui.mode === 'fishing' && this.phase !== 'caught' && this.phase !== 'idle';
    this.fishingBlend = lerp(this.fishingBlend, fishing ? 1 : 0, blend);
    const aim = this.phase === 'aim' ? -0.6 - this.aimValue() * 1.6 : 0;
    const leftArm = lerp(-sw * 0.55, -0.9, this.fishingBlend);
    const rightArm = lerp(sw - Math.sin(this.swing * Math.PI) * 1.9, this.phase === 'aim' ? aim : -1.1 + (this.phase === 'reeling' ? Math.sin(this.t * 24) * 0.06 - 0.25 : 0) - this.swing * 0.9, this.fishingBlend);
    p.armL.rotation.x = leftArm;
    p.armR.rotation.x = rightArm;
    p.elbowL.rotation.x = lerp(0.24 + kneeR * 0.2, 0.48, this.fishingBlend);
    p.elbowR.rotation.x = lerp(0.24 + kneeL * 0.2, 0.56, this.fishingBlend);
    this.rod.setTier(g.rod.lvl); this.fpRod.setTier(g.rod.lvl);
    this.rod.rod.visible = fishing;
    this.fpRod.rod.visible = fishing && fp;
    this.fpRod.rod.rotation.x = -0.95 + (this.phase === 'reeling' ? 0.25 + Math.sin(this.t * 24) * 0.03 : this.phase === 'aim' ? -this.aimValue() * 0.5 : 0);

    // ipuçları
    if (ui.mode === 'walk' || ui.mode === 'boat') {
      this.zoneT -= dt;
      if (this.zoneT <= 0) { this.zoneT = 0.1; this.scanZones(); }
      const lock = this.zoneE as Zone | null, f2 = this.zoneF as Zone | null;
      const prompt = lock?.text ?? '', prompt2 = f2?.text ?? '';
      if (ui.prompt !== prompt || ui.prompt2 !== prompt2 || ui.region !== this.region) setUi({ prompt, prompt2, region: this.region });
    } else if (ui.mode === 'fishing') {
      const prompt =
        this.phase === 'aim' ? 'Güç barı yeşildeyken tıkla: isabetli atış ısırmayı hızlandırır' :
        this.phase === 'waiting' ? 'Bekle… şamandıra batınca tıkla' : this.phase === 'bite' ? 'ŞİMDİ! Tıkla!' :
        this.phase === 'reeling' ? `${this.mg?.hint ?? ''} · Esc: iptal` : this.phase === 'caught' ? '[E] Tekrar at' : '';
      if (ui.prompt !== prompt || ui.prompt2 !== '') setUi({ prompt2: '', prompt });
    }
  }
  /** Kamera ışınının engel silindirlerine çarptığı en yakın mesafe oranını döndürür (0–1). */
  private cameraClipDist(target: THREE.Vector3, eye: THREE.Vector3): number {
    const dx = eye.x - target.x, dz = eye.z - target.z;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1e-6) return 1;
    const totalLen = Math.hypot(dx, eye.y - target.y, dz);
    const minT = Math.min(1, 0.65 / Math.max(0.001, totalLen));
    let bestT = 1;
    for (const o of this.scenery.obstacles) {
      const r = o.r + 0.32;
      const maxH = o.r >= 2.2 ? 9.5 : 5.5;
      const ox = target.x - o.x, oz = target.z - o.z;
      const c = ox * ox + oz * oz - r * r;
      const b = ox * dx + oz * dz;
      if (c > 0 && b < 0) {
        const disc = b * b - lenSq * c;
        if (disc >= 0) {
          const tHit = (-b - Math.sqrt(disc)) / lenSq;
          if (tHit >= 0 && tHit < bestT) {
            const yHit = lerp(target.y, eye.y, tHit);
            if (yHit < maxH) bestT = Math.max(minT, tHit);
          }
        }
      } else if (c <= 0 && Math.hypot(eye.x - o.x, eye.z - o.z) < r && eye.y < maxH) {
        bestT = Math.min(bestT, minT);
      }
    }
    for (const o of this.village.obstacles) {
      const r = o.r + 0.32;
      const maxH = o.r >= 2.2 ? 9.5 : 5.5;
      const ox = target.x - o.x, oz = target.z - o.z;
      const c = ox * ox + oz * oz - r * r;
      const b = ox * dx + oz * dz;
      if (c > 0 && b < 0) {
        const disc = b * b - lenSq * c;
        if (disc >= 0) {
          const tHit = (-b - Math.sqrt(disc)) / lenSq;
          if (tHit >= 0 && tHit < bestT) {
            const yHit = lerp(target.y, eye.y, tHit);
            if (yHit < maxH) bestT = Math.max(minT, tHit);
          }
        }
      } else if (c <= 0 && Math.hypot(eye.x - o.x, eye.z - o.z) < r && eye.y < maxH) {
        bestT = Math.min(bestT, minT);
      }
    }
    return bestT;
  }
  private updateCamera(dt: number) {
    const ui = getUi();
    const angK = cameraEase(dt, 24);
    const dy = Math.atan2(Math.sin(this.yaw - this.smoothYaw), Math.cos(this.yaw - this.smoothYaw));
    this.smoothYaw += dy * angK;
    this.smoothPitch = smoothCameraValue(this.smoothPitch, this.pitch, dt, 24);
    this.dist = smoothCameraValue(this.dist, this.targetDist, dt, 12);

    const cp = Math.cos(this.smoothPitch);
    const fwd = this.cameraForward.set(Math.sin(this.smoothYaw) * cp, Math.sin(this.smoothPitch), Math.cos(this.smoothYaw) * cp);
    const fpCp = Math.cos(this.pitch);
    const fpFwd = this.fpForward.set(Math.sin(this.yaw) * fpCp, Math.sin(this.pitch), Math.cos(this.yaw) * fpCp);
    smoothCameraVector(this.camPos, this.pos, dt, 7.6);

    const boat = ui.mode === 'boat' || this.boatMode;
    const fpEye = this.fpEye.copy(this.player.group.position).add(this.cameraOffset.set(0, boat ? 2.1 : 1.7, 0));
    const fpLook = this.fpLook.copy(fpEye).add(fpFwd);

    const target = this.cameraTarget.copy(this.camPos).add(this.cameraOffset.set(0, boat ? 2.4 : 1.7, 0));
    const desiredEye = this.desiredEye.copy(target).addScaledVector(fwd, -this.dist);
    const clippedDist = this.dist * this.cameraClipDist(target, desiredEye);
    if (clippedDist < this.camDist) this.camDist = clippedDist;
    else this.camDist = smoothCameraValue(this.camDist, clippedDist, dt, 7);

    const tpEye = this.tpEye.copy(target).addScaledVector(fwd, -this.camDist);
    const tpFloor = pierAt(tpEye.x, tpEye.z, 0.2) ? PIER_Y : Math.max(groundH(tpEye.x, tpEye.z), WATER_Y);
    tpEye.y = Math.max(tpEye.y, tpFloor + 0.5);
    const tpLook = target;

    this.viewBlend = clamp(this.viewBlend + (ui.view === 'fp' ? dt : -dt) * 3.5, 0, 1);
    const vk = this.viewBlend * this.viewBlend * (3 - 2 * this.viewBlend);
    const eye = this.cameraEye.copy(tpEye).lerp(fpEye, vk);
    const look = this.cameraLook.copy(tpLook).lerp(fpLook, vk);
    if (vk > 0 && vk < 1) {
      const eyeFloor = pierAt(eye.x, eye.z, 0.2) ? PIER_Y : Math.max(groundH(eye.x, eye.z), WATER_Y);
      eye.y = Math.max(eye.y, eyeFloor + 0.5);
    }

    this.camBlend = clamp(this.camBlend + (ui.mode === 'cleaning' ? dt : -dt) * 2.5, 0, 1);
    if (this.camBlend > 0 && this.bench >= 0) {
      const b = BENCHES[this.bench], k = this.camBlend * this.camBlend * (3 - 2 * this.camBlend);
      eye.lerp(this.scratchA.set(b.x, 2.55, b.z + 1.5), k);
      look.lerp(this.scratchB.set(b.x, 1.06, b.z), k);
    }
    const near = this.viewBlend > 0 ? 0.05 : 0.1;
    if (this.camera.near !== near) {
      this.camera.near = near;
      this.camera.updateProjectionMatrix();
    }
    this.camera.position.copy(eye);
    this.camera.lookAt(look);
  }

  // ====================================================================== ortam
  private burst(kind: number, at: THREE.Vector3, n: number, spread: number, up: number) {
    let k = 0;
    for (const f of this.parts[kind]) {
      if (f.life > 0) continue;
      f.life = 0.5 + Math.random() * 0.5; f.m.visible = true; f.m.position.copy(at);
      f.v.set((Math.random() - 0.5) * spread, up * (0.5 + Math.random()), (Math.random() - 0.5) * spread);
      if (++k >= n) break;
    }
  }
  private float(text: string, color: string, scale = 1) {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    this.floats.push({ x: W / 2 + (Math.random() - 0.5) * 160, y: H * 0.42 + (Math.random() - 0.5) * 40, text, life: 1, color, scale });
    if (this.floats.length > 14) this.floats.shift();
  }
  private updateEnv(dt: number) {
    const g = getG(), sc = this.scenery;
    const f = g.day.t / DAY_LENGTH;
    const ang = f < 0.66 ? (f / 0.66) * Math.PI : Math.PI + ((f - 0.66) / 0.34) * Math.PI;
    const elev = Math.sin(ang);
    const D = sstep(elev, -0.14, 0.22);
    this.day = D;
    const twilight = 1 - sstep(Math.abs(elev), 0.0, 0.42);
    const isDawn = sstep(Math.cos(ang), -0.35, 0.35);
    const dawn = twilight * isDawn;
    const sunset = twilight * (1 - isDawn);
    this.weatherT -= dt;
    if (this.weatherT <= 0) {
      if (this.weather === 'clear') {
        this.weather = Math.random() < 0.55 ? 'rain' : 'fog';
        this.weatherT = 35 + Math.random() * 30;
      } else {
        this.weather = 'clear';
        this.weatherT = 75 + Math.random() * 65;
      }
    }
    const activeWeather: Weather = this.stormOn ? 'storm' : this.weather;
    if (getUi().weather !== activeWeather) setUi({ weather: activeWeather });
    const targetStorm = this.stormOn ? 1 : activeWeather === 'rain' ? 0.3 : 0;
    const targetFog = this.stormOn ? 1 : activeWeather === 'fog' ? 1 : activeWeather === 'rain' ? 0.55 : 0;
    const targetRain = this.stormOn ? 1 : activeWeather === 'rain' ? 0.75 : 0;
    this.storm = stepToward(this.storm, targetStorm, 0.35, dt);
    this.fogAmt = stepToward(this.fogAmt, targetFog, 0.28, dt);
    this.rainAmt = stepToward(this.rainAmt, targetRain, 0.35, dt);
    const st = this.storm, fg = this.fogAmt, rn = this.rainAmt;
    const overcast = Math.max(st, fg * 0.65);
    const sunDir = this.sunDirection.set(Math.cos(ang) * 0.75, elev, 0.45).normalize();
    const lightDir = this.lightDirection.copy(sunDir);
    if (elev <= 0) lightDir.multiplyScalar(-1);
    const zen = this.envZenith.copy(PAL.nightZen).lerp(PAL.dayZen, D)
      .lerp(PAL.dawnZen, dawn * 0.65)
      .lerp(PAL.sunsetZen, sunset * 0.7)
      .lerp(PAL.storm, overcast * 0.7);
    const hor = this.envHorizon.copy(PAL.nightHor).lerp(PAL.dayHor, D)
      .lerp(PAL.dawnHor, dawn * 0.85)
      .lerp(PAL.sunsetHor, sunset * 0.9)
      .lerp(PAL.storm, overcast * 0.75);
    const sunBase = this.envSun.copy(PAL.sun).lerp(PAL.sunDawn, dawn).lerp(PAL.sunSunset, sunset);
    const sunVis = sstep(elev, 0.0, 0.16);
    const moonVis = sstep(-elev, 0.02, 0.2);
    const skySunCol = this.envSkySun.copy(elev > 0 ? sunBase : PAL.moon)
      .multiplyScalar((elev > 0 ? sunVis : 0.65 * moonVis) * (1 - overcast * 0.6));
    sc.skyU.zenith.value.copy(zen); sc.skyU.horizon.value.copy(hor); sc.skyU.sunCol.value.copy(skySunCol); sc.skyU.sunDir.value.copy(lightDir);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(hor);
    fog.near = lerp(60, 82, D) - dawn * 6 - sunset * 8 - fg * 36;
    fog.far = lerp(220, 340, D) - dawn * 28 - sunset * 48 - fg * 110;
    const u = sc.waterU;
    u.uTime.value = this.t; u.uStorm.value = st; u.uDay.value = D; u.uRain.value = rn;
    u.skyCol.value.copy(hor).lerp(zen, 0.35); u.sunCol.value.copy(skySunCol); u.fogCol.value.copy(hor); u.sunDir.value.copy(lightDir);
    u.fogNear.value = lerp(80, 110, D) - dawn * 7 - sunset * 10 - fg * 45;
    u.fogFar.value = lerp(280, 430, D) - dawn * 35 - sunset * 55 - fg * 140;
    u.shallow.value.copy(PAL.shallowNight).lerp(PAL.shallow, D)
      .lerp(PAL.shallowDawn, dawn * 0.6)
      .lerp(PAL.shallowSunset, sunset * 0.75)
      .lerp(PAL.stormWater, st * 0.65);
    u.deep.value.copy(PAL.deepNight).lerp(PAL.deep, D)
      .lerp(PAL.deepDawn, dawn * 0.5)
      .lerp(PAL.deepSunset, sunset * 0.65)
      .lerp(PAL.stormWater, st * 0.55);
    sc.waterFloorMat.color.copy(u.deep.value).multiplyScalar(0.85);
    (sc.stars.material as THREE.PointsMaterial).opacity = (1 - D) * 0.9 * (1 - overcast);
    sc.stars.rotation.y += dt * 0.003;
    sc.sky.position.copy(this.camera.position); sc.stars.position.copy(this.camera.position);
    sc.cloudMat.emissiveIntensity = 0.06 + 0.19 * D;
    sc.cloudMat.color.copy(PAL.white).lerp(PAL.dawnHor, dawn * 0.45).lerp(PAL.sunsetHor, sunset * 0.55).lerp(PAL.storm, overcast * 0.8).multiplyScalar(0.4 + 0.6 * D);
    this.hemi.intensity = (0.38 + 0.27 * D) * (1 - st * 0.25);
    this.hemi.color.copy(zen).lerp(PAL.hemi, 0.35 + 0.2 * D);
    this.hemi.groundColor.copy(PAL.groundNight).lerp(PAL.groundDay, D).lerp(PAL.groundDawn, dawn * 0.7).lerp(PAL.groundSunset, sunset * 0.7);
    this.sun.color.copy(elev > 0 ? sunBase : PAL.moon);
    this.sun.intensity = (elev > 0 ? 2.45 * sstep(elev, 0, 0.28) : 1.05 * sstep(-elev, 0.02, 0.26)) * (1 - st * 0.45);
    const focus = getUi().mode === 'boat' || this.boatMode ? this.boatPos : this.pos;
    this.sun.target.position.copy(focus);
    this.sunOffset.copy(lightDir);
    if (this.sunOffset.y < 0.15) this.sunOffset.setY(0.15).normalize();
    this.sun.position.copy(focus).addScaledVector(this.sunOffset, 80);
    this.scene.environmentIntensity = (0.34 + 0.36 * D) * (1 - st * 0.25);
    this.renderer.toneMappingExposure = lerp(1.22, 1.0, D) + twilight * 0.04;
    const night = 1 - D;
    for (const m of glowMats) m.emissiveIntensity = 0.3 + night * 2.0;
    for (const l of sc.lights) l.intensity = night * 18;
    if (this.bloom?.enabled) this.bloom.strength = 0.18 + night * 0.16;

    for (const c of sc.clouds) { c.position.x += dt * (1.2 + st * 6) * ((c.userData.sp as number) ?? 1); if (c.position.x > 420) c.position.x = -420; }
    for (const b of sc.birds) {
      const a = this.t * b.sp + b.ph;
      b.g.visible = D > 0.3;
      b.g.position.set(Math.cos(a) * b.r, b.h + Math.sin(this.t * 0.5 + b.ph) * 1.5, Math.sin(a) * b.r + 10);
      b.g.rotation.y = -a + (b.sp > 0 ? Math.PI : 0);
      const flap = Math.sin(this.t * 6 + b.ph) * 0.55;
      b.wl.rotation.z = flap; b.wr.rotation.z = -flap;
    }
    for (const s of sc.shadowFish) {
      const a = this.t * s.sp + s.ph;
      s.m.position.set(s.cx + Math.cos(a) * s.r, WATER_Y - 0.25, s.cz + Math.sin(a) * s.r * 0.7);
      s.m.rotation.y = -a + (s.sp > 0 ? -Math.PI / 2 : Math.PI / 2);
    }
    for (const n of sc.trees) {
      if (n.shake <= 0) continue;
      n.shake = Math.max(0, n.shake - dt * 4);
      n.obj.rotation.z = Math.sin(n.shake * 22) * 0.05 * n.shake;
    }
    for (const n of sc.stones) {
      if (n.shake <= 0) continue;
      n.shake = Math.max(0, n.shake - dt * 4);
      n.obj.rotation.z = Math.sin(n.shake * 22) * 0.05 * n.shake;
    }
    for (const pool of this.parts) for (const p of pool) {
      if (p.life <= 0) continue;
      p.life -= dt; p.v.y -= 9 * dt;
      p.m.position.addScaledVector(p.v, dt);
      p.m.rotation.x += dt * 9; p.m.rotation.y += dt * 7;
      if (p.life <= 0) p.m.visible = false;
    }
    (this.rain.material as THREE.LineBasicMaterial).opacity = rn * 0.55;
    this.rain.visible = rn > 0.02;
    if (this.rain.visible) { this.rain.position.set(this.camera.position.x, this.camera.position.y - 10 - ((this.t * 22) % 8), this.camera.position.z); }
    // kıyı kasaları
    const cap = 20 + g.npc.fisher.bucket * 10;
    for (let i = 0; i < sc.crates.length; i++) {
      sc.crates[i].setFill(Math.min(1, (stockCount(g.shore[i]) + (i === 0 ? stockCount(g.shore[3]) + stockCount(g.shore[4]) : 0)) / cap));
    }

    // ses ortamı
    const r = Math.hypot(this.pos.x, this.pos.z);
    const shore = clamp(1 - Math.abs(islandR(Math.atan2(this.pos.z, this.pos.x)) - r) / 22, 0, 1);
    audio.setVolumes(g.settings.master, g.settings.sfx, g.settings.music);
    audio.update(dt, Math.max(shore, getUi().mode === 'boat' ? 1 : 0, Math.hypot(this.pos.x - LAKE.x, this.pos.z - LAKE.z) < 18 ? 0.5 : 0, Math.hypot(this.pos.x - COVE.x, this.pos.z - COVE.z) < 22 ? 0.8 : 0), night, st, rn);
  }

  // ====================================================================== 2D kaplama
  private drawOverlay(dt: number) {
    const c = this.octx, ui = getUi();
    const dpr = this.overlay.width / this.overlay.clientWidth || 1;
    const W = this.overlay.clientWidth, H = this.overlay.clientHeight;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    if (this.phase === 'aim') {
      const w = Math.min(360, W * 0.5), x = W / 2 - w / 2, y = H * 0.72;
      c.fillStyle = 'rgba(8,30,44,0.84)'; fillRoundRect(c, x - 12, y - 30, w + 24, 62, 14);
      c.fillStyle = '#9fc3d4'; c.font = '700 13px system-ui'; c.textAlign = 'center'; c.fillText('ATIŞ GÜCÜ', W / 2, y - 10);
      c.fillStyle = '#1d5a78'; fillRoundRect(c, x, y, w, 18, 9);
      c.fillStyle = '#7ed957'; fillRoundRect(c, x + w * FISHING.sweet[0], y, w * (FISHING.sweet[1] - FISHING.sweet[0]), 18, 4);
      c.fillStyle = '#fff'; fillRoundRect(c, x + w * this.aimValue() - 3, y - 4, 6, 26, 3);
    }
    if (this.phase === 'bite') {
      const p = this.projectedBobber.copy(this.bobber.position).project(this.camera);
      const x = (p.x * 0.5 + 0.5) * W, y = (-p.y * 0.5 + 0.5) * H - 46;
      const big = this.bite?.boss || (this.bite?.off ?? 0) >= 2 || (this.bite?.z ?? 0) >= 2;
      const pulse = 1 + Math.sin(this.t * 28) * 0.14;
      c.font = `bold ${Math.round((big ? 78 : 68) * pulse)}px system-ui`; c.textAlign = 'center';
      c.lineWidth = 8; c.strokeStyle = big ? '#5a0000' : '#7a4b00'; c.strokeText(big ? '‼' : '!', x, y);
      c.fillStyle = big ? '#ff3b30' : '#ffdd33'; c.fillText(big ? '‼' : '!', x, y);
    }
    if (this.phase === 'reeling' && this.mg) this.mg.draw(c, W, H, this.t, this.thumb);
    if (this.phase === 'escaped' && this.escapeMsg) {
      c.font = '700 14px system-ui';
      const bw = Math.max(280, Math.min(460, c.measureText(this.escapeMsg).width + 52));
      const bx = W / 2 - bw / 2, by = H * 0.24;
      c.fillStyle = 'rgba(42,12,16,0.92)'; fillRoundRect(c, bx, by, bw, 66, 14);
      c.strokeStyle = '#e94f37'; c.lineWidth = 2; c.beginPath(); c.roundRect(bx, by, bw, 66, 14); c.stroke();
      c.fillStyle = '#ff8a7a'; c.font = '800 13px system-ui'; c.textAlign = 'center';
      c.fillText('✖ BAŞARISIZ', W / 2, by + 23);
      c.fillStyle = '#fff'; c.font = '700 14px system-ui';
      c.fillText(this.escapeMsg, W / 2, by + 47);
    }
    if (ui.mode === 'cleaning' && this.cur && this.isSlice()) {
      const l = this.sliceLine();
      c.setLineDash([12, 9]); c.lineWidth = 5; c.strokeStyle = this.slice.active ? '#ffc93c' : 'rgba(255,255,255,0.9)';
      c.beginPath(); c.moveTo(l.ax, l.ay); c.lineTo(l.bx, l.by); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#7ed957'; c.beginPath(); c.arc(l.ax, l.ay, 15 + Math.sin(this.t * 6) * 3, 0, 7); c.fill();
      c.fillStyle = '#e94f37'; c.beginPath(); c.arc(l.bx, l.by, 12, 0, 7); c.fill();
      c.fillStyle = '#0b2433'; c.font = '800 13px system-ui'; c.textAlign = 'center'; c.fillText('✂', l.ax, l.ay + 5);
    }
    if (ui.mode === 'cleaning' && this.cur) {
      const need = this.cleanNeed(), p = clamp(this.work / need, 0, 1), w = 320, x = W / 2 - w / 2 - 150, y = H - 150;
      c.fillStyle = 'rgba(8,30,44,0.8)'; fillRoundRect(c, x, y, w, 22, 11);
      c.fillStyle = '#7ed957'; fillRoundRect(c, x + 3, y + 3, (w - 6) * p, 16, 8);
      if (this.combo > 0) {
        c.fillStyle = this.combo >= 20 ? '#ffc93c' : '#fff'; c.font = `800 ${18 + this.combo * 0.6}px system-ui`; c.textAlign = 'left';
        c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,0.5)';
        const txt = `KOMBO ${this.combo} · ×${(1 + this.combo / 10).toFixed(1)}`;
        c.strokeText(txt, x, y - 12); c.fillText(txt, x, y - 12);
      }
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt * 0.9; f.y -= dt * 46;
      if (f.life <= 0) { this.floats.splice(i, 1); continue; }
      c.globalAlpha = Math.min(1, f.life * 2);
      c.font = `800 ${Math.round(22 * (f.scale ?? 1))}px system-ui`; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,0.6)';
      c.strokeText(f.text, f.x, f.y); c.fillStyle = f.color; c.fillText(f.text, f.x, f.y);
      c.globalAlpha = 1;
    }
    if (this.viewBlend > 0.75 && ui.mode === 'walk' && !ui.panel) { c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(W / 2, H / 2, 2.5, 0, 7); c.fill(); }
    if (!ui.panel && ui.mode !== 'cleaning') this.drawMap(c, W, H);
  }
  private drawMap(c: CanvasRenderingContext2D, W: number, H: number) {
    const boat = getUi().mode === 'boat' || this.boatMode;
    const R = 62, cx = W - R - 16, cy = H - R - 44;
    const span = boat ? Math.max(120, Math.min(420, Math.hypot(this.boatPos.x, this.boatPos.z) * 1.25 + 60)) : 72;
    const k = R / span;
    const me = boat ? this.boatPos : this.pos;
    c.save();
    c.beginPath(); c.arc(cx, cy, R, 0, 7); c.clip();
    c.fillStyle = 'rgba(18,70,102,0.85)'; c.fillRect(cx - R, cy - R, R * 2, R * 2);
    if (boat) {
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1; c.setLineDash(MAP_DASH); c.beginPath(); c.arc(cx, cy, BOAT.band4 * k, 0, 7); c.stroke();
      c.strokeStyle = 'rgba(255,201,60,0.5)'; c.beginPath(); c.arc(cx, cy, BOAT.band5 * k, 0, 7); c.stroke();
      c.setLineDash([]);
    }
    c.fillStyle = '#7fc06b'; c.beginPath();
    for (let i = 0; i < this.outline.length; i++) {
      const point = this.outline[i];
      if (i) c.lineTo(cx - point[0] * k, cy - point[1] * k);
      else c.moveTo(cx - point[0] * k, cy - point[1] * k);
    }
    c.fill();
    c.fillStyle = '#2f9ec9';
    c.beginPath(); c.arc(cx - LAKE.x * k, cy - LAKE.z * k, LAKE.r * k, 0, 7); c.fill();
    c.beginPath(); c.arc(cx - COVE.x * k, cy - COVE.z * k, COVE.r * k, 0, 7); c.fill();
    c.strokeStyle = '#a9743f'; c.lineWidth = Math.max(1.5, 3 * k);
    for (const p of PIERS) { c.beginPath(); c.moveTo(cx - p.x * k, cy - p.z * k); c.lineTo(cx - (p.x + p.dx * p.len) * k, cy - (p.z + p.dz * p.len) * k); c.stroke(); }
    if (!boat) {
      const dot = (x: number, z: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(cx - x * k, cy - z * k, 3.2, 0, 7); c.fill(); };
      dot(SLOTS.pazar.x, SLOTS.pazar.z, '#ffc93c'); dot(SPOT.balikhane.x, SPOT.balikhane.z, '#fff'); dot(SPOT.koru.x, SPOT.koru.z, '#2f7a45'); dot(SPOT.taslik.x, SPOT.taslik.z, '#9aa0a4');
    }
    // oyuncu oku (harita +Z yukarı bakacak şekilde çevrili: x ve z ters)
    const px = cx - me.x * k, py = cy - me.z * k, a = boat ? this.boatYaw : this.yaw;
    c.translate(px, py); c.rotate(-a + Math.PI);
    c.fillStyle = '#e94f37'; c.beginPath(); c.moveTo(0, -7); c.lineTo(5, 5); c.lineTo(0, 2); c.lineTo(-5, 5); c.closePath(); c.fill();
    c.restore();
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
  }

  private resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    const gfx = getG().settings.gfx;
    const dpr = Math.min(window.devicePixelRatio, gfx === 0 ? 1 : gfx === 1 ? 1.5 : 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.overlay.width = w * dpr; this.overlay.height = h * dpr;
  }

  private loop = (now: number) => {
    try {
      const dt = Math.min(0.05, (now - this.last) / 1000) * this.speedup;
      this.last = now;
      this.t += dt;
      const p0 = performance.now();
      if (Math.abs(this.canvas.clientWidth * this.renderer.getPixelRatio() - this.overlay.width) > 1) this.resize();
      const g = getG();
      if (g !== this.gameState) this.resetForGame(g);

      tick(g, dt, undefined, getUi().mode === 'cleaning');
      this.syncT -= dt; this.bumpT -= dt;
      if (this.syncT <= 0) { this.syncT = 0.4; this.village.sync(g); }
      if (this.bumpT <= 0) { this.bumpT = 0.33; bump(); }

      this.updateBoat(dt);
      this.updatePlayer(dt);
      this.updateFishing(dt);
      if (getUi().mode === 'cleaning') this.updateCleaning(dt);
      this.village.update(dt, this.t, g.flow);
      this.updateCamera(dt);
      this.updateEnv(dt);
      this.tap = false; this.dir = 0;

      const p1 = performance.now();
      this.composer.render();
      this.drawOverlay(dt);
      this.perf[0] = p1 - p0;
      this.perf[1] = performance.now() - p1;
      this.raf = requestAnimationFrame(this.loop);
    } catch (error) {
      this.raf = 0;
      this.onError(error);
    }
  };

  /** Test ve hata ayıklama için. */
  debug = {
    teleport: (x: number, z: number, yaw = 0) => { this.pos.set(x, 0, z); this.vel.set(0, 0); this.camPos.copy(this.pos); this.yaw = yaw; this.smoothYaw = yaw; this.facing = yaw; },
    phase: () => this.phase,
    game: () => this.mg?.name ?? null,
    win: () => { if (this.mg) this.mg.done = 'win'; },
    skip: () => { this.timer = 0; },
    perf: () => this.perf,
    speed: (k: number) => { this.speedup = k; },
    region: (r: number) => { this.region = r; },
    setHeld: (h: boolean) => { this.held = h; },
    time: (f: number) => { getG().day.t = f * DAY_LENGTH; },
    storm: (on: boolean) => { this.stormOn = on; },
    weather: (w: Weather) => { this.weather = w; this.stormOn = w === 'storm'; this.weatherT = 60; setUi({ weather: w, storm: this.stormOn }); },
    boat: (x: number, z: number) => { this.boatPos.x = x; this.boatPos.z = z; },
    sizes: () => SIZES.length,
  };
}
