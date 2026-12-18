const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync(require.resolve('../navi-canvas-design.html'), 'utf8');
const helpers = html.slice(html.indexOf('function normalizeAnimalText'),html.indexOf('function makeInstruction'));
const {requestedAnimalCounts,reconcileAnimalPlan,animalRenderSpecs,planForModelRendering,validateCharacterRendererUsage} = new Function(helpers+';return {requestedAnimalCounts,reconcileAnimalPlan,animalRenderSpecs,planForModelRendering,validateCharacterRendererUsage};')();
const entity=(id,name,kind='animal',x=0)=>({id,name,kind,position:{x,y:200,width:200,height:200},depth:'front'});
const background={...entity('bg','garden','environment'),visualDescription:'A park where a dog, a cat and people could play'};
const human=entity('human','woman','person',700);
const makePlan=(...animals)=>({entities:[background,human,...animals],relations:[{subject:'human',object:'bg',relation:'inside'},...animals.map(e=>({subject:e.id,object:'bg',relation:'inside'}))]});
const dogs=[entity('d1','dog','animal',0),entity('d2','سگ','animal',250),entity('d3','dogs','animal',500)];
const species=plan=>animalRenderSpecs(plan).map(e=>e.species);
test('Persian and English explicit counts, including plural forms, do not capture unrelated numbers',()=>{
  for(const prompt of ['دو سگ','۲ قلاده سگ','٢ تا سگ','two brown dogs','2 dogs','دو سگ و چهار پا']){
    const plan=reconcileAnimalPlan(makePlan(...dogs),prompt);
    assert.deepEqual(species(plan),['dog','dog'],prompt);
    assert.ok(plan.entities.some(e=>e.id==='human'));
    assert.ok(!plan.relations.some(r=>r.subject==='d3'));
  }
  for(const prompt of ['یک سگ با چهار پا','سگ در حال دویدن','a dog with four legs','a dog in a 1000 pixel image']){
    assert.deepEqual(species(reconcileAnimalPlan(makePlan(...dogs),prompt)),['dog'],prompt);
  }
  assert.equal(requestedAnimalCounts('۱۰ سگ').get('dog').count,10);
  assert.equal(requestedAnimalCounts('dogs in a park').get('dog').count,null);
  assert.deepEqual(species(reconcileAnimalPlan(makePlan(...dogs),'dogs in a park')),['dog','dog','dog']);
});
test('mixed species retain independent counts; extra species are removed, missing species retry analysis',()=>{
  const plan=makePlan(...dogs,entity('c1','گربه','animal',750),entity('w1','wolf'));
  const corrected=reconcileAnimalPlan(plan,'دو سگ و یک گربه');
  assert.deepEqual(species(corrected),['dog','dog','cat']);
  assert.deepEqual(species(plan),['dog','dog','dog','cat','wolf']);
  assert.throws(()=>reconcileAnimalPlan(makePlan(dogs[0]),'two dogs'),/2 موجودیت/);
  assert.throws(()=>reconcileAnimalPlan(makePlan(dogs[0]),'یک گربه'),/cat/);
});
test('ordinary scenes and words containing animal names do not create animals',()=>{
  for(const prompt of ['منظره یک شهر','شمارش اعداد و شیر آب','a woman in a garden']){
    assert.equal(requestedAnimalCounts(prompt).size,0);
    assert.deepEqual(species(reconcileAnimalPlan(makePlan(),prompt)),[]);
  }
  assert.deepEqual(planForModelRendering(makePlan()).entities.map(e=>e.id),['bg','human']);
});
test('species-specific semantic specs retain geometry and unsupported animals cannot silently turn into dogs',()=>{
  const plan=makePlan(entity('s','مار','animal',0),entity('t','لاک‌پشت','animal',250),entity('e','eagle','animal',500));
  assert.deepEqual(species(plan),['snake','turtle','eagle']);
  assert.deepEqual(animalRenderSpecs(plan)[0].box,plan.entities[2].position);
  assert.throws(()=>animalRenderSpecs(makePlan(entity('x','tiger'))),/پشتیبانی نمی‌شود/);
  assert.deepEqual(planForModelRendering(plan).entities.map(e=>e.id),['bg','human']);
  assert.equal(planForModelRendering(plan).rendererAnchors.length,3);
  assert.equal(plan.entities.length,5);
});
test('human rendering remains necessary while model-authored animal renderer calls are rejected',()=>{
  const plan=makePlan(dogs[0]);
  assert.throws(()=>validateCharacterRendererUsage('ctx.fillRect(0,0,100,100)',plan),/سوژه انسانی/);
  assert.throws(()=>validateCharacterRendererUsage('drawHumanCharacter(ctx,{});drawAnimalFigure(ctx,{})',plan),/حیوان‌ها/);
  assert.equal(validateCharacterRendererUsage('drawHumanCharacter(ctx,{})',plan).human,true);
});
test('animal renderer is loaded before sandbox; still analysis receives raw user prompt and overlay uses only overlay entities',()=>{
  const animal=html.indexOf('<script src="canvas-animal-figure.js"></script>');
  const sandbox=html.indexOf('<script src="canvas-code-sandbox.js"></script>');
  assert.ok(animal>=0 && sandbox>animal);
  assert.match(html,/requestNaviAnalysis\(prompt,session,correction,rawPrompt\)/);
  assert.match(html,/animalEntities:animalRenderSpecs\(plan\)/);
  assert.match(html,/animalEntities:animalRenderSpecs\(overlayPlan\)/);
});
