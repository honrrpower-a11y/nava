const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const names=['part0.txt','part1.txt','part2.txt','part3.txt','part4.txt'];
const source=names.map(n=>fs.readFileSync(path.join(root,'experiments/vehicles-src',n),'utf8')).join('');
test('assembled vehicle lab scripts parse',()=>{
 const scripts=source.split('<script>').slice(1).map(s=>s.split('</script>')[0]);
 assert.equal(scripts.length,2);
 for(const script of scripts)new Function(script);
});
test('manual vehicle fallback keeps the car driver visible and motorcycle front geometry complete',()=>{
 assert.ok(source.includes('if(state.driverVisible!==false)'),'car fallback driver must render even when NAVI character actors are present');
 assert.ok(source.includes("actor.vehicleType==='car'?{...actor,y:actor.y+12}:actor"),'car driver anchor must be lowered slightly without moving other vehicle riders');
 assert.ok(source.includes('clip.y-48')&&source.includes('clip.h+48'),"the car cabin clip must leave room above the windshield for the driver's head");
 assert.ok(source.includes('const frontX=cx+48,frontY=groundY-24,steerX=cx+30'),'motorcycle must define front fork geometry tied to the front wheel');
 assert.ok(source.includes('ctx.arc(frontX,frontY,27'),'the front assembly must be part of the motorcycle renderer');
 assert.ok(source.includes('ctx.arc(frontX,frontY,27'),'front mudguard must follow the front wheel');
 assert.ok(source.includes('ctx.ellipse(cx+48,groundY-57+bounce,8,6'),'front headlight must be visible');
});
test('NAVI recognizes Persian bicycle spelling variants and rejects road-only code',()=>{
 const start=source.indexOf('function naviRequestAsksForBike(');
 const end=source.indexOf('function validateNaviBikeSceneCode(code){',start);
 assert.ok(start>=0&&end>start);
 const detect=new Function(source.slice(start,end)+';return naviRequestAsksForBike;')();
 for(const phrase of ['دوچرخه سواری','دوچرخه‌سواری','دوچرخه','دوجرخه سواری','دوجرخه‌سواری','bicycle riding','bike ride'])assert.equal(detect(phrase),true,phrase);
 assert.equal(detect('موتورسیکلت'),false);
 const validationStart=end;
 const validationEnd=source.indexOf('let manualVehicleReferences=',validationStart);
 const validate=new Function(source.slice(validationStart,validationEnd)+';return validateNaviBikeSceneCode;')();
 const valid='function drawBicycle(){ctx.beginPath();ctx.arc(10,10,5,0,Math.PI*2);ctx.stroke();}function drawCyclist(){ctx.fillRect(1,1,2,2);}function drawScene(){drawBicycle();drawCyclist();}drawScene();';
 assert.equal(validate(valid),valid);
 assert.throws(()=>validate('function drawRoad(){ctx.fillRect(0,0,width,height);}drawRoad();'),/drawBicycle.*drawCyclist/);
 assert.ok(source.includes('if(asksForBike)validateNaviBikeSceneCode(code)'),'bike-only output must be structurally checked before execution');
});
test('four-vehicle NAVI requests use the dedicated animated Canvas-code API mode',()=>{
 assert.ok(source.includes('canvasCode:true,canvasScene:true'),'the browser must explicitly select the server Canvas-code response mode');
 const worker=fs.readFileSync(path.join(root,'modules/navi.js'),'utf8');
 assert.ok(worker.includes('const isCanvasSceneRequest = isCanvasCodeRequest && input.canvasScene === true;'));
 assert.ok(worker.includes('const pageContext = isCanvasSceneRequest'));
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
 const parseAge=age=>extract('/*NAVA_VEHICLE_CHARACTER_V1:'+JSON.stringify({actors:[{...actor,age}]})+'*/').actors[0].age;
 for(const [input,expected] of [['adult','adult'],['young adult','adult'],['middle-aged','adult'],['child','child'],['teenager','child'],['senior','older'],['elderly','older'],[12,'child'],[35,'adult'],[72,'older']])assert.equal(parseAge(input),expected,String(input));
 assert.equal(parseAge('unknown-stage'),'adult');
 const parseActor=overrides=>extract('/*NAVA_VEHICLE_CHARACTER_V1:'+JSON.stringify({actors:[{...actor,...overrides}]})+'*/').actors[0];
 const repaired=parseActor({age:undefined,mouthStyle:'smiling',x:'not-a-number',y:9999,scale:'bad',height:9,weight:-4});
 assert.equal(repaired.age,'adult');
 assert.equal(repaired.mouthStyle,'normal');
 assert.equal(repaired.x,490);
 assert.equal(repaired.y,540);
 assert.equal(repaired.scale,.62);
 assert.equal(repaired.height,1.15);
 assert.equal(repaired.weight,.75);
 const rider=parseActor({vehicleType:'bicycle',age:'senior',storyRideRig:{type:'bad',x:'bad',w:-2}});
 assert.equal(rider.age,'older');
 assert.equal(rider.character.storyRideRig.type,'bicycle');
 assert.equal(rider.character.storyRideRig.w,20);
 const anchored=parseActor({vehicleType:'bicycle',x:200,y:200,scale:1,seatAnchor:{x:515,floorY:402,scale:.61},storyRideRig:{x:390,y:300,w:150,h:95,unitScale:.7,floorY:402}});
 assert.ok(Math.abs(anchored.x-452.4)<.001);assert.ok(Math.abs(anchored.y-393.1)<.001);assert.equal(anchored.scale,.61);
 assert.ok(Math.abs(anchored.character.storyRideRig.floorY-anchored.y)<.001);
 const car=parseActor({vehicleType:'car',x:400,y:400,seatAnchor:{x:430,floorY:420,scale:.65},cabinClip:{x:360,y:250,w:130,h:150}});
 assert.equal(car.x,430);assert.equal(car.y,420);assert.deepEqual(JSON.parse(JSON.stringify(car.character.cabinClip)),{x:360,y:250,w:130,h:150});
 const oversized=parseActor({vehicleType:'motorcycle',scale:2});
 assert.equal(oversized.scale,.78);

});
test('vehicle scene prompt locks vehicle body to rider coordinates to prevent floating or driverless motion',()=>{
 assert.ok(source.includes('بدنه وسیله نقلیه و محل صندلی/زین باید در مختصات ثابت بمانند'));
 assert.ok(source.includes('خودرو را طوری طراحی کن که صندلی راننده در x=480 و floorY=430 باشد'));
 assert.ok(source.includes('بدنه ماشین را جابه‌جا نکن'));
 assert.ok(source.includes('seatAnchor')&&source.includes('cabinClip'),'the prompt must require a seat anchor and car cabin clipping geometry');
 assert.ok(source.includes('floorY:y'),'motorcycle and bicycle rig floor must match the seat anchor');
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
test('NAVI returns direct Canvas JavaScript, not a JSON blueprint',()=>{
 assert.ok(source.includes('function validateNaviCanvasCode(code)'));
 assert.ok(source.includes('function extractNaviCanvasCode(reply)'));
 assert.ok(source.includes('قرارداد نهایی خروجی — این دستور بر تمام توضیحات بالا اولویت دارد'),'the final prompt instruction must override explanatory prose');
 assert.ok(source.includes('پاسخ باید مستقیماً با کد شروع شود'),'NAVI must be explicitly instructed to return raw code first');
 assert.ok(source.includes('خطای قبلی یعنی به‌جای برنامه، متن توضیحی تولید کردی'),'prose-only replies must trigger a distinct compact code-only retry');
 assert.ok(source.includes('اولین دو دستور ctx.fillStyle=\\\"#87b9df\\\";'),'compact retry must require an unambiguous Canvas code prefix');
 assert.ok(source.includes('خروجی فقط کد اجرایی JavaScript'));
 assert.ok(source.includes('کل صحنه درخواستی را از صفر بساز'));
 assert.ok(source.includes('960×540'));
 assert.ok(source.includes('حداکثر ۴۰ تکرار برای هر حلقه'));
 assert.ok(source.includes('فراخوانی بازگشتی تابع مجاز نیست'));
 assert.ok(source.includes('createLinearGradient'));
 assert.ok(source.includes('function tokenizeNaviCanvasCode(source)'));
 assert.ok(source.includes('راننده داخل کابین و پشت شیشه'));
 assert.ok(!source.includes('function drawCar(g,x,y,w,h,color,t,driver)'));
 assert.ok(!source.includes('ctx.drawCar'));
 assert.ok(!source.includes('خودروی جانبی استاندارد'));
 assert.ok(!source.includes('"createRadialGradient","drawCar"'));
 assert.ok(source.includes('تمام هندسه را خودت و مستقل با مسیرهای Canvas طراحی کن'));
 assert.ok(source.includes('کوهستان را با خط‌الرأس چندلایه'));
 assert.ok(source.includes('حرکت از نظر فیزیکی قابل فهم و مستقل باشد'));
 assert.ok(source.includes('literalArrayLengths'),'literal arrays may use a statically derived, bounded loop limit');
 assert.ok(source.includes('repairAttempt<=3'),'NAVI must retry invalid code up to three times');
 assert.ok(source.includes('علت دقیق خطا'));
 assert.ok(source.includes('new Function("ctx","time","width","height","Math"'));
 assert.doesNotMatch(source,/vehicleBlueprint|validateVehicleBlueprint|drawCustomVehicle\\(t\\).*parts|<svg\\b|createElementNS/);
 assert.ok(source.includes('JSON.parse(value)'),'only a narrow JSON code-envelope is unwrapped before code validation');
 assert.ok(source.includes('bikeMessage'));
 assert.ok(source.includes('دوچرخه‌سوار کامل و کاملاً قابل‌مشاهده'));
 assert.ok(source.includes('دو بازو که هر دو به فرمان می‌رسند'));
 assert.ok(source.includes('حداقل ۲٫۴ برابر قطر چرخ'));
 assert.ok(source.includes('کد حداکثر ۲۴۰۰۰ نویسه'));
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
test('NAVI recognizes fenced and prose-wrapped executable code when preparing repair requests',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 const helper=new Function(source.slice(start,end)+';return {extractNaviCanvasCode};')();
 const hasRejectedCode=value=>{let found=false;if(typeof value==="string"){try{helper.extractNaviCanvasCode(value);found=true;}catch(_){}}return found;};
 const code="ctx.fillStyle='#123456';ctx.fillRect(0,0,width,height);ctx.beginPath();ctx.moveTo(1,1);ctx.lineTo(20,1);ctx.lineTo(20,20);ctx.closePath();ctx.fill();";
 assert.equal(hasRejectedCode(code),true);
 assert.equal(hasRejectedCode("```javascript\n"+code+"\n```"),true);
 assert.equal(hasRejectedCode("طرح آماده شد و در حال اجراست."),false);
 assert.ok(source.includes('قرارداد نهایی خروجی — این دستور بر تمام توضیحات بالا اولویت دارد'));
});
test('NAVI repair does not feed prose-only replies back as rejected JavaScript',()=>{
 assert.ok(source.includes("extractNaviCanvasCode(sourceText);hasRejectedCode=true"));
 assert.ok(source.includes('پاسخ قبلی NAVI فقط توضیح متنی بود و هیچ کد اجرایی Canvas نداشت'));
 assert.ok(source.includes('hasRejectedCode?sourceText:""'));
 assert.ok(source.includes('rawReply=await sendCanvasRequest(repairMessage)'));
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
test('NAVI repair requests include the exact raw rejected response, including prose-only replies',()=>{
 assert.ok(source.includes('let previousCode=rawReply'));
 assert.ok(source.includes('rawReply=await sendCanvasRequest(repairMessage)'));
 assert.ok(source.includes('code=extractNaviCanvasCode(rawReply)'));
 assert.ok(source.includes('makeRepairMessage(previousCode)'));
 assert.ok(source.includes('متن فارسی فقط داخل رشته کوتیشن‌دار باشد')||source.includes('خطای قبلی یعنی به‌جای برنامه، متن توضیحی تولید کردی'));
 assert.ok(source.includes('قرارداد نهایی خروجی — این دستور بر تمام توضیحات بالا اولویت دارد'));
 assert.ok(source.includes('این فقط بخش اطراف محل خطاست، نه کل کد'));
});
test('NAVI repair flow retries lexer and rendering failures up to three times with a backslash-specific correction',()=>{
 assert.ok(source.includes('repairAttempt<=3'));
 assert.ok(source.includes('هیچ بک‌اسلش، رشته چندخطی یا رشته قالبی ننویس'));
 assert.ok(source.includes('source.slice(Math.max(0,i-36)'));
});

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
test('NAVI prompt enforces natural sky colors and first-frame scene completeness',()=>{
 assert.ok(source.includes('قانون قطعی آسمان'));
 assert.ok(source.includes('برای آسمان از قرمز، صورتی، ارغوانی یا نارنجی استفاده نکن'));
 assert.ok(source.includes('تمام اشیا، شخصیت‌ها و کنش‌های صریح درخواست باید در اولین فریم حاضر'));
 assert.ok(source.includes('repairSpecificity'));
});

test('NAVI vehicle scenes use Character & Board quality and distinct human identities',()=>{
 const occurrences=(source.match(/سبک اجباری طراحی انسان، هم‌سطح بخش/g)||[]).length;
 assert.equal(occurrences,4,'general, bicycle, motorcycle and combined prompts must all carry the human-style directive');
 for(const phrase of ['دو چشم و مردمک، ابرو، بینی، دهان، گوش','نه آدمک خطی','هیچ دو نفری کپی هم نباشند','راننده خودرو زن بزرگسال با موی بلند','موتورسوار مرد بزرگسال با موی کوتاه','فرد سالمندتر با موهای خاکستری','اسکوترسوار جوان با مدل موی مجعد','اگر کاربر جنسیت، سن یا ظاهر مشخصی تعیین کرد'])assert.ok(source.includes(phrase),phrase);
 assert.ok(source.includes('راننده خودرو پشت شیشه'),'vehicle driver placement must remain physically correct');
});
