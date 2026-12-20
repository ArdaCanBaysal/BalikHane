// Diğer oyuncuların konumu: session.ts doldurur ve gönderimi bağlar, peers3d.ts okur ve çizer.
// DOM'a ve three'ye bağımlı değildir.
import type { PeerPos } from './client';
import type { BoatSnapshot } from '../../server/boat';

type Pose = PeerPos['p'];

/** Gönderim aralığı (~8 Hz) ve hareketsizken tekrar gönderme aralığı (yeniden bağlanma için). */
const SEND_MS = 120, IDLE_MS = 2000;

let peers: readonly PeerPos[] = [];
let boat: BoatSnapshot | null = null;
let sender: ((p: Pose) => boolean) | null = null;
let sentAt = -Infinity;
let sent: Pose | null = null;

export const getPeers = () => peers;
export const getPeer = (id: number) => peers.find((p) => p.id === id);
export function setPeers(list: readonly PeerPos[]) { peers = list; }
export const getSharedBoat = () => boat;
export function setSharedBoat(snapshot: BoatSnapshot | null) { boat = snapshot; }
export function connectPresence(send: ((p: Pose) => boolean) | null) {
  sender = send;
  peers = [];
  boat = null;
  sent = null;
  sentAt = -Infinity;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Her karede çağrılabilir; hızı kendisi sınırlar. */
export function reportPose(now: number, x: number, y: number, z: number, yaw: number) {
  if (!sender || now - sentAt < SEND_MS) return;
  const p: Pose = [r2(x), r2(y), r2(z), r2(Math.atan2(Math.sin(yaw), Math.cos(yaw)))];
  if (sent && now - sentAt < IDLE_MS && p.every((v, i) => v === sent![i])) return;
  if (!sender(p)) return;
  sent = p;
  sentAt = now;
}

export interface Smooth { x: number; y: number; z: number; yaw: number }

/** s'yi hedefe kare hızından bağımsız yumuşatarak yaklaştırır; çok uzaksa ışınlar. Alınan yatay yolu döndürür. */
export function smoothToward(s: Smooth, p: Pose, dt: number): number {
  const dx = p[0] - s.x, dz = p[2] - s.z;
  if (Math.hypot(dx, dz) > 15) { s.x = p[0]; s.y = p[1]; s.z = p[2]; s.yaw = p[3]; return 0; }
  const k = 1 - Math.exp(-10 * dt);
  s.x += dx * k;
  s.y += (p[1] - s.y) * k;
  s.z += dz * k;
  s.yaw += Math.atan2(Math.sin(p[3] - s.yaw), Math.cos(p[3] - s.yaw)) * k;
  return Math.hypot(dx, dz) * k;
}
