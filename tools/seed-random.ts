// Math.random'ı DENGE_SEED ortam değişkeniyle tohumlar (önce/sonra karşılaştırması için).
// Kullanım: DENGE_SEED=1 npx tsx --import ./tools/seed-random.ts tools/denge-botu.ts
//      ya da: npx tsx --import ./tools/seed-random.ts tools/denge-botu.ts --seed=1
const proc = (globalThis as { process?: { env: Record<string, string | undefined>; argv: string[] } }).process;
const arg = proc?.argv.find((a) => a.startsWith('--seed='));
const raw = arg ? arg.slice(7) : proc?.env.DENGE_SEED;
if (raw !== undefined && raw !== '') {
  let seed = (Number(raw) * 0x9E3779B1) | 0;
  Math.random = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let v = seed;
    v = Math.imul(v ^ (v >>> 15), v | 1);
    v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}
export {};
