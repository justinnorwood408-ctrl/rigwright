// Rigwright's own apps: Rigmate (your build, live), Snippet (photos of your PC) and Beatbox (a step drum machine).
import { LIST, gameFps } from './games.js';
import { tone, hiss } from './sound.js';

/* Rigmate: what is inside, how hot it is, and how fast the games should run */
export function rig(w, a, { h, b, PC, C, open }) {
  const s = C.spec, NAMES = [['cpu', 'Processor'], ['gpu', 'Graphics card'], ['board', 'Motherboard'], ['ram', 'Memory'], ['cooler', 'Cooler'], ['storage', 'Storage'], ['psu', 'Power supply'], ['fans', 'Fans'], ['case', 'Case']], pic = h('img', { alt: 'The computer you built', src: C.photo('build') }), live = h('div', { className: 'temps' });
  const dial = (t, v, unit, max) => h('div', { className: 'dial', style: `--k:${Math.max(0, Math.min(1, v / max))};--hue:${v / max > .85 ? '#ff6a4d' : v / max > .7 ? '#ffc43d' : '#4fe0b0'}` }, h('strong', { textContent: v + unit }), h('span', { textContent: t }));
  const draw = () => { const j = () => Math.round(Math.random() * 2 - 1); live.replaceChildren(dial('Processor', C.m.cpuT + j(), '°', 100), dial('Graphics', C.m.gpuT + j(), '°', 95)); }; draw(); const t = setInterval(draw, 1500); w.end = () => clearInterval(t);
  const games = Object.keys(PC.games);
  w.body.append(h('div', { className: 'rtopx' }, pic, h('div', {}, h('h1', { textContent: `${PC.name || 'Your'}${PC.name ? '’s' : ''} PC` }), live, b('Take a photo', () => open('snip'), 'main'))),
    h('div', { className: 'rparts' }, ...NAMES.filter(([k]) => s[k]?.name).map(([k, n]) => h('div', {}, h('span', { textContent: n }), h('b', { textContent: `${s[k].brand || ''} ${s[k].name}`.trim() })))),
    h('h2', { textContent: 'Your games on this PC' }), games.length ? h('div', { className: 'rparts' }, ...games.map(k => h('div', {}, h('span', { textContent: LIST[k].name }), h('b', { textContent: `about ${gameFps(k, C.m, PC.gfx)} frames a second` })))) : h('p', { textContent: 'No games yet. Get some from Steem and they will show up here.' }));
}

/* Snippet: photograph the build, drag to crop, keep it in Pictures */
export function snip(w, a, { h, b, PC, C, save, open, toast }) {
  const c = h('canvas', { ariaLabel: 'Photo. Drag across it to crop.' }), g = c.getContext('2d'), tip = h('span', { textContent: 'Drag across the photo to crop it.' }); let img = null, view = 'build', cut = null;
  const draw = () => { if (!img) return; g.drawImage(img, 0, 0); if (cut) { g.fillStyle = '#0009'; const [x, y, W, H] = cut; g.beginPath(); g.rect(0, 0, c.width, c.height); g.rect(x, y, W, H); g.fill('evenodd'); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(x, y, W, H); } };
  const show = src => { const i = new Image(); i.onload = () => { img = i; c.width = i.width; c.height = i.height; cut = null; draw(); }; i.src = src; }, take = v => { view = v; vs.forEach(e => e.setAttribute('aria-pressed', e.dataset.v === v)); hiss(.05, 3600, .4); show(C.photo(v)); };
  const vs = [['build', 'Whole PC'], ['inside', 'Inside'], ['face', 'Side'], ['front', 'Front'], ['rear', 'Back']].map(([v, t]) => { const e = b(t, () => take(v)); e.dataset.v = v; return e; });
  const at = e => { const r = c.getBoundingClientRect(); return [Math.max(0, Math.min(c.width, (e.clientX - r.left) / r.width * c.width)), Math.max(0, Math.min(c.height, (e.clientY - r.top) / r.height * c.height))]; };
  c.onpointerdown = e => { const [x, y] = at(e); c.setPointerCapture(e.pointerId); cut = null; draw(); c.onpointermove = m => { const [X, Y] = at(m); cut = [Math.min(x, X), Math.min(y, Y), Math.abs(X - x), Math.abs(Y - y)]; draw(); }; c.onpointerup = c.onpointercancel = () => { c.onpointermove = null; if (cut && (cut[2] < 12 || cut[3] < 12)) { cut = null; draw(); } }; };
  const out = () => { const [x, y, W, H] = cut || [0, 0, img.width, img.height], k = Math.min(1, 900 / W), o = h('canvas', { width: Math.round(W * k), height: Math.round(H * k) }); o.getContext('2d').drawImage(img, x, y, W, H, 0, 0, o.width, o.height); return o.toDataURL('image/jpeg', .8); };
  const crop = b('Crop', () => { if (cut) show(out()); else tip.textContent = 'Drag across the photo first, then press Crop.'; });
  const keep = b('Save to Pictures', () => { if (!img) return; if (PC.files.filter(f => f.img).length >= 6) return toast('Pictures is full', 'Delete a picture first.'); let n = 1; while (PC.files.some(f => f.n === `Snip ${n}.jpg`)) n++; PC.files.push({ d: 'Pictures', n: `Snip ${n}.jpg`, img: out() }); save(); toast('Saved', `Snip ${n}.jpg is in Pictures.`, ['Open Files', () => open('files', 'Pictures')]); }, 'main');
  w.body.append(h('div', { className: 'tools' }, ...vs), h('div', { className: 'paper' }, c), h('div', { className: 'tools' }, tip, crop, b('Draw on it', () => img && open('paint', { n: 'Snip', img: out() })), keep)); take('build');
}

