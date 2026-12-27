// Cocking a gun by hand: puts a hand on the real handle, slide or bolt, moves it, and lets go at the right moment.
import { THREE, clamp, lerp, damp, v3, Spring } from './core.js';

const Q = () => new THREE.Quaternion(), X = v3(1, 0, 0), Z = v3(0, 0, 1), ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, step = (t, a, b) => ease((t - a) / (b - a));
const _hl = v3(), _hr = v3(), _s = v3(), _e = v3(), _h = v3(), _t = v3(), _d = v3(), _p = v3(), _y = v3(), _a = v3(), _m = new THREE.Matrix4(), _q = Q(), _q2 = Q(), _q3 = Q(), _tq = Q();
/** A turn that points the fingers along `d` with the palm facing `n` (right, up, back). */
const hand = (d, n, left) => { const D = v3(...d).normalize(), N = v3(...n); N.addScaledVector(D, -N.dot(D)).normalize(); const A = v3().crossVectors(N, D); if (!left) A.negate(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(D, N, v3().crossVectors(D, N))); };

/** For each kind of handle: how the hand lies on it, which way it arrives and leaves, and how the gun is held meanwhile. */
export const STYLES = {
  left: { from: [-0.09, 0.03, 0.0], off: [-0.05, 0.05, 0.05], grip: [0, 0, 0], tip: { r: [0.05, -0.12, -0.12], p: [-0.05, 0.02, -0.06] } },
  over: { d: [0.9, -0.3, -0.32], n: [-0.2, -0.85, 0.45], from: [-0.13, 0.09, 0.0], off: [-0.05, 0.07, 0.05], grip: [0.0, 0.0, 0.0], tip: { r: [0.1, -0.12, 0.42], p: [-0.05, -0.01, -0.08] } },
  rear: { d: [0.66, -0.12, -0.74], n: [0.1, -1, 0.05], from: [-0.12, 0.03, 0.02], off: [-0.05, 0.03, 0.03], grip: [0.0, 0.004, 0.0], tip: { r: [-0.04, -0.22, 0.12], p: [-0.06, 0.045, -0.24] } },
  slide: { d: [0.7, -0.2, -0.68], n: [-0.1, -0.97, 0.15], from: [-0.12, 0.03, 0.01], off: [-0.05, 0.03, 0.04], grip: [0.0, 0.0, 0.0], tip: { r: [0.12, 0.3, 0.15], p: [-0.06, -0.02, -0.2] } },
  tube: { tip: { r: [0.06, 1.3, 0.1], p: [-0.24, 0.02, -0.42] } },
  bolt: { tip: { r: [0.02, 0.12, 0.4], p: [-0.08, 0.06, -0.1] } },
};
// moments of an empty reload, in seconds of the original clip: hand arrives, pulls, is right back, lets go, bolt home
export const T = { reach: 2.46, touch: 2.96, pull: 3.04, back: 3.2, let: 3.32, home: 3.37, away: 3.62, done: 3.92, tube: 3.9 };

