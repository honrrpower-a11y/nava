const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'../experiments/vehicles-src/vehicle-rig-engine.js'),'utf8');
const window={};
vm.runInNewContext(source,{window});
const engine=window.NavaVehicleRigEngine;
const vehicle=(vehicleType='bicycle',position={x:300,y:280,width:300,height:170})=>({id:'vehicle-1',vehicleType,position});
const rider={character:{gender:'female',age:'adult',hairStyle:'long',shirtColor:'#0f766e',pantsColor:'#263449'}};

test('one vehicle bounding box deterministically owns bicycle seat, bar, pedal and rider pelvis',()=>{
 const v=vehicle(),rig=engine.buildRig(v,'bicycle'),actor=engine.buildActor(v,rider,'bicycle');
 assert.equal(actor.vehicleId,v.id);
 assert.ok(Math.abs(actor.x-(rig.cx-18*rig.unit))<.001);
 assert.ok(Math.abs(actor.character.storyRideRig.floorY-actor.y)<.001);
 assert.ok(Math.abs(rig.seatAnchor.y-(actor.y-32*rig.unit))<.001);
 assert.ok(Math.abs(rig.handlebarAnchor.y-(actor.y-76*rig.unit))<.001);
 assert.ok(Math.abs(rig.footAnchor.y-(actor.y-26*rig.unit))<.001);
 assert.equal(engine.validateActor(actor).ok,true);
});

test('motorcycle rider uses the same deterministic parent geometry and bounded proportions',()=>{
 const v=vehicle('motorcycle',{x:220,y:260,width:340,height:190}),rig=engine.buildRig(v,'motorcycle'),actor=engine.buildActor(v,rider,'motorcycle');
 assert.equal(actor.vehicleId,v.id);
 assert.ok(Math.abs(actor.x-(rig.cx-18*rig.unit))<.001);
 assert.ok(Math.abs(actor.y-rig.groundY)<.001);
 assert.ok(Math.abs(rig.seatAnchor.x-actor.x)<.001);
 assert.equal(engine.validateActor(actor).ok,true);
});

test('car driver is derived from cabin geometry rather than model-authored seat coordinates',()=>{
 const v=vehicle('car',{x:260,y:270,width:420,height:190}),rig=engine.buildRig(v,'car'),actor=engine.buildActor(v,rider,'car');
 assert.equal(actor.pose,'drive');
 assert.ok(Math.abs(actor.x-rig.seatAnchor.x)<.001);
 assert.ok(Math.abs(actor.character.cabinClip.x-(v.position.x+v.position.width*.27))<.001);
 assert.equal(engine.validateActor(actor).ok,true);
});

test('scooter rider stands on a deterministic deck and reaches the handlebar',()=>{
 const v=vehicle('scooter'),rig=engine.buildRig(v,'scooter'),actor=engine.buildActor(v,rider,'scooter');
 assert.equal(actor.pose,'ride');
 assert.ok(Math.abs(actor.y-(rig.groundY-8))<.001);
 assert.ok(Math.abs(actor.armTargets.left.x-(rig.handlebarAnchor.x-3*rig.unit))<.001);
 assert.equal(engine.validateActor(actor).ok,true);
});

test('all vehicle and rider geometry follows a shared translation when the vehicle moves',()=>{
 const a=vehicle(),b=vehicle('bicycle',{x:330,y:300,width:300,height:170});
 const ra=engine.buildRig(a,'bicycle'),rb=engine.buildRig(b,'bicycle'),aa=engine.buildActor(a,rider,'bicycle'),ab=engine.buildActor(b,rider,'bicycle');
 assert.equal(rb.cx-ra.cx,30);
 assert.equal(rb.groundY-ra.groundY,20);
 assert.equal(ab.x-aa.x,30);
 assert.equal(ab.y-aa.y,20);
 assert.equal(engine.motionOffset(1).x,engine.motionOffset(1).x);
 assert.equal(engine.motionOffset(1).y,engine.motionOffset(1).y);
});

test('vehicle draw operation is exposed for local Canvas rendering',()=>{
 assert.equal(typeof engine.drawVehicle,'function');
 assert.equal(typeof engine.motionOffset,'function');
 assert.deepEqual(Array.from(engine.types),['car','motorcycle','bicycle','scooter']);
});

test('invalid vehicle kinds are rejected before rendering',()=>{
 assert.throws(()=>engine.normalizeActor({vehicleType:'hovercraft'}),/شناسنامه وسیله نقلیه/);
});
