// Saf analiz: "sıradaki hedefler" ve neden alınamadıkları. Telemetri (tarayıcı) ile tools/save-analiz.ts ortak kullanır.
// Yalnızca okur; durumu değiştirmez, fiyat/oran tanımlamaz.
import { BOAT, BUILDINGS, COST, RAIL, SUB_MAX, type Mats } from '../data/balance';
import { REGIONS } from '../data/fish';
import {
  benchCost, benchSlots, buildBlocks, buildCost, classCap, fmt, hireBlocks, hireMats, knifeCap, knifeCost, lineCost, luckCap, marketBudget,
  payBlocks, pw, regionUnlocked, rodCap, rodCost, type Block,
} from './logic';
import type { Game } from './state';

export type TargetGroup = 'olta' | 'bicak' | 'bina' | 'npc' | 'sinif' | 'diger';
export interface Target {
  id: string;
  label: string;
  group: TargetGroup;
  /** ana hedef: olta seviyesi, bıçak seviyesi, binalar */
  main: boolean;
  cost: Mats;
  blocks: Block[];
}

const NPC_NAMES: Record<keyof Game['npc'], string> = { fisher: 'Balıkçı', cleaner: 'Soyucu', porter: 'Hamal', seller: 'Satıcı', worker: 'İşçi' };

/** Bütün "bir sonraki seviye" hedefleri (son seviyede olanlar tavan engeliyle döner, cost.coins = 0). */
export function listTargets(g: Game): Target[] {
  const out: Target[] = [];
  const add = (id: string, label: string, group: TargetGroup, main: boolean, cost: Mats, extra: Block[] = []) =>
    out.push({ id, label, group, main, cost, blocks: extra.length && extra.some((b) => b.kind === 'tavan') ? extra : extra.concat(payBlocks(g, cost)) });
  const cap = (atMax: boolean, text: string): Block[] => (atMax ? [{ kind: 'tavan', text }] : []);

  add('rod.lvl', `Olta sv ${g.rod.lvl + 1}`, 'olta', true, { coins: rodCost(g) },
    cap(g.rod.lvl >= rodCap(g), `Olta tavanı ${rodCap(g)}: Olta Atölyesi ${g.build.oltaAtolyesi + 1} açar`));
  for (const [p, name] of [['reel', 'Makara'], ['line', 'Misina'], ['luck', 'Şans']] as const) {
    const c = p === 'luck' ? luckCap(g) : SUB_MAX;
    add(`rod.${p}`, `${name} sv ${g.rod[p] + 1}`, 'olta', false, { coins: pw(COST[p], g.rod[p]) },
      cap(g.rod[p] >= c, p === 'luck' && c < SUB_MAX ? `Şans tavanı ${c}: Deniz Feneri ${g.build.denizFeneri + 1} açar` : `${name} son seviyede (${c})`));
  }
  add('bucket', `Kova sv ${g.bucket + 1}`, 'olta', false, { coins: pw(COST.bucket, g.bucket) }, cap(g.bucket >= COST.bucket.max, 'Kova son seviyede'));

  add('knife.lvl', `Bıçak sv ${g.knife.lvl + 1}`, 'bicak', true, { coins: knifeCost(g) },
    cap(g.knife.lvl >= knifeCap(g), `Bıçak tavanı ${knifeCap(g)}: Bıçakçı ${g.build.bicakci + 1} açar`));
  for (const [p, name] of [['crit', 'Kritik'], ['auto', 'Basılı soyma'], ['tool', 'Alet']] as const) {
    add(`knife.${p}`, `${name} sv ${g.knife[p] + 1}`, 'bicak', false, { coins: pw(COST[p], g.knife[p]) }, cap(g.knife[p] >= COST[p].max, `${name} son seviyede`));
  }
  add('bench', `Tezgâh ${g.benches + 1}`, 'diger', false, { coins: benchCost(g) },
    g.benches >= benchSlots(g) ? [{ kind: 'slot', text: `Tezgâh yeri dolu (${g.benches}/${benchSlots(g)}): Balıkhane ${g.build.balikhane + 1} açar` }] : []);
  add('queue', `Kuyruk sv ${g.queueLvl + 1}`, 'diger', false, { coins: pw(COST.queue, g.queueLvl) }, cap(g.queueLvl >= COST.queue.max, 'Kuyruk son seviyede'));

  for (const b of BUILDINGS) {
    const blocks = buildBlocks(g, b.id);
    const cost = g.build[b.id] >= b.max ? { coins: 0 } : buildCost(g, b.id);
    out.push({ id: `build.${b.id}`, label: `${b.name} ${g.build[b.id] + 1}`, group: 'bina', main: true, cost, blocks });
  }
  for (const cls of Object.keys(NPC_NAMES) as (keyof Game['npc'])[]) {
    out.push({ id: `hire.${cls}`, label: `${NPC_NAMES[cls]} #${g.npc[cls].n + 1}`, group: 'npc', main: false, cost: hireMats(g, cls), blocks: hireBlocks(g, cls) });
  }
  const cc = classCap(g);
  for (const [cls, stat, name] of [['fisher', 'speed', 'Balıkçı hızı'], ['cleaner', 'speed', 'Soyucu hızı'], ['porter', 'speed', 'Hamal hızı'], ['porter', 'cap', 'Hamal kapasitesi'], ['seller', 'speed', 'Satıcı hızı'], ['fisher', 'bucket', 'Balıkçı kasası']] as const) {
    if (g.npc[cls].n === 0) continue;
    const v = (g.npc[cls] as unknown as Record<string, number>)[stat];
    out.push({ id: `class.${cls}.${stat}`, label: `${name} sv ${v + 1}`, group: 'sinif', main: false, cost: { coins: pw(COST.classUp, v) },
      blocks: v >= Math.min(COST.classUp.max, cc) ? [{ kind: 'tavan', text: v >= COST.classUp.max ? `${name} son seviyede` : `Sınıf tavanı ${cc}: Lonca ${g.build.lonca + 1} açar` }] : payBlocks(g, { coins: pw(COST.classUp, v) }) });
  }
  for (const [cls, name, capv, cost] of [['fisher', 'Balıkçı ustalığı', g.rod.lvl, COST.fisherMastery], ['cleaner', 'Soyucu ustalığı', g.knife.lvl, COST.cleanerMastery]] as const) {
    if (g.npc[cls].n === 0) continue;
    const m = g.npc[cls].mastery, c = { coins: pw(cost, m - 1) };
    out.push({ id: `class.${cls}.mastery`, label: `${name} sv ${m + 1}`, group: 'sinif', main: false, cost: c,
      blocks: m >= capv ? [{ kind: 'tavan', text: `${name} ${cls === 'fisher' ? 'olta' : 'bıçak'} seviyesini aşamaz (${capv})` }] : payBlocks(g, c) });
  }
  const nextHull = g.boat.hull + 1, hc = BOAT.hullCost[nextHull];
  if (hc) {
    out.push({ id: 'boat.hull', label: `Tekne: ${BOAT.hulls[nextHull].name}`, group: 'diger', main: false, cost: hc,
      blocks: g.build.tersane < nextHull ? [{ kind: 'tavan', text: `Tekne için Tersane ${nextHull} gerek` }] : payBlocks(g, hc) });
  }
  const lineR = g.rail.lines.findIndex((x, r) => !x && regionUnlocked(g, r));
  if (lineR >= 0) {
    const c = lineCost(g);
    out.push({ id: 'rail.line', label: `Ray hattı: ${REGIONS[lineR].name}`, group: 'diger', main: false, cost: c,
      blocks: g.build.rayAtolyesi < 1 ? [{ kind: 'tavan', text: 'Ray için Ray Atölyesi 1 gerek' }] : payBlocks(g, c) });
  }
  if (!g.npc.porter.cart && g.npc.porter.n > 0) out.push({ id: 'rail.cart', label: 'El arabası', group: 'diger', main: false, cost: RAIL.cart, blocks: payBlocks(g, RAIL.cart) });
  return out;
}

