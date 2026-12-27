// Codes for the pause menu. The codes are not in here: only a one-way fingerprint of each, made with many rounds of SHA-256.
const K = [], H0 = []; for (let n = 2; K.length < 64; n++) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (!p) continue; const f = x => ((x - Math.floor(x)) * 4294967296) | 0; if (H0.length < 8) H0.push(f(Math.sqrt(n))); K.push(f(Math.cbrt(n))); }
const W = new Int32Array(64), rot = (x, n) => (x >>> n) | (x << (32 - n));
export function sha256(bytes) {
  const n = bytes.length, B = new Uint8Array(((n + 72) >> 6) << 6), h = H0.slice(); B.set(bytes); B[n] = 128; new DataView(B.buffer).setUint32(B.length - 4, n * 8);
  for (let o = 0; o < B.length; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = (B[o + i * 4] << 24) | (B[o + i * 4 + 1] << 16) | (B[o + i * 4 + 2] << 8) | B[o + i * 4 + 3];
    for (let i = 16; i < 64; i++) { const a = W[i - 15], b = W[i - 2]; W[i] = (W[i - 16] + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + W[i - 7] + (rot(b, 17) ^ rot(b, 19) ^ (b >>> 10))) | 0; }
    let [a, b, c, d, e, f, g, q] = h;
    for (let i = 0; i < 64; i++) { const t = (q + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0, u = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0; q = g; g = f; f = e; e = (d + t) | 0; d = c; c = b; b = a; a = (t + u) | 0; }
    [a, b, c, d, e, f, g, q].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
  }
  const out = new Uint8Array(32), D = new DataView(out.buffer); h.forEach((v, i) => D.setInt32(i * 4, v)); return out;
}
/** The fingerprint of a code: slow on purpose, so that trying millions of guesses takes far too long. */
export function mark(text) { const t = new TextEncoder().encode('bcff002f3dac8a6de9246290' + text.trim().toLowerCase()); let h = sha256(t); for (let i = 0; i < 25000; i++) { const m = new Uint8Array(32 + t.length); m.set(h); m.set(t, 32); h = sha256(m); } return [...h].map(b => b.toString(16).padStart(2, '0')).join(''); }
export const MARKS = { '162a166cf79cb603f90aea86ba0803ca3f77682aae7239ad97485b402c2dcf2a': 'money' };
