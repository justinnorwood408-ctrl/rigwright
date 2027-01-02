// PC cases. x runs from the rear wall (xb) to the front (xf), y is up from the mat, z runs from behind the board to the side glass (zd).
// 1 unit is 100 mm.
import * as THREE from 'three';
import { P, V, mk, Std, M, glow, led, add, bx, cyl, pl, ring, tube, extr, poly, rect, live, bake, many } from './kit.js';
import * as X from './textures.js';

const F = '"Barlow Condensed", "Arial Narrow", sans-serif', CUT = .62;   // how much of the front corner the wrap-around case loses
export const caseDim = c => ({ xb: -2.15, xf: c.xf, H: c.H, zd: c.zd, side: !!c.side, top: c.top ?? (c.forms.includes('ATX') ? 4.42 : 3.8), rear: !!c.rear });
const pale = c => parseInt(c.slice(1, 3), 16) > 180;

/* ------------------------------------------------------------ building blocks */
/* Punched steel with real holes. hole(x, y) says how open each cell is: 1 fully, 0 solid, nothing at all if it returns null. */
export function lattice(w, h, p, wall, d, kind, hole = () => 1, bev = 0, free = 0) {
  const pos = [], nor = [], tri = (a, b, c, n) => { pos.push(...a, ...b, ...c); nor.push(...n, ...n, ...n); }, up = [0, 0, 1], hex = kind === 'hex', hh = p * Math.sqrt(3) / 2, inr = hex ? p / 2 : p * Math.sqrt(3) / 6;
  const cell = (cx, cy, pts) => {
    const k = hole(cx, cy), n = pts.length; if (k == null || Math.abs(cx) > w / 2 + p * .7 || Math.abs(cy) > h / 2 + p * .7) return; if (k <= 0 && !free) pts = pts.map(q => [Math.max(-w / 2, Math.min(w / 2, q[0])), Math.max(-h / 2, Math.min(h / 2, q[1]))]); if (k <= 0) { for (let i = 0; i < n; i++) tri([cx, cy, 0], [...pts[i], 0], [...pts[(i + 1) % n], 0], up); return; }
    const s = Math.max(.05, (inr - wall / 2) * k / inr), s0 = Math.min(.98, s + bev / inr), at = (q, e, z) => [cx + (q[0] - cx) * e, cy + (q[1] - cy) * e, z];
    for (let i = 0; i < n; i++) {
      const A = pts[i], B = pts[(i + 1) % n], l = Math.hypot(B[0] - A[0], B[1] - A[1]), nx = -(B[1] - A[1]) / l, ny = (B[0] - A[0]) / l, a = at(A, s0, 0), b = at(B, s0, 0); tri([...A, 0], [...B, 0], b, up); tri([...A, 0], b, a, up);
      let a1 = a, b1 = b; if (bev) { a1 = at(A, s, -bev); b1 = at(B, s, -bev); const m = [nx * .707, ny * .707, .707]; tri(a, b, b1, m); tri(a, b1, a1, m); } const a2 = [a1[0], a1[1], -d], b2 = [b1[0], b1[1], -d], m = [nx, ny, 0]; tri(a1, b1, b2, m); tri(a1, b2, a2, m);
    }
  };
  const R = Math.ceil(h / hh) + 1, C = Math.ceil(w / p) + 1; if (hex) { const c = p / Math.sqrt(3); for (let r = 0; r < R; r++) for (let i = 0; i < C; i++) { const x = (i - (C - 1) / 2) * p + (r % 2 ? p / 2 : 0), y = (r - (R - 1) / 2) * hh; cell(x, y, [...Array(6)].map((_, j) => [x + Math.cos((30 + j * 60) * P / 180) * c, y + Math.sin((30 + j * 60) * P / 180) * c])); } }
  else for (let r = 0; r < R; r++) for (let i = 0; i < C * 2; i++) { const x = (i - C) * p / 2 - p / 4, y = (r - R / 2) * hh, u = (i + r) % 2 === 0; cell(x + p / 2, y + hh * (u ? 1 / 3 : 2 / 3), u ? [[x, y], [x + p, y], [x + p / 2, y + hh]] : [[x + p / 2, y], [x + p, y + hh], [x, y + hh]]); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return q;
}
const hole = (s, w, h, r, x = 0, y = 0) => (s.holes.push(rect(w, h, r, x, y)), s), round = (s, r, x, y) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, 2 * P, true); s.holes.push(p); return s; };
// Thumbscrews with a milled grip, along z
const thumb = (g, x, y, z, m, r = .062, h = .075, rx = 0, ry = 0) => { const q = extr(poly([...Array(44)].map((_, i) => { const a = i / 22 * P, k = i % 2 ? r : r * .93; return [Math.cos(a) * k, Math.sin(a) * k]; })), h, .006, 1, 2), o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); add(o, q, m); add(o, cyl(r * .58, .008, 20), M.plastic('#0a0b0c', .5), 0, 0, h + .008, P / 2); add(o, bx(r * .8, .012, .006, 0), m, 0, 0, h + .012); add(o, bx(.012, r * .8, .006, 0), m, 0, 0, h + .012); g.add(o); return o; };
const word = (g, txt, w, x, y, z, col, o = {}) => add(g, pl(w, w * .2), M.map(X.label('w' + txt + col, 768, 154, null, [[txt, 118, .5, .77, col, 'center']]), { transparent: true, roughness: .35, ...o }), x, y, z);
/* The printed border on tempered glass: solid at the edge, then dots that shrink away */
const dots = () => mk('fritT', () => X.paint(32, 160, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, h * .56, w, h); for (let i = 0; i < 5; i++) for (const s of [0, 1]) { const y = h * .53 - i * 17 - s * 8.5; for (const x of s ? [w / 2] : [0, w]) { g.beginPath(); g.arc(x, y, 8.2 - i * 1.45 - s * .7, 0, 7); g.fill(); } } }, { rep: [1, 1] }));
function frit(g, w, h, col, x, y, z, ry = 0) {
  const m = mk('frit' + col, () => { const t = dots(); t.anisotropy = 8; return Std({ map: t, color: col, transparent: true, roughness: .3, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }); }), o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = ry;
  const e = (l, px, py, r) => { const q = pl(l, .15), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * Math.round(l / .03)); add(o, q, m, px, py, 0, 0, 0, r).castShadow = false; }; e(w, 0, -h / 2 + .075, 0); e(w, 0, h / 2 - .075, P); e(h, -w / 2 + .075, 0, -P / 2); e(h, w / 2 - .075, 0, P / 2); g.add(o);
}
const pane = (g, w, h, x, y, z, ry = 0) => { const o = live(add(g, bx(w, h, .035, .006), M.glass(), x, y, z, 0, ry)); o.castShadow = false; o.renderOrder = 6; add(g, bx(w - .01, .012, .03, .003), M.plastic('#1d3a36', .3), x, y + h / 2 - .004, z, 0, ry); return o; };
const strip = (g, w, h, d, i, x, y, z) => add(g, bx(w, h, d, Math.min(w, h, d) * .35), glow(i, .9), x, y, z);
// Sockets on the front edge: a metal shell, a dark hole and the tongue
function jack(g, kind, x, z) {
  const dk = M.plastic('#050606', .7), sh = M.metal('#b4b9bc', .24), box2 = (w, l, r) => { add(g, extr(hole(rect(w + .018, l + .018, r + .006), w, l, r), .012, .002, 1, 5), sh, x, 0, z, -P / 2); add(g, extr(rect(w, l, r), .003, 0, 1, 5), dk, x, 0, z, -P / 2); };
  if (kind === 'a') { box2(.055, .135, .006); add(g, bx(.02, .012, .115, .002), M.plastic('#1f63c4', .4), x + .01, .004, z); } if (kind === 'c') { box2(.034, .092, .016); add(g, bx(.009, .01, .062, .002), M.plastic('#15171a', .4), x, .004, z); } if (kind === 'j') { add(g, ring(.026, .007, 24, 8), M.smooth('#c9cdd0', .25), x, .008, z, P / 2); add(g, cyl(.022, .006, 20), dk, x, .004, z); } if (kind === 'r') { add(g, ring(.02, .004, 20, 8), sh, x, .008, z, P / 2); add(g, cyl(.016, .012, 18), M.plastic('#2a2d2f', .5), x, .004, z); }
}

