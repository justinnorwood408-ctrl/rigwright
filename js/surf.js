// Surfaces painted by the graphics card when they are first needed: wood, cloth, carpet, plaster, metal, leather.
// Every one comes with its own bumps and shine, repeats without a seam, and needs no image file.
import * as THREE from 'three';

/* Noise that tiles. per = how many cells fit in one tile. */
const LIB = /* glsl */`
varying vec2 vUv;
uniform vec3 cA, cB, cC;
uniform vec4 k;            // four free numbers, different for each surface
uniform float seed, px;    // px = size of one pixel
uniform sampler2D src;

uvec2 pcg(uvec2 v){ v = v * 1664525u + 1013904223u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; return v; }
vec2 h2(vec2 p){ return vec2(pcg(uvec2(ivec2(p) + 4096) + uvec2(uint(seed) * 97u, uint(seed) * 31u)) >> 8u) / 16777215.; }
float h1(vec2 p){ return h2(p).x; }
float vn(vec2 p, vec2 per){ vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6. - 15.) + 10.); vec2 a = mod(i, per), b = mod(i + 1., per); return mix(mix(h1(a), h1(vec2(b.x, a.y)), f.x), mix(h1(vec2(a.x, b.y)), h1(b), f.x), f.y); }
float fbm(vec2 p, vec2 per){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p, per); p *= 2.; per *= 2.; a *= .5; } return s / .97; }
float fbm3(vec2 p, vec2 per){ return (vn(p, per) * .57 + vn(p * 2., per * 2.) * .29 + vn(p * 4., per * 4.) * .14); }
// Nearest cell: x = distance, y = distance to the edge between two cells, z = the cell's own random number
vec3 cell(vec2 p, vec2 per, float jit){ vec2 i = floor(p), f = p - i; float a = 9., b = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = mod(i + g, per), o = .5 + (h2(c) - .5) * jit; float d = length(g + o - f); if (d < a) { b = a; a = d; id = h1(c + 17.); } else if (d < b) b = d; } return vec3(a, b - a, id); }
struct Surf { vec3 col; float h, rough, metal; };
`;

