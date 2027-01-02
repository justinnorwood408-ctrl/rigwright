// The building kit shared by the parts, the room and everything on the desk: materials, shapes, and joining pieces together.
// 1 unit is 100 mm.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as X from './textures.js';
import { surf } from './surf.js';

export const P = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), V2 = (x, y = x) => new THREE.Vector2(x, y);
const mats = {};
export const mk = (k, f) => mats[k] ??= f(), Std = o => new THREE.MeshStandardMaterial(o);
export const every = f => Object.values(mats).forEach(f);
// Marks a material whose texture should keep its real size on every piece, however big the piece is
export const box = (m, s) => (m.userData.box = s, m);

/* Glass adds its reflections on top of what is behind it, instead of fading them along with the tint */
function clear(m) {
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float edge = pow(1. - saturate(abs(dot(normal, normalize(vViewPosition)))), 4.); float a = mix(opacity, min(1., opacity + .5), edge); gl_FragColor = vec4(totalDiffuse * a + totalSpecular * 1.35, a);').replace('#include <premultiplied_alpha_fragment>', ''); };
  m.premultipliedAlpha = true; m.customProgramCacheKey = () => 'clear'; return m;
}

/* Materials, shared so pieces can be merged into few draw calls */
export const M = {
  // Brushed metal
  metal: (c = '#c9cdd0', r = .32) => mk('m' + c + r, () => { const s = surf('brushed', { size: 1024, bump: 1.3 }); return box(Std({ color: c, metalness: 1, roughness: (r + .06) * 1.7, map: s.map, roughnessMap: s.orm, normalMap: s.normal, normalScale: V2(.22) }), 1.3); }),
  // Polished metal
  smooth: (c = '#dfe3e6', r = .16) => mk('s' + c + r, () => Std({ color: c, metalness: 1, roughness: r })),
  // Powder-coated steel
  powder: c => mk('p' + c, () => { const s = surf('grain', { k: [150, .75, 0, 0], size: 1024, bump: 1.5 }); return box(Std({ color: c, metalness: .12, roughness: 1.02, map: s.map, roughnessMap: s.orm, normalMap: s.normal, normalScale: V2(.24) }), 1.7); }),
  // Moulded plastic: rough kinds get a fine texture, glossy ones stay smooth
  plastic: (c, r = .5) => mk('l' + c + r, () => { if (r < .4) return Std({ color: c, roughness: r }); const s = surf('grain', { k: [210, .4, 0, 0], size: 1024, bump: 1.1 }); return box(Std({ color: c, roughness: r * 1.9, roughnessMap: s.orm, normalMap: s.normal, normalScale: V2(.3) }), 1.1); }),
  enamel: c => mk('e' + c, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: .35, clearcoat: 1, clearcoatRoughness: .06 })),
  rubber: (c = '#121314') => mk('rub' + c, () => { const s = surf('grain', { k: [210, .4, 0, 0], size: 1024, bump: 1.1 }); return box(Std({ color: c, roughness: .88, normalMap: s.normal, normalScale: V2(.35) }), 1.4); }),
  gold: () => mk('gold', () => Std({ color: '#e6b655', metalness: 1, roughness: .26 })),
  copper: () => mk('cop', () => Std({ color: '#d07a48', metalness: 1, roughness: .24 })),
  nickel: () => mk('nick', () => Std({ color: '#cfd0ce', metalness: 1, roughness: .19 })),
  solder: () => mk('sold', () => Std({ color: '#c4c8ca', metalness: 1, roughness: .38 })),
  // Tempered side glass, lightly smoked
  glass: (o = .1) => mk('gls' + o, () => clear(new THREE.MeshPhysicalMaterial({ color: '#0b0e10', transparent: true, opacity: o, roughness: .3, metalness: 0, ior: 1.55, specularIntensity: .5, side: THREE.FrontSide, depthWrite: false }))),
  // Clear acrylic with a milky edge
  acrylic: (c = '#e9eef2', o = .3) => mk('acr' + c + o, () => clear(new THREE.MeshPhysicalMaterial({ color: c, transparent: true, opacity: o, roughness: .12, ior: 1.49, side: THREE.DoubleSide, depthWrite: false }))),
  mesh: (c, rx, ry) => mk('h' + c + rx + ry, () => { const t = X.holes().clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return Std({ color: c, metalness: .5, roughness: .5, alphaMap: t, alphaTest: .5, side: THREE.DoubleSide }); }),
  // Punched steel. The holes are really see-through, and average out smoothly when they get too small to draw
  perf: (c, t, rx, ry) => mk('pf' + c + t + rx + ry, () => { const q = X[t]().clone(); q.repeat.set(rx, ry); q.needsUpdate = true; const m = Std({ color: c, metalness: .25, roughness: .52, alphaMap: q, alphaToCoverage: true, side: THREE.DoubleSide }); m.userData.perf = true; return m; }),
  map: (t, o = {}) => mk('t' + t.uuid + JSON.stringify(o), () => Std({ map: t, roughness: .55, ...o })),
  // Real wood at its real size, grain along the longest side
  wood: (c = 'walnut', gloss = 1) => mk('wd' + c + gloss, () => { const [a, b, k, g] = WOODS[c] || WOODS.walnut, s = surf('slab', { a, b, c: k, k: [1, 1, 1, g], size: 1024, bump: 1.4, seed: 5 }); const m = box(Std({ map: s.map, normalMap: s.normal, normalScale: V2(.5), roughnessMap: s.orm, roughness: 1.15 / gloss }), .22); m.userData.long = 1; return m; }),
  walnut: (c = '#ffffff') => M.wood(c === '#ffe2a8' ? 'oak' : c === '#4a4644' ? 'ash' : 'walnut'),
  // Cloth-covered cable
  sleeve: c => mk('sl' + c, () => { const s = surf('weave', { a: '#777', b: '#fff', k: [40, .3, 0, 0], size: 512, bump: 1.6 }); const m = Std({ color: c, roughness: .82, normalMap: s.normal, normalScale: V2(.9) }); m.userData.tube = [5, 1.2]; return m; }),
};
// Dark part of the grain, light part, knots, strength
export const WOODS = { walnut: ['#281a12', '#6c4e3a', '#140d08', 1], redwood: ['#2a140b', '#7a4830', '#160a05', 1], brown: ['#3a2416', '#8a6243', '#1e120a', .9], oak: ['#a87c4b', '#dcb787', '#5d3d20', .8], ash: ['#17150f', '#3b3732', '#0b0a09', .9], black: ['#0c0b0b', '#1e1c1b', '#050505', .7], grey: ['#6d665d', '#a49b90', '#3c3630', .8], white: ['#c9c5bc', '#eeebe4', '#a49c90', .5] };