export class Rack {
  constructor(w) {
    this.w = w; const B = w.bones, side = s => ({ s, sh: B['j_shoulder_' + s], el: B['j_elbow_' + s], dq: B['j_elbowdq_' + s], wr: B['j_wrist_' + s], tw: B[`j_wristfronttwist1_${s}`], cl: B['j_clavicle_' + s], fingers: [], k: 0, grip: 0, pos: v3(), quat: Q(), out: v3(), shift: v3() }); this.L = side('le'); this.R = side('ri'); this.tip = new Spring(70, 14.5); this.T = STYLES.left.tip;
    for (const a of [this.L, this.R]) { a.wr.traverse(o => { if (o !== a.wr && o.name) a.fingers.push(o); }); a.sx = Math.sign(a.el.position.x) || 1; a.now = a.fingers.map(Q); }
    // learn the hands from the animations: how they hold the gun at rest, and how the fingers close on a handle
    const pose = (name, t) => { for (const n in w.acts) w.acts[n].weight = 0; const A = w.acts[name]; A.weight = 1; A.time = t; A.paused = true; w.mixer.update(0); w.root.updateMatrixWorld(true); }, F = Object.values(w.views)[0].h;
    const learn = (a, open) => { const at = o => o.getWorldPosition(v3()), wr = at(a.wr), inv = a.wr.getWorldQuaternion(Q()).invert(), rel = p => p.sub(wr).applyQuaternion(inv), f = n => a.wr.getObjectByName(`j_${n}_${a.s}_` + 1), g = (n, i) => rel(at(a.wr.getObjectByName(`j_${n}_${a.s}_${i}`)));
      const d = rel(at(f('mid'))).normalize(), idx = rel(at(f('index'))), pk = rel(at(f('pinky'))), A = idx.sub(pk), n = v3().crossVectors(d, A); if (a === this.R) n.negate(); n.normalize(); const basis = Q().setFromRotationMatrix(_m.makeBasis(d, n, v3().crossVectors(d, n))).invert();
      const toGun = _m.copy(F.matrixWorld).invert().clone(), o = { q: a.fingers.map(b => b.quaternion.clone()), basis, grasp: g('index', 2).add(g('index', 3)).multiplyScalar(0.5).add(g('thumb', 3)).multiplyScalar(0.5), pos: at(a.wr).applyMatrix4(toGun), quat: F.getWorldQuaternion(Q()).invert().multiply(a.wr.getWorldQuaternion(Q())) }; return o; };
    pose('reload_empty', 3.1); this.L.close = learn(this.L); this.L.bend = Math.sign(this.L.el.quaternion.z * this.L.el.quaternion.w); this.R.bend = Math.sign(this.R.el.quaternion.z * this.R.el.quaternion.w);
    pose('idle', 0); this.L.rest = learn(this.L); this.R.rest = learn(this.R); this.R.close = this.R.rest;
    // the trigger finger joins the others when the right hand takes the bolt
    this.R.close = { ...this.R.rest, q: this.R.fingers.map((b, i) => { const m = /^j_index_ri_(\d)$/.exec(b.name); return m ? this.R.rest.q[this.R.fingers.findIndex(o => o.name === 'j_mid_ri_' + m[1])] : this.R.rest.q[i]; }) };
  }
  style(id) { const V = this.w.views[id], g = this.w.gun; return V?.info.grab?.[0] || (g.bolt ? 'bolt' : g.slot ? 'slide' : 'left'); }
  /** Where the handle is on this gun. */
  handle(V, st) { const I = V.info, g = I.grab; if (g) return _a.set(g[3], g[2], -g[1]); if (st === 'slide') return _a.set(0, 0.0, 0.014); return _a.set(I.knob?.[2] ?? 0.047, I.knob?.[1] ?? -0.045, -(I.knob?.[0] ?? -0.03)); }

  /** How far the slide is back (0 to 1) and the bolt is lifted, from the time in an empty reload. */
  travel(st, t) { return st === 'bolt' ? [Math.min(step(t, T.pull + 0.02, T.back), 1 - step(t, T.back + 0.09, T.let + 0.06)), Math.min(step(t, T.touch, T.pull + 0.03), 1 - step(t, T.let + 0.05, T.home + 0.1))] : [Math.min(step(t, T.pull, T.back), 1 - clamp((t - T.let) / (T.home - T.let), 0, 1)), 0]; }

