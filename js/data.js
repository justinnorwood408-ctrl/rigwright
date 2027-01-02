// Parts catalogue, client jobs and the performance model. Processor, board and graphics names are parodies; the rest are invented.
export const CATS = [
  ['case', 'Case'], ['board', 'Board'], ['cpu', 'CPU'], ['cooler', 'Cooler'], ['ram', 'Memory'],
  ['storage', 'Storage'], ['gpu', 'Graphics'], ['psu', 'Power'], ['fans', 'Fans'],
];
export const NEEDED = ['case', 'board', 'cpu', 'cooler', 'ram', 'storage', 'gpu', 'psu'];
export const NAMES = { case: 'case', board: 'motherboard', cpu: 'processor', cooler: 'cooler', ram: 'memory', storage: 'drive', gpu: 'graphics card', psu: 'power supply', fans: 'case fans' };

export const PARTS = {
  case: [
    { id: 'nook', brand: 'Cooler Mister', name: 'MasterBox Q300', price: 55, forms: ['mATX'], H: 4.55, xf: 2.05, zd: 2.0, gpu: 300, cool: 158, air: 1.4, damp: 1, front: 'q300', body: '#303236', inner: '#2b2d31', note: 'Small tower with side grips' },
    { id: 'postbox', brand: 'Fraktal', name: 'Pop Mini Air', price: 78, forms: ['mATX'], H: 4.6, xf: 2.1, zd: 2.02, gpu: 300, cool: 160, air: 1.2, damp: 1, front: 'pop', body: '#8c1512', inner: '#8c1512', style: 'retro', note: 'Painted steel, drawer at the bottom' },
    { id: 'colander', brand: 'Korsair', name: '4000D Airflow', price: 88, forms: ['mATX', 'ATX'], H: 5.25, xf: 2.4, zd: 2.1, gpu: 380, cool: 170, air: 2.6, damp: 0, front: 'airflow', body: '#303236', inner: '#2b2d31', note: 'Triangle-cut steel front' },
    { id: 'h5', brand: 'NZXD', name: 'H5 Flow', price: 94, forms: ['mATX', 'ATX'], H: 5.15, xf: 2.3, zd: 2.08, gpu: 365, cool: 165, air: 2.2, damp: 1, front: 'h5', body: '#303236', inner: '#2b2d31', note: 'Clean fine-mesh front, cable bar' },
    { id: 'longhouse', brand: 'Fraktal', name: 'Norf', price: 118, forms: ['mATX', 'ATX'], H: 5.25, xf: 2.4, zd: 2.1, gpu: 360, cool: 168, air: 1.8, damp: 3, front: 'north', body: '#303236', inner: '#2b2d31', style: 'walnut', note: 'Real walnut slats, brass buttons' },
    { id: 'aquarium', brand: 'Lion Li', name: 'O11 Dynamo', price: 145, forms: ['mATX', 'ATX'], H: 5.25, xf: 2.72, zd: 2.2, gpu: 400, cool: 172, air: 1.5, damp: 1, front: 'o11', side: 1, body: '#303236', inner: '#2b2d31', note: 'Glass front and side, fans face you' },
    { id: 'y60', brand: 'Hyde', name: 'Y60', price: 189, forms: ['mATX', 'ATX'], H: 5.3, xf: 2.75, zd: 2.3, gpu: 390, cool: 160, air: 1.6, damp: 1, front: 'y60', side: 1, body: '#303236', inner: '#2b2d31', note: 'Wrap-around glass with a cut corner' },
    { id: 'evo', brand: 'Lion Li', name: 'O11 Dynamo EVO', price: 159, forms: ['mATX', 'ATX'], H: 4.75, top: 3.86, xf: 2.13, zd: 2.2, gpu: 390, cool: 165, air: 1.7, damp: 1, front: 'o11', side: 1, rear: 1, body: '#e8e8e6', inner: '#dededc', glb: 'evo_case', note: 'White, with the power supply hidden behind the board' },
  ],
  board: [
    { id: 'footpath', brand: 'NSI', name: 'Pro H610M', tag: 'Pro', price: 75, socket: 'LGB1700', extra: 'lga', mem: 'DDR4', form: 'mATX', vrm: 110, pcb: '#17191a', sink: '#8f9698', acc: '#c9cdd0' },
    { id: 'x570', brand: 'Azus', name: 'Prima X570-Pro', tag: 'Prima', price: 118, socket: 'AN4', mem: 'DDR4', form: 'ATX', vrm: 150, pcb: '#17191a', sink: '#e4e6e7', acc: '#d5d8da', glb: 'x570', extra: 'zif' },
    { id: 'b550', brand: 'Azus', name: 'ROC Strixx B550-F', tag: 'Strixx', price: 149, socket: 'AN4', mem: 'DDR4', form: 'ATX', vrm: 170, pcb: '#c9cbcc', sink: '#e4e6e7', acc: '#d0355f', h: 2.97, glb: 'b550', extra: 'zif' },
    { id: 'n7', brand: 'NZXD', name: 'N7', tag: 'N7', price: 182, socket: 'LGB1700', mem: 'DDR4', form: 'ATX', vrm: 200, pcb: '#101112', sink: '#17181a', acc: '#d5d8da', h: 2.97, glb: 'n7' },
    { id: 'max6', brand: 'Azus', name: 'Maximoose VI Formula', tag: 'Formula', price: 210, socket: 'LGB1700', mem: 'DDR4', form: 'ATX', vrm: 230, pcb: '#8f8f90', sink: '#c4c8ca', acc: '#b3232a', h: 2.97, glb: 'max6' },
    { id: 'boulevard', brand: 'Azus', name: 'Prima Z790', tag: 'Prima', price: 165, socket: 'LGB1700', extra: 'lga', mem: 'DDR5', form: 'ATX', vrm: 220, pcb: '#17191c', sink: '#c4c8ca', acc: '#d5d8da' },
    { id: 'z690', brand: 'Azus', name: 'ROC Maximoose Z690 Formula', tag: 'Formula', price: 389, socket: 'LGB1700', extra: 'lga', mem: 'DDR5', form: 'ATX', vrm: 260, pcb: '#17191c', sink: '#e9eae8', acc: '#d5d8da', h: 3.06, glb: 'evo_board', glow: 1 },
    { id: 'skiff', brand: 'Gigabite', name: 'Aeros B650M', tag: 'Aeros', price: 105, socket: 'AN5', mem: 'DDR5', form: 'mATX', vrm: 125, pcb: '#1a1c1e', sink: '#7e8487', acc: '#d98a3c' },
    { id: 'galleon', brand: 'Azus', name: 'ROC Strixx X670E', tag: 'Strixx', price: 235, socket: 'AN5', mem: 'DDR5', form: 'ATX', vrm: 240, pcb: '#dcdedd', sink: '#f4f4f2', acc: '#3d5a66', glow: 1 },
  ],
  cpu: [
    { id: 'finch', brand: 'Ltell', name: 'Kore i3-13100', price: 85, socket: 'LGB1700', g: 56, m: 35, tdp: 65, cores: 4 },
    { id: 'heron', brand: 'Ltell', name: 'Kore i5-13600', price: 210, socket: 'LGB1700', g: 78, m: 70, tdp: 95, cores: 14 },
    { id: 'condor', brand: 'Ltell', name: 'Kore i9-13900K', price: 460, socket: 'LGB1700', g: 92, m: 138, tdp: 165, cores: 24 },
    { id: 'alder', brand: 'Ltell', name: 'Kore i9-12900K', price: 330, socket: 'LGB1700', g: 86, m: 112, tdp: 150, cores: 16 },
    { id: 'r3600', brand: 'AND', name: 'Royzon 5 3600', price: 78, socket: 'AN4', g: 52, m: 42, tdp: 65, cores: 6, glb: 'r3600' },
    { id: 'athlun', brand: 'AND', name: 'Athlun 3000G', price: 45, socket: 'AN4', g: 40, m: 24, tdp: 35, cores: 2, glb: 'athlun' },
    { id: 'r5900', brand: 'AND', name: 'Royzon 9 5900X', price: 245, socket: 'AN4', g: 82, m: 92, tdp: 105, cores: 12, glb: 'r5900' },
    { id: 'kore', brand: 'Ltell', name: 'Kore i7-6950X', price: 190, socket: 'LGB1700', g: 66, m: 74, tdp: 140, cores: 10, glb: 'kore' },
    { id: 'r9800', brand: 'AND', name: 'Royzon 7 9800X3D', price: 440, socket: 'AN5', g: 118, m: 84, tdp: 120, cores: 8, glb: 'r9800' },
    { id: 'pip', brand: 'AND', name: 'Royzon 5 7600', price: 135, socket: 'AN5', g: 67, m: 50, tdp: 60, cores: 6 },
    { id: 'vesper', brand: 'AND', name: 'Royzon 7 7800X3D', price: 340, socket: 'AN5', g: 104, m: 76, tdp: 105, cores: 8 },
    { id: 'midnight', brand: 'AND', name: 'Royzon 9 7900X', price: 375, socket: 'AN5', g: 88, m: 108, tdp: 125, cores: 12 },
  ],
  cooler: [
    { id: 'puff', brand: 'Noctuo', name: 'NH-L9', price: 22, kind: 'low', cap: 95, h: 65, db: 30 },
    { id: 'wraith', brand: 'AND', name: 'Wrath Stealth', price: 15, kind: 'low', cap: 88, h: 54, db: 32, glb: 'wraith' },
    { id: 'stem', brand: 'Noctuo', name: 'NH-U12S', price: 45, kind: 'tower', cap: 165, h: 155, db: 26 },
    { id: 'twin', brand: 'Noctuo', name: 'NH-D15', price: 89, kind: 'twin', cap: 235, h: 165, db: 23 },
    { id: 'eel', brand: 'Korsair', name: 'iCUR H100i', price: 128, kind: 'aio', cap: 265, h: 60, db: 28, glow: 1 },
    { id: 'x73', brand: 'NZXD', name: 'Krakin X73 RGB White', price: 175, kind: 'aio', cap: 310, h: 62, db: 27, glow: 1, roof: 1, glb: 'evo_cool', screws: [[-.35, .37], [.35, .37], [-.35, -.37], [.35, -.37]], sz: .03 },
  ],
  ram: [
    { id: 'q16', brand: 'Korsair', name: 'Vengence LPX 16', price: 32, mem: 'DDR4', gb: 16, mhz: 3200, col: '#1b1d1f' },
    { id: 'crew', brand: 'Krucial', name: 'Ballistics 16', price: 38, mem: 'DDR4', gb: 16, mhz: 3600, col: '#1b1d1f', glb: 'crew' },
    { id: 'q32', brand: 'Korsair', name: 'Vengence LPX 32', price: 62, mem: 'DDR4', gb: 32, mhz: 3600, col: '#8e1f1c' },
    { id: 'l16', brand: 'Kingstone', name: 'Furry Beast 16', price: 52, mem: 'DDR5', gb: 16, mhz: 5600, col: '#2a2d30' },
    { id: 'p32', brand: 'G.Skull', name: 'Tridant Z5 RGB 32', price: 108, mem: 'DDR5', gb: 32, mhz: 6000, col: '#d9dbdc', glow: 1 },
    { id: 'p64', brand: 'G.Skull', name: 'Tridant Z5 RGB 64', price: 215, mem: 'DDR5', gb: 64, mhz: 6400, col: '#1e2022', glow: 1 },
    { id: 'dom64', brand: 'Korsair', name: 'Dominater Platinum RGB 64 White', price: 249, mem: 'DDR5', gb: 64, mhz: 5600, col: '#eceded', glow: 1, glb: 'evo_ram' },
  ],
  storage: [
    { id: 'pocket', brand: 'Samsong', name: '870 EVA 500', price: 32, kind: 'ssd', tb: .5, mbs: 540, db: 0 },
    { id: 'green', brand: 'Western Digitol', name: 'Caviar Green 1000', price: 34, kind: 'hdd', tb: 1, mbs: 110, db: 30, glb: 'green' },
    { id: 'drum', brand: 'Seagait', name: 'BarraCuda 4000', price: 78, kind: 'hdd', tb: 4, mbs: 210, db: 31 },
    { id: 'sliver', brand: 'Samsong', name: '980 1000', price: 62, kind: 'm2', tb: 1, mbs: 4800, db: 0 },
    { id: 'evo', brand: 'Samsong', name: '990 EVA Plus 1000', price: 79, kind: 'm2', tb: 1, mbs: 7100, db: 0, glb: 'evo' },
    { id: 'sliverx', brand: 'Samsong', name: '990 Pro 2000', price: 145, kind: 'm2', tb: 2, mbs: 7200, db: 0 },
  ],
  gpu: [
    { id: 'breeze', brand: 'Nvidio', name: 'GeFors RTZ 4050', tag: 'RTZ 4050', price: 165, g: 42, tdp: 115, len: 190, fans: 1, th: .4, db: 27, col: '#3c3f41', acc: '#c3c8ca' },
    { id: 'ember', brand: 'AND', name: 'Raydeon RX 7600', tag: 'RX 7600', price: 270, g: 64, tdp: 160, len: 240, fans: 2, th: .42, db: 30, col: '#1d1d1e', acc: '#d8232a' },
    { id: 'gale', brand: 'Nvidio', name: 'GeFors RTZ 4070 Ti', tag: 'RTZ 4070 Ti', price: 450, g: 88, tdp: 215, len: 280, fans: 2, th: .5, db: 29, col: '#3c3f41', acc: '#c3c8ca', glow: 1 },
    { id: 'trio', brand: 'NSI', name: 'GeFors RTZ 3080 Gaming X Trio', tag: 'RTZ 3080', price: 520, g: 94, tdp: 320, len: 323, fans: 3, th: .56, db: 31, col: '#2c2e30', acc: '#c3c8ca', glow: 1, glb: 'nsi3080', plug: [2.87, -.07, 1.32] },
    { id: 'snow', brand: 'Azus', name: 'ROC Strixx RTZ 3090 White OC', tag: 'RTZ 3090', price: 790, g: 108, tdp: 350, len: 330, fans: 3, th: .57, db: 31, col: '#e4e5e5', acc: '#ffffff', glow: 1, glb: 'evo_gpu', plug: [2.46, -.05, 1.3] },
    { id: 'foun30', brand: 'Nvidio', name: 'GeFors RTZ 3090 Founders', tag: 'RTZ 3090', price: 760, g: 106, tdp: 350, len: 313, fans: 2, th: .59, db: 30, col: '#8d8a84', acc: '#c9c6bf', glb: 'n3090', plug: [1.66, -.257, 1.36] },
    { id: 'magma', brand: 'AND', name: 'Raydeon RX 7900 XT', tag: 'RX 7900 XT', price: 720, g: 116, tdp: 300, len: 325, fans: 3, th: .55, db: 34, col: '#1a1a1b', acc: '#d8232a', glow: 1 },
    { id: 'aero', brand: 'Gigabite', name: 'RTZ 4080 Aero OC White', tag: 'RTZ 4080', price: 1040, g: 130, tdp: 320, len: 343, fans: 3, th: .69, db: 28, col: '#eceef0', acc: '#9cc8ee', glow: 1, glb: 'aero4080', plug: [2.07, -.02, 1.36] },
    { id: 'tempest', brand: 'Azus', name: 'ROC Strixx RTZ 4090', tag: 'RTZ 4090', price: 1290, g: 156, tdp: 410, len: 357, fans: 3, th: .7, db: 34, col: '#34373a', acc: '#d3cdbf', glow: 1, glb: 'roc4090', plug: [1.9, -.06, 1.4] },
    { id: 'foun40', brand: 'Nvidio', name: 'GeFors RTZ 4090 Founders', tag: 'RTZ 4090', price: 1390, g: 154, tdp: 410, len: 306, fans: 2, th: .57, db: 32, col: '#8d8a84', acc: '#c9c6bf', glb: 'fe4090', plug: [1.757, -.06, 1.25] },
    { id: 'astral', brand: 'Azus', name: 'ROC Astrol RTZ 5090 White', tag: 'RTZ 5090', price: 2490, g: 205, tdp: 560, len: 356, fans: 4, th: .67, db: 33, col: '#eceef0', acc: '#b9c4ff', glow: 1, glb: 'astral', plug: [2.2, -.05, 1.35] },
  ],
  psu: [
    { id: 'p450', brand: 'Korsair', name: 'CX450', price: 42, w: 450, db: 27, col: '#26282a' },
    { id: 'p650', brand: 'Korsair', name: 'RN650x', price: 78, w: 650, db: 24, col: '#24272a' },
    { id: 'psu750', brand: 'Generic', name: 'Power Supply Unit 750', price: 58, w: 750, db: 29, col: '#26282a', ac: [.41, 1.09], sw: [.22, 1.09], glb: 'psu750' },
    { id: 'p850', brand: 'Korsair', name: 'RN850x', price: 125, w: 850, db: 21, col: '#1a1c1e' },
    { id: 'rn1000', brand: 'Korsair', name: 'RN1000e', price: 160, w: 1000, db: 21, col: '#1a1c1e', ac: [.45, 1.32], sw: [.44, .99], glb: 'rn1000' },
    { id: 'p1200', brand: 'C-Sonic', name: 'Prime 1200', price: 215, w: 1200, db: 20, col: '#2a2826' },
  ],
  fans: [
    { id: 'basic', brand: 'Artic', name: 'P12, pair', price: 14, n: 2, air: .8, db: 28, frame: '#1f2123', blade: '#34383b' },
    { id: 'hush', brand: 'Noctuo', name: 'NF-A12, trio', price: 42, n: 3, air: 1.5, db: 20, frame: '#cbb79a', blade: '#6d4a35' },
    { id: 'halo', brand: 'Lion Li', name: 'UniFan RGB, trio', price: 58, n: 3, air: 1.4, db: 26, frame: '#eceded', blade: '#dfe5e6', glow: 1 },
    { id: 'octa', brand: 'Thermalrite', name: 'Octagon RGB, trio', price: 49, n: 3, air: 1.4, db: 25, frame: '#17181a', blade: '#c4c9ce', glow: 1, style: 'octa' },
    { id: 'zigzag', brand: 'Montek', name: 'RX120 Zigzag, trio', price: 45, n: 3, air: 1.3, db: 27, frame: '#eceded', blade: '#e6eaec', glow: 1, style: 'zig' },
    { id: 'seven', brand: 'Azus', name: 'ROC Strixx RGB White, seven', price: 139, n: 7, air: 2.1, db: 27, frame: '#eceded', blade: '#f4f5f5', glow: 1, glb: 'evo_fans' },
  ],
};
// The white PC on the title screen, part by part
export const SHOWN = { case: 'evo', board: 'z690', cpu: 'alder', cooler: 'x73', ram: 'dom64', storage: 'evo', gpu: 'snow', psu: 'rn1000', fans: 'seven' };
// Versions of each case. The first is the standard one; the rest change only what they list.
const W = { body: '#e8e8e6', inner: '#dededc', hue: 'white' };   // hue: the colour a client would call it
export const VERSIONS = {
  nook: [{ v: 'steel', ver: 'Black' }, { v: 'white', ver: 'White', ...W, note: 'Small tower with side grips, white' }, { v: 'pink', ver: 'Pink', body: '#dba0ad', inner: '#dba0ad', hue: 'pink', price: 62, note: 'Small tower with side grips, pink' }, { v: 'red', ver: 'Red', body: '#a5201d', inner: '#2b2d31', hue: 'red', price: 62, note: 'Small tower with side grips, red' }],
  postbox: [{ v: 'red', ver: 'Red', hue: 'red' }, { v: 'cream', ver: 'White', ...W, style: '' }, { v: 'taxi', ver: 'Orange', body: '#d8731c', inner: '#d8731c', style: '' }, { v: 'navy', ver: 'Cyan', body: '#2a8fa3', inner: '#2a8fa3', style: '' }],
  colander: [{ v: 'black', ver: 'Black' }, { v: 'white', ver: 'White', ...W, price: 94 }, { v: 'lit', ver: 'RGB, black', glow: 1, price: 112, note: 'Triangle-cut steel front with light bars' }],
  h5: [{ v: 'black', ver: 'Black' }, { v: 'white', ver: 'White', ...W }, { v: 'lit', ver: 'RGB, white', ...W, glow: 1, price: 119, note: 'Fine-mesh front, light strip inside' }, { v: 'red', ver: 'Red', body: '#a5201d', hue: 'red', price: 99, note: 'Clean fine-mesh front, red shell' }],
  longhouse: [{ v: 'walnut', ver: 'Charcoal and walnut' }, { v: 'oak', ver: 'Chalk white and oak', slat: '#ffe2a8', ...W, style: 'oak', note: 'Real oak slats, brass buttons' }, { v: 'ash', ver: 'Black ash', slat: '#4a4644', style: 'ash', note: 'Black ash slats, brass buttons' }],
  aquarium: [{ v: 'black', ver: 'Black' }, { v: 'white', ver: 'White', ...W }, { v: 'lit', ver: 'RGB, black', glow: 1, price: 169, note: 'Glass front and side, lit base strips' }],
  evo: [{ v: 'white', ver: 'White', hue: 'white' }],
  y60: [{ v: 'black', ver: 'Black' }, { v: 'white', ver: 'Snow white', ...W }, { v: 'red', ver: 'Black and red', body: '#a31c1c', hue: 'red', price: 194, note: 'Wrap-around glass, red shell' }],
};
export const versionId = (base, i) => i ? `${base}:${VERSIONS[base][i].v}` : base;
export function part(cat, id) {
  if (cat !== 'case') return PARTS[cat].find(p => p.id === id);
  const [base, v] = String(id).split(':'), p = PARTS.case.find(p => p.id === base); if (!p) return undefined;
  const i = Math.max(0, VERSIONS[base].findIndex(o => o.v === v)); return { ...p, ...VERSIONS[base][i], id: versionId(base, i), base };
}
export const resolve = ids => Object.fromEntries(Object.entries(ids).filter(e => e[1]).map(([c, id]) => [c, part(c, id)]));

