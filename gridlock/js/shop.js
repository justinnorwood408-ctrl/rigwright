// Money, the buy menu's rules, body armour, grenades and picking guns up.
import { MARKS, mark } from './codes.js';
import { THREE, game, clamp, rand, v3, settings } from './core.js';
import { GROUP } from './physics.js';
import { input } from './input.js';
import { burningRag } from './toss.js';
import { GUNS, GEAR, gearModel } from './guns.js';

const _a = v3(), _b = v3(), _d = v3(), G = 15, START = 4000, MAX = 16000;
export class Shop {
  constructor(scene) {
    this.scene = scene; this.money = START; this.free = false; this.nades = { he: 1, fire: 0, drone: 0 }; this.kind = 'he'; this.live = []; this.fires = []; this.near = null; this.nearT = 0; this.coolT = 0; this.pool = { he: [], fire: [] };
    for (const k of ['he', 'fire']) for (let i = 0; i < 6; i++) { const o = gearModel(k); if (k === 'fire') o.add(burningRag()); o.visible = false; scene.add(o); this.pool[k].push(o); }
  }
  item(id) { return GUNS[id] || GEAR[id]; }
  has(id) { const p = game.player; return id === 'vest' ? p.armor >= 100 : id === 'helmet' ? p.armor >= 100 && p.helmet : id === 'health' ? p.health >= p.maxHealth : GEAR[id]?.max ? this.nades[id] >= GEAR[id].max : game.weapon.inv.some(g => g.id === id); }
  cost(id) { return this.free ? 0 : id === 'helmet' && game.player.armor >= 100 ? 350 : this.item(id).price; }
  /** Returns true when the thing was bought. */
  buy(id) {
    const p = game.player, c = this.cost(id); if (p.dead) return false; if (this.has(id)) { game.ui.toast(GUNS[id] ? 'You already have that one' : GEAR[id].max ? 'You cannot carry more' : 'You do not need that right now'); game.audio?.play('deny', { gain: 0.6 }); return false; }
    if (c > this.money) { game.ui.toast(`You need $${(c - this.money).toLocaleString('en')} more`); game.audio?.play('deny', { gain: 0.6 }); return false; }
    this.money -= c; if (GUNS[id]) game.weapon.give(id); else if (id === 'vest') p.armor = 100; else if (id === 'helmet') { p.armor = 100; p.helmet = true; } else if (id === 'health') p.health = p.maxHealth; else if (id === 'drone') { this.nades.drone++; game.ui.hint(input.touch ? 'Tap Drone to launch it' : 'Press <kbd>L</kbd> to launch the drone', 7); } else { this.nades[id]++; this.kind = id; }
    game.audio?.play('buy', { gain: 0.7, wet: 0.05 }); return true;
  }
  /** Codes from the pause menu. Returns what to tell the player, or null for a wrong code. */
  code(text) { if (MARKS[mark(text)] !== 'money') return null; if (this.money === Infinity) return 'You already have infinite money'; this.money = Infinity; return 'Infinite money! Press Buy and take what you want'; }
  earn(n, why) { if (this.money !== Infinity) this.money = Math.min(MAX, this.money + n); game.ui?.cash(n, why); }
  onKill(o) { this.earn(o.win || (o.kind === 'melee' || o.kind === 'knife' ? 1500 : 300)); }

