// Effects: particles, tracers, bullet marks, shell casings, flashes of light and explosions.
import { THREE, game, rand, clamp, lerp, v3, pick, UP, rawLight } from './core.js';
import { GROUP } from './physics.js';
import { Gore } from './gore.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = v3(), _s = v3(), _v = v3(), _n = v3(), Z = v3(0, 0, 1);
export const ORANGE = [1, 0.56, 0.2], CYAN = [0.3, 0.85, 1], WHITE = [1, 1, 1], GREY = [0.62, 0.65, 0.7];
const SHAPE = { glow: 0, smoke: 1, square: 2, ring: 3 };

function atlas() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  const rad = (cx, cy, r, stops) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); stops.forEach(([o, a]) => g.addColorStop(o, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
  rad(128, 128, 124, [[0, 1], [0.12, 0.85], [0.35, 0.28], [0.7, 0.05], [1, 0]]);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) { const a = rnd() * 7, d = Math.sqrt(rnd()) * 66, r = 26 + rnd() * 30; rad(384 + Math.cos(a) * d, 128 + Math.sin(a) * d, r, [[0, 0.16], [0.5, 0.09], [1, 0]]); }
  x.fillStyle = '#fff'; x.fillRect(48, 256 + 48, 160, 160);
  x.lineWidth = 14; x.strokeStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.arc(384, 384, 104, 0, 7); x.stroke(); x.lineWidth = 34; x.strokeStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.arc(384, 384, 92, 0, 7); x.stroke();
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.anisotropy = 2; return t;
}

