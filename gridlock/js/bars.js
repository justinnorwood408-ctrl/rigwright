// Swing bars: yellow bars you grab in the air, whip under with your legs up, and fly off to the next one.
import { THREE, v3 } from './core.js';

const Y = v3(0, 1, 0), _a = v3(), _b = v3(), YELLOW = '#f2b02c', BLACK = '#1d2024', STEEL = '#56626a';
// where they stand: [x, z, direction, how many]. Low rows can be reached from the ground, high ones run between two towers.
const PLACES = {
  grid: { low: [[6, 23, '-z', 5]], high: [[-17, 33, '+x', 3]] }, city: { low: [[-13, 52, '+x', 5]], high: [[29, 51, '+x', 3]] },
  town: { low: [[6, 31, '-z', 5]], high: [[-37, -23, '+x', 3]] }, forest: { low: [[-41, 7, '+x', 3]], high: [] },
};
const LOW = 3, GAP = 5.2, DECK = 5, HIGH = 2.95, REACH = 5, STEP = 5.6, WIDE = 2.6;
const DIR = { '+x': v3(1, 0, 0), '-x': v3(-1, 0, 0), '+z': v3(0, 0, 1), '-z': v3(0, 0, -1) };

/** Collects simple shapes into one mesh, each with its own colour. */
class Parts {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(g, color, m) { const q = g.toNonIndexed(), k = new THREE.Color(color); q.applyMatrix4(m); this.p.push(...q.attributes.position.array); this.n.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) this.c.push(k.r, k.g, k.b); g.dispose(); q.dispose(); }
  tube(a, b, r, color, seg = 12) { const d = _a.subVectors(b, a), l = d.length(); this.add(new THREE.CylinderGeometry(r, r, l, seg), color, new THREE.Matrix4().compose(_b.addVectors(a, b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()), v3(1, 1, 1))); }
  box(at, x, y, z, yaw, color) { this.add(new THREE.BoxGeometry(x, y, z), color, new THREE.Matrix4().makeRotationY(yaw).setPosition(at)); }
  mesh(mat) { const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }
}
function grating() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#7d8890'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#2b3136'; for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) x.fillRect(i * 16 + 3, j * 8 + 2, 10, 4); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t; }

