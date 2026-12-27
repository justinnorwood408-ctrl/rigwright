// 3D models of every part. 1 unit is 100 mm. x runs from the rear of the case to its front, z towards the glass.
import * as THREE from 'three';
import { load, ready, real as isReal } from './real.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as X from './textures.js';
const { DISPLAY } = X, P = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);

/* Materials, shared so parts can be merged into few draw calls */
const mats = {}, mk = (k, f) => mats[k] ??= f(), Std = o => new THREE.MeshStandardMaterial(o);
export const M = {
  metal: (c = '#c9cdd0', r = .32) => mk('m' + c + r, () => Std({ color: c, metalness: 1, roughness: r + .25, roughnessMap: X.brushR(), normalMap: X.brushN(), normalScale: new THREE.Vector2(.25, .25) })),
  smooth: (c = '#dfe3e6', r = .16) => mk('s' + c + r, () => Std({ color: c, metalness: 1, roughness: r })),
  powder: c => mk('p' + c, () => Std({ color: c, metalness: .35, roughness: .55, normalMap: X.powderN(), normalScale: new THREE.Vector2(.1, .1) })),
  plastic: (c, r = .5) => mk('l' + c + r, () => Std({ color: c, roughness: r })),
  enamel: c => mk('e' + c, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: .35, clearcoat: 1, clearcoatRoughness: .06 })),
  rubber: () => mk('rub', () => Std({ color: '#141516', roughness: .9 })),
  gold: () => mk('gold', () => Std({ color: '#e2b457', metalness: 1, roughness: .28 })),
  copper: () => mk('cop', () => Std({ color: '#c9713f', metalness: 1, roughness: .25 })),
  glass: () => mk('gls', () => new THREE.MeshPhysicalMaterial({ color: '#0a0d0e', transparent: true, opacity: .14, roughness: .04, metalness: 0, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 })),
  mesh: (c, rx, ry) => mk('h' + c + rx + ry, () => { const t = X.holes().clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return Std({ color: c, metalness: .5, roughness: .5, alphaMap: t, alphaTest: .5, side: THREE.DoubleSide }); }),
  perf: (c, t, rx, ry) => mk('pf' + c + t + rx + ry, () => { const q = X[t]().clone(); q.repeat.set(rx, ry); q.needsUpdate = true; return Std({ color: c, metalness: .4, roughness: .5, alphaMap: q, transparent: true, depthWrite: false, side: THREE.DoubleSide }); }),
  map: (t, o = {}) => mk('t' + t.uuid + JSON.stringify(o), () => Std({ map: t, roughness: .55, ...o })),
  walnut: (c = '#ffffff') => mk('wal' + c, () => { const m = Std({ map: X.slat(), roughness: .5, color: c }); if (c === '#ffe2a8') m.color.multiplyScalar(2.1); return m; }),
};
/* Lit plastic. i is where the part sits in the colour wave. */
export const lit = [];
const glow = (i = 0) => mk('g' + Math.round(i * 12), () => { const m = Std({ color: '#e9eef0', roughness: .35, emissive: '#000' }); m.userData.i = i; lit.push(m); return m; });
export const led = mk('led', () => Std({ color: '#cfd6d6', emissive: '#000', roughness: .4 }));

/* Geometry helpers */
function add(g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
const bx = (w, h, d, r = 0) => r ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d);
const cyl = (r, h, n = 32, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
const pl = (w, h) => new THREE.PlaneGeometry(w, h);
const tube = (pts, r, n = 40, s = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, s);
const extr = (shape, d, bevel = .01) => new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 28 });
const live = o => (o.userData.live = true, o);
/* Merge everything that never moves, one mesh per material */
function bake(g) {
  g.updateMatrixWorld(true); const by = new Map(), inv = g.matrixWorld.clone().invert(), gone = [];
  (function walk(o) { for (const c of o.children) { if (c.userData.live) continue; if (c.isMesh) { const k = c.material; let q = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone(); for (const a of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(a)) q.deleteAttribute(a); q.applyMatrix4(inv.clone().multiply(c.matrixWorld)); (by.get(k) || by.set(k, []).get(k)).push(q); gone.push(c); } walk(c); } })(g);
  gone.forEach(m => m.removeFromParent());
  for (const [m, l] of by) { const q = mergeGeometries(l); const o = new THREE.Mesh(q, m); o.receiveShadow = true; o.castShadow = !m.transparent; if (m.transparent) o.renderOrder = m.alphaMap ? 4 : 5; g.add(o); }
  return g;
}

