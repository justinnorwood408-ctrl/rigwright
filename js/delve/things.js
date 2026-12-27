// Duskdelve: every block, item and recipe. Nothing here draws, so the land builder can load it in a worker.
export const C = 16,
  Y = 128,
  SEA = 50,
  DAY = 900;
export const ID = {},
  NAME = [],
  KEY = [],
  TEX = []; // KEY[id] = short name, ID[short name] = id
const N = 1024,
  tex = n => {
    let i = TEX.indexOf(n);
    if (i < 0) i = TEX.push(n) - 1;
    return i;
  };

// Shapes a block can have. Anything not a full cube is drawn from boxes or crossed leaves.
export const S = { none: 0, cube: 1, cross: 2, liquid: 3, leaf: 4, boxes: 5, crystal: 6, flat: 7, hang: 8, gate: 9, spike: 10 };
export const SHAPE = new Uint8Array(N),
  SOLID = new Uint8Array(N),
  OPAQUE = new Uint8Array(N),
  SOFT = new Uint8Array(N),
  THIN = new Uint8Array(N).fill(1),
  WARM = new Uint8Array(N),
  COOL = new Uint8Array(N),
  TINT = new Uint8Array(N),
  SPAN = new Uint8Array(N).fill(1),
  LAYER = new Uint8Array(N * 3),
  FALL = new Uint8Array(N),
  OPEN = new Uint8Array(N);
export const HARD = new Float32Array(N),
  TOOL = [],
  NEED = [],
  DROP = [],
  SOUND = [],
  BOXES = [];
const PICK = 0,
  AXE = 1,
  SPADE = 2;

/* t: textures (side top bottom), h: seconds by hand, k: right tool, r: lowest tool tier that gets a drop, d: drops [what, least, most, chance],
   s: shape, g: [warm, cool] light, soft: rounded edges, tint: 1 turf, 2 leaves, 3 paint, w: blocks one picture covers */
function block(id, key, name, o = {}) {
  ID[key] = id;
  NAME[id] = name;
  KEY[id] = key;
  const s = o.s ?? S.cube,
    t = (o.t || key).split(' ');
  SHAPE[id] = s;
  SOLID[id] = (o.solid ?? (s === S.cube || s === S.leaf || s === S.boxes)) ? 1 : 0;
  OPAQUE[id] = (o.opaque ?? s === S.cube) ? 1 : 0;
  SOFT[id] = o.soft ? 1 : 0;
  TINT[id] = o.tint || 0;
  SPAN[id] = o.w || 1;
  FALL[id] = o.fall ? 1 : 0;
  THIN[id] = o.thin || 1;
  WARM[id] = o.g?.[0] || 0;
  COOL[id] = o.g?.[1] || 0;
  OPEN[id] = o.open ? 1 : 0;
  LAYER.set([tex(t[0]), tex(t[1] || t[0]), tex(t[2] || t[1] || t[0])], id * 3);
  HARD[id] = o.h ?? 1;
  TOOL[id] = o.k;
  NEED[id] = o.r;
  SOUND[id] = o.snd || 'stone';
  BOXES[id] = o.b;
  DROP[id] =
    o.d === 0 || (o.d && !o.d.length)
      ? []
      : o.d
        ? Array.isArray(o.d[0])
          ? o.d
          : [typeof o.d === 'string' ? [o.d, 1, 1, 1] : o.d]
        : [[key, 1, 1, 1]];
}
const turn = (b, d) =>
    b.map(([a, y, c, e, Y1, f, ...t]) => {
      for (let i = 0; i < d; i++) [a, c, e, f] = [1 - f, a, 1 - c, e];
      return [a, y, c, e, Y1, f, ...t];
    }),
  px = l => l.map(b => b.map((v, i) => (i < 6 ? v / 16 : v)));

