const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../canvas-storyboard-motion.js');
const base={entities:[{id:'p',name:'gardener'},{id:'bg',name:'garden'}]};
const prop={id:'seed',name:'seed',kind:'object',visualDescription:'small seed',visualState:'dry',position:{x:240,y:350,width:40,height:30},motion:{keyframes:[{t:0,x:260,y:365},{t:1,x:580,y:610,scale:1.2,opacity:.8,rotation:20}]}};
const plan=(entities,actorMotions=[])=>({schema:'nava.visual.scene-plan.v1',entities,actorMotions});
test('explicit Persian numbered steps preserve arbitrary user topic without a provider call',()=>{
 const story=M.explicitOutline('یک باغبان در باغ\n۱. نهال را برمی‌دارد.\n۲. آن را می‌کارد.\n۳. به آن آب می‌دهد.\nمحیط ثابت باشد.');
 assert.equal(story.scenes.length,3);assert.match(story.continuity,/باغبان/);assert.match(story.continuity,/محیط ثابت/);
 assert.equal(story.scenes[1].action,'آن را می‌کارد.');
 assert.equal(M.explicitOutline('آشپز یک نیمرو می‌پزد'),null);
 assert.equal(M.explicitOutline('شروع\n۱. اول\n۳. آخر'),null);
 const english=M.explicitOutline('A mechanic in a garage\n1. Pick up a wrench.\n2. Tighten the nut.');
 assert.equal(english.scenes.length,2);
});
test('motion interpolates coordinates and appearance using bounded deterministic time',()=>{
 const fixed=M.validateDelta(plan([prop]),base,['p']);
 const k=fixed.entities[0].motion.keyframes;
 assert.deepEqual(M.sample(k,0),{...k[0]});
 const mid=M.sample(k,.5);assert.equal(mid.x,420);assert.equal(mid.y,487.5);assert.equal(mid.opacity,.9);
 assert.equal(M.sample(k,1).rotation,20);assert.equal(M.sample(k,-1).x,260);
 assert.deepEqual(M.timeInfo(12,3),{index:2,progress:1,seconds:12,total:12});
 assert.deepEqual(M.timeInfo(4,3),{index:1,progress:0,seconds:4,total:12});
});
test('only dynamic entities and known actors can enter an action layer; hand-only scenes are valid',()=>{
 const hand={actorId:'p',leftHand:[{t:0,x:200,y:300},{t:1,x:240,y:350}]};
 assert.equal(M.validateDelta(plan([], [hand]),base,['p']).actorMotions.length,1);
 assert.throws(()=>M.validateDelta(plan([{...prop,id:'p'}]),base,['p']),/تکراری/);
 assert.throws(()=>M.validateDelta(plan([{...prop,name:'garden'}]),base,['p']),/تکراری/);
 assert.throws(()=>M.validateDelta(plan([{...prop,name:'ماهیتابه کوچک'}]),{entities:[{id:'pan-base',name:'ماهیتابه',kind:'object'}]},['p']),/هم‌معنای/);
 assert.throws(()=>M.validateDelta(plan([{...prop,name:'small frying pan'}]),{entities:[{id:'pan-base',name:'pan',kind:'object'}]},['p']),/هم‌معنای/);
 assert.doesNotThrow(()=>M.validateDelta(plan([{...prop,name:'egg in pan'}]),{entities:[{id:'pan-base',name:'pan',kind:'object'}]},['p']));
 assert.throws(()=>M.validateDelta(plan([{...prop,kind:'background'}]),base,['p']),/محیط ثابت/);
 assert.throws(()=>M.validateDelta(plan([], [{...hand,actorId:'unknown'}]),base,['p']),/شناسه/);
 assert.throws(()=>M.validateDelta(plan([], [{...hand,leftHand:[{t:0,x:-1,y:200}]}]),base,['p']),/مختصات/);
 assert.throws(()=>M.validateDelta(plan([{...prop,motion:{keyframes:[{t:.5,x:200,y:200},{t:.4,x:300,y:300}]}}]),base,['p']),/صعودی/);
});
test('independent atlas slots do not overlap and sprite cache distinguishes appearance from position',()=>{
 const slots=M.atlasLayout(Array.from({length:9},(_,i)=>({...prop,id:'e'+i})));
 assert.equal(slots.length,9);
 for(let i=0;i<slots.length;i++)for(let j=i+1;j<slots.length;j++){
  const a=slots[i].position,b=slots[j].position;
  assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y);
 }
 assert.equal(M.assetKey(prop),M.assetKey({...prop,position:{...prop.position,x:500}}));
 assert.notEqual(M.assetKey(prop),M.assetKey({...prop,visualState:'planted'}));
});

test('multi-waypoint motion keeps a continuous pass through intermediate points and takes the short rotation arc',()=>{
 const keys=[{t:0,x:0,y:0,rotation:170},{t:.5,x:100,y:40,rotation:-170},{t:1,x:200,y:0,rotation:-150}];
 const before=M.sample(keys,.499),at=M.sample(keys,.5),after=M.sample(keys,.501);
 assert.ok(Math.abs(at.x-100)<1e-8);
 assert.ok(Math.abs(after.x-before.x)<2,'velocity should not collapse to a stop at an interior waypoint');
 assert.ok(Math.abs(Math.abs(at.rotation)-180)<1e-8,'rotation should cross the nearest 180-degree boundary');
});
