// Duskdelve: an original block survival game. Gather by day, light the dark, dig for metal, and find what waits in the
// world underneath. This file is you: moving, digging, placing, eating, fighting, the display and saving.
import * as THREE from 'three';
import * as Th from './things.js';
import { openLand, makeWorld, FLAT } from './world.js';
import { makeLook, makeDust } from './look.js';
import { makeIcons, itemShape, Clay, shade, forget } from './model.js';
import { makeBeasts } from './beasts.js';
import { makePanels, GOALS, forTouch } from './panels.js';
import { makeTunes } from './tunes.js';
import { wet } from './mesh.js';
import { BIOMES } from './land.js';
const {
  C,
  Y,
  SEA,
  DAY,
  S,
  ID: B,
  KEY,
  INFO,
  SHAPE,
  SOLID,
  OPAQUE,
  HARD,
  TOOL,
  NEED,
  DROP,
  SOUND,
  WARM,
  COOL,
  LAYER,
  CROPS,
  SOWN,
  SMELT,
  FUEL,
  SPEED,
  HIT,
  GUARD,
  PAINTED,
  isTool,
  tierOf,
  kindOf,
  isSuit,
  suitOf,
  slotOf,
  lifeOf,
  maxOf,
  nameOf,
  isDoor,
  isGate,
  isStair,
  isSlab,
  isFence,
  FACED,
} = Th;
const { floor, min, max, abs, sin, cos, hypot, PI } = Math,
  R = Math.random,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t,
  W2 = 960,
  H2 = 540;
const toText = a => {
    const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    let s = '';
    for (let i = 0; i < u.length; i += 8000) s += String.fromCharCode(...u.subarray(i, i + 8000));
    return btoa(s);
  },
  fromText = t => {
    const s = atob(t),
      u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return new Uint16Array(u.buffer);
  };

// Called while the "Loading" card is up. Paints the textures, starts the land builder and hands back the game.
export async function ready(data, q) {
  const edits = new Map(),
    list = [];
  for (const k in data.edits || {}) {
    const a = fromText(data.edits[k]),
      m = new Map();
    for (let i = 0; i < a.length; i += 2) m.set(a[i], a[i + 1]);
    edits.set(k, m);
    list.push([...k.split(',').map(Number), [...m].flat()]);
  }
  const fx = q.fx,
    forge = await openLand({ seed: data.seed, edits: list, size: fx ? 128 : 64, rich: fx > 1 ? 2 : fx, find: !data.pos });
  return (cv, now, o) => game(cv, now, o, forge, edits);
}