// Ground
block(1, 'turf', 'Turf', { t: 'turfSide turf loam', h: 0.9, k: SPADE, d: 'loam', soft: 1, tint: 1, snd: 'turf' });
block(2, 'loam', 'Loam', { h: 0.75, k: SPADE, soft: 1, w: 2, snd: 'soil' });
block(3, 'slate', 'Slate', { h: 4, k: PICK, r: 0, soft: 1, w: 2 });
block(4, 'sand', 'Shellsand', { h: 0.7, k: SPADE, soft: 1, w: 2, fall: 1, snd: 'sand' });
block(5, 'sandrock', 'Banded sandrock', { t: 'sandrock sand', h: 3, k: PICK, r: 0, soft: 1, w: 2 });
block(6, 'shingle', 'Shingle', {
  h: 0.9,
  k: SPADE,
  soft: 1,
  w: 2,
  fall: 1,
  snd: 'sand',
  d: [
    ['shingle', 1, 1, 0.8],
    ['flint', 1, 1, 0.3],
  ],
});
block(7, 'frost', 'Frosted turf', { t: 'frostSide snow loam', h: 0.9, k: SPADE, d: 'loam', soft: 1, snd: 'snow' });
block(8, 'snow', 'Packed snow', { h: 0.5, k: SPADE, soft: 1, w: 2, snd: 'snow' });
block(9, 'ice', 'Lake ice', { h: 1, k: PICK, soft: 1, w: 2, snd: 'glass' });
block(10, 'clay', 'Blue clay', { h: 0.9, k: SPADE, soft: 1, w: 2, snd: 'soil', d: ['claylump', 4, 4, 1] });
block(11, 'nightrock', 'Nightrock', { h: 8, k: PICK, r: 1, soft: 1, w: 2 });
block(12, 'marble', 'Marble', { h: 4.5, k: PICK, r: 0, soft: 1, w: 2 });
block(13, 'chalk', 'Chalk', { h: 2, k: PICK, r: 0, soft: 1, w: 2 });
block(14, 'firm', 'Firmament', { h: 1e9, w: 2, d: 0 });
block(15, 'chalkflint', 'Flinty chalk', { h: 2, k: PICK, r: 0, soft: 1, w: 2, d: ['flint', 1, 3, 1] });
block(16, 'mud', 'Fen mud', { h: 0.9, k: SPADE, soft: 1, w: 2, snd: 'soil' });
// The Underglow
block(17, 'ash', 'Violet ash', { h: 0.7, k: SPADE, soft: 1, w: 2, snd: 'sand' });
block(18, 'gloomrock', 'Gloomrock', { h: 3, k: PICK, r: 1, soft: 1, w: 2 });
block(19, 'glowmoss', 'Glowmoss', { t: 'glowmossSide glowmoss gloomrock', h: 1.6, k: SPADE, soft: 1, g: [0, 5], snd: 'turf' });
block(20, 'emberrock', 'Emberrock', { h: 6, k: PICK, r: 2, soft: 1, w: 2, g: [9, 0], d: ['heartcoal', 1, 2, 1] });
// Ores
const ore = (id, key, name, base, r, d) => block(id, key, name, { h: base === 'slate' ? 5 : 8, k: PICK, r, d, soft: 1 });
ore(21, 'coalore', 'Coal seam', 'slate', 0, ['coal', 1, 2, 1]);
ore(22, 'copperore', 'Copper ore', 'slate', 0, ['rawcopper', 1, 2, 1]);
ore(23, 'ironore', 'Iron ore', 'slate', 1, ['rawiron', 1, 1, 1]);
ore(24, 'silverore', 'Silver ore', 'slate', 1, ['rawsilver', 1, 2, 1]);
const GEMS = [
  ['ruby', 1, 1, 0.25],
  ['sapphire', 1, 1, 0.25],
  ['topaz', 1, 1, 0.25],
  ['moonstone', 1, 1, 0.25],
];
ore(25, 'geode', 'Geode', 'slate', 2, GEMS);
block(26, 'starore', 'Fallen star', { h: 9, k: PICK, r: 2, g: [0, 9], d: ['star', 1, 2, 1] });
ore(27, 'nightcopper', 'Copper ore', 'night', 1, ['rawcopper', 2, 3, 1]);
ore(28, 'nightiron', 'Iron ore', 'night', 1, ['rawiron', 1, 2, 1]);
ore(29, 'nightsilver', 'Silver ore', 'night', 1, ['rawsilver', 1, 3, 1]);
ore(30, 'nightgeode', 'Geode', 'night', 2, GEMS);
block(31, 'crystal', 'Glimmer crystal', { s: S.crystal, h: 1.5, k: PICK, r: 0, g: [0, 10], d: ['glimmer', 1, 3, 1], snd: 'glass' });
// Trees
export const WOODS = [
  ['hazel', 'Hazel'],
  ['amber', 'Amberwood'],
  ['pine', 'Frostpine'],
  ['cap', 'Capwood'],
];
WOODS.forEach(([k, n], i) => {
  const b = 32 + i * 3;
  block(b, k + 'Log', k === 'cap' ? 'Mushroom stem' : n + ' log', { t: `${k}Bark ${k}Rings`, h: 3, k: AXE, snd: 'wood' });
  k === 'cap'
    ? block(b + 1, 'capFlesh', 'Mushroom cap', {
        t: 'capFlesh capFlesh capGill',
        h: 0.8,
        k: AXE,
        soft: 1,
        w: 2,
        d: [
          ['mushroom', 1, 2, 0.5],
          ['capSeed', 1, 1, 0.06],
        ],
        snd: 'leaf',
      })
    : block(b + 1, k + 'Leaf', n + ' leaves', {
        s: S.leaf,
        h: 0.3,
        tint: 2,
        opaque: false,
        thin: 2,
        d: [[k + 'Seed', 1, 1, 0.07], ['branch', 1, 1, 0.1], ...(k === 'hazel' ? [['nut', 1, 2, 0.08]] : [])],
        snd: 'leaf',
      });
  block(b + 2, k + 'Plank', n + ' planks', { h: 2, k: AXE, snd: 'wood' });
});
block(44, 'glowFlesh', 'Glowcap flesh', {
  t: 'glowFlesh glowFlesh glowGill',
  h: 0.8,
  k: AXE,
  soft: 1,
  w: 2,
  g: [0, 12],
  d: [['glowcap', 1, 2, 0.5]],
  snd: 'leaf',
});
block(45, 'sunLog', 'Sunwood', { t: 'sunBark sunRings', h: 5, k: AXE, g: [8, 0], snd: 'wood' });
block(46, 'sunLeaf', 'Sunleaves', { s: S.leaf, h: 0.3, g: [14, 0], opaque: false, d: 0, snd: 'leaf' });
block(47, 'barrel', 'Thornbarrel', {
  s: S.boxes,
  b: () => px([[3, 0, 3, 13, 13, 13]]),
  t: 'barrel barrelTop',
  h: 0.8,
  d: [
    ['juice', 1, 1, 0.6],
    ['barrel', 1, 1, 0.5],
  ],
  snd: 'leaf',
});
block(48, 'reed', 'River reed', { s: S.cross, h: 0.1, d: ['reed', 1, 1, 1], snd: 'leaf' });
block(49, 'gourd', 'Gourd', {
  s: S.boxes,
  b: () =>
    px([
      [2, 0, 2, 14, 11, 14],
      [7, 11, 7, 9, 14, 9, 'hazelBark'],
    ]),
  t: 'gourd gourdTop',
  h: 1,
  k: AXE,
  snd: 'wood',
});
// Small plants and things lying on the ground
const plant = (id, key, name, d, o = {}) => block(id, key, name, { s: S.cross, h: 0.05, d, snd: 'leaf', open: 1, ...o });
plant(
  50,
  'tuft',
  'Meadow grass',
  [
    ['fibre', 1, 1, 0.55],
    ['grainSeed', 1, 1, 0.12],
  ],
  { tint: 1 },
);
plant(51, 'fern', 'Fern', [['fibre', 1, 2, 0.8]], { tint: 1 });
plant(52, 'bell', 'Lanternbell');
plant(53, 'petal', 'Sunpetal');
plant(54, 'thimble', 'Red thimble');
plant(55, 'bush', 'Berry bush', [['berry', 1, 2, 1]], { h: 0.4, open: 0 });
plant(56, 'glowcap', 'Glowcap', undefined, { g: [0, 7] });
plant(57, 'kelp', 'Ribbon kelp', [['fibre', 1, 2, 1]]);
plant(58, 'coral', 'Fan coral');
block(59, 'rootlet', 'Hanging rootlets', { s: S.hang, h: 0.05, d: [['fibre', 1, 1, 1]], snd: 'leaf', open: 1 });
block(60, 'litter', 'Fallen branch', { s: S.flat, h: 0.02, d: ['branch', 1, 1, 1], open: 1, snd: 'wood' });
block(61, 'flintlit', 'Loose flint', { s: S.flat, h: 0.02, d: ['flint', 1, 1, 1], open: 1 });
block(62, 'pad', 'Raftleaf', { s: S.flat, h: 0.05, snd: 'leaf', open: 1 });
plant(63, 'dry', 'Dry grass', [['fibre', 1, 1, 0.5]]);
plant(64, 'ashbean', 'Ashbean', [['ashbean', 1, 1, 1]], { g: [4, 0] });
const crop = (id, key, name, t, ripe, young) => block(id, key, name, { s: S.cross, t, h: 0.05, d: [], snd: 'leaf', open: 1 });
crop(65, 'grainCrop', 'Grain', 'grain0');
crop(66, 'rootCrop', 'Sunroot', 'root0');
crop(67, 'cottonCrop', 'Cotton', 'cotton0');
export const CROPS = {
    65: [
      ['grain', 2, 3],
      ['grainSeed', 1, 3],
    ],
    66: [
      ['sunroot', 2, 4],
      ['sunroot', 0, 1],
    ],
    67: [
      ['cotton', 2, 3],
      ['cottonSeed', 1, 2],
    ],
  },
  SOWN = { 65: 'grainSeed', 66: 'sunroot', 67: 'cottonSeed' };