/* Fan: 1.2 square, axis along z, air leaves towards +z */
const bladeGeo = {};
function blades(R, n, r0 = .2) {
  return bladeGeo[R + '_' + n] ??= (() => { const pos = [], idx = [], A = 9, B = 7; for (let k = 0; k < n; k++) for (let side = 0; side < 2; side++) { const b0 = pos.length / 3; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const u = i / A, v = j / B, r = r0 + (R - r0) * u, a = k / n * 2 * P + (v - .5) * (5.1 / n) * (.8 + u * .25) + u * u * .5, z = (v - .5) * -.17 * (1 - u * .3) + (side ? -.008 : .008) - Math.sin(v * P) * .02; pos.push(Math.cos(a) * r, Math.sin(a) * r, z); } for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const p = b0 + i * (B + 1) + j, q = p + B + 1; side ? idx.push(p, p + 1, q, q, p + 1, q + 1) : idx.push(p, q, p + 1, q, q + 1, p + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g; })();
}
export const rotors = [];
export function fan({ frame = '#1f2123', blade = '#34383b', rgb, i = 0, s = 1.2, n = 9, bare, art = '#e8dcc0' } = {}) {
  const g = new THREE.Group(), R = s / 2 - .055;
  if (!bare) {
    const q = new THREE.Shape(), h = s / 2, c = .07; q.moveTo(-h + c, -h); q.lineTo(h - c, -h); q.quadraticCurveTo(h, -h, h, -h + c); q.lineTo(h, h - c); q.quadraticCurveTo(h, h, h - c, h); q.lineTo(-h + c, h); q.quadraticCurveTo(-h, h, -h, h - c); q.lineTo(-h, -h + c); q.quadraticCurveTo(-h, -h, -h + c, -h);
    const o = new THREE.Path(); o.absarc(0, 0, R + .012, 0, 2 * P, true); q.holes.push(o);
    const f = M.plastic(frame, .45); add(g, extr(q, .03, .006), f, 0, 0, .085); add(g, extr(q, .03, .006), f, 0, 0, -.115);
    add(g, new THREE.CylinderGeometry(R + .03, R + .03, .2, 48, 1, true), mk('ds' + frame, () => Std({ color: frame, roughness: .5, side: THREE.DoubleSide })), 0, 0, 0, P / 2);
    for (let k = 0; k < 4; k++) { const a = k * P / 2 + P / 4; add(g, cyl(.05, .19, 14), M.rubber(), Math.cos(a) * h * 1.27, Math.sin(a) * h * 1.27, 0, P / 2); add(g, bx(R - .1, .035, .03), f, Math.cos(a - .5) * R * .6, Math.sin(a - .5) * R * .6, -.1, 0, 0, a - .5); }
  }
  if (rgb) { add(g, new THREE.TorusGeometry(R + .012, .022, 10, 56), glow(i), 0, 0, .1); add(g, new THREE.TorusGeometry(R + .012, .016, 8, 56), glow(i + .2), 0, 0, -.11); }
  const r = live(new THREE.Group()), hub = R * .34; add(r, blades(R, n, hub * .9), rgb ? mk('tb' + blade, () => Std({ color: blade, roughness: .3, transparent: true, opacity: .8, side: THREE.DoubleSide })) : M.plastic(blade, .38));
  add(r, cyl(hub, .16, 36), M.plastic(frame, .4), 0, 0, 0, P / 2); if (rgb) add(r, new THREE.TorusGeometry(hub * .94, .012, 8, 36), glow(i), 0, 0, .082);
  add(r, new THREE.CircleGeometry(hub * .86, 32), M.map(X.label('hub' + art + frame, 128, 128, frame, [], c => X.dandelion(c, 64, 64, 46, art)), { roughness: .4 }), 0, 0, .0815);
  r.userData.rotor = true; g.add(r); return bake(g);
}

/* Cases */
export const caseDim = c => ({ xb: -2.15, xf: c.xf, H: c.H, zd: c.zd, side: !!c.side, top: c.top ?? (c.forms.includes('ATX') ? 4.42 : 3.8), rear: !!c.rear });
const CUT = .62;   // how much of the front corner the wrap-around case loses
export function makeCase(c) {
  const g = new THREE.Group(), dm = caseDim(c), { xb, xf, H, zd, top: t } = dm, W = xf - xb, cx = (xf + xb) / 2, b = M.powder(c.body), n = M.powder(c.inner), blk = M.plastic('#0d0e0f', .7), D = zd + .3, cz = (zd - .3) / 2, k = c.front, wrap = k === 'y60', light = parseInt(c.body.slice(1, 3), 16) > 180, ink = light ? '#3a3d3f' : '#c9cdcf';
  const word = (txt, w, x, y, z, ry = P / 2, col = ink) => add(g, pl(w, w * .2), M.map(X.label('w' + txt + col, 512, 102, null, [[txt, 78, .5, .76, col, 'center']]), { transparent: true, roughness: .4 }), x, y, z, 0, ry);
  // Tray with cable openings, processor cut-out, tie points and standoffs
  add(g, bx(W - (c.side ? .06 : .5), H - .16, .035), n, cx - (c.side ? 0 : .22), H / 2, 0); add(g, bx(W, H - .06, .035, .015), b, cx, H / 2, -.3);
  for (const y of [1.45, 2.35, 3.25]) { add(g, bx(.22, .66, .02, .02), M.rubber(), .72, y + .25, .02); add(g, bx(.012, .6, .024), M.plastic('#2c2e30'), .72, y + .25, .021); } add(g, bx(.95, .8, .008), blk, -.9, t - .9, .02); add(g, bx(.42, .16, .01), blk, -1.6, t + .14, .02);
  for (let i = 0; i < 6; i++) add(g, bx(.1, .035, .03, .01), n, 1.02, 1.5 + i * .5, .03); for (let i = 0; i < 9; i++) add(g, cyl(.035, .09, 6), M.gold(), -1.84 + (i % 3) * 1.1, t - .06 - Math.floor(i / 3) * 1.15, .06, P / 2);
  if (k === 'h5') add(g, bx(.2, t - 1.15, .16, .03), M.powder(light ? '#f1f1ef' : '#2a2c2e'), .98, (t + 1.25) / 2, .22);
  // Floor, roof
  const slab = (y, h, m) => { if (!wrap) return add(g, bx(W, h, D, .02), m, cx, y, cz); const q = new THREE.Shape(); q.moveTo(xb, .3); q.lineTo(xf, .3); q.lineTo(xf, -(zd - CUT)); q.lineTo(xf - CUT, -zd); q.lineTo(xb, -zd); const o = add(g, extr(q, h, .008), m, 0, y - h / 2, 0, -P / 2); return o; };
  slab(.05, .06, b); if (wrap) { slab(H - .04, .07, b); add(g, pl(W - 1.1, D - .7), M.perf('#0c0d0e', 'fine', 9, 5), cx - .3, H + .008, cz - .1, -P / 2); } else { add(g, bx(W, .05, .14, .02), b, cx, H - .035, zd - .07); add(g, bx(W, .05, .2, .02), b, cx, H - .035, -.2); add(g, bx(.42, .05, D, .02), b, xf - .21, H - .035, cz); add(g, bx(.22, .05, D, .02), b, xb + .11, H - .035, cz); add(g, pl(W - .5, D - .28), M.perf(c.body, 'fine', 11, 6), cx - .1, H - .022, cz, -P / 2); add(g, bx(W - .6, .012, .03), M.rubber(), cx - .1, H - .02, cz); }
  // Rear wall, open where the ports, slots and power supply go
  const wall = (y0, y1, z0, z1) => { if (y1 > y0 && z1 > z0) add(g, bx(.045, y1 - y0, z1 - z0, .008), b, xb, (y0 + y1) / 2, (z0 + z1) / 2); }, ns = t > 4 ? 7 : 4, sy0 = t - 1.72, sy1 = sy0 - ns * .2;
  wall(.02, .13, -.3, zd); wall(.13, .99, -.3, .13); wall(.13, .99, 1.61, zd); wall(.99, sy1, -.3, zd); wall(sy1, sy0, -.3, .18); wall(sy1, sy0, 1.3, zd); wall(sy0, t - 1.68, -.3, zd); wall(t - 1.68, t - .06, -.3, .13); wall(t - 1.68, t - 1.33, .5, zd); wall(t - 1.68, t - .06, 1.68, zd); wall(t - .06, H - .02, -.3, zd); add(g, pl(1.18, 1.3), M.perf(c.body, 'holes', 2.4, 2.6), xb, t - .69, 1.09, 0, -P / 2);
  const cov = live(new THREE.Group()); cov.name = 'covers'; for (let i = 0; i < ns; i++) { const y = sy0 - .1 - i * .2, o = i < 2 ? cov : g; add(o, bx(.018, .165, 1.1, .006), b, xb + .02, y, .74); for (let j = 0; j < 7; j++) add(o, bx(.022, .06, .07), blk, xb + .019, y, .36 + j * .125); add(o, bx(.09, .165, .02, .006), b, xb + .05, y, 1.29); if (i > 1) add(g, cyl(.045, .05, 14), M.smooth('#8f9497', .3), xb + .05, y, 1.32, P / 2); } g.add(cov);
  // Power supply shroud with a window for the label
  if (!c.rear) { const sx1 = c.side ? xf - .08 : xf - .52, sh = new THREE.Shape(), z1 = zd - .14; sh.moveTo(xb + .04, .08); sh.lineTo(sx1, .08); sh.lineTo(sx1, 1.1); sh.lineTo(xb + .04, 1.1); const wn = new THREE.Path(); wn.moveTo(-2.0, .2); wn.lineTo(-2.0, .94); wn.lineTo(-.66, .94); wn.lineTo(-.66, .2); sh.holes.push(wn); if (!wrap) add(g, extr(sh, .025, .004), n, 0, 0, z1); else { add(g, extr(sh, .025, .004), n, 0, 0, z1 - .42); }
  const sz = wrap ? z1 - .42 : z1; add(g, bx(sx1 - .3 - xb, .025, sz, .004), n, (xb + sx1 + .22) / 2, 1.1, sz / 2 + .01); add(g, pl(1.2, 1.1), M.perf('#0a0b0c', 'holes', 2.2, 2), 1.1, 1.115, .95, -P / 2); add(g, bx(.5, .026, .12, .01), blk, .2, 1.1, .12); if (k === 'o11') word('LION LI', .9, 1.2, .55, z1 + .032, 0); }
  // Fan rails for cases that carry their fans beside the board
  if (c.side) for (const x of [xf - 1.28, xf - .08]) add(g, bx(.07, H - 1.4, .06, .01), n, x, (H + 1.1) / 2, .05);
  const post = (x, z, w = .07) => add(g, bx(w, H - .06, w, .015), b, x, H / 2, z); post(xb + .01, zd - .035); if (!c.side) post(xf - .035, zd - .035);
  // Fronts
  const fz = D - .1, edge = (w = .1) => { for (const y of [w / 2 + .02, H - w / 2 - .02]) add(g, bx(.15, w, D, .035), b, xf + .06, y, cz); for (const z of [-.3 + w / 2, zd - w / 2]) add(g, bx(.15, H - .04, w, .035), b, xf + .06, H / 2, z); }, inside = () => add(g, pl(fz - .1, H - .3), M.perf('#0b0c0d', 'fine', 9, 18), xf + .01, H / 2, cz, 0, P / 2);
  if (k === 'airflow') { inside(); edge(.12); add(g, pl(fz - .1, H - .75), M.perf(c.body, 'tri', 2.4, 4.8), xf + .115, H / 2 + .22, cz, 0, P / 2); add(g, bx(.05, .42, D - .16, .02), b, xf + .1, .33, cz); word('KORSAIR', .62, xf + .128, .34, cz); }
  if (k === 'h5') { inside(); edge(.05); add(g, pl(fz, H - .72), M.perf(c.body, 'fine', 11, 21), xf + .115, H / 2 + .3, cz, 0, P / 2); add(g, bx(.09, .62, D - .06, .025), b, xf + .09, .37, cz); word('NZXD', .5, xf + .137, .34, cz); }
  if (k === 'q300') { inside(); edge(.09); add(g, pl(fz, H - .2), M.perf(c.body, 'holes', 5, 10), xf + .1, H / 2, cz, 0, P / 2); for (const z of [-.33, zd + .03]) add(g, bx(.5, .95, .06, .025), M.plastic(light ? '#c9cbca' : c.v === 'pink' ? '#c58794' : '#101112', .6), xf - .12, H / 2, z); add(g, bx(.03, .2, .2, .03), M.plastic('#17191a'), xf + .115, .5, cz); }
  if (k === 'pop') { inside(); edge(.08); add(g, pl(fz, H - 1.15), M.perf(c.body, 'holes', 5, 9), xf + .11, H / 2 + .5, cz, 0, P / 2); add(g, bx(.1, .82, D - .14, .03), b, xf + .075, .55, cz); add(g, bx(.02, .56, D - .5, .012), M.powder(c.body), xf + .13, .55, cz); add(g, bx(.03, .05, .5, .02), blk, xf + .135, .72, cz); }
  if (k === 'north') { inside(); for (let i = 0; i < 14; i++) add(g, bx(.1, H - .16, .095, .012), M.walnut(c.slat), xf + .1, H / 2, -.22 + i * (D - .16) / 13); add(g, bx(.16, .05, D, .02), b, xf + .07, H - .045, cz); add(g, bx(.16, .06, D, .02), b, xf + .07, .05, cz); add(g, bx(.02, .3, .16), M.map(X.slat(), { color: '#5c3a22', roughness: .8 }), xf + .02, H - .03, zd - .5, 0, 0, P / 2); }
  const pane = (w, h, x, y, z, ry = 0) => { const o = live(add(g, bx(w, h, .035, .006), M.glass(), x, y, z, 0, ry)); o.castShadow = false; o.renderOrder = 6; return o; };
  if (k === 'o11') { add(g, bx(.06, .2, D, .02), M.metal(light ? '#d5d7d8' : '#2b2d2f', .3), xf + .02, .14, cz); add(g, bx(.06, .1, D, .02), b, xf + .02, H - .06, cz); post(xf - .02, -.26, .08); pane(D - .1, H - .36, xf + .02, H / 2 + .06, cz + .04, P / 2); }
  if (wrap) { const L = CUT * Math.SQRT2; pane(D - CUT - .06, H - .16, xf, H / 2, (zd - CUT - .3) / 2, P / 2); pane(L - .02, H - .16, xf - CUT / 2, H / 2, zd - CUT / 2, P / 4); post(xf - .02, -.26, .08); for (const [x, z] of [[xf, zd - CUT], [xf - CUT, zd]]) add(g, cyl(.018, H - .12, 10), b, x - .01, H / 2, z - .01); word('HYDE', .4, xf + .025, .16, .6); }
  if (c.glow) { if (k === 'airflow') for (const z of [-.12, zd - .18]) add(g, bx(.025, H - .8, .04, .01), glow(z > 0 ? .5 : .1), xf + .13, H / 2 + .2, z); if (k === 'o11') { add(g, bx(.02, .035, D - .2), glow(.5), xf + .06, .27, cz); add(g, bx(W - .3, .03, .02), glow(.2), cx, 1.14, zd - .14); } if (k === 'h5') { add(g, bx(W - 1, .03, .05, .01), glow(.2), cx - .1, H - .12, .3); add(g, bx(.03, H - 1.5, .05, .01), glow(.5), xf - .3, H / 2 + .4, .12); } }
  // Feet, top panel ports, power button
  for (const x of [xb + .45, xf - .45]) for (const z of [.02, zd - (wrap ? .75 : .32)]) add(g, bx(.62, .1, .2, .04), M.rubber(), x, -.035, z);
  const px = xf - .24, pz = wrap ? 1.2 : zd - .32, brass = k === 'north' ? M.smooth('#c99b52', .22) : M.smooth(light ? '#d9dbdc' : '#3a3d3f', .3); add(g, cyl(.085, .035, 28), brass, px, H + .002, pz); add(g, new THREE.TorusGeometry(.098, .008, 8, 32), led, px, H + .004, pz, P / 2); for (const [q, w] of [[.32, .15], [.58, .15], [.8, .08]]) { add(g, bx(.075, .01, w, .004), blk, px, H - .006, pz - q); if (w > .1) add(g, bx(.03, .012, w - .04), M.plastic('#2a6fd0'), px, H - .005, pz - q); } add(g, cyl(.028, .012, 16), blk, px, H - .006, pz - .95);
  bake(g);
  g.add(caseDoor(c, dm)); g.userData.btn = V(px, H, pz); return g;
}
function caseDoor(c, { xb, xf, H, zd }) {
  const W = xf - xb, wrap = c.front === 'y60', b = M.powder(c.body), light = parseInt(c.body.slice(1, 3), 16) > 180;
  // Side glass with its painted border and rear thumbscrews
  const door = live(new THREE.Group()), dw = W - (wrap ? CUT : 0) - .02, dx = xb + dw / 2 + .01, gl = add(door, bx(dw, H - .06, .04, .006), M.glass(), dx, H / 2, 0); gl.castShadow = false; gl.renderOrder = 6; const bd = M.plastic(light ? '#dcdcda' : '#08090a', .2); for (const y of [.06, H - .06]) add(door, bx(dw, .06, .006), bd, dx, y, -.024); add(door, bx(.12, H - .06, .006), bd, xb + .07, H / 2, -.024); if (!c.side) add(door, bx(.07, H - .06, .006), bd, xf - .045, H / 2, -.024);
  for (const y of [.45, H - .45]) { add(door, bx(.05, .3, .12, .02), b, xb - .01, y, -.05); add(door, cyl(.075, .1, 18), M.smooth('#2c2e30', .35), xb - .08, y, -.08, 0, 0, P / 2); }
  door.position.z = zd + .03; door.name = 'door'; return door;
}

/* Motherboard: origin at its top left corner */
export const boardDim = b => ({ w: 2.44, h: b.h && isReal(b) ? b.h : b.form === 'ATX' ? 3.05 : 2.44 });
export function makeBoard(b) {
  const g = new THREE.Group(), { w, h } = boardDim(b), sink = M.metal(b.sink, .3), dark = M.plastic(b.id === 'galleon' ? '#e9eae8' : '#15171a', .5), blk = M.plastic('#101113', .55);
  add(g, bx(w, h, .03), M.plastic(b.pcb, .5), w / 2, -h / 2, 0); add(g, pl(w - .01, h - .01), M.map(X.pcb(b.pcb, b.acc, b.name), { roughness: .42 }), w / 2, -h / 2, .0165);
  // Ports cover and power stage heatsinks
  add(g, bx(.42, 1.42, .36, .04), dark, .2, -.8, .2); add(g, pl(1.1, .2), M.map(X.label('io' + b.id, 512, 96, null, [[b.brand, 84, .5, .8, b.acc, 'center']]), { transparent: true, roughness: .3, metalness: .6 }), .22, -.82, .382, 0, 0, P / 2);
  for (let i = 0; i < 9; i++) add(g, bx(.028, 1.05, .24), sink, .47 + i * .026 * 1.0, -.86, .15); for (let i = 0; i < 8; i++) add(g, bx(.98, .022, .22), sink, 1.1, -.12 - i * .025, .14);
  for (let i = 0; i < 6; i++) add(g, bx(.1, .1, .07, .01), M.plastic('#5b5f62', .6), .74, -.45 - i * .13, .05); for (let i = 0; i < 12; i++) { const x = i < 7 ? .82 + i * .09 : .5 + (i - 7) * .1, y = i < 7 ? -.38 : -1.5; add(g, cyl(.035, .09, 16), M.smooth('#c5c9cb', .3), x, y, .06, P / 2); add(g, new THREE.CircleGeometry(.034, 16), M.plastic(b.id === 'boulevard' ? '#8a4a23' : '#22303a'), x, y, .1055); }
  // Socket
  const sx = 1.02, sy = -.86; add(g, bx(.56, .6, .05, .015), blk, sx, sy, .035); const pt = live(new THREE.Group()), lv = live(new THREE.Group()); pt.name = 'plate'; lv.name = 'lever'; pt.position.set(sx, sy + .3, .075); lv.position.set(sx + .31, sy + .3, .085); for (const [x, y, a, c] of [[0, -.03, .54, .06], [0, -.57, .54, .06], [.24, -.3, .06, .58], [-.24, -.3, .06, .58]]) add(pt, bx(a, c, .022, .008), M.metal('#b9bdc0'), x, y, 0); add(pt, bx(.1, .05, .02, .008), M.metal('#b9bdc0'), 0, -.62, 0); add(lv, cyl(.013, .6, 10), M.smooth('#c9cdd0', .25), 0, -.3, 0); add(lv, tube([V(0, -.6, 0), V(.02, -.63, .01), V(.09, -.64, .02)], .013, 8, 8), M.smooth('#c9cdd0', .25)); add(lv, cyl(.018, .1, 10), M.plastic('#0b0c0d'), .1, -.64, .02, 0, 0, P / 2); g.add(pt, lv); add(g, pl(.42, .44), M.map(X.label('pins', 256, 256, '#1a1712', [], c => { c.fillStyle = '#d6a94e'; for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) if (Math.hypot(i - 12.5, j - 12.5) > 5) c.fillRect(6 + i * 9.6, 6 + j * 9.6, 5, 5); }), { metalness: .5, roughness: .35 }), sx, sy, .062); if (b.extra && ready(b.extra)) { const o = live(ready(b.extra).scene.clone()); o.position.set(sx, sy, .022); g.add(o); }
  add(g, pl(.4, .1), M.map(X.label('sk' + b.id, 256, 64, null, [[b.socket, 56, .5, .8, b.id === 'galleon' ? '#3d5a66' : '#fff', 'center']]), { transparent: true }), sx - .02, sy - .37, .02);
  // Rear ports, seen through the back of the case
  add(g, bx(.36, 1.56, .3, .02), blk, .02, -.86, .17); add(g, pl(.34, 1.54), M.map(X.label('ports', 160, 720, '#17191b', [], (c, w, h) => { const r = (x, y, a, b, f) => { c.fillStyle = '#8d9396'; c.fillRect(x - 4, y - 4, a + 8, b + 8); c.fillStyle = f; c.fillRect(x, y, a, b); }; r(20, 22, 50, 74, '#0a0a0b'); r(88, 22, 50, 74, '#0a0a0b'); r(36, 122, 88, 34, '#08090a'); for (let i = 0; i < 3; i++) for (const x of [24, 90]) { r(x, 184 + i * 92, 40, 66, '#0b0b0c'); c.fillStyle = ['#c0392b', '#2a6fd0', '#2a6fd0'][i]; c.fillRect(x + 12, 192 + i * 92, 12, 50); } r(26, 470, 104, 84, '#0a0a0b'); c.fillStyle = '#d6a94e'; for (let i = 0; i < 8; i++) c.fillRect(38 + i * 11, 474, 5, 22); ['#3f8f5b', '#3a77b5', '#b5688a', '#777', '#777'].forEach((q, i) => { c.fillStyle = '#26292b'; c.beginPath(); c.arc(46 + (i % 2) * 64, 592 + Math.floor(i / 2) * 46, 19, 0, 7); c.fill(); c.strokeStyle = q; c.lineWidth = 6; c.stroke(); }); }), { metalness: .3, roughness: .45 }), -.165, -.86, .17, 0, -P / 2, P * 0);
  // Memory slots, PCIe, M.2 bed
  for (let i = 0; i < 4; i++) { add(g, bx(.065, 1.36, .09, .01), i % 2 ? M.plastic(b.id === 'galleon' ? '#cfd3d3' : '#2b2f33') : blk, 1.66 + i * .1, sy, .06); for (const y of [-.7, .7]) add(g, bx(.07, .08, .14, .015), M.plastic(b.acc, .5), 1.66 + i * .1, sy + y, .08); }
  const slot = (y, l, c) => { add(g, bx(l, .075, .11, .01), c, .5 + l / 2, y, .07); add(g, bx(l - .06, .018, .112), M.plastic('#050505'), .5 + l / 2, y, .0715); };
  slot(-1.8, .9, M.metal('#a8aeb1')); add(g, bx(.1, .09, .12, .01), blk, 1.45, -1.8, .07); if (h > 3) { slot(-2.2, .25, blk); slot(-2.6, .9, blk); }
  add(g, bx(.86, .27, .012), blk, 1.06, -1.56, .024); add(g, bx(.06, .25, .06, .01), blk, .64, -1.56, .05); add(g, cyl(.022, .05, 12), M.gold(), 1.47, -1.56, .04, P / 2);
  // Chipset plate
  add(g, bx(.72, .62, .1, .03), sink, 1.86, -h + .55, .08); add(g, pl(.62, .52), M.map(X.label('chip' + b.id, 256, 216, null, [[b.tag, 62, .5, .86, b.id === 'galleon' ? '#3d5a66' : '#fff', 'center']], (c, a, d) => { c.strokeStyle = b.acc; c.lineWidth = 9; if (b.socket === 'LGB1700') for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) c.strokeRect(62 + i * 46, 26 + j * 46, 34, 34); else { c.beginPath(); c.arc(128, 74, 48, 0, P); c.moveTo(128, 20); c.lineTo(128, 74); c.lineTo(168, 66); c.closePath(); c.stroke(); } }), { transparent: true, roughness: .35 }), 1.86, -h + .55, .1315);
  if (b.glow) { add(g, bx(.03, 1.3, .03), glow(.05), .425, -.8, .35); add(g, bx(.66, .025, .03), glow(.5), 1.86, -h + .22, .11); }
  // Power, SATA and front headers
  add(g, bx(.11, .52, .13, .01), blk, 2.36, -1.32, .08); for (let i = 0; i < 12; i++) for (const x of [2.337, 2.383]) add(g, bx(.028, .028, .012), M.plastic('#000'), x, -1.095 - i * .041, .143); add(g, bx(.24, .1, .13, .01), blk, .52, -.06, .08);
  for (let i = 0; i < 2; i++) add(g, bx(.14, .16, .1, .01), blk, 2.37, -1.75 - i * .19, .07); for (let i = 0; i < 6; i++) add(g, bx(.16, .05, .08), i % 2 ? blk : M.plastic('#e8e6df'), .5 + i * .23, -h + .06, .05); add(g, cyl(.1, .03, 28), M.smooth(), .72, -h + .5, .04, P / 2);
  add(g, bx(.12, .05, .07), M.plastic('#e8e6df'), 1.5, -.06, .05);
  add(g, bx(.3, .12, .14, .01), M.plastic('#1b4f9c'), 1.78, -h + .09, .07); add(g, bx(.24, .06, .142), blk, 1.78, -h + .09, .072); for (let i = 0; i < 5; i++) for (const y of [0, .045]) add(g, bx(.014, .014, .11), M.gold(), 2.1 + i * .036, -h + .06 + y, .07); add(g, bx(.18, .1, .03), blk, 2.17, -h + .08, .03); add(g, bx(.14, .06, .07), M.plastic('#e8e6df'), 1.3, -h + .16, .05);
  for (const [x, y] of screwSpots(b)) { add(g, new THREE.RingGeometry(.035, .065, 20), M.gold(), x, y, .018); add(g, cyl(.05, .1, 6), M.gold(), x, y, -.06, P / 2); }
  return bake(g);
}
export const screwSpots = b => { if (isReal(b)) return LAYS[b.id].screws; const { w, h } = boardDim(b); return [[.09, -.04], [w - .09, -.05], [.12, -h + .16], [w - .09, -h + .09]]; };

