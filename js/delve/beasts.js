// How Duskdelve's creatures live: grazing, following, hunting, trading and the Duskhart. Their bodies are in bodies.js.
// X is the small toolbox delve.js hands over. Distances are in blocks, times in seconds.
import { C, SEA, DAY, ID as B, SOLID, OPAQUE } from './things.js';
import { FLAT } from './world.js';
import { wet } from './mesh.js';
import { makeBody, forgetBodies } from './bodies.js';
import { portrait } from './model.js';
const { sin, cos, PI, hypot, max, min, abs, floor, atan2, sqrt } = Math,
  R = Math.random,
  TAU = PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  wrap = a => ((((a + PI) % TAU) + TAU) % TAU) - PI,
  near = (a, b) => hypot(a.x - b.x, a.y - b.y, a.z - b.z),
  flat = (a, b) => hypot(a.x - b.x, a.z - b.z);

/* Every kind: w half width, h height, v walking speed, run, see (how far it notices you), hit damage, reach, loot [item, least, most, chance].
   kin: tame, shy, foe, folk, boss, air or sea. eats: what it will take from your hand. */
const KINDS = {
  mosshorn: {
    name: 'Mosshorn',
    kin: 'tame',
    hp: 18,
    w: 0.5,
    h: 1.45,
    v: 1.2,
    run: 4.6,
    gait: 5.2,
    hit: 4,
    reach: 1.7,
    eats: ['grain'],
    loot: [
      ['rawmeat', 2, 3, 1],
      ['hide', 1, 3, 1],
    ],
    text: 'Moss grows on it because it hardly ever hurries. Hit one and it will hurry at you.',
  },
  tuftle: {
    name: 'Tuftle',
    kin: 'tame',
    hp: 12,
    w: 0.42,
    h: 0.8,
    v: 0.7,
    run: 1.6,
    gait: 9,
    eats: ['cotton', 'grain'],
    loot: [
      ['fluff', 1, 2, 1],
      ['rawmeat', 1, 1, 0.7],
    ],
    text: 'Shears take the fluff off without hurting it. It grows back by morning.',
  },
  truffler: {
    name: 'Truffler',
    kin: 'tame',
    hp: 12,
    w: 0.38,
    h: 1.0,
    v: 1.3,
    run: 5,
    gait: 8,
    eats: ['mushroom', 'nut'],
    loot: [
      ['rawmeat', 1, 2, 1],
      ['hide', 0, 1, 1],
    ],
    text: 'Digs up whatever it smells. That can be a mushroom or a sapphire.',
  },
  stiltbird: {
    name: 'Stiltbird',
    kin: 'tame',
    hp: 8,
    w: 0.3,
    h: 1.7,
    v: 1.5,
    run: 6.5,
    gait: 7,
    eats: ['grainSeed', 'cottonSeed'],
    loot: [
      ['quill', 1, 3, 1],
      ['rawmeat', 1, 1, 0.8],
    ],
    text: 'Drops a tail quill now and then. Arrows fly straighter with them.',
  },
  wickfox: {
    name: 'Wickfox',
    kin: 'shy',
    hp: 24,
    w: 0.28,
    h: 0.7,
    v: 1.8,
    run: 7.5,
    gait: 9,
    hit: 5,
    reach: 1.3,
    eats: ['berry'],
    loot: [['hide', 1, 1, 1]],
    text: 'Comes out at dusk with its tail alight. Offer berries, walk slowly, and it may follow you for good.',
  },
  pebblecrab: {
    name: 'Pebblecrab',
    kin: 'shy',
    hp: 6,
    w: 0.28,
    h: 0.35,
    v: 1.1,
    run: 1.8,
    gait: 14,
    loot: [
      ['flint', 1, 2, 1],
      ['glint', 1, 1, 0.35],
    ],
    text: 'Tucks itself in and hopes you’ll take it for a stone. You often will.',
  },
  fish: {
    name: 'Bandfin',
    kin: 'sea',
    hp: 3,
    w: 0.16,
    h: 0.28,
    v: 1.3,
    run: 4.5,
    gait: 10,
    loot: [['rawfish', 1, 1, 1]],
    text: 'Swims in small shoals. Bites best in the rain.',
  },
  skyray: {
    name: 'Skyray',
    kin: 'air',
    hp: 999,
    w: 1.6,
    h: 0.8,
    v: 2.6,
    gait: 1,
    loot: [],
    text: 'Glides between the floating islands with a small wood growing on its back. Harmless.',
  },

  lurk: {
    name: 'Lurk',
    kin: 'foe',
    hp: 18,
    w: 0.32,
    h: 1.85,
    v: 2.5,
    run: 3.5,
    gait: 5,
    see: 20,
    hit: 4,
    reach: 1.7,
    rest: 1.2,
    day: 1,
    loot: [
      ['gloamdust', 1, 2, 1],
      ['cloth', 1, 1, 0.25],
      ['glint', 1, 2, 0.4],
    ],
    text: 'A cloak, a mask, and nothing else. It hangs back from anyone carrying a light.',
  },
  slinger: {
    name: 'Slinger',
    kin: 'foe',
    hp: 14,
    w: 0.34,
    h: 1.25,
    v: 2.4,
    run: 3.2,
    gait: 8,
    see: 20,
    hit: 3,
    reach: 14,
    rest: 2.3,
    day: 1,
    loot: [
      ['flint', 1, 3, 1],
      ['gloamdust', 1, 1, 0.7],
      ['rope', 1, 1, 0.3],
      ['glint', 1, 3, 0.4],
    ],
    text: 'Throws stones and backs away. Its aim is good, so keep moving sideways.',
  },
  burrower: {
    name: 'Burrower',
    kin: 'foe',
    hp: 24,
    w: 0.36,
    h: 1.7,
    v: 4.4,
    run: 4.4,
    gait: 1,
    see: 18,
    hit: 6,
    reach: 2.1,
    rest: 1.5,
    day: 1,
    loot: [
      ['gloamdust', 1, 2, 1],
      ['bone', 1, 3, 0.8],
      ['rawmeat', 1, 2, 0.6],
    ],
    text: 'Hears digging. Watch for moving earth, step aside, then hit it while it is up.',
  },
  puffcap: {
    name: 'Puffcap',
    kin: 'foe',
    hp: 16,
    w: 0.32,
    h: 1.1,
    v: 1.5,
    run: 2,
    gait: 10,
    see: 13,
    hit: 2,
    reach: 2.4,
    rest: 5,
    loot: [
      ['mushroom', 1, 3, 1],
      ['glowcap', 0, 1, 1],
      ['capSeed', 1, 1, 0.15],
    ],
    text: 'Swells up before it lets its spores go. Take three steps back when it does.',
  },
  skitter: {
    name: 'Skitter',
    kin: 'foe',
    hp: 10,
    w: 0.32,
    h: 0.5,
    v: 3.4,
    run: 4.6,
    gait: 16,
    see: 15,
    hit: 2.5,
    reach: 1.3,
    rest: 1,
    loot: [
      ['glimmer', 1, 1, 0.4],
      ['gloamdust', 1, 1, 0.6],
    ],
    text: 'Leaps from further away than you’d think. The crystals on its back break off.',
  },
  wisp: {
    name: 'Wisp',
    kin: 'air',
    hp: 9,
    w: 0.24,
    h: 0.6,
    v: 2.3,
    run: 3.6,
    gait: 3,
    see: 20,
    hit: 3,
    reach: 12,
    rest: 2,
    loot: [
      ['glimmer', 1, 2, 1],
      ['gloamdust', 1, 2, 1],
    ],
    text: 'Leave it alone and it leads the way to something hidden. Hit it and it stops being helpful.',
  },
  cairn: {
    name: 'Cairn',
    kin: 'foe',
    hp: 110,
    w: 0.85,
    h: 2.7,
    v: 1.5,
    run: 2.1,
    gait: 3.4,
    turn: 1.5,
    see: 14,
    hit: 9,
    reach: 3.2,
    rest: 2.4,
    heavy: 1,
    loot: [
      ['silver', 3, 6, 1],
      ['glint', 10, 18, 1],
      ['sapphire', 1, 1, 0.6],
      ['topaz', 1, 1, 0.6],
      ['skysteel', 1, 1, 0.5],
    ],
    text: 'Guards an old tower. The crystal in its back is the soft part, and it turns slowly.',
  },
  cindermaw: {
    name: 'Cindermaw',
    kin: 'foe',
    hp: 28,
    w: 0.42,
    h: 1.1,
    v: 2.4,
    run: 5.4,
    gait: 7,
    see: 20,
    hit: 6,
    reach: 1.9,
    rest: 1.4,
    hot: 1,
    burn: 3,
    loot: [
      ['heartcoal', 1, 2, 1],
      ['bone', 1, 2, 0.5],
    ],
    text: 'Runs straight at you and can’t steer. Let it hit a wall.',
  },
  ashwing: {
    name: 'Ashwing',
    kin: 'foe',
    hp: 16,
    w: 0.4,
    h: 0.55,
    v: 4,
    run: 7,
    gait: 5,
    see: 26,
    hit: 4,
    reach: 1.5,
    rest: 3,
    hot: 1,
    burn: 2,
    fly: 1,
    loot: [
      ['quill', 1, 3, 1],
      ['gloamdust', 1, 2, 0.8],
    ],
    text: 'Circles, spits cinders and dives. An arrow brings it down.',
  },
  smelter: {
    name: 'Smelter',
    kin: 'foe',
    hp: 75,
    w: 0.7,
    h: 2.3,
    v: 1.7,
    run: 2.4,
    gait: 4,
    turn: 2.6,
    see: 20,
    hit: 9,
    reach: 2.7,
    rest: 2.2,
    hot: 1,
    heavy: 1,
    burn: 4,
    loot: [
      ['ember', 1, 1, 1],
      ['heartcoal', 1, 3, 1],
      ['iron', 1, 3, 0.7],
    ],
    text: 'A walking furnace with an ember core inside. Throws melted rock if you keep your distance.',
  },
  magmite: {
    name: 'Magmite',
    kin: 'foe',
    hp: 9,
    w: 0.3,
    h: 0.6,
    v: 2.6,
    run: 6,
    gait: 4,
    see: 16,
    hit: 3,
    reach: 0.95,
    rest: 1.2,
    hot: 1,
    burn: 2,
    loot: [
      ['heartcoal', 1, 1, 0.5],
      ['gloamdust', 1, 1, 0.6],
    ],
    text: 'Curls up and rolls. Harmless once it stops, for about a second.',
  },
  hart: {
    name: 'Duskhart',
    kin: 'boss',
    hp: 280,
    w: 0.9,
    h: 3.4,
    v: 3,
    run: 9,
    gait: 3.1,
    turn: 3,
    see: 60,
    hit: 9,
    reach: 3.4,
    rest: 2,
    hot: 1,
    heavy: 1,
    loot: [
      ['sunseed', 1, 1, 1],
      ['skysteel', 5, 8, 1],
      ['ember', 2, 3, 1],
      ['moonstone', 2, 3, 1],
      ['glint', 25, 40, 1],
    ],
    text: 'It walked out with the last of the light on its antlers. The braziers make it solid. Keep them burning.',
  },
  folk: {
    name: 'Burrowfolk',
    kin: 'folk',
    hp: 30,
    w: 0.34,
    h: 1.25,
    v: 1.1,
    run: 2.4,
    gait: 9,
    loot: [],
    text: 'Farmers, miners, tailors and smiths. They pay in glints and restock every morning.',
  },
};
const BOOK = Object.entries(KINDS).map(([kind, k]) => ({ kind, name: k.name, text: k.text }));
// Which grazers live where
const HERDS = {
  1: ['pebblecrab', 'pebblecrab', 'stiltbird'],
  2: ['mosshorn', 'tuftle', 'tuftle', 'stiltbird'],
  3: ['truffler', 'mosshorn', 'tuftle'],
  4: ['mosshorn', 'tuftle'],
  5: ['stiltbird', 'tuftle'],
  6: ['stiltbird', 'truffler'],
  7: ['mosshorn', 'mosshorn'],
  8: ['tuftle', 'stiltbird'],
  9: ['truffler', 'mosshorn', 'truffler'],
};
const BELOW = {
  20: ['puffcap', 'puffcap', 'skitter', 'wisp'],
  21: ['cindermaw', 'cindermaw', 'burrower', 'ashwing'],
  22: ['skitter', 'skitter', 'ashwing', 'wisp'],
  23: ['magmite', 'magmite', 'smelter', 'ashwing', 'cindermaw'],
};

