const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const os=require('node:os');
const path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const files=new Set([
 'experiments/navi-four-vehicles.html',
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
  res.setHeader('content-type',name.endsWith('.html')?'text/html; charset=utf-8':'text/plain; charset=utf-8');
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
   if(window===window.top){
    localStorage.setItem('nava_navi_session','vehicle-fixture-token');
    localStorage.setItem('nava_navi_expiry',String(Date.now()+3600000));
    window.vehicleRequests=[];
   const maliciousCode='ctx.fillStyle="#ffffff";ctx.fillRect(0,0,width,height);ctx.beginPath();ctx.moveTo(1,1);ctx.lineTo(20,1);ctx.lineTo(20,20);ctx.closePath();ctx.fill();window.localStorage.getItem("nava_navi_session");';
   await evaluate("(()=>{window.vehicleFixtureReply="+JSON.stringify(maliciousCode)+";document.querySelector('#naviDesignRequest').value='کد مخرب آزمایشی';document.querySelector('#designWithNaviBtn').click();})()");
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
   await evaluate(`(()=>{window.__naviSandboxMessages=[];window.addEventListener('message',e=>window.__naviSandboxMessages.push({origin:e.origin,type:e.data?.type,source:e.data?.source,request:e.data?.request}));localStorage.setItem('nava_navi_session','vehicle-fixture-token');localStorage.setItem('nava_navi_expiry',String(Date.now()+3600000));window.vehicleRequests=[];window.vehicleFixtureReply='ctx.fillStyle="#123456";ctx.fillRect(0,0,width,height);ctx.fillStyle="#ff0000";ctx.beginPath();ctx.moveTo(100,120);ctx.lineTo(480,120);ctx.lineTo(450,150);ctx.closePath();ctx.fill();ctx.beginPath();ctx.arc(290,160,20,0,Math.PI*2);ctx.fill();';const nativeFetch=window.fetch.bind(window);window.fetch=async(url,options)=>{if(String(url).includes('/navi-chat')){const body=JSON.parse(options.body);window.vehicleRequests.push({url:String(url),body,authorization:options.headers?.Authorization||''});return {ok:true,status:200,json:async()=>({success:true,reply:window.vehicleFixtureReply})};}return nativeFetch(url,options);};})()`);
  await evaluate(`(()=>{document.querySelector('#naviDesignRequest').value='یک وسیله آزمایشی با بدنه آبی و قطعات قرمز';document.querySelector('#designWithNaviBtn').click();return true;})()`);
   try{await waitFor(()=>evaluate('!document.querySelector("#designWithNaviBtn").disabled && document.querySelector("#naviDesignStatus").textContent.includes("اولین فریم")'));}catch(error){const diagnostic=await evaluate(`(()=>({status:document.querySelector("#naviDesignStatus").textContent,buttonDisabled:document.querySelector("#designWithNaviBtn").disabled,requests:window.vehicleRequests?.length??-1,frames:document.querySelectorAll("iframe[sandbox]").length,load:window.__naviSandboxLoad||false,sent:window.__naviSandboxSent||false,ready:window.__naviSandboxReady||null,messages:window.__naviSandboxMessages,active:document.querySelector("#tabs button.active")?.dataset.mode}))()`);throw new Error(error.message+"; diagnostics="+JSON.stringify(diagnostic));}
  await waitFor(()=>evaluate('Array.from(document.querySelector("#scene").getContext("2d").getImageData(563,486,1,1).data).join(",")==="18,52,86,255"'));
  const first=await evaluate(`(()=>{const frame=document.querySelector('iframe[sandbox]');const canvas=document.querySelector('#scene');const pixel=Array.from(canvas.getContext('2d').getImageData(563,486,1,1).data);let sameOrigin=false;try{sameOrigin=!!frame.contentDocument?.body;}catch(_){}return {pixel,sandbox:frame?.getAttribute('sandbox'),sameOrigin,requests:window.vehicleRequests,modeLabel:document.querySelector('#tabs button.active')?.dataset.mode};})()`);
  assert.deepEqual(first.pixel,[18,52,86,255],'the generated Canvas frame must reach the visible preview');
  assert.equal(first.sandbox,'allow-scripts','the drawing iframe must not receive same-origin privileges');
  assert.equal(first.sameOrigin,false,'the parent must not be able to read the sandbox document');
  assert.equal(first.modeLabel,'custom');
  assert.equal(first.requests.length,1);
  assert.ok(first.requests[0].body.message.includes('کد JavaScript مخصوص Canvas'));
  assert.ok(!first.requests[0].body.message.includes('vehicleBlueprint'));
  assert.ok(!first.requests[0].body.message.includes('vehicle-fixture-token'));
  await evaluate(`(()=>{window.vehicleFixtureReply='ctx.fillStyle="#ffffff";ctx.fillRect(0,0,width,height);ctx.beginPath();ctx.moveTo(1,1);ctx.lineTo(20,1);ctx.lineTo(20,20);ctx.closePath();ctx.fill();window.localStorage.getItem("nava_navi_session");document.querySelector('#naviDesignRequest').value='کد مخرب آزمایشی';document.querySelector('#designWithNaviBtn').click();})()`);
  await waitFor(()=>evaluate('!document.querySelector("#designWithNaviBtn").disabled && document.querySelector("#naviDesignStatus").textContent.includes("دسترسی مرورگر")'));
  const after=await evaluate(`(()=>Array.from(document.querySelector('#scene').getContext('2d').getImageData(563,486,1,1).data))()`);
  assert.deepEqual(after,[18,52,86,255],'rejected code must not replace the previous rendered scene');
  assert.equal(await evaluate('window.vehicleRequests.length'),2);
  console.log('NAVI vehicle Canvas sandbox browser checks passed');
 }finally{
  try{ws?.close();}catch(_){}
  proc.kill('SIGKILL');
  await new Promise(resolve=>server.close(resolve));
  await fs.rm(dir,{recursive:true,force:true});
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
