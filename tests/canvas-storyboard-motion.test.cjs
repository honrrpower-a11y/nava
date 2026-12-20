const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../canvas-storyboard-motion.js');
const fs=require('node:fs');
const composition=fs.readFileSync(require.resolve('../canvas-composition-brain.js'),'utf8');
const brain=new Function('window',composition+';return window.NavaCanvasCompositionBrain')({});
test('storyboard extraction preserves JSON containing escaped quotes, braces and backslashes inside prose wrappers',()=>{
 const story={schema:'nava.visual.storyboard.v1',title:'Garden "fixed" } stays intact',continuity:'Path C:\\garden\\plants remains fixed',scenes:[]};
 const wrapped='پاسخ NAVI: '+JSON.stringify(story)+' پایان پاسخ';
 assert.deepEqual(brain.extractStoryboard(wrapped),story);
});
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
function processFixture(){
 const end={name:'piece',state:'finished',visible:true,support:'bench'};
 return {requiredAssets:[{name:'piece'},{name:'bench'}],scenes:[{id:'one'},{id:'two'}],process:{
  goal:'turn material into a visible finished object',actors:[],inputs:[{name:'piece',state:'raw',mobility:'movable',support:'bench'},{name:'bench',state:'stationary',mobility:'fixed',support:null}],created:[],
  steps:[{id:'one',uses:['piece','bench'],changes:[],end:[]},{id:'two',uses:['piece','bench'],changes:['piece'],end:[end]}],outputs:[end]
 }};
}
test('topic neutral analysis binds every input, ordered action and visible final output',()=>{
 const s=processFixture();assert.equal(M.validateProcess(s),s.process);
 for(const names of [['seed','soil'],['cloth','table'],['clay','stand']]){
  const copy=JSON.parse(JSON.stringify(s).replaceAll('piece',names[0]).replaceAll('bench',names[1]));
  assert.doesNotThrow(()=>M.validateProcess(copy));
 }
 const absent=structuredClone(s);absent.requiredAssets.pop();assert.throws(()=>M.validateProcess(absent),/موجودی/);
 const noResult=structuredClone(s);noResult.process.outputs=[];assert.throws(()=>M.validateProcess(noResult),/خروجی/);
 const fixedStateChange=structuredClone(s);fixedStateChange.process.steps[1].changes.push('bench');fixedStateChange.process.steps[1].end.push({name:'bench',state:'oiled',visible:true,support:null});assert.doesNotThrow(()=>M.validateProcess(fixedStateChange));
 const hidden=structuredClone(s);hidden.process.steps[1].end[0].visible=false;assert.throws(()=>M.validateProcess(hidden),/خروجی/);
});