  /** After the animation has moved the bones: take over an arm when it has a handle to work. */
  update(dt) {
    if (this.w.state === 'reload_rocket' && this.w.views[this.w.vis]) { this._tube(dt); return; }
    const w = this.w, V = w.views[w.vis], L = this.L, R = this.R, re = V && w.state === 'reload_empty', t = w.t, st = V && this.style(w.vis), S = STYLES[st]; let kl = 0, kr = 0;
    if (V && (re || w.bolt > 0)) this.T = S.tip;
    if (re && st !== 'bolt') {
      kl = Math.min(step(t, T.reach, T.reach + 0.3), 1 - step(t, T.away - 0.08, T.done)); L.grip = Math.min(step(t, T.touch - 0.2, T.touch), 1 - step(t, T.let - 0.02, T.let + 0.1)); const near = step(t, T.reach + 0.16, T.touch), gone = step(t, T.let, T.away);
      if (kl > 0) { L.quat.copy(S.d ? (S.q ||= hand(S.d, S.n, true)) : (S.q ||= L.close.quat.clone().multiply(L.close.basis.clone().invert()))).multiply(L.close.basis); this.handle(V, st); L.pos.copy(_a).add(_p.set(...S.grip)); L.pos.z += V.info.slide * (t >= T.let ? 1 : st === 'slide' ? 1 + 0.1 * this.travel(st, t)[0] : this.travel(st, t)[0]); L.pos.addScaledVector(_p.set(...S.from), 1 - near).addScaledVector(_p.set(...S.off), gone).sub(_p.copy(L.close.grasp).applyQuaternion(L.quat)); L.fing = L.close.q; }
    } else if (re) { kl = Math.min(step(t, T.reach + 0.02, T.reach + 0.45), 1 - step(t, T.away, T.done)); L.grip = kl; L.quat.copy(L.rest.quat); L.pos.copy(L.rest.pos).add(_p.set(...V.info.hold)); L.fing = L.rest.q; }
    if (V && st === 'bolt' && (re || w.bolt > 0)) {
      const b = w.bolt; kr = re ? Math.min(step(t, T.touch - 0.26, T.touch), 1 - step(t, T.home + 0.1, T.home + 0.32)) : Math.min(step(b, 0.06, 0.2), 1 - step(b, 0.8, 0.98)); R.grip = kr;
      const [pull, lift] = re ? this.travel(st, t) : this.shot(b), up = V.info.muzzle[1]; this.handle(V, st); _a.y -= up; _a.applyAxisAngle(Z, lift * LIFT); _a.y += up; _a.z += pull * V.info.slide; R.quat.copy(_q.setFromAxisAngle(Z, lift * 0.5)).multiply(_q2.setFromAxisAngle(X, 0.25)).multiply(R.rest.quat); R.pos.copy(_a).sub(_p.copy(R.close.grasp).applyQuaternion(R.quat)); R.fing = R.close.q;
    }
    const ease2 = (a, k, on) => { a.k = on ? k : damp(a.k, 0, 20, dt); if (a.k < 0.002) a.k = 0; }; ease2(L, kl, re); ease2(R, kr, re || w.bolt > 0); this.on = L.k + R.k > 0; if (!V || !this.on) return;
    w.root.updateMatrixWorld(true); const back = clamp(this.tip.x, 0, 1); if (st === 'rear' && back > 0.02 && !R.k) {     // the gun is held out in front: keep the right shoulder out of the picture
      R.wr.getWorldPosition(R.pos).applyMatrix4(_m.copy(V.h.matrixWorld).invert()); R.quat.copy(V.h.getWorldQuaternion(_q).invert()).multiply(R.wr.getWorldQuaternion(_q2)); const c = R.cl; _d.set(0.1, -0.16, 0.16).multiplyScalar(back).applyQuaternion(V.h.getWorldQuaternion(_q)).applyQuaternion(c.parent.getWorldQuaternion(_q2).invert()).divideScalar(w.unit); c.position.add(_d); R.shift.copy(_d); c.updateMatrixWorld(true); R.k = 1; R.fing = null; this.arm(R, V.h); R.k = 0;
    }
    for (const a of [L, R]) if (a.k) this.arm(a, V.h);
  }
  /** Loading the rocket launcher: the gun lies across you, the door at the back swings open, a rocket goes in, the door shuts. */
  _tube(dt) {
    const w = this.w, V = w.views[w.vis], L = this.L, R = this.R, t = w.t, k = clamp(this.tip.x, 0, 1); this.T = STYLES.tube.tip; this.on = true; w.root.updateMatrixWorld(true); const rest = (a, h) => { a.quat.copy(a.rest.quat); a.pos.copy(a.rest.pos); if (h) a.pos.add(_p.set(...V.info.hold)); };
    // the shoulders stay with you while the gun turns
    const plant = (a, x, y, z) => { a.sh.getWorldPosition(_s); _d.set(x, y, z).applyMatrix4(w.root.matrixWorld).sub(_s).multiplyScalar(k).applyQuaternion(a.cl.parent.getWorldQuaternion(_q).invert()).divideScalar(w.unit); a.cl.position.add(_d); a.shift.copy(_d); a.cl.updateMatrixWorld(true); };
    plant(L, -0.2, -0.3, -0.02); plant(R, 0.24, -0.34, 0.02); L.hint = _hl.set(-0.7, -1, 0.1).applyQuaternion(w.root.quaternion); R.hint = _hr.set(0.8, -1, 0.2).applyQuaternion(w.root.quaternion);
    rest(L, 1); L.fing = L.rest.q; L.k = L.grip = Math.min(1, k * 1.6); this.arm(L, V.h);
    // right hand: off the grip, down for a rocket, up behind the tube, in, on the door, back
    rest(R); R.fing = R.rest.q; R.grip = 1; const z = this.slot(t), hold = (this.palm ||= hand([0.92, 0.1, -0.35], [-0.05, 1, 0.1], false)).clone().multiply(R.close.basis), g = _a.copy(R.close.grasp).applyQuaternion(hold), at = (x, y, q) => _e.set(x, y, q).sub(g).clone();
    const keys = [[0.12, R.pos.clone(), 0], [0.55, at(-0.02, -0.12, 0.5), 1], [0.72, at(-0.1, -0.03, 0.62), 1], [0.95, at(-0.16, -0.08, 0.72), 1], [1.3, at(-0.3, -0.42, 0.8), 1], [1.75, at(-0.045, -0.055, 0.8), 1], [2.25, at(-0.045, -0.055, 0.54), 1], [2.38, at(-0.12, -0.08, 0.74), 1], [2.62, at(-0.07, -0.05, 0.63), 1], [2.95, at(-0.05, -0.12, 0.3), 0.6], [3.25, R.pos.clone(), 0]];
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const A = keys[i], B = keys[i + 1], u = step(t, A[0], B[0]), turn = lerp(A[2], B[2], u); R.pos.lerpVectors(A[1], B[1], u); if (t > 1.3 && t < 2.25) { R.pos.lerpVectors(A[1], B[1], u); if (t > 1.75) R.pos.z = B[1].z + Math.max(0, z - 0.64); } R.quat.slerp(hold, turn); if (turn > 0.5) R.fing = R.close.q; R.k = Math.min(1, k * 1.6); this.arm(R, V.h); L.hint = R.hint = null;
  }
  /** How far back the new rocket still is. */
  slot(t) { return lerp(0.9, 0.3, step(t, 1.75, 2.2)); }
  /** The door at the back and the rocket itself; t below 0 means nothing is going on. */
  tube(V, t, ammo) {
    const s = V.slide, m = V.mh, H = [-0.0943, 0, 0.48], a = t < 0 ? 0 : 2.55 * Math.min(step(t, 0.66, 0.95), 1 - step(t, 2.4, 2.62)), c = Math.cos(a), n = Math.sin(a); s.rotation.y = -a; s.position.set(H[0] - (H[0] * c - H[2] * n), 0, H[2] - (H[0] * n + H[2] * c));
    V.rocket ||= V.mh.children[0]; if (V.rocket.parent !== V.h) V.h.add(V.rocket); V.rocket.visible = t > 1.25 && t < 2.5; const z = this.slot(t), u = step(t, 1.3, 1.75); V.rocket.position.set(lerp(-0.26, 0, u), lerp(-0.38, 0, u), z + 0.1 * (1 - u)); V.rocket.rotation.set(lerp(0.5, 0, u), 0, 0); void m; void ammo;
  }
  /** Working the bolt after a shot, 0 to 1 through the cycle. */
  shot(b) { return [Math.min(step(b, 0.3, 0.45), 1 - step(b, 0.53, 0.68)), Math.min(step(b, 0.2, 0.32), 1 - step(b, 0.66, 0.78))]; }

