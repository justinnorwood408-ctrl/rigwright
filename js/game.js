import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CATS, NEEDED, NAMES, PARTS, VERSIONS, versionId, JOBS, ROOM, GAMES, part, resolve, clash, measure, cost, watts, SHOWN } from './data.js';
import * as K from './models.js';
import { onReal, real as isReal, CREDITS, CREDITS_CC0, load as fetchReal } from './real.js';
import * as scr from './screen.js';
import { audio, sfx, fanHum } from './sound.js';
import * as os from './os.js';

const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(r => setTimeout(r, ms));
function el(tag, o = {}, ...kids) { const e = document.createElement(tag); for (const [k, v] of Object.entries(o)) k in e && k !== 'style' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(k => k != null && k !== false)); return e; }
const btn = (t, fn, main) => el('button', { textContent: t, onclick: fn, className: main ? 'main' : '' });

/* Saved game */
const KEY = 'rigwright.v1', fresh = () => ({ mode: 'title', job: 0, parts: {}, done: {}, paste: 0, light: { hue: 28, mode: 'wave' }, bank: 0, stars: {}, look: {}, owned: {}, room: { wall: 'grey', bench: 'walnut', mat: 'slate' }, sound: true, quality: 'auto', tab: 'case', v: 2 });
let S = fresh(), hist = [], held = null, on = null, busy = false, squeeze = false;
const load = d => { if (d && d.parts) { const f = fresh(); S = { ...f, ...d, light: { ...f.light, ...d.light }, room: { ...f.room, ...d.room } }; for (const c in S.parts) if (!PARTS[c] || !part(c, S.parts[c])) delete S.parts[c]; delete S.pc; if (!JOBS[S.job]) S.job = 0; if (d.v !== 2) { S.v = 2; if (S.room.wall === 'petrol') S.room.wall = 'grey'; if (S.parts.case) S.done['st-panel'] = 1; if (S.parts.cpu) S.done['st-open'] = 1; if (S.parts.cooler) S.done['st-shut'] = 1; if (S.parts.gpu) S.done['st-cover'] = 1; } } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } };
const sel = () => resolve(S.parts), dim = () => sel().case && K.caseDim(sel().case);

/* Renderer and light */
let R, scene, cam, ctl, comp, bloom, ao, W3, rig = new THREE.Group(), inst = {}, extra = {}, pins = [], sunL, inner = [], tex, ghost, tool, blob, stir = 40, quality = 2;
function setup() {
  R = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' }); R.toneMapping = THREE.AgXToneMapping; R.toneMappingExposure = 1.42; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  scene = new THREE.Scene(); scene.background = new THREE.Color('#4a4b49'); cam = new THREE.PerspectiveCamera(32, 1, .3, 80);
  // Softbox studio, only seen in reflections
  const st = new THREE.Scene(), pan = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); st.add(m); };
  st.add(new THREE.Mesh(new THREE.BoxGeometry(24, 14, 24), new THREE.MeshBasicMaterial({ color: '#3f4244', side: THREE.BackSide }))); pan(9, 3, 3, 6.5, 2, '#fff2dc', 7); pan(2, 7, -10, 1, 3, '#a9e2ea', 4); pan(2.5, 8, 10, 2, 5, '#ffe2b6', 5); pan(7, 1.4, 0, 3, 11, '#ffffff', 5); pan(24, 24, 0, -6.9, 0, '#4a2f1d', 1);
  const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(st, .03).texture; scene.environmentIntensity = .8;
  sunL = new THREE.SpotLight('#fff1dd', 900, 40, .62, .7, 2); sunL.position.set(5.5, 11.5, 10.5); sunL.target.position.set(-.6, 1.6, 0); sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048); sunL.shadow.camera.near = 5; sunL.shadow.camera.far = 30; sunL.shadow.bias = -.0004; sunL.shadow.normalBias = .02; sunL.shadow.radius = 5; scene.add(sunL, sunL.target);
  const fill = new THREE.DirectionalLight('#cfe0ee', .45); fill.position.set(-9, 5, 8); scene.add(fill); const work = new THREE.DirectionalLight('#fff', .9); work.position.set(1.5, 4, 12); work.target.position.set(0, 2.4, 0); scene.add(work, work.target); const lamp = new THREE.PointLight('#ffc48a', 22, 14, 2); lamp.position.set(-5.6, 3.9, .8); scene.add(lamp);
  inner = [V(-.8, 3.6, 1.5), V(1.4, 1.4, 1.2)].map(p => { const l = new THREE.PointLight('#fff', 0, 9, 1.8); l.position.copy(p); scene.add(l); return l; });
  tex = new THREE.CanvasTexture(scr.cv); tex.colorSpace = THREE.SRGBColorSpace; W3 = K.room(tex); scene.add(W3.g, rig); paintRoom(); tool = K.driver(); tool.visible = false; scene.add(tool); fetchReal('driver').then(g => { if (g) { tool.clear(); tool.add(g.scene); } }); blob = K.pasteBlob(); blob.visible = false; rig.add(blob);
  ctl = new OrbitControls(cam, $('gl')); Object.assign(ctl, { enableDamping: !calm, dampingFactor: .09, enablePan: false, minDistance: 2.2, maxDistance: 26, maxPolarAngle: 1.52, minPolarAngle: .35, minAzimuthAngle: -1.25, maxAzimuthAngle: 1.25 }); ctl.addEventListener('start', () => { camTw = null; });
  comp = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); comp.addPass(new RenderPass(scene, cam)); ao = new GTAOPass(scene, cam, 4, 4); ao.updateGtaoMaterial({ radius: .32, distanceExponent: 1.4, thickness: .6, scale: 1.15, samples: 12, distanceFallOff: 1, screenSpaceRadius: false }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 }); const cache = new Map(); ao.overrideVisibility = () => scene.traverse(o => { cache.set(o, o.visible); if (o.isMesh && (o.material.transparent || o.material.alphaTest > 0)) o.visible = false; }); ao.restoreVisibility = () => { cache.forEach((v, o) => { o.visible = v; }); cache.clear(); }; comp.addPass(ao); bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .16, .5, 1.1); comp.addPass(bloom); comp.addPass(new OutputPass());
  new ResizeObserver(size).observe($('stage')); size();
}
function size() { const b = $('stage'), w = Math.max(b.clientWidth, 50), h = Math.max(b.clientHeight, 50), q = S.quality === 'low' ? 0 : S.quality === 'high' ? 2 : quality, pr = Math.min(devicePixelRatio || 1, [.8, 1, 2][q]); bloom.enabled = q > 0; ao.enabled = q > 1; R.setPixelRatio(pr); R.setSize(w, h, false); comp.setPixelRatio(pr); comp.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); if (last) look(last, 0); }
function paintRoom() { const f = k => ROOM[k].find(o => o.id === S.room[k]) || ROOM[k][0]; const w = f('wall'); W3.wallM.color.set(w.c); W3.plainM.color.set(w.c).multiplyScalar(.8); const b = f('bench'); W3.benchM.color.set(b.c).multiplyScalar(b.b || 1); W3.matM.color.set(f('mat').c); }

/* Tweens and camera */
const tw = new Set(); let camTw, last;
const ease = u => u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2, back = u => 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2;
const tween = (d, f, e = ease) => new Promise(r => tw.add({ t: 0, d: calm ? Math.min(d, .15) : d, f, e, r }));
const tall = () => cam.aspect < 1.15, stagePos = () => tall() ? V(-.1, 1.7, 4.1) : V(-4.2, 1.75, 2.3), stageK = () => tall() ? .72 : 1;
function frame(n) {
  const t = tall(), c = K.spots(sel()).cpu;
  return { build: t ? { t: [0, 1.35, 1], w: 5.7, h: 8.4, d: [.2, .3, 1] } : { t: [-1.25, 2.35, .6], w: 10.6, h: 7, d: [.26, .24, 1] }, face: { t: [0, 2.6, .8], w: 5.6, h: 6.2, d: [.02, .06, 1] }, inside: { t: [-.5, 2.8, .5], w: 3.5, h: 3.7, d: [.45, .32, 1] }, front: { t: [.6, 2.5, .8], w: 6.6, h: 6.4, d: [1.6, .45, 1] }, power: t ? { t: [2.6, 3.4, .2], w: 10, h: 8, d: [.02, .14, 1] } : { t: [2.7, 2.7, .1], w: 12.4, h: 6.6, d: [.05, .15, 1] }, rear: { t: [-2.1, 1.35, .8], w: 5, h: 5.4, d: [-1, .26, .42] }, cpu: { t: [c.x, c.y - (t ? .55 : .15), c.z], w: 2.6, h: 2.3, d: [.25, .3, 1] }, title: t ? { t: [.3, .9, .6], w: 6.6, h: 10.5, d: [.42, .16, 1] } : { t: [-2.6, 2.6, .4], w: 13, h: 6.7, d: [.36, .13, 1] } }[n];
}
function look(n, d = .9) { last = n; const f = frame(n), k = 2 * Math.tan(cam.fov * Math.PI / 360), dist = Math.max(f.h / k, f.w / k / cam.aspect) + .8, T = V(...f.t), P = T.clone().addScaledVector(V(...f.d).normalize(), dist); if (!d) { ctl.target.copy(T); cam.position.copy(P); ctl.update(); return; } const a = ctl.target.clone(), b = cam.position.clone(), me = camTw = {}; tween(d, u => { if (camTw !== me) return; ctl.target.lerpVectors(a, T, u); cam.position.lerpVectors(b, P, u); }).then(() => { if (camTw === me) camTw = null; }); }
const VIEWS = ['build', 'face', 'inside', 'front', 'rear']; let vi = 0;

