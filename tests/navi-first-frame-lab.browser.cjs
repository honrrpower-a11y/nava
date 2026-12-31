/* Isolated still image and motion browser regression. Provider code is a fixture. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),http=require('node:http'),os=require('node:os'),path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),delay=ms=>new Promise(r=>setTimeout(r,ms));
// Timeline parser regression: localized decimal seconds and field-specific repair diagnostics.
const timelineNormalizer=require('../navi-direct-timeline.js');
assert.equal(timelineNormalizer.parseSeconds('۳٫۵ ثانیه'),3.5);
assert.equal(timelineNormalizer.parseSeconds('3,5 sec'),3.5);
assert.equal(timelineNormalizer.parseSeconds('۷ ثانیه‌ای'),7);
const validTimeline='7 | 3 | برش | آشپز تخم‌مرغ را از کنار اجاق برمی‌دارد | مواد را آماده کنید';
assert.equal(timelineNormalizer.normalize(validTimeline,{includeText:true}).shots[0].motionSeconds,3);
assert.throws(
 ()=>timelineNormalizer.normalize('7 | 8 | برش | آشپز تخم‌مرغ را از کنار اجاق برمی‌دارد | مواد را آماده کنید',{includeText:true}),
 /مرحله 1: مدت حرکت 8 ثانیه است اما مدت نمایش 7 ثانیه است/
);
const files=new Set(['navi-first-frame-lab.html','canvas-human-figure.js','canvas-human-character.js','canvas-animal-figure.js','navi-character-stage.js','canvas-code-sandbox.js','navi-first-frame-motion.js','navi-direct-timeline.js']);
const shapes=[
 ['background','#ede9df',0,0,1000,1000],
 ['chef','#1234ab',395,115,270,685],
 ['stove','#cc4400',350,490,340,370],
 ['counter','#754922',60,490,290,370],
 ['egg','#eeff00',102,443,55,60],
 ['pan','#a900b5',415,440,185,72],
 ['oil','#00bbaa',212,365,73,138]
];
const drawShape=(item)=>{const [,color,x,y,w,h]=item;return 'ctx.fillStyle='+JSON.stringify(color)+';ctx.fillRect('+[x,y,w,h].join(',')+');';};
const topicCode=shapes.filter(([id])=>id!=='chef').map(drawShape).join('\n');
const raw=shapes.slice(0,2).map(drawShape).join('\n')+'\nplaceSceneActor("navi-human-1");\n'+shapes.slice(2).map(drawShape).join('\n');
// Distinct movement of the egg over the background to the pan. This is
// a pixel-level fixture, not a claim that a real provider understands motion.
const motionRaw=[
 'const x=102+(415-102)*progress,y=443+(450-443)*progress;',
 'ctx.fillStyle="#ede9df";ctx.fillRect(102,443,55,47);',
 'ctx.fillStyle="#754922";ctx.fillRect(102,490,55,13);',
 'ctx.drawImage(reference,102,443,55,60,x,y,55,60);'
].join('\n');
async function waitFor(fn,timeout=30000){const until=Date.now()+timeout;while(Date.now()<until){if(await fn())return;await delay(100)}throw Error('Timed out');}
async function main(){
 const chrome=process.env.CHROME_BIN||['chromium','google-chrome','chromium-browser'].find(x=>spawnSync(x,['--version'],{stdio:'ignore'}).status===0);assert.ok(chrome);
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'navi-first-frame-'));
 const server=http.createServer(async(req,res)=>{const name=req.url.slice(1).split('?')[0];if(!files.has(name)){res.writeHead(404).end();return}res.setHeader('content-type',name.endsWith('.html')?'text/html; charset=utf-8':'application/javascript; charset=utf-8');res.end(await fs.readFile(path.join(root,name)))});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const proc=spawn(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:'ignore'});let ws;
 try{
  let port;await waitFor(async()=>{try{port=(await fs.readFile(path.join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0];return port}catch{return false}});
  const target=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true})});
  const pending=new Map(),errors=[];let id=0;
  ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const [r,j]=pending.get(m.id);pending.delete(m.id);m.error?j(Error(JSON.stringify(m.error))):r(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text)});
  const call=(method,params={})=>new Promise((r,j)=>{pending.set(++id,[r,j]);ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const x=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description||x.exceptionDetails.text);return x.result.value};
  await call('Page.enable');await call('Runtime.enable');await call('Network.enable');await call('Network.setBlockedURLs',{urls:['https://*']});
  await call('Page.addScriptToEvaluateOnNewDocument',{source:`
   if(window===window.top){
    localStorage.setItem('nava_navi_session','fixture');localStorage.setItem('nava_navi_expiry',String(Date.now()+1e6));
    window.requests=[];window.fixtureReply='';window.fixtureReplies=null;window.fixtureCoverage=JSON.stringify({complete:true,requiredSteps:['آماده‌سازی','پخت'],coveredSteps:['آماده‌سازی','پخت'],missingSteps:[]});window.fixtureAnalysis='موضوع و سوژه اصلی: آشپز در حال آماده‌سازی نیمرو\\nفهرست کامل اقلام ضروری: آشپز، اجاق، ماهیتابه، تخم‌مرغ خام، روغن، سطح کار\\nمحیط و سطوح: آشپزخانه و پیشخوان\\nچیدمان و روابط مکانی: آشپز پشت اجاق، ماهیتابه روی شعله، تخم‌مرغ خام کنار ماهیتابه\\nوضعیت آغازین: ماهیتابه خالی از تخم‌مرغ و فقط دارای روغن\\nموارد ممنوع: لیمو و ابزار نامرتبط';
    window.fetch=async(url,opt)=>{
     if(!opt?.body)throw Error('unexpected network request');
     const body=JSON.parse(opt.body);window.requests.push({url,body,headers:opt.headers});
     const reply=body.directVideoCoverageAudit?window.fixtureCoverage:body.canvasCode===false?window.fixtureAnalysis:(Array.isArray(window.fixtureReplies)?window.fixtureReplies.shift():window.fixtureReply);return {ok:true,status:200,json:async()=>({success:true,reply})};
    };
   }
  `});
  await call('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/navi-first-frame-lab.html'});
  await waitFor(()=>ev('document.readyState==="complete" && !!window.NavaCanvasCodeSandbox && !!window.NavaFirstFrameMotion'));
  const vehiclePixels=await ev(`(async()=>{const c=document.createElement('canvas');c.width=c.height=1000;await window.NavaCanvasCodeSandbox.render('ctx.fillStyle="#e8dfcd";ctx.fillRect(0,0,1000,1000);placeSceneVehicle("navi-vehicle-1");',c,{actorLayering:true,vehicleEntities:[{id:'navi-vehicle-1',bounds:{x:70,y:470,width:700,height:380},color:'#3d7188'}]});const x=c.getContext('2d');return {body:Array.from(x.getImageData(400,650,1,1).data),wheel:Array.from(x.getImageData(234,800,1,1).data),image:c.toDataURL('image/png').length};})()`);
  assert.ok(vehiclePixels.image>10000);assert.ok(vehiclePixels.body[2]>40&&vehiclePixels.body[2]>vehiclePixels.body[0]);assert.ok(vehiclePixels.wheel[0]<90&&vehiclePixels.wheel[1]<110,'vehicle wheel must be visible and grounded');
  const humanVisibility=await ev(`(async()=>{const entity={id:'navi-human-1',actor:{...window.NavaStageHumanPresets.chef,pose:'stand'},box:{x:270,y:105,width:430,height:790}},c=document.createElement('canvas');c.width=c.height=1000;await window.NavaCanvasCodeSandbox.render('ctx.fillStyle="#e8dfcd";ctx.fillRect(0,0,1000,1000);placeSceneActor("navi-human-1");',c,{actorLayering:true,humanEntities:[entity]});const p=c.getContext('2d').getImageData(270,105,430,790).data;let changed=0;for(let i=0;i<p.length;i+=4)if(p[i]<225||p[i+1]<215||p[i+2]<195)changed++;let hidden=false;try{const d=document.createElement('canvas');d.width=d.height=1000;await window.NavaCanvasCodeSandbox.render('placeSceneActor("navi-human-1");ctx.fillStyle="#ffffff";ctx.fillRect(0,0,1000,1000);',d,{actorLayering:true,humanEntities:[entity]});}catch(e){hidden=/شخصیت ثبت‌شده در تصویر نهایی قابل مشاهده نیست/.test(e.message);}return {changed,hidden};})()`);
  assert.ok(humanVisibility.changed>10000,'registered chef must be visibly rendered');assert.ok(humanVisibility.hidden,'a fully occluded chef must be rejected for retry');
  const run=async (reply,prompt='آشپز در حال درست کردن نیمرو')=>{
   await ev(`(()=>{window.requests=[];window.fixtureReplies=Array.isArray(${JSON.stringify(reply)})?${JSON.stringify(reply)}.slice():null;window.fixtureReply=Array.isArray(${JSON.stringify(reply)})?'':${JSON.stringify(reply)};document.querySelector('#storyPrompt').value=${JSON.stringify(prompt)};document.querySelector('#buildStoryboard').click()})()`);
   await waitFor(()=>ev("!document.querySelector('#buildStoryboard').disabled"),25000);
   return ev(`(async()=>{const image=document.querySelector('#storyboardBasePreview');let pixels={};if(!image.hidden){await image.decode();const c=document.createElement('canvas');c.width=c.height=1000;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);for(const [id,x,y] of [['chef',500,240],['stove',520,725],['pan',500,470],['egg',125,470],['oil',250,420]])pixels[id]=Array.from(ctx.getImageData(x,y,1,1).data);};return {status:document.querySelector('#storyboardStatus').textContent,good:document.querySelector('#storyboardStatus').classList.contains('good'),visible:!image.hidden,download:!document.querySelector('#downloadInitialFrame').hidden,href:document.querySelector('#downloadInitialFrame').getAttribute('href')?.slice(0,22),code:document.querySelector('#storyboardContract').textContent,requests:window.requests,pixels,frames:document.querySelectorAll('iframe[sandbox]').length}})()`);
  };
  const good=await run(raw);
  assert.ok(good.good&&good.visible&&good.download,JSON.stringify(good)+' '+errors.join('; '));
  assert.equal(good.href,'data:image/png;base64,');assert.equal(good.code,raw);
  assert.equal(good.requests.length,2);const analysis=good.requests[0].body,b=good.requests[1].body;
  assert.equal(analysis.canvasCode,false);assert.ok(analysis.message.includes('PRE-DRAWING VISUAL INVENTORY'));
  assert.equal(b.canvasCode,true);assert.equal(b.canvasLayer,false);assert.equal(b.page,'graphicDesignPage');assert.ok(b.message.includes('تحلیل مصوب موجودی و چیدمان NAVI را دقیقاً اجرا کن'));
  assert.ok(b.message.includes('قرارداد فضایی عمومی')&&b.message.includes('تکیه‌گاهش')&&b.message.includes('پرسپکتیو'));assert.ok(!b.graphicDesignPlan&&!b.images&&!b.schema);assert.ok(!JSON.stringify(b).includes('fixture'));assert.equal(good.frames,0);
  const syntaxRetry=await run(["ctx.fillStyle = -; ctx.fillRect(0,0,width,height);",raw]);
  assert.ok(syntaxRetry.good&&syntaxRetry.visible&&syntaxRetry.download,JSON.stringify(syntaxRetry));
  assert.equal(syntaxRetry.requests.length,3);
  assert.match(syntaxRetry.requests[2].body.message,/کد JavaScript مرحله قبل به علت خطای نحوی اجرا نشد/);
  assert.match(syntaxRetry.requests[2].body.message,/Unexpected token/);
  assert.equal(syntaxRetry.frames,0);
  for(const [id,color] of shapes.filter(([id])=>!['background','counter','chef'].includes(id))){const rgb=color.match(/[0-9a-f]{2}/g).map(v=>parseInt(v,16));assert.deepEqual(good.pixels[id],[...rgb,255],id)}
  for(const [reply,expected,prompt,expectedCalls] of [
   [JSON.stringify({schema:'nava.visual.scene-plan.v1'}),/کد مستقیم/,undefined,2],
   [raw+';fetch("https://example.invalid")',/محدودیت/,undefined,2],
   ['<script>'+raw+'</script>',/کد مستقیم/,undefined,2],
   ['ctx.fillStyle="#aaa";ctx.fillRect(0,0,1000,1000);',/خالی یا فقط پس‌زمینه/,'یک منظره کوهستانی بدون انسان',3],
  ]){
   const bad=await run(reply,prompt);
   assert.ok(!bad.visible&&!bad.good&&!bad.download,JSON.stringify(bad));
   assert.equal(bad.code,'');assert.equal(bad.frames,0);
   assert.equal(bad.requests.length,expectedCalls);assert.equal(bad.requests[0].body.canvasCode,false);
   assert.ok(bad.requests.slice(1).every(request=>request.body.canvasCode===true));
   if(expectedCalls===3)assert.match(bad.requests[2].body.message,/تلاش قبلی تصویر از اعتبارسنجی بصری عبور نکرد/);
   assert.match(bad.status,expected);
  }
  // Exercise the existing security boundary independently of the lab's text check.
  // Only test capability visibility; no real network or credentials are used.
  const isolated=await ev(`(async()=>{const target=document.createElement('canvas');target.width=target.height=1000;const check='if(typeof document!=="undefined"||typeof localStorage!=="undefined"||typeof fetch!=="undefined"||typeof XMLHttpRequest!=="undefined")throw Error("isolation failed");';await window.NavaCanvasCodeSandbox.render(check+${JSON.stringify(raw)},target,{humanEntities:[{id:'navi-human-1',actor:{label:'آشپز',age:'adult',gender:'female',faceShape:'oval',profile:'front',mood:'happy',eyeStyle:'normal',hairStyle:'long',skinColor:'#edc3a5',hairColor:'#38251e',shirtColor:'#fffdf8',pantsColor:'#292524',hat:true,hatStyle:'chef'},box:{x:270,y:105,width:430,height:790}}],actorLayering:true});return {pixel:Array.from(target.getContext('2d').getImageData(500,240,1,1).data),frames:document.querySelectorAll('iframe[sandbox]').length}})()`);
  assert.deepEqual(isolated.pixel,[237,195,165,255]);assert.equal(isolated.frames,0);
  const locked=await run(raw);
  assert.ok(locked.good&&locked.visible);
  assert.equal(await ev("document.querySelector('#motionOutput').hidden"),false);
  assert.equal(locked.requests.length,2);assert.equal(locked.requests[0].body.canvasCode,false);assert.equal(locked.requests[1].body.canvasCode,true); // motion never starts automatically
  await ev("window.fixtureBase=document.querySelector('#storyboardBasePreview').src");
  const runMotion=async reply=>{
   await ev(`(()=>{window.requests=[];window.fixtureReplies=Array.isArray(${JSON.stringify(reply)})?${JSON.stringify(reply)}.slice():null;window.fixtureReply=Array.isArray(${JSON.stringify(reply)})?'':${JSON.stringify(reply)};document.querySelector('#buildMotion').click()})()`);
   await waitFor(()=>ev("!document.querySelector('#buildMotion').disabled"),35000);
   return ev(`(()=>{const result=document.querySelector('#motionResult'),seek=document.querySelector('#motionSeek'),canvas=document.querySelector('#motionPreview'),ctx=canvas.getContext('2d');const pixel=(x,y)=>Array.from(ctx.getImageData(Math.round(x*.64),Math.round(y*.64),1,1).data);let first={},last={};
   if(!result.hidden){seek.value=0;seek.dispatchEvent(new Event('input'));first={egg:pixel(125,470),chef:pixel(500,240),oil:pixel(250,420),stove:pixel(520,725)};
    seek.value=seek.max;seek.dispatchEvent(new Event('input'));last={egg:pixel(125,470),moved:pixel(440,470),chef:pixel(500,240),oil:pixel(250,420),stove:pixel(520,725)};}
   return {good:document.querySelector('#motionStatus').classList.contains('good'),status:document.querySelector('#motionStatus').textContent,visible:!result.hidden,first,last,same:document.querySelector('#storyboardBasePreview').src===window.fixtureBase,downloadSame:document.querySelector('#downloadInitialFrame').href===window.fixtureBase,baseVisible:!document.querySelector('#storyboardBasePreview').hidden,requests:window.requests,frames:document.querySelectorAll('iframe[sandbox]').length,code:document.querySelector('#motionCode').textContent,max:Number(seek.max)}})()`);
  };
  const motionSyntaxRetry=await runMotion(["const t=progress; ctx.fillStyle = -;",motionRaw]);
  assert.ok(motionSyntaxRetry.good&&motionSyntaxRetry.visible&&motionSyntaxRetry.same,JSON.stringify(motionSyntaxRetry));
  assert.equal(motionSyntaxRetry.requests.length,2);
  assert.match(motionSyntaxRetry.requests[1].body.message,/کد JavaScript حرکت قبلی در parser رد شد/);
  assert.match(motionSyntaxRetry.requests[1].body.message,/Unexpected token/);
  const moved=await runMotion(motionRaw);
  assert.ok(moved.good&&moved.visible,JSON.stringify(moved)+' '+errors.join('; '));
  assert.ok(moved.same&&moved.downloadSame&&moved.baseVisible);assert.equal(moved.frames,0);assert.equal(moved.code,motionRaw);assert.equal(moved.max,24);
  assert.equal(moved.requests.length,1);assert.ok(moved.requests[0].body.canvasCode&&!moved.requests[0].body.image&&moved.requests[0].body.message.includes(raw));
  assert.ok(moved.requests[0].body.message.includes('قرارداد حرکت عمومی')&&moved.requests[0].body.message.includes('مبدأ')&&moved.requests[0].body.message.includes('مقصد'));
  assert.deepEqual(moved.first.egg,[238,255,0,255]);assert.deepEqual(moved.last.moved,[238,255,0,255]);assert.deepEqual(moved.last.egg,[237,233,223,255]);
  for(const name of ['chef','oil','stove'])assert.deepEqual(moved.last[name],moved.first[name],name);
  for(const [reply,expected] of [
   ['ctx.fillRect(0,0,100,100);',/progress/],
   [motionRaw+';fetch("https://example.invalid")',/محدودیت/],
   ['ctx.fillStyle="#000";ctx.fillRect(0,500,1000,500);const t=progress;',/بخش زیادی/],
   ['ctx.drawImage(reference,0,0);const t=progress;',/پیوسته/],
   ['ctx.fillRect(progress,0,20,20);throw Error("fixture error");',/fixture error/]
  ]){
   const failed=await runMotion(reply);
   assert.ok(!failed.good&&!failed.visible&&failed.same&&failed.downloadSame&&failed.baseVisible,JSON.stringify(failed));
   assert.equal(failed.frames,0);assert.equal(failed.requests.length,1);assert.equal(failed.code,'');assert.match(failed.status,expected);
  }
  // Foreground prop motion near the character's face must not be rejected by a guessed rectangular pixel lock.
  const foregroundCode='ctx.fillStyle="#ff0000";ctx.fillRect(400+progress*100,300,70,70);ctx.fillStyle="#00ff00";ctx.fillRect(350+progress*200,520,80,70);const t=progress;';
  const foreground=await runMotion(foregroundCode);
  assert.ok(foreground.good&&foreground.visible,JSON.stringify(foreground)+' '+errors.join('; '));
  assert.ok(foreground.same&&foreground.downloadSame&&foreground.baseVisible);assert.equal(foreground.code,foregroundCode);assert.deepEqual(foreground.last.chef,foreground.first.chef,'character face remains pixel-identical');
  // Existing PNG can be imported without a generation API call. Motion
  // then uses the existing JPEG attachment path, not a new still image.
  await ev(`(async()=>{const image=document.querySelector('#storyboardBasePreview');await image.decode();const c=document.createElement('canvas');c.width=c.height=1000;c.getContext('2d').drawImage(image,0,0);
   const blob=await new Promise(r=>c.toBlob(r,'image/png'));const input=document.querySelector('#importInitialFrame'),dt=new DataTransfer();dt.items.add(new File([blob],'base.png',{type:'image/png'}));window.requests=[];input.files=dt.files;input.dispatchEvent(new Event('change'));
  })()`);
  await waitFor(()=>ev("!document.querySelector('#buildStoryboard').disabled"));
  assert.equal(await ev('window.requests.length'),0);
  assert.match(await ev("document.querySelector('#storyboardStatus').textContent"),/PNG قبلی/);
  await ev("window.fixtureBase=document.querySelector('#storyboardBasePreview').src");
  const imported=await runMotion(motionRaw);
  assert.ok(imported.good&&imported.same&&imported.downloadSame,JSON.stringify(imported));
  assert.equal(imported.requests.length,1);assert.equal(imported.requests[0].body.image.mimeType,'image/jpeg');assert.ok(imported.requests[0].body.image.data.length>0&&imported.requests[0].body.image.data.length<=1500000);
  // Directly probe capability visibility in the new isolated Worker.
  const isolationMotion=await ev(`(async()=>{const image=document.querySelector('#storyboardBasePreview');await image.decode();const c=document.createElement('canvas');c.width=c.height=1000;c.getContext('2d').drawImage(image,0,0);const code='if(typeof document!=="undefined"||typeof localStorage!=="undefined"||typeof fetch!=="undefined"||typeof XMLHttpRequest!=="undefined")throw Error("isolation failed");'+${JSON.stringify(motionRaw)};const frames=await window.NavaFirstFrameMotion.render(code,c);const count=frames.length;window.NavaFirstFrameMotion.closeFrames(frames);return {count,iframes:document.querySelectorAll('iframe[sandbox]').length}})()`);
  assert.deepEqual(isolationMotion,{count:25,iframes:0});
  const smallObjectMotion=await ev(`(async()=>{const c=document.createElement('canvas');c.width=c.height=1000;const g=c.getContext('2d');g.fillStyle='#06070b';g.fillRect(0,0,1000,1000);const code='const x=300+progress*180;ctx.fillStyle="#e65b22";ctx.beginPath();ctx.arc(x,500,7,0,Math.PI*2);ctx.fill();';const frames=await window.NavaFirstFrameMotion.render(code,c);const count=frames.length;window.NavaFirstFrameMotion.closeFrames(frames);return {count}})()`);
  assert.deepEqual(smallObjectMotion,{count:25});
  // A hidden same-origin studio iframe can render the real PNG with no UI click,
  // navigation, manual transfer or cast of untrusted JavaScript into the host.
  const videoSource=await fs.readFile(require('node:path').join(root,'video-studio.js'),'utf8');
  const captionRenderer=videoSource.slice(videoSource.indexOf('  function drawDirectCanvasCaption('),videoSource.indexOf('  function drawFrame('));
  const auto=await ev(`(async()=>{window.requests=[];window.fixtureReply=${JSON.stringify(topicCode)};const f=document.createElement('iframe');f.hidden=true;f.loading='eager';f.src='navi-first-frame-lab.html?embed=video';await new Promise((resolve,reject)=>{f.onload=resolve;f.onerror=reject;document.body.append(f)});try{const child=f.contentWindow;child.fetch=window.fetch;const result=await child.NavaFirstFrameLab.generate('آشپز زن در حال پخت نیمرو');const bitmap=await createImageBitmap(result.blob);const c=document.createElement('canvas');c.width=c.height=1000;const g=c.getContext('2d');g.drawImage(bitmap,0,0);bitmap.close();const egg=Array.from(g.getImageData(120,460,1,1).data);window.fixtureReply=${JSON.stringify(motionRaw)};const frames=await child.NavaFirstFrameLab.animate('آشپز زن در حال پخت نیمرو',result.blob,{baseCode:result.baseCode,motionRegions:result.motionRegions});g.clearRect(0,0,1000,1000);g.drawImage(frames.at(-1),0,0,1000,1000);const moved=Array.from(g.getImageData(435,470,1,1).data);const frameCount=frames.length;frames.forEach(x=>x.close());window.fixtureAnalysis='صدا: chime\\nآماده‌سازی نیمرو\\nتخم‌مرغ را بپزید';const copy=await child.NavaFirstFrameLab.caption('آشپز زن در حال پخت نیمرو',{seconds:8,sceneCount:1,vision:result.visionImage});const draw=new Function('resolveVideoLayerFont',${JSON.stringify(captionRenderer)}+';return drawDirectCanvasCaption;')(()=> 'sans-serif');const before=g.getImageData(0,600,1000,400).data;draw(g,1000,1000,{layers:[{text:copy.text.split('\\n')[0],delay:0}]},1);const after=g.getImageData(0,600,1000,400).data;let changed=0,white=0;for(let i=0;i<after.length;i+=4){if(after[i]!==before[i]||after[i+1]!==before[i+1]||after[i+2]!==before[i+2]){changed++;if(after[i]>240&&after[i+1]>240&&after[i+2]>240)white++;}}return {copy,changed,white,captionRequest:window.requests.at(-1).body,size:result.blob.size,type:result.blob.type,vision:result.visionImage.mimeType,egg,moved,frameCount,noManualUI:child.document.querySelector('#storyboardBasePreview').hidden,requests:window.requests.length}}finally{f.remove()}})()`);
  assert.ok(auto.size>24&&auto.type==='image/png'&&auto.vision==='image/jpeg'&&auto.noManualUI);
  assert.deepEqual(auto.egg,[238,255,0,255]);assert.deepEqual(auto.moved,[238,255,0,255]);assert.equal(auto.frameCount,25);assert.equal(auto.requests,4);assert.deepEqual(auto.copy,{text:"آماده‌سازی نیمرو\nتخم‌مرغ را بپزید",sound:"chime"});assert.ok(auto.changed>1000&&auto.white>100);assert.equal(auto.captionRequest.canvasCode,false);assert.equal(auto.captionRequest.videoPlan,undefined);
  // Actual isolated renderer and host recovery, with queued provider fixtures.
  const recovery=await ev(`(async()=>{
   const f=document.createElement('iframe');f.hidden=true;f.src='navi-first-frame-lab.html?embed=video';await new Promise((resolve,reject)=>{f.onload=resolve;f.onerror=reject;document.body.append(f)});
   try{
    const child=f.contentWindow,valid=\`موضوع اصلی: نمای آموزشی از اجاق و ابزار، آماده‌سازی وسایل روی سطح کار، با چیدمان مشخص و طبیعی.\`,humanCode=${JSON.stringify(raw)},noActor=${JSON.stringify(topicCode)},results=[];
    for(const item of [
     {prompt:'نمای نزدیک چرخ دوچرخه',analysis:[valid],code:[humanCode,noActor],human:false},
     {prompt:'آشپز زن در حال پخت نیمرو',analysis:[valid],code:[noActor],human:false},
     {prompt:'آشپز زن در حال پخت نیمرو',analysis:[valid],code:[humanCode+';placeSceneActor("navi-human-1");',noActor],human:false},
     {prompt:'نمای نزدیک چرخ دوچرخه',analysis:['{"schema":"not-a-text-inventory"}','کم'],code:[noActor],human:false},
     {prompt:'آشپز زن در حال پخت نیمرو',analysis:[valid],code:[noActor+';drawHumanFigure(ctx,{});',noActor],human:false},
     {prompt:'نمای نزدیک چرخ دوچرخه',analysis:[valid],code:['const bad=ctx.createLinearGradient(0,0,width,height);bad.addColorStop(0,"#silver");bad.addColorStop(1,"#ffffff");ctx.fillStyle=bad;ctx.fillRect(0,0,width,height);',noActor],human:false}
    ]){
     const requests=[],analysis=[...item.analysis],codes=[...item.code];
     child.fetch=async(url,opt)=>{const body=JSON.parse(opt.body);requests.push(body);const reply=body.canvasCode?codes.shift():analysis.shift();if(reply===undefined)throw Error('unexpected extra request');return {ok:true,status:200,json:async()=>({success:true,reply})};};
     const generated=await child.NavaFirstFrameLab.generate(item.prompt,()=>{},{shotMode:true,actorPrompt:item.prompt,humanIdentity:{id:'stale-human',actor:{label:'chef'}}});
     const drawings=requests.filter(r=>r.canvasCode),last=drawings.at(-1).message;
     results.push({size:generated.blob.size,requests:requests.length,draws:drawings.length,human:!!generated.humanIdentity,inventory:generated.inventory,last,expectedHuman:item.human,fallback:!!item.fallback});
    }
    const securityRequests=[];
    child.fetch=async(url,opt)=>{const body=JSON.parse(opt.body);securityRequests.push(body);return {ok:true,status:200,json:async()=>({success:true,reply:body.canvasCode?noActor+';fetch("https://example.invalid")':valid})};};
    let securityRejected=false;try{await child.NavaFirstFrameLab.generate('نمای نزدیک چرخ دوچرخه',()=>{},{shotMode:true});}catch(e){securityRejected=/محدودیت/.test(e.message);}
    return {results,securityRejected,securityRequests:securityRequests.length,frames:child.document.querySelectorAll('iframe[sandbox]').length};
   }finally{f.remove();}
  })()`);
  assert.equal(recovery.results.length,6);assert.deepEqual(recovery.results.map(r=>r.requests),[2,1,2,1,2,2]);
  assert.deepEqual(recovery.results.map(r=>r.draws),[2,1,2,1,2,2]);
  assert.match(recovery.results[5].last,/کد تصویر مرحله قبل هنگام ساخت گرادیان یک رنگ نامعتبر داشت/);
  assert.ok(recovery.results.every(r=>r.size>24&&r.human===r.expectedHuman));
  assert.ok(recovery.results.every(r=>!r.human&&r.last.includes('قانون قطعی بخش موضوعی ویدئو')&&!r.last.includes('placeSceneActor("navi-human-1")')));
  assert.match(recovery.results[3].inventory,/موجودی این نما از شرح بصری مرحله/);assert.doesNotMatch(recovery.results[3].last,/not-a-text-inventory/);
  assert.ok(recovery.securityRejected);assert.equal(recovery.securityRequests,1);assert.equal(recovery.frames,0);
  // Full timeline: ordinary text, a second motion starts from the actual
  // final raster of the preceding phase, not its original still image.
  const secondMotion='ctx.fillStyle="#a900b5";ctx.fillRect(415,450,55,60);ctx.drawImage(reference,415,450,55,60,415+progress*100,450,55,60);';
  const timelineText='7 | 3 | برش | آشپز تخم‌مرغ را از کنار اجاق برمی‌دارد | مواد را آماده کنید. تخم‌مرغ و ابزار را کنار اجاق بگذارید. | rustle\n19 | 8 | ادامه | آشپز تخم‌مرغ را به مرکز ماهیتابه منتقل می‌کند | تخم‌مرغ را اضافه کنید. سفیده را تا بسته‌شدن بپزید. | click\n14 | 5.5 | ادامه | نیمرو در همان ماهیتابه آماده پخت می‌شود | نیمرو آماده است. زرده را مطابق سلیقه نگه دارید. | impact\n12 | 2 | ادامه | آشپز نیمروی آماده را در بشقاب سرو می‌کند | در پایان، نیمرو را سرو کنید. ظرف آماده است. | chime';
  const studioSource=await fs.readFile(path.join(root,'video-studio.js'),'utf8');
  const timingSource=studioSource.slice(studioSource.indexOf('  function directRequestedDuration('),studioSource.indexOf('  function applyDirectCanvasScenes('));
  const full=await ev(`(async()=>{const f=document.createElement('iframe');f.hidden=true;f.src='navi-first-frame-lab.html?embed=video';await new Promise((resolve,reject)=>{f.onload=resolve;f.onerror=reject;document.body.append(f)});try{const child=f.contentWindow;child.fetch=window.fetch;window.requests=[];window.fixtureAnalysis=${JSON.stringify(timelineText)};const timeline=await child.NavaFirstFrameLab.timeline('آموزش کامل نیمرو',{requestedSeconds:null,photoCount:0});const timelineBody=window.requests[0].body;
    const timing=new Function(${JSON.stringify(timingSource+';return {normalizeDirectTimeline,directMotionFrameCount,directMotionFrameIndex,directMotionStorageSize}')})();const paced=timing.normalizeDirectTimeline('آموزش کامل نیمرو',timeline,0),storageSize=timing.directMotionStorageSize(paced.shots);
    const c=document.createElement('canvas');c.width=c.height=1000;const g=c.getContext('2d');await child.NavaCanvasCodeSandbox.render(${JSON.stringify(topicCode)},c);const source=await new Promise(resolve=>c.toBlob(resolve,'image/png'));window.fixtureReply=${JSON.stringify(motionRaw)};const one=await child.NavaFirstFrameLab.animate(timeline.shots[0].description,source,{shotMode:true,seconds:paced.shots[0].motionSeconds,frameCount:timing.directMotionFrameCount(paced.shots[0].motionSeconds),storageSize});const tailCanvas=document.createElement('canvas');tailCanvas.width=tailCanvas.height=640;tailCanvas.getContext('2d').drawImage(one.at(-1),0,0);const tail=await new Promise(resolve=>tailCanvas.toBlob(resolve,'image/png'));const last=Array.from(tailCanvas.getContext('2d').getImageData(278,300,1,1).data);window.fixtureReply=${JSON.stringify(secondMotion)};const two=await child.NavaFirstFrameLab.animate(timeline.shots[1].description,tail,{shotMode:true,seconds:paced.shots[1].motionSeconds,frameCount:timing.directMotionFrameCount(paced.shots[1].motionSeconds),storageSize});g.drawImage(two[0],0,0,1000,1000);const start=Array.from(g.getImageData(435,470,1,1).data);g.drawImage(two.at(-1),0,0,1000,1000);const end=Array.from(g.getImageData(535,470,1,1).data);const restored=Array.from(g.getImageData(435,470,1,1).data);const firstWidth=one[0].width,lastWidth=two.at(-1).width;one.forEach(b=>b.close());two.forEach(b=>b.close());return {timeline,timelineBody,paced,pacedIndices:[timing.directMotionFrameIndex(two.length,4/19,19,8),timing.directMotionFrameIndex(two.length,8/19,19,8)],counts:[one.length,two.length],storageSize,firstWidth,lastWidth,firstDuration:timeline.shots.reduce((sum,shot)=>sum+shot.seconds,0),last,start,end,restored,requests:window.requests.length,motionBody:window.requests.at(-1).body.message};}finally{f.remove()}})()`);
  assert.equal(full.timeline.shots.length,4);assert.equal(full.firstDuration,52);assert.equal(full.timelineBody.canvasCode,false);assert.equal(full.timelineBody.videoPlan,undefined);assert.match(full.timelineBody.message,/دو جملهٔ کامل و مستقل/);assert.match(full.timelineBody.message,/هیچ مرحله‌ای.*حذف/);assert.equal(full.requests,4);assert.deepEqual(full.last,[238,255,0,255]);assert.deepEqual(full.start,[238,255,0,255]);assert.deepEqual(full.end,[238,255,0,255]);assert.deepEqual(full.restored,[169,0,181,255]);assert.equal(full.paced.seconds,52);assert.deepEqual(full.paced.shots.map(x=>x.motionSeconds),[3,8,5.5,2]);assert.deepEqual(full.paced.shots.map(x=>x.seconds),[7,19,14,12]);assert.deepEqual(full.counts,[55,145]);assert.equal(full.firstWidth,full.storageSize);assert.equal(full.lastWidth,640);assert.equal(full.pacedIndices[0],72);assert.equal(full.pacedIndices[1],144);assert.ok(full.motionBody.includes('۸')||full.motionBody.includes('8 ثانیه'));
  assert.deepEqual(errors,[]);
  console.log('PASS Chromium: original still-image tests; one raw motion request; locked PNG and stationary pixels retained; egg moved; invalid/static/redrawn motion rejected; imported PNG uses existing vision route; both isolated workers, multi-stage timeline and frame-to-frame continuity verified.');
 }finally{ws?.close();proc.kill();await new Promise(r=>server.close(r));await fs.rm(dir,{recursive:true,force:true}).catch(()=>{})}
}
main().catch(e=>{console.error(e);process.exitCode=1});