/* ------------------------------------------------------------ the whole thing */
export function makeCase(c) {
  const g = new THREE.Group(), dm = caseDim(c), { xb, xf, H, zd, top: t } = dm, W = xf - xb, D = zd + .3, cx = (xf + xb) / 2, cz = (zd - .3) / 2, k = c.front, wrap = k === 'y60', white = pale(c.body), b = M.powder(c.body), n = M.powder(c.inner), blk = M.plastic('#0d0e0f', .7), ink = white ? '#4a4f52' : '#bfc4c7', screwM = white ? M.metal('#d4d7d9', .26) : M.smooth('#3a3d40', .3);
  // Views: `rear` is drawn as you see it from behind, `fr` from the front, `roof` from above
  const view = (x, y, z, rx, ry) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); g.add(o); return o; }, rear = view(xb, 0, 0, 0, -P / 2), fr = view(xf, 0, cz, 0, P / 2), roof = view(0, H, 0, -P / 2, 0);

  /* Board tray: stamped panel with rubber-lined openings, tie loops and raised posts */
  const tx1 = c.side ? xf - .03 : xf - .47, tray = poly([[xb + .03, .08], [tx1, .08], [tx1, H - .08], [xb + .03, H - .08]], .02), gates = [1.7, 2.6, 3.5]; for (const y of gates) hole(tray, .2, .64, .09, .72, y); hole(tray, .4, .15, .06, -1.6, t + .14); if (t + .3 < H - .1) hole(tray, .4, .15, .06, -.5, t + .14); add(g, extr(tray, .024, .004, 1, 8), n, 0, 0, -.012);
  for (const y of gates) { const q = rect(.27, .71, .12); hole(q, .17, .61, .075); add(g, extr(q, .02, .008, 2, 8), M.rubber(), .72, y, .012); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) add(g, bx(.082, .061, .008, .002), M.rubber(), .72 + s * .043, y - .272 + i * .068, .008, s * .05, s * .18, 0); }
  for (const x of [-1.6, -.5]) if (x < -1 || t + .3 < H - .1) { const q = rect(.46, .21, .08); hole(q, .38, .13, .05); add(g, extr(q, .016, .006, 2, 6), M.rubber(), x, t + .14, .012); add(g, bx(.38, .06, .006, .002), M.rubber(), x, t + .17, .01, .2); add(g, bx(.38, .06, .006, .002), M.rubber(), x, t + .11, .01, -.2); }
  for (let i = 0; i < 7; i++) { const y = 1.4 + i * .42; if (y < H - .4) { const q = rect(.1, .05, .012); hole(q, .066, .022, .006); add(g, extr(q, .012, .003, 1, 4), n, 1.0, y, .02); } } for (const x of [-1.72, -.6, .36]) add(g, bx(.018, t - 1.5, .012, .005), n, x, (t + 1.2) / 2 - .1, .014);
  for (let i = 0; i < 9; i++) { const x = -1.84 + (i % 3) * 1.1, y = t - .06 - Math.floor(i / 3) * 1.15; add(g, cyl(.034, .075, 6), M.gold(), x, y, .052, P / 2); add(g, cyl(.017, .078, 12), M.plastic('#1a1206', .5), x, y, .053, P / 2); add(g, cyl(.06, .01, 24, .066), n, x, y, .016, P / 2); }
  // Rubber feet for a 2.5 inch drive, on the wall where the drive goes
  { const x = c.side ? 1.0 : xf - 1.12, y = t - .95; if (x + .4 < tx1) { const q = rect(.78, 1.1, .05); hole(q, .7, 1.02, .04); add(g, extr(q, .006, .003, 1, 6), n, x, y, .011); for (const s of [-1, 1]) for (const e of [-1, 1]) { add(g, ring(.032, .012, 20, 8), M.rubber(), x + s * .29, y + e * .42, .018); add(g, cyl(.02, .02, 14), blk, x + s * .29, y + e * .42, .014, P / 2); } } }
  add(g, bx(W, H - .06, .035, .012), b, cx, H / 2, -.3); { const q = rect(W - .5, H - .7, .12); hole(q, W - .58, H - .78, .1); const o = add(g, extr(q, .008, .006, 1, 8), b, cx, H / 2, -.326); o.rotation.y = P; for (const y of [.5, H - .5]) thumb(g, xb - .012, y, -.3, screwM, .055, .06, 0, -P / 2); }
  if (k === 'h5') { const y = (t + 1.25) / 2, m = M.powder(white ? '#f4f4f2' : '#26282a'); add(g, bx(.2, t - 1.15, .15, .022), m, .98, y, .23); for (let i = 0; i < 3; i++) add(g, bx(.205, .008, .152, 0), blk, .98, 1.7 + i * .9, .2305); }

  /* Rear wall in one piece, cut out for the ports, fan, slots and power supply */
  const ns = t > 4 ? 7 : 4, sy0 = t - 1.72, sy1 = sy0 - ns * .2, fy = t - .65, fz = 1.05, wall = poly([[-.3, .02], [zd, .02], [zd, H - .02], [-.3, H - .02]], .015); hole(wall, 1.48, .86, .02, .87, .56); hole(wall, .38, 1.61, .012, .315, t - .865); hole(wall, 1.12, sy0 - sy1, .008, .74, (sy0 + sy1) / 2); round(wall, .545, fz, fy); add(rear, extr(wall, .026, .004, 1, 32), b, 0, 0, -.018);
  add(rear, lattice(1.16, 1.16, .082, .016, .02, 'hex', (x, y) => Math.hypot(x, y) < .54 ? 1 : Math.hypot(x, y) < .6 ? 0 : null), b, fz, fy, .006); add(rear, ring(.548, .01, 60, 8), b, fz, fy, .012); for (const x of [-.525, .525]) for (const y of [-.525, .525]) { add(rear, cyl(.036, .012, 18), M.smooth('#26282a', .35), fz + x, fy + y, .018, P / 2); add(rear, bx(.036, .008, .004, 0), blk, fz + x, fy + y, .0255); add(rear, bx(.008, .036, .004, 0), blk, fz + x, fy + y, .0255); }
  // Slot covers with angled vents. The first two come out for the graphics card.
  const cov = live(new THREE.Group()), plate = rect(.166, 1.1, .008); cov.name = 'covers'; for (let i = 0; i < 13; i++) plate.holes.push(poly([[-.055, -.475 + i * .076], [.055, -.445 + i * .076], [.055, -.415 + i * .076], [-.055, -.445 + i * .076]], .006)); const pg = extr(plate, .01, .002, 1, 4); pg.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  for (let i = 0; i < ns; i++) { const y = sy0 - .1 - i * .2, o = i < 2 ? cov : g; add(o, pg, b, xb + .016, y, .74); add(o, bx(.09, .16, .014, .004), b, xb + .058, y, 1.3); if (i < ns - 1) add(g, bx(.022, .03, 1.12, .004), b, xb + .008, y - .1, .74); if (i > 1) thumb(g, xb + .06, y, 1.31, screwM, .046, .05); } g.add(cov);
  add(rear, extr(hole(rect(1.6, .98, .03), 1.46, .84, .02), .008, .004, 1, 4), b, .87, .56, .01); add(rear, extr(hole(rect(1.2, ns * .2 + .08, .02), 1.12, ns * .2, .008), .006, .003, 1, 4), b, .74, (sy0 + sy1) / 2, .01);
  add(rear, pl(.62, .2), M.map(X.label('serial', 620, 200, '#eef0ef', [['MADE FOR BUILDING', 30, .04, .2, '#23272a'], ['P/N ' + k.toUpperCase() + '-01   REV 2', 24, .04, .36, '#4a5054']], q => { q.fillStyle = '#111'; let x = 26; for (let i = 0; x < 470; i++) { const w = 2 + (i * 7 % 5); if (i % 2) q.fillRect(x, 92, w, 62); x += w + 1; } q.font = `600 22px ${F}`; q.fillText('5 012345 678900', 26, 182); q.strokeStyle = '#23272a'; q.lineWidth = 4; q.strokeRect(500, 62, 90, 90); q.font = `700 60px ${F}`; q.fillText('CE', 512, 130); }), { roughness: .5 }), c.side ? 1.9 : 1.75, 1.2, .0135);

  /* Floor, feet, posts */
  const outline = (e = 0) => wrap ? poly([[xb + e, .3 - e], [xf - e, .3 - e], [xf - e, -(zd - CUT) - 0 + e * .4], [xf - CUT - e * .4, -zd + e], [xb + e, -zd + e]], .02) : rect(W - e * 2, D - e * 2, .03, cx, -cz); const floor = view(0, .02, 0, -P / 2, 0); add(floor, extr(outline(.006), .05, .008, 2, 6), b);
  for (const x of [xb + .5, xf - .5]) for (const z of [.0, zd - (wrap ? .75 : .34)]) { add(g, extr(rect(.66, .2, .05), .05, .012, 2, 8), white ? M.plastic('#d5d7d7', .5) : M.plastic('#141618', .5), x, .012, z, P / 2); add(g, extr(rect(.54, .12, .05), .012, .006, 2, 8), M.rubber(), x, -.067, z, P / 2); }
  { const z = cz, fx = xb + .9; add(g, bx(1.55, .018, 1.5, .006), M.plastic('#101112', .6), fx, .002, z); add(g, bx(.06, .03, .5, .01), M.plastic('#17191a', .5), xb - .01, .005, z); }
  const post = (x, z, w = .07, m = b) => add(g, bx(w, H - .08, w, .014), m, x, H / 2, z); post(xb + .012, zd - .035); if (!c.side) post(xf - .035, zd - .035); if (c.side) for (const x of [xf - 1.29, xf - .07]) { add(g, bx(.075, H - 1.3, .05, .01), n, x, (H + 1.1) / 2 - .02, .045); for (let i = 0; i < 12; i++) add(g, bx(.02, .11, .006, .002), blk, x, 1.5 + i * .29, .0715); }
  if (!c.side) for (const z of [.33, 1.63]) { add(g, bx(.03, H - 1.32, .09, .008), n, xf - .045, (H + 1.12) / 2, z); for (let i = 0; i < 12; i++) add(g, bx(.006, .13, .018, .002), blk, xf - .062, 1.5 + i * .27, z); }

  /* Cover over the power supply, with a window for its label */
  const sx1 = c.side ? xf - .08 : xf - .52, z1 = zd - .14 - (wrap ? .42 : 0), sh = poly([[xb + .04, .08], [sx1, .08], [sx1, 1.1], [xb + .04, 1.1]], .015); hole(sh, 1.34, .74, .03, -1.33, .57); add(g, extr(sh, .02, .005, 1, 5), n, 0, 0, z1); add(g, extr(hole(rect(1.42, .82, .05), 1.34, .74, .03), .008, .004, 1, 5), n, -1.33, .57, z1 + .02);
  const lid = view(0, 1.088, 0, -P / 2, 0), ls = poly([[xb + .04, 0], [sx1, 0], [sx1, -z1 - .01], [xb + .04, -z1 - .01]], .012), vw = Math.min(1.24, sx1 - .62), vx = sx1 - vw / 2 - .12, vh = Math.min(1.3, z1 - .5); hole(ls, vw - .03, vh - .03, .03, vx, -z1 / 2 - .06); hole(ls, .5, .12, .05, .2, -.13); hole(ls, .34, .1, .04, -1.1, -.13); add(lid, extr(ls, .016, .004, 1, 6), n); add(lid, lattice(vw, vh, .088, .022, .014, 'hex', (x, y) => Math.abs(x) < vw / 2 - .05 && Math.abs(y) < vh / 2 - .05 ? 1 : 0), n, vx, -z1 / 2 - .06, .019);
  for (const [x, w] of [[.2, .5], [-1.1, .34]]) { add(lid, extr(hole(rect(w + .06, .17, .07), w - .02, .09, .04), .014, .005, 2, 6), M.rubber(), x, -.13, .014); add(lid, bx(w - .02, .05, .006, .002), M.rubber(), x, -.106, .016); add(lid, bx(w - .02, .05, .006, .002), M.rubber(), x, -.154, .016); } for (let i = 0; i < 5; i++) add(lid, bx(.36, .012, .006, .002), n, -1.55 + i * .0, -.55 - i * .05, .021);
  word(g, { airflow: 'KORSAIR', h5: 'NZXD', north: 'FRAKTAL', pop: 'FRAKTAL', q300: 'COOLER MISTER', o11: 'LION LI', y60: 'HYDE' }[k], k === 'q300' ? .62 : .46, sx1 - .42, .24, z1 + .0275, white ? '#9aa0a3' : '#5e6467');
  if (c.glow && k !== 'h5') { add(g, bx(sx1 - .7, .022, .02, .006), glow(.3, .9), (sx1 - .7) / 2 - .5 + .35, 1.045, z1 + .03); }

  /* Roof with a magnetic dust filter */
  const rs = outline(.004), rx0 = xb + .3, rx1 = xf - (wrap ? 1.15 : .5), rz0 = .02, rz1 = zd - (wrap ? .62 : .16), rw = rx1 - rx0, rd = rz1 - rz0, rx = (rx0 + rx1) / 2, rz = (rz0 + rz1) / 2; hole(rs, rw - .06, rd - .06, .04, rx, -rz); add(roof, extr(rs, .04, .008, 2, 8), b, 0, 0, -.052);
  if (k === 'q300') add(roof, lattice(rw, rd, .13, .03, .014, 'hex', (x, y) => Math.abs(x) < rw / 2 - .09 && Math.abs(y) < rd / 2 - .09 ? .55 + .45 * Math.max(0, 1 - Math.hypot(x / rw * 2, y / rd * 2)) : 0), M.plastic(white ? '#dfe1e1' : '#141618', .55), rx, -rz, .012); else add(roof, pl(rw - .02, rd - .02), M.perf(k === 'h5' || k === 'north' ? c.body : white ? '#c5c9ca' : '#0e0f10', 'fine', rw * 2.9, rd * 2.9), rx, -rz, .001);
  add(roof, extr(hole(rect(rw + .03, rd + .03, .06), rw - .05, rd - .05, .03), .01, .004, 2, 8), k === 'h5' || k === 'north' ? b : M.plastic(white ? '#dfe1e1' : '#141618', .55), rx, -rz, -.002); if (k === 'airflow') add(roof, bx(.05, .16, .008, .002), M.plastic('#e7b81e', .6), rx0 + .01, -rz, .014); if (k === 'north') { const lm = mk('leather', () => Std({ color: c.v === 'oak' ? '#b98a56' : c.v === 'ash' ? '#1c1a19' : '#7a4a2a', roughness: .75 })); add(roof, extr(rect(.13, .34, .03), .014, .004, 1, 5), c.v === 'walnut' || !c.v ? M.plastic('#7a4a2a', .7) : lm, xb + .12, -zd / 2, .004); }
  for (let i = 0; i < 2; i++) add(roof, bx(rw - .1, .016, .02, .004), n, rx, -(rz0 + rd * (i + 1) / 3), -.03);

  /* Buttons and sockets on the top edge */
  const px = xf - .24, pz = wrap ? 1.2 : zd - .32, io = new THREE.Group(); io.position.set(px, H - .002, pz); g.add(io); const bm = k === 'north' ? mk('brass', () => Std({ color: '#c8973f', metalness: 1, roughness: .24 })) : M.metal(white ? '#e2e4e5' : '#3c4043', .24); add(io, cyl(.084, .022, 40, .08), bm, 0, .012, 0); add(io, ring(.099, .0085, 44, 8), led, 0, .006, 0, P / 2); add(io, ring(.03, .0045, 26, 6), M.plastic(white ? '#6a7074' : '#aab0b3', .4), 0, .024, 0, P / 2); add(io, bx(.009, .004, .03, 0), M.plastic(white ? '#6a7074' : '#aab0b3', .4), 0, .025, -.026);
  [['r', .2], ['a', .39], ['a', .61], ['c', .8], ['j', .95]].forEach(([q, z]) => jack(io, q, 0, -z)); add(io, pl(.9, .06), M.map(X.label('iot' + white, 720, 48, null, [], q => { q.fillStyle = white ? '#6d7376' : '#9aa1a5'; q.font = `600 30px ${F}`; q.textAlign = 'center'; [['RST', 70], ['USB', 222], ['USB', 398], ['20G', 550], ['HD', 670]].forEach(([s, x]) => q.fillText(s, x, 36)); }), { transparent: true }), .085, .0075, -.56, -P / 2, 0, P / 2);

  FRONT[k]?.({ c, g, fr, W, D, H, xb, xf, zd, cx, cz, b, n, blk, white, ink, post, wrap, z1, sx1, k });
  bake(g); g.add(caseDoor(c, dm)); g.userData.btn = V(px, H, pz); g.userData.usb = V(px, H + .012, pz - .39); return g;
}

