// What the monitor on the desk shows, drawn on a 2D canvas: the board's own screens, the benchmark and a small copy of the
// desktop. The laptop's screen uses the same small copy.
import { DISPLAY } from './textures.js';
import { iconUrl, glyphUrl } from './pcicons.js';
const W = 1024, H = 576, F = 'Barlow, sans-serif', MONO = '"Cascadia Mono", Consolas, "Courier New", monospace', GREY = '#9ba3ad';
export const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
const tx = (s, x, y, z, c = '#fff', a = 'left', f = F, w = 600) => { g.font = `${w} ${z}px ${f}`; g.fillStyle = c; g.textAlign = a; g.fillText(s, x, y); return g.measureText(s).width; };
const box = (x, y, w, h, r, c, q = g) => { q.fillStyle = c; q.beginPath(); q.roundRect(x, y, w, h, r); q.fill(); };
const clock = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

let scene = { name: 'off', t0: 0 }, hist = [], tint = '#ffc33d', drawn = '', fresh = 0;
export const show = (name, o = {}) => { scene = { name, t0: performance.now(), ...o }; hist = []; drawn = ''; }, showing = () => scene.name;
export const accent = c => { tint = c; drawn = ''; };

/* Pictures. Each is fetched once; a screen that is standing still is drawn again when one arrives. */
const pics = {}, img = u => { if (!u) return null; if (!pics[u]) { const i = pics[u] = new Image(); i.onload = () => { i.ok = 1; fresh++; i.told?.(); }; i.src = u; } return pics[u].ok ? pics[u] : null; };
const here = u => new URL(u, new URL('../', import.meta.url)).href;
let wall = ''; export const paper = n => { wall = here(`img/wall/${n}.webp`); img(wall); drawn = ''; };   // the room's own picture, while nobody uses the PC
const cover = (q, w, h, im) => { const k = Math.max(w / im.width, h / im.height); q.drawImage(im, (w - im.width * k) / 2, (h - im.height * k) / 2, im.width * k, im.height * k); };

