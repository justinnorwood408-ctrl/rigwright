// The other guns, built here piece by piece. Everything is in metres in the Fennec's own space: x is right, u is up, f is forward,
// the trigger sits at f 0.07, and the front grip at f 0.155, so the same hands and reload animations fit all of them.
import { THREE, clamp, v3 } from './core.js';
import { mergeGeometries } from '../vendor/three.bundle.js';
import { gunMaterial, paintedMaterial } from './gunlook.js';

/** price in $, dmg for head/body/limb, rpm, mag; kick: view recoil, drift: sideways recoil, hip/aim: spread in degrees, pow: push on bodies, win: money for a kill */
export const GUNS = {
  glock: { name: 'Glock 34', slot: 1, cat: 'pistol', price: 200, dmg: 25, head: 2.8, rpm: 420, mag: 17, auto: false, kick: 0.9, drift: 0.7, hip: 1.0, aim: 0.18, pow: 24, win: 300, reload: 1.55, note: 'Long slide, 17 rounds', snd: ['shot', 1.32, 0.5] },
  p250: { name: 'P250', slot: 1, cat: 'pistol', price: 300, dmg: 36, head: 2.9, rpm: 380, mag: 13, auto: false, kick: 1.5, drift: 0.9, hip: 1.1, aim: 0.16, pow: 34, win: 300, reload: 1.55, note: 'Hits harder than the Glock', snd: ['shot', 1.14, 0.6] },
  deagle: { name: 'Desert Eagle', slot: 1, cat: 'pistol', price: 700, dmg: 63, head: 3, rpm: 240, mag: 7, auto: false, kick: 4.2, drift: 1.6, hip: 1.9, aim: 0.12, pow: 80, win: 300, reload: 1.4, note: 'One shot to the head is plenty', snd: ['heavy', 1.15, 0.7] },
  mp9: { name: 'MP9', slot: 0, cat: 'mid', price: 1250, dmg: 22, head: 2.6, rpm: 857, mag: 30, auto: true, kick: 0.85, drift: 1.1, hip: 1.25, aim: 0.14, pow: 22, win: 600, reload: 1.5, note: 'Light and very fast', snd: ['shot', 1.2, 0.55], dot: true },
  fennec: { name: 'Fennec', slot: 0, cat: 'mid', price: 1500, dmg: 27, head: 2.6, rpm: 1091, mag: 36, auto: true, kick: 1, drift: 1, hip: 1.35, aim: 0.05, pow: 26, win: 600, reload: 1.28, note: 'Your own Fennec', snd: ['shot', 1, 0.62] },
  ump: { name: 'UMP-45', slot: 0, cat: 'mid', price: 1200, dmg: 34, head: 2.5, rpm: 666, mag: 25, auto: true, kick: 1.15, drift: 0.8, hip: 1.5, aim: 0.13, pow: 38, win: 600, reload: 1.25, note: 'Slow, steady, heavy bullets', snd: ['shot', 0.86, 0.62] },
  xm1014: { name: 'XM1014', slot: 0, cat: 'mid', price: 2000, dmg: 17, head: 1.6, rpm: 200, mag: 7, auto: true, pellets: 9, kick: 4, drift: 1.4, hip: 3.4, aim: 2.6, pow: 34, win: 900, reload: 1.15, note: 'Nine pellets, takes limbs off', snd: ['heavy', 0.95, 0.75] },
  m249: { name: 'M249', slot: 0, cat: 'heavy', price: 5200, dmg: 32, head: 2.6, rpm: 750, mag: 100, auto: true, kick: 1.45, drift: 1.5, hip: 2.1, aim: 0.2, pow: 40, win: 300, reload: 0.85, note: 'A hundred rounds', snd: ['shot', 0.78, 0.7], slow: 0.88 },
  galil: { name: 'Galil AR', slot: 0, cat: 'rifle', price: 1800, dmg: 31, head: 3, rpm: 666, mag: 35, auto: true, kick: 1.25, drift: 1.1, hip: 1.8, aim: 0.1, pow: 32, win: 300, reload: 1.25, note: 'The budget rifle', snd: ['shot', 0.93, 0.62], slow: 0.95 },
  ak47: { name: 'AK-47', slot: 0, cat: 'rifle', price: 2700, dmg: 37, head: 4, rpm: 600, mag: 30, auto: true, kick: 1.9, drift: 1.5, hip: 1.9, aim: 0.08, pow: 44, win: 300, reload: 1.3, note: 'Kills with one headshot', snd: ['heavy', 1.32, 0.62], slow: 0.95 },
  m4a4: { name: 'M4A4', slot: 0, cat: 'rifle', price: 2900, dmg: 33, head: 3.2, rpm: 666, mag: 30, auto: true, kick: 1.3, drift: 0.9, hip: 1.7, aim: 0.05, pow: 34, win: 300, reload: 1.35, note: 'Easy to control, red dot', snd: ['shot', 0.96, 0.66], slow: 0.95, dot: true },
  ssg08: { name: 'SSG 08', slot: 0, cat: 'rifle', price: 1700, dmg: 80, head: 4, rpm: 48, mag: 10, auto: false, bolt: true, scope: 0.3, kick: 3.4, drift: 0.8, hip: 4, aim: 0.01, pow: 90, win: 300, reload: 1.2, note: 'Light sniper rifle', snd: ['heavy', 1.08, 0.7] },
  aug: { name: 'Steyr AUG', slot: 0, cat: 'rifle', price: 3300, dmg: 30, head: 3.4, rpm: 650, mag: 30, auto: true, scope: 0.5, kick: 1.15, drift: 0.8, hip: 1.9, aim: 0.03, pow: 33, win: 300, reload: 1.15, note: 'Short rifle with a scope on top', snd: ['shot', 0.98, 0.64], slow: 0.95 },
  xm2010: { name: 'XM2010', slot: 0, cat: 'rifle', price: 4200, dmg: 104, head: 4, rpm: 46, mag: 5, auto: false, bolt: true, scope: 0.24, kick: 4.6, drift: 0.9, hip: 5, aim: 0.005, pow: 150, win: 100, reload: 1.12, note: 'Quieter sniper, faster bolt than the AWP', snd: ['heavy', 0.92, 0.66], slow: 0.9 },
  negev: { name: 'Negev NG7', slot: 0, cat: 'heavy', price: 4600, dmg: 38, head: 2.6, rpm: 700, mag: 120, auto: true, kick: 1.75, drift: 1.6, hip: 2.4, aim: 0.18, pow: 48, win: 300, reload: 0.82, note: 'Big bullets, 120 on the belt', snd: ['heavy', 1.25, 0.6], slow: 0.84 },
  xm250: { name: 'XM250', slot: 0, cat: 'heavy', price: 5700, dmg: 42, head: 2.8, rpm: 780, mag: 100, auto: true, kick: 1.6, drift: 1.2, hip: 2.2, aim: 0.12, pow: 52, win: 300, reload: 0.9, note: 'New army machine gun with a silencer', snd: ['heavy', 1.42, 0.5], slow: 0.88 },
  gustaf: { name: 'Carl Gustaf', slot: 0, cat: 'heavy', price: 6500, dmg: 330, head: 1, rpm: 40, mag: 1, auto: false, rocket: true, scope: 0.45, kick: 6, drift: 0.4, hip: 0.8, aim: 0.02, pow: 300, win: 300, reload: 0.8, note: 'One rocket. Keep clear of the back end', snd: ['heavy', 0.6, 1], slow: 0.8 },
  awp: { name: 'AWP', slot: 0, cat: 'rifle', price: 4750, dmg: 118, head: 4, rpm: 41, mag: 5, auto: false, bolt: true, scope: 0.22, kick: 5.5, drift: 1, hip: 6, aim: 0.005, pow: 190, win: 100, reload: 1.05, note: 'One shot, anywhere', snd: ['heavy', 0.74, 0.9], slow: 0.85 },
};
/** Things in the buy menu that are not guns. */
export const GEAR = {
  vest: { name: 'Kevlar vest', cat: 'gear', price: 650, note: 'Takes most of each bullet' }, helmet: { name: 'Vest + helmet', cat: 'gear', price: 1000, note: 'Better cover against bullets and blasts' }, health: { name: 'Health shot', cat: 'gear', price: 300, note: 'Back to full health now' },
  he: { name: 'HE grenade', cat: 'nade', price: 300, note: 'Big bang, big mess', max: 3 }, fire: { name: 'Fire bomb', cat: 'nade', price: 400, note: 'Burns for seven seconds', max: 2 }, drone: { name: 'FPV drone', cat: 'heavy', price: 1800, note: 'Press L to launch it. You fly it yourself, straight into them', max: 2 },
};
export const MENU = [['gear', 'Equipment'], ['pistol', 'Pistols'], ['mid', 'Mid-tier'], ['rifle', 'Rifles'], ['heavy', 'Heavy'], ['nade', 'Grenades']];
export const FORD_GUNS = ['fennec', 'fennec', 'ak47', 'ak47', 'm4a4', 'm4a4', 'galil', 'ump', 'mp9', 'xm1014'];

