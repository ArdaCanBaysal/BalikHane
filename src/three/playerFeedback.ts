import type { Vector3 } from 'three';
import { fmt } from '../game/logic';
import { pushFx, type FxBurst } from '../game/ui';

export function cameraEase(dt: number, rate: number) {
  return 1 - Math.exp(-rate * Math.max(0, dt));
}

export function smoothCameraValue(current: number, target: number, dt: number, rate: number) {
  return current + (target - current) * cameraEase(dt, rate);
}

export function smoothCameraVector(current: Vector3, target: Vector3, dt: number, rate: number) {
  return current.lerp(target, cameraEase(dt, rate));
}

export function castFeedback(perfect: boolean) {
  pushFx(perfect ? 'İsabetli atış!' : 'Atış yapıldı', perfect ? 'rare' : 'normal',
    perfect ? 'Yem daha hızlı ısırılacak' : 'Şamandırayı bekle');
}

export function catchFeedback(info: { title: string; value: number; boss: boolean; rare: boolean; clean: boolean }) {
  const tier: FxBurst['tier'] = info.boss ? 'boss' : info.rare ? 'rare' : 'normal';
  const prefix = info.boss ? '👑 ' : info.rare ? '✨ ' : '';
  pushFx(`${prefix}${info.title} · +${fmt(info.value)} 🪙`, tier, info.clean ? 'Temiz av +%20' : 'Balık yakalandı');
}

export function catchMilestoneFeedback(info: { species: string; firstSpecies: boolean; sizeRecord: boolean; size: string }) {
  if (info.firstSpecies) pushFx(`📖 İlk ${info.species}!`, 'rare', 'Ansiklopediye yeni tür eklendi');
  if (info.sizeRecord) pushFx(`🏆 Yeni boy rekoru: ${info.size}`, 'rare', 'Kişisel en büyük avın!');
}

export function cleanFeedback(info: { boss: boolean; rare: boolean; tidy: boolean }) {
  const tier: FxBurst['tier'] = info.boss ? 'boss' : info.rare || info.tidy ? 'rare' : 'normal';
  const title = info.boss ? 'Patron soyuldu!' : info.rare ? 'Özel balık soyuldu!' : 'Balık soyuldu!';
  pushFx(title, tier, info.tidy ? 'Temiz soyma ×3' : 'Soyma tamamlandı ×2,5');
}

export function saleFeedback(info: { coins: number; count: number; rare: boolean; boss: boolean }) {
  const tier: FxBurst['tier'] = info.boss ? 'boss' : info.rare ? 'rare' : 'normal';
  const prefix = info.boss ? '👑 ' : info.rare ? '✨ ' : '';
  pushFx(`${prefix}+${fmt(info.coins)} 🪙`, tier, `${info.count} balık satıldı`);
  saleListeners.forEach((listener) => listener());
}

const saleListeners = new Set<() => void>();
export function onSaleFeedback(listener: () => void) {
  saleListeners.add(listener);
  return () => saleListeners.delete(listener);
}
