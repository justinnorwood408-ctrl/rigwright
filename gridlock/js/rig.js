// The skeleton Ford and Bob share. There are no recorded animations for them, so every pose is worked out here: a walk/run cycle,
// legs and arms solved to reach their targets, a two-handed grip on the Fennec, head and eye tracking, and facial expressions.
import { THREE, clamp, lerp, smoothstep, damp, DEG, v3, Spring, rand, fract } from './core.js';
import { cloneSkinned } from '../vendor/three.bundle.js';
import { prepareBody } from './gore.js';
import { gunWhole } from './guns.js';

const Q = () => new THREE.Quaternion(), X = v3(1, 0, 0), Y = v3(0, 1, 0), Zv = v3(0, 0, 1);
/** Every joint is called what this file calls it: root, spine1, hipL, f21R ... */
const JOINT = /^(root|spine[12]|chest|neck[12]|head|jaw|headTop|(hip|knee|ankle|ball|toe|clav|shoulder|upTwist|elbow|foreTwist|wrist|hand[12]|eye|f[1-4][1-3]|t[1-3])[LR])$/;
const MORPHS = ['blink', 'wide', 'squint', 'browUp', 'browDown', 'jawOpen', 'smile', 'frown', 'sneer', 'stretch'];

// scratch values, reused every call
const a = v3(), b = v3(), c = v3(), d = v3(), e = v3(), h = v3(), t1 = v3(), t2 = v3(), q1 = Q(), q2 = Q(), q3 = Q(), m1 = new THREE.Matrix4();

/** Rotation whose Y axis is `dir` and whose X axis is as close to `hinge` as possible. */
function basis(dir, hinge, out) { e.copy(hinge).addScaledVector(dir, -hinge.dot(dir)).normalize(); h.crossVectors(e, dir); m1.makeBasis(e, dir, h); return out.setFromRotationMatrix(m1); }
function handBasis(f, n, out) { e.copy(n).addScaledVector(f, -n.dot(f)).normalize(); h.crossVectors(f, e); m1.makeBasis(f, e, h); return out.setFromRotationMatrix(m1); }

/** Things every Ford shares: rest pose, limb lengths, materials. */
export class FordModel {
  constructor(gltf, gunGltf, viewModel) {
    const own = (scene, who) => { const drop = []; scene.traverse(o => { if (o.isMesh) { if (o.name.startsWith(who + '_')) { o.name = o.name.replace(who + '_', 'ford_'); o.material = o.material.clone(); o.material.name = o.material.name.replace(who + '_', ''); if (o.material.name === 'hair') { o.material.transparent = true; o.material.depthWrite = true; o.material.alphaTest = 0.06; } } else drop.push(o); } }); drop.forEach(o => o.removeFromParent()); scene.updateMatrixWorld(true); return scene; };
    this.bobScene = own(cloneSkinned(gltf.scene), 'bob'); this.scene = own(gltf.scene, 'ford'); this.rest = {}; this.order = [];   // the file holds two people on one skeleton
    this.scene.traverse(o => { const k = o.name; if (!JOINT.test(k)) return; const p = v3(), q = Q(); o.matrixWorld.decompose(p, q, t1); this.rest[k] = { p, q, qi: q.clone().invert(), lq: o.quaternion.clone(), parent: JOINT.test(o.parent.name) ? o.parent.name : undefined, boneParentQ: o.parent.getWorldQuaternion(Q()), lp: o.position.clone(), ps: o.parent.getWorldScale(v3()).x, name: k }; this.order.push(k); });
    this.rootParentInv = this.scene.getObjectByName('root').parent.matrixWorld.clone().invert();
    const r = this.rest, dir = (x, y) => v3().subVectors(r[y].p, r[x].p).normalize(), len = (x, y) => r[x].p.distanceTo(r[y].p);
    this.leg = {}; this.arm = {};
    for (const s of ['L', 'R']) {
      this.leg[s] = { l1: len('hip' + s, 'knee' + s), l2: len('knee' + s, 'ankle' + s), b1: basis(dir('hip' + s, 'knee' + s), X, Q()).invert(), b2: basis(dir('knee' + s, 'ankle' + s), X, Q()).invert(), hip: v3().subVectors(r['hip' + s].p, r.root.p), ball: v3().subVectors(r['ball' + s].p, r['ankle' + s].p), foot: r['ankle' + s].p.clone() };
      const u = dir('shoulder' + s, 'elbow' + s), f = dir('elbow' + s, 'wrist' + s), hg = v3().crossVectors(u, f).normalize();
      // hand frame: fingers, palm, thumb side
      const W = r['wrist' + s].p, I = r['f11' + s].p, M = r['f21' + s].p, P = r['f41' + s].p, fd = v3().subVectors(M, W).normalize(), pn = v3().crossVectors(t1.subVectors(I, W), t2.subVectors(P, W)).normalize(); if (s === 'L') pn.negate();
      this.arm[s] = { l1: len('shoulder' + s, 'elbow' + s), l2: len('elbow' + s, 'wrist' + s), b1: basis(u, hg, Q()).invert(), b2: basis(f, hg, Q()).invert(), hb: handBasis(fd, pn, Q()).invert(), fore: f, up: u, toShoulder: v3().subVectors(r['shoulder' + s].p, r['clav' + s].p) };
    }
    this.body = this.order.filter(k => !/^[ft]\d/.test(k) && !k.startsWith('eye')); this._getUpPoses(); prepareBody(this.scene); prepareBody(this.bobScene);
    // materials: look a little alive, and share the Fennec's own textures on the small world copy of the gun
    this.mats = {}; this.scene.traverse(o => { if (o.isMesh) this.mats[o.material.name] = o.material; });
    const vm = {}; viewModel?.traverse(o => { if (o.isMesh) vm[o.material.name] = o.material; });
    gunGltf.scene.updateMatrixWorld(true);
    this.gun = [0, 1].map(i => { const g = new THREE.Group(); gunGltf.scene.traverse(o => { if (o.isMesh && (o.name.startsWith('fennec_w' + i) || o.parent.name === 'fennec_w' + i)) { const src = vm[o.material.name]; const m = src ? this.worldMat(src) : o.material; const n = new THREE.Mesh(o.geometry, m); n.applyMatrix4(o.matrixWorld); n.castShadow = true; n.receiveShadow = i === 0; g.add(n); } }); return g; });
  }
  /** Half-way poses for getting up, as forward turns of each part in degrees: sitting with the knees drawn up, and on hands and knees. */
  _getUpPoses() {
    const fk = (deg, z) => {
      const R = {}, P = {}, r = this.rest; for (const k of this.order) { const par = r[k].parent, g = deg[k.replace(/[LR]$/, '')]; R[k] = g === undefined ? (par ? R[par].clone() : Q()) : Q().setFromAxisAngle(X, g * DEG); P[k] = par ? v3().subVectors(r[k].p, r[par].p).applyQuaternion(R[par]).add(P[par]) : v3(0, 1, z); }
      const low = Math.min(...['L', 'R'].flatMap(s => [P['ankle' + s].y - 0.06, P['ball' + s].y - 0.02, P['knee' + s].y - 0.055]), P.root.y - 0.1); P.root.y -= low; return { R, P };
    };
    this.getUp = { sit: fk({ root: -14, spine1: -4, spine2: 10, chest: 26, clav: 26, neck1: 20, neck2: 12, head: 4, hip: -146, knee: 14, ankle: 0, ball: 0, shoulder: 44, elbow: 16, wrist: -10 }, -0.26), four: fk({ root: 72, spine1: 74, spine2: 70, chest: 62, clav: 62, neck1: 44, neck2: 28, head: 8, hip: -16, knee: 84, ankle: 80, ball: 24, shoulder: -12, elbow: -6, wrist: -50 }, -0.02) };
  }
  worldMat(src) { this._wm ||= {}; if (!this._wm[src.name]) { const m = this._wm[src.name] = src.clone(); m.envMap = null; m.envMapIntensity = 1; } return this._wm[src.name]; }
}

