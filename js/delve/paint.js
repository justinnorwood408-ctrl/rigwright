// Duskdelve's textures. Every one is painted here, by code, on a 128 pixel square that repeats without a seam.
// For solid blocks the fourth channel says how much a region's colour stains it. For leaves and plants it is the cut-out shape.
import { TEX } from './things.js';
export const P = 128;
const N = P * P,
  TAU = Math.PI * 2,
  { min, max, abs, floor, sqrt, sin, cos, hypot } = Math,
  clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t,
  ease = t => t * t * (3 - 2 * t),
  step = (a, b, v) => ease(clamp((v - a) / (b - a)));
const hash = (x, y, s) => {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255),
  mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const ramp = s => {
  const c = s.split(' ').map(rgb),
    t = [];
  for (let i = 0; i < 65; i++) {
    const p = (i / 64) * (c.length - 1),
      k = min(c.length - 2, floor(p));
    t.push(c.length > 1 ? mix(c[k], c[k + 1], p - k) : c[0]);
  }
  return v => t[clamp(v * 64, 0, 64) | 0];
};
// Smooth noise and cracked cells that wrap round at the edge. n is how many times they repeat across the picture.
const noise = (u, v, n, s, m = n) => {
  const x = u * n,
    y = v * m,
    X = floor(x),
    Y = floor(y),
    a = ease(x - X),
    b = ease(y - Y),
    i = ((X % n) + n) % n,
    j = ((Y % m) + m) % m,
    k = (i + 1) % n,
    l = (j + 1) % m;
  return lerp(lerp(hash(i, j, s), hash(k, j, s), a), lerp(hash(i, l, s), hash(k, l, s), a), b);
};
const cloud = (u, v, n, s, o = 4, m = n) => {
  let t = 0,
    a = 0.5,
    w = 0;
  for (let i = 0; i < o; i++) {
    t += noise(u, v, n, s + i * 7, m) * a;
    w += a;
    a *= 0.5;
    n *= 2;
    m *= 2;
  }
  return t / w;
};
const near = [0, 0, 0, 0, 0],
  cells = (u, v, n, s, m = n, j = 0.9) => {
    const x = u * n,
      y = v * m,
      X = floor(x),
      Y = floor(y);
    let a = 9,
      b = 9,
      id = 0,
      dx = 0,
      dy = 0;
    for (let q = -1; q < 2; q++)
      for (let p = -1; p < 2; p++) {
        const i = (((X + p) % n) + n) % n,
          k = (((Y + q) % m) + m) % m,
          ex = X + p + 0.5 + (hash(i, k, s) - 0.5) * j - x,
          ey = Y + q + 0.5 + (hash(i, k, s + 1) - 0.5) * j - y,
          d = ex * ex + ey * ey;
        if (d < a) {
          b = a;
          a = d;
          id = hash(i, k, s + 2);
          dx = ex;
          dy = ey;
        } else if (d < b) b = d;
      }
    near[0] = sqrt(a);
    near[1] = sqrt(b);
    near[2] = id;
    near[3] = dx;
    near[4] = dy;
    return near;
  };

class Sheet {
  // r g b a and height for every dot
  constructor(seed) {
    this.d = new Float32Array(N * 5);
    this.seed = seed;
    let s = seed * 7919 + 13;
    this.r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 5; i++) this.r();
  }
  all(f) {
    for (let y = 0, i = 0; y < P; y++)
      for (let x = 0; x < P; x++, i += 5) {
        const o = f((x + 0.5) / P, (y + 0.5) / P, x, y);
        if (!o) continue;
        const c = o[0];
        this.d[i] = c[0];
        this.d[i + 1] = c[1];
        this.d[i + 2] = c[2];
        this.d[i + 3] = o[2] ?? 0;
        this.d[i + 4] = o[1] ?? 0;
      }
    return this;
  }
  clear(c) {
    const k = rgb(c);
    return this.all(() => [k, 0, 0]);
  } // see-through, but with a sensible colour behind
  dot(x, y, c, a, h, solid = 1) {
    const i = ((((y % P) + P) % P) * P + (((x % P) + P) % P)) * 5,
      d = this.d;
    if (a <= 0) return;
    d[i] = lerp(d[i], c[0], a);
    d[i + 1] = lerp(d[i + 1], c[1], a);
    d[i + 2] = lerp(d[i + 2], c[2], a);
    if (solid) d[i + 3] = max(d[i + 3], a);
    if (h !== undefined) d[i + 4] = lerp(d[i + 4], h, a);
  }
  // An oval with a rounded top. wrap keeps it seamless, and off stops plants poking out of the other side.
  oval(x, y, rx, ry, turn, c, { a = 1, h, dome = 0, wrap = 1, soft = 0.8, solid = 1, dark = 0 } = {}) {
    const R = Math.ceil(max(rx, ry)) + 1,
      e = cos(turn),
      f = sin(turn);
    for (let j = floor(y) - R; j <= y + R; j++)
      for (let i = floor(x) - R; i <= x + R; i++) {
        if (!wrap && (i < 0 || j < 0 || i >= P || j >= P)) continue;
        const p = i - x,
          q = j - y,
          g = (p * e + q * f) / rx,
          k = (q * e - p * f) / ry,
          d = sqrt(g * g + k * k);
        if (d < 1.05)
          this.dot(
            i,
            j,
            dark ? mix(c, [c[0] * 0.5, c[1] * 0.5, c[2] * 0.55], d * d * dark) : c,
            a * clamp((1.03 - d) * min(rx, ry) * soft),
            h === undefined ? undefined : h + dome * sqrt(max(0, 1 - d * d)),
            solid,
          );
      }
  }
  // A tapering stroke that bends
  stroke(x0, y0, x1, y1, bend, w0, w1, c0, c1 = c0, o = {}) {
    const L = hypot(x1 - x0, y1 - y0),
      n = max(3, Math.ceil(L / max(0.7, min(w0, w1) * 0.5))),
      nx = -(y1 - y0) / (L || 1),
      ny = (x1 - x0) / (L || 1);
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        k = sin((t * Math.PI) / 2) * t * bend,
        w = max(0.55, lerp(w0, w1, t));
      this.oval(lerp(x0, x1, t) + nx * k, lerp(y0, y1, t) + ny * k, w, w, 0, mix(c0, c1, t), o);
    }
    return [x1 + nx * bend, y1 + ny * bend];
  }
  poly(pts, c, { a = 1, h, wrap = 0 } = {}) {
    const ys = pts.map(p => p[1]),
      xs = pts.map(p => p[0]);
    for (let y = floor(min(...ys)); y <= max(...ys); y++)
      for (let x = floor(min(...xs)); x <= max(...xs); x++) {
        if (!wrap && (x < 0 || y < 0 || x >= P || y >= P)) continue;
        let k = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++)
          if (
            pts[i][1] > y + 0.5 !== pts[j][1] > y + 0.5 &&
            x + 0.5 < ((pts[j][0] - pts[i][0]) * (y + 0.5 - pts[i][1])) / (pts[j][1] - pts[i][1]) + pts[i][0]
          )
            k = !k;
        if (k) this.dot(x, y, c, a, h);
      }
  }
  // Light from the upper left, with shade gathered in the hollows
  light(k = 1, hollow = 0.5, warm = 0.06) {
    const d = this.d,
      H = i => d[i * 5 + 4],
      o = new Float32Array(N),
      b = new Float32Array(N),
      t = new Float32Array(N),
      R = 3;
    for (let y = 0; y < P; y++)
      for (let x = 0; x < P; x++) {
        let s = 0;
        for (let e = -R; e <= R; e++) s += H(y * P + ((x + e) & 127));
        t[y * P + x] = s / (R * 2 + 1);
      }
    for (let y = 0; y < P; y++)
      for (let x = 0; x < P; x++) {
        let s = 0;
        for (let e = -R; e <= R; e++) s += t[((y + e) & 127) * P + x];
        b[y * P + x] = s / (R * 2 + 1);
      }
    for (let y = 0; y < P; y++)
      for (let x = 0; x < P; x++) {
        const i = y * P + x,
          gx = H(y * P + ((x + 1) & 127)) - H(y * P + ((x - 1) & 127)),
          gy = H(((y + 1) & 127) * P + x) - H(((y - 1) & 127) * P + x);
        o[i] = (gx * 0.6 + gy * 0.8) * k * 6 + (H(i) - b[i]) * hollow * 4;
      }
    for (let i = 0; i < N; i++) {
      const s = clamp(o[i], -0.55, 0.6),
        q = 1 + s;
      d[i * 5] *= q + s * warm;
      d[i * 5 + 1] *= q;
      d[i * 5 + 2] *= q - s * warm;
    }
    return this;
  }
  bytes(out, at) {
    for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) out[at + i * 4 + k] = clamp(this.d[i * 5 + k]) * 255;
  }
}

