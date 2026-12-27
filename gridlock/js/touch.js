// On-screen controls for phones and tablets. Everything the keyboard can do has a button here; the buttons change with what is in your hands.
import { game, settings, clamp, v3 } from './core.js';
import { input } from './input.js';
import { GROUP } from './physics.js';
import { GUNS } from './guns.js';

const _a = v3(), _b = v3(), _f = v3(), MORE = [['KeyT', 'Slow motion', () => game.opts.slow], ['KeyN', 'Fly', () => game.player.noclip], ['KeyP', 'Waves', () => game.waves.on], ['KeyM', 'Fire mode'], ['KeyJ', 'Swap grenade'], ['KeyF', 'Look at gun'], ['KeyG', 'Spawn again'], ['KeyZ', 'Undo'], ['KeyX', 'Delete'], ['KeyK', 'Respawn']];
// what each button is called: gun, physics gun, builder, drone, flying. An empty name hides it.
const NAMES = { fire: ['Fire', 'Grab', 'Place', 'Blow up'], fire2: ['Fire', '', '', ''], aim: ['Aim', 'Shove', 'Remove', ''], jump: ['Jump', 'Jump', 'Jump', 'Up'], crouch: ['Crouch', 'Crouch', 'Crouch', 'Down'], reload: ['Reload', 'Turn', 'Turn', ''], kick: ['Kick', '', '', 'Fast'], nade: ['Nade', '', '', ''], plus: ['', 'Further', 'Next', ''], minus: ['', 'Closer', 'Previous', ''], colour: ['', '', 'Colour', ''], drone: ['Drone', '', '', 'Come home'], leanl: ['◀ Peek', '◀ Peek', '◀ Peek', ''], leanr: ['Peek ▶', 'Peek ▶', 'Peek ▶', ''] };
const KEY = { jump: 'Space', crouch: 'KeyC', reload: 'KeyR', nade: 'KeyH', drone: 'KeyL', use: 'KeyF', colour: 'KeyF' };

