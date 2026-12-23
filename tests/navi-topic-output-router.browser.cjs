/* Browser fixture: real embedded labs and shared routing, no live NAVI calls. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),os=require('node:os');
const {spawn,spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),delay=ms=>new Promise(r=>setTimeout(r,ms));
async function waitFor(fn,timeout=90000){const end=Date.now()+timeout;while(Date.now()<end){if(await fn())return;await delay(100)}throw Error('Timed out waiting for topic output')}
const plan={schema:'nava.visual.motion-steps.v1',title:'آموزش نیمرو',subtitle:'سه نکته کاربردی',steps:[
 {title:'مواد لازم',description:'تخم‌مرغ تازه آماده است.',lines:['ماهیتابه تمیز','روغن کم','نمک']},
 {title:'شروع پخت',description:'روغن گرم می‌شود.',lines:['حرارت متوسط','شکستن تخم‌مرغ','سفیده در تابه']},
 {title:'نتیجه',description:'نیمرو آماده می‌شود.',lines:['سفیده بسته','زرده پخته','بشقاب سرو']}
],cta:'این نکته را ذخیره کن'};
const independent={title:'آموزش نیمرو',slides:plan.steps.map((s,i)=>({tag:'بخش '+(i+1),title:s.title,items:[s.description,...s.lines],itemVisuals:[[],[],[],[]]}))};
const artwork={schema:'nava.visual.scene-plan.v1',subject:'ابزار آشپزی',entities:[
 {id:'pan',name:'ماهیتابه',kind:'object',visualDescription:'ماهیتابه روی سطح',position:{x:100,y:160,width:700,height:540},depth:'middle'},
 {id:'egg',name:'تخم مرغ',kind:'object',visualDescription:'تخم مرغ خام',position:{x:100,y:700,width:200,height:200},depth:'front'},
 {id:'oil',name:'روغن',kind:'object',visualDescription:'ظرف روغن',position:{x:700,y:50,width:200,height:380},depth:'back'}
],relations:[{subject:'egg',object:'pan',relation:'کنار',meaning:'اشیای روی سطح'}],itemMappings:[0,1,2,3].map((itemIndex)=>({itemIndex,entityIds:['pan','egg','oil'],meaning:'آشپزی'}))};
const canvasCode='ctx.fillStyle="#ede9df";ctx.fillRect(0,0,1000,1000);ctx.fillStyle="#374151";ctx.fillRect(100,160,650,540);ctx.fillStyle="#f1ca64";ctx.fillRect(700,50,200,380);ctx.fillStyle="#f7fafc";ctx.fillRect(100,700,200,200);';
async function main(){
 const chrome=process.env.CHROME_BIN||['chromium','google-chrome','chromium-browser'].find(x=>spawnSync(x,['--version'],{stdio:'ignore'}).status===0);assert.ok(chrome,'Chromium required');
 const index=await fs.readFile(path.join(root,'index.html'),'utf8'),start=index.indexOf('<section class="nava-video-build-panel nava-video-navi-simple"'),end=index.indexOf('<section class="nava-video-build-panel" data-build-panel="manual"',start);assert.ok(start>0&&end>start);
 let controls=index.slice(start,end);
 // The real topic panel is closed after its optional scene-only details.
 if(!controls.trim().endsWith('</section>'))controls+='</section>';
 const harness='<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="video-studio.css"><div id="avPage"><div id="navaVideoEngine" class="nava-video-engine navi-build-active" data-build-mode-active="navi">'+controls+'<div class="nava-video-shared-output" data-topic-scene-only id="sceneOutput">scene</div><button id="navaVideoRender">render</button></div></div><script src="navi-topic-output-router.js"></script><script>window.sceneClicks=0;document.querySelector("#navaVideoAskNavi").onclick=()=>sceneClicks++;NavaTopicOutputRouter.mount(document.querySelector("#navaVideoEngine"));</script>';
 const allowed=new Set(['video-studio.css','navi-topic-output-router.js','navi-prompt-motion-video-lab.html','navi-carousel-motion-lab.html','navi-carousel-artwork.js','canvas-scene-engine.js','canvas-composition-brain.js','canvas-human-figure.js','canvas-human-character.js','canvas-animal-figure.js','canvas-code-sandbox.js','navi-first-frame-lab.html']);
 const server=http.createServer(async(req,res)=>{const file=new URL(req.url,'http://localhost').pathname.slice(1);if(file==='harness'){res.setHeader('content-type','text/html; charset=utf-8');res.end(harness);return}if(!allowed.has(file)){res.writeHead(404).end();return}try{res.setHeader('content-type',file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css':'application/javascript; charset=utf-8');res.end(await fs.readFile(path.join(root,file)))}catch{res.writeHead(404).end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const dir=await fs.mkdtemp(path.join(os.tmpdir(),'navi-topic-router-')),proc=spawn(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:'ignore'});let ws;
 try{
  let port;await waitFor(async()=>{try{port=(await fs.readFile(path.join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0];return port}catch{return false}},30000);
  const target=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true})});
  const pending=new Map(),errors=[];let seq=0;ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const [r,j]=pending.get(m.id);pending.delete(m.id);m.error?j(Error(JSON.stringify(m.error))):r(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text)});
  const call=(method,params={})=>new Promise((r,j)=>{pending.set(++seq,[r,j]);ws.send(JSON.stringify({id:seq,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
  await call('Page.enable');await call('Runtime.enable');await call('Network.enable');await call('Network.setBlockedURLs',{urls:['https://*']});
  await call('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{if(location.protocol!=='http:')return;try{
    if(window===window.top){window.requests=[];localStorage.setItem('nava_navi_session','fixture');localStorage.setItem('nava_navi_expiry',String(Date.now()+1e6))}
    window.fetch=async(url,opt)=>{const body=JSON.parse(opt.body);window.top.requests.push(body);const headline=${JSON.stringify(plan)},independent=${JSON.stringify(independent)},artwork=${JSON.stringify(artwork)},code=${JSON.stringify(canvasCode)};
    const reply=body.graphicDesignPlan?JSON.stringify(headline):body.page==='contentPage'?JSON.stringify(independent):body.canvasCode?code:JSON.stringify(artwork);
    return {ok:true,status:200,json:async()=>({success:true,reply})}
    };
   }catch(_){}})()`});
  await call('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/harness'});
  await waitFor(()=>ev('document.readyState==="complete"&&!!window.NavaTopicOutputRouter'));
  const state=()=>ev(`(()=>{const $=id=>document.getElementById(id),h=$('navaTopicHeadlineFrame'),c=$('navaTopicCarouselFrame'),a=$('navaTopicAnimationFrame'),ad=a.contentDocument;return {scene:getComputedStyle($('navaVideoAskNavi')).display!=='none',headline:!h.hidden,carousel:!c.hidden,animation:!a.hidden,busy:$('navaTopicOutputBuild').disabled,status:$('navaTopicOutputStatus').textContent,requests:window.requests,sceneClicks:window.sceneClicks,hTitle:h.contentDocument?.getElementById('title')?.value,cSlides:c.contentDocument?.querySelectorAll('.slide-card').length,zip:!!c.contentDocument?.getElementById('downloadAllPng')&&!c.contentDocument.getElementById('downloadAllPng').disabled,carouselVideoBox:c.contentDocument?.querySelector('.video-box')?getComputedStyle(c.contentDocument.querySelector('.video-box')).display:null,animationVideoBox:ad?.querySelector('.video-box')?getComputedStyle(ad.querySelector('.video-box')).display:null,animationSlides:ad?.getElementById('slides')?getComputedStyle(ad.getElementById('slides')).display:null,animationRecord:ad?.getElementById('record')? !ad.getElementById('record').disabled:false}})()`);
  const run=async(mode,request)=>{await ev(`(()=>{window.requests=[];const m=document.querySelector('#navaTopicOutputMode'),b=document.querySelector('#navaVideoBrief');m.value=${JSON.stringify(mode)};m.dispatchEvent(new Event('change'));b.value=${JSON.stringify(request)};b.dispatchEvent(new Event('input'));document.querySelector('#navaTopicOutputBuild').click()})()`);await waitFor(async()=>!(await state()).busy);return state()};
  assert.equal((await state()).scene,true);await ev("document.querySelector('#navaVideoAskNavi').click()");assert.equal((await state()).sceneClicks,1);
  const h=await run('headline','آموزش نیمرو، کلیپ تیتر وار');assert.ok(h.headline&&!h.carousel&&!h.animation&&!h.scene,JSON.stringify(h));assert.equal(h.hTitle,plan.title);assert.equal(h.requests.length,2);assert.ok(h.requests.every(r=>r.graphicDesignPlan));
  const c=await run('carousel','آموزش نیمرو، کاروسل');assert.ok(c.carousel&&!c.headline&&!c.animation&&!c.scene,JSON.stringify(c));assert.equal(c.carouselVideoBox,'block');assert.equal(c.cSlides,3);assert.ok(c.zip);assert.equal(c.requests.filter(r=>r.page==='contentPage').length,1);assert.equal(c.requests.filter(r=>r.graphicDesignPlan).length,0);
  // Carousel mode offers both PNG and the very same motion renderer. Starting
  // a preview must animate its existing artwork without a second NAVI request.
  const carouselState=()=>ev(`(()=>{const d=document.getElementById('navaTopicCarouselFrame').contentDocument,$=id=>d.getElementById(id),canvas=$('animationCanvas');return {play:!$('play').disabled,record:!$('record').disabled,canvasHidden:getComputedStyle(canvas).display==='none',videoHidden:getComputedStyle($('videoPreview')).display==='none',downloadHidden:$('videoDownload').hidden,status:$('videoStatus').textContent,frame:canvas.hidden?null:canvas.toDataURL(),requests:window.requests.length,slides:d.querySelectorAll('.slide-card').length}})()`);
  const initial=await carouselState();assert.ok(initial.play&&initial.record&&initial.canvasHidden&&initial.videoHidden&&initial.downloadHidden);
  await ev("document.getElementById('navaTopicCarouselFrame').contentDocument.getElementById('play').click()");
  const firstFrame=await carouselState();assert.ok(!firstFrame.canvasHidden&&firstFrame.frame&&firstFrame.videoHidden);
  await waitFor(async()=>{const p=await carouselState();return p.frame&&p.frame!==firstFrame.frame});
  const preview=await carouselState();assert.equal(preview.requests,c.requests.length);assert.equal(preview.slides,c.cSlides);assert.ok(preview.record);
  const a=await run('animation','آموزش نیمرو، انیمیشن متحرک');assert.ok(a.animation&&!a.headline&&!a.carousel&&!a.scene,JSON.stringify(a));assert.equal(a.animationVideoBox,'block');assert.equal(a.animationSlides,'none');assert.equal(a.animationRecord,true);assert.equal(a.requests.filter(r=>r.page==='contentPage').length,1);assert.ok(a.requests.some(r=>r.canvasCode===true));
  await ev("document.querySelector('#navaVideoBrief').value='درخواست تازه';document.querySelector('#navaVideoBrief').dispatchEvent(new Event('input'))");const stale=await state();assert.ok(!stale.headline&&!stale.carousel&&!stale.animation,'old outputs must not appear for a changed prompt');
  assert.equal(stale.sceneClicks,1);assert.deepEqual(errors,[]);console.log('PASS Chromium: independent scene, carousel, animation and headline-video routing; carousel PNG and motion from the same artwork; no repeat NAVI request; separate animation surface; stale-output isolation.');
 }finally{ws?.close();proc.kill();await new Promise(r=>server.close(r));await fs.rm(dir,{recursive:true,force:true}).catch(()=>{})}
}
main().catch(e=>{console.error(e);process.exitCode=1});
