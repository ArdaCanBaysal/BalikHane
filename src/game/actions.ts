// Oyuncu komutları. Hepsi durumu yerinde değiştirir; ses ve bildirim için hooks kullanılır
// (tarayıcı dışında, örn. denge botunda, hooks boş kalır).
import { AGAC_BY_ID } from '../data/agac';
import { QUIRKS } from '../data/quirks';
import { eventReward } from './events';
import { FOREMAN_WINDOW, fisherForemanTask, foremanWorkerCount, type ForemanTask } from './foreman';
import { GULL } from '../data/gull';
import { cleanNpcName } from '../data/names';
import { BOSS_REWARDS } from '../data/bossRewards';
import { DIG_SPOTS, MAP_CHANCE, MAP_MAX } from '../data/crates';
import { DUPE_COIN, rollCrateItem, seeded, type CrateSource } from '../data/crates';
import { BOAT_FLAGS, BOAT_NAME_MAX, BOAT_PAINTS, HAIR_STYLES, ROD_SKINS, WARDROBE, type Outfit, type WardrobeCategory } from '../data/cosmetics';
import { ACHIEVEMENT_WARDROBE, checkCollectionWardrobe, grantNextOrderWardrobe, grantWardrobeItem } from './wardrobeUnlocks';
import { ACHIEVEMENTS, BAITS, BOAT, COST, FURNACE, HATS, MASTER_ORDER, MASTERY, MIGRATE_VLVL, hatBonusText, RAIL, RODS, SIZES, TALENTS, TRAITS, VILLAGE_REP, type AchId, type BaitDef, type BaitId, type BuildingId, type MasteryId, type Mats, type RodId } from '../data/balance';
import { ADA_SART, REGIONS, fishByLevel, regionOfLevel } from '../data/fish';
import { agacEtki, takili, agacAlinir, agacBedel, agacDagitBedel, agacPuan, buildMax,
  baitDef, basePrice, benchCost, benchSlots, buildCost, classCap, cleanOutCap, furnaceSlots, hireBlocks, hireMats, hireTugla, hutCap, hutUpCost, holdCap, holdUsed, keyValue, knifeCap, knifeCost,
  kovaCap, lineCost, luckCap, marketCap, marketPay, masteryBlocks, masteryCost, matPrice, pay, pearlsForMigrate, pw, queueCap, rawValue, regionUnlocked,
  rodCap, rodCost, shoreCap, toolCost, villageLevel, workerSlots, machineSpeedFloor, fmt,
} from './logic';
import { addRep as addRepShared, demandExtra, progressContract as progressContractShared, settleDemand } from './progress';
import { WORKER_TASKS, freshGame, mk, pk, stockAdd, stockCount, type Contract, type ContractKind, type Game, type NpcClass, type Stock, type WorkerPolicy, type WorkerTask } from './state';

export const hooks = {
  toast: (_text: string) => {},
  sfx: (_name: string) => {},
  upgrade: (_info?: { title: string; sub?: string }) => {},
  boss: (_title: string, _sub?: string) => {},
  sell: (_info: { coins: number; count: number; rare: boolean; boss: boolean }) => {},
  changed: () => {},
  persist: () => {},
};
const done = (sound = 'buy', upgradeInfo?: { title: string; sub?: string }) => {
  hooks.sfx(sound);
  if (sound === 'upgrade' || sound === 'build') hooks.upgrade(upgradeInfo);
  hooks.changed();
  return true;
};
const coinsOnly = (g: Game, cost: number) => { if (g.coins < cost) return false; g.coins -= cost; return true; };
function startForeman(g: Game, kind: ForemanTask) {
  if (foremanWorkerCount(g, kind) <= 0) return;
  g.workerAssist = { kind, left: FOREMAN_WINDOW };
}

export function award(g: Game, id: AchId) {
  if (g.meta.ach[id]) return;
  g.meta.ach[id] = true;
  hooks.toast(`🏆 Başarım: ${ACHIEVEMENTS.find((a) => a.id === id)!.name}`);
  hooks.sfx('fanfare');
  const itemId = ACHIEVEMENT_WARDROBE[id];
  if (itemId && grantWardrobeItem(g, itemId)) {
    const item = WARDROBE.find((w) => w.id === itemId);
    if (item) hooks.toast(`👔 Başarım ödülü: ${item.name} Gardırop'ta açıldı!`);
  }
}
/** Şapkayı koleksiyona ekler (varsa false). equip: hemen tak. Kasa/boss/olay ödülleri de bunu kullanır. */
export function grantHat(g: Game, id: string, equip = false) {
  if (!HATS.some((h) => h.id === id) || g.meta.hats.includes(id)) return false;
  g.meta.hats.push(id);
  if (equip) g.meta.hat = id;
  return true;
}
export function grantBoatPaint(g: Game, id: string) {
  if (!BOAT_PAINTS.some((p) => p.id === id) || g.meta.boatPaints.includes(id)) return false;
  g.meta.boatPaints.push(id); return true;
}
export function grantBoatFlag(g: Game, id: string) {
  if (!BOAT_FLAGS.some((f) => f.id === id) || g.meta.boatFlags.includes(id)) return false;
  g.meta.boatFlags.push(id); return true;
}
export function grantRodSkin(g: Game, id: string, equip = false) {
  if (!ROD_SKINS.some((x) => x.id === id) || g.meta.rodSkins.includes(id)) return false;
  g.meta.rodSkins.push(id);
  if (equip) g.meta.rodSkin = id;
  return true;
}

function addRep(g: Game, n: number) { addRepShared(g, n, (t) => hooks.toast(t), (s) => hooks.sfx(s)); }

