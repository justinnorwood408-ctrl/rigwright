// The camera's film: turns the 3D scene into the finished picture.
// While the view moves it draws one quick frame. Once it is still, frames are averaged with the lamp, lens and pixels nudged
// a little each time, so shadows go soft, edges go smooth and the background drops gently out of focus.
import * as THREE from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = 'precision highp float; attribute vec3 position; attribute vec2 uv; varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', HEAD = 'precision highp float; varying vec2 vUv; uniform sampler2D t; uniform vec2 px;\n';
const shader = (frag, u = {}, o = {}) => new THREE.RawShaderMaterial({ vertexShader: VERT, fragmentShader: HEAD + frag, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, ...Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])) }, depthTest: false, depthWrite: false, ...o });
const target = (w, h, o) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: THREE.HalfFloatType, depthBuffer: false, ...o });

/* Averages this frame into the ones before it. Very bright spots count for less, so sparkles settle. */
const MIX = `uniform sampler2D old; uniform float a; vec3 k(vec3 c){ return c / (1. + max(c.r, max(c.g, c.b))); } vec3 u(vec3 c){ return c / max(1. - max(c.r, max(c.g, c.b)), .001); }
void main(){ vec3 n = k(max(texture2D(t, vUv).rgb, 0.)); if (a < 1.) n = mix(k(max(texture2D(old, vUv).rgb, 0.)), n, a); gl_FragColor = vec4(u(n), 1.); }`;
/* Glow: shrink the picture again and again, then add the blurred copies back up */
const DOWN = `uniform float first; vec3 s(float x, float y){ return texture2D(t, vUv + vec2(x, y) * px).rgb; } vec3 q(vec3 a, vec3 b, vec3 c, vec3 d){ vec3 v = (a + b + c + d) * .25; return first > .5 ? v / (1. + dot(v, vec3(.2126, .7152, .0722)) * .35) : v; }
void main(){ vec3 a = s(-2., 2.), b = s(0., 2.), c = s(2., 2.), d = s(-2., 0.), e = s(0., 0.), f = s(2., 0.), g = s(-2., -2.), h = s(0., -2.), i = s(2., -2.), j = s(-1., 1.), k = s(1., 1.), l = s(-1., -1.), m = s(1., -1.); vec3 o = q(j, k, l, m) * .5 + (q(a, b, d, e) + q(b, c, e, f) + q(d, e, g, h) + q(e, f, h, i)) * .125; if (first > .5) { float y = max(o.r, max(o.g, o.b)); o *= smoothstep(.75, 2.2, y); } gl_FragColor = vec4(max(o, 0.), 1.); }`;
const UP = `uniform float k; vec3 s(float x, float y){ return texture2D(t, vUv + vec2(x, y) * px).rgb; } void main(){ gl_FragColor = vec4((s(0., 0.) * 4. + (s(1., 0.) + s(-1., 0.) + s(0., 1.) + s(0., -1.)) * 2. + s(1., 1.) + s(-1., 1.) + s(1., -1.) + s(-1., -1.)) / 16. * k, 1.); }`;
/* Developing the picture: glow, exposure, film curve, colour, dark corners */
const GRADE = `uniform sampler2D glow; uniform float strength, contrast, sat, vig, aspect; uniform vec2 mid; uniform vec3 tint, lift;
#include <tonemapping_pars_fragment>
#include <colorspace_pars_fragment>
void main(){ vec3 c = max(texture2D(t, vUv).rgb, 0.) + texture2D(glow, vUv).rgb * strength; vec2 q = (vUv - mid) * vec2(aspect, 1.); float v = smoothstep(.35, 1.25, length(q)); c *= mix(1., .34, v * vig);
  c = AgXToneMapping(c * tint); c = clamp(c, 0., 1.); vec3 s = sRGBTransferOETF(vec4(c, 1.)).rgb;
  s = mix(s, s * s * (3. - 2. * s), contrast); float l = dot(s, vec3(.2126, .7152, .0722)); s = mix(vec3(l), s, sat); s += lift * (1. - s) * (1. - s); gl_FragColor = vec4(clamp(s, 0., 1.), 1.); }`;
