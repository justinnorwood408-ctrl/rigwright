// Speakers that play songs. Put a song file in assets/songs and add a line to songs.json; F on a speaker turns it on and off, J opens the list. "loop": [from, to] repeats only that part.
import { THREE, game, settings, v3, clamp, lerp, damp } from './core.js';
import { fetchBytes } from './assets.js';
import { GROUP } from './physics.js';

const _a = v3(), _b = v3(), _d = v3(), _c = new THREE.Color();

export class Music {
  constructor() { this.songs = null; this.bufs = {}; this.near = null; this.nearT = 0; this.on = new Map(); this.level = 0; }
  async list() { try { return this.songs ||= JSON.parse(new TextDecoder().decode(await fetchBytes('assets/songs/songs.json'))); } catch (e) { console.error(e); return []; } }
  /** Fetch and unpack a song once, the first time a speaker needs it. */
  song(i) { return this.bufs[i] ||= (async () => { const s = (await this.list())[i], c = game.audio?.ctx; if (!s || !c) throw new Error('no song'); return c.decodeAudioData((await fetchBytes('assets/songs/' + s.file)).slice().buffer); })().catch(e => { delete this.bufs[i]; throw e; }); }

  /** A speaker that has just been put down starts by itself. */
  added(p) { p.hits = 0; this.play(p, this.last || 0); }
  async play(p, i) {
    this.stop(p); p.track = i; p.want = true; const c = game.audio?.ctx; if (!c) return; const key = p.key = {}; let buf; try { buf = await this.song(i); } catch { p.want = false; return; } if (p.key !== key || !p.want || p.gone) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), pan = c.createStereoPanner?.(), an = c.createAnalyser(), w = c.createGain(); s.buffer = buf; s.loop = true; const L = this.songs[i].loop || [0, buf.duration]; s.loopStart = L[0]; s.loopEnd = L[1]; f.type = 'lowpass'; f.frequency.value = 16000; g.gain.value = 0; an.fftSize = 512; an.smoothingTimeConstant = 0.5; s.connect(an); s.connect(f); f.connect(g); const out = pan || g; if (pan) g.connect(pan); out.connect(game.audio.master); w.gain.value = 0.1; out.connect(w); w.connect(game.audio.send);
    let at = 0; for (const o of this.on.values()) if (o.i === i) { at = o.at; break; }   // several speakers with the same song keep in time
    s.start(0, at); this.on.set(p, { i, L, s, f, g, pan, an, w, at, data: new Uint8Array(an.frequencyBinCount), wall: 0, block: 0, beat: 0, tick: 0 });
  }
  stop(p) { p.want = false; p.key = null; const o = this.on.get(p); if (!o) return; this.on.delete(p); p.thump = 0; p.settled = false; if (!p.gone) { p.set.mesh.setColorAt(p.i, _c.setRGB(0, 0, 0)); p.set.mesh.instanceColor.needsUpdate = true; } try { o.s.stop(); } catch { /* already over */ } o.s.disconnect(); o.g.disconnect(); o.pan?.disconnect(); o.w.disconnect(); }
  /** Bullets break it in the end; F gets it going again. */
  hit(p, point) { if (!p.want) return; if (point) game.fx.burst(point.clone(), _a.set(0, 1, 0).clone(), 6, [1, 0.7, 0.3], { life: 0.35, size: 0.02, v0: 1, v1: 5, grav: 12 }); if (++p.hits >= 8) { p.hits = 0; this.stop(p); game.audio?.play('dry', { gain: 0.9, pos: p.p1 }); game.fx.puff(p.p1, [0.25, 0.25, 0.27], 14, 0.3); } }
  /** F while looking at a speaker. */
  use() { const p = this.near; if (!p || p.gone) return false; p.hits = 0; if (p.want) this.stop(p); else this.play(p, p.track || 0); game.audio?.ui('toggle'); return true; }
  label() { const p = this.near; if (!p) return ''; const s = this.songs?.[p.track || 0]; return (p.want ? 'Turn off' : 'Play music') + (s ? ' · ' + s.name + (s.by ? ' – ' + s.by : '') : ''); }
  /** From the list: play this one, or -1 for off. New speakers start with the song picked last. */
  choose(i) { const p = this.menu; if (!p || p.gone) return; p.hits = 0; if (i < 0) this.stop(p); else { this.last = i; this.play(p, i); } }

  /** Once per picture. rdt: real seconds. */
  frame(rdt) {
    const pl = game.player, S = game.props.sets.speaker.items; if ((this.nearT -= rdt) <= 0) { this.nearT = 0.12; this.near = null; if (S.length && !pl.dead) { let bd = 0.86; pl.forward(_d); pl.eyePos(_a); for (const p of S) { _b.copy(p.p1).sub(_a); const l = _b.length(), k = _b.dot(_d) / l; if (l < 3 && k > bd) { bd = k; this.near = p; } } } }
    if (!this.on.size) return; const c = game.audio.ctx, t = c.currentTime, rate = lerp(0.5, 1, clamp(game.timeScale, 0, 1)), run = c.state === 'running', share = 1 / Math.sqrt(this.on.size);
    for (const [p, o] of this.on) {
      if (p.gone) { this.stop(p); continue; } if (run) { o.at += rdt * o.s.playbackRate.value; if (o.at >= o.L[1]) o.at = o.L[0] + (o.at - o.L[1]) % (o.L[1] - o.L[0]); } o.s.playbackRate.setTargetAtTime(rate, t, 0.05);
      const dx = p.p1.x - pl.pos.x, dy = p.p1.y - pl.pos.y - 1.5, dz = p.p1.z - pl.pos.z, d = Math.hypot(dx, dy, dz); if ((o.tick -= rdt) <= 0) { o.tick = 0.15; o.block = d > 1.2 && !game.phys.clear(_a.copy(p.p1).setY(p.p1.y + 0.3), pl.eyePos(_b), GROUP.staticOnly) ? 1 : 0; } o.wall = damp(o.wall, o.block, 6, rdt);
      o.g.gain.setTargetAtTime(1.5 * settings.music * 5 / (5 + d) * lerp(1, 0.55, o.wall) * lerp(1, share, 0.6), t, 0.05); o.f.frequency.setTargetAtTime(lerp(700 + 15500 * Math.exp(-d / 45), 420, o.wall), t, 0.05); o.w.gain.setTargetAtTime(Math.min(0.5, 0.08 + d * 0.008), t, 0.1);
      if (o.pan) o.pan.pan.setTargetAtTime(clamp((dx * Math.cos(pl.yaw) - dz * Math.sin(pl.yaw)) / (d || 1), -1, 1) * 0.8 * clamp(d / 3, 0, 1), t, 0.04);
      o.an.getByteFrequencyData(o.data); const b = (o.data[0] + o.data[1] + o.data[2]) / 765; o.beat = damp(o.beat, b, 3, rdt); p.thump = damp(p.thump || 0, clamp((b - o.beat) * 3, 0, 1), 30, rdt); p.settled = false; o.hue = ((o.hue || 0.83) + rdt * (0.03 + p.thump * 0.25)) % 1; p.set.mesh.setColorAt(p.i, _c.setRGB(0.35 + 0.35 * b + p.thump * 1.3, o.hue, (o.hue + 0.66) % 1)); p.set.mesh.instanceColor.needsUpdate = true;
    }
  }
}
