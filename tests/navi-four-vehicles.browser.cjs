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
  const advancedFixture=[
   'function drawMark(x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle="#ff0000";ctx.fill();}',
   'const marks=[[100,120],[180,150],[260,180],[340,210]];',
   'const glow=ctx.createLinearGradient(0,0,0,50);glow.addColorStop(0,"#ffffff");glow.addColorStop(1,"#88bbdd");',
   'ctx.fillStyle="#123456";ctx.fillRect(0,0,width,height);ctx.fillStyle=glow;ctx.fillRect(0,0,80,50);',
   'if(time<1000){ctx.fillStyle="#00ff00";ctx.fillRect(40,40,20,20);}else{ctx.fillStyle="#ff0000";ctx.fillRect(40,40,20,20);}',
   'function wheel(x,y){ctx.fillStyle="#151a20";ctx.beginPath();ctx.arc(x,y,38,0,Math.PI*2);ctx.fill();ctx.fillStyle="#cbd5e1";ctx.beginPath();ctx.arc(x,y,19,0,Math.PI*2);ctx.fill();}',
   'ctx.fillStyle="#cc2233";ctx.beginPath();ctx.moveTo(190,340);ctx.lineTo(220,280);ctx.lineTo(390,270);ctx.lineTo(455,205);ctx.lineTo(620,205);ctx.lineTo(700,285);ctx.lineTo(770,300);ctx.lineTo(790,350);ctx.closePath();ctx.fill();',
   'ctx.fillStyle="#9dd8ee";ctx.beginPath();ctx.moveTo(420,265);ctx.lineTo(465,220);ctx.lineTo(535,220);ctx.lineTo(535,265);ctx.closePath();ctx.fill();',
   'ctx.beginPath();ctx.moveTo(550,220);ctx.lineTo(610,220);ctx.lineTo(660,275);ctx.lineTo(550,275);ctx.closePath();ctx.fill();',
   'function drawBicycle(){wheel(300,350);wheel(680,350);}',
   'function drawCyclist(){ctx.fillStyle="#2563eb";ctx.fillRect(400,220,24,80);}',
   'drawBicycle();drawCyclist();',
   'for(let i=0;i<4;i++){if(i<marks.length){drawMark(marks[i][0],marks[i][1],18);}}',
    '/*NAVA_VEHICLE_CHARACTER_V1:{"actors":[{"vehicleType":"bicycle","x":450,"y":390,"scale":0.64,"seatAnchor":{"x":450,"floorY":390,"scale":0.64},"height":1,"weight":1,"profile":"right","gender":"female","age":"adult","faceShape":"oval","noseStyle":"small","browStyle":"arched","mouthStyle":"normal","mood":"focused","eyeStyle":"normal","hairStyle":"long","skinColor":"#f1c7a5","hairColor":"#38251f","shirtColor":"#00ff00","pantsColor":"#263449","glasses":false,"hat":false,"facialHair":"none","armTargets":{"left":{"x":480,"y":340},"right":{"x":500,"y":340}},"storyRideRig":{"type":"bicycle","x":400,"y":320,"w":100,"h":102,"unitScale":0.72,"floorY":390}}]}*/'
  ].join("\n");
  await evaluate(`(()=>{localStorage.setItem('nava_navi_session','vehicle-fixture-token');localStorage.setItem('nava_navi_expiry',String(Date.now()+3600000));window.vehicleRequests=[];window.vehicleFixtureReplies=['ctx.unknownMethod();',${JSON.stringify("کد نهایی NAVI:\n\x60\x60\x60canvas 2d\n"+advancedFixture+"\n\x60\x60\x60")}];const nativeFetch=window.fetch.bind(window);window.fetch=async(url,options)=>{if(String(url).includes('/navi-chat')){const body=JSON.parse(options.body);window.vehicleRequests.push({url:String(url),body,authorization:options.headers?.Authorization||''});const reply=window.vehicleFixtureReplies?.length?window.vehicleFixtureReplies.shift():window.vehicleFixtureReply;return {ok:true,status:200,json:async()=>({success:true,reply})};}return nativeFetch(url,options);};})()`);
  await evaluate(`(()=>{document.querySelector('#naviDesignRequest').value='یک موتورسیکلت و دوچرخه آزمایشی با بدنه آبی و قطعات قرمز';document.querySelector('#designWithNaviBtn').click();return true;})()`);
   try{await waitFor(()=>evaluate('!document.querySelector("#designWithNaviBtn").disabled && document.querySelector("#naviDesignStatus").textContent.includes("اولین فریم")'));}catch(error){const diagnostic=await evaluate(`(()=>({status:document.querySelector("#naviDesignStatus").textContent,buttonDisabled:document.querySelector("#designWithNaviBtn").disabled,requests:window.vehicleRequests?.length??-1,frames:document.querySelectorAll("iframe[sandbox]").length,active:document.querySelector("#tabs button.active")?.dataset.mode}))()`);throw new Error(error.message+"; diagnostics="+JSON.stringify(diagnostic));}
  await waitFor(()=>evaluate('Array.from(document.querySelector("#scene").getContext("2d").getImageData(563,486,1,1).data).join(",")==="18,52,86,255"'));
  const first=await evaluate(`(()=>{const frame=document.querySelector('iframe[sandbox]');const canvas=document.querySelector('#scene');const pixel=Array.from(canvas.getContext('2d').getImageData(563,486,1,1).data);let sameOrigin=false;try{sameOrigin=!!frame.contentDocument?.body;}catch(_){}return {pixel,sandbox:frame?.getAttribute('sandbox'),sameOrigin,requests:window.vehicleRequests,modeLabel:document.querySelector('#tabs button.active')?.dataset.mode};})()`);
  assert.deepEqual(first.pixel,[18,52,86,255],'the generated Canvas frame must reach the visible preview');
   const characterPixel=await evaluate(`(()=>{const data=document.querySelector('#scene').getContext('2d').getImageData(500,400,220,220).data;let green=0;for(let i=0;i<data.length;i+=4)if(data[i+1]>150&&data[i+1]>data[i]*1.4&&data[i+1]>data[i+2]*1.2)green++;return green;})()`);
   assert.ok(characterPixel>80,'the NAVI Character & Board renderer must paint the NAVI-designed rider at the normalized vehicle seat anchor; green pixels: '+characterPixel);
  const firstDynamic=await evaluate(`(()=>Array.from(document.querySelector('#scene').getContext('2d').getImageData(60,60,1,1).data))()`);
  assert.deepEqual(firstDynamic,[0,255,0,255],'the sandbox must draw its first frame immediately at time zero');
  assert.equal(first.sandbox,'allow-scripts','the drawing iframe must not receive same-origin privileges');
  assert.equal(first.sameOrigin,false,'the parent must not be able to read the sandbox document');
  assert.equal(first.modeLabel,'custom');
  assert.equal(first.requests.length,2,'an invalid first response must trigger exactly one repair request');
  const sentMessage=first.requests[0].body.message;
  assert.ok(sentMessage.includes('فقط JavaScript خام Canvas'),'compact request must preserve the Canvas-only output contract');
  assert.ok(sentMessage.includes('NAVA_VEHICLE_CHARACTER_V1'),'NAVI must return structured character data');
  assert.ok(sentMessage.includes('seatAnchor')&&sentMessage.includes('floorY'),'NAVI must anchor rider hips to the physical seat');
  assert.ok(sentMessage.includes('cabinClip'),'car drivers must be constrained to the cabin opening');
  assert.ok(sentMessage.includes('unitScale'),'ride rig scale must match the vehicle dimensions');
  const riderRenderer=await fs.readFile(path.join(root,'experiments/vehicles-src/part1.txt'),'utf8');
  assert.ok(riderRenderer.includes("actor.vehicleType==='car'")&&riderRenderer.includes('ctx.clip()'),'car driver rendering must be clipped to the cabin');
  assert.ok(riderRenderer.includes('actor.character.cabinClip'),'cabin clipping must use validated actor geometry');
  const characterParser=await fs.readFile(path.join(root,'experiments/vehicles-src/part0.txt'),'utf8');
  assert.ok(characterParser.includes('seat.x??item.x')&&characterParser.includes('seat.floorY??seat.y??item.y'),'actor position must come from the seat anchor');
  assert.ok(characterParser.includes('max:.78,fallback:.66'),'motorcycle rider scale must be bounded');
  assert.ok(characterParser.includes('max:.76,fallback:.64'),'bicycle rider scale must be bounded');

  assert.ok(sentMessage.includes('رندرر رسمی شخصیت‌های NAVI'),'rider drawing must remain delegated to the official renderer');
  assert.ok(sentMessage.includes('دوچرخه‌سوار کامل')&&sentMessage.includes('موتورسوار کامل'),'both riders must be required in combined requests');
  assert.ok(sentMessage.includes('سمت چپ')&&sentMessage.includes('سمت راست'),'combined vehicles must receive separate positions');
  assert.ok(sentMessage.includes('دست روی فرمان'),'the rider pose must connect to the handlebars');
  assert.ok(sentMessage.includes('for با حد ثابت'),'compact request must preserve bounded-loop safety rules');
  assert.ok(sentMessage.length<11000,'every first NAVI request must remain safely below the service 12,000-character ceiling');
  assert.ok(!sentMessage.includes('function drawMoto('),'large copied renderer source must not inflate the request');
  assert.ok(!first.requests[0].body.message.includes('unsafe-eval'));
  assert.ok(first.requests[1].body.message.includes('علت دقیق خطا'),'repair request must include the validator error');
  assert.ok(!first.requests[0].body.message.includes('vehicleBlueprint'));
  assert.ok(!first.requests[0].body.message.includes('vehicle-fixture-token'));
   const maliciousCode='ctx.fillStyle="#ffffff";ctx.fillRect(0,0,width,height);ctx.beginPath();ctx.moveTo(1,1);ctx.lineTo(20,1);ctx.lineTo(20,20);ctx.closePath();ctx.fill();window.localStorage.getItem("nava_navi_session");/*NAVA_VEHICLE_CHARACTER_V1:{"actors":[{"vehicleType":"bicycle","x":450,"y":430,"scale":0.85,"height":1,"weight":1,"profile":"right","gender":"female","age":"adult","faceShape":"oval","noseStyle":"small","browStyle":"arched","mouthStyle":"normal","mood":"focused","eyeStyle":"normal","hairStyle":"long","skinColor":"#f1c7a5","hairColor":"#38251f","shirtColor":"#00ff00","pantsColor":"#263449","glasses":false,"hat":false,"armTargets":{"left":{"x":480,"y":340},"right":{"x":500,"y":340}},"storyRideRig":{"type":"bicycle","x":400,"y":320,"w":100,"h":102,"unitScale":1,"floorY":390}}]}*/';
   await evaluate("(()=>{window.vehicleFixtureReplies=["+JSON.stringify(maliciousCode)+","+JSON.stringify(maliciousCode)+","+JSON.stringify(maliciousCode)+","+JSON.stringify(maliciousCode)+"];document.querySelector('#naviDesignRequest').value='کد مخرب آزمایشی';document.querySelector('#designWithNaviBtn').click();})()");
  await waitFor(()=>evaluate('!document.querySelector("#designWithNaviBtn").disabled && document.querySelector("#naviDesignStatus").textContent.includes("دسترسی یا دستور ناامن")'));
  const after=await evaluate(`(()=>Array.from(document.querySelector('#scene').getContext('2d').getImageData(563,486,1,1).data))()`);
  assert.deepEqual(after,[18,52,86,255],'rejected code must not replace the previous rendered scene');
  assert.equal(await evaluate('window.vehicleRequests.length'),6,'unsafe code is rejected on the initial attempt and all three repair attempts');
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
