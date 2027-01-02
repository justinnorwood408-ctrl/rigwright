// Shows where a part goes: a see-through copy of it that glows along its edges, with bright corners round it.
import * as THREE from 'three';

const time = { value: 0 }, near = { value: 0 }, far = new THREE.Color('#ffbf3a'), close = new THREE.Color('#7ff0b0'), tint = { value: far.clone() };
// Drawn first and never seen: it makes sure that only the front of the copy shows, however many layers the part has
const first = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
const glow = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time, near, tint },
  vertexShader: `varying vec3 vN; varying vec3 vV;
    #include <common>
    void main() {
      #include <beginnormal_vertex>
      #include <defaultnormal_vertex>
      #include <begin_vertex>
      #include <project_vertex>
      vN = transformedNormal; vV = -mvPosition.xyz;
    }`,
  fragmentShader: `uniform float time; uniform float near; uniform vec3 tint; varying vec3 vN; varying vec3 vV;
    void main() {
      float edge = 1. - abs(dot(normalize(vN), normalize(vV))), beat = .86 + .14 * sin(time * 3.4);
      gl_FragColor = vec4(tint * (.9 + edge * 1.5 + near * .5), (.2 + .5 * edge * edge + near * .16) * beat);
    }`,
});
const line = new THREE.MeshBasicMaterial({ color: far.clone().multiplyScalar(1.7), transparent: true, depthTest: false, depthWrite: false });

// Twenty-four short strokes, three at each corner of the box
function corners(box) {
  const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), big = Math.max(size.x, size.y, size.z), gap = big * .035 + .012, half = size.multiplyScalar(.5).addScalar(gap), long = Math.min(.34, big * .2), thin = Math.min(.016, .006 + big * .007), m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), line, 24), M = new THREE.Matrix4(), q = new THREE.Quaternion(); let n = 0;
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (const a of ['x', 'y', 'z']) { const s = { x, y, z }, l = Math.min(long, half[a]), at = new THREE.Vector3(x * half.x, y * half.y, z * half.z), k = new THREE.Vector3(thin, thin, thin); at[a] -= s[a] * l / 2; k[a] = l + thin; m.setMatrixAt(n++, M.compose(at.add(mid), q, k)); }
  m.renderOrder = 9; m.frustumCulled = false; m.userData.noAO = true; return m;
}

/* Turns a part into its own outline */
export function ghostly(g) {
  const all = []; g.updateMatrixWorld(true); g.traverse(m => { if (m.isMesh) all.push(m); });
  for (const m of all) { const d = m.clone(false); d.material = first; d.renderOrder = 7; d.castShadow = d.receiveShadow = false; d.userData = { noAO: true }; m.material = glow; m.castShadow = m.receiveShadow = false; m.renderOrder = 8; m.parent.add(d); }
  const box = new THREE.Box3(), back = g.matrixWorld.clone().invert(); for (const m of all) { let show = true; for (let o = m; o; o = o.parent) if (!o.visible) show = false; if (show) box.union(new THREE.Box3().setFromObject(m)); }
  if (!box.isEmpty()) g.add(corners(box.applyMatrix4(back))); near.value = 0; return g;
}
// Every frame: the slow beat, and green when the part is close enough to let go
export function ghostBeat(t, k) { time.value = t; near.value = k; tint.value.copy(far).lerp(close, k); line.color.copy(tint.value).multiplyScalar(1.7); }
