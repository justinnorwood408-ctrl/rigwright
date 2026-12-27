// A physics body for Ford: sixteen parts held together by joints with human limits.
import { THREE, clamp, v3, DEG } from './core.js';
import { RAPIER, GROUP } from './physics.js';

const S = [['L', 1], ['R', -1]], _v = v3(), _q = new THREE.Quaternion(), _p = v3(), _w = v3(), _p2 = v3();
// bone, mass, shape, hit zone. Shapes are given in the rest pose (metres, model space).
function parts(rest) {
  const box = (bone, mass, c, h, part) => ({ bone, mass, c: v3(...c), box: h, part }), cap = (bone, mass, a, b, r, part, pad = 0) => { const A = rest[a].p, B = rest[b].p, d = v3().subVectors(B, A), l = d.length(); return { bone, mass, c: v3().addVectors(A, B).multiplyScalar(0.5), hh: Math.max(0.01, l / 2 - r + pad), r, q: new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.normalize()), part }; };
  const list = [
    box('root', 11, [0, 0.965, 0.012], [0.15, 0.1, 0.1], 'chest'), box('spine2', 9, [0, 1.175, 0.0], [0.135, 0.1, 0.095], 'chest'), box('chest', 17, [0, 1.375, -0.005], [0.155, 0.125, 0.11], 'chest'),
    { bone: 'head', mass: 5.5, c: v3(0, 1.69, 0.035), hh: 0.035, r: 0.1, q: new THREE.Quaternion(), part: 'head' },
  ];
  for (const [s, sg] of S) list.push(cap('hip' + s, 8.5, 'hip' + s, 'knee' + s, 0.07, 'limb', -0.01), cap('knee' + s, 4, 'knee' + s, 'ankle' + s, 0.05, 'limb'), box('ankle' + s, 1.3, [sg * 0.152, 0.036, 0.062], [0.042, 0.034, 0.12], 'limb'), cap('shoulder' + s, 2.5, 'shoulder' + s, 'elbow' + s, 0.046, 'limb'), cap('elbow' + s, 1.7, 'elbow' + s, 'wrist' + s, 0.04, 'limb'), { ...cap('wrist' + s, 0.8, 'wrist' + s, 'f21' + s, 0.036, 'limb', 0.03) });
  return list;
}
const JOINTS = rest => {
  const L = [['spine2', 'root', v3(0, 1.08, 0), [-22, 38], [-22, 22], [-20, 20]], ['chest', 'spine2', v3(0, 1.275, -0.02), [-14, 30], [-24, 24], [-18, 18]], ['head', 'chest', v3(0, 1.53, 0), [-38, 48], [-58, 58], [-32, 32]]];
  for (const [s, sg] of S) {
    const m = (a, b) => (sg > 0 ? [a, b] : [-b, -a]);
    L.push(['hip' + s, 'root', rest['hip' + s].p, [-115, 22], [-32, 32], m(-16, 46)], ['knee' + s, 'hip' + s, rest['knee' + s].p, [-1, 138], 'x'], ['ankle' + s, 'knee' + s, rest['ankle' + s].p, [-22, 38], [-14, 14], [-14, 14]],
      ['shoulder' + s, 'chest', rest['shoulder' + s].p, [-125, 48], [-70, 70], m(-42, 92)], ['elbow' + s, 'shoulder' + s, rest['elbow' + s].p, [-30, 104], 'elbow' + s], ['wrist' + s, 'elbow' + s, rest['wrist' + s].p, [-42, 42], [-30, 30], [-42, 42]]);
  }
  return L;
};

