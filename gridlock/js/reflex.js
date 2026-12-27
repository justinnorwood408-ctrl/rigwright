// The muscles of a falling body: legs that buckle but try to step, arms that reach for the ground, and hands that go to the wound.
import { THREE, v3, clamp, rand, DEG } from './core.js';
import { GROUP } from './physics.js';

const _f = v3(), _t = v3(), _d = v3(), _v = v3(), _s = v3(), _h = v3(), _q = new THREE.Quaternion(), DOWN = v3(0, -1, 0), I = { x: 0, y: 0, z: 0 };
const kick = (b, f, k) => { I.x = f.x * k; I.y = f.y * k; I.z = f.z * k; b.applyImpulse(I, true); };

export class Reflex {
  /** power: 0 limp to 1 fully awake. fade: seconds until the strength is gone (0: never). wound: { bone, at } to hold on to. */
  constructor(rag, power = 1, fade = 0, wound = null) {
    this.r = rag; this.power = power; this.s = power; this.fade = fade; this.t = 0; this.wound = wound; this.n = 0; this.tone = -1; this.lag = rand(0.05, 0.13); this.gy = null; this.stagger = rand(0.35, 0.85); this.side = Math.random() < 0.5 ? 'L' : 'R'; this.twitch = rand(1.0, 2.2); this.legs = { L: rand(0.75, 1.1), R: rand(0.75, 1.1) };
  }
  /** The life goes out of him. */
  die(fade) { if (!this.fade) { this.fade = fade; this.power = Math.min(this.power, Math.max(this.s, 0.01)); this.t0 = this.t; } }
  /** A pull between two parts: nothing is pushed from outside, so the body still falls like a body. */
  pull(a, b, f, dt) { kick(a.body, f, dt); kick(b.body, f, -dt); }
  step(dt) {
    const r = this.r, B = r.bodies; this.t += dt; const since = this.t - (this.t0 || 0); this.s = this.fade ? this.power * Math.max(0, 1 - since / this.fade) : this.power; const s = this.s; this._tone(s); if (s < 0.02) { this._twitch(since, dt); return; } if (this.t < this.lag) return;
    const chest = B.chest, root = B.root, cp = chest.p1, cv = chest.body.linvel(), rv = root.body.linvel(); if (this.n++ % 3 === 0) { const h = r.phys.ray(cp, DOWN, 3.2, GROUP.ground); this.gy = h ? h.point.y : null; } if (this.gy === null) { this._flail(dt, s); return; }
    const hC = cp.y - this.gy, hR = root.p1.y - this.gy, vx = cv.x, vz = cv.z, sp = Math.hypot(vx, vz), up = _s.set(0, 1, 0).applyQuaternion(chest.q1).y, late = clamp(1 - (this.t - this.stagger) / 0.6, 0, 1) * clamp((Math.min(up, _s.set(0, 1, 0).applyQuaternion(root.q1).y) - 0.62) / 0.25, 0, 1);
    // legs: carry what they can for a moment, and step towards the side he is falling to
    if (hR > 0.45 && late > 0) for (const k of ['L', 'R']) {
      if (r.loose.has('hip' + k) || r.loose.has('knee' + k)) continue; const foot = B['ankle' + k], fp = foot.p1, down = fp.y - this.gy; const fv = foot.body.linvel(), lead = clamp(sp * 0.22, 0, 0.45);
      if (down < 0.14) { _f.set(0, clamp(470 * s * late * this.legs[k] * clamp((1.02 - hR) * 3 + 0.35, 0, 1) - rv.y * 60, 0, 620), 0); this.pull(root, foot, _f, dt); }
      if (k === this.side && sp > 0.5) { _t.set(root.p1.x + vx / (sp || 1) * lead, this.gy + (down < 0.05 ? 0.16 : 0.05), root.p1.z + vz / (sp || 1) * lead); _f.subVectors(_t, fp).multiplyScalar(420).sub(_v.set(fv.x - rv.x, fv.y, fv.z - rv.z).multiplyScalar(14)).clampLength(0, 170 * s * late); this.pull(foot, root, _f, dt); if (Math.hypot(fp.x - _t.x, fp.z - _t.z) < 0.1) this.side = k === 'L' ? 'R' : 'L'; }
    }
    // feet that cannot hold him slide away instead of staying nailed to the floor
    if (hR > 0.3 && late < 0.05 && this.t < 3) for (const k of ['L', 'R']) { if (r.loose.has('hip' + k) || r.loose.has('knee' + k)) continue; const foot = B['ankle' + k], fv = foot.body.linvel(); _f.set(root.p1.x - cp.x, 0, root.p1.z - cp.z); const l = _f.length(); if (l < 0.05) _f.set(-vx, 0, -vz).normalize(); else _f.divideScalar(l); _f.multiplyScalar(95 * Math.max(s, 0.35)).add(_v.set(0, 26, 0)); if (Math.hypot(fv.x - rv.x, fv.z - rv.z) < 3) this.pull(foot, chest, _f, dt); }
    // arms: hold the wound, or shoot out towards the ground and take the weight when they get there
    const falling = cv.y < -0.7 || up < 0.85, w = this.wound, wb = w && B[w.bone], holdT = w && !(hC > 0.42 && cv.y < -1.4), X = _d.set(1, 0, 0).applyQuaternion(chest.q1).clone();
    for (const k of ['L', 'R']) {
      if (r.loose.has('shoulder' + k) || r.loose.has('elbow' + k)) continue; const hand = B['wrist' + k], hp = hand.p1, hv = hand.body.linvel(), sg = k === 'L' ? 1 : -1; if (w?.bone.endsWith(k) && /^(shoulder|elbow|wrist)/.test(w.bone)) continue;
      if (holdT && wb) { _t.subVectors(w.at, wb.off).applyQuaternion(wb.q1).add(wb.p1).addScaledVector(X, sg * 0.015); _f.subVectors(_t, hp).multiplyScalar(330).sub(_v.set(hv.x - cv.x, hv.y - cv.y, hv.z - cv.z).multiplyScalar(13)).clampLength(0, 75 * s); this.pull(hand, chest, _f, dt); continue; }
      if (!falling || hC > 1.35) { continue; } const low = hp.y - this.gy;
      if (hC > 0.24) { const out = clamp(0.12 + sp * 0.13, 0.12, 0.42); _t.set(cp.x + (sp > 0.2 ? vx / sp * out : 0) + X.x * sg * 0.24, this.gy + 0.03, cp.z + (sp > 0.2 ? vz / sp * out : 0) + X.z * sg * 0.24); _f.subVectors(_t, hp).multiplyScalar(300).sub(_v.set(hv.x - cv.x, hv.y - cv.y, hv.z - cv.z).multiplyScalar(11)).clampLength(0, 85 * s); this.pull(hand, chest, _f, dt); }
      // planted: the arm is a tired spring that slows the fall
      if (low < 0.09 && hC < 0.72) { const push = clamp((0.6 - hC) * 420 - cv.y * 150, 0, 360) * s * (this.fade ? 0.8 : 1) * clamp(1.4 - this.t * 0.35, 0.12, 1); _f.set(-hv.x * 6, push, -hv.z * 6); this.pull(chest, hand, _f, dt); }
    }
    // chin away from the ground
    if (hC < 0.8 && !r.loose.has('head')) { const hd = B.head, lift = clamp((0.32 - (hd.p1.y - this.gy)) * 500 - hd.body.linvel().y * 14, 0, 120) * s * clamp(1.6 - this.t * 0.4, 0, 1); _f.set(0, lift, 0); this.pull(hd, chest, _f, dt); }
    // hurt and awake: the legs draw up and push again
    if (w && hR < 0.4 && this.t > 0.9) for (const k of ['L', 'R']) { if (r.loose.has('hip' + k) || r.loose.has('knee' + k)) continue; const p = Math.sin(this.t * (2.1 + this.legs[k]) + (k === 'L' ? 0 : 2.4)); if (p > 0.2) { _f.copy(cp).sub(B['knee' + k].p1).normalize().multiplyScalar(80 * s * p); this.pull(B['knee' + k], root, _f, dt); } }
  }
  /** Long falls: arms and legs row in the air. */
  _flail(dt, s) { const r = this.r, B = r.bodies; for (const k of ['L', 'R']) { const a = this.t * 9 + (k === 'L' ? 0 : 3.1); if (!r.loose.has('shoulder' + k)) { _f.set(Math.cos(a), Math.sin(a), 0.4 * Math.sin(a * 0.7)).applyQuaternion(B.chest.q1).multiplyScalar(26 * s); this.pull(B['wrist' + k], B.chest, _f, dt); } if (!r.loose.has('hip' + k)) { _f.set(0, Math.cos(a * 0.8) * 0.3, Math.sin(a * 0.8)).applyQuaternion(B.root.q1).multiplyScalar(60 * s); this.pull(B['ankle' + k], B.root, _f, dt); } } }
  /** One or two last twitches, then nothing. */
  _twitch(since, dt) { if (!this.twitch || this.power < 0.05) return; if (since > this.fade + this.twitch && since < this.fade + this.twitch + 0.07) { const r = this.r, k = 'wrist' + this.side; if (!r.loose.has('shoulder' + this.side) && !r.loose.has('elbow' + this.side)) { _f.set(0, 38, 0); this.pull(r.bodies[k], r.bodies.chest, _f, dt); } } else if (since > this.fade + this.twitch + 0.1) this.twitch = Math.random() < 0.35 && !this.again ? (this.again = true, this.twitch + rand(0.5, 1.2)) : 0; }
  /** Muscle tone in the joints: a living neck and back resist, a dead one does not. */
  _tone(s) {
    const q = Math.round(s * 8) / 8, w = q + (this.t < 1.2 ? 0 : 10); if (w === this.tone) return; this.tone = w; const J = this.r.joints; for (const k of ['head', 'chest', 'spine2']) { const j = J[k]; if (!j) continue; for (let i = 0; i < 3; i++) j.rawSet.jointConfigureMotorPosition(j.handle, 3 + i, i || k === 'head' ? 0 : 7 * DEG, (k === 'head' ? 130 : 90) * q, 1.6 + 14 * q); }
    const h = q * (this.t < 1.2 ? 1 : 0.35); for (const k of ['L', 'R']) { const j = J['hip' + k]; if (j) for (let i = 0; i < 3; i++) j.rawSet.jointConfigureMotorPosition(j.handle, 3 + i, i ? 0 : -8 * DEG, 85 * h, 1.6 + 10 * h); }
    for (const k of ['L', 'R']) { const j = J['knee' + k]; if (j) j.configureMotorPosition(28 * DEG, 26 * q, 0.5 + 5 * q); const e = J['elbow' + k]; if (e) e.configureMotorPosition(22 * DEG, 20 * q, 0.5 + 3 * q); }
  }
}
