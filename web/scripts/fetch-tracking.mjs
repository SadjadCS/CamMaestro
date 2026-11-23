import { mkdir, writeFile } from 'node:fs/promises';
const version = '0.10.21';
const root = new URL('../dist/assets/tracking/', import.meta.url);
const assets = [
  ['vision_bundle.mjs', `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${version}/vision_bundle.mjs`],
  ['wasm/vision_wasm_internal.js', `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${version}/wasm/vision_wasm_internal.js`],
  ['wasm/vision_wasm_internal.wasm', `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${version}/wasm/vision_wasm_internal.wasm`],
  ['wasm/vision_wasm_nosimd_internal.js', `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${version}/wasm/vision_wasm_nosimd_internal.js`],
  ['wasm/vision_wasm_nosimd_internal.wasm', `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${version}/wasm/vision_wasm_nosimd_internal.wasm`],
  ['hand_landmarker.task', 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'],
];
await mkdir(new URL('wasm/', root), { recursive: true });
for (const [name, url] of assets) {
  const response = await fetch(url, { signal: AbortSignal.timeout(90000) });
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  await writeFile(new URL(name, root), buffer);
  console.log(`${name}: ${buffer.byteLength} bytes`);
}
