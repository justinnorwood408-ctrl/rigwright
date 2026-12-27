// You, seen from outside: the soldier's body, and the camera that swings out of your eyes to watch it when you die.
import { THREE, MeshoptDecoder, cloneSkinned } from '../vendor/three.bundle.js';
import { game, settings, v3, clamp, lerp, damp, rand, pick, smoothstep, DEG } from './core.js';
import { fetchBytes } from './assets.js';
import { GROUP } from './physics.js';
import { prepareBody } from './gore.js';
import { calibre } from './flesh.js';
import { Ford } from './ford.js';
import { input } from './input.js';
import { BEND } from './lens.js';
import { worn } from './guns.js';

const _a = v3(), _b = v3(), _c = v3(), _d = v3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), UP = v3(0, 1, 0), $ = id => document.getElementById(id);
const bytes = s => { const r = atob(s), b = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) b[i] = r.charCodeAt(i); return b; };

/** Read the packed soldier: three levels of detail, already fitted to the Fords' skeleton. */
export async function loadMe(on, size) {
  await MeshoptDecoder.ready; const [j, w] = await Promise.all([fetchBytes('assets/me/model.json', on), fetchBytes('assets/me/map.webp', on)]), D = JSON.parse(new TextDecoder().decode(j));
  const im = await createImageBitmap(new Blob([w], { type: 'image/webp' }), { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' }), map = new THREE.Texture(im); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true;
  // the triangles come in this order: his own carrier | body | helmet | the vest you buy
  const geos = D.lods.map(L => {
    const V = new Uint8Array(L.n * 24), I = new Uint8Array(L.ni * 4), n = L.n; MeshoptDecoder.decodeVertexBuffer(V, n, 24, bytes(L.v)); MeshoptDecoder.decodeIndexBuffer(I, L.ni, 4, bytes(L.i));
    const u = new Uint16Array(V.buffer), s = new Int8Array(V.buffer), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), J = new Uint16Array(n * 4), W = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) { P[i * 3 + c] = u[i * 12 + c] / 65535 * D.size + D.off[c]; N[i * 3 + c] = s[i * 24 + 8 + c] / 127; } U[i * 2] = u[i * 12 + 6] / 65535; U[i * 2 + 1] = u[i * 12 + 7] / 65535; for (let c = 0; c < 4; c++) { J[i * 4 + c] = V[i * 24 + 16 + c]; W[i * 4 + c] = V[i * 24 + 20 + c] / 255; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I.buffer), 1)); g.userData.cut = [...L.cut, L.ni]; return g;
  });
  return { joints: D.joints, geos, map };
}
/** The Fords' body with the soldier drawn on it. F: the FordModel, D: what loadMe gave. */
export function meModel(F, D) {
  const M = Object.create(F), scene = M.scene = cloneSkinned(F.scene), bones = {}, old = []; M.ragdoll = null; M.shadowOnly = null; scene.updateMatrixWorld(true); scene.traverse(o => { bones[o.name] = o; if (o.isMesh) old.push(o); }); for (const o of old) o.removeFromParent();
  const list = D.joints.map(n => bones[n]), inv = list.map(b => _m.copy(b.matrixWorld).invert().clone()), mk = name => { const m = new THREE.MeshStandardMaterial({ name, map: D.map, roughness: 0.88, metalness: 0, side: THREE.DoubleSide }); return m; };
  M.mats = { suit: mk('suit'), low: mk('low') };
  /** Put the bought vest on in place of his own carrier, or take it off. */
  M.wear = on => { if (M.vest === on) return; M.vest = on; for (const g of D.geos) { const [a, , c, n] = g.userData.cut; g.setDrawRange(on ? a : 0, on ? n - a : c); } };
  worn.piece = (id, m) => { const [, h, c, n] = D.geos[0].userData.cut, g = D.geos[0].clone(); g.setIndex(new THREE.BufferAttribute(g.index.array.slice(id === 'helmet' ? h : c, n), 1)); g.setDrawRange(0, Infinity); return new THREE.Mesh(g.toNonIndexed(), m || new THREE.MeshStandardMaterial({ map: D.map, roughness: 0.88 })); };
  D.geos.forEach((g, i) => { const m = new THREE.SkinnedMesh(g, i ? M.mats.low : M.mats.suit); m.name = i ? 'ford_lod' + i : 'me_body'; scene.add(m); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(list, inv), new THREE.Matrix4()); }); prepareBody(scene); M.wear(false); return M;
}

