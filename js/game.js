import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CATS, NEEDED, NAMES, PARTS, VERSIONS, versionId, JOBS, HARD, ROOM, GAMES, LAPTOP, part, resolve, clash, measure, cost, watts, SHOWN } from './data.js';
import { way, best, nextWay, marks, fix, reason, stars, dear, dialogs } from './jobs.js';
import * as K from './models.js';
import { onReal, real as isReal, CREDITS, CREDITS_CC0, load as fetchReal } from './real.js';
import * as scr from './screen.js';
import { audio, sfx, fanHum } from './sound.js';
import * as os from './os.js';
import { View } from './view.js';
import { start as brushes } from './surf.js';
import { ROOMS, load as fetchRoom, mirror } from './room.js';
import { U, SCRW, partLight } from './light.js';
import { mouse, laptop, stick, carry, lay, lapAt, lapDir } from './desk.js';
import { setupPC, NOTE } from './boot.js';
import { TAB } from './icons.js';
import { ghostly, ghostBeat } from './ghost.js';

const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(r => setTimeout(r, ms));
function el(tag, o = {}, ...kids) { const e = document.createElement(tag); for (const [k, v] of Object.entries(o)) k in e && k !== 'style' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(k => k != null && k !== false)); return e; }
const btn = (t, fn, main) => el('button', { textContent: t, onclick: fn, className: main ? 'main' : '' });

/* Saved game */
const KEY = 'rigwright.v1', fresh = () => ({ mode: 'title', job: 0, opt: 1, won: {}, want: null, parts: {}, done: {}, paste: 0, light: { hue: 28, sat: .95, mode: 'wave' }, bank: 0, stars: {}, look: {}, owned: {}, usb: { at: 'desk', os: 0 }, room: { setup: 'sunlit', wall: 'grey', bench: 'walnut', mat: 'slate' }, sound: true, quality: 'auto', tab: 'case', v: 2 });
let S = fresh(), hist = [], held = null, on = null, busy = false, squeeze = false;
const load = d => { if (d && d.parts) { const f = fresh(); S = { ...f, ...d, light: { ...f.light, ...d.light, own: d.light?.own ?? (d.light && d.light.hue !== 28 ? 1 : 0) }, room: { ...f.room, ...d.room } }; for (const c in S.parts) if (!PARTS[c] || !part(c, S.parts[c])) delete S.parts[c]; delete S.pc; if (!ROOMS.some(r => r[0] === S.room.setup)) S.room.setup = 'sunlit'; if (d.room && !d.room.setup && (Object.keys(S.owned).length || d.v === 2 && (d.room.wall !== 'grey' || d.room.bench !== 'walnut' || d.room.mat !== 'slate'))) S.room.setup = 'workshop'; if (!JOBS[S.job]) S.job = 0; if (!JOBS[S.job].opts[S.opt]) S.opt = 1; if (!d.won) { S.won = {}; for (const j in d.stars || {}) if (d.stars[j] && JOBS[j]) S.won[j + '.1'] = d.stars[j]; } if (S.want === 1) S.want = { ids: { ...SHOWN }, tag: 'in the white PC' }; if (!S.want?.ids) S.want = null; S.usb = { ...f.usb, ...d.usb }; if (S.usb.at === 'lap') S.usb.at = 'desk'; if (d.v !== 2) { S.v = 2; if (S.room.wall === 'petrol') S.room.wall = 'grey'; if (S.parts.case) S.done['st-panel'] = 1; if (S.parts.cpu) S.done['st-open'] = 1; if (S.parts.cooler) S.done['st-shut'] = 1; if (S.parts.gpu) S.done['st-cover'] = 1; } } };
// On the title screen S is the machine on show, and the player's own game waits in kept
let kept = null; const save = () => { try { localStorage.setItem(KEY, JSON.stringify(kept || S)); } catch { /* private mode */ } };
const sel = () => resolve(S.parts), dim = () => sel().case && K.caseDim(sel().case);

/* Renderer and light */
let R, scene, cam, ctl, view, room, rig = new THREE.Group(), inst = {}, extra = {}, pins = [], inner = [], tex, ghost, tool, blob, stir = 40, quality = 2, dirty = true;
function setup() {
  R = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, stencil: false, depth: false, powerPreference: 'high-performance' }); R.toneMapping = THREE.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  brushes(R, S.quality === 'low' ? 1024 : 2048); scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(32, 1, .3, 260); view = new View(R, scene, cam);
  // Two small lights inside the case stand for everything in it that glows
  inner = GLOW.map(p => { const l = new THREE.PointLight('#fff', 0, 9, 1.8); l.position.copy(p); scene.add(l); return l; });
  tex = new THREE.CanvasTexture(scr.cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; scene.add(rig); tool = K.driver(); tool.visible = false; scene.add(tool); fetchReal('driver').then(g => { if (g) { tool.clear(); tool.add(g.scene); dress(tool); } }); blob = K.pasteBlob(); blob.visible = false; rig.add(blob);
  ctl = new OrbitControls(cam, $('gl')); Object.assign(ctl, { enableDamping: !calm, dampingFactor: .09, enablePan: false, minDistance: 2.2, maxDistance: 21, maxPolarAngle: 1.52, minPolarAngle: .35, minAzimuthAngle: -1.25, maxAzimuthAngle: 1.25 }); ctl.addEventListener('start', () => { camTw = null; });
}
// The part of the window the menus leave free: its shape, and how much of the height it has
const vis = { a: 1.6, k: 1 };
function size() {
  const b = $('stage'), w = Math.max(b.clientWidth, 50), h = Math.max(b.clientHeight, 50), q = S.quality === 'low' ? 0 : S.quality === 'high' ? 2 : quality, P = $('panel').getBoundingClientRect(), side = P.height && P.width < w * .7 ? w - P.left : 0, low = P.height && !side ? h - P.top + 74 : 0, top = P.height ? h < 481 ? 48 : 60 : 0;
  Object.assign(vis, { a: (w - side) / Math.max(h - low - top, 50), k: (h - low - top) / h }); view.mid = [side / 2 / w, (low - top) / 2 / h]; document.body.classList.toggle('plain', !q);
  U.fine.value = q ? 1 : 0; view.size(w, h, Math.min(devicePixelRatio || 1, [.8, 1, 2][q]), q); if (room) { const n = q ? 2048 : 1024, sh = room.key.shadow; if (sh.mapSize.x !== n) { sh.mapSize.set(n, n); sh.map?.dispose(); sh.map = null; } } cam.aspect = w / h; cam.updateProjectionMatrix(); ctl.maxDistance = Math.min(27, Math.max(21, 15.75 / vis.k)); stir = 6; if (last) look(last, 0);
}
// Materials on parts learn how light gets into a case
function dress(o) { o.traverse(m => { if (!m.isMesh && !m.isInstancedMesh) return; for (const t of Array.isArray(m.material) ? m.material : [m.material]) partLight(t); }); }

/* Rooms */
let roomJob = 0;
async function openRoom(name, say) {
  const me = ++roomJob, r = await fetchRoom(name, tex, say); if (me !== roomJob) return r.drop(); room?.drop(); room = r; scene.add(r.g); scene.background = r.back; view.look = { ...view.look, ...r.meta.look }; view.lamps = [r.key]; paintRoom(); if (!S.light.own || S.mode === 'title') [S.light.hue, S.light.sat] = r.meta.rgb; scr.paper(r.meta.paper); scr.accent(r.meta.accent); mouse(r).then(() => { if (room === r) relight(); }); size(); relight();
  const st = document.documentElement.style, c = new THREE.Color(r.meta.accent), l = c.getHSL({}).l; st.setProperty('--sun', r.meta.accent); st.setProperty('--sunk', l > .42 ? '#15120b' : '#fff'); stir = 20;
}
// What shiny things see. Taken again whenever the room or the screen changes
function relight() { if (!room) return; screenLight(); mirror(R, scene, [rig, tool, ...held ? [held.pivot] : [], ...[lap, stk].filter(Boolean)]); view.stir(); }
// The workshop can be painted
function paintRoom() { if (room?.name !== 'workshop') return; const f = k => ROOM[k].find(o => o.id === S.room[k]) || ROOM[k][0], r = room; r.paint(f('wall'), f('bench'), f('mat')).then(() => { if (room === r) relight(); }); view.stir(); }
async function moveTo(name) { if (S.room.setup === name && room?.name === name) return; const c = $('stage').classList; S.room.setup = name; if (kept) kept.room.setup = name; c.add('moving'); save(); markSetups(); try { await Promise.all([openRoom(name), wait(260)]); } catch { note = 'That room did not load. Check the connection and try again.'; } c.remove('moving'); }
// Pictures of the nine setups to choose from
function setups() { return el('div', { className: 'setups', role: 'group', 'aria-label': 'Your setup' }, ...ROOMS.map(([id, name, line]) => el('button', { 'data-setup': id, 'aria-pressed': S.room.setup === id, title: line, style: `background-image:url(img/setups/${id}.webp)`, onclick: () => { sfx.pick(); moveTo(id); } }, el('span', {}, name, el('small', { textContent: line }))))); }
function markSetups() { document.querySelectorAll('[data-setup]').forEach(b => b.setAttribute('aria-pressed', b.dataset.setup === S.room.setup)); const p = $('paint'); if (p) p.hidden = S.room.setup !== 'workshop'; }
// The monitor lights the desk with the average colour of what it shows
let sc4; function screenLight() { sc4 ??= Object.assign(document.createElement('canvas'), { width: 8, height: 4 }).getContext('2d', { willReadFrequently: true }); sc4.drawImage(scr.cv, 0, 0, 8, 4); const d = sc4.getImageData(0, 0, 8, 4).data, a = [0, 0, 0]; for (let i = 0; i < 32; i++) for (let k = 0; k < 3; k++) a[k] += (d[i * 4 + k] / 255) ** 2.2 / 32; U.scrC.value.setRGB(...a).multiplyScalar(SCRW.value); }

