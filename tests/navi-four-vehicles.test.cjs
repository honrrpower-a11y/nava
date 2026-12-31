const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const names=['part0.txt','part1.txt','part2.txt','part3.txt','part4.txt'];
const source=names.map(n=>fs.readFileSync(path.join(root,'experiments/vehicles-src',n),'utf8')).join('');
const plannerSource=fs.readFileSync(path.join(root,'experiments/vehicles-src/vehicle-scene-planner.js'),'utf8');
const engineSource=fs.readFileSync(path.join(root,'experiments/vehicles-src/vehicle-rig-engine.js'),'utf8');
const designPipelineSource=fs.readFileSync(path.join(root,'canvas-design-pipeline.js'),'utf8');
test('assembled vehicle lab scripts parse',()=>{
 const scripts=source.split('<script>').slice(1).map(s=>s.split('</script>')[0]);
 assert.equal(scripts.length,2);
 for(const script of scripts)new Function(script);
});
test('manual vehicle fallback keeps the car driver visible and motorcycle front geometry complete',()=>{
 assert.ok(source.includes('if(state.driverVisible!==false)'),'car fallback driver must render even when NAVI character actors are present');
 assert.ok(engineSource.includes('function drawVehicle(ctx,vehicle,t,options={})'),'the deterministic vehicle rig remains available for standalone/manual fallback rendering');
 assert.ok(!source.includes('const offset=window.NavaVehicleRigEngine.motionOffset(t)'),'NAVI-authored vehicle geometry must not be overdrawn by a second local vehicle silhouette');
 assert.ok(source.includes('state.naviRigs')&&source.includes('for(const rig of state.naviRigs)'),'the renderer must iterate canonical rider-vehicle pairs, never independent lists');
 assert.ok(source.includes('new Set(riderIds).size!==riderIds.length'),'a rider id must appear exactly once in the rendered rig list');
 assert.ok(source.includes('clip.y-20')&&source.includes('clip.h+34'),"the deterministic car driver clip must retain the full head and torso inside the cabin");
 assert.ok(source.includes('const frontX=cx+48,frontY=groundY-24,steerX=cx+30'),'motorcycle must define front fork geometry tied to the front wheel');
 assert.ok(source.includes('ctx.arc(frontX,frontY,27'),'the front assembly must be part of the motorcycle renderer');
 assert.ok(source.includes('ctx.arc(frontX,frontY,27'),'front mudguard must follow the front wheel');
 assert.ok(source.includes('ctx.ellipse(cx+48,groundY-57+bounce,8,6'),'front headlight must be visible');
});
test('NAVI recognizes vehicle requests and validates entity rendering separately from the human renderer',()=>{
 const detect=new Function('window',plannerSource+';return window.NavaVehicleScenePlanner.detectTypes;')({});
 for(const phrase of ['دوچرخه سواری','دوچرخه‌سواری','دوچرخه','دوجرخه سواری','دوجرخه‌سواری','bicycle riding','bike ride'])assert.deepEqual(Array.from(detect(phrase)),['bicycle'],phrase);
 assert.deepEqual(Array.from(detect('موتورسیکلت')),['motorcycle']);
 const validationStart=source.indexOf('function validateNaviVehicleSceneCode(code,types,plan){');
 const validationEnd=source.indexOf('function validateNaviBikeSceneCode(code){',validationStart);
 assert.ok(validationStart>=0&&validationEnd>validationStart);
 const validate=new Function(source.slice(validationStart,validationEnd)+';return validateNaviVehicleSceneCode;')();
 const valid='function drawEnvironment(){ctx.fillRect(0,0,width,height);}function drawScene(){drawEnvironment();}drawScene();';
 assert.equal(validate(valid,['bicycle']),valid,'the generic Canvas entry points remain valid without a semantic entity contract');
 const naviVehicle='function drawEnvironment(){ctx.fillRect(0,0,width,height);}function drawEntity_bicycle_1(){ctx.beginPath();ctx.arc(100,400,30,0,Math.PI*2);ctx.stroke();}function drawScene(){drawEnvironment();drawEntity_bicycle_1();}drawScene();';
 assert.equal(validate(naviVehicle,['bicycle']),naviVehicle,'NAVI is allowed to author complete vehicle geometry in Canvas');
 assert.throws(()=>validate('function drawScene(){ctx.fillRect(0,0,width,height);}drawScene();',['bicycle']),/drawEnvironment/);
 assert.throws(()=>validate(valid+'function drawCyclist(){ctx.fillRect(1,1,2,2);}', ['bicycle']),/شخصیت نباید/);
 assert.ok(source.includes('validateNaviVehicleSceneCode(code,types,plan)'),'each scene must be checked against its semantic plan');
});;
test('four-vehicle NAVI uses a separate semantic-plan request and an isolated Canvas-code request',()=>{
 assert.ok(source.includes('canvasCode:false,graphicDesignPlan:true'));
 assert.ok(source.includes('canvasCode:true,canvasScene:true'));
 assert.ok(source.includes('NavaCanvasDesignPipeline.createStill'));
 assert.ok(source.includes('const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),90000);'),'each NAVI phase must own its own bounded request timeout');
 assert.ok(source.includes('این مهلت برای هر مرحله جداگانه است'),'timeout failures must explain which phase stopped instead of exposing an unreasoned AbortError');
 assert.ok(!source.includes('controller.abort(),140000'),'a single timeout must not cancel the entire multi-stage design flow');
 const worker=fs.readFileSync(path.join(root,'modules/navi.js'),'utf8');
 assert.ok(worker.includes('const isCanvasSceneRequest = isCanvasCodeRequest && input.canvasScene === true;'));
 assert.ok(worker.includes('const pageContext = input.directVideoCoverageEvidenceReview') && worker.includes(': isCanvasSceneRequest'));
 assert.ok(worker.includes('ctx,time,width,height,Math'));
 assert.ok(worker.includes('DIRECT CANVAS CODE OVERRIDE'));
 assert.ok(worker.includes('const isCanvasCodeRequest = input.canvasCode === true && page === "graphicDesignPage";'));
});
test('vehicle character parser normalizes NAVI age aliases and numeric ages',()=>{
 const start=source.indexOf('function extractNaviVehicleCharacters(code){');
 const end=source.indexOf('function stripNaviVehicleCharacterMarker(code){',start);
 assert.ok(start>=0&&end>start);
 const vm=require('node:vm');const rigWindow={};vm.runInNewContext(fs.readFileSync(path.join(root,'experiments/vehicles-src/vehicle-rig-engine.js'),'utf8'),{window:rigWindow});const extract=new Function('window',source.slice(start,end)+';return extractNaviVehicleCharacters;')(rigWindow);
 const actor={vehicleType:'car',x:420,y:400,scale:1,height:1,weight:1,gender:'female',faceShape:'oval',noseStyle:'small',browStyle:'normal',mouthStyle:'normal',mood:'neutral',eyeStyle:'normal',hairStyle:'long',profile:'right',skinColor:'#f1c7a5',hairColor:'#38251f',shirtColor:'#2563eb',pantsColor:'#263449',glasses:false,hat:false};
 const vehicle={id:'v1',vehicleType:'car',position:{x:300,y:280,width:360,height:170}};
 const marker=(item,vehicleItem={...vehicle,vehicleType:item.vehicleType||'car'})=>'/*NAVA_VEHICLE_CHARACTER_V1:'+JSON.stringify({rigs:[{id:vehicleItem.id,vehicleId:vehicleItem.id,riderId:'r1',vehicleType:vehicleItem.vehicleType,vehicle:vehicleItem,actor:{...item,vehicleId:vehicleItem.id,riderId:'r1'}}],actors:[{...item,vehicleId:vehicleItem.id,riderId:'r1'}],vehicles:[vehicleItem]})+'*/';
 const parseAge=age=>extract(marker({...actor,age})).actors[0].age;
 for(const [input,expected] of [['adult','adult'],['young adult','adult'],['middle-aged','adult'],['child','child'],['teenager','child'],['senior','older'],['elderly','older'],[12,'child'],[35,'adult'],[72,'older']])assert.equal(parseAge(input),expected,String(input));
 assert.equal(parseAge('unknown-stage'),'adult');
 const parseActor=overrides=>extract(marker({...actor,...overrides})).actors[0];
 const repaired=parseActor({age:undefined,mouthStyle:'smiling',x:'not-a-number',y:9999,scale:'bad',height:9,weight:-4});
 assert.equal(repaired.age,'adult');
 assert.equal(repaired.mouthStyle,'normal');
 assert.equal(repaired.x,490);
 assert.equal(repaired.y,540);
 assert.equal(repaired.scale,.62);
 assert.equal(repaired.height,1.15);
 assert.equal(repaired.weight,.75);
 assert.equal(repaired.riderId,'r1','normalized actor data must preserve its paired rider identity');
 const rider=parseActor({vehicleType:'bicycle',age:'senior',storyRideRig:{type:'bad',x:'bad',w:-2}});
 assert.equal(rider.age,'older');
 assert.equal(rider.character.storyRideRig.type,'bicycle');
 assert.equal(rider.character.storyRideRig.w,20);
 const mismatch='/*NAVA_VEHICLE_CHARACTER_V1:'+JSON.stringify({rigs:[{riderId:'r1',vehicle:{...vehicle,id:'vehicle-2'},actor:{...actor,vehicleId:'vehicle-1',riderId:'r1'}}]})+'*/';
 assert.throws(()=>extract(mismatch),/شناسه یا نوع وسیله/);
 const anchored=parseActor({vehicleType:'bicycle',x:200,y:200,scale:1,seatAnchor:{x:515,floorY:402,scale:.61},storyRideRig:{x:390,y:300,w:150,h:95,unitScale:.7,floorY:402}});
 assert.ok(Math.abs(anchored.x-515)<.001);assert.ok(Math.abs(anchored.y-402)<.001);assert.equal(anchored.scale,.61);
 assert.ok(Math.abs(anchored.character.storyRideRig.floorY-anchored.y)<.001);
 const car=parseActor({vehicleType:'car',x:400,y:400,seatAnchor:{x:430,floorY:420,scale:.65},cabinClip:{x:360,y:250,w:130,h:150}});
 assert.equal(car.x,430);assert.equal(car.y,420);assert.deepEqual(JSON.parse(JSON.stringify(car.character.cabinClip)),{x:360,y:250,w:130,h:150});
 const oversized=parseActor({vehicleType:'motorcycle',scale:2});
 assert.equal(oversized.scale,.78);

});
test('vehicle scene planning binds each rider to a real vehicle support and fixed geometry',()=>{
 assert.ok(engineSource.includes('function drawVehicle(ctx,vehicle,t,options={})'));
 assert.ok(source.includes('موتور محلی فقط هندسه نقاط تماس و رندر شخصیت را فراهم می‌کند، نه شکل ظاهری وسیله'));
 assert.ok(engineSource.includes('Vehicle bounds are the single source of truth'));
 assert.ok(engineSource.includes('motionOffset'));
 assert.ok(plannerSource.includes('seatAnchor')&&plannerSource.includes('cabinClip'));
 assert.ok(plannerSource.includes('storyRideRig'));
 assert.ok(plannerSource.includes('buildActor'));
 assert.ok(plannerSource.includes('supportPoint'));
});
test('missing or malformed NAVI character metadata falls back to one renderable rider instead of aborting the scene',()=>{
 const start=source.indexOf('function createNaviFallbackVehicleCharacters(request){');
 const end=source.indexOf('function stripNaviVehicleCharacterMarker(code){',start);
 assert.ok(start>=0&&end>start);
 const fallback=new Function(source.slice(start,end)+';return createNaviFallbackVehicleCharacters;')();
 const car=fallback('یک راننده داخل ماشین').actors;
 assert.equal(car.length,1);assert.equal(car[0].vehicleType,'car');assert.equal(car[0].pose,'drive');assert.equal(car[0].gender,'female');assert.ok(car[0].scale<=.76);assert.ok(car[0].character.cabinClip);
 const bike=fallback('یک دوچرخه‌سوار روی دوچرخه').actors[0];
 assert.equal(bike.vehicleType,'bicycle');assert.equal(bike.pose,'ride');assert.ok(bike.scale<=.76);assert.equal(bike.character.storyRideRig.type,'bicycle');assert.ok(Number.isFinite(bike.character.storyRideRig.floorY));
 const pair=fallback('یک موتورسیکلت و یک دوچرخه در جاده').actors;
 assert.equal(pair.length,2);assert.deepEqual(pair.map(a=>a.vehicleType),['motorcycle','bicycle']);assert.notEqual(pair[0].x,pair[1].x);
 const missing='ctx.fillStyle="#87b9df";ctx.fillRect(0,0,width,height);';
 const markerStart=source.indexOf('function extractNaviVehicleCharacters(code){');
 const markerEnd=source.indexOf('function stripNaviVehicleCharacterMarker(code){',markerStart);
 const extract=new Function(source.slice(markerStart,markerEnd)+';return extractNaviVehicleCharacters;')();
 assert.throws(()=>extract(missing),/مشخصات شخصیت/);
 assert.equal(fallback('صحنه با یک شخصیت').actors.length,1);
});
test('NAVI builds a semantic scene plan first, then composes safe Canvas code from that plan',()=>{
 assert.ok(source.includes('function validateNaviCanvasCode(code)'));
 assert.ok(source.includes('function extractNaviCanvasCode(reply)'));
 assert.ok(source.includes('NavaCanvasDesignPipeline.createStill'));
 assert.ok(source.includes('NavaVehicleScenePlanner.buildPrompt'));
 assert.ok(source.includes('NavaCanvasCompositionBrain.assessVisualPlan'));
 assert.ok(plannerSource.includes('schema=nava.visual.scene-plan.v1'));
 assert.ok(plannerSource.includes('vehicleId'));
 assert.ok(source.includes('خروجی فقط JavaScript خام و قابل اجرا'));
 assert.ok(source.includes('شخصیت انسانی را در کد رسم نکن'));
 assert.ok(source.includes('۹۶۰×۵۴۰'));
 assert.ok(source.includes('حداکثر ۴۰ تکرار'));
 assert.ok(source.includes('createLinearGradient'));
 assert.ok(source.includes('function tokenizeNaviCanvasCode(source)'));
 assert.ok(source.includes('literalArrayLengths'));
 assert.ok(source.includes('new Function("ctx","time","width","height","Math"'));
 assert.ok(source.includes('JSON.parse(value)'));
 assert.ok(source.includes('source.length>40000'));
 assert.ok(!source.includes('<svg'));
 assert.ok(!source.includes('createElementNS'));
});
test('Canvas validator accepts bounded loops over statically declared literal arrays',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 const helpers=new Function(source.slice(start,end)+';return {extractNaviCanvasCode,validateNaviCanvasCode};')();
 const validate=helpers.validateNaviCanvasCode;
 const code="const points=[1,2,3];for(let i=0;i<points.length;i++){ctx.fillRect(i,0,2,2);}ctx.fillRect(1,1,2,2);ctx.fillRect(2,2,2,2);ctx.fillRect(3,3,2,2);ctx.fillRect(4,4,2,2);ctx.fillRect(5,5,2,2);";
 assert.equal(validate(code),code);
 assert.throws(()=>validate("const items=width;for(let i=0;i<items.length;i++){ctx.fillRect(i,0,1,1);}ctx.fillRect(1,1,1,1);ctx.fillRect(2,2,1,1);ctx.fillRect(3,3,1,1);ctx.fillRect(4,4,1,1);ctx.fillRect(5,5,1,1);"),/حلقه باید شمارنده مشخص/);
});
test('Canvas response extraction tolerates code fences and short natural-language wrappers',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 const helpers=new Function(source.slice(start,end)+';return {extractNaviCanvasCode,validateNaviCanvasCode};')();
 const good="ctx.fillStyle='#cc0000';ctx.beginPath();ctx.moveTo(10,10);ctx.lineTo(200,20);ctx.lineTo(100,120);ctx.closePath();ctx.fill();ctx.fillRect(20,20,30,40);";
 assert.equal(helpers.extractNaviCanvasCode("```javascript\n"+good+"\n```"),good);
 assert.equal(helpers.extractNaviCanvasCode("کد Canvas: "+good+"\nتوضیح: پایان"),good);
 assert.equal(helpers.validateNaviCanvasCode("کد زیر:\n"+good),good);
 const objectCode="function solveIK(){return {jx:12,jy:24,ex:36,ey:48};}const leg=solveIK();ctx.beginPath();ctx.moveTo(leg.jx,leg.jy);ctx.lineTo(leg.ex,leg.ey);ctx.stroke();ctx.fillRect(0,0,10,10);ctx.beginPath();ctx.arc(20,20,5,0,Math.PI);ctx.fill();ctx.strokeRect(30,30,10,10);";
 assert.equal(helpers.validateNaviCanvasCode(objectCode),objectCode);
 assert.throws(()=>helpers.validateNaviCanvasCode("const item={jx:1};ctx.unknownProperty=1;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(1,1);ctx.stroke();ctx.fillRect(0,0,1,1);ctx.arc(1,1,1,0,1);"),/Canvas|ویژگی/);

 assert.equal(helpers.extractNaviCanvasCode("کد نهایی: "+good),good);
 assert.equal(helpers.extractNaviCanvasCode("پاسخ:\n\x60\x60\x60canvas 2d\nکد نهایی:\n"+good+"\n\x60\x60\x60"),good);
 assert.equal(helpers.extractNaviCanvasCode(JSON.stringify({code:good,language:"javascript"})),good);
 assert.throws(()=>helpers.validateNaviCanvasCode(helpers.extractNaviCanvasCode(JSON.stringify({blueprint:[{x:1,y:2}]}))));
 assert.throws(()=>helpers.extractNaviCanvasCode("خطای نویسه فارسی بررسی شد و کد خالص و معتبر JavaScript است؛ طراحی کامل آماده شد."),/فاقد کد اجرایی قابل تشخیص/);
 assert.throws(()=>helpers.extractNaviCanvasCode("کد کامل و استاندارد انیمیشن دوچرخه‌سواری به همراه حرکت طبیعی آماده است."),/فاقد کد اجرایی قابل تشخیص/);
 assert.throws(()=>helpers.extractNaviCanvasCode("کد کامل و استاندارد انیمیشن دوچرخه‌سواری به همراه حرکت طبیعی آماده است."),/فاقد کد اجرایی قابل تشخیص/);

});
test('Canvas code extraction accepts wrapped code before the single plan-aware repair pass',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 const helper=new Function(source.slice(start,end)+';return {extractNaviCanvasCode};')();
 const code="ctx.fillStyle='#123456';ctx.fillRect(0,0,width,height);ctx.beginPath();ctx.moveTo(1,1);ctx.lineTo(20,1);ctx.lineTo(20,20);ctx.closePath();ctx.fill();";
 const fence=String.fromCharCode(96).repeat(3);
 assert.equal(helper.extractNaviCanvasCode(fence+'javascript\n'+code+'\n'+fence),code);
 assert.equal(helper.extractNaviCanvasCode("کد Canvas: "+code+"\nتوضیح: پایان"),code);
 assert.ok(source.includes('repair:async(prompt,code,error,session,plan)=>'));
 assert.ok(source.includes('کد رسم قبلی با اعتبارسنجی یا اجرای واقعی Canvas رد شد'));
 assert.ok(source.includes('NavaVehicleScenePlanner.compact(plan)'));
});
test('NAVI repair is bounded and retains the validated semantic plan',()=>{
 assert.ok(designPipelineSource.includes('const repaired=await o.repair(code,error)'));
 assert.ok(source.includes('repair:async(prompt,code,error,session,plan)=>'));
 assert.ok(source.includes('کد رسم قبلی با اعتبارسنجی یا اجرای واقعی Canvas رد شد'));
 assert.ok(source.includes('JSON.stringify(window.NavaVehicleScenePlanner.compact(plan))'));
 assert.doesNotMatch(source,/repairAttempt<=3/);
});
test('Canvas tokenizer recognizes regex literals at control-flow statement starts without confusing division',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 const tokenize=new Function(source.slice(start,end)+';return tokenizeNaviCanvasCode;')();
 for(const sample of [
  "if(true) /wheel\\\\d+/i;",
  "if(false){}else /wheel\\\\d+/i;",
  "for(let i=0;i<1;i++) /wheel\\\\d+/i;",
  "const result=1 * /wheel\\\\d+/i;",
  "if(true){} /wheel\\\\d+/i;",
  "function draw(){ctx.fillRect(0,0,1,1);} /wheel\\\\d+/i;",
  "if(true){ctx.fillRect(0,0,1,1);}else{} /wheel\\\\d+/i;",
  "if(true){if(false){ctx.fillRect(0,0,1,1);}} /wheel\\\\d+/i;",
  "if(true){} /* block boundary */ /wheel\\\\d+/i;"
 ])assert.ok(tokenize(sample).some(token=>token.type==='regex'),sample);
 const division=tokenize('if(true) value / 2;');
 assert.ok(division.some(token=>token.type==='op'&&token.value==='/'));
});
test('Canvas regex context ignores delimiter characters inside string tokens',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 const tokenize=new Function(source.slice(start,end)+';return tokenizeNaviCanvasCode;')();
 for(const sample of [
  'const label=")";const pattern=/\\\\d+/;',
  'const label="}";const pattern=/\\\\d+/;',
  'const label="(";const pattern=/\\\\d+/;',
  'const label="{";const pattern=/\\\\d+/;',
  'const label=") } (";if(true){} /wheel\\\\d+/i;',
  'function draw(){const label="} )";ctx.fillRect(0,0,1,1);} /wheel\\\\d+/i;'
 ])assert.ok(tokenize(sample).some(token=>token.type==='regex'),sample);
});
test('Canvas response extraction strips Persian prose even when it shares the code line',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('function tokenizeNaviCanvasCode(source){',start);
 const extract=new Function(source.slice(start,end)+';return extractNaviCanvasCode;')();
 const code="ctx.fillStyle='#123456';ctx.fillRect(0,0,width,height);ctx.beginPath();ctx.moveTo(1,1);ctx.lineTo(20,1);ctx.lineTo(20,20);ctx.closePath();ctx.fill();";
 for(const prefix of ['کد زیر را اجرا کن: ','در ادامه کد طراحی NAVI: ','پاسخ نهایی: ']){
  assert.equal(extract(prefix+code),code);
  assert.equal(extract(prefix+'\n'+code),code);
 }
});
test('Canvas response extraction strips Persian code-introduction prose before tokenization',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('function tokenizeNaviCanvasCode(source){',start);
 const extract=new Function(source.slice(start,end)+';return extractNaviCanvasCode;')();
 const code="ctx.fillStyle='#123456';ctx.fillRect(0,0,width,height);ctx.beginPath();ctx.moveTo(1,1);ctx.lineTo(20,1);ctx.lineTo(20,20);ctx.closePath();ctx.fill();";
 for(const prefix of ['کد نهایی NAVI:','کد طراحی:','در ادامه کد Canvas آمده است:']){
  assert.equal(extract(prefix+"\n"+code),code);
 }
});
test('Canvas code is executed only in an opaque sandbox with restrictive CSP',()=>{
 assert.ok(source.includes('setAttribute("sandbox","allow-scripts")'));
 assert.ok(source.includes('default-src'));
 assert.ok(source.includes('connect-src'));
 assert.ok(source.includes('event.origin!=="null"'));
 assert.ok(source.includes('const safeCtx=new Proxy(raw'));
 assert.ok(source.includes('methods.has(key)'));
 assert.ok(source.includes('new Function'));
 assert.ok(source.includes('unsafe-eval'));
 assert.ok(source.includes('unsafe-eval'));
 assert.ok(source.includes('props.has(key)'));
});
test('Canvas code validator accepts bounded functions, arrays, branches, loops and gradients',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 const validate=new Function(source.slice(start,end)+';return validateNaviCanvasCode;')();
 const advanced=`function drawLeaf(x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
 const points=[[80,200],[150,180],[220,210],[300,190]];
 const sky=ctx.createLinearGradient(0,0,0,height);sky.addColorStop(0,'#88ccee');sky.addColorStop(1,'#224466');
 ctx.fillStyle='#123456';ctx.fillRect(0,0,width,height);ctx.fillStyle=sky;ctx.fillRect(0,0,40,40);ctx.fillRect(0,height-20,width,20);
 for(let i=0;i<4;i++){if(i<points.length){drawLeaf(points[i][0],points[i][1],8);}}`;
 assert.equal(validate(advanced),advanced);
});
test('Canvas validator accepts common safe fixed-bound incrementing loop forms',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 const validate=new Function(source.slice(start,end)+';return validateNaviCanvasCode;')();
 const base="ctx.fillStyle='#cc0000';ctx.beginPath();ctx.moveTo(10,10);ctx.lineTo(200,20);ctx.lineTo(100,120);ctx.closePath();ctx.fill();ctx.fillRect(20,20,30,40);";
 for(const loop of [
  "for(let i=0;i<8;i++){ctx.fillRect(i,0,1,1);}",
  "for(let i=0;i<=8;i++){ctx.fillRect(i,0,1,1);}",
  "for(let i=0;i<8;i+=1){ctx.fillRect(i,0,1,1);}",
  "for(let i=0;i<8;i=i+1){ctx.fillRect(i,0,1,1);}",
  "for(var i=0;i<8;i++){ctx.fillRect(i,0,1,1);}"
 ])assert.equal(validate(base+loop),base+loop,loop);
 for(const loop of [
  "for(let i=0;i<41;i++){ctx.fillRect(i,0,1,1);}",
  "for(let i=0;i<8;i+=2){ctx.fillRect(i,0,1,1);}",
  "for(let i=0;i<8;i--){ctx.fillRect(i,0,1,1);}",
  "for(let i=0;i<points.length;i++){ctx.fillRect(i,0,1,1);}",
  "for(let i=0;i<8;i++){i++;ctx.fillRect(i,0,1,1);}"
 ])assert.throws(()=>validate(base+loop),undefined,loop);
});
test('Canvas function-body validation ignores brace characters inside string and regex tokens',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 const validate=new Function(source.slice(start,end)+';return validateNaviCanvasCode;')();
 const code=`function drawLabel(){ctx.fillStyle="#ffffff";ctx.fillText("{",10,10);ctx.fillText("}",20,20);}
 const pattern=/wheel\\d{2,4}/i;
 ctx.fillStyle="#123456";ctx.fillRect(0,0,width,height);
 ctx.beginPath();ctx.moveTo(10,10);ctx.lineTo(30,10);ctx.lineTo(20,30);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.arc(50,50,12,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.rect(60,60,20,20);ctx.stroke();
 drawLabel();`;
 assert.equal(validate(code),code);
});
test('Canvas validator permits the safe typeof operator while still blocking forbidden globals',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 const validate=new Function(source.slice(start,end)+';return validateNaviCanvasCode;')();
 const code='function drawScene(){if(typeof time==="number"){ctx.fillStyle="#123456";ctx.fillRect(0,0,width,height);ctx.beginPath();ctx.moveTo(1,1);ctx.lineTo(20,1);ctx.lineTo(20,20);ctx.closePath();ctx.fill();ctx.beginPath();ctx.arc(30,30,8,0,Math.PI*2);ctx.stroke();}else{ctx.fillRect(1,1,2,2);}}drawScene();';
 assert.equal(validate(code),code,'typeof on an already-declared safe local must pass the restricted grammar');
 assert.throws(()=>validate(code+'typeof window;'),/دسترسی یا دستور ناامن در کد NAVI شناسایی شد: window/);
 assert.throws(()=>validate(code+'typeof missingValue;'),/شناسه تعریف‌نشده یا دسترسی سراسری در کد: missingValue/);
});
test('Canvas code validator rejects browser access, unbounded loops, recursion and unknown APIs',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 assert.ok(start>=0&&end>start);
 const validate=new Function(source.slice(start,end)+';return validateNaviCanvasCode;')();
 const good="ctx.fillStyle='#cc0000';ctx.beginPath();ctx.moveTo(10,10);ctx.lineTo(200,20);ctx.lineTo(100,120);ctx.closePath();ctx.fill();ctx.fillRect(20,20,30,40);";
 assert.equal(validate(good),good);
 const regexCode=good+"const angle=Math.acos(0.5);const pattern=/wheel\\\\d+/i;ctx.rotate(angle);";
 assert.equal(validate(regexCode),regexCode);
 assert.throws(()=>validate(good+String.fromCharCode(92)+"\n2;"));
 assert.throws(()=>validate(good+String.fromCharCode(92)+"x"));
 assert.throws(()=>validate(good+"Math.constructor(1);"));
 for(const bad of [
  good+'window.localStorage.getItem("x");',
  good+'while(true){}',
  good+'for(let i=0;i<1000;i++){ctx.fillRect(i,0,1,1);}',
  good+'const f=()=>ctx.fillRect(0,0,1,1);',
  good+'function spin(){spin();}',
  good+'parent.postMessage("bad","*");',
  good+'const key="constructor";const values=[];values[key][key]("return 1")();',
  good+'eval("alert(1)")',
  good+'ctx.canvas.width=999999;',
  good+'ctx.drawImage(document.body,0,0);',
  good+'new Image();',
  good+'ctx.unknownMethod();'
 ])assert.throws(()=>validate(bad));
});
test('NAVI sandbox renders immediately and receives animation ticks from the visible parent renderer',()=>{
 assert.ok(source.includes('const renderFrame=async nextTime=>'));
 assert.ok(source.includes('renderFrame(0)','the first frame must not depend on requestAnimationFrame in a hidden iframe'));
 assert.ok(source.includes('navi:vehicle-code-tick'),'the visible parent renderer must drive animation time');
 assert.ok(source.includes('event.data.type==="tick"'),'sandbox must accept parent-driven animation ticks');
 assert.ok(!source.includes('requestAnimationFrame(tick)'),'hidden sandbox animation must not rely on throttled iframe RAF');
});
test('custom Canvas output is passed as frames; no blueprint renderer remains',()=>{
 assert.ok(source.includes("navi:vehicle-code-start"));
 assert.ok(source.includes("navi:vehicle-code-frame"));
 assert.ok(source.includes("ctx.drawImage(frame,x,y,w,h)"));
 assert.ok(source.includes("drawCustomVehicle(x,y,w,h)"));
 assert.doesNotMatch(source,/vehicleBlueprint|validateVehicleBlueprint|navi:vehicle-plan/);
 assert.ok(!source.includes('eval('));
 assert.ok(!source.includes('.innerHTML ='));
});

