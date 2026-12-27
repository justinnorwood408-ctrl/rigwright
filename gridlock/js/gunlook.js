// The guns' surface: one material for all of them. Each model brings a small picture with baked shade (red) and edges (green);
// the fine detail (grain, scratches, smudges, wood) is worked out here from one shared tile, so it stays sharp up close.
import { THREE, MeshoptDecoder } from '../vendor/three.bundle.js';
import { fetchBytes } from './assets.js';

let tile;
function detail() {
  if (tile) return tile; const n = 512, c = document.createElement('canvas'); c.width = c.height = n; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const layer = draw => { const x = c.getContext('2d', { willReadFrequently: true }); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.fillStyle = '#808080'; x.fillRect(0, 0, n, n); draw(x); return x.getImageData(0, 0, n, n).data; };
  const wrap = (x, X, Y, R, f) => { for (const i of [-n, 0, n]) for (const j of [-n, 0, n]) if (X + i > -R && X + i < n + R && Y + j > -R && Y + j < n + R) f(X + i, Y + j); };
  const grain = layer(x => { const d = x.getImageData(0, 0, n, n); for (let i = 0; i < d.data.length; i += 4) d.data[i] = d.data[i + 1] = d.data[i + 2] = 128 + (r() + r() - 1) * 105; x.putImageData(d, 0, 0); x.globalAlpha = 0.4; x.filter = 'blur(1px)'; x.drawImage(c, 0, 0); x.filter = 'none'; });
  const smudge = layer(x => { for (let i = 0; i < 420; i++) { const R = 12 + r() * 70, v = r() < 0.5 ? 0 : 255, a = 0.03 + r() * 0.08; wrap(x, r() * n, r() * n, R, (X, Y) => { const g = x.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, `rgba(${v},${v},${v},${a})`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); x.fillStyle = g; x.fillRect(X - R, Y - R, R * 2, R * 2); }); } });
  const scratch = layer(x => { x.fillStyle = '#000'; x.fillRect(0, 0, n, n); for (let i = 0; i < 260; i++) { const a = r() * 6.28, L = 6 + r() ** 3 * 150, b = 60 + r() * 195; x.strokeStyle = `rgba(${b},${b},${b},${0.25 + r() * 0.7})`; x.lineWidth = 0.5 + r() * 0.8; wrap(x, r() * n, r() * n, L, (X, Y) => { x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + Math.cos(a) * L * 0.5 + 3, Y + Math.sin(a) * L * 0.5, X + Math.cos(a) * L, Y + Math.sin(a) * L); x.stroke(); }); } for (let i = 0; i < 500; i++) { const b = r() * 255 | 0; x.fillStyle = `rgb(${b},${b},${b})`; x.fillRect(r() * n, r() * n, 1 + r() * 2, 1 + r() * 1.5); } });
  const wood = layer(x => { for (let i = 0; i < 420; i++) { const y = r() * n, v = r() < 0.62 ? 0 : 255, k = 2 + r() * 9, p = r() * 6.28; x.strokeStyle = `rgba(${v},${v},${v},${0.08 + r() * 0.3})`; x.lineWidth = 0.5 + r() ** 2 * 5; for (const o of [-n, 0, n]) { x.beginPath(); for (let q = 0; q <= n; q += 16) x.lineTo(q, y + o + Math.sin(q / n * 6.283 + p) * k + Math.sin(q / n * 12.566 + p * 2) * k * 0.4); x.stroke(); } } });
  const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = grain[i * 4]; d[i * 4 + 1] = smudge[i * 4]; d[i * 4 + 2] = scratch[i * 4]; d[i * 4 + 3] = wood[i * 4]; }
  tile = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.generateMipmaps = true; tile.minFilter = THREE.LinearMipmapLinearFilter; tile.magFilter = THREE.LinearFilter; tile.anisotropy = 8; tile.needsUpdate = true; return tile;
}

