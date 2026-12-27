// Houses you can walk into. The map models are closed shells with doors and windows painted on, so this cuts real openings where those are
// painted, clears out what is inside, and builds the rooms: inner walls, floors, ceilings, frames and furniture. Everything is a box.
import { THREE, game } from './core.js';

const WHITE = '#e9e6de', WOOD = '#8a6242', DARK = '#3a3f47', STEEL = '#8d949c';
/** o: outer face of the wall, i: its inner face; holes along it: [from, to, bottom, top, 'door' | 'window' | 'garage']. ax: the direction it faces. */
const wall = (ax, o, i, a, b, holes = []) => ({ ax, o, i, a, b, holes: holes.map(h => [Math.min(h[0], h[1]), Math.max(h[0], h[1]), h[2], h[3], h[4] || 'window']) });

// ---------------------------------------------------------------- furniture: (box, x, z, quarter turns)
const turn = (put, x, z, r, y = 0) => (x0, y0, z0, x1, y1, z1, c, soft) => { const p = [[x0, z0], [x1, z1]].map(([a, b]) => { for (let k = 0; k < ((r % 4) + 4) % 4; k++) [a, b] = [b, -a]; return [a + x, b + z]; }); put(Math.min(p[0][0], p[1][0]), y0 + y, Math.min(p[0][1], p[1][1]), Math.max(p[0][0], p[1][0]), y1 + y, Math.max(p[0][1], p[1][1]), c, soft); };
const legs = (b, w, d, h, c, t = 0.05) => { for (const x of [-w, w - t]) for (const z of [-d, d - t]) b(x, 0, z, x + t, h, z + t, c, 1); };
const F = {
  sofa(b, c = '#5b6b7d') { b(-1, 0.08, -0.42, 1, 0.42, 0.42, c); b(-1, 0.42, -0.42, 1, 0.86, -0.18, c); b(-1, 0.42, -0.42, -0.8, 0.62, 0.42, c); b(0.8, 0.42, -0.42, 1, 0.62, 0.42, c); b(-0.78, 0.42, -0.17, -0.02, 0.5, 0.4, '#6d7e91', 1); b(0.02, 0.42, -0.17, 0.78, 0.5, 0.4, '#6d7e91', 1); },
  table(b, w = 0.8, d = 0.45, c = WOOD) { b(-w, 0.7, -d, w, 0.76, d, c); legs(b, w - 0.04, d - 0.04, 0.7, c, 0.07); },
  low(b) { b(-0.55, 0.32, -0.3, 0.55, 0.38, 0.3, WOOD); legs(b, 0.5, 0.26, 0.32, WOOD); b(-0.2, 0.38, -0.1, 0.1, 0.41, 0.12, '#b8493d', 1); },
  chair(b, c = '#9a744e') { b(-0.21, 0.42, -0.21, 0.21, 0.47, 0.21, c); legs(b, 0.21, 0.21, 0.42, c, 0.045); b(-0.21, 0.47, -0.21, 0.21, 0.95, -0.17, c, 1); },
  bed(b, c = '#4f6a8a') { b(-0.75, 0.1, -1, 0.75, 0.36, 1, WOOD); b(-0.73, 0.36, -0.97, 0.73, 0.54, 0.98, '#e8e4da'); b(-0.76, 0.4, -0.35, 0.76, 0.57, 1, c, 1); b(-0.75, 0.1, -1.06, 0.75, 1, -1, WOOD); b(-0.62, 0.54, -0.92, -0.08, 0.66, -0.52, '#f3f0e9', 1); b(0.08, 0.54, -0.92, 0.62, 0.66, -0.52, '#f3f0e9', 1); },
  shelf(b, h = 1.9, w = 0.5) { b(-w, 0, -0.16, w, h, -0.12, WOOD); for (const x of [-w, w - 0.04]) b(x, 0, -0.16, x + 0.04, h, 0.16, WOOD); for (let y = 0.05, k = 0; y < h; y += 0.44, k++) { b(-w, y, -0.16, w, y + 0.03, 0.16, WOOD); if (y + 0.4 < h) for (let x = -w + 0.07, j = 0; x < w - 0.14; x += 0.09, j++) if ((j * 7 + k * 5) % 9 > 1) b(x, y + 0.03, -0.1, x + 0.06, y + 0.23 + ((j * 3 + k) % 4) * 0.03, 0.09, ['#7c2f2b', '#2d5870', '#c9b27a', '#40573a', '#d8d2c4', '#493a58'][(j * 5 + k * 3) % 6], 1); } },
  tv(b) { b(-0.7, 0, -0.2, 0.7, 0.45, 0.2, DARK); b(-0.55, 0.52, -0.05, 0.55, 1.15, 0, '#0c0e12'); b(-0.12, 0.45, -0.08, 0.12, 0.53, 0.04, '#15181d', 1); },
  kitchen(b, w = 1.4) { b(-w, 0.08, -0.3, w, 0.86, 0.28, '#d9d5ca'); b(-w - 0.02, 0.86, -0.32, w + 0.02, 0.9, 0.32, '#4a4743'); b(-w, 1.45, -0.32, w - 0.7, 2.1, 0.02, '#d9d5ca'); for (let x = -w + 0.02; x < w - 0.3; x += 0.56) b(x, 0.14, 0.28, Math.min(x + 0.52, w - 0.02), 0.82, 0.3, '#ebe7dd', 1); b(-0.3, 0.9, -0.18, 0.2, 0.91, 0.18, '#aab0b5', 1); b(-0.07, 0.91, -0.24, -0.03, 1.15, -0.2, STEEL, 1); b(w - 0.6, 0.9, -0.24, w - 0.04, 0.92, 0.24, '#15171a', 1); },
  fridge(b) { b(-0.35, 0.03, -0.34, 0.35, 1.78, 0.3, '#dfe2e4'); b(-0.35, 0.03, 0.3, 0.35, 1.18, 0.35, '#eceeef', 1); b(-0.35, 1.21, 0.3, 0.35, 1.78, 0.35, '#eceeef', 1); b(-0.3, 0.75, 0.35, -0.26, 1.1, 0.38, STEEL, 1); },
  bench(b, w = 1.1) { b(-w, 0.82, -0.32, w, 0.9, 0.32, '#a07a4c'); legs(b, w, 0.3, 0.82, '#6d5233', 0.09); b(-w, 0.2, -0.3, w, 0.24, 0.3, '#8a6a42'); b(-w, 1.15, -0.34, w, 1.95, -0.31, '#c4a573'); for (const [x, c, h] of [[-0.8, '#b8493d', 0.4], [-0.55, STEEL, 0.5], [-0.3, '#d8a02c', 0.32], [0.1, STEEL, 0.45], [0.4, DARK, 0.5], [0.7, '#b8493d', 0.36]]) b(x, 1.3, -0.31, x + 0.06, 1.3 + h, -0.28, c, 1); b(-0.7, 0.9, -0.2, -0.25, 1.12, 0.05, '#b8493d', 1); b(0.3, 0.24, -0.2, 0.8, 0.55, 0.2, '#50677a', 1); },
  rack(b, w = 0.8) { for (const x of [-w, w - 0.05]) for (const z of [-0.2, 0.15]) b(x, 0, z, x + 0.05, 1.7, z + 0.05, STEEL, 1); for (const y of [0.15, 0.65, 1.15, 1.65]) b(-w, y, -0.2, w, y + 0.03, 0.2, '#9aa1a8'); [[-0.7, 0.18, 0.35, '#b98a55'], [-0.2, 0.18, 0.3, '#a87a48'], [0.3, 0.18, 0.4, '#2d5870'], [-0.6, 0.68, 0.3, '#b8493d'], [0, 0.68, 0.34, '#b98a55'], [-0.65, 1.18, 0.25, '#40573a'], [0.1, 1.18, 0.3, '#d8a02c']].forEach(([x, y, h, c]) => b(x, y, -0.16, x + 0.38, y + h, 0.16, c, 1)); },
  desk(b, screen = true) { F.table(b, 0.7, 0.35, '#a9855c'); if (screen) { b(-0.27, 0.86, -0.18, 0.27, 1.2, -0.15, '#101216', 1); b(-0.05, 0.76, -0.2, 0.05, 0.9, -0.16, '#101216', 1); b(-0.22, 0.76, 0.02, 0.2, 0.78, 0.16, '#24272c', 1); } },
  server(b) { b(-0.35, 0, -0.42, 0.35, 2, 0.42, '#1b1e22'); for (let k = 0; k < 9; k++) { b(-0.31, 0.14 + k * 0.2, 0.42, 0.31, 0.3 + k * 0.2, 0.435, '#30353b', 1); b(-0.27 + (k % 3) * 0.07, 0.2 + k * 0.2, 0.435, -0.24 + (k % 3) * 0.07, 0.23 + k * 0.2, 0.442, k % 4 ? '#3dff7a' : '#ffb13d', 1); } },
  board(b) { b(-1.5, 0.9, -0.03, 1.5, 2.1, 0, '#24402f', 1); b(-1.56, 0.84, -0.04, 1.56, 0.9, 0.05, WOOD, 1); b(-1.56, 2.1, -0.04, 1.56, 2.16, 0.02, WOOD, 1); b(-1.56, 0.84, -0.04, -1.5, 2.16, 0.02, WOOD, 1); b(1.5, 0.84, -0.04, 1.56, 2.16, 0.02, WOOD, 1); },
  counter(b, w = 1) { b(-w, 0, -0.28, w, 0.95, 0.28, '#6b4c33'); b(-w - 0.05, 0.95, -0.33, w + 0.05, 1, 0.33, '#c9c3b4'); b(-0.2, 1, -0.16, 0.22, 1.24, 0.16, '#3d434a', 1); b(-0.14, 1.24, -0.12, 0.16, 1.36, 0, '#22262b', 1); },
  goods(b, w = 0.9) { b(-w, 0, -0.22, w, 0.12, 0.22, STEEL); b(-w, 0, -0.02, w, 1.5, 0.02, '#9aa1a8'); for (const y of [0.5, 0.95, 1.4]) b(-w, y, -0.22, w, y + 0.03, 0.22, STEEL, 1); const C = ['#c43d32', '#e0a526', '#2f7d8f', '#e8e3d6', '#4d7a3c', '#7a4b8a']; for (let k = 0; k < 3; k++) for (let x = -w + 0.05, j = 0; x < w - 0.12; x += 0.15, j++) for (const s of [-1, 1]) if ((j * 5 + k * 3 + s) % 7) b(x, [0.12, 0.53, 0.98][k], s > 0 ? 0.05 : -0.18, x + 0.11, [0.12, 0.53, 0.98][k] + 0.18 + ((j + k) % 3) * 0.05, s > 0 ? 0.18 : -0.05, C[(j * 2 + k + (s > 0)) % 6], 1); },
  rug(b, w = 1.2, d = 0.8, c = '#8c4a3f') { b(-w, 0, -d, w, 0.012, d, c, 1); b(-w + 0.1, 0.012, -d + 0.1, w - 0.1, 0.016, d - 0.1, '#c7a77a', 1); b(-w + 0.18, 0.016, -d + 0.18, w - 0.18, 0.02, d - 0.18, c, 1); },
  picture(b, c = '#4a7c94') { b(-0.36, 1.35, -0.02, 0.36, 1.9, 0.015, '#2c2622', 1); b(-0.31, 1.4, 0.015, 0.31, 1.85, 0.02, c, 1); b(-0.31, 1.4, 0.02, 0.31, 1.56, 0.024, '#6d7f46', 1); },
  lamp(b, h) { b(-0.2, h - 0.07, -0.2, 0.2, h - 0.005, 0.2, 'lamp', 1); },
};

