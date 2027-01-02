// Small helpers that every part of the in-game computers shares.
import { glyph, icon, iconUrl } from './pcicons.js';
export { glyph, icon, iconUrl };

export function h(tag, o = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(o || {})) if (v != null) k in e && k !== 'style' && k !== 'list' ? e[k] = v : e.setAttribute(k, v);
  e.append(...kids.flat(3).filter(k => k != null && k !== false && k !== ''));
  return e;
}
// Swap everything inside an element. Pieces that are null, false or empty are left out, like in h().
export const swap = (e, ...kids) => { e.replaceChildren(...kids.flat(3).filter(k => k != null && k !== false && k !== '')); return e; };
export const b = (t, f, c = '') => h('button', { type: 'button', textContent: t, onclick: f, className: c });
// A button with a line symbol. Its words are read out, and shown when `words` is on.
export function g(n, label, f, c = '', words = false, size = 18) {
  const e = b('', f, c); e.innerHTML = glyph(n, size);
  if (words) e.append(h('span', { textContent: label })); else { e.ariaLabel = label; e.title = label; }
  return e;
}
// A button with a colour icon in front of its words
export const ib = (n, label, f, c = '', size = 20) => { const e = b('', f, c); e.append(icon(n, size), h('span', { textContent: label })); return e; };
export const sym = (n, size = 18, c = '') => { const e = h('i', { className: 'sy ' + c }); e.innerHTML = glyph(n, size); return e; };
export const gb = n => n >= 1000 ? `${(n / 1000).toFixed(2)} TB` : n < 1 ? `${Math.max(1, Math.round(n * 1000))} MB` : `${Math.round(n)} GB`;
export const plural = (n, w, many = w + 's') => `${n.toLocaleString('en-GB')} ${n === 1 ? w : many}`;
export const wait = t => new Promise(r => setTimeout(r, t));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const wide = () => innerWidth >= 700;
export const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export const seg = (options, now, pick) => {
  const e = h('div', { className: 'seg', role: 'group' });
  for (const [k, t] of options) { const o = b(t, () => { pick(k); for (const x of e.children) x.setAttribute('aria-pressed', x === o); }); o.setAttribute('aria-pressed', now === k); e.append(o); }
  return e;
};
export const toggle = (label, now, set) => { const e = h('button', { type: 'button', className: 'switch', role: 'switch', ariaLabel: label, onclick: () => { now = !now; e.setAttribute('aria-checked', now); set(now); } }); e.setAttribute('aria-checked', !!now); return e; };
export const slide = (label, min, max, step, now, set, done, unit = '') => { const o = h('output', { textContent: now + unit }), i = h('input', { type: 'range', min, max, step, value: now, ariaLabel: label, oninput: () => { set(+i.value); o.textContent = i.value + unit; fillBar(i); }, onchange: () => done?.() }); fillBar(i); return h('div', { className: 'slide' }, i, o); };
export const fillBar = i => i.style.setProperty('--f', (i.value - i.min) / (i.max - i.min) * 100 + '%');