test('every changed non-actor requires one complete end record in that exact stage',()=>{
 const story=processFixture();
 const step=story.process.steps[1];
 step.end=[];
 assert.throws(()=>M.validateProcess(story),/وضعیت پایان جزء تغییریافته مشخص نیست: piece/);
 for(const invalid of [
  {name:'piece',state:'',visible:true,support:'bench'},
  {name:'piece',state:'finished',visible:'true',support:'bench'},
  {name:'piece',state:'finished',visible:true,support:'unknown'}
 ]){
  const copy=structuredClone(story);copy.process.steps[1].end=[invalid];
  assert.throws(()=>M.validateProcess(copy),/وضعیت پایان مرحله ناقص یا ناشناخته است|تکیه‌گاه نامعتبر/);
 }
 step.end=[{name:'piece',state:'finished',visible:true,support:'bench'}];
 assert.doesNotThrow(()=>M.validateProcess(story));
});
test('motion cannot silently omit the product, move a fixed support, or leave result away from support',()=>{
 const s=processFixture();
 const bench={id:'bench',name:'bench',kind:'object',position:{x:200,y:500,width:600,height:300},depth:'front',visualDescription:'work surface'};
 const piece={id:'piece',name:'piece',kind:'object',position:{x:420,y:470,width:100,height:100},depth:'middle',supportId:'bench',visualDescription:'raw object'};
 const plan={entities:[bench,piece]},sprites=plan.entities;
 M.bindProcessBase(s,plan,sprites);
 const raw={schema:'nava.visual.storyboard-motion.v1',newAssets:[],scenes:[{id:'one',assetMotions:[]},{id:'two',assetMotions:[{id:'piece',visualState:'finished',visualDescription:'finished object',stateAt:.6,keyframes:[{t:0,x:470,y:520},{t:1,x:500,y:550}]}]}]};
 const validate=m=>M.validateProcessSequence(s,plan,sprites,M.validateSequence(m,plan,sprites,[],['one','two']),m);
 assert.doesNotThrow(()=>validate(raw));
 const fixedState=structuredClone(s);
 fixedState.process.steps[1].changes.push('bench');
 fixedState.process.steps[1].end.push({name:'bench',state:'oiled',visible:true,support:null});
 const stateOnly=structuredClone(raw);
 stateOnly.scenes[1].assetMotions.push({id:'bench',visualState:'oiled',visualDescription:'work surface with a thin layer of warm oil'});
 const validateFixed=motion=>M.validateProcessSequence(fixedState,plan,sprites,M.validateSequence(motion,plan,sprites,[],['one','two']),motion);
 assert.doesNotThrow(()=>validateFixed(stateOnly),'a fixed pan may change its visual state without moving');
 const movedFixed=structuredClone(stateOnly);
 movedFixed.scenes[1].assetMotions.find(e=>e.id==='bench').keyframes=[{t:0,x:500,y:650},{t:1,x:540,y:650}];
 assert.throws(()=>validateFixed(movedFixed),/حرکت یا تغییر ناخواسته/,'a fixed pan must not move even when its state changes');
 const missing=structuredClone(raw);missing.scenes[1].assetMotions=[];assert.throws(()=>validate(missing),/وضعیت پایان/);
 const floating=structuredClone(raw);floating.scenes[1].assetMotions[0].keyframes[1].y=150;assert.throws(()=>validate(floating),/تماس/);
 const moving=structuredClone(raw);moving.scenes[0].assetMotions.push({id:'bench',keyframes:[{t:0,x:500,y:650},{t:1,x:550,y:650}]});assert.throws(()=>validate(moving),/ناخواسته/);
 const hidden=structuredClone(raw);hidden.scenes[1].assetMotions[0].keyframes[1].opacity=0;assert.throws(()=>validate(hidden),/وضعیت پایان/);
 assert.throws(()=>M.bindProcessBase(s,{entities:[bench]},[bench]),/نقشه پایه/);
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
 assert.ok(Math.abs(M.sample(keys,.25).rotation)>170,'rotation should stay near the 180-degree boundary instead of taking the long turn through zero');
});

