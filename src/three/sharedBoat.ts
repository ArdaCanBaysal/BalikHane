import type { BoatSnapshot } from '../../server/boat';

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

export class SharedBoatMotion {
  private initialized = false;
  private x = 0;
  private z = 0;
  private yaw = 0;
  private speed = 0;
  private steerAt = -Infinity;

  update(
    boat: BoatSnapshot,
    dt: number,
    now: number,
    maxSpeed: number,
    isCaptain: boolean,
    input: { x: number; y: number },
    sendSteer: (x: number, z: number) => void,
  ): SharedBoatPose {
    if (!this.initialized) {
      this.x = boat.position.x;
      this.z = boat.position.z;
      this.initialized = true;
    }

    if (isCaptain) {
      this.speed += (input.y * maxSpeed - this.speed) * (1 - Math.exp(-0.9 * dt));
      this.yaw -= input.x * dt * 0.9 * clamp(Math.abs(this.speed) / 3, 0.25, 1);
      const steering = input.x !== 0 || input.y !== 0 || Math.abs(this.speed) > 0.15;
      if (steering && now - this.steerAt >= 120) {
        const step = Math.min(0.12, Math.max(0, (now - this.steerAt) / 1000));
        sendSteer(this.x + Math.sin(this.yaw) * this.speed * step, this.z + Math.cos(this.yaw) * this.speed * step);
        this.steerAt = now;
      } else if (!steering && boat.moving && now - this.steerAt >= 120) {
        sendSteer(boat.position.x, boat.position.z);
        this.steerAt = now;
      }
    } else {
      const dx = boat.position.x - this.x, dz = boat.position.z - this.z;
      if (boat.moving && Math.hypot(dx, dz) > 0.015) this.yaw = Math.atan2(dx, dz);
      this.speed += ((boat.moving ? Math.min(6, Math.hypot(dx, dz) * 10) : 0) - this.speed) * (1 - Math.exp(-8 * dt));
    }

    const dx = boat.position.x - this.x, dz = boat.position.z - this.z;
    if (Math.hypot(dx, dz) > 15) {
      this.x = boat.position.x;
      this.z = boat.position.z;
    } else {
      const blend = 1 - Math.exp(-12 * dt);
      this.x += dx * blend;
      this.z += dz * blend;
      if (!isCaptain && Math.hypot(dx, dz) > 0.015) {
        const targetYaw = Math.atan2(dx, dz);
        this.yaw += Math.atan2(Math.sin(targetYaw - this.yaw), Math.cos(targetYaw - this.yaw)) * blend;
      }
    }
    return { x: this.x, z: this.z, yaw: this.yaw, speed: this.speed };
  }
}

/** Yolcunun güvertedeki yeri: oturma düzeni, modelin ayakta durulan noktasının (boatStand) çevresine kurulur. */
export function deckSeat(stand: readonly [number, number, number], passengers: readonly number[], userId: number, hull: number): BoatSeat | null {
  const seat = passengerSeat(passengers, userId, hull);
  // kamaralı teknelerde (3+) arka sıra kamaranın önünde kalsın diye ayakta durma noktasına, ön sıra pruvaya doğru
  return seat && { x: stand[0] + seat.x, y: stand[1], z: stand[2] + (hull < 3 ? seat.z : seat.z > 0 ? 0.65 : 0) };
}
