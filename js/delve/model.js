// Duskdelve's modelling clay: smooth shapes built from tubes, balls and rounded blocks, coloured by hand.
// Creatures, tools, food and the hand you see in front of you are all made with it.
import * as THREE from 'three';
import { KEY, TCOL, WCOL, isTool, kindOf, tierOf, isSuit, slotOf, suitOf } from './things.js';
const { sin, cos, PI, hypot, max, min } = Math,
  TAU = PI * 2,
  clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t;
export const rgb = h => (typeof h === 'string' ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255) : h),
  mix = (a, b, t) => rgb(a).map((v, i) => lerp(v, rgb(b)[i], t)),
  dark = (c, k = 0.3) => mix(c, '#140f20', k),
  pale = (c, k = 0.3) => mix(c, '#ffffff', k);

export class Clay {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.i = [];
  }
  // f(u, v) gives a point. Normals come from the neighbouring points, so any shape shades smoothly.
  skin(f, U, V, col, { glow = 0, flat = 0 } = {}) {
    const o = this.p.length / 3,
      P = [];
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) P.push(f(i / U, j / V));
    const at = (i, j) => P[j * (U + 1) + i],
      sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    for (let j = 0; j <= V; j++)
      for (let i = 0; i <= U; i++) {
        const q = at(i, j),
          a = sub(at(i === U ? 1 : i + 1, j), at(i ? i - 1 : U - 1, j)),
          b = sub(at(i, min(V, j + 1)), at(i, max(0, j - 1)));
        let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
          l = hypot(...n);
        if (l < 1e-9) {
          const m = f((i + 0.5) / U, j ? 1 - 0.02 : 0.02),
            g = f((i + 0.5) / U, j ? 0.9 : 0.1);
          n = sub(m, g);
          l = hypot(...n) || 1;
        }
        n = n.map(v => v / l);
        const c = typeof col === 'function' ? col(q, n, i / U, j / V) : rgb(col);
        this.p.push(...q);
        this.n.push(...n);
        this.c.push(c[0], c[1], c[2], c[3] ?? glow);
      }
    for (let j = 0; j < V; j++)
      for (let i = 0; i < U; i++) {
        const a = o + j * (U + 1) + i,
          b = a + 1,
          c = a + U + 1,
          d = c + 1;
        this.i.push(a, b, c, c, b, d);
      }
    return this;
  }
  ball(x, y, z, r, c, { ry = r, rz = r, turn = 0, tip = 0, u = 12, v = 8, ...o } = {}) {
    const a = cos(turn),
      b = sin(turn),
      e = cos(tip),
      f = sin(tip);
    return this.skin(
      (s, t) => {
        const p = t * PI,
          q = s * TAU;
        let X = sin(p) * cos(q) * r,
          Y = -cos(p) * ry,
          Z = -sin(p) * sin(q) * rz;
        [Y, Z] = [Y * e - Z * f, Y * f + Z * e];
        [X, Z] = [X * a + Z * b, -X * b + Z * a];
        return [x + X, y + Y, z + Z];
      },
      u,
      v,
      c,
      o,
    );
  }
  // A smooth tube through a list of [x, y, z, radius]. Ends close up on their own.
  tube(pts, c, { u = 9, k = 4, sx = 1, sy = 1, ...o } = {}) {
    const P = [],
      g = (a, b, d, e, t) => 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t),
      n = pts.length - 1;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < k; j++)
        P.push([0, 1, 2, 3].map(q => g((pts[i - 1] || pts[i])[q], pts[i][q], pts[i + 1][q], (pts[i + 2] || pts[i + 1])[q], j / k)));
    P.push(pts[n]);
    const m = P.length - 1,
      fr = P.map((p, i) => {
        const a = P[max(0, i - 1)],
          b = P[min(m, i + 1)],
          d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          l = hypot(...d) || 1;
        return d.map(v => v / l);
      });
    let ux = Math.abs(fr[0][1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const F = fr.map(d => {
        const s = ux[0] * d[0] + ux[1] * d[1] + ux[2] * d[2];
        let a = [ux[0] - d[0] * s, ux[1] - d[1] * s, ux[2] - d[2] * s];
        const l = hypot(...a) || 1;
        a = a.map(v => v / l);
        ux = a;
        return [a, [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]], d];
      }),
      E = 2,
      N = m + E * 2;
    return this.skin(
      (s, t) => {
        let i = Math.round(t * N) - E,
          r = 1,
          off = 0;
        if (i < 0) {
          r = i === -E ? 0 : 0.72;
          off = i === -E ? -0.55 : -0.38;
          i = 0;
        } else if (i > m) {
          r = i === m + E ? 0 : 0.72;
          off = i === m + E ? 0.55 : 0.38;
          i = m;
        }
        const p = P[i],
          [a, b, d] = F[i],
          q = s * TAU,
          R = max(0, p[3]),
          x = cos(q) * R * r * sy,
          y = sin(q) * R * r * sx;
        return [0, 1, 2].map(e => p[e] + a[e] * x + b[e] * y + d[e] * off * R);
      },
      u,
      N,
      c,
      o,
    );
  }
  // A block with rounded edges
  block(x, y, z, w, h, d, c, { r = 0.1, turn = 0, tip = 0, roll = 0, ...o } = {}) {
    const e = new THREE.Euler(tip, turn, roll),
      v = new THREE.Vector3(),
      R = min(r, w / 2, h / 2, d / 2),
      sg = Math.sign;
    return this.skin(
      (s, t) => {
        const p = t * PI,
          q = (s + 0.125) * TAU,
          X = sin(p) * cos(q),
          Y = -cos(p),
          Z = -sin(p) * sin(q),
          m = max(Math.abs(X) * 0.999, Math.abs(Y), Math.abs(Z)),
          b = v => (Math.abs(v / m) > 0.55 ? sg(v) : 0);
        v.set(b(X) * (w / 2 - R) + X * R * 1.3, b(Y) * (h / 2 - R) + Y * R * 1.3, b(Z) * (d / 2 - R) + Z * R * 1.3);
        v.set(clamp(v.x, -w / 2, w / 2), clamp(v.y, -h / 2, h / 2), clamp(v.z, -d / 2, d / 2)).applyEuler(e);
        return [x + v.x, y + v.y, z + v.z];
      },
      16,
      8,
      c,
      o,
    );
  }
  // Flat-sided pieces: crystals, spikes, blades. Points are joined in order and given thickness.
  plate(pts, thick, c, { bevel = 0.35, z = 0, edge, ...o } = {}) {
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length,
      cy = pts.reduce((a, p) => a + p[1], 0) / pts.length,
      n = pts.length,
      tri = (a, b, d, k) => {
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
          m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
          l = hypot(...m) || 1,
          s = this.p.length / 3,
          q = rgb(k);
        for (const e of [a, b, d]) {
          this.p.push(...e);
          this.n.push(...m.map(w => w / l));
          this.c.push(q[0], q[1], q[2], o.glow || 0);
        }
        this.i.push(s, s + 1, s + 2);
      };
    let area = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i],
        b = pts[(i + 1) % n];
      area += a[0] * b[1] - b[0] * a[1];
    }
    const L = area > 0 ? pts : [...pts].reverse(),
      t = thick / 2,
      inn = L.map(p => [lerp(p[0], cx, bevel), lerp(p[1], cy, bevel)]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        a = L[i],
        b = L[j],
        A = inn[i],
        D = inn[j],
        e = edge || c;
      for (const s of [1, -1]) {
        const q = (p, h) => [p[0], p[1], z + h * s];
        const w = s > 0 ? (x, y, v, k) => tri(x, y, v, k) : (x, y, v, k) => tri(x, v, y, k);
        w(q(a, 0), q(b, 0), q(D, t), e);
        w(q(a, 0), q(D, t), q(A, t), e);
        w(q(A, t), q(D, t), q([cx, cy], t), c);
      }
    }
    return this;
  }
  gem(x, y, z, r, h, c, { n = 6, glow = 0, turn = 0 } = {}) {
    const ring = (R, Y) => [...Array(n)].map((_, i) => [x + cos((i / n) * TAU + turn) * R, y + Y, z + sin((i / n) * TAU + turn) * R]),
      a = ring(r, h * 0.2),
      b = ring(r * 0.62, h * 0.5),
      T = [x, y + h * 0.5, z],
      D = [x, y - h * 0.5, z],
      tri = (p, q, s, k) => {
        const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
          v = [s[0] - p[0], s[1] - p[1], s[2] - p[2]],
          m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
          l = hypot(...m) || 1,
          o = this.p.length / 3;
        for (const e of [p, q, s]) {
          this.p.push(...e);
          this.n.push(...m.map(w => w / l));
          this.c.push(...k, glow);
        }
        this.i.push(o, o + 1, o + 2);
      };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        k = pale(c, i % 2 ? 0.35 : 0.05);
      tri(b[i], T, b[j], pale(c, 0.5));
      tri(a[i], b[i], b[j], k);
      tri(a[i], b[j], a[j], k);
      tri(D, a[i], a[j], i % 2 ? rgb(c) : dark(c, 0.25));
    }
    return this;
  }
  // Move, turn or grow everything made so far
  shift(x = 0, y = 0, z = 0, s = 1, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(s, s, s),
      ),
      v = new THREE.Vector3();
    for (let i = 0; i < this.p.length; i += 3) {
      v.set(this.p[i], this.p[i + 1], this.p[i + 2])
        .applyMatrix4(m)
        .toArray(this.p, i);
      v.set(this.n[i], this.n[i + 1], this.n[i + 2])
        .transformDirection(m)
        .toArray(this.n, i);
    }
    return this;
  }
  add(o) {
    const k = this.p.length / 3;
    for (const e of ['p', 'n', 'c']) for (const v of o[e]) this[e].push(v);
    for (const v of o.i) this.i.push(v + k);
    return this;
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 4));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}
// Lighter on top, darker underneath: the cheapest way to make a shape look painted
export const shade = (top, under, k = 1.2) => {
  const a = rgb(top),
    b = rgb(under);
  return (p, n) => mix(b, a, clamp(n[1] * k * 0.5 + 0.5));
};

