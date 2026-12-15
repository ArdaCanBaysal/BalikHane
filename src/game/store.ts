// Tarayıcı tarafı: kayıt/yükleme, React bağlantısı, çevrimdışı kazanç.
import { useSyncExternalStore } from 'react';
import { act, hooks } from './actions';
import { offlineEff, offlineLimit } from './logic';
import { freshGame, freshMeta, mk, type Game } from './state';
import { emptyReport, tick, type TickReport } from './tick';

const KEY = 'balikhane-kayit-v2';
const OLD_KEY = 'balikhane-kayit-v1';

function fill<T>(base: T, saved: unknown): T {
  if (saved === null || typeof saved !== 'object' || Array.isArray(base) || typeof base !== 'object' || base === null) return (saved === undefined ? base : (saved as T));
  const out = { ...(base as object) } as Record<string, unknown>;
  for (const k of Object.keys(saved as object)) {
    const b = (base as Record<string, unknown>)[k], s = (saved as Record<string, unknown>)[k];
    out[k] = b !== undefined && typeof b === 'object' && b !== null && !Array.isArray(b) ? fill(b, s) : s;
  }
  return out as T;
}

function migrateV1(s: { coins?: number; rod?: number; knife?: number; basket?: number; inventory?: Record<string, number>; log?: Record<string, Record<string, number>> }): Game {
  const g = freshGame();
  const sizes = ['normal', 'iri', 'dev', 'altin'];
  g.coins = s.coins ?? 0;
  g.rod.lvl = Math.min(10, s.rod ?? 1); g.knife.lvl = Math.min(10, s.knife ?? 1); g.bucket = Math.min(30, s.basket ?? 0);
  for (const [k, n] of Object.entries(s.inventory ?? {})) {
    const [l, size, c] = k.split('|');
    g.kova[mk(Math.min(10, +l), Math.max(0, sizes.indexOf(size)), c === 's' ? 's' : 'r')] = n;
  }
  for (const [l, row] of Object.entries(s.log ?? {})) if (+l <= 10) g.meta.log[+l] = sizes.map((z) => row[z] ?? 0);
  return g;
}

export function parseSave(raw: string): Game | null {
  try {
    const s = JSON.parse(raw);
    if (s && s.v === 2) return fill(freshGame(fill(freshMeta(), s.meta)), s);
    if (s && s.version === 1) return migrateV1(s);
  } catch { /* bozuk kayıt */ }
  return null;
}

function load(): Game {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY);
    if (raw) { const g = parseSave(raw); if (g) return g; }
  } catch { /* depo yok */ }
  return freshGame();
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
  G.seen = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(G)); dirty = false; } catch { /* yoksay */ }
}
hooks.changed = bump;

// ---------- çevrimdışı ----------
export interface OfflineReport extends TickReport { seconds: number }
export function simulateAway(seconds: number): OfflineReport | null {
  if (seconds < 60) return null;
  const used = Math.min(seconds, offlineLimit(G)) * offlineEff(G);
  const rep = emptyReport();
  const step = used > 3600 ? 4 : 2;
  for (let t = 0; t < used; t += step) tick(G, step, rep);
  G.seen = Date.now();
  bump();
  return rep.caught + rep.sold + rep.cleaned > 0 ? { ...rep, seconds: Math.min(seconds, offlineLimit(G)) } : null;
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
export const A = new Proxy({}, {
  get: (_t, name: string) => (...args: unknown[]) => (act as unknown as Record<string, (...a: unknown[]) => unknown>)[name](G, ...args),
}) as Bound;

export function doMigrate() {
  const ng = act.migrate(G);
  if (ng) { G = ng; save(); bump(); }
  return !!ng;
}
export function resetAll() { G = freshGame(); save(); bump(); }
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
