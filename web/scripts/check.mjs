import { readdir, readFile, access, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('../dist/js/', import.meta.url));
for (const file of await readdir(dir)) {
  if (!file.endsWith('.js')) continue;
  const result = spawnSync(process.execPath, ['--check', dir + file], { stdio: 'inherit' });
  if (result.status) process.exit(result.status);
  const source = await readFile(dir + file, 'utf8');
  for (const match of source.matchAll(/(?:from\s*|import\()['"](\.[^'"]+)['"]/g)) await access(new URL(match[1], new URL('../dist/js/' + file, import.meta.url)));
}
const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
for (const match of html.matchAll(/(?:src|href)="(\.\/[^"#]+)"/g)) {
  await access(new URL('../dist/' + match[1].slice(2), import.meta.url));
}
const css = await readFile(new URL('../dist/style.css', import.meta.url), 'utf8');
for (const match of css.matchAll(/url\(['"]?(\.\/[^'")]+)['"]?\)/g)) await access(new URL('../dist/' + match[1].slice(2), import.meta.url));
for (const name of ['vision_wasm_internal', 'vision_wasm_nosimd_internal']) {
  const path = new URL('../dist/assets/tracking/wasm/' + name + '.wasm', import.meta.url);
  const data = await readFile(path);
  if (!data.subarray(0,4).equals(Buffer.from([0,97,115,109]))) throw new Error('Invalid WebAssembly asset: ' + name);
  await access(new URL('../dist/assets/tracking/wasm/' + name + '.js', import.meta.url));
}
const model = await stat(new URL('../dist/assets/tracking/hand_landmarker.task', import.meta.url));
if (model.size < 1000000) throw new Error('Hand model is incomplete.');
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
if (new Set(ids).size !== ids.length) throw new Error('Duplicate HTML IDs.');
const app = await readFile(new URL('../dist/js/app.js', import.meta.url), 'utf8');
for (const [,id] of app.matchAll(/\$\('([^']+)'\)/g)) if (!ids.includes(id)) throw new Error('Missing application control: ' + id);
console.log('JavaScript syntax, imports, HTML controls, fonts, and tracking assets verified.');
