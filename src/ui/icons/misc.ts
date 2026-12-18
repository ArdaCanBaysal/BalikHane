import { C, H, L, P, R, T, c, g, ring, star } from './draw';
import { cloud } from './res';

const sun = (cx: number, cy: number, r: number, f: string, rays = 8) =>
  ring(rays, r + 3.6, cx, cy, (x, y) => `<path d="M${cx} ${cy} L${x} ${y}" stroke="${K0}" stroke-width="4.2"/>`) +
  ring(rays, r + 3.6, cx, cy, (x, y) => `<path d="M${cx} ${cy} L${x} ${y}" stroke="${f}" stroke-width="1.8"/>`) + C(cx, cy, r, f);
const K0 = '#1c2b33';

// Durum, hava, mevsim, arayüz
export const MISC: Record<string, string> = {
  '⭐': star(5, 10, 4.4, 12, 12.6, c.gold) + H('M8.5 10.5 L11 6'),
  '🎯': C(12, 12, 9, c.cream) + C(12, 12, 6, c.red) + C(12, 12, 2.6, c.cream) + T('M13 11 L21 3', c.wood, 1.4),
  '🗺': P('M3 6 L9 4 L15 6 L21 4 V18 L15 20 L9 18 L3 20Z', c.cream) + L('M9 4 V18 M15 6 V20', 1) + T('M10.5 9.5 L15 14 M15 9.5 L10.5 14', c.red, 1.3),
  '🔒': R(5, 10.5, 14, 10, c.gold, 2) + L('M8 10.5 V7.5 A4 4 0 0 1 16 7.5 V10.5', 1.8) + C(12, 14.8, 1.5, K0, 'stroke="none"') + L('M12 15 V17.5', 1.6) + H('M7 12.5 H10'),
  '✅': R(3, 3, 18, 18, c.green, 4) + `<path d="M7 12.5 L10.5 16 L17 8" fill="none" stroke="#fff" stroke-width="2.6"/>`,
  '📋': R(5, 4, 14, 17, c.cream, 2) + R(9, 2, 6, 4, c.stone2, 1) + L('M8.5 10 H15.5 M8.5 13.5 H15.5 M8.5 17 H13', 1.1),
  '☀': sun(12, 12, 4.8, c.yel),
  '🌙': P('M16 3 A9 9 0 1 0 21 15 A7 7 0 0 1 16 3Z', c.yel) + H('M6 9 Q7 6 10 4.6'),
  '🌅': P('M5.5 16 A6.5 6.5 0 0 1 18.5 16Z', c.orange) + L('M2 16 H22') + T('M5 20 H9 M12 20 H19', c.blue, 1.2) + T('M12 4 V6 M4.5 8 L6 9.5 M19.5 8 L18 9.5', c.yel, 1.2),
  '🌇': P('M5.5 15 A6.5 6.5 0 0 1 18.5 15Z', '#f58a4a') + R(2, 15, 20, 6, '#6d5a8a', 0.5) + R(5, 12, 3, 3, '#6d5a8a', 0) + R(15, 11, 4, 4, '#6d5a8a', 0) + T('M12 4 V6 M4.5 8 L6 9.5 M19.5 8 L18 9.5', c.yel, 1.2),
  '⛈': g('translate(0 -2)', cloud('#8d9aa5')) + P('M13 14 L9 19.5 H12 L11 23 L16 17 H13Z', c.yel, 'stroke-width="1.2"'),
  '🌧': g('translate(0 -3)', cloud()) + T('M8 16.5 L7 20 M12.5 16.5 L11.5 20 M17 16.5 L16 20', c.blue, 1.3),
  '🌫': g('translate(0 -3)', cloud('#c3ccd3')) + T('M4 19 H16 M8 22 H20', '#b4bec6', 1.5),
  '🌸': ring(5, 4.8, 12, 12, (x, y) => C(x, y, 3.8, c.pink)) + C(12, 12, 2.6, c.yel),
  '🍂': P('M4 20 Q3 7 20 4 Q21 18 8 20Z', '#e8803a') + L('M4 20 L15 9', 1.2),
  '❄': T('M12 3 V21 M4.2 7.5 L19.8 16.5 M4.2 16.5 L19.8 7.5', '#bfe6ff', 1.8),
  '⬆': P('M12 3 L20 12 H15 V21 H9 V12 H4Z', c.green) + H('M12 6 L6.5 11.5'),
  '💨': T('M3 9 H14 A2.8 2.8 0 1 0 11.2 6.2', c.cloud, 1.8) + T('M3 14 H18 A2.8 2.8 0 1 1 15.2 16.8', c.cloud, 1.8) + T('M3 19 H9', c.cloud, 1.8),
  '🔀': T('M3 7 H8 Q12 7 14 12 T19 17', c.blue, 1.8) + T('M3 17 H8 Q12 17 14 12 T19 7', c.orange, 1.8) + P('M18 14 L22 17 L18 20Z', c.blue, 'stroke-width="1.2"') + P('M18 4 L22 7 L18 10Z', c.orange, 'stroke-width="1.2"'),
  '🧮': R(3, 4, 18, 16, c.wood, 2) + L('M4 9.3 H20 M4 14.7 H20', 1) + C(8, 9.3, 1.6, c.red, 'stroke-width="1"') + C(11.5, 9.3, 1.6, c.red, 'stroke-width="1"') + C(15, 14.7, 1.6, c.yel, 'stroke-width="1"') + C(18, 14.7, 1.6, c.yel, 'stroke-width="1"'),
  '🔦': R(3, 9.5, 9, 5, c.stone2, 1) + P('M12 8 L18 5.5 V18.5 L12 16Z', c.stone) + T('M20.5 9 L22 8.2 M20.5 15 L22 15.8', c.yel, 1),
  '📖': P('M12 6 Q7 3.5 2.5 5 V19 Q7 17.5 12 20Z', c.cream) + P('M12 6 Q17 3.5 21.5 5 V19 Q17 17.5 12 20Z', c.cream) + L('M5 8.5 Q8 8 10 9 M14 9 Q16 8 19 8.5 M5 12 Q8 11.5 10 12.5 M14 12.5 Q16 11.5 19 12', 1),
  '🎥': R(3, 7, 13, 10, c.stone2, 2) + P('M16 10 L21 7 V17 L16 14Z', c.stone) + C(9.5, 12, 2.8, c.blue) + H('M5 9 H8'),
  '🎨': P('M12 3 Q3 4 3 12 Q3 20 11 20 Q14 20 13 17 Q12 14 16 14 H18 Q21 14 21 11 Q21 3 12 3Z', '#e8c58f') + C(8, 9.5, 1.5, c.red, 'stroke="none"') + C(12.5, 7, 1.5, c.blue, 'stroke="none"') + C(16.5, 9.5, 1.5, c.green, 'stroke="none"') + C(7, 14, 1.5, c.yel, 'stroke="none"'),
  '⌨': R(2, 6, 20, 12, c.stone, 2) + R(4.5, 8.5, 2.6, 2.2, c.white, 0.4, 'stroke-width="1"') + R(8.7, 8.5, 2.6, 2.2, c.white, 0.4, 'stroke-width="1"') + R(12.9, 8.5, 2.6, 2.2, c.white, 0.4, 'stroke-width="1"') + R(17.1, 8.5, 2.6, 2.2, c.white, 0.4, 'stroke-width="1"') + R(6.5, 13, 11, 2.4, c.white, 0.4, 'stroke-width="1"'),
  '🔊': P('M3 9 H7 L12 5 V19 L7 15 H3Z', c.stone) + T('M15.5 9.5 Q17.5 12 15.5 14.5', c.stone, 1) + T('M18 7 Q21.5 12 18 17', c.stone, 1),
  '🔇': P('M3 9 H7 L12 5 V19 L7 15 H3Z', c.stone) + T('M15.5 9.5 L21 15 M21 9.5 L15.5 15', c.red, 1.4),
  '🍾': P('M10 8 V4 H14 V8 L16 11 V20 Q16 21 15 21 H9 Q8 21 8 20 V11Z', '#5ab98a') + R(10, 2, 4, 2.6, c.wood, 0.6, 'stroke-width="1.2"') + R(8.8, 14, 6.4, 4, c.cream, 0, 'stroke-width="1"'),
  '💡': C(12, 10, 6.5, c.yel) + R(9.5, 16.5, 5, 4.5, c.stone, 1) + L('M10 18.5 H14', 1) + H('M8.5 8 Q9 6.5 10.5 5.8'),
  '🐞': C(12, 13.5, 7.5, c.red) + P('M7 7.5 Q12 2 17 7.5Z', K0) + L('M12 7 V21', 1.2) + C(8.5, 12.5, 1.3, K0, 'stroke="none"') + C(15.5, 12.5, 1.3, K0, 'stroke="none"') + C(9, 17, 1.1, K0, 'stroke="none"') + C(15, 17, 1.1, K0, 'stroke="none"'),
  '🐛': T('M4 17 Q6 10 10 15 T16 13 T20 9', c.green, 3.2) + C(19.8, 9.2, 0.7, K0, 'stroke="none"'),
  '👁': P('M2 12 Q12 3 22 12 Q12 21 2 12Z', c.white) + C(12, 12, 4, c.blue2) + C(12, 12, 1.6, K0, 'stroke="none"'),
  '⚠': P('M12 3 L22 20 H2Z', c.yel) + L('M12 9 V14', 2) + C(12, 17, 0.5, K0),
  '🔥': P('M12 2 Q13 7 17 10 Q20 13 18 17 Q16 21 12 21 Q7 21 6 16 Q6 12 9 9 Q9 12 11 12 Q10 7 12 2Z', '#f58a3a') + P('M12 21 Q9 21 9 18 Q9 15 12 13 Q15 15 15 18 Q15 21 12 21Z', c.yel, 'stroke="none"'),
  '☠': P('M12 3 Q4 3 4 11 Q4 14 7 15.5 V19 H17 V15.5 Q20 14 20 11 Q20 3 12 3Z', c.white) + C(8.8, 11, 2, K0, 'stroke="none"') + C(15.2, 11, 2, K0, 'stroke="none"') + L('M10.5 19 V16 M13.5 19 V16', 1) + P('M11 13.5 H13 L12 15Z', K0, 'stroke="none"'),
  '☪': P('M16 3 A9 9 0 1 0 21 15 A7 7 0 0 1 16 3Z', c.yel) + star(5, 2.6, 1.1, 17.5, 8.5, c.yel, 'stroke-width="1"'),
  '♛': P('M3 18 L2.5 7 L8 12 L12 5 L16 12 L21.5 7 L21 18Z', c.gold),
  '🎉': P('M3 21 L8 8 L16 16Z', c.yel) + L('M6 15 L10 19', 1) + T('M13 5 L14 2 M17 9 L21 8 M16.5 4.5 L19 2.5', c.pink, 1.4) + C(20, 14, 1, c.blue, 'stroke="none"') + C(11, 3, 1, c.green, 'stroke="none"'),
  '✏': T('M5 19 L17 7', c.yel, 3) + P('M3 21 L4.5 16.5 L7.5 19.5Z', c.skin, 'stroke-width="1.4"') + T('M18.5 5.5 L20 4', c.pink, 3),
};
