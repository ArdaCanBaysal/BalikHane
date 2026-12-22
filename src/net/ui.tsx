// Başlangıç ekranı (yerel / çevrimiçi), dünya listesi ve bağlantı uyarısı.
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, getSession, logout, type WorldInfo } from './api';
import { enterWorld, exitWorld, useNetState } from './session';
import { onLoadProgress } from '../three/glbModels';
import './net.css';

type Screen = 'menu' | 'auth' | 'worlds';
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Açılış ekranı: arkada canlı manzara (denizden kemer ve ada), oyunun adı, yükleme çubuğu. Düğmeler dünya kurulup ilk
 *  kareler çizilince açılır; Başla'ya basınca ekran solar, kamera manzaradan oyuncuya iner (World.startIntro). */
export function StartScreen({ onStart }: { onStart: () => void }) {
  const [screen, setScreen] = useState<Screen>(() => (getSession() ? 'worlds' : 'menu'));
  const [p, setP] = useState({ done: 0, total: 0 });
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => onLoadProgress((done, total) => setP({ done, total })), []);
  useEffect(() => {
    const id = window.setInterval(() => { const w = (window as unknown as { balikhane?: { frames: number } }).balikhane; if (w && w.frames >= 4) setReady(true); }, 120);
    return () => window.clearInterval(id);
  }, []);
  const begin = useCallback(() => {
    if (!ready || leaving) return;
    setLeaving(true);
    (window as unknown as { balikhane?: { startIntro(): void } }).balikhane?.startIntro();
    const t0 = performance.now(), id = window.setInterval(() => { // kamera inince arayüz ve rehber gelir
      if ((window as unknown as { balikhane?: { introActive: boolean } }).balikhane?.introActive && performance.now() - t0 < 8000) return;
      window.clearInterval(id); onStart();
    }, 60);
  }, [ready, leaving, onStart]);
  const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
  const building = p.total > 0 && p.done >= p.total;
  const status = ready ? 'Hazır' : building ? 'Köy kuruluyor…' : p.total ? `Modeller yükleniyor · %${pct}` : 'Yükleniyor…';
  return (
    <div className={`title-screen${ready ? ' ready' : ''}${leaving ? ' leaving' : ''}`}>
      <div className="title-brand">
        <h1>BALIKHANE</h1>
        <p>Tut, soy ya da soyma, sat.</p>
      </div>
      <div className="title-panel net">
        {screen === 'menu' && <>
          <div className="net-row">
            <button className="btn title-start" disabled={!ready} onClick={begin}>{ready ? 'Başla' : 'Yükleniyor…'}</button>
            <button className="btn ghost" disabled={!ready} onClick={() => setScreen(getSession() ? 'worlds' : 'auth')}>Çevrimiçi</button>
          </div>
          <p className="muted"><kbd>WASD</kbd> yürü · fare ile bak · <kbd>E</kbd> etkileşim · <kbd>Tab</kbd> yönetim</p>
        </>}
        {screen === 'auth' && <Auth done={() => setScreen('worlds')} back={() => setScreen('menu')} />}
        {screen === 'worlds' && <Worlds onStart={begin} back={() => setScreen('menu')} signedOut={() => setScreen('auth')} />}
        <div className="title-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={ready ? 100 : building ? 99 : pct} aria-label="Oyun yükleniyor">
          <div className="loading-track"><div className="loading-fill" style={{ width: `${ready ? 100 : building ? 96 : Math.max(3, pct * 0.9)}%` }} /></div>
          <span>{status}</span>
        </div>
      </div>
    </div>
  );
}


function Auth({ done, back }: { done: () => void; back: () => void }) {
  const [register, setRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await (register ? api.register(username, password) : api.login(username, password));
      done();
    } catch (err) { setError(message(err)); setBusy(false); }
  };
  return (
    <form onSubmit={submit}>
      <h2>{register ? 'Kayıt ol' : 'Giriş yap'}</h2>
      <label className="net-field">Kullanıcı adı
        <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required autoFocus />
      </label>
      <label className="net-field">Parola
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={register ? 'new-password' : 'current-password'} required />
      </label>
      {error && <p className="net-error" role="alert">{error}</p>}
      <div className="net-row">
        <button className="btn" disabled={busy}>{register ? 'Kayıt ol' : 'Giriş yap'}</button>
        <button className="btn ghost" type="button" onClick={() => { setRegister(!register); setError(''); }}>{register ? 'Hesabım var' : 'Hesabım yok'}</button>
        <button className="btn ghost" type="button" onClick={back}>Geri</button>
      </div>
    </form>
  );
}