for (const k of ['grain', 'root', 'cotton']) for (let i = 0; i < 4; i++) tex(k + i);
tex('bushRipe');
block(68, 'tilled', 'Tilled loam', { t: 'loam tilled loam', h: 0.75, k: SPADE, d: 'loam', snd: 'soil' });
block(69, 'water', 'Water', { s: S.liquid, h: 1e9, thin: 2, d: 0, solid: false, open: 1 });
block(70, 'magma', 'Magma', { s: S.liquid, h: 1e9, g: [14, 0], d: 0, solid: false, open: 1 });
// Made by hand
block(71, 'slateBrick', 'Slate bricks', { h: 4, k: PICK, r: 0 });
block(72, 'slateFlat', 'Polished slate', { h: 4, k: PICK, r: 0 });
block(73, 'clayBrick', 'Clay bricks', { h: 4, k: PICK, r: 0 });
block(74, 'marbleTile', 'Marble tiles', { h: 4.5, k: PICK, r: 0 });
block(75, 'nightBrick', 'Nightrock bricks', { h: 8, k: PICK, r: 1 });
block(76, 'sandTile', 'Sandrock tiles', { h: 3, k: PICK, r: 0 });
block(77, 'glass', 'Glass', { h: 0.6, opaque: false, snd: 'glass' });
export const PAINTS = [
  ['White', '#f1ede4'],
  ['Red', '#c8443a'],
  ['Orange', '#e08a34'],
  ['Yellow', '#e9c545'],
  ['Green', '#5e9b4c'],
  ['Teal', '#3c8f8c'],
  ['Blue', '#3e67b1'],
  ['Violet', '#7d58a8'],
  ['Pink', '#e08fae'],
  ['Grey', '#77797f'],
  ['Brown', '#80573a'],
  ['Black', '#2b2c33'],
];
block(78, 'plaster', 'plaster', { h: 1.8, k: PICK, tint: 3, w: 2 });
block(79, 'felt', 'felt', { h: 0.8, tint: 3, snd: 'turf' });
block(80, 'thatch', 'Thatch', { h: 0.8, snd: 'turf' });
block(81, 'rune', 'Rune brick', { h: 8, k: PICK, r: 1, g: [0, 4] });
block(82, 'lamp', 'Glimmer lamp', { h: 0.8, g: [15, 0], snd: 'glass' });
block(83, 'silverBlock', 'Silver block', { h: 5, k: PICK, r: 1 });
block(84, 'copperBlock', 'Copper block', { h: 5, k: PICK, r: 0 });
block(85, 'ironBlock', 'Iron block', { h: 6, k: PICK, r: 1 });
block(86, 'skyBlock', 'Skysteel block', { h: 9, k: PICK, r: 2, g: [0, 5] });
// Workstations and furniture. The lowest two bits of a block's extra number are the way it faces.
const facing = l => m => turn(px(l), m & 3),
  box = (id, key, name, l, o) => block(id, key, name, { s: S.boxes, b: facing(l), h: 2.2, k: AXE, snd: 'wood', opaque: false, ...o });
