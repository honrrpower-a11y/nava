import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const file = resolve('video-engine/navi-studio/prototypes/carrot-graphic-step-01.html');
const html = await readFile(file, 'utf8');
assert.match(html, /<html lang="fa" dir="rtl">/);
assert.doesNotMatch(html, /<svg\b/i);
assert.match(html, /data:image\/png;base64,/);
assert.match(html, /Microsoft Fluent Emoji/);

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setContent(html, { waitUntil: 'load' });
  await page.screenshot({ path: '/tmp/navi-carrot-graphic-step-01.png', fullPage: true });
  const metrics = await page.evaluate(() => {
    const poster = document.querySelector('.poster').getBoundingClientRect();
    const art = document.querySelector('.art').getBoundingClientRect();
    const carrot = document.querySelector('.carrot').getBoundingClientRect();
    const image = document.querySelector('.carrot img');
    return {
      poster: { width: poster.width, height: poster.height },
      art: { width: art.width, height: art.height },
      carrot: { width: carrot.width, height: carrot.height },
      image: { complete: image.complete, naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight },
      svgCount: document.querySelectorAll('svg').length,
      horizontalOverflow: document.documentElement.scrollWidth > innerWidth
    };
  });
  assert.equal(metrics.poster.width, 540);
  assert.equal(metrics.poster.height, 960);
  assert.ok(metrics.carrot.width > 100 && metrics.carrot.height > 300, 'carrot image container must be substantial');
  assert.equal(metrics.image.complete, true);
  assert.ok(metrics.image.naturalWidth > 0 && metrics.image.naturalHeight > 0, 'embedded PNG must decode');
  assert.equal(metrics.svgCount, 0);
  assert.equal(metrics.horizontalOverflow, false);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify(metrics, null, 2));
} finally {
  await browser.close();
}