// where the bullets go in, on the body at rest: bone, part, x, y (z is found from the shot)
const EARLY = [['spine2', 'chest', 0.07, 1.14], ['shoulderL', 'limb', 0.21, 1.33], ['shoulderR', 'limb', -0.21, 1.33], ['hipL', 'limb', 0.1, 0.72], ['hipR', 'limb', -0.1, 0.7], ['chest', 'chest', -0.09, 1.3]];
const LAST = [['chest', 'chest', 0.035, 1.31], ['chest', 'chest', 0.035, 1.31], ['chest', 'chest', 0.03, 1.5]], HEAD = ['head', 'head', 0.01, 1.68];
const OUT = 0.62, HOLD = 3.9;                              // seconds to swing out; seconds of game time on the ground

export class DeathCam {
  constructor() { this.on = false; this.me = null; this.c = v3(); this.from = v3(); this.fq = new THREE.Quaternion(); this.f = v3(); }
  /** Seconds of game time before you get up again. */
  get length() { return this.on ? HOLD : 2.6; }
  /** The player has just died. from: where it came from, n: how hard it hit. */
  start(kind, from, n) {
    this.stop(); const p = game.player, cam = game.camera, mgr = game.npcs; if (!mgr?.me || p.pos.y < -12) return;
    if (this.me && !this.me.disposed) this.me.dispose(); mgr.list = mgr.list.filter(q => !q.disposed);
    const f = this.me = new Ford(mgr, 'me', p.pos, p.yaw + Math.PI, game.weapon.id); mgr.list.push(f); f.rig.setLod(0); f.lowMat = mgr.me.mats.low; f.fadeDir = 0; f.set.k.value = 3; f.vel.copy(p.vel); f.aim = f.armed ? 1 : 0; f.aimP = p.pitch * 0.8; f.crouch = f.rig.crouch = p.height < 1.5 ? 1 : 0; f.rig.root.visible = false; f._place(1); f.solid(false); if (game.fx.gore.on) f.bloody();
    f.rig.pose({ dt: 0.1, speed: 0, dirX: 0, dirZ: 1, turn: 0, aim: f.aim, aimPitch: f.aimP, aimYaw: 0, armed: true, lookY: 0, lookP: 0, crouch: f.crouch, cower: 0, ground: null });
    this.on = true; this.t = 0; this.skipOk = false; this.kind = kind; this.src = from ? from.clone() : p.forward(v3()).setY(0).normalize().multiplyScalar(6).add(p.pos); this.src.y = Math.max(this.src.y, p.pos.y - 1); this.power = clamp(n / 90, 0.25, 0.75); p.col.setEnabled(false);
    this.from.copy(cam.position); this.fq.copy(cam.quaternion); this.f.copy(p.pos).y += 1.15; this._side(); this.el = 13 * DEG; this.far = 2.7; this.r = 0.3; this.low = p.pos.y; document.body.classList.add('dying'); document.querySelectorAll('.splash').forEach(s => s.remove());
    this.shooter = kind === 'bullet' && from ? mgr.list.find(q => q !== f && q.armed && !q.dead && q.pos.distanceTo(from) < 1.2) : null; this.shots = []; this.cal = calibre(this.shooter?.gunId || 'ak47');
    if (kind === 'blast') this._blast(); else if (kind === 'bullet' && p.grounded) { const a = [...EARLY].sort(() => Math.random() - 0.5); this.shots = [[0.3, a[0]], [0.46, a[1]], [0.62, a[2]], [0.8, Math.random() < 0.2 ? HEAD : pick(LAST), 1]]; } else if (kind === 'melee' && p.grounded) this.shots = [[0.34, HEAD, 1]]; else this._die(pick(LAST));
  }
  stop() { if (!this.on) return; this.on = false; document.body.classList.remove('dying'); if (this.me && !this.me.dead && !this.me.disposed) this.me.dispose(); this.shots = []; game.player.col.setEnabled(true); if (game.lens) game.lens.fresh = true; }
  /** Pick the side with the most room, somewhere in front of the body so its face can be seen. */
  _side() {
    const p = game.player, o = _a.copy(p.pos).setY(p.pos.y + 1.2).clone(), front = p.yaw + Math.PI, toSrc = Math.atan2(this.src.x - p.pos.x, this.src.z - p.pos.z); let best = -9; const room = y => { _b.set(Math.sin(y), 0.24, Math.cos(y)).normalize(); const h = game.phys.ray(o, _b, 3.4, GROUP.staticOnly); return h ? h.t : 3.4; };
    for (let i = 0; i < 16; i++) { const y = front + i / 16 * 6.2832, s = Math.min(room(y), room(y + 0.35), room(y - 0.35)) / 3.4 * 1.6 + 0.45 * Math.cos(Math.abs(Math.atan2(Math.sin(y - front), Math.cos(y - front))) - 0.5) - 0.3 * Math.max(0, Math.cos(y - toSrc) - 0.93) * 14; if (s > best) { best = s; this.yaw = y; } } this.spin = room(this.yaw + 0.9) > room(this.yaw - 0.9) ? 0.2 : -0.2;
  }
  /** One bullet, from the shooter's gun into the body. */
  _hit([bone, part, x, y], last) {
    const f = this.me, R = f.rig, r = R.M.rest[bone], p = v3(x, y, 0.02).sub(r.p).applyQuaternion(R.R[bone]).add(R.P[bone]).applyQuaternion(R.root.quaternion).add(R.root.position), sh = this.shooter && !this.shooter.gone && !this.shooter.rag ? this.shooter : null, o = sh ? sh.muzzle.clone() : _c.copy(this.src).setY(this.src.y + 1.4).clone(), d = p.clone().sub(o).normalize(), at = p.clone().addScaledVector(d, -0.11);
    if (this.kind === 'melee') game.audio?.play('smack', { gain: 0.9, pos: at }); else { game.fx.tracer(o, at, [1, 0.62, 0.35]); if (sh) { game.fx.npcFlash(o, d); game.audio?.npcShot(o, 1); sh.rig.kick.kick(1.4); } else game.audio?.npcShot(o, 1); } game.fx.hitFord(at, d, last || part === 'head');
    if (last) return this._die(null, { dir: d, point: at, part, bone, kind: this.kind, force: 46, cal: this.cal });
    R.flinch(f.toBody(d, _d), 2.2, false); if (game.fx.gore.on) { game.fx.gore.wound(f, at, bone, 0.15); game.fx.gore.through(f, { point: at, dir: d, bone, cal: this.cal }); game.fx.gore.squirt(f, bone, { point: at, dir: d }); game.fx.gore.throwDrops(at, d, 5, 1.5, 6, 0.5, 0.26); }
  }
  /** The body gives way, and the blood comes. */
  _die(spot, o) {
    const f = this.me, G = game.fx.gore; if (f.dead) return; if (!o) { const [bone, part, x, y] = spot, R = f.rig, r = R.M.rest[bone], p = v3(x, y, 0.1).sub(r.p).applyQuaternion(R.R[bone]).add(R.P[bone]).applyQuaternion(R.root.quaternion).add(R.root.position), d = _c.copy(p).sub(this.src).setY(0).normalize().clone(); o = { dir: d, point: p, part, bone, kind: 'bullet', force: 34, cal: this.cal }; game.fx.hitFord(p, d, true); }
    f.hurt(999, o); if (!G.on) return;
    G.squirt(f, o.bone, { point: o.point, dir: o.dir, vital: { squirt: 1.2, vessel: 'main' } }); G.spray(o.point, o.dir, 2.6); G.spray(o.point, UP, 1.4); G.throwDrops(o.point, o.dir, 16, 2, 8, 0.8, 0.36); G.throwDrops(o.point, _b.copy(o.dir).negate(), 9, 1, 5, 0.8, 0.26);
  }
  _blast() {
    const f = this.me, k = this.power, d = _c.copy(f.pos).setY(f.pos.y + 1).sub(this.src).normalize().clone(), from = this.src.clone(), p = f.pos.clone(); p.y += 1.1; d.y = Math.max(0.35, d.y); d.normalize(); f.hurt(999, { dir: d, point: p.addScaledVector(d, -0.12), part: 'chest', bone: 'chest', kind: 'blast', force: 0 }); if (!f.rag) return;
    f.rag.impulseAll(q => v3().copy(q).sub(from).normalize().multiplyScalar(11 * k).add(_a.set(0, 5 * k, 0))); if (game.fx.gore.on) { game.fx.gore.blast(f, k, from); game.fx.gore.squirt(f, 'chest', { point: p, dir: d, vital: { squirt: 1.2, vessel: 'main' } }); }
  }
  /** How fast time runs while you watch. */
  get slow() { return !this.on ? 1 : this.t < 0.3 ? 0.5 : this.t < 1.75 ? 0.36 : this.t < 2.3 ? 0.36 + (this.t - 1.75) / 0.55 * 0.64 : 1; }
  /** Once per picture, before the people are drawn. dt: real seconds. */
  frame(dt) {
    if (!this.on) return; const me = this.me, cam = game.camera, w = game.weapon; this.t += dt; while (this.shots.length && this.t >= this.shots[0][0] && !me.gone) { const s = this.shots.shift(); this._hit(s[1], s[2]); }
    if (!input.fire && !input.held('Space')) this.skipOk = true; else if (this.skipOk && this.t > 1.6) { input.fire = false; game.player.deadT = 99; }
    w.root.visible = false; w.flash.visible = false; const gone = me.disposed, down = !!me.rag, at = _a; if (gone) at.copy(this.f); else if (down) at.copy(me.rag.center).setY(me.rag.center.y + 0.12); else at.copy(me.pos).setY(me.pos.y + 1.15 - me.rig.crouch * 0.3);
    const j = down ? 5 : 9; this.f.x = damp(this.f.x, at.x, j, dt); this.f.y = damp(this.f.y, at.y, j, dt); this.f.z = damp(this.f.z, at.z, j, dt);
    this.yaw += this.spin * dt * (this.t < 0.5 ? 0.4 : 1.15); this.el = damp(this.el, down ? 33 * DEG : 13 * DEG, 1.5, dt); this.far = damp(this.far, (down ? 2.5 : 2.8) * (cam.aspect < 1 ? 1.35 : 1), 2, dt);
    // out from the body, stopping short of walls
    _b.set(Math.sin(this.yaw) * Math.cos(this.el), Math.sin(this.el), Math.cos(this.yaw) * Math.cos(this.el)); const o = _c.copy(this.f); let max = this.far; const ray = (d, m) => { const h = game.phys.ray(o, d, m + 0.3, GROUP.staticOnly); return h ? Math.max(0.35, h.t - 0.3) : m; }; max = ray(_b, max); _d.crossVectors(_b, UP).normalize(); for (const s of [-0.12, 0.12]) max = Math.min(max, ray(v3().copy(_b).addScaledVector(_d, s).normalize(), max));
    this.r = max < this.r ? max : damp(this.r, max, 4, dt); const pos = _a.copy(this.f).addScaledVector(_b, this.r), k = smoothstep(this.t, 0, OUT);
    _m.lookAt(pos, this.f, UP); _q.setFromRotationMatrix(_m); cam.position.lerpVectors(this.from, pos, k); const sh = Math.max(0, 1 - this.t / 0.9) * 0.012, T = this.t; if (k >= 1) cam.position.copy(pos);
    cam.quaternion.slerpQuaternions(this.fq, _q, smoothstep(this.t, 0, OUT * 0.8)); cam.rotateZ(Math.sin(T * 31) * sh + Math.sin(T * 0.7) * 0.012); cam.rotateX(Math.sin(T * 27 + 1) * sh);
    cam.fov = lerp(cam.fov, 2 * Math.atan(Math.tan(27 * DEG) * (settings.bodycam ? 1 + BEND : 1)) / DEG, k); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (!gone) { const h = me.head; me.hidden = !down && cam.position.distanceTo(_b.set(h.x, h.y + 0.05, h.z)) < 0.5; }
  }
}
