// Yönetim paneli (sekmeli), pazar ve aktarım panelleri.
import { Fragment, useState, type ReactNode } from 'react';
import { BOSS_REWARDS } from '../data/bossRewards';
import { SEASON_DAYS, seasonOf } from '../data/seasons';
import { QUIRKS } from '../data/quirks';
import { NPC_NAME_MAX, defaultNpcName } from '../data/names';
import { BOAT_FLAGS, BOAT_NAME_MAX, BOAT_PAINTS, COLOR_PALETTE, HAIR_PALETTE, HAIR_STYLES, ROD_SKINS, SKIN_TONES, type Outfit } from '../data/cosmetics';
import { hatBonusText, type HatDef } from '../data/balance';
import { ACHIEVEMENTS, BAITS, BOAT, BUILDINGS, COST, FURNACE, HATS, MARKET_DEMAND, MIGRATE_VLVL, RAIL, RODS, SIZES, SUB_MAX, TALENTS, TRAITS, VILLAGE_REP, type Mats } from '../data/balance';
import { FISH, REGIONS, fishByLevel, regionOfLevel } from '../data/fish';
import { sizeLabel, stockOf, stockRoom, type StockName } from '../game/actions';
import { gatherYield, nextGatherTier } from '../game/gatherYield';
import {
  hatDef, autoRate, baitExtraIncome, baitTargets, basePrice, benchCost, benchSlots, buildCost, canPay, classCap, cleanOutCap, cleanerCps, clicksFor, machineCps, effLuck, fisherInterval, gatherClicks, goldSpotChance, goldSpotDuration, spotLife, spotRadius,
  MAT_HINT, brickRate, buildBlocks, furnaceSlots, hireBlocks, hireMats, hireTugla, hutCap, hutUpBlocks, hutUpCost, payBlocks, type Block,
  fmt, fotdMult, holdCap, holdUsed, keyValue, knifeCap, knifeCost, kovaCap, lineCost, luckCap, marketBudget, marketCap, matPrice, npcCap,
  npcCount, offlineEff, offlineLimit, pearlsForMigrate, porterCap, porterRate, pw, queueCap, railRate, rawValue, regionComplete, regionUnlocked, regionReqs, nextRegion,
  rodCap, rodCost, rodDef, sellerRate, shoreCap, villageLevel, workerRate, workerSlots, matchesMarketDemand, boatSpeed,
} from '../game/logic';
import { mk, pk, stockCount, type DemandKind, type Game, type NpcClass, type Stock } from '../game/state';
import { A, bump, doMigrate, exportSave, importSave, isRemote, resetAll, save } from '../game/store';
import { api } from '../net/api';
import { useNetState } from '../net/session';
import { bottleneck } from '../game/tick';
import { telemetry } from '../game/telemetry';
import { guideHook, setUi, type Tab, type UiState } from '../game/ui';
import { KNIFE_NAMES, ROD_NAMES } from '../three/models';
import { FishIcon } from './FishIcon';
import { Icon } from './Icon';

const joinMats = (parts: [number, string][]): ReactNode => parts.map(([n, e], i) => <span key={e}>{i > 0 && ' · '}{fmt(n)} <Icon emoji={e} /></span>);
export const costText = (c: Mats): ReactNode => {
  const parts = ([[c.coins, '🪙'], [c.wood ?? 0, '🪵'], [c.stone ?? 0, '🪨'], [c.iron ?? 0, '⛓️'], [c.tugla ?? 0, '🧱']] as [number, string][]).filter(([n]) => n);
  return parts.length ? joinMats(parts) : 'Bedava';
};
const RED = { color: 'var(--bad)' } as const;
const YELLOW = { color: '#f2c94c' } as const;
/** Engelleri kırmızı yazar; malzeme eksikse nereden bulunacağını ipucu olarak ekler. */
function BlockList({ blocks }: { blocks: Block[] }) {
  if (!blocks.length) return null;
  const hints = [...new Set(blocks.filter((b) => b.mat).map((b) => MAT_HINT[b.mat!]))];
  return <>
    <small className="block" style={RED}>{blocks.map((b) => b.text).join(' · ')}</small>
    {hints.map((h) => <small key={h} className="block muted">💡 {h}</small>)}
  </>;
}
const missingText = (g: Game, c: Mats): ReactNode => {
  const b = payBlocks(g, c);
  return b.length ? <BlockList blocks={b} /> : undefined;
};
const STATE = { r: 'çiğ', s: 'soyulmuş', t: 'temiz soyulmuş' };
const DEMAND_LABELS: Record<DemandKind, string> = { big: 'İri balık', clean_catch: 'Temiz av', cleaned: 'Soyulmuş balık', behavior: 'Davranış talebi' };
const BEHAVIOR_LABELS = { titrek: 'Titrek', agir: 'Ağır', duzenli: 'Düzenli', hamle: 'Hamle', direncli: 'Dirençli' } as const;
const tier = (lvl: number) => Math.min(4, Math.floor((lvl - 1) / 10));
const fmtPow = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 1 });

function Row(p: { icon: string; name: string; sub?: string; desc: ReactNode; btn?: ReactNode; disabled?: boolean; onClick?: () => void; note?: string; reason?: ReactNode; preview?: ReactNode }) {
  return (
    <div className="upgrade">
      <Icon emoji={p.icon} className="big" />
      <div>
        <b>{p.name}</b> {p.sub && <small>{p.sub}</small>}
        <small className="block">{p.desc}</small>
        {p.preview && <small className="block muted">Etki: {p.preview}</small>}
        {p.reason && (typeof p.reason === 'string' ? <small className="block" style={RED}>{p.reason}</small> : p.reason)}
      </div>
      {p.note ? <span className="note">{p.note}</span> : p.btn && <button className="btn" disabled={p.disabled} onClick={p.onClick}>{p.btn}</button>}
    </div>
  );
}
/** Tek sikke maliyetli, seviyeli yükseltme satırı. */
function Up(p: { g: Game; icon: string; name: string; lvl: number; max: number; cost: number; desc: ReactNode; buy: () => void; capNote?: string; preview?: ReactNode }) {
  const maxed = p.lvl >= p.max;
  return <Row icon={p.icon} name={p.name} sub={`sv ${p.lvl}${maxed ? '' : ` → ${p.lvl + 1}`} / ${p.max}`}
    desc={<>{p.desc}{p.preview && !maxed && <small className="block muted">Etki: {p.preview}</small>}</>}
    reason={!maxed && p.g.coins < p.cost ? `Eksik kaynak: ${fmt(p.cost - p.g.coins)} 🪙` : undefined}
    note={maxed ? (p.capNote ?? 'Son seviye') : undefined}
    btn={`${fmt(p.cost)} 🪙`} disabled={p.g.coins < p.cost} onClick={p.buy} />;
}

export function Stacks({ s, g, action, empty }: { s: Stock; g: Game; action?: (key: string) => ReactNode; empty?: string }) {
  const keys = Object.keys(s).sort((a, b) => rawValue(b) - rawValue(a));
  if (!keys.length) return <p className="muted">{empty ?? 'Boş.'}</p>;
  return (
    <ul className="list">
      {keys.map((key) => {
        const p = pk(key);
        const demandKind = g.marketDemand.kind;
        const demandMatch = demandKind !== null && g.marketDemand.progress < g.marketDemand.target &&
          matchesMarketDemand(demandKind, key, g.marketDemand.behavior);
        return (
          <li key={key}>
            <FishIcon level={p.level} z={p.z} cleaned={p.k !== 'r'} w={44} />
            <div>
              <b>{sizeLabel(p.level, p.z)}</b> <small>sv {p.level} · {STATE[p.k]}{p.a ? ' · ★ temiz av' : ''}{p.q ? ` · ${QUIRKS[p.q - 1]?.emoji ?? ''} ${QUIRKS[p.q - 1]?.name ?? ''}` : ''} ×{s[key]}</small>
              <small className="block">tanesi {fmt(keyValue(g, key))} 🪙{p.level === g.day.fotd ? ' · günün balığı' : ''}{demandMatch && demandKind !== null && ` · talep ×${MARKET_DEMAND.multipliers[demandKind].toLocaleString('tr-TR')}`}</small>
            </div>
            {action?.(key)}
          </li>
        );
      })}
    </ul>
  );
}

