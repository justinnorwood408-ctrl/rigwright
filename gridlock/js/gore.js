// Blood and gore: soaked clothes, wounds, severed limbs, burst heads, spilled guts, flying chunks, splatter and pools.
import { THREE, game, settings, rand, pick, clamp, v3, UP } from './core.js';
import { GROUP } from './physics.js';
import { Flesh, fleshUniforms, FLESH_BOX, T, TEAR, toRest, dirToRest, toWorld } from './flesh.js';
/** How much gore: the slider's 0 to 2 turned into a multiplier. 1 is normal, 2 is real life. */
export const heavy = () => { const g = settings.gory; return g <= 1 ? 0.2 + 0.8 * g : 1 + (g - 1) * 1.9; };
const BEAT = t => { const f = t % 1; return f < 0.16 ? f / 0.16 : Math.exp(-(f - 0.16) * 4.2); };                    // pressure through one heartbeat

const Q = () => new THREE.Quaternion(), _a = v3(), _b = v3(), _c = v3(), _s = v3(), _q = Q(), _m = new THREE.Matrix4(), DOWN = v3(0, -1, 0), Y = v3(0, 1, 0), SOLID = GROUP.staticOnly | 2;
export const RED = [[0.42, 0.012, 0.012], [0.3, 0.006, 0.008], [0.52, 0.02, 0.018]];
/** Where a body can come apart: 0 torso, 1 head, 2/3 left upper arm and forearm, 4/5 right, 6/7 left thigh and shin, 8/9 right. */
export const CUTS = [null, { bone: 'head', on: 'chest', r: 0.064, kids: [] }, ...['L', 'R'].map(s => [{ bone: 'shoulder' + s, on: 'chest', r: 0.062, kids: [s === 'L' ? 3 : 5], to: 'elbow' + s }, { bone: 'elbow' + s, on: 'shoulder' + s, r: 0.045, kids: [], to: 'wrist' + s }]).flat(), ...['L', 'R'].map(s => [{ bone: 'hip' + s, on: 'root', r: 0.092, kids: [s === 'L' ? 7 : 9], to: 'knee' + s }, { bone: 'knee' + s, on: 'hip' + s, r: 0.06, kids: [], to: 'ankle' + s }]).flat()];
const REGION = { head: 1, wristL: 3, wristR: 5, ankleL: 7, ankleR: 9 }; CUTS.forEach((c, i) => { if (c) REGION[c.bone] = i; });
export const regionOf = bone => REGION[bone] || 0;
const boneRegion = n => { if (/^(head|jaw|eye)/.test(n)) return 1; const s = n.endsWith('R'); if (/^(shoulder|upTwist)/.test(n)) return s ? 4 : 2; if (/^(elbow|foreTwist|wrist|hand|f\d|t\d)/.test(n)) return s ? 5 : 3; if (/^hip/.test(n)) return s ? 8 : 6; if (/^(knee|ankle|ball|toe)/.test(n)) return s ? 9 : 7; return 0; };