/* Tweens and camera */
const tw = new Set(); let camTw, last;
const ease = u => u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2, back = u => 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2;
const tween = (d, f, e = ease) => new Promise(r => tw.add({ t: 0, d: calm ? Math.min(d, .15) : d, f, e, r }));
const tall = () => vis.a < 1.15 || vis.k < .5, stagePos = () => tall() ? V(-.1, 1.7, 4.1) : V(-4.2, 1.75, 2.3), stageK = () => tall() ? .72 : 1;
const runW = () => Math.min(13.5, Math.max(6.5, 2 * (ctl.maxDistance - .8) * Math.tan(cam.fov * Math.PI / 360) * vis.k * vis.a));
function frame(n) {
  // On a narrow screen the running view keeps the whole monitor, and as much of the case beside it as there is room for
  const t = tall(), c = K.spots(sel()).cpu, port = usbPort(), W = runW();
  return { build: t ? { t: [0, 2.35, 1], w: 5.8, h: 6.3, d: [.2, .27, 1] } : { t: [-1.25, 2.35, .6], w: 10.6, h: 7, d: [.26, .24, 1] }, face: { t: [0, 2.6, .8], w: 5.6, h: 6.2, d: [.02, .06, 1] }, inside: { t: [-.5, 2.8, .5], w: 3.5, h: 3.7, d: [.45, .32, 1] }, front: { t: [.6, 2.5, .8], w: 6.6, h: 6.4, d: [1.6, .45, 1] }, power: { t: [8.6 - W * .4, 2.75, .1], w: W, h: W > 13 ? 6.6 : 5, d: [.04, .14, 1] }, rear: { t: [-2.1, 1.35, .8], w: 5, h: 5.4, d: [-1, .26, .42] }, cpu: { t: [c.x, c.y - (t ? .55 : .15), c.z], w: 2.6, h: 2.3, d: [.25, .3, 1] },
    held: { t: stagePos().add(V(0, -.05, 0)), w: t ? 1.7 : 3.1, h: t ? 1.5 : 2.5, d: [.16, .16, 1] }, lap: { t: lapAt(0, .8, -.2), w: 6, h: 4.2, d: [.34, .42, 1] }, screen: { t: lapAt(0, 1.143, -1.24), w: 3.14, h: 1.76, d: lapDir(0, .174, .985), pad: .05 }, side: { t: lapAt(-1.95, .3, -.45), w: 2.9, h: 1.9, d: lapDir(-1, .62, .62), pad: 0 }, top: { t: [port.x - .1, port.y + .1, port.z], w: 3.4, h: 2.4, d: [.55, .62, 1], pad: 0 }, title: t ? { t: [.3, .9, .6], w: 6.6, h: 10.5, d: [.42, .16, 1] } : { t: [vis.a > 1.95 ? -3.4 : -2.6, 2.6, .4], w: 13, h: vis.a > 1.95 ? 7.4 : 6.7, d: [.36, .13, 1] } }[n];
}
const usbPort = () => inst.case?.obj.userData.usb || V(1.6, 4.6, 1.4);
const LENS = { held: .07, lap: .035, screen: .004, side: .012, top: .014, title: .075, power: .05, build: .035, face: .03, front: .04, rear: .035, inside: .02, cpu: .016 };
function look(n, d = .9) { last = n; view.dof = LENS[n] || .03; sharp(n); const f = frame(n), k = 2 * Math.tan(cam.fov * Math.PI / 360) * vis.k, dist = Math.max(f.h / k, f.w / k / vis.a) + (f.pad ?? .8), T = V(...f.t), P = T.clone().addScaledVector(V(...f.d).normalize(), dist); if (!d) { ctl.target.copy(T); cam.position.copy(P); ctl.update(); return; } const a = ctl.target.clone(), b = cam.position.clone(), me = camTw = {}; tween(d, u => { if (camTw !== me) return; ctl.target.lerpVectors(a, T, u); cam.position.lerpVectors(b, P, u); }).then(() => { if (camTw === me) camTw = null; }); }
// What the camera is sharp on: the thing it looks at, or the open side of the case
function sharp(n) { if (held || ['held', 'lap', 'screen', 'side', 'top'].includes(n)) view.focus.set(...(held ? stagePos() : frame(n).t)); else view.focus.set(.1, 2.5, sel().case ? K.caseDim(sel().case).zd : 2); }
const VIEWS = ['build', 'face', 'inside', 'front', 'rear']; let vi = 0;

