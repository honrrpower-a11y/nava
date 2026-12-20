const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function loadBrowserScript(path, windowObject) {
  const context = { window: windowObject, console };
  vm.runInNewContext(fs.readFileSync(path, 'utf8'), context, { filename: path });
}


test('spatial review parser accepts valid reports in provider envelopes and prose wrappers', () => {
  const windowObject = {};
  loadBrowserScript('canvas-composition-brain.js', windowObject);
  const brain = windowObject.NavaCanvasCompositionBrain;
  const report = { schema: 'nava.visual.spatial-review.v1', verdict: 'pass', issues: [] };
  const variants = [
    report,
    JSON.stringify(report),
    '```json\\n' + JSON.stringify(report) + '\\n```',
    'گزارش بازبینی:\\n' + JSON.stringify(report) + '\\nپایان گزارش',
    { success: true, choices: [{ message: { content: JSON.stringify(report) } }] },
    { content: [{ type: 'text', text: JSON.stringify(report) }] },
    [{ text: 'نتیجه: ' + JSON.stringify(report) }]
  ];
  for (const value of variants) assert.equal(brain.validateSpatialReview(value).verdict, 'pass');
});

test('spatial review parser remains strict about verdict and issue consistency', () => {
  const windowObject = {};
  loadBrowserScript('canvas-composition-brain.js', windowObject);
  const validate = windowObject.NavaCanvasCompositionBrain.validateSpatialReview;
  assert.throws(() => validate({ schema: 'nava.visual.spatial-review.v1', verdict: 'pass', issues: ['ایراد'] }), /گزارش معتبر/);
  assert.throws(() => validate({ schema: 'nava.visual.spatial-review.v1', verdict: 'revise', issues: [] }), /گزارش معتبر/);
  assert.throws(() => validate({ schema: 'other', verdict: 'pass', issues: [] }), /گزارش معتبر/);
  assert.throws(() => validate({ schema: 'nava.visual.spatial-review.v1', verdict: 'revise', issues: ['ابزار بیرون از دست است'] }), error => error.spatialRejected === true);
});

test('semantic composition QA flags undersized main subjects and requests one correction pass', () => {
  const windowObject = {};
  loadBrowserScript('canvas-composition-brain.js', windowObject);
  const small = {
    subject: 'mechanic',
    action: { actor: 'mechanic' },
    entities: [
      { id: 'mechanic', name: 'mechanic', kind: 'person', depth: 'front', position: { x: 400, y: 300, width: 100, height: 150 }, parts: Array(8).fill('part') },
      { id: 'garage', name: 'garage', kind: 'environment', depth: 'background', position: { x: 0, y: 0, width: 1000, height: 1000 } }
    ],
    relations: [{ subject: 'mechanic', relation: 'inside', object: 'garage' }]
  };
  const report = windowObject.NavaCanvasCompositionBrain.assessVisualPlan(small);
  assert.equal(report.shouldRevise, true);
  assert.match(report.correction, /سوژه اصلی/);
});

test('unified pipeline replans once, validates, repairs, and renders through one path', async () => {
  const windowObject = {};
  loadBrowserScript('canvas-design-pipeline.js', windowObject);
  const goodPlan = {
    subject: 'mechanic',
    action: { actor: 'mechanic' },
    entities: [
      { id: 'mechanic', name: 'mechanic', kind: 'person', depth: 'front', position: { x: 250, y: 180, width: 500, height: 650 }, parts: Array(8).fill('part') },
      { id: 'garage', name: 'garage', kind: 'environment', depth: 'background', position: { x: 0, y: 0, width: 1000, height: 1000 } }
    ],
    relations: [{ subject: 'mechanic', relation: 'inside', object: 'garage' }]
  };
  const stages = [], rendered = [];
  let analysisCalls = 0, validationCalls = 0, repairCalls = 0;
  const result = await windowObject.NavaCanvasDesignPipeline.createStill({
    prompt: 'mechanic in a garage',
    auth: 'test-session',
    analyze: async (_prompt, _auth, correction) => {
      analysisCalls++;
      if (analysisCalls === 2) assert.match(correction, /سوژه اصلی/);
      return goodPlan;
    },
    assess: plan => ({ shouldRevise: analysisCalls === 1, correction: 'سوژه اصلی را بزرگ‌تر کن.', issues: [] }),
    compose: async () => 'first-code',
    validate: code => {
      validationCalls++;
      if (code !== 'repaired-code') throw new Error('invalid renderer contract');
    },
    render: async code => rendered.push(code),
    repair: async (_prompt, code, error) => {
      repairCalls++;
      assert.equal(code, 'first-code');
      assert.match(error.message, /invalid renderer contract/);
      return 'repaired-code';
    },
    onStage: stage => stages.push(stage)
  });
  assert.equal(analysisCalls, 2);
  assert.equal(validationCalls, 2);
  assert.equal(repairCalls, 1);
  assert.deepEqual(rendered, ['repaired-code']);
  assert.equal(result.code, 'repaired-code');
  assert.ok(stages.includes('quality-review'));
  assert.ok(stages.includes('repair'));
});

test('HTML loads the coordinator and routes still and storyboard layers through it', () => {
  const html = fs.readFileSync('navi-canvas-design.html', 'utf8');
  assert.match(html, /<script src="canvas-design-pipeline\.js"><\/script>/);
  assert.match(html, /NavaCanvasDesignPipeline\.createStill/);
  assert.ok((html.match(/NavaCanvasDesignPipeline\.renderLayer/g) || []).length >= 2);
  assert.match(html,/canvas-storyboard-motion\.js/);
  const inlineScripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
    .map(match => match[1]).filter(source => source.trim());
  inlineScripts.forEach((source, index) => new vm.Script(source, { filename: 'inline-script-' + index }));
});
