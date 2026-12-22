import { useState } from 'react';
import { AGAC, AGAC_BY_ID, type Dugum } from '../data/agac';
import type { Game } from '../game/state';
import { agacDagitBedel, agacPuan, agacPuanKaynak, canPay, fmt } from '../game/logic';
import { A } from '../game/store';
import { Icon } from './Icon';
import './agac.css';

const MAT: [keyof Dugum['cost'], string][] = [['coins', '🪙'], ['wood', '🪵'], ['stone', '🪨'], ['iron', '⛓️'], ['tugla', '🧱']];

/** Yetenek ağacı: haritadan düğüm seçilir, altındaki kartta açılır ya da takılır. */
export function Agac({ g }: { g: Game }) {
  const [sec, setSec] = useState('hizliAtis');
  const { acik, takili, bedava } = g.meta.agac, p = agacPuan(g.meta), d = AGAC_BY_ID[sec], k = agacPuanKaynak(g.meta);
  const durum = (n: Dugum) => (takili[n.id] ? 'takili' : acik[n.id] ? 'acik' : n.req.every((r) => acik[r]) ? 'siradaki' : 'kilitli');
  const bos = p.toplam - p.takili, yeter = canPay(g, d.cost) && g.meta.pearls >= (d.pearls ?? 0), eksikReq = d.req.filter((r) => !acik[r]), bedel = agacDagitBedel(g), st = durum(d);
  return (
    <>
      <h2>Yetenek ağacı · {bos} / {p.toplam} puan boşta</h2>
      <p className="muted">Düğümü bir kez malzemeyle aç, sonra puanla tak. Puan parayla alınmaz: yeni tür +1 ({k.tur}), bölge patronu +3 ({k.patron}), başarım +1 ({k.basarim}), ilk 10 göçün her biri +2 ({k.goc}).</p>
      <div className="agac-harita">
        <svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
          <path d="M50 60 C50 54 42 54 36 48 M50 60 C50 54 58 54 64 48" className="dal govde" />
          {AGAC.flatMap((n) => n.req.map((r) => { const q = AGAC_BY_ID[r]; return <path key={r + n.id} d={`M${q.x} ${q.y} C${q.x} ${(q.y + n.y) / 2} ${n.x} ${(q.y + n.y) / 2} ${n.x} ${n.y}`} className={`dal${acik[r] && acik[n.id] ? ' on' : ''}`} />; }))}
          <path d="M22 9 H37 M63 9 H78" className="dal ayrim" />
        </svg>
        <b className="agac-ad" style={{ left: '16%' }}>Olta</b><b className="agac-ad" style={{ left: '84%' }}>Bıçak</b>
        {AGAC.map((n) => (
          <button key={n.id} className={`agac-dugum ${durum(n)}${sec === n.id ? ' sec' : ''}`} style={{ left: `${n.x}%`, top: `${(n.y / 60) * 100}%` }} aria-pressed={sec === n.id} aria-label={`${n.name}, ${{ takili: 'takılı', acik: 'açık', siradaki: 'açılabilir', kilitli: 'kilitli' }[durum(n)]}`} onClick={() => setSec(n.id)}>
            <Icon emoji={n.icon} /><small>{n.name}</small>
          </button>
        ))}
      </div>
      <div className={`agac-kart ${st}`}>
        <div><b><Icon emoji={d.icon} /> {d.name}</b> <small>{d.puan} puan{d.karsit ? ` · ${AGAC_BY_ID[d.karsit].name} ile birlikte takılamaz` : ''}</small><p>{d.desc}</p>
          {!acik[d.id] && <p className="agac-bedel">{MAT.filter(([m]) => d.cost[m]).map(([m, e]) => <span key={m} className={(m === 'coins' ? g.coins : g.mats[m]) >= d.cost[m]! ? '' : 'eksik'}>{fmt(d.cost[m]!)} <Icon emoji={e} /></span>)}{d.pearls && <span className={g.meta.pearls >= d.pearls ? '' : 'eksik'}>{d.pearls} inci</span>}</p>}
        </div>
        {!acik[d.id] ? <button className="btn" disabled={!yeter || eksikReq.length > 0} onClick={() => A.agacAc(d.id)}>{eksikReq.length ? `Önce: ${eksikReq.map((r) => AGAC_BY_ID[r].name).join(', ')}` : yeter ? 'Aç' : 'Malzeme eksik'}</button>
          : takili[d.id] ? <span className="chip">Takılı</span>
          : <button className="btn" disabled={bos < d.puan || !!(d.karsit && takili[d.karsit])} onClick={() => A.agacTak(d.id)}>{d.karsit && takili[d.karsit] ? `${AGAC_BY_ID[d.karsit].name} takılı` : bos < d.puan ? `${d.puan - bos} puan eksik` : `Tak (${d.puan} puan)`}</button>}
      </div>
      {p.takili > 0 && <div className="row"><button className="btn ghost" disabled={!bedava && g.coins < bedel} onClick={() => A.agacDagit()}>Puanları geri al {bedava ? '(bu göçte bedelsiz)' : `(${fmt(bedel)} 🪙)`}</button><span className="muted">Açtığın düğümler açık kalır.</span></div>}
    </>
  );
}
