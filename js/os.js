// Windoze 11, the system both computers run: the PC you build and the workshop laptop.
// This file is the desktop itself: windows, taskbar, start menu, panels and menus. The programs live in their own files.
import { h, b, g, ib, sym, icon, glyph, gb, plural, clamp, wide, calm, wait, slide, swap } from './pcui.js';
import { LIST, PRESETS } from './games.js';
import { tone, audio, volume } from './sound.js';
import { files, notes, paint, calc, task, photos, term, mines, bench } from './apps.js';
import { GET, jobs, steem, launcher, setup, launch, runJobs, stopJobs, live, leaveGame } from './steem.js';
import { browser } from './croma.js';
import { suggest } from './goggle.js';
import { NEWS } from './news.js';
import { rig, snip, beat } from './extra.js';
import { settings, mail, ACCENTS, INDEX } from './settings.js';
import { media, firstRun, sticky } from './boot.js';

/* What each computer remembers */
const KEYS = { pc: 'rigwright.pc', lap: 'rigwright.lap' };
const blank = () => ({
  ready: 0, name: '', wall: 'bloom', games: {}, best: {}, hours: {}, data: {}, prefs: {}, gfx: 'high', steem: 0, mcl: 0, bin: [], dirs: [], pos: {}, hist: [], marks: null, dl: [], recent: [], asked: [], news: [], gone: [], view: 'grid',
  files: [{ d: 'Documents', n: 'Welcome.txt', t: 'Hello!\n\nThis computer is yours. You built it.\n\nTo get games: open Goggle, search for Steem, and download it. Minecroft has its own launcher, on the Macrosoft website.' }],
  bright: 100, scale: 1, vol: 100, wifi: true, blue: true, plane: false, night: false, dark: false, once: false, accent: 'blue', bar: 'mid', isize: 48, hr: 24, lang: 'UK', upd: 0, pins: ['files', 'croma', 'steem', 'set', 'rig', 'snip', 'beat'],
});
const laptop = () => ({ ...blank(), ready: 1, name: 'Workshop', wall: 'slate', pins: ['files', 'croma', 'notes', 'set'], files: [{ d: 'Documents', n: 'About this laptop.txt', t: 'This is the workshop laptop. It is here for looking things up and for making USB sticks.\n\nPlease don’t put games on it. (Sam, that means you.)' }] });
const tidy = (d, base) => {
  const o = { ...base, ...d }; for (const k in o.games) if (!LIST[k]) delete o.games[k];
  if (!PRESETS[o.gfx]) o.gfx = 'high'; if (o.games.mine) o.mcl = 1; if (!(o.isize >= 32 && o.isize <= 72)) o.isize = 48;
  o.pins = Array.isArray(o.pins) ? o.pins.filter(k => APPS[k]) : base.pins; for (const k of ['files', 'bin', 'dirs', 'hist', 'dl', 'recent', 'asked', 'news', 'gone']) if (!Array.isArray(o[k])) o[k] = base[k]; return o;
};
const read = k => { try { return JSON.parse(localStorage.getItem(KEYS[k])); } catch { return null; } };
const BOX = { pc: null, lap: null };
let who = 'pc', PC = blank(), root = null, C = null, wins = [], top = 10, count = 0;
export const restore = (pc, lap) => { BOX.pc = tidy(pc || read('pc'), blank()); BOX.lap = tidy(lap || read('lap'), laptop()); PC = BOX[who]; };
export const snapshot = (k = 'pc') => BOX[k], isOpen = () => !!root;
const save = () => { try { localStorage.setItem(KEYS[who], JSON.stringify(PC)); } catch { /* private window, or storage is full */ } };
// What a small picture of the computer needs: wallpaper, icons and taskbar. The monitor and the laptop on the desk show it.
export const glance = k => { const was = [who, PC]; who = k; PC = BOX[k]; const o = { wall: /url\(["']?(.*?)["']?\)/.exec(wallOf(PC))?.[1] || '', items: items().map(i => ({ i: i.i, n: i.n })), pins: PC.pins.map(p => p), size: PC.isize, lang: PC.lang }; [who, PC] = was; return o; };
// The USB stick has just been pushed in while this computer is on
export const plugged = () => { if (!root) return; X.ding(); drawDesk(); X.again('files'); toast('USB drive (E:)', C.usb.os ? 'Windoze 11 Setup is on it.' : 'It is empty.', ['Open it', () => open('files', 'E:')], 'files'); };
// A new build gets an empty drive. Worlds, best scores and documents come back, as if from an online account.
export const wipe = () => { const p = BOX.pc; Object.assign(p, { ready: 0, act: undefined, driver: 0, pcname: '', games: {}, steem: 0, mcl: 0, bin: [], pos: {}, gone: [], dl: [], recent: [], files: p.files.filter(f => f.d.startsWith('Documents')), dirs: p.dirs.filter(d => d.startsWith('Documents')) }); delete p.data.club; try { localStorage.setItem(KEYS.pc, JSON.stringify(p)); } catch { /* as above */ } };

const pic = n => `url(img/wall/${n}.webp) center/cover`;
export const WALLS = { bloom: ['Folded glass', pic('fold')], forest: ['Forest morning', pic('sage')], ember: ['Forest evening', pic('dawn')], dusk: ['Setting sun', pic('dusk')], clouds: ['Clouds', pic('morning')], blossom: ['Blossom', pic('blossom')], ink: ['Ink', pic('ink')], slate: ['Smoke', pic('smoke')], chrome: ['Liquid chrome', pic('chrome')], sword: ['Sword', pic('sword')], night: ['Midnight', 'linear-gradient(160deg,#1a2740,#070b14)'], plain: ['Plain grey', '#3b4249'] };
// A background is one of these, or a picture from the Pictures folder ("f:" and its name)
const wallOf = p => { const own = p.wall.startsWith('f:') && p.files.find(f => f.img && f.n === p.wall.slice(2)); return own ? `url(${own.img}) center/cover` : (WALLS[p.wall] || WALLS.bloom)[1]; };

/* Programs. `only` keeps one off the other computer, `many` lets it have several windows, `own` means it draws its own title bar. */
export const APPS = {
  croma: { t: 'Goggle Croma', make: browser, w: 1120, h: 700, own: 1 }, files: { t: 'Files', make: files, w: 900, h: 560, many: 1 }, steem: { t: 'Steem', make: steem, w: 1080, h: 680, ink: 1, only: 'pc' }, mcl: { t: 'Minecroft Launcher', make: launcher, w: 920, h: 640, ink: 1, only: 'pc' },
  notes: { t: 'Notepad', make: notes, w: 640, h: 480, many: 1 }, paint: { t: 'Paint', make: paint, w: 940, h: 640 }, photos: { t: 'Photos', make: photos, w: 860, h: 600 }, calc: { t: 'Calculator', make: calc, w: 336, h: 520 }, task: { t: 'Task Manager', make: task, w: 860, h: 580 }, mail: { t: 'Outlock', make: mail, w: 860, h: 560 }, set: { t: 'Settings', make: settings, w: 980, h: 640 }, term: { t: 'Terminal', make: term, w: 760, h: 460, ink: 1 }, mines: { t: 'Mines', make: mines, w: 420, h: 560 },
  bench: { t: 'Lantern benchmark', make: bench, w: 460, h: 330, only: 'pc' }, rig: { t: 'Rigmate', make: rig, w: 780, h: 640, ink: 1, only: 'pc' }, snip: { t: 'Snippet', make: snip, w: 860, h: 640, only: 'pc' }, beat: { t: 'Beatbox', make: beat, w: 800, h: 460, ink: 1 },
  setup: { t: 'Setup', make: setup, w: 560, h: 420, hide: 1 }, media: { t: 'Windoze 11 Setup', make: media, w: 720, h: 560, hide: 1 },
};
const fits = k => APPS[k] && (!APPS[k].only || APPS[k].only === who), has = k => fits(k) && (!GET[k] || PC[k]);
const listed = () => Object.keys(APPS).filter(k => has(k) && !APPS[k].hide).sort((a, c) => APPS[a].t.localeCompare(APPS[c].t));

const $ = s => root.querySelector(s), area = () => { const r = $('.desk').getBoundingClientRect(); return { width: r.width, height: r.height, left: r.left, top: r.top }; };
// What every program is handed to work with
export const X = { get PC() { return PC; }, get C() { return C; }, get who() { return who; }, get root() { return root; }, get wins() { return wins; }, h, b, APPS, WALLS, ACCENTS, has, fits, save, gb, toast, theme, menu, open: (...a) => open(...a), shut: w => shut(w), find: id => find(id), again: id => wins.filter(w => w.id === id).forEach(w => w.go?.()), desk: () => drawDesk(), pin, launch: id => launch(X, id), used, total, left, leave: () => leave(), power, wall: () => wallOf(PC), bars: () => bars(), recent: f => { PC.recent = [f, ...PC.recent.filter(x => x.n !== f.n)].slice(0, 12); save(); } };
export function used() { return (who === 'lap' ? 143 : 34) + (PC.steem ? 1 : 0) + (PC.mcl ? 1 : 0) + Object.keys(PC.games).reduce((s, k) => s + LIST[k].gb, 0); }
export function total() { return C.spec.storage.tb * 1000 * .93; }
export function left() { return total() - used() - jobs.reduce((s, j) => s + (LIST[j.id]?.gb || 0), 0); }

/* Windows */
const MAX = [0, 0, 1, 1], ease = 'cubic-bezier(.1,.9,.2,1)';
const find = id => wins.filter(w => w.id === id).sort((a, c) => c.z - a.z)[0], front = () => wins.find(w => w.on && !w.min);
const move = (e, frames, ms, done) => { if (calm() || root.classList.contains('plain')) return done?.(); const a = e.animate(frames, { duration: ms, easing: ease }); a.onfinish = a.oncancel = () => done?.(); };
function open(id, arg) {
  fly(); shutMenu(); if (!fits(id)) return; const A = APPS[id], was = find(id);
  if (was && !(A.many && arg !== undefined && !was.same?.(arg))) { show(was); if (arg !== undefined) was.go?.(arg); return was; }
  const D = area(), W = Math.min(A.w, D.width - 20), H = Math.min(A.h, D.height - 16), n = count++ % 6, body = h('div', { className: 'wb app-' + id });
  const w = { id, body, min: false, on: false, snap: null, z: 0, box: { x: clamp((D.width - W) / 2 + n * 28 - 60, 8, D.width - W - 8), y: clamp((D.height - H) / 2.4 + n * 24 - 40, 6, Math.max(6, D.height - H - 8)), w: W, h: H } };
  w.title = h('span', { className: 'wname', textContent: A.t }); w.name = t => { w.title.textContent = t; w.el.setAttribute('aria-label', t); };
  const max = g('max', 'Maximise', () => { w.snap = w.snap ? null : MAX; place(w); }, 'wmax'), ctl = h('div', { className: 'wctl' }, g('min', 'Minimise', () => hide(w), 'wmin'), max, g('x', `Close ${A.t}`, () => leaveWin(w), 'wx')); max.innerHTML = '<i></i>'; ctl.firstChild.innerHTML = '<i></i>'; ctl.lastChild.innerHTML = '<i></i>';
  w.bar = h('div', { className: 'wt' }, A.own ? null : [icon(id, 16), w.title], ctl);
  w.el = h('section', { className: 'win' + (A.ink ? ' ink' : '') + (A.own ? ' ownbar' : ''), tabIndex: -1 }, w.bar, body, ...['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw'].map(d => h('i', { className: 'rz rz-' + d })));
  w.name(A.t); wins.push(w); $('.desk').append(w.el); place(w); drag(w); w.el.addEventListener('pointerdown', () => focus(w), true);
  layouts(w, max); A.make(w, arg, X); focus(w); move(w.el, [{ opacity: 0, transform: 'scale(.93)' }, { opacity: 1, transform: 'none' }], 200); return w;
}
function place(w) {
  const D = area(), s = w.snap, r = s ? { x: s[0] * D.width, y: s[1] * D.height, w: s[2] * D.width, h: s[3] * D.height } : w.box, q = w.el.style;
  w.el.classList.toggle('max', s === MAX); w.el.classList.toggle('snapped', !!s); q.left = r.x + 'px'; q.top = r.y + 'px'; q.width = r.w + 'px'; q.height = r.h + 'px'; w.sized?.();
}
function focus(w) { if (w.min) { w.min = false; w.el.hidden = false; } w.z = ++top; w.el.style.zIndex = top; for (const o of wins) { o.on = o === w; o.el.classList.toggle('on', o.on); } bars(); }
const show = w => { const was = w.min; focus(w); if (was) move(w.el, [{ opacity: 0, transform: 'translateY(60px) scale(.8)' }, { opacity: 1, transform: 'none' }], 200); };
function hide(w) { move(w.el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(120px) scale(.6)' }], 170, () => { w.el.hidden = w.min; }); w.min = true; w.on = false; w.el.classList.remove('on'); if (calm() || root.classList.contains('plain')) w.el.hidden = true; const n = wins.filter(o => !o.min).sort((a, c) => c.z - a.z)[0]; n ? focus(n) : bars(); }
const leaveWin = w => { if (w.guard && !w.guard()) return; shut(w); };
function shut(w) { if (!wins.includes(w)) return; w.end?.(); wins = wins.filter(o => o !== w); const e = w.el; e.inert = true; move(e, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.95)' }], 130, () => e.remove()); const n = wins.filter(o => !o.min).sort((a, c) => c.z - a.z)[0]; n ? focus(n) : bars(); }
// Dragging by the title bar, with the edges of the screen as snapping places
function drag(w) {
  const near = (x, y, D) => { const L = x < 12, R = x > D.width - 12, T = y < 60, B = y > D.height - 60; return L ? [0, T ? 0 : B ? .5 : 0, .5, T || B ? .5 : 1] : R ? [.5, T ? 0 : B ? .5 : 0, .5, T || B ? .5 : 1] : y < 6 ? MAX : null; };
  w.bar.addEventListener('dblclick', e => { if (e.target.closest('button,input,.tab') || !wide()) return; w.snap = w.snap ? null : MAX; place(w); });
  w.bar.addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('button,input,.tab') || !wide()) return; const D = area(), sx = e.clientX, sy = e.clientY; let ox = sx - D.left - w.box.x, oy = sy - D.top - w.box.y, on = false, to = null; const ghost = $('.ghost');
    const mv = m => { const x = m.clientX - D.left, y = m.clientY - D.top; if (!on) { if (Math.hypot(m.clientX - sx, m.clientY - sy) < 5) return; on = true; w.bar.setPointerCapture(e.pointerId); if (w.snap) { const s = w.snap; ox = (sx - D.left - s[0] * D.width) / (s[2] * D.width) * w.box.w; oy = Math.min(oy = sy - D.top - s[1] * D.height, 30); w.snap = null; } }
      w.box.x = clamp(x - ox, 90 - w.box.w, D.width - 90); w.box.y = clamp(y - oy, 0, D.height - 40); place(w); to = near(x, y, D); ghost.hidden = !to; if (to) Object.assign(ghost.style, { left: to[0] * 100 + '%', top: to[1] * 100 + '%', width: to[2] * 100 + '%', height: to[3] * 100 + '%', zIndex: w.z - 1 }); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); ghost.hidden = true; if (to) { w.snap = to; place(w); } }; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  for (const z of w.el.querySelectorAll('.rz')) z.onpointerdown = e => {
    if (e.button || !wide()) return; e.preventDefault(); const D = area(), d = z.className.slice(6), B = { ...w.box }, x0 = e.clientX, y0 = e.clientY; if (w.snap) { const s = w.snap; Object.assign(B, { x: s[0] * D.width, y: s[1] * D.height, w: s[2] * D.width, h: s[3] * D.height }); w.snap = null; } z.setPointerCapture(e.pointerId);
    z.onpointermove = m => { const dx = m.clientX - x0, dy = m.clientY - y0, o = { ...B }; if (d.includes('e')) o.w = clamp(B.w + dx, 300, D.width - B.x); if (d.includes('s')) o.h = clamp(B.h + dy, 200, D.height - B.y); if (d.includes('w')) { o.w = clamp(B.w - dx, 300, B.x + B.w); o.x = B.x + B.w - o.w; } if (d.includes('n')) { o.h = clamp(B.h - dy, 200, B.y + B.h); o.y = B.y + B.h - o.h; } w.box = o; place(w); };
    z.onpointerup = z.onpointercancel = () => { z.onpointermove = null; };
  };
}
// Rest on the maximise button to pick a place on the screen
const PLACES = [[[0, 0, .5, 1], [.5, 0, .5, 1]], [[0, 0, .66, 1], [.66, 0, .34, 1]], [[0, 0, .34, 1], [.34, 0, .33, 1], [.67, 0, .33, 1]], [[0, 0, .5, 1], [.5, 0, .5, .5], [.5, .5, .5, .5]], [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]], [[0, 0, .25, 1], [.25, 0, .5, 1], [.75, 0, .25, 1]]];
function layouts(w, btn) {
  let t = 0, p = null; const off = () => { clearTimeout(t); t = setTimeout(() => { p?.remove(); p = null; }, 220); };
  btn.onpointerenter = e => { if (e.pointerType !== 'mouse' || !wide()) return; clearTimeout(t); if (p) return; t = setTimeout(() => { p = h('div', { className: 'layouts', onpointerenter: () => clearTimeout(t), onpointerleave: off }, ...PLACES.map(L => h('div', {}, ...L.map(z => { const e = b('', v => { v.stopPropagation(); p?.remove(); p = null; w.snap = z; place(w); focus(w); }); e.ariaLabel = 'Put the window here'; e.style.cssText = `left:${z[0] * 100}%;top:${z[1] * 100}%;width:${z[2] * 100}%;height:${z[3] * 100}%`; return e; })))); w.bar.append(p); }, 450); }; btn.onpointerleave = off;
}
// A small live picture of a window
function thumb(w, W, H) {
  const c = w.el.cloneNode(true), box = h('div', { className: 'thumb' }, c); c.hidden = false; c.className = w.el.className + ' on'; c.inert = true; const from = w.el.querySelectorAll('canvas'), to = c.querySelectorAll('canvas'); from.forEach((k, i) => { try { to[i].getContext('2d').drawImage(k, 0, 0); } catch { /* a 3D canvas can't be copied */ } });
  const D = area(), s = w.snap, bw = s ? s[2] * D.width : w.box.w, bh = s ? s[3] * D.height : w.box.h, k = Math.min(W / bw, H / bh); c.style.cssText = `left:0;top:0;width:${bw}px;height:${bh}px;transform:scale(${k});transform-origin:0 0;`; box.style.width = bw * k + 'px'; box.style.height = bh * k + 'px'; return box;
}
// A question inside a window: ask(w, 'Save changes?', 'text', [['Save', fn, 1], ['Cancel']])
X.ask = (w, t, p, choices) => { const e = h('div', { className: 'askbg' }, h('div', { className: 'ask', role: 'alertdialog', ariaLabel: t }, h('h3', { textContent: t }), typeof p === 'string' ? h('p', { textContent: p }) : p, h('div', { className: 'askb' }, ...choices.map(([n, f, main]) => b(n, () => { e.remove(); f?.(); }, main ? 'main' : ''))))); w.el.append(e); e.querySelector('input,.main,button')?.focus(); return e; };

/* Taskbar: pinned programs in order, then whatever else is open */
function pin(k) { PC.pins = PC.pins.includes(k) ? PC.pins.filter(p => p !== k) : [...PC.pins, k]; save(); bars(); }
let peekT = 0;
function bars() {
  const ids = [...PC.pins, ...wins.map(w => w.id).filter((k, i, a) => !PC.pins.includes(k) && a.indexOf(k) === i)].filter(fits);
  swap($('.pins'), ...ids.map(id => {
    const mine = wins.filter(w => w.id === id), on = mine.some(w => w === front()), e = b('', () => tap(id, e), [mine.length && 'run', on && 'on', mine.length > 1 && 'many', 'p-' + id].filter(Boolean).join(' ')); e.append(icon(id === 'media' ? 'media' : id === 'setup' ? 'exe' : id, 24)); e.ariaLabel = APPS[id].t + (mine.length ? ', open' : '');
    e.onpointerenter = v => { if (v.pointerType === 'mouse') { clearTimeout(peekT); peekT = setTimeout(() => peek(id, e), $('.peek').hidden ? 420 : 60); } }; e.onpointerleave = () => { clearTimeout(peekT); peekT = setTimeout(() => { if (root) $('.peek').hidden = true; }, 200); };
    e.oncontextmenu = v => { v.preventDefault(); clearTimeout(peekT); $('.peek').hidden = true; jump(id, e); }; return e;
  }));
}
function tap(id, e) { clearTimeout(peekT); $('.peek').hidden = true; const mine = wins.filter(w => w.id === id); if (!mine.length) return has(id) ? open(id) : open('croma', GET[id][0]); if (mine.length > 1) return peek(id, e, true); const w = mine[0]; fly(); w === front() ? hide(w) : show(w); }
function peek(id, e, stay) {
  if (!root || !e.isConnected && !stay) return; const p = $('.peek'), mine = wins.filter(w => w.id === id), r = (e.isConnected ? e : $('.p-' + id)).getBoundingClientRect();
  swap(p, ...(mine.length ? mine.map(w => h('div', { className: 'pk' }, h('div', { className: 'pkt' }, icon(id, 14), h('span', { textContent: w.title.textContent }), g('x', 'Close', v => { v.stopPropagation(); leaveWin(w); p.hidden = true; }, '', false, 13)), h('button', { type: 'button', ariaLabel: `Go to ${w.title.textContent}`, onclick: () => { p.hidden = true; show(w); } }, thumb(w, 190, 116)))) : [h('span', { className: 'tip', textContent: has(id) ? APPS[id].t : `Get ${APPS[id].t}` })]));
  p.className = 'peek' + (mine.length ? '' : ' tipped'); p.hidden = false; const W = p.offsetWidth; p.style.left = clamp(r.left + r.width / 2 - W / 2, 6, innerWidth - W - 6) + 'px'; p.onpointerenter = () => clearTimeout(peekT); p.onpointerleave = () => { peekT = setTimeout(() => { p.hidden = true; }, 160); };
}
function jump(id, e) { const mine = wins.filter(w => w.id === id), r = e.getBoundingClientRect(); menu({ x: r.left + r.width / 2 - 100, y: r.top - 8, up: 1 }, [{ n: APPS[id].t, i: id, f: () => has(id) ? open(id, APPS[id].many && mine.length ? null : undefined) : open('croma', GET[id][0]) }, { n: PC.pins.includes(id) ? 'Unpin from taskbar' : 'Pin to taskbar', g: 'pin', f: () => pin(id) }, mine.length && { n: mine.length > 1 ? 'Close all windows' : 'Close window', g: 'x', f: () => mine.forEach(leaveWin) }]); }

/* Menus: {n: words, g: line symbol or i: icon, k: shortcut, on: ticked, off: greyed out, sub: more, f: what it does}. A null draws a line. */
let menuEl = null;
function shutMenu() { menuEl?.remove(); menuEl = null; }
function menu(at, items) {
  shutMenu(); const make = L => h('div', { className: 'ctx', role: 'menu' }, ...L.filter(i => i !== undefined && i !== false && i !== 0).map(i => {
    if (!i) return h('hr'); const e = h('button', { type: 'button', role: 'menuitem', disabled: !!i.off, className: i.red ? 'red' : '' }, i.on != null ? sym(i.on ? 'ok' : '', 15) : i.i ? icon(i.i, 17) : sym(i.g || '', 17), h('span', { textContent: i.n }), i.k && h('small', { textContent: i.k }), i.sub && sym('r', 13));
    if (i.sub) { const w = h('div', { className: 'subw' }, e), opens = () => { if (w.children.length > 1) return; const s = make(i.sub); w.append(s); const r = s.getBoundingClientRect(); if (r.right > innerWidth - 6) s.classList.add('left'); if (r.bottom > innerHeight - 6) s.style.top = Math.min(0, innerHeight - 8 - r.bottom) + 'px'; }; w.onpointerenter = opens; w.onpointerleave = () => w.children[1]?.remove(); e.onclick = opens; return w; }
    e.onclick = () => { shutMenu(); i.f?.(); }; return e;
  }));
  const m = menuEl = make(items); root.append(m); const r = m.getBoundingClientRect(); m.style.left = clamp(at.x, 6, innerWidth - r.width - 6) + 'px'; m.style.top = clamp(at.up ? at.y - r.height : at.y, 6, innerHeight - r.height - 6) + 'px';
  m.onkeydown = e => { const L = [...m.querySelectorAll('button:not(:disabled)')], i = L.indexOf(document.activeElement); if (e.key === 'ArrowDown') L[(i + 1) % L.length].focus(); else if (e.key === 'ArrowUp') L[(i - 1 + L.length) % L.length].focus(); else return; e.preventDefault(); }; m.querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); return m;
}
X.under = e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.bottom + 4 }; };

/* Looks */
export function theme() {
  if (!root) return; const mute = !audio.on || !PC.vol, net = PC.wifi && !PC.plane; root.classList.toggle('dark', !!PC.dark); root.style.setProperty('--acc', ACCENTS[PC.accent] || ACCENTS.blue); root.style.setProperty('--z', PC.scale); $('.dimmer').style.opacity = (100 - PC.bright) / 100 * .85; $('.warm').hidden = !PC.night; $('.actv').hidden = PC.act !== 0; $('.osx').classList.toggle('barleft', PC.bar === 'left');
  $('.lang').lastChild.textContent = PC.lang; volume(PC.vol / 100); $('.tray').innerHTML = glyph(net ? 'net' : PC.plane ? 'plane' : 'nonet', 17) + glyph(mute ? 'mute' : 'sound', 17) + (who === 'lap' ? glyph('batt', 19) : ''); $('.desk').style.background = wallOf(PC); $('.bells').classList.toggle('new', PC.news.some(n => !n.seen)); clockNow(true);
}
const online = () => PC.wifi && !PC.plane; X.online = online;
let lastMin = '';
function clockNow(force) { if (!root) return; const d = new Date(), t = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: PC.hr === 12 }); if (t === lastMin && !force) return; lastMin = t; swap($('.clock time'), h('b', { textContent: t }), h('span', { textContent: d.toLocaleDateString(PC.lang === 'US' ? 'en-US' : 'en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }) })); const L = $('.lockscr'); if (L) { L.querySelector('b').textContent = t; L.querySelector('span').textContent = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); } }

/* Panels above the taskbar, one at a time */
export function fly(kind) {
  const o = $('.fly'), was = o.dataset.k; o.hidden = true; o.dataset.k = ''; root.classList.remove('viewing'); root.querySelectorAll('.tbar [aria-expanded]').forEach(e => e.removeAttribute('aria-expanded')); if (!kind || was === kind) return; shutMenu(); if (kind !== 'start') swap($('.toasts')); o.dataset.k = kind; root.classList.toggle('viewing', kind === 'view'); o.className = 'fly f-' + kind; swap(o, ...FLY[kind]()); o.hidden = false; $(`.t-${kind}`)?.setAttribute('aria-expanded', 'true'); if (wide()) o.querySelector('input[type=text]')?.focus();
}
const POWER = () => [{ n: 'Lock', g: 'lock', f: () => lock() }, { n: 'Sleep', g: 'moon', f: () => power('sleep') }, who === 'pc' && { n: 'Shut down', g: 'power', f: () => power('off') }, who === 'pc' && { n: 'Restart', g: 'reload', f: () => power('restart') }];
// Everything the search box looks through
function things() {
  return [...listed().map(k => ({ n: APPS[k].t, t: 'App', i: k, f: () => open(k), app: k })), ...Object.keys(PC.games).map(k => ({ n: LIST[k].name, t: 'Game', i: k, f: () => X.launch(k), game: k })), ...INDEX.map(([n, s]) => ({ n, t: 'Setting', i: 'set', f: () => open('set', s) })), ...PC.files.map(f => ({ n: f.n, t: f.d, i: fileIcon(f), f: () => openFile(f) }))];
}
export const fileIcon = f => f.dir ? 'files' : f.iso ? 'iso' : f.exe ? 'exe' : f.img ? 'photos' : f.i || (/\.chr$/.test(f.n) ? 'chr' : /\.(html?|url)$/.test(f.n) ? 'html' : /\.(dll|sys|ini|cfg)$/.test(f.n) ? 'sys' : 'txt');
export function openFile(f) { if (f.iso) return toast('That is a disk image', 'It has to be written to a USB stick first. The Media Creation Tool does that for you.', ['Get it', () => open('croma', 'macrosoft.com/software-download/windoze11')], 'croma'); if (f.exe) return f.exe === 'media' ? open('media') : open('setup', f.exe); X.recent({ n: f.n, d: f.d }); f.img ? open('photos', f) : open('notes', f); }
X.fileIcon = fileIcon; X.openFile = openFile;
// Take the USB stick out. `go` also shuts the laptop and carries the stick to the PC.
X.eject = go => { if (C.usb?.at !== who) return; tone(784, .14, 'sine', .08, 392); C.eject?.(go); X.again('files'); drawDesk(); toast('Safe to remove hardware', 'You can take the USB stick out now.', null, 'files'); };
const rank = (n, q) => { const a = n.toLowerCase(); return a === q ? 100 : a.startsWith(q) ? 80 - a.length / 9 : a.split(/[^a-z0-9]+/).some(w => w.startsWith(q)) ? 60 - a.length / 9 : a.includes(q) ? 40 - a.length / 9 : 0; };
const VIEW = () => { const n = wins.length, W = Math.min(n < 2 ? 680 : n < 5 ? 470 : n < 7 ? 390 : 290, innerWidth - 60); return [W, W * .64]; };
const FLY = {
  start() {
    const box = h('div', { className: 'st-in' }), cell = (i, n, f, k) => { const e = b('', () => { fly(); f(); }); e.append(icon(i, 34), h('span', { textContent: n })); if (k) e.oncontextmenu = v => { v.preventDefault(); menu({ x: v.clientX, y: v.clientY }, [{ n: 'Open', i, f }, { n: PC.pins.includes(k) ? 'Unpin from taskbar' : 'Pin to taskbar', g: 'pin', f: () => pin(k) }]); }; return e; };
    const pinned = () => { const games = Object.keys(PC.games), rec = [...(jobs.length ? [] : []), ...PC.recent.map(r => ({ r, f: PC.files.find(f => f.n === r.n && f.d === r.d) })).filter(x => x.f).slice(0, 4).map(({ f }) => [fileIcon(f), f.n, f.d, () => openFile(f)]), ...games.slice(-4).map(k => [k, LIST[k].name, 'Installed game', () => X.launch(k)])].slice(0, 6);
      swap(box, h('div', { className: 'st-h' }, h('b', { textContent: 'Pinned' }), b('All apps', all, 'lnkb')), h('div', { className: 'sapps' }, ...listed().filter(k => k !== 'bench').sort((a, c) => ORDER.indexOf(a) - ORDER.indexOf(c)).slice(0, 18).map(k => cell(k, APPS[k].t.replace('Goggle ', '').replace(' Launcher', ''), () => open(k), k))), h('div', { className: 'st-h' }, h('b', { textContent: 'Recommended' })), rec.length ? h('div', { className: 'srec' }, ...rec.map(([i, n, t, f]) => { const e = b('', () => { fly(); f(); }); e.append(icon(i, 30), h('span', {}, h('b', { textContent: n }), h('small', { textContent: t }))); return e; })) : h('p', { className: 'dim', textContent: who === 'lap' ? 'Files you open show up here.' : 'Games you install and files you open show up here.' })); };
    const all = () => { let was = ''; swap(box, h('div', { className: 'st-h' }, h('b', { textContent: 'All apps' }), b('Back', pinned, 'lnkb')), h('div', { className: 'sall' }, ...[...listed().map(k => [APPS[k].t, k, () => open(k), k]), ...Object.keys(PC.games).map(k => [LIST[k].name, k, () => X.launch(k)])].sort((a, c) => a[0].localeCompare(c[0])).flatMap(([n, i, f, k]) => { const L = n[0].toUpperCase(), e = cell(i, n, f, k), o = L === was ? [e] : [h('b', { textContent: L }), e]; was = L; return o; }))); };
    pinned(); const pw = g('power', 'Power', () => { const r = pw.getBoundingClientRect(); menu({ x: r.right - 170, y: r.top - 6, up: 1 }, POWER()); }), me = b('', () => { fly(); open('set', 'you'); }, 'me'); me.append(h('i', { textContent: (PC.name || 'P')[0].toUpperCase() }), h('span', { textContent: PC.name || 'Player' }));
    return [h('div', { className: 'st-s', onclick: () => fly('find') }, sym('find', 16), h('span', { textContent: 'Search for apps, settings and documents' })), box, h('div', { className: 'sfoot' }, me, b(who === 'lap' ? 'Close the laptop' : 'Back to the bench', leave, 'soft'), pw)];
  },
  find() {
    let kind = '', pick = 0, L = []; const out = h('div', { className: 'hits' }), side = h('div', { className: 'side' }), q = h('input', { type: 'text', placeholder: 'Type here to search', ariaLabel: 'Search this computer', spellcheck: false, autocomplete: 'off', oninput: () => { pick = 0; draw(); } }), chips = h('div', { className: 'chips' }, ...[['', 'All'], ['App', 'Apps'], ['File', 'Documents'], ['Setting', 'Settings'], ['Web', 'Web']].map(([k, t]) => { const e = b(t, () => { kind = k; pick = 0; [...chips.children].forEach(x => x.setAttribute('aria-pressed', x === e)); draw(); q.focus(); }); e.setAttribute('aria-pressed', !k); return e; }));
    const go = i => { fly(); L[i]?.f(); };
    function draw() {
      const t = q.value.trim().toLowerCase(), web = s => ({ n: s, t: 'Search the web', i: 'croma', f: () => open('croma', s), web: 1 }), group = x => x.t === 'App' || x.t === 'Game' ? 'App' : x.t === 'Setting' ? 'Setting' : 'File'; let local = kind === 'Web' ? [] : things().filter(x => !kind || group(x) === kind);
      if (t) local = local.map(x => { const s = rank(x.n, t); return { ...x, s: s && s + (x.t === 'App' ? 4 : 0) }; }).filter(x => x.s > 0).sort((a, c) => c.s - a.s).slice(0, kind ? 12 : 6); else local = local.filter(x => kind || x.t === 'App').slice(0, kind ? 12 : 7);
      L = [...local, ...(t && (!kind || kind === 'Web') ? [web(q.value.trim()), ...suggest(t, 5).filter(s => s !== t).map(web)] : [])].slice(0, 12); pick = clamp(pick, 0, Math.max(0, L.length - 1));
      swap(out, h('h4', { textContent: t ? 'Best match' : 'Suggested' }), ...L.flatMap((x, i) => { const e = b('', () => go(i), i === pick ? 'at' : ''); e.append(x.web ? sym('find', 18) : icon(x.i, i || !t ? 24 : 36), h('span', {}, h('b', { textContent: x.n }), (!i || !x.web) && h('small', { textContent: x.t }))); if (!i && t) e.classList.add('best'); e.onpointerenter = () => { if (pick !== i) { pick = i; out.querySelectorAll('button').forEach((o, j) => o.classList.toggle('at', j === i)); aside(); } }; return i === 1 && t ? [h('h4', { textContent: 'More' }), e] : [e]; })); aside();
    }
    function aside() { const x = L[pick]; if (!x) return swap(side, h('p', { className: 'dim', textContent: 'Nothing here is called that.' })); swap(side, icon(x.i, 64), h('h3', { textContent: x.n }), h('small', { textContent: x.t }), h('div', { className: 'acts' }, g('share', x.web ? 'Open results in Croma' : 'Open', () => go(pick), '', true, 16), x.app && g('pin', PC.pins.includes(x.app) ? 'Unpin from taskbar' : 'Pin to taskbar', () => { pin(x.app); aside(); }, '', true, 16), x.game && g('info', 'See it in the library', () => { fly(); open(LIST[x.game].mcl ? 'mcl' : 'steem', LIST[x.game].mcl ? undefined : x.game); }, '', true, 16))); }
    q.onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pick = clamp(pick + (e.key === 'ArrowDown' ? 1 : -1), 0, L.length - 1); draw(); } }; draw(); return [h('form', { onsubmit: e => { e.preventDefault(); go(pick); } }, sym('find', 18), q), chips, h('div', { className: 'two' }, out, side)];
  },
  view: () => wins.length ? [h('div', { className: 'vgrid' }, ...[...wins].sort((a, c) => c.z - a.z).map(w => h('div', { className: 'pk' }, h('div', { className: 'pkt' }, icon(w.id === 'setup' ? 'exe' : w.id, 16), h('span', { textContent: w.title.textContent }), g('x', 'Close', () => { leaveWin(w); fly(); if (wins.length) fly('view'); }, '', false, 14)), h('button', { type: 'button', ariaLabel: `Go to ${w.title.textContent}`, onclick: () => { fly(); show(w); } }, thumb(w, ...VIEW())))))] : [h('p', { textContent: 'No windows are open.' })],
  weather: () => [h('div', { className: 'wcard sky' }, h('div', {}, h('b', { textContent: 'Benchford' }), h('strong', { textContent: '10°' }), h('span', { textContent: 'Mostly cloudy' })), icon('sun', 72), h('div', { className: 'days' }, ...[['Now', 10], ['Later', 11], ['Tonight', 7], ['Tomorrow', 12]].map(([d, t]) => h('span', {}, d, h('b', { textContent: t + '°' }))))), h('div', { className: 'wcard' }, h('b', { textContent: 'Inside your computer' }), h('div', { className: 'temps2' }, h('span', {}, 'Processor', h('b', { textContent: C.m.cpuT + ' °C' })), h('span', {}, 'Graphics', h('b', { textContent: C.m.gpuT + ' °C' })), h('span', {}, 'Fans', h('b', { textContent: C.m.noise + ' dB' })))), h('div', { className: 'wcard' }, h('b', { textContent: 'In the news' }), ...NEWS.slice(0, 4).map(n => { const e = b('', () => { fly(); open('croma', n.u); }, 'nws'); e.append(h('span', { textContent: n.t }), h('small', { textContent: n.by })); return e; }))],
  quick: () => { const T = (n, s, get, set) => { const e = g(s, n, () => { set(!get()); save(); theme(); [...e.parentNode.parentNode.querySelectorAll('.qt button')].forEach(x => x.sync()); }); const w = h('div', { className: 'qt' }, e, h('span', { textContent: n })); e.sync = () => e.setAttribute('aria-pressed', !!get()); e.sync(); return w; }; return [h('div', { className: 'quick' }, T('Wi-Fi', 'net', () => PC.wifi && !PC.plane, x => { PC.wifi = x; if (x) PC.plane = false; }), T('Bluetooth', 'blue', () => PC.blue && !PC.plane, x => { PC.blue = x; if (x) PC.plane = false; }), T('Aeroplane mode', 'plane', () => PC.plane, x => { PC.plane = x; }), T('Night light', 'moon', () => PC.night, x => { PC.night = x; }), T('Dark mode', 'sun', () => PC.dark, x => { PC.dark = x; }), T('Sound', 'sound', () => audio.on, x => { audio.on = x; })), h('label', {}, sym('sun', 19), slide('Brightness', 30, 100, 1, PC.bright, v => { PC.bright = v; theme(); }, save)), h('label', {}, sym('sound', 19), slide('Volume', 0, 100, 1, PC.vol, v => { PC.vol = v; if (v) audio.on = true; theme(); }, () => { save(); tone(660, .12, 'sine', .1); })), h('div', { className: 'fend' }, h('span', { textContent: who === 'lap' ? 'Battery 82%' : online() ? 'Connected to The_Promised_LAN' : 'Not connected' }), g('gear', 'All settings', () => { fly(); open('set'); }))]; },
  cal: () => {
    const d = new Date(), at = new Date(d.getFullYear(), d.getMonth(), 1), cal = h('div', { className: 'cal' }), list = h('div', { className: 'nlist' }), step = n => { at.setMonth(at.getMonth() + n); draw(); };
    const draw = () => { const first = (at.getDay() + 6) % 7, days = Array.from({ length: 42 }, (_, i) => new Date(at.getFullYear(), at.getMonth(), i - first + 1)); swap(cal, h('div', { className: 'calh' }, h('b', { textContent: at.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) }), g('u', 'Last month', () => step(-1), '', false, 15), g('d', 'Next month', () => step(1), '', false, 15)), h('div', { className: 'days7' }, ...['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(t => h('small', { textContent: t })), ...days.map(x => h('span', { textContent: x.getDate(), className: (x.getMonth() !== at.getMonth() ? 'out' : '') + (x.toDateString() === d.toDateString() ? ' today' : '') })))); };
    const notesNow = () => swap(list, h('div', { className: 'calh' }, h('b', { textContent: 'Notifications' }), PC.news.length ? b('Clear all', () => { PC.news = []; save(); theme(); notesNow(); }, 'lnkb') : null), ...(PC.news.length ? PC.news.slice(0, 5).map(n => h('div', { className: 'note' }, h('b', { textContent: n.t }), h('span', { textContent: n.p }))) : [h('p', { className: 'dim', textContent: 'No new notifications' })])); draw(); notesNow(); PC.news.forEach(n => { n.seen = 1; }); $('.bells').classList.remove('new'); return [list, h('div', { className: 'cald', textContent: d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) }), cal];
  },
  cloud: () => [h('b', { textContent: 'WunDrive' }), h('span', { textContent: online() ? 'Up to date. Your documents, game worlds and best scores follow you to your next build.' : 'Waiting for Wi-Fi.' }), b('Open Documents', () => { fly(); open('files', 'Documents'); })],
  more: () => [h('div', { className: 'trayx' }, ib('task', 'Task Manager', () => { fly(); open('task'); }), who === 'pc' && ib('rig', 'Rigmate', () => { fly(); open('rig'); }), C.usb?.at === who && g('eject', 'Eject USB drive', () => { fly(); X.eject(); }, '', true)), h('span', { textContent: `Processor ${C.m.cpuT} °C, graphics ${C.m.gpuT} °C` })],
};
const ORDER = ['croma', 'files', 'steem', 'mcl', 'set', 'mail', 'notes', 'paint', 'photos', 'calc', 'snip', 'rig', 'beat', 'term', 'mines', 'task'];

/* Messages in the corner. They are kept in the calendar panel afterwards. */
export function toast(t, p, act, ic = 'win') {
  if (!root) return; const e = h('div', { className: 'toast', role: 'status' }, h('div', { className: 'toh' }, icon(ic, 16), h('small', { textContent: ic === 'win' ? 'Windoze' : APPS[ic]?.t || LIST[ic]?.name || 'Windoze' }), g('x', 'Close', () => e.remove(), '', false, 14)), h('b', { textContent: t }), h('span', { textContent: p }), act && b(act[0], () => { e.remove(); act[1](); }, 'main')); $('.toasts').append(e); while ($('.toasts').children.length > 3) $('.toasts').firstChild.remove();
  PC.news = [{ t, p }, ...PC.news].slice(0, 12); $('.bells').classList.add('new'); tone(880, .12, 'sine', .08, 1174); setTimeout(() => e.remove(), act ? 16000 : 6500);
}
X.ding = () => { tone(523, .16, 'sine', .1, 523); setTimeout(() => tone(784, .22, 'sine', .1, 784), 130); }; X.dong = () => { tone(784, .16, 'sine', .1, 784); setTimeout(() => tone(523, .22, 'sine', .1, 523), 130); };

/* The desktop and its icons */
const items = () => [
  { k: 'bench0', i: 'bench0', n: who === 'lap' ? 'Close the laptop' : 'Back to the bench', f: leave }, { k: 'bin', i: PC.bin.length ? 'binfull' : 'bin', n: 'Recycle Bin', f: () => open('files', 'Recycle Bin') }, { k: 'pc', i: 'pc', n: 'This PC', f: () => open('files', 'This PC') },
  ...['croma', 'steem', 'mcl', 'bench'].filter(k => has(k) && !PC.gone.includes(k)).map(k => ({ k, i: k, n: APPS[k].t, f: () => open(k), sc: 1, app: k })), ...Object.keys(PC.games).filter(k => !PC.gone.includes(k)).map(k => ({ k, i: k, n: LIST[k].name, f: () => X.launch(k), sc: 1, game: k })),
  ...PC.dirs.filter(d => d.startsWith('Desktop/') && !d.slice(8).includes('/')).map(d => ({ k: 'd:' + d, i: 'files', n: d.slice(8), f: () => open('files', d), dir: d })), ...PC.files.filter(f => f.d === 'Desktop').map(f => ({ k: 'f:' + f.n, i: fileIcon(f), n: f.n, f: () => openFile(f), file: f })),
];
function drawDesk() {
  if (!root) return; const s = PC.isize, cw = Math.round(s + 38), ch = Math.round(s + 52), box = $('.icons'), D = area(), rows = Math.max(1, Math.floor((D.height - 12) / ch)), cols = Math.max(1, Math.floor((D.width - 8) / cw)), taken = new Set(), L = items(), key = (c, r) => c + ',' + r; box.style.setProperty('--cw', cw + 'px'); box.style.setProperty('--ch', ch + 'px');
  for (const it of L) { const p = PC.pos[it.k]; if (p && p[0] < cols && p[1] < rows && !taken.has(key(...p))) { it.at = p; taken.add(key(...p)); } } let n = 0; for (const it of L) if (!it.at) { while (taken.has(key(Math.floor(n / rows), n % rows))) n++; it.at = [Math.floor(n / rows), n % rows]; taken.add(key(...it.at)); }
  swap(box, ...L.map(it => {
    const e = b('', null, it.sc ? 'sc' : ''); e.it = it; e.append(icon(it.i, s), h('span', { textContent: it.n })); e.style.left = it.at[0] * cw + 'px'; e.style.top = it.at[1] * ch + 'px'; let touch = false, moved = false;
    e.onclick = v => { if (moved) { moved = false; return; } if (!v.detail || touch || PC.once) return it.f(); if (!v.ctrlKey) pickOnly(e); else e.classList.toggle('sel'); }; e.ondblclick = () => { if (!PC.once && !touch) it.f(); };
    e.onpointerdown = v => { touch = v.pointerType !== 'mouse'; fly(); shutMenu(); if (v.button || touch) return; const x0 = v.clientX, y0 = v.clientY; let G = null;
      const mv = m => { const dx = m.clientX - x0, dy = m.clientY - y0; if (!G) { if (Math.hypot(dx, dy) < 6) return; if (!e.classList.contains('sel')) pickOnly(e); G = [...box.querySelectorAll('.sel')]; moved = true; } G.forEach(o => { o.style.transform = `translate(${dx}px,${dy}px)`; o.classList.add('fly1'); }); };
      const up = u => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (!G) return; const dx = Math.round((u.clientX - x0) / cw), dy = Math.round((u.clientY - y0) / ch), over = document.elementsFromPoint(u.clientX, u.clientY).map(o => o.closest?.('.icons button')).find(o => o && !G.includes(o)); if (over?.it.k === 'bin' && G.some(o => o.it.file)) { G.forEach(o => o.it.file && recycle(o.it.file)); } else for (const o of L) PC.pos[o.k] = o.at; if (over?.it.k !== 'bin') for (const o of G) { let [c, r] = [clamp(o.it.at[0] + dx, 0, cols - 1), clamp(o.it.at[1] + dy, 0, rows - 1)]; const others = new Set(L.filter(i => i !== o.it).map(i => key(...PC.pos[i.k]))); while (others.has(key(c, r))) { r++; if (r >= rows) { r = 0; c = (c + 1) % cols; } } PC.pos[o.it.k] = [c, r]; } save(); drawDesk(); setTimeout(() => { moved = false; }); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); };
    e.oncontextmenu = v => { v.preventDefault(); v.stopPropagation(); if (!e.classList.contains('sel')) pickOnly(e); menu({ x: v.clientX, y: v.clientY }, [{ n: 'Open', i: it.i, f: it.f }, it.app && { n: PC.pins.includes(it.app) ? 'Unpin from taskbar' : 'Pin to taskbar', g: 'pin', f: () => pin(it.app) }, it.k === 'bin' && { n: 'Empty Recycle Bin', g: 'bin', off: !PC.bin.length, f: () => { PC.bin = []; save(); crumple(); drawDesk(); X.again('files'); } }, it.sc && null, it.sc && { n: 'Remove from the desktop', g: 'x', f: () => { PC.gone.push(it.k); save(); drawDesk(); } }, it.game && { n: 'Uninstall', g: 'bin', f: () => open(LIST[it.game].mcl ? 'mcl' : 'steem', LIST[it.game].mcl ? undefined : it.game) }, (it.file || it.dir) && null, it.file && { n: 'Delete', g: 'bin', k: 'Del', f: () => recycle(it.file) }, (it.file || it.dir) && { n: 'Show in Files', g: 'folder', f: () => open('files', 'Desktop') }, it.k === 'pc' && { n: 'Properties', g: 'info', f: () => open('set', 'about') }]); };
    return e;
  })); bars();
}
const pickOnly = e => { $('.icons').querySelectorAll('.sel').forEach(o => o.classList.remove('sel')); e?.classList.add('sel'); };
export const crumple = () => tone(300, .15, 'triangle', .1, 140);
export function recycle(f) { PC.files = PC.files.filter(x => x !== f); PC.bin.push(f); save(); crumple(); drawDesk(); X.again('files'); }
X.recycle = recycle; X.crumple = crumple;
function newFile(dir) { const d = 'Desktop'; let n = 1, name = dir ? 'New folder' : 'New Text Document.txt'; const free = x => dir ? !PC.dirs.includes(`${d}/${x}`) : !PC.files.some(f => f.d === d && f.n === x); while (!free(name)) { n++; name = dir ? `New folder (${n})` : `New Text Document (${n}).txt`; } dir ? PC.dirs.push(`${d}/${name}`) : PC.files.push({ d, n: name, t: '' }); save(); drawDesk(); }
function deskMenu(v) {
  if (v.target.closest('.win')) return; v.preventDefault(); const size = (n, s) => ({ n, on: PC.isize === s, f: () => { PC.isize = s; PC.pos = {}; save(); drawDesk(); } });
  menu({ x: v.clientX, y: v.clientY }, [{ n: 'View', g: 'grid', sub: [size('Large icons', 72), size('Medium icons', 48), size('Small icons', 36)] }, { n: 'Tidy up icons', g: 'sort', f: () => { PC.pos = {}; save(); drawDesk(); } }, { n: 'Refresh', g: 'reload', f: () => { $('.icons').style.opacity = 0; setTimeout(() => { $('.icons').style.opacity = ''; drawDesk(); }, 90); } }, null, { n: 'New', g: 'plus', sub: [{ n: 'Folder', i: 'files', f: () => newFile(1) }, { n: 'Text document', i: 'txt', f: () => newFile() }] }, null, { n: 'Display settings', g: 'desk', f: () => open('set', 'system') }, { n: 'Personalise', g: 'brush', f: () => open('set', 'look') }, { n: 'Open Terminal', g: 'run', f: () => open('term') }]);
}
// Drag across the empty desktop to select icons
function band(v) {
  if (v.button || v.pointerType !== 'mouse' || v.target !== $('.icons') && v.target !== $('.desk')) return; pickOnly(); const D = area(), x0 = v.clientX - D.left, y0 = v.clientY - D.top, B = $('.band');
  const mv = m => { const x = m.clientX - D.left, y = m.clientY - D.top, r = { l: Math.min(x, x0), t: Math.min(y, y0), w: Math.abs(x - x0), h: Math.abs(y - y0) }; if (r.w + r.h < 6) return; B.hidden = false; B.style.cssText = `left:${r.l}px;top:${r.t}px;width:${r.w}px;height:${r.h}px`; for (const e of $('.icons').children) e.classList.toggle('sel', e.offsetLeft < r.l + r.w && e.offsetLeft + e.offsetWidth > r.l && e.offsetTop < r.t + r.h && e.offsetTop + e.offsetHeight > r.t); };
  const up = () => { B.hidden = true; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); }; addEventListener('pointermove', mv); addEventListener('pointerup', up);
}

/* Locking, sleeping and turning off */
export function lock() { if ($('.lockscr')) return; fly(); shutMenu(); const L = h('div', { className: 'lockscr', tabIndex: 0 }, h('b'), h('span'), h('small', { textContent: wide() ? 'Click or press any key' : 'Tap to open' }), h('div', { className: 'lk' }, sym(online() ? 'net' : 'nonet', 20), who === 'lap' && sym('batt', 22))); L.style.background = wallOf(PC); $('.osx').inert = true; $('.osx').after(L); clockNow(true); const go = () => { L.onclick = L.onkeydown = null; $('.osx').inert = false; tone(523, .3, 'sine', .07, 784); const end = () => L.remove(); if (calm()) return end(); const a = L.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-100%)', opacity: .6 }], { duration: 380, easing: 'cubic-bezier(.5,0,.2,1)' }); a.onfinish = a.oncancel = end; }; L.onclick = go; L.onkeydown = e => { e.preventDefault(); go(); }; L.focus({ preventScroll: true }); }
async function power(kind) {
  fly(); wins.forEach(w => w.end?.()); wins.forEach(w => { w.el.remove(); }); wins = []; bars(); const word = { restart: 'Restarting', off: 'Shutting down', sleep: '' }[kind], s = h('div', { className: 'pscr' + (kind === 'sleep' ? ' dead' : ''), tabIndex: 0 }, word && h('div', { className: 'dots' }, ...Array.from({ length: 6 }, () => h('i'))), word && h('span', { textContent: word })); root.append(s);
  if (kind === 'sleep') { s.focus(); s.title = 'Asleep. Click to wake it.'; s.onclick = s.onkeydown = () => { s.remove(); lock(); }; return; } tone(784, .3, 'sine', .07, 392); await wait(1700); if (!root) return; const f = kind === 'off' ? C.off : C.restart; close(); f();
}

/* Turning it on */
export function start(ctx) {
  if (root) return; C = ctx; who = ctx.who || 'pc'; if (!BOX[who]) restore(); PC = BOX[who]; count = 0; top = 10;
  const T = (kind, label, c, ...kids) => { const e = b('', () => fly(kind), `t-${kind} ${c}`); e.append(...kids); e.ariaLabel = label; return e; };
  root = h('div', { id: 'pc', className: `is-${who}` + (document.body.classList.contains('plain') ? ' plain' : '') },
    h('div', { className: 'osx' },
      h('div', { className: 'desk' }, h('div', { className: 'icons' }), h('div', { className: 'band', hidden: true }), h('div', { className: 'ghost', hidden: true }), h('div', { className: 'actv', hidden: true }, h('b', { textContent: 'Activate Windoze' }), h('span', { textContent: 'Go to Settings to activate Windoze.' }))),
      h('div', { className: 'fly', hidden: true }), h('div', { className: 'peek', hidden: true }),
      h('div', { className: 'tbar' },
        h('div', { className: 'tl' }, T('weather', 'Weather and news', 'wx0', icon('sun', 26), h('span', {}, h('span', { textContent: '10°C' }), h('span', { textContent: 'Mostly cloudy' })))),
        h('div', { className: 'mid' }, T('start', 'Start', 'st', icon('start', 26)), T('find', 'Search', 'find', sym('find', 17), h('span', { textContent: 'Search' })), T('view', 'Open windows', 'tview', icon('view', 26)), h('div', { className: 'pins' })),
        h('div', { className: 'tr' }, T('more', 'More', 'more', sym('u', 15)), T('cloud', 'WunDrive', 'cloud', icon('cloud', 19)), h('button', { type: 'button', className: 'lang', ariaLabel: 'Language', onclick: () => open('set', 'time') }, h('span', { textContent: 'ENG' }), h('span', { textContent: PC.lang })), T('quick', 'Wi-Fi, sound and brightness', 'tray'), T('cal', 'Date, time and notifications', 'clock', h('time')), h('i', { className: 'bells' }), h('button', { type: 'button', className: 'showd', ariaLabel: 'Show the desktop', title: 'Show the desktop', onclick: () => { const up = wins.filter(w => !w.min); up.length ? up.forEach(hide) : wins.forEach(show); } })))),
    h('div', { className: 'toasts' }), h('div', { className: 'warm', hidden: true }), h('div', { className: 'dimmer' }));
  document.body.append(root); lastMin = ''; root.tick = setInterval(() => clockNow(), 1000);
  $('.desk').addEventListener('pointerdown', e => { if (!e.target.closest('.icons button')) { fly(); if (!e.target.closest('.win')) band(e); } }); $('.desk').addEventListener('contextmenu', deskMenu);
  $('.tbar').addEventListener('contextmenu', e => { if (e.defaultPrevented) return; e.preventDefault(); fly(); menu({ x: e.clientX, y: innerHeight - 52, up: 1 }, [{ n: 'Task Manager', g: 'list', f: () => open('task') }, { n: 'Show the desktop', g: 'desk', f: () => $('.showd').click() }, null, { n: 'Taskbar settings', g: 'gear', f: () => open('set', 'bar') }]); });
  root.addEventListener('pointerdown', e => { if (menuEl && !menuEl.contains(e.target)) shutMenu(); }, true); root.onkeydown = keys; root.sized = () => { wins.forEach(w => { const D = area(); w.box.x = clamp(w.box.x, 90 - w.box.w, Math.max(0, D.width - 90)); w.box.y = clamp(w.box.y, 0, Math.max(0, D.height - 40)); place(w); }); drawDesk(); }; addEventListener('resize', root.sized);
  theme(); drawDesk(); runJobs(X); if (!PC.ready) firstRun(X); else if (ctx.cold) lock(); else tone(523, .3, 'sine', .07, 784); if (who === 'lap') { const n = sticky(X); if (n) $('.desk').append(n); } ctx.ready?.(X);
}
function keys(e) {
  if (live() || $('.lockscr') || e.target.closest('input,textarea,.pscr,[contenteditable]') && e.key !== 'Escape') return;
  if (e.key === 'Escape') { if (menuEl) shutMenu(); else if (!$('.fly').hidden) fly(); return; } const at = document.activeElement?.closest?.('.icons button'); if (!at) return;
  if (e.key === 'Delete' && at.it.file) recycle(at.it.file); const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (!d) return; e.preventDefault();
  const n = [...$('.icons').children].filter(o => d[0] ? (o.offsetLeft - at.offsetLeft) * d[0] > 0 : o.offsetLeft === at.offsetLeft && (o.offsetTop - at.offsetTop) * d[1] > 0).sort((a, c) => Math.hypot(a.offsetLeft - at.offsetLeft, a.offsetTop - at.offsetTop) - Math.hypot(c.offsetLeft - at.offsetLeft, c.offsetTop - at.offsetTop))[0]; if (n) { n.focus(); pickOnly(n); }
}
export const leave = () => { const f = C.leave; close(); f(); };
export function close() { if (!root) return; leaveGame(); wins.forEach(w => w.end?.()); wins = []; menuEl = null; clearInterval(root.tick); clearTimeout(peekT); removeEventListener('resize', root.sized); stopJobs(); root.remove(); root = null; save(); }
export const dbg = { X, open: (...a) => open(...a), launch: id => X.launch(id), live, PC: () => PC, wins: () => wins, fly, lock, jobs: () => jobs };
