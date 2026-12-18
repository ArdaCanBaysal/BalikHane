// Dev-only ikon sayfası: /icons.html. Oyunun gösterdiği tüm PNG/emoji ikonlarını 16/24/48 px, açık ve koyu HUD zemininde listeler.
import { createRoot } from 'react-dom/client';
import { Icon, iconKind } from '../ui/Icon';
import '../styles.css';
import { ICON_DATA } from './iconData';

const asKey = (e: string) => e;

const SIZES = [16, 24, 48];
const BG = { dark: 'var(--panel)', light: '#f4f1e8' };

function Cell({ e, bg }: { e: string; bg: 'dark' | 'light' }) {
  return (
    <div style={{ background: BG[bg], border: '1px solid var(--line)', borderRadius: 10, padding: '4px 10px', display: 'flex', alignItems: 'center', gap: 12, color: bg === 'dark' ? 'var(--text)' : '#222' }}>
      {SIZES.map((s) => <span key={s} style={{ fontSize: s, lineHeight: 1 }}><Icon emoji={asKey(e)} /></span>)}
      <span className="chip" style={{ fontSize: 14, color: bg === 'dark' ? undefined : '#222' }}><Icon emoji={asKey(e)} /> 123</span>
    </div>
  );
}

function Sheet() {
  const kinds = ICON_DATA.map((r) => iconKind(r[0]));
  return (
    <div style={{ padding: 16, fontSize: 13 }}>
      <h2 style={{ margin: '0 0 6px' }}>İkon sayfası: {ICON_DATA.length} simge: {kinds.filter((k) => k === 'svg').length} SVG, {kinds.filter((k) => k === 'png').length} PNG, {kinds.filter((k) => k === 'emoji').length} emoji</h2>
      <p style={{ margin: '0 0 12px', color: 'var(--muted)' }}>Sütunlar: simge, anlam, kullanım adedi, png durumu, koyu ve açık zeminde 16/24/48 px + HUD chip. SVG yoksa PNG, o da yoksa emoji metni.</p>
      <table style={{ borderCollapse: 'collapse' }}>
        <tbody>
          {ICON_DATA.map(([e, meaning, n]) => (
            <tr key={e} style={{ borderBottom: '1px solid #ffffff22' }}>
              <td style={{ fontSize: 22, padding: '4px 8px' }}>{e}</td>
              <td style={{ padding: '4px 8px', maxWidth: 230 }}>{meaning}</td>
              <td style={{ padding: '4px 8px', textAlign: 'right' }}>{n}x</td>
              <td style={{ padding: '4px 8px', color: iconKind(e) === 'emoji' ? 'var(--bad)' : 'var(--good)' }}>{iconKind(e)}</td>
              <td style={{ padding: 4 }}><Cell e={e} bg="dark" /></td>
              <td style={{ padding: 4 }}><Cell e={e} bg="light" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// styles.css kaydırmayı kapatır; sayfa tam boyda akmalı
for (const el of [document.documentElement, document.body, document.getElementById('root')!]) { el.style.height = 'auto'; el.style.overflow = 'visible'; }
createRoot(document.getElementById('root')!).render(<Sheet />);
