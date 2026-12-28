const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','openbone-character-lab.html'),'utf8');
function loadMotionBuilder(){
 const start=html.indexOf('function addGeneratedMotion(store,doc,plan){');
 const end=html.indexOf('async function buildRig(){',start);
 assert.ok(start>=0&&end>start,'IK motion builder must exist before buildRig');
 return new Function('store','doc','plan',html.slice(start,end)+';return addGeneratedMotion(store,doc,plan);');
}
test('OpenBone gait animates opposite IK foot targets instead of rotating disconnected leg artwork',()=>{
 const calls=[];
 const store={apply:(op,args)=>{calls.push({op,args});return {};}};
 const bones=[
  {id:'root-id',name:'root',y:0},
  {id:'torso-id',name:'torso',rotation:0},
  {id:'head-id',name:'head',rotation:0},
  {id:'upper-left-id',name:'upper_arm_l',rotation:0},
  {id:'fore-left-id',name:'forearm_l',rotation:0},
  {id:'upper-right-id',name:'upper_arm_r',rotation:0},
  {id:'fore-right-id',name:'forearm_r',rotation:0},
  {id:'target-left-id',name:'foot_target_l',x:-20,y:-400},
  {id:'target-right-id',name:'foot_target_r',x:20,y:-400}
 ];
 const plan={
  parts:[
   {label:'torso',side:null,bone:'torso'},
   {label:'head',side:null,bone:'head'},
   {label:'thigh',side:'left',bone:'thigh_l'},
   {label:'thigh',side:'right',bone:'thigh_r'},
   {label:'upper_arm',side:'left',bone:'upper_arm_l'},
   {label:'forearm',side:'left',bone:'forearm_l'},
   {label:'upper_arm',side:'right',bone:'upper_arm_r'},
   {label:'forearm',side:'right',bone:'forearm_r'}
  ],
  ik:[
   {bones:['thigh_l','shin_l'],target:'foot_target_l'},
   {bones:['thigh_r','shin_r'],target:'foot_target_r'}
  ],
  bones:[
   {name:'foot_target_l',ikTarget:true,x:-20,y:-400},
   {name:'foot_target_r',ikTarget:true,x:20,y:-400}
  ]
 };
 const result=loadMotionBuilder()(store,{skeleton:{bones},meta:{height:1500}},plan);
 assert.deepEqual(result.clips,['idle','walk','jump']);
 assert.equal(result.ikTargets,2);
 assert.equal(result.animatedArms,2);
 assert.deepEqual(calls.filter(x=>x.op==='createAnimation').map(x=>x.args.name),['idle','walk','jump']);
 const walk=calls.filter(x=>x.op==='setKeys'&&x.args.animation==='walk');
 const leftX=walk.find(x=>x.args.id==='target-left-id'&&x.args.property==='x');
 const rightX=walk.find(x=>x.args.id==='target-right-id'&&x.args.property==='x');
 assert.ok(leftX&&rightX,'both ankle IK targets must be animated');
 assert.notEqual(leftX.args.keys[0].value,rightX.args.keys[0].value,'left and right feet must start in opposite phases');
 assert.ok(walk.some(x=>x.args.id==='target-left-id'&&x.args.property==='y'),'swing foot needs vertical clearance');
 assert.ok(walk.some(x=>x.args.id==='upper-left-id'&&x.args.property==='rotation'));
 assert.ok(walk.some(x=>x.args.id==='upper-right-id'&&x.args.property==='rotation'));
 assert.ok(!walk.some(x=>/thigh|shin|foot/.test(x.args.id)&&x.args.id!=='target-left-id'&&x.args.id!=='target-right-id'),'IK-controlled leg bones and foot artwork must not be keyed directly');
 assert.ok(walk.every(x=>x.args.keys.every(k=>k.curve==='easeInOut')));
});
test('jump lifts the whole rig and tucks both feet through their IK targets',()=>{
 const calls=[];
 const store={apply:(op,args)=>{calls.push({op,args});return {};}};
 const bones=[
  {id:'root-id',name:'root',y:0},
  {id:'torso-id',name:'torso',rotation:0},
  {id:'target-left-id',name:'foot_target_l',x:-20,y:-400},
  {id:'target-right-id',name:'foot_target_r',x:20,y:-400}
 ];
 const plan={parts:[{label:'thigh',side:'left',bone:'thigh_l'},{label:'thigh',side:'right',bone:'thigh_r'}],
  ik:[{bones:['thigh_l','shin_l'],target:'foot_target_l'},{bones:['thigh_r','shin_r'],target:'foot_target_r'}],
  bones:[{name:'foot_target_l',ikTarget:true,x:-20,y:-400},{name:'foot_target_r',ikTarget:true,x:20,y:-400}]};
 loadMotionBuilder()(store,{skeleton:{bones},meta:{height:1500}},plan);
 const jump=calls.filter(x=>x.op==='setKeys'&&x.args.animation==='jump');
 const root=jump.find(x=>x.args.id==='root-id'&&x.args.property==='y');
 assert.ok(root,'jump must translate the complete skeleton through its root');
 assert.ok(Math.max(...root.args.keys.map(k=>k.value))>root.args.keys[0].value+70,'jump must have a clear airborne arc');
 for(const id of ['target-left-id','target-right-id']){
  const tuck=jump.find(x=>x.args.id===id&&x.args.property==='y');
  assert.ok(tuck,'each ankle IK target must tuck upward during flight');
  assert.ok(Math.max(...tuck.args.keys.map(k=>k.value))>tuck.args.keys[0].value+20);
 }
});
test('generated rig uses OpenBone player animation controls and validates document before playback',()=>{
 assert.ok(html.includes("player.playAnimation('idle',true)"));
 assert.ok(html.includes("player.playAnimation(walking?'walk':'idle',true)"));
 assert.ok(html.includes("player.playAnimation('jump',false)"));
 assert.ok(html.includes('core.validate(store.doc)'));
 assert.ok(html.includes('generatedAnimationsReady=true'));
});

test('buildRig reads AutoRigPlan from planAutoRig instead of nonexistent autoRig result.plan',()=>{
 const build=html.slice(html.indexOf('async function buildRig(){'),html.indexOf("$('rigBtn').addEventListener",html.indexOf('async function buildRig(){')));
 assert.ok(build.includes('planAutoRig(store.doc,{masks,ik:true,details:\'share\'})'));
 assert.ok(build.includes('addGeneratedMotion(store,store.doc,plan)'));
 assert.ok(!build.includes('result.plan'));
});
