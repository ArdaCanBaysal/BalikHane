// İstemciden gelebilecek komutların beyaz listesi ve argüman doğrulaması.
// Listede olmayan hiçbir ad çalıştırılmaz; argümanlar act.*'a ancak buradan geçtikten sonra gider.
import { AGAC } from '../src/data/agac';
import { BAITS, BUILDING_BY_ID, MASTERY, MAX_LEVEL, RODS, SIZES, TALENTS, type BuildingId } from '../src/data/balance';
import { WARDROBE_CATEGORIES, type WardrobeCategory } from '../src/data/cosmetics';
import { QUIRKS } from '../src/data/quirks';
import { act } from '../src/game/actions';
import { BUILD_IDS, WORKER_TASKS, pk, type Game, type NpcClass } from '../src/game/state';

type Check = (v: unknown) => unknown;
const BAD = Symbol('bad');
const int = (lo: number, hi: number): Check => (v) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : BAD);
const num = (lo: number, hi: number): Check => (v) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : BAD);
const bool: Check = (v) => (typeof v === 'boolean' ? v : BAD);
const oneOf = (...xs: readonly (string | number)[]): Check => (v) => (xs.includes(v as string) ? v : BAD);
/** İsteğe bağlı argüman. JSON dizilerinde undefined null olarak gelir. */
const opt = (c: Check): Check => (v) => (v === undefined || v === null ? undefined : c(v));
const stockKey: Check = (v) => (typeof v === 'string' && /^\d{1,3}\|[0-3]\|[rst]\|(?:\d|1[0-5])$/.test(v) && pk(v).level >= 1 && pk(v).level <= MAX_LEVEL ? v : BAD);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const id = int(0, Number.MAX_SAFE_INTEGER);
const cls = oneOf('fisher', 'cleaner', 'porter', 'seller', 'worker');
const stockName = oneOf('kova', 'hold', 'queue', 'cleanOut', 'market', 'shore0', 'shore1', 'shore2', 'shore3', 'shore4');
const rodId = oneOf(...RODS.map((r) => r.id));
const baitId = oneOf(...BAITS.map((b) => b.id));
const step = oneOf(-1, 1);

const catchArg: Check = (v) => {
  if (!isRecord(v)) return BAD;
  const c = { level: int(1, MAX_LEVEL)(v.level), z: int(0, SIZES.length - 1)(v.z), clean: bool(v.clean), off: num(-1e6, 1e6)(v.off), toHold: bool(v.toHold), q: opt(int(0, QUIRKS.length))(v.q) };
  return Object.values(c).includes(BAD) ? BAD : c;
};
const ruleArg: Check = (v) => {
  if (!isRecord(v)) return BAD;
  const fields: Record<string, Check> = { rawBelow: int(1, MAX_LEVEL), normalRaw: bool, npcToMarket: bool };
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v)) {
    if (!Object.prototype.hasOwnProperty.call(fields, k) || fields[k](x) === BAD) return BAD;
    out[k] = x;
  }
  return out;
};