// ---------------------------------------------------------------- the kinds. Inside: floor plan of the free space; parts: walls between rooms
const S1 = 0.92, D = 'door', G = 'garage';
export const KINDS = {
  small: {
    floor: S1, ceil: 3.48, hall: '#d8d2c2',
    inside: [[28.98, 36.18, 43.02, 42.12], [28.98, 34.38, 34.02, 36.3], [37.98, 30.78, 43.02, 36.3]],
    walls: [wall('x', 43.2, 43.02, 30.6, 42.3, [[38.1, 40.25, 1.66, 2.9]]), wall('z', 30.6, 30.78, 37.8, 43.2, [[38.9, 39.95, 1.66, 2.9], [41.1, 42.2, 1.66, 2.9]]), wall('x', 37.8, 37.98, 30.6, 36.18, [[32.7, 33.75, 1.66, 2.9]]), wall('z', 36, 36.18, 34.02, 37.98, [[34.42, 35.92, S1, 3.05, D]]), wall('x', 34.2, 34.02, 34.2, 36.18), wall('z', 34.2, 34.38, 28.8, 34.2, [[30.3, 33.1, S1, 3, G]]), wall('x', 28.8, 28.98, 34.2, 42.3), wall('z', 42.3, 42.12, 28.8, 43.2, [[41.1, 42.15, 1.66, 2.9], [37.25, 39.4, 1.66, 2.9], [32.85, 34.15, S1, 2.98, D], [30.4, 31.5, 1.66, 2.9]])],
    parts: [wall('x', 34.32, 34.2, 36.18, 42.12, [[38.2, 39.8, S1, 3.02, D]]), wall('z', 36.32, 36.2, 37.98, 43.02, [[38.2, 39.7, S1, 3.02, D]])],
    stuff: [['bench', 33.78, 36.5, 3], ['rack', 29.25, 37.4, 1], ['rack', 29.25, 39.4, 1], ['sofa', 36.7, 38.6, 1], ['low', 38.1, 38.6, 1], ['rug', 38, 38.6, 1], ['tv', 40.2, 36.75, 0], ['kitchen', 41.2, 41.75, 2, 1.2], ['fridge', 39.4, 41.72, 2], ['table', 41.6, 38.9, 1], ['chair', 41.6, 40.1, 2], ['chair', 41.6, 37.7, 0], ['bed', 42.1, 33.6, 3], ['shelf', 38.2, 35.2, 1], ['desk', 40.5, 31.2, 0], ['chair', 40.5, 31.8, 2], ['picture', 36.6, 42.09, 2]],
    lamps: [[31.6, 39], [38.5, 39.3], [40.6, 33.5]], spots: [[31.6, 38], [36, 40.6], [39.2, 34.6]],
  },
  big: {
    floor: 0.27, ceil: 2.64, hall: '#cfd3cc',
    inside: [[-26.81, 11.88, -11.87, 19.24], [-15.11, 17.28, -9.17, 24.12]],
    walls: [wall('z', 19.8, 19.24, -26.99, -20.56, [[-22.56, -21.56, 0.62, 2.25], [-25.1, -24.1, 0.62, 2.25]]), wall('z', 19.44, 19.24, -20.56, -18.67, [[-20.25, -19.0, 0.27, 2.36, D]]), wall('z', 19.8, 19.24, -18.67, -15.11, [[-17.5, -16.5, 0.62, 2.25]]), wall('x', -15.29, -15.11, 19.24, 24.3, [[21.25, 24.02, 0.27, 2.2, G]]), wall('z', 11.7, 11.88, -26.99, -11.69, [[-21.95, -20.55, 1.32, 2.3], [-14.75, -13.4, 1.32, 2.3]]), wall('x', -26.99, -26.81, 11.7, 19.8), wall('x', -11.69, -11.87, 11.7, 17.28, [[12.65, 13.95, 1.98, 2.56]]), wall('z', 17.1, 17.28, -11.87, -8.99), wall('x', -8.99, -9.17, 17.1, 24.3), wall('z', 24.3, 24.12, -15.29, -8.99, [[-12.3, -11.3, 0.5, 2.1]])],
    parts: [wall('z', 19.36, 19.24, -15.11, -9.17, [[-14.7, -13.2, 0.27, 2.36, D]]), wall('x', -22.88, -23, 11.88, 19.24, [[14.8, 16.4, 0.27, 2.36, D]])],
    stuff: [['bed', -25.8, 12.95, 0], ['shelf', -26.6, 17.4, 1], ['desk', -24.4, 12.3, 0], ['chair', -24.4, 12.9, 2], ['sofa', -18.2, 13.6, 1], ['low', -16.9, 13.6, 1], ['rug', -17, 13.6, 1, 1.2, 0.9], ['tv', -15.4, 13.6, 3], ['table', -21.2, 14.4, 1], ['chair', -21.2, 15.7, 2], ['chair', -21.2, 13.1, 0], ['kitchen', -12.25, 14.6, 3, 1.3], ['fridge', -12.3, 12.35, 3], ['shelf', -17, 18.98, 2], ['bench', -10.9, 23.7, 2, 0.9], ['rack', -9.45, 20.6, 3], ['picture', -22.84, 13.2, 1, '#94614a'], ['picture', -18.4, 11.91, 0]],
    lamps: [[-25, 15.6], [-18.4, 15.8], [-12, 21.6]], spots: [[-19, 17.4], [-24.4, 16.6], [-13.6, 21.4]],
  },
  long: {
    floor: S1, ceil: 3.48, hall: '#d9cdb8',
    inside: [[-39.42, 29.88, -24.48, 37.62], [-39.42, 37.5, -27.18, 40.2], [-32.22, 40, -27.18, 43.02]],
    walls: [wall('z', 29.7, 29.88, -39.6, -24.3, [[-32.85, -31.65, 1.6, 3.1], [-29.7, -28.45, 1.6, 3.1]]), wall('x', -39.6, -39.42, 29.7, 40.38, [[38.3, 38.95, 1.25, 2.7], [34.85, 36.1, S1, 3, D], [30.1, 31.6, 1.6, 2.7]]), wall('z', 40.5, 40.2, -39.6, -32.4, [[-33.4, -32.8, 1.5, 2.95], [-34.5, -33.85, 1.5, 2.95]]), wall('x', -32.4, -32.22, 40.2, 43.2, [[41.05, 42.35, S1, 2.98, D]]), wall('z', 43.2, 43.02, -32.4, -27), wall('x', -27, -27.18, 37.8, 43.2, [[37.95, 39.1, S1, 2.98, D], [39.6, 40.8, 1.4, 2.95], [41.3, 42.5, 1.4, 2.95]]), wall('z', 37.8, 37.62, -27.18, -24.3), wall('x', -24.3, -24.48, 29.7, 37.8, [[31.7, 35.9, S1, 2.96, G]])],
    parts: [wall('x', -28.12, -28.24, 29.88, 37.62, [[35.8, 37.4, S1, 3.02, D]]), wall('z', 34.42, 34.3, -39.42, -33.2, [[-35.8, -34.2, S1, 3.02, D]]), wall('x', -33.2, -33.32, 29.88, 34.42)],
    stuff: [['bed', -38.3, 33.2, 1], ['shelf', -36, 30.15, 0], ['desk', -34.3, 30.35, 0], ['sofa', -30.6, 34.9, 2], ['low', -30.6, 33.6, 0], ['rug', -30.6, 33.5, 0], ['tv', -30.6, 30.3, 0], ['kitchen', -36.8, 39.8, 2, 1.4], ['fridge', -38.9, 39.75, 2], ['table', -30, 41.4, 0], ['chair', -31.1, 41.4, 1], ['chair', -28.9, 41.4, 3], ['bench', -25.9, 30.3, 0], ['rack', -27.75, 32.6, 1], ['rack', -27.75, 34.5, 1], ['picture', -33.16, 32, 1]],
    lamps: [[-36.4, 32], [-30.8, 32.6], [-34, 37.4], [-29.8, 41], [-26.2, 34]], spots: [[-34, 37], [-31.5, 38.6], [-26, 35.6]],
  },
  school: {
    floor: 0.55, ceil: 3.3, hall: '#dfe0d2', boards: true,
    inside: [[-4.38, -2.49, 5.07, 3.46]],
    walls: [wall('z', 3.64, 3.46, -4.55, 5.25, [[-2.9, -2.06, 1.68, 3.02], [0.08, 0.94, 1.68, 3.02]]), wall('x', 5.25, 5.07, -2.66, 3.64, [[-0.08, 1.0, 0.55, 2.72, D], [1.82, 2.68, 1.68, 3.02], [-1.77, -0.9, 1.68, 3.02]]), wall('z', -2.66, -2.49, -4.55, 5.25, [[2.98, 3.84, 1.68, 3.02], [0.0, 0.86, 1.68, 3.02], [-2.98, -2.12, 1.68, 3.02], [-4.32, -3.28, 0.55, 2.66, D]]), wall('x', -4.55, -4.38, -2.66, 3.64, [[-1.76, -0.88, 1.68, 3.02], [1.88, 2.74, 1.68, 3.02]])],
    parts: [], stuff: [['board', -4.36, 0.5, 1], ['desk', -3.1, 1.9, 1, false], ['chair', -3.7, 1.9, 1], ['shelf', 4.8, 3.0, 3, 1.5, 0.4], ...[-1.2, 0.5, 2.2].flatMap(x => [-1.5, 0.5, 2.5].flatMap(z => [['desk', x, z, 3, false], ['chair', x + 0.62, z, 3]]))],
    lamps: [[-1.6, 0.5], [2.4, 0.5]], spots: [[3.9, 0.5], [-3.6, -1]],
  },
  gas: {
    floor: 0.05, ceil: 2.32, hall: '#c9c2ad',
    inside: [[-4.98, -2.24, 1.9, 2.24]],
    walls: [wall('x', 2.06, 1.9, -2.4, 2.4, [[-0.6, 0.6, 0.0, 2.12, D], [0.92, 1.64, 0.98, 1.96], [-1.64, -0.92, 0.98, 1.96]]), wall('z', 2.4, 2.24, -5.14, 2.06), wall('z', -2.4, -2.24, -5.14, 2.06), wall('x', -5.14, -4.98, -2.4, 2.4)],
    parts: [wall('x', -3.1, -3.2, -2.24, 2.24, [[0.3, 1.7, 0.05, 2.1, D]])],
    stuff: [['counter', 0.55, -1.7, 0, 0.9], ['goods', -1.1, 1.0, 1, 0.8], ['goods', 0.4, 1.98, 2, 0.9], ['shelf', -2.0, -2.05, 0], ['fridge', -2.7, 1.86, 2], ['rack', -4.7, -1.2, 1], ['bench', -4.1, 1.9, 2, 0.7]],
    lamps: [[-0.4, 0], [-4, 0]], spots: [[-2.2, -0.6]],
  },
  garage: {
    floor: 0.05, ceil: 2.88, hall: '#c7ccd0',
    inside: [[-5.66, -0.99, 5.57, 2.46], [-5.66, -2.5, -2.13, -0.9], [2.05, -2.5, 5.57, -0.9]],
    walls: [wall('z', 2.63, 2.46, -5.83, 5.74, [[-1.0, 0.95, 0.0, 2.66, G]]), wall('x', 5.74, 5.57, -2.67, 2.63, [[1.0, 1.98, 1.04, 2.3], [-1.2, -0.4, 1.04, 2.3], [-2.2, -1.42, 1.04, 2.3]]), wall('z', -2.67, -2.5, 1.89, 5.74, [[3.12, 4.58, 1.04, 2.34]]), wall('z', -2.67, -2.5, -5.83, -1.97, [[-4.6, -3.14, 1.04, 2.34]]), wall('z', -1.17, -0.99, -2.13, 2.05, [[-0.64, 0.6, 0.0, 2.34, D]]), wall('x', 1.89, 2.05, -2.67, -0.99), wall('x', -1.97, -2.13, -2.67, -0.99), wall('x', -5.83, -5.66, -2.67, 2.63, [[-0.52, 0.46, 1.04, 2.34]])],
    parts: [wall('x', 2.17, 2.05, -0.99, 2.46, [[0.0, 1.6, 0.05, 2.5, D]]), wall('x', -2.13, -2.25, -0.99, 2.46, [[0.0, 1.6, 0.05, 2.5, D]])],
    stuff: [['server', 5.1, 2.0, 2], ['server', 4.35, 2.0, 2], ['server', 3.6, 2.0, 2], ['desk', 3.8, -2.05, 0], ['chair', 3.8, -1.4, 2], ['rack', 5.3, 0.3, 3, 0.7], ['desk', -3.8, -2.05, 0], ['chair', -3.8, -1.4, 2], ['sofa', -5.15, 1.4, 1], ['shelf', -3, 2.28, 2, 1.9, 0.6], ['rug', -4, 1.2, 1, 0.9, 0.7], ['counter', -1.35, -0.55, 0, 0.6]],
    lamps: [[-3.9, 0.3], [0, 0.8], [3.8, 0.3]], spots: [[0.6, 0.6], [4, -0.4], [-3.4, 0]],
  },
};
/** Where they stand in the Suburbs: kind, quarter turns, shift. */
export const SUBURB = [['small', 0, 0, 0], ['small', 0, -18, 0], ['small', 0, -54, -54], ['small', 1, -54, 72], ['small', 1, -54, 0], ['small', 2, 72, 54], ['small', 2, 0, 54], ['small', 2, 0, 18], ['small', 3, 0, -72], ['big', 0, 0, 0], ['big', 0, 36, -36], ['big', 0, 54, -54], ['big', 0, 36, -54], ['big', 2, 0, 36], ['long', 0, 0, 0]];