// ------------------------------------------------------------------ sekmeler
/** Makara/misina için önerilen seviye: olta seviyesi / 2,5. Altındaysa sarı uyarı. */
const subRecommend = (g: Game) => Math.min(SUB_MAX, Math.round(g.rod.lvl / 2.5));
function SubHint({ g, lvl, effect }: { g: Game; lvl: number; effect: string }) {
  const rec = subRecommend(g), low = lvl < rec;
  return <small className="block" style={low ? YELLOW : undefined}>
    {low ? '⚠ ' : ''}Bu olta seviyesi için önerilen: ~{rec} (olta sv {g.rod.lvl} / 2,5){low ? ` · şu an ${lvl}, önerinin ${rec - lvl} altında` : ' · yeterli'}. Etkisi: {effect}.
  </small>;
}
function Olta({ g }: { g: Game }) {
  const currentFish = fishByLevel(g.rod.lvl);
  const next = fishByLevel(Math.min(50, g.rod.lvl + 1));
  const curRod = rodDef(g);
  return (
    <>
      <h2>{ROD_NAMES[tier(g.rod.lvl)]} · seviye {g.rod.lvl} ({curRod.name})</h2>
      <Up g={g} icon="🎣" name="Olta seviyesi" lvl={g.rod.lvl} max={rodCap(g)} cost={rodCost(g)} buy={() => A.buyRod('lvl')} capNote={g.rod.lvl >= 50 ? 'Son seviye' : 'Tavan: Olta Atölyesi kur'}
        desc="Gelen balıkların seviyesini belirler."
        preview={`sv ${currentFish.level} ${currentFish.name} (${fmt(basePrice(currentFish.level))} 🪙) → sv ${next.level} ${next.name} (${fmt(basePrice(next.level))} 🪙)`} />
      <Up g={g} icon="🌀" name="Makara" lvl={g.rod.reel} max={SUB_MAX} cost={pw(COST.reel, g.rod.reel)} buy={() => A.buyRod('reel')}
        desc={<>{`Çekme %${g.rod.reel * 4} hızlı; üst seviye balıkta yeşil bölge daha az daralır.`}<SubHint g={g} lvl={g.rod.reel} effect="makara: çekme ilerlemesi (balığı ne kadar hızlı çektiğin)" /></>}
        preview={`çekme +%${g.rod.reel * 4} → +%${(g.rod.reel + 1) * 4}`} />
      <Up g={g} icon="🧵" name="Misina" lvl={g.rod.line} max={SUB_MAX} cost={pw(COST.line, g.rod.line)} buy={() => A.buyRod('line')}
        desc={<>{`Kırmızıda ${(0.7 + g.rod.line * 0.12).toFixed(1)} sn dayanır; ${3 + Math.floor(g.rod.line / 5)} hata hakkı.`}<SubHint g={g} lvl={g.rod.line} effect="misina: hata toleransı ve kaçırma cezası (kırmızıda dayanma, hata hakkı)" /></>}
        preview={`${(0.7 + g.rod.line * 0.12).toFixed(1)} → ${(0.7 + (g.rod.line + 1) * 0.12).toFixed(1)} sn dayanma`} />
      <Up g={g} icon="🍀" name="Şans" lvl={g.rod.luck} max={luckCap(g)} cost={pw(COST.luck, g.rod.luck)} buy={() => A.buyRod('luck')} capNote={g.rod.luck >= SUB_MAX ? 'Son seviye' : 'Tavan: Deniz Feneri'}
        desc="Üst seviye balık ve İri, Dev, Altın boy olasılığı artar."
        preview={`şans katsayısı ×${effLuck(g).toFixed(2)} → ×${Math.min(1.25, effLuck(g) + 1 / SUB_MAX).toFixed(2)}`} />
      <Up g={g} icon="🪣" name="Kova" lvl={g.bucket} max={COST.bucket.max} cost={pw(COST.bucket, g.bucket)} buy={A.buyBucket}
        desc={`Üstünde taşıdığın balık: ${kovaCap(g)} → ${kovaCap(g) + 5}.`} />
      <h2 style={{ marginTop: 14 }}>Olta seçimi</h2>
      {RODS.map((r) => {
        const owned = g.rod.owned.includes(r.id);
        const sel = g.rod.selected === r.id;
        return (
          <Row key={r.id} icon={r.icon} name={r.name} sub={sel ? 'Seçili' : owned ? 'Sahipsin' : undefined} desc={r.desc}
            note={sel ? 'Kullanımda' : undefined}
            btn={owned ? 'Seç' : `${fmt(r.cost)} 🪙`}
            disabled={!owned && g.coins < r.cost}
            onClick={() => (owned ? A.selectRod(r.id) : A.buyRodModel(r.id))} />
        );
      })}
      <h2 style={{ marginTop: 14 }}>Yem</h2>
      <p className="muted">Seçili yem her atışta 1 azalır; biterse oyun kilitlenmez, yemsiz devam edilir.</p>
      {BAITS.map((b) => {
        const count = g.bait.counts[b.id] ?? 0;
        const sel = g.bait.selected === b.id;
        return (
          <div className="upgrade" key={b.id}>
            <Icon emoji={b.icon} className="big" />
            <div>
              <b>{b.name}</b> <small>{b.id === 'yemsiz' ? 'Sınırsız' : `elde ${count} adet`}{sel ? ' · Seçili' : ''}</small>
              <small className="block">{b.desc}</small>
              {b.targets.length > 0 && <small className="block muted">Çektiği türler: {b.targets.filter((id) => {
                const fish = FISH.find((f) => f.id === id);
                return fish && regionUnlocked(g, regionOfLevel(fish.level));
              }).map((id) => FISH.find((f) => f.id === id)?.name ?? id).join(', ')}</small>}
              {b.pack > 0 && <small className="block muted">Birim fiyat: {fmt(b.cost / b.pack)} 🪙 · Bekleme -%{Math.round((1 - b.waitMult) * 100)} · Tahmini ek gelir / yem: {REGIONS.filter((r) => regionUnlocked(g, r.id) && baitTargets(b.id, r.id, g.rod.lvl).length > 0).map((r) => {
                const extra = baitExtraIncome(g, b.id, r.id);
                return `${r.name} ${fmt(extra)} 🪙${extra < b.cost / b.pack ? ' (maliyetin altında)' : ''}`;
              }).join(' · ')}</small>}
            </div>
            <div className="row">
              {sel ? <span className="note">Kullanımda</span>
                : <button className="btn small ghost" disabled={b.id !== 'yemsiz' && count <= 0} onClick={() => A.selectBait(b.id)}>Seç</button>}
              {b.pack > 0 && <button className="btn small" disabled={g.coins < b.cost} onClick={() => A.buyBait(b.id)}>+{b.pack} · {fmt(b.cost)} 🪙</button>}
            </div>
          </div>
        );
      })}
      <h2 style={{ marginTop: 14 }}>Bölgeler</h2>
      <ul className="list">
        {REGIONS.map((r) => (
          <li key={r.id} className={nextRegion(g) === r.id ? 'next-region' : undefined}>
            <Icon emoji={regionUnlocked(g, r.id) ? '✅' : '🔒'} className="big" />
            <div><b>{r.name}</b> <small>sv {r.min}–{r.max}{g.boss[r.id] ? ' · patron yakalandı 👑' : ''}{regionComplete(g, r.id) ? ' · tamam: +%10' : ''}</small>
              {nextRegion(g) === r.id && <span className="chip warn next-tag">Sıradaki</span>}
              {regionUnlocked(g, r.id)
                ? <small className="block">{r.id >= 3 ? 'Tekneyle kıyıdan uzaklaş.' : 'İskelesine yürü, ucunda olta at.'}</small>
                : regionReqs(g, r.id).map((q) => (
                  <small className="block req" key={q.label}>{q.ok ? '✓' : '○'} {q.label}{q.need > 1 ? ` ${q.cur}/${q.need}` : ''}
                    <span className="reqbar"><i style={{ width: `${(q.cur / q.need) * 100}%` }} /></span></small>
                ))}</div>
          </li>
        ))}
      </ul>
    </>
  );
}

function Bicak({ g }: { g: Game }) {
  const same = clicksFor(g.knife.lvl, 0, g.knife.lvl), up = clicksFor(g.rod.lvl, 0, g.knife.lvl);
  const nextUp = clicksFor(g.rod.lvl, 0, g.knife.lvl + 1);
  const nextTool = { ...g, knife: { ...g.knife, tool: g.knife.tool + 1 } };
  const nextGather = nextGatherTier(g.knife.tool);
  const nextCrit = { ...g, knife: { ...g.knife, crit: g.knife.crit + 1 } };
  const goldSpotInfo = (game: Game) => {
    const chance = goldSpotChance(game);
    return chance > 0 ? `her ~${Math.round(1 / chance)} balıkta çıkar ve ${goldSpotDuration(game).toFixed(2)} sn sürer` : 'kapalı';
  };
  return (
    <>
      <h2>{KNIFE_NAMES[tier(g.knife.lvl)]} · seviye {g.knife.lvl}</h2>
      <Up g={g} icon="🔪" name="Bıçak seviyesi" lvl={g.knife.lvl} max={knifeCap(g)} cost={knifeCost(g)} buy={() => A.buyKnife('lvl')} capNote={g.knife.lvl >= 50 ? 'Son seviye' : 'Tavan: Bıçakçı kur'}
        desc={`Aynı seviye balık ${same} tık. Bıçak seviyesi hedef noktasını büyütüp daha uzun tutar.`}
        preview={`sv ${g.rod.lvl} balık: ${up} → ${nextUp} tık`} />
      <Up g={g} icon="💥" name="Kritik tık" lvl={g.knife.crit} max={COST.crit.max} cost={pw(COST.crit, g.knife.crit)} buy={() => A.buyKnife('crit')}
        desc={g.knife.crit === 0 ? 'Seviye 0: altın nokta kapalı.' : `Altın nokta ${goldSpotInfo(g)}.`}
        preview={`Şimdi: ${goldSpotInfo(g)} → Sonraki: ${goldSpotInfo(nextCrit)}`} />
      <Up g={g} icon="✋" name="Basılı tutarak soyma" lvl={g.knife.auto} max={COST.auto.max} cost={pw(COST.auto, g.knife.auto)} buy={() => A.buyKnife('auto')}
        desc={g.knife.auto ? `Basılı tutunca saniyede ${autoRate(g).toFixed(1)} tık. Kombo yine elle tıklayanı ödüllendirir.` : 'Tıklamak yormasın: basılı tutunca kendisi tıklar.'}
        preview={`${autoRate(g).toFixed(1)} → ${(3 + (g.knife.auto + 1) * 0.5).toFixed(1)} tık / sn`} />
      <Up g={g} icon="🪓" name="Alet (balta ve kazma)" lvl={g.knife.tool} max={COST.tool.max} cost={pw(COST.tool, g.knife.tool)} buy={() => A.buyKnife('tool')}
        desc={`Ağaç ve kaya dört isabette biter; her birinden ${gatherYield(g.knife.tool)} kaynak alırsın. Noktalar ağaçta ${spotLife(g, 'wood').toFixed(1)} sn, kayada ${spotLife(g, 'stone').toFixed(1)} sn kalır (isabet alanı ${Math.round(spotRadius(g, 'wood'))} / ${Math.round(spotRadius(g, 'stone'))} px). Soyma hedefi de büyür ve daha uzun kalır.`}
        preview={`ağaç ${fmtPow(gatherClicks(g, 'wood'))} → ${fmtPow(gatherClicks(nextTool, 'wood'))} tık, kaya ${fmtPow(gatherClicks(g, 'stone'))} → ${fmtPow(gatherClicks(nextTool, 'stone'))} tık · alan ${Math.round(spotRadius(g, 'wood'))} → ${Math.round(spotRadius(nextTool, 'wood'))} px · ödül ×${gatherYield(g.knife.tool)}${nextGather ? ` → ×${nextGather.amount} (alet ${nextGather.level})` : ' · son kademe'}`} />
      <p className="muted">Odun ve taş: koruda ağaca ya da taşlıkta kayaya yaklaş; üstünde çıkan 4 noktaya tıkla veya dokun (basılı tutma saymaz). Süresi dolan noktanın yerine yenisi gelir, ceza yoktur.</p>
      <h2 style={{ marginTop: 14 }}>Tezgâhlar</h2>
      <Row icon="🧰" name="Soyma tezgâhı" sub={`${g.benches} / ${benchSlots(g)} yer`} desc="Her tezgâhta bir kişi çalışır: sen ya da bir soyucu. Soyulmuş balık 2,5 kat, temiz soyma 3 kat eder."
        preview={g.benches < benchSlots(g) ? `tezgâh ${g.benches} → ${g.benches + 1}, çıkış kapasitesi ${cleanOutCap(g)} → ${cleanOutCap(g) + 10}` : undefined}
        note={g.benches >= benchSlots(g) ? (g.benches >= 10 ? 'Dolu' : 'Yer: Balıkhane') : undefined} btn={`${fmt(benchCost(g))} 🪙`} disabled={g.coins < benchCost(g)} onClick={A.buyBench} />
      <Up g={g} icon="📥" name="Kuyruk kapasitesi" lvl={g.queueLvl} max={COST.queue.max} cost={pw(COST.queue, g.queueLvl)} buy={A.buyQueue}
        desc={`Tezgâh başına bekleyen balık: ${5 + g.queueLvl * 3}. Toplam ${queueCap(g)}.`}
        preview={`${queueCap(g)} → ${queueCap(g) + Math.max(1, g.benches) * 3} toplam balık`} />
    </>
  );
}