/* Ltell chips are tall with a stepped lid; Royzon chips are square with the notched lid and parts showing in the gaps */
export function makeCpu(c) {
  const g = new THREE.Group(), lt = c.brand === 'Ltell', d = '#23282a', w = lt ? .4 : .45, h = lt ? .49 : .45, lid = M.smooth('#e6e9ea', .42), text = lt ? [[c.brand, 66, .5, .27, d, 'center'], [c.name, 46, .5, .5, d, 'center'], [c.socket, 30, .5, .68, d, 'center'], [`${c.cores} cores`, 26, .5, .82, d, 'center']] : [[c.brand, 40, .5, .22, d, 'center'], ['Royzon', 72, .5, .46, d, 'center'], [c.name.slice(7), 46, .5, .65, d, 'center'], [`${c.socket}, ${c.cores} cores`, 28, .5, .82, d, 'center']];
  add(g, bx(w, h, .025), M.plastic(lt ? '#2b6a4c' : '#23563f', .45));
  if (lt) { add(g, bx(.36, .4, .03, .02), M.metal('#cfd3d5', .2), 0, 0, .025); add(g, bx(.3, .36, .02, .02), lid, 0, 0, .045); for (const x of [-.17, .17]) add(g, bx(.05, .2, .012, .01), M.metal('#cfd3d5', .2), x, 0, .04); }
  else {
    const q = new THREE.Shape(), k = .205, n = .035, o = [.05, .1]; // one side at a time, two notches on each
    for (let i = 0; i < 4; i++) { const c0 = Math.cos(i * P / 2), s0 = Math.sin(i * P / 2), at = (x, y, f) => q[f || 'lineTo'](x * c0 - y * s0, x * s0 + y * c0); at(-k + .05, -k, i ? 'lineTo' : 'moveTo'); for (const x of [-o[1], o[0]]) { at(x, -k); at(x, -k + n); at(x + .05, -k + n); at(x + .05, -k); } at(k - .05, -k); at(k - .05, -k + .03); at(k - .03, -k + .05); at(k, -k + .05); }
    add(g, extr(q, .032, .003), lid, 0, 0, .02); for (let i = 0; i < 4; i++) for (const x of [-o[1] + .025, o[0] + .025]) for (const e of [-.012, .012]) { const a = i * P / 2, y = -k + .012; add(g, bx(.014, .02, .012), M.plastic(e > 0 ? '#c7b08a' : '#7a6248'), (x + e) * Math.cos(a) - y * Math.sin(a), (x + e) * Math.sin(a) + y * Math.cos(a), .018, 0, 0, a); }
  }
  add(g, pl(.27, .31), M.map(X.label('cpu' + c.id, 256, 290, null, text), { transparent: true, roughness: .6 }), 0, 0, .0565);
  add(g, new THREE.CircleGeometry(.012, 3), M.gold(), -w / 2 + .02, -h / 2 + .02, .0135); return bake(g);
}

