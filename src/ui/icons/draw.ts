// Çizim yardımcıları: 24x24 viewBox, dış çizgi #1c2b33 (Icon.tsx sarmalayıcısı çizgiyi verir).
export const K = '#1c2b33';
export const c = {
  gold: '#f6c445', gold2: '#d99a1c', yel: '#ffe27a', wood: '#c98c4e', wood2: '#8f5a2c', stone: '#aab4bb', stone2: '#79858d',
  blue: '#58b0e6', blue2: '#2f7fb5', red: '#ea5a47', red2: '#b83a2d', green: '#6cc36a', green2: '#3f9148',
  cream: '#f7efd8', skin: '#f3c79b', cloud: '#dfe8ee', orange: '#f0a63a', pink: '#f08fb0', white: '#ffffff',
};
export const P = (d: string, f: string, x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
export const C = (cx: number, cy: number, r: number, f: string, x = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}" ${x}/>`;
export const R = (x: number, y: number, w: number, h: number, f: string, rx = 1.5, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${extra}/>`;
/** ince koyu çizgi */
export const L = (d: string, w = 1.3) => `<path d="${d}" fill="none" stroke-width="${w}"/>`;
/** kalın renkli çizgi + koyu kontur */
export const T = (d: string, col: string, w = 3) => `<path d="${d}" fill="none" stroke-width="${w + 2.4}"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
/** parlak vurgu */
export const H = (d: string, w = 1.3) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="${w}"/>`;
export const star = (n: number, R1: number, r: number, cx: number, cy: number, f: string, x = '') => {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n - Math.PI / 2, rr = i % 2 ? r : R1;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)} ${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return P(`M${pts.join(' L')}Z`, f, x);
};
export const g = (tf: string, inner: string) => `<g transform="${tf}">${inner}</g>`;
export const ring = (n: number, r: number, cx: number, cy: number, fn: (x: number, y: number) => string) =>
  Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n - Math.PI / 2; return fn(+(cx + r * Math.cos(a)).toFixed(2), +(cy + r * Math.sin(a)).toFixed(2)); }).join('');
