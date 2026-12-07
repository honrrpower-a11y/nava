import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const file = resolve('video-engine/navi-studio/prototypes/carrot-graphic-step-01.html');
const html = await readFile(file, 'utf8');
assert.match(html, /<html lang="fa" dir="rtl">/);
assert.doesNotMatch(html, /<svg\b/i);
assert.match(html, /class="leaf l[1-5]"/);
assert.match(html, /class="root"/);

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setContent(html, { waitUntil: 'load' });
  const metrics = await page.evaluate(() => {
    const poster = document.querySelector('.poster').getBoundingClientRect();
    const art = document.querySelector('.art').getBoundingClientRect();
    const root = document.querySelector('.carrot').getBoundingClientRect();
    const leaves = [...document.querySelectorAll('.leaf')].map(el => {
      const r = el.getBoundingClientRect();
      return { width: r.width, height: r.height };
    });
    return {
      poster: { width: poster.width, height: poster.height },
      art: { width: art.width, height: art.height },
      root: { width: root.width, height: root.height },
      leaves,
      svgCount: document.querySelectorAll('svg').length,
      horizontalOverflow: document.documentElement.scrollWidth > innerWidth
    };
  });
  assert.equal(metrics.poster.width, 540);
  assert.equal(metrics.poster.height, 960);
  assert.ok(metrics.root.width > 100 && metrics.root.height > 300, 'carrot body must be substantial');
  assert.equal(metrics.leaves.length, 5);
  assert.ok(metrics.leaves.every(x => x.width > 15 && x.height > 100), 'all five leaves must render');
  assert.equal(metrics.svgCount, 0);
  assert.equal(metrics.horizontalOverflow, false);
  assert.deepEqual(errors, []);
  await page.screenshot({ path: '/tmp/navi-carrot-graphic-step-01.png', fullPage: true });
  console.log(JSON.stringify(metrics, null, 2));
} finally {
  await browser.close();
}
