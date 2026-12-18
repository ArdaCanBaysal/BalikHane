// Gizli geliştirici paneli. YALNIZCA localStorage 'balikhane-dev' = '1' iken App.tsx bu modülü dinamik içe aktarır;
// aksi halde bu kod hiç çalışmaz ve menüde görünmez. Açmak: tarayıcı konsolunda localStorage.setItem('balikhane-dev','1') + yenile.
// Yaptığı her değişiklik analitik kaydında "dev" etiketiyle yazılır (log-analiz varsayılan olarak bunları saymaz).
import { useState, type CSSProperties } from 'react';
import { MAX_LEVEL, SIZES } from '../data/balance';
import { FISH } from '../data/fish';
import { knifeCap, rodCap } from '../game/logic';
import { mk, stockAdd } from '../game/state';
import { bump, getG, save } from '../game/store';
import { logEvent, teleCtx } from '../game/telemetry';
import { tick } from '../game/tick';
import { Icon } from './Icon';

/** dev işlemini "dev" etiketiyle çalıştırır: bu sırada yazılan tüm analitik olayları da dev etiketli olur */
function dev(what: string, d: Record<string, unknown>, fn: () => void) {
  teleCtx.dev = true;
  try { fn(); logEvent('dev', { what, ...d }); } finally { teleCtx.dev = false; }
  bump(); save();
}

export default function DevPanel() {
  const [open, setOpen] = useState(false);
  const [amt, setAmt] = useState(1000);
  const [lvl, setLvl] = useState(10);
  const [z, setZ] = useState(0);
  const [cnt, setCnt] = useState(1);
  const [mins, setMins] = useState(10);
  const g = getG();
  const num = (v: string, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.floor(Number(v) || 0)));
  const box: CSSProperties = { position: 'fixed', left: 8, bottom: 8, zIndex: 9999, background: 'rgba(20,24,32,.92)', color: '#fff', padding: 8, borderRadius: 8, font: '12px system-ui', maxWidth: 360 };
  const inp: CSSProperties = { width: 70, marginRight: 4 };
  if (!open) return <button style={{ ...box, padding: '4px 8px', cursor: 'pointer' }} onClick={() => setOpen(true)} title="Geliştirici paneli">🛠 dev</button>;
  return (
    <div style={box} onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <b>🛠 Geliştirici</b> <button onClick={() => setOpen(false)}>kapat</button>
      <div style={{ marginTop: 6 }}>
        Miktar <input style={inp} type="number" value={amt} onChange={(e) => setAmt(num(e.target.value, 0, 1e15))} />
        <button onClick={() => dev('coins', { n: amt }, () => { g.coins += amt; })}>+🪙</button>
        {(['wood', 'stone', 'iron', 'tugla'] as const).map((k) => (
          <button key={k} onClick={() => dev('mat', { k, n: amt }, () => { g.mats[k] += amt; })}>+<Icon emoji={{ wood: '🪵', stone: '🪨', iron: '⛓️', tugla: '🧱' }[k]} /></button>
        ))}
      </div>
      <div style={{ marginTop: 6 }}>
        Olta {g.rod.lvl}/{rodCap(g)} <button onClick={() => dev('rod', { to: g.rod.lvl - 1 }, () => { g.rod.lvl = Math.max(1, g.rod.lvl - 1); })}>−</button>
        <button onClick={() => dev('rod', { to: g.rod.lvl + 1 }, () => { g.rod.lvl = Math.min(MAX_LEVEL, g.rod.lvl + 1); })}>+</button>
        {' '}Bıçak {g.knife.lvl}/{knifeCap(g)} <button onClick={() => dev('knife', { to: g.knife.lvl - 1 }, () => { g.knife.lvl = Math.max(1, g.knife.lvl - 1); })}>−</button>
        <button onClick={() => dev('knife', { to: g.knife.lvl + 1 }, () => { g.knife.lvl = Math.min(MAX_LEVEL, g.knife.lvl + 1); })}>+</button>
        <div style={{ opacity: 0.7 }}>(tavanı aşabilir; yalnızca test için)</div>
      </div>
      <div style={{ marginTop: 6 }}>
        Kovaya balık: sv <input style={{ ...inp, width: 48 }} type="number" value={lvl} onChange={(e) => setLvl(num(e.target.value, 1, FISH.length))} />
        <select value={z} onChange={(e) => setZ(Number(e.target.value))}>{SIZES.map((s, i) => <option key={s.id} value={i}>{s.name}</option>)}</select>
        {' '}× <input style={{ ...inp, width: 40 }} type="number" value={cnt} onChange={(e) => setCnt(num(e.target.value, 1, 100))} />
        <button onClick={() => dev('fish', { level: lvl, z, n: cnt }, () => { stockAdd(g.kova, mk(lvl, z), cnt); })}>ekle</button>
        <div style={{ opacity: 0.7 }}>{FISH[lvl - 1]?.name}{FISH[lvl - 1]?.boss ? ' 👑' : ''} (kova sınırını aşabilir)</div>
      </div>
      <div style={{ marginTop: 6 }}>
        Saati ileri sar <input style={{ ...inp, width: 48 }} type="number" value={mins} onChange={(e) => setMins(num(e.target.value, 1, 24 * 60))} /> dk
        <button onClick={() => dev('skip', { min: mins }, () => { const total = mins * 60; for (let t = 0; t < total; t += 2) tick(g, Math.min(2, total - t)); })}>ileri</button>
      </div>
    </div>
  );
}
