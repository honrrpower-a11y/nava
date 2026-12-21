/* Stage-one only browser regression. Provider replies and drawing code are fixtures. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),http=require('node:http'),os=require('node:os'),path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),delay=ms=>new Promise(r=>setTimeout(r,ms));
const files=new Set(['navi-first-frame-lab.html','canvas-scene-engine.js','canvas-composition-brain.js','canvas-design-pipeline.js','canvas-human-figure.js','canvas-human-character.js','canvas-animal-figure.js','canvas-code-sandbox.js','navi-character-stage.js','canvas-storyboard-motion.js']);
const box=(x,y,width,height)=>({x,y,width,height});
const base=(id,name,kind,position,depth,extra={})=>({id,name,kind,position,depth,visualDescription:name,parts:[],spatial:{placement:'environment',orientation:'متناسب با دوربین',reason:'وضعیت ثابت آغازین'},...extra});
const supported=(id,name,kind,position,depth,supportId,x,y)=>base(id,name,kind,position,depth,{storyboardRole:'sprite',spatial:{placement:'supported',orientation:'ایستاده روی سطح',reason:'اتکا به سطح واقعی'},supportId,supportPoint:{x,y}});
const bg=base('room','آشپزخانه','environment',box(0,0,1000,1000),'background',{storyboardRole:'environment'});
const cook=base('chef','آشپز','person',box(395,115,270,685),'middle',{character:{preset:'chef',profile:'front',pose:'stand',gender:'male',age:'adult',shirtColor:'#1234ab'},parts:['head','body','left arm','right arm','left leg','right leg']});
const stove=supported('stove','اجاق گاز','appliance',box(350,490,340,370),'front','room',500,855);
const counter=supported('counter','پیشخوان','object',box(60,490,290,370),'front','room',100,855);
const egg=supported('egg','تخم مرغ','food',box(102,443,55,60),'front','counter',130,495);
const pan=supported('pan','ماهیتابه','tool',box(415,440,185,72),'front','stove',490,500);
const oil=supported('oil','روغن','food',box(212,365,73,138),'front','counter',250,495);
const assets=[stove,counter,egg,pan,oil].map(e=>({name:e.name,kind:e.kind,reason:'برای وضعیت آغازین'}));
const story={schema:'nava.visual.storyboard.v1',title:'نیمرو',continuity:'SUBJECT_BIBLE آشپز با لباس آبی ثابت، ENVIRONMENT_BIBLE آشپزخانه و پیشخوان ثابت، VISUAL_STYLE نور طبیعی، سبک واقع‌گرایانه و دوربین ثابت',requiredAssets:assets,scenes:[{id:'one',title:'آماده‌سازی',action:'آشپز تخم مرغ و روغن را آماده می‌کند.',visualPrompt:'آشپز در آشپزخانه پشت اجاق و تمام وسایل روی سطح کار دیده می‌شوند.'},{id:'two',title:'پخت',action:'آشپز نیمرو را می‌پزد.',visualPrompt:'آشپز کنار اجاق گاز و ماهیتابه مشغول پخت تخم مرغ است.'}]};
const plan={schema:'nava.visual.scene-plan.v1',subject:'آشپز و نیمرو',action:{actor:'chef',verb:'prepares',target:'stove'},composition:{viewpoint:'front eye-level',background:'kitchen',lighting:'daylight'},requiredAssets:assets,entities:[bg,cook,stove,counter,egg,pan,oil],relations:[...([stove,counter,egg,pan,oil].map(e=>({subject:e.id,object:e.supportId,relation:'on',meaning:'placed on support'}))),{subject:'chef',object:'stove',relation:'behind',meaning:'cook behind stove'}]};
const colors={stove:'#cc4400',counter:'#754922',egg:'#eeff00',pan:'#a900b5',oil:'#00bbaa'};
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
   localStorage.setItem('nava_navi_session','fixture');localStorage.setItem('nava_navi_expiry',String(Date.now()+1e6));
   window.requests=[];window.fixtureStories=[];window.fixturePlans=[];window.fixtureReview='pass';
   const colors=${JSON.stringify(colors)},originalFetch=window.fetch.bind(window);
   window.fetch=async(url,opt)=>{
    if(!opt?.body)return originalFetch(url,opt);
    const b=JSON.parse(opt.body);window.requests.push(b);
    let out;
    if(b.message.startsWith('NAVI_SPATIAL_REVIEW:')){
      const verdict=b.images&&window.fixtureReview==='revise'?'revise':'pass';
      out={schema:'nava.visual.spatial-review.v1',verdict,repairTarget:verdict==='revise'?'assets':undefined,issues:verdict==='revise'?['fixture: one asset is obscured']:[]};
    } else if(b.canvasCode&&b.canvasLayer){
      const slots=JSON.parse(b.message.split('فقط دارایی‌ها: ').at(-1).split('\\n')[0]);
      window.lastSlots=slots;
      const draw=slots.map(({id,position:p})=>'ctx.fillStyle='+JSON.stringify(colors[id]||'#fff')+';ctx.fillRect('+[p.x,p.y,p.width,p.height].join(',')+');').join('');
      return {ok:true,status:200,json:async()=>({success:true,reply:draw})};
    } else if(b.canvasCode){
      return {ok:true,status:200,json:async()=>({success:true,reply:'ctx.fillStyle="#ede9df";ctx.fillRect(0,0,1000,1000);'})};
    } else if(b.message.startsWith('تو کارگردان هنری')){
      out=window.fixtureStories.shift();if(!out)throw Error('unexpected outline request');
    } else {
      out=window.fixturePlans.shift();if(!out)throw Error('unexpected request '+b.message.slice(0,120));
    }
    return {ok:true,status:200,json:async()=>({success:true,reply:JSON.stringify(out)})};
   };
  `});
  await call('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/navi-first-frame-lab.html'});
  await waitFor(()=>ev('document.readyState==="complete" && !!window.NavaStoryboardMotion'));
  const run=async(stories,plans,review='pass')=>{
   await ev(`(()=>{window.requests=[];window.fixtureStories=${JSON.stringify(stories)};window.fixturePlans=${JSON.stringify(plans)};window.fixtureReview=${JSON.stringify(review)};document.querySelector('#storyPrompt').value='آشپز در حال درست کردن نیمرو';document.querySelector('#buildStoryboard').click()})()`);
   await waitFor(()=>ev("!document.querySelector('#buildStoryboard').disabled"),45000);
   return ev(`(async()=>{const image=document.querySelector('#storyboardBasePreview');let pixels={};if(!image.hidden){await image.decode();const c=document.createElement('canvas');c.width=c.height=1000;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);for(const [id,x,y] of [['stove',520,725],['pan',500,470],['egg',125,470],['oil',250,420]])pixels[id]=Array.from(ctx.getImageData(x,y,1,1).data);};return {status:document.querySelector('#storyboardStatus').textContent,good:document.querySelector('#storyboardStatus').classList.contains('good'),visible:!image.hidden,download:!document.querySelector('#downloadInitialFrame').hidden,inventory:[...document.querySelectorAll('#initialInventory li')].map(e=>e.textContent),motionCalls:window.requests.filter(r=>r.message.startsWith('تمام صحنه‌ها را در یک نقشه حرکت')).length,requests:window.requests.map(r=>({code:!!r.canvasCode,layer:!!r.canvasLayer,visual:!!r.images,outline:r.message.startsWith('تو کارگردان هنری')})),pixels}})()`);
  };
  const missing=structuredClone(story);missing.requiredAssets=missing.requiredAssets.filter(x=>x.name!=='روغن');
  const absent=await run([missing,missing],[]);
  assert.equal(absent.visible,false);assert.match(absent.status,/روغن/);assert.equal(absent.requests.some(x=>x.code),false);
  const wrong=structuredClone(plan);wrong.entities.find(x=>x.id==='chef').position.x=710;
  const good=await run([missing,story],[wrong,plan]);
  assert.ok(good.good&&good.visible&&good.download,JSON.stringify(good)+' '+errors.join('; '));
  assert.equal(good.motionCalls,0);assert.equal(good.requests.filter(x=>x.code).length,2);
  for(const name of ['آشپز','اجاق گاز','تخم مرغ','ماهیتابه','روغن'])assert.ok(good.inventory.some(x=>x.includes(name)),name);
  for(const [id,color] of Object.entries(colors).filter(([id])=>id!=='counter')){const rgb=color.match(/[0-9a-f]{2}/g).map(v=>parseInt(v,16));assert.deepEqual(good.pixels[id],[...rgb,255],id)}
  const rejected=await run([story],[plan],'revise');
  assert.ok(rejected.visible&&!rejected.good&&!rejected.download,JSON.stringify(rejected));assert.equal(rejected.motionCalls,0);
  assert.deepEqual(errors,[]);
  console.log('PASS Chromium: missing inventory blocks rendering; wrong cook layout is repaired before drawing; all four initial objects have visible fixture pixels; no motion request; rejected visual remains unapproved.');
 }finally{ws?.close();proc.kill();await new Promise(r=>server.close(r));await fs.rm(dir,{recursive:true,force:true}).catch(()=>{})}
}
main().catch(e=>{console.error(e);process.exitCode=1});
