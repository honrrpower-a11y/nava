const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const window={};
for(const file of ['canvas-composition-brain.js','experiments/vehicles-src/vehicle-rig-engine.js','experiments/vehicles-src/vehicle-scene-planner.js']){
 vm.runInNewContext(fs.readFileSync(path.join(root,file),'utf8'),{window});
}
const planner=window.NavaVehicleScenePlanner;
function carPlan(){
 return {schema:'nava.visual.scene-plan.v1',subject:'car',action:{actor:'car',verb:'drive',target:'road'},composition:{viewpoint:'side view',background:'street',lighting:'day'},entities:[
  {id:'sky',name:'آسمان و محیط',kind:'environment',visualDescription:'آسمان و ساختمان‌های شهر',position:{x:0,y:0,width:960,height:540},depth:'background',spatial:{placement:'environment',orientation:'پشت صحنه',reason:'پس‌زمینه محیط را تعریف می‌کند'}},
  {id:'road',name:'جاده',kind:'environment',visualDescription:'سطح آسفالت با خط‌کشی',position:{x:0,y:400,width:960,height:140},depth:'back',spatial:{placement:'environment',orientation:'افقی',reason:'سطح حرکت وسیله'}},
  {id:'car-1',name:'خودرو',kind:'vehicle',vehicleType:'car',visualDescription:'خودروی جانبی با کابین و دو چرخ',position:{x:300,y:280,width:360,height:170},depth:'front',spatial:{placement:'supported',orientation:'نمای جانبی رو به راست',reason:'چرخ‌ها روی جاده‌اند'},supportId:'road',supportPoint:{x:480,y:445}},
  {id:'driver-1',name:'راننده',kind:'person',vehicleId:'car-1',character:{vehicleType:'car',gender:'female',age:'adult',faceShape:'oval',noseStyle:'small',browStyle:'arched',mouthStyle:'normal',mood:'focused',eyeStyle:'normal',hairStyle:'long',hairColor:'#38251f',skinColor:'#d9a47f',shirtColor:'#0f766e',pantsColor:'#263449'},seatAnchor:{x:450,floorY:420,scale:.62},cabinClip:{x:390,y:300,w:150,h:120},visualDescription:'راننده زن پشت شیشه کابین با دو دست روی فرمان',position:{x:420,y:300,width:60,height:130},depth:'front',parts:['head','neck','torso','upper arms','forearms','hands','thighs','legs'],spatial:{placement:'contained',orientation:'نشسته رو به جلو',reason:'راننده داخل کابین خودرو است'},supportId:'car-1',supportPoint:{x:450,y:420}},
  {id:'cityscape',name:'پس‌زمینه شهری و ساختمان‌ها',kind:'environment',visualDescription:'ردیف ساختمان‌های شهری و خط آسمان',position:{x:0,y:80,width:960,height:350},depth:'background',spatial:{placement:'environment',orientation:'در دوردست و پشت خیابان',reason:'خط آسمان و ساختمان‌های شهر در پس‌زمینه قرار دارند'}}
 ],relations:[{subject:'car-1',relation:'on',object:'road',meaning:'چرخ‌ها روی جاده قرار دارند'},{subject:'driver-1',relation:'inside',object:'car-1',meaning:'راننده داخل کابین است'},{subject:'road',relation:'in_front_of',object:'cityscape',meaning:'خیابان در پیش‌زمینه و ساختمان‌ها در دوردست هستند'}]};
}
test('motorcycle vehicle entities are not mistaken for riders when they carry character metadata',()=>{
 const plan=carPlan();
 plan.subject='motorcycle';plan.action={actor:'motorcycle',verb:'ride',target:'road'};
 const motorcycle=plan.entities[2];
 motorcycle.id='motorcycle-1';motorcycle.name='موتورسیکلت';motorcycle.vehicleType='motorcycle';
 motorcycle.character={vehicleType:'motorcycle',visualStyle:'sport'};
 const rider=plan.entities[3];
 rider.id='motorcycle-rider';rider.name='موتورسوار';rider.vehicleId='motorcycle-1';rider.vehicleType='motorcycle';
 rider.character={...rider.character,vehicleType:'motorcycle'};
 rider.storyRideRig={type:'motorcycle',x:390,y:300,w:180,h:130,unitScale:.76,seatAnchor:{x:450,y:350},handlebarAnchor:{x:510,y:325},footAnchor:{x:470,y:405}};
 rider.spatial={placement:'supported',orientation:'روی زین',reason:'سوار موتورسیکلت است'};
 rider.supportId='motorcycle-1';rider.supportPoint={x:450,y:390};
 plan.relations=[{subject:'motorcycle-1',relation:'on',object:'road'},{subject:'motorcycle-rider',relation:'on',object:'motorcycle-1'},{subject:'road',relation:'in_front_of',object:'cityscape'}];
 const valid=planner.validate(plan,'موتورسیکلت در شهر',['motorcycle']);
 assert.equal(valid.entities.find(e=>e.id==='motorcycle-1').vehicleType,'motorcycle');
 assert.equal(planner.actors(valid,['motorcycle']).length,1);
});
test('scene plan requires the requested vehicle, a distinct rider and a real environment',()=>{
 const plan=planner.validate(carPlan(),'رانندگی در شهر',['car']);
 assert.equal(plan.entities.length,5);
 assert.equal(planner.actors(plan,['car']).length,1);
});
test('rider metadata is normalized into a single connected vehicle actor',()=>{
 const plan=planner.validate(carPlan(),'رانندگی در شهر',['car']);
 const actors=planner.actors(plan,['car']);
 assert.equal(actors[0].vehicleType,'car');
 assert.equal(actors[0].pose,'drive');
 const rig=window.NavaVehicleRigEngine.buildRig(plan.entities[2],'car');
 assert.ok(Math.abs(actors[0].x-rig.seatAnchor.x)<.001);
 assert.ok(Math.abs(actors[0].y-rig.groundY)<.001);
 assert.equal(window.NavaVehicleRigEngine.validateActor(actors[0]).ok,true);
});
test('generated marker registers each rider and exactly one matching vehicle in a canonical rig pair',()=>{
 const plan=planner.validate(carPlan(),'رانندگی در شهر',['car']);
 const rigs=planner.rigs(plan,['car']);
 const code=planner.appendMarker('function drawScene(){ctx.fillRect(0,0,width,height);}drawScene();',rigs,plan);
 assert.match(code,/NAVA_VEHICLE_CHARACTER_V1:/);
 const prefix='NAVA_VEHICLE_CHARACTER_V1:',markerStart=code.indexOf(prefix)+prefix.length,markerEnd=code.indexOf('*/',markerStart),data=JSON.parse(code.slice(markerStart,markerEnd));
 assert.equal(data.rigs.length,1);
 assert.equal(data.rigs[0].actor.vehicleId,data.rigs[0].vehicle.id);
 assert.equal(data.rigs[0].actor.riderId,data.rigs[0].riderId);
 assert.equal(new Set(data.rigs.map(r=>r.riderId)).size,data.rigs.length);
 assert.equal(data.rigs[0].actor.vehicleType,data.rigs[0].vehicle.vehicleType);
 assert.equal(data.actors[0].vehicleType,'car');
});
test('a rider cannot be assigned to two vehicles or duplicated on one vehicle',()=>{
 const plan=planner.validate(carPlan(),'رانندگی در شهر',['car']);
 const original=plan.entities.find(e=>e.id==='driver-1');
 const duplicate={...original,id:'driver-2',name:'راننده دوم'};
 const duplicated={...plan,entities:[...plan.entities,duplicate]};
 assert.throws(()=>planner.rigs(duplicated,['car']),/تعداد سوارها|اتصال سوار|دقیقاً یک سوار|بیش از یک بار/);
 const mismatched={...plan,entities:plan.entities.map(e=>e.id==='driver-1'?{...e,vehicleId:'missing-car'}:e)};
 assert.throws(()=>planner.rigs(mismatched,['car']),/شناسه دقیقاً|اتصال سوار|دقیقاً یک سوار/);
 const typeMismatch={...plan,entities:plan.entities.map(e=>e.id==='driver-1'?{...e,vehicleType:'car',character:{...e.character,vehicleType:'motorcycle'}}:e)};
 assert.throws(()=>planner.rigs(typeMismatch,['car']),/نوع وسیله در شناسنامه سوار/);
});
test('every requested vehicle type receives one distinct rider and stable vehicle id',()=>{
 const plan=planner.validate(carPlan(),'رانندگی در شهر',['car']);
 const rigs=planner.rigs(plan,['car']);
 assert.equal(rigs.length,1);
 assert.equal(new Set(rigs.map(r=>r.vehicleId)).size,rigs.length);
 assert.equal(new Set(rigs.map(r=>r.actor.vehicleId)).size,rigs.length);
});