/** One character's bones and meshes. */
export class Rig {
  constructor(model) {
    this.M = model; const root = this.root = cloneSkinned(model.scene); this.B = {}; const byName = {}; root.traverse(o => { byName[o.name] = o; });
    for (const k of model.order) this.B[k] = byName[model.rest[k].name];
    this.lods = [[], [], []]; let skel = null;
    root.traverse(o => { if (!o.isSkinnedMesh) return; if (!skel) skel = o.skeleton; else { o.skeleton.boneTexture?.dispose?.(); o.skeleton = skel; } o.frustumCulled = false; const l = o.name === 'ford_lod1' ? 1 : o.name === 'ford_lod2' ? 2 : 0; this.lods[l].push(o); o.castShadow = l === 2; o.receiveShadow = l === 0; });
    this.skel = skel; this.faces = this.lods[0].filter(o => o.morphTargetInfluences); this.lod = -1; this.setLod(0);
    this.gun = model.gun.map(g => g.clone()); this.gunRoot = new THREE.Group(); this.gun.forEach(g => this.gunRoot.add(g)); this.gunRoot.visible = false; this.tip = [0.31, -0.037]; root.add(this.gunRoot); this.gun[1].visible = false;
    this.R = {}; for (const k of model.order) this.R[k] = Q();                      // turn of each bone away from the rest pose, in model space
    this.P = {}; for (const k of model.order) this.P[k] = model.rest[k].p.clone();  // where each joint is, in model space
    // moving parts with their own memory
    this.phase = Math.random(); this.move = 0; this.run = 0; this.crouch = 0; this.aim = 0; this.look = { y: 0, p: 0 }; this.hipYaw = 0; this.bank = 0; this.time = rand(50); this.turnAmt = 0; this.gdy = { L: 0, R: 0 }; this.drop = 0;
    this.fl = { x: new Spring(120, 13), y: new Spring(120, 13), z: new Spring(120, 13), hx: new Spring(150, 13), hz: new Spring(150, 13) }; this.kick = new Spring(300, 22);
    this.face = Object.fromEntries(MORPHS.map(m => [m, 0])); this.faceT = Object.fromEntries(MORPHS.map(m => [m, 0])); this.blinkT = rand(1, 4); this.muzzle = v3(); this.muzzleDir = v3(0, 0, 1); this.hands = 0; this.wave = 0; this.cower = 0; this.beg = 0; this.kneel = 0; this.punch = 0; this.fists = 0; this.swing = 0;
  }
  /** Put another gun in his hands. */
  setGun(id) { this.gun.forEach(g => g.removeFromParent()); this.gun = id === 'fennec' ? this.M.gun.map(g => g.clone()) : [gunWhole(id), gunWhole(id, true, 1)]; this.gun.forEach(g => this.gunRoot.add(g)); this.tip = id === 'fennec' ? [0.31, -0.037] : this.gun[0].userData.info.muzzle; this.gun[0].visible = this.lod === 0; this.gun[1].visible = this.lod > 0; }
  /** 0 full detail, 1 and 2 simpler. The simplest one always throws the shadow. */
  setLod(l) {
    if (l === this.lod) return; this.lod = l;
    this.lods.forEach((set, i) => set.forEach(m => { m.visible = i === l || i === 2; if (i === 2) { m.material = l === 2 ? this.M.mats.low : (this.M.shadowOnly ||= new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); m.renderOrder = l === 2 ? 0 : -5; } }));
    if (this.gun) { this.gun[0].visible = l === 0; this.gun[1].visible = l > 0; }
  }
  _put(k) { // model-space turn -> the bone's own rotation
    const r = this.M.rest[k], p = r.parent; q1.copy(this.R[k]).multiply(r.q); q2.copy(p ? this.R[p] : q3.identity()).multiply(r.boneParentQ).invert(); this.B[k].quaternion.copy(q2.multiply(q1));
  }
  _pos(k) { const r = this.M.rest[k], p = r.parent; return this.P[k].subVectors(r.p, this.M.rest[p].p).applyQuaternion(this.R[p]).add(this.P[p]); }
  _follow(k) { this.R[k].copy(this.R[this.M.rest[k].parent]); this._pos(k); }

