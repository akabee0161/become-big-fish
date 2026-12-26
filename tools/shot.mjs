/**
 * ビルドした物をヘッドレスブラウザで動かして撮る。
 * 使い方: npm run build && node tools/shot.mjs <台本の名前>…  → tools/out/<名前>.png
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { SCRIPTS } from './shots.mjs';

/** GPU なしの描画は重いので、同時に開くページを絞る */
const PAGES = 2;

const names = process.argv.slice(2);
const unknown = names.filter((name) => !SCRIPTS[name]);
if (names.length === 0 || unknown.length > 0) {
  console.error(`台本の名前を指定してください: ${Object.keys(SCRIPTS).join(' ')}`);
  process.exit(1);
}

const out = new URL('./out/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 0 }, logLevel: 'error' });
const url = `${server.resolvedUrls.local[0]}?debug`;
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
let failed = false;

async function run(name) {
  const { width = 390, height = 760, live = false, broken = false, before, play } = SCRIPTS[name];
  const page = await browser.newPage({ viewport: { width, height } });
  const complain = (text) => {
    failed = true;
    console.error(`${name}: ${text}`);
  };
  page.on('pageerror', (error) => complain(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !broken) complain(message.text());
  });
  const shoot = async (label) => {
    await page.screenshot({ path: `${out}${name}${label ? `-${label}` : ''}.png` });
    const { calls, triangles } = await page.evaluate(() => window.game.info.render);
    console.log(`${name} ${label ?? ''}: 描く回数 ${calls}・面 ${triangles}`);
  };
  try {
    if (before) await page.addInitScript(before);
    await page.goto(url);
    if (!broken) await page.waitForFunction(() => window.game, null, { timeout: 15_000 });
    if (!live && !broken) await page.evaluate(() => window.game.pause());
    await play(page, shoot, complain);
  } catch (error) {
    complain(error.message);
  }
  await page.close();
}

const queue = [...names];
async function work() {
  for (let name = queue.shift(); name; name = queue.shift()) await run(name);
}

try {
  await Promise.all(Array.from({ length: PAGES }, work));
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
