// The grid look. One material is shared by the map, props and building blocks: lines are drawn in the shader
// from the "aGrid" attribute (1.0 = one cell), so they stay razor sharp at any distance.
import { THREE } from './core.js';

export const gridUniforms = {
  uMul: { value: new THREE.Color(1, 1, 1) },       // theme tint for surfaces
  uMono: { value: 0 },                             // how far surfaces lose their own colour before the tint
  uGlow: { value: 0 },                             // how much the lines light up
  uGlowTint: { value: new THREE.Color(1, 1, 1) },
  uLineAmt: { value: 1 },
};

const VERT_HEAD = `attribute vec2 aGrid; attribute float aAO; varying vec2 vGrid; varying float vAO;`;
const FRAG_HEAD = `
varying vec2 vGrid; varying float vAO;
uniform vec3 uMul; uniform float uMono; uniform float uGlow; uniform vec3 uGlowTint; uniform float uLineAmt;
float gGlow; vec3 gGlowCol;
float gridLines(vec2 uv, float w) {
  vec4 dd = vec4(dFdx(uv), dFdy(uv));
  vec2 der = vec2(length(dd.xz), length(dd.yw));
  vec2 draw = clamp(vec2(w), der, vec2(0.5));
  vec2 aa = max(der, vec2(1e-6)) * 1.5;
  vec2 g = 1.0 - abs(fract(uv) * 2.0 - 1.0);
  vec2 l = 1.0 - smoothstep(draw - aa, draw + aa, g);
  l *= clamp(vec2(w) / draw, 0.0, 1.0);
  l = mix(l, vec2(w), clamp(der * 2.0 - 1.0, 0.0, 1.0));
  return mix(l.x, 1.0, l.y);
}
vec3 paintGrid(vec3 base) {
  float fw = max(fwidth(vGrid.x), fwidth(vGrid.y));
  float fine = gridLines(vGrid * 4.0, 0.03) * (1.0 - smoothstep(0.03, 0.12, fw));
  float cell = gridLines(vGrid, 0.028);
  float bold = gridLines(vGrid * 0.25, 0.016);
  vec2 c = floor(vGrid + 1e-4);
  float checker = mix(mod(c.x + c.y, 2.0), 0.5, clamp(fw * 1.6, 0.0, 1.0));
  float lum = dot(base, vec3(0.3, 0.6, 0.1));
  base = mix(base, vec3(0.12 + lum * 0.95), uMono);
  vec3 ink = lum > 0.22 ? base * 0.45 : base * 1.6 + 0.10;      // dark lines on light tiles, light lines on dark ones
  vec3 col = base * (0.955 + 0.09 * checker) * uMul;
  ink *= mix(uMul, vec3(1.0), 0.15);
  float a = uLineAmt * clamp(fine * 0.16 + cell * 0.55 + bold * 0.8, 0.0, 1.0);
  col = mix(col, ink, a);
  gGlow = (cell * 0.45 + bold) * uGlow;
  gGlowCol = mix(uGlowTint, base * 1.6 + 0.05, 0.55);
  return col;
}`;

