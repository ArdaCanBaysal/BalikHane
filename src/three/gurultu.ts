// Belirlenimci değer gürültüsü: arazi, adalar ve yerleştirme aynı işlevi kullanır.
export function hash(x: number, z: number) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
export function noise(x: number, z: number) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(hash(xi, zi), hash(xi + 1, zi), u), l(hash(xi, zi + 1), hash(xi + 1, zi + 1), u), v);
}
