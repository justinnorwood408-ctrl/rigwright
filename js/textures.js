// Every surface in the game is painted here at load. No image files.
import * as THREE from 'three';
const T = {}, memo = (k, f) => T[k] ??= f();
export const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif';
let seed = 7; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const reseed = s => { seed = s; };

export function paint(w, h, draw, { srgb = true, rep } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
}
function pixels(w, h, f, o) {
  return paint(w, h, g => { const d = g.createImageData(w, h); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const v = f(x, y); d.data[i] = v[0]; d.data[i + 1] = v[1]; d.data[i + 2] = v[2]; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }, o);
}
// Tileable value noise
const G = Array.from({ length: 65536 }, rnd);
const vn = (x, y, px, py) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), q = (i, j) => G[((((j % py) + py) % py) * 257 + (((i % px) + px) % px) * 31) & 65535]; return (q(a, b) * (1 - s) + q(a + 1, b) * s) * (1 - t) + (q(a, b + 1) * (1 - s) + q(a + 1, b + 1) * s) * t; };
// Turns a height function into a normal map
const normals = (w, h, f, k, rep) => pixels(w, h, (x, y) => { const X = (f((x + 1) % w, y) - f((x + w - 1) % w, y)) * k, Y = (f(x, (y + 1) % h) - f(x, (y + h - 1) % h)) * k, l = Math.hypot(X, Y, 1); return [127 - X / l * 127, 127 + Y / l * 127, 127 + 127 / l]; }, { srgb: false, rep });

const grain = (x, y) => { const warp = vn(x / 128, y / 32, 8, 16) * 5 + vn(x / 256, y / 90, 4, 6) * 7; return { ring: .5 + .5 * Math.sin((y / 11 + warp) * 1.6), fine: vn(x / 40, y / 1.3, 26, 400), pore: vn(x / 18, y / 1.7, 57, 300) }; };
export const wood = () => memo('wood', () => pixels(1024, 512, (x, y) => {
  const plank = Math.floor(y / 128), Y = y + plank * 517, o = plank * 211, g = grain(x + o, Y), edge = y % 128 < 2 ? .35 : 1;
  const v = (.62 + g.ring * .2 + g.fine * .24 + (plank * 37 % 5) * .035) * (g.pore > .8 ? .72 : 1) * edge; return [128 * v, 78 * v, 47 * v];
}, { rep: [2.2, 1.4] }));
export const woodN = () => memo('woodN', () => normals(1024, 512, (x, y) => (y % 128 < 2 ? -1.4 : 0) + vn(x / 18, y / 1.7, 57, 300) * .5, .7, [2.2, 1.4]));
export const slat = () => memo('slat', () => pixels(128, 1024, (x, y) => { const g = grain(y, x * 1.2 + 90), v = .75 + g.ring * .25 + g.fine * .3; return [138 * v, 82 * v, 48 * v]; }));
// Brushed metal: long streaks along x
export const brushN = () => memo('brushN', () => normals(256, 256, (x, y) => vn(x / 64, y, 4, 256), .5, [1, 1]));
export const brushR = () => memo('brushR', () => pixels(256, 256, (x, y) => { const v = 120 + vn(x / 50, y, 5, 256) * 110; return [v, v, v]; }, { srgb: false, rep: [1, 1] }));
export const powderN = () => memo('powderN', () => normals(256, 256, (x, y) => vn(x / 2.2, y / 2.2, 116, 116) + vn(x / 5, y / 5, 51, 51), .28, [3, 3]));
export const plaster = () => memo('plaster', () => normals(256, 256, (x, y) => vn(x / 9, y / 9, 28, 28) * 2 + vn(x / 3, y / 3, 85, 85), .35, [6, 3]));
// Perforated steel, hex pitch
export const holes = () => memo('holes', () => paint(256, 256, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.fillStyle = '#000'; for (let r = 0; r < 17; r++) for (let c = -1; c < 17; c++) { g.beginPath(); g.arc(c * 16 + (r % 2 ? 8 : 0) + 4, r * 16, 5.6, 0, 7); g.fill(); } }, { srgb: false, rep: [1, 1] }));
// Perforated fronts copied from real case styles: triangles, fine mesh
export const tri = () => memo('tri', () => paint(256, 256, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.fillStyle = '#000'; const s = 32; for (let r = 0; r < 8; r++) for (let c = -1; c < 9; c++) for (const up of [0, 1]) { const x = c * s + (r % 2 ? s / 2 : 0) + (up ? s / 2 : 0), y = r * s, q = 4.5; g.beginPath(); if (up) { g.moveTo(x + s / 2, y + q + 2); g.lineTo(x + s - q - 1, y + s - q); g.lineTo(x + q + 1, y + s - q); } else { g.moveTo(x + s / 2, y + s - q - 2); g.lineTo(x + s - q - 1, y + q); g.lineTo(x + q + 1, y + q); } g.fill(); } }, { srgb: false, rep: [1, 1] }));
export const fine = () => memo('fine', () => paint(256, 256, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.fillStyle = '#000'; for (let r = 0; r < 17; r++) for (let c = -1; c < 17; c++) { g.beginPath(); g.arc(c * 16 + (r % 2 ? 8 : 0) + 4, r * 16, 4.6, 0, 7); g.fill(); } }, { srgb: false, rep: [1, 1] }));
export const pegboard = () => memo('peg', () => paint(256, 256, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); for (const x of [64, 192]) for (const y of [64, 192]) { const r = g.createRadialGradient(x, y + 3, 6, x, y, 15); r.addColorStop(0, '#0a0d0e'); r.addColorStop(.72, '#11181a'); r.addColorStop(.8, '#fff'); g.fillStyle = r; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); } }, { rep: [13, 7] }));