/* Coolers: origin on top of the processor */
export function makeCooler(c, dim) {
  const g = new THREE.Group(), al = M.metal('#d4d8da', .22);
  if (c.kind === 'low') { add(g, bx(.42, .42, .08, .02), M.copper(), 0, 0, .04); for (let i = 0; i < 44; i++) { const a = i / 44 * 2 * P; add(g, bx(.3, .014, .3), al, Math.cos(a) * .3, Math.sin(a) * .3, .22, 0, 0, a + .3); } add(g, cyl(.17, .3, 28), M.copper(), 0, 0, .22, P / 2); const f = fan({ s: .98, n: 7, frame: '#cbb79a', blade: '#6d4a35' }); f.position.z = .5; g.add(live(f)); return bake(g); }
  if (c.kind === 'aio') {
    // Pump: a plate that covers the socket, held by the two mounting screws, with the round head low on top of it
    add(g, bx(.72, .74, .035, .06), M.plastic('#1d2022', .5), 0, 0, .105); add(g, bx(.2, .98, .04, .05), M.metal('#b9bec1', .25), 0, 0, .15);
    add(g, cyl(.31, .1, 48), M.metal('#b9bec1', .25), 0, 0, .08, P / 2); add(g, cyl(.35, .19, 48, .33), M.plastic('#15181a', .35), 0, 0, .245, P / 2); add(g, new THREE.TorusGeometry(.315, .022, 10, 60), glow(.3), 0, 0, .345);
    add(g, new THREE.CircleGeometry(.3, 48), mk('eel', () => { const t = X.label('eel', 256, 256, '#0a0c0d', [], x => { x.lineCap = 'round'; x.strokeStyle = '#8fe6df'; x.lineWidth = 15; x.beginPath(); for (let a = 0; a < 11; a += .1) x[a ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * (24 + a * 6.6), 128 + Math.sin(a) * (24 + a * 6.6)); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(129, 220, 5, 0, 7); x.fill(); }); return new THREE.MeshPhysicalMaterial({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: .5, roughness: .1, clearcoat: 1 }); }), 0, 0, .343);
    // Radiator under the roof
    const oy = dim.H - .24 - (dim.top - .86), rx = .29, z0 = .84; add(g, bx(2.74, .26, 1.2, .03), M.powder('#1b1d1f'), rx, oy, z0); for (let i = 0; i < 60; i++) add(g, bx(.012, .27, 1.02), M.metal('#33383b', .3), rx - 1.2 + i * .0405, oy, z0);
    for (let i = 0; i < 2; i++) { const f = fan({ rgb: 1, i: .3 + i * .25, frame: '#1a1c1e', blade: '#cfd6d8', art: '#8fe6df' }); f.rotation.x = -P / 2; f.position.set(rx - .61 + i * 1.22, oy - .26, z0); g.add(live(f)); }
    // Tubes: an elbow at the pump turns each one outwards, so they go over the memory (which stands .5 high here) and up to the radiator
    const cap = M.smooth('#9ea4a7');
    for (const s of [0, 1]) {
      const y = .12 - s * .24, up = .74 + s * .14, end = .68 + s * .32;
      add(g, cyl(.07, .16, 16), cap, .35, y, .24, 0, 0, P / 2); add(g, new THREE.SphereGeometry(.082, 20, 14), cap, .395, y, .24); add(g, cyl(.075, .16, 16), cap, .395, y, .32, P / 2);
      add(g, tube([V(.395, y, .34), V(.395, y, .5), V(.48, y + .04, up - .04), V(.72, y + .13, up + .03), V(1.05, y + .28, up + .04), V(1.38, oy * .5 + .02 - s * .04, up + .02 + s * .02), V(1.575, oy - .42, end), V(1.585, oy - .1, end)], .062, 64, 12), mk('sleeve', () => Std({ color: '#1a1c1d', roughness: .85, normalMap: X.powderN() })));
    }
    return bake(g);
  }
  const two = c.kind === 'twin', H = c.h / 100 - .06, fin = (x, w) => { const s = new THREE.Shape(); s.moveTo(-w / 2, -.58); s.lineTo(w / 2, -.58); s.lineTo(w / 2 - .04, 0); s.lineTo(w / 2, .58); s.lineTo(-w / 2, .58); s.lineTo(-w / 2 + .04, 0); const q = new THREE.ExtrudeGeometry(s, { depth: .012, bevelEnabled: false }); for (let z = .42; z < H - .1; z += .038) add(g, q, al, x, 0, z); add(g, bx(w + .02, 1.18, .04, .015), two ? M.metal('#c79a5b', .2) : M.powder('#24282b'), x, 0, H - .06); };
  add(g, bx(.42, .42, .12, .02), M.smooth('#d9dcde', .2), 0, 0, .06); add(g, bx(.12, .9, .05, .02), M.metal('#a9aeb1'), 0, 0, .16);
  const xs = two ? [-.27, .33] : [-.06]; xs.forEach(x => fin(x, two ? .4 : .5)); for (let i = 0; i < (two ? 6 : 4); i++) { const y = -.2 + i * .4 / (two ? 5 : 3), x = two ? xs[i % 2] : -.06 + (i % 2 ? .1 : -.1); add(g, tube([V(0, y, .1), V(x * .5, y * 1.4, .2), V(x, y * 2.1, .36), V(x, y * 2.1, H - .02)], .03, 24, 10), M.copper()); add(g, new THREE.SphereGeometry(.03, 10, 8), M.copper(), x, y * 2.1, H - .02); }
  add(g, pl(.3, .3), M.map(X.label('dn' + c.kind, 128, 128, null, [], q => X.dandelion(q, 64, 64, 54, two ? '#5a3c1c' : '#e8dcc0')), { transparent: true }), xs[0], 0, H - .039);
  const f = fan({ frame: '#cbb79a', blade: '#6d4a35' }); f.rotation.y = -P / 2; f.position.set(two ? .03 : .32, 0, H * .55 + .12); if (two) { const f2 = f.clone(); f2.position.x = .66; f2.scale.setScalar(.98); g.add(live(f2)); f.scale.z = .75; } g.add(live(f)); return bake(g);
}

