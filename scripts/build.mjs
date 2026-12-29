import { build } from 'esbuild';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
const read = (p) => readFile(p, 'utf8');
const { outputFiles } = await build({
  entryPoints: ['src/app.js'],
  write: false,
  bundle: true,
  format: 'iife',
  minify: true,
  target: 'es2022',
});
const notices = (await read('LICENSE')) + '\nThree.js\n' + (await read('node_modules/three/LICENSE'));
const css = await read('src/style.css');
const html = (await read('src/index.html'))
  .replace('/*CSS*/', () => css)
  .replace('/*JS*/', () => outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
  .replace('</head>', () => '<!-- ' + notices + ' -->\n</head>');
for (const path of ['dist', 'artifacts']) await mkdir(path, { recursive: true });
await writeFile('dist/index.html', html);
await writeFile('artifacts/voxel-terrain.html', html);