function makeContract(g: Game, kind: ContractKind): Contract {
  const id = g.contractId++;
  const lvl = g.rod.lvl;
  const reg = regionOfLevel(lvl);
  const price = basePrice(lvl);
  const rep = 5 + reg * 3;
  if (kind === 'clean') {
    const target = 4 + Math.floor(Math.random() * 5);
    return {
      id, tier: 'normal', kind, minLevel: 0, target, progress: 0, claimed: false,
      title: 'Tezgâh İşi', desc: `${target} balık soy`,
      rewardCoins: Math.round(price * target * 2.5), rewardSpecial: 0, rewardPearls: 1, rewardRep: rep,
    };
  }
  if (kind === 'sell') {
    const target = 6 + Math.floor(Math.random() * 7);
    return {
      id, tier: 'normal', kind, minLevel: 0, target, progress: 0, claimed: false,
      title: 'Pazar Sevkiyatı', desc: `${target} balık sat`,
      rewardCoins: Math.round(price * target * 1.6), rewardSpecial: 0, rewardPearls: 1, rewardRep: rep,
    };
  }
  if (kind === 'catch_big') {
    const target = 2 + Math.floor(Math.random() * 2);
    return {
      id, tier: 'normal', kind, minLevel: 0, target, progress: 0, claimed: false,
      title: 'Büyük Av', desc: `${target} adet İri, Dev veya Altın balık tut`,
      rewardCoins: Math.round(price * target * 4), rewardSpecial: 0, rewardPearls: 2, rewardRep: rep + 3,
    };
  }
  const minLevel = lvl >= 4 && Math.random() < 0.5 ? Math.max(1, lvl - 2) : 0;
  const target = 5 + Math.floor(Math.random() * 6);
  return {
    id, tier: 'normal', kind: 'catch', minLevel, target, progress: 0, claimed: false,
    title: minLevel > 0 ? 'Seçkin Av' : 'Balık Avı',
    desc: minLevel > 0 ? `Sv ${minLevel}+ ${target} balık tut` : `${target} balık tut`,
    rewardCoins: Math.round(price * target * (minLevel > 0 ? 2.2 : 1.8)),
    rewardSpecial: 0,
    rewardPearls: minLevel > 0 ? 2 : 1,
    rewardRep: rep,
  };
}

function makeMasterOrder(g: Game, bestNormalReward: number): Contract {
  const kinds: ContractKind[] = g.benches > 0 ? ['catch', 'sell', 'clean', 'catch_big'] : ['catch', 'sell', 'catch_big'];
  const order = makeContract(g, kinds[Math.floor(Math.random() * kinds.length)]);
  return {
    ...order,
    tier: 'usta',
    title: `Usta Siparişi · ${order.title}`,
    desc: `Usta siparişi: ${order.desc}`,
    rewardCoins: Math.round(Math.max(order.rewardCoins, bestNormalReward) * MASTER_ORDER.coinMultiplier),
  };
}

export function ensureContractOffers(g: Game) {
  const pool: ContractKind[] = g.benches > 0 ? ['catch', 'sell', 'clean', 'catch_big'] : ['catch', 'sell', 'catch_big'];
  while (g.contractOffers.filter((c) => c.tier === 'normal').length < 3) {
    const used = new Set(g.contractOffers.filter((c) => c.tier === 'normal').map((c) => c.kind));
    const choices = pool.filter((k) => !used.has(k));
    const kind = (choices.length ? choices : pool)[Math.floor(Math.random() * (choices.length || pool.length))];
    g.contractOffers.push(makeContract(g, kind));
  }
  const bestNormalReward = Math.max(...g.contractOffers.filter((c) => c.tier === 'normal').map((c) => c.rewardCoins));
  const masterOrder = g.contractOffers.find((c) => c.tier === 'usta');
  if (masterOrder) masterOrder.rewardCoins = Math.max(masterOrder.rewardCoins, Math.round(bestNormalReward * MASTER_ORDER.coinMultiplier));
  else g.contractOffers.push(makeMasterOrder(g, bestNormalReward));
}

function progressContract(g: Game, kind: ContractKind, amount: number, level = 0, size = 0) {
  progressContractShared(g, kind, amount, (t) => hooks.toast(t), level, size);
}

export type StockName = 'kova' | 'hold' | 'queue' | 'cleanOut' | 'market' | 'shore0' | 'shore1' | 'shore2' | 'shore3' | 'shore4';
export function stockOf(g: Game, name: StockName): Stock {
  return name.startsWith('shore') ? g.shore[+name.slice(5)] : (g as unknown as Record<string, Stock>)[name];
}
export function stockRoom(g: Game, name: StockName): number {
  if (name === 'kova') return kovaCap(g) - stockCount(g.kova);
  if (name === 'hold') return holdCap(g) - holdUsed(g);
  if (name === 'queue') return queueCap(g) - stockCount(g.queue);
  if (name === 'cleanOut') return cleanOutCap(g) - stockCount(g.cleanOut);
  if (name === 'market') return marketCap(g) - stockCount(g.market);
  return shoreCap(g) - stockCount(stockOf(g, name));
}

/**
 * Yeni işçinin görevi. Varsayılan ('least'): boş yuvası olan ham malzemelerden (odun/taş/demir) stoğu en az olana;
 * hiçbirinde yer yoksa ocakçı. Oyuncu politikayı Köylüler sekmesinden değiştirebilir; seçilen görevde yer yoksa 'least'e düşer.
 */
export function pickWorkerTask(g: Game): WorkerTask | null {
  const s = workerSlots(g), w = g.npc.worker;
  const free = (k: WorkerTask) => w[k] < s[k];
  if (w.policy !== 'least' && free(w.policy)) return w.policy;
  const raw = (['wood', 'stone', 'iron'] as const).filter(free).sort((a, b) => g.mats[a] - g.mats[b]);
  if (raw.length) return raw[0];
  return free('brick') ? 'brick' : null;
}

