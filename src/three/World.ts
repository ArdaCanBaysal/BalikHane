// 3D dünya motoru: sahne, gece-gündüz, oyuncu, kamera, etkileşimler, balık tutma, soyma, toplama, tekne.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { audio } from '../audio';
import { BAITS, BOAT, BUILDINGS, DAY_LENGTH, FISHING, SIZES, type BaitDef } from '../data/balance';
import { REGIONS, fishByLevel, type Behavior } from '../data/fish';
import { type StockName } from '../game/actions';
import {
  boatSpeed, gatherClicks, hatDef, holdCap, holdUsed, hutCap, kovaFull, regionReqs, regionUnlocked, villageLevel,
  hatPassive, takili, agacEtki,
} from '../game/logic';
import { stockCount } from '../game/state';
import { A, bump, getG, isRemote, setOffline, simulateAway } from '../game/store';
import { tick } from '../game/tick';
import { logEvent, teleCtx } from '../game/telemetry';
import { isNetOnline, sendBoatAction } from '../net/session';
import { getSession } from '../net/api';
import { getPeer, getSharedBoat } from '../net/presence';
import { watchVisibilityAway } from './visibilityAway';
import { emoteHook, getUi, isPaused, onUpgradeFeedback, setUi, toast, type Tab, type Weather } from '../game/ui';
import { disposeFish, makeFish, sizeScale } from './fishMesh';
import { Cleaning } from './cleaning';
import { sizeLabel } from '../game/actions';
import { rollBite, type Bite } from './fishing';
import { castFishing, updateCasting } from './casting';
import { makeWaitingShadow, scheduleWaitingTeases, updateWaiting } from './waiting';
import { hookFishing, updateBite } from './hooking';
import { landFish, updateCatch } from './catching';
import { fishFeelScale } from './fishFeel';
import { FirstPersonView } from './firstPersonView';
import { FishingCameraFeedback } from './fishingCameraFeedback';
import { shoreCastDir } from './castDir';
import { ADALAR, adaAt, adaSuyu, icGolIskelesi, type Ada } from './adalar';
import { Adalar } from './adaGorunum';
import { coastSd } from './grass';
import { KEMER_A, KEMER_B } from './kemerSekil';
import { YANASMA_R, ANA_DOCKS, BENCHES, DOCKS, dockAt, seaRockAt, waterLevel, islandGrow, seaDist, coveD, ISLAND_SPAN, KULUBE_SLOTS, LAKE, MARKET_PATH, ROADS, PIERS, PIER_Y, RAIL_PATHS, SLOTS, SPOT, WATER_Y, eventPos, groundH, islandR, pierAt, pierCrate, pierEnd, waterH } from './layout';
import { makeNet, type Minigame } from './minigames';
import type { AgGame } from './minigames/ag';
import { INPUT_LAG, drawMinigameResult } from './minigames/shared';
import { applyLook } from './humans';
import { applyRodWardrobe, applyWardrobe, makeBoatFigurehead } from './wardrobeModels';
import { makeCompanion, type Companion3D } from './wardrobeCompanions';
import { autoSpeed, routeTarget, steerYaw, Tornistan } from './boatRoute';
import { tekneAdim } from './tekneFizik';
import { SeaEvents } from './seaEvents';
import { EventVisuals } from './eventVisuals';
import { Gull } from './gull';
import { Seasons } from './seasons';
import { PerfMonitor, debugEnabled } from './perfMonitor';
import { applyEmote } from './emotes';
import { EMOTES, emoteDef, type EmoteId } from '../data/emotes';
import { feedbackCtx } from '../game/feedback';
import { GULL } from '../data/gull';
import { eventDef } from '../data/events';
import { DIG_SPOTS, DIG_TIME } from '../data/crates';
import { openCrateUi } from '../game/crate';
import { LightPool, makeSpot, releaseFxLights, type LightSpot } from './lightPool';
import { cyl, glowMats, isSharedGeometry, isSharedMaterial, boatBow, boatStand, lantern, makeCharacter, makeLabel, makeRod, windowGlass, type Character } from './models';
import { PALETTE } from './palette';
import { Peers } from '../net/peers3d';
import { skinPlayer, type PlayerSkin } from './playerSkin';
import { PlayerCamera, RUN, WALK, type PlayerCameraContext } from './playerCamera';
import { onSaleFeedback } from './playerFeedback';
import { buildScenery, makeSky, type Node3, type Scenery } from './scenery';
import { clickGatherNode, drawGatherOverlay, finishGatherNode, updateGatherNodes, type GatherTime } from './gather';
import { makeNamedBoat, updateBoatLabel } from './boatLabel';
import { deckSeat, SharedBoatMotion } from './sharedBoat';
import { Village } from './village';
import { RegionMarkers } from './regionMarkers';
import { GuideArrow } from './guideArrow';
import { WaterEffects } from './waterEffects';