/* ------------------------------------------------------------ fronts. Drawn as you see them: u to the right, v up, w towards you */
// A shell: rounded face plate with an opening, turned edges, and a dust filter behind
function shell(o, d, r, opens, m = o.b) {
  const { fr, D, H } = o, face = rect(D, H - .03, r, 0, H / 2); for (const [w, h, x, y, q = .03] of opens) hole(face, w, h, q, x, y); add(fr, extr(face, .018, .012, 3, 10), m, 0, 0, d - .03); for (const s of [-1, 1]) { add(fr, bx(.022, H - .1, d - .03, .006), m, s * (D / 2 - .011), H / 2, (d - .02) / 2 + .008); add(fr, bx(D - .1, .022, d - .03, .006), m, 0, H / 2 + s * (H / 2 - .027), (d - .02) / 2 + .008); }
  add(fr, pl(D - .12, H - .3), M.perf(o.white ? '#a8adaf' : '#0b0c0d', 'fine', (D - .12) * 3.2, (H - .3) * 3.2), 0, H / 2, .03); for (let i = 0; i < 3; i++) add(fr, bx(D - .12, .03, .02, .004), o.blk, 0, H * (i + 1) / 4, .02); add(fr, bx(D - .06, H - .08, .008, 0), o.blk, 0, H / 2, -.022).visible = false;
}
const FRONT = {
  /* Steel cut into triangles that fade out towards the badge */
  airflow(o) {
    const { c, fr, D, H, ink } = o, w = D - .24, h = H - .86, y = H - .14 - h / 2; shell(o, .13, .05, [[w - .07, h - .07, 0, y]]);
    add(fr, lattice(w, h, .172, .03, .022, 'tri', (x, v) => Math.abs(x) > w / 2 - .1 || Math.abs(v) > h / 2 - .1 ? 0 : v < -h / 2 + .9 ? .35 + .65 * Math.max(0, (v + h / 2 - .1) / .8) : 1, .006), o.b, 0, y, .1303); word(fr, 'KORSAIR', .66, .06, .36, .1315, ink); for (let i = 0; i < 3; i++) add(fr, extr(poly([[-.045 + i * .035, 0], [-.01 + i * .035, 0], [.045 + i * .035, .1 - i * .012], [.015 + i * .035, .11 - i * .012]], .004), .002, .001, 1, 2), M.plastic(ink, .4), -.4, .315, .131);
    if (c.glow) for (const s of [-1, 1]) add(fr, bx(.02, H - .7, .022, .007), glow(.3 + s * .15, 1), s * (D / 2 - .058), H / 2 + .12, .131);
  },
  /* One clean sheet of very fine holes */
  h5(o) {
    const { c, fr, D, H, b } = o, w = D - .12, h = H - .78, y = H - .1 - h / 2; shell(o, .125, .045, [[w, h, 0, y, .02]]); const fine = add(fr, pl(w + .02, h + .02), M.perf(c.body, 'fine', (w + .02) * 4.4, (h + .02) * 4.4), 0, y, .117); fine.castShadow = true; add(fr, bx(w, .012, .012, .003), b, 0, y - h / 2 + .006, .12); word(fr, 'NZXD', .44, D / 2 - .34, .33, .1265, o.ink); add(fr, bx(D - .1, .05, .06, .01), o.blk, 0, .045, .07);
    if (c.glow) { add(o.g, bx(o.W - 1, .026, .05, .01), glow(.2, .9), o.cx - .1, H - .1, .3); add(o.g, bx(.026, H - 1.5, .05, .01), glow(.5, .9), o.xf - .3, H / 2 + .4, .1); }
  },
  /* Round-cornered grips and a honeycomb that opens up in the middle */
  q300(o) {
    const { c, fr, D, H } = o, w = D - .2, h = H - .22, y = H / 2, grip = M.plastic(o.white ? '#c6c9c9' : c.v === 'pink' ? '#c58794' : '#17191b', .5); shell(o, .11, .09, [[w - .1, h - .1, 0, y, .05]]);
    add(fr, lattice(w, h, .118, .024, .02, 'hex', (x, v) => { const a = Math.abs(x) / (w / 2 - .07), e = Math.abs(v) / (h / 2 - .07); return a > 1 || e > 1 ? 0 : 1 - .62 * Math.pow(Math.max(a, e), 3); }, .005), o.b, 0, y, .1103);
    for (const s of [-1, 1]) for (const e of [-1, 1]) { const x = s * (D / 2 - .012), v = y + e * (H / 2 - .66), m = add(fr, extr(poly([[-.52, 0], [.52, 0], [.52, .07], [.42, .17], [-.42, .17], [-.52, .07]], .045), .075, .016, 3, 8), grip, x - .0375, v, .02, 0, 0, 0); m.rotation.set(P / 2, P / 2, 0); add(fr, bx(.012, .5, .05, .004), o.blk, x + s * .042, v, .12); }
    add(fr, extr(rect(.2, .2, .04), .012, .008, 2, 8), M.plastic('#17191a', .4), 0, .5, .112); add(fr, extr(rect(.1, .1, .02), .004, .003, 1, 6, 0), M.metal('#b9bec1', .25), 0, .5, .13, 0, 0, P / 4);
  },
  /* Big hexagons above, a painted drawer below */
  pop(o) {
    const { c, fr, D, H, b } = o, w = D - .2, h = H - 1.22, y = H - .12 - h / 2; shell(o, .12, .07, [[w - .1, h - .1, 0, y, .04]]); add(fr, lattice(w, h, .135, .03, .024, 'hex', (x, v) => Math.abs(x) > w / 2 - .07 || Math.abs(v) > h / 2 - .07 ? 0 : 1, .007), b, 0, y, .1203);
    add(fr, extr(rect(D - .3, .74, .05, 0, .58), .012, .008, 2, 8), b, 0, 0, .121); add(fr, extr(rect(.52, .07, .03, 0, .82), .002, 0, 1, 8), o.blk, 0, 0, .1425); add(fr, extr(hole(rect(.58, .13, .06, 0, .82), .52, .07, .03, 0, .82), .006, .004, 1, 8), b, 0, 0, .139); word(fr, 'FRAKTAL', .4, 0, .36, .1425, pale(c.body) ? '#5a6063' : '#ffffff66'); const dotc = { red: '#e0452f' }; add(fr, cyl(.02, .004, 20), M.plastic(dotc[c.v] || '#d8dcde', .4), D / 2 - .24, .36, .142, P / 2);
  },
  /* Round-edged wooden slats over fine mesh */
  north(o) {
    const { c, fr, D, H, b } = o, m = M.walnut(c.slat), n = 13, p = (D - .14) / n, w = p * .56, geo = extr(rect(w, .05, .02), H - .24, .006, 2, 6); geo.rotateX(-P / 2); geo.translate(0, -(H - .24) / 2, 0); let sd = 41; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    // Every slat is its own piece of wood, with the grain running up it
    const slat = x => { const q = geo.clone(), P3 = q.attributes.position, N3 = q.attributes.normal, u = q.attributes.uv, a = r(), e = r(); for (let i = 0; i < P3.count; i++) u.setXY(i, a + P3.getY(i) * .16, e + (Math.abs(N3.getX(i)) > .7 ? P3.getZ(i) + .2 : P3.getX(i)) * .3); const o2 = add(fr, q, m, x, H / 2, .11); o2.userData.ownUV = 1; };
    add(fr, pl(D - .1, H - .14), M.perf('#0b0c0d', 'fine', (D - .1) * 3.2, (H - .14) * 3.2), 0, H / 2, .03); for (let i = 0; i < n; i++) slat((i - (n - 1) / 2) * p);
    for (const [y, h] of [[H - .055, .09], [.075, .11]]) { add(fr, bx(D, h, .16, .018), b, 0, y, .07); } for (const e of [-1, 1]) add(fr, bx(.045, H - .1, .13, .014), b, e * (D / 2 - .024), H / 2, .06); for (let i = 0; i < 2; i++) add(fr, bx(D - .1, .025, .03, .004), o.blk, 0, H * (i + 1) / 3, .05); word(fr, 'FRAKTAL', .3, D / 2 - .3, .078, .1515, o.ink);
  },
  /* Glass front and side, held by thin aluminium bars */
  o11(o) {
    const { c, g, fr, D, H, W, b, white, cx, zd, z1, xf } = o, al = M.metal(white ? '#dcdedf' : '#2b2d2f', .28); add(fr, bx(D, .2, .07, .014), al, 0, .13, .01); add(fr, bx(D, .1, .07, .014), al, 0, H - .06, .01); add(fr, bx(D - .1, .01, .006, .001), M.plastic('#08090a'), 0, .222, .044); word(fr, 'LION LI', .4, D / 2 - .32, .13, .0465, white ? '#555b5e' : '#b9bec1'); o.post(xf - .02, -.26, .08); pane(fr, D - .1, H - .36, -.04, H / 2 + .04, .02); frit(fr, D - .1, H - .36, white ? '#dcdcda' : '#070809', -.04, H / 2 + .04, .0005);
    add(g, bx(W - .08, .06, .045, .012), al, cx, .1, zd - .03); add(g, bx(W - .08, .05, .045, .012), al, cx, H - .045, zd - .03); if (c.glow) { add(fr, bx(D - .2, .026, .03, .008), glow(.5, 1), 0, .25, .0); add(g, bx(W - .3, .024, .026, .008), glow(.2, 1), cx, 1.14, zd - .13); }
  },
  /* Three panes round a cut corner, standing on a raised base */
  y60(o) {
    const { c, g, fr, D, H, W, xf, xb, zd, b, white, n } = o, L = CUT * Math.SQRT2, line = white ? '#dcdcda' : '#070809', h = H - .5, y = H / 2 + .17, bw = D - CUT - .06, bu = (zd - CUT - .3) / 2, at = z => (zd - .3) / 2 - z;
    pane(fr, bw, h, at(bu), y, 0); frit(fr, bw, h, line, at(bu), y, -.02); pane(g, L - .02, h, xf - CUT / 2, y, zd - CUT / 2, P / 4); frit(g, L - .02, h, line, xf - CUT / 2 - .014, y, zd - CUT / 2 - .014, P / 4); o.post(xf - .02, -.26, .08);
    // Base with slots, the same shape as the floor
    const q = poly([[xb + .02, .28], [xf - .012, .28], [xf - .012, -(zd - CUT) + .006], [xf - CUT - .006, -zd + .012], [xb + .02, -zd + .012]], .02), sk = poly([[xb + .06, .24], [xf - .052, .24], [xf - .052, -(zd - CUT) + .024], [xf - CUT - .024, -zd + .052], [xb + .06, -zd + .052]], .02); q.holes.push(sk); const base = add(g, extr(q, .27, .008, 2, 4), b, 0, .07, 0, -P / 2); base.name = 'base'; for (let i = 0; i < 15; i++) { add(g, bx(.1, .03, .006, .002), o.blk, xb + .7 + i * .16, .26, zd + .0); add(g, bx(.1, .03, .006, .002), o.blk, xb + .78 + i * .16, .2, zd + .0); } add(g, bx(bw - .2, .012, .008, .002), M.metal(white ? '#e8eaea' : '#4a4e51', .24), 0, 0, 0).visible = false;
    for (let i = 0; i < 9; i++) add(fr, bx(.1, .03, .006, .002), o.blk, at(.1 + i * .16), .26, .0); word(fr, 'HYDE', .42, at(.35), .16, .0015, o.ink); for (const [x, z] of [[xf, zd - CUT], [xf - CUT, zd]]) add(g, bx(.022, h, .022, .008), M.plastic(line, .35), x - .012, y, z - .012); add(g, extr((() => { const s = poly([[xf - .6, .1], [xf - .1, .1], [xf - .1, -(zd - CUT) + .1], [xf - CUT - .1, -zd + .2], [xf - .9, -zd + .2]], .06); return s; })(), .02, .006, 1, 6), n, 0, 1.09, 0, -P / 2).visible = false;
    if (c.glow) { add(fr, bx(bw - .1, .022, .026, .007), glow(.4, 1), at(bu), .35, -.03); add(g, bx(L - .12, .022, .026, .007), glow(.6, 1), xf - CUT / 2 - .02, .35, zd - CUT / 2 - .02, 0, P / 4); add(g, bx(W - CUT - .3, .022, .026, .007), glow(.2, 1), (xb + xf - CUT) / 2, .35, zd - .04); }
  },
};