box(
  87,
  'bench',
  'Workbench',
  [
    [0, 12, 0, 16, 16, 16, 'benchTop', 'benchTop'],
    [1, 0, 1, 4, 12, 4],
    [12, 0, 1, 15, 12, 4],
    [1, 0, 12, 4, 12, 15],
    [12, 0, 12, 15, 12, 15],
    [2, 4, 2, 14, 6, 14],
    [3, 16, 9, 8, 18, 12, 'ironBlock', 'ironBlock'],
    [11, 16, 3, 12, 17, 10, 'hazelBark', 'hazelBark'],
  ],
  { t: 'hazelPlank' },
);
box(
  88,
  'kiln',
  'Clay kiln',
  [
    [1, 0, 1, 15, 9, 15],
    [3, 9, 3, 13, 13, 13],
    [6, 13, 6, 10, 16, 10],
    [4, 1, 0, 12, 7, 1.02, 'kilnMouth', 'kiln'],
  ],
  { t: 'kiln', k: PICK, h: 4, r: 0, snd: 'stone' },
);
box(
  89,
  'fire',
  'Campfire',
  [
    [1, 0, 3, 15, 3, 6],
    [1, 0, 10, 15, 3, 13],
    [3, 3, 1, 6, 6, 15],
    [10, 3, 1, 13, 6, 15],
  ],
  { t: 'hazelBark hazelRings', h: 1, g: [14, 0], d: ['branch', 1, 3, 1] },
);
box(
  90,
  'pot',
  'Cookpot',
  [
    [3, 3, 3, 13, 12, 13],
    [2, 12, 2, 14, 13.5, 14],
    [1, 0, 1, 3, 10, 3, 'ironBlock', 'ironBlock'],
    [13, 0, 13, 15, 10, 15, 'ironBlock', 'ironBlock'],
    [1, 0, 13, 3, 10, 15, 'ironBlock', 'ironBlock'],
    [13, 0, 1, 15, 10, 3, 'ironBlock', 'ironBlock'],
    [4, 0, 4, 12, 1.5, 12, 'emberrock', 'emberrock'],
  ],
  { t: 'potSide potTop', k: PICK, r: 0, g: [9, 0], snd: 'metal' },
);
box(
  91,
  'anvil',
  'Anvil',
  [
    [3, 0, 2, 13, 3, 14],
    [5, 3, 4, 11, 8, 12],
    [3, 8, 0, 13, 13, 16],
  ],
  { t: 'anvil', k: PICK, r: 0, h: 6, snd: 'metal' },
);
box(
  92,
  'gembench',
  'Gem bench',
  [
    [1, 0, 1, 15, 3, 15, 'marbleTile', 'marbleTile'],
    [4, 3, 4, 12, 9, 12, 'marbleTile', 'marbleTile'],
    [1, 9, 1, 15, 12, 15],
    [6, 12, 6, 10, 16, 10, 'crystalFace', 'crystalFace'],
  ],
  { t: 'silverBlock', k: PICK, r: 0, g: [0, 8], snd: 'stone' },
);
box(
  93,
  'crate',
  'Crate',
  [
    [1, 0, 1, 15, 13, 15],
    [0.5, 11, 0.5, 15.5, 14, 15.5, 'crateLid', 'crateLid'],
    [6.5, 9, 0, 9.5, 12, 1, 'ironBlock', 'ironBlock'],
  ],
  { t: 'crate crateLid' },
);
block(94, 'bed', 'Bed', {
  s: S.boxes,
  t: 'felt hazelPlank',
  opaque: false,
  h: 1,
  k: AXE,
  snd: 'wood',
  b: m =>
    turn(
      px(
        m & 4
          ? [
              [0, 3, 0, 16, 9, 16, 'felt', 'quilt'],
              [0, 0, 0, 2, 12, 2, 'hazelPlank', 'hazelPlank'],
              [14, 0, 0, 16, 12, 2, 'hazelPlank', 'hazelPlank'],
              [2, 9, 3, 14, 12, 9, 'pillow', 'pillow'],
              [0, 6, 0, 16, 14, 1.5, 'hazelPlank', 'hazelPlank'],
            ]
          : [
              [0, 3, 0, 16, 9, 16, 'quilt', 'quilt'],
              [0, 0, 14, 2, 5, 16, 'hazelPlank', 'hazelPlank'],
              [14, 0, 14, 16, 5, 16, 'hazelPlank', 'hazelPlank'],
            ],
      ),
      m & 3,
    ),
});
box(
  95,
  'keg',
  'Blast keg',
  [
    [3, 0, 3, 13, 14, 13],
    [2.5, 3, 2.5, 13.5, 5, 13.5, 'ironBlock', 'ironBlock'],
    [2.5, 9, 2.5, 13.5, 11, 13.5, 'ironBlock', 'ironBlock'],
    [7.5, 14, 7.5, 8.5, 16, 8.5, 'felt', 'felt'],
  ],
  { t: 'kegSide pineRings', h: 0.6 },
);
block(96, 'ladder', 'Ladder', {
  s: S.boxes,
  solid: false,
  opaque: false,
  t: 'hazelPlank',
  h: 0.7,
  k: AXE,
  snd: 'wood',
  b: m =>
    turn(
      px([
        [1, 0, 14, 3, 16, 16],
        [13, 0, 14, 15, 16, 16],
        [3, 2, 14.5, 13, 4, 15.5],
        [3, 7, 14.5, 13, 9, 15.5],
        [3, 12, 14.5, 13, 14, 15.5],
      ]),
      m & 3,
    ),
});
block(97, 'torch', 'Torch', {
  s: S.boxes,
  solid: false,
  opaque: false,
  t: 'hazelBark',
  h: 0.05,
  g: [13, 0],
  snd: 'wood',
  b: m =>
    m
      ? turn(
          px([
            [7, 4, 10, 9, 12, 12.5],
            [6.5, 12, 9.5, 9.5, 15, 12.5, 'flame', 'flame'],
            [6.5, 5, 12, 9.5, 7, 16, 'ironBlock', 'ironBlock'],
          ]),
          (m - 1) & 3,
        )
      : px([
          [7, 0, 7, 9, 9, 9],
          [6.5, 9, 6.5, 9.5, 12.5, 9.5, 'flame', 'flame'],
        ]),
});
block(98, 'lantern', 'Lantern', {
  s: S.boxes,
  solid: false,
  opaque: false,
  t: 'copperBlock',
  h: 0.5,
  g: [15, 0],
  snd: 'metal',
  b: m =>
    px(
      m
        ? [
            [5, 3, 5, 11, 4, 11],
            [5.5, 4, 5.5, 10.5, 10, 10.5, 'flame', 'flame'],
            [5, 10, 5, 11, 12, 11],
            [7.5, 12, 7.5, 8.5, 16, 8.5, 'ironBlock', 'ironBlock'],
          ]
        : [
            [4.5, 0, 4.5, 11.5, 1.5, 11.5],
            [5.5, 1.5, 5.5, 10.5, 8, 10.5, 'flame', 'flame'],
            [4.5, 8, 4.5, 11.5, 10, 11.5],
            [7, 10, 7, 9, 12, 9],
          ],
    ),
});
box(
  99,
  'table',
  'Table',
  [
    [0, 13, 0, 16, 16, 16],
    [6, 0, 6, 10, 13, 10, 'hazelBark', 'hazelBark'],
  ],
  { t: 'amberPlank' },
);
box(
  100,
  'stool',
  'Stool',
  [
    [3, 7, 3, 13, 10, 13],
    [4, 0, 4, 6, 7, 6],
    [10, 0, 4, 12, 7, 6],
    [4, 0, 10, 6, 7, 12],
    [10, 0, 10, 12, 7, 12],
  ],
  { t: 'amberPlank', h: 1 },
);
block(101, 'rug', 'rug', { s: S.boxes, solid: false, opaque: false, t: 'felt', tint: 3, h: 0.2, snd: 'turf', b: () => px([[0, 0, 0, 16, 1, 16]]) });
block(102, 'gatelight', 'Gatewell light', { s: S.gate, h: 1e9, g: [0, 13], d: 0, open: 0 });
box(
  103,
  'altar',
  'Dusk altar',
  [
    [0, 0, 0, 16, 4, 16],
    [3, 4, 3, 13, 11, 13],
    [1, 11, 1, 15, 15, 15, 'rune', 'altarTop'],
  ],
  { t: 'nightBrick', h: 1e9, k: PICK, d: 0, g: [0, 6], snd: 'stone' },
);
block(104, 'brazier', 'Brazier', {
  s: S.boxes,
  opaque: false,
  t: 'anvil',
  h: 4,
  k: PICK,
  r: 0,
  snd: 'metal',
  b: m => px([[6, 0, 6, 10, 9, 10], [3, 0, 3, 13, 2, 13], [2, 9, 2, 14, 13, 14], ...(m & 1 ? [[4, 13, 4, 12, 16, 12, 'flame', 'flame']] : [])]),
});
block(105, 'nest', 'Gloam nest', {
  s: S.boxes,
  opaque: false,
  t: 'nest',
  h: 6,
  k: PICK,
  g: [0, 3],
  d: [
    ['gloamdust', 3, 6, 1],
    ['glimmer', 1, 3, 1],
  ],
  b: () =>
    px([
      [2, 0, 2, 14, 11, 14],
      [4, 11, 4, 12, 15, 12],
    ]),
});
box(106, 'shelf', 'Bookshelf', [[0, 0, 0, 16, 16, 16]], { t: 'shelf hazelPlank', opaque: true });
block(107, 'spike', 'Dripspike', { s: S.spike, t: 'slate', h: 2, k: PICK, r: 0, w: 2, d: ['slate', 1, 1, 0.5] });
['hazel', 'amber', 'pine', 'cap'].forEach((k, i) =>
  plant(108 + i, k + 'Seed', ['Hazel sapling', 'Amberwood sapling', 'Frostpine sapling', 'Mushroom spawn'][i], undefined, { open: 0 }),
);
plant(112, 'sprout', 'Sunseed sprout', [], { g: [13, 0], h: 1e9, open: 0 });
block(113, 'gateSand', 'Sinking sand', { t: 'sand', h: 0.7, k: SPADE, w: 2, soft: 1, d: 'sand' });
box(
  114,
  'scare',
  'Scarecrow',
  [
    [7, 0, 7, 9, 16, 9],
    [1, 9, 7, 15, 11, 9],
    [5, 6, 5, 11, 13, 11, 'felt', 'felt'],
    [5, 13, 5, 11, 16, 11, 'gourd', 'gourdTop'],
  ],
  { t: 'hazelBark', h: 0.8 },
);
block(115, 'brokenrune', 'Cracked rune brick', {
  t: 'nightBrick',
  h: 6,
  k: PICK,
  r: 0,
  d: [
    ['rune', 1, 1, 0.5],
    ['glimmer', 1, 2, 1],
  ],
  g: [0, 2],
});

