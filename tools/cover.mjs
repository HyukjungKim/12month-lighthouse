// 첫 화면 그림을 파일로 굽는다. 섬 그림을 바꾼 뒤에 실행한다: node tools/cover.mjs
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');
const vite = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { islandSvg, W, H } = await vite.ssrLoadModule('/src/client/art/island.ts');
const svg = islandSvg({ month: 1, buildings: [{ id: 'workshop', broken: false, mended: 0 }, { id: 'shelter', broken: false, mended: 0 }], places: [], props: {}, folk: ['v3'] });
const browser = await chromium.launch(), page = await browser.newPage();
const data = await page.evaluate(async ([svg, w, h]) => {
  const img = new Image(); img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); await img.decode();
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); return c.toDataURL('image/webp', 0.82);
}, [svg, W * 1.6, H * 1.6]);
writeFileSync('src/client/cover.webp', Buffer.from(data.split(',')[1], 'base64'));
await browser.close(); await vite.close();