// ---------------------------------------------------------------- building blocks
const COL = { steel: '#3a3d42', dark: '#1d1f22', black: '#121315', poly: '#232528', grey: '#6d7177', silver: '#a7abb0', wood: '#5a3016', wood2: '#63381b', green: '#4c5a3a', tan: '#8d7a58', brass: '#b8893a', red: '#8c1a12' };
class Kit {
  constructor() { this.sets = { body: { metal: [], matte: [], wood: [] }, slide: { metal: [], matte: [], wood: [] }, mag: { metal: [], matte: [], wood: [] } }; this.part = 'body'; this.mat = 'metal'; this.col = COL.steel; }
  on(part) { this.part = part; return this; }
  as(mat, col) { this.mat = mat; this.col = COL[col] || col; return this; }
  add(g) {
    const n = g.index ? g.toNonIndexed() : g, P = n.attributes.position, c = new THREE.Color(this.col), C = new Float32Array(P.count * 3), U = new Float32Array(P.count * 2), N = n.attributes.normal;
    for (let i = 0; i < P.count; i++) { c.toArray(C, i * 3); const x = Math.abs(N.getX(i)), y = Math.abs(N.getY(i)), z = Math.abs(N.getZ(i)); U[i * 2] = (z > x && z > y ? P.getX(i) : P.getZ(i)) * 7; U[i * 2 + 1] = (y > x && y > z ? P.getX(i) : P.getY(i)) * 7; }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', P); o.setAttribute('normal', N); o.setAttribute('uv', new THREE.BufferAttribute(U, 2)); o.setAttribute('color', new THREE.BufferAttribute(C, 3)); this.sets[this.part][this.mat].push(o); return this;
  }
  /** A side view drawn as [f, u] points and given a width; edges are bevelled. */
  side(pts, w, { x = 0, b = 0.0022, holes = [] } = {}) {
    const mk = (p, k) => { const s = new k(); p.forEach(([f, u], i) => (i ? s.lineTo(f, u) : s.moveTo(f, u))); s.closePath(); return s; }, s = mk(pts, THREE.Shape); for (const h of holes) s.holes.push(mk(h, THREE.Path));
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.0005, w - b * 2), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 6 }); g.translate(0, 0, -(w - b * 2) / 2); g.rotateY(Math.PI / 2); g.translate(x, 0, 0); return this.add(g);
  }
  box(f0, f1, u0, u1, w, o) { return this.side([[f0, u0], [f1, u0], [f1, u1], [f0, u1]], w, o); }
  /** A round bar along the gun. */
  rod(f0, f1, u, r, { r2 = r, x = 0, n = 20, open = false } = {}) { const g = new THREE.CylinderGeometry(r2, r, f1 - f0, n, 1, open); g.rotateX(-Math.PI / 2); g.translate(x, u, -(f0 + f1) / 2); return this.add(g); }
  tube(f0, f1, u, r, t, x = 0) { const g = new THREE.LatheGeometry([[r - t, 0], [r, 0], [r, f1 - f0], [r - t, f1 - f0], [r - t, 0]].map(p => new THREE.Vector2(...p)), 28).toNonIndexed(); g.computeVertexNormals(); g.rotateX(-Math.PI / 2); g.translate(x, u, -f0); return this.add(g); }
  pin(f, u, r, w, x = 0) { const g = new THREE.CylinderGeometry(r, r, w, 14); g.rotateZ(Math.PI / 2); g.translate(x, u, -f); return this.add(g); }
  rail(f0, f1, u, w = 0.021) { this.box(f0, f1, u - 0.004, u, w * 0.75, { b: 0.0006 }); for (let f = f0; f + 0.006 < f1; f += 0.01) this.box(f, f + 0.0056, u, u + 0.0042, w, { b: 0.0008 }); return this; }
  ribs(f0, f1, step, u0, u1, w, lean = 0) { for (let f = f0; f < f1; f += step) this.side([[f, u0], [f + step * 0.45, u0], [f + step * 0.45 + lean, u1], [f + lean, u1]], w, { b: 0.0005 }); return this; }
  trigger(f = 0.07, u = -0.052, r = 0.021) { const g = new THREE.TorusGeometry(r, 0.0024, 8, 18, Math.PI); g.scale(1.25, 0.95, 1); g.rotateZ(Math.PI); g.rotateY(Math.PI / 2); g.translate(0, u, -f); this.add(g); return this.side([[f - 0.004, u + 0.003], [f + 0.003, u + 0.003], [f + 0.004, u - 0.013], [f + 0.001, u - 0.014]], 0.005, { b: 0.0008 }); }
  grip(col = 'poly', back = 0) { this.as('matte', col).side([[0.036, -0.05], [0.028, -0.07], [0.014 + back, -0.142], [-0.026 + back, -0.136], [-0.014, -0.082], [-0.022, -0.05]], 0.029, { b: 0.0065 }); return this.ribs(-0.004, 0.018, 0.0075, -0.12, -0.075, 0.0305, 0.012); }
  /** Post in front, ring at the back. */
  irons(front, rear, u, base) { this.as('metal', 'dark').box(front - 0.006, front + 0.006, base, u - 0.009, 0.013).box(front - 0.0015, front + 0.0015, u - 0.012, u, 0.0022, { b: 0.0003 }); for (const s of [-1, 1]) this.side([[front - 0.005, u - 0.012], [front + 0.005, u - 0.012], [front + 0.003, u + 0.006], [front - 0.003, u + 0.006]], 0.0022, { x: s * 0.0088, b: 0.0005 }); this.box(rear - 0.007, rear + 0.007, base, u - 0.01, 0.018); const g = new THREE.TorusGeometry(0.0072, 0.0016, 8, 22); g.translate(0, u, -rear); return this.add(g); }
  notch(front, rear, u, base) { this.as('metal', 'black').box(front - 0.004, front + 0.004, base, u, 0.0034, { b: 0.0005 }); for (const s of [-1, 1]) this.box(rear - 0.004, rear + 0.004, base, u, 0.0075, { x: s * 0.0072, b: 0.0005 }); this.box(rear - 0.004, rear + 0.004, base, base + 0.003, 0.02, { b: 0.0005 }); this.as('matte', '#e8ffe0'); const dot = (x, f) => { const g = new THREE.CircleGeometry(0.0012, 10); g.translate(x, u - 0.0024, -f + 0.0002); this.add(g); }; dot(0, front - 0.004); dot(-0.0068, rear - 0.004); dot(0.0068, rear - 0.004); return this; }
  dotSight(f, u, base) { this.as('metal', 'black').box(f - 0.022, f + 0.022, base, base + 0.008, 0.026); this.box(f - 0.012, f + 0.012, base + 0.006, u - 0.013, 0.014).tube(f - 0.026, f + 0.026, u, 0.017, 0.0022); this.pin(f + 0.004, u, 0.006, 0.01, 0.021); this.rod(f - 0.002, f + 0.01, u + 0.019, 0.006); this.dot = [f, u]; return this; }
  scope(f, u, L, base, col = 'black') { this.as('metal', col).rod(f - L * 0.32, f + L * 0.3, u, 0.0145).rod(f + L * 0.28, f + L * 0.36, u, 0.0145, { r2: 0.025 }).tube(f + L * 0.36, f + L * 0.5, u, 0.025, 0.002).rod(f - L * 0.4, f - L * 0.32, u, 0.02, { r2: 0.0145 }).tube(f - L * 0.5, f - L * 0.4, u, 0.02, 0.002); this.pin(f, u, 0.011, 0.05).rod(f - 0.011, f + 0.011, u, 0.018); const g = new THREE.CylinderGeometry(0.011, 0.011, 0.016, 16); g.translate(0, u + 0.021, -f); this.add(g); for (const q of [-0.2, 0.2]) { this.tube(f + L * q - 0.009, f + L * q + 0.009, u, 0.0175, 0.004); this.box(f + L * q - 0.009, f + L * q + 0.009, base, u - 0.014, 0.018); } this.as('metal', '#253a58'); for (const [a, r, s] of [[0.485, 0.0232, 1], [-0.49, 0.0182, -1]]) { const l = new THREE.CircleGeometry(r, 24); if (s > 0) l.rotateY(Math.PI); l.translate(0, u, -(f + L * a)); this.add(l); } return this; }
  /** A curved magazine: rows of points down its front and back. */
  curve(f, u, len, bend, d, w, lean = 0.0) { const A = [], B = []; for (let i = 0; i <= 8; i++) { const t = i / 8, q = t * bend; const cu = u - len * Math.sin(q || 1e-4) / (bend || 1e-4) , cf = f + (bend ? len * (1 - Math.cos(q)) / bend : 0) + lean * t; const nx = Math.cos(q), ny = Math.sin(q); A.push([cf + nx * d / 2, cu + ny * d / 2]); B.unshift([cf - nx * d / 2, cu - ny * d / 2]); } this.side([...A, ...B], w, { b: 0.003 }); return this; }
}

