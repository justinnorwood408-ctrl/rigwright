// The knife takedown: crouch behind someone, press V, and watch it from outside.
import { THREE } from '../vendor/three.bundle.js';
import { game, settings, v3, clamp, lerp, damp, rand, smoothstep, wrapAngle, DEG } from './core.js';
import { fetchBytes } from './assets.js';
import { GROUP } from './physics.js';
import { Ford } from './ford.js';
import { BEND } from './lens.js';

const _a = v3(), _b = v3(), _c = v3(), _d = v3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), UP = v3(0, 1, 0), bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export async function loadKnife(on, small) {
  const im = async (n, srgb) => { const o = await createImageBitmap(new Blob([await fetchBytes('assets/knife/' + n + '.webp', on)], { type: 'image/webp' }), small ? { resizeWidth: 512, resizeHeight: 512, resizeQuality: 'high' } : {}), t = new THREE.Texture(o); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const [j, map, normalMap, rm] = await Promise.all([fetchBytes('assets/knife/model.json', on), im('map', true), im('normal'), im('rm')]), D = JSON.parse(new TextDecoder().decode(j)), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(new Int16Array(bytes(D.p).buffer), x => x * D.k), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(D.nn).buffer), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(bytes(D.uv).buffer), 2, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(D.i).buffer), 1));
  // blood creeps up the blade: uRed is how far, from the point back
  const m = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1 }), red = { value: 0 }; m.color.setScalar(1.7); m.onBeforeCompile = s => { s.uniforms.uRed = red; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vK; uniform float uRed;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nfloat rd = uRed * smoothstep(0.1, 0.13, vK.y + 0.012 * sin(vK.z * 420.0) + 0.006 * sin(vK.z * 1130.0 + vK.y * 90.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.004, 0.006), rd); roughnessFactor = mix(roughnessFactor, 0.16, rd); metalnessFactor *= 1.0 - rd;'); };
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.frustumCulled = false; mesh.visible = false; mesh.red = red; return mesh;
}

// ---------------------------------------------------------------- the moves
// Everything is told in the victim's own space: x to his left, y up, z ahead of him.
const GAP = 0.3, TWIST = -0.5, TIP = 0.239, STAB1 = 0.86, STAB2 = 1.74, LET = 2.22, BACK = 3.0, END = 3.55, REACH = 1.75;
// the knife hand: when, where the grip is, where the blade points, where the fingers point, where the palm faces, how it gets there
const K = [
  [0, [-0.36, 0.98, -0.3], [0.1, 0.1, 1], [0, -0.75, 0.66], [1, 0.1, 0]],
  [0.42, [-0.34, 1.02, -0.34], [0.35, 0.15, 0.9], [0.1, -0.7, 0.7], [1, 0.2, 0]],
  [0.68, [-0.46, 1.05, -0.36], [0.72, 0.1, 0.62], [0.2, -0.62, 0.75], [0.9, 0.4, 0]],
  [STAB1, [-0.275, 1.1, -0.1], [0.84, 0.08, 0.5], [0.35, -0.6, 0.72], [0.8, 0.5, 0], 'hit'],
  [1.06, [-0.268, 1.105, -0.095], [0.84, 0.13, 0.5], [0.35, -0.6, 0.72], [0.8, 0.5, 0]],
  [1.2, [-0.43, 1.12, -0.26], [0.8, 0.1, 0.58], [0.3, -0.5, 0.8], [0.85, 0.4, 0]],
  [1.5, [-0.3, 1.86, -0.07], [0.42, -0.85, 0.22], [0.2, 0.35, 0.9], [0.95, 0.1, -0.2]],
  [1.6, [-0.31, 1.89, -0.09], [0.42, -0.85, 0.22], [0.2, 0.35, 0.9], [0.95, 0.1, -0.2]],
  [STAB2, [-0.148, 1.585, 0], [0.32, -0.92, 0.18], [0.3, 0.05, 0.95], [0.95, 0.1, -0.3], 'hit'],
  [2.02, [-0.146, 1.572, 0], [0.3, -0.92, 0.2], [0.3, 0.05, 0.95], [0.95, 0.1, -0.3]],
  [LET, [-0.3, 1.78, -0.1], [0.42, -0.85, 0.3], [0.2, 0.25, 0.95], [0.95, 0.1, -0.2]],
  [2.75, [-0.42, 1.02, -0.52], [0.1, -0.8, 0.6], [0, -0.6, 0.8], [1, 0.1, 0]],
  [END, [-0.42, 0.98, -0.56], [0.1, -0.75, 0.65], [0, -0.7, 0.7], [1, 0.1, 0]],
].map(([t, p, b, f, n, how]) => ({ t, p: v3(...p), b: v3(...b).normalize(), f: v3(...f).normalize(), n: v3(...n).normalize(), how }));

