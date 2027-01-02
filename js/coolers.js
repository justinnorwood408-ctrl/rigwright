// Processor coolers. Origin on top of the processor, z out towards the glass, x towards the front of the case.
import * as THREE from 'three';
import { P, V, mk, Std, M, glow, add, bx, cyl, ball, pl, ring, tube, extr, turn, rect, live, bake, many } from './kit.js';
import { fan } from './fans.js';
import { rep } from './surf.js';
import * as X from './textures.js';

const flat = (pts, n = 64) => { const g = turn(pts, n); g.rotateX(P / 2); return g; }, alu = () => M.smooth('#d3d6d9', .27);
/* A stack of thin fins with saw-tooth edges, each one a separate sheet */
function fins(g, { x, w, L, z0, z1, gap = .025, notch = .05 }) {
  const s = new THREE.Shape(), n = 11, e = [], a = w / 2, h = L / 2, tooth = .014; for (let i = 0; i <= n; i++) { const y = -h + .06 + (L - .12) * i / n, mid = Math.abs(y) < L * .16 ? notch : 0; e.push([a - mid - (i % 2 ? tooth : 0), y]); }
  s.moveTo(-a + .03, -h); s.lineTo(a - .03, -h); e.forEach(p => s.lineTo(...p)); s.lineTo(a - .03, h); s.lineTo(-a + .03, h); [...e].reverse().forEach(([q, y]) => s.lineTo(-q, y)); s.closePath();
  const k = Math.floor((z1 - z0) / gap), geo = new THREE.ExtrudeGeometry(s, { depth: .006, bevelEnabled: false }); many(g, geo, alu(), Array.from({ length: k }, (_, i) => [x, 0, z0 + i * gap]));
  add(g, bx(w - notch * 2 - .05, L * .95, z1 - z0 - .03, 0), M.plastic('#1b1c1d', .9), x, 0, (z0 + z1) / 2 - .01);   // the dark you see between fins
  for (const y of [-h, h]) for (const q of [-.28, .28]) add(g, bx(.055, .006, z1 - z0 - .01, 0), alu(), x + q * w, y, (z0 + z1) / 2);
  return geo;
}
// The finished sheet on top: thicker, printed, with the ends of the heat pipes standing through it
function topFin(g, geo, x, z, name, w) { const t = new THREE.Mesh(geo, M.smooth('#dfe2e4', .2)); t.scale.set(1, 1, 3.2); t.position.set(x, 0, z); t.castShadow = t.receiveShadow = true; g.add(t); add(g, pl(.62, .124), M.map(X.label('tf' + name, 512, 102, null, [[name, 66, .5, .74, '#4a4d50', 'center']]), { transparent: true, roughness: .4, metalness: .5 }), x, 0, z + .0205, 0, 0, P / 2); }
const spring = (g, x, y, z) => { add(g, cyl(.034, .14, 16), M.smooth('#b9bdc0', .3), x, y, z - .05, P / 2); for (let i = 0; i < 5; i++) add(g, ring(.044, .006, 18, 6), M.smooth('#d3d6d8', .22), x, y, z - .1 + i * .022); };

