// Things to play with: loose physics props, and snap-to-grid building blocks. Everything wears the same grid look.
import { GUNS, gunWhole } from './guns.js';
import { THREE, game, clamp, rand, pick, v3, UP } from './core.js';
import { RAPIER, GROUP } from './physics.js';
import { FaceBuilder, gridMaterial, gridBox, gridWedge, asGrid } from './grid.js';
import { mergeGeometries } from '../vendor/three.bundle.js';
import { COLORS } from './world.js';

export const PALETTE = ['#ef8630', '#2ba3b8', '#e3e6ea', '#aeb6c1', '#444c58', '#d14a3e', '#efb43a', '#5fae63'];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = v3(), _s = v3(1, 1, 1), _g = v3(), _a = v3(), _b = v3(), _c = new THREE.Color(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const cyl = (r0, r1, h, seg, su, sv, col, y = 0) => asGrid(new THREE.CylinderGeometry(r0, r1, h, seg).translate(0, y, 0), su, sv, col), at = (g, x, y, z) => g.translate(x, y, z);
const cuboid = (x, y, z) => RAPIER.ColliderDesc.cuboid(x / 2, y / 2, z / 2);
const hull = pts => RAPIER.ColliderDesc.convexHull(new Float32Array(pts));
const barrier = () => { const f = new FaceBuilder(), c = new THREE.Color('#ffffff'), L = 1, P = [[-0.3, 0], [-0.3, 0.12], [-0.12, 0.4], [-0.08, 0.9], [0.08, 0.9], [0.12, 0.4], [0.3, 0.12], [0.3, 0]].map(([z, y]) => [z, y - 0.45]); for (let i = 0; i < P.length; i++) { const [z0, y0] = P[i], [z1, y1] = P[(i + 1) % P.length], l = Math.hypot(z1 - z0, y1 - y0), n = [0, (z1 - z0) / l, -(y1 - y0) / l]; f.quad([-L, y0, z0], [2 * L, 0, 0], [0, y1 - y0, z1 - z0], n, c, 1, 1, 0, y0, 4, l * 2); } for (const s of [-1, 1]) for (let i = 1; i < P.length - 1; i++) f.tri([s * L, P[0][1], P[0][0]], [s * L, P[i][1], P[i][0]], [s * L, P[i + 1][1], P[i + 1][0]], [s, 0, 0], c, [0, 0], [P[i][0] * 2, P[i][1] * 2], [P[i + 1][0] * 2, P[i + 1][1] * 2]); return f.build(); };

export const PROPS = {
  crate: { name: 'Crate', geo: () => gridBox(1, 1, 1, 0.5), col: () => cuboid(1, 1, 1), mass: 26, r: 0.7, h: 0.5 },
  box: { name: 'Small box', geo: () => gridBox(0.5, 0.5, 0.5, 0.25), col: () => cuboid(0.5, 0.5, 0.5), mass: 7, r: 0.36, h: 0.25 },
  barrel: { name: 'Barrel', geo: () => mergeGeometries([cyl(0.29, 0.29, 0.86, 20, 8, 4, '#ffffff'), cyl(0.31, 0.31, 0.05, 20, 8, 0.2, '#ffffff', 0.41), cyl(0.31, 0.31, 0.05, 20, 8, 0.2, '#ffffff', 0), cyl(0.31, 0.31, 0.05, 20, 8, 0.2, '#ffffff', -0.41)]), col: () => RAPIER.ColliderDesc.cylinder(0.44, 0.3), mass: 20, r: 0.45, h: 0.44, metal: true, mat: 'metal' },
  boom: { name: 'Explosive barrel', geo: () => mergeGeometries([cyl(0.29, 0.29, 0.86, 20, 8, 4, '#e0402f'), cyl(0.31, 0.31, 0.05, 20, 8, 0.2, '#e0402f', 0.41), cyl(0.312, 0.312, 0.2, 20, 8, 1, '#efb43a', 0), cyl(0.31, 0.31, 0.05, 20, 8, 0.2, '#e0402f', -0.41)]), col: () => RAPIER.ColliderDesc.cylinder(0.44, 0.3), mass: 20, r: 0.45, h: 0.44, metal: true, mat: 'metal', color: '#ffffff', boom: true },
  ball: { name: 'Bouncy ball', geo: () => asGrid(new THREE.SphereGeometry(0.3, 28, 18), 8, 4), col: () => RAPIER.ColliderDesc.ball(0.3).setRestitution(0.86).setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max), mass: 3, r: 0.3, h: 0.3 },
  bigball: { name: 'Giant ball', geo: () => asGrid(new THREE.SphereGeometry(1, 40, 26), 16, 8), col: () => RAPIER.ColliderDesc.ball(1).setRestitution(0.45), mass: 55, r: 1, h: 1 },
  plank: { name: 'Plank', geo: () => gridBox(3, 0.12, 0.6, 0.3), col: () => cuboid(3, 0.12, 0.6), mass: 13, r: 1.5, h: 0.06 },
  beam: { name: 'Beam', geo: () => gridBox(0.3, 4, 0.3, 0.3), col: () => cuboid(0.3, 4, 0.3), mass: 34, r: 2, h: 2 },
  domino: { name: 'Domino', geo: () => gridBox(0.5, 1, 0.14, 0.25), col: () => cuboid(0.5, 1, 0.14).setFriction(0.5), mass: 6, r: 0.55, h: 0.5 },
  wedge: { name: 'Ramp', geo: () => gridWedge(2, 1, 2.5, 0.5), col: () => hull([-1, -0.5, 1.25, 1, -0.5, 1.25, -1, -0.5, -1.25, 1, -0.5, -1.25, -1, 0.5, -1.25, 1, 0.5, -1.25]), mass: 60, r: 1.4, h: 0.5 },
  barrier: { name: 'Barrier', geo: barrier, col: () => hull([-1, -0.45, -0.3, -1, -0.45, 0.3, 1, -0.45, -0.3, 1, -0.45, 0.3, -1, -0.33, -0.3, -1, -0.33, 0.3, 1, -0.33, -0.3, 1, -0.33, 0.3, -1, 0.45, -0.08, -1, 0.45, 0.08, 1, 0.45, -0.08, 1, 0.45, 0.08]), mass: 140, r: 1.1, h: 0.45 },
  gong: { name: 'Steel target', geo: () => mergeGeometries([at(gridBox(0.7, 0.08, 0.7, 0.35, '#444c58'), 0, -0.86, 0), at(gridBox(0.08, 1.1, 0.08, 0.2, '#444c58'), 0, -0.3, 0), cyl(0.36, 0.36, 0.05, 32, 0.01, 0.01, '#e3e6ea').rotateX(Math.PI / 2).translate(0, 0.52, 0), cyl(0.24, 0.24, 0.06, 32, 0.01, 0.01, '#ef8630').rotateX(Math.PI / 2).translate(0, 0.52, 0), cyl(0.11, 0.11, 0.07, 24, 0.01, 0.01, '#d14a3e').rotateX(Math.PI / 2).translate(0, 0.52, 0)]), col: () => [cuboid(0.7, 0.08, 0.7).setTranslation(0, -0.86, 0), cuboid(0.08, 1.1, 0.08).setTranslation(0, -0.3, 0), RAPIER.ColliderDesc.cylinder(0.025, 0.36).setRotation({ x: 0.7071, y: 0, z: 0, w: 0.7071 }).setTranslation(0, 0.52, 0)], masses: [30, 2, 3], mass: 35, r: 0.95, h: 0.9, metal: true, mat: 'metal', color: '#ffffff', ring: true },
  pad: { name: 'Bounce pad', geo: () => mergeGeometries([at(gridBox(1.2, 0.12, 1.2, 0.3, '#444c58'), 0, -0.03, 0), at(gridBox(0.94, 0.06, 0.94, 0.235, '#efb43a'), 0, 0.05, 0)]), col: () => cuboid(1.2, 0.16, 1.2), mass: 45, r: 0.8, h: 0.08, color: '#ffffff', bounce: 13 },
  speaker: { name: 'Party speaker', col: () => cuboid(0.29, 0.566, 0.33), mass: 11, r: 0.33, h: 0.284, color: '#000000', cap: 24, song: true },
};
/** Ready-made arrangements: [prop, x, y, z, turn] relative to the spot, y measured from the ground. */
export const SETS = {
  pyramid: { name: 'Crate pyramid', make: () => { const r = []; for (let k = 0; k < 4; k++) for (let i = 0; i < 4 - k; i++) r.push(['crate', (i - (3 - k) / 2) * 1.02, 0.5 + k * 1.0, 0, 0]); return r; } },
  tower: { name: 'Box tower', make: () => { const r = []; for (let k = 0; k < 7; k++) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) r.push(['box', (a - 0.5) * 0.51, 0.25 + k * 0.5, (b - 0.5) * 0.51, 0]); return r; } },
  dominoes: { name: 'Domino run', make: () => { const r = []; for (let i = 0; i < 18; i++) { const a = i / 17 * Math.PI * 1.1; r.push(['domino', Math.sin(a) * 4.2 - 0, 0.5, -Math.cos(a) * 4.2 + 4.2, -a + Math.PI / 2]); } return r; } },
  barrels: { name: 'Barrel stack', make: () => [['barrel', -0.34, 0.44, 0.2, 0], ['boom', 0.34, 0.44, 0.2, 0], ['barrel', 0, 0.44, -0.4, 0], ['boom', 0, 1.33, 0, 0]] },
  seesaw: { name: 'Seesaw', make: () => [['wedge', 0, 0.5, -1.25, 0], ['wedge', 0, 0.5, 1.25, Math.PI], ['plank', 0, 1.07, 0, Math.PI / 2]] },
};