/* Last step on the finished picture: smooth jagged edges, sharpen a touch, add a breath of grain */
const LAST = `uniform float edge, sharp, grain, time; float L(vec3 c){ return dot(c, vec3(.299, .587, .114)); } float h(vec2 p){ p = fract(p * vec2(443.897, 441.423) + time); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
void main(){ vec3 m = texture2D(t, vUv).rgb, n = texture2D(t, vUv + vec2(0., px.y)).rgb, s = texture2D(t, vUv - vec2(0., px.y)).rgb, e = texture2D(t, vUv + vec2(px.x, 0.)).rgb, w = texture2D(t, vUv - vec2(px.x, 0.)).rgb; vec3 c = m;
  if (edge > .5) { float ln = L(n), ls = L(s), le = L(e), lw = L(w), lm = L(m), lo = min(lm, min(min(ln, ls), min(le, lw))), hi = max(lm, max(max(ln, ls), max(le, lw))); if (hi - lo > max(.04, hi * .12)) { vec2 d = vec2(-(ln - ls), le - lw); d = normalize(d + 1e-5) * px; float amt = clamp((hi - lo) * 2.4, 0., 1.); vec3 a = (texture2D(t, vUv + d * .5).rgb + texture2D(t, vUv - d * .5).rgb) * .5, b = a * .5 + (texture2D(t, vUv + d * 1.5).rgb + texture2D(t, vUv - d * 1.5).rgb) * .25; float lb = L(b); c = mix(m, lb < lo || lb > hi ? a : b, amt); } }
  c += (c * 4. - n - s - e - w) * .25 * sharp; c += (h(gl_FragCoord.xy) - .5) * grain * (1.1 - L(c)); c += (h(gl_FragCoord.xy + 7.) - .5) / 255.; gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }`;

