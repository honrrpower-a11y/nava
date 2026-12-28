const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','openbone-character-lab.html'),'utf8');
function loadMotionBuilder(){
 const start=html.indexOf('function addGeneratedMotion(store,doc){');
 const end=html.indexOf('async function buildRig(){',start);
 assert.ok(start>=0&&end>start,'generated motion builder must exist before buildRig');
 return new Function('store','doc',html.slice(start,end)+';return addGeneratedMotion(store,doc);');
}
test('OpenBone auto-rig creates idle, walk and jump clips using native animation ops',()=>{
 const calls=[];
 const store={apply:(op,args)=>{calls.push({op,args});return {};}};
 const bones=[
  {id:'root-id',name:'root',y:0},
  {id:'torso-id',name:'torso',rotation:0},
  {id:'head-id',name:'head',rotation:0},
  {id:'front-thigh-id',name:'front-thigh',rotation:-90},
  {id:'back-thigh-id',name:'back-thigh',rotation:-90},
  {id:'front-shin-id',name:'front-shin',rotation:0},
  {id:'back-shin-id',name:'back-shin',rotation:0},
  {id:'front-arm-id',name:'front-arm',rotation:180},
  {id:'back-arm-id',name:'back-arm',rotation:180},
  {id:'front-forearm-id',name:'front-forearm',rotation:0},
  {id:'back-forearm-id',name:'back-forearm',rotation:0}
 ];
 const clips=loadMotionBuilder()(store,{skeleton:{bones}});
 assert.deepEqual(clips,['idle','walk','jump']);
 const animations=calls.filter(x=>x.op==='createAnimation').map(x=>x.args.name);
 assert.deepEqual(animations,['idle','walk','jump']);
 const walkTracks=calls.filter(x=>x.op==='setKeys'&&x.args.animation==='walk');
 assert.ok(walkTracks.some(x=>x.args.id==='front-thigh-id'));
 assert.ok(walkTracks.some(x=>x.args.id==='back-thigh-id'));
 assert.ok(walkTracks.some(x=>x.args.id==='front-arm-id'));
 assert.ok(walkTracks.some(x=>x.args.id==='back-arm-id'));
 assert.ok(walkTracks.filter(x=>/thigh|shin|arm/.test(x.args.id)).every(x=>x.args.keys.length===5));
 const front=calls.find(x=>x.op==='setKeys'&&x.args.animation==='walk'&&x.args.id==='front-thigh-id');
 const back=calls.find(x=>x.op==='setKeys'&&x.args.animation==='walk'&&x.args.id==='back-thigh-id');
 assert.notEqual(front.args.keys[0].value,back.args.keys[0].value,'front and back legs must move in opposite phases');
 const jumpLift=calls.find(x=>x.op==='setKeys'&&x.args.animation==='jump'&&x.args.id==='root-id');
 assert.ok(jumpLift,'jump should lift the whole character with a clear arc');
 assert.equal(jumpLift.args.property,'y');
 assert.ok(walkTracks.some(x=>x.args.id==='front-shin-id'&&x.args.property==='rotation'));
 assert.ok(walkTracks.every(x=>x.args.keys.every(k=>Array.isArray(k.curve))));
});
test('generated rig uses OpenBone player animation controls and validates document before playback',()=>{
 assert.ok(html.includes("player.playAnimation('idle',true)"));
 assert.ok(html.includes("player.playAnimation(walking?'walk':'idle',true)"));
 assert.ok(html.includes("player.playAnimation('jump',false)"));
 assert.ok(html.includes('core.validate(store.doc)'));
 assert.ok(html.includes('generatedAnimationsReady=true'));
});