/* Families of picture */
const facets = (u, v, n, s, m) => {
  const c = cells(u, v, n, s, m),
    a = c[2] * TAU;
  return [0.5 + (c[3] * cos(a) + c[4] * sin(a)) * 0.55 + (c[2] - 0.5) * 0.35, c[1] - c[0], c[2]];
};
const rock = (s, col, { n = 5, m = n, rough = 0.5, crack = 0.05, band = 0, fleck } = {}) => {
  const r = ramp(col),
    F = fleck && rgb(fleck);
  return new Sheet(s)
    .all((u, v) => {
      const wx = u + (cloud(u, v, 4, s + 50, 3) - 0.5) * 0.09,
        wy = v + (cloud(u, v, 4, s + 60, 3) - 0.5) * 0.09,
        f = facets(wx, wy, n, s, m),
        g = facets(wx, wy, n * 2, s + 9, m * 2),
        c = cloud(u, v, 6, s + 20, 4),
        k = step(0, crack, f[1]);
      let h = f[0] * 0.55 + g[0] * 0.2 + c * rough * 0.6 + (band ? sin((v + (c - 0.5) * 0.1) * TAU * band) * 0.1 : 0);
      h = h * (0.55 + 0.45 * k);
      let o = r(h * 0.8 + (c - 0.5) * 0.5 + 0.05);
      if (F && hash((u * P) | 0, (v * P) | 0, s + 3) > 0.9975) {
        o = F;
        h += 0.15;
      }
      return [o, h];
    })
    .light(0.55, 0.5);
};
const soil = (s, col, { bits = 60, stone = '#8c8078', size = 3 } = {}) => {
  const r = ramp(col),
    S = new Sheet(s).all((u, v) => {
      const a = cloud(u, v, 5, s, 5),
        b = cloud(u, v, 22, s + 5, 2),
        h = a * 0.6 + b * 0.4;
      return [r(h * 1.25 - 0.12), h * 0.8];
    });
  for (let i = 0; i < bits; i++) {
    const z = 0.8 + S.r() * size,
      c = mix(r(S.r()), rgb(stone), S.r() * 0.7);
    S.oval(S.r() * P, S.r() * P, z * 1.3, z, S.r() * 3, c, { h: 0.5, dome: 0.4 });
  }
  return S.light(0.7, 0.5);
};
const pebbles = (s, col, n, gap) => {
  const r = ramp(col),
    g = rgb(gap);
  return new Sheet(s)
    .all((u, v) => {
      const c = cells(u + (noise(u, v, 8, s) - 0.5) * 0.03, v, n, s),
        k = c[1] - c[0],
        id = c[2],
        h = step(0.02, 0.4, k);
      return [k < 0.06 ? g : mix(r(id), r(id * 0.6 + 0.3), noise(u, v, 24, s + 2)), h * 0.9];
    })
    .light(0.6, 0.7);
};
const ore = (s, base, f) => {
    const S = base();
    f(S, S.r);
    return S;
  },
  SL = () => rock(3, '#3c4759 #566579 #74859a #94a4b4', { n: 4, m: 6, band: 2 }),
  NR = () => rock(11, '#171829 #262942 #3a3d5c #565a80', { n: 4, m: 5, crack: 0.07, fleck: '#8b86d8' });
const grain = (u, v, s, k = 1) => {
  const w = cloud(u, v, 2, s, 3, 9),
    l = noise(u + w * 0.06, v, 3, s + 4, 40) * 0.6 + noise(u, v, 5, s + 6, 84) * 0.4;
  return l * k + (1 - k) * 0.5;
};
const bark = (s, col, { ridge = 11, knots = 2, rough = 1, flat = 0 } = {}) => {
  const r = ramp(col),
    S = new Sheet(s).all((u, v) => {
      const w = u + (cloud(u, v, 3, s, 3, 4) - 0.5) * 0.13,
        k = abs(((((w * ridge + noise(u, v, 4, s + 3, 5) * 0.8) % 1) + 1) % 1) - 0.5) * 2,
        c = cloud(u, v, 9, s + 8, 3, 14),
        cut = noise(w, v, ridge, s + 11, 9),
        h = clamp(ease(k) * 0.75 + c * 0.4 * rough - (cut > 0.78 ? 0.3 : 0)) * (1 - flat) + flat * (0.5 + (c - 0.5) * 0.5);
      return [r(0.18 + h * 0.72), h * 0.42];
    });
  for (let i = 0; i < knots; i++) {
    const x = S.r() * P,
      y = S.r() * P,
      z = 5 + S.r() * 4;
    for (let k = 3; k >= 0; k--) S.oval(x, y, z * (k + 1) * 0.3, z * (k + 1) * 0.42, 0, r(k % 2 ? 0.75 : 0.15), { h: k % 2 ? 0.8 : 0.2 });
  }
  return S.light(0.6, 0.6);
};
const rings = (s, col, rim) => {
  const r = ramp(col),
    R = ramp(rim);
  return new Sheet(s)
    .all((u, v) => {
      const x = u - 0.5,
        y = v - 0.5,
        d = max(abs(x), abs(y)) * 0.55 + hypot(x, y) * 0.5,
        w = d + (cloud(u, v, 4, s, 3) - 0.5) * 0.07,
        k = sin(w * 95) * 0.5 + 0.5,
        a = Math.atan2(y, x),
        split = step(0.02, 0, abs(sin(a * 2.5 + s)) * d) * 0.4;
      return d > 0.455 ? [R(cloud(u, v, 14, s + 3, 2)), 0.75] : [r(0.35 + k * 0.4 + (noise(u, v, 20, s + 5) - 0.5) * 0.25 - split), 0.45 + k * 0.1];
    })
    .light(0.45, 0.5);
};
const planks = (s, col, { rows = 4, nails = '#4b4a50', carve } = {}) => {
  const r = ramp(col),
    S = new Sheet(s).all((u, v) => {
      const j = floor(v * rows),
        f = v * rows - j,
        off = hash(j, 1, s),
        b = (u + off) % 1,
        seam = min(f, 1 - f) / rows,
        end = min(b, 1 - b),
        t = hash(j, 2, s) * 0.22,
        g = grain(u + j * 0.31, v, s + j),
        h = step(0, 0.02, seam) * step(0, 0.012, end),
        e = h < 0.5 ? 0 : 1;
      return [e ? r(0.3 + t + g * 0.42) : r(0), h * (0.55 + g * 0.25)];
    });
  if (nails)
    for (let j = 0; j < rows; j++) {
      const x = (1 - hash(j, 1, s)) * P,
        y = ((j + 0.5) * P) / rows;
      for (const d of [-5, 5]) S.oval(x + d, y, 1.7, 1.7, 0, rgb(nails), { h: 0.9, dome: 0.3 });
    }
  carve?.(S);
  return S.light(0.5, 0.5);
};
const bricks = (s, col, mortar, { rows = 4, wide = 2, rough = 0.5, uneven = 0, bevel = 0.1, deco } = {}) => {
  const r = ramp(col),
    M = ramp(mortar),
    S = new Sheet(s).all((u, v) => {
      const j = floor(v * rows),
        n = uneven && hash(j, 5, s) < 0.5 ? wide + 1 : wide,
        x = u * n + (j % 2) * 0.5 + (uneven ? hash(j, 6, s) * 0.3 : 0),
        i = ((floor(x) % n) + n) % n,
        f = x - floor(x),
        g = v * rows - j,
        e = min(min(f, 1 - f) / n, min(g, 1 - g) / rows) + (noise(u, v, 20, s + 3) - 0.5) * 0.008,
        k = step(0.012, 0.012 + bevel * 0.3, e),
        c = cloud(u, v, 8, s + 7, 4),
        t = hash(i, j, s + 9);
      return e < 0.013 ? [M(c), 0.15] : [r(0.25 + t * 0.4 + (c - 0.5) * rough), 0.35 + k * 0.35 + c * rough * 0.25];
    });
  deco?.(S);
  return S.light(0.6, 0.5);
};
const metal = (s, col, { plate = 1, rivet = 1 } = {}) => {
  const r = ramp(col),
    S = new Sheet(s).all((u, v) => {
      const e = min(u, 1 - u, v, 1 - v),
        k = plate ? step(0.02, 0.06, e) * step(0.13, 0.1, e) * 0.25 + step(0, 0.03, e) * 0.3 : 0.4,
        c = cloud(u, v, 5, s, 4),
        b = noise(u, v, 3, s + 2, 90);
      return [r(0.32 + c * 0.35 + b * 0.2 + (0.5 - v) * 0.15 + k * 0.2), k + c * 0.15];
    });
  if (rivet) for (const x of [10, 118]) for (const y of [10, 118]) S.oval(x, y, 4, 4, 0, r(0.8), { h: 0.8, dome: 0.5 });
  return S.light(0.7, 0.4);
};
const cap = (s, col, spot) => {
    const r = ramp(col),
      S = new Sheet(s).all((u, v) => {
        const c = cloud(u, v, 4, s, 4),
          d = noise(u, v, 26, s + 3);
        return [r(0.25 + c * 0.55 + d * 0.12), c * 0.5];
      });
    for (let i = 0; i < 9; i++) {
      const x = S.r() * P,
        y = S.r() * P,
        z = 4 + S.r() * 9;
      S.oval(x, y, z, z * (0.8 + S.r() * 0.3), S.r() * 3, rgb(spot), { h: 0.55, dome: 0.35, soft: 0.3 });
    }
    return S.light(0.5, 0.4);
  },
  gills = (s, col) => {
    const r = ramp(col);
    return new Sheet(s)
      .all((u, v) => {
        const k = abs((((u + sin(v * TAU) * 0.02) * 16) % 1) - 0.5) * 2;
        return [r(k * 0.8 + noise(u, v, 9, s) * 0.2), k * 0.7];
      })
      .light(0.4, 0.6);
  };
// Leaves are painted pale, then stained by the region they grow in
const leaf = (S, x, y, z, a, c, o = {}) => {
  const d = mix(c, [1, 1, 1], 0.2),
    e = cos(a) * z,
    f = sin(a) * z;
  S.oval(x, y, z, z * 0.46, a, c, { h: o.h ?? 0.5, dome: 0.35, dark: 0.3, ...o });
  S.stroke(x - e * 0.8, y - f * 0.8, x + e * 0.8, y + f * 0.8, 0, 0.7, 0.5, d, d, { ...o, h: undefined, a: 0.55 });
};
const canopy = s => {
  const S = new Sheet(s).clear('#8a9a80');
  for (let i = 0; i < 175; i++) {
    const k = i / 175,
      b = 0.34 + k * 0.5 + S.r() * 0.16;
    leaf(S, S.r() * P, S.r() * P, 7 + S.r() * 6, S.r() * TAU, [b * 0.96, b, b * 0.86], { h: k });
  }
  return S.light(0.35, 0.4);
};
const bush = (s, n = 66, z0 = 9) => {
  const S = new Sheet(s).clear('#8a9a80');
  for (let i = 0; i < n; i++) {
    const k = i / n,
      a = S.r() * TAU,
      d = sqrt(S.r()) * 47 * (1 - k * 0.25),
      b = 0.46 + k * 0.36 + S.r() * 0.18,
      z = z0 + S.r() * 5;
    leaf(S, 64 + cos(a) * d, 64 + sin(a) * d * 0.9, z, a + (S.r() - 0.5) * 1.4, [b * 0.97, b, b * 0.84], { h: k, wrap: 0 });
  }
  return S.light(0.3, 0.3);
};
const needles = (s, spray) => {
  const S = new Sheet(s).clear('#7d938c');
  for (let i = 0; i < (spray ? 26 : 60); i++) {
    const a = spray ? (i / 26) * TAU + S.r() * 0.3 : S.r() * TAU,
      x = spray ? 64 : S.r() * P,
      y = spray ? 64 : S.r() * P,
      L = spray ? 40 + S.r() * 20 : 16 + S.r() * 14,
      k = i / 60,
      b = 0.45 + k * 0.45 + S.r() * 0.15;
    for (let j = 2; j < 12; j++) {
      const t = j / 12,
        px = x + cos(a) * L * t,
        py = y + sin(a) * L * t,
        n = (spray ? 15 : 9) * (1.1 - t * 0.8);
      for (const e of [-1, 1])
        S.stroke(px, py, px + cos(a + e * 0.8) * n, py + sin(a + e * 0.8) * n, 0, 1.15, 0.6, [b * 0.75, b * 0.88, b * 0.85], [b, b * 1.06, b], {
          h: k,
          wrap: !spray,
        });
    }
    S.stroke(x, y, x + cos(a) * L, y + sin(a) * L, 0, 1.6, 0.8, [0.42, 0.36, 0.32], undefined, { wrap: !spray });
  }
  return S.light(0.25, 0.3);
};
// Plants stand on the bottom edge
const G1 = rgb('#5d8a4c'),
  G2 = rgb('#b9dc86'),
  plant = (s, f, back = '#7da06a') => {
    const S = new Sheet(s).clear(back);
    f(S, S.r);
    return S.light(0.3, 0.3);
  },
  W0 = { wrap: 0 },
  grey = b => [b * 0.96, b, b * 0.88];