/** Guns that come from a model file: put the loaded scene in here before the first gun is made. */
export const models = {};
const BUILD = {
  glock: K => {                                          // a packed model, sorted into the same moving parts
    const LOOK = { 'h-190': ['metal', '#24262a'], polymer: ['matte', '#1c1e21'], stell: ['metal', '#54585e'], tritium: ['matte', '#ff2a14'] };
    models.glock.updateMatrixWorld(true); models.glock.traverse(o => {
      if (!o.isMesh) return; let n = o; while (n && !/__/.test(n.name)) n = n.parent; const [m, col] = LOOK[o.material.name] || LOOK.polymer, g = new THREE.BufferGeometry(), src = o.geometry, P = new Float32Array(src.attributes.position.count * 3), N = new Float32Array(P.length), v = new THREE.Vector3(), k = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < P.length / 3; i++) { v.fromBufferAttribute(src.attributes.position, i).applyMatrix4(o.matrixWorld).toArray(P, i * 3); v.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(k).normalize().toArray(N, i * 3); }
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(src.index); K.on(n.name.split('__')[0]).as(m, col).add(g);
    });
    return { muzzle: [0.1895, -0.0125], sight: 0.0052, eye: -0.07, slide: 0.036, load: [0, 0.012, 0.155], hold: [0.002, -0.062, 0.13] };
  },
};

