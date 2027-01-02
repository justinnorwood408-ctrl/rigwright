// Steem (store, library and downloads), the Minecroft Launcher, the installer windows, and starting a game.
import { LIST, PRESETS, gameFps, play } from './games.js';
import { club } from './club.js';
import { framed } from './frame.js';
import { sfx } from './sound.js';
import { h, b, g, ib, sym, icon, gb, seg, wait, swap } from './pcui.js';

// Programs that have to be downloaded first: where from, the installer's name, the program's name and what to do next
export const GET = { steem: ['steem.shop', 'SteemSetup.exe', 'Steem', 'Open it and pick a game.', 'Steem Corporation'], mcl: ['macrosoft.com/minecroft', 'MinecroftInstaller.exe', 'Minecroft Launcher', 'Open it to install the game.', 'Macrosoft'], driver: ['nvidio.com/drivers', 'GraphicsDriver.exe', 'Graphics driver', 'You have the newest one. It fixes a flicker that nobody had noticed.', 'Your card’s maker'] };
export const jobs = [];
let timer = 0, game = null, X = null;
export const live = () => game, leaveGame = () => { game?.leave(); game = null; };
export const stopJobs = () => { clearInterval(timer); timer = 0; };

/* Downloads and installs run one at a time */
const bits = j => (LIST[j.id]?.gb || .1), rate = j => bits(j) / j.s * 1000 * .86, part = j => j.p < .86 ? 'Downloading' : 'Installing';
const pct = j => j === jobs[0] ? j.p < .86 ? `Downloading, ${gb(j.p / .86 * bits(j))} of ${gb(bits(j))}` : 'Installing' : 'Waiting';
export function runJobs(x) {
  X = x; if (timer || !jobs.length) return; let t = Date.now();
  timer = setInterval(() => {
    const now = Date.now(), d = Math.min(1, (now - t) / 1000), j = jobs[0]; t = now; if (!j || !X.root) return stopJobs();
    if (!X.online() && !GET[j.id] && j.p < .86) return; j.p = Math.min(1, j.p + d / j.s);
    X.root.querySelectorAll(`[data-job="${j.id}"]`).forEach(e => { e.style.width = j.p * 100 + '%'; }); X.root.querySelectorAll(`[data-pct="${j.id}"]`).forEach(e => { e.textContent = pct(j); });
    if (j.p < 1) return; jobs.shift(); const { PC } = X;
    if (GET[j.id]) { PC[j.id] = 1; X.save(); X.desk(); j.done?.(); } else { PC.games[j.id] = 1; X.save(); X.desk(); sfx.win(); if (!game) X.toast(`${LIST[j.id].name} is installed`, 'Ready to play.', ['Play', () => X.launch(j.id)], LIST[j.id].mcl ? 'mcl' : 'steem'); }
    ['steem', 'mcl', 'files'].forEach(X.again);
  }, 150);
}
export function install(x, id) {
  X = x; const { PC, C } = X; if (PC.games[id] || jobs.some(j => j.id === id)) return; if (!X.online()) return X.toast('No internet', 'Wi-Fi is off. Turn it on from the taskbar.'); if (X.left() < LIST[id].gb) return X.toast('Not enough space', `${LIST[id].name} needs ${gb(LIST[id].gb)}. Uninstall something, or fit a bigger drive.`);
  jobs.push({ id, p: 0, s: (3 + Math.sqrt(LIST[id].gb)) * (C.spec.storage.mbs > 2000 ? .8 : 1.3) }); sfx.pick(); X.again('steem'); X.again('mcl'); runJobs(X);
}
const uninstall = (id, draw) => { const { PC } = X; delete PC.games[id]; if (id === 'club') delete PC.data.club; X.save(); X.desk(); X.again('files'); draw(); };