/** Engellerin en "kalıcı" olanı: tavan > itibar > slot > materyal > coins. */
const ORDER: Block['kind'][] = ['tavan', 'itibar', 'slot', 'materyal', 'coins'];
export const mainBlock = (t: Target) => [...t.blocks].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))[0] ?? null;
export const isMaxed = (t: Target) => t.blocks.some((b) => b.kind === 'tavan') && t.cost.coins === 0;

export interface BlockReport { id: string; label: string; coins: number; kinds: Block['kind'][]; text: string[]; etaMin: number | null }
/** perMin: dakikalık sikke kazancı (süre tahmini; yalnız para eksikse anlamlı). */
export function reportTarget(t: Target, g: Game, perMin: number): BlockReport {
  const coinGap = Math.max(0, t.cost.coins - g.coins);
  const onlyCoins = t.blocks.every((b) => b.kind === 'coins');
  return {
    id: t.id, label: t.label, coins: Math.round(t.cost.coins), kinds: [...new Set(t.blocks.map((b) => b.kind))], text: t.blocks.map((b) => b.text),
    etaMin: t.blocks.length === 0 ? 0 : onlyCoins && perMin > 0 ? +(coinGap / perMin).toFixed(1) : null,
  };
}

/** Sıradaki en ucuz hedef (tavanda olmayanlar arasında sikke maliyeti en düşük) ve ana hedefler. */
export function nextGoals(g: Game, perMin: number) {
  const all = listTargets(g).filter((t) => !t.blocks.some((b) => b.kind === 'tavan' && t.cost.coins === 0));
  const live = all.filter((t) => t.cost.coins > 0);
  const cheapest = [...live].sort((a, b) => a.cost.coins - b.cost.coins)[0] ?? null;
  const pick = (pred: (t: Target) => boolean) => live.filter(pred).sort((a, b) => a.cost.coins - b.cost.coins)[0] ?? null;
  const rod = all.find((t) => t.id === 'rod.lvl') ?? null;
  const knife = all.find((t) => t.id === 'knife.lvl') ?? null;
  const building = pick((t) => t.group === 'bina' && !t.blocks.some((b) => b.kind === 'tavan'));
  const r = (t: Target | null) => (t ? reportTarget(t, g, perMin) : null);
  return {
    cheapest: r(cheapest), rod: r(rod), knife: r(knife), building: r(building),
    /** elde kaç "en ucuz hedef" fiyatı var (1'den büyük ve hâlâ alınamıyorsa para harcanamıyor demektir) */
    hoard: cheapest ? +(g.coins / Math.max(1, cheapest.cost.coins)).toFixed(2) : null,
  };
}

/** Pazar doygunluğu: bu dakikanın tam fiyat bütçesinin ne kadarı kullanılmış. */
export const marketSaturation = (g: Game) => +(g.mUsed / marketBudget(g)).toFixed(3);

export function blockSummary(b: BlockReport | null) {
  if (!b) return '—';
  if (b.kinds.length === 0) return `${b.label}: alınabilir (${fmt(b.coins)} 🪙)`;
  return `${b.label}: ${b.kinds.join('+')} · ${b.text.join('; ')}${b.etaMin !== null ? ` · ~${b.etaMin} dk` : ''}`;
}
