import { DOCKS, SPOT, YANASMA_R, dockAt } from '../src/three/layout';

export interface BoatSession {
  captain: number | null;
  passengers: number[];
  moving: boolean;
  docked: boolean;
  position: { x: number; z: number };
  positionAt: number;
  hooks: Map<number, { bait: string | null }>;
  recovered: Set<number>;
}

export interface BoatSnapshot {
  captain: number | null;
  passengers: number[];
  moving: boolean;
  docked: boolean;
  position: { x: number; z: number };
}

export type BoatFailure = 'yok' | 'dolu' | 'iskele-degil' | 'kaptan-degil' | 'hareket-ediyor' | 'gemide-degil' | 'gecersiz';

export function passengerCapacity(hull: number): number {
  return [0, 2, 3, 4, 6][hull] ?? 0;
}

/** Oyuncu bir yanaşma yerinde mi; tekne verildiyse tekne de o yanaşma yerinde olmalı (tekne ana iskeledeyken koydan binilmez). */
export const isAtBoatDock = (x: number, z: number, boat?: { x: number; z: number }) =>
  DOCKS.some((d) => Math.hypot(x - d.boat.x, z - d.boat.z) <= 5 && (!boat || Math.hypot(boat.x - d.boat.x, boat.z - d.boat.z) <= 2));

export function freshBoatSession(now = Date.now()): BoatSession {
  return {
    captain: null,
    passengers: [],
    moving: false,
    docked: true,
    position: { ...SPOT.boat },
    positionAt: now,
    hooks: new Map(),
    recovered: new Set(),
  };
}

export function boardBoat(boat: BoatSession, userId: number, hull: number, atDock: boolean): BoatFailure | null {
  if (hull < 1) return 'yok';
  if (!atDock || !boat.docked || boat.moving) return 'iskele-degil';
  if (boat.passengers.includes(userId)) return null;
  if (boat.passengers.length >= passengerCapacity(hull)) return 'dolu';
  boat.passengers.push(userId);
  boat.recovered.delete(userId);
  if (boat.captain === null) boat.captain = userId;
  return null;
}

export function leaveBoat(boat: BoatSession, userId: number): BoatFailure | null {
  if (!boat.passengers.includes(userId)) return 'gemide-degil';
  const di = boat.captain === userId ? dockAt(boat.position.x, boat.position.z, YANASMA_R) : -1;
  if (di >= 0) { // kaptan yanaşma alanında: tekne yerine bağlanır (süzülüyor olsa da)
    boat.position = { ...DOCKS[di].boat };
    boat.positionAt = Date.now();
    boat.moving = false;
    boat.docked = true;
  }
  if (boat.moving) return 'hareket-ediyor';
  if (!boat.docked) return 'iskele-degil';
  boat.passengers = boat.passengers.filter((id) => id !== userId);
  boat.recovered.delete(userId);
  if (boat.captain === userId) boat.captain = boat.passengers[0] ?? null;
  return null;
}

export function steerBoat(boat: BoatSession, userId: number, x: number, z: number, speed: number, now: number): BoatFailure | number[] {
  if (!boat.passengers.includes(userId)) return 'gemide-degil';
  if (boat.captain !== userId) return 'kaptan-degil';
  if (![x, z, speed, now].every(Number.isFinite) || speed <= 0) return 'gecersiz';
  const elapsed = Math.max(0, (now - boat.positionAt) / 1000);
  const distance = Math.hypot(x - boat.position.x, z - boat.position.z);
  if (distance > speed * elapsed + 1) return 'gecersiz';
  const recovered: number[] = [];
  if (distance > 0.1) {
    boat.moving = true;
    boat.docked = false;
    for (const id of boat.passengers) {
      if (id !== boat.captain && boat.hooks.has(id)) recovered.push(id);
    }
  } else boat.moving = false;
  boat.position = { x, z };
  boat.positionAt = now;
  if (dockAt(x, z, 1.5) >= 0) {
    boat.moving = false;
    boat.docked = true;
  }
  return recovered;
}

export function mayCastFromBoat(boat: BoatSession, userId: number): boolean {
  return boat.passengers.includes(userId) && (!boat.moving || boat.captain === userId);
}

export function startBoatHook(boat: BoatSession, userId: number, bait: string | null): BoatFailure | null {
  if (!mayCastFromBoat(boat, userId)) return boat.passengers.includes(userId) ? 'hareket-ediyor' : 'gemide-degil';
  boat.recovered.delete(userId);
  boat.hooks.set(userId, { bait });
  return null;
}

export function captainDisconnected(boat: BoatSession, userId: number): number[] {
  if (!boat.passengers.includes(userId)) return [];
  const recovered: number[] = [];
  if (boat.captain === userId) {
    recovered.push(...boat.hooks.keys());
    boat.position = { ...SPOT.boat };
    boat.moving = false;
    boat.docked = true;
    boat.positionAt = Date.now();
    boat.passengers = boat.passengers.filter((id) => id !== userId);
    boat.captain = boat.passengers[0] ?? null;
    return recovered;
  }
  if (boat.hooks.has(userId)) recovered.push(userId);
  boat.passengers = boat.passengers.filter((id) => id !== userId);
  return recovered;
}

export function boatSnapshot(boat: BoatSession): BoatSnapshot {
  return {
    captain: boat.captain,
    passengers: [...boat.passengers],
    moving: boat.moving,
    docked: boat.docked,
    position: boat.position,
  };
}