test('a partial scene map is rejected so it cannot silently render an incomplete sequence',()=>{
 const ids=['first','second','third'];
 const incomplete={schema:'nava.visual.storyboard-motion.v1',newAssets:[],scenes:[
  {id:'first',assetMotions:[],actorMotions:[],grips:[]},
  {id:'third',assetMotions:[],actorMotions:[],grips:[]}
 ]};
 assert.throws(()=>M.validateSequence(incomplete,{entities:[],relations:[]},[],[],ids),/همه صحنه‌ها را یک‌جا/);
});
test('out-of-reach grip points are auto-corrected by smoothly moving the asset toward the actor',()=>{
 const egg={id:'egg',name:'تخم‌مرغ',kind:'object',position:{x:650,y:420,width:44,height:54},motion:{keyframes:[{t:0,x:672,y:447,opacity:1,scale:1,rotation:0},{t:1,x:672,y:447,opacity:1,scale:1,rotation:0}]}};
 const actor={actorId:'chef',leftShoulder:{x:420,y:400},rightShoulder:{x:455,y:400},restHands:{leftHand:{x:405,y:470},rightHand:{x:470,y:470}},maxReach:150};
 const raw={schema:'nava.visual.storyboard-motion.v1',scenes:[
  {id:'one',assetMotions:[],actorMotions:[],grips:[{actorId:'chef',hand:'rightHand',assetId:'egg',u:0,v:0,start:.35,end:.75}]}
 ]};
 const compiled=M.validateSequence(raw,{entities:[{id:'egg'}]},[egg],[actor],['one']);
 const moved=compiled.frames[0].entities.find(e=>e.id==='egg');
 assert.ok(moved.motion.keyframes.some(k=>k.x<672),'asset should move toward the actor');
 for(let i=0;i<=24;i++){
  const p=M.gripPoint(moved,raw.scenes[0].grips[0],.35+.4*i/24);
  assert.ok(Math.hypot(p.x-actor.rightShoulder.x,p.y-actor.rightShoulder.y)<=actor.maxReach+1);
 }
});
test('grip paths approach from rest and return after release when no custom hand path is supplied',()=>{
 const worktop={id:'surface',name:'work surface',kind:'object',depth:'front',position:{x:200,y:560,width:500,height:300},visualDescription:'work surface'};
 const tool={id:'tool',name:'hand tool',kind:'object',depth:'front',position:{x:420,y:520,width:80,height:40},supportId:'surface',visualDescription:'tool'};
 const material={id:'material',name:'material',kind:'object',depth:'front',position:{x:530,y:520,width:60,height:40},supportId:'surface',visualDescription:'raw material'};
 const basePlan={entities:[worktop,tool,material],relations:[]};
 const actor={actorId:'human',leftShoulder:{x:420,y:400},rightShoulder:{x:490,y:400},restHands:{leftHand:{x:390,y:480},rightHand:{x:520,y:480}},maxReach:210};
 const ids=['first','second','third'];
 const make=end=>({schema:'nava.visual.storyboard-motion.v1',scenes:[
  {id:'first',assetMotions:[{id:'tool',keyframes:[{t:0,x:460,y:540},{t:1,x:500,y:480}]}],grips:[{actorId:'human',hand:'rightHand',assetId:'tool',u:-.25,v:0,start:.2,end}]},
  {id:'second',assetMotions:[]},{id:'third',assetMotions:[]}
 ]});
 const compiled=M.validateSequence(make(.7),basePlan,[worktop,tool,material],[actor],ids);
 const hand=compiled.frames[0].actorMotions.find(x=>x.actorId==='human').rightHand;
 assert.deepEqual(hand[0],{t:0,x:520,y:480});
 assert.ok(M.sample(hand,.1).x<520&&M.sample(hand,.1).x>hand[1].x,'hand should approach the tool before grip begins');
 assert.deepEqual(hand.at(-1),{x:520,y:480,t:1});
});

test('asset cache retains geometry and grip alignment, but invalidates changed artwork',()=>{
 const original={id:'worktop',kind:'object',name:'worktop',visualDescription:'wood grain',position:{x:10,y:20,width:200,height:100},spatial:{orientation:'horizontal'}};
 assert.equal(M.assetKey(original),M.assetKey({...original,position:{...original.position,x:500,y:500}}));
 assert.notEqual(M.assetKey(original),M.assetKey({...original,visualDescription:'stone surface'}));
 assert.notEqual(M.assetKey(original),M.assetKey({...original,position:{...original.position,height:110}}));
 assert.notEqual(M.assetKey(original),M.assetKey({...original,spatial:{orientation:'vertical'}}));
});
test('atlas isolation accepts solid rectangular assets but rejects pixels outside slots',()=>{
 const pixels=new Uint8ClampedArray(100*100*4);
 const atlas={width:100,height:100,getContext:()=>({getImageData:()=>({data:pixels})})};
 const slots=[{position:{x:10,y:20,width:40,height:30}}];
 for(let y=20;y<50;y++)for(let x=10;x<50;x++)pixels[(y*100+x)*4+3]=255;
 assert.equal(M.validateAtlasIsolation(atlas,slots),true);
 pixels[(20*100+9)*4+3]=255;
 assert.throws(()=>M.validateAtlasIsolation(atlas,slots),/اطلس/);
});