function Firin({ g }: { g: Game }) {
  const n = furnaceSlots(g), f = g.furnace;
  if (n === 0) return <p className="muted">🧱 <b>Tuğla fırını</b> Taş Ocağı 1 kurulunca açılır (köy sv 3). Tuğla satın alınamaz; Kulübe 2 ve sonrası, Hamal ve Soyucu için gerekir.</p>;
  const ready = f.done.slice(0, n).reduce((a, b) => a + b, 0);
  const idle = f.left.slice(0, n).filter((l, i) => l <= 0 && f.done[i] === 0).length;
  const recipe = { coins: 0, stone: FURNACE.stone, wood: FURNACE.wood };
  const canStart = idle > 0 && canPay(g, recipe);
  return (
    <>
      <h2>🧱 Tuğla fırını · {n} yuva · elde {fmt(g.mats.tugla)} 🧱</h2>
      <p className="muted">Tarif: {FURNACE.stone} 🪨 + {FURNACE.wood} 🪵 → 1 🧱, {FURNACE.time} sn. Sen yokken de pişer; biten tuğla yuvada bekler (en fazla {n}), "Topla" ile alırsın. Taş Ocağı seviyesi yuva sayısını artırır. Ocakçı (işçi) aynı tarifle kişi başı dakikada {(brickRate(g) * 60).toFixed(2)} tuğla pişirir.</p>
      <div className="assign">
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className={f.done[i] ? 'on' : ''}>Yuva {i + 1}: <b>{f.done[i] ? '✅ hazır' : f.left[i] > 0 ? `🔥 ${Math.ceil(f.left[i])} sn` : 'boş'}</b></span>
        ))}
      </div>
      <div className="row">
        <button className="btn" disabled={!canStart} onClick={() => A.furnaceStart(false)}>Pişir (1 yuva)</button>
        <button className="btn ghost" disabled={!canStart} onClick={() => A.furnaceStart(true)}>Boş yuvaların hepsini doldur</button>
        <button className="btn" disabled={ready === 0} onClick={() => A.furnaceCollect()}>Topla ({ready})</button>
      </div>
      {idle > 0 && !canPay(g, recipe) && missingText(g, recipe)}
    </>
  );
}
function Tavanlar({ g }: { g: Game }) {
  const s = workerSlots(g), w = g.npc.worker;
  const rows: [string, number, number, string][] = [
    ['Olta seviyesi', g.rod.lvl, rodCap(g), 'Olta Atölyesi'],
    ['Bıçak seviyesi', g.knife.lvl, knifeCap(g), 'Bıçakçı'],
    ['Şans', g.rod.luck, luckCap(g), 'Deniz Feneri'],
    ['NPC yeri', npcCount(g), npcCap(g), g.build.kulube < 10 ? 'Kulübe' : 'Kulübe seviyesi'],
    ['Tezgâh yeri', g.benches, benchSlots(g), 'Balıkhane'],
    ['Sınıf yükseltme', Math.max(g.npc.fisher.speed, g.npc.cleaner.speed, g.npc.porter.speed, g.npc.porter.cap, g.npc.seller.speed, g.npc.worker.speed, g.npc.fisher.bucket), classCap(g), 'Lonca'],
    ['Oduncu yeri', w.wood, s.wood, 'Oduncu Kampı'],
    ['Taşçı / ocakçı yeri', w.stone + w.brick, s.stone + s.brick, 'Taş Ocağı'],
  ];
  return (
    <div className="assign">
      {rows.map(([name, cur, cap, by]) => (
        <span key={name} style={cur >= cap ? RED : undefined} title={`Tavanı ${by} artırır`}>{name}: <b>{cur}/{cap}</b>{cur >= cap ? ` · tavan: ${by}` : ''}</span>
      ))}
    </div>
  );
}
function Koy({ g }: { g: Game }) {
  const vl = villageLevel(g), nextRep = VILLAGE_REP[vl];
  return (
    <>
      <h2>Köy seviyesi {vl} · itibar {fmt(g.rep)}{nextRep ? ` / ${fmt(nextRep)}` : ''}</h2>
      <p className="muted">İtibar: yeni tür, patron balık, sipariş, bina ve müze bağışından gelir. Malzeme: <Icon emoji="🪵" /> {fmt(g.mats.wood)} · <Icon emoji="🪨" /> {fmt(g.mats.stone)} · <Icon emoji="⛓️" /> {fmt(g.mats.iron)} · <Icon emoji="🧱" /> {fmt(g.mats.tugla)} (koruda ve taşlıkta topla, pazardan al, fırında pişir ya da işçiye bırak; tuğla satın alınamaz).</p>
      <h2 style={{ marginTop: 10 }}>Tavanlar</h2>
      <Tavanlar g={g} />
      <div style={{ marginTop: 10 }}><Firin g={g} /></div>
      <h2 style={{ marginTop: 14 }}>Binalar</h2>
      {BUILDINGS.map((b) => {
        const lvl = g.build[b.id], cost = buildCost(g, b.id), locked = vl < b.vlvl, maxed = lvl >= b.max;
        const blocks = maxed ? [] : buildBlocks(g, b.id);
        const hutUp = b.id === 'kulube' && g.build.kulube >= 10 ? hutUpBlocks(g) : null;
        const row = <Row key={b.id} icon={b.icon} name={b.name} sub={b.id === 'kulube' ? `${lvl} / ${b.max} adet` : `sv ${lvl} / ${b.max}`}
          desc={<>{b.desc}{maxed ? <> <b>Etki: {b.effect(lvl)}.</b></> : !locked && <> <b>Etki: {b.effect(lvl)} → {b.effect(lvl + 1)}.</b></>}</>}
          note={locked ? `Köy sv ${b.vlvl}` : maxed ? 'Tamam' : undefined}
          reason={blocks.length ? <BlockList blocks={blocks} /> : undefined}
          btn={costText(cost)} disabled={blocks.length > 0} onClick={() => A.build(b.id, b)} />;
        if (b.id !== 'kulube') return row;
        return (
          <Fragment key={b.id}>{row}
            {hutUp ? (
              <Row icon="🏘️" name="Kulübe seviyesi" sub={`Seviye ${g.kulubeLvl} / ${COST.kulubeLvl.max} · kulübe başına ${hutCap(g)} köylü`}
                desc={<>Tüm kulübeler birlikte büyür{g.kulubeLvl < COST.kulubeLvl.max && <>: kulübe başına {hutCap(g)} → {hutCap(g) + 1} köylü</>}.</>}
                note={g.kulubeLvl >= COST.kulubeLvl.max ? 'Tamam' : undefined}
                reason={hutUp.length ? <BlockList blocks={hutUp} /> : undefined}
                btn={<>Kulübeleri büyüt · {costText(hutUpCost(g))}</>} disabled={hutUp.length > 0} onClick={() => A.upgradeHuts()} />
            ) : <p className="muted">10 kulübe kurulunca kulübeler büyütülebilir</p>}
          </Fragment>
        );
      })}
    </>
  );
}

const CLASS_NAME = { fisher: 'Balıkçı', cleaner: 'Soyucu', porter: 'Hamal', seller: 'Satıcı', worker: 'İşçi' } as const;
/** Köylü adları: kalem simgesiyle yeniden adlandır (en çok 16 karakter). */
function NpcNames({ g }: { g: Game }) {
  const [edit, setEdit] = useState<{ c: NpcClass; i: number; v: string } | null>(null);
  const classes = (['fisher', 'cleaner', 'porter', 'seller', 'worker'] as NpcClass[]).filter((c) => g.npc[c].n > 0);
  if (!classes.length) return null;
  const commit = () => { if (edit) A.renameNpc(edit.c, edit.i, edit.v); setEdit(null); };
  return (
    <details className="npcnames">
      <summary>✏️ Köylü adları</summary>
      {classes.map((c) => (
        <div key={c} className="assign">
          <b>{CLASS_NAME[c]}</b>
          {Array.from({ length: Math.min(g.npc[c].n, 40) }, (_, i) => {
            const name = g.npc[c].names[i] || defaultNpcName(c, i);
            return edit && edit.c === c && edit.i === i
              ? <span key={i}><input className="nameinput" autoFocus maxLength={NPC_NAME_MAX} value={edit.v} onChange={(e) => setEdit({ ...edit, v: e.target.value })} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') commit(); if (e.key === 'Escape') setEdit(null); }} onBlur={commit} /></span>
              : <span key={i}>{name} <button title="Adını değiştir" aria-label={`${name} adını değiştir`} onClick={() => setEdit({ c, i, v: name })}>✏️</button></span>;
          })}
        </div>
      ))}
    </details>
  );
}

