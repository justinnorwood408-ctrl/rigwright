// Graphics cards. Origin at the slot: the rear bracket is on the left, the fans face down, the long edge faces the glass (z).
import * as THREE from 'three';
import { P, V, mk, Std, M, glow, add, bx, cyl, pl, ring, tube, extr, poly, rect, live, bake, many } from './kit.js';
import { fan } from './fans.js';
import * as X from './textures.js';

const D = 1.2, Z0 = .07, F = '"Barlow Condensed", "Arial Narrow", sans-serif';
const sock = () => M.smooth('#8c9194', .28);
// A small hex-socket screw, lying flat on a surface whose outside is up
const screwTop = (g, x, y, z, r = .022, c) => { add(g, cyl(r, .014, 16), c || sock(), x, y + .004, z); add(g, cyl(r * .5, .004, 6), M.plastic('#08090a', .6), x, y + .0125, z); };

/* The metal plate with the monitor sockets, and the vents between them */
function bracket(g, T) {
  const m = M.metal('#c3c7ca', .24), h = T + .3, s = new THREE.Shape(); s.moveTo(-h, 0); s.lineTo(.1, 0); s.lineTo(.1, 1.18); s.lineTo(-h, 1.18); s.closePath();
  const hole = (x, y, w, d, r = .012) => { const q = poly([[x - w / 2, y - d / 2], [x + w / 2, y - d / 2], [x + w / 2, y + d / 2], [x - w / 2, y + d / 2]].reverse(), r); s.holes.push(q); };
  const ports = [[.2, 'dp'], [.44, 'dp'], [.68, 'dp'], [.93, 'hd']]; ports.forEach(([z]) => hole(-.075, z, .085, .19)); for (let r = 0; r < (T > .45 ? 2 : 1); r++) for (let i = 0; i < 8; i++) hole(-.215 - r * .13, .15 + i * .125, .075, .085, .02);
  const b = add(g, extr(s, .012, .003, 1, 4), m, .006, 0, .02, 0, 0, 0); b.geometry.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1)); b.position.set(-.012, 0, .02);
  ports.forEach(([z, k]) => { add(g, bx(.12, .082, .185, .008), M.smooth('#b9bec1', .26), .05, -.075, z + .02); add(g, bx(.02, .06, .16, .006), M.plastic('#060708', .5), -.012, -.075, z + .02); add(g, bx(.022, .014, k === 'dp' ? .11 : .12, 0), M.gold(), -.013, -.075, z + .02); });
  add(g, bx(.022, .02, 1.18, .004), m, .006, .11, .61); add(g, bx(.1, .014, 1.05, .004), m, -.04, .115, .66); screwTop(g, .01, .118, 1.16, .03);
}
/* Circuit board: gold fingers with the key gap, and the edge parts you can see from the side */
function board(g, L, c) {
  add(g, bx(L - .12, .016, D - .1, .003), M.plastic(c, .42), L / 2, -.012, .64); add(g, bx(.92, .016, .15, .003), M.plastic(c, .42), .965, -.012, .015); many(g, bx(.007, .0185, .075, 0), M.gold(), [...Array(58)].map((_, i) => [.52 + i * .0152 + (i > 7 ? .02 : 0), -.012, -.02])); add(g, bx(.05, .017, .11, .003), M.plastic(c, .42), 1.47, -.012, -.01);
  many(g, bx(.055, .034, .055, .006), M.plastic('#46494c', .62), [...Array(9)].map((_, i) => [L * .52 + i * .068, -.037, 1.19])); many(g, cyl(.024, .06, 14), M.smooth('#c7cbce', .28), [...Array(7)].map((_, i) => [.25 + i * .07, -.05, 1.18]));
}
// Fin stack: thin upright sheets along the length, with pipes running through and curling round at the end
function heatsink(g, x0, x1, T, z0 = .1, z1 = 1.2, col = '#cfd2d5') {
  const n = Math.floor((x1 - x0) / .022), h = T - .15; many(g, bx(.0045, h, z1 - z0, 0), M.smooth(col, .28), [...Array(n)].map((_, i) => [x0 + i * .022, -.04 - h / 2 - .03, (z0 + z1) / 2])); add(g, bx(x1 - x0 - .02, h * .7, z1 - z0 - .08, 0), M.plastic('#151617', .9), (x0 + x1) / 2, -.07 - h / 2, (z0 + z1) / 2); for (const z of [z0 + .3, z1 - .3]) add(g, bx(x1 - x0, .005, .05, 0), M.smooth(col, .28), (x0 + x1) / 2, -.07 - h, z);
}
function pipes(g, x0, x1, T, n = 4) { for (let i = 0; i < n; i++) { const z = .32 + i * .62 / (n - 1), y = -.11 - (i % 2) * .05, m = M.nickel(); add(g, tube([V(x0, y, z), V((x0 + x1) / 2, y, z), V(x1 - .08, y, z), V(x1 + .015, y - .03, z), V(x1 + .035, y - .1, z), V(x1 + .005, y - .16, z), V(x1 - .12, y - .175, z)], .03, 40, 10), m); } }
/* Twelve-pin and eight-pin power sockets on the top edge */
function power(g, x, z, two) { const b = M.plastic('#0c0d0e', .55); add(g, bx(two ? .44 : .3, .13, .13, .008), b, x, -.075, z); for (let i = 0; i < (two ? 8 : 6); i++) for (const y of [-.045, -.1]) { add(g, bx(.034, .034, .01, .004), M.plastic('#000', .9), x + (i - (two ? 3.5 : 2.5)) * .046, y, z + .062); add(g, bx(.01, .01, .012, 0), M.gold(), x + (i - (two ? 3.5 : 2.5)) * .046, y, z + .061); } }