/* What things look like when you hold them, drop them or see them in the bag. Each fits in a cube one unit wide, centred on nothing. */
const WOOD = '#8d6646',
  clay = f => {
    const c = new Clay();
    f(c);
    return c;
  },
  stick = (c, a, b, r = 0.035, col = WOOD) =>
    c.tube(
      [
        [...a, r],
        [(a[0] + b[0]) / 2 + 0.01, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r * 1.08],
        [...b, r],
      ],
      shade(pale(col, 0.15), dark(col, 0.25)),
      { u: 7, k: 2 },
    );
const lumps = (c, col, hi, seed = 1, n = 6) => {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + seed,
        d = i ? 0.17 : 0;
      c.ball(cos(a) * d, -0.08 + (i % 3) * 0.1, sin(a) * d, 0.15 + ((i * 7 + seed) % 3) * 0.025, shade(hi, col), { ry: 0.13, u: 7, v: 5 });
    }
  },
  bar = (c, col) => {
    for (const [x, y, z, t] of [
      [0, -0.08, 0, 0.5],
      [0.03, 0.1, 0.02, 0.85],
    ])
      c.block(x, y, z, 0.62, 0.17, 0.26, (p, n) => mix(dark(col, 0.3), pale(col, 0.35), clamp(n[1] * 0.5 + 0.5 + n[0] * 0.1)), { r: 0.05, turn: t });
  },
  bowl = (c, soup, bits) => {
    c.skin(
      (u, v) => {
        const p = v * PI * 0.5,
          r = 0.36 * sin(p) + (v > 0.9 ? 0.02 : 0);
        return [cos(u * TAU) * r, -0.3 + (1 - cos(p)) * 0.34, -sin(u * TAU) * r];
      },
      16,
      7,
      shade('#a9764f', '#5e3e2c'),
    );
    c.skin((u, v) => [cos(u * TAU) * v * 0.335, 0.015 + (1 - v) * 0.02, sin(u * TAU) * v * 0.335], 16, 2, soup);
    bits.forEach((b, i) =>
      c.ball(cos(i * 2.4) * 0.19 * (i % 3 ? 1 : 0.4), 0.03, sin(i * 2.4) * 0.19 * (i % 3 ? 1 : 0.4), 0.065, b, { ry: 0.04, u: 7, v: 5 }),
    );
  };
