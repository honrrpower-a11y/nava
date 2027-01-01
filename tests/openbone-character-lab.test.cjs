const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'..','openbone-character-lab.html'),'utf8');
function loadMotionBuilder(){
 const start=html.indexOf('function addGeneratedMotion(store,doc,plan,selectedPartsInput=[]){');
 const end=html.indexOf('async function buildRig(){',start);
 assert.ok(start>=0&&end>start,'motion builder must exist before buildRig');
 return new Function('store','doc','plan','selectedParts',html.slice(start,end)+';return addGeneratedMotion(store,doc,plan,selectedParts);');
}
function fakeStore(){const calls=[];return {calls,apply:(op,args)=>{calls.push({op,args});return {};}};}
test('IK walk drives two independent ankle targets in opposite phases',()=>{
 const store=fakeStore();
 const bones=[
  {id:'root-id',name:'root',y:0},{id:'torso-id',name:'torso',rotation:0},
  {id:'upper-left-id',name:'upper_arm_l',rotation:0},{id:'upper-right-id',name:'upper_arm_r',rotation:0},
  {id:'thigh-left-id',name:'thigh_l',rotation:0},{id:'thigh-right-id',name:'thigh_r',rotation:0},
  {id:'shin-left-id',name:'shin_l',rotation:0},{id:'shin-right-id',name:'shin_r',rotation:0},
  {id:'target-left-id',name:'foot_target_left',x:-20,y:-400},{id:'target-right-id',name:'foot_target_right',x:20,y:-400}
 ];
 const plan={parts:[
  {label:'thigh',side:'left',bone:'thigh_l'},{label:'thigh',side:'right',bone:'thigh_r'},
  {label:'upper_arm',side:'left',bone:'upper_arm_l'},{label:'upper_arm',side:'right',bone:'upper_arm_r'}
 ],ik:[{bones:['thigh_l','shin_l'],target:'foot_target_left'},{bones:['thigh_r','shin_r'],target:'foot_target_right'}],
 bones:[{name:'foot_target_left',ikTarget:true,x:-20,y:-400},{name:'foot_target_right',ikTarget:true,x:20,y:-400}]};
 const result=loadMotionBuilder()(store,{skeleton:{bones},height:1500},plan);
 assert.equal(result.ikTargets,2);assert.equal(result.fkLegs,0);
 const walk=store.calls.filter(x=>x.op==='setKeys'&&x.args.animation==='walk');
 const lx=walk.find(x=>x.args.id==='target-left-id'&&x.args.property==='x');
 const rx=walk.find(x=>x.args.id==='target-right-id'&&x.args.property==='x');
 const ly=walk.find(x=>x.args.id==='target-left-id'&&x.args.property==='y');
 const ry=walk.find(x=>x.args.id==='target-right-id'&&x.args.property==='y');
 assert.ok(lx&&rx&&ly&&ry);
 assert.ok(Math.min(...lx.args.keys.map(k=>k.value)) < -40 && Math.max(...lx.args.keys.map(k=>k.value)) > 0,'left foot must swing forward and backward like the official Walker sample');
 assert.ok(Math.min(...rx.args.keys.map(k=>k.value)) < 0 && Math.max(...rx.args.keys.map(k=>k.value)) > 40,'right foot must swing in the opposite phase');
 assert.notDeepEqual(ly.args.keys.map(k=>k.value),ry.args.keys.map(k=>k.value),'feet must lift in alternating swing phases');
 assert.ok(walk.some(x=>x.args.id==='upper-left-id'&&x.args.property==='rotation'));
 assert.ok(walk.every(x=>x.args.keys.every(k=>k.curve==='easeInOut')));
});
test('FK fallback animates both thigh and shin chains when AutoRig has no IK',()=>{
 const store=fakeStore();
 const bones=[
  {id:'root-id',name:'root',y:0},{id:'thigh-left-id',name:'thigh_left',rotation:0},
  {id:'shin-left-id',name:'shin_left',rotation:0},{id:'thigh-right-id',name:'thigh_right',rotation:0},
  {id:'shin-right-id',name:'shin_right',rotation:0}
 ];
 const plan={parts:[
  {label:'thigh',side:'left',bone:'thigh_left'},{label:'shin',side:'left',bone:'shin_left'},
  {label:'thigh',side:'right',bone:'thigh_right'},{label:'shin',side:'right',bone:'shin_right'}
 ],ik:[],bones:[]};
 const result=loadMotionBuilder()(store,{skeleton:{bones},height:1500},plan);
 assert.equal(result.ikTargets,0);assert.equal(result.fkLegs,2);
 const walk=store.calls.filter(x=>x.op==='setKeys'&&x.args.animation==='walk');
 for(const id of ['thigh-left-id','shin-left-id','thigh-right-id','shin-right-id'])
  assert.ok(walk.some(x=>x.args.id===id&&x.args.property==='rotation'),id+' must move in FK');
 const jump=store.calls.filter(x=>x.op==='setKeys'&&x.args.animation==='jump');
 assert.ok(jump.some(x=>x.args.id==='root-id'&&x.args.property==='y'));
 assert.ok(jump.some(x=>x.args.id==='thigh-left-id'&&x.args.property==='rotation'));
});
test('single-layer legs still produce FK motion instead of aborting rig creation',()=>{
 const store=fakeStore();
 const bones=[{id:'root-id',name:'root',y:0},{id:'left-leg-id',name:'thigh_left',rotation:0},{id:'right-leg-id',name:'thigh_right',rotation:0}];
 const plan={parts:[{label:'thigh',side:'left',bone:'thigh_left'},{label:'thigh',side:'right',bone:'thigh_right'}],ik:[],bones:[]};
 const result=loadMotionBuilder()(store,{skeleton:{bones},height:1500},plan);
 assert.equal(result.fkLegs,2);
 assert.ok(store.calls.some(x=>x.op==='setKeys'&&x.args.animation==='walk'&&x.args.id==='left-leg-id'));
 assert.ok(store.calls.some(x=>x.op==='setKeys'&&x.args.animation==='jump'&&x.args.id==='right-leg-id'));
});
test('jump lifts the whole rig through its root bone',()=>{
 const store=fakeStore();
 const bones=[{id:'root-id',name:'root',y:0},{id:'left-leg-id',name:'thigh_left',rotation:0},{id:'right-leg-id',name:'thigh_right',rotation:0}];
 const plan={parts:[{label:'thigh',side:'left',bone:'thigh_left'},{label:'thigh',side:'right',bone:'thigh_right'}],ik:[],bones:[]};
 loadMotionBuilder()(store,{skeleton:{bones},height:1500},plan);
 const root=store.calls.find(x=>x.op==='setKeys'&&x.args.animation==='jump'&&x.args.id==='root-id'&&x.args.property==='y');
 assert.ok(root);assert.ok(Math.max(...root.args.keys.map(k=>k.value))>70);
});
test('Walker gait is driven directly without fetching the QuickJS WASM sandbox',()=>{
 assert.ok(html.includes("scripts:'none'"),'the preview must not require the external QuickJS WASM sandbox');
 assert.ok(html.includes("name:'ease-speed'")===false,'the official sample is loaded without replacing its scripts');
 assert.ok(html.includes("player.setInput('speed',value)"),'speed slider must drive the official blend input directly');
 assert.ok(html.includes("player.setInput('speed',value)"),'walk button must drive the official blend input directly');
 assert.ok(html.includes("player.setInput('speed',0)"),'idle control must reset the official blend input');
 assert.ok(html.includes("player.stateMachine.getInput?.('speed')"),'turning must preserve the current gait speed');
 assert.ok(html.includes("player.fire('jump')"),'the official jump trigger must remain unchanged');
});