test('scene plan rejects a missing requested bicycle or disconnected support geometry',()=>{
 assert.throws(()=>planner.validate(carPlan(),'دوچرخه سواری در جنگل',['bicycle']),/وسیله درخواستی/);
 const broken=carPlan();broken.entities[2].position={x:300,y:100,width:360,height:100};
 assert.throws(()=>planner.validate(broken,'رانندگی در شهر',['car']),/نقطه تماس مشترک|نقطه تماس/);
});
test('incomplete model-authored rider anchors are ignored and rebuilt from vehicle bounds',()=>{
 const plan=carPlan();
 const bike={...plan.entities[2],id:'bike-geometry',name:'دوچرخه',vehicleType:'bicycle',position:{x:300,y:280,width:300,height:170},spatial:{placement:'supported',orientation:'side',reason:'روی جاده'},supportId:'road',supportPoint:{x:450,y:445}};
 const rider={...plan.entities[3],id:'rider-geometry',name:'دوچرخه‌سوار',vehicleType:'bicycle',vehicleId:'bike-geometry',character:{...plan.entities[3].character,vehicleType:'bicycle'},storyRideRig:{type:'bicycle',seatAnchor:{x:1,y:1}},position:{x:400,y:290,width:60,height:130},spatial:{placement:'supported',orientation:'روی زین',reason:'روی زین و پدال'},supportId:'bike-geometry',supportPoint:{x:450,y:410}};
 const planWithBike={...plan,subject:'bicycle',action:{actor:'bicycle',verb:'ride',target:'road'},entities:[plan.entities[0],plan.entities[1],bike,rider,plan.entities[4]],relations:[{subject:'bike-geometry',relation:'on',object:'road'},{subject:'rider-geometry',relation:'on',object:'bike-geometry'},{subject:'road',relation:'in_front_of',object:'cityscape'}]};
 const valid=planner.validate(planWithBike,'دوچرخه سواری در شهر',['bicycle']);
 const actor=planner.actors(valid,['bicycle'])[0];
 assert.equal(actor.vehicleId,'bike-geometry');
 assert.equal(window.NavaVehicleRigEngine.validateActor(actor).ok,true);
});