const spin = ([x, z], r) => { for (let k = 0; k < r; k++) [x, z] = [z, -x]; return [x, z]; };
/** From a kind's own drawing to the world. */
export const place = ([, r, x, z], a, b) => { const p = spin([a, b], r); return [p[0] + x, p[1] + z]; };
const rect = (h, x0, z0, x1, z1) => { const a = place(h, x0, z0), b = place(h, x1, z1); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; };
/** The path grid needs to know where there is a floor under a roof. */
export const indoors = (list, y = 0) => list.flatMap(h => [...KINDS[h[0]].inside, ...[...KINDS[h[0]].walls, ...KINDS[h[0]].parts].flatMap(w => w.holes.filter(k => k[4] !== 'window').map(([a, b, , top]) => { // and the way out through each door, under the edge of the roof
  const out = w.o + Math.sign(w.o - w.i) * (Math.abs(w.o - w.i) > 0.13 ? 2.2 : 0.3), l = Math.min(out, w.i), g = Math.max(out, w.i); return w.ax === 'x' ? [l - 0.1, a - 0.6, g + 0.1, b + 0.6, top - 0.3] : [a - 0.6, l - 0.1, b + 0.6, g + 0.1, top - 0.3]; }))].map(r => { const [x0, z0, x1, z1] = rect(h, ...r); return { x0, z0, x1, z1, y: y + (r[4] ?? KINDS[h[0]].ceil - 0.08) }; }));

