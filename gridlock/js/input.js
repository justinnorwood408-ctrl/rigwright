// Keyboard, mouse, pointer lock and touch, reduced to a few values the game reads.
import { game, settings, clamp } from './core.js';

export const input = {
  down: new Set(), dx: 0, dy: 0, wheel: 0, lean: 0, fire: false, aim: false, aimToggle: false,
  stick: { x: 0, z: 0 }, touch: false, locked: false, free: false,       // free: the page may not lock the mouse, so plain mouse moves steer
  onKey: null, onButton: null, onLock: null,
  held(code) { return this.down.has(code); },
  axis() {
    const h = c => (this.down.has(c) ? 1 : 0);
    let x = h('KeyD') + h('ArrowRight') - h('KeyA') - h('ArrowLeft') + this.stick.x, z = h('KeyW') + h('ArrowUp') - h('KeyS') - h('ArrowDown') + this.stick.z;
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
    return { x, z };
  },
  clear() { this.down.clear(); this.fire = this.aim = this.aimToggle = false; this.dx = this.dy = this.wheel = this.lean = 0; this.stick.x = this.stick.z = 0; },
  /** While something else is being steered, the player's own keys read as not pressed. */
  mute(on) { if (on === !!this.kept) return; if (on) { this.kept = { d: this.down, f: this.fire, a: this.aim, l: this.lean, x: this.stick.x, z: this.stick.z, s: this.sprint }; this.down = new Set(); this.fire = this.aim = this.sprint = false; this.lean = this.stick.x = this.stick.z = 0; } else { const k = this.kept; this.kept = null; this.down = k.d; this.fire = k.f; this.aim = k.a; this.lean = k.l; this.stick.x = k.x; this.stick.z = k.z; this.sprint = k.s; } },
  takeLook() { const r = [this.dx, this.dy]; this.dx = this.dy = 0; return r; },
};

let canvas, pace = 0;
export function initInput(el) {
  canvas = el;
  const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox';
  addEventListener('keydown', e => {
    if (typing(e)) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Slash', 'Quote'].includes(e.code) && (input.locked || input.free)) e.preventDefault();
    if (e.code === 'Tab' && game.ui?.menuOpen) e.preventDefault();
    if (e.repeat) return;
    input.down.add(e.code); input.onKey?.(e.code, true, e);
  });
  addEventListener('keyup', e => { input.down.delete(e.code); input.onKey?.(e.code, false, e); });
  addEventListener('blur', () => { input.clear(); });
  document.addEventListener('mousemove', e => {
    if (!input.locked && !input.free) return;
    // some browsers send a single huge jump now and then: ignore it, but not a real flick, which builds up over a few moves
    const m = Math.abs(e.movementX) + Math.abs(e.movementY), jump = m > 400 && m > pace * 8 + 100; pace += (m - pace) * 0.35; if (jump) return;
    input.dx += e.movementX; input.dy += e.movementY;
  });
  canvas.addEventListener('mousedown', e => { if (input.locked || input.free) { e.preventDefault(); button(e.button, true); } });
  addEventListener('mouseup', e => { if (!input.locked && !input.free) return; if (e.button > 2) e.preventDefault(); button(e.button, false); });   // the side buttons must not leave the page
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('wheel', e => { if (input.locked || input.free) { input.wheel += clamp(e.deltaY, -1, 1) > 0 ? 1 : -1; e.preventDefault(); } }, { passive: false });
  document.addEventListener('pointerlockchange', () => {
    input.locked = document.pointerLockElement === canvas;
    if (input.locked) input.free = false; else input.clear();
    input.onLock?.(input.locked);
  });
}
function button(b, on) {
  if (b === 0) input.fire = on;
  if (b === 2) { if (settings.toggleAds) { if (on) input.aimToggle = !input.aimToggle; input.aim = input.aimToggle; } else input.aim = on; }
  input.onButton?.(b, on);
}

/** Ask for the mouse. Resolves true when locked, or when the page has to do without (plain mouse look). */
export async function lockMouse() {
  if (input.touch) return true;
  if (document.pointerLockElement === canvas) return true;
  const once = opts => new Promise(res => {
    let done = false; const end = v => { if (!done) { done = true; document.removeEventListener('pointerlockchange', ok); document.removeEventListener('pointerlockerror', no); res(v); } };
    const ok = () => end(document.pointerLockElement === canvas), no = () => end(false);
    document.addEventListener('pointerlockchange', ok); document.addEventListener('pointerlockerror', no);
    try { const p = opts ? canvas.requestPointerLock(opts) : canvas.requestPointerLock(); p?.catch?.(() => end(false)); } catch { end(false); }
    setTimeout(() => end(document.pointerLockElement === canvas), 700);
  });
  if (!canvas.requestPointerLock) { input.free = true; return true; }
  // after Esc a browser refuses for about a second, so ask again for a moment before giving up
  for (let i = 0; i < 6; i++) {
    if (rawOk) { if (await once({ unadjustedMovement: true })) return (hadLock = true); if (!hadLock) rawOk = false; }   // raw mouse input where the system offers it
    if (await once()) return (hadLock = true);
    if (!hadLock && i) break; await new Promise(r => setTimeout(r, 280));
  }
  if (!hadLock && ++fails >= 2) { input.free = true; return true; }          // never allowed here: steer with plain mouse moves
  return false;
}
let rawOk = true, hadLock = false, fails = 0;
export function freeMouse() { input.free = false; if (document.pointerLockElement) document.exitPointerLock(); }