function Koyluler({ g }: { g: Game }) {
  const full = npcCount(g) >= npcCap(g), cc = classCap(g), n = g.npc;
  const hire = (cls: NpcClass, icon: string, desc: string, need?: string) => {
    const blocks = hireBlocks(g, cls), locked = blocks.some((b) => b.kind === 'tavan');
    return <Row icon={icon} name={CLASS_NAME[cls]} sub={`${n[cls].n} kişi`} desc={desc} note={need ?? (locked ? '🔒 Kilitli' : full ? 'Kulübe gerek' : undefined)}
      reason={blocks.length ? <BlockList blocks={blocks} /> : undefined}
      btn={<>Al · {costText(hireMats(g, cls))}</>} disabled={blocks.length > 0} onClick={() => A.hire(cls)} />;
  };
  /** boştaki köylüyü bu işe verebilir mi (AŞAMA 2 kilitleri: bina şartı + tuğla) */
  const canAssign = (cls: NpcClass) => n.idle > 0 && !hireBlocks(g, cls).some((b) => b.kind === 'tavan') && g.mats.tugla >= hireTugla(g, cls);
  const up = (cls: NpcClass, stat: string, name: string, desc: string, preview: ReactNode) => {
    const lvl = (n[cls] as unknown as Record<string, number>)[stat];
    const def = stat === 'haggle' ? COST.haggle : COST.classUp;
    return <Up g={g} icon="⬆️" name={name} lvl={lvl} max={Math.min(def.max, cc)} cost={pw(def, lvl)} buy={() => A.classUp(cls, stat)} desc={desc} preview={preview} capNote={lvl >= def.max ? 'Son seviye' : `Tavan: Lonca (sv ${cc}) – Lonca'yı yükselt`} />;
  };
  const slots = workerSlots(g), idleF = n.fisher.n - n.fisher.assign.reduce((a, b) => a + b, 0), idleW = n.worker.n - n.worker.wood - n.worker.stone - n.worker.iron - n.worker.brick;
  const idleC = g.rail.peelMode === 'machine' ? n.cleaner.n : Math.max(0, n.cleaner.n - g.benches);
  const portIdle = n.porter.n > 0 && g.rail.market && REGIONS.every((r) => !regionUnlocked(g, r.id) || g.rail.lines[r.id]);
  return (
    <>
      <h2>Köylüler · {npcCount(g)} / {npcCap(g)}</h2>
      <div className="jobs">
        <h3>İş dağılımı</h3>
        <p className="muted">Boşta köylü: <b>{n.idle}</b></p>
        <div className="assign">
          {([['fisher', '🎣', ''], ['cleaner', '🔪', idleC > 0 ? `${idleC} boşta` : ''], ['porter', '🧺', portIdle ? 'hatlar işi devraldı' : ''], ['seller', '🪙', ''], ['worker', '🪓', '']] as [NpcClass, string, string][]).map(([c, icon, hint]) => (
            <span key={c}>
              {icon} {CLASS_NAME[c]}: <b>{n[c].n}</b>{hint && <em> ({hint})</em>}
              <button disabled={n[c].n <= 0} onClick={() => A.unassignJob(c)}>−</button>
              <button disabled={!canAssign(c)} title={hireTugla(g, c) > 0 ? `İşe vermek ${hireTugla(g, c)} tuğla ister` : undefined} onClick={() => A.assignJob(c)}>+</button>
            </span>
          ))}
        </div>
      </div>
      <NpcNames g={g} />
      <p className="muted">Yükseltmeler sınıfın tamamına işler. Maaş yok; gider yalnız alım ve yükseltme. Sınıf yükseltme tavanı {cc} (Lonca ile artar).</p>
      <p className="muted">Kilitler: Balıkçı serbest · Satıcı için Pazar 1 · Hamal için Kulübe 2 + tuğla · Soyucu için Balıkhane 1 + tuğla. Tuğlayı Köy sekmesindeki fırında sen pişirirsin; sonra bu işi ocakçıya devredebilirsin.</p>
      {hire('fisher', '🎣', `Atandığı bölgede ${fisherInterval(g).toFixed(1)} sn'de bir balık tutar (sv ${n.fisher.mastery}, Normal ve İri).`)}
      {n.fisher.n > 0 && <>
        <Up g={g} icon="⭐" name="Balıkçı ustalığı" lvl={n.fisher.mastery} max={g.rod.lvl} cost={pw(COST.fisherMastery, n.fisher.mastery - 1)} buy={() => A.classUp('fisher', 'mastery')} desc="Tuttukları balığın seviyesi. Senin olta seviyeni geçemez." preview={`sv ${n.fisher.mastery} → sv ${n.fisher.mastery + 1} av`} capNote="Tavan: kendi oltan" />
        {up('fisher', 'speed', 'Balıkçı hızı', `Balık başına ${fisherInterval(g).toFixed(1)} sn.`, `${fisherInterval(g).toFixed(1)} → ${(fisherInterval(g) * 0.94).toFixed(1)} sn / balık`)}
        {up('fisher', 'bucket', 'Kıyı kasası', `Her kıyıda bekleyebilen balık: ${shoreCap(g)}.`, `${shoreCap(g)} → ${shoreCap(g) + 10} balık / kıyı`)}
        <div className="assign">
          {REGIONS.map((r) => (
            <span key={r.id} className={regionUnlocked(g, r.id) && n.fisher.mastery >= r.min ? '' : 'off'}>
              {r.name}: <b>{n.fisher.assign[r.id]}</b>
              <button onClick={() => A.assignFisher(r.id, -1)}>−</button><button onClick={() => A.assignFisher(r.id, 1)}>+</button>
            </span>
          ))}
          {idleF > 0 && <span>Boşta: {idleF}</span>}
        </div>
        <p className="muted">Bir bölgeye balıkçı koymak için ustalık o bölgenin en düşük seviyesine yetmeli. Açık deniz ve derin çukur için balıkçı teknesi gerekir: {n.fisher.assign[3] + n.fisher.assign[4]}/{g.boat.npcBoats} tekne kullanımda.</p>
      </>}
      {hire('cleaner', '🔪', `Tezgâhta saniyede ${cleanerCps(g).toFixed(1)} tık atar (bıçak sv ${n.cleaner.mastery}). Kombo yapmaz, temiz soyma bonusu almaz.`, g.benches === 0 ? 'Tezgâh gerek' : undefined)}
      {n.cleaner.n > 0 && <>
        <Up g={g} icon="⭐" name="Soyucu ustalığı" lvl={n.cleaner.mastery} max={g.knife.lvl} cost={pw(COST.cleanerMastery, n.cleaner.mastery - 1)} buy={() => A.classUp('cleaner', 'mastery')} desc="Soyucuların bıçak seviyesi. Senin bıçağını geçemez." preview={`${clicksFor(g.knife.lvl, 0, n.cleaner.mastery)} → ${clicksFor(g.knife.lvl, 0, n.cleaner.mastery + 1)} tık / sv ${g.knife.lvl} balık`} capNote="Tavan: kendi bıçağın" />
        {up('cleaner', 'speed', 'El hızı', `Saniyede ${cleanerCps(g).toFixed(1)} tık.`, `${cleanerCps(g).toFixed(1)} → ${(cleanerCps(g) * 1.149).toFixed(1)} tık / sn`)}
      </>}
      {hire('porter', '🧺', `Balığı kıyıdan balıkhaneye, oradan pazara taşır. Şu an dakikada ${(porterRate(g) * 60).toFixed(1)} balık.`)}
      {n.porter.n > 0 && <>
        {up('porter', 'speed', 'Yürüme hızı', 'Sefer süresi kısalır.', `${(porterRate(g) * 60).toFixed(1)} → ${(porterRate(g) * 60 / 0.95).toFixed(1)} balık / dk`)}
        {up('porter', 'cap', 'Taşıma kapasitesi', `Sefer başına ${porterCap(g)} balık.`, `${porterCap(g)} → ${porterCap(g) + (n.porter.cart ? 3 : 1)} balık / sefer`)}
        <Row icon="🛒" name="El arabası" desc="Hamal kapasitesi 3 katına çıkar." note={n.porter.cart ? 'Alındı' : undefined}
          reason={!n.porter.cart ? missingText(g, RAIL.cart) : undefined}
          btn={costText(RAIL.cart)} disabled={!canPay(g, RAIL.cart)} onClick={A.buyCart} />
      </>}
      {hire('seller', '🪙', `Pazardaki malı kendisi satar: dakikada ${(sellerRate(g) * 60).toFixed(1)} balık.`)}
      {n.seller.n > 0 && <>
        {up('seller', 'speed', 'Satış hızı', `Dakikada ${(sellerRate(g) * 60).toFixed(1)} balık.`, `${(sellerRate(g) * 60).toFixed(1)} → ${(sellerRate(g) * 60 * 1.2).toFixed(1)} balık / dk`)}
        {up('seller', 'haggle', 'Pazarlık', `Satıcının sattığı balık +%${n.seller.haggle * 2} eder.`, `+%${n.seller.haggle * 2} → +%${(n.seller.haggle + 1) * 2} satış değeri`)}
      </>}
      {hire('worker', '🪓', `Odun ve taş üretimi Alet seviyenle ölçeklenir: işçi başına dakikada ${(workerRate(g) * 60 * gatherYield(g.knife.tool)).toFixed(1)}; demir veya ocakçı üretimi bundan etkilenmez (ocakçı ${(brickRate(g) * 60).toFixed(2)} tuğla/dk).`)}
      {n.worker.n > 0 && <>
        {up('worker', 'speed', 'İşçi hızı', 'Üretim hızlanır.', `${(workerRate(g) * 60).toFixed(1)} → ${(workerRate(g) * 60 * 1.12).toFixed(1)} malzeme / dk`)}
        <div className="assign">
          {(['wood', 'stone', 'iron', 'brick'] as const).map((k) => (
            <span key={k} className={slots[k] ? '' : 'off'}><Icon emoji={{ wood: '🪵', stone: '🪨', iron: '⛓️', brick: '🧱' }[k]} /> {{ wood: 'Odun', stone: 'Taş', iron: 'Demir', brick: 'Ocakçı' }[k]}: <b>{n.worker[k]}</b>/{slots[k]}
              <button onClick={() => A.assignWorker(k, -1)}>−</button><button onClick={() => A.assignWorker(k, 1)}>+</button></span>
          ))}
          <span>Boşta: {idleW}</span>
        </div>
        <p className="muted">Stok: <Icon emoji="🪵" /> {fmt(g.mats.wood)} · <Icon emoji="🪨" /> {fmt(g.mats.stone)} · <Icon emoji="⛓️" /> {fmt(g.mats.iron)} · <Icon emoji="🧱" /> {fmt(g.mats.tugla)}. Ocakçı her tuğla için {FURNACE.stone} <Icon emoji="🪨" /> + {FURNACE.wood} <Icon emoji="🪵" /> tüketir; malzeme yoksa bekler.</p>
      </>}
      {g.build.oduncuKampi + g.build.tasOcagi > 0 && <div className="assign">
        <span>Yeni işçi nereye?</span>
        {([['least', 'En az stoklu malzeme'], ['wood', 'Odun'], ['stone', 'Taş'], ['iron', 'Demir'], ['brick', 'Ocakçı']] as const).map(([p, label]) => (
          <button key={p} className={n.worker.policy === p ? 'on' : ''} onClick={() => A.setWorkerPolicy(p)}>{label}</button>
        ))}
      </div>}
    </>
  );
}

export function FlowBar({ g }: { g: Game }) {
  const bn = bottleneck(g);
  return (
    <div className="flow">
      {['Tutulan', 'Taşınan', 'Soyulan', 'Satılan'].map((name, i) => (
        <span key={name} className={bn === i ? 'bad' : ''}>{name} <b>{g.flow[i].toFixed(1)}</b>/dk</span>
      ))}
    </div>
  );
}