/** All particles in one draw call. Colours are plain screen colours; "add" particles glow, the others cover. */
class Particles {
  constructor(scene, max) {
    this.max = max; this.n = 0; const F = k => new Float32Array(max * k);
    this.p = F(3); this.v = F(3); this.d = F(13);                     // d: age life s0 s1 alpha add grav drag rot spin stretch shape fadeIn
    this.c = F(3); this.aP = F(4); this.aC = F(4); this.aD = F(4); this.aS = F(2);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = (n, a, k) => { const b = new THREE.InstancedBufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; };
    this.attrs = [A('aP', this.aP, 4), A('aC', this.aC, 4), A('aD', this.aD, 4), A('aS', this.aS, 2)];
    this.light = { value: 1 };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { map: { value: atlas() }, uLight: this.light, raw: rawLight }, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      vertexShader: `attribute vec4 aP, aC, aD; attribute vec2 aS; varying vec2 u; varying vec4 c; varying float add, drop;
        void main(){ drop = aS.x < 0.5 && aS.y < 0.5 ? 1.0 : 0.0; vec4 mv = modelViewMatrix * vec4(aP.xyz, 1.0); vec2 q = position.xy; float L = length(aD.xyz);
          if (L > 1e-4) { vec3 d = (modelViewMatrix * vec4(aD.xyz, 0.0)).xyz; vec3 s = normalize(cross(mv.xyz, d)); mv.xyz += d * q.y + s * q.x * aP.w; }
          else { float a = aD.w; mv.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * q * aP.w; }
          gl_Position = projectionMatrix * mv; float k = aS.x; u = (q + 0.5) * 0.5 + vec2(mod(k, 2.0) * 0.5, k < 1.5 ? 0.5 : 0.0); c = aC; add = aS.y; }`,
      fragmentShader: `uniform sampler2D map; uniform float uLight, raw; varying vec2 u; varying vec4 c; varying float add, drop;
        void main(){ float m = texture2D(map, u).a; m = mix(m, smoothstep(0.1, 0.34, m), drop) * c.a; if (m < 0.003) discard; vec3 k = mix(c.rgb, pow(c.rgb, vec3(2.2)) * mix(1.1, 2.2, add), raw); gl_FragColor = vec4(k * m * mix(uLight, 1.0, add), m * (1.0 - add)); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; scene.add(this.mesh);
  }
  emit(x, y, z, vx, vy, vz, col, o) {
    let i = this.n; if (i >= this.max) i = (Math.random() * this.max) | 0; else this.n++;
    const a = i * 3, d = i * 13, D = this.d; this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.v[a] = vx; this.v[a + 1] = vy; this.v[a + 2] = vz;
    this.c[a] = col[0]; this.c[a + 1] = col[1]; this.c[a + 2] = col[2];
    D[d] = 0; D[d + 1] = o.life || 0.5; D[d + 2] = o.size || 0.05; D[d + 3] = o.size1 ?? D[d + 2]; D[d + 4] = o.alpha ?? 1; D[d + 5] = o.add ? 1 : 0; D[d + 6] = o.grav || 0; D[d + 7] = o.drag || 0;
    D[d + 8] = o.rot ?? Math.random() * 6.28; D[d + 9] = o.spin || 0; D[d + 10] = o.stretch || 0; D[d + 11] = o.shape || 0; D[d + 12] = o.tracer || 0;
  }
  update(dt) {
    const { p, v, c, d: D, aP, aC, aD, aS } = this;
    for (let i = 0; i < this.n; i++) {
      let a = i * 3, d = i * 13; D[d] += dt;
      if (D[d] >= D[d + 1]) {                                        // dead: the last one takes its place
        const l = --this.n; if (l !== i) { p.copyWithin(a, l * 3, l * 3 + 3); v.copyWithin(a, l * 3, l * 3 + 3); c.copyWithin(a, l * 3, l * 3 + 3); D.copyWithin(d, l * 13, l * 13 + 13); } i--; continue;
      }
      const k = D[d] / D[d + 1], b = i * 4, drag = Math.exp(-D[d + 7] * dt);
      v[a] *= drag; v[a + 1] = v[a + 1] * drag - D[d + 6] * dt; v[a + 2] *= drag; p[a] += v[a] * dt; p[a + 1] += v[a + 1] * dt; p[a + 2] += v[a + 2] * dt;
      aP[b + 3] = lerp(D[d + 2], D[d + 3], 1 - (1 - k) * (1 - k)); aC[b] = c[a]; aC[b + 1] = c[a + 1]; aC[b + 2] = c[a + 2]; aS[i * 2] = D[d + 11]; aS[i * 2 + 1] = D[d + 5];
      const st = D[d + 10], tr = D[d + 12];
      if (tr) {                                                      // tracer: a bright line that leaves the muzzle and runs to the hit
        const sp = Math.hypot(v[a], v[a + 1], v[a + 2]) || 1, len = Math.min(st, sp * D[d]), h = len / 2 / sp; aP[b] = p[a] - v[a] * h; aP[b + 1] = p[a + 1] - v[a + 1] * h; aP[b + 2] = p[a + 2] - v[a + 2] * h;
        aD[b] = v[a] / sp * len; aD[b + 1] = v[a + 1] / sp * len; aD[b + 2] = v[a + 2] / sp * len; aC[b + 3] = D[d + 4];
      } else {
        aP[b] = p[a]; aP[b + 1] = p[a + 1]; aP[b + 2] = p[a + 2]; aC[b + 3] = D[d + 4] * (k < 0.08 && !D[d + 5] ? k / 0.08 : 1) * (1 - k * k);
        aD[b] = v[a] * st; aD[b + 1] = v[a + 1] * st; aD[b + 2] = v[a + 2] * st; aD[b + 3] = D[d + 8] + D[d + 9] * D[d];
      }
    }
    this.mesh.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0;
    for (const t of this.attrs) { t.clearUpdateRanges(); t.addUpdateRange(0, this.n * t.itemSize); t.needsUpdate = true; }
  }
}

function markTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [ox, oy] of [[128, 128], [384, 128], [128, 384]]) {      // three bullet holes
    x.save(); x.translate(ox, oy);
    for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, l = 40 + rnd() * 52; x.strokeStyle = `rgba(30,32,36,${0.25 + rnd() * 0.35})`; x.lineWidth = 1.5 + rnd() * 3; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); x.stroke(); }
    x.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.283, r = 44 + rnd() * 20; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fillStyle = 'rgba(205,210,216,.75)'; x.fill();
    x.beginPath(); for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.283, r = 27 + rnd() * 9; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fillStyle = 'rgba(70,74,80,.95)'; x.fill();
    const g = x.createRadialGradient(0, 0, 2, 0, 0, 25); g.addColorStop(0, 'rgba(6,7,8,1)'); g.addColorStop(0.7, 'rgba(12,13,15,1)'); g.addColorStop(1, 'rgba(20,22,24,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 25, 0, 7); x.fill(); x.restore();
  }
  x.save(); x.translate(384, 384); for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, d = rnd() * rnd() * 100, r = 14 + rnd() * 34; const g = x.createRadialGradient(Math.cos(a) * d, Math.sin(a) * d, 0, Math.cos(a) * d, Math.sin(a) * d, r); g.addColorStop(0, 'rgba(14,14,16,.24)'); g.addColorStop(1, 'rgba(14,14,16,0)'); x.fillStyle = g; x.fillRect(-126, -126, 252, 252); } x.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

class Marks {
  constructor(scene, max = 220, look = null) {
    this.any = !!look;
    this.max = max; this.i = 0; this.list = new Array(max).fill(null); const g = new THREE.PlaneGeometry(1, 1); this.cell = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); g.setAttribute('aCell', this.cell);
    const mat = look || new THREE.MeshLambertMaterial({ map: markTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vMapUv * 0.5 + aCell;'); };
    this.mesh = new THREE.InstancedMesh(g, mat, max); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.count = 0; scene.add(this.mesh);
  }
  add(p, n, size, scorch, owner) {
    const i = this.i; this.i = (i + 1) % this.max; this.mesh.count = Math.max(this.mesh.count, i + 1);
    _q.setFromUnitVectors(Z, n); _q2.setFromAxisAngle(n, Math.random() * 6.28); _q.premultiply(_q2); _m.compose(_p.copy(p).addScaledVector(n, 0.004), _q, _s.set(size, size, 1));
    const c = this.any ? scorch : scorch ? 3 : (Math.random() * 3) | 0; this.cell.setXY(i, c % 2 ? 0.5 : 0, c < 2 ? 0.5 : 0); this.cell.needsUpdate = true;
    const body = owner?.body; let rec = null;
    if (body && !body.isFixed()) { const t = body.translation(), r = body.rotation(); rec = { owner, local: new THREE.Matrix4().compose(_v.set(t.x, t.y, t.z), _q2.set(r.x, r.y, r.z, r.w), _s.set(1, 1, 1)).invert().multiply(_m) }; }
    this.list[i] = rec || (owner ? { owner } : null); this.mesh.setMatrixAt(i, _m); this.mesh.instanceMatrix.needsUpdate = true; return i;
  }
  /** Make one mark bigger (pools of blood). */
  resize(i, size, o) { const M = this.list[i]?.local; if (M) { M.scale(_s.set(size / (o.now ||= 0.05), size / o.now, 1)); } else { this.mesh.getMatrixAt(i, _m); _m.scale(_s.set(size / (o.now ||= 0.05), size / o.now, 1)); this.mesh.setMatrixAt(i, _m); this.mesh.instanceMatrix.needsUpdate = true; } o.now = size; }
  update() {                                                          // marks ride along with the thing they were made on
    let dirty = false;
    for (let i = 0; i < this.mesh.count; i++) {
      const r = this.list[i]; if (!r) continue;
      if (r.owner.gone) { _m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, _m); this.list[i] = null; dirty = true; continue; }
      if (r.local && r.owner.matrix) { _m.multiplyMatrices(r.owner.matrix, r.local); this.mesh.setMatrixAt(i, _m); dirty = true; }
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { this.mesh.count = 0; this.i = 0; this.list.fill(null); }
}

class Casings {
  constructor(scene, phys, max = 90) {
    this.phys = phys; this.max = max; this.i = 0; const g = new THREE.CylinderGeometry(0.0058, 0.0058, 0.023, 8, 1);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#c9963f', metalness: 1, roughness: 0.32 }), max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.castShadow = false; scene.add(this.mesh);
    this.items = Array.from({ length: max }, () => ({ p: v3(), v: v3(), q: new THREE.Quaternion(), ax: v3(1, 0, 0), w: 0, life: 0, rest: true, big: 1, n: 0 }));
  }
  add(p, v, q) { const c = this.items[this.i]; this.i = (this.i + 1) % this.max; this.mesh.count = Math.max(this.mesh.count, this.i || this.max); c.p.copy(p); c.v.copy(v); c.q.copy(q); c.ax.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(); c.w = rand(15, 40); c.life = 7; c.rest = false; c.n = 0; }
  update(dt) {
    let dirty = false;
    for (let i = 0; i < this.mesh.count; i++) {
      const c = this.items[i]; if (c.life <= 0) continue; c.life -= dt; dirty = true;
      if (!c.rest) {
        c.v.y -= 13 * dt; const l = c.v.length() * dt; _v.copy(c.v).normalize();
        const h = l > 1e-5 && this.phys.ray(c.p, _v, l + 0.008, GROUP.staticOnly | (2));
        if (h) { c.p.copy(h.point).addScaledVector(h.normal, 0.007); const d = c.v.dot(h.normal); c.v.addScaledVector(h.normal, -d * 1.38).multiplyScalar(0.62); c.w *= 0.6; if (c.n++ === 0 && Math.random() < 0.5) game.audio?.casing(c.p); if (c.v.lengthSq() < 0.12 || c.n > 6) { c.rest = true; _q.setFromAxisAngle(_n.set(rand(-1, 1), 0, rand(-1, 1)).normalize(), Math.PI / 2); c.q.copy(_q); } }
        else c.p.addScaledVector(c.v, dt);
        if (!c.rest) c.q.premultiply(_q.setFromAxisAngle(c.ax, c.w * dt));
      }
      _m.compose(c.p, c.q, _s.setScalar(c.life > 0.4 ? 1 : Math.max(0, c.life / 0.4))); this.mesh.setMatrixAt(i, _m);
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export class FX {
  constructor(scene, phys) {
    this.scene = scene; this.phys = phys; this.parts = new Particles(scene, 5200); this.marks = new Marks(scene); this.casings = new Casings(scene, phys); this.gore = new Gore(scene, phys, Marks);
    // two lights that are always there (adding lights later would make the browser rebuild every material)
    this.lights = [0, 1].map(() => { const l = new THREE.PointLight('#ffb060', 0, 14, 1.8); scene.add(l); return { l, t: 0, dur: 1, i: 0 }; });
    game.onTheme = t => { this.parts.light.value = clamp((t.sun[1] * 0.5 + t.hemi[2] * 0.5) / 2.1, 0.12, 1) * 0.96; };
  }
  flash(p, color, intensity, dur = 0.06, slot = 0, dist = 14) { const L = this.lights[slot]; L.l.position.copy(p); L.l.color.set(color); L.l.distance = dist; L.i = intensity; L.t = L.dur = dur; }
  tracer(a, b, color = [1, 0.8, 0.5], width = 0.022, speed = 320) {
    _v.subVectors(b, a); const l = _v.length(); if (l < 2) return; _v.multiplyScalar(speed / l); this.parts.emit(a.x, a.y, a.z, _v.x, _v.y, _v.z, color, { life: l / speed, size: width, stretch: Math.min(9, l * 0.6), tracer: 1, add: true, alpha: 0.9 });
  }
  burst(p, n, count, col, o) {                                        // a cone of particles around direction n
    for (let i = 0; i < count; i++) {
      const s = rand(o.v0 ?? 1, o.v1 ?? 4), k = o.spread ?? 0.8; _n.set(n.x + rand(-k, k), n.y + rand(-k, k), n.z + rand(-k, k)).normalize().multiplyScalar(s);
      this.parts.emit(p.x + n.x * 0.02, p.y + n.y * 0.02, p.z + n.z * 0.02, _n.x, _n.y, _n.z, Array.isArray(col[0]) ? pick(col) : col, { ...o, life: rand(o.life * 0.5, o.life), size: rand(o.size * 0.6, o.size), spin: rand(-(o.spin || 0), o.spin || 0) });
    }
  }
  impact(p, n, owner, metal = false) {
    this.marks.add(p, n, rand(0.075, 0.1), false, owner);
    this.burst(p, n, metal ? 9 : 5, [1, 0.8, 0.45], { life: 0.28, size: 0.016, v0: 3, v1: 11, grav: 12, drag: 2, stretch: 0.02, add: true, spread: 0.75 });
    this.burst(p, n, 4, [GREY, [0.8, 0.82, 0.86]], { life: 0.7, size: 0.03, v0: 1, v1: 3.6, grav: 13, shape: SHAPE.square, spin: 12, spread: 0.7 });
    this.burst(p, n, 2, [0.78, 0.8, 0.84], { life: 0.8, size: 0.16, size1: 0.55, v0: 0.3, v1: 1.3, drag: 3, shape: SHAPE.smoke, alpha: 0.42, spin: 1, spread: 0.3 });
    game.audio?.impact(p, metal ? 'metal' : 'stone');
  }
  hitFord(p, d, crit) {                                                // blood, or glowing squares when blood is switched off
    if (this.gore.on) { this.gore.bullet(p, d, crit); game.audio?.impact(p, 'body'); return; }
    _p.copy(d).multiplyScalar(-1); const c = crit ? [ORANGE, [1, 0.8, 0.4]] : [CYAN, [0.6, 0.95, 1]];
    this.burst(p, _p, crit ? 16 : 9, c, { life: 0.5, size: 0.045, size1: 0.01, v0: 0.8, v1: 4.2, grav: 7, drag: 1.5, shape: SHAPE.square, spin: 10, spread: 0.85, add: true, alpha: 0.95 });
    this.parts.emit(p.x, p.y, p.z, 0, 0, 0, c[0], { life: 0.09, size: 0.34, size1: 0.1, add: true, alpha: 0.7 }); game.audio?.impact(p, 'body');
  }
  ring(p, col, r, life = 0.45) { this.parts.emit(p.x, p.y, p.z, 0, 0, 0, col, { life, size: r * 0.2, size1: r * 2, shape: SHAPE.ring, add: true, alpha: 0.7, rot: 0 }); }
  puff(p, col = CYAN, n = 18, r = 0.5) { for (let i = 0; i < n; i++) this.parts.emit(p.x + rand(-r, r), p.y + rand(-r, r), p.z + rand(-r, r), rand(-0.6, 0.6), rand(0.2, 1.8), rand(-0.6, 0.6), col, { life: rand(0.3, 0.8), size: rand(0.02, 0.055), size1: 0, shape: SHAPE.square, add: true, spin: rand(-6, 6), alpha: 0.9 }); }
  npcFlash(p, d) {
    for (const k of [0, 0.07, 0.15]) this.parts.emit(p.x + d.x * k, p.y + d.y * k, p.z + d.z * k, 0, 0, 0, [1, 0.75, 0.4], { life: 0.045, size: 0.3 - k, size1: 0.12, add: true, alpha: 1 });
    this.parts.emit(p.x, p.y, p.z, d.x * 1.5, d.y * 1.5 + 0.3, d.z * 1.5, [0.75, 0.75, 0.78], { life: 0.5, size: 0.08, size1: 0.35, shape: SHAPE.smoke, alpha: 0.2, drag: 3 });
  }
  explode(p, R = 6) {
    const P = this.parts, up = UP; this.flash(p, '#ffa040', 260, 0.45, 1, 34);
    P.emit(p.x, p.y + 0.3, p.z, 0, 0, 0, [1, 0.8, 0.5], { life: 0.2, size: R * 0.7, size1: R * 1.5, add: true, alpha: 1 }); this.ring(p, [1, 0.75, 0.45], R * 0.9, 0.4);
    for (let i = 0; i < 18; i++) { const a = rand(6.28), s = rand(1, 7); P.emit(p.x, p.y + 0.3, p.z, Math.cos(a) * s, rand(1, 7), Math.sin(a) * s, pick([[1, 0.5, 0.14], [1, 0.66, 0.24], [1, 0.36, 0.1]]), { life: rand(0.25, 0.6), size: rand(0.6, 1.3), size1: rand(1.4, 2.4), add: true, drag: 4, shape: SHAPE.smoke, alpha: 0.95, spin: rand(-2, 2) }); }
    for (let i = 0; i < 22; i++) { const a = rand(6.28), s = rand(0.5, 5), g = rand(0.16, 0.34); P.emit(p.x, p.y + 0.4, p.z, Math.cos(a) * s, rand(1, 5.5), Math.sin(a) * s, [g, g, g * 1.05], { life: rand(1.1, 2.6), size: rand(0.6, 1.2), size1: rand(2.2, 3.8), drag: 2.4, grav: -0.5, shape: SHAPE.smoke, alpha: 0.62, spin: rand(-0.8, 0.8) }); }
    this.burst(p, up, 46, [[1, 0.8, 0.4], [1, 0.6, 0.2]], { life: 0.9, size: 0.03, v0: 6, v1: 22, grav: 14, drag: 1.4, stretch: 0.03, add: true, spread: 1.6 });
    this.burst(p, up, 26, [GREY, [0.3, 0.32, 0.35], ORANGE], { life: 1.5, size: 0.13, v0: 4, v1: 13, grav: 14, drag: 0.5, shape: SHAPE.square, spin: 14, spread: 1.3 });
    const g = this.phys.ray(_p.copy(p).addScaledVector(up, 0.4), _v.set(0, -1, 0), 2.5, GROUP.staticOnly); if (g) this.marks.add(g.point, g.normal, R * 0.75, true, null);
    game.audio?.explosion(p); const pl = game.player, d = pl.pos.distanceTo(p); if (d < R * 5) pl.shake(clamp(1.7 - d / (R * 2.4), 0.12, 1.5));
  }
  update(dt) {
    this.parts.update(dt); this.marks.update(); this.casings.update(dt); this.gore.update(dt);
    for (const L of this.lights) { if (L.t > 0) { L.t -= dt; L.l.intensity = L.i * clamp(L.t / L.dur, 0, 1); } else L.l.intensity = 0; }
  }
}
export { SHAPE };