/* The hands-on steps for the parts that are in: st = by hand, sc = screw, cb = cable */
function tasks() {
  const s = sel(), sp = K.spots(s), L = [], o = (v, x, y, z) => V(v.x + x, v.y + y, v.z + z), b = sp.board, D = S.done; if (!s.case) return L; const d = K.caseDim(s.case), R = (y, z, x = -2.2) => V(x, y, z), bh = s.board && K.boardDim(s.board).h, Y = K.layout(s.board, s.cooler), real = s.board?.socket === 'AN4', PS = isReal(s.psu) ? s.psu : { ac: [.52, 1.2], sw: [.52, .82] }, PQ = (y, z) => d.rear ? [.5 + z - .12, .06 - .72 * (y - .1)] : [y, z], add = (id, label, at, why, back) => L.push({ id, label, at, why, back });
  add('st-panel', 'Glass side panel off', V(d.xb, d.H - .45, d.zd), 'Two thumbscrews at the back, then it lifts away'); if (!D['st-panel']) return L;
  if (s.board) { K.screwSpots(s.board).forEach(([x, y], i) => add('sc-b' + i, 'Motherboard screw', o(b, x, y, .02))); add('st-open', 'Lift the socket lever', o(b, ...Y.lever, .15), real ? 'Frees the pins so the processor can drop in' : 'Opens the metal plate over the socket'); if (s.cpu) add('st-shut', 'Close the socket lever', o(b, Y.lever[0], Y.lever[1] + .2, .5), real ? 'Grips the processor’s pins' : 'Clamps the processor down'); }
  if (s.cooler) Y.coolScrew.forEach(([x, y], i) => add('sc-c' + i, 'Cooler mounting screw', o(b, Y.cpu[0] + x, Y.cpu[1] + y, Y.coolZ))); if (s.ram) add('st-ram', 'Press the memory in', o(b, Y.ram[0] + .2, -.2, .5), 'Push until both ends click'); if (s.storage?.kind === 'm2') add('sc-m', 'Drive screw', o(b, Y.m2[0] + .41, Y.m2[1], Y.m2[2] + .02));
  if (s.board) add('st-cover', 'Slot covers off', V(d.xb + .1, d.top - 1.92, 1.32), 'Clears the two slots the graphics card uses'); if (s.gpu) for (const i of [0, 1]) add('sc-g' + i, 'Graphics bracket screw', V(d.xb + .07, sp.gpu.y - .02 - i * .2, 1.33));
  if (s.psu) [[.2, .2], [.2, 1.54], [.92, .2], [.92, 1.54]].forEach(([y, z], i) => add('sc-p' + i, 'Power supply screw', R(...PQ(y, z), d.rear ? -2.17 : -2.18), '', 1));
  if (s.cooler && s.board) add('cb-cool', 'Cooler fan lead', o(b, ...Y.fan, .15), 'Tells the board the processor is being cooled');
  if (s.psu && s.board) { add('cb-atx', '24-pin board power', o(b, ...Y.atx, .25), 'Main power for the motherboard'); add('cb-eps', 'Processor power', o(b, ...Y.eps, .25), 'Separate feed for the processor'); if (s.gpu) { const g = K.gpuPlug(s.gpu); add('cb-gpu', 'Graphics power', o(sp.gpu, g[0], g[1], g[2] + .1), 'The slot alone cannot feed the card'); } if (s.storage && s.storage.kind !== 'm2') add('cb-sata', 'Drive power and data', o(sp.storage, 0, s.storage.kind === 'hdd' ? -.76 : -.52, .1), 'Without it there is nothing to start from'); }
  if (s.board) { add('cb-fp', 'Power button wires', o(b, 2.17, -bh + .08, .15), 'Tiny plugs, bottom right corner of the board'); add('cb-usb', 'Front USB ports', o(b, Y.usb || 1.78, -bh + .09, .18), 'The wide blue header'); if (s.fans) add('cb-fan', 'Case fan lead', o(b, 1.3, -bh + .16, .12), 'Lets the board spin the case fans'); }
  if (s.gpu) add('cb-hdmi', 'Monitor cable', R(sp.gpu.y - .06, sp.gpu.z + .24), 'Goes in the graphics card, not the motherboard', 1); if (s.psu) { add('cb-ac', 'Wall lead', R(...PQ(PS.ac[0] + .1, PS.ac[1] + .12)), 'Mains power into the supply', 1); if (D['cb-ac']) add('st-switch', 'Switch at the back', R(...PQ(PS.sw[0] + .1, PS.sw[1] + .12), d.rear ? -2.19 : -2.12), 'I is on, O is off', 1); }
  if (ready(s) && L.every(t => D[t.id])) add('st-close', 'Glass side panel on', V(d.xb, d.H - .45, d.zd), 'Slide it home and tighten the thumbscrews'); return L;
}
// What to do next, one kind of step at a time
const STEPS = [
  [/^st-panel/, 'First, take the glass side panel off.', 'Take it off'], [/^sc-b/, 'Screw the motherboard to the case.', 'Drive them all'], [/^st-open/, 'Lift the lever to open the processor socket.', 'Lift the lever', 'cpu'], [/^st-shut/, 'The processor just drops in, no pushing. Now close the lever over it.', 'Close the lever'],
  [/^sc-c/, 'Tighten the cooler, one side then the other.', 'Tighten both'], [/^st-ram/, 'Press the memory down until it clicks at both ends.', 'Press it in'], [/^sc-m/, 'The drive sits at an angle until its screw holds it flat.', 'Screw it down'], [/^st-cover/, 'Take off the two slot covers where the graphics card will go.', 'Remove them', 'gpu'], [/^sc-g/, 'Screw the graphics card’s bracket to the case.', 'Drive both'], [/^sc-p/, 'Round the back: four screws hold the power supply.', 'Drive all four'],
  [/^cb-(?!hdmi|ac)/, 'Now the cables inside. Press each green square.', 'Plug them all in', 'none'], [/^(cb-hdmi|cb-ac|st-switch)/, 'Round the back: monitor cable, wall lead, then the switch.', 'Connect the back', 'none'],
];
function step() { const s = sel(), miss = NEEDED.find(k => !s[k]), T = tasks().filter(t => !S.done[t.id]); for (const [re, h, b, when] of STEPS) { if (when && when !== 'none' && when !== miss && when !== S.tab || when === 'none' && miss) continue; const l = T.filter(t => re.test(t.id)); if (l.length) return { re, h, b, l }; } return null; }

