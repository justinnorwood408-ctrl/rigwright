// The player: a capsule moved by Rapier's character controller. Walk, sprint, crouch, slide, jump, climb ledges, noclip.
import { THREE, game, settings, clamp, lerp, damp, DEG, v3, Spring, wrapAngle, rand } from './core.js';
import { RAPIER, GROUP } from './physics.js';
import { input } from './input.js';
import { map } from './world.js';
import { BodyCam } from './bodycam.js';

const R = 0.35, STAND = 1.8, CROUCH = 1.15, EYE_STAND = 1.66, EYE_CROUCH = 1.0;
const SPEED = { walk: 4.7, sprint: 7.3, crouch: 2.5, noclip: 11, noclipFast: 26 }, GRAVITY = 17, JUMP = 6.5;
const LEAN = 0.52, LEAN_DROP = 0.09, LEAN_ROLL = 13 * DEG, HEAD = 0.24;       // how far a peek goes, and the room your head needs
const _a = v3(), _b = v3(), _c = v3(), _f = v3(), _r = v3(), DOWN = v3(0, -1, 0), _q = new THREE.Quaternion(), _e = new THREE.Euler();

export class Player {
  constructor(phys) {
    this.phys = phys; const W = phys.world;
    this.pos = v3(); this.prev = v3(); this.vel = v3(); this.view = v3();
    this.yaw = 0; this.pitch = 0; this.height = STAND; this.eye = EYE_STAND;
    this.body = W.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    this.col = phys.own(W.createCollider(RAPIER.ColliderDesc.capsule(STAND / 2 - R, R).setCollisionGroups(GROUP.player).setFriction(0.4), this.body), this);
    this.head = phys.own(W.createCollider(RAPIER.ColliderDesc.capsule(0.13, 0.17).setCollisionGroups(GROUP.peek).setDensity(0), this.body), this); this.head.setEnabled(false); this.ball = new RAPIER.Ball(HEAD); this.lean = this.leanP = this.leanRoll = 0;
    const c = this.cc = W.createCharacterController(0.02);
    c.setUp({ x: 0, y: 1, z: 0 }); c.enableAutostep(0.36, 0.12, true); c.enableSnapToGround(0.32);
    c.setMaxSlopeClimbAngle(52 * DEG); c.setMinSlopeSlideAngle(56 * DEG); c.setApplyImpulsesToDynamicBodies(false);
    this.kind = 'player'; this.team = 'player'; this.maxHealth = 100; this.armor = 0; this.helmet = false;
    this.punch = { x: new Spring(170, 20), y: new Spring(170, 20), z: new Spring(150, 16) };   // camera kick from recoil and hits
    this.dip = new Spring(160, 17); this.roll = 0; this.stepOff = 0; this.bobT = 0; this.bobA = 0;
    this.shakeAmt = 0; this.rig = new BodyCam(); this.aimQ = new THREE.Quaternion(); this.spawn();
  }
  spawn(at = map.spawn) {
    if (map.id !== 'grid') { const h = this.phys.ray(_a.set(at.x, 9, at.z), DOWN, 14, GROUP.sight); if (h) at = { ...at, y: h.point.y + 0.03 }; }
    this.pos.set(at.x, at.y + 0.02, at.z); this.prev.copy(this.pos); this.vel.set(0, 0, 0); this.yaw = at.yaw || 0; this.pitch = 0; this.rig.reset(); game.moves?.stop();
    this.health = this.maxHealth; this.dead = false; this.hurtT = -99; this.grounded = true; this.airT = 0; this.sliding = false; this.sprinting = false; this.crouching = false;
    this.lean = this.leanP = this.leanRoll = 0; this.head.setEnabled(false); this.mantle = null; this.jumpBuf = 0; this.noclip = false; this.bornT = game.time || 0; this.slideT = 0; this.deadT = 0; this.setHeight(STAND);
    this.body.setTranslation({ x: this.pos.x, y: this.pos.y + this.height / 2, z: this.pos.z }, true); this.col.setCollisionGroups(GROUP.player);
  }
  setHeight(h) { this.height = h; this.col.setHalfHeight(h / 2 - R); this.body.setTranslation({ x: this.pos.x, y: this.pos.y + h / 2, z: this.pos.z }, true); }
  teleport(p, yaw) { this.pos.copy(p); this.prev.copy(p); this.vel.set(0, 0, 0); if (yaw !== undefined) { this.yaw = yaw; this.rig.reset(); } this.body.setTranslation({ x: p.x, y: p.y + this.height / 2, z: p.z }, true); }
  get center() { return _c.set(this.pos.x, this.pos.y + this.height * 0.6, this.pos.z); }
  forward(out = v3()) { const c = Math.cos(this.pitch); return out.set(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c); }
  eyePos(out = v3()) { return this._out(out.set(this.pos.x, this.pos.y + this.eye, this.pos.z), this.lean); }
  _out(p, l) { p.x += Math.cos(this.yaw) * l * LEAN; p.z -= Math.sin(this.yaw) * l * LEAN; p.y -= Math.abs(l) * LEAN_DROP; return p; }