/* The hands-on steps for the parts that are in: st = by hand, sc = screw, cb = cable */
function tasks() {
  const s = sel(), sp = K.spots(s), L = [], o = (v, x, y, z) => V(v.x + x, v.y + y, v.z + z), b = sp.board, D = S.done; if (!s.case) return L; const d = K.caseDim(s.case), R = (y, z, x = -2.2) => V(x, y, z), bh = s.board && K.boardDim(s.board).h, Y = K.layout(s.board, s.cooler), real = s.board?.socket === 'AN4', PS = isReal(s.psu) ? s.psu : { ac: [.52, 1.2], sw: [.52, .82] }, PQ = (y, z) => d.rear ? [.5 + z - .12, .06 - .72 * (y - .1)] : [y, z], add = (id, label, at, why, back) => L.push({ id, label, at, why, back });
  add('st-panel', 'Glass side panel off', V(d.xb, d.H - .45, d.zd), 'Two thumbscrews at the back, then it lifts away'); if (!D['st-panel']) return L;
  if (s.board) { K.screwSpots(s.board).forEach(([x, y], i) => add('sc-b' + i, 'Motherboard screw', o(b, x, y, .02))); add('st-open', 'Lift the socket lever', o(b, ...Y.lever, .15), real ? 'Frees the pins so the processor can drop in' : 'Opens the metal plate over the socket'); const [lx, ly, ln] = Y.arm || (s.board.glb ? [1.665, -.68, .48] : [Y.cpu[0] + .31, Y.cpu[1] + .3, .645]); if (s.cpu) add('st-shut', 'Close the socket lever', o(b, lx + .06, ly + .57 * ln, .08 + .8 * ln), real ? 'Grips the processor’s pins' : 'Clamps the processor down'); }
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
function step() { const s = sel(), miss = NEEDED.find(k => !s[k]), T = tasks().filter(t => !S.done[t.id]); for (const [re, h, b, when] of STEPS) { if (when && when !== 'none' && when !== miss && when !== S.tab || when === 'none' && miss) continue; const l = T.filter(t => re.test(t.id)); if (l.length > 2 && re.source === '^sc-c') return { re, h: 'Tighten the cooler a little at a time, from corner to corner.', b: 'Tighten them all', l }; if (l.length) return { re, h, b, l }; } return null; }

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
  for (const [c] of CATS) { const id = s[c]?.id; if (inst[c] && inst[c].id !== id) { inst[c].obj.removeFromParent(); delete inst[c]; for (const k in extra) { extra[k].removeFromParent(); delete extra[k]; } } if (id && !inst[c]) { K.need(s[c]); const obj = K.make(c, s[c], K.caseDim(s.case), K.layout(s.board).sticks); obj.position.copy(sp[c]); rig.add(obj); dirty = true; inst[c] = { id, obj }; if (c === hide) obj.visible = false; } }
  const T = tasks(), ids = new Set([...T.map(t => t.id), 'film', 'st-os', 'st-xmp', 'st-close']); for (const k in S.done) if (!ids.has(k)) delete S.done[k];
  for (const k in extra) if (!S.done[k]) { extra[k].removeFromParent(); delete extra[k]; }
  for (const t of T) if (S.done[t.id] && !extra[t.id] && t.id[1] !== 't') { let o; if (t.id[1] === 'c') { o = K.screw(); o.position.copy(t.at); if (t.back) o.rotation.y = -Math.PI / 2; } else o = cableFor(t.id); rig.add(o); extra[t.id] = o; }
  for (const k of ['st-open', 'st-shut', 'st-ram', 'sc-m', 'st-cover', 'st-switch']) if (!(k === 'st-open' && S.done['st-shut'])) pose(k, S.done[k] ? 1 : 0);
  if (S.usb.at === 'pc' && !s.case) S.usb.at = 'desk'; if (stk && !busy && S.usb.at !== 'lap') lay(stk, S.usb.at, usbPort());
  blob.visible = !!(s.cpu && S.paste > 0 && !s.cooler); if (s.cpu) { blob.position.copy(sp.cpu).add(V(0, 0, sp.cooler.z - sp.cpu.z)); const k = Math.sqrt(S.paste) * 1.5; blob.scale.set(k, k, .25 + S.paste * .5); }
  const d = part3('case', 'door'); if (d && !doorBusy) { d.visible = !S.done['st-panel'] || !!S.done['st-close']; d.position.set(0, 0, K.caseDim(s.case).zd + .03); } stir = 6; dress(rig); boxUp(s);
}
// How open each side of the case is to light, and what colour it is
const OPEN = { o11: [1, .92, .3], y60: [1, .92, .3], north: [1, .3, .3], h5: [1, .28, .3], airflow: [1, .34, .34], pop: [1, .22, .28], q300: [1, .3, .3] };
function boxUp(s) { const c = s.case; U.pcOn.value = c ? 1 : 0; if (!c) return; const d = K.caseDim(c), shut = !S.done['st-panel'] || S.done['st-close'], o = OPEN[c.front] || [1, .3, .3]; U.pcA.value.set(d.xb, -.085, -.3); U.pcB.value.set(d.xf, d.H, d.zd + .04); U.opn.value.set(shut ? .72 : 1, o[1], o[2]); U.pcCol.value.set(c.body); U.inCol.value.set(c.inner).lerp(new THREE.Color('#1a1b1d'), .35); if (last) sharp(last); }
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
// Nothing in the hand any more: the camera is sharp on the case again
function refocus() { if (last === 'held') look('build'); else { view.dof = LENS[last] || .03; sharp(last); } }
function letGo() { if (!held) return; drop(held.pivot); held = null; refocus(); drop(ghost); ghost = null; stir = 6; }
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
  sync(); const obj = K.makeShow === undefined ? null : cat === 'fans' ? K.makeShow(cat, p) : K.make(cat, p, dim(), sticks), piv = new THREE.Group(), bb = new THREE.Box3().setFromObject(obj), c = bb.getCenter(V(0, 0, 0)); obj.position.sub(c); piv.add(obj); let film; if (cat === 'cooler') { film = K.film(); film.position.set(-c.x, -c.y, -c.z - .012); piv.add(film); } dress(piv); scene.add(piv);
  const H = K.HOLD[cat], k = H.s * stageK(), sp = K.spots({ ...sel(), [cat]: p })[cat], to = cat === 'fans' ? dim().side ? V(dim().xf - .68, dim().H / 2, .6) : V(dim().xf - .2, dim().H / 2, 1) : sp.clone().add(c); held = { cat, id, p, film, pivot: piv, to, rot: new THREE.Euler(...(film ? [.2, -2.3, 0] : H.rot)), k, drag: false, size: bb.getSize(V(0, 0, 0)).length() / 2, in: V(...H.in) };
  piv.position.copy(stagePos()).add(V(0, 1.4, 0)); piv.rotation.copy(held.rot); piv.scale.setScalar(k); const h0 = held; tween(.5, u => { if (held === h0 && !h0.drag) piv.position.copy(stagePos()).add(V(0, (1 - u) * 1.4, 0)); });
  ghost = K.make(cat, p, dim(), sticks); const gd = ghost.getObjectByName('covers'); if (gd) gd.visible = false; ghostly(ghost); ghost.position.copy(sp); rig.add(ghost); look(film ? 'held' : 'build'); view.dof = Math.max(view.dof, .055); ui();
}
// Takes the plastic film off a new cooler, then turns the cooler round
async function peel() {
  const h = held, f = h?.film; if (!f) return; h.film = null; sfx.out(); ui(); const p = f.position.clone(), k = f.children.map(m => m.material.opacity), a = [h.rot.x, h.rot.y], b = K.HOLD.cooler.rot;
  await tween(.75, u => { f.position.set(p.x - u * .7, p.y + u * .9, p.z - u * 1.1); f.rotation.set(u * .5, -u * 1.7, u * .9); f.scale.setScalar(1 - u * .25); f.children.forEach((m, i) => { m.material.opacity = k[i] * (1 - Math.max(0, u - .5) * 2); }); }, u => u * u * (3 - 2 * u));
  f.removeFromParent(); f.children.forEach((m, i) => { m.material.opacity = k[i]; }); if (held !== h) return; look('build'); view.dof = Math.max(view.dof, .055); tween(.6, u => { if (held === h) h.rot.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, b[2] * u); });
}
async function fit() {
  if (!held || busy) return; busy = true; const h = held, o = h.pivot; if (last === 'held') look('build'); drop(ghost); ghost = null; ui();
  const p0 = o.position.clone(), q0 = o.quaternion.clone(), k0 = o.scale.x, mid = h.to.clone().add(h.in), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, h.cat === 'fans' && !dim().side ? -Math.PI / 2 : 0, 0)), lift = Math.min(1, p0.distanceTo(mid) * .15);
  await tween(.65, u => { o.position.lerpVectors(p0, mid, u); o.position.y += Math.sin(u * Math.PI) * lift; o.quaternion.slerpQuaternions(q0, q1, u); o.scale.setScalar(k0 + (1 - k0) * u); stir = 3; });
  await tween(.32, u => { o.position.lerpVectors(mid, h.to, u); stir = 3; }, u => u * u); sfx.fit(); S.parts[h.cat] = h.id; if (h.film) S.done.film = 1; drop(o); held = null; refocus(); sync(); busy = false; next(h.cat);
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
  if (busy || on) return; letGo(); const s = sel(), me = ++run, T = tasks(), miss = id => T.some(t => t.id.startsWith(id) && !S.done[t.id]), m = grade(), first = runW() < 11 ? 'front' : 'power'; look(first); sfx.power(); on = {}; note = 'You press the power button…'; ui(); await wait(800); if (me !== run) return;
  const dead = miss('cb-ac') ? 'Nothing at all. The wall lead isn’t plugged in.' : miss('st-switch') ? 'Nothing at all. The switch on the back of the power supply is off.' : miss('cb-atx') ? 'Nothing at all. The 24-pin board power cable isn’t plugged in.' : miss('cb-fp') ? 'Nothing at all. The power button’s wires aren’t on the board.' : ''; if (dead) { on = null; note = dead; sfx.no(); S.tab = 'wires'; return ui(); }
  on.full = true; fanHum(m.noise); if (first !== 'power') { await wait(1700); if (me !== run) return; look('power', 1.1); } const L = [['Motherboard', `${s.board.brand} ${s.board.name}`]]; let bad;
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
  scr.show(bad ? 'fail' : 'post', { lines: L, total: 8, maker: s.board.brand, title: bad?.[0], why: bad?.[1] }); sfx.beep(bad ? 3 : 1); await wait(L.length * 250 + 900); if (me !== run) return;
  if (bad) { note = `${bad[0]}. ${bad[1]}`; S.tab = 'wires'; on.bad = true; sfx.no(); return ui(); }
  if (!S.done['st-os']) { on.setup = true; note = ''; bios(); return ui(); } S.mode === 'free' ? desktop(me) : bench(me);
}
// Free builds start up to a desktop you can sit down and use
function desktop(me, now) { on.m = grade(); note = 'It’s up and running. Sit down and use it.'; scr.show('win', { look: os.glance('pc') }); ui(); if (now) return use(); sfx.win(); setTimeout(() => { if (me === run && !$('dlg').open) use(); }, 1100); }
function use(cold) {
  if (!on?.m || S.mode !== 'free' || os.isOpen()) return; const again = f => { fanHum(0); powerOff(); f(); };
  os.start({ spec: sel(), m: on.m, cold: cold === true, ...desk('pc'), leave: () => { note = ''; scr.show('win', { look: os.glance('pc') }); ui(); }, bench: () => bench(run), off: () => again(() => { look('build'); ui(); }), restart: () => again(powerOn) });
}
// A photo of the PC as it stands on the desk, for the computers' own programs
function picture(v) { const was = last, c = $('gl'), o = document.createElement('canvas'), k = Math.min(1, 1200 / c.width); look(v, 0); R.shadowMap.needsUpdate = true; view.stir(); for (let i = 0; i < (view.q > 1 ? 24 : 1); i++) view.render(0, false); o.width = c.width * k; o.height = c.height * k; o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); look(was, 0); return o.toDataURL('image/jpeg', .9); }
// A photo of one part, for shops and reviews on the web. It is taken when somebody first looks at it.
const orders = []; let taking = false;
function shot(cat, id) { const p = PARTS[cat] && part(cat, id); if (!p) return null; const c = el('canvas', { width: 372, height: 372 }); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${p.brand} ${p.name}`); orders.push({ c, from: thumb(cat, p), p }); if (!taking) { taking = true; setTimeout(develop, 30); } return c; }
function develop() { const left = new Set(queue.map(j => j.c)); for (let i = orders.length; i--;) { const o = orders[i]; if (!left.has(o.from)) { const f = o.from, n = o.c.width = o.c.height = f.width; o.c.getContext('2d').drawImage(f, 0, (f.height - n) / 2, n, n, 0, 0, n, n); o.c.classList.toggle('wide', o.from.classList.contains('wide')); if (K.need(o.p)) orders.push({ ...orders.splice(i, 1)[0], late: 1 }); else orders.splice(i, 1); } } if (queue.length && covered()) shoot(); taking = orders.length > 0; if (taking) setTimeout(develop, queue.length ? 20 : 400); }

/* The laptop and the USB stick. A new PC has no Windoze on it. The laptop downloads it and writes it on the stick, and the PC starts from that. */
let lap = null, stk = null, setting = null, aside = 0;
// The computer on the screen covers the desk, except while something on the desk is being moved
const covered = () => (os.isOpen() || !!setting) && !aside, slowly = (d, f, e) => tween(d, u => { f(u); stir = 3; }, e), pause = s => wait(calm ? 60 : s * 1000);
async function things(both) {
  if (!stk) { stk = await stick(); if (stk) { dress(stk); scene.add(stk); lay(stk, S.usb.at, usbPort()); stir = 6; } }
  if (both && !lap) { lap = await laptop(); if (lap) { lap.visible = false; scene.add(lap); } } return both ? lap && stk : stk;
}
const move = to => stk ? carry(stk, to, usbPort(), slowly) : pause(.4), lid = u => lap?.open(u), screenOn = u => lap?.glow(u);   // everything still works if a model did not load
async function behind(f) { const e = $('boot') || $('pc'); e?.classList.add('away'); aside++; view.stir(); try { await pause(.25); await f(); } finally { aside--; e?.classList.remove('away'); } }
const desk = who => ({ photo: picture, pic: shot, usb: S.usb, wrote: save, plug: () => plug(who), eject: go => unplug(go, who) });
const lapView = () => { if (!lap) return; const p = () => { scr.desktop(lap.cv.getContext('2d'), 1280, 720, { ...os.glance('lap'), note: S.usb.os ? null : NOTE }, () => { p(); view.stir(); }); lap.picture(); }; p(); };
async function openLaptop() {
  if (busy || os.isOpen() || setting) return; letGo(); busy = true; note = 'Getting the laptop out…'; ui(); if (!await things(1)) { busy = false; note = ''; ui(); return useLaptop(); }
  look('lap', .9); lapView(); if (!lap.visible) { lap.visible = true; lap.open(0); lap.glow(0); await slowly(.8, u => lap.slide(u), u => 1 - (1 - u) ** 3); sfx.fit(); }
  await slowly(.9, u => lap.open(u)); slowly(.35, u => lap.glow(u)); look('screen', .95); await pause(.95); busy = false; note = ''; useLaptop();
}
function useLaptop(cold) { os.start({ who: 'lap', ...LAPTOP, cold, mine: { spec: sel(), m: ready(sel()) ? grade() : null }, ...desk('lap'), leave: shutLaptop, off: shutLaptop, restart: () => useLaptop(true), bench() {} }); }
async function shutLaptop() { busy = true; ui(); lapView(); look('lap', .8); await pause(.25); screenOn(0); await slowly(.7, u => lid(1 - u)); sfx.fit(); busy = false; back2(); }
// Back to the PC's own screen after something was done on the desk
function back2() { if (on?.setup) bios(); look(on ? 'power' : 'build'); save(); ui(); }
async function plug(to) { if (aside || S.usb.at === to) return; await things(); await behind(async () => { look(to === 'pc' ? 'top' : 'side', .7); await pause(.6); await move(to); sfx.fit(); S.usb.at = to; await pause(.3); look(to === 'pc' ? 'power' : 'screen', .7); await pause(.6); }); save(); os.plugged(); }
async function unplug(go, who) {
  if (go) { os.close(); return toPC(); } S.usb.at = 'desk'; save(); await things(); await behind(async () => { look(who === 'pc' ? 'top' : 'side', .7); await pause(.55); await move('desk'); look(who === 'pc' ? 'power' : 'screen', .7); await pause(.6); });
}
// Out of the laptop, or off the desk, and into the top of the PC
async function toPC() {
  if (busy) return; busy = true; note = 'Putting the stick in the PC…'; ui(); await things(); const was = S.usb.at === 'lap'; look(was ? 'side' : 'top', .8); await pause(was ? .7 : .4); const c = move('pc'); await pause(.4); if (was) look('top', .9); if (lap?.visible) { screenOn(0); slowly(.7, u => lid(1 - u)); } await c; sfx.fit(); S.usb.at = 'pc'; await pause(.35); busy = false; note = ''; back2();
}
async function stickOut() { if (busy) return; busy = true; note = ''; look('top', .7); ui(); await things(); await pause(.55); await move('desk'); S.usb.at = 'desk'; busy = false; back2(); }
async function bootStick() {
  const me = run, s = sel(); busy = true; note = 'Starting from the stick…'; ui(); look('power'); sfx.beep(1); scr.show('usb', { lines: [`${s.board.brand} ${s.board.name}`.toUpperCase(), `${s.cpu.brand} ${s.cpu.name}, ${s.ram.gb} GB ${s.ram.mem}`] }); await pause(1); busy = false; if (me !== run) return ui();
  setting = setupPC({ spec: s, usb: S.usb, last: S.last, pull: () => behind(async () => { scr.show('setup'); note = 'Pulling the stick out…'; ui(); look('top', .7); await pause(.55); await move('desk'); S.usb.at = 'desk'; save(); look('power', .6); await pause(.5); }),
    quit: () => { setting = null; powerOff(); note = 'You switched it off before Windoze was on it.'; look('build'); ui(); },
    done: A => { setting = null; S.done['st-os'] = 1; S.last = A; on = { full: true }; if (lap) lap.visible = false; stir = 6; if (S.mode === 'free') { os.wipe(); Object.assign(os.snapshot('pc'), { act: A.key ? 1 : 0, ed: A.ed, lang: A.lang }); } save(); S.mode === 'free' ? desktop(me, true) : bench(me); } }); ui();
}
const bios = () => {
  const s = sel(), U = S.usb, inn = U.at === 'pc', d = S.done['st-os'], x = S.done['st-xmp']; scr.show('bios', { maker: s.board.brand, board: `${s.board.brand} ${s.board.name}`, rows: [['Processor', `${s.cpu.brand} ${s.cpu.name}`], ['Memory', `${s.ram.gb} GB ${s.ram.mem}`], ['Memory speed', x ? `${s.ram.mhz} MHz, profile on` : `${s.ram.mem === 'DDR4' ? 2133 : 4800} MHz, profile off`, x ? 2 : 1], ['Drive', `${s.storage.brand} ${s.storage.name}${d ? '' : ', empty'}`], ['Starts from', d ? 'Windoze 11 on the drive' : inn && U.os ? 'USB stick, Windoze 11 Setup' : inn ? 'Nothing. The USB stick is empty' : 'Nothing. No Windoze found', d || inn && U.os ? 2 : 3]] });
};
async function bench(me) { const m = grade(); note = 'It works. Running the benchmark…'; ui(); scr.show('bench', { fps: m.fps.cinder, cpuT: m.cpuT, gpuT: m.gpuT, dur: 8 }); await wait(8200); if (me !== run) return; scr.show('desk', { score: m.score, look: S.mode === 'free' ? os.glance('pc') : { ...os.glance('pc'), wall: `img/wall/${room.meta.paper}.webp`, items: os.glance('pc').items.slice(1, 3) } }); on.m = m; note = ''; sfx.win(); ui(); await wait(900); if (me === run) results(); }
const star = n => { const d = el('div', { className: 'stars', role: 'img', 'aria-label': `${n} of 5 stars` }); d.innerHTML = Array.from({ length: 5 }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}"><path d="M12 1.6l3.1 6.8 7.4.8-5.5 5 1.5 7.3L12 17.8l-6.5 3.7L7 14.2l-5.5-5 7.4-.8z"/></svg>`).join(''); return d; };
const fmt = (r, v) => v == null ? '' : r.unit === '£' ? '£' + v.toLocaleString('en-GB') : `${v}${r.unit ? ' ' + r.unit : ''}`;
const ready = b => NEEDED.every(c => b[c]);
// Every wish of the job with its number so far. Most numbers need a whole PC, so they stay open until then.
function checks() {
  const b = sel(), all = ready(b), m = all ? measure(b, S.paste || .5, { film: S.done.film, slowRam: S.done['st-os'] && !S.done['st-xmp'] }) : null;
  return way(S).req.map(r => { const v = r.get(b, m), known = v != null && !(r.unit === '£' && !v), ok = known && r.ok(v, b, m); return { r, v, known, ok, m, open: known && !ok && !all && r.k === 'glow' }; });
}
function reqLi(c) { const no = c.known && !c.ok && !c.open, why = no && c.m ? reason(c.r, c.v, sel(), c.m) : ''; return el('li', { className: c.known && !c.open ? c.ok ? 'ok' : 'no' : '' }, el('i', { className: 'tick' }), el('span', {}, el('span', { className: 'lb', textContent: c.r.label }), el('span', { className: 'tg', textContent: c.r.tag }), why ? el('small', { textContent: why }) : ''), c.known ? el('b', { textContent: fmt(c.r, c.v) }) : ''); }
function results() {
  const m = on.m, D = $('dbody'), loose = tasks().filter(t => t.id !== 'st-close' && !S.done[t.id]).length, top = 400, J = JOBS[S.job]; D.replaceChildren();
  const nums = el('div', { className: 'nums' }, ...[[m.cpuT + ' °C', 'processor'], [m.gpuT + ' °C', 'graphics'], [m.noise + ' dB', 'noise'], [m.watts + ' W', 'under load']].map(([a, b]) => el('div', {}, el('b', { textContent: a }), el('span', { textContent: b })))), bars = Object.entries(GAMES).map(([k, n]) => el('div', { className: 'bar' }, el('span', { textContent: n }), el('i', { style: `--v:${Math.min(100, m.fps[k] / top * 100)}%` }), el('b', { textContent: m.fps[k] + ' fps' }))), rb = el('div', { className: 'bar' }, el('span', { textContent: 'Render score' }), el('i', { style: `--v:${Math.min(100, m.render / 1.5)}%` }), el('b', { textContent: m.render })), tip = S.done.film ? 'The plastic film is still under the cooler. It is roasting.' : !S.done['st-xmp'] ? 'The memory profile is off, so the memory runs slowly. You can turn it on in setup.' : S.paste < .3 ? 'A little more paste would run cooler.' : S.paste > .75 ? 'Less paste would run cooler.' : '';
  if (S.mode === 'free') D.append(el('h2', { textContent: `${m.score.toLocaleString('en-GB')} points` }), nums, ...bars, rb, el('p', { textContent: tip }), el('div', { className: 'btns' }, btn('Keep building', () => $('dlg').close(), 1)));
  else {
    const W = way(S), C = checks(), key = `${S.job}.${S.opt}`, n = stars(C, loose), was = S.won[key] || 0, pay = Math.max(0, Math.round(W.fee * (n - was) / 5)), F = C.every(c => c.ok) ? null : fix(S, sel());
    const hand = () => { S.bank += pay; S.won[key] = Math.max(was, n); S.stars[S.job] = Math.max(S.stars[S.job] || 0, n); $('dlg').close(); save(); if (n < 3) return J3.briefs(); const nx = JOBS.findIndex((_, j) => j > S.job && best(S, j) < 3); if (nx > 0) start('job', nx); else J3.briefs(); save(); };
    D.append(el('h2', { textContent: n > 4 ? `${J.who} loves it` : n > 2 ? `${J.who} will take it` : dear(C) ? `Too expensive for ${J.who}` : `${J.who} isn’t happy yet` }), star(n), F ? el('div', { className: 'fix' }, el('span', { textContent: F.text }), btn(F.tab ? 'Show me' : 'PCs that work', () => { $('dlg').close(); powerOff(); F.tab ? toTab(F.tab) : J3.ideas(); })) : '', nums, ...bars, rb, el('h3', { textContent: `What they asked for: ${W.name.toLowerCase()}` }), el('ul', {}, ...C.map(reqLi)), loose ? el('p', { textContent: `${loose} ${loose > 1 ? 'things were' : 'thing was'} left loose or unplugged, which cost a star.` }) : '', tip ? el('p', { textContent: tip }) : '', el('div', { className: 'btns' }, btn(pay ? `Hand it over for £${pay}` : 'Hand it over', hand, n > 2), btn('Keep working on it', () => $('dlg').close(), n < 3)));
  }
  $('dlg').showModal();
}