const SURF = {
  /* Long boards, grain along x. k = boards across the tile, boards along it, gap width, how strong the grain is */
  boards: `Surf surf(vec2 uv){ Surf s; float N = k.x, row = floor(uv.y * N), fy = fract(uv.y * N); float sh = h1(vec2(row, 3.)), M = k.y, X = uv.x * M + sh * M, col = floor(X), fx = X - col; vec2 id = vec2(mod(col, M), row); vec2 r = h2(id + 40.), r2 = h2(id + 90.);
    vec2 p = vec2(uv.x * 4. + r.x * 37., fy * 1. + r.y * 53.); vec2 per = vec2(4096.);
    // Grain lines are the contour lines of a stretched noise, so they close round into the arches real boards have
    float base = fbm3(vec2(p.x * 1.1, p.y * 1.9 + r2.x * 9.), per); vec2 kc = vec2(.2 + r.x * .6, .25 + r.y * .5); float kn = step(.62, r2.y) * exp(-dot((vec2(fx, fy) - kc) * vec2(26. / M, 7.), (vec2(fx, fy) - kc) * vec2(26. / M, 7.)));
    float f = base * 1.25 + kn * .55 + fy * (r.x - .5) * .5; float ring = abs(fract(f * (9. + r2.x * 5.)) - .5) * 2.; ring = smoothstep(.05, .95, ring);
    float fine = vn(vec2(p.x * 9., p.y * 150.), per) * .6 + vn(vec2(p.x * 22., p.y * 330.), per) * .4; float pore = smoothstep(.66, .92, vn(vec2(p.x * 16., p.y * 210.), per)) * (.35 + .65 * ring);
    float v = .5 + (ring - .5) * .5 * k.w + (fine - .5) * .55 * k.w; s.col = mix(cA, cB, clamp(v, 0., 1.)); s.col *= .86 + r2.x * .3; s.col = mix(s.col, s.col * vec3(1.06, .97, .88), r.y); s.col *= 1. - pore * .34 * k.w; s.col = mix(s.col, cC, clamp(kn * 1.5 - .35, 0., 1.) * .85);
    float gy = min(fy, 1. - fy) / N, gx = min(fx, 1. - fx) / M; float gap = smoothstep(0., k.z, gy) * smoothstep(0., k.z, gx); s.col *= mix(.22, 1., gap);
    s.h = gap * .9 + ring * .05 * k.w - pore * .22 * k.w + fine * .06; s.rough = .42 + (1. - ring) * .1 + pore * .25 + (fine - .5) * .16; s.metal = 0.; return s; }`,

  /* One solid slab made of glued staves, for a table top. k = staves, -, -, grain */
  slab: `Surf surf(vec2 uv){ Surf s; float N = k.x, row = floor(uv.y * N), fy = fract(uv.y * N), TAU = 6.2831853; vec2 r = h2(vec2(row, 7.)), r2 = h2(vec2(row, 19.)); vec2 per = vec2(4096.), p = vec2(uv.x * 7. + r.x * 91., fy + r.y * 63.);
    // Each stave is a flat cut through a round log. Rings are how far a point is from the heart of the log, which wanders along the board.
    float x = uv.x * TAU, wave = sin(x + r.x * TAU) * .5 + sin(x * 2. + r.y * TAU) * .3 + sin(x * 3. + r2.x * TAU) * .16, heart = .5 + (r2.y - .5) * 1.5 + sin(x + r2.x * TAU) * .05, deep = .2 + r.y * .25 + wave * .17;
    float warp = fbm3(vec2(p.x * .55, p.y * 3.2), per) - .5, fuzz = fbm(vec2(p.x * 2.4, p.y * 26.), per) - .5; vec2 kd = vec2((fract(uv.x - r.x + .5) - .5) * 26., (fy - .3 - r2.x * .4) * 6.); float kn = step(.62, r2.y) * exp(-dot(kd, kd));
    float d = length(vec2(fy - heart, deep)) + warp * .11 + fuzz * .012 + kn * .16, q = d * 30., id = floor(q), t = fract(q), one = h2(vec2(id, row + 3.)).x;
    float late = smoothstep(.15, .86, t) * (1. - smoothstep(.9, 1., t)), broad = fbm(vec2(p.x * .35, p.y * 1.6 + 8.), per), fine = vn(vec2(p.x * 7., p.y * 130.), per) * .55 + vn(vec2(p.x * 19., p.y * 290.), per) * .45;
    float pore = smoothstep(.72, .94, vn(vec2(p.x * 11., p.y * 250.), per)) * (.45 + late * .75);
    float v = .56 - late * (.16 + one * .2) * k.w + (one - .5) * .13 * k.w + (fine - .5) * .3 * k.w + (broad - .5) * .75; s.col = mix(cA, cB, clamp(v, 0., 1.)); s.col *= .84 + r2.x * .3; s.col *= 1. - pore * .34 * k.w; s.col = mix(s.col, cC, clamp(kn * 1.7 - .5, 0., 1.) * .8);
    float seam = smoothstep(0., .0012, min(fy, 1. - fy) / N); s.col *= mix(.66, 1., seam); s.h = seam * .3 - late * .03 - pore * .16 + fine * .05; s.rough = .36 + late * .05 + pore * .28 + (broad - .5) * .14; s.metal = 0.; return s; }`,

  /* Cut-pile carpet. k = tufts across the tile, colour mix, -, - */
  carpet: `Surf surf(vec2 uv){ Surf s; vec2 per = vec2(k.x), w = vec2(vn(uv * 24., vec2(24.)), vn(uv * 24. + 9., vec2(24.))) - .5; vec3 a = cell(uv * k.x + w * 1.4, per, .95), b = cell(uv * k.x * 2. + 5.5, per * 2., 1.); float big = fbm(uv * 5., vec2(5.)), t = 1. - a.x * 1.05;
    s.h = t * .8 + (1. - b.x) * .5 + big * .5; float v = .36 + t * .5 + (a.z - .5) * .4 * k.y + (big - .5) * .55 + (b.z - .5) * .22; s.col = mix(cA, cB, clamp(v, 0., 1.)); s.rough = 1.; s.metal = 0.; return s; }`,

  /* Wall paint laid on with a roller. k = strength, blotches, -, - */
  paint: `Surf surf(vec2 uv){ Surf s; float a = fbm(uv * 90., vec2(90.)), b = fbm(uv * 4., vec2(4.)), c = vn(uv * 260., vec2(260.)); s.h = (a * .8 + c * .2) * k.x; s.col = cA * (1. + (b - .5) * .1 * k.y + (a - .5) * .035); s.rough = .86 + (a - .5) * .12; s.metal = 0.; return s; }`,

  /* Rough plaster or concrete with pits. k = pits, stains */
  concrete: `Surf surf(vec2 uv){ Surf s; float a = fbm(uv * 7., vec2(7.)), b = fbm(uv * 40. + 3., vec2(40.)), c = vn(uv * 300., vec2(300.)); vec3 p = cell(uv * 46., vec2(46.), 1.); float pit = smoothstep(.2, .05, p.x) * step(.7, p.z) * k.x; s.h = b * .5 + c * .12 - pit * 1.2 + a * .3; s.col = mix(cA, cB, clamp(.5 + (a - .5) * 1.7 * k.y + (b - .5) * .6, 0., 1.)) * (1. - pit * .5) * (.95 + c * .1); s.rough = .88 - a * .14; s.metal = 0.; return s; }`,

  /* Woven desk mat. k = threads across the tile, contrast */
  weave: `Surf surf(vec2 uv){ Surf s; vec2 q = uv * k.x, i = floor(q), f = fract(q) - .5; float over = mod(i.x + i.y, 2.), r = h1(mod(i, vec2(k.x))); float t = over > .5 ? (1. - f.y * f.y * 3.4) * (1. - f.x * f.x * 1.2) : (1. - f.x * f.x * 3.4) * (1. - f.y * f.y * 1.2); float b = fbm(uv * 6., vec2(6.)), n = vn(uv * k.x * 3., vec2(k.x * 3.)); s.h = t + n * .25; s.col = mix(cA, cB, clamp(t * .75 + (r - .5) * k.y + (n - .5) * .25 + (b - .5) * .2, 0., 1.)); s.rough = .92 - t * .06; s.metal = 0.; return s; }`,

  /* Felt: short fibres lying every way */
  felt: `Surf surf(vec2 uv){ Surf s; float v = 0., w = 0.; for (int i = 0; i < 6; i++) { float a = float(i) * .5236 + .3, c = cos(a), d = sin(a); vec2 q = mat2(c, -d, d, c) * uv; float n = vn(vec2(q.x * 46., q.y * 520.) + float(i) * 13., vec2(4096.)); n = smoothstep(.55, .95, n); v = max(v, n); w += n; } float b = fbm(uv * 7., vec2(7.)), g = vn(uv * 420., vec2(420.)); s.h = w * .3 + g * .3; s.col = mix(cA, cB, clamp(v * .62 + (g - .5) * .5 + (b - .5) * .5 + .18, 0., 1.)); s.rough = 1.; s.metal = 0.; return s; }`,

  /* Brushed metal, streaks along x. k = streaks */
  brushed: `Surf surf(vec2 uv){ Surf s; float a = vn(vec2(uv.x * 5., uv.y * 420.), vec2(5., 420.)), b = vn(vec2(uv.x * 14. + 3., uv.y * 900.), vec2(14., 900.)), c = fbm(vec2(uv.x * 3., uv.y * 12.), vec2(3., 12.)); s.h = a * .5 + b * .5; float v = a * .55 + b * .45; s.col = vec3(.95 + (v - .5) * .1 + (c - .5) * .05); s.rough = clamp(.5 + (v - .5) * .34 + (c - .5) * .16, .1, 1.); s.metal = 1.; return s; }`,

  /* Powder coat and moulded plastic: a fine orange peel. k = grains, how round they are */
  grain: `Surf surf(vec2 uv){ Surf s; vec3 a = cell(uv * k.x, vec2(k.x), 1.); float n = vn(uv * k.x * 2.3, vec2(floor(k.x * 2.3))), b = fbm(uv * 9., vec2(9.)); s.h = (1. - a.x) * k.y + n * (1. - k.y); s.col = vec3(.965 + n * .035); s.rough = clamp(.5 + (n - .5) * .22 + (b - .5) * .05, 0., 1.); s.metal = 1.; return s; }`,

  /* Leather: creased cells. */
  leather: `Surf surf(vec2 uv){ Surf s; vec2 w = vec2(vn(uv * 60., vec2(60.)), vn(uv * 60. + 7., vec2(60.))) - .5; vec3 a = cell(uv * 78. + w * .7, vec2(78.), .9), b = cell(uv * 200., vec2(200.), 1.); float e = smoothstep(.0, .22, a.y), f = fbm(uv * 6., vec2(6.)); s.h = e * .9 + (1. - b.x) * .16; s.col = mix(cA, cB, clamp(e * .7 + (a.z - .5) * .25 + (f - .5) * .4, 0., 1.)); s.rough = .46 + (1. - e) * .3 + (f - .5) * .16; s.metal = 0.; return s; }`,

  /* Knitted mesh for chair backs: holes come out as low height */
  knit: `Surf surf(vec2 uv){ Surf s; vec2 q = uv * vec2(k.x, k.x * .8); q.x += mod(floor(q.y), 2.) * .5; vec2 f = fract(q) - .5; float d = length(f * vec2(1., 1.25)), n = vn(uv * k.x * 4., vec2(k.x * 4.)); s.h = smoothstep(.2, .36, d); s.col = mix(cA, cB, s.h * (.75 + n * .35)); s.rough = .9; s.metal = 0.; return s; }`,

  /* Radiator fins or any fine corrugation along x. k = waves */
  fins: `Surf surf(vec2 uv){ Surf s; float a = uv.x * k.x, f = abs(fract(a) - .5) * 2., row = fract(uv.y * k.y), z = abs(fract(uv.y * k.y * 1. + (fract(a) < .5 ? fract(a) * 2. : 2. - fract(a) * 2.)) - .5) * 2.; float tube = smoothstep(.0, .12, min(row, 1. - row)), l = smoothstep(.62, .92, z); s.h = tube * .6 + l; s.col = mix(cA, cB, l * tube) ; s.rough = .42; s.metal = 1.; return s; }`,

  /* Anything drawn on a canvas, used as a height map. The colour is passed through. */
  canvas: `Surf surf(vec2 uv){ Surf s; vec4 t = texture2D(src, uv); s.col = t.rgb; s.h = dot(t.rgb, vec3(.333)); s.rough = k.x; s.metal = 0.; return s; }`,
};

