// 第三轮 I–L 证据截图：每套 section（亮色）+ 第三轮顶栏条（亮/暗）。
import { chromium } from '/home/shizuku/Project/Novelive/node_modules/playwright/index.mjs';

const root = '/home/shizuku/Project/Novelive';
const html = `${root}/.workflow/research/crew-personas/index.html`;
const out = `${root}/.workflow/evidence/agent-crew/direction-2026-12-12/personas`;

const browser = await chromium.launch({ headless: true });
try {
  const allImgs = () => [...document.images].every(i => i.complete && i.naturalWidth > 0);

  const light = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await light.goto(`file://${html}`, { waitUntil: 'load' });
  await light.waitForFunction(allImgs);
  for (const id of ['I', 'J', 'K', 'L']) {
    await light.locator(`section[data-set="${id}"]`).screenshot({ path: `${out}/set-${id}.png` });
  }
  await light.locator('#allstrips3').screenshot({ path: `${out}/topstrips-light-3.png` });
  await light.close();

  const dark = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await dark.goto(`file://${html}?theme=dark`, { waitUntil: 'load' });
  await dark.waitForFunction(allImgs);
  await dark.locator('#allstrips3').screenshot({ path: `${out}/topstrips-dark-3.png` });
  await dark.close();
} finally {
  await browser.close();
}
console.log('wrote set-I..L.png + topstrips-{light,dark}-3.png');
