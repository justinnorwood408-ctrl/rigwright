// Small pictures for the spawn menu, drawn with the game's own models, lights and materials. Doing this while loading also
// makes the graphics driver prepare every material, so nothing stutters the first time it is spawned.
import { THREE, game, v3 } from './core.js';
import { PROPS, SETS, BLOCKS, PALETTE } from './props.js';
import { HAT } from './bob.js';
import { KINDS } from './ford.js';
import { Rig } from './rig.js';
import { PAINTED } from './gunlook.js';
import { GUNS, GEAR, gunWhole, gearModel } from './guns.js';

const W = 208, H = 156, FAR = 4000;                       // drawn far away from the map so nothing else is in the picture
export function makeThumbs(renderer, world, step) {
  const out = new Map(), scene = game.scene, cam = new THREE.PerspectiveCamera(28, W / H, 0.1, 60), box = new THREE.Box3(), s = new THREE.Sphere(), jobs = []; cam.layers.set(2);
  for (const l of [world.sun, world.hemi, ...game.fx.lights.map(x => x.l)]) l.layers.enable(2);
  const inst = (key, list) => { // list: [type set, matrix, colour]
    const g = new THREE.Group(), by = new Map(); for (const [set, m, c] of list) { if (!by.has(set)) by.set(set, []); by.get(set).push([m, c]); }
    for (const [set, a] of by) { const q = new THREE.InstancedMesh(set.mesh.geometry, set.mesh.material, a.length); a.forEach(([m, c], i) => { q.setMatrixAt(i, m); q.setColorAt(i, new THREE.Color(c)); }); q.frustumCulled = false; g.add(q); } return g;
  };
  const at = (x, y, z, r = 0) => new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), r), v3(1, 1, 1));
  const shoot = (key, obj, dir = v3(0.75, 0.55, 1), zoom = 1, look) => {
    obj.traverse(o => o.layers.set(2)); obj.position.set(0, FAR, 0); scene.add(obj); obj.updateMatrixWorld(true);
    if (look) { s.center.set(look[0], FAR + look[1], look[2]); s.radius = look[3]; } else { box.makeEmpty(); obj.traverse(o => { if (o.isInstancedMesh) { o.geometry.computeBoundingBox(); const m = new THREE.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); box.union(o.geometry.boundingBox.clone().applyMatrix4(m.premultiply(o.matrixWorld))); } } else if (o.isMesh) box.expandByObject(o); }); box.getBoundingSphere(s); }
    cam.position.copy(s.center).addScaledVector(dir.clone().normalize(), s.radius * zoom / Math.sin(14 * Math.PI / 180) * 0.92); cam.lookAt(s.center); cam.updateMatrixWorld();
    renderer.setRenderTarget(null); renderer.clear(); renderer.render(scene, cam); const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(renderer.domElement, 0, 0, W, H); out.set(key, c); obj.removeFromParent();
  };
  const P = game.props, white = '#ffffff';
  Object.keys(KINDS).forEach((k, i) => jobs.push(() => {
    const K = KINDS[k], r = new Rig(K.bob ? game.npcs.bob : game.npcs.model), armed = K.armed; r.setLod(0); if (armed) r.setGun('ak47'); r.gunRoot.visible = armed; r.phase = 0; r.setFace(k === 'fight' ? { browDown: 0.9, squint: 0.3, sneer: 0.4, jawOpen: 0.3 } : k === 'beg' ? { browUp: 0.95, wide: 0.9, jawOpen: 0.35, stretch: 0.5 } : k === 'bob' ? { smile: 0.6, browUp: 0.2 } : {}); if (k === 'beg') r.beg = 1; if (k === 'bob') r.wave = 1;
    for (let q = 0; q < 40; q++) r.pose({ dt: 1 / 30, speed: 0, dirX: 0, dirZ: 1, armed, aim: armed ? 1 : 0, aimYaw: 0.12, lookY: armed ? 0.2 : 0, lookP: 0 }); if (K.bob) { const h = game.npcs.bob.hat.clone(), g = new THREE.Group(); h.position.set(0, HAT, 0.004); h.rotation.x = -0.12; g.add(h); g.position.copy(r.P.head); g.quaternion.copy(r.R.head); r.root.add(g); } r.blinkT = 2; r.root.rotation.y = k === 'dummy' ? 0 : k === 'fight' ? 0.35 : 0.12; shoot('ford:' + k, r.root, v3(0, 0.06, 1), 1, [k === 'bob' ? -0.05 : 0, 1.36, 0, 0.52]);
    if (i === 0) { r.setLod(1); r.root.traverse(o => o.layers.set(2)); shoot('tmp', r.root); r.setLod(2); shoot('tmp', r.root); out.delete('tmp'); } r.dispose();
  }));
  Object.keys(PROPS).forEach((k, i) => jobs.push(() => shoot('prop:' + k, inst(k, [[P.sets[k], at(0, 0, 0), PROPS[k].color || PALETTE[[0, 1, 2, 0, 1, 0, 3, 1, 0, 1, 0, 0, 0][i] ?? 0]]]), k === 'gong' ? v3(0.5, 0.2, 1) : undefined)));
  jobs.push(() => { const g = new THREE.Group(); g.add(game.npcs.model.gun[0].clone()); shoot('prop:gun', g, v3(1, 0.25, 0.25), 0.82); });
  for (const id in GUNS) jobs.push(() => { const g = new THREE.Group(); g.add(id === 'fennec' ? game.npcs.model.gun[0].clone() : gunWhole(id, false)); renderer.setClearColor('#56616f', 1); const L = [world.sun, world.hemi], was = L.map(l => l.intensity); const pt = PAINTED.includes(id); L[0].intensity *= pt ? 1.1 : 2.2; L[1].intensity *= pt ? 1.2 : 3.4; /* dark metal needs more light in a small picture */ shoot('gun:' + id, g, v3(1, 0.16, 0.12), GUNS[id].slot ? 1.25 : 0.86); L.forEach((l, i) => { l.intensity = was[i]; }); renderer.setClearColor('#2b323c', 1); });
  for (const id in GEAR) jobs.push(() => { renderer.setClearColor('#56616f', 1); shoot('gear:' + id, gearModel(id), id === 'vest' || id === 'helmet' ? v3(0.4, 0.18, 1) : v3(1, 0.3, 0.3), { vest: 0.86, helmet: 0.88, drone: 0.72 }[id] || 1.22); renderer.setClearColor('#2b323c', 1); });
  Object.keys(SETS).forEach((k, i) => jobs.push(() => shoot('set:' + k, inst(k, SETS[k].make().map(([t, x, y, z, r], j) => [P.sets[t], at(x, y, z, r), PROPS[t].color || PALETTE[j % 2 ? 2 : i % 2]])), v3(0.6, 0.5, 1), 0.92)));
  Object.keys(BLOCKS).forEach((k, i) => jobs.push(() => shoot('block:' + k, inst(k, [[P.bsets[k], at(0, 0, 0), PALETTE[0]]]), v3(0.7, 0.5, 1), 0.95)));
  const size = renderer.getSize(new THREE.Vector2()), dpr = renderer.getPixelRatio(), col = renderer.getClearColor(new THREE.Color()), sky = world.sky.visible; world.sky.visible = false; renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.setClearColor('#2b323c', 1);
  const fog = scene.fog; const done = () => { scene.fog = fog; world.sky.visible = sky; renderer.setPixelRatio(dpr); renderer.setSize(size.x, size.y, false); renderer.setClearColor(col, 1); };
  return (async () => { for (let i = 0; i < jobs.length; i++) { jobs[i](); if (i % 3 === 2) await step?.(i / jobs.length); } done(); return out; })();
}
