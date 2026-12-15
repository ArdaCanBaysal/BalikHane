import { fishThumb } from '../three/fishMesh';

/** 3D modelden üretilmiş küçük balık resmi. z: boy indisi. */
export function FishIcon({ level, z, cleaned, w = 64, dim }: { level: number; z: number; cleaned?: boolean; w?: number; dim?: boolean }) {
  return <img src={fishThumb(level, z, cleaned)} width={w} height={Math.round(w * 0.625)} alt="" draggable={false}
    style={{ filter: dim ? 'brightness(0) opacity(0.3)' : undefined }} />;
}
