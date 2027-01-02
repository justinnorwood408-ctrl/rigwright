// The rooms. Each one is a finished model with its light already worked out (rooms/*.json and *.jpg). This file loads it, gives
// every surface its material, and hands back the parts the game needs: the screen, the lamp, the colours that go with it.
import * as THREE from 'three';
import { surf } from './surf.js';
import { U, SCRW, roomLight } from './light.js';
import { WOODS } from './kit.js';
import * as X from './textures.js';
import { unpack } from './pack.js';

/* Rooms to choose from: file, name, line under the name */
export const ROOMS = [
  ['sunlit', 'Sunlit', 'Late sun, leaf shadows, walnut'], ['meadow', 'Meadow', 'A white desk with a view'], ['mono', 'Black and white', 'White blinds and one tall plant'],
  ['violet', 'Violet', 'Neon in the corner, ivy, two screens'], ['slate', 'Slate', 'Slats lit from behind'], ['sunset', 'Sunset', 'Orange disc lamp and neon'],
  ['blackout', 'Blackout', 'Black panels, two bars of light'], ['blinds', 'Black blinds', 'White desk, pink keys, light panels'], ['workshop', 'Workshop', 'Pegboard and hand tools'],
];
export const WALLS = ['fold', 'sage', 'morning', 'ink', 'blossom', 'smoke', 'dusk', 'chrome', 'sword', 'dawn'];   // pictures for screens
const here = n => new URL('../' + n, import.meta.url).href, picFile = n => here((WALLS.includes(n) || n === 'blossom2' ? 'img/wall/' : 'rooms/pic/') + n + '.webp');

const pics = {}, loader = new THREE.TextureLoader();
export const pic = n => pics[n] ??= loader.loadAsync(picFile(n)).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }).catch(() => null);
/* A file, with a report of how much has arrived */
async function fetchAll(url, say) { const r = await fetch(url); if (!r.ok) throw new Error(url); const n = +r.headers.get('content-length') || 0, rd = r.body?.getReader(); if (!rd) return r.arrayBuffer(); const l = []; let got = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; l.push(value); got += value.length; say?.(got, n); } const o = new Uint8Array(got); let p = 0; for (const a of l) { o.set(a, p); p += a.length; } return o.buffer; }

const v4 = a => new THREE.Vector4(...a), col = c => new THREE.Color(c);
/* Painted surface: map, bumps and shine. n = depth of the bumps, uv = [repeats per unit, across, turn a quarter] */
const painted = (kind, o, n, uv, more = {}) => { const s = surf(kind, o), m = new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normal, normalScale: new THREE.Vector2(n, n), roughnessMap: s.orm, roughness: 1, ...more }); m.userData.uv = v4([...uv, 0].slice(0, 4)); return m; };
const shade = (c, k) => '#' + col(c).multiplyScalar(k).getHexString();
const SOLID = {
  wood: (c, n, turn = 0) => { const [a, b, k, g] = WOODS[c]; return painted('slab', { a, b, c: k, k: [3, 1, 1, g], size: 2048, asp: .5, bump: 1.1, seed: 7 }, .55, [1 / 11, 1 / 5.5, turn], { roughness: c === 'grey' || c === 'white' ? 1.35 : 1.02 }); },
  woodv: c => SOLID.wood(c, 0, 1),
  boards: c => { const [a, b, k, g] = WOODS[c]; return painted('boards', { a, b, c: k, k: [8, 2, .0011, g * .8], size: 2048, bump: 1.4, seed: 3 }, .6, [1 / 17, 1 / 17]); },
  paint: c => painted('paint', { a: c, k: [1, 1, 1, 1], size: 1024, bump: 1.5 }, .32, [1 / 5, 1 / 5]),
  carpet: c => painted('carpet', { a: shade(c, .42), b: shade(c, 1.35), k: [120, 1, 1, 1], size: 1024, bump: 2.4 }, 1, [1 / 5, 1 / 5]),
  concrete: c => painted('concrete', { a: shade(c, .8), b: shade(c, 1.12), k: [.7, .7, 1, 1], size: 1024, bump: 1.4 }, .5, [1 / 9, 1 / 9]),
  fabric: c => painted('weave', { a: shade(c, .55), b: shade(c, 1.5), k: [44, .3, 0, 0], size: 512, bump: 1.8 }, .8, [1.15, 1.15]),
  felt: c => painted('felt', { a: shade(c, .7), b: shade(c, 1.6), k: [1, 1, 1, 1], size: 1024, bump: 1.4 }, .6, [.5, .5]),
  knit: c => painted('knit', { a: shade(c, .25), b: shade(c, 1.2), k: [22, 1, 1, 1], size: 512, bump: 2.2 }, 1, [1.1, 1.1]),
  peg: c => { const m = new THREE.MeshStandardMaterial({ map: X.pegboard(), color: c, roughness: .8 }); m.userData.uv = v4([1 / .64, 1 / .64, 0, 0]); return m; },   // two holes in every 64 mm
  metal: (c, r = .3) => new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: r }),
  gloss: c => new THREE.MeshStandardMaterial({ color: c, roughness: .13 }), paintcar: c => new THREE.MeshStandardMaterial({ color: c, roughness: .12, metalness: .2 }), rubber: c => new THREE.MeshStandardMaterial({ color: c, roughness: .82 }), matte: (c, r = .7) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), plastic: (c, r = .5) => new THREE.MeshStandardMaterial({ color: c, roughness: r }),
};
/* See-through things show the room on their surface without hiding what is behind them */
function clear(c, o, r = .04) { const m = new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: o, roughness: r, depthWrite: false, premultipliedAlpha: true }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4(totalDiffuse * opacity + totalSpecular, opacity);').replace('#include <premultiplied_alpha_fragment>', ''); }; m.customProgramCacheKey = () => 'roomclear'; return m; }

