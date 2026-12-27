// Loads the packed models. Each one is a model.json ({ gltf, bin }) with its .webp textures beside it. The page host does
// not serve .glb files, so the binary container is put back together here and handed to the normal glTF loader.
import { THREE, GLTFLoader, MeshoptDecoder } from '../vendor/three.bundle.js';

/** Download with progress. `onBytes(n)` is called with the size of every piece that arrives. */
export async function fetchBytes(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url} (${res.status})`);
  if (!res.body?.getReader) { const b = new Uint8Array(await res.arrayBuffer()); onBytes?.(b.length); return b; }
  const reader = res.body.getReader(), parts = []; let size = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); size += value.length; onBytes?.(value.length); }
  const out = new Uint8Array(size); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

function fromBase64(s) {
  const raw = atob(s), out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Rebuild a GLB: 12-byte header, JSON chunk, binary chunk. */
function toGlb(gltf, bin) {
  let json = new TextEncoder().encode(JSON.stringify(gltf));
  const jl = Math.ceil(json.length / 4) * 4, bl = Math.ceil(bin.length / 4) * 4, buf = new ArrayBuffer(12 + 8 + jl + 8 + bl);
  const v = new DataView(buf), u = new Uint8Array(buf);
  v.setUint32(0, 0x46546c67, true); v.setUint32(4, 2, true); v.setUint32(8, buf.byteLength, true);
  v.setUint32(12, jl, true); v.setUint32(16, 0x4e4f534a, true); u.fill(0x20, 20, 20 + jl); u.set(json, 20);
  v.setUint32(20 + jl, bl, true); v.setUint32(24 + jl, 0x004e4942, true); u.set(bin, 28 + jl);
  return buf;
}

/** Load assets/<name>. Textures are fetched first so the loading bar moves with real bytes. */
export async function loadModel(name, onBytes, { maxTexture = 4096 } = {}) {
  const base = `assets/${name}/`, pack = JSON.parse(new TextDecoder().decode(await fetchBytes(base + 'model.json', onBytes)));
  const urls = [];
  await Promise.all((pack.gltf.images || []).map(async im => {
    const url = URL.createObjectURL(new Blob([await fetchBytes(base + im.uri, onBytes)], { type: 'image/webp' }));
    urls.push(url); im.uri = url; im.mimeType = 'image/webp';
  }));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(toGlb(pack.gltf, fromBase64(pack.bin)), base);
  urls.forEach(u => URL.revokeObjectURL(u));
  const seen = new Set(), jobs = [];
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) for (const k in m) {
      const t = m[k]; if (!t?.isTexture || seen.has(t)) continue; seen.add(t);
      t.anisotropy = 4;
      const im = t.image;                                   // smaller textures for weak graphics chips
      if (im?.width > maxTexture && self.createImageBitmap) jobs.push(createImageBitmap(im, { resizeWidth: maxTexture, resizeHeight: Math.round(im.height * maxTexture / im.width), resizeQuality: 'high' })
        .then(b => { im.close?.(); t.image = b; t.needsUpdate = true; }).catch(() => {}));
    }
  });
  await Promise.all(jobs);
  return gltf;
}
export { THREE };
