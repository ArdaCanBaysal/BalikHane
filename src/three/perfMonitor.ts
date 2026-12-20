// Performans: ?debug ile FPS / çizim çağrısı sayacı ve geliştirici ölçüm anlık görüntüsü.
import type * as THREE from 'three';

export interface PerfSnapshot {
  fps: number;
  cpuUpdateMs: number;
  cpuRenderMs: number;
  cpuTotalMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  gfx: number;
  dpr: number;
}

export const debugEnabled = () => { try { return new URLSearchParams(location.search).has('debug'); } catch { return false; } };

export class PerfMonitor {
  fps = 60;
  private acc = 0; private frames = 0;
  private updateAcc = 0; private renderAcc = 0;
  private el: HTMLDivElement | null = null;
  private shown = 0;
  private snapshot: PerfSnapshot = {
    fps: 60, cpuUpdateMs: 0, cpuRenderMs: 0, cpuTotalMs: 0,
    drawCalls: 0, triangles: 0, geometries: 0, textures: 0, gfx: 1, dpr: 1,
  };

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

  /** Karenin sonunda: elapsed = gerçek geçen süre (sn). */
  end(elapsed: number, ms: [number, number], gfx: number): void {
    if (elapsed > 0 && elapsed < 0.5) {
      this.acc += elapsed;
      this.frames++;
      this.updateAcc += ms[0];
      this.renderAcc += ms[1];
    }
    if (this.acc >= 0.5) {
      this.fps = this.frames / this.acc;
      const cpuUpdateMs = this.updateAcc / this.frames;
      const cpuRenderMs = this.renderAcc / this.frames;
      this.acc = 0; this.frames = 0; this.updateAcc = 0; this.renderAcc = 0;
      const i = this.renderer.info;
      this.snapshot = {
        fps: Number(this.fps.toFixed(1)),
        cpuUpdateMs: Number(cpuUpdateMs.toFixed(2)),
        cpuRenderMs: Number(cpuRenderMs.toFixed(2)),
        cpuTotalMs: Number((cpuUpdateMs + cpuRenderMs).toFixed(2)),
        drawCalls: i.render.calls ?? 0,
        triangles: i.render.triangles ?? 0,
        geometries: i.memory.geometries ?? 0,
        textures: i.memory.textures ?? 0,
        gfx,
        dpr: this.renderer.getPixelRatio(),
      };
      if (this.el && ++this.shown) {
        this.el.textContent = `FPS ${this.fps.toFixed(0)} · CPU güncelle ${cpuUpdateMs.toFixed(1)} ms · çizim ${cpuRenderMs.toFixed(1)} ms\nçizim çağrısı ${this.snapshot.drawCalls} · üçgen ${this.snapshot.triangles}\ngeometri ${this.snapshot.geometries} · doku ${this.snapshot.textures}\ngfx ${gfx} · dpr ${this.snapshot.dpr}`;
      }
    }
  }

  /** Aynı sahneden okunan son draw call, üçgen ve CPU kare süresi ölçümünü döndürür. */
  getSnapshot(): PerfSnapshot { return { ...this.snapshot }; }

  dispose() { this.el?.remove(); }
}
