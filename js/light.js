// How light behaves. A room arrives with its own light already worked out and stored on its surfaces. This file adds everything
// that can change while you play: the PC's shadow and its mirror image on the desk, the glow of its fans, the light of the
// monitor, and how dark it gets inside a case with only a few openings.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c);
/* Shared by every surface, so changing one of these changes the whole scene */
export const U = {
  pcOn: { value: 0 }, pcA: { value: V(-2.15, -.085, -.3) }, pcB: { value: V(2.4, 5.25, 2.1) },   // the case as a box
  pcCol: { value: C('#1c1d1f') },                       // light the outside of the case gives back
  inCol: { value: C('#1c1d1f') },                       // the same for its inside walls
  opn: { value: V(1, .3, .3) },                         // how open the glass side, the front and the top are, 0 to 1
  glow: { value: C(0) },                                // light coming out through the glass
  scrO: { value: V(0, 0, -99) }, scrX: { value: V(1, 0, 0) }, scrY: { value: V(0, 1, 0) }, scrC: { value: C(0) }, scrT: { value: null },   // the monitor: a corner, two edges, average light, picture
  fine: { value: 1 },                                   // 0 on slow machines: skip the costly parts
};

const LIB = /* glsl */`
varying vec3 vWP;
uniform float pcOn, fine; uniform vec3 pcA, pcB, pcCol, inCol, opn, glow, scrO, scrX, scrY, scrC; uniform sampler2D scrT;
// Stored light is kept as its square root, which leaves more steps for the dark corners
vec3 twice(vec3 v){ return v * v; }
// Light from a flat four-sided shape: each edge adds the angle it covers. The result points at the shape, its length says how much of the view it fills.
vec3 edgeV(vec3 a, vec3 b){ float x = dot(a, b), y = abs(x), v = (.8543985 + (.4965155 + .0145206 * y) * y) / (3.417594 + (4.1616724 + y) * y); return cross(a, b) * (x > 0. ? v : .5 * inversesqrt(max(1. - x * x, 1e-7)) - v); }
vec3 rectV(vec3 p, vec3 o, vec3 x, vec3 y){ vec3 a = normalize(o - p), b = normalize(o + x - p), c = normalize(o + x + y - p), d = normalize(o + y - p), F = edgeV(a, b) + edgeV(b, c) + edgeV(c, d) + edgeV(d, a); return dot(F, o + (x + y) * .5 - p) < 0. ? -F : F; }
// The part of it that lies above the surface
float above(vec3 F, vec3 n){ float l = length(F); return max((l * l + dot(F, n)) / (l + 1.), 0.); }
// How much of the view a box fills, seen from outside it
vec3 boxV(vec3 p, vec3 a, vec3 b){ vec3 F = vec3(0.), s = b - a; if (p.x < a.x || p.x > b.x) F += rectV(p, vec3(p.x < a.x ? a.x : b.x, a.y, a.z), vec3(0., s.y, 0.), vec3(0., 0., s.z)); if (p.y < a.y || p.y > b.y) F += rectV(p, vec3(a.x, p.y < a.y ? a.y : b.y, a.z), vec3(s.x, 0., 0.), vec3(0., 0., s.z)); if (p.z < a.z || p.z > b.z) F += rectV(p, vec3(a.x, a.y, p.z < a.z ? a.z : b.z), vec3(s.x, 0., 0.), vec3(0., s.y, 0.)); return F; }
`;
const VARY = 'varying vec3 vWP;\n', WORLD = `
{ vec4 wq = vec4(transformed, 1.);
#ifdef USE_INSTANCING
wq = instanceMatrix * wq;
#endif
vWP = (modelMatrix * wq).xyz; }
`;