const WALL = '#ffffff';
/** Building blocks, measured in metres on the grid: boxes [x0,y0,z0,x1,y1,z1] around the centre of the footprint, y from 0. */
export const BLOCKS = {
  cube: { name: 'Cube', size: [1, 1, 1], boxes: [[-0.5, 0, -0.5, 0.5, 1, 0.5]] },
  big: { name: 'Big cube', size: [2, 2, 2], boxes: [[-1, 0, -1, 1, 2, 1]] },
  slab: { name: 'Half slab', size: [2, 0.5, 2], boxes: [[-1, 0, -1, 1, 0.5, 1]] },
  floor: { name: 'Floor', size: [4, 0.25, 4], boxes: [[-2, 0, -2, 2, 0.25, 2]] },
  wall: { name: 'Wall', size: [4, 3, 0.25], boxes: [[-2, 0, -0.125, 2, 3, 0.125]] },
  door: { name: 'Doorway', size: [4, 3, 0.25], boxes: [[-2, 0, -0.125, -0.75, 3, 0.125], [0.75, 0, -0.125, 2, 3, 0.125], [-0.75, 2.25, -0.125, 0.75, 3, 0.125]] },
  window: { name: 'Window', size: [4, 3, 0.25], boxes: [[-2, 0, -0.125, -1, 3, 0.125], [1, 0, -0.125, 2, 3, 0.125], [-1, 0, -0.125, 1, 1, 0.125], [-1, 2.25, -0.125, 1, 3, 0.125]] },
  pillar: { name: 'Pillar', size: [1, 3, 1], boxes: [[-0.5, 0, -0.5, 0.5, 3, 0.5]] },
  ramp: { name: 'Ramp', size: [2, 2, 4], ramp: [2, 2, 4] },
  stairs: { name: 'Stairs', size: [2, 2, 4], stairs: 8 },
};