const OUT = {
  map: 'gl_FragColor = vec4(max(surf(vUv).col, 0.), 1.);',
  // The slope of the height, turned into a direction
  normal: 'float e = px * 1.; float x = surf(vUv + vec2(e, 0.)).h - surf(vUv - vec2(e, 0.)).h, y = surf(vUv + vec2(0., e)).h - surf(vUv - vec2(0., e)).h; gl_FragColor = vec4(normalize(vec3(-x * bump, -y * bump / asp, 1.)) * .5 + .5, 1.);',
  orm: 'Surf s = surf(vUv); gl_FragColor = vec4(1., clamp(s.rough, 0., 1.), s.metal, 1.);',
};

let R, quad, cam, size = 1024, aniso = 8;
export function start(renderer, max) {
  R = renderer; size = max; aniso = Math.min(8, R.capabilities.getMaxAnisotropy());
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
}
const made = {}, C = c => new THREE.Color(c);
function pass(kind, which, o) {
  const w = Math.min(o.size || 1024, size), h = Math.round(w * (o.asp || 1)), rt = new THREE.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso, colorSpace: which === 'map' ? THREE.SRGBColorSpace : THREE.NoColorSpace });
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { cA: { value: C(o.a || '#888') }, cB: { value: C(o.b || o.a || '#ccc') }, cC: { value: C(o.c || '#333') }, k: { value: new THREE.Vector4(...(o.k || [1, 1, 1, 1])) }, seed: { value: o.seed || 1 }, px: { value: 1 / w }, bump: { value: o.bump ?? 1 }, asp: { value: o.asp || 1 }, src: { value: o.src || null } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `${LIB}uniform float bump, asp;\n${SURF[kind]}\nvoid main(){ ${OUT[which]} }` });
  quad.material = m; const was = R.getRenderTarget(), au = R.shadowMap.autoUpdate, nu = R.shadowMap.needsUpdate; R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = false; R.setRenderTarget(rt); R.render(quad, cam); R.setRenderTarget(was); R.shadowMap.autoUpdate = au; R.shadowMap.needsUpdate = nu; m.dispose();
  return rt.texture;
}
/* surf('boards', { a, b, c: colours, k: numbers, bump, size, asp }) gives { map, normalMap, roughnessMap }, painted once */
export function surf(kind, o = {}) {
  const key = kind + JSON.stringify({ ...o, src: o.src?.uuid, only: 0 }); const g = made[key] ??= {}; const want = o.only || ['map', 'normal', 'orm'];
  for (const w of want) g[w] ??= pass(kind, w, o);
  return g;
}
/* The same painted picture at another scale. The copy points at the original on the graphics card, so it costs nothing. */
export function rep(t, x, y = x, rot = 0) {
  const q = t.clone(); q.repeat.set(x, y); q.rotation = rot; q.isRenderTargetTexture = true; R.properties.get(q).__webglTexture = R.properties.get(t).__webglTexture; return q;
}
/* A ready-made material: rx and ry say how often the surface repeats. nrm = how deep the bumps look */
export function mat(kind, o, rx, ry, more = {}) {
  const s = surf(kind, o), n = o.nrm ?? .6;
  return new THREE.MeshStandardMaterial({ map: rep(s.map, rx, ry), normalMap: rep(s.normal, rx, ry), normalScale: new THREE.Vector2(n, n), roughnessMap: rep(s.orm, rx, ry), roughness: 1, metalness: 0, ...more });
}
