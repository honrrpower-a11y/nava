const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const os=require('node:os');
const path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const files=new Set([
 'experiments/navi-four-vehicles.html',
 'navi-character-stage.js',
 'experiments/vehicles-src/vehicle-rig-engine.js',
 'experiments/vehicles-src/vehicle-scene-planner.js',
 'canvas-composition-brain.js',
 'canvas-design-pipeline.js',
 ...['part0.txt','part1.txt','part2.txt','part3.txt','part4.txt'].map(n=>'experiments/vehicles-src/'+n)
]);
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function waitFor(fn,timeout=20000){const until=Date.now()+timeout;while(Date.now()<until){if(await fn())return;await delay(80);}throw new Error('Timed out waiting for isolated vehicle Canvas');}
async function main(){
 const chrome=process.env.CHROME_BIN||['chromium','google-chrome','chromium-browser'].find(x=>spawnSync(x,['--version'],{stdio:'ignore'}).status===0);
 assert.ok(chrome,'Chromium is required for the sandbox browser test');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'navi-vehicle-canvas-'));
 const server=http.createServer(async(req,res)=>{
  const name=decodeURIComponent((req.url||'/').slice(1).split('?')[0]);
  if(!files.has(name)){res.writeHead(404).end();return;}
  res.setHeader('content-type',name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.js')?'application/javascript; charset=utf-8':'text/plain; charset=utf-8');
  res.end(await fs.readFile(path.join(root,name)));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const proc=spawn(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:'ignore'});
 let ws;
 try{
  let port;
  await waitFor(async()=>{try{port=(await fs.readFile(path.join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0];return !!port;}catch{return false;}});
  const target=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');
  ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
  const pending=new Map();let id=0;
  ws.addEventListener('message',event=>{const message=JSON.parse(event.data);if(message.id&&pending.has(message.id)){const [resolve,reject]=pending.get(message.id);pending.delete(message.id);message.error?reject(Error(JSON.stringify(message.error))):resolve(message.result);}});
  const call=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++id,[resolve,reject]);ws.send(JSON.stringify({id,method,params}));});
  const evaluate=async expression=>{const result=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);return result.result.value;};
  await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
  await call('Network.setBlockedURLs',{urls:['https://*']});
  await call('Page.addScriptToEvaluateOnNewDocument',{source:`
   window.addEventListener('error',event=>{window.__naviRuntimeError=event.message;});
   if(window===window.top){
    localStorage.setItem('nava_navi_session','vehicle-fixture-token');
    localStorage.setItem('nava_navi_expiry',String(Date.now()+3600000));
    window.vehicleRequests=[];
    const nativeFetch=window.fetch.bind(window);
    window.fetch=async(url,options)=>{
     if(String(url).includes('/navi-chat')){
      const body=JSON.parse(options.body);window.vehicleRequests.push({url:String(url),body,authorization:options.headers?.Authorization||''});
      return {ok:true,status:200,json:async()=>({success:true,reply:window.vehicleFixtureReply})};
     }
     return nativeFetch(url,options);
    };
   }
  `});
  await call('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/experiments/navi-four-vehicles.html'});
  await waitFor(()=>evaluate('document.readyState==="complete" && !!document.querySelector("#scene") && !!document.querySelector("#designWithNaviBtn")'));
  await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  await delay(500);
  const riderPixels=await evaluate(`(()=>{const ctx=document.querySelector('#scene').getContext('2d'),data=ctx.getImageData(225,385,145,175).data,all=ctx.getImageData(0,0,1280,720).data;let blue=0,skin=0,allBlue=0,minX=1280,minY=720,maxX=0,maxY=0;for(let i=0;i<data.length;i+=4){if(data[i]<90&&data[i+1]>55&&data[i+1]<150&&data[i+2]>170)blue++;if(data[i]>190&&data[i+1]>135&&data[i+1]<225&&data[i+2]>105&&data[i+2]<205)skin++;}for(let i=0;i<all.length;i+=4){if(all[i]<90&&all[i+1]>55&&all[i+1]<150&&all[i+2]>170){allBlue++;const p=i/4,x=p%1280,y=Math.floor(p/1280);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}}return {blue,skin,allBlue,bounds:[minX,minY,maxX,maxY],error:window.__naviRuntimeError||null,status:document.querySelector('#statusText')?.textContent||'',fps:document.querySelector('#fpsText')?.textContent||'',canvas:{width:document.querySelector('#scene').width,height:document.querySelector('#scene').height}};})()`);
  assert.ok(riderPixels.blue>250,'the default bicycle panel must visibly render the rider torso and articulated arms: '+JSON.stringify(riderPixels));
  assert.ok(riderPixels.skin>20,'the bicycle rider face/skin must be visible, not hidden behind the bicycle frame');
  const rigRender=await evaluate(`(()=>{const engine=window.NavaVehicleRigEngine,canvas=document.createElement('canvas');canvas.width=960;canvas.height=540;const c=canvas.getContext('2d');const v={id:'browser-bike',vehicleType:'bicycle',position:{x:300,y:270,width:300,height:180}};const rider={character:{vehicleType:'bicycle',gender:'female',shirtColor:'#00aa44',pantsColor:'#263449'}};const actor=engine.buildActor(v,rider,'bicycle');const rig=engine.buildRig(v,'bicycle');engine.drawVehicle(c,v,1,{color:'#dc2626'});window.NavaStageHumanRenderer(c,actor,1,false,false);const pixels=c.getImageData(0,0,960,540).data;let painted=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>0)painted++;return {painted,actorX:actor.x,rigX:rig.cx-18*rig.unit,seatY:rig.seatAnchor.y,hipY:actor.y-32*rig.unit,handleY:rig.handlebarAnchor.y,handY:actor.y-76*rig.unit,footY:rig.footAnchor.y,pedalY:actor.y-26*rig.unit};})()`);
  assert.ok(rigRender.painted>2500,'the deterministic local rig must render a complete vehicle and rider to Canvas');
  assert.ok(Math.abs(rigRender.actorX-rigRender.rigX)<.01,'rider pelvis must be parented to vehicle bounds');
  assert.ok(Math.abs(rigRender.seatY-rigRender.hipY)<.01,'rider pelvis must align with the physical seat');
  assert.ok(Math.abs(rigRender.handleY-rigRender.handY)<.01,'rider wrists must meet the handlebar');
  assert.ok(Math.abs(rigRender.footY-rigRender.pedalY)<.01,'rider feet must meet the pedal axis');
  const advancedFixture=[
   'function drawMark(x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle="#ff0000";ctx.fill();}',
   'const marks=[[100,120],[180,150],[260,180],[340,210]];',
   'function drawEntity_sky(){ctx.fillStyle="#123456";ctx.fillRect(0,0,width,height);if(time<1000){ctx.fillStyle="#00ff00";ctx.fillRect(40,40,20,20);}else{ctx.fillStyle="#ff0000";ctx.fillRect(40,40,20,20);}const glow=ctx.createLinearGradient(0,0,0,50);glow.addColorStop(0,"#ffffff");glow.addColorStop(1,"#88bbdd");ctx.fillStyle=glow;ctx.fillRect(0,0,80,50);}',
   'function drawEntity_road(){ctx.fillStyle="#64748b";ctx.beginPath();ctx.moveTo(0,390);ctx.lineTo(960,390);ctx.lineTo(960,540);ctx.lineTo(0,540);ctx.closePath();ctx.fill();ctx.strokeStyle="#cbd5e1";ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(0,390);ctx.lineTo(960,390);ctx.moveTo(0,530);ctx.lineTo(960,530);ctx.stroke();ctx.setLineDash([28,22]);ctx.strokeStyle="#f8fafc";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(0,465);ctx.lineTo(960,465);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle="#475569";ctx.fillRect(0,395,960,5);}',
   'function wheel(x,y){ctx.fillStyle="#151a20";ctx.beginPath();ctx.arc(x,y,38,0,Math.PI*2);ctx.fill();ctx.fillStyle="#cbd5e1";ctx.beginPath();ctx.arc(x,y,19,0,Math.PI*2);ctx.fill();}',
   'function drawEntity_moto_1(){wheel(106,416);wheel(274,416);ctx.strokeStyle="#334155";ctx.lineWidth=12;ctx.beginPath();ctx.moveTo(106,416);ctx.lineTo(180,370);ctx.lineTo(274,416);ctx.lineTo(240,345);ctx.stroke();ctx.fillStyle="#dc2626";ctx.beginPath();ctx.moveTo(150,350);ctx.quadraticCurveTo(185,315,220,350);ctx.lineTo(240,382);ctx.lineTo(150,382);ctx.closePath();ctx.fill();ctx.fillStyle="#475569";ctx.fillRect(178,378,42,28);ctx.strokeStyle="#94a3b8";ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(270,410);ctx.lineTo(250,350);ctx.lineTo(230,338);ctx.stroke();ctx.fillStyle="#fef3c7";ctx.beginPath();ctx.arc(244,342,8,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#64748b";ctx.beginPath();ctx.moveTo(115,380);ctx.lineTo(165,390);ctx.lineTo(210,390);ctx.stroke();}',
   'function drawEntity_bike_1(){wheel(366,416);wheel(534,416);ctx.strokeStyle="#16a34a";ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(366,416);ctx.lineTo(450,365);ctx.lineTo(534,416);ctx.lineTo(500,350);ctx.lineTo(450,365);ctx.lineTo(450,416);ctx.stroke();ctx.fillStyle="#111827";ctx.fillRect(425,355,38,5);ctx.strokeStyle="#334155";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(500,350);ctx.lineTo(510,330);ctx.lineTo(535,330);ctx.moveTo(440,410);ctx.lineTo(425,390);ctx.lineTo(440,380);ctx.stroke();ctx.beginPath();ctx.arc(440,410,12,0,Math.PI*2);ctx.stroke();ctx.fillStyle="#f8fafc";ctx.fillRect(420,386,18,5);ctx.fillRect(438,410,18,5);}',
   'function drawEnvironment(){drawEntity_sky();drawEntity_road();}',
   'function drawScene(){drawEnvironment();drawEntity_moto_1();drawEntity_bike_1();for(let i=0;i<4;i++){if(i<marks.length){drawMark(marks[i][0],marks[i][1],18);}}}',
   'drawScene();'
  ].join("\n");
  const combinedPlan={
   schema:'nava.visual.scene-plan.v1',subject:'دوچرخه',action:{actor:'دوچرخه',verb:'حرکت',target:'جاده'},composition:{viewpoint:'side view',background:'جاده شهری',lighting:'day'},
   entities:[
    {id:'sky',name:'آسمان و محیط',kind:'environment',visualDescription:'آسمان آبی و محیط شهری با عمق',position:{x:0,y:0,width:960,height:540},depth:'background',spatial:{placement:'environment',orientation:'پشت صحنه',reason:'پس‌زمینه شهر'}},
    {id:'road',name:'جاده',kind:'environment',visualDescription:'آسفالت با خط‌کشی و حاشیه',position:{x:0,y:400,width:960,height:140},depth:'back',spatial:{placement:'environment',orientation:'افقی',reason:'سطح حرکت دو وسیله'}},
    {id:'moto-1',name:'موتورسیکلت',kind:'vehicle',vehicleType:'motorcycle',visualDescription:'موتورسیکلت جانبی با باک، زین و دو چرخ',position:{x:40,y:270,width:300,height:170},depth:'front',spatial:{placement:'supported',orientation:'نمای جانبی رو به راست',reason:'چرخ‌ها روی جاده'},supportId:'road',supportPoint:{x:190,y:430}},
    {id:'bike-1',name:'دوچرخه',kind:'vehicle',vehicleType:'bicycle',visualDescription:'دوچرخه جانبی با قاب، زین، فرمان و پدال',position:{x:300,y:270,width:300,height:170},depth:'front',spatial:{placement:'supported',orientation:'نمای جانبی رو به راست',reason:'چرخ‌ها روی جاده'},supportId:'road',supportPoint:{x:450,y:430}},
    {id:'rider-moto',name:'موتورسوار',kind:'person',vehicleId:'moto-1',character:{vehicleType:'motorcycle',gender:'male',age:'adult',faceShape:'square',noseStyle:'straight',browStyle:'thick',mouthStyle:'normal',mood:'focused',eyeStyle:'normal',hairStyle:'short',hairColor:'#292524',skinColor:'#d9a47f',shirtColor:'#dc2626',pantsColor:'#1e293b'},storyRideRig:{type:'motorcycle',x:60,y:300,w:260,h:120,unitScale:.76,seatAnchor:{x:150,y:330},handlebarAnchor:{x:220,y:315},footAnchor:{x:165,y:405}},visualDescription:'مرد بزرگسال با کلاه ایمنی، دست‌ها روی فرمان و پاها روی جای پا',position:{x:145,y:290,width:60,height:130},depth:'front',parts:['head','neck','torso','upper arms','forearms','hands','thighs','knees','shins','feet'],spatial:{placement:'supported',orientation:'نشسته روی زین و رو به جلو',reason:'موتورسوار روی زین و جای پا قرار دارد'},supportId:'moto-1',supportPoint:{x:180,y:410}},
    {id:'rider-bike',name:'دوچرخه‌سوار',kind:'person',vehicleId:'bike-1',character:{vehicleType:'bicycle',gender:'female',age:'adult',faceShape:'oval',noseStyle:'small',browStyle:'arched',mouthStyle:'normal',mood:'friendly',eyeStyle:'normal',hairStyle:'long',hairColor:'#38251f',skinColor:'#f1c7a5',shirtColor:'#00ff00',pantsColor:'#263449'},storyRideRig:{type:'bicycle',x:330,y:300,w:240,h:120,unitScale:.72,seatAnchor:{x:430,y:330},handlebarAnchor:{x:500,y:315},footAnchor:{x:450,y:405}},visualDescription:'زن بزرگسال با موهای بلند، دست‌ها روی فرمان و پاها روی پدال',position:{x:420,y:290,width:60,height:130},depth:'front',parts:['head','neck','torso','upper arms','forearms','hands','thighs','knees','shins','feet'],spatial:{placement:'supported',orientation:'روی زین و رو به جلو',reason:'دوچرخه‌سوار روی زین و پدال‌ها قرار دارد'},supportId:'bike-1',supportPoint:{x:450,y:410}}
   ],
   relations:[{subject:'moto-1',relation:'on',object:'road',meaning:'موتورسیکلت روی جاده است'},{subject:'bike-1',relation:'on',object:'road',meaning:'دوچرخه روی جاده است'},{subject:'rider-moto',relation:'on',object:'moto-1',meaning:'موتورسوار روی زین است'},{subject:'rider-bike',relation:'on',object:'bike-1',meaning:'دوچرخه‌سوار روی زین است'}]
  };
  const carPlan={
   schema:'nava.visual.scene-plan.v1',subject:'خودرو',action:{actor:'خودرو',verb:'رانندگی',target:'جاده'},composition:{viewpoint:'side view',background:'شهر',lighting:'day'},
   entities:[
    {id:'sky',name:'آسمان و محیط',kind:'environment',visualDescription:'آسمان آبی و ساختمان‌های شهری',position:{x:0,y:0,width:960,height:540},depth:'background',spatial:{placement:'environment',orientation:'پشت صحنه',reason:'پس‌زمینه شهر'}},
    {id:'road',name:'جاده',kind:'environment',visualDescription:'آسفالت با خط‌کشی',position:{x:0,y:400,width:960,height:140},depth:'back',spatial:{placement:'environment',orientation:'افقی',reason:'سطح حرکت'}},
    {id:'car-1',name:'خودرو',kind:'vehicle',vehicleType:'car',visualDescription:'خودرو با کابین و دو چرخ',position:{x:300,y:280,width:360,height:170},depth:'front',spatial:{placement:'supported',orientation:'جانبی',reason:'چرخ‌ها روی جاده'},supportId:'road',supportPoint:{x:480,y:445}},
    {id:'driver-1',name:'راننده',kind:'person',vehicleId:'car-1',character:{vehicleType:'car',gender:'female',age:'adult',faceShape:'oval',noseStyle:'small',browStyle:'arched',mouthStyle:'normal',mood:'focused',eyeStyle:'normal',hairStyle:'long',hairColor:'#38251f',skinColor:'#d9a47f',shirtColor:'#0f766e',pantsColor:'#263449'},seatAnchor:{x:450,floorY:420,scale:.62},cabinClip:{x:390,y:300,w:150,h:120},visualDescription:'راننده داخل کابین و پشت شیشه',position:{x:420,y:300,width:60,height:130},depth:'front',parts:['head','neck','torso','upper arms','forearms','hands','thighs','legs'],spatial:{placement:'contained',orientation:'نشسته رو به جلو',reason:'راننده داخل کابین است'},supportId:'car-1',supportPoint:{x:450,y:420}}
   ],
   relations:[{subject:'car-1',relation:'on',object:'road',meaning:'خودرو روی جاده است'},{subject:'driver-1',relation:'inside',object:'car-1',meaning:'راننده داخل کابین است'}]
  };
  await evaluate(`(()=>{localStorage.setItem('nava_navi_session','vehicle-fixture-token');localStorage.setItem('nava_navi_expiry',String(Date.now()+3600000));window.vehicleRequests=[];window.vehicleFixtureReplies=[${JSON.stringify(JSON.stringify(combinedPlan))},${JSON.stringify('ctx.unknownMethod();')},${JSON.stringify(advancedFixture)}];const nativeFetch=window.fetch.bind(window);window.fetch=async(url,options)=>{if(String(url).includes('/navi-chat')){const body=JSON.parse(options.body);window.vehicleRequests.push({url:String(url),body,authorization:options.headers?.Authorization||''});const reply=window.vehicleFixtureReplies?.length?window.vehicleFixtureReplies.shift():window.vehicleFixtureReply;return {ok:true,status:200,json:async()=>({success:true,reply})};}return nativeFetch(url,options);};})()`);
  await evaluate(`(()=>{document.querySelector('#naviDesignRequest').value='یک موتورسیکلت و دوچرخه آزمایشی با بدنه آبی و قطعات قرمز';document.querySelector('#designWithNaviBtn').click();return true;})()`);
   try{await waitFor(()=>evaluate('!document.querySelector("#designWithNaviBtn").disabled && document.querySelector("#naviDesignStatus").textContent.includes("اولین فریم")'));}catch(error){const diagnostic=await evaluate(`(()=>({status:document.querySelector("#naviDesignStatus").textContent,buttonDisabled:document.querySelector("#designWithNaviBtn").disabled,requests:window.vehicleRequests?.length??-1,frames:document.querySelectorAll("iframe[sandbox]").length,active:document.querySelector("#tabs button.active")?.dataset.mode}))()`);throw new Error(error.message+"; diagnostics="+JSON.stringify(diagnostic));}
  await waitFor(()=>evaluate('Array.from(document.querySelector("#scene").getContext("2d").getImageData(1000,100,1,1).data).join(",")==="18,52,86,255"'));
  const first=await evaluate(`(()=>{const frame=document.querySelector('iframe[sandbox]');const canvas=document.querySelector('#scene');const pixel=Array.from(canvas.getContext('2d').getImageData(900,100,1,1).data);let sameOrigin=false;try{sameOrigin=!!frame.contentDocument?.body;}catch(_){}return {pixel,sandbox:frame?.getAttribute('sandbox'),sameOrigin,requests:window.vehicleRequests,modeLabel:document.querySelector('#tabs button.active')?.dataset.mode};})()`);
  assert.deepEqual(first.pixel,[18,52,86,255],'the generated Canvas frame must reach the visible preview outside the vehicle silhouettes');
  const characterParser=await fs.readFile(path.join(root,'experiments/vehicles-src/part0.txt'),'utf8');
   const characterPixel=await evaluate(`(()=>{const data=document.querySelector('#scene').getContext('2d').getImageData(500,400,220,220).data;let green=0;for(let i=0;i<data.length;i+=4)if(data[i+1]>150&&data[i+1]>data[i]*1.4&&data[i+1]>data[i+2]*1.2)green++;return green;})()`);
   assert.ok(characterPixel>80,'the NAVI Character & Board renderer must paint the NAVI-designed rider at the normalized vehicle seat anchor; green pixels: '+characterPixel);
  const firstDynamic=await evaluate(`(()=>Array.from(document.querySelector('#scene').getContext('2d').getImageData(60,60,1,1).data))()`);
  assert.deepEqual(firstDynamic,[0,255,0,255],'the sandbox must draw its first frame immediately at time zero');
  assert.equal(first.sandbox,'allow-scripts','the drawing iframe must not receive same-origin privileges');
  assert.equal(first.sameOrigin,false,'the parent must not be able to read the sandbox document');
  assert.equal(first.modeLabel,'custom');
  assert.equal(first.requests.length,3,'the flow must analyze a semantic plan, generate code, then perform at most one repair');
  assert.equal(first.requests[0].body.canvasCode,false);assert.equal(first.requests[0].body.graphicDesignPlan,true);assert.equal(first.requests[1].body.canvasCode,true);assert.equal(first.requests[2].body.canvasCode,true);
  const planMessage=first.requests[0].body.message;
  const sentMessage=first.requests[1].body.message;
  const repairMessage=first.requests[2].body.message;
  assert.ok(planMessage.includes('nava.visual.scene-plan.v1'),'the first stage must produce a structured semantic plan');
  assert.ok(planMessage.includes('storyRideRig')&&planMessage.includes('supportPoint'),'the plan must describe rider-to-vehicle and vehicle-to-ground contacts');
  assert.ok(sentMessage.includes('فقط JavaScript خام و قابل اجرا'),'the second stage must produce executable Canvas code');
  assert.ok(characterParser.includes('NAVA_VEHICLE_CHARACTER_V1'),'the validated plan must be converted into a trusted local character marker');
  assert.ok(planMessage.includes('seatAnchor')&&planMessage.includes('floorY'),'the semantic plan must anchor riders to the physical seat');
  assert.ok(planMessage.includes('cabinClip'),'car drivers must be constrained to the cabin opening');
  assert.ok(planMessage.includes('unitScale'),'the plan schema records rig scale while the local engine calculates it from vehicle bounds');
  assert.ok(planMessage.includes('seatAnchor')&&planMessage.includes('handlebarAnchor')&&planMessage.includes('footAnchor'),'the semantic schema documents contact anchors, but the model is instructed not to author their coordinates');
  const riderRenderer=await fs.readFile(path.join(root,'experiments/vehicles-src/part1.txt'),'utf8');
  assert.ok(riderRenderer.includes("actor.vehicleType==='car'")&&riderRenderer.includes('ctx.clip()'),'car driver rendering must be clipped to the cabin');
  assert.ok(riderRenderer.includes('actor.character.cabinClip'),'cabin clipping must use validated actor geometry');
  assert.ok(characterParser.includes('seat.x??item.x')&&characterParser.includes('seat.floorY??seat.y??item.y'),'actor position must come from the seat anchor');
  assert.ok(characterParser.includes('max:.78,fallback:.66'),'motorcycle rider scale must be bounded');
  assert.ok(characterParser.includes('max:.76,fallback:.64'),'bicycle rider scale must be bounded');

  assert.ok(sentMessage.includes('NavaStageHumanRenderer'),'rider drawing must remain delegated to the official renderer');
  assert.ok(sentMessage.includes('NavaVehicleRigEngine')&&sentMessage.includes('قرارداد دقیق هندسه وسایل')&&sentMessage.includes('دو چرخ لاستیکی کامل'),'NAVI must receive shared rig contact coordinates and explicit motorcycle drawing requirements');
  assert.ok(planMessage.includes('دوچرخه‌سوار')&&planMessage.includes('موتورسوار'),'the semantic plan must include both distinct riders');
  assert.notEqual(combinedPlan.entities.find(e=>e.id==='moto-1').position.x,combinedPlan.entities.find(e=>e.id==='bike-1').position.x,'combined vehicles must receive separate positions');
  assert.ok(planMessage.includes('هر دو دست روی فرمان'),'the rider pose must connect to the handlebars');
  assert.ok(sentMessage.includes('for محدود با حداکثر ۴۰ تکرار'),'compact request must preserve bounded-loop safety rules');
  assert.ok(sentMessage.includes('تمام تعریف‌های function باید فقط در سطح اصلی کد'),'Canvas generation must explicitly require top-level function declarations');
  assert.ok(sentMessage.length<11000,'every first NAVI request must remain safely below the service 12,000-character ceiling');
  assert.ok(!sentMessage.includes('function drawMoto('),'large copied renderer source must not inflate the request');
  assert.ok(!planMessage.includes('unsafe-eval')&&!sentMessage.includes('unsafe-eval'));
  assert.ok(repairMessage.includes('خطای دقیق'),'repair request must include the validator error');
  assert.ok(!planMessage.includes('vehicleBlueprint')&&!sentMessage.includes('vehicleBlueprint'));
  assert.ok(!planMessage.includes('vehicle-fixture-token'));
   const maliciousCode='function drawEntity_sky(){ctx.fillStyle="#ffffff";ctx.fillRect(0,0,width,height);}function drawEntity_road(){ctx.fillStyle="#64748b";ctx.beginPath();ctx.moveTo(0,390);ctx.lineTo(960,390);ctx.lineTo(960,540);ctx.lineTo(0,540);ctx.closePath();ctx.fill();ctx.strokeStyle="#cbd5e1";ctx.beginPath();ctx.moveTo(0,390);ctx.lineTo(960,390);ctx.moveTo(0,530);ctx.lineTo(960,530);ctx.stroke();ctx.setLineDash([28,22]);ctx.beginPath();ctx.moveTo(0,465);ctx.lineTo(960,465);ctx.stroke();ctx.setLineDash([]);ctx.fillRect(0,395,960,5);}function drawEntity_car_1(){ctx.fillStyle="#dc2626";ctx.beginPath();ctx.moveTo(300,410);ctx.lineTo(320,350);ctx.lineTo(500,350);ctx.lineTo(580,410);ctx.closePath();ctx.fill();ctx.beginPath();ctx.arc(350,410,28,0,Math.PI*2);ctx.arc(520,410,28,0,Math.PI*2);ctx.stroke();ctx.fillRect(370,320,110,30);ctx.strokeRect(300,370,280,40);}function drawEntity_cityscape(){ctx.fillRect(0,80,960,250);}function drawEnvironment(){drawEntity_sky();drawEntity_cityscape();}function drawScene(){drawEnvironment();drawEntity_road();drawEntity_car_1();}drawScene();window.localStorage.getItem("nava_navi_session");';
   await evaluate("(()=>{window.vehicleFixtureReplies=["+JSON.stringify(JSON.stringify(carPlan))+","+JSON.stringify(maliciousCode)+","+JSON.stringify(maliciousCode)+"];document.querySelector('#naviDesignRequest').value='کد مخرب آزمایشی';document.querySelector('#designWithNaviBtn').click();})()");
  await waitFor(()=>evaluate('!document.querySelector("#designWithNaviBtn").disabled && document.querySelector("#naviDesignStatus").textContent.includes("دسترسی یا دستور ناامن")'));
  const after=await evaluate(`(()=>Array.from(document.querySelector('#scene').getContext('2d').getImageData(900,100,1,1).data))()`);
  assert.deepEqual(after,[18,52,86,255],'rejected code must not replace the previous rendered scene');
  assert.equal(await evaluate('window.vehicleRequests.length'),6,'unsafe code is rejected after one bounded repair; each design uses plan, code and repair requests');
  console.log('NAVI vehicle Canvas sandbox browser checks passed');
 }finally{
  try{ws?.close();}catch(_){}
  proc.kill('SIGKILL');
  await new Promise(resolve=>{if(proc.exitCode!==null||proc.signalCode!==null)resolve();else proc.once('exit',resolve);});
  await new Promise(resolve=>server.close(resolve));
  await fs.rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100});
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
