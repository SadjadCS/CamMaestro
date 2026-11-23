import { mkdir, writeFile } from 'node:fs/promises';
const root = new URL('../dist/assets/fonts/', import.meta.url);
await mkdir(root, { recursive: true });
const fonts = [
  ['manrope.woff2','https://fonts.gstatic.com/s/manrope/v23/xn7gYHE41ni1AdIRggexSg.woff2'],
  ['newsreader.woff2','https://fonts.gstatic.com/s/newsreader/v26/cY9VfjOCX1hbuyalUrK49dLac06G1ZGsZBtoBAbNJYQ.woff2'],
  ['newsreader-italic.woff2','https://fonts.gstatic.com/s/newsreader/v26/cY9XfjOCX1hbuyalUrK439vogqC9yFZCYg7oRZaLFYYzbA.woff2'],
  ['manrope-OFL.txt','https://raw.githubusercontent.com/google/fonts/main/ofl/manrope/OFL.txt'],
  ['newsreader-OFL.txt','https://raw.githubusercontent.com/google/fonts/main/ofl/newsreader/OFL.txt'],
];
for (const [name, url] of fonts) {
  const result = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!result.ok) throw new Error(`${name}: HTTP ${result.status}`);
  await writeFile(new URL(name, root), Buffer.from(await result.arrayBuffer())); console.log(name);
}