export class View {
  // off: draw into memory instead of on the page, for read()
  constructor(R, scene, cam, off) {
    Object.assign(this, { R, scene, cam, off, n: 0, q: 2, w: 4, h: 4, dof: 0, look: { exposure: 1, contrast: .4, sat: 1.08, vig: .5, bloom: .1, tint: [1, 1, 1], lift: [0, 0, 0], grain: .02 }, lamps: [], focus: new THREE.Vector3() });
    this.fs = new FullScreenQuad(null); this.m = { mix: shader(MIX, { old: null, a: 1 }), down: shader(DOWN, { first: 0 }), up: shader(UP, { k: 1 }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true }), grade: shader(GRADE, { glow: null, strength: .1, contrast: .4, sat: 1, vig: .5, aspect: 1, mid: new THREE.Vector2(.5, .5), toneMappingExposure: 1, tint: new THREE.Vector3(1, 1, 1), lift: new THREE.Vector3() }), last: shader(LAST, { edge: 1, sharp: 0, grain: 0, time: 0 }) };
    this.ao = new GTAOPass(scene, cam, 4, 4); this.ao.updateGtaoMaterial({ radius: .55, distanceExponent: 1.5, thickness: .7, scale: 1.25, samples: 12, distanceFallOff: 1, screenSpaceRadius: false }); this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
    // See-through things and lights cast no corner shade. A picture as the background is put away too: this step would draw it as a wall in the middle of the scene
    const seen = new Map(); let bg = null; this.ao.overrideVisibility = () => { bg = scene.background; scene.background = null; scene.traverse(o => { seen.set(o, o.visible); if (o.isPoints || o.isSprite || o.isMesh && (o.material.transparent || o.material.alphaTest > 0 || o.userData.noAO)) o.visible = false; }); }; this.ao.restoreVisibility = () => { scene.background = bg; seen.forEach((v, o) => { o.visible = v; }); seen.clear(); };
  }
  // q: 0 low, 1 medium, 2 high, 3 best
  size(w, h, pr, q) {
    if (!this.off) { this.R.setPixelRatio(pr); this.R.setSize(w, h, false); } w = Math.floor(w * pr); h = Math.floor(h * pr); if (w === this.w && h === this.h && q === this.q && this.main) return; Object.assign(this, { w, h, q, n: 0 }); [this.main, this.flat, this.ldr, ...(this.old || []), ...(this.mips || [])].forEach(t => t?.dispose());
    this.main = target(w, h, { samples: q ? q > 2 ? 8 : 4 : 0, depthBuffer: true }); this.flat = target(w, h); this.old = q > 1 ? [target(w, h), target(w, h)] : null; this.ldr = target(w, h, { type: THREE.UnsignedByteType }); this.out?.dispose(); this.out = this.off ? target(w, h, { type: THREE.UnsignedByteType }) : null;
    this.mips = []; if (q) for (let i = 0, a = w, b = h; i < 6 && b > 12; i++) { a = a >> 1; b = b >> 1; this.mips.push(target(a, b)); } if (q > 1) this.ao.setSize(w, h);
  }
  mid = [0, 0];   // how far the menus push the middle of the picture left and up, as parts of its width and height
  // Something moved or changed: start the averaging again
  stir() { this.n = 0; }
  draw(m, to, from, w, h) { m.uniforms.t.value = from; m.uniforms.px.value.set(1 / w, 1 / h); this.fs.material = m; this.R.setRenderTarget(to); this.fs.render(this.R); }
  // Copy the finished picture onto a 2D canvas
  read(c) { const { w, h } = this, a = new Uint8Array(w * h * 4), g = c.getContext('2d'), d = g.createImageData(w, h); this.R.readRenderTargetPixels(this.out, 0, 0, w, h, a); for (let y = 0; y < h; y++) d.data.set(a.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); c.width = w; c.height = h; g.putImageData(d, 0, 0); }
  /* live: something on show is always moving (fans, screens), so old frames have to fade out */
  render(time, live) {
    const { R, scene, cam, m, w, h, q, look } = this, soft = q > 1, n = this.n++, end = live ? 28 : 160; if (soft && !live && n > end) return false;
    // Nudge pixels, lens and lamps along a sequence that covers its area evenly
    const k = (n % 1024) + 1, a1 = (k * .7548776662) % 1, a2 = (k * .5698402910) % 1, b1 = (k * .8191725134) % 1, b2 = (k * .6710436067) % 1, grow = Math.min(1, n / 26), back = [];
    // The middle of the picture sits in the middle of what the menus leave free
    const ox = this.mid[0] * w, oy = this.mid[1] * h, still = () => { if (ox || oy) cam.setViewOffset(w, h, ox, oy, w, h); else if (cam.view?.enabled) cam.clearViewOffset(); }; still();
    if (soft && n) {
      cam.setViewOffset(w, h, ox + a1 - .5, oy + a2 - .5, w, h); const r = Math.sqrt(b1) * grow, a = b2 * 6.28318;
      if (this.dof) { const p = cam.position.clone(), u = cam.quaternion.clone(), x = new THREE.Vector3(1, 0, 0).applyQuaternion(u), y = new THREE.Vector3(0, 1, 0).applyQuaternion(u), f = new THREE.Vector3(0, 0, -1).applyQuaternion(u), d = Math.max(1, f.dot(this.focus.clone().sub(p))), look = p.clone().addScaledVector(f, d), s = r * this.dof; cam.position.addScaledVector(x, Math.cos(a) * s).addScaledVector(y, Math.sin(a) * s); cam.up.copy(y); cam.lookAt(look); cam.updateMatrixWorld(); back.push(() => { cam.up.set(0, 1, 0); cam.position.copy(p); cam.quaternion.copy(u); cam.updateMatrixWorld(); }); }
      this.lamps.forEach((l, i) => { const p = l.position.clone(), s = (l.userData.soft || 0) * Math.sqrt((b2 + i * .37) % 1) * grow, t = ((b1 + i * .61) % 1) * 6.28318, d = l.target.position.clone().sub(p).normalize(), x = new THREE.Vector3(0, 1, 0).cross(d).normalize(), y = d.clone().cross(x); l.position.addScaledVector(x, Math.cos(t) * s).addScaledVector(y, Math.sin(t) * s); l.updateMatrixWorld(); back.push(() => { l.position.copy(p); l.updateMatrixWorld(); }); }); if (this.lamps.length) R.shadowMap.needsUpdate = true;
    }
    R.setRenderTarget(this.main); R.clear(); R.render(scene, cam); let img = this.main.texture;
    if (soft) { this.ao.camera = cam; this.ao.render(R, this.flat, this.main); back.forEach(f => f()); if (n) still(); const [a, b] = this.old, u = m.mix.uniforms; u.old.value = b.texture; u.a.value = n ? Math.max(1 / (n + 1), live ? 1 / end : 0) : 1; this.draw(m.mix, a, this.flat.texture, w, h); this.old = [b, a]; img = a.texture; }
    const g = m.grade.uniforms, l = m.last.uniforms; g.strength.value = 0; g.glow.value = null;
    if (q) { let from = img, fw = w, fh = h; this.mips.forEach((t, i) => { m.down.uniforms.first.value = i ? 0 : 1; this.draw(m.down, t, from, fw, fh); from = t.texture; fw = t.width; fh = t.height; }); R.autoClear = false; for (let i = this.mips.length - 1; i > 0; i--) { m.up.uniforms.k.value = 1; const t = this.mips[i], d = this.mips[i - 1]; this.draw(m.up, d, t.texture, t.width, t.height); } R.autoClear = true; g.glow.value = this.mips[0].texture; g.strength.value = look.bloom; }
    g.toneMappingExposure.value = look.exposure; g.contrast.value = look.contrast; g.sat.value = look.sat; g.vig.value = look.vig; g.aspect.value = w / h; g.mid.value.set(.5 - this.mid[0], .5 + this.mid[1]); g.tint.value.fromArray(look.tint); g.lift.value.fromArray(look.lift);
    this.draw(m.grade, this.ldr, img, w, h); l.edge.value = soft && n > 6 ? 0 : 1; l.sharp.value = soft ? .32 * Math.min(1, n / 10) : .12; l.grain.value = q ? look.grain : 0; l.time.value = (time * .37) % 1; this.draw(m.last, this.out, this.ldr.texture, w, h); return true;
  }
}