  /** Peeking with Q and E: the head and gun really move out sideways, as far as there is room. */
  _room(s) {
    const x = Math.cos(this.yaw) * s, z = -Math.sin(this.yaw) * s, h = this.phys.world.castShape({ x: this.pos.x, y: this.pos.y + this.eye - LEAN_DROP, z: this.pos.z }, { x: 0, y: 0, z: 0, w: 1 }, { x, y: 0, z }, this.ball, 0, LEAN, false, undefined, GROUP.sight);
    return h ? clamp((h.time_of_impact ?? h.toi ?? 0) / LEAN, 0, 1) : 1;
  }
  _peek(dt) {
    this.leanP = this.lean; const free = !game.moves?.busy && !this.dead && !this.noclip && !this.mantle && !this.sliding && !this.sprinting, want = free ? clamp((input.held('KeyE') ? 1 : 0) - (input.held('KeyQ') ? 1 : 0) + input.lean, -1, 1) : 0;
    this.lean = damp(this.lean, want ? want * this._room(want) : 0, 12, dt); if (Math.abs(this.lean) < 0.002) this.lean = 0;
    if (this.lean) { const s = Math.sign(this.lean); this.lean = s * Math.min(Math.abs(this.lean), this._room(s)); }   // turning or walking towards a wall pushes the head back in
    const on = Math.abs(this.lean) > 0.15; if (on !== this.head.isEnabled()) this.head.setEnabled(on);
    if (on) { const c = Math.cos(this.yaw) * this.lean * LEAN, s = -Math.sin(this.yaw) * this.lean * LEAN; this.head.setTranslationWrtParent({ x: c, y: this.eye - this.height / 2 - 0.16 - Math.abs(this.lean) * LEAN_DROP, z: s }); }
  }

  look(dt) {
    let [dx, dy] = input.takeLook(); if (this.dead) return [0, 0];
    const w = game.weapon, k = 0.0017 * settings.sens * (w ? w.lookScale : 1);
    if (game.tools?.rotating?.(dx, dy)) return [0, 0];
    this.yaw = wrapAngle(this.yaw - dx * k); this.pitch = clamp(this.pitch - dy * k * (settings.invertY ? -1 : 1), -89 * DEG, 89 * DEG);
    return [dx * k, dy * k];
  }

  toggleNoclip() {
    this.noclip = !this.noclip; this.vel.set(0, 0, 0); this.mantle = null; this.sliding = false;
    this.col.setCollisionGroups(this.noclip ? 0 : GROUP.player);
    if (!this.noclip) this._unstick(); game.ui?.toast(this.noclip ? 'Noclip on' : 'Noclip off'); game.audio?.ui('toggle');
  }
  _fits(p, h) { const s = new RAPIER.Capsule(h / 2 - R, R - 0.04); return !this.phys.world.intersectionWithShape({ x: p.x, y: p.y + h / 2 + 0.03, z: p.z }, { x: 0, y: 0, z: 0, w: 1 }, s, undefined, GROUP.playerMove, this.col); }
  _unstick() { for (let i = 0; i < 40 && !this._fits(this.pos, this.height); i++) this.pos.y += 0.25; this.prev.copy(this.pos); this.setHeight(this.height); }

  onKey(code) {
    if (code === 'Space') this.jumpBuf = 0.14;
    if (code === 'KeyC') { if (this.sprinting && this.grounded) this._slide(); else this.crouching = !this.crouching; }
    if (code === 'KeyN') this.toggleNoclip();
  }
  _slide() {
    this.sliding = true; this.slideT = 0; this.crouching = true; const s = Math.hypot(this.vel.x, this.vel.z) || 1, k = Math.max(9.2, s) / s;
    this.vel.x *= k; this.vel.z *= k; game.audio?.slide();
  }