test('default bicycle preview preserves its original manual renderer; NAVI designs only after the design button is used',()=>{
 const bikeStart=source.indexOf('function drawBike(');
 const bikeEnd=source.indexOf('function drawScooter(',bikeStart);
 assert.ok(bikeStart>=0&&bikeEnd>bikeStart);
 const bike=source.slice(bikeStart,bikeEnd);
 assert.ok(bike.includes('wheelR=26')&&bike.includes('cx-46')&&bike.includes('cx+48'),'the original default bicycle wheelbase and scale must remain unchanged');
 assert.ok(bike.includes('const backLeg=solveIK')&&bike.includes('const frontLeg=solveIK'),'the original two pedal-linked legs must remain unchanged');
 assert.ok(bike.includes('const arm=solveIK')&&!bike.includes('const farArm=solveIK')&&!bike.includes('const nearArm=solveIK'),'the default manual rider must not be replaced by the NAVI-generated rider');
 assert.ok(source.includes("designButton.addEventListener(\"click\",designWithNavi)"),'NAVI scene generation must remain attached to the explicit design button');
});
test('Canvas lexer reports the exact location and nearby source for unknown characters',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 const tokenize=new Function(source.slice(start,end)+';return tokenizeNaviCanvasCode;')();
 assert.throws(()=>tokenize("ctx.fillRect(0,0,1,1); \u06a9"),/موقعیت 23.*بخش کد/);
});
test('plan and code stages use separate bounded repair rules',()=>{
 assert.ok(source.includes('for(let attempt=0;attempt<2;attempt++)'));
 assert.ok(source.includes('خطای دقیق نقشه قبلی'));
 assert.ok(source.includes('کد رسم قبلی با اعتبارسنجی یا اجرای واقعی Canvas رد شد'));
 assert.ok(designPipelineSource.includes('const repaired=await o.repair(code,error)'));
});
test('NAVI uses one bounded repair after semantic planning instead of repeated code retries',()=>{
 assert.ok(designPipelineSource.includes('const repaired=await o.repair(code,error)'));
 assert.ok(source.includes('repair:async(prompt,code,error,session,plan)=>'));
 assert.ok(source.includes('for(let attempt=0;attempt<2;attempt++)'));
 assert.doesNotMatch(source,/repairAttempt<=3/);
 assert.ok(source.includes('هیچ بک‌اسلش، رشته قالبی یا رشته چندخطی استفاده نکن'));
});;

