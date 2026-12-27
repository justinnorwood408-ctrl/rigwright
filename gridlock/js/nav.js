// Path finding for the Fords on the same 1 m grid the map is built on. Links between cells are measured while loading, and again a few at a
// time wherever blocks change; a search that gets there first measures what it needs itself.
import { v3 } from './core.js';
import { RAPIER, GROUP } from './physics.js';
import { map } from './world.js';

let HALF = 48, N = 96; const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]], _a = v3(), _b = v3(), DOWN = v3(0, -1, 0), Q0 = { x: 0, y: 0, z: 0, w: 1 };

export class Nav {
  constructor(phys) {
    HALF = map.half; N = HALF * 2; this.phys = phys; this.good = null; this.ox = new Float32Array(N * N); this.oz = new Float32Array(N * N); this._doors(); this.h = new Float32Array(N * N).fill(NaN); this.ok = new Uint8Array(N * N); this.link = new Uint8Array(N * N * 8);
    this.g = new Float32Array(N * N); this.from = new Int32Array(N * N); this.seen = new Uint32Array(N * N); this.done = new Uint32Array(N * N); this.gen = 0; this.heap = []; this.todo = new Int32Array(N * N); this.queued = new Uint8Array(N * N); this.head = 0; this.count = 0; this._plain(); for (let i = 0; i < N * N; i++) if (!this.ok[i]) this._queue(i); this.shape = new RAPIER.Capsule(0.45, 0.27);
  }
  cx(i) { return (i % N) - HALF + 0.5 + this.ox[i]; } cz(i) { return ((i / N) | 0) - HALF + 0.5 + this.oz[i]; }
  /** Flat ground with nothing near it needs no measuring. */
  _plain() { if (!map.tall) return; const busy = new Uint8Array(N * N); for (const b of map.tall) for (let z = Math.max(0, Math.floor(b.z0 + HALF) - 2); z <= Math.min(N - 1, b.z1 + HALF + 2); z++) for (let x = Math.max(0, Math.floor(b.x0 + HALF) - 2); x <= Math.min(N - 1, b.x1 + HALF + 2); x++) busy[z * N + x] = 1;
    for (let z = 2; z < N - 2; z++) for (let x = 2; x < N - 2; x++) { const i = z * N + x; if (!busy[i]) { this.ok[i] = 1; this.h[i] = 0; this.link.fill(1, i * 8, i * 8 + 8); } } }
  /** Doors are not on the grid: the cells that lead through one sit on its centre line. */
  _doors() { for (const d of map.doors || []) for (let z = Math.floor(d.z0) - 1; z <= d.z1 + 1; z++) for (let x = Math.floor(d.x0) - 1; x <= d.x1 + 1; x++) { const i = this.index(x + 0.5, z + 0.5); if (i < 0) continue; const along = d.ax === 'x' ? x + 0.5 : z + 0.5, across = d.ax === 'x' ? z : x, [a, b] = d.ax === 'x' ? [d.x0, d.x1] : [d.z0, d.z1]; if (along > a && along < b && Math.floor(d.m) === across) (d.ax === 'x' ? this.oz : this.ox)[i] = d.m - across - 0.5; } }
  index(x, z) { const a = Math.floor(x + HALF), b = Math.floor(z + HALF); return a < 0 || b < 0 || a >= N || b >= N ? -1 : b * N + a; }
  _ground(x, z) { let y = 14; for (const r of map.indoor) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) y = r.y; const h = this.phys.ray(_a.set(x, y, z), DOWN, 20, GROUP.walk); return h && h.normal.y > 0.55 ? h.point.y : NaN; }
  _cell(i) { // 0 unknown, 1 open, 2 blocked
    if (this.ok[i]) return this.ok[i] === 1; const x = this.cx(i), z = this.cz(i), y = this._ground(x, z); this.h[i] = y; let ok = !Number.isNaN(y) && Math.abs(x) < HALF - 0.4 && Math.abs(z) < HALF - 0.4;
    if (ok) ok = !this.phys.world.intersectionWithShape({ x, y: y + 1.14, z }, Q0, this.shape, undefined, GROUP.walk); this.ok[i] = ok ? 1 : 2; return ok;
  }
  _step(i, d) {
    const k = i * 8 + d; if (this.link[k]) return this.link[k] === 1; const [dx, dz] = DIR[d], x = i % N, z = (i / N) | 0, X = x + dx, Z = z + dz; let ok = false;
    if (X >= 0 && Z >= 0 && X < N && Z < N) {
      const j = Z * N + X; ok = this._cell(i) && this._cell(j);
      if (ok && d > 3) ok = this._step(i, d - 4) && this._step(i, (d - 3) % 4) && this._step(z * N + X, dz > 0 ? 1 : 3) && this._step(Z * N + x, dx > 0 ? 0 : 2);
      if (ok) { const y0 = this.h[i], y1 = this.h[j], ax = this.cx(i), az = this.cz(i), bx = this.cx(j), bz = this.cz(j), m = this._ground((ax + bx) / 2, (az + bz) / 2); const up = Math.max(m - y0, y1 - m); ok = !Number.isNaN(m) && up < 0.58 && y0 - y1 < 1.3 && y0 - m < 1.3;
        if (ok) { const top = Math.max(y0, y1, m); _a.set(ax, top + 0.75, az); _b.set(bx, top + 0.75, bz); ok = this.phys.clear(_a, _b, GROUP.walk); } }
    }
    this.link[k] = ok ? 1 : 2; return ok;
  }
  _queue(i) { if (this.queued[i]) return; this.queued[i] = 1; this.todo[(this.head + this.count++) % this.todo.length] = i; }
  /** Measure waiting cells for at most `ms` milliseconds. Returns how much is done, 0 to 1. */
  work(ms) { const end = performance.now() + ms; while (this.count) { for (let k = 0; k < 6 && this.count; k++) { const i = this.todo[this.head]; this.head = (this.head + 1) % this.todo.length; this.count--; this.queued[i] = 0; if (this._cell(i)) for (let d = 0; d < 8; d++) this._step(i, d); } if (performance.now() > end) break; } return 1 - this.count / this.todo.length; }
  /** Blocks were placed or removed here: forget what was known about these cells. */
  dirty(x0, z0, x1, z1) { for (let z = Math.floor(z0) - 2; z <= z1 + 2; z++) for (let x = Math.floor(x0) - 2; x <= x1 + 2; x++) { const i = this.index(x + 0.5, z + 0.5); if (i >= 0) { this.ok[i] = 0; this.link.fill(0, i * 8, i * 8 + 8); this._queue(i); } } }
  nearest(x, z, r = 4) { const c = this.index(x, z); if (c >= 0 && this._cell(c)) return c; let best = -1, bd = 1e9; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const i = this.index(x + a, z + b); if (i < 0 || !this._cell(i)) continue; const d = (this.cx(i) - x) ** 2 + (this.cz(i) - z) ** 2; if (d < bd) { bd = d; best = i; } } return best; }
  random(x, z, r) { for (let t = 0; t < 30; t++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r, i = this.index(x + Math.cos(a) * d, z + Math.sin(a) * d); if (i >= 0 && this._cell(i) && (!this.good || this.good[i])) return this.point(i); } return null; }
  /** Which cells can be reached from the start: nobody strolls to a roof. */
  flood(p) { const s = this.nearest(p.x, p.z, 8), seen = this.good = new Uint8Array(N * N), q = [s]; if (s < 0) { this.good = null; return; } seen[s] = 1; while (q.length) { const i = q.pop(); for (let d = 0; d < 4; d++) { if (!this._step(i, d)) continue; const j = i + DIR[d][0] + DIR[d][1] * N; if (!seen[j]) { seen[j] = 1; q.push(j); } } } this.reachable = seen.reduce((a, b) => a + b, 0); }
  point(i) { return v3(this.cx(i), this.h[i], this.cz(i)); }

  /** List of points from a to b, or null. */
  path(a, b, limit = 5000) {
    const s = this.nearest(a.x, a.z), t = this.nearest(b.x, b.z); if (s < 0 || t < 0) return null; if (s === t) return [this.point(t)];
    const { g, from, seen, done, heap } = this, G = ++this.gen, tx = t % N, tz = (t / N) | 0; heap.length = 0; const H = i => { const x = Math.abs((i % N) - tx), z = Math.abs(((i / N) | 0) - tz); return Math.max(x, z) + 0.414 * Math.min(x, z); };
    const push = (f, i) => { let k = heap.length; heap.push([f, i]); while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let k = 0; for (;;) { let c = k * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[k][0] <= heap[c][0]) break; [heap[c], heap[k]] = [heap[k], heap[c]]; k = c; } } return r; };
    g[s] = 0; from[s] = -1; seen[s] = G; push(H(s), s); let best = s, bh = H(s), n = 0;
    while (heap.length && n++ < limit) {
      const [, i] = pop(); if (done[i] === G) continue; done[i] = G; if (i === t) { best = t; break; } const hh = H(i); if (hh < bh) { bh = hh; best = i; }
      for (let d = 0; d < 8; d++) { if (!this._step(i, d)) continue; const j = i + DIR[d][0] + DIR[d][1] * N; if (done[j] === G) continue; let c = g[i] + (d > 3 ? 1.414 : 1) + Math.abs(this.h[j] - this.h[i]) * 0.6; if (d < 4 && !this._step(j, (d + 1) % 4)) c += 0.35; if (seen[j] !== G || c < g[j]) { seen[j] = G; g[j] = c; from[j] = i; push(c + H(j), j); } }
    }
    const cells = []; for (let i = best; i >= 0; i = from[i]) cells.push(i); cells.reverse(); this.reached = best === t;
    const out = []; let k = 0; while (k < cells.length - 1) { let m = Math.min(cells.length - 1, k + 14); while (m > k + 1 && !this.straight(cells[k], cells[m])) m--; out.push(this.point(cells[m])); k = m; }
    return out.length ? out : [this.point(best)];
  }
  /** Can he walk directly from one cell to another? */
  straight(i, j) { let x = i % N, z = (i / N) | 0; const X = j % N, Z = (j / N) | 0, dx = X - x, dz = Z - z, n = Math.max(Math.abs(dx), Math.abs(dz)) * 2; let c = i; for (let k = 1; k <= n; k++) { const nx = Math.round(x + dx * k / n), nz = Math.round(z + dz * k / n), q = nz * N + nx; if (q === c) continue; const sx = nx - (c % N), sz = nz - ((c / N) | 0), d = DIR.findIndex(v => v[0] === sx && v[1] === sz); if (d < 0 || !this._step(c, d)) return false; c = q; } return true; }
}