// Slabs, stairs, fences, gates, doors and walls for each building material
export const MATS = [
  ['hazelPlank', 'Hazel', 1],
  ['amberPlank', 'Amberwood', 1],
  ['pinePlank', 'Frostpine', 1],
  ['capPlank', 'Capwood', 1],
  ['slateBrick', 'Slate brick', 0],
  ['clayBrick', 'Clay brick', 0],
  ['sandTile', 'Sandrock', 0],
  ['marbleTile', 'Marble', 0],
  ['nightBrick', 'Nightrock', 0],
  ['thatch', 'Thatch', 2],
];
MATS.forEach(([t, n, w], i) => {
  const o = { s: S.boxes, t, opaque: false, h: w ? 1.6 : 3.4, k: w ? AXE : PICK, r: w ? undefined : 0, snd: w === 1 ? 'wood' : w ? 'turf' : 'stone' };
  block(200 + i, t + 'Slab', n + ' slab', { ...o, b: m => px([m & 4 ? [0, 8, 0, 16, 16, 16] : [0, 0, 0, 16, 8, 16]]) });
  block(220 + i, t + 'Stair', n + ' stairs', {
    ...o,
    b: m =>
      turn(
        px(
          m & 4
            ? [
                [0, 8, 0, 16, 16, 16],
                [0, 0, 8, 16, 8, 16],
              ]
            : [
                [0, 0, 0, 16, 8, 16],
                [0, 8, 8, 16, 16, 16],
              ],
        ),
        m & 3,
      ),
  });
  if (w === 1) {
    // m is filled in by the shape code: which sides join a neighbour
    block(240 + i, t + 'Fence', n + ' fence', {
      ...o,
      b: m =>
        px([
          [6, 0, 6, 10, 16, 10],
          ...(m & 1
            ? [
                [7, 6, 0, 9, 8, 6],
                [7, 12, 0, 9, 14, 6],
              ]
            : []),
          ...(m & 2
            ? [
                [10, 6, 7, 16, 8, 9],
                [10, 12, 7, 16, 14, 9],
              ]
            : []),
          ...(m & 4
            ? [
                [7, 6, 10, 9, 8, 16],
                [7, 12, 10, 9, 14, 16],
              ]
            : []),
          ...(m & 8
            ? [
                [0, 6, 7, 6, 8, 9],
                [0, 12, 7, 6, 14, 9],
              ]
            : []),
        ]),
    });
    block(244 + i, t + 'Gate', n + ' gate', {
      ...o,
      b: m =>
        turn(
          px(
            m & 4
              ? [
                  [0, 2, 7, 2, 16, 9],
                  [14, 2, 7, 16, 16, 9],
                  [0, 5, 9, 2, 14, 15],
                  [14, 5, 9, 16, 14, 15],
                ]
              : [
                  [0, 2, 7, 2, 16, 9],
                  [14, 2, 7, 16, 16, 9],
                  [2, 5, 7.5, 14, 8, 8.5],
                  [2, 11, 7.5, 14, 14, 8.5],
                  [7, 5, 7.5, 9, 14, 8.5],
                ],
          ),
          m & 3,
        ),
    });
    block(248 + i, t + 'Door', n + ' door', {
      ...o,
      h: 1.8,
      t: t + ' ' + t,
      b: m =>
        turn(
          px(
            m & 4
              ? [[0, 0, 0, 2.5, 16, 16, ...(m & 8 ? ['doorTop' + i, t] : ['doorLow' + i, t])]]
              : [[0, 0, 0, 16, 16, 2.5, ...(m & 8 ? ['doorTop' + i, t] : ['doorLow' + i, t])]],
          ),
          m & 3,
        ),
    });
    tex('doorTop' + i);
    tex('doorLow' + i);
  } else if (!w)
    block(252 + i, t + 'Wall', n + ' wall', {
      ...o,
      b: m =>
        px([
          [4, 0, 4, 12, 16, 12],
          ...(m & 1 ? [[5, 0, 0, 11, 13, 4]] : []),
          ...(m & 2 ? [[12, 0, 5, 16, 13, 11]] : []),
          ...(m & 4 ? [[5, 0, 12, 11, 13, 16]] : []),
          ...(m & 8 ? [[0, 0, 5, 4, 13, 11]] : []),
        ]),
    });
});
export const isFence = i => (i >= 240 && i < 244) || (i >= 256 && i < 262),
  isGate = i => i >= 244 && i < 248,
  isDoor = i => i >= 248 && i < 252,
  isStair = i => i >= 220 && i < 230,
  isSlab = i => i >= 200 && i < 210,
  FACED = i => (i >= 87 && i <= 93) || i === 99 || i === 100 || i === 114 || isStair(i) || isGate(i) || isDoor(i) || i === 94 || i === 96;
for (const n of ['tilledWet', 'leafBush', 'needleBush', 'sunBush', 'kilnLit', 'crystalFace', 'gateSwirl', 'snowTuft']) tex(n);
for (let i = 0; i < 300; i++) if (BOXES[i]) for (let m = 0; m < 16; m++) for (const b of BOXES[i](m)) for (const t of b.slice(6)) tex(t);
const boxCache = new Map(); // The boxes that make up one block, from its number and its extra bits
export const boxesOf = v => {
  let b = boxCache.get(v);
  if (!b)
    boxCache.set(
      v,
      (b = BOXES[v & 1023](v >> 10).map(q => [
        ...q.slice(0, 6),
        q[6] ? tex(q[6]) : LAYER[(v & 1023) * 3],
        q[7] ? tex(q[7]) : q[6] ? tex(q[6]) : LAYER[(v & 1023) * 3 + 1],
      ])),
    );
  return b;
};