export function makeRam(r, sticks = [.1, .3]) {
  const g = new THREE.Group(), s = r.mem === 'DDR4' ? .32 : .4; for (const x of sticks) {
    add(g, bx(.02, 1.32, .3), M.plastic('#123b2c'), x, 0, .17); add(g, bx(.022, 1.24, .05), M.gold(), x, 0, .035); add(g, bx(.066, 1.32, s, .015), M.metal(r.col, .3), x, 0, .1 + s / 2); for (let i = 0; i < 7; i++) add(g, bx(.07, .03, s * .6), M.metal(r.col, .5), x, -.45 + i * .15, .12 + s / 2);
    if (r.glow) for (let i = 0; i < 6; i++) add(g, bx(.056, .212, .09, .02), glow(.5 + i * .07), x, -.545 + i * .218, .13 + s); else add(g, bx(.05, 1.0, .03, .01), M.metal('#d8dcde', .2), x, 0, .11 + s);
    add(g, pl(.7, .16), M.map(X.label('ram' + r.id, 512, 118, null, [[`${r.name}`, 92, .5, .78, r.id === 'p32' ? '#2a2d30' : '#fff', 'center']]), { transparent: true }), x + .037, 0, .1 + s / 2, 0, P / 2, P / 2);
  } return bake(g);
}