/* Dialogs */
function start(mode, j = 0, o = nextWay(S, j), quiet) { powerOff(); if (mode === 'free') os.wipe(); letGo(); S.usb.at = 'desk'; if (lap) lap.visible = false; Object.assign(S, { mode, job: j, opt: o, parts: {}, done: {}, paste: 0, tab: 'case', want: null }); hist = []; note = ''; document.body.className = ''; sync(); size(); look('build', 1.2); ui(); if (mode === 'job' && !quiet) J3.brief(); }
const toTab = k => { S.tab = k; note = ''; settle(); }, J3 = dialogs({ S: () => S, $, el, btn, star, checks, reqLi, sel, start, ui, want: ids => { S.want = { ids, tag: 'on your list' }; if (ids.case) S.look[part('case', ids.case).base] = ids.case; toTab(ORDER.find(c => ids[c] && S.parts[c] !== ids[c]) || 'wires'); save(); } });
function workshop() {
  const D = $('dbody'), again = () => { save(); workshop(); ui(); }; D.replaceChildren(el('h2', { textContent: 'Workshop' }), el('p', { textContent: 'Pick a setup to build in. They are all free.' }), setups());
  const own = el('div', { id: 'paint', hidden: S.room.setup !== 'workshop' }, el('p', { textContent: `The Workshop can be painted. You have £${S.bank} from finished jobs to spend on it.` })); D.append(own);
  for (const [k, n] of [['wall', 'Wall'], ['bench', 'Bench'], ['mat', 'Bench mat']]) own.append(el('h3', { textContent: n }), el('div', { className: 'sw' }, ...ROOM[k].map(o => { const got = !o.price || S.owned[o.id]; return el('button', { 'aria-pressed': S.room[k] === o.id, disabled: !got && S.bank < o.price, onclick: () => { if (!got) { S.bank -= o.price; S.owned[o.id] = 1; } S.room[k] = o.id; paintRoom(); sfx.fit(); again(); } }, el('i', { style: `background:${k === 'bench' ? { walnut: '#6e4327', oak: '#c79a5e', ebony: '#2c2320' }[o.id] : o.c}` }), got ? o.name : `${o.name}, £${o.price}`); })));
  const q = el('select', { id: 'quality' }, ...[['auto', 'Automatic'], ['high', 'High'], ['low', 'Low']].map(([v, t]) => el('option', { value: v, textContent: t }))); q.value = S.quality; q.onchange = () => { S.quality = q.value; quality = 2; size(); save(); };
  D.append(el('h3', { textContent: 'Settings' }), el('div', { className: 'btns', style: 'align-items:center;margin-top:0' }, btn(S.sound ? 'Sound is on' : 'Sound is off', () => { S.sound = audio.on = !S.sound; if (!S.sound) fanHum(0); again(); }), el('label', {}, 'Graphics quality ', q)), el('div', { className: 'btns' }, btn('Done', () => $('dlg').close(), 1), btn('Jobs', briefs))); if (!$('dlg').open) $('dlg').showModal();
}

