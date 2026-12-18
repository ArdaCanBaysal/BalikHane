// Performans: ?debug ile FPS / çizim çağrısı sayacı ve kasmada kendiliğinden grafik düşürme.
import type * as THREE from 'three';

/** Ortalama FPS bu değerin altında bu kadar saniye kalırsa kalite düşer. */
export const AUTO_LOW_FPS = 24;
export const AUTO_LOW_SECONDS = 4;
/** Açılıştan sonra (shader derleme, doku yükleme) bu kadar saniye ölçülmez. */
export const AUTO_WARMUP = 8;

export const debugEnabled = () => { try { return new URLSearchParams(location.search).has('debug'); } catch { return false; } };

export class PerfMonitor {
  fps = 60;
  private acc = 0; private frames = 0; private lowFor = 0; private age = 0; private fired = false;
  private el: HTMLDivElement | null = null;
  private shown = 0;

  constructor(private renderer: THREE.WebGLRenderer, debug: boolean) {
    if (debug) {
      const el = document.createElement('div');
      el.style.cssText = 'position:fixed;left:6px;top:6px;z-index:99;font:11px/1.35 ui-monospace,monospace;color:#9f9;background:rgba(0,0,0,.65);padding:5px 7px;border-radius:5px;pointer-events:none;white-space:pre';
      document.body.appendChild(el);
      this.el = el;
    }
  }

  /** Karenin başında çağır (composer birden çok geçiş çizdiği için sayaçları elle sıfırla). */
  begin() { this.renderer.info.reset(); }

  /** Karenin sonunda: elapsed = gerçek geçen süre (sn). Dönüş true: kalite düşürülmeli. */
  end(elapsed: number, ms: [number, number], gfx: number, paused: boolean): boolean {
    this.age += elapsed;
    if (elapsed > 0 && elapsed < 0.5) { this.acc += elapsed; this.frames++; }
    if (this.acc >= 0.5) {
      this.fps = this.frames / this.acc;
      this.acc = 0; this.frames = 0;
      if (this.age > AUTO_WARMUP && !paused && !document.hidden && gfx > 0 && !this.fired) {
        this.lowFor = this.fps < AUTO_LOW_FPS ? this.lowFor + 0.5 : 0;
      } else this.lowFor = 0;
      if (this.el && ++this.shown) {
        const i = this.renderer.info;
        this.el.textContent = `FPS ${this.fps.toFixed(0)}  (güncelle ${ms[0].toFixed(1)} ms · çiz ${ms[1].toFixed(1)} ms)\nçizim çağrısı ${i.render.calls} · üçgen ${(i.render.triangles / 1000).toFixed(0)}k\ngeometri ${i.memory.geometries} · doku ${i.memory.textures}\ngfx ${gfx} · dpr ${this.renderer.getPixelRatio()}`;
      }
    }
    if (this.lowFor >= AUTO_LOW_SECONDS) { this.fired = true; this.lowFor = 0; return true; }
    return false;
  }

  dispose() { this.el?.remove(); }
}
