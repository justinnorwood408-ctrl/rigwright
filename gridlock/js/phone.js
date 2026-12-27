// Your phone. Tab takes it out of your pocket, and its screen is the menu: a real page laid exactly over the glass of the 3D model.
import { THREE, game, settings, clamp, lerp, v3, DEG } from './core.js';
import { loadModel } from './assets.js';
import { straighten } from './lens.js';

/** The phones to choose from. hole: the front camera, in metres from the middle of the phone (x, y, half width, half height). */
export const PHONES = {
  iphone: { name: 'iPhone 18 Pro Max', hole: [0.0007, 0.0737, 0.0072, 0.0033] },
  s26: { name: 'Galaxy S26 Ultra', hole: [0, 0.0745, 0.0021, 0.0021] },
  pixel: { name: 'Pixel 6 Pro', hole: [0, 0.0745, 0.0022, 0.0022] },
};
const Q = () => new THREE.Quaternion(), ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, step = (t, a, b) => ease((t - a) / (b - a)), ONE = v3(1, 1, 1);
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _d = new THREE.Matrix4(), _c = new THREE.Matrix4(), _a = v3(), _s = v3(), _p = v3(), _hl = v3(), _hr = v3(), _q = Q(), _q2 = Q(), _e = new THREE.Euler();
const hand = (d, n) => { const D = v3(...d).normalize(), N = v3(...n); N.addScaledVector(D, -N.dot(D)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(D, N, v3().crossVectors(D, N))); };
const GRIP = hand([0.9, 0.42, 0], [0, 0, 1]), T25 = Math.tan(25 * DEG), OUT = 0.62, IN = 0.36, LOOK = 5.2;
const box = document.getElementById('phone'), glass = document.getElementById('menu');