// Why part p cannot go in with the parts already chosen. Empty string when it fits.
export function clash(cat, p, b) {
  const k = { ...b, [cat]: p }, only = (...c) => c.includes(cat);
  if (only('case', 'board') && k.case && k.board && !k.case.forms.includes(k.board.form)) return `${k.board.form} board is too tall for the ${k.case.name}`;
  if (only('board', 'cpu') && k.board && k.cpu && k.board.socket !== k.cpu.socket) return cat === 'cpu' ? `Needs socket ${p.socket}, board has ${k.board.socket}` : `Socket ${p.socket}, processor needs ${k.cpu.socket}`;
  if (only('board', 'cpu') && k.board && k.cpu && k.cpu.tdp > k.board.vrm) return `Board feeds ${k.board.vrm} W, processor draws ${k.cpu.tdp} W`;
  if (only('board', 'ram') && k.board && k.ram && k.board.mem !== k.ram.mem) return `${k.ram.mem} memory, board takes ${k.board.mem}`;
  if (only('case', 'gpu') && k.case && k.gpu && k.gpu.len > k.case.gpu) return `Card is ${k.gpu.len} mm, case takes ${k.case.gpu} mm`;
  if (only('case', 'cooler') && k.case && k.cooler && k.cooler.h > k.case.cool) return `Cooler is ${k.cooler.h} mm tall, case takes ${k.case.cool} mm`;
  if (only('case', 'cooler') && k.case && k.cooler?.roof && !k.case.rear) return `Its 360 mm radiator only fits the roof of the O11 Dynamo EVO`;
  return '';
}