/** Put the bars of a map in place. Returns the bars, the decks to land on and the jump pads that lead up. */
export function buildBars(W, id) {
  const P = W.phys, out = { list: [], decks: [], pads: [] }, S = new Parts(), here = PLACES[id]; if (!here) return out; let deck = null;
  const floor = (x, z) => { const h = P.ray(v3(x, 14, z), v3(0, -1, 0), 24, 0xffffffff); return h ? h.point.y : 0; };
  const bar = (c, side, half) => { const at = t => c.clone().addScaledVector(side, t); out.list.push({ c: c.clone(), side: side.clone(), half }); S.tube(at(-half), at(half), 0.034, YELLOW); for (const t of [-half + 0.05, -half / 2, 0, half / 2, half - 0.05]) S.tube(at(t - 0.05), at(t + 0.05), 0.037, BLACK); };
  for (const [x, z, k, n] of here.low) { const d = DIR[k], side = v3(-d.z, 0, d.x);
    for (let i = 0; i < n; i++) { const c = v3(x, 0, z).addScaledVector(d, i * GAP), y = floor(c.x, c.z); c.y = y + LOW; bar(c, side, 1.5); for (const s of [-1.55, 1.55]) { const f = c.clone().addScaledVector(side, s), g = floor(f.x, f.z) - 0.1, top = c.y + 0.18; S.tube(v3(f.x, g, f.z), v3(f.x, top, f.z), 0.075, STEEL); S.tube(v3(f.x, c.y - 0.09, f.z), v3(f.x, c.y + 0.09, f.z), 0.1, BLACK); S.box(v3(f.x, g + 0.13, f.z), 0.36, 0.08, 0.36, 0, BLACK); P.staticRod(f.x, (g + top) / 2, f.z, (top - g) / 2, 0.075); } } }
  for (const [x, z, k, n] of here.high) { const d = DIR[k], side = v3(-d.z, 0, d.x), o = v3(x, 0, z), y0 = floor(x, z), dy = y0 + DECK, by = dy + HIGH, len = REACH * 2 + STEP * (n - 1), hang = 1.05, up = by + 2.7, ends = [o.clone(), o.clone().addScaledVector(d, len)];
    for (const e of ends) { const f = e.clone().addScaledVector(side, hang), g = floor(f.x, f.z) - 0.1; S.tube(v3(f.x, g, f.z), v3(f.x, up + 0.4, f.z), 0.2, STEEL, 16); for (const h of [1.2, 3.1, 5.9, 7.4]) S.tube(v3(f.x, y0 + h, f.z), v3(f.x, y0 + h + 0.16, f.z), 0.24, h > 5 ? YELLOW : BLACK, 16); P.staticRod(f.x, (g + up) / 2, f.z, (up - g) / 2, 0.2); S.box(v3(f.x, g + 0.2, f.z), 0.9, 0.2, 0.9, 0, BLACK);
      const g8 = new THREE.CylinderGeometry(WIDE, WIDE, 0.12, 8); S.add(g8, STEEL, new THREE.Matrix4().setPosition(e.x, dy - 0.065, e.z)); for (let i = 0; i < 8; i++) { const p = a => v3(e.x + Math.sin(a) * WIDE, dy - 0.03, e.z + Math.cos(a) * WIDE), a = i * Math.PI / 4; S.tube(p(a), p(a + Math.PI / 4), 0.06, i % 2 ? YELLOW : BLACK, 8); S.tube(v3(f.x, dy - 1, f.z), p(a).lerp(e, 0.15).setY(dy - 0.12), 0.035, STEEL, 6); }
      P.staticRod(e.x, dy - 0.065, e.z, 0.06, WIDE); deck ||= W.surface(grating(), { metalness: 0.3, roughness: 0.6, name: 'grating' }); const m = new THREE.Mesh(new THREE.CircleGeometry(WIDE - 0.05, 8, Math.PI / 8).rotateX(-Math.PI / 2).translate(e.x, dy + 0.002, e.z), deck); m.receiveShadow = true; W.put(m); out.decks.push({ at: v3(e.x, dy, e.z) }); }
    const a = ends[0].clone().addScaledVector(side, hang).setY(up), b = ends[1].clone().addScaledVector(side, hang).setY(up); S.tube(a, b, 0.03, BLACK, 6);
    for (let i = 0; i < n; i++) { const c = o.clone().addScaledVector(d, REACH + STEP * i).setY(by); bar(c, side, 1.55); const h = c.clone().addScaledVector(side, hang); S.tube(h, v3(h.x, up, h.z), 0.055, STEEL); S.box(h, 0.2, 0.2, 0.2, 0, BLACK); S.box(v3(h.x, up, h.z), 0.16, 0.2, 0.16, 0, BLACK); }
    ends.forEach((e, i) => { const q = e.clone().addScaledVector(d, i ? WIDE + 1.7 : -WIDE - 1.7); out.pads.push({ x: q.x, y: floor(q.x, q.z), z: q.z, r: 1.1, vy: 15 }); }); }
  if (S.p.length) { const m = S.mesh(W.surface(null, { vertexColors: true, metalness: 0.25, roughness: 0.55, name: 'bars' })); m.name = 'bars'; W.put(m); } return out;
}

/** The point of a bar that is nearest to p, staying off its ends. */
export function onBar(b, p, out = v3()) { const t = Math.max(-b.half + 0.32, Math.min(b.half - 0.32, _a.subVectors(p, b.c).dot(b.side))); return out.copy(b.c).addScaledVector(b.side, t); }
