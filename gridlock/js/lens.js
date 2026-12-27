// The camera's glass and chip: a wide lens that bends straight lines, automatic exposure, motion blur, glare, grain and the flat colours of a cheap sensor.
import { THREE, game, rawLight, settings, clamp, damp, DEG } from './core.js';

export let BEND = 0.4; let full = 0.4, flat = 0;                                   // how strongly the lens bends the picture
/** 0 clean picture, 1 body camera, 2 a really bad one. */
export function camAmount(k) { full = 0.4 * (k < 1 ? k : 1 + (k - 1) * 0.4); BEND = full * (1 - flat); }
/** 0 to 1: take the bend out of the picture, while there is a phone to read. */
export function straighten(k) { flat = k; BEND = full * (1 - k); }
const VERT = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LUMA = 'const vec3 L = vec3(0.2126, 0.7152, 0.0722);';

export class Lens {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.tri = new THREE.Mesh(g); this.tri.frustumCulled = false; this.scene.add(this.tri);
    this.size = new THREE.Vector2(); this.w = this.h = 0; this.prev = new THREE.Quaternion(); this.fresh = true; this.spin = 0; this.i = 0; const rt = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    this.meter = [rt(1, 1), rt(1, 1)]; this.a = rt(1, 1); this.b = rt(1, 1); const M = (u, f, o = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false, ...o });
    // light meter: looks at a grid of points, mostly in the middle, and follows slowly like the real thing
    this.mMeter = M({ src: { value: null }, old: { value: null }, k: { value: 1 } }, `varying vec2 vUv; uniform sampler2D src, old; uniform float k; ${LUMA}
      void main(){ float s = 0.0, n = 0.0; for (int i = 0; i < 9; i++) for (int j = 0; j < 7; j++) { vec2 p = (vec2(float(i), float(j)) + 0.5) / vec2(9.0, 7.0); float w = 1.2 - length(p - 0.5); s += log(0.02 + min(dot(texture2D(src, p).rgb, L), 6.0)) * w; n += w; } gl_FragColor = vec4(mix(texture2D(old, vec2(0.5)).r, exp(s / n), k), 0.0, 0.0, 1.0); }`);
    this.mBright = M({ src: { value: null }, px: { value: new THREE.Vector2() } }, `varying vec2 vUv; uniform sampler2D src; uniform vec2 px; ${LUMA}
      void main(){ vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1.0 : 1.0, mod(float(i), 2.0) < 0.5 ? -1.0 : 1.0); c += min(texture2D(src, vUv + o * px).rgb, vec3(12.0)); } c *= 0.25; float l = dot(c, L); gl_FragColor = vec4(c * smoothstep(0.55, 1.6, l), 1.0); }`);
    this.mBlur = M({ src: { value: null }, d: { value: new THREE.Vector2() } }, `varying vec2 vUv; uniform sampler2D src; uniform vec2 d;
      void main(){ vec3 c = texture2D(src, vUv).rgb * 0.2; c += (texture2D(src, vUv + d * 1.4).rgb + texture2D(src, vUv - d * 1.4).rgb) * 0.2; c += (texture2D(src, vUv + d * 3.4).rgb + texture2D(src, vUv - d * 3.4).rgb) * 0.12; c += (texture2D(src, vUv + d * 5.6).rgb + texture2D(src, vUv - d * 5.6).rgb) * 0.08; gl_FragColor = vec4(c, 1.0); }`);
    this.u = { src: { value: null }, deep: { value: null }, glare: { value: null }, meter: { value: null }, turn: { value: new THREE.Matrix3() }, tanv: { value: new THREE.Vector2(1, 1) }, px: { value: new THREE.Vector2() }, asp: { value: 1.78 }, bend: { value: BEND }, blur: { value: 0 }, roll: { value: 0 }, seed: { value: 0 }, glow: { value: 1 }, hurt: { value: 0 }, jolt: { value: 0 }, amt: { value: 1 } };
    this.mOut = M(this.u, `varying vec2 vUv; uniform sampler2D src, deep, glare, meter; uniform mat3 turn; uniform vec2 tanv, px; uniform float asp, bend, blur, roll, seed, glow, hurt, jolt, amt; ${LUMA}
      float rnd(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      vec2 warp(vec2 d, float k){ float r = dot(d, d) / (asp * asp + 1.0); return d * (1.0 + k * r) / (1.0 + k); }
      vec3 tap(vec2 p){ return min(texture2D(src, p).rgb, vec3(24.0)); }
      void main(){
        vec2 q = (vUv - 0.5) * 2.0; q.x += q.y * roll;                                  // the chip reads line by line, so fast turns lean
        vec2 d = q * vec2(asp, 1.0); float r2 = dot(d, d) / (asp * asp + 1.0); vec2 A = vec2(1.0 / asp, 1.0);
        vec2 g = clamp(warp(d, bend) * A * 0.5 + 0.5, 0.001, 0.999), side = d * A * r2 * (0.0021 + jolt * 0.004) * amt;
        vec3 c; float solid = step(0.99999, texture2D(deep, g).r);
        #if TAPS > 0
          vec2 n = g * 2.0 - 1.0; vec3 v = turn * vec3(n * tanv, -1.0); vec2 was = v.xy / max(-v.z, 0.05) / tanv, mv = clamp((n - was) * 0.5 * blur, -0.07, 0.07) * solid; float j = rnd(gl_FragCoord.xy + seed * 61.0) - 0.5, N = 0.0; c = vec3(0.0);
          for (int i = 0; i < TAPS; i++) { vec2 p = g + mv * ((float(i) + 0.5 + j) / float(TAPS) - 0.5); float ok = max(0.001, i == 0 ? 1.0 : step(0.99999, texture2D(deep, p).r) * solid + (1.0 - solid)); c += vec3(tap(p + side).r, tap(p).g, tap(p - side).b) * ok; N += ok; } c /= N;
        #else
          c = vec3(tap(g + side).r, tap(g).g, tap(g - side).b);
        #endif
        // the camera sharpens too much, which leaves thin halos around edges
        vec3 s = (tap(g + vec2(px.x, 0.0)) + tap(g - vec2(px.x, 0.0)) + tap(g + vec2(0.0, px.y)) + tap(g - vec2(0.0, px.y))) * 0.25; vec3 here = tap(g); c = max(vec3(0.0), c + clamp((here - s) * 0.55 * amt, -0.12 * (here + 0.05), 0.16 * (here + 0.05)));
        #ifdef GLARE
          c += texture2D(glare, g).rgb * vec3(1.05, 0.98, 0.9) * 0.34 * glow * amt;
        #endif
        float m = texture2D(meter, vec2(0.5)).r; float one = min(amt, 1.0); c *= mix(1.0, clamp(pow(0.3 / max(m, 0.02), 0.5), 0.74, 1.55), one);
        c *= max(0.0, 1.0 - 0.64 * mix(amt, 1.0, step(1.0, amt) * 0.6) * smoothstep(0.32, 1.12, r2));                                 // darker towards the edge of the glass
        float l = dot(c, L); c = mix(c, vec3(l), smoothstep(0.7, 2.4, l) * 0.8 * one);           // bright things lose their colour
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        c = gl_FragColor.rgb; l = dot(c, L);
        c = mix(vec3(l), c, 1.0 - 0.26 * amt - hurt * 0.4); c = mix(c, c * c * (3.0 - 2.0 * c), 0.42 * amt);  // flat colours, hard contrast
        c = c * mix(vec3(1.0), vec3(0.985, 1.0, 0.972), amt) + amt * mix(vec3(0.012, 0.022, 0.024), vec3(0.0, -0.002, -0.014), smoothstep(0.1, 0.75, l));
        vec2 f = floor(gl_FragCoord.xy); float n1 = rnd(f + seed * 157.0), n2 = rnd(floor(f / 2.0) + seed * 91.0 + 7.0), dark = 1.0 - smoothstep(0.0, 0.75, l);
        c += amt * ((n1 - 0.5) * (0.028 + 0.05 * dark) + vec3(n2 - 0.5, 0.0, 0.5 - n2) * (0.012 + 0.03 * dark) + (rnd(floor(f / 8.0) + floor(seed * 9.0)) - 0.5) * 0.014 * dark);
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
      }`, { defines: { TAPS: 0 }, toneMapped: true });
  }
  get on() { return settings.bodycam; }
  _fit() {
    const q = game.quality?.name || 'high', s = this.r.getDrawingBufferSize(this.size), k = q === 'high' ? 1.2 : 1, w = Math.max(2, Math.round(s.x * k)), h = Math.max(2, Math.round(s.y * k)); if (w === this.w && h === this.h && q === this.q) return; this.w = w; this.h = h;
    if (q !== this.q || !this.rt) { this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q === 'low' ? 2 : 4, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); const D = this.mOut.defines; D.TAPS = { low: 0, medium: 5 }[q] ?? 9; if (q === 'low') delete D.GLARE; else D.GLARE = 1; this.mOut.needsUpdate = true; this.q = q; } else this.rt.setSize(w, h);
    const a = Math.max(1, w >> 2), b = Math.max(1, h >> 2); this.a.setSize(a, b); this.b.setSize(a, b);
  }
  /** Everything drawn after this goes onto the chip instead of the screen. */
  begin() { this._fit(); rawLight.value = 1; this.r.setRenderTarget(this.rt); }
  _pass(mat, to) { this.tri.material = mat; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  end(cam, dt) {
    const r = this.r, U = this.u, P = this.w / this.h, sh = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false;
    const old = this.meter[this.i], now = this.meter[this.i ^= 1]; this.mMeter.uniforms.src.value = this.rt.texture; this.mMeter.uniforms.old.value = old.texture; this.mMeter.uniforms.k.value = this.fresh ? 1 : 1 - Math.exp(-dt * 1.9); this._pass(this.mMeter, now);
    if (this.mOut.defines.GLARE) { this.mBright.uniforms.src.value = this.rt.texture; this.mBright.uniforms.px.value.set(1 / this.w, 1 / this.h); this._pass(this.mBright, this.a); for (const [k, to, from] of [[1, this.b, this.a], [0, this.a, this.b], [2.4, this.b, this.a], [0, this.a, this.b]]) { const v = k || (to === this.a && this.lastK) || 1; this.lastK = v; this.mBlur.uniforms.src.value = from.texture; this.mBlur.uniforms.d.value.set(k ? v / this.a.width : 0, k ? 0 : v / this.a.height); this._pass(this.mBlur, to); } }
    // how far the view has turned since the last picture
    _q.copy(this.prev).invert().multiply(cam.quaternion); if (this.fresh || dt <= 0) _q.identity(); this.prev.copy(cam.quaternion); U.turn.value.setFromMatrix4(_m.makeRotationFromQuaternion(_q)); const rate = dt > 0 ? clamp(-2 * _q.y / Math.max(dt, 0.004), -9, 9) : 0; this.spin = damp(this.spin, rate, 30, Math.max(dt, 0.001));
    const T = Math.tan(cam.fov * DEG / 2); U.tanv.value.set(T * P, T); U.asp.value = P; U.px.value.set(1.1 / this.w, 1.1 / this.h); U.src.value = this.rt.texture; U.deep.value = this.rt.depthTexture; U.glare.value = this.a.texture; U.meter.value = now.texture; const K = settings.cam * (1 - 0.7 * flat); U.amt.value = K; U.bend.value = BEND; U.blur.value = clamp(0.0095 / Math.max(dt, 0.004), 0, 0.75) * Math.min(K, 1.35); U.roll.value = clamp(this.spin * 0.0085, -0.06, 0.06) * K; U.seed.value = (U.seed.value + 0.6180339) % 1; const p = game.player; U.hurt.value = p && !p.dead ? clamp(1 - p.health / 45, 0, 1) : 1; U.jolt.value = damp(U.jolt.value, 0, 7, dt);
    this._pass(this.mOut, null); rawLight.value = 0; this.fresh = false; r.shadowMap.needsUpdate = sh;
  }
  jolt(k) { this.u.jolt.value = Math.min(2, this.u.jolt.value + k); }
  /** Where a direction in the world ends up on the screen, from -1 to 1. */
  place(dir, cam, out) {
    _v.copy(dir).applyQuaternion(_q.copy(cam.quaternion).invert()); const T = Math.tan(cam.fov * DEG / 2), P = cam.aspect; let x = _v.x / -_v.z / T, y = _v.y / -_v.z / T; const m = P * P + 1, s = Math.hypot(x, y); let r = s; for (let i = 0; i < 6; i++) r = s * (1 + BEND) / (1 + BEND * r * r / m); if (s > 1e-5) { x *= r / s; y *= r / s; } return out.set(x / P, y);
  }
}
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _v = new THREE.Vector3();
