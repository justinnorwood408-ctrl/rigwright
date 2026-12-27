// Gridlock: loads everything, runs the frame loop, and holds the rules of the sandbox (waves, respawning, saving, quality).
import { THREE, game, settings, saveSettings, STEP, clamp, damp, lerp, smoothstep, rand, v3, DEG } from './core.js';
import { Physics, GROUP } from './physics.js';
import { World, map } from './world.js';
import { MAPS } from './maps.js';
import { Lens, BEND, camAmount } from './lens.js';
import { models, packs, SURFACES, GUN_PACKS } from './guns.js';
import { loadGun } from './gunlook.js';
import { loadSpeaker } from './speaker.js';
import { Music } from './music.js';
import { Moves } from './moves.js';
import { makeFlesh } from './flesh.js';
import { loadMe, meModel, DeathCam } from './me.js';
import { loadKnife, Takedown } from './takedown.js';
import { Ford } from './ford.js';
import { Heavy } from './heavy.js';
import { loadModel } from './assets.js';
import { input, initInput, lockMouse, freeMouse } from './input.js';
import { initTouch } from './touch.js';
import { Player } from './player.js';
import { Weapon } from './weapon.js';
import { FX } from './fx.js';
import { GameAudio } from './audio.js';
import { FordModel } from './rig.js';
import { Voice } from './bob.js';
import { Npcs } from './ford.js';
import { Nav } from './nav.js';
import { Props } from './props.js';
import { Shop } from './shop.js';
import { Tools } from './tools.js';
import { makeThumbs } from './thumbs.js';
import { UI } from './ui.js';
import { PHONES } from './phone.js';

const canvas = document.getElementById('view'), ui = game.ui = new UI(), DOWN = v3(0, -1, 0), _a = v3(), _b = v3();
const BASE = 35528173;                                 // size of all downloads together, for the loading bar
let renderer, mode = 'load', acc = 0, last = 0, tier = 2, intro = 0;
const breathe = () => new Promise(r => setTimeout(r, 0));

// ---------------------------------------------------------------- quality
const LEVELS = {
  low: { name: 'low', scale: 0.7, dpr: 1, shadow: 1024, R: 24, every: 2, lod0: 5, full: 2, lod1: 16 },
  medium: { name: 'medium', scale: 0.9, dpr: 1, shadow: 2048, R: 30, every: 1, lod0: 8, full: 3, lod1: 24 },
  high: { name: 'high', scale: 1, dpr: 1.5, shadow: 2048, R: 34, every: 1, lod0: 12, full: 6, lod1: 34 },
};
const ORDER = ['low', 'medium', 'high'];
const auto = { scale: 1, n: 0, sum: 0, good: 0, cap: 1, base: 16.7, same: 0, top: 2 };
/** 0 weak, 1 ordinary, 2 strong: a first guess from what the browser tells about the machine. */
function guessTier(gl) {
  let name = ''; try { const x = /firefox/i.test(navigator.userAgent) ? null : gl.getExtension('WEBGL_debug_renderer_info'); name = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { /* private */ }
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4;
  if (/swiftshader|llvmpipe|software|basic render/i.test(name) || mem <= 2) return 0;
  if (/mali|adreno|powervr|videocore/i.test(name)) return mem <= 4 ? 0 : 1; if (mem <= 4 || cores <= 2) return 0;
  if (/intel/i.test(name) && !/arc|iris/i.test(name)) return 1; if (matchMedia('(hover: none) and (pointer: coarse)').matches) return 1; return /nvidia|geforce|rtx|radeon rx|apple|arc|quadro/i.test(name) ? 2 : 1;
}
function setLevel(name) {
  const Q = game.quality = LEVELS[name]; game.world.thin(name); const S = game.world.sun.shadow; if (S.mapSize.x !== Q.shadow) { S.mapSize.set(Q.shadow, Q.shadow); S.map?.dispose(); S.map = null; }
  game.world.shadowR = Q.R; const c = S.camera; c.left = c.bottom = -Q.R; c.right = c.top = Q.R; c.updateProjectionMatrix(); game.maxBodies = name === 'low' ? 4 : 8; auto.scale = Q.scale; resize();
}
function applyQuality() { setLevel(settings.quality === 'auto' ? ORDER[tier] : settings.quality); Object.assign(auto, { n: 0, sum: 0, good: 0, cap: 1, base: 16.7, same: 0 }); }
function resize() {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), Q = game.quality; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.dpr) * auto.scale); renderer.setSize(w, h, false);
  for (const c of [game.camera, game.viewCamera]) { c.aspect = w / h; c.updateProjectionMatrix(); }
}
/** Automatic quality: draw fewer pixels when the picture falls behind, more again when there is room. */
function adapt(rdt) {
  if (settings.quality !== 'auto' || mode !== 'play') return; auto.sum += rdt; if (++auto.n < 50 && (auto.sum < 1.2 || auto.n < 6)) return; const ms = auto.sum / auto.n * 1000; auto.n = auto.sum = 0;
  if (ms <= auto.base * 1.29) { auto.same = 0; if (ms < auto.base * 1.055 && auto.scale < Math.min(auto.cap, game.quality.scale) - 0.01 && ++auto.good >= 6) { auto.good = 0; auto.scale = Math.min(auto.cap, game.quality.scale, auto.scale + 0.1); resize(); } return; }
  auto.good = 0; auto.same = Math.abs(ms - 33.4) < 0.9 ? auto.same + 1 : 0;
  if (auto.same > 4) { auto.base = 33.4; auto.same = 0; auto.cap = 1; tier = auto.top; setLevel(ORDER[tier]); }              // fewer pixels changed nothing: the browser is saving power and holds every page at 30 pictures a second
  else if (tier > 0 && (ms > 55 || auto.scale <= 0.6)) { tier--; auto.cap = 1; setLevel(ORDER[tier]); }
  else if (auto.scale > 0.55) { auto.cap = Math.min(auto.cap, auto.scale - 0.05); auto.scale = Math.max(0.55, auto.scale - (ms > 32 ? 0.2 : 0.1)); resize(); }
}