/* Beatbox: six sounds, sixteen steps */
const KIT = [['Kick', '#e2572b', () => tone(150, .22, 'sine', .55, 42)], ['Snare', '#ffb300', () => { hiss(.14, 1900, .5); tone(210, .08, 'triangle', .2, 140); }], ['Hat', '#4fc3d9', () => hiss(.04, 7500, .3)], ['Clap', '#e86aa6', () => { hiss(.03, 1300, .5); hiss(.09, 1500, .5, .025); }], ['Bass', '#7a5cf0', i => tone([55, 55, 65, 49][i >> 2], .2, 'sawtooth', .16)], ['Bell', '#43b36b', i => tone([659, 784, 988, 880][i % 4], .3, 'sine', .13)]];
export function beat(w, a, { h, b, PC, save }) {
  const D = PC.data.beat = PC.data.beat?.g?.length === KIT.length ? PC.data.beat : { bpm: 110, g: ['1000100010001000', '0000100000001000', '1010101010101010', '0000000000000010', '1001000010010000', '0000000000000000'] }; let i = 0, on = 0;
  const rows = KIT.map(([n, c, f], r) => h('div', { className: 'brow', style: `--c:${c}` }, b(n, () => f(0), 'bn'), ...Array.from({ length: 16 }, (_, s) => { const e = b('', () => { const v = D.g[r][s] === '1' ? '0' : '1'; D.g[r] = D.g[r].slice(0, s) + v + D.g[r].slice(s + 1); e.setAttribute('aria-pressed', v === '1'); if (v === '1' && !on) f(s); save(); }, s % 4 ? '' : 'q'); e.ariaLabel = `${n}, step ${s + 1}`; e.setAttribute('aria-pressed', D.g[r][s] === '1'); return e; })));
  const mark = s => rows.forEach(r => [...r.children].forEach((e, k) => e.classList.toggle('now', k === s + 1))), stop = () => { clearTimeout(on); on = 0; mark(-2); play.textContent = 'Play'; }, tick = () => { KIT.forEach((k, r) => D.g[r][i] === '1' && k[2](i)); mark(i); i = (i + 1) % 16; on = setTimeout(tick, 15000 / D.bpm); }, play = b('Play', () => { if (on) return stop(); i = 0; play.textContent = 'Stop'; tick(); }, 'main'), lab = h('span', { textContent: `${D.bpm} beats a minute` });
  const all = f => { D.g = D.g.map((_, r) => Array.from({ length: 16 }, (_, s) => f(r, s) ? '1' : '0').join('')); rows.forEach((r, k) => [...r.children].slice(1).forEach((e, s) => e.setAttribute('aria-pressed', D.g[k][s] === '1'))); save(); }, ODDS = [.3, .15, .55, .08, .3, .2];
  w.end = stop; w.body.append(h('div', { className: 'tools' }, play, h('input', { type: 'range', min: 60, max: 180, value: D.bpm, ariaLabel: 'Speed', oninput: e => { D.bpm = +e.target.value; lab.textContent = `${D.bpm} beats a minute`; }, onchange: save }), lab, b('Surprise me', () => all((r, s) => !r && s % 8 === 0 || r === 1 && s % 8 === 4 || Math.random() < ODDS[r])), b('Clear', () => all(() => 0))), h('div', { className: 'bgrid' }, ...rows));
}
