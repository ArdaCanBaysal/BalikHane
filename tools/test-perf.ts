// Performans ölçümü grafikleri değiştirmez. Çalıştır: npx tsx tools/test-perf.ts
export {};
(globalThis as unknown as { document: unknown }).document = { hidden: false, body: { appendChild() {} }, createElement: () => ({ style: {}, remove() {} }) };
const { PerfMonitor } = await import('../src/three/perfMonitor');
let fail = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'OK   ' : 'HATA ') + m); if (!c) fail++; };
const fakeR = ({ info: { reset() {}, render: {}, memory: {} }, getPixelRatio: () => 1 }) as never;
const run = (fps: number, secs: number, gfx = 1) => {
  const mon = new PerfMonitor(fakeR, false);
  for (let t = 0; t < secs; t += 1 / fps) mon.end(1 / fps, [0, 0], gfx);
  return mon.fps;
};
ok(Math.abs(run(60, 2) - 60) < 1, '60 FPS ölçümü');
ok(Math.abs(run(15, 2) - 15) < 1, 'düşük FPS ölçülür; grafik kalitesi otomatik değişmez');
ok(Math.abs(run(15, 2, 0) - 15) < 1, 'Düşük grafik ayarında FPS ölçümü');
console.log(fail ? `\n${fail} HATA` : '\ntüm performans testleri geçti');
process.exit(fail ? 1 : 0);
