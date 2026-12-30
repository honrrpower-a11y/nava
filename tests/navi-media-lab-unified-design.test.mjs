import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../navi-media-lab.html', import.meta.url), 'utf8');

test('media lab exposes one unified design entry instead of four competing design tabs', () => {
  assert.match(html, /data-page="navi-canvas-design\.html"[^>]*data-title="طراحی یکپارچه تصویر و صحنه"/);
  assert.match(html, /data-page="navi-character-lab\.html"[^>]*data-title="مدیریت و ساخت شخصیت"/);
  assert.doesNotMatch(html, /data-page="navi-topic-visual-scene-lab\.html"/);
  assert.doesNotMatch(html, /data-page="graphic-engine-lab\.html"/);
  assert.match(html, /src="navi-canvas-design\.html"/);
});

test('character board and video tools remain available and their routes are unchanged', () => {
  assert.match(html, /data-page="navi-character-board-lab\.html"/);
  assert.match(html, /data-page="navi-prompt-motion-video-lab\.html"/);
  assert.match(html, /data-page="navi-step-video-lab\.html"/);
  assert.match(html, /data-page="navi-carousel-motion-lab\.html"/);
  assert.match(html, /data-page="navi-step-video-classic-lab\.html"/);
});

test('tab navigation still updates the same workspace iframe and title', () => {
  assert.match(html, /frame\.src=target\+\(options\.autoTopic/);
  assert.match(html, /title\.textContent=tab\.dataset\.title/);
});