  swap() { const o = this.kind === 'he' ? 'fire' : 'he'; if (this.nades[o] > 0) { this.kind = o; game.audio?.ui('click'); } }
  /** Starts the throw; the grenade itself leaves the hand in launch(). */
  throwNade() {
    const p = game.player; if (p.dead || this.coolT > 0) return; let k = this.kind; if (!this.nades[k] && !game.opts.bottomless) { k = k === 'he' ? 'fire' : 'he'; if (!this.nades[k]) { game.audio?.play('deny', { gain: 0.6 }); game.ui.toast('No grenades left. Press B to buy some.'); return; } this.kind = k; }
    if (this.pool[k].some(o => !o.visible)) game.weapon.toss.start(k);
  }
  launch(k, drop) {
    const p = game.player, obj = this.pool[k].find(o => !o.visible); if (!obj || (!this.nades[k] && !game.opts.bottomless)) return; if (!game.opts.bottomless) this.nades[k]--; this.coolT = 0.3;
    p.forward(_d); const pos = p.eyePos(v3()).addScaledVector(_d, 0.35).add(_b.set(Math.cos(p.yaw) * 0.12, -0.08, -Math.sin(p.yaw) * 0.12)), hit = game.phys.ray(p.eyePos(_a), _d, 0.6, GROUP.sight); if (hit) pos.copy(_a).addScaledVector(_d, Math.max(0, hit.t - 0.1));
    obj.visible = true; obj.position.copy(pos); this.live.push({ k, obj, pos, vel: v3().copy(_d).multiplyScalar(drop ? 0.8 : 17).add(p.vel).add(_b.set(0, drop ? 0 : 2.4, 0)), t: k === 'he' ? 1.9 : 3, spin: v3(rand(6, 12), rand(-4, 4), rand(-6, 6)) });
  }
  _burst(g) {
    g.obj.visible = false; this.live.splice(this.live.indexOf(g), 1); if (g.k === 'he') { game.explode(_a.copy(g.pos).setY(g.pos.y + 0.1).clone(), 7, 135, 11, game.player); return; }
    const h = game.phys.ray(_a.copy(g.pos).setY(g.pos.y + 0.3), _b.set(0, -1, 0), 6, GROUP.sight); this.fires.push({ p: h ? h.point.clone() : g.pos.clone(), t: 7, r: 0.6, tick: 0, snd: 0, spots: [] }); game.audio?.play('glass', { gain: 0.9, pos: g.pos }); game.fx.flash(g.pos, '#ff9a40', 40, 0.4, 0, 16);
  }
  step(dt) {
    this.coolT -= dt; const P = game.phys, p = game.player;
    for (const g of [...this.live]) {
      g.vel.y -= G * dt; let left = dt; for (let i = 0; i < 3 && left > 1e-4; i++) {
        const v = g.vel.length(); if (v < 0.05) break; _d.copy(g.vel).divideScalar(v); const h = P.ray(g.pos, _d, v * left + 0.05, GROUP.sight); if (!h || h.t > v * left + 0.05) { g.pos.addScaledVector(g.vel, left); break; }
        if (g.k === 'fire' && h.normal.y > 0.5) { g.pos.copy(h.point); g.t = 0; break; } const go = Math.max(0, h.t - 0.05); g.pos.addScaledVector(_d, go); left -= go / v; const n = g.vel.dot(h.normal); g.vel.addScaledVector(h.normal, -1.45 * n).multiplyScalar(0.72); g.spin.multiplyScalar(0.7); if (-n > 1.5) game.audio?.play(g.k === 'fire' ? 'glass' : 'bounce', { gain: clamp(-n / 10, 0.1, 0.8), pos: g.pos, ref: 5 });
      }
      const s = Math.min(1, g.vel.length() / 4); g.obj.position.copy(g.pos); g.obj.rotation.x += g.spin.x * dt * s; g.obj.rotation.y += g.spin.y * dt * s; g.obj.rotation.z += g.spin.z * dt * s; if ((g.t -= dt) <= 0 || g.pos.y < -20) this._burst(g);
    }
    for (const f of [...this.fires]) {
      f.t -= dt; f.r = Math.min(3.1, f.r + dt * 5); if (f.t <= 0) { this.fires.splice(this.fires.indexOf(f), 1); continue; } if ((f.snd -= dt) <= 0) { f.snd = 1.9; game.audio?.play('burn', { gain: 1.1 * Math.min(1, f.t), pos: f.p }); }
      if ((f.tick -= dt) <= 0) { f.tick = 0.25; const on = (q, y) => Math.hypot(q.x - f.p.x, q.z - f.p.z) < f.r && Math.abs(y - f.p.y) < 1.6; for (const n of [...game.npcs.list]) if (!n.gone && !n.dead && on(n.pos, n.pos.y)) { n.hurt(11, { by: p, kind: 'fire', part: 'limb', point: _a.copy(n.pos).setY(n.pos.y + 0.4).clone() }); if (n.kind === 'civ') n.alarm?.(p, f.p, false); } if (!p.dead && on(p.pos, p.pos.y)) p.damage(7, null, 'fire'); }
    }
    if ((this.nearT -= dt) <= 0) { this.nearT = 0.12; this.near = null; if (!p.dead && game.weapon.slot < 3) { let bd = 0.9; p.forward(_d); p.eyePos(_a); for (const g of game.props.guns) { _b.copy(g.p1).sub(_a); const l = _b.length(); if (l > 3) continue; const dot = _b.dot(_d) / l; if (dot > bd) { bd = dot; this.near = g; } } } }
  }
  pickUp() { const g = this.near; if (!g || !game.props.guns.includes(g)) return false; const id = g.gun, had = game.weapon.inv.find(i => i.id === id); if (had) { had.ammo = Math.max(had.ammo, g.ammo ?? 0); game.props.remove(g, false); game.audio?.play('buy', { gain: 0.4 }); return true; } const n = g.ammo; game.props.remove(g, false); this.near = null; game.weapon.give(id, n); game.audio?.play('buy', { gain: 0.5 }); return true; }
  /** Flames, once per picture. */
  frame(dt) {
    const F = game.fx.parts; for (const f of this.fires) {
      f.acc = (f.acc || 0) + dt * 150 * Math.min(1, f.t); while (f.acc > 1) { f.acc--; const a = rand(6.283), r = Math.sqrt(Math.random()) * f.r, x = f.p.x + Math.cos(a) * r, z = f.p.z + Math.sin(a) * r, k = 1 - r / f.r * 0.5; F.emit(x, f.p.y + 0.08, z, rand(-0.25, 0.25), rand(0.8, 2.2) * k, rand(-0.25, 0.25), Math.random() < 0.5 ? [1, 0.42, 0.08] : [1, 0.66, 0.2], { life: rand(0.35, 0.8), size: rand(0.55, 1.05) * k, size1: 0.18, add: true, alpha: 0.9, drag: 0.6, spin: rand(-2, 2), shape: 1 }); if (Math.random() < 0.12) F.emit(x, f.p.y + 0.9, z, 0, rand(0.8, 1.6), 0, [0.12, 0.12, 0.12], { life: 1.8, size: 0.4, size1: 1.7, alpha: 0.35, drag: 0.6, shape: 1 }); }
      if (Math.random() < 0.5) game.fx.flash(_a.copy(f.p).setY(f.p.y + 0.7), '#ff8a30', rand(12, 22) * Math.min(1, f.t), 0.12, 1, 12);
    }
  }
  clear() { for (const g of this.live) g.obj.visible = false; this.live = []; this.fires = []; }
  reset() { this.clear(); if (this.money !== Infinity) this.money = START; this.nades = { he: 1, fire: 0, drone: 0 }; this.kind = 'he'; game.player.armor = 0; game.player.helmet = false; }
}