const leafy = (c, x, y, z, s, col = '#5fa35a') => {
  for (const a of [-0.7, 0.5])
    c.plate(
      [
        [x, y],
        [x + sin(a) * s * 0.5 - 0.04, y + s * 0.5],
        [x + sin(a) * s, y + s],
        [x + sin(a) * s * 0.5 + 0.06, y + s * 0.5],
      ],
      0.03,
      col,
      { z },
    );
};
// Tools: a long handle with a head whose shape says what it is, coloured by its metal
function tool(kind, t) {
  const m = TCOL[t],
    hi = pale(m, 0.45),
    lo = dark(m, 0.3),
    g = t === 4 ? 0.35 : t === 3 ? 0.12 : 0,
    c = new Clay(),
    wrap = ['#b89a6a', '#7a4a3c', '#3f5a6d', '#e6d2a0', '#3a2030'][t];
  if (kind === 3) {
    const L = t ? 0.92 : 0.66;
    c.plate(
      [
        [-0.055, -0.1],
        [0.055, -0.1],
        [0.085, L * 0.55 - 0.1],
        [0.03, L - 0.1],
        [-0.02, L - 0.02],
        [-0.07, L * 0.5 - 0.1],
      ],
      0.06,
      m,
      { bevel: 0.55, edge: hi, glow: g },
    );
    c.block(0, -0.12, 0, 0.3, 0.065, 0.1, lo, { r: 0.03 });
    stick(c, [0, -0.4, 0], [0, -0.12, 0], 0.042, wrap);
    c.ball(0, -0.43, 0, 0.06, hi);
    return c;
  }
  stick(c, [0, -0.52, 0], [0, 0.42, 0], 0.036, t > 2 ? '#5a4a5c' : WOOD);
  c.tube(
    [
      [0, 0.22, 0, 0.05],
      [0, 0.4, 0, 0.052],
    ],
    wrap,
    { u: 8, k: 1 },
  );
  if (kind === 0)
    for (const s of [-1, 1])
      c.plate(
        [
          [0, 0.29],
          [s * 0.2, 0.34],
          [s * 0.43, 0.2],
          [s * 0.47, 0.13],
          [s * 0.3, 0.25],
          [s * 0.02, 0.23],
        ].map(([x, y]) => [x, y + 0.06]),
        0.085,
        m,
        { bevel: 0.3, edge: hi, glow: g },
      );
  else if (kind === 1)
    c.plate(
      [
        [-0.05, 0.22],
        [0.12, 0.19],
        [0.32, 0.06],
        [0.37, 0.24],
        [0.32, 0.46],
        [0.12, 0.37],
        [-0.05, 0.36],
      ],
      0.08,
      m,
      { bevel: 0.4, edge: hi, glow: g },
    );
  else if (kind === 2)
    c.plate(
      [
        [-0.13, 0.3],
        [0.13, 0.3],
        [0.14, 0.5],
        [0.07, 0.64],
        [0, 0.68],
        [-0.07, 0.64],
        [-0.14, 0.5],
      ],
      0.05,
      m,
      { bevel: 0.35, edge: hi, glow: g },
    );
  else {
    c.plate(
      [
        [-0.04, 0.34],
        [0.34, 0.36],
        [0.36, 0.3],
        [0.3, 0.13],
        [0.24, 0.28],
        [-0.04, 0.27],
      ],
      0.06,
      m,
      { bevel: 0.3, edge: hi, glow: g },
    );
  }
  return c;
}
function wear(slot, s) {
  const m = WCOL[s],
    c = new Clay(),
    f = (p, n) => mix(dark(m, 0.35), pale(m, 0.3), clamp(n[1] * 0.5 + 0.5)),
    trim = ['#e8d8b4', '#f0c070', '#5c6b78', '#f2e6b8', '#3a2030'][s],
    g = s === 4 ? 0.2 : 0;
  if (slot === 0) {
    c.skin(
      (u, v) => {
        const a = (u - 0.5) * TAU,
          p = v * PI * 0.52;
        return [sin(a) * sin(p) * 0.34, 0.3 - (1 - cos(p)) * 0.42 - (Math.abs(a) > 1.1 && v > 0.9 ? 0.14 : 0), cos(a) * sin(p) * 0.36];
      },
      20,
      8,
      f,
      { glow: g },
    );
    c.tube(
      [
        [-0.3, 0.02, 0.2, 0.035],
        [0, 0.05, 0.37, 0.045],
        [0.3, 0.02, 0.2, 0.035],
      ],
      trim,
    );
    s
      ? c.plate(
          [
            [0, 0.28],
            [0.05, 0.42],
            [0, 0.5],
            [-0.05, 0.42],
          ],
          0.3,
          trim,
          { bevel: 0.6 },
        )
      : c.ball(0, 0.34, 0, 0.06, trim);
  }
  if (slot === 1) {
    c.tube(
      [
        [0, -0.36, 0, 0.22],
        [0, -0.1, 0, 0.25],
        [0, 0.16, 0, 0.3],
        [0, 0.3, 0, 0.2],
      ],
      f,
      { u: 14, sy: 0.72, glow: g },
    );
    for (const k of [-1, 1]) c.ball(k * 0.32, 0.2, 0, 0.14, f, { ry: 0.11, glow: g });
    c.tube(
      [
        [-0.2, -0.22, 0.17, 0.025],
        [0, -0.24, 0.2, 0.03],
        [0.2, -0.22, 0.17, 0.025],
      ],
      trim,
    );
    c.ball(0, 0.06, 0.2, 0.055, trim, { rz: 0.03 });
  }
  if (slot === 2) {
    c.tube(
      [
        [-0.24, 0.34, 0, 0.1],
        [0, 0.36, 0.03, 0.13],
        [0.24, 0.34, 0, 0.1],
      ],
      trim,
    );
    for (const k of [-1, 1])
      c.tube(
        [
          [k * 0.13, 0.3, 0, 0.16],
          [k * 0.16, 0, 0.02, 0.14],
          [k * 0.17, -0.38, 0, 0.11],
        ],
        f,
        { u: 10, glow: g },
      );
  }
  if (slot === 3)
    for (const k of [-1, 1]) {
      c.tube(
        [
          [k * 0.19, 0.22, -0.08, 0.12],
          [k * 0.19, -0.05, -0.08, 0.11],
          [k * 0.19, -0.2, -0.04, 0.11],
        ],
        f,
        { u: 10, glow: g },
      );
      c.ball(k * 0.19, -0.22, 0.08, 0.125, f, { ry: 0.1, rz: 0.22, glow: g });
      c.tube(
        [
          [k * 0.19 - 0.12, 0.2, -0.08, 0.02],
          [k * 0.19, 0.22, 0.05, 0.03],
          [k * 0.19 + 0.12, 0.2, -0.08, 0.02],
        ],
        trim,
      );
    }
  return c;
}
const SHAPES = {
  branch: c => {
    stick(c, [-0.36, -0.3, 0], [0.34, 0.34, 0], 0.045);
    stick(c, [0.04, 0.08, 0], [0.02, 0.36, 0.06], 0.028);
  },
  flint: c =>
    c.plate(
      [
        [-0.28, -0.18],
        [0.04, -0.32],
        [0.32, -0.06],
        [0.2, 0.2],
        [-0.04, 0.34],
        [-0.26, 0.12],
      ],
      0.24,
      '#4c5566',
      { edge: '#8b98ad', bevel: 0.45 },
    ),
  fibre: c => {
    for (let i = 0; i < 7; i++)
      c.tube(
        [
          [(i - 3) * 0.03, -0.4, 0, 0.022],
          [(i - 3) * 0.06, 0, (i % 2) * 0.06, 0.022],
          [(i - 3) * 0.13, 0.38, (i % 3) * 0.05, 0.008],
        ],
        mix('#7fae5a', '#d5e08a', i / 7),
        { u: 5, k: 3 },
      );
    c.tube(
      [
        [-0.1, -0.12, 0.02, 0.03],
        [0, -0.13, 0.07, 0.035],
        [0.1, -0.12, 0.02, 0.03],
      ],
      '#c9b46a',
    );
  },
  rope: c => {
    for (let k = 0; k < 3; k++)
      c.tube(
        [...Array(13)].map((_, i) => {
          const a = (i / 12) * TAU * 1.02;
          return [cos(a) * (0.26 - k * 0.02), -0.12 + k * 0.1, sin(a) * (0.26 - k * 0.02), 0.055];
        }),
        (p, n, u, v) => mix('#c9a66a', '#8d6d40', sin(v * 60 + u * 12) * 0.5 + 0.5),
        { u: 7, k: 2 },
      );
  },
  coal: c => {
    c.gem(-0.05, 0, 0, 0.28, 0.5, '#262a36', { n: 5 });
    c.gem(0.2, -0.12, 0.12, 0.16, 0.28, '#363c4c', { n: 5, turn: 1 });
  },
  rawcopper: c => lumps(c, '#a04d26', '#ffb27a', 1),
  rawiron: c => {
    c.gem(0, 0, 0, 0.3, 0.46, '#c99d88', { n: 5 });
    c.gem(0.22, -0.1, 0.1, 0.17, 0.28, '#e6cbb8', { n: 5, turn: 1 });
  },
  rawsilver: c => {
    lumps(c, '#93a4b4', '#ffffff', 2, 5);
  },
  star: c => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      c.plate(
        [
          [0, 0],
          [cos(a - 0.35) * 0.16, sin(a - 0.35) * 0.16],
          [cos(a) * 0.42, sin(a) * 0.42],
          [cos(a + 0.35) * 0.16, sin(a + 0.35) * 0.16],
        ],
        0.2,
        i % 2 ? '#7fd8ff' : '#bdf0ff',
        { bevel: 0.5, glow: 0.55 },
      );
    }
  },
  copper: c => bar(c, '#dd8449'),
  iron: c => bar(c, '#b9c0c8'),
  silver: c => bar(c, '#e4edf4'),
  skysteel: c => bar(c, '#74c4f2'),
  claylump: c => c.ball(0, -0.05, 0, 0.33, shade('#b5c6d8', '#7489a4'), { ry: 0.24, rz: 0.28 }),
  brick: c => c.block(0, 0, 0, 0.7, 0.26, 0.36, shade('#d98a66', '#8f4738'), { r: 0.05, turn: 0.5 }),
  ruby: c => c.gem(0, 0, 0, 0.3, 0.6, '#e8325a', { glow: 0.15 }),
  sapphire: c => c.gem(0, 0, 0, 0.28, 0.64, '#3a7bff', { n: 5, glow: 0.15 }),
  topaz: c => c.gem(0, 0, 0, 0.3, 0.5, '#ffb52e', { n: 4, turn: 0.78, glow: 0.15 }),
  moonstone: c => c.ball(0, 0, 0, 0.3, (p, n) => mix('#d8e2ff', '#b48cff', clamp(n[0] * 0.5 + 0.5 - n[1] * 0.3)), { ry: 0.24, glow: 0.3 }),
  glimmer: c => {
    c.gem(-0.08, 0, 0, 0.15, 0.72, '#6fe0ff', { n: 5, glow: 0.6 });
    c.gem(0.15, -0.1, 0.05, 0.1, 0.42, '#a9f2ff', { n: 5, glow: 0.6, turn: 1 });
  },
  hide: c =>
    c.plate(
      [
        [-0.34, 0.3],
        [-0.12, 0.22],
        [0.1, 0.24],
        [0.34, 0.32],
        [0.24, 0.04],
        [0.36, -0.24],
        [0.08, -0.2],
        [-0.12, -0.34],
        [-0.32, -0.22],
        [-0.22, 0.02],
      ],
      0.08,
      '#b07a4c',
      { edge: '#7c5232', bevel: 0.18 },
    ),
  fluff: c => {
    for (let i = 0; i < 9; i++)
      c.ball(cos(i * 2.4) * 0.19, ((i % 3) - 1) * 0.13, sin(i * 2.4) * 0.15, 0.17, shade('#fffaf0', '#cfc2d2'), { u: 8, v: 6 });
  },
  cloth: c => {
    c.block(0, -0.08, 0, 0.62, 0.14, 0.46, shade('#f0e3cf', '#a8957f'), { r: 0.06, turn: 0.4 });
    c.block(0.02, 0.06, 0, 0.58, 0.13, 0.42, shade('#fbf2e2', '#b9a68e'), { r: 0.06, turn: 0.4 });
  },
  bone: c => {
    stick(c, [-0.26, -0.24, 0], [0.26, 0.24, 0], 0.06, '#e9e2cf');
    for (const s of [-1, 1]) for (const k of [-1, 1]) c.ball(s * 0.29 + k * 0.06, s * 0.27 - k * 0.06, 0, 0.095, shade('#fffbee', '#b9ae98'));
  },
  gloamdust: c => {
    for (let i = 0; i < 10; i++)
      c.ball(
        cos(i * 2.4) * 0.06 * Math.sqrt(i) * 1.3,
        -0.16 + (10 - i) * 0.025,
        sin(i * 2.4) * 0.06 * Math.sqrt(i) * 1.3,
        0.1,
        i % 3 ? '#4b2f78' : '#b77bff',
        { u: 7, v: 5, glow: i % 3 ? 0.1 : 0.7 },
      );
  },
  quill: c => {
    c.tube(
      [
        [-0.32, -0.36, 0, 0.015],
        [0, 0.02, 0, 0.022],
        [0.3, 0.36, 0, 0.008],
      ],
      '#efe6d2',
    );
    c.plate(
      [
        [-0.16, -0.16],
        [-0.18, 0.1],
        [0.06, 0.34],
        [0.3, 0.38],
        [0.3, 0.16],
        [0.1, -0.06],
      ],
      0.05,
      '#7f8fb8',
      { edge: '#c5d0ee', bevel: 0.3 },
    );
  },
  ember: c => {
    c.ball(
      0,
      0,
      0,
      0.3,
      (p, n) => (sin(p[0] * 17 + p[1] * 9) * sin(p[2] * 15 - p[1] * 13) > 0.1 ? [...rgb('#4a1f26'), 0.1] : [...rgb('#ffb04a'), 1]),
      { u: 20, v: 14 },
    );
  },
  heartcoal: c => {
    c.gem(0, 0, 0, 0.3, 0.52, '#8a2a24', { n: 5, glow: 0.3 });
    c.gem(0.2, -0.1, 0.1, 0.16, 0.3, '#ff8a3a', { n: 5, glow: 0.8 });
  },
  glint: c => {
    for (let i = 0; i < 3; i++)
      c.skin(
        (u, v) => {
          const p = v * PI,
            r = 0.27 * Math.min(1, sin(p) * 2.2);
          return [-0.06 + i * 0.07 + cos(u * TAU) * r, -0.14 + i * 0.11 - cos(p) * 0.045, sin(u * TAU) * r];
        },
        14,
        6,
        shade('#ffe08a', '#a86f24'),
      );
  },
  cotton: c => {
    for (let i = 0; i < 5; i++) c.ball(cos(i * 1.257) * 0.15, 0.04 + (i % 2) * 0.05, sin(i * 1.257) * 0.13, 0.18, shade('#ffffff', '#c9cfe0'));
    leafy(c, 0, -0.34, 0.02, 0.24, '#7a8a4a');
  },
  berry: c => {
    for (const [x, y, z] of [
      [-0.14, -0.1, 0],
      [0.15, -0.12, 0.04],
      [0, 0.12, 0.02],
    ])
      c.ball(x, y, z, 0.17, shade('#9a5cf0', '#43207a'));
    leafy(c, 0, 0.2, 0, 0.2);
  },
  nut: c => {
    for (const [x, y, s] of [
      [-0.13, -0.06, 1],
      [0.15, -0.1, 0.9],
    ]) {
      c.ball(x, y, 0, 0.18 * s, shade('#c98a4e', '#7a4826'), { ry: 0.2 * s });
      c.ball(x, y + 0.13 * s, 0, 0.15 * s, '#e3c795', { ry: 0.08 });
    }
  },
  sunroot: c => {
    c.ball(0, -0.06, 0, 0.28, shade('#ffb04e', '#c4602a'), { ry: 0.25 });
    c.tube(
      [
        [0, -0.24, 0, 0.07],
        [0.03, -0.42, 0, 0.01],
      ],
      '#c4602a',
    );
    for (const a of [-0.5, 0, 0.5])
      c.tube(
        [
          [0, 0.16, 0, 0.03],
          [a * 0.4, 0.36, 0.02, 0.05],
          [a * 0.6, 0.46, 0, 0.01],
        ],
        '#6fae5a',
        { u: 6 },
      );
  },
  mushroom: c => {
    c.tube(
      [
        [0, -0.36, 0, 0.1],
        [0, 0, 0, 0.08],
      ],
      shade('#fff6ee', '#c9b5b8'),
    );
    c.skin(
      (u, v) => {
        const p = v * PI * 0.55;
        return [cos(u * TAU) * sin(p) * 0.34, 0.02 + cos(p) * 0.26, -sin(u * TAU) * sin(p) * 0.34];
      },
      16,
      7,
      (p, n) => (sin(p[0] * 19) * sin(p[2] * 21 + 1) > 0.55 ? rgb('#fdeee8') : mix('#8f3a5c', '#e87ba0', clamp(n[1] * 0.5 + 0.5))),
    );
  },
  juice: c => {
    c.tube(
      [
        [0, -0.36, 0, 0.17],
        [0, -0.1, 0, 0.2],
        [0, 0.12, 0, 0.13],
        [0, 0.3, 0, 0.07],
      ],
      (p, n) => mix('#1f7a6a', '#8ff0c8', clamp(n[1] * 0.3 + 0.5 + n[0] * 0.3)),
      { u: 12 },
    );
    c.ball(0, 0.36, 0, 0.075, '#a9764f');
  },
  rawmeat: c => meat(c, '#e0707a', '#f5b9b0'),
  roast: c => meat(c, '#a05a2c', '#e0a05c'),
  rawfish: c => fishy(c, '#6fa8c8', '#e4f0f4'),
  grilled: c => fishy(c, '#b87a3a', '#f0cf8a'),
  ashbean: c => {
    for (const k of [-1, 1])
      c.tube(
        [
          [k * 0.06 - 0.14, -0.36, 0, 0.03],
          [k * 0.12, 0, 0, 0.1],
          [k * 0.05 + 0.12, 0.36, 0, 0.03],
        ],
        shade('#ff9a4a', '#8a2f3a'),
        { glow: 0.12 },
      );
  },
  bread: c => {
    c.ball(0, -0.04, 0, 0.4, shade('#e3a55a', '#9a5c2a'), { ry: 0.22, rz: 0.25 });
    for (const x of [-0.18, 0, 0.18])
      c.tube(
        [
          [x - 0.05, 0.13, -0.12, 0.02],
          [x, 0.19, 0, 0.035],
          [x + 0.05, 0.13, 0.12, 0.02],
        ],
        '#f7dfa8',
        { u: 6 },
      );
  },
  baked: c => {
    c.ball(0, -0.04, 0, 0.3, shade('#d98a3c', '#7a4020'), { ry: 0.24 });
    c.ball(0, 0.16, 0.02, 0.13, '#ffe6a0', { ry: 0.06 });
  },
  stew: c => bowl(c, '#b5672f', ['#ffb04e', '#7a4a30', '#e8c79a', '#6fae5a', '#ffb04e', '#e8c79a']),
  broth: c => bowl(c, '#e3cf8a', ['#e4f0f4', '#5fa36a', '#ffb04e', '#e4f0f4', '#5fa36a']),
  pudding: c => bowl(c, '#f0dfc0', ['#7a3cc8', '#7a3cc8', '#9a5cf0', '#7a3cc8', '#9a5cf0']),
  glowsoup: c => {
    bowl(c, [0.35, 0.95, 0.85, 0.5], ['#e2fff0', '#e2fff0', '#ffb04e', '#e2fff0']);
  },
  chilli: c => bowl(c, '#a8302a', ['#ff9a4a', '#ff9a4a', '#7a4a30', '#ffd06a', '#ff9a4a']),
  pie: c => {
    c.skin(
      (u, v) => {
        const r = v < 0.5 ? 0.26 + v * 0.24 : 0.38 - (v - 0.5) * 0.1;
        return [cos(u * TAU) * r, -0.18 + (v < 0.5 ? v * 0.4 : 0.2 + (v - 0.5) * 0.06), -sin(u * TAU) * r];
      },
      18,
      6,
      shade('#e8b46a', '#a86a34'),
    );
    c.skin((u, v) => [cos(u * TAU) * v * 0.34, 0.05 + (1 - v) * 0.05, sin(u * TAU) * v * 0.34], 18, 3, '#d9823a');
    for (let i = -1; i < 2; i++) {
      stick(c, [-0.32, 0.1, i * 0.17], [0.32, 0.1, i * 0.17], 0.03, '#f0c884');
      stick(c, [i * 0.17, 0.11, -0.32], [i * 0.17, 0.11, 0.32], 0.03, '#f0c884');
    }
  },
  grain: c => {
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.2;
      c.tube(
        [
          [0, -0.4, 0, 0.02],
          [a * 0.6, 0, (i % 2) * 0.05, 0.02],
          [a * 1.5, 0.22, 0, 0.02],
        ],
        '#d9b65a',
        { u: 5 },
      );
      for (let j = 0; j < 5; j++)
        c.ball(a * 1.5 + (j % 2 ? 0.04 : -0.04) + a * j * 0.06, 0.14 + j * 0.06, 0, 0.045, '#f5d47a', { ry: 0.065, u: 6, v: 4 });
    }
  },
  grainSeed: c => seeds(c, '#ecc964'),
  cottonSeed: c => seeds(c, '#7a6a5c'),
  bucket: c => pail(c),
  waterBucket: c => pail(c, '#3fb0d8'),
  magmaBucket: c => pail(c, [1, 0.6, 0.2, 0.9]),
  striker: c => {
    c.plate(
      [
        [-0.3, 0.1],
        [-0.1, 0.28],
        [0.24, 0.24],
        [0.3, 0.1],
        [0.1, 0.1],
        [0.06, -0.06],
        [-0.12, -0.02],
      ],
      0.1,
      '#aeb6be',
      { edge: '#e8eef2' },
    );
    c.plate(
      [
        [-0.1, -0.36],
        [0.22, -0.3],
        [0.26, -0.12],
        [0.02, -0.1],
      ],
      0.16,
      '#4c5566',
      { edge: '#8b98ad' },
    );
    for (const [x, y] of [
      [0.3, -0.02],
      [0.36, 0.06],
      [0.24, 0],
    ])
      c.ball(x, y, 0, 0.025, '#ffd27a', { glow: 1 });
  },
  arrow: c => {
    stick(c, [-0.36, -0.36, 0], [0.3, 0.3, 0], 0.022);
    c.plate(
      [
        [0.24, 0.34],
        [0.34, 0.24],
        [0.44, 0.44],
      ],
      0.06,
      '#7d8794',
      { edge: '#c2ccd8' },
    );
    for (const s of [-1, 1])
      c.plate(
        [
          [-0.36, -0.36],
          [-0.22, -0.22],
          [-0.26 + s * 0.1, -0.26 - s * 0.1],
          [-0.42 + s * 0.1, -0.42 - s * 0.1],
        ],
        0.02,
        '#d85a4a',
      );
  },
  bow: c => {
    c.tube(
      [
        [0.16, 0.5, 0, 0.02],
        [-0.08, 0.3, 0, 0.035],
        [-0.2, 0, 0, 0.045],
        [-0.08, -0.3, 0, 0.035],
        [0.16, -0.5, 0, 0.02],
      ],
      shade('#c98a4e', '#7a4826'),
    );
    stick(c, [0.16, 0.49, 0], [0.16, -0.49, 0], 0.008, '#efe6d2');
    c.tube(
      [
        [-0.2, 0.08, 0, 0.055],
        [-0.2, -0.08, 0, 0.055],
      ],
      '#7a3c3c',
    );
  },
  rod: c => {
    c.tube(
      [
        [-0.4, -0.42, 0, 0.035],
        [0, 0, 0, 0.024],
        [0.36, 0.44, 0, 0.01],
      ],
      shade('#c98a4e', '#7a4826'),
    );
    c.tube(
      [
        [0.36, 0.44, 0, 0.006],
        [0.38, 0.1, 0, 0.006],
        [0.36, -0.2, 0, 0.006],
      ],
      '#efe6d2',
      { u: 4 },
    );
    c.ball(0.36, -0.22, 0, 0.05, '#d8453c');
    c.ball(-0.24, -0.22, 0.05, 0.07, '#dd8449', { rz: 0.04 });
  },
  glider: c => {
    for (const s of [-1, 1])
      c.plate(
        [
          [0, 0.18],
          [s * 0.5, 0.3],
          [s * 0.46, 0.02],
          [s * 0.24, -0.02],
          [0, -0.06],
        ],
        0.03,
        s > 0 ? '#e8735a' : '#f3e1b8',
        { bevel: 0.15 },
      );
    stick(c, [0, 0.24, 0], [0, -0.34, 0], 0.02);
    stick(c, [-0.18, -0.28, 0], [0.18, -0.28, 0], 0.02);
    stick(c, [-0.18, -0.28, 0], [-0.3, 0.1, 0], 0.012);
    stick(c, [0.18, -0.28, 0], [0.3, 0.1, 0], 0.012);
  },
  boat: c => {
    c.skin(
      (u, v) => {
        const a = u * TAU,
          p = v * PI * 0.5,
          k = 0.2 + 0.8 * sin(p);
        return [cos(a) * k * 0.46, -0.24 + (1 - cos(p)) * 0.3, -sin(a) * k * 0.3];
      },
      20,
      6,
      (p, n) => mix('#5c3c2a', '#b5825a', clamp(Math.abs(sin(p[0] * 26)) * 0.7 + n[1] * 0.2)),
    );
    c.skin((u, v) => [cos(u * TAU) * v * 0.43, 0.04 - (1 - v) * 0.16, sin(u * TAU) * v * 0.27], 20, 3, '#4a3022');
    c.block(0, 0.02, 0, 0.1, 0.04, 0.5, '#c99a6a', { r: 0.02 });
  },
  shears: c => {
    for (const s of [-1, 1]) {
      c.plate(
        [
          [s * 0.02, -0.02],
          [s * 0.16, 0.4],
          [s * 0.06, 0.42],
          [-s * 0.05, 0.04],
        ],
        0.05,
        '#c3cbd2',
        { edge: '#f2f6f9' },
      );
      c.tube(
        [
          [0, 0, 0, 0.03],
          [-s * 0.14, -0.18, 0, 0.032],
          [-s * 0.17, -0.36, 0, 0.032],
          [-s * 0.05, -0.38, 0, 0.03],
          [-s * 0.02, -0.14, 0, 0.02],
        ],
        '#7a3c3c',
        { u: 6 },
      );
    }
    c.ball(0, 0.02, 0, 0.045, '#dd8449');
  },
  buckler: c => {
    c.skin(
      (u, v) => {
        const r = v * 0.4;
        return [cos(u * TAU) * r, sin(u * TAU) * r, 0.1 * (1 - v * v)];
      },
      20,
      5,
      p => (Math.abs(hypot(p[0], p[1]) - 0.25) < 0.03 ? rgb('#e8b06a') : mix('#7a5238', '#b98a5b', Math.abs(sin(p[0] * 30)))),
    );
    c.skin(
      (u, v) => {
        const a = v * TAU;
        return [cos(u * TAU) * (0.4 + cos(a) * 0.035), sin(u * TAU) * (0.4 + cos(a) * 0.035), sin(a) * 0.035];
      },
      20,
      6,
      '#dd8449',
    );
    c.ball(0, 0, 0.12, 0.09, shade('#ffc48a', '#a85a2a'));
  },
  sunseed: c => {
    c.ball(0, -0.04, 0, 0.26, (p, n) => mix('#ff9a2e', '#fff6c0', clamp(n[1] * 0.5 + 0.6)), { ry: 0.32, glow: 0.8 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      c.tube(
        [
          [cos(a) * 0.2, 0.1, sin(a) * 0.2, 0.03],
          [cos(a) * 0.3, 0.28, sin(a) * 0.3, 0.035],
          [cos(a) * 0.24, 0.42, sin(a) * 0.24, 0.005],
        ],
        '#fff0a8',
        { u: 6, glow: 0.7 },
      );
    }
  },
};
function meat(c, a, b) {
  c.ball(0.06, 0.08, 0, 0.26, shade(b, a), { ry: 0.22, rz: 0.2, tip: 0.3 });
  stick(c, [-0.08, -0.06, 0], [-0.32, -0.32, 0], 0.045, '#f0e8d4');
  for (const k of [-1, 1]) c.ball(-0.34 + k * 0.04, -0.33 - k * 0.04, 0, 0.06, '#fffbee');
}
function fishy(c, a, b) {
  c.tube(
    [
      [-0.4, 0, 0, 0.01],
      [-0.2, 0.02, 0, 0.09],
      [0.08, 0.02, 0, 0.16],
      [0.3, 0, 0, 0.1],
      [0.4, -0.01, 0, 0.02],
    ],
    shade(a, b),
    { sx: 0.5, u: 12 },
  );
  c.plate(
    [
      [-0.34, 0],
      [-0.5, 0.16],
      [-0.46, 0],
      [-0.5, -0.16],
    ],
    0.04,
    a,
  );
  c.plate(
    [
      [-0.04, 0.14],
      [0.12, 0.16],
      [-0.02, 0.3],
    ],
    0.04,
    a,
  );
  c.ball(0.27, 0.05, 0.06, 0.03, '#1b1a2a');
}
function seeds(c, k) {
  for (let i = 0; i < 7; i++)
    c.ball(cos(i * 2.4) * 0.2, -0.05 + sin(i * 1.7) * 0.16, sin(i * 2.4) * 0.12, 0.075, shade(pale(k, 0.3), dark(k, 0.3)), {
      ry: 0.11,
      u: 7,
      v: 5,
      turn: i,
    });
}
function pail(c, f) {
  c.skin(
    (u, v) => {
      const r = 0.2 + v * 0.13;
      return [cos(u * TAU) * r, -0.34 + v * 0.52, -sin(u * TAU) * r];
    },
    16,
    4,
    shade('#eba06c', '#9c4f2a'),
  );
  c.skin((u, v) => [cos(u * TAU) * v * 0.33, f ? 0.12 : -0.2 + v * 0.36, sin(u * TAU) * v * 0.33], 16, 2, f || '#6a3420');
  c.tube(
    [
      [-0.33, 0.16, 0, 0.02],
      [-0.22, 0.4, 0, 0.02],
      [0, 0.48, 0, 0.025],
      [0.22, 0.4, 0, 0.02],
      [0.33, 0.16, 0, 0.02],
    ],
    '#828890',
    { u: 6 },
  );
}
const cache = new Map();
// The shape of anything you can carry that isn't a block, or null if it is one
export function itemShape(i) {
  if (i < 500) return null;
  let g = cache.get(i);
  if (!g) {
    const c = isTool(i)
      ? tool(kindOf(i), tierOf(i))
      : isSuit(i)
        ? wear(slotOf(i), suitOf(i))
        : clay(SHAPES[KEY[i]] || (c => c.ball(0, 0, 0, 0.3, '#ff00ff')));
    cache.set(i, (g = c.geo()));
  }
  return g;
}
export const forget = () => {
  for (const g of cache.values()) g.dispose();
  cache.clear();
};