/* A surface of the room. light says where its stored light is: 'map' (a picture) or 'point' (in the corners) */
const ROOM = kind => /* glsl */`
vec3 geometryPosition = -vViewPosition, geometryNormal = normal, geometryViewDir = normalize(vViewPosition), geometryClearcoatNormal = vec3(0.), irradiance = vec3(0.), iblIrradiance, radiance = vec3(0.), clearcoatRadiance = vec3(0.);
vec3 flatN = nonPerturbedNormal, wN = inverseTransformDirection(flatN, viewMatrix), E = ${kind === 'map' ? 'twice(texture2D(lightMap, vLightMapUv).rgb) * lightMapIntensity' : 'vLit'};
// Fine bumps still catch the light a little differently from the flat surface
E *= clamp(1. + dot(normal - flatN, normalize(vec3(.35, .8, .5))) * .9, .4, 1.6);
if (pcOn > .5) {
#if NUM_SPOT_LIGHTS > 0
  // Take the lamp's light away where the PC stands in front of it
  ${kind === 'map' ? 'vec3 rest = min(twice(texture2D(restMap, vLightMapUv).rgb) * restTop, E);' : ''}
  IncidentLight d; getSpotLightInfo(spotLights[0], geometryPosition, d); float nl = saturate(dot(flatN, d.direction));
  if (d.visible && nl > 0.) { vec3 key = d.color * nl;
  #if NUM_SPOT_LIGHT_MAPS > 0
    vec3 sc = vSpotLightCoord[0].xyz / vSpotLightCoord[0].w; key *= texture2D(spotLightMap[0], sc.xy).rgb;
  #endif
  #if defined(USE_SHADOWMAP) && NUM_SPOT_LIGHT_SHADOWS > 0
    SpotLightShadow ls = spotLightShadows[0]; float sh = getShadow(spotShadowMap[0], ls.shadowMapSize, ls.shadowIntensity, ls.shadowBias, ls.shadowRadius, vSpotLightCoord[0]); ${kind === 'map' ? 'E = mix(rest, E, sh);   // the same spot with the lamp off' : `// Only where the stored light really has the lamp in it: something in the room may already shade this spot
    vec3 lw = vec3(.3, .6, .1); float has = smoothstep(.72, 1.04, dot(E, lw) / max(dot(key, lw), 1e-4)); E = max(E - key * (1. - sh) * has, E * .1);`}
  #endif
  }
#endif
  if (fine > .5) { vec3 F = boxV(vWP, pcA, pcB); E *= 1. - min(above(F, wN), .97) * (vec3(1.) - pcCol * .8); }
  if (glow.r + glow.g + glow.b > .001) { vec3 s = pcB - pcA; if (vWP.z > pcB.z) E += glow * 3.14159 * above(rectV(vWP, vec3(pcA.x + .15, pcA.y + .15, pcB.z), vec3(s.x - .3, 0., 0.), vec3(0., s.y - .3, 0.)), wN); E += glow * .5 * max(dot(wN, normalize(pcA + s * .5 - vWP)), 0.) / (1. + .12 * dot(vWP - pcA - s * .5, vWP - pcA - s * .5)); }
}
vec3 sn = normalize(cross(scrX, scrY)); if (dot(vWP - scrO, sn) > .0) E += scrC * 3.14159 * above(rectV(vWP, scrO, scrX, scrY), wN);
iblIrradiance = E;
#ifdef USE_ENVMAP
{ float ro = material.roughness; vec3 r = reflect(-geometryViewDir, normal); r = inverseTransformDirection(normalize(mix(r, normal, ro * ro)), viewMatrix); radiance = textureCubeUV(envMap, r, ro).rgb * envMapIntensity;
  if (fine > .5) {
    // The PC and the screen show up in shiny surfaces
    if (pcOn > .5) { vec3 i = 1. / r, t0 = (pcA - vWP) * i, t1 = (pcB - vWP) * i, lo = min(t0, t1), hi = max(t0, t1); float n = max(max(lo.x, lo.y), lo.z), f = min(min(hi.x, hi.y), hi.z), w = .12 + max(n, 0.) * ro * 1.5, h = smoothstep(-w, w * 1.2, f - max(n, 0.)); radiance = mix(radiance, pcCol * E * .22 + glow * .8, h * step(0., f)); }
    float dn = dot(r, sn), t = dn < 0. ? dot(scrO - vWP, sn) / dn : -1.; if (t > 0.) { vec3 q = vWP + r * t - scrO; vec2 e = vec2(dot(q, scrX) / dot(scrX, scrX), dot(q, scrY) / dot(scrY, scrY)), w = (t * ro * .8 + .02) / vec2(length(scrX), length(scrY)); vec2 g = smoothstep(-w, w, e) * smoothstep(-w, w, 1. - e); vec3 p = textureLod(scrT, clamp(e, .01, .99), log2(max(t * ro * 260., 1.))).rgb; radiance = mix(radiance, p * scrW, g.x * g.y); }
  }
}
#endif
`;
export function roomLight(m, light) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { lTop: { value: m.userData.top || 1 }, uvS: { value: m.userData.uv || 0 }, scrW: SCRW, restMap: { value: m.userData.rest || null }, restTop: { value: m.userData.restTop || 0 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VARY}attribute vec4 aLight; uniform float lTop; uniform vec4 uvS; varying vec3 vLit;`)
      // Surfaces without a picture of their own take their grain from where they are in the room
      .replace('#include <uv_vertex>', m.userData.uv ? '#include <uv_vertex>\n{ vec3 wp = (modelMatrix * vec4(position, 1.)).xyz, an = abs(normal); vec2 q = an.x > an.y && an.x > an.z ? wp.zy : an.y > an.z ? wp.xz * vec2(1., -1.) : wp.xy; if (uvS.z > .5) q = q.yx; q = q * uvS.xy;\n#ifdef USE_MAP\nvMapUv = q;\n#endif\n#ifdef USE_NORMALMAP\nvNormalMapUv = q;\n#endif\n#ifdef USE_ROUGHNESSMAP\nvRoughnessMapUv = q;\n#endif\n}' : '#include <uv_vertex>')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${WORLD}${light === 'point' ? 'vLit = aLight.rgb * aLight.rgb * lTop;' : 'vLit = vec3(0.);'}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LIB}varying vec3 vLit; uniform float scrW, restTop; uniform sampler2D restMap;`).replace('#include <lights_fragment_begin>', ROOM(light)).replace('#include <lights_fragment_maps>', '');
  };
  m.customProgramCacheKey = () => 'room' + light + (m.userData.uv ? 1 : 0); return m;
}
export const SCRW = { value: 0 };   // brightness of the picture on the monitor