export const mat = () => memo('mat', () => paint(1024, 768, (g, w, h) => {
  g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * .06})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
  g.strokeStyle = 'rgba(255,255,255,.75)'; for (let x = 40; x < w - 30; x += 24) { g.lineWidth = (x - 40) % 120 ? .7 : 2; g.beginPath(); g.moveTo(x, 40); g.lineTo(x, h - 40); g.stroke(); } for (let y = 40; y < h - 30; y += 24) { g.lineWidth = (y - 40) % 120 ? .7 : 2; g.beginPath(); g.moveTo(40, y); g.lineTo(w - 40, y); g.stroke(); }
  g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeRect(28, 28, w - 56, h - 56); g.fillStyle = '#fff'; g.font = `600 30px ${DISPLAY}`; g.fillText('Rigwright bench mat, A2', 52, h - 52);
}));

export function pcb(base, acc, name, w = 1024, h = 1024) {
  return memo('pcb' + base + name, () => paint(w, h, g => {
    reseed(name.length * 977 + 13); g.fillStyle = base; g.fillRect(0, 0, w, h); const light = parseInt(base.slice(1, 3), 16) > 128;
    const tr = light ? 'rgba(90,105,110,.28)' : 'rgba(255,255,255,.065)'; g.lineCap = 'round';
    for (let i = 0; i < 150; i++) { let x = rnd() * w, y = rnd() * h; const n = 2 + rnd() * 6 | 0; let d = (rnd() * 8 | 0) * Math.PI / 4; g.strokeStyle = tr; g.lineWidth = 1.5 + rnd() * 1.6;
      const seg = Array.from({ length: 4 }, () => { d += (rnd() < .5 ? -1 : 1) * Math.PI / 4; return [d, 30 + rnd() * 130]; });
      for (let k = 0; k < n; k++) { let X = x + k * 6, Y = y + k * 2; g.beginPath(); g.moveTo(X, Y); for (const [a, l] of seg) { X += Math.cos(a) * l; Y += Math.sin(a) * l; g.lineTo(X, Y); } g.stroke(); g.fillStyle = light ? '#b79a55' : 'rgba(190,170,120,.38)'; g.beginPath(); g.arc(X, Y, 2.8, 0, 7); g.fill(); } }
    for (let i = 0; i < 260; i++) { const x = rnd() * w, y = rnd() * h, v = rnd() < .5; g.fillStyle = '#bfb9a8'; g.fillRect(x, y, v ? 6 : 13, v ? 13 : 6); g.fillStyle = rnd() < .5 ? '#6d4e33' : '#1b1b1b'; g.fillRect(x + (v ? 0 : 3), y + (v ? 3 : 0), v ? 6 : 7, v ? 7 : 6); }
    for (let i = 0; i < 16; i++) { const x = rnd() * w * .9, y = rnd() * h * .9, s = 20 + rnd() * 26; g.fillStyle = '#c8c4b8'; g.fillRect(x - 3, y + 3, s + 6, s - 6); g.fillStyle = '#17181a'; g.fillRect(x, y, s, s); g.fillStyle = '#777'; g.fillRect(x + 4, y + 5, s * .5, 2); }
    g.strokeStyle = acc; g.globalAlpha = .55; g.lineWidth = 3; g.beginPath(); g.moveTo(w * .06, h * .97); g.lineTo(w * .06, h * .72); g.lineTo(w * .2, h * .6); g.stroke(); g.globalAlpha = 1;
    g.fillStyle = acc; g.font = `600 46px ${DISPLAY}`; g.fillText(name, w * .08, h * .965);
  }));
}
// A printed or engraved label: background, then lines [text, size, x, y, colour, align]
export const label = (key, w, h, bg, lines, extra) => memo('lb' + key, () => paint(w, h, g => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } extra?.(g, w, h); for (const [s, z, x, y, c, a] of lines) { g.font = `700 ${z}px ${DISPLAY}`; g.fillStyle = c; g.textAlign = a || 'left'; g.fillText(s, x * w, y * h, a ? w * .96 : w * (.98 - x)); } }));
export function dandelion(g, x, y, r, c) { g.strokeStyle = g.fillStyle = c; g.lineWidth = Math.max(1, r * .05); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, q = i % 2 ? .72 : 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * q, y + Math.sin(a) * r * q); g.stroke(); g.beginPath(); g.arc(x + Math.cos(a) * r * q, y + Math.sin(a) * r * q, r * .085, 0, 7); g.fill(); } g.beginPath(); g.arc(x, y, r * .16, 0, 7); g.fill(); }
export const poster = () => memo('poster', () => paint(512, 720, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#f2b445'); s.addColorStop(.6, '#e2572b'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#ffe9b8'; g.beginPath(); g.arc(w * .62, h * .42, 92, 0, 7); g.fill();
  [['#b93a22', .52, 60], ['#7a2323', .63, 80], ['#3d1724', .76, 60]].forEach(([c, y, a], i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * y - Math.abs(Math.sin(x / (70 + i * 23) + i * 2)) * a - Math.sin(x / 19 + i) * 6); g.lineTo(w, h); g.fill(); });
  g.fillStyle = '#fff3d6'; g.font = `700 104px ${DISPLAY}`; g.fillText('Cinder', 36, 118); g.fillText('Vale', 36, 208);
}));
export const box = (a, b, t) => memo('box' + t, () => paint(384, 256, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.beginPath(); g.moveTo(w * .5, h); g.lineTo(w * .85, 0); g.lineTo(w, 0); g.lineTo(w, h); g.fill(); g.fillStyle = '#fff'; g.font = `700 74px ${DISPLAY}`; g.fillText(t, 22, 84, 340); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(24, 200, 90, 5); g.fillRect(24, 214, 60, 5); }));
export const blob = () => memo('blob', () => paint(256, 256, (g, w) => { const r = g.createRadialGradient(128, 128, 10, 128, 128, 126); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }));