export const act = {
  // ---------- av ----------
  /** Tutulan balığı kovaya (ya da teknedeyken ambara) koyar. */
  catchFish(g: Game, c: { level: number; z: number; clean: boolean; off: number; toHold: boolean; q?: number }) {
    const q = c.q && c.q >= 1 && c.q <= QUIRKS.length ? c.q : 0;
    const target: StockName = c.toHold ? 'hold' : 'kova';
    const need = c.toHold && c.z === 2 ? Math.max(1, 4 - g.boat.winch) : 1;
    if (stockRoom(g, target) < need) return false;
    stockAdd(stockOf(g, target), mk(c.level, c.z, 'r', c.clean ? 1 : 0, q), 1);
    if (q) g.meta.quirks[q] = (g.meta.quirks[q] ?? 0) + 1;
    const r = regionOfLevel(c.level), def = fishByLevel(c.level);
    startForeman(g, fisherForemanTask(r));
    const row = (g.meta.log[c.level] ??= [0, 0, 0, 0]);
    const firstSpecies = row.every((n) => n === 0);
    let bestSize = 0;
    for (const sizes of Object.values(g.meta.log)) {
      for (let i = 0; i < sizes.length; i++) if (sizes[i] > 0) bestSize = Math.max(bestSize, i);
    }
    const sizeRecord = c.z > bestSize;
    if (firstSpecies) { addRep(g, 5 + r * 3); hooks.toast(`📖 İlk ${def.name} türü yakalaman!`); }
    else if (row[c.z] === 0 && c.z > 0) addRep(g, 2);
    row[c.z]++;
    g.stats.caught++; g.meta.records.totalCaught++;
    g.meta.records.bestFish = Math.max(g.meta.records.bestFish, rawValue(mk(c.level, c.z, 'r', c.clean ? 1 : 0, q)));
    award(g, 'ilk');
    if (g.meta.records.totalCaught >= 100) award(g, 'yuz');
    if (g.meta.records.totalCaught >= 1000) award(g, 'bin');
    if (c.z === 3) award(g, 'altin');
    if (c.z === 2) award(g, 'dev');
    if (c.clean && c.off >= 2) award(g, 'temizS2');
    if (def.boss && !g.boss[r]) {
      g.boss[r] = true;
      addRep(g, 40 * (r + 1));
      if (r < 5) award(g, (['patron1', 'patron2', 'patron3', 'patron4', 'patron5'] as const)[r]);
      hooks.toast(`👑 Bölge patronu yakalandı: ${def.name}!`);
      const br = BOSS_REWARDS[r];
      if (br) {
        const got: string[] = [];
        for (const it of br.items) {
          const ok = it.kind === 'hat' ? grantHat(g, it.ref) : it.kind === 'skin' ? grantRodSkin(g, it.ref) : it.kind === 'paint' ? grantBoatPaint(g, it.ref) : it.kind === 'flag' ? grantBoatFlag(g, it.ref) : grantWardrobeItem(g, it.ref);
          if (ok) got.push(it.label);
        }
        addRep(g, br.rep);
        if (got.length) { hooks.toast(`🏅 Patron ödülü: ${got.join(', ')} (+${br.rep} itibar). Gardırop'ta!`); hooks.boss(`👑 Patron ödülü!`, got.join(' · ')); }
      }
    }
    if (Object.keys(g.meta.log).length >= 50) award(g, 'elli');
    checkCollectionWardrobe(g, hooks.toast);
    progressContract(g, 'catch', 1, c.level, c.z);
    progressContract(g, 'catch_big', 1, c.level, c.z);
    hooks.changed();
    return { firstSpecies, sizeRecord, q };
  },
  escaped(g: Game) { g.stats.escaped++; hooks.changed(); },
  /** Oltaya gelen tuhaf av: sandık, şapka, şişe. Şapka: denizden gelebilen kalan şapkalardan rastgele; hepsi bitince başka ödül. */
  weird(g: Game) {
    const r = Math.random();
    const left = HATS.filter((h) => h.source === 'sea' && !g.meta.hats.includes(h.id));
    if (r < 0.25 && left.length) {
      const next = left[Math.floor(Math.random() * left.length)];
      grantHat(g, next.id, true);
      hooks.toast(`🎩 Oltaya bir şapka takıldı: ${next.name} (${hatBonusText(next)})`);
    } else if (r < 0.6) {
      const free = DIG_SPOTS.map((_, i) => i).filter((i) => !g.maps.includes(i));
      if (Math.random() < MAP_CHANCE && free.length && g.maps.length < MAP_MAX) {
        g.maps.push(free[Math.floor(Math.random() * free.length)]);
        hooks.toast('🗺️ Şişeden hazine haritası çıktı! Mini haritada ✕ işaretini bul, [E] basılı tutarak kaz.');
      } else {
        addRep(g, 6 + regionOfLevel(g.rod.lvl) * 2);
        hooks.toast('🍾 Şişede mektup: köyde adın duyuldu (+itibar)');
      }
    } else {
      const c = Math.round(basePrice(g.rod.lvl) * 25);
      g.coins += c; g.earned += c;
      hooks.toast(`🧰 Eski bir sandık! +${fmt(c)} sikke`);
    }
    return done('fanfare');
  },

  // ---------- soyma ----------
  cleanDone(g: Game, src: 'kova' | 'queue', key: string, tidy: boolean, hard: boolean) {
    const s = src === 'kova' ? g.kova : g.queue;
    if (!s[key]) return false;
    if (src === 'queue' && stockRoom(g, 'cleanOut') < 1) return false;
    const p = pk(key);
    stockAdd(s, key, -1);
    stockAdd(src === 'kova' ? g.kova : g.cleanOut, mk(p.level, p.z, tidy ? 't' : 's', p.a, p.q), 1);
    startForeman(g, 'cleaner');
    g.stats.cleaned++;
    if (hard && p.z === 2) award(g, 'devSoy');
    progressContract(g, 'clean', 1, p.level, p.z);
    hooks.changed();
    return true;
  },
  combo(g: Game, n: number) {
    if (n > g.meta.records.bestCombo) g.meta.records.bestCombo = n;
    if (n >= 50) award(g, 'kombo50');
  },

  // ---------- satış ve aktarım ----------
  sell(g: Game, from: 'kova' | 'market', key?: string, onlyCleaned = false) {
    const s = from === 'kova' ? g.kova : g.market;
    let total = 0, demandExtra_ = 0, n = 0, rare = false, boss = false;
    const demand = g.marketDemand;
    const wasIncomplete = demand.kind !== null && demand.progress < demand.target;
    for (const k of Object.keys(s).sort((a, b) => rawValue(b) - rawValue(a))) {
      if (key && k !== key) continue;
      if (onlyCleaned && pk(k).k === 'r') continue;
      const p = pk(k);
      if (p.z >= 2) rare = true;
      if (fishByLevel(p.level).boss) boss = true;
      const value = keyValue(g, k);
      total += value * s[k]; n += s[k];
      demandExtra_ += demandExtra(g, k, s[k], value);
      delete s[k];
    }
    if (n === 0) return false;
    startForeman(g, 'seller');
    const paid = marketPay(g, total + demandExtra_);
    g.coins += paid; g.earned += paid; g.stats.sold += n;
    progressContract(g, 'sell', n);
    if (paid < total * 0.99) hooks.toast('Pazar doydu: bir kısmı yarı fiyata gitti. Pazarı büyüt.');
    settleDemand(g, wasIncomplete, (t) => hooks.toast(t), (n2) => hooks.sfx(n2));
    hooks.sell({ coins: paid, count: n, rare, boss });
    return done(boss ? 'bosssell' : rare ? 'raresell' : 'coin');
  },
  /** Bir yığından ötekine sığdığı kadar taşır. */
  transfer(g: Game, from: StockName, to: StockName, key?: string, filter?: (k: string) => boolean) {
    if (from === to) return 0;
    const a = stockOf(g, from), b = stockOf(g, to);
    let moved = 0;
    const keys = Object.keys(a).sort((x, y) => rawValue(y) - rawValue(x));
    for (const k of keys) {
      if ((key && k !== key) || (filter && !filter(k))) continue;
      if (to === 'queue' && pk(k).k !== 'r') continue;
      const per = to === 'hold' && pk(k).z === 2 ? Math.max(1, 4 - g.boat.winch) : 1;
      const n = Math.min(a[k], Math.floor(stockRoom(g, to) / per));
      if (n <= 0) continue;
      stockAdd(a, k, -n); stockAdd(b, k, n); moved += n;
    }
    if (moved > 0) { startForeman(g, 'porter'); done('pop'); }
    return moved;
  },
  deliver(g: Game, id: number) {
    const o = g.orders.find((x) => x.id === id);
    if (!o) return false;
    const ok = (k: string) => { const p = pk(k); return p.level === o.level && (o.cleaned ? p.k !== 'r' : p.k === 'r'); };
    const have = [g.kova, g.market, g.cleanOut].reduce((sum, s) => sum + Object.keys(s).filter(ok).reduce((x, k) => x + s[k], 0), 0);
    if (have < o.count) return false;
    let left = o.count;
    for (const s of [g.market, g.cleanOut, g.kova]) {
      for (const k of Object.keys(s).filter(ok).sort((x, y) => rawValue(x) - rawValue(y))) {
        const n = Math.min(left, s[k]);
        stockAdd(s, k, -n); left -= n;
      }
    }
    g.coins += o.reward; g.earned += o.reward;
    addRep(g, o.rep);
    g.orders = g.orders.filter((x) => x.id !== id);
    hooks.toast(`📜 Sipariş teslim edildi: +${fmt(o.reward)} sikke, +${o.rep} itibar`);
    const result = done('fanfare');
    hooks.persist();
    return result;
  },
  acceptContract(g: Game, id: number) {
    if (g.contract) return false;
    const idx = g.contractOffers.findIndex((c) => c.id === id);
    if (idx < 0) return false;
    const [picked] = g.contractOffers.splice(idx, 1);
    g.contract = { ...picked, progress: 0, claimed: false };
    ensureContractOffers(g);
    hooks.toast(`📋 Kontrat alındı: ${picked.desc}`);
    return done('pop');
  },
  cancelContract(g: Game) {
    if (!g.contract) return false;
    g.contract = null;
    ensureContractOffers(g);
    return done('pop');
  },
  claimContract(g: Game) {
    const c = g.contract;
    if (!c || c.claimed || c.progress < c.target) return false;
    c.claimed = true;
    g.coins += c.rewardCoins;
    g.earned += c.rewardCoins;
    g.meta.pearls += c.rewardPearls;
    addRep(g, c.rewardRep);
    g.contract = null;
    ensureContractOffers(g);
    hooks.toast(`📋 Kontrat teslim edildi: +${fmt(c.rewardCoins)} 🪙, +${c.rewardPearls} 🦪, +${c.rewardRep} itibar`);
    if (c.tier === 'usta') grantNextOrderWardrobe(g, hooks.toast);
    const result = done('fanfare');
    hooks.persist();
    return result;
  },

  // ---------- olta ve bıçak ----------
  buyRod(g: Game, part: 'lvl' | 'reel' | 'line' | 'luck') {
    if (part === 'lvl') {
      if (g.rod.lvl >= rodCap(g) || !coinsOnly(g, rodCost(g))) return false;
      g.rod.lvl++;
    } else {
      const cap = part === 'luck' ? luckCap(g) : COST[part].max;
      if (g.rod[part] >= cap || !coinsOnly(g, pw(COST[part], g.rod[part]))) return false;
      g.rod[part]++;
    }
    const names = { lvl: 'Olta', reel: 'Makara', line: 'Misina', luck: 'Şans' };
    return done('upgrade', { title: `${names[part]} sv ${g.rod[part]}` });
  },
  selectRod(g: Game, id: RodId) {
    if (!g.rod.owned.includes(id)) return false;
    g.rod.selected = id;
    return done('pop');
  },
  buyRodModel(g: Game, id: RodId) {
    const def = RODS.find((r) => r.id === id);
    if (!def || g.rod.owned.includes(id) || !coinsOnly(g, def.cost)) return false;
    g.rod.owned.push(id);
    g.rod.selected = id;
    return done('upgrade', { title: def.name });
  },
  selectBait(g: Game, id: BaitId) {
    if (id !== 'yemsiz' && (g.bait.counts[id] ?? 0) <= 0) return false;
    g.bait.selected = id;
    return done('pop');
  },
  buyBait(g: Game, id: BaitId) {
    const def = BAITS.find((b) => b.id === id);
    if (!def || def.pack <= 0 || !coinsOnly(g, def.cost)) return false;
    g.bait.counts[id] = (g.bait.counts[id] ?? 0) + def.pack;
    if (g.bait.selected === 'yemsiz') g.bait.selected = id;
    return done('coin');
  },
  consumeBait(g: Game): BaitDef {
    if (g.bait.selected === 'yemsiz' || (g.bait.counts[g.bait.selected] ?? 0) <= 0) {
      g.bait.selected = 'yemsiz';
      return BAITS[0];
    }
    const used = baitDef(g.bait.selected);
    const left = (g.bait.counts[used.id] ?? 0) - 1;
    if (left <= 0) {
      g.bait.counts[used.id] = 0;
      g.bait.selected = 'yemsiz';
      hooks.toast(`${used.name} bitti! Yemsiz devam ediliyor.`);
    } else {
      g.bait.counts[used.id] = left;
    }
    hooks.changed();
    return used;
  },
  buyBucket(g: Game) {
    if (g.bucket >= COST.bucket.max || !coinsOnly(g, pw(COST.bucket, g.bucket))) return false;
    g.bucket++;
    return done('upgrade', { title: `Kova sv ${g.bucket}` });
  },
  buyKnife(g: Game, part: 'lvl' | 'crit' | 'auto' | 'tool') {
    if (part === 'lvl') {
      if (g.knife.lvl >= knifeCap(g) || !coinsOnly(g, knifeCost(g))) return false;
      g.knife.lvl++;
    } else {
      const cost = part === 'tool' ? toolCost(g) : pw(COST[part], g.knife[part]);
      if (g.knife[part] >= COST[part].max || !coinsOnly(g, cost)) return false;
      g.knife[part]++;
    }
    const names = { lvl: 'Bıçak', crit: 'Kritik tık', auto: 'Basılı tutarak soyma', tool: 'Alet' };
    return done('upgrade', { title: `${names[part]} sv ${g.knife[part]}` });
  },
  buyBench(g: Game) {
    if (g.benches >= benchSlots(g) || !coinsOnly(g, benchCost(g))) return false;
    g.benches++;
    if (g.benches === 1) hooks.toast('🔪 İlk tezgâh kuruldu. Balıkhaneye git, balığı soy: 2,5 kat eder.');
    return done('build', { title: `Soyma tezgâhı ${g.benches}` });
  },
  buyQueue(g: Game) {
    if (g.queueLvl >= COST.queue.max || !coinsOnly(g, pw(COST.queue, g.queueLvl))) return false;
    g.queueLvl++;
    return done('upgrade', { title: `Kuyruk kapasitesi sv ${g.queueLvl}` });
  },

  // ---------- köy ----------
  build(g: Game, id: BuildingId, def: { max: number; vlvl: number; name: string }) {
    if (g.build[id] >= Math.min(def.max, buildMax(g, id)) || villageLevel(g) < def.vlvl) return false;
    if (!pay(g, buildCost(g, id))) return false;
    g.build[id]++;
    addRep(g, 4 + def.vlvl * 3);
    hooks.toast(`🏗️ ${def.name} ${id === 'kulube' ? 'kuruldu' : `seviye ${g.build[id]}`}`);
    return done('build', { title: `${def.name} sv ${g.build[id]}` });
  },
  upgradeHuts(g: Game) {
    if (g.build.kulube < 10 || g.kulubeLvl >= COST.kulubeLvl.max || !pay(g, hutUpCost(g))) return false;
    g.kulubeLvl++;
    addRep(g, 10 + g.kulubeLvl * 3);
    hooks.toast(`🏠 Kulübeler seviye ${g.kulubeLvl}: kulübe başına ${hutCap(g)} köylü`);
    return done('build', { title: `Kulübe sv ${g.kulubeLvl}` });
  },
  gather(g: Game, kind: 'wood' | 'stone', n = 1) {
    g.mats[kind] += Math.round(n * (1 + g.mastery.gather * 0.03) * (1 + agacEtki(g, kind === 'wood' ? 'odun' : 'tas')));
    if (kind === 'stone' && n > 0 && takili(g, 'demirDamari') && Math.random() < 0.2) { const d = Math.max(1, Math.round(n * 0.1)); g.mats.iron += d; hooks.toast(`🧲 Gizli demir: +${d}`); }
    if (n > 0) startForeman(g, kind);
    hooks.changed();
  },
  buyMastery(g: Game, id: MasteryId) {
    const def = MASTERY.find((m) => m.id === id);
    if (!def || masteryBlocks(g, id).length > 0 || !coinsOnly(g, masteryCost(g, id))) return false;
    g.mastery[id]++;
    return done('upgrade', { title: `${def.name} sv ${g.mastery[id]}` });
  },
  workWith(g: Game, kind: 'wood' | 'stone') {
    if (foremanWorkerCount(g, kind) <= 0) return false;
    startForeman(g, kind);
    hooks.changed();
    return true;
  },
  buyMat(g: Game, kind: 'wood' | 'stone' | 'iron', n: number) {
    let bought = 0;
    for (let i = 0; i < n; i++) {
      if (!coinsOnly(g, matPrice(g, kind))) break;
      g.mats[kind]++; g.surge[kind]++; bought++;
    }
    return bought > 0 ? done('coin') : false;
  },
  donate(g: Game, level: number) {
    if (g.build.muze < 1 || g.meta.museum.includes(level) || !g.meta.log[level]) return false;
    const key = Object.keys(g.kova).find((k) => pk(k).level === level);
    if (key) stockAdd(g.kova, key, -1);
    else if (!coinsOnly(g, rawValue(mk(level, 0)))) return false;
    g.meta.museum.push(level);
    addRep(g, 4);
    return done('fanfare');
  },

  // ---------- köylüler ----------
  hire(g: Game, cls: NpcClass) {
    // kilitler (bina şartı, kulübe yeri, sikke, tuğla) tek yerde: logic.hireBlocks
    if (hireBlocks(g, cls).length > 0 || !pay(g, hireMats(g, cls))) return false;
    const firstWorker = cls === 'worker' && g.npc.worker.n === 0;
    g.npc[cls].n++;
    if (cls === 'fisher') g.npc.fisher.assign[0]++;
    if (cls === 'worker') {
      const k = pickWorkerTask(g);
      if (k) g.npc.worker[k]++;
    }
    if (firstWorker) hooks.toast('👷 Ustabaşı: aktif işinde ilgili köylüler %40 hızlanır; iş bitince etki 10 saniye sürer.');
    return done('hire');
  },
  renameNpc(g: Game, cls: NpcClass, i: number, name: string) {
    if (!Number.isInteger(i) || i < 0 || i >= g.npc[cls].n) return false;
    const names = g.npc[cls].names;
    while (names.length < g.npc[cls].n) names.push('');
    names[i] = cleanNpcName(name);
    return true;
  },
  setWorkerPolicy(g: Game, policy: WorkerPolicy) {
    if (policy !== 'least' && !WORKER_TASKS.includes(policy)) return false;
    g.npc.worker.policy = policy;
    hooks.changed();
    return true;
  },
  // ---------- fırın ----------
  /** Boş fırın yuvalarına tarif kadar malzeme koyup pişirmeye başlar (all=false: yalnızca bir yuva). */
  furnaceStart(g: Game, all = false) {
    const n = furnaceSlots(g), f = g.furnace;
    let started = 0;
    for (let i = 0; i < n; i++) {
      if (f.left[i] > 0 || f.done[i] > 0) continue;
      if (g.mats.stone < FURNACE.stone || g.mats.wood < FURNACE.wood) break;
      g.mats.stone -= FURNACE.stone; g.mats.wood -= FURNACE.wood;
      f.left[i] = FURNACE.time; started++;
      if (!all) break;
    }
    if (started <= 0) return false;
    startForeman(g, 'brick');
    return done('build');
  },
  /** Biten tuğlaları fırından alır. */
  furnaceCollect(g: Game) {
    let n = 0;
    for (let i = 0; i < g.furnace.done.length; i++) { n += g.furnace.done[i]; g.furnace.done[i] = 0; }
    if (n <= 0) return 0;
    g.mats.tugla += n;
    startForeman(g, 'brick');
    hooks.toast(`🧱 +${n} tuğla`);
    done('pop');
    return n;
  },
  classUp(g: Game, cls: NpcClass, stat: string) {
    const c = g.npc[cls] as unknown as Record<string, number>;
    if (stat === 'mastery') {
      const cap = cls === 'fisher' ? g.rod.lvl : g.knife.lvl;
      if (c.mastery >= cap || !coinsOnly(g, pw(cls === 'fisher' ? COST.fisherMastery : COST.cleanerMastery, c.mastery - 1))) return false;
      c.mastery++;
    } else {
      const def = stat === 'haggle' ? COST.haggle : COST.classUp;
      if (c[stat] >= Math.min(def.max, classCap(g)) || !coinsOnly(g, pw(def, c[stat]))) return false;
      c[stat]++;
    }
    const classes: Record<NpcClass, string> = { fisher: 'Balıkçı', cleaner: 'Soyucu', seller: 'Satıcı', porter: 'Hamal', worker: 'İşçi' };
    const names: Record<string, string> = { mastery: 'ustalığı', haggle: 'pazarlık', speed: 'hız', capacity: 'kapasite', bonus: 'bonus' };
    return done('upgrade', { title: `${classes[cls]} ${names[stat] ?? stat} sv ${c[stat]}` });
  },
  assignFisher(g: Game, r: number, d: number) {
    const a = g.npc.fisher.assign;
    if (r < 0 || r >= a.length) return false;
    if (d > 0) {
      if (r >= 3 && a[3] + a[4] >= g.boat.npcBoats) { hooks.toast('⛵ NPC teknesi gerek'); return false; }
      const from = a.findIndex((n, i) => i !== r && n > 0);
      const idle = g.npc.fisher.n - a.reduce((x, y) => x + y, 0);
      if (!regionUnlocked(g, r) || g.npc.fisher.mastery < REGIONS[r].min) return false;
      if (idle > 0) a[r]++; else if (from >= 0) { a[from]--; a[r]++; } else return false;
    } else { if (a[r] <= 0 || r === 0) return false; a[r]--; a[0]++; }
    return done('pop');
  },
  /** Savaş: NPC'yi işinden alıp boşta havuzuna koyar (kulübe yerini korur). */
  unassignJob(g: Game, cls: NpcClass) {
    if (g.npc[cls].n <= 0) return false;
    if (cls === 'fisher') {
      const a = g.npc.fisher.assign;
      if (g.npc.fisher.n - a.reduce((x, y) => x + y, 0) <= 0) {
        let r = -1;
        a.forEach((n, i) => { if (n > 0 && (r < 0 || n >= a[r])) r = i; });
        a[r]--;
      }
    } else if (cls === 'worker') {
      const w = g.npc.worker;
      if (w.n - w.wood - w.stone - w.iron - w.brick <= 0) { if (w.brick > 0) w.brick--; else if (w.iron > 0) w.iron--; else if (w.stone > 0) w.stone--; else w.wood--; }
    }
    g.npc[cls].n--; g.npc.idle++;
    return done('pop');
  },
  /**
   * Savaş: boştaki NPC'yi bir işe verir. Entegrasyon: AŞAMA 2 sınıf kilitleri burada da geçerli
   * (bina şartı + sınıfın tuğla bedeli), yoksa balıkçı alıp aktararak kilit atlanabilirdi. Sikke istenmez.
   */
  assignJob(g: Game, cls: NpcClass) {
    if (g.npc.idle <= 0) return false;
    if (hireBlocks(g, cls).some((b) => b.kind === 'tavan')) return false;
    const tugla = hireTugla(g, cls);
    if (g.mats.tugla < tugla) return false;
    g.mats.tugla -= tugla;
    g.npc.idle--; g.npc[cls].n++;
    if (cls === 'fisher') g.npc.fisher.assign[0]++;
    if (cls === 'worker') {
      const k = pickWorkerTask(g);
      if (k) g.npc.worker[k]++;
    }
    return done('pop');
  },
  assignWorker(g: Game, kind: WorkerTask, d: number) {
    const w = g.npc.worker, s = workerSlots(g);
    const idle = w.n - w.wood - w.stone - w.iron - w.brick;
    if (d > 0) { if (idle <= 0 || w[kind] >= s[kind]) return false; w[kind]++; } else { if (w[kind] <= 0) return false; w[kind]--; }
    return done('pop');
  },

  // ---------- ray ----------
  buyCart(g: Game) {
    if (g.npc.porter.cart || g.npc.porter.n === 0 || !pay(g, RAIL.cart)) return false;
    g.npc.porter.cart = true;
    return done('build', { title: 'El arabası' });
  },
  buyLine(g: Game, r: number) {
    if (r < 0 || r >= g.rail.lines.length || g.build.rayAtolyesi < 1 || g.rail.lines[r] || !regionUnlocked(g, r) || !pay(g, lineCost(g))) return false;
    g.rail.lines[r] = true;
    award(g, 'ray');
    hooks.toast(`🛤️ ${REGIONS[r].name} ray hattı döşendi`);
    return done('build', { title: `${REGIONS[r].name} hattı` });
  },
  buyRailExtra(g: Game, what: 'market' | 'sorter') {
    if (g.build.rayAtolyesi < 2 || g.rail[what] || !pay(g, what === 'market' ? RAIL.marketRail : RAIL.sorter)) return false;
    g.rail[what] = true;
    if (what === 'sorter') { g.rail.rawBelow = Math.max(1, g.npc.fisher.mastery - 3); }
    return done('build', { title: what === 'market' ? 'Pazar rayı' : 'Ayıklayıcı' });
  },
  railUp(g: Game, stat: 'wagons' | 'speed' | 'cap') {
    if (!g.rail.lines.some(Boolean) || g.rail[stat] >= RAIL[stat].max || !coinsOnly(g, pw(RAIL[stat], g.rail[stat]))) return false;
    g.rail[stat]++;
    const names = { wagons: 'Vagon sayısı', speed: 'Vagon hızı', cap: 'Vagon kapasitesi' };
    return done('upgrade', { title: `${names[stat]} sv ${g.rail[stat]}` });
  },
  buyMachine(g: Game) {
    if (g.build.rayAtolyesi < 3 || g.rail.machines >= RAIL.machine.max || !coinsOnly(g, pw(RAIL.machine, g.rail.machines))) return false;
    if (g.rail.machines++ === 0) {
      g.rail.machineLvl = Math.max(g.rail.machineLvl, g.npc.cleaner.mastery);
      g.rail.machineSpeed = Math.max(g.rail.machineSpeed, machineSpeedFloor(g));
    }
    return done('build', { title: `Soyma makinesi ${g.rail.machines}` });
  },
  machineUp(g: Game) {
    if (g.rail.machines === 0 || g.rail.machineLvl >= g.knife.lvl || !coinsOnly(g, pw(COST.machineLevel, g.rail.machineLvl - 1))) return false;
    g.rail.machineLvl++;
    return done('upgrade', { title: `Makine seviyesi sv ${g.rail.machineLvl}` });
  },
  machineSpeedUp(g: Game) {
    if (g.rail.machines === 0 || g.rail.machineSpeed >= COST.machineSpeed.max || !coinsOnly(g, pw(COST.machineSpeed, g.rail.machineSpeed))) return false;
    g.rail.machineSpeed++;
    return done('upgrade', { title: `Makine hızı sv ${g.rail.machineSpeed}` });
  },
  setPeelMode(g: Game, m: Game['rail']['peelMode']) { g.rail.peelMode = m; hooks.changed(); },
  setRule(g: Game, patch: Partial<Pick<Game['rail'], 'rawBelow' | 'normalRaw' | 'npcToMarket'>>) { Object.assign(g.rail, patch); hooks.changed(); },

  // ---------- tekne ----------
  buyHull(g: Game) {
    const next = g.boat.hull + 1;
    const cost = BOAT.hullCost[next] as Mats | null | undefined;
    if (!cost || g.build.tersane < next || !pay(g, cost)) return false;
    g.boat.hull = next;
    award(g, 'tekne');
    hooks.toast(`⛵ ${BOAT.hulls[next].name} hazır. İskelenin ucundan tekneye bin.`);
    return done('build', { title: `${BOAT.hulls[next].name} gövde` });
  },
  boatUp(g: Game, stat: 'motor' | 'lamp' | 'winch') {
    if (g.boat.hull === 0 || g.boat[stat] >= BOAT[stat].max || !coinsOnly(g, pw(BOAT[stat], g.boat[stat]))) return false;
    g.boat[stat]++;
    const names = { motor: 'Motor', lamp: 'Fener', winch: 'Vinç' };
    return done('upgrade', { title: `${names[stat]} sv ${g.boat[stat]}` });
  },
  buyNpcBoat(g: Game) {
    if (g.build.tersane < 2 || !coinsOnly(g, pw(BOAT.npcBoat, g.boat.npcBoats))) return false;
    g.boat.npcBoats++;
    return done('build', { title: 'Balıkçı teknesi' });
  },

  // ---------- yetenek ağacı ----------
  /** Küçük düğümün bir seviyesini ya da usta düğümü malzemeyle alır (kalıcı; göçte silinmez). */
  agacAc(g: Game, id: string) {
    const d = AGAC_BY_ID[id], a = g.meta.agac;
    if (!d || !agacAlinir(g, d) || !pay(g, agacBedel(d, a.sv[id] ?? 0))) return false;
    g.meta.pearls -= d.pearls ?? 0; a.sv[id] = (a.sv[id] ?? 0) + 1;
    return done('upgrade', { title: d.puan ? `${d.name} açıldı` : `${d.name} sv ${a.sv[id]}` });
  },
  /** Açılmış usta düğümü ustalık puanıyla etkinleştirir. */
  agacTak(g: Game, id: string) {
    const d = AGAC_BY_ID[id], a = g.meta.agac, p = agacPuan(g.meta);
    if (!d?.puan || !a.sv[id] || a.takili[id] || (d.karsit && a.takili[d.karsit]) || p.toplam - p.takili < d.puan) return false;
    a.takili[id] = true;
    return done('upgrade', { title: `${d.name} takıldı` });
  },
  /** Bütün puanları geri alır: göçten sonra bir kez bedelsiz, sonra sikkeyle. */
  agacDagit(g: Game) {
    const a = g.meta.agac, c = agacDagitBedel(g);
    if (!Object.keys(a.takili).length) return false;
    if (a.bedava) a.bedava = false; else { if (g.coins < c) return false; g.coins -= c; }
    a.takili = {};
    return done('pop');
  },

  // ---------- göç ----------
  buyTalent(g: Game, id: string) {
    const t = TALENTS.find((x) => x.id === id);
    if (!t) return false;
    const lvl = g.meta.talents[id] ?? 0, cost = t.cost * (lvl + 1);
    if (lvl >= t.max || g.meta.pearls < cost) return false;
    g.meta.pearls -= cost; g.meta.talents[id] = lvl + 1;
    return done('upgrade', { title: `${t.name} sv ${lvl + 1}` });
  },
  /** Yeni kıyıya göç: bu turu sıfırlar, inci verir. Yeni oyun nesnesini döndürür. */
  migrate(g: Game): Game | null {
    if (villageLevel(g) < MIGRATE_VLVL) return null;
    const gain = pearlsForMigrate(g);
    const meta = g.meta;
    meta.pearls += gain; meta.migrations++; meta.agac.bedava = true;
    const pool = TRAITS.filter((t) => t.id !== meta.trait);
    meta.trait = pool[Math.floor(Math.random() * pool.length)].id;
    const ng = freshGame(meta, g.settings);
    ng.tutorialSeen = g.tutorialSeen;
    ng.guideStep = g.guideStep;
    ng.guideSeen = g.guideSeen;
    ng.guideBase = g.guideBase;
    ng.rep = VILLAGE_REP[1];
    ensureContractOffers(ng);
    const ada = REGIONS.find((q) => ADA_SART[q.id]?.goc === meta.migrations);
    hooks.toast(`🌅 Yeni kıyıya göçtün: +${gain} deniz incisi${ada ? ` · ${ada.name} artık açık!` : ''}`);
    hooks.sfx('fanfare');
    return ng;
  },
  setHat(g: Game, id: string) { if (g.meta.hats.includes(id)) { g.meta.hat = id; hooks.changed(); } },
  setWardrobeItem(g: Game, category: WardrobeCategory, id: string) {
    if (!g.meta.wardrobe[category]?.includes(id)) return false;
    g.meta.wardrobeEquipped[category] = id;
    hooks.changed();
    return true;
  },
  /** Gardırop: karakter renkleri. Yalnız verilen alanlar değişir; değerler 0..0xffffff / saç modeli 0..3. */
  setOutfit(g: Game, part: Partial<Outfit>) {
    const o = g.meta.outfit;
    for (const k of ['shirt', 'pants', 'hair', 'skin'] as const) {
      const v = part[k];
      if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffff) o[k] = v;
    }
    const hs = part.hairStyle;
    if (typeof hs === 'number' && Number.isInteger(hs) && hs >= 0 && hs <= HAIR_STYLES.length - 1) o.hairStyle = hs;
    hooks.changed();
  },
  /** Tekne adı (en çok 20 karakter), boya ve bayrak; yalnız sahip olunanlar seçilir. */
  setBoatLook(g: Game, part: { name?: string; paint?: string; flag?: string }) {
    if (typeof part.name === 'string') g.boat.name = part.name.replace(/[\u0000-\u001f<>]/g, '').slice(0, BOAT_NAME_MAX);
    if (typeof part.paint === 'string' && g.meta.boatPaints.includes(part.paint)) g.boat.paint = part.paint;
    if (typeof part.flag === 'string' && g.meta.boatFlags.includes(part.flag)) g.boat.flag = part.flag;
    hooks.changed();
  },
  /**
   * Kasa/sandık açar. Sonuç seed'den belirlenir (istemci animasyonu sonucu önceden bilir; sunucu aynı seed ile aynı sonucu bulur).
   * Eski ödül tekrar çıkarsa sikkeye çevrilir. Dönüş: { id, dupe, coins }.
   */
  openCrate(g: Game, source: CrateSource, seed: number) {
    const item = rollCrateItem(seeded(seed));
    let dupe = false, coins = 0;
    const unit = Math.max(1, Math.round(basePrice(g.rod.lvl) * 10));
    if (item.kind === 'coins') coins = Math.round(basePrice(g.rod.lvl) * (item.amount ?? 1));
    else if (item.kind === 'pearl') g.meta.pearls += item.amount ?? 1;
    else if (item.kind === 'mat' && item.mat) g.mats[item.mat] += item.amount ?? 1;
    else {
      const ok = item.kind === 'hat' ? grantHat(g, item.ref!) : item.kind === 'skin' ? grantRodSkin(g, item.ref!) : item.kind === 'paint' ? grantBoatPaint(g, item.ref!) : item.kind === 'flag' ? grantBoatFlag(g, item.ref!) : grantWardrobeItem(g, item.ref!);
      if (!ok) { dupe = true; coins = unit * DUPE_COIN[item.rarity]; }
    }
    if (coins > 0) { g.coins += coins; g.earned += coins; }
    hooks.changed();
    void source;
    return { id: item.id, dupe, coins };
  },
  /** Hazine haritasının noktasında kazıyı bitirir (harita tek kullanımlık). Kasa açılışı ayrı: openCrate. */
  digMap(g: Game, spot: number) {
    const i = g.maps.indexOf(spot);
    if (i < 0) return false;
    g.maps.splice(i, 1);
    hooks.changed();
    return true;
  },
  /** Gezgin tüccardan kozmetik al (sikkeyle). */
  buyOffer(g: Game, idx: number) {
    const o = g.event?.id === 'tuccar' ? g.event.offers[idx] : undefined;
    if (!o || o.sold || g.coins < o.price) return false;
    const ok = o.kind === 'hat' ? grantHat(g, o.ref) : o.kind === 'skin' ? grantRodSkin(g, o.ref) : o.kind === 'paint' ? grantBoatPaint(g, o.ref) : o.kind === 'flag' ? grantBoatFlag(g, o.ref) : grantWardrobeItem(g, o.ref);
    if (!ok) return false;
    g.coins -= o.price; o.sold = true;
    return done('buy', { title: 'Tüccardan alındı' });
  },
  /** Şişe / misafir balıkçı hediyesini alır (olay başına bir kez). */
  claimEvent(g: Game) {
    const ev = g.event;
    if (!ev || ev.done || (ev.id !== 'sise' && ev.id !== 'misafir')) return false;
    ev.done = true; ev.left = Math.min(ev.left, 25);
    const r = eventReward(g, ev.id);
    const bait = r.baitId ? BAITS.find((b) => b.id === r.baitId) : null;
    hooks.toast(ev.id === 'sise'
      ? (r.map ? '🗺️ Şişeden hazine haritası çıktı!' : `🍾 Şişeden: ${r.coins ? fmt(r.coins) + ' sikke' : `${r.baitN} ${bait?.name}`}`)
      : `🎁 Misafir balıkçının hediyesi: ${fmt(r.coins)} sikke + ${r.baitN} ${bait?.name}`);
    return done('fanfare');
  },
  /** Martı kıyı kasasından en düşük seviyeli 1 balığı ödünç alır (süre dolunca ya da ürkütülünce geri döner). */
  gullSteal(g: Game, r: number) {
    const s = g.shore[r];
    if (!s || g.gull) return false;
    let best: string | null = null, bl = 1e9;
    for (const k of Object.keys(s)) { const p = pk(k); const v = p.level * 10 + p.z; if (v < bl) { bl = v; best = k; } }
    if (!best) return false;
    stockAdd(s, best, -1);
    g.gull = { key: best, r, left: GULL.recover };
    hooks.changed();
    return true;
  },
  /** Oyuncu martıyı ürkütür: balık kovaya (yer yoksa kasaya) geri gelir. */
  gullScare(g: Game) {
    const gu = g.gull;
    if (!gu) return false;
    g.gull = null;
    if (stockRoom(g, 'kova') >= 1) stockAdd(g.kova, gu.key, 1); else stockAdd(g.shore[gu.r], gu.key, 1);
    hooks.changed();
    return true;
  },
  stormLoss(g: Game) {
    for (const key of Object.keys(g.hold)) delete g.hold[key];
    hooks.changed();
    hooks.persist();
    return true;
  },
  setRodSkin(g: Game, id: string) { if (g.meta.rodSkins.includes(id)) { g.meta.rodSkin = id; hooks.changed(); } },
};

export const sizeLabel = (level: number, z: number) => `${z === 0 ? '' : SIZES[z].name + ' '}${fishByLevel(level).name}`;
