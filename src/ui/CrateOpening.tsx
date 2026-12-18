// CS:GO kasası gibi yatay kayan ödül şeridi. Sonuç önceden belirli (ui.crate); animasyon yalnız gösterim.
import { useEffect, useMemo, useRef, useState } from 'react';
import { audio } from '../audio';
import { CRATE_STRIP_LEN, CRATE_WIN_INDEX, RARITY_COLOR, RARITY_NAME, crateItem, crateStrip, seeded } from '../data/crates';
import { closeCrateUi } from '../game/crate';
import { fmt } from '../game/logic';
import type { UiState } from '../game/ui';
import { Icon } from './Icon';

const ITEM_W = 112, GAP = 8, STEP = ITEM_W + GAP, DUR = 6200;
const ease = (t: number) => 1 - Math.pow(1 - t, 4);

export function CrateOpening({ crate }: { crate: NonNullable<UiState['crate']> }) {
  const win = crateItem(crate.id)!;
  const strip = useMemo(() => crateStrip(seeded(crate.seed ^ 0x9e3779b9), win), [crate.seed, win]);
  const view = useRef<HTMLDivElement>(null), track = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);
  const jitter = useMemo(() => (Math.random() - 0.5) * ITEM_W * 0.7, []);
  const doneRef = useRef(false);

  useEffect(() => {
    const vw = view.current?.clientWidth ?? 720;
    const target = CRATE_WIN_INDEX * STEP + ITEM_W / 2 + jitter - vw / 2;
    let start = performance.now(), raf = 0, lastIdx = -1, skipped = false;
    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true; setDone(true);
      if (track.current) track.current.style.transform = `translateX(${-target}px)`;
      audio.play(win.rarity === 'legend' ? 'crate-legend' : win.rarity === 'epic' ? 'crate-epic' : win.rarity === 'rare' ? 'crate-rare' : 'coin');
    };
    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / DUR);
      const x = target * ease(t);
      if (track.current) track.current.style.transform = `translateX(${-x}px)`;
      const idx = Math.floor((x + vw / 2) / STEP);
      if (idx !== lastIdx) { lastIdx = idx; audio.play('crate-tick'); }
      if (t >= 1 || skipped) finish(); else raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!doneRef.current) { skipped = true; start = -1e9; } else closeCrateUi(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey, true); };
  }, [jitter, win]);

  return (
    <div className="crate-modal" role="dialog" aria-label="Kasa açılışı">
      <div className="crate-box">
        <h2>🧰 {crate.source === 'treasure' ? 'Hazine sandığı' : crate.source === 'float' ? 'Yüzen sandık' : 'Sandık'}</h2>
        <div className="crate-view" ref={view}>
          <div className="crate-track" ref={track} style={{ gap: GAP }}>
            {strip.slice(0, CRATE_STRIP_LEN).map((it, i) => (
              <div key={i} className="crate-item" style={{ width: ITEM_W, borderColor: RARITY_COLOR[it.rarity], boxShadow: `inset 0 -4px 0 ${RARITY_COLOR[it.rarity]}` }}>
                <span className="ci-icon"><Icon emoji={it.icon} /></span><small>{it.name}</small>
              </div>
            ))}
          </div>
          <div className="crate-marker" />
        </div>
        {done
          ? <div className="crate-result" style={{ borderColor: RARITY_COLOR[win.rarity] }}>
            <div className="ci-icon big"><Icon emoji={win.icon} /></div>
            <b style={{ color: RARITY_COLOR[win.rarity] }}>{win.name}</b>
            <small>{RARITY_NAME[win.rarity]}{crate.dupe ? ` · zaten vardı → ${fmt(crate.coins)} sikke` : crate.coins ? ` · +${fmt(crate.coins)} sikke` : ''}</small>
            <button className="btn" onClick={closeCrateUi}>Tamam <kbd>Boşluk</kbd></button>
          </div>
          : <p className="muted">Atlamak için <kbd>Boşluk</kbd></p>}
      </div>
    </div>
  );
}