test('generated rig validates before playback and keeps walk/jump controls',()=>{
 assert.ok(html.includes("player.playAnimation('stand',true)"));
 assert.ok(html.includes("player.playAnimation(walking?'walk':'stand',true)"));
 assert.ok(html.includes("player.playAnimation('jump',false)"));
 assert.ok(html.includes('core.validate(store.doc)'));
 assert.ok(html.includes('generatedAnimationsReady=true'));
});
test('buildRig passes the validated AutoRig plan to the motion builder',()=>{
 const build=html.slice(html.indexOf('async function buildRig(){'),html.indexOf("$('rigBtn').addEventListener",html.indexOf('async function buildRig(){')));
 assert.ok(build.includes('planAutoRig(store.doc,{masks,ik:true,details:\'share\'}'));
 assert.ok(build.includes('addGeneratedMotion(store,store.doc,plan,selectedParts)'));
});

test('official Walker can face left or right without mirroring its environment and preserves gait inputs',()=>{
 assert.ok(html.includes('id="faceLeftBtn"')&&html.includes('id="faceRightBtn"'),'both facing controls must exist');
 assert.ok(html.includes("doc.skeleton?.bones?.find(b=>b.name==='hip')"),'only the character hip subtree should be mirrored');
 assert.ok(html.includes('hip.scaleX=facingScale'),'left/right facing must mirror the character root bone');
 assert.ok(html.includes("const footNames=['back-foot','front-foot']"),'both root-level foot bones must be mirrored with the body');
 assert.ok(html.includes('foot.x=Math.abs(Number(foot.x)||0)*facingScale'),'root-level foot anchors must swap sides when facing changes');
 assert.ok(html.includes('foot.scaleX=facingScale'),'shoe artwork must face the same direction as the body');
 assert.ok(html.includes("constraint.bendPositive=direction==='left'?!constraint.bendPositive"),'left-facing IK chains must reverse bend direction so knees do not fold backward');
 assert.ok(html.includes("['x','rotation'].includes(timeline.property)"),'left-facing shoe animation must mirror horizontal travel and foot rotation');
 assert.ok(html.includes('key.value=-Number(key.value||0)'), 'left-facing foot keyframes must reverse their horizontal direction and rotation');
 assert.ok(html.includes('walkerDoc.skeleton.ik.find(x=>x.id===constraint.id)?.bendPositive'), 'right-facing IK bend direction must restore the official sample baseline');
 assert.ok(html.includes("player.stateMachine.getInput?.('speed')"),'facing changes must preserve the current gait speed');
 assert.ok(html.includes("player.setInput('speed',wasSpeed)"),'facing changes must preserve gait speed');
 assert.ok(html.includes("walkerDoc=doc"),'the official source document must remain the immutable basis for both directions');
});

