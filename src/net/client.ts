// Dünya WebSocket bağlantısı: otomatik yeniden bağlanma, komut gönderme, anlık görüntü alma.
// DOM'a ve depoya bağımlı değildir (Node testinde de çalışır). Komutlar ASLA kuyruğa alınmaz.
import type { Outfit, WardrobeCategory } from '../data/cosmetics';
import type { Personal, Shared } from '../../server/split';
import type { BoatSnapshot } from '../../server/boat';

export interface Player { id: number; name: string }
/** Başka bir oyuncunun son bildirilen duruşu: [x, y, z, yön]. */
export interface PeerPos extends Player { hat: string; outfit?: Outfit; rodSkin?: string; wardrobe?: Partial<Record<WardrobeCategory, string>>; p: [number, number, number, number] }
export type ServerMsg =
  | { t: 'snap'; shared: Shared; personal?: Personal; players: Player[]; members: Player[]; boat: BoatSnapshot; seq: number; reset?: boolean }
  | { t: 'boat'; boat: BoatSnapshot; event?: { type: string; userId: number } }
  | { t: 'pos'; players: PeerPos[] }
  | { t: 'reject'; name: string | null; reason: string };

export type NetStatus = 'connecting' | 'online' | 'offline' | 'closed';

interface Socket {
  readyState: number;
  send(data: string): void;
  close(code?: number): void;
  onmessage: ((e: { data: unknown }) => void) | null;
  onclose: ((e: { code: number }) => void) | null;
  onerror: ((e: unknown) => void) | null;
}

export interface ClientOptions {
  url: () => string;
  onSnap: (shared: Shared, personal: Personal | undefined, players: Player[], members: Player[], reset?: boolean, boat?: BoatSnapshot) => void;
  onBoat?: (boat: BoatSnapshot) => void;
  onPos?: (players: PeerPos[]) => void;
  onReject?: (name: string | null, reason: string) => void;
  onStatus?: (status: NetStatus, reason: string) => void;
  /** Bağlantı koptuğunda sorulur: yeniden denemek anlamsızsa gösterilecek nedeni döndürür. */
  fatalCheck?: () => Promise<string | null>;
  socket?: (url: string) => Socket;
  /** Bu kadar süre mesaj gelmezse bağlantı ölü sayılır (sunucu saniyede bir yayın yapar). */
  staleMs?: number;
}

const FATAL_CODES: Record<number, string> = { 4001: 'Bu dünyadan ayrıldın ya da dünya silindi.' };
const RETRY_REASONS: Record<number, string> = {
  4003: 'Dünya sahibi çevrimdışı; bu dünya sahibi yokken kapalı.',
  4004: 'Dünya dolu (en fazla 8 oyuncu).',
};

export class NetClient {
  status: NetStatus = 'connecting';
  reason = '';
  private ws: Socket | null = null;
  private attempt = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private staleTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private o: ClientOptions) {}

  start() { this.open(); }

  /** Yalnızca bağlantı kurulmuş ve ilk tam görüntü alınmışken gönderir. */
  send(name: string, args: unknown[]): boolean {
    if (this.status !== 'online' || !this.ws || this.ws.readyState !== 1) return false;
    this.ws.send(JSON.stringify({ t: 'cmd', name, args }));
    return true;
  }

  /** Konum/yön bildirimi; komut değildir, bağlantı yoksa düşer. */
  sendPos(p: PeerPos['p']): boolean {
    if (this.status !== 'online' || !this.ws || this.ws.readyState !== 1) return false;
    this.ws.send(JSON.stringify({ t: 'pos', p }));
    return true;
  }

  sendBoat(action: string, coords?: { x: number; z: number }): boolean {
    if (this.status !== 'online' || !this.ws || this.ws.readyState !== 1) return false;
    this.ws.send(JSON.stringify({ t: 'boat', action, ...coords }));
    return true;
  }

  /** Bağlantıyı bırakıp baştan kurar; yeni bağlantı tam görüntüyle başlar. */
  resync() { if (this.ws) this.lost(this.ws, 0); }

  stop() {
    clearTimeout(this.retryTimer);
    clearTimeout(this.staleTimer);
    const ws = this.ws;
    this.ws = null;
    this.set('closed', '');
    ws?.close();
  }

  private set(status: NetStatus, reason: string) {
    this.status = status;
    this.reason = reason;
    this.o.onStatus?.(status, reason);
  }

  private open() {
    const make = this.o.socket ?? ((url: string) => new WebSocket(url) as unknown as Socket);
    const ws = make(this.o.url());
    this.ws = ws;
    this.watch(ws);
    ws.onerror = () => { /* ardından close gelir */ };
    ws.onclose = (e) => this.lost(ws, e.code);
    ws.onmessage = (e) => {
      if (this.ws !== ws) return;
      this.watch(ws);
      let msg: ServerMsg;
      try { msg = JSON.parse(String(e.data)) as ServerMsg; } catch { return; }
      if (msg.t === 'snap') {
        // İlk tam görüntü gelmeden çevrimiçi sayılmaz.
        if (this.status !== 'online' && !msg.personal) return;
        this.o.onSnap(msg.shared, msg.personal, msg.players, msg.members, msg.reset, msg.boat);
        if (this.status !== 'online') { this.attempt = 0; this.set('online', ''); }
      } else if (msg.t === 'boat') this.o.onBoat?.(msg.boat);
      else if (msg.t === 'pos') this.o.onPos?.(msg.players);
      else if (msg.t === 'reject') this.o.onReject?.(msg.name, msg.reason);
    };
  }

  private watch(ws: Socket) {
    clearTimeout(this.staleTimer);
    this.staleTimer = setTimeout(() => this.lost(ws, 0), this.o.staleMs ?? 6000);
  }

  private lost(ws: Socket, code: number) {
    if (this.ws !== ws) return;
    this.ws = null;
    clearTimeout(this.staleTimer);
    ws.close();
    if (FATAL_CODES[code]) return this.set('closed', FATAL_CODES[code]);
    this.set('offline', RETRY_REASONS[code] ?? 'Sunucuyla bağlantı koptu.');
    const delay = Math.min(5000, 500 * 2 ** this.attempt++);
    this.retryTimer = setTimeout(() => this.open(), delay);
    void this.o.fatalCheck?.().then((why) => {
      if (!why || this.status !== 'offline') return;
      clearTimeout(this.retryTimer);
      this.set('closed', why);
    }, () => {});
  }
}