/** Every vertex learns where it sits on the resting body and which part it belongs to. */
export function prepareBody(scene) {
  const v = v3(); scene.traverse(o => {
    if (!o.isSkinnedMesh) return; const g = o.geometry, P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight, n = P.count, rest = new Float32Array(n * 4), reg = new Uint8Array(n * 4), B = o.skeleton.bones.map(b => boneRegion(b.name)); const real = o.skeleton.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, o.skeleton.boneInverses[i]).multiply(o.bindMatrix));   // packed positions -> metres, through the skeleton at rest
    for (let i = 0; i < n; i++) { let tb = 0; for (let k = 1; k < 4; k++) if (W.getComponent(i, k) > W.getComponent(i, tb)) tb = k; v.fromBufferAttribute(P, i).applyMatrix4(real[I.getComponent(i, tb)]); const sum = {}; let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const r = reg[i * 4 + k] = B[I.getComponent(i, k)] || 0, w = sum[r] = (sum[r] || 0) + W.getComponent(i, k); if (w > bw) { bw = w; best = r; } } rest.set([v.x, v.y, v.z, best], i * 4); }
    g.setAttribute('aRest', new THREE.BufferAttribute(rest, 4)); g.setAttribute('aReg', new THREE.BufferAttribute(reg, 4));
  });
}
export const WOUNDS = 12;
export const goreUniforms = () => ({ uCut: { value: new Float32Array(10) }, uW: { value: Array.from({ length: WOUNDS }, () => new THREE.Vector4()) }, uGore: { value: 0 }, ...fleshUniforms() });
/** Shader: cut parts let go of the rest of the body, and triangles across a cut disappear. */
export function patchCuts(s) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRest, aReg; uniform float uCut[10]; uniform mediump sampler3D uPts; uniform float uTorn;\n' + FLESH_BOX + '\n varying vec3 vRest; varying float vPart; flat varying float vMine;')
    .replace('void main() {', `void main() {
      float cV = uCut[int(aRest.w + 0.5)]; vec4 cI = vec4(uCut[int(aReg.x + 0.5)], uCut[int(aReg.y + 0.5)], uCut[int(aReg.z + 0.5)], uCut[int(aReg.w + 0.5)]);
      vec4 wK = skinWeight * vec4(equal(cI, vec4(cV))); float wS = dot(wK, vec4(1.0)); wK = wS > 0.001 ? wK / wS : skinWeight; vRest = aRest.xyz; vPart = vMine = cV;
      #define skinWeight wK
`).replace('#include <begin_vertex>', '#include <begin_vertex>\nif (uTorn > 0.5) { float tn = textureLod(uPts, (aRest.xyz - pLo) / pSz, 0.0).r; transformed -= normal * 0.017 * smoothstep(0.45, 0.95, tn); }');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; varying float vPart; flat varying float vMine;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vMine < -0.5 || abs(vPart - vMine) > 0.0005) discard;');
}
/** Shader: blood soaks outward from each wound and runs down. Needs h3() from the caller. */
export function patchBlood(s, inside) {
  s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec4 uW[${WOUNDS}]; uniform float uGore; uniform mediump sampler3D uPts; uniform float uTorn; ${FLESH_BOX}
    float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
    void main() { float gB = 0.0, gH = 0.0;`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      if (uGore > 0.5) { float m = 9.0, c = 9.0; for (int i = 0; i < ${WOUNDS}; i++) { vec4 w = uW[i]; if (w.w <= 0.0) continue; vec3 q = vRest - w.xyz; c = min(c, length(q)); if (q.y < 0.0) q.y *= 0.5; m = min(m, length(q) / w.w); }
        if (m < 1.6) { float n = vn(vRest * vec3(48.0, 26.0, 48.0)) * 0.7 + vn(vRest * 130.0) * 0.3; gB = 1.0 - smoothstep(0.72, 0.9, m + (n - 0.5) * 0.95); gH = 1.0 - smoothstep(0.009, 0.015, c + (n - 0.5) * 0.008); }
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.17, 0.004, 0.004), vec3(0.075, 0.001, 0.002), 1.0 - clamp(m, 0.0, 1.0)), gB * 0.95); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018, 0.0, 0.0), gH);
        if (uTorn > 0.5) { vec2 pt = texture(uPts, (vRest - pLo) / pSz).rg; if (pt.x + pt.y > 0.01) {
          float na = vn(vRest * 75.0), nb = vn(vRest * 210.0), nn = na * 0.6 + nb * 0.4 - 0.5, tn = pt.x + nn * 0.55 * smoothstep(0.02, 0.2, pt.x), bl = pt.y + nn * 0.8;
          float so = smoothstep(0.34, 0.62, bl) * 0.93; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.2, 0.004, 0.004), vec3(0.085, 0.001, 0.002), smoothstep(0.5, 1.0, bl)), so); gB = max(gB, so);
          float fl = smoothstep(0.40, 0.47, tn), st = vn(vRest * vec3(260.0, 34.0, 260.0)); vec3 raw = mix(vec3(0.24, 0.012, 0.012), vec3(0.42, 0.05, 0.035), smoothstep(0.35, 0.7, st)); raw = mix(vec3(0.3, 0.13, 0.05) * (0.55 + nb * 0.5), raw, smoothstep(0.47, 0.56, tn)); raw = mix(raw, vec3(0.03, 0.0, 0.001), smoothstep(0.74, 0.98, tn + (st - 0.5) * 0.2));
          raw = mix(raw, vec3(0.42, 0.34, 0.25), smoothstep(0.76, 0.84, nb) * smoothstep(0.66, 0.8, tn) * 0.8); diffuseColor.rgb = mix(diffuseColor.rgb, raw, fl); gB = max(gB, fl); } }
        ${inside ? 'if (!gl_FrontFacing) { diffuseColor.rgb = vec3(0.15, 0.008, 0.008); gB = 1.0; }' : ''} }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.24, gB);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - gB;');
}

// ---------------------------------------------------------------- pictures and shapes
function bloodTexture() {
  const N = 1024, h = N / 2, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); let seed = 23; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const blob = (px, py, r, rough = 0.25) => { const n = 22, p = Array.from({ length: n }, (_, i) => { const a = i / n * 6.283, k = r * (1 - rough + rnd() * rough * 2); return [px + Math.cos(a) * k, py + Math.sin(a) * k]; }); x.beginPath(); p.forEach((q, i) => { const e = p[(i + 1) % n], mx = (q[0] + e[0]) / 2, my = (q[1] + e[1]) / 2; i ? x.quadraticCurveTo(q[0], q[1], mx, my) : x.moveTo(mx, my); }); const q = p[0], e = p[1]; x.quadraticCurveTo(q[0], q[1], (q[0] + e[0]) / 2, (q[1] + e[1]) / 2); x.fill(); };
  const paint = f => { x.fillStyle = '#5a0406'; f(); };
  for (const [ox, oy] of [[h / 2, h / 2], [h * 1.5, h / 2]]) paint(() => {          // splats with rays and droplets
    blob(ox, oy, 74, 0.3); for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, l = 70 + rnd() * 100, w = 3 + rnd() * 11; x.beginPath(); x.moveTo(ox + Math.cos(a + 0.12) * 52, oy + Math.sin(a + 0.12) * 52); x.quadraticCurveTo(ox + Math.cos(a) * l * 0.7, oy + Math.sin(a) * l * 0.7, ox + Math.cos(a) * l, oy + Math.sin(a) * l); x.lineTo(ox + Math.cos(a - 0.12) * 52, oy + Math.sin(a - 0.12) * 52); x.fill(); blob(ox + Math.cos(a) * l, oy + Math.sin(a) * l, w); }
    for (let i = 0; i < 60; i++) { const a = rnd() * 6.283, l = 90 + rnd() * 145; blob(ox + Math.cos(a) * l, oy + Math.sin(a) * l, 1.5 + rnd() * rnd() * 11); }
  });
  paint(() => { for (let i = 0; i < 95; i++) { const a = rnd() * 6.283, l = Math.sqrt(rnd()) * 225; blob(h / 2 + Math.cos(a) * l, h * 1.5 + Math.sin(a) * l, 2 + rnd() * rnd() * 22); } });       // spray
  paint(() => { blob(h * 1.5, h * 1.5, 185, 0.1); for (let i = 0; i < 9; i++) { const a = rnd() * 6.283; blob(h * 1.5 + Math.cos(a) * 140, h * 1.5 + Math.sin(a) * 140, 60 + rnd() * 25, 0.12); } });     // pool
  x.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 500; i++) { const px = rnd() * N, py = rnd() * N, r = 10 + rnd() * 40, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, rnd() < 0.5 ? 'rgba(28,0,2,.35)' : 'rgba(125,8,10,.22)'); g.addColorStop(1, 'rgba(60,0,0,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const lump = (p, k = 9) => Math.sin(p.x * k + 1.3) * Math.sin(p.y * k * 1.2 + 0.4) * Math.sin(p.z * k * 0.9 + 2.1);
function chunkGeometry() { const g = new THREE.IcosahedronGeometry(1, 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { _a.fromBufferAttribute(P, i); const k = 0.8 + lump(_a, 3.1) * 0.42 + lump(_a, 7) * 0.16; P.setXYZ(i, _a.x * k, _a.y * k * 0.78, _a.z * k); } g.computeVertexNormals(); return g; }
/** The raw end of a limb: skin edge, fat, muscle, and bone in the middle. */
function stumpGeometry() {
  const g = new THREE.SphereGeometry(1, 26, 14, 0, 6.2832, 0, Math.PI / 2), P = g.attributes.position, C = new Float32Array(P.count * 3), col = new THREE.Color();
  for (let i = 0; i < P.count; i++) { _a.fromBufferAttribute(P, i); const r = Math.hypot(_a.x, _a.z), n = lump(_a, 8) + lump(_a, 17) * 0.6; let y = _a.y * 0.34 + n * 0.12; if (r < 0.27) { y = 0.62 + n * 0.12; col.set(n > 0.12 ? '#8a3a2c' : '#d9c39c'); } else if (r < 0.36) col.set('#5e0a0a'); else if (r > 0.9) col.set('#a8573c'); else col.set(n > 0.1 ? '#a01418' : '#6a080b'); P.setY(i, y); col.toArray(C, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}

export class Gore {
  constructor(scene, phys, Marks) {
    this.scene = scene; this.phys = phys; this.stains = new Marks(scene, 900, new THREE.MeshStandardMaterial({ map: bloodTexture(), roughness: 0.2, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.pools = []; this.drops = []; this.later = [];
    const wet = o => new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0, ...o }), inst = (g, n) => { const m = new THREE.InstancedMesh(g, wet({ color: '#fff' }), n); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.count = 0; m.setColorAt(0, new THREE.Color('#fff')); scene.add(m); return m; };
    this.maxBits = 340; this.bits = Array.from({ length: this.maxBits }, () => ({ p: v3(), v: v3(), q: Q(), ax: v3(1, 0, 0), s: v3(1, 1, 1), w: 0, life: 0, rest: true, n: 0 })); this.bi = 0; this.bitMesh = inst(chunkGeometry(), this.maxBits);
    this.ropes = []; this.ropeMesh = inst(new THREE.SphereGeometry(1, 12, 9), 6 * 38); this.capG = stumpGeometry(); this.capM = wet({ vertexColors: true, side: THREE.DoubleSide });
  }
  get on() { return settings.gore !== false && settings.gory > 0; }
  stain(p, n, size, kind, owner) { return this.stains.add(p, n, size, kind, owner); }
  ground(p, h = 3) { return this.phys.ray(_a.copy(p).setY(p.y + 0.25), DOWN, h, SOLID); }
  /** Blood on the ground under a point. */
  drip(p, size, kind = 2) { const h = this.ground(p); if (h && !h.owner?.npc) this.stain(h.point, h.normal, size, kind, h.owner); }
  /** Unseen drops that fly, land and leave a mark. The visible ones are particles thrown the same way. */
  throwDrops(p, dir, n, v0, v1, spread, size = 0.2) { const m = heavy(); n = Math.max(1, Math.round(n * m)); if (m > 1) { v1 *= 1 + (m - 1) * 0.12; size *= 1 + (m - 1) * 0.12; } for (let i = 0; i < n && this.drops.length < 90 * Math.max(1, m); i++) this.drops.push({ p: p.clone(), v: v3(dir.x + rand(-spread, spread), dir.y + rand(-spread, spread), dir.z + rand(-spread, spread)).normalize().multiplyScalar(rand(v0, v1)), t: 2.5, size: size * rand(0.5, 1.5) }); }
  spray(p, d, power = 1) {
    power *= heavy();
    const F = game.fx; F.burst(p, d, Math.round(20 * power), RED, { life: 0.75, size: 0.034, size1: 0.018, v0: 1.5, v1: 7.5, grav: 12, drag: 0.7, stretch: 0.022, spread: 0.42 });
    F.burst(p, d, Math.round(5 * power), RED, { life: 0.5, size: 0.14, size1: 0.5, v0: 0.5, v1: 3, drag: 4, shape: 1, alpha: 0.62, spin: 1, spread: 0.35 });
  }
  /** A bullet goes in, and most of the blood comes out of the back and onto whatever is behind. */
  bullet(p, d, crit) {
    const S = this.shot && this.shot.p.distanceTo(p) < 0.3 ? this.shot : null, k = S ? clamp(0.35 + S.tear * 0.55, 0.5, 2.6) : crit ? 2 : 1, m = heavy(), out = S ? S.exit : _c.copy(p).addScaledVector(d, 0.12).clone(); this.shot = null;
    _b.copy(d).negate(); game.fx.burst(p, _b, Math.round(8 * m * Math.sqrt(k)), RED, { life: 0.45, size: 0.022, v0: 0.8, v1: 3.5, grav: 12, stretch: 0.02, spread: 0.7 }); if (out) this.spray(out, S ? S.dir : d, k); else this.spray(p, _b, 0.3 * k);
    const n = out ? Math.round((crit ? 5 : 3) * Math.sqrt(m * k)) : 0; for (let i = 0; i < n; i++) { const w = i ? 0.24 : 0.04; _b.set(d.x + rand(-w, w), d.y + rand(-w, w), d.z + rand(-w, w)).normalize(); const h = this.phys.ray(p, _b, 5.5, SOLID); if (h) this.stain(h.point, h.normal, rand(0.35, 0.8) * (1.2 - h.t * 0.12) * (0.75 + k * 0.3), i ? pick([0, 1, 2]) : pick([0, 1]), h.owner); }
    this.throwDrops(out || p, out ? d : _b, (out ? 4 : 2) * k, 1.5, 4.5 + k, 0.5); game.audio?.play('splat', { gain: clamp(0.35 + k * 0.2, 0, 0.9), pos: p, ref: 5, gap: 0.03 });
  }
  /** Follow a bullet through the ten thousand points of a body. Returns how much worse than a plain flesh wound it was. */
  through(n, o) {
    const bone = n.rig.M.rest[o.bone] ? o.bone : 'chest', cal = o.cal || '9 mm'; if (this.on) n.bloody(); const show = this.on && !!n.set, F = this.flesh(n, show), at = toRest(n, o.point, bone), d = dirToRest(n, o.dir, bone), m = heavy(), R = F.path(at, d, cal, show ? 0.72 + 0.28 * Math.min(m, 2.6) : 1, show), s = R.sum, tear = TEAR(cal);
    this.shot = { p: o.point.clone(), tear, exit: R.exit && toWorld(n, R.exit, bone), dir: v3().copy(o.dir), sum: s }; n.lastPath = { cal, sum: s, through: !!R.exit, inside: R.inside };
    if (show) { const q = this.shot.exit || o.point, big = clamp(m - 0.6, 0, 2); if (s[T.bone] > 1 && big) this.chunks(q, o.dir, Math.min(5, s[T.bone] * 0.1 * tear), 3.4, 'bone'); if (s[T.brain] > 3) this.chunks(q, o.dir, Math.min(6, 1 + s[T.brain] * 0.05), 3, 'brain'); else if (big && s[T.muscle] + s[T.organ] + s[T.gut] > 14) this.chunks(q, o.dir, Math.min(7, tear * 1.3), 2.8); if (s[T.vessel] && !o.vital && big > 0.3) this.squirt(n, bone, { ...o, vital: { squirt: 0.55 + 0.1 * tear, vessel: 'small' } }); }
    const all = s.reduce((a, b) => a + b, 0) || 1; return clamp(0.94 + (s[T.bone] * 0.5 + s[T.organ] * 0.8 + s[T.brain] + s[T.vessel] * 0.9 + s[T.gut] * 0.25) / all * 0.5, 0.94, 1.35);
  }
  flesh(n, show) { if (n.flesh) return n.flesh; const M = n.rig.M; if (!show) return M.fleshless ||= new Flesh(M, { g: fleshUniforms() }); return (n.flesh = new Flesh(M, n.set)); }
  /** Splinters from a bang go in on the side that faced it. */
  shred(n, from, k) { if (!this.on || !n.rag || n.pieces && k < 0.2) return; n.bloody(); const F = this.flesh(n, true), m = heavy(), c = Math.round(26 * k * m + 4), B = ['chest', 'chest', 'spine2', 'root', 'hipL', 'hipR', 'kneeL', 'kneeR', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'head']; for (let i = 0; i < c; i++) { const b = pick(B), p = n.rig.M.rest[b].p.clone().add(_a.set(rand(-0.09, 0.09), rand(-0.2, 0.12), rand(-0.05, 0.05))), d = dirToRest(n, _b.copy(n.rag.bodies[b]?.p1 || n.rag.center).sub(from), b); F.path(p.addScaledVector(d, -0.16), d, 'splinter', 0.8 + 0.25 * m * k); } }
  bit(p, v, size, color, long = 1) { const b = this.bits[this.bi]; this.bi = (this.bi + 1) % this.maxBits; this.bitMesh.count = Math.max(this.bitMesh.count, this.bi || this.maxBits); b.p.copy(p); b.v.copy(v); b.q.set(rand(-1, 1), rand(-1, 1), rand(-1, 1), 1).normalize(); b.ax.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(); b.w = rand(5, 22); b.s.set(size, size, size * long); b.life = rand(22, 30); b.rest = false; b.n = 0; b.h = size * 0.5; const i = this.bits.indexOf(b); this.bitMesh.setColorAt(i, _col.set(color)); this.bitMesh.instanceColor.needsUpdate = true; }
  chunks(p, dir, n, v, what = 'meat') { n = Math.round(n * (heavy() + 0.1)); const C = { meat: ['#7d0c10', '#5c070a', '#9a2320', '#8c4a34'], brain: ['#b56a62', '#a3504c', '#7d0c10'], bone: ['#d8c6a2', '#c9b08a'] }[what]; for (let i = 0; i < n; i++) this.bit(_c.copy(p).add(_b.set(rand(-0.08, 0.08), rand(-0.08, 0.08), rand(-0.08, 0.08))), _s.set(dir.x * v + rand(-v, v) * 0.6, dir.y * v + rand(0, v) * 0.8, dir.z * v + rand(-v, v) * 0.6), what === 'bone' ? rand(0.009, 0.018) : rand(0.018, 0.05), pick(C), what === 'bone' ? rand(2, 4) : rand(1, 1.7)); }

  // ---- what happens to one Ford
  /** A point in the world -> the same spot on the resting body. */
  toRest(n, p, bone) { const R = n.rig, r = R.M.rest[bone]; return v3().copy(p).sub(R.root.position).applyQuaternion(_q.copy(R.root.quaternion).invert()).sub(R.P[bone]).applyQuaternion(_q.copy(R.R[bone]).invert()).add(r.p); }
  wound(n, p, bone, size, fast) {
    n.bloody(); const at = this.toRest(n, p, bone); let w = n.wounds.find(w => Math.hypot(w.u.x - at.x, w.u.y - at.y, w.u.z - at.z) < 0.04); if (w) { w.to = Math.min(0.3, w.to + size * 0.4); return; }
    const u = n.set.g.uW.value[n.wi = ((n.wi ?? -1) + 1) % WOUNDS]; n.wounds = n.wounds.filter(o => o.u !== u); u.set(at.x, at.y, at.z, fast ? size * 0.7 : 0.02); n.wounds.push({ u, to: size });
  }
  /** Called for every hit. */
  hit(n, dmg, o) {
    if (!this.on || !o.point || !o.dir) return; const bone = n.rig.M.rest[o.bone] && o.bone || 'chest', reg = regionOf(bone); this.wound(n, o.point, bone, reg === 1 ? 0.09 : reg ? 0.08 : rand(0.1, 0.17)); if (dmg > 40 || o.kind === 'melee') this.spray(o.point, o.dir, 0.8);
    if (o.kind === 'bullet') this.squirt(n, bone, o); else if (o.kind === 'melee') { const F = this.flesh(n, true); F.ball(this.toRest(n, o.point, bone), 0.03, 0.62, null, 2.4); F.run(this.toRest(n, o.point, bone), 5 * heavy()); F.tex.needsUpdate = true; }
    n.torn[reg] = (n.torn[reg] || 0) + Math.max(dmg, 8) * (o.cal ? clamp(0.45 + TEAR(o.cal) * 0.45, 0.6, 2.2) : 1) * (0.7 + 0.3 * heavy()); if (!n.dead || !n.rag) return; const T = n.torn[reg];
    if (reg === 1) { if (T > 105) this.burstHead(n, o.dir); } else if (reg) { if (T > 62) this.sever(n, reg, o.dir); } else if (T > 120 && !n.gutted) this.spill(n, o.dir);
  }
  /** Called once, when he dies. */
  death(n, o) {
    if (!this.on || !n.rag) return; const reg = regionOf(o.bone), dir = o.dir || UP, w = (o.cal ? TEAR(o.cal) : 1.3) * (0.75 + 0.25 * heavy()); n.bloody();
    if (o.kind === 'blast') return;                       // blast() below decides
    if (o.part === 'head' && o.kind !== 'melee' && o.vital?.vessel !== 'neck' && o.kind !== 'bleed') { if (Math.random() < clamp(w * 0.42 - 0.12, 0.08, 1)) this.burstHead(n, dir); } else if (o.kind === 'melee' && o.part === 'head' && Math.random() < 0.35) this.sever(n, 1, dir); else if (o.kind !== 'bleed' && reg > 1 && !o.vital && Math.random() < clamp(w * 0.4 - 0.12, 0.05, 1)) this.sever(n, reg, dir); else if (o.point && o.kind !== 'knife' && o.part !== 'head' && (o.vital ? /stomach|liver|kidney/.test(o.vital.organ) && Math.random() < w * 0.3 : Math.random() < w * 0.26)) this.spill(n, dir);
    if (o.kind === 'fall' || o.kind === 'crush') { this.spray(n.rag.center, UP, 2); this.throwDrops(n.rag.center, UP, 8, 1, 4, 1); }
  }
  /** k: 1 right at the explosion, 0 at its edge. */
  blast(n, k, from) {
    if (!this.on || !n.rag || n.pieces) return; this.shred(n, from, k); const d = v3().copy(n.rag.center).sub(from).normalize(); d.y += 0.4; if (k > 0.5) { this.gib(n, d); return; }
    for (const r of [2, 3, 4, 5, 6, 7, 8, 9]) if (Math.random() < k * 0.75) this.sever(n, r, d); if (Math.random() < k) this.sever(n, 1, d); if (Math.random() < 0.4 + k) this.spill(n, d); this.spray(n.rag.center, d, 2.5); this.throwDrops(n.rag.center, d, 10, 2, 8, 0.8, 0.3); for (let i = 0; i < 4; i++) { const b = pick(['chest', 'spine2', 'root', 'hipL', 'hipR']); this.wound(n, n.rag.bodies[b].p1.clone().add(_a.set(rand(-0.1, 0.1), rand(-0.1, 0.1), rand(-0.1, 0.1))), b, 0.22, true); }
  }
  /** A hole that squirts: a weak dribble from flesh, a pumping jet from an artery. It follows the body and beats with the heart. */
  squirt(n, bone, o) {
    const V = o.vital, R = n.rig, at = this.toRest(n, o.point, bone), k = V ? V.squirt || (V.organ === 'heart' ? 1.15 : V.organ === 'brain' ? 0.7 : 0.7) : 0.32, d = v3().copy(o.dir).negate().applyQuaternion(_q.copy(R.root.quaternion).invert()).applyQuaternion(_q.copy(R.R[bone]).invert()), J = n.jets ||= []; if (V?.vessel === 'neck') d.y += 0.35; d.normalize();
    const hv = heavy(); J.push({ bone, at, d, k: k * (0.8 + 0.2 * hv), t: 0, len: (0.7 + 0.3 * hv) * V ? (V.vessel ? rand(5.5, 8) : rand(3, 4.5)) : rand(1.2, 2.2), beat: rand(0, 1), w: rand(0, 6), big: k > 0.6 }); if (k > 0.6) { J.push({ bone, at: at.clone().addScaledVector(d, -0.17), d: d.clone().negate(), k: k * 0.7, t: 0, len: rand(3, 5), beat: J[J.length - 1].beat, w: rand(0, 6), big: true }); this.wound(n, o.point, bone, 0.26, true); game.audio?.play('squelch', { gain: 0.6, pos: o.point, ref: 5, gap: 0.05 }); if (V.vessel === 'neck' || V.organ === 'heart') this.screen(o.point); } while (J.length > 8 + (hv > 1 ? 6 : 0)) J.shift();
  }
  _jets(n, dt) {
    const R = n.rig, rq = R.root.quaternion; for (let i = n.jets.length - 1; i >= 0; i--) {
      const j = n.jets[i]; j.t += dt; const left = 1 - j.t / j.len; if (left <= 0 || (j.bone === 'head' && n.cut.has('burst')) || n.pieces) { n.jets.splice(i, 1); continue; } j.beat += dt * (n.dead ? 1.1 + left : 2.3); const pr = j.k * Math.sqrt(left) * (j.big ? 0.18 + 0.82 * BEAT(j.beat) : 0.6 + 0.4 * BEAT(j.beat)) * (n.dead ? 0.45 + 0.55 * left : 1);
      _jp.copy(j.at).sub(R.M.rest[j.bone].p).applyQuaternion(R.R[j.bone]).add(R.P[j.bone]).applyQuaternion(rq).add(R.root.position); _jd.copy(j.d); _jd.x += Math.sin(j.t * 5.3 + j.w) * 0.22; _jd.y += Math.sin(j.t * 3.7 + j.w * 2) * 0.16; _jd.applyQuaternion(R.R[j.bone]).applyQuaternion(rq).normalize();
      j.acc = (j.acc || 0) + dt * (j.big ? 300 : 80) * pr * (0.6 + 0.4 * heavy()); const c = Math.floor(j.acc); j.acc -= c; if (c) game.fx.burst(_jp, _jd, c, RED, { life: 0.95, size: j.big ? 0.05 : 0.03, size1: 0.02, v0: 5.6 * pr + 0.3, v1: 6.6 * pr + 0.6, grav: 12, drag: 0.25, stretch: 0.03, spread: j.big ? 0.05 : 0.12 });
      j.drop = (j.drop || 0) + dt * (j.big ? 16 : 4) * pr * heavy(); if (j.drop > 1) { j.drop -= 1; this.throwDrops(_jp, _jd, 1, 5.4 * pr + 0.3, 6.4 * pr + 0.5, 0.07, j.big ? 0.27 : 0.14); }
    }
  }
  _part(n, reg, id) { const u = n.set.g.uCut.value, old = u[reg], go = r => { if (u[r] !== old) return; u[r] = id; CUTS[r]?.kids.forEach(go); }; go(reg); }
  _cap(n, bone, at, dir, r) { const m = new THREE.Mesh(this.capG, this.capM); m.castShadow = true; m.scale.setScalar(r); n.rig.root.add(m); const c = { m, bone, at: at.clone(), q: Q().setFromUnitVectors(Y, dir), dir: dir.clone(), r, spurt: rand(3, 5.5), t: 0 }; n.caps.push(c); return c; }
  /** Take a part off. It stays a real piece of the ragdoll, just no longer attached. */
  sever(n, reg, dir = UP) {
    if (n.cut.has(reg) || !n.rag || n.held) return false; n.bloody(); n.cut.add(reg); const C = CUTS[reg], M = n.rig.M.rest, at = M[C.bone].p.clone(), ax = C.to ? v3().subVectors(M[C.to].p, at).normalize() : v3(0, 1, 0); if (reg !== 1) at.addScaledVector(ax, C.kids.length ? 0.015 : 0);
    this._part(n, reg, reg + 0.25); n.rag.sever(C.bone); const on = n.rag.bodies[C.on] ? C.on : 'chest';
    this._cap(n, on, at, ax, C.r); this._cap(n, C.bone, at, ax.clone().negate(), C.r).spurt *= 0.4; for (const s of [-1, 1]) { const u = n.set.g.uW.value[n.wi = ((n.wi ?? -1) + 1) % WOUNDS]; u.set(at.x + ax.x * s * 0.03, at.y + ax.y * s * 0.03, at.z + ax.z * s * 0.03, C.r * 2); n.wounds = n.wounds.filter(o => o.u !== u); }
    const p = n.rag.bodies[C.bone].p1.clone(); n.rag.impulse(C.bone, { x: dir.x * 9 + rand(-3, 3), y: dir.y * 6 + rand(4, 9), z: dir.z * 9 + rand(-3, 3) }); this.spray(p, dir, 2); this.chunks(p, dir, 5, 2.6); this.chunks(p, dir, 2, 3, 'bone'); this.throwDrops(p, dir, 6, 1.5, 6, 0.8, 0.28); game.audio?.play('squelch', { gain: 0.8, pos: p, ref: 6, gap: 0.05 }); return true;
  }
  burstHead(n, dir) {
    if (n.cut.has('burst') || !n.rag || n.held) return; const had = n.cut.has(1), p = n.rag.bodies.head.p1.clone(); if (!had && !this.sever(n, 1, dir)) return; n.cut.add('burst'); this._part(n, 1, -1); n.caps.filter(c => c.bone === 'head').forEach(c => { c.m.removeFromParent(); }); n.caps = n.caps.filter(c => c.bone !== 'head'); n.rag.vanish('head');
    this.chunks(p, dir, 13, 4.2, 'brain'); this.chunks(p, dir, 9, 4.5, 'bone'); this.chunks(p, dir, 6, 3.5); this.spray(p, dir, 3.5); this.spray(p, UP, 2); this.throwDrops(p, dir, 14, 2, 8, 0.9, 0.3); game.audio?.play('gib', { gain: 0.9, pos: p, ref: 7 }); this.screen(p);
    for (let i = 0; i < 4; i++) { _b.set(dir.x + rand(-0.4, 0.4), dir.y + rand(-0.3, 0.5), dir.z + rand(-0.4, 0.4)).normalize(); const h = this.phys.ray(p, _b, 5, SOLID); if (h) this.stain(h.point, h.normal, rand(0.8, 1.5), pick([0, 1]), h.owner); }
  }
  /** Nothing much left of the middle; arms, legs and head fly off. */
  gib(n, d) {
    if (n.pieces || n.held) return; n.pieces = true; const p = n.rag.center.clone(); for (const r of [1, 2, 4, 6, 8]) this.sever(n, r, _c.copy(d).multiplyScalar(1.6).add(_b.set(rand(-1, 1), rand(0.2, 1), rand(-1, 1))).clone()); for (const r of [3, 5, 7, 9]) if (Math.random() < 0.6) this.sever(n, r, d);
    this._part(n, 0, -1); n.caps = n.caps.filter(c => { if (!/^(chest|root|spine2)$/.test(c.bone)) return true; c.m.removeFromParent(); return false; }); n.gutted = true;
    this.chunks(p, d, 34, 5.5); this.chunks(p, d, 12, 6, 'bone'); for (const c of ['#6b1a1c', '#7c2a24', '#94504a', '#8a1418']) this.bit(p, _s.set(d.x * 4 + rand(-3, 3), rand(2, 6), d.z * 4 + rand(-3, 3)), rand(0.06, 0.09), c, 1.4); for (let i = 0; i < 1 + heavy(); i++) this.rope(p, d, null, 5); n.rag.vanish('chest', 'spine2', 'root');
    this.spray(p, d, 5); this.spray(p, UP, 4); this.throwDrops(p, UP, 30, 2, 9, 1.4, 0.4); this.drip(p, 2.4, 0); this.drip(p, 1.7, 1); game.audio?.play('gib', { gain: 1, pos: p, ref: 10 }); this.screen(p);
  }
  /** Open the belly. */
  spill(n, dir) {
    if (n.gutted || !n.rag || n.pieces) return; n.gutted = true; n.bloody(); const at = v3(rand(-0.03, 0.03), 1.12, 0.105), c = this._cap(n, 'spine2', at, v3(0, 0, 1), 0.07); c.m.scale.set(0.1, 0.07, 0.062); const u = n.set.g.uW.value[n.wi = ((n.wi ?? -1) + 1) % WOUNDS]; n.wounds = n.wounds.filter(o => o.u !== u); u.set(at.x, at.y, at.z, 0.2);
    n.rag.pose(1); this.place(n); const p = c.m.position.clone(), f = v3(0, 0, 1).applyQuaternion(n.rag.bodies.spine2.q1); for (let i = 0; i < 2; i++) this.rope(p, f, { n, c }, 1.8); this.chunks(p, f, 6, 1.8); this.spray(p, f, 1.6); this.throwDrops(p, f, 6, 0.5, 3, 0.6, 0.3); game.audio?.play('squelch', { gain: 0.7, pos: p, ref: 6 });
  }
  rope(p, d, tie, v) { if (this.ropes.length >= 6) this.ropes.shift(); const N = 20, a = []; for (let i = 0; i < N; i++) { const q = v3(p.x + rand(-0.03, 0.03), p.y + rand(-0.03, 0.03), p.z + rand(-0.03, 0.03)); a.push({ p: q, o: q.clone().sub(_a.set(d.x * v + rand(-1, 1), d.y * v + rand(0, 1), d.z * v + rand(-1, 1)).multiplyScalar(i / N / 60)), y: -99 }); } this.ropes.push({ a, tie, t: 0, r: rand(0.016, 0.021), life: 26 }); }
  /** Blood on the player's own view when it happens close by. */
  screen(p) { const e = game.player?.eyePos(_a); if (e && e.distanceTo(p) < 3.2 && !game.player.dead) game.ui?.splash(); }

  // ---- moving things along
  /** Put the raw ends where the bones are now. */
  place(n) { const R = n.rig; for (const c of n.caps) { const q = R.R[c.bone]; c.m.position.copy(c.at).sub(R.M.rest[c.bone].p).applyQuaternion(q).add(R.P[c.bone]); c.m.quaternion.copy(q).multiply(c.q); if (n.gone) c.m.scale.multiplyScalar(0.9); } }
  ford(n, dt) {
    if (!n.wounds) return; for (const w of n.wounds) w.u.w += (w.to - w.u.w) * Math.min(1, dt * 0.9); if (n.gone || !this.on) return; if (n.jets?.length) this._jets(n, dt); if (n.flesh?.runs.length) n.flesh.flow(dt, n.rag ? dirToRest(n, DOWN, 'chest') : DOWN);
    const t = n.bleedT = (n.bleedT || 0) - dt; if (!n.dead) { if (t <= 0 && n.health < n.maxHealth * 0.75) { n.bleedT = rand(0.25, 0.8); this.drip(n.rag ? n.rag.center : n.pos, rand(0.1, 0.26)); } return; }
    if (!n.rag) return; const r = n.rag;
    for (const c of n.caps) if ((c.t += dt) < c.spurt && c.m.position.lengthSq() > 0) { const k = (1 - c.t / c.spurt) * (0.45 + 0.55 * Math.max(0, Math.sin(c.t * 9))); if (Math.random() < k * dt * 60) { _b.copy(c.dir).applyQuaternion(n.rig.R[c.bone]); game.fx.burst(c.m.position, _b, 3, RED, { life: 0.8, size: 0.036, size1: 0.02, v0: 1.5 * k + 0.5, v1: 4.2 * k + 0.8, grav: 12, stretch: 0.024, spread: 0.16 }); if (Math.random() < 0.13) this.throwDrops(c.m.position, _b, 1, 1.5 * k + 0.5, 4 * k + 0.6, 0.15, 0.3); } }
    if (n.pieces) return; if (t <= 0 && r.speed > 0.7) { n.bleedT = 0.09; const h = this.ground(r.center, 0.75); if (h) this.stain(h.point, h.normal, rand(0.2, 0.5) * (0.7 + 0.3 * heavy()), pick([0, 1, 2]), h.owner); }
    if (!n.pooled && r.still > 0.35 && n.deadT > 0.8) { n.pooled = true; const big = (n.cut.size || n.gutted ? 1.5 : 1.1) * (0.6 + 0.4 * heavy()), at = n.cut.has(1) ? r.bodies.chest.p1 : r.center, h = this.ground(at); if (h && h.normal.y > 0.9) this.pool(h, big, h.owner); }
  }
  pool(h, size, owner) { const i = this.stain(h.point, h.normal, 0.05, 3, owner); this.pools.push({ i, s: 0.2, to: size * rand(0.85, 1.15), rec: this.stains.list[i] }); }
  step(dt) {
    for (let i = this.drops.length - 1; i >= 0; i--) { const d = this.drops[i]; d.v.y -= 12 * dt; const l = d.v.length() * dt; _b.copy(d.v).normalize(); const h = this.phys.ray(d.p, _b, l + 0.01, SOLID); if (h) { this.stain(h.point, h.normal, d.size * 1.6, pick([0, 1, 2]), h.owner); this.drops.splice(i, 1); } else { d.p.addScaledVector(d.v, dt); if ((d.t -= dt) <= 0) this.drops.splice(i, 1); } }
    for (const b of this.bits) {
      if (b.life <= 0) continue; b.life -= dt; if (b.rest) continue; b.v.y -= 13 * dt; const l = b.v.length() * dt; _b.copy(b.v).normalize(); const h = l > 1e-5 && this.phys.ray(b.p, _b, l + b.h, SOLID);
      if (h) { b.p.copy(h.point).addScaledVector(h.normal, b.h); if (b.n++ < 2) this.stain(h.point, h.normal, b.s.x * rand(5, 9), pick([0, 1]), h.owner); const d = b.v.dot(h.normal); b.v.addScaledVector(h.normal, -d * 1.22).multiplyScalar(0.55); b.w *= 0.5; if ((b.v.lengthSq() < 0.25 && h.normal.y > 0.5) || b.n > 8) b.rest = true; } else b.p.addScaledVector(b.v, dt);
      b.q.premultiply(_q.setFromAxisAngle(b.ax, b.w * dt));
    }
    for (const r of this.ropes) this._rope(r, dt);
  }
  _rope(r, dt) {
    const a = r.a, L = 0.045; r.t += dt; if (r.t > r.life || (r.tie && r.tie.n.gone)) { r.r *= 0.93; if (r.r < 0.001) r.dead = true; }
    if (r.t > 6 && !r.tie?.n.held && (!r.tie || r.tie.n.rag?.still > 1)) return; const tie = r.tie && !r.tie.n.disposed && r.tie.c.m.position;
    for (let i = 0; i < a.length; i++) { const n = a[i], x = n.p.x, y = n.p.y, z = n.p.z, k = n.on ? 0.55 : 0.985; n.p.x += (x - n.o.x) * k; n.p.y += (y - n.o.y) * k - 12 * dt * dt; n.p.z += (z - n.o.z) * k; n.o.set(x, y, z); if ((i + r.t * 60 | 0) % 4 === 0) { const h = this.phys.ray(_a.set(x, y + 0.15, z), DOWN, 1.4, SOLID); n.y = h ? h.point.y + r.r : -99; } }
    for (let it = 0; it < 5; it++) { if (tie) a[0].p.copy(tie); for (let i = 1; i < a.length; i++) { const A = a[i - 1].p, B = a[i].p; _a.subVectors(B, A); const l = _a.length() || 1e-4, e = (l - L) / l * 0.5; if (l > L || it === 0) { _a.multiplyScalar(e); if (!(tie && i === 1)) A.add(_a); B.sub(_a); } } for (let i = 0; i < a.length; i++) for (let j = i + 3; j < a.length; j++) { _a.subVectors(a[j].p, a[i].p); const l = _a.length(); if (l < r.r * 1.9 && l > 1e-5) { _a.multiplyScalar((r.r * 1.9 - l) / l * 0.4); a[j].p.add(_a); a[i].p.sub(_a); } } for (const n of a) if ((n.on = n.p.y < n.y)) n.p.y = n.y; }
  }
  update(dt) {
    this.stains.update(); for (let i = this.pools.length - 1; i >= 0; i--) { const p = this.pools[i]; if (this.stains.list[p.i] !== p.rec) { this.pools.splice(i, 1); continue; } const s = p.s + (p.to - p.s) * Math.min(1, dt * 0.22) + 0.0001; this.stains.resize(p.i, s, p); p.s = s; if (p.to - s < 0.02) this.pools.splice(i, 1); }
    const M = this.bitMesh; for (let i = 0; i < M.count; i++) { const b = this.bits[i]; if (b.rest && b.drawn && b.life > 1) continue; b.drawn = b.rest; _m.compose(b.p, b.q, _s.copy(b.s).multiplyScalar(clamp(b.life, 0, 1))); M.setMatrixAt(i, _m); M.instanceMatrix.needsUpdate = true; if (!b.rest) b.drawn = false; }
    this.ropes = this.ropes.filter(r => !r.dead); let k = 0; const R = this.ropeMesh; for (const r of this.ropes) for (let i = 0; i < r.a.length - 1; i++) for (const f of [0.25, 0.75]) { const A = r.a[i].p, B = r.a[i + 1].p; _a.subVectors(B, A); const l = _a.length() || 1e-4; _q.setFromUnitVectors(Y, _a.multiplyScalar(1 / l)); const w = r.r * (1 + 0.2 * Math.sin(i * 2.4 + f * 5)); _m.compose(_b.lerpVectors(A, B, f), _q, _s.set(w, Math.max(w, l * 0.42), w)); R.setMatrixAt(k, _m); R.setColorAt(k, _col.set(i % 5 === 2 ? '#8f2f2c' : i % 2 ? '#b8685c' : '#a8524a')); k++; }
    R.count = k; R.visible = k > 0; if (k) { R.instanceMatrix.needsUpdate = true; R.instanceColor.needsUpdate = true; }
  }
  clear() { this.stains.clear(); this.pools.length = this.drops.length = this.ropes.length = 0; for (const b of this.bits) { b.life = 0; b.rest = true; } this.bitMesh.count = 0; this.bi = 0; }
}
const _col = new THREE.Color(), _jp = v3(), _jd = v3();