function cableFor(id) {
  const s = sel(), sp = K.spots(s), b = sp.board, q = (x, y, z) => [b.x + x, b.y + y, b.z + z], hole = y => [.72, y, .02], P = (y, z) => [-.58, y, z], real = isReal(s.cooler), Y = K.layout(s.board, s.cooler), [ax, ay] = Y.atx, [fx, fy] = Y.fan, rear = s.case?.rear, ux = Y.usb || 1.78, up = (x, y, X0 = x) => [[X0, rear ? .56 : 1.1, .05], [X0, rear ? .6 : 1.2, .3], [x, b.y + y - .08, .42], [x, b.y + y, .28]], bh = s.board && K.boardDim(s.board).h, blk = '#1a1b1d';
  if (id === 'cb-fp') return K.cable([up(b.x + 2.17, -bh + .08, .9)], { n: 5, r: .011, c: blk, c2: '#b33a2c', plug: { s: [.19, .11, .1], at: q(2.17, -bh + .08, .14) } });
  if (id === 'cb-usb') return K.cable([up(b.x + ux, -bh + .1, rear ? -.2 : .3)], { n: 2, r: .036, c: blk, plug: { s: [.31, .13, .16], at: q(ux, -bh + .09, .18), c: '#1f55aa' } });
  if (id === 'cb-fan') return K.cable([up(b.x + 1.3, -bh + .16, -.2)], { n: 4, r: .012, c: blk, plug: { s: [.15, .07, .1], at: q(1.3, -bh + .16, .12) } });
  if (id === 'cb-ac') { let [ay2, az2] = isReal(s.psu) ? [s.psu.ac[0] + .1, s.psu.ac[1] + .12] : [.5, 1.32]; if (rear) [ay2, az2] = [.38 + az2, .06 - .72 * (ay2 - .1)]; return K.cable([[[-2.14, ay2, az2], [-2.75, ay2 - .02, az2 + .02], [-3.2, .06, 1.1], [-3.5, -.06, -.6], [-3.2, -.04, -2.3]]], { n: 1, r: .055, c: blk, plug: { s: rear ? [.36, .3, .2] : [.36, .24, .36], at: [-2.32, ay2, az2] } }); }
  if (id === 'cb-hdmi') { const y = sp.gpu.y - .06, z = sp.gpu.z + .24; return K.cable([[[-2.14, y, z], [-2.8, y - .05, z], [-3.05, 1, z - .4], [-2.9, .1, -1.2], [-2, -.08, -1.7], [2, -.08, -1.6], [5.6, -.08, -1.2]]], { n: 1, r: .042, c: blk, plug: { s: [.34, .1, .22], at: [-2.32, y, z] } }); }
  if (id === 'cb-atx') return K.cable([...rear ? [] : [[P(.55, .8), [-.1, .52, .82], [.45, .7, .5], [.72, 1.2, .02]]], [hole(2.75), [.74, 2.8, .42], q(ax + .26, ay, .5), q(ax, ay, .24)]], { n: 12, rows: 2, r: .027, c: rear ? '#e9eae8' : '#1c1d1f', plug: { v: 1, s: [.13, .53, .17], at: q(ax, ay, .2) } });
  if (id === 'cb-eps') return K.cable([[[b.x + .33, b.y + .14, .02], [b.x + .36, b.y + .2, .3], q(.45, .1, .44), q(.52, -.06, .3)]], { n: 8, rows: 2, r: .022, c: rear ? '#e9eae8' : '#1c1d1f', plug: { s: [.24, .11, .2], at: q(.52, -.06, .2) } });
  if (id === 'cb-gpu') { const g = K.gpuPlug(s.gpu), x = sp.gpu.x + g[0], y = sp.gpu.y + g[1], z = sp.gpu.z + g[2]; return K.cable([...rear ? [] : [[P(.3, 1.1), [0, .3, 1.15], [.5, .45, .6], [.72, 1.0, .02]]], [hole(y - .75), [.78, y - .7, .7], [x + .25, y - .42, z + .3], [x + .04, y - .1, z + .34], [x, y, z + .08]]], { n: 8, rows: 2, r: .026, c: rear ? '#e9eae8' : '#1c1d1f', plug: { s: [.32, .13, .2], at: [x, y, z + .04] } }); }
  if (id === 'cb-sata') { const v = sp.storage, y = v.y - (s.storage.kind === 'hdd' ? .74 : .5); return K.cable([...rear ? [] : [[P(.7, .5), [-.2, .72, .5], [.3, .9, .3], [.62, 1.25, .02]]], [[v.x - .3, y - .75, .02], [v.x - .2, y - .7, .22], [v.x, y - .25, .24], [v.x, y, v.z + .06]]], { n: 5, r: .024, c: '#1b1d1f', c2: '#a3281f', plug: { s: [.42, .13, .08], at: [v.x, y - .06, v.z + .06], c: '#22272a' } }); }
  return K.cable([[s.cooler.kind === 'aio' && !real ? q(Y.cpu[0] + .16, Y.cpu[1] + .27, .38) : q(Y.cpu[0] + .18, -.55, real ? .44 : .6), q(fx - .18, fy - .26, .5), q(fx - .04, fy - .08, .36), q(fx, fy, .12)]], { n: 4, r: .012, c: '#1b1d1f', c2: '#ffc43d', plug: { s: [.13, .07, .08], at: q(fx, fy, .13), c: '#e8e6df' } });
}

/* Keep the 3D scene in step with the saved state */
function drop(o) { o?.removeFromParent(); o?.traverse?.(m => { if (m.isMesh && !m.userData.live) m.geometry?.dispose?.(); }); }
let caseId;
// A real model has just arrived: swap it in for the drawn one as soon as nothing is moving
onReal(function f(name) { const s = sel(); const mine = p => p && (p.glb === name || p.extra === name); if (!Object.values(s).some(mine)) return; if (busy || held || doorBusy) return setTimeout(f, 250, name); for (const c in inst) if (mine(s[c])) { inst[c].obj.removeFromParent(); delete inst[c]; } if (mine(s.board)) { inst.ram?.obj.removeFromParent(); delete inst.ram; } for (const k in extra) { extra[k].removeFromParent(); delete extra[k]; } sync(); if (S.mode !== 'title') ui(); });
function sync(hide) {
  const s = sel(), sp = K.spots(s), cid = s.case?.id; if (cid !== caseId) { for (const c in inst) { inst[c].obj.removeFromParent(); delete inst[c]; } for (const k in extra) { extra[k].removeFromParent(); delete extra[k]; } caseId = cid; }
  for (const [c] of CATS) { const id = s[c]?.id; if (inst[c] && inst[c].id !== id) { inst[c].obj.removeFromParent(); delete inst[c]; for (const k in extra) { extra[k].removeFromParent(); delete extra[k]; } } if (id && !inst[c]) { K.need(s[c]); const obj = K.make(c, s[c], K.caseDim(s.case), K.layout(s.board).sticks); obj.position.copy(sp[c]); rig.add(obj); inst[c] = { id, obj }; if (c === hide) obj.visible = false; } }
  const T = tasks(), ids = new Set([...T.map(t => t.id), 'film', 'st-os', 'st-xmp', 'st-close']); for (const k in S.done) if (!ids.has(k)) delete S.done[k];
  for (const k in extra) if (!S.done[k]) { extra[k].removeFromParent(); delete extra[k]; }
  for (const t of T) if (S.done[t.id] && !extra[t.id] && t.id[1] !== 't') { let o; if (t.id[1] === 'c') { o = K.screw(); o.position.copy(t.at); if (t.back) o.rotation.y = -Math.PI / 2; } else o = cableFor(t.id); rig.add(o); extra[t.id] = o; }
  for (const k of ['st-open', 'st-shut', 'st-ram', 'sc-m', 'st-cover', 'st-switch']) if (!(k === 'st-open' && S.done['st-shut'])) pose(k, S.done[k] ? 1 : 0);
  blob.visible = !!(s.cpu && S.paste > 0 && !s.cooler); if (s.cpu) { blob.position.copy(sp.cpu).add(V(0, 0, sp.cooler.z - sp.cpu.z)); const k = Math.sqrt(S.paste) * 1.5; blob.scale.set(k, k, .25 + S.paste * .5); }
  const d = part3('case', 'door'); if (d && !doorBusy) { d.visible = !S.done['st-panel'] || !!S.done['st-close']; d.position.set(0, 0, K.caseDim(s.case).zd + .03); } stir = 6;
}
const part3 = (cat, name) => inst[cat]?.obj.getObjectByName(name); let doorBusy = false;
// Moving bits. u runs from 0 (not done) to 1 (done)
function pose(k, u) {
  const sp = K.spots(sel());
  if (k === 'st-open' || k === 'st-shut') { if (k === 'st-shut' && !S.done['st-open']) return; const o = k === 'st-open' ? u : 1 - u, l = part3('board', 'lever'), p = part3('board', 'plate'); if (l) { l.rotation.x = -2.2 * Math.min(1, o * 1.8); if (p) p.rotation.x = -1.95 * Math.max(0, o * 1.8 - .8); } }
  if (k === 'st-ram' && inst.ram) inst.ram.obj.position.z = sp.ram.z + (1 - u) * .09; if (k === 'sc-m' && inst.storage && sel().storage.kind === 'm2') { inst.storage.obj.rotation.y = -(1 - u) * .32; inst.storage.obj.position.z = sp.storage.z + (1 - u) * .13; }
  if (k === 'st-cover') { const c = part3('case', 'covers'); if (c) { c.position.set(u * .5, 0, u * 1.6); c.visible = u < 1; } } if (k === 'st-switch') { const r = part3('psu', 'rocker'); if (r) r.rotation.z = u ? .22 : -.22; }
}
async function door(on) { const o = part3('case', 'door'); if (!o) return; doorBusy = true; const z = K.caseDim(sel().case).zd + .03; o.visible = true; await tween(1.1, u => { const v = on ? 1 - u : u, a = Math.min(1, v * 2.4), b = Math.max(0, v * 1.7 - .7); o.position.set(a * -.12 + b * 3, b * 3.2, z + a * .35 + b * 2.4); stir = 3; }); doorBusy = false; o.visible = on; }