// ---------------------------------------------------------------- materials and finished models
let mats; const made = {};
function noise(draw, n = 256) { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); draw(x, n); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
function materials() {
  if (mats) return mats; let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const worn = noise((x, n) => { x.fillStyle = '#b4b4b4'; x.fillRect(0, 0, n, n); for (let i = 0; i < 2600; i++) { const g = r() * 255 | 0; x.fillStyle = `rgba(${g},${g},${g},.09)`; x.fillRect(r() * n, r() * n, 1 + r() * 3, 1 + r() * 3); } for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(${r() < 0.6 ? 40 : 255},${r() < 0.6 ? 40 : 255},60,.16)`; x.lineWidth = 0.6; const a = r() * n, b = r() * n; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (r() - 0.3) * 60, b + (r() - 0.5) * 16); x.stroke(); } });
  const pores = noise((x, n) => { x.fillStyle = '#808080'; x.fillRect(0, 0, n, n); for (let i = 0; i < 9000; i++) { const g = r() < 0.5 ? 90 : 170; x.fillStyle = `rgba(${g},${g},${g},.5)`; x.fillRect(r() * n, r() * n, 1.4, 1.4); } });
  const grain = noise((x, n) => { x.fillStyle = '#d8c2a8'; x.fillRect(0, 0, n, n); for (let i = 0; i < 240; i++) { const y = r() * n, a = r(); x.strokeStyle = `rgba(${a < 0.6 ? '50,20,5' : '255,210,150'},${0.1 + r() * 0.22})`; x.lineWidth = 0.6 + r() * 2.2; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(n * 0.33, y + (r() - 0.5) * 12, n * 0.66, y + (r() - 0.5) * 12, n, y); x.stroke(); } }); grain.colorSpace = THREE.SRGBColorSpace;
  const M = o => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  mats = { metal: M({ metalness: 0.82, roughness: 0.62, roughnessMap: worn }), matte: M({ metalness: 0, roughness: 0.72, bumpMap: pores, bumpScale: 0.6 }), wood: M({ metalness: 0, roughness: 0.5, map: grain }) }; mats.metal.name = 'gun_metal'; mats.matte.name = 'gun_matte'; mats.wood.name = 'gun_wood'; return mats;
}
/** What every surface on the guns is made of: colour, how metallic, how rough, how worn, and the kind of grain. */
export const SURFACES = {"blued": ["#30343b", 0.9, 0.42, 0.85, 0], "park": ["#3d4146", 0.72, 0.62, 0.7, 0], "black": ["#26282c", 0.65, 0.55, 0.6, 0], "dark": ["#33363b", 0.8, 0.5, 0.75, 0], "steel": ["#5c6066", 1, 0.38, 0.3, 3], "bright": ["#a9adb3", 1, 0.28, 0.2, 3], "silver": ["#8f9398", 1, 0.34, 0.25, 3], "poly": ["#26292c", 0, 0.62, 0.45, 1], "polyg": ["#363a3e", 0, 0.6, 0.45, 1], "polyo": ["#454b34", 0, 0.66, 0.5, 1], "green": ["#3d4a2c", 0, 0.6, 0.55, 1], "rubber": ["#1a1b1d", 0, 0.86, 0.25, 4], "wood": ["#5a3216", 0, 0.5, 0.5, 2], "wood2": ["#4a2810", 0, 0.5, 0.5, 2], "brass": ["#b5852f", 1, 0.3, 0.2, 3], "copper": ["#9a5430", 1, 0.35, 0.2, 3], "grey": ["#4a4e54", 0.85, 0.45, 0.6, 0], "olive": ["#4a5237", 0.25, 0.62, 0.7, 0], "glass": ["#1a2c4c", 0.2, 0.06, 0, 5], "white": ["#c9cdd0", 0, 0.6, 0.3, 6], "red": ["#a01c12", 0, 0.55, 0.4, 6], "tan": ["#7c6a4a", 0, 0.65, 0.5, 1], "bore": ["#050505", 0.2, 0.9, 0, 4], "shell": ["#8c1712", 0, 0.45, 0.4, 1]};
/** Guns unpacked from assets/guns: main.js puts them in here before the first one is made. */
export const packs = {}, GUN_PACKS = ['ak47', 'm249', 'xm1014', 'awp', 'ssg08', 'galil', 'p250', 'deagle', 'mp9', 'ump', 'm4a4', 'aug', 'xm2010', 'xm250', 'negev', 'gustaf', 'drone'];
const skins = {}, BASE = { eye: 0.045, slide: 0.03, load: [0, 0, 0], hold: [0, 0, 0] };
const skin = (id, view) => (skins[id + view] ||= packs[id].bump ? paintedMaterial(packs[id].look, packs[id].bump) : gunMaterial(packs[id].look));
/** Guns in your hands get brighter reflections than the ones lying about. */
export function gunShine(env, k) { gunShine.v = [env, k]; for (const id in packs) { const m = skin(id, 1); m.envMap = env; m.envMapIntensity = k; } }
/** The three moving groups of one gun (body, slide, mag) with shared geometry, plus where its muzzle and sights are. */
export function gunModel(id) {
  let g; if (packs[id]) { const D = packs[id]; g = { info: { ...BASE, ...D.info } }; ['body', 'slide', 'mag'].forEach((p, i) => { g[p] = new THREE.Group(); const geo = D.lods[0].parts[i]; if (geo) { const q = new THREE.Mesh(geo, skin(id, 1)); q.name = id + '_' + p; g[p].add(q); } }); }
  else {
    const D = made[id] ||= (() => { const K = new Kit(), info = BUILD[id](K), out = { info: { ...BASE, dot: K.dot, ...info }, parts: {} }; for (const p in K.sets) { out.parts[p] = []; for (const m in K.sets[p]) if (K.sets[p][m].length) out.parts[p].push([mergeGeometries(K.sets[p][m]), m]); } return out; })(), M = materials();
    g = { info: D.info }; for (const p in D.parts) { g[p] = new THREE.Group(); for (const [geo, m] of D.parts[p]) { const q = new THREE.Mesh(geo, M[m]); q.name = id + '_' + p; g[p].add(q); } }
  }
  if (g.info.dot) { const [f, u] = g.info.dot, d = new THREE.Mesh(new THREE.CircleGeometry(0.0009, 12), new THREE.MeshBasicMaterial({ color: '#ff2a1a', toneMapped: false, transparent: true })); d.position.set(0, u, -f - 0.02); g.body.add(d); g.dot = d; }
  return g;
}
export function gunMaterials() { return [...Object.values(materials()), ...Object.values(skins)]; }
/** One piece of a painted gun (0 body, 1 moving part, 2 magazine or rocket), for use out in the world. */
export function gunPart(id, i) { const m = new THREE.Mesh(packs[id].lods[0].parts[i], skin(id, 0)); m.castShadow = true; return m; }
/** The drone, with propellers that can turn. */
export function droneModel() {
  const D = packs.drone.lods[0].parts, hubs = packs.drone.info.hubs, g = new THREE.Group(), body = new THREE.Mesh(D[0], skin('drone', 0)); body.castShadow = true; g.add(body); g.props = [];
  D.slice(1).forEach((geo, i) => { const h = new THREE.Group(), m = new THREE.Mesh(geo, body.material), c = hubs[i]; h.position.set(c[0], 0, c[1]); m.position.set(-c[0], 0, -c[1]); m.castShadow = true; h.add(m); h.dir = i % 2 ? 1 : -1; g.add(h); g.props.push(h); }); return g;
}
/** One still object, for hands, floors and pictures. lod 1 is a simpler copy for people further away. */
export function gunWhole(id, shadow = true, lod = 0) {
  let o; if (packs[id]) { o = new THREE.Group(); o.add(new THREE.Mesh(packs[id].lods[lod].whole, skin(id, 0))); o.userData.info = { ...BASE, ...packs[id].info }; } else { const g = gunModel(id); o = new THREE.Group(); o.add(g.body, g.slide, g.mag); o.userData.info = g.info; }
  o.traverse(m => { m.castShadow = shadow; m.receiveShadow = shadow; }); return o;
}

/** Things somebody else brings: how to make the vest and the helmet from the soldier's own clothes (see me.js). */
export const worn = {};
/** Small models for the other things you can buy. */
export function gearModel(id) {
  if (id === 'drone') return droneModel();
  if (worn.piece && (id === 'vest' || id === 'helmet')) { const g = new THREE.Group(), m = worn.piece(id); m.castShadow = true; g.add(m); return g; }
  const K = new Kit(), g = new THREE.Group(); K.as('matte', 'green'); const lathe = (p, c, mat = 'matte') => { K.as(mat, c); const q = new THREE.LatheGeometry(p.map(a => new THREE.Vector2(...a)), 24).toNonIndexed(); q.computeVertexNormals(); K.add(q); };
  if (id === 'he') { lathe([[0, -0.04], [0.02, -0.038], [0.032, -0.02], [0.034, 0.0], [0.03, 0.022], [0.016, 0.036], [0, 0.037]], '#48552f'); lathe([[0.012, 0.034], [0.012, 0.052], [0, 0.053]], 'steel', 'metal'); lathe([[0.0345, -0.004], [0.0348, 0.004]], '#c9a227'); K.as('metal', 'grey').side([[-0.006, 0.05], [0.016, 0.054], [0.04, 0.02], [0.038, -0.02], [0.034, -0.02], [0.035, 0.018], [0.014, 0.045], [-0.006, 0.043]], 0.011); }
  if (id === 'fire') { lathe([[0, -0.06], [0.03, -0.06], [0.034, -0.05], [0.034, 0.012], [0.026, 0.032], [0.012, 0.046], [0.011, 0.076], [0, 0.076]], '#6b3a12', 'metal'); lathe([[0.0125, 0.066], [0.015, 0.08], [0.008, 0.108], [0, 0.112]], '#e8dcc4'); lathe([[0.0345, -0.036], [0.0347, -0.006]], '#d9c9a0'); }
  if (id === 'vest' || id === 'helmet') { K.as('matte', '#30363d').side([[-0.16, -0.22], [0.16, -0.22], [0.17, -0.02], [0.12, 0.06], [0.11, 0.2], [0.06, 0.21], [0.05, 0.12], [-0.05, 0.12], [-0.06, 0.21], [-0.11, 0.2], [-0.12, 0.06], [-0.17, -0.02]], 0.07, { b: 0.02 }); K.as('matte', '#1f2429'); for (const x of [-0.1, 0, 0.1]) K.side([[x - 0.04, -0.19], [x + 0.04, -0.19], [x + 0.04, -0.07], [x - 0.04, -0.07]], 0.04, { x: 0.04, b: 0.008 }); K.side([[-0.1, -0.03], [0.1, -0.03], [0.1, 0.02], [-0.1, 0.02]], 0.02, { x: 0.035, b: 0.004 }); }
  if (id === 'helmet') { const s = new THREE.SphereGeometry(0.12, 24, 12, 0, 6.29, 0, 1.75); s.scale(1.1, 1, 0.95); s.translate(0.06, 0.29, 0); K.as('matte', '#3b434b').add(s); }
  if (id === 'health') { K.as('matte', '#e9edf0').rod(-0.09, 0.05, 0, 0.022).as('matte', '#d13a2c').rod(-0.02, 0.01, 0, 0.0225).as('metal', 'silver').rod(0.05, 0.075, 0, 0.012).rod(0.075, 0.12, 0, 0.0022).as('matte', '#d13a2c').rod(-0.11, -0.09, 0, 0.014); }
  const M = materials(); for (const m in K.sets.body) if (K.sets.body[m].length) { const q = new THREE.Mesh(mergeGeometries(K.sets.body[m]), M[m]); q.castShadow = true; g.add(q); } return g;
}
