// Duskdelve's world while you play: which chunks are loaded, what is where, what stops you, and what moves by itself
// (water, magma, sand, crops and trees). Shapes come from the land builder, in a worker when the browser allows one.
import { C, Y, SEA, S, ID as B, SHAPE, SOLID, OPAQUE, OPEN, FALL, WARM, COOL, HARD, boxesOf, isFence, isGate } from './things.js';
import { makeForge, wet } from './mesh.js';
import { paintAll } from './paint.js';
const CC = C * C,
  floor = Math.floor,
  FULL = [[0, 0, 0, 1, 1, 1]],
  NONE = [],
  SIDES = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ],
  FLAT = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ]; // FLAT is north, east, south, west
export { SIDES, FLAT };
let painted = null; // the textures, kept for the next time the game opens

/* Getting ready: textures, the builder, and the first ring of ground */
export async function openLand({ seed, edits, size, rich, find }) {
  const local = makeForge(seed, { rich }),
    listen = new Map();
  let w = null,
    hear = () => {};
  try {
    w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    await new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error('slow')), 4000);
      w.onerror = e => {
        clearTimeout(t);
        no(e);
      };
      w.onmessage = () => {
        clearTimeout(t);
        ok();
      };
    });
  } catch {
    w?.terminate();
    w = null;
  }
  const once = t => new Promise(ok => listen.set(t, ok));
  if (w) {
    w.onerror = null;
    w.onmessage = ({ data: m }) => {
      if (m.t === 'chunk') hear(m);
      else {
        const f = listen.get(m.t);
        listen.delete(m.t);
        f?.(m);
      }
    };
  } else local.load(edits);
  if (!painted || painted.size !== size) {
    if (w) {
      const p = once('paint');
      w.postMessage({ t: 'paint', size });
      painted = { size, px: (await p).data };
    } else painted = { size, px: paintAll(size) };
  }
  let at = null;
  if (w) {
    const p = once('spawn');
    w.postMessage({ t: 'start', seed, edits, rich, find });
    at = (await p).at;
  } else if (find) at = local.L.spawn();
  const todo = [];
  return {
    local,
    px: painted.px,
    at,
    worker: !!w,
    onChunk(f) {
      hear = f;
    },
    want(m) {
      if (w) w.postMessage({ t: 'want', ...m });
      else todo.push(m);
    },
    set(d, list) {
      if (w) w.postMessage({ t: 'set', d, list });
      else local.set(d, list);
    },
    tidy(d, cx, cz, r) {
      if (w) w.postMessage({ t: 'tidy', d, cx, cz, r });
      else local.tidy(d, cx, cz, r);
    },
    pump() {
      const m = todo.shift();
      if (m) hear({ t: 'chunk', ...local.draw(m.d, m.cx, m.cz, m.first) });
    },
    end() {
      w?.terminate();
    },
  };
}