export class Ragdoll {
  /** Build from the pose the rig is in right now. */
  constructor(phys, rig, vel, owner) {
    this.owner = owner; this.phys = phys; this.rig = rig; const W = phys.world, M = rig.M, D = M.ragdoll ||= { parts: parts(M.rest), joints: JOINTS(M.rest) }; this.bodies = {}; this.list = []; this.joints = {}; this.loose = new Set(); this.age = 0; this.still = 0;
    const rq = rig.root.quaternion, rp = rig.root.position; this.rootOff = v3().subVectors(M.rest.root.p, D.parts[0].c);
    for (const d of D.parts) {
      const q = rq.clone().multiply(rig.R[d.bone]), p = v3().subVectors(d.c, M.rest[d.bone].p).applyQuaternion(rig.R[d.bone]).add(rig.P[d.bone]).applyQuaternion(rq).add(rp);
      const b = W.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(q).setLinvel(vel.x, vel.y, vel.z).setLinearDamping(0.08).setAngularDamping(1.6).setCcdEnabled(d.bone === 'root' || d.bone === 'head'));
      const c = (d.box ? RAPIER.ColliderDesc.cuboid(...d.box) : RAPIER.ColliderDesc.capsule(d.hh, d.r).setRotation(d.q)).setMass(d.mass).setFriction(0.85).setRestitution(0.02).setCollisionGroups(GROUP.rag).setActiveHooks(RAPIER.ActiveHooks.FILTER_CONTACT_PAIRS);
      const rec = { idx: this.list.length, d, bone: d.bone, body: b, part: d.part, npc: owner, rag: this, off: d.c, p0: p.clone(), q0: q.clone(), p1: p.clone(), q1: q.clone(), onHit: null }; phys.own(W.createCollider(c, b), rec); this.bodies[d.bone] = rec; this.list.push(rec);
    }
    for (const [a, b, at, lim, ly, lz] of D.joints) {
      const A = this.bodies[b], B = this.bodies[a], an = v3().subVectors(at, A.off), bn = v3().subVectors(at, B.off); let j;
      if (typeof ly === 'string') {
        let ax = v3(1, 0, 0); if (ly !== 'x') { const s = ly.slice(-1), r = M.rest; ax = v3().crossVectors(v3().subVectors(r['elbow' + s].p, r['shoulder' + s].p), v3().subVectors(r['wrist' + s].p, r['elbow' + s].p)).normalize(); }
        j = W.createImpulseJoint(RAPIER.JointData.revolute(an, bn, ax), A.body, B.body, true); j.setLimits(lim[0] * DEG, lim[1] * DEG); j.configureMotorVelocity(0, 0.5);
      } else {
        j = W.createImpulseJoint(RAPIER.JointData.spherical(an, bn), A.body, B.body, true); const raw = j.rawSet, k = a.startsWith('shoulder') || a.startsWith('wrist') ? 0.35 : 1.6;
        [lim, ly, lz].forEach((l, i) => { raw.jointSetLimits(j.handle, 3 + i, l[0] * DEG, l[1] * DEG); raw.jointConfigureMotorVelocity(j.handle, 3 + i, 0, k); });
      }
      j.setContactsEnabled(false); this.joints[a] = j;
    }
    // which parts of the same body may touch: forearms and hands with torso, head and thighs; one leg with the other
    this.apart = new Uint8Array(256); this.pairs = []; const limb = /^(elbow|wrist)/, leg = /^(hip|knee|ankle)/;
    for (const A of this.list) for (const B of this.list) { if (A.idx === B.idx) continue; const s = A.bone.slice(-1), t = B.bone.slice(-1); if ((limb.test(A.bone) && !limb.test(B.bone) && !/^shoulder/.test(B.bone) && !/^(knee|ankle)/.test(B.bone)) || (leg.test(A.bone) && leg.test(B.bone) && s === 'L' && t === 'R' && A.d.r && B.d.r)) this.pairs.push([A, B]); }
    this._separate();
  }
  /** Let two parts touch from now on if there is space between them at this moment. */
  _separate() { this.pairs = this.pairs.filter(([A, B]) => { for (const k of [-1, 0, 1]) { _v.set(0, k * A.d.hh, 0).applyQuaternion(A.d.q).applyQuaternion(A.q1).add(A.p1).sub(B.p1).applyQuaternion(_q.copy(B.q1).invert()); let gap; if (B.d.box) gap = Math.hypot(Math.max(0, Math.abs(_v.x) - B.d.box[0]), Math.max(0, Math.abs(_v.y) - B.d.box[1]), Math.max(0, Math.abs(_v.z) - B.d.box[2])) - A.d.r; else { _v.applyQuaternion(_q.copy(B.d.q).invert()); gap = Math.hypot(_v.x, _v.y - clamp(_v.y, -B.d.hh, B.d.hh), _v.z) - A.d.r - B.d.r; } if (gap < 0.012) return true; } this.apart[A.idx * 16 + B.idx] = this.apart[B.idx * 16 + A.idx] = 1; return false; }); }
  /** Let go of a part: it falls on its own from now on. */
  sever(bone) { const j = this.joints[bone]; if (!j) return; this.phys.world.removeImpulseJoint(j, true); delete this.joints[bone]; this.loose.add(bone); const me = new Set([bone]); for (let i = 0; i < 3; i++) for (const k in this.joints) { const up = this.up(k); if (me.has(up)) me.add(k); } for (const A of this.list) if (me.has(A.bone)) for (const B of this.list) if (!me.has(B.bone)) { if (A.d.r) this.pairs.push([A, B]); else if (B.d.r) this.pairs.push([B, A]); else if (A.p1.distanceTo(B.p1) > 0.4) this.apart[A.idx * 16 + B.idx] = this.apart[B.idx * 16 + A.idx] = 1; } }
  up(k) { const s = k.slice(-1); return { knee: 'hip', ankle: 'knee', elbow: 'shoulder', wrist: 'elbow' }[k.slice(0, -1)]?.concat(s); }
  /** These parts are gone: they stop touching anything and stay where they are. */
  vanish(...bones) { for (const k of bones) { const r = this.bodies[k]; r.body.setBodyType(1, false); r.body.setLinvel({ x: 0, y: 0, z: 0 }, false); for (let i = 0; i < r.body.numColliders(); i++) r.body.collider(i).setEnabled(false); } }
  _at = k => { if (!this.loose.has(k)) return null; const r = this.bodies[k]; return _w.subVectors(this.rig.M.rest[k].p, r.off).applyQuaternion(r.q).add(_p2.lerpVectors(r.p0, r.p1, this.al)); };
  get center() { return this.bodies.spine2.p1; }
  impulse(bone, j, point) { const b = (this.bodies[bone] || this.bodies.chest).body; if (point) b.applyImpulseAtPoint(j, point, true); else b.applyImpulse(j, true); }
  impulseAll(fn) { for (const r of this.list) { const j = fn(r.p1); if (j) r.body.applyImpulse({ x: j.x * r.body.mass(), y: j.y * r.body.mass(), z: j.z * r.body.mass() }, true); } }
  nearestBone(p) { let best = null, bd = 9; for (const r of this.list) { const d = r.p1.distanceToSquared(p); if (d < bd) { bd = d; best = r; } } return best?.bone || 'chest'; }
  /** After each physics step: keep the last two states for smooth drawing. */
  step(dt) {
    if (this.reflex && !this.owner?.held) this.reflex.step(dt); this.age += dt; const v = this.bodies.root.body.linvel(), c = this.bodies.chest.body.linvel(); this.speed = Math.max(Math.hypot(v.x, v.y, v.z), Math.hypot(c.x, c.y, c.z)); this.still = this.speed < 0.35 ? this.still + dt : 0; if (this.pairs.length && (this.tick = (this.tick || 0) + 1) % 6 === 0) this._separate();
    for (const r of this.list) { r.p0.copy(r.p1); r.q0.copy(r.q1); if (r.body.isSleeping()) continue; const t = r.body.translation(), q = r.body.rotation(); r.p1.set(t.x, t.y, t.z); r.q1.set(q.x, q.y, q.z, q.w); }
  }
  pose(alpha) {
    this.al = alpha;
    const B = this.bodies; for (const r of this.list) (r.q ||= new THREE.Quaternion()).slerpQuaternions(r.q0, r.q1, alpha);
    const root = B.root; _p.lerpVectors(root.p0, root.p1, alpha).add(_v.copy(this.rootOff).applyQuaternion(root.q)); this.rig.root.position.set(0, 0, 0); this.rig.root.quaternion.identity(); this.rig.fromBodies(k => B[k]?.q || null, _p, this.loose.size ? this._at : null);
  }
  grounded() { const p = this.bodies.root.p1; return !!this.phys.ray(p, _v.set(0, -1, 0), 0.55, GROUP.ground); }
  dispose() { for (const r of this.list) { r.gone = true; this.phys.removeBody(r.body); } this.list.length = 0; }
}
