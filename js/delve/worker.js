// Runs the land builder away from the page, so the picture never stutters while new ground appears.
import { makeForge, buffersOf } from './mesh.js';
import { paintAll } from './paint.js';
let forge;
onmessage = ({ data: m }) => {
  if (m.t === 'start') ((forge = makeForge(m.seed, m)), forge.load(m.edits), postMessage({ t: 'spawn', at: m.find ? forge.L.spawn() : null }));
  else if (m.t === 'want') {
    const o = forge.draw(m.d, m.cx, m.cz, m.first);
    postMessage({ t: 'chunk', ...o }, buffersOf(o));
  } else if (m.t === 'set') forge.set(m.d, m.list);
  else if (m.t === 'tidy') forge.tidy(m.d, m.cx, m.cz, m.r);
  else if (m.t === 'paint') {
    const a = paintAll(m.size);
    postMessage({ t: 'paint', data: a }, [a.buffer]);
  }
};
postMessage({ t: 'ready' });