/* An installer: hello, agree, copy, finish. Installers saved before the Minecroft one came along only say 1, and are all Steem's. */
export function setup(w, kind, x) {
  X = x; w.go = k => { if (k) { kind = k; first(); } }; const name = () => GET[kind][2], solo = () => kind === 'driver', side = () => h('div', { className: 'su-side' }, icon(solo() ? 'exe' : kind, 72), h('span', { textContent: GET[kind][4] }));
  const page = (t, body, ...btns) => swap(w.body, h('div', { className: 'su' }, side(), h('div', { className: 'su-main' }, h('h2', { textContent: t }), ...body.filter(Boolean))), h('div', { className: 'su-foot' }, ...btns.filter(Boolean))), text = t => h('p', { textContent: t }), quit = () => X.shut(w);
  let shortcut = true, runs = true; const tick = (t, on, f) => h('label', { className: 'tickl' }, h('input', { type: 'checkbox', checked: on, onchange: e => f(e.target.checked) }), t);
  function first() {
    if (!GET[kind]) kind = 'steem'; w.name(`${name()} Setup`);
    if (X.who === 'lap') return page('This laptop won’t allow it', [text(`The workshop keeps games off this laptop. Put ${name()} on the PC you build instead.`)], b('Close', quit, 'main'));
    if (X.PC[kind]) return page(`${name()} is already here`, [text('There is nothing to install.')], !solo() && b(`Open ${name()}`, () => { quit(); X.open(kind); }, 'main'), b('Close', quit, solo() ? 'main' : ''));
    page(`Welcome to ${name()} Setup`, [text(`This will put ${name()} on your computer.`), text('It needs about 1 GB of space. It doesn’t need a restart, which makes a change.'), !solo() && tick('Add a shortcut to the desktop', shortcut, v => { shortcut = v; })], b('Next', agree, 'main'), b('Cancel', quit));
  }
  const agree = () => { let ok; const go = b('Install', copy, 'main'); go.disabled = true; page('The small print', [h('div', { className: 'eula', tabIndex: 0 }, ...[`${name()} is free and so is everything it installs.`, 'You promise to read this. Nobody has ever read this.', 'If your computer becomes sentient, that is between you and it.', 'You may not use this software to run a nuclear power station, or a school bake sale.', 'Thank you for scrolling this far. There is no prize.'].map((t, i) => h('p', { textContent: `${i + 1}. ${t}` }))), ok = tick('I have read this. Honest.', false, v => { go.disabled = !v; })], b('Back', first), go, b('Cancel', quit)); ok.querySelector('input').focus(); };
  const copy = () => { const j = { id: kind, p: 0, s: 4, done: finish }; if (jobs.some(o => o.id === kind)) return; jobs.unshift(j); page(`Installing ${name()}`, [h('div', { className: 'meter' }, h('i', { 'data-job': kind })), text('Copying files. This takes a few seconds.')], b('Cancel', () => { jobs.splice(jobs.indexOf(j), 1); quit(); })); runJobs(X); };
  const finish = () => { sfx.win(); if (!X.wins.includes(w)) return X.toast(name() + ' is ready', GET[kind][3], solo() ? null : ['Open ' + name(), () => X.open(kind)], solo() ? 'win' : kind); if (!solo() && !shortcut && !X.PC.gone.includes(kind)) { X.PC.gone.push(kind); X.desk(); } page(`${name()} is ready`, [text(GET[kind][3]), !solo() && tick(`Open ${name()} now`, runs, v => { runs = v; })], b('Finish', () => { quit(); if (runs && !solo()) X.open(kind); }, 'main')); }; first();
}