/* Building */
const push = () => { hist.push(JSON.stringify({ parts: S.parts, done: S.done, paste: S.paste })); if (hist.length > 60) hist.shift(); };
const DEP = { case: CATS.map(c => c[0]), board: ['cpu', 'cooler', 'ram', 'gpu', 'storage'], cpu: ['cooler'] }, WHERE = { board: /^sc-b|^cb-(?!ac|hdmi)|st-open|st-os|st-xmp/, cpu: /st-shut/, ram: /st-ram|st-xmp/, gpu: /^sc-g|gpu|hdmi/, storage: /^sc-m|sata|st-os/, psu: /atx|eps|gpu|sata|^sc-p|cb-ac|switch/, cooler: /cool|^sc-c|film/, fans: /cb-fan/, case: /./ };
let note = '';
function strip(cat) { const out = []; for (const c of [...(DEP[cat] || []), cat]) if (S.parts[c]) { if (c !== cat) out.push(NAMES[c]); delete S.parts[c]; for (const k in S.done) if (WHERE[c]?.test(k)) delete S.done[k]; } delete S.done['st-close']; if (!S.parts.cpu) S.paste = 0; return [...new Set(out)]; }
function takeOut(cat) { if (busy) return; powerOff(); letGo(); push(); const o = strip(cat); sfx.out(); note = o.length ? `The ${o.join(', ')} came out with it.` : ''; sync(); ui(); }
function letGo() { if (!held) return; held.pivot.removeFromParent(); held = null; ghost?.removeFromParent(); ghost = null; stir = 6; }
const ghostMat = new THREE.MeshBasicMaterial({ color: '#ffc43d', transparent: true, opacity: .2, depthWrite: false });
// Change the version of a case. If it is already on the bench everything inside stays put.
function restyle(base, i) { if (busy) return; const id = versionId(base, i), now = S.parts.case && part('case', S.parts.case); S.look[base] = id; if (now?.base === base && now.id !== id) { powerOff(); letGo(); push(); S.parts.case = id; note = ''; sfx.fit(); sync(); } ui(); $('list').querySelector(`[data-ver="${id}"]`)?.focus(); }
async function pick(cat, id) {
  if (busy) return; const p = part(cat, id); powerOff(); letGo(); note = ''; if (clash(cat, p, sel())) return sfx.no();
  if (cat !== 'case' && !S.parts.case) { note = 'Choose a case first, so there is somewhere to put it.'; sfx.no(); S.tab = 'case'; return ui(); }
  if (['cpu', 'cooler', 'ram', 'gpu'].includes(cat) && !S.parts.board || cat === 'storage' && !S.parts.board) { note = 'Fit a motherboard first. Everything plugs into it.'; sfx.no(); S.tab = 'board'; return ui(); }
  if (cat === 'cooler' && !S.parts.cpu) { note = 'Fit a processor first. The cooler sits on top of it.'; sfx.no(); S.tab = 'cpu'; return ui(); }
  if (cat !== 'case' && !S.done['st-panel']) { note = 'Take the side panel off before you put anything in.'; sfx.no(); return ui(); }
  if (cat === 'cpu' && !S.done['st-open']) { note = 'The socket is still shut.'; sfx.no(); S.tab = 'cpu'; return ui(); }
  if (cat === 'cooler' && !S.done['st-shut']) { note = 'The processor isn’t clamped down yet.'; sfx.no(); return ui(); }
  if (cat === 'gpu' && !S.done['st-cover']) { note = 'The case’s slot covers are in the way.'; sfx.no(); S.tab = 'gpu'; return ui(); }
  if (K.need(p)) { busy = true; $('hint').textContent = 'Unpacking it…'; await Promise.race([K.need(p), wait(9000)]); busy = false; if (S.mode === 'title') return; } const sticks = K.layout(cat === 'board' ? p : sel().board).sticks;
  push(); delete S.done['st-close']; if (S.parts[cat]) { if (cat === 'case') { S.done = S.parts.board ? { 'st-panel': 1, ...(S.done['st-open'] && { 'st-open': 1 }), ...(S.done['st-shut'] && { 'st-shut': 1 }), ...(S.done['st-ram'] && { 'st-ram': 1 }), ...(S.parts.gpu && { 'st-cover': 1 }) } : {}; } else { const o = strip(cat); if (o.length) note = `The ${o.join(', ')} came out too.`; } }
  sfx.pick();
  if (cat === 'case') { S.parts.case = id; sync(); const o = inst.case.obj; busy = true; look('build'); await tween(.7, u => { o.position.y = (1 - u) * 3; stir = 3; }, back); sfx.fit(); busy = false; next('case'); return; }
  sync(); const obj = K.makeShow === undefined ? null : cat === 'fans' ? K.makeShow(cat, p) : K.make(cat, p, dim(), sticks), piv = new THREE.Group(), bb = new THREE.Box3().setFromObject(obj), c = bb.getCenter(V(0, 0, 0)); obj.position.sub(c); piv.add(obj); let film; if (cat === 'cooler') { film = K.film(); film.position.set(-c.x, -c.y, -c.z - .012); piv.add(film); } scene.add(piv);
  const H = K.HOLD[cat], k = H.s * stageK(), sp = K.spots({ ...sel(), [cat]: p })[cat], to = cat === 'fans' ? dim().side ? V(dim().xf - .68, dim().H / 2, .6) : V(dim().xf - .2, dim().H / 2, 1) : sp.clone().add(c); held = { cat, id, p, film, pivot: piv, to, rot: new THREE.Euler(...(film ? [.25, -1.15, 0] : H.rot)), k, drag: false, size: bb.getSize(V(0, 0, 0)).length() / 2, in: V(...H.in) };
  piv.position.copy(stagePos()).add(V(0, 1.4, 0)); piv.rotation.copy(held.rot); piv.scale.setScalar(k); const h0 = held; tween(.5, u => { if (held === h0 && !h0.drag) piv.position.copy(stagePos()).add(V(0, (1 - u) * 1.4, 0)); });
  ghost = K.make(cat, p, dim(), sticks); const gd = ghost.getObjectByName('covers'); if (gd) gd.visible = false; ghost.traverse(m => { if (m.isMesh) { m.material = ghostMat; m.castShadow = false; m.renderOrder = 8; } }); ghost.position.copy(sp); rig.add(ghost); look('build'); ui();
}
async function fit() {
  if (!held || busy) return; busy = true; const h = held, o = h.pivot; ghost?.removeFromParent(); ghost = null; ui();
  const p0 = o.position.clone(), q0 = o.quaternion.clone(), k0 = o.scale.x, mid = h.to.clone().add(h.in), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, h.cat === 'fans' && !dim().side ? -Math.PI / 2 : 0, 0)), lift = Math.min(1, p0.distanceTo(mid) * .15);
  await tween(.65, u => { o.position.lerpVectors(p0, mid, u); o.position.y += Math.sin(u * Math.PI) * lift; o.quaternion.slerpQuaternions(q0, q1, u); o.scale.setScalar(k0 + (1 - k0) * u); stir = 3; });
  await tween(.32, u => { o.position.lerpVectors(mid, h.to, u); stir = 3; }, u => u * u); sfx.fit(); S.parts[h.cat] = h.id; if (h.film) S.done.film = 1; o.removeFromParent(); held = null; sync(); busy = false; next(h.cat);
}
const ORDER = ['case', 'board', 'cpu', 'cooler', 'ram', 'storage', 'gpu', 'psu', 'fans'];
function next(cat) { const n = ORDER.find(c => !S.parts[c] && (c !== 'fans' || cat === 'psu')); S.tab = n || 'wires'; settle(); }
async function doTask(id, quiet) {
  const t = tasks().find(t => t.id === id); if (!t || S.done[id] || busy) return; if (!quiet) push(); powerOff(); busy = true; pinsUi(); note = ''; const want = t.back ? 'rear' : /^(st-open|st-shut|sc-c)/.test(id) ? 'cpu' : last === 'rear' || last === 'cpu' || last === 'power' ? 'build' : last; if (want !== last) { look(want, .8); await wait(calm ? 50 : 750); }
  if (id === 'st-panel' || id === 'st-close') { sfx.screw(); if (id === 'st-panel') { await door(false); sfx.out(); } else { await door(true); sfx.fit(); } }
  else if (id[1] === 't') { const two = id === 'st-ram'; await tween(id === 'st-switch' ? .15 : .7, u => { pose(id, u); stir = 3; }); sfx.fit(); if (two) setTimeout(sfx.fit, 140); }
  else if (id[1] === 'c') { const s = K.screw(), n = t.back ? V(-1, 0, 0) : V(0, 0, 1), q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, t.back ? -Math.PI / 2 : 0, 0)), z = V(0, 0, 1), q = new THREE.Quaternion(); rig.add(s); sfx.screw(); tool.visible = true; await tween(quiet ? .4 : .7, u => { s.position.copy(t.at).addScaledVector(n, (1 - u) * .16); s.quaternion.copy(q0).multiply(q.setFromAxisAngle(z, -u * 16)); tool.position.copy(s.position).addScaledVector(n, .04 + Math.max(0, .1 - u) * 8); tool.quaternion.copy(s.quaternion); if (id === 'sc-m') pose(id, Math.min(1, u * 2)); stir = 3; }, u => u); tool.visible = false; s.removeFromParent(); }
  else { const c = cableFor(id); rig.add(c); sfx.plug(); await tween(quiet ? .5 : .9, u => { c.userData.grow(u); stir = 3; }, u => u); c.removeFromParent(); }
  S.done[id] = 1; busy = false; sync(); if (!quiet) settle();
}
// After a step: go back to the working view and point at whatever comes next
function settle() { if (leaving || S.mode === 'title') return; const g = step(), v = g?.l[0].back ? 'rear' : /^st-(open|shut)|^sc-c/.test(g?.l[0].id) ? 'cpu' : 'build'; if (v !== last) look(v); ui(!g); }
async function doAll(re) { push(); for (let t; (t = tasks().find(t => re.test(t.id) && !S.done[t.id]));) { if (leaving || S.mode === 'title') return; await doTask(t.id, true); if (!S.done[t.id]) return; } settle(); }
let sq0; const press = () => { if (squeeze) return; sq0 = S.paste; push(); squeeze = true; }, release = () => { if (squeeze) { squeeze = false; ui(); } };
addEventListener('pointerup', release); addEventListener('pointercancel', release); addEventListener('blur', release); addEventListener('keyup', release);
function undo() { if (!hist.length || busy) return; powerOff(); letGo(); Object.assign(S, JSON.parse(hist.pop())); note = ''; sfx.out(); sync(); ui(); }

