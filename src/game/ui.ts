// 3D dünya ile React arayüzü arasındaki küçük köprü (kaydedilmez).
import { useSyncExternalStore } from 'react';
import type { StockName } from './actions';

export type Tab = 'olta' | 'bicak' | 'koy' | 'koyluler' | 'hat' | 'tekne' | 'gardirop' | 'agac' | 'pano' | 'defter' | 'goc' | 'ayarlar';
export type Panel = null | 'yonetim' | 'pazar' | 'aktarim';
export type Weather = 'clear' | 'fog' | 'rain' | 'storm';
export interface FxBurst { id: number; text: string; sub?: string; tier: 'normal' | 'rare' | 'boss' }

export interface UiState {
  mode: 'walk' | 'fishing' | 'cleaning' | 'gather' | 'boat';
  prompt: string;
  /** ikinci satır: F tuşu ipucu */
  prompt2: string;
  panel: Panel;
  pauseOverlay: boolean;
  tab: Tab;
  /** aktarım panelinde karşı taraf */
  xfer: StockName | null;
  view: 'tp' | 'fp';
  toasts: { id: number; text: string }[];
  fx: FxBurst[];
  /** tezgâhta seçili balık */
  pick: { src: 'kova' | 'queue'; key: string } | null;
  locked: boolean;
  region: number;
  combo: number;
  storm: boolean;
  weather: Weather;
  /** fırtına başlamadan kalan saniye (0 = uyarı yok) */
  stormWarn: number;
  /** açık kasa animasyonu: sonuç animasyondan önce belirlenir */
  feedbackOpen: boolean;
  /** emote menüsü açık mı ve oynayan emote (yerel; çok oyunculu için bu alan yayınlanabilir) */
  emoteMenu: boolean; emote: string | null;
  crate: { source: string; seed: number; id: string; dupe: boolean; coins: number } | null;
  started: boolean;
}

let ui: UiState = { mode: 'walk', prompt: '', prompt2: '', panel: null, pauseOverlay: true, tab: 'olta', xfer: null, view: 'fp', toasts: [], fx: [], pick: null, locked: false, region: 0, combo: 0, storm: false, weather: 'clear', stormWarn: 0, feedbackOpen: false, emoteMenu: false, emote: null, crate: null, started: false };
const subs = new Set<() => void>();
const upgradeSubs = new Set<() => void>();
let toastId = 1;
let fxId = 1;

export const getUi = () => ui;
export const isPaused = () => ui.panel !== null || ui.pauseOverlay;
export function setUi(patch: Partial<UiState>) {
  let changed = false;
  for (const k in patch) if ((patch as Record<string, unknown>)[k] !== (ui as unknown as Record<string, unknown>)[k]) changed = true;
  if (!changed) return;
  ui = { ...ui, ...patch };
  subs.forEach((s) => s());
}
/** World kendini buraya bağlar: arayüz emote'u buradan oynatır. */
export const emoteHook: { play: (id: string) => void } = { play: () => {} };
export const guideHook: { show: () => void } = { show: () => {} };

/** Son bildirimler (Bildir penceresi teknik bilgisi için) */
export const toastLog: string[] = [];
export function toast(text: string) {
  toastLog.push(text); if (toastLog.length > 30) toastLog.shift();
  const id = toastId++;
  setUi({ toasts: [...ui.toasts.slice(-3), { id, text }] });
  setTimeout(() => setUi({ toasts: ui.toasts.filter((t) => t.id !== id) }), 4200);
}
export function pushFx(text: string, tier: FxBurst['tier'] = 'normal', sub?: string) {
  const id = fxId++;
  setUi({ fx: [...ui.fx.slice(-4), { id, text, sub, tier }] });
  setTimeout(() => setUi({ fx: ui.fx.filter((f) => f.id !== id) }), tier === 'boss' ? 1900 : 1400);
}
export function onUpgradeFeedback(callback: () => void) {
  upgradeSubs.add(callback);
  return () => upgradeSubs.delete(callback);
}
export function emitUpgradeFeedback() {
  upgradeSubs.forEach((callback) => callback());
}
export const useUi = () => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, getUi);