/* Pieces that Steem and the launcher share */
const act = (id, big) => { const j = jobs.find(j => j.id === id); if (j) return h('div', { className: 'dl' }, h('div', { className: 'meter' }, h('i', { 'data-job': id, style: `width:${j.p * 100}%` })), h('span', { 'data-pct': id, textContent: pct(j) })); return X.PC.games[id] ? g('play', 'Play', () => X.launch(id), 'play' + (big ? ' big' : ''), true, 15) : b(`Install, ${gb(LIST[id].gb)}`, () => install(X, id), 'main' + (big ? ' big' : '')); };
const verdict = f => f >= 100 ? 'very smooth' : f >= 55 ? 'smooth' : f >= 30 ? 'playable' : 'a slideshow, try lower graphics';
const REVIEWS = { grid: ['Overwhelmingly positive', 3412], strike: ['Very positive', 48210], royale: ['Mixed', 20119], club: ['Very positive (please help)', 7777], roofs: ['Very positive', 15204], turnip: ['Overwhelmingly positive', 9041], orbit: ['Positive', 2310], cinder: ['Mostly positive', 6120], snake: ['Oddly soothing', 811], mine: ['Overwhelmingly positive', 88088] };
const played = (id, P) => P.hours[id] ? P.hours[id] < 3600 ? `${Math.max(1, Math.round(P.hours[id] / 60))} minutes` : `${(P.hours[id] / 3600).toFixed(1)} hours` : 'Not yet';
function about(id, draw) {
  const G = LIST[id], { PC, C } = X, f = gameFps(id, C.m, PC.gfx), fact = (t, v) => h('div', {}, h('small', { textContent: t }), h('b', { textContent: v }));
  return h('div', { className: 'page' }, h('div', { className: 'hero' }, h('img', { src: `img/${id}.jpg`, alt: `${G.name} in play` }), h('div', { className: 'heroin' }, icon(id, 60), h('h2', { textContent: G.name }))),
    h('div', { className: 'buy' }, act(id, 1), h('div', { className: 'facts' }, fact('Played for', played(id, PC)), PC.best[id] ? fact('Best score', PC.best[id].toLocaleString('en-GB')) : fact('Size', gb(G.gb)), fact('Reviews', REVIEWS[id]?.[0] || 'New')), PC.games[id] && g('bin', 'Uninstall', () => uninstall(id, draw), 'soft', true, 16)),
    h('div', { className: 'cols' }, h('div', {}, h('p', { textContent: G.about }), h('h3', { textContent: 'Controls' }), h('p', { className: 'dim', textContent: G.keys })), G.use && h('aside', {}, h('h3', { textContent: 'On this computer' }), h('strong', { textContent: `${f} fps` }), h('p', { className: 'dim', textContent: `About ${f} frames a second with your ${C.spec.gpu.name}: ${verdict(f)}.` }), G.frame ? h('p', { className: 'dim', textContent: 'It has its own graphics settings inside the game.' }) : seg(Object.entries(PRESETS).map(([k, p]) => [k, p.n]), PC.gfx, k => { PC.gfx = k; X.save(); draw(); }))));
}
export function launcher(w, first, x) {
  X = x; const draw = () => { const y = w.body.querySelector('.sm')?.scrollTop || 0; swap(w.body, h('div', { className: 'sbar' }, icon('mcl', 22), h('b', { textContent: 'Minecroft Launcher' }), h('span', { textContent: `${X.PC.name || 'Player'}, ${gb(Math.max(0, X.left()))} free` })), h('div', { className: 'sm' }, about('mine', draw))); w.body.querySelector('.sm').scrollTop = y; }; w.go = draw; draw();
}
export function steem(w, first, x) {
  X = x; const mine = k => X.PC.games[k] || jobs.some(j => j.id === k), all = Object.keys(LIST).filter(k => !LIST[k].mcl); let tab = all.some(mine) ? 'lib' : 'store', cur = null, star = 0, spin = 0, tag = '';
  w.go = v => { if (LIST[v]) { cur = v; tab = X.PC.games[v] ? 'lib' : 'store'; } else if (v) { tab = v; cur = null; } draw(); }; w.end = () => clearInterval(spin);
  const T = (k, t) => { const e = b(t, () => w.go(k)); if (tab === k && !cur || tab === k && k === 'lib') e.setAttribute('aria-current', 'true'); return e; };
  const card = k => h('div', { className: 'tile' }, h('button', { type: 'button', ariaLabel: `${LIST[k].name} details`, onclick: () => w.go(k) }, h('img', { src: `img/${k}.jpg`, alt: '' }), h('b', {}, icon(k, 24), LIST[k].name), h('span', { textContent: `${LIST[k].tag}. Free` })), act(k));
  function store() {
    const pick = ['grid', 'roofs', 'royale', 'orbit', 'cinder'], big = h('div', { className: 'feat' }), dots = h('div', { className: 'dotsr' }), turn = i => { star = (i + pick.length) % pick.length; const k = pick[star], G = LIST[k], e = h('button', { type: 'button', ariaLabel: `${G.name} details`, onclick: () => w.go(k) }, h('img', { src: `img/${k}.jpg`, alt: '' }), h('div', {}, h('h2', { textContent: G.name }), h('p', { textContent: G.about.split('. ').slice(0, 2).join('. ').replace(/\.?$/, '.') }), h('div', { className: 'tags' }, h('i', { textContent: G.tag }), h('i', { textContent: `${gb(G.gb)}` }), h('i', { textContent: REVIEWS[k][0] })), h('strong', { textContent: X.PC.games[k] ? 'In your library' : 'Free to play' }))); swap(big, g('l', 'Previous game', () => { turn(star - 1); clearInterval(spin); }, 'ar'), e, g('r', 'Next game', () => { turn(star + 1); clearInterval(spin); }, 'ar')); [...dots.children].forEach((d, j) => d.setAttribute('aria-current', j === star)); };
    dots.append(...pick.map((k, i) => { const d = b('', () => { turn(i); clearInterval(spin); }); d.ariaLabel = LIST[k].name; return d; })); turn(star); clearInterval(spin); spin = setInterval(() => w.el.hidden || big.matches(':hover') || turn(star + 1), 7000);
    const tags = ['', ...new Set(all.map(k => LIST[k].tag))], grid = h('div', { className: 'tiles' }), fill = () => swap(grid, ...all.filter(k => !tag || LIST[k].tag === tag).map(card)); fill();
    return h('div', { className: 'page' }, h('h2', { textContent: 'Featured' }), big, dots, h('h2', { textContent: 'Everything is free' }), h('div', { className: 'chips' }, ...tags.map(t => { const e = b(t || 'All games', () => { tag = t; [...e.parentNode.children].forEach(o => o.setAttribute('aria-pressed', o === e)); fill(); }); e.setAttribute('aria-pressed', t === tag); return e; })), grid);
  }
  function library() {
    const own = all.filter(mine), nav = h('nav', { className: 'libn', ariaLabel: 'Your games' }, ib('steem', 'Library home', () => w.go('lib'), !cur ? 'at' : ''), h('small', { textContent: `Your games (${own.length})` }), ...own.map(k => ib(k, LIST[k].name, () => { cur = k; draw(); }, cur === k ? 'at' : '')), all.length > own.length && h('small', { textContent: 'Not installed' }), ...all.filter(k => !mine(k)).map(k => ib(k, LIST[k].name, () => { cur = k; draw(); }, 'off' + (cur === k ? ' at' : ''))));
    const recent = own.slice().sort((a, c) => (X.PC.hours[c] || 0) - (X.PC.hours[a] || 0)); return h('div', { className: 'lib' }, nav, h('div', { className: 'sm' }, cur ? about(cur, draw) : h('div', { className: 'page' }, h('h2', { textContent: own.length ? 'Ready to play' : 'No games yet' }), own.length ? h('div', { className: 'covers' }, ...recent.map(k => h('div', { className: 'cover' }, h('button', { type: 'button', ariaLabel: LIST[k].name, onclick: () => { cur = k; draw(); } }, h('img', { src: `img/${k}.jpg`, alt: '' }), icon(k, 44), h('b', { textContent: LIST[k].name }), h('small', { textContent: X.PC.hours[k] ? `Played for ${played(k, X.PC)}` : 'Never played' })), act(k)))) : h('p', {}, 'Your drive is all shiny and empty. ', b('Go to the store', () => w.go('store'), 'main')))));
  }
  function draw() {
    const y = w.body.querySelector('.sm')?.scrollTop || 0, key = tab + cur; clearInterval(spin); const j = jobs.filter(j => LIST[j.id] && !LIST[j.id].mcl)[0];
    swap(w.body, h('div', { className: 'sbar' }, icon('steem', 24), T('store', 'Store'), T('lib', 'Library'), h('span', { textContent: `${X.PC.name || 'Player'}` }), h('i', { className: 'ava', textContent: (X.PC.name || 'P')[0].toUpperCase() })),
      tab === 'lib' ? library() : h('div', { className: 'sm' }, cur ? h('div', {}, g('back', 'Back to the store', () => w.go('store'), 'soft backb', true, 15), about(cur, draw)) : store()),
      h('div', { className: 'dbar' }, sym('down', 16), j ? [h('b', { textContent: LIST[j.id].name }), h('div', { className: 'meter' }, h('i', { 'data-job': j.id, style: `width:${j.p * 100}%` })), h('span', { 'data-pct': j.id, textContent: pct(j) })] : h('span', { textContent: 'No downloads' }), h('span', { className: 'free', textContent: `${gb(Math.max(0, X.left()))} free on (C:)` })));
    if (draw.k === key && w.body.querySelector('.sm')) w.body.querySelector('.sm').scrollTop = y; draw.k = key;
  }
  first ? w.go(first) : draw();
}