/* Panel and dock */
const spec = {
  case: p => `${p.forms.at(-1) === 'ATX' ? 'Any board' : 'mATX boards only'}, cards to ${p.gpu} mm. ${p.note}.`, board: p => `${p.form}, socket ${p.socket}, ${p.mem} memory. Feeds up to ${p.vrm} W.`, cpu: p => `Socket ${p.socket}, ${p.cores} cores, ${p.tdp} W. Games ${p.g}, work ${p.m}.`, cooler: p => `${{ low: 'Low fan', tower: 'Tower', twin: 'Double tower', aio: 'Liquid loop' }[p.kind]}, handles ${p.cap} W. ${p.db} dB, ${p.h} mm.`,
  ram: p => `${p.gb} GB ${p.mem} at ${p.mhz} MHz.${p.glow ? ' Lit.' : ''}`, storage: p => `${p.tb} TB, ${p.mbs.toLocaleString('en-GB')} MB/s. ${p.kind === 'm2' ? 'Mounts on the board, no cables.' : p.kind === 'hdd' ? 'Spinning disk, audible.' : 'Needs a cable.'}`, gpu: p => `Speed ${p.g}, ${p.tdp} W, ${p.len} mm.${p.glow ? ' Lit.' : ''}`, psu: p => `${p.w} W, ${p.db} dB.`, fans: p => `${p.n} fans, ${p.db} dB.${p.glow ? ' Lit.' : ''}`,
};
const thumbs = {}, queue = [];
function thumb(cat, p) { return thumbs[p.id] ??= (() => { const c = el('canvas', { width: 372, height: 372 }); c.setAttribute('aria-hidden', 'true'); queue.push({ c, cat, p }); return c; })(); }
let TS, TC, TV;
function studio() {
  // A photo studio: soft boxes all round, seen only in reflections
  const st = new THREE.Scene(), pan = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); st.add(m); };
  st.add(new THREE.Mesh(new THREE.BoxGeometry(24, 16, 24), new THREE.MeshBasicMaterial({ color: '#4b4d50', side: THREE.BackSide }))); pan(10, 4, 1, 7, 3, '#fff6ea', 6.5); pan(2.4, 9, -9.5, 1.5, 4, '#dfeaf6', 4.5); pan(2.6, 9, 10, 2, 5, '#fff0dc', 5); pan(8, 1.6, 0, 3, 11, '#ffffff', 3.4); pan(24, 24, 0, -7.9, 0, '#75726d', 1);
  TS = new THREE.Scene(); const pm = new THREE.PMREMGenerator(R); TS.environment = pm.fromScene(st, .02).texture; pm.dispose(); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128; const a = g.createRadialGradient(58, 50, 6, 64, 64, 96); a.addColorStop(0, '#d4d6d6'); a.addColorStop(.6, '#a3a6a8'); a.addColorStop(1, '#6c7074'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); TS.background = new THREE.CanvasTexture(c); TS.background.colorSpace = THREE.SRGBColorSpace; TS.backgroundIntensity = 1.15;
  const l = new THREE.SpotLight('#fff3e2', 420, 0, .5, .8, 2); l.position.set(4.5, 9, 9); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0004; l.shadow.normalBias = .02; l.shadow.camera.near = 4; l.shadow.camera.far = 24; l.userData.soft = .9; TS.add(l, l.target); TC = new THREE.PerspectiveCamera(24, 1, .05, 60); TV = new View(R, TS, TC, true); TV.lamps = [l]; TV.look = { ...TV.look, exposure: 1.5, contrast: .42, sat: 1.08, vig: .18, bloom: .05, grain: 0 }; { const n = S.quality === 'low' ? 372 : 480; TV.size(n, n, 1, S.quality === 'low' ? 1 : 2); }
}
// Where the camera stands for each kind of part, to show its best side
const SIDE = { case: [1.15, .32, 1], board: [.36, .3, 1], cpu: [.3, .32, 1], cooler: [.32, .32, 1], ram: [.32, .3, 1], storage: [.36, .36, 1], gpu: [.66, .36, 1], psu: [.62, .4, 1], fans: [.5, .3, 1] };
// Look at a part from one side, from just close enough that it fills the photo. Tells how wide it is there, compared with the photo
function portrait(g, dir, ax = 1) {   // ax: how much of the width it may use, when the photo is a tall one
  const P = [], inv = new THREE.Matrix4(), t = Math.tan(TC.fov * Math.PI / 360) * .9, C = V(0, 0, 0), D = V(...dir).normalize(), R0 = V(0, 0, 0), U0 = V(0, 0, 0); let d = 20, wide = 0; g.updateMatrixWorld(true);
  g.traverseVisible(o => { if (!o.isMesh) return; if (o.isInstancedMesh && !o.boundingBox) o.computeBoundingBox(); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const { min: a, max: b } = o.isInstancedMesh ? o.boundingBox : o.geometry.boundingBox; for (let i = 0; i < 8; i++) P.push(V(i & 1 ? b.x : a.x, i & 2 ? b.y : a.y, i & 4 ? b.z : a.z).applyMatrix4(o.matrixWorld)); });
  for (let n = 0; n < 6; n++) {
    TC.position.copy(C).addScaledVector(D, d); TC.lookAt(C); TC.updateMatrixWorld(); inv.copy(TC.matrixWorld).invert(); const m = [9, 9, -9, -9], q = V(0, 0, 0);
    for (const p of P) { q.copy(p).applyMatrix4(inv); const z = Math.max(.05, -q.z), x = q.x / z, y = q.y / z; m[0] = Math.min(m[0], x); m[1] = Math.min(m[1], y); m[2] = Math.max(m[2], x); m[3] = Math.max(m[3], y); }
    R0.setFromMatrixColumn(TC.matrixWorld, 0); U0.setFromMatrixColumn(TC.matrixWorld, 1); C.addScaledVector(R0, (m[0] + m[2]) / 2 * d).addScaledVector(U0, (m[1] + m[3]) / 2 * d); const w = (m[2] - m[0]) / 2, h = (m[3] - m[1]) / 2; wide = w / t; d *= Math.max(w / ax, h) / t;
  }
  TC.position.copy(C).addScaledVector(D, d); TC.lookAt(C); TC.updateMatrixWorld(); return wide;
}
function shoot() {
  const j = queue.shift(); if (!j) return; const nd = K.need(j.p); if (nd) nd.then(g => g && queue.push(j)); if (!TS) studio();
  const o = K.makeShow(j.cat, j.p), g = new THREE.Group(), was = [U.pcOn.value, U.scrC.value.clone()], dr = o.getObjectByName('door'); if (dr) dr.visible = false; g.add(o); dress(g); TS.add(g); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(V(0, 0, 0)), r = b.getSize(V(0, 0, 0)).length() / 2; g.position.copy(c).negate(); const px = S.quality === 'low' ? 372 : 480, hi = j.cat === 'case' ? 1.85 : 1, H = Math.round(px * hi); if (TV.w !== px || TV.h !== H) { TV.size(px, H, 1, S.quality === 'low' ? 1 : 2); TC.aspect = px / H; TC.updateProjectionMatrix(); } j.c.classList.toggle('wide', portrait(g, SIDE[j.cat], hi > 1 ? .8 / hi : 1) > .74 && hi === 1);   // cases get a tall photo, like their cards
  const lamp = TV.lamps[0], k = Math.max(.35, r / 3); lamp.position.set(4.5, 9, 9).multiplyScalar(k); lamp.intensity = 420 * k * k; lamp.shadow.camera.near = 6 * k; lamp.shadow.camera.far = 20 * k; lamp.shadow.normalBias = .02 * k; lamp.userData.soft = .9 * k;
  U.pcOn.value = 0; U.scrC.value.setRGB(0, 0, 0); const lt = j.p.glow ? .9 : 0; for (const m of K.lit) paintGlow(m, (.55 + (m.userData.i || 0) * .28) % 1, .9, lt); if (j.cat === 'cooler') K.lcd.draw(1500, { on: 1, temp: 38, hue: 200 }); TV.stir(); for (let i = 0; i < (S.quality === 'low' ? 1 : 14); i++) { R.shadowMap.needsUpdate = true; TV.render(0, false); } [U.pcOn.value] = was; U.scrC.value.copy(was[1]); TV.read(j.c); TS.remove(g); lights(performance.now() / 1000); if (j.cat === 'cooler') K.lcd.draw(1500, { on: power, temp: 38, hue: S.light.hue }); R.shadowMap.needsUpdate = true; view.stir();
}
function ui(toWires) {
  if (toWires && !tasks().some(t => !S.done[t.id]) && ready(sel())) S.tab = 'wires'; const b = sel(), T = tasks(), open = T.filter(t => !S.done[t.id]); save(); if (S.mode === 'title') return;
  const J = JOBS[S.job], W = way(S), job = S.mode === 'job', C = job ? checks() : [], c = cost(b), F = job && !busy && !held && C.some(c => !c.ok) ? fix(S, b) : null; $('jobname').textContent = S.mode === 'job' ? J.title : 'Free build'; $('jobsum').textContent = S.mode === 'job' ? `£${c.toLocaleString('en-GB')} of £${W.budget.toLocaleString('en-GB')}` : `£${c.toLocaleString('en-GB')} of parts`; $('bank').textContent = '£' + S.bank; $('undo').disabled = !hist.length || busy; $('reqs').replaceChildren(...(job ? [el('li', { className: 'way0' }, el('b', { textContent: W.name }), el('span', { className: 'hard h' + S.opt, textContent: HARD[S.opt] })), ...C.map(reqLi), F && el('li', { className: 'fix' }, el('span', { textContent: F.text }), btn(F.tab ? 'Show me' : 'PCs that work', () => F.tab ? toTab(F.tab) : J3.ideas()))].filter(Boolean) : [])); $('reqs').hidden = !job;
  const tabs = [...CATS, ['wires', 'Wiring'], ['lights', 'Lights']], old = document.activeElement?.dataset?.tab; $('tabs').replaceChildren(...tabs.map(([k, n]) => el('button', { innerHTML: TAB[k] + n, 'data-tab': k, className: (k === 'wires' ? T.length && !open.length : S.parts[k]) ? 'done' : '', 'aria-current': S.tab === k, onclick: () => { S.tab = k; ui(); } }))); if (old) $('tabs').querySelector(`[data-tab=${old}]`)?.focus(); const cur = $('tabs').querySelector('[aria-current=true]'), tb = $('tabs'); if (cur && tb.scrollWidth > tb.clientWidth) tb.scrollLeft = cur.offsetLeft - tb.offsetLeft - 80;
  const Ls = $('list'), key = S.tab + S.mode, keep = Ls.dataset.k === key ? [Ls.scrollTop, Ls.scrollLeft] : [0, 0]; Ls.dataset.k = key;
  if (S.tab === 'wires') {
    const rows = new Map(); for (const q of T) { const k = q.id.startsWith('sc-') ? q.id.replace(/\d+$/, '') : q.id; (rows.get(k) || rows.set(k, []).get(k)).push(q); }
    const L = [...rows].map(([k, l]) => ({ k, l, left: l.filter(q => !S.done[q.id]).length })).sort((x, y) => !x.left - !y.left);
    Ls.replaceChildren(...(L.length ? L.map(({ k, l, left }) => { const q = l[0], kind = q.id[1]; return el('div', { className: 'row' + (left ? '' : ' ok') }, el('span', {}, el('b', { textContent: l.length > 1 ? `${l.length} ${q.label.toLowerCase()}s` : q.label }), q.why && left ? el('div', { textContent: q.why, style: 'font-size:14px;color:var(--soft)' }) : ''), left ? btn(kind === 't' ? 'Do it' : kind === 'c' ? left > 1 ? `Drive ${left}` : 'Drive' : 'Plug in', () => l.length > 1 ? doAll(new RegExp('^' + k)) : doTask(q.id)) : el('span', { textContent: kind === 't' ? 'Done' : kind === 'c' ? 'Tight' : 'Plugged in' })); }) : [el('p', { textContent: 'Cables and screws show up here once parts are in the case.' })]));
  }
  else if (S.tab === 'lights') {
    const L = S.light, slide = (id, max, v, track, f) => { const r = el('input', { type: 'range', min: 0, max, value: v, id, style: track ? `--track:${track}` : '' }); r.oninput = () => { f(+r.value); L.own = 1; paint(); save(); }; return r; }, deep = slide('deep', 100, Math.round((L.sat ?? .95) * 100), 0, v => { L.sat = v / 100; }), paint = () => deep.style.setProperty('--track', `linear-gradient(90deg,#fff,hsl(${L.hue} 100% 55%))`); paint();
    Ls.replaceChildren(el('div', { className: 'lights' }, el('label', { htmlFor: 'hue', textContent: 'Colour' }), slide('hue', 360, L.hue, 0, v => { L.hue = v; if (L.sat < .15) { L.sat = .95; deep.value = 95; } }), el('label', { htmlFor: 'deep', textContent: 'White to full colour' }), deep, el('label', { textContent: 'Pattern' }), el('div', { className: 'seg' }, ...[['solid', 'Still'], ['wave', 'Wave'], ['breathe', 'Breathe'], ['spectrum', 'Rainbow']].map(([k, n]) => el('button', { textContent: n, 'aria-pressed': L.mode === k, onclick: () => { L.mode = k; ui(); } }))), btn('Match the room', () => { [L.hue, L.sat] = room.meta.rgb; L.own = 0; ui(); }), el('p', { textContent: 'Lit parts glow when the machine is on. They are marked “Lit” in the shop.' })));
  }
  else {
    const want = S.want?.ids[S.tab], base = want?.split(':')[0], K2 = job ? marks(S, b) : null, shown = PARTS[S.tab].map(p0 => S.tab === 'case' ? part('case', b.case?.base === p0.id ? S.parts.case : S.look[p0.id] || p0.id) : p0); const rank = p => want && (p.base || p.id) === base ? 0 : S.parts[S.tab] === p.id ? 1 : clash(S.tab, p, b) ? 4 : K2?.check(p) ? 3 : 2, place = new Map(shown.map(p => [p, rank(p)])); shown.sort((x, y) => place.get(x) - place.get(y));
    const stuck = K2 && !shown.some(p => !clash(S.tab, p, b) && !K2.check(p)), key2 = K2 && !stuck ? el('p', { className: 'key' }, el('i', { className: 'cando' }), 'can finish this job') : null;
    Ls.replaceChildren(...[key2, ...shown.map(p => {
      const inn = S.parts[S.tab] === p.id, why = inn ? '' : clash(S.tab, p, b), weak = S.tab === 'psu' && b.gpu && b.cpu && p.w < watts(b) ? `Too weak: this build draws ${watts(b)} W` : S.tab === 'cooler' && b.cpu && p.cap < b.cpu.tdp ? `May struggle with a ${b.cpu.tdp} W processor` : '', no = K2 && !stuck && !why ? K2.check(p) : '', good = K2 && !stuck && !why && !no, tell = why || weak || no;
      return el('article', { className: 'card' + (inn ? ' in' : '') + (good ? ' good' : '') }, thumb(S.tab, p), good && el('i', { className: 'cando', title: 'This can finish the job' }), el('div', {}, el('small', { textContent: p.brand + (want && (p.base || p.id) === base ? `, ${S.want.tag}` : '') }), el('h3', { textContent: p.name }), tell ? el('p', { className: 'why' + (why || weak ? '' : ' cant'), textContent: tell }) : el('p', { textContent: spec[S.tab](p) }),
        S.tab === 'case' && el('div', { className: 'vers', role: 'group', 'aria-label': `${p.name} versions` }, ...VERSIONS[p.base].map((v, i) => { const q = part('case', versionId(p.base, i)); return el('button', { 'aria-pressed': q.id === p.id, 'aria-label': v.ver, title: v.ver, 'data-ver': q.id, onclick: () => restyle(p.base, i) }, el('i', { style: `background:${q.front === 'north' ? { oak: '#d6ab69', ash: '#2c2826' }[v.v] || '#7a4a2b' : q.body}`, className: q.glow ? 'lit' : '' })); }), el('span', { textContent: p.ver })),
        el('footer', {}, el('b', { textContent: '£' + p.price }), inn ? btn('Take out', () => takeOut(S.tab)) : el('button', { textContent: held?.id === p.id ? 'On the mat' : S.parts[S.tab] ? 'Swap' : 'Pick', disabled: !!why || held?.id === p.id, 'aria-label': `Pick ${p.name}`, onclick: () => pick(S.tab, p.id) }))));
    })].filter(Boolean));
  }
  [Ls.scrollTop, Ls.scrollLeft] = keep;
  // One clear next step
  let h = '', A = []; const g0 = step(), shutLeft = T.find(t => t.id === 'st-close' && !S.done[t.id]), miss = NEEDED.find(k => !b[k]), pasty = b.cpu && !b.cooler && S.tab === 'cooler' && S.done['st-shut'];
  if (busy) h = held ? `Fitting the ${NAMES[held.cat]}…` : note || '';
  else if (held?.film) { h = 'New coolers have a plastic film on the metal base. Peel it off before you fit it.'; A = [btn('Peel it off', peel, 1), btn('Fit it anyway', fit)]; }
  else if (held) { h = `Drag the ${NAMES[held.cat]} onto ${held.cat === 'fans' ? 'their' : 'its'} yellow outline.`; A = [btn('Fit it for me', fit, 1), btn('Put back', () => { letGo(); hist.length && Object.assign(S, JSON.parse(hist.pop())); sync(); ui(); })]; }
  else if (on?.setup) {
    const U = S.usb, x = S.done['st-xmp'], os0 = S.done['st-os'], memory = main => btn(x ? 'Memory profile is on' : 'Turn on memory profile', () => { x ? delete S.done['st-xmp'] : S.done['st-xmp'] = 1; sfx.pick(); bios(); ui(); }, main);
    if (os0) { h = x ? 'The memory profile is on. Save it and the PC starts again.' : 'This is the board’s setup screen. Memory runs slowly until its profile is on.'; A = [btn('Save and restart', () => { powerOff(); powerOn(); }, x), memory(!x)]; }
    else if (U.at === 'pc' && U.os) { h = 'The stick is in. Start the PC from it, and put Windoze on.'; A = [btn('Start from the stick', bootStick, 1), memory(), btn('Take the stick out', stickOut)]; }
    else if (U.os) { h = 'Windoze is ready on the USB stick. Now it goes in the top of the PC.'; A = [btn('Put the stick in the PC', toPC, 1), memory(), btn('Open the laptop', openLaptop)]; }
    else { h = x ? 'It starts, but there is no Windoze on it. Use the laptop to put Windoze on the USB stick.' : 'It starts! This is the board’s setup screen. Memory runs slowly until you turn its profile on.'; A = [btn('Open the laptop', openLaptop, x), memory(!x)]; } if (note) h = note;
  }
  else if (on && !on.bad) { h = note || 'Running well.'; A = [on.m && S.mode === 'free' && btn('Use the computer', () => use(), 1), on.m && btn('Show results', results, S.mode !== 'free'), on.m && !S.done['st-xmp'] && btn('Open setup', () => { on = { full: true, setup: true }; bios(); ui(); }), btn('Power off', () => { powerOff(); look('build'); ui(); })]; }
  else if (pasty) { const good = S.paste >= .3 && S.paste <= .75; h = !S.paste ? 'Hold to squeeze thermal paste onto the processor. Aim for the green.' : good ? 'That’s a good amount. Now pick a cooler.' : S.paste < .3 ? 'A bit thin. Squeeze a little more.' : 'Too much. Wipe it off, or live with a warmer chip.'; const g = el('div', { className: 'gauge', style: `--v:${S.paste * 100}%` }, el('i')); g.id = 'gauge'; const q = el('button', { textContent: 'Hold to squeeze', className: good ? '' : 'main' }); q.onpointerdown = e => { e.preventDefault(); press(); }; q.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(); } }; q.oncontextmenu = e => e.preventDefault(); q.style.touchAction = 'none'; A = [g, S.paste < 1 && q, S.paste > 0 && btn('Wipe off', () => { push(); S.paste = 0; sync(); ui(); })]; if (last !== 'cpu') look('cpu'); }
  else { if (last === 'cpu' && !/^st-(open|shut)|^sc-c/.test(g0?.l[0].id)) look('build');
    if (on?.bad) A.push(btn('Power off and fix', () => { powerOff(); note = ''; settle(); }, 1));
    else if (g0) { h = g0.h; A = [btn(g0.b, () => g0.l.length > 1 || g0.re.source.includes('hdmi') ? doAll(g0.re) : doTask(g0.l[0].id), 1)]; }
    else if (miss) { h = `Next, choose a ${NAMES[miss]}.`.replace('a memory', 'memory') + (job && S.job < 2 && S.tab === miss ? ' A green tick means it can do this job.' : ''); if (S.tab !== miss) A = [btn('Show me', () => { S.tab = miss; settle(); }, 1)]; }
    else if (F?.tab) { $('reqs').querySelector('.fix')?.remove(); h = `Everything is in, but ${J.who} wants more. ${F.text}`; A = [btn('Show me', () => toTab(F.tab), 1)]; }
    else if (shutLeft) { h = 'Everything is in. Test it first, then put the glass back on.'; A = [btn('Put the panel on', () => doTask('st-close'))]; }
    else h = 'Everything is in and connected.'; if (!miss && !on) A.push(btn(g0 ? 'Press power anyway' : 'Press the power button', powerOn, !g0 && !F?.tab)); if (note) h = note + (on?.bad ? '' : ' ' + h); }
  $('hint').textContent = h; $('acts').replaceChildren(...A.filter(Boolean)); pinsUi();
}
function pinsUi() { const g = held || busy || on || S.mode === 'title' ? null : step(); pins = (g?.l || []).filter(t => !!t.back === (last === 'rear')).map(t => { const b = el('button', { className: 'pin ' + t.id.slice(0, 2), 'aria-label': t.label, title: t.label, onclick: () => doTask(t.id) }); return { b, at: t.at }; }); $('pins').replaceChildren(...pins.map(p => p.b)); }