// ---------------------------------------------------------------- start-up
async function boot() {
  let meData, box, knife; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch { ui.fail('This browser has 3D graphics (WebGL 2) turned off, so the game cannot start here. Try another browser, or turn on hardware acceleration in the browser settings.'); return; }
  tier = auto.top = guessTier(renderer.getContext()); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.autoClear = false; renderer.info.autoReset = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); mode = 'fail'; freeMouse(); ui.show('title'); ui.fail('The graphics chip stopped responding and the game had to stop. Reload the page to play again.'); });
  if (!MAPS[settings.map]) settings.map = 'grid'; const BYTES = BASE + MAPS[settings.map].bytes; let got = 0; const on = n => { got += n; ui.progress(got / BYTES * 0.86, got < BYTES * 0.98 ? `Downloading the models, ${(got / 1e6).toFixed(1)} of ${(BYTES / 1e6).toFixed(1)} MB` : 'Building the map…'); };
  game.voice = new Voice(); game.audio = new GameAudio(); const small = settings.quality === 'low' || (settings.quality === 'auto' && tier === 0), mid = settings.quality === 'medium' || (settings.quality === 'auto' && tier === 1);
  ui.progress(0, 'Downloading the models…');
  const [phys, gun, ford, gunWorld] = await Promise.all([Physics.init().then(p => (on(1_570_000), p)), loadModel('fennec', on, { maxTexture: small ? 1024 : mid ? 2048 : 4096 }), loadModel('people', on, { maxTexture: small ? 512 : mid ? 1024 : 4096 }), loadModel('fennec_world', on), loadMe(on, small ? 512 : mid ? 1024 : 2048).then(d => { meData = d; }), loadSpeaker(on, small).then(d => { box = d; }), loadKnife(on, small).then(d => { knife = d; }), game.voice.load(on), game.audio.load(on), firstPhone(on), loadModel('g34', on).then(m => { models.glock = m.scene; }), ...GUN_PACKS.map(id => loadGun(id, SURFACES, on, small ? 512 : 1024).then(g => { packs[id] = g; })), document.fonts?.load('700 100px "Barlow Condensed"').catch(() => {})]);
  ui.progress(0.87, 'Building the map…'); await breathe();

  camAmount(settings.cam); game.lens = new Lens(renderer); const scene = game.scene = new THREE.Scene(); game.phys = phys; game.quality = LEVELS[ORDER[tier]];
  const world = game.world = new World(scene, phys, renderer); game.fx = new FX(scene, phys); world.build(); texSize = small ? 512 : mid ? 1024 : 2048; await loadMap(settings.map, on);
  for (const l of [world.sun, world.hemi]) l.layers.enable(1);
  game.camera = new THREE.PerspectiveCamera(59, 16 / 9, 0.05, 900); game.viewCamera = new THREE.PerspectiveCamera(50, 16 / 9, 0.01, 12); game.viewCamera.layers.set(1);
  game.player = new Player(phys); game.weapon = new Weapon(gun, scene); ui.progress(0.89); await breathe();
  const model = new FordModel(ford, gunWorld, gun.scene); game.props = new Props(scene, phys, model.gun, box); game.npcs = new Npcs(scene, phys, model); game.npcs.setMe(meModel(model, meData)); for (const q of [model, game.npcs.bob, game.npcs.me]) q.flesh = makeFlesh(q); game.deathcam = new DeathCam(); game.takedown = new Takedown(scene, knife); game.moves = new Moves(scene); game.music = new Music(); game.tools = new Tools(scene); game.shop = new Shop(scene); game.heavy = new Heavy(scene); world.setTheme(settings.theme);
  world.update(0, game.player.pos); applyQuality(); phys.step(); ui.progress(0.89, 'Teaching everyone the map…'); await breathe();
  for (let k = 0; k < 1; ui.progress(0.89 + 0.03 * k), await breathe()) k = game.npcs.nav.work(40);
  game.npcs.nav.flood(map.spawn); ui.progress(0.92, 'Drawing the spawn menu…'); await breathe();
  renderer.shadowMap.needsUpdate = true; const thumbs = await makeThumbs(renderer, world, async k => { ui.progress(0.92 + 0.06 * k); await breathe(); });
  ui.buildMenu(thumbs, actions); try { game.weapon.phone.first = { id: settings.phone, model: phoneModel }; await game.weapon.phone.pick(settings.phone); } catch (e) { console.error(e); } populate(); prewarm(); ui.progress(1, 'Ready'); await breathe();

  initInput(canvas); initTouch(actions); addEventListener('resize', () => { resize(); if (mode === 'pause') render(); }); wireInput();
  mode = 'title'; ui.show('title'); last = performance.now(); requestAnimationFrame(tick);
}
/** Your phone comes along with the rest of the downloads; the others are fetched when you pick them. */
const firstPhone = async on => { if (!PHONES[settings.phone]) settings.phone = 'iphone'; try { phoneModel = await loadModel('phones/' + settings.phone, on); } catch (e) { console.error(e); } };
let phoneModel;
/** Draw every part once while the loading bar is still up, so nothing has to be compiled or uploaded in the middle of the action. */
let texSize = 2048;
async function loadMap(id, on) { try { await game.world.load(id, on, texSize); } catch (e) { console.error(e); if (id === 'grid') throw e; settings.map = 'grid'; saveSettings(); await game.world.load('grid', on, texSize); ui.toast('That map could not be loaded'); } }
/** Swap the map while the game is running. */
async function changeMap(id) {
  if (id === map.id || mode === 'load' || mode === 'fail' || !MAPS[id]) return; const first = !game.started; mode = 'load'; freeMouse(); input.clear(); settings.map = id; saveSettings(); ui.loading('Building ' + MAPS[id].name + '…'); await breathe(); await breathe();
  try {
    let got = 0; const need = MAPS[id].bytes || 1; stopWaves(true); game.takedown.stop(); game.deathcam.stop(); game.voice.clear(); game.tools.drop(); game.shop.clear(); game.heavy.clear(); game.npcs.clear(); game.npcs.respawns.length = 0; for (const n of game.npcs.list) n.dispose(); game.npcs.list = []; game.props.clear(); game.props.clearBlocks(); game.fx.marks.clear(); game.fx.gore.clear(); game.tools.undoList.length = 0;
    await loadMap(id, n => { got += n; ui.progress(Math.min(1, got / need) * 0.6); }); ui.progress(0.62); await breathe(); game.phys.step(); game.player.spawn(); game.weapon.reset(); game.world.update(0, game.player.pos); game.npcs.nav = new Nav(game.phys); for (let k = 0; k < 1; ui.progress(0.62 + 0.3 * k), await breathe()) k = game.npcs.nav.work(40); game.npcs.nav.flood(map.spawn);
    populate(); renderer.shadowMap.needsUpdate = true; prewarm(); ui.progress(1); await breathe(); if (!first) for (const n of game.npcs.list) n.free(); mode = first ? 'title' : 'pause'; game.audio?.suspend(true); last = performance.now(); shown = 1; game.lens.fresh = true; ui.show(first ? 'title' : 'arrive'); if (!first) { frame(1 / 60, false); render(); }
  } catch (e) { console.error(e); mode = 'fail'; ui.show('title'); ui.fail('That map could not be built. Reload the page to play again.'); }
}
function prewarm() {
  const b = v3(0, -200, 0), F = game.fx, all = () => {
    const was = []; game.scene.traverse(o => { if (o.isLight || (o.visible && !o.frustumCulled)) return; was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    const L = game.lens, cam2 = L.on; renderer.info.reset(); if (cam2) L.begin(); renderer.clear(); for (const c of [game.camera, game.camera, game.viewCamera, game.camera]) { renderer.shadowMap.needsUpdate = true; renderer.render(game.scene, c); } /* shadows are built with the lights of the pass before, so each order is drawn once */ if (cam2) L.end(game.camera, 0); for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; }
  };
  const mine = game.moves.rig.root; mine.visible = true; mine.position.copy(b); game.moves.show.value.set(1, 1, 1); const you = new Ford(game.npcs, 'me', game.player.pos, 0, 'fennec'); game.npcs.list.push(you); for (let i = 0; i < 3; i++) frame(1 / 60, true); game.viewCamera.position.copy(game.camera.position); game.viewCamera.updateMatrixWorld(); F.marks.add(b, v3(0, 1, 0), 0.01, false, null); F.casings.add(b, v3(), new THREE.Quaternion()); F.puff(b, [1, 1, 1], 2); F.gore.stain(b, v3(0, 1, 0), 0.01, 0, null); F.gore.bit(b, v3(), 0.01, '#fff'); F.gore.rope(b, v3(), null, 0); F.gore.update(0.01); const cap = new THREE.Mesh(F.gore.capG, F.gore.capM); cap.castShadow = true; cap.position.copy(b); game.scene.add(cap);
  all();                                                 // the Fords are still fading in here,
  for (let i = 0; i < 9; i++) frame(0.09, true); all();  // and wear their normal materials here
  mine.visible = false; you.dispose(); game.npcs.list = game.npcs.list.filter(n => n !== you); F.marks.clear(); F.gore.clear(); cap.removeFromParent(); render();
}

// ---------------------------------------------------------------- what is on the map at the start
const ground = (x, z, top = 14) => { const h = game.phys.ray(_a.set(x, top, z), DOWN, 24, GROUP.ground); return v3(x, h ? h.point.y : 0, z); };
function populate() { game.npcs.max = map.max || 24; map.populate({ N: game.npcs, P: game.props, ground, q: { quiet: true } }); }
function resetWorld() { game.takedown.stop();
  stopWaves(); game.voice.clear(); game.npcs.clear(); game.npcs.respawns.length = 0; for (const n of game.npcs.list) n.dispose(); game.npcs.list = []; game.props.clear(); game.props.clearBlocks(); game.fx.marks.clear(); game.fx.gore.clear(); game.tools.undoList.length = 0; game.player.spawn(); game.weapon.reset(); game.shop.reset(); populate(); for (const n of game.npcs.list) n.free();
}

// ---------------------------------------------------------------- waves
const waves = game.waves = { on: false, n: 0, queue: 0, t: 0, gap: 0, kills: 0 };
function startWaves() { Object.assign(waves, { on: true, n: 0, queue: 0, t: 2.2, kills: 0 }); ui.banner('Waves', 'Angry Bobs are coming for you'); game.audio?.ui('toggle'); }
function stopWaves(quiet) { if (!waves.on) return; waves.on = false; game.npcs.clear(n => n.wave); if (!quiet) ui.toast('Waves stopped'); }
function stepWaves(dt) {
  if (!waves.on) return; const live = game.npcs.list.filter(n => n.wave && !n.dead && !n.gone).length;
  if (waves.queue > 0) { if ((waves.gap -= dt) <= 0 && live < 7) { waves.gap = rand(0.5, 1.3); const p = game.player.pos, e = map.edges.map(([x, z]) => [x, z, Math.hypot(x - p.x, z - p.z) + rand(16)]).filter(a => a[2] > 26).sort((a, b) => a[2] - b[2])[(Math.random() * 3) | 0] || map.edges[0], n = game.npcs.spawn('fight', ground(e[0] + rand(-1, 1), e[1] + rand(-1, 1)), 0, { force: true, quiet: true, set: { wave: true, hunter: true } }); if (n) { n.health = n.maxHealth = 75 + waves.n * 5; n.yaw = n.prevYaw = n.face = Math.atan2(p.x - n.pos.x, p.z - n.pos.z); waves.queue--; } } }
  else if (!live && waves.t === 4.5 && waves.n && game.shop.earn(600 + waves.n * 200)) { /* paid once, when the wave is cleared */ }
  else if (!live && (waves.t -= dt) <= 0) { waves.n++; waves.queue = 2 + Math.round(waves.n * 1.6); waves.gap = 0; waves.t = 4.5; ui.banner(`Wave ${waves.n}`, `${waves.queue} angry Bobs`); game.audio?.play('spawn', { gain: 0.5, rate: 0.6 }); }
}
game.onNpcDeath = (n, o) => { if (n.wave) waves.kills++; };
game.onPlayerDeath = (kind, from, n) => { game.heavy.clear(); game.deathcam?.start(kind, from, n); game.tools.drop(); input.aim = input.fire = false; const w = waves.on; ui.down(true, w ? `You reached wave ${waves.n} and dropped ${waves.kills} of them` : input.touch ? 'Tap to get back up' : 'Click to get back up'); if (w) stopWaves(true); };
function respawn() { game.takedown.stop(); game.deathcam.stop(); game.player.spawn(); game.weapon.reset(); game.shop.clear(); game.player.armor = 0; game.player.helmet = false; if (!game.shop.nades.he) game.shop.nades.he = 1; if (game.shop.money < 1500) game.shop.money = 1500; ui.down(false); }

game.noise = (pos, r, by) => { if (mode === 'play' || mode === 'menu' || mode === 'buy') game.npcs.noise(pos, r, by); };
game.explode = (c, R, dmg, power, by) => {
  game.fx.explode(c, R); game.npcs.blast(c, R, dmg, power, by); game.props.blast(c, R, power); const p = game.player, m = p.center, d = m.distanceTo(c); if (d < R && !p.dead) { const k = 1 - d / R; p.damage(dmg * 0.62 * k, c, 'blast'); p.impulse(_b.copy(m).sub(c).normalize().multiplyScalar(power * k * 0.8).add(v3(0, power * k * 0.35, 0))); } game.noise(c, 40, by || p);
};

// ---------------------------------------------------------------- modes and controls
let asking = false;
async function play() {
  if (mode === 'fail' || asking) return; asking = true; game.audio.start(); game.voice.start(); game.audio.suspend(false); const first = !game.started, b = document.getElementById('play'), label = b.textContent, wait = setTimeout(() => { b.textContent = 'One moment…'; }, 250);
  const ok = await lockMouse(); asking = false; clearTimeout(wait); b.textContent = label; if (mode === 'fail') return; if (!ok) { $lead(`Click ${label} once more so the game can take the mouse.`); return; }
  ui.fullscreen(); enter(first);
}
const $lead = t => { document.getElementById('lead').textContent = t; };
function enter(first) {
  if (mode === 'play') return; mode = 'play'; input.clear(); last = performance.now(); ui.show('play'); game.paused = false;
  if (first) { game.started = true; intro = 1; game.weapon.play('draw_first', { fade: 0.001 }); for (const n of game.npcs.list) n.free(); if (!input.touch) ui.hint('<kbd>Q</kbd> <kbd>E</kbd> peek <kbd>Tab</kbd> your phone <kbd>B</kbd> buys guns <kbd>1</kbd> to <kbd>4</kbd> switch <kbd>Esc</kbd> pause', 11); }
}
function pause() { if (mode !== 'play' && mode !== 'menu' && mode !== 'buy') return; mode = 'pause'; input.clear(); game.tools.drop(); game.paused = true; game.audio.suspend(true); freeMouse(); ui.show('pause'); }
function openMenu() { if (mode !== 'play' || game.takedown.on || game.player.dead || game.heavy.flying || (game.weapon.state === 'throw' && game.weapon.toss.pulled)) return; mode = 'menu'; input.clear(); freeMouse(); ui.show('menu'); game.audio.ui('click'); }
let board = 'buy'; const openSongs = () => { const p = game.music.near; if (!p || game.shop.near) return false; if (mode !== 'play' || game.player.dead || game.heavy.flying) return false; game.music.menu = p; board = 'songs'; mode = 'buy'; input.clear(); freeMouse(); ui.show('songs'); game.audio.ui('click'); return true; };
function openBuy() { if (mode !== 'play' || game.takedown.on || game.player.dead || game.heavy.flying) return; board = 'buy'; mode = 'buy'; input.clear(); freeMouse(); ui.show('buy'); game.audio.ui('click'); }
async function closeMenu() { if (mode !== 'menu' && mode !== 'buy') return; const was = mode; mode = 'closing'; game.weapon.phone.set(false); const ok = await lockMouse(); mode = was; if (ok) enter(); else pause(); }

function wireInput() {
  input.onLock = on => { if (!on && mode === 'play') pause(); };
  let qT = 0, used = false; document.addEventListener('mousemove', e => { if (e.movementX || e.movementY) used = true; });
  input.onKey = (code, down, e) => {
    const when = e?.timeStamp ?? performance.now();   // the moment of the key press itself, so slow frames do not count as holding
    if (code === 'Tab' && !e?.altKey && !e?.ctrlKey && !e?.metaKey) { if (down) { if (mode === 'play') { openMenu(); qT = when; used = false; } else if (mode === 'menu') closeMenu(); } else if (mode === 'menu' && used && when - qT > 450) closeMenu(); return; }  // tap to toggle, or hold it while using the mouse
    if (!down) return; if (mode === 'buy') { if (code === 'Escape' || code === 'KeyB' || (code === 'KeyJ' && board === 'songs')) closeMenu(); else if (board === 'songs') ui.songKey?.(code); else ui.buyKey(code); return; } if (code === 'KeyB' && mode === 'play') { openBuy(); return; } if (code === 'Escape') { pause(); return; }
    if (mode === 'pause' && code === 'Enter' && document.activeElement === document.body) return play(); if (code === 'KeyT' && (mode === 'play' || mode === 'menu')) { game.opts.slow = !game.opts.slow; game.audio.ui('toggle'); ui.toast(game.opts.slow ? 'Slow motion on' : 'Slow motion off'); ui.sync(); return; }
    if (mode !== 'play') return; const W = game.weapon, P = game.player; if (P.dead || game.takedown.on) return; if (code === 'KeyL') { game.heavy.launch(); return; } if (game.heavy.flying) return; P.onKey(code);
    if (code === 'Digit1') W.equip(0); if (code === 'Digit2') W.equip(1); if (code === 'Digit3') W.equip(2); if (code === 'Digit4') W.equip(3); if (code === 'KeyH') game.shop.throwNade(); if (code === 'KeyJ' && !openSongs()) game.shop.swap();  if (code === 'KeyR') W.reload(); if (code === 'KeyV') W.melee(); if (code === 'KeyM') W.toggleMode(); if (code === 'KeyF' && W.tool !== 2 && !game.shop.pickUp() && !game.music.use()) W.inspect(); if (code === 'KeyP') actions.waves(); if (code === 'KeyK') actions.respawn();
    game.tools.onKey(code);
  };
  input.onButton = (b, on) => { if (mode === 'play' && !game.heavy.flying && !game.takedown.on) game.tools.onButton(b, on); };
  canvas.addEventListener('mousedown', () => { const ph = game.weapon.phone; if (mode === 'menu' && ph.look >= 0) { ph.look = Math.max(ph.look, 4.4); return; } if (mode === 'menu' || mode === 'buy') closeMenu(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
}
const actions = {
  play, pause, map: changeMap, respawn() { if (mode === 'menu') closeMenu(); game.heavy.clear(); game.takedown.stop(); game.deathcam.stop(); game.tools.drop(); game.player.spawn(); game.lens.fresh = true; ui.toast('Back at the start'); }, closeBuy: () => closeMenu(), shop() { if (mode !== 'menu') return; board = 'buy'; mode = 'buy'; ui.show('buy'); game.audio.ui('click'); }, songs: () => openSongs(), buy: () => (mode === 'buy' ? closeMenu() : openBuy()), menu: () => (mode === 'menu' ? closeMenu() : openMenu()), spawn(item) { game.tools.spawn(item); if (item.cat === 'block') closeMenu(); }, waves() { waves.on ? stopWaves() : startWaves(); if (mode === 'menu') closeMenu(); },
  setting(k) { if (k === 'phone') game.weapon?.phone.pick(settings.phone); if (k === 'cam') camAmount(settings.cam); if (k === 'bodycam') { game.audio?.mic(settings.bodycam); game.player?.rig.reset(); game.lens.fresh = true; document.body.classList.toggle('bodycam', settings.bodycam); } if (k === 'touchSize') game.touch?.css(); if (k === 'volume') game.audio?.volume(settings.volume); if (k === 'quality' && renderer) { applyQuality(); if (mode === 'pause') render(); } if (k === 'theme') game.world.setTheme(settings.theme); },
  option(k) { if (k === 'gravity') { game.phys.world.gravity = { x: 0, y: -12 * game.opts.gravity, z: 0 }; for (const p of [...game.props.list, ...game.props.guns]) p.body.wakeUp(); for (const n of game.npcs.list) n.rag?.list.forEach(r => r.body.wakeUp()); } },
  clear(what) { if (what === 'fords') { stopWaves(true); game.npcs.clear(); } if (what === 'props') game.props.clear(); if (what === 'blocks') game.props.clearBlocks(); if (what === 'blood') game.fx.gore.clear(); if (what === 'all') resetWorld(); ui.toast({ fords: 'Everyone removed', props: 'Props removed', blocks: 'Blocks removed', blood: 'All clean', all: 'Map reset' }[what]); },
  save() {
    const r = v => Math.round(v * 1000) / 1000, d = { v: 1, map: map.id, blocks: game.props.blocks.map(b => [b.type, ...b.min.toArray().map(r), b.rot, b.color]), props: game.props.list.map(p => [p.type, ...p.p1.toArray().map(r), ...p.q1.toArray().map(r), p.color, p.frozen ? 1 : 0]) };
    try { localStorage.setItem('gridlock.build' + (map.id === 'grid' ? '' : '.' + map.id), JSON.stringify(d)); ui.toast(`Saved ${d.blocks.length} blocks and ${d.props.length} props`); } catch { ui.toast('This browser does not allow saving here'); }
  },
  load() {
    let d = null; try { d = JSON.parse(localStorage.getItem('gridlock.build' + (map.id === 'grid' ? '' : '.' + map.id))); } catch { /* nothing usable */ } if (!d?.blocks) { ui.toast('No saved build on this map yet'); return; } const P = game.props; P.clear(); P.clearBlocks();
    for (const [t, x, y, z, r, c] of d.blocks) if (P.bsets[t]) P.place(t, v3(x, y, z), r, c, true); for (const [t, x, y, z, qx, qy, qz, qw, c, f] of d.props) if (P.sets[t]) { const p = P.spawn(t, v3(x, y, z), new THREE.Quaternion(qx, qy, qz, qw).normalize(), { color: c, quiet: true }); if (p && f) { p.body.setBodyType(1, true); p.frozen = true; } } ui.toast('Build loaded');
  },
};

// ---------------------------------------------------------------- the loop
function step(dt) {
  game.time += dt; const p = game.player, live = mode !== 'title' && mode !== 'load'; const away = live && game.heavy.flying; if (away) input.mute(true); if (live && !game.takedown.on) p.step(dt); if (away) input.mute(false); game.npcs.step(dt); if (live) { game.takedown.step(dt); game.tools.step(dt); game.shop.step(dt); game.heavy.step(dt); stepWaves(dt); }
  game.phys.step(); game.props.step(dt); game.npcs.afterPhysics(dt); if (p.dead && p.deadT > game.deathcam.length) respawn();
}
let indoorT = 0;
function frame(rdt, title = mode === 'title') {
  game.touch?.frame(rdt); drawn += rdt; const p = game.player, cam = game.camera, w = game.weapon; game.timeScale = damp(game.timeScale, (game.opts.slow ? 0.28 : 1) * (title ? 1 : game.deathcam.slow * game.takedown.slow * game.moves.slow), title || !(game.deathcam.on || game.takedown.on || game.moves.slowT > 0) ? 10 : 30, rdt); const dt = rdt * game.timeScale, away = !title && game.heavy.flying, tk = !title && game.takedown.on, look = title ? null : away ? (game.heavy.look(), null) : tk ? (p.look(rdt), null) : p.look(rdt);
  if (input.wheel) { const s = Math.sign(input.wheel); input.wheel = 0; if (mode === 'play' && !p.dead && !away && !tk && !game.tools.wheel(s)) w.equip((w.shown + s + 4) % 4); }
  acc += dt; let n = 0; while (acc >= STEP) { if (n++ >= 5) { acc = 0; break; } step(STEP); acc -= STEP; } const a = acc / STEP;
  if (title) { const t = performance.now() * 0.001; p.yaw = map.spawn.yaw - 0.07 + Math.sin(t * 0.23) * 0.012; p.pitch = -0.075 + Math.sin(t * 0.31) * 0.008; p.camera(cam, 1, rdt, true); cam.fov = titleFov(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); w.root.visible = false; }
  else {
    p.camera(cam, a, dt); w.root.visible = true; if (away || tk) input.mute(true); w.update(dt, rdt, look); if (away || tk) input.mute(false);
    if (intro > 0) { intro = Math.max(0, intro - rdt / 0.9); cam.fov = lerp(cam.fov, titleFov(), smoothstep(intro, 0, 1)); cam.updateProjectionMatrix(); }
    if ((indoorT -= rdt) <= 0) { indoorT = 0.25; game.audio.setIndoor(game.phys.ray(p.eyePos(_a), v3(0, 1, 0), 8, GROUP.staticOnly) ? 1 : 0); }
  }
  game.music.frame(rdt); if (!title) { game.moves.frame(dt, rdt); game.deathcam.frame(rdt); game.takedown.frame(rdt); } game.npcs.frame(a, dt); game.voice.frame(dt); game.props.frame(a); if (!title) { game.heavy.frame(dt, a); game.tools.frame(rdt, a); game.shop.frame(dt); } game.fx.update(dt); game.world.update(rdt, cam.position); if (!title && mode !== 'load') ui.frame(rdt);
}
const titleFov = () => { const f = clamp(33 * (1.75 / game.camera.aspect) ** 0.35, 30, 52) * DEG; return 2 * Math.atan(Math.tan(f / 2) * (settings.bodycam ? 1 + BEND : 1)) / DEG; };
let shown = 0, drawn = 0;                                // drawn: seconds since the last picture
function render() {
  const Q = game.quality; if (shown++ % Q.every === 0) renderer.shadowMap.needsUpdate = true; renderer.info.reset(); const L = game.lens, cam2 = L.on; if (cam2) L.begin(); renderer.clear(); renderer.render(game.scene, game.camera); renderer.clearDepth(); if (game.weapon.root.visible) renderer.render(game.scene, game.viewCamera); if (cam2) L.end(game.camera, mode === 'pause' ? 0 : drawn); drawn = 0;
}
function tick(now) {
  if (mode === 'fail') return; requestAnimationFrame(tick); const rdt = clamp((now - last) / 1000, 0, 0.1); last = now; if (mode === 'load') return; if (document.hidden || mode === 'pause') { if (mode === 'pause' && shown % 2) render(); return; }
  frame(rdt); render(); adapt(rdt);
}
boot().catch(e => { console.error(e); mode = 'fail'; ui.fail('The game could not load. Check your connection, then reload the page.'); });

// used by the test pages
export const debug = { adapt, changeMap, map, frame, render, step, enter, openMenu, openBuy, closeMenu, pause, get mode() { return mode; }, set mode(m) { mode = m; }, get renderer() { return renderer; }, get auto() { return auto; }, get tier() { return tier; }, set tier(v) { tier = auto.top = v; }, waves, startWaves, resetWorld, actions, populate };
