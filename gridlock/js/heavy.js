// The heavy things: rockets from the Carl Gustaf, and the FPV drone you fly yourself.
import { THREE, game, settings, clamp, damp, rand, wrapAngle, DEG, v3 } from './core.js';
import { GROUP } from './physics.js';
import { input } from './input.js';
import { gunPart, droneModel } from './guns.js';
import { Rig } from './rig.js';

const _a = v3(), _b = v3(), _d = v3(), _f = v3(), _r = v3(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), Z = v3(0, 0, -1), $ = id => document.getElementById(id);
const BATTERY = 75, RANGE = 150;
export class Heavy {
  constructor(scene) {
    this.scene = scene; this.rockets = []; this.fly = null; this.lost = 0; this.cool = 0;
    this.pool = [0, 1, 2].map(() => { const g = new THREE.Group(), m = gunPart('gustaf', 2); m.geometry.boundingBox.getCenter(_a); m.position.copy(_a).negate(); g.add(m); g.visible = false; scene.add(g); return g; });
    this.drone = droneModel(); this.drone.visible = false; scene.add(this.drone); this.noise = $('fpvnoise').getContext('2d');
  }
  /** The first thing along a line: wall, thing or person. */
  _hit(o, d, max) { return game.weapon._trace(o, d, max); }