function base(g, w = .5) {
  add(g, bx(.42, .42, .035, .008), M.metal('#dfe1e2', .1), 0, 0, .018); add(g, bx(w, .44, .075, .02), M.nickel(), 0, 0, .072); for (let i = 0; i < 9; i++) add(g, bx(w * .92, .012, .05, .004), M.nickel(), 0, -.18 + i * .045, .128);
  add(g, bx(.17, .98, .038, .012), M.metal('#9da2a5', .24), 0, 0, .168); for (const y of [-.4, .4]) spring(g, 0, y, .19);
}
/* Heat pipes: up one tower, through the base, up the other */
function pipes(g, xs, n, H, spread = 2.15) {
  const m = M.nickel(); for (let i = 0; i < n; i++) {
    const y = (i - (n - 1) / 2) * .072, Y = y * spread * (n > 5 ? 1.18 : 1.3), off = i % 2 ? .075 : -.075, up = x => [V(x + off, Y, H + .012), V(x + off, Y, .52), V(x * .86 + off, Y * .94, .3), V(x * .45, y * 1.25, .13), V(x * .12, y, .1)];
    const l = xs.length > 1 ? [...up(xs[0]), ...up(xs[1]).reverse()] : [...up(xs[0] + (i % 2 ? .06 : -.06)), V(-xs[0] * .4 + .12, y, .1)]; add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l, false, 'centripetal'), xs.length > 1 ? 64 : 40, .03, 12), m);
    for (const x of xs.length > 1 ? xs : [xs[0] + (i % 2 ? .06 : -.06)]) { add(g, ball(.03, 14), m, x + off, Y, H + .012); add(g, cyl(.011, .03, 10, .008), m, x + off, Y, H + .045, P / 2); add(g, ring(.033, .005, 20, 6), M.metal('#b8bcbf', .3), x + off, Y, H - .008); }
  }
}
// Bent wires that hold a fan to the fins
function clips(g, x, z, s, side = 1) { for (const e of [-1, 1]) { const y = e * s * .515, h = s * .43; add(g, tube([V(x + .13 * side, e * s * .46, z - h), V(x + .13 * side, y, z - h * .96), V(x - .1 * side, y, z - h * .7), V(x - .21 * side, y, z - h * .45), V(x - .21 * side, y, z + h * .45), V(x - .1 * side, y, z + h * .7), V(x + .13 * side, y, z + h * .96), V(x + .13 * side, e * s * .46, z + h)], .008, 44, 6), M.smooth('#c8cbcd', .2)); } }
const brown = s => fan({ s, frame: '#cbb79a', blade: '#6d4a35' });

/* The round screen on the pump. draw() is called while the machine is on. */
export const lcd = { hue: 200, draw(t, { on = 1, temp = 42, hue = 200 } = {}) {
  if (!this.g) return; const g = this.g, w = 256, k = t / 1000; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#020304'; g.fillRect(0, 0, w, w); if (on > .02) {
    g.globalAlpha = on; for (let q = 0; q < 3; q++) { g.beginPath(); g.moveTo(0, w); for (let x = 0; x <= w; x += 6) g.lineTo(x, 168 + q * 17 + Math.sin(x / (30 + q * 9) + k * (1.1 + q * .4) + q * 2) * (13 - q * 2)); g.lineTo(w, w); g.fillStyle = `hsla(${hue + q * 16},85%,${32 + q * 12}%,.55)`; g.fill(); }
    g.lineCap = 'round'; g.lineWidth = 15; g.strokeStyle = '#ffffff18'; g.beginPath(); g.arc(128, 128, 104, 2.45, 6.97); g.stroke(); const r = g.createLinearGradient(20, 0, 236, 0); r.addColorStop(0, `hsl(${hue + 30},95%,62%)`); r.addColorStop(1, `hsl(${hue - 25},95%,60%)`); g.strokeStyle = r; g.beginPath(); g.arc(128, 128, 104, 2.45, 2.45 + 4.52 * Math.min(1, Math.max(.04, (temp - 20) / 80))); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 92px "Barlow Condensed", sans-serif'; g.fillText(String(Math.round(temp)), 121, 150); g.font = '700 40px "Barlow Condensed", sans-serif'; g.fillText('°', 121 + 50, 118); g.font = '600 25px Barlow, sans-serif'; g.fillStyle = '#ffffffb8'; g.fillText('Processor', 128, 184); g.globalAlpha = 1; }
  this.tex.needsUpdate = true;
} };
const screen = () => mk('lcd', () => { const c = document.createElement('canvas'); c.width = c.height = 256; lcd.g = c.getContext('2d'); lcd.g.fillStyle = '#020304'; lcd.g.fillRect(0, 0, 256, 256); const t = lcd.tex = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return Std({ color: '#000', emissive: '#fff', emissiveMap: t, emissiveIntensity: 1.15, roughness: .05 }); });
const core = () => X.paint(256, 256, (g, w) => { g.fillStyle = '#0a0b0c'; g.fillRect(0, 0, w, w); for (let r = 0; r < 4; r++) { const y = r * 64; g.strokeStyle = '#4d5256'; g.lineWidth = 2.4; g.beginPath(); for (let x = -4; x <= w + 4; x += 8) g.lineTo(x, y + ((x / 8) & 1 ? 12 : 56)); g.stroke(); g.fillStyle = '#26292b'; g.fillRect(0, y - 7, w, 14); g.fillStyle = '#5a5f63'; g.fillRect(0, y - 6, w, 2); } }, { rep: [9, 4] });