export class Phone {
  constructor(w) { this.w = w; this.gun = w.bones.ValveBipedAnim_Attachment_RH; this.gp = v3(); this.gq = Q(); this.moved = false; this.k = 0; this.want = false; this.models = {}; this.id = ''; this.next = ''; this.look = -1; this.at = v3(); this.turn = Q(); this.root = new THREE.Group(); this.root.visible = false; w.pose.add(this.root); this.shown = ''; }
  get up() { return this.k > 0; }
  /** Fetch a phone the first time it is wanted. */
  get(id, on) {
    const first = this.first?.id === id && this.first.model; return this.models[id] ||= (first ? Promise.resolve(first) : loadModel('phones/' + id, on)).then(g => {
      const o = g.scene, M = { obj: o }; o.traverse(x => {
        x.layers.set(1); x.frustumCulled = false; if (!x.isMesh) return; x.castShadow = x.receiveShadow = false; const m = x.material; if (m.transparent) x.renderOrder = 2; m.envMapIntensity = 1.25;
        if (m.name === 'SCREEN') { const P = x.geometry.attributes.position, b = new THREE.Box3(), at = v3(); x.updateWorldMatrix(true, false); for (let i = 0; i < P.count; i++) b.expandByPoint(at.fromBufferAttribute(P, i).applyMatrix4(x.matrixWorld)); let flat = 0; for (let i = 0; i < P.count; i++) { at.fromBufferAttribute(P, i).applyMatrix4(x.matrixWorld); if (at.y > b.max.y - 0.0002) flat = Math.max(flat, Math.abs(at.x - (b.min.x + b.max.x) / 2)); } M.scr = b; M.round = clamp((b.max.x - b.min.x) / 2 - flat, 0.001, 0.014); const t = m.emissiveMap || m.map; x.material = new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }); M.paper = t.image; }
      }); o.visible = false; this.root.add(o); return M;
    }).then(M => { this.ready ||= {}; this.ready[id] = M; return M; }, e => { delete this.models[id]; throw e; });
  }
  async pick(id) { if (!PHONES[id]) id = 'iphone'; this.next = id; try { await this.get(id); } catch (e) { console.error(e); if (this.next === id) { this.next = this.id; settings.phone = this.id || 'iphone'; game.ui?.toast('That phone could not be loaded'); game.ui?.sync(); } } if (!this.k) this._swap(); }
  _swap() { const M = this.ready?.[this.next]; if (!M || this.id === this.next) return; for (const i in this.ready) this.ready[i].obj.visible = i === this.next; this.id = this.next; this.M = M; this.shown = ''; const c = document.createElement('canvas'), im = M.paper; c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); c.toBlob(b => { if (this.M !== M || !b) return; if (this.url) URL.revokeObjectURL(this.url); this.url = URL.createObjectURL(b); glass.style.setProperty('--paper', `url(${this.url})`); }, 'image/webp', 0.9); }
  /** Out of the pocket, or back into it. */
  set(on) { if (on === this.want) return; this.want = on; this.look = -1; this.laid = null; if (!on) box.hidden = true; if (on) { const w = this.w; game.tools?.drop(); if (w.state !== 'throw' && w.state !== 'holster') w.idle(0.12); game.audio?.play('cloth', { gain: 0.6, wet: 0.05 }); game.audio?.play('whoosh', { gain: 0.12, rate: 1.5, delay: 0.12 }); } else if (this.k > 0.3) game.audio?.play('cloth', { gain: 0.45, rate: 0.9, wet: 0.05 }); }
  /** Turn it round in the hand to see all of it. */
  spin() { if (this.k >= 1) { this.look = 0; game.audio?.play('cloth', { gain: 0.3, rate: 1.2 }); } }

  /** Real seconds, before the picture is posed. */
  tick(rdt) {
    const on = this.want && !game.player.dead && this.id === this.next && !!this.M; this.k = clamp(this.k + (on ? rdt / OUT : -rdt / IN), 0, 1); if (this.k <= 0.02 && this.id !== this.next) this._swap(); if (this.look >= 0 && (this.look += rdt) > LOOK) this.look = -1;
    straighten(step(this.k, 0, 0.45)); if (this.k) this._place(); else if (this.root.visible) { this.root.visible = false; }
  }
  /** Where the phone rests on this screen: upright, or on its side when the window is low. */
  _place() {
    const W = innerWidth, H = innerHeight, key = [W, H, this.id].join(); if (key === this.shown) return; this.shown = key; const M = this.M, b = M.scr, side = this.side = H < 560 && W > H, L = 0.1636, w = 0.079, f = side ? Math.min(0.84 * H / w, 0.8 * W / L) : Math.min(0.92 * H / L, 0.95 * W / w); this.px = f;
    const sw = Math.round((b.max.x - b.min.x) * f), sh = Math.round((b.max.y - b.min.y) * f); this.gw = side ? sh : sw; this.gh = side ? sw : sh; this.scx = (b.min.x + b.max.x) / 2; this.scy = (b.min.y + b.max.y) / 2;
    const half = (side ? L : w) / 2 * f; this.left = Math.round(clamp(side ? half + Math.max(12, 0.03 * W) : 0.27 * W, half + (W < 700 && !side ? 4 : 26), Math.max(W / 2, half)) - this.gw / 2); this.top = Math.round((H - this.gh) / 2); if (W < 700 && !side) this.left = Math.round((W - this.gw) / 2);
    glass.style.width = this.gw + 'px'; glass.style.height = this.gh + 'px'; glass.classList.toggle('side', side);
    // the page has the glass's round corners and a hole for the front camera, so the real one shows through
    const r = M.round * f, [hx, hy, hw, hh] = PHONES[this.id].hole, G = (x, y) => (side ? [(y - b.min.y) * f, (x - b.min.x) * f] : [(x - b.min.x) * f, (b.max.y - y) * f]), [cx, cy] = G(hx, hy), a = (side ? hh : hw) * f, c = (side ? hw : hh) * f, q = Math.min(a, c), n = v => v.toFixed(1), rr = (x, y, X, Y, k) => `M${n(x + k)} ${n(y)}H${n(X - k)}A${n(k)} ${n(k)} 0 0 1 ${n(X)} ${n(y + k)}V${n(Y - k)}A${n(k)} ${n(k)} 0 0 1 ${n(X - k)} ${n(Y)}H${n(x + k)}A${n(k)} ${n(k)} 0 0 1 ${n(x)} ${n(Y - k)}V${n(y + k)}A${n(k)} ${n(k)} 0 0 1 ${n(x + k)} ${n(y)}Z`;
    glass.style.clipPath = `path(evenodd,"${rr(0, 0, this.gw, this.gh, r)}${rr(cx - a, cy - c, cx + a, cy + c, q)}")`; glass.style.setProperty('--bar', Math.ceil(side ? 26 : Math.max(30, cy + c + 7)) + 'px'); glass.style.setProperty('--edge', Math.ceil(side ? this.gw - cx + a + 8 : 14) + 'px'); glass.style.setProperty('--r', r + 'px');
  }
  /** The resting place in front of the camera, for the camera's own height and width. */
  _rest(at, turn) {
    const W = innerWidth, H = innerHeight, d = H / (2 * T25 * this.px), m = 1 / this.px, sx = (this.left + this.gw / 2 - W / 2) * m, sy = -(this.top + this.gh / 2 - H / 2) * m; turn.setFromEuler(_e.set(0, 0, this.side ? -Math.PI / 2 : 0)); _p.set(this.scx, this.scy, this.M.scr.max.z).applyQuaternion(turn); at.set(sx - _p.x, sy - _p.y, -d - _p.z); return d;
  }

  /** After the animation has moved the bones: gun down, left hand out with the phone. */
  update() {
    const w = this.w, rk = w.rack, { L, R } = rk, P = w.pose, g = this.gun, k = this.k, M = this.M; if (!M) return; rk.on = true; w.root.updateMatrixWorld(true); const inv = _m2.copy(P.matrixWorld).invert(), pq = P.getWorldQuaternion(Q()).invert();
    const now = a => ({ p: a.wr.getWorldPosition(v3()).applyMatrix4(inv), q: pq.clone().multiply(a.wr.getWorldQuaternion(Q())) }), nr = now(R), nl = now(L);
    const down = step(k, 0, 0.5), c = _a.set(0.075, -0.13, -0.2); _d.compose(v3(0.13 * down, -0.46 * down, 0.08 * down).add(c), _q.setFromEuler(_e.set(-0.62 * down, 0.25 * down, -0.35 * down)), ONE).multiply(_m.makeTranslation(-c.x, -c.y, -c.z));
    this.gp.copy(g.position); this.gq.copy(g.quaternion); this.moved = true; const s = v3().copy(g.scale); _m.copy(P.matrixWorld).multiply(_d).multiply(inv).multiply(g.matrixWorld).premultiply(_c.copy(g.parent.matrixWorld).invert()).decompose(g.position, g.quaternion, s);
    // the phone's own path: up from the pocket with its back to you, then over
    const d = this._rest(_a, _q), rise = 1 - Math.pow(1 - clamp((k - 0.3) / 0.7, 0, 1), 2.6), over = step(k, 0.42, 0.98), pocket = v3(_a.x * 0.6 - 0.1, -0.42, -0.2); let spin = (1 - over) * -2.7, nod = (1 - rise) * -0.9, roll = (1 - over) * 0.5, up = 0, away = 0;
    if (this.look >= 0) { const t = this.look, there = step(t, 0, 0.75) * (1 - step(t, LOOK - 0.8, LOOK)); spin -= there * (Math.PI - 0.42 * Math.cos(t * 1.15)); nod += there * 0.16 * Math.sin(t * 1.5); away = there * 0.35; up = there * 0.012; }
    this.at.lerpVectors(pocket, _a, rise); this.at.multiplyScalar(1 + away); this.at.y += up; this.turn.copy(_q2.setFromEuler(_e.set(nod, spin, roll, 'YXZ'))).multiply(_q); this.root.position.copy(this.at); this.root.quaternion.copy(this.turn); this.root.visible = k > 0.24; this.d = d;
    const plant = (a, x, y, z, f) => { a.sh.getWorldPosition(_s); _p.set(x, y, z).applyMatrix4(P.matrixWorld).sub(_s).multiplyScalar(f).applyQuaternion(a.cl.parent.getWorldQuaternion(_q).invert()).divideScalar(w.unit); a.cl.position.add(_p); a.shift.copy(_p); a.cl.updateMatrixWorld(true); };
    plant(R, 0.24, -0.34, 0.08, down); plant(L, -0.2 + Math.min(0, this.at.x), -0.34, 0.06, step(k, 0.05, 0.4)); R.hint = _hr.set(0.75, -1, 0.15).applyQuaternion(w.root.quaternion); L.hint = _hl.set(-0.7, -1, 0.1).applyQuaternion(w.root.quaternion);
    R.pos.copy(nr.p).applyMatrix4(_d); R.quat.setFromRotationMatrix(_d).multiply(nr.q); R.fing = null; R.k = 1; R.grip = 0; rk.arm(R, P);
    // the hand lies across the back, fingers round the far edge
    const h = this.side ? HOLD.side : HOLD.up, q = this.turn.clone().multiply(h.q).multiply(L.rest.basis), at = v3(...h.at).applyQuaternion(this.turn).add(this.at).sub(_p.copy(L.rest.grasp).applyQuaternion(q)), u = step(k, 0.04, 0.34), gp = nl.p.clone().applyMatrix4(_d), gq = _q2.setFromRotationMatrix(_d).multiply(nl.q), low = Math.sin(Math.PI * u) * 0.1; L.pos.lerpVectors(gp, at, u); L.pos.y -= low; L.quat.copy(gq).slerp(q, u); L.fing = this._fingers(L); L.k = 1; L.grip = u; rk.arm(L, P); L.hint = R.hint = null;
  }
  /** Fingers opened up from the grip on a gun to the width of a phone. */
  _fingers(L) { return this.fing ||= L.fingers.map((b, i) => { const m = /^j_(\w+?)_le_(\d)$/.exec(b.name), q = L.rest.q[i].clone(); if (!m) return q; const c = CURL[m[1]]?.[m[2]]; return c ? q.multiply(_q.setFromEuler(_e.set(c[0], c[1], c[2]))) : q; }); }
  /** Put the gun's bone back before the next animation step. */
  clear() { if (this.moved) { this.gun.position.copy(this.gp); this.gun.quaternion.copy(this.gq); this.moved = false; if (!this.k) this.w.rack.L.k = this.w.rack.R.k = 0; } }

  /** After the cameras are set: lay the page over the glass. */
  page() {
    const k = this.k, vis = this.want && this.M && k > 0.62; if (box.hidden !== !this.want && !vis) box.hidden = true; if (!vis) { if (!box.hidden) box.hidden = true; return; }
    const still = k >= 1 && this.look < 0, o = this.look >= 0 ? 1 - Math.max(0, Math.min(step(this.look, 0.1, 0.3), 1 - step(this.look, LOOK - 0.35, LOOK - 0.1))) : step(k, 0.78, 0.97); if (box.hidden) box.hidden = false; const key = still ? `${this.left},${this.top}` : ''; if (still && this.laid === key) return; this.laid = key; box.style.opacity = o; box.style.pointerEvents = still ? '' : 'none'; if (still) { box.style.transform = `translate(${this.left}px, ${this.top}px)`; return; }
    const W = innerWidth, H = innerHeight, vc = game.viewCamera, b = this.M.scr, m = 1 / this.px; this.root.updateWorldMatrix(true, false);
    // pixels on the page -> metres on the phone -> the picture -> pixels in the window
    _m.set(m, 0, 0, -this.gw / 2 * m, 0, -m, 0, this.gh / 2 * m, 0, 0, 1, 0, 0, 0, 0, 1); if (this.side) _m.premultiply(_c.makeRotationZ(Math.PI / 2)); _m.premultiply(_c.makeTranslation(this.scx, this.scy, b.max.z)); _m.premultiply(this.root.matrixWorld).premultiply(vc.matrixWorldInverse).premultiply(vc.projectionMatrix).premultiply(_c.set(W / 2, 0, 0, W / 2, 0, -H / 2, 0, H / 2, 0, 0, 0, 0, 0, 0, 0, 1)); const e = _m.elements; e[2] = e[6] = e[14] = 0; e[10] = 1; box.style.transform = `matrix3d(${e.map(x => +x.toFixed(7)).join()})`;
  }
}
/** Where the hand holds it (metres from the middle of the phone) and which way it lies, upright and on its side. */
export const HOLD = { up: { at: [-0.021, -0.036, -0.014], q: GRIP }, side: { at: [0.012, -0.075, -0.014], q: hand([-0.42, 0.9, 0], [0, 0, 1]) } };
/** How far each finger joint opens (or closes) from the grip on a gun. */
export const CURL = { index: { 1: [0, 0, -0.73], 2: [0, 0, -0.07] }, mid: { 1: [0, 0, -0.96], 2: [0, 0, -0.58], 3: [0, 0, 0.26] }, ring: { 1: [0, 0, -0.9], 2: [0, 0, -0.26] }, pinky: { 1: [0, 0, -0.7], 3: [0, 0, -0.1] }, thumb: { 1: [0, 0, -0.4] } };