/* A small copy of a desktop. L comes from glance() in os.js */
export function desktop(q, w, h, L, again) {
  const k = w / 1440, bar = 48 * k, D = h - bar, im = u => { const i = img(u); if (!i && again) pics[u].told = again; return i; }, pic = (u, x, y, s) => { const i = im(u); if (i) q.drawImage(i, x, y, s, s); }, tw = (s, x, y, z, c, a = 'left', wt = 400) => { q.font = `${wt} ${z * k}px "Segoe UI", ${F}`; q.fillStyle = c; q.textAlign = a; q.fillText(s, x, y); };
  q.save(); q.textBaseline = 'alphabetic'; const p = im(here(L.wall)); q.fillStyle = '#10141c'; q.fillRect(0, 0, w, h); if (p) cover(q, w, D, p);
  const cw = (L.size + 38) * k, ch = (L.size + 52) * k, s = L.size * k, rows = Math.max(1, Math.floor((D - 12 * k) / ch));
  L.items.forEach((it, i) => { const x = 6 * k + Math.floor(i / rows) * cw, y = 8 * k + (i % rows) * ch; pic(iconUrl(it.i), x + (cw - s) / 2, y + 7 * k, s); q.shadowColor = '#000c'; q.shadowBlur = 4 * k; wrap(q, it.n, cw - 6 * k, 12.5 * k).forEach((t, j) => tw(t, x + cw / 2, y + s + 23 * k + j * 15.5 * k, 12.5, '#fff', 'center')); q.shadowBlur = 0; });
  const G = q.createLinearGradient(0, 0, w, 0); [[0, '#262626'], [.6, '#222'], [.75, '#291d1f'], [1, '#232323']].forEach(([a, c]) => G.addColorStop(a, c)); q.fillStyle = G; q.fillRect(0, D, w, bar); q.fillStyle = '#424242'; q.fillRect(0, D, w, k);
  const m = D + bar / 2, at = (u, x, z) => pic(u, x * k - z * k / 2, m - z * k / 2, z * k), n = L.pins.length, x0 = 720 - (48 + 244 + 47 * (n + 1)) / 2; at(iconUrl('sun'), 30, 26); tw('10°C', 52 * k, m - 3 * k, 12, '#fff'); tw('Mostly cloudy', 52 * k, m + 13 * k, 12, '#d0d0d0');
  at(iconUrl('start'), x0 + 24, 26); box((x0 + 52) * k, m - 17 * k, 234 * k, 34 * k, 17 * k, '#3a3a3a', q); at(glyphUrl('find', '#ddd'), x0 + 72, 17); tw('Search', (x0 + 90) * k, m + 5 * k, 14, '#e2e2e2'); at(iconUrl('view'), x0 + 316, 24); L.pins.forEach((i, j) => at(iconUrl(i), x0 + 363 + j * 47, 25));
  at(glyphUrl('u', '#fff'), 1170, 15); at(iconUrl('cloud'), 1201, 19); tw('ENG', 1234 * k, m - 3 * k, 12, '#fff', 'center'); tw(L.lang, 1234 * k, m + 13 * k, 12, '#fff', 'center'); at(glyphUrl('net', '#fff'), 1273, 17); at(glyphUrl('sound', '#fff'), 1298, 17); tw(clock(), 1396 * k, m - 3 * k, 12, '#fff', 'right'); tw(new Date().toLocaleDateString('en-GB'), 1396 * k, m + 13 * k, 12, '#fff', 'right');
  if (L.note) { q.translate(1282 * k, 206 * k); q.rotate(.026); q.shadowColor = '#0007'; q.shadowBlur = 22 * k; q.shadowOffsetY = 8 * k; q.fillStyle = '#fbe77f'; q.fillRect(-134 * k, -183 * k, 268 * k, 366 * k); q.shadowColor = 'transparent'; q.fillStyle = '#e9dcae'; q.fillRect(-42 * k, -194 * k, 84 * k, 22 * k); tw(L.note[0], -115 * k, -146 * k, 17, '#3a3210', 'left', 700); L.note.slice(1).forEach((t, i) => { const y = (-116 + i * 50) * k; q.strokeStyle = '#8a7a35'; q.lineWidth = 1.4 * k; q.strokeRect(-115 * k, y - 12 * k, 17 * k, 17 * k); wrap(q, t, 188 * k, 15 * k).forEach((s2, j) => tw(s2, -88 * k, y + (2 + j * 19) * k, 15, '#3a3210', 'left', 500)); }); }
  q.restore();
}
function wrap(q, s, w, z) { q.font = `400 ${z}px "Segoe UI", ${F}`; const L = ['']; for (const t of s.split(' ')) { const a = (L.at(-1) + ' ' + t).trim(); if (q.measureText(a).width > w && L.at(-1)) L.push(t); else L[L.length - 1] = a; } return L.slice(0, 2); }

