// How a camera strapped to somebody's chest moves: it trails the hands, drops with every footstep, breathes, leans into turns and is knocked about by the gun.
import { THREE, game, settings, clamp, lerp, damp, DEG, Spring, wrapAngle, rand } from './core.js';

const _e = new THREE.Euler(), hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** Smooth wandering between -1 and 1. */
const drift = (t, seed) => { const i = Math.floor(t), f = t - i, k = f * f * f * (f * (f * 6 - 15) + 10); return lerp(hash(i + seed * 57), hash(i + 1 + seed * 57), k) * 2 - 1; };
const wander = (t, seed) => drift(t, seed) * 0.6 + drift(t * 2.3, seed + 9) * 0.28 + drift(t * 5.1, seed + 17) * 0.12;

export class BodyCam {
  constructor() {
    this.s = { y: new Spring(420, 21), p: new Spring(520, 19), r: new Spring(360, 15), w: new Spring(400, 20), z: new Spring(260, 18), kp: new Spring(620, 21), kr: new Spring(480, 16), kw: new Spring(520, 20), x: new Spring(300, 17) };
    this.ex = 0; this.breath = 0; this.winded = false; this.t = 0; this.reset();
  }
  reset() { this.ox = this.oy = this.vx = this.vy = 0; this.last = null; this.svx = this.svz = 0; this.roll = 0; this.side = 1; this.foot = null; for (const k in this.s) this.s[k].x = this.s[k].v = 0; }
  /** A shot: the whole rig jolts, a little differently each time. */
  shot(k, ads) { const s = this.s, a = lerp(1, 0.72, ads) * Math.pow(k, 0.7); s.kp.kick(rand(0.16, 0.3) * a); s.kr.kick(rand(-0.42, 0.42) * a); s.kw.kick(rand(-0.16, 0.16) * a); s.z.kick(0.16 * a); s.y.kick(rand(-0.05, 0.08) * a); }
  /** A blow, a landing or a blast. */
  jolt(k) { const s = this.s; s.kp.kick(rand(-0.5, 0.5) * k); s.kr.kick(rand(-0.9, 0.9) * k); s.kw.kick(rand(-0.5, 0.5) * k); s.x.kick(rand(-0.5, 0.5) * k); s.y.kick(-0.4 * k); }
  land(v) { const k = clamp(v / 9, 0, 1.6); this.s.y.kick(-1.5 * k); this.s.p.kick(-0.75 * k); this.s.r.kick(rand(-0.6, 0.6) * k); }

  /** Turn the player's aim into where the camera is and looks. `aim` receives the direction of the gun. */
  update(p, cam, dt, aim, still) {
    const w = game.weapon, S = this.s, ads = still ? 0 : w?.ads || 0, scoped = !still && w?.scoped, m = settings.move * settings.cam, calm = still ? 0.45 : 1; this.t += dt; const t = this.t;
    // the hands lead and the chest follows
    if (!this.last) this.last = [p.yaw, p.pitch]; const da = wrapAngle(p.yaw - this.last[0]), dp = p.pitch - this.last[1]; this.last[0] = p.yaw; this.last[1] = p.pitch; this.ox += da; this.oy += dp;
    const k = lerp(78, 150, ads), c = lerp(14.2, 21, ads), n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n; for (let i = 0; i < n; i++) { this.vx += (this.ox * k - this.vx * c) * h; this.vy += (this.oy * k * 1.25 - this.vy * c * 1.1) * h; this.ox -= this.vx * h; this.oy -= this.vy * h; }
    const free = Math.min(1, m) * (scoped ? 0 : 1), lx = lerp(9.5, 4.2, ads) * DEG * free, ly = lerp(6.5, 3, ads) * DEG * free, cx = clamp(this.ox, -lx, lx), cy = clamp(this.oy, -ly, ly); if (cx !== this.ox) { this.vx = damp(this.vx, da / Math.max(dt, 1e-3), 20, dt); this.ox = cx; } if (cy !== this.oy) { this.vy = damp(this.vy, dp / Math.max(dt, 1e-3), 20, dt); this.oy = cy; }

    // walking: a soft figure of eight, and a knock through the body as each foot lands
    const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), sp = p.noclip ? 0 : Math.hypot(p.vel.x, p.vel.z), run = clamp((sp - 3.5) / 3.8, 0, 1), on = p.bobA * lerp(1, 0.55, ads) * (p.crouching ? 0.7 : 1), b = p.bobT, foot = Math.floor(b / Math.PI + 0.5);
    if (this.foot !== null && foot !== this.foot && on > 0.15 && p.grounded && !p.sliding) { const f = on * rand(0.75, 1.25); this.side = foot % 2 ? 1 : -1; S.y.kick(-lerp(0.17, 0.52, run) * f); S.p.kick(-lerp(0.055, 0.2, run) * f); S.r.kick(this.side * lerp(0.09, 0.3, run) * f); S.w.kick(rand(-0.06, 0.06) * f * (1 + run)); if (run > 0.4) game.audio?.play('rustle', { gain: 0.09 * run, wet: 0.02, rate: rand(1.1, 1.5) }); } this.foot = foot;
    const gx = Math.sin(b) * lerp(0.017, 0.034, run) * on, gy = Math.cos(b * 2) * lerp(0.011, 0.024, run) * on, gr = Math.sin(b + 0.35) * lerp(0.8, 2.1, run) * DEG * on, gw = Math.cos(b + 0.2) * lerp(0.45, 1.5, run) * DEG * on, gp = Math.cos(b * 2 + 0.7) * lerp(0.25, 0.75, run) * DEG * on;