export function makeStorage(s) {
  const g = new THREE.Group(); if (s.kind === 'm2') { add(g, bx(.8, .22, .02), M.plastic('#11301f')); add(g, bx(.7, .215, .05, .012), M.metal(s.tb > 1 ? '#b9793d' : '#3a3f42', .25), .03, 0, .035); for (let i = 0; i < 5; i++) add(g, bx(.7, .012, .02), M.metal('#15171a'), .03, -.07 + i * .035, .06); add(g, bx(.03, .2, .022), M.gold(), -.39, 0, 0); add(g, pl(.36, .1), M.map(X.label('m2' + s.id, 256, 72, s.tb > 1 ? '#7d4c20' : '#22272a', [[s.name, 56, .5, .77, '#fff', 'center']])), .1, 0, .0725); return bake(g); }
  const hdd = s.kind === 'hdd', w = hdd ? 1.0 : .7, h = hdd ? 1.47 : 1.0, d = hdd ? .26 : .07; add(g, bx(w, h, d, .025), hdd ? M.metal('#a9afb2', .35) : M.metal('#2c3134', .3), 0, 0, d / 2 + .02);
  if (hdd) { add(g, cyl(.4, .02, 48), M.metal('#c3c8ca', .15), 0, .22, d + .02, P / 2); add(g, cyl(.1, .03, 32), M.smooth(), 0, .22, d + .025, P / 2); add(g, pl(.8, .42), M.map(X.label('hdd', 512, 270, '#efe9da', [['Seagait', 110, .05, .42, '#2f7d3b'], [s.name + ' GB', 62, .05, .72, '#22272a'], ['7200 rpm', 38, .05, .9, '#22272a']])), 0, -.44, d + .0215); for (const x of [-.42, .42]) for (const y of [-.66, 0, .66]) add(g, cyl(.028, .02, 6), M.smooth('#666'), x, y, d + .02, P / 2); }
  else add(g, pl(.6, .86), M.map(X.label('ssd', 384, 550, '#2c3134', [['Samsong', 90, .08, .2, '#fff'], [s.name, 52, .08, .31, '#aab0b3']], (c, a, b) => { ['#23272a', '#1b1e21', '#15181a', '#33383c'].forEach((q, i) => { c.fillStyle = q; c.beginPath(); c.moveTo(0, b * (.5 + i * .12)); c.bezierCurveTo(a * .4, b * (.36 + i * .12), a * .6, b * (.66 + i * .12), a, b * (.48 + i * .12)); c.lineTo(a, b); c.lineTo(0, b); c.fill(); }); })), 0, 0, d + .0215);
  add(g, bx(.42, .06, .05), M.plastic('#0b0c0d'), 0, -h / 2, .06); return bake(g);
}

/* Graphics card: origin at the slot, rear bracket on the left, fans face down */
export function makeGpu(p) {
  const g = new THREE.Group(), L = p.len / 100, T = p.th, D = 1.22, nv = p.brand === 'Nvidio', body = M.metal(p.col, .4), dk = M.plastic('#121314', .5), acc = M.metal(p.acc, .25);
  add(g, bx(.03, T + .32, 1.18), M.metal('#b3b8bb'), 0, -T / 2 + .06, .56); for (let i = 0; i < 4; i++) { add(g, bx(.036, .075, .2), M.plastic('#0b0c0d'), 0, -.06, .24 + i * .26); add(g, bx(.034, .1, .23, .01), M.smooth('#8f9497', .3), 0, -.06, .24 + i * .26); } for (let i = 0; i < 9; i++) add(g, bx(.036, .1, .05), M.plastic('#0b0c0d'), 0, -.24, .2 + i * .1); add(g, bx(L - .1, .02, D - .1), M.plastic('#0e1517'), L / 2, -.01, .66); add(g, bx(.86, .02, .12), M.gold(), .96, -.01, .04);
  add(g, bx(L, .035, D, .015), body, L / 2 + .02, .03, .68);
  add(g, pl(L - .08, D - .06), M.map(X.label('bp' + p.id, 1024, Math.round(1024 * (D - .06) / (L - .08)), null, [[p.name.split(' ')[0], 110, .05, .34, p.acc], [p.tag, 180, .05, .8, '#f1efea']], (c, w, h) => { c.strokeStyle = p.acc; c.lineWidth = 5; for (let i = 0; i < 11; i++) { c.globalAlpha = .9 - i * .07; c.beginPath(); if (nv) { const x = w * .6 + i * 12, z = i * 7; c.moveTo(x, z); c.lineTo(w * .8 - (5 - i) * 4, h / 2); c.lineTo(x, h - z); c.moveTo(w - i * 12, z); c.lineTo(w * .8 + (5 - i) * 4, h / 2); c.lineTo(w - i * 12, h - z); } else { const x = w * .62 + i * 34; c.moveTo(x, h); c.lineTo(x + 70, h * .55); c.lineTo(x + 40, 0); } c.stroke(); } c.globalAlpha = 1; }), { transparent: true, metalness: .4, roughness: .35 }), L / 2 + .02, .0485, .68, -P / 2);
  for (let i = 0; i < L / .035 - 4; i++) add(g, bx(.01, T - .16, D - .16), M.metal('#c2c7c9', .3), .1 + i * .035, -T / 2, .68);
  // Shroud with fan openings
  const n = p.fans, S = Math.min(1.12, (L - .12) / n), sh = new THREE.Shape(), c = .12; sh.moveTo(c, 0); sh.lineTo(L - c, 0); sh.lineTo(L, c); sh.lineTo(L, D - c); sh.lineTo(L - c, D); sh.lineTo(c, D); sh.lineTo(0, D - c); sh.lineTo(0, c); const cs = [...Array(n)].map((_, i) => L * (i + .5) / n); cs.forEach(x => { const h = new THREE.Path(); h.absarc(x, D / 2, S / 2 - .03, 0, 2 * P, true); sh.holes.push(h); });
  add(g, extr(sh, .06, .015), body, .02, -T + .05, .07, P / 2); for (const z of [.08, D + .06]) add(g, bx(L - .1, T * .5, .03, .012), z > 1 ? body : dk, L / 2 + .02, -T * .62, z); add(g, bx(.03, T - .1, D - .1), dk, L + .01, -T / 2, .68);
  cs.forEach((x, i) => { add(g, new THREE.TorusGeometry(S / 2 - .035, .018, 8, 48), p.glow ? glow(.6 + i * .12) : acc, x + .02, -T - .015, .68, P / 2); const f = fan({ bare: 1, s: S, n: 11, frame: '#161718', blade: nv ? '#2b2e30' : '#232324', art: p.acc }); f.rotation.x = P / 2; f.position.set(x + .02, -T + .06, .68); g.add(live(f)); });
  // Nvidio: a metal frame that crosses in the middle. Raydeon: red fins between plain black fans.
  if (nv) { for (const z of [.1, D + .04]) add(g, bx(L, .05, .06, .015), acc, L / 2 + .02, -T - .02, z); for (const x of [.03, L]) add(g, bx(.06, .05, D, .015), acc, x, -T - .02, .68); if (n > 1) { const a = Math.atan2(D - .1, .62); for (const s of [-1, 1]) add(g, bx(Math.hypot(D - .1, .62), .05, .07, .015), acc, L / 2 + .02, -T - .02, .68, 0, s * a); } }
  else for (let i = 0; i < n - 1; i++) for (const k of [-.05, 0, .05]) add(g, bx(.022, .03, D * .8, .008), acc, L * (i + 1) / n + .02 + k, -T - .02, .68);
  // Edge the player sees through the glass
  add(g, bx(L * .62, .1, .03, .012), acc, L * .4, -T * .2, D + .065); if (p.glow) add(g, bx(L * .92, .028, .03, .01), glow(.7), L / 2 + .02, -T * .92, D + .07);
  add(g, pl(.95, .17), M.map(X.label('ge' + p.id, 512, 92, null, [[p.name, 74, .5, .77, nv ? '#17191a' : '#fff', 'center']]), { transparent: true, roughness: .4 }), L * .3, -T * .2, D + .0815); add(g, bx(.3, .12, .1, .01), M.plastic('#0b0c0d'), L * .7, -.07, D + .02);
  return bake(g);
}
export const gpuPlug = p => isReal(p) ? p.plug : [p.len / 100 * .7, -.07, 1.3];

/* Power supply: origin at its lower rear corner */
export function makePsu(p) {
  const g = new THREE.Group(), w = 1.5, h = .86, d = 1.5; add(g, bx(w, h, d, .03), M.powder(p.col), w / 2, h / 2, d / 2);
  add(g, pl(1.3, .62), M.map(X.label('psu' + p.id, 640, 305, null, [[p.brand, 80, .04, .32, '#fff'], [String(p.w), 200, .04, .9, '#fff'], ['watts', 60, .66, .9, '#fff']], (c, a, b) => { c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, 0, a, b); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 7; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(430 + i * 50, 170); c.bezierCurveTo(400 + i * 50, 120, 470 + i * 50, 90, 440 + i * 50, 36); c.stroke(); } }), { transparent: true, roughness: .45 }), w / 2, h / 2, d + .002);
  const f = fan({ s: 1.3, bare: 1, n: 7 }); f.rotation.x = -P / 2; f.position.set(w / 2, h - .06, d / 2); g.add(live(f)); add(g, new THREE.CircleGeometry(.62, 48), M.plastic('#08090a', .8), w / 2, h + .002, d / 2, -P / 2); for (let i = 1; i < 6; i++) add(g, new THREE.TorusGeometry(i * .12, .012, 6, 48), M.smooth('#9aa0a3', .3), w / 2, h + .02, d / 2, P / 2); for (let i = 0; i < 4; i++) add(g, bx(1.24, .014, .014), M.smooth('#9aa0a3', .3), w / 2, h + .02, d / 2, 0, i * P / 4);
  add(g, pl(1.4, .78), M.perf('#0a0b0c', 'holes', 2.8, 1.5), -.004, h / 2, d / 2, 0, -P / 2); add(g, bx(.03, .3, .42, .01), M.plastic('#0b0c0d'), -.01, .5, 1.2); for (const [y, z] of [[.05, 0], [-.05, -.08], [-.05, .08]]) add(g, bx(.034, .07, .025), M.smooth('#aeb3b5', .3), -.014, .5 + y, 1.2 + z); add(g, bx(.03, .22, .16, .01), M.plastic('#0b0c0d'), -.01, .5, .82); const rk = live(new THREE.Group()); rk.name = 'rocker'; add(rk, bx(.03, .17, .11, .01), M.plastic('#1b1d1f', .3)); add(rk, bx(.002, .04, .008), M.plastic('#fff'), -.017, .045, 0); add(rk, new THREE.TorusGeometry(.018, .004, 6, 18), M.plastic('#fff'), -.017, -.045, 0, 0, P / 2); rk.position.set(-.025, .5, .82); g.add(rk);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) add(g, bx(.03, .16, .26, .01), M.plastic('#0a0b0c'), w + .005, .28 + r * .3, .26 + i * .33); return bake(g);
}

