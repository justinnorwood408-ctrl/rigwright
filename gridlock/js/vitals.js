// What a bullet hits on its way through a body: brain, heart, other organs, and the big blood vessels.
import { THREE, v3, clamp } from './core.js';
const _q = new THREE.Quaternion(), _d = v3(), _a = v3();
// places on the resting body (left is +x, front is +z), in metres
const ORGANS = [['heart', 0.018, 1.355, 0.03, 0.058], ['lung', 0.078, 1.37, 0.0, 0.06], ['lung', -0.078, 1.37, 0.0, 0.06], ['liver', -0.055, 1.215, 0.03, 0.06], ['stomach', 0.05, 1.2, 0.04, 0.05], ['kidney', 0.06, 1.14, -0.05, 0.035], ['kidney', -0.06, 1.14, -0.05, 0.035], ['spine', 0, 1.25, -0.07, 0.03], ['spine', 0, 1.4, -0.07, 0.03]];
/** Large vessels: name, bone it moves with, place, reach, how hard it squirts, and how much life it costs per second. */
const VESSELS = [['aorta', 'spine2', 0, 1.1, -0.03, 0.03, 1, 40], ['collar', 'chest', 0.1, 1.455, 0.02, 0.034, 0.85, 22], ['collar', 'chest', -0.1, 1.455, 0.02, 0.034, 0.85, 22], ...[1, -1].flatMap(s => [['thigh', s > 0 ? 'hipL' : 'hipR', s * 0.085, 0.86, 0.035, 0.05, 0.95, 15], ['thigh', s > 0 ? 'hipL' : 'hipR', s * 0.095, 0.72, 0.02, 0.045, 0.85, 12]])];
/** -> { kill, organ } or { vessel, squirt, drain } or null */
export function vitals(n, o) {
  if (o.kind !== 'bullet' || !o.point || !o.dir) return null; const R = n.rig, bone = R.M.rest[o.bone] ? o.bone : 'chest', p = toRest(n, o.point, bone); _d.copy(o.dir).applyQuaternion(_q.copy(R.root.quaternion).invert()).applyQuaternion(_q.copy(R.R[bone]).invert());
  if (o.part === 'head') { if (p.y > 1.585) return { kill: true, organ: 'brain', at: p }; return { vessel: 'neck', squirt: 1.25, drain: 34, at: p }; }
  if (/^(knee|ankle|wrist)/.test(bone)) return null; if (/^(shoulder|elbow)/.test(bone)) { const s = R.M.rest[bone].p, e = R.M.rest[(bone.startsWith('shoulder') ? 'elbow' : 'wrist') + bone.slice(-1)].p; return bone.startsWith('shoulder') && miss(p, _a.addVectors(s, e).multiplyScalar(0.5)) < 0.06 ? { vessel: 'arm', squirt: 0.75, drain: 7, at: p } : null; }
  if (bone === 'chest' && p.y > 1.475 && Math.abs(p.x) < 0.075) return { vessel: 'neck', squirt: 1.25, drain: 34, at: p };
  if (!bone.startsWith('hip')) for (const [organ, x, y, z, r] of ORGANS) if (miss(p, _a.set(x, y, z)) < r) return { kill: true, organ, at: p };
  let best = null, bd = 1; for (const [vessel, b, x, y, z, r, squirt, drain] of VESSELS) { if (bone.startsWith('hip') !== b.startsWith('hip') || (b.startsWith('hip') && b !== bone)) continue; const m = miss(p, _a.set(x, y, z)) / r; if (m < bd) { bd = m; best = { vessel, squirt, drain, at: p }; } } return best;
}
/** How closely the bullet's line passes a point. */
const miss = (p, c) => { const x = c.x - p.x, y = c.y - p.y, z = c.z - p.z, t = clamp(x * _d.x + y * _d.y + z * _d.z, -0.05, 0.34); return Math.hypot(x - _d.x * t, y - _d.y * t, z - _d.z * t); };
const toRest = (n, p, bone) => { const R = n.rig; return v3().copy(p).sub(R.root.position).applyQuaternion(_q.copy(R.root.quaternion).invert()).sub(R.P[bone]).applyQuaternion(_q.copy(R.R[bone]).invert()).add(R.M.rest[bone].p); };
