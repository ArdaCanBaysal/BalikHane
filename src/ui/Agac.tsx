import { useEffect, useMemo, useRef, useState, type PointerEvent as PE } from 'react';
import { AGAC, AGAC_BY_ID, AGAC_YARI, AGAC_YER, DALLAR, type Dugum } from '../data/agac';
import type { Game } from '../game/state';
import { agacBedel, agacDagitBedel, agacEnUcuz, agacPuan, agacPuanKaynak, canPay, fmt } from '../game/logic';
import { A } from '../game/store';
import { Icon } from './Icon';
import './agac.css';

const MAT = [['coins', '🪙', 'Sikke'], ['wood', '🪵', 'Odun'], ['stone', '🪨', 'Taş'], ['iron', '⛓️', 'Demir'], ['tugla', '🧱', 'Tuğla']] as const;
const RENK = Object.fromEntries(DALLAR.map((d) => [d.id, d.renk]));
const DURUM: Record<string, string> = { takili: 'takılı', hazir: 'açık, takılmadı', al: 'alınabilir', eksik: 'malzeme eksik', kilitli: 'kilitli', tam: 'tamam' };
const EN_AZ = 0.35, EN_COK = 1.8;

/** Yetenek ağacı: ortadan altı dala budaklanan, sürüklenip yakınlaştırılan ağ. */
export function Agac({ g }: { g: Game }) {
  const { sv, takili, bedava } = g.meta.agac, p = agacPuan(g.meta), bos = p.toplam - p.takili, kay = agacPuanKaynak(g.meta);
  const [sec, setSec] = useState<string | null>(null);
  const kutu = useRef<HTMLDivElement>(null), tut = useRef<{ x: number; y: number; id: number; oynadi: boolean } | null>(null);
  const [gor, setGor] = useState({ x: 0, y: 0, k: 0.7 });
  useEffect(() => { // ilk açılışta ağın tamamı sığsın; tekerlek yakınlaştırsın (React wheel dinleyicisi pasif olduğu için elle)
    const el = kutu.current!; const s = Math.min(el.clientWidth / (AGAC_YARI.x * 2), el.clientHeight / (AGAC_YARI.y * 2)); setGor({ x: 0, y: 0, k: Math.max(0.5, Math.min(1, s)) });
    const tek = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(), mx = e.clientX - r.left - r.width / 2, my = e.clientY - r.top - r.height / 2; yakin(e.deltaY < 0 ? 1.15 : 1 / 1.15, mx, my); };
    el.addEventListener('wheel', tek, { passive: false }); return () => el.removeEventListener('wheel', tek);
  }, []);
  const yakin = (c: number, mx = 0, my = 0) => setGor((v) => { const k = Math.max(EN_AZ, Math.min(EN_COK, v.k * c)), o = k / v.k; return { k, x: mx - (mx - v.x) * o, y: my - (my - v.y) * o }; });
  const bas = (e: PE) => { tut.current = { x: e.clientX, y: e.clientY, id: e.pointerId, oynadi: false }; };
  const sur = (e: PE) => {
    const t = tut.current; if (!t || t.id !== e.pointerId) return;
    const dx = e.clientX - t.x, dy = e.clientY - t.y; if (!t.oynadi && Math.hypot(dx, dy) < 5) return;
    if (!t.oynadi) { t.oynadi = true; kutu.current!.setPointerCapture(e.pointerId); }
    t.x = e.clientX; t.y = e.clientY; setGor((v) => ({ ...v, x: Math.max(-AGAC_YARI.x * v.k, Math.min(AGAC_YARI.x * v.k, v.x + dx)), y: Math.max(-AGAC_YARI.y * v.k, Math.min(AGAC_YARI.y * v.k, v.y + dy)) }));
  };
  /** Seçilen düğüm kartın altında kalacaksa harita kayar. */
  const secim = (id: string) => {
    setSec(id); const el = kutu.current!, y = AGAC_YER[id], w = el.clientWidth, h = el.clientHeight;
    setGor((v) => { const X = w / 2 + v.x + y.x * v.k, Y = h / 2 + v.y + y.y * v.k; return X > w - 345 && Y > h - 235 ? { ...v, x: w < 620 ? -y.x * v.k : v.x, y: v.y - (Y - (h - 275)) } : X < 20 || Y < 20 || X > w - 20 || Y > h - 20 ? { ...v, x: -y.x * v.k, y: -y.y * v.k - 60 } : v; });
  };
  const birak = () => { tut.current = null; };

  const acik = (n: Dugum) => (sv[n.id] ?? 0) > 0, ulasir = (n: Dugum) => !n.ust || (sv[n.ust] ?? 0) > 0, tam = (n: Dugum) => (sv[n.id] ?? 0) >= n.max;
  const yeter = (n: Dugum) => canPay(g, agacBedel(n, sv[n.id] ?? 0)) && g.meta.pearls >= (n.pearls ?? 0);
  const durum = (n: Dugum) => (n.puan ? takili[n.id] ? 'takili' : acik(n) ? 'hazir' : !ulasir(n) ? 'kilitli' : yeter(n) ? 'al' : 'eksik' : tam(n) ? 'tam' : !ulasir(n) ? 'kilitli' : yeter(n) ? 'al' : 'eksik');
  const d = sec ? AGAC_BY_ID[sec] : null, ucuz = agacEnUcuz(g), bedel = agacDagitBedel(g);
  const cizgi = useMemo(() => AGAC.map((n) => ({ n, a: n.ust ? AGAC_YER[n.ust] : { x: 0, y: 0 }, b: AGAC_YER[n.id] })), []);
  return (
    <div className="agac">
      <div className="agac-ust">
        <h2>Yetenek ağacı</h2>
        <span className="agac-puan" title={`Yeni tür +1 (${kay.tur}) · bölge patronu +3 (${kay.patron}) · başarım +1 (${kay.basarim}) · ilk 10 göçün her biri +2 (${kay.goc})`}><Icon emoji="⭐" /> {bos} / {p.toplam} ustalık puanı</span>
        <button className="btn" disabled={!ucuz} onClick={() => { if (ucuz) { secim(ucuz.id); A.agacAc(ucuz.id); } }}>En ucuzu al</button>
        {p.takili > 0 && <button className="btn ghost" disabled={!bedava && g.coins < bedel} onClick={() => A.agacDagit()}>Puanları geri al {bedava ? '(bedelsiz)' : `(${fmt(bedel)})`}</button>}
      </div>
      <div className="agac-harita" ref={kutu} onPointerDown={bas} onPointerMove={sur} onPointerUp={birak} onPointerCancel={birak}>
        <div className="agac-kat" style={{ transform: `translate(${gor.x}px, ${gor.y}px) scale(${gor.k})` }}>
          <svg viewBox={`${-AGAC_YARI.x} ${-AGAC_YARI.y} ${AGAC_YARI.x * 2} ${AGAC_YARI.y * 2}`} style={{ width: AGAC_YARI.x * 2, height: AGAC_YARI.y * 2, left: -AGAC_YARI.x, top: -AGAC_YARI.y }} aria-hidden="true">
            {[1, 2, 3, 4, 5].map((i) => <ellipse key={i} rx={(132 + (i - 1) * 118) * 1.42} ry={(132 + (i - 1) * 118) * 0.92} className="halka" />)}
            {cizgi.map(({ n, a, b }) => <path key={n.id} d={`M${a.x} ${a.y} L${b.x} ${b.y}`} className={`bag ${acik(n) ? 'on' : ulasir(n) ? (yeter(n) ? 'al' : 'eksik') : ''}`} style={acik(n) ? { stroke: RENK[n.dal] } : undefined} />)}
            {AGAC.filter((n) => n.karsit && n.id < n.karsit).map((n) => { const a = AGAC_YER[n.id], b = AGAC_YER[n.karsit!]; return <path key={n.id} d={`M${a.x} ${a.y} L${b.x} ${b.y}`} className="ayrim" />; })}
          </svg>
          {DALLAR.map((b) => { const k = AGAC_YER[AGAC.find((n) => n.dal === b.id && !n.ust)!.id]; return <b key={b.id} className="agac-ad" style={{ left: k.x + (b.id === 'isci' ? 92 : 0), top: k.y + (b.id === 'isci' ? 0 : b.id === 'kazma' ? 66 : -56), color: b.renk }}>{b.name}</b>; })}
          <div className="agac-orta"><Icon emoji="🐟" /></div>
          {AGAC.map((n) => { const y = AGAC_YER[n.id], st = durum(n), l = sv[n.id] ?? 0; return (
            <button key={n.id} type="button" className={`agac-dugum ${n.puan ? 'usta' : 'kucuk'} ${st}${sec === n.id ? ' sec' : ''}`} style={{ left: y.x, top: y.y }} title={n.name}
              aria-label={`${n.name}, ${DURUM[st]}${n.puan ? '' : `, seviye ${l} / ${n.max}`}`}
              onClick={() => { if (!tut.current?.oynadi) secim(n.id); }}>
              <Icon emoji={n.icon} />{!n.puan && l > 0 && <small>{l}/{n.max}</small>}{n.puan && <small>⭐{n.puan}</small>}
            </button>); })}
        </div>
        <div className="agac-malzeme">{MAT.map(([m, e, ad]) => <span key={m} title={ad}><Icon emoji={e} /> {fmt(m === 'coins' ? g.coins : g.mats[m])}</span>)}<span title="Deniz incisi"><Icon emoji="🦪" /> {g.meta.pearls}</span></div>
        <div className="agac-yakin"><button type="button" aria-label="Yakınlaştır" onClick={() => yakin(1.3)}>+</button><button type="button" aria-label="Uzaklaştır" onClick={() => yakin(1 / 1.3)}>−</button></div>
        {d && <div className="agac-kart" onPointerDown={(e) => e.stopPropagation()} style={{ borderColor: RENK[d.dal] }}>
          <div className="agac-kart-ust"><b><Icon emoji={d.icon} /> {d.name}</b><button type="button" className="agac-kapat" aria-label="Kapat" onClick={() => setSec(null)}>✕</button></div>
          <p>{d.desc}</p>
          {!d.puan && <p className="muted">Seviye {sv[d.id] ?? 0} / {d.max}{(sv[d.id] ?? 0) > 0 && ` · şu an +${d.adim! < 1 ? `%${+(d.adim! * sv[d.id] * 100).toFixed(1)}` : d.adim! * sv[d.id]}`}</p>}
          {d.puan && <p className="muted">{d.puan} ustalık puanı ister{d.karsit ? ` · ${AGAC_BY_ID[d.karsit].name} ile birlikte takılamaz` : ''}</p>}
          {!tam(d) && <p className="agac-bedel">{MAT.filter(([m]) => agacBedel(d, sv[d.id] ?? 0)[m]).map(([m, e]) => { const n = agacBedel(d, sv[d.id] ?? 0)[m]!; return <span key={m} className={(m === 'coins' ? g.coins : g.mats[m]) >= n ? '' : 'eksik'}><Icon emoji={e} /> {fmt(n)}</span>; })}{d.pearls && <span className={g.meta.pearls >= d.pearls ? '' : 'eksik'}><Icon emoji="🦪" /> {d.pearls}</span>}</p>}
          {!tam(d) ? <button className="btn" disabled={!ulasir(d) || !yeter(d)} onClick={() => A.agacAc(d.id)}>{!ulasir(d) ? `Önce: ${AGAC_BY_ID[d.ust!].name}` : yeter(d) ? (d.puan ? 'Aç' : 'Al') : 'Malzeme eksik'}</button>
            : d.puan ? takili[d.id] ? <span className="chip">Takılı</span>
              : <button className="btn" disabled={bos < d.puan || !!(d.karsit && takili[d.karsit])} onClick={() => A.agacTak(d.id)}>{d.karsit && takili[d.karsit] ? `${AGAC_BY_ID[d.karsit].name} takılı` : bos < d.puan ? `${d.puan - bos} puan eksik` : `Tak (${d.puan} puan)`}</button>
            : <span className="chip">Son seviye</span>}
        </div>}
      </div>
    </div>
  );
}
