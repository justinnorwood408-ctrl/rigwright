// Throwing a grenade by hand: the gun drops to your side, the pin comes out (or the rag is lit), wind up, over the top, gun back up.
import { THREE, game, clamp, lerp, v3 } from './core.js';
import { input } from './input.js';
import { gearModel } from './guns.js';

const Q = () => new THREE.Quaternion(), ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, step = (t, a, b) => ease((t - a) / (b - a)), EASE = [ease, x => x * x, x => 1 - (1 - x) * (1 - x)];
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _d = new THREE.Matrix4(), _a = v3(), _s = v3(), _p = v3(), _hl = v3(), _hr = v3(), _q = Q(), _q2 = Q(), _e = new THREE.Euler(), ONE = v3(1, 1, 1);
/** A turn that points the fingers along `d` with the palm facing `n` (right, up, back). */
const hand = (d, n) => { const D = v3(...d).normalize(), N = v3(...n); N.addScaledVector(D, -N.dot(D)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(D, N, v3().crossVectors(D, N))); };
const HOLD = hand([-0.5, 0.2, -0.84], [-0.84, 0.05, 0.5]), WIND = hand([0.05, 0.85, 0.5], [-0.25, 0.45, -0.85]), OUT = hand([-0.12, 0.35, -0.93], [-0.2, -0.9, -0.35]), DOWN = hand([-0.45, -0.62, -0.64], [-0.35, -0.6, 0.72]);
const PINCH = hand([0.86, 0.12, -0.5], [0.2, -0.75, 0.62]), OPEN = hand([0.35, 0.5, -0.8], [0.35, -0.75, -0.55]);
// moments in seconds: hand on the pin, pin out, arm back (waits here while the key is held), let go, all done
export const TT = { grab: 0.66, pin: 0.76, back: 1.1, go: 1.22, done: 1.76 };
// [time, where the palm is, how it is turned, 0 smooth 1 speeding up 2 slowing down]
const R_KEYS = [[0.26, [0.2, -0.46, -0.24], HOLD], [0.56, [0.075, -0.115, -0.37], HOLD, 2], [0.72, [0.07, -0.11, -0.37], HOLD], [0.79, [0.1, -0.12, -0.36], HOLD, 1], [0.88, [0.105, -0.115, -0.35], HOLD, 2], [TT.back, [0.27, 0.03, -0.1], WIND], [TT.go, [0.09, 0.07, -0.5], OUT, 1], [1.4, [-0.1, -0.33, -0.4], DOWN, 2], [1.58, [0.05, -0.55, -0.25], DOWN]];
const L_KEYS = pin => [[0.26, [-0.22, -0.46, -0.22], PINCH], [TT.grab, pin, PINCH, 2], [0.72, pin, PINCH], [0.82, [-0.1, -0.09, -0.31], PINCH, 1], [0.92, [-0.15, -0.12, -0.32], PINCH, 2], [TT.back, [-0.13, -0.13, -0.42], OPEN], [TT.go, [-0.16, -0.2, -0.34], OPEN, 1], [1.45, [-0.25, -0.5, -0.2], OPEN]];
const L_FIRE = tip => [[0.26, [-0.22, -0.46, -0.22], PINCH], [0.6, tip, PINCH, 2], [0.86, tip, PINCH], [TT.back, [-0.2, -0.36, -0.26], PINCH], [1.45, [-0.25, -0.5, -0.2], PINCH]];

let flameMap; function flame(layer, s = 1) {
  if (!flameMap) { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); if (x) { const g = (w, h, col, b) => { x.filter = `blur(${b}px)`; x.fillStyle = col; x.beginPath(); x.moveTo(32, 112 - h); x.bezierCurveTo(32 + w * 0.5, 112 - h * 0.6, 32 + w, 112 - h * 0.35, 32 + w * 0.8, 100); x.quadraticCurveTo(32, 122, 32 - w * 0.8, 100); x.bezierCurveTo(32 - w, 112 - h * 0.35, 32 - w * 0.3, 112 - h * 0.55, 32, 112 - h); x.fill(); }; g(21, 100, 'rgba(255,92,10,.75)', 5); g(14, 72, 'rgba(255,165,35,.95)', 3); g(8, 42, 'rgba(255,240,170,1)', 2); }
    flameMap = new THREE.CanvasTexture(c); flameMap.colorSpace = THREE.SRGBColorSpace; }
  const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameMap, transparent: true, depthWrite: false, toneMapped: false })); o.scale.set(0.045 * s, 0.09 * s, 1); o.center.set(0.5, 0.16); o.layers.set(layer); o.userData.s = s; return o;
}
const flicker = o => { const s = o.userData.s * (0.85 + Math.random() * 0.3); o.scale.set(0.045 * s, 0.09 * s * (0.85 + Math.random() * 0.3), 1); };
export const burningRag = () => { const f = flame(0, 2.4); f.position.y = 0.095; f.onBeforeRender = () => flicker(f); return f; };

