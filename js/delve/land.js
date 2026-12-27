// Duskdelve's land: noise, biomes, caves, trees, ruins and the Underglow. Runs in a worker, or on the page if workers are not allowed.
import { C, Y, SEA, ID as B, SOLID, OPAQUE } from './things.js';
const CC = C * C,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t,
  ease = t => t * t * (3 - 2 * t),
  step = (a, b, v) => ease(clamp((v - a) / (b - a), 0, 1));
export const BIOMES = [
  'Open sea',
  'Shore',
  'Meadow',
  'Amberwood',
  'Frostlands',
  'Rose dunes',
  'Capfen',
  'High crags',
  'Shattered reach',
  'Giantswood',
  // Ten numbers kept free for more lands above ground. From here on they are underneath, in the Underglow
  ,
  ,
  ,
  ,
  ,
  ,
  ,
  ,
  ,
  ,
  'Glow forest',
  'Ash flats',
  'Crystal fields',
  'Magma coast',
];
export const TURF = {
    0: '#7fbf95',
    1: '#93c08c',
    2: '#6cc18f',
    3: '#c2ad52',
    4: '#9fc7c4',
    5: '#c9b57a',
    6: '#8f82c4',
    7: '#78b3a2',
    8: '#6fd0bd',
    9: '#58a866',
  },
  WATERTINT = { 6: 1 };
export const seaLevel = d => (d ? 22 : SEA);