test('motorcycle and bicycle actors are derived from the vehicle rig rather than a free-floating rider anchor',()=>{
 const plan=carPlan();
 const bike={...plan.entities[2],id:'bike-1',name:'دوچرخه',vehicleType:'bicycle',position:{x:300,y:280,width:300,height:170},spatial:{placement:'supported',orientation:'side',reason:'روی جاده'},supportId:'road',supportPoint:{x:450,y:445}};
 const rider={...plan.entities[3],id:'rider-bike',name:'دوچرخه‌سوار',vehicleId:'bike-1',vehicleType:'bicycle',character:{...plan.entities[3].character,vehicleType:'bicycle'},seatAnchor:undefined,cabinClip:undefined,storyRideRig:{type:'bicycle',x:330,y:310,w:240,h:120,unitScale:.72,seatAnchor:{x:434,y:345},handlebarAnchor:{x:498,y:330},footAnchor:{x:456,y:410}},spatial:{placement:'supported',orientation:'روی زین',reason:'روی زین و پدال‌ها'},supportId:'bike-1',supportPoint:{x:450,y:420}};
 const mixed={...plan,subject:'bicycle',action:{actor:'bicycle',verb:'ride',target:'road'},entities:[plan.entities[0],plan.entities[1],bike,rider,plan.entities[4]],relations:[{subject:'bike-1',relation:'on',object:'road'},{subject:'rider-bike',relation:'on',object:'bike-1'},{subject:'road',relation:'in_front_of',object:'cityscape'}]};
 const valid=planner.validate(mixed,'دوچرخه سواری در شهر',['bicycle']);
 const actor=planner.actors(valid,['bicycle'])[0];
 assert.equal(actor.vehicleType,'bicycle');
 const rig=window.NavaVehicleRigEngine.buildRig(bike,'bicycle');
 assert.ok(Math.abs(actor.x-(rig.cx-18*rig.unit))<.001);
 assert.ok(Math.abs(actor.y-rig.groundY)<.001);
 assert.equal(window.NavaVehicleRigEngine.validateActor(actor).ok,true);
});

test('semantic plan creates one stable drawing function per non-human scene entity',()=>{
 const plan=planner.validate(carPlan(),'رانندگی در شهر',['car']);
 const contract=planner.renderContract(plan);
 assert.deepEqual(contract.map(item=>item.functionName),['drawEntity_sky','drawEntity_road','drawEntity_car_1','drawEntity_cityscape']);
 assert.equal(contract.length,4,'the street, vehicle and urban skyline each receive an independent Canvas drawing function');
 assert.equal(contract.find(item=>item.id==='car-1').vehicleType,'car');
 assert.deepEqual(planner.compact(plan).renderContract.map(item=>item.id),['sky','road','car-1','cityscape']);
});

