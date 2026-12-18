// Emote animasyonları: temel yürüme/duruş pozundan SONRA uygulanır (kolları/gövdeyi geçersiz kılar).
import type { EmoteId } from '../data/emotes';
import type { Character } from './humans';

const s = Math.sin;
/** t: emote'un başlangıcından beri geçen süre (sn). Dönüş: karakterin ek dikey kayması. */
export function applyEmote(c: Character, id: EmoteId, t: number): number {
  const fade = Math.min(1, t / 0.18);
  let lift = 0;
  const set = (o: { rotation: { x: number; z: number } }, x: number, z?: number) => {
    o.rotation.x += (x - o.rotation.x) * fade;
    if (z !== undefined) o.rotation.z += (z - o.rotation.z) * fade;
  };
  if (id === 'wave') {
    set(c.armR, -2.75, -0.35 + s(t * 10) * 0.35); set(c.elbowR, 0.5 + s(t * 10) * 0.15);
  } else if (id === 'salute') {
    set(c.armR, -2.3, 0.1); set(c.elbowR, 1.9); c.head.rotation.x = -0.05;
  } else if (id === 'jump') {
    lift = Math.abs(s(t * 5.2)) * 0.55; set(c.armL, -2.5); set(c.armR, -2.5); set(c.legL, -0.3); set(c.legR, 0.3);
  } else if (id === 'dance') {
    lift = Math.abs(s(t * 7)) * 0.1; c.group.rotation.y += s(t * 3.5) * 0.35;
    set(c.armR, -2.3 + s(t * 7) * 0.5, -0.5); set(c.armL, -2.3 - s(t * 7) * 0.5, 0.5);
    set(c.legL, s(t * 7) * 0.5); set(c.legR, -s(t * 7) * 0.5); c.torso.rotation.z = s(t * 7) * 0.12;
  } else if (id === 'help') {
    set(c.armR, -2.9, -0.2 + s(t * 14) * 0.2); set(c.armL, -2.9, 0.2 - s(t * 14) * 0.2); c.head.rotation.x = -0.1;
  } else if (id === 'fish') {
    set(c.armR, -1.55, 0); set(c.elbowR, 0.1); set(c.armL, 0.4, 0); c.torso.rotation.y = -0.25;
  } else if (id === 'laugh') {
    c.torso.rotation.x = -0.12 + s(t * 22) * 0.06; c.head.rotation.x = -0.35 + s(t * 22) * 0.05; lift = Math.abs(s(t * 22)) * 0.03;
    set(c.armR, -0.9, 0); set(c.armL, -0.9, 0); set(c.elbowR, 1.4); set(c.elbowL, 1.4);
  } else if (id === 'sad') {
    c.head.rotation.x = 0.55; c.torso.rotation.x = 0.2; set(c.armR, 0.15, 0.1); set(c.armL, 0.15, -0.1);
    if (s(t * 3) > 0.7) set(c.elbowR, 1.9); // gözünü siler
  }
  return lift;
}
