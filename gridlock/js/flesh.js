// What a body is made of. Every person is about ten thousand separate points on a 2 cm lattice: skin, fat, muscle, bone, organs and vessels.
// A bullet tears its own path through them, as wide and as deep as its calibre allows, and the torn points show on the body.
import { THREE, v3, clamp, rand } from './core.js';
const C = 0.02, NX = 60, NY = 98, NZ = 36, LO = v3(-0.6, -0.03, -0.4), N = NX * NY * NZ, Q = () => new THREE.Quaternion(), _q = Q(), _a = v3(), _b = v3(), _d = v3(), _p = v3();
export const T = { none: 0, skin: 1, fat: 2, muscle: 3, bone: 4, organ: 5, brain: 6, gut: 7, vessel: 8 };
const TOUGH = [0, 1.1, 0.7, 1, 4.2, 0.8, 0.9, 0.6, 0.5];                              // how much each slows a bullet down
const at = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= NX || y >= NY || z >= NZ ? -1 : x + NX * (y + NY * z);
const cell = p => at(Math.floor((p.x - LO.x) / C), Math.floor((p.y - LO.y) / C), Math.floor((p.z - LO.z) / C));

/** Tear shapes per calibre: hole (cm), cavity (cm), where the cavity is widest (cm deep), reach through soft flesh (cm), and how well it takes things apart. */
export const CALIBRE = {
  '9 mm': [0.9, 0.7, 5, 31, 0.7], '.357 SIG': [0.9, 1.1, 6, 33, 0.85], '.45 ACP': [1.25, 1.1, 6, 29, 0.95], '.50 AE': [1.4, 2.4, 7, 42, 1.6], '12 gauge': [0.95, 0.9, 2, 17, 1.05],
  '5.56 mm': [0.8, 3, 9, 34, 1.3], '7.62x39 mm': [0.9, 2.9, 14, 48, 1.45], '7.62 NATO': [1.05, 3.8, 13, 62, 1.8], '6.8 mm': [1, 4.1, 11, 60, 1.9], '.308': [1.1, 4.6, 11, 76, 2.4], '.300 Win Mag': [1.2, 6, 12, 96, 3.2], '.338 Lapua': [1.3, 7.2, 13, 115, 4], splinter: [0.9, 1.3, 1, 13, 1.2],
};
const GUN = { glock: '9 mm', p250: '.357 SIG', deagle: '.50 AE', mp9: '9 mm', fennec: '9 mm', ump: '.45 ACP', xm1014: '12 gauge', m249: '5.56 mm', galil: '5.56 mm', ak47: '7.62x39 mm', m4a4: '5.56 mm', ssg08: '.308', aug: '5.56 mm', xm2010: '.300 Win Mag', negev: '7.62 NATO', xm250: '6.8 mm', awp: '.338 Lapua' };
export const calibre = id => GUN[id] || '9 mm';

