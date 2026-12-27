// Moves that use your whole body: the flying drop kick, vaulting over low things, and running up, along and off walls, and swinging from bars. Your own legs and hands are drawn for them.
import { THREE, game, v3, clamp, lerp, damp, rand, smoothstep, wrapAngle } from './core.js';
import { GROUP } from './physics.js';
import { Rig } from './rig.js';
import { input } from './input.js';
import { onBar } from './bars.js';

const _a = v3(), _b = v3(), _c = v3(), _d = v3(), _q = new THREE.Quaternion(), DOWN = v3(0, -1, 0), UP = v3(0, 1, 0);
// legs, seen from the eyes: hips (up, forward), ankles (up, forward), feet apart, foot turn, hip turn, knees up or sideways
const LEGS = {
  stand: [-0.86, -0.04, -1.5, 0.02, 0.1, 0, 0], tuck: [-0.66, 0.02, -0.6, 0.36, 0.12, -0.8, -0.7], kick: [-0.5, 0.06, -0.15, 0.84, 0.065, -1.4, -1.2], hit: [-0.48, 0, -0.17, 0.66, 0.07, -1.35, -1.1],
  fall: [-0.6, 0.2, -0.42, 0.86, 0.17, -1.2, -1], down: [-0.36, 0.3, -0.33, 0.98, 0.18, -0.9, -1.1], rise: [-0.8, 0.05, -1.05, 0.34, 0.16, -0.1, -0.4],
};

