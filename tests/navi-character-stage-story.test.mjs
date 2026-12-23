import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../navi-character-stage.js', import.meta.url), 'utf8');

function createStage() {
  const context = {
    beginPath(){}, roundRect(){}, arcTo(){}, fill(){}, stroke(){}, moveTo(){}, lineTo(){},
    bezierCurveTo(){}, quadraticCurveTo(){}, closePath(){}, ellipse(){}, arc(){},
    save(){}, restore(){}, translate(){}, rotate(){}, scale(){}, fillText(){}, strokeText(){},
    setLineDash(){}, rect(){}, fillRect(){}, strokeRect(){}, measureText(){return {width:10};}
  };
  const canvas = { width:800, height:600, getContext(){return context;} };
  const window = {};
  vm.runInNewContext(source, { window, performance:{now:()=>1234}, Math, JSON, Number, Set, Object, Array });
  return window.NavaCharacterStage.create(canvas);
}

test('character stage snapshots and restores the complete cast identity and pose', () => {
  const stage=createStage();
  const id=stage.add('chef');
  stage.update(id,{x:321,y:444,scale:1.8,action:'wave',hairColor:'#123456',shirtColor:'#abcdef',
    glasses:true,hat:true,armTargets:{left:{x:270,y:390},right:{x:360,y:370}},
    character:{seat:'ground',role:'chef'}});
  const before=stage.snapshot();
  assert.equal(before.schema,'nava.character.stage.v1');
  assert.equal(before.actors[0].hairColor,'#123456');
  assert.deepEqual(JSON.parse(JSON.stringify(before.actors[0].armTargets)),{
    left:{x:270,y:390},right:{x:360,y:370}
  });
  stage.update(id,{x:90,action:'run',hairColor:'#000000',armTargets:null});
  assert.equal(stage.restore(before),true);
  const restored=stage.list()[0];
  assert.equal(restored.id,id);
  assert.equal(restored.x,321);
  assert.equal(restored.pose,'wave');
  assert.equal(restored.hairColor,'#123456');
  assert.equal(restored.character.seat,'ground');
  assert.deepEqual(JSON.parse(JSON.stringify(restored.armTargets)),JSON.parse(JSON.stringify(before.actors[0].armTargets)));
});

test('story scene deltas change existing actors without replacing their identity', () => {
  const stage=createStage();
  const id=stage.add('woman');
  const original=stage.list()[0];
  const result=stage.applyScene({schema:'nava.character.scene.v1',actors:[
    {id,state:{action:'walk',x:410,mood:'focused',talking:true}},
  ]});
  assert.deepEqual(JSON.parse(JSON.stringify(result)),{ok:true,applied:1,missing:[]});
  const changed=stage.list()[0];
  assert.equal(changed.id,original.id);
  assert.equal(changed.gender,'female');
  assert.equal(changed.hairStyle,'long');
  assert.equal(changed.x,410);
  assert.equal(changed.pose,'walk');
  assert.equal(changed.talking,true);
});

test('invalid snapshots and unknown scene actors fail without clearing the current cast', () => {
  const stage=createStage();
  const id=stage.add('doctor');
  const before=stage.snapshot();
  assert.equal(stage.restore({schema:'nava.character.stage.v1',actors:[{id,kind:'human',x:NaN,y:1,scale:1}]}),false);
  assert.equal(stage.list().length,1);
  const result=stage.applyScene({schema:'nava.character.scene.v1',actors:[{id:999,action:'jump'}]});
  assert.deepEqual(JSON.parse(JSON.stringify(result)),{ok:false,applied:0,missing:[999]});
  assert.deepEqual(JSON.parse(JSON.stringify(stage.snapshot())),JSON.parse(JSON.stringify(before)));
});

test('list returns detached actor state so callers cannot mutate the live character', () => {
  const stage=createStage();
  stage.add('mechanic');
  const copy=stage.list();
  copy[0].hairColor='#000000';
  copy[0].character.role='corrupted';
  assert.notEqual(stage.list()[0].hairColor,'#000000');
  assert.notEqual(stage.list()[0].character.role,'corrupted');
});
