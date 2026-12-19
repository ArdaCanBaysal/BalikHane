// Kategorili Gardırop paneli: 3B dönen önizleme, renk seçiciler, kilitli parçalarda silüet ve "nasıl açılır".
import { useState } from 'react';
import { HATS, hatBonusText } from '../data/balance';
import { REGIONS } from '../data/fish';
import { BOSS_REWARDS } from '../data/bossRewards';
import {
  COLOR_PALETTE, HAIR_PALETTE, HAIR_STYLES, ROD_SKINS, SKIN_TONES,
  WARDROBE_CATEGORIES, wardrobeItems, type WardrobeCategory, type WardrobeItem,
} from '../data/cosmetics';
import type { Game } from '../game/state';
import { A } from '../game/store';
import { Icon } from './Icon';
import { WardrobePreview3D } from './WardrobePreview3D';

type CatTab = WardrobeCategory | 'colors';

const CAT_META: Record<CatTab, { icon: string; label: string }> = {
  top: { icon: '👕', label: 'Üst' },
  bottom: { icon: '👖', label: 'Alt' },
  shoes: { icon: '🥾', label: 'Ayakkabı' },
  accessory: { icon: '👓', label: 'Aksesuar' },
  hat: { icon: '🎩', label: 'Şapka' },
  rod: { icon: '🎣', label: 'Olta' },
  tool: { icon: '🪓', label: 'Alet' },
  companion: { icon: '🐦', label: 'Yoldaş' },
  boatFigure: { icon: '⚓', label: 'Gemi Süsü' },
  colors: { icon: '🎨', label: 'Renkler' },
};

const SOURCE_HINT: Record<WardrobeItem['source'], string> = {
  start: 'Başlangıçta açık',
  achievement: 'Başarım kazanarak açılır',
  boss: 'Bölge patronunu yenerek açılır',
  crate: 'Hazine kasası / yüzen sandıktan çıkar',
  merchant: 'Gezgin tüccardan satın alınır',
  treasure: 'Hazine haritası kazısından çıkar',
  order: 'Usta siparişi tamamlayarak açılır',
  collection: 'Ansiklopedi koleksiyonuyla açılır',
};

const HAT_SOURCE_TEXT: Record<string, string> = { start: 'Başlangıç', sea: 'Denizden (tuhaf av)', boss: 'Bölge patronundan', treasure: 'Hazine/kasadan', event: 'Köy olayından' };
const RARITY_TEXT: Record<string, string> = { common: 'sıradan', rare: 'nadir', epic: 'destansı', legend: 'efsanevi' };
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
const bossHint = (kind: string, ref: string) => {
  const r = BOSS_REWARDS.findIndex((b) => b.items.some((i) => i.kind === kind && i.ref === ref));
  return r >= 0 ? `${REGIONS[r].name} patronundan` : 'Bölge patronundan';
};

function Swatches({ list, value, onPick }: { list: readonly number[]; value: number; onPick: (c: number) => void }) {
  return (
    <span className="swatches">
      {list.map((c) => <button key={c} className={'sw' + (c === value ? ' on' : '')} style={{ background: hex(c) }} title={hex(c)} onClick={() => onPick(c)} />)}
      <label className="sw custom" title="Serbest renk"><input type="color" value={hex(value)} onChange={(e) => onPick(parseInt(e.target.value.slice(1), 16))} />＋</label>
    </span>
  );
}

