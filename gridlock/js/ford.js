// The people on the map. Ford is a test dummy: he stands still, takes hits, falls over and gets up again. Bob shares his body
// but thinks for himself (bob.js); how anybody here walks, aims, shoots, falls and dies is in this file.
import { THREE, game, clamp, lerp, damp, rand, pick, wrapAngle, v3, DEG, smoothstep, settings } from './core.js';
import { RAPIER, GROUP } from './physics.js';
import { Rig } from './rig.js';
import { Ragdoll } from './ragdoll.js';
import { Reflex } from './reflex.js';
import { vitals } from './vitals.js';
import { BEND } from './lens.js';
import { Nav } from './nav.js';
import { GUNS, FORD_GUNS } from './guns.js';
import { bob, bobModel, HAT } from './bob.js';
import { calibre } from './flesh.js';
import { patchCuts, patchBlood, goreUniforms } from './gore.js';

export const KINDS = {
  dummy: { name: 'Jake', note: 'Test dummy: stands still and takes it', team: 'neutral', armed: false },
  bob: { name: 'Bob', note: 'Begs, runs or fights back', team: 'neutral', armed: false, bob: true },
  beg: { name: 'Scared Bob', note: 'Always begs, never fights', team: 'neutral', armed: false, bob: true },
  fight: { name: 'Angry Bob', note: 'Comes at you shooting and swearing', team: 'hostile', armed: true, bob: true },
};
/** You, once you are dead. Not a kind anybody can place, so it stays out of the lists. */
Object.defineProperty(KINDS, 'me', { value: { name: 'You', team: 'player', armed: true, me: true } });
const FACE = {
  calm: {}, alert: { browDown: 0.35, squint: 0.2 }, angry: { browDown: 0.9, squint: 0.35, sneer: 0.3 }, fear: { browUp: 0.95, wide: 0.9, jawOpen: 0.35, stretch: 0.5 }, pain: { squint: 0.95, sneer: 0.8, jawOpen: 0.45, browDown: 0.5 }, happy: { smile: 0.55, browUp: 0.15 }, dead: { blink: 0.62, jawOpen: 0.3 },
};
const R = 0.28, H = 1.76, _a = v3(), _b = v3(), _c = v3(), _d = v3(), _o = v3(), _h = v3(), _q = new THREE.Quaternion(), DOWN = v3(0, -1, 0);

/** Distance along a ray to a capsule, or Infinity. */
function rayCapsule(o, d, a, b, r) {
  const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, ox = o.x - a.x, oy = o.y - a.y, oz = o.z - a.z, bb = bx * bx + by * by + bz * bz, bd = bx * d.x + by * d.y + bz * d.z, bo = bx * ox + by * oy + bz * oz, dox = d.x * ox + d.y * oy + d.z * oz, oo = ox * ox + oy * oy + oz * oz;
  const A = bb - bd * bd, B = bb * dox - bo * bd, C = bb * oo - bo * bo - r * r * bb, h = B * B - A * C; if (h < 0) return Infinity; const t = (-B - Math.sqrt(h)) / A, y = bo + t * bd; if (y > 0 && y < bb) return t > 0 ? t : Infinity;
  const e = y <= 0, px = e ? ox : o.x - b.x, py = e ? oy : o.y - b.y, pz = e ? oz : o.z - b.z, b2 = d.x * px + d.y * py + d.z * pz, c2 = px * px + py * py + pz * pz - r * r, h2 = b2 * b2 - c2; if (h2 < 0) return Infinity; const t2 = -b2 - Math.sqrt(h2); return t2 > 0 ? t2 : Infinity;
}

/** Materials that build a character up, or break it apart, in glowing cubes. */
class Dissolve {
  constructor(mats) { this.mats = mats; this.free = []; this.n = 0; }
  take(color) {
    const s = this.free.pop() || this._make(); s.c.value.set(color); s.g.uCut.value.fill(0); s.g.uW.value.forEach(w => w.set(0, 0, 0, 0)); s.g.uGore.value = s.g.uTorn.value = 0; return s;
  }
  _make() {
    const u = { uK: { value: 0 }, uY: { value: 0 }, uKc: { value: new THREE.Color() } }, g = goreUniforms(), set = { k: u.uK, y: u.uY, c: u.uKc, m: {}, g }; Object.assign(u, g);
    set.depth = new THREE.MeshDepthMaterial(); set.depth.onBeforeCompile = s => { Object.assign(s.uniforms, g); patchCuts(s); }; set.depth.customProgramCacheKey = () => 'cut';
    for (const n in this.mats) {
      const m = set.m[n] = this.mats[n].clone(), inside = m.side === THREE.FrontSide; m.side = THREE.DoubleSide; m.onBeforeCompile = s => {
        Object.assign(s.uniforms, u); patchCuts(s); patchBlood(s, inside); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; uniform float uK, uY; uniform vec3 uKc; float h3(vec3 p){ p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
          .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat gN = h3(floor(vWP * 15.0 + 0.001)) * 0.5 + clamp((vWP.y - uY) / 1.9, 0.0, 1.0) * 0.5; if (gN > uK) discard;')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uKc * smoothstep(uK - 0.16, uK, gN) * 2.2;');
      }; m.customProgramCacheKey = () => 'dissolve' + inside;
    }
    return set;
  }
}