/* Starting a game */
export async function launch(x, id) {
  X = x; const { PC, C, root } = X; if (game || !PC.games[id]) return; const m = C.m, G = LIST[id], osx = root.querySelector('.osx'); game = { leave() { } }; osx.inert = true;
  const again = () => ['steem', 'mcl', 'files'].forEach(X.again), quit = s => { game = null; osx.inert = false; PC.hours[id] = (PC.hours[id] || 0) + s; X.save(); again(); };
  // A moment of "starting" like the real thing
  const card = h('div', { className: 'gostart' }, icon(id, 72), h('b', { textContent: G.name }), h('span', { textContent: `Starting with ${C.spec.gpu.name}…` })); root.append(card); await wait(900); card.remove(); if (!X.root || !game) return;
  if (G.frame) { game = framed(root, { src: G.frame, name: G.name, link: G.link, quit }); return; }
  if (id === 'club') { game = club(root, { name: PC.name, spec: { gpu: C.spec.gpu.name, cpu: C.spec.cpu.name, ram: `${C.spec.ram.gb} GB`, free: Math.round(X.left()) }, fps: Math.min(240, m.fps.turnip), data: PC.data.club, save: d => { PC.data.club = { ...d, freed: PC.data.club?.freed }; X.save(); }, quit, lockFile: { make() { PC.data.club = { ...PC.data.club, locked: 1, freed: 0 }; X.save(); setTimeout(() => X.root && X.toast('Dokey Dokey', 'A file has been added to your Steem games folder.', ['Open folder', () => X.open('files', 'Dokey Dokey')], 'club'), 500); }, gone: () => !!PC.data.club?.freed, back() { if (PC.data.club) PC.data.club.freed = 0; } } }); return; }
  const l = await play(root, id, { fps: k => gameFps(id, m, k), prefs: PC.prefs, savePrefs: (p, k) => { PC.prefs = p; PC.gfx = k; X.save(); }, gfx: PC.gfx, temp: m.gpuT, best: PC.best[id], data: PC.data[id], done: s => { if (s > (PC.best[id] || 0)) PC.best[id] = s; X.save(); }, save: d => { PC.data[id] = d; X.save(); }, quit });
  if (X.root) { game = l; root.__live = l; } else l.leave?.();
}