test('environment roots discard contradictory support metadata without changing placement or geometry',()=>{
 const plan={entities:[
  {id:'env_city_street',name:'خیابان شهری و ساختمان‌ها',kind:'environment',position:{x:0,y:0,width:960,height:540},spatial:{placement:'environment',orientation:'پس‌زمینه',reason:'محیط شهر'},supportId:'env_city_bg',supportPoint:{x:480,y:420}},
  {id:'env_city_bg',name:'پس‌زمینه شهر',kind:'environment',position:{x:0,y:0,width:960,height:540},spatial:{placement:'environment',orientation:'پشت صحنه',reason:'پس‌زمینه'}}
 ]};
 const fixed=planner.repairVehicleSupportContacts(plan);
 assert.equal(fixed.entities[0].spatial.placement,'environment');
 assert.equal(fixed.entities[0].supportId,undefined);
 assert.equal(fixed.entities[0].supportPoint,undefined);
 assert.deepEqual(fixed.entities[0].position,plan.entities[0].position);
 assert.equal(plan.entities[0].supportId,'env_city_bg','input plan remains immutable');
});
test('motorcycle contact relations are reconciled to the declared support without weakening spatial validation',()=>{
 const plan={schema:'nava.visual.scene-plan.v1',subject:'motorcycle',action:{actor:'motorcycle',verb:'ride',target:'road'},composition:{viewpoint:'side view',background:'city',lighting:'day'},entities:[
  {id:'sky',name:'آسمان',kind:'environment',visualDescription:'آسمان شهری',position:{x:0,y:0,width:960,height:540},depth:'background',spatial:{placement:'environment',orientation:'پشت صحنه',reason:'پس‌زمینه'}},
  {id:'road',name:'جاده',kind:'environment',visualDescription:'آسفالت',position:{x:0,y:380,width:960,height:160},depth:'back',spatial:{placement:'environment',orientation:'افقی',reason:'سطح حرکت'}},
  {id:'motorcross-1',name:'موتور کراس',kind:'vehicle',vehicleType:'motorcycle',visualDescription:'موتور کراس با دو چرخ و زین',position:{x:280,y:250,width:400,height:170},depth:'front',spatial:{placement:'supported',orientation:'نمای جانبی',reason:'چرخ‌ها روی جاده'},supportId:'road',supportPoint:{x:480,y:410}},
  {id:'rider-1',name:'موتورسوار',kind:'person',vehicleType:'motorcycle',vehicleId:'motorcross-1',visualDescription:'موتورسوار روی زین',storyRideRig:{type:'motorcycle',x:400,y:240,w:180,h:150,unitScale:.76,seatAnchor:{x:455,y:320},handlebarAnchor:{x:520,y:300},footAnchor:{x:470,y:385}},position:{x:400,y:220,width:100,height:180},depth:'front',parts:['head','neck','torso','upper arm','forearm','hand','thigh','leg'],spatial:{placement:'supported',orientation:'روی زین',reason:'سوار موتور است'},supportId:'motorcross-1',supportPoint:{x:450,y:350}}
 ],relations:[
  {subject:'motorcross-1',relation:'on',object:'road'},
  {subject:'motorcross-1',relation:'attached_to',object:'rider-1'},
  {subject:'rider-1',relation:'on',object:'motorcross-1'},
  {subject:'motorcross-1',relation:'near',object:'sky'}
 ]};
 const fixed=planner.repairVehicleSupportContacts(plan);
 assert.equal(fixed.entities[2].supportId,'road');
 assert.deepEqual(fixed.relations.map(r=>r.relation),['on','on','near']);
 assert.equal(fixed.relations[0].object,'road');
 assert.equal(fixed.relations[1].object,'motorcross-1');
 assert.equal(fixed.relations[2].object,'sky');
 assert.doesNotThrow(()=>window.NavaCanvasCompositionBrain.validateSpatialPlan(fixed));
 assert.equal(plan.relations.length,4,'input plan remains immutable');
});
test('vehicle contact points are clamped to the shared object bounds without moving either object',()=>{
 const plan={entities:[
  {id:'env_city_bg',position:{x:0,y:0,width:960,height:540},spatial:{placement:'environment'}},
  {id:'vehicle_car_01',position:{x:280,y:320,width:400,height:60},spatial:{placement:'supported'},supportId:'env_city_bg',supportPoint:{x:480,y:500}}
 ]};
 const fixed=planner.repairVehicleSupportContacts(plan);
 assert.equal(fixed.entities[1].supportPoint.x,480);
 assert.equal(fixed.entities[1].supportPoint.y,380);
 assert.deepEqual(fixed.entities[1].position,plan.entities[1].position,'vehicle geometry must not be moved');
 assert.deepEqual(plan.entities[1].supportPoint,{x:480,y:500},'input plan remains immutable');
});