function loop(g, dim) {
  const dark = M.metal('#24272a', .3), cap = M.smooth('#a7adb0', .2);
  // Pump: bracket, turned housing with a knurled ring, glass screen
  add(g, bx(.72, .74, .035, .06), M.plastic('#1a1c1e', .5), 0, 0, .105); add(g, bx(.2, .98, .04, .02), M.metal('#aeb3b6', .24), 0, 0, .15); for (const y of [-.4, .4]) spring(g, 0, y, .2); add(g, cyl(.27, .06, 48), M.copper(), 0, 0, .03, P / 2); for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * P + .3; add(g, cyl(.014, .012, 10), cap, Math.cos(a) * .235, Math.sin(a) * .235, .062, P / 2); }
  add(g, flat([[.33, .06], [.35, .085], [.35, .2], [.362, .21], [.362, .315], [.35, .335], [.318, .348], [.304, .342]]), dark); many(g, bx(.007, .016, .086, 0), M.metal('#565b5f', .22), Array.from({ length: 90 }, (_, i) => { const a = i / 90 * 2 * P; return [Math.cos(a) * .364, Math.sin(a) * .364, .262, 0, 0, a]; }));
  add(g, ring(.324, .011, 64, 10), glow(.3), 0, 0, .345); add(g, new THREE.CircleGeometry(.306, 64), M.plastic('#020303', .06), 0, 0, .3425); add(g, new THREE.CircleGeometry(.286, 64), screen(), 0, 0, .3435);
  // Radiator under the roof: end tanks, rails, and rows of flat tubes with folded fins between
  const oy = dim.H - .24 - (dim.top - .86), rx = .29, z0 = .84, pw = M.powder('#17191b'), cm = mk('radc', () => Std({ map: core(), roughness: .5, metalness: .4 }));
  for (const s of [-1, 1]) { add(g, bx(.2, .27, 1.2, .045), pw, rx + s * 1.27, oy, z0); add(g, bx(2.4, .27, .035, .008), pw, rx, oy, z0 + s * .582); add(g, bx(2.36, .02, .02, .004), pw, rx, oy + s * .13, z0 + .55); add(g, bx(2.36, .02, .02, .004), pw, rx, oy + s * .13, z0 - .55); } for (const s of [-1, 1]) add(g, pl(2.36, 1.12), cm, rx, oy + s * .11, z0, -s * P / 2);
  add(g, pl(.7, .14), M.map(X.label('radk', 512, 102, null, [['KORSAIR', 78, .5, .76, '#aeb4b7', 'center']]), { transparent: true, roughness: .4 }), rx, oy, z0 + .601);
  for (let i = 0; i < 2; i++) { const f = fan({ rgb: 1, i: .3 + i * .25, frame: '#17191b', blade: '#cfd6d8', art: '#8fe6df', style: 'octa' }); f.rotation.x = P / 2; f.position.set(rx - .61 + i * 1.22, oy - .27, z0); g.add(live(f)); }
  // Tubes: an elbow at the pump turns each one outwards, over the memory and up to the radiator
  const cloth = mk('hose', () => { const m = M.sleeve('#1d1f21').clone(); m.normalMap = rep(m.normalMap, 26, 1.4); return m; });
  for (const s of [0, 1]) {
    const y = .12 - s * .24, up = .74 + s * .14, end = .68 + s * .32;
    add(g, cyl(.062, .16, 20), cap, .35, y, .24, 0, 0, P / 2); add(g, ball(.074, 22), cap, .395, y, .24); add(g, cyl(.068, .13, 20), cap, .395, y, .305, P / 2); add(g, flat([[.062, .36], [.079, .365], [.079, .43], [.066, .437]], 28), M.metal('#33373a', .3), .395, y, 0);
    add(g, tube([V(.395, y, .4), V(.395, y, .52), V(.48, y + .04, up - .04), V(.72, y + .13, up + .03), V(1.05, y + .28, up + .04), V(1.38, oy * .5 + .02 - s * .04, up + .02 + s * .02), V(1.575, oy - .42, end), V(1.585, oy - .1, end)], .061, 72, 14), cloth); add(g, cyl(.078, .1, 24), M.metal('#33373a', .3), 1.584, oy - .19, end); add(g, cyl(.068, .06, 6), cap, 1.585, oy - .14, end);
  }
}