export const GAMES = { turnip: 'Turnip Grand Prix', orbit: 'Hollow Orbit', cinder: 'Cinder Vale' };
const soft = (a, b) => (a ** -5 + b ** -5) ** -.2;   // smooth minimum: whichever is slower sets the pace
export const PACE = { turnip: [3.7, 4.2], orbit: [2.1, 1.75], cinder: [1.7, 1.05] };   // frames from one point of processor and of graphics card
const pace = (game, c, g) => soft(c * PACE[game][0], g * PACE[game][1]);
export const watts = b => (b.cpu?.tdp || 0) + (b.gpu?.tdp || 0) + 60;

// How loud each part is, in dB
export const sounds = (b, gpuT) => ({ cooler: b.cooler.db * (.75 + Math.min(1.25, b.cpu.tdp / b.cooler.cap + .35) * .25), gpu: b.gpu.db + Math.max(0, gpuT - 66) * .3, psu: b.psu.db, storage: b.storage.db, fans: b.fans?.db || 0 });

export function measure(b, paste = .5, { film, slowRam } = {}) {
  const mem = b.ram ? (b.ram.gb >= 32 ? 1.03 : 1) * (.94 + (slowRam ? b.ram.mem === 'DDR4' ? 2133 : 4800 : b.ram.mhz) / 64000) * (slowRam ? .95 : 1) : 1;
  const air = (b.case?.air || 0) + (b.fans?.air || 0), hot = Math.max(0, 4 - air);
  const off = paste < .02 ? 26 : paste < .3 ? (.3 - paste) * 40 : paste > .75 ? (paste - .75) * 24 : 0, stuck = film ? 38 : 0;
  const cpuT = Math.round(29 + 46 * b.cpu.tdp / b.cooler.cap + hot * 2.2 + off + stuck);
  const gpuT = Math.round(41 + b.gpu.tdp / 14 + hot * 3);
  const slow = cpuT > 90 ? 1 - Math.min(.35, (cpuT - 90) * .02) : 1, c = b.cpu.g * mem * slow, g = b.gpu.g;
  const noise = Math.round(10 * Math.log10(Object.values(sounds(b, gpuT)).reduce((s, d) => s + 10 ** (d / 10), 10 ** 1.8)) - b.case.damp);
  const fps = Object.fromEntries(Object.keys(PACE).map(k => [k, Math.round(pace(k, c, g))]));
  const render = Math.round(b.cpu.m * mem * slow);
  return { cpuT, gpuT, noise, fps, render, watts: watts(b), need: Math.ceil(watts(b) * 1.2 / 10) * 10, score: Math.round((fps.cinder * 34 + fps.orbit * 14 + render * 22) * (b.storage.mbs > 2000 ? 1.03 : 1)) };
}
export const cost = b => Object.values(b).reduce((s, p) => s + p.price, 0);
export const glows = b => Object.values(b).filter(p => p.glow).length;