export function makeWorld({ forge, look, far, dim, edits }) {
  const L = forge.local.L,
    chunks = new Map(),
    key = (x, z) => (x + 32768) * 65536 + z + 32768,
    E = edits,
    fans = { chunk() {}, drop() {}, fall() {}, fizz() {}, changed() {} };
  let d = dim,
    last = null,
    busy = 0,
    list = [],
    seeT = 0,
    seeAt = '',
    seeOld = true,
    cx0 = 1e9,
    cz0 = 1e9,
    pumps = 0;
  const ring = [];
  for (let i = -far - 1; i <= far + 1; i++) for (let j = -far - 1; j <= far + 1; j++) if (Math.hypot(i, j) <= far + 0.5) ring.push([i, j]);
  ring.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  const chunk = (x, z) => {
    if (last && last.cx === x && last.cz === z) return last;
    const c = chunks.get(key(x, z));
    return c?.b ? (last = c) : null;
  };
  const at = (x, y, z) => {
      if (y >= Y) return 0;
      if (y < 0) return B.firm;
      const c = chunk(x >> 4, z >> 4);
      return c ? c.b[(x & 15) + (z & 15) * C + y * CC] : B.firm;
    },
    id = (x, y, z) => at(x, y, z) & 1023,
    ready = (x, z) => !!chunk(floor(x) >> 4, floor(z) >> 4);
  const raw = (x, y, z) => {
      if (y >= Y) return 15;
      const c = chunk(x >> 4, z >> 4);
      return !c || y < 0 ? 0 : c.light[(x & 15) + (z & 15) * C + y * CC];
    },
    light = (x, y, z) => {
      const v = raw(floor(x), floor(y), floor(z));
      return [v & 15, (v >> 4) & 15, (v >> 8) & 15];
    };

  /* Changing a block. Every change is remembered, so it is still there when you come back. */
  const memo = (dd, cx, cz) => {
    const k = `${dd},${cx},${cz}`;
    let m = E.get(k);
    if (!m) E.set(k, (m = new Map()));
    return m;
  };
  function put(x, y, z, v, calm) {
    if (y < 1 || y >= Y) return;
    const cx = x >> 4,
      cz = z >> 4,
      c = chunk(cx, cz),
      i = (x & 15) + (z & 15) * C + y * CC;
    memo(d, cx, cz).set(i, v);
    list.push(x, y, z, v);
    if (!c) return;
    const old = c.b[i];
    if (old === v) return;
    c.b[i] = v;
    const a = old & 1023,
      b = v & 1023,
      glow = Math.max(WARM[a], COOL[a], WARM[b], COOL[b]),
      shape = OPAQUE[a] !== OPAQUE[b] || (a !== b && (SHAPE[a] === S.leaf || SHAPE[b] === S.leaf || wet(a) !== wet(b)));
    let r = glow;
    if (shape)
      for (const [p, q, s] of SIDES) {
        const l = raw(x + p, y + q, z + s);
        r = Math.max(r, (l & 15) - 1, ((l >> 4) & 15) - 1, ((l >> 8) & 15) - 1, 1);
      }
    if (OPAQUE[a] !== OPAQUE[b] || wet(a) !== wet(b)) r = Math.max(r, 1);
    if (isFence(b) || isFence(a)) r = Math.max(r, 1);
    const X = x & 15,
      Z = z & 15;
    for (let q = -1; q < 2; q++)
      for (let p = -1; p < 2; p++) {
        const n = p || q ? chunk(cx + p, cz + q) : c,
          dist = (p < 0 ? X + 1 : p ? 16 - X : 0) + (q < 0 ? Z + 1 : q ? 16 - Z : 0);
        if (n && ((!p && !q) || dist <= r)) n.dirty = Math.max(n.dirty, p || q ? 1 : 2);
      }
    last = c;
    if (!calm) wake(x, y, z);
    fans.changed(x, y, z, v, old);
  }
  const mark = c => {
    if (c) c.dirty = Math.max(c.dirty, 1);
  };

  /* Loading and drawing. The nearest missing ground comes first, but anything you just changed comes before that. */
  function arrive(o) {
    busy--;
    if (o.d !== d) return;
    const k = key(o.cx, o.cz);
    let c = chunks.get(k);
    if (!c) return;
    c.sent = false;
    if (o.b) {
      Object.assign(c, { b: o.b, bio: o.bio, hm: o.hm, marks: o.marks });
      const m = E.get(`${d},${o.cx},${o.cz}`);
      if (m) for (const [i, v] of m) c.b[i] = v;
    }
    c.light = o.light;
    c.see = o.see;
    for (const m of c.pieces) look.toss(m);
    c.pieces = o.parts.map(p => {
      const m = look.piece(p, o.cx, o.cz);
      m.userData.reach = (c.reach >> p.s) & 1;
      return m;
    });
    seeOld = true;
    if (o.b) {
      c.fresh = true;
      fans.chunk(c);
    }
  }
  forge.onChunk(arrive);
  const ask = c => {
    c.sent = true;
    c.dirty = 0;
    busy++;
    forge.want({ d, cx: c.cx, cz: c.cz, first: !c.b });
  };
  function focus(x, y, z, dt) {
    if (list.length) {
      forge.set(d, list);
      list = [];
    }
    const cx = floor(x) >> 4,
      cz = floor(z) >> 4;
    if (cx !== cx0 || cz !== cz0) {
      cx0 = cx;
      cz0 = cz;
      for (const [k, c] of chunks)
        if (Math.max(Math.abs(c.cx - cx), Math.abs(c.cz - cz)) > far + 2) {
          for (const m of c.pieces) look.toss(m);
          chunks.delete(k);
          if (last === c) last = null;
        }
      forge.tidy(d, cx, cz, far + 5);
    }
    if (busy < 3) {
      let best = null,
        b = 1e9;
      for (const c of chunks.values())
        if (c.dirty && !c.sent && c.b) {
          const s = Math.hypot(c.cx - cx, c.cz - cz) - c.dirty * 20;
          if (s < b) ((b = s), (best = c));
        }
      if (best) ask(best);
      else
        for (const [i, j] of ring) {
          const k = key(cx + i, cz + j);
          if (chunks.has(k)) continue;
          const c = { d, cx: cx + i, cz: cz + j, pieces: [], dirty: 0, reach: 255, b: null, light: null };
          chunks.set(k, c);
          ask(c);
          if (busy > 2) break;
        }
    }
    if (!forge.worker && (pumps++ % 3 === 0 || !ready(x, z))) forge.pump(); // without a worker the page builds the land itself, a bit at a time
    seeT -= dt;
    const s = `${cx},${floor(y) >> 4},${cz}`;
    if (s !== seeAt || (seeOld && seeT < 0)) {
      seeAt = s;
      seeOld = false;
      seeT = 0.12;
      lookAround(cx, Math.max(0, Math.min(7, floor(y) >> 4)), cz, id(floor(x), floor(y), floor(z)));
    }
  }
  // Starting where you stand, walk through every gap a sight line could take. Whatever isn't reached is hidden behind rock.
  function lookAround(cx, s, cz, inside) {
    for (const c of chunks.values()) {
      c.reach = 0;
      if (!c.way) c.way = new Uint8Array(8);
      c.way.fill(0);
    }
    const c0 = chunk(cx, cz),
      all = !c0 || OPAQUE[inside];
    if (all) {
      for (const c of chunks.values()) {
        c.reach = 255;
        for (const m of c.pieces) m.userData.reach = 1;
      }
      return;
    }
    const q = [[c0, s, 6, 0]];
    c0.reach |= 1 << s;
    for (let h = 0; h < q.length; h++) {
      const [c, k, from, dirs] = q[h],
        can = from === 6 ? 63 : c.see[k * 6 + from];
      for (let f = 0; f < 6; f++) {
        if (!((can >> f) & 1) || (dirs >> (f ^ 1)) & 1) continue;
        const [a, b, e] = SIDES[f],
          K = k + b;
        if (K < 0 || K > 7) continue;
        const n = a || e ? chunks.get(key(c.cx + a, c.cz + e)) : c;
        if (!n?.see || (n.way[K] >> (f ^ 1)) & 1 || Math.hypot(n.cx - cx, n.cz - cz) > far + 1.5) continue;
        n.way[K] |= 1 << (f ^ 1);
        n.reach |= 1 << K;
        q.push([n, K, f ^ 1, dirs | (1 << f)]);
      }
    }
    for (const c of chunks.values()) for (const m of c.pieces) m.userData.reach = (c.reach >> m.userData.s) & 1;
  }
  const near = r => {
    let n = 0,
      t = 0;
    for (const [i, j] of ring) {
      if (Math.hypot(i, j) > r) break;
      t++;
      if (chunks.get(key(cx0 + i, cz0 + j))?.light) n++;
    }
    return n / t;
  };
  function go(to) {
    d = to;
    W.d = to;
    for (const c of chunks.values()) for (const m of c.pieces) look.toss(m);
    chunks.clear();
    last = null;
    cx0 = 1e9;
    seeAt = '';
    flow[B.water].clear();
    flow[B.magma].clear();
    list = [];
  }

  /* What gets in the way */
  function boxes(x, y, z) {
    const v = at(x, y, z),
      i = v & 1023;
    if (!SOLID[i]) return NONE;
    if (SHAPE[i] !== S.boxes) return FULL;
    if (isFence(i)) {
      const m = sides(x, y, z);
      return boxesOf(i | (m << 10)).map(b => [b[0], 0, b[2], b[3], 1.5, b[5]]);
    }
    if (isGate(i)) return (v >> 12) & 1 ? NONE : [(v >> 10) & 1 ? [0.37, 0, 0, 0.63, 1.5, 1] : [0, 0, 0.37, 1, 1.5, 0.63]];
    return boxesOf(v);
  }
  const sides = (x, y, z) => {
    const R = [at(x, y, z - 1), at(x + 1, y, z), at(x, y, z + 1), at(x - 1, y, z)];
    return R.reduce((m, v, k) => {
      const i = v & 1023;
      return OPAQUE[i] || isFence(i) || isGate(i) ? m | (1 << k) : m;
    }, 0);
  };
  const hits = (x0, y0, z0, x1, y1, z1) => {
    for (let y = floor(y0) - 1; y <= floor(y1); y++)
      for (let z = floor(z0); z <= floor(z1); z++)
        for (let x = floor(x0); x <= floor(x1); x++)
          for (const b of boxes(x, y, z))
            if (x + b[3] > x0 && x + b[0] < x1 && y + b[4] > y0 && y + b[1] < y1 && z + b[5] > z0 && z + b[2] < z1) return true;
    return false;
  };
  // Slides a body along one direction until something stops it. o: x y z at the feet, w half width, h height
  function slide(o, a, v) {
    if (!v) return false;
    const w = o.w,
      lo = [o.x - w, o.y, o.z - w],
      hi = [o.x + w, o.y + o.h, o.z + w],
      e = 1e-4;
    const L0 = [...lo],
      H0 = [...hi];
    if (v > 0) H0[a] += v;
    else L0[a] += v;
    let m = v;
    for (let y = floor(L0[1]) - 1; y <= floor(H0[1]); y++)
      for (let z = floor(L0[2]); z <= floor(H0[2]); z++)
        for (let x = floor(L0[0]); x <= floor(H0[0]); x++) {
          const c = [x, y, z];
          for (const b of boxes(x, y, z)) {
            let miss = false;
            for (let k = 0; k < 3; k++) if (k !== a && (c[k] + b[k + 3] <= lo[k] + e || c[k] + b[k] >= hi[k] - e)) miss = true;
            if (miss) continue;
            if (v > 0) {
              const g = c[a] + b[a] - hi[a];
              if (g >= -0.02 && g < m) m = Math.max(0, g);
            } else {
              const g = c[a] + b[a + 3] - lo[a];
              if (g <= 0.02 && g > m) m = Math.min(0, g);
            }
          }
        }
    o['xyz'[a]] += m;
    return Math.abs(m - v) > 1e-6;
  }
  // Moves a body, climbing small steps on the way. Tells it what it touched.
  function move(o, dx, dy, dz, step = 0.6) {
    const g = o.ground;
    o.roof = false;
    const down = slide(o, 1, dy);
    o.ground = down && dy <= 0;
    if (down && dy > 0) o.roof = true;
    o.wall = false;
    for (const [a, v] of [
      [0, dx],
      [2, dz],
    ]) {
      if (!v) continue;
      const k = 'xyz'[a],
        was = o[k],
        y = o.y;
      if (slide(o, a, v)) {
        if ((g || o.ground) && step) {
          const got = o[k];
          o[k] = was;
          slide(o, 1, step);
          slide(o, a, v);
          slide(o, 1, -step - 0.01);
          if (Math.abs(o[k] - was) > Math.abs(got - was) + 0.001) {
            o.ground = true;
            o.lift = (o.lift || 0) + o.y - y;
            continue;
          }
          o[k] = got;
          o.y = y;
        }
        o.wall = true;
      }
    }
    return o;
  }
  // The first block a line meets. Pass liquid to stop at water as well.
  function ray(o, v, reach, liquid) {
    let x = floor(o.x),
      y = floor(o.y),
      z = floor(o.z);
    const s = [v.x, v.y, v.z].map(Math.sign),
      t = [v.x, v.y, v.z].map(Math.abs).map(a => (a < 1e-9 ? 1e9 : 1 / a)),
      p = [o.x, o.y, o.z],
      c = [x, y, z],
      m = c.map((k, i) => (t[i] === 1e9 ? 1e9 : (s[i] > 0 ? k + 1 - p[i] : p[i] - k) * t[i]));
    let n = [0, 0, 0],
      far = 0;
    for (let i = 0; i < 90 && far <= reach; i++) {
      const w = at(c[0], c[1], c[2]),
        q = w & 1023;
      if (q && q !== B.gatelight && ((!wet(q) && q !== B.magma) || (liquid && !(w >> 10)) || q === B.kelp || q === B.coral)) {
        const list =
          SHAPE[q] === S.boxes
            ? isFence(q)
              ? boxesOf(q | (sides(...c) << 10))
              : boxesOf(w)
            : SHAPE[q] === S.cube || SHAPE[q] === S.leaf || SHAPE[q] === S.liquid
              ? null
              : [SHAPE[q] === S.flat ? [0.1, 0, 0.1, 0.9, 0.16, 0.9] : [0.15, 0, 0.15, 0.85, 0.85, 0.85]];
        if (!list) return { x: c[0], y: c[1], z: c[2], n, v: w, id: q, t: far };
        let best = null;
        for (const b of list) {
          let a = 0,
            e = reach,
            f = n;
          for (let k = 0; k < 3; k++) {
            const dir = [v.x, v.y, v.z][k];
            if (Math.abs(dir) < 1e-9) {
              if (p[k] < c[k] + b[k] || p[k] > c[k] + b[k + 3]) a = 1e9;
              continue;
            }
            let g = (c[k] + b[k] - p[k]) / dir,
              h = (c[k] + b[k + 3] - p[k]) / dir;
            if (g > h) [g, h] = [h, g];
            if (g > a) {
              a = g;
              f = [0, 0, 0];
              f[k] = -Math.sign(dir);
            }
            e = Math.min(e, h);
          }
          if (a <= e && (!best || a < best.t)) best = { x: c[0], y: c[1], z: c[2], n: f, v: w, id: q, t: a };
        }
        if (best) return best;
      }
      const k = m[0] < m[1] ? (m[0] < m[2] ? 0 : 2) : m[1] < m[2] ? 1 : 2;
      far = m[k];
      m[k] += t[k];
      c[k] += s[k];
      n = [0, 0, 0];
      n[k] = -s[k];
    }
    return null;
  }
  const sees = (a, b) => {
    const v = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z },
      l = Math.hypot(v.x, v.y, v.z) || 1;
    v.x /= l;
    v.y /= l;
    v.z /= l;
    const h = ray(a, v, l);
    return !h || !OPAQUE[h.id] || h.t > l - 0.3;
  };

  /* Things that move by themselves */
  // Places where water or magma may need to move next. They run at different speeds, so each has its own list.
  const flow = { [B.water]: new Set(), [B.magma]: new Set() },
    fk = (x, y, z) => `${x},${y},${z}`,
    wake = (x, y, z) => {
      for (const q of [flow[B.water], flow[B.magma]]) {
        q.add(fk(x, y, z));
        for (const [a, b, c] of SIDES) q.add(fk(x + a, y + b, z + c));
      }
    };
  let flowT = 0,
    magT = 0,
    beat = 0;
  const level = (v, kind) => {
      const i = v & 1023;
      return i === kind ? (v >> 10 > 7 ? 0 : v >> 10) : kind === B.water && wet(i) ? 0 : -1;
    },
    opens = i => !i || (OPEN[i] && !wet(i) && i !== B.magma) || i === B.torch || i === B.rug;
  // One block of liquid works out how deep it should be from the ones round it
  function run(x, y, z, kind) {
    const v = at(x, y, z),
      i = v & 1023;
    if ((i === kind && !(v >> 10)) || (kind === B.water && wet(i) && i !== B.water)) return false;
    if (i !== kind && !opens(i)) return false;
    let want = -1;
    const up = at(x, y + 1, z);
    if (level(up, kind) >= 0) want = 8;
    else {
      let best = 9,
        src = 0;
      for (const [a, b] of FLAT) {
        const n = at(x + a, y, z + b),
          l = level(n, kind);
        if (l < 0) continue;
        if (l === 0 && !(n >> 10)) src++;
        const under = id(x + a, y - 1, z + b);
        if ((opens(under) || (under === kind && at(x + a, y - 1, z + b) >> 10)) && n >> 10) continue;
        best = Math.min(best, l + (kind === B.magma && !d ? 2 : 1));
      }
      if (src > 1 && kind === B.water && (SOLID[id(x, y - 1, z)] || wet(id(x, y - 1, z)))) want = 0;
      else if (best < 8) want = best;
    }
    const now = i === kind ? v >> 10 : -1;
    if (want === now) return false;
    if (want < 0) {
      if (now < 0) return false;
      put(x, y, z, 0);
    } else {
      if (i && i !== kind) fans.drop(x, y, z, v);
      put(x, y, z, kind | (want << 10));
    }
    return true;
  }
  function flowing(kind) {
    const todo = flow[kind],
      now = [...todo].slice(0, 320);
    let moved = 0;
    for (const s of now) {
      const [x, y, z] = s.split(',').map(Number);
      todo.delete(s);
      if (!ready(x, z)) continue;
      if (kind === B.water && id(x, y, z) === B.magma && SIDES.some(([a, b, c]) => wet(id(x + a, y + b, z + c)))) {
        put(x, y, z, at(x, y, z) >> 10 ? B.slate : B.nightrock);
        fans.fizz(x, y, z);
        continue;
      }
      if (run(x, y, z, kind) && ++moved > 90) break; // a change wakes the blocks round it, so they get their turn next time
    }
  }
  // Does this block still have something to hang on to?
  function held(x, y, z, v = at(x, y, z)) {
    const i = v & 1023,
      m = v >> 10,
      under = id(x, y - 1, z),
      over = id(x, y + 1, z),
      firm = k => OPAQUE[k] || (SOLID[k] && SHAPE[k] !== S.leaf);
    if (i === B.torch) return m ? firm(id(x - FLAT[(m - 1) & 3][0], y, z - FLAT[(m - 1) & 3][1])) : firm(under);
    if (i === B.ladder) return firm(id(x - FLAT[m & 3][0], y, z - FLAT[m & 3][1]));
    if (i === B.lantern) return m ? firm(over) || isFence(over) : firm(under);
    if (i === B.rootlet) return OPAQUE[over] || over === i || SHAPE[over] === S.leaf;
    if (i === B.spike || i === B.crystal) return OPAQUE[m ? over : under];
    if (i === B.reed) return under === i || [B.sand, B.turf, B.mud, B.loam].includes(under);
    if (i === B.kelp) return under === i || OPAQUE[under];
    if (i === B.pad) return wet(under);
    if (i >= 65 && i <= 67) return under === B.tilled;
    if (i === B.barrel) return OPAQUE[under] || under === i;
    if (i === B.rug) return SOLID[under] || OPAQUE[under];
    if (SHAPE[i] === S.cross || SHAPE[i] === S.flat) return !!OPAQUE[under];
    return true;
  }
  function settle(x, y, z) {
    // after a change: loose things fall, unsupported things drop
    for (const [a, b, c] of [[0, 0, 0], ...SIDES]) {
      const X = x + a,
        Q = y + b,
        Z = z + c,
        v = at(X, Q, Z),
        i = v & 1023;
      if (!i || !ready(X, Z)) continue;
      if (FALL[i] && Q > 1) {
        const u = id(X, Q - 1, Z);
        if (!u || opens(u) || wet(u) || u === B.magma) {
          put(X, Q, Z, 0);
          fans.fall(X, Q, Z, v);
          settle(X, Q, Z);
        }
      } else if (!held(X, Q, Z, v)) {
        put(X, Q, Z, wet(i) ? B.water : 0);
        fans.drop(X, Q, Z, v);
        settle(X, Q, Z);
      }
    }
  }
  const GROWN = { [B.hazelSeed]: 'hazel', [B.amberSeed]: 'amber', [B.pineSeed]: 'pine', [B.capSeed]: 'capTree' };
  function raise(kind, x, y, z, s) {
    for (const [a, b, c, v, hard] of L.raise(kind, x, y, z, s)) {
      if (b < 2 || b >= Y) continue;
      const i = id(a, b, c);
      if (
        hard
          ? kind === 'meteor'
            ? HARD[i] < 1e6 && !(i >= 87 && i <= 95)
            : !i || opens(i) || SHAPE[i] === S.leaf || SHAPE[i] === S.cross || (a === x && b === y && c === z)
          : !i || opens(i)
      )
        put(a, b, c, v, true);
    }
  }
  const damp = (x, y, z) => {
    for (let i = -4; i < 5; i++) for (let k = -4; k < 5; k++) if (wet(id(x + i, y, z + k)) || wet(id(x + i, y - 1, z + k))) return true;
    return false;
  };
  // The first free height above the ground
  function top(x, z) {
    const c = chunk(floor(x) >> 4, floor(z) >> 4);
    if (!c) return SEA + 8;
    const i = (floor(x) & 15) + (floor(z) & 15) * C;
    for (let y = Y - 2; y > 0; y--) if (SOLID[c.b[i + y * CC] & 1023]) return y + 1;
    return 1;
  }
  // Chance picks a few blocks near you. Grass spreads, crops and saplings grow, berries ripen, damp earth dries.
  // Most tries go to the surface, some to your own level so that roof gardens and lit cellars grow too.
  function grow(px, py, pz, n, rain) {
    for (let e = 0; e < n; e++) {
      const x = floor(px) + ((Math.random() * 64) | 0) - 32,
        z = floor(pz) + ((Math.random() * 64) | 0) - 32;
      if (!chunk(x >> 4, z >> 4)) continue;
      const t = top(x, z);
      for (let k = 0; k < 6; k++) {
        const y = k < 4 ? t + ((Math.random() * 6) | 0) - 2 : k < 5 ? floor(py) + ((Math.random() * 11) | 0) - 5 : 4 + ((Math.random() * 90) | 0),
          v = y > 1 && y < Y - 2 ? at(x, y, z) : 0;
        if (!v) continue;
        const l = raw(x, y + 1, z);
        tend(x, y, z, v, v & 1023, v >> 10, Math.max(l & 15, (l >> 4) & 15, (l >> 8) & 15), rain);
      }
    }
  }
  function tend(x, y, z, v, i, m, bright, rain) {
    if (i >= 65 && i <= 67) {
      if (m < 3 && raw(x, y, z) && Math.max(raw(x, y, z) & 15, (raw(x, y, z) >> 4) & 15) > 8 && Math.random() < (at(x, y - 1, z) >> 10 ? 0.6 : 0.2))
        put(x, y, z, i | ((m + 1) << 10), true);
    } else if (i === B.tilled) {
      const w = rain || damp(x, y, z) ? 1 : 0;
      if (w !== m) put(x, y, z, i | (w << 10), true);
      else if (!w && !id(x, y + 1, z) && Math.random() < 0.2) put(x, y, z, B.loam, true);
    } else if (GROWN[i]) {
      if (Math.random() < 0.3) {
        put(x, y, z, 0, true);
        raise(GROWN[i], x, y - 1, z, (Math.random() * 2e9) | 0);
      }
    } else if (i === B.bush && !m) {
      if (Math.random() < 0.35) put(x, y, z, i | (1 << 10), true);
    } else if (i === B.turf && (OPAQUE[id(x, y + 1, z)] || wet(id(x, y + 1, z)))) put(x, y, z, B.loam, true);
    else if (i === B.loam && bright > 8 && !OPAQUE[id(x, y + 1, z)] && !wet(id(x, y + 1, z))) {
      for (const [a, b] of FLAT)
        for (let k = -1; k < 2; k++)
          if (id(x + a, y + k, z + b) === B.turf) {
            put(x, y, z, B.turf, true);
            return;
          }
    } else if (i === B.reed && !id(x, y + 1, z) && id(x, y - 2, z) !== i && Math.random() < 0.3) put(x, y + 1, z, i, true);
    else if (i === B.barrel && !id(x, y + 1, z) && id(x, y - 1, z) !== i && Math.random() < 0.1) put(x, y + 1, z, i, true);
  }
  function tick(dt, px, py, pz, rain) {
    flowT -= dt;
    magT -= dt;
    beat -= dt;
    if (flowT < 0) {
      flowT = 0.2;
      flowing(B.water);
    }
    if (magT < 0) {
      magT = d ? 0.35 : 0.8;
      flowing(B.magma);
    }
    if (beat < 0) {
      beat = 0.5;
      grow(px, py, pz, 40, rain);
    }
  }

  const W = {
    d,
    L,
    chunks,
    chunk,
    at,
    id,
    ready,
    raw,
    light,
    put,
    settle,
    held,
    wake,
    focus,
    near,
    go,
    boxes,
    hits,
    slide,
    move,
    ray,
    sees,
    tick,
    grow,
    tend,
    raise,
    sides,
    opens,
    fans,
    edits: E,
    mark,
    get busy() {
      return busy;
    },
    far,
    // The highest thing you could stand on at a place
    top,
    biome: (x, z) => {
      const c = chunk(floor(x) >> 4, floor(z) >> 4);
      return c ? c.bio[(floor(x) & 15) + (floor(z) & 15) * C] : 2;
    },
  };
  return W;
}