test('both hands can hold the same moving object with one shared correction and synchronized contact paths',()=>{
 const egg={id:'egg',name:'تخم‌مرغ',kind:'object',depth:'front',position:{x:650,y:430,width:100,height:70},visualDescription:'egg',motion:{keyframes:[{t:0,x:700,y:465,opacity:1,scale:1,rotation:-12},{t:1,x:740,y:500,opacity:1,scale:1,rotation:38}]}};
 const rig={actorId:'chef',leftShoulder:{x:420,y:400},rightShoulder:{x:580,y:400},restHands:{leftHand:{x:390,y:470},rightHand:{x:610,y:470}},maxReach:180};
 const raw={schema:'nava.visual.storyboard-motion.v1',scenes:[
  {id:'one',assetMotions:[],actorMotions:[],grips:[
   {actorId:'chef',hand:'leftHand',assetId:'egg',u:-.25,v:0,start:.25,end:.75},
   {actorId:'chef',hand:'rightHand',assetId:'egg',u:.25,v:0,start:.25,end:.75}
  ]}
 ]};
 const result=M.validateSequence(raw,{entities:[]},[egg],[rig],['one']);
 const frame=result.frames[0],moved=frame.entities.find(e=>e.id==='egg');
 for(const g of raw.scenes[0].grips){
  const shoulder=rig[g.hand==='leftHand'?'leftShoulder':'rightShoulder'];
  for(let i=0;i<=48;i++){
   const t=.25+.5*i/48,p=M.gripPoint(moved,g,t);
   assert.ok(Math.hypot(p.x-shoulder.x,p.y-shoulder.y)<=rig.maxReach+1,g.hand+' out of reach at '+t);
  }
  const path=frame.actorMotions.find(x=>x.actorId==='chef')[g.hand];
  for(const t of [.25,.375,.5,.625,.75]){
   const hand=M.sample(path,t),contact=M.gripPoint(moved,g,t);
   assert.ok(Math.hypot(hand.x-contact.x,hand.y-contact.y)<1.5,g.hand+' drifted from contact at '+t);
  }
 }
 assert.ok(moved.motion.keyframes.some(k=>k.x<700),'shared solver should move the egg into both hands reach');
});

test('two-hand grip solver rejects physically impossible simultaneous hand positions without corrupting either hand',()=>{
 const egg={id:'egg',name:'egg',kind:'object',depth:'front',position:{x:450,y:430,width:100,height:70},visualDescription:'egg',motion:{keyframes:[{t:0,x:500,y:465,opacity:1,scale:1,rotation:0}]}};
 const rig={actorId:'chef',leftShoulder:{x:120,y:400},rightShoulder:{x:880,y:400},restHands:{leftHand:{x:100,y:470},rightHand:{x:900,y:470}},maxReach:100};
 const raw={schema:'nava.visual.storyboard-motion.v1',scenes:[
  {id:'one',assetMotions:[],actorMotions:[],grips:[
   {actorId:'chef',hand:'leftHand',assetId:'egg',u:-.25,v:0,start:.2,end:.8},
   {actorId:'chef',hand:'rightHand',assetId:'egg',u:.25,v:0,start:.2,end:.8}
  ]}
 ]};
 assert.throws(()=>M.validateSequence(raw,{entities:[]},[egg],[rig],['one']),/دو دست نمی‌توانند هم‌زمان/);
});


test('grip hand pose wraps the exact transformed contact point and faces the actor',()=>{
 const held={id:'wrench',name:'wrench',kind:'object',position:{x:400,y:420,width:100,height:50},motion:{keyframes:[{t:0,x:450,y:445,opacity:1,scale:1,rotation:0},{t:1,x:500,y:465,opacity:1,scale:1,rotation:90}]}};
 const grip={actorId:'mechanic',hand:'rightHand',assetId:'wrench',u:.5,v:0,start:.2,end:.9};
 const shoulder={x:620,y:430};
 for(const t of [.2,.45,.7,.9]){
  const pose=M.gripHandPose(held,grip,t,shoulder),contact=M.gripPoint(held,grip,t);
  assert.ok(Math.hypot(pose.contact.x-contact.x,pose.contact.y-contact.y)<1e-8);
  assert.ok(Math.abs(Math.hypot(pose.normal.x,pose.normal.y)-1)<1e-8);
  assert.ok(Math.abs(pose.normal.x*pose.tangent.x+pose.normal.y*pose.tangent.y)<1e-8);
  assert.ok(Math.hypot(pose.palm.x-contact.x,pose.palm.y-contact.y)>pose.size*.9);
 }
 const centered=M.gripHandPose(held,{...grip,u:0,v:0},.5,shoulder);
 assert.ok(Number.isFinite(centered.angle),'center contact derives a stable facing direction from the shoulder');
});