export function patchGrid(mat) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, gridUniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vGrid = aGrid; vAO = aAO;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = paintGrid(diffuseColor.rgb);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += gGlowCol * gGlow;')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= vAO; reflectedLight.indirectSpecular *= vAO * vAO;
        reflectedLight.directDiffuse *= mix(1.0, vAO, 0.35);`);
  };
  mat.customProgramCacheKey = () => 'grid1';
  return mat;
}
export const gridMaterial = (o = {}) => patchGrid(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, ...o }));

/** Collects flat faces into one buffer geometry (position, normal, grid coordinate, colour, ambient occlusion). */
export class FaceBuilder {
  constructor() { this.p = []; this.n = []; this.g = []; this.c = []; this.i = []; this.count = 0; }
  /** A quad from corner o spanned by u and v (vectors), cut into nu x nv tiles; grid coordinates run from (gu,gv) by (du,dv). */
  quad(o, u, v, n, color, nu = 1, nv = 1, gu = 0, gv = 0, du = nu, dv = nv) {
    for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) {
      const s = this.count;
      for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const fu = (a + x) / nu, fv = (b + y) / nv;
        this.p.push(o[0] + u[0] * fu + v[0] * fv, o[1] + u[1] * fu + v[1] * fv, o[2] + u[2] * fu + v[2] * fv);
        this.n.push(n[0], n[1], n[2]); this.g.push(gu + du * fu, gv + dv * fv); this.c.push(color.r, color.g, color.b);
      }
      // wind so that the front face looks along n
      const cx = u[1] * v[2] - u[2] * v[1], cy = u[2] * v[0] - u[0] * v[2], cz = u[0] * v[1] - u[1] * v[0];
      if (cx * n[0] + cy * n[1] + cz * n[2] > 0) this.i.push(s, s + 1, s + 2, s, s + 2, s + 3); else this.i.push(s, s + 2, s + 1, s, s + 3, s + 2);
      this.count += 4;
    }
  }
  tri(a, b, c, n, color, ga, gb, gc) {
    const s = this.count;
    [[a, ga], [b, gb], [c, gc]].forEach(([q, g]) => { this.p.push(...q); this.n.push(...n); this.g.push(...g); this.c.push(color.r, color.g, color.b); });
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const d = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    if (d > 0) this.i.push(s, s + 1, s + 2); else this.i.push(s, s + 2, s + 1);
    this.count += 3;
  }
  build(ao) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aGrid', new THREE.Float32BufferAttribute(this.g, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aAO', new THREE.BufferAttribute(ao && ao.length === this.count ? ao : new Uint8Array(this.count).fill(255), 1, true));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** Box centred on the origin with grid coordinates in cells of `cell` metres. */
export function gridBox(sx, sy, sz, cell = 1, color = '#ffffff') {
  const f = new FaceBuilder(), c = new THREE.Color(color), x = sx / 2, y = sy / 2, z = sz / 2, X = sx / cell, Y = sy / cell, Z = sz / cell;
  f.quad([-x, -y, z], [sx, 0, 0], [0, sy, 0], [0, 0, 1], c, 1, 1, 0, 0, X, Y);
  f.quad([-x, -y, -z], [sx, 0, 0], [0, sy, 0], [0, 0, -1], c, 1, 1, 0, 0, X, Y);
  f.quad([x, -y, -z], [0, 0, sz], [0, sy, 0], [1, 0, 0], c, 1, 1, 0, 0, Z, Y);
  f.quad([-x, -y, -z], [0, 0, sz], [0, sy, 0], [-1, 0, 0], c, 1, 1, 0, 0, Z, Y);
  f.quad([-x, y, -z], [sx, 0, 0], [0, 0, sz], [0, 1, 0], c, 1, 1, 0, 0, X, Z);
  f.quad([-x, -y, -z], [sx, 0, 0], [0, 0, sz], [0, -1, 0], c, 1, 1, 0, 0, X, Z);
  return f.build();
}
/** Wedge: full height at -z, sloping down to nothing at +z, centred on the origin. */
export function gridWedge(sx, sy, sz, cell = 1, color = '#ffffff') {
  const f = new FaceBuilder(), c = new THREE.Color(color), x = sx / 2, y = sy / 2, z = sz / 2, L = Math.hypot(sy, sz);
  f.quad([-x, -y, z], [sx, 0, 0], [0, sy, -sz], [0, sz / L, sy / L], c, 1, 1, 0, 0, sx / cell, L / cell);
  f.quad([-x, -y, -z], [sx, 0, 0], [0, sy, 0], [0, 0, -1], c, 1, 1, 0, 0, sx / cell, sy / cell);
  f.quad([-x, -y, -z], [sx, 0, 0], [0, 0, sz], [0, -1, 0], c, 1, 1, 0, 0, sx / cell, sz / cell);
  for (const s of [1, -1]) f.tri([s * x, -y, -z], [s * x, -y, z], [s * x, y, -z], [s, 0, 0], c, [0, 0], [sz / cell, 0], [0, sy / cell]);
  return f.build();
}
/** Give any geometry the attributes the grid material needs (uv becomes the grid, times su,sv). */
export function asGrid(g, su = 1, sv = 1, color = '#ffffff') {
  const n = g.attributes.position.count, uv = g.attributes.uv, a = new Float32Array(n * 2), c = new Float32Array(n * 3), k = new THREE.Color(color);
  for (let i = 0; i < n; i++) { a[i * 2] = uv ? uv.getX(i) * su : 0; a[i * 2 + 1] = uv ? uv.getY(i) * sv : 0; c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
  g.setAttribute('aGrid', new THREE.BufferAttribute(a, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.setAttribute('aAO', new THREE.BufferAttribute(new Uint8Array(n).fill(255), 1, true)); g.deleteAttribute('uv');
  return g;
}
