// The 3D files (models/*.json and rooms/*.json) are glTF written out in full: what is in the model, its pictures, and then one list
// of plain numbers for each accessor. Nothing is hidden in them, so every visitor is given them.
const KIND = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, PER = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT3: 9, MAT4: 16 }, up = n => n + 3 & ~3;
// Puts the numbers back where the model expects them in memory
export function unpack(J) {
  const buf = new ArrayBuffer(J.buffers[0].byteLength);
  J.accessors.forEach((a, i) => {
    const A = KIND[a.componentType], out = new A(buf), size = A.BYTES_PER_ELEMENT, n = PER[a.type], v = J.bufferViews[a.bufferView], at = (v.byteOffset + (a.byteOffset || 0)) / size, step = (v.byteStride || n * size) / size, N = J.numbers[i];
    for (let k = 0, p = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[at + k * step + c] = N[p++];
  });
  delete J.numbers; return { J, bin: new Uint8Array(buf) };
}
// The same model as one block of memory, the way three.js likes to read it. The pictures go after the numbers.
export function glb(j) {
  const { J, bin } = unpack(j), pics = (J.images || []).map(p => { const s = atob(p.uri.slice(p.uri.indexOf(',') + 1)), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }); let end = up(bin.length); const at = [];
  pics.forEach((b, i) => { const p = J.images[i]; delete p.uri; p.bufferView = J.bufferViews.length; J.bufferViews.push({ buffer: 0, byteOffset: end, byteLength: b.length }); at.push(end); end += up(b.length); }); J.buffers[0].byteLength = end;
  const txt = new TextEncoder().encode(JSON.stringify(J)), a = up(txt.length), out = new Uint8Array(28 + a + end), v = new DataView(out.buffer); [0x46546C67, 2, out.length, a, 0x4E4F534A].forEach((n, i) => v.setUint32(i * 4, n, true));
  out.fill(32, 20, 20 + a); out.set(txt, 20); v.setUint32(20 + a, end, true); v.setUint32(24 + a, 0x004E4942, true); out.set(bin, 28 + a); pics.forEach((b, i) => out.set(b, 28 + a + at[i])); return out.buffer;
}