  /** s: { dt, speed, dirX, dirZ (where it walks, seen from the body), turn (rad/s), aim 0..1, aimPitch, aimYaw, armed, lookY, lookP, crouch, fear, ground(foot) } */
  pose(s) {
    const { dt } = s, M = this.M, R = this.R, P = this.P, F = this.fl; this.time += dt; const T = this.time;
    const v = s.speed, run = this.run = damp(this.run, smoothstep(v, 2.3, 4.3), 8, dt), move = this.move = damp(this.move, clamp(v / 0.9, 0, 1), 10, dt);
    const turn = this.turnAmt = damp(this.turnAmt, move < 0.25 ? clamp(Math.abs(s.turn || 0) / 1.6, 0, 1) : 0, 9, dt), crouch = this.crouch = damp(this.crouch, s.crouch || 0, 7, dt), aim = this.aim = damp(this.aim, s.aim || 0, 9, dt), cower = this.cower = damp(this.cower, s.cower || 0, 6, dt);
    for (const k in F) F[k].update(dt); this.kick.update(dt);
    const stride = lerp(0.72 + 0.46 * v, 1.25 + 0.41 * v, run) * lerp(1, 0.8, crouch) * lerp(1, 0.68, Math.abs(s.dirX || 0) * move), duty = lerp(0.62, 0.37, run); this.phase = fract(this.phase + (v * dt) / Math.max(stride, 0.6) + turn * dt * 1.5); const ph = this.phase, w2 = Math.PI * 2, amt = Math.max(move, turn * 0.6);
    // the hips turn towards where it is walking; walking backwards mirrors that
    let dx = s.dirX || 0, dz = s.dirZ ?? 1; const back = dz < -0.25 ? -1 : 1; const hy = clamp(Math.atan2(dx * back, Math.max(0.0001, dz * back)), -1.1, 1.1) * 0.62 * move; this.hipYaw = damp(this.hipYaw, hy, 8, dt);
    const blade = (0.3 * aim * (1 - move * 0.5)) * (s.armed ? 1 : 0);         // stand side-on when aiming
    const breathe = Math.sin(T * 1.7) * (1 - run * 0.4);

    // --- pelvis
    const bobW = -0.018 * Math.cos(2 * w2 * (ph - 0.06)), bobR = -0.042 * Math.cos(2 * w2 * (ph - 0.19)), kn = this.kneel, crDrop = 0.36 * crouch + 0.3 * cower + 0.405 * kn;
    const drop = 0.022 + 0.018 * move + 0.035 * run + 0.03 * aim + crDrop - lerp(bobW, bobR, run) * amt; this.drop = damp(this.drop, Math.max(0, -Math.min(this.gdy.L, this.gdy.R)), 12, dt);
    P.root.copy(M.rest.root.p); P.root.y -= drop + this.drop - breathe * 0.002; P.root.x += (0.02 * (1 - run * 0.6) * Math.sin(w2 * (ph - 0.06))) * amt + Math.sin(T * 0.55) * 0.012 * (1 - amt) * (1 - aim); P.root.z += -0.01 * run - 0.05 * crouch - 0.04 * cower - 0.03 * kn;
    const pYaw = -lerp(5, 8, run) * DEG * Math.cos(w2 * ph) * move * (back > 0 ? 1 : -0.6) + this.hipYaw - blade * 0.55, pRoll = 2.4 * DEG * Math.sin(w2 * (ph - 0.06)) * amt;
    R.root.setFromEuler(eu.set((3 + 5 * run) * DEG * move * dz + 0.18 * crouch, pYaw, pRoll, 'YXZ')); this._put('root'); this.B.root.position.copy(P.root).applyMatrix4(M.rootParentInv);

    // --- legs
    const S = stride * duty;
    for (const k of ['L', 'R']) {
      const g = M.leg[k], sg = k === 'L' ? 1 : -1, u0 = fract(ph + (k === 'L' ? 0 : 0.5)); let along, lift = 0, pitch = 0, toeFlat = 0;
      if (u0 < duty) { const u = u0 / duty; along = S * (0.5 - u); pitch = u < 0.14 ? -lerp(19, 6, run) * DEG * (1 - u / 0.14) : u > 0.58 ? lerp(38, 48, run) * DEG * Math.pow((u - 0.58) / 0.42, 1.6) : 0; toeFlat = 1; }
      else {
        const u = (u0 - duty) / (1 - duty), u2 = u * u, u3 = u2 * u, m0 = -S / duty * (1 - duty); along = (2 * u3 - 3 * u2 + 1) * -S / 2 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * S / 2 + (u3 - u2) * m0;
        lift = lerp(0.055 + 0.012 * v, 0.13 + 0.032 * v, run) * Math.sin(Math.PI * Math.pow(u, lerp(0.9, 0.72, run))); pitch = lerp(lerp(38, 48, run), -lerp(19, 6, run), smoothstep(u, 0, 0.92)) * DEG; if (run > 0) pitch += 32 * DEG * run * Math.sin(Math.PI * Math.min(1, u * 1.35));
      }
      // standing still: feet apart, one a little ahead when aiming; blended with the walk
      const wide = 0.115 + 0.035 * aim + 0.05 * crouch + 0.03 * cower, still = 1 - move, sx = sg * lerp(wide, lerp(0.095, 0.06, run), move), sz = sg * (0.03 + 0.12 * aim + 0.16 * crouch) * still;
      if (move < 0.98) { lift *= Math.max(move, turn * 0.9); pitch *= move; }
      const fy = this.hipYaw * 0.8 + sg * (0.13 * still + 0.05) - blade * 0.5 * still, mv = along * move; a.set(sx + dx * mv, 0, sz + dz * mv); if (dz < -0.25) pitch *= 0.4;
      if (s.ground && dt > 0) this.gdy[k] = damp(this.gdy[k], s.ground(a), 16, dt); else if (!s.ground) this.gdy[k] = 0; a.y = this.gdy[k] + lift; if (kn > 0.001) { a.z = lerp(a.z, -0.5, kn); a.y += 0.05 * kn + 0.05 * Math.sin(kn * Math.PI); pitch = lerp(pitch, 78 * DEG, kn); }
      // foot: roll over the ball at the back, over the heel at the front
      q1.setFromAxisAngle(Y, fy); q2.setFromAxisAngle(X, pitch); const RF = R['ankle' + k].multiplyQuaternions(q1, q2); const an = P['ankle' + k];
      if (pitch > 0) { b.copy(g.ball).applyQuaternion(q1); an.copy(a); an.y += M.rest['ankle' + k].p.y; an.add(b); b.copy(g.ball).applyQuaternion(RF); an.sub(b); } else { b.set(0, -0.076, -0.055).applyQuaternion(q1); an.copy(a); an.y += M.rest['ankle' + k].p.y; an.add(b); b.set(0, -0.076, -0.055).applyQuaternion(RF); an.sub(b); }
      an.z -= 0.012;
      const hp = P['hip' + k].copy(g.hip).applyQuaternion(R.root).add(P.root); c.set(Math.sin(fy + sg * (0.06 + 0.2 * crouch + 0.1 * cower)), 0, Math.cos(fy + sg * (0.06 + 0.2 * crouch + 0.1 * cower)));
      this._limb(hp, an, c, g.l1, g.l2, P['knee' + k], g.b1, g.b2, R['hip' + k], R['knee' + k], -1); an.copy(P['knee' + k]).addScaledVector(d, g.l2);
      this._put('hip' + k); this._put('knee' + k); this._put('ankle' + k);
      R['ball' + k].copy(RF); if (pitch > 0 && toeFlat) R['ball' + k].slerp(q1, 0.85 * move); this._put('ball' + k);
    }

    // --- spine and head
    const sway = lerp(5, 9, run) * DEG * Math.cos(w2 * ph) * move * (1 - aim * 0.7), lean = (2 * move + 9 * run) * DEG * dz + (s.armed ? 7 * aim * DEG : 0) + 22 * DEG * crouch + 34 * DEG * cower + 7 * DEG * kn + this.fists * 9 * DEG + this.punch * 10 * DEG, tY = (s.aimYaw || 0) * aim, tP = -(s.aimPitch || 0) * aim;
    const wantY = clamp(s.lookY || 0, -1.25, 1.25), wantP = clamp(s.lookP || 0, -0.75, 0.75); this.look.y = damp(this.look.y, wantY, 9, dt); this.look.p = damp(this.look.p, wantP, 9, dt);
    const fx = F.x.x, fy = F.y.x, fz = F.z.x, tw = -blade; // chest turns right so the left shoulder leads
    const spine = (k, wL, wT, extra = 0) => { this._pos(k); R[k].setFromEuler(eu.set(lean * wL + tP * wL * 0.55 + breathe * 0.008 + fx * wL + extra, (sway * wT + tY * wT * 0.55 + tw * wT + this.look.y * 0.16 * wT * (1 - aim)) + fy * wT, fz * wL - pRoll * 0.5 * wT, 'YXZ')); this._put(k); };
    spine('spine1', 0.35, 0.3); spine('spine2', 0.7, 0.65); spine('chest', 1, 1);
    const hx = F.hx.x, hz = F.hz.x, lookP = -this.look.p, cheek = aim * (s.armed ? 1 : 0); // cheek to the stock when aiming
    [['neck1', 0.3], ['neck2', 0.6], ['head', 1]].forEach(([k, w]) => { this._pos(k); R[k].setFromEuler(eu.set(lerp(lean * 0.75 * (1 - w) + tP * 0.5, lookP + 0.03, w) + (0.15 * cheek + 0.3 * cower) * w + hx * w, lerp((sway * 0.5 + tY * 0.55 + tw) * (1 - w), lerp(this.look.y, tY, cheek), w) + 0.0, (hz - 0.17 * cheek) * w, 'YXZ')); this._put(k); });
    this._pos('jaw'); this._follow('headTop');

    // --- arms
    for (const k of ['L', 'R']) { R['clav' + k].copy(R.chest); if (cheek > 0.01) R['clav' + k].premultiply(q1.setFromAxisAngle(Y, (k === 'L' ? -0.12 : 0.1) * cheek)); if (cower > 0.01) R['clav' + k].premultiply(q1.setFromAxisAngle(Zv, (k === 'L' ? 0.2 : -0.2) * cower)); this._pos('clav' + k); this._put('clav' + k); P['shoulder' + k].copy(M.arm[k].toShoulder).applyQuaternion(R['clav' + k]).add(P['clav' + k]); }
    if (s.armed) this._armed(s, run, move, ph, w2, breathe); else this._free(s, run, move, ph, w2, breathe, cower);
    this._express(dt, s);
  }

