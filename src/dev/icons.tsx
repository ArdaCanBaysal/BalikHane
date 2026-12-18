// Dev-only ikon sayfası: /icons.html. Oyunun gösterdiği tüm PNG/emoji ikonlarını 16/24/48 px, açık ve koyu HUD zemininde listeler.
import { createRoot } from 'react-dom/client';
import { Icon } from '../ui/Icon';
import iconSrc from '../ui/Icon.tsx?raw';
import '../styles.css';
import { ICON_DATA } from './iconData';

// Icon.tsx haritasındaki özgün anahtarlar (FE0F'li/FE0F'siz); emoji metni eşleşsin diye
const KEYS = new Set([...iconSrc.matchAll(/'([^']+)': '[a-z_]+'/g)].map((m) => m[1]));
const EMOJI_PRES = new Set('⚙⚒⛏⛈☀⌨⬆✏⚠🏘🛤🏛🏗🌧🌫🗺🛠🕶👁❄⛓'.match(/./gu));
const asKey = (e: string) => (KEYS.has(e) ? e : KEYS.has(e + '️') ? e + '️' : EMOJI_PRES.has(e) ? e + '️' : e);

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
  const png = ICON_DATA.filter((r) => r[3]);
  return (
    <div style={{ padding: 16, fontSize: 13 }}>
      <h2 style={{ margin: '0 0 6px' }}>İkon sayfası: {ICON_DATA.length} simge, {png.length} PNG anahtarı ({png.filter((r) => r[4]).length} dosya mevcut)</h2>
      <p style={{ margin: '0 0 12px', color: 'var(--muted)' }}>Sütunlar: simge, anlam, kullanım adedi, png durumu, koyu ve açık zeminde 16/24/48 px + HUD chip. PNG dosyası yoksa Icon bileşeni emoji metnine düşer.</p>
      <table style={{ borderCollapse: 'collapse' }}>
        <tbody>
          {ICON_DATA.map(([e, meaning, n, key, has]) => (
            <tr key={e} style={{ borderBottom: '1px solid #ffffff22' }}>
              <td style={{ fontSize: 22, padding: '4px 8px' }}>{e}</td>
              <td style={{ padding: '4px 8px', maxWidth: 230 }}>{meaning}</td>
              <td style={{ padding: '4px 8px', textAlign: 'right' }}>{n}x</td>
              <td style={{ padding: '4px 8px', color: key ? (has ? 'var(--good)' : 'var(--bad)') : 'var(--muted)' }}>{key ? `${key}.png ${has ? 'var' : 'YOK'}` : 'emoji'}</td>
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