async function material(name, x, light, screenTex) {
  const [k, a, b] = name.split('|'), num = b === undefined ? undefined : +b, basic = o => new THREE.MeshBasicMaterial(o);
  if (x.kind === 'E') {
    if (k === 'emit') return basic({ color: col(a).multiplyScalar(num) });
    if (k === 'screen' && x.tag === 'screen') { SCRW.value = num; return basic({ map: screenTex, color: col('#fff').multiplyScalar(num) }); }
    return basic({ map: await pic(a), color: col('#fff').multiplyScalar(num || 1) });
  }
  if (x.kind === 'R') return basic({ vertexColors: false, side: THREE.DoubleSide, color: '#fff' });
  if (x.kind === 'N') return k === 'decal' ? basic({ map: await pic(a), transparent: true, depthWrite: false, color: col('#fff').multiplyScalar(x.lum || .3), polygonOffset: true, polygonOffsetFactor: -1 }) : k === 'pane' ? clear('#fff', .015) : k === 'water' ? clear('#cfe0e6', .16) : k === 'drink' ? clear('#7a3b12', .72) : clear('#eef4f6', .07);
  const m = k === 'pic' ? new THREE.MeshStandardMaterial({ map: await pic(a), roughness: a.startsWith('mat') ? .82 : .55 }) : (SOLID[k] || SOLID.matte)(a, num);
  if (x.kind === 'L') { m.lightMap = light; m.lightMapIntensity = x.lightTop; m.userData.rest = x.rest; m.userData.restTop = x.restTop; } else m.userData.top = x.top;
  if (x.tag === 'two') m.side = THREE.DoubleSide;
  return roomLight(m, x.kind === 'L' ? 'map' : 'point');
}
// Leaves and blinds carry their finished colour in their corners
const COLOURS = m => { m.onBeforeCompile = s => { s.uniforms.top = { value: m.userData.top }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLight; uniform float top; varying vec3 vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = aLight.rgb * aLight.rgb * top;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLit;').replace('#include <map_fragment>', 'diffuseColor.rgb = vLit;'); }; m.customProgramCacheKey = () => 'roomcolours'; return m; };

// The land outside goes on past the edges of its picture, as a mirror image, for when you look out at an angle
function widen(o, k) { const g = o.geometry, s = o.scale.x, t = o.material.map; g.computeBoundingBox(); const c = (g.boundingBox.min.x + g.boundingBox.max.x) / 2 * s; o.scale.x = s * k; o.position.x = c * (1 - k); if (t) { t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.x = k; t.offset.x = .5 - k / 2; t.needsUpdate = true; } }

/* Load a room. screenTex is what the monitor shows. say(part) reports progress from 0 to 1 */
export async function load(name, screenTex, say) {
  let a = 0, b = 0; const tell = () => say?.(a * .75 + b * .25), [buf, light, rest] = await Promise.all([fetchAll(here(`rooms/${name}.json`), (g, n) => { a = n ? Math.min(1, g / n) : Math.min(.9, g / 2e6); tell(); }), loader.loadAsync(here(`rooms/${name}.jpg`)).then(t => { b = 1; tell(); return t; }), loader.loadAsync(here(`rooms/${name}_a.jpg`))]);
  for (const t of [light, rest]) { t.colorSpace = THREE.SRGBColorSpace; t.channel = 1; t.flipY = true; t.anisotropy = 4; }
  const { J, bin } = unpack(JSON.parse(new TextDecoder().decode(buf))), meta = J.extras, T = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const attr = i => { const q = J.accessors[i], v = J.bufferViews[q.bufferView], A = T[q.componentType], n = v.byteStride ? v.byteStride / A.BYTES_PER_ELEMENT : N[q.type]; return new THREE.BufferAttribute(new A(bin.buffer, v.byteOffset, q.count * n), n, !!q.normalized); };
  const g = new THREE.Group(), byTag = {}, byName = {};
  const mats = await Promise.all(J.nodes.map(n => material(n.extras.m, { ...n.extras, lightTop: meta.light, rest, restTop: meta.rest }, light, screenTex)));
  J.nodes.forEach((n, i) => {
    const p = J.meshes[n.mesh].primitives[0], q = new THREE.BufferGeometry(), at = p.attributes, x = n.extras; q.setAttribute('position', attr(at.POSITION)); q.setAttribute('normal', attr(at.NORMAL)); if (at.TEXCOORD_0 !== undefined) q.setAttribute('uv', attr(at.TEXCOORD_0)); if (at.TEXCOORD_1 !== undefined) q.setAttribute('uv1', attr(at.TEXCOORD_1)); if (at.COLOR_0 !== undefined) q.setAttribute('aLight', attr(at.COLOR_0)); q.setIndex(attr(p.indices));
    const m = mats[i]; if (x.kind === 'R') { m.userData.top = x.top; COLOURS(m); }
    const o = new THREE.Mesh(q, m); o.scale.setScalar(n.scale[0]); o.userData.noAO = true; o.receiveShadow = x.kind === 'L' || x.kind === 'V'; if (x.kind === 'N') o.renderOrder = x.m.startsWith('decal') ? 1 : 2; if (x.tag === 'view') widen(o, 2.6); g.add(o); if (x.tag) (byTag[x.tag] ??= []).push(o); (byName[x.m] ??= []).push(o);
  });
  g.updateMatrixWorld(true); const s = byTag.screen?.[0]; if (s) { const p = s.geometry.attributes.position, u = s.geometry.attributes.uv, find = (a, b) => { for (let i = 0; i < p.count; i++) if (Math.abs(u.getX(i) - a) < .01 && Math.abs(u.getY(i) - b) < .01) return new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).multiplyScalar(s.scale.x); }, O = find(0, 0); U.scrO.value.copy(O); U.scrX.value.copy(find(1, 0)).sub(O); U.scrY.value.copy(find(0, 1)).sub(O); U.scrT.value = screenTex; }
  // The lamp the PC stands in: same place, colour and strength as the one in the stored light
  const K = meta.key, key = new THREE.SpotLight(K.col, K.cd, 0, K.angle, K.pen ?? .8, 2), y = meta.drop; key.position.set(K.pos[0], K.pos[1] + y, K.pos[2]); key.target.position.set(K.to[0], K.to[1] + y, K.to[2]); key.castShadow = true; const d = key.position.distanceTo(key.target.position); key.shadow.camera.near = d - 9; key.shadow.camera.far = d + 12; key.shadow.bias = -.0003; key.shadow.normalBias = .018; key.shadow.radius = 3; key.userData.soft = K.soft; if (K.map) { key.map = await pic(K.map); if (key.map) key.map.colorSpace = THREE.NoColorSpace; } g.add(key, key.target);
  // New paint for the wall, another wood for the bench, another mat
  const peg = Object.keys(byName).find(n => n.startsWith('peg|')), each = (f, t) => Object.keys(byName).filter(f).forEach(n => byName[n].forEach(o => t(o.material)));
  const paint = async (wall, bench, mat) => {
    each(n => n === peg, m => m.color.set(wall.c)); each(n => peg && n === peg.replace('peg', 'paint'), m => { const a = col(wall.c), b = col(peg.slice(4)); m.color.setRGB(a.r / b.r, a.g / b.g, a.b / b.b); });
    const w = SOLID.wood({ oak: 'oak', ebony: 'black' }[bench.id] || 'walnut'); each(n => n.startsWith('wood|'), m => { m.map = w.map; m.normalMap = w.normalMap; m.roughnessMap = w.roughnessMap; m.roughness = w.roughness; });
    const t = await pic('mat_' + mat.id); if (t) (byTag.mat || []).forEach(o => { o.material.map = t; });
  };
  return { name, g, meta, key, paint, byTag, byName, screen: s, back: new THREE.Color(...meta.world.map(c => c * meta.world_k)), light, drop() { g.removeFromParent(); g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); light.dispose(); rest.dispose(); key.dispose(); } };
}

/* What shiny things see: the room from where the PC stands. Taken twice, so reflections show up in reflections. */
const EYE = new THREE.Vector3(.3, 2.3, 1.1);
export function mirror(R, scene, hide) {
  const pm = new THREE.PMREMGenerator(R), was = hide.map(o => o.visible), on = U.pcOn.value, old = scene.environment; hide.forEach(o => { o.visible = false; }); U.pcOn.value = 0; scene.position.copy(EYE).negate(); U.scrO.value.sub(EYE); scene.updateMatrixWorld(true);
  scene.environment = null; const a = pm.fromScene(scene, 0, .1, 200); scene.environment = a.texture; const b = pm.fromScene(scene, 0, .1, 200); scene.environment = b.texture; a.dispose(); pm.dispose(); old?.userData?.target?.dispose(); b.texture.userData = { target: b };
  scene.position.set(0, 0, 0); U.scrO.value.add(EYE); scene.updateMatrixWorld(true); U.pcOn.value = on; hide.forEach((o, i) => { o.visible = was[i]; });
}