/* Things you carry that are not blocks */
const item = (id, key, name, o = {}) => {
  ID[key] = id;
  NAME[id] = name;
  KEY[id] = key;
  INFO[id] = o;
};
export const INFO = {};
[
  ['branch', 'Branch', 'Handles, torches and fires'],
  ['flint', 'Flint', 'Sharp enough for a first set of tools'],
  ['fibre', 'Plant fibre', 'Twist three into rope'],
  ['rope', 'Rope'],
  ['coal', 'Coal', 'Burns in a kiln. Makes torches'],
  ['rawcopper', 'Raw copper', 'Melt it in a kiln'],
  ['rawiron', 'Raw iron', 'Melt it in a kiln'],
  ['rawsilver', 'Raw silver', 'Melt it in a kiln'],
  ['star', 'Star shard', 'Melt it in a kiln to make skysteel'],
  ['copper', 'Copper bar'],
  ['iron', 'Iron bar'],
  ['silver', 'Silver bar'],
  ['skysteel', 'Skysteel bar', 'Metal that fell from the ring in the sky'],
  ['claylump', 'Clay lump', 'Fire it in a kiln'],
  ['brick', 'Brick'],
  ['ruby', 'Ruby', 'In a gem bench: blades burn, picks melt ore as they dig'],
  ['sapphire', 'Sapphire', 'In a gem bench: tools work faster'],
  ['topaz', 'Topaz', 'In a gem bench: gear lasts and protects better'],
  ['moonstone', 'Moonstone', 'In a gem bench: a chance of double finds'],
  ['glimmer', 'Glimmer shard', 'Cold light, broken off a crystal'],
  ['hide', 'Hide'],
  ['fluff', 'Tuftle fluff', 'Makes cloth'],
  ['cloth', 'Cloth'],
  ['bone', 'Bone', 'Grind it over crops to feed them'],
  ['gloamdust', 'Gloamdust', 'What is left of a night creature'],
  ['quill', 'Quill', 'For arrows'],
  ['ember', 'Ember core', 'Still beating. Makes the strongest gear'],
  ['heartcoal', 'Heartcoal', 'Burns five times longer than coal'],
  ['glint', 'Glint', 'Burrowfolk money'],
  ['cotton', 'Cotton', 'Makes cloth'],
].forEach(([k, n, d], i) => item(501 + i, k, n, { d }));
const food = (id, key, name, eat, o = {}) => item(id, key, name, { eat, ...o });
food(540, 'berry', 'Berries', 2);
food(541, 'nut', 'Hazelnuts', 2);
food(542, 'sunroot', 'Sunroot', 2, { d: 'Eat it, roast it, or plant it' });
food(543, 'mushroom', 'Field mushroom', 2);
food(544, 'juice', 'Barrel juice', 3, { d: 'Sweet, once you find the thorns' });
food(545, 'rawmeat', 'Raw haunch', 2, { d: 'Better cooked', risk: 0.3 });
food(546, 'rawfish', 'Raw fish', 2, { risk: 0.15 });
food(547, 'ashbean', 'Ashbean', 2, { d: 'Grows where it glows' });
food(548, 'bread', 'Loaf', 6);
food(549, 'roast', 'Roast haunch', 9);
food(550, 'grilled', 'Grilled fish', 7);
food(551, 'baked', 'Baked sunroot', 6);
food(552, 'stew', 'Hearty stew', 12, { buff: ['mend', 60], d: 'Heals you slowly for a minute' });
food(553, 'broth', 'Fisher’s broth', 10, { buff: ['breath', 180], d: 'Breathe under water for three minutes' });
food(554, 'pudding', 'Berry pudding', 9, { buff: ['swift', 90], d: 'Run and dig faster for a while' });
food(555, 'glowsoup', 'Glowcap soup', 8, { buff: ['owl', 240], d: 'See in the dark for four minutes' });
food(556, 'chilli', 'Ashbean chilli', 10, { buff: ['cool', 180], d: 'Fire and magma can’t hurt you for three minutes' });
food(557, 'pie', 'Gourd pie', 11, { buff: ['tough', 120], d: 'Take less damage for two minutes' });
item(560, 'grain', 'Grain', { d: 'Bake three into a loaf' });
item(561, 'grainSeed', 'Grain seeds', { sow: 'grainCrop', d: 'Plant in tilled loam near water' });
item(562, 'cottonSeed', 'Cotton seeds', { sow: 'cottonCrop', d: 'Plant in tilled loam near water' });
INFO[542].sow = 'rootCrop';
item(570, 'bucket', 'Bucket', { max: 16, d: 'Scoops up water or magma' });
item(571, 'waterBucket', 'Bucket of water', { max: 1 });
item(572, 'magmaBucket', 'Bucket of magma', { max: 1, d: 'Also the hottest kiln fuel' });
item(573, 'striker', 'Fire striker', { life: 80, d: 'Lights kegs, braziers and gatewells' });
item(574, 'bow', 'Hunting bow', { life: 300, d: 'Hold right click to draw, let go to shoot' });
item(575, 'arrow', 'Arrow');
item(576, 'rod', 'Fishing rod', { life: 90, d: 'Right click water, wait for the tug, right click again' });
item(577, 'glider', 'Cloth glider', { life: 400, d: 'Keep it in your bag. Hold jump while falling to glide' });
item(578, 'boat', 'Coracle', { max: 1, d: 'Put it on water and climb in' });
item(579, 'shears', 'Shears', { life: 180, d: 'Fluff from tuftles without hurting them, and whole leaves' });
item(580, 'buckler', 'Buckler', { life: 280, d: 'Hold right click to block' });
item(581, 'sunseed', 'Sunseed', { max: 1, d: 'Plant it on open turf, up in the daylight' });

export const TIERS = ['Flint', 'Copper', 'Iron', 'Skysteel', 'Ember'],
  TOOLS = ['pick', 'hatchet', 'spade', 'blade', 'hoe'],
  TCOL = ['#7d8794', '#d8824c', '#cfd6dc', '#7fc8f0', '#ff8a3c'],
  SPEED = [2.2, 3.4, 5, 8, 10.5],
  LIFE = [70, 160, 330, 1100, 1900],
  HIT = [3.5, 4.5, 6, 8, 10];
