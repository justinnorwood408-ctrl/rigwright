// Real scanned and hand-made models from other people. Each loads when first needed; until then the drawn part stands in.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { glb } from './pack.js';

const got = {}, bad = {}, wait = {}, loader = new GLTFLoader(), told = new Set();
export const onReal = f => told.add(f);
// Resolves to the scene, or null when it could not be fetched
export function load(name, tidy) {   // files without normals get them here, which keeps them small
 
  return wait[name] ??= fetch(`models/${name}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => loader.parseAsync(glb(j), '')).then(g => { g.scene.traverse(m => { if (!m.isMesh) return; if (!m.geometry.attributes.normal) { m.geometry = toCreasedNormals(m.geometry, .6); m.material.flatShading = false; } m.castShadow = m.receiveShadow = true; const t = m.material; if (t.transmission) { t.transmission = 0; t.thickness = 0; } if (t.opacity === 0) m.visible = false; }); tidy?.(g); got[name] = g; told.forEach(f => f(name)); return g; }, () => { bad[name] = 1; told.forEach(f => f(name)); return null; });
}
export const ready = name => got[name];
// True unless the file turned out to be missing, so positions do not jump while it loads
export const real = p => !!p?.glb && !bad[p.glb];

// Who made what. Shown in the workshop and in the Settings app.
export const CREDITS = [
  ['ASUS ROG GeForce RTX 4090 v2.0', 'MajdyModels', 'https://sketchfab.com/3d-models/asus-rog-geforce-rtx-4090-v20-6f527569f14b4efc94c7072842bd41ac', 'CC BY 4.0'],
  ['MSI GeForce RTX 3080 Gaming X Trio', 'M E U', 'https://sketchfab.com/3d-models/msi-geforce-rtx-3080-gaming-x-trio-now-free-e5356746dcec48f9868164bb9674ab9a', 'CC BY 4.0'],
  ['X570 Prime motherboard', 'Igor.Jop', 'https://sketchfab.com/3d-models/x570-prime-motherboard-hq-pbr-25b3659935774b1e9d73d8954be065d8', 'CC BY 4.0'],
  ['CPU Ryzen 5 3600', 'Fochdog', 'https://sketchfab.com/3d-models/cpu-ryzen-5-3600-249fb5e8c1e94686a2c2b1cd6df72bc5', 'CC BY 4.0'],
  ['AMD Wraith Stealth CPU Cooler', 'PolyDavid', 'https://sketchfab.com/3d-models/free-amd-wraith-stealth-cpu-cooler-ff1e128c191c4f808e60e7a7a523c9cc', 'CC BY 4.0'],
  ['Crucial BALLISTIX 8GB DDR4 3600 RAM', 'BlackCube', 'https://sketchfab.com/3d-models/crucial-ballistix-8gb-ddr4-3600-ram-black-1fce4935471e46cab6ee57ba140c87f9', 'CC BY 4.0'],
  ['WD Green 1TB Hard Disk HDD', 'MG990', 'https://sketchfab.com/3d-models/wd-green-1tb-hard-disk-hdd-e9244f56e0724dd097570e29bae4b7c6', 'CC BY 4.0'],
  ['M.2 SSD', 'PolyDavid', 'https://sketchfab.com/3d-models/m2-ssd-free-9965ed46375b49ee9b6f13c072fb51b4', 'CC BY 4.0'],
  ['Screwdriver rawscan', 'Andrea Spognetta (Spogna)', 'https://sketchfab.com/search?type=models&q=screwdriver+rawscan+spogna', 'Free 3D model, says the file'],
  // Sent in by the player from Sketchfab. The files do not name their authors.
  ...['Corsair RM1000e 1000W PSU (CP-9020250)', 'PSU, power supply unit', 'Motherboards', 'Procesador o CPU con zócalo', 'Free Intel CPU', 'Intel CPU socket', 'AMD 9800X3D CPU, super low poly', 'AM4 CPU (free)', 'Gaming computer', 'ASUS ROG Astral RTX 5090 White', 'Gigabyte RTX 4080 Aero', 'NVIDIA GeForce RTX 3090 GPU', 'GeForce RTX 4090 Founders Edition', 'Computer mouse', 'HP EliteBook 845 G8 (Web3D product viz)', 'USB stick'].map(t => [t, 'a Sketchfab artist', 'https://sketchfab.com/search?type=models&q=' + encodeURIComponent(t.replace(/[(),]/g, '')), 'licence on its Sketchfab page']),
];
export const CREDITS_CC0 = [
  ['People, guns and trees in the games', 'Quaternius', 'https://quaternius.com'], ['Treasure chest', 'Quaternius or Kenney (the pack mixes both)', 'https://kenney.nl'],
];