const stalks = (S, n, top, c0, c1, w = 2.6, spread = 46) => {
  const o = [];
  for (let i = 0; i < n; i++) {
    const x = 64 + (S.r() - 0.5) * spread * 1.5,
      h = top * (0.7 + S.r() * 0.3);
    o.push(S.stroke(x, 130, x + (x - 64) * 0.5 + (S.r() - 0.5) * 14, 128 - h, (S.r() - 0.5) * 26, w, 0.8, c0, c1, W0));
  }
  return o;
};
const flower = (s, f) =>
    plant(s, (S, r) => {
      for (let i = 0; i < 6; i++) {
        const x = 52 + r() * 24,
          d = r() < 0.5 ? -1 : 1;
        S.stroke(x, 130, x + d * (16 + r() * 20), 128 - 18 - r() * 26, d * 8, 3.4, 0.8, G1, G2, W0);
      }
      f(S, r);
    }),
  petals = (S, x, y, n, L, w, c, c2, o = 0) => {
    for (let i = 0; i < n; i++) {
      const a = o + (i / n) * TAU;
      S.oval(x + cos(a) * L * 0.62, y + sin(a) * L * 0.55, L * 0.6, w, a, mix(c, c2, (i % 2) * 0.5), { h: 0.4, dome: 0.4, dark: 0.35, wrap: 0 });
    }
  };
const cropArt = {
  grain: (S, r, k) => {
    const g = mix(rgb('#6d9a4e'), rgb('#d9b04c'), k * 0.33);
    for (const [x, y] of stalks(S, 9 + k * 2, 40 + k * 26, mix(g, G1, 0.5), g, 2.3, 60))
      if (k > 1)
        for (let i = 0; i < 7; i++)
          S.oval(x + (i % 2 ? 3 : -3), y + i * 4 - 4, 3.6, 2.2, i % 2 ? 0.7 : -0.7, k > 2 ? rgb('#f0cd6a') : rgb('#c6c062'), {
            h: 0.5,
            dome: 0.4,
            wrap: 0,
          });
  },
  root: (S, r, k) => {
    for (let i = 0; i < 5 + k * 2; i++) {
      const a = -Math.PI / 2 + (i / (4 + k * 2) - 0.5) * 2.1,
        L = 26 + k * 21 + r() * 10,
        x = 64 + cos(a) * L,
        y = 118 + sin(a) * L;
      S.stroke(64 + (r() - 0.5) * 14, 128, x, y, 6, 2.6, 1.4, rgb('#b9567a'), rgb('#8fb457'), W0);
      for (let j = 0; j < 3; j++)
        leaf(
          S,
          lerp(64, x, 0.55 + j * 0.2),
          lerp(124, y, 0.55 + j * 0.2),
          8 + k * 2,
          a + (j - 1) * 0.8,
          mix(rgb('#4f9458'), rgb('#9fcf6a'), r()),
          W0,
        );
    }
    if (k > 2) for (const x of [48, 66, 84]) S.oval(x, 121, 9, 8, 0, rgb('#f09a3c'), { h: 0.6, dome: 0.6, wrap: 0, dark: 0.4 });
  },
  cotton: (S, r, k) => {
    for (const [x, y] of stalks(S, 4 + k, 34 + k * 24, rgb('#7a5a44'), rgb('#7fa05a'), 2.4, 44)) {
      for (let j = 0; j < 3; j++) leaf(S, x + (r() - 0.5) * 22, y + 10 + j * 13, 8, r() * 3, mix(G1, G2, r()), W0);
      if (k > 1)
        for (let j = 0; j < 4; j++)
          S.oval(x + (j - 1.5) * 4, y + (j % 2) * 5, k > 2 ? 7 : 4, k > 2 ? 6.5 : 4, 0, k > 2 ? [1, 0.99, 0.95] : rgb('#b8cf8a'), {
            h: 0.5,
            dome: 0.5,
            wrap: 0,
            dark: 0.2,
          });
    }
  },
};

const runes = (S, c, n = 1, a = 1) => {
  const R = S.r;
  for (let i = 0; i < n; i++) {
    const x = n > 1 ? 32 + (i % 2) * 64 : 64,
      y = n > 1 ? 32 + (i >> 1) * 64 : 64,
      z = n > 1 ? 16 : 30,
      p = [
        [0, -1],
        [0.8, -0.3],
        [0.5, 0.8],
        [-0.5, 0.8],
        [-0.8, -0.3],
        [0, 0],
      ].map(([a, b]) => [x + a * z, y + b * z]),
      o = { h: 0.1, a };
    const pick = [
      [0, 5],
      [5, 2],
      [5, 3],
      [1, 4],
      [0, 1],
      [4, 0],
      [2, 3],
    ].filter(() => R() < 0.72);
    for (const [a, b] of pick) S.stroke(...p[a], ...p[b], 0, z * 0.1 + 0.6, z * 0.1 + 0.6, c, c, o);
    S.oval(x, y, z * 0.2, z * 0.2, 0, c, o);
  }
};
const HAZEL = '#5a3d2a #8a6243 #b98a5b #d9b07c',
  AMBER = '#6d3424 #a85a36 #d38a50 #eeb678',
  PINE = '#4a3a34 #7d6250 #a98a6c #cdb393',
  CAPW = '#5c4f68 #8f80a0 #bbaac8 #ded2e4';
const door = (s, col, top) =>
  planks(s, col, {
    rows: 1,
    nails: 0,
    carve: S => {
      const r = ramp(col);
      for (const x of [0, 32, 64, 96])
        for (let y = 0; y < P; y++) {
          S.dot(x, y, r(0), 0.9, 0.1);
          S.dot(x + 1, y, r(0.05), 0.6, 0.2);
        }
      for (const y of [14, 100]) for (let x = 4; x < 124; x++) for (let j = -5; j < 6; j++) S.dot(x, y + j, r(0.18 + (j + 5) * 0.02), 1, 0.9);
      if (top) {
        S.oval(64, 60, 27, 27, 0, r(0.12), { h: 1 });
        S.oval(64, 60, 21, 21, 0, rgb('#a9d8ea'), { h: 0.3 });
        S.d.forEach(() => {});
        for (let y = 34; y < 86; y++) S.dot(64, y, r(0.12), 1, 0.9);
        for (let x = 38; x < 90; x++) S.dot(x, 60, r(0.12), 1, 0.9);
      } else S.oval(108, 40, 6, 6, 0, rgb('#e3b04b'), { h: 1, dome: 0.8, dark: 0.5 });
    },
  });
const whole = S => {
  for (let i = 0; i < N; i++) S.d[i * 5 + 3] = 1;
  return S;
};