/* Side glass on two thumbscrews. The hinge edge is at the back. */
export function caseDoor(c, { xb, xf, H, zd }) {
  const wrap = c.front === 'y60', W = xf - xb, white = pale(c.body), door = live(new THREE.Group()), dw = W - (wrap ? CUT : 0) - .02, h = wrap ? H - .5 : H - .06, y = wrap ? H / 2 + .17 : H / 2, dx = xb + dw / 2 + .01, gl = add(door, bx(dw, h, .04, .006), M.glass(), dx, y, 0), col = white ? '#dcdcda' : '#070809', m = white ? M.metal('#d4d7d9', .26) : M.smooth('#33363a', .3); gl.castShadow = false; gl.renderOrder = 6;
  const fx = new THREE.Group(); frit(fx, dw, h, col, dx, y, -.0225); add(fx, bx(dw - .01, .012, .034, .003), M.plastic('#1d3a36', .3), dx, y + h / 2 - .004, 0); if (!wrap) add(fx, bx(dw - .1, .05, .012, .004), M.powder(c.body), dx, .06, -.03);
  for (const q of [y - h / 2 + .42, y + h / 2 - .42]) { add(fx, bx(.05, .32, .1, .012), M.powder(c.body), xb - .008, q, -.045); thumb(fx, xb - .034, q, -.05, m, .072, .075, 0, -P / 2); } bake(fx); door.add(fx); door.position.z = zd + .03; door.name = 'door'; return door;
}

