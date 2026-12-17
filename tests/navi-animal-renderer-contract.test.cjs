const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('animal entities receive explicit executable species-renderer instructions in every design path', () => {
  const html = fs.readFileSync('navi-canvas-design.html', 'utf8');
  assert.match(html, /function animalRendererInstruction\(plan\)/);
  assert.match(html, /drawAnimalFigure\(ctx,\{/);
  assert.match(html, /species:'\+JSON\.stringify\(species\)/);
  assert.match(html, /برای هر موجودیت، فراخوانی drawAnimalFigure باید در کد نهایی واقعاً اجرا شود/);
  assert.match(html, /animalRendererInstruction\(plan\),/); // still image + repair + storyboard foreground
  assert.match(html, /animalRendererInstruction\(overlayPlan\),/); // changing storyboard layers
  assert.match(html, /foreground\?\[characterRendererContract\(\),animalRendererInstruction\(plan\)\]/);
});

test('animal renderer helper is loaded before the isolated Canvas sandbox', () => {
  const html = fs.readFileSync('navi-canvas-design.html', 'utf8');
  const animal = html.indexOf('<script src="canvas-animal-figure.js"></script>');
  const sandbox = html.indexOf('<script src="canvas-code-sandbox.js"></script>');
  assert.ok(animal >= 0 && sandbox > animal);
});
