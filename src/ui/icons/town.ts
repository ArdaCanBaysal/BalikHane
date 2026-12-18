import { C, H, L, P, R, T, c, g } from './draw';

const house = (roof: string, wall: string) =>
  R(5, 11, 14, 9, wall, 1) + P('M2.8 12.3 L12 4 L21.2 12.3Z', roof) + R(10, 14, 4, 6, c.wood2, 1) + R(15.2, 13, 2.6, 2.6, '#bfe6f8', 0.4, 'stroke-width="1"') + H('M5 11.8 L12 5.8');
const person = (shirt: string, hat: string, x = 0) =>
  g(`translate(${x} 0)`, P('M5 22 Q5 14.5 12 14.5 Q19 14.5 19 22Z', shirt) + C(12, 9.5, 4.2, c.skin) + P('M6.8 8.5 Q12 1.5 17.2 8.5 Q12 7 6.8 8.5Z', hat));
const boat = (hull: string) => P('M2.5 15.5 H21.5 L18.5 20.5 H5.5Z', hull);

// Köy, binalar, tekne, kişiler
export const TOWN: Record<string, string> = {
  '🏠': house(c.red, c.cream),
  '🏘': g('translate(-3 3) scale(.75)', house(c.red, c.cream)) + g('translate(8 5) scale(.62)', house(c.blue2, '#efe3c3')),
  '🔪': P('M3 4 Q13 3 17 12 L10 15 Q5 10 3 4Z', '#cfd9df') + P('M3 4 Q5 10 10 15 L10 12 Q6 9 3 4Z', c.stone, 'stroke="none"') + T('M13.5 13.5 L20 20', c.wood2, 3) + R(11.5, 11.5, 3, 4, c.gold2, 0.8, 'transform="rotate(-30 13 13.5)"') + H('M5.5 6.5 Q9 6 13 10.5'),
  '⚒': T('M5 20 L15 9', c.wood, 2.6) + P('M10 3 H20 L22 7 H12Z', c.stone, 'transform="rotate(10 16 5)"') + R(3, 17, 8, 4, c.stone2, 1),
  '🪓': T('M6 21 L17 8', c.wood, 2.6) + P('M11 3 Q19 2 21 9 Q16 8 14 11 Q10 8 11 3Z', c.stone) + H('M13 4.5 Q17 4.5 19 7'),
  '⛏': T('M5 20 L18 7', c.wood, 2.4) + T('M4 9 Q12 0.5 21 10', c.stone, 3) + H('M7 6 Q11 3.5 15 4.2'),
  '📜': R(5, 4, 14, 16, c.cream, 1) + P('M5 4 Q2 4 2 7 Q2 9 5 9Z', '#e8dcb6') + P('M19 20 Q22 20 22 17 Q22 15 19 15Z', '#e8dcb6') + L('M8.5 8 H15.5 M8.5 11.5 H15.5 M8.5 15 H13', 1.1),
  '🛤': T('M9 3 L4 21 M15 3 L20 21', c.stone, 1.4) + T('M8.5 7 H15.5', c.wood, 1.6) + T('M7.2 12.5 H16.8', c.wood, 1.8) + T('M5.7 18.5 H18.3', c.wood, 2),
  '⛵': P('M12 3 V15 H5.5Z', c.cream) + P('M13.2 6 L19 15 H13.2Z', c.red) + boat(c.wood) + L('M12 3 V15', 1.4),
  '🚤': P('M2.5 14 H21.5 L18.5 19.5 H5.5Z', c.red) + R(8, 8, 8, 6, c.cream, 1) + R(9.5, 9.5, 5, 2.5, '#bfe6f8', 0.5, 'stroke-width="1"') + L('M3 22 Q6 20.5 9 22 T15 22 T21 22', 1.1),
  '🗼': P('M8.5 20 L10 8 H14 L15.5 20Z', c.cream) + P('M9.3 14 H14.7 L15.1 17.5 H8.9Z', c.red, 'stroke-width="1"') + R(9, 5, 6, 3.5, c.yel, 0.8) + P('M8.5 5 L12 1.5 L15.5 5Z', c.red) + R(6, 20, 12, 2, c.stone2, 0.6),
  '🏛': P('M2.5 9.5 L12 3 L21.5 9.5Z', c.cream) + L('M5 9.5 H19') + R(5, 11, 3, 7, c.cream, 0.5) + R(10.5, 11, 3, 7, c.cream, 0.5) + R(16, 11, 3, 7, c.cream, 0.5) + R(3, 18, 18, 3, c.stone, 0.8),
  '🏪': R(4, 11, 16, 9.5, c.cream, 1) + P('M3 6 H21 L22 11 H2Z', c.red) + P('M8.3 6 L7.4 11 M13 6 L12.8 11 M17.7 6 L18.3 11', 'none', 'stroke="#fff" stroke-width="1.6"') + R(9.5, 14, 5, 6.5, c.wood2, 0.8),
  '🏗': T('M7 21 V4', c.orange, 2.4) + T('M3 6 H21', c.orange, 2.4) + L('M18 7 V13', 1.2) + R(16, 13, 4, 4, c.stone2, 0.8) + R(4, 19.5, 9, 2.5, c.stone2, 0.8),
  '🚃': R(3, 5, 18, 13, c.blue, 3) + R(5.2, 8, 3.6, 4, '#d9f0ff', 0.8, 'stroke-width="1"') + R(10.2, 8, 3.6, 4, '#d9f0ff', 0.8, 'stroke-width="1"') + R(15.2, 8, 3.6, 4, '#d9f0ff', 0.8, 'stroke-width="1"') + C(8, 19.5, 2, c.stone2) + C(16, 19.5, 2, c.stone2) + H('M5 6.7 H12'),
  '🛒': P('M2 4 H5 L8 16 H19 L21 7 H6.5', c.blue) + C(9.5, 19.7, 1.8, c.stone2) + C(17.5, 19.7, 1.8, c.stone2) + H('M8 9 H17'),
  '🧺': P('M3 11 H21 L18.5 20 H5.5Z', c.wood) + L('M5 15 H19 M9 11 L10 20 M15 11 L14 20', 1) + L('M7 11 Q12 2 17 11', 1.8) + H('M4.5 12.5 H9'),
  '🚩': T('M6 3 V21', c.wood2, 1.6) + P('M6.5 4 H19 L16 8.5 L19 13 H6.5Z', c.red) + H('M8 6 H16'),
  '⚓': C(12, 5, 2.2, 'none') + T('M12 7 V20', c.stone, 2) + T('M7.5 11 H16.5', c.stone, 2) + T('M4 14 Q5 20 12 20 Q19 20 20 14', c.stone, 2),
  '👥': g('translate(-3 1) scale(.8)', person(c.blue, c.wood2)) + g('translate(5 3) scale(.8)', person(c.green, c.red2)),
  npc_fisher: person(c.blue, c.yel),
  npc_cleaner: person(c.cream, c.stone),
  npc_porter: person(c.wood, c.wood2),
  npc_seller: person(c.red, c.orange),
  npc_worker: person(c.orange, c.stone2),
  '🧑‍🌾': C(12, 14, 5.5, c.skin) + P('M3 11.5 Q12 9 21 11.5 Q21 13 12 13 Q3 13 3 11.5Z', '#e8c35a') + P('M7 11.5 Q7 4 12 4 Q17 4 17 11.5Z', '#e8c35a') + L('M7.2 10 H16.8', 1.2) + C(10, 15, 0.6, '#1c2b33', 'stroke="none"') + C(14, 15, 0.6, '#1c2b33', 'stroke="none"'),
  '🧙': P('M12 2 L18 12.5 H6Z', '#6a4fb3') + P('M4 13 Q12 10.5 20 13 Q12 15 4 13Z', '#6a4fb3') + C(12, 16, 3.6, c.skin) + P('M8.4 17 Q12 25 15.6 17Z', c.white) + C(12, 7.5, 1, c.yel, 'stroke="none"'),
  '🥸': P('M3 11 Q7 6 12 11 Q17 6 21 11 Q17 16 12 12.5 Q7 16 3 11Z', '#6b4a2e') + H('M6 10 Q8 8.5 10 10'),
  '🕶': R(2.5, 8, 8, 7, '#5a7487', 2.5) + R(13.5, 8, 8, 7, '#5a7487', 2.5) + L('M10.5 10.5 Q12 9.5 13.5 10.5') + H('M4.5 10 H7') + H('M15.5 10 H18'),
  '👔': P('M10 3 H14 L13 7 L15 18 L12 21 L9 18 L11 7Z', c.blue2) + P('M8 3 L12 8 L16 3 L14 3 L12 5 L10 3Z', c.white, 'stroke-width="1.2"') + H('M11.2 10 L11.7 16'),
};
