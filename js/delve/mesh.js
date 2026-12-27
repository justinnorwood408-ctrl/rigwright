// Duskdelve: works out the light in a chunk, then turns its blocks into shapes the graphics card can draw.
// Nature is drawn with rounded edges and soft shading. Anything a person builds stays crisp.
import {
  C,
  Y,
  S,
  SHAPE,
  OPAQUE,
  SOLID,
  SOFT,
  THIN,
  WARM,
  COOL,
  TINT,
  SPAN,
  LAYER,
  ID as B,
  TEX,
  PAINTS,
  boxesOf,
  isFence,
  isGate,
} from './things.js';
import { makeLand, TURF } from './land.js';

/* The work area is 3 x 3 chunks, because light can cross a whole chunk */
const W = 48,
  WW = W * W,
  HI = Y + 2,
  STEP = [1, -1, WW, -WW, W, -W],
  QM = (1 << 19) - 1;
export const UNIT = 128; // positions are stored as whole numbers, this many to a block

// Each face: its normal, then four corners (bottom left, bottom right, top left, top right, seen from outside)
const FACE = [
  {
    n: [1, 0, 0],
    c: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 1],
      [1, 1, 0],
    ],
    a: 1,
    b: 2,
  },
  {
    n: [-1, 0, 0],
    c: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
      [0, 1, 1],
    ],
    a: 1,
    b: 2,
  },
  {
    n: [0, 1, 0],
    c: [
      [0, 1, 1],
      [1, 1, 1],
      [0, 1, 0],
      [1, 1, 0],
    ],
    a: 0,
    b: 2,
  },
  {
    n: [0, -1, 0],
    c: [
      [0, 0, 0],
      [1, 0, 0],
      [0, 0, 1],
      [1, 0, 1],
    ],
    a: 0,
    b: 2,
  },
  {
    n: [0, 0, 1],
    c: [
      [0, 0, 1],
      [1, 0, 1],
      [0, 1, 1],
      [1, 1, 1],
    ],
    a: 0,
    b: 1,
  },
  {
    n: [0, 0, -1],
    c: [
      [1, 0, 0],
      [0, 0, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
    a: 0,
    b: 1,
  },
];
const AXIS = [1, WW, W];
for (const f of FACE) f.o = f.c.map(p => [(p[f.a] * 2 - 1) * AXIS[f.a], (p[f.b] * 2 - 1) * AXIS[f.b]]);
export const wet = i => i === B.water || i === B.kelp || i === B.coral;
const sameLiquid = (a, id) => a === id || (id === B.water && wet(a));
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)),
  T = n => TEX.indexOf(n),
  AO = [96, 154, 208, 255];
const TURFS = [];
for (const k in TURF) TURFS[k] = hex(TURF[k]);
for (let i = 20; i < 24; i++)
  TURFS[i] = [
    [96, 220, 200],
    [196, 150, 214],
    [150, 190, 235],
    [214, 140, 120],
  ][i - 20];
const PAINT = PAINTS.map(p => hex(p[1])),
  WHITE = [255, 255, 255],
  CORALS = [
    [255, 140, 150],
    [255, 190, 110],
    [190, 150, 255],
  ],
  CROPTEX = { [B.grainCrop]: 'grain', [B.rootCrop]: 'root', [B.cottonCrop]: 'cotton' };
for (const k in CROPTEX) CROPTEX[k] = [0, 1, 2, 3].map(i => T(CROPTEX[k] + i));
const DAMP = T('tilledWet'),
  FLAME = T('flame'),
  SWIRL = T('gateSwirl'),
  BUSHY = { [B.hazelLeaf]: T('leafBush'), [B.amberLeaf]: T('leafBush'), [B.pineLeaf]: T('needleBush'), [B.sunLeaf]: T('sunBush') },
  RIPE = T('bushRipe'),
  KILNLIT = T('kilnLit'),
  KILNOUT = T('kilnMouth');

// A list of four-cornered patches that grows as needed. 24 bytes a corner.
class Patches {
  constructor() {
    this.n = 0;
    this.room(4096);
  }
  room(n) {
    const o = this,
      g = (k, A, s) => {
        const a = new A(n * 4 * s);
        if (o[k]) a.set(o[k]);
        o[k] = a;
      };
    g('pos', Int16Array, 4);
    g('nor', Int8Array, 4);
    g('uv', Int16Array, 2);
    g('col', Uint8Array, 4);
    g('lit', Uint8Array, 4);
    this.max = n;
  }
  add() {
    if (this.n === this.max) this.room(this.max * 2);
    return this.n++ * 4;
  }
  // One corner. Everything but the place and texture position is already in whole numbers.
  put(i, x, y, z, l, nx, ny, nz, sway, u, v, c, ao, sky, warm, cool, glow) {
    let j = i * 4;
    const { pos, nor, uv, col, lit } = this;
    pos[j] = x * UNIT;
    pos[j + 1] = y * UNIT;
    pos[j + 2] = z * UNIT;
    pos[j + 3] = l;
    nor[j] = nx * 127;
    nor[j + 1] = ny * 127;
    nor[j + 2] = nz * 127;
    nor[j + 3] = sway;
    col[j] = c[0];
    col[j + 1] = c[1];
    col[j + 2] = c[2];
    col[j + 3] = ao;
    lit[j] = sky;
    lit[j + 1] = warm;
    lit[j + 2] = cool;
    lit[j + 3] = glow;
    j = i * 2;
    uv[j] = u * 256;
    uv[j + 1] = v * 256;
  }
  take() {
    const n = Math.min(this.n, 16384),
      v = n * 4;
    return {
      n,
      pos: this.pos.slice(0, v * 4),
      nor: this.nor.slice(0, v * 4),
      uv: this.uv.slice(0, v * 2),
      col: this.col.slice(0, v * 4),
      lit: this.lit.slice(0, v * 4),
    };
  }
}