TIERS.forEach((t, i) => TOOLS.forEach((k, j) => item(600 + i * 8 + j, `${t.toLowerCase()}${j}`, `${t} ${k}`, { life: LIFE[i] })));
export const SUITS = ['Hide', 'Copper', 'Iron', 'Skysteel', 'Ember'],
  WEARS = ['hood', 'vest', 'greaves', 'boots'],
  WCOL = ['#a9764a', '#d8824c', '#c3cbd2', '#7fc8f0', '#ff8a3c'],
  GUARD = [
    [1, 2, 1, 1],
    [1, 3, 2, 1],
    [2, 5, 4, 2],
    [3, 7, 5, 3],
    [3, 8, 6, 3],
  ],
  WLIFE = [90, 180, 330, 700, 1000];
SUITS.forEach((t, i) =>
  WEARS.forEach((k, j) => item(700 + i * 4 + j, `suit${i}${j}`, `${t} ${k}`, { life: Math.round(WLIFE[i] * [0.8, 1.15, 1.08, 0.9][j]) })),
);
export const isTool = i => i >= 600 && i < 700,
  tierOf = i => (i - 600) >> 3,
  kindOf = i => (i - 600) & 7,
  isSuit = i => i >= 700 && i < 720,
  suitOf = i => (i - 700) >> 2,
  slotOf = i => (i - 700) & 3,
  isBlock = i => i > 0 && i < 500;
export const lifeOf = o => (INFO[o.i]?.life || 0) * (o.g === ID.topaz ? 2.5 : 1),
  maxOf = i => (INFO[i]?.life ? 1 : INFO[i]?.max || (i === ID.bed ? 1 : 50));
export const PAINTED = new Set([78, 79, 101]); // these come in twelve colours: an item's c, a block's extra bits
export const nameOf = o => {
  const i = typeof o === 'number' ? o : o.i;
  return PAINTED.has(i) ? `${PAINTS[o.c || 0][0]} ${NAME[i]}` : NAME[i];
};

/* What makes what. [result, how many, needs, where, group]. A # stands for any of a family. */
export const FAMILY = {
    '#log': WOODS.map(w => ID[w[0] + 'Log']),
    '#plank': WOODS.map(w => ID[w[0] + 'Plank']),
    '#fuelish': [ID.coal],
    '#stone': [ID.slate, ID.chalk, ID.sandrock, ID.marble, ID.gloomrock, ID.nightrock],
    '#fluff': [ID.fluff, ID.cotton],
    '#fish': [ID.rawfish],
    '#cap': [ID.mushroom, ID.glowcap],
  },
  FAMNAME = { '#log': 'Any log', '#plank': 'Any planks', '#stone': 'Any rough stone', '#fluff': 'Fluff or cotton', '#cap': 'Any mushroom' };
export const PLACES = { bench: 'Workbench', fire: 'Campfire', pot: 'Cookpot', anvil: 'Anvil', gembench: 'Gem bench' };
const R = [],
  r = (out, n, need, at, tab, c) =>
    R.push({ out: ID[out], n, need: Object.entries(need).map(([k, v]) => [k[0] === '#' ? k : ID[k], v]), at, tab, c });
