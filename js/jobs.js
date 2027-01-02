// The jobs: three ways to do each one, what is still wrong with the PC, and what would put it right.
import { JOBS, HARD, GAMES, NAMES, NEEDED, PACE, VERSIONS, part, versionId, sounds } from './data.js';
import { possible, trouble, mend, examples } from './solve.js';

export const way = S => JOBS[S.job].opts[S.opt] || JOBS[S.job].opts[1];
export const got = (S, j, o) => S.won[`${j}.${o}`] || 0;
export const best = (S, j) => Math.max(...JOBS[j].opts.map((_, o) => got(S, j, o)));
// Two jobs are always waiting, so there is something else to try when one is hard
export const unlocked = S => Math.min(JOBS.length - 1, JOBS.filter((_, j) => best(S, j) > 2).length + 1);
// The easiest way that is not finished yet
export const nextWay = (S, j) => { const i = JOBS[j].opts.findIndex((_, o) => got(S, j, o) < 3); return i < 0 ? 2 : i; };

/* Stars. A near miss still counts for something, but nobody takes a PC that they can’t afford. */
export const dear = C => C.some(c => c.r.k === 'cost' && c.v > c.r.n * 1.15);
export function stars(C, loose) {
  const part = ({ r, v, ok }) => { if (ok) return 1; if (typeof r.n !== 'number' || !v) return 0; const near = ['cost', 'noise', 'temp'].includes(r.k) ? r.n / v : v / r.n; return near >= .9 ? .75 : near >= .75 ? .5 : 0; };
  const n = Math.floor(C.reduce((s, c) => s + part(c), 0) / C.length * 5 + .2) - (loose ? 1 : 0); return Math.max(1, dear(C) ? Math.min(2, n) : n);
}