/** Every doorway, so that people walk through the middle of it. */
export const doors = list => list.flatMap(h => [...KINDS[h[0]].walls, ...KINDS[h[0]].parts].flatMap(w => w.holes.filter(k => k[4] !== 'window').map(([a, b]) => { const s = Math.sign(w.o - w.i), o = w.o + s * 0.9, i = w.i - s * 0.9, m = (a + b) / 2, r = w.ax === 'x' ? rect(h, Math.min(o, i), m, Math.max(o, i), m) : rect(h, m, Math.min(o, i), m, Math.max(o, i)), ax = (w.ax === 'x') === !(h[1] % 2) ? 'x' : 'z'; return { ax, x0: r[0], z0: r[1], x1: r[2], z1: r[3], m: ax === 'x' ? r[1] : r[0] }; })));

/** What has to be cut out of the shell, in the kind's own drawing: [x0, y0, z0, x1, y1, z1]. */
function cuts(K) {
  const out = K.inside.map(([x0, z0, x1, z1]) => [x0 - 0.04, K.floor - 0.6, z0 - 0.04, x1 + 0.04, K.ceil + 0.03, z1 + 0.04]);
  for (const w of K.walls) for (const [a, b, y0, y1, t] of w.holes) { const s = Math.sign(w.o - w.i), p = w.o + s * (t === 'window' ? 0.14 : 0.26), q = w.i - s * 0.02, l = Math.min(p, q), h = Math.max(p, q), y = t === 'window' ? y0 : y0 + 0.01; out.push(w.ax === 'x' ? [l, y, a, h, y1, b] : [a, y, l, b, y1, h]); }
  return out;
}
/** Take boxes out of a mesh: triangles that cross a box are cut along its sides and only the outside pieces stay. */
export function carve(geo, M, boxes) {
  const I = geo.index, A = geo.attributes, names = Object.keys(A), size = names.map(n => A[n].itemSize), W = size.reduce((a, b) => a + b, 0), at = names.reduce((o, n, i) => (o[n] = size.slice(0, i).reduce((a, b) => a + b, 0), o), {}), p = new THREE.Vector3(), n = A.position.count, w = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { p.fromBufferAttribute(A.position, i).applyMatrix4(M); w[i * 3] = p.x; w[i * 3 + 1] = p.y; w[i * 3 + 2] = p.z; }
  const keep = [], extra = [], read = i => { const v = new Float64Array(W + 3); names.forEach((k, a) => { for (let c = 0; c < size[a]; c++) v[at[k] + c] = A[k].getComponent(i, c); }); v[W] = w[i * 3]; v[W + 1] = w[i * 3 + 1]; v[W + 2] = w[i * 3 + 2]; return v; };
  const split = (poly, ax, lim, sign) => { const inn = [], out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], s = (a[W + ax] - lim) * sign, t = (b[W + ax] - lim) * sign; (s > 0 ? out : inn).push(a); if (s > 0 !== t > 0) { const k = s / (s - t), m = a.map((v, j) => v + (b[j] - v) * k); inn.push(m); out.push(m); } } return [inn, out]; };
  for (let t = 0; t < I.count; t += 3) {
    const id = [I.getX(t), I.getX(t + 1), I.getX(t + 2)]; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const i of id) for (let c = 0; c < 3; c++) { const v = w[i * 3 + c]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; }
    let parts = null; for (const b of boxes) { if (hi[0] <= b[0] || lo[0] >= b[3] || hi[1] <= b[1] || lo[1] >= b[4] || hi[2] <= b[2] || lo[2] >= b[5]) continue; parts ||= [id.map(read)]; const next = []; for (let poly of parts) { const pieces = []; for (let c = 0; c < 6 && poly.length > 2; c++) { const ax = c % 3, [inn, out] = split(poly, ax, c < 3 ? b[ax] : b[ax + 3], c < 3 ? -1 : 1); if (out.length > 2) pieces.push(out); poly = inn; } if (poly.length > 2) next.push(...pieces); else next.push(...pieces); } parts = next; }
    if (!parts) keep.push(...id); else for (const q of parts) for (let i = 1; i < q.length - 1; i++) extra.push(q[0], q[i], q[i + 1]);
  }
  const g = new THREE.BufferGeometry(), N = n + extra.length; names.forEach((k, a) => { const s = size[a], F32 = new Float32Array(N * s), S = A[k]; for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) F32[i * s + c] = S.getComponent(i, c); extra.forEach((v, i) => { for (let c = 0; c < s; c++) F32[(n + i) * s + c] = v[at[k] + c]; }); g.setAttribute(k, new THREE.BufferAttribute(F32, s)); });
  for (let i = 0; i < extra.length; i++) keep.push(n + i); g.setIndex(keep); return g;
}
/** Every opening of these houses, as boxes in the world. */
export const openings = list => list.flatMap(h => cuts(KINDS[h[0]]).map(([x0, y0, z0, x1, y1, z1]) => { const [a, b, c, d] = rect(h, x0, z0, x1, z1); return [a, y0, b, c, y1, d]; }));
/** The same for a building that is cut once in its own space. */
export const shellCuts = kind => cuts(KINDS[kind]);