  step(dt) {
    this.prev.copy(this.pos); this._peek(dt);
    if (this.dead) { this.deadT += dt; if (game.deathcam?.on) return; this.vel.y -= GRAVITY * game.opts.gravity * dt; this._move(dt); return; }
    if (game.time - this.hurtT > 4.5 && this.health < this.maxHealth) this.health = Math.min(this.maxHealth, this.health + 28 * dt);
    const ax = input.axis(), sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    if (this.noclip) return this._fly(dt, ax);
    if (this.mantle) return this._mantleStep(dt); if (game.moves?.step(dt)) { this.sprinting = false; return; }

    const w = game.weapon, moving = ax.x !== 0 || ax.z !== 0;
    this.sprinting = (input.held('ShiftLeft') || input.held('ShiftRight') || input.sprint) && ax.z > 0.3 && !this.crouching && !(w && w.blocksSprint);
    let speed = (this.crouching ? SPEED.crouch : this.sprinting ? SPEED.sprint + (game.moves?.flow || 0) : SPEED.walk) * (game.weapon?.tool === 0 && game.weapon.gun.slow || 1);
    if (w) speed *= lerp(1, 0.62, w.ads);
    if (ax.z < 0) speed *= 0.86; speed *= 1 - 0.3 * Math.abs(this.lean);
    const wx = (ax.x * cos + ax.z * -sin) * speed, wz = (-ax.x * sin + ax.z * -cos) * speed;

    // crouch height (standing up needs head room)
    const want = this.crouching ? CROUCH : STAND;
    if (want < this.height) this.setHeight(CROUCH); else if (want > this.height && this._fits(this.pos, STAND)) this.setHeight(STAND);

    if (this.grounded) {
      if (this.sliding) {
        this.slideT += dt; const s = Math.hypot(this.vel.x, this.vel.z), n = this.groundN, slope = n ? (this.vel.x * n.x + this.vel.z * n.z) / (s || 1) : 0;
        const ns = Math.max(0, s + (slope * 22 - 5.2) * dt); this.vel.x *= ns / (s || 1); this.vel.z *= ns / (s || 1);
        this.vel.x += wx * 0.25 * dt; this.vel.z += wz * 0.25 * dt;
        if (ns < 3.2 || (!this.crouching)) this.sliding = false;
      } else {
        // quick, crisp ground control
        const dx = wx - this.vel.x, dz = wz - this.vel.z, d = Math.hypot(dx, dz), a = (moving ? 62 : 48) * dt;
        if (d <= a) { this.vel.x = wx; this.vel.z = wz; } else { this.vel.x += dx / d * a; this.vel.z += dz / d * a; }
      }
    } else if (moving) {
      // air control: steer, but do not lose speed carried in from a slide or a jump pad
      const sp = Math.hypot(this.vel.x, this.vel.z), cap = Math.max(sp, speed); const mv = game.moves, grab = mv?.fly?.to ? 0 : mv?.tic || mv?.fly ? 0.7 : 3.2; this.vel.x += wx * grab * dt; this.vel.z += wz * grab * dt;   // a push off a wall carries you across before you can steer much
      const ns = Math.hypot(this.vel.x, this.vel.z); if (ns > cap) { this.vel.x *= cap / ns; this.vel.z *= cap / ns; }
    }

    if (this.jumpBuf > 0 && this.grounded && ax.z > 0.3 && Math.hypot(this.vel.x, this.vel.z) > 2 && game.moves?.tryVault()) { this.jumpBuf = 0; return; }
    this.jumpBuf -= dt; this.airT = this.grounded ? 0 : this.airT + dt;
    if (this.jumpBuf > 0 && this.airT < 0.1 && this.vel.y < 2) {
      this.vel.y = JUMP; this.grounded = false; this.airT = 1; this.jumpBuf = 0; this.sliding = false; game.audio?.step(0.7, 'jump');
      if (this.crouching && this._fits(this.pos, STAND)) this.crouching = false;
    }
    if (!this.grounded && this.airT > 0.05 && game.moves?.tryBar()) return;
    if (!this.grounded && (input.held('Space') || this.jumpBuf > 0) && ax.z > 0.3 && this.vel.y < 4.5 && this.airT > 0.05) { if (game.moves?.tryVault()) return; this._tryMantle(); }
    if (!this.grounded && !this.mantle && (this.jumpBuf > 0 || input.held('Space')) && this.airT > 0.1 && game.moves?.tryTic(this.jumpBuf > 0)) { this.jumpBuf = 0; if (game.moves.run) return; }
    this.vel.y = this.grounded && this.vel.y <= 0 ? -1.5 : this.vel.y - GRAVITY * game.opts.gravity * dt;
    this.vel.y = Math.max(this.vel.y, -45);
    if (!this.mantle) this._move(dt);

    // jump pads
    for (const p of game.world.pads) if (this.vel.y < 2 && Math.abs(this.pos.y - p.y) < 0.35 && Math.hypot(this.pos.x - p.x, this.pos.z - p.z) < p.r) { this.launch(p.vy); p.flash = 1; }
    if (this.pos.y < -30) { this.teleport(_a.copy(map.spawn), map.spawn.yaw); }
  }
  launch(vy) { this.vel.y = vy; this.grounded = false; this.airT = 1; this.sliding = false; game.audio?.pad(); }