/* A shell that comes as a finished model. The mesh panels, glass, slot covers and power button are added here. */
export function evoCase(c, g) {
  const d = caseDim(c), { xb, xf, H, zd } = d, b = M.powder(c.body), s = new THREE.Group(), top = new THREE.Group(); top.position.set(0, H, 0); top.rotation.x = -P / 2; s.add(top);
  add(top, pl(3.7, 2.1), M.perf(c.body, 'fine', 11, 6), 0, -1.05, -.035); add(top, extr(hole(rect(3.74, 2.14, .05), 3.6, 2.0, .04), .008, .003, 1, 6), b, 0, -1.05, -.036); add(s, pl(3.7, 1.75), M.perf(c.body, 'fine', 11, 5), 0, .4, 1.1, -P / 2); add(s, bx(1.75, 4, .03, .01), b, -1.15, 2.5, .03); for (const y of [1.5, 2.4, 3.3]) { const q = rect(.24, .66, .1); hole(q, .15, .57, .06); add(s, extr(q, .012, .006, 2, 6), M.rubber('#c9cbca'), .55, y, .05); }
  const io = new THREE.Group(); io.position.set(xf - .2, H - .002, zd - .3); s.add(io); add(io, cyl(.082, .024, 40, .078), M.metal('#dfe1e2', .24), 0, .012, 0); add(io, ring(.098, .0085, 44, 8), led, 0, .006, 0, P / 2); [['a', .3], ['a', .5], ['c', .68], ['j', .82]].forEach(([q, z]) => jack(io, q, 0, -z));
  const cov = live(new THREE.Group()); cov.name = 'covers'; for (const y of [1.965, 1.735]) { add(cov, bx(.02, .2, 1.18, .006), b, xb + .05, y, .74); for (let i = 0; i < 12; i++) add(cov, bx(.024, .1, .03, .002), M.plastic('#0d0e0f', .7), xb + .05, y, .24 + i * .09); } s.add(cov); const fr = new THREE.Group(); fr.rotation.y = P / 2; fr.position.set(xf - .02, 0, zd / 2 + .05); s.add(fr); frit(fr, zd - .15, H - .75, '#dcdcda', 0, H / 2 + .08, -.0185); bake(s); g.add(s);
  const o = add(g, bx(.03, H - .75, zd - .15, .006), M.glass(), xf - .02, H / 2 + .08, zd / 2 + .05); o.castShadow = false; o.renderOrder = 6; g.add(caseDoor(c, d)); g.userData.btn = V(xf - .2, H, zd - .3); g.userData.usb = V(xf - .2, H + .012, zd - .6); return g;
}
