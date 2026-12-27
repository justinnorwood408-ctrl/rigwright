// Bob: the only person on the map with something to say. Here is his look, his voice and his
// speech bubbles; ford.js holds the body both of them share, and calls think() below for what Bob does next.
import { THREE, game, settings, clamp, damp, rand, pick, v3, smoothstep, DEG } from './core.js';
import { cloneSkinned } from '../vendor/three.bundle.js';
import { fetchBytes } from './assets.js';

const _a = v3(), _b = v3(), _d = v3(), _p = v3(), $ = id => document.getElementById(id);

export const HAT = 0.088;   // how far above the head joint the cap sits
// ---------------------------------------------------------------- his look
/** Bob's own body: the second person in the file, on the same skeleton as Ford. */
export function bobModel(F) {
  const M = Object.create(F), mats = M.mats = {}; M.scene = F.bobScene; M.shadowOnly = null; M.scene.traverse(o => { if (o.isMesh) mats[o.material.name] = o.material; }); M.hat = hat(); return M;
}
/** A blue cap with a white front and his name on it. */
function hat() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#24446e'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#e7e2d6'; x.beginPath(); x.ellipse(256, 262, 92, 236, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 2; for (let i = 0; i <= 6; i++) { const q = i / 6 * 512; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(q + 3, 0); x.lineTo(q + 3, 256); x.moveTo(q - 3, 0); x.lineTo(q - 3, 256); x.stroke(); } x.setLineDash([]); x.fillStyle = '#b3261e'; x.font = '700 66px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.fillText('BOB', 256, 204); for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},128,.05)`; x.fillRect(Math.random() * 512, Math.random() * 256, 2, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }), m2 = new THREE.MeshStandardMaterial({ color: '#1d3759', roughness: 0.88, side: THREE.DoubleSide }), g = new THREE.Group();
  const dome = new THREE.SphereGeometry(1, 32, 14, -Math.PI, Math.PI * 2, 0, 1.72), P = dome.attributes.position; for (let i = 0; i < P.count; i++) { _a.fromBufferAttribute(P, i); const up = _a.y; _a.set(_a.x * 0.0965, Math.sign(up) * Math.abs(up) ** 0.86 * 0.084, _a.z * 0.1235); if (_a.z > 0 && up > 0) _a.z += 0.007 * up; P.setXYZ(i, _a.x, _a.y, _a.z); } dome.computeVertexNormals(); const U = dome.attributes.uv; for (let i = 0; i < U.count; i++) { const u = U.getX(i); U.setX(i, u + 0.75); } g.add(new THREE.Mesh(dome, m));
  const s = [], idx = [], n = 20; for (let i = 0; i <= n; i++) for (const k of [0, 0.5, 1]) { const a = (i / n - 0.5) * 2.05, X = Math.sin(a) * (0.094 - 0.006 * k), Z = 0.012 + Math.cos(a) * 0.108 + k * 0.074 * Math.cos(a * 0.92) ** 0.7; s.push(X, -0.008 - 0.013 * k - 0.030 * (X / 0.09) ** 2, Z); } for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const q = i * 3 + k; idx.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } const br = new THREE.BufferGeometry(); br.setAttribute('position', new THREE.Float32BufferAttribute(s, 3)); br.setIndex(idx); br.computeVertexNormals(); g.add(new THREE.Mesh(br, m2));
  const bt = new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 6), m2); bt.scale.y = 0.6; bt.position.y = 0.084; g.add(bt); g.traverse(o => { o.castShadow = o.receiveShadow = true; }); return g;
}

