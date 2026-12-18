const test = require('node:test');
const assert = require('node:assert/strict');

global.window = {};
require('../canvas-code-sandbox.js');
require('../canvas-animal-figure.js');

test('CanvasGradient.fill() is normalized to ctx.fillStyle plus ctx.fill()', () => {
  const input = 'const innerGrad = ctx.createRadialGradient(0,0,1,0,0,20); ctx.beginPath(); ctx.arc(0,0,20,0,Math.PI*2); innerGrad.fill();';
  const output = window.NavaCanvasCodeSandbox.normalizeCanvasGradientFillCalls(input);
  assert.match(output, /ctx\.fillStyle=innerGrad;ctx\.fill\(\)/);
  assert.doesNotMatch(output, /innerGrad\.fill\s*\(/);
});

test('ordinary path and context fill calls are not rewritten', () => {
  const input = 'ctx.fill(); path.fill(); const gradient=ctx.createLinearGradient(0,0,1,1); gradient.fill();';
  const output = window.NavaCanvasCodeSandbox.normalizeCanvasGradientFillCalls(input);
  assert.match(output, /ctx\.fill\(\)/);
  assert.match(output, /path\.fill\(\)/);
  assert.match(output, /ctx\.fillStyle=gradient;ctx\.fill\(\)/);
});

test('animal renderer bundle includes its lexical helpers and can be evaluated', () => {
  const bundle = window.NavaAnimalFigureRendererBundle;
  assert.equal(typeof bundle, 'string');
  assert.match(bundle, /function drawTail/);
  assert.match(bundle, /function drawHeadAndProfileDetails/);
  assert.match(bundle, /function rRect/);
  const renderer = new Function(bundle)();
  assert.equal(typeof renderer, 'function');
  assert.equal(renderer.name, 'drawAnimalFigure');
});

test('animal renderer is invoked from semantic entities, not inferred from source text', () => {
  const fs = require('node:fs');
  const source = fs.readFileSync(require.resolve('../canvas-code-sandbox.js'), 'utf8');
  assert.match(source, /event\.data\.animalEntities/);
  assert.match(source, /drawAnimalFigure\(ctx,animal\)/);
  assert.match(source, /animalRenderAttempts>0/);
  assert.doesNotMatch(source, /animalRenderAttempts===0/);
  assert.match(source, /new Function\(event\.data\.animalRendererBundle\)/);
});

test('gradient normalization runs in the parent realm before code is sent to the isolated worker', () => {
  const fs = require('node:fs');
  const source = fs.readFileSync(require.resolve('../canvas-code-sandbox.js'), 'utf8');
  assert.match(source, /code:normalizeCanvasGradientFillCalls\(code\)/);
  assert.match(source, /const executableCode=event\.data\.code/);
  assert.doesNotMatch(source, /const executableCode=normalizeCanvasGradientFillCalls\(event\.data\.code\)/);
});



test('English and Persian species are mapped without silently converting unknown animals to dogs', () => {
  const fs = require('node:fs');
  const source = fs.readFileSync(require.resolve('../navi-canvas-design.html'), 'utf8');
  assert.match(source, /\\bcat\\b|گربه/);
  assert.match(source, /\\bwolf\\b|گرگ/);
  assert.doesNotMatch(source, /return cleaned/);
  assert.doesNotMatch(source, /return fa\\?fa\\[1\\]:'dog'/);
  assert.ok(source.includes("[/\\\\bsnake\\\\b|مار/,'snake']"));
  assert.ok(source.includes("[/\\\\bturtle\\\\b|لاک.?پشت/,'turtle']"));
  assert.match(source, /گونهٔ حیوان در موتور فعلی پشتیبانی نمی‌شود/);
  assert.doesNotMatch(source, /\\btiger\\b|\\bdeer\\b|\\bduck\\b|\\bfish\\b/);
});
