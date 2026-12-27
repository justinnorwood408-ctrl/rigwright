// The two sandbox tools carried on the Fennec: the physics gun (grab, spin, throw, freeze, shove) and the builder (snap blocks to
// the grid). Also spawning from the menu, undo and delete.
import { THREE, game, clamp, damp, rand, v3, UP } from './core.js';
import { RAPIER, GROUP } from './physics.js';
import { input } from './input.js';
import { PROPS, SETS, BLOCKS, PALETTE, blockSize, blockGeometry } from './props.js';
import { KINDS } from './ford.js';

const _a = v3(), _b = v3(), _c = v3(), _d = v3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), DOWN = v3(0, -1, 0), CY = [0.35, 0.87, 1];
export const BLOCK_IDS = Object.keys(BLOCKS);

export class Tools {
  constructor(scene) {
    this.scene = scene; this.held = null; this.undoList = []; this.block = 0; this.rot = 0; this.color = 0; this.last = { cat: 'prop', id: 'crate' }; this.cool = 0; this.repeat = 0; this.prevKey = '';
    // beam: a ribbon that always faces the camera
    const n = this.seg = 28, g = this.beamG = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 4), 2)); const ix = []; for (let i = 0; i < n; i++) { g.attributes.uv.setXY(i * 2, 0, i / (n - 1)); g.attributes.uv.setXY(i * 2 + 1, 1, i / (n - 1)); if (i < n - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setIndex(ix);
    this.beamU = { t: { value: 0 }, k: { value: 0 }, col: { value: new THREE.Color(0.3, 0.86, 1) } };
    this.beam = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.beamU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 u; uniform float t, k; uniform vec3 col; void main(){ float x = abs(u.x * 2.0 - 1.0); float w = 0.5 + 0.5 * sin(u.y * 46.0 - t * 30.0); float core = smoothstep(0.32, 0.0, x), halo = pow(1.0 - x, 2.0) * (0.35 + 0.4 * w); gl_FragColor = vec4((col * halo + vec3(0.85, 1.0, 1.0) * core * (0.7 + 0.3 * w)) * k, 1.0); }' })); this.beam.frustumCulled = false; this.beam.visible = false; this.beam.renderOrder = 15; scene.add(this.beam);
    // builder ghost
    this.ghosts = {}; this.ghostMat = new THREE.MeshBasicMaterial({ color: '#ffb469', transparent: true, opacity: 0.32, depthWrite: false }); this.badMat = this.ghostMat.clone(); this.badMat.color.set('#ff4a3a');
    this.edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: '#ffd3a1', toneMapped: false })); this.edge.visible = false; this.edge.frustumCulled = false; scene.add(this.edge);
    for (const k of BLOCK_IDS) { const m = new THREE.Mesh(blockGeometry(BLOCKS[k]), this.ghostMat); m.visible = false; m.renderOrder = 10; m.frustumCulled = false; scene.add(m); this.ghosts[k] = m; }
  }
  get tool() { return game.weapon.tool; }
  aim(max = 80) { const c = game.camera; _d.set(0, 0, -1).applyQuaternion(game.player.aimQ); return game.weapon._trace(c.position, _d, max); }

  // ---- physics gun
  onEquip() { game.audio?.hum(0); }
  onButton(b, on) {
    if (game.player.dead) return;
    if (this.tool === 1) { if (b === 0) on ? this.grab() : this.drop(); if (b === 2 && on) this.held ? this.freeze() : this.shove(); }
    if (this.tool === 2) { if (on) this.repeat = 0; this.prevKey = ''; }
  }
  grab() {
    if (game.weapon.busy && !game.weapon.soft) return; let h = this.aim(90); if (!h) return; let body, owner = h.owner, npc = h.npc;
    if (npc) { if (!npc.rag) npc.knock({ force: 0 }); const r = npc.rag; if (!r) return; const bone = h.bone && r.bodies[h.bone] ? h.bone : r.nearestBone(h.point); body = r.bodies[bone].body; owner = r.bodies[bone]; npc.held = true; } else if (owner?.isProp) { body = owner.body; owner.held = true; } else return;
    if (!body.isDynamic()) body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); if (npc) npc.rag.list.forEach(r => { if (!r.body.isDynamic()) r.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); }); if (owner.frozen) owner.frozen = false;
    const t = body.translation(), q = body.rotation(); _q.set(q.x, q.y, q.z, q.w); const local = h.point.clone().sub(_a.set(t.x, t.y, t.z)).applyQuaternion(_q2.copy(_q).invert()); _q2.setFromAxisAngle(UP, game.player.yaw).invert();
    this.held = { body, owner, npc, local, dist: clamp(h.t, 1.6, 60), rel: _q2.clone().multiply(_q), min: 1.2 + (owner.d?.r || 0.4) }; body.wakeUp(); game.audio?.play('zap', { gain: 0.35 }); game.audio?.hum(1);
  }
  drop(freeze) {
    const h = this.held; if (!h) return; this.held = null; game.audio?.hum(0); h.owner.held = false; if (h.npc) h.npc.held = false; if (h.owner.gone) return; if (!freeze) { const v = h.body.linvel(), s = Math.hypot(v.x, v.y, v.z); if (s > 26) h.body.setLinvel({ x: v.x / s * 26, y: v.y / s * 26, z: v.z / s * 26 }, true); if (h.owner.isProp) h.owner.by = game.player; }
  }
  freeze() { const h = this.held; if (!h) return; this.drop(true); h.body.setBodyType(RAPIER.RigidBodyType.Fixed, true); h.owner.frozen = true; game.audio?.play('toggle', { gain: 0.4 }); _a.copy(h.local).applyQuaternion(h.owner.q1).add(h.owner.p1); game.fx.ring(_a, CY, 0.7, 0.3); game.fx.puff(_a, CY, 10, 0.3); }
  released(p) { if (this.held?.owner === p) { this.held = null; game.audio?.hum(0); } }
  rotating(dx, dy) { if (!this.held || !input.held('KeyR') || this.tool !== 1) return false; _q.setFromAxisAngle(_a.set(0, 1, 0), dx * 0.006); this.held.rel.premultiply(_q); _q.setFromAxisAngle(_a.set(1, 0, 0), dy * 0.006); this.held.rel.premultiply(_q).normalize(); return true; }
  shove() {
    if (this.cool > 0) return; this.cool = 0.45; const c = game.camera, d = _d.set(0, 0, -1).applyQuaternion(game.player.aimQ), p = game.player; game.audio?.play('zap', { gain: 0.8, wet: 0.3 }); p.shake(0.25); game.weapon.k.z.kick(0.9); game.weapon.k.rx.kick(0.7); _a.copy(c.position).addScaledVector(d, 1.6); game.fx.ring(_a, CY, 1.6, 0.35); game.fx.burst(_a, d, 20, [CY, [0.7, 0.95, 1]], { life: 0.4, size: 0.03, v0: 8, v1: 20, drag: 3, stretch: 0.04, add: true, spread: 0.45 });
    const cone = q => { _b.copy(q).sub(c.position); const l = _b.length(); return l < 11 && _b.dot(d) / l > 0.82 ? 1 - l / 13 : 0; };
    for (const o of [...game.props.list, ...game.props.guns]) { const k = cone(o.p1); if (k <= 0 || o.frozen) continue; const m = o.body.mass(), j = m * 13 * k * clamp(30 / m, 0.25, 1); o.by = p; o.body.applyImpulseAtPoint({ x: d.x * j, y: d.y * j + j * 0.18, z: d.z * j }, { x: o.p1.x + rand(-0.1, 0.1), y: o.p1.y + rand(-0.1, 0.1), z: o.p1.z + rand(-0.1, 0.1) }, true); }
    for (const n of game.npcs.list) { if (n.gone) continue; const k = cone(n.rag ? n.rag.center : _c.copy(n.pos).setY(n.pos.y + 1)); if (k <= 0) continue; if (!n.rag) { n.hurt(6, { dir: d.clone(), force: 0, by: p }); if (!n.rag) n.knock({ force: 0 }); } n.rag?.impulseAll(() => _b.copy(d).multiplyScalar(11 * k).add(_c.set(0, 3.2 * k, 0))); }
    if (!p.grounded) p.impulse(_b.copy(d).multiplyScalar(-4.5));
  }
  step(dt) {
    const h = this.held; if (!h) return; if (h.owner.gone || (h.npc && (h.npc.gone || !h.npc.rag))) { this.held = null; game.audio?.hum(0); return; }
    const p = game.player, eye = p.eyePos(_a), f = p.forward(_b), target = _c.copy(eye).addScaledVector(f, h.dist), t = h.body.translation(), r = h.body.rotation(); _q.set(r.x, r.y, r.z, r.w);
    if (h.owner.isProp) {
      _q2.setFromAxisAngle(UP, p.yaw).multiply(h.rel); _d.copy(h.local).applyQuaternion(_q2); target.sub(_d); let vx = (target.x - t.x) * 13, vy = (target.y - t.y) * 13, vz = (target.z - t.z) * 13; const s = Math.hypot(vx, vy, vz), max = clamp(700 / h.body.mass(), 9, 34); if (s > max) { vx *= max / s; vy *= max / s; vz *= max / s; } const v = h.body.linvel(), k = 0.55; h.body.setLinvel({ x: v.x + (vx - v.x) * k, y: v.y + (vy - v.y) * k, z: v.z + (vz - v.z) * k }, true);
      _q2.multiply(_q.invert()); if (_q2.w < 0) _q2.set(-_q2.x, -_q2.y, -_q2.z, -_q2.w); const a = 2 * Math.acos(clamp(_q2.w, -1, 1)), si = Math.sqrt(1 - _q2.w * _q2.w); const w = si > 1e-3 ? clamp(a * 12, 0, 14) / si : 0; h.body.setAngvel({ x: _q2.x * w, y: _q2.y * w, z: _q2.z * w }, true);
    } else { _d.copy(h.local).applyQuaternion(_q); let vx = (target.x - t.x - _d.x) * 12, vy = (target.y - t.y - _d.y) * 12, vz = (target.z - t.z - _d.z) * 12; const s = Math.hypot(vx, vy, vz); if (s > 24) { vx *= 24 / s; vy *= 24 / s; vz *= 24 / s; } h.body.setLinvel({ x: vx, y: vy + 0.6, z: vz }, true); const w = h.body.angvel(); h.body.setAngvel({ x: w.x * 0.9, y: w.y * 0.9, z: w.z * 0.9 }, true); h.npc.rag.still = 0; }
  }

  // ---- builder
  get blockId() { return BLOCK_IDS[this.block]; }
  setBlock(i) { this.block = (i + BLOCK_IDS.length) % BLOCK_IDS.length; game.ui?.palette(); game.audio?.ui('click'); }
  /** Where the block would go: grown out of the face you look at and snapped to the grid. */
  _spot() {
    const h = this.aim(26); let p, n; if (h && !h.npc) { p = h.point; n = h.normal; } else { const c = game.camera; _d.set(0, 0, -1).applyQuaternion(game.player.aimQ); p = _a.copy(c.position).addScaledVector(_d, 7); const g = game.phys.ray(p, DOWN, 30, GROUP.staticOnly); if (g && p.y - g.point.y < 1.4) p = g.point; n = UP; }
    const s = blockSize(this.blockId, this.rot), out = v3(), ax = ['x', 'y', 'z']; ax.forEach((k, i) => { const st = s[i] >= 1 ? 1 : s[i], v = p[k], m = n[k]; if (m > 0.6) out[k] = Math.round(v / 0.25) * 0.25; else if (m < -0.6) out[k] = Math.round((v - s[i]) / 0.25) * 0.25; else if (k === 'y') out[k] = Math.floor(v + 1e-3); else out[k] = Math.round((v - s[i] / 2) / st) * st; });
    return { min: out, size: s, hit: h };
  }
  _blocked(s) { const x0 = s.min.x, y0 = s.min.y, z0 = s.min.z, x1 = x0 + s.size[0], y1 = y0 + s.size[1], z1 = z0 + s.size[2], inB = (q, r, h) => q.x > x0 - r && q.x < x1 + r && q.z > z0 - r && q.z < z1 + r && q.y + h > y0 + 0.05 && q.y < y1 - 0.05; const p = game.player; return y0 < -4.1 || (!p.noclip && inB(p.pos, 0.3, p.height)) || game.npcs.list.some(n => !n.gone && !n.rag && inB(n.pos, 0.25, 1.75)); }
  place() { const s = this._spot(), key = s.min.toArray().map(v => v.toFixed(2)).join() + this.blockId + this.rot; if (key === this.prevKey) return; if (this._blocked(s)) { if (!this.prevKey) game.audio?.play('deny', { gain: 0.6 }); return; } const b = game.props.place(this.blockId, s.min, this.rot, PALETTE[this.color]); if (b) { this.prevKey = key; this.pushUndo([b]); game.weapon.k.z.kick(0.35); game.weapon.k.rx.kick(0.3); } }
  removeAimed() { const h = this.aim(60), o = h?.owner; if (h?.npc) { h.npc.remove(); game.audio?.play('remove', { gain: 0.5, pos: h.point }); return true; } if (o?.isBlock || o?.isProp) { game.props.remove(o); if (o.isProp) game.audio?.play('remove', { gain: 0.45, pos: h.point }); return true; } return false; }

  // ---- spawning
  pushUndo(items) { this.undoList.push(items.filter(Boolean)); if (this.undoList.length > 120) this.undoList.shift(); }
  undo() { let e; while ((e = this.undoList.pop())) { const live = e.filter(o => !o.gone); if (!live.length) continue; for (const o of live) o.rig ? o.remove() : game.props.remove(o); game.audio?.play('remove', { gain: 0.45 }); game.ui?.toast('Undone'); return; } game.ui?.toast('Nothing to undo'); }
  /** A clear spot on whatever you are looking at. */
  spot(lift = 0, near = 45) {
    const h = this.aim(near), c = game.camera; if (h && !h.npc) { if (h.normal.y > 0.6) return h.point.addScaledVector(h.normal, lift + 0.02); const p = h.point.addScaledVector(h.normal, Math.max(0.6, lift)); const g = game.phys.ray(p, DOWN, 12, GROUP.ground); return g ? g.point.clone().add(_a.set(0, lift + 0.02, 0)) : p; }
    _d.set(0, 0, -1).applyQuaternion(game.player.aimQ); const p = c.position.clone().addScaledVector(_d, Math.min(7, near)), g = game.phys.ray(p, DOWN, 40, GROUP.ground); return g ? g.point.clone().add(_a.set(0, lift + 0.02, 0)) : p;
  }
  spawn(item = this.last) {
    this.last = item; const { cat, id } = item, yaw = game.player.yaw; let made = [];
    if (cat === 'ford') { const n = game.npcs.spawn(id, this.spot(), yaw + 0); if (n) { n.yaw = n.prevYaw = n.face = Math.atan2(game.player.pos.x - n.pos.x, game.player.pos.z - n.pos.z); made = [n]; } }
    else if (cat === 'prop') { if (id.startsWith('gun_')) { made = [game.props.spawnGun(this.spot(0.3), new THREE.Quaternion().setFromAxisAngle(UP, yaw), v3(), id.slice(4))]; this.pushUndo(made); return; } const d = PROPS[id]; made = [game.props.spawn(id, this.spot(id === 'gun' ? 0.3 : d.h, d.song ? 2.6 : 45), new THREE.Quaternion().setFromAxisAngle(UP, id === 'plank' ? yaw + Math.PI / 2 : yaw), {})]; }
    else if (cat === 'set') made = game.props.spawnSet(id, this.spot(), yaw); else if (cat === 'block') { this.setBlock(BLOCK_IDS.indexOf(id)); game.weapon.equip(3); return; }
    made = made.filter(Boolean); if (made.length) this.pushUndo(made);
  }

  onKey(code) {
    if (code === 'KeyZ') this.undo(); if (code === 'KeyX') { if (!this.removeAimed()) game.audio?.play('deny', { gain: 0.6 }); } if (code === 'KeyG') this.spawn();
    if (this.tool === 2) { if (code === 'KeyR') { this.rot = (this.rot + 1) % 4; game.audio?.ui('click'); } if (code === 'KeyF') { this.color = (this.color + 1) % PALETTE.length; game.ui?.palette(); game.audio?.ui('click'); } }
  }
  wheel(n) { if (this.tool === 1 && this.held) { this.held.dist = clamp(this.held.dist * Math.pow(1.12, -n), this.held.min, 60); return true; } if (this.tool === 2) { this.setBlock(this.block + n); return true; } return false; }

  frame(dt, alpha) {
    this.cool -= dt; const c = game.camera, w = game.weapon, ready = !w.busy || w.soft;
    // beam
    const h = this.held; let end = null; if (h) { _q.slerpQuaternions(h.owner.q0, h.owner.q1, alpha); end = _a.copy(h.local).applyQuaternion(_q).add(_b.lerpVectors(h.owner.p0, h.owner.p1, alpha)); } else if (this.tool === 1 && input.fire && ready && !game.player.dead) { const t = this.aim(90); end = t ? _a.copy(t.point) : _a.copy(c.position).addScaledVector(_d, 60); }
    this.beam.visible = !!end; if (end) {
      const m = w.muzzleWorld(_b), L = m.distanceTo(end), P = this.beamG.attributes.position, n = this.seg, cx = c.position; _c.set(0, 0, -1).applyQuaternion(game.player.aimQ).multiplyScalar(L * 0.55).add(m); this.beamU.t.value += dt; this.beamU.k.value = h ? 1 : 0.35; const wd = h ? 0.045 : 0.018; let px = 0, py = 0, pz = 0;
      for (let i = 0; i < n; i++) { const t = i / (n - 1), a = (1 - t) * (1 - t), b = 2 * t * (1 - t), e = t * t, x = m.x * a + _c.x * b + end.x * e, y = m.y * a + _c.y * b + end.y * e, z = m.z * a + _c.z * b + end.z * e; const tx = i ? x - px : _c.x - m.x, ty = i ? y - py : _c.y - m.y, tz = i ? z - pz : _c.z - m.z, vx = x - cx.x, vy = y - cx.y, vz = z - cx.z; let sx = ty * vz - tz * vy, sy = tz * vx - tx * vz, sz = tx * vy - ty * vx; const l = Math.hypot(sx, sy, sz) || 1, q = wd * (0.35 + Math.min(1, t * 4)) / l; sx *= q; sy *= q; sz *= q; P.setXYZ(i * 2, x - sx, y - sy, z - sz); P.setXYZ(i * 2 + 1, x + sx, y + sy, z + sz); px = x; py = y; pz = z; }
      P.needsUpdate = true; if (h && Math.random() < 0.5) game.fx.parts.emit(end.x, end.y, end.z, rand(-1, 1), rand(-1, 1), rand(-1, 1), CY, { life: 0.35, size: 0.05, size1: 0, add: true, shape: 2 }); if (h) game.fx.flash(end, '#5cdcff', 2.2, 0.05, 1, 5); game.audio?.hum(h ? 1 : 0.4, h ? 1 + clamp(_d.copy(h.owner.p1).sub(h.owner.p0).length() * 3, 0, 0.8) : 0.8);
    } else if (this.beamOn) game.audio?.hum(0); this.beamOn = !!end;
    // builder
    const on = this.tool === 2 && ready && !game.player.dead && w.state !== 'holster'; for (const k in this.ghosts) this.ghosts[k].visible = false; this.edge.visible = on;
    if (on) {
      const s = this._spot(), g = this.ghosts[this.blockId], bad = this._blocked(s); g.visible = true; g.material = bad ? this.badMat : this.ghostMat; if (!bad) this.ghostMat.color.set(PALETTE[this.color]).lerp(_white, 0.25); g.position.set(s.min.x + s.size[0] / 2, s.min.y, s.min.z + s.size[2] / 2); g.quaternion.setFromAxisAngle(UP, this.rot * Math.PI / 2); g.scale.setScalar(1.004); this.edge.position.set(g.position.x, s.min.y + s.size[1] / 2, g.position.z); this.edge.scale.set(s.size[0] + 0.01, s.size[1] + 0.01, s.size[2] + 0.01); this.edge.material.color.set(bad ? '#ff6a55' : '#ffd3a1');
      this.repeat -= dt; if (this.repeat <= 0) { if (input.fire) { this.place(); this.repeat = 0.13; } else if (input.aim) { this.repeat = 0.2; this.removeAimed(); } }
    }
  }
}
const _white = new THREE.Color('#ffffff');
export { KINDS, PROPS, SETS, BLOCKS, PALETTE };