function game(cv, q, { data, opt, panel, touch }, forge, edits) {
  const fx = q.fx,
    far = [4, 6, 8, 10][fx] - (touch ? 1 : 0),
    look = makeLook(cv, fx, forge.px, fx ? 128 : 64, far * C),
    { cam, U, groups } = look,
    dust = makeDust(look, [220, 450, 700, 1000][fx]),
    world = makeWorld({ forge, look, far, dim: data.dim || 0, edits }),
    icons = makeIcons(look, forge.local, { SIZE: 96 }),
    L = world.L,
    build = data.mode === 'build',
    HARSH = { easy: 0.6, normal: 1, hard: 1.45 };
  const diff = () => opt.diff || 'normal',
    at0 = data.pos || forge.at || [0.5, 90, 0.5],
    P = {
      x: at0[0],
      y: at0[1],
      z: at0[2],
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: data.yaw || 0,
      pitch: 0,
      w: 0.3,
      h: 1.75,
      ground: false,
      high: at0[1],
      lift: 0,
      eye: 1.6,
    };
  const st = {
    hp: data.hp ?? 20,
    food: data.food ?? 20,
    full: data.full ?? 4,
    air: 12,
    time: data.time ?? DAY * 0.06,
    days: data.days || 0,
    rain: data.rain || 0,
    wetT: data.wetT ?? 260 + R() * 300,
    buffs: data.buffs || {},
    fire: 0,
    sel: data.sel || 0,
    fly: build && !!data.fly,
    starT: data.starT ?? 2 + R() * 2,
    star: data.star || null,
    deals: data.deals || {},
    hart: data.hart || null,
    dead: false,
  };
  const inv = Array.from({ length: 36 }, (_, i) => data.inv?.[i] || null),
    gear = Array.from({ length: 5 }, (_, i) => data.gear?.[i] || null),
    tiles = new Map(Object.entries(data.tiles || {})),
    did = { ...data.did },
    found = new Set(data.found || []),
    been = new Set(data.been || []),
    gates = data.gates || [],
    suns = data.suns || [];
  let spawn = data.spawn || null,
    pack = data.pack || null,
    home = data.home || [...at0];
  let placed = !!data.pos,
    dead = false,
    sleep = 0,
    aim = null,
    foe = null,
    dig = null,
    digT = 0,
    useT = 0,
    chew = 0,
    draw = 0,
    swing = 0,
    hurtT = 0,
    shake = 0,
    tip = '',
    tipT = 0,
    sayQ = [],
    hint = '',
    place = '',
    placeT = 0,
    clock = 0,
    step = 0,
    bob = 0,
    tick = 0,
    ride = null,
    line = null,
    gateT = 0,
    coolT = 0,
    blocking = false,
    flash = 0,
    over = null,
    jumpT = 0,
    was = {},
    cave = 0,
    ended = false;
  const lamp = { v: 0 },
    drops = [],
    falls = [],
    shots = [],
    kegs = [],
    boats = (data.boats || []).map(b => ({ ...b })),
    hand = makeHand();

  /* Sound, creatures and windows get a small toolbox instead of the whole game */
  const X = {
    P,
    st,
    inv,
    gear,
    tiles,
    did,
    found,
    been,
    gates,
    suns,
    world,
    look,
    dust,
    icons,
    L,
    build,
    opt,
    touch,
    diff,
    harsh: () => HARSH[diff()],
    drops,
    shots,
    boats,
    get dim() {
      return world.d;
    },
    get pack() {
      return pack;
    },
    get spawn() {
      return spawn;
    },
    get home() {
      return home;
    },
    light: lightAt,
    give,
    take,
    count,
    spill,
    say,
    done,
    hurt,
    heal,
    wear,
    panel,
    close: () => G.closePanel(),
    sfx: n => tunes.sfx(n),
    night,
    dayT,
    day: () => clamp(sin(dayT() * PI * 2) * 4 + 0.5, 0, 1),
    shoot,
    boom,
    shakeIt: v => {
      shake = max(shake, v);
    },
    stations,
    craft,
    loot,
    tile,
    held: () => inv[st.sel],
    eatOne: () => useUp(),
    glow: () => lamp.v,
    layer: v => {
      const i = v & 1023;
      return LAYER[i * 3 + (i === B.turf || i === B.frost ? 2 : 0)];
    },
    lightOn: (x, y, z, n) => lightOn(x, y, z, n),
    chill: () => coolT,
    flash: v => {
      flash = v;
    },
    revive,
    near: (x, z) => hypot(x - P.x, z - P.z),
  };
  const tunes = makeTunes(X),
    beasts = makeBeasts(X, data.kept || []),
    ui = makePanels(X);
  Object.assign(X, { beasts, tunes, ui });
  world.fans.chunk = c => {
    const k = `${c.cx},${c.cz},${c.d}`,
      first = !been.has(k);
    been.add(k);
    beasts.settle(c, first);
  };
  world.fans.drop = (x, y, z, v) => shed(x, y, z, v, null);
  world.fans.fall = (x, y, z, v) => {
    const m = look.loose(forge.local.single(v));
    m.position.set(x + 0.5, y + 0.5, z + 0.5);
    groups.loose.add(m);
    falls.push({ x: x + 0.5, y, z: z + 0.5, vy: 0, v, m });
  };
  world.fans.fizz = (x, y, z) => {
    tunes.sfx('fizz');
    for (let i = 0; i < 12; i++) dust.add({ x: x + R(), y: y + 1, z: z + R(), vy: 1 + R(), s: 0.2, life: 1, r: 0.8, G: 0.85, b: 0.9, a: 0.4 });
  };
  world.fans.changed = (x, y, z, v, old) => {
    const a = old & 1023,
      b = v & 1023;
    if ((a === B.crate || a === B.kiln) && a !== b) {
      const k = tk(x, y, z),
        t = tiles.get(k);
      if (t) {
        for (const o of t.items || [t.in, t.fuel, t.out]) if (o) spill(x + 0.5, y + 0.5, z + 0.5, o);
        tiles.delete(k);
      }
    }
    if (a === B.gatelight && b !== a) {
      const i = gates.findIndex(g => g[0] === world.d && g[1] === x && g[3] === z);
      if (i >= 0) gates.splice(i, 1);
    }
  };
  function tk(x, y, z) {
    return `${world.d},${x},${y},${z}`;
  }

  /* Time and light */
  function dayT() {
    const t = st.time / DAY;
    return t < 0.6 ? (t / 0.6) * 0.5 : 0.5 + ((t - 0.6) / 0.4) * 0.5;
  } // days are longer than nights
  function night() {
    return world.d ? false : st.time > DAY * 0.61 && st.time < DAY * 0.985;
  }
  function lightAt(x, y, z) {
    const l = world.light(x, y, z);
    return [l[0] / 15, l[1] / 15, l[2] / 15];
  }

  /* The bag. A stack is { i: what, n: how many, w: wear, g: gem, c: colour }. */
  const same = (a, b) => a && b && a.i === b.i && (a.c || 0) === (b.c || 0) && !INFO[a.i]?.life;
  function give(o, quiet) {
    let n = o.n || 1;
    const M = maxOf(o.i);
    if (!found.has(o.i)) {
      found.add(o.i);
      if (!quiet && !build) tunes.sfx('new');
    }
    for (const s of inv)
      if (n && same(s, o) && s.n < M) {
        const k = min(n, M - s.n);
        s.n += k;
        n -= k;
      }
    for (let k = 0; k < 36 && n; k++)
      if (!inv[k]) {
        const m = min(n, M);
        inv[k] = { ...o, n: m };
        n -= m;
      }
    milestone(o.i);
    return n;
  }
  const isIn = (o, k) => (typeof k === 'string' ? Th.FAMILY[k].includes(o.i) : o.i === k);
  function count(k, from = inv) {
    let n = 0;
    for (const o of from) if (o && isIn(o, k)) n += o.n;
    return n;
  }
  function take(k, n, from = inv) {
    for (let i = from.length - 1; i >= 0 && n > 0; i--) {
      const o = from[i];
      if (o && isIn(o, k)) {
        const m = min(n, o.n);
        o.n -= m;
        n -= m;
        if (!o.n) from[i] = null;
      }
    }
  }
  // Things that lay in the crafting grid when the world was saved: back in the bag, or at your feet if it is full
  let owed = data.laid || [];
  const useUp = (n = 1) => {
    const o = inv[st.sel];
    if (!o || build) return;
    o.n -= n;
    if (o.n <= 0) inv[st.sel] = null;
  };
  function wear(o, n = 1, slot) {
    if (!o || build || !INFO[o.i]?.life) return;
    o.w = (o.w || 0) + n;
    if (o.w >= lifeOf(o)) {
      tunes.sfx('snap');
      say(`Your ${nameOf(o).toLowerCase()} broke`);
      if (slot !== undefined) gear[slot] = null;
      else inv[inv.indexOf(o)] = null;
    }
  }
  function spill(x, y, z, o, v) {
    if (!o || !o.i) return;
    for (const q of drops)
      if (same(q.o, o) && hypot(q.x - x, q.y - y, q.z - z) < 0.9 && q.o.n + o.n <= maxOf(o.i)) {
        q.o.n += o.n;
        return;
      }
    const m = body3(o);
    m.position.set(x, y, z);
    drops.push({
      x,
      y,
      z,
      w: 0.12,
      h: 0.24,
      vx: v ? v[0] : (R() - 0.5) * 2,
      vy: v ? v[1] : 2.4,
      vz: v ? v[2] : (R() - 0.5) * 2,
      o: { ...o },
      m,
      t: 0,
      wait: v ? 1 : 0.35,
      a: R() * 6,
    });
    if (drops.length > 160) {
      const d = drops.shift();
      d.m.userData.free();
    }
  }
  function body3(o) {
    let g;
    if (o.i < 500) {
      g = look.loose(forge.local.single(o.i | ((o.c || 0) << 10)));
      g.scale.setScalar(SHAPE[o.i] === S.cube || SHAPE[o.i] === S.leaf ? 0.3 : 0.42);
      groups.loose.add(g);
    } else {
      const k = look.skin({ double: 1 }),
        m = new THREE.Mesh(itemShape(o.i), k);
      g = new THREE.Group();
      g.add(m);
      g.userData.L = k.uniforms.uL.value;
      g.scale.setScalar(0.5);
      g.userData.free = () => {
        k.dispose();
        g.removeFromParent();
      };
      groups.life.add(g);
    }
    return g;
  }
  const HINTS = {
    [B.branch]: 'wood',
    [B.flint]: 'wood',
    [B.copper]: 'copper',
    [B.star]: 'star',
    [B.ember]: 'ember',
    [B.roast]: 'cook',
    [B.grilled]: 'cook',
    [B.bread]: 'cook',
    [B.baked]: 'cook',
    [B.kiln]: 'kiln',
    [B.bench]: 'bench',
    [B.torch]: 'torch',
  };
  function milestone(i) {
    if (HINTS[i]) done(HINTS[i]);
    if (isTool(i)) {
      const t = tierOf(i);
      if (t === 0) done('tool');
      if (t === 2) done('iron');
      if (t >= 3) done('sky');
    }
    if (i >= 552 && i < 558) done('cook');
  }
  function done(k) {
    if (did[k] || build) return;
    const g = GOALS.find(g => g[0] === k);
    if (!g) return;
    did[k] = 1;
    tunes.sfx('goal');
    say(`Done: ${g[1]}`, 4);
  }
  function say(t, s = 3) {
    if (sayQ.some(q => q[0] === t)) return;
    sayQ.push([t, s]);
    if (sayQ.length > 3) sayQ.shift();
  }

  /* Health and trouble */
  function guard() {
    let g = 0;
    for (let k = 0; k < 4; k++) {
      const o = gear[k];
      if (o) g += GUARD[suitOf(o.i)][k] * (o.g === B.topaz ? 1.4 : 1);
    }
    return min(20, g);
  }
  function hurt(n, why, from, soft) {
    if (build || dead || sleep || (hurtT > 0 && !soft)) return false;
    if (why !== 'hunger' && why !== 'drown') {
      if (blocking && from && (from.x - P.x) * -sin(P.yaw) + (from.z - P.z) * -cos(P.yaw) > 0) {
        tunes.sfx('block');
        const b = gear[4]?.i === B.buckler ? gear[4] : inv[st.sel];
        wear(b, 1, b === gear[4] ? 4 : undefined);
        n *= 0.15;
      }
      n *= 1 - guard() * 0.04;
      if (from) for (let k = 0; k < 4; k++) if (gear[k]) wear(gear[k], 1, k);
      if (st.buffs.tough) n *= 0.6;
    }
    if (n < 0.05) return false;
    st.hp -= n;
    hurtT = soft ? 0 : 0.45;
    flash = max(flash, min(0.7, 0.25 + n * 0.06));
    shake = max(shake, min(0.5, n * 0.06));
    if (!soft) tunes.sfx('hurt');
    if (from) {
      const d = hypot(from.x - P.x, from.z - P.z) || 1,
        k = 5.5 * (from.push || 1);
      P.vx += ((P.x - from.x) / d) * k;
      P.vz += ((P.z - from.z) / d) * k;
      if (P.ground) P.vy = 4.2;
    }
    if (st.hp <= 0) die(why);
    return true;
  }
  // Fire and hunger wear you down in tiny slices. They add up here and land one point at a time.
  const ache = {};
  function nag(n, why) {
    ache[why] = (ache[why] || 0) + n;
    if (ache[why] < 1) return;
    ache[why] = 0;
    if (hurt(1, why, null, true)) tunes.sfx('hurt');
  }
  function heal(n) {
    if (!dead) st.hp = min(20, st.hp + n);
  }
  const WHY = {
    fall: 'You fell too far.',
    drown: 'You ran out of air.',
    hunger: 'You starved.',
    magma: 'You swam in magma.',
    fire: 'You burned.',
    boom: 'You stood too close to a blast.',
    thorn: 'You hugged a thornbarrel.',
    crush: 'You were buried.',
  };
  function die(why) {
    dead = st.dead = true;
    st.hp = 0;
    ride = null;
    line = null;
    tunes.sfx('die');
    const items = [...inv, ...gear].filter(Boolean);
    if (items.length) {
      pack = { d: world.d, x: P.x, y: max(2, P.y), z: P.z, items, day: st.days };
      inv.fill(null);
      gear.fill(null);
    }
    beasts.calm();
    ui.dead(WHY[why] || (why ? `${/^[AEIOU]/i.test(why) ? 'An' : 'A'} ${why} got you.` : 'Everything went dark.'), !!items.length);
  }
  // Where to stand in a new world, or when you come back without a bed: the nearest ground with room above it.
  // Not simply the highest block, because that can be the top of a giant tree
  function footing(x, z) {
    x = floor(x);
    z = floor(z);
    let best = null,
      near = 14;
    for (let i = -13; i <= 13; i++)
      for (let k = -13; k <= 13; k++) {
        const X1 = x + i,
          Z1 = z + k,
          far = hypot(i, k);
        if (far >= near || !world.chunk(X1 >> 4, Z1 >> 4)) continue;
        const y = L.surface(X1, Z1) + 1,
          feet = world.id(X1, y, Z1);
        if (!SOLID[world.id(X1, y - 1, Z1)] || SOLID[feet] || wet(feet) || SOLID[world.id(X1, y + 1, Z1)]) continue;
        near = far;
        best = [X1 + 0.5, y + 0.02, Z1 + 0.5];
      }
    return best || [x + 0.5, world.top(x + 0.5, z + 0.5) + 0.05, z + 0.5];
  }
  function revive() {
    dead = st.dead = false;
    const s = spawn;
    if (world.d) {
      world.go(0);
      beasts.leave();
      for (const o of drops) o.m.userData.free();
      drops.length = 0;
    }
    const p = s || home;
    Object.assign(P, { x: p[0], y: p[1], z: p[2], vx: 0, vy: 0, vz: 0, high: p[1] });
    placed = !!s;
    Object.assign(st, { hp: 20, food: 14, full: 3, air: 12, fire: 0, buffs: {} });
    hurtT = 2;
  }

  /* Things you can carry in your hand, and your hand */
  function makeHand() {
    const sc = new THREE.Scene(),
      hc = new THREE.PerspectiveCamera(58, 16 / 9, 0.02, 12),
      root = new THREE.Group(),
      arm = new THREE.Group(),
      grip = new THREE.Group(),
      skin = look.skin(),
      item = look.skin({ double: 1 }),
      c = new Clay();
    sc.add(root);
    root.add(arm, grip);
    hc.rotation.order = 'YXZ';
    const cuff = new THREE.Mesh(sleeve(c).geo(), skin),
      fist = new THREE.Mesh(glove(new Clay()).geo(), skin);
    fist.rotation.order = 'ZYX';
    arm.add(cuff, fist);
    let what = -1,
      block = null,
      m = null;
    return {
      sc,
      cam: hc,
      set(o) {
        const k = o ? o.i * 16 + (o.c || 0) : 0;
        if (k === what) return;
        what = k;
        block?.userData.free();
        block = null;
        if (m) grip.remove(m);
        m = null;
        const rod = o && (isTool(o.i) || [B.bow, B.rod, B.torch, B.ladder, B.arrow, B.branch].includes(o.i));
        fist.rotation.set(rod ? 0.25 : -0.1, 0, rod ? -1.35 : -0.35);
        fist.position.set(0, 0, 0);
        if (!o) return;
        if (o.i < 500) {
          block = look.loose(forge.local.single(o.i | ((o.c || 0) << 10)));
          const full = SHAPE[o.i] === S.cube || SHAPE[o.i] === S.leaf;
          block.scale.setScalar(full ? 0.22 : 0.25);
          block.position.set(-0.02, full ? 0.07 : 0.03, -0.09);
          block.rotation.y = 0.6;
          grip.add(block);
        } else {
          m = new THREE.Mesh(itemShape(o.i), item);
          const t = isTool(o.i),
            k = kindOf(o.i);
          m.scale.setScalar(t ? 0.58 : 0.27);
          m.position.set(0, t ? 0.15 : 0.07, t ? -0.03 : -0.05);
          if (t) m.rotation.set(-0.35, PI / 2 + (k === 3 ? 0 : 0.1), 0.12);
          else m.rotation.set(0, 0.5, 0);
          if (o.i === B.bow || o.i === B.rod) {
            m.scale.setScalar(0.62);
            m.rotation.set(0, o.i === B.bow ? 1.35 : 1.9, o.i === B.rod ? 0.2 : 0);
            m.position.y = 0.1;
          }
          if (o.i === B.buckler) (m.rotation.set(0, 0.2, 0), m.scale.setScalar(0.6));
          grip.add(m);
        }
      },
      tick(l, d) {
        skin.uniforms.uL.value.set(...l);
        item.uniforms.uL.value.set(...l);
        block?.userData.L.set(...l);
        root.position.copy(cam.position);
        root.quaternion.copy(cam.quaternion);
        hc.position.copy(cam.position);
        hc.quaternion.copy(cam.quaternion);
        const s = swing > 0 ? sin((1 - swing) * PI) : 0,
          s2 = swing > 0 ? sin(Math.sqrt(1 - swing) * PI) : 0,
          b = sin(bob * 1) * 0.012,
          b2 = abs(cos(bob)) * 0.014,
          e = chew > 0 ? min(1, chew * 4) : 0,
          dw = draw > 0 ? min(1, draw) : 0,
          bl = blocking ? 1 : 0;
        arm.position.set(
          0.4 - s2 * 0.16 - e * 0.2 - bl * 0.2 - dw * 0.2 + b,
          -0.27 - b2 + s * 0.05 + e * 0.08 + bl * 0.06,
          -0.62 - s * 0.14 + dw * 0.08,
        );
        arm.rotation.set(-0.12 - s * 0.85 - e * 0.2, 0.22 + s2 * 0.35 + bl * 0.3, s * 0.25);
        grip.position.copy(arm.position);
        grip.position.y += 0.015;
        grip.rotation.set(-s * 1.15 + (e ? sin(chew * 26) * 0.09 : 0) - dw * 0.1, 0.1 + s2 * 0.4, s * 0.2);
        hc.updateMatrixWorld();
      },
      end() {
        block?.userData.free();
        skin.dispose();
        item.dispose();
        cuff.geometry.dispose();
        fist.geometry.dispose();
      },
    };
  }
  // A coat sleeve with a brass cuff
  function sleeve(c) {
    c.tube(
      [
        [0.12, -0.4, 0.5, 0.11],
        [0.06, -0.2, 0.28, 0.092],
        [0, -0.03, 0.1, 0.068],
      ],
      shade('#36787a', '#183844'),
    );
    c.tube(
      [
        [0.013, -0.065, 0.143, 0.079],
        [0.004, -0.04, 0.116, 0.076],
      ],
      '#b98a3c',
      { k: 1 },
    );
    return c;
  }
  // A work glove, closed round whatever it is holding: palm down, fingers in front, thumb to the left
  function glove(c) {
    const leather = shade('#8d5a36', '#3f2519'),
      seam = '#5d3622';
    c.block(0, 0, 0.02, 0.14, 0.088, 0.15, leather, { r: 0.042 });
    for (let i = 0; i < 4; i++) {
      const x = -0.051 + i * 0.034,
        k = i === 0 || i === 3 ? 0.93 : 1;
      c.tube(
        [
          [x, 0.024, -0.03, 0.0205],
          [x, 0.026, -0.082 * k, 0.0205],
          [x, -0.02, -0.105 * k, 0.0195],
          [x, -0.056, -0.08, 0.0185],
          [x, -0.054, -0.04, 0.0165],
        ],
        leather,
        { u: 8, k: 7 },
      );
    }
    c.tube(
      [
        [-0.058, -0.01, 0.045, 0.028],
        [-0.086, -0.018, -0.005, 0.026],
        [-0.082, -0.03, -0.055, 0.023],
        [-0.05, -0.044, -0.088, 0.019],
      ],
      leather,
      { u: 8, k: 6 },
    );
    for (let i = 0; i < 3; i++)
      c.tube(
        [
          [-0.034 + i * 0.034, 0.0445, 0.06, 0.0035],
          [-0.034 + i * 0.034, 0.0455, -0.02, 0.0035],
        ],
        seam,
        { u: 4, k: 2 },
      );
    return c;
  }
  const gleam = o =>
    !o
      ? 0
      : o.i === B.lantern || o.i === B.lamp
        ? 15
        : o.i === B.torch
          ? 12
          : o.i === B.magmaBucket
            ? 11
            : o.i === B.glowcap || o.i === B.crystal || o.i === B.glimmer
              ? 8
              : o.i === B.sunseed
                ? 15
                : o.i < 500
                  ? max(WARM[o.i], COOL[o.i]) * 0.8
                  : 0;

  /* Moving about */
  function walk(d, K) {
    const X0 = floor(P.x),
      Z0 = floor(P.z),
      feet = world.id(X0, floor(P.y + 0.35), Z0),
      head = world.id(X0, floor(P.y + P.eye), Z0),
      swim = wet(feet),
      under = wet(head),
      hot = feet === B.magma || world.id(X0, floor(P.y), Z0) === B.magma,
      onLadder = [0.02, 0.35, 1].some(h => world.id(X0, floor(P.y + h), Z0) === B.ladder), // from the soles up, so you can step off at the top
      duck = K.duck && !st.fly;
    U.uWet.value = under ? 1 : 0;
    P.under = under;
    P.swim = swim;
    const f = (K.up ? 1 : 0) - (K.down ? 1 : 0),
      s = (K.right ? 1 : 0) - (K.left ? 1 : 0),
      n = hypot(f, s) || 1,
      run = K.shift && f > 0 && !duck && (st.food > 4 || build) && !blocking && !chew && !draw;
    P.run = run && hypot(P.vx, P.vz) > 1;
    const fast = st.buffs.swift ? 1.25 : 1,
      v = st.fly
        ? run
          ? 20
          : 11
        : (swim || hot ? (run ? 4 : 2.7) : duck ? 1.7 : run ? 6.4 : 4.4) * fast * (chew || draw > 0 || blocking ? 0.45 : 1);
    const tx = ((-sin(P.yaw) * f + cos(P.yaw) * s) / n) * v,
      tz = ((-cos(P.yaw) * f - sin(P.yaw) * s) / n) * v,
      grip = st.fly ? 7 : P.ground ? (world.id(X0, floor(P.y - 0.1), Z0) === B.ice ? 1.8 : 13) : swim ? 5 : P.glide ? 2 : 3.6,
      g = min(1, d * grip);
    P.vx += (tx - P.vx) * g;
    P.vz += (tz - P.vz) * g;
    if (K.a && !was.a) {
      if (build && clock - jumpT < 0.32) {
        st.fly = !st.fly;
        P.vy = 0;
        jumpT = -9; // so a third quick tap doesn't undo it
      } else jumpT = clock;
    }
    const open = P.glide; // the glider stays open once it is, even though it slows you down
    P.glide = false;
    if (st.fly) P.vy += (((K.a ? 1 : 0) - (K.duck || (K.shift && !f) ? 1 : 0)) * 9 - P.vy) * min(1, d * 8);
    else if (swim || hot) {
      P.vy -= 9 * d;
      P.vy *= 1 - d * 3.2;
      if (K.a) P.vy = min(P.vy + 26 * d, P.wall && !under ? 6.4 : 3.6);
      if (duck) P.vy = max(P.vy - 12 * d, -3.5);
      P.high = P.y;
    } else if (onLadder) {
      P.vy = K.a || (K.up && P.pitch > -0.6) ? 3 : duck ? 0 : K.down || K.up ? -2.6 : -1.1;
      if (K.up && P.wall) P.vy = 3;
      P.high = P.y;
    } else {
      P.vy = max(-52, P.vy - 25 * d);
      if (K.a && P.ground) {
        P.vy = 8.5;
        st.full -= run ? 0.12 : 0.04;
        tunes.sfx('jump');
      } else if (touch && P.wall && P.ground && f > 0) P.vy = 8.5;
      else if (K.a && (open || P.vy < -2.5) && P.high - P.y > 1.6 && !P.ground && count(B.glider)) {
        P.glide = true;
        P.vy = max(P.vy, -1.9) + (-1.9 - max(P.vy, -1.9)) * d * 4;
        const k = 9;
        P.vx += (-sin(P.yaw) * k - P.vx) * d * 1.6;
        P.vz += (-cos(P.yaw) * k - P.vz) * d * 1.6;
        P.high = P.y + 2;
        if (R() < d * 0.8) wear(inv.find(o => o?.i === B.glider));
      }
    }
    const h = duck ? 1.5 : 1.75;
    if (h > P.h && !world.hits(P.x - 0.3, P.y + P.h, P.z - 0.3, P.x + 0.3, P.y + h - 0.01, P.z + 0.3)) P.h = h;
    else if (h < P.h) P.h = h;
    P.eye += ((P.h < 1.7 ? 1.3 : 1.6) - P.eye) * min(1, d * 12);
    const g0 = P.ground,
      ox = P.x,
      oz = P.z,
      oy = P.y;
    world.move(P, P.vx * d, P.vy * d, P.vz * d);
    if (duck && g0 && P.vy <= 0 && !P.ground) {
      const edge = !world.hits(P.x - 0.28, oy - 0.6, P.z - 0.28, P.x + 0.28, oy - 0.02, P.z + 0.28);
      if (edge) {
        P.x = ox;
        P.z = oz;
        P.y = oy;
        P.ground = true;
        P.vx = P.vz = 0;
      }
    }
    if (P.wall && !st.fly) {
      const e = hypot(P.x - ox, P.z - oz) / max(0.0001, hypot(P.vx, P.vz) * d);
      if (e < 0.2) {
        P.vx *= 0.5;
        P.vz *= 0.5;
      }
    }
    if (P.ground || P.roof) {
      if (P.ground) land();
      P.vy = P.roof ? min(0, P.vy) : 0;
    } else P.high = max(P.high, P.y);
    if (st.fly) {
      P.high = P.y;
      if (P.ground) st.fly = K.a ? true : false;
    }
    P.lift = (P.lift || 0) * (1 - min(1, d * 13));
    const go = hypot(P.x - ox, P.z - oz);
    if (P.ground && !duck) {
      bob += go * 2.05;
      step += go;
      if (step > (run ? 2.4 : 1.9)) {
        step = 0;
        tunes.step(SOUND[world.id(X0, floor(P.y - 0.1), Z0)] || 'soil', run ? 1 : 0.6);
      }
    } else if (swim && go > 0.02) {
      step += go;
      if (step > 1.7) {
        step = 0;
        tunes.sfx('swim');
      }
    }
    if (run) st.full -= go * 0.012;
    else if (swim) st.full -= go * 0.008;
    if (hot) {
      if (!st.buffs.cool) {
        hurt(4 * d * 2.2, 'magma', null, true);
        st.fire = 4;
      }
    }
    if (swim) st.fire = 0;
    if (st.fire > 0) {
      st.fire -= d;
      if (!st.buffs.cool && !st.rainOn) nag(1.6 * d, 'fire');
      if (R() < d * 26)
        dust.add({ x: P.x + (R() - 0.5) * 0.7, y: P.y + R(), z: P.z + (R() - 0.5) * 0.7, vy: 1.6, s: 0.09, life: 0.5, r: 1, G: 0.6, b: 0.2 });
    }
    if (under && !build && !st.buffs.breath) {
      st.air -= d;
      if (st.air < 0) {
        st.air = 1;
        hurt(2, 'drown');
      }
    } else st.air = min(12, st.air + d * 6);
    if (
      world.id(floor(P.x + 0.35), floor(P.y + 0.5), floor(P.z)) === B.barrel ||
      world.id(floor(P.x - 0.35), floor(P.y + 0.5), floor(P.z)) === B.barrel ||
      world.id(floor(P.x), floor(P.y + 0.5), floor(P.z + 0.35)) === B.barrel ||
      world.id(floor(P.x), floor(P.y + 0.5), floor(P.z - 0.35)) === B.barrel
    )
      hurt(1, 'thorn');
    if (OPAQUE[head] && !build && world.ready(P.x, P.z)) {
      hurt(1.5, 'crush');
      P.y += d * 6;
    }
  }
  function land() {
    const f = P.high - P.y;
    if (f > 1) {
      const k = world.id(floor(P.x), floor(P.y - 0.1), floor(P.z));
      tunes.step(SOUND[k] || 'soil', min(1.6, 0.6 + f * 0.15));
      if (f > 3.6 && !st.fly && !P.glide) hurt((f - 3.2) * (k === B.felt || k === B.thatch || SHAPE[k] === S.leaf ? 0.3 : 1), 'fall');
      P.lift -= min(0.35, f * 0.05);
    }
    P.high = P.y;
  }
  function sail(d, K) {
    // in the coracle
    const b = ride,
      f = (K.up ? 1 : 0) - (K.down ? 0.5 : 0),
      x = floor(b.x),
      z = floor(b.z),
      wy = floor(b.y + 0.3),
      float = wet(world.id(x, wy, z));
    b.yaw -= ((K.right ? 1 : 0) - (K.left ? 1 : 0)) * d * 1.7;
    P.yaw += b.yaw - (b.py ?? b.yaw);
    b.py = b.yaw;
    b.v += (f * (float ? 8 : 1.2) - b.v) * min(1, d * (float ? 0.9 : 3));
    const top = wet(world.id(x, wy + 1, z)) ? wy + 2 : wy + 0.82;
    b.vy = float ? (top - 0.18 - b.y) * 6 : b.vy - 20 * d;
    world.move(b, -sin(b.yaw) * b.v * d, b.vy * d, -cos(b.yaw) * b.v * d, 0.3);
    if (b.wall) b.v *= 0.5;
    P.x = b.x;
    P.z = b.z;
    P.y = b.y + 0.12;
    P.high = P.y;
    P.vx = P.vy = P.vz = 0;
    P.ground = false;
    P.under = false;
    U.uWet.value = 0;
    if (float && abs(b.v) > 2 && R() < d * 20)
      dust.add({
        x: b.x + sin(b.yaw) * 0.8 + (R() - 0.5) * 0.6,
        y: top,
        z: b.z + cos(b.yaw) * 0.8 + (R() - 0.5) * 0.6,
        vy: 1,
        g: 5,
        s: 0.07,
        life: 0.5,
        r: 0.9,
        G: 1,
        b: 1,
        a: 0.7,
      });
    if ((K.duck && !was.duck) || (K.a && !was.a)) {
      ride = null;
      P.y += 0.7;
      P.vy = 3;
    }
  }

  /* Digging and fighting */
  const eye = () => ({ x: P.x, y: P.y + P.eye + P.lift * -1 * 0, z: P.z }),
    facing = () => ({ x: -sin(P.yaw) * cos(P.pitch), y: sin(P.pitch), z: -cos(P.yaw) * cos(P.pitch) });
  function digTime(id, o) {
    if (HARD[id] > 1e6) return 1e9;
    const right = o && isTool(o.i) && kindOf(o.i) === TOOL[id],
      t = right ? tierOf(o.i) : -1,
      need = NEED[id] !== undefined && t < NEED[id];
    let v = right ? SPEED[t] : 1;
    if (right && o.g === B.sapphire) v *= 1.5;
    if (o?.i === B.shears && (SHAPE[id] === S.leaf || id === B.felt)) v = 6;
    if (st.buffs.swift) v *= 1.3;
    if (P.under) v *= 0.4;
    else if (!P.ground && !st.fly && !ride && !P.swim) v *= 0.6;
    return (HARD[id] * (need ? 2.2 : 1)) / v;
  }
  const box = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      look.make(
        look.COMMON +
          `in vec3 position, normal; uniform mat4 modelViewMatrix, projectionMatrix; out vec3 vP, vN; void main() { vP = position + .5; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z -= .0004 * gl_Position.w; }`,
        look.COMMON +
          `in vec3 vP, vN; uniform float uCut; out vec4 o; void main() { vec2 p = (abs(vN.x) > .5 ? vP.zy : abs(vN.y) > .5 ? vP.xz : vP.xy) * 5. + vN.xy * 7.; vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; vec2 at = vec2(0); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), q = g + vec2(h21(i + g), h21(i + g + 31.)) - f; float d = dot(q, q); if (d < a) { b = a; a = d; } else if (d < b) b = d; } float e = sqrt(b) - sqrt(a), r = length((p - vN.xy * 7.) / 5. - .5); float k = (1. - smoothstep(0., .13 * uCut + .02, e)) * (1. - smoothstep(uCut * .8, uCut * 1.15 + .001, r)); if (k < .3) discard; o = vec4(.05, .04, .07, .8 * k); }`,
        { transparent: true, depthWrite: false },
        {},
        { uCut: { value: 0 } },
      ),
    ),
    wire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
      new THREE.LineBasicMaterial({ color: '#fff3cf', transparent: true, opacity: 0.55, depthWrite: false }),
    );
  box.visible = wire.visible = false;
  groups.fx.add(box, wire);
  function frameUp() {
    const a = aim;
    wire.visible = !!a && !dead && !sleep;
    if (!a) {
      box.visible = false;
      return;
    }
    let b = [0, 0, 0, 1, 1, 1];
    if (SHAPE[a.id] === S.boxes) {
      b = [1, 1, 1, 0, 0, 0];
      for (const q of Th.boxesOf(isFence(a.id) ? a.id | (world.sides(a.x, a.y, a.z) << 10) : a.v))
        for (let k = 0; k < 3; k++) {
          b[k] = min(b[k], q[k]);
          b[k + 3] = max(b[k + 3], q[k + 3]);
        }
    } else if (SHAPE[a.id] === S.flat) b = [0.1, 0, 0.1, 0.9, 0.16, 0.9];
    else if (SHAPE[a.id] !== S.cube && SHAPE[a.id] !== S.leaf) b = [0.15, 0, 0.15, 0.85, 0.85, 0.85];
    for (const m of [box, wire]) {
      m.position.set(a.x + (b[0] + b[3]) / 2, a.y + (b[1] + b[4]) / 2, a.z + (b[2] + b[5]) / 2);
      m.scale.set(b[3] - b[0] + 0.006, b[4] - b[1] + 0.006, b[5] - b[2] + 0.006);
    }
    box.visible = !!dig && dig.t > 0.02;
    if (dig) box.material.uniforms.uCut.value = min(1, dig.t / dig.need);
  }
  function strike(d, K) {
    const o = inv[st.sel];
    if (K.fire) {
      if (foe && coolT <= 0 && (!was.fire || coolT < -0.1)) {
        swing = 1;
        coolT = isTool(o?.i) && kindOf(o.i) === 1 ? 0.75 : 0.48;
        let n = o && isTool(o.i) ? HIT[tierOf(o.i)] * [0.6, 1.15, 0.5, 1, 0.45][kindOf(o.i)] : 1.5;
        const big = P.vy < -1 && !P.ground && !P.swim;
        if (big) n *= 1.4;
        if (st.buffs.swift) n *= 1.1;
        beasts.hit(foe, n, { x: -sin(P.yaw), z: -cos(P.yaw) }, 'you', {
          burn: o?.g === B.ruby && kindOf(o.i) === 3 ? 4 : 0,
          push: P.run ? 1.6 : 1,
          big,
        });
        if (o && isTool(o.i)) wear(o, kindOf(o.i) === 3 ? 1 : 2);
        dig = null;
        return;
      }
      if (!foe && aim && !ride) {
        if (!dig || dig.x !== aim.x || dig.y !== aim.y || dig.z !== aim.z)
          dig = { x: aim.x, y: aim.y, z: aim.z, t: 0, need: digTime(aim.id, o), chip: 0 };
        if (swing <= 0) swing = 1;
        if (build) {
          if (digT <= 0) {
            digT = 0.2;
            smash(aim, o);
            dig = null;
          }
          return;
        }
        dig.need = digTime(aim.id, o);
        dig.t += d;
        dig.chip -= d;
        if (dig.chip < 0) {
          dig.chip = 0.2;
          tunes.dig(SOUND[aim.id], 0.5);
          const n = aim.n;
          if (dig.need < 1e8)
            for (let i = 0; i < 3; i++)
              chip(
                aim.x + 0.5 + n[0] * 0.55 + (R() - 0.5) * (n[0] ? 0.05 : 0.8),
                aim.y + 0.5 + n[1] * 0.55 + (R() - 0.5) * (n[1] ? 0.05 : 0.8),
                aim.z + 0.5 + n[2] * 0.55 + (R() - 0.5) * (n[2] ? 0.05 : 0.8),
                aim.v,
                n,
              );
        }
        if (dig.t >= dig.need) {
          smash(aim, o);
          dig = null;
          digT = 0.06;
        }
      } else if (!foe && !was.fire && swing <= 0) swing = 1;
    } else dig = null;
  }
  const tintOf = v => {
      const i = v & 1023;
      if (Th.TINT[i] === 1) return [0.55, 0.85, 0.62];
      if (Th.TINT[i] === 2) return i === B.amberLeaf ? [1, 0.7, 0.3] : i === B.pineLeaf ? [0.35, 0.7, 0.65] : [0.5, 0.8, 0.5];
      if (Th.TINT[i] === 3) {
        const c = Th.PAINTS[v >> 10]?.[1] || '#ffffff';
        return [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16) / 255);
      }
      return [1, 1, 1];
    },
    // The light on a flying chip, as a screen colour. It is what the face it came off gets from the sky, the sun (or the ringed
    // world at night), lamps, the lamp in your hand and what you can see in the dark, worked out the way lit() in look.js does it
    lightOn = (x, y, z, n) => {
      const [sky, warm, cool] = lightAt(x, y, z),
        sun = U.uSunDir.value,
        lamp = U.uHand.value,
        open = sky * sky,
        up = n[1] * 0.5 + 0.5,
        facing = max(0, n[0] * sun.x + n[1] * sun.y + n[2] * sun.z) * clamp((sky - 0.72) * 4, 0, 1),
        eye = 1 - 0.62 * U.uDay.value * open,
        near = max(0, 1 - hypot(lamp.x - x, lamp.y - y, lamp.z - z) / max(0.01, lamp.w)),
        W = (warm * warm * 1.45 + warm ** 7 * 0.7) * eye,
        C = (cool * cool * 1.15 + cool ** 7 * 0.5) * eye,
        part = (q, w, c, dark) => {
          const v =
            (U.uGround.value[q] * (1 - up) + U.uSkyCol.value[q] * up) * open +
            U.uSunCol.value[q] * facing +
            w * W +
            c * C +
            U.uHandCol.value[q] * near * near * 0.8 +
            U.uDark.value * dark * 0.85;
          return clamp(v, 0, 1) ** 0.4545;
        };
      return [part('r', 1, 0.2, 0.62), part('g', 0.5, 0.66, 0.72), part('b', 0.2, 1, 1)];
    };
  function chip(x, y, z, v, n) {
    const c = tintOf(v),
      l = lightOn(x, y, z, n),
      i = v & 1023;
    dust.add({
      x,
      y,
      z,
      vx: n[0] * 1.5 + (R() - 0.5) * 1.6,
      vy: n[1] * 1.5 + R() * 2,
      vz: n[2] * 1.5 + (R() - 0.5) * 1.6,
      g: 11,
      s: 0.03 + R() * 0.035,
      life: 0.5 + R() * 0.4,
      kind: 0,
      l: LAYER[i * 3 + (i === B.turf || i === B.frost ? 2 : 0)],
      r: c[0] * l[0],
      G: c[1] * l[1],
      b: c[2] * l[2],
    });
  }
  // Breaking a block for good
  function smash(a, o) {
    const { x, y, z, v, id } = a;
    if (HARD[id] > 1e6 && !build) return;
    tunes.dig(SOUND[id], 1);
    const c = id === B.turf ? [1, 1, 1] : tintOf(v),
      l = lightOn(x + 0.5 + a.n[0], y + 0.5 + a.n[1], z + 0.5 + a.n[2], a.n);
    dust.burst(x + 0.5, y + 0.5, z + 0.5, LAYER[id * 3 + (id === B.turf || id === B.frost ? 2 : 0)], fx ? 22 : 10, 1, [c[0] * l[0], c[1] * l[1], c[2] * l[2]]);
    world.put(x, y, z, wet(id) ? B.water : 0);
    const m = v >> 10;
    if (isDoor(id)) {
      const q = y + (m & 8 ? -1 : 1);
      if (isDoor(world.id(x, q, z))) world.put(x, q, z, 0);
    }
    if (id === B.bed) {
      const [p, q] = FLAT[m & 3],
        s = m & 4 ? -1 : 1;
      if (world.id(x + p * s, y, z + q * s) === B.bed) world.put(x + p * s, y, z + q * s, 0);
    }
    if (id === B.rune || id === B.brokenrune)
      for (let i = -1; i < 2; i++)
        for (let k = -1; k < 2; k++)
          if (world.id(x + i, y, z + k) === B.gatelight) {
            world.put(x + i, y, z + k, 0);
            tunes.sfx('snap');
          }
    world.settle(x, y, z);
    if (!build) shed(x, y, z, v, o || undefined);
    if (o && !build && HARD[id] > 0.15) wear(o, (isTool(o.i) && kindOf(o.i) !== 3) || o.i === B.shears ? 1 : 2);
    st.full -= 0.02;
    if (id === B.starore) done('star');
    if (id >= 65 && id <= 67 && m > 2) done('farm');
    if (id === B.ice && !build) world.put(x, y, z, B.water);
    beasts.heard(x, y, z);
  }
  // What a block leaves behind. o is the tool that broke it, or null if nobody did: a blast, a flood or a missing support.
  function shed(x, y, z, v, o) {
    const id = v & 1023,
      m = v >> 10,
      t = o && isTool(o.i) && kindOf(o.i) === TOOL[id] ? tierOf(o.i) : -1;
    if (NEED[id] !== undefined && t < NEED[id] && o !== null) return;
    const luck = o?.g === B.moonstone && NEED[id] !== undefined && R() < 0.3 ? 2 : 1,
      put = (i, n, c) => {
        if (n > 0) spill(x + 0.5, y + 0.4, z + 0.5, { i, n, ...(c ? { c } : {}) });
      };
    if (id >= 65 && id <= 67) {
      if (m > 2) for (const [k, a, b] of CROPS[id]) put(B[k], a + ((R() * (b - a + 1)) | 0));
      else put(B[SOWN[id]], 1);
      return;
    }
    if (id === B.bush) {
      put(B.berry, m ? 2 + ((R() * 3) | 0) : 0);
      return;
    }
    if (id === B.bed && m & 4 && o !== null) {
      put(id, 1);
      return;
    }
    if (id === B.brazier) {
      put(id, 1);
      return;
    }
    if (o?.i === B.shears && (SHAPE[id] === S.leaf || SHAPE[id] === S.cross)) {
      put(id, 1);
      return;
    }
    if (PAINTED.has(id)) {
      put(id, 1, m);
      return;
    }
    if (id === B.geode || id === B.nightgeode) {
      const g = [B.ruby, B.sapphire, B.topaz, B.moonstone][(R() * 4) | 0];
      put(g, (R() < 0.25 ? 2 : 1) * luck);
      put(B.glimmer, 1 + ((R() * 2) | 0));
      return;
    }
    for (const [k, a, b, p] of DROP[id] || [])
      if (R() < p) {
        let i = B[k],
          n = (a + ((R() * (b - a + 1)) | 0)) * (NEED[id] !== undefined && HARD[id] > 4 ? luck : 1);
        if (o?.g === B.ruby && SMELT[i] && kindOf(o.i) === 0) {
          i = SMELT[i];
          for (let q = 0; q < 6; q++) dust.add({ x: x + R(), y: y + R(), z: z + R(), vy: 1.5, s: 0.07, life: 0.6, r: 1, G: 0.6, b: 0.2 });
        }
        put(i, n);
      }
  }
  function boom(x, y, z, r, by) {
    tunes.sfx('boom');
    shake = max(shake, clamp(1.1 - X.near(x, z) / 30, 0, 0.8));
    for (let i = 0; i < 46; i++) {
      const a = R() * 6.28,
        b = R() * 3.14,
        v = 3 + R() * 7;
      dust.add({
        x,
        y,
        z,
        vx: cos(a) * sin(b) * v,
        vy: cos(b) * v,
        vz: sin(a) * sin(b) * v,
        drag: 2.5,
        s: 0.2 + R() * 0.5,
        life: 0.5 + R() * 0.8,
        r: 1,
        G: 0.5 + R() * 0.4,
        b: 0.2,
        a: 0.8,
      });
    }
    for (let i = 0; i < 26; i++)
      dust.add({
        x: x + (R() - 0.5) * 3,
        y: y + R() * 2,
        z: z + (R() - 0.5) * 3,
        vy: 1 + R(),
        s: 0.5 + R() * 0.6,
        life: 1.4 + R(),
        r: 0.35,
        G: 0.33,
        b: 0.38,
        a: 0.5,
        drag: 0.5,
      });
    const Q = Math.ceil(r);
    for (let j = Q; j >= -Q; j--)
      for (let i = -Q; i <= Q; i++)
        for (let k = -Q; k <= Q; k++) {
          const d = hypot(i, j, k);
          if (d > r - R() * 0.8) continue;
          const a = floor(x) + i,
            b = floor(y) + j,
            c = floor(z) + k,
            v = world.at(a, b, c),
            id = v & 1023;
          if (!id || wet(id) || id === B.magma || HARD[id] > 8.5 || id === B.gatelight) continue;
          if (id === B.keg) {
            world.put(a, b, c, 0);
            light(a, b, c, 0.15 + R() * 0.3);
            continue;
          }
          world.put(a, b, c, 0);
          if (R() < 0.45) shed(a, b, c, v, null);
        }
    for (let j = -Q; j <= Q; j++)
      for (let i = -Q; i <= Q; i++) for (let k = -Q; k <= Q; k++) if (hypot(i, j, k) < r + 1) world.settle(floor(x) + i, floor(y) + j, floor(z) + k);
    const d = hypot(P.x - x, P.y + 0.9 - y, P.z - z);
    if (d < r * 2.2) hurt((1 - d / (r * 2.2)) * 22, 'boom', { x, z, push: 1.8 });
    beasts.blast(x, y, z, r * 2.2, 24);
  }
  function light(x, y, z, t = 2.6) {
    const m = look.loose(forge.local.single(B.keg));
    m.position.set(x + 0.5, y + 0.5, z + 0.5);
    groups.loose.add(m);
    kegs.push({ x: x + 0.5, y: y + 0.5, z: z + 0.5, t, m });
    tunes.sfx(t > 1 ? 'fuse' : 'spark'); // a keg set off by another keg goes almost at once
  }
  function shoot(o) {
    const c = new Clay();
    if (o.kind === 'arrow') {
      c.tube(
        [
          [0, 0, 0.34, 0.02],
          [0, 0, -0.3, 0.02],
        ],
        '#a9764f',
        { u: 5, k: 1 },
      );
      c.plate(
        [
          [-0.05, -0.26],
          [0.05, -0.26],
          [0, -0.42],
        ],
        0.05,
        '#aeb8c4',
      );
      c.shift(0, 0, 0, 1, 0, 0, 0);
    } else if (o.kind === 'seed') c.gem(0, 0, 0, 0.13, 0.26, '#8b98ad', { n: 5 });
    else if (o.kind === 'rock') c.ball(0, 0, 0, o.size, shade('#aeb6b4', '#4c5563'), { u: 7, v: 5 });
    else c.ball(0, 0, 0, o.size || 0.16, o.col || [1, 0.6, 0.2], { glow: 1, u: 8, v: 6 });
    const k = look.skin({ double: 1 }),
      m = new THREE.Mesh(c.geo(), k);
    groups.life.add(m);
    shots.push({ g: 0, life: 5, dmg: 3, ...o, m, k });
  }

  /* Using things: opening, eating, planting, placing */
  const facingOf = () => {
    const a = ((P.yaw % (PI * 2)) + PI * 2) % (PI * 2);
    return [2, 1, 0, 3][Math.round(a / (PI / 2)) % 4];
  }; // which side of a block faces you: 0 north, 1 east, 2 south, 3 west
  function tile(x, y, z, kind) {
    const k = tk(x, y, z);
    let t = tiles.get(k);
    if (!t) {
      if (kind === 'crate') {
        t = { items: Array(27).fill(null) };
        const m = world.chunk(x >> 4, z >> 4)?.marks.find(m => m.k === 'crate' && m.x === x && m.y === y && m.z === z);
        if (m) loot(t.items, m.t, x, z);
      } else t = { in: null, fuel: null, out: null, burn: 0, max: 1, cook: 0 };
      tiles.set(k, t);
    }
    return t;
  }
  const LOOT = {
    hollow: [
      ['berry', 4, 9, 1],
      ['rope', 1, 3, 0.7],
      ['torch', 3, 6, 0.8],
      ['cloth', 1, 3, 0.5],
      ['glint', 2, 5, 0.7],
      ['copper0', 1, 1, 0.4],
      ['arrow', 5, 12, 0.5],
    ],
    bones: [
      ['bone', 3, 7, 1],
      ['glint', 3, 8, 0.8],
      ['rawsilver', 1, 4, 0.6],
      ['juice', 1, 3, 0.7],
      ['topaz', 1, 1, 0.3],
      ['iron3', 1, 1, 0.2],
    ],
    tower: [
      ['iron', 1, 4, 0.8],
      ['arrow', 8, 18, 0.8],
      ['bread', 2, 4, 0.7],
      ['coal', 4, 10, 0.8],
      ['bow', 1, 1, 0.5],
      ['suit11', 1, 1, 0.4],
      ['sapphire', 1, 1, 0.25],
      ['glint', 4, 9, 0.6],
    ],
    ring: [
      ['glimmer', 2, 5, 1],
      ['rune', 2, 3, 1],
      ['striker', 1, 1, 0.6],
      ['silver', 1, 3, 0.7],
      ['moonstone', 1, 1, 0.3],
    ],
    den: [
      ['gloamdust', 2, 6, 0.9],
      ['iron', 1, 5, 0.8],
      ['glint', 4, 12, 0.8],
      ['ruby', 1, 1, 0.35],
      ['suit22', 1, 1, 0.25],
      ['keg', 1, 2, 0.4],
      ['pie', 1, 2, 0.5],
    ],
    mine: [
      ['coal', 6, 16, 1],
      ['rawiron', 2, 6, 0.8],
      ['rawcopper', 3, 8, 0.8],
      ['torch', 6, 14, 0.8],
      ['keg', 1, 3, 0.6],
      ['iron0', 1, 1, 0.35],
      ['rope', 1, 4, 0.5],
      ['star', 1, 1, 0.15],
    ],
    home: [
      ['grain', 3, 8, 0.8],
      ['sunroot', 2, 6, 0.8],
      ['bread', 1, 3, 0.6],
      ['cotton', 2, 5, 0.5],
      ['glint', 1, 4, 0.5],
    ],
    camp: [
      ['heartcoal', 1, 4, 0.9],
      ['ember', 1, 1, 0.35],
      ['skysteel', 1, 2, 0.4],
      ['chilli', 1, 2, 0.6],
      ['glint', 6, 15, 0.7],
      ['silver', 2, 6, 0.7],
    ],
  };
  function loot(items, kind, x, z) {
    const r = L.dice(x, z, 90);
    for (const [k, a, b, p] of LOOT[kind] || LOOT.home)
      if (r() < p) {
        let s;
        do s = (r() * 27) | 0;
        while (items[s]);
        const i = B[k];
        items[s] = { i, n: a + ((r() * (b - a + 1)) | 0) };
        if (INFO[i]?.life) items[s].w = (INFO[i].life * r() * 0.5) | 0;
      }
  }
  const inBody = (x, y, z) => SOLID[1] && P.x + 0.3 > x && P.x - 0.3 < x + 1 && P.z + 0.3 > z && P.z - 0.3 < z + 1 && P.y + P.h > y && P.y < y + 1;
  function verb(a, f) {
    // what a right click would do, in one word
    const o = inv[st.sel];
    if (f) return beasts.verb(f, o);
    if (!a) return '';
    const id = a.id;
    if (id === B.bench) return 'Craft';
    if (id === B.fire || id === B.pot) return 'Cook';
    if (id === B.anvil) return 'Forge';
    if (id === B.gembench) return 'Set gems';
    if (id === B.kiln || id === B.crate) return 'Open';
    if (id === B.bed) return 'Sleep';
    if (isDoor(id) || isGate(id)) return (a.v >> 12) & 1 ? 'Close' : 'Open';
    if (id === B.altar) return 'Offer an ember core';
    if (id === B.brazier) return a.v >> 10 ? '' : 'Light with a striker';
    if (id === B.bush && a.v >> 10) return 'Pick berries';
    if (o?.i === B.striker && id === B.rune) return 'Light the well';
    if (o?.i === B.striker && id === B.keg) return 'Light. Then run';
    if (o && isTool(o.i) && kindOf(o.i) === 4 && (id === B.turf || id === B.loam)) return 'Till';
    if (o?.i === B.bone && id >= 65 && id <= 67) return 'Feed the crop';
    return '';
  }
  function use(K) {
    const o = inv[st.sel],
      i = o?.i,
      first = !was.alt;
    if (ride) return;
    if (foe && first && beasts.use(foe, o)) {
      swing = 1;
      return;
    }
    const a = aim;
    if (a && first && !K.duck) {
      const { x, y, z, id, v } = a,
        m = v >> 10;
      let hit = true;
      if (id === B.bench || id === B.fire || id === B.pot || id === B.anvil) {
        if (id === B.bench) {
          ui.bench();
          done('bench');
        } else ui.bag(id === B.anvil ? 'tools' : 'food');
      } else if (id === B.gembench) ui.gems();
      else if (id === B.kiln) {
        const t = tile(x, y, z, 'kiln'),
          k = tk(x, y, z);
        ui.kiln(t, d => cookKiln(k, t, d));
      } else if (id === B.crate) {
        tunes.sfx('open');
        ui.crate(tile(x, y, z, 'crate'));
      } else if (id === B.bed) rest(x, y, z);
      else if (isDoor(id)) {
        const q = y + (m & 8 ? -1 : 1);
        world.put(x, y, z, id | ((m ^ 4) << 10));
        if (isDoor(world.id(x, q, z))) world.put(x, q, z, id | (((world.at(x, q, z) >> 10) ^ 4) << 10));
        tunes.sfx('door');
      } else if (isGate(id)) {
        world.put(x, y, z, id | ((m ^ 4) << 10));
        tunes.sfx('door');
      } else if (id === B.altar) beasts.summon(x, y, z, o, useUp);
      else if (id === B.bush && m && i !== B.bone) {
        world.put(x, y, z, id);
        spill(x + 0.5, y + 0.6, z + 0.5, { i: B.berry, n: 2 + ((R() * 2) | 0) });
        tunes.sfx('leaf');
      } else hit = false;
      if (hit) {
        swing = 1;
        useT = 0.3;
        return;
      }
    }
    if (!o) return;
    if (INFO[i]?.eat && (st.food < 19.6 || INFO[i].buff || build) && (first || chew > 0)) {
      chew += 0.0001;
      return;
    }
    if (i === B.bow) {
      if (draw > 0 || count(B.arrow) || build) draw += 0.0001;
      else if (first) say('No arrows');
      return;
    }
    if (!first && useT > 0) return;
    if (i === B.buckler) return;
    if (i === B.rod && first) return fish(o);
    if (first && isTool(i) && kindOf(i) === 4 && a && (a.id === B.turf || a.id === B.loam) && !SOLID[world.id(a.x, a.y + 1, a.z)]) {
      const up = world.at(a.x, a.y + 1, a.z);
      if (up) {
        world.put(a.x, a.y + 1, a.z, 0);
        shed(a.x, a.y + 1, a.z, up, null);
      }
      world.put(a.x, a.y, a.z, B.tilled);
      tunes.dig('soil', 1);
      swing = 1;
      wear(o);
      return;
    }
    if (first && i === B.striker && a) return ignite(a, o);
    if (first && i === B.bone && a) {
      if (a.id >= 65 && a.id <= 67 && a.v >> 10 < 3) world.put(a.x, a.y, a.z, a.id | (min(3, (a.v >> 10) + 1 + ((R() * 2) | 0)) << 10));
      else if ([B.hazelSeed, B.amberSeed, B.pineSeed, B.capSeed].includes(a.id)) {
        if (R() < 0.55) for (let k = 0; k < 8 && world.id(a.x, a.y, a.z) === a.id; k++) world.tend(a.x, a.y, a.z, a.v, a.id, 0, 15, 0);
      } else if (a.id === B.turf) {
        for (let k = 0; k < 14; k++) {
          const x = a.x + ((R() * 7) | 0) - 3,
            z = a.z + ((R() * 7) | 0) - 3;
          if (world.id(x, a.y, z) === B.turf && !world.at(x, a.y + 1, z))
            world.put(x, a.y + 1, z, [B.tuft, B.tuft, B.tuft, B.fern, B.bell, B.petal, B.thimble][(R() * 7) | 0]);
        }
      } else return;
      useUp();
      swing = 1;
      tunes.sfx('leaf');
      for (let k = 0; k < 12; k++)
        dust.add({ x: a.x + R(), y: a.y + 0.3 + R() * 0.8, z: a.z + R(), vy: 0.5, s: 0.06, life: 0.8, r: 0.6, G: 1, b: 0.5 });
      return;
    }
    if (first && (i === B.bucket || i === B.waterBucket || i === B.magmaBucket)) return scoop(o);
    if (first && i === B.boat) {
      const h = world.ray(eye(), facing(), 5, true);
      if (h) {
        boats.push({ d: world.d, x: h.x + 0.5, y: h.y + 1, z: h.z + 0.5, yaw: P.yaw, v: 0, vy: 0, w: 0.55, h: 0.5 });
        useUp();
        swing = 1;
        tunes.sfx('splash');
      }
      return;
    }
    if (first && isSuit(i)) {
      const k = slotOf(i),
        old = gear[k];
      gear[k] = o;
      inv[st.sel] = old;
      tunes.sfx('equip');
      return;
    }
    if (INFO[i]?.sow) {
      if (a && a.id === B.tilled && a.n[1] > 0 && !world.at(a.x, a.y + 1, a.z)) {
        world.put(a.x, a.y + 1, a.z, B[INFO[i].sow]);
        useUp();
        swing = 1;
        useT = 0.2;
        tunes.sfx('leaf');
        return;
      }
      if (i !== B.sunroot && first) say('Seeds go in tilled loam. Use a hoe');
      return;
    }
    if (i === B.sunseed && first) return dawn(a);
    if (i < 500 && a && setDown(o, a)) {
      swing = 1;
      useT = 0.22;
    }
  }
  function ignite(a, o) {
    if (a.id === B.keg) {
      world.put(a.x, a.y, a.z, 0);
      light(a.x, a.y, a.z);
    } else if (a.id === B.brazier && !(a.v >> 10)) {
      world.put(a.x, a.y, a.z, B.brazier | (1 << 10));
      beasts.kindled();
    } else if (a.id === B.rune) {
      let lit = false;
      for (let i = -1; i < 2 && !lit; i++)
        for (let k = -1; k < 2 && !lit; k++) {
          const x = a.x + i,
            z = a.z + k;
          if ((!i && !k) || (world.id(x, a.y, z) && SHAPE[world.id(x, a.y, z)] !== S.cross)) continue;
          let n = 0;
          for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) if ((p || q) && world.id(x + p, a.y, z + q) === B.rune) n++;
          if (n === 8) {
            world.put(x, a.y, z, B.gatelight);
            gates.push([world.d, x, a.y, z]);
            lit = true;
            done('gate');
            tunes.sfx('gate');
            for (let e = 0; e < 40; e++)
              dust.add({ x: x + R(), y: a.y + 0.8, z: z + R(), vy: 1 + R() * 3, s: 0.08, life: 1.4, r: 0.5, G: 0.7, b: 1 });
          }
        }
      if (!lit) {
        say('A gatewell needs a full ring of eight rune bricks, lying flat around one empty space');
        return;
      }
    } else return;
    wear(o);
    swing = 1;
    tunes.sfx('spark');
  }
  function scoop(o) {
    const h = world.ray(eye(), facing(), 5, o.i === B.bucket);
    if (!h) return;
    if (o.i === B.bucket) {
      const k = wet(h.id) ? B.waterBucket : h.id === B.magma ? B.magmaBucket : 0;
      if (!k || (h.v >> 10 && h.id === B.water)) return;
      world.put(h.x, h.y, h.z, 0);
      world.settle(h.x, h.y, h.z);
      useUp();
      give({ i: k, n: 1 });
      tunes.sfx('splash');
    } else {
      const open = world.opens(h.id),
        x = open ? h.x : h.x + h.n[0],
        y = open ? h.y : h.y + h.n[1],
        z = open ? h.z : h.z + h.n[2],
        v = world.id(x, y, z);
      if (v && !world.opens(v) && !wet(v)) return;
      world.put(x, y, z, o.i === B.waterBucket ? B.water : B.magma);
      if (!build) inv[st.sel] = { i: B.bucket, n: 1 };
      tunes.sfx('splash');
    }
    swing = 1;
  }
  // Puts a block down. Returns true if it fitted.
  function setDown(o, a) {
    const i = o.i,
      into = (world.opens(a.id) && a.id !== B.torch && a.id !== i) || a.id === B.dry;
    let x = a.x,
      y = a.y,
      z = a.z;
    const n = a.n,
      e = eye(),
      v = facing(),
      hy = e.y + v.y * a.t - a.y;
    if (isSlab(i) && a.id === i && ((n[1] > 0 && !((a.v >> 12) & 1)) || (n[1] < 0 && (a.v >> 12) & 1))) {
      world.put(x, y, z, B[Th.MATS[i - 200][0]]);
      useUp();
      tunes.dig(SOUND[i], 0.8);
      return true;
    }
    if (!into) {
      x += n[0];
      y += n[1];
      z += n[2];
    }
    const now = world.at(x, y, z);
    if ((now && !world.opens(now & 1023) && !wet(now & 1023)) || y >= Y - 1 || y < 1) return false;
    if (SOLID[i] && !['reed'].includes(KEY[i]) && (inBody(x, y, z) || beasts.at(x, y, z))) return false;
    let m = o.c || 0;
    const f = facingOf(),
      wall = n[1] ? -1 : FLAT.findIndex(([p, q]) => p === n[0] && q === n[2]);
    if (i === B.torch) {
      if (n[1] < 0) return false;
      m = wall < 0 ? 0 : wall + 1;
    } else if (i === B.ladder) {
      if (wall < 0) return false;
      m = wall;
    } else if (i === B.lantern) m = n[1] < 0 ? 1 : 0;
    else if (isSlab(i)) m = n[1] < 0 || (!n[1] && hy > 0.5) ? 4 : 0;
    else if (isStair(i)) m = f | (n[1] < 0 || (!n[1] && hy > 0.5) ? 4 : 0);
    else if (i === B.spike || i === B.crystal) m = n[1] < 0 ? 1 : 0;
    else if (i === B.bush || i === B.grainCrop) m = 0;
    else if (FACED(i)) m = f;
    if (isDoor(i)) {
      const up = world.at(x, y + 1, z);
      if ((up && !world.opens(up & 1023)) || !SOLID[world.id(x, y - 1, z)]) return false;
      world.put(x, y + 1, z, i | ((f | 8) << 10));
      world.put(x, y, z, i | (f << 10));
      useUp();
      tunes.dig('wood', 0.9);
      return true;
    }
    if (i === B.bed) {
      const g = (f + 2) & 3,
        [p, q] = FLAT[g],
        h = world.at(x + p, y, z + q);
      if ((h && !world.opens(h & 1023)) || !SOLID[world.id(x, y - 1, z)] || !SOLID[world.id(x + p, y - 1, z + q)]) return false;
      world.put(x, y, z, i | (g << 10));
      world.put(x + p, y, z + q, i | ((g | 4) << 10));
      useUp();
      tunes.dig('wood', 0.9);
      return true;
    }
    if ((i === B.kelp || i === B.coral || i === B.pad) && i !== B.pad && !wet(now & 1023)) return false;
    if (!world.held(x, y, z, i | (m << 10))) {
      if (!was.alt && (SHAPE[i] === S.cross || i === B.torch))
        say(i >= 108 && i < 112 ? 'Saplings need ground underneath' : 'That won’t stay up there');
      return false;
    }
    if (now && !wet(now & 1023)) shed(x, y, z, now, null);
    world.put(x, y, z, i | (m << 10));
    world.settle(x, y, z);
    useUp();
    tunes.dig(SOUND[i], 0.8);
    return true;
  }
  // The end of the story: a sunseed planted in the open
  function dawn(a) {
    if (!a || world.d || a.id !== B.turf || a.n[1] < 1 || world.light(a.x, a.y + 1, a.z)[0] < 15) return say('Plant it on turf, under the open sky');
    world.put(a.x, a.y + 1, a.z, B.sprout);
    useUp();
    tunes.sfx('gate');
    over = { x: a.x, y: a.y, z: a.z, t: 0 };
  }
  function rest(x, y, z) {
    if (world.d) return say('You can’t sleep down here. The ground is humming');
    spawn = [P.x, P.y + 0.1, P.z];
    if (!night() && st.rain < 0.8) return say('You’ll wake here from now on. Come back at dusk to sleep');
    if (beasts.danger(12)) return say('Something is moving outside. You can’t sleep yet');
    sleep = 0.01;
    tunes.sfx('sleep');
  }
  function fish(o) {
    if (line) {
      if (line.bite > 0) {
        const r = R(),
          k =
            r < 0.72
              ? { i: B.rawfish, n: 1 }
              : r < 0.84
                ? { i: [B.branch, B.fibre, B.hide, B.bone][(R() * 4) | 0], n: 1 }
                : r < 0.96
                  ? { i: B.glint, n: 1 + ((R() * 3) | 0) }
                  : { i: [B.moonstone, B.sapphire, B.glimmer][(R() * 3) | 0], n: 1 };
        const d = hypot(P.x - line.x, P.z - line.z) || 1;
        spill(line.x, line.y + 0.4, line.z, k, [(P.x - line.x) * 1.3, 5 + d * 0.25, (P.z - line.z) * 1.3]);
        drops[drops.length - 1].wait = 0.5;
        tunes.sfx('splash');
        wear(o);
      }
      reel();
      return;
    }
    const v = facing(),
      e = eye(),
      c = new Clay();
    c.ball(0, 0, 0, 0.09, (p, n) => (p[1] > 0 ? [0.85, 0.25, 0.22] : [1, 1, 1]));
    const k = look.skin(),
      m = new THREE.Mesh(c.geo(), k),
      g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      s = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#efe6d2', transparent: true, opacity: 0.7 }));
    s.frustumCulled = false;
    groups.life.add(m);
    groups.fx.add(s);
    line = { x: e.x, y: e.y, z: e.z, vx: v.x * 12, vy: v.y * 12 + 2.5, vz: v.z * 12, wait: 4 + R() * 9, bite: 0, m, k, s };
    swing = 1;
    tunes.sfx('cast');
  }
  function reel() {
    if (!line) return;
    line.m.geometry.dispose();
    line.k.dispose();
    line.m.removeFromParent();
    line.s.geometry.dispose();
    line.s.removeFromParent();
    line = null;
    swing = 1;
  }

  /* Crafting: what is close enough to work at, and making something */
  function stations() {
    const s = new Set(),
      x = floor(P.x),
      y = floor(P.y),
      z = floor(P.z),
      m = { [B.bench]: 'bench', [B.fire]: 'fire', [B.pot]: 'pot', [B.anvil]: 'anvil', [B.gembench]: 'gembench' };
    for (let j = -2; j < 4; j++)
      for (let i = -5; i < 6; i++)
        for (let k = -5; k < 6; k++) {
          const n = m[world.id(x + i, y + j, z + k)];
          if (n) s.add(n);
        }
    if (s.has('anvil')) s.add('bench');
    if (s.has('pot')) s.add('fire');
    return s;
  }
  // Uses things from your bag, or from another row of slots such as the crafting grid
  function craft(r, times = 1, from = inv) {
    let n = 0;
    while (n < times && r.need.every(([k, v]) => build || count(k, from) >= v)) {
      if (!build) for (const [k, v] of r.need) take(k, v, from);
      const o = { i: r.out, n: r.n, ...(r.c ? { c: r.c } : {}) },
        left = give(o);
      if (left) spill(P.x, P.y + 1, P.z, { ...o, n: left });
      n++;
    }
    if (n) tunes.sfx(isTool(r.out) || isSuit(r.out) ? 'equip' : 'craft');
    if (n && r.out === B.torch) done('torch');
    return n;
  }

  /* Everything that carries on by itself */
  function pass(d) {
    st.time += d;
    if (st.time >= DAY) {
      st.time -= DAY;
      st.days++;
      beasts.morning();
    }
    st.wetT -= d;
    const wetNow = st.wetT < 0;
    if (st.wetT < -(110 + ((st.days * 13) % 90))) st.wetT = 340 + R() * 420;
    st.rain += ((wetNow ? 1 : 0) - st.rain) * min(1, d * 0.12);
    for (const k in st.buffs) if ((st.buffs[k] -= d) <= 0) delete st.buffs[k];
    if (!build) {
      st.full -= d * 0.004;
      if (st.full < 0) {
        st.full += 1;
        st.food = max(0, st.food - 1);
      }
      if (st.hp < 20 && st.food > 13) {
        heal(d * 0.42);
        st.full -= d * 0.12;
      }
      if (st.buffs.mend) heal(d * 0.6);
      if (st.food <= 0 && st.hp > (diff() === 'hard' ? 0 : 2)) nag(d * 0.25, 'hunger');
    }
    for (const [k, t] of tiles) if (!t.items) cookKiln(k, t, d);
    if (st.fire > 0 && st.rain > 0.5 && world.light(P.x, P.y + 1, P.z)[0] > 14) st.fire = 0;
    if (suns.length === 0 && night() && !world.d) {
      st.starT -= d / (DAY * 0.38);
      if (st.starT < 0 && world.near(4) > 0.95) {
        st.starT = starfall() ? 2.5 + R() * 2 : 0.002; // nowhere good to land: try again in a moment
      }
    }
    if (st.star && st.star.t !== undefined) starFly(d);
  }
  function cookKiln(k, t, d) {
    const good = t.in && SMELT[t.in.i],
      room = good && (!t.out || (t.out.i === good && t.out.n < 50));
    if (t.burn > 0) t.burn -= d;
    if (t.burn <= 0 && room && t.fuel && FUEL[t.fuel.i]) {
      t.burn = t.max = FUEL[t.fuel.i];
      if (t.fuel.i === B.magmaBucket) t.fuel = { i: B.bucket, n: 1 };
      else if (!--t.fuel.n) t.fuel = null;
    }
    if (t.burn > 0 && room) {
      t.cook += d;
      if (t.cook >= 8) {
        t.cook = 0;
        if (!--t.in.n) t.in = null;
        if (t.out) t.out.n++;
        else t.out = { i: good, n: 1 };
      }
    } else t.cook = max(0, t.cook - d * 2);
    const on = t.burn > 0 ? 1 : 0;
    if (on !== t.on) {
      t.on = on;
      const [dd, x, y, z] = k.split(',').map(Number);
      if (dd === world.d && world.id(x, y, z) === B.kiln) {
        const v = world.at(x, y, z);
        world.put(x, y, z, B.kiln | ((((v >> 10) & 3) | (on << 3)) << 10), true);
      } else t.on = undefined;
    }
  }
  function starfall() {
    const a = R() * 6.28,
      r = 38 + R() * (far * C - 60),
      x = floor(P.x + cos(a) * min(r, 90)),
      z = floor(P.z + sin(a) * min(r, 90));
    if ((spawn && hypot(spawn[0] - x, spawn[2] - z) < 40) || !world.ready(x, z) || world.top(x, z) < SEA + 2) return false; // never on your bed, never in the sea
    const c = new Clay();
    c.ball(0, 0, 0, 0.9, [0.7, 0.95, 1], { glow: 1 });
    const k = look.skin(),
      m = new THREE.Mesh(c.geo(), k);
    groups.life.add(m);
    st.star = { x, z, y: world.top(x, z), t: 0, m, k };
    tunes.sfx('star');
    say('A star is falling');
    return true;
  }
  function starFly(d) {
    const s = st.star;
    s.t += d / 3.2;
    const e = 1 - s.t,
      x = s.x + e * 90,
      y = s.y + e * 120,
      z = s.z + e * 50;
    s.m.position.set(x, y, z);
    for (let i = 0; i < 3; i++)
      dust.add({ x: x + R(), y: y + R(), z: z + R(), s: 0.5 + R(), life: 1.6, r: 0.5, G: 0.85, b: 1, a: 0.8, drag: 0, vx: 4, vy: 5, vz: 2 });
    if (s.t >= 1) {
      s.m.geometry.dispose();
      s.k.dispose();
      s.m.removeFromParent();
      st.star = { x: s.x, y: s.y, z: s.z };
      world.raise('meteor', s.x, s.y - 1, s.z, (R() * 1e9) | 0);
      for (let i = 0; i < 60; i++)
        dust.add({
          x: s.x,
          y: s.y + 1,
          z: s.z,
          vx: (R() - 0.5) * 16,
          vy: R() * 12,
          vz: (R() - 0.5) * 16,
          drag: 1.5,
          s: 0.3 + R() * 0.6,
          life: 1.5 + R(),
          r: 0.5,
          G: 0.8,
          b: 1,
        });
      shake = 0.7;
      tunes.sfx('boom');
      const a = Math.atan2(s.x - P.x, -(s.z - P.z)),
        w = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][(Math.round(a / (PI / 4)) + 8) % 8];
      say(`It came down to the ${w}. Bring an iron pick`, 6);
    }
  }
  function gateway(d) {
    const x = floor(P.x),
      z = floor(P.z),
      y = [floor(P.y - 0.1), floor(P.y + 0.3)].find(y => world.id(x, y, z) === B.gatelight);
    if (y === undefined) {
      gateT = max(0, gateT - d * 2);
      if (!gateT) P.gated = false;
      return;
    }
    if (P.gated) return;
    gateT += d;
    P.vx *= 0.8;
    P.vz *= 0.8;
    if (R() < d * 40)
      dust.add({ x: P.x + (R() - 0.5), y: P.y + R() * 1.6, z: P.z + (R() - 0.5), vy: 1.5, s: 0.06, life: 0.7, r: 0.5, G: 0.75, b: 1 });
    if (gateT < 1.4) return;
    P.gated = true;
    gateT = 1;
    const to = world.d ? 0 : 1;
    tunes.sfx('gate');
    done('under');
    world.go(to);
    beasts.leave();
    for (const q of drops) q.m.userData.free();
    drops.length = 0;
    P.vx = P.vy = P.vz = 0;
    P.arrive = [x, z];
    place = '';
  }
  // Coming out of the other end: use a well that is already there, or make one
  function arrive() {
    const [x, z] = P.arrive,
      d = world.d;
    for (let i = -1; i < 2; i++) for (let k = -1; k < 2; k++) if (!world.chunk((x >> 4) + i, (z >> 4) + k)) return;
    let g = gates.find(g => g[0] === d && hypot(g[1] - x, g[3] - z) < 16 && world.id(g[1], g[2], g[3]) === B.gatelight);
    if (!g) {
      let best = null,
        score = 1e9;
      for (let i = -14; i < 15; i += 2)
        for (let k = -14; k < 15; k += 2)
          for (let y = d ? 26 : SEA + 2; y < (d ? 84 : 110); y++) {
            const X1 = x + i,
              Z1 = z + k;
            if (!SOLID[world.id(X1, y - 1, Z1)] || wet(world.id(X1, y, Z1))) continue;
            let ok = true;
            for (let q = 0; q < 4 && ok; q++) if (SOLID[world.id(X1, y + q, Z1)]) ok = false;
            if (!ok) continue;
            const s = hypot(i, k) + (d ? 0 : world.light(X1, y, Z1)[0] < 14 ? 40 : 0) + abs(y - 50) * 0.05;
            if (s < score) ((score = s), (best = [X1, y - 1, Z1]));
          }
      const [a, b, c] = best || [x, d ? 50 : SEA + 6, z];
      for (let i = -2; i < 3; i++)
        for (let k = -2; k < 3; k++) {
          const edge = abs(i) === 2 || abs(k) === 2;
          if (!edge || !best) world.put(a + i, b - 1, c + k, B.nightBrick);
          if (!edge) world.put(a + i, b, c + k, i || k ? B.rune : B.gatelight);
          else if (!SOLID[world.id(a + i, b, c + k)]) world.put(a + i, b, c + k, B.nightBrick);
          for (let j = 1; j < 5; j++) if (world.id(a + i, b + j, c + k)) world.put(a + i, b + j, c + k, 0);
        }
      g = [d, a, b, c];
      gates.push(g);
    }
    Object.assign(P, { x: g[1] + 1.5, y: g[2] + 1.02, z: g[3] + 0.5, high: g[2] + 1 });
    P.arrive = null;
    P.gated = true;
    flash = 0;
    say(d ? 'The Underglow' : 'Back under the open sky');
  }

  function others(d) {
    // drops, falling blocks, shots, kegs, boats and the fishing line
    for (let k = drops.length - 1; k >= 0; k--) {
      const o = drops[k];
      o.t += d;
      const dx = P.x - o.x,
        dy = P.y + 0.7 - o.y,
        dz = P.z - o.z,
        r = hypot(dx, dy, dz),
        pull = o.t > o.wait && r < 2.1 && !dead;
      if (pull) {
        const s = (9 * d) / max(0.2, r);
        o.x += dx * s;
        o.y += dy * s;
        o.z += dz * s;
        if (r < 0.65) {
          const n = o.o.n,
            left = give(o.o);
          if (left < n) {
            tunes.sfx('pick');
            tip = `${n - left > 1 ? n - left + ' ' : ''}${nameOf(o.o)}`;
            tipT = 1.6;
          }
          if (left) {
            o.o.n = left;
            o.wait = o.t + 2;
          } else {
            o.m.userData.free();
            drops.splice(k, 1);
            continue;
          }
        }
      } else {
        const w = wet(world.id(floor(o.x), floor(o.y + 0.1), floor(o.z)));
        o.vy += (w ? 3 : -18) * d;
        if (w) o.vy = min(0.8, o.vy * (1 - d * 3));
        world.move(o, o.vx * d, o.vy * d, o.vz * d, 0);
        if (o.ground) {
          o.vy = 0;
          o.vx *= 1 - min(1, d * 7);
          o.vz *= 1 - min(1, d * 7);
        }
        if (world.id(floor(o.x), floor(o.y + 0.1), floor(o.z)) === B.magma && ![B.ember, B.heartcoal, B.skysteel].includes(o.o.i)) {
          tunes.sfx('fizz');
          o.t = 999;
        }
      }
      if (o.t > 420 || o.y < -5) {
        o.m.userData.free();
        drops.splice(k, 1);
        continue;
      }
      o.m.position.set(o.x, o.y + 0.2 + sin(clock * 2.4 + o.a) * 0.05, o.z);
      o.m.rotation.y = clock * 1.3 + o.a;
      o.m.userData.L.set(...lightAt(o.x, o.y + 0.3, o.z));
    }
    for (let k = falls.length - 1; k >= 0; k--) {
      const o = falls[k];
      o.vy -= 22 * d;
      o.y += o.vy * d;
      const x = floor(o.x),
        y = floor(o.y),
        z = floor(o.z),
        u = world.id(x, y, z);
      if ((u && !world.opens(u) && !wet(u) && u !== B.magma) || y < 1) {
        const t = world.id(x, y + 1, z);
        if (!t || world.opens(t) || wet(t) || t === B.magma) {
          world.put(x, y + 1, z, o.v);
          world.settle(x, y + 1, z);
        } else spill(o.x, y + 1.5, o.z, { i: o.v & 1023, n: 1 });
        tunes.dig('sand', 0.6);
        o.m.userData.free();
        falls.splice(k, 1);
        continue;
      }
      o.m.position.set(o.x, o.y + 0.5, o.z);
      o.m.userData.L.set(...lightAt(o.x, o.y + 0.5, o.z));
    }
    for (let k = kegs.length - 1; k >= 0; k--) {
      const o = kegs[k];
      o.t -= d;
      o.m.scale.setScalar(1 + (o.t < 0.4 ? (0.4 - o.t) * 0.5 : 0) + (floor(o.t * 6) % 2 ? 0.03 : 0));
      dust.add({
        x: o.x,
        y: o.y + 0.6,
        z: o.z,
        vx: (R() - 0.5) * 2,
        vy: 1.5 + R() * 2,
        vz: (R() - 0.5) * 2,
        g: 6,
        s: 0.05,
        life: 0.4,
        r: 1,
        G: 0.8,
        b: 0.3,
      });
      if (o.t < 0) {
        o.m.userData.free();
        kegs.splice(k, 1);
        boom(o.x, o.y, o.z, 3.5);
      }
    }
    for (let k = shots.length - 1; k >= 0; k--) {
      const o = shots[k];
      o.life -= d;
      if (o.stuck) {
        if (o.kind === 'arrow' && X.near(o.x, o.z) < 1.4 && abs(P.y - o.y) < 2 && o.mine) {
          give({ i: B.arrow, n: 1 });
          tunes.sfx('pick');
          o.life = 0;
        }
      } else {
        o.vy -= o.g * d;
        const v = hypot(o.vx, o.vy, o.vz) || 1,
          n = v * d,
          dir = { x: o.vx / v, y: o.vy / v, z: o.vz / v };
        const h = world.ray(o, dir, n + 0.05);
        let stop = h && SOLID[h.id] ? h.t : null;
        if (o.mine) {
          const b = beasts.ray(o, dir, n + 0.2);
          if (b && (stop === null || b.t < stop)) {
            beasts.hit(b.b, o.dmg, dir, 'you', { burn: o.burn || 0, push: 0.8 });
            o.life = 0;
          }
        } else if (!dead) {
          const c = { x: P.x, y: clamp(o.y, P.y, P.y + P.h), z: P.z };
          if (hypot(c.x - o.x, c.y - o.y, c.z - o.z) < 0.45 + (o.size || 0.1)) {
            if (hurt(o.dmg * HARSH[diff()], o.by, { x: o.x - o.vx, z: o.z - o.vz, push: 0.6 }) && o.burn && !st.buffs.cool) st.fire = o.burn;
            o.life = 0;
          }
        }
        if (o.life > 0 && stop !== null) {
          o.x += dir.x * stop;
          o.y += dir.y * stop;
          o.z += dir.z * stop;
          if (o.kind === 'arrow') {
            o.stuck = true;
            o.life = 30;
            tunes.dig('wood', 0.5);
          } else {
            o.life = 0;
            o.land?.(o);
          }
        } else if (!o.stuck) {
          o.x += o.vx * d;
          o.y += o.vy * d;
          o.z += o.vz * d;
        }
        if (o.kind === 'bolt')
          dust.add({
            x: o.x,
            y: o.y,
            z: o.z,
            s: (o.size || 0.16) * 0.8,
            life: 0.35,
            r: o.col?.[0] ?? 1,
            G: o.col?.[1] ?? 0.6,
            b: o.col?.[2] ?? 0.2,
            a: 0.6,
          });
        o.m.rotation.set(Math.atan2(o.vy, hypot(o.vx, o.vz)), Math.atan2(-o.vx, -o.vz), 0, 'YXZ');
      }
      o.m.position.set(o.x, o.y, o.z);
      o.k.uniforms.uL.value.set(...lightAt(o.x, o.y, o.z));
      if (o.life <= 0) {
        if (o.kind !== 'arrow')
          for (let i = 0; i < 8; i++)
            dust.add({
              x: o.x,
              y: o.y,
              z: o.z,
              vx: (R() - 0.5) * 4,
              vy: (R() - 0.5) * 4,
              vz: (R() - 0.5) * 4,
              s: 0.1,
              life: 0.4,
              r: o.col?.[0] ?? 0.6,
              G: o.col?.[1] ?? 0.8,
              b: o.col?.[2] ?? 0.4,
            });
        o.m.geometry.dispose();
        o.k.dispose();
        o.m.removeFromParent();
        shots.splice(k, 1);
      }
    }
    for (const b of boats) {
      if (b.d !== world.d) {
        if (b.m) b.m.visible = false;
        continue;
      }
      if (!b.m) {
        b.k = look.skin({ double: 1 });
        b.m = new THREE.Mesh(itemShape(B.boat), b.k);
        b.m.scale.setScalar(1.75);
        groups.life.add(b.m);
        Object.assign(b, { w: 0.55, h: 0.5, v: b.v || 0, vy: 0 });
      }
      b.m.visible = true;
      if (b !== ride && world.ready(b.x, b.z)) {
        const x = floor(b.x),
          z = floor(b.z),
          y = floor(b.y + 0.3),
          f = wet(world.id(x, y, z));
        b.v *= 1 - d;
        b.vy = f ? ((wet(world.id(x, y + 1, z)) ? y + 2 : y + 0.82) - 0.18 - b.y) * 5 : b.vy - 20 * d;
        world.move(b, -sin(b.yaw) * b.v * d, b.vy * d, -cos(b.yaw) * b.v * d, 0);
        if (b.ground) b.vy = 0;
      }
      b.m.position.set(b.x, b.y + 0.42 + sin(clock * 1.7 + b.x) * 0.03, b.z);
      b.m.rotation.set(sin(clock * 1.3) * 0.03, b.yaw + PI / 2, sin(clock * 1.1) * 0.03);
      b.k.uniforms.uL.value.set(...lightAt(b.x, b.y + 1, b.z));
    }
    if (line) {
      const o = line,
        w = wet(world.id(floor(o.x), floor(o.y), floor(o.z)));
      if (w) {
        const top = floor(o.y) + 0.84;
        o.vx = o.vz = 0;
        o.wait -= d * (st.rain > 0.5 ? 1.5 : 1);
        if (o.bite > 0) {
          o.bite -= d;
          if (o.bite <= 0) o.wait = 4 + R() * 9;
        } else if (o.wait < 0) {
          o.bite = 1.1;
          tunes.sfx('bite');
          for (let i = 0; i < 9; i++)
            dust.add({
              x: o.x + (R() - 0.5) * 0.4,
              y: top,
              z: o.z + (R() - 0.5) * 0.4,
              vy: 1 + R() * 2,
              g: 8,
              s: 0.06,
              life: 0.5,
              r: 0.9,
              G: 1,
              b: 1,
            });
        }
        o.y = lerp(o.y, top - (o.bite > 0 ? 0.28 + sin(clock * 30) * 0.07 : 0) + sin(clock * 2) * 0.02, min(1, d * 9));
      } else {
        o.vy -= 16 * d;
        const h = SOLID[world.id(floor(o.x + o.vx * d), floor(o.y + o.vy * d), floor(o.z + o.vz * d))];
        if (h) o.vx = o.vz = o.vy = 0;
        o.x += o.vx * d;
        o.y += o.vy * d;
        o.z += o.vz * d;
      }
      o.m.position.set(o.x, o.y, o.z);
      o.k.uniforms.uL.value.set(...lightAt(o.x, o.y + 0.5, o.z));
      const p = o.s.geometry.attributes.position;
      p.setXYZ(0, P.x + cos(P.yaw) * 0.35 - sin(P.yaw) * 0.9, P.y + P.eye + 0.28, P.z - sin(P.yaw) * 0.35 - cos(P.yaw) * 0.9);
      p.setXYZ(1, o.x, o.y + 0.08, o.z);
      p.needsUpdate = true;
      if (hypot(o.x - P.x, o.z - P.z) > 26 || inv[st.sel]?.i !== B.rod) reel();
    }
    if (pack && pack.d === world.d && hypot(P.x - pack.x, P.y - pack.y, P.z - pack.z) < 1.8 && !dead) {
      for (const o of pack.items) {
        if (isSuit(o.i) && !gear[slotOf(o.i)]) gear[slotOf(o.i)] = o;
        else {
          const left = give(o, 1);
          if (left) spill(P.x, P.y + 1, P.z, { ...o, n: left });
        }
      }
      pack = null;
      tunes.sfx('open');
      say('You have your things back');
    }
  }
  // The pack you leave behind when you die
  const packC = new Clay();
  packC.ball(0, 0.3, 0, 0.34, shade('#b5673a', '#5c3426'), { ry: 0.32, rz: 0.26 });
  packC.tube(
    [
      [-0.2, 0.6, 0.05, 0.05],
      [0, 0.68, 0.05, 0.05],
      [0.2, 0.6, 0.05, 0.05],
    ],
    '#e9c06a',
  );
  packC.block(0, 0.28, -0.25, 0.36, 0.24, 0.12, shade('#c98a5a', '#7a4a34'));
  packC.tube(
    [
      [-0.3, 0.72, 0, 0.1],
      [0.3, 0.72, 0, 0.1],
    ],
    shade('#4b8f8a', '#2a4f5c'),
  );
  const packK = look.skin(),
    packM = new THREE.Mesh(packC.geo(), packK);
  packM.visible = false;
  groups.life.add(packM);

  /* Sparks from fires near you, drips, fireflies, rain and snow */
  let ambT = 0;
  function ambience(d) {
    ambT -= d;
    const px = floor(P.x),
      py = floor(P.y),
      pz = floor(P.z);
    if (ambT < 0) {
      ambT = fx ? 0.05 : 0.12;
      for (let e = 0; e < (fx > 1 ? 90 : 45); e++) {
        const x = px + ((R() * 25) | 0) - 12,
          y = py + ((R() * 13) | 0) - 5,
          z = pz + ((R() * 25) | 0) - 12,
          v = world.at(x, y, z),
          i = v & 1023;
        if (i === B.torch || i === B.fire || (i === B.brazier && v >> 10)) {
          const m = v >> 10,
            w = i === B.torch && m ? FLAT[(m - 1) & 3] : [0, 0];
          dust.add({
            x: x + 0.5 - w[0] * 0.2 + (R() - 0.5) * (i === B.torch ? 0.08 : 0.5),
            y: y + (i === B.torch ? 0.85 : 0.5),
            z: z + 0.5 - w[1] * 0.2 + (R() - 0.5) * (i === B.torch ? 0.08 : 0.5),
            vy: 0.7 + R(),
            s: 0.035,
            life: 0.7,
            r: 1,
            G: 0.65,
            b: 0.25,
          });
          if (i === B.fire) dust.add({ x: x + 0.5, y: y + 0.8, z: z + 0.5, vx: 0.2, vy: 1, s: 0.22, life: 2.2, r: 0.5, G: 0.5, b: 0.55, a: 0.22 });
        } else if (i === B.kiln && v >> 13)
          dust.add({ x: x + 0.5, y: y + 1.05, z: z + 0.5, vy: 0.9, s: 0.16, life: 1.8, r: 0.4, G: 0.4, b: 0.45, a: 0.3 });
        else if (i === B.magma && !world.at(x, y + 1, z) && R() < 0.3)
          dust.add({ x: x + R(), y: y + 0.9, z: z + R(), vy: 1.5 + R() * 2.5, g: 4, s: 0.06, life: 1.1, r: 1, G: 0.55, b: 0.2 });
        else if (i === B.crystal || i === B.glowcap || i === B.glowFlesh)
          R() < 0.4 && dust.add({ x: x + R(), y: y + R(), z: z + R(), vy: 0.25, s: 0.03, life: 1.8, r: 0.5, G: 0.95, b: 1 });
        else if (i === B.gatelight) dust.add({ x: x + R(), y: y + 0.8, z: z + R(), vy: 0.8, s: 0.05, life: 1.2, r: 0.6, G: 0.6, b: 1 });
        else if (i === B.sunLeaf && R() < 0.3) dust.add({ x: x + R(), y, z: z + R(), vy: -0.4, vx: 0.3, s: 0.05, life: 3, r: 1, G: 0.85, b: 0.45 });
        else if (i === B.nest) dust.add({ x: x + R(), y: y + 1, z: z + R(), vy: 0.6, s: 0.08, life: 1, r: 0.55, G: 0.3, b: 0.9, a: 0.6 });
      }
      const T2 = dayT(),
        b = world.biome(P.x, P.z);
      if (fx && !world.d && !st.rain && T2 > 0.47 && T2 < 0.98 && (b === 2 || b === 3 || b === 6 || b === 9) && R() < 0.35) {
        const x = P.x + (R() - 0.5) * 26,
          z = P.z + (R() - 0.5) * 26,
          y = world.top(x, z);
        if (abs(y - P.y) < 8)
          dust.add({
            x,
            y: y + 0.3 + R() * 1.6,
            z,
            vx: (R() - 0.5) * 0.7,
            vy: (R() - 0.3) * 0.3,
            vz: (R() - 0.5) * 0.7,
            s: 0.045,
            life: 3.5,
            r: 0.85,
            G: 1,
            b: 0.4,
          });
      }
      if (world.d && R() < 0.6)
        dust.add({
          x: P.x + (R() - 0.5) * 30,
          y: P.y + (R() - 0.3) * 12,
          z: P.z + (R() - 0.5) * 30,
          vy: 0.3,
          s: 0.04,
          life: 4,
          r: 0.8,
          G: 0.5,
          b: 1,
          a: 0.5,
        });
    }
    if (st.rain > 0.15 && !world.d) {
      const n = st.rain * [2, 4, 7, 10][fx],
        cold = world.biome(P.x, P.z) === 4;
      for (let i = 0; i < n; i++) {
        const x = P.x + (R() - 0.5) * 24,
          z = P.z + (R() - 0.5) * 24,
          y = P.y + 6 + R() * 8;
        if (world.light(x, y, z)[0] < 15 || world.light(x, min(y, world.top(x, z) + 0.1), z)[0] < 13) continue;
        cold
          ? dust.add({ x, y: y - 4, z, vx: 0.6, vy: -2.2, vz: R() - 0.5, s: 0.05, life: 4, r: 1, G: 1, b: 1, a: 0.9, g: 0.001 })
          : dust.add({
              x,
              y,
              z,
              vy: -24,
              g: 5,
              s: 1,
              life: 0.9,
              kind: 2,
              r: 0.78,
              G: 0.86,
              b: 0.98,
              a: 0.75,
              splash: p => {
                if (R() < 0.4) dust.add({ x: p.x, y: p.y + 0.05, z: p.z, vy: 1.3, g: 9, s: 0.035, life: 0.25, r: 0.8, G: 0.9, b: 1, a: 0.7 });
              },
            });
      }
      if (st.rain > 0.9 && R() < d * 0.025) {
        flash = -0.8;
        tunes.sfx('thunder');
      }
    }
    dust.tick(d, (x, y, z) => {
      const i = world.id(floor(x), floor(y), floor(z));
      return OPAQUE[i] || wet(i);
    });
  }

  /* One step of the game */
  function update(d, K) {
    clock += d;
    const tap = k => K[k] && !was[k];
    U.uTime.value = clock;
    if (P.arrive) {
      world.focus(P.arrive[0], 50, P.arrive[1], d);
      arrive();
      remember(K);
      return;
    }
    world.focus(P.x, P.y, P.z, d);
    if (!world.ready(P.x, P.z)) {
      remember(K);
      return;
    }
    if (!placed) {
      [P.x, P.y, P.z] = footing(P.x, P.z);
      P.high = P.y;
      placed = true;
      if (!data.pos) home = [P.x, P.y, P.z];
      world.near(1);
    }
    if (owed.length) {
      for (const o of owed) {
        const n = give(o, 1);
        if (n) spill(P.x, P.y + 1, P.z, { ...o, n });
      }
      owed = [];
    }
    if (over) dawnTick(d);
    if (sleep) {
      sleep += d;
      if (sleep > 2.2) {
        sleep = 0;
        if (st.time > DAY * 0.3) st.days++;
        st.time = DAY * 0.015;
        st.wetT = max(st.wetT, 120);
        st.rain = 0;
        heal(12);
        st.food = max(1, st.food - 2);
        world.grow(P.x, P.y, P.z, 24000, 0);
        for (const [k, t] of tiles) if (!t.items) for (let i = 0; i < 30; i++) cookKiln(k, t, 8.01);
        beasts.morning();
        done('bed');
        say(`Day ${st.days + 1}`);
      }
      remember(K);
      others(d);
      return;
    }
    hurtT -= d;
    coolT -= d;
    useT -= d;
    digT -= d;
    swing = max(0, swing - d * 4.2);
    shake = max(0, shake - d * 1.4);
    flash = flash > 0 ? max(0, flash - d * 1.3) : min(0, flash + d * 2.4);
    tipT -= d;
    placeT -= d;
    if (sayQ[0] && (sayQ[0][1] -= d) < 0) sayQ.shift();
    if (!dead) {
      ride ? sail(d, K) : walk(d, K);
      gateway(d);
    }
    if (K.n) {
      if (st.sel !== K.n - 1) {
        st.sel = K.n - 1;
        named();
      }
    }
    const e = eye(),
      v = facing(),
      reach = build ? 6.5 : 5;
    aim = dead || ride ? null : world.ray(e, v, reach);
    foe = null;
    if (!dead) {
      const b = beasts.ray(e, v, 3.7);
      if (b && (!aim || b.t < aim.t + 0.1)) {
        foe = b.b;
      }
    }
    const bt = boatAt(e, v);
    hint = bt ? 'Climb in' : verb(aim, foe);
    if (tap('alt') && bt) {
      if (K.duck) {
        boats.splice(boats.indexOf(bt), 1);
        bt.m.removeFromParent();
        bt.k.dispose();
        give({ i: B.boat, n: 1 });
      } else {
        ride = bt;
        bt.py = bt.yaw;
      }
      remember(K);
      return;
    }
    if (K.fire && !was.fire && bt) {
      boats.splice(boats.indexOf(bt), 1);
      bt.m.removeFromParent();
      bt.k.dispose();
      spill(bt.x, bt.y + 0.5, bt.z, { i: B.boat, n: 1 });
    }
    const o = inv[st.sel];
    blocking = false;
    if (!dead) {
      strike(d, K);
      if (K.alt) use(K);
      if (chew) {
        if (K.alt && o && INFO[o.i]?.eat) {
          chew += d;
          if (floor(chew * 5) !== floor((chew - d) * 5)) {
            tunes.sfx('chew');
            for (let i = 0; i < 3; i++)
              dust.add({
                x: e.x + v.x * 0.5,
                y: e.y - 0.15 + v.y * 0.5,
                z: e.z + v.z * 0.5,
                vx: (R() - 0.5) * 1.5,
                vy: R(),
                vz: (R() - 0.5) * 1.5,
                g: 8,
                s: 0.025,
                life: 0.5,
                r: 0.9,
                G: 0.7,
                b: 0.4,
              });
          }
          if (chew > 1.15) eat(o);
        } else chew = 0;
      }
      if (draw) {
        if (K.alt && o?.i === B.bow) draw += d * 1.4;
        else {
          if (draw > 0.25 && o?.i === B.bow && (build || count(B.arrow))) {
            const p = min(1, draw),
              s = 14 + p * 26;
            if (!build) take(B.arrow, 1);
            shoot({
              kind: 'arrow',
              x: e.x + v.x * 0.4,
              y: e.y - 0.08,
              z: e.z + v.z * 0.4,
              vx: v.x * s,
              vy: v.y * s,
              vz: v.z * s,
              g: 13,
              dmg: 2.5 + p * 7,
              mine: 1,
              burn: o.g === B.ruby ? 4 : 0,
              life: 8,
            });
            wear(o);
            tunes.sfx('shot');
            swing = 0.6;
          }
          draw = 0;
        }
      }
      if (
        K.alt &&
        (gear[4]?.i === B.buckler || o?.i === B.buckler) &&
        !chew &&
        !draw &&
        (o?.i === B.buckler || !o || (isTool(o.i) && kindOf(o.i) !== 4)) &&
        !hint
      )
        blocking = true;
      if (tap('drop') || tap('q')) toss(K.shift);
      if (tap('e')) ui.bag();
      if (tap('map')) ui.map();
      if (tap('log')) ui.log();
      if (tap('r') && o?.i === B.rod && line) reel();
    }
    frameUp();
    pass(d);
    world.tick(d, P.x, P.y, P.z, st.rain > 0.5 && !world.d ? 1 : 0);
    others(d);
    beasts.update(d);
    ambience(d);
    const l = world.light(P.x, P.y + P.eye, P.z),
      open = world.d ? 0 : l[0] / 15;
    cave += ((world.d ? 1 : 1 - clamp(open * 1.6, 0, 1)) - cave) * min(1, d * 1.6);
    tunes.update(d, { cave, dim: world.d, night: night(), rain: st.rain * open, boss: beasts.boss, danger: beasts.danger(18), water: P.under });
    where(d);
    st.rainOn = st.rain > 0.5 && open > 0.9;
    remember(K);
  }
  const remember = K => {
      for (const k of ['a', 'e', 'q', 'r', 'fire', 'alt', 'drop', 'map', 'log', 'duck', 'shift']) was[k] = K[k];
    },
    named = () => {
      const o = inv[st.sel];
      tip = o ? nameOf(o) : '';
      tipT = 1.4;
      chew = draw = 0;
      dig = null;
    };
  const boatAt = (e, v) => {
    if (ride || foe) return null;
    for (const b of boats)
      if (b.d === world.d && b.m) {
        const t = (b.x - e.x) * v.x + (b.y + 0.3 - e.y) * v.y + (b.z - e.z) * v.z;
        if (t > 0 && t < 3.6 && hypot(e.x + v.x * t - b.x, e.y + v.y * t - b.y - 0.3, e.z + v.z * t - b.z) < 0.7 && (!aim || t < aim.t + 0.5))
          return b;
      }
    return null;
  };
  function eat(o) {
    const f = INFO[o.i];
    chew = 0;
    st.food = min(20, st.food + f.eat);
    st.full = min(5, max(0, st.full) + f.eat * 0.35);
    if (f.risk && R() < f.risk) {
      st.food = max(0, st.food - 4);
      say('That did not agree with you');
    }
    if (f.buff) st.buffs[f.buff[0]] = f.buff[1];
    if (f.eat > 5) heal(1);
    useUp();
    tunes.sfx('gulp');
  }
  function toss(all) {
    const o = inv[st.sel];
    if (!o) return;
    const n = all ? o.n : 1,
      v = facing(),
      e = eye();
    spill(e.x + v.x * 0.5, e.y - 0.3, e.z + v.z * 0.5, { ...o, n }, [v.x * 6, v.y * 6 + 1.5, v.z * 6]);
    drops[drops.length - 1].wait = 1.4;
    o.n -= n;
    if (o.n <= 0) inv[st.sel] = null;
    swing = 0.7;
    tunes.sfx('toss');
  }
  function dawnTick(d) {
    const o = over;
    o.t += d;
    if (o.t < 9) {
      if (R() < d * 40)
        dust.add({
          x: o.x + 0.5 + (R() - 0.5) * 2,
          y: o.y + 1,
          z: o.z + 0.5 + (R() - 0.5) * 2,
          vy: 1 + R() * 3,
          s: 0.08,
          life: 1.6,
          r: 1,
          G: 0.85,
          b: 0.4,
        });
      shake = max(shake, o.t * 0.02);
      return;
    }
    if (!o.up) {
      o.up = 1;
      world.put(o.x, o.y + 1, o.z, 0, true);
      world.raise('sun', o.x, o.y, o.z, 7);
      suns.push([o.x, o.y, o.z]);
      flash = -2.4;
      tunes.sfx('dawn');
      beasts.dawn(o.x, o.z);
      if (hypot(P.x - o.x - 0.5, P.z - o.z - 0.5) < 3) {
        P.x = o.x + 5.5;
        P.y = world.top(P.x, P.z) + 0.1;
      }
    }
    if (o.t > 13) {
      over = null;
      done('sun');
      ui.ending();
    }
  }
  function where(d) {
    // the name of the place you have just walked into
    if ((tick += d) < 1.2) return;
    tick = 0;
    if (gear.slice(0, 4).some(Boolean)) done('suit');
    let n = world.d
      ? BIOMES[world.biome(P.x, P.z)]
      : cave > 0.8 && P.y < SEA - 4
        ? P.y < 22
          ? 'The deep dark'
          : 'Caves'
        : BIOMES[world.biome(P.x, P.z)];
    if (!world.d) {
      const h = L.nearHamlet(P.x, P.z);
      if (h && hypot(h[0] - P.x, h[1] - P.z) < 34 && cave < 0.5) n = 'Burrowfolk hamlet';
    }
    if (n !== place) {
      place = n;
      placeT = 3.5;
    }
    if (world.d) {
      const a = L.nearAltar(P.x, P.z);
      if (hypot(a[0] - P.x, a[1] - P.z) < 16) done('altar');
    }
  }

  /* Drawing */
  function render(g, q) {
    const a = shake * shake,
      sx = (R() - 0.5) * a * 0.25,
      sy = (R() - 0.5) * a * 0.25;
    cam.position.set(
      P.x + sx + cos(P.yaw) * sin(bob) * 0.02,
      P.y + P.eye - (P.lift || 0) + abs(cos(bob)) * 0.035 * (P.ground ? 1 : 0) + sy,
      P.z - sin(P.yaw) * sin(bob) * 0.02,
    );
    cam.rotation.set(P.pitch, P.yaw, sin(bob) * 0.0025 + (hurtT > 0 ? sin(hurtT * 9) * 0.02 : 0) + (sleep ? min(1, sleep) * 0.5 : 0));
    if (dead) {
      cam.position.y = P.y + 0.4;
      cam.rotation.z = 0.9;
    }
    const fov = 72 + (P.run ? 6 : 0) + (P.glide ? 8 : 0) - (draw > 0 ? min(1, draw) * 12 : 0);
    if (abs(cam.fov - fov) > 0.1) {
      cam.fov += (fov - cam.fov) * 0.15;
      cam.updateProjectionMatrix();
    }
    const o = inv[st.sel],
      glow = max(gleam(o), gear[4]?.i === B.lantern ? 15 : gear[4] ? gleam(gear[4]) : 0);
    lamp.v += (glow - lamp.v) * 0.2;
    U.uHand.value.set(P.x + cos(P.yaw) * 0.3, P.y + 1.3, P.z - sin(P.yaw) * 0.3, lamp.v > 0.5 ? lamp.v * 0.95 : 0);
    U.uHandCol.value.setRGB(1, 0.6, 0.3).multiplyScalar(1.5 * (0.95 + sin(clock * 11) * 0.025 + sin(clock * 7.3) * 0.025));
    if (o && (o.i === B.glowcap || o.i === B.crystal || o.i === B.glimmer) && gear[4]?.i !== B.lantern) U.uHandCol.value.setRGB(0.35, 0.85, 1);
    look.sky(
      dayT(),
      st.rain,
      world.d,
      (world.d ? 0.3 : 0.035 + 0.012 * U.uDay.value) + (st.buffs.owl ? 0.3 : 0),
      cave * (world.d ? 1 : clamp((SEA + 6 - P.y) / 12, 0, 1)),
    );
    U.uFog.value.set(far * C * (world.d ? 0.3 : 0.6 - st.rain * 0.2), far * C * 0.97);
    U.uWind.value = 1 + st.rain * 1.8;
    if (pack && pack.d === world.d) {
      packM.visible = true;
      packM.position.set(pack.x, pack.y + 0.1 + sin(clock * 2) * 0.06, pack.z);
      packM.rotation.y = clock * 0.6;
      packK.uniforms.uL.value.set(...lightAt(pack.x, pack.y + 0.5, pack.z).map(v => max(v, 0.4)));
      if (R() < 0.1) dust.add({ x: pack.x, y: pack.y + 1, z: pack.z, vy: 2.5, s: 0.09, life: 3, r: 1, G: 0.8, b: 0.4 });
    } else packM.visible = false;
    icons.need(inv.slice(0, 9));
    icons.need([gear[4]]);
    hand.set(o);
    const near = lightAt(P.x, P.y + P.eye, P.z);
    near[2] = max(near[2], 0.3);
    hand.tick(near, 0);
    look.draw(cam.position, dead || sleep ? null : hand);
    hud(g); // (the .3 above: your own hand is never quite black)
  }
  const BRASS = '#d9ae68',
    INK = 'rgba(20,17,38,.78)',
    font = (g, s, w = 600) => {
      g.font = `${w} ${s}px Barlow, system-ui, sans-serif`;
    },
    words = (g, t, x, y, s, c = '#fff8e6', al = 'left', w) => {
      font(g, s, w);
      g.textAlign = al;
      g.lineWidth = s * 0.2;
      g.strokeStyle = 'rgba(12,9,26,.65)';
      g.lineJoin = 'round';
      g.strokeText(t, x, y);
      g.fillStyle = c;
      g.fillText(t, x, y);
    },
    pill = (g, x, y, w, h, r, f, s, lw = 1.5) => {
      g.beginPath();
      g.roundRect(x, y, w, h, r);
      if (f) {
        g.fillStyle = f;
        g.fill();
      }
      if (s) {
        g.strokeStyle = s;
        g.lineWidth = lw;
        g.stroke();
      }
    };
  function hud(g) {
    g.clearRect(0, 0, W2, H2);
    if (U.uWet.value) {
      g.fillStyle = 'rgba(10,60,80,.18)';
      g.fillRect(0, 0, W2, H2);
    }
    if (flash > 0) {
      const r = g.createRadialGradient(480, 270, 140, 480, 270, 560);
      r.addColorStop(0, 'rgba(180,20,40,0)');
      r.addColorStop(1, `rgba(190,25,45,${min(0.8, flash)})`);
      g.fillStyle = r;
      g.fillRect(0, 0, W2, H2);
    } else if (flash < 0) {
      g.fillStyle = `rgba(255,250,232,${min(1, -flash)})`;
      g.fillRect(0, 0, W2, H2);
    }
    if ((gateT > 0.1 && !P.gated) || P.arrive) {
      const r = g.createRadialGradient(480, 270, 20, 480, 270, 560),
        k = P.arrive ? 1 : min(1, gateT);
      r.addColorStop(0, `rgba(120,220,255,${k * 0.5})`);
      r.addColorStop(1, `rgba(60,20,120,${k})`);
      g.fillStyle = r;
      g.fillRect(0, 0, W2, H2);
      if (P.arrive) words(g, world.d ? 'Going under…' : 'Coming up…', 480, 280, 26, '#fff', 'center');
    }
    if (sleep) {
      g.fillStyle = `rgba(6,5,16,${min(1, sleep)})`;
      g.fillRect(0, 0, W2, H2);
      words(g, 'Sleeping…', 480, 280, 24, '#d8d2ff', 'center');
      return;
    }
    if (!world.ready(P.x, P.z) && !P.arrive) {
      g.fillStyle = '#120f24';
      g.fillRect(0, 0, W2, H2);
      words(g, 'Building the land…', 480, 280, 24, '#fff', 'center');
      return;
    }
    if (dead) return;
    // Aim: a small diamond, with a ring that fills as you eat or draw a bow
    g.strokeStyle = foe ? '#ff9a7a' : 'rgba(255,250,235,.9)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(480, 265.5);
    g.lineTo(484.5, 270);
    g.lineTo(480, 274.5);
    g.lineTo(475.5, 270);
    g.closePath();
    g.stroke();
    const pr = chew ? chew / 1.15 : draw ? min(1, draw) : 0;
    if (pr) {
      g.beginPath();
      g.arc(480, 270, 13, -PI / 2, -PI / 2 + pr * PI * 2);
      g.lineWidth = 3;
      g.strokeStyle = BRASS;
      g.stroke();
    }
    if (hint) words(g, hint, 480, 302, 14, '#ffe9bd', 'center');
    // The belt
    const x0 = 480 - 4.5 * 48;
    pill(g, x0 - 7, 480, 9 * 48 + 14, 54, 18, INK, 'rgba(217,174,104,.55)');
    for (let i = 0; i < 9; i++) {
      const o = inv[i],
        on = i === st.sel,
        x = x0 + i * 48,
        y = on ? 478 : 484;
      if (on) {
        pill(g, x + 1, y - 2, 46, 48, 13, 'rgba(255,214,140,.2)', '#ffd993', 2);
      } else {
        g.fillStyle = 'rgba(255,255,255,.05)';
        g.beginPath();
        g.arc(x + 24, y + 23, 19, 0, PI * 2);
        g.fill();
      }
      if (o) {
        const p = icons.get(o),
          s = on ? 42 : 38;
        if (p) g.drawImage(p, x + 24 - s / 2, y + 22 - s / 2, s, s);
        if (o.n > 1) words(g, String(o.n), x + 43, y + 42, 13, '#fff', 'right', 700);
        const F = lifeOf(o);
        if (F && o.w) {
          const k = 1 - o.w / F;
          g.fillStyle = 'rgba(0,0,0,.5)';
          g.fillRect(x + 9, y + 39, 30, 3);
          g.fillStyle = k > 0.5 ? '#8fe0a0' : k > 0.2 ? '#ffd06a' : '#ff7a5a';
          g.fillRect(x + 9, y + 39, 30 * k, 3);
        }
        if (o.g) {
          g.fillStyle = { [B.ruby]: '#ff5a7a', [B.sapphire]: '#5a9bff', [B.topaz]: '#ffc04a', [B.moonstone]: '#d9c8ff' }[o.g];
          g.beginPath();
          g.arc(x + 10, y + 9, 3, 0, 7);
          g.fill();
        }
      }
    }
    if (gear[4]) {
      pill(g, x0 - 66, 484, 46, 46, 13, INK, 'rgba(217,174,104,.4)');
      const p = icons.get(gear[4]);
      if (p) g.drawImage(p, x0 - 62, 488, 38, 38);
    }
    if (!build) {
      // Your lantern: the flame is your health, the gold arc is food, the blue one is breath.
      // It hangs bottom left, or top right on a touch screen, where the arrow pad would cover it
      const cx = touch ? 896 : 62,
        cy = touch ? 62 : 474,
        h = st.hp / 20,
        low = h < 0.3 ? 0.6 + 0.4 * sin(clock * 8) : 1;
      g.beginPath();
      g.arc(cx, cy, 45, 0, PI * 2);
      g.fillStyle = INK;
      g.fill();
      const arc = (r, k, c, w) => {
        g.lineCap = 'round';
        g.lineWidth = w;
        g.beginPath();
        g.arc(cx, cy, r, PI * 0.75, PI * 2.25);
        g.strokeStyle = 'rgba(255,255,255,.1)';
        g.stroke();
        if (k > 0.004) {
          g.beginPath();
          g.arc(cx, cy, r, PI * 0.75, PI * 0.75 + PI * 1.5 * min(1, k));
          g.strokeStyle = c;
          g.stroke();
        }
      };
      arc(40, h, `rgba(255,${(110 + h * 60) | 0},${70},${low})`, 6);
      arc(31.5, st.food / 20, st.food < 5 ? '#e0a23a' : '#f0cf6a', 5);
      if (st.air < 11.9) arc(48, st.air / 12, '#6fd0ff', 4);
      const f = 6 + h * 9,
        w = sin(clock * 9) * 1.2;
      const gr = g.createRadialGradient(cx, cy + 2, 1, cx, cy + 2, f * 2);
      gr.addColorStop(0, 'rgba(255,220,130,.55)');
      gr.addColorStop(1, 'rgba(255,150,60,0)');
      g.fillStyle = gr;
      g.fillRect(cx - 32, cy - 32, 64, 64);
      g.fillStyle = '#ff9a3c';
      g.beginPath();
      g.moveTo(cx + w, cy - f * 1.25);
      g.quadraticCurveTo(cx + f, cy, cx, cy + f * 0.75);
      g.quadraticCurveTo(cx - f, cy, cx + w, cy - f * 1.25);
      g.fill();
      g.fillStyle = '#fff0b0';
      g.beginPath();
      g.moveTo(cx + w * 0.5, cy - f * 0.5);
      g.quadraticCurveTo(cx + f * 0.5, cy + f * 0.2, cx, cy + f * 0.6);
      g.quadraticCurveTo(cx - f * 0.5, cy + f * 0.2, cx + w * 0.5, cy - f * 0.5);
      g.fill();
      words(g, String(Math.ceil(st.hp)), cx, cy + 34, 15, '#fff', 'center', 700);
      const ar = guard();
      if (ar) {
        if (touch) words(g, `Armour ${Math.round(ar)}`, 838, 34, 13, '#c9d6e4', 'right');
        else words(g, `Armour ${Math.round(ar)}`, 114, 512, 13, '#c9d6e4');
      }
      let bx = 114,
        by = 54;
      for (const k in st.buffs) {
        const n = { mend: 'Mending', breath: 'Water breath', swift: 'Swift', owl: 'Night eyes', cool: 'Fireproof', tough: 'Tough' }[k],
          t = `${n} ${floor(st.buffs[k] / 60)}:${String(floor(st.buffs[k] % 60)).padStart(2, '0')}`;
        if (touch) {
          words(g, t, 838, by, 12, '#a9f0d0', 'right');
          by += 17;
          continue;
        }
        words(g, t, bx, 494, 12, '#a9f0d0');
        font(g, 12);
        bx += g.measureText(t).width + 14;
      }
    } else words(g, st.fly ? 'Building. Flying' : 'Building. Double tap ' + (touch ? 'Jump' : 'space') + ' to fly', 22, 516, 14, '#ffe9bd');
    // Compass, with your bed, your lost pack and fallen stars on it
    {
      const w = 236,
        x = 480 - w / 2,
        y = 10;
      pill(g, x, y, w, 24, 12, 'rgba(20,17,38,.55)', 'rgba(217,174,104,.4)', 1);
      g.save();
      g.beginPath();
      g.rect(x + 8, y, w - 16, 24);
      g.clip();
      const put = (a, t, c, s = 13) => {
        let e = a + P.yaw;
        e = ((((e + PI) % (PI * 2)) + PI * 2) % (PI * 2)) - PI;
        if (abs(e) < 1.25) words(g, t, 480 + e * 92, y + 17, s, c, 'center', 700);
      };
      for (const [t, a] of [
        ['N', 0],
        ['E', PI / 2],
        ['S', PI],
        ['W', -PI / 2],
      ])
        put(a, t, t === 'N' ? '#ffb27a' : '#fff');
      for (let i = 0; i < 8; i++) put((i * PI) / 4 + PI / 8, '·', 'rgba(255,255,255,.5)');
      const to = (p, t, c) => put(Math.atan2(p[0] - P.x, -(p[1] - P.z)), t, c, 15);
      if (spawn && !world.d) to([spawn[0], spawn[2]], '⌂', '#9fe8b0');
      if (pack && pack.d === world.d) to([pack.x, pack.z], '◆', '#ffb04e');
      if (st.star && !world.d && st.star.t === undefined) to([st.star.x, st.star.z], '✦', '#8fe0ff');
      if (world.d) for (const q of gates) if (q[0] === 1) to([q[1], q[3]], '◎', '#a9a0ff');
      if (world.d && (did.ember || count(B.ember))) to(L.nearAltar(P.x, P.z), '▲', '#d08aff');
      g.restore();
    }
    if (placeT > 0 && place && !beasts.boss) {
      g.globalAlpha = min(1, placeT, (3.5 - placeT) * 2);
      g.font = '700 30px "Barlow Condensed", system-ui, sans-serif';
      g.textAlign = 'center';
      g.lineWidth = 5;
      g.strokeStyle = 'rgba(12,9,26,.6)';
      g.strokeText(place, 480, 76);
      g.fillStyle = '#fff3d6';
      g.fillText(place, 480, 76);
      g.globalAlpha = 1;
    }
    if (tipT > 0 && tip) {
      g.globalAlpha = min(1, tipT * 2);
      words(g, tip, 480, 466, 15, '#fff3d6', 'center');
      g.globalAlpha = 1;
    }
    sayQ.forEach(([t, s], i) => {
      g.globalAlpha = i ? 0.7 : min(1, s * 2);
      words(g, t, 480, 118 + i * 24, 17, '#ffe9bd', 'center');
      g.globalAlpha = 1;
    });
    if (!build && st.days < 40) {
      const n = GOALS.find(k => !did[k[0]]);
      if (n) {
        const top = touch ? 54 : 30; // on a phone the frame counter sits over the top of the picture
        words(g, n[1], 18, top, 15, '#fff3d6');
        font(g, 12.5, 500);
        let y = top + 17,
          s = '';
        for (const w of forTouch(n[2], touch).split(' ')) {
          if (g.measureText(s + w).width > 262) {
            words(g, s, 18, y, 12.5, '#d8cfe6', 'left', 500);
            y += 15;
            s = '';
          }
          s += w + ' ';
        }
        words(g, s, 18, y, 12.5, '#d8cfe6', 'left', 500);
      }
    }
    const boss = beasts.boss;
    if (boss) {
      words(g, 'Duskhart', 480, 56, 17, '#ead6ff', 'center', 700);
      pill(g, 280, 64, 400, 15, 7, INK, '#c58aff');
      pill(g, 282, 66, 396 * max(0.01, boss.hp / boss.max), 11, 5, '#a35cff');
    }
  }

  /* Saving */
  function save() {
    const e = {};
    for (const [k, m] of edits) {
      const a = new Uint16Array(m.size * 2);
      let i = 0;
      for (const [p, v] of m) {
        a[i++] = p;
        a[i++] = v;
      }
      e[k] = toText(a);
    }
    const t = {};
    for (const [k, v] of tiles) t[k] = { ...v, on: undefined };
    const pos = dead ? spawn || home : P.arrive ? [P.arrive[0] + 0.5, 90, P.arrive[1] + 0.5] : [P.x, P.y, P.z].map(v => Math.round(v * 100) / 100);
    return {
      v: 3,
      seed: data.seed,
      mode: data.mode,
      dim: dead ? 0 : world.d,
      pos,
      yaw: P.yaw,
      hp: dead ? 20 : st.hp,
      food: st.food,
      full: st.full,
      time: st.time,
      days: st.days,
      rain: st.rain,
      wetT: st.wetT,
      buffs: st.buffs,
      sel: st.sel,
      fly: st.fly,
      starT: st.starT,
      deals: st.deals,
      hart: st.hart,
      star: st.star?.t === undefined ? st.star : null,
      inv,
      gear,
      laid: [...owed, ...ui.laid()],
      spawn,
      home,
      pack,
      did,
      found: [...found],
      been: [...been].slice(-6000),
      gates,
      suns,
      boats: boats.map(({ d, x, y, z, yaw }) => ({ d, x, y, z, yaw })),
      kept: beasts.save(),
      edits: e,
      tiles: t,
      ...(data.oldWorld ? { oldWorld: data.oldWorld } : {}),
    };
  }
  const G = {
    over: '',
    score: 0,
    lock: 1,
    update,
    draw: render,
    E: look,
    look(x, y) {
      if (dead || sleep) return;
      P.yaw -= x * (draw > 0 ? 0.7 : 1);
      P.pitch = clamp(P.pitch - y, -1.55, 1.55);
    },
    wheel(s) {
      st.sel = (st.sel + s + 9) % 9;
      named();
    },
    data: save,
    closePanel() {
      if (ui.close() !== false) panel(null);
    },
    end() {
      if (ended) return;
      ended = true;
      tunes.end();
      beasts.end();
      for (const o of [...drops, ...falls, ...kegs]) o.m.userData.free?.();
      hand.end();
      icons.end();
      forget();
      forge.end();
      look.end();
    },
    dbg: {
      P,
      st,
      inv,
      gear,
      world,
      look,
      beasts,
      tunes,
      ui,
      X,
      drops,
      shots,
      tiles,
      kegs,
      boats,
      falls,
      aim: () => aim,
      foe: () => foe,
      setDown,
      use,
      give,
      take,
      count,
      stations,
      craft,
      gates,
      get pack() {
        return pack;
      },
      get spawn() {
        return spawn;
      },
      get over() {
        return over;
      },
      get dead() {
        return dead;
      },
      sleep: () => sleep,
      line: () => line,
      hint: () => hint,
    },
  };
  return G;
}