/* Lit plastic. i is where the part sits in the colour wave. */
export const lit = [];
// k is how bright it gets, base its colour while the machine is off
export const glow = (i = 0, k = 1, base = '#e9eef0', o = {}) => mk('g' + Math.round(i * 12) + k + base + (o.key || ''), () => { const { key, ...q } = o, m = Std({ color: base, roughness: .35, emissive: '#000', ...q }); m.userData.i = i; m.userData.k = k; m.userData.base = new THREE.Color(base); lit.push(m); return m; });
export const led = mk('led', () => Std({ color: '#cfd6d6', emissive: '#000', roughness: .4 }));

/* Shapes */
export function add(g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
// Boxes always get a small bevel when they are big enough to show it, so their edges catch the light
export const bx = (w, h, d, r) => { const m = Math.min(w, h, d); if (r === undefined && m < .03) return new THREE.BoxGeometry(w, h, d); const e = r === undefined ? Math.min(.008, m * .18) : r; return e ? new RoundedBoxGeometry(w, h, d, e > .025 ? 4 : e > .012 ? 2 : 1, Math.min(e, m / 2.01)) : new THREE.BoxGeometry(w, h, d); };
export const cyl = (r, h, n = 32, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
export const pl = (w, h) => new THREE.PlaneGeometry(w, h);
export const ball = (r, n = 24) => new THREE.SphereGeometry(r, n, Math.ceil(n * .7));
export const ring = (r, t, n = 48, s = 10) => new THREE.TorusGeometry(r, t, s, n);
export const tube = (pts, r, n = 40, s = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, s);
export const extr = (shape, d, bevel = .01, seg = 2, curve = 28) => new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: seg, curveSegments: curve });
// A shape spun round the y axis: pairs of radius, height. sharp corners stay sharp.
export function turn(pts, n = 48) { return new THREE.LatheGeometry(pts.map(p => V2(p[0], p[1])), n); }
// The same for solid things: whichever way the outline was drawn, the outside faces out
export function spin(pts, n = 48) { let a = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }); return turn(a < 0 ? [...pts].reverse() : pts, n); }
// A closed outline from points, with an optional radius on each corner
export function poly(pts, r = 0) {
  const s = new THREE.Shape(), n = pts.length; if (!r) { pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); s.closePath(); return s; }
  for (let i = 0; i < n; i++) { const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], q = b[2] ?? r, la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(q, la / 2, lc / 2), p1 = [b[0] + (a[0] - b[0]) / la * k, b[1] + (a[1] - b[1]) / la * k], p2 = [b[0] + (c[0] - b[0]) / lc * k, b[1] + (c[1] - b[1]) / lc * k]; s[i ? 'lineTo' : 'moveTo'](...p1); s.quadraticCurveTo(b[0], b[1], ...p2); } s.closePath(); return s;
}
export const rect = (w, h, r = 0, x = 0, y = 0) => poly([[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], r);
export const live = o => (o.userData.live = true, o);

/* Texture positions worked out from where a point really is, so grain is the same size on a screw as on a door */
const _n = V(0, 0, 0);
function boxUV(q, s, long) {
  const p = q.attributes.position, n = q.attributes.normal, u = new Float32Array(p.count * 2); let ax = 0;
  if (long) { q.computeBoundingBox(); const b = q.boundingBox, d = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z]; ax = d.indexOf(Math.max(...d)); }
  // Work a triangle at a time, so no triangle is stretched between two directions
  for (let i = 0; i < p.count; i += 3) { _n.set(0, 0, 0); for (let j = 0; j < 3; j++) { _n.x += n.getX(i + j); _n.y += n.getY(i + j); _n.z += n.getZ(i + j); } const x = Math.abs(_n.x), y = Math.abs(_n.y), z = Math.abs(_n.z), k = x >= y && x >= z ? 0 : y >= z ? 1 : 2; for (let j = 0; j < 3; j++) { const c = [p.getX(i + j), p.getY(i + j), p.getZ(i + j)], a = k === 0 ? [2, 1] : k === 1 ? [0, 2] : [0, 1]; if (long && a[1] === ax) a.reverse(); u[(i + j) * 2] = c[a[0]] * s + k * .37; u[(i + j) * 2 + 1] = c[a[1]] * s + k * .21; } }
  q.setAttribute('uv', new THREE.BufferAttribute(u, 2));
}
/* Join everything that never moves, one mesh for each material */
export function bake(g) {
  g.updateMatrixWorld(true); const by = new Map(), inv = g.matrixWorld.clone().invert(), gone = [];
  (function walk(o) { for (const c of o.children) { if (c.userData.live || c.isInstancedMesh) continue; if (c.isMesh) { const k = c.material; let q = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone(); for (const a of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(a)) q.deleteAttribute(a); q.applyMatrix4(inv.clone().multiply(c.matrixWorld)); if (k.userData.box && !c.userData.ownUV) boxUV(q, k.userData.box, k.userData.long); (by.get(k) || by.set(k, []).get(k)).push(q); gone.push(c); } walk(c); } })(g);
  gone.forEach(m => m.removeFromParent());
  for (const [m, l] of by) { const q = mergeGeometries(l); l.forEach(x => x.dispose()); const o = new THREE.Mesh(q, m); o.receiveShadow = true; o.castShadow = !m.transparent; if (m.transparent) o.renderOrder = m.alphaMap ? 4 : 5; if (m.userData.perf) o.userData.noAO = true; g.add(o); }
  return g;
}
/* Many copies of one shape. list = [[x, y, z, rx, ry, rz, scale or [sx, sy, sz], colour]] */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();
export function many(g, geo, mat, list) {
  const o = new THREE.InstancedMesh(geo, mat, list.length); o.castShadow = o.receiveShadow = true; list.forEach((a, i) => { const s = a[6] ?? 1; _m.compose(V(a[0], a[1], a[2]), _q.setFromEuler(_e.set(a[3] || 0, a[4] || 0, a[5] || 0)), Array.isArray(s) ? V(...s) : V(s, s, s)); o.setMatrixAt(i, _m); if (a[7]) o.setColorAt(i, _c.set(a[7])); }); o.computeBoundingSphere(); g.add(o); return o;
}
export const word = (g, txt, w, col, x, y, z, rx = 0, ry = 0, rz = 0, o = {}) => add(g, pl(w, w * .2), M.map(X.label('w' + txt + col, 512, 102, null, [[txt, 78, .5, .76, col, 'center']]), { transparent: true, roughness: .4, ...o }), x, y, z, rx, ry, rz);
