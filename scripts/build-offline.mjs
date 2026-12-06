import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const targets = {
  game: ['src/main.ts','index.html','死寂频段.html'],
  editor: ['src/tools/model-editor.ts','art/editor.html','建模编辑器.html'],
  map: ['src/tools/map-editor.ts','art/map-editor.html','地图编辑器.html'],
  character: ['src/tools/character-preview.ts','art/character-preview.html','人物装备预览.html'],
  cutter: ['src/tools/glb-cutter.ts','art/glb-cutter.html','GLB切分器.html'],
};
const target=process.argv[2] ?? 'game';
if (!Object.hasOwn(targets,target)) throw new Error(`Unknown offline target: ${target}`);
const [entry,page,filename]=targets[target];
const bundle = await build({
  root,
  configFile: false,
  build: {
    write: false,
    modulePreload: false,
    cssCodeSplit: false,
    assetsInlineLimit: () => true,
    rollupOptions: {
      input: fileURLToPath(new URL('../'+entry, import.meta.url)),
      output: {format: 'iife', inlineDynamicImports: true},
    },
  },
});

const [script] = bundle.output.filter(file => file.type === 'chunk');
const [stylesheet] = bundle.output.filter(file => file.type === 'asset' && file.fileName.endsWith('.css'));
if (bundle.output.length !== 2 || !script?.isEntry || !stylesheet) {
  throw new Error('Expected a single script and stylesheet with all other assets inlined.');
}

const template = await readFile(new URL('../'+page, import.meta.url), 'utf8');
const entryTag = `<script type="module" src="/${entry}"></script>`;
if (!template.includes(entryTag) || !template.includes('</head>')) {
  throw new Error('Unable to locate the stylesheet and script insertion points in index.html.');
}

const credits = target==='game' ? await readFile(new URL('../AUDIO_CREDITS.md', import.meta.url), 'utf8') : '';
const html = template
  .replace('</head>', () => `<style>\n${String(stylesheet.source).replace(/<\/style/gi, '<\\/style')}\n</style>\n</head>`)
  .replace(entryTag, () => `<script>\n${script.code.replace(/<\/script/gi, '<\\/script')}\n</script>`)
  .concat(credits ? `\n<!--\n${credits.replace(/-->/g, '--&gt;')}\n-->\n` : '');

const output = new URL('../'+filename, import.meta.url);
await writeFile(output, html);
console.log(`${fileURLToPath(output)} (${(Buffer.byteLength(html) / 1024 / 1024).toFixed(2)} MiB)`);