const BONES = [['hip', 'knee', 0.078, 0.017], ['knee', 'ankle', 0.055, 0.017], ['ankle', 'ball', 0.042, 0.017], ['shoulder', 'elbow', 0.052, 0.014], ['elbow', 'wrist', 0.042, 0.014], ['wrist', 'f21', 0.036, 0.012]].flatMap(([a, b, r, h]) => ['L', 'R'].map(s => [a + s, b + s, r, h]));
const BALLS = [['heart', 0.018, 1.355, 0.03, 0.05], ['lung', 0.078, 1.37, 0, 0.062], ['lung', -0.078, 1.37, 0, 0.062], ['liver', -0.055, 1.215, 0.03, 0.055], ['stomach', 0.05, 1.2, 0.04, 0.045], ['kidney', 0.06, 1.14, -0.05, 0.03], ['kidney', -0.06, 1.14, -0.05, 0.03]];
/** Which kind of flesh is where, worked out once from the resting skeleton and the clothes on it. */
export function makeFlesh(M) {
  const kind = new Uint8Array(N), R = M.rest, segs = BONES.filter(([a, b]) => R[a] && R[b]).map(([a, b, r, h]) => ({ a: R[a].p, d: v3().subVectors(R[b].p, R[a].p), r, h })); for (const s of segs) s.l2 = s.d.lengthSq();
  const put = (x, y, z) => {
    let t = 0; const layer = (k, bone) => { const q = bone ? T.bone : k > 0.9 ? T.skin : k > 0.78 ? T.fat : T.muscle; t = Math.max(t, q === T.bone ? 4 : q); };
    for (const s of segs) { const k = clamp(((x - s.a.x) * s.d.x + (y - s.a.y) * s.d.y + (z - s.a.z) * s.d.z) / s.l2, 0, 1), d = Math.hypot(x - s.a.x - s.d.x * k, y - s.a.y - s.d.y * k, z - s.a.z - s.d.z * k); if (d < s.r) layer(d / s.r, d < s.h); if (d < s.r && Math.abs(d - s.h - 0.014) < 0.008 && x * s.a.x > 0 && Math.abs(x) < Math.abs(s.a.x + s.d.x * k) - 0.008) return T.vessel; }
    if (y > 0.86 && y < 1.5) {                                                       // the trunk: an oval, ribs near the outside, organs within
      const w = y > 1.4 ? 0.165 - (y - 1.4) * 0.5 : y > 1.2 ? 0.155 : 0.145, h = 0.112, k = Math.hypot(x / w, (z - 0.01) / h); if (k < 1) {
        if (Math.hypot(x, z + 0.07) < 0.024) return T.bone; if (Math.abs(x) < 0.014 && Math.abs(z + 0.035) < 0.014) return T.vessel; for (const [, a, b, c, r] of BALLS) if (Math.hypot(x - a, y - b, z - c) < r) return T.organ;
        if (y > 1.2 && y < 1.46 && k > 0.72 && k < 0.88 && ((y / 0.04) % 1) < 0.5) return T.bone; if (y < 0.98 && k > 0.45 && k < 0.8) return T.bone; if (y < 1.2 && k < 0.7) return T.gut; layer(k, false);
      }
    }
    if (y >= 1.45 && y < 1.61) { const d = Math.hypot(x, z - 0.005) / 0.06; if (d < 1) { if (Math.hypot(x, z + 0.02) < 0.018) return T.bone; if (Math.abs(Math.abs(x) - 0.035) < 0.01 && Math.abs(z - 0.02) < 0.012) return T.vessel; layer(d, false); } }
    if (y > 1.55 && y < 1.82) { const d = Math.hypot(x / 0.082, (y - 1.685) / 0.125, (z - 0.035) / 0.104); if (d < 1) { if (y > 1.63 && d < 0.72) return T.brain; if (d < 0.86) return T.bone; return T.skin; } }
    return t;
  };
  let i = 0; for (let z = 0; z < NZ; z++) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++, i++) kind[i] = put(LO.x + (x + 0.5) * C, LO.y + (y + 0.5) * C, LO.z + (z + 0.5) * C);
  // the drawn surface counts as skin wherever the estimate left a gap
  M.scene.traverse(o => { const r = o.isSkinnedMesh && !/lod/.test(o.name) && o.geometry.attributes.aRest; if (r) for (let k = 0; k < r.count; k++) { const c = cell(_a.set(r.getX(k), r.getY(k), r.getZ(k))); if (c >= 0) kind[c] = kind[c] || T.skin; } });
  return { kind, count: kind.reduce((s, k) => s + (k > 0), 0) };
}

const blank = (() => { const t = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); t.format = THREE.RGFormat; t.unpackAlignment = 1; t.needsUpdate = true; return t; })();
export const fleshUniforms = () => ({ uPts: { value: blank }, uTorn: { value: 0 } });
export const FLESH_BOX = `const vec3 pLo = vec3(${LO.x.toFixed(3)}, ${LO.y.toFixed(3)}, ${LO.z.toFixed(3)}), pSz = vec3(${(NX * C).toFixed(3)}, ${(NY * C).toFixed(3)}, ${(NZ * C).toFixed(3)});`;

