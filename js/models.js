// 3D models of every part. 1 unit is 100 mm. x runs from the rear of the case to its front, z towards the glass.
import * as THREE from 'three';
import { load, ready, real as isReal } from './real.js';
import { P, V, mk, Std, M, lit, glow, led, add, bx, cyl, pl, tube, extr, live, bake, every } from './kit.js';
import { fan } from './fans.js';
import { makeCooler, lcd } from './coolers.js';
import { makeGpu } from './cards.js';
import { makeCpu, writeAthlun, makeRam, makeStorage, makePsu, screw, film, driver, pasteBlob, cable } from './bits.js';
import { makeCase, caseDim, evoCase } from './cases.js';
import { makeBoard, boardDim, screwSpots, useLays } from './boards.js';
import * as X from './textures.js';
export { lit, led, every, fan, makeCooler, lcd, makeGpu, makeBoard, boardDim, screwSpots, makeCpu, makeRam, makeStorage, makePsu, screw, film, driver, pasteBlob, cable, makeCase, caseDim };

export const gpuPlug = p => isReal(p) ? p.plug : [p.len / 100 * .7, -.07, 1.3];

const H1 = d => d.H - .3;
export function makeFans(f, dim) {
  const g = new THREE.Group(), o = { frame: f.frame, blade: f.blade, rgb: f.glow, style: f.style, art: f.glow ? '#8a9296' : '#e8dcc0' }, put = (x, y, z, i) => { const q = fan({ ...o, i }); q.rotation.y = -P / 2; q.position.set(x, y, z); g.add(q); }; put(-1.98, dim.top - .65, 1.05, 0); const n = f.n - 1, t = dim.H - 1.35; if (dim.side) { for (let i = 0; i < n; i++) { const q = fan({ ...o, i: .35 + i * .3 }); q.position.set(dim.xf - .68, H1(dim) - .66 - i * 1.23, .2); g.add(q); } return g; } for (let i = 0; i < n; i++) put(dim.xf - .2, n > 1 ? t - i * 1.25 : 2.2, .98, .35 + i * .3); return g;
}

/* Where things go on each board, measured from its top left corner. The real board has its own layout. */
const LAY = { cpu: [1.02, -.86, .08], cool: .135, coolScrew: [[0, .4], [0, -.4]], coolZ: .34, ram: [1.66, .06], sticks: [.1, .3], m2: [1.06, -1.56, .06], lever: [1.33, -1.4], fan: [1.5, -.06], atx: [2.36, -1.32], eps: [.52, -.06] };
const LAYS = {
  x570: { cpu: [1.394, -.912, .069], cool: .099, sock: .048, ram: [1.7, .035, -.885], sticks: [.305, .495], m2: [1.06, -1.56, .05], bed: 1, lever: [1.63, -1.14], fan: [1.76, -.05], atx: [2.39, -1.05], eps: [.55, -.06], screws: [[2.374, -.05], [2.374, -1.63], [.03, -2.92], [2.374, -2.92]] },
  b550: { cpu: [1.403, -.914, .055], cool: .085, sock: .034, ram: [1.7, .05, -.932], sticks: [.338, .55], m2: [1.085, -1.957, .07], bed: 1, lever: [1.64, -1.14], fan: [1.87, -.06], atx: [2.409, -1.022], eps: [.66, -.082], screws: [[2.405, -.1], [2.405, -1.605], [.154, -2.81], [2.405, -2.81]] },
  n7: { cpu: [1.285, -.961, .04], cool: .078, ram: [1.7, .035, -.863], sticks: [.29, .493], m2: [1.0, -2.06, .075], bed: 1, lever: [1.6, -1.24], arm: [1.6, -.66, .6], fan: [1.87, -.04], atx: [2.409, -.73], eps: [.9, -.05], screws: [[2.409, -.056], [2.4, -1.597], [.225, -2.82], [2.4, -2.815]] },
  max6: { cpu: [1.213, -.961, .038], cool: .076, ram: [1.7, .0, -.884], sticks: [.104, .307], m2: [1.0, -2.06, .06], bed: 1, lever: [1.51, -1.24], arm: [1.51, -.66, .6], fan: [1.641, -.206], atx: [2.369, -1.077], eps: [.42, -.1], screws: [[2.4, -.24], [2.4, -1.597], [.057, -2.868], [2.4, -2.868]] },
};
LAYS.z690 = { cpu: [1.305, -1.02, .062], cool: .12, sock: .002, ram: [1.838, .036, -.943], sticks: [0, .102, .204, .306], m2: [1.1, -2.2, .16], bed: 1, lever: [1.61, -1.33], arm: [1.61, -.74, .6], fan: [1.77, -.03], atx: [2.37, -.9], eps: [.5, -.03], usb: 1.45, screws: [[2.385, -.05], [2.38, -1.655], [.063, -2.905], [2.37, -2.905]] };
useLays(LAYS);
export const layout = (b, k) => { const l = isReal(b) ? { ...LAY, ...LAYS[b.id] } : LAY; return isReal(k) && k.screws ? { ...l, coolScrew: k.screws, coolZ: l.cool + k.sz } : isReal(k) ? { ...l, coolScrew: [[-.276, .446], [.276, .446], [-.276, -.446], [.276, -.446]], coolZ: l.cool + .1 } : l; };