/* Power on, start-up check, benchmark */
let run = 0;
function powerOff() { run++; if (!on) return; on = null; fanHum(0); scr.show('off'); }
const grade = (b = sel()) => measure(b, S.paste, { film: S.done.film, slowRam: !S.done['st-xmp'] });
async function powerOn() {
  if (busy || on) return; letGo(); const s = sel(), me = ++run, T = tasks(), miss = id => T.some(t => t.id.startsWith(id) && !S.done[t.id]), m = grade(); look('power'); sfx.power(); on = {}; note = 'You press the power button…'; ui(); await wait(800); if (me !== run) return;
  const dead = miss('cb-ac') ? 'Nothing at all. The wall lead isn’t plugged in.' : miss('st-switch') ? 'Nothing at all. The switch on the back of the power supply is off.' : miss('cb-atx') ? 'Nothing at all. The 24-pin board power cable isn’t plugged in.' : miss('cb-fp') ? 'Nothing at all. The power button’s wires aren’t on the board.' : ''; if (dead) { on = null; note = dead; sfx.no(); S.tab = 'wires'; return ui(); }
  on.full = true; fanHum(m.noise); const L = [['Motherboard', `${s.board.brand} ${s.board.name}`]]; let bad;
  if (miss('cb-hdmi')) { scr.show('nosig'); note = 'The fans spin but the screen says no signal. The monitor cable goes in the graphics card, round the back.'; on.bad = true; S.tab = 'wires'; sfx.no(); return ui(); }
  for (const [n, ok, no, t, w] of [
    ['Processor', `${s.cpu.brand} ${s.cpu.name}`, miss('cb-eps') && 'no power', 'Processor has no power', 'Plug in the processor power cable, top left of the board.'],
    ['Memory', `${s.ram.gb} GB at ${S.done['st-xmp'] ? s.ram.mhz : s.ram.mem === 'DDR4' ? 2133 : 4800} MHz`, miss('st-ram') && 'not found', 'No memory found', 'Push the sticks in until both ends click.'],
    ['Cooler', `${s.cooler.brand} ${s.cooler.name}`, miss('cb-cool') && 'no fan detected', 'No cooler fan found', 'Connect the small fan lead at the top edge of the board.'],
    ['Graphics', `${s.gpu.brand} ${s.gpu.name}`, miss('cb-gpu') && 'not enough power', 'Graphics card needs its power cable', 'It connects on the outer edge of the card.'],
    ['Drive', `${s.storage.brand} ${s.storage.name}`, (miss('cb-sata') || miss('sc-m')) && 'none found', 'No drive to start from', miss('sc-m') ? 'The drive is standing up out of its slot. Screw it flat.' : 'Plug in the drive power and data cable.'],
    ['Power supply', `${s.psu.w} W, about ${m.watts} W needed`, s.psu.w < m.watts && 'overloaded', 'The power supply cut out', `This build draws ${m.watts} W under load. Fit a stronger supply.`],
    ['Temperature', '34 °C', (miss('sc-c') || m.cpuT >= 100) && 'too hot', 'Shut down to protect the processor', miss('sc-c') ? 'The cooler isn’t screwed down, so it barely touches the chip.' : S.done.film ? 'The plastic film is still stuck to the bottom of the cooler.' : S.paste < .02 ? 'There is no thermal paste under the cooler.' : 'The cooler cannot keep up with this processor.'],
  ]) { L.push([n, no || ok, no ? 1 : 0]); if (no) { bad = [t, w]; break; } }
  scr.show(bad ? 'fail' : 'post', { lines: L, title: bad?.[0], why: bad?.[1] }); sfx.beep(bad ? 3 : 1); await wait(L.length * 250 + 900); if (me !== run) return;
  if (bad) { note = `${bad[0]}. ${bad[1]}`; S.tab = 'wires'; on.bad = true; sfx.no(); return ui(); }
  if (!S.done['st-os']) { on.setup = true; note = ''; bios(); return ui(); } S.mode === 'free' ? desktop(me) : bench(me);
}
// Free builds start up to a desktop you can sit down and use
function desktop(me) { on.m = grade(); note = 'It’s up and running. Sit down and use it.'; scr.show('win'); sfx.win(); ui(); setTimeout(() => { if (me === run && !$('dlg').open) use(); }, 1100); }
function use() { if (!on?.m || S.mode !== 'free' || os.isOpen()) return; const again = f => () => { fanHum(0); powerOff(); f(); }; os.start({ spec: sel(), m: on.m, photo: v => { const was = last, c = $('gl'), o = document.createElement('canvas'), k = Math.min(1, 1200 / c.width); look(v, 0); shoot(); comp.render(0); o.width = c.width * k; o.height = c.height * k; o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); look(was, 0); return o.toDataURL('image/jpeg', .9); }, leave: () => { note = ''; ui(); }, bench: () => bench(run), off: () => { powerOff(); look('build'); ui(); }, restart: again(() => powerOn()) }); }
const bios = () => { const s = sel(); scr.show('bios', { board: `${s.board.brand} ${s.board.name}`, rows: [['Processor', `${s.cpu.brand} ${s.cpu.name}`], ['Memory', `${s.ram.gb} GB ${s.ram.mem}`], ['Memory speed', S.done['st-xmp'] ? `${s.ram.mhz} MHz, profile on` : `${s.ram.mem === 'DDR4' ? 2133 : 4800} MHz, profile off`], ['Drive', `${s.storage.brand} ${s.storage.name}`]] }); };
async function install() { const me = run; on.setup = false; note = 'Installing Windoze 11…'; ui(); scr.show('install', { dur: 6 }); await wait(6500); if (me !== run) return; S.done['st-os'] = 1; sfx.win(); save(); S.mode === 'free' ? desktop(me) : bench(me); }
async function bench(me) { const m = grade(); note = 'It works. Running the benchmark…'; ui(); scr.show('bench', { fps: m.fps.cinder, cpuT: m.cpuT, gpuT: m.gpuT, dur: 8 }); await wait(8200); if (me !== run) return; scr.show('desk', { score: m.score }); on.m = m; note = ''; sfx.win(); ui(); await wait(900); if (me === run) results(); }
const star = n => { const d = el('div', { className: 'stars', role: 'img', 'aria-label': `${n} of 5 stars` }); d.innerHTML = Array.from({ length: 5 }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}"><path d="M12 1.6l3.1 6.8 7.4.8-5.5 5 1.5 7.3L12 17.8l-6.5 3.7L7 14.2l-5.5-5 7.4-.8z"/></svg>`).join(''); return d; };
const fmt = (r, v) => v == null ? '' : r.unit === '£' ? '£' + v.toLocaleString('en-GB') : `${v}${r.unit ? ' ' + r.unit : ''}`;
const ready = b => NEEDED.every(c => b[c]);
function checks() { const b = sel(), m = ready(b) ? measure(b, S.paste || .5, { film: S.done.film, slowRam: S.done['st-os'] && !S.done['st-xmp'] }) : null; return JOBS[S.job].req.map(r => { const v = r.get(b, m), known = v != null && !(r.unit === '£' && !v); return { r, v, known, ok: known && r.ok(v, b, m) }; }); }
function reqLi(c) { return el('li', { className: c.known ? c.ok ? 'ok' : 'no' : '' }, el('i', { className: 'tick' }), el('span', { textContent: c.r.label }), c.known ? el('b', { textContent: fmt(c.r, c.v) }) : ''); }
function results() {
  const m = on.m, D = $('dbody'), loose = tasks().filter(t => t.id !== 'st-close' && !S.done[t.id]).length, top = 400, J = JOBS[S.job]; D.replaceChildren();
  const nums = el('div', { className: 'nums' }, ...[[m.cpuT + ' °C', 'processor'], [m.gpuT + ' °C', 'graphics'], [m.noise + ' dB', 'noise'], [m.watts + ' W', 'under load']].map(([a, b]) => el('div', {}, el('b', { textContent: a }), el('span', { textContent: b })))), bars = Object.entries(GAMES).map(([k, n]) => el('div', { className: 'bar' }, el('span', { textContent: n }), el('i', { style: `--v:${Math.min(100, m.fps[k] / top * 100)}%` }), el('b', { textContent: m.fps[k] + ' fps' }))), rb = el('div', { className: 'bar' }, el('span', { textContent: 'Render score' }), el('i', { style: `--v:${Math.min(100, m.render / 1.5)}%` }), el('b', { textContent: m.render })), tip = S.done.film ? 'The plastic film is still under the cooler. It is roasting.' : !S.done['st-xmp'] ? 'The memory profile is off, so the memory runs slowly. You can turn it on in setup.' : S.paste < .3 ? 'A little more paste would run cooler.' : S.paste > .75 ? 'Less paste would run cooler.' : '';
  if (S.mode === 'free') D.append(el('h2', { textContent: `${m.score.toLocaleString('en-GB')} points` }), nums, ...bars, rb, el('p', { textContent: tip }), el('div', { className: 'btns' }, btn('Keep building', () => $('dlg').close(), 1)));
  else { const C = checks(), n = Math.max(1, Math.round(5 * C.filter(c => c.ok).length / C.length) - (loose ? 1 : 0)), best = S.stars[S.job] || 0, pay = Math.max(0, Math.round(J.fee * (n - best) / 5));
    D.append(el('h2', { textContent: n > 4 ? `${J.who} loves it` : n > 2 ? `${J.who} will take it` : `${J.who} isn’t happy yet` }), star(n), nums, ...bars, rb, el('h3', { textContent: 'What they asked for' }), el('ul', {}, ...C.map(reqLi)), loose ? el('p', { textContent: `${loose} ${loose > 1 ? 'things were' : 'thing was'} left loose or unplugged, which cost a star.` }) : '', tip ? el('p', { textContent: tip }) : '', el('div', { className: 'btns' }, btn(pay ? `Hand it over for £${pay}` : 'Hand it over', () => { S.bank += pay; S.stars[S.job] = Math.max(best, n); $('dlg').close(); const nx = n > 2 && S.job + 1 < JOBS.length ? S.job + 1 : S.job; if (n < 3) { briefs(); } else if (S.job === JOBS.length - 1) { save(); briefs(); } else start('job', nx); save(); }, 1), btn('Keep working on it', () => $('dlg').close()))); }
  $('dlg').showModal();
}

/* Dialogs */
function start(mode, j = 0) { powerOff(); if (mode === 'free') os.wipe(); letGo(); Object.assign(S, { mode, job: j, parts: {}, done: {}, paste: 0, tab: 'case', want: 0 }); hist = []; note = ''; document.body.className = ''; sync(); size(); look('build', 1.2); ui(); if (mode === 'job') brief(); }
function brief() { if (S.mode === 'free') return briefs(); const J = JOBS[S.job], D = $('dbody'); D.replaceChildren(el('h2', { textContent: J.title }), el('blockquote', { textContent: `“${J.say}”` }), el('ul', {}, ...checks().map(reqLi)), el('p', { textContent: `${J.who} pays £${J.fee} on top of parts for a five-star build.` }), el('div', { className: 'btns' }, btn(S.parts.case ? 'Back to the bench' : 'Get started', () => $('dlg').close(), 1), btn('All jobs', briefs))); if (!$('dlg').open) $('dlg').showModal(); }
function briefs() { const open = Math.min(JOBS.length - 1, Object.entries(S.stars).filter(e => e[1] > 2).reduce((a, e) => Math.max(a, +e[0] + 1), 0)); $('dbody').replaceChildren(el('h2', { textContent: 'Jobs' }), el('div', { className: 'jobs' }, ...JOBS.map((J, i) => { const b = el('button', { disabled: i > open, onclick: () => { $('dlg').close(); i === S.job && S.mode === 'job' ? brief() : start('job', i); } }, el('span', {}, J.title, el('small', { textContent: i > open ? 'Finish the job before this one' : `${J.who}, budget £${J.budget.toLocaleString('en-GB')}` })), star(S.stars[i] || 0)); return b; })), el('div', { className: 'btns' }, btn('Free build, no budget', () => { $('dlg').close(); S.mode === 'free' ? 0 : start('free'); }), btn('Close', () => $('dlg').close()))); if (!$('dlg').open) $('dlg').showModal(); }
function workshop() {
  const D = $('dbody'), again = () => { save(); workshop(); ui(); }; D.replaceChildren(el('h2', { textContent: 'Workshop' }), el('p', { textContent: `You have £${S.bank} from finished jobs to spend on the room.` }));
  for (const [k, n] of [['wall', 'Wall'], ['bench', 'Bench'], ['mat', 'Bench mat']]) D.append(el('h3', { textContent: n }), el('div', { className: 'sw' }, ...ROOM[k].map(o => { const own = !o.price || S.owned[o.id]; return el('button', { 'aria-pressed': S.room[k] === o.id, disabled: !own && S.bank < o.price, onclick: () => { if (!own) { S.bank -= o.price; S.owned[o.id] = 1; } S.room[k] = o.id; paintRoom(); sfx.fit(); again(); } }, el('i', { style: `background:${k === 'bench' ? { walnut: '#6e4327', oak: '#c79a5e', ebony: '#2c2320' }[o.id] : o.c}` }), own ? o.name : `${o.name}, £${o.price}`); })));
  const q = el('select', { id: 'quality' }, ...[['auto', 'Automatic'], ['high', 'High'], ['low', 'Low']].map(([v, t]) => el('option', { value: v, textContent: t }))); q.value = S.quality; q.onchange = () => { S.quality = q.value; size(); save(); };
  D.append(el('h3', { textContent: 'Settings' }), el('div', { className: 'btns', style: 'align-items:center;margin-top:0' }, btn(S.sound ? 'Sound is on' : 'Sound is off', () => { S.sound = audio.on = !S.sound; if (!S.sound) fanHum(0); again(); }), el('label', {}, 'Graphics quality ', q)), el('div', { className: 'btns' }, btn('Done', () => $('dlg').close(), 1), btn('Jobs', briefs))); if (!$('dlg').open) $('dlg').showModal();
}

/* Panel and dock */
const spec = {
  case: p => `${p.forms.at(-1) === 'ATX' ? 'Any board' : 'mATX boards only'}, cards to ${p.gpu} mm. ${p.note}.`, board: p => `${p.form}, socket ${p.socket}, ${p.mem} memory. Feeds up to ${p.vrm} W.`, cpu: p => `Socket ${p.socket}, ${p.cores} cores, ${p.tdp} W. Games ${p.g}, work ${p.m}.`, cooler: p => `${{ low: 'Low fan', tower: 'Tower', twin: 'Double tower', aio: 'Liquid loop' }[p.kind]}, handles ${p.cap} W. ${p.db} dB, ${p.h} mm.`,
  ram: p => `${p.gb} GB ${p.mem} at ${p.mhz} MHz.${p.glow ? ' Lit.' : ''}`, storage: p => `${p.tb} TB, ${p.mbs.toLocaleString('en-GB')} MB/s. ${p.kind === 'm2' ? 'Mounts on the board, no cables.' : p.kind === 'hdd' ? 'Spinning disk, audible.' : 'Needs a cable.'}`, gpu: p => `Speed ${p.g}, ${p.tdp} W, ${p.len} mm.${p.glow ? ' Lit.' : ''}`, psu: p => `${p.w} W, ${p.db} dB.`, fans: p => `${p.n} fans, ${p.db} dB.${p.glow ? ' Lit.' : ''}`,
};
const thumbs = {}, queue = [];
function thumb(cat, p) { return thumbs[p.id] ??= (() => { const c = el('canvas', { width: 372, height: 372 }); c.setAttribute('aria-hidden', 'true'); queue.push({ c, cat, p }); return c; })(); }
let TS, TC;
function shoot() {
  const j = queue.shift(); if (!j) return; const nd = K.need(j.p); if (nd) nd.then(g => g && queue.push(j)); if (!TS) { TS = new THREE.Scene(); TS.background = new THREE.Color('#cfc8b6'); TS.environment = scene.environment; TS.environmentIntensity = 1.15; const l = new THREE.DirectionalLight('#fff3df', 2.4); l.position.set(3, 5, 6); TS.add(l); TC = new THREE.PerspectiveCamera(24, 1, .05, 60); }
  const o = K.makeShow(j.cat, j.p), g = new THREE.Group(); const dr = o.getObjectByName('door'); if (dr) dr.visible = false; g.add(o); TS.add(g); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(V(0, 0, 0)), r = b.getSize(V(0, 0, 0)).length() / 2; TC.position.copy(c).addScaledVector(V(j.cat === 'case' ? 1.15 : .32, .32, 1).normalize(), r / Math.sin(12.4 * Math.PI / 180)); TC.lookAt(c);
  const pr = R.getPixelRatio(), cv = R.domElement, n = Math.min(372, cv.width, cv.height), su = R.shadowMap.enabled; R.setRenderTarget(null); R.setViewport(0, 0, n / pr, n / pr); R.setScissor(0, 0, n / pr, n / pr); R.setScissorTest(true); R.render(TS, TC); R.setScissorTest(false); j.c.getContext('2d').drawImage(cv, 0, cv.height - n, n, n, 0, 0, 372, 372); R.setViewport(0, 0, cv.width / pr, cv.height / pr); TS.remove(g);
}
function ui(toWires) {
  if (toWires && !tasks().some(t => !S.done[t.id]) && ready(sel())) S.tab = 'wires'; const b = sel(), T = tasks(), open = T.filter(t => !S.done[t.id]); save(); if (S.mode === 'title') return;
  const J = JOBS[S.job], C = S.mode === 'job' ? checks() : [], c = cost(b); $('jobname').textContent = S.mode === 'job' ? J.title : 'Free build'; $('jobsum').textContent = S.mode === 'job' ? `£${c.toLocaleString('en-GB')} of £${J.budget.toLocaleString('en-GB')}` : `£${c.toLocaleString('en-GB')} of parts`; $('bank').textContent = '£' + S.bank; $('undo').disabled = !hist.length || busy; $('reqs').replaceChildren(...C.map(reqLi)); $('reqs').hidden = !C.length;
  const tabs = [...CATS, ['wires', 'Wiring'], ['lights', 'Lights']], old = document.activeElement?.dataset?.tab; $('tabs').replaceChildren(...tabs.map(([k, n]) => el('button', { textContent: n, 'data-tab': k, className: (k === 'wires' ? T.length && !open.length : S.parts[k]) ? 'done' : '', 'aria-current': S.tab === k, onclick: () => { S.tab = k; ui(); } }))); if (old) $('tabs').querySelector(`[data-tab=${old}]`)?.focus(); const cur = $('tabs').querySelector('[aria-current=true]'), tb = $('tabs'); if (cur && tb.scrollWidth > tb.clientWidth) tb.scrollLeft = cur.offsetLeft - tb.offsetLeft - 80;
  const Ls = $('list'), key = S.tab + S.mode, keep = Ls.dataset.k === key ? [Ls.scrollTop, Ls.scrollLeft] : [0, 0]; Ls.dataset.k = key;
  if (S.tab === 'wires') { Ls.replaceChildren(...(T.length ? [...open, ...T.filter(t => S.done[t.id])].map(t => el('div', { className: 'row' + (S.done[t.id] ? ' ok' : '') }, el('span', {}, el('b', { textContent: t.label }), t.why && !S.done[t.id] ? el('div', { textContent: t.why, style: 'font-size:14px;color:var(--soft)' }) : ''), S.done[t.id] ? el('span', { textContent: t.id[1] === 't' ? 'Done' : t.id[1] === 'c' ? 'Tight' : 'Plugged in' }) : btn(t.id[1] === 't' ? 'Do it' : t.id[1] === 'c' ? 'Drive' : 'Plug in', () => doTask(t.id)))) : [el('p', { textContent: 'Cables and screws show up here once parts are in the case.' })])); }
  else if (S.tab === 'lights') { const r = el('input', { type: 'range', min: 0, max: 360, value: S.light.hue, id: 'hue' }); r.oninput = () => { S.light.hue = +r.value; save(); }; Ls.replaceChildren(el('div', { className: 'lights' }, el('label', { htmlFor: 'hue', textContent: 'Colour' }), r, el('label', { textContent: 'Pattern' }), el('div', { className: 'seg' }, ...[['solid', 'Still'], ['wave', 'Wave'], ['breathe', 'Breathe'], ['spectrum', 'Rainbow']].map(([k, n]) => el('button', { textContent: n, 'aria-pressed': S.light.mode === k, onclick: () => { S.light.mode = k; ui(); } }))), el('p', { textContent: 'Lit parts glow when the machine is on. They are marked “Lit” in the shop.' }))); }
  else Ls.replaceChildren(...(S.want ? [...PARTS[S.tab]].sort((a, b) => (b.id === SHOWN[S.tab]) - (a.id === SHOWN[S.tab])) : PARTS[S.tab]).map(p0 => { const fitted = b.case?.base === p0.id, p = S.tab === 'case' ? part('case', fitted ? S.parts.case : S.look[p0.id] || p0.id) : p0, inn = S.parts[S.tab] === p.id, why = inn ? '' : clash(S.tab, p, b), weak = S.tab === 'psu' && b.gpu && b.cpu && p.w < watts(b) ? `Too weak: this build draws ${watts(b)} W` : S.tab === 'cooler' && b.cpu && p.cap < b.cpu.tdp ? `May struggle with a ${b.cpu.tdp} W processor` : ''; return el('article', { className: 'card' + (inn ? ' in' : '') }, thumb(S.tab, p), el('div', {}, el('small', { textContent: p.brand + (S.want && p0.id === SHOWN[S.tab] ? ', in the white PC' : '') }), el('h3', { textContent: p.name }), why || weak ? el('p', { className: 'why', textContent: why || weak }) : el('p', { textContent: spec[S.tab](p) }), S.tab === 'case' && el('div', { className: 'vers', role: 'group', 'aria-label': `${p.name} versions` }, ...VERSIONS[p.base].map((v, i) => { const q = part('case', versionId(p.base, i)); return el('button', { 'aria-pressed': q.id === p.id, 'aria-label': v.ver, title: v.ver, 'data-ver': q.id, onclick: () => restyle(p.base, i) }, el('i', { style: `background:${q.front === 'north' ? { oak: '#d6ab69', ash: '#2c2826' }[v.v] || '#7a4a2b' : q.body}`, className: q.glow ? 'lit' : '' })); }), el('span', { textContent: p.ver })), el('footer', {}, el('b', { textContent: '£' + p.price }), inn ? btn('Take out', () => takeOut(S.tab)) : el('button', { textContent: held?.id === p.id ? 'On the mat' : S.parts[S.tab] ? 'Swap' : 'Pick', disabled: !!why || held?.id === p.id, 'aria-label': `Pick ${p.name}`, onclick: () => pick(S.tab, p.id) })))); }));
  [Ls.scrollTop, Ls.scrollLeft] = keep;
  // One clear next step
  let h = '', A = []; const g0 = step(), shutLeft = T.find(t => t.id === 'st-close' && !S.done[t.id]), miss = NEEDED.find(k => !b[k]), pasty = b.cpu && !b.cooler && S.tab === 'cooler' && S.done['st-shut'];
  if (busy) h = held ? `Fitting the ${NAMES[held.cat]}…` : note || '';
  else if (held?.film) { h = 'New coolers have a plastic film on the metal base. Peel it off before you fit it.'; A = [btn('Peel it off', async () => { const o = held, f = o.film; o.film = null; sfx.out(); ui(); await tween(.5, u => { f.position.x -= .06; f.rotation.y = u * 1.5; f.scale.setScalar(1 - u * .6); }); f.removeFromParent(); o.rot.set(...K.HOLD.cooler.rot); }, 1), btn('Fit it anyway', fit)]; }
  else if (held) { h = `Drag the ${NAMES[held.cat]} onto its yellow outline.`; A = [btn('Fit it for me', fit, 1), btn('Put back', () => { letGo(); hist.length && Object.assign(S, JSON.parse(hist.pop())); sync(); ui(); })]; }
  else if (on?.setup) { h = 'First start. This is the board’s setup screen. Memory runs slowly until you turn its profile on.'; A = [btn(S.done['st-xmp'] ? 'Memory profile is on' : 'Turn on memory profile', () => { S.done['st-xmp'] ? delete S.done['st-xmp'] : S.done['st-xmp'] = 1; sfx.pick(); bios(); ui(); }, !S.done['st-xmp']), btn('Install Windoze 11', install, S.done['st-xmp'])]; }
  else if (on && !on.bad) { h = note || 'Running well.'; A = [on.m && S.mode === 'free' && btn('Use the computer', use, 1), on.m && btn('Show results', results, S.mode !== 'free'), on.m && !S.done['st-xmp'] && btn('Open setup', () => { on = { full: true, setup: true }; bios(); ui(); }), btn('Power off', () => { powerOff(); look('build'); ui(); })]; }
  else if (pasty) { const good = S.paste >= .3 && S.paste <= .75; h = !S.paste ? 'Hold to squeeze thermal paste onto the processor. Aim for the green.' : good ? 'That’s a good amount. Now pick a cooler.' : S.paste < .3 ? 'A bit thin. Squeeze a little more.' : 'Too much. Wipe it off, or live with a warmer chip.'; const g = el('div', { className: 'gauge', style: `--v:${S.paste * 100}%` }, el('i')); g.id = 'gauge'; const q = el('button', { textContent: 'Hold to squeeze', className: good ? '' : 'main' }); q.onpointerdown = e => { e.preventDefault(); press(); }; q.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(); } }; q.oncontextmenu = e => e.preventDefault(); q.style.touchAction = 'none'; A = [g, S.paste < 1 && q, S.paste > 0 && btn('Wipe off', () => { push(); S.paste = 0; sync(); ui(); })]; if (last !== 'cpu') look('cpu'); }
  else { if (last === 'cpu' && !/^st-(open|shut)|^sc-c/.test(g0?.l[0].id)) look('build');
    if (on?.bad) A.push(btn('Power off and fix', () => { powerOff(); note = ''; settle(); }, 1));
    else if (g0) { h = g0.h; A = [btn(g0.b, () => g0.l.length > 1 || g0.re.source.includes('hdmi') ? doAll(g0.re) : doTask(g0.l[0].id), 1)]; }
    else if (miss) { h = `Next, choose a ${NAMES[miss]}.`.replace('a memory', 'memory'); if (S.tab !== miss) A = [btn('Show me', () => { S.tab = miss; settle(); }, 1)]; }
    else if (shutLeft) { h = 'Everything is in. Test it first, then put the glass back on.'; A = [btn('Put the panel on', () => doTask('st-close'))]; }
    else h = 'Everything is in and connected.'; if (!miss && !on) A.push(btn(g0 ? 'Press power anyway' : 'Press the power button', powerOn, !g0)); if (note) h = note + (on?.bad ? '' : ' ' + h); }
  $('hint').textContent = h; $('acts').replaceChildren(...A.filter(Boolean)); pinsUi();
}
function pinsUi() { const g = held || busy || on || S.mode === 'title' ? null : step(); pins = (g?.l || []).filter(t => !!t.back === (last === 'rear')).map(t => { const b = el('button', { className: 'pin ' + t.id.slice(0, 2), 'aria-label': t.label, title: t.label, onclick: () => doTask(t.id) }); return { b, at: t.at }; }); $('pins').replaceChildren(...pins.map(p => p.b)); }

