import * as THREE from 'three';
import { std, type MatOpts } from './palette';

const geometryCache = new Map<string, THREE.BufferGeometry>();
const sharedGeometries = new WeakSet<THREE.BufferGeometry>();

export function sharedGeometry(key: string, create: () => THREE.BufferGeometry) {
  let geometry = geometryCache.get(key);
  if (!geometry) {
    geometry = create();
    geometryCache.set(key, geometry);
    sharedGeometries.add(geometry);
  }
  return geometry;
}

export const isSharedGeometry = (geometry: THREE.BufferGeometry) => sharedGeometries.has(geometry);
export function mesh(geo: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;
}
export const box = (w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0, o: MatOpts = {}) => mesh(sharedGeometry(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d)), std(color, o), x, y, z);
export const cyl = (rt: number, rb: number, h: number, color: number, x = 0, y = 0, z = 0, seg = 14, o: MatOpts = {}) => mesh(sharedGeometry(`cyl:${rt}:${rb}:${h}:${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), std(color, o), x, y, z);
export const ball = (r: number, color: number, x = 0, y = 0, z = 0, o: MatOpts = {}) => mesh(sharedGeometry(`sphere:${r}:18:14`, () => new THREE.SphereGeometry(r, 18, 14)), std(color, o), x, y, z);
export function shadows(o: THREE.Object3D, cast = true, receive = true) {
  o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = cast; m.receiveShadow = receive; } });
  return o;
}
