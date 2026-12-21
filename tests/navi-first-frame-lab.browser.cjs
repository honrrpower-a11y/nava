/* Stage-one only browser regression. Provider replies and drawing code are fixtures. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),http=require('node:http'),os=require('node:os'),path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),delay=ms=>new Promise(r=>setTimeout(r,ms));
const files=new Set(['navi-first-frame-lab.html','canvas-human-figure.js','canvas-human-character.js','canvas-animal-figure.js','canvas-code-sandbox.js']);
const shapes=[
 ['background','#ede9df',0,0,1000,1000],
 ['chef','#1234ab',395,115,270,685],
 ['stove','#cc4400',350,490,340,370],
 ['counter','#754922',60,490,290,370],
 ['egg','#eeff00',102,443,55,60],
 ['pan','#a900b5',415,440,185,72],
 ['oil','#00bbaa',212,365,73,138]
];
const raw=shapes.map(([,color,x,y,w,h])=>'ctx.fillStyle='+JSON.stringify(color)+';ctx.fillRect('+[x,y,w,h].join(',')+');').join('\n');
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
    window.requests=[];window.fixtureReply='';
    window.fetch=async(url,opt)=>{
     if(!opt?.body)throw Error('unexpected network request');
     window.requests.push({url,body:JSON.parse(opt.body),headers:opt.headers});
     return {ok:true,status:200,json:async()=>({success:true,reply:window.fixtureReply})};
    };
   }
  `});
  await call('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/navi-first-frame-lab.html'});
  await waitFor(()=>ev('document.readyState==="complete" && !!window.NavaCanvasCodeSandbox'));
  const run=async reply=>{
   await ev(`(()=>{window.requests=[];window.fixtureReply=${JSON.stringify(reply)};document.querySelector('#storyPrompt').value='آشپز در حال درست کردن نیمرو';document.querySelector('#buildStoryboard').click()})()`);
   await waitFor(()=>ev("!document.querySelector('#buildStoryboard').disabled"),25000);
   return ev(`(async()=>{const image=document.querySelector('#storyboardBasePreview');let pixels={};if(!image.hidden){await image.decode();const c=document.createElement('canvas');c.width=c.height=1000;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);for(const [id,x,y] of [['chef',500,240],['stove',520,725],['pan',500,470],['egg',125,470],['oil',250,420]])pixels[id]=Array.from(ctx.getImageData(x,y,1,1).data);};return {status:document.querySelector('#storyboardStatus').textContent,good:document.querySelector('#storyboardStatus').classList.contains('good'),visible:!image.hidden,download:!document.querySelector('#downloadInitialFrame').hidden,href:document.querySelector('#downloadInitialFrame').getAttribute('href')?.slice(0,22),code:document.querySelector('#storyboardContract').textContent,requests:window.requests,pixels,frames:document.querySelectorAll('iframe[sandbox]').length}})()`);
  };
  const good=await run(raw);
  assert.ok(good.good&&good.visible&&good.download,JSON.stringify(good)+' '+errors.join('; '));
  assert.equal(good.href,'data:image/png;base64,');assert.equal(good.code,raw);
  assert.equal(good.requests.length,1);const b=good.requests[0].body;
  assert.equal(b.canvasCode,true);assert.equal(b.canvasLayer,false);assert.equal(b.page,'graphicDesignPage');assert.ok(!b.graphicDesignPlan&&!b.images&&!b.schema);assert.ok(!JSON.stringify(b).includes('fixture'));assert.equal(good.frames,0);
  for(const [id,color] of shapes.filter(([id])=>!['background','counter'].includes(id))){const rgb=color.match(/[0-9a-f]{2}/g).map(v=>parseInt(v,16));assert.deepEqual(good.pixels[id],[...rgb,255],id)}
  for(const [reply,expected] of [
   [JSON.stringify({schema:'nava.visual.scene-plan.v1'}),/کد مستقیم/],
   [raw+';fetch("https://example.invalid")',/محدودیت/],
   ['<script>'+raw+'</script>',/کد مستقیم/],
   ['ctx.fillStyle="#aaa";ctx.fillRect(0,0,1000,1000);',/خالی یا فقط پس‌زمینه/],
  ]){
   const bad=await run(reply);
   assert.ok(!bad.visible&&!bad.good&&!bad.download,JSON.stringify(bad));
   assert.equal(bad.code,'');assert.equal(bad.frames,0);
   assert.equal(bad.requests.length,1);assert.match(bad.status,expected);
  }
  // Exercise the existing security boundary independently of the lab's text check.
  // Only test capability visibility; no real network or credentials are used.
  const isolated=await ev(`(async()=>{const target=document.createElement('canvas');target.width=target.height=1000;const check='if(typeof document!=="undefined"||typeof localStorage!=="undefined"||typeof fetch!=="undefined"||typeof XMLHttpRequest!=="undefined")throw Error("isolation failed");';await window.NavaCanvasCodeSandbox.render(check+${JSON.stringify(raw)},target);return {pixel:Array.from(target.getContext('2d').getImageData(500,240,1,1).data),frames:document.querySelectorAll('iframe[sandbox]').length}})()`);
  assert.deepEqual(isolated.pixel,[18,52,171,255]);assert.equal(isolated.frames,0);
  assert.deepEqual(errors,[]);
  console.log('PASS Chromium: one raw JavaScript request; fixture pixels show cook and all four objects; PNG download; JSON, HTML, disallowed code and blank images rejected; isolated drawing and cleanup verified.');
 }finally{ws?.close();proc.kill();await new Promise(r=>server.close(r));await fs.rm(dir,{recursive:true,force:true}).catch(()=>{})}
}
main().catch(e=>{console.error(e);process.exitCode=1});