export function makeLand(seed) {
  let s0 = (seed % 2147483646) + 1;
  const r0 = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647,
    p = new Uint8Array(512);
  {
    const h = [...Array(256).keys()];
    for (let i = 255; i > 0; i--) {
      const j = (r0() * (i + 1)) | 0;
      [h[i], h[j]] = [h[j], h[i]];
    }
    for (let i = 0; i < 512; i++) p[i] = h[i & 255];
  }
  const f = t => t * t * t * (t * (t * 6 - 15) + 10),
    g2 = (h, x, y) => (h & 1 ? x : -x) + (h & 2 ? y : -y),
    g3 = (h, x, y, z) => {
      h &= 15;
      const u = h < 8 ? x : y,
        v = h < 4 ? y : h === 12 || h === 14 ? x : z;
      return (h & 1 ? -u : u) + (h & 2 ? -v : v);
    };
  const n2 = (x, y) => {
    const X = Math.floor(x),
      Q = Math.floor(y),
      a = x - X,
      b = y - Q,
      i = X & 255,
      j = Q & 255,
      u = f(a),
      v = f(b),
      A = p[i] + j,
      D = p[i + 1] + j;
    return lerp(lerp(g2(p[A], a, b), g2(p[D], a - 1, b), u), lerp(g2(p[A + 1], a, b - 1), g2(p[D + 1], a - 1, b - 1), u), v);
  };
  const n3 = (x, y, z) => {
    const X = Math.floor(x),
      Q = Math.floor(y),
      Z = Math.floor(z),
      a = x - X,
      b = y - Q,
      c = z - Z,
      i = X & 255,
      j = Q & 255,
      k = Z & 255,
      u = f(a),
      v = f(b),
      w = f(c),
      A = p[i] + j,
      AA = p[A] + k,
      AB = p[A + 1] + k,
      D = p[i + 1] + j,
      BA = p[D] + k,
      BB = p[D + 1] + k;
    return lerp(
      lerp(lerp(g3(p[AA], a, b, c), g3(p[BA], a - 1, b, c), u), lerp(g3(p[AB], a, b - 1, c), g3(p[BB], a - 1, b - 1, c), u), v),
      lerp(
        lerp(g3(p[AA + 1], a, b, c - 1), g3(p[BA + 1], a - 1, b, c - 1), u),
        lerp(g3(p[AB + 1], a, b - 1, c - 1), g3(p[BB + 1], a - 1, b - 1, c - 1), u),
        v,
      ),
      w,
    );
  };
  const hash = (x, z, k = 0) => {
      let n = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(seed + k * 97, 1274126177);
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    },
    dice = (x, z, k) => {
      let s = ((hash(x, z, k) * 2147483000) | 0) + 1;
      return () => (s = (s * 16807) % 2147483647) / 2147483647;
    };

  /* The lie of the land at a point: height, roughness and climate */
  const at = (x, z) => {
      const c = n2(x / 540 + 3.3, z / 540 - 7.1) * 1.35 + n2(x / 200 - 11.2, z / 200 + 4.7) * 0.4 + 0.16,
        t = n2(x / 610 + 31.7, z / 610 - 8.4) * 1.3 + n2(x / 130, z / 130 + 70) * 0.1,
        w = n2(x / 450 + 13.9, z / 450 + 57.3) * 1.3 + n2(x / 120 - 40, z / 120) * 0.12,
        k = n2(x / 360 - 71.3, z / 360 + 92.6) * 1.3;
      let h = SEA + (c > 0 ? 4 + c * 17 : 4 + c * 52),
        m = step(0.16, 0.5, n2(x / 370 + 50.5, z / 370 - 20.2)) * step(0.04, 0.24, c);
      const ridge = 1 - Math.abs(n2(x / 96 + 5, z / 96)) * 2.1;
      h += n2(x / 70, z / 70 + 9) * 6 * step(-0.1, 0.2, c) + m * (12 + 36 * ridge * ridge);
      if (w > 0.3) h = lerp(h, SEA + 1.4 + n2(x / 26, z / 26) * 2.6, step(0.3, 0.44, w) * (1 - m) * step(0, 0.12, c)); // fens lie low
      const rv = Math.abs(n2(x / 340 + 9.1, z / 340 + 4.6));
      if (c > 0.02 && rv < 0.06) h = lerp(h, SEA - 5, (1 - step(0.018, 0.06, rv)) * (1 - m * 0.55) * step(0.02, 0.1, c)); // rivers
      const reach = step(0.4, 0.56, k) * (1 - m) * step(0.06, 0.2, c);
      return [h, m * 9 + reach * 7 + 1.2, t, w, k, m, reach];
    },
    biome = (h, t, w, k, m, y) =>
      h < SEA - 1.5
        ? 0
        : h < SEA + 1.6 && w < 0.3
          ? 1
          : m > 0.5
            ? 7
            : t < -0.25
              ? 4
              : w > 0.33
                ? 6
                : t > 0.27 && w < 0.2
                  ? 5
                  : k > 0.45
                    ? 8
                    : k < -0.4
                      ? 9
                      : w > -0.02
                        ? 3
                        : 2;
  const plain = () => new Uint16Array(CC * Y),
    NY = 33,
    G = 25 * NY,
    D3 = new Float32Array(G),
    CA = new Float32Array(G),
    CB = new Float32Array(G),
    CV = new Float32Array(G),
    IS = new Float32Array(G),
    L = [0, 1, 2, 3, 4].map(() => new Float32Array(NY));
  const column = (A, o, i, j, a, c) => {
      for (let k = 0, n = i + j * 5; k < NY; k++, n += 25) o[k] = (A[n] * (1 - a) + A[n + 1] * a) * (1 - c) + (A[n + 5] * (1 - a) + A[n + 6] * a) * c;
    },
    mixY = (o, y) => {
      const k = y >> 2,
        e = (y & 3) / 4;
      return o[k] * (1 - e) + o[k + 1] * e;
    };
  function veins(b, r, list) {
    for (const [n, lo, hi, size, id, deep] of list)
      for (let i = 0; i < n; i++) {
        if (n < 1 && r() > n) continue;
        let x = (r() * C) | 0,
          y = (lo + r() * r() * (hi - lo)) | 0,
          z = (r() * C) | 0;
        for (let k = 0; k < size; k++) {
          if (x >= 0 && z >= 0 && x < C && z < C && y > 1 && y < Y) {
            const q = x + z * C + y * CC;
            if (b[q] === B.slate) b[q] = id;
            else if (b[q] === B.nightrock && deep) b[q] = deep;
          }
          const d = (r() * 6) | 0;
          d === 0 ? x++ : d === 1 ? x-- : d === 2 ? y++ : d === 3 ? y-- : d === 4 ? z++ : z--;
        }
      }
  }

  /* The daylight world, one chunk of bare ground at a time */
  function raw0(cx, cz) {
    const X = cx * C,
      Z = cz * C,
      b = plain(),
      hm = new Uint8Array(CC),
      bio = new Uint8Array(CC),
      P = [];
    let isle = false;
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 5; i++) {
        const q = at(X + i * 4, Z + j * 4);
        P.push(q);
        if (q[6] > 0.02) isle = true;
      }
    for (let k = 0; k < NY; k++)
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 5; i++) {
          const n = i + j * 5 + k * 25,
            x = X + i * 4,
            z = Z + j * 4,
            y = k * 4,
            q = P[i + j * 5];
          D3[n] = q[1] > 1.3 ? n3(x / 27, y / 19, z / 27) : n3(x / 34, y / 24, z / 34);
          if (y < q[0] + 24) {
            CA[n] = n3(x / 31, y / 21, z / 31);
            CB[n] = n3(x / 31 + 80, y / 21 + 40, z / 31 - 33);
            CV[n] = y < 58 ? n3(x / 58 - 9, y / 26 + 3, z / 58) : -1;
          } else ((CA[n] = CB[n] = 1), (CV[n] = -1));
          if (isle) IS[n] = q[6] > 0.02 ? n3(x / 33 + 7, y / 21, z / 33) * 1.35 - Math.abs(y - 100) / 17 + q[6] * 0.55 - 0.28 : -1;
        }
    for (let z = 0; z < C; z++)
      for (let x = 0; x < C; x++) {
        const i = x >> 2,
          j = z >> 2,
          a = (x & 3) / 4,
          c = (z & 3) / 4,
          n = i + j * 5,
          v = k => (P[n][k] * (1 - a) + P[n + 1][k] * a) * (1 - c) + (P[n + 5][k] * (1 - a) + P[n + 6][k] * a) * c,
          wx = X + x,
          wz = Z + z,
          fine = n2(wx / 13, wz / 13),
          h = v(0) + fine * 0.9,
          amp = v(1),
          t = v(2) + fine * 0.03,
          w = v(3) + fine * 0.03,
          k = v(4),
          m = v(5),
          bi = biome(h, t, w, k, m),
          col = x + z * C;
        bio[col] = bi;
        column(D3, L[0], i, j, a, c);
        column(CA, L[1], i, j, a, c);
        column(CB, L[2], i, j, a, c);
        column(CV, L[3], i, j, a, c);
        if (isle) column(IS, L[4], i, j, a, c);
        const deep = 21 + n2(wx / 40, wz / 40) * 8,
          mar = n2(wx / 60 + 20, wz / 60),
          chalk = w < -0.12 && mar > 0.05,
          patch = n2(wx / 19 - 6, wz / 19),
          wide = 0.07 + 0.03 * n2(wx / 90, wz / 90 + 31);
        let depth = 0,
          seen = 0,
          caved = false,
          top = 0;
        for (let y = Y - 2; y >= 0; y--) {
          const q = col + y * CC;
          if (y === 0 || (y === 1 && hash(wx, wz, 9) < 0.5)) {
            b[q] = B.firm;
            continue;
          }
          let solid = y < h - amp * 1.1 - 2 || y < h + mixY(L[0], y) * amp * 1.6;
          if (!solid && isle && y > 78) solid = mixY(L[4], y) > 0;
          if (!solid) {
            b[q] = y <= SEA ? B.water : 0;
            depth = 0;
            caved = false;
            continue;
          }
          const wet = seen ? false : h < SEA + 1 && y < SEA + 1;
          if (!top) top = y;
          if (y < h + 20 && !(wet && y > top - 7) && !(h < SEA + 1 && y > h - 8)) {
            const A = mixY(L[1], y),
              Q = mixY(L[2], y),
              V = mixY(L[3], y),
              g = wide + (y < 30 ? 0.025 : 0);
            if ((Math.abs(A) < g && Math.abs(Q) < g) || V > 0.34 + (y > 40 ? (y - 40) * 0.02 : 0)) {
              b[q] = y < 8 ? B.magma : 0;
              if (seen || depth) caved = true;
              depth = caved ? 9 : 0;
              if (y === top) top = 0;
              continue;
            }
          }
          depth++;
          if (caved && depth < 9) depth = 9;
          let o;
          const under = !seen && b[q + CC] === B.water;
          if (depth === 1) {
            seen = 1;
            o =
              under || bi < 2
                ? patch > 0.3
                  ? B.clay
                  : y < SEA - 9 || bi === 4
                    ? B.shingle
                    : bi === 6
                      ? B.mud
                      : B.sand
                : bi === 5
                  ? B.sand
                  : bi === 4 || (bi === 7 && y > 92 + patch * 6)
                    ? y > 100
                      ? B.snow
                      : B.frost
                    : bi === 7 && y > 80 + patch * 9
                      ? B.slate
                      : bi === 6 && y <= SEA + 1 && patch > 0
                        ? B.mud
                        : B.turf;
          } else if (depth < 5) {
            const u = b[q + CC];
            o =
              bi === 5 && !under
                ? depth < 4
                  ? B.sand
                  : B.sandrock
                : bi < 2 || under
                  ? bi === 6
                    ? B.mud
                    : u === B.clay && depth < 4
                      ? B.clay
                      : depth < 4
                        ? u === B.shingle
                          ? B.shingle
                          : B.sand
                        : B.sandrock
                  : bi === 7 && y > 80
                    ? B.slate
                    : B.loam;
          } else
            o =
              bi === 5 && y > h - 13
                ? B.sandrock
                : chalk && y > h - 17 && y > 34
                  ? hash(wx * 3 + y, wz, 11) < 0.05
                    ? B.chalkflint
                    : B.chalk
                  : y < deep
                    ? B.nightrock
                    : Math.abs(mixY(L[3], y) + mar * 0.5 - 0.02) < 0.035
                      ? B.marble
                      : B.slate;
          b[q] = o;
        }
        hm[col] = top;
      }
    const r = dice(cx, cz, 5);
    veins(b, r, [
      [11, 6, 104, 12, B.coalore],
      [9, 18, 84, 9, B.copperore, B.nightcopper],
      [8, 5, 60, 7, B.ironore, B.nightiron],
      [3, 4, 36, 6, B.silverore, B.nightsilver],
      [1.4, 4, 34, 4, B.geode, B.nightgeode],
      [0.12, 3, 14, 3, B.starore, B.starore],
      [3, 30, 70, 18, B.loam],
      [2, 20, 60, 16, B.shingle, B.shingle],
    ]);
    const o = { cx, cz, dim: 0, b, hm, bio, marks: [], done: false };
    o.feats = features(o);
    return o;
  }

  /* The Underglow: one huge cave with a floor, a roof and a sea of magma */
  function raw1(cx, cz) {
    const X = cx * C,
      Z = cz * C,
      b = plain(),
      hm = new Uint8Array(CC),
      bio = new Uint8Array(CC);
    for (let k = 0; k < NY; k++)
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 5; i++) {
          const n = i + j * 5 + k * 25,
            x = X + i * 4,
            z = Z + j * 4,
            y = k * 4;
          D3[n] =
            n3(x / 52 + 300, y / 34, z / 52) * 1.05 +
            n3(x / 21, y / 17 + 50, z / 21 + 300) * 0.34 +
            step(34, 8, y) * 0.9 +
            step(98, 118, y) * 1.2 -
            step(30, 46, y) * step(92, 70, y) * 0.26 -
            0.06;
        }
    for (let z = 0; z < C; z++)
      for (let x = 0; x < C; x++) {
        const wx = X + x,
          wz = Z + z,
          col = x + z * C,
          i = x >> 2,
          j = z >> 2;
        column(D3, L[0], i, j, (x & 3) / 4, (z & 3) / 4);
        const u = n2(wx / 120 + 400, wz / 120),
          v = n2(wx / 95, wz / 95 - 400),
          pt = n2(wx / 15, wz / 15 + 90),
          bi = u > 0.16 ? 20 : v > 0.2 ? 22 : u < -0.22 ? 21 : 23;
        bio[col] = bi;
        let depth = 0,
          top = 0;
        for (let y = Y - 1; y >= 0; y--) {
          const q = col + y * CC;
          if (!y || y === Y - 1) {
            b[q] = B.firm;
            continue;
          }
          if (mixY(L[0], y) <= 0) {
            b[q] = y <= 22 ? B.magma : 0;
            depth = 0;
            continue;
          }
          depth++;
          const lit = y > 21 && y < 96;
          if (depth === 1 && lit && !top) top = y;
          b[q] =
            depth === 1 && lit
              ? bi === 20
                ? pt > -0.25
                  ? B.glowmoss
                  : B.gloomrock
                : bi === 21
                  ? B.ash
                  : bi === 23 && y < 27
                    ? B.nightrock
                    : pt > 0.28
                      ? B.ash
                      : B.gloomrock
              : depth < 4 && bi === 21 && lit
                ? B.ash
                : B.gloomrock;
        }
        hm[col] = top;
      }
    const r = dice(cx, cz, 6);
    for (const [n, id, size] of [
      [5, B.emberrock, 7],
      [6, B.nightrock, 16],
      [3, B.nightsilver, 6],
      [2, B.nightgeode, 4],
    ])
      for (let i = 0; i < n; i++) {
        let x = (r() * C) | 0,
          y = (6 + r() * 110) | 0,
          z = (r() * C) | 0;
        for (let k = 0; k < size; k++) {
          const q = x + z * C + y * CC;
          if (x >= 0 && z >= 0 && x < C && z < C && y > 1 && y < Y - 1 && b[q] === B.gloomrock) b[q] = id;
          const d = (r() * 6) | 0;
          d === 0 ? x++ : d === 1 ? x-- : d === 2 ? y++ : d === 3 ? y-- : d === 4 ? z++ : z--;
        }
      }
    const o = { cx, cz, dim: 1, b, hm, bio, marks: [], done: false };
    o.feats = features(o);
    return o;
  }

  /* Things that stand on the ground. Each is drawn into every chunk it touches, never more than one chunk away from home. */
  const HAM = 13,
    hamlet = (rx, rz) => {
      const x = rx * HAM + 3 + ((hash(rx, rz, 40) * (HAM - 6)) | 0),
        z = rz * HAM + 3 + ((hash(rx, rz, 41) * (HAM - 6)) | 0);
      if (hash(rx, rz, 42) > 0.72) return null;
      const [h, , t, w, k, m] = at(x * C + 8, z * C + 8),
        b = biome(h, t, w, k, m);
      return h > SEA + 2 && h < SEA + 22 && m < 0.1 && (b === 2 || b === 3 || b === 9 || b === 8) ? [x, z] : null;
    },
    ALT = 11,
    altarAt = (rx, rz) => [rx * ALT + 2 + ((hash(rx, rz, 50) * (ALT - 4)) | 0), rz * ALT + 2 + ((hash(rx, rz, 51) * (ALT - 4)) | 0)];
  const nearHamlet = (x, z) => {
      let best = null,
        d = 1e9;
      const X = Math.floor(x / C / HAM),
        Q = Math.floor(z / C / HAM);
      for (let i = -3; i < 4; i++)
        for (let j = -3; j < 4; j++) {
          const h = hamlet(X + i, Q + j);
          if (h) {
            const e = Math.hypot(h[0] * C + 8 - x, h[1] * C + 8 - z);
            if (e < d) ((d = e), (best = [h[0] * C + 8, h[1] * C + 8]));
          }
        }
      return best;
    },
    nearAltar = (x, z) => {
      let best = null,
        d = 1e9;
      const X = Math.floor(x / C / ALT),
        Q = Math.floor(z / C / ALT);
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++) {
          const h = altarAt(X + i, Q + j),
            e = Math.hypot(h[0] * C + 8 - x, h[1] * C + 8 - z);
          if (e < d) ((d = e), (best = [h[0] * C + 8, h[1] * C + 8]));
        }
      return best;
    };
  function features(o) {
    const { cx, cz, b, hm, bio, dim } = o,
      r = dice(cx, cz, dim ? 21 : 20),
      F = [],
      X = cx * C,
      Z = cz * C,
      topAt = (x, z) => b[x + z * C + hm[x + z * C] * CC],
      add = (k, x, y, z, e = {}) => F.push({ k, x: X + x, y, z: Z + z, s: (r() * 2e9) | 0, ...e }),
      flat = n => {
        let lo = 255,
          hi = 0;
        for (let i = 8 - n; i <= 8 + n; i += 2)
          for (let j = 8 - n; j <= 8 + n; j += 2) {
            const h = hm[i + j * C];
            lo = Math.min(lo, h);
            hi = Math.max(hi, h);
          }
        return hi - lo;
      },
      mid = hm[8 + 8 * C],
      dry = mid > SEA + 1;
    if (dim) {
      const [ax, az] = altarAt(Math.floor(cx / ALT), Math.floor(cz / ALT)),
        near = Math.max(Math.abs(cx - ax), Math.abs(cz - az));
      if (!near) {
        add('altar', 8, 46, 8);
        return F;
      }
      if (near < 2) return F;
      if (hash(cx, cz, 52) < 0.035 && mid > 24) {
        add('camp', 8, mid, 8);
        return F;
      }
      for (let i = 0; i < 9; i++) {
        const x = (r() * C) | 0,
          z = (r() * C) | 0,
          h = hm[x + z * C],
          v = topAt(x, z);
        if (h < 23) continue;
        if (v === B.glowmoss && r() < 0.5) add('glowtree', x, h, z);
        else if (v === B.gloomrock && bio[x + z * C] === 22 && r() < 0.5) add('shards', x, h, z);
      }
      return F;
    }
    const bi = bio[8 + 8 * C],
      ham = hamlet(Math.floor(cx / HAM), Math.floor(cz / HAM)),
      hd = ham ? Math.max(Math.abs(cx - ham[0]), Math.abs(cz - ham[1])) : 9;
    let busy = false;
    if (hd < 3 && dry && flat(5) < 7) {
      const n = cx - ham[0] + (cz - ham[1]) * 5;
      if (!hd) {
        add('square', 8, mid, 8);
        busy = true;
      } else if (hd === 1 || hash(cx, cz, 43) < 0.35) {
        add(hash(cx, cz, 44) < 0.24 ? 'garden' : 'burrow', 8, mid, 8, {
          job: ['farmer', 'miner', 'tailor', 'smith'][(n + 40) % 4],
          d: Math.abs(cx - ham[0]) > Math.abs(cz - ham[1]) ? (cx > ham[0] ? 3 : 1) : cz > ham[1] ? 0 : 2,
        });
        busy = true;
      }
    }
    const q = hash(cx, cz, 45);
    if (!busy && hd > 3 && dry) {
      if (q < 0.011 && bi !== 7) {
        add('crater', 8, mid, 8);
        busy = true;
      } else if (q < 0.024 && flat(4) < 6 && bi !== 5) {
        add('tower', 8, mid, 8);
        busy = true;
      } else if (q < 0.035 && flat(4) < 5) {
        add('ring', 8, mid, 8);
        busy = true;
      } else if (q < 0.05 && flat(3) < 6 && mid < 84) {
        add('workings', 8, mid, 8, { v: 20 + ((hash(cx, cz, 46) * 14) | 0) });
        busy = true;
      } else if (bi === 5 && q < 0.1) {
        add(q < 0.075 ? 'bones' : 'arch', 8, mid, 8);
        busy = true;
      }
    }
    if (hash(cx, cz, 47) < 0.07) add('den', 8, (12 + hash(cx, cz, 48) * 26) | 0, 8);
    for (let i = 0; i < 3; i++)
      if (r() < 0.5) {
        const x = (3 + r() * 10) | 0,
          z = (3 + r() * 10) | 0;
        for (let y = 40; y > 12; y--) {
          const k = x + z * C + y * CC;
          if (!b[k] && !b[k + CC] && OPAQUE[b[k - CC]]) {
            add('pool', x, y - 1, z);
            break;
          }
        }
      }
    const N = { 2: 2, 3: 11, 4: 7, 5: 5, 6: 6, 7: 3, 8: 5, 9: 5 }[bi] || 0;
    for (let i = 0; i < N; i++) {
      const x = (1 + r() * 14) | 0,
        z = (1 + r() * 14) | 0,
        h = hm[x + z * C],
        v = topAt(x, z),
        k = bio[x + z * C],
        e = r();
      if (h <= SEA || h > 116 || (busy && Math.hypot(x - 8, z - 8) < 9)) continue;
      if (v === B.turf || v === B.mud) {
        if (k === 2) e < 0.6 && add('hazel', x, h, z);
        else if (k === 3) add(e < 0.82 ? 'amber' : 'hazel', x, h, z);
        else if (k === 6) add('capTree', x, h, z);
        else if (k === 7) e < 0.6 && add('pine', x, h, z);
        else if (k === 8) add('hazel', x, h, z);
        else if (k === 9)
          i === 0 && !busy && Math.abs(x - 8) < 6 && Math.abs(z - 8) < 6 && e < 0.75 ? add('giant', x, h, z) : e < 0.5 && add('hazel', x, h, z);
      } else if (v === B.frost) add('pine', x, h, z);
      else if (v === B.sand && k === 5) e < 0.55 ? add('barrels', x, h, z) : 0;
    }
    if (!busy && r() < 0.06 && (bi === 2 || bi === 7 || bi === 4)) add('boulder', 8, mid, 8);
    return F;
  }

  const DRAW = {
    blob(P, x, y, z, rx, ry, rz, v, r, rag = 0.25) {
      const X = Math.ceil(rx),
        Q = Math.ceil(ry),
        Z = Math.ceil(rz);
      for (let j = -Q; j <= Q; j++)
        for (let k = -Z; k <= Z; k++)
          for (let i = -X; i <= X; i++) {
            const d = (i / rx) ** 2 + (j / ry) ** 2 + (k / rz) ** 2;
            if (d < 1 - rag * hash(x + i * 7 + j * 131, z + k * 5, 6)) P.air(Math.round(x + i), Math.round(y + j), Math.round(z + k), v);
          }
    },
    line(P, a, b, v) {
      const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]))) || 1;
      for (let i = 0; i <= n; i++)
        P.set(Math.round(lerp(a[0], b[0], i / n)), Math.round(lerp(a[1], b[1], i / n)), Math.round(lerp(a[2], b[2], i / n)), v);
    },
    hazel(P, x, y, z, r) {
      const h = (4 + r() * 3) | 0,
        w = 2.5 + r() * 0.9;
      DRAW.blob(P, x, y + h + 1, z, w, w * 0.92, w, B.hazelLeaf, r);
      if (r() < 0.4) DRAW.blob(P, x + (r() < 0.5 ? 2 : -2), y + h - 1, z + ((r() * 3) | 0) - 1, 1.9, 1.7, 1.9, B.hazelLeaf, r);
      for (let i = 1; i <= h + 1; i++) P.set(x, y + i, z, B.hazelLog);
      P.set(x, y, z, B.loam);
    },
    amber(P, x, y, z, r) {
      const h = (7 + r() * 5) | 0;
      let ax = x,
        az = z;
      const dx = r() < 0.5 ? 1 : -1,
        dz = r() < 0.5 ? 1 : -1;
      for (let i = 1; i <= h; i++) {
        if (i === (h >> 1) + 1) ax += dx;
        if (i === h - 1) az += dz;
        P.set(ax, y + i, az, B.amberLog);
      }
      for (const [i, w, sx, sz] of [
        [h + 1, 3.6, 0, 0],
        [h - 2, 2.7, dx * 2, 0],
        [h - 4, 2.2, 0, -dz * 2],
      ])
        DRAW.blob(P, ax + sx, y + i, az + sz, w, 1.5, w, B.amberLeaf, r, 0.35);
      P.set(x, y, z, B.loam);
    },
    pine(P, x, y, z, r) {
      const h = (9 + r() * 7) | 0,
        o = r() * 6;
      for (let i = 2; i <= h + 2; i++) {
        const k = 1 - (i - 2) / (h + 1),
          w = 0.7 + k * 2.9;
        for (let u = -4; u <= 4; u++)
          for (let v = -4; v <= 4; v++) {
            const d = Math.hypot(u, v),
              a = Math.atan2(v, u) + o - i * 1.05,
              arm = Math.cos(a * 2) * 0.5 + 0.5;
            if (d < 0.5 || d < w * (0.45 + arm * 0.65)) P.air(x + u, y + i, z + v, B.pineLeaf);
          }
      }
      for (let i = 1; i <= h; i++) P.set(x, y + i, z, B.pineLog);
      P.set(x, y, z, B.loam);
    },
    giant(P, x, y, z, r) {
      const h = (25 + r() * 8) | 0;
      for (let i = -4; i <= h; i++) {
        const w = i < 5 ? 3.2 + (5 - i) * 0.32 * (i > -2 ? 1 : 0) : 2.5 - (i / h) * 1.1;
        for (let u = -5; u <= 5; u++)
          for (let v = -5; v <= 5; v++) {
            const a = Math.atan2(v, u),
              e = w * (i < 5 ? 0.72 + 0.28 * Math.cos(a * 5 + x) : 1);
            if (Math.hypot(u, v) < e) P.set(x + u, y + i, z + v, B.hazelLog);
          }
      }
      const n = (5 + r() * 3) | 0;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + r(),
          e = 5 + r() * 3.5,
          k = h - 3 - r() * 10,
          q = [x + Math.cos(a) * e, y + k + 3, z + Math.sin(a) * e];
        DRAW.line(P, [x, y + k, z], q, B.hazelLog);
        DRAW.blob(P, q[0], q[1] + 1, q[2], 4.3, 2.6, 4.3, B.hazelLeaf, r);
      }
      DRAW.blob(P, x, y + h + 1, z, 6.5, 3.6, 6.5, B.hazelLeaf, r);
      if (r() < 0.5) {
        for (let i = 1; i < 4; i++) for (let u = -1; u < 2; u++) for (let v = -1; v < 6; v++) P.set(x + u, y + i, z + v, 0);
        P.set(x - 1, y + 1, z - 1, B.crate | (2 << 10));
        P.mark('crate', x - 1, y + 1, z - 1, 'hollow');
        P.set(x + 1, y + 1, z - 1, B.torch);
      }
    },
    capTree(P, x, y, z, r) {
      const h = (4 + r() * 6) | 0,
        w = 2.5 + r() * 2.2,
        dx = ((r() * 3) | 0) - 1;
      for (let i = 1; i <= h; i++) {
        P.set(x + (i > h / 2 ? dx : 0), y + i, z, B.capLog);
        if (w > 3.8) P.set(x + 1 + (i > h / 2 ? dx : 0), y + i, z, B.capLog);
      }
      const X = x + dx,
        R = Math.ceil(w);
      for (let j = 0; j <= R; j++)
        for (let u = -R; u <= R; u++)
          for (let v = -R; v <= R; v++) {
            const d = Math.hypot(u, v, j * 1.45);
            if (d < w + 0.2 && (d > w - 1.3 || !j)) P.air(X + u, y + h + 1 + j - (Math.hypot(u, v) > w - 0.8 ? 1 : 0), z + v, B.capFlesh);
          }
    },
    glowtree(P, x, y, z, r) {
      const h = (5 + r() * 11) | 0,
        w = 2.5 + r() * 2.5;
      for (let i = 1; i <= h; i++) P.set(x, y + i, z, B.capLog);
      const R = Math.ceil(w);
      for (let j = 0; j <= R; j++)
        for (let u = -R; u <= R; u++)
          for (let v = -R; v <= R; v++) {
            const d = Math.hypot(u, v, j * 1.7);
            if (d < w + 0.2 && (d > w - 1.2 || !j)) P.air(x + u, y + h + 1 + j, z + v, B.glowFlesh);
          }
      for (let i = 0; i < 7; i++) {
        const a = r() * 6.283,
          e = w * 0.8,
          X = Math.round(x + Math.cos(a) * e),
          Z = Math.round(z + Math.sin(a) * e);
        for (let k = 0; k < 1 + r() * 3; k++) P.air(X, y + h - k, Z, B.rootlet);
      }
    },
    shards(P, x, y, z, r) {
      const n = (3 + r() * 4) | 0;
      for (let i = 0; i < n; i++) {
        const X = x + ((r() * 5) | 0) - 2,
          Z = z + ((r() * 5) | 0) - 2;
        for (let k = 3; k > -3; k--)
          if (P.is(X, y + k, Z)) {
            P.air(X, y + k + 1, Z, B.crystal);
            break;
          }
      }
    },
    barrels(P, x, y, z, r) {
      const n = (1 + r() * 3) | 0;
      for (let i = 0; i < n; i++)
        P.air(x + (i ? ((r() * 3) | 0) - 1 : 0), y + 1 + (i === 1 && r() < 0.4 ? 1 : 0), z + (i ? ((r() * 3) | 0) - 1 : 0), B.barrel);
    },
    boulder(P, x, y, z, r) {
      const w = 2 + r() * 2;
      for (let i = -5; i <= 5; i++)
        for (let j = -4; j <= 5; j++)
          for (let k = -5; k <= 5; k++)
            if (Math.hypot(i, j * 1.2, k) < w + n3((x + i) / 3, (y + j) / 3, (z + k) / 3) * 1.6)
              P.set(x + i, y + j, z + k, j > w * 0.6 ? B.turf : B.slate);
    },
    pool(P, x, y, z, r) {
      const w = 1.6 + r() * 2.2;
      for (let i = -4; i <= 4; i++)
        for (let k = -4; k <= 4; k++)
          if (
            Math.hypot(i, k) < w &&
            P.ok(x + i, y, z + k) &&
            P.ok(x + i + 1, y, z + k) &&
            P.ok(x + i - 1, y, z + k) &&
            P.ok(x + i, y, z + k + 1) &&
            P.ok(x + i, y, z + k - 1) &&
            P.ok(x + i, y - 1, z + k)
          )
            P.set(x + i, y, z + k, B.water);
    },
    bones(P, x, y, z, r) {
      for (let i = -7; i <= 7; i++) {
        P.set(x + i, y + 1 + (i > 5 ? 1 : 0), z, B.chalk);
        if (i % 3 === 0 && Math.abs(i) < 7)
          for (const s of [-1, 1])
            for (const [a, h] of [
              [1, 2],
              [2, 3],
              [3, 3],
              [4, 2],
              [4, 1],
            ])
              P.set(x + i, y + h + 1, z + a * s, B.chalk);
      }
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = -1; k < 3; k++) if (i + j < 6) P.set(x + 8 + i, y + 1 + j, z + k, B.chalk);
      P.set(x + 11, y + 3, z - 1, 0);
      P.set(x + 11, y + 3, z + 2, 0);
      P.set(x - 2, y + 1, z + 2, B.crate);
      P.mark('crate', x - 2, y + 1, z + 2, 'bones');
    },
    arch(P, x, y, z, r) {
      const w = 8,
        t = r() * 3;
      for (let a = 0; a <= 40; a++) {
        const q = (a / 40) * Math.PI,
          u = Math.cos(q) * w,
          h = Math.sin(q) * 9;
        for (let i = -2; i <= 2; i++)
          for (let j = -2; j <= 2; j++)
            for (let k = -2; k <= 2; k++)
              if (Math.hypot(i, j, k) < 1.7 + Math.abs(Math.cos(q)) * 0.7)
                P.set(
                  Math.round(x + u * Math.cos(t)) + i,
                  Math.round(y + h - 1) + j,
                  Math.round(z + u * Math.sin(t)) + k,
                  ((y + h + j) | 0) % 4 ? B.sandrock : B.sand,
                );
      }
    },
    crater(P, x, y, z, r) {
      for (let i = -9; i <= 9; i++)
        for (let k = -9; k <= 9; k++) {
          const d = Math.hypot(i, k);
          if (d > 9) continue;
          const g = y - 5.5 + d * d * 0.1;
          for (let j = y - 7; j <= y + 8; j++) {
            if (j > g && d < 8) P.set(x + i, j, z + k, 0);
            else if (j > g - 2 && j <= g && d < 8.5)
              P.set(x + i, j, z + k, d < 3.5 ? B.nightrock : hash(x + i, z + k, 7) < 0.5 ? B.shingle : B.slate);
          }
        }
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          for (let k = -1; k <= 1; k++) if (Math.abs(i) + Math.abs(j) + Math.abs(k) < 2 || r() < 0.25) P.set(x + i, y - 5 + j, z + k, B.starore);
    },
    tower(P, x, y, z, r) {
      const h = (11 + r() * 5) | 0;
      for (let i = -5; i <= 5; i++)
        for (let k = -5; k <= 5; k++) {
          const d = Math.hypot(i, k);
          if (d > 4.6) continue;
          for (let j = -5; j < 1; j++) P.set(x + i, y + j, z + k, B.slateBrick);
          for (let j = 1; j <= h + 2; j++) {
            const wall = d > 3.5,
              gone = j > h - 5 && hash(x + i + j * 9, z + k, 14) < (j - h + 5) * 0.13,
              floor = (j === 5 || j === h) && !(i === 0 && k === -3);
            if (j > h && (!wall || (i + k) & 1)) {
              P.set(x + i, y + j, z + k, 0);
              continue;
            }
            P.set(
              x + i,
              y + j,
              z + k,
              wall
                ? gone
                  ? 0
                  : j % 4 === 3 && (!i || !k)
                    ? 0
                    : hash(x + i, z + k + j * 7, 15) < 0.2
                      ? B.slate
                      : B.slateBrick
                : floor
                  ? gone
                    ? 0
                    : B.pinePlank
                  : 0,
            );
          }
        }
      for (let j = 1; j < 3; j++) P.set(x, y + j, z + 4, 0);
      for (let j = 1; j <= h; j++) P.set(x, y + j, z - 3, B.ladder | (2 << 10));
      P.set(x + 2, y + 6, z, B.crate | (1 << 10));
      P.mark('crate', x + 2, y + 6, z, 'tower');
      P.set(x - 2, y + 1, z, B.nest);
      P.mark('cairn', x, y + h + 1, z);
      P.set(x - 2, y + 6, z + 1, B.lantern);
    },
    ring(P, x, y, z, r) {
      for (let i = -6; i <= 6; i++)
        for (let k = -6; k <= 6; k++) {
          const d = Math.hypot(i, k);
          if (d > 6.3) continue;
          for (let j = 1; j < 8; j++) P.set(x + i, y + j, z + k, 0);
          for (let j = -4; j < 1; j++) if (!P.is(x + i, y + j, z + k) || !j) P.set(x + i, y + j, z + k, !j && r() < 0.55 ? B.nightBrick : B.loam);
          if (!r.k) r.k = 1;
        }
      let left = 2;
      for (let i = -1; i < 2; i++)
        for (let k = -1; k < 2; k++) if (i || k) P.set(x + i, y, z + k, hash(x + i, z + k, 16) < 0.4 && left-- > 0 ? B.brokenrune : B.rune);
      for (let j = -3; j < 1; j++) P.set(x, y + j, z, j < -2 ? B.nightBrick : 0);
      for (let a = 0; a < 6; a++) {
        const X = Math.round(x + Math.cos(a * 1.0472) * 5),
          Z = Math.round(z + Math.sin(a * 1.0472) * 5),
          h = (1 + hash(X, Z, 17) * 5) | 0;
        for (let j = 1; j <= h; j++) P.set(X, y + j, Z, B.nightBrick);
        if (h > 3) P.set(X, y + h + 1, Z, B.torch);
      }
      P.set(x + 3, y + 1, z + 3, B.crate);
      P.mark('crate', x + 3, y + 1, z + 3, 'ring');
    },
    den(P, x, y, z, r) {
      for (let i = -4; i <= 4; i++)
        for (let j = -1; j <= 4; j++)
          for (let k = -4; k <= 4; k++) {
            const e = Math.abs(i) === 4 || Math.abs(k) === 4 || j < 0 || j > 3;
            P.set(
              x + i,
              y + j,
              z + k,
              e
                ? (Math.abs(i) < 2 || Math.abs(k) < 2) && j >= 0 && j < 3 && hash(x + i + k, z, 18) < 0.5
                  ? 0
                  : hash(x + i * 3 + j, z + k, 19) < 0.3
                    ? B.nightrock
                    : B.nightBrick
                : 0,
            );
          }
      P.set(x, y, z, B.nest);
      for (const [i, k] of [
        [3, 3],
        [-3, 2],
      ]) {
        P.set(x + i, y, z + k, B.crate);
        P.mark('crate', x + i, y, z + k, 'den');
      }
      P.set(x - 3, y, z - 3, B.crystal);
    },
    workings(P, x, y, z, r, o) {
      const v = o.v;
      for (let j = v; j <= y + 1; j++) {
        for (let i = -2; i <= 2; i++)
          for (let k = -2; k <= 2; k++) {
            const e = Math.abs(i) === 2 || Math.abs(k) === 2;
            if (e) {
              if (Math.abs(i) === 2 && Math.abs(k) === 2) P.set(x + i, j, z + k, B.pineLog);
              else if (j > v + 3 && j <= y && P.ok(x + i, j, z + k) !== true && !P.is(x + i, j, z + k)) P.set(x + i, j, z + k, B.pinePlank);
            } else P.set(x + i, j, z + k, 0);
          }
        P.set(x, j, z - 2, B.pineLog);
        P.set(x, j, z - 1, B.ladder | (2 << 10));
      }
      for (let j = 1; j < 5; j++)
        for (const [i, k] of [
          [-2, -2],
          [2, -2],
          [-2, 2],
          [2, 2],
        ])
          P.set(x + i, y + j, z + k, B.pineLog);
      for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) P.set(x + i, y + 5, z + k, B.pinePlank + 0);
      P.set(x + 1, y + 4, z + 1, B.lantern | (1 << 10));
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        for (let n = 3; n <= 22; n++)
          for (let s = -1; s <= 1; s++)
            for (let j = -1; j <= 3; j++) {
              const X = x + dx * n + (dz ? s : 0),
                Z = z + dz * n + (dx ? s : 0),
                prop = n % 5 === 0;
              if (j < 0) {
                if (!P.is(X, v + j, Z)) P.set(X, v + j, Z, B.pinePlank);
              } else if (j === 3) prop && P.set(X, v + 3, Z, B.pinePlank);
              else
                P.set(
                  X,
                  v + j,
                  Z,
                  prop && s ? (j === 2 ? B.pinePlank : B.pinePlankFence) : prop && !s && j === 2 && n % 10 === 0 ? B.lantern | (1 << 10) : 0,
                );
            }
      for (const [i, k] of [
        [12, 1],
        [-17, -1],
        [1, 18],
      ]) {
        P.set(x + i, v, z + k, B.crate);
        P.mark('crate', x + i, v, z + k, 'mine');
      }
      P.set(x - 1, v, z - 21, B.nest);
    },
    burrow(P, x, y, z, r, o) {
      const D = o.d,
        w = (a, b) => (D === 0 ? [a, -b] : D === 2 ? [-a, b] : D === 1 ? [b, a] : [-b, -a]),
        put = (a, j, b, v) => {
          const [i, k] = w(a, b);
          P.set(x + i, y + j, z + k, v);
        }; // b points out of the front door
      for (let i = -7; i <= 7; i++)
        for (let k = -7; k <= 7; k++) {
          const d = Math.hypot(i, k);
          if (d > 6.5) continue;
          for (let j = -5; j < 1; j++)
            if (j > -2 || !P.is(x + i, y + j, z + k)) P.set(x + i, y + j, z + k, d < 4.2 && !j ? B.hazelPlank : j ? B.loam : B.turf);
          for (let j = 1; j < 9; j++) {
            const e = Math.hypot(d, j * 1.12);
            P.set(x + i, y + j, z + k, e < 4.3 ? 0 : e < 5.7 ? (Math.hypot(d, (j + 1) * 1.12) >= 5.7 ? B.turf : e < 4.9 ? B.thatch : B.loam) : 0);
          }
        }
      for (let b = 3; b < 8; b++) for (let a = -1; a <= 1; a++) for (let j = 1; j < 4; j++) if (b > 4 || (j < 3 && !a)) put(a, j, b, 0);
      for (let j = 1; j < 4; j++) for (const a of [-1, 0, 1]) put(a, j, 5, j === 3 || a ? B.amberPlank : 0);
      const dm = [0, 1, 2, 3][D];
      put(0, 1, 5, B.amberPlankDoor | (dm << 10));
      put(0, 2, 5, B.amberPlankDoor | ((dm | 8) << 10));
      for (let a = -1; a < 2; a++) for (let b = 6; b < 9; b++) put(a, 0, b, B.shingle);
      put(-4, 2, 0, B.glass);
      put(4, 2, 0, B.glass);
      put(-5, 2, 0, 0);
      put(5, 2, 0, 0);
      put(-6, 2, 0, 0);
      put(6, 2, 0, 0);
      const bed = B.bed | (((dm + 2) & 3) << 10);
      put(-2, 1, -2, bed);
      put(-2, 1, -3, bed | (4 << 10));
      put(2, 1, -2, { farmer: B.pot, miner: B.kiln, tailor: B.shelf, smith: B.anvil }[o.job] | (dm << 10));
      put(3, 1, 0, B.table);
      put(3, 1, 1, B.stool);
      put(-3, 1, 1, B.crate | (((dm + 3) & 3) << 10));
      {
        const [i, k] = w(-3, 1);
        P.mark('crate', x + i, y + 1, z + k, 'home');
      }
      put(0, 3, 0, B.lantern | (1 << 10));
      put(2, 1, 7, B.hazelPlankFence);
      put(2, 2, 7, B.lantern);
      for (let j = 3; j < 7; j++) put(2, j, -3, B.clayBrick);
      const [i, k] = w(1, 0);
      P.mark('folk', x + i, y + 1, z + k, o.job);
    },
    garden(P, x, y, z, r) {
      for (let i = -5; i <= 5; i++)
        for (let k = -4; k <= 4; k++) {
          const e = Math.abs(i) === 5 || Math.abs(k) === 4;
          for (let j = -4; j < 1; j++)
            if (j > -1 || !P.is(x + i, y + j, z + k)) P.set(x + i, y + j, z + k, j ? B.loam : e ? B.turf : !k ? B.water : B.tilled | (1 << 10));
          for (let j = 1; j < 6; j++) P.set(x + i, y + j, z + k, 0);
          if (e) P.set(x + i, y + 1, z + k, i === 5 && !k ? B.hazelPlankGate | (1 << 10) : B.hazelPlankFence);
          else if (k)
            P.set(
              x + i,
              y + 1,
              z + k,
              i === 0 && k === 1
                ? 0
                : (k < -2 ? B.rootCrop : k < 0 ? B.grainCrop : k < 3 ? B.grainCrop : B.cottonCrop) | (((1 + hash(x + i, z + k, 22) * 3) | 0) << 10),
            );
        }
      P.set(x, y + 1, z + 1, B.scare);
      for (const k of [-5, 5]) P.set(x - 5, y + 1, z + k, B.gourd);
    },
    square(P, x, y, z, r) {
      for (let i = -7; i <= 7; i++)
        for (let k = -7; k <= 7; k++) {
          const d = Math.hypot(i, k);
          if (d > 7.3) continue;
          for (let j = -5; j < 1; j++)
            if (!j || !P.is(x + i, y + j, z + k))
              P.set(
                x + i,
                y + j,
                z + k,
                j ? B.loam : d < 5 ? (hash(x + i, z + k, 23) < 0.3 ? B.slateFlat : B.slateBrick) : hash(x + i, z + k, 24) < 0.5 ? B.shingle : B.turf,
              );
          for (let j = 1; j < 9; j++) P.set(x + i, y + j, z + k, 0);
          if (d < 2.3 && d > 1.2) P.set(x + i, y + 1, z + k, B.slateBrickWall);
          else if (d <= 1.2) {
            P.set(x + i, y, z + k, B.water);
            P.set(x + i, y - 1, z + k, B.slateBrick);
          }
        }
      for (const [i, k] of [
        [-5, -3],
        [5, 3],
        [-3, 5],
        [3, -5],
      ]) {
        P.set(x + i, y + 1, z + k, B.hazelPlankFence);
        P.set(x + i, y + 2, z + k, B.hazelPlankFence);
        P.set(x + i, y + 3, z + k, B.lantern);
      }
      P.set(x + 5, y + 1, z - 2, B.table);
      P.set(x + 5, y + 1, z - 1, B.stool);
      P.set(x - 5, y + 1, z + 2, B.bench);
      P.set(x - 5, y + 1, z + 1, B.fire);
      P.mark('folk', x + 3, y + 1, z + 2, 'miner');
      P.mark('folk', x - 3, y + 1, z - 2, 'smith');
    },
    camp(P, x, y, z, r) {
      for (let i = -4; i <= 4; i++)
        for (let k = -4; k <= 4; k++) {
          if (Math.hypot(i, k) > 4.3) continue;
          for (let j = -6; j < 1; j++) if (!j || !P.is(x + i, y + j, z + k)) P.set(x + i, y + j, z + k, B.nightBrick);
          for (let j = 1; j < 7; j++) P.set(x + i, y + j, z + k, 0);
          if (Math.hypot(i, k) > 3.3 && hash(x + i, z + k, 25) < 0.55)
            for (let j = 1; j < 2 + hash(x + i, z + k, 26) * 4; j++) P.set(x + i, y + j, z + k, B.nightBrick);
        }
      P.set(x, y + 1, z, B.brazier | (1 << 10));
      P.set(x + 2, y + 1, z + 1, B.crate);
      P.mark('crate', x + 2, y + 1, z + 1, 'camp');
      P.set(x - 2, y + 1, z - 1, B.nest);
    },
    // A tree of light, grown from the seed the Duskhart leaves behind
    sun(P, x, y, z, r) {
      const h = 13;
      for (let i = 1; i <= h; i++) {
        const w = i < 4 ? 1.9 - i * 0.25 : 1.1;
        for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) if (Math.hypot(u, v) < w) P.set(x + u, y + i, z + v, B.sunLog);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.283 + 0.3,
          q = [x + Math.cos(a) * 5, y + h - 1 + (i % 2) * 3, z + Math.sin(a) * 5];
        DRAW.line(P, [x, y + h - 4, z], q, B.sunLog);
        DRAW.blob(P, q[0], q[1] + 1, q[2], 3.3, 2.2, 3.3, B.sunLeaf, r);
      }
      DRAW.blob(P, x, y + h + 3, z, 5, 3.4, 5, B.sunLeaf, r);
    },
    // What a falling star leaves
    meteor(P, x, y, z, r) {
      for (let i = -5; i <= 5; i++)
        for (let k = -5; k <= 5; k++) {
          const d = Math.hypot(i, k);
          if (d > 5) continue;
          const g = y - 3 + d * d * 0.16;
          for (let j = y - 4; j <= y + 6; j++)
            if (j > g) P.set(x + i, j, z + k, 0);
            else if (j > g - 1.5) P.set(x + i, j, z + k, d < 2.5 ? B.nightrock : B.shingle);
        }
      P.set(x, y - 3, z, B.starore);
      P.set(x + 1, y - 3, z, B.starore);
      P.set(x, y - 3, z + 1, B.starore);
      if (r() < 0.6) P.set(x, y - 2, z, B.starore);
    },
    altar(P, x, y, z, r) {
      for (let i = -15; i <= 15; i++)
        for (let k = -15; k <= 15; k++) {
          const d = Math.hypot(i, k);
          if (d > 15.2) continue;
          for (let j = -6; j < 26; j++) {
            const e = Math.hypot(d, Math.max(0, j) * 0.8),
              v = j < 1 ? (d < 13 ? (j ? B.nightrock : (i + k) % 4 && (i - k) % 4 ? B.nightBrick : B.slateFlat) : B.gloomrock) : e < 14.5 ? 0 : null;
            if (v !== null) P.set(x + i, y + j, z + k, v);
          }
        }
      for (let a = 0; a < 8; a++) {
        const X = Math.round(x + Math.cos(a * 0.7854 + 0.39) * 11.5),
          Z = Math.round(z + Math.sin(a * 0.7854 + 0.39) * 11.5);
        for (let j = 1; j < 8; j++)
          for (const [i, k] of [
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 1],
          ])
            if (j < 7 || !i) P.set(X + i, y + j, Z + k, j === 4 ? B.rune : B.nightBrick);
      }
      for (const [i, k] of [
        [7, 0],
        [-7, 0],
        [0, 7],
        [0, -7],
      ])
        P.set(x + i, y + 1, z + k, B.brazier | (1 << 10));
      for (let i = -2; i <= 2; i++)
        for (let k = -2; k <= 2; k++) P.set(x + i, y + 1, z + k, Math.max(Math.abs(i), Math.abs(k)) === 2 ? B.nightBrickSlab : B.nightBrick);
      P.set(x, y + 2, z, B.altar);
      P.mark('altar', x, y + 2, z);
    },
  };

  /* Finished chunks: bare ground, then everything standing on it, then small plants, then what the player changed */
  const chunks = new Map(),
    key = (d, x, z) => (d * 65536 + x + 32768) * 65536 + z + 32768,
    raw = (d, x, z) => {
      const k = key(d, x, z);
      let c = chunks.get(k);
      if (!c) {
        c = d ? raw1(x, z) : raw0(x, z);
        chunks.set(k, c);
      }
      return c;
    };
  function build(d, cx, cz, edits) {
    const c = raw(d, cx, cz);
    if (c.done) return c;
    const { b, bio, marks } = c,
      X = cx * C,
      Z = cz * C,
      I = (x, y, z) => x - X + (z - Z) * C + y * CC,
      inn = (x, y, z) => x >= X && z >= Z && x < X + C && z < Z + C && y > 0 && y < Y;
    const P = {
      set(x, y, z, v) {
        if (inn(x, y, z)) b[I(x, y, z)] = v;
      },
      air(x, y, z, v) {
        if (inn(x, y, z)) {
          const i = I(x, y, z);
          if (!b[i]) b[i] = v;
        }
      },
      is: (x, y, z) => (inn(x, y, z) ? SOLID[b[I(x, y, z)] & 1023] === 1 : true),
      ok: (x, y, z) => (inn(x, y, z) ? OPAQUE[b[I(x, y, z)] & 1023] === 1 || b[I(x, y, z)] === B.water : true),
      mark(k, x, y, z, t) {
        if (inn(x, y, z)) marks.push({ k, x, y, z, t });
      },
    };
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (const f of raw(d, cx + i, cz + j).feats) {
          let s = (f.s % 2147483646) + 1;
          DRAW[f.k](P, f.x, f.y, f.z, () => (s = (s * 16807) % 2147483647) / 2147483647, f);
        }
    const r = dice(cx, cz, 30 + d); // Small plants, and what grows in caves
    for (let z = 0; z < C; z++)
      for (let x = 0; x < C; x++) {
        const col = x + z * C,
          wx = X + x,
          wz = Z + z,
          bi = bio[col],
          den = n2(wx / 17 + 30, wz / 17),
          grot = n2(wx / 85 + 200, wz / 85) > 0.2,
          gem = n2(wx / 70, wz / 70 + 200) > 0.26;
        let ground = 0,
          sky = !d;
        for (let y = Y - 3; y > 1; y--) {
          const q = col + y * CC,
            v = b[q] & 1023,
            u = b[q + CC] & 1023;
          if (!v) continue;
          if (sky && OPAQUE[v]) {
            sky = false;
            ground = y;
            if (!u && y > 1) {
              const e = r();
              let o = 0;
              if (v === B.turf) {
                const T = bi === 2 ? 0.2 + den * 0.5 : bi === 3 ? 0.1 : bi === 9 ? 0.24 : bi === 6 ? 0.14 : 0.13;
                o =
                  e < T
                    ? (bi === 9 || bi === 3) && r() < 0.5
                      ? B.fern
                      : B.tuft
                    : e < T + 0.02 + (den > 0.25 ? 0.05 : 0)
                      ? [B.bell, B.petal, B.thimble][((n2(wx / 30, wz / 30 + 60) * 6 + 30) | 0) % 3]
                      : e < T + 0.09 && (bi === 3 || bi === 9)
                        ? B.litter
                        : e < T + 0.085 && bi === 2 && r() < 0.22
                          ? B.litter
                          : e > 0.994
                            ? B.flintlit
                            : e > 0.989 && bi !== 6
                              ? B.bush | (1 << 10)
                              : e > 0.981 && bi === 2
                                ? B.gourd
                                : 0;
              } else if (v === B.sand) {
                o = bi === 5 ? (e < 0.03 ? B.dry : e > 0.996 ? B.flintlit : 0) : y <= SEA + 1 && e < 0.06 ? B.reed : e > 0.99 ? B.flintlit : 0;
              } else if (v === B.mud) o = e < 0.12 ? B.reed : e < 0.2 ? B.glowcap : 0;
              else if (v === B.frost) o = e < 0.02 ? B.dry : e > 0.985 ? B.litter : 0;
              else if (v === B.slate || v === B.shingle) o = e > 0.97 ? B.flintlit : 0;
              if (o) {
                b[q + CC] = o;
                if (o === B.reed) for (let k = 2; k < 3 + r() * 2; k++) if (!b[q + k * CC]) b[q + k * CC] = o;
              }
            } else if (u === B.water) {
              const e = r();
              if (y < SEA - 2 && den > 0 && e < 0.16) {
                const h = Math.min(SEA - y - 1, (1 + r() * 7) | 0);
                for (let k = 1; k <= h; k++) b[q + k * CC] = B.kelp;
              } else if (y > SEA - 10 && y < SEA - 1 && den < -0.1 && e < 0.14) b[q + CC] = B.coral | (((r() * 3) | 0) << 10);
            }
            continue;
          }
          if (sky && v === B.water && y === SEA && !u && bi === 6 && r() < 0.1) b[q + CC] = B.pad;
          if (v === B.water) {
            if (y === SEA && bi === 4 && !u) b[q] = B.ice;
            continue;
          }
          if (!OPAQUE[v] || sky) continue;
          const dn = b[q - CC] & 1023;
          if (d) {
            if (!u && y > 22 && y < 100) {
              const e = r();
              if (v === B.glowmoss) b[q + CC] = e < 0.1 ? B.glowcap : e < 0.16 ? B.fern : 0;
              else if (v === B.ash) b[q + CC] = e < 0.018 ? B.ashbean : e < 0.03 ? B.dry : 0;
              else if (e < 0.006) b[q + CC] = B.crystal;
            }
            if (!dn && y > 40 && bi === 20 && r() < 0.06) for (let k = 1; k < 2 + r() * 5; k++) if (!b[q - k * CC]) b[q - k * CC] = B.rootlet;
            continue;
          }
          if (y > ground - 5) continue;
          if (!u) {
            const e = r();
            if (grot && y > 9 && y < 48) {
              if (v === B.slate || v === B.nightrock) b[q] = B.glowmoss;
              if (e < 0.13) b[q + CC] = B.glowcap;
            } else if (gem && y < 40 && e < 0.05) b[q + CC] = B.crystal;
            else if (e < 0.022) b[q + CC] = B.spike;
          }
          if (!dn && y > 9) {
            const e = r();
            if (grot && y < 50 && e < 0.12)
              for (let k = 1; k < 2 + r() * 4; k++) {
                if (!b[q - k * CC]) b[q - k * CC] = B.rootlet;
              }
            else if (e < 0.03) b[q - CC] = B.spike | (1 << 10);
            else if (gem && y < 42 && e < 0.055) b[q - CC] = B.crystal | (1 << 10);
          }
        }
      }
    if (edits) for (let i = 0; i < edits.length; i += 2) b[edits[i]] = edits[i + 1];
    let top = 0;
    for (let i = b.length - 1; i >= 0; i--)
      if (b[i]) {
        top = (i / CC) | 0;
        break;
      }
    c.top = top;
    c.done = true;
    c.feats2 = 1;
    return c;
  }
  // The blocks of one tree or crater, for things that appear while you play: x, y, z, block, and 1 if it may replace what is there
  function raise(kind, x, y, z, s) {
    const out = [],
      P = {
        set: (a, b, c, v) => out.push([a, b, c, v, 1]),
        air: (a, b, c, v) => out.push([a, b, c, v, 0]),
        is: () => true,
        ok: () => true,
        mark() {},
      };
    let k = (s % 2147483646) + 1;
    DRAW[kind](P, x, y, z, () => (k = (k * 16807) % 2147483647) / 2147483647, {});
    return out;
  }
  const surface = (x, z) => {
    const c = raw(0, x >> 4, z >> 4);
    return c.hm[(x & 15) + (z & 15) * C];
  };
  function spawn() {
    const h = nearHamlet(0, 0) || [0, 0];
    for (let e = 58; e < 1500; e += 12)
      for (let a = 0; a < 16; a++) {
        const x = Math.round(h[0] + Math.cos((a / 16) * 6.283 + seed) * e),
          z = Math.round(h[1] + Math.sin((a / 16) * 6.283 + seed) * e),
          [q, , t, w, k, m] = at(x, z),
          b = biome(q, t, w, k, m);
        // Low, green and dry, and on the mainland: a sky island overhead would be a start with no way down
        if (q > SEA + 3 && q < SEA + 20 && (b === 2 || b === 3) && Math.abs(surface(x, z) - q) < 3) return [x + 0.5, q + 2, z + 0.5];
      }
    return [0.5, SEA + 30, 0.5];
  }
  return {
    at,
    biome,
    n2,
    n3,
    hash,
    dice,
    raise,
    build,
    raw,
    chunks,
    key,
    surface,
    spawn,
    nearHamlet,
    nearAltar,
    drop: (d, x, z) => chunks.delete(key(d, x, z)),
  };
}