WOODS.forEach(([k]) => r(k + 'Plank', 4, { [k + 'Log']: 1 }, '', 'build'));
r('branch', 4, { '#plank': 2 }, '', 'basics');
r('rope', 1, { fibre: 3 }, '', 'basics');
r('torch', 4, { branch: 1, coal: 1 }, '', 'basics');
r('torch', 2, { branch: 1, fibre: 2 }, '', 'basics');
r('bench', 1, { '#plank': 4, branch: 2 }, '', 'basics');
r('fire', 1, { branch: 5, flint: 1 }, '', 'basics');
r('flint1', 1, { flint: 2, branch: 1, fibre: 1 }, '', 'tools');
r('flint0', 1, { flint: 2, branch: 2, fibre: 1 }, '', 'tools');
r('flint2', 1, { flint: 1, branch: 2 }, '', 'tools');
r('flint3', 1, { flint: 3, branch: 1 }, '', 'tools');
r('flint4', 1, { flint: 1, branch: 2, fibre: 1 }, '', 'tools');
['copper', 'iron'].forEach((m, i) => [3, 3, 1, 2, 2].forEach((n, j) => r(`${m}${j}`, 1, { [m]: n, branch: j === 3 ? 1 : 2 }, 'bench', 'tools')));
[3, 3, 1, 2, 2].forEach((n, j) => {
  r(`skysteel${j}`, 1, { skysteel: n, branch: j === 3 ? 1 : 2, silver: 1 }, 'anvil', 'tools');
  r(`ember${j}`, 1, { [`skysteel${j}`]: 1, ember: 1, skysteel: 1 }, 'anvil', 'tools');
});
r('bow', 1, { branch: 3, rope: 2 }, 'bench', 'tools');
r('arrow', 6, { branch: 1, flint: 1, quill: 1 }, 'bench', 'tools');
r('arrow', 3, { branch: 1, flint: 1, fibre: 1 }, 'bench', 'tools');
r('shears', 1, { iron: 2 }, 'bench', 'tools');
r('striker', 1, { flint: 1, iron: 1 }, 'bench', 'tools');
r('bucket', 1, { copper: 3 }, 'bench', 'tools');
r('rod', 1, { branch: 3, rope: 2 }, 'bench', 'tools');
r('buckler', 1, { '#plank': 4, copper: 2 }, 'bench', 'gear');
r('glider', 1, { branch: 6, cloth: 5, rope: 3 }, 'bench', 'gear');
r('boat', 1, { '#plank': 5, rope: 1 }, 'bench', 'gear');
['hide', 'copper', 'iron', 'skysteel'].forEach((m, i) =>
  [4, 7, 6, 3].forEach((n, j) => r(`suit${i}${j}`, 1, { [m]: n, ...(i ? {} : { fibre: 2 }) }, i === 3 ? 'anvil' : 'bench', 'gear')),
);
[0, 1, 2, 3].forEach(j => r(`suit4${j}`, 1, { [`suit3${j}`]: 1, ember: 1, skysteel: 2 }, 'anvil', 'gear'));
r('cloth', 1, { '#fluff': 2 }, '', 'basics');
r('kiln', 1, { '#stone': 8 }, 'bench', 'basics');
r('crate', 1, { '#plank': 6 }, 'bench', 'basics');
r('bed', 1, { cloth: 3, '#plank': 3 }, 'bench', 'basics');
r('lantern', 1, { copper: 2, glass: 1, coal: 1 }, 'bench', 'basics');
r('pot', 1, { copper: 5, branch: 2 }, 'bench', 'basics');
r('anvil', 1, { iron: 6 }, 'bench', 'basics');
r('gembench', 1, { marble: 4, silver: 3, glimmer: 2 }, 'bench', 'basics');
r('keg', 1, { '#plank': 4, coal: 4, gloamdust: 2 }, 'bench', 'basics');
r('lamp', 2, { glass: 2, glimmer: 2 }, 'bench', 'basics');
r('brazier', 1, { iron: 3, coal: 1 }, 'bench', 'basics');
r('rune', 2, { nightBrick: 2, silver: 1, glimmer: 1 }, 'bench', 'basics');
r('slateBrick', 4, { slate: 4 }, 'bench', 'build');
r('sandTile', 4, { sandrock: 4 }, 'bench', 'build');
r('sandrock', 1, { sand: 4 }, '', 'build');
r('marbleTile', 4, { marble: 4 }, 'bench', 'build');
r('nightBrick', 4, { nightrock: 4 }, 'bench', 'build');
r('clayBrick', 1, { brick: 4 }, 'bench', 'build');
r('clay', 1, { claylump: 4 }, '', 'build');
r('snow', 1, { ice: 1 }, '', 'build');
r('thatch', 2, { reed: 4 }, '', 'build');
r('thatch', 1, { grain: 4 }, '', 'build');
for (const m of ['silver', 'copper', 'iron']) {
  r(m + 'Block', 1, { [m]: 9 }, 'bench', 'build');
  r(m, 9, { [m + 'Block']: 1 }, 'bench', 'build');
}
r('skyBlock', 1, { skysteel: 9 }, 'bench', 'build');
r('skysteel', 9, { skyBlock: 1 }, 'bench', 'build');
MATS.forEach(([t, , w]) => {
  r(t + 'Slab', 6, { [t]: 3 }, 'bench', 'build');
  r(t + 'Stair', 4, { [t]: 3 }, 'bench', 'build');
  if (w === 1) {
    r(t + 'Fence', 4, { [t]: 2, branch: 2 }, 'bench', 'build');
    r(t + 'Gate', 1, { [t]: 1, branch: 4 }, 'bench', 'build');
    r(t + 'Door', 2, { [t]: 5 }, 'bench', 'build');
  } else if (!w) r(t + 'Wall', 6, { [t]: 5 }, 'bench', 'build');
});
r('ladder', 3, { branch: 6 }, 'bench', 'build');
r('table', 1, { '#plank': 4 }, 'bench', 'home');
r('stool', 1, { '#plank': 2, branch: 2 }, 'bench', 'home');
r('shelf', 1, { '#plank': 4, reed: 3 }, 'bench', 'home');
r('scare', 1, { branch: 4, cloth: 1, gourd: 1 }, 'bench', 'home');
const DYE = [
  null,
  'thimble',
  ['thimble', 'petal'],
  'petal',
  'fern',
  ['bell', 'fern'],
  'bell',
  ['bell', 'thimble'],
  ['thimble', 'chalk'],
  ['coal', 'chalk'],
  'branch',
  'coal',
];
DYE.forEach((d, c) => {
  const e = d ? Object.fromEntries([].concat(d).map(k => [k, 1])) : {};
  r('plaster', 6, { chalk: 2, sand: 2, ...(c === 8 || c === 9 ? { ...e, chalk: 3 } : e) }, 'bench', 'build', c);
  r('felt', 2, { '#fluff': 4, ...e }, 'bench', 'home', c);
  r('rug', 4, { cloth: 1, ...e }, 'bench', 'home', c);
});
r('roast', 1, { rawmeat: 1 }, 'fire', 'food');
r('grilled', 1, { rawfish: 1 }, 'fire', 'food');
r('baked', 1, { sunroot: 1 }, 'fire', 'food');
r('bread', 1, { grain: 3 }, 'fire', 'food');
r('stew', 1, { rawmeat: 1, sunroot: 1, '#cap': 1 }, 'pot', 'food');
r('broth', 1, { rawfish: 1, kelp: 1, sunroot: 1 }, 'pot', 'food');
r('pudding', 1, { berry: 4, grain: 2 }, 'pot', 'food');
r('glowsoup', 1, { glowcap: 3, sunroot: 1 }, 'pot', 'food');
r('chilli', 1, { ashbean: 3, rawmeat: 1 }, 'pot', 'food');
r('pie', 2, { gourd: 1, grain: 2, nut: 2 }, 'pot', 'food');
export const RECIPES = R,
  FED = { 0: 0 },
  TABS = [
    ['basics', 'Basics'],
    ['tools', 'Tools'],
    ['gear', 'Gear'],
    ['food', 'Food'],
    ['build', 'Building'],
    ['home', 'Home'],
  ];
// Kiln: what goes in, what comes out. Fuel is seconds of burning; one load takes eight.
export const SMELT = Object.fromEntries(
    [
      ['rawcopper', 'copper'],
      ['rawiron', 'iron'],
      ['rawsilver', 'silver'],
      ['star', 'skysteel'],
      ['sand', 'glass'],
      ['claylump', 'brick'],
      ['slate', 'slateFlat'],
      ['rawmeat', 'roast'],
      ['rawfish', 'grilled'],
      ['sunroot', 'baked'],
      ...WOODS.map(w => [w[0] + 'Log', 'coal']),
    ].map(([a, b]) => [ID[a], ID[b]]),
  ),
  FUEL = { [ID.branch]: 4, [ID.coal]: 64, [ID.heartcoal]: 320, [ID.magmaBucket]: 800, [ID.reed]: 2 };
for (const [k] of WOODS) {
  FUEL[ID[k + 'Log']] = 16;
  FUEL[ID[k + 'Plank']] = 8;
}
// What Burrowfolk swap for glints: [job, item, count, price]. A minus price is what they pay you.
export const TRADES = {
  farmer: [
    ['grain', 8, -3],
    ['sunroot', 6, -3],
    ['grainSeed', 6, 1],
    ['cottonSeed', 4, 2],
    ['pie', 1, 3],
    ['gourd', 1, 2],
  ],
  miner: [
    ['coal', 10, -4],
    ['rawcopper', 6, -4],
    ['keg', 2, 6],
    ['lantern', 1, 5],
    ['iron', 3, 8],
    ['rune', 1, 9],
  ],
  tailor: [
    ['fluff', 6, -4],
    ['hide', 4, -4],
    ['cloth', 3, 4],
    ['bed', 1, 7],
    ['glider', 1, 18],
    ['suit01', 1, 9],
  ],
  smith: [
    ['gloamdust', 4, -6],
    ['rawsilver', 3, -6],
    ['arrow', 12, 3],
    ['iron3', 1, 14],
    ['sapphire', 1, 20],
    ['topaz', 1, 20],
  ],
};
