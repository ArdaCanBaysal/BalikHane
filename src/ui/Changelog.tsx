import { useEffect, useState } from 'react';
import { CHANGELOG, CURRENT_VERSION, type ChangeKind } from '../changelog';
import './changelog.css';

const SEEN_KEY = 'balikhane-surum-goruldu';
const KINDS: [ChangeKind, string][] = [['eklendi', 'Eklendi'], ['düzeldi', 'Düzeldi'], ['değişti', 'Değişti'], ['kaldırıldı', 'Kaldırıldı']];

/** a, b'den yeni mi (1.10.0 > 1.9.0). */
const newer = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true }) > 0;

function unseen(): boolean {
  try {
    const seen = localStorage.getItem(SEEN_KEY);
    return !seen || newer(CURRENT_VERSION, seen);
  } catch { return true; }
}

const trDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });

export function Changelog() {
  const [open, setOpen] = useState(unseen);
  const close = () => {
    setOpen(false);
    try { localStorage.setItem(SEEN_KEY, CURRENT_VERSION); } catch { /* depo yok */ }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => { if (ev.code === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // preventDefault: düğme odak almasın, yoksa oyundaki Boşluk tuşu düğmeye basar.
  const noFocus = (ev: { preventDefault: () => void }) => ev.preventDefault();

  return (
    <>
      {open && (
        <section className="changelog" aria-label="Sürüm notları">
          <header>
            <b>Sürüm Notları</b>
            <button onMouseDown={noFocus} onClick={close} aria-label="Sürüm notlarını kapat">✕</button>
          </header>
          <div className="changelog-list">
            {CHANGELOG.map((r) => (
              <article key={r.version}>
                <h3>v{r.version} · {r.title}</h3>
                <small>{trDate(r.date)}</small>
                {KINDS.map(([kind, label]) => {
                  const items = r.changes.filter((c) => c.type === kind);
                  return items.length === 0 ? null : (
                    <div key={kind}>
                      <h4 className={kind}>{label}</h4>
                      <ul>{items.map((c) => <li key={c.text}>{c.text}</li>)}</ul>
                    </div>
                  );
                })}
              </article>
            ))}
          </div>
        </section>
      )}
      <button className="changelog-badge" onMouseDown={noFocus} onClick={() => (open ? close() : setOpen(true))} aria-expanded={open} title="Sürüm Notları">
        Sürüm Notları · v{CURRENT_VERSION}
      </button>
    </>
  );
}