function Hat({ g }: { g: Game }) {
  const r = g.rail, lc = lineCost(g), ra = g.build.rayAtolyesi;
  const lineCount = r.lines.filter(Boolean).length;
  const stocks: [string, number, number][] = [
    ['Kıyı kasaları', g.shore.reduce((a, s) => a + stockCount(s), 0), shoreCap(g) * 5], ['Tezgâh kuyruğu', stockCount(g.queue), queueCap(g)],
    ['Soyulmuş çıkış', stockCount(g.cleanOut), cleanOutCap(g)], ['Pazar stoğu', stockCount(g.market), marketCap(g)],
  ];
  return (
    <>
      <h2>Akış (dakikada balık)</h2>
      <FlowBar g={g} />
      <p className="muted">En düşük halka kırmızı yanar: neyi büyüteceğini buradan oku.</p>
      <div className="assign">{stocks.map(([n, c, cap]) => <span key={n} className={c >= cap ? 'full' : ''}>{n}: <b>{c}</b>/{cap}</span>)}</div>
      <h2 style={{ marginTop: 14 }}>Kurallar</h2>
      {!r.sorter ? (
        <div className="assign">
          <span>NPC balıkları nereye gitsin?</span>
          <button className={r.npcToMarket ? 'on' : ''} onClick={() => A.setRule({ npcToMarket: true })}>Çiğ sat (pazara)</button>
          <button className={!r.npcToMarket ? 'on' : ''} onClick={() => A.setRule({ npcToMarket: false })}>Soy (balıkhaneye)</button>
        </div>
      ) : (
        <div className="assign">
          <span>Seviye <b>{r.rawBelow}</b> altını çiğ sat
            <button onClick={() => A.setRule({ rawBelow: Math.max(1, r.rawBelow - 1) })}>−</button><button onClick={() => A.setRule({ rawBelow: Math.min(51, r.rawBelow + 1) })}>+</button></span>
          <button className={r.normalRaw ? 'on' : ''} onClick={() => A.setRule({ normalRaw: !r.normalRaw })}>Normal boyları çiğ sat: {r.normalRaw ? 'açık' : 'kapalı'}</button>
        </div>
      )}
      <h2 style={{ marginTop: 14 }}>Ray</h2>
      {ra < 1 && <p className="muted">Ray için Ray Atölyesi kur (köy seviyesi 5). O zamana kadar taşımayı hamallar yapar.</p>}
      {ra >= 1 && REGIONS.map((reg) => (
        <Row key={reg.id} icon="🛤️" name={`${reg.name} hattı`} desc="Bu kıyıdan balıkhaneye vagon işler; hamallar o hattan çekilir."
          note={r.lines[reg.id] ? 'Döşendi' : !regionUnlocked(g, reg.id) ? 'Bölge kilitli' : undefined}
          reason={!r.lines[reg.id] && regionUnlocked(g, reg.id) ? missingText(g, lc) : undefined}
          btn={costText(lc)} disabled={!canPay(g, lc)} onClick={() => A.buyLine(reg.id)}
          preview={`${lineCount} → ${lineCount + (r.lines[reg.id] ? 0 : 1)} hat · toplam ${(lineCount * railRate(g) * 60).toFixed(0)} → ${((lineCount + (r.lines[reg.id] ? 0 : 1)) * railRate(g) * 60).toFixed(0)} balık/dk`} />
      ))}
      {r.lines.some(Boolean) && <>
        <p className="muted">Hat başına dakikada {(railRate(g) * 60).toFixed(0)} balık.</p>
        <Up g={g} icon="🚃" name="Vagon sayısı" lvl={r.wagons} max={RAIL.wagons.max} cost={pw(RAIL.wagons, r.wagons)} buy={() => A.railUp('wagons')} desc={`Hat başına ${1 + r.wagons} vagon.`}
          preview={`${1 + r.wagons} → ${2 + r.wagons} vagon · ${(railRate(g) * 60).toFixed(0)} → ${(railRate({ ...g, rail: { ...r, wagons: r.wagons + 1 } }) * 60).toFixed(0)} balık/dk`} />
        <Up g={g} icon="💨" name="Vagon hızı" lvl={r.speed} max={RAIL.speed.max} cost={pw(RAIL.speed, r.speed)} buy={() => A.railUp('speed')} desc="Tur süresi kısalır."
          preview={`tur ${(30 * Math.pow(0.93, r.speed)).toFixed(1)} → ${(30 * Math.pow(0.93, r.speed + 1)).toFixed(1)} sn`} />
        <Up g={g} icon="📦" name="Vagon kapasitesi" lvl={r.cap} max={RAIL.cap.max} cost={pw(RAIL.cap, r.cap)} buy={() => A.railUp('cap')} desc={`Vagon başına ${10 + r.cap * 5} balık.`}
          preview={`${10 + r.cap * 5} → ${15 + r.cap * 5} balık/vagon`} />
      </>}
      {ra >= 1 && <>
        <Row icon="🔀" name="Dağıtıcı ve pazar rayı" desc="Soyulmuş balık pazara rayla gider; hamallara iş kalmaz." note={r.market ? 'Kuruldu' : ra < 2 ? 'Ray Atölyesi 2' : undefined}
          reason={!r.market && ra >= 2 ? missingText(g, RAIL.marketRail) : undefined}
          btn={costText(RAIL.marketRail)} disabled={!canPay(g, RAIL.marketRail)} onClick={() => A.buyRailExtra('market')} />
        <Row icon="🧮" name="Ayıklayıcı" desc="Kural yazarsın: hangi balık çiğ satılacak, hangisi soyulacak." note={r.sorter ? 'Kuruldu' : ra < 2 ? 'Ray Atölyesi 2' : undefined}
          reason={!r.sorter && ra >= 2 ? missingText(g, RAIL.sorter) : undefined}
          btn={costText(RAIL.sorter)} disabled={!canPay(g, RAIL.sorter)} onClick={() => A.buyRailExtra('sorter')} />
        <Row icon="⚙️" name="Soyma makinesi" sub={`${r.machines} / ${RAIL.machine.max}`} desc="NPC istemez, saniyede 3 tık; makine seviyesine kadar her çiğ balığı, her boyda soyar. İlk makinede seviye soyucu ustalığına çıkar."
          note={ra < 3 ? 'Ray Atölyesi 3' : r.machines >= RAIL.machine.max ? 'Dolu' : undefined}
          reason={ra >= 3 && r.machines < RAIL.machine.max && g.coins < pw(RAIL.machine, r.machines) ? `Eksik kaynak: ${fmt(pw(RAIL.machine, r.machines) - g.coins)} 🪙` : undefined}
          btn={`${fmt(pw(RAIL.machine, r.machines))} 🪙`} disabled={g.coins < pw(RAIL.machine, r.machines)} onClick={A.buyMachine} />
        {r.machines > 0 && <Up g={g} icon="⭐" name="Makine seviyesi" lvl={r.machineLvl} max={g.knife.lvl} cost={pw(COST.machineLevel, r.machineLvl - 1)} buy={A.machineUp} desc="Makinelerin ustalığı: bu seviyenin üstündeki balıkları da soyar ama yavaşlar, soyucu ustalığı gibi."
          preview={`ustalık sv ${r.machineLvl - 1} → sv ${r.machineLvl}`} capNote="Tavan: kendi bıçağın" />}
        {r.machines > 0 && <>
          <Up g={g} icon="💨" name="Makine hızı" lvl={r.machineSpeed} max={COST.machineSpeed.max} cost={pw(COST.machineSpeed, r.machineSpeed)} buy={A.machineSpeedUp} desc={`Makine başına saniyede ${machineCps(g).toFixed(1)} tık.`}
            preview={`${machineCps(g).toFixed(1)} → ${(3 * Math.pow(1.149, r.machineSpeed + 1)).toFixed(1)} tık / sn`} />
          <div className="assign">
            {([['npc', 'Soyucular'], ['machine', 'Makineler'], ['both', 'İkisi']] as const).map(([m, label]) => <button key={m} className={r.peelMode === m ? 'on' : ''} onClick={() => A.setPeelMode(m)}>{label}</button>)}
          </div>
          <div className="muted">{(() => {
            const f = (x: number) => (x < 10 ? x.toFixed(1) : fmt(x));
            return `Soyucular: ${f(Math.min(g.npc.cleaner.n, g.benches) * cleanerCps(g))} tık/sn (${Math.min(g.npc.cleaner.n, g.benches)} kişi, tezgâh sınırı ile) · Makineler: ${f(r.machines * machineCps(g))} tık/sn (${r.machines} makine)`;
          })()}</div>
          {r.peelMode === 'machine' && <p className="muted">Yalnız makineler soyar; soyucular boşta, Köylüler sekmesinden başka işe aktarılabilir.</p>}
        </>}
      </>}
    </>
  );
}

