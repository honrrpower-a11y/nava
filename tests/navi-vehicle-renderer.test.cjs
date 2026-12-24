const test = require('node:test');
const assert = require('node:assert/strict');

global.window = {};
require('../navi-vehicle-renderer.js');

function mockContext(){
  let depth=0, gradients=0;
  const noOp=()=>{};
  return new Proxy({},{
    get(target,key){
      if(key==='save')return ()=>{depth++;};
      if(key==='restore')return ()=>{depth--;};
      if(key==='createLinearGradient')return ()=>{gradients++;return {addColorStop:noOp};};
      if(key==='depth')return depth;
      if(key==='gradients')return gradients;
      return noOp;
    },
    set(){return true;}
  });
}

test('all four vehicles provide rider contact anchors and restore Canvas transforms',()=>{
  const renderer=window.NavaVehicleRenderer;
  const expected=['car','motorcycle','bicycle','scooter'];
  for(const vehicleType of expected){
    const ctx=mockContext();
    const anchors=renderer.drawBack(ctx,{vehicleType,x:400,y:495,scale:1.65,profile:'right'},2.4,{timeOfDay:'day'});
    assert.ok(anchors,vehicleType+' should render');
    assert.equal(ctx.depth,0,vehicleType+' must restore the Canvas state');
    for(const point of [anchors.hip,anchors.hands.left,anchors.hands.right,anchors.legs.left.foot,anchors.legs.right.foot]){
      assert.ok(Number.isFinite(point.x)&&Number.isFinite(point.y),vehicleType+' must return finite contact points');
    }
    renderer.drawFront(ctx,{vehicleType,x:400,y:495,scale:1.65,profile:'right'},2.4);
    assert.equal(ctx.depth,0,vehicleType+' foreground must restore the Canvas state');
  }
});

test('vehicle contact points mirror correctly for left-facing travel',()=>{
  const renderer=window.NavaVehicleRenderer;
  const right=renderer.drawBack(mockContext(),{vehicleType:'motorcycle',x:400,y:495,scale:1.65,profile:'right'},1,{});
  const left=renderer.drawBack(mockContext(),{vehicleType:'motorcycle',x:400,y:495,scale:1.65,profile:'left'},1,{});
  assert.ok(right.hands.right.x>400);
  assert.ok(left.hands.right.x<400);
  assert.ok(right.legs.left.foot.x<400);
  assert.ok(left.legs.left.foot.x>400);
});

test('night rendering adds headlight beams while daytime rendering does not',()=>{
  const renderer=window.NavaVehicleRenderer;
  for(const vehicleType of ['car','motorcycle','bicycle','scooter']){
    const day=mockContext(),night=mockContext();
    renderer.drawBack(day,{vehicleType,x:400,y:495,scale:1.65},3,{timeOfDay:'day'});
    renderer.drawBack(night,{vehicleType,x:400,y:495,scale:1.65},3,{timeOfDay:'night'});
    assert.equal(day.gradients,0,vehicleType+' daytime');
    assert.ok(night.gradients>0,vehicleType+' nighttime');
  }
});

test('character stage uses the shared vehicle renderer and vehicle-specific inverse kinematics',()=>{
  const fs=require('node:fs');
  const stage=fs.readFileSync(require.resolve('../navi-character-stage.js'),'utf8');
  const board=fs.readFileSync(require.resolve('../navi-character-board-lab.html'),'utf8');
  assert.match(stage,/NavaVehicleRenderer\.drawBack/);
  assert.match(stage,/NavaVehicleRenderer\.drawFront/);
  assert.match(stage,/solveVehicleJoint/);
  assert.match(stage,/vehicleAnchors\?\.hands\|\|a\.armTargets/);
  assert.match(board,/<script src="navi-vehicle-renderer\.js"><\/script>/);
  assert.match(board,/timeOfDay:state\.timeOfDay/);
  assert.match(board,/id="actorVehicle"/);
});