/* Everything a part needs to be placed: anchor, the direction it slides in from, how it sits on the mat */
export function spots(sel) {
  const c = sel.case, L = layout(sel.board), d = c && caseDim(c), b = d ? [-1.93, d.top, .13] : [0, 0, 0], at = (x, y, z) => V(b[0] + x, b[1] + y, b[2] + z), hd = sel.storage && sel.storage.kind !== 'm2';
  return { case: V(0, 0, 0), board: V(...b), cpu: at(...L.cpu), cooler: at(L.cpu[0], L.cpu[1], L.cool), ram: at(L.ram[0], L.ram[2] ?? -.86, L.ram[1]), gpu: at(-.08, -1.8, .1), storage: hd && d ? V(d.side ? 1.0 : d.xf - 1.12, d.top - .95, .03) : at(...L.m2), psu: d?.rear ? V(-2.15, .5, .06) : V(-2.08, .1, .12), fans: V(0, 0, 0) };
}
export const HOLD = {   // slide-in direction, resting turn and size on the mat
  case: { in: [0, 3, 0], rot: [0, 0, 0], s: 1 }, board: { in: [0, 0, 1.3], rot: [-.35, .25, 0], s: 1.05 }, cpu: { in: [0, 0, 1], rot: [-.3, .3, 0], s: 2.6 }, cooler: { in: [0, 0, 1.6], rot: [-.35, -.6, 0], s: 1 },
  ram: { in: [0, 0, 1], rot: [-.1, -.9, 0], s: 1.25 }, gpu: { in: [0, 0, 1.6], rot: [-1.1, .1, .06], s: .95 }, storage: { in: [0, 0, 1], rot: [-.3, .3, 0], s: 1.8 }, psu: { in: [-2.6, 0, 0], rot: [.35, .4, 0], s: 1.05 }, fans: { in: [0, 0, 2.6], rot: [0, .6, 0], s: 1 },
};
/* A real model, cloned, with the bits the game has to move added on */
function tidy(g, n) { const dim = n === 'b550' ? .62 : /^evo_/.test(n) ? .8 : 0; g.scene.traverse(m => { if (!m.isMesh) return; const t = m.material; if (dim && !t.userData.dim) { t.userData.dim = 1; t.color.multiplyScalar(dim); t.side = THREE.DoubleSide; } if (/^(rgb|rgbs|rgb2)$/.test(t.name)) { t.map = null; t.metalness = 0; t.userData.i = .3 + lit.length % 5 * .1; if (!lit.includes(t)) lit.push(t); } if (n === 'aero4080' && t.name === 'side' && !t.emissiveMap) badge(t); if (t.emissiveMap && !embers.includes(t)) embers.push(t); }); }
export const embers = [];
// The coloured AERO badge on the edge of that card lights up. Only the badge: the rest of its picture stays dark.
function badge(t) {
  const c = document.createElement('canvas'), W = c.width = 1024, H = c.height = 228, g = c.getContext('2d'), p = [[.095, .69], [.322, .69], [.352, .905], [.127, .905]]; g.fillRect(0, 0, W, H);
  g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * W, y * H)); g.clip(); g.filter = 'saturate(2.4)'; g.drawImage(t.map.image, 0, 0, W, H); const e = t.emissiveMap = new THREE.CanvasTexture(c); e.flipY = t.map.flipY; e.colorSpace = THREE.SRGBColorSpace; e.wrapS = t.map.wrapS; e.wrapT = t.map.wrapT; e.anisotropy = 4; t.emissive.set('#fff'); t.emissiveIntensity = 0; t.userData.k = 1.5; t.needsUpdate = true;
}
export const need = p => { const l = [p?.glb, p?.extra].filter(n => n && !ready(n) && !lost.has(n)); return l.length ? Promise.all(l.map(n => load(n, g => tidy(g, n)).then(g => { if (!g) lost.add(n); return g; }))).then(a => a.some(Boolean)) : null; };
const lost = new Set();
function real(cat, p, sticks = LAY.sticks) {
  const src = ready(p.glb).scene, g = new THREE.Group(), put = () => { const o = src.clone(); o.traverse(m => { if (/^rotor/.test(m.name)) m.userData.rotor = true; }); g.add(o); return o; };
  if (cat === 'ram') { for (const x of sticks) put().position.x = x; return g; } put(); if (cat === 'case') return evoCase(p, g); if (p.id === 'athlun') writeAthlun(g, p);
  if (cat === 'board') {   // moving socket parts and a drive bed, which the scans do not have
    const L = LAYS[p.id], [x, y] = L.cpu, blk = M.plastic('#101113', .55), zif = p.extra && ready(p.extra);
    if (zif) { const o = zif.scene.clone(); o.position.set(x, y, L.sock); g.add(o); }
    if (!zif || p.extra === 'lga') { const [lx, ly, n] = L.arm || [1.665, -.68, .48], lv = new THREE.Group(), st = M.smooth('#c9cdd0', .25); lv.name = 'lever'; lv.position.set(lx, ly, .085); add(lv, cyl(.011, n, 10), st, 0, -n / 2, 0); add(lv, tube([V(0, -n, 0), V(.02, -n - .03, .01), V(.08, -n - .04, .02)], .011, 8, 8), st); g.add(lv); }
    const [mx, my, mz] = L.m2; add(g, bx(.06, .25, .07, .01), blk, mx - .42, my, mz); add(g, cyl(.022, .05, 12), M.gold(), mx + .41, my, mz - .015, P / 2);
  }
  return g;
}
export function make(cat, p, dim, sticks) { dim ??= { H: 5.25, top: 4.42, xf: 2.4, xb: -2.15, zd: 2.1 }; let o = p.glb && ready(p.glb) && (cat !== 'fans' || dim.rear) ? real(cat, p, sticks) : { case: () => makeCase(p), board: () => makeBoard(p), cpu: () => makeCpu(p), cooler: () => makeCooler(p, dim), ram: () => makeRam(p, sticks), gpu: () => makeGpu(p), storage: () => makeStorage(p), psu: () => makePsu(p), fans: () => makeFans(p, dim) }[cat](); if (cat === 'psu' && dim.rear) { const g = new THREE.Group(); o.scale.y = .72; o.rotation.x = -P / 2; g.add(o); o = g; } o.userData.cat = cat; return o; }   // some cases stand the supply on its side behind the board
// Shop picture of a part: fans are shown as a small stand, everything else as it is
export function makeShow(cat, p) { if (cat !== 'fans') { const o = make(cat, p); if (cat === 'gpu') o.rotation.set(-1.15, .05, .06); if (cat === 'cooler') o.rotation.set(-.6, -.7, 0); if (cat === 'ram') o.rotation.set(0, -.9, 0); return o; } const g = new THREE.Group(); for (let i = 0; i < p.n; i++) { const q = fan({ frame: p.frame, blade: p.blade, rgb: p.glow, style: p.style, i: i * .3, art: p.glow ? '#8a9296' : '#e8dcc0' }); q.position.set(i * .62, 0, -i * .55); g.add(q); } return g; }