class Prop {
  constructor(set, type, i) { this.set = set; this.type = type; this.d = PROPS[type]; this.i = i; this.metal = this.d?.metal; this.p0 = v3(); this.p1 = v3(); this.q0 = new THREE.Quaternion(); this.q1 = new THREE.Quaternion(); this.matrix = new THREE.Matrix4(); this.gone = false; this.isProp = true; this.vel = v3(); this.hp = 28; this.asleep = false; this.cool = 0; }
  onHit(hit, dir, j, by) { if (this.d.song) game.music?.hit(this, hit.point); if (this.d.boom) { this.hp -= j > 60 ? 40 : j; this.by = by; if (this.hp <= 0 && !this.fuse) this.fuse = 0.02; else if (!this.fuse) this.leak = 1; } if (this.d.ring) game.audio?.play('gong', { gain: 0.9, pos: this.p1, ref: 12 }); }
}

export class Props {
  constructor(scene, phys, gunModel, speaker) {
    this.scene = scene; this.phys = phys; this.list = []; this.max = 260; this.sets = {}; this.guns = []; this.gunModel = gunModel; this.blocks = []; this.bsets = {}; this.group = new THREE.Group(); scene.add(this.group);
    this.mats = { grid: gridMaterial({ roughness: 0.75, shadowSide: THREE.FrontSide }), metal: gridMaterial({ roughness: 0.42, metalness: 0.35, shadowSide: THREE.FrontSide }) };
    for (const k in PROPS) { const d = PROPS[k]; this.sets[k] = d.song ? this._inst(speaker.geo, speaker.mats, d.cap) : this._inst(d.geo(), d.mat === 'metal' ? this.mats.metal : this.mats.grid, 120); }
    for (const k in BLOCKS) this.bsets[k] = this._inst(blockGeometry(BLOCKS[k]), this.mats.grid, 260);
  }
  _inst(geo, mat, cap) { const m = new THREE.InstancedMesh(geo, mat, cap); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, _c.set('#fff')); this.group.add(m); return { mesh: m, cap, items: [] }; }
  get count() { return this.list.length + this.guns.length; }

  spawn(type, pos, quat, { color, vel, quiet } = {}) {
    if (type === 'gun') return this.spawnGun(pos, quat || _q.identity(), vel || v3());
    const S = this.sets[type], d = PROPS[type]; if (!S) return null; if (S.items.length >= S.cap) this.remove(S.items[0]); if (this.list.length >= this.max) this.remove(this.list[0]);
    const p = new Prop(S, type, S.items.length); this._body(p, pos, quat, vel, d.col(), d); S.items.push(p); S.mesh.count = S.items.length; p.color = d.color || color || pick(PALETTE.slice(0, 5)); S.mesh.setColorAt(p.i, _c.set(p.color)); S.mesh.instanceColor.needsUpdate = true; this._write(p, 1); this.list.push(p); if (d.song) game.music?.added(p); if (!quiet) game.audio?.play('spawn', { gain: 0.45, pos });
    return p;
  }
  _body(p, pos, quat, vel, cols, d) {
    const b = p.body = this.phys.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(quat || { x: 0, y: 0, z: 0, w: 1 }).setLinearDamping(0.05).setAngularDamping(0.25).setCcdEnabled(d.mass < 12)); if (vel) b.setLinvel(vel, true);
    [].concat(cols).forEach((c, i) => { c.setMass(d.masses ? d.masses[i] : d.mass).setCollisionGroups(GROUP.prop); if (!d.name || !/ball/.test(p.type)) c.setRestitution(0.08); if (p.type !== 'domino') c.setFriction(0.75); this.phys.own(this.phys.world.createCollider(c, b), p); });
    p.p0.copy(pos); p.p1.copy(pos); if (quat) { p.q0.copy(quat); p.q1.copy(quat); }
  }
  spawnGun(pos, quat, vel, id = 'fennec') {
    if (this.guns.length >= 14) this.remove(this.guns[0]); const p = new Prop(null, 'gun', 0); p.d = { mass: 3.2, r: 0.35, name: GUNS[id].name }; p.metal = true; p.gun = id; p.ammo = GUNS[id].mag;
    this._body(p, pos, quat, vel, GUNS[id].slot ? [cuboid(0.035, 0.04, 0.2).setTranslation(0, -0.035, -0.06), cuboid(0.035, 0.1, 0.05).setTranslation(0, -0.1, 0.005), cuboid(0.02, 0.02, 0.02).setTranslation(0, -0.04, 0)] : [cuboid(0.05, 0.09, id === 'fennec' ? 0.34 : 0.5).setTranslation(0, -0.03, id === 'fennec' ? -0.14 : -0.24), cuboid(0.045, 0.2, 0.07).setTranslation(0, -0.17, id === 'fennec' ? -0.11 : -0.14), cuboid(0.035, 0.06, 0.26).setTranslation(0, -0.02, 0.12)], { mass: 3.2, masses: [2, 0.5, 0.7] }); p.body.setAngvel({ x: rand(-5, 5), y: rand(-5, 5), z: rand(-5, 5) }, true);
    p.obj = id === 'fennec' ? this.gunModel[0].clone() : gunWhole(id, true, 1); p.obj.matrixAutoUpdate = false; this.group.add(p.obj); this._write(p, 1); p.life = 40; this.guns.push(p); return p;
  }
  spawnSet(name, pos, yaw) { const out = [], color = pick(PALETTE.slice(0, 4)), c = Math.cos(yaw), s = Math.sin(yaw); for (const [t, x, y, z, r] of SETS[name].make()) { const q = new THREE.Quaternion().setFromAxisAngle(UP, yaw + r), p = this.spawn(t, v3(pos.x + x * c + z * s, pos.y + y + 0.01, pos.z - x * s + z * c), q, { quiet: true, color: out.length % 2 ? color : undefined }); if (p) out.push(p); } game.audio?.play('spawn', { gain: 0.5, pos }); return out; }

  _write(p, a) { _p.lerpVectors(p.p0, p.p1, a); _q.slerpQuaternions(p.q0, p.q1, a); p.matrix.compose(_p, _q, p.thump ? _g.setScalar(1 + p.thump * 0.02) : _s); if (p.obj) { p.obj.matrix.copy(p.matrix); p.obj.matrixWorldNeedsUpdate = true; } else { p.set.mesh.setMatrixAt(p.i, p.matrix); p.set.dirty = true; } }
  remove(p, fx = true) {
    if (p.gone) return; p.gone = true; if (p.want) game.music?.stop(p); if (p.isBlock) return this._removeBlock(p, fx); game.tools?.released?.(p); if (fx) { game.fx.puff(p.p1, _c.set(p.color || '#9aa4b1').toArray().map(v => Math.pow(v, 0.45)), 10, p.d.r * 0.7); }
    this.phys.removeBody(p.body); if (p.obj) { p.obj.removeFromParent(); this.guns.splice(this.guns.indexOf(p), 1); return; }
    const S = p.set, last = S.items.pop(); if (last !== p) { S.items[p.i] = last; last.i = p.i; S.mesh.setMatrixAt(last.i, last.matrix); S.mesh.setColorAt(last.i, _c.set(last.color)); S.mesh.instanceColor.needsUpdate = true; } S.mesh.count = S.items.length; S.mesh.instanceMatrix.needsUpdate = true; this.list.splice(this.list.indexOf(p), 1);
  }
  clear() { for (const p of [...this.list, ...this.guns]) this.remove(p, false); }

  /** Called after every physics step. */
  step(dt) {
    const pl = game.player, npcs = game.npcs?.list || [], pads = [];
    for (const p of [...this.list, ...this.guns]) {
      if (p.gone) continue; p.p0.copy(p.p1); p.q0.copy(p.q1); p.cool -= dt; if (p.life !== undefined && !p.held && (p.life -= dt) <= 0) { this.remove(p); continue; }
      if (p.d.bounce) pads.push(p); if (p.fuse > 0 && (p.fuse -= dt) <= 0) { this.explode(p); continue; } if (p.leak && Math.random() < 0.25) game.fx.parts.emit(p.p1.x + rand(-0.2, 0.2), p.p1.y + 0.4, p.p1.z + rand(-0.2, 0.2), 0, rand(0.6, 1.6), 0, [0.35, 0.35, 0.38], { life: 0.9, size: 0.15, size1: 0.5, shape: 1, alpha: 0.35 });
      const b = p.body; if (b.isSleeping()) { p.asleep = true; continue; } p.asleep = false; const t = b.translation(), q = b.rotation(), v = b.linvel(); p.p1.set(t.x, t.y, t.z); p.q1.set(q.x, q.y, q.z, q.w); if (t.y < -25 || Math.abs(t.x) > 160 || Math.abs(t.z) > 160) { this.remove(p, false); continue; }
      const dv = Math.hypot(v.x - p.vel.x, v.y - p.vel.y + 12 * dt, v.z - p.vel.z), sp = Math.hypot(v.x, v.y, v.z), was = p.vel.length();
      if (dv > 1.3 && p.cool <= 0 && !p.held) { p.cool = 0.09; const k = clamp(dv * Math.sqrt(p.d.mass) / 45, 0.03, 0.9); game.audio?.knock(p.p1, k, p); if (p.d.boom && dv > 11) { p.fuse = 0.02; } }
      // heavy things that hit someone knock them over
      if (was > 4.2 && p.d.mass * was > 34) { const reach = p.d.r + 0.34; for (const n of npcs) { if (n.gone || n.pieces || n.kind === 'me') continue; if (n.rag) { if (n.held || game.time - (n.crushT || -9) < 0.3) continue; const c = n.rag.center, x = c.x - t.x, y = c.y - t.y, z = c.z - t.z, w = p.d.mass * was; if (was < 6 || x * x + y * y + z * z > (reach + 0.1) ** 2 || x * p.vel.x + y * p.vel.y + z * p.vel.z <= 0) continue; n.crushT = game.time; const dir = p.vel.clone().normalize(), by = p.by || pl; if (w > 420) { game.npcs.burst(n, dir, by); continue; } n.hurt(clamp(w * 0.16, 8, 160), { dir, force: 0, kind: 'crush', by, part: 'chest', bone: 'chest', point: c.clone() }); continue; } if (n.dead) continue; const dx = n.pos.x - t.x, dy = n.pos.y + 0.9 - t.y, dz = n.pos.z - t.z; if (Math.abs(dy) < 0.85 + p.d.r && dx * dx + dz * dz < reach * reach && dx * p.vel.x + dz * p.vel.z + dy * p.vel.y > 0) { const dir = _a.copy(p.vel).normalize().clone(); n.hurt(clamp(p.d.mass * was * 0.11, 8, 160), { dir, force: clamp(p.d.mass * was * 1.1, 160, 420), kind: 'crush', by: p.by || pl, point: v3(n.pos.x, clamp(t.y, n.pos.y + 0.4, n.pos.y + 1.5), n.pos.z) }); n.crushT = game.time; if (p.d.mass * was > 420) game.npcs.burst(n, dir, p.by || pl); game.audio?.play('smack', { gain: 0.7, pos: n.pos }); } } }
      p.vel.set(v.x, v.y, v.z);
    }
    for (const p of pads) this._bounce(p, pl, npcs);
  }
  _bounce(p, pl, npcs) {
    const up = _a.set(0, 1, 0).applyQuaternion(p.q1); if (up.y < 0.5) return; const top = p.p1.y + 0.08, V = p.d.bounce, near = (x, y, z, h) => Math.abs(x - p.p1.x) < 0.62 && Math.abs(z - p.p1.z) < 0.62 && y > top - 0.12 && y < top + h; let hit = false;
    if (near(pl.pos.x, pl.pos.y, pl.pos.z, 0.16) && pl.vel.y < 1 && !pl.noclip) { pl.launch(V); pl.vel.x += up.x * V; pl.vel.z += up.z * V; hit = true; }
    for (const n of npcs) if (!n.rag && !n.gone && near(n.pos.x, n.pos.y, n.pos.z, 0.16) && n.vel.y < 1) { n.vel.y = V * 0.85; n.grounded = false; hit = true; }
    for (const o of this.list) if (o !== p && !o.asleep && near(o.p1.x, o.p1.y - o.d.h, o.p1.z, 0.2) && o.vel.y < 1.5) { const v = o.body.linvel(); o.body.setLinvel({ x: v.x + up.x * V, y: V * 0.8, z: v.z + up.z * V }, true); hit = true; }
    for (const n of npcs) if (n.rag && near(n.rag.center.x, n.rag.center.y - 0.15, n.rag.center.z, 0.4)) { n.rag.impulseAll(() => _b.set(up.x * V * 0.8, V * 0.8, up.z * V * 0.8)); hit = true; } if (hit) game.audio?.play('pad', { gain: 0.5, pos: p.p1 });
  }
  frame(alpha) {
    for (const p of this.list) { if (p.asleep && p.settled) continue; p.settled = p.asleep; this._write(p, p.asleep ? 1 : alpha); } for (const p of this.guns) this._write(p, p.asleep ? 1 : alpha);
    for (const k in this.sets) { const S = this.sets[k]; if (S.dirty) { S.mesh.instanceMatrix.needsUpdate = true; S.dirty = false; } }
  }
  explode(p) { const c = p.p1.clone(), by = p.by; this.remove(p, false); game.explode(c, 6.5, 125, 10.5, by); }
  blast(c, R, power) { for (const p of [...this.list, ...this.guns]) { const d = p.p1.distanceTo(c); if (d > R) continue; const k = 1 - d / R; _b.copy(p.p1).sub(c).normalize(); const m = p.body.mass(), f = power * k * m * clamp(18 / m, 0.25, 1); p.body.applyImpulseAtPoint({ x: _b.x * f, y: (_b.y + 0.5) * f, z: _b.z * f }, { x: p.p1.x + rand(-0.2, 0.2), y: p.p1.y + rand(-0.2, 0.2), z: p.p1.z + rand(-0.2, 0.2) }, true); if (p.d.boom && !p.fuse) p.fuse = rand(0.08, 0.22); } }

  // ---- building blocks (fixed in place)
  place(type, min, rot, color, quiet) {
    const S = this.bsets[type], B = BLOCKS[type]; if (S.items.length >= S.cap) { game.ui?.toast('That is the limit for this block'); return null; }
    const size = blockSize(type, rot), c = v3(min.x + size[0] / 2, min.y, min.z + size[2] / 2), q = new THREE.Quaternion().setFromAxisAngle(UP, rot * Math.PI / 2), b = { isBlock: true, type, min: min.clone(), rot, color, set: S, i: S.items.length, cols: [], gone: false, size, center: c };
    const w = (x, y, z) => _a.set(x, y, z).applyQuaternion(q).add(c), P = this.phys; for (const [x0, y0, z0, x1, y1, z1] of B.boxes || []) { const m = w((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); b.cols.push(P.staticBox(m.x, m.y, m.z, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, GROUP.static, q, b)); }
    const slope = pts => pts.flatMap(p => w(...p).toArray()); if (B.ramp) { const [sx, sy, sz] = B.ramp; b.cols.push(P.staticHull(slope([[-sx / 2, 0, sz / 2], [sx / 2, 0, sz / 2], [-sx / 2, 0, -sz / 2], [sx / 2, 0, -sz / 2], [-sx / 2, sy, -sz / 2], [sx / 2, sy, -sz / 2]]), GROUP.static, b)); }
    if (B.stairs) { const n = B.stairs, [sx, sy, sz] = B.size; for (let i = 0; i < n; i++) { const h = sy * (i + 1) / n, m = w(0, h / 2, sz / 2 - (i + 0.5) * sz / n); b.cols.push(P.staticBox(m.x, m.y, m.z, sx / 2, h / 2, sz / n / 2, GROUP.steps, q, b)); } const r = sz / n; b.cols.push(P.staticHull(slope([[-sx / 2, 0, sz / 2 + r], [sx / 2, 0, sz / 2 + r], [-sx / 2, 0, -sz / 2], [sx / 2, 0, -sz / 2], [-sx / 2, sy, -sz / 2 + r], [sx / 2, sy, -sz / 2 + r], [-sx / 2, sy, -sz / 2], [sx / 2, sy, -sz / 2]]), GROUP.slope, b)); }
    b.matrix = new THREE.Matrix4().compose(c, q, _s); S.items.push(b); S.mesh.count = S.items.length; S.mesh.setMatrixAt(b.i, b.matrix); S.mesh.setColorAt(b.i, _c.set(color)); S.mesh.instanceMatrix.needsUpdate = S.mesh.instanceColor.needsUpdate = true; this.blocks.push(b);
    this._navDirty(b); if (!quiet) { game.audio?.play('spawn', { gain: 0.4, pos: c, rate: 0.9 }); game.fx.puff(_b.set(c.x, c.y + size[1] / 2, c.z), [1, 0.7, 0.35], 10, Math.min(1.2, Math.max(...size) / 2)); } return b;
  }
  _navDirty(b) { game.npcs?.nav.dirty(b.min.x, b.min.z, b.min.x + b.size[0], b.min.z + b.size[2]); }
  _removeBlock(b, fx) {
    b.cols.forEach(c => this.phys.removeCollider(c)); const S = b.set, last = S.items.pop(); if (last !== b) { S.items[b.i] = last; last.i = b.i; S.mesh.setMatrixAt(last.i, last.matrix); S.mesh.setColorAt(last.i, _c.set(last.color)); } S.mesh.count = S.items.length; S.mesh.instanceMatrix.needsUpdate = S.mesh.instanceColor.needsUpdate = true; this.blocks.splice(this.blocks.indexOf(b), 1); this._navDirty(b);
    for (const p of [...this.list, ...this.guns]) if (p.p1.distanceTo(b.center) < 6) p.body.wakeUp(); if (fx) { game.audio?.play('remove', { gain: 0.45, pos: b.center }); game.fx.puff(_b.set(b.center.x, b.center.y + b.size[1] / 2, b.center.z), [0.5, 0.8, 1], 14, Math.min(1.3, Math.max(...b.size) / 2)); }
  }
  clearBlocks() { for (const b of [...this.blocks]) { b.gone = true; this._removeBlock(b, false); } }
}

