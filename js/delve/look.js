// Duskdelve's picture: sunlight and shadow, coloured torch light, sky, water, weather and sparks.
import * as THREE from 'three';
import { C, TEX } from './things.js';
import { UNIT } from './mesh.js';
const { RawShaderMaterial, GLSL3, Color, Vector2, Vector3, Vector4, Matrix4 } = THREE,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  ease = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
const lin = h => new Color(h),
  C3 = (a, b, t, o) => o.copy(a).lerp(b, t);

/* Shared by everything: how light falls, what colour the air is, and how bright the result is on a screen */
const COMMON = `
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform vec3 cameraPosition; uniform float uTime, uDay, uCave, uWet, uDark; uniform vec3 uSunDir, uSunCol, uSkyCol, uGround, uZenith, uHorizon, uGlow, uCaveCol, uHandCol; uniform vec4 uHand; uniform vec2 uFog;
#ifdef SHADOWS
uniform sampler2DShadow uShadow; uniform mat4 uShadowMat; uniform float uShadowPx;
#endif
float h31(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float cloud2(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < OCT; i++) { s += soft2(p) * a; p = p * 2.03 + 17.; a *= .5; } return s; }
vec3 skyAt(vec3 d) {
  float h = clamp(d.y, 0., 1.), s = max(dot(d, uSunDir), 0.); vec3 c = mix(uHorizon, uZenith, pow(h, .5)); c += uGlow * (pow(s, 5.) * .5 * (1. - h) + pow(s, 40.) * .35); return mix(c, uHorizon * .82, 1. - smoothstep(-.35, 0., d.y));
}
float sunlit(vec3 w, vec3 n, float sky) {
#ifdef SHADOWS
  vec4 s = uShadowMat * vec4(w + n * .09, 1.); vec3 p = s.xyz * .5 + .5; vec2 e = abs(p.xy - .5); float edge = max(e.x, e.y); float open = smoothstep(.72, .97, sky); if (edge > .495 || p.z > 1.) return open; p.z -= .0009; float o = 0.;
  o += texture(uShadow, p + vec3(-.5, -.5, 0) * uShadowPx * 1.5); o += texture(uShadow, p + vec3(.5, -.5, 0) * uShadowPx * 1.5); o += texture(uShadow, p + vec3(-.5, .5, 0) * uShadowPx * 1.5); o += texture(uShadow, p + vec3(.5, .5, 0) * uShadowPx * 1.5);
  return mix(o * .25 * smoothstep(.3, .7, sky), open, smoothstep(.42, .49, edge));
#else
  return smoothstep(.76, .98, sky);
#endif
}
vec3 lit(vec3 a, vec3 n, vec3 w, float sky, float warm, float cool, float ao, float glow) {
  sky = clamp(sky, 0., 1.); warm = max(warm, 0.); cool = max(cool, 0.); // smoothed edges can read just outside a face, and pow of less than zero is not a number
  float s = sky * sky, up = n.y * .5 + .5, eye = 1. - .62 * uDay * s; vec3 l = mix(uGround, uSkyCol, up) * s; float nl = dot(n, uSunDir); l += uDark * vec3(.62, .72, 1.) * (.75 + .25 * up);
  l += vec3(1., .5, .2) * (warm * warm * 1.45 + pow(warm, 7.) * .7) * eye; l += vec3(.2, .66, 1.) * (cool * cool * 1.15 + pow(cool, 7.) * .5) * eye; l *= ao; // lamps look weak in full daylight
  vec3 h = uHand.xyz - w; float d = length(h), k = max(0., 1. - d / max(.01, uHand.w)); l += uHandCol * k * k * (.35 + .65 * max(0., dot(n, h / max(d, .001)))) * mix(ao, 1., .3);
  if (nl > 0.) l += uSunCol * nl * sunlit(w, n, sky) * mix(ao, 1., .45); return a * l + a * glow * 1.7 * eye;
}
vec3 air(vec3 c, vec3 w) { vec3 v = w - cameraPosition; float d = length(v); vec3 f = mix(skyAt(v / max(d, .001)), uCaveCol, uCave); float k = smoothstep(uFog.x, uFog.y, max(length(v.xz), abs(v.y) * .7)); if (uWet > 0.) { f = mix(vec3(.02, .16, .22), vec3(.05, .42, .5), uDay) * (1. - uCave * .7); k = 1. - exp(-d * .075); } return mix(c, f, k); }
vec3 show(vec3 c) { c *= 1.06; c = (c * (2.35 * c + .05)) / (c * (2.2 * c + .62) + .13); c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
`;
const LANDVERT =
  COMMON +
  `
in vec4 position; in vec4 normal; in vec2 uv; in vec4 color; in vec4 light; uniform mat4 modelMatrix, modelViewMatrix, viewMatrix, projectionMatrix; uniform float uWind;
out vec3 vR, vN, vC; out vec2 vUv; out vec4 vL; out float vAo; flat out float vK; flat out int vT;
void main() {
  vec4 w = modelMatrix * vec4(position.xyz / ${UNIT}., 1.); float k = normal.w * 127.; vK = k;
  vec3 sway = vec3(0);
  if (k > 0. && gl_InstanceID == 0) { float a = k * .0011 * uWind, p = uTime * 1.5 + w.x * .55 + w.z * .4; sway.x = (sin(p) + sin(p * 2.3 + w.y) * .4) * a; sway.z = (cos(p * .8 + w.x + sway.x) + sin(p * 1.9) * .4) * a; }
  // Everything is placed from your eyes, not from the middle of the world: a graphics card loses the small digits of big numbers
  vR = w.xyz + sway - cameraPosition; vN = normal.xyz;
#ifdef LOOSE
  vN = normalize(mat3(modelMatrix) * vN);
#endif
  vUv = uv / 256.; vC = pow(color.rgb, vec3(2.2)); vAo = color.a; vL = light; vT = int(position.w + .5);
#ifdef LOOSE
  vR = mat3(modelMatrix) * (position.xyz / ${UNIT}.) + sway + (modelMatrix[3].xyz - cameraPosition);
  gl_Position = projectionMatrix * (modelViewMatrix * vec4(position.xyz / ${UNIT}., 1.) + vec4(mat3(viewMatrix) * sway, 0.));
#else
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * vR, 1.);
#endif
}`;
const LANDFRAG =
  COMMON +
  `
uniform sampler2DArray uMap;
#ifdef LOOSE
uniform vec3 uL;
#endif
in vec3 vR, vN, vC; in vec2 vUv; in vec4 vL; in float vAo; flat in float vK; flat in int vT; out vec4 o;
void main() {
  vec3 vW = vR + cameraPosition;
  vec2 q = vUv; float glow = vL.a; if (vK < -50.) { q.y += uTime * 1.3; q.x += sin(uTime * 7. + vUv.y * 5. + vW.x * 3.) * .08; } else if (vK < -30.) { vec2 c = vUv - .5; float a = uTime * .7 + length(c) * 2.; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * c + .5; } else if (vK < -10.) q += vec2(sin(uTime * .25), cos(uTime * .21)) * .3 + sin(vUv.yx * 3. + uTime * .6) * .05;
  vec4 t = texture(uMap, vec3(q, float(vT)));
#ifdef CUT
  if (t.a < .45) discard; vec3 a = t.rgb * vC * mix(1., 1.45, step(.001, 1. - min(vC.r, min(vC.g, vC.b))));
#else
  vec3 a = mix(t.rgb, t.rgb * vC * 1.75, t.a);
#endif
  a *= .88 + .24 * soft2(vW.xz * .21 + vW.y * .17); vec3 n = normalize(vN);
#ifdef CUT
  if (!gl_FrontFacing && abs(n.y) < .3) n = -n;
#endif
#ifdef BUMP
  float g = dot(t.rgb, vec3(.33)); vec3 dx = dFdx(vR), dy = dFdy(vR); vec3 r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1); vec3 gr = sign(det) * (dFdx(g) * r1 + dFdy(g) * r2); n = normalize((abs(det) + 1e-9) * n - gr * .11);
#endif
  float ao = vAo * vAo; vec3 L3 = vL.rgb;
#ifdef LOOSE
  L3 = uL;
#endif
  vec3 c = lit(a, n, vW, L3.r, L3.g, L3.b, ao, glow * (.8 + .2 * sin(uTime * 2. + vW.x + vW.z)));
  if (uWet > 0. && n.y > .2) { vec2 p = vW.xz * .55; float r = 1. - abs(soft2(p + uTime * .35) + soft2(p * 1.7 - uTime * .3) - 1.); c += c * pow(max(r, 0.), 9.) * 1.4 * vL.r; }
  o = vec4(show(air(c, vW)), 1.);
}`;
const WATERVERT =
  COMMON +
  `
in vec4 position; in vec4 normal; in vec2 uv; in vec4 color; in vec4 light; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; out vec3 vW, vN; out vec4 vC, vL; out float vRun;
void main() { vec4 w = modelMatrix * vec4(position.xyz / ${UNIT}., 1.); vRun = normal.w * 1.27; vN = normal.xyz; if (vN.y > .5) w.y += (sin(w.x * .9 + uTime * 1.3) + sin(w.z * 1.1 - uTime * 1.1)) * .022 - .03; vW = w.xyz; vC = color; vL = light; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (w.xyz - cameraPosition), 1.); }`;
const WATERFRAG =
  COMMON +
  `
in vec3 vW, vN; in vec4 vC, vL; in float vRun; out vec4 o;
float wave(vec2 p) { return soft2(p * 1.1 + uTime * vec2(.5, .3)) + soft2(p * 2.3 - uTime * vec2(.4, .55)) * .5 + soft2(p * 4.9 + uTime * .9) * .2; }
void main() {
  float top = step(.5, vN.y), depth = vC.r; vec2 p = vW.xz - vN.xz * uTime * 3. * vRun; if (top < .5) p = vec2(vW.x + vW.z, vW.y + uTime * 3.5); float e = .12, h = wave(p), hx = wave(p + vec2(e, 0)), hz = wave(p + vec2(0, e)); vec3 n = top > .5 ? normalize(vec3((h - hx) * .55, 1., (h - hz) * .55)) : normalize(vN + vec3(0, (h - .8) * .4, 0));
  vec3 v = normalize(vW - cameraPosition), r = reflect(v, n); r.y = abs(r.y); float f = pow(clamp(1. - dot(-v, n), 0., 1.), 4.) * .8 + .05; float s = vL.r; vec3 deep = mix(vec3(.05, .36, .4), vec3(.012, .1, .2), smoothstep(.1, .95, depth)), a = lit(deep, n, vW, s, vL.g, vL.b, 1., 0.) + deep * .15 * s * uDay;
  vec3 ref = mix(vec3(.02, .03, .05), skyAt(r), s) + vec3(1., .6, .3) * vL.g * vL.g * .4 + vec3(.2, .7, 1.) * vL.b * vL.b * .35; vec3 c = mix(a, ref, f); c += uSunCol * pow(max(0., dot(r, uSunDir)), 220.) * 3. * smoothstep(.8, 1., s);
  float foam = vC.g * smoothstep(.45, 1., vC.g * .75 + h * .42 - .12) + vRun * .5 * smoothstep(.9, 1.3, h); c = mix(c, (uSkyCol + uSunCol * .5) * s * .9 + vec3(1., .6, .3) * vL.g * .4 + vec3(.3, .7, 1.) * vL.b * .3, clamp(foam, 0., .85)); float al = mix(.62, .93, smoothstep(0., .8, depth)); al = mix(al, .97, max(f, foam)); if (top < .5) al = .72; o = vec4(show(air(c, vW)), al);
}`;
const DOMEVERT = `precision highp float; in vec3 position; uniform mat4 modelViewMatrix, projectionMatrix; out vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }`;
const DOMEFRAG =
  COMMON +
  `
in vec3 vD; out vec4 o; uniform vec3 uRingDir; uniform float uStars, uRain;
void main() {
  vec3 d = normalize(vD), c = skyAt(d); float h = d.y, sd = dot(d, uSunDir); if (uCave > .98) { o = vec4(show(uCaveCol), 1.); return; }
  if (uStars > .01 && h > 0.) { vec3 q = d * 150., i = floor(q); float s = h31(i); vec3 f = fract(q) - .5; if (s > .988) c += (.6 + .4 * sin(uTime * (1. + s * 3.) + s * 99.)) * uStars * (1. - smoothstep(0., .28, length(f))) * mix(vec3(.7, .85, 1.), vec3(1., .85, .7), fract(s * 77.)) * smoothstep(0., .25, h);
    float b = cloud2(vec2(atan(d.x, -d.z) * 3. + sin(uTime * .05), uTime * .06)), y = h - .22 - b * .28; float band = exp(-y * y * 60.) + exp(-(y - .16) * (y - .16) * 40.) * .6; float ray = .5 + .5 * soft2(vec2(atan(d.x, -d.z) * 34. + uTime * .2, h * 3.)); c += mix(vec3(.05, .9, .62), vec3(.55, .2, .95), smoothstep(-.05, .28, y)) * band * ray * uStars * .3 * smoothstep(.02, .15, h) * (1. - smoothstep(-.4, .3, d.z)); }
  /* The ringed world that hangs in the north */
  vec3 u = normalize(cross(uRingDir, vec3(.3, 1., .15))), v = cross(u, uRingDir); float rz = dot(d, uRingDir); if (rz > .8) { vec2 p = vec2(dot(d, u), dot(d, v)) / rz; float R = .125, l = length(p); vec2 g = vec2(p.x, p.y / .23); float gl = length(g), haze = .3 + .7 * uStars; float ring = smoothstep(.17, .175, gl) * (1. - smoothstep(.285, .29, gl)) * (.45 + .55 * soft2(vec2(gl * 160., 3.))); bool front = p.y < 0.; vec3 day = vec3(0.);
    if (l < R) { vec3 n = vec3(p / R, sqrt(max(0., 1. - l * l / R / R))); float bands = soft2(vec2(n.y * 9. + sin(n.x * 3.) * .3, 2.)) * .6 + soft2(vec2(n.y * 26., n.x * 1.5)) * .4; vec3 k = mix(vec3(.93, .62, .48), vec3(.98, .86, .7), bands); k = mix(k, vec3(.62, .4, .55), smoothstep(.55, .8, abs(n.y))); float li = clamp(dot(n, normalize(vec3(-.55, .35, .62))) * 1.15 + .08, 0., 1.); day = k * li; c = mix(c, c * .55 + day * .8, haze * (1. - smoothstep(R - .003, R, l))); if (front) c = mix(c, vec3(.95, .82, .72) * .75, ring * haze * .85); } else c = mix(c, vec3(.95, .82, .72) * .75, ring * haze * .8); }
  if (dot(uSunDir, uRingDir) < .9) c += (vec3(1., .9, .7) * smoothstep(.99935, .9996, sd) * 5. + uSunCol * pow(max(sd, 0.), 900.) * .8) * uDay; // at night the light comes from the ringed world, so no second disc
#if OCT > 2
  if (h > .015) { vec2 p = d.xz / (h + .09) * 1.15 + uTime * .006; float n = cloud2(p + cloud2(p * .5 + 9.) * .8), cover = mix(.5, .27, uRain), a = smoothstep(cover, cover + .3, n) * smoothstep(.015, .16, h); float n2 = cloud2(p + uSunDir.xz * .16 + cloud2(p * .5 + 9.) * .8); float li = clamp(.62 + (n - n2) * 2.4, .1, 1.3); vec3 cc = uSunCol * li * .62 + uSkyCol * .75 + uGlow * pow(max(sd, 0.), 6.) * .7; cc = mix(cc, vec3(dot(cc, vec3(.33))) * .55, uRain * .8); c = mix(c, cc, a * .9); }
#endif
  o = vec4(show(c), 1.);
}`;
const SKINVERT =
  COMMON +
  `
in vec3 position, normal; in vec4 color; uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix; out vec3 vW, vN; out vec4 vC; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; vC = vec4(pow(color.rgb, vec3(2.2)), color.a); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const SKINFRAG =
  COMMON +
  `
