// Every window in Duskdelve: your bag and crafting, kilns, crates, gems, trading, the map and the journal.
// The game stands still while one is open. X is the small toolbox delve.js hands over.
import * as Th from './things.js';
import { TURF } from './land.js';
const {
  C,
  SEA,
  ID: B,
  INFO,
  KEY,
  NAME,
  FAMILY,
  FAMNAME,
  PLACES,
  RECIPES,
  TABS,
  SMELT,
  FUEL,
  TRADES,
  PAINTED,
  PAINTS,
  isTool,
  kindOf,
  isSuit,
  slotOf,
  suitOf,
  GUARD,
  HIT,
  tierOf,
  lifeOf,
  maxOf,
  nameOf,
} = Th;
const { min, max, floor, ceil, round } = Math;

/* What to do next, in order. The first one you haven't done is shown on screen. [key, title, how] */
export const GOALS = [
  ['wood', 'Pick up what’s lying around', 'Fallen branches and loose flint are on the ground everywhere. Meadow grass gives fibre.'],
  ['tool', 'Make your first tool', 'Press E. Put branches, flint and a little fibre in the crafting grid for a flint hatchet or pick.'],
  ['bench', 'Build a workbench', 'Chop a tree, turn its logs into planks, make a workbench, put it down and right click it. It has nine squares to craft in.'],
  ['torch', 'Make torches', 'A branch with fibre or coal. Night creatures only appear where it’s dark, so light your home.'],
  ['cook', 'Cook a meal', 'Build a campfire and stand next to it. Sunroot, fish and meat all roast.'],
  ['bed', 'Sleep through a night', 'Shear tuftles or find cotton for cloth. Cloth and planks make a bed. Use it at dusk.'],
  ['kiln', 'Build a kiln', 'Eight rough stones at a workbench. Ore goes on top and fuel underneath.'],
  ['copper', 'Smelt copper', 'Orange specks in slate, close to the surface. A flint pick will do.'],
  ['suit', 'Wear some armour', 'Hide from animals or copper bars, at a workbench.'],
  ['farm', 'Bring in a harvest', 'Till turf near water with a hoe, plant grain seeds from meadow grass, and wait.'],
  ['iron', 'Make an iron tool', 'Pale pink specks, further down. You need a copper pick to get it out.'],
  ['trade', 'Trade with the Burrowfolk', 'They live behind round doors in the meadows and swap things for glints.'],
  ['friend', 'Make a friend', 'Wickfoxes come out at dusk. Walk slowly and offer berries.'],
  ['gem', 'Set a gem', 'Crack geodes deep down with an iron pick, then use a gem bench.'],
  ['cairn', 'Beat a Cairn', 'Something made of boulders guards the top of every old tower.'],
  ['star', 'Reach a fallen star', 'Some nights a star comes down. Follow the ✦ on your compass and bring an iron pick.'],
  ['sky', 'Forge skysteel', 'Melt star shards in a kiln, then make a tool at an anvil.'],
  ['gate', 'Light a gatewell', 'Lay eight rune bricks flat in a ring round one empty space. Use a fire striker on one.'],
  ['under', 'Go under', 'Stand in the light of the gatewell and wait.'],
  ['ember', 'Take an ember core', 'Smelters in the Underglow carry them. Bring fireproof chilli.'],
  ['altar', 'Find the altar', 'Follow the ▲ on your compass through the Underglow.'],
  ['hart', 'Defeat the Duskhart', 'Offer an ember core at the altar. It is weak while the four braziers burn, so keep them lit.'],
  ['sun', 'Bring back the light', 'Plant the sunseed on open turf, up in the daylight.'],
];

const FOLKSAY = {
  farmer: ['Mind the furrows.', 'Rain by evening. My whiskers say so.', 'Grain’s good this year. Take some.'],
  miner: ['Slate over chalk, and copper under both.', 'Heard humming down there. Didn’t like it.', 'Never dig straight down. Never.'],
  tailor: ['That coat has seen better days.', 'Tuftles don’t mind the shears, you know.', 'Feel that weave. Go on.'],
  smith: ['Skysteel sings when you hit it right.', 'Cairns can’t turn quickly. Remember that.', 'I pay well for gloamdust. Don’t ask why.'],
};
const FOLKNAMES = [
  'Bramble',
  'Osk',
  'Tilly',
  'Moss',
  'Pip',
  'Dorrin',
  'Hask',
  'Wren',
  'Umber',
  'Fennel',
  'Cobb',
  'Sorrel',
  'Mudge',
  'Thessaly',
  'Brindle',
  'Oat',
];
const HOW = [
  ['Walk, run, crouch', 'WASD, Shift, C'],
  ['Jump, swim, glide', 'Space'],
  ['Dig or hit', 'Hold left click'],
  ['Use, place, eat, block', 'Right click or F'],
  ['Bag and crafting', 'E'],
  ['Map', 'M'],
  ['Journal', 'J'],
  ['Drop one, drop all', 'G, Shift+G'],
  ['Choose from your belt', '1 to 9, or the wheel'],
  ['Place against a crate or bench', 'Crouch and right click'],
];
// The same on a touch screen, where the buttons have names
const HOWTOUCH = [
  ['Walk', 'The arrows'],
  ['Look around', 'Drag the picture'],
  ['Jump, swim, glide', 'Jump'],
  ['Dig or hit', 'Hold Dig'],
  ['Use, place, eat, block', 'Use'],
  ['Bag, crafting, map and journal', 'Bag'],
  ['Choose from your belt', 'Item'],
  ['Place against a crate or bench', 'Hold Crouch and tap Use'],
];
// Turns the mouse and key words in a tip into the names of the touch buttons
export const forTouch = (t, touch) =>
  touch
    ? t
        .replace(/Press E\b/g, 'Tap Bag')
        .replace(/Hold right click/g, 'Hold Use')
        .replace(/right click it/g, 'tap Use on it')
        .replace(/Right click water/g, 'Tap Use on water')
        .replace(/right click again/g, 'tap Use again')
        .replace(/Hold jump/g, 'Hold Jump')
    : t;
const GEMS = [B.ruby, B.sapphire, B.topaz, B.moonstone];
// Which gems do anything in which piece of gear
const gemFits = (o, g) => {
  if (!o) return false;
  if (g === B.topaz) return isTool(o.i) || isSuit(o.i) || o.i === B.bow || o.i === B.buckler;
  if (g === B.ruby) return (isTool(o.i) && (kindOf(o.i) === 0 || kindOf(o.i) === 3)) || o.i === B.bow;
  if (g === B.sapphire) return isTool(o.i) && kindOf(o.i) < 3;
  return isTool(o.i) && kindOf(o.i) === 0;
};
const GEMTEXT = (o, g) =>
  g === B.topaz
    ? isSuit(o.i)
      ? 'Lasts longer and protects more'
      : 'Lasts two and a half times as long'
    : g === B.ruby
      ? kindOf(o.i) === 0
        ? 'Melts ore as you dig it'
        : 'Sets what you hit on fire'
      : g === B.sapphire
        ? 'Digs half as fast again'
        : 'A chance of double finds';

