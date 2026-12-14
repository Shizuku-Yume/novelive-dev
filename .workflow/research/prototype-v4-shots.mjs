import { chromium } from '/home/shizuku/Project/Novelive/node_modules/playwright/index.mjs';
import { mkdir, access } from 'node:fs/promises';

const root = '/home/shizuku/Project/Novelive';
const html = `${root}/.workflow/research/agent-crew-prototype-v4.html`;
const out = `${root}/.workflow/evidence/agent-crew/direction-2026-12-12/shots`;
const routes = [
  ['library', 'library'], ['library-first-run', 'library-first-run'], ['studio-prep', 'studio-prep'],
  ['review-outline', 'review-outline'], ['review-illustrations', 'review-illustrations'],
  ['review-visual', 'review-visual'], ['review-characters', 'review-characters'], ['review-play', 'review-play'],
  ['studio', 'studio'], ['chapter', 'chapter'], ['session-writer', 'session-writer'],
  ['session-producer', 'session-producer'], ['studio-error', 'studio-error'], ['chapter-error', 'chapter-error'],
  ['studio-stopped', 'studio-stopped'], ['studio-model', 'studio-model'], ['studio-cost', 'studio-cost'],
  ['studio-long', 'studio-long'], ['session-long', 'session-long'], ['bible', 'bible'],
  ['script', 'script'], ['play', 'play'], ['play-panel', 'play-panel'], ['member', 'member'],
];

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  for (const [name, route] of routes) {
    for (const color of ['light', 'dark']) {
      const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      await page.addInitScript(theme => localStorage.setItem('proto-theme', theme), color);
      await page.goto(`file://${html}?shot=1#${route}`, { waitUntil: 'load' });
      await page.locator('#main').waitFor();
      await page.screenshot({ path: `${out}/${name}-${color}.png` });
      await page.close();
    }
  }
  for (const [name, route] of [['studio-1100', 'studio'], ['session-writer-1100', 'session-writer'], ['script-1100', 'script']]) {
    for (const color of ['light', 'dark']) {
      const page = await browser.newPage({ viewport: { width: 1100, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      await page.addInitScript(theme => localStorage.setItem('proto-theme', theme), color);
      await page.goto(`file://${html}?shot=1#${route}`, { waitUntil: 'load' });
      await page.locator('#main').waitFor();
      await page.screenshot({ path: `${out}/${name}-${color}.png` });
      await page.close();
    }
  }
  try {
    await access(`${root}/.workflow/research/crew-personas/sets.js`);
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await page.goto(`file://${html}?shot=1&crew=A#studio`, { waitUntil: 'load' });
    await page.locator('#main').waitFor();
    await page.screenshot({ path: `${out}/studio-crew-A-light.png` });
    await page.close();
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  console.log('Using default crew set E for standard screenshots.');
} finally {
  await browser.close();
}
console.log(`Wrote ${routes.length * 2 + 6 + 1} screenshots to ${out}`);
