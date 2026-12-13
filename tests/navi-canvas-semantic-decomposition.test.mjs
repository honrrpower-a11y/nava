import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../navi-canvas-design.html', import.meta.url), 'utf8');
const inlineScripts = [...html.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)].map(match => match[1]);
const mainScript = inlineScripts.at(-1);

test('NAVI decomposes the prompt before requesting Canvas drawing code', () => {
  assert.ok(mainScript, 'main inline design script exists');
  assert.match(mainScript, /async function requestNaviAnalysis/);
  assert.match(mainScript, /canvasCode:false/);
  assert.match(mainScript, /nava\\.visual\\.scene-plan\\.v1/);
  assert.match(mainScript, /validateVisualPlan/);
  assert.match(mainScript, /requestCanvasCode\\(makeInstruction\\(userPrompt,plan\\),auth\\)/);
});

test('each semantic entity is instructed to render on an independent transparent layer', () => {
  assert.match(mainScript, /OffscreenCanvas\\(1000,1000\\)/);
  assert.match(mainScript, /drawImage/);
  assert.match(mainScript, /background، back، middle، front/);
  assert.match(mainScript, /روابط داخل\/روی\/کنار/);
});

test('the Canvas page script remains syntactically valid', () => {
  assert.doesNotThrow(() => new Function(mainScript));
});