// ---------------------------------------------------------------- drawing
const FACES = [[0, 1, [1, 2], 1], [0, 0, [1, 2], -1], [1, 1, [0, 2], 1], [1, 0, [0, 2], -1], [2, 1, [0, 1], 1], [2, 0, [0, 1], -1]];
class Boxes {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  add(b, col, { skip = '', shade = null } = {}) {
    const k = new THREE.Color(col); FACES.forEach(([ax, hi, [s, t], sg], f) => { if (skip.includes('xXyYzZ'['103254'[f]])) return; const base = this.p.length / 3, v = [0, 0, 0]; v[ax] = b[ax + hi * 3];
      for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { v[s] = b[s + a * 3]; v[t] = b[t + c * 3]; this.p.push(...v); this.n.push(ax === 0 ? sg : 0, ax === 1 ? sg : 0, ax === 2 ? sg : 0); if (ax === 1) this.u.push(v[0], v[2]); else this.u.push(ax === 0 ? v[2] : v[0], v[1]); const q = shade ? shade(v[1], ax) : ax === 1 ? (sg > 0 ? 1 : 0.6) : 0.88; this.c.push(k.r * q, k.g * q, k.b * q); }
      const flip = (ax === 1) !== (sg < 0); this.i.push(...(flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map(x => x + base)); });
  }
  mesh(m) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeBoundingSphere(); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; }
}
/** Pieces of a wall around its holes: [from, to, bottom, top]. */
function panels(w, y0, y1) { const out = []; let at = w.a; for (const [a, b, lo, hi] of [...w.holes].sort((p, q) => p[0] - q[0])) { if (a > at) out.push([at, a, y0, y1]); if (lo > y0 + 0.02) out.push([a, b, y0, lo]); if (hi < y1 - 0.02) out.push([a, b, hi, y1]); at = Math.max(at, b); } if (w.b > at) out.push([at, w.b, y0, y1]); return out; }

