const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../navi-first-frame-lab.html'),'utf8');
const main=html.split('<script>').at(-1).split('</script>')[0];
const slice=(a,b)=>{const start=main.indexOf(a),end=main.indexOf(b,start);assert.ok(start>=0&&end>start);return main.slice(start,end)};
const functions=new Function('validateStoryboardInventory','storyboardSpriteEntities','storyboardAssetKey','isHumanEntity',slice('function initialFrameExample(', 'function showInitialInventory(')+';return {initialFrameExample,initialInventoryPrompt,validateInitialOutline,validateInitialPlan,staticInitialAssets}')(
(story,plan)=>{for(const a of story.requiredAssets)assert.equal(plan.entities.filter(e=>e.name===a.name).length,1);return plan},
plan=>plan.entities.filter(e=>e.storyboardRole==='sprite'&&e.kind!=='person'),
s=>s,e=>e.kind==='person');
const {initialFrameExample,initialInventoryPrompt,validateInitialOutline,validateInitialPlan,staticInitialAssets}=functions;
const prompt='آشپز در حال درست کردن نیمرو';
const story={requiredAssets:['اجاق گاز','تخم مرغ','ماهیتابه','روغن'].map(name=>({name}))};
const position=(x,y,width,height)=>({x,y,width,height});
const chef={id:'chef',name:'آشپز',kind:'person',position:position(390,100,250,650),depth:'middle'};
const sprite=(id,name,p,extra={})=>({id,name,kind:'object',position:p,depth:'front',storyboardRole:'sprite',...extra});
const stove=sprite('stove','اجاق گاز',position(340,500,370,350));
const pan=sprite('pan','ماهیتابه',position(380,450,180,70),{supportId:'stove'});
const egg=sprite('egg','تخم مرغ',position(150,490,50,60));
const oil=sprite('oil','روغن',position(230,400,70,100));
const good={entities:[chef,stove,pan,egg,oil]};
test('the exact owner example is an acceptance fixture; unrelated topics are not given kitchen objects',()=>{
 assert.ok(initialFrameExample(prompt));assert.ok(initialFrameExample('آشپز در حال درست کردن نیم‌رو'));
 assert.ok(!initialFrameExample('باغبان در حال کاشت نهال'));assert.doesNotMatch(initialInventoryPrompt('باغبان در حال کاشت نهال'),/تخم مرغ|اجاق/);
 for(const a of story.requiredAssets){const bad={requiredAssets:story.requiredAssets.filter(x=>x!==a)};assert.throws(()=>validateInitialOutline(bad,prompt),new RegExp(a.name))}
 assert.equal(validateInitialOutline(story,prompt),story);
});
test('independent initial inventory, chef behind stove, and pan support are all required',()=>{
 assert.equal(validateInitialPlan(story,good,prompt).length,4);
 const missing=structuredClone(good);missing.entities.find(x=>x.id==='oil').storyboardRole='environment';assert.throws(()=>validateInitialPlan(story,missing,prompt),/روغن/);
 const front=structuredClone(good);front.entities[0].position.x=740;assert.throws(()=>validateInitialPlan(story,front,prompt),/پشت اجاق/);
 const unsupported=structuredClone(good);delete unsupported.entities.find(e=>e.id==='pan').supportId;assert.throws(()=>validateInitialPlan(story,unsupported,prompt),/روی اجاق/);
});
test('static initial transforms are fully visible, independent, and do not mutate the source plan',()=>{
 const source=structuredClone(good),sprites=validateInitialPlan(story,good,prompt),initial=staticInitialAssets(sprites);
 assert.deepEqual(good,source);assert.equal(initial.length,4);
 for(const e of initial){const p=e.position;assert.deepEqual(e.motion.keyframes,[{t:0,x:p.x+p.width/2,y:p.y+p.height/2,opacity:1,scale:1,rotation:0}])}
 const handler=slice("buildStoryboard.addEventListener('click'", "document.querySelectorAll('[data-story-prompt]')");
 assert.doesNotMatch(handler,/requestStoryboardSequence|validateSequence|makeStoryboardMotionInstruction|renderStoryboardVideo/);
 assert.match(handler,/prepareStoryboardAtlas\(\{assets\}/);assert.match(handler,/drawFrame\(preview.getContext\('2d'\),base,null,0\)/);
 assert.match(handler,/requestSpatialReview\(plan,auth,userPrompt,\[preview\],story\)/);
});
test('new page scripts parse',()=>{for(const code of html.split('<script>').slice(1).map(x=>x.split('</script>')[0]))assert.doesNotThrow(()=>new Function(code))});