/* What clients ask for. k and n let the solver (solve.js) use a wish, and tag is the short name for small screens. */
const R = {
  fps: (game, n) => ({ k: 'fps', game, n, tag: `${{ turnip: 'Turnip', orbit: 'Orbit', cinder: 'Cinder' }[game]} ${n} fps`, top: (c, g) => pace(game, c, g), label: `${GAMES[game]} at ${n} fps or more`, short: GAMES[game], unit: 'fps', get: (b, m) => m?.fps[game], ok: v => v >= n }),
  render: n => ({ k: 'render', n, tag: `Render ${n}`, label: `Render score of ${n} or more`, short: 'Render score', unit: '', get: (b, m) => m?.render, ok: v => v >= n }),
  noise: n => ({ k: 'noise', n, tag: `${n} dB or less`, label: `No louder than ${n} dB`, short: 'Noise', unit: 'dB', get: (b, m) => m?.noise, ok: v => v <= n }),
  temp: n => ({ k: 'temp', n, tag: `Under ${n} °C`, label: `Processor stays under ${n} °C`, short: 'Processor heat', unit: '°C', get: (b, m) => m?.cpuT, ok: v => v < n }),
  ram: n => ({ k: 'ram', n, tag: `${n} GB memory`, label: `${n} GB memory or more`, short: 'Memory', unit: 'GB', get: b => b.ram?.gb, ok: v => v >= n }),
  tb: n => ({ k: 'tb', n, tag: `${n} TB storage`, label: `${n} TB storage or more`, short: 'Storage', unit: 'TB', get: b => b.storage?.tb, ok: v => v >= n }),
  glow: n => ({ k: 'glow', n, tag: `${n} lit parts`, label: `At least ${n} lit parts`, short: 'Lit parts', unit: '', get: b => glows(b), ok: v => v >= n }),
  hue: (h, label) => ({ k: 'hue', n: h, tag: label.replace('A r', 'R').replace('A w', 'W'), label, short: 'Case', unit: '', get: b => b.case?.name, ok: (v, b) => b.case?.hue === h }),
  wood: () => ({ k: 'style', n: 'wood', tag: 'Wooden front', label: 'A case with a wooden front', short: 'Case', unit: '', get: b => b.case?.name, ok: (v, b) => ['walnut', 'oak', 'ash'].includes(b.case?.style) }),
  cost: n => ({ k: 'cost', n, tag: `£${n.toLocaleString('en-GB')} or less`, label: `Parts for £${n.toLocaleString('en-GB')} or less`, short: 'Parts', unit: '£', get: b => cost(b), ok: v => v <= n }),
};
// Every client can be helped in three ways. Each way has to leave lots of different PCs that work.
const way = (name, hard, budget, fee, ...req) => ({ name, hard, budget, fee, req: [...req, R.cost(budget)] });
export const HARD = ['Easy', 'Normal', 'Hard'];
export const JOBS = [
  { who: 'Priya', title: 'A first gaming PC', say: 'I’ve saved up all year. I mostly race turnips online with my cousins and I just want it to feel smooth.', opts: [
    way('Just smooth', 0, 700, 40, R.fps('turnip', 110)),
    way('Room to grow', 1, 720, 60, R.fps('turnip', 140), R.ram(16)),
    way('Pocket money', 2, 660, 100, R.fps('turnip', 170))] },
  { who: 'Beatrix', title: 'The quiet study', say: 'My last computer sounded like a hairdryer. I would like to hear the clock. And room for forty years of photographs, please.', opts: [
    way('No more hairdryer', 0, 750, 50, R.noise(36), R.tb(1)),
    way('I want to hear the clock', 1, 820, 75, R.noise(33), R.tb(1)),
    way('Every photograph I own', 2, 880, 120, R.noise(32), R.tb(2))] },
  { who: 'Café Pomodoro', title: 'Something red for the counter', say: 'It sits by the till where everyone sees it. It has to be red, and the regulars play Hollow Orbit after closing.', opts: [
    way('Anything red', 0, 950, 60, R.hue('red', 'A red case'), R.fps('orbit', 60)),
    way('Red and ready to play', 1, 1150, 90, R.hue('red', 'A red case'), R.fps('orbit', 95)),
    way('Red with lights', 2, 1500, 150, R.hue('red', 'A red case'), R.glow(3), R.fps('orbit', 120))] },
  { who: 'Dex', title: 'Lights, camera, lights', say: 'Chat judges the setup before they judge me. Make it glow. Then make it fast.', opts: [
    way('Make it glow', 0, 1400, 80, R.glow(2), R.fps('turnip', 150)),
    way('Glow, then go', 1, 1600, 120, R.glow(3), R.fps('turnip', 210)),
    way('Blind the chat', 2, 2100, 200, R.glow(5), R.fps('turnip', 250))] },
  { who: 'Okafor & Lund', title: 'An architect’s render box', say: 'We render overnight and it never finishes by breakfast. Cores and memory first. Nobody here plays games.', opts: [
    way('Done by breakfast', 0, 1250, 100, R.render(70), R.ram(32)),
    way('Done by midnight', 1, 1550, 150, R.render(95), R.ram(32), R.temp(80)),
    way('Done before tea', 2, 1900, 240, R.render(112), R.ram(64), R.temp(74))] },
  { who: 'Marguerite', title: 'The cutting room', say: 'I edit documentaries in a wood-panelled room and I’m particular. It should look like furniture and behave like it.', opts: [
    way('It should look like furniture', 0, 1200, 110, R.wood(), R.render(50)),
    way('And hold all the film', 1, 1500, 170, R.wood(), R.render(75), R.tb(2)),
    way('And never make a sound', 2, 1800, 270, R.wood(), R.render(95), R.tb(2), R.noise(33))] },
  { who: 'Team Haywire', title: 'Tournament spare', say: 'One machine, on stage, under hot lights. If it stutters we lose. If it overheats we also lose.', opts: [
    way('It must not crash', 0, 1700, 130, R.fps('turnip', 230), R.temp(76)),
    way('No stutter, no heat', 1, 1950, 200, R.fps('turnip', 280), R.temp(70), R.ram(32)),
    way('Under the stage lights', 2, 2300, 320, R.fps('turnip', 330), R.temp(62), R.ram(32))] },
  { who: 'Ines', title: 'The one she’s been dreaming of', say: 'I finished my degree. I want Cinder Vale with everything switched on, and I want to stare at the machine as much as the screen.', opts: [
    way('Everything switched on', 0, 2500, 200, R.fps('cinder', 100)),
    way('White and bright', 1, 2900, 320, R.hue('white', 'A white case'), R.glow(3), R.fps('cinder', 110)),
    way('No compromises', 2, 4300, 500, R.fps('cinder', 130), R.glow(4), R.tb(2))] },
];