/* Pointer: drag the held part, tap a fitted one */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(), hit = V(0, 0, 0); let down;
const aim = e => { const r = $('gl').getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ndc, cam); };
const near = () => { const a = held.pivot.position.clone().project(cam), b = held.to.clone().project(cam); return Math.hypot((a.x - b.x) * cam.aspect, a.y - b.y) < .32; };
function pointers() {
  const g = $('gl'); g.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; if (!held || busy) return; aim(e); const s = new THREE.Box3().setFromObject(held.pivot).expandByScalar(.15); if (ray.ray.intersectsBox(s)) { held.drag = true; ctl.enabled = false; plane.setFromNormalAndCoplanarPoint(cam.getWorldDirection(V(0, 0, 0)), held.pivot.position); ray.ray.intersectPlane(plane, hit); held.off = held.pivot.position.clone().sub(hit); held.d0 = held.pivot.position.distanceTo(held.to); g.setPointerCapture(e.pointerId); e.stopImmediatePropagation(); } }, true);
  g.addEventListener('pointermove', e => { if (!held?.drag) { if (held && e.pointerType === 'mouse') { aim(e); g.style.cursor = ray.ray.intersectsBox(new THREE.Box3().setFromObject(held.pivot)) ? 'grab' : ''; } else g.style.cursor = ''; return; } g.style.cursor = 'grabbing'; aim(e); if (ray.ray.intersectPlane(plane, hit)) held.pivot.position.copy(hit).add(held.off); held.near = near(); stir = 3; });
  const end = e => { if (held?.drag) { held.drag = false; ctl.enabled = true; g.style.cursor = ''; if (near()) fit(); else { const h = held, p = h.pivot.position.clone(); tween(.4, u => { if (held === h && !h.drag) h.pivot.position.lerpVectors(p, stagePos(), u); }); h.near = false; } } else if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6 && !busy && S.mode !== 'title' && !held) { aim(e); const x = ray.intersectObjects(Object.values(inst).filter(i => i.obj.visible).map(i => i.obj), true).find(h => { for (let o = h.object; o; o = o.parent) if (o.name === 'door') return false; return true; }); let o = x?.object; while (o && !o.userData.cat) o = o.parent; if (o && o.userData.cat !== 'case') { S.tab = o.userData.cat; sfx.pick(); ui(); } } down = null; };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
}