export class Toss {
  constructor(w) {
    this.w = w; this.gun = w.bones.ValveBipedAnim_Attachment_RH; this.gp = v3(); this.gq = Q(); this.moved = false; this.k = 'he'; this.thrown = true; this.then = -1;
    const add = o => { o.traverse(x => { x.layers.set(1); x.frustumCulled = false; }); o.visible = false; w.pose.add(o); return o; }, metal = new THREE.MeshStandardMaterial({ color: '#c3c6c9', metalness: 0.9, roughness: 0.3 });
    this.obj = { he: add(gearModel('he')), fire: add(gearModel('fire')) }; const pin = new THREE.Group(), ring = new THREE.Mesh(new THREE.TorusGeometry(0.0155, 0.0016, 8, 28), metal), rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.03, 8).rotateZ(Math.PI / 2), metal); ring.position.x = -0.016; rod.position.x = 0.014; pin.add(ring, rod); this.pin = add(pin);
    const box = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.042, 0.011), new THREE.MeshStandardMaterial({ color: '#a8322a', roughness: 0.35 })), cap = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.013, 0.01), metal); cap.position.y = 0.027; box.add(body, cap); this.lighter = add(box); this.spark = flame(1, 0.55); this.spark.position.y = 0.036; box.add(this.spark); this.rag = flame(1, 1.5); this.rag.position.y = 0.09; this.obj.fire.add(this.rag);
    this.L = L_KEYS([0.036, -0.06, -0.365]); this.F = L_FIRE([0.055, -0.03, -0.352]);
  }
  get pulled() { return this.w.t >= TT.pin; }
  /** Begin; false when the hands are not free. */
  start(k) {
    const w = this.w; if (w.state === 'throw' || w.state === 'holster' || w.state === 'melee' || game.player.mantle) return false; game.tools?.drop(); this.k = k; this.thrown = false; this.then = -1; w.play('idle', { fade: 0.12, state: 'throw' }); return true;
  }
  /** The live grenade leaves the hand: thrown, or let fall. */
  release(drop) { if (this.thrown) return; this.thrown = true; game.shop.launch(this.k, drop); }
  /** Something else takes the hands. A grenade without its pin has to go somewhere. */
  stop(drop) { if (!this.thrown && this.pulled) this.release(drop); this.thrown = true; this.hide(); this.w.rack.L.k = this.w.rack.R.k = 0; }
  hide() { for (const o of [this.obj.he, this.obj.fire, this.pin, this.lighter]) o.visible = false; }
  /** Time and events, before the picture is posed. */
  tick() {
    const w = this.w, p = game.player; if (p.dead) { this.stop(true); w.idle(0.1); return; }
    if (w.t > TT.back && !this.thrown) { if (input.held('KeyH')) w.t = TT.back; else if (!this.swung) { this.swung = true; game.audio?.play('swing', { gain: 0.7 }); w.k.rx.kick(-1.2); p.punch.y.kick(0.5); p.punch.x?.kick(-0.6); } }
    if (w.t < TT.back) this.swung = false; if (w.t >= TT.go) this.release(false);
    if (w.t >= TT.done) { this.stop(); w.idle(0.12); if (this.then >= 0) w.equip(this.then); else if (w.tool === 0 && w.ammo <= 0) w.reload(); }
  }
  _key(K, t, a, turn) { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const A = K[i], B = K[i + 1], u = EASE[B[3] || 0](clamp((t - A[0]) / (B[0] - A[0]), 0, 1)); a.lerpVectors(_s.set(...A[1]), _p.set(...B[1]), u); turn.slerpQuaternions(A[2], B[2], u); }
  /** After the animation has moved the bones: put the gun away and move both hands. */
  update() {
    const w = this.w, rk = w.rack, { L, R } = rk, t = w.t, P = w.pose, g = this.gun, fire = this.k === 'fire'; rk.on = true; w.root.updateMatrixWorld(true); const inv = _m2.copy(P.matrixWorld).invert(), pq = P.getWorldQuaternion(Q()).invert();
    // both hands as they hold the gun now
    const now = a => ({ p: a.wr.getWorldPosition(v3()).applyMatrix4(inv), q: pq.clone().multiply(a.wr.getWorldQuaternion(Q())) }), nr = now(R), nl = now(L);
    // the gun swings down to your side and back, about its grip
    const down = Math.min(step(t, 0, 0.34), 1 - step(t, 1.34, TT.done)), c = _a.set(0.075, -0.13, -0.2); _d.compose(v3(0.1 * down, -0.41 * down, 0.06 * down).add(c), _q.setFromEuler(_e.set(-0.6 * down, 0.25 * down, -0.35 * down)), ONE).multiply(_m.makeTranslation(-c.x, -c.y, -c.z));
    this.gp.copy(g.position); this.gq.copy(g.quaternion); this.moved = true; const s = v3().copy(g.scale); _m.copy(P.matrixWorld).multiply(_d).multiply(inv).multiply(g.matrixWorld).premultiply(_m2.copy(g.parent.matrixWorld).invert()).decompose(g.position, g.quaternion, s);
    // the shoulders come forward a little
    const plant = (a, x, y, z) => { a.sh.getWorldPosition(_s); _p.set(x, y, z).applyMatrix4(P.matrixWorld).sub(_s).multiplyScalar(down).applyQuaternion(a.cl.parent.getWorldQuaternion(_q).invert()).divideScalar(w.unit); a.cl.position.add(_p); a.shift.copy(_p); a.cl.updateMatrixWorld(true); }; const reach = step(t, TT.back, TT.go) * (1 - step(t, TT.go, 1.5));
    plant(R, 0.23, -0.27 + 0.06 * reach, 0.08 - 0.12 * reach); plant(L, -0.21, -0.29, 0.05); R.hint = _hr.set(0.75, -1, 0.15).applyQuaternion(w.root.quaternion); L.hint = _hl.set(-0.7, -1, 0.1).applyQuaternion(w.root.quaternion);
    const pose = (a, K, n, from, to) => { const k = Math.min(step(t, from[0], from[1]), 1 - step(t, to[0], to[1])), at = v3(), turn = Q(); this._key(K, t, at, turn); const q = turn.clone().multiply(a.close.basis); a.palm = { at: at.clone(), turn }; at.sub(_p.copy(a.close.grasp).applyQuaternion(q)); const gp = n.p.clone().applyMatrix4(_d), gq = _q2.setFromRotationMatrix(_d).multiply(n.q); a.pos.lerpVectors(gp, at, k); a.quat.copy(gq).slerp(q, k); a.fing = a.close.q; a.k = 1; a.grip = k; return k; };
    const kr = pose(R, R_KEYS, nr, [0.18, 0.32], [1.36, 1.52]); pose(L, fire ? this.F : this.L, nl, [0.02, 0.3], [1.4, 1.7]); if (!fire && t > 0.95 && t < 1.5) L.grip *= 1 - 0.6 * step(t, 0.95, 1.05); if (t > TT.go) R.grip *= 1 - 0.45 * Math.min(step(t, TT.go, TT.go + 0.05), 1 - step(t, 1.4, 1.5));
    rk.arm(R, P); rk.arm(L, P); L.hint = R.hint = null;
    // what is in them. The grenade stands in the fist, thumb side up.
    const o = this.obj[this.k], other = this.obj[fire ? 'he' : 'fire']; other.visible = false; o.visible = !this.thrown && t > 0.26 && kr > 0.6; const stand = (o, h, lift) => { const D = _s.set(1, 0, 0).applyQuaternion(h.turn), N = _p.set(0, 1, 0).applyQuaternion(h.turn), U = v3().crossVectors(D, N); if (h === L.palm) U.negate(); o.quaternion.setFromRotationMatrix(_m.makeBasis(v3().crossVectors(U, N), U, N.clone())); o.position.copy(h.at).addScaledVector(U, lift).addScaledVector(N, h === R.palm ? -0.009 : 0); };
    stand(o, R.palm, fire ? 0.012 : 0.008); if (fire) { this.pin.visible = false; this.rag.visible = t > TT.pin; flicker(this.rag); this.lighter.visible = t > 0.26 && t < 1.4; stand(this.lighter, L.palm, 0.012); this.spark.visible = t > 0.68 && t < 0.98; flicker(this.spark); }
    else { this.lighter.visible = false; this.pin.visible = t > 0.26 && t < 1.4; if (t < 0.73) this.pin.position.set(0, 0.044, 0).applyQuaternion(o.quaternion).add(o.position).add(_p.set(-0.012, 0, 0)); else this.pin.position.copy(L.palm.at).add(_p.set(0.012, 0, 0)); }
  }
  /** Put the gun's bone back before the next animation step. */
  clear() { if (this.moved) { this.gun.position.copy(this.gp); this.gun.quaternion.copy(this.gq); this.moved = false; } }
}
