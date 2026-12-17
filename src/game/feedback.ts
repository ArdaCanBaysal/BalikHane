// "Bildir" penceresinin teknik bilgisi ve gönderimi. Tam kayıt kodu ASLA eklenmez.
import { getG } from './store';
import { getUi, toastLog } from './ui';

/** World her karede günceller (konum ve aşama). */
export const feedbackCtx = { x: 0, z: 0, phase: 'idle' };
export const FEEDBACK_MAX = 1000;
const PENDING_KEY = 'balikhane-geribildirim-bekleyen';
declare const __COMMIT__: string;

export type FeedbackKind = 'hata' | 'oneri';
export interface FeedbackInfo { [k: string]: unknown }

export function collectInfo(): FeedbackInfo {
  const g = getG(), ui = getUi();
  return {
    surum: typeof __COMMIT__ === 'string' ? __COMMIT__ : 'bilinmiyor',
    stats: g.stats,
    olta: { sv: g.rod.lvl, makara: g.rod.reel, misina: g.rod.line, sans: g.rod.luck, model: g.rod.selected },
    bicak: { sv: g.knife.lvl, kritik: g.knife.crit, oto: g.knife.auto, alet: g.knife.tool },
    sikke: Math.floor(g.coins),
    konum: { x: Math.round(feedbackCtx.x * 10) / 10, z: Math.round(feedbackCtx.z * 10) / 10 },
    asama: feedbackCtx.phase,
    mod: ui.mode,
    sonToastlar: toastLog.slice(-10),
    tarayici: typeof navigator === 'undefined' ? '' : navigator.userAgent,
    ekran: typeof window === 'undefined' ? '' : `${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio}`,
    gfx: g.settings.gfx,
  };
}

export const formatReport = (kind: FeedbackKind, text: string, info: FeedbackInfo) =>
  `[${kind === 'hata' ? 'HATA' : 'ÖNERİ'}] ${new Date().toLocaleString('tr-TR')}\n${text}\n\n${JSON.stringify(info, null, 1)}`;

export interface Pending { kind: FeedbackKind; text: string; info: FeedbackInfo; t: number }
export function pendingReports(): Pending[] {
  try { const v = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
function savePending(p: Pending) {
  try { localStorage.setItem(PENDING_KEY, JSON.stringify([...pendingReports(), p].slice(-10))); } catch { /* depo yok */ }
}
export const clearPending = () => { try { localStorage.removeItem(PENDING_KEY); } catch { /* depo yok */ } };

/** true: sunucuya iletildi. false: ulaşılamadı, yerel depoya konuldu (kopyala ile Arda'ya yollanabilir). */
export async function sendFeedback(kind: FeedbackKind, text: string): Promise<boolean> {
  const info = collectInfo();
  const body = { kind, text: text.slice(0, FEEDBACK_MAX), info };
  try {
    const base = ((import.meta.env.VITE_SERVER_URL as string | undefined) ?? '').replace(/\/+$/, '');
    const r = await fetch(`${base}/api/feedback`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
    if (r.ok) return true;
    if (r.status === 429) throw new Error('Çok sık gönderdin, bir dakika sonra tekrar dene');
  } catch (e) { if (e instanceof Error && e.message.startsWith('Çok sık')) throw e; }
  savePending({ kind, text: body.text, info, t: Date.now() });
  return false;
}