/* The board's own screens */
const ground = (a = '#0f1217', b = '#07080b') => { const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, a); s.addColorStop(1, b); g.fillStyle = s; g.fillRect(0, 0, W, H); };
const dot = (x, y, ok) => { g.fillStyle = ok ? '#3fb972' : '#ef5a4c'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.lineCap = g.lineJoin = 'round'; g.beginPath(); if (ok) { g.moveTo(x - 4.6, y + .4); g.lineTo(x - 1.2, y + 3.8); g.lineTo(x + 4.8, y - 3.4); } else { g.moveTo(x - 3.6, y - 3.6); g.lineTo(x + 3.6, y + 3.6); g.moveTo(x + 3.6, y - 3.6); g.lineTo(x - 3.6, y + 3.6); } g.stroke(); };
const pale = {};
const SCENES = {
  off() { g.fillStyle = '#050607'; g.fillRect(0, 0, W, H); },
  idle() {
    const w = img(wall); if (w) cover(g, W, H, w); else ground();
    // White figures on a dark picture, dark ones on a pale picture
    if (w && !(wall in pale)) { const c = document.createElement('canvas'); c.width = 12; c.height = 5; const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(w, w.naturalWidth * .77, w.naturalHeight * .05, w.naturalWidth * .19, w.naturalHeight * .14, 0, 0, 12, 5); const p = q.getImageData(0, 0, 12, 5).data; let s = 0; for (let i = 0; i < p.length; i += 4) s += p[i] * .3 + p[i + 1] * .6 + p[i + 2] * .1; pale[wall] = s / 60 > 186; }
    const ink = w && pale[wall]; g.shadowColor = ink ? '#fffa' : '#0009'; g.shadowBlur = ink ? 10 : 18; tx(clock(), W - 46, 98, 78, ink ? '#191b20' : '#fff', 'right', DISPLAY); tx(new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), W - 46, 130, 21, ink ? '#191b20d0' : '#ffffffe0', 'right', F, 500); g.shadowBlur = 0;
  },
  post(s, t) {
    const n = Math.min(s.lines.length, Math.floor(t * 4)); ground(); tx(s.maker, 50, 92, 62, '#fff', 'left', DISPLAY, 700); tx('Start-up check', W - 50, 88, 27, GREY, 'right', F, 500); g.fillStyle = '#ffffff1f'; g.fillRect(50, 116, W - 100, 3); g.fillStyle = tint; g.fillRect(50, 116, (W - 100) * n / s.total, 3);
    s.lines.slice(0, n).forEach(([a, b, bad], i) => { const y = 166 + i * 42; dot(62, y - 8, !bad); tx(a, 90, y, 25, GREY, 'left', F, 500); tx(b, 330, y, 25, bad ? '#ff8d80' : '#fff', 'left', F, 600); });
    if (s.title && t * 4 > s.lines.length) { g.fillStyle = '#b3261e'; g.fillRect(0, H - 116, W, 116); tx(s.title, 50, H - 64, 40, '#fff', 'left', DISPLAY); tx(s.why, 50, H - 26, 24, '#fff', 'left', F, 500); }
  },
  nosig(s, t) { g.fillStyle = '#030304'; g.fillRect(0, 0, W, H); const x = 512 + Math.sin(t * .7) * 170, y = 288 + Math.cos(t * .5) * 130; box(x - 190, y - 56, 380, 112, 14, '#1b1f26'); g.strokeStyle = '#ffffff24'; g.lineWidth = 1.5; g.stroke(); g.strokeStyle = GREY; g.lineWidth = 3.4; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - 162, y - 15); g.lineTo(x - 102, y - 15); g.lineTo(x - 102, y + 2); g.lineTo(x - 113, y + 14); g.lineTo(x - 151, y + 14); g.lineTo(x - 162, y + 2); g.closePath(); g.moveTo(x - 146, y - 2); g.lineTo(x - 118, y - 2); g.stroke(); tx('No signal', x - 76, y + 2, 36); tx('HDMI 1', x - 76, y + 32, 21, GREY, 'left', F, 500); },
  bios(s) {
    ground('#12161d', '#0a0c10'); g.fillStyle = '#1a1f28'; g.fillRect(0, 0, W, 78); g.fillStyle = tint; g.fillRect(0, 78, W, 3); const w = tx(s.maker, 40, 54, 42, '#fff', 'left', DISPLAY, 700); tx('Setup', 40 + w + 16, 52, 28, GREY, 'left', F, 500); tx(clock(), W - 40, 52, 30, '#fff', 'right');
    s.rows.forEach(([a, b, k], i) => { const y = 104 + i * 72; box(40, y, W - 80, 62, 8, k ? '#ffffff17' : '#ffffff0c'); if (k) box(40, y, 6, 62, 3, k === 2 ? '#3fb972' : k === 3 ? '#ffb454' : tint); tx(a, 68, y + 40, 26, GREY, 'left', F, 500); tx(b, W - 66, y + 40, 26, k === 3 ? '#ffc27a' : '#fff', 'right'); });
    tx('Processor 34 °C', 40, H - 34, 23, GREY, 'left', F, 500); tx('Fans 620 rpm', 270, H - 34, 23, GREY, 'left', F, 500); tx(s.board, W - 40, H - 34, 23, GREY, 'right', F, 500);
  },
  // Starting from the stick, and the setup while something else is being looked at
  usb(s, t) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); [...s.lines, '', 'Press any key to boot from USB' + '.'.repeat(Math.floor(t * 1.1) % 6)].forEach((l, i) => tx(l, 26, 42 + i * 29, 20, '#dadada', 'left', MONO, 400)); },
  setup(s, t) {
    g.fillStyle = '#0b2350'; g.fillRect(0, 0, W, H); for (const [x, y, r, c] of [[860, 60, 540, '#2f7bd6'], [110, 550, 470, '#6a3fc0']]) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c + '00'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    g.shadowColor = '#0009'; g.shadowBlur = 50; g.shadowOffsetY = 18; box(220, 66, 584, 434, 8, '#fbfbfb'); g.shadowColor = 'transparent'; g.shadowOffsetY = g.shadowBlur = 0; const i = img(iconUrl('start')); if (i) g.drawImage(i, 234, 78, 14, 14); tx('Windoze 11 Setup', 256, 90, 13, '#1a1a1a', 'left', F, 500); for (let k = 0; k < 6; k++) { const a = t * 3.4 - k * .38; g.fillStyle = '#1a5fc4'; g.beginPath(); g.arc(512 + Math.cos(a) * 26, 280 + Math.sin(a) * 26, 4, 0, 7); g.fill(); }
  },
  win(s) { desktop(g, W, H, s.look); },
  desk(s) {
    desktop(g, W, H, s.look); g.shadowColor = '#000a'; g.shadowBlur = 44; g.shadowOffsetY = 16; box(292, 96, 440, 306, 9, '#20242b'); g.shadowColor = 'transparent'; g.shadowOffsetY = g.shadowBlur = 0; tx('Lantern benchmark', 314, 128, 17, GREY, 'left', F, 500); tx(s.score.toLocaleString('en-GB'), 512, 262, 104, '#fff', 'center', DISPLAY); tx('points', 512, 302, 25, GREY, 'center', F, 500); box(352, 342, 320, 8, 4, '#ffffff1f'); box(352, 342, 320 * Math.min(1, s.score / 20000), 8, 4, tint);
  },
  bench(s, t) {
    const f = Math.max(1, s.fps * (1 + .08 * Math.sin(t * 3.1) + .04 * Math.sin(t * 7.7))), step = 1 / Math.min(f, 60); valley(Math.floor(t / step) * step); hist.push(f); if (hist.length > 150) hist.shift();
    box(24, 24, 270, 158, 12, '#0b0d11c4'); const w = tx(String(Math.round(f)), 44, 98, 80, '#fff', 'left', DISPLAY); tx('fps', 54 + w, 98, 30, GREY, 'left', F, 500); const k = Math.min(1, t / 6); tx(`Processor ${Math.round(28 + (s.cpuT - 28) * k)} °C`, 44, 134, 22, '#e6e8eb', 'left', F, 500); tx(`Graphics ${Math.round(28 + (s.gpuT - 28) * k)} °C`, 44, 163, 22, '#e6e8eb', 'left', F, 500);
    box(W - 350, 24, 326, 128, 12, '#0b0d11c4'); tx('Cinder Vale benchmark', W - 332, 56, 21, '#e6e8eb', 'left', F, 500); g.strokeStyle = tint; g.lineWidth = 2.6; g.lineJoin = 'round'; g.beginPath(); hist.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](W - 336 + i * 2, 108 - (v / s.fps - 1) * 210)); g.stroke(); g.fillStyle = '#0b0d11c4'; g.fillRect(0, H - 9, W, 9); g.fillStyle = tint; g.fillRect(0, H - 9, W * Math.min(1, t / s.dur), 9);
  },
};
SCENES.fail = SCENES.post;

