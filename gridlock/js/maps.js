// The four maps. The grid is described in world.js; the other three are put together here from packed models:
// Suburbs (a block of a low-poly city), Old Town (three buildings along a crossroads) and the Forest.
import { THREE, game, clamp, rand, v3, smoothstep } from './core.js';
import { RAPIER, GROUP } from './physics.js';
import { loadModel } from './assets.js';
import { layout as gridLayout } from './world.js';
import { hang } from './og.js';
import { SUBURB, KINDS, carve, openings, shellCuts, furnish, indoors, doors, steps, insideSpots } from './houses.js';

const DOWN = v3(0, -1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = v3(), _s = v3(), Y = v3(0, 1, 0);
const kits = {}, kit = (name, on, max) => (kits[name] ||= loadModel('maps/' + name, on, { maxTexture: max }).catch(e => { delete kits[name]; throw e; }));
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

/** Plain boxes, ramps and stairs in the grid look, for cover and climbing. */
function builder() {
  const L = { boxes: [], ramps: [], steps: [], labels: [] };
  return Object.assign(L, {
    box: (x0, y0, z0, x1, y1, z1, c = 'block', skip = '') => L.boxes.push({ x0, y0, z0, x1, y1, z1, c, skip }), ramp: (x0, z0, x1, z1, y0, y1, dir, c = 'orange') => L.ramps.push({ x0, z0, x1, z1, y0, y1, dir, c }), stairs: (x0, z0, x1, z1, y0, y1, dir, c = 'white') => L.steps.push({ x0, z0, x1, z1, y0, y1, dir, c }),
    label: (text, x, y, z, face, h, color = '#ffffff', alpha = 1) => L.labels.push({ text, x, y, z, face, h, color, alpha }),
  });
}

// ---------------------------------------------------------------- shared surfaces, drawn once
const tex = {};
function canvasTex(name, size, draw, rep) { return tex[name] ||= (() => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size, seeded(name.length * 977 + 13)); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(rep, rep); return t; })(); }
const speck = (base, cols, n, big) => (x, s, r) => { x.fillStyle = base; x.fillRect(0, 0, s, s); for (let i = 0; i < n; i++) { x.fillStyle = cols[(r() * cols.length) | 0]; const w = 1 + r() * big, a = r() * s, b = r() * s; for (const [p, q] of [[0, 0], [-s, 0], [0, -s]]) x.fillRect(a + p, b + q, w, w * (0.5 + r())); } };
const asphalt = () => canvasTex('asphalt', 512, (x, s, r) => { speck('#5d5f61', ['rgba(30,30,32,.35)', 'rgba(150,150,150,.25)', 'rgba(90,90,92,.5)', 'rgba(20,20,20,.25)'], 26000, 2.4)(x, s, r); for (let k = 0; k < 7; k++) { x.strokeStyle = 'rgba(25,25,27,.55)'; x.lineWidth = 1 + r(); x.beginPath(); let a = r() * s, b = r() * s; x.moveTo(a, b); for (let i = 0; i < 14; i++) { a += (r() - 0.5) * 46; b += (r() - 0.3) * 30; x.lineTo(a, b); } x.stroke(); } }, 0.25);
const paving = () => canvasTex('paving', 512, (x, s, r) => { speck('#b5afa6', ['rgba(120,115,108,.3)', 'rgba(225,220,210,.3)', 'rgba(90,86,80,.18)'], 16000, 2.6)(x, s, r); x.strokeStyle = 'rgba(70,66,60,.7)'; x.lineWidth = 4; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) x.strokeRect(i * s / 2, j * s / 2, s / 2, s / 2); }, 0.5);
const plaster = () => canvasTex('plaster', 256, speck('#f4f1ea', ['rgba(255,255,255,.2)', 'rgba(200,194,182,.1)', 'rgba(180,172,160,.06)'], 9000, 1.4), 0.7);
const planks = () => canvasTex('planks', 512, (x, s, r) => { for (let i = 0; i < 8; i++) { const off = r() * s; for (let j = 0; j < 2; j++) { const k = r(); x.fillStyle = `rgb(${(128 + k * 34) | 0},${(88 + k * 26) | 0},${(56 + k * 18) | 0})`; for (const w of [-s, 0]) x.fillRect((off + j * s / 2) % s + w, i * s / 8, s / 2 - 2, s / 8 - 2); } } for (let i = 0; i < 2600; i++) { x.fillStyle = r() < 0.6 ? 'rgba(50,28,12,.13)' : 'rgba(230,190,140,.09)'; x.fillRect(r() * s, r() * s, 20 + r() * 80, 1); } }, 0.6);
const rooms = () => ({ plaster: plaster(), planks: planks() });
const lawn = () => canvasTex('lawn', 512, (x, s, r) => { speck('#5f7f34', ['rgba(40,62,20,.35)', 'rgba(135,165,70,.35)', 'rgba(95,120,50,.5)'], 9000, 3)(x, s, r); for (let i = 0; i < 15000; i++) { const a = r() * s, b = r() * s; x.strokeStyle = r() < 0.5 ? 'rgba(48,74,24,.5)' : 'rgba(150,176,84,.4)'; x.lineWidth = 1; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (r() - 0.5) * 5, b - 3 - r() * 6); x.stroke(); } }, 0.28);
/** A flat piece of ground, textured by its place in the world. */
function flat(W, x0, z0, x1, z1, y, map, extra = {}) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < 4; i++) U.setXY(i, P.getX(i), -P.getZ(i));
  const m = new THREE.Mesh(g, W.surface(map, extra)); m.receiveShadow = true; W.put(m); return m;
}
/** Soil and grass blended by `mix(x, z)`: 0 bare earth, 1 lawn. */
function turf(W, soil, g, mix) {
  const P = g.attributes.position, U = g.attributes.uv, A = new Float32Array(P.count); for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); U.setXY(i, x, -z); A[i] = mix(x, z, P.getY(i)); } g.setAttribute('aMix', new THREE.BufferAttribute(A, 1));
  const m = W.surface(soil.map, { normalMap: soil.normalMap, name: 'turf' }); if (!m.userData.turf) { m.userData.turf = true; const L = lawn(); m.onBeforeCompile = s => { s.uniforms.uLawn = { value: L }; s.vertexShader = 'attribute float aMix; varying float vMix;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMix = aMix;'); s.fragmentShader = 'uniform sampler2D uLawn; varying float vMix;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float e = dot(diffuseColor.rgb, vec3(0.6)); float k = smoothstep(0.3, 0.7, vMix + (e - 0.12) * 1.2); vec3 far = texture2D(uLawn, vMapUv * 0.17).rgb; vec3 l = texture2D(uLawn, vMapUv * 1.3).rgb * (0.42 + far.g * 2.5); diffuseColor.rgb = mix(diffuseColor.rgb * 1.25, diffuse * l, k); }'); }; m.customProgramCacheKey = () => 'turf'; }
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; W.put(o); return o;
}
const patchy = (x, z) => clamp(0.68 + Math.sin(x * 0.23) * Math.cos(z * 0.19) * 0.5 + Math.sin(x * 0.7 + z * 0.5) * 0.16, 0, 1);
function paint(W, list) { // white and yellow road paint: [x0, z0, x1, z1, colour]
  const p = [], c = [], n = []; for (const [x0, z0, x1, z1, col = '#dcdad2'] of list) { const k = new THREE.Color(col); for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { p.push(x, 0, z); n.push(0, 1, 0); c.push(k.r, k.g, k.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); const m = new THREE.Mesh(g, W.surface(null, { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.y = 0.012; m.receiveShadow = true; W.put(m);
}
/** Make every triangle of an object solid. */
function solid(o, keep) {
  o.updateMatrixWorld(true); const pos = [], idx = []; o.traverse(m => { if (!m.isMesh) return; const P = m.geometry.attributes.position, I = m.geometry.index, base = pos.length / 3; for (let i = 0; i < P.count; i++) { _p.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); pos.push(_p.x, _p.y, _p.z); } for (let i = 0; i < I.count; i += 3) { const a = base + I.getX(i), b = base + I.getX(i + 1), c = base + I.getX(i + 2); if (!keep || [a, b, c].some(k => keep(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]))) idx.push(a, b, c); } });
  game.phys.staticMesh(pos, idx);
}
/** Many copies of one model, grouped into squares so what is behind you is not drawn. */
function scatter(W, src, list, { cast = true, cell = 26, sway = 0 } = {}) {
  const by = new Map(); for (const a of list) { const k = Math.floor(a[0] / cell) + ',' + Math.floor(a[2] / cell); if (!by.has(k)) by.set(k, []); by.get(k).push(a); } if (!cast) for (const p of by.values()) p.sort(() => Math.random() - 0.5); const meshes = []; src.updateMatrixWorld(true); src.traverse(o => { if (o.isMesh) meshes.push(o); }); const inv = src.matrixWorld.clone().invert();
  for (const part of by.values()) for (const o of meshes) { const mat = W.share(o.material); if (sway && mat.alphaTest) windy(mat); const q = new THREE.InstancedMesh(o.geometry, mat, part.length), loc = inv.clone().multiply(o.matrixWorld); part.forEach(([x, y, z, s, r, tint], i) => { q.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(Y, r), _s.setScalar(s)).multiply(loc)); if (tint) q.setColorAt(i, tint); }); q.castShadow = cast; q.receiveShadow = true; q.userData.keep = true; if (!cast) q.userData.full = part.length; W.put(q); }
}
const wind = { value: 0 };
function windy(m) { if (m.userData.windy) return; m.userData.windy = true; m.onBeforeCompile = s => { s.uniforms.uWind = wind; s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
    { vec3 at = instanceMatrix[3].xyz; float k = transformed.y * 0.035; transformed.x += sin(uWind * 1.3 + at.x * 0.7 + position.y * 3.0) * k; transformed.z += cos(uWind * 1.1 + at.z * 0.6 + position.x * 4.0) * k; }
  #endif`); }; m.customProgramCacheKey = () => 'windy'; }

// ---------------------------------------------------------------- what stands on every map
/** Test dummies, Bobs and props around the given places. */
function people({ N, P, ground, q }, o) {
  for (const [x, z, yaw = 0] of o.dummies || []) { const pos = ground(x, z); N.spawn('dummy', pos, yaw, { ...q, set: { home: { pos, yaw } } }); }
  // some Bobs guard their own spot, others can be talked down; a few more stroll about
  (o.hostiles || []).forEach(([x, z, yaw = 0, r = 9], i) => { const pos = ground(x, z), zone = { x0: x - r, z0: z - r, x1: x + r, z1: z + r }, home = { pos, yaw, zone, wait: 24 }; N.spawn(i % 2 ? 'bob' : 'fight', pos, yaw, { ...q, set: { home, zone } }); });
  (o.civs || []).forEach(([x, z], i) => { if (i % 2) N.spawn('dummy', ground(x, z), rand(6.28), q); else N.spawn('bob', ground(x, z), rand(6.28), q); }); const a = N.spawn('bob', ground(...o.ally), 0, q); if (a) a.hero = true;
  for (const [t, x, z, y = 0.5] of o.props || []) { const g = ground(x, z); P.spawn(t, g.setY(g.y + y), null, q); } for (const [t, x, z, r = 0] of o.sets || []) P.spawnSet(t, ground(x, z), r);
}

export const MAPS = {
  grid: {
    name: 'The Grid', note: 'Nine big areas to explore', bytes: 0, half: 144, max: 40, spawn: { x: 0, y: 0, z: 21, yaw: 0 }, layout: gridLayout, build: W => hang(W), outer: true, walls: true, ao: true,
    pads: [{ x: -38, y: 4, z: -25, r: 1.1, vy: 18.5 }, { x: -44, y: 0, z: 31, r: 1.1, vy: 15.5 }, { x: 0, y: 0, z: -9.5, r: 1.1, vy: 12 },
      { x: -24, y: 0, z: -131, r: 1.1, vy: 29 }, { x: 24, y: 0, z: -131, r: 1.1, vy: 33 }, { x: -24, y: 0, z: -98, r: 1.1, vy: 22 }, { x: 24, y: 0, z: -98, r: 1.1, vy: 24 }, { x: -24, y: 0, z: -65, r: 1.1, vy: 20 }, { x: 0, y: 0, z: -124, r: 1.1, vy: 27 },   // downtown roofs
      { x: 121, y: 0, z: -9, r: 1.1, vy: 20 }, { x: 4, y: 0, z: 101.9, r: 1.1, vy: 15 }, { x: -78, y: 0, z: 0, r: 1.1, vy: 30 }, { x: 98, y: 2, z: -98, r: 1.1, vy: 20 }, { x: -98, y: 3, z: -98, r: 1.1, vy: 24 }, { x: 98, y: 0, z: 84, r: 1.1, vy: 18 }],
    indoor: [{ x0: 20, z0: -16, x1: 42, z1: 8, y: 2.9 }],            // floor under a roof: the path grid looks for ground below this height instead of from the sky
    edges: [[-45, 45], [45, 45], [-45, 2], [46, 12], [0, 45], [20, -44], [-22, -45], [45, -30], [-20, 45], [-45, 22], [0, -54], [54, 0], [0, 56], [-54, 0], [54, -54], [-54, -54], [54, 54], [-54, 54], // near the middle, then the areas around it
      [-20, -110], [20, -86], [-14, -141], [46, -98], [-46, -98], [136, 0], [70, 30], [70, -30], [98, 48], [98, -44], [0, 141], [-28, 98], [28, 98], [26, 74], [-26, 122], [-138, 0], [-98, 42], [-98, -42], [-66, 14], [107, -98], [140, -98], [98, -140], [62, -98], [-98, -78], [-140, -98], [-98, -140], [-62, -98], [98, 88], [140, 98], [98, 140], [60, 98], [-98, 54], [-140, 98], [-98, 140], [-62, 98]],
    populate({ N, P, ground, q }) {
      const HOUSE = { x0: 20, z0: -16, x1: 42, z1: 8 };
      for (const [x, z] of [[-5, -24], [5, -24], [0, -34], [-7, -34], [6.5, -44.5]]) { const pos = ground(x, z, 3); N.spawn('dummy', pos, 0, { ...q, set: { home: { pos, yaw: 0 } } }); }
      for (const x of [-9.5, 9.5]) P.spawn('gong', v3(x, 1.92, -29.5), null, q); P.spawn('gong', v3(-2, 1.42, -39), null, q); P.spawn('gong', v3(2, 1.42, -39), null, q);
      [[24, -3, 0], [28.5, 5, 2], [37, -12, -1], [35, 5, 3]].forEach(([x, z, yaw], i) => { const pos = ground(x, z, 2.8), home = { pos, yaw, zone: HOUSE, wait: 20 }; N.spawn(i === 1 ? 'bob' : 'fight', pos, yaw, { ...q, set: { home, zone: HOUSE } }); });
      for (const [x, z, k] of [[-15, 3, 'bob'], [9, 2, 'dummy'], [-30, 12, 'dummy'], [16, 32, 'bob'], [-6, 6, 'bob']]) N.spawn(k, ground(x, z), rand(6.28), q);
      // the areas around the middle: a few people in each
      for (const [x, z, k, top] of [[0, -78, 'bob'], [-18, -104, 'dummy'], [18, -108, 'fight'], [-5, -93, 'fight', 2.9], [98, -8, 'fight', 7.8], [90, -2, 'dummy', 7.8], [84, 16, 'bob'], [2, 64, 'bob'], [-28, 96, 'dummy'], [-98, 14, 'bob'], [-84, -14, 'dummy'], [98, -90, 'fight'], [90, -98, 'dummy'], [-98, -88, 'dummy'], [-76, -66, 'bob'], [84, 93, 'bob'], [98, 116, 'fight', 2.9], [112, 92, 'dummy'], [-98, 97.5, 'fight'], [-90, 108, 'dummy']]) N.spawn(k, ground(x, z, top), rand(6.28), q);
      for (const [s, x, z, r] of [['barrels', 12, -84, 0.3], ['pyramid', 64, 18, 0.2], ['barrels', 104, 34, 0], ['pyramid', -98, 24, 0.4], ['barrels', 90, -90, 0.2], ['dominoes', 98, 78, 0], ['barrels', -84, 104, 0.1]]) P.spawnSet(s, ground(x, z), r);
      const hero = N.spawn('bob', ground(0.62, 18.3), 0, q); hero.hero = true;
      P.spawnSet('pyramid', ground(-6, 12), 0.35); P.spawnSet('barrels', ground(9, -4), 0.2); P.spawnSet('barrels', ground(-20, -4), 0.4); P.spawnSet('dominoes', ground(2, 33), 0);
      for (const [t, x, z] of [['ball', 3, 9], ['ball', -2, 10], ['bigball', -9, 22], ['crate', 12.5, 3], ['crate', 13.4, 3.6], ['barrel', 26, 14], ['barrel', 25, 15], ['boom', 16.5, -6], ['box', 5, 15], ['box', 5.2, 14.2]]) { const g = ground(x, z); P.spawn(t, g.setY(g.y + ({ ball: 0.3, bigball: 1, box: 0.25, crate: 0.5 }[t] || 0.45)), null, q); }
    },
  },

  // -------------------------------------------------------------- 1 unit of the city model is 18 m; streets run along x and z = -54, 0, 54
  city: {
    name: 'Suburbs', note: 'Streets, gardens and rooftops', bytes: 1_008_000, half: 62, spawn: { x: 0, y: 0.1, z: 36, yaw: 0 }, field: true, indoor: [],
    pads: [{ x: 7.6, y: null, z: 20, r: 1.1, vy: 15 }, { x: -7.6, y: null, z: -26, r: 1.1, vy: 15 }, { x: 20, y: null, z: -61, r: 1.1, vy: 15 }, { x: -46.5, y: null, z: 26, r: 1.1, vy: 15 }],
    edges: [[0, 60], [0, -60], [60, 0], [-60, 0], [54, 54], [-54, 54], [54, -54], [-54, -54], [54, 24], [-54, -24], [24, 54], [-24, -54]],
    layout() {
      const L = builder(), { box, ramp, stairs, label } = L; box(-75, -5, -75, 75, -0.2, 75, 'floor', 'nsewb');
      for (const [x, z, a, c] of [[-3.5, 14, 0, 'orange'], [2, 6.5, 0, 'white'], [-2.5, -14, 0, 'cyan'], [3, -26, 0, 'orange'], [16, 2.5, 1, 'white'], [29, -3, 1, 'orange'], [-15, -2, 1, 'orange'], [-31, 2.6, 1, 'cyan'], [51, 20, 0, 'white'], [56, -18, 0, 'orange'], [-56, 12, 0, 'white'], [-52, -28, 0, 'cyan'], [18, 56, 1, 'orange'], [-20, 52, 1, 'white'], [-22, -52, 1, 'orange'], [26, -56, 1, 'cyan']]) a ? box(x, -0.2, z - 1.5, x + 0.6, 1.1, z + 1.5, c) : box(x - 1.5, -0.2, z, x + 1.5, 1.1, z + 0.6, c);
      box(-3, -0.2, -3, 3, 0.5, 3, 'dark'); box(-1.25, 0.5, -1.25, 1.25, 6, 1.25, 'orange'); box(-2.5, 6, -2.5, 2.5, 6.25, 2.5, 'white'); label('SUBURBS', 0, 4.6, 1.26, 's', 0.62); label('SUBURBS', 1.26, 4.6, 0, 'e', 0.62); label('SUBURBS', -1.26, 4.6, 0, 'w', 0.62);
      return L;
    },
    async build(W, on) {
      const o = (await kit('city', on, W.maxTex)).scene.clone(); o.traverse(m => { if (m.isMesh) { m.material = W.share(m.material); m.material.roughness = 0.93; m.material.metalness = 0; detail(m.material); m.castShadow = m.receiveShadow = true; m.geometry = this.shell ||= carve(m.geometry, (o.updateMatrixWorld(true), m.matrixWorld), openings(SUBURB)); m.userData.keep = true; } }); W.put(o); const tex = rooms(); furnish(W, SUBURB, tex); steps(W, tex, [[33, 45, 0, 1], [15, 45, 0, 1], [45, 26.5, 1, 0], [9, 27, -1, 0], [-18, 45, 0, 1], [-34, 45, 0, 1], [-9, 27.5, 1, 0], [-45, 24.5, -1, 0]]); solid(o, (x, y, z) => Math.abs(x) < 80 && Math.abs(z) < 80);
      flat(W, -500, -500, 500, 500, -0.3, lawn());
    },
    populate(h) {
      people(h, { ally: [1.4, 32], dummies: [[-1, -8], [2.4, -20], [-3, -34], [12, 0], [-24, 0]], hostiles: [[54, 6], [50, -8], [-54, 6], [-50, -30], [4, -54], [-30, -54], [30, 54], [-36, 54]], civs: [[8, 34], [-8, 14], [24, 8], [-20, -8], [8, -36], [-46, 20]], sets: [['barrels', 5, -44, 0.3], ['barrels', -40, 5, 0.2], ['pyramid', -4, 46, 0.2], ['barrels', 40, -4, 0]],
        props: [['ball', 2, 26, 0.4], ['ball', -2, 24, 0.4], ['crate', -4, 28, 0.6], ['crate', -3.8, 27, 0.6], ['boom', 4, 3.6], ['boom', -4.4, -4], ['box', 3, 22], ['barrel', 48, 0], ['bigball', 0, -46, 1.1], ['plank', 3.4, 30, 0.3]] });
    },
  },

  // -------------------------------------------------------------- three buildings from the pack, several times, around a crossroads
  town: {
    name: 'Old Town', note: 'School, gas station and TownNET', bytes: 3_880_000, half: 48, spawn: { x: 0, y: 0, z: 26, yaw: 0 }, field: true, indoor: [],
    pads: [{ x: 9.5, y: null, z: 17.5, r: 1.1, vy: 14 }, { x: -9.5, y: null, z: -29, r: 1.1, vy: 14 }, { x: -29, y: null, z: 25, r: 1.1, vy: 14 }, { x: 31, y: null, z: -30, r: 1.1, vy: 14 }],
    edges: [[0, 46], [0, -46], [46, 0], [-46, 0], [40, 42], [-42, 42], [42, -42], [-42, -42], [44, 20], [-44, -20]],
    places: [ // model, x, z, quarter turns
      ['school', -17, -13, 0], ['gas', 16, -11, 2], ['garage', 15.5, 14, 1], ['garage', -16, 14, 3], ['school', 17, -31, 2], ['gas', -16.5, -32, 0], ['garage', 36, -12, 2], ['school', 35, 12, 1], ['gas', 17, 34, 2], ['school', -17, 34, 0], ['garage', -36, -13, 2], ['gas', -36, 13, 1], ['garage', 37, 33, 1], ['garage', -38, 34, 3], ['school', 37, -34, 1], ['gas', -37, -34, 3]],
    layout() {
      const L = builder(), { box, ramp, stairs, label } = L; box(-60, -5, -60, 60, -0.02, 60, 'floor', 'nsewbt');
      for (const s of [-1, 1]) for (const t of [-1, 1]) { const X = [s * 5, s * 7.4].sort((a, b) => a - b), Z = [t * 4.5, t * 6.5].sort((a, b) => a - b), far = 49; L.walks ||= []; L.walks.push([X[0], Math.min(t * 4.5, t * far), X[1], Math.max(t * 4.5, t * far)], [Math.min(s * 7.4, s * far), Z[0], Math.max(s * 7.4, s * far), Z[1]]); }
      const W = 'white', fence = (x0, z0, x1, z1) => box(x0, 0, z0, x1 + (x0 === x1 ? 0.12 : 0), 1.05, z1 + (z0 === z1 ? 0.12 : 0), W);
      fence(-26, -21, -10, -21); fence(10, -20, 26, -20); fence(-26, 23.5, -11, 23.5); fence(11, 24, 25, 24); fence(27, -30, 27, -20); fence(-27, 22, -27, 32); fence(27.5, 18, 27.5, 26); fence(-27, -30, -27, -20);
      for (const [x, z, a, c] of [[-2, 12, 0, 'orange'], [2.5, -10, 0, 'white'], [-2, -22, 0, 'orange'], [12, 1.5, 1, 'white'], [-13, -1, 1, 'orange'], [26, -1.6, 1, 'orange'], [-28, 1.4, 1, 'white'], [1.5, 36, 0, 'white'], [2, -36, 0, 'orange']]) a ? box(x, 0, z - 1.4, x + 0.5, 1, z + 1.4, c) : box(x - 1.4, 0, z, x + 1.4, 1, z + 0.5, c);
      // a scaffold beside the school, and a water tower
      stairs(-28.6, -11, -26.6, -4, 0, 3, 'n', 'white'); box(-28.6, 2.75, -15, -26.6, 3, -11, 'orange'); for (const [x, z] of [[-28.6, -15], [-26.8, -15], [-28.6, -11.2], [-26.8, -11.2]]) box(x, 0, z, x + 0.2, 2.75, z + 0.2, 'orange'); ramp(-26.6, -14.5, -24, -12.5, 3, 3.6, 'e', 'white');
      for (const [x, z] of [[24.2, 3.8 + 24], [27.4, 27.8], [24.2, 31], [27.4, 31]]) box(x, 0, z, x + 0.4, 7, z + 0.4, 'dark'); box(24, 7, 27.6, 28, 7.3, 31.6, 'orange'); box(24.4, 7.3, 28, 27.6, 10.4, 31.2, 'cyan'); box(24.1, 10.4, 27.7, 27.9, 10.7, 31.5, 'white'); label('OLD TOWN', 26, 8.8, 31.21, 's', 0.8); label('OLD TOWN', 24.39, 8.8, 29.6, 'w', 0.8);
      return L;
    },
    async build(W, on) {
      const [T, F] = await Promise.all([kit('town', on, W.maxTex), kit('trees', on, W.maxTex)]), soil = W.soil(F);
      flat(W, -500, -500, 500, 500, -0.4, lawn()); for (const s of [-1, 1]) for (const t of [-1, 1]) { const g = new THREE.PlaneGeometry(65, 65.5, 44, 44).rotateX(-Math.PI / 2).translate(s * 37.5, -0.01, t * 37.25); turf(W, soil, g, (x, z) => patchy(x * 1.3, z * 1.3)); }
      for (let k = -300; k < 300; k += 25) { flat(W, -5, k, 5, k + 25, 0, asphalt()); if (k < -5) flat(W, k - 5, -4.5, k + 20, 4.5, 0, asphalt()); else flat(W, k + 5, -4.5, k + 30, 4.5, 0, asphalt()); }
      const lines = []; for (let z = -120; z < 120; z += 4) if (Math.abs(z + 1) > 7) lines.push([-0.09, z, 0.09, z + 2, '#d9b23c']); for (let x = -120; x < 120; x += 4) if (Math.abs(x + 1) > 8) lines.push([x, -0.09, x + 2, 0.09, '#d9b23c']); for (const s of [-1, 1]) { for (let k = -4.2; k < 4.2; k += 1.1) lines.push([k, s * 4.8, k + 0.6, s * 6.4]); for (let k = -3.8; k < 3.8; k += 1.1) lines.push([s * 5.3, k, s * 7.1, k + 0.6]); } paint(W, lines);
      for (const [x0, z0, x1, z1] of W.layout.walks) { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.15, z1 - z0), W.surface(paving())), P = m.geometry.attributes.position, U = m.geometry.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) + (x0 + x1) / 2, P.getZ(i) + (z0 + z1) / 2); m.position.set((x0 + x1) / 2, 0.065, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; W.put(m); game.phys.staticBox(m.position.x, 0.065, m.position.z, (x1 - x0) / 2, 0.075, (z1 - z0) / 2); }
      for (const [id, x, z, r] of this.places) { const o = T.scene.getObjectByName(id).clone(); o.position.x += x; o.position.z += z; const g = new THREE.Group(); o.position.x -= x; o.position.z -= z; open(o, id); g.add(o); g.position.set(x, id === 'school' ? 0.02 : 0, z); g.rotation.y = r * Math.PI / 2; g.traverse(m => { if (m.isMesh) { m.material = W.share(m.material); m.castShadow = m.receiveShadow = true; m.userData.keep = true; } }); W.put(g); solid(g); } for (const id of ['school', 'gas', 'garage']) furnish(W, HOMES.town.filter(h => h[0] === id), rooms(), id === 'school' ? 0.02 : 0);
      const R = seeded(77), free = (x, z, r = 2.2) => Math.abs(x) > 8.6 && Math.abs(z) > 7.8 && !this.places.some(([, a, b]) => Math.abs(a - x) < 7.6 + r && Math.abs(b - z) < 7.4 + r * 0.6), big = [], small = [], grass = [];
      for (let i = 0; i < 900 && big.length + small.length < 44; i++) { const x = (R() - 0.5) * 92, z = (R() - 0.5) * 92; if (!free(x, z, 0.6) || [...big, ...small].some(t => Math.hypot(t[0] - x, t[2] - z) < 4)) continue; if (Math.abs(x - 26) < 4 && Math.abs(z - 29) < 4 || Math.abs(x + 27) < 4 && z > -17 && z < -2) continue; (R() < 0.45 ? big : small).push([x, -0.05, z, 3.6 + R() * 1.6, R() * 6.28]); }
      for (const t of [...big, ...small]) game.phys.staticRod(t[0], 2, t[2], 2.2, 0.045 * t[3]);
      for (let i = 0; i < 60; i++) { const a = R() * 6.28, d = 60 + R() * 60, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < 8 || Math.abs(z) < 8) continue; (i % 2 ? big : small).push([x, -0.05, z, 4 + R() * 3, R() * 6.28]); }
      for (let i = 0; i < 1500 && grass.length < 620; i++) { const x = (R() - 0.5) * 98, z = (R() - 0.5) * 98; if (free(x, z, -1)) grass.push([x, -0.02, z, 1 + R() * 0.9, R() * 6.28]); }
      W.leafy(F); scatter(W, F.scene.getObjectByName('big'), big, { sway: 1 }); scatter(W, F.scene.getObjectByName('small'), small, { sway: 1 }); scatter(W, F.scene.getObjectByName('grassA'), grass, { cast: false, sway: 1 });
    },
    populate(h) {
      people(h, { ally: [1.2, 22.5], dummies: [[-1.5, 4], [3, -14], [-3, -28], [20, 0], [-22, 0]], hostiles: [[30, -22, 1], [38, -4, 1], [-34, -4, 2], [-31, -24, 2], [24, -24, 0], [-30, 40, 2], [31, 42, 1]], civs: [[6, 12], [-6, -10], [10, 6], [-24, 7], [6, -38]], sets: [['barrels', 9.5, -4, 0.2], ['pyramid', -3, 40, 0.3], ['barrels', -10, 28, 0.6], ['dominoes', 3, 32, 0]],
        props: [['ball', 2, 17, 0.4], ['ball', -2, 16, 0.4], ['crate', -4, 20, 0.6], ['crate', -4, 21.2, 0.6], ['crate', 9.4, 10, 0.6], ['boom', 9.5, -14], ['boom', 9, -9], ['barrel', -9, 6.8], ['box', 3.2, 14], ['bigball', 0, -42, 1.1], ['plank', 4, 24, 0.3]] });
    },
  },

  // -------------------------------------------------------------- hills, a pond and a lot of trees
  forest: {
    name: 'Forest', note: 'Hills, a pond and lots of trees', bytes: 3_880_000, half: 54, spawn: { x: 0, y: 3, z: 34, yaw: 0 }, field: true, indoor: [], uneven: true,
    pads: [{ x: 17, y: null, z: 19, r: 1.1, vy: 16 }, { x: -27, y: null, z: -21, r: 1.1, vy: 16 }],
    edges: [[0, 50], [0, -50], [50, 0], [-50, 0], [44, 44], [-44, 44], [44, -44], [-44, -44], [48, 22], [-48, -22]],
    pond: [-15, 4, 11.5], flats: [[0, 34, 6], [19, -17, 11], [-26, 28, 8], [0, -36, 9]],
    /** Height of the ground. */
    h(x, z) {
      const n = Math.sin(x * 0.071 + 1.3) * Math.cos(z * 0.083 - 0.4) * 1.7 + Math.sin(x * 0.153 - z * 0.117 + 2) * 0.75 + Math.cos(x * 0.29 + z * 0.23) * 0.22 + Math.sin(z * 0.41 - x * 0.37) * 0.12; let y = n + 1.2;
      for (const [a, b, r] of this.flats) { const k = smoothstep(Math.hypot(x - a, z - b), r * 0.75, r * 1.7); y = y * k + 1.2 * (1 - k); }
      const [px, pz, pr] = this.pond, d = Math.hypot(x - px, (z - pz) * 1.15) / pr; y = y * smoothstep(d, 1.12, 1.9) + (0.35 - 1.6 * (1 - smoothstep(d, 0.35, 1.08))) * (1 - smoothstep(d, 1.12, 1.9));
      const e = Math.max(Math.abs(x), Math.abs(z)); return y + smoothstep(e, 50, 84) * (9 + Math.sin(x * 0.09) * 2 + Math.cos(z * 0.08) * 2);
    },
    layout() {
      const L = builder(), { box, ramp, stairs, label } = L, y = 1.2;
      // lookout tower
      for (const [x, z] of [[-3, -39], [2.6, -39], [-3, -33.4], [2.6, -33.4]]) box(x, y - 1, z, x + 0.4, y + 5, z + 0.4, 'dark'); box(-3.4, y + 5, -39.4, 3.4, y + 5.25, -32.6, 'orange'); for (const [a, b, c, d] of [[-3.4, -39.4, 3.4, -39.15], [-3.4, -39.4, -3.15, -32.6], [3.15, -39.4, 3.4, -34.8], [-3.4, -32.85, 3.4, -32.6]]) box(a, y + 5.25, b, c, y + 6.15, d, 'white'); stairs(3.4, -34.8, 5.2, -25, y, y + 5.25, 'n', 'white'); box(3.4, y + 5, -36.8, 5.2, y + 5.25, -34.8, 'orange'); label('FOREST', 0, y + 5.7, -32.59, 's', 0.5, '#2b313a');
      // jetty into the pond
      box(-8.5, 0.1, 3.2, -1.2, 0.55, 4.8, 'white'); 
      for (const [x, z, a, c] of [[14, -8, 0, 'orange'], [24, -25, 1, 'cyan'], [-4, 24, 0, 'orange'], [6, 6, 1, 'white'], [-30, 24, 1, 'orange'], [-22, 32, 0, 'cyan']]) { const h = this.h(x, z); a ? box(x, h - 1, z - 1.5, x + 0.5, h + 1.05, z + 1.5, c) : box(x - 1.5, h - 1, z, x + 1.5, h + 1.05, z + 0.5, c); }
      return L;
    },
    async build(W, on) {
      const [F, T] = await Promise.all([kit('trees', on, W.maxTex), kit('town', on, W.maxTex)]), soil = W.soil(F), H = 150, n = 150, g = new THREE.PlaneGeometry(H * 2, H * 2, n, n).rotateX(-Math.PI / 2), P = g.attributes.position;
      const bend = v => Math.sign(v) * (Math.abs(v) < 0.75 ? Math.abs(v) / 0.75 * 66 : 66 + (Math.abs(v) - 0.75) / 0.25 * 84);   // fine squares where you can walk, coarse ones far away
      for (let i = 0; i < P.count; i++) { const x = bend(P.getX(i) / H), z = bend(P.getZ(i) / H), y = this.h(x, z); P.setXYZ(i, x, y, z); }
      g.computeVertexNormals(); const land = turf(W, soil, g, (x, z, y) => (y < 0.45 ? 0 : patchy(x, z) * clamp((y - 0.45) * 4, 0, 1))); land.castShadow = true; solid(land, (x, y, z) => Math.abs(x) < 64 && Math.abs(z) < 64);
      const [px, pz, pr] = this.pond, water = new THREE.Mesh(new THREE.CircleGeometry(pr * 1.13, 48).rotateX(-Math.PI / 2).scale(1, 1, 1 / 1.15), W.water(F)); water.position.set(px, 0.22, pz); W.put(water);
      const B = [['gas', 19, -19, 3, 1.2]]; for (const [id, x, z, r, y] of B) { const o = new THREE.Group(), body = T.scene.getObjectByName(id).clone(); open(body, id); o.add(body); o.position.set(x, y, z); o.rotation.y = r * Math.PI / 2; o.traverse(m => { if (m.isMesh) { m.material = W.share(m.material); m.castShadow = m.receiveShadow = true; m.userData.keep = true; } }); W.put(o); solid(o); } furnish(W, HOMES.forest, rooms(), 1.2);
      const R = seeded(4242), big = [], small = [], grass = [], tuft = [], [sx, sz] = [0, 34], clear = (x, z) => Math.hypot(x - sx, z - sz) < 6 || Math.hypot(x - px, z - pz) < pr * 1.15 || Math.hypot(x - 19, z + 18) < 9.5 || Math.hypot(x - 1, z + 34) < 8 || Math.hypot(x - 4.3, z + 28) < 3.5 || Math.abs(x + Math.sin(z * 0.12) * 5) < 2.2 || this.pads.some(p => Math.hypot(x - p.x, z - p.z) < 5);
      for (let i = 0; i < 4000 && big.length + small.length < 120; i++) { const x = (R() - 0.5) * 112, z = (R() - 0.5) * 112; if (clear(x, z) || [...big, ...small].some(t => Math.hypot(t[0] - x, t[2] - z) < 3.6)) continue; (R() < 0.42 ? big : small).push([x, this.h(x, z) - 0.12, z, 4.6 + R() * 3.2, R() * 6.28, new THREE.Color().setHSL(0.1 + R() * 0.04, 0.25, 0.42 + R() * 0.16).lerp(new THREE.Color('#fff'), 0.45)]); }
      for (const t of [...big, ...small]) game.phys.staticRod(t[0], t[1] + 2, t[2], 2.4, 0.045 * t[3]);
      for (let i = 0; i < 150; i++) { const a = R() * 6.28, d = 72 + R() * 62, x = Math.cos(a) * d, z = Math.sin(a) * d; (i % 4 ? small : big).push([x, this.h(x, z) - 0.2, z, 6 + R() * 5, R() * 6.28, new THREE.Color('#dfe6d8')]); }
      for (let i = 0; i < 6000 && grass.length < 1500; i++) { const x = (R() - 0.5) * 116, z = (R() - 0.5) * 116; if (Math.hypot(x - px, z - pz) < pr * 0.9 || Math.sin(x * 0.23) * Math.cos(z * 0.19) < -0.35 || Math.hypot(x - 19, z + 18) < 6.5) continue; (grass.length % 3 ? grass : tuft).push([x, this.h(x, z) - 0.02, z, 1.1 + R() * 1.3, R() * 6.28]); if (grass.length % 3 === 0) grass.push(tuft[tuft.length - 1]); }
      W.leafy(F); scatter(W, F.scene.getObjectByName('big'), big, { sway: 1 }); scatter(W, F.scene.getObjectByName('small'), small, { sway: 1 }); scatter(W, F.scene.getObjectByName('grassA'), grass, { cast: false, sway: 1, cell: 20 }); scatter(W, F.scene.getObjectByName('grassB'), tuft, { cast: false, sway: 1, cell: 20 });
      // boulders
      const stone = W.surface(canvasTex('stone!', 256, speck('#8b8a84', ['rgba(60,60,56,.3)', 'rgba(170,168,160,.35)', 'rgba(90,104,70,.25)'], 7000, 5), 0.6)); for (let i = 0; i < 26; i++) {
        let x, z, k = 0; do { x = (R() - 0.5) * 100; z = (R() - 0.5) * 100; } while (k++ < 30 && (clear(x, z) || big.some(t => Math.hypot(t[0] - x, t[2] - z) < 2.4))); const s = 0.7 + R() * R() * 2.2, b = new THREE.IcosahedronGeometry(s, 2), p = b.attributes.position, sq = [1 + R() * 0.5, 0.62 + R() * 0.3, 1 + R() * 0.4], ph = R() * 9; for (let j = 0; j < p.count; j++) { _p.fromBufferAttribute(p, j); const w = 1 + 0.2 * Math.sin(_p.x * 2.3 / s + ph) * Math.cos(_p.y * 2.9 / s + ph) + 0.1 * Math.sin(_p.z * 5 / s + ph * 2); p.setXYZ(j, _p.x * w * sq[0], _p.y * w * sq[1], _p.z * w * sq[2]); } const u = b.attributes.uv; for (let j = 0; j < p.count; j++) u.setXY(j, p.getX(j) + p.getY(j) * 0.5, p.getZ(j) + p.getY(j)); b.computeVertexNormals(); b.rotateY(R() * 6); b.translate(x, this.h(x, z) + s * 0.12, z); const m = new THREE.Mesh(b, stone); m.castShadow = m.receiveShadow = true; W.put(m); game.phys.staticHull(p.array);
      }
    },
    populate(h) {
      people(h, { ally: [1.4, 30.5], dummies: [[-2, 18], [3, 8], [-1, -4], [5, -14]], hostiles: [[19, -9, 0, 12], [27, -17, 1, 12], [-2, -44, 0, 12], [6, -40, 0, 12], [-36, -8, 2, 12], [-40, 14, 2, 12], [36, 12, 1, 12], [-10, -30, 0, 12]], civs: [[8, 26], [-24, 22], [12, 0], [-30, -30]], sets: [['barrels', 27, -11, 0.2], ['pyramid', -24, 27, 0.3], ['barrels', 9, -34, 0.4]],
        props: [['ball', 2, 27, 0.5], ['ball', -2, 26, 0.5], ['bigball', -6, 36, 1.2], ['crate', 4, 31, 0.6], ['crate', 4.2, 32.2, 0.6], ['boom', 24, -8], ['boom', -6, -36], ['barrel', -20, 30], ['box', -3, 31], ['plank', 5, 28, 0.4]] });
    },
    tick(W, dt) { wind.value += dt; const w = W.waterMat?.normalMap; if (w) { w.offset.x += dt * 0.012; w.offset.y += dt * 0.008; } },
  },
};
MAPS.town.tick = (W, dt) => { wind.value += dt; };
for (const id in MAPS) MAPS[id].id = id;
const HOMES = { city: SUBURB, town: MAPS.town.places.map(([id, x, z, r]) => [id, r, x, z]), forest: [['gas', 3, 19, -19]] }, opened = {};
for (const id in HOMES) MAPS[id].doors = doors(HOMES[id]); MAPS.city.indoor = indoors(SUBURB); MAPS.town.indoor = indoors(HOMES.town); MAPS.forest.indoor = indoors(HOMES.forest, 1.2);
/** Cut the doors and windows of one of the three town buildings, once for all its copies. */
function open(o, kind) { o.updateMatrixWorld(true); const inv = new THREE.Matrix4(); o.traverse(m => { if (!m.isMesh) return; const k = kind + m.name; m.geometry = opened[k] ||= carve(m.geometry, inv.identity().multiply(m.matrixWorld), shellCuts(kind)); }); }
/** Somebody is home in some of them. */
function residents({ N, ground, q }, list, every, y = 0) { insideSpots(list).forEach((p, n) => { if (p.k || p.i % every) return; const pos = ground(p.x, p.z, p.top + y), t = (p.i / every) % 3 | 0, yaw = rand(6.28), zone = { x0: p.x - 4, z0: p.z - 4, x1: p.x + 4, z1: p.z + 4 }; void n; if (t === 1) N.spawn('fight', pos, yaw, { ...q, set: { home: { pos, yaw, zone, wait: 24 }, zone } }); else N.spawn(t ? 'dummy' : 'bob', pos, yaw, q); }); }
for (const [id, every, y] of [['city', 4, 0], ['town', 4, 0], ['forest', 1, 1.2]]) { const was = MAPS[id].populate; MAPS[id].populate = function (h) { was.call(this, h); residents(h, HOMES[id], every, y); }; }

/** Fine grain over the city's soft texture, so walls and roads stay crisp up close. */
function detail(m) {
  if (m.userData.detail) return; m.userData.detail = true; m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = 'varying vec3 vWp;\nfloat h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\nfloat n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y), mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float d = distance(vWp, cameraPosition), k = 1.0 - smoothstep(8.0, 30.0, d); float q = n3(vWp * 9.0) * 0.5 + n3(vWp * 34.0) * 0.5 * (1.0 - smoothstep(4.0, 12.0, d)) + 0.25 * smoothstep(4.0, 12.0, d); diffuseColor.rgb *= 1.0 + (q - 0.5) * 0.42 * k; }');
  }; m.customProgramCacheKey = () => 'citydetail';
}
