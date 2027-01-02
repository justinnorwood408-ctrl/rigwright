// Works out which PCs can finish a job. The shop uses it to mark the parts that still work,
// the checklist uses it to say what to change, and "Show me PCs that work" gets its examples here.
import { PARTS, VERSIONS, NEEDED, NAMES, part, versionId, clash, measure, cost, glows } from './data.js';

const byPrice = L => [...L].sort((a, b) => (a?.price || 0) - (b?.price || 0)), cheap = L => Math.min(...L.map(p => p?.price || 0));
// Every case in every colour that changes something a client might care about
const CASES = PARTS.case.flatMap(c => { const seen = new Set(); return VERSIONS[c.id].map((v, i) => part('case', versionId(c.id, i))).filter(p => { const k = [p.price, p.glow, p.style, p.hue].join(); return !seen.has(k) && seen.add(k); }); });
const ALL = Object.fromEntries(Object.entries({ ...PARTS, case: CASES, fans: [null, ...PARTS.fans] }).map(([c, L]) => [c, byPrice(L)]));
const TOP = 1.03 * (.94 + Math.max(...PARTS.ram.map(r => r.mhz)) / 64000);   // the most that memory can help
const meets = (reqs, b, m) => reqs.every(r => { const v = r.get(b, m); return v != null && r.ok(v, b, m); });

/* Full PCs that keep the parts in `have` and meet every wish. Each step drops whatever can no longer work, so this stays quick. */
export function* search(reqs, have = {}, most = 4e5) {
  const L = c => have[c] ? [have[c]] : ALL[c], want = k => reqs.filter(r => r.k === k), B = want('cost')[0]?.n ?? 1e9, fast = want('fps'), render = Math.max(0, ...want('render').map(r => r.n)), cool = Math.min(100, ...want('temp').map(r => r.n)), gb = Math.max(0, ...want('ram').map(r => r.n)), tb = Math.max(0, ...want('tb').map(r => r.n)), lit = Math.max(0, ...want('glow').map(r => r.n)), quiet = want('noise').length, look = reqs.filter(r => r.k === 'style' || r.k === 'hue');
  const rams = L('ram').filter(r => r.gb >= gb), stores = L('storage').filter(s => s.tb >= tb), fans = L('fans'), psus = L('psu'), coolers = L('cooler'), boards = L('board'); if (!rams.length || !stores.length) return;
  const least = { rest: cheap(stores) + cheap(fans), ram: cheap(rams), cool: cheap(coolers) }; let tries = 0;
  for (const cs of L('case')) { if (look.some(r => !r.ok(r.get({ case: cs }), { case: cs }))) continue;
    for (const gpu of L('gpu')) { if (clash('gpu', gpu, { case: cs })) continue;
      for (const cpu of L('cpu')) {
        if (cpu.m * TOP < render - .5 || fast.some(r => r.top(cpu.g * TOP, gpu.g) < r.n - .5)) continue;
        const w = cpu.tdp + gpu.tdp + 60, P = psus.filter(p => p.w >= w); if (!P.length) continue; const c0 = cs.price + gpu.price + cpu.price + cheap(P) + least.rest; if (c0 > B) continue;
        for (const board of boards) { if (c0 + board.price + least.ram + least.cool > B || clash('board', board, { case: cs, cpu })) continue;
          for (const cooler of coolers) { if (c0 + board.price + cooler.price + least.ram > B || clash('cooler', cooler, { case: cs }) || 29 + 46 * cpu.tdp / cooler.cap > cool) continue;
            for (const ram of rams) { const c1 = c0 - least.rest + board.price + cooler.price + ram.price; if (c1 + least.rest > B || clash('ram', ram, { board })) continue;
              for (const fan of fans) { if (++tries > most) return; const b = { case: cs, board, cpu, cooler, ram, storage: stores[0], gpu, psu: P[0] }; if (fan) b.fans = fan; if (c1 + (fan?.price || 0) + stores[0].price > B || glows(b) < lit) continue;
                const m = measure(b); if (m.cpuT >= cool || m.render < render || fast.some(r => m.fps[r.game] < r.n)) continue;
                if (!quiet) { yield b; continue; }
                // Only the drive and the power supply are left, and they only change the noise and the price
                for (const storage of stores) for (const psu of P) { const q = { ...b, storage, psu }; if (cost(q) <= B && meets(reqs, q, measure(q))) { yield q; } }
              } } } } } } }
}
const any = (reqs, have) => { const r = search(reqs, have).next(); return r.done ? null : r.value; };
export const possible = any;

/* Why a part cannot finish the job, as the wish that it breaks. null when it can. */
export function trouble(reqs, have) {
  if (any(reqs, have)) return null;
  const money = reqs.find(r => r.k === 'cost'), rest = reqs.filter(r => r !== money);
  return rest.find(r => !any([r], have)) || (any(rest, have) ? money : rest.find(r => !any([r, money], have))) || money;
}

/* What to change so that the job works, with the least work first: { out: [categories], b: a PC that works }.
   An empty `out` means that nothing has to come out, and the new PC only has something added. */
const WORK = { case: 4, board: 6, cpu: 2 }, subsets = (C, n) => n ? C.flatMap((c, i) => subsets(C.slice(i + 1), n - 1).map(l => [c, ...l])) : [[]];
export function mend(reqs, have) {
  const C = Object.keys(have), without = l => Object.fromEntries(Object.entries(have).filter(([c]) => !l.includes(c))), done = (b, out) => ({ b, c: cost(b), out }), add = any(reqs, have); if (add) return done(add, []);
  // The same case in another colour needs no work at all
  if (have.case) for (const cs of CASES) if (cs.base === have.case.base && cs.id !== have.case.id) { const b = any(reqs, { ...have, case: cs }); if (b) return done(b, ['case']); }
  for (const n of [1, 2, 3]) { let hit = null; for (const l of subsets(C, n)) { let k = 0; for (const b of search(reqs, without(l))) { const w = l.reduce((s, c) => s + (WORK[c] || 1), 0) * 1e5 + cost(b); if (!hit || w < hit.w) hit = { ...done(b, l), w }; if (++k > (n === 1 ? 60 : 4)) break; } } if (hit) return hit; }
  const b = any(reqs, have.case ? { case: have.case } : {}) || any(reqs); return b && done(b, C.filter(c => b[c] !== have[c]));
}

/* Up to three PCs that work, as different from each other as the job allows */
export function examples(reqs, have = {}) {
  const A = [], best = {}; let n = 0; const keep = (k, b, v) => { if (!best[k] || v < best[k].v) best[k] = { b, v }; };
  for (const b of search(reqs, have, 6e5)) { const m = measure(b), c = cost(b); keep('cheap', b, c); keep('cheap' + b.cpu.brand, b, c); keep('fast', b, -m.score); keep('quiet', b, m.noise * 1e4 + c); if (++n > 6e4) break; }
  const add = (name, b) => { if (b && !A.some(o => NEEDED.every(k => o.b[k].id === b[k].id))) A.push({ name, b, m: measure(b), c: cost(b) }); };
  add('The cheapest', best.cheap?.b); const other = best.cheap && Object.keys(best).filter(k => k.startsWith('cheap') && k !== 'cheap').map(k => best[k].b).find(b => b.cpu.brand !== best.cheap.b.cpu.brand); if (other) add(`With ${other.cpu.brand === 'AND' ? 'a Royzon' : 'an Ltell'} processor`, other); add('The fastest', best.fast?.b); if (A.length < 3) add('The quietest', best.quiet?.b); return A.slice(0, 3);
}
export { NAMES };