const H1 = d => d.H - .3;
export function makeFans(f, dim) {
  const g = new THREE.Group(), o = { frame: f.frame, blade: f.blade, rgb: f.glow, art: f.glow ? '#8a9296' : '#e8dcc0' }, put = (x, y, z, i) => { const q = fan({ ...o, i }); q.rotation.y = -P / 2; q.position.set(x, y, z); g.add(q); }; put(-1.98, dim.top - .65, 1.05, 0); const n = f.n - 1, t = dim.H - 1.35; if (dim.side) { for (let i = 0; i < n; i++) { const q = fan({ ...o, i: .35 + i * .3 }); q.position.set(dim.xf - .68, H1(dim) - .66 - i * 1.23, .2); g.add(q); } return g; } for (let i = 0; i < n; i++) put(dim.xf - .2, n > 1 ? t - i * 1.25 : 2.2, .98, .35 + i * .3); return g;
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
// The shell comes as a model. The mesh panels, glass, slot covers and power button are added here.
function evoCase(c, g) {
  const d = caseDim(c), { xb, xf, H, zd } = d, b = M.powder(c.body), s = new THREE.Group();
  add(s, pl(3.7, 2.1), M.perf(c.body, 'fine', 11, 6), 0, H - .035, 1.05, -P / 2); add(s, pl(3.7, 1.75), M.perf(c.body, 'fine', 11, 5), 0, .4, 1.1, -P / 2); add(s, bx(1.75, 4, .03), b, -1.15, 2.5, .03);
  add(s, cyl(.085, .035, 28), M.smooth('#d9dbdc', .3), xf - .2, H + .002, zd - .3); add(s, new THREE.TorusGeometry(.098, .008, 8, 32), led, xf - .2, H + .004, zd - .3, P / 2);
  const cov = live(new THREE.Group()); cov.name = 'covers'; for (const y of [1.965, 1.735]) add(cov, bx(.02, .2, 1.18, .006), b, xb + .05, y, .74); s.add(cov); bake(s); g.add(s);
  const pane = add(g, bx(.03, H - .75, zd - .15, .006), M.glass(), xf - .02, H / 2 + .08, zd / 2 + .05); pane.castShadow = false; pane.renderOrder = 6;
  g.add(caseDoor(c, d)); g.userData.btn = V(xf - .2, H, zd - .3); return g;
}
/* A real model, cloned, with the bits the game has to move added on */
function tidy(g, n) { const dim = n === 'b550' ? .62 : /^evo_/.test(n) ? .8 : 0; g.scene.traverse(m => { if (!m.isMesh) return; const t = m.material; if (dim && !t.userData.dim) { t.userData.dim = 1; t.color.multiplyScalar(dim); t.side = THREE.DoubleSide; } if (/^(rgb|rgbs|rgb2)$/.test(t.name)) { t.map = null; t.metalness = 0; t.userData.i = .3 + lit.length % 5 * .1; if (!lit.includes(t)) lit.push(t); } if (t.emissiveMap && !embers.includes(t)) embers.push(t); }); }
export const embers = [];
export const need = p => { const l = [p?.glb, p?.extra].filter(n => n && !ready(n) && !lost.has(n)); return l.length ? Promise.all(l.map(n => load(n, g => tidy(g, n)).then(g => { if (!g) lost.add(n); return g; }))).then(a => a.some(Boolean)) : null; };
const lost = new Set();
function real(cat, p, sticks = LAY.sticks) {
  const src = ready(p.glb).scene, g = new THREE.Group(), put = () => { const o = src.clone(); o.traverse(m => { if (/^rotor/.test(m.name)) m.userData.rotor = true; }); g.add(o); return o; };
  if (cat === 'ram') { for (const x of sticks) put().position.x = x; return g; } put(); if (cat === 'case') return evoCase(p, g);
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
export function makeShow(cat, p) { if (cat !== 'fans') { const o = make(cat, p); if (cat === 'gpu') o.rotation.set(-1.15, .12, .1); if (cat === 'cooler') o.rotation.set(-.6, -.7, 0); if (cat === 'ram') o.rotation.set(0, -.9, 0); return o; } const g = new THREE.Group(); for (let i = 0; i < p.n; i++) { const q = fan({ frame: p.frame, blade: p.blade, rgb: p.glow, i: i * .3, art: p.glow ? '#8a9296' : '#e8dcc0' }); q.position.set(i * .62, 0, -i * .55); g.add(q); } return g; }

/* Screws, driver, paste, cables */
export function screw() { const g = new THREE.Group(); add(g, cyl(.05, .035, 20, .042), M.smooth('#d5d9db', .2), 0, 0, .018, P / 2); for (const a of [0, P / 2]) add(g, bx(.06, .012, .006), M.plastic('#0b0b0b'), 0, 0, .036, 0, 0, a); add(g, cyl(.02, .1, 10), M.smooth('#9a9fa2', .3), 0, 0, -.04, P / 2); return bake(g); }
// Protective film that comes stuck to the bottom of every new cooler
export function film() { const g = new THREE.Group(), m = mk('film', () => new THREE.MeshPhysicalMaterial({ color: '#4fa3e0', transparent: true, opacity: .55, roughness: .1, side: THREE.DoubleSide })); add(g, bx(.44, .44, .008), m); add(g, bx(.3, .14, .008), m, .33, -.1, 0); add(g, pl(.26, .1), M.map(X.label('film', 256, 100, null, [['PEEL', 76, .5, .76, '#fff', 'center']]), { transparent: true, side: THREE.DoubleSide }), .34, -.1, .006); return g; }
export function driver(c = '#e0a52a') { const g = new THREE.Group(); add(g, cyl(.028, 1.1, 12), M.smooth('#dfe3e5', .15), 0, 0, .55, P / 2); add(g, cyl(.13, .75, 8, .11), M.enamel(c), 0, 0, 1.45, P / 2); add(g, cyl(.09, .12, 24), M.plastic('#1b1d1f'), 0, 0, 1.06, P / 2); add(g, new THREE.SphereGeometry(.115, 20, 12), M.enamel(c), 0, 0, 1.82); return bake(g); }
export function pasteBlob() { const m = new THREE.Mesh(new THREE.SphereGeometry(.1, 28, 16), M.plastic('#b9bfc2', .3)); m.scale.set(.01, .01, .01); return m; }
export function cable(paths, { n = 6, r = .026, c = '#e9e3d4', c2, plug, rows = 1 }) {
  const g = new THREE.Group(), tubes = []; for (const pts of paths) { const cv = new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal'); for (let i = 0; i < n; i++) { const k = (i % (n / rows)) - (n / rows - 1) / 2, row = Math.floor(i / (n / rows)) - (rows - 1) / 2, off = pts.map((p, j) => { const t = cv.getTangent(j / (pts.length - 1)), side = V(0, 1, 0).cross(t); if (side.lengthSq() < .15) side.set(0, 0, 1); side.normalize(); const up = t.clone().cross(side); if (plug?.v) { const w = j / (pts.length - 1); if (pts === paths.at(-1)) side.lerp(V(0, 1, 0), w).normalize(); } return V(...p).addScaledVector(side, k * r * 2.15).addScaledVector(up, row * r * 2.1); });
        const m = add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(off, false, 'centripetal'), 40, r, 7), mk('cb' + (c2 && i % 3 === 0 ? c2 : c), () => Std({ color: c2 && i % 3 === 0 ? c2 : c, roughness: .8, normalMap: X.powderN(), normalScale: new THREE.Vector2(.8, .8) }))); m.receiveShadow = false; tubes.push(m); } }
  if (plug) { const q = add(g, bx(...plug.s, .012), M.plastic(plug.c || '#101214', .45), ...plug.at); q.name = 'plug'; }
  g.userData.grow = t => { const N = paths.length, per = n; tubes.forEach((m, i) => { const seg = Math.floor(i / per), u = Math.max(0, Math.min(1, t * N - seg)), tot = m.geometry.index.count; m.geometry.setDrawRange(0, Math.floor(u * 40) * tot / 40); }); g.children.forEach(o => { if (o.name === 'plug') o.visible = t > .97; }); }; return g;
}

