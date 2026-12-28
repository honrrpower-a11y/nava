import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const directorSource=readFileSync(new URL('../navi-character-story-director.js',import.meta.url),'utf8');
const stageSource=readFileSync(new URL('../navi-character-stage.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../navi-character-board-lab.html',import.meta.url),'utf8');

function loadDirector(){
  const window={};
  const noop=()=>{};
  const ctx=new Proxy({createLinearGradient(){return {addColorStop:noop};},measureText(){return {width:10};}},{
    get(target,key){if(key in target)return target[key];return noop;},
    set(target,key,value){target[key]=value;return true;}
  });
  const document={createElement(){return {width:0,height:0,getContext(){return ctx;},toDataURL(){return 'data:image/png;base64,AAAA';}};}};
  vm.runInNewContext(directorSource,{window,document});
  return window.NaviCharacterStoryDirector;
}
function loadDirectorWithTrace(){
  const window={},contexts=[];
  const document={createElement(){
    const calls={fill:0,stroke:0,fillRect:0};
    const target={createLinearGradient(){return {addColorStop(){}};},measureText(){return {width:10};}};
    const ctx=new Proxy(target,{get(obj,key){if(key in obj)return obj[key];return (...args)=>{if(key in calls)calls[key]++;};}});
    contexts.push(calls);
    return {width:0,height:0,getContext(){return ctx;},toDataURL(){return 'data:image/png;base64,AAAA';}};
  }};
  vm.runInNewContext(directorSource,{window,document});
  return {director:window.NaviCharacterStoryDirector,contexts};
}

function sample(){
  return {
    schema:'nava.character.storyboard.v2',title:'آشپز و نیمرو',premise:'آشپزی که صبحانه آماده می‌کند.',
    environment:{base:'kitchen',boardVisible:true,assets:[
      {id:'stove-1',type:'stove',x:420,y:350,w:250,h:150},
      {id:'pan-1',type:'pan',x:500,y:330,w:110,h:55},
      {id:'egg-1',type:'egg',x:250,y:400,w:30,h:42}
    ]},
    cast:[{id:'chef-1',type:'chef',label:'آشپز',role:'آشپز',x:590,y:510,profile:'left',gender:'female',hairStyle:'bun',shirtColor:'#f8fafc',pantsColor:'#334155'}],
    scenes:[1,2,3].map((n)=>({id:'s'+n,title:'مرحله '+n,purpose:'پیشبرد داستان',duration:4,dialogue:'اکنون مرحله '+n+' را انجام می‌دهم.',speaker:0,timeOfDay:n===3?'night':'day',travelMotion:false,boardText:'',actors:[{index:0,pose:n===2?'wave':'stand',mood:'focused',interactionAssetId:'pan-1'}],assetChanges:[{id:'egg-1',state:n===1?'whole':n===2?'cracked':'cooked'}]}))
  };
}


function mechanicRepairScenario(){
  const p=sample();
  p.title='مکانیک و تعمیر خودرو';p.premise='مکانیک با ابزار مناسب عیب خودرو را بررسی و تعمیر می‌کند.';
  p.environment={base:'workshop',boardVisible:false,assets:[
    {id:'car-1',type:'car',x:250,y:330,w:360,h:170},
    {id:'toolbox-1',type:'toolbox',x:120,y:405,w:90,h:75},
    {id:'wrench-1',type:'wrench',x:430,y:390,w:28,h:70}
  ]};
  p.cast=[{id:'mechanic-1',type:'mechanic',label:'مکانیک',role:'تعمیرکار',x:490,y:510,profile:'left',gender:'male',hairStyle:'short',hat:true,shirtColor:'#ea580c',pantsColor:'#263449'}];
  p.scenes=[1,2,3].map(n=>({id:'repair-'+n,title:['بررسی خودرو','تعمیر قطعه','آزمایش خودرو'][n-1],purpose:['تشخیص مشکل','رفع ایراد','اطمینان از تعمیر'][n-1],duration:4,dialogue:['ابتدا خودرو را بررسی می‌کنم.','قطعه معیوب را تعمیر می‌کنم.','حالا عملکرد خودرو را می‌آزمایم.'][n-1],speaker:0,timeOfDay:n===3?'sunset':'day',travelMotion:false,actors:[{index:0,pose:n===3?'walk':'stand',mood:'focused',interactionAssetId:n===3?'car-1':'wrench-1'}],assetChanges:[]}));
  return p;
}

