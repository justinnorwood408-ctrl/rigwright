// The OG room: pictures and names on the wall. Put a picture in assets/og and add { "name": ..., "file": ... } to og.json.
import { THREE } from './core.js';
import { fetchBytes } from './assets.js';

export const ROOM = { x0: 22, z0: -56, x1: 38, z1: -48 };
// where the frames hang: middle of the picture, and the way it looks. The best place comes first.
const N = -55.5, SPOTS = [[30, N, 0, 1], [27.25, N, 0, 1], [32.75, N, 0, 1], [24.5, N, 0, 1], [35.5, N, 0, 1], [22.5, -53.5, 1, 0], [37.5, -53.5, -1, 0], [22.5, -50.5, 1, 0], [37.5, -50.5, -1, 0], [25.3, -48.5, 0, -1], [34.7, -48.5, 0, -1]], Y = 2.15;

export function ogRoom({ box, wall, slab, label, rooms }) {
  const { x0, z0, x1, z1 } = ROOM; box(x0 + 0.5, 0, z0 + 0.5, x1 - 0.5, 0.05, z1 - 0.5, 'dark', 'b');
  wall('x', z1 - 0.5, x0, x1, 0, 5.75, 0.5, 'wall', [[28.5, 31.5, 0, 3]]); box(x0, 5.75, z1 - 0.5, x1, 6, z1, 'orange'); wall('x', z0, x0, x1, 0, 4.5, 0.5, 'white'); wall('z', x0, z0 + 0.5, z1 - 0.5, 0, 4.5, 0.5, 'white'); wall('z', x1 - 0.5, z0 + 0.5, z1 - 0.5, 0, 4.5, 0.5, 'white'); slab(x0, z0, x1, z1 - 0.5, 4.5, 4.75, [], 'white');
  for (const x of [28.25, 31.5]) box(x, 0, z1, x + 0.25, 3.25, z1 + 0.1, 'yellow', 'bn'); box(28.5, 3, z1, 31.5, 3.25, z1 + 0.1, 'yellow', 'n'); box(28, 0.05, -52.4, 32, 0.5, -51.6, 'orange', 'b');
  for (const [x, z, nx, nz] of SPOTS) { const a = nz ? 0.9 : 0.06, b = nx ? 0.9 : 0.06, X = x + nx * 0.06, Z = z + nz * 0.06; box(X - a, Y - 1.35, Z - b, X + a, Y + 0.9, Z + b, 'yellow'); }
  label('OG ROOM', 30, 4.5, z1 + 0.01, 's', 1.1, '#ffffff'); label('THE OGS', 30, 3.75, z0 + 0.51, 's', 0.7, '#efb43a'); rooms.push({ x0, z0, x1, z1, y: 4.4 });
}

export async function hang(W) {
  let list = []; try { list = JSON.parse(new TextDecoder().decode(await fetchBytes('assets/og/og.json'))).people || []; } catch (e) { console.error(e); }
  const C = 4, R = 3, w = 256, h = 320, cv = document.createElement('canvas'); cv.width = C * w; cv.height = R * h; const x = cv.getContext('2d'), fit = (t, y, size, col) => { let s = size; do x.font = `700 ${s}px "Barlow Condensed", "Arial Narrow", sans-serif`; while (x.measureText(t).width > w - 20 && (s -= 2) > 12); x.fillStyle = col; x.fillText(t, w / 2, y, w - 12); }; x.textAlign = 'center'; x.textBaseline = 'middle';
  await Promise.all(SPOTS.map(async (_, i) => {
    const o = list[i]; let im = null; if (o?.file) try { im = await createImageBitmap(new Blob([await fetchBytes('assets/og/' + o.file)], { type: 'image/webp' })); } catch (e) { console.error(e); }
    x.save(); x.translate((i % C) * w, ((i / C) | 0) * h); x.fillStyle = '#171b21'; x.fillRect(0, 0, w, h); if (im) { const s = Math.min(im.width, im.height); x.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, w, w); } else { x.fillStyle = '#262d36'; x.fillRect(0, 0, w, w); fit(o ? o.name[0].toUpperCase() : 'OG', w / 2 + 6, 120, o ? '#efb43a' : '#47515e'); } x.fillStyle = '#0e1115'; x.fillRect(0, w, w, h - w); fit(o ? o.name : 'Coming soon', w + 34, o ? 46 : 32, o ? '#ffffff' : '#8b96a3'); x.restore();
  }));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const P = [], U = [], I = [];
  SPOTS.forEach(([a, b, nx, nz], i) => { const u = (i % C) / C, v = 1 - ((i / C) | 0) / R, k = P.length / 3; for (const [s, q] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(a + nx * 0.13 + nz * s * 0.8, Y - 1.2 + q * 2, b + nz * 0.13 - nx * s * 0.8); U.push(u + (s > 0 ? 1 : 0) / C, v - (1 - q) / R); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.8, 1.8, 1.8) })); m.name = 'og'; W.put(m);
}
