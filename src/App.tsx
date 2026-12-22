import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type CSSProperties } from 'react';
import { audio } from './audio';
import { BOAT, DAY_LENGTH } from './data/balance';
import { REGIONS, fishByLevel } from './data/fish';
import { hooks, sizeLabel } from './game/actions';
import { foremanLabel, foremanWorkerCount } from './game/foreman';
import { activeBait, clicksFor, fmt, fotdMult, holdCap, holdUsed, kovaCap, rawValue, regionReqs, regionUnlocked, newRegion, nextRegion, villageLevel } from './game/logic';
import { pk, stockCount, type Game } from './game/state';
import { bump, clearOffline, getG, offlineReport, save, useGame } from './game/store';
import { useNetBlocked } from './net/session';
import { NetOverlay, StartScreen } from './net/ui';
import { emitUpgradeFeedback, guideHook, isPaused, pushFx, setUi, toast, useUi } from './game/ui';
import { saleFeedback } from './three/playerFeedback';
import { loadModels } from './three/glbModels';
import { World } from './three/World';
import { FishIcon } from './ui/FishIcon';
import { Icon } from './ui/Icon';
import { Changelog } from './ui/Changelog';
import { FeedbackModal } from './ui/FeedbackModal';
import { EmoteWheel } from './ui/EmoteWheel';
import { TouchControls } from './ui/TouchControls';
import { CrateOpening } from './ui/CrateOpening';
import { eventDef } from './data/events';
import { Aktarim, FlowBar, Pazar, Yonetim } from './ui/Panels';
import { currentGuideBase, GUIDE_STEPS, guideIntros } from './game/guide';

hooks.toast = toast;
hooks.sfx = (n) => audio.play(n);
hooks.upgrade = (info) => {
  pushFx(info?.title ?? 'Geliştirme tamamlandı', 'rare', info?.sub ?? 'Yeni kademe etkisi etkin');
  emitUpgradeFeedback();
};
hooks.sell = saleFeedback;
hooks.boss = (title, sub) => pushFx(title, 'boss', sub);

/** Hedef zinciri: her adım mevcut oyun durumundan hesaplanır, ayrı kayıt alanı gerekmez. */
const OBJECTIVES: { done: (g: Game) => boolean; text: (g: Game) => string; toast: string }[] = [
  { done: (g) => g.stats.caught > 0, text: () => 'Güney iskelesine git ve E ile balık tut', toast: '🎣 İlk balığını tuttun!' },
  { done: (g) => g.stats.sold > 0, text: () => 'Balığı pazarda sat · İstersen önce tezgahta soy', toast: '🪙 İlk satış tamamlandı!' },
  { done: (g) => g.stats.cleaned > 0, text: (g) => (g.benches > 0 ? 'Tezgahta bir balık soy: soyulmuş balık çok daha değerli' : 'Balıkhane kur, sonra tezgahta bir balık soy'), toast: '🔪 İlk balığını soydun!' },
  { done: (g) => g.rod.lvl > 1, text: () => 'Yönetim panelinden (Tab) oltanı geliştir', toast: '🎣 Olta geliştirildi!' },
  { done: (g) => g.build.lonca > 0, text: () => 'Lonca binasını kur: sipariş panosu ve kontratlar açılır', toast: '📜 Lonca kuruldu: sipariş panosu açıldı!' },
  { done: (g) => g.npc.fisher.n > 0, text: () => 'İlk balıkçı köylüyü işe al: sen yokken de balık tutsun', toast: '🧑‍🌾 İlk balıkçın işe başladı!' },
  { done: (g) => g.npc.cleaner.n > 0, text: () => 'İlk soyucuyu işe al (tezgâh gerekir)', toast: '🔪 İlk soyucun işe başladı!' },
  { done: (g) => g.rail.lines.some(Boolean), text: () => 'Ray Atölyesi kur ve ilk rayını döşe', toast: '🛤️ İlk ray hattı hazır!' },
  { done: (g) => regionUnlocked(g, 1), text: () => 'Olta seviyeni yükselt ve yeni bölgenin iskelesine git', toast: '🗺️ Yeni bölge açıldı!' },
];
const objectiveIndex = (g: Game) => { const i = OBJECTIVES.findIndex((o) => !o.done(g)); return i < 0 ? OBJECTIVES.length : i; };

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