/* Artwork */
const plate = (key, w, h, f) => X.label('bp3' + key, w, h, null, [], f);
const chevrons = (c, x, y, w, h, n, col, a = 1) => { c.strokeStyle = col; for (let i = 0; i < n; i++) { c.globalAlpha = a * (1 - i / n * .85); c.lineWidth = 7 - i * .3; const o = i * w / n; c.beginPath(); c.moveTo(x + o, y + h); c.lineTo(x + o + h * .55, y); c.stroke(); } c.globalAlpha = 1; };

/* Nvidio: a machined frame round the fins, dark ends, and a fan at each side */
function founders(g, p, L, T) {
  const fr = M.metal(p.id === 'breeze' ? '#8d9295' : '#b6babd', .22), dk = M.powder('#26282a'), blk = M.plastic('#101112', .5), cx = L / 2 + .02, cz = Z0 + D / 2, n = p.fans, r = Math.min(.53, (L - .3) / n / 2);
  heatsink(g, .1, L - .04, T, .12, 1.2, '#3a3d40'); pipes(g, .4, L - .08, T);
  // Fan side: a flat plate with round openings, cut away in a V in the middle to show the fins
  const xs = n > 1 ? [r + .12, L - r - .12] : [L * .56], s = new THREE.Shape(), q = .045; s.moveTo(q, 0); s.lineTo(L - q, 0); s.quadraticCurveTo(L, 0, L, q); s.lineTo(L, D - q); s.quadraticCurveTo(L, D, L - q, D); s.lineTo(q, D); s.quadraticCurveTo(0, D, 0, D - q); s.lineTo(0, q); s.quadraticCurveTo(0, 0, q, 0);
  xs.forEach(x => { const h = new THREE.Path(); h.absarc(x, D / 2, r + .012, 0, 2 * P, true); s.holes.push(h); }); if (n > 1) { const a = (xs[0] + r) + .055, b = xs[1] - r - .055, m = (a + b) / 2, half = Math.max(.05, (b - a) / 2); for (const e of [0, 1]) s.holes.push(poly(e ? [[m - half - .15, D - .1], [m + half + .15, D - .1], [m, D * .56]] : [[m - half - .15, .1], [m, D * .44], [m + half + .15, .1]], .03)); }
  add(g, extr(s, .03, .008, 2, 40), dk, .02, -T + .035, Z0, P / 2);
  // Frame: two long rails with a groove, two ends, and the crossing bars
  for (const z of [Z0 + .012, Z0 + D - .012]) { add(g, bx(L, .055, .05, .016), fr, cx, -T + .012, z); add(g, bx(L, .05, .05, .014), fr, cx, .012, z); } for (const x of [.045, L - .005]) add(g, bx(.05, .055, D, .016), fr, x, -T + .012, cz);
  if (n > 1) { const a = xs[0] + r + .03, b = xs[1] - r - .03, w = b - a + .3, l = Math.hypot(w, D - .05), t = Math.atan2(D - .05, w); for (const e of [-1, 1]) add(g, bx(l, .04, .045, .012), fr, (a + b) / 2 + .02, -T + .006, cz, 0, e * t); } else add(g, bx(.05, .04, D - .04, .012), fr, L * .2, -T + .006, cz);
  xs.forEach((x, i) => { add(g, ring(r + .006, .009, 56, 8), p.glow ? glow(.6 + i * .15) : fr, x + .02, -T - .005, cz, P / 2); const f = fan({ bare: 1, s: r * 2 + .1, n: 9, frame: '#141516', blade: '#1d1f20', art: '#9a9fa3' }); f.rotation.x = P / 2; f.position.set(x + .02, -T + .075, cz); g.add(live(f)); });
  // Back plate: dark sheet, long vents, engraved lines
  add(g, bx(L - .06, .022, D - .07, .006), dk, cx, .012, cz); const bw = 1400, bh = Math.round(bw * (D - .1) / (L - .1)); add(g, pl(L - .1, D - .1), M.map(plate(p.id, bw, bh, (c, w, h) => {
    c.fillStyle = '#050606'; const vx = w * .72; for (let i = 0; i < 26; i++) c.fillRect(vx + i * 12, h * .14, 6, h * .72); c.strokeStyle = '#85898c'; c.lineWidth = 4; c.strokeRect(vx - 14, h * .11, 26 * 12 + 22, h * .78);
    c.globalAlpha = .5; c.lineWidth = 2; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(w * .47 + i * 13, h * .06); c.lineTo(w * .58 + i * 13, h * .5); c.lineTo(w * .47 + i * 13, h * .94); c.stroke(); } c.globalAlpha = 1; c.fillStyle = '#d3d6d8'; c.font = `700 ${h * .2}px ${F}`; c.fillText('GEFORS', w * .05, h * .4); c.font = `700 ${h * .33}px ${F}`; c.fillStyle = '#f3f4f5'; c.fillText(p.tag, w * .05, h * .74, w * .42); c.font = `600 ${h * .055}px Barlow, sans-serif`; c.fillStyle = '#8b9093'; c.fillText('Graphics card. Do not lift by the fans.', w * .052, h * .87);
  }), { transparent: true, roughness: .4, metalness: .35 }), cx, .0245, cz, -P / 2); for (const [x, z] of [[.14, .1], [L - .1, .1], [.14, D - .1], [L - .1, D - .1], [L * .5, .1], [L * .5, D - .1]]) screwTop(g, x + .02, .022, Z0 + z);
  // The long edge you see through the glass
  const ez = Z0 + D + .001; add(g, bx(L * .56, .15, .028, .01), dk, L * .34, -T * .46, ez); add(g, pl(L * .5, L * .05), mk('gf' + p.id, () => { const t = X.label('gfe' + p.id, 1024, 102, null, [[`GEFORS ${p.tag}`, 88, .5, .82, '#fff', 'center']]); return p.glow ? Object.assign(Std({ color: '#cfd3d6', transparent: true, map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: .55, roughness: .4 }), {}) : Std({ map: t, transparent: true, roughness: .35, metalness: .5 }); }), L * .34, -T * .46, ez + .0155);
  if (p.glow) for (const y of [-T * .13, -T * .8]) add(g, bx(L * .52, .012, .012, .003), glow(.7), L * .34, y, ez + .004); add(g, bx(.026, T - .08, D - .08, .008), dk, L + .004, -T / 2 + .01, cz); for (let i = 0; i < 8; i++) add(g, bx(.028, .012, D * .62, 0), blk, L + .006, -.09 - i * (T - .16) / 8, cz);
  power(g, L * .7, Z0 + D - .035);
}

