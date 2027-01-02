// Fans of every kind. Each is drawn with its axis along z and its good side facing +z. 1 unit is 100 mm.
import * as THREE from 'three';
import { P, V, mk, Std, M, glow, add, bx, cyl, ring, tube, extr, turn, rect, live, bake } from './kit.js';
import * as X from './textures.js';

/* A blade is a thin wing: twisted from hub to tip, swept forward, thickest a third of the way across */
const made = {};
export function blades(o) {
  const { n, r0, r1, span = .92, twist = .19, tip = .1, sweep = .5, t = .024, A = 11, B = 8 } = o, key = JSON.stringify(o); if (made[key]) return made[key];
  const pos = [], uv = [], idx = [], pitch = 2 * P / n;
  for (let k = 0; k < n; k++) for (const s of [1, -1]) {
    const b0 = pos.length / 3; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) {
      const u = i / A, v = j / B, r = r0 + (r1 - r0) * u, trim = 1 - .2 * Math.max(0, (u - .82) / .18) ** 2, w = pitch * span * (.86 + .14 * u) * trim, a = k * pitch + (v - .5) * w + sweep * pitch * u ** 1.5, h = twist + (tip - twist) * u, wing = t * (1 - .4 * u) * (i === A ? 0 : 1) * 2.6 * Math.sqrt(v) * (1 - v);
      pos.push(Math.cos(a) * r, Math.sin(a) * r, (.5 - v) * h + Math.sin(v * P) * .02 + s * wing * .5); uv.push(u, v);
    }
    for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const p = b0 + i * (B + 1) + j, q = p + B + 1; s > 0 ? idx.push(p, q, p + 1, q, q + 1, p + 1) : idx.push(p, p + 1, q, q, p + 1, q + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return made[key] = g;
}
// Frosted blades catch light from the lamps round the hub and the rim
const halo = () => { made.halo ??= X.paint(128, 4, (g, w, h) => { const r = g.createLinearGradient(0, 0, w, 0); r.addColorStop(0, '#fff'); r.addColorStop(.35, '#777'); r.addColorStop(.7, '#4a4a4a'); r.addColorStop(1, '#c8c8c8'); g.fillStyle = r; g.fillRect(0, 0, w, h); }); return made.halo; };
const lathe = (pts, n = 64) => { const g = turn(pts, n); g.rotateX(P / 2); return g; };   // spun round z instead of y

/* Stickers on the hubs */
const sticker = (kind, art, base) => X.label('hub' + kind + art + base, 256, 256, base, [], (c, w) => {
  const r = c.createRadialGradient(110, 96, 10, 128, 128, 128); r.addColorStop(0, '#ffffff26'); r.addColorStop(1, '#00000030'); c.fillStyle = r; c.fillRect(0, 0, w, w);
  if (kind === 'noct') { c.strokeStyle = art; c.lineWidth = 5; c.beginPath(); c.arc(128, 128, 106, 0, 7); c.stroke(); X.dandelion(c, 128, 120, 74, art); c.font = '700 22px "Barlow Condensed"'; c.fillStyle = art; c.textAlign = 'center'; c.fillText('NOCTUO', 128, 222); return; }
  if (kind === 'bare') { X.dandelion(c, 128, 128, 66, art); return; }
  c.strokeStyle = art; c.lineWidth = 3; c.beginPath(); c.arc(128, 128, 108, 0, 7); c.stroke(); c.translate(128, 128); c.fillStyle = art; for (let i = 0; i < 6; i++) { c.rotate(P / 3); c.beginPath(); c.moveTo(-9, -24); c.lineTo(9, -24); c.lineTo(19, -78); c.quadraticCurveTo(0, -92, -13, -80); c.fill(); }
});

export function fan({ frame = '#1f2123', blade = '#2c2f32', rgb, i = 0, s = 1.2, n, bare, art = '#e8dcc0', style, deep = .25 } = {}) {
  const g = new THREE.Group(), h = s / 2, R = h - .058 * s / 1.2, kind = style || (bare ? 'bare' : rgb ? 'halo' : frame === '#cbb79a' ? 'noct' : 'plain'), z1 = deep / 2, hub = R * ({ noct: .33, plain: .31, bare: .3 }[kind] || .34), fm = M.plastic(frame, .46), light = parseInt(frame.slice(1, 3), 16) > 150;
  if (!bare) {
    // Two square flanges joined by a round duct that opens out at the mouth
    const plate = rect(s, s, .075 * s), hole = (x, y, r, m = 12) => plate.holes.push(new THREE.Path().setFromPoints(Array.from({ length: m }, (_, k) => new THREE.Vector2(x + Math.cos(k / m * 2 * P) * r, y - Math.sin(k / m * 2 * P) * r)))); hole(0, 0, R + .034, 56); const c = h * .875; for (const x of [-c, c]) for (const y of [-c, c]) hole(x, y, .021);
    const pg = extr(plate, .026, .005, 1, 5); add(g, pg, fm, 0, 0, z1 - .032); add(g, pg, fm, 0, 0, -z1 + .006);
    add(g, lathe([[R + .036, z1 - .004], [R + .014, z1 - .036], [R + .008, z1 - .07], [R + .008, -z1 + .03], [R + .018, -z1 + .002]].reverse()), fm); add(g, lathe([[R + .04, -z1 + .02], [R + .04, z1 - .02]]), fm);
    for (const x of [-c, c]) for (const y of [-c, c]) {   // corners: posts, soft pads
      add(g, cyl(.034, deep - .05, 14), fm, x, y, 0, P / 2); const pad = rect(.15, .15, .035); pad.holes.push(new THREE.Path().setFromPoints(Array.from({ length: 12 }, (_, k) => new THREE.Vector2(Math.cos(k / 6 * P) * .03, -Math.sin(k / 6 * P) * .03)))); const pm = M.rubber(kind === 'noct' ? '#5b3a2a' : light ? '#c9ccce' : '#17181a'); for (const z of [z1 - .003, -z1 - .009]) add(g, extr(pad, .008, .002, 1, 4), pm, x * .985, y * .985, z);
    }
    // Motor mount and its arms on the far side
    add(g, cyl(hub * .92, .022, 40), fm, 0, 0, -z1 + .014, P / 2); for (let k = 0; k < 4; k++) { const a = k * P / 2 + .5, m = (hub + R) / 2; add(g, bx(R - hub * .8, .034, .016), fm, Math.cos(a) * m, Math.sin(a) * m, -z1 + .014, 0, 0, a + .12); }
    add(g, tube([V(hub * .7, hub * .5, -z1 + .003), V(R * .62, R * .48, -z1 + .002), V(R * .8, R * .68, -z1 + .002), V(c * .9, h * .99, -z1 + .03)], .011, 18, 6), M.rubber('#0d0e0f'));
  }
  if (rgb && !bare) lamps(g, kind, { R, h, z1, i, frame });
  // The part that turns
  const r = live(new THREE.Group()), soft = rgb && !bare, bm = soft ? glow(i + .1, .5, blade, { key: 'bl', emissiveMap: halo(), roughness: .32, side: THREE.DoubleSide }) : M.plastic(blade, kind === 'noct' ? .5 : .36), spec = { noct: { n: 9, span: .95, sweep: .3, twist: .2, tip: .13 }, plain: { n: 5, span: .84, sweep: .62, twist: .21, tip: .11 }, bare: { n: n || 11, span: .8, sweep: .85, twist: .15, tip: .08 }, halo: { n: 7, span: .86, sweep: .5 }, octa: { n: 9, span: .84, sweep: .45 }, zig: { n: 7, span: .88, sweep: .55 } }[kind];
  add(r, blades({ r0: hub * .93, r1: R - (kind === 'plain' || kind === 'bare' ? .012 : .004), ...spec }), bm);
  if (kind === 'plain' || kind === 'bare') add(r, lathe([[R - .016, .05], [R - .004, .05], [R - .004, -.05], [R - .016, -.05], [R - .016, .05]]), bm);   // a ring joins the tips and keeps them from shaking
  const cap = M.plastic(kind === 'noct' ? '#5c3b2b' : soft ? (light ? '#e6e8e9' : '#16181a') : frame, .42), top = Math.min(z1 - .02, .1); add(r, lathe([[0, top], [hub * .84, top], [hub * .95, top - .012], [hub, top - .032], [hub, -.1], [hub * .9, -.105]], 48), cap);
  if (kind === 'noct') add(r, lathe([[hub * .8, top + .001], [hub * .8, top + .004], [hub * .74, top + .004], [hub * .74, top + .001]], 48), M.smooth('#cfc3ac', .3));
  add(r, new THREE.CircleGeometry(hub * .72, 40), mk('hs' + kind + art + frame, () => Std({ map: sticker(kind, art, kind === 'noct' ? '#4b2f22' : light ? '#eceeee' : '#1b1d1f'), roughness: .38, metalness: kind === 'bare' ? .3 : .1 })), 0, 0, top + .002);
  if (soft) add(r, ring(hub * .9, .009, 40, 8), glow(i), 0, 0, top - .004); r.userData.rotor = true; g.add(r); return bake(g);
}

/* Light round the frame. The dimmer copies further in look like reflections between two mirrors. */
function lamps(g, kind, { R, h, z1, i, frame }) {
  const line = (pts, r, z, k, j) => add(g, tube(pts.map(p => V(p[0], p[1], 0)), r, pts.length * 6, 6), glow(j, k), 0, 0, z);
  if (kind === 'octa') {
    const face = new THREE.Shape(), oct = (a, f = .43) => [[a, a * f], [a * f, a], [-a * f, a], [-a, a * f], [-a, -a * f], [-a * f, -a], [a * f, -a], [a, -a * f]]; oct(h * .965).forEach((p, q) => face[q ? 'lineTo' : 'moveTo'](...p)); face.closePath(); const o = new THREE.Path(); o.absarc(0, 0, R + .01, 0, 2 * P, true); face.holes.push(o); add(g, extr(face, .014, .003, 1, 40), M.plastic('#0b0c0d', .12), 0, 0, z1 - .002);
    [[.955, 1, .02, .0105], [.905, .42, .016, .007], [.868, .16, .015, .005]].forEach(([a, k, z, r], q) => { const p = oct(h * a); for (let e = 0; e < 8; e++) { const A = p[e], B = p[(e + 1) % 8], L = Math.hypot(B[0] - A[0], B[1] - A[1]); add(g, bx(L + r * 1.6, r * 2, r * 1.7, r * .6), glow(i + e * .06 + q * .03, k), (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, z1 + z, 0, 0, Math.atan2(B[1] - A[1], B[0] - A[0])); } });
  } else if (kind === 'zig') {
    // A line that jogs in at every corner, front and back
    for (const z of [z1 + .004, -z1 - .004]) for (let q = 0; q < 4; q++) { const a = q * P / 2, C = Math.cos(a), S = Math.sin(a), t = p => [p[0] * h * C - p[1] * h * S, p[0] * h * S + p[1] * h * C]; [[[-.62, .955], [.36, .955]], [[.36, .955], [.52, .84]], [[.52, .84], [.95, .84]], [[.95, .84], [.95, .66]]].forEach(([A, B], e) => { const u = t(A), v = t(B), L = Math.hypot(v[0] - u[0], v[1] - u[1]); add(g, bx(L + .008, .02, .014, .005), glow(i + q * .1 + e * .03), (u[0] + v[0]) / 2, (u[1] + v[1]) / 2, z, 0, 0, Math.atan2(v[1] - u[1], v[0] - u[0])); }); }
  } else {
    // A frosted ring, bright inside and out
    add(g, lathe([[R + .034, z1 + .001], [R + .052, z1 + .012], [R + .05, z1 + .02], [R + .02, z1 + .02], [R + .012, z1 + .006], [R + .012, z1 - .05]].reverse()), glow(i)); add(g, lathe([[R + .012, -z1 + .05], [R + .012, -z1 - .004], [R + .046, -z1 - .012], [R + .05, -z1 - .002]].reverse()), glow(i + .2));
    for (const [x, y, a] of [[h, 0, 0], [-h, 0, 0], [0, h, P / 2], [0, -h, P / 2]]) for (const z of [.052, -.052]) add(g, bx(.012, h * 1.34, .016, .004), glow(i + .1, .8), x, y, z, 0, 0, a);
  }
}
