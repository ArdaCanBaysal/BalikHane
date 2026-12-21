import { useEffect, useState } from 'react';
import { onLoadProgress } from '../three/glbModels';

/** Açılış yükleme ekranı: modellerin kaçının geldiğini gösterir, dünya kurulunca kaybolur. */
export function LoadingBar() {
  const [p, setP] = useState({ done: 0, total: 0 });
  const [ready, setReady] = useState(false);
  useEffect(() => onLoadProgress((done, total) => setP({ done, total })), []);
  useEffect(() => {
    const id = window.setInterval(() => { if ((window as unknown as { balikhane?: unknown }).balikhane) setReady(true); }, 150);
    return () => window.clearInterval(id);
  }, []);
  if (ready) return null;
  const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
  const building = p.total > 0 && p.done >= p.total;
  return (
    <div className="loading-screen" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={building ? 100 : pct} aria-label="Oyun yükleniyor">
      <div className="loading-panel">
        <h1>Balıkhane</h1>
        <div className="loading-track"><div className="loading-fill" style={{ width: `${building ? 100 : Math.max(3, pct)}%` }} /></div>
        <p>{building ? 'Köy kuruluyor…' : p.total ? `Modeller yükleniyor · %${pct}` : 'Yükleniyor…'}</p>
      </div>
    </div>
  );
}