/* A PC part. Inside the case light only comes in through the openings, and shiny things mirror dark walls with a bright window in them. */
const PART = /* glsl */`
#if defined(USE_ENVMAP) && defined(RE_IndirectDiffuse)
{ vec3 wn = inverseTransformDirection(geometryNormal, viewMatrix), q = vWP + wn * .04, r = inverseTransformDirection(normalize(mix(reflect(-geometryViewDir, geometryNormal), geometryNormal, material.roughness * material.roughness)), viewMatrix);
  vec3 a = pcA + vec3(.03, .03, .0), b = pcB - vec3(.03, .03, .02);
  if (pcOn > .5 && all(greaterThan(q, a)) && all(lessThan(q, b))) {
    vec3 s = b - a, Fz = rectV(q, vec3(a.xy, b.z), vec3(s.x, 0., 0.), vec3(0., s.y, 0.)), I = PI * textureCubeUV(envMap, normalize(Fz + 1e-5), 1.).rgb, E = I * above(Fz, wn) * opn.x;
    if (fine > .5) { vec3 Fx = rectV(q, vec3(b.x, a.y, a.z), vec3(0., s.y, 0.), vec3(0., 0., s.z)), Fy = rectV(q, vec3(a.x, b.y, a.z), vec3(s.x, 0., 0.), vec3(0., 0., s.z)); E += PI * textureCubeUV(envMap, normalize(Fx + vec3(1e-5)), 1.).rgb * above(Fx, wn) * opn.y + PI * textureCubeUV(envMap, normalize(Fy + vec3(1e-5)), 1.).rgb * above(Fy, wn) * opn.z; }
    // Light that has bounced round the inside a few times
    vec3 rho = inCol, amb = I * (.26 * opn.x + .06) * rho / (vec3(1.) - rho * .74); iblIrradiance += (E + amb) * envMapIntensity;
    // Follow the mirror direction to the wall it hits, and look out if that wall is open there
    vec3 t = (mix(a, b, step(0., r)) - q) / (r + vec3(equal(r, vec3(0.))) * 1e-5); float tm = min(min(t.x, t.y), t.z), w = .08 + tm * material.roughness * 1.3; vec3 h = q + r * tm, m = min(h - a, b - h);
    float o = tm == t.z ? step(0., r.z) * opn.x * smoothstep(-w, w, min(m.x, m.y) - .06) : tm == t.x ? step(0., r.x) * opn.y * smoothstep(-w, w, min(m.y, m.z) - .06) : step(0., r.y) * opn.z * smoothstep(-w, w, min(m.x, m.z) - .06);
    vec3 wall = (amb * 1.6 + I * rho * .22 * opn.x) * RECIPROCAL_PI; radiance += mix(wall, textureCubeUV(envMap, r, material.roughness).rgb, o) * envMapIntensity;
  } else { iblIrradiance += getIBLIrradiance(geometryNormal); radiance += textureCubeUV(envMap, r, material.roughness).rgb * envMapIntensity; }
  #ifdef USE_CLEARCOAT
    clearcoatRadiance += getIBLRadiance(geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness);
  #endif
  if (scrC.r + scrC.g + scrC.b > .001) { vec3 sn = normalize(cross(scrX, scrY)); if (dot(vWP - scrO, sn) > 0. && !(pcOn > .5 && all(greaterThan(q, a)) && all(lessThan(q, b)))) iblIrradiance += scrC * PI * above(rectV(vWP, scrO, scrX, scrY), wn); }
}
#endif
`;
const done = new WeakSet();
export function partLight(m) {
  if (!m || done.has(m) || !m.isMeshStandardMaterial) return m; done.add(m); const was = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, R) => { was?.call(m, s, R); Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VARY}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${WORLD}`); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LIB}`).replace('#include <lights_fragment_maps>', PART); };
  m.customProgramCacheKey = () => 'part' + (key.length > 200 ? key.length : key); m.needsUpdate = true; return m;
}