/* Pointer: drag the held part, tap a fitted one */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(), hit = V(0, 0, 0); let down;
const aim = e => { const r = $('gl').getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ndc, cam); };
// How far the held part is from its place on the screen, and whether that is close enough to let go. On a phone it starts close by, so it also has to come part of the way.
const gap = () => { const a = held.pivot.position.clone().project(cam), b = held.to.clone().project(cam); return Math.hypot((a.x - b.x) * cam.aspect, a.y - b.y); }, near = () => gap() < Math.max(.08, Math.min(.32, .6 * held.from));
function pointers() {
  const g = $('gl'); g.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; if (!held || busy) return; aim(e); const s = new THREE.Box3().setFromObject(held.pivot).expandByScalar(.15); if (ray.ray.intersectsBox(s)) { held.drag = true; ctl.enabled = false; plane.setFromNormalAndCoplanarPoint(cam.getWorldDirection(V(0, 0, 0)), held.pivot.position); ray.ray.intersectPlane(plane, hit); held.off = held.pivot.position.clone().sub(hit); held.from = gap(); g.setPointerCapture(e.pointerId); e.stopImmediatePropagation(); } }, true);
  g.addEventListener('pointermove', e => { if (!held?.drag) { if (held && e.pointerType === 'mouse') { aim(e); g.style.cursor = ray.ray.intersectsBox(new THREE.Box3().setFromObject(held.pivot)) ? 'grab' : ''; } else if (e.pointerType === 'mouse' && !e.buttons && !busy) { aim(e); const o = [lap, stk].filter(o => o?.visible); g.style.cursor = o.length && ray.intersectObjects(o, true).length ? 'pointer' : ''; } else g.style.cursor = ''; return; } g.style.cursor = 'grabbing'; aim(e); if (ray.ray.intersectPlane(plane, hit)) held.pivot.position.copy(hit).add(held.off); held.near = near(); stir = 3; });
  const end = e => { if (held?.drag) { held.drag = false; ctl.enabled = true; g.style.cursor = ''; if (near()) fit(); else { const h = held, p = h.pivot.position.clone(); tween(.4, u => { if (held === h && !h.drag) h.pivot.position.lerpVectors(p, stagePos(), u); }); h.near = false; } } else if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6 && !busy && S.mode !== 'title' && !held) { aim(e); const y = ray.intersectObjects([lap, stk].filter(o => o?.visible), true)[0], x = ray.intersectObjects(Object.values(inst).filter(i => i.obj.visible).map(i => i.obj), true).find(h => { for (let o = h.object; o; o = o.parent) if (o.name === 'door') return false; return true; }); if (y && !(x?.distance < y.distance)) return touchDesk(y.object); let o = x?.object; while (o && !o.userData.cat) o = o.parent; if (o && o.userData.cat !== 'case') { S.tab = o.userData.cat; sfx.pick(); ui(); } } down = null; };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
}

