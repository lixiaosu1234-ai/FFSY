/**
 * 导出 1280×720 设计稿 1:1 分页 PDF（打印样式 + 等网页字体加载完成）。
 * 用法：在项目根目录执行 npm install && npm run pdf
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const htmlPath = path.join(root, 'zuoyou-marketing-pitch.html');
const outPath = path.join(root, 'zuoyou-marketing-pitch.pdf');
const fileUrl = pathToFileURL(htmlPath).href;

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--force-color-profile=srgb'],
});

const page = await browser.newPage();
await page.setViewportSize({ width: 1280, height: 720 });

await page.goto(fileUrl, {
  waitUntil: 'networkidle',
  timeout: 120000,
});

await page.evaluate(async () => {
  await document.fonts.ready;
});

await page.emulateMedia({ media: 'print' });

await page.evaluate(() => {
  window.dispatchEvent(new Event('resize'));
});

await page.pdf({
  path: outPath,
  printBackground: true,
  preferCSSPageSize: true,
});

await browser.close();

console.log('Wrote', outPath);