  /** Bend one arm so its hand reaches the wanted place on the gun. The elbow is a hinge; the forearm shares the wrist's twist. */
  arm(a, gun) {
    const { sh, el, wr } = a; if (!a.kept) { a.kept = true; a.all ||= [sh, el, wr, a.dq, a.tw, ...a.fingers].filter(Boolean); a.old ||= a.all.map(Q); a.all.forEach((b, i) => a.old[i].copy(b.quaternion)); } sh.getWorldPosition(_s); el.getWorldPosition(_e); wr.getWorldPosition(_h); const l1 = _s.distanceTo(_e), l2 = _e.distanceTo(_h);
    _t.copy(a.pos).applyMatrix4(gun.matrixWorld); gun.getWorldQuaternion(_tq).multiply(a.quat); wr.getWorldQuaternion(_q); _t.lerpVectors(_h, _t, a.k); _tq.copy(_q.slerp(_tq, a.k));
    // out of reach: bring the shoulder along (it is never in the picture)
    const max = (l1 + l2) * 0.94; let d = _s.distanceTo(_t); if (d > max) { _d.copy(_t).sub(_s).multiplyScalar((d - max) / d); _s.add(_d); _e.add(_d); const c = a.cl, p = c.parent; _d.applyQuaternion(p.getWorldQuaternion(_q).invert()).divideScalar(this.w.unit); c.position.add(_d); a.out.copy(_d); d = max; }
    d = Math.max(d, Math.abs(l1 - l2) + 0.01); _d.copy(_t).sub(_s).normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); if (a.hint) _p.copy(a.hint); else _p.copy(_e).sub(_s); _p.addScaledVector(_d, -_p.dot(_d)); if (_p.lengthSq() < 1e-8) _p.set(0, -1, 0); _p.normalize(); _e.copy(_s).addScaledVector(_d, x).addScaledVector(_p, h);
    const up = _p.copy(_e).sub(_s).normalize(), fore = _d.copy(_t).sub(_e).normalize(), cos = clamp(up.dot(fore), -1, 1), th = Math.acos(cos) * a.bend; _y.copy(fore).addScaledVector(up, -cos).normalize().multiplyScalar(a.sx * a.bend); up.multiplyScalar(a.sx);
    _q.setFromRotationMatrix(_m.makeBasis(up, _y, _h.crossVectors(up, _y))); sh.quaternion.copy(sh.parent.getWorldQuaternion(_q2).invert()).multiply(_q); el.quaternion.setFromAxisAngle(Z, th); a.dq?.quaternion.setFromAxisAngle(Z, -th / 2);
    wr.quaternion.copy(_q.multiply(el.quaternion).invert()).multiply(_tq); const r = wr.quaternion; if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w); a.tw?.quaternion.setFromAxisAngle(X, Math.atan2(r.x, r.w));
    if (a.fing) a.fingers.forEach((b, i) => b.quaternion.slerp(a.fing[i], Math.min(a.k, a.grip)));
  }
  /** Undo everything done to the arms (a still pose is not written again by itself) before the next picture's animation. */
  clear() { for (const a of [this.L, this.R]) { a.cl.position.sub(a.out).sub(a.shift); a.out.set(0, 0, 0); a.shift.set(0, 0, 0); if (a.kept) { a.kept = false; a.all.forEach((b, i) => b.quaternion.copy(a.old[i])); } } }
}
export const LIFT = 1.05;
