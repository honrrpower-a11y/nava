const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('animal entities are rendered only by the sandbox using the requested species and count', () => {
  const html = fs.readFileSync('navi-canvas-design.html', 'utf8');
  const sandbox = fs.readFileSync('canvas-code-sandbox.js', 'utf8');
  assert.match(html, /function animalRenderSpecs\(plan,userPrompt\)/);
  assert.match(html, /function planForModelRendering\(plan\)/);
  assert.match(sandbox, /drawAnimalFigure\(ctx,animal\)/);
  assert.match(html, /requestedText\.match/);
  assert.match(html, /return specs\.slice\(0,requestedCount\)/);
  assert.match(html, /animalEntities:animalRenderSpecs\(plan,prompt\)/);
  assert.match(html, /حیوان‌ها را در کد مدل رسم نکن/);
});

test('animal renderer helper is loaded before the isolated Canvas sandbox', () => {
  const html = fs.readFileSync('navi-canvas-design.html', 'utf8');
  const animal = html.indexOf('<script src="canvas-animal-figure.js"></script>');
  const sandbox = html.indexOf('<script src="canvas-code-sandbox.js"></script>');
  assert.ok(animal >= 0 && sandbox > animal);
});