/* Raydeon: a black angular cover, red lines and three fans */
function red(g, p, L, T) {
  const blk = M.powder('#1c1d1e'), hi = M.plastic('#0b0c0d', .2), acc = M.metal('#c3222a', .3), gun = M.metal('#54585b', .28), n = p.fans, cz = Z0 + D / 2, r = Math.min(.505, (L - .16) / n / 2 - .015), xs = [...Array(n)].map((_, i) => L * (i + .5) / n), cx = L / 2 + .02;
  heatsink(g, .1, L - .05, T, .1, 1.21); pipes(g, .35, L - .1, T, 5);
  // Cover: angled ends, round openings, raised spine between the fans
  const s = poly([[.07, 0], [L - .16, 0], [L, .17], [L, D - .1], [L - .1, D], [.18, D], [0, D - .18], [0, .07]], .03); xs.forEach(x => { const h = new THREE.Path(); h.absarc(x, D / 2, r + .014, 0, 2 * P, true); s.holes.push(h); }); add(g, extr(s, .05, .014, 2, 36), blk, .02, -T + .06, Z0, P / 2);
  for (let i = 0; i <= n; i++) { const x = i === 0 ? .1 : i === n ? L - .1 : L * i / n; for (const e of [-1, 1]) { add(g, bx(.3, .018, .05, .006), gun, x + .02, -T - .004, cz + e * (D / 2 - .09), 0, e * .75); add(g, bx(.24, .02, .012, .003), acc, x + .02 + e * .012, -T - .0065, cz + e * (D / 2 - .15), 0, e * .75); } }
  for (const e of [-1, 1]) for (const x of [.2, L - .16]) screwTop(g, x, -T - .01, cz + e * (D / 2 - .05), .018);
  xs.forEach((x, i) => { add(g, ring(r + .008, .011, 56, 8), p.glow ? glow(.55 + i * .12) : gun, x + .02, -T - .008, cz, P / 2); const f = fan({ bare: 1, s: r * 2 + .1, n: 11, frame: '#141516', blade: '#1b1c1d', art: '#d8232a' }); f.rotation.x = P / 2; f.position.set(x + .02, -T + .07, cz); g.add(live(f)); });
  // Sides: a sloping skirt that shows the fins above it
  const skirt = (z, f) => { const q = poly([[.05, -T + .03], [L - .03, -T + .03], [L - .03, -T * .42], [L * .82, -T * .6], [L * .56, -T * .6], [L * .5, -T * .42], [L * .16, -T * .42], [L * .1, -T * .6], [.05, -T * .6]], .02); add(g, extr(q, .03, .008, 2, 8), blk, .02, 0, z - (f ? 0 : .03)); }; skirt(Z0 + D - .02, 1); skirt(Z0 + .03, 0);
  const ez = Z0 + D + .012; add(g, bx(L * .3, .022, .012, .004), acc, L * .33 + .02, -T * .5, ez + .008); add(g, bx(L * .18, .022, .012, .004), acc, L * .69 + .02, -T * .7, ez + .008); if (p.glow) { add(g, bx(L * .86, .014, .012, .004), glow(.72), cx, -T * .93, ez + .006); }
  add(g, bx(L * .4, .13, .025, .01), hi, L * .33, -.08, ez - .01); add(g, pl(L * .36, L * .036), mk('rd' + p.id, () => { const t = X.label('rde' + p.id, 1024, 102, null, [['RAYDEON', 92, .5, .84, '#fff', 'center']]); return Std({ map: t, transparent: true, emissiveMap: t, emissive: p.glow ? '#ff2a30' : '#000', emissiveIntensity: .8, roughness: .35 }); }), L * .33, -.08, ez + .004);
  // Back plate with a cut-out that lets air through
  const bs = poly([[.03, .03], [L - .12, .03], [L - .02, .13], [L - .02, D - .03], [.03, D - .03]], .03), sl = L * .74; for (let i = 0; i < 9; i++) bs.holes.push(poly([[sl + i * .065, .2], [sl + .035 + i * .065, .2], [sl - .055 + i * .065, D - .2], [sl - .09 + i * .065, D - .2]].reverse(), .012)); add(g, extr(bs, .016, .004, 1, 6), blk, .02, .03, Z0, P / 2);
  const bw = 1400, bh = Math.round(bw * (D - .1) / (L - .1)); add(g, pl(L - .1, D - .1), M.map(plate(p.id, bw, bh, (c, w, h) => { chevrons(c, w * .42, h * .08, w * .24, h * .84, 9, '#c3222a', .95); c.fillStyle = '#f2f2f2'; c.font = `700 ${h * .2}px ${F}`; c.fillText('RAYDEON', w * .045, h * .36); c.font = `700 ${h * .34}px ${F}`; c.fillText(p.tag, w * .045, h * .72, w * .36); c.fillStyle = '#c3222a'; c.fillRect(w * .047, h * .8, w * .16, h * .03); }), { transparent: true, roughness: .42 }), cx, .0355, cz, -P / 2);
  for (const [x, z] of [[.12, .1], [L * .36, .1], [.12, D - .1], [L * .36, D - .1], [L * .69, .1], [L * .66, D - .1], [L - .09, D - .1]]) screwTop(g, x + .02, .034, Z0 + z); for (const [x, z] of [[1.16, .42], [1.58, .42], [1.16, .84], [1.58, .84]]) if (x < sl - .2) screwTop(g, x, .034, Z0 + z, .026, M.smooth('#c9cdd0', .25)); add(g, bx(.022, T - .1, D * .8, .008), blk, L + .008, -T / 2, cz);
  power(g, L * .7, Z0 + D - .03, p.fans > 2);
}
export function makeGpu(p) {
  const g = new THREE.Group(), L = p.len / 100, T = p.th; bracket(g, T); board(g, L, '#0f1213'); (p.brand === 'Nvidio' ? founders : red)(g, p, L, T); return bake(g);
}