/* The benchmark's picture: a ride through a burning valley, in layers that move at different speeds */
const ridge = (u, i) => Math.sin(u * .0061 + i * 2.1) * .5 + Math.sin(u * .0137 + i * 5.3) * .28 + Math.sin(u * .031 + i) * .13 + Math.sin(u * .083 + i * 3) * .05;
const HILLS = [['#c9614a', 356, 62, 9], ['#a2434a', 392, 66, 17], ['#733049', 428, 58, 34], ['#45203f', 470, 46, 70], ['#23122a', 512, 34, 140], ['#0d0713', 556, 20, 260]];
function valley(t) {
  const s = g.createLinearGradient(0, 0, 0, 420); [[0, '#2b1440'], [.32, '#7a2c55'], [.62, '#e0663f'], [.86, '#ffb35c'], [1, '#ffe0a0']].forEach(([a, c]) => s.addColorStop(a, c)); g.fillStyle = s; g.fillRect(0, 0, W, H);
  const q = g.createRadialGradient(700, 300, 20, 700, 300, 430); q.addColorStop(0, '#fff0c8f0'); q.addColorStop(.16, '#ffd58a90'); q.addColorStop(1, '#ff9a5a00'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = '#fff6da'; g.beginPath(); g.arc(700, 300, 46, 0, 7); g.fill();
  for (let i = 0; i < 9; i++) { const x = ((i * 233 - t * (5 + i % 3 * 3)) % 1400 + 1400) % 1400 - 190, y = 78 + (i * 67) % 190; g.fillStyle = i % 2 ? '#ffc48a33' : '#5a1f4a40'; g.beginPath(); g.ellipse(x, y, 130 + i * 9, 5 + i % 4 * 3, 0, 0, 7); g.fill(); }
  HILLS.forEach(([c, y, a, v], i) => {
    const top = x => y - ridge(x + t * v, i) * a; g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, top(x)); g.lineTo(W, H); g.fill();
    if (i > 1 && i < 5) { g.beginPath(); const gap = [0, 0, 26, 44, 96][i], z = [0, 0, 15, 30, 74][i], first = Math.floor(t * v / gap); for (let j = first - 2; j < first + W / gap + 3; j++) { const r = Math.abs(Math.sin(j * 91.7)) , x = j * gap - t * v + r * gap * .6, h = z * (.55 + r * .8), b = top(x) + 5; if (r < .22) continue; for (let l = 0; l < 3; l++) { const o = h * (.24 - l * .06); g.moveTo(x - o, b - l * h * .26); g.lineTo(x, b - h * (.52 + l * .24)); g.lineTo(x + o, b - l * h * .26); } } g.fill(); }
    if (i < 4) { const m = g.createLinearGradient(0, y - 10, 0, y + 80); m.addColorStop(0, '#ffb06a00'); m.addColorStop(1, ['#ffb06a59', '#f2885a4d', '#c55a5640', '#8a385438'][i]); g.fillStyle = m; g.fillRect(0, y - 10, W, 90); }
  });
  for (let i = 0; i < 64; i++) { const d = i % 4, x = ((i * 197 - t * (70 + d * 46)) % W + W) % W, y = ((i * 131 - t * (26 + d * 12) + Math.sin(t * 1.6 + i) * 12) % H + H) % H; g.fillStyle = `rgba(255,${176 + i % 60},96,${.3 + .55 * Math.abs(Math.sin(t * 2.2 + i))})`; g.beginPath(); g.arc(x, y, 1 + d * .7, 0, 7); g.fill(); }
}

/* Draws the picture if it has changed. Screens that stand still are drawn once a minute. True when there is a new picture. */
const STILL = { off: 1, idle: 1, win: 1, desk: 1, bios: 1 };
export function draw(now) {
  const k = STILL[scene.name] ? `${scene.name}${fresh}${scene.name === 'off' ? '' : clock()}` : ''; if (k && k === drawn) return false; drawn = k; g.textBaseline = 'alphabetic'; g.shadowBlur = 0; SCENES[scene.name](scene, Math.max(0, now - scene.t0) / 1000); return true;
}
