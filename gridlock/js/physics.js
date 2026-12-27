// Thin layer over Rapier: collision groups, static shapes, ray casts and "who owns this collider".
import RAPIER from '../vendor/rapier.js';
import { THREE, STEP } from './core.js';
export { RAPIER };

// membership bits
export const M = { STATIC: 1, PROP: 2, PLAYER: 4, NPC: 8, RAG: 16, STEPS: 32, SLOPE: 64 };
const grp = (member, filter) => ((member << 16) | filter) >>> 0;
export const GROUP = {
  static: grp(M.STATIC, 0xffff),
  steps: grp(M.STEPS, M.PROP | M.RAG),            // real stair steps: props, bodies and bullets
  slope: grp(M.SLOPE, M.PLAYER | M.NPC),          // hidden slope over the stairs: characters only, so walking is smooth
  prop: grp(M.PROP, M.STATIC | M.PROP | M.PLAYER | M.NPC | M.RAG | M.STEPS),
  player: grp(M.PLAYER, M.STATIC | M.PROP | M.RAG | M.SLOPE | M.NPC),
  playerMove: grp(M.PLAYER, M.STATIC | M.PROP | M.SLOPE | M.NPC),
  npc: grp(M.NPC, M.STATIC | M.PROP | M.SLOPE | M.PLAYER | M.RAG),
  npcMove: grp(M.NPC, M.STATIC | M.PROP | M.SLOPE | M.PLAYER),
  rag: grp(M.RAG, M.STATIC | M.PROP | M.STEPS | M.RAG),
  peek: grp(M.PLAYER, 0x8000),                    // your head leaning out: only bullets meet it, it never bumps into things
  // ray filters
  bullet: grp(0xffff, M.STATIC | M.PROP | M.RAG | M.STEPS),
  npcBullet: grp(0xffff, M.STATIC | M.PROP | M.RAG | M.STEPS | M.PLAYER),
  sight: grp(0xffff, M.STATIC | M.PROP),
  ground: grp(0xffff, M.STATIC | M.SLOPE | M.PROP),
  staticOnly: grp(0xffff, M.STATIC | M.STEPS),
  walk: grp(0xffff, M.STATIC | M.SLOPE),
};

export class Physics {
  static async init() { await RAPIER.init(); return new Physics(); }
  constructor() {
    this.world = new RAPIER.World({ x: 0, y: -12, z: 0 });
    this.world.timestep = STEP;
    this.world.numSolverIterations = 6;
    this.owners = new Map();                      // collider handle -> game object
    this._ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
    this._hit = { t: 0, point: new THREE.Vector3(), normal: new THREE.Vector3(), collider: null, owner: null };
    this.fixed = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    // parts of one body only touch each other once they have come apart (see ragdoll.js)
    this.events = new RAPIER.EventQueue(true);
    this.hooks = { filterContactPair: (a, b) => { const A = this.owners.get(a), B = this.owners.get(b); return A?.rag && B?.rag && A.rag === B.rag && !A.rag.apart[A.idx * 16 + B.idx] ? null : 1; }, filterIntersectionPair: () => true };
  }
  step() { this.world.step(this.events, this.hooks); this.events.clear(); }
  own(collider, owner) { this.owners.set(collider.handle, owner); return collider; }
  removeBody(body) {
    for (let i = 0; i < body.numColliders(); i++) this.owners.delete(body.collider(i).handle);
    this.world.removeRigidBody(body);
  }
  removeCollider(c) { this.owners.delete(c.handle); this.world.removeCollider(c, true); }

  staticBox(cx, cy, cz, hx, hy, hz, group = GROUP.static, quat = null, owner = null) {
    const d = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(cx, cy, cz).setCollisionGroups(group).setFriction(0.9).setRestitution(0.05);
    if (quat) d.setRotation(quat);
    const c = this.world.createCollider(d, this.fixed);
    return owner ? this.own(c, owner) : c;
  }
  /** Everything the map is made of hangs on one body, so a new map starts with a new one. */
  resetFixed() { this.removeBody(this.fixed); this.fixed = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed()); }
  staticMesh(points, index, group = GROUP.static) { return this.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(points), new Uint32Array(index), RAPIER.TriMeshFlags?.FIX_INTERNAL_EDGES).setCollisionGroups(group).setFriction(0.9), this.fixed); }
  staticRod(x, y, z, hh, r) { return this.world.createCollider(RAPIER.ColliderDesc.cylinder(hh, r).setTranslation(x, y, z).setCollisionGroups(GROUP.static).setFriction(0.8), this.fixed); }
  staticHull(points, group = GROUP.static, owner = null) {
    const c = this.world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(points)).setCollisionGroups(group).setFriction(0.9), this.fixed);
    return owner ? this.own(c, owner) : c;
  }

  /** Cast a ray. Returns a shared result object (copy what you keep) or null. `dir` must be unit length. */
  ray(o, d, max, filter, excludeBody) {
    const r = this._ray; r.origin.x = o.x; r.origin.y = o.y; r.origin.z = o.z; r.dir.x = d.x; r.dir.y = d.y; r.dir.z = d.z;
    const h = this.world.castRayAndGetNormal(r, max, true, undefined, filter, undefined, excludeBody);
    if (!h) return null;
    const out = this._hit;
    out.t = h.timeOfImpact; out.collider = h.collider; out.owner = this.owners.get(h.collider.handle) || null;
    out.point.set(o.x + d.x * out.t, o.y + d.y * out.t, o.z + d.z * out.t);
    out.normal.set(h.normal.x, h.normal.y, h.normal.z);
    return out;
  }
  /** True when nothing solid stands between two points. */
  clear(a, b, filter = GROUP.sight, excludeBody) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz);
    if (l < 1e-4) return true;
    const r = this._ray; r.origin.x = a.x; r.origin.y = a.y; r.origin.z = a.z; r.dir.x = dx / l; r.dir.y = dy / l; r.dir.z = dz / l;
    return !this.world.castRay(r, l - 0.02, true, undefined, filter, undefined, excludeBody);
  }
}