const IMPACT = ['chest', 'root', 'head', 'ankleL', 'ankleR', 'kneeL', 'kneeR', 'wristL', 'wristR'];
export class Ford {
  constructor(mgr, kind, pos, yaw, gun) {
    this.mgr = mgr; this.kind = kind; const K = KINDS[kind]; this.team = K.team; this.armed = K.armed; this.phys = mgr.phys; this.id = ++mgr.ids;
    this.pos = pos.clone(); this.prev = pos.clone(); this.vel = v3(); this.yaw = this.prevYaw = this.face = yaw; this.wish = v3(); this.health = this.maxHealth = K.bob ? 90 : 100; this.dead = false; this.gone = false; this.rag = null; this.grounded = true; this.speedNow = 0; this.turn = 0;
    this.gunId = gun || pick(FORD_GUNS); this.G = GUNS[this.gunId]; this.rig = new Rig(K.me ? mgr.me : K.bob ? mgr.bob : mgr.model); if (this.armed) this.rig.setGun(this.gunId); mgr.scene.add(this.rig.root); this.rig.gunRoot.visible = this.armed; this._dress();
    const W = this.phys.world; this.body = W.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(pos.x, pos.y + H / 2, pos.z)); this.col = this.phys.own(W.createCollider(RAPIER.ColliderDesc.capsule(H / 2 - R, R).setCollisionGroups(GROUP.npc).setFriction(0.5), this.body), this);
    // mind
    if (K.bob) bob.born(this); this.state = kind === 'dummy' ? 'stand' : 'idle'; this.stateT = rand(0.3, 2); this.thinkT = rand(0.2); this.target = null; this.aware = 0; this.seenT = -99; this.last = v3(); this.path = null; this.pathI = 0; this.goal = null; this.speed = 0; this.mag = this.G.mag; this.burst = 0; this.shotT = 0; this.lookAt = null; this.fear = 0; this.painT = 0; this.crouch = 0; this.reloadT = 0; this.waveT = -99; this.stuckT = 0; this.stuckP = pos.clone(); this.aim = 0; this.aimP = 0; this.aimY = 0; this.muzzle = v3(); this.up = 0; this.bornT = game.time; this.tick = (Math.random() * 60) | 0; this.getUpT = 0; this.stepPh = 0;
    this.wounds = null; this.caps = []; this.cut = new Set(); this.torn = {};
    this._fade(1, 0.65, this.team === 'hostile' ? '#ff5a3c' : '#ffa348');
  }
  _dress() { this.lowMat = this.rig.M.mats.low; if (KINDS[this.kind].bob) { const h = this.hat = this.mgr.bob.hat.clone(); h.position.set(0, HAT, 0.004); h.rotation.x = -0.12; this.hatOn = new THREE.Group(); this.hatOn.add(h); this.rig.root.add(this.hatOn); } this.markUp(); }
  /** A small sign over the heads of those who are after you. */
  markUp() { if (this.team === 'hostile' && !this.mark) { this.mark = new THREE.Sprite(this.mgr.mark.hostile); this.mark.scale.set(0.2, 0.2, 1); this.mark.position.y = 2.1; this.rig.root.add(this.mark); } if (this.mark) this.mark.visible = this.team === 'hostile' && !this.dead; }
  _fade(dir, dur, color) { this.fadeDir = dir; this.fadeDur = dur; this.fadeT = 0; if (this.set) return; this.set = this.pool.take(color); this.set.k.value = dir > 0 ? 0 : 1.1; this.plain = new Map(); this._wear(true); }
  _wear(on) { for (const m of this.rig.lods.flat()) { if (m.material.colorWrite === false) continue; if (on) { const s = this.set.m[m.material.name]; if (!s) continue; s.color.copy(m.material.color); this.plain.set(m, m.material); m.material = s; } else if (this.plain.has(m)) m.material = this.plain.get(m); } this.rig.lods[2][0].customDepthMaterial = on ? this.set.depth : undefined; if (on) this.set.m.low.color.copy(this.lowMat.color); if (!on) { this.pool.free.push(this.set); this.set = null; this.flesh = null; } this.rig.lodLock = on; }

  get pool() { return this.kind === 'me' ? this.mgr.dissolve3 : KINDS[this.kind].bob ? this.mgr.dissolve2 : this.mgr.dissolve; }

  /** From now on he wears materials that can show blood and cuts. */
  bloody() { if (this.wounds) return; this.wounds = []; if (!this.set) { this.set = this.pool.take('#ffa348'); this.plain = new Map(); this._wear(true); this.fadeDir = 0; this.set.k.value = 3; } this.set.g.uGore.value = 1; }

  get head() { return this.rag ? this.rag.bodies.head.p1 : _o.set(this.pos.x, this.pos.y + 1.62 - this.rig.crouch * 0.36, this.pos.z); }
  get chest() { return this.rag ? this.rag.bodies.chest.p1 : _o.set(this.pos.x, this.pos.y + 1.28 - this.rig.crouch * 0.34, this.pos.z); }
  toBody(v, out) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return out.set(v.x * c - v.z * s, v.y, v.x * s + v.z * c); }

  free() { this.hero = false; }
  /** The upright body others bump into. Switched off, the engine still finds it, so it also leaves every group. */
  solid(on) { this.col.setCollisionGroups(on ? GROUP.npc : 0); this.body.setEnabled(on); }

  // ---- being hit
  hurt(n, o = {}) {
    if (this.gone) return; const { dir, point, part = 'chest', force = 0, by } = o; this.painT = 0.45; this.lastHurt = game.time; const V = n > 0 ? vitals(this, o) : null; o.vital = V; if (o.kind === 'bullet' && o.point && dir && n > 0) n *= game.fx.gore.through(this, o);
    if (V && !this.dead) { if (V.kill) n = Math.max(n, this.health + 1); else { if (V.vessel === 'neck') n = Math.min(n, this.health * 0.5); this.drain = Math.max(this.drain || 0, V.drain); this.woundAt = { bone: o.bone, at: V.at.clone() }; } }
    if (n > 0) game.fx.gore.hit(this, n, o);
    if (this.rag) { if (dir) this.rag.impulse(o.bone && this.rag.bodies[o.bone] ? o.bone : this.rag.nearestBone(point || this.rag.center), { x: dir.x * force, y: dir.y * force + force * 0.12, z: dir.z * force }, point); if (this.dead) return; }
    this.health -= n;
    if (!this.rag && dir) this.rig.flinch(this.toBody(dir, _d), clamp(n / 22, 0.6, 2.4), part === 'head');
    if (this.health <= 0) { this.die(o); return; } if (this.isBob && n > 0) bob.hurt(this); else if (n > 6) game.audio?.pain(this.pos);
    if ((force > 150 || (V && V.vessel !== 'arm')) && !this.rag) this.knock(V && !V.kill ? { ...o, force: Math.min(force, 70) } : o); else if (this.rag?.reflex && V) this.rag.reflex.wound = this.woundAt;
    if (by && by !== this) this.alarm(by, by.pos, true);
  }
  die(o = {}) {
    if (this.dead) return; this.dead = true; this.health = 0; this.deadT = 0; this.rig.setFace(FACE.dead); this.state = 'dead'; if (this.mark) this.mark.visible = false; this.drain = 0; if (this.armed) this.dropGun(o.dir); if (this.rag?.reflex) this.rag.reflex.die(o.vital?.organ === 'brain' ? 0.05 : o.kind === 'bleed' ? 1.6 : 0.9); if (!this.rag) this.knock({ ...o, force: (o.force || 0) * 2.2 });
    game.fx.gore.death(this, o); if (this.isBob) bob.died(this, o); game.audio?.fall(this.pos); if (!this.isBob && !o.vital?.organ?.startsWith('brain') && o.part !== 'head') game.audio?.pain(this.pos, true); this.mgr.onDeath(this, o);
  }
  dropGun(dir) { if (!this.rig.gunRoot.visible) return; this.rig.gunRoot.visible = false; const g = this.rig.gunRoot; g.updateWorldMatrix(true, false); g.matrixWorld.decompose(_a, _q, _b); game.props?.spawnGun(_a, _q, _c.copy(this.vel).add(_b.set(rand(-1, 1), rand(1.5, 2.6), rand(-1, 1))).addScaledVector(dir || DOWN, 0.8), this.gunId); }
  /** Fall over. */
  knock({ dir, point, part = 'chest', force = 0, bone } = {}) {
    if (this.rag || this.gone) return; if (this.set && this.fadeDir > 0) { if (this.wounds) { this.fadeDir = 0; this.set.k.value = 3; } else this._wear(false); }
    this.rig.gdy.L = this.rig.gdy.R = 0; if (this.armed) this.rig.gripGun(); this._place(1); this.rag = new Ragdoll(this.phys, this.rig, this.vel, this);
    { const o = arguments[0] || {}, V = o.vital, brain = V?.organ === 'brain' || V?.organ === 'spine' || (this.dead && part === 'head'); this.rag.reflex = !this.dead ? new Reflex(this.rag, 1, 0, this.drain ? this.woundAt : null) : brain ? new Reflex(this.rag, 0.02, 0.05) : new Reflex(this.rag, o.kind === 'blast' ? 0.45 : 0.85, V ? rand(0.8, 1.4) : rand(1.1, 2), V ? { bone: bone || 'chest', at: V.at.clone() } : null); } this.solid(false); this.path = null; this.dash = false; this.wish.set(0, 0, 0); this.aim = 0;
    if (dir && force) { const b = bone && this.rag.bodies[bone] ? bone : part === 'head' ? 'head' : point ? this.rag.nearestBone(point) : 'chest', f = Math.min(force, 420); const push = (k, w, p) => this.rag.impulse(k, { x: dir.x * f * w, y: dir.y * f * w + f * w * 0.18, z: dir.z * f * w }, p); push(b, 0.4, point); push('chest', 0.35); push('root', 0.3); }
  }
  _standUp() {
    const B = this.rag.bodies, pel = B.root.p1, hd = B.head.p1, g = this.phys.ray(_a.copy(pel).add(_b.set(0, 0.35, 0)), DOWN, 2.2, GROUP.ground); if (!g) return; const y = g.point.y;
    _b.set(0, 0, 1).applyQuaternion(B.chest.q1); const onBack = _b.y > 0, yaw = Math.atan2((hd.x - pel.x) * (onBack ? -1 : 1), (hd.z - pel.z) * (onBack ? -1 : 1));
    this.rag.pose(1); const fw = onBack ? 0.26 : 0.05; _b.set(pel.x, y + 0.5, pel.z); _c.set(pel.x + Math.sin(yaw) * (fw + 0.3), y + 0.5, pel.z + Math.cos(yaw) * (fw + 0.3)); const room = this.phys.clear(_b, _c, GROUP.walk) ? fw : 0; this.pos.set(pel.x + Math.sin(yaw) * room, y + 0.02, pel.z + Math.cos(yaw) * room); this.prev.copy(this.pos); this.yaw = this.prevYaw = this.face = yaw; this.vel.set(0, 0, 0); _q.setFromAxisAngle(_c.set(0, 1, 0), yaw); this.rig.snapshot(_q, this.pos, onBack ? 'sit' : 'four');
    this.rag.dispose(); this.rag = null; this.solid(true); this.body.setTranslation({ x: this.pos.x, y: this.pos.y + H / 2, z: this.pos.z }, true); this.up = 1; this.crouch = 1; this.rig.crouch = 1; this.stateT = 1.4; if (this.state === 'walk' || this.state === 'flee') this.state = 'idle';
  }

  // ---- thinking
  alarm(by, where, sure) {
    if (this.dead || this.kind === 'dummy') return;
    if (!bob.alarm(this, by, where, sure)) return;
    if (by && this.hates(by) && this.inZone(where, sure ? 40 : 3)) { this.last.copy(where); if (sure) { this.target = by; this.aware = Math.max(this.aware, 0.6); this.seenT = game.time - 0.5; } else if (!this.target) { this.seenT = Math.max(this.seenT, game.time - 1); if (this.state !== 'hunt') { this.state = 'hunt'; this.path = null; this.stateT = 6; } } this.lookPoint(where); }
  }
  inZone(p, m = 0) { const z = this.zone; return !z || (p.x > z.x0 - m && p.x < z.x1 + m && p.z > z.z0 - m && p.z < z.z1 + m); }
  hates(o) { if (!o || o.dead || o === this) return false; if (o.kind === 'player') return this.team === 'hostile' && !game.opts.ignorePlayer; return false; }
  lookPoint(p) { this.lookAt = (this.lookAt || v3()).copy(p); this.lookT = game.time; }
  canSee(o, wide) {
    const e = this.head, ex = e.x, ey = e.y, ez = e.z, t = o.kind === 'player' ? o.center : o.chest, dx = t.x - ex, dy = t.y - ey, dz = t.z - ez, d = Math.hypot(dx, dy, dz); if (d > 62) return 0; if (!wide) { const f = (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / (Math.hypot(dx, dz) || 1); if (f < 0.1 && d > 3) return 0; }
    if (o.kind === 'player') {      // someone peeking shows only a head: see it, and shoot at that
      const body = this.phys.clear(_a.set(ex, ey, ez), _b.copy(t), GROUP.sight); this.atHead = !body && Math.abs(o.lean) > 0.3; if (body) return d; if (this.atHead) return this.phys.clear(_a.set(ex, ey, ez), o.eyePos(_b), GROUP.sight) ? d : 0;
    }
    return this.phys.clear(_a.set(ex, ey, ez), _b.copy(t), GROUP.sight) || this.phys.clear(_a.set(ex, ey, ez), _b.set(t.x, t.y + 0.45, t.z), GROUP.sight) ? d : 0;
  }
  goTo(p, speed) { this.path = this.mgr.nav.path(this.pos, p); this.pathI = 0; this.speed = speed; this.goal = p; this.stuckT = 0; return !!this.path; }
  think(dt) {
    this.stateT -= dt; const pl = game.player; if (this.kind === 'dummy') return; if (this.hero) { this.lookPoint(pl.eyePos(_a)); return; } if (bob.think(this, dt, pl)) this._soldier(dt, pl);
  }
  _civ(dt, pl) {
    this.fear = Math.max(0, this.fear - dt); const near = this.pos.distanceTo(pl.pos);
    if (this.state === 'idle') {
      this.wish.set(0, 0, 0); if (near < 7 && !pl.dead && this.canSee(pl, near < 3)) { this.lookPoint(pl.eyePos(_a)); if (near < 4.5) this.face = Math.atan2(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z); if (game.time - this.waveT > 26 && Math.random() < 0.3) { this.waveT = game.time; this.stateT = Math.max(this.stateT, 2.6); } } else if (game.time - (this.lookT || 0) > 2) this.lookAt = Math.random() < 0.5 ? null : v3(this.pos.x + rand(-6, 6), this.pos.y + rand(1, 2.2), this.pos.z + rand(-6, 6)), this.lookT = game.time;
      if (this.stateT <= 0) { const p = this.mgr.nav.random(this.pos.x, this.pos.z, 20); if (p && this.goTo(p, rand(1.2, 1.7))) { this.state = 'walk'; this.stateT = 25; } else this.stateT = 1; }
    } else if (this.state === 'walk') { if (!this.path || this.stateT <= 0) { this.state = 'idle'; this.stateT = rand(1.5, 5); this.path = null; } if (near < 5 && !pl.dead) this.lookPoint(pl.eyePos(_a)); else this.lookAt = null; }
    else if (this.state === 'flee') {
      this.lookAt = null; if (!this.path && this.stateT <= 0) { let best = null, bs = -1e9; for (let i = 0; i < 9; i++) { const p = this.mgr.nav.random(this.pos.x, this.pos.z, 26); if (!p) continue; const s = p.distanceTo(this.danger) - p.distanceTo(this.pos) * 0.35; if (s > bs) { bs = s; best = p; } } if (best) this.goTo(best, rand(4.3, 5)); this.stateT = 7; }
      if ((!this.path && this.stateT < 6.5) || this.fear <= 0) { this.path = null; this.state = this.fear > 0 ? 'cower' : 'idle'; this.stateT = rand(2.5, 5); }
    } else if (this.state === 'cower') { this.wish.set(0, 0, 0); if (this.stateT <= 0) { this.state = 'idle'; this.stateT = rand(1, 3); } }
    this.rig.cowerT = this.state === 'cower' ? 1 : 0; if (game.opts.aiFrozen) this.wish.set(0, 0, 0);
  }
  _soldier(dt, pl) {
    // who can he see?
    let best = null, bd = 1e9; const wide = this.state === 'fight' || this.state === 'hunt' || game.time - (this.lastHurt || -9) < 4;
    for (const o of [pl]) { if (!this.hates(o) || o.gone || (o.kind === 'player' && o.noclip) || !this.inZone(o.pos, this.target === o ? 14 : 5)) continue; const rd = this.pos.distanceTo(o.pos) * (o === this.target ? 0.7 : 1); if (rd > 60 || rd >= bd) continue; if (this.canSee(o, wide)) { best = o; bd = rd; } }
    if (best) { if (this.target !== best) { this.target = best; this.aware = Math.min(this.aware, 0.25); } this.seenT = game.time; this.last.copy(best.pos); this.aware = Math.min(1.6, this.aware + dt * lerp(3.4, 1.5, clamp(bd / 40, 0, 1))); if (this.state !== 'fight') { this.state = 'fight'; this.stateT = 0; this.path = null; this.mgr.shout(this, best); } }
    else if (this.target && (this.target.dead || this.target.gone || !this.hates(this.target))) { this.target = null; this.state = 'idle'; this.stateT = rand(0.4, 1.2); this.aware = 0; }
    this.sees = !!best; const T = this.target, since = game.time - this.seenT;
    if (this.dash && (this.state !== 'fight' || !this.path || !T || this.stateT <= 0 || this.pos.distanceTo(T.pos) < 17 || game.time - (this.lastHurt || -9) < 0.3)) { this.dash = false; this.path = null; this.stateT = Math.min(this.stateT, 0); }
    if (this.state === 'fight' && T) {
      if (since > 1.1) { this.state = 'hunt'; this.stateT = 9; this.path = null; }
      else if (this.stateT <= 0) { // pick the next little move
        const d = Math.max(0.1, this.pos.distanceTo(T.pos)), ux = (T.pos.x - this.pos.x) / d, uz = (T.pos.z - this.pos.z) / d, s = Math.random() < 0.5 ? 1 : -1; let fx = -uz * s, fz = ux * s; const adv = d > 17 ? 0.9 : d < 5 ? -0.9 : rand(-0.35, 0.35); fx += ux * adv; fz += uz * adv; const r = rand(2, 4.5); this.stateT = rand(0.8, 2); this.crouch = 0; this.path = null;
        if (d > 24 && this.inZone(T.pos) && game.time - (this.lastHurt || -9) > 1.5 && Math.random() < (this.hunter ? 0.85 : 0.4) && this.goTo(T.pos, rand(4.6, 5.2))) { this.dash = true; this.stateT = rand(1.6, 3); }  // sprint closer, then shoot again
        else if (Math.random() < 0.24) { this.crouch = Math.random() < 0.6 ? 1 : 0; this.stateT = rand(0.9, 1.8); } else { const n = this.mgr.nav, i = n.index(this.pos.x, this.pos.z), j = n.index(this.pos.x + fx * r, this.pos.z + fz * r); if (i >= 0 && j >= 0 && n._cell(i) && n._cell(j) && this.inZone(n.point(j)) && n.straight(i, j)) { this.path = [n.point(j)]; this.pathI = 0; this.speed = d > 20 ? 3.6 : 2.1; } else if (d > 14 && this.inZone(T.pos)) this.goTo(T.pos, 3.4); }
      }
    } else if (this.state === 'hunt') {
      this.crouch = 0; if (!this.path && this.stateT > 0 && this.pos.distanceTo(this.last) > 2.2 && this.inZone(this.last)) { if (!this.goTo(this.last, 4)) this.stateT = 0; }
      else if (!this.path) { if (game.time - (this.lookT || 0) > 1.1) { this.face = this.yaw + rand(-1.6, 1.6); this.lookT = game.time; } if (this.stateT <= 0 || !this.inZone(this.last) || (this.pos.distanceTo(this.last) <= 2.2 && this.stateT < 5)) { this.state = 'idle'; this.stateT = rand(0.5, 2); this.target = null; this.aware = 0; } }
    } else { // patrol
      this.crouch = 0; if (this.state === 'idle') { this.wish.set(0, 0, 0); if (this.stateT <= 0) { const p = this.hunter && !pl.dead && !game.opts.ignorePlayer ? pl.pos : this._stroll(24); if (p && this.goTo(p, this.hunter ? 4.3 : 1.7)) { this.state = 'walk'; this.stateT = 30; } else this.stateT = 1; } } else if (this.state === 'walk' && (!this.path || this.stateT <= 0)) { this.state = 'idle'; this.stateT = rand(0.6, 3); this.path = null; }
    }
    if (game.opts.aiFrozen) { this.path = null; this.wish.set(0, 0, 0); }
  }
  /** A place to walk to; guards pick one inside their own building. */
  _stroll(r) { const z = this.zone; if (!z) return this.mgr.nav.random(this.pos.x, this.pos.z, r); for (let i = 0; i < 8; i++) { const p = this.mgr.nav.random((z.x0 + z.x1) / 2, (z.z0 + z.z1) / 2, 11); if (p && this.inZone(p, -1)) return p; } return null; }

  // ---- fixed 60 Hz step
  step(dt) {
    this.tick++; if (this.tk) return; if (this.kind === 'me' && !this.dead) { this.prev.copy(this.pos); return; } if (this.dead) { this.deadT += dt; return; } if (this.drain && (this.health -= this.drain * dt) <= 0) { this.die({ kind: 'bleed', bone: this.woundAt?.bone, by: game.player }); return; } if (this.rag) { this._ragLife(dt); return; }
    this.prev.copy(this.pos); this.prevYaw = this.yaw; this.painT -= dt; if (this.up > 0) { this.up = Math.max(0, this.up - dt / 1.5); if (this.up < 0.32) this.crouch = 0; }
    this.thinkT -= dt; if (this.thinkT <= 0) { this.think(0.15); this.thinkT += 0.15; }
    // follow the path
    if (this.path && this.up <= 0) {
      const p = this.path[this.pathI], dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz), lastP = this.pathI === this.path.length - 1;
      if (d < (lastP ? 0.35 : 0.55)) { if (lastP) { this.path = null; this.wish.set(0, 0, 0); } else this.pathI++; }
      else { const s = lastP && this.speed > 2.5 && d < 1.2 ? this.speed * 0.6 : this.speed; this.wish.set(dx / d * s, 0, dz / d * s); }
      this.stuckT += dt; if (this.stuckT > 1.1) { if (this.stuckP.distanceTo(this.pos) < 0.25) { this.path = null; this.wish.set(rand(-1.5, 1.5), 0, rand(-1.5, 1.5)); this.stateT = Math.min(this.stateT, 0.3); if (this.grounded && Math.random() < 0.5) this.vel.y = 4.6; } this.stuckT = 0; this.stuckP.copy(this.pos); }
    } else if (this.state === 'fight' && !this.path) this.wish.set(0, 0, 0);
    if (this.up > 0.2 || (this.kind === 'dummy')) this.wish.set(0, 0, 0);
    // keep apart from each other
    let px = 0, pz = 0; for (const o of this.mgr.list) { if (o === this || o.rag) continue; const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d2 = dx * dx + dz * dz; if (d2 < 0.72 && Math.abs(this.pos.y - o.pos.y) < 1.5) { const d = Math.sqrt(d2) || 0.01; px += dx / d * (0.85 - d) * 5; pz += dz / d * (0.85 - d) * 5; } }
    const a = 1 - Math.exp(-9 * dt), wx = this.wish.x + (this.kind === 'dummy' ? 0 : px), wz = this.wish.z + (this.kind === 'dummy' ? 0 : pz); if (this.grounded) { this.vel.x += (wx - this.vel.x) * a; this.vel.z += (wz - this.vel.z) * a; }
    this._move(dt); this._turn(dt); if (this.isBob) bob.step(this, dt); if (this.armed && !(this.drawT > 0)) this._gunplay(dt);
    if (this.pos.y < -20) this.remove(true);
  }
  _turn(dt) {
    const sp = Math.hypot(this.vel.x, this.vel.z); let want = this.face; const T = this.target;
    if (this.state === 'fight' && T && !this.dash) want = Math.atan2(T.pos.x - this.pos.x, T.pos.z - this.pos.z); else if (sp > 0.5) want = this.face = Math.atan2(this.vel.x, this.vel.z); else if (this.lookAt && this.kind !== 'dummy') { const y = Math.atan2(this.lookAt.x - this.pos.x, this.lookAt.z - this.pos.z); if (Math.abs(wrapAngle(y - this.yaw)) > 1.15) want = this.face = y; }
    const d = wrapAngle(want - this.yaw), max = (this.state === 'fight' ? 6.5 : sp > 2.5 ? 7 : 3.6) * dt, t = clamp(d * (1 - Math.exp(-9 * dt)), -max, max); if (this.up <= 0.1) { this.yaw = wrapAngle(this.yaw + t); this.turn = t / dt; } else this.turn = 0;
  }
  _move(dt) {
    this.vel.y -= 17 * game.opts.gravity * dt; const v = this.vel, idle = this.grounded && Math.abs(v.x) + Math.abs(v.z) < 0.03 && v.y > -1; if (idle && this.tick % 12) { v.y = 0; this.speedNow = 0; return; }
    const c = this.mgr.cc; if (v.y > 0.5) c.disableSnapToGround(); else c.enableSnapToGround(0.35); if (this.grounded && v.y < 0) v.y = -1.5;
    const S = this.slope, vy = S && this.grounded && v.y <= 0 ? -(v.x * S.x + v.z * S.z) / S.y - 0.4 : v.y; this.slope = null;   // on a ramp, walk along its surface
    c.computeColliderMovement(this.col, _a.set(v.x * dt, vy * dt, v.z * dt), RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, GROUP.npcMove); const m = c.computedMovement(), was = this.grounded, fall = v.y;
    this.pos.x += m.x; this.pos.y += m.y; this.pos.z += m.z; this.grounded = c.computedGrounded() && v.y <= 0.5; if (this.grounded) { if (!was && fall < -13) { this.hurt(Math.round((-fall - 11) * 5), { dir: DOWN, force: 160, kind: 'fall' }); if (this.rag) return; } v.y = 0; }
    this.speedNow = Math.hypot(m.x, m.z) / dt; for (let i = 0, n = c.numComputedCollisions(); i < n; i++) { const h = c.computedCollision(i), b = h?.collider?.parent(), N = h?.normal1; if (N && N.y > 0.6 && N.y < 0.995) this.slope = { x: N.x, y: N.y, z: N.z }; if (b?.isDynamic() && h.normal1.y < 0.5) { const j = Math.min(b.mass(), 30) * 0.35; b.applyImpulseAtPoint({ x: -h.normal1.x * j, y: 0, z: -h.normal1.z * j }, h.witness1, true); } }
    for (const p of game.world.pads) if (v.y < 2 && Math.abs(this.pos.y - p.y) < 0.35 && Math.hypot(this.pos.x - p.x, this.pos.z - p.z) < p.r) { v.y = p.vy * 0.9; this.grounded = false; p.flash = 1; }
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + H / 2, z: this.pos.z });
  }
  _gunplay(dt) {
    const T = this.target, fight = this.state === 'fight' && T && !this.dash && game.time - this.seenT < 1.1 && this.up <= 0.1 && !game.opts.aiFrozen; this.aim = damp(this.aim, fight && this.reloadT <= 0 ? 1 : 0, 8, dt);
    if (T) { const e = _a.set(this.pos.x, this.pos.y + 1.45 - this.rig.crouch * 0.36, this.pos.z), t = T.kind === 'player' ? (this.atHead && Math.abs(T.lean) > 0.3 ? T.eyePos(_h).setY(_h.y - 0.1) : T.center) : T.chest, dx = t.x - e.x, dy = t.y - e.y, dz = t.z - e.z, k = 1 - Math.exp(-11 * dt); this.aimP += (Math.atan2(dy, Math.hypot(dx, dz)) - this.aimP) * k; this.aimY += (clamp(wrapAngle(Math.atan2(dx, dz) - this.yaw), -0.9, 0.9) - this.aimY) * k; }
    if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) this.mag = this.G.mag; return; } if (this.mag <= 0) { this.reloadT = 2.3; this.burst = 0; game.audio?.play('magOut', { gain: 0.5, pos: this.pos, ref: 4 }); game.audio?.play('seat', { gain: 0.5, pos: this.pos, ref: 4, delay: 1.7 }); return; }
    this.shotT -= dt; if (!fight || !this.sees || this.aware < 1 || this.aim < 0.9) return;
    if (this.burst <= 0) { if (this.shotT <= 0) this.burst = this.G.pellets ? 1 : (rand(3, 7)) | 0; return; } if (this.shotT > 0) return;
    this.shotT = Math.max(0.07, 62 / this.G.rpm); this.burst--; this.mag--; if (this.burst <= 0) this.shotT = rand(0.35, 1.05); this._fire(T);
  }
  _fire(T) {
    const from = _c.set(this.pos.x, this.pos.y + 1.46 - this.rig.crouch * 0.36, this.pos.z), t = T.kind === 'player' ? (this.atHead && Math.abs(T.lean) > 0.3 ? T.eyePos(_h).setY(_h.y - 0.1) : T.center) : T.chest, d = from.distanceTo(t), tv = Math.hypot(T.vel.x, T.vel.z), err = (1.25 + clamp(tv / 7, 0, 1) * 1.7 + (this.speedNow > 1 ? 0.6 : 0)) * DEG * (T.kind === 'player' ? 1.15 + clamp((this.mgr.heat - 3) / 7, 0, 1.4) : 0.9), dir = v3(t.x - from.x, t.y - from.y, t.z - from.z).normalize(); const r = err * Math.sqrt(-2 * Math.log(1 - Math.random() * 0.98)), an = rand(6.283);
    _a.set(-dir.z, 0, dir.x).normalize(); _b.crossVectors(dir, _a); dir.addScaledVector(_a, Math.cos(an) * r).addScaledVector(_b, Math.sin(an) * r).normalize();
    const hit = this.phys.ray(from, dir, 120, GROUP.npcBullet); let tHit = hit ? hit.t : 120; const owner = hit?.owner, pt = hit ? hit.point.clone() : null, nr = hit ? hit.normal.clone() : null, col = hit?.collider, n = this.mgr.raycast(from, dir, tHit, o => o !== this && o.team !== this.team);
    if (T.kind === 'player') this.mgr.heat++; const m = this.muzzle; game.fx.npcFlash(m, dir); game.audio?.npcShot(m, clamp(this.G.snd[1] * (this.G.snd[0] === 'heavy' ? 0.72 : 1), 0.6, 1.3)); const hurts = this.G.pellets ? 3.4 * clamp(1.35 - d / 16, 0.15, 1.2) : this.G.dmg / 27; this.rig.kick.kick(1.4); this.mgr.noise(this.pos, 30, this); game.fx.flash(_a.copy(m).addScaledVector(dir, 0.5), '#ffb368', 9, 0.05);
    const end = n ? n.point : pt || from.clone().addScaledVector(dir, 90); if (this.mag % 2 === 0 || d > 20) game.fx.tracer(m, end, [1, 0.62, 0.35]);
    if (n) { n.npc.hurt((n.part === 'head' ? 34 : 15) * hurts, { dir, point: n.point, part: n.part, bone: n.bone, force: 24, by: this, cal: calibre(this.gunId) }); game.fx.hitFord(n.point, dir, n.part === 'head'); }
    else if (owner?.kind === 'player') owner.damage(rand(4, 7) * hurts, this.pos); else if (hit) { if (owner?.npc) { owner.npc.hurt(0, { dir, point: pt, force: 20, bone: owner.bone }); } else { game.fx.impact(pt, nr, owner, owner?.metal); const b = col.parent(); if (b?.isDynamic()) b.applyImpulseAtPoint({ x: dir.x * 18, y: dir.y * 18, z: dir.z * 18 }, pt, true); owner?.onHit?.({ point: pt, normal: nr }, dir, 18, this); } if (T.kind === 'player' && T.eyePos(_a).distanceTo(pt) < 3) game.player.shake(0.05); }
  }
  _ragLife(dt) { const r = this.rag; if (this.held) { this.getUpT = 0; return; } const calm = r.still > 0.55 || (r.age > 5 && r.speed < 1.2); this.getUpT = calm && !(this.drain > 10) && r.grounded() ? this.getUpT + dt : 0; if (this.getUpT > 0.5) { this.getUpT = 0; this._standUp(); } else { const p = r.bodies.root.p1; this.pos.set(p.x, p.y - 0.5, p.z); if (p.y < -20) this.remove(true); } }

  // ---- once per picture
  _place(alpha) { const r = this.rig.root; r.position.lerpVectors(this.prev, this.pos, alpha); r.rotation.set(0, this.prevYaw + wrapAngle(this.yaw - this.prevYaw) * alpha, 0); }
  frame(alpha, dt, near) {
    const rig = this.rig;
    if (this.set && this.fadeDir) { this.fadeT += dt; const k = clamp(this.fadeT / this.fadeDur, 0, 1); this.set.k.value = this.fadeDir > 0 ? k * 1.12 : 1.12 * (1 - k); this.set.y.value = this.rag ? this.rag.bodies.root.p1.y - 0.9 : this.pos.y; if (k >= 1) { if (this.fadeDir > 0 && this.wounds) { this.fadeDir = 0; this.set.k.value = 3; } else if (this.fadeDir > 0) this._wear(false); else { this.dispose(); return; } } }
    if (!near) { if (!this.rag) this._place(alpha); return; }
    if (this.rag) { this.rag.pose(alpha); if (this.caps.length) game.fx.gore.place(this); this._hat(); if (this.isBob) this._talk(rig, dt); rig._express(dt, { lookY: 0, lookP: 0 }); return; }
    this._place(alpha); const v = _d.copy(this.vel); v.y = 0; const sp = this.grounded ? Math.min(v.length(), this.speedNow + 0.4) : 0; this.toBody(v, _b); const l = Math.hypot(_b.x, _b.z) || 1; let lx = 0, ly = 0, lp = 0; const T = this.target;
    const lookT = this.state === 'fight' && T ? (T.kind === 'player' ? T.eyePos(_c) : _c.copy(T.head)) : this.lookAt; if (lookT) { const hx = lookT.x - this.pos.x, hy = lookT.y - this.pos.y - 1.62, hz = lookT.z - this.pos.z; ly = wrapAngle(Math.atan2(hx, hz) - this.yaw); lp = Math.atan2(hy, Math.hypot(hx, hz)); if (Math.abs(ly) > 1.9) ly = 0; }
    if (this.tk) { ly = 0; lp = this.kind === 'me' ? 0 : 0.42 * clamp((this.tk.t - 0.25) / 0.3, 0, 1); }
    const af = this.tk ? 'pain' : this.kind === 'dummy' ? 'calm' : this.painT > 0 ? 'pain' : this.mode === 'fight' ? 'angry' : this.begging || this.fear > 0 || this.state === 'cower' ? 'fear' : game.time - this.waveT < 2.4 ? 'happy' : 'calm'; rig.setFace(FACE[af]); if (this.isBob) this._talk(rig, dt);
    rig.beg = damp(rig.beg, this.begging && this.up <= 0 ? 1 : 0, 7, dt); rig.kneel = damp(rig.kneel, this.kneeling && this.up <= 0 ? 1 : 0, 4.5, dt); rig.punch = this.punchT > 0 ? Math.sin(clamp((0.75 - this.punchT) / 0.5, 0, 1) * Math.PI) : 0; rig.fists = damp(rig.fists, this.fists && this.mode === 'fight' ? 1 : 0, 8, dt); rig.swing = this.swing; rig.wave = damp(rig.wave, game.time - this.waveT < 2 && sp < 0.3 ? 1 : 0, 8, dt); rig.trigger = this.burst > 0;
    rig.pose({ dt, speed: sp, dirX: _b.x / l, dirZ: sp > 0.05 ? _b.z / l : 1, turn: this.turn, aim: this.armed ? this.aim : 0, aimPitch: this.aimP, aimYaw: this.aimY, armed: this.armed, lookY: ly, lookP: lp, crouch: this.crouch, cower: rig.cowerT || 0, ground: rig.lod === 0 && this.grounded ? this._foot : null });
    if (this.up > 0) rig.mixGetUp(this.up); if (this.tk) this.tk.pose(this); this._hat();
    if (this.armed) { this.muzzle.copy(rig.muzzle).applyQuaternion(rig.root.quaternion).add(rig.root.position); }
    const ph = Math.floor(rig.phase * 2); if (ph !== this.stepPh) { this.stepPh = ph; if (sp > 1) game.audio?.npcStep(this.pos, clamp(sp / 5, 0.25, 1)); }
  }
  /** The jaw follows the sound of the voice. */
  _talk(rig, dt) { if (this.said) { rig.faceT.jawOpen = Math.max(rig.faceT.jawOpen * 0.3, this.mouth * 0.75); rig.face.jawOpen = rig.faceT.jawOpen; if (this.mouth > 0.1) rig.faceT.stretch = Math.max(rig.faceT.stretch, 0.25); } else if (this.mouth) this.mouth = 0; }
  _hat() { if (!this.hat) return; if (this.cut.has(1) || this.cut.has('burst')) this.hat.visible = false; const R = this.rig; this.hatOn.position.copy(R.P.head); this.hatOn.quaternion.copy(R.R.head); }
  _foot = p => { const r = this.rig.root, h = this.phys.ray(_a.copy(p).setY(0.45).applyQuaternion(r.quaternion).add(r.position), DOWN, 0.85, GROUP.ground); return h ? clamp(0.45 - h.t, -0.35, 0.35) : 0; };

  remove(now) { if (this.gone) return; this.gone = true; game.voice?.hush(this); if (this.hat) this.hat.visible = false; if (this.mark) this.mark.visible = false; if (now) { this.dispose(); return; } if (this.set) { this.fadeDur = 0.7; this.fadeDir = -1; this.fadeT = this.fadeDur * (1 - clamp(this.set.k.value / 1.12, 0, 1)); } else this._fade(-1, 0.7, '#ffa348'); }
  dispose() { if (this.disposed) return; this.disposed = this.gone = true; if (this.set) this._wear(false); this.rag?.dispose(); this.rag = null; this.phys.removeBody(this.body); this.rig.dispose(); }
}