export function App() {
  const g = useGame();
  const ui = useUi();
  const netBlocked = useNetBlocked();
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const world = useRef<World | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [introQueue, setIntroQueue] = useState<string[]>([]);
  const previousIntros = useRef<Record<string, boolean> | null>(null);
  const announcedIntros = useRef(new Set<string>());
  const [controlsOpen, setControlsOpen] = useState(false);
  const [startupError, setStartupError] = useState<Error | null>(null);
  const lastVolume = useRef(g.settings.master || 0.8);
  // Gizli geliştirici paneli: yalnızca localStorage 'balikhane-dev' = '1' ise modül yüklenir ve çalışır.
  const [DevPanel, setDevPanel] = useState<ComponentType | null>(null);
  useEffect(() => {
    let on = false;
    try { on = localStorage.getItem('balikhane-dev') === '1'; } catch { /* depo yok */ }
    if (on) import('./ui/DevPanel').then((m) => setDevPanel(() => m.default)).catch(() => {});
  }, []);

  const hideTasks = g.settings.hideTasks === true;
  const toggleTasks = () => {
    const cur = getG();
    cur.settings.hideTasks = !cur.settings.hideTasks;
    bump();
    save();
  };
  const toggleTasksRef = useRef(toggleTasks);
  toggleTasksRef.current = toggleTasks;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyG' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || isPaused()) return;
      toggleTasksRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const objIdx = objectiveIndex(g);
  const intros = guideIntros(g, ui.storm, ui.prompt);
  const introFlags: Record<string, boolean> = {};
  for (const intro of intros) introFlags[intro.id] = intro.unlocked;
  const introSignature = intros.map((intro) => `${intro.id}:${intro.unlocked ? 1 : 0}`).join('|');
  const activeIntro = introQueue[0] ? intros.find((intro) => intro.id === introQueue[0]) : undefined;
  const guideStep = Math.min(g.guideStep, GUIDE_STEPS.length - 1);
  const guideTarget = !g.tutorialSeen && ui.started ? GUIDE_STEPS[guideStep] : null;
  const prevObj = useRef(objIdx);
  useEffect(() => {
    if (objIdx > prevObj.current && ui.started) toast(OBJECTIVES[objIdx - 1].toast);
    prevObj.current = objIdx;
  }, [objIdx, ui.started]);

  useEffect(() => {
    const previous = previousIntros.current;
    previousIntros.current = introFlags;
    if (!previous || !ui.started) return;
    const gained = intros.filter((intro) =>
      intro.unlocked && !previous[intro.id] && !g.guideSeen.includes(intro.id) && !announcedIntros.current.has(intro.id));
    if (gained.length) {
      gained.forEach((intro) => announcedIntros.current.add(intro.id));
      setIntroQueue((queue) => [...queue, ...gained.map((intro) => intro.id)]);
    }
  }, [introSignature, g.guideSeen, ui.started]);

  useEffect(() => {
    if (!activeIntro || g.guideSeen.includes(activeIntro.id)) return;
    g.guideSeen = [...g.guideSeen, activeIntro.id];
    bump();
    save();
  }, [activeIntro?.id]);

  useEffect(() => {
    if (!ui.started || g.tutorialSeen || guideOpen || activeIntro) return;
    const step = GUIDE_STEPS[g.guideStep];
    if (!step?.done(g, ui.mode, ui.prompt, g.guideBase)) return;
    g.guideStep = Math.min(GUIDE_STEPS.length, g.guideStep + 1);
    if (g.guideStep >= GUIDE_STEPS.length) g.tutorialSeen = true;
    bump();
    save();
  }, [ui.started, ui.mode, ui.prompt, guideOpen, activeIntro?.id, g.guideStep, g.tutorialSeen]);

  useLayoutEffect(() => {
    setUi({ pauseOverlay: Boolean(guideOpen || activeIntro || controlsOpen || offlineReport || !ui.started || netBlocked || ui.crate || ui.feedbackOpen) });
  }, [guideOpen, activeIntro?.id, controlsOpen, offlineReport, ui.started, netBlocked, ui.crate, ui.feedbackOpen]);

  guideHook.show = () => {
    g.guideStep = 0;
    g.guideBase = currentGuideBase(g);
    g.tutorialSeen = false;
    setUi({ panel: null });
    bump();
    save();
    setGuideOpen(true);
  };

  useEffect(() => {
    const canvasElement = canvas.current;
    const overlayElement = overlay.current;
    if (!canvasElement || !overlayElement) {
      setStartupError(new Error('Oyun tuvali bulunamadı.'));
      return;
    }

    const handleContextLost = () => setStartupError(new Error('WebGL bağlamı kayboldu.'));
    canvasElement.addEventListener('webglcontextlost', handleContextLost);
    let w: World | null = null, cancelled = false;
    void loadModels().finally(() => { // GLB modeller (varsa) dünya kurulmadan önce yüklenir
      if (cancelled) return;
      try {
        w = new World(canvasElement, overlayElement, (error) => setStartupError(asError(error)));
        world.current = w;
        (window as unknown as { balikhane: World }).balikhane = w;
      } catch (error) {
        setStartupError(asError(error));
      }
    });
    return () => {
      cancelled = true;
      canvasElement.removeEventListener('webglcontextlost', handleContextLost);
      w?.dispose();
      world.current = null;
    };
  }, []);

  if (startupError) return <ErrorScreen error={startupError} />;

  const count = stockCount(g.kova), cap = kovaCap(g);
  const f = g.day.t / DAY_LENGTH;
  const clock = f < 0.61 ? '☀️' : f < 0.675 ? '🌇' : f < 0.985 ? '🌙' : f < 1 || f < 0.05 ? '🌅' : '☀️';
  const weatherIcon = ui.weather === 'storm' ? '⛈️' : ui.weather === 'rain' ? '🌧️' : ui.weather === 'fog' ? '🌫️' : '☀️';
  const raw = (s: Record<string, number>, src: 'kova' | 'queue') => Object.keys(s).filter((k) => pk(k).k === 'r').sort((a, b) => rawValue(b) - rawValue(a)).map((key) => ({ src, key, n: s[key], ...pk(key) }));
  const cleanList = ui.mode === 'cleaning' ? [...raw(g.kova, 'kova'), ...raw(g.queue, 'queue')] : [];
  const hasMats = g.mats.wood + g.mats.stone + g.mats.iron > 0;
  const bait = activeBait(g);
  const objective = objIdx < OBJECTIVES.length ? OBJECTIVES[objIdx].text(g) : 'Tüm hedefler tamam · Balıkhaneni büyüt, yeni bölgeleri keşfet, göçle yeniden başla';
  const dismissGuide = (skip = false) => {
    if (skip) {
      g.guideStep = GUIDE_STEPS.length;
      g.tutorialSeen = true;
      g.guideSeen = [...new Set([...g.guideSeen, ...intros.map((intro) => intro.id)])];
      setIntroQueue([]);
    }
    bump();
    save();
    setGuideOpen(false);
  };
  const continueIntro = () => setIntroQueue((queue) => queue.slice(1));
  const startGame = () => {
    audio.start();
    setUi({ started: true });
    const g = getG(); // çevrimiçi girişte oyun nesnesi değişmiş olabilir
    if (!g.tutorialSeen && g.stats.caught === 0 && g.stats.cleaned === 0 && g.stats.sold === 0) {
      g.guideStep = 0;
      g.guideBase = currentGuideBase(g);
      setGuideOpen(true);
    } else if (!g.tutorialSeen) {
      g.guideStep = GUIDE_STEPS.length;
      g.tutorialSeen = true;
      bump();
      save();
    }
  };
  const toggleSound = () => {
    if (g.settings.master > 0) {
      lastVolume.current = g.settings.master;
      g.settings.master = 0;
    } else {
      g.settings.master = lastVolume.current;
    }
    bump();
    audio.setVolumes(g.settings.master, g.settings.sfx, g.settings.music);
  };
  const toggleGraphicsQuality = () => {
    const quality = g.settings.gfx === 0 ? 2 : 0;
    if (world.current) world.current.setGraphicsQuality(quality);
    else g.settings.gfx = quality;
    bump();
    save();
  };

  return (
    <div className={ui.started ? 'game' : 'game pre'}>
      <canvas ref={canvas} className="view" />
      <canvas ref={overlay} className="view overlay" />
      {DevPanel && <DevPanel />}
      {ui.started && !ui.panel && !ui.feedbackOpen && !ui.crate && !ui.emoteMenu && !guideOpen && !activeIntro && !controlsOpen && !offlineReport && !netBlocked && (
        <TouchControls
          onMove={(x, y) => world.current?.setTouchMove(x, y)}
          onInteract={(pressed) => world.current?.touchInteract(pressed)}
          onSecondary={() => world.current?.touchSecondary()}
          onHold={(pressed) => world.current?.touchHold(pressed)}
        />
      )}

      <div className="hud top">
        <span className="chip coin" title="Sikke: Balık satışı, sipariş, kontrat ve sandıklardan kazanılır; olta, bıçak, yem, bina, köylü, tekne, ray ve malzemelere harcanır"><Icon emoji="🪙" /> {fmt(g.coins)}</span>
        <span className="chip pearl" title="Deniz İncisi: Kontratlar ve göçten kazanılır; Göç sekmesinde kalıcı yeteneklere harcanır"><Icon emoji="🦪" /> {fmt(g.meta.pearls)}</span>
        {g.contract && !hideTasks && (
          <span className={'chip' + (g.contract.progress >= g.contract.target ? ' ready' : '')} title={`${g.contract.title}: ${g.contract.desc}`}>
            <Icon emoji="📋" /> {g.contract.progress}/{g.contract.target}
          </span>
        )}
        <span className={'chip' + (count >= cap ? ' warn' : '')}><Icon emoji="🪣" /> {count}/{cap}</span>
        {g.boat.hull > 0 && <span className={'chip' + (holdUsed(g) >= holdCap(g) ? ' warn' : '')}><Icon emoji="⛵" /> {holdUsed(g)}/{holdCap(g)}</span>}
        <span className="chip"><Icon emoji="🎣" /> {g.rod.lvl}</span>
        <span className="chip" title={`Yem: ${bait.name}`}><Icon emoji={bait.icon} /> {bait.id === 'yemsiz' ? 'Yemsiz' : g.bait.counts[bait.id] ?? 0}</span>
        <span className="chip"><Icon emoji="🔪" /> {g.knife.lvl}</span>
        {g.workerAssist.left > 0 && g.workerAssist.kind && foremanWorkerCount(g, g.workerAssist.kind) > 0 && <span className="chip ready" title="Aktif işte ve sonraki 10 saniye ilgili köylüler %40 hızlı çalışır"><Icon emoji="👷" /> Ustabaşı: {foremanLabel(g.workerAssist.kind)} +%40</span>}
        {hasMats && <span className="chip"><Icon emoji="🪵" /> {fmt(g.mats.wood)} · <Icon emoji="🪨" /> {fmt(g.mats.stone)} · <Icon emoji="⛓️" /> {fmt(g.mats.iron)}{g.build.tasOcagi > 0 || g.mats.tugla > 0 ? <> · <Icon emoji="🧱" /> {fmt(g.mats.tugla)}{g.furnace.done.some((d) => d > 0) ? ' ✅' : ''}</> : null}</span>}
        <span className="chip"><Icon emoji="🏘️" /> {villageLevel(g)}</span>
        {g.event && <span className="chip" title={eventDef(g.event.id)?.desc}><Icon emoji={eventDef(g.event.id)?.icon ?? ""} /> {eventDef(g.event.id)?.name} {Math.floor(g.event.left / 60)}:{String(Math.floor(g.event.left % 60)).padStart(2, '0')}</span>}
        <span className="chip" title="Günün balığı"><Icon emoji={clock} /> <Icon emoji={weatherIcon} /> {fishByLevel(g.day.fotd).name} ×{fotdMult(g)}</span>
      </div>
      <div className="hud right">
        <button onClick={() => world.current?.togglePanel('yonetim')}><Icon emoji="📋" /> Yönetim <kbd>Tab</kbd></button>
        <button onClick={() => world.current?.toggleView()}><Icon emoji="🎥" /> {ui.view === 'tp' ? '3. şahıs' : '1. şahıs'} <kbd>V</kbd></button>
        <button onClick={toggleGraphicsQuality}><Icon emoji="🎨" /> Grafik: {g.settings.gfx === 0 ? 'Düşük' : 'Yüksek'}</button>
        <button onClick={() => setControlsOpen(true)}><Icon emoji="⌨" /> Kontroller</button>
        <button onClick={() => setUi({ feedbackOpen: true })}><Icon emoji="🐞" /> Bildir <kbd>B</kbd></button>
        <button onClick={toggleSound}><Icon emoji={g.settings.master > 0 ? '🔊' : '🔇'} /> {g.settings.master > 0 ? 'Sesi kapat' : 'Sesi aç'}</button>
      </div>
      <div className="hud objrow">
        {!hideTasks && (
          <button className="objective" onClick={() => setGuideOpen(true)}>
            <Icon emoji="🎯" /> {guideTarget
              ? <>➡️ {guideTarget.title}: {guideTarget.text} · Rehberi aç</>
              : <>Sıradaki hedef: {objective} · Rehberi aç</>}
          </button>
        )}
        {!hideTasks && (() => {
          const nr = newRegion(g), nx = nextRegion(g);
          if (nr !== null) return <button className="chip ready region-chip" onClick={() => setUi({ panel: 'yonetim', tab: 'olta' })}>{REGIONS[nr].name} açıldı! {nr >= 3 ? 'Tekneyle aç denize' : 'İskelesine git'}</button>;
          if (nx === null) return null;
          return <button className="chip region-chip" onClick={() => setUi({ panel: 'yonetim', tab: 'olta' })}>Sıradaki bölge: {REGIONS[nx].name} · {regionReqs(g, nx).map((q) => `${q.label.startsWith('Olta') ? 'Olta' : q.label.startsWith('Tekne') ? 'Gövde' : 'Patron'} ${q.need > 1 ? `${q.cur}/${q.need}` : q.ok ? '✓' : '✗'}`).join(' · ')}</button>;
        })()}
        <button className="eye" onClick={toggleTasks} title={hideTasks ? 'Görev alanını göster (G)' : 'Görev alanını gizle (G)'} aria-label="Görev alanını aç/kapat">{hideTasks ? '👁' : '✕'}</button>
      </div>
      {g.npc.fisher.n > 0 && !ui.panel && <div className="hud flowhud"><FlowBar g={g} /></div>}
      {ui.emoteMenu && <EmoteWheel />}
      {ui.crate && <CrateOpening crate={ui.crate} />}
      {ui.feedbackOpen && <FeedbackModal onClose={() => setUi({ feedbackOpen: false })} />}
      {ui.stormWarn > 0 && <div className="stormwarn">{ui.storm ? '⛈️ Ambarındaki balıklar kaybolmadan iskeleye dön!' : '⛈️ Fırtına geliyor, iskeleye dön!'} <b>{ui.stormWarn}</b> sn</div>}
      {ui.mode === 'boat' && !ui.panel && (
        <div className="hud boathud">
          <span className="chip">{REGIONS[ui.region].name}{ui.storm && <> · <Icon emoji="⛈️" /> fırtına</>}</span>
          <span className="chip">Açık Deniz {BOAT.band4} m · Derin Çukur {BOAT.band5} m</span>
        </div>
      )}
      {ui.mode !== 'gather' && <div className="hud help">
        <kbd>WASD</kbd> {ui.mode === 'boat' ? 'tekne' : 'yürü'} · <kbd>Shift</kbd> koş · fare: bak{ui.locked ? ' (Esc: bırak)' : ' (tıkla ya da sürükle)'} · <kbd>E</kbd> / <kbd>F</kbd> etkileşim · <kbd>Tab</kbd> yönetim · <kbd>G</kbd> görevler · <kbd>B</kbd> bildir · <kbd>T</kbd> emote
      </div>}
      <div className="toasts">{ui.toasts.map((t) => <div key={t.id} className="toast">{t.text}</div>)}</div>
      {!ui.panel && (ui.prompt || ui.prompt2) && (
        <div className="prompts">
          {ui.prompt && <div className="prompt">{ui.prompt}</div>}
          {ui.prompt2 && <div className="prompt second">{ui.prompt2}</div>}
        </div>
      )}

      {ui.mode === 'cleaning' && (
        <aside className="side">
          <h2>Soyulacaklar</h2>
          {cleanList.length === 0 && <p className="muted">Çiğ balık yok. İskelede tut ya da kuyruğa balık gelmesini bekle.</p>}
          <ul className="list">
            {cleanList.map((x, i) => {
              const sel = ui.pick ? ui.pick.src === x.src && ui.pick.key === x.key : i === 0;
              return (
                <li key={x.src + x.key} className={sel ? 'sel' : ''} onClick={() => setUi({ pick: { src: x.src, key: x.key } })}>
                  <FishIcon level={x.level} z={x.z} w={44} />
                  <div>
                    <b>{sizeLabel(x.level, x.z)}</b> <small>×{x.n} · {x.src === 'kova' ? 'kovam' : 'kuyruk'}</small>
                    <small className="block">sv {x.level} · {clicksFor(x.level, x.z, g.knife.lvl)} tık</small>
                  </div>
                </li>
              );
            })}
          </ul>
        </aside>
      )}

      {ui.panel && (
        <div className="modal" onPointerDown={(e) => { if (e.target === e.currentTarget) setUi({ panel: null }); }}>
          <div className={'panel' + (ui.panel === 'yonetim' ? ' wide' : '')}>
            <button className="close" onClick={() => setUi({ panel: null })}>✕</button>
            {ui.panel === 'yonetim' && <Yonetim g={g} ui={ui} />}
            {ui.panel === 'pazar' && <Pazar g={g} />}
            {ui.panel === 'aktarim' && <Aktarim g={g} ui={ui} />}
          </div>
        </div>
      )}

      {ui.started && offlineReport && ( // yalnız dünya seçilip açılış kamerası inince (started)
        <div className="modal">
          <div className="panel small">
            <h2>Sen yokken · {(offlineReport.seconds / 3600).toFixed(1)} saat</h2>
            <p>Köylüler çalıştı: {fmt(offlineReport.caught)} balık tutuldu, {fmt(offlineReport.cleaned)} soyuldu, {fmt(offlineReport.sold)} satıldı.</p>
            <p className="bigcoin">+{fmt(offlineReport.coins)} <Icon emoji="🪙" /></p>
            <button className="btn" onClick={clearOffline}>Devam</button>
          </div>
        </div>
      )}

      {!ui.started && (
        <StartScreen onStart={startGame} />
      )}
      <NetOverlay />
      {ui.started && <Changelog />}

      {guideOpen && (
        <div className="modal">
          <div className="panel small guide">
            <h1>İlk oyun rehberi</h1>
            <p className="muted">Adım {Math.min(g.guideStep + 1, GUIDE_STEPS.length)} / {GUIDE_STEPS.length}</p>
            <h2>{GUIDE_STEPS[guideStep].title}</h2>
            <p>{GUIDE_STEPS[guideStep].text}</p>
            <div className="row end">
              <button className="btn" onClick={() => setGuideOpen(false)}>Devam et</button>
              <button className="btn ghost" onClick={() => dismissGuide(true)}>Rehberi atla</button>
            </div>
          </div>
        </div>
      )}
      {activeIntro && !guideOpen && (
        <div className="modal">
          <div className="panel small guide">
            <h1>{activeIntro.title}</h1>
            <p>{activeIntro.text}</p>
            <div className="row end">
              <button className="btn" onClick={continueIntro}>Devam et</button>
              <button className="btn ghost" onClick={() => dismissGuide(true)}>Rehberi atla</button>
            </div>
          </div>
        </div>
      )}

      {controlsOpen && (
        <div className="modal" onPointerDown={(e) => { if (e.target === e.currentTarget) setControlsOpen(false); }}>
          <div className="panel small">
            <button className="close" onClick={() => setControlsOpen(false)} aria-label="Kontrolleri kapat">✕</button>
            <h1>Kontroller</h1>
            <p><kbd>WASD</kbd> yürü / tekne kullan · <kbd>Shift</kbd> koş · fare ile bak</p>
            <p><kbd>E</kbd> etkileşim · <kbd>F</kbd> ikinci eylem · <kbd>Tab</kbd> yönetim paneli</p>
            <p><kbd>V</kbd> kamera değiştir · <kbd>G</kbd> görev alanını aç/kapat · <kbd>B</kbd> hata/öneri bildir · <kbd>T</kbd> emote (1–8) · tekerlek yakınlaş · <kbd>Esc</kbd> fare kilidini bırak</p>
            <p><kbd>Boşluk</kbd> / tıkla mini oyun · hamle oyununda <kbd>A</kbd>/<kbd>D</kbd> yön</p>
            <p>Toplama (ağaç/kaya): <kbd>E</kbd> ile gir, dört noktaya tıkla (<kbd>E</kbd>/<kbd>Esc</kbd>: çık)</p>
            <p>Telefonda yön çubuğuyla yürü, oyun alanını kaydırarak bak; Etkileş, F ve Tut / soy düğmelerini kullan.</p>
            <button className="btn" onClick={() => setControlsOpen(false)}>Kapat</button>
          </div>
        </div>
      )}

      <div className="fx-layer">
        {ui.fx.map((f) => {
          const count = f.tier === 'boss' ? 14 : f.tier === 'rare' ? 10 : 6;
          return (
            <div key={f.id} className={`fx-pop ${f.tier}`}>
              <div className="fx-num">{f.text}</div>
              {f.sub && <div className="fx-sub">{f.sub}</div>}
              {Array.from({ length: count }, (_, i) => {
                const a = (i / count) * Math.PI * 2;
                const r = f.tier === 'boss' ? 110 : f.tier === 'rare' ? 85 : 60;
                return <span key={i} className="fx-pt" style={{ '--tx': `${Math.cos(a) * r}px`, '--ty': `${Math.sin(a) * r - 20}px` } as CSSProperties} />;
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ErrorScreen({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    <main className="startup-error" role="alert">
      <section className="startup-error-panel">
        <h1>Balıkhane açılamadı</h1>
        <p>Oyun başlatılırken bir sorun oluştu. WebGL 2 desteğini ve tarayıcının donanım hızlandırma ayarını kontrol edin.</p>
        <h2>Hata ayrıntısı</h2>
        <pre>{message || 'Belirtilmemiş hata'}</pre>
      </section>
    </main>
  );
}
