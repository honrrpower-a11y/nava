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
 return {requiredAssets:[{name:'piece',kind:'material',reason:'input material'},{name:'bench',kind:'surface',reason:'supports the work'}],scenes:[{id:'one',action:'prepare'},{id:'two',action:'finish'}],process:{
  goal:'turn material into a visible finished object',actors:[],inputs:[{name:'piece',state:'raw',mobility:'movable',support:'bench'},{name:'bench',state:'stationary',mobility:'fixed',support:null}],created:[],
  steps:[{id:'one',uses:['piece','bench'],changes:[],end:[]},{id:'two',uses:['piece','bench'],changes:['piece'],end:[end]}],outputs:[end]
 }};
}
test('storyboard validates exact scene/step order, inventory equality, explicit output and every process reference',()=>{
 const story=processFixture();assert.equal(M.validateProcess(story),story.process);
 const noSteps=structuredClone(story);noSteps.process.steps=[];
 assert.throws(()=>M.validateProcess(noSteps),/تطابق scenes و process.steps/);
 const malformedMotion=structuredClone(story);malformedMotion.process.steps[1].changes=['unknown'];malformedMotion.process.steps[1].end=[];
 assert.throws(()=>M.validateProcess(malformedMotion),/changes مرحله/);
 const absent=structuredClone(story);absent.requiredAssets.pop();assert.throws(()=>M.validateProcess(absent),/requiredAssets/);
 const noResult=structuredClone(story);noResult.process.outputs=[];assert.throws(()=>M.validateProcess(noResult),/ساختار process/);
 const hidden=structuredClone(story);hidden.process.outputs[0].visible=false;assert.throws(()=>M.validateProcess(hidden),/visible:true/);
 const badSupport=structuredClone(story);badSupport.process.outputs[0].support='unknown';assert.throws(()=>M.validateProcess(badSupport),/support به actor یا input/);
 const badUses=structuredClone(story);badUses.process.steps[1].uses=['ghost'];assert.throws(()=>M.validateProcess(badUses),/uses مرحله/);
 const changeNotUsed=structuredClone(story);changeNotUsed.process.steps[1].uses=['bench'];assert.throws(()=>M.validateProcess(changeNotUsed),/باید در uses/);
 const sceneMismatch=structuredClone(story);sceneMismatch.process.steps[1].id='other';assert.throws(()=>M.validateProcess(sceneMismatch),/تطابق scenes و process.steps/);
 const handSupport=structuredClone(story);handSupport.process.inputs[0].support='دست آشپز';assert.throws(()=>M.validateProcess(handSupport),/عضو بدن نمی‌تواند support/);
 const cycle=structuredClone(story);cycle.process.inputs[1].support='piece';assert.throws(()=>M.validateProcess(cycle),/چرخه/);
});
test('base layout still binds every required input to a real spatial entity and support',()=>{
 const story=processFixture();
 const bench={id:'bench',name:'bench',kind:'object',position:{x:200,y:500,width:600,height:300},depth:'front',visualDescription:'work surface'};
 const piece={id:'piece',name:'piece',kind:'object',position:{x:420,y:470,width:100,height:100},depth:'middle',supportId:'bench',visualDescription:'raw object'};
 const plan={entities:[bench,piece]};
 assert.doesNotThrow(()=>M.bindProcessBase(story,plan,plan.entities));
 assert.throws(()=>M.bindProcessBase(story,{entities:[bench]},[bench]),/نقشه پایه/);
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

test('simple storyboard motion accepts basic keyframes when no actor movement is declared',()=>{
 const egg={id:'egg',name:'egg',kind:'object',position:{x:400,y:400,width:80,height:60},visualDescription:'egg'};
 const raw={schema:'nava.visual.storyboard-motion.v1',newAssets:[],scenes:[
  {id:'one',assetMotions:[{id:'egg',keyframes:[{t:0,x:440,y:430},{t:1,x:520,y:430}]}]}
 ]};
 const result=M.validateSequence(raw,{entities:[egg]},[egg],[],['one']);
 const moved=result.frames[0].entities.find(e=>e.id==='egg');
 assert.equal(M.sample(moved.motion.keyframes,1).x,520);
 assert.deepEqual(result.frames[0].actorMotions,[]);
 assert.deepEqual(result.frames[0].grips,[]);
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
 assert.throws(()=>M.validateSequence(incomplete,{entities:[],relations:[]},[],[],ids),/کامل نیست/);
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
 assert.doesNotThrow(()=>M.validateProcess(story),'creation-stage motion details are advisory, not a blocking contract');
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
 assert.ok(guidance.includes('support غیر null باید دقیقاً نام یک input یا actor باشد'));
 assert.ok(guidance.includes('دست آشپز'));
 assert.ok(guidance.includes('نام سطح کاری'));
 assert.ok(guidance.includes('نام سطح کاری'));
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
test('storyboard extraction normalizes explicit scene-list aliases and nested text envelopes',()=>{
 const source={title:'آشپز نیمرو می‌پزد',continuity:'SUBJECT_BIBLE chef; ENVIRONMENT_BIBLE kitchen; VISUAL_STYLE warm',requiredAssets:[],sceneList:[
  {id:'break',title:'شکستن',action:'تخم مرغ را می‌شکند',visualPrompt:'chef breaks egg'},
  {id:'cook',title:'پخت',action:'نیمرو را می‌پزد',visualPrompt:'chef cooks egg'}
 ]};
 const wrapped={success:true,reply:[{type:'text',text:JSON.stringify(source)}]};
 const extracted=brain.extractStoryboard(wrapped);
 assert.ok(extracted);assert.equal(extracted.scenes.length,2);assert.equal(extracted.scenes[0].id,'break');
});
test('storyboard extraction rejects unrelated objects that merely contain a scenes array',()=>{
 assert.equal(brain.extractStoryboard({title:'not a storyboard',scenes:[{id:'1'},{id:'2'}]}),null);
});

test('auto-fix never fabricates a final end record from outputs',()=>{
 const story=processFixture();
 story.process.steps[1].end=[];
 const before=structuredClone(story);
 assert.deepEqual(M.repairMissingFinalOutputEnds(story),[]);
 assert.deepEqual(story, before);
 assert.throws(()=>M.validateProcess(story),/وضعیت پایان جزء تغییرکرده/);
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
 story.requiredAssets=[{name:'تخم‌مرغ',kind:'ingredient',reason:'ماده اولیه'},{name:'ماهیتابه',kind:'cookware',reason:'ظرف پخت'}];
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
 assert.throws(()=>M.validateProcess(story),/وضعیت پایان جزء تغییرکرده/);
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

function friedEggFixture(){
 const asset=(name,kind,reason)=>({name,kind,reason});
 const input=(name,state,mobility,support)=>({name,state,mobility,support});
 const end=(name,state,support)=>({name,state,visible:true,support});
 const chef='آشپز',egg='تخم‌مرغ',worktop='سطح کاری',stove='اجاق',pan='ماهیتابه',plate='بشقاب',spatula='کاردک';
 const names=[egg,worktop,stove,pan,plate,spatula];
 return {
  schema:'nava.visual.storyboard.v1',title:'آشپز نیمرو می‌پزد',continuity:'SUBJECT_BIBLE: آشپز. ENVIRONMENT_BIBLE: آشپزخانه و سطح کاری. VISUAL_STYLE: واقع‌گرا.',
  requiredAssets:[
   asset(egg,'ingredient','ماده اولیه‌ای که شکسته و پخته می‌شود'),
   asset(worktop,'surface','سطح واقعی آماده‌سازی و محل قرارگیری بشقاب'),
   asset(stove,'appliance','منبع حرارت و تکیه‌گاه ماهیتابه'),
   asset(pan,'cookware','ظرف واقعی شکستن و پخت تخم‌مرغ'),
   asset(plate,'tableware','ظرف سرو نهایی'),
   asset(spatula,'utensil','ابزار انتقال نیمرو')
  ],
  scenes:[
   {id:'break',title:'شکستن تخم‌مرغ',action:'آشپز تخم‌مرغ را در ماهیتابه روی اجاق می‌شکند.',visualPrompt:'آشپز کنار اجاق، تخم‌مرغ و ماهیتابه روی اجاق.'},
   {id:'cook',title:'پخت نیمرو',action:'آشپز تخم‌مرغ را در ماهیتابه می‌پزد.',visualPrompt:'تخم‌مرغ در ماهیتابه روی اجاق در حال پخت.'},
   {id:'serve',title:'سرو نیمرو',action:'آشپز نیمرو را با کاردک در بشقاب روی سطح کاری می‌گذارد.',visualPrompt:'نیمرو در بشقاب روی سطح کاری.'}
  ],
  process:{
   goal:'شکستن، پختن و سرو نیمرو',actors:[chef],
   inputs:[
    input(egg,'خام و سالم','movable',worktop),
    input(worktop,'تمیز و ثابت','fixed',null),
    input(stove,'خاموش و ثابت','fixed',null),
    input(pan,'خالی روی اجاق','fixed',stove),
    input(plate,'خالی روی سطح کاری','fixed',worktop),
    input(spatula,'تمیز روی سطح کاری','movable',worktop)
   ],
   created:[],
   steps:[
    {id:'break',uses:[chef,egg,pan,stove],changes:[egg,pan],end:[end(egg,'شکسته و خام در ماهیتابه',pan),end(pan,'حاوی تخم‌مرغ خام',stove)]},
    {id:'cook',uses:[chef,egg,pan,stove],changes:[egg],end:[end(egg,'نیمروی پخته در ماهیتابه',pan)]},
    {id:'serve',uses:[chef,egg,pan,spatula,plate],changes:[egg,pan,plate],end:[end(egg,'نیمروی آماده در بشقاب',plate),end(pan,'خالی روی اجاق',stove),end(plate,'حاوی نیمرو روی سطح کاری',worktop)]}
   ],
   outputs:[end(egg,'نیمروی آماده در بشقاب',plate)]
  }
 };
}
test('comprehensive fried-egg storyboard satisfies the full actor, inventory, support, scene, end and output contract',()=>{
 const story=friedEggFixture();
 assert.equal(M.validateProcess(story),story.process);
 assert.equal(story.requiredAssets.length,6);
 assert.deepEqual(story.process.steps.map(s=>s.id),story.scenes.map(s=>s.id));
 assert.equal(story.process.actors.length,1);
 assert.ok(!story.requiredAssets.some(a=>a.name==='آشپز'));
 assert.ok(!story.process.inputs.some(a=>a.name==='آشپز'));
});
test('base binding requires actor entities to be human or animal and keeps actors out of sprite inventory',()=>{
 const story=friedEggFixture();
 const actor={id:'chef',name:'آشپز',kind:'person',position:{x:350,y:80,width:300,height:820},visualDescription:'chef'};
 const entities=story.process.inputs.map((item,i)=>({id:'i'+i,name:item.name,kind:'object',position:{x:100+i*10,y:500,width:100,height:100},visualDescription:item.name,supportId:item.support?({ 'سطح کاری':'i1','اجاق':'i2'}[item.support]||null):null}));
 const plan={entities:[actor,...entities]};
 assert.doesNotThrow(()=>M.bindProcessBase(story,plan,entities));
 const wrong={...plan,entities:[{...actor,kind:'object'},...entities]};
 assert.throws(()=>M.bindProcessBase(story,wrong,entities),/انسان\/حیوان/);
});

test('storyboard motion preserves actor hand paths and synchronizes a held tool to its grip point',()=>{
 const actor={actorId:'chef',leftShoulder:{x:350,y:300},rightShoulder:{x:500,y:300},restHands:{leftHand:{x:330,y:450},rightHand:{x:520,y:450}},maxReach:300};
 const pan={id:'pan',name:'pan',kind:'object',position:{x:400,y:400,width:160,height:80},visualDescription:'frying pan'};
 const raw={schema:'nava.visual.storyboard-motion.v1',newAssets:[],scenes:[{id:'cook',assetMotions:[{id:'pan',keyframes:[{t:0,x:480,y:440},{t:1,x:500,y:430}]}],actorMotions:[{actorId:'chef',rightHand:[{t:0,x:520,y:450},{t:0.2,x:500,y:420},{t:1,x:520,y:450}]}],grips:[{actorId:'chef',hand:'rightHand',assetId:'pan',u:0.2,v:0,start:0.2,end:0.8}]}]};
 const result=M.validateSequence(raw,{entities:[pan]},[pan],[actor],['cook']);
 assert.equal(result.frames[0].actorMotions[0].rightHand.length,3);
 assert.equal(result.frames[0].grips[0].assetId,'pan');
 const moved=result.frames[0].entities[0];
 const contact=M.gripPoint(moved,result.frames[0].grips[0],0.5);
 assert.deepEqual(contact,{x:522,y:435});
});