const el = (tag, cls, ...kids) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k of kids) if (k !== null && k !== undefined && k !== false) e.append(k);
  return e;
};
const button = (text, act, cls = '') => {
  const b = el('button', cls, text);
  b.type = 'button';
  b.onclick = act;
  return b;
};

export function makePanels(X) {
  const { inv, gear, found, did, icons, build, P, st } = X;
  let carry = null,
    ghost = null,
    after = null,
    timer = 0,
    card = null,
    slots = [],
    hover = null,
    half = false,
    note = null,
    redraw = null,
    kind = '';

  /* Pictures. Each thing is photographed once by model.js and kept as a small image. */
  const urls = new Map();
  const pic = o => {
    const k = o.i * 16 + (o.c || 0);
    let u = urls.get(k);
    if (!u) {
      icons.need([o]);
      u = icons.get(o).toDataURL();
      urls.set(k, u);
    }
    return u;
  };
  const picture = o => {
    const m = el('img');
    m.src = pic(o);
    m.alt = '';
    m.draggable = false;
    return m;
  };

  /* A window: a title, buttons along the top, and somewhere to put things */
  function frame(name, title, { tools = [], cls = '', closing } = {}) {
    shut();
    kind = name;
    slots = [];
    hover = null;
    half = false;
    after = closing || null;
    const pane = el('div', 'ddpane');
    note = el('p', 'ddnote');
    note.setAttribute('aria-live', 'polite');
    const head = el('header', '', el('h2', '', title), el('div', 'ddtools', ...tools, button('Close', X.close, 'ddx')));
    const body = el('div', 'ddbody');
    card = el('section', `dd ${cls}`, head, body, note);
    card.tabIndex = -1;
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', title);
    ghost = el('div', 'ddghost');
    ghost.hidden = true;
    pane.append(card, ghost);
    pane.addEventListener('pointermove', e => {
      const r = pane.getBoundingClientRect();
      ghost.style.left = e.clientX - r.left + 'px';
      ghost.style.top = e.clientY - r.top + 'px';
    });
    // On a phone, the tap that opened this window also ends on it. Only listen to clicks that began here (a key press has detail 0)
    let began = null;
    pane.addEventListener('pointerdown', e => (began = e.target), true);
    pane.addEventListener(
      'click',
      e => {
        if (!began && e.detail) {
          e.stopPropagation();
          e.preventDefault();
        }
      },
      true,
    );
    pane.addEventListener('pointerdown', e => {
      const r = pane.getBoundingClientRect();
      ghost.style.left = e.clientX - r.left + 'px';
      ghost.style.top = e.clientY - r.top + 'px';
    });
    pane.addEventListener('contextmenu', e => e.preventDefault());
    // Letting go of something outside the window drops it on the ground
    pane.addEventListener('click', e => {
      if (e.target === pane && began === pane) {
        if (carry) {
          throwOut(carry);
          carry = null;
          refresh();
        } else X.close();
      }
    });
    pane.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      const n = /^Digit([1-9])$/.exec(e.code);
      if (n && hover?.get && !carry) {
        swapBelt(hover, +n[1] - 1);
        refresh();
      }
      if ((e.code === 'KeyM' && kind === 'map') || (e.code === 'KeyJ' && kind === 'log')) {
        e.preventDefault();
        X.close();
      }
    });
    return { pane, body };
  }
  const show = pane => {
    X.panel(pane);
    refresh();
    card.focus({ preventScroll: true });
  };
  const refresh = () => {
    for (const s of slots) s.draw();
    redraw?.();
    drawGhost();
  };
  function drawGhost() {
    ghost.replaceChildren();
    ghost.hidden = !carry;
    if (carry) {
      ghost.append(picture(carry));
      if (carry.n > 1) ghost.append(el('b', '', String(carry.n)));
    }
  }
  const throwOut = o => {
    const a = P.yaw;
    X.spill(P.x - Math.sin(a), P.y + 1.2, P.z - Math.cos(a), o, [-Math.sin(a) * 4, 2, -Math.cos(a) * 4]);
    X.sfx('toss');
  };
  function shut() {
    clearInterval(timer);
    timer = 0;
    redraw = null;
    if (carry) {
      const n = X.give(carry, 1);
      if (n) X.spill(P.x, P.y + 1, P.z, { ...carry, n });
      carry = null;
    }
    const f = after;
    after = null;
    kind = '';
    unlay();
    f?.();
  }

  /* Slots. A box says where a stack really lives: get, set, and what it will take. */
  const alike = (a, b) => a && b && a.i === b.i && (a.c || 0) === (b.c || 0) && !INFO[a.i]?.life;
  const words = o => {
    if (!o) return '';
    const L = lifeOf(o),
      t = [nameOf(o)];
    if (INFO[o.i]?.d) t.push(forTouch(INFO[o.i].d, X.touch));
    if (INFO[o.i]?.eat) t.push(`Food ${INFO[o.i].eat}`);
    if (isTool(o.i) && kindOf(o.i) === 3) t.push(`Damage ${HIT[tierOf(o.i)]}`);
    if (isSuit(o.i)) t.push(`Armour ${GUARD[suitOf(o.i)][slotOf(o.i)]}`);
    if (L) t.push(`${round(L - (o.w || 0))} of ${round(L)} uses left`);
    if (o.g) t.push(`Set with a ${NAME[o.g].toLowerCase()}: ${GEMTEXT(o, o.g).toLowerCase()}`);
    return t.join('. ');
  };
  function slot(box, label = 'Empty') {
    const b = button('', e => press(box, e.shiftKey, half), 'ddslot');
    if (box.cls) b.classList.add(...box.cls.split(' '));
    b.oncontextmenu = e => {
      e.preventDefault();
      e.stopPropagation();
      press(box, false, true);
    };
    b.onpointerenter = b.onfocus = () => {
      hover = box;
      tell(words(box.get()) || (box.get() ? '' : box.hint || ''));
    };
    b.onpointerleave = () => {
      if (hover === box) hover = null;
    };
    box.draw = () => {
      const o = box.get(),
        L = o && lifeOf(o);
      b.replaceChildren();
      b.setAttribute('aria-label', o ? `${o.n > 1 ? o.n + ' ' : ''}${nameOf(o)}` : label);
      b.classList.toggle('full', !!o);
      if (!o) {
        if (box.ghost) {
          const g = picture({ i: box.ghost });
          g.className = 'hint';
          b.append(g);
        }
        return;
      }
      b.append(picture(o));
      if (o.n > 1) b.append(el('b', '', String(o.n)));
      if (L && o.w) {
        const k = 1 - o.w / L,
          i = el('i');
        i.style.setProperty('--d', k * 100 + '%');
        i.style.setProperty('--h', round(k * 130));
        b.append(i);
      }
      if (o.g) b.append(el('em', KEY[o.g]));
    };
    slots.push(box);
    return b;
  }
  const allow = (box, o) => !box.can || box.can(o);
  function press(box, quick, one) {
    const o = box.get();
    if (quick && o && !carry && box.send) {
      const left = box.send(o);
      if (left !== o.n) {
        X.sfx('slot');
        box.set(left ? { ...o, n: left } : null);
      }
      return refresh();
    }
    if (!carry) {
      if (!o) return;
      const n = one && box.can !== NOTHING ? ceil(o.n / 2) : o.n;
      carry = { ...o, n };
      box.set(o.n > n ? { ...o, n: o.n - n } : null);
      box.taken?.(carry);
    } else if (!allow(box, carry)) {
      if (o && alike(o, carry) && carry.n + o.n <= maxOf(o.i)) {
        carry.n += o.n;
        box.set(null);
        box.taken?.(carry);
      } else return tell(box.hint || 'That doesn’t go there');
    } else {
      const cap = min(maxOf(carry.i), box.cap || 999);
      if (!o || alike(o, carry)) {
        const n = min(one ? 1 : carry.n, cap - (o ? o.n : 0));
        if (n > 0) {
          box.set({ ...carry, n: n + (o ? o.n : 0) });
          carry.n -= n;
          if (!carry.n) carry = null;
        }
      } else if (carry.n <= cap) {
        box.set(carry);
        carry = o;
      }
    }
    X.sfx('slot');
    refresh();
    tell(words(carry || box.get()));
  }
  const NOTHING = () => false;
  function swapBelt(box, k) {
    const a = box.get(),
      b = inv[k];
    if (b && !allow(box, b)) return;
    box.set(b);
    inv[k] = a;
  }
  // Pours a stack into a list of boxes. Returns how many were left over.
  function pour(o, boxes) {
    let n = o.n;
    const M = maxOf(o.i);
    for (const b of boxes) {
      const q = b.get();
      if (n && q && alike(q, o) && q.n < M) {
        const k = min(n, M - q.n);
        b.set({ ...q, n: q.n + k });
        n -= k;
      }
    }
    for (const b of boxes)
      if (n && !b.get() && allow(b, o)) {
        const k = min(n, M, b.cap || 999);
        b.set({ ...o, n: k });
        n -= k;
      }
    return n;
  }
  const tell = t => {
    if (note) note.textContent = t || ' ';
  };
  const bagBox = k => ({
    k,
    get: () => inv[k],
    set: o => {
      inv[k] = o;
      if (o) found.add(o.i);
    },
    cls: k < 9 ? (k === st.sel ? 'belt on' : 'belt') : '',
  });
  // The 36 slots everyone carries. sendTo gives the boxes a shift-click should try first.
  function bagGrid(sendTo) {
    const boxes = inv.map((_, k) => bagBox(k)),
      rest = el('div', 'ddgrid'),
      belt = el('div', 'ddgrid ddbelt');
    for (const b of boxes) {
      b.send = o => {
        let n = o.n;
        for (const list of sendTo(b, boxes, o)) {
          if (!n) break;
          n = pour(
            { ...o, n },
            list.filter(q => q !== b),
          );
        }
        return n;
      };
      (b.k < 9 ? belt : rest).append(slot(b));
    }
    const split = button(
      'Halves',
      () => {
        half = !half;
        split.setAttribute('aria-pressed', half);
      },
      'ddchip',
    );
    split.setAttribute('aria-pressed', false);
    split.title = 'Take half a stack, or put down one at a time. Right click does the same';
    const tidy = button(
      'Tidy up',
      () => {
        sortBag();
        X.sfx('slot');
        refresh();
      },
      'ddchip',
    );
    return { boxes, view: el('div', 'ddbag', rest, belt, el('div', 'ddrow', split, tidy)) };
  }
  function sortBag() {
    const all = inv.splice(9, 27).filter(Boolean),
      out = [];
    for (const o of all) {
      for (const q of out)
        if (o.n && alike(q, o) && q.n < maxOf(o.i)) {
          const k = min(o.n, maxOf(o.i) - q.n);
          q.n += k;
          o.n -= k;
        }
      if (o.n) out.push(o);
    }
    const rank = i => (i >= 600 ? 0 : i >= 570 ? 1 : i >= 540 ? 2 : i >= 501 ? 3 : 4);
    out.sort((a, b) => rank(a.i) - rank(b.i) || a.i - b.i);
    while (out.length < 27) out.push(null);
    inv.push(...out);
  }

  /* The crafting grid: four squares in your bag, nine at a workbench, and a result. What you put in decides what comes out, and where you put it doesn't matter.
     The squares hold whole stacks, so one filling can make many. */
  const cells = Array(9).fill(null);
  let room = 4; // how many of the squares the open window has
  const inCells = k => cells.reduce((n, o) => n + (o && fits(k, o) ? o.n : 0), 0);
  const fits = (k, o) => (typeof k === 'string' ? FAMILY[k].includes(o.i) : k === o.i);
  // Puts everything in the grid back in the bag. What no longer fits falls at your feet
  function unlay() {
    cells.forEach((o, k) => {
      if (!o) return;
      cells[k] = null;
      const n = X.give(o, 1);
      if (n) X.spill(P.x, P.y + 1, P.z, { ...o, n });
    });
  }
  // Everything these squares could turn into: each need is met, and nothing in the grid is left without a use
  const matches = () =>
    cells.some(Boolean)
      ? RECIPES.filter(r => r.need.every(([k, n]) => inCells(k) >= n) && cells.every(o => !o || r.need.some(([k]) => fits(k, o))))
      : [];
  // Lays a recipe out from the bag. Says whether it worked: many different woods or stones may not fit in the squares there are
  function lay(r) {
    unlay();
    for (const [k, need] of r.need) {
      let n = need;
      for (let j = 35; j >= 0 && n > 0; j--) {
        const o = inv[j];
        if (!o || !fits(k, o)) continue;
        // Different woods or stones each need a square of their own
        let q = cells.findIndex(c => alike(c, o) && c.n < maxOf(o.i));
        if (q < 0) q = cells.findIndex((c, k) => !c && k < room);
        if (q < 0) break;
        const m = min(n, o.n, maxOf(o.i) - (cells[q]?.n || 0));
        cells[q] = { ...o, n: m + (cells[q]?.n || 0) };
        inv[j] = o.n > m ? { ...o, n: o.n - m } : null;
        n -= m;
      }
    }
    if (matches().includes(r)) return true;
    unlay();
    return false;
  }
  let chosen = null; // which of several results you picked last
  function makeGrid(stations, size) {
    room = size;
    const open = r => !r.at || stations.has(r.at),
      squares = cells.slice(0, size).map((_, k) => ({
        get: () => cells[k],
        set: o => {
          cells[k] = o;
        },
        hint: 'Put something in to see what it makes',
        send: o =>
          pour(
            o,
            inv.map((_, j) => bagBox(j)),
          ),
      })),
      out = button('', e => make(e.shiftKey ? 999 : 1), 'ddslot ddout'),
      others = el('div', 'ddothers'),
      say = el('p', 'ddsum');
    out.oncontextmenu = e => {
      e.preventDefault();
      make(999);
    };
    let list = [];
    const now = () => (list.includes(chosen) ? chosen : list.find(open) || list[0]);
    out.onpointerenter = out.onfocus = () => {
      const r = now();
      tell(r ? `${words({ i: r.out, n: r.n, c: r.c })}. Click to make it, or Shift and click to make all` : 'What you make shows here');
    };
    function make(times) {
      const r = now();
      if (!r) return;
      if (!open(r)) {
        X.sfx('no');
        return tell(`Stand near a ${PLACES[r.at].toLowerCase()} to make this`);
      }
      // Tools come one at a time, or they would fill the bag
      X.craft(r, INFO[r.out]?.life ? 1 : times, cells);
      seen.add(r);
      refresh();
      tell(`${nameOf({ i: r.out, c: r.c })}: it’s in your bag`);
    }
    function draw() {
      list = matches();
      const r = now();
      icons.need(list.map(q => ({ i: q.out, c: q.c })));
      out.replaceChildren();
      out.classList.toggle('no', !!r && !open(r));
      out.classList.toggle('ready', !!r && open(r));
      const o = r && { i: r.out, c: r.c };
      out.setAttribute('aria-label', o ? `Make ${nameOf(o)}` : 'Result: empty');
      if (o) {
        out.append(picture(o));
        if (r.n > 1) out.append(el('b', '', String(r.n)));
      }
      others.replaceChildren(
        ...(list.length > 1 ? list : []).map(q => {
          const b = button(
            '',
            () => {
              chosen = q;
              refresh();
            },
            'ddrec',
          );
          b.append(picture({ i: q.out, c: q.c }));
          b.setAttribute('aria-label', nameOf({ i: q.out, c: q.c }));
          b.setAttribute('aria-pressed', q === r);
          b.classList.toggle('no', !open(q));
          b.onpointerenter = () => tell(nameOf({ i: q.out, c: q.c }));
          return b;
        }),
      );
      say.textContent = r
        ? open(r)
          ? `${nameOf(o)}${list.length > 1 ? `, or pick from ${list.length}` : ''}`
          : `${nameOf(o)} needs a ${PLACES[r.at].toLowerCase()} close by`
        : cells.some(Boolean)
          ? 'That makes nothing yet. Try more of it, or add something.'
          : '';
    }
    const arrow = el('span', 'ddarrow');
    arrow.setAttribute('aria-hidden', 'true');
    return {
      draw,
      squares,
      view: el('div', 'ddcraft', el('div', 'ddcells', ...squares.map((b, k) => slot(b, `Crafting square ${k + 1}`))), arrow, out),
      below: el('div', 'ddfrom', say, others),
    };
  }

  /* Your bag, what you are wearing, and everything you know how to make */
  const OFFHAND = new Set([B.lantern, B.torch, B.lamp, B.glowcap, B.crystal, B.buckler]),
    WEARHINT = ['Hood', 'Vest', 'Greaves', 'Boots', 'Other hand: a lantern, a torch or a buckler'];
  const gearBox = k => ({
    get: () => gear[k],
    set: o => {
      gear[k] = o;
      if (o && k < 4) X.done('suit');
      X.sfx('equip');
    },
    can: k < 4 ? o => isSuit(o.i) && slotOf(o.i) === k : o => OFFHAND.has(o.i),
    cap: k < 4 ? 1 : 50,
    hint: WEARHINT[k],
    ghost: k < 4 ? 700 + k : B.lantern,
    cls: 'worn',
    send: o =>
      pour(
        o,
        inv.map((_, j) => bagBox(j)),
      ),
  });
  function bag(tab) {
    if (build) return palette();
    const tools = [button('Map', map, 'ddchip'), button('Journal', log, 'ddchip')];
    const { pane, body } = frame('bag', 'Your bag', { tools, cls: 'ddwide' });
    const wear = [0, 1, 2, 3, 4].map(gearBox),
      column = el('div', 'ddworn', ...wear.map((b, k) => slot(b, WEARHINT[k]))),
      sum = el('p', 'ddsum');
    const book = makeBook(tab);
    const { view } = bagGrid((b, all, o) => [
      isSuit(o.i) ? [wear[slotOf(o.i)]] : o.i === B.buckler || o.i === B.lantern ? [wear[4]] : [],
      b.k < 9 ? all.slice(9) : all.slice(0, 9),
    ]);
    body.append(el('div', 'ddleft', el('div', 'ddself', column, view), sum), book.view);
    redraw = () => {
      const g = gear.slice(0, 4).reduce((a, o, k) => a + (o ? GUARD[suitOf(o.i)][k] : 0), 0);
      sum.textContent = g ? `Armour ${g}. You take ${round(min(20, g) * 4)}% less damage.` : 'No armour yet.';
      book.draw();
    };
    icons.need([...inv, ...gear, carry]);
    show(pane);
  }

  // Recipes appear once you have held everything they need
  const has = k => (typeof k === 'string' ? FAMILY[k].some(i => found.has(i)) : found.has(k));
  const knows = r => r.need.every(([k]) => has(k));
  const seen = new Set(RECIPES.filter(knows)); // the ones that were already there when the game opened aren't marked as new
  const own = k => X.count(k) + inCells(k), // in the bag and in the crafting grid
    enough = r => r.need.every(([k, n]) => own(k) >= n);
  let lastTab = 'basics',
    onlyNow = false;
  function makeBook(tab, at = X.stations(), size = 4) {
    const shown = k => k === 'basics' || (k === 'food' && X.stations().has('fire')) || RECIPES.some(r => r.tab === k && knows(r));
    if (tab) lastTab = tab;
    if (!shown(lastTab)) lastTab = 'basics';
    let pick = null;
    const tabs = el('div', 'ddtabs'),
      grid = el('div', 'ddrecs'),
      info = el('div', 'ddinfo'),
      table = makeGrid(at, size);
    const open = r => !r.at || at.has(r.at),
      ready = r => open(r) && enough(r);
    const now = button(
      'Only what I can make',
      () => {
        onlyNow = !onlyNow;
        draw();
      },
      'ddchip',
    );
    for (const [k, name] of TABS) {
      const b = button(name, () => {
        lastTab = k;
        pick = null;
        draw();
      });
      b.dataset.k = k;
      tabs.append(b);
    }
    function draw() {
      table.draw();
      now.setAttribute('aria-pressed', onlyNow);
      for (const b of tabs.children) {
        const list = RECIPES.filter(r => r.tab === b.dataset.k && knows(r));
        b.setAttribute('aria-pressed', b.dataset.k === lastTab);
        b.classList.toggle(
          'new',
          list.some(r => !seen.has(r)),
        );
        b.hidden = !shown(b.dataset.k);
      }
      const list = RECIPES.filter(r => r.tab === lastTab && knows(r) && (!onlyNow || ready(r)));
      icons.need(list.map(r => ({ i: r.out, c: r.c })));
      if (!list.includes(pick)) pick = list.find(ready) || list[0] || null;
      const keep = grid.scrollTop;
      grid.replaceChildren(
        ...list.map(r => {
          const o = { i: r.out, c: r.c },
            b = button(
              '',
              () => {
                if (pick === r) make(1);
                else {
                  pick = r;
                  seen.add(r);
                  draw();
                }
              },
              'ddrec',
            );
          b.append(picture(o));
          if (r.n > 1) b.append(el('b', '', String(r.n)));
          b.setAttribute('aria-label', nameOf(o));
          b.setAttribute('aria-pressed', r === pick);
          b.classList.toggle('no', !ready(r));
          b.classList.toggle('new', !seen.has(r));
          b.onpointerenter = () => tell(`${nameOf(o)}${ready(r) ? '. Click twice to make one' : ''}`);
          return b;
        }),
      );
      grid.scrollTop = keep;
      if (!list.length)
        grid.append(
          el(
            'p',
            'ddempty',
            onlyNow
              ? 'Nothing right now. You’re missing something for each of these.'
              : lastTab === 'food'
                ? 'Nothing to cook yet. Bring raw meat, fish, sunroot or grain.'
                : 'Nothing yet. Recipes appear as you find things, so pick up branches, flint and fibre first.',
          ),
        );
      details();
    }
    function make(n) {
      if (!pick || !ready(pick)) {
        X.sfx('no');
        return tell(pick && !open(pick) ? `Stand near a ${PLACES[pick.at].toLowerCase()} to make this` : 'You need more for that');
      }
      unlay();
      X.craft(pick, n);
      seen.add(pick);
      refresh();
    }
    function details() {
      info.replaceChildren();
      if (!pick) return;
      const o = { i: pick.out, c: pick.c },
        most = min(...pick.need.map(([k, n]) => floor(own(k) / n))),
        rows = el('ul');
      for (const [k, n] of pick.need) {
        const i = typeof k === 'string' ? FAMILY[k].find(q => X.count(q)) || FAMILY[k].find(q => found.has(q)) || FAMILY[k][0] : k,
          h = own(k);
        rows.append(
          el(
            'li',
            h >= n ? 'ok' : 'short',
            picture({ i }),
            el('span', '', typeof k === 'string' ? FAMNAME[k] || NAME[i] : NAME[i]),
            el('b', '', `${min(h, 999)} of ${n}`),
          ),
        );
      }
      const t = [
        INFO[pick.out]?.d,
        INFO[pick.out]?.eat && `Food ${INFO[pick.out].eat}.`,
        isSuit(pick.out) && `Armour ${GUARD[suitOf(pick.out)][slotOf(pick.out)]}.`,
        isTool(pick.out) && `${lifeOf(o)} uses.`,
      ]
        .filter(Boolean)
        .join(' ');
      const act = el(
        'div',
        'ddrow',
        button('Make', () => make(1), 'main'),
      );
      if (!INFO[pick.out]?.life && most > 1) act.append(button(`Make all (${most * pick.n})`, () => make(most)));
      for (const b of act.children) b.disabled = !ready(pick);
      const fill = button('Put in the grid', () => {
        chosen = pick;
        seen.add(pick);
        const ok = lay(pick);
        X.sfx(ok ? 'slot' : 'no');
        refresh();
        if (!ok) tell('Too many different kinds for these squares. Press Make, or gather more of one kind');
      });
      fill.disabled = !enough(pick);
      act.append(fill);
      info.append(
        el('div', 'ddpick', picture(o), el('div', '', el('h3', '', nameOf(o) + (pick.n > 1 ? ` × ${pick.n}` : '')), t && el('p', '', t))),
        rows,
        pick.at &&
          el(
            'p',
            open(pick) ? 'ddat ok' : 'ddat',
            open(pick) ? `Using the ${PLACES[pick.at].toLowerCase()}` : `Needs a ${PLACES[pick.at].toLowerCase()} close by`,
          ),
        act,
      );
    }
    const pages = el('div', 'ddpages', tabs, el('div', 'ddrow', now));
    // At a workbench the grid stands on its own, and the recipes are a list you can open next to it
    if (size > 4) return { draw, table, view: el('div', 'ddbook', pages, grid, info) };
    return { draw, table, view: el('div', 'ddbook', el('div', 'ddtop', pages, table.view), table.below, grid, info) };
  }

  /* The workbench: nine squares, an arrow and the result, with your bag underneath */
  let recipes = false; // whether the recipe list was open last time
  function bench() {
    if (build) return palette();
    const list = button(
      'Recipes',
      () => {
        recipes = !recipes;
        lookUp();
      },
      'ddchip',
    );
    const { pane, body } = frame('bench', 'Workbench', { tools: [list], cls: 'ddwork' });
    const at = X.stations().add('bench'),
      book = makeBook(null, at, 9),
      { table } = book,
      { view } = bagGrid((b, all) => [table.squares, b.k < 9 ? all.slice(9) : all.slice(0, 9)]);
    // The window grows to make space for the list
    const lookUp = () => {
      list.setAttribute('aria-pressed', recipes);
      card.classList.toggle('ddwide', recipes);
      book.view.hidden = !recipes;
    };
    lookUp();
    body.append(el('div', 'ddtable', el('div', 'ddupper', table.view, table.below), view), book.view);
    redraw = book.draw;
    icons.need([...inv, carry]);
    show(pane);
  }

  /* Builder mode: everything there is, free */
  const SHELVES = [
    ['Ground', i => i < 32 || i === 44 || i === 45],
    ['Wood', i => i >= 32 && i < 50 && i !== 44 && i !== 45],
    ['Plants', i => (i >= 50 && i < 70) || (i >= 108 && i < 112)],
    ['Home', i => i >= 70 && i < 200 && !(i >= 108 && i < 112)],
    ['Shapes', i => i >= 200 && i < 500],
    ['Things', i => i >= 501 && i < 600],
    ['Tools and armour', i => i >= 600],
  ];
  const HIDDEN = new Set([B.firm, B.water, B.gatelight, B.capFlesh]);
  let shelf = 0;
  function palette() {
    const { pane, body } = frame('bag', 'Builder’s stores', { tools: [button('Map', map, 'ddchip')], cls: 'ddwide' });
    const find = el('input'),
      tabs = el('div', 'ddtabs'),
      grid = el('div', 'ddrecs ddall'),
      { view } = bagGrid((b, all) => [b.k < 9 ? all.slice(9) : all.slice(0, 9)]);
    find.type = 'search';
    find.placeholder = 'Find a block or item';
    find.setAttribute('aria-label', 'Find a block or item');
    const all = [];
    for (const k in KEY) {
      const i = +k;
      if (!i || HIDDEN.has(i) || !NAME[i]) continue;
      if (PAINTED.has(i)) PAINTS.forEach((_, c) => all.push({ i, ...(c ? { c } : {}) }));
      else all.push({ i });
    }
    SHELVES.forEach(([n], k) =>
      tabs.append(
        button(n, () => {
          shelf = k;
          find.value = '';
          fill();
        }),
      ),
    );
    const fill = () => {
      const q = find.value.trim().toLowerCase(),
        list = all.filter(o => (q ? nameOf(o).toLowerCase().includes(q) : SHELVES[shelf][1](o.i)));
      [...tabs.children].forEach((b, k) => b.setAttribute('aria-pressed', !q && k === shelf));
      icons.need(list);
      grid.replaceChildren(
        ...list.map(o => {
          const b = button(
            '',
            () => {
              const k = inv[st.sel] ? inv.slice(0, 9).findIndex(s => !s) : st.sel,
                n = maxOf(o.i);
              inv[k < 0 ? st.sel : k] = { ...o, n };
              X.sfx('slot');
              refresh();
            },
            'ddrec',
          );
          b.append(picture(o));
          b.setAttribute('aria-label', nameOf(o));
          b.onpointerenter = b.onfocus = () => tell(words({ ...o, n: 1 }));
          return b;
        }),
      );
      if (!list.length) grid.append(el('p', 'ddempty', 'Nothing has that name.'));
      grid.scrollTop = 0;
    };
    const empty = button(
      'Empty the bag',
      () => {
        inv.fill(null);
        refresh();
      },
      'ddchip',
    );
    view.querySelector('.ddrow').append(empty);
    find.oninput = fill;
    fill();
    body.append(
      el('div', 'ddleft', view, el('p', 'ddsum', 'Click something to put a full stack on your belt.')),
      el('div', 'ddbook', find, tabs, grid),
    );
    show(pane);
  }

  /* Kiln: it carries on burning while you watch */
  function kiln(t, cook) {
    const { pane, body } = frame('kiln', 'Kiln', { cls: 'ddwide' });
    const inBox = {
        get: () => t.in,
        set: o => {
          t.in = o;
          t.cook = 0;
        },
        can: o => !!SMELT[o.i],
        hint: 'Ore, sand, clay, logs or raw food',
      },
      fuelBox = {
        get: () => t.fuel,
        set: o => {
          t.fuel = o;
        },
        can: o => !!FUEL[o.i],
        hint: 'Fuel: coal, logs, planks or branches',
      };
    const outBox = {
      get: () => t.out,
      set: o => {
        t.out = o;
      },
      can: NOTHING,
      hint: 'What comes out',
      taken: o => {
        for (const [i, k] of [[B.copper, 'copper']]) if (o.i === i) X.done(k);
        found.add(o.i);
      },
    };
    const bagBoxes = inv.map((_, k) => bagBox(k));
    for (const b of [inBox, fuelBox, outBox])
      b.send = o => {
        outBox === b && outBox.taken(o);
        return pour(o, bagBoxes);
      };
    const { view } = bagGrid((b, all, o) => [SMELT[o.i] ? [inBox] : [], FUEL[o.i] ? [fuelBox] : [], b.k < 9 ? all.slice(9) : all.slice(0, 9)]);
    const flame = el('div', 'ddflame'),
      bar = el('div', 'ddbar', el('i')),
      line = el('p', 'ddsum');
    body.append(
      el(
        'div',
        'ddkiln',
        el('label', '', 'To fire', slot(inBox)),
        flame,
        el('label', '', 'Fuel', slot(fuelBox)),
        bar,
        el('label', '', 'Ready', slot(outBox)),
        line,
      ),
      view,
    );
    redraw = () => {
      flame.style.setProperty('--f', max(0, t.burn / (t.max || 1)));
      flame.classList.toggle('lit', t.burn > 0);
      bar.firstChild.style.width = (t.cook / 8) * 100 + '%';
      const to = t.in && SMELT[t.in.i];
      line.textContent = to
        ? t.burn > 0 || t.fuel
          ? `${nameOf(t.in)} becomes ${nameOf(to).toLowerCase()}. ${ceil(t.in.n * 8 - t.cook)} seconds to go.`
          : 'It needs fuel.'
        : 'It keeps working while you’re away.';
    };
    let was = '';
    timer = setInterval(() => {
      cook(0.1);
      const now = `${t.in?.n},${t.fuel?.n},${t.out?.n}`;
      if (now !== was) {
        was = now;
        for (const s of [inBox, fuelBox, outBox]) s.draw();
      }
      redraw();
    }, 100);
    show(pane);
  }

  /* Crates */
  function crate(t) {
    const take = button(
      'Take everything',
      () => {
        for (const b of boxes) {
          const o = b.get();
          if (o) {
            const n = pour(o, bagBoxes);
            b.set(n ? { ...o, n } : null);
          }
        }
        X.sfx('slot');
        refresh();
      },
      'ddchip',
    );
    const stow = button(
      'Put matching things in',
      () => {
        const kinds = new Set(t.items.filter(Boolean).map(o => o.i * 16 + (o.c || 0)));
        for (const b of bagBoxes.slice(9)) {
          const o = b.get();
          if (o && kinds.has(o.i * 16 + (o.c || 0))) {
            const n = pour(o, boxes);
            b.set(n ? { ...o, n } : null);
          }
        }
        X.sfx('slot');
        refresh();
      },
      'ddchip',
    );
    const { pane, body } = frame('crate', 'Crate', { tools: [take, stow], closing: () => X.sfx('shut') });
    const boxes = t.items.map((_, k) => ({
        get: () => t.items[k],
        set: o => {
          t.items[k] = o;
        },
      })),
      bagBoxes = inv.map((_, k) => bagBox(k)),
      grid = el('div', 'ddgrid ddcrate');
    for (const b of boxes) {
      b.send = o => pour(o, bagBoxes);
      grid.append(slot(b));
    }
    const { view } = bagGrid(() => [boxes]);
    body.append(grid, view);
    icons.need([...t.items, ...inv]);
    show(pane);
  }

  /* Gem bench */
  function gems() {
    const { pane, body } = frame('gems', 'Gem bench');
    let pick = null;
    const list = el('div', 'ddrecs'),
      side = el('div', 'ddgems');
    const draw = () => {
      const all = [...inv, ...gear].filter(o => o && GEMS.some(g => gemFits(o, g)));
      if (!all.includes(pick)) pick = all[0] || null;
      icons.need([...all, ...GEMS.map(i => ({ i }))]);
      list.replaceChildren(
        ...all.map(o => {
          const b = button(
            '',
            () => {
              pick = o;
              draw();
            },
            'ddrec',
          );
          b.append(picture(o));
          if (o.g) b.append(el('em', KEY[o.g]));
          b.setAttribute('aria-label', nameOf(o));
          b.setAttribute('aria-pressed', o === pick);
          b.onpointerenter = () => tell(words(o));
          return b;
        }),
      );
      if (!all.length) list.append(el('p', 'ddempty', 'Bring a tool or a piece of armour.'));
      side.replaceChildren();
      if (!pick) return;
      side.append(
        el('h3', '', nameOf(pick)),
        el('p', '', pick.g ? `It holds a ${NAME[pick.g].toLowerCase()}. A new gem replaces it.` : 'It has room for one gem.'),
      );
      for (const g of GEMS) {
        if (!gemFits(pick, g)) continue;
        const n = X.count(g),
          b = button(
            '',
            () => {
              X.take(g, 1);
              pick.g = g;
              X.done('gem');
              X.sfx('gem');
              tell(`Set. ${GEMTEXT(pick, g)}`);
              draw();
            },
            'ddgem',
          );
        b.append(picture({ i: g }), el('span', '', el('b', '', `${NAME[g]}, you have ${n}`), el('small', '', GEMTEXT(pick, g))));
        b.disabled = !n || pick.g === g;
        side.append(b);
      }
    };
    redraw = draw;
    body.append(el('div', 'ddleft', el('p', 'ddsum', 'Pick what to work on.'), list), side);
    show(pane);
  }

  /* Trading */
  function trade(f) {
    const deals = TRADES[f.job],
      book = st.deals,
      k = f.key;
    if (!book[k] || book[k].day !== st.days) book[k] = { day: st.days, left: deals.map(() => 4) };
    const left = book[k].left,
      r = X.L.hash(f.hx | 0, f.hz | 0, 77);
    const { pane, body } = frame('trade', `${FOLKNAMES[(r * FOLKNAMES.length) | 0]} the ${f.job}`);
    const list = el('div', 'dddeals'),
      purse = el('p', 'ddsum'),
      line = FOLKSAY[f.job][(st.days + ((r * 9) | 0)) % 3];
    const draw = () => {
      purse.textContent = `You have ${X.count(B.glint)} glints.`;
      icons.need(deals.map(([i]) => ({ i: B[i] })));
      list.replaceChildren(
        ...deals.map(([key, n, price], j) => {
          const i = B[key],
            sell = price < 0,
            cost = Math.abs(price),
            can = left[j] > 0 && (sell ? X.count(i) >= n : X.count(B.glint) >= cost);
          const b = button(
            sell ? `Sell for ${cost}` : `Buy for ${cost}`,
            () => {
              if (sell) {
                X.take(i, n);
                hand({ i: B.glint, n: cost });
              } else {
                X.take(B.glint, cost);
                hand({ i, n });
              }
              left[j]--;
              X.done('trade');
              X.sfx('coin');
              draw();
            },
            can ? 'main' : '',
          );
          b.disabled = !can;
          return el(
            'div',
            'dddeal',
            picture({ i }),
            el(
              'span',
              '',
              el('b', '', `${nameOf(i)}${n > 1 ? ` × ${n}` : ''}`),
              el('small', '', left[j] ? (sell ? `You have ${X.count(i)}` : `${left[j]} left today`) : 'Come back tomorrow'),
            ),
            b,
          );
        }),
      );
    };
    const hand = o => {
      const n = X.give(o);
      if (n) X.spill(P.x, P.y + 1, P.z, { ...o, n });
    };
    redraw = draw;
    body.append(el('div', 'ddleft', el('p', 'ddquote', `“${line}”`), purse), list);
    show(pane);
  }

  /* The map: every place you have walked near, drawn from above */
  const tiles = new Map(),
    hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)),
    LANDS = Object.fromEntries(
      Object.entries({
        ...TURF,
        1: '#ead9a8',
        4: '#e3edf2',
        5: '#e6b98d',
        7: '#a7a4b4',
        20: '#3c9471',
        21: '#6d6674',
        22: '#5b7fd4',
        23: '#a4492d',
      }).map(([k, c]) => [k, hex(c)]),
    );
  let zoom = 22;
  function tileOf(cx, cz, d) {
    const k = `${cx},${cz},${d}`;
    let t = tiles.get(k);
    if (t) return t;
    t = new Uint8Array(48);
    const L = X.L;
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const x = cx * C + i * 4 + 2,
          z = cz * C + j * 4 + 2;
        let c,
          s = 1;
        if (d) {
          const u = L.n2(x / 120 + 400, z / 120),
            v = L.n2(x / 95, z / 95 - 400);
          c = LANDS[u > 0.16 ? 20 : v > 0.2 ? 22 : u < -0.22 ? 21 : 23];
          s = 0.9 + L.n2(x / 15, z / 15) * 0.3;
        } else {
          const [h, , a, w, e, m] = L.at(x, z);
          if (h < SEA) {
            const q = min(1, (SEA - h) / 22);
            c = [94 - q * 62, 176 - q * 84, 196 - q * 62];
          } else {
            c = LANDS[L.biome(h, a, w, e, m)] || LANDS[2];
            if (m > 0.5 && h > 100) c = [240, 244, 250];
            s = min(1.25, max(0.62, 0.95 + (h - L.at(x - 4, z - 4)[0]) * 0.07));
          }
        }
        for (let q = 0; q < 3; q++) t[(i + j * 4) * 3 + q] = min(255, c[q] * s);
      }
    tiles.set(k, t);
    return t;
  }
  function map() {
    const d = X.dim,
      key = [
        ['▲ you', '#fff'],
        ['⌂ bed', '#9fe8b0'],
        ['◆ your pack', '#ffb04e'],
        ['✦ fallen star', '#8fe0ff'],
        ['◎ gatewell', '#b9b0ff'],
        ['● hamlet', '#ffd993'],
      ],
      cv = el('canvas', 'ddmap'),
      W = 860,
      H = 460;
    cv.width = W * 1.5;
    cv.height = H * 1.5;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', 'Map of where you have been');
    let mx = P.x / C,
      mz = P.z / C,
      grab = null;
    const plus = button(
        '+',
        () => {
          zoom = min(40, zoom * 1.4);
          draw();
        },
        'ddchip',
      ),
      minus = button(
        '−',
        () => {
          zoom = max(3, zoom / 1.4);
          draw();
        },
        'ddchip',
      ),
      me = button(
        'Centre on me',
        () => {
          mx = P.x / C;
          mz = P.z / C;
          draw();
        },
        'ddchip',
      );
    plus.setAttribute('aria-label', 'Zoom in');
    minus.setAttribute('aria-label', 'Zoom out');
    const { pane, body } = frame('map', d ? 'Map of the Underglow' : 'Map', { tools: [minus, plus, me], cls: 'ddwide' }),
      g = cv.getContext('2d');
    function draw() {
      g.setTransform(1.5, 0, 0, 1.5, 0, 0);
      g.fillStyle = '#191433';
      g.fillRect(0, 0, W, H);
      const nx = ceil(W / zoom) + 2,
        nz = ceil(H / zoom) + 2,
        x0 = floor(mx - W / zoom / 2),
        z0 = floor(mz - H / zoom / 2),
        off = el('canvas');
      off.width = nx * 4;
      off.height = nz * 4;
      const q = off.getContext('2d'),
        im = q.createImageData(nx * 4, nz * 4);
      for (let j = 0; j < nz; j++)
        for (let i = 0; i < nx; i++) {
          if (!X.been.has(`${x0 + i},${z0 + j},${d}`)) continue;
          const t = tileOf(x0 + i, z0 + j, d);
          for (let b = 0; b < 4; b++)
            for (let a = 0; a < 4; a++) {
              const s = ((j * 4 + b) * nx * 4 + i * 4 + a) * 4,
                r = (a + b * 4) * 3;
              im.data[s] = t[r];
              im.data[s + 1] = t[r + 1];
              im.data[s + 2] = t[r + 2];
              im.data[s + 3] = 255;
            }
        }
      q.putImageData(im, 0, 0);
      g.imageSmoothingEnabled = zoom < 9;
      const sx = v => W / 2 + (v - mx) * zoom,
        sz = v => H / 2 + (v - mz) * zoom;
      g.drawImage(off, sx(x0), sz(z0), nx * zoom, nz * zoom);
      const put = (x, z, s, c, size = 20) => {
        const a = sx(x / C),
          b = sz(z / C),
          X1 = min(W - 14, max(14, a)),
          Z1 = min(H - 12, max(16, b));
        g.font = `700 ${size}px Barlow, system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 5;
        g.strokeStyle = '#120e26';
        g.strokeText(s, X1, Z1);
        g.fillStyle = c;
        g.fillText(s, X1, Z1);
      };
      if (!d) {
        const done = new Set();
        for (let i = -1; i <= nx + 13; i += 13)
          for (let j = -1; j <= nz + 13; j += 13) {
            const h = X.L.nearHamlet((x0 + i) * C, (z0 + j) * C);
            if (h && !done.has(h.join())) {
              done.add(h.join());
              if (X.been.has(`${floor(h[0] / C)},${floor(h[1] / C)},0`)) put(h[0], h[1], '●', '#ffd993', 16);
            }
          }
        if (X.spawn) put(X.spawn[0], X.spawn[2], '⌂', '#9fe8b0');
        if (st.star && st.star.t === undefined) put(st.star.x, st.star.z, '✦', '#8fe0ff');
        for (const s of X.suns) put(s[0], s[2], '☀', '#ffe28a', 24);
      } else if (did.altar) {
        const a = X.L.nearAltar(P.x, P.z);
        put(a[0], a[1], '▲', '#d08aff');
      }
      for (const w of X.gates) if (w[0] === d) put(w[1], w[3], '◎', '#b9b0ff');
      if (X.pack && X.pack.d === d) put(X.pack.x, X.pack.z, '◆', '#ffb04e');
      const a = sx(P.x / C),
        b = sz(P.z / C);
      g.save();
      g.translate(a, b);
      g.rotate(-P.yaw);
      g.beginPath();
      g.moveTo(0, -11);
      g.lineTo(8, 9);
      g.lineTo(0, 4);
      g.lineTo(-8, 9);
      g.closePath();
      g.lineWidth = 4;
      g.strokeStyle = '#120e26';
      g.stroke();
      g.fillStyle = '#fff';
      g.fill();
      g.restore();
      g.textBaseline = 'alphabetic';
      g.textAlign = 'left';
      g.font = '700 20px Barlow, system-ui, sans-serif';
      g.fillStyle = '#fff';
      g.fillText('North ↑', 14, 28);
    }
    cv.onpointerdown = e => {
      grab = [e.clientX, e.clientY, mx, mz];
      cv.setPointerCapture(e.pointerId);
    };
    cv.onpointermove = e => {
      const r = cv.getBoundingClientRect(),
        k = W / r.width;
      if (grab) {
        mx = grab[2] - ((e.clientX - grab[0]) * k) / zoom;
        mz = grab[3] - ((e.clientY - grab[1]) * k) / zoom;
        draw();
      } else {
        const x = round((mx + ((e.clientX - r.left) * k - W / 2) / zoom) * C),
          z = round((mz + ((e.clientY - r.top) * k - H / 2) / zoom) * C);
        tell(`${abs(x)} ${x < 0 ? 'west' : 'east'}, ${abs(z)} ${z < 0 ? 'north' : 'south'}`);
      }
    };
    cv.onpointerup = cv.onpointercancel = () => {
      grab = null;
    };
    cv.onwheel = e => {
      e.preventDefault();
      zoom = min(40, max(3, zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
      draw();
    };
    redraw = draw;
    body.append(
      cv,
      el(
        'p',
        'ddsum ddkey',
        ...key.map(([t, c]) => {
          const s = el('span', '', t);
          s.style.color = c;
          return s;
        }),
      ),
    );
    show(pane);
    tell(
      `You are at ${abs(round(P.x))} ${P.x < 0 ? 'west' : 'east'}, ${abs(round(P.z))} ${P.z < 0 ? 'north' : 'south'}, ${round(P.y - SEA)} above the sea.`,
    );
  }
  const abs = Math.abs;

  /* The journal: what to do, who you have met, and which key does what */
  let page = 'Goals';
  function log() {
    const { pane, body } = frame('log', 'Journal', { cls: 'ddwide' }),
      tabs = el('div', 'ddtabs'),
      view = el('div', 'ddlog');
    const pages = {
      Goals: () => {
        const next = GOALS.find(g => !did[g[0]]),
          n = GOALS.filter(g => did[g[0]]).length;
        return [
          el('p', 'ddsum', `${n} of ${GOALS.length} done. Day ${st.days + 1}.`),
          el(
            'ol',
            'ddgoals',
            ...GOALS.map(g =>
              el('li', did[g[0]] ? 'ok' : g === next ? 'now' : '', el('b', '', g[1]), (did[g[0]] || g === next) && el('span', '', forTouch(g[2], X.touch))),
            ),
          ),
        ];
      },
      Creatures: () => {
        const met = X.beasts.book.filter(b => did['met-' + b.kind]);
        return [
          el('p', 'ddsum', `${met.length} of ${X.beasts.book.length} met.`),
          el(
            'div',
            'ddbeasts',
            ...X.beasts.book.map(b => {
              const ok = did['met-' + b.kind];
              const m = el('img');
              if (ok) {
                m.src = X.beasts.portrait(b.kind);
                m.alt = '';
              }
              return el(
                'figure',
                ok ? '' : 'no',
                ok ? m : el('div', 'q', '?'),
                el('figcaption', '', el('b', '', ok ? b.name : 'Not met yet'), ok && el('span', '', b.text)),
              );
            }),
          ),
        ];
      },
      Controls: () => [el('dl', 'ddkeys', ...(X.touch ? HOWTOUCH : HOW).flatMap(([a, b]) => [el('dt', '', a), el('dd', '', b)]))],
    };
    const draw = () => {
      for (const b of tabs.children) b.setAttribute('aria-pressed', b.textContent === page);
      view.replaceChildren(...pages[page]());
      view.scrollTop = 0;
      view.querySelector('.now')?.scrollIntoView({ block: 'center' });
    };
    for (const k in pages)
      tabs.append(
        button(k, () => {
          page = k;
          draw();
        }),
      );
    body.append(tabs, view);
    show(pane);
    draw();
  }

  /* When you fall, and when you win */
  function dead(why, dropped) {
    const { pane, body } = frame('dead', 'Your light went out', { cls: 'dddead', closing: X.revive });
    card.querySelector('.ddx').remove();
    body.append(
      el('p', '', why),
      el(
        'p',
        '',
        dropped
          ? 'Your things are in a pack where you fell. It waits for you, and the ◆ on your compass points to it.'
          : 'You weren’t carrying anything.',
      ),
      button(X.spawn ? 'Wake up in bed' : 'Wake up where you started', X.close, 'main'),
    );
    show(pane);
    card.querySelector('.main').focus();
  }
  function ending() {
    const { pane, body } = frame('end', 'The light is back', { cls: 'dddead' });
    card.querySelector('.ddx').remove();
    body.append(
      el(
        'p',
        '',
        'The sunseed has grown into a tree that shines all night. Nothing from the dark will come near it, and wickfoxes will sleep under it.',
      ),
      el('p', '', `It took you ${st.days + 1} ${st.days ? 'days' : 'day'}. The world is still yours, so stay as long as you like.`),
      button('Keep exploring', X.close, 'main'),
    );
    show(pane);
    card.querySelector('.main').focus();
  }
  // Esc and E both come here
  const close = () => {
    shut();
    card = note = null;
    slots = [];
  };
  return {
    bag,
    bench,
    // What is in your hand or the crafting grid right now, so that a save made with the bag open keeps it
    laid: () => [...cells, carry].filter(Boolean),
    kiln,
    crate,
    gems,
    trade,
    map,
    log,
    dead,
    ending,
    close,
    get open() {
      return kind;
    },
  };
}
