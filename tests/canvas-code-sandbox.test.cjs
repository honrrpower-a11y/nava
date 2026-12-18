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
  assert.ok(source.includes("[/\\bsnake\\b|مار/,'snake']"));
  assert.ok(source.includes("[/\\bturtle\\b|لاک.?پشت/,'turtle']"));
  assert.match(source, /گونهٔ حیوان در موتور فعلی پشتیبانی نمی‌شود/);
  assert.doesNotMatch(source, /\\btiger\\b|\\bdeer\\b|\\bduck\\b|\\bfish\\b/);
});


test('animal validation is delegated to the sandbox and does not require model-authored drawAnimalFigure calls', () => {
  const fs = require('node:fs');
  const source = fs.readFileSync(require.resolve('../navi-canvas-design.html'), 'utf8');
  const validator = source.slice(source.indexOf('function validateCharacterRendererUsage'), source.indexOf('function makeInstruction'));
  assert.match(validator, /required\.human[\s\S]*drawHumanCharacter/);
  assert.doesNotMatch(validator, /required\.animal[\s\S]*drawAnimalFigure/);
  assert.match(source, /animalEntities:animalRenderSpecs\(basePlan,basePrompt\)/);
  assert.match(source, /animalEntities:animalRenderSpecs\(overlayPlan,storyPromptEl.value\)/);
  assert.match(source, /حیوان‌ها را در کد مدل رسم نکن/);
});

test('human renderer validation remains required for human entities', () => {
  const fs = require('node:fs');
  const source = fs.readFileSync(require.resolve('../navi-canvas-design.html'), 'utf8');
  const validator = source.slice(source.indexOf('function validateCharacterRendererUsage'), source.indexOf('function makeInstruction'));
  assert.match(validator, /required\.human&&!\/\\bdrawHumanCharacter/);
  assert.match(validator, /سوژه انسانی در نقشه وجود دارد/);
});


test('animal entities are excluded from model-authored Canvas plans and rendered only by the sandbox', () => {
  const fs = require('node:fs');
  const source = fs.readFileSync(require.resolve('../navi-canvas-design.html'), 'utf8');
  assert.match(source, /function planForModelRendering\(plan\)/);
  assert.match(source, /clone\.entities=clone\.entities\.filter\(e=>!animalPattern\.test/);
  assert.match(source, /compactCanvasPlan\(planForModelRendering\(plan\)/);
  assert.match(source, /حیوان‌های نقشه فقط توسط Sandbox/);
});

test('requested animal species and count constrain semantic animal rendering', () => {
  const fs = require('node:fs');
  const source = fs.readFileSync(require.resolve('../navi-canvas-design.html'), 'utf8');
  assert.match(source, /function animalRenderSpecs\(plan,userPrompt\)/);
  assert.match(source, /const requestedSpecies=species\.find/);
  assert.match(source, /requestedText\.match\(\/(2\|3\|4\|5\|two\|three\|four\|five\|دو\|سه\|چهار\|پنج/);
  assert.match(source, /return specs\.slice\(0,requestedCount\)/);
  assert.match(source, /animalRenderSpecs\(basePlan,basePrompt\)/);
});
