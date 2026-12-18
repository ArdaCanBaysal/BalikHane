// T ile açılan yarım daire emote menüsü (1–8 tuşları ya da tıkla). Esc / T kapatır.
import { EMOTES } from '../data/emotes';
import { emoteHook, setUi } from '../game/ui';

export function EmoteWheel() {
  const n = EMOTES.length;
  return (
    <div className="emote-wheel" role="menu" aria-label="Emote menüsü">
      {EMOTES.map((e, i) => {
        const a = Math.PI + (i + 0.5) * (Math.PI / n); // üst yarım daire, soldan sağa
        return (
          <button key={e.id} role="menuitem" className="emote-btn" style={{ left: `calc(50% + ${Math.cos(a) * 150}px)`, top: `${Math.sin(a) * 150 + 160}px` }}
            onClick={() => emoteHook.play(e.id)} title={`${e.name} (${i + 1})`}>
            <span className="emo">{e.emoji}</span><small>{i + 1}</small>
          </button>
        );
      })}
      <button className="emote-close" onClick={() => setUi({ emoteMenu: false })} aria-label="Kapat">✕</button>
    </div>
  );
}