export function WardrobePanel({ g }: { g: Game }) {
  const [cat, setCat] = useState<CatTab>('top');
  const [previewId, setPreviewId] = useState<string | null>(null);
  const m = g.meta;
  const o = m.outfit;

  const items = cat === 'colors' ? [] : wardrobeItems(cat);
  const owned = cat === 'colors' ? [] : (m.wardrobe[cat] ?? []);
  const equippedId = cat === 'colors' ? '' : (m.wardrobeEquipped[cat] ?? '');
  const activeId = previewId && items.some((i) => i.id === previewId) ? previewId : equippedId || items[0]?.id || '';
  const previewItem = items.find((i) => i.id === activeId) ?? null;
  const previewLocked = !!previewItem && !owned.includes(previewItem.id);

  const selectCat = (next: CatTab) => {
    setCat(next);
    setPreviewId(null);
  };

  return (
    <>
      <h2>Gardırop</h2>
      <p className="muted">Tüm gardırop parçaları yalnız görsel süstür; güç vermez. Mevcut şapka pasifleri ayrıca korunur.</p>

      <div className="tabs" style={{ marginBottom: 10 }}>
        {([...WARDROBE_CATEGORIES, 'colors'] as CatTab[]).map((c) => {
          const count = c === 'colors' ? '' : ` ${m.wardrobe[c]?.length ?? 0}/${wardrobeItems(c).length}`;
          return (
            <button key={c} className={cat === c ? 'on' : ''} onClick={() => selectCat(c)}>
              <Icon emoji={CAT_META[c].icon} /> {CAT_META[c].label}{count && <small>{count}</small>}
            </button>
          );
        })}
      </div>

      <div className="ward-layout">
        <WardrobePreview3D g={g} category={cat} previewItem={previewItem} locked={previewLocked} />

        <div className="ward-content">
          {cat === 'colors' ? (
            <>
              <div className="wardrow"><b>Gömlek</b><Swatches list={COLOR_PALETTE} value={o.shirt} onPick={(c) => A.setOutfit({ shirt: c })} /></div>
              <div className="wardrow"><b>Pantolon</b><Swatches list={COLOR_PALETTE} value={o.pants} onPick={(c) => A.setOutfit({ pants: c })} /></div>
              <div className="wardrow"><b>Saç</b><Swatches list={HAIR_PALETTE} value={o.hair} onPick={(c) => A.setOutfit({ hair: c })} /></div>
              <div className="wardrow"><b>Saç modeli</b><span className="assign">{HAIR_STYLES.map((n, i) => <button key={n} className={o.hairStyle === i ? 'on' : ''} onClick={() => A.setOutfit({ hairStyle: i })}>{n}</button>)}</span></div>
              <div className="wardrow"><b>Ten</b><Swatches list={SKIN_TONES} value={o.skin} onPick={(c) => A.setOutfit({ skin: c })} /></div>

              <h2 style={{ marginTop: 14 }}>Pasifli Şapkalar · {m.hats.length}/{HATS.length}</h2>
              <div className="assign">{HATS.map((h) => m.hats.includes(h.id)
                ? <button key={h.id} className={m.hat === h.id ? 'on' : ''} onClick={() => A.setHat(h.id)} title={hatBonusText(h)}><Icon emoji="🎩" /> {h.name}<small className="block">{hatBonusText(h)}</small></button>
                : <span key={h.id} className="off" title="Henüz bulunmadı">🔒 ??? <small className="block">Nasıl açılır: {h.source === 'boss' ? bossHint('hat', h.id) : HAT_SOURCE_TEXT[h.source]}</small></span>)}</div>

              <h2 style={{ marginTop: 14 }}>Olta kaplamaları · {m.rodSkins.length}/{ROD_SKINS.length}</h2>
              <div className="assign">{ROD_SKINS.map((s) => m.rodSkins.includes(s.id)
                ? <button key={s.id} className={m.rodSkin === s.id ? 'on' : ''} onClick={() => A.setRodSkin(s.id)}><span className="sw mini" style={{ background: s.color ? hex(s.color) : '#c8a45b' }} /> {s.name}<small className="block">{RARITY_TEXT[s.rarity]}</small></button>
                : <span key={s.id} className="off">🔒 ??? <small className="block">Nasıl açılır: {s.source === 'boss' ? bossHint('skin', s.id) : 'Hazine/kasadan'}</small></span>)}</div>
            </>
          ) : (
            <div className="ward-grid">
              {items.map((item) => {
                const isOwned = owned.includes(item.id);
                const isEquipped = equippedId === item.id;
                const isPreview = activeId === item.id;
                return (
                  <button
                    key={item.id}
                    className={'ward-card' + (isEquipped ? ' equipped' : '') + (isPreview ? ' preview' : '') + (!isOwned ? ' locked' : '')}
                    onClick={() => {
                      setPreviewId(item.id);
                      if (isOwned) A.setWardrobeItem(cat, item.id);
                    }}
                  >
                    <span className={'ward-thumb' + (!isOwned ? ' ward-sil' : '')}>
                      {item.rodColor !== undefined ? (
                        <span className="ward-rod-swatch" style={{ background: hex(item.rodColor), borderColor: hex(item.floatColor ?? 0xffffff) }} />
                      ) : (
                        <Icon emoji={CAT_META[cat].icon} />
                      )}
                    </span>
                    <div className="ward-info">
                      <b>{!isOwned ? `🔒 ${item.name}` : item.name}</b>
                      {isOwned ? (
                        <small className="block">{isEquipped ? '✓ Takılı' : 'Takmak için tıkla'}</small>
                      ) : (
                        <small className="block ward-unlock">Nasıl açılır: {item.unlock} · {SOURCE_HINT[item.source]}</small>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