export class Moves {
  constructor(scene) {
    this.kick = null; this.vault = null; this.tic = null; this.run = null; this.swing = null; this.fly = null; this.near = null; this.lastBar = { b: null, t: 0 }; this.arm = 0; this.want = 0; this.wall = { n: v3(), d: 0, up: 0, along: 0, off: 0, t: 0 }; this.flow = 0; this.fast = 0; this.grip = {}; this.ank = { L: v3(0.1, -1.4, 0), R: v3(-0.1, -1.4, 0) }; this.cool = 0; this.slowT = 0; this.off = { y: 0, f: 0, p: 0, r: 0 }; this.flying = []; this.L = [...LEGS.stand]; this.side = 0; this.vis = 0;
    const r = this.rig = new Rig(game.npcs.me); this.show = { value: new THREE.Vector3() }; const mat = game.npcs.me.mats.suit.clone(); mat.side = THREE.DoubleSide;
    mat.onBeforeCompile = s => { s.uniforms.uShow = this.show; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRest; flat varying float vR; varying float vYr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = aRest.w; vYr = aRest.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uShow; flat varying float vR; varying float vYr;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat sh = vR > 5.5 ? uShow.x : vR > 3.5 ? uShow.z : vR > 1.5 ? uShow.y : vR > 0.5 ? 0.0 : vYr < 1.0 ? uShow.x : 0.0; if (sh < 0.5) discard;').replace('#include <color_fragment>', '#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb *= 0.5;'); };
    mat.customProgramCacheKey = () => 'ownbody'; r.lods.flat().forEach(m => { m.visible = m.name === 'me_body'; m.material = mat; m.castShadow = false; }); r.gunRoot.visible = false; scene.add(r.root); r.root.visible = false;
  }
  get busy() { return !!(this.kick || this.vault || this.run || this.swing); }
  /** Hands on the wall: no room for a gun. */
  get hands() { return !!this.run || !!this.swing || !!this.near || !!(this.fly && this.fly.t < 0.5) || !!(this.tic && this.tic.t < 0.25); }
  get slow() { return this.slowT > 0 ? 0.26 : 1; }
  stop() { if (this.vault) game.player.col.setCollisionGroups(GROUP.player); this.kick = this.vault = this.tic = this.run = this.swing = this.fly = this.near = null; this.arm = 0; this.want = this.flow = this.fast = 0; this.grip = {}; this._fresh(); this.slowT = 0; this.flying.length = 0; Object.assign(this.off, { y: 0, f: 0, p: 0, r: 0 }); this.vis = 0; if (this.rig) this.rig.root.visible = false; }

  // ---------------------------------------------------------------- the drop kick
  /** The person in front of you a kick would reach, and how far off they are. */
  _target(d) {
    const p = game.player; let best = null, bs = 0; for (const n of game.npcs.list) { if (n.gone || n.dead || n.kind === 'me') continue; const c = n.rag ? n.rag.center : n.pos, x = c.x - p.pos.x, z = c.z - p.pos.z, l = Math.hypot(x, z) || 0.01; if (l > 6 || Math.abs((n.rag ? c.y - 0.6 : c.y) - p.pos.y) > 1.9) continue; const k = (x * d.x + z * d.z) / l; if (k < (l < 1.6 ? 0.45 : 0.72)) continue; const s = k - l * 0.05; if (!best || s > bs) { bs = s; best = { n, l }; } } return best;
  }
  /** V while moving or in the air, or standing with somebody a few steps ahead. Pressed a little too early it is remembered and starts as soon as it can. Returns true when V is dealt with. */
  tryKick() {
    const p = game.player, w = game.weapon; if (p.dead || p.noclip) return false; if (this.run) this._leave(); this.swing = null; const d = v3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)), sp = Math.hypot(p.vel.x, p.vel.z), ax = input.axis(), aimed = this._target(d);
    if (!(p.sprinting || p.sliding || !p.grounded || this.busy || p.mantle || sp > 1 || ax.x || ax.z || (aimed && aimed.l > 1.7))) return false; if (this.busy || this.cool > 0 || p.mantle || w.state === 'throw') { if (!(this.kick && this.kick.s === 'fly')) this.want = 0.9; return true; }
    this.want = 0; if (aimed) { const c = aimed.n.rag ? aimed.n.rag.center : aimed.n.pos; d.set(c.x - p.pos.x, 0, c.z - p.pos.z).normalize(); }
    game.tools?.drop(); input.aim = false; p.sliding = false; p.crouching = false; if (p.height < 1.6 && p._fits(p.pos, 1.8)) p.setHeight(1.8); p.vel.y = p.grounded ? 3.5 : Math.max(p.vel.y, 1.9); p.grounded = false; this.kick = { d, to: aimed?.n, v: Math.max(clamp(sp + 2.2, 8.4, 11.5), aimed ? clamp((aimed.l - 0.8) / 0.4, 0, 12.5) : 0), t: 0, s: 'fly', hit: new Set(), n: 0 }; this.L = [...LEGS.stand]; this.vis = 1; game.audio?.step(0.9, 'jump'); game.audio?.play('whoosh', { gain: 0.8, rate: 0.75, delay: 0.08 }); return true;
  }
  _go(s) { this.kick.s = s; this.kick.t = 0; }
  _kickStep(dt) {
    const p = game.player, K = this.kick; K.t += dt; const g = 19 * game.opts.gravity;
    if (K.s === 'fly') {
      const T = K.to; if (T && !T.gone && !K.hit.has(T)) { const c = T.rag ? T.rag.center : T.pos; _c.set(c.x - p.pos.x, 0, c.z - p.pos.z); const l = _c.length(); if (l > 0.4 && l < 7 && _c.dot(K.d) > 0) { _c.divideScalar(l); const a = wrapAngle(Math.atan2(_c.x, _c.z) - Math.atan2(K.d.x, K.d.z)), b = Math.atan2(K.d.x, K.d.z) + clamp(a, -7 * dt, 7 * dt); K.d.set(Math.sin(b), 0, Math.cos(b)); } }
      p.vel.x = K.d.x * K.v; p.vel.z = K.d.z * K.v; p.vel.y -= g * 0.72 * dt; const was = p.grounded; p._move(dt); if (K.t > 0.1) this._feet(K); if (K.s === 'fly' && ((p.grounded && K.t > 0.16) || K.t > 1.1)) { this._go('fall'); K.miss = true; } void was;
    } else if (K.s === 'fall') { p.vel.x = damp(p.vel.x, 0, K.miss ? 4 : 6, dt); p.vel.z = damp(p.vel.z, 0, K.miss ? 4 : 6, dt); p.vel.y = Math.max(p.vel.y - g * dt, -24); p._move(dt); if (p.grounded && K.t > 0.16) { this._go('down'); p.shake(0.42); game.audio?.fall(p.pos); p.dip.kick(-0.9); game.fx.puff?.(_a.copy(p.pos).setY(p.pos.y + 0.1), [0.75, 0.75, 0.75], 10, 0.5); } else if (K.t > 2.2) this._go('rise'); }
    else { p.vel.x = damp(p.vel.x, 0, 9, dt); p.vel.z = damp(p.vel.z, 0, 9, dt); p.vel.y = p.grounded ? -1.5 : Math.max(p.vel.y - g * dt, -30); p._move(dt); if (K.s === 'down' && K.t > (K.miss ? 0.34 : 0.2)) this._go('rise'); else if (K.s === 'rise' && K.t > 0.46) { this.kick = null; this.cool = 0.08; } }
  }
  /** What the soles meet. */
  _feet(K) {
    const p = game.player, at = _d.copy(p.pos).addScaledVector(K.d, 0.55).setY(p.pos.y + 1.15).clone(); let any = false;
    for (const n of [...game.npcs.list]) {
      if (n.gone || K.hit.has(n) || n.kind === 'me' || K.hit.size > 2) continue; const c = n.rag ? n.rag.center : _a.set(n.pos.x, n.pos.y + 1.05, n.pos.z), dx = c.x - p.pos.x, dz = c.z - p.pos.z, f = dx * K.d.x + dz * K.d.z, s = Math.abs(dx * K.d.z - dz * K.d.x); const mine = n === K.to; if (f < (mine ? -0.55 : -0.1) || f > (mine ? 1.5 : 1.28) || s > (mine ? 1.2 : 0.62) || Math.abs(c.y - at.y) > (mine ? 1.45 : 1.15)) continue;
      K.hit.add(n); any = true; const was = n.dead, dir = v3(K.d.x, 0.1, K.d.z).normalize(), pt = v3(c.x - K.d.x * 0.14, clamp(at.y, c.y - 0.1, c.y + 0.3), c.z - K.d.z * 0.14); if (!n.dead) n.hurt(68, { dir, point: pt, part: 'chest', bone: 'chest', force: 60, kind: 'melee', by: p }); if (n.gone) continue; if (!n.rag) n.knock({ dir, force: 60, point: pt });
      const pw = K.v * 0.74 + 1.4; n.rag?.impulseAll(q => _b.set(K.d.x * pw, 2.7 + (q.y - c.y) * 1.3, K.d.z * pw).clone()); if (n.rag) this.flying.push({ n, t: 0, v: pw, d: K.d.clone() }); if (!was) game.ui?.hitmark(n.dead, false); if (game.fx.gore.on) game.fx.gore.spray(pt, dir, 0.7);
    }
    if (!any) { let h = null; for (const y of [1, 0.6, 0.25]) if ((h = game.phys.ray(_a.copy(p.pos).setY(p.pos.y + y), K.d, 1.05, GROUP.sight))) break; const b = h?.collider.parent(); if (h) { any = true; const pt = h.point.clone(), nr = h.normal.clone(), m = b?.isDynamic() ? b.mass() : 0; if (m) { const j = Math.min(m, 90) * 9.5; b.applyImpulseAtPoint({ x: K.d.x * j, y: j * 0.22, z: K.d.z * j }, pt, true); h.owner?.onHit?.({ point: pt, normal: nr }, K.d, 260, p); } game.fx.burst(pt, nr, 12, [0.8, 0.82, 0.86], { life: 0.5, size: 0.03, v0: 1, v1: 4, grav: 13, shape: 2, spin: 12 }); } }
    if (any) { const live = K.hit.size > 0; this.slowT = live ? 0.3 : 0.06; p.shake(live ? 0.62 : 0.4); p.punch.x.kick(-0.9); game.audio?.play('smack', { gain: 1, rate: 0.72 }); game.audio?.play('body', { gain: 0.8, pos: at, ref: 6 }); game.noise?.(p.pos, 12, p); p.vel.x = -K.d.x * 1.3; p.vel.z = -K.d.z * 1.3; p.vel.y = 1.6; this._go('fall'); }
  }
  /** People in flight: a wall in the way hurts. */
  _victims(dt) {
    for (let i = this.flying.length - 1; i >= 0; i--) { const f = this.flying[i], n = f.n; f.t += dt; if (f.t > 1.6 || n.gone || !n.rag) { this.flying.splice(i, 1); continue; } const v = n.rag.bodies.chest.body.linvel(), s = Math.hypot(v.x, v.z);
      if (f.t > 0.05 && f.v > 5 && s < f.v * 0.55) { const c = n.rag.bodies.chest.p1, h = game.phys.ray(_a.copy(c).addScaledVector(f.d, -0.2), f.d, 0.95, GROUP.staticOnly); if (h && Math.abs(h.normal.y) < 0.5) { const pt = h.point.clone(), nr = h.normal.clone(), G = game.fx.gore, was = n.dead; if (G.on) { G.stain(pt, nr, rand(0.9, 1.4), 0, h.owner); G.throwDrops(_b.copy(pt).addScaledVector(nr, 0.1).clone(), nr, 8, 1, 4, 0.9, 0.24); G.spray(pt, nr, 1.6); } if (!n.dead) n.hurt(14 + f.v * 4.5, { dir: f.d, point: c.clone(), part: 'chest', bone: 'chest', force: 0, kind: 'crush', by: game.player }); if (!was) game.ui?.hitmark(n.dead, false); game.audio?.play('body', { gain: 1, pos: pt, ref: 8 }); game.audio?.play('smack', { gain: 0.8, rate: 0.6, pos: pt, ref: 8 }); game.player.shake(0.2); this.flying.splice(i, 1); continue; } }
      f.v = Math.max(s, f.v - 9 * dt); }
  }

  // ---------------------------------------------------------------- vaulting
  /** Something low and thin in the way: go over it without slowing down. */
  tryVault() {
    const p = game.player, P = game.phys, sp = Math.hypot(p.vel.x, p.vel.z); if (this.busy || p.mantle || p.dead) return false; const d = v3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)), reach = 0.75 + sp * 0.17; let hit = null, nr = null;
    for (const h of [0.3, 0.55, 0.85]) { const r = P.ray(_a.set(p.pos.x, p.pos.y + h, p.pos.z), d, reach, GROUP.sight); if (r && Math.abs(r.normal.y) < 0.35) { hit = r.point.clone(); nr = r.normal.clone(); break; } } if (!hit || nr.dot(d) > -0.55) return false;
    const base = p.pos.y, t = P.ray(_a.set(hit.x + d.x * 0.12, base + 1.75, hit.z + d.z * 0.12), DOWN, 1.5, GROUP.sight); if (!t || t.normal.y < 0.8 || t.t < 0.02) return false; const top = t.point.y, h = top - base; if (h < 0.42 || h > 1.32) return false;
    let far = 0, land = 0; for (let k = 0.3; k <= 1.75; k += 0.15) { const r = P.ray(_a.set(hit.x + d.x * k, top + 0.45, hit.z + d.z * k), DOWN, 3.4, GROUP.sight); if (r && r.t < 0.02) return false; if (!r || r.point.y < top - 0.32) { far = k; land = r ? r.point.y : top - 1.2; break; } if (r.point.y > top + 0.3) return false; } if (!far) return false;
    const to = v3(hit.x + d.x * (far + 0.42), Math.max(land, top - 1.5) + 0.03, hit.z + d.z * (far + 0.42)); for (const q of [0.25, 0.75, 1.15]) if (!P.clear(_a.set(p.pos.x, top + q, p.pos.z), _b.set(to.x, top + q, to.z), GROUP.sight)) return false; if (!p._fits(to, 1.8)) return false;
    const from = p.pos.clone(), dist = Math.hypot(to.x - from.x, to.z - from.z), keep = Math.max(sp, 4.6); this.vault = { from, to, t: 0, dur: clamp(dist / keep, 0.36, 0.95), peak: top - 0.3, top, d, keep, plant: v3(hit.x + d.x * 0.13 - d.z * -0.3, top, hit.z + d.z * 0.13 - d.x * 0.3) }; p.sliding = false; p.crouching = false; if (p.height < 1.6) p.setHeight(1.8); p.col.setCollisionGroups(0); this.L = [...LEGS.stand]; this.vis = 1; game.tools?.drop();
    game.audio?.step(0.8, 'climb'); game.audio?.play('whoosh', { gain: 0.35, rate: 0.85, delay: 0.1 }); p.rig.jolt(0.25); return true;
  }
  _vaultStep(dt) {
    const p = game.player, V = this.vault; V.t = Math.min(1, V.t + dt / V.dur); const t = V.t, up = Math.max(V.peak, V.from.y, V.to.y), k = 0.45; p.pos.x = lerp(V.from.x, V.to.x, t); p.pos.z = lerp(V.from.z, V.to.z, t); p.pos.y = t < k ? lerp(V.from.y, up, Math.sin(t / k * Math.PI / 2)) : lerp(up, V.to.y, 1 - Math.cos((t - k) / (1 - k) * Math.PI / 2)); p.grounded = false;
    p.body.setNextKinematicTranslation({ x: p.pos.x, y: p.pos.y + p.height / 2, z: p.pos.z }); if (t >= 1) { this.vault = null; this.cool = 0.1; p.col.setCollisionGroups(GROUP.player); p.vel.set(V.d.x * V.keep, 0, V.d.z * V.keep); p.grounded = true; p.jumpBuf = 0; p.airT = 0; p.dip.kick(-0.55); game.audio?.land(0.45); }
  }

  // ---------------------------------------------------------------- walls: up them, along them and off them
  /** The wall within arm's reach: how near, which way it faces, a point on it. */
  _wall() {
    const p = game.player, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), sp = Math.hypot(p.vel.x, p.vel.z); let hit = null;
    for (const [x, z] of [[fx, fz], [-fz, fx], [fz, -fx], [fx - fz, fz + fx], [fx + fz, fz - fx], [-fx, -fz], ...(sp > 1 ? [[p.vel.x, p.vel.z]] : [])]) { const l = Math.hypot(x, z); _d.set(x / l, 0, z / l); const r = game.phys.ray(_a.copy(p.pos).setY(p.pos.y + 0.45), _d, 0.95, GROUP.sight); if (!r || Math.abs(r.normal.y) > 0.3 || r.collider.parent()?.isDynamic()) continue; const n = r.normal.clone().setY(0).normalize(), t = -r.t * _d.dot(n); if (hit && t >= hit.t - 0.02) continue; hit = { t, n, at: r.point.clone() }; }
    return hit;
  }
  /** Is there still wall there, at this height above your feet? */
  _on(n, y) { const p = game.player, r = game.phys.ray(_a.copy(p.pos).setY(p.pos.y + y), _d.copy(n).negate(), 0.95, GROUP.sight); return r && r.normal.dot(n) > 0.8 ? r : null; }
  _fresh() { const W = this.wall; W.n.set(0, 0, 0); W.up = W.along = W.off = 0; }
  /** Remember which wall this is. The same one gives you one climb, one run and one kick until you touch the ground or another wall. */
  _same(h) { const W = this.wall, d = h.n.dot(h.at); if (W.n.dot(h.n) < 0.9 || Math.abs(d - W.d) > 0.5) { W.up = W.along = W.off = 0; W.n.copy(h.n); W.d = d; } return W; }
  _touch(at, n, k = 1, hand = false) {
    if (hand) { game.audio?.play('smack', { gain: 0.16 * k, rate: rand(1.35, 1.6) }); game.audio?.play('rustle', { gain: 0.2 * k, wet: 0.02 }); } else { game.audio?.step(0.85 * k, 'climb'); game.audio?.step(0.8 * k); }
    game.fx.burst(at, n, hand ? 3 : 6, [0.8, 0.82, 0.86], { life: 0.4, size: hand ? 0.014 : 0.024, v0: 0.4, v1: hand ? 1.2 : 2.2, grav: 9, shape: 2, spin: 12 });
  }
  /** Space in the air beside a wall, pressed, or still held from the jump. Facing it and pushing forward: climb. Running past it: run along it. Otherwise, or pressed again: kick off. */
  tryTic(pressed = true) {
    const p = game.player; if (this.run || this.busy || p.mantle || p.dead || this.wall.t > 0) return false; const h = this._wall(); if (!h) return false; const W = this._same(h), n = h.n, ax = input.axis(), fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), face = -(fx * n.x + fz * n.z), side = Math.sign(n.x * -fz + n.z * fx) || 1, k = p.vel.x * n.x + p.vel.z * n.z, tx = p.vel.x - n.x * k, tz = p.vel.z - n.z * k, along = Math.hypot(tx, tz);
    if (!pressed && W.off) return false; const away = ax.x * side > 0.4;
    if (ax.z > 0.3 && face > 0.6 && !W.up && p.vel.y < (pressed ? 6 : 3.2)) { W.up = 1; return this._start({ kind: 'up', n: n.clone(), at: h.at, side, t: 0, dur: 0.86, v: Math.max(4.3 + 0.16 * Math.min(this.fast, 9), p.vel.y), more: true }); }
    if (ax.z > 0.3 && face < 0.72 && along > 3.6 && !away && !W.along && fx * tx + fz * tz > 0) { W.along = 1; const s = clamp(Math.max(along, this.fast * 0.97) + 0.35, 6.4, 10.8); p.vel.y = clamp(p.vel.y, 1.2, 3) + 0.9; return this._start({ kind: 'along', n: n.clone(), at: h.at, side, t: 0, dur: 1.3, dir: v3(tx / along, 0, tz / along), v: s }); }
    if (!pressed || W.off || p.vel.y > 4.4 || (W.up && face > 0.6 && ax.z > 0.3)) return false; this._off(n, h.at, side, face); return true;
  }
  _start(R) {
    const p = game.player; this.run = R; this.tic = null; this.grip = {}; R.foot = 0; R.ph = 0; p.sliding = false; p.crouching = false; if (p.height < 1.6 && p._fits(p.pos, 1.8)) p.setHeight(1.8); p.grounded = false; this.flow = Math.min(2.6, this.flow + 0.45);
    game.tools?.drop(); input.aim = false; p.dip.kick(-0.35); game.audio?.play('whoosh', { gain: 0.26, rate: 0.95 }); for (const k of ['L', 'R']) this.ank[k].set(k === 'L' ? 0.1 : -0.1, -1.35, 0.1); return true;
  }
  _leave(t = 0.12) { const p = game.player; this.run = null; this.wall.t = t; p.airT = 1; }
  /** Push off with a foot and the hands. You go out from the wall, or where you look when that is away from it, and you keep the speed you had and a little more. */
  _off(n, at, side, face) {
    const p = game.player, W = this.wall, R = this.run, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), k = p.vel.x * n.x + p.vel.z * n.z, tx = p.vel.x - n.x * k, tz = p.vel.z - n.z * k, out = R?.kind === 'along' ? 5 : 5.4; this.flow = Math.min(2.6, this.flow + 0.55);
    let x = tx * 1.05 + n.x * out, z = tz * 1.05 + n.z * out; const s = Math.min(Math.hypot(x, z), 12.5), o = fx * n.x + fz * n.z; if (o > 0.25) { const w = clamp((o - 0.25) * 1.6, 0, 1); x = lerp(x, fx * s, w); z = lerp(z, fz * s, w); const l = Math.hypot(x, z) || 1, m = Math.max(l, s * 0.94); x *= m / l; z *= m / l; }
    p.vel.set(x, 7.4, z); W.off = 1; W.t = 0.16; const plane = n.dot(at), hold = {}, foot = p.pos.clone(); foot.addScaledVector(n, plane - n.dot(foot) + 0.1); foot.y += 0.42;
    const eye = _c.copy(p.pos).setY(p.pos.y + p.eye), lx = fz, lz = -fx; for (const q of face > 0.55 ? ['L', 'R'] : Math.abs(face) <= 0.55 ? [side > 0 ? 'L' : 'R'] : []) { const g = q === 'L' ? 1 : -1, w = eye.clone(); if (face > 0.55) w.x += lx * 0.22 * g, w.z += lz * 0.22 * g; else w.x += fx * 0.62, w.z += fz * 0.62; w.y -= 0.16; w.addScaledVector(n, plane - n.dot(w)); hold[q] = w; }
    this.tic = { t: 0, side: Math.abs(face) > 0.55 ? 0 : side, n: n.clone(), hold, foot, leg: side > 0 ? 'L' : 'R' }; this.run = null; this.cool = Math.min(this.cool, 0); p.sliding = false; p.grounded = false; p.airT = 1; p.dip.kick(-0.6); p.rig.jolt(0.22); this._touch(foot, n, 1.15); game.audio?.play('whoosh', { gain: 0.36, rate: 1.05, delay: 0.03 }); game.noise?.(p.pos, 9, p);
  }
  _runStep(dt) {
    const p = game.player, R = this.run, W = this.wall, n = R.n, ax = input.axis(), g = 17 * game.opts.gravity, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), face = -(fx * n.x + fz * n.z), side = Math.sign(n.x * -fz + n.z * fx) || 1; R.t += dt; p.jumpBuf -= dt; p.grounded = false; p.airT = 1;
    const h = this._on(n, 0.9) || this._on(n, 0.3); if (h) { R.at.copy(h.point); W.d = n.dot(h.point); }
    if (R.kind === 'up') {
      // two quick steps and as many hand holds as it takes; a second push of Space goes a bit higher
      if (p.jumpBuf > 0 && (ax.z <= 0.3 || face < 0.3) && h) { p.jumpBuf = 0; this._off(n, R.at, side, face); return; }
      if (p.jumpBuf > 0 && R.more && R.t > 0.14) { p.jumpBuf = 0; R.more = false; R.dur += 0.24; R.v += 1; this._touch(R.at, n, 1); p.dip.kick(-0.25); }
      const u = R.t / R.dur; if (u >= 1 || !h || ax.z <= 0.3 || face < 0.2) { p.vel.y = Math.min(p.vel.y, h ? 0.6 : 3.4); this._leave(); return; }
      const pull = 0.86 + 0.14 * Math.cos(R.ph * 2); p.vel.set(-n.x * 1.4 + n.z * ax.x * 1.3, R.v * (1 - u * u * 0.94) * pull, -n.z * 1.4 - n.x * ax.x * 1.3); p._move(dt); const up = (p.pos.y - p.prev.y) / dt; R.ph += Math.max(0, up) * dt * Math.PI / 0.62;
      if (up < 0.2 && R.t > 0.1 && u < 0.8) { p.vel.y = 0; this._leave(); return; }
      if (R.t > 0.1) { const keep = Math.min(this.fast, 5); p._tryMantle(); if (p.mantle) { p.keep = keep; this.run = null; this.flow = Math.min(2.6, this.flow + 0.3); return; } }
    } else {
      if (p.jumpBuf > 0 && h) { p.jumpBuf = 0; this._off(n, R.at, side, face); return; }
      if (R.t > R.dur || !h || ax.z <= 0.3 || ax.x * side > 0.6) { p.vel.set(R.dir.x * R.v + (h ? n.x * 0.8 : 0), Math.min(p.vel.y, 1.5), R.dir.z * R.v + (h ? n.z * 0.8 : 0)); this._leave(); return; }
      // a flat arc: up a little, then slowly down; walls that bend a bit are followed
      if (h.normal) { const m = _c.set(h.normal.x, 0, h.normal.z).normalize(); if (m.dot(n) < 0.999) { n.copy(m); W.n.copy(m); R.dir.addScaledVector(m, -R.dir.dot(m)).normalize(); } }
      const vy = p.vel.y - g * (R.t < 0.75 ? 0.27 : 0.5) * dt; R.v = Math.max(R.v - 0.6 * dt, 6); p.vel.set(R.dir.x * R.v - n.x * 1.2, vy, R.dir.z * R.v - n.z * 1.2); p._move(dt); p.vel.y = Math.min(vy, p.vel.y); R.ph += R.v * dt * Math.PI / 1.5;
      const got = ((p.pos.x - p.prev.x) * R.dir.x + (p.pos.z - p.prev.z) * R.dir.z) / dt; if (p.grounded) { p.vel.set(R.dir.x * R.v, -1, R.dir.z * R.v); this._leave(); p.airT = 0; return; } if (got < R.v * 0.45 && R.t > 0.05) { this._leave(0.03); return; }
    }
    const f = Math.floor(R.ph / Math.PI + 0.5); if (f !== R.foot) { R.foot = f; const at = _b.copy(p.pos).setY(p.pos.y + 0.3); at.addScaledVector(n, W.d - n.dot(at)); this._touch(at.clone(), n, R.kind === 'up' ? 0.8 : 0.95); game.noise?.(p.pos, 9, p); p.dip.kick(-0.12); }
  }

  // ---------------------------------------------------------------- swinging from bars
  _eye(out = v3()) { const p = game.player; return out.copy(p.pos).setY(p.pos.y + p.eye); }
  /** In the air: hands go out to a bar that is coming, and close round it when it is there. */
  tryBar() {
    const p = game.player, B = game.world.bars?.list; this.near = null; if (!B?.length || this.busy || p.mantle || p.dead || p.noclip || p.crouching) return false; const e = this._eye(_c), v = p.vel; let best = null, bl = 9;
    for (const b of B) { if (Math.abs(b.c.x - e.x) + Math.abs(b.c.z - e.z) > 7 || (b === this.lastBar.b && this.lastBar.t > 0)) continue; const c = onBar(b, e, _b), x = c.x - e.x, y = c.y - e.y, z = c.z - e.z, l = Math.hypot(x, y, z), go = x * v.x + z * v.z; if (y > -0.2 && y < 1.2 && l < 1.12 && (go > 0 || l < 0.85)) { if (l < bl) { bl = l; best = b; } } else if (go > 0) { const k = 0.24; if (Math.hypot(x - v.x * k, y - v.y * k + 8.5 * k * k, z - v.z * k) < 1.05) this.near = b; } }
    if (!best) return false; this._grab(best); return true;
  }
  _grab(b) {
    const p = game.player, e = this._eye(v3()), c = onBar(b, e), sp = Math.hypot(p.vel.x, p.vel.z), d = v3(-b.side.z, 0, b.side.x), look = -Math.sin(p.yaw) * d.x - Math.cos(p.yaw) * d.z, by = p.vel.x * d.x + p.vel.z * d.z; if ((Math.abs(by) > 1.5 ? by : look) < 0) d.negate();
    const f = (e.x - c.x) * d.x + (e.z - c.z) * d.z, lat = _a.set(e.x - c.x, 0, e.z - c.z).dot(b.side), y = Math.max(0.2, c.y - e.y); this.swing = { b, c, d, th: clamp(Math.atan2(f, y), -1.05, 0.5), r: clamp(Math.hypot(f, c.y - e.y), 0.4, 1.15), lat, t: 0, w: clamp(sp / 1.9, 0.6, 3.4), v: sp, thru: input.axis().z > 0.3 && sp > 2.5, go: false, off: e.clone() };
    const S = this.swing; S.off.sub(this._hang(S)); this.fly = this.near = this.tic = null; this.lastBar.b = b; this.lastBar.t = 0.7; this._fresh(); this.flow = Math.min(2.6, this.flow + 0.25); game.tools?.drop(); input.aim = false; p.sliding = false; p.crouching = false; if (p.height < 1.6 && p._fits(p.pos, 1.8)) p.setHeight(1.8); p.jumpBuf = 0;
    p.dip.kick(-0.3); p.rig.jolt(0.2); game.audio?.play('smack', { gain: 0.34, rate: 1.15 }); game.audio?.play('rustle', { gain: 0.45, wet: 0.02 }); game.noise?.(p.pos, 7, p);
  }
  /** Where your eyes are at this point of the swing. */
  _hang(S, out = v3()) { return out.copy(S.c).addScaledVector(S.b.side, S.lat).addScaledVector(S.d, Math.sin(S.th) * S.r).setY(S.c.y - Math.cos(S.th) * S.r); }
  _swingStep(dt) {
    const p = game.player, S = this.swing, ax = input.axis(), g = 17 * game.opts.gravity; S.t += dt; p.jumpBuf -= dt; p.grounded = false; p.airT = 1; if (S.thru && ax.z <= 0.3) { S.thru = false; S.w = Math.min(S.w, 3.4); }
    if (p.crouching) { p.crouching = false; this.swing = null; this.lastBar.t = 0.6; p.vel.set(S.d.x * S.w * 0.8, 0, S.d.z * S.w * 0.8); return; }
    if (p.jumpBuf > 0) { p.jumpBuf = 0; S.go = true; game.audio?.play('rustle', { gain: 0.3, wet: 0.02 }); }
    const look = -Math.sin(p.yaw) * S.d.x - Math.cos(p.yaw) * S.d.z; if (!S.thru && look < -0.35) { S.d.negate(); S.th = -S.th; S.w = -S.w; }
    if (S.thru || S.go) S.w = damp(S.w, 9.2, S.thru ? 12 : 7, dt); else { S.w += (-g / 1.75 * Math.sin(S.th) - 0.35 * S.w + (ax.z > 0.3 ? Math.sign(S.w || 1) * 3 : 0)) * dt; if (Math.abs(S.th) > 0.95 && S.th * S.w > 0) S.w *= 1 - Math.min(1, 14 * dt); }
    S.th += S.w * dt; S.r = damp(S.r, 0.68, 20, dt); S.lat = damp(S.lat, 0, 4, dt); S.off.multiplyScalar(Math.exp(-16 * dt)); const was = this._eye(_a).clone(), e = this._hang(S).add(S.off);
    if (!game.phys.clear(was, e, GROUP.sight) || !game.phys.clear(_a.copy(was).setY(was.y - 1.1), _b.copy(e).setY(e.y - 1.1), GROUP.sight)) { this.swing = null; p.vel.set(0, 0, 0); return; }
    p.pos.set(e.x, e.y - p.eye, e.z); p.vel.subVectors(e, was).divideScalar(dt); if (p.vel.length() > 12) p.vel.setLength(12); p.body.setNextKinematicTranslation({ x: p.pos.x, y: p.pos.y + p.height / 2, z: p.pos.z });
    const s = Math.sign(S.w); if (!S.thru && !S.go && s !== S.sg && S.t > 0.2) { S.sg = s; game.audio?.play('rustle', { gain: 0.16, wet: 0.02 }); } if ((S.thru || S.go) && S.th > 0.72) this._launch(S);
  }
  /** Let go at the front of the swing. If you look towards another bar or a deck, you leave with just the speed that takes you there. */
  _launch(S) {
    const p = game.player, W = game.world.bars, g = 17 * game.opts.gravity, e = this._eye(v3()), dir = v3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)); if (dir.dot(S.d) < 0.3) dir.copy(S.d); let to = null, best = 0;
    const see = (at, deck) => { const x = at.x - e.x, z = at.z - e.z, l = Math.hypot(x, z), y = at.y - e.y; if (l < 2.4 || l > 9.8 || y > 1.7 || y < -6) return; const k = (x * dir.x + z * dir.z) / l; if (k < 0.86) return; const s = k * 3 - l * 0.12; if (!to || s > best) { best = s; to = { x, y, z, l, deck }; } };
    for (const b of W.list) if (b !== S.b) { const q = onBar(b, _b.copy(e).addScaledVector(dir, Math.hypot(b.c.x - e.x, b.c.z - e.z)), v3()); see(q.addScaledVector(dir, -0.5).setY(q.y - 0.55)); } for (const k of W.decks) see(k.at.clone().setY(k.at.y + p.eye), true);
    if (to) { const T = Math.max(to.l / 8.8, to.deck ? 0.62 : 0.42), vy = to.y / T + g * T / 2; if (vy < 10.5) p.vel.set(to.x / T, Math.max(vy, 1), to.z / T); else to = null; } if (!to) p.vel.copy(dir).multiplyScalar(8.4 + this.flow * 0.4).setY(7);
    this.swing = null; this.lastBar.t = 0.7; this.fly = { t: 0, to: !!to }; p.airT = 1; p.grounded = false; game.audio?.play('whoosh', { gain: 0.5, rate: 0.9 }); game.audio?.play('rustle', { gain: 0.4, wet: 0.02 }); p.rig.jolt(0.12);
  }
  /** Arms up to the bar, legs trailing, then swinging up in front of you while you fly. */
  _swingBody(dt) {
    const p = game.player, S = this.swing, F = this.fly, r = this.rig, cam = game.camera.position, d = Math.max(dt, 1e-4), fwd = S ? S.d.clone() : v3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)), left = v3(fwd.z, 0, -fwd.x), b = S?.b || this.near, L = this.L, hand = {};
    r.root.position.copy(cam); r.root.rotation.set(0, Math.atan2(fwd.x, fwd.z), 0); r.root.updateMatrixWorld(true); r.root.visible = true; const q = _q.copy(r.root.quaternion).invert(), loc = w => w.sub(cam).applyQuaternion(q), chest = v3(0, -0.34, -0.1); this.arm = damp(this.arm, b ? 1 : 0, b ? 17 : 9, d);
    if (b) this.at = S ? S.c.clone().addScaledVector(S.b.side, S.lat) : onBar(b, cam);
    if (this.arm > 0.05 && this.at) { const c = loc(this.at.clone()), free = !S && !!F; if (S) { const gap = _a.copy(c).sub(chest), l = gap.length(); if (l > 0.5) chest.addScaledVector(gap, Math.min(0.34, l - 0.5) / l); chest.x *= 0.5; chest.y = Math.min(chest.y, -0.16); chest.z = Math.min(chest.z, -0.05); } for (const k of ['L', 'R']) { const g = k === 'L' ? 1 : -1, f = v3(-g * 0.06, 0.83, 0.55).normalize(), n = v3(0, -0.5, 0.86).normalize(), w = c.clone().add(v3(g * 0.25, 0, 0)).addScaledVector(n, -0.045).addScaledVector(f, -0.07), low = v3(g * 0.3, free ? -0.25 : -0.6, free ? 0.3 : 0.2); hand[k] = Object.assign(low.lerp(free ? v3(g * 0.42, 0.1, 0.2) : w, smoothstep(this.arm, 0, 1)), { f, n, pole: v3(g * 0.7, -0.7, -0.2), curl: S ? 0.95 : 0.3 }); } }
    // legs: hips (up, forward), feet (up, forward), foot turn, hip turn
    let w = [-0.86, -0.06, -1.42, 0.05, 0, 0], k = 13; if (S) { const u = smoothstep(S.th, -0.7, 0.75), a = [-0.84, -0.1, -1.36, -0.42, 0.5, 0.15], z = [-0.62, 0.1, -0.62, 0.5, -0.8, -0.9]; w = a.map((x, i) => lerp(x, z[i], u)); k = 20; } else if (F) { if (F.t < 0.1) w = [-0.56, 0.12, -0.42, 0.62, -1, -1]; else if (F.t < 0.5) w = [-0.5, 0.12, -0.17, 0.88, -1.25, -1.2]; else w = [-0.74, 0.04, -0.98, 0.46, -0.5, -0.5]; k = F.t < 0.5 ? 17 : 8; }
    const G = [0, 1, 2, 3, 5, 6]; G.forEach((j, i) => { L[j] = damp(L[j], w[i], k, d); }); L[4] = 0.11; this.side = 0; const bend = S ? 0.05 * Math.sin(S.t * 9) : F ? 0.05 * Math.sin(F.t * 8 + 1) : 0; for (const s of ['L', 'R']) this.ank[s].set(s === 'L' ? 0.12 : -0.1, L[2] + (s === 'L' ? bend : -bend), L[3] + (s === 'L' ? 0.02 : -0.05));
    r.posture({ root: _d.set(0, L[0], L[1]), pitch: L[6], roll: 0, ank: this.ank, foot: L[5], hand, chest }); this.show.value.set(S || F ? 1 : 0, hand.L ? 1 : 0, hand.R ? 1 : 0);
  }

  /** Game time. Returns true while a move is steering the player. */
  step(dt) { if (!game.player.dead) game.npcs.me?.wear(game.player.armor > 0); this.cool -= dt; this.wall.t -= dt; if (this.want > 0) { this.want -= dt; if (!this.busy && this.cool <= 0 && !game.player.mantle && game.weapon.state !== 'throw') { this.want = 0; this.tryKick(); } } if (this.tic && (this.tic.t += dt) > 0.42) this.tic = null; this.lastBar.t -= dt; if (this.fly && ((this.fly.t += dt) > 1.3 || game.player.grounded || this.busy || this.tic)) this.fly = null; if (game.player.grounded) { this.near = null; this.lastBar.t = Math.min(this.lastBar.t, 0); } const pl = game.player, sp = Math.hypot(pl.vel.x, pl.vel.z); this.fast = Math.max(sp, this.fast - (pl.grounded ? 30 : 9) * dt); if (pl.grounded) { this._fresh(); this.flow = Math.max(0, this.flow - (sp > 5 ? 0.55 : 5) * dt); } if (this.flying.length) this._victims(dt); if (this.kick) { this._kickStep(dt); return true; } if (this.vault) { this._vaultStep(dt); return true; } if (this.run) { this._runStep(dt); return true; } if (this.swing) { this._swingStep(dt); return true; } return false; }

  /** Before the camera is placed: how far these moves push your eyes about. */
  eyes(dt) {
    const K = this.kick, V = this.vault, M = game.player.mantle, o = this.off; let y = 0, f = 0, pt = 0, r = 0, k = 12; if (K) { if (K.s === 'fly') { y = -0.42; f = -0.12; pt = 0.05; r = 0.05; } else if (K.s === 'fall') { y = -0.95; pt = 0.24; f = -0.2; k = 8; } else if (K.s === 'down') { y = -1.14; pt = 0.3; f = -0.2; k = 15; } else { y = -0.1; pt = -0.05; k = 8; } } else if (V) { const w = Math.sin(V.t * Math.PI); y = -0.34 * w; r = -0.2 * w; pt = -0.16 * w; } else if (M) { const w = Math.sin(Math.min(1, M.t) * Math.PI); y = -0.42 * w; pt = -0.3 * w; k = 16; } else if (this.run) { const R = this.run, s = Math.sin(R.ph); if (R.kind === 'up') { f = -0.13; pt = 0.13; r = 0.04 * s; y = -0.03 * Math.abs(s); k = 13; } else { r = -0.2 * R.side - 0.02 * s; y = -0.05 - 0.045 * Math.abs(s); pt = -0.015; k = 11; } } else if (this.swing) { const S = this.swing; pt = clamp(S.th, -1, 1) * (S.thru || S.go ? 0.2 : 0.3) + 0.04; r = S.lat * 0.12; k = 14; } else if (this.fly) { const u = this.fly.t; pt = u < 0.45 ? 0.05 : -0.05; f = -0.06; k = 6; } else if (this.tic) { const T = this.tic, w = Math.sin(Math.min(1, T.t / 0.42) * Math.PI); r = -0.17 * w * T.side; y = -0.12 * w; if (!T.side) pt = 0.06 * w; k = 18; }
    o.y = damp(o.y, y, k, dt); o.f = damp(o.f, f, k, dt); o.p = damp(o.p, pt, k, dt); o.r = damp(o.r, r, k, dt); return o;
  }
  /** Where each hand is on the wall. A planted hand stays exactly where it is while you go past it, then reaches for the next hold. */
  _reach(dt, cam, fwd, left) {
    const R = this.run, W = this.wall, n = R.n, G = this.grip, out = {}, onto = w => w.addScaledVector(n, W.d - n.dot(w));
    if (R.kind === 'up') {
      const v = Math.max(0, game.player.vel.y), rise = 0.2 + v * 0.03; let free = null;
      for (const k of ['L', 'R']) { const g = k === 'L' ? 1 : -1, h = G[k] ||= { t: k === 'L' ? 0 : -0.75, from: cam.clone().addScaledVector(fwd, 0.2).addScaledVector(left, 0.24 * g).add(_a.set(0, -0.55, 0)), at: null }; if (!h.at || h.t < 0) h.at = onto(cam.clone().addScaledVector(left, (0.17 + rand(-0.02, 0.03)) * g).add(_a.set(0, rise, 0))); if (h.t >= 1 && h.at.y < cam.y - 0.13 && (!free || h.at.y < G[free].at.y)) free = k; }
      const other = free === 'L' ? 'R' : 'L'; if (free && (G[other].t >= 0.55 || G[free].at.y < cam.y - 0.3) && v > 0.35) { const h = G[free], g = free === 'L' ? 1 : -1; h.from = h.at.clone(); h.t = 0; h.at = onto(cam.clone().addScaledVector(left, (0.17 + rand(-0.03, 0.04)) * g).add(_a.set(0, rise + 0.12, 0))); }
      for (const k of ['L', 'R']) { const h = G[k], was = h.t; h.t = Math.min(1, h.t + dt / 0.12); if (was < 1 && h.t >= 1) this._touch(h.at, n, 0.9, true); const u = smoothstep(clamp(h.t, 0, 1), 0, 1); out[k] = { at: _b.lerpVectors(h.from, h.at, u).addScaledVector(n, Math.sin(u * Math.PI) * 0.1).clone(), lift: 1 - u, planted: h.t >= 1 }; }
    } else {
      // the near hand skims along the wall in long touches, the other one swings like a runner's
      const near = R.side > 0 ? 'L' : 'R', far = near === 'L' ? 'R' : 'L', q = (R.ph / (Math.PI * 3)) % 1, on = q < 0.68, u = on ? q / 0.68 : (q - 0.68) / 0.32, s = smoothstep(u, 0, 1), f = on ? lerp(0.62, 0.45, u) : lerp(0.45, 0.62, s), come = smoothstep(R.t, 0, 0.1);
      const w = cam.clone().addScaledVector(R.dir, f).add(_a.set(0, on ? lerp(0.1, -0.02, u) : lerp(-0.02, 0.1, s) - 0.05 * Math.sin(u * Math.PI), 0)); onto(w).addScaledVector(n, on ? 0 : Math.sin(u * Math.PI) * 0.1); w.addScaledVector(n, (1 - come) * 0.12); w.y -= (1 - come) * 0.4; if (on && !G.on && R.t > 0.05) this._touch(w, n, 0.7, true); G.on = on; out[near] = { at: w, lift: on ? 0 : 0.5 * Math.sin(u * Math.PI), planted: on };
      const c = Math.sin(R.ph); out[far] = { swing: true, at: cam.clone().addScaledVector(R.dir, 0.26 + 0.16 * c).addScaledVector(left, R.side * -0.22 + R.side * 0.05 * c).add(_a.set(0, -0.36 + 0.1 * c - (1 - come) * 0.3, 0)) };
    } return out;
  }
  /** Your own arms and legs while you are on a wall or just pushing off it. */
  _wallBody(dt) {
    const p = game.player, R = this.run, T = this.tic, r = this.rig, cam = game.camera.position, up = R?.kind === 'up', fwd = up ? _c.copy(R.n).negate().clone() : R ? R.dir.clone() : v3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)), left = v3(fwd.z, 0, -fwd.x), n = (R || T).n, hand = {}, L = this.L, d = Math.max(dt, 1e-4);
    r.root.position.copy(cam); r.root.rotation.set(0, Math.atan2(fwd.x, fwd.z), 0); r.root.updateMatrixWorld(true); r.root.visible = true; const q = _q.copy(r.root.quaternion).invert(), loc = w => w.clone().sub(cam).applyQuaternion(q), dir = w => w.clone().applyQuaternion(q), N = dir(n);
    const flat = (k, at, lift, f) => { const F = f.clone().addScaledVector(n, 0.35 * lift).normalize(), w = at.clone().addScaledVector(n, 0.035 + 0.02 * lift).addScaledVector(F, -0.085); const g = k === 'L' ? 1 : -1; hand[k] = Object.assign(loc(w), { f: dir(F), n: N.clone().negate().addScaledVector(UP, -0.25 * lift).normalize(), pole: v3(g * 0.3, -0.95, -0.2), curl: 0.14 + 0.3 * lift }); };
    if (R) { const H = this._reach(dt, cam, fwd, left); for (const k in H) { const h = H[k], g = k === 'L' ? 1 : -1; if (h.swing) hand[k] = Object.assign(loc(h.at), { f: v3(-g * 0.3, 0.45, 0.85).normalize(), n: v3(-g, 0, 0.1).normalize(), pole: v3(g * 0.3, -0.6, -0.8), curl: 0.85 }); else flat(k, h.at, h.lift, up ? _b.copy(UP).addScaledVector(left, g * 0.12).normalize() : _b.copy(UP).multiplyScalar(0.8).addScaledVector(R.dir, 0.62).normalize()); } }
    else for (const k in T.hold) { const h = T.hold[k], x = clamp((T.t - 0.12) / 0.14, 0, 1); if (x < 1) flat(k, h.clone().addScaledVector(n, x * 0.25).addScaledVector(UP, -x * 0.35), x, T.side ? _b.copy(UP).multiplyScalar(0.8).addScaledVector(fwd, 0.6).normalize() : _b.copy(UP)); }
    const ph = R ? R.ph : 0, want = {}; let hips = LEGS.stand, foot = 0, roll = 0;
    if (up) { hips = [-0.78, -0.1, 0, 0, 0, 0, -0.3]; foot = -1.15; for (const k of ['L', 'R']) { const a = ph + (k === 'L' ? 0 : Math.PI), c = Math.cos(a), s = Math.sin(a); want[k] = v3(k === 'L' ? 0.12 : -0.12, -1.08 + 0.27 * c, 0.33 - (s < 0 ? 0.14 * -s : 0)); } }
    else if (R) { hips = [-0.82, -0.02, 0, 0, 0, 0, -0.15]; foot = -0.15; roll = R.side * 0.3; for (const k of ['L', 'R']) { const a = ph + (k === 'L' ? 0 : Math.PI), c = Math.cos(a), s = Math.sin(a); want[k] = v3(R.side * 0.27 + (k === 'L' ? 0.05 : -0.05), -1.32 + (s < 0 ? 0.32 * -s : 0), 0.42 * c); } }
    else { const f = loc(T.foot), x = T.t < 0.17; hips = [-0.8, 0, 0, 0, 0, 0, -0.35]; foot = x ? -0.7 : 0; for (const k of ['L', 'R']) want[k] = k === T.leg && x ? f : v3(k === 'L' ? 0.12 : -0.12, k === T.leg ? -1.3 : -1.05, k === T.leg ? -0.1 : 0.25); }
    for (const k of ['L', 'R']) { const a = this.ank[k], w = want[k]; for (const i of ['x', 'y', 'z']) a[i] = damp(a[i], w[i], 26, d); } for (const i of [0, 1, 6]) L[i] = damp(L[i], hips[i], 16, d); L[5] = damp(L[5], foot, 18, d); L[2] = (this.ank.L.y + this.ank.R.y) / 2; L[3] = 0.1; L[4] = 0.12; this.side = 0;
    r.posture({ root: _d.set(R && !up ? -R.side * 0.05 : 0, L[0], L[1]), pitch: L[6], roll, ank: this.ank, foot: L[5], hand, chest: up ? v3(0, -0.23, -0.05) : v3(0, -0.32, -0.05) }); this.show.value.set(1, hand.L ? 1 : 0, hand.R ? 1 : 0);
  }
  /** Once per picture, after the camera and gun: draw your own legs and hands. rdt: real seconds. */
  frame(dt, rdt) {
    this.slowT = Math.max(0, this.slowT - rdt); const p = game.player, K = this.kick, V = this.vault, M = p.mantle, r = this.rig, cam = game.camera, S = this.show.value; if (p.dead || !(K || V || this.run || this.tic || this.swing || this.fly || this.near || this.arm > 0.06 || (M && M.edge))) { r.root.visible = false; return; } if (!K && !V && !M) { if (this.run || this.tic) this._wallBody(dt); else this._swingBody(dt); return; }
    const want = K ? LEGS[K.s === 'fly' ? (K.t < 0.13 ? 'tuck' : 'kick') : K.s === 'fall' ? (K.miss || K.t > 0.13 ? 'fall' : 'hit') : K.s] : V ? (V.t < 0.72 ? LEGS.tuck : LEGS.stand) : LEGS.stand, rate = K ? (K.s === 'fly' ? (K.t < 0.13 ? 24 : 34) : K.s === 'fall' ? 14 : 10) : 13; for (let i = 0; i < 7; i++) this.L[i] = damp(this.L[i], want[i], rate, Math.max(dt, 1e-4)); this.side = damp(this.side, V ? -0.36 * Math.sin(V.t * Math.PI) : 0, 16, dt);
    r.root.position.copy(cam.position); r.root.rotation.set(0, (K ? Math.atan2(K.d.x, K.d.z) : p.yaw + Math.PI), 0); r.root.updateMatrixWorld(true); r.root.visible = true; const L = this.L, floor = p.pos.y - cam.position.y, x = this.side, q = _q.copy(r.root.quaternion).invert(), hand = {}, put = (k, w) => { hand[k] = _a.copy(w).sub(cam.position).applyQuaternion(q).clone(); };
    if (V && V.t < 0.74 && _a.copy(V.plant).sub(cam.position).setY(0).length() < 0.95) put('L', V.plant); if (M) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); const ex = M.edge.x - s * 0.16, ez = M.edge.z - c * 0.16; put('L', _b.set(ex - c * 0.2, M.to.y, ez + s * 0.2)); put('R', _c.set(ex + c * 0.2, M.to.y, ez - s * 0.2)); }
    const fy = (y, w = 0.08) => Math.max(y, floor + w); r.posture({ root: _d.set(x * 0.5, fy(L[0], 0.12), L[1]), pitch: L[6], roll: V ? -0.5 * Math.sin(V.t * Math.PI) : 0, ank: { L: v3(L[4] + x, fy(L[2]), L[3]), R: v3(-L[4] + x, fy(L[2] + (K && K.s === 'fly' ? -0.02 : 0)), L[3] - 0.03) }, foot: L[5], hand });
    S.set(K || V ? 1 : 0, hand.L ? 1 : 0, hand.R && (!M || M.t < 0.85) ? 1 : 0); if (M && M.t >= 0.85) S.y = 0;
  }
}
