import type { BoatSnapshot } from '../../server/boat';
import { tekneAdim } from './tekneFizik';

export interface SharedBoatPose { x: number; z: number; yaw: number; speed: number }
export interface BoatSeat { x: number; y: number; z: number }

const CAPACITY = [0, 2, 3, 4, 6];
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const seatLayoutCache = new Map<number, readonly BoatSeat[]>();

function seatsForHull(hull: number): readonly BoatSeat[] {
  const cached = seatLayoutCache.get(hull);
  if (cached) return cached;
  const count = CAPACITY[hull] ?? 2;
  const side = Math.min(0.48, 0.15 + hull * 0.08);
  const fore = Math.min(0.72, 0.28 + hull * 0.1);
  const seats: readonly BoatSeat[] = count === 2
    ? [{ x: 0, y: 0.12, z: 0.28 }, { x: 0, y: 0.12, z: -0.3 }]
    : count === 3
      ? [{ x: 0, y: 0.12, z: fore }, { x: -side, y: 0.12, z: -fore / 2 }, { x: side, y: 0.12, z: -fore / 2 }]
      : count === 4
        ? [{ x: -side, y: 0.12, z: fore }, { x: side, y: 0.12, z: fore }, { x: -side, y: 0.12, z: -fore }, { x: side, y: 0.12, z: -fore }]
        : [-side, 0, side].flatMap((x) => [
          { x, y: 0.12, z: fore },
          { x, y: 0.12, z: -fore },
        ]);
  seatLayoutCache.set(hull, seats);
  return seats;
}

export function passengerSeat(passengers: readonly number[], userId: number, hull: number): BoatSeat | null {
  const index = passengers.indexOf(userId);
  if (index < 0) return null;
  const seats = seatsForHull(hull);
  return seats[index] ?? seats[0];
}

/** Ortak teknenin çizilen hareketi. Kaptan tekneyi kendi ekranında kesintisiz sürer (çarpışma dahil) ve konumu sunucuya bildirir; ötekiler gelen
 *  konumlar arasında son hızla ilerletilmiş hedefi izler. Böylece 120 ms'lik ağ adımları harekette görünmez. */
export class SharedBoatMotion {
  private initialized = false;
  private p = { x: 0, z: 0, yaw: 0, speed: 0 };
  private steerAt = -Infinity;
  private lastX = 0; private lastZ = 0; private lastAt = 0; private vx = 0; private vz = 0;

  update(
    boat: BoatSnapshot,
    dt: number,
    now: number,
    maxSpeed: number,
    isCaptain: boolean,
    input: { x: number; y: number },
    sendSteer: (x: number, z: number) => void,
    ortam: { hull: number; dockYaw?: number; kapali?: (x: number, z: number) => boolean } = { hull: 1 },
  ): SharedBoatPose {
    const p = this.p, bp = boat.position;
    if (!this.initialized) {
      p.x = this.lastX = bp.x; p.z = this.lastZ = bp.z; this.lastAt = now;
      if (ortam.dockYaw !== undefined) p.yaw = ortam.dockYaw;
      this.initialized = true;
    }
    if (bp.x !== this.lastX || bp.z !== this.lastZ) {
      const s = (now - this.lastAt) / 1000;
      if (s < 1 && s > 0.02) { this.vx = (bp.x - this.lastX) / s; this.vz = (bp.z - this.lastZ) / s; } else this.vx = this.vz = 0;
      this.lastX = bp.x; this.lastZ = bp.z; this.lastAt = now;
    }

    if (isCaptain) {
      p.speed += (input.y * maxSpeed - p.speed) * (1 - Math.exp(-0.9 * dt));
      tekneAdim(p, -input.x * dt * 0.9 * clamp(Math.abs(p.speed) / 3, 0.25, 1), dt, ortam.hull, ortam.kapali);
      const steering = input.y !== 0 || Math.abs(p.speed) > 0.15, gap = Math.hypot(bp.x - p.x, bp.z - p.z);
      if (gap > 15) { p.x = bp.x; p.z = bp.z; p.speed = 0; } // sunucu konumu kabul etmedi (bağlantı koptu, uyku)
      if (now - this.steerAt >= 120 && (steering || boat.moving || gap > 0.1)) { // dururken son konum bir kez daha gider: sunucu "durdu" sayar
        const k = Math.min(1, (maxSpeed * 0.3 + 0.6) / Math.max(gap, 1e-6)); // geride kalan sunucuya izinli adımla yaklaş
        sendSteer(gap > maxSpeed * 0.3 + 0.6 ? bp.x + (p.x - bp.x) * k : p.x, gap > maxSpeed * 0.3 + 0.6 ? bp.z + (p.z - bp.z) * k : p.z);
        this.steerAt = now;
      }
    } else {
      const t = boat.moving ? Math.min(0.3, (now - this.lastAt) / 1000) : 0, tx = bp.x + this.vx * t, tz = bp.z + this.vz * t, dx = tx - p.x, dz = tz - p.z, gap = Math.hypot(dx, dz);
      if (gap > 15) { p.x = bp.x; p.z = bp.z; } else { const b = 1 - Math.exp(-7 * dt); p.x += dx * b; p.z += dz * b; }
      const v = boat.moving ? Math.hypot(this.vx, this.vz) : 0;
      const hedef = boat.docked && !boat.moving && ortam.dockYaw !== undefined ? ortam.dockYaw : v > 0.4 ? Math.atan2(this.vx, this.vz) : p.yaw;
      p.yaw += Math.atan2(Math.sin(hedef - p.yaw), Math.cos(hedef - p.yaw)) * (1 - Math.exp(-5 * dt));
      p.speed += (Math.min(maxSpeed, v) - p.speed) * (1 - Math.exp(-8 * dt));
    }
    return { x: p.x, z: p.z, yaw: p.yaw, speed: p.speed };
  }
}

/** Yolcunun güvertedeki yeri: oturma düzeni, modelin ayakta durulan noktasının (boatStand) çevresine kurulur. */
export function deckSeat(stand: readonly [number, number, number], passengers: readonly number[], userId: number, hull: number): BoatSeat | null {
  const seat = passengerSeat(passengers, userId, hull);
  // kamaralı teknelerde (3+) arka sıra kamaranın önünde kalsın diye ayakta durma noktasına, ön sıra pruvaya doğru
  return seat && { x: stand[0] + seat.x, y: stand[1], z: stand[2] + (hull < 3 ? seat.z : seat.z > 0 ? 0.65 : 0) };
}