  _move(dt) {
    const c = this.cc, v = this.vel; if (v.y > 0.1) c.disableSnapToGround(); else c.enableSnapToGround(0.32);
    // stand on moving things
    let px = 0, pz = 0; const g = this.groundBody; if (g && this.grounded && g.isValid?.() !== false && g.isDynamic()) { const gv = g.velocityAtPoint ? g.velocityAtPoint(this.pos) : g.linvel(); px = gv.x; pz = gv.z; if (Math.hypot(px, pz) > 12) px = pz = 0; }
    // on a ramp, walk along its surface instead of into it
    let vy = v.y, slope = false; if (this.grounded && v.y <= 0) { const h = this.phys.ray(_b.set(this.pos.x, this.pos.y + 0.5, this.pos.z), DOWN, 1.1, GROUP.playerMove), n = h?.normal; if (n && n.y > 0.61 && n.y < 0.998) { vy = -(v.x * n.x + v.z * n.z) / n.y - 0.4; slope = true; } }
    const want = _a.set((v.x + px) * dt, vy * dt, (v.z + pz) * dt);
    c.computeColliderMovement(this.col, want, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, GROUP.playerMove);
    const m = c.computedMovement(), wasGrounded = this.grounded, fall = v.y;
    this.pos.x += m.x; this.pos.y += m.y; this.pos.z += m.z;
    this.grounded = c.computedGrounded() && v.y <= 0.1; this.groundN = null; this.groundBody = null;
    for (let i = 0, n = c.numComputedCollisions(); i < n; i++) {
      const h = c.computedCollision(i); if (!h?.collider) continue; const N = h.normal1, b = h.collider.parent();
      if (N.y > 0.5) { this.groundN = { x: N.x, y: N.y, z: N.z }; if (b?.isDynamic()) { this.groundBody = b; b.applyImpulseAtPoint({ x: 0, y: -60 * 12 * dt, z: 0 }, h.witness1, true); } }
      else if (b?.isDynamic()) {                       // shoulder things out of the way: light ones easily, heavy ones barely
        const bv = b.linvel(), rel = -(v.x * N.x + v.z * N.z) + (bv.x * N.x + bv.z * N.z);
        if (rel > 0) { const j = rel * Math.min(b.mass(), 45) * 0.22; b.applyImpulseAtPoint({ x: -N.x * j, y: 0, z: -N.z * j }, h.witness1, true); }
      }
    }
    // running into a wall costs the part of the speed that went into it (steps and ramps do not)
    for (let i = 0, n = c.numComputedCollisions(); i < n; i++) {
      const N = c.computedCollision(i)?.normal1; if (!N || Math.abs(N.y) > 0.5) continue; const l = Math.hypot(N.x, N.z), nx = N.x / l, nz = N.z / l, into = -(v.x * nx + v.z * nz); if (into <= 0) continue;
      const got = Math.max(0, -((m.x / dt - px) * nx + (m.z / dt - pz) * nz)); if (got < into * 0.5) { v.x += nx * (into - got); v.z += nz * (into - got); }
    }
    if (v.y > 0 && m.y < want.y * 0.5) v.y = 0;
    if (this.grounded) {
      if (!wasGrounded) { const hit = -fall; if (hit > 3) { this.dip.kick(-Math.min(hit, 22) * 0.16); game.audio?.land(clamp(hit / 14, 0.25, 1)); game.weapon?.land(hit); this.rig.land(hit); } }
      else if (Math.abs(m.y) > 0.06 && !slope && Math.abs(v.y) < 3) this.stepOff = clamp(this.stepOff - m.y, -0.6, 0.6);   // smooth the camera over steps
      if (v.y < 0) v.y = 0;
    }
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + this.height / 2, z: this.pos.z });
  }

  _fly(dt, ax) {
    const f = this.forward(_f), s = (input.held('ShiftLeft') || input.sprint) ? SPEED.noclipFast : SPEED.noclip; _r.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const up = (input.held('Space') ? 1 : 0) - (input.held('KeyC') ? 1 : 0);
    _b.set(0, 0, 0).addScaledVector(f, ax.z * s).addScaledVector(_r, ax.x * s); _b.y += up * s;
    this.vel.lerp(_b, 1 - Math.exp(-12 * dt)); this.pos.addScaledVector(this.vel, dt); this.pos.clamp(_a.set(-140, -4, -140), _b.set(140, 90, 140));
    this.grounded = false; this.sprinting = false; this.crouching = false; this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + this.height / 2, z: this.pos.z });
  }

  _tryMantle() {
    const P = this.phys, d = _f.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); let hit = null;
    for (const h of [0.55, 1.1, 1.6]) { const r = P.ray(_a.set(this.pos.x, this.pos.y + h, this.pos.z), d, R + 0.5, GROUP.sight); if (r && Math.abs(r.normal.y) < 0.35) { hit = _b.copy(r.point); break; } }
    if (!hit) return;
    const top = P.ray(_a.set(hit.x + d.x * 0.2, this.pos.y + 2.45, hit.z + d.z * 0.2), _c.set(0, -1, 0), 2.0, GROUP.sight);
    if (!top || top.normal.y < 0.7) return;
    const y = top.point.y, h = y - this.pos.y; if (h < 0.45 || h > 2.25 || top.t < 0.02) return;
    const to = v3(hit.x + d.x * 0.34, y + 0.03, hit.z + d.z * 0.34);
    if (!this._fits(to, CROUCH)) return;
    this.mantle = { from: this.pos.clone(), to, t: 0, dur: 0.24 + h * 0.13, h, edge: hit.clone() }; this.sliding = false; this.keep = Math.hypot(this.vel.x, this.vel.z);
    if (!this._fits(to, STAND)) { this.crouching = true; this.setHeight(CROUCH); }
    game.audio?.step(0.8, 'climb'); game.weapon?.land(5); this.rig.jolt(0.35);
  }
  _mantleStep(dt) {
    const m = this.mantle; m.t += dt / m.dur; const t = Math.min(m.t, 1), up = 1 - Math.pow(1 - Math.min(1, t * 1.45), 2), fw = THREE.MathUtils.smoothstep(t, 0.35, 1);
    this.pos.set(lerp(m.from.x, m.to.x, fw), lerp(m.from.y, m.to.y, up), lerp(m.from.z, m.to.z, fw));
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + this.height / 2, z: this.pos.z });
    if (t >= 1) { this.mantle = null; const s = Math.min(this.keep, 5); this.vel.set(-Math.sin(this.yaw) * s, 0, -Math.cos(this.yaw) * s); this.grounded = true; this.jumpBuf = 0; }
  }

  damage(n, from, kind = 'bullet') {
    if (this.dead || game.takedown?.on || game.opts.god || this.noclip || game.time - this.bornT < 1.5) return;
    if (this.armor > 0 && kind !== 'fire' && kind !== 'fall') { const eat = Math.min(this.armor * 2, n * (this.helmet ? 0.6 : 0.45)); this.armor = Math.max(0, this.armor - eat * 0.5); if (this.armor < 1) { this.armor = 0; this.helmet = false; } n -= eat; } this.health -= n;   // a moment of peace after starting again
    this.hurtT = game.time;
    if (from) { _a.copy(from).sub(this.pos); const a = Math.atan2(-_a.x, -_a.z) - this.yaw; this.punch.z.kick(Math.sin(a) * 0.35); game.ui?.hurt(a, n); }
    this.rig.jolt(clamp(n / 22, 0.35, 1.5)); game.lens?.jolt(clamp(n / 20, 0.3, 1.5)); this.punch.x.kick(rand(0.2, 0.5)); this.punch.y.kick(rand(-0.4, 0.4)); game.audio?.hurt();
    if (this.health <= 0) { this.health = 0; this.dead = true; this.deadT = 0; game.moves?.stop(); this.sliding = false; game.onPlayerDeath?.(kind, from, n); this.crouching = false; }
  }
  /** Doing something that needs both hands or both feet. */
  get busy() { return !!this.mantle || !!game.moves?.busy || !!game.moves?.hands; }
  impulse(v) { this.vel.add(v); if (v.y > 1) { this.grounded = false; this.airT = 1; } }
  shake(a) { this.rig.jolt(a * 0.7); game.lens?.jolt(a * 0.5); this.shakeAmt = Math.min(1.6, this.shakeAmt + a); }

  /** Place the camera between the last two physics steps. */
  camera(cam, alpha, dt, still = false) {
    const e = this.dead ? 0.35 : lerp(EYE_CROUCH, EYE_STAND, clamp((this.height - CROUCH) / (STAND - CROUCH), 0, 1)) - (this.sliding ? 0.12 : 0);
    this.eye = damp(this.eye, e, this.dead ? 5 : 13, dt); this.stepOff = damp(this.stepOff, 0, 14, dt);
    this.view.lerpVectors(this.prev, this.pos, alpha); const mv = game.moves?.eyes(dt); if (mv) { this.view.y += mv.y; this.view.x -= Math.sin(this.yaw) * mv.f; this.view.z -= Math.cos(this.yaw) * mv.f; } this.view.y += this.eye + this.stepOff + this.dip.update(dt) * 0.09;
    const out = lerp(this.leanP, this.lean, alpha); this._out(this.view, out); this.leanRoll = -out * LEAN_ROLL;
    const sp = this.noclip ? 0 : Math.hypot(this.vel.x, this.vel.z), on = this.grounded && !this.sliding ? clamp(sp / SPEED.walk, 0, 1.4) : 0;
    this.bobA = damp(this.bobA, on, 8, dt); const last = this.bobT; this.bobT += dt * (2.1 + sp * 0.95) * (on > 0.05 ? 1 : 0);
    if (Math.floor(this.bobT / Math.PI + 0.5) !== Math.floor(last / Math.PI + 0.5) && this.grounded && !this.sliding && sp > 1) { game.audio?.step(clamp(sp / 7, 0.3, 1) * (this.crouching ? 0.4 : 1)); game.noise?.(this.pos, this.crouching ? 2 : sp > 6 ? 14 : 7, this); }
    const cam2 = settings.bodycam, k = cam2 ? 0 : settings.move * this.bobA * (1 - 0.8 * (game.weapon?.ads || 0));
    const bx = Math.sin(this.bobT) * 0.012 * k, by = -Math.abs(Math.cos(this.bobT)) * 0.022 * k + 0.012 * k;
    this.view.x += Math.cos(this.yaw) * bx; this.view.z -= Math.sin(this.yaw) * bx; this.view.y += by;
    // strafe lean, slide lean, recoil, shake
    const side = (this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw)); this.roll = damp(this.roll, this.dead ? 1.2 : -side * 0.0022 + (this.sliding ? 0.045 : 0) + (this.mantle ? 0.04 : 0), this.dead ? 3 : 9, dt);
    this.shakeAmt = damp(this.shakeAmt, 0, 4.5, dt); const s = this.shakeAmt * this.shakeAmt * 0.035, t = performance.now() * 0.001;
    const P = this.punch; P.x.update(dt); P.y.update(dt); P.z.update(dt);
    if (cam2) { this.rig.update(this, cam, dt, this.aimQ, still); cam.quaternion.multiply(_q.setFromEuler(_e.set(P.x.x * 0.06 + Math.sin(t * 47) * s * 0.7, P.y.x * 0.06 + Math.sin(t * 53 + 1) * s * 0.7, P.z.x * 0.08 + Math.sin(t * 41 + 2) * s))); if (mv) cam.quaternion.multiply(_q.setFromEuler(_e.set(mv.p, 0, mv.r))); if (game.weapon?.scoped) this.aimQ.copy(cam.quaternion); return; }
    cam.rotation.set(this.pitch + (mv ? mv.p : 0) + P.x.x * 0.05 + Math.sin(t * 47) * s, this.yaw + P.y.x * 0.05 + Math.sin(t * 53 + 1) * s, this.roll + (mv ? mv.r : 0) + this.leanRoll + P.z.x * 0.05 + Math.sin(t * 41 + 2) * s, 'YXZ');
    cam.position.copy(this.view); this.aimQ.copy(cam.quaternion);
  }
}