/* Frame loop */
let t0 = 0, scrT = 0, slow = [], glowC = new THREE.Color();
function tick(now) {
  requestAnimationFrame(tick); if (document.hidden || os.isOpen()) { t0 = now; return; } const raw = now - t0, dt = Math.min(window.__cap || .1, raw / 1000), t = now / 1000; t0 = now;
  for (const w of tw) { w.t += dt; const u = Math.min(1, w.t / w.d); w.f(w.e(u)); if (u >= 1) { tw.delete(w); w.r(); } }
  if (squeeze) { S.paste = Math.min(1, S.paste + dt * .42); const g = $('gauge'); g?.style.setProperty('--v', S.paste * 100 + '%'); sync(); if (S.paste >= 1) release(); }
  if (held && !busy) { if (!held.drag && !calm) held.pivot.position.y += Math.sin(t * 2.2) * .0012; const k = held.near ? 1 : 0; held.mix = (held.mix || 0) + (k - (held.mix || 0)) * Math.min(1, dt * 9); const a = new THREE.Quaternion().setFromEuler(held.rot), b = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, held.cat === 'fans' && !dim().side ? -1.57 : 0, 0)); held.pivot.quaternion.slerpQuaternions(a, b, held.mix * .8); held.pivot.scale.setScalar(held.k + (1 - held.k) * held.mix); ghostMat.opacity = .16 + .1 * Math.sin(t * 4) + held.mix * .2; stir = Math.max(stir, 1); }
  // Fans and lighting
  const target = on && on.full ? on.bad ? 5 : 15 : 0; spin += (target - spin) * dt * 1.6; if (spin > .05) rig.traverse(o => { if (o.userData.rotor) o.rotation.z += spin * dt; });
  power += ((on?.full ? 1 : 0) - power) * Math.min(1, dt * 3); const L = S.light, hue = i => (L.hue / 360 + (L.mode === 'spectrum' ? t * .12 + i * .5 : L.mode === 'wave' ? Math.sin(t * 1.3 - i * 5) * .09 : 0) + 2) % 1, amp = L.mode === 'breathe' && !calm ? .35 + .65 * (.5 + .5 * Math.sin(t * 1.8)) : L.mode === 'wave' ? .75 + .25 * Math.sin(t * 1.6 - i0) : 1;
  for (const m of K.lit) { glowC.setHSL(hue(m.userData.i), .95, .52); m.emissive.copy(glowC).multiplyScalar(power * amp * 2.3); m.color.setScalar(.85 - power * .6); } for (const m of K.embers) m.emissiveIntensity = power * amp * .8; K.led.emissive.setRGB(1.6 * power, 1.2 * power, .5 * power); const lits = Object.values(sel()).filter(p => p.glow).length; inner.forEach((l, i) => { l.color.setHSL(hue(i * .5 + .2), lits ? .8 : .1, .6); l.intensity = power * amp * (lits ? 3 + lits * 1.1 : 1.5); });
  if (now - scrT > 33) { scrT = now; if (scr.showing() !== 'off' || !offDrawn) { scr.draw(now); tex.needsUpdate = true; offDrawn = scr.showing() === 'off'; } }
  ctl.update(); if (stir > 0) { stir--; R.shadowMap.needsUpdate = true; }
  shoot(); comp.render(dt);
  const w = $('stage').clientWidth, h = $('stage').clientHeight; for (const p of pins) { const v = p.at.clone().project(cam); p.b.style.transform = `translate(${(v.x + 1) / 2 * w}px,${(1 - v.y) / 2 * h}px)`; }
  if (S.quality === 'auto' && quality && raw < 400 && !queue.length) { slow.push(raw); if (slow.length > 80) { slow.sort((a, b) => a - b); if (slow[40] > 30) { quality--; size(); } slow = []; } }
}
let spin = 0, power = 0, offDrawn = false; const i0 = 1;