export class Takedown {
  constructor(scene, knife) { this.scene = scene; this.knife = knife; scene.add(knife); this.on = false; this.t = 0; this.near = null; this.lookT = 0; this.from = v3(); this.fq = new THREE.Quaternion(); this.f = v3(); this.V = v3(); this.grip = v3(); this.blade = v3(); this.hf = v3(); this.hn = v3(); }
  /** How fast time runs: it drags as the blade goes in. */
  get slow() { const t = this.t; return !this.on ? 1 : (t > STAB1 - 0.06 && t < STAB1 + 0.16) || (t > STAB2 - 0.08 && t < STAB2 + 0.24) ? 0.38 : 1; }

  /** Someone right in front of you with his back turned, while you are crouching. */
  find() {
    const p = game.player, w = game.weapon; if (this.on || p.dead || !p.crouching || p.sliding || !p.grounded || p.noclip || p.mantle || game.moves?.busy || game.heavy?.flying || w.state === 'throw') return null; let best = null, bd = REACH; const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    for (const n of game.npcs.list) {
      if (n.dead || n.gone || n.rag || n.up > 0 || n.hero || n.kind === 'me' || !n.grounded || Math.abs(n.pos.y - p.pos.y) > 0.5) continue; const dx = n.pos.x - p.pos.x, dz = n.pos.z - p.pos.z, d = Math.hypot(dx, dz); if (d > bd || d < 0.05) continue;
      if ((dx * fx + dz * fz) / d < 0.62 || (dx * Math.sin(n.yaw) + dz * Math.cos(n.yaw)) / d < 0.35) continue; if (!game.phys.clear(_a.copy(p.pos).setY(p.pos.y + 0.9), _b.copy(n.pos).setY(n.pos.y + 0.9), GROUP.staticOnly)) continue; bd = d; best = n;
    } return best;
  }
  tryStart() { const n = this.find(); if (!n) return false; this.start(n); return true; }

  start(n) {
    const p = game.player, mgr = game.npcs, cam = game.camera; game.tools?.drop(); if (game.deathcam.me && !game.deathcam.me.disposed) game.deathcam.me.dispose(); mgr.list = mgr.list.filter(q => !q.disposed);
    this.on = true; this.t = 0; this.did = 0; this.n = n; this.near = null; this.yaw = n.yaw; this.V.copy(n.pos); this.p0 = p.pos.clone(); this.y0 = p.yaw; this.pitch = p.pitch; this.from.copy(cam.position); this.fq.copy(cam.quaternion); this.dripT = 0; this.knife.red.value = 0;
    n.tk = this; n.held = false; n.path = null; n.wish.set(0, 0, 0); n.vel.set(0, 0, 0); n.crouch = 0; n.begging = n.kneeling = false; n.aim = 0; n.prev.copy(n.pos); n.prevYaw = n.yaw; game.voice?.hush(n);
    const f = this.me = new Ford(mgr, 'me', p.pos, p.yaw + Math.PI, game.weapon.id); mgr.list.push(f); f.armed = false; f.rig.gunRoot.visible = false; f.rig.setLod(0); f.lowMat = mgr.me.mats.low; f.fadeDir = 0; f.set.k.value = 3; f.crouch = f.rig.crouch = 1; f.solid(false); f.tk = this; f.rig.root.visible = false;
    p.vel.set(0, 0, 0); p.col.setEnabled(false); this._side(); document.body.classList.add('cine'); game.audio?.play('cloth', { gain: 0.7 }); game.audio?.play('raise', { gain: 0.5, delay: 0.12 });
  }
  /** Put everything back; also when a map change or a restart cuts it short. */
  stop() {
    if (!this.on) return; this.on = false; document.body.classList.remove('cine'); const p = game.player, n = this.n; if (n) { n.tk = null; } if (this.me && !this.me.disposed) { this.me.tk = null; this.me.dispose(); } game.npcs.list = game.npcs.list.filter(q => q !== this.me); this.me = this.n = null; this.knife.visible = false; p.col.setEnabled(true); if (game.lens) game.lens.fresh = true;
  }
  _side() {
    const o = v3().copy(this.V).setY(this.V.y + 1.35), room = a => { let m = 9; for (const s of [-0.3, 0, 0.3]) { _b.set(Math.sin(a + s), 0.1, Math.cos(a + s)).normalize(); const h = game.phys.ray(o, _b, 2.6, GROUP.staticOnly); m = Math.min(m, h ? h.t : 2.6); } return m; }; let best = -9;
    for (const a of [-62, -80, -40, -100, 62, 80, 40, 100, -130, 130, 0]) { const s = Math.min(2.2, room(this.yaw + a * DEG)) + (a < 0 ? 0.35 : 0) - Math.abs(Math.abs(a) - 62) * 0.004; if (s > best) { best = s; this.cy = this.yaw + a * DEG; this.spin = a < 0 ? 0.13 : -0.13; } } this.r = 2.05; this.el = 6 * DEG; this.f.copy(o);
  }