/* Words */
const money = n => '£' + n.toLocaleString('en-GB'), full = b => NEEDED.every(c => b[c]), list = L => L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`, called = p => `${p.brand} ${p.name}`;
// On a shop card: why this part cannot finish the job
export const cant = r => ({ fps: () => `Too slow for ${GAMES[r.game]} at ${r.n} fps`, render: () => `Too slow for a render score of ${r.n}`, noise: () => `Too loud to stay under ${r.n} dB`, temp: () => `Too hot to stay under ${r.n} °C`, ram: () => `They asked for ${r.n} GB or more`, tb: () => `They asked for ${r.n} TB or more`, glow: () => 'Leaves too few lit parts', hue: () => 'Not the colour they asked for', style: () => 'Not the case they asked for', cost: () => 'Leaves too little money for the rest' })[r.k]();
// Under a wish that is not met: what is in the way
export function reason(r, v, b, m) {
  if (r.k === 'fps') return `The ${b.cpu.g * PACE[r.game][0] < b.gpu.g * PACE[r.game][1] ? 'processor' : 'graphics card'} is holding it back`;
  if (r.k === 'render') return 'It needs a processor with a higher “work” number';
  if (r.k === 'noise') { const [[c]] = Object.entries(sounds(b, m.gpuT)).sort((a, z) => z[1] - a[1]); return `The ${NAMES[c]} ${c === 'fans' ? 'are' : 'is'} the loudest part`; }
  if (r.k === 'temp') return b.cpu.tdp / b.cooler.cap > .6 ? 'It needs a stronger cooler' : b.fans ? 'It needs a cooler processor' : 'Case fans would cool it down';
  if (r.k === 'glow') return 'Look for parts that say “Lit”'; if (r.k === 'cost') return `${money(v - r.n)} too much`; return '';
}

/* Which parts in the open shop tab can still finish the job. Worked out again only when something changed. */
let memo = {};
export function marks(S, b) {
  const key = [S.job, S.opt, S.tab, JSON.stringify(S.parts), S.tab === 'case' ? JSON.stringify(S.look) : ''].join('|'); if (memo.key === key) return memo.v;
  const req = way(S).req, have = { ...b }, v = {}; delete have[S.tab];
  memo = { key, v: { check(p) {
    if (p.id in v) return v[p.id]; const r = trouble(req, { ...have, [S.tab]: p }); if (!r) return v[p.id] = '';
    // The same case in another colour may be what they want
    if (S.tab === 'case' && r.k === 'hue') { const i = VERSIONS[p.base].findIndex((_, i) => part('case', versionId(p.base, i)).hue === r.n); if (i >= 0) return v[p.id] = `They want it in ${r.n}`; }
    return v[p.id] = cant(r);
  } } }; return memo.v;
}

/* One line of advice for a PC that does not do the job: { text, tab } */
let told = {};
export function fix(S, b) { const key = [S.job, S.opt, JSON.stringify(S.parts)].join('|'); return (told.key === key ? told : told = { key, v: advise(S, b) }).v; }
function advise(S, b) {
  const req = way(S).req; if (!Object.keys(b).length || !full(b) && possible(req, b)) return null; const h = mend(req, b); if (!h) return null; const [c] = h.out, n = h.out.length, p = h.b[c];
  if (!n) return h.b.fans && !b.fans ? { text: 'Add case fans, and it works.', tab: 'fans' } : null;   // the parts are fine, so it is the paste, the film or the memory profile
  if (n === 1 && c === 'case' && p.base === b.case.base) return { text: `Pick the case in ${p.ver.toLowerCase()}, and it works.`, tab: 'case' };
  if (n === 1) return full(b) ? { text: `Swap the ${NAMES[c]} for the ${called(p)}, and it works.`, tab: c } : { text: `The ${NAMES[c]} can’t do this job. Try the ${called(p)}.`, tab: c };
  if (n < 4) return { text: `Change the ${list(h.out.map(k => NAMES[k]))}.`, tab: c };
  return { text: 'This PC is a long way off.', tab: null };
}

/* The dialogs. T has the game's own helpers: S() $ el btn star checks reqLi sel start ui save show */
export function dialogs(T) {
  const { $, el, btn, star } = T, D = () => $('dbody'), pill = o => el('span', { className: 'hard h' + o, textContent: HARD[o] }), open = () => { if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0; }, shut = () => $('dlg').close(), here = j => T.S().mode === 'job' && T.S().job === j;
  // One job, and the three ways to do it
  function brief(j = T.S().job, o) {
    const S = T.S(), J = JOBS[j], now = here(j); let pick = o ?? (now ? S.opt : nextWay(S, j)); const box = el('div', { className: 'ways', role: 'radiogroup', 'aria-label': 'Ways to do it' });
    const draw = focus => { box.replaceChildren(...J.opts.map((W, i) => { const live = now && i === pick ? T.checks() : null, n = got(S, j, i); return el('button', { className: 'way', role: 'radio', 'aria-checked': String(i === pick), tabIndex: i === pick ? 0 : -1, autofocus: i === pick, onclick: () => choose(i), onkeydown: e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); choose((pick + d + 3) % 3); } } },
      el('span', { className: 'wtop' }, el('b', { textContent: W.name }), pill(i)), el('ul', {}, ...(live ? live.map(c => T.reqLi(c)) : W.req.map(r => T.reqLi({ r })))), el('span', { className: 'pay' }, el('span', { textContent: `Pays ${money(W.fee)}` }), n ? star(n) : '')); })); if (focus) box.children[pick].focus(); };
    const choose = i => { pick = i; if (now) { S.opt = i; T.ui(); } draw(1); }, busyElse = !now && S.mode === 'job' && S.parts.case; draw();
    D().replaceChildren(el('h2', { textContent: J.title }), el('blockquote', { textContent: `“${J.say}” ` }, el('cite', { textContent: J.who })), el('h3', { textContent: 'Pick a way to do it' }), box, el('p', { className: 'small', textContent: now && S.parts.case ? 'You can change to another way at any time. Your PC stays as it is.' : busyElse ? 'Starting this job clears the bench.' : 'Lots of different PCs work for each one. You can change to another way at any time.' }),
      el('div', { className: 'btns' }, btn(now && S.parts.case ? 'Back to the bench' : 'Get started', () => { shut(); if (!now) T.start('job', j, pick, true); }, 1), btn('PCs that work', () => ideas(j, pick)), btn('All jobs', briefs))); open();
  }
  // Three PCs that do the job. They start from the parts that are already in, when that can work.
  function ideas(j = T.S().job, o = T.S().opt) {
    const S = T.S(), W = JOBS[j].opts[o], now = here(j), have = now ? T.sel() : {}, keep = Object.keys(have).length > 0 && possible(W.req, have), grid = el('div', { className: 'ideas' }, el('p', { textContent: 'Working it out…' }));
    D().replaceChildren(el('h2', { textContent: 'PCs that work' }), el('p', {}, `For “${W.name}”`, keep ? ', starting with the parts you have. ' : '. ', 'These are only three of them. Anything with a green tick in the shop can work too.'), grid, el('div', { className: 'btns' }, btn(now ? 'Back to the bench' : 'Back', () => now ? shut() : brief(j, o), 1), now && btn('The job', () => brief(j, o)))); open();
    setTimeout(() => { if (!grid.isConnected) return; const E = examples(W.req, keep ? have : {});
      grid.replaceChildren(...E.map(e => el('article', {}, el('h3', { textContent: e.name }), el('b', { className: 'sum', textContent: money(e.c) }), el('ul', { className: 'got' }, ...W.req.filter(r => !['cost', 'hue', 'style'].includes(r.k)).map(r => el('li', { textContent: `${r.short}: ${r.get(e.b, e.m).toLocaleString('en-GB')}${r.unit ? ' ' + r.unit : ''}` }))),
        el('ul', {}, ...[...NEEDED, 'fans'].filter(c => e.b[c]).map(c => el('li', { className: have[c] === e.b[c] && keep ? 'in' : '' }, el('small', { textContent: NAMES[c] }), c === 'case' && e.b[c].ver ? `${called(e.b[c])}, ${e.b[c].ver.toLowerCase()}` : called(e.b[c])))), btn('Use this list', () => { shut(); if (!now) T.start('job', j, o, true); T.want(Object.fromEntries(Object.entries(e.b).map(([c, p]) => [c, p.id]))); })))); }, 40);
  }
  function briefs() {
    const S = T.S(), last = unlocked(S);
    D().replaceChildren(el('h2', { textContent: 'Jobs' }), el('div', { className: 'jobs' }, ...JOBS.map((J, j) => el('button', { disabled: j > last, onclick: () => brief(j) }, el('span', {}, J.title, el('small', { textContent: j > last ? 'Finish another job first' : `${J.who}, three ways from ${money(Math.min(...J.opts.map(W => W.budget)))}` })), el('span', { className: 'done3' }, ...J.opts.map((W, o) => { const n = got(S, j, o); return el('i', { className: n ? 'got h' + o : 'h' + o, title: `${W.name}: ${n ? n + ' of 5 stars' : 'not done yet'}` }, HARD[o], el('b', { textContent: n ? n + '★' : '–' })); }))))),
      el('div', { className: 'btns' }, btn('Free build, no budget', () => { shut(); if (S.mode !== 'free') T.start('free'); }), btn('Close', shut))); open();
  }
  return { brief, briefs, ideas };
}