const OUTSIDE = 0.1;
/** The torn points of one body. */
export class Flesh {
  constructor(model, set) {
    this.kind = (model.flesh ||= makeFlesh(model)).kind; this.g = set.g; const old = set.fleshTex; this.tex = old || new THREE.Data3DTexture(new Uint8Array(N * 2), NX, NY, NZ); const t = this.tex;
    if (!old) { t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; set.fleshTex = t; } this.data = t.image.data; this.data.fill(0); t.needsUpdate = true; this.g.uPts.value = t; this.g.uTorn.value = 1; this.runs = []; this.tick = 0; this.torn = 0;
  }
  /** Tear everything within r of a point. Returns nothing; adds what was hit to `sum`. */
  ball(p, r, power, sum, soak = 1.9) {
    const D = this.data, K = this.kind, R = r * soak, x0 = Math.floor((p.x - R - LO.x) / C), x1 = Math.floor((p.x + R - LO.x) / C), y0 = Math.floor((p.y - R - LO.y) / C), y1 = Math.floor((p.y + R - LO.y) / C), z0 = Math.floor((p.z - R - LO.z) / C), z1 = Math.floor((p.z + R - LO.z) / C);
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = at(x, y, z); if (i < 0) continue; const d = Math.hypot(LO.x + (x + 0.5) * C - p.x, LO.y + (y + 0.5) * C - p.y, LO.z + (z + 0.5) * C - p.z), k = 1 - d / r, was = D[i * 2];
      if (k > 0) { const a = Math.min(255, was + 255 * Math.min(1, k * 1.7) * power * (K[i] === T.bone ? 0.7 : 1)); D[i * 2] = a; if (was < 110 && a >= 110 && K[i]) { this.torn++; if (sum) sum[K[i]]++; } } const s = 1 - d / R; if (s > 0) D[i * 2 + 1] = Math.min(255, D[i * 2 + 1] + 330 * s * Math.min(1, power + 0.25));
    }
  }
  /** A path through the body. o: start and d: direction on the resting body. */
  path(o, d, cal, scale = 1, show = true) {
    const [hole, cav, deep, reach] = CALIBRE[cal] || CALIBRE['9 mm'], sum = [0, 0, 0, 0, 0, 0, 0, 0, 0], K = this.kind; let e = reach, inside = 0, out = 0, exit = null, entry = null; _p.copy(o).addScaledVector(d, -0.05);
    for (let s = 0; s < 90 && e > 0; s++) {
      _p.addScaledVector(d, 0.01); const i = cell(_p), t = i < 0 ? 0 : K[i]; if (!t) { if (inside) { if (++out > 4) break; } else if (s > 16) break; continue; }
      if (!entry) { entry = _p.clone(); if (show) this.ball(_a.copy(entry).addScaledVector(d, -0.016).clone(), (hole + cav * 0.3) * 0.01 * scale + 0.016, clamp(0.7 + cav * 0.08, 0, 1), sum); } inside += 1 + out; out = 0; const f = e / reach, bump = cav * Math.exp(-(((inside - deep) / (deep * 0.75)) ** 2)) * f; e -= TOUGH[t]; if (t === T.bone) _d.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(0.05 * (1 - f)), d.add(_d).normalize();
      if (show && s % 2 === 0) this.ball(_p, (hole + bump) * 0.01 * scale + 0.009, clamp(0.42 + (hole + bump) * 0.14, 0, 1), sum); else if (!show) sum[t] += (hole + bump) * 0.6; if (t) exit = _p.clone();
    }
    const through = e > 1 && inside > 3; if (through && show && exit) for (const f of [0, 0.018]) this.ball(_a.copy(exit).addScaledVector(d, f).clone(), (hole * 1.4 + cav * 0.7 * clamp(e / reach + 0.25, 0, 1)) * 0.01 * scale + 0.014, clamp(0.75 + cav * 0.1, 0, 1), sum);
    if (show) { this.tex.needsUpdate = true; if (entry) this.run(entry, 2 + cav); if (through) this.run(exit, 3 + cav * 1.6); } return { sum, entry, exit: through ? exit : null, inside, left: Math.max(0, e / reach), dir: d.clone() };
  }
  /** Blood starts running from here over the skin. */
  run(p, n) { for (let i = 0; i < n && this.runs.length < 44; i++) this.runs.push({ x: p.x + rand(-0.025, 0.025), y: p.y + rand(-0.02, 0.02), z: p.z + rand(-0.025, 0.025), n: rand(14, 46) | 0, w: rand(0.5, 1) }); }
  /** Let it run downhill. down: which way is down, on the resting body. */
  flow(dt, down) {
    if (!this.runs.length || (this.tick -= dt) > 0) return; this.tick = 0.09; const K = this.kind, D = this.data;
    for (let i = this.runs.length - 1; i >= 0; i--) {
      const r = this.runs[i]; let bi = -1, bs = -9; for (let k = 0; k < 7; k++) { _a.set(down.x * 0.7 + rand(-0.8, 0.8), down.y * 0.7 + rand(-0.8, 0.8), down.z * 0.7 + rand(-0.8, 0.8)).normalize().multiplyScalar(C); _b.set(r.x + _a.x, r.y + _a.y, r.z + _a.z); const c = cell(_b); if (c < 0 || !K[c]) continue; const s = _a.dot(down) / C + (K[c] === T.skin ? 0.7 : 0) - D[c * 2 + 1] / 900; if (s > bs) { bs = s; bi = c; _d.copy(_b); } }
      if (bi < 0 || --r.n <= 0) { this.runs.splice(i, 1); continue; } r.x = _d.x; r.y = _d.y; r.z = _d.z; D[bi * 2 + 1] = Math.min(255, D[bi * 2 + 1] + 175 * r.w);
    } this.tex.needsUpdate = true;
  }
}
/** World point or direction -> the resting body, by the bone it belongs to; and back. */
export const toRest = (n, p, bone) => { const R = n.rig; return v3().copy(p).sub(R.root.position).applyQuaternion(_q.copy(R.root.quaternion).invert()).sub(R.P[bone]).applyQuaternion(_q.copy(R.R[bone]).invert()).add(R.M.rest[bone].p); };
export const dirToRest = (n, d, bone) => v3().copy(d).applyQuaternion(_q.copy(n.rig.root.quaternion).invert()).applyQuaternion(_q.copy(n.rig.R[bone]).invert()).normalize();
export const toWorld = (n, p, bone) => { const R = n.rig; return v3().copy(p).sub(R.M.rest[bone].p).applyQuaternion(R.R[bone]).add(R.P[bone]).applyQuaternion(R.root.quaternion).add(R.root.position); };
export const TEAR = cal => (CALIBRE[cal] || CALIBRE['9 mm'])[4];