// ---------------------------------------------------------------- his voice
/** Recorded lines, spoken from where he stands. Each line is [text, seconds, mood, mp3, swears]. */
export class Voice {
  constructor() { this.lines = {}; this.buf = {}; this.used = {}; this.talking = new Set(); this.box = $('talk'); }
  async load(on) { try { this.lines = JSON.parse(new TextDecoder().decode(await fetchBytes('assets/bob/voice.json', on))); } catch (e) { console.error(e); } }
  /** Get the sounds ready a few at a time once the browser lets the game play sound. */
  start() { const c = game.audio?.ctx; if (!c || this.started) return; this.started = true; const all = Object.keys(this.lines).flatMap(k => this.lines[k].map((l, i) => [k, i])); const next = async () => { const q = all.shift(); if (!q) return; await this._get(q[0], q[1]); setTimeout(next, 15); }; for (let i = 0; i < 2; i++) next(); }
  async _get(k, i) {
    const id = k + i; if (this.buf[id]) return this.buf[id]; const c = game.audio?.ctx, l = this.lines[k]?.[i]; if (!c || !l) return null;
    return (this.buf[id] = (async () => { try { const raw = atob(l[3]), b = new Uint8Array(raw.length); for (let j = 0; j < raw.length; j++) b[j] = raw.charCodeAt(j); const a = await c.decodeAudioData(b.buffer), d = a.getChannelData(0), s = Math.floor(a.sampleRate / 40), e = new Float32Array(Math.ceil(d.length / s)); for (let j = 0; j < e.length; j++) { let q = 0; for (let m = j * s; m < Math.min(d.length, j * s + s); m += 3) q += d[m] * d[m]; e[j] = Math.min(1, Math.sqrt(q / (s / 3)) * 3.4); } return (this.buf[id] = { a, e }); } catch { return null; } })());
  }
  /** n says something of kind k. now: cut off what he was saying. */
  say(n, k, now) {
    if (n.gone || (n.said && !now) || !this.lines[k]) return false; const far = n.pos.distanceTo(game.player.pos); if (far > 45) return false; if (!now && this.talking.size >= 2) return false; const L = this.lines[k], ok = L.map((l, i) => i).filter(i => settings.swear || !L[i][4]), u = (this.used[k] ||= []); let c = ok.filter(i => !u.includes(i)); if (!c.length) { u.length = 0; c = ok; } if (!c.length) return false;
    const i = pick(c); u.push(i); if (u.length > ok.length * 0.7) u.shift(); this.hush(n); const l = L[i], S = n.said = { text: l[0], dur: l[1], t: 0, k, el: this._bubble(l[0], l[2]) }; n.saidT = game.time; this.talking.add(n);
    const b = this.buf[k + i], go = B => { if (B && n.said === S && S.t < 0.4) { S.B = B; this._play(n, S); } }; b?.a ? go(b) : this._get(k, i).then(go); return true;
  }
  _play(n, S) {
    const A = game.audio, c = A?.ctx; if (!c || c.state !== 'running') return; const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner ? c.createStereoPanner() : null, w = c.createGain(); s.buffer = S.B.a; s.playbackRate.value = S.rate = clamp(game.timeScale, 0.45, 1); f.type = 'lowpass'; g.gain.value = 0; w.gain.value = 0.2; s.connect(g); g.connect(f); const out = p ? (f.connect(p), p) : f; out.connect(A.master); out.connect(w); w.connect(A.send); S.s = s; S.g = g; S.f = f; S.p = p; this._place(n, S, true); s.start();
  }
  _place(n, S, now) {
    const p = game.player, h = n.head, dx = h.x - p.pos.x, dy = h.y - p.pos.y - 1.5, dz = h.z - p.pos.z, d = Math.hypot(dx, dy, dz), c = game.audio.ctx, t = c.currentTime, set = (q, v) => (now ? (q.value = v) : q.setTargetAtTime(v, t, 0.05)); set(S.g.gain, 1.25 * 6 / (6 + d)); set(S.f.frequency, 900 + 15000 * Math.exp(-d / 26)); if (S.p) set(S.p.pan, d > 0.5 ? clamp((dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) / d, -1, 1) * 0.8 * clamp(d / 3, 0, 1) : 0);
  }
  hush(n) { const S = n.said; if (!S) return; n.said = null; this.talking.delete(n); try { if (S.g) { S.g.gain.setTargetAtTime(0, game.audio.ctx.currentTime, 0.02); S.s.stop(game.audio.ctx.currentTime + 0.12); } } catch { /* already over */ } S.el?.remove(); }
  clear() { for (const n of [...this.talking]) this.hush(n); }
  _bubble(text, mood) { if (!this.box) return null; const e = document.createElement('p'), b = document.createElement('b'); b.textContent = 'Bob'; e.append(b, text); e.dataset.mood = mood; this.box.append(e); return e; }
  /** Once per picture: the mouth, the sound's place, and the bubble over his head. */
  frame(dt) {
    let low = 0; for (const n of [...this.talking]) {
      const S = n.said; if (!S || n.gone || n.disposed) { this.hush(n); continue; } S.t += dt; if (S.t > S.dur + 0.55) { this.hush(n); continue; }
      const e = S.B ? S.B.e[Math.floor(S.t * 40)] || 0 : S.t < S.dur ? 0.35 + 0.35 * Math.sin(S.t * 21) * Math.sin(S.t * 8.3) : 0; n.mouth = damp(n.mouth || 0, e, 26, dt); if (S.g) this._place(n, S);
      if (!S.el) continue; const cam = game.camera, h = _a.copy(n.head); h.y += n.rag ? 0.25 : 0.36; _d.copy(h).sub(cam.position); const d = _d.length(); _d.normalize(); const ahead = _d.dot(cam.getWorldDirection(_b)); let x = 0, y = 0, on = ahead > 0.25;
      if (on) { if (settings.bodycam) { const q = game.lens.place(_d, cam, _p); x = q.x; y = q.y; } else { _p.copy(h).project(cam); x = _p.x; y = _p.y; } on = Math.abs(x) < 0.94 && Math.abs(y) < 0.9; }
      if (on) { const w = S.el.offsetWidth / innerWidth, X = clamp((x + 1) / 2, w / 2 + 0.01, 0.99 - w / 2); S.el.className = 'over'; S.el.style.transform = `translate(-50%, -100%) translate(${(X * innerWidth).toFixed(1)}px, ${(clamp((1 - y) / 2, 0.12, 0.86) * innerHeight).toFixed(1)}px) scale(${clamp(1.12 - d * 0.014, 0.74, 1.05).toFixed(3)})`; } else { S.el.className = 'line'; S.el.style.transform = `translate(-50%, ${-low * 44}px)`; low++; }
    }
  }
}