export const ROOM = {
  wall: [{ id: 'grey', name: 'Warm grey', c: '#8f8f8a', price: 0 }, { id: 'petrol', name: 'Petrol', c: '#17525a', price: 0 }, { id: 'brick', name: 'Brick red', c: '#8a3426', price: 80 }, { id: 'mustard', name: 'Mustard', c: '#b98316', price: 80 }, { id: 'plum', name: 'Plum', c: '#4b2742', price: 120 }],
  bench: [{ id: 'walnut', name: 'Walnut', c: '#ffffff', price: 0 }, { id: 'oak', name: 'Pale oak', c: '#ffe3b0', b: 2.1, price: 150 }, { id: 'ebony', name: 'Ebony', c: '#4a4542', price: 150 }],
  mat: [{ id: 'slate', name: 'Slate', c: '#3b4145', price: 0 }, { id: 'coral', name: 'Coral', c: '#d5583c', price: 60 }, { id: 'bone', name: 'Bone', c: '#d8d2c2', price: 60 }],
};

/* The laptop on the desk: what is in it, and how it runs */
export const LAPTOP = {
  spec: { cpu: { brand: 'Royzon', name: '7 PRO 5850U', cores: 8 }, gpu: { brand: 'AND', name: 'Raydeon Graphics', tdp: 28 }, ram: { gb: 16, mem: 'DDR4', mhz: 3200 }, storage: { brand: 'Samsong', name: 'PM9 512 GB', tb: .512, mbs: 3000, kind: 'm2' }, board: { brand: 'HQ', name: 'EliteBook 845' } },
  m: { cpuT: 51, gpuT: 48, noise: 24, watts: 28, fps: { turnip: 60, orbit: 22, cinder: 14 } },
};