test('fixed environment repair keeps a garden stationary and separates any changing material',()=>{
 const story=processFixture();
 story.process.inputs=[{name:'باغچه',state:'بستر خاک آماده',mobility:'fixed',support:null},{name:'نهال',state:'ریشه‌دار',mobility:'movable',support:'باغچه'}];
 story.requiredAssets=[{name:'باغچه'},{name:'نهال'}];
 const guidance=M.processRepairGuidance(story,'تحلیل فرایند: جزء ثابت به عنوان متحرک معرفی شده: باغچه');
 for(const value of ['FIXED_ENVIRONMENT_REPAIR','باغچه','ثابت بودن مکانی','وضعیت دیداری یا محتویات','در changes نگه دار','وضعیت واقعی جدید','محیط ثابت'])assert.ok(guidance.includes(value),value);
});
test('creation-stage repair names the exact scene and requires the new product in changes and visible end state',()=>{
 const story=processFixture();
 story.process.created=[{name:'نیمرو',scene:'two'}];
 const error='تحلیل فرایند: پیدایش نیمرو در مرحله خودش ثبت نشده است.';
 assert.throws(()=>M.validateProcess(story),/پیدایش نیمرو در مرحله خودش ثبت نشده است/);
 const guidance=M.processRepairGuidance(story,error);
 for(const value of ['CREATED_ASSET_STAGE_REPAIR','نیمرو','شناسه دقیق صحنه پیدایش','two','id="two"','changes همان مرحله','end همان مرحله','visible:true','process.created','outputs'])assert.ok(guidance.includes(value),value);
 story.process.steps[1].changes.push('نیمرو');
 story.process.steps[1].end.push({name:'نیمرو',state:'نیمروی آماده',visible:true,support:'bench'});
 assert.doesNotThrow(()=>M.validateProcess(story));
});
test('invalid process supports report the exact rejected name and retry with the only canonical support entities',()=>{
 const story=processFixture();
 story.process.inputs[0].support='سطح اجاق';
 assert.throws(()=>M.validateProcess(story),error=>error.message.includes('سطح اجاق')&&error.message.includes('piece')&&error.message.includes('bench'));
 const guidance=M.processRepairGuidance(story,'تکیه‌گاه نامعتبر برای piece: سطح اجاق');
 assert.ok(guidance.includes('"piece","bench"'));
 assert.ok(guidance.includes('دقیقاً با یکی از نام‌های مجاز'));
 assert.ok(guidance.includes('شیء والد'));
 assert.ok(guidance.includes('requiredAssets و process.inputs'));
});

test('storyboard extraction accepts a complete schema-less plan inside deeply nested gateway wrappers',()=>{
 const story={title:'آشپز نیمرو می‌پزد',continuity:'SUBJECT_BIBLE chef; ENVIRONMENT_BIBLE kitchen; VISUAL_STYLE warm illustration',requiredAssets:[{name:'اجاق',kind:'surface',reason:'پخت'}],process:{goal:'پخت نیمرو'},scenes:[
  {id:'one',title:'آماده‌سازی',action:'تخم‌مرغ را آماده می‌کند',visualPrompt:'آشپز در آشپزخانه تخم‌مرغ را آماده می‌کند؛ نور گرم و نمای سه‌ربع.'},
  {id:'two',title:'پخت',action:'تخم‌مرغ را در ماهیتابه می‌پزد',visualPrompt:'آشپز تخم‌مرغ را در ماهیتابه روی اجاق می‌پزد؛ محیط ثابت و نور گرم.'}
 ]};
 let wrapped=story;
 for(let i=0;i<18;i++)wrapped={payload:wrapped};
 const extracted=brain.extractStoryboard(wrapped);
 assert.ok(extracted);
 assert.equal(extracted.schema,'nava.visual.storyboard.v1');
 assert.equal(extracted.scenes.length,2);
 assert.equal(extracted.process.goal,'پخت نیمرو');
});
test('storyboard extraction rejects unrelated objects that merely contain a scenes array',()=>{
 assert.equal(brain.extractStoryboard({title:'not a storyboard',scenes:[{id:'1'},{id:'2'}]}),null);
});

