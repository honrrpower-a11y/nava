const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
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
test('official Walker sample exposes continuous blend control without changing its rig or jump',()=>{
 assert.ok(html.includes('id="walkerSpeed" type="range" min="0" max="1" step="0.05"'),'Walker needs a continuous 0–1 blend control');
 assert.ok(html.includes("player.setInput('speedTarget',value)"),'slider must drive the smoothed target for the official numeric blend-tree input');
 assert.ok(html.includes("player.setInput('walk',value>0)"),'walk boolean must remain in sync with the slider');
 assert.ok(html.includes("script.name==='ease-speed'"),'the sample easing script must be replaced to avoid competing writes');
 assert.ok(html.includes("name:'speedTarget',type:'number',default:0"),'the Walker needs an independent target speed input');
 assert.ok(html.includes("name:'nava-smooth-speed'"),'the Walker needs a dedicated smooth speed controller');
 assert.ok(html.includes('1 - Math.exp(-Math.max(0, dt) * 9)'),'speed transitions must be frame-rate independent and eased');
 assert.ok(html.includes("player.fire('jump')"),'the official jump trigger must remain unchanged');
 assert.ok(html.includes("player.setInput('speedTarget',0)"),'idle control must smoothly reset the blend target');
});
test('generated rig validates before playback and keeps walk/jump controls',()=>{
 assert.ok(html.includes("player.playAnimation('idle',true)"));
 assert.ok(html.includes("player.playAnimation(walking?'walk':'idle',true)"));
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
 assert.ok(html.includes("player.stateMachine.getInput?.('speedTarget')"),'facing changes must preserve the current target blend speed');
 assert.ok(html.includes("player.setInput('walk',wasWalking)"),'facing changes must preserve the walk state');
 assert.ok(html.includes("walkerDoc=doc"),'the official source document must remain the immutable basis for both directions');
});

test('Walker facing buttons become enabled when the official state machine is ready',()=>{
 assert.ok(html.includes("if(stateMachine){$('faceLeftBtn').disabled=false;$('faceRightBtn').disabled=false;"),'facing controls must be enabled for the official Walker state machine');
});
