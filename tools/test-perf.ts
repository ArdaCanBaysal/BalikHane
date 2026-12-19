// Performans ölçümü grafikleri değiştirmez. Çalıştır: npx tsx tools/test-perf.ts
export {};
(globalThis as unknown as { document: unknown }).document = { hidden: false, body: { appendChild() {} }, createElement: () => ({ style: {}, remove() {} }) };
const { PerfMonitor } = await import('../src/three/perfMonitor');
let fail = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'OK   ' : 'HATA ') + m); if (!c) fail++; };
const fakeR = ({ info: { reset() {}, render: { calls: 42, triangles: 12000 }, memory: { geometries: 18, textures: 6 } }, getPixelRatio: () => 1 }) as never;
const run = (fps: number, secs: number, gfx = 1) => {
  const mon = new PerfMonitor(fakeR, false);
  for (let t = 0; t < secs; t += 1 / fps) mon.end(1 / fps, [1.5, 2.5], gfx);
  return { fps: mon.fps, snap: mon.getSnapshot() };
};
const r60 = run(60, 2);
ok(Math.abs(r60.fps - 60) < 1, '60 FPS ölçümü');
ok(r60.snap.drawCalls === 42 && r60.snap.triangles === 12000 && Math.abs(r60.snap.cpuTotalMs - 4) < 0.01, 'draw call, üçgen ve CPU süresi ölçümü');
ok(Math.abs(run(15, 2).fps - 15) < 1, 'düşük FPS ölçülür; grafik kalitesi otomatik değişmez');
ok(Math.abs(run(15, 2, 0).fps - 15) < 1, 'Düşük grafik ayarında FPS ölçümü');
console.log(fail ? `\n${fail} HATA` : '\ntüm performans testleri geçti');
process.exit(fail ? 1 : 0);
