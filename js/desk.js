// Real things that stand on the desk next to the PC: the mouse, the laptop and the USB stick.
import * as THREE from 'three';
import { load } from './real.js';
import { partLight, SCRW } from './light.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), P = Math.PI;
const own = o => o.traverse(m => { if (m.isMesh) m.material = partLight(m.material.clone()); });

/* The mouse. Every room says where it stands and what colour it is. Its shadow is already in the room's stored light. */
export async function mouse(room) {
  const at = room.meta.mouse, g = at && await load('gmouse'); if (!g) return; const [x, y, z, turn, body, accent] = at, o = g.scene.clone(true); own(o); o.position.set(x, y, z); o.rotation.y = turn;
  const light = new THREE.Color(body).getHSL({}).l > .5; o.traverse(m => { if (!m.isMesh) return; m.castShadow = false; m.userData.noAO = true; const t = m.material; if (t.name === 'body') { t.map = dye(t.map, [body, light ? '#a5a9ae' : '#a9acb0']); t.roughness = .82; } else if (t.name === 'buttons') { t.map = null; t.color.set(body).multiplyScalar(light ? .94 : .8); t.roughness = light ? .34 : .4; } else if (t.name === 'wheel') t.color.set(accent || (light ? '#8b8f94' : '#1a1a1b')); });
  room.g.add(o); room.mouse = o;
}
// Repaints a dark picture with a light mark on it in two new colours
function dye(tex, [a, b]) {
  const im = tex.image, k = document.createElement('canvas'), n = k.width = k.height = 1024, g = k.getContext('2d'); g.drawImage(im, 0, 0, n, n); const d = g.getImageData(0, 0, n, n), p = d.data, A = hex(a), B = hex(b);
  for (let i = 0; i < p.length; i += 4) { const t = Math.min(1, Math.max(0, (p[i] - 62) / 100)); for (let c = 0; c < 3; c++) p[i + c] = A[c] + (B[c] - A[c]) * t; }
  g.putImageData(d, 0, 0); const o = new THREE.CanvasTexture(k); o.colorSpace = THREE.SRGBColorSpace; o.flipY = tex.flipY; o.channel = tex.channel; o.anisotropy = 4; return o;
}
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));

/* Where the desk top is, and where the laptop stands on it. lapAt turns a place on the laptop into one in the room. */
const TOP = -.14, AT = V(-5.9, TOP, 2.6), TURN = .25;
export const lapDir = (x, y, z) => V(x, y, z).applyAxisAngle(V(0, 1, 0), TURN), lapAt = (x, y, z) => lapDir(x, y, z).add(AT);

// The dark patch under something that was not there when the room's light was worked out
function under(w, d, soft, k) {
  const n = 64, c = document.createElement('canvas'), g = c.getContext('2d'), im = g.createImageData(c.width = n, c.height = n), W = w + soft * 2, D = d + soft * 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = Math.max(0, Math.abs((x + .5) / n - .5) * W - w / 2 + soft * .35), b = Math.max(0, Math.abs((y + .5) / n - .5) * D - d / 2 + soft * .35), t = Math.max(0, 1 - Math.hypot(a, b) / (soft * 1.3)); im.data[(y * n + x) * 4 + 3] = 255 * t * t * (3 - 2 * t); }
  g.putImageData(im, 0, 0); const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ color: '#000', map: new THREE.CanvasTexture(c), transparent: true, opacity: k, depthWrite: false })); m.rotation.x = -P / 2; m.position.y = .004; m.renderOrder = 1; return m;
}

