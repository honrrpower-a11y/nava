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
  {id:'thigh-left-id',name:'thigh-left',rotation:4},
  {id:'thigh-right-id',name:'thigh-right',rotation:-4},
  {id:'shin-left-id',name:'shin-left',rotation:0},
  {id:'upper-arm-left-id',name:'upper-arm-left',rotation:0},
  {id:'upper-arm-right-id',name:'upper-arm-right',rotation:0}
 ];
 const clips=loadMotionBuilder()(store,{skeleton:{bones}});
 assert.deepEqual(clips,['idle','walk','jump']);
 const animations=calls.filter(x=>x.op==='createAnimation').map(x=>x.args.name);
 assert.deepEqual(animations,['idle','walk','jump']);
 const walkTracks=calls.filter(x=>x.op==='setKeys'&&x.args.animation==='walk');
 assert.ok(walkTracks.some(x=>x.args.id==='thigh-left-id'));
 assert.ok(walkTracks.some(x=>x.args.id==='thigh-right-id'));
 assert.ok(walkTracks.some(x=>x.args.id==='upper-arm-left-id'));
 assert.ok(walkTracks.filter(x=>/thigh|shin|arm/.test(x.args.id)).every(x=>x.args.keys.length===5));
 const jumpLift=calls.find(x=>x.op==='setKeys'&&x.args.animation==='jump'&&x.args.id==='torso-id');
 assert.ok(jumpLift,'jump should lift the body segment, not translate the entire root');
 assert.equal(jumpLift.args.property,'y');
 const walkTracks=calls.filter(x=>x.op==='setKeys'&&x.args.animation==='walk');
 assert.ok(walkTracks.some(x=>x.args.id==='thigh-left-id'&&x.args.property==='rotation'));
 assert.ok(walkTracks.some(x=>x.args.id==='shin-left-id'&&x.args.property==='rotation'));
 assert.ok(walkTracks.every(x=>x.args.keys.every(k=>Array.isArray(k.curve))));
});
test('generated rig uses OpenBone player animation controls and validates document before playback',()=>{
 assert.ok(html.includes("player.playAnimation('idle',true)"));
 assert.ok(html.includes("player.playAnimation(walking?'walk':'idle',true)"));
 assert.ok(html.includes("player.playAnimation('jump',false)"));
 assert.ok(html.includes('core.validate(store.doc)'));
 assert.ok(html.includes('generatedAnimationsReady=true'));
});
