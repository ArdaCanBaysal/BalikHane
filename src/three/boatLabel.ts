import * as THREE from 'three';
import { makeBoat, makeLabel, type BoatLook } from './models';

const labelPosition = new THREE.Vector3();

export function makeNamedBoat(tier: number, look: BoatLook): THREE.Group {
  const boat = makeBoat(tier, { paint: look.paint, flag: look.flag });
  if (look.name) {
    const label = makeLabel(look.name, 1.1);
    label.position.set(0, 1.1 + tier * 0.15, 0);
    label.userData.boatNameLabel = true;
    boat.userData.boatNameLabelSprite = label;
    boat.add(label);
  }
  return boat;
}

export function updateBoatLabel(boat: THREE.Group, camera: THREE.Camera, hide: boolean): void {
  const label = boat.userData.boatNameLabelSprite as THREE.Sprite | undefined;
  if (!label) return;
  label.visible = !hide;
  if (hide) return;

  const distance = camera.position.distanceTo(label.getWorldPosition(labelPosition));
  const scale = Math.min(1, distance / 5);
  label.scale.set(1.1 * scale, 1.1 * scale / 4, 1);
}