  /** Where things are: victim space to the world, and turns likewise. */
  out(p, o) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return o.set(p.x * c + p.z * s + this.V.x, p.y + this.V.y, p.z * c - p.x * s + this.V.z); }
  turn(d, o) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return o.set(d.x * c + d.z * s, d.y, d.z * c - d.x * s); }

  // ---------------------------------------------------------------- game time
  step(dt) {
    if (!this.on) return; const t = this.t += dt, p = game.player, n = this.n, me = this.me; if (!n || n.gone || n.disposed || me.disposed || (this.did < 4 && (n.dead || n.rag))) return this.stop();   // something else got him first
    // you: step up close, then back off once he drops
    const k = smoothstep(t, 0, 0.4), b = smoothstep(t, LET + 0.05, 2.8), at = this.out(_c.set(0.07, 0, -GAP - 0.35 * b), v3()); me.prev.copy(me.pos); me.prevYaw = me.yaw; _a.lerpVectors(this.p0, at, k); const g = game.phys.ray(_b.copy(_a).setY(this.p0.y + 0.6), _d.set(0, -1, 0), 1.2, GROUP.ground); me.vel.copy(_a).sub(me.pos).setY(0).divideScalar(dt); me.speedNow = Math.min(3, me.vel.length()); me.pos.copy(_a); if (g) me.pos.y = g.point.y; const face = this.yaw + TWIST * smoothstep(t, 0.1, 0.4) * (1 - smoothstep(t, LET, BACK)); me.yaw = this.y0 + Math.PI + wrapAngle(face - this.y0 - Math.PI) * k; me.crouch = t < 0.2 || t > BACK ? 1 : 0; me.grounded = true; me.painT = 0;
    p.pos.copy(me.pos); p.prev.copy(me.pos); p.vel.set(0, 0, 0); p.yaw = this.y0 + wrapAngle(this.yaw - this.y0 - Math.PI) * k; p.pitch = lerp(this.pitch, -0.5, k); p.body.setTranslation({ x: p.pos.x, y: p.pos.y + p.height / 2, z: p.pos.z }, true);
    if (this.did < 1 && t > 0.3) { this.did = 1; game.audio?.play('body', { gain: 0.35, pos: this.V, rate: 1.4 }); n.rig.flinch({ x: 0, y: 0, z: -1 }, 1.2, true); }
    if (this.did < 2 && t >= STAB1) { this.did = 2; this._stab(_a.set(-0.165, 1.105, -0.035), 'spine2', false); }
    if (this.did < 3 && t >= STAB2) { this.did = 3; this._stab(_a.set(-0.1, 1.47, 0.025), 'chest', true); }
    if (this.did < 4 && t >= LET) { this.did = 4; this._drop(); }
    if (this.did >= 2 && t < BACK && (this.dripT -= dt) < 0 && game.fx.gore.on) { this.dripT = rand(0.05, 0.16); game.fx.gore.drip(_a.copy(this.knife.position).addScaledVector(this.blade, TIP), rand(0.03, 0.07)); }
    if (t >= END) this.stop();
  }
  _stab(p, bone, deep) {
    const n = this.n, at = this.out(p, v3()), d = this.turn(this._key(this.t).b, v3()).normalize(), G = game.fx.gore; this.knife.red.value = deep ? 1 : 0.75; game.audio?.play('smack', { gain: 0.45, pos: at, rate: 0.8 }); game.audio?.play('squelch', { gain: deep ? 1 : 0.8, pos: at, ref: 6 }); game.audio?.pain(at, deep); this.shake = deep ? 1 : 0.7; n.rig.flinch(n.toBody(d, _d), deep ? 1.6 : 2.4, false);
    if (!G.on) { game.fx.hitFord(at, d, deep); return; } G.wound(n, at, bone, deep ? 0.2 : 0.15); const F = G.flesh(n, true), r = G.toRest(n, at, bone); F.ball(r, 0.022, 0.5, null, 2.4); F.run(r, deep ? 9 : 5); F.tex.needsUpdate = true; const o = _b.copy(d).negate().clone(); G.spray(at, o, deep ? 1.1 : 0.7); G.throwDrops(at, o, deep ? 9 : 5, 0.8, deep ? 4 : 2.6, 0.7, 0.22);
    if (deep) G.squirt(n, bone, { point: at, dir: d, vital: { squirt: 0.9, vessel: 'main' } }); this.wound = { at, d };
  }
  /** Let go of him. */
  _drop() {
    const n = this.n, p = game.player, at = this.out(_a.set(-0.1, 1.47, 0.02), v3()), d = this.turn(_b.set(0.15, -0.1, 1), v3()).normalize(); n.tk = null; const G = game.fx.gore; if (G.on) G.throwDrops(at, _d.set(-d.x * 0.3, 0.8, -d.z * 0.3), 8, 1, 3.5, 0.8, 0.24);
    if (!n.dead) n.hurt(999, { dir: d, point: at, part: 'chest', bone: 'chest', force: 26, kind: 'knife', by: p }); game.audio?.play('squelch', { gain: 0.5, pos: at });
  }

  // ---------------------------------------------------------------- once per picture
  _key(t) {
    let i = 0; while (i < K.length - 2 && t >= K[i + 1].t) i++; const A = K[i], B = K[i + 1], u = clamp((t - A.t) / (B.t - A.t), 0, 1), s = B.how ? u * u * u : u * u * (3 - 2 * u), o = this.key ||= { p: v3(), b: v3(), f: v3(), n: v3() };
    o.p.lerpVectors(A.p, B.p, s); o.f.lerpVectors(A.f, B.f, s).normalize(); o.n.lerpVectors(A.n, B.n, s).normalize(); _q.setFromUnitVectors(A.b, B.b); _q2.identity().slerp(_q, s); o.b.copy(A.b).applyQuaternion(_q2); return o;
  }
  /** Bend one arm of a body from where it hangs (w = 0) to a grip in the world (w = 1). */
  _arm(n, k, w, wrist, pole, f, nn, curl, thumb) {
    const R = n.rig, P = R.P, iq = _q.copy(R.root.quaternion).invert(), q0 = R.R['wrist' + k].clone(), t = wrist.clone().sub(R.root.position).applyQuaternion(iq), S = P['shoulder' + k], A = R.M.arm[k]; t.lerpVectors(P['wrist' + k], t, w); const L = (A.l1 + A.l2) * 0.992, d = t.distanceTo(S); if (d > L) t.sub(S).multiplyScalar(L / d).add(S);
    const ff = f.clone().applyQuaternion(iq).normalize(), n2 = nn.clone().applyQuaternion(iq).normalize(); R._reach(k, t, pole, ff, n2); if (w < 1) { R.R['wrist' + k].slerpQuaternions(q0, R.R['wrist' + k].clone(), w); R._armBones(k); } if (w > 0.4) R._fingers(k, curl, undefined, thumb); return R;
  }
  /** Called by each of the two bodies right after it has been posed. */
  pose(n) {
    const t = this.t; if (n === this.me) this._mine(n, t); else this._his(n, t);
  }
  _his(n, t) {
    const w = smoothstep(t, 0.42, 0.72) * (1 - smoothstep(t, STAB2 + 0.05, LET)), tw = Math.sin(t * 34) * 0.012 * (t > STAB1 ? 1 : 0.4); if (w <= 0) return; const me = this.me.rig, fore = v3().copy(me.P.wristL).lerp(me.P.elbowL, 0.3).applyQuaternion(me.root.quaternion).add(me.root.position);
    this._arm(n, 'L', w, _a.copy(fore).add(this.turn(_b.set(0.05, -0.075 + tw, 0.07), _d)), _c.set(0.75, -0.6, 0.35), this.turn(_b.set(-0.35, 0.8, -0.35), v3()), this.turn(_b.set(-0.2, -0.1, -1), v3()), 0.75, 0.6);
    if (!n.armed) this._arm(n, 'R', w, _a.copy(fore).add(this.turn(_b.set(-0.1, -0.09 - tw, 0.075), _d)), _c.set(-0.75, -0.6, 0.35), this.turn(_b.set(0.45, 0.75, -0.25), v3()), this.turn(_b.set(0.1, -0.1, -1), v3()), 0.75, 0.6);
  }
  _mine(n, t) {
    // left hand over his mouth, pulling his head back
    const v = this.n.rig, w = smoothstep(t, 0.12, 0.38) * (1 - smoothstep(t, LET - 0.05, LET + 0.35)); if (w > 0) {
      const hq = v3(0.012, -0.012, 0.142); if (this.did < 4) hq.applyQuaternion(v.R.head).add(v.P.head).applyQuaternion(v.root.quaternion).add(v.root.position); else hq.copy(this.mouth); (this.mouth ||= v3()).copy(hq);
      this._arm(n, 'L', w, hq.add(this.turn(_b.set(0.07, -0.02, 0.005), _d)), _c.set(0.9, -0.5, 0.25), this.turn(_b.set(-0.97, 0.04, -0.22), v3()), this.turn(_b.set(-0.22, 0, -0.97), v3()), 0.32, 0.35);
    }
    const k = this._key(t), g = this.out(k.p, this.grip), f = this.turn(k.f, this.hf), nn = this.turn(k.n, this.hn).addScaledVector(f, -this.hn.dot(f)).normalize(), b = this.turn(k.b, this.blade).normalize(), iw = smoothstep(t, 0, 0.3);
    this._arm(n, 'R', iw, _a.copy(g).addScaledVector(f, -0.085).addScaledVector(nn, -0.026), _c.set(-0.85, -0.5, -0.35), f, nn, 1.05, 0.75);
    // the knife sits in the hand as it really ended up
    const R = n.rig; _q.copy(R.root.quaternion); const wr = _a.copy(R.P.wristR).applyQuaternion(_q).add(R.root.position); _b.copy(wr).addScaledVector(f, 0.085).addScaledVector(nn, 0.026); this.knife.position.copy(_b); const x = _d.crossVectors(b, _c.copy(nn)).normalize(); _c.crossVectors(x, b).normalize(); _m.makeBasis(x, b, _c); this.knife.quaternion.setFromRotationMatrix(_m); this.knife.visible = R.root.visible && t > 0.1 && t < END - 0.12;
  }
  /** The camera, after the player's own has been placed. */
  frame(dt) {
    if (!this.on) { this.offer(dt); return; } const cam = game.camera, w = game.weapon, t = this.t; w.root.visible = false; w.flash.visible = false; const k = smoothstep(t, 0, 0.38) * (1 - smoothstep(t, BACK, END)), push = smoothstep(t, STAB2 - 0.3, STAB2 + 0.1) * (1 - smoothstep(t, LET, LET + 0.6)), down = smoothstep(t, LET, LET + 0.7); this.me.rig.root.visible = t > 0.16 && t < END - 0.16;
    this.cy += this.spin * dt * (1 + push); this.f.x = damp(this.f.x, this.V.x, 6, dt); this.f.z = damp(this.f.z, this.V.z, 6, dt); this.f.y = damp(this.f.y, this.V.y + 1.32 + 0.1 * push - 0.45 * down, 5, dt); const el = this.el + 0.1 * down, far = (2.0 - 0.5 * push + 0.35 * down) * (cam.aspect < 1 ? 1.4 : 1);
    _b.set(Math.sin(this.cy) * Math.cos(el), Math.sin(el), Math.cos(this.cy) * Math.cos(el)); let max = far; _d.crossVectors(_b, UP).normalize(); for (const s of [0, -0.12, 0.12]) { const h = game.phys.ray(this.f, _a.copy(_b).addScaledVector(_d, s).normalize(), far + 0.3, GROUP.staticOnly); if (h) max = Math.min(max, Math.max(0.5, h.t - 0.3)); } this.r = max < this.r ? max : damp(this.r, max, 4, dt);
    const pos = _a.copy(this.f).addScaledVector(_b, this.r); _m.lookAt(pos, this.f, UP); _q.setFromRotationMatrix(_m); if (t > BACK) { this.from.copy(cam.position); this.fq.copy(cam.quaternion); } cam.position.lerpVectors(this.from, pos, k); cam.quaternion.slerpQuaternions(this.fq, _q, k); this.shake = Math.max(0, (this.shake || 0) - dt * 3.2); const s = 0.016 * this.shake + 0.0016; cam.rotateZ(Math.sin(t * 37) * s + Math.sin(t * 1.3) * 0.006); cam.rotateX(Math.sin(t * 29 + 1) * s);
    cam.fov = lerp(cam.fov, 2 * Math.atan(Math.tan(23 * DEG) * (settings.bodycam ? 1 + BEND : 1)) / DEG, k); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  /** Is there anybody to offer it on? Looked up a few times a second. */
  offer(dt) { if (this.on) return null; if ((this.lookT -= dt) <= 0) { this.lookT = 0.08; this.near = this.find(); } return this.near; }
}