  // ---- rockets
  fire(from, dir) {
    const obj = this.pool.find(o => !o.visible) || this.pool[0], old = this.rockets.findIndex(r => r.obj === obj); if (old >= 0) this.rockets.splice(old, 1);
    const pos = from.clone(), off = game.weapon.muzzleWorld(v3()).sub(from); this.rockets.push({ obj, pos, vel: dir.clone().multiplyScalar(95), off, t: 0, trail: 0 }); obj.visible = true; obj.position.copy(pos).add(off);
    const p = game.player, F = game.fx, back = dir.clone().negate(), tail = p.eyePos(v3()).addScaledVector(back, 0.8).add(_a.set(0, -0.1, 0));
    game.audio?.play('boom', { gain: 1.1, rate: 1.5, wet: 0.4 }); game.audio?.play('heavy', { gain: 1, rate: 0.7, wet: 0.4 }); game.audio?.play('whoosh', { gain: 0.9, rate: 0.6, delay: 0.05 });
    // hot gas out of the back: it burns whoever stands there, and you too if there is a wall right behind you
    F.flash(tail, '#ffb060', 90, 0.16, 1, 16); for (let i = 0; i < 34; i++) { const s = rand(4, 19), g = rand(0.5, 0.78); _a.copy(back).multiplyScalar(s).add(_b.set(rand(-1, 1), rand(-0.8, 1), rand(-1, 1)).multiplyScalar(s * 0.2)); F.parts.emit(tail.x, tail.y, tail.z, _a.x, _a.y, _a.z, i < 9 ? [1, 0.62, 0.25] : [g, g, g * 0.98], i < 9 ? { life: rand(0.08, 0.2), size: 0.3, size1: 1.1, add: true, shape: 1 } : { life: rand(0.8, 2), size: 0.35, size1: rand(1.5, 2.8), drag: 3.6, grav: -0.25, shape: 1, alpha: 0.42, spin: rand(-1, 1) }); }
    for (const n of [...game.npcs.list]) { if (n.gone) continue; _a.copy(n.pos).setY(n.pos.y + 1).sub(tail); const l = _a.length(); if (l < 6 && _a.dot(back) / (l || 1) > 0.8) { const was = n.dead; n.hurt(190 * (1 - l / 8), { dir: back.clone().setY(0.35).normalize(), force: 1, kind: 'fire', part: 'chest', by: p, gun: 'Backblast' }); if (!n.rag && !n.gone) n.knock({ dir: back, force: 260 }); if (!was) game.ui?.hitmark(n.dead, false); } }
    const wall = game.phys.ray(tail, back, 2.2, GROUP.staticOnly); if (wall) { p.damage(38 * (1 - wall.t / 2.6), tail, 'blast'); p.vel.addScaledVector(dir, 3.5); }
    const wash = p.pos.clone().setY(p.pos.y + 0.1); for (let i = 0; i < 16; i++) { const a = rand(6.28); F.parts.emit(wash.x, wash.y, wash.z, Math.cos(a) * rand(1, 5), rand(0.2, 1), Math.sin(a) * rand(1, 5), [0.6, 0.57, 0.52], { life: rand(0.7, 1.5), size: 0.3, size1: 1.7, drag: 3, shape: 1, alpha: 0.28 }); }
    p.shake(0.7);
  }
  _stepRockets(dt) {
    for (const r of [...this.rockets]) {
      r.t += dt; r.vel.y -= 3.2 * dt; const l = r.vel.length() * dt; _d.copy(r.vel).normalize(); let h = this._hit(r.pos, _d, l); if (r.t > 0.05) h = this._brush(r.pos, _d, h ? h.t : l) || h; r.last = r.last || v3(); r.last.copy(r.pos); r.pos.addScaledVector(_d, h ? h.t : l);
      const out = r.pos.distanceTo(game.player.pos) > 420 || r.pos.y < -30 || r.t > 5; if (!h && !out) continue;
      r.obj.visible = false; this.rockets.splice(this.rockets.indexOf(r), 1); if (!h) continue;
      if (h.npc) h.npc.hurt(400, { dir: _d.clone(), point: h.point, part: h.part, bone: h.bone, force: 500, kind: 'blast', by: game.player, gun: 'Carl Gustaf' }); this._bang(h.point, h.normal, 8.5, 330, 17);
    }
  }
  /** A shell this wide also goes off on somebody it only brushes. */
  _brush(o, d, l) {
    let best = null; for (const n of game.npcs.list) { if (n.gone || n.dead) continue; _a.copy(n.pos).setY(clamp(o.y, n.pos.y + 0.2, n.pos.y + 1.75)).sub(o); const t = _a.dot(d); if (t < 0 || t > l || (best && t > best.t)) continue; _a.addScaledVector(d, -t); if (_a.length() < 0.42) best = { t, npc: n, part: 'chest', point: o.clone().addScaledVector(d, t) }; } return best;
  }
  _bang(p, n, R, dmg, power) { const was = game.weapon.kills, c = p.clone().addScaledVector(n || _a.set(0, 1, 0), 0.25); game.explode(c, R, dmg, power, game.player); if (game.weapon.kills > was) game.ui?.hitmark(true, false); }