// Somebody clicked the laptop or the stick
function touchDesk(o) { down = null; while (o.parent && o !== lap && o !== stk) o = o.parent; if (o === lap) return openLaptop(); if (on?.setup && !S.done['st-os']) return S.usb.at === 'pc' ? 0 : S.usb.os ? toPC() : openLaptop(); note = S.usb.os ? 'The USB stick. Windoze is on it, ready for the first start of a new PC.' : 'A USB stick, still empty. You will need it when the PC starts for the first time.'; sfx.pick(); ui(); }

// While the case is open and the machine is off, the two lights inside the case are a work lamp held above your shoulder. Dark rooms need more of it.
const LAMP = { sunlit: 16, sunset: 18, blackout: 18, workshop: 13, violet: 9, blinds: 8, slate: 6, mono: 4.5, meadow: 4.5 }, GLOW = [V(-.8, 3.6, 1.5), V(1.4, 1.4, 1.2)], WORK = [V(-.2, 4.6, 2.6), V(1.4, 2.2, 2)], lampC = new THREE.Color('#fff0dc'), handAt = V(0, 0, 0); let lamp = 0, hand = 0, mild = 1;   // hand: how much the second light is on the part you hold. mild: white parts need less light
const bright = h => { const n = parseInt(h?.slice(1) || '30', 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255; };
function workLamp(dt) { const s = sel(); mild = 1 - .68 * (bright(s.case?.inner) + bright(s.board?.pcb || s.case?.inner)) / 2; const open = S.mode !== 'title' && S.parts.case && S.done['st-panel'] && !S.done['st-close'], want = !open || on ? 0 : last === 'cpu' || last === 'inside' ? 1 : .55, d = want - lamp; if (Math.abs(d) < .002) { lamp = want; return; } lamp += calm ? d : d * Math.min(1, dt * 4); stir = Math.max(stir, 2); }
function handLamp(dt) { if (held) handAt.copy(stagePos()).add(V(.9, 1.5, 2.1)); const d = (held ? 1 : 0) - hand; if (Math.abs(d) < .002) { hand = held ? 1 : 0; return; } hand += calm ? d : d * Math.min(1, dt * 6); stir = Math.max(stir, 2); }

// Everything that glows: the wave of colour through the lit parts, the power light, and the light they throw into the case
const hueC = new THREE.Color(), offC = new THREE.Color();
function lights(t) {
  const L = S.light, sat = L.sat ?? .95, hue = i => (L.hue / 360 + (L.mode === 'spectrum' ? t * .12 + i * .5 : L.mode === 'wave' ? Math.sin(t * 1.3 - i * 5) * .05 : 0) + 2) % 1, amp = L.mode === 'breathe' && !calm ? .35 + .65 * (.5 + .5 * Math.sin(t * 1.8)) : L.mode === 'wave' ? .85 + .15 * Math.sin(t * 1.6 - i0) : 1, lits = Object.values(sel()).filter(p => p.glow).length;
  for (const m of K.lit) paintGlow(m, hue(m.userData.i || 0), sat, power * amp); for (const m of K.embers) m.emissiveIntensity = power * amp * (m.userData.k || .8); K.led.emissive.setRGB(1.6 * power, 1.2 * power, .5 * power);
  const W = lamp * (1 - power) * (LAMP[room?.name] || 8) * mild, H = hand * 1.9 * (1 - .7 * bright(held?.p.col || held?.p.body)) / mild; inner.forEach((l, i) => { l.color.setHSL(hue(i * .5 + .2), lits ? sat * .85 : .1, .6).lerp(lampC, 1 - power); l.intensity = power * amp * (lits ? 1.6 + lits * .8 : .5) + W * (i ? .33 + H : 1); l.position.lerpVectors(WORK[i], GLOW[i], power); if (i && hand) l.position.lerp(handAt, hand * (1 - power)); }); U.glow.value.setHSL(hue(.4), lits ? sat * .8 : .05, .55).multiplyScalar(power * amp * (lits ? .05 + lits * .035 : .02));
}
// A lit piece keeps its own colour while the machine is off, and darkens under its light so the light colour stays clean
function paintGlow(m, h, sat, k) { const q = m.userData.k ?? 1; hueC.setHSL(h, sat, .52 + (1 - sat) * .3); m.emissive.copy(hueC).multiplyScalar(k * q * 3.2); m.color.copy(m.userData.base || offC.set('#d9d9d9')).multiplyScalar(1 - Math.min(1, k) * .65 * Math.min(1, q)); }

/* Frame loop */
let t0 = 0, scrT = 0, lcdT = 0, slow = [];
function tick(now) {
  requestAnimationFrame(tick); if (document.hidden || covered() || window.__hold) { t0 = now; return; } const raw = now - t0, dt = Math.min(window.__cap || .1, raw / 1000), t = now / 1000; t0 = now;
  for (const w of tw) { w.t += dt; const u = Math.min(1, w.t / w.d); w.f(w.e(u)); if (u >= 1) { tw.delete(w); w.r(); } }
  if (squeeze) { S.paste = Math.min(1, S.paste + dt * .42); const g = $('gauge'); g?.style.setProperty('--v', S.paste * 100 + '%'); sync(); if (S.paste >= 1) release(); }
  if (held && !busy) { if (!held.drag && !calm) held.pivot.position.y += Math.sin(t * 2.2) * .0012; const k = held.near ? 1 : 0; held.mix = (held.mix || 0) + (k - (held.mix || 0)) * Math.min(1, dt * 9); const a = new THREE.Quaternion().setFromEuler(held.rot), b = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, held.cat === 'fans' && !dim().side ? -1.57 : 0, 0)); held.pivot.quaternion.slerpQuaternions(a, b, held.mix * .8); held.pivot.scale.setScalar(held.k + (1 - held.k) * held.mix); ghostBeat(t, held.mix); stir = Math.max(stir, 1); }
  // Fans and lighting
  const target = on && on.full ? on.bad ? 5 : 15 : 0; spin += (target - spin) * dt * 1.6; if (spin > .05) rig.traverse(o => { if (o.userData.rotor) o.rotation.z += spin * dt; });
  power += ((on?.full ? 1 : 0) - power) * Math.min(1, dt * 3); if (!on && power < .002) power = 0; workLamp(dt); handLamp(dt); lights(t); if (inst.case) { const y = inst.case.obj.position.y; U.pcA.value.y = y - .085; U.pcB.value.y = y + K.caseDim(sel().case).H; }
  if (now - lcdT > 90 && inst.cooler) { lcdT = now; K.lcd.draw(now, { on: power, temp: Math.round(36 + power * 6 + Math.sin(t * .4) * 2), hue: S.light.hue }); }
  if (now - scrT > 33) { scrT = now; if (scr.draw(now)) { const was = offDrawn; tex.needsUpdate = true; offDrawn = scr.showing() === 'off'; if (now - avgT > 160 || was !== offDrawn) { avgT = now; screenLight(); } if (was !== offDrawn) { relight(); stir = 6; } } }
  ctl.update(); if (!camAt.equals(cam.matrixWorld) || tw.size || held || squeeze) { camAt.copy(cam.matrixWorld); view.stir(); } if (stir > 0) { stir--; R.shadowMap.needsUpdate = true; view.stir(); }
  shoot(); if (room) view.render(t, !!on || power > 0 || scr.showing() !== 'off');
  const w = $('stage').clientWidth, h = $('stage').clientHeight; for (const p of pins) { const v = p.at.clone().project(cam); p.b.style.transform = `translate(${(v.x + 1) / 2 * w}px,${(1 - v.y) / 2 * h}px)`; }
  if (S.quality === 'auto' && quality && raw < 400 && !queue.length) { slow.push(raw); if (slow.length > 80) { slow.sort((a, b) => a - b); if (slow[40] > 30) { quality--; size(); } slow = []; } }
}
let spin = 0, power = 0, offDrawn = false, avgT = 0; const i0 = 1, camAt = new THREE.Matrix4();