// Lays a picture over a flat piece that has no picture coordinates of its own
function flat(m) {
  const q = m.geometry = m.geometry.clone(), p = q.attributes.position, uv = new Float32Array(p.count * 2); q.computeBoundingBox(); const { min: a, max: b } = q.boundingBox;
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) - a.x) / (b.x - a.x); uv[i * 2 + 1] = (p.getY(i) - a.y) / (b.y - a.y); } q.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/* The laptop. The lid turns about its hinge: open(1) is open, open(0) is shut. glow(1) lights the screen, and cv is what it shows. */
export async function laptop() {
  const g = await load('hq845'); if (!g) return null; const o = new THREE.Group(), s = g.scene.clone(true), lid = s.getObjectByName('lid'), flap = new THREE.Group(), cv = document.createElement('canvas'); own(s); cv.width = 1280; cv.height = 720;
  flap.position.set(0, .096, -1.0216); lid.position.sub(flap.position); flap.add(lid); s.add(flap); const shadow = under(3.16, 2.05, .5, .62); shadow.position.z = -.02; o.add(s, shadow); o.position.copy(AT); o.rotation.y = TURN;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const glass = partLight(new THREE.MeshStandardMaterial({ name: 'glass', color: '#050506', roughness: .16, emissive: '#fff', emissiveMap: tex, emissiveIntensity: 0 })); lid.traverse(m => { if (m.isMesh && m.material.name === 'screen') { m.material = glass; flat(m); } });
  return Object.assign(o, { cv, open(u) { flap.rotation.x = (1 - u) * 1.744; }, glow(u) { glass.emissiveIntensity = u * (SCRW.value || 1); }, picture() { tex.needsUpdate = true; }, slide(u) { o.position.copy(AT).add(lapDir(-(1 - u) * 5.5, 0, (1 - u) * 2.2)); } });
}

/* The USB stick. cap(1) turns the steel sleeve over the plug, cap(0) turns it out of the way. */
export async function stick() {
  const g = await load('ustick'); if (!g) return null; const o = new THREE.Group(), s = g.scene.clone(true), sl = s.getObjectByName('sleeve'), cap = new THREE.Group(); own(s); cap.position.y = .2312; sl.position.y -= .2312; cap.add(sl); s.add(cap); const shadow = under(.17, .6, .16, .55); shadow.rotation.x = P; shadow.position.set(0, .23, .049); o.add(s, shadow);
  return Object.assign(o, { shadow, cap(u) { cap.rotation.z = u * P; } });
}
/* Where the stick can be: lying on the desk, in the laptop's left side, or in the top of the case at `port` */
const across = (a, b, c) => Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, b, c));
export const SPOT = {
  desk: () => ({ p: V(-4.25, TOP + .051, 3.95), q: Q().setFromAxisAngle(V(0, 1, 0), -.7).multiply(Q().setFromAxisAngle(V(1, 0, 0), P / 2)), out: V(0, .9, 0) }),
  lap: () => ({ p: lapAt(-1.618, .087, -.521), q: across(lapDir(0, 0, 1), lapDir(-1, 0, 0), V(0, -1, 0)), out: lapDir(-.75, 0, 0) }),
  pc: port => ({ p: port.clone(), q: Q().setFromAxisAngle(V(0, 1, 0), P / 2), out: V(0, .8, 0) }),
};
// Carries the stick from where it is to a new place: out, across in a curve, and in. tween runs f(0..1) for some seconds.
export async function carry(o, to, port, tween) {
  const B = SPOT[to](port), A = o.at || SPOT.desk(), a = A.p.clone().add(A.out), b = B.p.clone().add(B.out), up = Math.min(2.6, a.distanceTo(b) * .3); o.shadow.visible = false;
  await tween(.3, u => o.position.lerpVectors(A.p, a, u)); await tween(.85, u => { o.position.lerpVectors(a, b, u); o.position.y += Math.sin(u * P) * up; o.quaternion.slerpQuaternions(A.q, B.q, u); o.cap(to === 'desk' ? u : o.shut ? 1 - Math.min(1, u * 1.6) : 0); }); o.shut = to === 'desk';
  await tween(.3, u => o.position.lerpVectors(b, B.p, u)); o.at = B; o.shadow.visible = to === 'desk';
}
export function lay(o, to, port) { const B = SPOT[to](port); o.at = B; o.position.copy(B.p); o.quaternion.copy(B.q); o.shut = to === 'desk'; o.cap(o.shut ? 1 : 0); o.shadow.visible = o.shut; }