test('Walker facing buttons become enabled when the official state machine is ready',()=>{
 assert.ok(html.includes("if(stateMachine){$('faceLeftBtn').disabled=false;$('faceRightBtn').disabled=false;"),'facing controls must be enabled for the official Walker state machine');
});

test('generated rigs include run, sit and stand motion clips with UI controls',()=>{
 assert.ok(html.includes("make('run')"),'run clip must be generated');
 assert.ok(html.includes("make('sit')"),'sit clip must be generated');
 assert.ok(html.includes("make('stand')"),'stand clip must be generated');
 assert.ok(html.includes("playWalkerClip('run',true)"),'run control must play the isolated run clip');
 assert.ok(html.includes("playWalkerClip('sit',false)"),'sit control must play the isolated sit transition');
 assert.ok(html.includes("playWalkerClip('stand',false)"),'stand control must play the isolated stand transition');
 for(const id of ['runBtn','sitBtn','standBtn'])assert.ok(html.includes('id="'+id+'"'),'missing '+id+' control');
 assert.ok(html.includes("clips:['idle','stand','walk','run','sit','jump']"),'motion report must list every generated clip');
});

test('official Walker receives real run, sit and stand animation clips before preview',()=>{
 assert.ok(html.includes('function addWalkerExtraClips(source)'),'official Walker must get extra clips');
 assert.ok(html.includes("const doc=addWalkerExtraClips(await fetchWalkerSample());"),'extra clips must be added to the default sample');
 for(const clip of ['run','sit','stand'])assert.ok(html.includes("createAnimation',{name,duration:name==='run'?0.56:name==='sit'?1.1:0.85}")&&html.includes("playWalkerClip('"+clip+"'"),clip+' must be generated and callable');
 assert.ok(html.includes("if(generatedAnimationsReady||stateMachine||clipMode)"),'default Walker clips and generated rigs must enable their matching motion controls');
 assert.ok(html.includes("$('runBtn').addEventListener('click',()=>playWalkerClip('run',true)"),'run must use the isolated clip player without requiring custom PNG rig creation');
 const runStart=html.indexOf("function addWalkerExtraClips(source){");
 const runEnd=html.indexOf("async function loadSample(){",runStart);
 const runCode=html.slice(runStart,runEnd);
 assert.ok(runCode.includes("gait(backThigh,62,1);gait(frontThigh,62,-1);"),'Walker run must use a wide alternating thigh stride');
 assert.ok(runCode.includes("gait(backShin,42,1);gait(frontShin,42,-1);"),'Walker run must drive both shins with a wide alternating bend');
 assert.ok(runCode.includes("footRun(backFoot,1);footRun(frontFoot,-1);"),'both root-level shoes must travel and lift in alternating phases');
 assert.ok(runCode.includes("gait(backArm,34,-1);gait(frontArm,34,1);"),'arms must move opposite to the same-side legs for natural coordination');
 assert.ok(runCode.includes("const swing=phase>0?[[0,0,0,0],[.14,22,0,10],[.28,0,0,20],[.42,-22,0,10],[.56,0,0,0]]"),'feet must have a wider, faster swing and visible lift');

 assert.ok(html.includes("$('sitBtn').addEventListener('click',()=>playWalkerClip('sit',false)"),'sit must be available on the official Walker without custom PNG rig creation');
 assert.ok(html.includes("$('standBtn').addEventListener('click',()=>playWalkerClip('stand',false)"),'stand must be available on the official Walker without custom PNG rig creation');
});