/* One entry a texture */
const ART = {
  turf: () => {
    const S = new Sheet(1).all((u, v) => {
      const c = cloud(u, v, 4, 5, 4),
        b = 0.5 + c * 0.22;
      return [grey(b), c * 0.4, 1];
    });
    for (let i = 0; i < 1500; i++) {
      const x = S.r() * P,
        y = S.r() * P,
        k = i / 1500,
        b = 0.5 + k * 0.3 + S.r() * 0.2,
        a = -Math.PI / 2 + (S.r() - 0.5) * 1.7,
        L = 3.5 + S.r() * 5;
      S.stroke(x, y, x + cos(a) * L, y + sin(a) * L, 1, 1.3, 0.6, grey(b * 0.8), grey(b), { h: 0.3 + k * 0.4 });
    }
    for (let i = 0; i < 16; i++) S.oval(S.r() * P, S.r() * P, 1.5, 1.5, 0, grey(1), { h: 0.8 });
    return S.light(0.4, 0.5);
  },
  loam: () => soil(2, '#43302f #5f4338 #7d5a45 #9a7656'),
  slate: SL,
  turfSide: () => {
    const S = ART.loam();
    for (let i = 0; i < N; i++) S.d[i * 5 + 3] = 0;
    for (let i = 0; i < 420; i++) {
      const x = S.r() * P,
        k = i / 420,
        L = 12 + noise(x / P, 0.3, 9, 4) * 26 + S.r() * 12,
        b = 0.42 + k * 0.34 + S.r() * 0.16;
      for (let y = 0; y < L; y++) {
        const w = 1.8 * (1 - y / L) + 0.5;
        S.oval(x + sin(y * 0.12 + i) * 1.4, y, w, 1, 0, grey(b * (1 - (y / L) * 0.3)), { h: 0.9 });
      }
    }
    return S;
  },
  frostSide: () => {
    const S = ART.loam(),
      a = rgb('#f4f9ff'),
      b = rgb('#c3d8ee');
    for (let i = 0; i < N; i++) S.d[i * 5 + 3] = 0;
    for (let x = 0; x < P; x++) {
      const L = 22 + noise(x / P, 0.2, 5, 8) * 22 + noise(x / P, 0.6, 14, 9) * 9;
      for (let y = 0; y < L; y++) S.dot(x, y, mix(a, b, step(L - 14, L, y)), 1, 0.9, 0);
    }
    return S;
  },
  sand: () => {
    const r = ramp('#d3b98c #e6d1a4 #f3e4bf #fbf2da');
    return new Sheet(4)
      .all((u, v) => {
        const w = cloud(u, v, 3, 4, 3),
          k = sin((v * 7 + w * 2.6 + sin(u * TAU) * 0.25) * TAU) * 0.5 + 0.5,
          f = hash((u * P) | 0, (v * P) | 0, 4);
        return [f > 0.985 ? rgb('#b89a78') : f < 0.008 ? [1, 1, 1] : r(0.25 + k * 0.35 + w * 0.3 + (f - 0.5) * 0.16), k * 0.3 + w * 0.3];
      })
      .light(0.4, 0.3);
  },
  sandrock: () => {
    const r = ramp('#a9694c #c98a5e #dba877 #ecc896 #f4dcb4'),
      S = new Sheet(5).all((u, v) => {
        const w = cloud(u, v, 3, 15, 4),
          y = v + (w - 0.5) * 0.1,
          b = noise(0.3, y, 1, 25, 11) * 0.75 + noise(0.3, y, 1, 26, 25) * 0.25,
          e = noise(u, y, 6, 27, 22),
          k = noise(0.3, y, 1, 28, 11) > 0.72 ? 0.16 : 0;
        return [r(b * 0.9 + (e - 0.5) * 0.25), b * 0.5 + e * 0.3 - k];
      });
    return S.light(0.7, 0.6);
  },
  shingle: () => pebbles(6, '#6e6a72 #8f8a8c #b3a99e #cfc3ae #8396a4', 9, '#4b464c'),
  snow: () => {
    const r = ramp('#cfe0f2 #e4effb #f6faff #ffffff');
    return new Sheet(7)
      .all((u, v) => {
        const c = cloud(u, v, 4, 7, 4),
          f = hash((u * P) | 0, (v * P) | 0, 7);
        return [f > 0.994 ? [1, 1, 1] : r(c * 1.1), c * 0.5];
      })
      .light(0.6, 0.4);
  },
  ice: () => {
    const r = ramp('#6fb4d8 #93cfe8 #b6e4f3 #dbf5fb'),
      S = new Sheet(8).all((u, v) => {
        const c = cloud(u, v, 3, 8, 4),
          f = cells(u + c * 0.1, v, 3, 8),
          k = step(0.03, 0, f[1] - f[0]);
        return [mix(r(c), [1, 1, 1], k * 0.75), c * 0.3 + k * 0.2];
      });
    for (let i = 0; i < 22; i++) S.oval(S.r() * P, S.r() * P, 1.5 + S.r() * 2, 1.5 + S.r() * 2, 0, [1, 1, 1], { a: 0.45 });
    return S.light(0.4, 0.3);
  },
  clay: () => {
    const r = ramp('#7187a6 #8a9fba #a4b7cc #bccbdb');
    return new Sheet(9)
      .all((u, v) => {
        const c = cloud(u, v, 3, 9, 4, 9),
          k = cells(u, v, 4, 10);
        return [r(c * 0.9 + 0.05 - step(0.05, 0, k[1] - k[0]) * 0.2), c * 0.5 + step(0, 0.06, k[1] - k[0]) * 0.12];
      })
      .light(0.6, 0.5);
  },
  nightrock: NR,
  marble: () => {
    const r = ramp('#c5bfcb #dcd8df #efedf0 #fdfcfc');
    return new Sheet(12)
      .all((u, v) => {
        const c = cloud(u, v, 3, 12, 5),
          k = abs(sin((u + v + c * 1.1) * TAU)),
          e = abs(sin((u * 2 - v + cloud(u, v, 4, 13, 4) * 1.3) * TAU)),
          g = step(0.12, 0, k) * 0.8 + step(0.05, 0, e) * 0.5;
        return [mix(mix(r(c * 0.8 + 0.2), rgb('#8d93ab'), g * 0.7), rgb('#c9a86a'), step(0.018, 0, k) * 0.6), 0.5 - g * 0.1];
      })
      .light(0.4, 0.3);
  },
  chalk: () => rock(13, '#cfcabd #e3dfd2 #f2efe5 #fbfaf4', { n: 3, m: 5, rough: 0.6, crack: 0.03 }),
  chalkflint: () =>
    ore(14, ART.chalk, (S, r) => {
      for (let i = 0; i < 7; i++) {
        const x = r() * P,
          y = r() * P,
          z = 6 + r() * 7;
        S.oval(x, y, z * 1.3, z, r() * 3, rgb('#e8e2d2'), { h: 0.7, dome: 0.3 });
        S.oval(x, y, z, z * 0.7, r() * 3, rgb('#3e4552'), { h: 0.8, dome: 0.5, dark: 0.5 });
      }
      S.light(0.3, 0.3);
    }),
  firm: () => rock(15, '#0b0a16 #17152a #2a2545 #433a66', { n: 3, crack: 0.1, fleck: '#d8c8ff' }),
  mud: () => {
    const r = ramp('#332c3c #463d4e #5b5060 #776a78');
    return new Sheet(16)
      .all((u, v) => {
        const c = cloud(u, v, 4, 16, 5),
          p = step(0.38, 0.3, c);
        return [mix(r(c), rgb('#7e95a8'), p * 0.5), p ? 0.2 : c * 0.7];
      })
      .light(0.8, 0.5);
  },
  ash: () => {
    const r = ramp('#6c6078 #857892 #a296ac #c0b6c6');
    return new Sheet(17)
      .all((u, v) => {
        const c = cloud(u, v, 5, 17, 5),
          k = sin((v * 5 + c * 2.4) * TAU) * 0.5 + 0.5,
          f = hash((u * P) | 0, (v * P) | 0, 17);
        return [f > 0.99 ? rgb('#e8dff0') : r(c * 0.7 + k * 0.2 + (f - 0.5) * 0.14), c * 0.4 + k * 0.2];
      })
      .light(0.5, 0.4);
  },
  gloomrock: () => rock(18, '#2b2239 #41344f #5b4a6c #7a668c', { n: 4, crack: 0.08, fleck: '#63e0cf' }),
  glowmoss: () => {
    const S = new Sheet(19).all((u, v) => {
      const c = cloud(u, v, 5, 19, 4);
      return [ramp('#0d3a41 #14535a #1f726f')(c), c * 0.5];
    });
    for (let i = 0; i < 420; i++) {
      const k = S.r();
      S.oval(S.r() * P, S.r() * P, 1.2 + k * 2, 1 + k * 1.7, 0, mix(rgb('#1b6a68'), rgb('#6fe0c2'), k * k * S.r() * 1.5), {
        h: 0.4 + k * 0.4,
        dome: 0.3,
      });
    }
    return S.light(0.5, 0.5);
  },
  glowmossSide: () => {
    const S = ART.gloomrock(),
      M = ART.glowmoss();
    for (let x = 0; x < P; x++) {
      const L = 16 + noise(x / P, 0.4, 7, 3) * 34;
      for (let y = 0; y < L; y++) {
        const i = (y * P + x) * 5;
        S.dot(x, y, [M.d[i], M.d[i + 1], M.d[i + 2]], 1, 0.9, 0);
      }
    }
    return S;
  },
  emberrock: () => {
    const r = ramp('#1d1220 #35202c #553040'),
      g = ramp('#5b1f1c #d9461f #ff9a3a #ffe08a');
    return new Sheet(20)
      .all((u, v) => {
        const c = cloud(u, v, 5, 20, 4),
          k = cells(u + (c - 0.5) * 0.1, v + (c - 0.5) * 0.1, 4, 20),
          e = k[1] - k[0],
          b = step(0.2, 0, e);
        return [e < 0.16 ? g(b) : r(c + 0.1), e < 0.16 ? 0.2 : 0.5 + c * 0.4];
      })
      .light(0.4, 0.3);
  },
  coalore: () =>
    ore(21, SL, (S, r) => {
      for (let i = 0; i < 26; i++) {
        const x = i * 5,
          y = 60 + sin((i / 26) * TAU) * 12 + (r() - 0.5) * 14,
          z = 6 + r() * 8;
        S.poly(
          [
            [x - z, y],
            [x - z * 0.3, y - z * 0.8],
            [x + z * 0.8, y - z * 0.5],
            [x + z, y + z * 0.3],
            [x, y + z * 0.8],
          ],
          mix(rgb('#14161f'), rgb('#3c4152'), r() * r()),
          { h: 0.5 + r() * 0.5, wrap: 1 },
        );
      }
      S.light(0.4, 0.3);
    }),
  ...Object.fromEntries(
    [
      ['copperore', SL],
      ['nightcopper', NR],
    ].map(([k, b]) => [
      k,
      () =>
        ore(22, b, (S, r) => {
          for (let c = 0; c < 4; c++) {
            const X = 24 + (c % 2) * 66 + r() * 16,
              Y = 26 + (c >> 1) * 62 + r() * 18;
            for (let i = 0; i < 7; i++) {
              const a = r() * TAU,
                d = r() * 14,
                z = 4 + r() * 6;
              S.oval(X + cos(a) * d, Y + sin(a) * d, z, z * 0.85, r() * 3, mix(rgb('#c2632e'), rgb('#ffb36e'), r()), {
                h: 0.6,
                dome: 0.6,
                dark: 0.45,
              });
              if (r() < 0.3) S.oval(X + cos(a) * d + 3, Y + sin(a) * d + 4, 2.4, 1.7, 0, rgb('#58b59a'), { h: 0.9 });
            }
          }
          S.light(0.3, 0.3);
        }),
    ]),
  ),
  ...Object.fromEntries(
    [
      ['ironore', SL],
      ['nightiron', NR],
    ].map(([k, b]) => [
      k,
      () =>
        ore(23, b, (S, r) => {
          for (let i = 0; i < 13; i++) {
            const x = r() * P,
              y = r() * P,
              z = 6 + r() * 9,
              a = r() * TAU,
              q = [0, 1, 2, 3, 4].map(j => {
                const e = a + (j / 5) * TAU,
                  d = z * (0.6 + r() * 0.5);
                return [x + cos(e) * d, y + sin(e) * d * 0.8];
              });
            S.poly(
              q.map(([a, b]) => [a + 2, b + 2]),
              rgb('#5d3a34'),
              { h: 0.4, wrap: 1 },
            );
            S.poly(q, mix(rgb('#b98a78'), rgb('#f0dccb'), r()), { h: 0.9, wrap: 1 });
          }
          S.light(0.4, 0.3);
        }),
    ]),
  ),
  ...Object.fromEntries(
    [
      ['silverore', SL],
      ['nightsilver', NR],
    ].map(([k, b]) => [
      k,
      () =>
        ore(24, b, (S, r) => {
          for (let i = 0; i < 6; i++) {
            let x = r() * P,
              y = r() * P,
              a = r() * TAU;
            for (let j = 0; j < 9; j++) {
              const L = 7 + r() * 8,
                X = x + cos(a) * L,
                Y = y + sin(a) * L;
              S.stroke(x, y, X, Y, 0, 3, 2.4, rgb('#e6f0f6'), rgb('#ffffff'), { h: 0.9 });
              if (r() < 0.4) S.oval(X, Y, 4.5, 4.5, 0, [1, 1, 1], { h: 0.8, dome: 0.6, dark: 0.25 });
              x = X;
              y = Y;
              a += (r() - 0.5) * 1.7;
            }
          }
          S.light(0.4, 0.4);
        }),
    ]),
  ),
  ...Object.fromEntries(
    [
      ['geode', SL],
      ['nightgeode', NR],
    ].map(([k, b]) => [
      k,
      () =>
        ore(25, b, (S, r) => {
          S.oval(64, 64, 45, 38, 0.3, rgb('#d9cfe0'), { h: 0.8 });
          S.oval(64, 64, 38, 31, 0.3, rgb('#4a2a6a'), { h: 0 });
          for (let i = 0; i < 26; i++) {
            const a = (i / 26) * TAU + r() * 0.2,
              R1 = 36,
              R0 = 8 + r() * 16,
              w = 0.14,
              c = [rgb('#ff6fa8'), rgb('#a77bff'), rgb('#ffd07a'), rgb('#7fd0ff')][i % 4],
              p = (e, d) => [64 + cos(e) * d, 64 + sin(e) * d * 0.84];
            S.poly([p(a - w, R1), p(a, R0), p(a, R1)], mix(c, [1, 1, 1], 0.35), { h: 0.7 });
            S.poly([p(a, R1), p(a, R0), p(a + w, R1)], mix(c, [0.2, 0.1, 0.3], 0.25), { h: 0.5 });
          }
          S.light(0.25, 0.2);
        }),
    ]),
  ),
  starore: () =>
    ore(26, NR, (S, r) => {
      for (let i = 0; i < 9; i++) {
        let x = 64,
          y = 64,
          a = (i / 9) * TAU + r() * 0.3;
        for (let j = 0; j < 7; j++) {
          const L = 9,
            X = x + cos(a) * L,
            Y = y + sin(a) * L;
          S.stroke(x, y, X, Y, 0, 3.4 - j * 0.4, 3 - j * 0.4, mix(rgb('#ffffff'), rgb('#4cc4ff'), j / 6), undefined, { h: 0.2 });
          x = X;
          y = Y;
          a += (r() - 0.5) * 0.9;
        }
      }
      S.oval(64, 64, 20, 20, 0, rgb('#5fd0ff'), { h: 0.6, dome: 0.6 });
      S.oval(64, 64, 12, 12, 0, [1, 1, 1], { h: 0.9, soft: 0.2 });
    }),
  crystal: () =>
    new Sheet(31).all((u, v) => {
      const k = abs(((u * 4 + v * 0.7) % 1) - 0.5) * 2,
        c = noise(u, v, 6, 31);
      return [ramp('#2f8fd0 #54c8f0 #a5f0ff #ffffff')(k * 0.55 + c * 0.35 + (1 - v) * 0.1), k * 0.4];
    }),
  crystalFace: () => ART.crystal(),
  hazelBark: () => bark(32, '#4a352b #62483a #7b5d48 #947459', { rough: 0.8 }),
  hazelRings: () => rings(33, HAZEL, '#3d2b24 #6b4d3b'),
  hazelLeaf: () => canopy(34),
  hazelPlank: () => planks(35, HAZEL),
  amberBark: () => bark(36, '#5a3a3c #8d5c50 #bd8a70 #dcb596', { ridge: 7, rough: 0.7 }),
  amberRings: () => rings(37, AMBER, '#6d4640 #a5735f'),
  amberLeaf: () => canopy(38),
  amberPlank: () => planks(39, AMBER),
  pineBark: () => bark(40, '#38323b #4b444e #605760 #7b7074', { ridge: 9, knots: 3, rough: 0.8 }),
  pineRings: () => rings(41, PINE, '#302b35 #574e57'),
  pineLeaf: () => needles(42),
  pinePlank: () => planks(43, PINE, { rows: 5 }),
  capBark: () => bark(44, '#a59aa8 #c6bcc6 #e2dade #f6f1f2', { ridge: 6, knots: 0, rough: 0.5, flat: 0.45 }),
  capRings: () => rings(45, '#d3c6d0 #ece4e8 #faf6f7', '#b5a8b6 #d8ccd6'),
  capFlesh: () => cap(46, '#8f3a5c #b9507a #d9789a #f0a3b8', '#fbe9e4'),
  capGill: () => gills(47, '#c79aa8 #e8c8cc #fbeae6'),
  capPlank: () => planks(48, CAPW),
  glowFlesh: () => cap(49, '#1b5f8c #2490b4 #3fc4cf #7ff0dc', '#e2fff0'),
  glowGill: () => gills(50, '#46d8d0 #a5ffe6 #f2fffa'),
  sunBark: () => bark(51, '#c98a34 #e2a94c #f7cc6a #fff0b4', { ridge: 8, rough: 0.7 }),
  sunRings: () => rings(52, '#e0a040 #ffd884 #fff6d0', '#b87a2c #e8b050'),
  sunLeaf: () => {
    const S = canopy(53);
    for (let i = 0; i < N; i++) {
      const b = S.d[i * 5 + 1];
      S.d.set(ramp('#b5611c #f2a836 #ffe27a #fffbe0')(b * 1.1), i * 5);
    }
    return S;
  },
  leafBush: () => bush(54),
  needleBush: () => needles(55, 1),
  sunBush: () => {
    const S = bush(56);
    for (let i = 0; i < N; i++) S.d.set(ramp('#c4701e #ffbe48 #fff0a0 #ffffff')(S.d[i * 5 + 1] * 1.05), i * 5);
    return S;
  },
  barrel: () => {
    const r = ramp('#1f6a62 #35958a #63c0a6 #a9e4c2'),
      S = new Sheet(57).all((u, v) => {
        const k = abs(((u * 5) % 1) - 0.5) * 2,
          c = cloud(u, v, 7, 57, 3);
        return [r(ease(k) * 0.75 + c * 0.25), ease(k) * 0.8];
      });
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 6; j++) {
        const x = (i + 0.5) * 25.6 + 12.8,
          y = j * 21 + (i % 2) * 10;
        for (const a of [-2.4, -1.57, -0.7]) S.stroke(x, y, x + cos(a) * 9, y + sin(a) * 9, 0, 1.3, 0.6, rgb('#fbeec2'), [1, 1, 1], { h: 1 });
      }
    return S.light(0.4, 0.4);
  },
  barrelTop: () => {
    const r = ramp('#1f6a62 #35958a #63c0a6 #a9e4c2'),
      S = new Sheet(58).all((u, v) => {
        const a = Math.atan2(v - 0.5, u - 0.5),
          d = hypot(u - 0.5, v - 0.5),
          k = abs((((a / TAU + 1) * 10) % 1) - 0.5) * 2;
        return [r(k * 0.6 + 0.2 + (0.5 - d) * 0.3), k * 0.6 * d * 2];
      });
    petals(S, 64, 64, 9, 26, 7, rgb('#ff7fa0'), rgb('#ffc2a0'));
    S.oval(64, 64, 8, 8, 0, rgb('#ffe38a'), { h: 0.8, dome: 0.4 });
    return S.light(0.4, 0.4);
  },
  reed: () =>
    plant(59, S => {
      for (const [x, y] of stalks(S, 7, 124, rgb('#6f9a5e'), rgb('#c3d88a'), 3, 58))
        if (S.r() < 0.45) S.oval(x, y + 16, 4.4, 13, 0.05, rgb('#9a6446'), { h: 0.6, dome: 0.5, wrap: 0, dark: 0.4 });
    }),
  gourd: () => {
    const r = ramp('#2f6f86 #56a0a8 #e8d9a8 #f7efcf'),
      S = new Sheet(60).all((u, v) => {
        const w = u + (noise(u, v, 5, 60) - 0.5) * 0.05,
          k = abs(((w * 5) % 1) - 0.5) * 2,
          c = cloud(u, v, 8, 61, 3);
        return [r(step(0.35, 0.6, k + (c - 0.5) * 0.3) * 0.75 + c * 0.2), ease(k) * 0.7];
      });
    return S.light(0.4, 0.4);
  },
  gourdTop: () => {
    const r = ramp('#2f6f86 #56a0a8 #e8d9a8 #f7efcf');
    return new Sheet(61)
      .all((u, v) => {
        const a = Math.atan2(v - 0.5, u - 0.5),
          k = abs((((a / TAU + 1) * 10) % 1) - 0.5) * 2,
          c = cloud(u, v, 8, 62, 3);
        return [r(step(0.35, 0.6, k + (c - 0.5) * 0.3) * 0.75 + c * 0.2), k * 0.5];
      })
      .light(0.4, 0.4);
  },
  tuft: () =>
    plant(62, S => {
      for (let i = 0; i < 30; i++) {
        const x = 64 + (S.r() - 0.5) * 88,
          k = i / 30,
          b = 0.45 + k * 0.3 + S.r() * 0.22,
          h = (62 + S.r() * 60) * (1 - abs(x - 64) / 130);
        S.stroke(x, 130, x + (x - 64) * 0.35 + (S.r() - 0.5) * 26, 128 - h, (S.r() - 0.5) * 20, 3.1, 0.7, grey(b * 0.62), grey(b), W0);
      }
    }),
  fern: () =>
    plant(63, S => {
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (i / 8 - 0.5) * 2.3,
          L = 62 + S.r() * 42,
          b = 0.5 + S.r() * 0.35;
        for (let j = 0; j < 17; j++) {
          const t = j / 17,
            x = 64 + cos(a) * L * t,
            y = 126 + sin(a) * L * t + t * t * 26,
            n = 17 * (1 - t) + 3;
          for (const e of [-1, 1]) S.stroke(x, y, x + cos(a + e * 1.15) * n, y + sin(a + e * 1.15) * n + 2, 0, 2.2, 0.8, grey(b * 0.7), grey(b), W0);
        }
      }
    }),
  bell: () =>
    flower(64, (S, r) => {
      for (const [x, y, d] of [
        [64, 34, 1],
        [46, 54, -1],
        [84, 60, 1],
      ]) {
        S.stroke(64, 128, x - d * 7, y - 8, -6, 2, 1.3, G1, G2, W0);
        S.oval(x, y + 6, 12, 14, 0, rgb('#5f7bff'), { h: 0.5, dome: 0.5, dark: 0.4, wrap: 0 });
        S.poly(
          [
            [x - 13, y + 16],
            [x - 8, y + 24],
            [x - 3, y + 17],
            [x + 2, y + 25],
            [x + 7, y + 17],
            [x + 13, y + 23],
            [x + 12, y + 8],
            [x - 12, y + 8],
          ],
          rgb('#7f9aff'),
        );
        S.oval(x, y + 17, 5, 4, 0, rgb('#fff3a8'), { wrap: 0 });
      }
    }),
  petal: () =>
    flower(65, (S, r) => {
      for (const [x, y, z] of [
        [62, 34, 23],
        [88, 66, 16],
        [36, 72, 14],
      ]) {
        S.stroke(64, 128, x, y, 5, 2.2, 1.5, G1, G2, W0);
        petals(S, x, y, 11, z, z * 0.24, rgb('#ffb52e'), rgb('#ffe071'), x);
        S.oval(x, y, z * 0.34, z * 0.3, 0, rgb('#8c4a2c'), { h: 0.7, dome: 0.5, wrap: 0 });
      }
    }),
  thimble: () =>
    flower(66, (S, r) => {
      for (const [x, h] of [
        [64, 104],
        [42, 74],
        [88, 80],
      ]) {
        S.stroke(x * 0.5 + 32, 128, x, 128 - h, 4, 2.2, 1.2, G1, G2, W0);
        for (let i = 0; i < h / 13; i++) {
          const y = 128 - h + i * 10,
            d = i % 2 ? 1 : -1,
            z = 5 + i * 0.8;
          S.oval(x + d * (z + 1), y + 3, z, z * 0.8, d * 0.6, mix(rgb('#ff6f7f'), rgb('#c02a50'), i / 8), { h: 0.5, dome: 0.5, dark: 0.4, wrap: 0 });
        }
      }
    }),
  bush: () => bushArt(67, 0),
  bushRipe: () => bushArt(67, 1),
  glowcap: () =>
    plant(68, S => {
      for (const [x, h, z] of [
        [64, 76, 26],
        [36, 44, 17],
        [94, 52, 18],
      ]) {
        S.stroke(x, 128, x, 128 - h, 5, z * 0.22, z * 0.16, rgb('#d8f4ee'), rgb('#ffffff'), W0);
        S.oval(x, 128 - h, z, z * 0.58, 0, rgb('#35bcd0'), { h: 0.5, dome: 0.6, dark: 0.3, wrap: 0 });
        for (let i = 0; i < 4; i++) S.oval(x + (i - 1.5) * z * 0.4, 126 - h - (i % 2) * 6, 2.6, 2, 0, rgb('#e8fff4'), W0);
      }
    }),
  kelp: () =>
    plant(
      69,
      S => {
        for (const [x, p] of [
          [40, 0],
          [66, 2],
          [90, 4],
        ])
          for (let y = -2; y < 130; y++) {
            const a = sin((y / 128) * TAU + p) * 7,
              w = 8 + sin((y / 128) * TAU * 3 + p) * 3;
            S.oval(x + a, y, w, 1.2, 0, mix(rgb('#1f7a62'), rgb('#7cc48a'), 0.4 + sin(y * 0.2 + p) * 0.3), { wrap: 0 });
            S.oval(x + a, y, 1.2, 1.2, 0, rgb('#b8e6a8'), { wrap: 0 });
          }
      },
      '#3f8f74',
    ),
  coral: () =>
    plant(
      70,
      S => {
        const go = (x, y, a, L, w, n) => {
          const [X, Y] = S.stroke(x, y, x + cos(a) * L, y + sin(a) * L, (S.r() - 0.5) * 6, w, w * 0.75, [0.72, 0.72, 0.74], [1, 1, 1], {
            h: 0.6,
            wrap: 0,
          });
          if (n) for (const d of [-0.5, 0.45]) go(X, Y, a + d + (S.r() - 0.5) * 0.3, L * 0.82, w * 0.74, n - 1);
          else S.oval(X, Y, w * 1.3, w * 1.3, 0, [1, 1, 1], W0);
        };
        for (const a of [-1.57, -2.1, -1]) go(64, 126, a, 32, 6, 3);
      },
      '#c8c8cc',
    ),
  rootlet: () =>
    plant(71, S => {
      for (let i = 0; i < 9; i++) {
        const x = 20 + i * 11 + S.r() * 6;
        S.stroke(x, -3, x + (S.r() - 0.5) * 20, 60 + S.r() * 70, (S.r() - 0.5) * 22, 2.6, 0.7, rgb('#7fae90'), rgb('#c4f0c8'), W0);
        if (i % 2) for (let j = 1; j < 5; j++) S.oval(x + (S.r() - 0.5) * 10, j * 22, 3.2, 3.2, 0, rgb('#a5ffd8'), { h: 0.6, dome: 0.5, wrap: 0 });
      }
    }),
  pad: () =>
    plant(72, S => {
      S.oval(64, 64, 58, 58, 0, [0.72, 0.78, 0.66], { h: 0.4, dome: 0.1, wrap: 0 });
      for (let i = 0; i < 14; i++)
        S.stroke(64, 64, 64 + cos((i / 14) * TAU) * 54, 64 + sin((i / 14) * TAU) * 54, 3, 1.6, 0.8, [0.95, 1, 0.85], undefined, { wrap: 0, h: 0.6 });
      for (let y = 62; y < 67; y++) for (let x = 64; x < 124; x++) S.d[(y * P + x) * 5 + 3] = 0;
    }),
  dry: () =>
    plant(
      73,
      S => {
        stalks(S, 16, 84, rgb('#a07c4c'), rgb('#efd596'), 2, 64);
      },
      '#cdb27a',
    ),
  ashbean: () =>
    plant(
      74,
      S => {
        for (const [x, y] of stalks(S, 5, 90, rgb('#7a4a7c'), rgb('#c07fb0'), 2.6, 50)) {
          for (let i = 0; i < 3; i++) leaf(S, x + (S.r() - 0.5) * 22, y + i * 16, 9, S.r() * 3, mix(rgb('#8a4f9a'), rgb('#e09ac8'), S.r()), W0);
          S.oval(x + 5, y + 12, 4.6, 13, 0.35, rgb('#ff8a3a'), { h: 0.6, dome: 0.6, dark: 0.4, wrap: 0 });
          S.oval(x + 4, y + 8, 1.5, 6, 0.35, rgb('#ffe09a'), { wrap: 0 });
        }
      },
      '#8a5a90',
    ),
  tilled: () => {
    const r = ramp('#33231f #4d362c #6a4b3a #84644a');
    return new Sheet(75)
      .all((u, v) => {
        const k = sin(v * TAU * 5 + noise(u, v, 6, 75) * 1.2) * 0.5 + 0.5,
          c = cloud(u, v, 14, 76, 3);
        return [r(k * 0.6 + c * 0.4), k * 0.8 + c * 0.2];
      })
      .light(0.6, 0.5);
  },
  tilledWet: () => {
    const S = ART.tilled();
    for (let i = 0; i < N; i++) {
      S.d[i * 5] *= 0.55;
      S.d[i * 5 + 1] *= 0.56;
      S.d[i * 5 + 2] *= 0.66;
    }
    return S;
  },
  water: () =>
    new Sheet(76).all((u, v) => {
      const c = cells(u + noise(u, v, 4, 76) * 0.1, v, 5, 76),
        k = step(0.25, 0, c[1] - c[0]),
        d = cloud(u, v, 4, 77, 4);
      return [mix(mix(rgb('#1f8fae'), rgb('#4fc4cf'), d), [1, 1, 1], k * 0.5), k];
    }),
  magma: () => {
    const g = ramp('#7a1d14 #d8411a #ff8a28 #ffc64a #fff3b0');
    return new Sheet(77).all((u, v) => {
      const w = cloud(u, v, 4, 78, 4),
        k = cells(u + (w - 0.5) * 0.16, v + (w - 0.5) * 0.16, 4, 78),
        e = k[1] - k[0];
      return [g(1 - step(0, 0.42, e) * 0.72 - (w - 0.5) * 0.3), 1 - e];
    });
  },
  slateBrick: () => bricks(80, '#4a566a #67768a #8796a8 #a3b1be', '#2c3442 #3f4858', { uneven: 1 }),
  slateFlat: () => {
    const S = rock(81, '#5a687c #6f7e92 #8494a6 #97a6b6', { n: 3, rough: 0.25, crack: 0.015 });
    return S.all((u, v, x, y) => {
      const e = min(u, 1 - u, v, 1 - v),
        i = (y * P + x) * 5,
        c = [S.d[i], S.d[i + 1], S.d[i + 2]];
      return [e < 0.02 ? mix(c, [0.1, 0.12, 0.18], 0.6) : c, step(0.02, 0.07, e) * 0.5];
    }).light(0.6, 0.4);
  },
  clayBrick: () => bricks(82, '#8f4038 #b35a45 #cc7a58 #dd9a74', '#c9b9a6 #e0d4c2', { rows: 5, wide: 3, bevel: 0.06 }),
  marbleTile: () => {
    const M = ART.marble();
    return new Sheet(83)
      .all((u, v, x, y) => {
        const p = (u * 2) % 1,
          q = (v * 2) % 1,
          e = min(p, 1 - p, q, 1 - q),
          i = (y * P + x) * 5,
          d = abs(abs(p - 0.5) + abs(q - 0.5) - 0.4),
          c = [M.d[i], M.d[i + 1], M.d[i + 2]];
        return [e < 0.03 ? rgb('#a39db0') : d < 0.018 ? rgb('#c9a35c') : c, step(0.02, 0.08, e) * 0.5];
      })
      .light(0.4, 0.4);
  },
  nightBrick: () => bricks(84, '#23253c #33365a #474a74 #62669a', '#0f1020 #1c1d33', { rows: 3, wide: 2, bevel: 0.16 }),
  sandTile: () => {
    const r = ramp('#b57a56 #d29c70 #e6bd8c #f3d9ac');
    return new Sheet(85)
      .all((u, v) => {
        const n = 4,
          a = floor(u * n),
          b = floor(v * n),
          h = (a + b) % 2,
          x = h ? (v * n) % 1 : (u * n) % 1,
          y = h ? (u * n) % 1 : (v * n) % 1,
          e = min(x, 1 - x, y, 1 - y),
          w = abs(y - 0.5),
          c = cloud(u, v, 9, 85, 3);
        return [
          e < 0.05 ? r(0) : r(0.3 + hash(a, b, 85) * 0.35 + (c - 0.5) * 0.5 - (w < 0.04 ? 0.25 : 0)),
          step(0.03, 0.13, e) * 0.5 + c * 0.2 - (w < 0.04 ? 0.15 : 0),
        ];
      })
      .light(0.6, 0.5);
  },
  glass: () => {
    const S = new Sheet(86).clear('#cfeef7'),
      f = rgb('#7f93a6'),
      w = [1, 1, 1];
    for (let i = 0; i < P; i++)
      for (let j = 0; j < 6; j++)
        for (const [x, y] of [
          [i, j],
          [i, 127 - j],
          [j, i],
          [127 - j, i],
        ])
          S.dot(x, y, mix(f, w, j < 2 ? 0.1 : 0.4), 1, 1 - j * 0.1);
    for (const [o, k] of [
      [20, 5],
      [32, 2],
      [66, 3],
    ])
      for (let i = 14; i < 74 - o * 0.3; i++) for (let j = 0; j < k; j++) S.dot(o + i + j, 88 - i + 14, w, 0.9, 0.5);
    return S;
  },
  plaster: () =>
    new Sheet(87)
      .all((u, v) => {
        const c = cloud(u, v, 4, 87, 5),
          k = noise(u + v * 0.3, v, 5, 88, 26),
          b = 0.86 + (c - 0.5) * 0.16 + (k - 0.5) * 0.1;
        return [[b, b, b], c * 0.6 + k * 0.2, 1];
      })
      .light(0.4, 0.3),
  felt: () =>
    new Sheet(88)
      .all((u, v) => {
        const a = sin(u * TAU * 32),
          b = sin(v * TAU * 32),
          k = a * b,
          c = cloud(u, v, 9, 88, 3),
          n = 0.8 + k * 0.1 + (c - 0.5) * 0.26;
        return [[n, n, n], k * 0.15 + c * 0.3, 1];
      })
      .light(0.4, 0.3),
  thatch: () => {
    const S = new Sheet(89).all((u, v) => [ramp('#7a5a30 #a5803f')(noise(u, v, 9, 89)), 0]);
    for (let i = 0; i < 620; i++) {
      const x = S.r() * P,
        y = S.r() * P,
        k = i / 620,
        c = ramp('#a47c3c #d1a855 #efd083 #fbeab8')(k * 0.5 + S.r() * 0.5),
        L = 18 + S.r() * 16;
      S.stroke(x, y, x + (S.r() - 0.5) * 8, y + L, 0, 1.5, 0.9, c, c, { h: k });
    }
    return S.light(0.45, 0.5);
  },
  rune: () => bricks(90, '#23253c #33365a #474a74 #62669a', '#0f1020', { rows: 1, wide: 1, bevel: 0.3, deco: S => runes(S, rgb('#7ef3ff')) }),
  lamp: () => {
    const S = new Sheet(91).all((u, v) => {
        const d = hypot(u - 0.5, v - 0.5);
        return [ramp('#ffffff #fff2b8 #ffcf6a #f0a040')(d * 1.5), 0.2];
      }),
      c = rgb('#8a5a34'),
      l = rgb('#c98a52');
    for (let i = 0; i < P; i++)
      for (let j = 0; j < 9; j++)
        for (const [x, y] of [
          [i, j],
          [i, 127 - j],
          [j, i],
          [127 - j, i],
        ])
          S.dot(x, y, mix(l, c, j / 9), 1, 0.9);
    for (let i = 8; i < 120; i++)
      for (let j = -2; j < 3; j++) {
        S.dot(i, i + j, c, 1, 0.8);
        S.dot(i, 127 - i + j, c, 1, 0.8);
      }
    return S.light(0.3, 0.3);
  },
  silverBlock: () => metal(92, '#8b98a8 #b8c4d0 #dfe8ee #ffffff'),
  copperBlock: () => metal(93, '#9c4f2a #c97644 #eba06c #ffcf9e'),
  ironBlock: () => metal(94, '#5b6068 #828890 #aab0b6 #d2d6da'),
  skyBlock: () => metal(95, '#2f6fa8 #57a6dc #9bdcfa #f0fdff'),
  kiln: () =>
    bricks(96, '#7d4a40 #a0654f #bd8565 #d3a27f', '#4a2d2c #633f38', {
      rows: 6,
      wide: 3,
      bevel: 0.06,
      deco: S => {
        for (let y = 0; y < 40; y++)
          for (let x = 0; x < P; x++) S.dot(x, y, [0.12, 0.09, 0.1], 0.5 * (1 - y / 40) * noise(x / P, y / P, 7, 96), undefined, 0);
      },
    }),
  kilnMouth: () => mouth(0),
  kilnLit: () => mouth(1),
  potSide: () => metal(98, '#5a3226 #8d5236 #b87448 #dba06c', { plate: 0, rivet: 0 }),
  potTop: () => {
    const S = metal(99, '#5a3226 #8d5236 #b87448 #dba06c', { plate: 0, rivet: 0 });
    S.oval(64, 64, 52, 52, 0, rgb('#4a2a20'), { h: 0.2 });
    S.oval(64, 64, 47, 47, 0, rgb('#c9763a'), { h: 0.3 });
    for (let i = 0; i < 15; i++) {
      const a = S.r() * TAU,
        d = S.r() * 38;
      S.oval(
        64 + cos(a) * d,
        64 + sin(a) * d,
        4 + S.r() * 4,
        3 + S.r() * 3,
        S.r() * 3,
        [rgb('#f2c24e'), rgb('#7fae4f'), rgb('#f3e3b8'), rgb('#e8703a')][i % 4],
        { h: 0.5, dome: 0.4 },
      );
    }
    return S;
  },
  anvil: () => metal(100, '#22252d #3b404a #5a606c #858c98', { plate: 0, rivet: 0 }),
  benchTop: () =>
    planks(101, HAZEL, {
      rows: 3,
      carve: S => {
        for (let i = 0; i < 16; i++) {
          const x = S.r() * P,
            y = S.r() * P,
            a = S.r() * 3;
          S.stroke(x, y, x + cos(a) * 12, y + sin(a) * 12, 0, 0.8, 0.6, rgb('#4b3222'), undefined, { h: 0.2 });
        }
        S.oval(92, 40, 13, 13, 0, rgb('#4b3222'), { a: 0.35, h: undefined });
      },
    }),
  crate: () =>
    planks(102, '#4a3a30 #7a5c40 #a57f52 #c9a470', {
      rows: 4,
      carve: S => {
        const r = ramp('#5a4232 #86643f #b08a56');
        for (let i = 0; i < P; i++) for (let j = -7; j < 8; j++) S.dot(i, 127 - i + j, r(0.3 + (j + 7) / 28), 1, 0.95);
        for (let i = 0; i < P; i++)
          for (let j = 0; j < 14; j++)
            for (const [x, y] of [
              [i, j],
              [i, 127 - j],
              [j, i],
              [127 - j, i],
            ])
              S.dot(x, y, r(0.35 + j / 40), 1, 1);
        for (const x of [7, 120]) for (const y of [7, 120]) S.oval(x, y, 3, 3, 0, rgb('#d8dce2'), { h: 1.2, dome: 0.4 });
      },
    }),
  crateLid: () => planks(103, '#4a3a30 #7a5c40 #a57f52 #c9a470', { rows: 3 }),
  kegSide: () => {
    const r = ramp('#6d1f24 #a33330 #cc5540 #e88a5c'),
      S = new Sheet(104).all((u, v) => {
        const k = abs(((u * 6) % 1) - 0.5) * 2,
          g = grain(v, u, 104);
        return [k > 0.94 ? r(0) : r(0.3 + g * 0.5), k > 0.94 ? 0.1 : 0.5 + g * 0.2];
      });
    S.oval(64, 64, 24, 24, 0, rgb('#f6e6bf'), { h: 0.8 });
    S.poly(
      [
        [64, 42],
        [74, 60],
        [80, 58],
        [78, 76],
        [64, 84],
        [50, 76],
        [48, 60],
        [57, 64],
      ],
      rgb('#c8372c'),
      { h: 0.9 },
    );
    return S.light(0.4, 0.4);
  },
  gatelight: () => ART.gateSwirl(),
  gateSwirl: () =>
    new Sheet(105).all((u, v) => {
      const x = u - 0.5,
        y = v - 0.5,
        d = hypot(x, y),
        a = Math.atan2(y, x),
        k = sin(a * 3 + d * 26) * 0.5 + 0.5,
        c = cloud(u, v, 4, 105, 4);
      return [ramp('#2a1360 #5b36c8 #4fc6e8 #d8fff4')(k * 0.6 + c * 0.3 + (d < 0.1 ? 0.3 : 0)), 0];
    }),
  nest: () => {
    const S = rock(106, '#120c1c #241733 #3b2752 #5b3f78', { n: 6, crack: 0.16 });
    for (let i = 0; i < 8; i++) {
      const x = S.r() * P,
        y = S.r() * P;
      S.oval(x, y, 8, 6, 0, rgb('#0b0712'), { h: 0.2 });
      S.oval(x, y, 4.6, 3.4, 0, rgb('#d884ff'), { h: 0.6, dome: 0.3 });
      S.oval(x, y, 1.2, 3, 0, rgb('#1b0626'));
    }
    return S;
  },
  shelf: () =>
    planks(107, HAZEL, {
      rows: 2,
      nails: 0,
      carve: S => {
        const cs = ['#a8453c', '#3c6f8c', '#c99a3a', '#5a7f4c', '#7b5494', '#d8cfb8', '#2f3d58'];
        for (const y of [6, 70]) {
          for (let j = 0; j < 50; j++) for (let x = 6; x < 122; x++) S.dot(x, y + j, rgb('#2a1c18'), 1, 0);
          let x = 8;
          while (x < 112) {
            const w = 7 + S.r() * 9,
              h = 34 + S.r() * 12,
              c = rgb(cs[(S.r() * 7) | 0]);
            for (let i = 0; i < w - 1; i++)
              for (let j = 0; j < h; j++)
                S.dot(
                  floor(x + i),
                  floor(y + 50 - h + j),
                  mix(c, [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6], abs(i / w - 0.45) * 1.6),
                  1,
                  0.5 + (1 - abs(i / w - 0.5) * 2) * 0.4,
                );
            for (const j of [6, h - 8]) for (let i = 1; i < w - 2; i++) S.dot(floor(x + i), floor(y + 50 - h + j), rgb('#eed9a0'), 0.8);
            x += w;
          }
        }
      },
    }),
  hazelSeed: () =>
    sapling(110, S => {
      for (let i = 0; i < 16; i++) leaf(S, 64 + (S.r() - 0.5) * 54, 36 + S.r() * 44, 10, S.r() * 3, mix(rgb('#3f8a5c'), rgb('#a4dc8a'), S.r()), W0);
    }),
  amberSeed: () =>
    sapling(111, S => {
      for (let i = 0; i < 16; i++) leaf(S, 64 + (S.r() - 0.5) * 54, 36 + S.r() * 44, 10, S.r() * 3, mix(rgb('#c4602c'), rgb('#f7c04e'), S.r()), W0);
    }),
  pineSeed: () =>
    sapling(112, S => {
      for (let j = 0; j < 7; j++)
        for (const d of [-1, 1]) S.stroke(64, 24 + j * 13, 64 + d * (8 + j * 5), 34 + j * 13, 0, 4.5, 1.2, rgb('#2f6f6a'), rgb('#8fcabc'), W0);
    }),
  capSeed: () =>
    plant(113, S => {
      for (const [x, h, z] of [
        [54, 50, 21],
        [86, 32, 14],
      ]) {
        S.stroke(x, 128, x, 128 - h, 3, z * 0.25, z * 0.2, rgb('#efe6ea'), undefined, W0);
        S.oval(x, 128 - h, z, z * 0.62, 0, rgb('#cf5f88'), { h: 0.5, dome: 0.6, dark: 0.35, wrap: 0 });
        S.oval(x - 5, 124 - h, 3, 2.4, 0, rgb('#fdeee8'), W0);
      }
    }),
  sprout: () =>
    plant(
      114,
      S => {
        S.stroke(64, 128, 64, 58, 8, 4, 2.6, rgb('#e8a23c'), rgb('#fff0a8'), W0);
        leaf(S, 44, 50, 21, 0.5, rgb('#ffd45e'), W0);
        leaf(S, 86, 46, 21, -0.5, rgb('#ffe995'), W0);
        S.oval(66, 40, 9, 11, 0, rgb('#fffbe0'), { h: 0.6, dome: 0.5, wrap: 0 });
      },
      '#ffdf80',
    ),
  snowTuft: () =>
    plant(
      115,
      S => {
        stalks(S, 12, 70, rgb('#b8cfe2'), [1, 1, 1], 2.4, 60);
      },
      '#dfeaf4',
    ),
  quilt: () =>
    new Sheet(116)
      .all((u, v) => {
        const a = floor(u * 4),
          b = floor(v * 4),
          p = (u * 4) % 1,
          q = (v * 4) % 1,
          e = min(p, 1 - p, q, 1 - q),
          h = hash(a, b, 116),
          c = rgb(['#c9584a', '#e9c06a', '#3f8a86', '#efe3c8', '#7a5fa0', '#d98a4a'][(h * 6) | 0]),
          w = 0.92 + sin(u * TAU * 40) * sin(v * TAU * 40) * 0.05,
          d = hypot(p - 0.5, q - 0.5);
        return [e < 0.05 ? rgb('#f7eede') : mix(c, [1, 1, 1], d < 0.16 ? 0.45 : 0).map(k => k * w), step(0, 0.25, e) * 0.7];
      })
      .light(0.4, 0.5),
  pillow: () =>
    new Sheet(117)
      .all((u, v) => {
        const e = min(u, 1 - u, v, 1 - v),
          c = cloud(u, v, 5, 117, 3);
        return [mix(rgb('#e8e0d2'), [1, 1, 0.98], c), step(0, 0.35, e) * 0.9 + c * 0.2];
      })
      .light(0.5, 0.4),
  flame: () =>
    new Sheet(118).all((u, v) => {
      const c = cloud(u, v, 4, 118, 3),
        k = (1 - v) * 0.6 + c * 0.5;
      return [ramp('#fff8d0 #ffe27a #ffab3a #f2622a')(k), 0];
    }),
  altarTop: () =>
    bricks(119, '#23253c #33365a #474a74 #62669a', '#0f1020', {
      rows: 1,
      wide: 1,
      bevel: 0.2,
      deco: S => {
        for (let i = 0; i < 90; i++) {
          const a = (i / 90) * TAU;
          S.oval(64 + cos(a) * 44, 64 + sin(a) * 44, 2.2, 2.2, 0, rgb('#c58aff'), { h: 0.1 });
          S.oval(64 + cos(a) * 20, 64 + sin(a) * 20, 1.8, 1.8, 0, rgb('#c58aff'), { h: 0.1 });
        }
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          S.stroke(64 + cos(a) * 22, 64 + sin(a) * 22, 64 + cos(a + 0.5) * 42, 64 + sin(a + 0.5) * 42, 0, 2.2, 1.6, rgb('#e8c4ff'), undefined, {
            h: 0.1,
          });
        }
      },
    }),
  litter: () => ART.hazelBark(),
  flintlit: () => ART.nightrock(),
  doorTop0: () => whole(door(120, HAZEL, 1)),
  doorLow0: () => whole(door(120, HAZEL, 0)),
  doorTop1: () => whole(door(121, AMBER, 1)),
  doorLow1: () => whole(door(121, AMBER, 0)),
  doorTop2: () => whole(door(122, PINE, 1)),
  doorLow2: () => whole(door(122, PINE, 0)),
  doorTop3: () => whole(door(123, CAPW, 1)),
  doorLow3: () => whole(door(123, CAPW, 0)),
};
for (const k of ['grain', 'root', 'cotton']) for (let i = 0; i < 4; i++) ART[k + i] = () => plant(130 + i, (S, r) => cropArt[k](S, r, i));
function mouth(lit) {
  const S = ART.kiln(),
    g = ramp('#fff6c8 #ffd256 #ff8a28 #a8281a #2a1014');
  for (let y = 24; y < 122; y++)
    for (let x = 14; x < 114; x++) {
      const u = (x - 64) / 44,
        v = (y - 122) / 92,
        d = v < -0.45 ? hypot(u, (v + 0.45) * 1.7) : abs(u);
      if (d < 1) {
        const c = cloud(x / P, y / P, 6, 97, 3);
        S.dot(
          x,
          y,
          d > 0.86 ? rgb('#4b2c28') : lit ? g(clamp(-v * 0.9 + c * 0.5 + d * 0.3 - 0.15)) : mix(rgb('#120b10'), rgb('#33201f'), c * (1 + v)),
          1,
          0.1,
        );
      }
    }
  return S;
}
function bushArt(s, ripe) {
  const S = bush(s, 74, 10);
  for (let i = 0; i < N; i++) {
    const b = S.d[i * 5 + 1];
    S.d.set(ramp('#1c4a44 #2f7a62 #6cb47e #c0e4a0')(b * 1.05), i * 5);
  }
  for (let y = 96; y < P; y++) for (let x = 56; x < 72; x++) S.dot(x, y, rgb('#4c3a30'), 1);
  if (ripe)
    for (let i = 0; i < 19; i++) {
      const a = S.r() * TAU,
        d = sqrt(S.r()) * 42,
        x = 64 + cos(a) * d,
        y = 62 + sin(a) * d;
      for (const [p, q] of [
        [0, 0],
        [5, 3],
        [-3, 5],
      ])
        S.oval(x + p, y + q, 4.4, 4.4, 0, rgb('#7a3cc8'), { h: 0.8, dome: 0.5, dark: 0.5, wrap: 0 });
      S.oval(x - 1, y - 2, 1.3, 1.3, 0, rgb('#e8d2ff'), W0);
    }
  return S;
}
function sapling(s, f) {
  return plant(s, S => {
    S.stroke(64, 130, 64, 34, 6, 4, 1.6, rgb('#5c4232'), rgb('#8a6a4a'), W0);
    f(S);
  });
}

/* All of them, one after another, as one long strip of bytes */
export function paintOne(n) {
  const f = ART[n];
  return f ? f() : null;
}
export function paintAll(size = P) {
  const out = new Uint8Array(TEX.length * size * size * 4),
    big = new Uint8Array(N * 4),
    k = P / size;
  TEX.forEach((n, i) => {
    const S = paintOne(n);
    if (!S) return;
    const at = i * size * size * 4;
    if (size === P) S.bytes(out, at);
    else {
      S.bytes(big, 0);
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++)
          for (let c = 0; c < 4; c++) {
            let s = 0;
            for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) s += big[((y * k + b) * P + x * k + a) * 4 + c];
            out[at + (y * size + x) * 4 + c] = s / (k * k);
          }
    }
  });
  return out;
}