/** Her komut için sırayla argüman doğrulayıcıları. */
const SPEC: Record<keyof typeof act, Check[]> = {
  catchFish: [catchArg], escaped: [], weird: [],
  cleanDone: [oneOf('kova', 'queue'), stockKey, bool, bool], combo: [int(0, 1e6)],
  sell: [oneOf('kova', 'market'), opt(stockKey), opt(bool)],
  // act.transfer'in fonksiyon argümanı JSON ile gelemez: 4. argüman isimli filtredir ('raw').
  transfer: [stockName, stockName, opt(stockKey), opt(oneOf('raw'))],
  deliver: [id], acceptContract: [id], cancelContract: [], claimContract: [],
  buyRod: [oneOf('lvl', 'reel', 'line', 'luck')], selectRod: [rodId], buyRodModel: [rodId],
  selectBait: [baitId], buyBait: [baitId], consumeBait: [], buyBucket: [],
  buyKnife: [oneOf('lvl', 'crit', 'auto', 'tool')], buyBench: [], buyQueue: [],
  // 2. argüman (bina tanımı) istemciden alınmaz, sunucu kendi tablosundan koyar.
  build: [oneOf(...BUILD_IDS)],
  gather: [oneOf('wood', 'stone'), opt(int(1, 1000))], workWith: [oneOf('wood', 'stone')], buyMat: [oneOf('wood', 'stone', 'iron'), int(1, 10_000)],
  buyMastery: [oneOf(...MASTERY.map((m) => m.id))],
  donate: [int(1, MAX_LEVEL)],
  hire: [cls], renameNpc: [cls, int(0, 999), (v) => (typeof v === 'string' && v.length <= 64 ? v : BAD)], setWorkerPolicy: [oneOf('least', ...WORKER_TASKS)],
  furnaceStart: [opt(bool)], furnaceCollect: [],
  classUp: [cls, oneOf('mastery', 'speed', 'bucket', 'cap', 'haggle')],
  assignFisher: [int(0, 4), step], unassignJob: [cls], assignJob: [cls], assignWorker: [oneOf(...WORKER_TASKS), step],
  buyCart: [], buyLine: [int(0, 4)], buyRailExtra: [oneOf('market', 'sorter')], railUp: [oneOf('wagons', 'speed', 'cap')],
  buyMachine: [], machineUp: [], machineSpeedUp: [],
  upgradeHuts: [],
  setPeelMode: [oneOf('both', 'npc', 'machine')], setRule: [ruleArg],
  buyHull: [], boatUp: [oneOf('motor', 'lamp', 'winch')], buyNpcBoat: [],
  buyTalent: [oneOf(...TALENTS.map((t) => t.id))], migrate: [],
  agacAc: [oneOf(...AGAC.map((d) => d.id))], agacTak: [oneOf(...AGAC.map((d) => d.id))], agacDagit: [],
  setHat: [(v) => (typeof v === 'string' && v.length <= 64 ? v : BAD)],
  setWardrobeItem: [oneOf(...WARDROBE_CATEGORIES), (v) => (typeof v === 'string' && v.length <= 64 ? v : BAD)],
  setOutfit: [(v) => {
    if (!isRecord(v)) return BAD;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) {
      if (k === 'hairStyle') { if (int(0, 3)(x) === BAD) return BAD; } else if (!['shirt', 'pants', 'hair', 'skin'].includes(k) || int(0, 0xffffff)(x) === BAD) return BAD;
      out[k] = x;
    }
    return out;
  }],
  setBoatLook: [(v) => {
    if (!isRecord(v)) return BAD;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) {
      if (!['name', 'paint', 'flag'].includes(k) || typeof x !== 'string' || x.length > 64) return BAD;
      out[k] = x;
    }
    return out;
  }],
  digMap: [int(0, 63)], buyOffer: [int(0, 7)], claimEvent: [], gullSteal: [int(0, 2)], gullScare: [],
  openCrate: [oneOf('float', 'treasure', 'event', 'boss', 'gift'), int(0, 2147483647)],
  setRodSkin: [(v) => (typeof v === 'string' && v.length <= 64 ? v : BAD)], stormLoss: [],
};

/** classUp: her sınıfın gerçekten sahip olduğu yükseltmeler. */
const CLASS_STATS: Record<NpcClass, string[]> = {
  fisher: ['mastery', 'speed', 'bucket'], cleaner: ['mastery', 'speed'], porter: ['speed', 'cap'], seller: ['speed', 'haggle'], worker: ['speed'],
};

export type Parsed = { name: keyof typeof act; args: unknown[] };
export function parseCommand(name: unknown, rawArgs: unknown): Parsed | null {
  if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(SPEC, name)) return null;
  const spec = SPEC[name as keyof typeof act];
  const input = rawArgs ?? [];
  if (!Array.isArray(input) || input.length > spec.length) return null;
  const args = spec.map((check, i) => check(input[i]));
  if (args.includes(BAD)) return null;
  if (name === 'classUp' && !CLASS_STATS[args[0] as NpcClass].includes(args[1] as string)) return null;
  return { name: name as keyof typeof act, args };
}

/** Doğrulanmış komutu g üzerinde uygular (migrate hariç: o yeni nesne döndürür, sim.ts ele alır). */
export function runCommand(g: Game, c: Parsed): unknown {
  const fns = act as unknown as Record<string, (g: Game, ...a: unknown[]) => unknown>;
  if (c.name === 'build') return act.build(g, c.args[0] as BuildingId, BUILDING_BY_ID[c.args[0] as BuildingId]);
  if (c.name === 'setWardrobeItem') {
    const category = c.args[0] as WardrobeCategory;
    if (!g.meta.wardrobe[category]?.includes(c.args[1] as string)) return false;
  }
  if (c.name === 'setHat' && !g.meta.hats.includes(c.args[0] as string)) return false;
  if (c.name === 'setRodSkin' && !g.meta.rodSkins.includes(c.args[0] as string)) return false;
  if (c.name === 'setBoatLook') {
    const look = c.args[0] as { paint?: string; flag?: string };
    if (look.paint !== undefined && !g.meta.boatPaints.includes(look.paint)) return false;
    if (look.flag !== undefined && !g.meta.boatFlags.includes(look.flag)) return false;
  }
  if (c.name === 'transfer') {
    const filter = c.args[3] === 'raw' ? (k: string) => pk(k).k === 'r' : undefined;
    return fns.transfer(g, c.args[0], c.args[1], c.args[2], filter);
  }
  return fns[c.name](g, ...c.args);
}
