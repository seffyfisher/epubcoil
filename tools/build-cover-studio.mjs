// node tools/build-cover-studio.mjs path/to/covers.html
// Package the same designer for opening directly via file:// with no network.
import { build } from 'esbuild';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../reader/', import.meta.url);
const destination = process.argv[2];
if (!destination) throw new Error('Supply an output HTML file');
const read = file => readFile(new URL(file, root), 'utf8');
const fonts = {};
const notices = ['pdf/COPYRIGHT', 'pdf/LICENSE', 'pdf/NOTICE.md'];
for (const file of (await readdir(new URL('fonts/', root))).sort()) {
  if (file.startsWith('LICENSE-')) notices.push('fonts/' + file);
  if (!file.endsWith('.woff2') || (file.includes('-400-normal') && !file.startsWith('assistant-'))) continue;
  const data = await readFile(new URL('fonts/' + file, root));
  fonts[file.slice(0, -6)] = 'data:font/woff2;base64,' + data.toString('base64');
}

const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('pdf/js/cover-studio.js', root))],
  bundle: true, write: false, format: 'esm', charset: 'utf8',
});
const html = await read('pdf/cover-studio.html');
const license = (await Promise.all(notices.map(read))).join('\n\n');
const scripts = [
  '<script type="text/plain" id="licenses">' + license.replace(/<\/script/gi, '<\\/script') + '</script>',
  '<script type="application/json" id="font-data">' + JSON.stringify(fonts) + '</script>',
  '<script type="module">' + outputFiles[0].text + '</script>',
];
const tag = '<script type="module" src="./js/cover-studio.js"></script>';
if (!html.includes(tag)) throw new Error('Missing studio entry point');
await writeFile(destination, html.replace(tag, () => scripts.join('\n')));