/* Title screen: the player's game is set aside while a finished machine is on show */
function title() {
  kept = JSON.parse(JSON.stringify(S)); const resume = S.mode !== 'title', lt = room.meta.rgb, has = resume && Object.keys(kept.parts).length; Object.assign(S, { mode: 'title', parts: { ...SHOWN }, done: {}, paste: .5, light: { hue: lt[0], sat: lt[1], mode: 'wave' } }); for (let i = 0; i < 4; i++) tasks().forEach(t => S.done[t.id] = 1); on = { full: true }; spin = 15; power = 1; if (lap) lap.visible = false; if (S.usb.at === 'lap') S.usb.at = 'desk'; sync(); look('title', 0); scr.show('idle');
  const back = () => { const k = kept; kept = null; on = null; load(k); if (!S.light.own) [S.light.hue, S.light.sat] = room.meta.rgb; }; $('wait').hidden = true; $('go').hidden = false; $('rooms').hidden = false; $('rooms').replaceChildren(el('h2', { textContent: 'Your setup' }), setups()); $('rooms').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  $('play').textContent = resume ? 'Carry on' : 'Start the first job'; $('play').onclick = () => { back(); scr.show('off'); if (!resume) return start('job', 0); document.body.className = ''; sync(); size(); look('build', 1.2); ui(); if (!has && S.mode === 'job') J3.brief(); }; $('free').onclick = () => { back(); start('free'); };
  $('this').onclick = () => { back(); start('free'); S.want = { ids: { ...SHOWN }, tag: 'in the white PC' }; S.look.evo = 'evo'; ui(); };
  $('free').textContent = resume ? 'New free build' : 'Free build';
}
let leaving = false;
async function exit() { if (leaving) return; leaving = true; while (busy) await wait(40); leaving = false; powerOff(); if (held) { letGo(); if (hist.length) Object.assign(S, JSON.parse(hist.pop())); } note = ''; save(); document.body.className = 'title'; size(); title(); $('play').focus(); }

/* Boot */
async function boot(hot) {
  let d = hot?.parts ? hot : null; if (!d) try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* none saved */ } load(d); os.restore(hot?.pc, hot?.lap); audio.on = S.sound; const resume = S.mode !== 'title';
  await Promise.race([Promise.all(['700 40px "Barlow Condensed"', '600 20px Barlow'].map(f => document.fonts.load(f))), wait(2500)]).catch(() => {}); await wait(30);
  try { setup(); } catch (e) { console.error(e); $('wait').textContent = 'This game needs WebGL, and this browser has it switched off. Try another browser or turn on hardware acceleration.'; return; }
  await openRoom(S.room.setup, u => { $('wait').textContent = `Opening the workshop… ${Math.round(u * 100)}%`; }).catch(() => openRoom('workshop')); new ResizeObserver(size).observe($('stage')); size();
  pointers(); $('undo').onclick = undo; $('view').onclick = () => { vi = (vi + 1) % VIEWS.length; look(VIEWS[vi]); pinsUi(); }; $('shop').onclick = workshop; $('exit').onclick = exit; $('brief').onclick = () => S.mode === 'job' ? J3.brief() : J3.briefs();
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !os.isOpen() && S.mode !== 'title' && !$('dlg').open) { e.preventDefault(); undo(); } });
  if (resume && hot?.parts) { document.body.className = ''; size(); sync(); look('build', 0); ui(); }
  else { await Promise.race([Promise.all(Object.keys(SHOWN).map(c => K.need(part(c, SHOWN[c])))), wait(12000)]); title(); }
  window.claude?.hot?.snapshot?.(() => S.mode === 'title' ? {} : JSON.parse(JSON.stringify({ ...S, pc: os.snapshot(), lap: os.snapshot('lap') }))); requestAnimationFrame(t => { t0 = t; tick(t); });
  things();
  window.__rig = { inst, shot, photosLeft: () => orders.length + queue.length, force: v => { aside = 0; setting = v; }, camera: () => cam, monitor: () => room.screen, setup: moveTo, lap: () => lap, stk: () => stk, things, lapView, lay: to => { S.usb.at = to; lay(stk, to, usbPort()); }, openLaptop, toPC, bootStick, setting: () => setting, size, cam: (a, b) => { last = 'build'; ctl.target.set(...b); cam.position.set(...a); ctl.update(); view.stir(); }, lit: v => { on = v ? { full: true } : null; power = v; spin = 0; lights(2); K.lcd.draw(2000, { on: v, temp: 41, hue: S.light.hue }); scr.draw(performance.now()); tex.needsUpdate = true; screenLight(); }, scr, view: () => view, room: () => room, R: () => R, os, use, S: () => S, tasks, step, doTask, look, pick, fit, doAll, powerOn, ui, sync, busy: () => busy, proj: () => [held.pivot.position, held.to].map(v => v.clone().project(cam).toArray()) };
}
const h = window.claude?.hot; h?.ready ? h.ready(boot) : boot(h?.data ?? {});
