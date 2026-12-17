// Otomatik kalite düşürme mantığı (PerfMonitor). Çalıştır: npx tsx tools/test-perf.ts
export {};
(globalThis as unknown as { document: unknown }).document = { hidden: false, body: { appendChild() {} }, createElement: () => ({ style: {}, remove() {} }) };
const { PerfMonitor, AUTO_LOW_SECONDS, AUTO_WARMUP } = await import('../src/three/perfMonitor');
let fail = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'OK   ' : 'HATA ') + m); if (!c) fail++; };
const fakeR = ({ info: { reset() {}, render: {}, memory: {} }, getPixelRatio: () => 1 }) as never;
const run = (fps: number, secs: number, gfx = 1, paused = false, mon = new PerfMonitor(fakeR, false), skipWarm = true) => {
  if (skipWarm) mon.end(AUTO_WARMUP + 1, [0, 0], gfx, paused);
  let fired = 0;
  for (let t = 0; t < secs; t += 1 / fps) if (mon.end(1 / fps, [0, 0], gfx, paused)) fired++;
  return fired;
};
ok(run(60, 30) === 0, '60 FPS: düşürme yok');
ok(run(15, AUTO_LOW_SECONDS + 3) === 1, `15 FPS ${AUTO_LOW_SECONDS}+ sn: bir kez düşürür`);
ok(run(15, 60) === 1, 'uzun kasmada yalnız bir kez tetiklenir');
ok(run(15, 20, 0) === 0, 'zaten Düşük ise tetiklenmez');
ok(run(15, 20, 1, true) === 0, 'duraklatılmışken ölçülmez');
ok(run(15, AUTO_WARMUP - 2, 1, false, new PerfMonitor(fakeR, false), false) === 0, 'açılış ısınma süresinde ölçülmez');
{ // kısa takılma (2 sn) tetiklemez
  const m = new PerfMonitor(fakeR, false); m.end(AUTO_WARMUP + 1, [0, 0], 1, false);
  let f = run(15, 2, 1, false, m, false) + run(60, 10, 1, false, m, false) + run(15, 2, 1, false, m, false);
  ok(f === 0, 'kısa takılmalar (2 sn) tetiklemez');
}
console.log(fail ? `\n${fail} HATA` : '\ntüm performans testleri geçti');
process.exit(fail ? 1 : 0);