// ---------------------------------------------------------------- his mind
const armedPlayer = () => game.weapon.shown < 2 && !game.player.dead;
/** Is the player's gun pointing at him? */
function aimedAt(n, d) { if (!armedPlayer() || d > 38) return false; _d.set(0, 0, -1).applyQuaternion(game.player.aimQ); _b.copy(n.chest).sub(game.player.eyePos(_p)).normalize(); return _d.dot(_b) > Math.cos(Math.atan(0.7 / Math.max(d, 0.5)) + 3 * DEG); }
export const bob = {
  born(n) { n.isBob = true; n.mode = n.kind === 'fight' ? 'fight' : 'calm'; n.nerve = n.kind === 'beg' ? 0 : rand(0.16, 0.42); n.begT = 0; n.lines = 0; n.awayT = 0; n.mouth = 0; n.kneel = 0; n.greetT = -99; n.talkT = game.time + rand(4, 14); n.fists = false; n.punchT = 0; if (n.mode !== 'fight') { n.team = 'neutral'; n.armed = false; } },
  /** Enough: he pulls his own gun, or swings his fists. */
  snap(n, why = 'snap') {
    if (n.dead || n.mode === 'fight' || n.kind === 'beg') return; n.mode = 'fight'; n.team = 'hostile'; n.fists = why !== 'gun' && Math.random() < 0.22; n.armed = !n.fists; n.begging = 0; n.path = null; n.state = 'hunt'; n.stateT = 9; n.target = game.player; n.aware = 0.2; n.seenT = game.time; n.last.copy(game.player.pos); n.drawT = 0.9; n.rig.gunRoot.visible = n.armed && !n.rag; if (n.armed) { n.rig.setGun(n.gunId); game.audio?.play('rack', { gain: 0.6, pos: n.pos, ref: 4 }); } n.markUp?.(); game.voice.say(n, 'snap', true);
  },
  /** He throws the gun away and gives up. */
  quit(n) { if (n.rag || n.dead) return; if (n.armed) n.dropGun(); n.armed = false; n.fists = false; n.team = 'neutral'; n.mode = 'beg'; n.quitOnce = true; n.target = null; n.aim = 0; n.state = 'idle'; n.path = null; n.begT = game.time; n.lines = 0; n.nerve = 0; n.markUp?.(); game.voice.say(n, 'beg', true); },
  scare(n, line, now) { if (n.dead || n.mode === 'fight') return; if (n.mode !== 'beg') { n.mode = 'beg'; n.begT = game.time; n.lines = 0; n.path = null; n.state = 'idle'; n.wish.set(0, 0, 0); } n.awayT = 0; if (line) { if (game.voice.say(n, line, now)) n.lines++; } },
  run(n, from) { n.mode = 'run'; n.begging = 0; n.state = 'flee'; n.fear = rand(6, 9); n.stateT = 0; n.path = null; n.danger = (n.danger || v3()).copy(from); game.voice.say(n, 'run'); },
  alarm(n, by, where, sure) {
    if (n.dead) return; if (n.mode === 'fight') return true; const pl = game.player, near = n.pos.distanceTo(pl.pos);
    if (sure) { if (by === pl && Math.random() < n.nerve * 1.3) { bob.snap(n); return; } bob.scare(n, 'hurt', true); return; }
    if (n.mode === 'beg') { if (near < 26 && Math.random() < 0.55) game.voice.say(n, 'near'); return; } if (n.mode === 'run') { n.fear = Math.max(n.fear, 5); return; } if (near < 13 && n.canSee(pl, true) && Math.random() < 0.6) bob.scare(n, 'beg'); else bob.run(n, where);
  },
  /** Somebody died within sight. */
  witness(n, dead) { if (n.dead || n === dead || n.pos.distanceTo(dead.pos) > 20 || Math.random() < 0.45) return; if (n.mode === 'fight') { if (dead.isBob) game.voice.say(n, 'bobdead'); return; } if (dead.isBob && Math.random() < n.nerve) { bob.snap(n); return; } if (game.voice.say(n, dead.isBob ? 'bobdead' : 'witness') && n.mode === 'calm') { n.mode = 'beg'; n.begT = game.time; n.lines = 0; n.path = null; n.wish.set(0, 0, 0); } },
  /** Seven times a second. Returns true when the shared soldier brain should take over. */
  think(n, dt, pl) {
    const d = n.pos.distanceTo(pl.pos), V = game.voice; n.begging = 0; if (game.opts.aiFrozen) { n.wish.set(0, 0, 0); n.path = null; return false; }
    if (n.mode === 'fight') {
      if (pl.dead && n.target === pl && game.time - (n.wonT || -9) > 6) { n.wonT = game.time; V.say(n, 'won'); } if (n.sees && n.state === 'fight' && game.time > n.talkT) { n.talkT = game.time + rand(5, 11); V.say(n, n.fists ? 'punch' : 'fight'); } if (n.state === 'hunt' && n.was === 'fight') V.say(n, 'lost'); n.was = n.state;
      if (!n.wave && !n.quitOnce && n.health < n.maxHealth * 0.34 && n.health > 0 && !n.rag) { n.quitOnce = true; if (Math.random() < 0.5) { bob.quit(n); return false; } } if (n.fists) { bob.brawl(n, d, pl); return false; } return true;
    }
    const seen = d < 40 && n.canSee(pl, n.mode === 'beg' || d < 10), aimed = seen && aimedAt(n, d);
    if (n.mode === 'calm') {
      if (aimed && d < 22) { n.threat = (n.threat || 0) + dt; if (n.threat > (d < 6 ? 0.3 : 0.7)) { n.threat = 0; if (d > 14 && Math.random() < 0.35) bob.run(n, pl.pos); else bob.scare(n, 'beg', true); return false; } } else n.threat = 0;
      if (seen && d < 8 && !pl.dead && game.time - n.greetT > 40) { n.greetT = game.time; n.waveT = game.time; n.stateT = Math.max(n.stateT, 3); if (n.state === 'walk') { n.state = 'idle'; n.path = null; } V.say(n, 'greet'); n.talkT = game.time + rand(12, 26); } else if (game.time > n.talkT && !n.hero) { n.talkT = game.time + rand(16, 40); if (d < 22) V.say(n, 'mutter'); } n._civ(dt, pl); return false;
    }
    if (n.mode === 'run') { n._civ(dt, pl); if (n.fear <= 0 || n.state === 'idle') { n.mode = 'calm'; n.state = 'idle'; n.stateT = rand(1, 3); } else if (d < 7 && aimed) bob.scare(n, 'beg', true); return false; }
    // begging: face the gun, hands up, and after a while on his knees
    n.begging = 1; n.wish.set(0, 0, 0); n.path = null; n.lookPoint(pl.eyePos(_a)); n.face = Math.atan2(pl.pos.x - n.pos.x, pl.pos.z - n.pos.z); if (game.time - n.begT > 3.2 + (n.id % 5) * 0.8) n.kneeling = true; if (d < 2 && !n.kneeling && !pl.dead) n.wish.set(n.pos.x - pl.pos.x, 0, n.pos.z - pl.pos.z).normalize().multiplyScalar(1.1);
    if (pl.dead) { bob.calm(n); return false; } if (aimed && !n.said && game.time - (n.saidT || -9) > (n.saidGap ||= rand(3.4, 5.6))) { n.saidGap = 0; if (V.say(n, 'beg')) n.lines++; if (n.lines >= 3 && Math.random() < n.nerve) { bob.snap(n); return false; } }
    if (aimed) n.awayT = 0; else { n.awayT += dt; if (n.awayT > 1 && n.awayT < 2.6 && n.nerve && d < 12 && !n.tried && n.lines > 0) { n.tried = true; if (Math.random() < n.nerve) { bob.snap(n, 'gun'); return false; } } if (n.awayT > 3.4) { V.say(n, 'spared', true); n.tried = false; bob.calm(n, pl.pos); } } return false;
  },
  /** Up again and off, away from you. */
  calm(n, from) { n.mode = 'calm'; n.kneeling = false; n.state = 'idle'; n.stateT = 1.6; n.greetT = game.time; n.talkT = game.time + rand(14, 30); if (from) { let best = null, bs = -1; for (let i = 0; i < 6; i++) { const p = game.npcs.nav.random(n.pos.x, n.pos.z, 20); if (p && p.distanceTo(from) > bs) { bs = p.distanceTo(from); best = p; } } if (best && n.goTo(best, 2)) { n.state = 'walk'; n.stateT = 14; } } },
  /** No gun: run up and swing. */
  brawl(n, d, pl) { n.target = pl.dead || game.opts.ignorePlayer ? null : pl; if (!n.target) { n.wish.set(0, 0, 0); n.path = null; n.state = 'idle'; return; } n.state = 'fight'; n.sees = n.canSee(pl, true) > 0; n.seenT = game.time; if (d > 1.25) { if (!n.path || n.goal.distanceTo(pl.pos) > 1.2) n.goTo(pl.pos.clone(), 4.9); } else { n.path = null; n.wish.set(0, 0, 0); if (n.punchT <= 0 && !n.rag && n.up <= 0) { n.punchT = 0.75; n.swing = 1 - (n.swing || 0); n.landed = false; game.audio?.play('swing', { gain: 0.5, pos: n.pos, ref: 3 }); } } },
  step(n, dt) {
    if (n.punchT > 0) { n.punchT -= dt; if (!n.landed && n.punchT < 0.5) { n.landed = true; const p = game.player; if (n.pos.distanceTo(p.pos) < 1.7 && !p.dead) { p.damage(rand(9, 14), n.pos, 'melee'); p.impulse(_a.copy(p.pos).sub(n.pos).setY(0).normalize().multiplyScalar(2.6)); game.audio?.play('smack', { gain: 0.8 }); } } } if (n.drawT > 0) n.drawT -= dt; if (n.mode !== 'beg') n.kneeling = false;
    if (n.mode === 'fight' && n.reloadT > 2.2 && !n.told) { n.told = true; if (Math.random() < 0.6) game.voice.say(n, 'reload'); } else if (n.reloadT <= 0) n.told = false;
  },
  hurt(n) { if (n.mode === 'fight' && !n.dead && game.time - (n.owT || -9) > 2.5) { n.owT = game.time; game.voice.say(n, 'fhurt', true); } },
  died(n, o) { game.voice.hush(n); if (n.hat) n.hat.visible = !n.cut.has('burst') && !n.cut.has(1) && n.hat.visible; if (o.part !== 'head' && o.kind !== 'blast' && Math.random() < 0.55) setTimeout(() => { if (!n.gone && !n.cut.has(1) && !n.cut.has('burst')) game.voice.say(n, 'dying', true); }, 350); },
};