export function initTouch(act) {
  const root = document.getElementById('touch'), stick = document.getElementById('stick'), knob = stick.firstElementChild, more = document.getElementById('more'), $ = k => root.querySelector(`[data-t="${k}"]`), looks = new Map(); let move = null, lock = false, kind = -1, lastSee = 0, target = null, shown = '';
  const enable = () => { if (input.touch || input.locked) return; input.touch = true; document.body.classList.add('touch'); game.ui.last.tool = -1; };
  // laptops with a touch screen have both: moving a real mouse brings the mouse controls back
  const leave = () => { input.touch = false; input.clear(); reset(); document.body.classList.remove('touch'); root.hidden = true; if (!game.ui.menuOpen) act.pause(); };
  addEventListener('pointermove', e => { if (input.touch && e.pointerType === 'mouse' && Math.abs(e.movementX) + Math.abs(e.movementY) > 2) leave(); }, true);
  if (matchMedia('(hover: none) and (pointer: coarse)').matches) enable(); addEventListener('pointerdown', e => { if (e.pointerType === 'touch') enable(); }, true);
  // phone browsers zoom on a double tap or a pinch: not in a game
  for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault()); root.addEventListener('touchstart', e => { if (e.target.closest('#stick, #touch') && !e.target.closest('[data-page]')) e.preventDefault(); }, { passive: false });

  const buzz = ms => { if (settings.buzz) navigator.vibrate?.(ms); }, key = (code, on) => { if (on) { input.down.add(code); input.onKey?.(code, true); } else input.down.delete(code); };
  const setAim = on => { input.aim = on; $('aim').classList.toggle('on', on); input.onButton?.(2, on); };
  const press = (k, on) => {
    if (k === 'fire' || k === 'fire2') { input.fire = on; input.onButton?.(0, on); } else if (k === 'aim') { if (game.weapon.tool) setAim(on); else if (on) setAim(!input.aim); }
    else if (k === 'kick') { if (game.heavy.flying) on ? input.down.add('ShiftLeft') : input.down.delete('ShiftLeft'); else if (on) input.onKey?.('KeyV', true); }
    else if (k === 'plus' || k === 'minus') { if (on) game.tools.wheel(game.weapon.tool === 1 ? (k === 'plus' ? -2 : 2) : k === 'plus' ? 1 : -1); } else if (k === 'leanl' || k === 'leanr') input.lean = on ? (k === 'leanl' ? -1 : 1) : 0;
    else if (/^gun\d$/.test(k)) { if (on) { setAim(false); game.weapon.equip(+k[3]); } } else if (KEY[k]) key(KEY[k], on);
  };
  function reset() { move = null; lock = false; target = null; for (const t of looks.values()) if (t.k) { press2(t, false); } looks.clear(); input.stick.x = input.stick.z = 0; input.sprint = false; input.lean = 0; knob.style.transform = ''; stick.style.left = stick.style.top = stick.style.bottom = ''; stick.classList.remove('run'); more.hidden = true; $('aim').classList.remove('on'); input.aim = false; for (const b of root.querySelectorAll('button.on')) b.classList.remove('on'); }
  function press2(t, on) { if (on || t.k !== 'aim' || game.weapon.tool) press(t.k, on); if (t.k !== 'aim' || game.weapon.tool) t.b.classList.toggle('on', on); }

  // these change the page, so they wait for the finished tap: otherwise the tap would also press whatever appears under the finger
  $('menu').addEventListener('click', () => act.menu()); $('buy').addEventListener('click', () => act.buy()); $('songs').addEventListener('click', () => act.songs()); $('pause').addEventListener('click', () => act.pause()); $('more').addEventListener('click', () => { more.hidden = !more.hidden; drawer(); });
  for (const [code, name] of MORE) { const b = document.createElement('button'); b.textContent = name; b.dataset.page = b.dataset.code = code; b.addEventListener('click', () => { input.onKey?.(code, true); drawer(); if (code === 'KeyP' || code === 'KeyK' || code === 'KeyF') more.hidden = true; }); more.append(b); }
  const drawer = () => { MORE.forEach(([, , is], i) => is && more.children[i].setAttribute('aria-pressed', String(!!is()))); };

  root.addEventListener('pointerdown', e => {
    const b = e.target.closest('button'), k = b?.dataset.t; if (b?.dataset.page || e.target.closest('#more')) return; e.preventDefault(); try { root.setPointerCapture(e.pointerId); } catch { /* already lifted */ }
    if (game.player.dead) { looks.set(e.pointerId, { k: 'fire', b: $('fire') }); input.fire = true; return; }   // a tap anywhere gets you back up
    if (k) { const t = { x: e.clientX, y: e.clientY, k, b, look: true }; looks.set(e.pointerId, t); press2(t, true); buzz(8); return; }
    more.hidden = true;
    if (!move && e.clientX < innerWidth * 0.42) { move = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }; lock = false; stick.classList.remove('run'); stick.style.left = e.clientX + 'px'; stick.style.bottom = 'auto'; stick.style.top = e.clientY + 'px'; } else looks.set(e.pointerId, { x: e.clientX, y: e.clientY, look: true });
  });
  root.addEventListener('pointermove', e => {
    if (move?.id === e.pointerId) { const dx = e.clientX - move.x, dy = e.clientY - move.y, l = Math.hypot(dx, dy) || 1, m = Math.min(l, 52), k = clamp((l - 6) / 46, 0, 1), up = -dy / l > 0.7; input.stick.x = dx / l * k; input.stick.z = -dy / l * k; input.sprint = l > 62 && up; lock = l > 104 && up; stick.classList.toggle('run', lock); knob.style.transform = `translate(${dx / l * m}px, ${dy / l * m}px)`; return; }
    const t = looks.get(e.pointerId); if (t?.look) { const s = 2.6 * settings.touchLook * slow; input.dx += (e.clientX - t.x) * s; input.dy += (e.clientY - t.y) * s; t.x = e.clientX; t.y = e.clientY; }
  });
  const end = e => {
    if (move?.id === e.pointerId) { move = null; if (lock) { input.stick.x = 0; input.stick.z = 1; input.sprint = true; } else { input.stick.x = input.stick.z = 0; input.sprint = false; } knob.style.transform = ''; stick.style.left = stick.style.top = stick.style.bottom = ''; return; }   // pushed far up: keeps running until the next touch
    const t = looks.get(e.pointerId); looks.delete(e.pointerId); if (t?.k) { if (![...looks.values()].some(o => o.k === t.k || (/^fire/.test(o.k) && /^fire/.test(t.k)))) press2(t, false); else t.b.classList.remove('on'); }
  };
  root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);

  let slow = 1, hp = 100; const css = () => root.style.setProperty('--k', settings.touchSize);
  /** Aim help: turning slows down when somebody is near the crosshair, and while you aim or fire it leans gently towards them. */
  function help(dt) {
    slow = 1; const p = game.player, w = game.weapon; if (!settings.touchAim || w.tool || p.dead || game.heavy.flying || p.busy) { target = null; return; } const cam = game.camera, see = game.time - lastSee > 0.12; _f.set(0, 0, -1).applyQuaternion(p.aimQ);
    if (see || lastSee > game.time) { lastSee = game.time; target = null; let best = 0.1; for (const n of game.npcs.list) { if (n.dead || n.gone || n.rag) continue; _a.set(n.pos.x, n.pos.y + 1.25, n.pos.z).sub(cam.position); const d = _a.length(); if (d > 60 || d < 1) continue; const an = _a.divideScalar(d).angleTo(_f) - 0.25 / d; if (an < best && game.phys.clear(cam.position, _b.set(n.pos.x, n.pos.y + 1.25, n.pos.z), GROUP.sight)) { best = an; target = n; } } }
    if (!target || target.dead || target.gone) { target = null; return; } _a.set(target.pos.x, target.pos.y + 1.22, target.pos.z).sub(cam.position); const d = _a.length(), yaw = Math.atan2(-_a.x, -_a.z), pitch = Math.asin(clamp(_a.y / d, -1, 1)); let dy = yaw - Math.atan2(-_f.x, -_f.z); dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const dp = pitch - Math.asin(clamp(_f.y, -1, 1)), off = Math.hypot(dy, dp), wide = 0.05 + 0.3 / d;
    if (off < wide) slow = 1 - 0.45 * settings.touchAim; if (off < 0.14 && off > 0.12 / d && (input.fire || input.aim)) { const k = Math.min(1, dt * 5 * settings.touchAim); p.yaw += dy * k; p.pitch += dp * k * 0.7; }
  }
  game.touch = {
    reset, css,
    /** Names and which buttons are there; looked at every picture, the page is only touched when something changed. */
    frame(dt) {
      if (!input.touch || root.hidden) return; help(dt); const p = game.player, w = game.weapon, S = game.shop, fly = !!game.heavy.flying, next = fly ? 3 : Math.max(0, w.shown - 1), near = document.getElementById('near'), use = !fly && !near.hidden, held = w.tool === 1 && !!game.tools.held;
      if (p.health < hp - 4) buzz(35); hp = p.health; const id = [next, w.shown, use && near.querySelector('span').textContent, !!game.music.near, !!game.takedown?.near, held, S.nades.drone, S.nades.he + S.nades.fire, S.kind, p.dead, p.noclip, w.inv.map(i => i.id)].join(); if (id === shown) return; shown = id; if (kind !== next) { kind = next; if (!fly) input.down.clear(); }
      for (const k in NAMES) { const b = $(k); let n = NAMES[k][next]; if (k === 'aim' && held) n = 'Freeze'; if (k === 'kick' && !fly && game.takedown?.near) n = 'Knife'; if (p.noclip && !fly) n = k === 'jump' ? 'Up' : k === 'crouch' ? 'Down' : n; if (k === 'drone' && !fly && !S.nades.drone) n = ''; if (k === 'nade' && n) n = S.nades.he + S.nades.fire ? (S.kind === 'fire' ? 'Fire nade' : 'Nade') : ''; b.hidden = !n; if (n) b.textContent = n; }
      const u = $('use'); u.hidden = !use; if (use) u.textContent = near.querySelector('span').textContent; $('songs').hidden = !use || !!S.near || !game.music.near; for (let i = 0; i < 4; i++) { const b = $('gun' + i); b.setAttribute('aria-current', String(w.shown === i)); b.textContent = i < 2 ? GUNS[w.inv[i].id].name : ['Physics', 'Build'][i - 2]; }
      root.classList.toggle('down', p.dead);
    },
  };
  css();
}