  /** Your own body in first person, set directly. Everything is measured from the eyes: x left, y up, z forward. */
  posture(o) {
    const M = this.M, R = this.R, P = this.P; P.root.copy(o.root); R.root.setFromEuler(eu.set(o.pitch, 0, o.roll || 0, 'YXZ')); this._put('root'); this.B.root.position.copy(P.root).applyMatrix4(M.rootParentInv);
    for (const k of ['L', 'R']) { const g = M.leg[k], hp = P['hip' + k].copy(g.hip).applyQuaternion(R.root).add(P.root), an = P['ankle' + k].copy(o.ank[k]); c.set(k === 'L' ? 0.16 : -0.16, 0.95, 0.35); R['ankle' + k].setFromEuler(eu.set(o.foot, k === 'L' ? 0.1 : -0.1, 0, 'YXZ')); this._limb(hp, an, c, g.l1, g.l2, P['knee' + k], g.b1, g.b2, R['hip' + k], R['knee' + k], -1); an.copy(P['knee' + k]).addScaledVector(d, g.l2); R['ball' + k].copy(R['ankle' + k]); for (const n of ['hip', 'knee', 'ankle', 'ball']) this._put(n + k); }
    R.chest.identity(); for (const k of ['spine1', 'spine2', 'chest', 'neck1', 'neck2', 'head']) { R[k].identity(); if (k === 'chest') { if (o.chest) P.chest.copy(o.chest); else P.chest.set(0, -0.36, -0.12); } else this._pos(k); this._put(k); }   // shoulders hang from the eyes, whatever the hips do
    this.B.chest.position.copy(M.rest.chest.lp); this.B.chest.parent.updateWorldMatrix(true, false); this.root.updateWorldMatrix(true, false); this.B.chest.position.copy(this.B.chest.parent.worldToLocal(this.root.localToWorld(a.copy(P.chest))));
    for (const k of ['L', 'R']) { R['clav' + k].identity(); this._pos('clav' + k); this._put('clav' + k); const sg = k === 'L' ? 1 : -1; P['shoulder' + k].copy(M.arm[k].toShoulder).add(P['clav' + k]); const w = o.hand[k]; if (w?.f) { this._reach(k, g1.copy(w), c.copy(w.pole), f1.copy(w.f), n1.copy(w.n)); this._fingers(k, w.curl, undefined, 0.2); } else if (w) { a.set(w.x, w.y + 0.045, w.z - 0.07); g1.copy(a); c.set(sg * 0.8, 0.1, -0.7); f1.set(-sg * 0.12, -0.12, 1).normalize(); n1.set(0, -1, -0.12).normalize(); this._reach(k, g1, c, f1, n1); this._fingers(k, 0.16, undefined, 0.15); } else { g1.set(sg * 0.25, -0.75, 0); c.set(0, 0, -1); f1.set(0, -1, 0); n1.set(-sg, 0, 0); this._reach(k, g1, c, f1, n1); } }
  }
  /** Two-segment reach from `from` to `to`; the joint bends towards `pole`. Leaves the lower direction in d. */
  _limb(from, to, pole, l1, l2, mid, b1, b2, r1, r2, sign) {
    t1.subVectors(to, from); let len = t1.length(); const max = (l1 + l2) * 0.997; if (len > max) len = max; if (len < Math.abs(l1 - l2) + 0.02) len = Math.abs(l1 - l2) + 0.02; t1.normalize();
    const ca = clamp((l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), -1, 1), sa = Math.sqrt(1 - ca * ca); t2.copy(pole).addScaledVector(t1, -pole.dot(t1)).normalize();
    b.copy(t1).multiplyScalar(ca).addScaledVector(t2, sa); mid.copy(from).addScaledVector(b, l1); d.copy(from).addScaledVector(t1, len).sub(mid).normalize();
    const hinge = sign < 0 ? c2.crossVectors(t2, t1) : c2.crossVectors(t1, t2); // knees bend one way, elbows the other
    basis(b, hinge, q3); r1.multiplyQuaternions(q3, b1); basis(d, hinge, q3); r2.multiplyQuaternions(q3, b2);
  }
  /** Arm to a wrist position, with the hand turned so its fingers point along f and its palm along n. */
  _reach(k, wrist, pole, f, n) {
    const A = this.M.arm[k], R = this.R, P = this.P; this._limb(P['shoulder' + k], wrist, pole, A.l1, A.l2, P['elbow' + k], A.b1, A.b2, R['shoulder' + k], R['elbow' + k], -1);
    P['wrist' + k].copy(P['elbow' + k]).addScaledVector(d, A.l2); handBasis(f, n, q3); R['wrist' + k].multiplyQuaternions(q3, A.hb); this._armBones(k);
  }
  /** Spread the twist of the hand and upper arm along the arm so the sleeve does not wring. */
  _armBones(k) {
    const A = this.M.arm[k], R = this.R, tw = (from, to, axis, amt, out) => { q1.copy(from).invert().multiply(to); const dot = q1.x * axis.x + q1.y * axis.y + q1.z * axis.z; q2.set(axis.x * dot, axis.y * dot, axis.z * dot, q1.w).normalize(); if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w); q1.identity().slerp(q2, amt); return out.copy(from).multiply(q1); };
    tw(R['elbow' + k], R['wrist' + k], A.fore, 0.5, R['foreTwist' + k]); tw(R['shoulder' + k], R['clav' + k], A.up, 0.75, R['upTwist' + k]);
    for (const n of ['shoulder', 'upTwist', 'elbow', 'foreTwist', 'wrist']) this._put(n + k);
  }
  _fingers(k, curl, index, thumb) {
    const B = this.B, r = this.M.rest; for (let f = 1; f < 5; f++) { const c0 = f === 1 && index !== undefined ? index : curl; for (let j = 1; j < 4; j++) { const n = `f${f}${j}${k}`; B[n].quaternion.copy(r[n].lq).multiply(q1.setFromAxisAngle(Zv, -c0 * [0, 0.95, 1.25, 0.8][j] * (1 + (f - 2) * 0.05))); } }
    for (let j = 1; j < 4; j++) { const n = `t${j}${k}`; B[n].quaternion.copy(r[n].lq).multiply(q1.setFromAxisAngle(j === 1 ? X : Zv, (j === 1 ? 0.55 : -0.5) * thumb)); }
  }

  _armed(s, run, move, ph, w2, breathe) {
    const { R, P } = this, aim = this.aim, K = this.kick.x, low = 1 - aim, swing = Math.sin(w2 * ph * 1) * move;
    // where the gun is: raised to the shoulder, or carried low across the body
    const aimP = (s.aimPitch || 0), aimY = (s.aimYaw || 0);
    q1.setFromEuler(eu.set(-aimP * 0.95 - K * 0.1, aimY, 0, 'YXZ')); a.set(-0.012, 0.055, 0.335 - K * 0.05).applyQuaternion(q1); a.add(t1.set(-0.064, 1.462 - this.drop - 0.03, 0.0)); a.x += Math.sin(this.time * 0.9) * 0.002; a.y += breathe * 0.003 - 0.36 * this.crouch - 0.018 * move; a.z += 0.12 * this.crouch;
    b.set(-0.03 + swing * 0.03 * run, 0.0 + breathe * 0.004 + Math.abs(Math.cos(w2 * ph)) * 0.03 * run, 0.3).sub(t2.set(0, 0.2 - 0.06 * run, 0)).applyQuaternion(R.chest).add(P.chest); // low ready rides on the chest
    q2.setFromEuler(eu.set((0.62 - 0.5 * run) + swing * 0.05, 0.5 + 0.35 * run + swing * 0.12 * run, 0.12 + 0.3 * run, 'YXZ')).premultiply(R.chest);
    const G = this.gunRoot; const u = aim * aim * (3 - 2 * aim); G.position.copy(b).lerp(a, u); q2.slerp(q1, u); G.quaternion.copy(q2).multiply(Y180); // the gun points along -z in its own space
    const gp = (x, up, fw, out) => out.set(x, up, -fw).applyQuaternion(G.quaternion).add(G.position), gd = (x, up, fw, out) => out.set(x, up, -fw).applyQuaternion(G.quaternion).normalize();
    // right hand round the pistol grip, left hand round the magazine well
    gd(0.22, -0.3, 0.93, f1); gd(-0.96, -0.02, 0.24, n1); gd(0.05, 0.94, 0.33, t3); gp(0.004, -0.066, 0.017, g1).addScaledVector(f1, -0.08).addScaledVector(n1, -0.027).addScaledVector(t3, -0.012);
    c.set(-0.75, -0.72, -0.2 + 0.3 * low).applyQuaternion(R.chest); this._reach('R', g1, c, f1, n1);
    if (this.hands < 0.5) { gd(-0.2, -0.22, 0.95, f1); gd(0.97, 0.02, 0.2, n1); gd(0, 0.95, 0.28, t3); gp(-0.008, -0.088, 0.128, g1).addScaledVector(f1, -0.08).addScaledVector(n1, -0.028).addScaledVector(t3, -0.012); c.set(0.5, -0.86, 0.1).applyQuaternion(R.chest); this._reach('L', g1, c, f1, n1); this._fingers('L', 0.62, undefined, 0.5); }
    this._fingers('R', 0.98, this.trigger ? 0.75 : 0.5, 0.7); this.muzzle.copy(gp(0, this.tip[1], this.tip[0], g1)); this.muzzleDir.copy(gd(0, 0, 1, f1));
  }

  _free(s, run, move, ph, w2, breathe, cower) {
    const { R, P } = this, A = lerp(20, 44, run) * DEG * move, idle = 1 - move, up = this.wave;
    for (const k of ['L', 'R']) {
      const sg = k === 'L' ? 1 : -1, sw = -sg * Math.cos(w2 * ph + 0.25), an = A * sw + 0.05 * run - 0.03, ab = lerp(0.13, 0.2, run) + 0.012 * breathe, be = lerp(17, 88, run) * DEG * lerp(0.75, 1, move) + (sw > 0 ? 14 : 4) * DEG * sw * move + 0.12 * idle;
      a.set(sg * Math.sin(ab), -Math.cos(ab) * Math.cos(an), Math.cos(ab) * Math.sin(an)).applyQuaternion(R.chest); // upper arm
      const inward = lerp(0.12, 0.4, run); b.set(-sg * Math.sin(inward) * Math.sin(be), -Math.cos(an + be), Math.sin(an + be)).normalize().applyQuaternion(R.chest); // forearm
      if (cower > 0.01) { a.lerp(t1.set(sg * 0.35, -0.35, 0.86).applyQuaternion(R.chest), cower).normalize(); b.lerp(t1.set(-sg * 0.42, 0.88, 0.05).applyQuaternion(R.chest), cower).normalize(); }
      if (this.beg > 0.01) { // hands up; on his knees they come together in front of him
        const B = this.beg, K = this.kneel, sh = Math.sin(this.time * 31 + sg) * 0.018 + Math.sin(this.time * 4.3 + sg * 2) * 0.03; t1.set(sg * lerp(0.72, 0.16, K), lerp(-0.18, -0.66, K) + sh, lerp(0.42, 0.62, K)).applyQuaternion(R.chest); a.lerp(t1, B).normalize(); t1.set(sg * lerp(0.1, -0.47, K) + sh, lerp(0.95, 0.68, K), lerp(0.28, 0.52, K)).applyQuaternion(R.chest); b.lerp(t1, B).normalize(); }
      if (this.fists > 0.01) { const hit = this.punch * (((this.swing === 1) === (k === 'R')) ? 1 : 0), F = this.fists; t1.set(sg * lerp(0.32, 0.05, hit), lerp(-0.72, 0.02, hit), lerp(0.42, 1, hit)).applyQuaternion(R.chest); a.lerp(t1, F).normalize(); t1.set(sg * lerp(-0.42, -0.14, hit), lerp(0.72, 0.06, hit), lerp(0.55, 1, hit)).applyQuaternion(R.chest); b.lerp(t1, F).normalize(); }
      if (up > 0.01 && k === 'R') { const wv = Math.sin(this.time * 9) * 0.35; a.lerp(t1.set(-0.62, 0.35, 0.35).applyQuaternion(R.chest), up).normalize(); b.lerp(t1.set(-0.1 + wv, 0.95, 0.2).applyQuaternion(R.chest), up).normalize(); }
      const ar = this.M.arm[k], el = P['elbow' + k].copy(P['shoulder' + k]).addScaledVector(a, ar.l1); c2.crossVectors(a, b); if (c2.lengthSq() < 1e-4) c2.set(-1, 0, 0); c2.normalize();
      basis(a, c2, q3); R['shoulder' + k].multiplyQuaternions(q3, ar.b1); basis(b, c2, q3); R['elbow' + k].multiplyQuaternions(q3, ar.b2); P['wrist' + k].copy(el).addScaledVector(b, ar.l2);
      f1.copy(b); n1.set(-sg, 0, 0.25 * idle).applyQuaternion(R.chest); if (cower > 0.01) { n1.lerp(t1.set(-sg * 0.7, 0, -0.7).applyQuaternion(R.chest), cower); } if (up > 0.01 && k === 'R') n1.lerp(t1.set(0, 0, 1).applyQuaternion(R.chest), up); if (this.beg > 0.01) n1.lerp(t1.set(-sg * this.kneel, 0, 1 - this.kneel * 0.8).applyQuaternion(R.chest), this.beg); f1.addScaledVector(n1.normalize(), 0.12).normalize();
      handBasis(f1, n1, q3); R['wrist' + k].multiplyQuaternions(q3, ar.hb); this._armBones(k); this._fingers(k, lerp(lerp(lerp(0.3, 0.75, run), 0.06, Math.max(k === 'R' ? up : 0, this.beg)), 1, this.fists), undefined, 0.25 + 0.3 * run);
    }
  }

  _express(dt, s) {
    const f = this.face, w = this.faceT; this.blinkT -= dt; if (this.blinkT < -0.13) this.blinkT = rand(1.6, 5.2); const bl = this.blinkT < 0 ? Math.sin(-this.blinkT / 0.13 * Math.PI) : 0;
    for (const m of MORPHS) f[m] = damp(f[m], w[m], 12, dt); if (this.lod !== 0) return; const eye = clamp(f.blink + bl + 0.16 - f.wide * 0.16, 0, 1);
    for (const o of this.faces) { const D = o.morphTargetDictionary, I = o.morphTargetInfluences; for (const m of MORPHS) if (D[m] !== undefined) I[D[m]] = m === 'blink' ? eye : f[m]; }
    const ey = clamp((s.lookY || 0) - this.look.y, -0.4, 0.4), ep = clamp((s.lookP || 0) - this.look.p, -0.3, 0.3), jit = Math.sin(this.time * 2.3) * Math.sin(this.time * 0.77) * 0.05; for (const k of ['eyeL', 'eyeR']) { q1.setFromEuler(eu.set(-ep, ey + jit, 0, 'YXZ')); R_eye(this, k, q1); }
  }
  /** Remember how he lies (used when he gets up off the floor). `key` is the half-way pose: 'sit' or 'four'. */
  snapshot(rootQ, rootP, key) { const qi = Q().copy(rootQ).invert(), S = this.snap = { R: {}, p: v3(), key: this.M.getUp[key] }; for (const k in this.R) S.R[k] = qi.clone().multiply(this.R[k]); S.p.copy(this.P.root).sub(rootP).applyQuaternion(qi); }
  /** Getting up: from how he lay (up = 1) through the half-way pose to the animated one (up = 0). */
  mixGetUp(up) {
    const S = this.snap; if (!S) return; const K = S.key, R = this.R, P = this.P, ws = smoothstep(up, 0.42, 1), wk = smoothstep(up, 0, 0.6), body = this.M.body;
    for (const k of body) { R[k].slerp(K.R[k], wk).slerp(S.R[k], ws); if (k === 'root') P.root.lerp(K.P.root, wk).lerp(S.p, ws); else this._pos(k); }
    let low = 0; for (const s of ['L', 'R']) low = Math.min(low, P['ball' + s].y - 0.02, P['ankle' + s].y - 0.05, P['knee' + s].y - 0.05, P['wrist' + s].y - 0.02); if (low < 0) for (const k in P) P[k].y -= low; // nothing sinks into the floor
    this.B.root.position.copy(P.root).applyMatrix4(this.M.rootParentInv); for (const k of body) this._put(k); if (this.gunRoot.visible) this._gunInHand(smoothstep(up, 0.02, 0.34));
  }
  /** While he is down the gun stays in his right hand. */
  gripGun() { const G = this.gunRoot, qi = q3.copy(this.R.wristR).invert(); this.grip = { q: qi.clone().multiply(G.quaternion), p: G.position.clone().sub(this.P.wristR).applyQuaternion(qi) }; }
  _gunInHand(w) { const G = this.gunRoot, g = this.grip; if (!g) return; a.copy(g.p).applyQuaternion(this.R.wristR).add(this.P.wristR); q1.copy(this.R.wristR).multiply(g.q); G.position.lerp(a, w); G.quaternion.slerp(q1, w); }
  /** Pose straight from physics bodies: get(bone) returns a world turn or null; the group itself sits at the world origin. */
  fromBodies(get, rootPos, at = null) {
    const M = this.M, R = this.R; for (const k of M.order) {
      if (/^[ft]\d/.test(k) || k.startsWith('eye')) continue; const q = get(k);
      if (q) R[k].copy(q); else if (k === 'spine1') R[k].copy(get('root')).slerp(get('spine2'), 0.5); else if (k === 'neck1') R[k].copy(get('chest')).slerp(at?.('head') ? get('chest') : get('head'), 0.33); else if (k === 'neck2') R[k].copy(get('chest')).slerp(at?.('head') ? get('chest') : get('head'), 0.66);
      else if (k.startsWith('ball') || k.startsWith('toe') || k.startsWith('hand') || k === 'jaw' || k === 'headTop' || k.startsWith('clav') || k.startsWith('upTwist') || k.startsWith('foreTwist')) R[k].copy(R[M.rest[k].parent]);
      if (k === 'root') { this.P.root.copy(rootPos); this.B.root.position.copy(rootPos).applyMatrix4(M.rootParentInv); } else { this._pos(k); const w = at?.(k); if (w) { const r = M.rest[k]; b.subVectors(w, this.P[k]).applyQuaternion(q1.copy(R[r.parent]).multiply(r.boneParentQ).invert()).divideScalar(r.ps); this.P[k].copy(w); this.B[k].position.copy(r.lp).add(b); } } this._put(k);
    }
    for (const s of ['L', 'R']) this._armBones(s); if (this.gunRoot.visible) this._gunInHand(1);
  }
  setFace(o) { for (const m of MORPHS) this.faceT[m] = o[m] || 0; }
  /** Knock the body about: dir is the push direction in body space, k the strength. */
  flinch(dir, k, head) { const F = this.fl, b = head ? 2.4 : 5.2; F.x.kick(dir.z * k * b); F.z.kick(-dir.x * k * b); F.y.kick(rand(-2.4, 2.4) * k); F.hx.kick(dir.z * k * (head ? 8 : 2.4)); F.hz.kick(-dir.x * k * (head ? 6.5 : 1.8)); for (const s in F) { const m = s[0] === 'h' ? 10 : 7; F[s].v = clamp(F[s].v, -m, m); } }
  dispose() { this.skel?.dispose?.(); this.root.removeFromParent(); }
}
function R_eye(rig, k, q) { const r = rig.M.rest[k], hd = rig.R.head; q2.copy(hd).multiply(q).multiply(r.q); rig.B[k].quaternion.copy(q3.copy(rig.R.headTop).multiply(r.boneParentQ).invert().multiply(q2)); }
const eu = new THREE.Euler(), c2 = v3(), f1 = v3(), n1 = v3(), t3 = v3(), g1 = v3(), Y180 = new THREE.Quaternion(0, 1, 0, 0);
export { MORPHS };