export function makeBeasts(X, kept) {
  const { P, st, world, look, dust, L, did } = X,
    all = [],
    away = new Map(),
    clouds = [],
    KEY = (x, z) => `${floor(x) >> 4},${floor(z) >> 4},${world.d}`;
  let boss = null,
    clock = 0,
    spawnT = 3,
    softT = 2,
    meetT = 0,
    noise = null,
    pets = [];
  for (const r of kept) {
    const k = `${floor(r.x) >> 4},${floor(r.z) >> 4},${r.d || 0}`;
    if (!away.has(k)) away.set(k, []);
    away.get(k).push(r);
  }

  /* Coming and going */
  function add(kind, x, y, z, more = {}) {
    const name = kind.split('-')[0],
      s = KINDS[name],
      body = makeBody(kind, look),
      b = {
        kind: name,
        look: kind,
        s,
        x,
        y,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        w: s.w,
        h: s.h,
        yaw: R() * TAU,
        hp: s.hp,
        max: s.hp,
        size: 1,
        phase: R() * 9,
        gait: 0,
        t: R() * 4,
        rest: R(),
        act: null,
        hurt: 0,
        fall: y,
        seed: (R() * 1e6) | 0,
        ...body,
        ...more,
      };
    if (b.size < 1) {
      b.w = s.w * b.size;
      b.h = s.h * b.size;
    }
    look.groups.life.add(b.root);
    if (b.parts.bell) b.parts.bell.visible = !!b.tame;
    if (b.parts.fluff) b.parts.fluff.visible = !b.shorn;
    all.push(b);
    pose(b, 0);
    return b;
  }
  function remove(b) {
    const i = all.indexOf(b);
    if (i >= 0) all.splice(i, 1);
    b.mat.dispose();
    b.root.removeFromParent();
    b.gone = true;
    if (boss === b) boss = null;
  }
  const record = b => ({
    k: b.look,
    d: world.d,
    x: +b.x.toFixed(1),
    y: +b.y.toFixed(1),
    z: +b.z.toFixed(1),
    hp: b.hp,
    ...(b.tame ? { tame: 1, sit: b.sit } : {}),
    ...(b.shorn ? { shorn: 1 } : {}),
    ...(b.size < 1 ? { size: b.size } : {}),
  });
  const lasting = b => !b.dead && (b.s.kin === 'tame' || b.tame || b.kind === 'pebblecrab');
  // New ground has just loaded. The first visit brings a herd; after that, whoever was here before comes back.
  function settle(c, first) {
    const k = `${c.cx},${c.cz},${c.d}`,
      old = away.get(k);
    if (old) {
      away.delete(k);
      for (const r of old) add(r.k, r.x, r.y + 0.05, r.z, { hp: r.hp, tame: r.tame, sit: r.sit, shorn: r.shorn, size: r.size || 1 });
    }
    for (const m of c.marks) {
      const id = `${m.x},${m.z}`;
      if (m.k === 'folk') add(`folk-${m.t}`, m.x + 0.5, m.y, m.z + 0.5, { job: m.t, home: [m.x + 0.5, m.y, m.z + 0.5], key: id, hx: m.x, hz: m.z });
      if (m.k === 'cairn' && !did['cairn:' + id])
        add('cairn', m.x + 0.5, m.y, m.z + 0.5, { home: [m.x + 0.5, m.y, m.z + 0.5], key: id, asleep: true });
      if (m.k === 'altar' && st.hart === id) wakeHart(m.x, m.y, m.z, true);
    }
    if (first && !c.d) {
      const r = L.dice(c.cx, c.cz, 70),
        x = c.cx * C + 3 + ((r() * 10) | 0),
        z = c.cz * C + 3 + ((r() * 10) | 0),
        list = HERDS[c.bio[(x & 15) + (z & 15) * C]];
      if (list && r() < 0.14) {
        const kind = list[(r() * list.length) | 0],
          n = kind === 'pebblecrab' ? 1 + ((r() * 3) | 0) : 2 + ((r() * 3) | 0);
        for (let i = 0; i < n; i++) {
          const a = clamp(x + ((r() * 7) | 0) - 3, c.cx * C, c.cx * C + 15),
            b = clamp(z + ((r() * 7) | 0) - 3, c.cz * C, c.cz * C + 15),
            y = world.top(a, b);
          if (y > SEA && !wet(world.id(a, y, b)) && y < 110) add(kind, a + 0.5, y, b + 0.5, r() < 0.15 ? { size: 0.55 } : {});
        }
      }
    }
  }
  function stash(b) {
    const k = KEY(b.x, b.z);
    if (!away.has(k)) away.set(k, []);
    away.get(k).push(record(b));
    remove(b);
  }
  // Going through a gatewell. A pet that is up and about comes with you.
  function leave() {
    const d = world.d ? 0 : 1;
    pets = [];
    world.d = d;
    for (const b of [...all]) {
      if (b.tame && !b.sit && near(b, P) < 24) {
        pets.push(record(b));
        remove(b);
      } else if (lasting(b)) stash(b);
      else remove(b);
    }
    world.d = 1 - d;
    clouds.length = 0;
    boss = null;
  }

  /* Getting about */
  const face = b => atan2(-(P.x - b.x), -(P.z - b.z)),
    aimAt = (b, x, z) => atan2(-(x - b.x), -(z - b.z));
  function turn(b, yaw, d, rate = b.s.turn || 7) {
    const e = wrap(yaw - b.yaw);
    b.yaw += clamp(e, -rate * d, rate * d);
    return abs(e);
  }
  function walk(b, yaw, v, d, grip = 9) {
    turn(b, yaw, d);
    const k = min(1, d * grip);
    b.vx += (-sin(b.yaw) * v - b.vx) * k;
    b.vz += (-cos(b.yaw) * v - b.vz) * k;
    b.gait = v;
  }
  const stand = (b, d) => {
    const k = min(1, d * 9);
    b.vx -= b.vx * k;
    b.vz -= b.vz * k;
    b.gait = 0;
  };
  // Is the next step a wall, a drop, water or fire?
  function bad(b, yaw, far = 0.7) {
    const x = floor(b.x - sin(yaw) * (b.w + far)),
      z = floor(b.z - cos(yaw) * (b.w + far)),
      y = floor(b.y + 0.1);
    if (SOLID[world.id(x, y + 1, z)] || (SOLID[world.id(x, y, z)] && SOLID[world.id(x, y + 2, z)] && b.h > 0.95)) return true;
    for (let i = 0; i < 4; i++) {
      const k = world.id(x, y - i, z);
      if (k === B.magma) return !b.s.hot;
      if (wet(k)) return !b.wet;
      if (SOLID[k]) return i > 2;
    }
    return true;
  }
  // Paths to you: a flood fill from your feet, shared by everything that is looking for you
  let paths = new Map(),
    pathT = 0;
  const cell = (x, y, z) => ((x & 1023) << 17) | ((z & 1023) << 7) | y;
  function flood() {
    paths = new Map();
    const sx = floor(P.x),
      sz = floor(P.z);
    let sy = floor(P.y + 0.1);
    for (let i = 0; i < 4 && !SOLID[world.id(sx, sy - 1, sz)]; i++) sy--;
    const free = (x, y, z) => !SOLID[world.id(x, y, z)] || world.boxes(x, y, z).length === 0,
      q = [[sx, sy, sz, 0]];
    paths.set(cell(sx, sy, sz), [sx, sy, sz]);
    for (let h = 0; h < q.length && q.length < 1500; h++) {
      const [x, y, z, n] = q[h];
      if (n > 26) continue;
      for (const [a, b] of FLAT) {
        const X1 = x + a,
          Z1 = z + b;
        let Y1 = null;
        for (const k of [0, 1, -1, 2, 3]) {
          const yy = y + k;
          if (free(X1, yy, Z1) && free(X1, yy + 1, Z1) && (SOLID[world.id(X1, yy - 1, Z1)] || wet(world.id(X1, yy, Z1)))) {
            if (k > 0 && !free(X1, yy + 0, Z1)) continue;
            if (k < 0 && !free(X1, y + 1, Z1)) continue;
            if (k > 0 && !free(x, y + 1 + k, z) && k > 1) continue;
            Y1 = yy;
            break;
          }
        }
        if (Y1 === null) continue;
        const c = cell(X1, Y1, Z1);
        if (paths.has(c)) continue;
        paths.set(c, [x, y, z]);
        q.push([X1, Y1, Z1, n + 1]);
      }
    }
  }
  // Which way to walk to reach you: along the path if there is one, straight at you if not
  function way(b) {
    if (b.h > 2 || b.w > 0.6) return face(b);
    const x = floor(b.x),
      z = floor(b.z),
      y = floor(b.y + 0.15);
    for (const k of [0, -1, 1]) {
      const n = paths.get(cell(x, y + k, z));
      if (n) {
        if (n[0] === x && n[2] === z) return face(b);
        return aimAt(b, n[0] + 0.5, n[2] + 0.5);
      }
    }
    return face(b);
  }
  function physics(b, d) {
    const id = world.id(floor(b.x), floor(b.y + 0.25), floor(b.z));
    b.wet = wet(id);
    const hot = id === B.magma;
    b.knock = max(0, (b.knock || 0) - d);
    if (b.s.fly || b.s.kin === 'air') {
      b.x += b.vx * d;
      b.y += b.vy * d;
      b.z += b.vz * d;
      if (b.kind !== 'skyray' && world.hits(b.x - b.w, b.y, b.z - b.w, b.x + b.w, b.y + b.h, b.z + b.w)) {
        b.x -= b.vx * d;
        b.z -= b.vz * d;
        b.y -= b.vy * d;
        b.y += d * 2;
        b.vx *= -0.4;
        b.vz *= -0.4;
        b.wall = true;
      } else b.wall = false;
      return;
    }
    if (b.s.kin === 'sea') {
      world.move(b, b.vx * d, b.vy * d, b.vz * d, 0);
      if (!b.wet) b.vy = max(-9, b.vy - 18 * d);
      return;
    }
    if (b.under) return;
    if ((b.wet || hot) && b.s.kin !== 'boss') {
      b.vy += (hot && !b.s.hot ? 4 : 13) * d;
      b.vy = clamp(b.vy * (1 - d * 4) - 3 * d, -2, 2.6);
      if (b.wall) b.vy = 4;
      b.fall = b.y;
    } else b.vy = max(-40, b.vy - 24 * d);
    const was = b.y;
    world.move(b, b.vx * d, b.vy * d, b.vz * d, b.act?.leap ? 0 : 1.05);
    b.lift = (b.lift || 0) * (1 - min(1, d * 12));
    if (b.ground) {
      if (b.fall - b.y > 4.5 && !b.s.heavy) harm(b, (b.fall - b.y - 4) * 1.2);
      b.fall = b.y;
      b.vy = 0;
    } else {
      b.fall = max(b.fall, was);
      if (b.roof) b.vy = min(0, b.vy);
    }
    if (hot && !b.s.hot) {
      harm(b, d * 9, true);
      b.fire = 3;
    }
    if (b.y < -8) remove(b);
  }

  /* Hurting and being hurt */
  function harm(b, n, quiet) {
    if (b.dead) return;
    b.hp -= n;
    if (!quiet) {
      b.hurt = 0.22;
      X.tunes.voice(b.kind, 'hurt', b);
    }
    if (b.hp <= 0) fall(b);
  }
  function hit(b, n, dir, by, o = {}) {
    if (b.dead || b.asleep === 2) return;
    if (b.kind === 'folk') {
      b.scared = 4;
      b.hurt = 0.2;
      X.sfx('no');
      X.say('They’re a friend. Put that away');
      return;
    }
    if (b.tame && by === 'you') {
      b.sit = !b.sit;
      return;
    }
    if (b.kind === 'skyray') return;
    if (b.kind === 'burrower' && b.under) return;
    if (b.hurt > 0.02 && b.kind !== 'cairn') n *= 0.5;
    if (b.kind === 'tuftle' && b.tuck > 0) n *= 0.3;
    if (b.kind === 'cairn') {
      const back = -sin(b.yaw) * dir.x + -cos(b.yaw) * dir.z;
      if (back > 0.35) {
        n *= 2.2;
        X.sfx('crystal');
        for (let i = 0; i < 9; i++) spark(b.x + sin(b.yaw) * 0.7, b.y + 1.7, b.z + cos(b.yaw) * 0.7, [0.5, 0.9, 1], 4);
      } else {
        n *= 0.55;
        X.sfx('clank');
      }
      b.asleep = false;
    }
    if (b.kind === 'hart') {
      n *= [0.18, 0.45, 0.8, 1.15, 1.6][lit()];
      if (b.asleep) b.asleep = false;
    }
    b.hp -= n;
    b.hurt = 0.28;
    if (o.burn && !b.s.hot) b.fire = max(b.fire || 0, o.burn);
    const push = (b.s.heavy ? 0.8 : 5.5) * (o.push || 1);
    b.vx += dir.x * push;
    b.vz += dir.z * push;
    if (b.ground && !b.s.heavy) b.vy = 4;
    b.knock = b.s.heavy ? 0 : 0.3;
    b.angry = 14;
    b.last = by;
    if (by === 'you') {
      X.tunes.voice(b.kind, 'hurt', b);
      for (const p of all) if (p.tame && !p.sit && b.s.kin !== 'tame') p.prey = b;
      for (let i = 0; i < (o.big ? 12 : 5); i++)
        spark(b.x + (R() - 0.5) * b.w, b.y + b.h * (0.4 + R() * 0.5), b.z + (R() - 0.5) * b.w, o.big ? [1, 0.9, 0.5] : [1, 0.75, 0.5], 3);
    }
    if (b.s.kin === 'tame' || b.kind === 'pebblecrab' || b.kind === 'wickfox') {
      b.flee = 5 + R() * 3;
      if (b.kind === 'tuftle') b.tuck = 4;
      for (const c of all) if (c !== b && c.kind === b.kind && near(b, c) < 9 && c.kind !== 'mosshorn') c.flee = max(c.flee || 0, 3);
    }
    if (b.hp <= 0) fall(b, by);
  }
  function fall(b, by) {
    if (b.dead) return;
    b.dead = 0.001;
    b.act = null;
    X.tunes.voice(b.kind, 'die', b);
    if (b.kind === 'cairn') {
      did['cairn:' + b.key] = 1;
      X.done('cairn');
      X.shakeIt(0.6);
    }
    if (b.kind === 'hart') {
      st.hart = null;
      did.hartkey = 1;
      X.done('hart');
      X.say('The Duskhart is at rest. Something warm is left behind', 6);
      X.shakeIt(1);
      X.flash(-1.4);
      boss = null;
      for (const q of all) if (q.s.kin === 'foe' && !q.dead) fall(q);
    }
    if (b.kind === 'smelter') X.done('ember');
    if (b.size < 1) return;
    for (const [k, lo, hi, p] of b.s.loot)
      if (R() < p) {
        let i = B[k];
        const n = lo + ((R() * (hi - lo + 1)) | 0);
        if (k === 'fluff' && b.shorn) continue;
        if (b.fire > 0 && k === 'rawmeat') i = B.roast;
        if (n) X.spill(b.x, b.y + b.h * 0.5, b.z, { i, n });
      }
  }
  // A blow lands on you if you are still close enough when the swing arrives
  const strike = (b, reach = b.s.reach, k = 1) => {
    const dx = P.x - b.x,
      dz = P.z - b.z,
      dy = P.y - b.y;
    if (hypot(dx, dz) < reach + 0.35 && dy < b.h + 0.6 && dy > -2.1) {
      if (X.hurt(b.s.hit * k * X.harsh(), b.s.name, { x: b.x, z: b.z, push: b.s.heavy ? 1.9 : 1 }) && b.s.burn && !st.buffs.cool)
        st.fire = max(st.fire, b.s.burn);
      return true;
    }
    return false;
  };
  const spark = (x, y, z, c, v = 2) =>
    dust.add({
      x,
      y,
      z,
      vx: (R() - 0.5) * v,
      vy: R() * v * 0.7,
      vz: (R() - 0.5) * v,
      g: 5,
      s: 0.045 + R() * 0.05,
      life: 0.4 + R() * 0.4,
      r: c[0],
      G: c[1],
      b: c[2],
    });
  const puff = (b, n, c, s = 0.25, up = 1) => {
    for (let i = 0; i < n; i++)
      dust.add({
        x: b.x + (R() - 0.5) * b.w * 2,
        y: b.y + R() * 0.3,
        z: b.z + (R() - 0.5) * b.w * 2,
        vx: (R() - 0.5) * 2,
        vy: R() * up,
        vz: (R() - 0.5) * 2,
        drag: 1.5,
        s: s * (0.6 + R()),
        life: 0.8 + R() * 0.8,
        r: c[0],
        G: c[1],
        b: c[2],
        a: 0.5,
      });
  };
  // Bits of whatever the ground is made of, and plain dust. Both are as bright as the ground is there
  const chips = (x, y, z, n) => {
      const v = world.id(floor(x), floor(y), floor(z));
      if (v) dust.burst(x, y + 1, z, layer(v), n, 1, X.lightOn(x, y + 1, z, [0, 1, 0]), 0.8);
    },
    dull = (x, y, z, c) => X.lightOn(x, y, z, [0, 1, 0]).map((v, i) => v * c[i]),
    layer = v => X.layer(v);
  const spot = b => {
    const v = P.h < 1.7 ? 0.5 : 1,
      far = flat(b, P);
    return (
      far < b.s.see * v &&
      abs(P.y - b.y) < 14 &&
      (far < 5 * v || b.angry > 0 || world.sees({ x: b.x, y: b.y + b.h * 0.8, z: b.z }, { x: P.x, y: P.y + 1.4, z: P.z }))
    );
  };
  const begin = (b, name, time, more = {}) => {
    b.act = { name, t: 0, time, ...more };
  };
  // Runs the current move. on() happens once, part of the way through.
  function acting(b, d) {
    const a = b.act;
    if (!a) return false;
    a.t += d;
    if (!a.done && a.t > a.time * (a.at ?? 0.5)) {
      a.done = true;
      a.on?.(a);
    }
    a.each?.(a, d);
    if (a.t > a.time) {
      b.act = null;
      a.end?.();
    }
    return true;
  }

  /* Gentle creatures */
  function graze(b, d) {
    const s = b.s,
      held = X.held(),
      wants = held && s.eats?.some(k => B[k] === held.i),
      far = flat(b, P),
      pal = b.kind;
    b.fed = max(0, (b.fed || 0) - d);
    if (b.size < 1) {
      b.size = min(1, b.size + d / 420);
      b.w = s.w * b.size;
      b.h = s.h * b.size;
    }
    b.tuck = max(0, (b.tuck || 0) - d);
    b.angry = max(0, (b.angry || 0) - d);
    b.flee = max(0, (b.flee || 0) - d);
    if (acting(b, d)) return stand(b, d);
    if (b.tuck > 0) return stand(b, d);
    if (pal === 'mosshorn' && b.angry > 6 && far < 16 && b.size === 1 && !X.build) {
      if (far < s.reach + 0.2 && b.rest <= 0) {
        b.rest = 1.6;
        begin(b, 'butt', 0.55, { on: () => strike(b) });
        return;
      }
      return walk(b, way(b), far < 1.4 ? 0 : s.run, d);
    }
    if (b.flee > 0) {
      b.run = b.run ?? face(b) + PI;
      if (bad(b, b.run)) b.run += 0.9 * (b.seed & 1 ? 1 : -1);
      else b.run += wrap(face(b) + PI - b.run) * d * 0.7;
      return walk(b, b.run, s.run, d);
    }
    b.run = undefined;
    if (b.fed > 0 && b.size === 1) {
      const m = all.find(o => o !== b && o.kind === b.kind && o.fed > 0 && o.size === 1 && near(b, o) < 10);
      if (m) {
        if (near(b, m) < 1.6) {
          b.fed = m.fed = 0;
          b.wait = m.wait = 240;
          add(b.look, (b.x + m.x) / 2, b.y + 0.1, (b.z + m.z) / 2, { size: 0.5 });
          puff(b, 14, [1, 0.8, 0.5], 0.1, 2);
          X.sfx('goal');
          return;
        }
        return walk(b, aimAt(b, m.x, m.z), s.v * 1.6, d);
      }
    }
    b.wait = max(0, (b.wait || 0) - d);
    if (wants && !b.wait && far < 9) {
      if (far > 1.6) return walk(b, way(b), s.v * 1.7, d);
      turn(b, face(b), d);
      return stand(b, d);
    }
    // Trufflers sniff things out, stiltbirds drop quills
    if (pal === 'truffler' && b.size === 1 && (b.dig = (b.dig ?? 25 + R() * 60) - d) < 0 && b.ground) {
      const g = world.id(floor(b.x - sin(b.yaw) * 0.9), floor(b.y - 0.1), floor(b.z - cos(b.yaw) * 0.9));
      b.dig = 50 + R() * 80;
      if ([B.turf, B.loam, B.mud, B.frost, B.sand].includes(g)) {
        const x = b.x - sin(b.yaw) * 0.9,
          z = b.z - cos(b.yaw) * 0.9;
        begin(b, 'dig', 2.6, {
          at: 0.85,
          each: () => {
            if (R() < 0.3) chips(x, b.y - 0.5, z, 2);
          },
          on: () => {
            const r = R(),
              i =
                r < 0.3
                  ? B.mushroom
                  : r < 0.52
                    ? B.sunroot
                    : r < 0.7
                      ? B.flint
                      : r < 0.82
                        ? B.glint
                        : r < 0.92
                          ? B.nut
                          : r < 0.96
                            ? B.star
                            : [B.topaz, B.sapphire, B.moonstone][(R() * 3) | 0];
            X.spill(x, b.y + 0.3, z, { i, n: 1 });
            X.tunes.voice('truffler', 'glad', b);
          },
        });
        return;
      }
    }
    if (pal === 'stiltbird' && (b.dig = (b.dig ?? 60 + R() * 120) - d) < 0) {
      b.dig = 120 + R() * 160;
      if (far < 40) X.spill(b.x, b.y + 0.6, b.z, { i: B.quill, n: 1 });
    }
    b.t -= d;
    if (b.t < 0) {
      b.t = 2 + R() * 5;
      b.go = R() < 0.55;
      b.dir = b.yaw + (R() - 0.5) * 2.6;
      const g = all.filter(o => o.kind === b.kind && near(o, b) < 20);
      if (g.length > 1 && R() < 0.4) {
        const m = g[(R() * g.length) | 0];
        if (near(m, b) > 5) b.dir = aimAt(b, m.x, m.z);
      }
      b.nib = !b.go && R() < 0.6;
      if (R() < 0.1) X.tunes.voice(b.kind, 'idle', b);
    }
    if (b.go) {
      if (bad(b, b.dir)) {
        b.dir += 1.3;
        b.turns = (b.turns || 0) + 1;
        if (b.turns > 5) {
          b.go = false;
          b.turns = 0;
        }
        return stand(b, d);
      }
      b.turns = 0;
      walk(b, b.dir, s.v, d);
    } else stand(b, d);
  }
  function crab(b, d) {
    const far = flat(b, P);
    b.angry = max(0, (b.angry || 0) - d);
    b.hide = far < (P.h < 1.7 ? 2.2 : 4.5) ? min(1, (b.hide || 0) + d * 4) : max(0, (b.hide || 0) - d * 0.8);
    if (b.hide > 0.2) return stand(b, d);
    b.t -= d;
    if (b.t < 0) {
      b.t = 1.5 + R() * 4;
      b.go = R() < 0.6;
      b.dir = R() * TAU;
    }
    if (b.go && !bad(b, b.dir)) {
      const v = b.s.v;
      b.vx = -sin(b.dir) * v;
      b.vz = -cos(b.dir) * v;
      turn(b, b.dir + PI / 2, d, 3);
      b.gait = v;
    } else stand(b, d);
  }
  function fox(b, d) {
    const s = b.s,
      far = flat(b, P),
      held = X.held();
    b.angry = max(0, (b.angry || 0) - d);
    b.rest -= 0;
    if (R() < d * 8 && look.r)
      dust.add({ x: b.x + sin(b.yaw) * 0.75, y: b.y + 1.05, z: b.z + cos(b.yaw) * 0.75, vy: 0.6, s: 0.035, life: 0.7, r: 1, G: 0.7, b: 0.3 });
    if (acting(b, d)) return b.act?.leap ? null : stand(b, d);
    if (!b.tame) {
      if (b.flee > 0) b.flee -= d;
      const berries = held?.i === B.berry,
        scary = P.run || (!berries && far < 5 && P.h > 1.7);
      if (scary && far < 9) b.flee = 2.5;
      if (b.flee > 0) {
        b.run = b.run ?? face(b) + PI;
        if (bad(b, b.run)) b.run += 0.8;
        return walk(b, b.run, s.run, d);
      }
      b.run = undefined;
      if (berries && far < 14) {
        if (far > 1.8) return walk(b, way(b), far < 4 ? 1.1 : 2, d);
        turn(b, face(b), d);
        return stand(b, d);
      }
      b.t -= d;
      if (b.t < 0) {
        b.t = 2 + R() * 4;
        b.go = R() < 0.6;
        b.dir = R() * TAU;
        if (R() < 0.15) X.tunes.voice('wickfox', 'idle', b);
      }
      if (b.go && !bad(b, b.dir)) walk(b, b.dir, s.v, d);
      else stand(b, d);
      return;
    }
    // Yours: stays close, sleeps when told to, and fights what fights you
    b.hp = min(b.max, b.hp + d * 0.25);
    if (b.sit) return stand(b, d);
    if (!b.prey || b.prey.dead || b.prey.gone || near(b.prey, P) > 16) {
      b.prey = null;
      for (const o of all)
        if (o.s.kin === 'foe' && !o.dead && !o.under && o.angry > 0 && !o.asleep && o.kind !== 'cairn' && near(o, P) < 11) {
          b.prey = o;
          break;
        }
    }
    if (b.prey) {
      const o = b.prey,
        r = flat(b, o);
      if (r < 2.2 + o.w && b.rest <= 0 && abs(o.y - b.y) < 2) {
        b.rest = 1.1;
        const a = aimAt(b, o.x, o.z);
        b.yaw = a;
        b.vx = -sin(a) * 5;
        b.vz = -cos(a) * 5;
        b.vy = 4.5;
        begin(b, 'pounce', 0.5, {
          leap: 1,
          at: 0.45,
          on: () => {
            if (!o.dead && near(b, o) < 2.6 + o.w) hit(o, s.hit, { x: -sin(a), z: -cos(a) }, 'fox');
          },
        });
        return;
      }
      return walk(b, aimAt(b, o.x, o.z), s.run, d);
    }
    if (far > 26 || abs(P.y - b.y) > 14) {
      for (let i = 0; i < 12; i++) {
        const x = floor(P.x + (R() - 0.5) * 7),
          z = floor(P.z + (R() - 0.5) * 7),
          y = floor(P.y + 0.1);
        for (const k of [0, 1, -1])
          if (SOLID[world.id(x, y + k - 1, z)] && !world.id(x, y + k, z) && !world.id(x, y + k + 1, z)) {
            b.x = x + 0.5;
            b.y = y + k + 0.02;
            b.z = z + 0.5;
            b.fall = b.y;
            puff(b, 8, [1, 0.7, 0.3], 0.12);
            return;
          }
      }
    }
    if (far > 3.2) walk(b, way(b), far > 7 ? min(s.run, 6.8) : 3.4, d);
    else {
      turn(b, face(b), d, 3);
      stand(b, d);
    }
  }
  function fish(b, d) {
    b.t -= d;
    const far = near(b, P);
    if (far < 3.5) {
      b.dir = face(b) + PI;
      b.t = 1;
      b.quick = 1;
    }
    if (b.t < 0) {
      b.t = 1 + R() * 3;
      b.dir = b.yaw + (R() - 0.5) * 2.4;
      b.quick = 0;
      b.up = (R() - 0.5) * 0.8;
    }
    if (!b.wet) {
      b.flop = (b.flop || 0) + d;
      if (b.ground) {
        b.vy = 3;
        b.dir = R() * TAU;
      }
      if (b.flop > 9) harm(b, 9);
      return;
    }
    b.flop = 0;
    const v = b.quick ? b.s.run : b.s.v,
      y = floor(b.y),
      nx = floor(b.x - sin(b.dir) * 0.8),
      nz = floor(b.z - cos(b.dir) * 0.8);
    if (!wet(world.id(nx, floor(b.y + 0.14), nz))) b.dir += 1.5;
    turn(b, b.dir, d, 5);
    const k = min(1, d * 4);
    b.vx += (-sin(b.yaw) * v - b.vx) * k;
    b.vz += (-cos(b.yaw) * v - b.vz) * k;
    let up = b.up || 0;
    if (!wet(world.id(floor(b.x), y + 1, floor(b.z)))) up = min(up, y + 0.45 - b.y);
    if (!wet(world.id(floor(b.x), y - 1, floor(b.z)))) up = max(up, 0.2);
    b.vy += (up - b.vy) * k;
    b.gait = v;
  }
  function ray(b, d) {
    b.dir = (b.dir ?? b.yaw) + d * 0.05;
    turn(b, b.dir, d, 0.3);
    b.vx = -sin(b.yaw) * b.s.v;
    b.vz = -cos(b.yaw) * b.s.v;
    b.vy = sin(clock * 0.3 + b.seed) * 0.25;
    if (flat(b, P) > 130) remove(b);
  }
  // Wisps drift towards the nearest hidden crate and wait for you to keep up
  function wisp(b, d) {
    const far = near(b, P),
      g = world.id(floor(b.x), floor(b.y - 1.1), floor(b.z));
    let up = SOLID[g] || wet(g) ? 0.7 : !world.id(floor(b.x), floor(b.y - 2.4), floor(b.z)) ? -0.6 : 0;
    up += sin(clock * 2 + b.seed) * 0.3;
    b.angry = max(0, (b.angry || 0) - d);
    if (R() < d * 14)
      dust.add({
        x: b.x + (R() - 0.5) * 0.2,
        y: b.y + 0.4,
        z: b.z + (R() - 0.5) * 0.2,
        vy: 0.4,
        s: 0.05,
        life: 1,
        r: b.angry ? 1 : 0.5,
        G: b.angry ? 0.4 : 0.85,
        b: 1,
      });
    if (b.angry > 0) {
      const want = far < 6 ? face(b) + PI : far > 10 ? face(b) : face(b) + PI / 2;
      walk(b, want, b.s.run, d, 3);
      turn(b, face(b), d, 9);
      b.vy = up + clamp(P.y + 1.2 - b.y, -1.5, 1.5);
      if (b.rest <= 0 && far < b.s.reach && spot(b)) {
        b.rest = b.s.rest;
        bolt(b, { v: 11, dmg: b.s.hit, col: [0.5, 0.85, 1], size: 0.13 });
      }
      return;
    }
    if (!b.goal || (b.look2 = (b.look2 || 0) - d) < 0) {
      b.look2 = 4;
      b.goal = null;
      let best = 90;
      for (const c of world.chunks.values())
        if (c.marks)
          for (const m of c.marks)
            if (m.k === 'crate' && !X.tiles.has(`${world.d},${m.x},${m.y},${m.z}`)) {
              const e = flat(b, m);
              if (e < best) ((best = e), (b.goal = m));
            }
    }
    if (b.goal && far < 14) {
      const e = flat(b, b.goal);
      if (e < 2.5) {
        b.vx *= 1 - d;
        b.vz *= 1 - d;
        b.vy = clamp(b.goal.y + 1.5 - b.y, -1.6, 1.6) + sin(clock * 3) * 0.3;
        return;
      }
      walk(b, aimAt(b, b.goal.x + 0.5, b.goal.z + 0.5), far > 8 ? 0.3 : b.s.v, d, 3);
      b.vy = b.wall ? 2.4 : e < 9 ? clamp(b.goal.y + 1.5 - b.y, -1.6, 1.6) : up;
    } else {
      b.t -= d;
      if (b.t < 0) {
        b.t = 3 + R() * 4;
        b.dir = R() * TAU;
      }
      walk(b, b.goal ? face(b) : (b.dir ?? 0), b.goal ? 0.5 : 0.9, d, 3);
      b.vy = b.wall ? 2 : up;
    }
  }
  function folk(b, d) {
    const [x, y, z] = b.home,
      far = flat(b, P),
      home = hypot(b.x - x, b.z - z);
    b.scared = max(0, (b.scared || 0) - d);
    if (home > 14 || b.y < y - 6) {
      b.x = x;
      b.y = y + 0.05;
      b.z = z;
      b.fall = b.y;
    }
    if (acting(b, d)) return stand(b, d);
    if (far < 3.6 && !X.night()) {
      turn(b, face(b), d, 4);
      if (!b.hello) {
        b.hello = 1;
        begin(b, 'wave', 1.2);
        X.tunes.voice('folk', 'idle', b);
      }
      return stand(b, d);
    }
    if (far > 9) b.hello = 0;
    b.t -= d;
    if (b.t < 0) {
      b.t = 3 + R() * 6;
      b.go = !X.night() && R() < 0.5;
      b.dir = home > 3.5 ? aimAt(b, x, z) : R() * TAU;
      if (!b.go && R() < 0.4) begin(b, 'work', 1.6 + R() * 2);
    }
    if (b.go && !bad(b, b.dir)) walk(b, b.dir, b.scared ? b.s.run : b.s.v, d);
    else stand(b, d);
  }

  /* Hunters */
  function bolt(b, o) {
    const x = b.x - sin(b.yaw) * (b.w + 0.2),
      y = b.y + b.h * (o.high || 0.75),
      z = b.z - cos(b.yaw) * (b.w + 0.2),
      // How long it will fly. Height counts too, or a shot from right overhead would go past you
      t = max(0.1, hypot(P.x - x, P.y + 1.1 - y, P.z - z) / o.v),
      g = o.g || 0,
      dx = P.x + P.vx * t * 0.5 - x,
      dz = P.z + P.vz * t * 0.5 - z,
      dy = P.y + 1.1 - y + (g * t * t) / 2,
      l = hypot(dx, dz) || 1,
      off = (R() - 0.5) * (o.wide ?? 0.08);
    X.shoot({
      kind: o.kind || 'bolt',
      x,
      y,
      z,
      vx: dx / t + (dz / l) * off * o.v,
      vz: dz / t - (dx / l) * off * o.v,
      vy: dy / t,
      g,
      dmg: o.dmg,
      by: b.s.name,
      burn: o.burn,
      col: o.col,
      size: o.size,
      life: 5,
      land: o.land,
    });
    X.tunes.voice(b.kind, 'throw', b);
  }
  // Wandering until it notices you. Returns true once it is after you.
  function hunting(b, d) {
    b.angry = max(0, (b.angry || 0) - d);
    b.scan = (b.scan || 0) - d;
    if (b.scan < 0) {
      b.scan = 0.3 + R() * 0.2;
      if (!st.dead && !X.build && spot(b)) {
        if (!b.angry) X.tunes.voice(b.kind, 'idle', b);
        b.angry = 9;
      }
    }
    if (b.angry > 0 && !X.build) return true;
    b.t -= d;
    if (b.t < 0) {
      b.t = 2 + R() * 4;
      b.go = R() < 0.6;
      b.dir = R() * TAU;
      if (R() < 0.12) X.tunes.voice(b.kind, 'idle', b);
    }
    if (b.go && !bad(b, b.dir)) walk(b, b.dir, b.s.v * 0.6, d);
    else stand(b, d);
    return false;
  }
  function lurk(b, d) {
    if (acting(b, d)) return stand(b, d);
    if (!hunting(b, d)) return;
    const far = flat(b, P),
      bright = X.glow() > 9;
    if (bright && far < 5 && b.brave > 0) {
      b.brave -= d;
      walk(b, face(b) + (PI / 2) * (b.seed & 1 ? 1 : -1) + (far < 3.6 ? 0.8 * (b.seed & 1 ? 1 : -1) : 0), 1.7, d);
      turn(b, face(b), d, 9);
      return;
    }
    if (far > 7) b.brave = 1.6 + R() * 2;
    if (far < b.s.reach && b.rest <= 0) {
      b.rest = b.s.rest;
      b.brave = bright ? 1.5 + R() * 1.5 : 0;
      begin(b, 'claw', 0.62, {
        at: 0.55,
        on: () => {
          X.tunes.voice('lurk', 'throw', b);
          strike(b);
        },
      });
      return;
    }
    walk(b, way(b), far < 1.1 ? 0 : b.s.run * (bright && far < 9 ? 0.75 : 1), d);
  }
  function slinger(b, d) {
    if (acting(b, d)) {
      turn(b, face(b), d);
      return stand(b, d);
    }
    if (!hunting(b, d)) return;
    const far = flat(b, P),
      sees = (b.scan2 = (b.look2 = (b.look2 || 0) - d) < 0 ? ((b.look2 = 0.4), spot(b)) : b.scan2);
    if (sees && far < b.s.reach && b.rest <= 0) {
      b.rest = b.s.rest + R();
      begin(b, 'sling', 0.95, { at: 0.72, on: () => bolt(b, { v: 15, g: 11, dmg: b.s.hit, kind: 'seed', size: 0.12, wide: 0.1, high: 1.05 }) });
      return;
    }
    if (far < 6 && !bad(b, face(b) + PI)) {
      walk(b, face(b) + PI, b.s.v, d);
    } else if (far > 10 || !sees) walk(b, way(b), b.s.run, d);
    else {
      walk(b, face(b) + (PI / 2) * (floor(clock / 3 + b.seed) & 1 ? 1 : -1), 1.3, d);
      turn(b, face(b), d, 9);
    }
  }
  function puffcap(b, d) {
    if (acting(b, d)) return stand(b, d);
    if (!hunting(b, d)) return;
    const far = flat(b, P);
    if (far < b.s.reach && b.rest <= 0 && abs(P.y - b.y) < 2.5) {
      b.rest = b.s.rest;
      X.tunes.voice('puffcap', 'throw', b);
      begin(b, 'swell', 1.5, {
        at: 0.72,
        on: () => {
          clouds.push({ x: b.x, y: b.y + 0.9, z: b.z, t: 4.5, r: 1.2, hit: 0 });
          X.sfx('puff');
        },
      });
      return;
    }
    if (b.rest > 1 && far < 5) return walk(b, face(b) + PI, b.s.v, d);
    walk(b, way(b), b.s.run, d);
  }
  function skitter(b, d) {
    if (acting(b, d)) {
      if (b.act?.leap && !b.act.bit && near(b, P) < b.s.reach + 0.3) {
        b.act.bit = true;
        strike(b, b.s.reach + 0.3);
      }
      return b.act?.leap ? null : stand(b, d);
    }
    if (!hunting(b, d)) return;
    const far = flat(b, P);
    if (far < 5.5 && far > 1 && b.rest <= 0 && b.ground && turn(b, face(b), d, 9) < 0.5) {
      b.rest = b.s.rest + 1 + R();
      begin(b, 'crouch', 0.38, {
        at: 0.95,
        on: () => {
          const a = face(b),
            v = min(9, 3.4 + far * 1.35);
          b.yaw = a;
          b.vx = -sin(a) * v;
          b.vz = -cos(a) * v;
          b.vy = 5.4 + max(0, P.y - b.y) * 1.6;
          b.ground = false;
          X.tunes.voice('skitter', 'throw', b);
        },
        end: () => begin(b, 'leap', 0.75, { leap: 1 }),
      });
      return;
    }
    if (far < 1.1 && b.rest <= 0.2) {
      b.rest = b.s.rest;
      begin(b, 'bite', 0.35, { on: () => strike(b) });
      return;
    }
    walk(b, b.rest > 0.8 && far < 4 ? face(b) + 2 * (b.seed & 1 ? 1 : -1) : way(b), b.s.run, d);
  }
  // Under the ground it is only a moving mound. It comes up with a rumble, and that is your chance.
  const SOFTGROUND = new Set([B.turf, B.loam, B.sand, B.mud, B.frost, B.snow, B.ash, B.shingle, B.clay, B.glowmoss, B.tilled, B.gloomrock, B.slate]);
  function burrower(b, d) {
    if (b.under === undefined) b.under = 1;
    if (acting(b, d)) return stand(b, d);
    const far = flat(b, P);
    b.angry = max(0, (b.angry || 0) - d);
    if (!b.under) {
      stand(b, d);
      turn(b, face(b), d, 4);
      b.up -= d;
      if (b.up > 0 && far < b.s.reach && b.rest <= 0) {
        b.rest = b.s.rest;
        begin(b, 'lunge', 0.8, {
          at: 0.5,
          on: () => {
            X.tunes.voice('burrower', 'throw', b);
            strike(b);
          },
        });
        return;
      }
      if (b.up < 0) {
        X.tunes.voice('burrower', 'idle', b);
        begin(b, 'sink', 0.7, {
          at: 0.98,
          on: () => {
            b.under = 1;
            b.rest = 1.2;
            b.angry = 8;
          },
        });
      }
      return;
    }
    b.gait = 0;
    b.scan = (b.scan || 0) - d;
    if (b.scan < 0) {
      b.scan = 0.5;
      if (!X.build && far < b.s.see && (P.ground || P.run)) b.angry = 8;
    }
    if (noise && near(noise, b) < 18) b.angry = 8;
    const v = b.angry > 0 ? b.s.v : 1.4;
    b.t -= d;
    if (b.t < 0) {
      b.t = 2 + R() * 3;
      b.dir = R() * TAU;
    }
    const a = b.angry > 0 ? face(b) : b.dir || 0,
      nx = b.x - sin(a) * v * d,
      nz = b.z - cos(a) * v * d;
    let y = floor(b.y + 0.5),
      ok = false;
    for (const k of [0, 1, -1, 2, -2])
      if (SOLID[world.id(floor(nx), y + k - 1, floor(nz))] && !SOLID[world.id(floor(nx), y + k, floor(nz))]) {
        if (SOFTGROUND.has(world.id(floor(nx), y + k - 1, floor(nz)))) {
          y += k;
          ok = true;
        }
        break;
      }
    if (ok) {
      b.x = nx;
      b.z = nz;
      b.y += (y - b.y) * min(1, d * 14);
      b.fall = b.y;
    } else {
      b.dir = R() * TAU;
      b.stuck = (b.stuck || 0) + d;
      if (b.stuck > 3 && !b.angry) return remove(b);
    }
    if (R() < d * 22) {
      chips(b.x + (R() - 0.5) * 0.6, y - 0.9, b.z + (R() - 0.5) * 0.6, 1);
      if (R() < 0.3) puff(b, 1, dull(b.x, y + 0.2, b.z, [0.55, 0.45, 0.35]), 0.2);
    }
    if (R() < d * 1.5) X.tunes.voice('burrower', 'dig', b);
    if (b.angry > 0 && far < 1.7 && abs(P.y - b.y) < 2.2 && b.rest <= 0) {
      b.rest = 0.15;
      b.yaw = face(b);
      X.tunes.voice('burrower', 'idle', b);
      const y0 = y;
      begin(b, 'warn', 0.75, {
        at: 0.97,
        each: (q, e) => {
          if (R() < e * 60) chips(b.x + (R() - 0.5), y0 - 0.9, b.z + (R() - 0.5), 2);
        },
        on: () => {
          b.under = 0;
          b.up = 3.4;
          b.y = y0 + 0.02;
          b.fall = b.y;
          begin(b, 'rise', 0.45, {
            at: 0.4,
            on: () => {
              if (flat(b, P) < 1.7) strike(b, 1.7, 0.8);
            },
          });
        },
      });
    }
  }
  function cairn(b, d) {
    const far = flat(b, P);
    if (b.asleep) {
      stand(b, d);
      if (far < 6.5 && abs(P.y - b.y) < 3 && !X.build) {
        b.asleep = false;
        b.angry = 20;
        X.tunes.voice('cairn', 'idle', b);
        X.shakeIt(0.4);
        begin(b, 'wake', 1.4);
      }
      return;
    }
    if (acting(b, d)) {
      stand(b, d);
      if (b.act && !b.act.done) turn(b, face(b), d, 0.8);
      return;
    }
    b.angry = far < 22 ? 9 : 0;
    if (far > 30) {
      b.asleep = true;
      b.hp = b.max;
      [b.x, b.y, b.z] = b.home;
      b.y += 0.05;
      return;
    }
    const e = turn(b, face(b), d);
    const slam = () => {
      X.shakeIt(0.75);
      X.sfx('slam');
      const x = b.x - sin(b.yaw) * 1.7,
        z = b.z - cos(b.yaw) * 1.7;
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * TAU;
        dust.add({
          x: x + cos(a),
          y: b.y + 0.15,
          z: z + sin(a),
          vx: cos(a) * 6,
          vy: 0.8,
          vz: sin(a) * 6,
          drag: 3,
          s: 0.35,
          life: 0.8,
          r: 0.6,
          G: 0.62,
          b: 0.66,
          a: 0.6,
        });
      }
      if (hypot(P.x - x, P.z - z) < 3.1 && abs(P.y - b.y) < 1.6 && P.ground) X.hurt(b.s.hit * X.harsh(), 'Cairn', { x: b.x, z: b.z, push: 2 });
    };
    if (b.rest <= 0 && e < 0.7) {
      if (far < b.s.reach) {
        b.rest = b.s.rest;
        begin(b, R() < 0.5 ? 'slam' : 'swipe', 1.15, { at: 0.62, on: () => (b.act.name === 'slam' ? slam() : (X.sfx('whoosh'), strike(b, 3.1))) });
        return;
      }
      if (far > 5 && spot(b)) {
        b.rest = b.s.rest + 1;
        begin(b, 'throw', 1.3, {
          at: 0.6,
          on: () =>
            bolt(b, {
              v: 15,
              g: 12,
              dmg: 6,
              kind: 'rock',
              size: 0.34,
              col: [0.6, 0.62, 0.66],
              high: 1,
              land: o => {
                X.sfx('slam');
                X.shakeIt(0.3);
                puff({ x: o.x, y: o.y, z: o.z, w: 0.5 }, 12, dull(o.x, o.y + 0.5, o.z, [0.6, 0.6, 0.62]), 0.3);
              },
            }),
        });
        return;
      }
    }
    if (far > 2.4) {
      const a = b.yaw;
      if (b.y > b.home[1] - 1 && bad(b, a, 0.4)) stand(b, d);
      else {
        b.vx = -sin(a) * b.s.v;
        b.vz = -cos(a) * b.s.v;
        b.gait = b.s.v;
      }
    } else stand(b, d);
  }
  function cindermaw(b, d) {
    if (acting(b, d)) {
      if (b.act?.name === 'charge') {
        b.gait = b.s.run * 1.5;
        const q = b.act,
          a = q.dir;
        b.yaw = a;
        b.vx = -sin(a) * 9.5;
        b.vz = -cos(a) * 9.5;
        if (R() < d * 40) puff(b, 1, [1, 0.5, 0.2], 0.18);
        if (!q.bit && flat(b, P) < 1.5 && abs(P.y - b.y) < 1.6) {
          q.bit = true;
          strike(b, 1.7);
        }
        if (b.wall && q.t > 0.15) {
          b.act = null;
          b.hp -= 5;
          b.hurt = 0.3;
          X.sfx('slam');
          X.shakeIt(0.25);
          begin(b, 'stun', 2.2);
          if (b.hp <= 0) fall(b, 'wall');
        }
        return;
      }
      return stand(b, d);
    }
    if (!hunting(b, d)) return;
    const far = flat(b, P);
    if (far < b.s.reach && b.rest <= 0) {
      b.rest = b.s.rest;
      begin(b, 'snap', 0.5, { on: () => strike(b) });
      return;
    }
    if (far > 4 && far < 13 && b.rest <= 0 && abs(P.y - b.y) < 1.5 && spot(b) && turn(b, face(b), d) < 0.3) {
      b.rest = 3.5;
      X.tunes.voice('cindermaw', 'throw', b);
      begin(b, 'paw', 0.7, { at: 0.98, on: () => begin(b, 'charge', 1.15, { dir: face(b) }) });
      return;
    }
    walk(b, way(b), far < 1.3 ? 0 : b.s.run * 0.75, d);
  }
  function ashwing(b, d) {
    const far = flat(b, P),
      h = P.y + 5.5 + sin(clock + b.seed) * 1.5;
    if (b.act?.name === 'dive') {
      const q = b.act; // kept here, because striking you down clears every move
      q.t += d;
      const a = aimAt(b, P.x, P.z);
      turn(b, a, d, 2.2);
      b.vx = -sin(b.yaw) * 9;
      b.vz = -cos(b.yaw) * 9;
      b.vy = (P.y + 0.7 - b.y) * 2.4;
      if (!q.bit && near(b, P) < 1.7) {
        q.bit = true;
        strike(b, 1.7);
      }
      if (q.t > 1.4 || b.wall) b.act = null;
      return;
    }
    b.scan = (b.scan || 0) - d;
    if (b.scan < 0) {
      b.scan = 0.5;
      b.angry = !X.build && spot(b) ? 8 : max(0, (b.angry || 0) - 0.5);
    }
    if (!(b.angry > 0)) {
      b.t -= d;
      if (b.t < 0) {
        b.t = 3 + R() * 3;
        b.dir = R() * TAU;
      }
      turn(b, b.wall ? b.yaw + 2 : b.dir || 0, d, 1.5);
      b.vx = -sin(b.yaw) * b.s.v;
      b.vz = -cos(b.yaw) * b.s.v;
      b.vy = SOLID[world.id(floor(b.x), floor(b.y - 3), floor(b.z))] ? 1 : sin(clock * 0.7 + b.seed) * 0.8 - 0.2;
      return;
    }
    turn(b, far > 9 ? face(b) : face(b) + (b.seed & 1 ? 1.5 : -1.5), d, 2.6);
    b.vx = -sin(b.yaw) * b.s.v * 1.3;
    b.vz = -cos(b.yaw) * b.s.v * 1.3;
    b.vy = b.wall ? -1 : clamp(h - b.y, -3, 3);
    if (b.rest <= 0) {
      b.rest = b.s.rest + R();
      if (R() < 0.5 && far < 12) begin(b, 'dive', 1.4);
      else if (far < 18) {
        const y = b.yaw;
        b.yaw = face(b);
        bolt(b, { v: 12, dmg: 3, burn: 2, size: 0.15, high: 0.3 });
        b.yaw = y;
      }
    }
  }
  function smelter(b, d) {
    if (acting(b, d)) {
      if (b.act && !b.act.done) turn(b, face(b), d, 1.6);
      return stand(b, d);
    }
    if (R() < d * 9)
      dust.add({
        x: b.x + sin(b.yaw) * 0.26,
        y: b.y + 2.5,
        z: b.z + cos(b.yaw) * 0.26,
        vx: 0.3,
        vy: 1.6,
        s: 0.24,
        life: 1.8,
        r: 0.3,
        G: 0.26,
        b: 0.28,
        a: 0.5,
      });
    if (!hunting(b, d)) return;
    const far = flat(b, P);
    if (b.rest <= 0 && turn(b, face(b), d) < 0.6) {
      if (far < b.s.reach) {
        b.rest = b.s.rest;
        begin(b, R() < 0.6 ? 'smash' : 'swipe', 1, {
          at: 0.6,
          on: () => {
            X.sfx('slam');
            X.shakeIt(0.45);
            strike(b, 3);
            for (let i = 0; i < 18; i++) spark(b.x - sin(b.yaw) * 1.8, b.y + 0.2, b.z - cos(b.yaw) * 1.8, [1, 0.6, 0.2], 6);
          },
        });
        return;
      }
      if (far > 4 && far < 18 && spot(b)) {
        b.rest = b.s.rest + 1.2;
        let n = 0;
        begin(b, 'spit', 1.5, {
          at: 0.4,
          each: q => {
            if (q.t > 0.6 + n * 0.28 && n < 3) {
              n++;
              bolt(b, { v: 12, g: 7, dmg: 4, burn: 3, size: 0.2, high: 0.56, wide: 0.3 });
            }
          },
        });
        return;
      }
    }
    walk(b, far < 2 ? face(b) : way(b), far < 2 ? 0 : b.s.run, d);
  }
  function magmite(b, d) {
    if (acting(b, d)) {
      if (b.act?.name === 'roll') {
        const a = b.act.dir;
        b.vx = -sin(a) * 7.5;
        b.vz = -cos(a) * 7.5;
        b.gait = 8;
        if (R() < d * 25) spark(b.x, b.y + 0.1, b.z, [1, 0.6, 0.2], 2);
        const q = b.act;
        if (!q.bit && near(b, P) < 1.25) {
          q.bit = true;
          strike(b, 1.2);
          q.t = q.time - 0.1;
        }
        if (b.wall) q.t = q.time;
        return;
      }
      return stand(b, d);
    }
    if (!hunting(b, d)) return;
    const far = flat(b, P);
    if (far < 9 && b.rest <= 0 && b.ground && abs(P.y - b.y) < 1.6 && turn(b, face(b), d, 8) < 0.3) {
      b.rest = 2.2 + R();
      begin(b, 'curl', 0.5, { at: 0.95, on: () => begin(b, 'roll', 1, { dir: face(b), end: () => begin(b, 'dizzy', 1) }) });
      return;
    }
    walk(b, way(b), b.s.v, d);
  }

  /* The Duskhart. It is only a shadow without the light of the four braziers round the altar. */
  const BRAZIERS = [
      [7, 0],
      [-7, 0],
      [0, 7],
      [0, -7],
    ],
    flames = b =>
      BRAZIERS.map(([x, z]) => {
        const [a, y, c] = b.home;
        return [a + x, y - 1, c + z];
      }),
    lit = () => (boss ? flames(boss).filter(([x, y, z]) => world.id(x, y, z) === B.brazier && world.at(x, y, z) >> 10).length : 4);
  function wakeHart(x, y, z, again) {
    if (boss) return;
    boss = add('hart', x + 0.5, y + (again ? -1.9 : 1), z + 4.5, { home: [x, y, z], asleep: again, fade: again ? 0 : 1, rest: 3 });
    if (again) {
      boss.y = y - 0.95;
      boss.z = z + 9.5;
    }
    st.hart = `${x},${z}`;
    return boss;
  }
  function summon(x, y, z, o, useUp) {
    if (boss) return X.say('It is already awake');
    if (o?.i !== B.ember) {
      X.sfx('no');
      return X.say('The altar is cold. It wants something that still beats: an ember core', 4);
    }
    useUp();
    for (const [a, b] of BRAZIERS)
      if (world.id(x + a, y - 1, z + b) !== B.brazier) world.put(x + a, y - 1, z + b, B.brazier | (1 << 10));
      else world.put(x + a, y - 1, z + b, B.brazier | (1 << 10));
    wakeHart(x, y, z);
    boss.y = y - 1;
    X.sfx('hart');
    X.shakeIt(1);
    X.flash(-0.9);
    X.say('The Duskhart rises. Keep the braziers burning', 5);
    begin(boss, 'rear', 2.4);
    meet(boss);
  }
  function hart(b, d) {
    const [hx, hy, hz] = b.home,
      far = flat(b, P),
      half = b.hp < b.max * 0.5;
    b.fade = max(0, (b.fade || 0) - d * 0.5);
    if (b.asleep) {
      stand(b, d);
      if (far < 13 && !X.build && !st.dead) {
        b.asleep = false;
        X.sfx('hart');
        begin(b, 'rear', 1.6);
        X.say('The Duskhart has been waiting');
      }
      return;
    }
    if (far > 46) {
      b.asleep = true;
      b.hp = b.max;
      b.x = hx + 0.5;
      b.z = hz + 9.5;
      b.y = hy - 0.95;
      return;
    }
    if (hypot(b.x - hx, b.z - hz) > 15) {
      const a = aimAt(b, hx, hz);
      b.x -= sin(a) * d * 6;
      b.z -= cos(a) * d * 6;
    }
    if (R() < d * 30)
      dust.add({
        x: b.x + (R() - 0.5) * 1.6,
        y: b.y + 1 + R() * 2,
        z: b.z + (R() - 0.5) * 1.6,
        vy: -0.3,
        s: 0.05 + R() * 0.05,
        life: 1.6,
        r: 0.75,
        G: 0.6,
        b: 1,
      });
    if (acting(b, d)) {
      const q = b.act;
      if (q?.name === 'charge') {
        b.yaw = q.dir;
        b.vx = -sin(q.dir) * 13;
        b.vz = -cos(q.dir) * 13;
        b.gait = 12;
        puff(b, 1, [0.45, 0.3, 0.8], 0.4);
        if (!q.bit && flat(b, P) < 2.1 && P.y - b.y < 2.6) {
          q.bit = true;
          strike(b, 2.3, 1.1);
          X.shakeIt(0.6);
        }
        if (b.wall && q.t > 0.25) {
          b.act = null;
          X.shakeIt(0.7);
          X.sfx('slam');
          begin(b, 'stun', 1.6);
        }
        return;
      }
      if (q && !q.done && q.name !== 'stamp') turn(b, face(b), d, 1.4);
      return stand(b, d);
    }
    b.think = (b.think ?? 2) - d;
    const burning = flames(b).filter(([x, y, z]) => world.at(x, y, z) >> 10 && world.id(x, y, z) === B.brazier);
    if (!b.target && (b.snuff = (b.snuff ?? 9) - d) < 0 && burning.length) {
      burning.sort((p, q) => hypot(q[0] - P.x, q[2] - P.z) - hypot(p[0] - P.x, p[2] - P.z));
      b.target = burning[0];
      b.snuff = half ? 9 : 13;
    } // it goes for the fire furthest from you
    if (b.target) {
      const [x, y, z] = b.target,
        e = hypot(b.x - x - 0.5, b.z - z - 0.5);
      if (!(world.at(x, y, z) >> 10)) {
        b.target = null;
        return;
      }
      if (e < 2.6) {
        stand(b, d);
        turn(b, aimAt(b, x + 0.5, z + 0.5), d);
        begin(b, 'stamp', 1.3, {
          at: 0.62,
          on: () => {
            if (world.id(x, y, z) === B.brazier && world.at(x, y, z) >> 10) {
              world.put(x, y, z, B.brazier);
              X.sfx('fizz');
              for (let i = 0; i < 20; i++)
                dust.add({ x: x + R(), y: y + 0.8, z: z + R(), vy: 1 + R(), s: 0.3, life: 1.6, r: 0.35, G: 0.3, b: 0.5, a: 0.5 });
              X.say(`${['No', 'One', 'Two', 'Three'][lit()]} ${lit() === 1 ? 'brazier' : 'braziers'} left. Relight them with a fire striker`, 3);
            }
            b.target = null;
            X.shakeIt(0.4);
          },
        });
        return;
      }
      return walk(b, aimAt(b, x + 0.5, z + 0.5), 5.5, d);
    }
    if (b.rest <= 0) {
      b.rest = (half ? 1.3 : 2) + R() * 0.8;
      const r = R();
      if (far < b.s.reach && r < 0.7) {
        begin(b, 'gore', 0.95, {
          at: 0.55,
          on: () => {
            X.sfx('whoosh');
            strike(b, 3.6);
          },
        });
        return;
      }
      if (far > 5 && r < 0.5) {
        X.sfx('hart');
        begin(b, 'paw', 0.9, { at: 0.97, on: () => begin(b, 'charge', 1.3, { dir: face(b) }) });
        return;
      }
      if (r < 0.8) {
        let n = 0;
        begin(b, 'stars', 2.2, {
          at: 0.3,
          each: q => {
            if (q.t > 0.7 + n * (half ? 0.14 : 0.2) && n < (half ? 10 : 6)) {
              n++;
              const a = R() * TAU,
                e = R() * 4.5,
                x = P.x + P.vx * 0.5 + cos(a) * e,
                z = P.z + P.vz * 0.5 + sin(a) * e;
              X.shoot({
                kind: 'bolt',
                x,
                y: b.y + 13,
                z,
                vx: 0,
                vy: -13,
                vz: 0,
                g: 4,
                dmg: 5,
                by: 'Duskhart',
                size: 0.22,
                col: [0.8, 0.6, 1],
                life: 4,
                land: o => {
                  for (let i = 0; i < 9; i++) spark(o.x, o.y, o.z, [0.8, 0.6, 1], 5);
                  X.sfx('crystal');
                },
              });
            }
          },
        });
        return;
      }
      if (half && all.filter(o => o.kind === 'lurk').length < 3) {
        X.sfx('hart');
        begin(b, 'call', 1.6, {
          at: 0.6,
          on: () => {
            for (let i = 0; i < 2; i++) {
              const a = R() * TAU,
                c = add('lurk', hx + 0.5 + cos(a) * 9, hy - 0.95, hz + 0.5 + sin(a) * 9, { angry: 30, shade: 1 });
              puff(c, 20, [0.4, 0.25, 0.7], 0.4, 2);
            }
          },
        });
        return;
      }
    }
    if (far > 3) walk(b, face(b), half ? 4.6 : 3.4, d);
    else stand(b, d);
  }

  const MIND = {
    mosshorn: graze,
    tuftle: graze,
    truffler: graze,
    stiltbird: graze,
    wickfox: fox,
    pebblecrab: crab,
    fish,
    skyray: ray,
    wisp,
    folk,
    lurk,
    slinger,
    puffcap,
    skitter,
    burrower,
    cairn,
    cindermaw,
    ashwing,
    smelter,
    magmite,
    hart,
  };

  /* Moving the joints */
  const ease = t => t * t * (3 - 2 * t),
    hump = (t, at) => (t < at ? ease(t / at) : 1 - ease((t - at) / (1 - at)));
  function pose(b, d) {
    const p = b.parts,
      s = b.s,
      v = b.gait || 0;
    b.amp = (b.amp || 0) + (min(1, v / max(0.6, s.v)) - (b.amp || 0)) * min(1, d * 9);
    b.phase += d * s.gait * (0.35 + (v / max(0.6, s.v)) * 0.65) * (b.size < 1 ? 1.5 : 1);
    const q = b.phase,
      a = b.amp,
      act = b.act,
      k = act ? clamp(act.t / act.time, 0, 1) : 0,
      on = n => act?.name === n,
      swing = act ? hump(k, act.at ?? 0.5) : 0,
      far = flat(b, P);
    for (const n in p) {
      const m = p[n];
      m.rotation.set(0, 0, 0);
      m.position.set(...m.userData.at);
      m.scale.setScalar(1);
    }
    const four = p.l3,
      w = s.gait > 12 ? 0.5 : 0.62;
    if (p.l0) {
      const t = sin(q) * w * a,
        u = sin(q + PI) * w * a;
      p.l0.rotation.x = t;
      p.l1.rotation.x = u;
      if (four) {
        p.l2.rotation.x = u;
        p.l3.rotation.x = t;
      }
      if (p.l0b)
        for (const [n, o] of [
          ['l0b', 0],
          ['l1b', PI],
          ['l2b', PI],
          ['l3b', 0],
        ])
          p[n].rotation.x = -max(0, sin(q + o - 1)) * 0.8 * a;
    }
    if (p.body) {
      p.body.position.y += abs(sin(q)) * 0.035 * a * s.h + sin(clock * 2 + b.seed) * 0.008 * s.h;
      if (!four && p.l0) p.body.rotation.z = sin(q) * 0.06 * a;
    }
    if (p.armL) {
      p.armL.rotation.x = sin(q + PI) * 0.5 * a;
      p.armR.rotation.x = sin(q) * 0.5 * a;
    }
    if (p.head && s.kin !== 'sea') {
      const e = clamp(wrap(face(b) - b.yaw), -1, 1),
        l = far < 9 && !(b.flee > 0) && !b.under ? 1 : 0;
      b.lookY = (b.lookY || 0) + ((l ? e * 0.7 : sin(clock * 0.5 + b.seed) * 0.3 * (1 - a)) - (b.lookY || 0)) * min(1, d * 4);
      const head = p.neck && b.kind !== 'hart' ? p.neck : p.head;
      head.rotation.y = b.lookY;
    }
    if (p.tail) p.tail.rotation.y = sin(clock * (b.tame ? 5 : 2.2) + b.seed) * (b.tame && far < 6 ? 0.5 : 0.2);
    switch (b.kind) {
      case 'mosshorn':
        if (b.nib) {
          p.head.rotation.x = -0.75 + sin(clock * 5) * 0.05;
          p.head.position.y -= 0.15;
        }
        if (on('butt')) {
          p.head.rotation.x = -0.7 * swing + (k > 0.5 ? 0.5 * (1 - k) : 0);
          p.body.position.z -= swing * 0.25;
        }
        break;
      case 'tuftle': {
        const t = clamp((b.tuck || 0) * 3, 0, 1);
        p.head.position.z += t * 0.24;
        p.head.scale.setScalar(1 - t * 0.35);
        for (const l of ['l0', 'l1', 'l2', 'l3']) p[l].scale.y = 1 - t * 0.75;
        p.body.position.y -= t * 0.2;
        if (b.nib) p.head.rotation.x = -0.45;
        break;
      }
      case 'truffler':
        p.snout.rotation.x = sin(clock * 3 + b.seed) * 0.12;
        if (on('dig')) {
          p.head.rotation.x = -0.55 + sin(act.t * 22) * 0.1;
          p.body.rotation.x = -0.12;
          p.snout.rotation.x = sin(act.t * 26) * 0.3;
        } else if (b.nib) p.head.rotation.x = -0.4;
        break;
      case 'stiltbird':
        p.neck.rotation.x = sin(q * 2) * 0.1 * a - (b.nib ? 1.3 * hump((clock * 0.7) % 1, 0.5) : 0);
        p.tail.rotation.y = 0;
        p.tail.rotation.x = b.flee > 0 ? 0.5 : sin(clock + b.seed) * 0.06;
        break;
      case 'wickfox':
        p.tail.rotation.x = -0.1 + sin(clock * 3) * 0.06 - a * 0.35;
        if (b.sit) {
          p.body.rotation.x = 0.5;
          p.body.position.y -= 0.09;
          p.l2.rotation.x = p.l3.rotation.x = -1.25;
          p.l2.position.y -= 0.16;
          p.l3.position.y -= 0.16;
          p.head.rotation.x = -0.45;
          p.tail.rotation.x = 0.5;
        }
        if (on('pounce')) {
          p.body.rotation.x = (0.5 - k) * 0.8;
          p.l0.rotation.x = p.l1.rotation.x = 1.1;
          p.l2.rotation.x = p.l3.rotation.x = -0.9;
        }
        if (b.flee > 0) p.head.rotation.y = 0;
        break;
      case 'pebblecrab': {
        const t = b.hide || 0;
        p.body.position.y -= t * 0.11;
        p.eyes.position.y -= t * 0.13;
        p.eyes.position.z += t * 0.1;
        for (const l of ['l0', 'l1', 'l2', 'l3', 'armL', 'armR']) p[l].scale.setScalar(1 - t * 0.8);
        break;
      }
      case 'fish':
        p.body.rotation.y = sin(q) * 0.18;
        p.tail.rotation.y = sin(q - 1) * 0.5;
        if (!b.wet) b.root.rotation.z = 1.4;
        break;
      case 'skyray': {
        const f = sin(clock * 0.8 + b.seed);
        p.wingL.rotation.z = f * 0.24;
        p.wingR.rotation.z = -f * 0.24;
        p.wingL2.rotation.z = sin(clock * 0.8 + b.seed - 0.7) * 0.34;
        p.wingR2.rotation.z = -p.wingL2.rotation.z;
        p.body.position.y -= f * 0.3;
        p.tail.rotation.x = f * 0.06;
        break;
      }
      case 'folk':
        if (on('wave')) {
          p.armR.rotation.z = 2.5 * swing;
          p.armR.rotation.x = sin(act.t * 14) * 0.3;
        }
        if (on('work')) {
          p.armR.rotation.x = 1 + sin(act.t * 7) * 0.8;
          p.body.rotation.x = -0.1;
        }
        if (b.scared) {
          p.armL.rotation.x = p.armR.rotation.x = 2.6;
        }
        if (X.night() && far > 5) {
          p.head.rotation.x = -0.35;
        }
        break;
      case 'lurk':
        p.body.position.y += sin(clock * 2.1 + b.seed) * 0.05 + 0.04;
        p.body.rotation.x = -0.1 * a;
        p.armL.rotation.x = 0.25 + sin(clock * 1.7) * 0.08 + a * 0.5;
        p.armR.rotation.x = 0.25 + cos(clock * 1.7) * 0.08 + a * 0.5;
        if (on('claw')) {
          p.armR.rotation.x = k < 0.55 ? 2.7 * ease(k / 0.55) : 2.7 - 3.1 * ease((k - 0.55) / 0.45);
          p.armL.rotation.x = p.armR.rotation.x * 0.8;
          p.body.rotation.x = -0.35 * swing;
        }
        p.head.rotation.z = sin(clock * 0.9 + b.seed) * 0.14;
        break;
      case 'slinger':
        if (on('sling')) {
          p.armR.rotation.x = 2.6;
          p.sling.rotation.x = -act.t * 21;
          if (k > 0.72) p.armR.rotation.x = 2.6 - (k - 0.72) * 9;
          p.body.rotation.x = k < 0.72 ? 0.15 : -0.3;
        } else p.sling.rotation.x = -p.armR.rotation.x;
        break;
      case 'burrower': {
        const up = b.under ? (on('warn') ? 0.12 : 0) : on('rise') ? ease(k) : on('sink') ? 1 - ease(k) : 1;
        b.sink = up;
        p.s0.position.y = -1.75 * (1 - up);
        const bend = on('lunge')
          ? k < 0.5
            ? 0.28 * ease(k / 0.5)
            : 0.28 - 0.95 * ease(min(1, (k - 0.5) / 0.2)) * (k > 0.75 ? 1 - ease((k - 0.75) / 0.25) : 1)
          : sin(clock * 2.2 + b.seed) * 0.07;
        for (const n of ['s0', 's1', 's2', 'head']) {
          p[n].rotation.x = -bend * -1 * (n === 's0' ? 0.35 : 0.8);
          p[n].rotation.z = sin(clock * 1.6 + b.seed + p[n].userData.at[1]) * 0.05;
        }
        const o = on('lunge') ? (k < 0.55 ? 0.75 : 0.1) : on('rise') ? 0.8 : 0.28 + sin(clock * 3) * 0.08;
        for (let i = 0; i < 4; i++) {
          const e = (i / 4) * TAU + PI / 4;
          p['p' + i].rotation.set(sin(e) * o, 0, -cos(e) * o, 'XYZ');
        }
        b.root.visible = up > 0.02;
        break;
      }
      case 'puffcap': {
        const g = on('swell') ? (k < 0.72 ? ease(k / 0.72) : max(-0.25, 1 - (k - 0.72) * 9)) : 0;
        p.cap.scale.set(1 + g * 0.4, 1 + g * 0.3, 1 + g * 0.4);
        p.body.scale.set(1 + g * 0.15, 1 - g * 0.1, 1 + g * 0.15);
        p.cap.rotation.z = sin(q) * 0.1 * a;
        break;
      }
      case 'skitter':
        if (on('crouch')) {
          p.body.position.y -= 0.1 * k;
          p.body.rotation.x = 0.3 * k;
        }
        if (on('leap')) {
          p.body.rotation.x = -clamp(b.vy * 0.06, -0.5, 0.5) * -1;
          for (const l of ['l0', 'l1', 'l2', 'l3']) p[l].rotation.z = (l === 'l0' || l === 'l2' ? -1 : 1) * 0.5;
        }
        if (on('bite')) p.head.rotation.x = -0.5 * swing;
        for (const [l, i] of [
          ['l0', 0],
          ['l1', 1],
          ['l2', 2],
          ['l3', 3],
        ])
          ((p[l].rotation.y = sin(q + i * PI) * 0.35 * a), (p[l].rotation.x = 0));
        break;
      case 'wisp':
        p.halo.rotation.y = clock * 1.4;
        p.body.scale.set(1 + sin(clock * 9) * 0.05, 1 + sin(clock * 7) * 0.09, 1 + sin(clock * 9) * 0.05);
        p.body.rotation.z = -clamp(b.vx * 0.05, -0.3, 0.3);
        break;
      case 'cairn': {
        const sl = b.asleep ? 1 : on('wake') ? 1 - ease(k) : 0;
        p.body.position.y -= sl * 0.75;
        p.head.position.y -= sl * 0.3;
        p.head.rotation.x = -sl * 0.5;
        p.armL.rotation.x += 0.1 + sl * 0.5;
        p.armR.rotation.x += 0.1 + sl * 0.5;
        p.l0.scale.y = p.l1.scale.y = 1 - sl * 0.55;
        if (on('slam')) {
          const r = k < 0.55 ? 2.9 * ease(k / 0.55) : 2.9 - 2.6 * min(1, (k - 0.55) * 11);
          p.armL.rotation.x = p.armR.rotation.x = r;
          p.body.rotation.x = k < 0.55 ? 0.18 * k : -0.32 * (1 - max(0, k - 0.7) * 3.3);
        }
        if (on('swipe')) {
          p.body.rotation.y = k < 0.55 ? -0.7 * ease(k / 0.55) : -0.7 + 1.7 * min(1, (k - 0.55) * 7) * (1 - max(0, k - 0.75) * 3);
          p.armR.rotation.x = 1.5 * swing;
        }
        if (on('throw')) {
          p.armR.rotation.x = k < 0.6 ? 2.8 * ease(k / 0.6) : 2.8 - 2.2 * min(1, (k - 0.6) * 8);
        }
        break;
      }
      case 'cindermaw':
        p.jaw.rotation.x =
          0.1 + sin(clock * 5) * 0.04 + (on('snap') ? (k < 0.5 ? 0.7 * ease(k * 2) : 0.7 * (1 - (k - 0.5) * 5)) : on('charge') ? 0.5 : 0);
        p.jaw.rotation.x = max(-0.05, p.jaw.rotation.x) * 1;
        p.head.rotation.x = on('paw') ? -0.35 : on('snap') ? 0.25 * swing : 0;
        if (on('paw')) p.l0.rotation.x = -0.7 * abs(sin(act.t * 11));
        if (on('stun')) {
          p.head.rotation.z = sin(clock * 8) * 0.25;
          p.body.rotation.z = sin(clock * 5) * 0.06;
        }
        break;
      case 'ashwing': {
        const f = on('dive') ? 0.15 : sin(clock * 7 + b.seed),
          g = on('dive') ? 0.4 : sin(clock * 7 + b.seed - 0.9);
        p.wingL.rotation.z = -f * 0.55;
        p.wingR.rotation.z = f * 0.55;
        p.wingL2.rotation.z = -g * 0.6;
        p.wingR2.rotation.z = g * 0.6;
        p.body.position.y -= f * 0.06;
        p.body.rotation.x = clamp(b.vy * 0.07, -0.6, 0.5);
        p.tail.rotation.x = -f * 0.15;
        break;
      }
      case 'smelter':
        p.armL.rotation.z = -0.08;
        p.armR.rotation.z = 0.08;
        if (on('smash')) {
          const r = k < 0.55 ? 2.7 * ease(k / 0.55) : 2.7 - 2.2 * min(1, (k - 0.55) * 10);
          p.armL.rotation.x = p.armR.rotation.x = r;
          p.body.rotation.x = k > 0.55 ? -0.3 * (1 - k) * 2 : 0.12;
        }
        if (on('swipe')) {
          p.body.rotation.y = k < 0.55 ? -0.6 * ease(k / 0.55) : -0.6 + 1.6 * min(1, (k - 0.55) * 7) * (1 - max(0, k - 0.75) * 3);
          p.armR.rotation.x = 1.5 * swing;
        }
        if (on('spit')) {
          p.body.rotation.x = 0.16;
          p.armL.rotation.x = p.armR.rotation.x = -0.5;
          b.mat.uniforms.uGlowK.value = 1.6;
        } else b.mat.uniforms.uGlowK.value = 1 + sin(clock * 6) * 0.12;
        break;
      case 'magmite':
        b.roll = on('roll') ? (b.roll || 0) + d * 24 : (b.roll || 0) * (1 - min(1, d * 6));
        if (!on('roll') && b.roll > TAU) b.roll %= TAU;
        p.body.rotation.x = -b.roll;
        p.body.position.y += on('curl') ? sin(k * PI) * 0.3 : on('roll') ? 0 : abs(sin(q)) * 0.12 * a;
        if (on('dizzy')) p.body.rotation.z = sin(clock * 9) * 0.3;
        break;
      case 'hart': {
        p.neck.rotation.x = sin(clock * 1.2) * 0.03 + a * sin(q * 2) * 0.04;
        p.neck.rotation.y = b.lookY * 0.5;
        p.head.rotation.y = b.lookY * 0.3;
        if (on('gore')) {
          p.neck.rotation.x = k < 0.5 ? 0.35 * ease(k * 2) - 0.9 * ease(k * 2) : -0.55 + 1.35 * min(1, (k - 0.5) * 6) * (1 - max(0, k - 0.7) * 3);
          p.head.rotation.x = -0.5 * swing;
        }
        if (on('charge')) {
          p.neck.rotation.x = -0.85;
          p.head.rotation.x = -0.35;
        }
        if (on('paw')) {
          p.neck.rotation.x = -0.5;
          p.l0.rotation.x = 0.5 * abs(sin(act.t * 9));
          p.l0b.rotation.x = -1.2 * abs(sin(act.t * 9));
        }
        if (on('rear') || on('stamp') || on('call')) {
          const r = swing * (on('call') ? 0.3 : 0.62);
          p.body.rotation.x = r;
          p.body.position.y += r * 0.7;
          for (const l of ['l0', 'l1']) {
            p[l].rotation.x = r * 1.6 + sin(act.t * 9 + (l === 'l0' ? 0 : 2)) * 0.25 * swing;
            p[l + 'b'].rotation.x = -1.5 * swing;
            p[l].position.y += r * 1.1;
            p[l].position.z += r * 0.35;
          }
          p.neck.rotation.x = r * 0.5;
        }
        if (on('stars')) {
          p.neck.rotation.x = 0.45 * hump(k, 0.3);
          p.head.rotation.x = 0.5 * hump(k, 0.3);
        }
        if (on('stun')) {
          p.neck.rotation.x = -0.6;
          p.neck.rotation.z = sin(clock * 7) * 0.15;
        }
        break;
      }
    }
    // Where it is, how it is lit, and whether it has just been hurt
    const f = b.dead ? min(1, b.dead / 0.35) : 0;
    b.root.position.set(b.x, b.y - (b.lift || 0) + f * (b.s.fly || b.s.kin === 'air' ? -0.2 : 0.1), b.z);
    b.root.rotation.y = b.yaw;
    if (b.kind !== 'fish') b.root.rotation.z = f * (b.s.heavy ? 0.5 : 1.45) * (b.seed & 1 ? 1 : -1);
    b.root.scale.setScalar(b.size * (b.dead ? 1 : 1));
    const u = b.mat.uniforms,
      l = X.light(b.x, b.y + b.h * 0.6, b.z);
    u.uL.value.set(l[0], l[1], l[2]);
    if (b.shade || b.kind === 'hart') {
      u.uL.value.y = max(u.uL.value.y, 0.3);
      u.uL.value.z = max(u.uL.value.z, 0.6);
    }
    const white = act && !act.done && ['swell', 'crouch', 'curl', 'paw', 'slam', 'smash'].includes(act.name) ? 0.16 + 0.12 * sin(clock * 24) : 0;
    u.uFlash.value.set(1, white && !b.hurt ? 0.95 : 0.25, white && !b.hurt ? 0.8 : 0.2, b.hurt > 0 ? 0.55 : max(0, white));
    u.uFade.value = b.dead ? clamp((b.dead - 0.5) / 0.7, 0, 1) : b.fade || 0;
  }

  /* Who turns up */
  const day = () => !world.d && X.day() > 0.45,
    count = f => {
      let n = 0;
      for (const b of all) if (!b.dead && f(b)) n++;
      return n;
    },
    foes = () => count(b => b.s.kin === 'foe' && b.kind !== 'cairn'),
    shield = (x, z) => X.suns.some(s => !world.d && hypot(s[0] - x, s[2] - z) < 72);
  function place(rMin, rMax) {
    const a = R() * TAU,
      r = rMin + R() * (rMax - rMin),
      x = floor(P.x + cos(a) * r),
      z = floor(P.z + sin(a) * r);
    if (!world.ready(x, z)) return null;
    if (!world.d && R() < 0.6) return [x, world.top(x, z), z];
    const y0 = floor(P.y) + ((R() * 26) | 0) - 13;
    for (let k = 0; k < 14; k++) {
      const y = y0 - k;
      if (y < 2) break;
      if (SOLID[world.id(x, y - 1, z)] && !SOLID[world.id(x, y, z)] && !SOLID[world.id(x, y + 1, z)]) return [x, y, z];
    }
    return null;
  }
  function spawnFoe() {
    const cap = { easy: 5, normal: 8, hard: 12 }[X.diff()] * (world.d ? 1 : X.night() || P.y < SEA - 6 ? 1 : 0.5);
    if (foes() >= cap || (boss && !boss.asleep)) return;
    const p = place(17, 42);
    if (!p) return;
    const [x, y, z] = p;
    if (world.id(x, y, z) || SOLID[world.id(x, y + 1, z)] || !OPAQUE[world.id(x, y - 1, z)] || shield(x, z)) return;
    const l = world.light(x, y, z);
    if (l[1] > 6 || l[2] > 9 || (!world.d && l[0] > 7 && !X.night())) return;
    if (X.spawn && !world.d && hypot(X.spawn[0] - x, X.spawn[2] - z) < 14) return;
    const under = l[0] < 4,
      bio = world.biome(x, z);
    let kind;
    if (world.d) {
      const set = BELOW[bio] || BELOW[23];
      kind = set[(R() * set.length) | 0];
      if (kind === 'ashwing' && (world.id(x, y + 4, z) || world.id(x, y + 7, z))) kind = 'cindermaw';
      if (kind === 'smelter' && (count(b => b.kind === 'smelter') > 1 || SOLID[world.id(x, y + 2, z)])) kind = 'magmite';
    } else {
      const r = R();
      kind =
        under && y < SEA
          ? r < 0.34
            ? 'skitter'
            : r < 0.6
              ? 'lurk'
              : r < 0.78
                ? 'slinger'
                : r < 0.92
                  ? 'puffcap'
                  : 'burrower'
          : r < 0.4
            ? 'lurk'
            : r < 0.66
              ? 'slinger'
              : r < 0.8
                ? 'burrower'
                : r < 0.92
                  ? bio === 6 || bio === 9
                    ? 'puffcap'
                    : 'lurk'
                  : 'wisp';
      if (st.days < 1 && kind === 'burrower') kind = 'lurk';
    }
    if (kind === 'burrower' && !SOFTGROUND.has(world.id(x, y - 1, z))) kind = 'skitter';
    if (kind === 'wisp' && count(b => b.kind === 'wisp') > 1) return;
    const n = kind === 'skitter' || kind === 'magmite' ? 1 + ((R() * 3) | 0) : 1;
    for (let i = 0; i < n; i++)
      add(kind, x + 0.5 + (i ? R() - 0.5 : 0), y + (kind === 'ashwing' ? 4 : kind === 'wisp' ? 1.2 : 0.02), z + 0.5 + (i ? R() - 0.5 : 0), {
        fade: 1,
      });
  }
  function spawnKind() {
    // quiet company: foxes at dusk, fish in the water, skyrays over the reach
    if (world.d) return;
    const t = st.time / DAY;
    if ((t > 0.5 || t < 0.03) && count(b => b.kind === 'wickfox' && !b.tame) < 2 && R() < 0.3) {
      const p = place(18, 40);
      if ((p && world.id(p[0], p[1] - 1, p[2]) === B.turf) || (p && world.id(p[0], p[1] - 1, p[2]) === B.frost))
        add('wickfox', p[0] + 0.5, p[1] + 0.02, p[2] + 0.5, { fade: 1 });
    }
    if (count(b => b.kind === 'fish') < 9) {
      const a = R() * TAU,
        r = 6 + R() * 22,
        x = floor(P.x + cos(a) * r),
        z = floor(P.z + sin(a) * r);
      for (let y = min(SEA, floor(P.y) + 6); y > max(2, P.y - 12); y--)
        if (world.id(x, y, z) === B.water && world.id(x, y - 1, z) === B.water) {
          for (let i = 0; i < 3; i++)
            add('fish', x + 0.5 + (R() - 0.5) * 0.5, y - 0.5 + R() * 0.4, z + 0.5 + (R() - 0.5) * 0.5, { size: 0.8 + R() * 0.5 });
          break;
        }
    }
    if (world.biome(P.x, P.z) === 8 && !count(b => b.kind === 'skyray'))
      add('skyray', P.x + (R() < 0.5 ? -1 : 1) * (45 + R() * 30), 104 + R() * 8, P.z + (R() - 0.5) * 90);
  }
  // Nests in towers and dens keep sending skitters until somebody breaks them
  function nests(d) {
    softT -= d;
    if (softT > 0) return;
    softT = 2.5;
    const px = floor(P.x),
      py = floor(P.y),
      pz = floor(P.z);
    if (count(b => b.nest) > 3 || X.build) return;
    for (let y = -4; y < 8; y++)
      for (let x = -9; x < 10; x++)
        for (let z = -9; z < 10; z++)
          if (world.id(px + x, py + y, pz + z) === B.nest) {
            if (R() < 0.55) {
              for (let i = 0; i < 8; i++) {
                const X1 = px + x + ((R() * 5) | 0) - 2,
                  Z1 = pz + z + ((R() * 5) | 0) - 2,
                  Y1 = py + y;
                if (!world.id(X1, Y1, Z1) && SOLID[world.id(X1, Y1 - 1, Z1)] && world.light(X1, Y1, Z1)[1] < 10) {
                  puff(add('skitter', X1 + 0.5, Y1 + 0.02, Z1 + 0.5, { nest: 1, fade: 1 }), 14, [0.5, 0.3, 0.9], 0.25, 2);
                  return;
                }
              }
            }
            return;
          }
  }
  const meet = b => {
    if (!did['met-' + b.kind]) {
      did['met-' + b.kind] = 1;
      if (!X.build) X.say(`New in your journal: ${b.s.name}`);
    }
  };

  function update(d) {
    clock += d;
    if (pets.length && world.ready(P.x, P.z)) {
      for (const r of pets) add(r.k, P.x + (R() - 0.5) * 2, P.y + 0.3, P.z + (R() - 0.5) * 2, { hp: r.hp, tame: 1 });
      pets = [];
    }
    pathT -= d;
    if (pathT < 0) {
      pathT = 0.45;
      if (all.some(b => b.angry > 0 || b.tame || b.kind === 'wickfox')) flood();
    }
    spawnT -= d;
    if (spawnT < 0) {
      spawnT = X.build ? 3 : world.d || X.night() ? 1.1 : 2;
      if (!X.build) for (let i = 0; i < 3; i++) spawnFoe();
      if (R() < 0.5) spawnKind();
    }
    if (!X.build) nests(d);
    noise = noise && (noise.t -= d) > 0 ? noise : null;
    for (const b of [...all]) {
      if (b.gone) continue;
      const far = flat(b, P);
      if (!world.ready(b.x, b.z)) {
        if (b.kind === 'skyray') {
          if (far > 150) remove(b);
        } else if (lasting(b)) stash(b);
        else if (b.kind !== 'hart') remove(b);
        else if (far > 90) remove(b);
        if (b.kind !== 'skyray') continue;
      }
      if (b.dead) {
        b.dead += d;
        b.vx *= 0.9;
        b.vz *= 0.9;
        if (!b.s.fly || !b.ground) {
          b.vy -= 20 * d;
          world.move(b, b.vx * d, b.vy * d, b.vz * d, 0);
          if (b.ground) b.vy = 0;
        }
        b.hurt = b.dead < 0.3 ? 0.1 : 0;
        if (b.dead > 0.5 && R() < d * 40)
          dust.add({
            x: b.x + (R() - 0.5) * b.w * 2,
            y: b.y + R() * b.h * 0.6,
            z: b.z + (R() - 0.5) * b.w * 2,
            vy: 0.8,
            s: 0.09,
            life: 1,
            ...(b.s.kin === 'foe' || b.s.kin === 'boss' ? { r: 0.55, G: 0.35, b: 0.9 } : { r: 1, G: 0.95, b: 0.85 }),
            a: 0.7,
          });
        pose(b, d);
        if (b.dead > (b.kind === 'hart' ? 3 : 1.25)) remove(b);
        continue;
      }
      if (
        (b.s.kin === 'foe' && b.kind !== 'cairn' && far > 58) ||
        (b.kind === 'fish' && far > 40) ||
        (b.kind === 'wickfox' && !b.tame && (far > 60 || (day() && far > 20 && st.time < DAY * 0.4 && st.time > DAY * 0.06))) ||
        (b.kind === 'wisp' && (far > 60 || (day() && !b.under && far > 16)))
      ) {
        remove(b);
        continue;
      }
      b.rest -= d;
      b.hurt = max(0, b.hurt - d);
      if (b.fade > 0 && b.kind !== 'hart') b.fade = max(0, b.fade - d * 1.4);
      if (far < 80) {
        if (!(b.knock > 0) || b.s.fly) MIND[b.kind](b, d);
        if (b.gone) continue;
        physics(b, d);
        if (b.gone) continue;
        if (b.fire > 0) {
          b.fire -= d;
          harm(b, d * 1.8, true);
          if (R() < d * 18) spark(b.x, b.y + b.h * R(), b.z, [1, 0.6, 0.2], 1.5);
          if (b.wet) b.fire = 0;
        }
        if (b.s.day && day() && !b.shade) {
          const l = world.light(b.x, b.y + b.h, b.z);
          if (l[0] > 12) {
            b.sun = (b.sun || 0) + d;
            b.fade = clamp(b.sun / 3.5, 0, 0.97);
            if (R() < d * 24)
              dust.add({
                x: b.x + (R() - 0.5) * 0.6,
                y: b.y + R() * b.h,
                z: b.z + (R() - 0.5) * 0.6,
                vy: 1,
                s: 0.08,
                life: 0.9,
                r: 0.6,
                G: 0.4,
                b: 0.95,
                a: 0.7,
              });
            if (b.sun > 3.5) {
              remove(b);
              continue;
            }
          }
        }
        if (far < 10 && !b.under && !b.asleep && (meetT -= d) < 0) {
          meetT = 0.5;
          if (world.sees({ x: P.x, y: P.y + 1.6, z: P.z }, { x: b.x, y: b.y + b.h * 0.6, z: b.z })) meet(b);
        }
      }
      for (const o of all)
        if (o !== b && !o.dead && !b.under && !o.under && o.s.kin !== 'air' && b.s.kin !== 'air' && b.s.kin !== 'boss') {
          const dx = b.x - o.x,
            dz = b.z - o.z,
            m = b.w + o.w;
          if (abs(dx) < m && abs(dz) < m && abs(b.y - o.y) < 1) {
            const l = hypot(dx, dz) || 0.01;
            b.vx += (dx / l) * d * 9;
            b.vz += (dz / l) * d * 9;
          }
        }
      if (!b.under && b.s.kin !== 'air' && !b.s.fly && !st.dead && far < b.w + 0.34 && P.y < b.y + b.h && P.y + P.h > b.y) {
        const l = far || 0.01;
        if (b.s.heavy) {
          P.vx += ((P.x - b.x) / l) * d * 40;
          P.vz += ((P.z - b.z) / l) * d * 40;
        } else {
          b.vx += ((b.x - P.x) / l) * d * 26;
          b.vz += ((b.z - P.z) / l) * d * 26;
        }
      }
      if (far < 90) pose(b, d);
    }
    for (let i = clouds.length - 1; i >= 0; i--) {
      const c = clouds[i];
      c.t -= d;
      c.r = min(2.9, c.r + d * 2.4);
      c.hit -= d;
      for (let k = 0; k < 2; k++) {
        const a = R() * TAU,
          e = sqrt(R()) * c.r;
        dust.add({
          x: c.x + cos(a) * e,
          y: c.y + (R() - 0.4) * 1.3,
          z: c.z + sin(a) * e,
          vx: (R() - 0.5) * 0.4,
          vy: 0.15,
          vz: (R() - 0.5) * 0.4,
          s: 0.3 + R() * 0.35,
          life: 1,
          r: 0.85,
          G: 0.6,
          b: 0.9,
          a: 0.28 * min(1, c.t),
        });
      }
      if (c.hit < 0 && hypot(P.x - c.x, P.z - c.z) < c.r && abs(P.y + 0.9 - c.y) < 1.9) {
        c.hit = 0.9;
        X.hurt(KINDS.puffcap.hit * X.harsh(), 'cloud of spores', null, true);
        X.sfx('cough');
      }
      if (c.t < 0) clouds.splice(i, 1);
    }
  }

  /* What the rest of the game asks for */
  const box = b => {
    const h = b.kind === 'burrower' ? b.h * (b.sink ?? 1) : b.h;
    return [b.x - b.w - 0.08, b.y - 0.05, b.z - b.w - 0.08, b.x + b.w + 0.08, b.y + h + 0.1, b.z + b.w + 0.08];
  };
  const api = {
    list: all,
    book: BOOK,
    KINDS,
    add,
    get boss() {
      return boss && !boss.asleep && !boss.dead ? boss : null;
    },
    settle,
    leave,
    update,
    hit,
    summon,
    // The first creature a line meets
    ray(o, v, n) {
      let best = null;
      for (const b of all) {
        if (b.dead || b.kind === 'skyray' || b.under || abs(b.x - o.x) > n + 2 || abs(b.z - o.z) > n + 2) continue;
        const q = box(b),
          p = [o.x, o.y, o.z],
          u = [v.x, v.y, v.z];
        let a = 0,
          e = n;
        for (let k = 0; k < 3; k++) {
          if (abs(u[k]) < 1e-8) {
            if (p[k] < q[k] || p[k] > q[k + 3]) a = 1e9;
            continue;
          }
          let g = (q[k] - p[k]) / u[k],
            h = (q[k + 3] - p[k]) / u[k];
          if (g > h) [g, h] = [h, g];
          a = max(a, g);
          e = min(e, h);
        }
        if (a <= e && (!best || a < best.t)) best = { b, t: a };
      }
      return best;
    },
    at: (x, y, z) =>
      all.some(b => !b.dead && !b.under && b.x + b.w > x && b.x - b.w < x + 1 && b.z + b.w > z && b.z - b.w < z + 1 && b.y + b.h > y && b.y < y + 1),
    heard(x, y, z) {
      noise = { x, y, z, t: 1.5 };
    },
    danger: r => all.some(b => !b.dead && (b.s.kin === 'foe' || b.s.kin === 'boss') && b.angry > 0 && !b.asleep && near(b, P) < r),
    blast(x, y, z, r, n) {
      for (const b of [...all]) {
        const e = hypot(b.x - x, b.y + b.h / 2 - y, b.z - z);
        if (e < r && !b.dead && b.kind !== 'folk' && !b.tame)
          hit(b, (1 - e / r) * n, { x: (b.x - x) / (e || 1), z: (b.z - z) / (e || 1) }, 'boom', { push: 1.6 });
      }
    },
    kindled() {
      X.sfx('spark');
      if (boss) X.say(`${['No', 'One', 'Two', 'Three', 'Four'][lit()]} burning`);
    },
    // One word for what a right click on this creature would do
    verb(b, o) {
      if (b.kind === 'folk') return 'Trade';
      if (b.kind === 'wickfox')
        return b.tame ? (o?.i === B.berry && b.hp < b.max ? 'Feed' : b.sit ? 'Come along' : 'Stay here') : o?.i === B.berry ? 'Offer berries' : '';
      if (b.kind === 'tuftle' && o?.i === B.shears && !b.shorn && b.size === 1) return 'Shear';
      if (o && b.s.eats?.some(k => B[k] === o.i) && b.size === 1 && !b.fed && !b.wait) return 'Feed';
      return '';
    },
    use(b, o) {
      if (b.kind === 'folk') {
        X.ui.trade(b);
        return true;
      }
      if (b.kind === 'wickfox') {
        if (b.tame) {
          if (o?.i === B.berry && b.hp < b.max) {
            X.eatOne();
            b.hp = min(b.max, b.hp + 8);
            X.sfx('chew');
          } else {
            b.sit = !b.sit;
            X.tunes.voice('wickfox', 'glad', b);
            X.say(b.sit ? 'It will wait here' : 'It’s coming with you');
          }
          return true;
        }
        if (o?.i !== B.berry) return false;
        X.eatOne();
        X.sfx('chew');
        if (R() < 0.4) {
          b.tame = 1;
          b.flee = 0;
          b.hp = b.max;
          b.parts.bell.visible = true;
          X.done('friend');
          X.say('A wickfox is your friend now. Right click to make it wait', 5);
          X.tunes.voice('wickfox', 'glad', b);
          for (let i = 0; i < 30; i++) spark(b.x, b.y + 0.5, b.z, [1, 0.8, 0.35], 4);
        } else {
          X.tunes.voice('wickfox', 'idle', b);
          for (let i = 0; i < 5; i++) spark(b.x, b.y + 0.6, b.z, [1, 0.8, 0.5], 2);
        }
        return true;
      }
      if (b.kind === 'tuftle' && o?.i === B.shears && !b.shorn && b.size === 1) {
        b.shorn = 1;
        b.parts.fluff.visible = false;
        X.spill(b.x, b.y + 0.7, b.z, { i: B.fluff, n: 2 + ((R() * 3) | 0) });
        X.wear(o);
        X.sfx('snip');
        return true;
      }
      if (o && b.s.eats?.some(k => B[k] === o.i) && b.size === 1 && !b.fed && !b.wait) {
        X.eatOne();
        b.fed = 40;
        b.hp = b.max;
        X.sfx('chew');
        X.tunes.voice(b.kind, 'glad', b);
        for (let i = 0; i < 6; i++) spark(b.x, b.y + b.h, b.z, [1, 0.85, 0.4], 2);
        return true;
      }
      return false;
    },
    morning() {
      for (const b of [...all]) {
        if (b.shorn) {
          b.shorn = 0;
          if (b.parts.fluff) b.parts.fluff.visible = true;
        }
        if (b.s.day && !b.shade) remove(b);
      }
      for (const l of away.values()) for (const r of l) delete r.shorn;
    },
    calm() {
      for (const b of all) {
        b.angry = 0;
        b.act = null;
      }
      if (boss) {
        boss.asleep = true;
        boss.hp = boss.max;
      }
    },
    dawn(x, z) {
      for (const b of [...all]) if (b.s.kin === 'foe' && near(b, { x, y: b.y, z }) < 80) fall(b);
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1,
          X1 = x + cos(a) * 7,
          Z1 = z + sin(a) * 7;
        add('wickfox', X1, world.top(X1, Z1) + 0.05, Z1, { fade: 1 });
      }
    },
    save() {
      const out = all.filter(lasting).map(record);
      for (const l of away.values()) out.push(...l);
      out.push(...pets);
      return out.sort((a, b) => (b.tame || 0) - (a.tame || 0)).slice(0, 500);
    },
    pics: {},
    portrait(kind) {
      if (!this.pics[kind]) {
        const m = makeBody(kind === 'folk' ? 'folk-farmer' : kind, look);
        if (m.parts.bell) m.parts.bell.visible = false;
        m.mat.uniforms.uL.value.set(1, 0, 0);
        this.pics[kind] = portrait(look, m.root).toDataURL();
        m.mat.dispose();
      }
      return this.pics[kind];
    },
    end() {
      for (const b of [...all]) remove(b);
      forgetBodies();
    },
  };
  return api;
}