/** `look` is the gun's baked picture. */
export function gunMaterial(look) {
  const m = new THREE.MeshStandardMaterial({ color: '#fff', metalness: 0, roughness: 1 }); m.name = 'gun';
  m.onBeforeCompile = s => {
    s.uniforms.uLook = { value: look }; s.uniforms.uTile = { value: detail() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCol; attribute vec4 aSurf; attribute vec2 aUv; varying vec3 gC, gP, gN; varying vec4 gS; varying vec2 gU;').replace('#include <begin_vertex>', '#include <begin_vertex>\ngC = aCol; gS = aSurf; gU = aUv; gP = position; gN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uLook, uTile; varying vec3 gC, gP, gN; varying vec4 gS; varying vec2 gU; float gAO, gH, gR, gM;
vec2 gBump(float h, float k) { return vec2(dFdx(h), dFdy(h)) * k; }`)
      .replace('#include <color_fragment>', `
{ vec3 an = abs(gN); vec2 st = an.x > an.y && an.x > an.z ? gP.zy : an.y > an.z ? gP.zx : gP.xy; vec2 lk = texture2D(uLook, gU).rg; gAO = lk.r; float edge = lk.g, kind = floor(gS.w * 8.0 + 0.5);
  vec4 t1 = texture2D(uTile, st * 34.0), t2 = texture2D(uTile, st.yx * 9.0 + 0.37), t3 = texture2D(uTile, st * 3.3 + 0.13); float grain = t1.r - 0.5, smud = t3.g * 0.6 + t2.g * 0.4 - 0.5, scr = t2.b; vec3 c = gC; gM = gS.x; gR = gS.y; float wear = gS.z; gH = 0.0;
  float worn = smoothstep(0.42, 0.62, edge * 1.05 + (t2.g - 0.5) * 0.9 + grain * 0.5 + (scr - 0.3) * 0.28 - (1.0 - wear) * 0.42) * step(0.08, edge) * smoothstep(0.3, 0.7, gAO); float sc = smoothstep(0.55, 0.95, scr) * wear * 0.55;
  if (kind < 0.5) { c *= 1.0 + smud * 0.5 + grain * 0.22; gR += smud * 0.34 + grain * 0.1; gH = grain * 0.5; float k = clamp(worn * 0.8 + sc * 0.35, 0.0, 1.0); c = mix(c, vec3(0.36, 0.355, 0.35), k); gR = mix(gR, 0.3 + smud * 0.2, k); gM = mix(gM, 1.0, k); }
  else if (kind < 1.5) { c *= 1.0 + smud * 0.35 + grain * 0.25; gR += smud * 0.3; gH = grain * 1.6; float k = clamp(worn * 0.35 + sc * 0.28, 0.0, 1.0); c = mix(c, c * 2.1 + 0.03, k); gR = mix(gR, 0.46, worn * 0.6); }
  else if (kind < 2.5) { float w = texture2D(uTile, vec2(gP.z * 2.6, (abs(gN.x) > 0.5 ? gP.y : gP.x) * 9.0 + gP.z * 0.5)).a - 0.5, w2 = texture2D(uTile, vec2(gP.z * 6.0 + 0.3, (gP.y + gP.x) * 26.0)).a - 0.5; c *= 1.0 + w * 1.5 + w2 * 0.6; c = mix(c, c * vec3(0.55, 0.45, 0.4), smoothstep(0.05, 0.4, -smud)); gR += w * 0.25 + smud * 0.3; gH = w2 * 1.2; c = mix(c, vec3(0.42, 0.25, 0.12), worn * 0.55 + sc * 0.22); gR = mix(gR, 0.7, worn * 0.6); }
  else if (kind < 3.5) { float br = texture2D(uTile, vec2(gP.z * 1.6, st.y * 60.0)).r - 0.5; c *= 1.0 + br * 0.22 + smud * 0.3; gR += br * 0.22 + smud * 0.24 + sc * 0.2; gH = br * 0.3; }
  else if (kind < 4.5) { c *= 1.0 + smud * 0.4; gR += grain * 0.1; gH = grain * 2.0; c += worn * 0.02; }
  else if (kind > 5.5) { c = mix(c, vec3(0.03), smoothstep(0.55, 0.3, t2.g + grain * 0.4)); }
  float dirt = smoothstep(0.75, 0.2, gAO) * (kind > 4.5 && kind < 5.5 ? 0.0 : 1.0); c = mix(c, vec3(0.055, 0.045, 0.035), dirt * 0.38); gR = mix(gR, 0.85, dirt * 0.6); gM *= 1.0 - dirt * 0.5; diffuseColor.rgb = c * mix(0.5, 1.0, gAO); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gR, 0.06, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(gM, 0.0, 1.0);')
      .replace('#include <normal_fragment_maps>', `{ vec3 sp = -vViewPosition, sx = dFdx(sp), sy = dFdy(sp), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec2 d = clamp(gBump(gH, 0.00012), -0.0002, 0.0002); normal = normalize(abs(det) * normal - sign(det) * (d.x * r1 + d.y * r2)); }`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO * gAO; reflectedLight.directSpecular *= mix(0.35, 1.0, gAO);');
  }; m.customProgramCacheKey = () => 'gun'; return m;
}

/** Guns that come with their own painted pictures: `look` is the colour, `bump` holds the fine shape (red, green) and what is bare metal (blue). */
export function paintedMaterial(look, bump) {
  const m = new THREE.MeshStandardMaterial({ map: look, normalMap: bump, metalness: 1, roughness: 1 }); m.name = 'gun'; m.normalScale.set(1, -1);
  m.onBeforeCompile = s => {
    s.uniforms.uTile = { value: detail() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aShade; varying vec3 gP, gN; varying vec2 gA;').replace('#include <begin_vertex>', '#include <begin_vertex>\ngA = aShade; gP = position; gN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uTile; varying vec3 gP, gN; varying vec2 gA; float gAO, gR, gM;')
      .replace('#include <map_fragment>', `#include <map_fragment>
{ vec3 an = abs(gN); vec2 st = an.x > an.y && an.x > an.z ? gP.zy : an.y > an.z ? gP.zx : gP.xy; vec4 t1 = texture2D(uTile, st * 34.0), t2 = texture2D(uTile, st.yx * 9.0 + 0.37), t3 = texture2D(uTile, st * 3.3 + 0.13); float grain = t1.r - 0.5, smud = t3.g * 0.6 + t2.g * 0.4 - 0.5;
  gAO = gA.x; gM = smoothstep(0.1, 0.75, texture2D(normalMap, vNormalMapUv).b); float glass = step(0.5, gA.y), dirt = smoothstep(0.75, 0.2, gAO) * (1.0 - glass);
  gR = mix(0.6, 0.36, gM) + (smud * 0.36 + grain * 0.12) * (1.0 - glass); diffuseColor.rgb *= 1.0 + (smud * 0.32 + grain * 0.2) * (1.0 - glass); gR = mix(gR, 0.05, glass); gM = mix(gM, 0.25, glass);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.042, 0.033), dirt * 0.3) * mix(0.55, 1.0, gAO); gR = mix(gR, 0.85, dirt * 0.5); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gR, step(0.5, gA.y) > 0.5 ? 0.05 : 0.3, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(gM, 0.0, 1.0);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO * gAO; reflectedLight.directSpecular *= mix(0.35, 1.0, gAO);');
  }; m.customProgramCacheKey = () => 'gun2'; return m;
}

const bytes = s => { const r = atob(s), o = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; };
/** The guns with painted pictures. */
export const PAINTED = ['aug', 'xm2010', 'xm250', 'negev', 'gustaf', 'drone'];
/** Unpack assets/guns/<id>: { info, lods: [{ geo, parts }], look }. */
export async function loadGun(id, MATS, onBytes, max = 1024) {
  await MeshoptDecoder.ready; const base = `assets/guns/${id}/`, tex = PAINTED.includes(id), [j, w, w2] = await Promise.all([fetchBytes(base + 'model.json', onBytes), fetchBytes(base + 'map.webp', onBytes), tex && fetchBytes(base + 'bump.webp', onBytes)]), D = JSON.parse(new TextDecoder().decode(j)), list = Object.values(MATS), col = list.map(m => new THREE.Color(m[0]).toArray());
  const pic = async (w, srgb) => { const o = { colorSpaceConversion: 'none' }, blob = new Blob([w], { type: 'image/webp' }); let img = await createImageBitmap(blob, o); if (max < 1024) { const W = img.width >> 1, H = img.height >> 1; img.close(); img = await createImageBitmap(blob, { ...o, resizeWidth: W, resizeHeight: H, resizeQuality: 'high' }); } const t = new THREE.Texture(img); t.flipY = false; t.anisotropy = tex ? 8 : 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const look = await pic(w, tex), bump = tex ? await pic(w2) : null;
  const lods = D.lods.map(L => {
    const V = new Uint8Array(L.n * 16), I = new Uint8Array(L.ni * 4); MeshoptDecoder.decodeVertexBuffer(V, L.n, 16, bytes(L.v)); MeshoptDecoder.decodeIndexBuffer(I, L.ni, 4, bytes(L.i)); const u = new Uint16Array(V.buffer), n = L.n, P = new Float32Array(n * 3), N = new Int8Array(n * 4), U = new Uint16Array(n * 2), C = new Float32Array(n * 3), S = new Uint8Array(n * 4);
    if (tex) for (let i = 0; i < n; i++) { const o = i * 8; for (let k = 0; k < 3; k++) { P[i * 3 + k] = u[o + k] / 65535 * D.scale + D.off[k]; N[i * 4 + k] = V[i * 16 + 8 + k]; } U[i * 2] = u[o + 6]; U[i * 2 + 1] = u[o + 7]; S[i * 4] = u[o + 3] & 255; S[i * 4 + 1] = u[o + 3] >> 8 ? 255 : 0; }
    else for (let i = 0; i < n; i++) { const o = i * 8, m = u[o + 3], M = list[m]; for (let k = 0; k < 3; k++) { P[i * 3 + k] = u[o + k] / 65535 * D.scale + D.off[k]; N[i * 4 + k] = V[i * 16 + 8 + k]; C[i * 3 + k] = col[m][k]; } U[i * 2] = u[o + 6]; U[i * 2 + 1] = u[o + 7]; S[i * 4] = M[1] * 255; S[i * 4 + 1] = M[2] * 255; S[i * 4 + 2] = M[3] * 255; S[i * 4 + 3] = M[4] / 8 * 255; }
    const A = tex ? { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(N, 4, true), uv: new THREE.BufferAttribute(U, 2, true), aShade: new THREE.BufferAttribute(S, 4, true) } : { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(N, 4, true), aUv: new THREE.BufferAttribute(U, 2, true), aCol: new THREE.BufferAttribute(C, 3), aSurf: new THREE.BufferAttribute(S, 4, true) }, ix = new Uint32Array(I.buffer);
    const make = (a, c) => { const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setIndex(new THREE.BufferAttribute(ix.slice(a, a + c), 1)); const b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = a; i < a + c; i++) b.expandByPoint(v.fromBufferAttribute(A.position, ix[i])); g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); return g; };
    return { parts: L.parts.map(([a, c]) => (c ? make(a, c) : null)), whole: make(0, L.ni) };
  });
  return { info: D.info, lods, look, bump };
}