export function makeForge(seed, { rich = 1 } = {}) {
  const L = makeLand(seed),
    size = WW * HI,
    R = new Uint16Array(size),
    wall = new Uint8Array(size),
    sky = new Uint8Array(size),
    warm = new Uint8Array(size),
    cool = new Uint8Array(size),
    q = new Int32Array(QM + 1),
    low = new Int16Array(WW),
    full = new Int16Array(WW),
    biome = new Uint8Array(WW);
  const edits = new Map(),
    solid = new Patches(),
    cut = new Patches(),
    water = new Patches(),
    bend = new Int8Array(17 * 17 * (Y + 1) * 6),
    bent = new Uint32Array(17 * 17 * (Y + 1)),
    tints = new Uint8Array(17 * 17 * 3),
    leafs = new Uint8Array(17 * 17 * 3 * 3);
  let stamp = 1,
    H = 0,
    alone = false;

  /* Light: daylight falls straight down and then creeps sideways. Torches are warm light, crystals are cool light. */
  function spread(a, n) {
    let h = 0,
      t = n;
    while (h !== t) {
      const i = q[h];
      h = (h + 1) & QM;
      const l = a[i] - 1;
      if (l < 1) continue;
      for (let k = 0; k < 6; k++) {
        const j = i + STEP[k];
        if (wall[j]) continue;
        const e = l - THIN[R[j] & 1023] + 1;
        if (e > a[j]) {
          a[j] = e;
          q[t] = j;
          t = (t + 1) & QM;
        }
      }
    }
  }
  function gather(d, cx, cz) {
    const near = [];
    let top = 0;
    for (let j = -1; j < 2; j++)
      for (let i = -1; i < 2; i++) {
        const c = land(d, cx + i, cz + j);
        near.push(c);
        top = Math.max(top, c.top);
      }
    H = Math.min(top + 3, HI - 1);
    const warms = [],
      cools = [];
    sky.fill(0, 0, H * WW);
    warm.fill(0, 0, H * WW);
    cool.fill(0, 0, H * WW);
    wall.fill(1, H * WW, (H + 1) * WW);
    R.fill(0, Math.min(H, Y) * WW, (H + 1) * WW);
    near.forEach((c, k) => {
      const ox = (k % 3) * C,
        oz = ((k / 3) | 0) * C,
        b = c.b;
      for (let z = 0; z < C; z++) for (let x = 0; x < C; x++) biome[ox + x + (oz + z) * W] = c.bio[x + z * C];
      for (let y = 0, i = 0; y < H && y < Y; y++)
        for (let z = 0; z < C; z++) {
          let j = ox + (oz + z) * W + y * WW;
          for (let x = 0; x < C; x++, i++, j++) {
            const v = b[i],
              id = v & 1023;
            R[j] = v;
            wall[j] = OPAQUE[id];
            if (WARM[id]) (id !== B.brazier || v >> 10) && warms.push(j);
            if (COOL[id]) cools.push(j);
          }
        }
    });
    for (let y = Y; y < H; y++) wall.fill(0, y * WW, (y + 1) * WW);
    for (let y = 0; y < H; y++)
      for (let k = 0; k < W; k++) wall[k + y * WW] = wall[k + (W - 1) * W + y * WW] = wall[k * W + y * WW] = wall[k * W + W - 1 + y * WW] = 1; // a rim, so light never runs off the edge
    if (!d) {
      let n = 0;
      for (let z = 1; z < W - 1; z++)
        for (let x = 1; x < W - 1; x++) {
          const c = x + z * W;
          let l = 15,
            y = H - 1;
          full[c] = H;
          for (; y >= 0; y--) {
            const i = c + y * WW;
            if (wall[i]) break;
            l -= THIN[R[i] & 1023] - 1;
            if (l < 1) break;
            sky[i] = l;
            if (l === 15) full[c] = y;
          }
          low[c] = y + 1;
        }
      for (let z = 1; z < W - 1; z++)
        for (let x = 1; x < W - 1; x++) {
          const c = x + z * W,
            m = Math.min(H - 1, Math.max(x > 1 ? full[c - 1] : 0, x < W - 2 ? full[c + 1] : 0, z > 1 ? full[c - W] : 0, z < W - 2 ? full[c + W] : 0));
          for (let y = low[c]; y <= m; y++) q[n++ & QM] = c + y * WW;
        }
      spread(sky, n & QM);
    }
    let n = 0;
    for (const i of warms) {
      warm[i] = WARM[R[i] & 1023];
      q[n++ & QM] = i;
      if (wall[i])
        for (const s of STEP)
          if (i + s >= 0 && !wall[i + s]) {
            warm[i + s] = Math.max(warm[i + s], warm[i] - 1);
            q[n++ & QM] = i + s;
          }
    }
    spread(warm, n & QM);
    n = 0;
    for (const i of cools) {
      cool[i] = COOL[R[i] & 1023];
      q[n++ & QM] = i;
      if (wall[i])
        for (const s of STEP)
          if (i + s >= 0 && !wall[i + s]) {
            cool[i + s] = Math.max(cool[i + s], cool[i] - 1);
            q[n++ & QM] = i + s;
          }
    }
    spread(cool, n & QM);
    return near[4];
  }

  /* The corner where eight blocks of soft ground meet is pulled in towards the ground, which rounds off every edge. */
  function corner(x, y, z) {
    const k = x + z * 17 + y * 289,
      o = k * 6;
    if (bent[k] === stamp) return o;
    bent[k] = stamp;
    bend.fill(0, o, o + 6);
    let n = 0,
      mx = 0,
      my = 0,
      mz = 0;
    const i = x + 16 + (z + 16) * W + y * WW;
    for (let e = 0; e < 8; e++) {
      const a = e & 1,
        b = (e >> 1) & 1,
        c = e >> 2,
        j = i - (a ? 0 : 1) - (b ? 0 : WW) - (c ? 0 : W);
      if (j < 0) return o;
      const id = R[j] & 1023;
      if (!id) continue;
      if (SOFT[id] && OPAQUE[id]) {
        n++;
        mx += a * 2 - 1;
        my += b * 2 - 1;
        mz += c * 2 - 1;
      } else if (SOLID[id] && SHAPE[id] !== S.leaf) return o;
    }
    if (!n || n === 8) return o;
    mx /= n;
    my /= n;
    mz /= n;
    const s = mx * mx + my * my + mz * mz,
      m = Math.max(mx * mx, my * my, mz * mz),
      r = L.hash(x + ox * C + y * 57, z + oz * C, 70),
      p = (alone ? 0.055 : 0.24 * (0.75 + r * 0.5)) * Math.min(1, Math.sqrt(s - m)) * UNIT;
    bend[o] = mx * p;
    bend[o + 1] = my * p - (s - m < 0.01 && my === -1 ? r * 5 : 0);
    bend[o + 2] = mz * p;
    const l = 1 / Math.sqrt(s);
    bend[o + 3] = -mx * l * 127;
    bend[o + 4] = -my * l * 127;
    bend[o + 5] = -mz * l * 127;
    return o;
  }
  // Daylight, warm and cool light averaged over the open blocks around a point on a face
  const lo = [0, 0, 0, 0];
  function lightAt(o, a, b) {
    const A = wall[o + a],
      D = wall[o + b],
      E = wall[o + a + b],
      shut = A && D;
    let n = 0,
      s = 0,
      w = 0,
      c = 0;
    if (!wall[o]) {
      n++;
      s += sky[o];
      w += warm[o];
      c += cool[o];
    }
    if (!A) {
      n++;
      s += sky[o + a];
      w += warm[o + a];
      c += cool[o + a];
    }
    if (!D) {
      n++;
      s += sky[o + b];
      w += warm[o + b];
      c += cool[o + b];
    }
    if (!E && !shut) {
      n++;
      s += sky[o + a + b];
      w += warm[o + a + b];
      c += cool[o + a + b];
    }
    const k = 17 / (n || 1);
    lo[0] = s * k;
    lo[1] = w * k;
    lo[2] = c * k;
    lo[3] = shut ? 0 : 3 - A - D - E;
  }
  const cell = i => {
    const s = sky[i] * 17,
      w = warm[i] * 17,
      c = cool[i] * 17;
    return [s, w, c];
  };
  // The same for any point in space: the eight blocks round it
  function roundAbout(x, y, z) {
    const i = x + 16 + (z + 16) * W + y * WW;
    let n = 0,
      s = 0,
      w = 0,
      c = 0;
    for (let e = 0; e < 8; e++) {
      const j = i - (e & 1) - ((e >> 1) & 1) * WW - (e >> 2) * W;
      if (j < 0 || wall[j]) continue;
      n++;
      s += sky[j];
      w += warm[j];
      c += cool[j];
    }
    const k = 17 / (n || 1);
    lo[0] = s * k;
    lo[1] = w * k;
    lo[2] = c * k;
    lo[3] = Math.min(3, n / 2);
  }

  let ox = 0,
    oz = 0;
  const V = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, u: 0, v: 0, ao: 3, s: 0, w: 0, c: 0, t: WHITE, m: 0 })),
    flip = [1, 3, 0, 2],
    keep = [0, 1, 2, 3];
  function patch(P, l, sway, glow, order = keep) {
    const i = P.add();
    for (let k = 0; k < 4; k++) {
      const p = V[order[k]];
      P.put(i + k, p.x, p.y, p.z, l, p.nx, p.ny, p.nz, sway, p.u, p.v, p.t, p.ao, p.s, p.w, p.c, glow);
    }
  }
  const tintAt = (a, x, z, k = 0) => {
    const o = (x + z * 17) * 3 + k * 867;
    return [a[o], a[o + 1], a[o + 2]];
  };

  // A full block. x, y and z are inside the chunk. i is its place in the work area.
  function cube(P, i, x, y, z, v, id) {
    const soft = SOFT[id] && P === solid,
      t = TINT[id],
      glow = WARM[id] || COOL[id] ? Math.min(255, 70 + Math.max(WARM[id], COOL[id]) * 13) : 0,
      w = SPAN[id];
    for (let f = 0; f < 6; f++) {
      const n = i + STEP[f];
      if (n < 0 || wall[n]) continue;
      if (P === cut && (R[n] & 1023) === id) continue;
      const F = FACE[f],
        l = f === 2 && id === B.tilled && v >> 10 ? DAMP : LAYER[id * 3 + (f === 2 ? 1 : f === 3 ? 2 : 0)];
      for (let k = 0; k < 4; k++) {
        const p = V[k],
          c = F.c[k],
          X = x + c[0],
          Q = y + c[1],
          Z = z + c[2];
        lightAt(n, F.o[k][0], F.o[k][1]);
        p.x = X;
        p.y = Q;
        p.z = Z;
        p.nx = F.n[0];
        p.ny = F.n[1];
        p.nz = F.n[2];
        p.m = 0;
        if (soft) {
          const o = corner(X, Q, Z),
            a = bend[o],
            b = bend[o + 1],
            e = bend[o + 2];
          p.x += a / UNIT;
          p.y += b / UNIT;
          p.z += e / UNIT;
          p.m = Math.abs(a) + Math.abs(b) + Math.abs(e);
          if (bend[o + 3] || bend[o + 4] || bend[o + 5]) {
            const nx = F.n[0] + bend[o + 3] / 100,
              ny = F.n[1] + bend[o + 4] / 100,
              nz = F.n[2] + bend[o + 5] / 100,
              g = 1 / Math.hypot(nx, ny, nz);
            p.nx = nx * g;
            p.ny = ny * g;
            p.nz = nz * g;
          }
        }
        p.u = (f < 2 ? (f ? Z : -Z) : f === 5 ? -X : X) / w;
        p.v = (f === 2 ? Z : f === 3 ? -Z : -Q) / w;
        p.ao = AO[lo[3]];
        p.s = lo[0];
        p.w = lo[1];
        p.c = lo[2];
        p.t =
          t === 1
            ? tintAt(tints, X, Z)
            : t === 3
              ? PAINT[v >> 10] || WHITE
              : t === 2
                ? tintAt(leafs, X, Z, id === B.hazelLeaf ? 0 : id === B.amberLeaf ? 1 : 2)
                : WHITE;
      }
      const a = V[0].ao + V[3].ao - V[1].ao - V[2].ao || V[1].m + V[2].m - V[0].m - V[3].m;
      patch(P, l, id === B.magma ? -20 : P === cut && t === 2 ? 40 : 0, glow, a > 0 ? flip : keep);
    }
  }
  // Leafy blocks get loose sprays of leaves poking out, so trees look like trees and not like boxes
  function spray(i, x, y, z, id) {
    let gx = 0,
      gy = 0,
      gz = 0,
      n = 0;
    for (let f = 0; f < 6; f++) {
      const v = R[i + STEP[f]] & 1023;
      if (SHAPE[v] !== S.leaf && !OPAQUE[v]) {
        n++;
        gx += FACE[f].n[0];
        gy += FACE[f].n[1];
        gz += FACE[f].n[2];
      }
    }
    if (!n) return;
    const s = L.hash(x + ox * C + y * 31, z + oz * C, 71),
      l = BUSHY[id],
      g = Math.hypot(gx, gy + 0.35, gz) || 1,
      t = id === B.sunLeaf ? WHITE : tintAt(leafs, x, z, id === B.hazelLeaf ? 0 : id === B.amberLeaf ? 1 : 2),
      m = 0.82 + s * 0.3,
      tt = t.map(v => Math.min(255, v * m)),
      c = [0, 0, 0];
    for (let f = 0; f < 6; f++) {
      const j = i + STEP[f];
      if (!wall[j]) {
        c[0] = Math.max(c[0], sky[j]);
        c[1] = Math.max(c[1], warm[j]);
        c[2] = Math.max(c[2], cool[j]);
      }
    }
    for (let e = 0; e < (rich > 1 ? 3 : 2); e++) {
      const a = s * 6.28 + e * 2.1,
        b = 0.5 + e * 0.35,
        r = 0.82 + ((s * 7 + e * 0.37) % 1) * 0.22,
        ux = Math.cos(a),
        uz = Math.sin(a),
        vx = -uz * Math.cos(b + 0.6),
        vy = Math.sin(b + 0.6),
        vz = ux * Math.cos(b + 0.6),
        px = x + 0.5 + gx * 0.12,
        py = y + 0.5 + gy * 0.12,
        pz = z + 0.5 + gz * 0.12;
      for (let h = 0; h < 4; h++) {
        const p = V[h],
          A = h & 1 ? r : -r,
          D = h > 1 ? r : -r;
        p.x = px + ux * A + vx * D;
        p.y = py + vy * D;
        p.z = pz + uz * A + vz * D;
        p.nx = gx / g;
        p.ny = (gy + 0.35) / g;
        p.nz = gz / g;
        p.u = h & 1;
        p.v = h > 1 ? 0 : 1;
        p.ao = 235;
        p.s = c[0] * 17;
        p.w = c[1] * 17;
        p.c = c[2] * 17;
        p.t = tt;
      }
      patch(cut, l, 55, id === B.sunLeaf ? 190 : 0);
    }
  }
  // Flat pictures standing on end, for grass and flowers
  function blades(i, x, y, z, l, { h = 1, w = 0.5, t = WHITE, glow = 0, n = 2, foot = 0, top = 60, drop = 0, still = 0, up = 1 }) {
    const s = L.hash(x + ox * C, z + oz * C + y, 72),
      a0 = s * 3.14,
      [ls, lw, lc] = cell(i),
      jx = still ? 0 : (((s * 13) % 1) - 0.5) * 0.36,
      jz = still ? 0 : (((s * 29) % 1) - 0.5) * 0.36,
      hh = h * (still ? 1 : 0.82 + ((s * 31) % 1) * 0.36);
    for (let e = 0; e < n; e++) {
      const a = a0 + (e * Math.PI) / n,
        c = Math.cos(a) * w,
        d = Math.sin(a) * w;
      for (let k = 0; k < 4; k++) {
        const p = V[k],
          g = k & 1 ? 1 : -1,
          T1 = k > 1;
        p.x = x + 0.5 + jx + c * g;
        p.y = y + (T1 ? hh : 0) - drop;
        p.z = z + 0.5 + jz + d * g;
        p.nx = up ? 0 : -Math.sin(a);
        p.ny = up;
        p.nz = up ? 0 : Math.cos(a);
        p.u = k & 1;
        p.v = T1 ? 0 : 1;
        p.ao = T1 ? 255 : 190;
        p.s = ls;
        p.w = lw;
        p.c = lc;
        p.t = t;
        p.m = T1 ? top : foot;
      }
      const j = cut.add();
      for (let k = 0; k < 4; k++) {
        const p = V[k];
        cut.put(j + k, p.x, p.y, p.z, l, p.nx, p.ny, p.nz, p.m, p.u, p.v, p.t, p.ao, p.s, p.w, p.c, glow);
      }
    }
  }
  // A tapering rod between two points: sticks, stones, crystals, stalactites, mushroom stalks and caps
  function rod(i, a, b, r0, r1, sides, l, t, glow = 0, uv = 0.5, twist = 0) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      len = Math.hypot(...d) || 1,
      [dx, dy, dz] = d.map(v => v / len),
      up = Math.abs(dy) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let ux = dy * up[2] - dz * up[1],
      uy = dz * up[0] - dx * up[2],
      uz = dx * up[1] - dy * up[0];
    const g = 1 / Math.hypot(ux, uy, uz);
    ux *= g;
    uy *= g;
    uz *= g;
    const vx = dy * uz - dz * uy,
      vy = dz * ux - dx * uz,
      vz = dx * uy - dy * ux,
      [ls, lw, lc] = cell(i),
      slope = (r0 - r1) / len;
    for (let s = 0; s < sides; s++) {
      for (let k = 0; k < 4; k++) {
        const e = s + (k & 1),
          h = k > 1,
          q0 = twist + (e / sides) * 6.2832,
          c = Math.cos(q0),
          o = Math.sin(q0),
          r = h ? r1 : r0,
          P = h ? b : a,
          p = V[k],
          m = twist + ((s + 0.5) / sides) * 6.2832,
          cm = Math.cos(m),
          om = Math.sin(m),
          nx = ux * cm + vx * om + dx * slope,
          ny = uy * cm + vy * om + dy * slope,
          nz = uz * cm + vz * om + dz * slope,
          f = 1 / Math.hypot(nx, ny, nz);
        p.x = P[0] + (ux * c + vx * o) * r;
        p.y = P[1] + (uy * c + vy * o) * r;
        p.z = P[2] + (uz * c + vz * o) * r;
        p.nx = nx * f;
        p.ny = ny * f;
        p.nz = nz * f;
        p.u = (e / sides) * uv * 2;
        p.v = h ? 0 : len * uv;
        p.ao = 235;
        p.s = ls;
        p.w = lw;
        p.c = lc;
        p.t = t;
      }
      patch(solid, l, 0, glow);
    }
  }
  // Furniture, stairs, doors and so on: a list of boxes
  function boxes(i, x, y, z, v, id) {
    const t = TINT[id] === 3 ? PAINT[v >> 10] || WHITE : WHITE,
      ink = id === B.kiln && (v >> 13) & 1,
      joins = isFence(id) ? joined(R, i) : 0,
      list = boxesOf(joins ? id | (joins << 10) : isFence(id) ? id : v),
      clear = id >= 248 && id < 252;
    for (const b of list)
      for (let f = 0; f < 6; f++) {
        const F = FACE[f],
          edge = f === 0 ? b[3] >= 1 : f === 1 ? b[0] <= 0 : f === 2 ? b[4] >= 1 : f === 3 ? b[1] <= 0 : f === 4 ? b[5] >= 1 : b[2] <= 0;
        if (edge && wall[i + STEP[f]]) continue;
        let l = f === 2 || f === 3 ? b[7] : b[6];
        const hot = l === FLAME || (ink && l === KILNOUT);
        if (ink && l === KILNOUT) l = KILNLIT;
        for (let k = 0; k < 4; k++) {
          const c = F.c[k],
            p = V[k],
            a = c[0] ? b[3] : b[0],
            q1 = c[1] ? b[4] : b[1],
            e = c[2] ? b[5] : b[2];
          roundAbout(x + Math.round(a), y + Math.round(q1), z + Math.round(e));
          p.x = x + a;
          p.y = y + q1;
          p.z = z + e;
          p.nx = F.n[0];
          p.ny = F.n[1];
          p.nz = F.n[2];
          p.u = f < 2 ? (f ? e : 1 - e) : f === 5 ? 1 - a : a;
          p.v = f === 2 || f === 3 ? e : 1 - q1;
          p.ao = hot ? 255 : 150 + lo[3] * 35;
          const h = cell(i);
          p.s = Math.max(lo[0], h[0] * 0.8);
          p.w = Math.max(lo[1], h[1] * 0.8);
          p.c = Math.max(lo[2], h[2] * 0.8);
          p.t = t;
        }
        patch(
          clear || id === B.ladder ? cut : solid,
          l,
          l === FLAME ? -60 : 0,
          hot ? 255 : (id === B.gembench && l === TEX.indexOf('crystalFace')) || (id === B.altar && f === 2) ? 200 : 0,
        );
      }
  }
  // Water and magma. The surface slopes where it runs, and reaches a little way under the bank so there is never a gap.
  const deep = (m, a) => (a ? 1 : m > 7 ? 0.95 : 0.875 * (1 - m / 8.5));
  function liquid(i, x, y, z, v, id) {
    const over = sameLiquid(R[i + WW] & 1023, id),
      hot = id === B.magma,
      P = hot ? solid : water,
      hs = [0, 0, 0, 0],
      fx = [0, 0, 0, 0],
      fz = [0, 0, 0, 0],
      fo = [0, 0, 0, 0];
    let depth = 1;
    while (depth < 9 && i - depth * WW >= 0 && sameLiquid(R[i - depth * WW] & 1023, id)) depth++;
    for (let k = 0; k < 4; k++) {
      const cx = k & 1,
        cz = k >> 1;
      let s = 0,
        n = 0,
        mx = 0,
        mz = 0,
        any = 0;
      for (let e = 0; e < 4; e++) {
        const a = cx - (e & 1),
          b = cz - (e >> 1),
          j = i + a + b * W,
          u = R[j],
          q1 = u & 1023;
        if (sameLiquid(q1, id)) {
          if (sameLiquid(R[j + WW] & 1023, id)) any = 1;
          const m = q1 === id ? u >> 10 : 0,
            g = m ? 1 : 8;
          s += deep(m) * g;
          n += g;
        } else if (OPAQUE[q1]) {
          mx += a * 2 - cx * 2 + 1;
          mz += b * 2 - cz * 2 + 1;
          fo[k] = 1;
        } else n += 0.6;
      }
      hs[k] = any ? 1 : s / (n || 1);
      fx[k] = Math.sign(mx) * 0.34;
      fz[k] = Math.sign(mz) * 0.34;
    }
    const run = [hs[0] + hs[2] - hs[1] - hs[3], hs[0] + hs[1] - hs[2] - hs[3]],
      still = Math.abs(run[0]) + Math.abs(run[1]) < 0.02,
      g = Math.min(1, Math.hypot(run[0], run[1]) * 2);
    const light = cell(over ? i : i + WW),
      own = cell(i),
      ls = light.map((a, k) => Math.max(a, own[k])),
      put = (l, dx, dz) => {
        for (const p of V) {
          p.s = ls[0];
          p.w = ls[1];
          p.c = ls[2];
          if (!hot) {
            p.nx = dx;
            p.nz = dz;
          }
        }
        patch(P, l, hot ? -20 : g * 100, hot ? 135 : 0);
      },
      l = LAYER[id * 3];
    if (!over && !(wall[i + WW] && !(v >> 10))) {
      for (let k = 0; k < 4; k++) {
        const c = FACE[2].c[k],
          h = c[0] + c[2] * 2,
          p = V[k];
        p.x = x + c[0] + (hot ? 0 : fx[h]);
        p.y = y + hs[h];
        p.z = z + c[2] + (hot ? 0 : fz[h]);
        p.nx = 0;
        p.ny = 1;
        p.nz = 0;
        p.u = p.x;
        p.v = p.z;
        p.ao = 255;
        p.t = hot ? WHITE : [depth * 28, fo[h] * 255, 255];
      }
      put(l, still ? 0 : run[0], still ? 0 : run[1]);
    }
    for (const f of [0, 1, 4, 5, 3]) {
      const j = i + STEP[f];
      if (j < 0 || wall[j] || sameLiquid(R[j] & 1023, id)) continue;
      const F = FACE[f];
      for (let k = 0; k < 4; k++) {
        const c = F.c[k],
          h = c[0] + c[2] * 2,
          p = V[k];
        p.x = x + c[0];
        p.y = y + (c[1] ? hs[h] : 0);
        p.z = z + c[2];
        p.nx = F.n[0];
        p.ny = F.n[1];
        p.nz = F.n[2];
        p.u = f < 2 ? p.z : p.x;
        p.v = f === 3 ? p.z : -p.y;
        p.ao = 255;
        p.t = hot ? WHITE : [90, 0, 0];
      }
      put(l, F.n[0], F.n[2]);
    }
  }

  /* Everything that isn't a plain block */
  function odd(i, x, y, z, v, id) {
    const s = L.hash(x + ox * C + y * 7, z + oz * C, 73),
      m = v >> 10,
      turf = () => tintAt(tints, x, z).map(a => Math.min(255, a * 1.14)),
      px = x + 0.5,
      pz = z + 0.5,
      l = LAYER[id * 3];
    switch (SHAPE[id]) {
      case S.cross: {
        if (id === B.tuft) blades(i, x, y, z, l, { h: 0.5 + s * 0.42, w: 0.56, t: turf(), n: rich ? 3 : 2, drop: 0.05 });
        else if (id === B.fern) blades(i, x, y, z, l, { h: 0.8, w: 0.62, t: turf(), n: 3, drop: 0.05 });
        else if (id === B.glowcap) {
          const n = (2 + s * 3) | 0;
          for (let k = 0; k < n; k++) {
            const a = s * 9 + k * 2.4,
              d = k ? 0.26 : 0.05,
              h = 0.24 + ((s * 7 + k * 0.43) % 1) * 0.34,
              cx = px + Math.cos(a) * d,
              cz = pz + Math.sin(a) * d,
              r = h * 0.52;
            rod(i, [cx, y - 0.08, cz], [cx, y + h, cz], 0.055, 0.04, 4, T('capBark'), WHITE, 60);
            rod(i, [cx, y + h - 0.05, cz], [cx, y + h + r * 0.9, cz], r, r * 0.12, 6, T('glowFlesh'), WHITE, 215, 0.35, a);
            rod(i, [cx, y + h - 0.05, cz], [cx, y + h + 0.02, cz], r, 0.03, 6, T('glowGill'), WHITE, 255, 0.3, a);
          }
        } else if (CROPTEX[id])
          blades(i, x, y, z, CROPTEX[id][Math.min(3, m)], { h: [0.35, 0.6, 0.85, 1.05][Math.min(3, m)], w: 0.52, n: 3, still: 1, drop: 0.06 });
        else if (id === B.bush) blades(i, x, y, z, m ? RIPE : l, { h: 1, w: 0.66, n: 3, top: 35, drop: 0.06, t: WHITE });
        else if (id === B.kelp)
          (liquid(i, x, y, z, B.water, B.water),
            blades(i, x, y, z, l, { h: 1, w: 0.45, still: 1, n: 2, foot: (R[i - WW] & 1023) === id ? 90 : 0, top: 90 }));
        else if (id === B.coral) (liquid(i, x, y, z, B.water, B.water), blades(i, x, y, z, l, { h: 0.9, w: 0.55, t: CORALS[m % 3], n: 3, top: 25 }));
        else if (id === B.reed)
          blades(i, x, y, z, l, { h: 1, w: 0.5, still: 1, n: 3, foot: (R[i - WW] & 1023) === id ? 40 : 0, top: (R[i + WW] & 1023) === id ? 40 : 60 });
        else
          blades(i, x, y, z, l, {
            h: id === B.sprout ? 1 : 0.78,
            w: 0.4,
            n: 2,
            glow: COOL[id] || WARM[id] ? 140 : id === B.bell ? 25 : 0,
            drop: 0.04,
            top: 45,
          });
        break;
      }
      case S.leaf:
        cube(cut, i, x, y, z, v, id);
        if (rich) spray(i, x, y, z, id);
        break;
      case S.boxes:
        boxes(i, x, y, z, v, id);
        break;
      case S.liquid:
        liquid(i, x, y, z, v, id);
        break;
      case S.crystal: {
        const up = m ? -1 : 1,
          n = (3 + s * 3) | 0;
        for (let k = 0; k < n; k++) {
          const a = s * 7 + k * 2.4,
            lean = k ? 0.5 : 0.12,
            h = (k ? 0.4 : 0.8) + ((s * 11 + k * 0.37) % 1) * 0.3,
            dx = Math.cos(a) * lean,
            dz = Math.sin(a) * lean,
            b = [px + dx * 0.3, y + (m ? 1.05 : -0.05), pz + dz * 0.3],
            e = [b[0] + dx * h, b[1] + up * h, b[2] + dz * h],
            tip = [e[0] + dx * 0.16, e[1] + up * 0.17, e[2] + dz * 0.16],
            r = k ? 0.09 : 0.14;
          rod(i, b, e, r, r * 0.92, 5, T('crystal'), WHITE, 205, 0.6, a);
          rod(i, e, tip, r * 0.92, 0, 5, T('crystal'), WHITE, 255, 0.6, a);
        }
        break;
      }
      case S.spike: {
        const up = m ? -1 : 1,
          h = 0.65 + s * 0.5,
          dx = (((s * 17) % 1) - 0.5) * 0.2,
          dz = (((s * 31) % 1) - 0.5) * 0.2,
          b = [px + dx, y + (m ? 1.08 : -0.08), pz + dz],
          mid = [b[0] + dx * 0.4, b[1] + up * h * 0.45, b[2] + dz * 0.4];
        rod(i, b, mid, 0.3, 0.15, 6, l, WHITE, 0, 0.4);
        rod(i, mid, [mid[0] + dx * 0.3, b[1] + up * h, mid[2]], 0.15, 0, 6, l, WHITE, 0, 0.4);
        if (s > 0.4) rod(i, [px - dx * 3, b[1], pz - dz * 2], [px - dx * 3, b[1] + up * h * 0.4, pz - dz * 2], 0.16, 0, 5, l, WHITE, 0, 0.4);
        break;
      }
      case S.hang:
        blades(i, x, y, z, l, { h: 1, w: 0.5, still: 1, n: 3, top: OPAQUE[R[i + WW] & 1023] ? 0 : 60, foot: 60, glow: 40 });
        break;
      case S.gate: {
        const g = cell(i);
        for (let k = 0; k < 4; k++) {
          const c = FACE[2].c[k],
            p = V[k];
          p.x = x + c[0];
          p.y = y + 0.8;
          p.z = z + c[2];
          p.nx = p.nz = 0;
          p.ny = 1;
          p.u = c[0];
          p.v = c[2];
          p.ao = 255;
          p.s = g[0];
          p.w = g[1];
          p.c = 255;
          p.t = WHITE;
        }
        patch(solid, SWIRL, -40, 255);
        break;
      }
      case S.flat:
        if (id === B.litter) {
          const a = s * 6.28,
            c = Math.cos(a),
            d = Math.sin(a),
            T1 = T('hazelBark');
          rod(i, [px - c * 0.4, y + 0.04, pz - d * 0.4], [px + c * 0.4, y + 0.08, pz + d * 0.4], 0.055, 0.035, 5, T1, WHITE, 0, 1);
          rod(
            i,
            [px + c * 0.08, y + 0.06, pz + d * 0.08],
            [px + c * 0.22 - d * 0.26, y + 0.1, pz + d * 0.22 + c * 0.26],
            0.035,
            0.02,
            4,
            T1,
            WHITE,
            0,
            1,
          );
        } else if (id === B.flintlit) {
          for (let k = 0; k < 3; k++) {
            const a = s * 6.28 + k * 2.2,
              d = k ? 0.24 : 0,
              r = k ? 0.09 : 0.15,
              cx = px + Math.cos(a) * d,
              cz = pz + Math.sin(a) * d;
            rod(i, [cx, y - 0.03, cz], [cx + 0.02, y + r * 0.7, cz], r, r * 0.35, 5, T('nightrock'), [190, 205, 225], 0, 0.4, a);
          }
        } else {
          const a = s * 6.28,
            g = cell(i),
            r = 0.46,
            t = turf();
          for (let k = 0; k < 4; k++) {
            const A = k & 1 ? r : -r,
              D = k > 1 ? -r : r,
              p = V[k];
            p.x = px + Math.cos(a) * A - Math.sin(a) * D;
            p.z = pz + Math.sin(a) * A + Math.cos(a) * D;
            p.y = y - 0.1;
            p.nx = p.nz = 0;
            p.ny = 1;
            p.u = k & 1;
            p.v = k > 1 ? 0 : 1;
            p.ao = 255;
            p.s = g[0];
            p.w = g[1];
            p.c = g[2];
            p.t = t;
          }
          patch(cut, l, 0, 0);
        }
    }
  }

  /* Which sides of a 16 block cube you can see through, so whole caves can be left out of the picture */
  const seen = new Uint32Array(4096),
    stack = new Int32Array(4096 * 6);
  let mark = 1;
  function sightlines(s) {
    const out = [0, 0, 0, 0, 0, 0],
      y0 = s * 16;
    mark++;
    for (let c = 0; c < 4096; c++) {
      if (seen[c] === mark) continue;
      const x = c & 15,
        z = (c >> 4) & 15,
        y = c >> 8;
      if (y0 + y < H && wall[x + 16 + (z + 16) * W + (y0 + y) * WW]) continue;
      let n = 0,
        m = 0;
      stack[n++] = c;
      seen[c] = mark;
      while (n) {
        const e = stack[--n],
          a = e & 15,
          b = (e >> 4) & 15,
          g = e >> 8;
        for (let f = 0; f < 6; f++) {
          const X = a + (f === 0) - (f === 1),
            Q = g + (f === 2) - (f === 3),
            Z = b + (f === 4) - (f === 5);
          if (X < 0 || X > 15 || Q < 0 || Q > 15 || Z < 0 || Z > 15) {
            m |= 1 << f;
            continue;
          }
          const k = X + Z * 16 + Q * 256;
          if (seen[k] === mark || (y0 + Q < H && wall[X + 16 + (Z + 16) * W + (y0 + Q) * WW])) continue;
          seen[k] = mark;
          stack[n++] = k;
        }
      }
      for (let f = 0; f < 6; f++) if ((m >> f) & 1) out[f] |= m;
      if (m === 63) return [63, 63, 63, 63, 63, 63];
    }
    return out;
  }
  function colours() {
    // ground and leaf colours blend from one region into the next
    for (let z = 0; z < 17; z++)
      for (let x = 0; x < 17; x++) {
        let r = 0,
          g = 0,
          b = 0,
          n = 0;
        for (let j = -4; j < 4; j += 2)
          for (let i = -4; i < 4; i += 2) {
            const t = TURFS[biome[x + 16 + i + (z + 16 + j) * W]] || TURFS[2];
            r += t[0];
            g += t[1];
            b += t[2];
            n++;
          }
        const w = 1 + L.n2((x + ox * C) / 11, (z + oz * C) / 11) * 0.16,
          o = (x + z * 17) * 3,
          e = L.n2((x + ox * C) / 23 + 90, (z + oz * C) / 23) * 0.5 + 0.5,
          h = L.n2((x + ox * C) / 9 + 40, (z + oz * C) / 9) * 0.3;
        r = (r / n) * w;
        g = (g / n) * w;
        b = (b / n) * w;
        tints.set(
          [r, g, b].map(v => Math.min(255, v)),
          o,
        );
        leafs.set(
          [r * 0.78 + e * 26, g * 0.86 + 10, b * 0.72].map(v => Math.min(255, v)),
          o,
        );
        leafs.set(
          [226 + h * 60, 168 - e * 84 + h * 50, 62 - e * 20].map(v => Math.max(0, Math.min(255, v))),
          o + 867,
        );
        leafs.set(
          [70 + h * 40, 146 + h * 50, 138 - e * 26].map(v => Math.max(0, Math.min(255, v))),
          o + 1734,
        );
      }
  }

  /* One finished chunk */
  function land(d, cx, cz) {
    return L.build(d, cx, cz, edits.get(L.key(d, cx, cz)));
  }
  function draw(d, cx, cz, first) {
    const c = gather(d, cx, cz);
    ox = cx;
    oz = cz;
    stamp++;
    colours();
    const parts = [],
      see = new Uint8Array(48),
      light = new Uint16Array(C * C * Y).fill(d ? 0 : 15),
      top = Math.min(Y - 1, c.top + 1);
    for (let s = 0; s < 8; s++) {
      see.set(sightlines(s), s * 6);
      if (s * 16 > top) continue;
      solid.n = cut.n = water.n = 0;
      for (let y = s * 16; y < s * 16 + 16 && y <= top; y++)
        for (let z = 0; z < C; z++) {
          let i = 16 + (z + 16) * W + y * WW,
            o = z * C + y * C * C;
          for (let x = 0; x < C; x++, i++, o++) {
            light[o] = sky[i] | (warm[i] << 4) | (cool[i] << 8);
            const v = R[i];
            if (!v) continue;
            const id = v & 1023;
            if (OPAQUE[id]) {
              if (wall[i + 1] && wall[i - 1] && wall[i + W] && wall[i - W] && wall[i + WW] && (!y || wall[i - WW])) continue;
              cube(solid, i, x, y, z, v, id);
            } else if (SHAPE[id] === S.cube) cube(cut, i, x, y, z, v, id);
            else odd(i, x, y, z, v, id);
          }
        }
      for (const [k, P] of [solid, cut, water].entries()) if (P.n) parts.push({ s, k, ...P.take() });
    }
    return {
      d,
      cx,
      cz,
      see,
      light,
      parts,
      b: first ? c.b.slice() : undefined,
      bio: first ? c.bio.slice() : undefined,
      marks: first ? c.marks : undefined,
      hm: first ? c.hm.slice() : undefined,
    };
  }

  // One block on its own, brightly lit: for pictures in the bag, things lying on the ground and what you hold
  function single(v) {
    const id = v & 1023,
      at = 16 + 16 * W + 2 * WW;
    H = 6;
    R.fill(0, 0, WW * 7);
    wall.fill(0, 0, WW * 7);
    sky.fill(15, 0, WW * 7);
    warm.fill(0, 0, WW * 7);
    cool.fill(0, 0, WW * 7);
    biome.fill(2);
    ox = 7;
    oz = 11;
    stamp++;
    alone = true;
    colours();
    solid.n = cut.n = water.n = 0;
    const c = SHAPE[id] === S.cube && OPAQUE[id];
    R[at] = v;
    wall[at] = OPAQUE[id];
    if (isFence(id)) {
      R[at + 1] = R[at - 1] = v;
    }
    if (id === B.kelp || id === B.coral) blades(at, 0, 2, 0, LAYER[id * 3], { h: 1, w: 0.5, n: 2, still: 1 });
    else if (c) cube(solid, at, 0, 2, 0, v, id);
    else if (SHAPE[id] === S.cube) cube(cut, at, 0, 2, 0, v, id);
    else odd(at, 0, 2, 0, v, id);
    alone = false;
    return [solid, cut, water]
      .flatMap((P, k) => (P.n ? [{ k, ...P.take() }] : []))
      .map(p => {
        for (let i = 1; i < p.pos.length; i += 4) p.pos[i] -= 2 * UNIT;
        return p;
      });
  }

  /* Orders from the game */
  return {
    L,
    draw,
    land,
    single,
    // Saved changes, before their chunks are first built: [dimension, chunk x, chunk z, Uint16 pairs of place and block]
    load(list) {
      for (const [d, x, z, a] of list) edits.set(L.key(d, x, z), Array.from(a));
    },
    set(d, list) {
      for (let i = 0; i < list.length; i += 4) {
        const [x, y, z, v] = list.slice(i, i + 4),
          k = L.key(d, x >> 4, z >> 4),
          c = L.chunks.get(k),
          at = (x & 15) + (z & 15) * C + y * C * C;
        let e = edits.get(k);
        if (!e) edits.set(k, (e = []));
        e.push(at, v);
        if (c?.done) {
          c.b[at] = v;
          if (v && y > c.top) c.top = y;
        }
      }
    },
    tidy(d, cx, cz, r) {
      for (const [k, c] of L.chunks)
        if (c.dim !== d || Math.abs(c.cx - cx) > r || Math.abs(c.cz - cz) > r) {
          L.chunks.delete(k);
          const e = edits.get(k);
          if (e && e.length > 4000) {
            const m = new Map();
            for (let i = 0; i < e.length; i += 2) m.set(e[i], e[i + 1]);
            edits.set(k, [...m].flat());
          }
        }
    },
  };
}
// Which sides a fence or wall links to, as bits: north, east, south, west
export function joined(R, i, sx = 1, sz = W) {
  const ok = v => {
    const id = v & 1023;
    return OPAQUE[id] || isFence(id) || isGate(id);
  };
  return (ok(R[i - sz]) ? 1 : 0) | (ok(R[i + sx]) ? 2 : 0) | (ok(R[i + sz]) ? 4 : 0) | (ok(R[i - sx]) ? 8 : 0);
}
export const buffersOf = m => [
  m.light.buffer,
  m.see.buffer,
  ...(m.b ? [m.b.buffer, m.bio.buffer, m.hm.buffer] : []),
  ...m.parts.flatMap(p => [p.pos.buffer, p.nor.buffer, p.uv.buffer, p.col.buffer, p.lit.buffer]),
];