export const blockSize = (type, rot) => { const [x, y, z] = BLOCKS[type].size; return rot % 2 ? [z, y, x] : [x, y, z]; };
export function blockGeometry(B) {
  const f = new FaceBuilder(), c = new THREE.Color(WALL);
  for (const [x0, y0, z0, x1, y1, z1] of B.boxes || []) { const w = x1 - x0, h = y1 - y0, d = z1 - z0; f.quad([x0, y1, z0], [w, 0, 0], [0, 0, d], [0, 1, 0], c, 1, 1, x0, z0, w, d); f.quad([x0, y0, z0], [w, 0, 0], [0, 0, d], [0, -1, 0], c, 1, 1, x0, z0, w, d); for (const [z, n] of [[z1, 1], [z0, -1]]) f.quad([x0, y0, z], [w, 0, 0], [0, h, 0], [0, 0, n], c, 1, 1, x0, y0, w, h); for (const [x, n] of [[x1, 1], [x0, -1]]) f.quad([x, y0, z0], [0, 0, d], [0, h, 0], [n, 0, 0], c, 1, 1, z0, y0, d, h); }
  if (B.ramp) { const [sx, sy, sz] = B.ramp, g = gridWedge(sx, sy, sz, 1, WALL); g.translate(0, sy / 2, 0); return g; }
  if (B.stairs) { const n = B.stairs, [sx, sy, sz] = B.size, r = sz / n, h = sy / n; for (let i = 0; i < n; i++) { const z = sz / 2 - i * r, y = i * h; f.quad([-sx / 2, y, z], [sx, 0, 0], [0, h, 0], [0, 0, 1], c, 1, 1, 0, y, sx, h); f.quad([-sx / 2, y + h, z - r], [sx, 0, 0], [0, 0, r], [0, 1, 0], c, 1, 1, 0, z - r, sx, r); for (const s of [-1, 1]) f.quad([s * sx / 2, 0, z - r], [0, 0, r], [0, y + h, 0], [s, 0, 0], c, 1, 1, z - r, 0, r, y + h); } f.quad([-sx / 2, 0, -sz / 2], [sx, 0, 0], [0, sy, 0], [0, 0, -1], c, 1, 1, 0, 0, sx, sy); }
  return f.build();
}