type Phase = 'idle' | 'aim' | 'casting' | 'waiting' | 'bite' | 'reeling' | 'caught' | 'escaped';
interface Zone { text: string; run: () => void; click?: boolean; dig?: number; gather?: { node: Node3; kind: 'wood' | 'stone' } }
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, sstep = THREE.MathUtils.smoothstep;
const C = (hex: number) => new THREE.Color(hex);
const stepToward = (cur: number, target: number, rate: number, dt: number) => clamp(cur + Math.sign(target - cur) * Math.min(Math.abs(target - cur), dt * rate), 0, 1);
const MAP_DASH = [4, 4];
const reqText = (g: ReturnType<typeof getG>, r: number) => regionReqs(g, r).map((q) => `${q.label} ${q.need > 1 ? `${q.cur}/${q.need}` : q.ok ? '✓' : '✗'}`).join(' · ');
function disposeObject(o: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
  o.traverse((child) => {
    if ((child as THREE.Sprite).isSprite) {
      const sm = (child as THREE.Sprite).material;
      if (!isSharedMaterial(sm)) { if (sm.userData.disposeOnRemoval) sm.map?.dispose(); materials.add(sm); } return;
    }
    const m = child as THREE.Mesh;
    if (!m.isMesh) return;
    if (!isSharedGeometry(m.geometry)) geometries.add(m.geometry);
    for (const material of Array.isArray(m.material) ? m.material : [m.material]) if (!isSharedMaterial(material)) materials.add(material);
  });
  geometries.forEach((g) => g.dispose()); materials.forEach((m) => m.dispose());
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
  /** Ortam gölgesi (GTAO): kaya, bina, ağaç diplerine derinlik. Yalnız Yüksek ayarda, yarım çözünürlükte. */
  private ao: GTAOPass | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2200);
  private octx: CanvasRenderingContext2D;
  private raf = 0;
  private last = performance.now();
  private t = 0;
  private scenery: Scenery;
  private village: Village;
  private regionMarkers: RegionMarkers;
  private guideArrow: GuideArrow;
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private seasons!: Seasons;
  private monitor!: PerfMonitor;
  private cleanups: (() => void)[] = [];
  private syncT = 0; private bumpT = 0;
  private zoneT = 0;
  private day = 1; // gün ışığı 0–1
  private storm = 0; private stormOn = false; private stormT = 200;
  private weather: Weather = 'clear'; private weatherT = 75;
  private fogAmt = 0; private rainAmt = 0;

  // oyuncu
  private player: Character;
  private pos = new THREE.Vector3(SPOT.spawn.x, groundH(SPOT.spawn.x, SPOT.spawn.z), SPOT.spawn.z);
  private vel = new THREE.Vector2();
  private camPos = new THREE.Vector3();
  private playerCamera = new PlayerCamera();
  private peers: Peers | null = null;
  private fishingCameraFeedback = new FishingCameraFeedback();
  private cameraContext?: PlayerCameraContext;
  private input = new THREE.Vector2();
  private touchInput = new THREE.Vector2();
  private cameraOffset = new THREE.Vector3();
  private fishForward = new THREE.Vector3();
  private fishTarget = new THREE.Vector3();
  private lineTip = new THREE.Vector3();
  private scratchA = new THREE.Vector3();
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
  private clampPitchAfterViewTransition = false;
  private dist = 6.5; private targetDist = 6.5; private camDist = 6.5;
  private viewBlend = 1;
  private aimAlignT = 0; private aimFromYaw = 0; private aimFromPitch = 0;
  private walkT = 0; private swing = 0;
  private moveBlend = 0; private sprintBlend = 0; private fishingBlend = 0;
  private keys = new Set<string>();
  private held = false; private tap = false; private tapAt = 0; private dir = 0;
  private dragging = false; private locked = false;
  private touchPointerId: number | null = null;
  private touchPointerMoved = false;
  private touchActionPending = false;
  private touchPointer = new THREE.Vector2();
  private mouse = { x: 0, y: 0 };
  private lastGatherClickAt = -Infinity;
  /** son toplama süreleri (sn), ölçüm ve analiz için */
  gatherTimes: GatherTime[] = [];
  private zoneE: Zone | null = null; private zoneF: Zone | null = null;
  private hatId = '';
  private sea = new SeaEvents(this.scene);
  private eventVis = new EventVisuals(this.scene);
  private gull = new Gull(this.scene); private gullT = 720 + Math.random() * 480; private gullV = new THREE.Vector3();
  private schoolCast = false; private digT = 0; private digSfx = 0; private digV = new THREE.Vector3();
  private autoReturn = false; private autoT = 0; private stormRiskT = 0; private boatLookKey = '';
  private rodSkinId = '';
  private lookKey = '';
  private companion: Companion3D | null = null;

  // olta
  private rod = makeRod();
  private playerSkin: PlayerSkin | null = null;
  private firstPersonView: FirstPersonView;
  private bobber: THREE.Group; private bobTop: THREE.MeshStandardMaterial;
  private line: THREE.Line;
  private ripples: THREE.Mesh[] = [];
  private waitingShadow: THREE.Mesh;
  /** aim sırasında suda atış hedefini gösteren halka */
  private aimRing: THREE.Mesh;
  private pierDir = { dx: 0, dz: 1 };
  private waitElapsed = 0; private waitTeases: number[] = []; private waitTeaseIndex = 0;
  private waitTwitch = 0; private waitRipple = -1;
  private phase: Phase = 'idle';
  private timer = 0; private aimT = 0;
  private region = 0; private fishDir = new THREE.Vector3(0, 0, 1);
  private castFrom = new THREE.Vector3(); private castTo = new THREE.Vector3();
  private bite: Bite | null = null;
  private biteDip = 0;
  private castBait: BaitDef = BAITS[0];
  private mg: Minigame | null = null;
  private fightFish: THREE.Group | null = null;
  private fishJump = 0; private fishJumpCooldown = 0.8;
  private waterEffects: WaterEffects;
  private lastMinigameBehavior: Behavior | null = null;
  private escapeMsg = '';
  private escapeFloat = '';
  private escapeElapsed = 0;
  private escapeOrigin = new THREE.Vector3();
  private escapeDirection = new THREE.Vector3();
  private trophy: THREE.Group | null = null;
  private catchOrigin = new THREE.Vector3();
  private catchT = 0;
  private thumb: HTMLImageElement | null = null;
  private cleaning: Cleaning;
  private camBlend = 0;
  private floats: { x: number; y: number; text: string; life: number; color: string; scale?: number }[] = [];
  private coinFlights: { x: number; y: number; delay: number; t: number; drift: number }[] = [];
  private parts: { m: THREE.Mesh; v: THREE.Vector3; life: number }[][] = [[], [], [], []];
  private activeParts = 0;
  private shadowFishDummy = new THREE.Object3D();

  // tekne
  private boat: THREE.Group | null = null; private boatHull = 0; private boatLamp = 0; private boatSpot: LightSpot | null = null; private lightPool: LightPool; private poolHuts: LightSpot[] | null = null; private poolBoat: LightSpot | null = null; private lightFwd = new THREE.Vector3(); private boatCabins: THREE.Mesh[] = []; private boatSail: number | null = null; private sailPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6);
  private boatPos = new THREE.Vector3(SPOT.boat.x, WATER_Y + 0.42, SPOT.boat.z);
  /** Yerel oyunda teknenin bağlı olduğu yanaşma yeri (DOCKS sırası). */
  private boatDock = 0;
  private boatYaw = 0; private boatSpeed = 0;
  private sharedBoatMotion = new SharedBoatMotion();
  private rain: THREE.LineSegments;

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
    this.waterEffects = new WaterEffects(s);
    s.fog = new THREE.Fog(PALETTE.sky.horizon, 90, 420);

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
    const samples = gfx === 0 || !isWebGL2 ? 0 : Math.min(gfx === 1 ? 2 : 4, this.renderer.capabilities.maxSamples); // orta ayarda 2x: büyük ekranda 4x MSAA piksel yükünü katlıyor
    const rt = new THREE.WebGLRenderTarget(1, 1, {
      samples,
      type: canRenderHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
    });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(s, this.camera));
    this.ao = new GTAOPass(s, this.camera, 1, 1);
    this.ao.updateGtaoMaterial({ radius: 1.2, distanceExponent: 2, thickness: 1.5, scale: 1, samples: 16 });
    { const ao = this.ao, full = ao.setSize.bind(ao); ao.setSize = (w: number, h: number) => full(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2))); }
    this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 12, rings: 3, samples: 24 }); // kumlanmayı yumuşat
    { // etiket/sprite ve derinlik yazmayan saydam yüzeyler AO'ya girmesin (yoksa arkalarında siyah kutu)
      const ao = this.ao as unknown as { scene: THREE.Scene; _visibilityCache: THREE.Object3D[]; _overrideVisibility: () => void };
      ao._overrideVisibility = () => ao.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (o.visible && ((o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite || (m && !Array.isArray(m) && m.transparent && !m.depthWrite))) { o.visible = false; ao._visibilityCache.push(o); }
      });
    }
    this.ao.blendIntensity = 0.8;
    this.ao.enabled = gfx === 2;
    this.composer.addPass(this.ao);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), gfx > 0 ? 0.22 : 0, 0.75, 1.05);
    this.bloom.enabled = gfx > 0;
    this.composer.addPass(this.bloom);
    this.composer.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
        void main(){ vec4 c = texture2D(tDiffuse, vUv);
          float l = dot(c.rgb, vec3(0.2126,0.7152,0.0722));
          c.rgb = mix(vec3(l), c.rgb, 1.12);                                   // konsept paleti gibi daha doygun
          c.rgb = 0.18 * pow(max(c.rgb, 0.0) / 0.18, vec3(1.07));             // hafif kontrast (orta gri sabit)
          c.rgb *= mix(vec3(0.96, 0.99, 1.04), vec3(1.04, 1.0, 0.95), smoothstep(0.03, 0.5, l)); // gölge serin, ışık sıcak
          vec2 d = vUv - 0.5; c.rgb *= 1.0 - dot(d,d) * 0.42;
          gl_FragColor = c; }`,
    }));
    this.composer.addPass(new OutputPass());

    this.scenery = buildScenery(s, gfx);
    this.adalar = new Adalar(this.scenery.waterU, this.scenery.obstacles); s.add(this.adalar.group);
    this.lightPool = new LightPool(s);
    this.village = new Village(s);
    this.regionMarkers = new RegionMarkers(s);
    this.guideArrow = new GuideArrow(s);
    this.village.sync(g);

    this.player = makeCharacter({ shirt: 0x2f7fb0, pants: 0x3a4a5a, skin: 0xf4c9a0, hat: 0xe2b85a, band: 0x2f6fb0 });
    s.add(this.player.group);
    this.rod.rod.rotation.x = 1.9; this.rod.rod.visible = false;
    this.player.hand.add(this.rod.rod);
    this.playerSkin = skinPlayer(this.player);
    s.add(this.camera);
    this.firstPersonView = new FirstPersonView(this.camera);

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
    this.waitingShadow = makeWaitingShadow(PALETTE.water.shadowFish);
    s.add(this.waitingShadow);
    this.aimRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.75, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false }),
    );
    this.aimRing.visible = false;
    s.add(this.aimRing);
    this.line = new THREE.Line(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 3), 3)),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }),
    );
    this.line.frustumCulled = false; this.line.visible = false;
    this.cleaning = new Cleaning({
      float: (text, color, scale) => this.float(text, color, scale),
      burst: (kind, at, count, spread, up) => this.burst(kind, at, count, spread, up),
    });
    s.add(this.line, this.cleaning.holder);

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
    this.seasons = new Seasons(s, gfx);
    this.monitor = new PerfMonitor(this.renderer, debugEnabled());
    this.renderer.info.autoReset = false;

    this.camPos.copy(this.pos);
    this.bind();
    this.cleanups.push(onUpgradeFeedback(() => {
      this.swing = 1;
      this.burst(3, this.scratchA.set(this.pos.x, this.pos.y + 1.2, this.pos.z), 18, 3.8, 3.5);
    }));
    this.cleanups.push(onSaleFeedback(() => this.flySaleCoins()));
    this.resize();
    this.raf = requestAnimationFrame(this.loop);
  }

  dispose() {
    this.monitor.dispose();
    this.seasons.dispose(this.scene);
    this.peers?.dispose();
    this.companion?.dispose();
    cancelAnimationFrame(this.raf);
    this.cleanups.forEach((c) => c());
    this.waterEffects.dispose();
    if (this.boat) disposeObject(this.boat);
    this.regionMarkers.dispose(this.scene);
    this.guideArrow.dispose();
    this.gull.dispose(); this.sea.clear(); this.eventVis.clear();
    this.renderer.dispose();
  }

  setGraphicsQuality(gfx: 0 | 1 | 2) {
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
    if (this.ao) this.ao.enabled = gfx === 2;
    this.seasons.setParticles(gfx > 0);
    this.resize();
  }

  private resetForGame(g: ReturnType<typeof getG>) {
    this.gameState = g;
    this.phase = 'idle'; this.mg = null; this.agOyun = null; this.bite = null; this.boatMode = false;
    this.waterEffects.clear();
    this.clearFightFish();
    this.bobber.visible = false; this.line.visible = false; this.waitingShadow.visible = false;
    this.clearTrophy();
    this.cleaning.reset();
    this.pos.set(SPOT.spawn.x, groundH(SPOT.spawn.x, SPOT.spawn.z), SPOT.spawn.z); this.vel.set(0, 0);
    this.camPos.copy(this.pos); this.yaw = Math.PI; this.smoothYaw = Math.PI;
    this.boatPos.set(SPOT.boat.x, WATER_Y + 0.42, SPOT.boat.z); this.boatSpeed = 0; this.boatDock = 0;
    this.keys.clear(); this.held = false; this.tap = false; this.dir = 0; this.touchInput.set(0, 0); this.lastMinigameBehavior = null;
    this.stormOn = false; this.storm = 0; this.stormT = 200; this.autoReturn = false; this.stormRiskT = 0; this.sea.clear();
    this.unlock(); this.locked = false;
    setUi({ mode: 'walk', panel: null, pick: null, prompt: '', prompt2: '', combo: 0, storm: false, locked: false });
  }

  // ====================================================================== girdi
  private bind() {
    const on = (target: Window | Document | HTMLElement, type: string, fn: (e: any) => void, opts?: AddEventListenerOptions) => {
      target.addEventListener(type, fn as EventListener, opts);
      this.cleanups.push(() => target.removeEventListener(type, fn as EventListener, opts));
    };
    on(window, 'resize', () => this.resize());
    on(window, 'blur', () => { this.keys.clear(); this.held = false; this.dragging = false; this.touchInput.set(0, 0); this.touchPointerId = null; });
    this.cleanups.push(watchVisibilityAway((seconds) => {
      setOffline(simulateAway(seconds, true));
      this.last = performance.now();
    }));
    on(window, 'keydown', (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      audio.start();
      if (e.code === 'Tab') {
        e.preventDefault();
        if (!e.repeat && (!isPaused() || getUi().panel)) this.togglePanel('yonetim');
        return;
      }
      if (e.repeat) return;
      if (e.code === 'Escape' && getUi().panel) { this.escape(); return; }
      if (isPaused()) return;
      this.keys.add(e.code);
      if (e.code === 'Escape' && getUi().emoteMenu) setUi({ emoteMenu: false });
      else if (e.code === 'Escape') this.escape();
      else if (e.code === 'KeyV') this.toggleView();
      else if (e.code === 'KeyT') { if (getUi().mode === 'walk') { this.keys.delete('KeyT'); emoteHook.play = (x) => this.playEmote(x as EmoteId); if (!getUi().emoteMenu && document.pointerLockElement) document.exitPointerLock(); setUi({ emoteMenu: !getUi().emoteMenu }); } }
      else if (getUi().emoteMenu && /^Digit[1-8]$/.test(e.code)) { this.playEmote(EMOTES[+e.code.slice(5) - 1].id); }
      else if (e.code === 'KeyB') { this.keys.clear(); this.held = false; if (document.pointerLockElement) document.exitPointerLock(); setUi({ feedbackOpen: true }); }
      else if (e.code === 'KeyE') {
        if (getUi().mode === 'cleaning') this.cleaning.leave();
        else if (getUi().mode === 'gather') this.leaveGather();
        else if (getUi().mode === 'walk' && this.zoneE?.gather) this.enterGather();
        else this.action();
      }
      else if (e.code === 'KeyF') this.zoneF?.run();
      else if (e.code === 'Space') { e.preventDefault(); this.held = true; this.action(); }
      else if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.dir = -1;
      else if (e.code === 'KeyD' || e.code === 'ArrowRight') this.dir = 1;
    });
    on(window, 'keyup', (e: KeyboardEvent) => { this.keys.delete(e.code); if (e.code === 'Space') this.held = false; });
    on(this.canvas, 'pointerdown', (e: PointerEvent) => {
      audio.start();
      if (e.button !== 0 || isPaused()) return;
      this.dragging = true; this.held = true;
      if (e.pointerType === 'touch') {
        this.touchPointerId = e.pointerId;
        this.touchPointerMoved = false;
        this.touchActionPending = false;
        this.touchPointer.set(e.clientX, e.clientY);
      }
      const ui = getUi();
      if (ui.mode === 'cleaning') {
        const r = this.overlay.getBoundingClientRect();
        this.cleaning.pointerDown(this.t, e.clientX - r.left, e.clientY - r.top, this.overlay.clientWidth, this.overlay.clientHeight, this.camera);
        return;
      }
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left; this.mouse.y = e.clientY - r.top;
      if (this.phase === 'reeling' && this.mg?.activeName === 'Hamle') { this.dir = this.mouse.x < r.width / 2 ? -1 : 1; return; }
      // toplama: ağaç ve kayada çıkan 4 noktadan birine tıkla/dokun (basılı tutma saymaz)
      const gz = this.zoneE?.gather;
      if (gz && this.phase === 'idle' && ui.mode === 'gather') {
        const now = performance.now();
        if (now - this.lastGatherClickAt < 80) return;
        this.lastGatherClickAt = now;
        const clickX = this.locked ? this.canvas.clientWidth / 2 : this.mouse.x;
        const clickY = this.locked ? this.canvas.clientHeight / 2 : this.mouse.y;
        const res = clickGatherNode(gz.node, gz.kind, clickX, clickY, this.canvas.clientWidth, this.canvas.clientHeight, this.camera, this.t, {
          swing: () => { this.swing = 1; this.facing = Math.atan2(gz.node.x - this.pos.x, gz.node.z - this.pos.z); },
          burst: (kind, at, count, spread, up) => this.burst(kind, at, count, spread, up),
          float: (text, color, scale) => this.float(text, color, scale),
        });
        const workSite = SPOT[gz.kind === 'wood' ? 'koru' : 'taslik'];
        if (res !== 'miss' && getG().npc.worker[gz.kind] > 0 && Math.hypot(this.pos.x - workSite.x, this.pos.z - workSite.z) <= workSite.r + 2) A.workWith(gz.kind);
        if (res === 'finished') finishGatherNode(gz.node, gz.kind, this.t, this.gatherTimes, {
          burst: (kind, at, count, spread, up) => this.burst(kind, at, count, spread, up),
          float: (text, color, scale) => this.float(text, color, scale),
        });
        if (res === 'finished') this.leaveGather();
        return;
      }
      if (ui.mode === 'gather') return;
      const busy = this.phase !== 'idle';
      if (e.pointerType === 'touch') {
        this.touchActionPending = this.locked || busy || Boolean(this.zoneE?.click);
        return;
      }
      if (this.locked || busy || this.zoneE?.click) this.action();
      else this.lock();
    });
    on(this.canvas, 'pointermove', (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || e.pointerId !== this.touchPointerId || isPaused() || getUi().mode === 'cleaning' || getUi().mode === 'gather' || this.phase === 'reeling') return;
      const dx = e.clientX - this.touchPointer.x, dy = e.clientY - this.touchPointer.y;
      this.touchPointer.set(e.clientX, e.clientY);
      if (Math.abs(dx) + Math.abs(dy) > 2) {
        this.touchPointerMoved = true;
        this.aimAlignT = 0;
      }
      this.yaw -= dx * 0.005;
      const fp = getUi().view === 'fp';
      this.pitch = clamp(this.pitch - dy * 0.0045, fp ? -1.4 : -1.25, fp ? 1.4 : 0.35);
    });
    const releasePointer = (e: PointerEvent, cancelled = false) => {
      if (e.pointerType === 'touch') {
        if (e.pointerId === this.touchPointerId) {
          if (!cancelled && !this.touchPointerMoved && this.touchActionPending && !isPaused()) this.action();
          this.dragging = false; this.held = false; this.touchPointerId = null;
          this.touchActionPending = false;
        }
        return;
      }
      this.dragging = false; this.held = false;
    };
    on(window, 'pointerup', releasePointer);
    on(window, 'pointercancel', (e: PointerEvent) => releasePointer(e, true));
    on(document, 'mousemove', (e: MouseEvent) => {
      if (!(this.locked || this.dragging) || isPaused() || getUi().mode === 'cleaning' || getUi().mode === 'gather' || this.phase === 'reeling') return;
      if (e.movementX || e.movementY) this.aimAlignT = 0;
      this.yaw -= e.movementX * 0.0032;
      const fp = getUi().view === 'fp';
      this.pitch = clamp(this.pitch - e.movementY * 0.0028, fp ? -1.4 : -1.25, fp ? 1.4 : 0.35);
    });
    on(this.canvas, 'wheel', (e: WheelEvent) => { if (!isPaused()) this.targetDist = clamp(this.targetDist + Math.sign(e.deltaY) * 0.8, 3.5, 16); }, { passive: true });
    on(document, 'pointerlockchange', () => { this.locked = document.pointerLockElement === this.canvas; setUi({ locked: this.locked }); });
  }
  private lock() {
    try { const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* yoksay */ }
  }
  private unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  setTouchMove(x: number, y: number) {
    this.touchInput.set(x, y).clampLength(0, 1);
  }
  touchInteract(pressed: boolean) {
    if (!pressed) { this.keys.delete('KeyE'); return; }
    if (isPaused()) return;
    if (getUi().mode === 'cleaning') { this.cleaning.leave(); return; }
    if (getUi().mode === 'gather') { this.leaveGather(); return; }
    if (getUi().mode === 'walk' && this.zoneE?.gather) { this.enterGather(); return; }
    this.keys.add('KeyE');
    this.action();
  }
  touchSecondary() {
    if (!isPaused()) this.zoneF?.run();
  }
  touchHold(pressed: boolean) {
    this.held = pressed && !isPaused();
    if (this.held) this.action();
  }

  // ====================================================================== arayüz köprüsü
  openPanel(panel: 'yonetim' | 'pazar' | 'aktarim', opts: { tab?: Tab; xfer?: StockName } = {}) {
    this.unlock();
    this.keys.clear();
    this.touchInput.set(0, 0);
    this.held = false; this.dragging = false; this.tap = false; this.dir = 0;
    audio.play('click');
    setUi({ panel, ...(opts.tab ? { tab: opts.tab } : {}), ...(opts.xfer ? { xfer: opts.xfer } : {}) });
  }
  togglePanel(panel: 'yonetim' | 'pazar' | 'aktarim') {
    if (getUi().panel === panel) {
      this.keys.clear();
      this.held = false; this.dragging = false; this.tap = false; this.dir = 0;
      setUi({ panel: null });
    } else this.openPanel(panel);
  }
  toggleView() {
    if (getUi().mode === 'gather') return;
    const view = getUi().view === 'tp' ? 'fp' : 'tp';
    this.clampPitchAfterViewTransition = view === 'tp';
    setUi({ view });
  }
  private enterCleaning(i: number) {
    this.unlock();
    this.cleaning.enter(i);
  }
  private escape() {
    if (getUi().panel) setUi({ panel: null });
    else if (getUi().mode === 'cleaning') this.cleaning.leave();
    else if (getUi().mode === 'gather') this.leaveGather();
    else if (this.phase === 'reeling') { this.endFishing(); toast('Av iptal edildi.'); audio.play('click'); }
    else if (this.phase === 'aim' || this.phase === 'waiting' || this.phase === 'caught') this.endFishing();
  }

  private enterGather() {
    const target = this.zoneE?.gather;
    if (!target || getUi().mode !== 'walk') return;
    this.unlock();
    this.keys.clear();
    this.held = false; this.dragging = false; this.touchInput.set(0, 0);
    setUi({ mode: 'gather', locked: false, prompt: 'Dört noktaya tıkla · E / Esc: çık', prompt2: '' });
  }
  private leaveGather() {
    if (getUi().mode !== 'gather') return;
    this.keys.clear();
    this.held = false; this.dragging = false; this.touchInput.set(0, 0);
    setUi({ mode: 'walk', prompt: '', prompt2: '' });
  }

  private action() {
    const ui = getUi();
    if (isPaused() || ui.mode === 'cleaning') return;
    this.tap = true; this.tapAt = performance.now();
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
      const d = seaDist(this.boatPos.x, this.boatPos.z);
      const ada = adaSuyu(this.boatPos.x, this.boatPos.z);
      const r = ada && regionUnlocked(g, ada.region) ? ada.region : d >= BOAT.band5 && g.boat.hull >= 3 ? 4 : d >= BOAT.band4 ? 3 : 0;
      const shared = getSharedBoat(), self = getSession()?.user.id;
      const canFish = shared ? (!shared.moving || shared.captain === self) : Math.abs(this.boatSpeed) < 1.5;
      this.region = r;
      if (canFish) e = { text: `[E] Olta at · ${REGIONS[r].name} (sv ${REGIONS[r].min}–${REGIONS[r].max})`, run: () => this.startAim() };
      if (canFish && r === 6 && !f) f = { text: this.agBekle > this.t ? `Ağ kuruyor (${Math.ceil(this.agBekle - this.t)} sn)` : '[F] Ağ at: toplu av', run: () => this.agAt() };
      if (this.sea.chestNear(this.boatPos.x, this.boatPos.z) && Math.abs(this.boatSpeed) < 2.5) e = { text: '[E] Yüzen sandığı al', run: () => this.takeFloatingChest() };
      if (shared?.docked || ((!shared || shared.captain === self) && dockAt(this.boatPos.x, this.boatPos.z, YANASMA_R) >= 0)) f = { text: '[F] İskeleye yanaş', run: () => this.leaveBoat() };
      else if (d >= BOAT.band4 && !regionUnlocked(g, d >= BOAT.band5 ? 4 : 3)) { const lr = d >= BOAT.band5 ? 4 : 3; f = { text: `🔒 ${REGIONS[lr].name}: ${reqText(g, lr)}`, run: () => {} }; }
    } else {
      const pa = pierAt(p.x, p.z);
      if (pa) {
        const r = pa.pier.region;
        if (pa.t > pa.pier.len * 0.5) {
          this.region = r;
          e = regionUnlocked(g, r)
            ? { text: `[E] Olta at · ${REGIONS[r].name} (sv ${REGIONS[r].min}–${REGIONS[r].max})`, run: () => this.startAim() }
            : { text: `🔒 ${REGIONS[r].name}: ${reqText(g, r)}`, run: () => toast(`Bu bölge kilitli: ${reqText(g, r)}`) };
        }
        if (g.boat.hull > 0 && DOCKS.some((d, i) => near(d.boat.x, d.boat.z, 5) && (getSharedBoat() ? Math.hypot(getSharedBoat()!.position.x - d.boat.x, getSharedBoat()!.position.z - d.boat.z) < 2.5 : i === this.boatDock))) e = { text: '[E] Gemiye bin', run: () => { if (isRemote()) sendBoatAction('board'); else this.enterBoat(); } };
      }
      if (!f) PIERS.forEach((pier, i) => {
        const { x: cx, z: cz } = pierCrate(pier);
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
      ADALAR.forEach((a, i) => { if (near(a.x + a.soyma[0], a.z + a.soyma[1] + 1.25, 1.7)) e = { text: '[E] Balık soy', run: () => this.enterCleaning(BENCHES.length + i) }; });
      for (const a of ADALAR) if (near(a.x + a.tezgah[0], a.z + a.tezgah[1], 3.4)) e = { text: `[E] ${a.name} satıcısı: sat, malzeme al`, run: () => this.openPanel('pazar') };
      if (near(SLOTS.pazar.x - 2.2, SLOTS.pazar.z, 3.4)) { e = { text: '[E] Pazar: sat, malzeme al', run: () => this.openPanel('pazar') }; }
      const evd = g.event ? eventDef(g.event.id) : null;
      if (g.event && evd && !g.event.done && evd.interact && near(eventPos(evd.id)[0] + (g.event.id === 'misafir' ? 1.6 : 0), eventPos(evd.id)[1], 2.6)) e = { text: `[E] ${evd.interact} (${evd.name})`, run: () => A.claimEvent() };
      if (g.event?.id === 'tuccar' && near(eventPos('tuccar')[0], eventPos('tuccar')[1], 3.6)) e = { text: '[E] Gezgin tüccar: kozmetik alışverişi', run: () => this.openPanel('pazar') };
      if (g.gull && this.gull.state === 'perched' && near(this.gull.perchedPos.x, this.gull.perchedPos.z, GULL.scareR)) e = { text: `[E] Martıyı ürkütüp balığı geri al (${Math.ceil(g.gull.left)} sn)`, run: () => this.scareGull() };
      if (!e) g.maps.forEach((si) => {
        const [mx, mz] = DIG_SPOTS[si];
        if (near(mx, mz, 2.8)) e = { text: `[E] basılı tut: hazine kaz ${this.digT > 0 ? `(%${Math.min(99, Math.floor((this.digT / DIG_TIME) * 100))})` : ''}`, run: () => {}, dig: si };
      });
      if (near(SPOT.dolap.x, SPOT.dolap.z, 2.6)) e = { text: '[E] Gardırop: görünüm, şapka, olta kaplaması', run: () => this.openPanel('yonetim', { tab: 'gardirop' }) };
      if (near(SPOT.pano.x - 1, SPOT.pano.z, 2.4)) e = { text: g.build.lonca > 0 ? `[E] Sipariş panosu (${g.orders.length})` : '[E] Pano (Lonca kurulunca siparişler gelir)', run: () => this.openPanel('yonetim', { tab: 'pano' }) };
      const node = (list: Node3[], kind: 'wood' | 'stone') => {
        let best: Node3 | null = null, bd = kind === 'wood' ? 2.3 : 2.9;
        for (const n of list) { if (n.fall > 0) continue; const d = Math.hypot(p.x - n.x, p.z - n.z); if (d < bd) { bd = d; best = n; } }
        if (best) {
          const n = best, pct = Math.min(99, Math.floor((n.hp / gatherClicks(g, kind)) * 100));
          const text = n.gold
            ? `✨ Altın ${kind === 'wood' ? 'ağaç' : 'kaya'}: daha çok ödül (%${pct})`
            : kind === 'wood'
              ? `🪓 Ağaçtaki noktalara tıkla: odun kes (%${pct})`
              : `⛏️ Kayadaki noktalara tıkla: taş kır (%${pct})`;
          e = { text, click: true, gather: { node: n, kind }, run: () => {} };
        }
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
        KULUBE_SLOTS.forEach((s, i) => { if (i <= g.build.kulube && near(s.x, s.z, 4.6)) e = { text: i < g.build.kulube ? `[E] Kulübe sv ${g.kulubeLvl}: köylüler (${hutCap(g)}/kulübe${g.build.kulube >= 10 && g.kulubeLvl < 5 ? ' · Köy sekmesinden büyüt' : ''})` : '[E] Arsa: Kulübe kur', run: () => this.openPanel('yonetim', { tab: i < g.build.kulube ? 'koyluler' : 'koy' }) }; });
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
  private agBekle = 0; // ağın yeniden atılabileceği an (this.t)
  private agOyun: AgGame | null = null;
  /** Mercan Resifi: teknenin yanına ağ atar. İlk balık normal av gibi gösterilir, ağdaki diğerleri ambara eklenir. */
  private agAt() {
    const g = getG();
    if (this.agBekle > this.t) { audio.play('error'); return; }
    if (holdCap(g) - holdUsed(g) < 1) { toast('Ambar dolu! İskeleye dön ve boşalt.'); audio.play('error'); return; }
    this.boatMode = true; this.region = 6; this.clearTrophy(); this.escapeMsg = ''; this.castBait = BAITS[0];
    setUi({ mode: 'fishing' });
    this.fishDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.facing = this.yaw;
    this.castTo.set(this.boatPos.x + this.fishDir.x * 5, WATER_Y, this.boatPos.z + this.fishDir.z * 5);
    this.bite = this.agBalik(); this.bobber.position.copy(this.castTo); this.bobber.visible = true;
    const { mg, ag } = makeNet({ diff: Math.max(0, this.bite.off), z: 0, reel: g.rod.reel, line: g.rod.line, easy: (1 + hatPassive(g, 'tension')) * (takili(g, 'genisAg') ? 1.3 : 1), storm: this.storm, boss: false });
    this.mg = mg; this.agOyun = ag; this.phase = 'reeling'; this.tap = false; this.held = false; this.agBekle = this.t + 60 * (1 - agacEtki(g, 'agSure'));
    this.burst(0, this.castTo, 22, 4, 3); audio.play('splash'); audio.startReel();
  }
  /** Ağa gelen sıradan balık: patron ve çöp gelmez. */
  private agBalik(): Bite { for (let i = 0; i < 40; i++) { const b = rollBite(getG(), 6, this.day, this.storm, BAITS[0]); if (!b.weird && !b.def.boss) return b; } return { level: 61, z: 0, off: 0, boss: false, weird: false, q: 0, baitTargeted: false, def: fishByLevel(61) }; }
  private startAim() {
    const g = getG();
    this.boatMode = getUi().mode === 'boat' || this.boatMode;
    if (this.boatMode ? holdCap(g) - holdUsed(g) < 1 : kovaFull(g)) {
      toast(this.boatMode ? 'Ambar dolu! İskeleye dön ve boşalt.' : 'Kova dolu! Sat, tezgâha götür ya da kovayı büyüt.');
      audio.play('error'); this.endFishing(); return;
    }
    if (this.boatMode && this.region === 7 && g.boat.lamp < 1) { toast('Uçurum suları ışıksız: tekneye fener al ya da iskeledeki ışıkta avlan.'); audio.play('error'); this.endFishing(); return; }
    if (this.boatMode && this.region === 4 && this.day < 0.3 && g.boat.lamp < 1) { toast('Derin Çukur gece zifiri karanlık: tekneye fener al.'); audio.play('error'); this.endFishing(); return; }
    this.clearTrophy();
    this.escapeMsg = '';
    setUi({ mode: 'fishing' });
    let align = false;
    if (this.boatMode) this.fishDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    else {
      const pa = pierAt(this.pos.x, this.pos.z)!;
      this.pierDir = { dx: pa.pier.dx, dz: pa.pier.dz };
      this.region = pa.pier.region;
      // Atış yönü baktığın yön; orada su yoksa en yakın suya dön (yaw yumuşakça oraya döner)
      const d = shoreCastDir(this.pos.x, this.pos.z, this.yaw, pa.pier.dx, pa.pier.dz);
      this.fishDir.set(d.dx, 0, d.dz);
      align = d.corrected;
    }
    this.facing = Math.atan2(this.fishDir.x, this.fishDir.z);
    if (getUi().view === 'fp' && (this.boatMode || align)) {
      this.aimFromYaw = this.yaw;
      this.aimFromPitch = this.pitch;
      this.aimAlignT = 0.18;
    }
    this.phase = 'aim'; this.aimT = 0;
    this.bobber.visible = false; this.line.visible = false;
  }
  private aimValueAt(t: number) { const k = (((t * 1.35) % 2) + 2) % 2; return k < 1 ? k : 2 - k; }
  private aimValue() { return this.aimValueAt(this.aimT); }
  private cast() {
    const result = castFishing({
      aim: this.aimValue(), aimSeen: this.aimValueAt(this.aimT - INPUT_LAG), boatMode: this.boatMode, boatPos: this.boatPos, pos: this.pos,
      fishDir: this.fishDir, castFrom: this.castFrom, castTo: this.castTo, t: this.t,
      storm: this.storm, bobber: this.bobber, line: this.line, bobTop: this.bobTop,
      float: (text, color) => this.float(text, color),
    });
    this.castBait = result.bait;
    this.timer = result.timer;
    this.schoolCast = this.boatMode && this.sea.schoolAt(this.castTo.x, this.castTo.z);
    if (this.schoolCast) { this.timer = Math.min(this.timer, 0.6 + Math.random() * 0.8); this.float('🐟 Sürünün üstü!', '#7fe0ff'); }
    this.aimRing.visible = false; // yön burada kilitlenir (fishDir artık değişmez)
    this.aimT = 0; this.phase = 'casting';
    this.biteDip = 0;
    this.swing = 1;
  }
  private hook() {
    if (this.bite) this.waterEffects.pull(this.bobber.position, fishFeelScale(this.bite.level, this.bite.z, this.bite.boss));
    const result = hookFishing({
      bite: this.bite!, lastBehavior: this.lastMinigameBehavior, storm: this.storm,
      castBait: this.castBait, bobber: this.bobber,
      setThumb: (thumb) => { this.thumb = thumb; },
      burst: (kind, at, n, spread, up) => this.burst(kind, at, n, spread, up),
      land: (clean) => this.land(clean),
    });
    if (result.phase) {
      this.phase = result.phase;
      this.timer = result.timer;
      this.mg = result.minigame;
      this.lastMinigameBehavior = result.behavior;
      teleCtx.mg = this.mg?.name ?? null;
      teleCtx.bite = this.bite ? { level: this.bite.level, z: this.bite.z, boss: this.bite.boss, off: this.bite.off } : null;
      this.clearFightFish();
      if (result.phase === 'reeling') audio.startReel();
      if (result.phase === 'reeling' && this.bite) {
        this.fightFish = makeFish(this.bite.level, this.bite.z, false, this.bite.q);
        this.fightFish.scale.setScalar(sizeScale(this.bite.z) * (this.bite.boss ? 1.4 : 1));
        this.scene.add(this.fightFish);
      }
      if (result.phase === 'escaped') this.escapeFish('Balık ürküp kaçtı.', 'miss', 'Kaçtı!');
    } else {
      this.mg = null;
    }
    if (result.phase === 'reeling') this.tap = false;
  }
  private escapeFish(msg: string, sound: 'miss' | 'fail', floatTxt: string) {
    const b = this.bite;
    logEvent('fish', { ok: false, why: floatTxt, msg, stage: this.phase, mg: this.phase === 'reeling' ? this.mg?.name ?? null : null, level: b?.level ?? null, z: b?.z ?? null, off: b?.off ?? null, boss: !!b?.boss });
    audio.stopReel();
    this.clearFightFish();
    this.phase = 'escaped';
    this.escapeMsg = msg;
    this.escapeFloat = floatTxt;
    this.escapeElapsed = 0;
    this.escapeOrigin.copy(this.bobber.position);
    this.escapeDirection.subVectors(this.castTo, this.boatMode ? this.boatPos : this.pos);
    if (this.escapeDirection.lengthSq() > 0) this.escapeDirection.normalize();
    this.waterEffects.exit(
      this.bobber.position,
      this.escapeDirection,
      this.bite ? fishFeelScale(this.bite.level, this.bite.z, this.bite.boss) : 1,
    );
    this.waitingShadow.position.copy(this.escapeOrigin);
    this.waitingShadow.visible = true;
    this.timer = 1.05;
    this.burst(0, this.bobber.position, 12, 3.4, 2.8);
    this.float(floatTxt, '#ff7b6b', 1.1);
    toast(msg);
    audio.play(sound);
  }
  private land(clean: boolean) {
    audio.stopReel();
    this.clearFightFish();
    const result = landFish({
      bite: this.bite!, castBait: this.castBait, clean, boatMode: this.boatMode,
      bobber: this.bobber, line: this.line, scene: this.scene,
      firstPerson: getUi().view === 'fp', t: this.t, storm: this.storm,
      catchOrigin: this.catchOrigin,
      burst: (kind, at, n, spread, up) => this.burst(kind, at, n, spread, up),
      float: (text, color, scale) => this.float(text, color, scale),
    });
    this.trophy = result.trophy;
    this.catchOrigin.copy(result.origin);
    if (result.phase === 'caught' && this.bite) {
      this.waterEffects.exit(this.bobber.position, this.fishDir, fishFeelScale(this.bite.level, this.bite.z, this.bite.boss));
    }
    if (result.phase === 'caught') this.catchT = 0;
    if (this.agOyun && result.phase === 'caught') {
      let n = 1; for (let i = 1; i < this.agOyun.adet; i++) { const b = this.agBalik(); if (!A.catchFish({ level: b.level, z: b.z, clean: false, off: 0, toHold: true, q: b.q })) break; n++; }
      this.float(`Ağda ${n} balık!`, '#7fe0ff', 1.2); toast(`Ağdan ${n} balık çıktı.`);
    }
    if (!this.agOyun && result.phase === 'caught' && this.bite && !this.bite.boss && takili(getG(), 'ciftKanca') && Math.random() < 0.12
      && A.catchFish({ level: this.bite.level, z: 0, clean: false, off: 0, toHold: this.boatMode, q: 0 })) this.float('🪝 Çift kanca!', '#7fe0ff', 1.15);
    this.agOyun = null;
    this.phase = result.phase;
    this.timer = result.timer;
  }
  private clearFightFish() {
    if (this.fightFish) {
      this.scene.remove(this.fightFish);
      disposeFish(this.fightFish);
      this.fightFish = null;
    }
    this.fishJump = 0;
    this.fishJumpCooldown = 0.8;
  }
  private endFishing() {
    audio.stopReel();
    this.fishingCameraFeedback.reset();
    this.phase = 'idle'; this.mg = null; this.escapeMsg = ''; this.castBait = BAITS[0];
    this.waterEffects.clear();
    this.clearFightFish();
    if (this.escapeFloat) this.floats = this.floats.filter((f) => f.text !== this.escapeFloat);
    this.escapeFloat = '';
    this.bobber.visible = false; this.line.visible = false; this.waitingShadow.visible = false; this.aimRing.visible = false;
    this.clearTrophy();
    if (getUi().mode === 'fishing') setUi({ mode: this.boatMode ? 'boat' : 'walk' });
    if (getUi().mode !== 'boat') this.boatMode = false;
  }
  private clearTrophy() { if (this.trophy) { releaseFxLights(this.trophy); this.scene.remove(this.trophy); disposeFish(this.trophy); this.trophy = null; } }

  /** Kıyıda aim sırasında: yön canlı olarak bakışı izler, hedef halkası gösterilir. */
  private updateShoreAim() {
    if (this.aimAlignT <= 0) {
      const d = shoreCastDir(this.pos.x, this.pos.z, this.yaw, this.pierDir.dx, this.pierDir.dz);
      this.fishDir.set(d.dx, 0, d.dz);
      this.facing = d.angle;
    }
    const dist = 5 + this.aimValue() * 6.5;
    const x = this.pos.x + this.fishDir.x * dist, z = this.pos.z + this.fishDir.z * dist;
    this.aimRing.position.set(x, waterH(x, z, this.t, this.storm) + 0.04, z);
    this.aimRing.visible = true;
  }

  private updateFishing(dt: number) {
    const b = this.bobber.position;
    const base = this.boatMode ? this.boatPos : this.pos;
    switch (this.phase) {
      case 'aim':
        this.aimT += dt;
        if (this.moveInput().lengthSq() > 0 && !this.boatMode) this.endFishing();
        else if (!this.boatMode) this.updateShoreAim();
        break;
      case 'casting': {
        const result = updateCasting({
          aimT: this.aimT, dt, castFrom: this.castFrom, castTo: this.castTo,
          bobber: this.bobber, t: this.t, storm: this.storm,
        });
        this.aimT = result.aimT;
        if (result.landed) {
          this.burst(0, b, 13, 2.8, 3.6);
          this.waterEffects.cast(b);
          this.waitElapsed = 0; this.waitTeases = scheduleWaitingTeases(this.timer); this.waitTeaseIndex = 0;
          this.waitTwitch = 0; this.waitRipple = -1;
          this.phase = 'waiting'; audio.play('water-drop');
        }
        break;
      }
      case 'waiting': {
        this.waitTwitch = Math.max(0, this.waitTwitch - dt);
        const result = updateWaiting({
          dt, timer: this.timer, elapsed: this.waitElapsed, teaseAt: this.waitTeases, teaseIndex: this.waitTeaseIndex,
          twitch: this.waitTwitch, t: this.t, storm: this.storm, region: this.region, day: this.day,
          castBait: this.castBait, castTo: this.castTo, bobber: this.bobber, bobTop: this.bobTop,
          moving: this.moveInput().lengthSq() > 0, boatMode: this.boatMode, school: this.schoolCast,
          icGol: !this.boatMode && icGolIskelesi(pierAt(this.pos.x, this.pos.z)?.pier ?? { name: '' }),
          burst: (kind, at, n, spread, up) => this.burst(kind, at, n, spread, up),
        });
        this.timer = result.timer;
        this.waitElapsed += dt; this.waitTeaseIndex = result.teaseIndex;
        if (result.teaseCount > 0) {
          this.waitTwitch = 0.3; this.waitRipple = 0;
          this.waterEffects.tease(this.castTo, result.teaseCount);
          audio.play('check-tick');
        }
        const a = this.waitElapsed * 0.9;
        this.waitingShadow.position.set(
          this.castTo.x + Math.cos(a) * 1.4,
          waterH(this.castTo.x, this.castTo.z, this.t, this.storm) - 0.25,
          this.castTo.z + Math.sin(a) * 0.8,
        );
        this.waitingShadow.rotation.y = Math.PI / 2 - a;
        if (result.bite) {
          this.bite = result.bite; this.phase = 'bite';
          this.fishingCameraFeedback.triggerBite(result.bite);
          if (takili(getG(), 'sezgi') && !result.bite.weird) this.float(`${result.bite.def.name} · ${sizeLabel(result.bite.level, result.bite.z)}`, result.bite.z >= 2 ? '#ffc93c' : '#cfefff', 1.05);
          this.bobber.rotation.set(0, 0, 0);
        } else if (result.cancel) this.endFishing();
        break;
      }
      case 'bite': {
        const biteResult = updateBite({
          biteDip: this.biteDip, timer: this.timer, dt, castTo: this.castTo,
          bobber: this.bobber, t: this.t, storm: this.storm,
        });
        this.biteDip = biteResult.biteDip;
        this.timer = biteResult.timer;
        if (this.timer <= 0) { A.escaped(); this.escapeFish('Geç kaldın, yemi alıp gitti.', 'miss', 'Kaçtı!'); }
        break;
      }
      case 'reeling': {
        const mg = this.mg!;
        mg.update(dt, { held: this.held, tap: this.tap, dir: this.dir, tapAge: this.tap ? clamp((performance.now() - this.tapAt) / 1000, 0, 0.2) : 0 }, (n) => audio.play(n));
        const struggle = mg.fight;
        const fishForce = this.bite?.boss ? 1.65 : 1;
        const feel = this.bite ? fishFeelScale(this.bite.level, this.bite.z, this.bite.boss) : 1;
        const effort = clamp(struggle.tension * fishForce, 0, 1);
        audio.updateReel(effort);
        b.copy(this.castTo);
        const k = clamp(mg.progress, 0, 1) * 0.8;
        const swim = (0.22 + struggle.surge * 0.38) * (1 - k * 0.35);
        b.x = lerp(this.castTo.x, base.x + this.fishDir.x * 2.5, k)
          + Math.sin(this.t * 5 + struggle.direction) * swim + this.fishDir.z * struggle.direction * 0.2 * fishForce;
        b.z = lerp(this.castTo.z, base.z + this.fishDir.z * 2.5, k)
          + this.fishDir.x * -struggle.direction * 0.2 * fishForce;
        b.y = waterH(b.x, b.z, this.t, this.storm) - 0.22;
        if (this.fightFish && this.bite) {
          const angle = Math.atan2(this.fishDir.z, this.fishDir.x)
            + struggle.direction * (0.55 + struggle.surge * 0.6)
            + Math.sin(this.t * 2.7) * 0.12;
          const fx = b.x + Math.cos(angle) * 0.42;
          const fz = b.z + Math.sin(angle) * 0.42;
          const surface = waterH(fx, fz, this.t, this.storm) - 0.18;
          this.fightFish.position.set(fx, surface, fz);
          this.fightFish.rotation.y = -angle;
          this.fightFish.rotation.z = 0;
          this.fishJumpCooldown -= dt;
          if (this.fishJump > 0) this.fishJump = Math.max(0, this.fishJump - dt);
          else if (this.fishJumpCooldown <= 0) {
            this.fishJump = 0.38 * feel;
            this.fishJumpCooldown = lerp(2.2, 0.95, clamp(struggle.surge, 0, 1)) / (this.bite.boss ? 1.3 : 1) * feel;
            this.burst(0, this.fightFish.position, Math.round((this.bite.boss ? 22 : 12) * feel), (this.bite.boss ? 3.8 : 2.5) * Math.sqrt(feel), (this.bite.boss ? 4.8 : 3.2) * Math.sqrt(feel));
            this.waterEffects.pull(this.fightFish.position, feel);
            audio.play('splash', this.bite.boss ? 1.25 : 1);
          }
          if (this.fishJump > 0) {
            const jump = Math.sin((1 - this.fishJump / (0.38 * feel)) * Math.PI) * (0.65 + struggle.surge * 0.7) * Math.sqrt(feel) * (this.bite.boss ? 1.65 : 1);
            this.fightFish.position.y += jump;
            this.fightFish.rotation.z = -jump * 0.16;
          }
        }
        if (mg.done === 'win') this.land(mg.clean);
        else if (mg.done === 'lose') {
          A.escaped();
          if (mg.loseText.includes('koptu')) audio.play('line-snap');
          this.escapeFish(mg.loseText, 'fail', mg.loseText.includes('koptu') ? 'Misina koptu!' : 'Kaçtı!');
        }
        break;
      }
      case 'caught': {
        this.catchT = updateCatch({
          trophy: this.trophy, bite: this.bite, camera: this.camera, catchT: this.catchT, dt,
          fp: getUi().view === 'fp', base, yaw: this.yaw, t: this.t,
          catchOrigin: this.catchOrigin, fishForward: this.fishForward,
          fishTarget: this.fishTarget, cameraOffset: this.cameraOffset,
          burst: (kind, at, n, spread, up) => this.burst(kind, at, n, spread, up),
        });
        this.timer -= dt;
        if (this.timer <= 0 || (this.moveInput().lengthSq() > 0 && !this.boatMode)) this.endFishing();
        break;
      }
      case 'escaped': {
        this.escapeElapsed += dt;
        const x = this.escapeOrigin.x + this.escapeDirection.x * this.escapeElapsed * 12;
        const z = this.escapeOrigin.z + this.escapeDirection.z * this.escapeElapsed * 12;
        this.waitingShadow.position.set(x, waterH(x, z, this.t, this.storm) - 0.25, z);
        this.waitingShadow.rotation.y = Math.atan2(this.escapeDirection.x, this.escapeDirection.z);
        this.timer -= dt;
        if (this.timer <= 0) this.endFishing();
        break;
      }
    }
    if (this.line.visible) {
      const tip = (getUi().view === 'fp' ? this.firstPersonView.tip : this.rod.tip).getWorldPosition(this.lineTip);
      const attr = this.line.geometry.attributes.position as THREE.BufferAttribute;
      const lineTension = this.phase === 'reeling'
        ? clamp((this.mg?.fight.tension ?? 0) * (this.bite?.boss ? 1.65 : 1), 0, 1)
        : 0;
      const sag = this.phase === 'reeling' ? lerp(0.38, 0.02, lineTension) : this.phase === 'bite' ? 0.05 : 0.9;
      const lineSurge = this.phase === 'reeling' ? (this.mg?.fight.surge ?? 0) : 0;
      const dx = b.x - tip.x, dz = b.z - tip.z;
      const horizontalLength = Math.hypot(dx, dz) || 1;
      const shake = this.phase === 'reeling'
        ? Math.sin(this.t * 54) * (0.008 + lineTension * 0.025 + lineSurge * 0.035) * (this.bite ? fishFeelScale(this.bite.level, this.bite.z, this.bite.boss) : 1)
        : 0;
      for (let i = 0; i < 12; i++) {
        const k = i / 11;
        const wave = Math.sin(k * Math.PI);
        attr.setXYZ(
          i,
          lerp(tip.x, b.x, k) - dz / horizontalLength * wave * shake,
          lerp(tip.y, b.y, k) - wave * sag + wave * Math.sin(k * Math.PI * 3 + this.t * 54) * shake,
          lerp(tip.z, b.z, k) + dx / horizontalLength * wave * shake,
        );
      }
      attr.needsUpdate = true;
    }
    this.waitingShadow.visible = this.phase === 'waiting' || this.phase === 'escaped';
    if (this.phase !== 'waiting') this.waitRipple = -1;
    else if (this.waitRipple >= 0) {
      this.waitRipple += dt;
      if (this.waitRipple >= 0.85) this.waitRipple = -1;
    }
    const rip = this.bobber.visible && this.phase !== 'casting';
    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      r.visible = rip;
      if (!rip) continue;
      const pulse = this.phase === 'waiting' && this.waitRipple >= 0;
      const pulseAge = this.waitRipple - i * 0.12;
      const k = pulse ? clamp(pulseAge / 0.65, 0, 1) : (this.t * (this.phase === 'waiting' ? 0.45 : 1.3) + i * 0.5) % 1;
      r.position.set(b.x, waterH(b.x, b.z, this.t, this.storm) + 0.04, b.z);
      r.scale.setScalar((pulse ? 0.7 + k * 2.6 : 0.4 + k * 2.6) * (i === 1 ? 0.9 : 1));
      (r.material as THREE.MeshBasicMaterial).opacity = (1 - k) * (pulse ? 0.55 : 0.6);
    }
  }

  // ====================================================================== toplama
  /** Ağaç/kaya zamanlayıcıları ve devrilme/yeniden belirme animasyonu (panel açıkken nokta süreleri işlemez). */
  private updateNodes(dt: number) {
    updateGatherNodes(this.scenery, dt, isPaused(), (kind, at, count, spread, up) => this.burst(kind, at, count, spread, up));
    const target = this.zoneE?.gather;
    if (getUi().mode === 'gather' && (!target || target.node.fall > 0)) this.leaveGather();
  }
  private drawGather(c: CanvasRenderingContext2D, W: number, H: number) {
    const gz = this.zoneE?.gather, ui = getUi();
    if (!gz || ui.mode !== 'gather' || ui.panel || this.phase !== 'idle') return;
    drawGatherOverlay(c, W, H, this.camera, gz.node, gz.kind, getG(), false);
  }

  // ====================================================================== tekne
  private takeFloatingChest() {
    this.sea.takeChest();
    this.keys.clear(); this.held = false;
    openCrateUi('float');
  }
  /** Teknenin bulunduğu ada sularının iskelesi (açık ada); yoksa null. */
  private adaLiman(): { boat: { x: number; z: number }; ad: string } | null {
    const a = adaSuyu(this.boatPos.x, this.boatPos.z); if (!a || !regionUnlocked(getG(), a.region)) return null;
    return { boat: DOCKS[ANA_DOCKS + ADALAR.indexOf(a)].boat, ad: a.name };
  }
  /** Ada suyuna girişte ekipman şartı: tutmuyorsa tekne sınırda durur, ne gerektiği yazılır (dışarı çıkış serbest). */
  private adaKapali(nx: number, nz: number): boolean {
    const a: Ada | null = adaSuyu(nx, nz); if (!a || regionUnlocked(getG(), a.region)) return false;
    if (Math.hypot(nx - a.x, nz - a.z) > Math.hypot(this.boatPos.x - a.x, this.boatPos.z - a.z)) return false;
    if (this.t - this.adaUyariT > 4) { this.adaUyariT = this.t; toast(`🔒 ${a.name}: ${reqText(getG(), a.region)}`); audio.play('error'); }
    return true;
  }
  private tornistan = new Tornistan();
  private tekneP = { x: 0, z: 0, yaw: 0, speed: 0 };
  private kapaliSu = (x: number, z: number) => this.adaKapali(x, z);
  private enterBoat() {
    if (this.stormOn) { toast('⛈️ Fırtına var: tekne fırtına geçene kadar çıkamaz.'); audio.play('error'); return; }
    this.endFishing();
    this.boatMode = true;
    setUi({ mode: 'boat' });
    const { boat: dk, yaw } = DOCKS[this.boatDock]; // tekne en son bağlandığı yanaşma yerinde
    this.boatPos.set(dk.x, WATER_Y + 0.42, dk.z); this.boatYaw = yaw; this.boatSpeed = 0;
    this.vel.set(0, 0);
    this.yaw = yaw; this.targetDist = 11;
    audio.play('horn');
    toast('WASD ile sür. Kıyıdan uzaklaştıkça balık seviyesi artar; durup [E] ile olta at.');
  }
  private inisT = 0;
  private leaveBoat() {
    if (isRemote()) { sendBoatAction('leave'); this.boatSpeed = 0; this.inisT = this.t + 1.2; return; } // yanıt gelene kadar dümen komutu gitmesin
    this.endFishing();
    this.boatMode = false;
    setUi({ mode: 'walk', stormWarn: 0 });
    this.autoReturn = false; this.stormRiskT = 0; this.sea.clear();
    this.boatDock = Math.max(0, dockAt(this.boatPos.x, this.boatPos.z, YANASMA_R));
    { const ld = DOCKS[this.boatDock].land; this.pos.set(ld.x, PIER_Y, ld.z); }
    this.vel.set(0, 0);
    this.targetDist = 6.5;
    audio.play('horn');
    if (stockCount(getG().hold) > 0) this.openPanel('aktarim', { xfer: 'hold' });
  }
  /** Fırtınada oyuncuya dönüş uyarısı verir; bağlantı yokken ceza sayacı durur. */
  private updateStorm(dt: number, boating: boolean) {
    if (isRemote() && !isNetOnline()) return;
    const WARN = 60;
    if (this.stormOn) {
      this.stormT -= dt;
      if (boating && this.stormRiskT > 0) {
        this.stormRiskT = Math.max(0, this.stormRiskT - dt);
        const left = Math.ceil(this.stormRiskT);
        if (left !== getUi().stormWarn) setUi({ stormWarn: left });
        if (this.stormRiskT <= 0) {
          const lostFish = stockCount(getG().hold) > 0;
          if (A.stormLoss() === false) {
            this.stormRiskT = 30;
            setUi({ stormWarn: 30 });
            return;
          }
          this.autoReturn = true; this.autoT = 0;
          setUi({ stormWarn: 0 });
          toast(lostFish ? '🌊 Süre doldu; ambardaki balıklar kayboldu, tekne iskeleye dönüyor.' : '⛈️ Süre doldu; tekne iskeleye dönüyor.');
        }
      }
      if (this.stormT <= 0 && !this.autoReturn) {
        this.stormOn = false; this.stormT = 140 + Math.random() * 160;
        setUi({ storm: false, stormWarn: 0 });
        toast('🌤️ Fırtına geçti.');
      }
      return;
    }
    if (boating && this.region >= 3) {
      this.stormT -= dt;
      const left = Math.ceil(this.stormT);
      if (this.stormT <= WARN && this.stormT > 0) {
        if (getUi().stormWarn === 0) { toast('⛈️ Fırtına geliyor, iskeleye dön!'); audio.play('thunder'); }
        setUi({ stormWarn: left });
      }
      if (this.stormT <= 0) {
        this.stormOn = true; this.stormT = 70; this.stormRiskT = 30;
        this.endFishing();
        toast('⛈️ Fırtına başladı! Tekneyi sürüp 30 sn içinde iskeleye dön.');
        audio.play('thunder');
        setUi({ storm: true, stormWarn: 30 });
      }
    } else if (getUi().stormWarn !== 0) setUi({ stormWarn: 0 });
  }
  /** Hazine kazısı: haritanın noktasında E basılı tutulur. */
  private updateDig(dt: number) {
    const ui = getUi(), z = this.zoneE as Zone | null;
    if (z?.dig !== undefined && ui.mode === 'walk' && !isPaused() && this.keys.has('KeyE')) {
      this.digT += dt;
      if ((this.digSfx -= dt) <= 0) {
        this.digSfx = 0.32; audio.play('dig');
        this.burst(2, this.digV.set(this.pos.x + Math.sin(this.facing) * 0.9, this.pos.y + 0.15, this.pos.z + Math.cos(this.facing) * 0.9), 5, 1.6, 2.2);
      }
      if (this.digT >= DIG_TIME) {
        const si = z.dig; this.digT = 0; this.keys.delete('KeyE');
        if (A.digMap(si)) { audio.play('fanfare'); this.held = false; openCrateUi('treasure'); this.scanZones(); }
      }
    } else if (this.digT > 0 && !(z?.dig !== undefined)) this.digT = 0;
    else if (this.digT > 0 && !this.keys.has('KeyE')) this.digT = Math.max(0, this.digT - dt * 2);
  }
  private emote: { id: EmoteId; t0: number } | null = null;
  private emoteBubbles = new Map<string, THREE.Sprite>();
  playEmote(id: EmoteId) {
    emoteHook.play = (x) => this.playEmote(x as EmoteId);
    const def = emoteDef(id);
    if (!def || getUi().mode !== 'walk' || this.phase !== 'idle') return;
    this.stopEmote();
    this.emote = { id, t0: this.t };
    let b = this.emoteBubbles.get(id);
    if (!b) { b = makeLabel(def.emoji, 1.4); b.userData.label = false; this.emoteBubbles.set(id, b); }
    b.position.set(0, 2.35, 0); this.player.group.add(b);
    setUi({ emote: id, emoteMenu: false });
  }
  private stopEmote() {
    if (!this.emote) return;
    const b = this.emoteBubbles.get(this.emote.id);
    if (b) this.player.group.remove(b);
    this.emote = null;
    this.player.group.rotation.z = 0;
    setUi({ emote: null });
  }
  private crateAt(i: number) {
    const c = pierCrate(PIERS[i]);
    return new THREE.Vector3(c.x, groundH(c.x, c.z) + 0.4, c.z);
  }
  /** Martının konacağı yer: kasadan adanın ortasına doğru 6.5 birim (deterministik). */
  private gullPerch(i: number) {
    const c = this.crateAt(i), d = Math.hypot(c.x, c.z) || 1;
    const x = c.x - (c.x / d) * 6.5, z = c.z - (c.z / d) * 6.5;
    return new THREE.Vector3(x, Math.max(0, groundH(x, z)) + 0.28, z);
  }
  /** Martı olayı: nadiren, oyuncu kasaya yakınken kasadan en düşük seviyeli 1 balığı kapar; ürkütülürse ya da süre dolarsa balık geri döner. */
  private updateGull(dt: number) {
    const g = getG(), ui = getUi();
    this.gull.update(dt, this.t);
    if (g.gull) {
      if (this.gull.state === 'none') this.gull.placePerched(this.gullPerch(g.gull.r));
    } else if (this.gull.state === 'perched') {
      this.gull.leave(this.gullV.set(this.gull.perchedPos.x + 30, 26, this.gull.perchedPos.z + 30).clone());
    }
    if (ui.mode !== 'walk' || isPaused() || this.gull.state !== 'none' || g.gull) return;
    this.gullT -= dt;
    if (this.gullT > 0) return;
    for (let i = 0; i < PIERS.length; i++) {
      const c = this.crateAt(i);
      if (stockCount(g.shore[i]) > 0 && Math.hypot(c.x - this.pos.x, c.z - this.pos.z) < GULL.near) {
        this.gullT = GULL.every[0] + Math.random() * (GULL.every[1] - GULL.every[0]);
        const a = Math.random() * Math.PI * 2;
        this.gull.start(new THREE.Vector3(c.x + Math.sin(a) * 45, 24, c.z + Math.cos(a) * 45), c, this.gullPerch(i), () => {
          const ok = A.gullSteal(i);
          if (ok) { audio.play('gull-screech'); toast('🐦 Bir martı kasadan balık kaptı! Yaklaşıp [E] ile ürkütürsen balık geri gelir (45 sn).'); }
          return !!ok;
        });
        audio.play('gull-screech');
        return;
      }
    }
    this.gullT = GULL.retry;
  }
  private scareGull() {
    if (!A.gullScare()) return;
    const p = this.gull.perchedPos;
    this.burst(0, this.gullV.set(p.x, p.y + 0.3, p.z), 14, 2.4, 2.8);
    this.gull.leave(new THREE.Vector3(p.x + 28, 24, p.z + 28));
    audio.play('gull-screech');
    toast('🐦 Martı ürktü, balığı düşürdü: kovana geri geldi.');
  }
  private updateSea(dt: number) {
    const boating = getUi().mode === 'boat' || this.boatMode;
    this.sea.update(dt, this.t, this.storm, this.boatPos.x, this.boatPos.z, boating && !this.autoReturn, (s) => toast(s));
  }
  private updateBoat(dt: number) {
    const g = getG(), ui = getUi();
    const shared = isRemote() ? getSharedBoat() : null, self = isRemote() ? getSession()?.user.id : undefined;
    const aboard = !!shared && self !== undefined && shared.passengers.includes(self);
    if (shared && aboard && !this.boatMode) { this.boatMode = true; setUi({ mode: 'boat' }); this.targetDist = 11; this.vel.set(0, 0); }
    else if (shared && !aboard && this.boatMode) {
      this.endFishing(); this.boatMode = false; setUi({ mode: 'walk' });
      if (shared.docked) { const ld = DOCKS[Math.max(0, dockAt(shared.position.x, shared.position.z, 9))].land; this.pos.set(ld.x, PIER_Y, ld.z); }
    }
    const boatFigure = (shared?.captain && shared.captain !== self ? getPeer(shared.captain)?.wardrobe?.boatFigure : undefined) ?? g.meta.wardrobeEquipped.boatFigure;
    const lookKey = `${g.boat.name}|${g.boat.paint}|${g.boat.flag}|${boatFigure}`;
    if (g.boat.hull !== this.boatHull || g.boat.lamp !== this.boatLamp || lookKey !== this.boatLookKey) {
      this.boatLookKey = lookKey;
      if (this.boat) {
        this.scene.remove(this.boat);
        disposeObject(this.boat);
      }
      this.boatHull = g.boat.hull; this.boatLamp = g.boat.lamp; this.boatSpot = null;
      this.boat = g.boat.hull > 0 ? makeNamedBoat(g.boat.hull, { name: g.boat.name, paint: g.boat.paint, flag: g.boat.flag }) : null;
      if (this.boat) {
        const bow = boatBow(this.boat);
        const fig = makeBoatFigurehead(boatFigure);
        fig.position.copy(bow).add(this.scratchA.set(0, -0.06, -0.04));
        this.boat.add(fig);
        if (g.boat.lamp >= 1) {
          const pole = new THREE.Group();
          pole.add(cyl(0.03, 0.03, 0.9, PALETTE.wood.lampPost, 0, 0.25, 0, 6), lantern(0, 0.85, 0));
          pole.position.set(0, 0, 0.9);
          pole.userData.mast = true;
          const anchor = new THREE.Object3D(); anchor.position.set(0, 0.9, 0); pole.add(anchor);
          this.boatSpot = makeSpot(0, 0, 0, PALETTE.glow.lampEmissive, 8 + g.boat.lamp * 3, 12 + g.boat.lamp * 4, 1.6);
          this.boatSpot.anchor = anchor;
          this.boat.add(pole);
        }
        this.boatSail = null;
        if (this.boat.userData.sailClipY !== undefined) { // yelkenli tekne: sürerken direk ve yelken görüşü kapatmasın diye küpeşte üstü kesilir
          this.boatSail = this.boat.userData.sailClipY as number;
          (this.boat.userData.sailMesh as THREE.Object3D).traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const mat = (m.material as THREE.Material).clone(); mat.clippingPlanes = [this.sailPlane]; mat.clipShadows = true; m.material = mat; });
          this.renderer.localClippingEnabled = true;
        }
        this.boatCabins = [];
        this.boat.traverse((o) => { const m = o as THREE.Mesh; if (m.userData.cabin) { m.material = (m.material as THREE.Material).clone(); this.boatCabins.push(m); } });
        this.boat.scale.setScalar(1.25); this.scene.add(this.boat);
      }
    }
    if (!this.boat) return;
    const active = ui.mode === 'boat' || this.boatMode;
    const hideMast = active && ui.view === 'fp';
    const hideSail = active && this.boatSail !== null;
    this.boat.children.forEach((c) => { if (c.userData.mast) c.visible = !hideMast && !(hideSail && c.userData.sail); });
    this.sailPlane.constant = hideSail ? this.boat.position.y + this.boatSail! * this.boat.scale.y : 1e6;
    updateBoatLabel(this.boat, this.camera, active);
    for (const o of this.boatCabins) {
      const m = o.material as THREE.Material;
      if (m.transparent !== active) { m.transparent = active; m.opacity = active ? 0.25 : 1; m.depthWrite = !active; m.needsUpdate = true; }
    }
    this.updateStorm(dt, ui.mode === 'boat' || this.boatMode);
    if (shared) {
      const captain = aboard && shared.captain === self && ui.mode === 'boat' && !ui.panel && this.t > this.inisT;
      const di = shared.docked ? dockAt(shared.position.x, shared.position.z, 9) : -1;
      const pose = this.sharedBoatMotion.update(shared, dt, performance.now(), boatSpeed(g), captain, captain ? this.moveInput() : { x: 0, y: 0 }, (x, z) => sendBoatAction('steer', { x, z }),
        { hull: g.boat.hull, dockYaw: di >= 0 ? DOCKS[di].yaw : undefined, kapali: this.kapaliSu });
      this.boatPos.set(pose.x, this.boatPos.y, pose.z); this.boatYaw = pose.yaw; this.boatSpeed = pose.speed;
    } else if (active && ui.mode === 'boat' && (!ui.panel || this.autoReturn)) {
      const max = boatSpeed(g);
      let wantSpeed: number, dYaw: number;
      if (this.autoReturn) {
        // Süre dolduğunda tekne otomatik olarak iskeleye döner.
        const liman = this.adaLiman(); // ada sularındaysa adanın iskelesi de güvenli liman
        if (liman) { this.boatPos.x = liman.boat.x; this.boatPos.z = liman.boat.z; this.autoReturn = false; this.leaveBoat(); toast(`⚓ Tekne ${liman.ad} iskelesine sığındı.`); return; }
        const w = routeTarget(this.boatPos.x, this.boatPos.z);
        const dd = Math.hypot(this.boatPos.x - w.dock.x, this.boatPos.z - w.dock.z); // en yakın (en ucuz yollu) iskele
        dYaw = steerYaw(this.boatYaw, this.boatPos.x, this.boatPos.z, w.x, w.z, dt) - this.boatYaw;
        wantSpeed = max * (w.docking ? clamp(dd / 18, 0.35, 1) : 1) * autoSpeed(this.boatYaw + dYaw, this.boatPos.x, this.boatPos.z, w.x, w.z);
        if (this.tornistan.adim(this.boatPos.x, this.boatPos.z, dt)) wantSpeed = -4;
        this.autoT += dt;
        if (dd < 6 || this.autoT > 150) { this.autoReturn = false; this.leaveBoat(); setUi({ stormWarn: 0 }); toast('⚓ Tekne güvenle iskeleye döndü.'); return; }
        this.boatSpeed += (wantSpeed - this.boatSpeed) * (1 - Math.exp(-0.9 * dt));
      } else {
        const inp = this.moveInput();
        this.boatSpeed += (inp.y * max - this.boatSpeed) * (1 - Math.exp(-0.9 * dt));
        dYaw = -inp.x * dt * 0.9 * clamp(Math.abs(this.boatSpeed) / 3, 0.25, 1);
      }
      const p = this.tekneP; p.x = this.boatPos.x; p.z = this.boatPos.z; p.yaw = this.boatYaw; p.speed = this.boatSpeed;
      tekneAdim(p, dYaw, dt, g.boat.hull, this.autoReturn ? undefined : this.kapaliSu);
      this.boatPos.x = p.x; this.boatPos.z = p.z; this.boatYaw = p.yaw; this.boatSpeed = p.speed;
      setUi({ region: this.region });
    } else if (!active) {
      { const { boat: dk, yaw } = DOCKS[this.boatDock]; this.boatPos.set(dk.x, WATER_Y + 0.42, dk.z); this.boatYaw = yaw; } // bırakıldığı iskelede bağlı kalır
      this.boatSpeed = 0;
    } else this.boatSpeed *= Math.pow(0.2, dt);
    const wy = waterH(this.boatPos.x, this.boatPos.z, this.t, this.storm);
    this.boatPos.y = wy + 0.42;
    const sx = Math.sin(this.boatYaw), cz = Math.cos(this.boatYaw);
    const hBow = waterH(this.boatPos.x + sx * 1.6, this.boatPos.z + cz * 1.6, this.t, this.storm);
    const hStern = waterH(this.boatPos.x - sx * 1.6, this.boatPos.z - cz * 1.6, this.t, this.storm);
    const hRight = waterH(this.boatPos.x + cz * 1.0, this.boatPos.z - sx * 1.0, this.t, this.storm);
    const hLeft = waterH(this.boatPos.x - cz * 1.0, this.boatPos.z + sx * 1.0, this.t, this.storm);
    this.boat.rotation.order = 'YXZ';
    this.boat.position.set(this.boatPos.x, wy + 0.5, this.boatPos.z);
    this.boat.rotation.set(-Math.atan2(hBow - hStern, 3.2) * 0.85, this.boatYaw, Math.atan2(hRight - hLeft, 2.0) * 0.85);
    if (shared && aboard && self !== undefined) {
      const seat = deckSeat(boatStand(this.boat), shared.passengers, self, g.boat.hull);
      if (seat) { this.boat.updateMatrixWorld(true); this.pos.copy(this.boat.localToWorld(this.scratchA.set(seat.x, seat.y, seat.z))); }
    } else if (!shared && active) { const [ox, oy, oz] = boatStand(this.boat).map((v) => v * 1.25); this.pos.set(this.boatPos.x + ox * cz + oz * sx, wy + 0.5 + oy, this.boatPos.z - ox * sx + oz * cz); }
  }

  // ====================================================================== oyuncu ve kamera
  private moveInput(): THREE.Vector2 {
    if (isPaused()) return this.input.set(0, 0);
    const k = this.keys;
    return this.input.set(
      (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) + this.touchInput.x,
      (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) + this.touchInput.y,
    ).clampLength(0, 1);
  }
  private updatePlayer(dt: number) {
    const g = getG(), ui = getUi();
    this.fishingCameraFeedback.updatePlayer(dt);
    const biteKick = this.fishingCameraFeedback.kick;
    if (this.aimAlignT > 0) {
      this.aimAlignT = Math.max(0, this.aimAlignT - dt);
      const progress = 1 - this.aimAlignT / 0.18;
      const ease = progress * progress * (3 - 2 * progress);
      const yawDelta = Math.atan2(Math.sin(this.facing - this.aimFromYaw), Math.cos(this.facing - this.aimFromYaw));
      this.yaw = this.aimFromYaw + yawDelta * ease;
      this.pitch = this.aimFromPitch + (-0.12 - this.aimFromPitch) * ease;
    }
    const inp = this.moveInput();
    const { canMove, maxSp, speed } = this.playerCamera.updateMovement(
      this.getPlayerCameraContext(), dt, inp, ui, this.phase === 'idle',
    );

    const p = this.player, fp = this.viewBlend >= 0.5;
    if (g.meta.hat !== this.hatId) { this.hatId = g.meta.hat; const h = hatDef(g.meta.hat); p.hat.color.setHex(h.color); p.band.color.setHex(h.band); applyLook(p, { hatStyle: h.style }); }
    const ou = g.meta.outfit, lk = `${ou.shirt}|${ou.pants}|${ou.skin}|${ou.hair}|${ou.hairStyle}`;
    if (lk !== this.lookKey) { this.lookKey = lk; applyLook(p, ou); }
    applyWardrobe(p, g.meta.wardrobeEquipped);
    const compId = g.meta.wardrobeEquipped.companion;
    if (compId && this.companion?.id !== compId) {
      this.companion?.dispose();
      this.companion = makeCompanion(compId);
      this.scene.add(this.companion.group);
    } else if (!compId && this.companion) { this.companion.dispose(); this.companion = null; }
    this.companion?.update(dt, this.t, this.pos, this.facing);
    p.group.visible = !fp && ui.mode !== 'cleaning';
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
    const rodTier = Math.min(4, Math.floor((g.rod.lvl - 1) / 10));
    const castArm = this.phase !== 'casting' ? 0 : this.aimT < 0.28
      ? lerp(-1.15 - rodTier * 0.1, -2.25 + rodTier * 0.12, this.aimT / 0.28)
      : lerp(-2.25 + rodTier * 0.12, -0.75 + rodTier * 0.08, (this.aimT - 0.28) / 0.72);
    const leftArm = lerp(-sw * 0.55, -0.9, this.fishingBlend);
    const fishingArm = this.phase === 'casting' ? castArm : this.phase === 'aim' ? aim :
      -1.1 + (this.phase === 'reeling' ? Math.sin(this.t * 24) * 0.06 - 0.25 : 0) - this.swing * 0.9 - biteKick * 0.45;
    const rightArm = lerp(sw - Math.sin(this.swing * Math.PI) * (1.9 + rodTier * 0.14), fishingArm, this.fishingBlend);
    p.armL.rotation.x = leftArm;
    p.armR.rotation.x = rightArm;
    p.elbowL.rotation.x = lerp(0.24 + kneeR * 0.2, 0.48, this.fishingBlend);
    p.elbowR.rotation.x = lerp(0.24 + kneeL * 0.2, 0.56, this.fishingBlend);
    // emote: yürümek, balık tutmak ya da mod değişimi iptal eder
    if (ui.emoteMenu && ui.mode !== 'walk') setUi({ emoteMenu: false });
    if (this.emote) {
      const el = this.t - this.emote.t0, def = emoteDef(this.emote.id);
      if (!def || el > def.dur || ui.mode !== 'walk' || this.moveInput().lengthSq() > 0 || this.phase !== 'idle') this.stopEmote();
      else p.group.position.y += applyEmote(p, this.emote.id, el);
    }
    if (g.meta.rodSkin !== this.rodSkinId) { this.rodSkinId = g.meta.rodSkin; this.rod.setSkin(g.meta.rodSkin); }
    this.rod.setTier(g.rod.lvl, g.rod.selected);
    applyRodWardrobe(this.rod.rod, this.rod.stick, g.meta.wardrobeEquipped.rod);
    if (g.meta.rodSkin !== 'klasik') this.rod.setSkin(g.meta.rodSkin);
    this.rod.rod.visible = fishing;
    const castFlex = this.phase === 'casting' ? Math.sin(Math.max(0, this.aimT - 0.28) / 0.72 * Math.PI) * 0.55 : 0;
    const fight = this.phase === 'reeling' ? this.mg?.fight : null;
    const fishForce = this.bite?.boss ? 1.65 : 1;
    const tension = this.phase === 'bite' ? 0.9 + biteKick * 0.9 : this.phase === 'reeling'
      ? 0.28 + clamp((fight?.tension ?? 0) * fishForce, 0, 1) * 1.25
      : this.phase === 'escaped' ? -Math.max(0, 1 - this.escapeElapsed / 0.22) * 1.4 : castFlex;
    const rodFlex = 0.24 - rodTier * 0.025;
    this.rod.bend.rotation.z = -tension * rodFlex;
    const rodTurn = (fight?.direction ?? 0) * 0.16 * fishForce;
    const castRod = this.phase !== 'casting' ? 0 : this.aimT < 0.28
      ? lerp(-0.15 - rodTier * 0.04, -0.55 - rodTier * 0.08, this.aimT / 0.28)
      : lerp(-0.55 - rodTier * 0.08, 0.2 + rodTier * 0.06, (this.aimT - 0.28) / 0.72);
    this.rod.rod.rotation.x = 1.9 + castRod + (this.phase === 'reeling' ? 0.1 + tension * 0.1 : 0) + biteKick * 0.18;
    this.rod.rod.rotation.z = this.phase === 'reeling' ? rodTurn : 0;
    if (p.group.visible) this.playerSkin?.update(dt, { speed: canMove ? speed : 0, arms: this.swing > 0 ? 1 : 0, fishing: this.fishingBlend, whole: !!this.emote, rod: fishing ? this.rod.rod : undefined });
    this.firstPersonView.update({
      fishing, firstPerson: fp, phase: this.phase, rodLevel: g.rod.lvl, rodId: g.rod.selected, rodSkin: g.meta.rodSkin,
      wardrobeRod: g.meta.wardrobeEquipped.rod,
      aimValue: this.phase === 'aim' ? this.aimValue() : 0, time: this.t,
      walkT: this.walkT, moveBlend: this.moveBlend,
      biteKick, tension, rodTurn, castRod,
    });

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
  private getPlayerCameraContext(): PlayerCameraContext {
    if (!this.cameraContext) {
      const world = this;
      this.cameraContext = {
        camera: this.camera, scenery: this.scenery, village: this.village, events: this.eventVis, player: this.player,
        pos: this.pos, vel: this.vel, camPos: this.camPos, cameraOffset: this.cameraOffset, keys: this.keys,
        get yaw() { return world.yaw; }, set yaw(value) { world.yaw = value; },
        get pitch() { return world.pitch; }, set pitch(value) { world.pitch = value; },
        get facing() { return world.facing; }, set facing(value) { world.facing = value; },
        get walkT() { return world.walkT; }, set walkT(value) { world.walkT = value; },
        get sprintBlend() { return world.sprintBlend; }, set sprintBlend(value) { world.sprintBlend = value; },
        get smoothYaw() { return world.smoothYaw; }, set smoothYaw(value) { world.smoothYaw = value; },
        get smoothPitch() { return world.smoothPitch; }, set smoothPitch(value) { world.smoothPitch = value; },
        get dist() { return world.dist; }, set dist(value) { world.dist = value; },
        get targetDist() { return world.targetDist; }, set targetDist(value) { world.targetDist = value; },
        get camDist() { return world.camDist; }, set camDist(value) { world.camDist = value; },
        get viewBlend() { return world.viewBlend; }, set viewBlend(value) { world.viewBlend = value; },
        get camBlend() { return world.camBlend; }, set camBlend(value) { world.camBlend = value; },
        get boatMode() { return world.boatMode; }, set boatMode(value) { world.boatMode = value; },
        cleaning: this.cleaning,
      };
    }
    return this.cameraContext;
  }
  private updateCamera(dt: number) {
    this.playerCamera.update(this.getPlayerCameraContext(), dt, this.fishingCameraFeedback.fovNarrowing);
    this.fishingCameraFeedback.updateCamera(this.camera, this.t, dt, this.phase, this.viewBlend, this.bobber.position);
    if (this.clampPitchAfterViewTransition && this.viewBlend === 0) {
      this.pitch = clamp(this.pitch, -1.25, 0.35);
      this.clampPitchAfterViewTransition = false;
    }
    if (this.intro) this.updateIntro(dt);
  }

  // ====================================================================== açılış kamerası
  /** Açılış ekranı: kamera denizden kemere ve adaya bakar, yavaşça süzülür. Başla'ya basılınca ('out') oyuncu kamerasına
   *  kesintisiz iner: oyuncu kamerası her kare hesaplanmaya devam ettiği için hedef poz canlıdır, geçiş sonunda zıplama olmaz. */
  private adalar!: Adalar;
  private adaUyariT = 0;
  private intro: { mode: 'title' | 'out'; t: number; last?: number; fromP: THREE.Vector3; fromQ: THREE.Quaternion } | null =
    { mode: 'title', t: 0, fromP: new THREE.Vector3(), fromQ: new THREE.Quaternion() };
  /** Çizilen kare sayısı (açılış ekranı ilk kareler çizilip gölgelendiriciler derlenince Başla'yı açar). */
  frames = 0;
  static readonly INTRO_OUT = 3.4;
  private introPose(t: number, p: THREE.Vector3, q: THREE.Quaternion) {
    // kuzeybatı açığından, su seviyesine yakın: güneş kemerin arkasında kalır; sol taraf başlık yazısına boş
    const look = new THREE.Vector3(16 + Math.sin(t * 0.05) * 3, 11, -130);
    p.set(-46 + Math.sin(t * 0.04) * 7, 5.5 + Math.sin(t * 0.09) * 0.8, -178 + Math.cos(t * 0.04) * 3);
    const m = new THREE.Matrix4().lookAt(p, look, new THREE.Vector3(0, 1, 0));
    q.setFromRotationMatrix(m);
  }
  /** Başla: açılış kamerasından oyuncu kamerasına geçişi başlatır. */
  startIntro() { if (this.intro && this.intro.mode === 'title') { this.intro.mode = 'out'; this.intro.t = 0; this.intro.last = undefined; } }
  /** Açılış kamerası etkin mi (geçiş dahil). */
  get introActive(): boolean { return !!this.intro; }
  private updateIntro(dt: number) {
    const it = this.intro!;
    const now = performance.now() / 1000; // gerçek süre: oyun dt'si yavaş karede 0.05'e kırpılıyor, geçiş uzamasın
    it.t += it.last ? Math.min(0.25, now - it.last) : dt; it.last = now;
    const cam = this.camera;
    if (it.mode === 'title') { this.introPose(it.t + 20, cam.position, cam.quaternion); it.fromP.copy(cam.position); it.fromQ.copy(cam.quaternion); return; }
    const k = Math.min(1, it.t / World.INTRO_OUT);
    if (k >= 1) { this.intro = null; return; }
    const e = k * k * k * (k * (k * 6 - 15) + 10); // smootherstep
    const toP = cam.position.clone(), toQ = cam.quaternion.clone();
    cam.position.lerpVectors(it.fromP, toP, e);
    cam.position.y += Math.sin(Math.PI * e) * 28; // tepelerin ve kemerin üstünden geçsin
    cam.quaternion.slerpQuaternions(it.fromQ, toQ, Math.min(1, e * 1.15));
  }

  // ====================================================================== ortam
  private burst(kind: number, at: THREE.Vector3, n: number, spread: number, up: number) {
    let k = 0;
    for (const f of this.parts[kind]) {
      if (f.life > 0) continue;
      f.life = 0.5 + Math.random() * 0.5; f.m.visible = true; f.m.position.copy(at);
      f.v.set((Math.random() - 0.5) * spread, up * (0.5 + Math.random()), (Math.random() - 0.5) * spread);
      this.activeParts++;
      if (++k >= n) break;
    }
  }
  private float(text: string, color: string, scale = 1) {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    this.floats.push({ x: W / 2 + (Math.random() - 0.5) * 160, y: H * 0.42 + (Math.random() - 0.5) * 40, text, life: 1, color, scale });
    if (this.floats.length > 14) this.floats.shift();
  }
  private flySaleCoins() {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    const p = this.scratchA.set(SLOTS.pazar.x, 1.8, SLOTS.pazar.z).project(this.camera);
    const x = clamp((p.x * 0.5 + 0.5) * W, 24, W - 24);
    const y = clamp((-p.y * 0.5 + 0.5) * H, 24, H - 24);
    for (let i = 0; i < 7; i++) this.coinFlights.push({ x, y, delay: i * 0.045, t: 0, drift: (Math.random() - 0.5) * 46 });
  }
  private drawSaleCoins(c: CanvasRenderingContext2D, dt: number) {
    for (let i = this.coinFlights.length - 1; i >= 0; i--) {
      const coin = this.coinFlights[i];
      coin.delay -= dt;
      if (coin.delay > 0) continue;
      coin.t += dt / 0.62;
      if (coin.t >= 1) { this.coinFlights.splice(i, 1); continue; }
      const ease = 1 - (1 - coin.t) ** 3;
      const x = coin.x + (30 - coin.x) * ease + Math.sin(coin.t * Math.PI) * coin.drift;
      const y = coin.y + (27 - coin.y) * ease - Math.sin(coin.t * Math.PI) * 28;
      c.globalAlpha = Math.min(1, (1 - coin.t) * 2.5);
      c.fillStyle = '#ffc93c'; c.beginPath(); c.arc(x, y, 8 - coin.t * 2, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#fff0a6'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#9b6500'; c.font = '800 10px system-ui'; c.textAlign = 'center'; c.fillText('₵', x, y + 3);
      c.globalAlpha = 1;
    }
  }
  private labels: THREE.Sprite[] = []; private labelT = 0; private labelP = new THREE.Vector3();
  /** Dünya yazıları (bölge/bina/NPC adı): kameraya uzaklık ve sis/fırtınaya göre solar, sisin içinde gizlenir. */
  private fadeLabels(dt: number, fog: THREE.Fog, storm: number) {
    this.labelT -= dt;
    if (this.labelT <= 0) { this.labelT = 2.5; this.labels.length = 0; this.scene.traverse((o) => { if (o.userData.label) this.labels.push(o as THREE.Sprite); }); }
    const a = fog.near * 0.5, b = fog.far * 0.75 * (1 - 0.4 * storm), k = 1 - 0.35 * storm;
    for (const l of this.labels) {
      const d = l.getWorldPosition(this.labelP).distanceTo(this.camera.position);
      const o = (1 - sstep(d, a, Math.max(b, a + 1))) * k;
      l.material.opacity = o; l.material.visible = o > 0.02;
    }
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
    fog.near = lerp(100, 150, D) - dawn * 6 - sunset * 8 - fg * 50; // ada büyüdü: karşı kıyı süt beyazına gömülmesin
    fog.far = lerp(380, 620, D) - dawn * 28 - sunset * 48 - fg * 170;
    this.fadeLabels(dt, fog, st);
    const u = sc.waterU;
    u.uTime.value = this.t; u.uStorm.value = st; u.uDay.value = D; u.uRain.value = rn;
    u.skyCol.value.copy(hor).lerp(zen, 0.35); u.sunCol.value.copy(skySunCol); u.fogCol.value.copy(hor); u.sunDir.value.copy(lightDir);
    u.fogNear.value = lerp(95, 145, D) - dawn * 7 - sunset * 10 - fg * 55; // sahne sisiyle aynı oranda uzak
    u.fogFar.value = lerp(350, 580, D) - dawn * 35 - sunset * 55 - fg * 190;
    u.shallow.value.copy(PAL.shallowNight).lerp(PAL.shallow, D)
      .lerp(PAL.shallowDawn, dawn * 0.6)
      .lerp(PAL.shallowSunset, sunset * 0.75)
      .lerp(PAL.stormWater, st * 0.65);
    u.deep.value.copy(PAL.deepNight).lerp(PAL.deep, D)
      .lerp(PAL.deepDawn, dawn * 0.5)
      .lerp(PAL.deepSunset, sunset * 0.65)
      .lerp(PAL.stormWater, st * 0.55);
    if (g.settings.seasons !== false) { u.shallow.value.multiply(this.seasons.water); u.deep.value.multiply(this.seasons.water); }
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
    windowGlass.emissiveIntensity = 0.2 + night * 0.9;
    if (this.poolHuts !== this.village.hutSpots || this.poolBoat !== this.boatSpot) {
      this.poolHuts = this.village.hutSpots; this.poolBoat = this.boatSpot;
      this.lightPool.setSpots([...sc.lights, ...this.poolHuts, ...(this.boatSpot ? [this.boatSpot] : [])]);
    }
    this.camera.getWorldDirection(this.lightFwd);
    this.lightPool.update(dt, this.camera.position.x + this.lightFwd.x * 10, this.camera.position.z + this.lightFwd.z * 10, night);
    if (this.bloom?.enabled) this.bloom.strength = 0.18 + night * 0.16;

    for (const c of sc.clouds) { c.position.x += dt * (1.2 + st * 6) * ((c.userData.sp as number) ?? 1); if (c.position.x > 420) c.position.x = -420; }
    for (const b of sc.birds) {
      b.g.visible = D > 0.3;
      if (!b.g.visible) continue;
      const a = this.t * b.sp + b.ph;
      b.g.position.set(Math.cos(a) * b.r, b.h + Math.sin(this.t * 0.5 + b.ph) * 1.5, Math.sin(a) * b.r + 10);
      b.g.rotation.y = -a + (b.sp > 0 ? Math.PI : 0);
      const flap = Math.sin(this.t * 6 + b.ph) * 0.55;
      b.wl.rotation.z = flap; b.wr.rotation.z = -flap;
    }
    for (let i = 0; i < sc.shadowFish.length; i++) {
      const s = sc.shadowFish[i];
      const a = this.t * s.sp + s.ph;
      this.shadowFishDummy.position.set(s.cx + Math.cos(a) * s.r, waterLevel(s.cx, s.cz) - 0.25, s.cz + Math.sin(a) * s.r * 0.7);
      this.shadowFishDummy.rotation.set(0, -a + (s.sp > 0 ? -Math.PI / 2 : Math.PI / 2), 0);
      this.shadowFishDummy.updateMatrix();
      sc.shadowFishMesh.setMatrixAt(i, this.shadowFishDummy.matrix);
    }
    if (sc.shadowFish.length > 0) sc.shadowFishMesh.instanceMatrix.needsUpdate = true;
    this.updateNodes(dt);
    if (this.activeParts > 0) {
      for (const pool of this.parts) for (const p of pool) {
        if (p.life <= 0) continue;
        p.life -= dt; p.v.y -= 9 * dt;
        p.m.position.addScaledVector(p.v, dt);
        p.m.rotation.x += dt * 9; p.m.rotation.y += dt * 7;
        if (p.life <= 0) { p.m.visible = false; this.activeParts--; }
      }
    }
    this.seasons.update(g.day, g.settings.seasons !== false, this.camera.position, this.t, 0);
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
    audio.update(dt, Math.max(shore, getUi().mode === 'boat' ? 1 : 0, Math.hypot(this.pos.x - LAKE.x, this.pos.z - LAKE.z) < 18 ? 0.5 : 0, coveD(this.pos.x, this.pos.z) < 14 ? 0.8 : 0), night, st, rn);
  }

  // ====================================================================== 2D kaplama
  private drawOverlay(dt: number) {
    const c = this.octx, ui = getUi();
    const dpr = this.overlay.width / this.overlay.clientWidth || 1;
    const W = this.overlay.clientWidth, H = this.overlay.clientHeight;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    const saleOnPanel = !!ui.panel && this.coinFlights.length > 0;
    this.overlay.style.zIndex = saleOnPanel ? '20' : '';
    this.overlay.style.pointerEvents = saleOnPanel ? 'none' : '';
    this.drawSaleCoins(c, dt);
    if (saleOnPanel) return;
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
    this.cleaning.draw(c, W, H, this.camera);
    this.drawGather(c, W, H);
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
    drawMinigameResult(c, W, H);
  }
  private mapCache: { key: string; cv: HTMLCanvasElement } | null = null;
  /** Harita zemini: gerçek yükseklik haritasından (groundH) kıyı, sığlık, teras, dağ, göl/dere, kemer ve deniz kayaları; kuzeybatıdan ışıklı kabartma. */
  private mapGround(n: number, span: number, ox: number, oz: number): HTMLCanvasElement {
    const cv = document.createElement('canvas'); cv.width = cv.height = n;
    const c = cv.getContext('2d')!, im = c.createImageData(n, n), st = (span * 2) / n, H = new Float32Array((n + 1) * (n + 1));
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) H[j * (n + 1) + i] = groundH(ox - span + (i + 0.5) * st, oz - span + (j + 0.5) * st);
    const mix = (a: number[], b: number[], t: number) => { const q = clamp(t, 0, 1); return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q]; };
    const deep = [38, 104, 150], shoal = [126, 205, 214], sand = [239, 217, 160], low = [140, 196, 98], high = [92, 148, 78], rock = [150, 142, 132], peak = [196, 190, 182];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * (n + 1) + i, h = H[k], x = ox - span + (i + 0.5) * st, z = oz - span + (j + 0.5) * st, w = waterLevel(x, z);
      let col: number[];
      const kx = KEMER_B[0] - KEMER_A[0], kz = KEMER_B[1] - KEMER_A[1], kt = clamp(((x - KEMER_A[0]) * kx + (z - KEMER_A[1]) * kz) / (kx * kx + kz * kz), 0, 1);
      const kd = Math.hypot(x - KEMER_A[0] - kx * kt, z - KEMER_A[1] - kz * kt); // kemerin sırtı yükseklik haritasında yok, üstten çizilir
      if (kd < 6 && h < 10) col = kd < 4 ? high : rock;
      else if (seaRockAt(x, z)) col = rock;
      else if (h > w && adaAt(x, z)) col = adaAt(x, z)!.renk;
      else if (h < w) col = mix(shoal, deep, (w - h) / 2.6);
      else {
        const gx = (H[k + 1] - h) / st, gz = (H[k + n + 1] - h) / st, sl = Math.hypot(gx, gz);
        col = coastSd(x, z) < 3.4 ? sand : mix(low, high, (h - 1.1) / 22);
        col = mix(col, h > 26 ? peak : rock, (sl - 0.7) / 0.6); // dik yüz: taş
        const sh = clamp(1 + (gx + gz) * 0.22, 0.68, 1.2); // kuzeybatı ışığı
        col = [col[0] * sh, col[1] * sh, col[2] * sh];
      }
      const o = (j * n + i) * 4; im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = 255;
    }
    c.putImageData(im, 0, 0); return cv;
  }
  /** Haritanın durağan katmanı (kıyı, su, yol, ray, bina); anahtar değişmedikçe bir kez çizilir. */
  private buildMapLayer(boat: boolean, span: number, R: number, dpr: number, g: ReturnType<typeof getG>, ox: number, oz: number): HTMLCanvasElement {
    const build = g.build, open = [0, 1, 2, 3, 4].map((r) => regionUnlocked(g, r));
    const cv = document.createElement('canvas');
    cv.width = cv.height = Math.ceil(R * 2 * dpr);
    const c = cv.getContext('2d')!;
    c.scale(dpr, dpr);
    const k = R / span, X = (x: number) => R + (x - ox) * k, Y = (z: number) => R + (z - oz) * k;
    const line = (pts: [number, number][]) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])))); c.stroke(); };
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.drawImage(this.mapGround(cv.width, span, ox, oz), 0, 0, R * 2, R * 2);
    if (boat) {
      c.lineWidth = 1; c.setLineDash(MAP_DASH);
      const ring = (b: number) => { c.beginPath(); for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2, rr = b + islandGrow(a); i ? c.lineTo(X(Math.cos(a) * rr), Y(Math.sin(a) * rr)) : c.moveTo(X(Math.cos(a) * rr), Y(Math.sin(a) * rr)); } c.stroke(); };
      if (open[3]) { c.strokeStyle = 'rgba(255,255,255,0.35)'; ring(BOAT.band4); }
      if (open[4]) { c.strokeStyle = 'rgba(255,201,60,0.5)'; ring(BOAT.band5); }
      c.setLineDash([]);
    }
    // yollar
    c.strokeStyle = '#d6b27c'; c.lineCap = 'butt';
    const kb = build.kulube ?? 0, has = (id: string) => ((build as Record<string, number>)[id] ?? 0) > 0;
    const roadOn = (id: string) => {
      if (id === 'muze-yol') return has('muze');
      if (id === 'bicakci-yol') return has('bicakci');
      if (id === 'olta-yol') return has('oltaAtolyesi');
      if (id === 'ray-yol') return has('rayAtolyesi');
      if (id === 'lonca-yol') return has('lonca');
      if (id === 'gol-yol') return open[1];
      if (id.startsWith('koy-yol')) return open[2];
      if (id === 'tas-ocagi') return has('tasOcagi');
      if (id === 'tersane-yol') return has('tersane');
      if (id === 'fener') return has('denizFeneri');
      if (id.startsWith('oduncu-')) return has('oduncuKampi');
      if (id.startsWith('kulube2-')) return kb > 7;
      if (id.startsWith('kulube-') && id !== 'kulube-sokak') { const i = KULUBE_SLOTS.slice(0, 7).findIndex((q) => q.x === +id.slice(7)); return i < kb; }
      return true;
    };
    for (const r of ROADS) { if (!roadOn(r[0])) continue; c.lineWidth = Math.max(1.8, r[5] * k * 1.1); line([[r[1], r[2]], [r[3], r[4]]]); }
    c.lineCap = 'round';
    // raylar: ince kesikli koyu kahve
    c.strokeStyle = '#5b3a22'; c.lineWidth = 1; c.setLineDash([3, 2]);
    RAIL_PATHS.forEach((r, i) => { if (g.rail.lines[i]) line(r); });
    if (g.rail.market) line(MARKET_PATH);
    c.setLineDash([]);
    // iskeleler
    c.strokeStyle = '#a9743f'; c.lineWidth = Math.max(2, 2.6 * k * 1.2);
    c.lineCap = 'butt';
    for (const p of PIERS) if (open[p.region]) line([[p.x, p.z], [p.x + p.dx * p.len, p.z + p.dz * p.len]]);
    c.lineCap = 'round';
    // binalar: yalnız kurulu olanlar
    const box = (x: number, z: number, col: string) => {
      const s = 6;
      c.fillStyle = col; c.strokeStyle = 'rgba(40,30,20,0.75)'; c.lineWidth = 1;
      c.beginPath(); c.roundRect(X(x) - s / 2, Y(z) - s / 2, s, s, 1.8); c.fill(); c.stroke();
    };
    for (const [id, sl] of Object.entries(SLOTS)) if (has(id)) box(sl.x, sl.z, id === 'pazar' ? '#ffc93c' : id === 'balikhane' ? '#f4f0e6' : '#d9825b');
    KULUBE_SLOTS.forEach((sl, i) => { if (i < kb) box(sl.x, sl.z, '#c98c5a'); });
    // kaynak alanları (koru ve taşlık oyun başından erişilebilir)
    for (const [s, col] of [[SPOT.koru, '#2f7a45'], [SPOT.taslik, '#8d9498']] as const) {
      c.fillStyle = col; c.globalAlpha = 0.6; c.beginPath(); c.arc(X(s.x), Y(s.z), s.r * k, 0, 7); c.fill(); c.globalAlpha = 1;
    }
    // balık noktaları: iskele ucunda küçük açık disk
    for (const p of PIERS) if (open[p.region]) { const e = pierEnd(p); c.fillStyle = '#ffe9a8'; c.strokeStyle = 'rgba(10,30,45,0.85)'; c.lineWidth = 1; c.beginPath(); c.arc(X(e.x + p.dx * 2), Y(e.z + p.dz * 2), 2.6, 0, 7); c.fill(); c.stroke(); }
    return cv;
  }
  private drawMap(c: CanvasRenderingContext2D, W: number, H: number) {
    const boat = getUi().mode === 'boat' || this.boatMode;
    const R = 62, cx = W - R - 16, cy = H - R - 44;
    const kara = boat ? null : adaAt(this.pos.x, this.pos.z), ox = kara?.x ?? 0, oz = kara?.z ?? 0; // yeni adada yürürken harita o adaya ortalanır
    const span = boat ? Math.max(120, Math.min(760, Math.hypot(this.boatPos.x, this.boatPos.z) * 1.25 + 60)) : kara ? 100 : ISLAND_SPAN;
    const spanQ = boat ? Math.ceil(span / 40) * 40 : span; // sürekli değişen kapsamı kademelendir
    const me = boat ? this.boatPos : this.pos;
    const g = getG();
    const dpr = this.overlay.width / this.overlay.clientWidth || 1;
    const key = `${boat}|${kara?.id ?? ''}|${spanQ}|${dpr}|${Object.values(g.build).join(',')}|${[0, 1, 2, 3, 4].map((r) => +regionUnlocked(g, r)).join('')}|${g.rail.lines.map(Number).join('')}${+g.rail.market}`;
    if (!this.mapCache || this.mapCache.key !== key) this.mapCache = { key, cv: this.buildMapLayer(boat, spanQ, R, dpr, g, ox, oz) };
    const kq = R / spanQ;
    c.save();
    c.beginPath(); c.arc(cx, cy, R, 0, 7); c.clip();
    c.drawImage(this.mapCache.cv, cx - R, cy - R, R * 2, R * 2);
    // oyuncu oku. Harita: ekran = (cx + x*k, cy + z*k) (başlangıç görünümü: -z yukarı, +x sağ). İleri = (sin a, cos a) -> ekranda (sin a, cos a);
    // yukarı bakan ok için rotate(t) yönü (sin t, -cos t) verir => t = π - a.
    const a = boat ? this.boatYaw : this.facing;
    c.translate(cx + (me.x - ox) * kq, cy + (me.z - oz) * kq); c.rotate(Math.PI - a);
    c.fillStyle = '#ff5a3c'; c.strokeStyle = '#fff'; c.lineWidth = 1.4; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(0, -7.5); c.lineTo(5.5, 6); c.lineTo(0, 3); c.lineTo(-5.5, 6); c.closePath(); c.fill(); c.stroke();
    c.restore();
    if (boat) for (const a of ADALAR) { // adaların yönü: harita dışındaysa kenarda ok başı, içindeyse nokta; kilitliyse soluk
      const d = Math.hypot(a.x, a.z) * kq, k = d > R - 7 ? (R - 7) / d : 1, x = cx + a.x * kq * k, y = cy + a.z * kq * k;
      c.globalAlpha = regionUnlocked(g, a.region) ? 1 : 0.5; c.fillStyle = `rgb(${a.renk.join(',')})`; c.strokeStyle = 'rgba(10,30,45,0.9)'; c.lineWidth = 1.3;
      c.beginPath();
      if (k < 1) { const u = Math.atan2(a.z, a.x); c.moveTo(x + Math.cos(u) * 6, y + Math.sin(u) * 6); c.lineTo(x + Math.cos(u + 2.4) * 5, y + Math.sin(u + 2.4) * 5); c.lineTo(x + Math.cos(u - 2.4) * 5, y + Math.sin(u - 2.4) * 5); c.closePath(); } else c.arc(x, y, 3, 0, 7);
      c.fill(); c.stroke(); c.globalAlpha = 1;
    }
    if (!boat && g.event) {
      const d = eventDef(g.event.id);
      if (d && !g.event.done) {
        const x = cx + (eventPos(d.id)[0] - ox) * kq, y = cy + (eventPos(d.id)[1] - oz) * kq, pulse = 0.5 + 0.5 * Math.sin(this.t * 4);
        c.save(); c.beginPath(); c.arc(cx, cy, R, 0, 7); c.clip();
        c.fillStyle = `rgba(255,201,60,${0.5 + pulse * 0.5})`; c.strokeStyle = '#fff'; c.lineWidth = 1.5;
        c.beginPath(); c.arc(x, y, 5 + pulse * 1.5, 0, 7); c.fill(); c.stroke(); c.restore();
      }
    }
    if (!boat && getG().gull && this.gull.state === 'perched') {
      const x = cx + (this.gull.perchedPos.x - ox) * kq, y = cy + (this.gull.perchedPos.z - oz) * kq;
      c.save(); c.beginPath(); c.arc(cx, cy, R, 0, 7); c.clip();
      c.fillStyle = '#fff'; c.strokeStyle = '#4a90e2'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); c.stroke(); c.restore();
    }
    if (!boat && g.maps.length) {
      c.save(); c.beginPath(); c.arc(cx, cy, R, 0, 7); c.clip();
      c.strokeStyle = '#ff3b30'; c.lineWidth = 2.6; c.lineCap = 'round';
      for (const si of g.maps) {
        const [mx, mz] = DIG_SPOTS[si], x = cx + (mx - ox) * kq, y = cy + (mz - oz) * kq, s = 4.5;
        c.beginPath(); c.moveTo(x - s, y - s); c.lineTo(x + s, y + s); c.moveTo(x + s, y - s); c.lineTo(x - s, y + s); c.stroke();
      }
      c.restore();
    }
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
  }

  private boyW = -1; private boyH = -1; private boyD = -1; // son ölçülen tuval boyu: yalnız değişince yeniden kurulur
  private resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.boyW = this.canvas.clientWidth; this.boyH = this.canvas.clientHeight; this.boyD = window.devicePixelRatio;
    const gfx = getG().settings.gfx;
    const ui = Math.min(window.devicePixelRatio, gfx === 0 ? 1 : 1.5); // üst sınır 1.5 (4K/retina'da piksel yükünü sınırlar)
    // Çizim çözünürlüğü: ayar başına piksel bütçesi (büyük/retina ekranda ekran kartı piksel doldurmada boğuluyordu) ve
    // kare hızına göre kendiliğinden ayarlanan ölçek (adaptRes). Tuval CSS boyutunda kalır, tarayıcı büyütür.
    const budget = [0.9e6, 1.6e6, 3.2e6][gfx] ?? 1.6e6;
    const dpr = Math.max(0.35, Math.min(ui, Math.sqrt(budget / Math.max(1, w * h))) * this.renderScale);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.overlay.width = w * ui; this.overlay.height = h * ui;
  }

  /** Çizim ölçeği (0.6–1): kare süresi ~2 sn ortalamada 35 fps altına düşerse kademeli küçülür, 56 fps üstünde geri büyür. Kare çizilmeden önce
   *  çağrılmalı: tuval boyu değişince içeriği silinir, çizimden sonra değişirse o kare boş görünür (ekran gidip gelir). */
  private renderScale = 1;
  private resT = 0; private resN = 0; private buyumeKilit = 0;
  private adaptRes(elapsed: number) {
    if (elapsed > 0.5) return; // sekme arka plandaydı: ölçme
    this.resT += elapsed; this.resN++; this.buyumeKilit -= elapsed;
    if (this.resT < 2) return;
    const avg = this.resT / this.resN; this.resT = 0; this.resN = 0;
    let s = this.renderScale;
    if (avg > 1 / 35 && s > 0.6) { s = Math.max(0.6, s - 0.1); this.buyumeKilit = 45; } // küçüldüyse bir süre büyümesin: iki ölçek arasında gidip gelmesin
    else if (avg < 1 / 56 && s < 1 && this.buyumeKilit <= 0) { s = Math.min(1, s + 0.1); this.buyumeKilit = 8; }
    if (Math.abs(s - this.renderScale) > 1e-3) { this.renderScale = s; this.resize(); }
  }

  /** Ekran kartı kuyruğu: çizilmesi bitmemiş kare sayısı 2'yi bulunca yeni kare beklenir. Yoksa tarayıcı kareleri biriktirip
   *  sonra uzun süre duruyor (10 hızlı kare, ardından ~200 ms donma); böyle kareler eşit aralıkla gelir. */
  private cit: WebGLSync[] = [];
  private kuyrukDolu(): boolean {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    while (this.cit.length) {
      const s = gl.clientWaitSync(this.cit[0], 0, 0); if (s === gl.TIMEOUT_EXPIRED) break;
      gl.deleteSync(this.cit.shift()!);
    }
    return this.cit.length >= 2;
  }
  /** Yeni kurulan nesnenin gölgelendiricilerini ve köşe verisini şimdiden hazırlar: oyuncu yanına varınca kare takılmasın. */
  private hazirla = (o: THREE.Object3D) => {
    const kirp: THREE.Object3D[] = [], v = o.visible; o.visible = true; o.traverse((c) => { if (c.frustumCulled) { c.frustumCulled = false; kirp.push(c); } });
    const h = this.renderer.getRenderTarget(); this.renderer.setRenderTarget(this.composer.readBuffer);
    this.renderer.compile(o, this.camera, this.scene); this.renderer.setRenderTarget(h);
    requestAnimationFrame(() => { for (const c of kirp) c.frustumCulled = true; o.visible = v; }); // bir kare kırpılmadan çizilir: tamponlar yüklenir
  };
  private loop = (now: number) => {
    try {
      if (this.cit.length && now - this.last < 400 && this.kuyrukDolu()) { this.raf = requestAnimationFrame(this.loop); return; }
      const elapsed = Math.max(0, (now - this.last) / 1000);
      const dt = Math.min(0.05, elapsed) * this.speedup;
      const economyDt = Math.min(1, elapsed) * this.speedup;
      this.last = now;
      this.t += dt;
      const p0 = performance.now();
      this.monitor.begin();
      if (this.canvas.clientWidth !== this.boyW || this.canvas.clientHeight !== this.boyH || window.devicePixelRatio !== this.boyD) this.resize();
      this.adaptRes(elapsed);
      const g = getG();
      if (g !== this.gameState) this.resetForGame(g);

      if (isPaused()) {
        this.keys.clear(); this.held = false; this.dragging = false; this.tap = false; this.dir = 0;
        this.touchInput.set(0, 0);
        if (document.pointerLockElement) this.unlock();
      }
      if (!isRemote()) tick(g, economyDt, undefined, getUi().mode === 'cleaning');
      else if (g.workerAssist.left > 0) {
        g.workerAssist.left = Math.max(0, g.workerAssist.left - economyDt);
        if (g.workerAssist.left === 0) g.workerAssist.kind = null;
      }
      this.syncT -= dt; this.bumpT -= dt;
      if (this.syncT <= 0) { this.syncT = 0.4; this.village.sync(g); }
      if (this.bumpT <= 0) { this.bumpT = 0.33; bump(); }

      feedbackCtx.x = this.pos.x; feedbackCtx.z = this.pos.z; feedbackCtx.phase = this.phase;
      this.updateBoat(dt);
      this.updateSea(dt);
      this.eventVis.sync(g, this.t, 1 - this.day);
      this.updateGull(dt);
      this.updateDig(dt);
      this.updatePlayer(dt);
      if (isRemote()) (this.peers ??= new Peers(this.scene)).update(now, dt, this.pos, this.player.group.rotation.y, this.boat, getSharedBoat(), g.boat.hull);
      this.updateFishing(dt);
      this.waterEffects.update(dt, this.t, this.storm);
      if (getUi().mode === 'cleaning') this.cleaning.update(dt, this.t, this.held);
      this.village.update(dt, this.t, g.flow, this.pos.x, this.pos.z);
      this.regionMarkers.update(g, this.t);
      const gui = getUi();
      this.guideArrow.update(this.t, g, {
        started: gui.started,
        panelOpen: !!gui.panel,
        mode: gui.mode,
        trees: this.scenery.trees,
        playerPos: this.pos,
        cameraPos: this.camera.position,
      });
      this.village.updateLabels(g, this.pos.x, this.pos.z);
      this.updateCamera(dt); this.frames++; this.adalar.update(this.camera.position, this.t, this.frames, this.hazirla);
      if (this.frames === 120) { const h = this.renderer.getRenderTarget(); this.renderer.setRenderTarget(this.composer.readBuffer); this.renderer.compile(this.scene, this.camera); this.renderer.setRenderTarget(h); } // açılışta görünmeyen malzemeler de derlensin
      if (this.frames % 6 === 0) this.scenery.araziLod(this.camera.position.x, this.camera.position.z);
      this.updateEnv(dt);
      this.tap = false; this.dir = 0;

      const p1 = performance.now();
      if (this.ao) this.ao.enabled = g.settings.gfx === 2 && !this.boatMode; // denizde fark edilmiyor, kare süresinin üçte birini alıyordu
      this.composer.render();
      { const gl = this.renderer.getContext() as WebGL2RenderingContext, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (s) { this.cit.push(s); gl.flush(); if (this.cit.length > 6) gl.deleteSync(this.cit.shift()!); } }
      this.drawOverlay(dt);
      this.perf[0] = p1 - p0;
      this.perf[1] = performance.now() - p1;
      this.monitor.end(elapsed, this.perf, g.settings.gfx);
      this.raf = requestAnimationFrame(this.loop);
    } catch (error) {
      this.raf = 0;
      this.onError(error);
    }
  };

  /** Test ve hata ayıklama için. */
  debug = {
    teleport: (x: number, z: number, yaw = 0) => { this.pos.set(x, Math.max(0, groundH(x, z)), z); this.vel.set(0, 0); this.camPos.copy(this.pos); this.yaw = yaw; this.smoothYaw = yaw; this.facing = yaw; },
    phase: () => this.phase,
    aim: () => ({ x: this.fishDir.x, z: this.fishDir.z, yaw: this.yaw }),
    game: () => this.mg?.name ?? null,
    win: () => { if (this.mg) this.mg.done = 'win'; },
    skip: () => { this.timer = 0; },
    perf: () => this.perf,
    metrics: () => this.monitor.getSnapshot(),
    speed: (k: number) => { this.speedup = k; },
    region: (r: number) => { this.region = r; },
    setHeld: (h: boolean) => { this.held = h; },
    time: (f: number) => { getG().day.t = f * DAY_LENGTH; },
    event: (id: 'tuccar' | 'festival' | 'sise' | 'misafir') => { getG().event = { id, left: 600, offers: [], done: false }; },
    storm: (on: boolean) => { this.stormOn = on; },
    weather: (w: Weather) => { this.weather = w; this.stormOn = w === 'storm'; this.weatherT = 60; setUi({ weather: w, storm: this.stormOn }); },
    boat: (x: number, z: number) => { this.boatPos.x = x; this.boatPos.z = z; },
    sizes: () => SIZES.length,
    gatherTimes: () => this.gatherTimes,
  };
}