/* The workshop */
export function room(screenTex) {
  const g = new THREE.Group(), wallM = Std({ map: X.pegboard(), roughness: .75 }), plainM = Std({ roughness: .85, normalMap: X.plaster() }), benchM = Std({ map: X.wood(), normalMap: X.woodN(), roughness: .48, envMapIntensity: .8 }), matM = Std({ map: X.mat(), roughness: .82 });
  const flat = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = add(g, geo, m, x, y, z, rx, ry, rz); live(o); return o; };
  flat(pl(26, 14), wallM, 0, 7, -2.6).castShadow = false; flat(pl(60, 9), plainM, 0, 17.5, -2.62); flat(pl(60, 40), plainM, 0, 3, -2.66);
  for (const y of [-.05, 14]) add(g, bx(26.3, .22, .12, .03), M.walnut(), 0, y, -2.55); for (const x of [-13.1, 13.1]) add(g, bx(.22, 14, .12, .03), M.walnut(), x, 7, -2.55);
  flat(bx(30, .5, 9.5, .06), benchM, 0, -.39, 1.6); flat(bx(7.6, .035, 5, .015), matM, -.2, -.125, 1.1);
  const wire = M.smooth('#c5cacc', .25), peg = (x, y) => add(g, tube([V(x, y, -2.6), V(x, y, -2.35), V(x, y + .1, -2.3)], .025, 10, 6), wire);
  // Hung tools
  ['#e0a52a', '#c8402b', '#2f8f9d', '#e8dcc0'].forEach((c, i) => { const d = driver(c); d.rotation.x = -P / 2; d.position.set(-6.1 + i * .55, 6.9 - (i % 2) * .1, -2.32); d.scale.setScalar(1 + (3 - i) * .12); d.rotation.x = P / 2; g.add(d); peg(-6.1 + i * .55, 5.55); });
  const sp = (x, y, s, c) => { const q = new THREE.Shape(); q.absarc(0, 0, .3, .5, 2 * P - .5 + .0, false); q.lineTo(.12, -.1); q.lineTo(.12, .1); const m = M.smooth(c, .28), h = add(g, extr(q, .06, .015), m, x, y, -2.4, 0, 0, P / 2); h.scale.setScalar(s); add(g, bx(.17 * s, 1.7 * s, .07, .03), m, x, y - 1.05 * s, -2.37); add(g, new THREE.TorusGeometry(.17 * s, .065 * s, 10, 28), m, x, y - 2 * s, -2.37); }; sp(-3.4, 7.1, 1, '#c9ced1'); sp(-2.7, 7.05, .82, '#c9ced1'); sp(-2.1, 7.0, .66, '#c9ced1');
  for (let i = 0; i < 5; i++) add(g, new THREE.TorusGeometry(.52 - i * .012, .035, 8, 40), M.plastic(i % 2 ? '#d5583c' : '#e8dcc0', .7), -8 + i * .012, 5.4 - i * .02, -2.42 + i * .05); peg(-8, 5.9);
  flat(bx(2.5, 3.5, .08, .02), M.walnut(), 8.8, 7.3, -2.5); flat(pl(2.24, 3.24), M.map(X.poster(), { roughness: .6 }), 8.8, 7.3, -2.455);
  // Shelf of boxed stock
  add(g, bx(6.4, .12, 1.3, .03), M.walnut(), 2, 7.4, -1.95); for (const x of [-.6, 4.6]) add(g, bx(.08, .7, 1, .02), M.powder('#1c1f21'), x, 7.05, -2.05);
  [['#4f8a1e', '#1c2417', 'GeFors', 1.7, 1.15], ['#b51d23', '#3a1012', 'Raydeon', 1.5, 1], ['#e0a52a', '#a86a14', 'Dandelion', 1.25, 1.25], ['#1d63b8', '#0f3568', 'Ltell', .8, .8]].reduce((x, [a, b, t, w, h]) => { add(g, bx(w, h, .8), M.plastic(a, .6), x + w / 2, 7.46 + h / 2, -1.95, 0, (x * 7 % 3 - 1) * .05); add(g, pl(w * .99, h * .98), M.map(X.box(a, b, t)), x + w / 2, 7.46 + h / 2, -1.548, 0, (x * 7 % 3 - 1) * .05).position.z += .005; return x + w + .13; }, -1.1);
  // Monitor
  const mo = live(new THREE.Group()); mo.position.set(6.15, 0, -.35); mo.rotation.y = -.42; add(mo, bx(4.7, 2.85, .16, .07), M.powder('#1b1e20'), 0, 2.55, 0); add(mo, bx(1.4, .9, .4, .1), M.powder('#1b1e20'), 0, 2.5, -.2); add(mo, bx(.4, 2.2, .12, .04), M.metal('#a9afb2'), 0, 1.2, -.36); add(mo, bx(1.7, .07, 1.2, .03), M.metal('#a9afb2'), 0, -.09, -.1); const face = add(mo, pl(4.5, 2.53), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: true }), 0, 2.6, .086); face.name = 'screen'; g.add(mo);
  // Lamp, mug, screw dish, plant
  const br = M.metal('#c79a5b', .2); add(g, cyl(.62, .1, 40, .56), br, -7.4, -.09, .2); add(g, tube([V(-7.4, 0, .2), V(-7.5, 2.2, .1), V(-7.1, 4.1, 0), V(-6.2, 4.7, .3)], .055, 40, 10), br); add(g, new THREE.CylinderGeometry(.22, .8, .75, 48, 1, true), mk('shade', () => Std({ color: '#c8402b', roughness: .35, side: THREE.DoubleSide })), -5.95, 4.45, .45, .15, 0, .45); live(add(g, new THREE.SphereGeometry(.22, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 2) }), -5.82, 4.25, .5)).castShadow = false;
  const mug = '#e8dcc0'; add(g, new THREE.CylinderGeometry(.36, .33, .8, 40, 1, true), mk('mug', () => new THREE.MeshPhysicalMaterial({ color: mug, roughness: .35, clearcoat: .8, side: THREE.DoubleSide })), 4.2, .27, 3.3); add(g, new THREE.CircleGeometry(.345, 36), M.plastic('#2a150b', .12), 4.2, .52, 3.3, -P / 2); add(g, new THREE.TorusGeometry(.22, .055, 10, 28), M.enamel(mug), 4.6, .27, 3.3);
  add(g, new THREE.CylinderGeometry(.6, .45, .16, 40, 1, true), mk('dish', () => Std({ color: '#aeb4b7', metalness: 1, roughness: .3, side: THREE.DoubleSide })), 3.5, -.04, 1.9); add(g, new THREE.CircleGeometry(.46, 36), M.metal('#9aa0a3'), 3.5, -.1, 1.9, -P / 2); X.reseed(99); for (let i = 0; i < 16; i++) { const s = screw(); s.scale.setScalar(1.5); s.position.set(3.5 + (X.rnd() - .5) * .7, -.05, 1.9 + (X.rnd() - .5) * .6); s.rotation.set(X.rnd() * 6, X.rnd() * 6, 0); g.add(s); }
  const pot = V(-9.4, 0, -1); add(g, cyl(.6, 1.1, 40, .78), M.plastic('#b9593a', .8), pot.x, .42, pot.z); add(g, cyl(.7, .04, 32), M.plastic('#2a1a12', 1), pot.x, .95, pot.z); const leaf = new THREE.Shape(); leaf.moveTo(0, 0); leaf.bezierCurveTo(.55, .5, .4, 1.4, 0, 1.9); leaf.bezierCurveTo(-.4, 1.4, -.55, .5, 0, 0); const lg = new THREE.ShapeGeometry(leaf, 14), lp = lg.attributes.position; for (let i = 0; i < lp.count; i++) lp.setZ(i, -(lp.getY(i) ** 2) * .2 + Math.abs(lp.getX(i)) * .35); lg.computeVertexNormals(); const lm = Std({ color: '#3f7a3c', roughness: .5, side: THREE.DoubleSide }); for (let i = 0; i < 13; i++) { const s = .8 + X.rnd() * .7, e = new THREE.Group(); const m = add(e, lg, lm, 0, .1, .1, .3 + X.rnd() * .5); m.scale.setScalar(s); e.position.set(pot.x, .95, pot.z); e.rotation.y = i * 2.4; g.add(e); }
  bake(g); return { g, wallM, plainM, benchM, matM };
}