/* Taking pictures. The studio swaps the world's light for a soft, even one, runs shoot, and puts everything back. */
function studio(look, shoot) {
  const { r, U } = look,
    plain = { uTime: 0, uDay: 1, uCave: 0, uWet: 0, uDark: 0.1, uWind: 0 },
    was = {},
    colours = ['uSunCol', 'uSkyCol', 'uGround'];
  for (const k in plain) {
    was[k] = U[k].value;
    U[k].value = plain[k];
  }
  const old = colours.map(k => U[k].value.clone()),
    sun = U.uSunDir.value.clone(),
    fog = U.uFog.value.clone(),
    hand = U.uHand.value.w,
    shadow = U.uShadowMat?.value.clone();
  U.uSunCol.value.setRGB(1.02, 0.95, 0.82);
  U.uSkyCol.value.setRGB(0.42, 0.47, 0.56);
  U.uGround.value.setRGB(0.24, 0.21, 0.26);
  U.uSunDir.value.set(-0.25, 0.85, 0.75).normalize();
  U.uFog.value.set(900, 999);
  U.uHand.value.w = 0;
  U.uShadowMat?.value.makeTranslation(9, 9, 9);
  r.setClearColor(0, 0);
  r.setScissorTest(false);
  shoot(r);
  r.setRenderTarget(null);
  r.setClearColor(0, 1);
  for (const k in was) U[k].value = was[k];
  colours.forEach((k, i) => U[k].value.copy(old[i]));
  U.uSunDir.value.copy(sun);
  U.uFog.value.copy(fog);
  U.uHand.value.w = hand;
  if (shadow) U.uShadowMat.value.copy(shadow);
}
// Copies part of a picture out of the graphics card. Rows come back upside down.
function develop(r, rt, x, y, w, h) {
  const px = new Uint8Array(w * h * 4),
    cv = document.createElement('canvas'),
    im = new ImageData(w, h);
  cv.width = w;
  cv.height = h;
  r.readRenderTargetPixels(rt, x, y, w, h, px);
  for (let j = 0; j < h; j++) im.data.set(px.subarray((h - 1 - j) * w * 4, (h - j) * w * 4), j * w * 4);
  cv.getContext('2d').putImageData(im, 0, 0);
  return cv;
}
// A portrait of something standing on the ground at zero, looking a little to one side
export function portrait(look, thing, { w = 264, h = 168, turn = 2.6, back = 1 } = {}) {
  const sc = new THREE.Scene(),
    hold = new THREE.Group(),
    cam = new THREE.PerspectiveCamera(26, w / h, 0.1, 90),
    rt = new THREE.WebGLRenderTarget(w * 2, h * 2, { colorSpace: THREE.NoColorSpace });
  let out;
  hold.add(thing);
  hold.rotation.y = turn;
  sc.add(hold);
  sc.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(thing),
    mid = box.getCenter(new THREE.Vector3()),
    size = box.getSize(new THREE.Vector3()),
    far = (max(size.y * 1.12, hypot(size.x, size.z) * 0.72) / (2 * Math.tan(0.227))) * back + hypot(size.x, size.z) * 0.35;
  cam.position.set(mid.x, mid.y + far * 0.22, mid.z + far);
  cam.lookAt(mid);
  studio(look, r => {
    r.setRenderTarget(rt);
    r.clear();
    r.render(sc, cam);
    const big = develop(r, rt, 0, 0, w * 2, h * 2);
    out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const g = out.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(big, 0, 0, w, h);
  });
  hold.remove(thing);
  rt.dispose();
  return out;
}