export class Npcs {
  constructor(scene, phys, model) {
    this.scene = scene; this.phys = phys; this.model = model; this.list = []; this.ids = 0; this.nav = new Nav(phys); this.max = 24; this.dissolve = new Dissolve(model.mats); this.bob = bobModel(model); this.dissolve2 = new Dissolve(this.bob.mats); this.respawns = []; this.heat = 0; /* shots aimed at the player lately: the more, the wider they go */ this.waves = null; this.frustum = new THREE.Frustum(); this.sphere = new THREE.Sphere(v3(), 1.3);
    const c = this.cc = phys.world.createCharacterController(0.02); c.setUp({ x: 0, y: 1, z: 0 }); c.enableAutostep(0.38, 0.1, true); c.setMaxSlopeClimbAngle(54 * DEG); c.setMinSlopeSlideAngle(58 * DEG);
    const mark = (col, draw) => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = col; x.strokeStyle = 'rgba(10,14,18,.75)'; x.lineWidth = 5; x.beginPath(); draw(x); x.closePath(); x.stroke(); x.fill(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false }); };
    this.mark = { hostile: mark('#f0523c', x => { x.moveTo(32, 10); x.lineTo(52, 32); x.lineTo(32, 54); x.lineTo(12, 32); }) };
  }
  setMe(model) { this.me = model; this.dissolve3 = new Dissolve(model.mats); }
  get alive() { return this.list.filter(n => !n.dead && !n.gone); }
  spawn(kind, pos, yaw = 0, opts = {}) {
    const live = this.list.filter(n => !n.gone && n.kind !== 'me'); if (live.length >= this.max) { const old = live.find(n => n.dead) || (opts.force ? live[0] : null); if (!old) { game.ui?.toast(`Limit reached: ${this.max} people`); return null; } old.remove(); }
    const n = new Ford(this, kind, pos, yaw, opts.gun); Object.assign(n, opts.set || {}); this.list.push(n); game.fx.puff(_a.set(pos.x, pos.y + 0.9, pos.z), n.team === 'hostile' ? [1, 0.4, 0.25] : [1, 0.62, 0.25], 26, 0.6); if (!opts.quiet) game.audio?.play('spawn', { gain: 0.5, pos }); return n;
  }
  shout(n, target) { for (const o of this.list) if (o !== n && o.team === n.team && o.armed && !o.dead && !o.target && o.pos.distanceTo(n.pos) < 16) { o.last.copy(target.pos); if (o.state !== 'fight') { o.state = 'hunt'; o.stateT = 7; o.path = null; } } }
  noise(pos, r, by) {
    for (const n of this.list) { if (n.dead || n === by || n.rag) continue; const d = n.pos.distanceTo(pos); if (d > r) continue; if (!n.isBob || n.hero) continue; if (n.mode !== 'fight') { if (r >= 25 && d < 24 && by === game.player) n.alarm(by, pos, false); } else if (n.hates(by)) n.alarm(by, pos, false); }
  }
  nearest(p, r, ok) { let b = null, bd = r; for (const n of this.list) { if (n.dead || n.gone || n.rag) continue; const d = Math.hypot(n.pos.x - p.x, n.pos.y + 0.9 - p.y, n.pos.z - p.z); if (d < bd && (!ok || ok(n))) { bd = d; b = n; } } return b; }
  raycast(o, d, max, ok) {
    let best = null; for (const n of this.list) {
      if (n.dead || n.gone || n.rag || (ok && !ok(n))) continue; const cx = n.pos.x - o.x, cy = n.pos.y + 0.9 - o.y, cz = n.pos.z - o.z, t = cx * d.x + cy * d.y + cz * d.z; if (t < -1.2 || t > max + 1.2) continue; const dx = cx - d.x * t, dy = cy - d.y * t, dz = cz - d.z * t; if (dx * dx + dy * dy + dz * dz > 1.3) continue;
      const P = n.rig.P, q = _q.copy(n.rig.root.quaternion).invert(), oo = _a.copy(o).sub(n.rig.root.position).applyQuaternion(q), dd = _b.copy(d).applyQuaternion(q); const test = (a, b, r, part, bone) => { const h = rayCapsule(oo, dd, a, b, r); if (h < max && (!best || h < best.t)) best = { npc: n, t: h, part, bone }; };
      _c.set(0, 0.075, 0.03).applyQuaternion(n.rig.R.head).add(P.head); _d.set(0, 0.15, 0.03).applyQuaternion(n.rig.R.head).add(P.head); test(_c, _d, 0.112, 'head', 'head'); _c.set(0, 0.1, 0).applyQuaternion(n.rig.R.chest).add(P.chest); test(P.spine1, _c, 0.165, 'chest', 'chest'); test(P.hipL, P.hipR, 0.115, 'chest', 'root');
      for (const s of ['L', 'R']) { test(P['hip' + s], P['knee' + s], 0.08, 'limb', 'hip' + s); test(P['knee' + s], P['ankle' + s], 0.06, 'limb', 'knee' + s); test(P['shoulder' + s], P['elbow' + s], 0.058, 'limb', 'shoulder' + s); test(P['elbow' + s], P['wrist' + s], 0.05, 'limb', 'elbow' + s); }
    }
    if (best) best.point = v3().copy(d).multiplyScalar(best.t).add(o); return best;
  }
  /** Push and hurt everyone around a point. */
  blast(p, r, dmg, power, by) {
    for (const n of [...this.list]) { if (n.gone) continue; const c = n.rag ? n.rag.center : _c.set(n.pos.x, n.pos.y + 1, n.pos.z), d = c.distanceTo(p); if (d > r) continue; const k = 1 - d / r; const dir = v3().copy(c).sub(p).setY(0).normalize(); dir.y = 0.55; dir.normalize(); const was = !!n.rag; if (dmg) n.hurt(dmg * k * (n.kind === 'player' ? 1 : 1.4), { dir, force: 0, kind: 'blast', by }); if (!n.rag && !n.gone) n.knock({ dir, force: 1 }); n.rag?.impulseAll(q => v3().copy(q).sub(p).normalize().multiplyScalar(power * k).add(_a.set(0, power * k * 0.45, 0))); if (n.dead) game.fx.gore.blast(n, k, p); if (was && n.dead) n.deadT = Math.min(n.deadT, 4); }
  }
  onDeath(n, o) {
    if (n.kind === 'me') { for (const w of this.list) if (w.isBob && !w.hero && w.mode !== 'fight') bob.witness(w, n); return; }
    if (o.by === game.player) { game.ui?.kill(n, o); game.weapon.kills++; if (n.mode === 'fight') game.shop?.onKill(o); } for (const w of this.list) if (w.isBob && !w.hero) bob.witness(w, n); if (n.home) { const h = n.home; this.respawns.push({ t: h.wait || 4, h, kind: n.kind }); } game.onNpcDeath?.(n, o);
    const dead = this.list.filter(x => x.dead && !x.gone && x.kind !== 'me'); if (dead.length > (game.maxBodies || 8)) dead.sort((a, b) => b.deadT - a.deadT)[0].remove();
  }
  step(dt) {
    if (this.nav.count) this.nav.work(0.5); this.heat *= 1 - dt / 0.6; for (const n of this.list) if (!n.gone) n.step(dt); for (const n of this.list) game.fx.gore.ford(n, dt); game.fx.gore.step(dt);
    for (const n of this.list) if (n.dead && !n.gone && n.deadT > (n.home ? 5 : 24) && !n.held) n.remove();
    for (let i = this.respawns.length - 1; i >= 0; i--) { const r = this.respawns[i]; r.t -= dt; if (r.t <= 0) { this.respawns.splice(i, 1); if (r.h.zone && game.player.pos.x > r.h.zone.x0 - 4 && game.player.pos.x < r.h.zone.x1 + 4 && game.player.pos.z > r.h.zone.z0 - 4 && game.player.pos.z < r.h.zone.z1 + 4) { this.respawns.push({ ...r, t: 3 }); continue; } this.spawn(r.kind, r.h.pos, r.h.yaw, { quiet: true, set: { home: r.h, zone: r.h.zone } }); } }
    const pl = game.player; if (!game.moves?.kick && (pl.sliding || (pl.sprinting && !pl.grounded))) { const n = this.nearest(_o.copy(pl.pos).setY(pl.pos.y + 0.9), 0.95); if (n && Math.hypot(pl.vel.x, pl.vel.z) > 5) { _d.copy(pl.vel).normalize(); n.hurt(12, { dir: _d, force: 230, kind: 'tackle', by: pl, point: _a.set(n.pos.x, n.pos.y + 0.45, n.pos.z) }); game.audio?.play('smack', { gain: 0.6 }); pl.vel.multiplyScalar(0.8); pl.shake(0.2); } }
  }
  /** Hit so hard that nothing holds together. */
  burst(n, dir, by) {
    if (n.gone || n.pieces) return; if (game.tools?.held?.npc === n) game.tools.drop(); const G = game.fx.gore, d = v3().copy(dir).negate().setY(0.7).normalize(); if (!n.rag) n.knock({ force: 0 }); if (!n.rag) return; const c = n.rag.center.clone(); if (!n.dead) n.hurt(999, { dir: dir.clone(), point: c, part: 'chest', bone: 'chest', force: 0, kind: 'crush', by }); if (!n.rag || n.gone) return;
    if (G.on) { G.shred(n, _d.copy(c).addScaledVector(dir, 0.6).clone(), 1); G.gib(n, d); } else game.fx.puff(c, undefined, 40, 0.6); const e = pl => Math.max(0, 1 - pl.pos.distanceTo(c) / 14); game.player.shake(0.7 * e(game.player)); game.audio?.play('body', { gain: 1, pos: c, ref: 9, rate: 0.7 }); game.noise?.(c, 16, by);
  }
  /** A body that is stopped short by the ground, a wall or a thing pays for the speed it had. */
  _impact(n, dt) {
    const r = n.rag; if (n.kind === 'me' || n.pieces) return; if (n.held) n.thrown = game.time; let L = 0, at = null, dir = null, bone = 'chest';
    // how the whole body really moved, not how hard it is being pulled
    const v = _b.set(0, 0, 0), top = r.top ||= v3(), s = top.length(); let m = 0; for (const b of r.list) { if (r.loose.has(b.bone)) continue; m += b.d.mass; v.addScaledVector(b.p1, b.d.mass).addScaledVector(b.p0, -b.d.mass); } v.divideScalar(m * dt); const now = v.length();
    if (s > 6 && r.age > 0.06 && now < s * 0.6 && s - v.dot(top) / s > 0.4 * s) { L = s; dir = v3().copy(top).divideScalar(s); let near = 9; for (const k of IMPACT) { const b = r.bodies[k]; if (!b || r.loose.has(k)) continue; const hit = this.phys.ray(_a.copy(b.p1).addScaledVector(dir, -0.15), dir, 0.55, GROUP.ground); if (hit && hit.t < near) { near = hit.t; at = hit; bone = k; } } }
    if (at) L *= clamp(-dir.dot(at.normal) * 1.25, 0.3, 1);
    if (at) top.set(0, 0, 0); else if (now >= s * 0.97 && now < 45) { top.copy(v); r.since = 0; } else if ((r.since = (r.since || 0) + dt) > 0.17) top.multiplyScalar(Math.exp(-dt / 0.12));
    n.impT = (n.impT || 0) - dt; if (!at || L < 6.5 || n.impT > 0 || game.moves?.flying.some(f => f.n === n)) return; n.impT = 0.22; const G = game.fx.gore, by = game.time - (n.thrown ?? -99) < 5 ? game.player : undefined, pt = at.point.clone(), nr = at.normal.clone(), c = r.bodies[bone].p1.clone(), was = n.dead;
    game.audio?.play('body', { gain: clamp(L / 13, 0.4, 1), pos: pt, ref: 8 }); game.audio?.play('smack', { gain: clamp(L / 15, 0.3, 1), rate: 0.6, pos: pt, ref: 8 }); if (G.on) { G.stain(pt, nr, clamp(L * 0.12, 0.7, 2.4), 0, at.owner); if (L > 9) { G.spray(pt, nr, L * 0.17); G.throwDrops(_b.copy(pt).addScaledVector(nr, 0.1).clone(), nr, Math.round(L), 1, 3 + L * 0.3, 0.9, 0.26); } }
    n.slam = L; if (L > 12.5) { this.burst(n, dir, by); if (G.on) for (let i = 0; i < 3; i++) G.stain(_b.copy(pt).add(_c.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).projectOnPlane(nr)).clone(), nr, rand(1.2, 2.2), i % 2, at.owner); }
    else { n.hurt((L - 5.5) * (L - 5.5) * 1.8 * (bone === 'head' ? 1.5 : 1), { dir, point: c, part: bone === 'head' ? 'head' : 'chest', bone: bone === 'head' ? 'head' : 'chest', force: 0, kind: 'crush', by }); if (n.dead && G.on && L > 11) for (const k of [2, 3, 4, 5, 6, 7, 8, 9]) if (Math.random() < (L - 10) * 0.13) G.sever(n, k, nr); }
    if (!was && by) game.ui?.hitmark(n.dead, false);
  }
  afterPhysics(dt) {
    const pl = game.player; for (const n of this.list) {
      if (!n.rag) continue; const r = n.rag; r.step(dt); this._impact(n, dt); if (!n.rag) continue; const c = r.center;
      // walking through a body nudges it aside; a body thrown hard enough bowls others over
      const dx = c.x - pl.pos.x, dz = c.z - pl.pos.z; if (!pl.noclip && !n.held && dx * dx + dz * dz < 2.2 && Math.abs(c.y - pl.pos.y) < 1.5) { const sp = Math.hypot(pl.vel.x, pl.vel.z); if (sp > 0.5) for (const b of r.list) { const x = b.p1.x - pl.pos.x, z = b.p1.z - pl.pos.z, d = Math.hypot(x, z) || 0.01; if (d < 0.46 && b.p1.y > pl.pos.y - 0.2 && b.p1.y < pl.pos.y + 1.7) { const j = b.body.mass() * Math.min(sp, 5) * 0.16 * (1 - d / 0.6); b.body.applyImpulse({ x: x / d * j, y: j * 0.25, z: z / d * j }, true); } } }
      if (r.speed > 5.5 && r.age > 0.12) { const o = this.nearest(c, 1.15); if (o && o !== n && game.time - (o.bowled || -9) > 0.6) { o.bowled = game.time; const v = r.bodies.chest.body.linvel(); _d.set(v.x, v.y, v.z).normalize(); const fast = Math.max(0, r.speed - 9); if (r.speed > 15) { this.burst(o, _d.clone(), pl); continue; } o.hurt(clamp(r.speed * 3 + fast * fast * 3, 10, 170), { dir: _d.clone(), force: 60 + r.speed * 22, kind: 'crush', by: pl, point: v3(o.pos.x, clamp(c.y, o.pos.y + 0.5, o.pos.y + 1.5), o.pos.z) }); if (!o.rag && !o.gone) o.knock({ dir: _d.clone(), force: 200 }); game.audio?.play('smack', { gain: 0.6, pos: o.pos }); } }
    }
  }
  frame(alpha, dt) { const tags = !settings.bodycam; for (const k in this.mark) this.mark[k].visible = tags;
    const cam = game.camera, zoom = Math.tan(cam.fov * DEG / 2) / (settings.bodycam ? 0.56 * (1 + BEND) : 0.56), q = game.quality || {}; this.frustum.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let full = 0; this.fr = (this.fr || 0) + 1;
    for (const n of this.list) { const p = n.rag ? n.rag.center : n.pos; n.dist = Math.hypot(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z) * zoom; } this.list.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < this.list.length; i++) {
      const n = this.list[i], d = n.dist, rag = !!n.rag; this.sphere.center.copy(rag ? n.rag.center : n.pos); if (!rag) this.sphere.center.y += 0.9; const seen = d < 6 || this.frustum.intersectsSphere(this.sphere); let lod = d < (q.lod0 ?? 11) && full < (q.full ?? 5) ? 0 : d < (q.lod1 ?? 30) ? 1 : 2; if (lod === 0) full++;
      if ((!n.set || (n.wounds && !n.fadeDir)) && n.rig.lod !== lod) { n.rig.setLod(lod); if (lod === 2) n.rig.lods[2][0].material = n.set ? n.set.m.low : n.lowMat; } const shadow = d < 34 * zoom; n.rig.root.visible = (seen || shadow) && !n.hidden; const every = lod === 2 ? (d > 60 ? 3 : 2) : 1; n.acc = (n.acc || 0) + dt; const go = (seen || (shadow && this.fr % 2 === 0)) && (every === 1 || (this.fr + i) % every === 0); n.frame(alpha, go ? n.acc : 0, go); if (go) n.acc = 0; else if (n.set && !n.disposed) { n.fadeT += dt; }
    }
    this.list = this.list.filter(n => !n.disposed);
  }
  clear(ok = () => true) { for (const n of this.list) if (ok(n)) n.remove(); this.respawns = this.respawns.filter(r => !ok(r)); }
}
const _m = new THREE.Matrix4();
