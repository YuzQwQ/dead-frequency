import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

/* 容器造型预览截图。
   用法：node scripts/preview-container.mjs [out 文件名] [kinds] [view]
   例：  node scripts/preview-container.mjs sealed-before sealed,file perspective */

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'art', 'previews');
await mkdir(output, { recursive: true });

const name = process.argv[2] ?? 'containers';
const kinds = process.argv[3] ?? 'file,sealed,vault';
const view = process.argv[4] ?? 'perspective';

if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(join(root, '.browser'))) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = join(root, '.browser');
}
const { chromium } = await import('playwright');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let server;
try {
  server = await createServer({ root, server: { host: '127.0.0.1', port: 0 } });
  await server.listen();
  const port = server.httpServer.address().port;
  const context = await browser.newContext({ viewport: { width: 1280, height: 820 }, deviceScaleFactor: 2 });
  const errors = [];
  context.on('weberror', error => errors.push(error.error().message));
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/art/container-preview.html?kinds=${kinds}&view=${view}`);
  await page.locator('#stage[data-ready="true"]').waitFor({ timeout: 30000 });
  await page.waitForTimeout(260);
  await page.screenshot({ path: join(output, `${name}.png`) });
  if (errors.length) {
    console.error('页面报错：');
    for (const message of errors) console.error('  ' + message);
    process.exitCode = 1;
  } else {
    console.log('已保存 art/previews/' + name + '.png');
  }
} finally {
  await browser.close();
  await server?.close();
}
