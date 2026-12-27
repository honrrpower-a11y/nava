const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'../experiments/vehicles-src/vehicle-rig-engine.js'),'utf8');
const window={};
vm.runInNewContext(source,{window});
const engine=window.NavaVehicleRigEngine;

test('bicycle rider pelvis and feet are derived from the same vehicle rig',()=>{
 const actor=engine.normalizeActor({vehicleType:'bicycle',x:515,y:402,scale:.61,character:{storyRideRig:{type:'bicycle',x:390,y:300,w:150,h:95,unitScale:.7,seatAnchor:{x:452.4,y:340},handlebarAnchor:{x:490,y:320},footAnchor:{x:460,y:390}}}});
 assert.ok(Math.abs(actor.x-452.4)<.001);
 assert.equal(actor.y,393.1);
 assert.equal(actor.character.storyRideRig.floorY,actor.y);
 assert.equal(engine.validateActor(actor).ok,true);
});

test('motorcycle rig keeps the rider scale bounded and foot contact aligned',()=>{
 const actor=engine.normalizeActor({vehicleType:'motorcycle',x:500,y:405,scale:2,character:{storyRideRig:{type:'motorcycle',x:410,y:300,w:165,h:100,unitScale:.76,seatAnchor:{x:478.82,y:340},handlebarAnchor:{x:520,y:320},footAnchor:{x:490,y:390}}}});
 assert.equal(actor.scale,.78);
 assert.ok(Math.abs(actor.x-478.82)<.001);
 assert.equal(actor.y,398);
 assert.equal(engine.validateActor(actor).ok,true);
});

test('car driver retains a bounded cabin clip and drive pose',()=>{
 const actor=engine.normalizeActor({vehicleType:'car',x:430,y:420,scale:.65,character:{cabinClip:{x:360,y:250,w:130,h:150}}});
 assert.equal(actor.pose,'drive');
 assert.deepEqual(JSON.parse(JSON.stringify(actor.character.cabinClip)),{x:360,y:250,w:130,h:150});
 assert.equal(engine.validateActor(actor).ok,true);
});

test('scooter rider stays on the supplied deck anchor',()=>{
 const actor=engine.normalizeActor({vehicleType:'scooter',x:500,y:405,scale:.7});
 assert.equal(actor.x,500);
 assert.equal(actor.y,405);
 assert.equal(actor.pose,'ride');
 assert.equal(engine.validateActor(actor).ok,true);
});

test('invalid vehicle kinds are rejected before rendering',()=>{
 assert.throws(()=>engine.normalizeActor({vehicleType:'hovercraft'}),/شناسنامه وسیله نقلیه/);
});
