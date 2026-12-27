// The guns' sounds are made here from noise and sine waves. Everything else (steps, hits, blasts, wind, birds) is a recording from assets/sounds.
import { game, settings, clamp, rand, pick, lerp } from './core.js';
import { fetchBytes } from './assets.js';
import { map } from './world.js';
import { GROUP } from './physics.js';

const TAU = Math.PI * 2;
const lowpass = (sr, f) => { let y = 0, a = 1 - Math.exp(-TAU * f / sr); return Object.assign(x => (y += a * (x - y)), { set: nf => { a = 1 - Math.exp(-TAU * nf / sr); } }); };
const highpass = (sr, f) => { const l = lowpass(sr, f); return x => x - l(x); };
const bandpass = (sr, f, q) => { const w = TAU * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return x => { const y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
const nz = () => Math.random() * 2 - 1;
const DOWN = { x: 0, y: -1, z: 0 }, AIR = { grid: 'airGrid', town: 'airTown', city: 'airCity', forest: 'airForest' };
/** What a loose thing is made of, by ear. */
const STUFF = { crate: 'wood', box: 'wood', plank: 'plank', beam: 'plank', domino: 'plank', barrel: 'drum', boom: 'drum', pad: 'drum', gong: 'gong', wedge: 'block', barrier: 'block' };
const STEPS = { wood: 'stepWood', plank: 'stepWood', drum: 'stepMetal', gong: 'stepMetal' };
const hit = (t, at, d) => (t < at ? 0 : Math.exp(-(t - at) / d));     // a decay that starts at `at`

/** name -> [variants, seconds, (sampleRate) => (t, i) => sample] */
export const RECIPES = {
  shot: [4, 0.5, sr => { const h = highpass(sr, 1900), b1 = lowpass(sr, 1500), b2 = lowpass(sr, 1500), p = lowpass(sr, 210), tl = lowpass(sr, 720), m = [2350, 3720, 5180].map(f => f * rand(0.96, 1.04)), k = rand(0.92, 1.08); let ph = 0; return t => { const n = nz(); ph += TAU * (50 + 145 * Math.exp(-t / 0.017)) * k / sr; const mech = m.reduce((s, f, j) => s + Math.sin(TAU * f * t) * hit(t, 0.011 + j * 0.004, 0.009), 0) * 0.09; return Math.tanh((h(n) * Math.exp(-t / 0.0038) * 1.5 + b2(b1(n)) * Math.exp(-t / 0.042) * 3 + Math.sin(ph) * Math.exp(-t / 0.07) * 1.15 + p(n) * Math.exp(-t / 0.085) * 4.2 + tl(n) * Math.exp(-t / 0.17) * 0.5 + mech) * 1.25) * 0.86; }; }],
  heavy: [3, 0.9, sr => { const h = highpass(sr, 1500), b1 = lowpass(sr, 1900), b2 = lowpass(sr, 1300), p = lowpass(sr, 160), tl = lowpass(sr, 520); let ph = 0; return t => { const n = nz(); ph += TAU * (38 + 120 * Math.exp(-t / 0.026)) / sr; return Math.tanh((h(n) * Math.exp(-t / 0.005) * 1.8 + b2(b1(n)) * Math.exp(-t / 0.07) * 3.6 + Math.sin(ph) * Math.exp(-t / 0.12) * 1.6 + p(n) * Math.exp(-t / 0.18) * 5 + tl(n) * Math.exp(-t / 0.32) * 0.8) * 1.4) * 0.9; }; }],
  shotFar: [3, 0.6, sr => { const a = lowpass(sr, 1300), b = lowpass(sr, 900), p = lowpass(sr, 180); let ph = 0; return t => { const n = nz(); ph += TAU * (46 + 90 * Math.exp(-t / 0.02)) / sr; return Math.tanh(b(a(n)) * Math.exp(-t / 0.055) * 4.2 + Math.sin(ph) * Math.exp(-t / 0.08) * 0.8 + p(n) * Math.exp(-t / 0.15) * 3) * 0.8; }; }],
  dry: [1, 0.07, sr => { const b = bandpass(sr, 3100, 3); return t => b(nz()) * (hit(t, 0, 0.004) + 0.5 * hit(t, 0.022, 0.006)) * 2.2; }],
  magOut: [1, 0.3, sr => { const c = bandpass(sr, 2500, 4), s = bandpass(sr, 1100, 1.2), l = lowpass(sr, 300); return t => { const n = nz(); return c(n) * hit(t, 0, 0.007) * 2.2 + s(n) * Math.sin(Math.min(1, t / 0.2) * Math.PI) * 0.35 + c(n) * hit(t, 0.17, 0.012) * 0.8 + l(n) * hit(t, 0.17, 0.03) * 1.2; }; }],
  magIn: [1, 0.28, sr => { const s = bandpass(sr, 1500, 1.3), c = bandpass(sr, 1900, 3), l = lowpass(sr, 420); return t => { const n = nz(); return s(n) * Math.min(1, t / 0.05) * hit(t, 0.02, 0.05) * 0.8 + c(n) * hit(t, 0.1, 0.013) * 1.8 + l(n) * hit(t, 0.1, 0.028) * 2.6; }; }],
  seat: [1, 0.22, sr => { const c = bandpass(sr, 2700, 5), l = lowpass(sr, 340), m = bandpass(sr, 1250, 4); return t => { const n = nz(); return c(n) * hit(t, 0.004, 0.009) * 2.8 + l(n) * hit(t, 0, 0.03) * 4 + m(n) * hit(t, 0.004, 0.03) * 1.5; }; }],
  rack: [1, 0.26, sr => { const s = bandpass(sr, 2100, 1.4), c = bandpass(sr, 3300, 4); return t => { const n = nz(); return s(n) * Math.sin(Math.min(1, t / 0.15) * Math.PI) * 0.55 + c(n) * hit(t, 0.13, 0.01) * 1.9 + c(n) * hit(t, 0, 0.005) * 0.8; }; }],
  release: [1, 0.2, sr => { const c = bandpass(sr, 2900, 3.4), l = lowpass(sr, 480), r = [1840, 2930, 4410]; return t => { const n = nz(); return c(n) * hit(t, 0, 0.012) * 3 + l(n) * hit(t, 0.002, 0.026) * 3 + r.reduce((s, f) => s + Math.sin(TAU * f * t), 0) * hit(t, 0.002, 0.025) * 0.06; }; }],
  select: [1, 0.06, sr => { const c = bandpass(sr, 3900, 5); return t => c(nz()) * hit(t, 0, 0.005) * 3.4; }],
  cloth: [3, 0.3, sr => { const b = bandpass(sr, rand(700, 1300), 0.8); return t => b(nz()) * Math.pow(Math.sin(Math.min(1, t / 0.3) * Math.PI), 2) * 0.5; }],
  casing: [4, 0.22, () => { const f = rand(4300, 6400), g = rand(0.045, 0.08); return t => { const q = (Math.sin(TAU * f * t) + 0.6 * Math.sin(TAU * f * 1.52 * t)); return q * (hit(t, 0, 0.02) + 0.5 * hit(t, g, 0.016) + 0.3 * hit(t, g * 1.6, 0.012)) * 0.4; }; }],
  boom: [2, 2.1, sr => { const a = lowpass(sr, 2400), b = lowpass(sr, 900), s = lowpass(sr, 130), c = highpass(sr, 1200); let ph = 0; return t => { const n = nz(); ph += TAU * (26 + 58 * Math.exp(-t / 0.16)) / sr; a.set(2400 * Math.exp(-t / 0.35) + 140); return Math.tanh(b(a(n)) * Math.exp(-t / 0.42) * 4.6 + Math.sin(ph) * Math.exp(-t / 0.5) * 1.5 + s(n) * Math.exp(-t / 0.65) * 6 + c(n) * hit(t, 0, 0.012)) * 0.92; }; }],
  whoosh: [2, 0.34, sr => { const b = bandpass(sr, 750, 0.9), h = bandpass(sr, 1700, 1); return t => { const e = Math.pow(Math.sin(Math.min(1, t / 0.3) * Math.PI), 3); return (b(nz()) + 0.5 * h(nz())) * e * 1.1; }; }],
  tick: [1, 0.05, () => t => Math.sin(TAU * 1900 * t) * hit(t, 0, 0.008) * 0.6],
  crit: [1, 0.09, () => t => (Math.sin(TAU * 2600 * t) + 0.6 * Math.sin(TAU * 3900 * t)) * hit(t, 0, 0.018) * 0.45],
  kill: [1, 0.24, () => t => (Math.sin(TAU * 880 * t) * hit(t, 0, 0.045) + Math.sin(TAU * 1320 * t) * hit(t, 0.055, 0.07)) * 0.42],
  zap: [2, 0.36, sr => { let ph = 0; const b = bandpass(sr, 1900, 1.2); return t => { ph += TAU * (900 * Math.exp(-t / 0.06) + 70) / sr; return Math.tanh(Math.sin(ph) * 2) * Math.exp(-t / 0.09) * 0.45 + b(nz()) * Math.exp(-t / 0.04) * 0.7; }; }],
};

export class GameAudio {
  constructor() { this.ctx = null; this.bank = {}; this.last = {}; this.files = {}; this.beat = 0; this.next = 12; }
  async load(on) { try { this.files = JSON.parse(new TextDecoder().decode(await fetchBytes('assets/sounds/sounds.json', on))); } catch (e) { console.error(e); } }
  /** Must be called from a click or key press. */
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = self.AudioContext || self.webkitAudioContext; if (!AC) return;
    try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
    const c = this.ctx, comp = c.createDynamicsCompressor(); comp.threshold.value = -13; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.14;
    this.master = c.createGain(); this.master.gain.value = settings.volume; this.comp = comp; const hp = c.createBiquadFilter(), mid = c.createBiquadFilter(), lp = c.createBiquadFilter(); hp.type = 'highpass'; mid.type = 'peaking'; mid.frequency.value = 1900; mid.Q.value = 0.8; lp.type = 'lowpass'; this.micF = { hp, mid, lp }; this.master.connect(hp); hp.connect(mid); mid.connect(lp); lp.connect(comp); comp.connect(c.destination); this.mic(settings.bodycam);
    // two spaces: open air with a late slap from the walls, and a small room
    const ir = (len, decay, dark, taps) => { const n = Math.floor(len * c.sampleRate), b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch), l = lowpass(c.sampleRate, dark); for (let i = 0; i < n; i++) { const t = i / c.sampleRate; d[i] = l(nz()) * Math.exp(-t / decay) * (t < 0.012 ? t / 0.012 : 1); } for (const [t, g] of taps) { const o = Math.floor((t + ch * 0.004) * c.sampleRate); for (let i = 0; i < 260 && o + i < n; i++) d[o + i] += nz() * g * Math.exp(-i / 60); } } return b; };
    this.out = c.createConvolver(); this.out.buffer = ir(1.5, 0.3, 2100, [[0.11, 0.5], [0.19, 0.35], [0.28, 0.22]]); this.outG = c.createGain(); this.outG.gain.value = 0.5; this.out.connect(this.outG); this.outG.connect(this.master);
    this.room = c.createConvolver(); this.room.buffer = ir(0.6, 0.12, 3800, [[0.014, 0.8], [0.023, 0.6], [0.037, 0.4]]); this.roomG = c.createGain(); this.roomG.gain.value = 0; this.room.connect(this.roomG); this.roomG.connect(this.master);
    this.send = c.createGain(); this.send.connect(this.out); this.send.connect(this.room);
    this._make(); this._unpack();
  }
  /** Turn the recordings into sound, short ones first. The air around you is made to run in a circle. */
  async _unpack() {
    const c = this.ctx, F = this.files, all = Object.entries(F).sort((a, b) => a[1][0].length - b[1][0].length); this.files = {};
    for (const [name, list] of all) for (const s of list) {
      try {
        const raw = atob(s), u = new Uint8Array(raw.length); for (let i = 0; i < u.length; i++) u[i] = raw.charCodeAt(i); const b = await c.decodeAudioData(u.buffer), d = b.getChannelData(0), sr = b.sampleRate, loop = name.startsWith('air');
        // the format puts a little silence in front: cut it, or every hit comes late
        let top = 0, from = 0; for (let i = 0; i < d.length; i++) top = Math.max(top, Math.abs(d[i])); while (from < d.length - 1 && Math.abs(d[from]) < top * 0.03) from++; from = Math.max(0, from - Math.floor(sr * 0.001)); if (loop) from = Math.floor(sr * 0.1);
        const fade = loop ? Math.floor(sr * 1.2) : 0, n = d.length - from - fade - (loop ? Math.floor(sr * 0.1) : 0), o = c.createBuffer(1, n, sr), e = o.getChannelData(0); e.set(d.subarray(from, from + n));
        for (let i = 0; i < fade; i++) { const k = i / fade; e[i] = e[i] * Math.sqrt(k) + d[from + n + i] * Math.sqrt(1 - k); }
        (this.bank[name] ||= []).push(o);
      } catch (e) { console.error(name, e); }
    }
  }
  /** Build the sounds a few at a time so the first frame after the click does not stall. */
  _make() {
    const names = Object.keys(RECIPES), sr = this.ctx.sampleRate; let k = 0, v = 0;
    const work = () => {
      const t0 = performance.now();
      while (k < names.length && performance.now() - t0 < 6) {
        const [n, dur, mk] = RECIPES[names[k]], len = Math.ceil(dur * sr), b = this.ctx.createBuffer(1, len, sr), d = b.getChannelData(0), f = mk(sr), fade = 0.012 * sr;
        for (let i = 0; i < len; i++) d[i] = f(i / sr, i) * Math.min(1, (len - i) / fade);
        (this.bank[names[k]] ||= []).push(b); if (++v >= n) { v = 0; k++; }
      }
      if (k < names.length) setTimeout(work, 0);
    };
    work();
  }
  /** A small microphone under a jacket: no deep bass, no sparkle, and it ducks hard after a shot. */
  mic(on) { if (!this.ctx) return; const { hp, mid, lp } = this.micF, t = this.ctx.currentTime, C = this.comp; for (const [q, v] of [[hp.frequency, on ? 95 : 10], [mid.gain, on ? 4.5 : 0], [lp.frequency, on ? 7200 : 20000], [C.threshold, on ? -25 : -13], [C.ratio, on ? 9 : 5], [C.release, on ? 0.32 : 0.14]]) q.setTargetAtTime(v, t, 0.02); }
  volume(v) { if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03); }
  setIndoor(k) { if (!this.ctx) return; const t = this.ctx.currentTime; this._air(k, t); this.outG.gain.setTargetAtTime(0.5 * (1 - k * 0.8), t, 0.15); this.roomG.gain.setTargetAtTime(0.75 * k, t, 0.15); }
  /** Wind and birds for the map you are on, quieter and duller under a roof. Now and then something far away. Runs four times a second. */
  _air(k, t) {
    const c = this.ctx, name = AIR[map.id], b = this.bank[name]?.[0], p = game.player; if (this.airOn !== name && b) {
      if (this.airS) { const o = this.airS; o.g.gain.setTargetAtTime(0, t, 0.4); o.s.stop(t + 2.5); } const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 9000; g.gain.value = 0; s.buffer = b; s.loop = true; s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * b.duration); this.airS = { s, f, g }; this.airOn = name;
    }
    if (this.airS) { this.airS.g.gain.setTargetAtTime(k ? 0.1 : 0.26, t, 0.5); this.airS.f.frequency.setTargetAtTime(k ? 700 : 9000, t, 0.4); }
    if ((this.next -= 0.25) <= 0 && p) { this.next = rand(7, 22); const a = rand(6.28), d = rand(16, 34), pos = { x: p.pos.x + Math.cos(a) * d, y: p.pos.y + 6, z: p.pos.z + Math.sin(a) * d }, q = Math.random(); if (map.id !== 'grid') this.play(map.id === 'forest' && q < 0.3 ? 'creak' : map.id === 'city' && q < 0.12 ? 'siren' : 'bird', { gain: 0.7, pos, ref: 9, wet: 0.3 }); }
    // your own heart when you are nearly gone
    if (p && !p.dead && p.health < 35 && (this.beat -= 0.25) <= 0) { this.beat = p.health < 15 ? 0.75 : 1; this.play('heart', { gain: 0.35 + 0.5 * (1 - p.health / 35), wet: 0 }); }
  }
  /** What is under somebody's feet, as the name of a footstep. */
  floor(p) {
    const h = game.phys.ray({ x: p.x, y: p.y + 0.35, z: p.z }, DOWN, 0.9, GROUP.sight), o = h?.owner; if (o?.type) return STEPS[STUFF[o.type]] || 'stepConcrete'; const { x, z } = p, y = h ? h.point.y : p.y;
    if (map.id === 'town') return Math.abs(x) < 7.6 || Math.abs(z) < 6.7 ? 'stepConcrete' : y > 0.12 ? 'stepWood' : 'stepGrass';
    if (map.id === 'city') { const near = v => Math.abs(v - Math.round(v / 54) * 54) < 8; return near(x) || near(z) ? 'stepConcrete' : y > 0.6 ? 'stepWood' : 'stepGrass'; }
    if (map.id === 'forest') { const [px, pz, pr] = map.pond; if (x > -8.6 && x < -1.1 && z > 3.1 && z < 4.9 && y > 0.5) return 'stepWood'; if (y < 0.24 && Math.hypot(x - px, (z - pz) * 1.15) < pr * 1.15) return 'stepWater'; if (y > map.h(x, z) + 0.3) return Math.abs(x) < 6 && z < -24 ? 'stepWood' : 'stepConcrete'; return Math.abs(x + Math.sin(z * 0.12) * 5) < 2.2 ? 'stepGravel' : 'stepGrass'; }
    return 'stepConcrete';
  }
  play(name, { gain = 1, rate = 1, pos = null, ref = 7, wet = 0.15, gap = 0, delay = 0 } = {}) {
    const c = this.ctx, list = this.bank[name]; if (!c || !list?.length || c.state !== 'running') return null;
    const now = c.currentTime; if (gap && now - (this.last[name] || -9) < gap) return null; this.last[name] = now;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = pick(list); s.playbackRate.value = rate * lerp(0.5, 1, clamp(game.timeScale, 0, 1)) * rand(0.97, 1.03);
    let out = g, a = gain;
    if (pos && game.player) {
      const p = game.player, dx = pos.x - p.pos.x, dy = pos.y - p.pos.y - 1.5, dz = pos.z - p.pos.z, d = Math.hypot(dx, dy, dz); a *= ref / (ref + d); if (a < 0.004) return null;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600 + 17000 * Math.exp(-d / 38); g.connect(f); out = f; wet = Math.min(0.8, wet + d * 0.006);
      if (c.createStereoPanner) { const pan = c.createStereoPanner(); pan.pan.value = d > 0.5 ? clamp((dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) / d, -1, 1) * 0.85 * clamp(d / 3, 0, 1) : 0; f.connect(pan); out = pan; }
    }
    g.gain.value = a; s.connect(g); out.connect(this.master); if (wet > 0) { const w = c.createGain(); w.gain.value = wet; out.connect(w); w.connect(this.send); }
    s.start(now + delay); return s;
  }
  // -- the calls the rest of the game uses
  shot([name, rate, gain] = ['shot', 1, 0.62]) { this.play(name, { gain, rate, wet: name === 'heavy' ? 0.45 : 0.3 }); }
  npcShot(p, rate = 1) { this.play('shotFar', { gain: 1.1, rate, pos: p, ref: 9, wet: 0.35, gap: 0.02 }); }
  gun(n) { this.play(n, { gain: 0.5, wet: 0.08 }); }
  step(k, kind) { this.play(kind === 'climb' ? 'rustle' : this.floor(game.player.pos), { gain: (kind === 'climb' ? 0.5 : 0.42) * k, wet: 0.1, rate: (kind === 'jump' ? 0.85 : 0.94) * rand(0.95, 1.05) }); if (kind !== 'climb') this.play('rustle', { gain: 0.16 * k, wet: 0.02, delay: 0.05 }); }
  npcStep(p, k) { const f = this.floor(p); this.play(f, { gain: 0.6 * k, pos: p, ref: 3, gap: 0.03, rate: rand(0.86, 1) }); }
  land(k) { this.play('land', { gain: 0.6 * k }); this.play(this.floor(game.player.pos), { gain: 0.6 * k, rate: 0.8 }); }
  slide() { this.play('slide', { gain: 0.5 }); }
  impact(p, kind) { this.play(kind, { gain: kind === 'body' ? 0.75 : 0.5, pos: p, ref: 6, gap: 0.012 }); }
  casing(p) { this.play('casing', { gain: 0.13, pos: p, ref: 3, gap: 0.05 }); }
  explosion(p) { const d = game.player ? game.player.pos.distanceTo(p) : 0; this.play(d > 38 ? 'blastFar' : 'blast', { gain: 1.6, pos: p, ref: 26, wet: 0.45, delay: Math.min(0.5, d / 343) }); }
  pad() { this.play('pad', { gain: 0.5, wet: 0.2 }); }
  hurt() { this.play('hurt', { gain: 0.6, gap: 0.35, wet: 0.05 }); }
  /** Somebody else cries out. */
  pain(p, dead) { this.play(dead ? 'pain' : 'hurt', { gain: 0.8, pos: p, ref: 5, gap: dead ? 0.25 : 0.5, rate: rand(0.92, 1.06) }); }
  /** A loose thing lands or gets knocked. */
  knock(p, k, q) { this.play(q.gun ? 'bounce' : STUFF[q.type] || 'soft', { gain: clamp(k * 1.1, 0.04, 0.9), pos: p, ref: 5, gap: 0.03, rate: rand(0.88, 1.1) * (q.type === 'box' || q.type === 'domino' ? 1.2 : q.type === 'bigball' ? 0.7 : 1) }); }
  fall(p) { this.play('fall', { gain: 0.6, pos: p, ref: 5, gap: 0.05 }); }
  hitmark(crit) { this.play(crit ? 'crit' : 'tick', { gain: 0.4, wet: 0, gap: 0.02 }); }
  ui(n) { this.play(n, { gain: 0.35, wet: 0.02 }); }
  /** A steady hum for the physics gun; pass 0 to stop. */
  hum(level, pitch = 1) {
    const c = this.ctx; if (!c) return;
    if (!this.humG) { if (!level) return; this.humG = c.createGain(); this.humG.gain.value = 0; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; this.humO = [58, 87.4, 116.8].map((q, i) => { const o = c.createOscillator(); o.type = i ? 'sawtooth' : 'sine'; o.frequency.value = q; const g = c.createGain(); g.gain.value = i ? 0.22 : 0.8; o.connect(g); g.connect(f); o.start(); return [o, q]; }); f.connect(this.humG); this.humG.connect(this.master); }
    this.humG.gain.setTargetAtTime(level * 0.16, c.currentTime, 0.05); for (const [o, q] of this.humO) o.frequency.setTargetAtTime(q * pitch, c.currentTime, 0.05);
  }
  /** The whine of the drone's four motors; 0 stops it. */
  motor(level, pitch = 1) {
    const c = this.ctx; if (!c) return;
    if (!this.motG) { if (!level) return; this.motG = c.createGain(); this.motG.gain.value = 0; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 0.6; this.motO = [196, 203, 211, 389, 412].map((q, i) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = q; const g = c.createGain(); g.gain.value = i > 2 ? 0.16 : 0.26; o.connect(g); g.connect(f); o.start(); return [o, q]; }); const n = c.createBufferSource(), nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0), chop = c.createGain(), lfo = c.createOscillator(), nf = c.createBiquadFilter(); for (let i = 0; i < nd.length; i++) nd[i] = nz(); n.buffer = nb; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 2400; nf.Q.value = 0.5; chop.gain.value = 0.45; lfo.type = 'sawtooth'; lfo.frequency.value = 98; const deep = c.createGain(); deep.gain.value = 0.35; lfo.connect(deep); deep.connect(chop.gain); n.connect(nf); nf.connect(chop); chop.connect(this.motG); n.start(); lfo.start(); this.motO.push([lfo, 98]); f.connect(this.motG); this.motG.connect(this.master); }
    this.motG.gain.setTargetAtTime(level * 0.3, c.currentTime, 0.04); for (const [o, q] of this.motO) o.frequency.setTargetAtTime(q * pitch, c.currentTime, 0.06);
  }
  suspend(on) { if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }
}
