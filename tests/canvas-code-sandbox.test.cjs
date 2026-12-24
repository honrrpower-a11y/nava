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

test('missing actor placement fallback inserts only missing IDs before the final story return',()=>{
 const ensure=window.NavaCanvasCodeSandbox.ensureActorPlacementCalls;
 const code='const story={actors:[{},{}]}; ctx.fillRect(0,0,10,10); return story;';
 assert.equal(ensure(code,2,[]),'const story={actors:[{},{}]}; ctx.fillRect(0,0,10,10); placeSceneActor("actor-0");\nplaceSceneActor("actor-1");\nreturn story;');
 assert.equal(ensure(code,2,['actor-0']),'const story={actors:[{},{}]}; ctx.fillRect(0,0,10,10); placeSceneActor("actor-1");\nreturn story;');
 assert.equal(ensure(code,2,['actor-0','actor-1']),code);
 assert.throws(()=>ensure(code,2,['actor-0','actor-0']),/تکراری/);
 assert.throws(()=>ensure('return {actors:[]};',1,[]),/نقطه بازگشت/);
 assert.throws(()=>ensure(code,4,[]),/تعداد/);
});

test('sandbox auto-registers missing story actor layers during isolated plan capture and fills missing approved actor layers during final render',()=>{
 const fs=require('node:fs');
 const source=fs.readFileSync(require.resolve('../canvas-code-sandbox.js'),'utf8');
 assert.match(source,/autoPlaceMissingActors===true/);
 assert.match(source,/const storyActors=Array\.isArray\(drawResult\?\.actors\)\?drawResult\.actors:\[\]/);
 assert.match(source,/for\(let index=0;index<storyActors\.length;index\+\+\)/);
 assert.match(source,/if\(spec\.vehicle\)placeSceneVehicle\(id\);else placeSceneActor\(id\)/);
 assert.match(source,/autoPlaceMissingActors:event\.data\.autoPlaceMissingActors===true/);
 const board=fs.readFileSync(require.resolve('../navi-character-board-lab.html'),'utf8');
 assert.match(board,/captureResult:true,actorLayering:true,autoPlaceMissingActors:true/);
 assert.match(board,/outputLayer:'scene',allowSparse:false,autoPlaceMissingActors:true/);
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

test('gradient normalization runs in the parent realm before code is sent to the isolated worker', () => {
  const fs = require('node:fs');
  const source = fs.readFileSync(require.resolve('../canvas-code-sandbox.js'), 'utf8');
  assert.match(source, /code:normalizeCanvasGradientFillCalls\(code\)/);
  assert.match(source, /const executableCode=event\.data\.code/);
  assert.doesNotMatch(source, /const executableCode=normalizeCanvasGradientFillCalls\(event\.data\.code\)/);
});


test('atlas clip rectangles are validated against the target canvas',()=>{
 const normalize=window.NavaCanvasCodeSandbox.normalizeClipRects;
 assert.equal(normalize(null,1000,1000),null);
 assert.deepEqual(normalize([{x:10,y:20,width:30,height:40}],100,100),[{x:10,y:20,width:30,height:40}]);
 assert.throws(()=>normalize([],100,100),/کادرهای برش/);
 assert.throws(()=>normalize([{x:90,y:10,width:20,height:20}],100,100),/مختصات کادر برش/);
});

test('sandbox applies the clip mask to the final composite and forwards it through both isolation layers',()=>{
 const fs=require('node:fs');
 const source=fs.readFileSync(require.resolve('../canvas-code-sandbox.js'),'utf8');
 assert.match(source,/clipRects:event\.data\.clipRects/);
 assert.match(source,/finalCtx\.rect\(r\.x,r\.y,r\.width,r\.height\);finalCtx\.clip\(\)/);
 assert.match(source,/clipRects=normalizeClipRects\(renderOptions\.clipRects,targetCanvas\.width,targetCanvas\.height\)/);
});

test('transparent intermediate scene and foreground layers do not block the final composite',()=>{
 const source=require('node:fs').readFileSync(require.resolve('../canvas-code-sandbox.js'),'utf8');
 assert.doesNotMatch(source,/if\(sceneOnly&&!event\.data\.allowSparse&&\(visible<120\|\|palette\.size<2\)\)/);
 assert.match(source,/!event\.data\.allowSparse&&!sceneOnly&&!foregroundOnly&&!animals\.length&&!humans\.length/);
 assert.match(source,/if\(foregroundOnly\).*?else if\(sceneOnly\).*?else\{/);
});

test('sandbox forwards both human renderers and semantic animals through the iframe', () => {
  const fs = require('node:fs');
  const source = fs.readFileSync(require.resolve('../canvas-code-sandbox.js'), 'utf8');
  assert.match(source, /humanCharacterRenderer:event\.data\.humanCharacterRenderer/);
  assert.match(source, /animalEntities:event\.data\.animalEntities/);
  assert.match(source, /new Function\(event\.data\.animalRendererBundle\)/);
  assert.match(source, /for\(const animal of animals\)/);
  assert.match(source, /renderSemanticAnimal\(finalCtx,animal\)/);
  assert.match(source, /if\(animalRenderAttempts\)/);
});

test('the exact board human renderer can be serialized independently into the worker',()=>{
 require('../navi-character-stage.js');
 const shared=window.NavaStageHumanRenderer;
 const workerRenderer=new Function('return ('+shared.toString()+')')();
 assert.equal(workerRenderer.name,'drawStageHuman');
 assert.match(shared.toString(),/function drawHair/);
 assert.equal(window.NavaStageHumanPresets.chef.hat,true);
 const source=require('node:fs').readFileSync(require.resolve('../canvas-code-sandbox.js'),'utf8');
 assert.match(source,/stageHumanRenderer:event.data.stageHumanRenderer/);
 assert.match(source,/humanEntities:event.data.humanEntities/);
 assert.match(source,/rawStageHuman\(sc,actor,actor.pose==="jump"\?\.3:0,false\)/);
 assert.match(source,/if\(humanRenderAttempts\)/);
 assert.match(source,/const missingPlacements=\[\.\.\.approvedActors\.entries\(\)\]/);
 assert.match(source,/جانمایی‌نشده:/);
 assert.match(source,/spec\.human\?"انسان":spec\.animal\?"حیوان":"خودرو"/);
});


test('sandbox can return bounded plain story data from isolated JavaScript without JSON parsing',()=>{
 const fs=require('node:fs');
 const source=fs.readFileSync(require.resolve('../canvas-code-sandbox.js'),'utf8');
 assert.match(source,/captureResult:event\.data\.captureResult/);
 assert.match(source,/const sanitizeStoryResult=value=>/);
 assert.match(source,/captureOnly=event\.data\.captureResult===true/);
 assert.match(source,/placementCalls\.length>=3/);
 assert.match(source,/placeSceneActor/);
 assert.ok(source.includes('const storyResult=event.data.captureResult===true?{story:sanitizeStoryResult(drawResult),placements:[...placementCalls]}:undefined'));
 assert.match(source,/result:storyResult/);
 assert.match(source,/result:data\.result/);
 assert.match(source,/totalText>50000/);
 assert.match(source,/const isPlainRecord=item=>/);
 assert.match(source,/مقدار غیرساده در داده داستان؛ مسیر:/);
 assert.match(source,/ویژگی محاسباتی در داده داستان مجاز نیست؛ مسیر:/);
 assert.match(source,/Object\.getOwnPropertyDescriptor\(item,key\)/);
 assert.match(source,/proto===null\|\|proto===Object\.prototype/);
 assert.match(source,/frame\.setAttribute\('sandbox','allow-scripts'\)/);
 assert.match(source,/connect-src 'none'/);
 assert.match(source,/worker\.terminate\(\)/);
});