    // out of breath after running
    this.ex = damp(this.ex, p.sprinting ? 1 : p.dead ? 0 : clamp(1 - p.health / 60, 0, 0.7), p.sprinting ? 0.22 : 0.13, dt); const was = this.breath; this.breath += dt * (0.24 + this.ex * 0.58); const br = Math.sin(this.breath * 6.283), ba = (1 + this.ex * 2.6) * calm;
    // you hear it once you are really working, and until you have it back: panting, then hard, then slow breaths
    const half = Math.floor(this.breath * 2 + 0.55), out = half % 2 === 0; if (p.sprinting ? this.ex > 0.34 : this.ex < 0.13) this.winded = p.sprinting; if (this.ex > 0.3 && !p.dead && p.health < 45) this.winded = true;
    if (this.winded && !p.dead && half !== Math.floor(was * 2 + 0.55)) { const n = this.ex > 0.66 ? 3 : this.ex > 0.38 ? 2 : 1; game.audio?.play((out ? 'out' : 'in') + n, { gain: (0.2 + this.ex * 0.42) * rand(0.88, 1.1), wet: 0.015, rate: [0, 1.08, 1, 0.92][n] * rand(0.96, 1.04), delay: rand(0, 0.04) }); }

    // the weight of the body: it tips when you set off, stop or turn
    this.svx = damp(this.svx, p.vel.x, 5.5, dt); this.svz = damp(this.svz, p.vel.z, 5.5, dt); const ax = p.vel.x - this.svx, az = p.vel.z - this.svz, fwd = p.noclip ? 0 : -ax * sn - az * cs, side = p.noclip ? 0 : ax * cs - az * sn;
    this.roll = damp(this.roll, clamp(this.vx * 0.013, -0.06, 0.06) - side * 0.0075 - (p.vel.x * cs - p.vel.z * sn) * 0.0024 * (p.noclip ? 0 : 1), 7, dt);
    for (const q in S) S[q].update(dt);

    const live = 1 + run * on * 0.8 + this.ex * 0.5, wx = wander(t * 0.62, 1), wy = wander(t * 0.55, 2), wz = wander(t * 0.4, 3), jx = drift(t * 9.5, 4) * 0.045, jy = drift(t * 10.7, 5) * 0.045;
    const pitch = p.pitch - this.oy + m * (gp + S.p.x * 0.5 + S.kp.x + br * 0.16 * DEG * ba + (wy * 0.42 + jy) * DEG * live * calm - fwd * 0.0052), yaw = p.yaw - this.ox + m * (gw + S.w.x + S.kw.x + (wx * 0.5 + jx) * DEG * live * calm), roll = p.roll + p.leanRoll + m * (gr + S.r.x * 0.4 + S.kr.x * 0.55 + wz * 0.65 * DEG * live * calm + this.roll) + 0.006;
    cam.rotation.set(pitch, yaw, roll, 'YXZ');
    const X = m * (gx + S.x.x * 0.2 + wx * 0.004), Y = m * (gy + S.y.x * 0.55 + br * 0.0035 * ba), Z = m * (S.z.x * 0.35 - fwd * 0.004); cam.position.set(p.view.x + cs * X + sn * Z, p.view.y + Y - (still ? 0 : 0.1) * clamp(p.eye - 0.6, 0, 1), p.view.z - sn * X + cs * Z);
    // hands are never perfectly still either
    const hold = (p.crouching ? 0.6 : 1) * lerp(1, 0.55, ads) * Math.min(1.2, m) * (scoped ? 0.5 : 1); aim.setFromEuler(_e.set(p.pitch + (br * 0.1 * ba + wander(t * 0.9, 6) * 0.3 * live) * DEG * hold, p.yaw + wander(t * 0.8, 7) * 0.34 * live * DEG * hold, roll * 0.6 + p.leanRoll * 0.4, 'YXZ'));
  }
}