test('requested vehicle inventory and rider inventory must match exactly one-to-one',()=>{
 const base=carPlan();
 const extraVehicle={...base.entities.find(e=>e.id==='car-1'),id:'car-2',name:'خودروی دوم',position:{x:100,y:280,width:300,height:170},supportPoint:{x:250,y:445}};
 assert.throws(()=>planner.validate({...base,entities:[...base.entities,extraVehicle]},'رانندگی در شهر',['car']),/تعداد وسایل نقشه/);
 const extraRider={...base.entities.find(e=>e.id==='driver-1'),id:'rider-extra',name:'سوار اضافی',vehicleId:'car-1'};
 assert.throws(()=>planner.validate({...base,entities:[...base.entities,extraRider]},'رانندگی در شهر',['car']),/تعداد سوارها/);
 const untypedRider={id:'pedestrian',name:'شخص اضافی',kind:'person',visualDescription:'شخص',position:{x:30,y:30,width:40,height:100},depth:'front',spatial:{placement:'free',orientation:'ایستاده',reason:'شخص در صحنه'}};
 assert.throws(()=>planner.validate({...base,entities:[...base.entities,untypedRider]},'رانندگی در شهر',['car']),/تعداد سوارها/);
});
test('urban street and skyline must be separate, layered and explicitly related',()=>{
 const base=carPlan();
 const noRelation={...base,relations:base.relations.filter(r=>r.relation!=='in_front_of')};
 const inferred=planner.validate(noRelation,'رانندگی در شهر',['car']);
 assert.ok(inferred.relations.some(r=>r.subject==='road'&&r.object==='cityscape'&&r.relation==='in_front_of'));
 const sameLayer={...base,entities:base.entities.map(e=>e.id==='road'?{...e,depth:'background'}:e)};
 assert.throws(()=>planner.validate(sameLayer,'رانندگی در شهر',['car']),/رابطه فضایی خیابان و پس‌زمینه شهری/);
});

test('environment roots with incomplete spatial metadata are normalized without inventing support contacts',()=>{
 const plan=carPlan();
 const mountains={id:'distant-mountains',name:'رشته‌کوه‌های دوردست',kind:'environment',visualDescription:'چند خط‌الرأس کوهستانی در افق',position:{x:0,y:70,width:960,height:250},depth:'background'};
 const valid=planner.validate({...plan,entities:[...plan.entities,mountains]},'رانندگی در جاده کوهستانی',['car']);
 const mountain=valid.entities.find(e=>e.id==='distant-mountains');
 assert.equal(mountain.spatial.placement,'environment');
 assert.ok(mountain.spatial.orientation.length>0);
 assert.ok(mountain.spatial.reason.length>0);
 assert.equal(mountain.supportId,undefined);
 assert.equal(mountain.supportPoint,undefined);
});
test('environment objects mentioning vehicles are not counted as vehicle entities',()=>{
 const plan=carPlan();
 const parked={id:'parked-cars-background',name:'ماشین‌های پارک‌شده در پس‌زمینه',kind:'environment',visualDescription:'چند شکل کوچک ماشین در دوردست شهر',position:{x:0,y:180,width:220,height:90},depth:'background',spatial:{placement:'environment',orientation:'دوردست',reason:'جزئی از محیط شهر'}};
 const valid=planner.validate({...plan,entities:[...plan.entities,parked]},'رانندگی در شهر',['car']);
 assert.equal(planner.rigs(valid,['car']).length,1);
 assert.equal(valid.entities.filter(e=>e.kind==='vehicle').length,1);
});
test('urban background relation is derived from validated foreground and background geometry when omitted',()=>{
 const plan=carPlan();
 const relations=plan.relations.filter(r=>r.relation!=='in_front_of');
 const valid=planner.validate({...plan,relations},'رانندگی در شهر',['car']);
 assert.ok(valid.relations.some(r=>r.subject==='road'&&r.object==='cityscape'&&r.relation==='in_front_of'));
});