test('final changed output missing from final step is deterministically restored from the declared output contract',()=>{
 const story=processFixture();
 story.process.steps[1].end=[];
 assert.throws(()=>M.validateProcess(story),/وضعیت پایان جزء تغییریافته مشخص نیست: piece/);
 assert.deepEqual(M.repairMissingFinalOutputEnds(story),['piece']);
 assert.deepEqual(story.process.steps[1].end,[{name:'piece',state:'finished',visible:true,support:'bench'}]);
 assert.doesNotThrow(()=>M.validateProcess(story));
});
test('final output repair does not invent an end state when the output is not changed in the final step',()=>{
 const story=processFixture();
 story.process.steps[1].changes=[];
 story.process.steps[1].end=[];
 assert.deepEqual(M.repairMissingFinalOutputEnds(story),[]);
 assert.deepEqual(story.process.steps[1].end,[]);
});
test('missing changed-asset end repair targets the exact changed item and its scene without rewriting other stages',()=>{
 const story=processFixture();
 story.scenes[0].title='آماده‌سازی';story.scenes[0].action='تخم‌مرغ برداشته می‌شود';
 story.scenes[1].title='پخت';story.scenes[1].action='تخم‌مرغ در ماهیتابه پخته می‌شود';
 story.requiredAssets=[{name:'تخم‌مرغ'},{name:'ماهیتابه'}];
 story.process.inputs=[
  {name:'تخم‌مرغ',state:'خام و سالم',mobility:'movable',support:'ماهیتابه'},
  {name:'ماهیتابه',state:'روی اجاق ثابت',mobility:'fixed',support:null}
 ];
 story.process.steps=[
  {id:'one',uses:['تخم‌مرغ','ماهیتابه'],changes:[],end:[]},
  {id:'two',uses:['تخم‌مرغ','ماهیتابه'],changes:['تخم‌مرغ'],end:[]}
 ];
 story.process.outputs=[{name:'تخم‌مرغ',state:'نیمروی پخته',visible:true,support:'ماهیتابه'}];
 const error='تحلیل فرایند: وضعیت پایان جزء تغییریافته مشخص نیست: تخم‌مرغ';
 assert.throws(()=>M.validateProcess(story),/وضعیت پایان جزء تغییریافته مشخص نیست: تخم‌مرغ/);
 const guidance=M.processRepairGuidance(story,error);
 for(const value of [
  'MISSING_CHANGED_ASSET_END_REPAIR',
  'جزء دقیقاً مورد خطا: تخم‌مرغ',
  'شناسه دقیق scene و process.steps: two',
  'name="تخم‌مرغ"',
  'وضعیت واقعی و قابل مشاهده همین جزء',
  'visible',
  'support',
  'وضعیت مرحله بعد',
  'requiredAssets',
  'ساختار اجباری رکورد در end همان مرحله',
  'شرح غیرخالی وضعیت واقعی در پایان همین مرحله',
  'نام دقیق یکی از actors یا inputs یا null'
 ])assert.ok(guidance.includes(value),value);
 assert.ok(!guidance.includes('شناسه دقیق scene و process.steps: one'));
 story.process.steps[1].end.push({name:'تخم‌مرغ',state:'نیمروی پخته',visible:true,support:'ماهیتابه'});
 assert.doesNotThrow(()=>M.validateProcess(story));
});