test('Walker run preview disables IK override so leg rotations stay in cadence with arm rotations',()=>{
 const start=html.indexOf('async function playWalkerClip(name,loop){');
 const end=html.indexOf('async function applyWalkerFacing',start);
 const code=html.slice(start,end);
 assert.ok(code.includes("if(name==='run')doc.skeleton.ik=[]"),'run must remove the IK solver that overrides thigh/shin animation');
 assert.ok(code.includes("player.playAnimation(name,loop)"),'the synchronized run clip must still play normally');
 const runStart=html.indexOf("function addWalkerExtraClips(source){");
 const runEnd=html.indexOf("async function loadSample(){",runStart);
 const run=html.slice(runStart,runEnd);
 assert.ok(run.includes("gait(backThigh,62,1);gait(frontThigh,62,-1);"));
 assert.ok(run.includes("gait(backArm,34,-1);gait(frontArm,34,1);"));
 assert.ok(run.includes("gait(backShin,42,1);gait(frontShin,42,-1);"));
 assert.ok(run.includes("footRun(backFoot,1);footRun(frontFoot,-1);"));
});
test('OpenBone startup reports bounded CDN and sample-fetch failures instead of hanging forever',()=>{
 assert.ok(html.includes('async function withStartupTimeout('),'runtime imports must have a startup timeout');
 assert.ok(html.includes("'بارگذاری کتابخانه Player'"),'Player CDN failure must identify the blocked dependency');
 assert.ok(html.includes("'بارگذاری هسته OpenBone'"),'core CDN failure must identify the blocked dependency');
 assert.ok(html.includes('async function fetchWalkerSample()'),'Walker sample fetch must be isolated');
 assert.ok(html.includes('۲۰ ثانیه طول کشید'),'sample fetch must have a bounded timeout');
 assert.ok(html.includes('async function startOpenBone()'),'startup must surface an actionable error');
 assert.ok(html.includes('startOpenBone();'),'startup must run through the guarded initializer');
});

test('OpenBone bootstrap parses as a classic script and is not blocked by module-script loading',()=>{
 const start=html.lastIndexOf('<script>');
 const end=html.indexOf('</script>',start);
 assert.ok(start>=0&&end>start,'classic bootstrap script must exist');
 assert.ok(!html.includes('<script type="module">'),'startup must not depend on module-script execution');
 try{new vm.Script(html.slice(start+'<script>'.length,end));}catch(error){console.error('OPENBONE PARSE ERROR',error.stack);throw error;}
});