test('real-world car-repair scenario keeps the mechanic, car and tools as distinct grounded assets',()=>{
  const d=loadDirector(),p=mechanicRepairScenario(),valid=d.validatePlan(p);
  assert.equal(valid.environment.base,'workshop');
  assert.deepEqual(valid.environment.assets.map(a=>a.type),['car','toolbox','wrench']);
  assert.equal(valid.cast[0].type,'mechanic');
  assert.ok(valid.scenes.every(scene=>scene.actors.length===1&&!scene.travelMotion));
  const art=d.renderArtwork(valid.environment,valid.scenes[0]);
  assert.match(art.background,/^data:image\/png/);
  assert.match(art.foreground,/^data:image\/png/);
  const mechanic={x:valid.cast[0].x,y:valid.cast[0].y};
  const contact=d.contactTargets(mechanic,{pose:'stand'},valid.environment.assets.find(a=>a.id==='wrench-1'));
  assert.ok(contact.left.x>=0&&contact.right.x<=800);
  assert.ok(mechanic.x>=60&&mechanic.x<=740);
});

test('SUV foreground uses a shaped lower door panel and keeps the driver cabin transparent',()=>{
  assert.match(directorSource,/if\(t==='suv-car'\)\{[\s\S]*?quadraticCurveTo\(x\+w\*\.86,y\+h\*\.91/);
  assert.match(directorSource,/rgba\(186,230,253,\.10\)/);
  assert.match(directorSource,/line\(c,x\+w\*\.50,y\+h\*\.49,x\+w\*\.50,y\+h\*\.84/);
  assert.match(directorSource,/const art=d\.renderArtwork\(\{base:'street',assets:\[\{id:'suv-1',type:'suv-car',x:180,y:250,w:420,h:220\}\]\},\{assetChanges:\[\]\}\);/);
  const d=loadDirector(),art=d.renderArtwork({base:'street',assets:[{id:'suv-1',type:'suv-car',x:180,y:250,w:420,h:220}]},{assetChanges:[]});
  assert.match(art.background,/^data:image\/png/);
  assert.match(art.foreground,/^data:image\/png/);
  assert.equal(art.hasForeground,true);
});

test('cooking scenario preserves stove-pan-egg continuity and visible state progression',()=>{
  const d=loadDirector(),p=sample(),valid=d.validatePlan(p);
  assert.deepEqual(valid.environment.assets.map(a=>a.type),['stove','pan','egg']);
  assert.ok(valid.scenes.every(scene=>scene.actors[0].interactionAssetId==='pan-1'));
  assert.deepEqual(valid.scenes.map(scene=>scene.assetChanges.find(change=>change.id==='egg-1')?.state),['whole','cracked','cooked']);
  assert.ok(valid.scenes.every(scene=>scene.travelMotion===false));
  const art=d.renderArtwork(valid.environment,valid.scenes[2]);
  assert.match(art.background,/^data:image\/png/);
  assert.equal(art.foreground,null);
});

test('the new NAVI story director is loaded after the existing manual page script',()=>{
  assert.ok(html.includes('<script src="navi-character-story-director.js?v=24"></script>'));
  assert.ok(html.includes('onclick="generateFullStoryWithNavi()"'));
  assert.ok(html.includes('async function generateStoryWithNavi()'),'manual story function must remain present');
  assert.ok(html.includes('function saveStoryScene('),'manual scene editor must remain present');
  assert.doesNotThrow(()=>new Function(directorSource));
});

test('JSON parser accepts plain, fenced, and prose-wrapped structured output without evaluating code',()=>{
  const d=loadDirector(),value=sample();
  assert.equal(d.extractJson(JSON.stringify(value)).schema,value.schema);
  assert.equal(d.extractJson('```json\n'+JSON.stringify(value)+'\n```').schema,value.schema);
  assert.equal(d.extractJson('طرح آماده است:\n'+JSON.stringify(value)+'\nپایان').schema,value.schema);
  assert.throws(()=>d.extractJson('return { schema: "bad" }'));
  assert.ok(!directorSource.includes('eval('));
});

test('schema validator enforces scene count, unique actor placement, bounded assets and stable references',()=>{
  const d=loadDirector(),p=sample();
  assert.equal(d.validatePlan(p).scenes.length,3);
  const duplicate=sample();duplicate.scenes[0].actors.push({...duplicate.scenes[0].actors[0]});
  assert.throws(()=>d.validatePlan(duplicate),/دقیقاً یک‌بار|تکراری/);
  const offscreen=sample();offscreen.environment.assets[0].x=700;
  assert.throws(()=>d.validatePlan(offscreen),/خارج از بوم/);
  const broken=sample();broken.scenes[0].actors[0].interactionAssetId='missing';
  assert.throws(()=>d.validatePlan(broken),/وجود ندارد/);
  const badTime=sample();badTime.scenes[0].timeOfDay='evening';
  assert.throws(()=>d.validatePlan(badTime),/زمان روز/);
});

test('story director normalizes common NAVI character type aliases and missing labels before validation',()=>{
  const d=loadDirector(),p=sample();
  p.cast[0].type='adult_man';p.cast[0].label='';
  assert.equal(d.validatePlan(p).cast[0].type,'human');
  assert.equal(d.validatePlan(p).cast[0].label,'آشپز');
  const woman=sample();woman.cast[0].type='female';
  assert.equal(d.validatePlan(woman).cast[0].type,'woman');
  const child=sample();child.cast[0].type='girl';
  assert.equal(d.validatePlan(child).cast[0].type,'child');
  const animal=sample();animal.cast[0].type='puppy';animal.scenes.forEach(scene=>{scene.actors[0].pose='walk';delete scene.speaker;});
  assert.equal(d.validatePlan(animal).cast[0].type,'dog');
});

test('vehicle actions require a real matching object and a profile; horseback riding requires a horse actor',()=>{
  const d=loadDirector();
  const car=sample();car.environment.assets=[{id:'car-1',type:'car',x:200,y:330,w:360,h:170}];
  car.cast[0].vehicleType='car';car.cast[0].profile='left';
  car.scenes.forEach(s=>{s.actors[0]={index:0,pose:'drive',interactionAssetId:'car-1'};s.assetChanges=[];s.travelMotion=true;});
  assert.equal(d.validatePlan(car).scenes.length,3);
  const noTarget=sample();noTarget.scenes[0].actors[0]={index:0,pose:'drive'};
  assert.throws(()=>d.validatePlan(noTarget),/شیء هدف فیزیکی/);
  const horse=sample();horse.cast.push({id:'horse-1',type:'horse',label:'اسب',x:400,y:510});
  horse.scenes.forEach(s=>{s.actors=[{index:0,pose:'ride'},{index:1,pose:'walk'}];});
  horse.cast[0].vehicleType='horse';horse.cast[0].profile='left';
  assert.equal(d.validatePlan(horse).cast.length,2);
});

test('IK contact points are calculated from physical object geometry rather than model-supplied guessed coordinates',()=>{
  const d=loadDirector();
  const actor={x:0,y:0};
  const car=d.contactTargets(actor,{pose:'drive'},{type:'car',x:200,y:300,w:360,h:170});
  assert.ok(car.left.x<car.right.x);
  assert.equal(car.left.y,300+170*.49);
  assert.equal(actor.x,200+360*.58);
  const scooter=d.contactTargets(actor,{pose:'ride'},{type:'scooter',x:300,y:350,w:190,h:150});
  assert.ok(scooter.left.x<scooter.right.x);
  assert.equal(actor.x,300+190*.48);
});

test('Canvas scene renderer returns independent background and vehicle depth layers',()=>{
  const d=loadDirector(),p=sample();
  const kitchen=d.renderArtwork(p.environment,p.scenes[0]);
  assert.match(kitchen.background,/^data:image\/png/);
  assert.equal(kitchen.foreground,null);
  p.environment.assets=[{id:'car-1',type:'car',x:200,y:330,w:360,h:170}];
  const car=d.renderArtwork(p.environment,p.scenes[0]);
  assert.match(car.foreground,/^data:image\/png/);
  assert.equal(car.hasForeground,true);
});


test('NAVI asset layer aliases and unknown layer labels are normalized instead of aborting the story',()=>{
  const d=loadDirector();
  const suv=sample();
  suv.environment.assets=[{id:'suv-car',type:'car',x:180,y:330,w:390,h:170,layer:'midground'}];
  suv.scenes.forEach(scene=>{scene.actors[0].interactionAssetId='suv-car';scene.assetChanges=[];});
  assert.equal(d.validatePlan(suv).environment.assets[0].layer,'front');
  const foreground=sample();
  foreground.environment.assets[0].layer='foreground';
  assert.equal(d.validatePlan(foreground).environment.assets[0].layer,'front');
  const background=sample();
  background.environment.assets[0].layer='background';
  assert.equal(d.validatePlan(background).environment.assets[0].layer,'back');
  const unknown=sample();
  unknown.environment.assets[0].layer='depth-7';
  assert.equal(d.validatePlan(unknown).environment.assets[0].layer,'back');
  const vehicleUnknown=sample();
  vehicleUnknown.environment.assets=[{id:'suv-car',type:'car',x:180,y:330,w:390,h:170,layer:'vehicle-depth'}];
  vehicleUnknown.scenes.forEach(scene=>{scene.actors[0].interactionAssetId='suv-car';scene.assetChanges=[];});
  assert.equal(d.validatePlan(vehicleUnknown).environment.assets[0].layer,'front');
});


test('vehicles on the foreground depth still render their complete body on the background layer',()=>{
  const {director,contexts}=loadDirectorWithTrace(),scene={assetChanges:[]};
  director.renderArtwork({base:'street',assets:[]},scene);
  const backgroundWithoutVehicle=contexts.at(-2).fill;
  director.renderArtwork({base:'street',assets:[{id:'car-1',type:'car',x:180,y:330,w:390,h:170,layer:'front'}]},scene);
  const backgroundWithVehicle=contexts.at(-2).fill;
  assert.ok(backgroundWithVehicle>backgroundWithoutVehicle,'front-layer car must add wheel, body and window fills to the background');
  assert.ok(contexts.at(-1).fill>=0,'foreground layer remains independently renderable');
});

test('car foreground draws a transparent cockpit window and opaque door that frames the driver',()=>{
  const {director,contexts}=loadDirectorWithTrace(),scene={assetChanges:[]};
  director.renderArtwork({base:'street',assets:[{id:'car-1',type:'car',x:180,y:330,w:390,h:170}]},scene);
  const foreground=contexts.at(-1);
  assert.ok(foreground.fill>0,'car foreground must paint the door panel and window');
  assert.ok(foreground.stroke>0,'car foreground must frame the driver inside the cabin');
  assert.ok(!directorSource.includes("oval(c,x+w*.58,y+h*.57,w*.12,h*.13,'#17212b'"),'filled black cockpit disk must not be drawn');
});


test("NAVI story vehicle foreground conceals the driver lower body while retaining an animated wheel layer",()=>{
  const d=loadDirector(),p=sample();
  p.environment.assets=[{id:'car-1',type:'car',x:180,y:330,w:390,h:170}];
  const art=d.renderArtwork(p.environment,p.scenes[0]);
  assert.match(art.foreground,/^data:image\/png/);
  assert.equal(typeof d.drawVehicleMotion,'function');
  const calls={arc:0,rotate:0,fill:0};
  const ctx=new Proxy({},{get(target,key){if(key in target)return target[key];return (...args)=>{if(key in calls)calls[key]++;};},set(target,key,value){target[key]=value;return true;}});
  d.drawVehicleMotion(ctx,[{type:'car',x:180,y:330,w:390,h:170}],1.25);
  assert.equal(calls.arc,6,'two wheels each draw tire, alloy and hub circles');
  assert.equal(calls.rotate,2,'both wheel spoke groups rotate with animation time');
  assert.ok(calls.fill>=6,'the animated wheels are painted above the cabin mask');
});

test('SUV is a first-class rendered vehicle, not a generic fallback rectangle',()=>{
  const d=loadDirector(),p=sample();
  p.environment.assets=[{id:'suv-1',type:'suv-car',x:180,y:330,w:390,h:170}];
  p.cast[0].vehicleType='suv-car';p.cast[0].profile='left';
  p.scenes.forEach(scene=>{scene.actors[0]={index:0,pose:'drive',interactionAssetId:'suv-1'};scene.assetChanges=[];scene.travelMotion=true;});
  const valid=d.validatePlan(p);
  assert.equal(valid.environment.assets[0].type,'suv-car');
  assert.ok(d.assetTypes.includes('suv-car'));
  const art=d.renderArtwork(valid.environment,valid.scenes[0]);
  assert.equal(art.hasForeground,true);
  assert.match(art.foreground,/^data:image\/png/);
  assert.ok(!directorSource.includes("rgba(13,35,48,.94)"),'vehicle foreground must not paint the opaque rectangle that masks the rendered vehicle');
  const actor={x:0,y:0};
  const contacts=d.contactTargets(actor,{pose:'drive'},valid.environment.assets[0]);
  assert.ok(contacts.left.x<contacts.right.x);
  assert.equal(actor.x,180+390*.58);
});


test('motorcycle, bicycle and scooter receive distinct story-only foreground geometry and a rider-sized actor',()=>{
  const {director,contexts}=loadDirectorWithTrace(),scene={assetChanges:[]};
  for(const type of ['motorcycle','bicycle','scooter']){
    const art=director.renderArtwork({base:'street',assets:[{id:type+'-1',type,x:250,y:340,w:300,h:180}]},scene);
    assert.equal(art.hasForeground,true,type+' must have a foreground pass');
    assert.match(art.foreground,/^data:image\/png/);
    const foreground=contexts.at(-1);
    assert.ok(foreground.fill>0,type+' foreground must redraw its recognizable body details over the rider');
    assert.ok(foreground.stroke>0,type+' foreground must redraw frame/control details');
  }
  const plan=sample();
  for(const type of ['motorcycle','bicycle','scooter']){
    plan.environment.assets=[{id:'ride-1',type,x:250,y:340,w:300,h:180}];
    plan.cast[0].vehicleType=type;plan.cast[0].profile='left';
    plan.scenes.forEach(s=>{s.actors[0]={index:0,pose:'ride',interactionAssetId:'ride-1'};s.assetChanges=[];});
    assert.equal(director.validatePlan(plan).scenes.length,3);
  }
  assert.ok(directorSource.includes("patch.scale=['motorcycle','bicycle','scooter'].includes(a.type)?1.45:['car','suv-car','truck','bus'].includes(a.type)?.82:1.9"));
});
test('NAVI motorcycle and bicycle riders use the supplied seated IK rig with feet attached to pegs and rotating pedals',()=>{
  assert.match(directorSource,/storyRideRig:\{type:a\.type,x:a\.x,y:a\.y,w:a\.w,h:a\.h,unitScale:unit,hipY\}/);
  assert.match(directorSource,/hipY=groundY-\(a\.type==='bicycle'\?68:54\)\*unit/);
  assert.match(directorSource,/const hipX=a\.x\+a\.w\*\.5-18\*unit/);
  assert.match(stageSource,/storyRideLegs=!!\(storyRideRig&&a\.pose==='ride'/);
  assert.match(stageSource,/crankX=storyRideRig\.x\+storyRideRig\.w\*\.5-4\*unit/);
  assert.match(stageSource,/targetY=groundY-24\*unit/);
  assert.match(stageSource,/upper=27\*unit,lower=26\*unit/);
  assert.match(directorSource,/seatX=x\+w\*\.5-16\*unit,seatY=ground-64\*unit/);
  assert.match(directorSource,/round\(c,seatX-13\*unit,seatY-5\*unit/);
});


test('story motorcycle and bicycle riders anchor the pelvis to the reference saddle despite composition scaling',()=>{
  assert.match(directorSource,/storyCompositionScale=\.38\*Math\.max\(\.35,Math\.sqrt\(1\/Math\.max\(1,plan\.cast\.length\)\)\)/);
  assert.match(directorSource,/storyRideRig:\{type:a\.type,x:a\.x,y:a\.y,w:a\.w,h:a\.h,unitScale:unit,hipY\}/);
  assert.match(stageSource,/storyRideRig\.hipY\+32\*h/);
  assert.doesNotMatch(stageSource,/vehicleRide&&!storyRideRig/);
  assert.match(stageSource,/jointAngle=baseAngle-Math\.acos\(cosA\)/);
  assert.match(directorSource,/seatX=x\+w\*\.5-18\*unit,seatY=ground-56\*unit/);
  assert.match(directorSource,/const storyFacing=storyVehicleRider\|\|storyCarDriver\?'right'/);
});


test('NAVI bicycle controls are centered at the forward stem and motorcycle controls are within rider reach',()=>{
 assert.match(directorSource,/const barX=x\+w\*\.68,barY=y\+h\*\.18/);
 assert.match(directorSource,/stemX=x\+w\*\.68,stemY=ground-66\*unit/);
 assert.match(directorSource,/cx=x\+w\*\.68;cy=y\+h\*\.18/);
 assert.match(directorSource,/cx=x\+w\*\.74;cy=y\+h\*\.18/);
 assert.match(directorSource,/gripX=a\.x\+a\.w\*\(a\.type==='bicycle'\?\.68:a\.type==='motorcycle'\?\.74:\.68\)/);
 assert.match(stageSource,/storyRideRig\?\.76/);
});
test('NAVI scooter is reduced to scene scale and rider feet stand on the deck',()=>{
 assert.match(directorSource,/const scale=\.82,cx=a\.x\+a\.w\*\.5,cy=a\.y\+a\.h\*\.5/);
 assert.match(directorSource,/const fit=\.82,cx=a\.x\+a\.w\*\.5,cy=a\.y\+a\.h\*\.5/);
 assert.match(directorSource,/floorY:deckY/);
 assert.match(stageSource,/Number\.isFinite\(storyRideRig\.floorY\)\?storyRideRig\.floorY/);
});

test('NAVI motorcycle front assembly has a headlamp, nose fairing, fork and mudguard',()=>{
 assert.match(directorSource,/x\+w\*\.755,y\+h\*\.285/);
 assert.match(directorSource,/x\+w\*\.72,y\+h\*\.30,x\+w\*\.815,y\+h\*\.68/);
 assert.match(directorSource,/x\+w\*\.82,y\+h\*\.54,w\*\.10,h\*\.055/);
});
test('NAVI story riders extend both arms farther toward the real handlebar grip targets',()=>{
 assert.match(stageSource,/storyRideRig\?\.76/);
 assert.match(directorSource,/patch\.armTargets=\{left:\{x:gripX-spread,y:gripY\},right:\{x:gripX\+spread,y:gripY\}\}/);
});


test('NAVI motorcycle handlebar is forward-aligned with the fork and both rider hands target its grips',()=>{
 assert.match(directorSource,/line\(c,x\+w\*\.62,y\+h\*\.18,x\+w\*\.86,y\+h\*\.18,'#111827',8\)/);
 assert.match(directorSource,/else if\(asset\.type==='motorcycle'\)\{cx=x\+w\*\.74;cy=y\+h\*\.18;spread=w\*\.09;\}/);
 assert.match(directorSource,/a\.type==='motorcycle'\?\.74/);
 assert.match(directorSource,/a\.type==='motorcycle'\?\.09/);
});

test('automatic NAVI story scenes never show the manual whiteboard, and restore it after failed generation',()=>{
 assert.match(directorSource,/boardVisible:false,boardText:''/);
 assert.match(directorSource,/setBoardVisible\('off'\);state\.boardText=''/);
 assert.match(directorSource,/setBoardVisible\(original\.boardVisible\?'on':'off'\)/);
});


test('street scenes include recognizable urban architecture and a sidewalk instead of only asphalt',()=>{
 const d=loadDirector(),scene={assetChanges:[]};d.renderArtwork({base:'street',description:'کوچه مسکونی',assets:[]},scene);
 const streetSource=directorSource.slice(directorSource.indexOf('function backdrop'),directorSource.indexOf('function renderArtwork'));
 assert.match(streetSource,/const alley=\/کوچه\|alley\|lane\/i\.test\(description\)/);
 assert.match(streetSource,/c\.fillStyle='#c9bba5';c\.beginPath\(\);c\.moveTo\(0,430\)/);
 assert.match(streetSource,/c\.moveTo\(310,430\);c\.lineTo\(490,430\);c\.lineTo\(760,600\);c\.lineTo\(40,600\)/);
 assert.match(streetSource,/round\(c,q\.x,top,q\.w,q\.h/);
});
test('houses are grounded on the sidewalk or outdoor ground plane even when NAVI supplies floating y coordinates',()=>{
 const d=loadDirector(),p=sample();
 p.environment.base='street';p.environment.assets=[{id:'house-a',type:'house',x:30,y:55,w:180,h:210},{id:'house-b',type:'house',x:540,y:120,w:200,h:240}];
 p.scenes.forEach(scene=>{scene.actors[0]={index:0,pose:'stand'};scene.assetChanges=[];});
 const street=d.validatePlan(p).environment.assets;
 assert.equal(street[0].y+street[0].h,424);assert.equal(street[1].y+street[1].h,424);
 p.environment.base='park';p.environment.assets[0].y=30;
 assert.equal(d.validatePlan(p).environment.assets[0].y+210,455);
});
test('car drivers face forward even when NAVI supplies a reversed character profile',()=>{
 const d=loadDirector(),p=sample();
 p.environment.base='street';p.environment.assets=[{id:'car-1',type:'car',x:180,y:330,w:390,h:170}];
 p.cast[0].vehicleType='car';p.cast[0].profile='left';
 const actor=d.resolveActor(p.cast[0],{index:0,pose:'drive',interactionAssetId:'car-1'},p.scenes[0],p,['actor-1']);
 assert.equal(actor.state.profile,'right');assert.equal(actor.state.facing,'right');assert.equal(actor.state.scale,.82,'driver must remain large enough to read through the cabin window');
  assert.ok(actor.state.y>p.environment.assets[0].y+70&&actor.state.y<p.environment.assets[0].y+120,'driver floor anchor must be derived inside the cabin geometry');
 const speaker=d.resolveActor(p.cast[0],{index:0,pose:'drive',interactionAssetId:'car-1'}, {...p.scenes[0],speaker:0,dialogue:'متن گفتگو'},p,['actor-1']);
 assert.equal(speaker.state.talking,true,'driver dialogue bubble must remain enabled');
});
test('street backdrop uses a perspective road polygon instead of nested full-width rectangles',()=>{
 const {director,contexts}=loadDirectorWithTrace();
 director.renderArtwork({base:'street',description:'خیابان شهری',assets:[]},{assetChanges:[]});
 assert.equal(contexts[0].fillRect,1,'only the full-canvas sky/ground gradient should use fillRect');
});
test('street vehicles are grounded on the road plane even when NAVI supplies floating y coordinates',()=>{
 const d=loadDirector(),p=sample();p.environment.base='street';p.environment.assets=[{id:'car-a',type:'car',x:80,y:90,w:300,h:160},{id:'car-b',type:'suv-car',x:420,y:120,w:280,h:150}];p.cast[0].vehicleType='car';p.cast[0].profile='left';p.scenes.forEach(s=>{s.actors[0]={index:0,pose:'drive',interactionAssetId:'car-a'};s.assetChanges=[];});
 const a=d.validatePlan(p).environment.assets;assert.equal(a[0].y+160*.82,520);assert.equal(a[1].y+150*.82,520);
});

test('street backdrop ignores NAVI road rectangle assets because the perspective road is drawn by the environment',()=>{
 const d=loadDirector(),scene={assetChanges:[]};
 const without=d.renderArtwork({base:'street',description:'خیابان',assets:[]},scene);
 const withRoad=d.renderArtwork({base:'street',description:'خیابان',assets:[{id:'road-1',type:'road',x:170,y:470,w:460,h:95}]},scene);
 assert.equal(withRoad.background,without.background,'road rectangle must not alter the street background');
});


test('automatic street scene uses perspective asphalt and not a rectangular road slab',()=>{
  const street=html.slice(html.indexOf("if(kind==='street'){"),html.indexOf("if(kind==='alley'){"));
  assert.match(street,/ctx\.moveTo\(310,430\)/);
  assert.match(street,/ctx\.lineTo\(760,600\)/);
  assert.doesNotMatch(street,/rect\(0,485,W,115/);
});

test('automatic vehicle dialogue follows the mounted speaker head instead of a fixed sky position',()=>{
   assert.match(html,/const mountedVehicle=item\.pose==='drive'\|\|item\.pose==='ride'/);
   assert.match(html,/talking:showDialogueBubble,speechText:showDialogueBubble\?/);
   assert.match(html,/const showDialogueBubble=isSpeaker;/);
   assert.match(stageSource,/seated=\['sit','drive','ride'\]\.includes\(a\.pose\)/);
   assert.match(stageSource,/const top=Math\.max\(8,targetY-height-17\)/);
   assert.match(stageSource,/const bubbleCenter=mountedVehicle\?/);
   assert.match(stageSource,/const tailY=targetY/);
   assert.doesNotMatch(stageSource,/const top=mountedVehicle\?12:/);
   assert.match(directorSource,/\['car','suv-car','truck','bus'\]\.includes\(a\.type\)\?\.82:1\.9/);
   assert.match(directorSource,/effectiveScale=patch\.scale\*\.38\*crowdScale/);
   assert.match(directorSource,/actor\.y=a\.y\+a\.h\*\.30\+\(32\+78\)\*effectiveScale/);
   assert.match(html,/hideLabel:mountedVehicle/);
   assert.match(stageSource,/if\(showLabel&&!a\.hideLabel\)/);
   assert.match(stageSource,/'headScale','label','hideLabel','talking'/);
 });


test('vehicle stories request NAVI-authored Canvas artwork instead of relying only on preset vehicle geometry',()=>{
  assert.match(html,/function buildNaviVehicleArtworkPrompt\(plan,request\)/);
  assert.match(html,/NAVI باید این صحنه را خودش با Canvas 2D طراحی کند/);
  assert.match(html,/برای هر موتورسیکلت یک طراحی صنعتی کامل و دقیق در نمای جانبی سه‌ربع بساز/);
  assert.match(directorSource,/root\.renderNaviEnvironment\(artworkPrompt,token,\[\],prompt,'',12000\)/);
  assert.match(directorSource,/snapshotScene\(plan,base,ids,scene,naviVehicleArtwork\)/);
  assert.match(directorSource,/if\(!naviVehicleArtwork\.startsWith\('data:image\/png'\)\)/);
});


test('vehicle Canvas artwork prompt is accepted by the NAVI renderer with an explicit extended prompt ceiling',()=>{
  assert.match(html,/description\.length>maxDescriptionLength/);
  assert.match(html,/function buildNaviVehicleArtworkPrompt\(plan,request\)/);
  assert.match(html,/window\.NavaCanvasCodeSandbox\.render\(code,scene\)/);
});


test('vehicle story renderer receives its scoped extended prompt ceiling',()=>{
  assert.match(directorSource,/root\.renderNaviEnvironment\(artworkPrompt,token,\[\],prompt,'',12000\)/);
  assert.match(html,/async function renderNaviEnvironment\(prompt, token, actorLayout=\[\], originalRequest='', codeOverride='', maxDescriptionLength=1800\)/);
});