/** Build the insides of a list of houses. tex: { plaster, planks }, y: height of the ground they stand on. */
export function furnish(W, list, tex, y = 0) {
  const paint = W.surface(tex.plaster, { vertexColors: true, name: 'inside' }), planks = W.surface(tex.planks, { vertexColors: true, name: 'planks' }), glow = W.surface(null, { color: '#fff3d6', emissive: '#ffe6b0', name: 'lamp' }); glow.emissiveIntensity = 1.6; const lamps = new Boxes(), phys = game.phys;
  for (const h of list) {
    const K = KINDS[h[0]], B = new Boxes(), P = new Boxes(), f = y + K.floor, c = y + K.ceil, solid = b => phys.staticBox((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2, (b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2), box = (x0, y0, z0, x1, y1, z1) => { const r = rect(h, x0, z0, x1, z1); return [r[0], y0, r[1], r[2], y1, r[3]]; };
    const shade = v => (v < f + 0.02 ? 0.62 : v > c - 0.05 ? 0.7 : 0.9);   // darker into the corners, like real rooms
    const lay = (w, thin, col) => { const s = Math.sign(w.o - w.i), o = thin ? w.o : w.o - s * 0.025, l = Math.min(o, w.i), g = Math.max(o, w.i), at = (a, b, p, q, L = l, H = g) => (w.ax === 'x' ? box(L, p, a, H, q, b) : box(a, p, L, b, q, H));
      for (const [a, b, p, q] of panels({ ...w, holes: w.holes.map(k => [k[0], k[1], k[2] + y, k[3] + y, k[4]]) }, f - 0.05, c)) { const bx = at(a, b, p, q); const cuts = [p, ...[f + 0.35, c - 0.35].filter(v => v > p + 0.05 && v < q - 0.05), q]; for (let i = 0; i < cuts.length - 1; i++) B.add([bx[0], cuts[i], bx[2], bx[3], cuts[i + 1], bx[5]], col, { shade, skip: (i ? 'y' : '') + (i < cuts.length - 2 ? 'Y' : '') }); solid(bx); }
      // frames round the openings, and a skirting board
      for (const [a, b, p0, p1, t] of w.holes) { const p = p0 + y, q = p1 + y, e = 0.05, L = thin ? l - 0.02 : Math.min(w.o + s * 0.03, w.i - s * 0.02), H = thin ? g + 0.02 : Math.max(w.o + s * 0.03, w.i - s * 0.02), tr = K.boards ? '#dcdad0' : t === 'garage' ? '#b9bcbd' : WHITE, bar = (...k) => B.add(at(...k), tr); bar(a - 0.02, a + e, p, q, L, H); bar(b - e, b + 0.02, p, q, L, H); bar(a, b, q - e, q + 0.02, L, H);
        if (t === 'window') { bar(a - 0.03, b + 0.03, p - 0.02, p + e, L - 0.02, H + 0.02); const m = (w.o + w.i) / 2, k = Math.max(1, Math.round((b - a) / 0.62)); for (let i = 1; i < k; i++) { const x = a + (b - a) * i / k; bar(x - 0.022, x + 0.022, p, q, m - 0.02, m + 0.02); } }
        else if (t === 'door') { // the door itself stands open against the wall inside
          const D0 = Math.min(0.9, b - a - 0.1), i = w.i - s * 0.03, L1 = Math.min(i, i - s * D0), H1 = Math.max(i, i - s * D0); if (!thin) { const x = b - a > 1.15 ? b - 0.05 : b - 0.05; B.add(at(x, x + 0.045, p + 0.02, q - 0.07, L1, H1), K.boards ? '#cfcdc2' : '#e4e1d8'); B.add(at(x - 0.05, x, p + 1, p + 1.05, i - s * D0 + s * 0.05 - 0.03, i - s * D0 + s * 0.05 + 0.03), '#c8a24a'); } }
        else B.add(at(a, b, q - 0.18, q - 0.02, Math.min(w.i, w.i - s * 0.5), Math.max(w.i, w.i - s * 0.5)), '#c4c8ca'); // a rolled-up garage door
      }
      for (const [a, b, p] of panels({ ...w, holes: w.holes.filter(k => k[2] + y < f + 0.1).map(k => [k[0], k[1], k[2] + y, k[3] + y]) }, f, f + 0.1)) if (p < f + 0.05) for (const side of thin ? [w.o + s * 0.012, w.i - s * 0.012] : [w.i - s * 0.012]) B.add(at(a, b, f, f + 0.1, side - 0.012, side + 0.012), '#d4cfc3');
    };
    for (const w of K.walls) lay({ ...w, a: w.a + 0.035, b: w.b - 0.035 }, false, K.hall); for (const w of K.parts) lay(w, true, K.hall);
    for (const r of K.inside) { const a = box(r[0] - 0.02, f - 0.14, r[1] - 0.02, r[2] + 0.02, f, r[3] + 0.02); P.add(a, '#ffffff', { skip: 'yxXzZ' }); solid(a); const t = box(r[0] - 0.02, c, r[1] - 0.02, r[2] + 0.02, c + 0.1, r[3] + 0.02); B.add(t, '#efece4', { shade: () => 0.74, skip: 'xXzZ' }); solid(t); }
    for (const w of K.walls) for (const [a, b, p0, , t] of w.holes) if (t !== 'window') { const s = Math.sign(w.o - w.i), o = w.o + s * 0.27, l = Math.min(o, w.i), g = Math.max(o, w.i), b2 = w.ax === 'x' ? box(l, f - 0.14, a, g, f, b) : box(a, f - 0.14, l, b, f, g); P.add(b2, '#d8d2c6', { skip: 'y' }); solid(b2); void p0; }  // the doorstep
    for (const [n, x, z, r, ...o] of K.stuff) { const put = (x0, y0, z0, x1, y1, z1, col, soft) => { const b = box(x0, y0, z0, x1, y1, z1); B.add(b, col); if (!soft && y1 - y0 > 0.02) solid(b); }; F[n](turn(put, x, z, r, f), ...o); }
    for (const [x, z] of K.lamps) F.lamp(turn((x0, y0, z0, x1, y1, z1) => lamps.add(box(x0, y0, z0, x1, y1, z1), '#ffffff'), x, z, 0), c);
    W.put(B.mesh(paint)); const fl = P.mesh(planks); fl.castShadow = false; W.put(fl);
  }
  W.put(lamps.mesh(glow)).castShadow = false;
}
/** Concrete steps up to a raised garden: [x, z] on its edge, and the direction down to the street. */
export function steps(W, tex, list, h = 0.9) {
  const B = new Boxes(); for (const [x, z, dx, dz] of list) for (let k = 0; k < 3; k++) { const y = h * (3 - k) / 4, near = k * 0.36 - 0.02, far = (k + 1) * 0.36, w = 1.3, b = dx ? [Math.min(x + dx * near, x + dx * far), 0, z - w, Math.max(x + dx * near, x + dx * far), y, z + w] : [x - w, 0, Math.min(z + dz * near, z + dz * far), x + w, y, Math.max(z + dz * near, z + dz * far)]; B.add(b, '#b3b1aa', { skip: 'y' }); game.phys.staticBox((b[0] + b[3]) / 2, y / 2, (b[2] + b[5]) / 2, (b[3] - b[0]) / 2, y / 2, (b[5] - b[2]) / 2); }
  W.put(B.mesh(W.surface(tex.plaster, { vertexColors: true, name: 'inside' })));
}
/** Good places for somebody to stand inside. */
export const insideSpots = list => list.flatMap((h, i) => KINDS[h[0]].spots.map((p, k) => { const [x, z] = place(h, ...p); return { x, z, i, k, top: KINDS[h[0]].ceil - 0.1 }; }));
