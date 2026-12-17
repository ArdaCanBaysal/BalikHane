// Hata / öneri bildirme penceresi (B tuşu ya da HUD düğmesi).
import { useMemo, useState } from 'react';
import { FEEDBACK_MAX, collectInfo, formatReport, pendingReports, clearPending, sendFeedback, type FeedbackKind } from '../game/feedback';

export function FeedbackModal({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState<FeedbackKind>('hata');
  const [text, setText] = useState('');
  const [state, setState] = useState<'edit' | 'sending' | 'sent' | 'offline'>('edit');
  const [err, setErr] = useState('');
  const info = useMemo(() => collectInfo(), []);
  const pending = state === 'offline' ? pendingReports() : [];
  const copyText = () => (pending.length ? pending.map((p) => formatReport(p.kind, p.text, p.info)).join('\n\n------\n\n') : formatReport(kind, text, info));
  const send = async () => {
    setState('sending'); setErr('');
    try { setState((await sendFeedback(kind, text)) ? 'sent' : 'offline'); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); setState('edit'); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(copyText()); setErr('Panoya kopyalandı: Arda\'ya yolla.'); clearPending(); } catch { setErr('Kopyalanamadı: metni elle seç.'); } };
  return (
    <div className="modal" onPointerDown={(e) => { if (e.target === e.currentTarget && state !== 'sending') onClose(); }}>
      <div className="panel small feedback" onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onClose(); }}>
        <button className="close" onClick={onClose} aria-label="Kapat">✕</button>
        <h1>🐞 Bildir</h1>
        {state === 'sent' && <><p>Teşekkürler! Bildirimin iletildi.</p><button className="btn" onClick={onClose}>Kapat</button></>}
        {state === 'offline' && <>
          <p>Sunucuya ulaşılamadı; bildirimin bu tarayıcıda saklandı. <b>Kopyala</b> ile panoya alıp Arda'ya yollayabilirsin.</p>
          <textarea readOnly value={copyText()} rows={8} onFocus={(e) => e.currentTarget.select()} />
          <div className="row"><button className="btn" onClick={copy}>Kopyala</button><button className="btn ghost" onClick={onClose}>Kapat</button></div>
          {err && <p className="muted">{err}</p>}
        </>}
        {(state === 'edit' || state === 'sending') && <>
          <div className="assign">
            <button className={kind === 'hata' ? 'on' : ''} onClick={() => setKind('hata')}>🐛 Hata</button>
            <button className={kind === 'oneri' ? 'on' : ''} onClick={() => setKind('oneri')}>💡 Öneri</button>
          </div>
          <textarea autoFocus value={text} maxLength={FEEDBACK_MAX} rows={6} onChange={(e) => setText(e.target.value)} placeholder={kind === 'hata' ? 'Ne oldu? Ne bekliyordun?' : 'Ne eklenmesini/değişmesini istersin?'} />
          <small className="muted">{text.length}/{FEEDBACK_MAX}</small>
          <details><summary className="muted">Otomatik eklenen teknik bilgi (kayıt kodu eklenmez)</summary><pre className="fbinfo">{JSON.stringify(info, null, 1)}</pre></details>
          {err && <p className="muted">{err}</p>}
          <div className="row"><button className="btn" disabled={!text.trim() || state === 'sending'} onClick={send}>{state === 'sending' ? 'Gönderiliyor…' : 'Gönder'}</button><button className="btn ghost" onClick={onClose}>İptal</button></div>
        </>}
      </div>
    </div>
  );
}