/* Pictures for the bag and the bar at the bottom: each thing is modelled, lit and photographed once */
export function makeIcons(look, forge, { SIZE = 96 } = {}) {
  const N = 8,
    rt = new THREE.WebGLRenderTarget(SIZE * N, SIZE * N, { colorSpace: THREE.NoColorSpace }),
    sc = new THREE.Scene(),
    hold = new THREE.Group(),
    pics = new Map(),
    skins = look.skin({ double: 1 });
  sc.add(hold);
  const corner = new THREE.OrthographicCamera(-0.82, 0.82, 0.82, -0.82, 0.1, 20),
    front = new THREE.OrthographicCamera(-0.66, 0.66, 0.66, -0.66, 0.1, 20); // blocks are seen from a corner, everything else from the front
  corner.position.set(3, 2.6, 3.4);
  corner.lookAt(0, 0, 0);
  front.position.set(0.9, 1.2, 4);
  front.lookAt(0, 0, 0);
  // Small things, such as flowers, are brought closer so they fill their picture
  const fit = () => {
    const lo = [9, 9, 9],
      hi = [-9, -9, -9];
    for (const m of hold.children) {
      const a = m.geometry.attributes.position.array;
      for (let i = 0; i < a.length; i += 4)
        for (let k = 0; k < 3; k++) {
          const v = a[i + k] / 128 - 0.5;
          lo[k] = min(lo[k], v);
          hi[k] = max(hi[k], v);
        }
    }
    const s = clamp(1.62 / hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), 0.9, 1.7);
    hold.scale.setScalar(s);
    hold.position.set(...lo.map((v, k) => (-(v + hi[k]) / 2) * s));
  };
  const pose = o => {
    hold.clear();
    hold.scale.setScalar(1);
    hold.position.set(0, 0, 0);
    const c = itemShape(o.i);
    if (c) {
      const m = new THREE.Mesh(c, skins);
      if (isTool(o.i)) {
        m.rotation.z = -0.78;
        m.scale.setScalar(0.98);
      }
      hold.add(m);
      return front;
    }
    for (const p of forge.single(o.i | ((o.c || 0) << 10))) {
      const m = new THREE.Mesh(look.geometry(p), look.mats[['solid', 'cut', 'water'][p.k]]);
      m.position.set(-0.5, -0.5, -0.5);
      m.frustumCulled = false;
      hold.add(m);
    }
    fit();
    return corner;
  };
  const id = o => o.i * 16 + (o.c || 0);
  return {
    size: SIZE,
    get: o => pics.get(id(o)),
    // Photographs everything in the list that has no picture yet, up to 64 in one go
    need(list) {
      const todo = new Map();
      for (const o of list) if (o && !pics.has(id(o))) todo.set(id(o), o);
      const all = [...todo.values()];
      while (all.length) {
        const now = all.splice(0, N * N),
          spot = k => [(k % N) * SIZE, ((k / N) | 0) * SIZE];
        studio(look, r => {
          rt.scissorTest = false;
          r.setRenderTarget(rt);
          r.clear(); // a render target has its own drawing area, so the screen's is left alone
          now.forEach((o, k) => {
            const cam = pose(o);
            rt.viewport.set(...spot(k), SIZE, SIZE);
            rt.scissor.copy(rt.viewport);
            rt.scissorTest = true;
            r.setRenderTarget(rt);
            r.render(sc, cam);
            if (o.i < 500)
              for (const m of hold.children) {
                m.geometry.setIndex(null);
                m.geometry.dispose();
              }
          });
          now.forEach((o, k) => pics.set(id(o), develop(r, rt, ...spot(k), SIZE, SIZE)));
        });
      }
    },
    end() {
      rt.dispose();
      skins.dispose();
    },
  };
}
