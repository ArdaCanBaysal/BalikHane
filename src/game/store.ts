// Tarayıcı tarafı: kayıt/yükleme, React bağlantısı, çevrimdışı kazanç.
import { useSyncExternalStore } from 'react';
import { act, ensureContractOffers, hooks } from './actions';
import { advanceAway, type OfflineReport } from './away';
import { parseSave } from './parse';
import { freshGame, type Game } from './state';

export { parseSave };
export type { OfflineReport };

const KEY = 'balikhane-kayit-v2';
const OLD_KEY = 'balikhane-kayit-v1';

function backupUnreadableSave(raw: string): boolean {
  try {
    const base = `balikhane-kayit-yedek-${Date.now()}`;
    let key = base;
    let suffix = 1;
    while (localStorage.getItem(key) !== null) key = `${base}-${suffix++}`;
    localStorage.setItem(key, raw);
    return true;
  } catch {
    return false;
  }
}

let saveBlocked = false;
function load(): Game {
  try {
    for (const k of [KEY, OLD_KEY]) {
      const raw = localStorage.getItem(k);
      if (raw !== null) {
        const g = parseSave(raw);
        if (g) return g;
        if (!backupUnreadableSave(raw) && k === KEY) saveBlocked = true;
      }
    }
  } catch { /* depo yok */ }
  const g = freshGame();
  ensureContractOffers(g);
  return g;
}

let G: Game = load();
let rev = 0;
const subs = new Set<() => void>();
let dirty = false;

export const getG = () => G;
export function bump() { rev++; subs.forEach((s) => s()); dirty = true; }
export function useGame(): Game {
  useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => rev);
  return G;
}
export function save() {
  if (saveBlocked) return;
  G.seen = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(G)); dirty = false; } catch { /* yoksay */ }
}
hooks.changed = bump;
hooks.persist = save;

// ---------- çevrimdışı ----------
export function simulateAway(seconds: number, full = false): OfflineReport | null {
  const rep = advanceAway(G, seconds, full);
  if (rep) bump();
  return rep;
}
export let offlineReport: OfflineReport | null = simulateAway((Date.now() - G.seen) / 1000);
export const clearOffline = () => { offlineReport = null; bump(); };
export const setOffline = (r: OfflineReport | null) => { if (r) { offlineReport = r; bump(); } };

if (typeof window !== 'undefined') {
  window.setInterval(() => { if (dirty) save(); }, 15000);
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
}

// ---------- komutlar ----------
type Bound = { [K in keyof typeof act]: (typeof act)[K] extends (g: Game, ...a: infer P) => infer R ? (...a: P) => R : never };
/** Komut gözlemcileri (analitik kaydı). Komuttan önce/sonra sikke ve malzeme görür; hata oyunu etkilemez. */
export interface ActInfo { name: string; args: unknown[]; result: unknown; g: Game; before: { coins: number; mats: Game['mats'] } }
export const actListeners = new Set<(info: ActInfo) => void>();
export const A = new Proxy({}, {
  get: (_t, name: string) => (...args: unknown[]) => {
    const before = actListeners.size ? { coins: G.coins, mats: { ...G.mats } } : null;
    const result = (act as unknown as Record<string, (...a: unknown[]) => unknown>)[name](G, ...args);
    if (before) for (const l of actListeners) { try { l({ name, args, result, g: G, before }); } catch { /* analitik hatası oyunu etkilemez */ } }
    return result;
  },
}) as Bound;

export function doMigrate() {
  const ng = act.migrate(G);
  if (ng) { G = ng; save(); bump(); }
  return !!ng;
}
export function resetAll() { G = freshGame(); ensureContractOffers(G); save(); bump(); }
export function exportSave(): string {
  save();
  return btoa(unescape(encodeURIComponent(JSON.stringify(G))));
}
export function importSave(text: string): boolean {
  try {
    const g = parseSave(decodeURIComponent(escape(atob(text.trim()))));
    if (!g) return false;
    G = g; save(); bump();
    return true;
  } catch { return false; }
}