  // ---- the drone
  get flying() { return !!this.fly || this.lost > 0; }
  launch() {
    if (this.fly) { this._land('Drone back in your bag', true); return; } if (this.lost > 0 || this.cool > 0) return; const p = game.player, S = game.shop; if (p.dead) return;
    if (!S.nades.drone && !game.opts.bottomless) { game.audio?.play('deny', { gain: 0.6 }); game.ui.toast('No drone. Press B and buy one under Heavy.'); return; }
    if (!game.opts.bottomless) S.nades.drone--; game.tools.drop(); if (game.weapon.slot > 1) game.weapon.equip(0);
    const eye = p.eyePos(v3()), f = p.forward(v3()).setY(0).normalize(), h = game.phys.ray(eye, f, 1.5, GROUP.sight), pos = eye.addScaledVector(f, h ? Math.max(0.1, h.t - 0.45) : 1.1);
    this.fly = { pos, prev: pos.clone(), vel: f.clone().multiplyScalar(2).setY(2.4), yaw: p.yaw, pitch: 0, roll: 0, tilt: 0, t: 0, power: BATTERY, spin: 0, near: 0, thr: 0 }; this.drone.visible = true; input.clear(); this._me(true);
    game.audio?.play('spawn', { gain: 0.4, rate: 0.7 }); game.ui.hint(input.touch ? 'Stick flies, drag to steer. Fire blows it up.' : '<kbd>W</kbd> forward <kbd>Space</kbd> up <kbd>C</kbd> down <kbd>Shift</kbd> fast <kbd>Click</kbd> blow it up <kbd>L</kbd> come home', 9); $('fpv').hidden = false; document.body.classList.add('flying');
  }
  /** While you look through the drone, somebody has to stand where you are. */
  _me(on) {
    if (!on) { if (this.body) { this.body.dispose(); this.body = null; } return; } const r = this.body = new Rig(game.npcs.me || game.npcs.model), p = game.player; r.setGun(game.weapon.id); r.setLod(0); r.gunRoot.visible = true; this.scene.add(r.root); r.root.position.copy(p.pos); r.root.rotation.y = p.yaw + Math.PI;
  }
  _land(text, keep) { if (keep && !game.opts.bottomless) game.shop.nades.drone = Math.min(9, (game.shop.nades.drone || 0) + 1); this._off(); if (text) game.ui.toast(text); }
  _off() { this.fly = null; this.lost = 0; this.drone.visible = false; this._me(false); this.cool = 0.15; input.clear(); game.audio?.motor(0); $('fpv').hidden = true; document.body.classList.remove('flying'); game.ui.hint(null); game.lens.fresh = true; }
  _boom(n) { const f = this.fly; if (!f) return; const at = f.pos.clone(); this.last = { pos: at.clone(), yaw: f.yaw, pitch: f.pitch }; this.fly = null; this.drone.visible = false; this.lost = 0.75; game.audio?.motor(0); this._bang(at, n, 7.5, 290, 15); }
  look() {
    const f = this.fly, [dx, dy] = input.takeLook(); if (!f) return; const k = 0.0015 * settings.sens; f.yaw = wrapAngle(f.yaw - dx * k); f.pitch = clamp(f.pitch - dy * k * (settings.invertY ? -1 : 1), -88 * DEG, 80 * DEG); f.turn = damp(f.turn || 0, clamp(dx * k * 9, -0.6, 0.6), 8, 1 / 60);
  }
  _stepDrone(dt) {
    const f = this.fly, h = c => input.held(c); f.t += dt; f.prev.copy(f.pos); f.power -= dt; if (f.t > 0.35 && input.fire) return this._boom(); if (game.player.dead) return this._off();
    const ax = input.axis(), up = (h('Space') ? 1 : 0) - (h('KeyC') || h('ControlLeft') ? 1 : 0), fast = h('ShiftLeft') || h('ShiftRight') || input.sprint, top = fast ? 31 : 17, dead = f.power <= 0, far = f.pos.distanceTo(game.player.pos), gone = far > RANGE * 1.15;
    _f.set(-Math.sin(f.yaw) * Math.cos(f.pitch), Math.sin(f.pitch), -Math.cos(f.yaw) * Math.cos(f.pitch)); _r.set(Math.cos(f.yaw), 0, -Math.sin(f.yaw));
    if (dead || gone) { f.vel.y -= 9.8 * dt; f.vel.multiplyScalar(1 - 0.25 * dt); }
    else { _a.copy(_f).multiplyScalar(ax.z * top).addScaledVector(_r, ax.x * top * 0.7); _a.y += up * 9; const k = 1 - Math.exp(-(fast ? 2.1 : 2.6) * dt); f.vel.lerp(_a, k); }
    f.roll = damp(f.roll, clamp(-f.vel.dot(_r) * 0.028 - (f.turn || 0), -0.8, 0.8), 6, dt); f.tilt = damp(f.tilt, clamp(ax.z * 0.2 + f.vel.dot(_f) * 0.008, -0.3, 0.5), 5, dt); f.thr = damp(f.thr, dead ? 0 : 0.55 + 0.45 * Math.min(1, Math.hypot(ax.x, ax.z) * 0.6 + Math.abs(up) * 0.5 + (fast ? 0.3 : 0)), 7, dt);
    let left = dt; for (let i = 0; i < 3 && left > 1e-4; i++) {
      const v = f.vel.length(); if (v < 0.01) break; _d.copy(f.vel).divideScalar(v); const hit = this._hit(f.pos, _d, v * left + 0.2); if (!hit || hit.t > v * left + 0.2) { f.pos.addScaledVector(f.vel, left); break; }
      const safe = f.t < 0.8; if (hit.npc && !safe) return this._boom(); hit.normal ||= _d.clone().negate(); const into = -f.vel.dot(hit.normal); f.pos.addScaledVector(_d, Math.max(0, hit.t - 0.21)); left -= Math.max(0, hit.t - 0.2) / v; if (into > 5.5 && !safe) return this._boom(hit.normal.clone()); f.vel.addScaledVector(hit.normal, into * 1.35); if (into > 0.8) game.audio?.play('bounce', { gain: clamp(into / 6, 0.1, 0.6) });
      if (dead || gone) { this.last = { pos: f.pos.clone(), yaw: f.yaw, pitch: f.pitch }; this.fly = null; this.drone.visible = false; this.lost = 0.75; game.audio?.motor(0); game.ui.toast(dead ? 'Drone battery empty' : 'Drone lost: too far away'); return; }
    }
    if (f.pos.y < -20) return this._boom();
    // flying close past somebody sets it off too
    if (f.t > 0.8) { const n = game.npcs.nearest(f.pos, 0.75); if (n && f.vel.length() > 3) return this._boom(); }
    if ((f.near -= dt) <= 0) { f.near = 0.9; game.noise?.(f.pos, 12, game.player); }
  }
  step(dt) {
    this.cool -= dt; this._stepRockets(dt); if (this.fly) this._stepDrone(dt); else if (this.lost > 0 && (this.lost -= dt) <= 0) this._off();
  }
  /** Once per picture, after the player and gun: moves what you see, and takes over the camera while flying. */
  frame(dt, alpha) {
    for (const r of this.rockets) {
      const k = Math.exp(-r.t * 9), P = game.fx.parts; r.obj.position.lerpVectors(r.last || r.pos, r.pos, alpha).addScaledVector(r.off, k); r.obj.quaternion.setFromUnitVectors(Z, _d.copy(r.vel).normalize()); r.obj.rotateZ(r.t * 9);
      r.trail += dt * 150; while (r.trail > 1) { r.trail--; const q = Math.random(), g = rand(0.62, 0.82); _a.copy(r.obj.position).addScaledVector(_d, -0.2 - q * 1.6); P.emit(_a.x, _a.y, _a.z, rand(-0.4, 0.4), rand(-0.2, 0.5), rand(-0.4, 0.4), [g, g, g], { life: rand(0.7, 1.5), size: 0.13, size1: rand(0.6, 1.1), drag: 1, shape: 1, alpha: 0.4 }); if (Math.random() < 0.5) P.emit(_a.x, _a.y, _a.z, 0, 0, 0, [1, 0.6, 0.22], { life: 0.09, size: 0.34, size1: 0.08, add: true, shape: 1 }); }
      game.fx.flash(r.obj.position, '#ff9a48', 26, 0.08, 0, 12);
    }
    if (!this.flying) return; const cam = game.camera, f = this.fly, L = f || this.last, w = game.weapon; w.root.visible = false; w.flash.visible = false;
    if (this.body) { this.body.root.position.copy(game.player.pos); this.body.pose({ dt, speed: 0, dirX: 0, dirZ: 1, armed: true, aim: 0, aimYaw: 0, lookY: 0, lookP: 0 }); }
    const t = performance.now() * 0.001; let sig = 0, far = 0; if (f) {
      _a.lerpVectors(f.prev, f.pos, alpha); const sp = f.vel.length(), sh = 0.0016 + sp * 0.00011; f.spin += dt * (60 + 90 * f.thr); far = _a.distanceTo(game.player.pos); sig = clamp(1 - Math.max(0, far - 55) / (RANGE - 45), 0, 1); if (!game.phys.ray(_b.copy(game.player.pos).setY(game.player.pos.y + 1.6), _d.copy(_a).sub(_b).normalize(), far - 0.5, GROUP.staticOnly)) sig = Math.min(1, sig + 0.12); else sig = Math.max(0.12, sig - 0.1);
      _q.setFromEuler(_e.set(f.pitch - f.tilt * 0.35 + Math.sin(t * 71) * sh, f.yaw + Math.sin(t * 63 + 2) * sh, f.roll + Math.sin(t * 57) * sh, 'YXZ')); cam.quaternion.copy(_q);
      // the body leans into the flight, the lens sits on its nose and looks up a little, as on the real ones
      this.drone.position.copy(_a); this.drone.quaternion.setFromEuler(_e.set(f.pitch - f.tilt * 0.35 - 0.2, f.yaw, f.roll, 'YXZ')); for (const p of this.drone.props) p.rotation.y = f.spin * p.dir; cam.position.copy(_a).add(_b.set(0, 0.045, 0.035).applyQuaternion(this.drone.quaternion));
      game.audio?.motor(0.35 + f.thr * 0.5, 0.75 + f.thr * 0.5 + sp * 0.006); if (sp > 6 && f.pos.y < 40 && Math.random() < dt * 14) { const g = game.phys.ray(_a, _b.set(0, -1, 0), 1.6, GROUP.sight); if (g) game.fx.parts.emit(g.point.x, g.point.y + 0.05, g.point.z, rand(-2, 2), 0.4, rand(-2, 2), [0.6, 0.58, 0.54], { life: 0.6, size: 0.2, size1: 0.9, alpha: 0.25, drag: 2, shape: 1 }); }
    } else if (L) { cam.position.copy(L.pos); cam.quaternion.setFromEuler(_e.set(L.pitch, L.yaw, 0, 'YXZ')); }
    cam.fov = 78; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    // the picture from the drone: numbers and snow
    if ((this.hudT = (this.hudT || 0) - dt) <= 0) {
      this.hudT = 0.05; const x = this.noise, W = 160, H = 90, D = this.img ||= x.createImageData(W, H), amt = f ? (1 - sig) ** 1.6 : 1, d = D.data, tear = Math.random() * H | 0; for (let i = 0; i < W * H; i++) { const y = i / W | 0, v = Math.random() * 255 | 0; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = (f ? (Math.abs(y - tear) < 3 ? 0.35 : 0.05 + 0.75 * amt) * amt + 0.035 : 0.9) * 255; } x.putImageData(D, 0, 0);
      $('fpv').classList.toggle('lost', !f); if (f) { const g = game.phys.ray(f.pos, _b.set(0, -1, 0), 200, GROUP.staticOnly); $('fpvbat').textContent = `${Math.max(0, Math.round(f.power / BATTERY * 100))}%`; $('fpvbat').parentNode.classList.toggle('low', f.power < BATTERY * 0.2); $('fpvsig').textContent = `${Math.round(sig * 100)}%`; $('fpvspd').textContent = `${Math.round(f.vel.length() * 3.6)}`; $('fpvalt').textContent = `${(g ? g.t : 0).toFixed(1)}`; $('fpvdst').textContent = `${Math.round(far)}`; $('fpvline').style.transform = `rotate(${(f.roll / DEG).toFixed(1)}deg) translateY(${(f.pitch / DEG * 1.1).toFixed(1)}vh)`; }
    }
  }
  clear() { for (const r of this.rockets) r.obj.visible = false; this.rockets = []; if (this.flying) this._off(); }
}