/* Title screen: the player's game is set aside while a finished machine is on show */
function title() {
    const keep = JSON.stringify(S), resume = S.mode !== 'title'; Object.assign(S, { mode: 'title', parts: { ...SHOWN }, done: {}, paste: .5, light: { hue: 28, mode: 'wave' } }); for (let i = 0; i < 4; i++) tasks().forEach(t => S.done[t.id] = 1); on = { full: true }; spin = 15; power = 1; sync(); look('title', 0); scr.show('idle');
    const back = () => { const k = JSON.parse(keep); on = null; load(k); }; $('wait').hidden = true; $('go').hidden = false; const has = resume && Object.keys(JSON.parse(keep).parts).length, n = Object.keys(JSON.parse(keep).stars).length;
    $('play').textContent = resume ? 'Carry on' : 'Start the first job'; $('play').onclick = () => { back(); scr.show('off'); if (!resume) return start('job', 0); document.body.className = ''; sync(); size(); look('build', 1.2); ui(); if (!has && S.mode === 'job') brief(); }; $('free').onclick = () => { back(); start('free'); };
    $('this').onclick = () => { back(); start('free'); S.want = 1; S.look.evo = 'evo'; ui(); };
    $('free').textContent = resume ? 'New free build' : 'Free build';
}
let leaving = false;
async function exit() { if (leaving) return; leaving = true; while (busy) await wait(40); leaving = false; powerOff(); if (held) { letGo(); if (hist.length) Object.assign(S, JSON.parse(hist.pop())); } note = ''; save(); document.body.className = 'title'; size(); title(); $('play').focus(); }

/* Boot */
async function boot(hot) {
  let d = hot?.parts ? hot : null; if (!d) try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* none saved */ } load(d); os.restore(hot?.pc); audio.on = S.sound; const resume = S.mode !== 'title';
  await Promise.race([Promise.all(['700 40px "Barlow Condensed"', '600 20px Barlow'].map(f => document.fonts.load(f))), wait(2500)]).catch(() => {}); await wait(30);
  try { setup(); } catch (e) { console.error(e); $('wait').textContent = 'This game needs WebGL, and this browser has it switched off. Try another browser or turn on hardware acceleration.'; return; }
  pointers(); $('undo').onclick = undo; $('view').onclick = () => { vi = (vi + 1) % VIEWS.length; look(VIEWS[vi]); pinsUi(); }; $('shop').onclick = workshop; $('exit').onclick = exit; $('brief').onclick = () => S.mode === 'job' ? brief() : briefs();
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !os.isOpen() && S.mode !== 'title' && !$('dlg').open) { e.preventDefault(); undo(); } });
  if (resume && hot?.parts) { document.body.className = ''; size(); sync(); look('build', 0); ui(); }
  else { await Promise.race([Promise.all(Object.keys(SHOWN).map(c => K.need(part(c, SHOWN[c])))), wait(12000)]); title(); }
  window.claude?.hot?.snapshot?.(() => S.mode === 'title' ? {} : JSON.parse(JSON.stringify({ ...S, pc: os.snapshot() }))); requestAnimationFrame(t => { t0 = t; tick(t); });
  window.__rig = { os, use, S: () => S, tasks, step, doTask, look, pick, fit, doAll, powerOn, ui, sync, busy: () => busy, proj: () => [held.pivot.position, held.to].map(v => v.clone().project(cam).toArray()) };
}
const h = window.claude?.hot; h?.ready ? h.ready(boot) : boot(h?.data ?? {});
