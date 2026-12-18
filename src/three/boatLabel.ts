import * as THREE from 'three';
import { makeBoat, makeLabel, type BoatLook } from './models';

export function makeNamedBoat(tier: number, look: BoatLook): THREE.Group {
  const boat = makeBoat(tier, { paint: look.paint, flag: look.flag });
  if (look.name) {
    const label = makeLabel(look.name, 1.1);
    label.position.set(0, 1.1 + tier * 0.15, 0);
    boat.add(label);
  }
  return boat;
}