test('Canvas loop validation ignores the word for inside string literals and comments',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 const validate=new Function(source.slice(start,end)+';return validateNaviCanvasCode;')();
 const base="ctx.fillStyle='#cc0000';ctx.beginPath();ctx.moveTo(10,10);ctx.lineTo(200,20);ctx.lineTo(100,120);ctx.closePath();ctx.fill();ctx.fillRect(20,20,30,40);";
 const wrapped=base+'const label="for(let i=0;i<99;i++){bad()}"; // for(let i=0;i<99;i++) is documentation only';
 assert.equal(validate(wrapped),wrapped);
});
test('Canvas response extraction unwraps nested service JSON envelopes',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 const extract=new Function(source.slice(start,end)+';return extractNaviCanvasCode;')();
 const code="ctx.fillStyle='#123456';ctx.fillRect(0,0,width,height);ctx.beginPath();ctx.moveTo(1,1);ctx.lineTo(20,1);ctx.lineTo(20,20);ctx.closePath();ctx.fill();";
 const wrapped=JSON.stringify({choices:[{message:{content:JSON.stringify({output:{text:code}})}}]});
 assert.equal(extract(wrapped),code);
});
test('Canvas tokenizer rejects multiline and unterminated strings with actionable diagnostics',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 const tokenize=new Function(source.slice(start,end)+';return tokenizeNaviCanvasCode;')();
 assert.throws(()=>tokenize('const label="unfinished'),/رشته متنی کد بسته نشده است.*موقعیت/);
 assert.throws(()=>tokenize('const label="first\nsecond";'),/رشته متنی کد نباید از خط عبور کند/);
});
test('NAVI vehicle prompt locks road orientation and prevents detached duplicate car wheels',()=>{
 assert.ok(source.includes('محور طولی جاده دقیقاً افقی و موازی محور چرخ‌ها باشد'));
 assert.ok(source.includes('سطح آسفالت در نیمه پایین قاب و زیر خودرو قرار بگیرد'));
 assert.ok(source.includes('نقطه گریز را در افق بالای جاده قرار بده'));
 assert.ok(source.includes('دقیقاً دو لاستیک قابل مشاهده رسم کن'));
 assert.ok(source.includes('هیچ لاستیک سوم/چهارم، چرخ شناور، لاستیک جدا از بدنه'));
 assert.ok(source.includes('چرخ‌ها را فقط یک‌بار رسم کن'));
});
test('NAVI plan-first prompt enforces natural sky colors and complete first-frame assets',()=>{
 assert.ok(source.includes('آسمان روز آبی طبیعی و شب سرمه‌ای باشد'));
 assert.ok(source.includes('آسمان روز آبی طبیعی و شب سرمه‌ای باشد'));
 assert.ok(source.includes('طراحی باید از فریم اول کامل، خوانا، متناسب و از نظر بصری قابل تشخیص باشد'));
 assert.ok(source.includes('NavaCanvasCompositionBrain.assessVisualPlan'));
 assert.ok(plannerSource.includes('جاده به‌تنهایی محیط نیست'));
});

test('vehicle riders use distinct Character & Board identities through the shared human renderer',()=>{
 assert.ok(source.includes('NavaStageHumanRenderer'));
 assert.ok(source.includes('شخصیت انسانی را در کد رسم نکن'));
 for(const phrase of ["car:{gender:'female',age:'adult',hairStyle:'long'","motorcycle:{gender:'male',age:'adult',hairStyle:'short'","bicycle:{gender:'androgynous',age:'adult'","scooter:{gender:'female',age:'adult',hairStyle:'curly'"])assert.ok(engineSource.includes(phrase),phrase);
 assert.ok(plannerSource.includes('راننده خودرو پشت شیشه کابین'));
 assert.ok(plannerSource.includes('faceShape')&&plannerSource.includes('hairStyle'));
});
