// Tarayıcı tarafı oturum: NetClient'i oyunun store'una bağlar.
import { useSyncExternalStore } from 'react';
import { enterRemote, getG, setRemoteGame, bump } from '../game/store';
import type { Game } from '../game/state';
import { toast } from '../game/ui';
import { api, ApiError, getSession, wsUrl, type WorldInfo } from './api';
import { NetClient, type NetStatus, type Player } from './client';
import { connectPresence, setPeers, setSharedBoat } from './presence';
import { applySnap, makeRemote } from './remote';

interface SessionState { status: NetStatus | 'idle'; reason: string; players: Player[]; members: Player[]; world: WorldInfo | null }
let state: SessionState = { status: 'idle', reason: '', players: [], members: [], world: null };
const subs = new Set<() => void>();
function set(patch: Partial<SessionState>) {
  state = { ...state, ...patch };
  subs.forEach((s) => s());
}
const subscribe = (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; };
export const useNetState = () => useSyncExternalStore(subscribe, () => state);
export const useNetBlocked = () => useSyncExternalStore(subscribe, () => state.status !== 'idle' && state.status !== 'online');
export const isNetOnline = () => state.status === 'online';

// Ses/grafik ayarı ve öğretici durumu cihaza aittir; yerel kayda dokunmadan ayrı anahtarda tutulur.
const DEVICE_KEY = 'balikhane-net-cihaz';
function persistDevice(g: Game) {
  try { localStorage.setItem(DEVICE_KEY, JSON.stringify({ settings: g.settings, tutorialSeen: g.tutorialSeen, guideStep: g.guideStep, guideSeen: g.guideSeen, guideBase: g.guideBase })); } catch { /* yoksay */ }
}
function deviceBase(): Game {
  const local = getG();
  let settings = { ...local.settings }, tutorialSeen = local.tutorialSeen, guideStep = local.guideStep, guideSeen = local.guideSeen, guideBase = local.guideBase;
  try {
    const d = JSON.parse(localStorage.getItem(DEVICE_KEY) ?? 'null') as Partial<Game> | null;
    if (d?.settings) settings = { ...settings, ...d.settings };
    if (typeof d?.tutorialSeen === 'boolean') tutorialSeen = d.tutorialSeen;
    if (typeof d?.guideStep === 'number') guideStep = d.guideStep;
    if (Array.isArray(d?.guideSeen)) guideSeen = d.guideSeen.filter((id): id is string => typeof id === 'string');
    if (d?.guideBase && typeof d.guideBase === 'object') guideBase = { ...guideBase, ...d.guideBase };
  } catch { /* bozuk kayıt */ }
  return { ...local, settings, tutorialSeen, guideStep, guideSeen, guideBase };
}

const REJECTS: Record<string, string> = {
  'uygulanamadi': 'Reddedildi: bakiye yetmedi ya da başka bir oyuncu önce davrandı.',
  'yalniz-sahip': 'Reddedildi: bunu yalnızca dünya sahibi yapabilir.',
  'yetki': 'Reddedildi: bu dünyada yetkin yok.',
};
const BOAT_REJECTS: Record<string, string> = {
  'dolu': 'Gemi dolu.',
  'iskele-degil': 'Gemiye yalnızca iskelede binebilir, yalnızca iskelede inebilirsin.',
  'kaptan-degil': 'Gemiyi yalnızca kaptan sürebilir.',
  'hareket-ediyor': 'İskeleye yanaşmadan inemezsin.',
  'gemide-degil': 'Önce gemiye binmelisin.',
};

let client: NetClient | null = null;

/** Dünyaya bağlanır. İlk tam görüntü gelince oyun çevrimiçi moda geçer ve söz çözülür. */
export function enterWorld(world: WorldInfo): Promise<void> {
  client?.stop();
  return new Promise<void>((ok, fail) => {
    let entered = false;
    const c: NetClient = new NetClient({
      url: () => wsUrl(world.id),
      onPos: setPeers,
      onSnap(shared, personal, players, members, reset, boat) {
        set({ players, members, world });
        if (entered && boat) setSharedBoat(boat);
        if (!entered) {
          if (!personal) return;
          entered = true;
          clearTimeout(timer);
          connectPresence((p) => c.sendPos(p));
          if (boat) setSharedBoat(boat);
          const base = deviceBase();
          // Yeni nesne: World bunu görünce sahneyi sıfırlar; yerel G'ye dokunulmaz.
          const g = { ...applySnap({ ...base }, shared, personal) };
          enterRemote(makeRemote((name, args) => c.send(name, args), persistDevice), g);
          ok();
          return;
        }
        const before = getG(), next = applySnap(before, shared, personal, reset);
        if (next !== before) setRemoteGame(next); else bump();
      },
      onBoat: setSharedBoat,
      onReject(name, reason) {
        toast(name === 'boat' ? BOAT_REJECTS[reason] ?? 'Gemi işlemi reddedildi.' : REJECTS[reason] ?? 'Reddedildi: sunucu komutu kabul etmedi.');
        // Bu nedenlerde sunucu düzeltici görüntü yollamaz; tahmini atmak için tam görüntü iste.
        if (name !== 'boat' && reason !== 'uygulanamadi') c.resync();
      },
      onStatus(status, reason) {
        if (status !== 'online') setPeers([]);
        if (entered) set({ status, reason });
        else if (status === 'offline' && reason.startsWith('Dünya dolu')) {
          clearTimeout(timer);
          c.stop();
          client = null;
          fail(new Error(reason));
        }
      },
      async fatalCheck() {
        if (!getSession()) return 'Oturum bulunamadı, tekrar giriş yap.';
        try {
          return (await api.worlds()).some((w) => w.id === world.id) ? null : 'Bu dünya artık listende yok.';
        } catch (e) {
          return e instanceof ApiError && e.status === 401 ? 'Oturumun sona erdi, tekrar giriş yap.' : null;
        }
      },
    });
    const timer = setTimeout(() => {
      if (entered) return;
      c.stop();
      client = null;
      fail(new Error(world.owner || world.sahipYokkenGirilebilir ? 'Dünyaya bağlanılamadı.' : 'Dünyaya bağlanılamadı. Bu dünya yalnızca sahibi içerideyken açık.'));
    }, 8000);
    client = c;
    c.start();
  });
}

/** Dünyadan çıkış: sayfa yenilenir, böylece yerel oyun kendi kaydından temiz yüklenir. */
export function exitWorld() {
  setSharedBoat(null);
  client?.stop();
  window.location.reload();
}

export function sendBoatAction(action: string, coords?: { x: number; z: number }) {
  return client?.sendBoat(action, coords) ?? false;
}