function Worlds({ onStart, back, signedOut }: { onStart: () => void; back: () => void; signedOut: () => void }) {
  const [worlds, setWorlds] = useState<WorldInfo[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [open, setOpen] = useState(true);
  const [code, setCode] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);

  const fail = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) { logout(); signedOut(); }
    else setError(message(e));
  }, [signedOut]);
  const refresh = useCallback(() => api.worlds().then(setWorlds).catch(fail), [fail]);
  // Yalnızca ilk açılışta; sonrası işlemlerden sonra yenilenir.
  useEffect(() => { void refresh(); }, []); // eslint-disable-line

  const run = async (job: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await job(); await refresh(); } catch (e) { fail(e); }
    setBusy(false);
  };
  const play = async (w: WorldInfo) => {
    setBusy(true); setError('');
    try { await enterWorld(w); onStart(); } catch (e) { setError(message(e)); setBusy(false); }
  };
  const patch = (w: WorldInfo, p: Parameters<typeof api.update>[1]) => run(() => api.update(w.id, p));

  return (
    <>
      <h2>Dünyalarım{getSession() ? ` · ${getSession()!.user.username}` : ''}</h2>
      {error && <p className="net-error" role="alert">{error}</p>}
      {worlds === null && !error && <p className="muted">Yükleniyor…</p>}
      {worlds?.length === 0 && <p className="muted">Henüz dünyan yok. Yeni bir dünya kur ya da davet koduyla katıl.</p>}
      <ul className="list net-worlds">
        {worlds?.map((w) => (
          <li key={w.id}>
            <div className="net-world-head">
              <b>{w.name}</b>
              <small>{w.owner ? 'sahibi sensin' : 'üyesin'}{w.sahipYokkenGirilebilir ? '' : ' · sahibi yokken kapalı'}</small>
              <button className="btn small" disabled={busy} onClick={() => play(w)}>Oyna</button>
              <button className="btn small ghost" disabled={busy} onClick={() => { setEditing(editing === w.id ? null : w.id); setLeaving(null); }}>Ayarlar</button>
            </div>
            {editing === w.id && (
              <div className="net-world-set">
                <label className="net-field">Davet kodu
                  <input value={w.inviteCode} readOnly onFocus={(e) => e.target.select()} />
                </label>
                {w.owner && <>
                  <form className="net-inline" onSubmit={(e) => { e.preventDefault(); void patch(w, { name: String(new FormData(e.currentTarget).get('name')) }); }}>
                    <input name="name" defaultValue={w.name} maxLength={48} required aria-label="Dünya adı" />
                    <button className="btn small" disabled={busy}>Adı kaydet</button>
                  </form>
                  <label className="net-check">
                    <input type="checkbox" checked={w.sahipYokkenGirilebilir} disabled={busy} onChange={(e) => void patch(w, { sahipYokkenGirilebilir: e.target.checked })} />
                    Ben yokken üyeler girebilir
                  </label>
                </>}
                {leaving === w.id
                  ? <div className="net-row">
                      <span className="muted">Kovan ve ambarın silinir; son üyeysen dünya da silinir. Emin misin?</span>
                      <button className="btn small danger" disabled={busy} onClick={() => run(() => api.leave(w.id))}>Evet, ayrıl</button>
                      <button className="btn small ghost" onClick={() => setLeaving(null)}>Vazgeç</button>
                    </div>
                  : <div><button className="btn small ghost" onClick={() => setLeaving(w.id)}>Dünyadan ayrıl</button></div>}
              </div>
            )}
          </li>
        ))}
      </ul>
      <form className="net-block" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api.create(name, open); setName(''); }); }}>
        <h2>Yeni dünya</h2>
        <div className="net-inline">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Dünya adı" maxLength={48} required aria-label="Yeni dünya adı" />
          <button className="btn small" disabled={busy}>Oluştur</button>
        </div>
        <label className="net-check">
          <input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} />
          Ben yokken üyeler girebilir
        </label>
      </form>
      <form className="net-block" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api.join(code); setCode(''); }); }}>
        <h2>Davet koduyla katıl</h2>
        <div className="net-inline">
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Davet kodu" required aria-label="Davet kodu" />
          <button className="btn small" disabled={busy}>Katıl</button>
        </div>
      </form>
      <div className="net-row">
        <button className="btn ghost" onClick={back}>Geri</button>
        <button className="btn ghost" onClick={() => { logout(); back(); }}>Oturumu kapat</button>
      </div>
    </>
  );
}

export function NetOverlay() {
  const { status, reason } = useNetState();
  if (status === 'idle') return null;
  if (status === 'online') return <PlayersPanel />;
  return (
    <div className="modal net-down" role="alertdialog" aria-live="assertive">
      <div className="panel small">
        <h1>{status === 'closed' ? 'Dünya kapandı' : 'Bağlantı yok'}</h1>
        <p>{reason}</p>
        {status !== 'closed' && <p className="muted">Oyun duraklatıldı. Yeniden bağlanılıyor…</p>}
        <button className="btn" onClick={exitWorld}>Dünyalara dön</button>
      </div>
    </div>
  );
}

function PlayersPanel() {
  const { world, players, members } = useNetState();
  const [open, setOpen] = useState(true);
  if (!world) return null;
  const online = new Set(players.map((p) => p.id));
  const sorted = [...members].sort((a, b) => Number(online.has(b.id)) - Number(online.has(a.id)) || a.name.localeCompare(b.name, 'tr'));
  return (
    <aside className="net-players" aria-label="Dünyadaki oyuncular">
      <button className="net-players-head" aria-expanded={open} onClick={(e) => { setOpen(!open); e.currentTarget.blur(); }}>
        Dünyadaki oyuncular ({online.size}/{members.length}) {open ? '▾' : '▸'}
      </button>
      {open && <>
        <b className="net-players-world">{world.name}</b>
        <small>Davet kodu: <code>{world.inviteCode}</code></small>
        <ul>
          {sorted.map((m) => (
            <li key={m.id} className={online.has(m.id) ? 'on' : ''}>
              <i aria-hidden="true" />{m.name}<small>{online.has(m.id) ? 'çevrimiçi' : 'çevrimdışı'}</small>
            </li>
          ))}
        </ul>
      </>}
    </aside>
  );
}