function BoatLook({ g }: { g: Game }) {
  const m = g.meta, b = g.boat;
  const commit = (v: string) => { if (v !== b.name) A.setBoatLook({ name: v }); };
  return (
    <>
      <h2 style={{ marginTop: 14 }}>Tekneni kişiselleştir</h2>
      <div className="wardrow"><b>Ad</b><input className="nameinput" key={b.name} defaultValue={b.name} maxLength={BOAT_NAME_MAX} placeholder="Tekne adı (en çok 20)" onBlur={(e) => commit(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} /></div>
      <div className="wardrow"><b>Boya</b><span className="swatches">{BOAT_PAINTS.map((p) => m.boatPaints.includes(p.id)
        ? <button key={p.id} className={'sw' + (b.paint === p.id ? ' on' : '')} style={{ background: p.color ? hex(p.color) : 'linear-gradient(135deg,#8a5a35 50%,#c8a45b 50%)' }} title={p.name} onClick={() => A.setBoatLook({ paint: p.id })} />
        : <span key={p.id} className="sw off" title={`Kilitli: ${p.source === 'boss' ? bossHint('paint', p.id) : p.source === 'event' ? 'köy olayı' : 'hazine/kasa'}`}>?</span>)}</span></div>
      <div className="wardrow"><b>Bayrak</b><span className="assign">{BOAT_FLAGS.map((f) => m.boatFlags.includes(f.id)
        ? <button key={f.id} className={b.flag === f.id ? 'on' : ''} onClick={() => A.setBoatLook({ flag: f.id })}>🚩 {f.name}</button>
        : <span key={f.id} className="off">??? <small className="block">{f.source === 'boss' ? bossHint('flag', f.id) : f.source === 'event' ? 'Köy olayından' : 'Hazine/kasadan'}</small></span>)}</span></div>
    </>
  );
}

function Tekne({ g }: { g: Game }) {
  const b = g.boat, next = BOAT.hullCost[b.hull + 1];
  return (
    <>
      <h2>{BOAT.hulls[b.hull].name}{b.hull ? ` · ambar ${holdUsed(g)}/${holdCap(g)}` : ''}</h2>
      <p className="muted">Tekneyle kıyıdan uzaklaştıkça balık seviyesi artar: {BOAT.band4} m'den sonra Açık Deniz (31–40), {BOAT.band5} m'den sonra Derin Çukur (41–50, 3. kademe gövde). Dev balık ambarda {Math.max(1, 4 - b.winch)} yer tutar. İskelenin ucunda [F] ile binersin.</p>
      {g.build.tersane === 0 && <p className="muted">Tekne için önce Tersane kur (köy seviyesi 6).</p>}
      {next && <Row icon="⛵" name={`Gövde: ${BOAT.hulls[b.hull + 1].name}`} desc={`Ambar ${BOAT.hulls[b.hull + 1].hold} balık, daha büyük ambar.${b.hull + 1 === 3 ? ' Derin Çukur açılır.' : ''}`}
        note={g.build.tersane < b.hull + 1 ? `Tersane ${b.hull + 1}` : undefined} btn={costText(next)} disabled={!canPay(g, next)} onClick={A.buyHull}
        preview={`ambar ${holdCap(g)} → ${BOAT.hulls[b.hull + 1].hold} balık `} />}
      {b.hull > 0 && <>
        <Up g={g} icon="⚙️" name="Motor" lvl={b.motor} max={BOAT.motor.max} cost={pw(BOAT.motor, b.motor)} buy={() => A.boatUp('motor')} desc="Sefer hızı artar."
          preview={`hız ${boatSpeed(g).toFixed(1)} → ${(9 * (1 + (b.motor + 1) * 0.1)).toFixed(1)}`} />
        <Up g={g} icon="🔦" name="Fener" lvl={b.lamp} max={BOAT.lamp.max} cost={pw(BOAT.lamp, b.lamp)} buy={() => A.boatUp('lamp')} desc="Gece Derin Çukur'da avlanırsın; fırtınada çekme cezası azalır."
          preview={`fırtına cezası -%${Math.round((b.lamp / 5) * 70)} → -%${Math.round(((b.lamp + 1) / 5) * 70)}`} />
        <Up g={g} icon="🏗️" name="Vinç" lvl={b.winch} max={BOAT.winch.max} cost={pw(BOAT.winch, b.winch)} buy={() => A.boatUp('winch')} desc={`Dev balık ambarda ${Math.max(1, 4 - b.winch)} yer tutar.`}
          preview={`Dev balık ${Math.max(1, 4 - b.winch)} → ${Math.max(1, 3 - b.winch)} yer`} />
      </>}
      <Row icon="🚤" name="Balıkçı teknesi (NPC)" sub={`${b.npcBoats} adet`} desc="Açık deniz ya da derin çukura atanan her balıkçıya bir tekne gerekir."
        note={g.build.tersane < 2 ? 'Tersane 2' : undefined} btn={`${fmt(pw(BOAT.npcBoat, b.npcBoats))} 🪙`} disabled={g.coins < pw(BOAT.npcBoat, b.npcBoats)} onClick={A.buyNpcBoat} />
      {b.hull > 0 && <BoatLook g={g} />}
      {stockCount(g.hold) > 0 && <><h2 style={{ marginTop: 14 }}>Ambar</h2><Stacks s={g.hold} g={g} /></>}
    </>
  );
}

function Pano({ g }: { g: Game }) {
  const f = fishByLevel(g.day.fotd);
  const c = g.contract;
  const have = (o: Game['orders'][number]) => [g.kova, g.market, g.cleanOut].reduce((sum, s) => sum + Object.keys(s).filter((k) => { const p = pk(k); return p.level === o.level && (o.cleaned ? p.k !== 'r' : p.k === 'r'); }).reduce((x, k) => x + s[k], 0), 0);
  return (
    <>
      <h2>Para Birimleri</h2>
      <div className="assign">
        <span><b><Icon emoji="🪙" /> Sikke: {fmt(g.coins)}</b><small className="block">Kazanım: balık satışı, sipariş, kontrat, sandık · Harcama: olta, bıçak, yem, bina, köylü, tekne, ray, malzeme</small></span>
        <span><b><Icon emoji="🦪" /> Deniz İncisi: {fmt(g.meta.pearls)}</b><small className="block">Kazanım: kontratlar, göç · Harcama: Göç sekmesinde kalıcı yetenekler</small></span>
      </div>
      <h2 style={{ marginTop: 14 }}>Kontratlar</h2>
      {c ? (
        <div className="upgrade">
          <Icon emoji="📋" className="big" />
          <div>
            <b>{c.title}</b> <small>Aktif · {c.progress}/{c.target}</small>
            <small className="block">{c.desc} · Ödül: {fmt(c.rewardCoins)} 🪙 + {c.rewardPearls} 🦪 + {c.rewardRep} itibar</small>
            <div className="meter"><i style={{ width: `${Math.min(100, (c.progress / c.target) * 100)}%`, background: c.progress >= c.target ? 'var(--good)' : 'var(--accent)' }} /></div>
          </div>
          <div className="row">
            <button className="btn" disabled={c.claimed || c.progress < c.target} onClick={A.claimContract}>Teslim et</button>
            <button className="btn ghost small" onClick={A.cancelContract}>İptal</button>
          </div>
        </div>
      ) : (
        <p className="muted">Bir kontrat seç; hedeflenen av, soyma veya satış ilerledikçe dolar ve iki para birimi kazandırır.</p>
      )}
      <h3>Normal Kontratlar</h3>
      {g.contractOffers.filter((o) => o.tier === 'normal').map((o) => (
        <Row key={o.id} icon="📋" name={o.title} sub={`Hedef: ${o.target}`}
          desc={`${o.desc} · Ödül: ${fmt(o.rewardCoins)} 🪙 + ${o.rewardPearls} 🦪 + ${o.rewardRep} itibar`}
          btn="Kabul et" disabled={!!c} onClick={() => A.acceptContract(o.id)} />
      ))}
      <h3>Usta Siparişleri</h3>
      {g.contractOffers.filter((o) => o.tier === 'usta').map((o) => (
        <Row key={o.id} icon="⭐" name={o.title} sub={`Hedef: ${o.target}`}
          desc={`${o.desc} · Ödül: ${fmt(o.rewardCoins)} 🪙 + ${o.rewardPearls} 🦪 + ${o.rewardRep} itibar`}
          btn="Kabul et" disabled={!!c} onClick={() => A.acceptContract(o.id)} />
      ))}
      <h2 style={{ marginTop: 14 }}>Günün balığı · {g.day.n}. gün</h2>
      {g.settings.seasons !== false && <p className="muted">{seasonOf(g.day).emoji} {seasonOf(g.day).name} · her mevsim {SEASON_DAYS} gün (yalnız görsel)</p>}
      <div className="upgrade"><FishIcon level={f.level} z={0} w={64} /><div><b>{f.name}</b> <small>sv {f.level}</small><small className="block">Bugün ×{fotdMult(g)} eder. Her oyun günü (20 dk) değişir.</small></div></div>
      {g.marketDemand.kind && <div className="upgrade">
        <Icon emoji="🛒" className="big" />
        <div>
          <b>Pazar talebi · {DEMAND_LABELS[g.marketDemand.kind]}{g.marketDemand.behavior ? ` · ${BEHAVIOR_LABELS[g.marketDemand.behavior]}` : ''}</b>
          <small className="block">{g.marketDemand.progress}/{g.marketDemand.target} balık · {Math.ceil(g.marketDemand.remaining)} sn kaldı</small>
          <div className="meter"><i style={{ width: `${Math.min(100, (g.marketDemand.progress / g.marketDemand.target) * 100)}%` }} /></div>
        </div>
      </div>}
      <h2 style={{ marginTop: 14 }}>Lonca Siparişleri</h2>
      {g.build.lonca === 0 && <p className="muted">Sipariş panosu Lonca kurulunca açılır (köy seviyesi 4).</p>}
      {g.build.lonca > 0 && g.orders.length === 0 && <p className="muted">Şu an sipariş yok; birkaç dakikada yenisi gelir.</p>}
      {g.orders.map((o) => {
        const n = have(o);
        return <Row key={o.id} icon="📜" name={`${o.count} ${o.cleaned ? 'soyulmuş' : 'çiğ'} ${fishByLevel(o.level).name}`} sub={`sv ${o.level} · ${Math.ceil(o.left / 60)} dk kaldı`}
          desc={`Elinde ${Math.min(n, o.count)}/${o.count} (kova, pazar stoğu, soyulmuş çıkış). Ödül ${fmt(o.reward)} 🪙 + ${o.rep} itibar.`} btn="Teslim et" disabled={n < o.count} onClick={() => A.deliver(o.id)} />;
      })}
    </>
  );
}

function Defter({ g }: { g: Game }) {
  const m = g.meta, found = Object.keys(m.log).length;
  return (
    <>
      <h2>Ansiklopedi · {found}/50 tür</h2>
      {REGIONS.map((r) => (
        <div key={r.id}>
          <p className="muted">{r.name} (sv {r.min}–{r.max}){regionComplete(g, r.id) ? ' · tamamlandı: bu bölgenin balığı +%10' : ''}</p>
          <div className="grid">
            {FISH.filter((f) => f.level >= r.min && f.level <= r.max).map((f) => {
              const e = m.log[f.level], don = m.museum.includes(f.level), inKova = Object.keys(g.kova).some((k) => pk(k).level === f.level), price = rawValue(mk(f.level, 0));
              return (
                <div key={f.id} className={'card' + (e ? '' : ' unknown')}>
                  <FishIcon level={f.level} z={0} w={76} dim={!e} />
                  <b>{e ? f.name : '???'}{f.boss ? ' 👑' : ''}</b>
                  <small>sv {f.level}</small>
                  <div className="dots">{SIZES.map((z, i) => <span key={z.id} title={`${z.name}: ${e?.[i] ?? 0}`} className={'dot ' + z.id + (e?.[i] ? ' got' : '')} />)}</div>
                  {g.build.muze > 0 && e && (don ? <small><Icon emoji="🏛️" /> müzede</small> : <button className="btn small don" title={inKova ? 'Kovadaki balığı müzeye bağışla' : `Müzeye bağışla: ${fmt(price)} sikke`} disabled={!inKova && g.coins < price} onClick={() => A.donate(f.level)}>{inKova ? 'Bağışla' : <><Icon emoji="🏛️" /> {fmt(price)} <Icon emoji="🪙" /></>}</button>)}
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <h2 style={{ marginTop: 14 }}>Garip balıklar · {QUIRKS.filter((_, i) => m.quirks[i + 1]).length}/{QUIRKS.length}</h2>
      <div className="assign">{QUIRKS.map((qd, i) => m.quirks[i + 1]
        ? <span key={qd.id} className="on" title={`+%${Math.round((qd.mult - 1) * 100)} değer`}>{qd.emoji} {qd.name} ×{m.quirks[i + 1]}</span>
        : <span key={qd.id} className="off">??? <small className="block">çok nadir</small></span>)}</div>
      <p className="muted">Müze: {m.museum.length} tür bağışlandı → kalıcı +%{m.museum.length} gelir.{g.build.muze === 0 ? ' (Müze kurulunca yakaladığın türleri bağışlarsın; kovada yoksa değeri kadar sikke ödenir.)' : ''}</p>
      <h2 style={{ marginTop: 14 }}>Başarımlar · {Object.keys(m.ach).length}/{ACHIEVEMENTS.length} (her biri +%1 gelir)</h2>
      <div className="assign">{ACHIEVEMENTS.map((a) => <span key={a.id} className={m.ach[a.id] ? 'on' : 'off'} title={a.desc}>{m.ach[a.id] ? <Icon emoji="🏆" /> : '▫️'} {a.name}<small className="block">{a.desc}</small></span>)}</div>
      <p className="muted" style={{ marginTop: 14 }}>🎩 Şapka ve görünüm seçimi artık <b>Gardırop</b> sekmesinde (pazarın yanındaki dolap, <kbd>E</kbd>). Şapkalar: {m.hats.length}/{HATS.length}.</p>
      <h2 style={{ marginTop: 14 }}>Rekorlar</h2>
      <p className="muted">En değerli balık: {fmt(m.records.bestFish)} 🪙 · en uzun kombo: {m.records.bestCombo} · toplam av: {fmt(m.records.totalCaught)} · bu tur kazanç: {fmt(g.earned)} 🪙 · oyun süresi: {(g.stats.playTime / 3600).toFixed(1)} sa</p>
    </>
  );
}

function Goc({ g }: { g: Game }) {
  const [sure, setSure] = useState(false);
  const vl = villageLevel(g), m = g.meta, trait = TRAITS.find((t) => t.id === m.trait);
  return (
    <>
      <h2>Göç · deniz incisi {m.pearls} · {m.migrations}. göç</h2>
      <p className="muted">Deniz incisi Pano'daki kontratlardan ve göçten kazanılır; aşağıdaki kalıcı yeteneklere harcanır. Köy seviyesi {MIGRATE_VLVL}'de yeni kıyıya göçebilirsin.</p>
      {trait && <p className="muted">Bu kıyı: <b>{trait.name}</b>: {trait.desc}</p>}
      <div className="row">
        {vl < MIGRATE_VLVL ? <span className="note">Köy seviyesi {vl} / {MIGRATE_VLVL}</span>
          : sure ? <><span className="muted">Bu tur sıfırlanacak, +{pearlsForMigrate(g)} inci alacaksın. Emin misin?</span><button className="btn danger" onClick={() => { doMigrate(); setSure(false); }}>Evet, göç et</button><button className="btn ghost" onClick={() => setSure(false)}>Vazgeç</button></>
          : <button className="btn" onClick={() => setSure(true)}>Yeni kıyıya göç et (+{pearlsForMigrate(g)} inci)</button>}
      </div>
      <h2 style={{ marginTop: 14 }}>Kalıcı yetenekler</h2>
      {TALENTS.map((t) => {
        const lvl = m.talents[t.id] ?? 0, cost = t.cost * (lvl + 1);
        return <Row key={t.id} icon="🦪" name={t.name} sub={`sv ${lvl} / ${t.max}`} desc={t.desc} note={lvl >= t.max ? 'Son seviye' : undefined} btn={`${cost} inci`} disabled={m.pearls < cost} onClick={() => A.buyTalent(t.id)} />;
      })}
    </>
  );
}

function Ayarlar({ g }: { g: Game }) {
  const world = useNetState().world;
  const online = isRemote();
  const owner = online && !!world?.owner;
  const [overwrite, setOverwrite] = useState(false);
  const load = () => {
    if (!online) return setMsg(importSave(text) ?? 'Kayıt yüklendi.');
    setOverwrite(false); setMsg('Yükleniyor…');
    api.importSave(world!.id, text).then(() => setMsg('Kayıt dünyaya yüklendi.'), (e: unknown) => setMsg(e instanceof Error ? e.message : 'Yüklenemedi.'));
  };
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [sure, setSure] = useState(false);
  const s = g.settings;
  const slider = (key: 'master' | 'sfx' | 'music', label: string) => (
    <label className="slider">{label}<input type="range" min={0} max={1} step={0.05} value={s[key]} onChange={(e) => { s[key] = +e.target.value; bump(); }} /><span>{Math.round(s[key] * 100)}</span></label>
  );
  return (
    <>
      <h2>Ses</h2>
      {slider('master', 'Genel')}{slider('sfx', 'Efektler')}{slider('music', 'Müzik')}
      <h2 style={{ marginTop: 14 }}>Grafik</h2>
      <div className="assign">
        {['Düşük', 'Orta', 'Yüksek'].map((n, i) => <button key={n} className={s.gfx === i ? 'on' : ''} onClick={() => { s.gfx = i; save(); window.location.reload(); }}>{n}</button>)}
        <span className="off">Değişince sayfa yenilenir. Kasıyorsa Orta ya da Düşük seç.</span>
      </div>
      <div className="assign">
        <button className={s.seasons !== false ? 'on' : ''} onClick={() => { s.seasons = s.seasons === false; save(); bump(); }}>🍂 Mevsim görünümü: {s.seasons !== false ? 'Açık' : 'Kapalı'}</button>
        <span className="off">Yalnız görsel (yaprak rengi, kar, düşen yaprak). Düşük grafikte parçacık yok.</span>
      </div>
      <h2 style={{ marginTop: 14 }}>Kontroller</h2>
      <p className="muted">WASD yürü · Shift koş · fare bak (tıkla: kilitle, Esc: bırak) · tekerlek yakınlaş · E etkileşim · F ikinci eylem · V 1./3. şahıs · Tab yönetim · Boşluk tık/basılı tut · A/D hamle oyununda yön · Koruda: fareyi basılı tutup hızla aşağı çek (balta) · Taşlıkta: tıkla, çatlağa tekrar tıkla (kazma)</p>
      <button className="btn ghost" onClick={guideHook.show}>Rehberi yeniden göster</button>
      <h2 style={{ marginTop: 14 }}>Kayıt</h2>
      <p className="muted">Oyun 15 saniyede bir bu tarayıcıya kaydedilir. Kapalıyken hat %{Math.round(offlineEff(g) * 100)} verimle en fazla {offlineLimit(g) / 3600} saat çalışır. Yedek için kodu kopyala.</p>
      <div className="row">
        <button className="btn" onClick={() => { setText(exportSave()); setMsg('Kod aşağıda: kopyala ve sakla.'); }}>Kayıt kodunu göster</button>
        <button className="btn ghost"  disabled={online && !owner} onClick={() => (online ? setOverwrite(true) : load())}>Koddan yükle</button>
        {overwrite && <><button className="btn danger" onClick={load}>Evet, dünyanın üzerine yaz</button><button className="btn ghost" onClick={() => setOverwrite(false)}>Vazgeç</button></>}
        {sure ? <><button className="btn danger" onClick={() => { resetAll(); setSure(false); setMsg('Her şey sıfırlandı.'); }}>Evet, her şeyi sil</button><button className="btn ghost" onClick={() => setSure(false)}>Vazgeç</button></>
          : <button className="btn ghost" disabled={online} onClick={() => setSure(true)}>Kaydı sıfırla</button>}
      </div>
      <textarea value={text} onChange={(e) => { setText(e.target.value); setMsg(''); }} placeholder="Kayıt kodu" rows={3} />
      {online && <p className="muted">{owner ? 'Kod yüklersen bu dünyanın ilerlemesi herkes için koddaki kayıtla değişir (eski hali sunucuda yedeklenir).' : 'Bu dünyaya kayıt kodunu yalnızca dünya sahibi yükleyebilir.'} Sıfırlama yalnız tek oyunculuda.</p>}
      {msg && <p className="muted">{msg}</p>}
      <h2 style={{ marginTop: 14 }}>Analitik kaydı</h2>
      <p className="muted">Oyunun nerede tıkandığını görmek için anonim oyun verileri bu tarayıcıda tutulur. Kişisel bilgi yok (yalnızca rastgele bir oyuncu kimliği ve oyun süresi); veri hiçbir yere otomatik gönderilmez, istersen dosya olarak dışa aktarıp paylaşırsın. Şu an {telemetry.count()} olay kayıtlı.</p>
      <div className="row">
        <button className={'btn' + (telemetry.enabled() ? '' : ' ghost')} onClick={() => { telemetry.setEnabled(!telemetry.enabled()); bump(); }}>Analitik kaydı: {telemetry.enabled() ? 'açık' : 'kapalı'}</button>
        <button className="btn ghost" onClick={() => telemetry.download()}>Kaydı dışa aktar (JSON)</button>
        <button className="btn ghost" onClick={() => { telemetry.clear(); setMsg('Analitik kaydı temizlendi.'); bump(); }}>Kaydı temizle</button>
      </div>
    </>
  );
}

const bossHint = (kind: string, ref: string) => {
  const r = BOSS_REWARDS.findIndex((b) => b.items.some((i) => i.kind === kind && i.ref === ref));
  return r >= 0 ? `${REGIONS[r].name} patronundan` : 'Bölge patronundan';
};
const HAT_SOURCE_TEXT: Record<string, string> = { start: 'Başlangıç', sea: 'Denizden (tuhaf av)', boss: 'Bölge patronundan', treasure: 'Hazine/kasadan', event: 'Köy olayından' };
const RARITY_TEXT: Record<string, string> = { common: 'sıradan', rare: 'nadir', epic: 'destansı', legend: 'efsanevi' };
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
function Swatches({ list, value, onPick }: { list: readonly number[]; value: number; onPick: (c: number) => void }) {
  return (
    <span className="swatches">
      {list.map((c) => <button key={c} className={'sw' + (c === value ? ' on' : '')} style={{ background: hex(c) }} title={hex(c)} onClick={() => onPick(c)} />)}
      <label className="sw custom" title="Serbest renk"><input type="color" value={hex(value)} onChange={(e) => onPick(parseInt(e.target.value.slice(1), 16))} />＋</label>
    </span>
  );
}
function Preview({ o, hat }: { o: Outfit; hat: HatDef }) {
  return (
    <svg className="wardprev" viewBox="0 0 80 130" width="96" height="156" aria-label="Karakter önizleme">
      <rect x="27" y="82" width="11" height="40" rx="4" fill={hex(o.pants)} /><rect x="42" y="82" width="11" height="40" rx="4" fill={hex(o.pants)} />
      <rect x="24" y="44" width="32" height="42" rx="9" fill={hex(o.shirt)} />
      <rect x="14" y="46" width="9" height="34" rx="4" fill={hex(o.shirt)} /><rect x="57" y="46" width="9" height="34" rx="4" fill={hex(o.shirt)} />
      <circle cx="18.5" cy="82" r="5" fill={hex(o.skin)} /><circle cx="61.5" cy="82" r="5" fill={hex(o.skin)} />
      <circle cx="40" cy="30" r="15" fill={hex(o.skin)} />
      {o.hairStyle > 0 && <path d="M25 28 Q40 6 55 28 Q40 18 25 28Z" fill={hex(o.hair)} />}
      {o.hairStyle === 2 && <rect x="24" y="26" width="6" height="24" rx="3" fill={hex(o.hair)} />}
      {o.hairStyle === 3 && <path d="M36 14 L40 2 L44 14Z" fill={hex(o.hair)} />}
      <circle cx="35" cy="31" r="1.8" fill="#222" /><circle cx="45" cy="31" r="1.8" fill="#222" />
      <rect x="14" y="14" width="52" height="5" rx="2.5" fill={hex(hat.color)} /><rect x="26" y="5" width="28" height="12" rx="5" fill={hex(hat.color)} /><rect x="26" y="13" width="28" height="3" fill={hex(hat.band)} />
    </svg>
  );
}
function Gardirop({ g }: { g: Game }) {
  const m = g.meta, o = m.outfit, hat = hatDef(m.hat);
  return (
    <>
      <h2>Gardırop</h2>
      <p className="muted">Görünüm yalnız süstür. Şapkaların küçük pasifleri vardır; aynı anda tek şapka takılı olur, çevrimdışı gelire etki etmez.</p>
      <div className="row" style={{ alignItems: 'flex-start', gap: 18 }}>
        <Preview o={o} hat={hat} />
        <div style={{ flex: 1 }}>
          <div className="wardrow"><b>Gömlek</b><Swatches list={COLOR_PALETTE} value={o.shirt} onPick={(c) => A.setOutfit({ shirt: c })} /></div>
          <div className="wardrow"><b>Pantolon</b><Swatches list={COLOR_PALETTE} value={o.pants} onPick={(c) => A.setOutfit({ pants: c })} /></div>
          <div className="wardrow"><b>Saç</b><Swatches list={HAIR_PALETTE} value={o.hair} onPick={(c) => A.setOutfit({ hair: c })} /></div>
          <div className="wardrow"><b>Saç modeli</b><span className="assign">{HAIR_STYLES.map((n, i) => <button key={n} className={o.hairStyle === i ? 'on' : ''} onClick={() => A.setOutfit({ hairStyle: i })}>{n}</button>)}</span></div>
          <div className="wardrow"><b>Ten</b><Swatches list={SKIN_TONES} value={o.skin} onPick={(c) => A.setOutfit({ skin: c })} /></div>
        </div>
      </div>
      <h2 style={{ marginTop: 14 }}>Şapkalar · {m.hats.length}/{HATS.length}</h2>
      <div className="assign">{HATS.map((h) => m.hats.includes(h.id)
        ? <button key={h.id} className={m.hat === h.id ? 'on' : ''} onClick={() => A.setHat(h.id)} title={hatBonusText(h)}><Icon emoji="🎩" /> {h.name}<small className="block">{hatBonusText(h)}</small></button>
        : <span key={h.id} className="off" title="Henüz bulunmadı">??? <small className="block">{h.source === 'boss' ? bossHint('hat', h.id) : HAT_SOURCE_TEXT[h.source]}</small></span>)}</div>
      <h2 style={{ marginTop: 14 }}>Olta kaplamaları · {m.rodSkins.length}/{ROD_SKINS.length}</h2>
      <div className="assign">{ROD_SKINS.map((s) => m.rodSkins.includes(s.id)
        ? <button key={s.id} className={m.rodSkin === s.id ? 'on' : ''} onClick={() => A.setRodSkin(s.id)}><span className="sw mini" style={{ background: s.color ? hex(s.color) : '#c8a45b' }} /> {s.name}<small className="block">{RARITY_TEXT[s.rarity]}</small></button>
        : <span key={s.id} className="off">??? <small className="block">{s.source === 'boss' ? bossHint('skin', s.id) : 'Hazine/kasadan'}</small></span>)}</div>
    </>
  );
}

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'olta', icon: '🎣', label: 'Olta' }, { id: 'bicak', icon: '🔪', label: 'Bıçak' }, { id: 'koy', icon: '🏘️', label: 'Köy' }, { id: 'koyluler', icon: '👥', label: 'Köylüler' }, { id: 'hat', icon: '🛤️', label: 'Hat' },
  { id: 'tekne', icon: '⛵', label: 'Tekne' }, { id: 'gardirop', icon: '👔', label: 'Gardırop' }, { id: 'pano', icon: '📜', label: 'Pano' }, { id: 'defter', icon: '📖', label: 'Defter' }, { id: 'goc', icon: '🌅', label: 'Göç' }, { id: 'ayarlar', icon: '⚙️', label: 'Ayarlar' },
];
export function Yonetim({ g, ui }: { g: Game; ui: UiState }) {
  const T = { olta: Olta, bicak: Bicak, koy: Koy, koyluler: Koyluler, hat: Hat, tekne: Tekne, gardirop: Gardirop, pano: Pano, defter: Defter, goc: Goc, ayarlar: Ayarlar }[ui.tab];
  return (
    <>
      <div className="tabs">{TABS.map((t) => <button key={t.id} className={ui.tab === t.id ? 'on' : ''} onClick={() => setUi({ tab: t.id })}><Icon emoji={t.icon} /> {t.label}</button>)}</div>
      <div className="tabbody"><T g={g} /></div>
    </>
  );
}

const OFFER_NAME: Record<string, (id: string) => string> = {
  hat: (id) => HATS.find((h) => h.id === id)?.name ?? id, skin: (id) => 'Olta: ' + (ROD_SKINS.find((s) => s.id === id)?.name ?? id),
  paint: (id) => 'Tekne boyası: ' + (BOAT_PAINTS.find((p) => p.id === id)?.name ?? id), flag: (id) => 'Bayrak: ' + (BOAT_FLAGS.find((f) => f.id === id)?.name ?? id),
};
function Tuccar({ g }: { g: Game }) {
  const ev = g.event;
  if (ev?.id !== 'tuccar') return null;
  return (
    <div style={{ marginBottom: 12 }}>
      <h2>🧙 Gezgin tüccar · {Math.floor(ev.left / 60)} dk kaldı</h2>
      <div className="assign">{ev.offers.map((o, i) => (
        <button key={i} disabled={o.sold || g.coins < o.price} onClick={() => A.buyOffer(i)}>{o.sold ? '✔ ' : ''}{OFFER_NAME[o.kind](o.ref)}<small className="block">{o.sold ? 'satıldı' : `${fmt(o.price)} 🪙`}</small></button>
      ))}</div>
      {!ev.offers.length && <p className="muted">Tüccarın satacağı kalmadı.</p>}
    </div>
  );
}

export function Pazar({ g }: { g: Game }) {
  const budget = marketBudget(g), used = Math.min(1, g.mUsed / budget);
  const anyClean = Object.keys(g.kova).some((k) => pk(k).k !== 'r');
  const demand = g.marketDemand;
  return (
    <div className="market">
      {g.event?.id === 'tuccar' && <section style={{ gridColumn: '1 / -1' }}><Tuccar g={g} /></section>}
      <section>
        <h2>Kovanı sat · {stockCount(g.kova)}/{kovaCap(g)}</h2>
        <div className="row">
          <button className="btn" disabled={stockCount(g.kova) === 0} onClick={() => A.sell('kova')}>Hepsini sat</button>
          <button className="btn ghost" disabled={!anyClean} onClick={() => A.sell('kova', undefined, true)}>Yalnız soyulmuşları sat</button>
        </div>
        <Stacks s={g.kova} g={g} empty="Kovan boş. İskelede balık tut." action={(key) => <button className="btn small" onClick={() => A.sell('kova', key)}>Sat · {fmt(keyValue(g, key) * g.kova[key])}</button>} />
      </section>
      <section>
        <h2>Pazar doygunluğu</h2>
        <div className="meter"><i style={{ width: `${used * 100}%`, background: used > 0.9 ? 'var(--bad)' : 'var(--good)' }} /></div>
        <p className="muted">Dakikada {fmt(budget)} 🪙 değerine kadar tam fiyat; üstü yarı fiyat. Pazar binasıyla büyür.</p>
        <h2 style={{ marginTop: 10 }}>Pazar talebi</h2>
        {demand.kind
          ? <>
            <p className="muted">{DEMAND_LABELS[demand.kind]}{demand.behavior ? ` · ${BEHAVIOR_LABELS[demand.behavior]}` : ''} ×{MARKET_DEMAND.multipliers[demand.kind].toLocaleString('tr-TR')} · {demand.progress}/{demand.target} balık · {Math.ceil(demand.remaining)} sn kaldı{demand.progress >= demand.target ? ' · tamamlandı' : ''}</p>
            <div className="meter"><i style={{ width: `${Math.min(100, (demand.progress / demand.target) * 100)}%`, background: demand.progress >= demand.target ? 'var(--good)' : 'var(--accent)' }} /></div>
          </>
          : <p className="muted">Sonraki pazar talebi {Math.ceil(demand.remaining)} sn içinde gelir.</p>}
        <h2 style={{ marginTop: 10 }}>Pazar stoğu · {stockCount(g.market)}/{marketCap(g)}</h2>
        <p className="muted">NPC hattının getirdiği balık burada bekler. {g.npc.seller.n ? 'Satıcın kendisi satıyor.' : 'Satıcın yok: elle sat.'}</p>
        <button className="btn" disabled={stockCount(g.market) === 0} onClick={() => A.sell('market')}>Stoğu sat</button>
        <h2 style={{ marginTop: 14 }}>İnşaat malzemesi al</h2>
        {(['wood', 'stone', 'iron'] as const).map((k) => (
          <div className="upgrade" key={k}>
            <Icon emoji={{ wood: '🪵', stone: '🪨', iron: '⛓️' }[k]} className="big" />
            <div><b>{{ wood: 'Odun', stone: 'Taş', iron: 'Demir' }[k]}</b> <small>elde {fmt(g.mats[k])}</small><small className="block">tanesi {fmt(matPrice(g, k))} 🪙 (aldıkça pahalanır, bekleyince düşer)</small></div>
            <button className="btn small" disabled={g.coins < matPrice(g, k)} onClick={() => A.buyMat(k, 1)}>+1</button>
            <button className="btn small" disabled={g.coins < matPrice(g, k) * 10} onClick={() => A.buyMat(k, 10)}>+10</button>
          </div>
        ))}
      </section>
    </div>
  );
}

const STOCK_NAME: Record<string, string> = { hold: 'Tekne ambarı', queue: 'Tezgâh kuyruğu (çiğ)', cleanOut: 'Soyulmuş çıkış', market: 'Pazar stoğu', shore0: 'İskele kasası', shore1: 'Göl kasası', shore2: 'Koy kasası', shore3: 'Liman kasası (açık deniz)', shore4: 'Liman kasası (derin)' };
export function Aktarim({ g, ui }: { g: Game; ui: UiState }) {
  const other = ui.xfer ?? 'shore0';
  const choices: StockName[] = other === 'queue' || other === 'cleanOut' ? ['queue', 'cleanOut'] : other === 'hold' || other === 'shore3' ? ['hold', 'shore3'] : [other];
  const s = stockOf(g, other);
  const onlyRaw = other === 'queue' ? (k: string) => pk(k).k === 'r' : undefined;
  return (
    <div className="market">
      <section>
        <h2>Kovan · {stockCount(g.kova)}/{kovaCap(g)}</h2>
        <button className="btn" disabled={stockCount(g.kova) === 0 || stockRoom(g, other) <= 0} onClick={() => A.transfer('kova', other, undefined, onlyRaw)}>Hepsini bırak →</button>
        <Stacks s={g.kova} g={g} empty="Kovan boş." action={(key) => (onlyRaw && !onlyRaw(key) ? null : <button className="btn small" onClick={() => A.transfer('kova', other, key)}>→</button>)} />
      </section>
      <section>
        {choices.length > 1 && <div className="assign">{choices.map((c) => <button key={c} className={c === other ? 'on' : ''} onClick={() => setUi({ xfer: c })}>{STOCK_NAME[c]}</button>)}</div>}
        <h2>{STOCK_NAME[other]} · {other === 'hold' ? `${holdUsed(g)}/${holdCap(g)}` : `${stockCount(s)}/${stockCount(s) + Math.max(0, stockRoom(g, other))}`}</h2>
        <div className="row">
          <button className="btn" disabled={stockCount(s) === 0} onClick={() => A.transfer(other, 'kova')}>← Kovaya al</button>
          {other === 'hold' && <button className="btn ghost" disabled={stockCount(s) === 0} onClick={() => A.transfer('hold', 'shore3')}>Liman kasasına boşalt</button>}
        </div>
        <p className="muted">{other.startsWith('shore') ? 'Kıyı kasasındaki balığı hamallar ya da ray içeri taşır.' : other === 'queue' ? 'Kuyruktaki balığı soyucular (ya da sen) soyar.' : other === 'cleanOut' ? 'Soyulmuş balık pazara taşınmayı bekler.' : other === 'hold' ? 'Ambardaki balığı kovana al ya da liman kasasına boşalt.' : ''}</p>
        <Stacks s={s} g={g} action={(key) => <button className="btn small" onClick={() => A.transfer(other, 'kova', key)}>←</button>} />
      </section>
    </div>
  );
}