export function makeCooler(c, dim) {
  const g = new THREE.Group(); if (c.kind === 'aio') { loop(g, dim); return bake(g); }
  if (c.kind === 'low') {
    // Fins on edge around two pipes, under a slim fan
    base(g, .44); const m = M.nickel(); many(g, bx(.94, .006, .22, 0), alu(), Array.from({ length: 38 }, (_, i) => [0, -.46 + i * .92 / 37, .32])); add(g, bx(.9, .88, .16, 0), M.plastic('#1b1c1d', .9), 0, 0, .32); for (const e of [-1, 1]) { add(g, bx(.94, .012, .235, .003), alu(), 0, e * .468, .322); for (const q of [-.3, .3]) add(g, bx(.05, .92, .006, 0), alu(), q, 0, .431); }
    for (const e of [-1, 1]) add(g, tube([V(0, e * .09, .1), V(-.3 * e, e * .1, .1), V(-.47 * e, e * .12, .17), V(-.475 * e, e * .16, .3), V(-.3 * e, e * .2, .345), V(.46 * e, e * .24, .345)], .03, 40, 12), m);
    const f = fan({ s: .94, deep: .16, frame: '#cbb79a', blade: '#6d4a35' }); f.position.z = .52; g.add(live(f)); for (const x of [-.41, .41]) for (const y of [-.41, .41]) add(g, cyl(.02, .02, 12), M.smooth('#a9adb0', .3), x, y, .612, P / 2); return bake(g);
  }
  const two = c.kind === 'twin', H = c.h / 100 - .08, s = two ? 1.4 : 1.2, L = two ? 1.46 : 1.24, w = two ? .48 : .45, xs = two ? [-.53, .22] : [-.08]; base(g); pipes(g, xs, two ? 6 : 5, H, two ? 2.7 : 2.3);
  xs.forEach((x, i) => { const geo = fins(g, { x, w, L, z0: .44, z1: H - .02, notch: two ? .035 : .05 }); topFin(g, geo, x, H - .02, i ? 'NH-D15' : 'NOCTUO', w); });
  const z = H - s / 2 + .02; if (two) { const a = brown(s), b = brown(s); a.position.set(-.155, 0, z); b.position.set(.6, 0, z + .04); for (const f of [a, b]) { f.rotation.y = -P / 2; g.add(live(f)); } a.rotation.y = P / 2; clips(g, -.155, z, s); clips(g, .6, z + .04, s); } else { const f = brown(s); f.rotation.y = P / 2; f.position.set(.29, 0, z); g.add(live(f)); clips(g, .29, z, s); }
  return bake(g);
}