in vec3 vW, vN; in vec4 vC; uniform vec3 uL; uniform vec4 uFlash; uniform float uGlowK, uFade; out vec4 o; void main() { if (uFade > 0. && h31(floor(vW * 24.)) < uFade) discard; vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 a = mix(vC.rgb, uFlash.rgb, uFlash.a); vec3 c = lit(a, n, vW, uL.r, uL.g, uL.b, .8 + .2 * n.y, vC.a * uGlowK); vec3 v = normalize(cameraPosition - vW); c += (uSkyCol * uL.r * uL.r + vec3(1., .5, .2) * uL.g * .3) * pow(clamp(1. - dot(v, n), 0., 1.), 3.) * .35; o = vec4(show(air(c, vW)), 1.); }`;
const DEPTH = cut =>
  `precision highp float; precision highp sampler2DArray; in vec4 position; in vec4 normal; in vec2 uv; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uTime, uWind; out vec2 vUv; flat out int vT; void main() { vec4 w = modelMatrix * vec4(position.xyz / ${UNIT}., 1.); float k = normal.w * 127.; if (k > 0.) { float a = k * .0011 * uWind, p = uTime * 1.5 + w.x * .55 + w.z * .4; w.x += (sin(p) + sin(p * 2.3 + w.y) * .4) * a; w.z += (cos(p * .8 + w.x) + sin(p * 1.9) * .4) * a; } vUv = uv / 256.; vT = int(position.w + .5); gl_Position = projectionMatrix * viewMatrix * w; }`;
const DEPTHFRAG = cut =>
  `precision highp float; precision highp sampler2DArray; uniform sampler2DArray uMap; in vec2 vUv; flat in int vT; out vec4 o; void main() { ${cut ? 'if (texture(uMap, vec3(vUv, float(vT))).a < .45) discard;' : ''} o = vec4(1.); }`;

export function makeLook(canvas, fx, pixels, size, far) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: fx > 0, powerPreference: 'high-performance' });
  r.setPixelRatio(1);
  r.autoClear = false;
  r.setClearColor(0x000000, 1);
  const sc = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(72, 16 / 9, 0.06, 900);
  cam.rotation.order = 'YXZ';
  sc.matrixWorldAutoUpdate = true;
  sc.add(cam);
  const map = new THREE.DataArrayTexture(pixels, size, size, TEX.length);
  map.format = THREE.RGBAFormat;
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = fx ? THREE.LinearFilter : THREE.NearestFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = fx > 1 ? 4 : 1;
  map.needsUpdate = true;
  const U = {
    uMap: { value: map },
    uTime: { value: 0 },
    uDay: { value: 1 },
    uCave: { value: 0 },
    uWet: { value: 0 },
    uDark: { value: 0.05 },
    uWind: { value: 1 },
    uSunDir: { value: new Vector3(0.4, 0.8, 0.3) },
    uSunCol: { value: new Color() },
    uSkyCol: { value: new Color() },
    uGround: { value: new Color() },
    uZenith: { value: new Color() },
    uHorizon: { value: new Color() },
    uGlow: { value: new Color() },
    uCaveCol: { value: new Color(0x06070d) },
    uHand: { value: new Vector4(0, 0, 0, 0) },
    uHandCol: { value: new Color(1, 0.62, 0.3) },
    uFog: { value: new Vector2(far * 0.62, far * 0.98) },
    uRingDir: { value: new Vector3(-0.35, 0.42, -0.84).normalize() },
    uStars: { value: 0 },
    uRain: { value: 0 },
  };
  const shadows = fx > 1,
    D = { OCT: fx > 1 ? 4 : fx ? 3 : 2 };
  if (shadows) D.SHADOWS = 1;
  const make = (v, f, o = {}, defs = {}, un = {}) =>
    new RawShaderMaterial({ vertexShader: v, fragmentShader: f, glslVersion: GLSL3, uniforms: { ...U, ...un }, defines: { ...D, ...defs }, ...o });
  let rt = null,
    sun = null;
  if (shadows) {
    const px = fx > 2 ? 3072 : 2048;
    rt = new THREE.WebGLRenderTarget(px, px, { depthBuffer: true });
    rt.depthTexture = new THREE.DepthTexture(px, px, THREE.UnsignedIntType);
    rt.depthTexture.compareFunction = THREE.LessEqualCompare;
    rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.LinearFilter;
    sun = new THREE.OrthographicCamera(-64, 64, 64, -64, 1, 320);
    U.uShadow = { value: rt.depthTexture };
    U.uShadowMat = { value: new Matrix4() };
    U.uShadowPx = { value: 1 / px };
    r.setRenderTarget(rt);
    r.clear();
    r.setRenderTarget(null);
  } // ready from the first frame, even where there is no sun to fill it
  const mats = {
    solid: make(LANDVERT, LANDFRAG, {}, fx > 1 ? { BUMP: 1 } : {}),
    cut: make(LANDVERT, LANDFRAG, { side: THREE.DoubleSide }, { CUT: 1 }),
    water: make(WATERVERT, WATERFRAG, { transparent: true, side: THREE.DoubleSide, depthWrite: false }),
  };
  const groups = {
    solid: new THREE.Group(),
    cut: new THREE.Group(),
    water: new THREE.Group(),
    life: new THREE.Group(),
    loose: new THREE.Group(),
    fx: new THREE.Group(),
  };
  groups.water.renderOrder = 2;
  groups.fx.renderOrder = 3;
  for (const g of Object.values(groups)) sc.add(g);
  const dome = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 2),
    make(DOMEVERT, DOMEFRAG, { side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = 1;
  sc.add(dome);

  // Every patch has four corners in the same order, so all shapes can share one list of triangles
  const idx = new Uint16Array(16384 * 6);
  for (let i = 0; i < 16384; i++)
    idx.set(
      [0, 1, 2, 2, 1, 3].map(v => v + i * 4),
      i * 6,
    );
  const index = new THREE.BufferAttribute(idx, 1),
    kinds = ['solid', 'cut', 'water'];
  function geometry(p) {
    const g = new THREE.BufferGeometry(),
      A = (a, n, k) => new THREE.BufferAttribute(a, n, k);
    g.setAttribute('position', A(p.pos, 4, false));
    g.setAttribute('normal', A(p.nor, 4, true));
    g.setAttribute('uv', A(p.uv, 2, false));
    g.setAttribute('color', A(p.col, 4, true));
    g.setAttribute('light', A(p.lit, 4, true));
    g.setIndex(index);
    g.setDrawRange(0, p.n * 6);
    return g;
  }
  function piece(p, cx, cz) {
    const g = geometry(p),
      m = new THREE.Mesh(g, mats[kinds[p.k]]);
    g.boundingSphere = new THREE.Sphere(new Vector3(8, p.s * 16 + 8, 8).multiplyScalar(UNIT), 15 * UNIT);
    m.position.set(cx * C, 0, cz * C);
    m.updateMatrix();
    m.matrixAutoUpdate = false;
    m.matrixWorld.copy(m.matrix);
    m.matrixWorldAutoUpdate = false;
    m.onBeforeRender = () => {};
    groups[kinds[p.k]].add(m);
    m.userData.s = p.s;
    return m;
  }
  function toss(m) {
    m.geometry.setIndex(null);
    m.geometry.dispose();
    m.removeFromParent();
  }
  // The frustum test works on the stored whole numbers, so give each piece a sphere in world units instead
  const FR = new THREE.Frustum(),
    PM = new Matrix4(),
    SP = new THREE.Sphere(new Vector3(), 14.6);
  for (const k of kinds) groups[k].matrixWorldAutoUpdate = false;

  const skin = (o = {}) => {
    const m = make(
      SKINVERT,
      SKINFRAG,
      { side: o.double ? THREE.DoubleSide : THREE.FrontSide },
      {},
      { uL: { value: new Vector3(1, 0, 0) }, uFlash: { value: new Vector4(1, 0.2, 0.15, 0) }, uGlowK: { value: 1 }, uFade: { value: 0 } },
    );
    return m;
  };
  // A block that has come loose: dropped, falling, or in your hand. Set its light with .userData.L
  const loose = parts => {
    const g = new THREE.Group(),
      L = new Vector3(1, 0, 0);
    g.userData.L = L;
    for (const p of parts) {
      const m = new THREE.Mesh(
        geometry(p),
        p.k === 2
          ? mats.water
          : make(LANDVERT, LANDFRAG, p.k ? { side: THREE.DoubleSide } : {}, p.k ? { CUT: 1, LOOSE: 1 } : { LOOSE: 1 }, { uL: { value: L } }),
      );
      m.frustumCulled = false;
      m.position.set(-0.5, -0.5, -0.5);
      g.add(m);
    }
    g.userData.free = () => {
      for (const m of g.children) {
        m.geometry.setIndex(null);
        m.geometry.dispose();
        if (m.material !== mats.water) m.material.dispose();
      }
      g.removeFromParent();
    };
    return g;
  };
  const deepSolid =
      shadows && new RawShaderMaterial({ vertexShader: DEPTH(0), fragmentShader: DEPTHFRAG(0), glslVersion: GLSL3, uniforms: U, colorWrite: false }),
    deepCut =
      shadows &&
      new RawShaderMaterial({
        vertexShader: DEPTH(1),
        fragmentShader: DEPTHFRAG(1),
        glslVersion: GLSL3,
        uniforms: U,
        side: THREE.DoubleSide,
        colorWrite: false,
      }),
    deepLife =
      shadows &&
      new RawShaderMaterial({
        vertexShader:
          'precision highp float; in vec3 position; uniform mat4 modelViewMatrix, projectionMatrix; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'precision highp float; out vec4 o; void main() { o = vec4(1.); }',
        glslVersion: GLSL3,
        colorWrite: false,
      });

  /* Time of day. t runs from 0 at sunrise through 1/4 at noon to 1/2 at sunset. */
  const K = {
      noonZ: lin('#2f7fd0'),
      noonH: lin('#c4e8ee'),
      duskZ: lin('#40377f'),
      duskH: lin('#ff9f6e'),
      nightZ: lin('#070b24'),
      nightH: lin('#1c2a55'),
      sunN: lin('#fff0d2'),
      sunD: lin('#ff9550'),
      moon: lin('#8fa8ff'),
      grey: lin('#8593a0'),
      under: lin('#2a1a4a'),
      underH: lin('#2b1840'),
    },
    T1 = new Color(),
    T2 = new Color(),
    sunNow = new Vector3();
  let sunAge = 9;
  function sky(t, rain, dim, dark, cave) {
    const a = t * Math.PI * 2,
      el = Math.sin(a),
      day = ease(-0.12, 0.22, el),
      dusk = Math.exp(-(el * el) * 14) * (1 - 0.7 * rain);
    U.uDay.value = dim ? 0 : day;
    U.uStars.value = dim ? 0 : ease(0.05, -0.2, el) * (1 - rain);
    U.uRain.value = rain;
    C3(K.nightZ, K.noonZ, day, U.uZenith.value).lerp(K.duskZ, dusk * 0.6);
    C3(K.nightH, K.noonH, day, U.uHorizon.value).lerp(K.duskH, dusk * 0.8);
    T1.copy(K.grey).multiplyScalar(0.12 + day * 0.75);
    U.uZenith.value.lerp(T1, rain * 0.7);
    U.uHorizon.value.lerp(T1, rain * 0.6);
    U.uGlow.value.copy(K.sunD).multiplyScalar(dusk * 1.1);
    const up = el > -0.02;
    sunNow.set(Math.cos(a), Math.max(up ? 0.06 : 0, el), 0.34);
    if (!up) sunNow.copy(U.uRingDir.value);
    sunNow.normalize();
    if (++sunAge > 20 || U.uSunDir.value.dot(sunNow) < 0.995) {
      sunAge = 0;
      U.uSunDir.value.copy(sunNow);
    }
    if (up) C3(K.sunN, K.sunD, dusk, U.uSunCol.value).multiplyScalar(ease(-0.02, 0.25, el) * 2.05 * (1 - rain * 0.75));
    else U.uSunCol.value.copy(K.moon).multiplyScalar(ease(-0.02, -0.2, el) * 0.3 * (1 - rain * 0.6));
    T2.copy(U.uZenith.value).lerp(U.uHorizon.value, 0.55);
    U.uSkyCol.value
      .copy(T2)
      .multiplyScalar(0.95)
      .addScalar(0.012 + day * 0.1);
    U.uGround.value
      .copy(U.uSkyCol.value)
      .multiplyScalar(0.5)
      .lerp(T1.setRGB(0.2, 0.15, 0.1), 0.25 * day);
    U.uDark.value = dark;
    U.uCave.value = cave;
    if (dim) {
      U.uZenith.value.copy(K.under);
      U.uHorizon.value.copy(K.underH);
      U.uCaveCol.value.copy(K.underH);
      U.uCave.value = 1;
      U.uSunCol.value.setScalar(0);
    } else U.uCaveCol.value.setRGB(0.006, 0.008, 0.016);
  }

  /* Shadow map: the land and everything alive, seen from the sun */
  const V1 = new Vector3(),
    Q = new Vector3();
  function shade(at) {
    if (!rt || U.uSunCol.value.r + U.uSunCol.value.b < 0.02) return;
    const d = U.uSunDir.value,
      half = 64,
      px = (half * 2) / rt.width;
    sun.position.copy(at).addScaledVector(d, 150);
    sun.lookAt(at);
    sun.updateMatrixWorld();
    V1.copy(at).applyMatrix4(sun.matrixWorldInverse);
    Q.set(V1.x - Math.round(V1.x / px) * px, V1.y - Math.round(V1.y / px) * px, 0).applyQuaternion(sun.quaternion);
    sun.position.sub(Q); // whole steps only, so edges don't crawl
    const p = at;
    p0.x = Math.floor(p.x / 4) * 4;
    sun.updateMatrixWorld();
    U.uShadowMat.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse);
    r.setRenderTarget(rt);
    r.clear();
    const vis = Object.values(groups).map(g => g.visible),
      dv = dome.visible;
    dome.visible = false;
    cull(sun, 1);
    for (const [k, m] of [
      ['solid', deepSolid],
      ['cut', deepCut],
      ['life', deepLife],
    ]) {
      for (const g of Object.values(groups)) g.visible = g === groups[k];
      sc.overrideMaterial = m;
      r.render(sc, sun);
    }
    sc.overrideMaterial = null;
    Object.values(groups).forEach((g, i) => (g.visible = vis[i]));
    dome.visible = dv;
    r.setRenderTarget(null);
  }
  const p0 = new Vector3();
  // Leaves out every piece that is off screen or that caves hide. A piece's own "reach" flag is set by the game.
  function cull(c) {
    c.updateMatrixWorld();
    PM.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    FR.setFromProjectionMatrix(PM);
    for (const k of kinds)
      for (const m of groups[k].children) {
        SP.center.set(m.position.x + 8, m.userData.s * 16 + 8, m.position.z + 8);
        m.visible = m.userData.reach !== 0 && FR.intersectsSphere(SP);
        m.frustumCulled = false;
      }
  }
  let frame = 0;
  function draw(at, hand) {
    frame++;
    U.uTime.value += 0;
    if (shadows && (fx > 2 || frame % 2)) shade(at);
    cull(cam);
    r.setRenderTarget(null);
    r.clear();
    r.render(sc, cam);
    if (hand) {
      r.clearDepth();
      r.render(hand.sc, hand.cam);
    }
  }
  return {
    r,
    sc,
    cam,
    U,
    mats,
    groups,
    piece,
    geometry,
    toss,
    skin,
    loose,
    sky,
    draw,
    make,
    COMMON,
    map,
    index,
    dome,
    end() {
      r.dispose();
      map.dispose();
      rt?.dispose();
      idx.fill(0);
    },
  };
}

/* Bits of dust, sparks, splashes, leaves and rain. Each is a small square that always faces you. */
export function makeDust(look, max = 700) {
  const g = new THREE.InstancedBufferGeometry(),
    at = new Float32Array(max * 4),
    col = new Float32Array(max * 4),
    pic = new Float32Array(max * 4);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  const A = (n, a) => {
      const b = new THREE.InstancedBufferAttribute(a, 4);
      b.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, b);
      return b;
    },
    a0 = A('at', at),
    a1 = A('tone', col),
    a2 = A('pic', pic),
    list = [];
  g.boundingSphere = new THREE.Sphere(new Vector3(), 1e6);
  const m = new THREE.Mesh(
    g,
    look.make(
      look.COMMON +
        `in vec3 position; in vec4 at, tone, pic; uniform mat4 viewMatrix, projectionMatrix; out vec2 vU; out vec4 vC, vP; out vec3 vW; void main() { vec4 v = vec4(mat3(viewMatrix) * (at.xyz - cameraPosition), 1.); vec2 q = position.xy * at.w; if (pic.w > 1.5) q = vec2(position.x * .017, position.y * .55); v.xy += q; vU = position.xy; vC = tone; vP = pic; vW = at.xyz; gl_Position = projectionMatrix * v; }`,
      look.COMMON +
        `uniform sampler2DArray uMap; in vec2 vU; in vec4 vC, vP; in vec3 vW; out vec4 o; void main() { vec4 c = vec4(pow(max(vC.rgb, 0.), vec3(2.2)), vC.a); if (vP.w < .5) { vec4 t = texture(uMap, vec3(vP.xy + vU * .07, vP.z)); c.rgb *= t.rgb; } else if (vP.w < 1.5) c.a *= 1. - smoothstep(.1, 1., length(vU)); else c.a *= .85 * (1. - smoothstep(.2, 1., abs(vU.y))); o = vec4(show(air(c.rgb, vW)), c.a); }`,
      { transparent: true, depthWrite: false },
    ),
  );
  m.frustumCulled = false;
  look.groups.fx.add(m);
  return {
    list,
    mesh: m,
    // kind: 0 a chip of a block's own texture, 1 a soft glow, 2 a streak of rain
    add(o) {
      if (list.length < max)
        list.push({
          vx: 0,
          vy: 0,
          vz: 0,
          g: 0,
          s: 0.06,
          life: 1,
          r: 1,
          G: 1,
          b: 1,
          a: 1,
          kind: 1,
          l: 0,
          u: Math.random(),
          v: Math.random(),
          drag: 0,
          ...o,
          t: 0,
        });
    },
    burst(x, y, z, l, n, light = 1, c = [1, 1, 1], s = 0.5) {
      for (let i = 0; i < n; i++)
        this.add({
          x: x + (Math.random() - 0.5) * 0.8,
          y: y + (Math.random() - 0.5) * 0.8,
          z: z + (Math.random() - 0.5) * 0.8,
          vx: (Math.random() - 0.5) * 3 * s,
          vy: Math.random() * 3.4 * s + 0.5,
          vz: (Math.random() - 0.5) * 3 * s,
          g: 11,
          s: 0.035 + Math.random() * 0.05,
          life: 0.5 + Math.random() * 0.6,
          kind: 0,
          l,
          r: c[0] * light,
          G: c[1] * light,
          b: c[2] * light,
        });
    },
    tick(d, solid) {
      let n = 0;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.t += d;
        if (p.t > p.life) continue;
        p.vy -= p.g * d;
        const k = 1 - p.drag * d;
        p.vx *= k;
        p.vy *= k;
        p.vz *= k;
        p.x += p.vx * d;
        p.y += p.vy * d;
        p.z += p.vz * d;
        if (p.g > 4 && solid?.(p.x, p.y, p.z)) {
          p.y -= p.vy * d;
          p.vx *= 0.5;
          p.vz *= 0.5;
          p.vy = 0;
          if (p.splash) {
            p.splash(p);
            continue;
          }
        }
        list[n++] = p;
      }
      list.length = n;
      const f = q => (q.t > q.life * 0.6 ? 1 - (q.t - q.life * 0.6) / (q.life * 0.4) : 1);
      for (let i = 0; i < n; i++) {
        const p = list[i],
          j = i * 4,
          e = f(p);
        at[j] = p.x;
        at[j + 1] = p.y;
        at[j + 2] = p.z;
        at[j + 3] = p.s * (p.kind ? 1 : e);
        col[j] = p.r;
        col[j + 1] = p.G;
        col[j + 2] = p.b;
        col[j + 3] = p.a * (p.kind ? e : 1);
        pic[j] = p.u;
        pic[j + 1] = p.v;
        pic[j + 2] = p.l;
        pic[j + 3] = p.kind;
      }
      g.instanceCount = n;
      a0.needsUpdate = a1.needsUpdate = a2.needsUpdate = true;
      m.visible = n > 0;
    },
  };
}
