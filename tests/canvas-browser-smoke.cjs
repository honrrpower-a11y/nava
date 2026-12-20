/* Real Chromium smoke test. All NAVI API responses are deterministic fixtures;
 * no user session, provider API, or internet access is required. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const os=require('node:os');
const path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const root=path.resolve(__dirname,'..');
const files=new Set(['navi-canvas-design.html','canvas-scene-engine.js','canvas-composition-brain.js','canvas-design-pipeline.js','canvas-human-figure.js','canvas-human-character.js','canvas-animal-figure.js','canvas-code-sandbox.js','navi-character-stage.js','canvas-storyboard-motion.js']);
const bg={id:'bg',kind:'environment',name:'garden',visualDescription:'An open garden',position:{x:0,y:0,width:1000,height:1000},depth:'background',parts:[],spatial:{placement:'environment',orientation:'horizontal ground and sky',reason:'fixed background'}};
const entity=(id,name,x,y,width,height,kind='animal')=>({id,kind,name,species:kind==='animal'?name:'',visualDescription:name,position:{x,y,width,height},depth:'front',parts:['head','eyes','body','legs','hands','feet','neck','shoulders'],spatial:{placement:'free',orientation:'upright',reason:'fixture independent entity'}});
const plan=(...entities)=>({schema:'nava.visual.scene-plan.v1',subject:entities[0].name,action:{actor:entities[0].name,verb:'stand'},composition:{background:'garden',viewpoint:'three-quarter eye-level perspective'},entities:[bg,...entities],relations:entities.map(e=>({subject:e.id,object:'bg',relation:'inside'}))});
const background='ctx.fillStyle="#eee8d7";ctx.fillRect(0,0,1000,1000);ctx.fillStyle="#8296ad";ctx.fillRect(0,0,1000,120);ctx.fillStyle="#bdceac";ctx.fillRect(0,820,1000,180);ctx.fillStyle="#3b7653";ctx.fillRect(20,140,80,600);';

async function waitFor(fn,timeout=30000){const until=Date.now()+timeout;while(Date.now()<until){const v=await fn();if(v)return v;await delay(100);}throw new Error('Timed out waiting for browser state');}
async function main(){
 const chrome=process.env.CHROME_BIN||['google-chrome','chromium','chromium-browser'].find(x=>spawnSync(x,['--version'],{stdio:'ignore'}).status===0);
 assert.ok(chrome,'Chromium or Google Chrome is required');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'navi-canvas-test-'));
 const server=http.createServer(async(req,res)=>{
  const name=req.url.slice(1).split('?')[0];if(!files.has(name)){res.writeHead(404).end();return;}
  res.setHeader('content-type',name.endsWith('.html')?'text/html; charset=utf-8':'application/javascript; charset=utf-8');
  res.end(await fs.readFile(path.join(root,name)));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const proc=spawn(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:'ignore'});
 let ws;
 try{
  const port=await waitFor(async()=>{try{return (await fs.readFile(path.join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0]}catch{return null}});
  const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  const target=targets.find(t=>t.type==='page');assert.ok(target);
  ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
  let id=0;const pending=new Map(),errors=[];
  ws.addEventListener('message',event=>{const msg=JSON.parse(event.data);if(msg.id&&pending.has(msg.id)){const {resolve,reject}=pending.get(msg.id);pending.delete(msg.id);msg.error?reject(new Error(JSON.stringify(msg.error))):resolve(msg.result);}else if(msg.method==='Runtime.exceptionThrown'){errors.push(msg.params.exceptionDetails.text+' '+(msg.params.exceptionDetails.exception?.description||''));}});
  const call=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}));});
  const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
  await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
  await call('Network.setBlockedURLs',{urls:['https://*','http://github.com/*']});
  await call('Page.addScriptToEvaluateOnNewDocument',{source:`
   if(location.hostname==='127.0.0.1'){
    localStorage.setItem("nava_navi_session","browser-fixture");localStorage.setItem("nava_navi_expiry",String(Date.now()+1e6));
    const originalFetch=window.fetch.bind(window);
    window.fetch=async (url,opt)=>{
     if(!opt?.body)return originalFetch(url,opt);
     const body=JSON.parse(opt.body);window.requests.push(body);
     if(window.fixtureFailureAt===window.requests.length)return {ok:false,status:502,json:async()=>({success:false,error:"سهمیه یا محدودیت درخواست OpenRouter نیز در دسترس نیست؛ کمی بعد دوباره تلاش کن.",code:"OPENROUTER_RATE_LIMIT",httpStatus:429,requestId:"fixture-429",retryAfter:"60"})};
     if(body.message.startsWith('NAVI_PROCESS_REVISION:'))return {ok:true,status:200,json:async()=>({success:true,reply:JSON.stringify(window.fixtureProcessRevision)})};
     if(body.message.startsWith('NAVI_PROCESS_REVIEW:')){
      const reject=window.fixtureRejectProcess>0;if(reject)window.fixtureRejectProcess--;
      return {ok:true,status:200,json:async()=>({success:true,reply:JSON.stringify({schema:'nava.visual.spatial-review.v1',verdict:reject?'revise':'pass',issues:reject?['fixture: process goal contradicts the requested planting action']:[]})})};
     }
     if(body.message.includes('NAVI_SPATIAL_REVIEW:')){
      const isVisual=Array.isArray(body.images)&&body.images.length>0;
      if(!isVisual){
       const plan=JSON.parse(body.message.split('نقشه: ').at(-1));
       window.reviewedSpatialPlan=plan;
       window.reviewedActorIds=plan.entities.filter(e=>['animal','person','human'].includes(e.kind)).map(e=>e.id);
      }
      window.reviewCalls=(window.reviewCalls||0)+1;
      const reject=isVisual?window.fixtureRejectVisual>0:window.fixtureRejectPlan>0;
      if(reject){if(isVisual)window.fixtureRejectVisual--;else window.fixtureRejectPlan--;}
      return {ok:true,status:200,json:async()=>({success:true,reply:JSON.stringify({schema:'nava.visual.spatial-review.v1',verdict:reject?'revise':'pass',repairTarget:reject?(window.fixtureRepairTarget||undefined):undefined,issues:reject?[window.fixtureRepairTarget==='motion'?'fixture: hand and tool are not aligned':'fixture: object appears suspended']:[]})})};
     }
     if(body.message.includes('PROCESS CONTRACT'))return {ok:true,status:200,json:async()=>({success:true,reply:JSON.stringify(window.fixtureOutline)})};
     let out=body.canvasCode?(window.fixtureCodeSequence?window.fixtureCodeSequence[Math.min(window.codeCalls++,window.fixtureCodeSequence.length-1)]:window.fixtureCode):JSON.stringify(window.fixturePlans[Math.min(window.analysisCalls++,window.fixturePlans.length-1)]);
     if(body.canvasCode&&!window.fixtureCodeSequence){
      window.stillCodeCalls=(window.stillCodeCalls||0)+1;
      const actors=(window.reviewedActorIds||[]).map(id=>'placeSceneActor('+JSON.stringify(id)+');').join('');
      const clipAt=out.indexOf('ctx.translate(900,900)');
      out=clipAt<0?out+actors:out.slice(0,clipAt)+actors+out.slice(clipAt);
     }
     return {ok:true,status:200,json:async()=>({success:true,reply:out})};
    };
   }`});
  await call('Page.navigate',{url:origin+'/navi-canvas-design.html'});
  await waitFor(()=>evaluate('document.readyState==="complete" && !!window.NavaCanvasCodeSandbox'));
  const clippedAtlas=await evaluate(`(async()=>{const c=document.createElement('canvas');c.width=c.height=1000;await window.NavaCanvasCodeSandbox.render('ctx.fillStyle="#f00";ctx.fillRect(0,0,width,height);',c,{clipRects:[{x:100,y:100,width:100,height:100},{x:500,y:500,width:200,height:120}],allowSparse:true});const p=c.getContext('2d').getImageData(0,0,1000,1000).data;const a=(x,y)=>p[(y*1000+x)*4+3];return {insideA:a(150,150),insideB:a(550,550),outside:a(50,50),gap:a(300,300),between:a(450,550)}})()`);
  assert.deepEqual(clippedAtlas,{insideA:255,insideB:255,outside:0,gap:0,between:0});
  console.log('PASS real browser: atlas renderer is hard-clipped to declared asset frames',clippedAtlas);
  const run=async(prompt,plans,code,ids)=>{
   await evaluate(`(()=>{window.fixturePlans=${JSON.stringify(plans)};window.fixtureCode=${JSON.stringify(code)};window.analysisCalls=0;window.requests=[];document.querySelector("#prompt").value=${JSON.stringify(prompt)};document.querySelector("#design").click()})()`);
   await waitFor(()=>evaluate('!document.querySelector("#design").disabled'),45000);
   const msg=await evaluate('document.querySelector("#status").textContent');
   assert.match(msg,/کامل شد/,prompt+': '+msg+'; '+errors.join('; '));
   const contract=await evaluate('document.querySelector("#contract").textContent');
   for(const name of ids)assert.ok(contract.includes('"id": "'+name+'"'),name+' not in final plan');
   console.log('PASS real browser:',prompt);
   return contract;
  };
  const changed=async(x,y,w,h)=>evaluate(`(()=>{const p=document.querySelector("#art").getContext("2d").getImageData(${x},${y},${w},${h}).data;let n=0;for(let i=0;i<p.length;i+=4)if(p[i]!==238||p[i+1]!==232||p[i+2]!==215)n++;return n})()`);
  const d1=entity('d1','dog',140,380,270,380),d2=entity('d2','dog',440,380,270,380),d3=entity('d3','dog',720,380,260,380),person=entity('person','woman',720,200,260,600,'person');
  const contract=await run('دو سگ با یک زن',[plan(d1),plan(d1,d2,d3,person)],background,['d1','d2','person']);
  assert.ok(await evaluate('window.analysisCalls')>=2,'missing count must retry analysis');
  assert.ok(!contract.includes('"id": "d3"'));
  assert.ok(await changed(140,380,270,380)>4000);
  assert.ok(await changed(440,380,270,380)>4000);
  assert.ok(await changed(730,290,240,490)>4000);
  await run('یک مار و یک لاک‌پشت',[plan(entity('snake','snake',150,460,340,270),entity('turtle','turtle',550,460,340,270))],background+'ctx.translate(900,900);ctx.beginPath();ctx.rect(0,0,1,1);ctx.clip();',['snake','turtle']);
  assert.ok(await changed(150,460,340,270)>2000 && await changed(550,460,340,270)>2000);
  // Deliberately tiny and portrait-shaped animal boxes from the provider.
  // Check the actual body pixels at canvas size, not merely the semantic box.
  const bodyBounds=async color=>evaluate(`(()=>{const hex='${color}',r0=parseInt(hex.slice(1,3),16),g0=parseInt(hex.slice(3,5),16),b0=parseInt(hex.slice(5,7),16);const p=document.querySelector('#art').getContext('2d').getImageData(0,0,1000,1000).data;let l=1000,t=1000,r=-1,b=-1,count=0;for(let y=0;y<1000;y++)for(let x=0;x<1000;x++){const i=(y*1000+x)*4;if(p[i]===r0&&p[i+1]===g0&&p[i+2]===b0&&p[i+3]===255){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);count++;}}return {x:l,y:t,w:r-l+1,h:b-t+1,count};})()`);
  const mini=(id,name,x=450,y=640,width=75,height=65,bodyColor='#1234ab')=>({...entity(id,name,x,y,width,height),bodyColor});
  for(const [name,prompt] of [['dog','یک سگ'],['bird','یک پرنده'],['turtle','یک لاک پشت'],['snake','یک مار']]){
   const actor=mini('mini',name,450,name==='snake'?300:640,75,name==='snake'?400:65);
   await run(prompt,[plan(actor)],background,['mini']);
   const bounds=await bodyBounds('#1234ab');
   assert.ok(Math.max(bounds.w,bounds.h)>=430&&bounds.count>10000,name+': '+JSON.stringify(bounds));
   console.log('PASS real browser: enlarged visible '+name+' body',bounds);
  }
  await run('دو سگ',[plan(mini('left','dog',195,660),mini('right','dog',740,660,75,65,'#ab3412'))],background,['left','right']);
  const leftDog=await bodyBounds('#1234ab'),rightDog=await bodyBounds('#ab3412');
  assert.ok(leftDog.w>=350&&rightDog.w>=350&&leftDog.x+leftDog.w<=rightDog.x+5,JSON.stringify({leftDog,rightDog}));
  console.log('PASS real browser: two enlarged dogs remain separate',{leftDog,rightDog});
  // A stale tiny background animal and stale brown provider palette must not win.
  const distantDog={...mini('distant','dog',450,120,75,65,'#9b7653'),depth:'back',visualDescription:'distant small brown dog'};
  const forest=entity('forest','forest',0,0,1000,1000,'object');
  const forestPlan=plan(distantDog,forest);forestPlan.relations.push({subject:'distant',object:'forest',relation:'inside'});
  await run('یک سگ سیاه در جنگل',[forestPlan],background,['distant','forest']);
  const blackDog=await bodyBounds('#24242a');
  assert.ok(blackDog.w>=650&&blackDog.count>20000,JSON.stringify(blackDog));
  await run('یک سگ آبی',[plan(distantDog)],background,['distant']);
  const blueDog=await bodyBounds('#347bc5');assert.ok(blueDog.w>=650&&blueDog.count>20000,JSON.stringify(blueDog));
  console.log('PASS real browser: Persian colors and full-size foreground animal',{blackDog,blueDog});
  await run('یک زن در باغ',[plan(person)],background,['person']);
  const athlete={...entity('athlete','runner',100,160,280,660,'person'),character:{preset:'athlete',pose:'run',profile:'left',shirtColor:'#00aa00'}};
  const chef={...entity('chef','chef',650,160,280,660,'person'),character:{preset:'chef',pose:'wave',shirtColor:'#ff0000'}};
  await run('یک دونده و یک آشپز',[plan(athlete,chef)],background,['athlete','chef']);
  assert.ok(await changed(100,160,280,660)>4000 && await changed(650,160,280,660)>4000);
  // Deliberately stale provider responses: a portrait box and stand pose.
  // The actual user prompt must win for a single human in a resting pose.
  const stale={...entity('rest','person',350,150,230,620,'person'),character:{pose:'stand',shirtColor:'#1234ab'}};
  const shirtBounds=async()=>evaluate(`(()=>{const p=document.querySelector('#art').getContext('2d').getImageData(0,0,1000,1000).data;let l=1000,t=1000,r=-1,b=-1,count=0;for(let y=0;y<1000;y++)for(let x=0;x<1000;x++){let i=(y*1000+x)*4;if(p[i]===18&&p[i+1]===52&&p[i+2]===171){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);count++;}}return {w:r-l+1,h:b-t+1,count};})()`);
  for(const [prompt,pose] of [['یک انسان خوابیده','sleep'],['یک انسان دراز کشیده','lie'],['یک انسان نشسته روی زمین','sit']]){
   const contract=await run(prompt,[plan(stale)],background,['rest']);
   assert.ok(contract.includes('"pose": "'+pose+'"'),contract.slice(0,1500));
   const b=await shirtBounds();assert.ok(b.count>1000,JSON.stringify(b));
   if(pose!=='sit')assert.ok(b.w>b.h*1.35,JSON.stringify(b));
   console.log('PASS corrected resting pose:',pose,b);
  }
  // Inspect the actual shared painter, not just its selected pose string.
  const poses=await evaluate(`(()=>{
   const results={},images={};
   for(const [name,pose,seat] of [['standing','stand'],['chair','sit','chair'],['ground','sit','ground'],['lying','lie'],['asleep','sleep']]){
    const c=new OffscreenCanvas(1000,1000),ctx=c.getContext('2d');ctx.scale(2,2);
    NavaStageHumanRenderer(ctx,{...NavaStageHumanPresets.human,profile:'right',pose,seat,x:250,y:440,scale:1.65,phase:0,actionStarted:0},0,false);
    const p=ctx.getImageData(0,0,1000,1000).data;images[name]=p;
    let l=1000,t=1000,r=-1,b=-1,pl=1000,pt=1000,pr=-1,pb=-1;
    for(let y=0;y<1000;y++)for(let x=0;x<1000;x++){const i=(y*1000+x)*4;if(p[i+3]){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);}if(p[i]===38&&p[i+1]===52&&p[i+2]===73&&p[i+3]===255){pl=Math.min(pl,x);pt=Math.min(pt,y);pr=Math.max(pr,x);pb=Math.max(pb,y);}}
    results[name]={width:r-l+1,height:b-t+1,legWidth:pr-pl+1,legHeight:pb-pt+1};
   }
   let eyeDiff=0;for(let i=0;i<images.lying.length;i+=4)if(images.lying[i]!==images.asleep[i]||images.lying[i+1]!==images.asleep[i+1]||images.lying[i+2]!==images.asleep[i+2]||images.lying[i+3]!==images.asleep[i+3])eyeDiff++;
   return {...results,eyeDiff};
  })()`);
  assert.ok(poses.chair.height<poses.standing.height*.93 && poses.ground.height<poses.chair.height*.95,JSON.stringify(poses));
  assert.ok(poses.chair.legWidth>poses.standing.legWidth*1.3 && poses.chair.legHeight<poses.standing.legHeight,JSON.stringify(poses));
  assert.ok(poses.lying.width>poses.lying.height*2 && poses.asleep.width>poses.asleep.height*2 && poses.eyeDiff>100,JSON.stringify(poses));
  console.log('PASS real browser: bent knees, sitting heights, horizontal bodies and sleeping eyes',poses);
  // Front long hair previously painted a brown rounded rectangle OVER the
  // face. Verify skin and hair pixels, not merely the requested hair enum.
  const hairFaces=await evaluate(`(()=>{
   const results=[];
   const skin=[237,195,165],hair=[56,37,30],s=1.65,r=29*s;
   const pixels=(p,x,y,color)=>{const u=Math.round(x*2),v=Math.round(y*2);if(u<0||u>=1000||v<0||v>=1000)return false;const i=(v*1000+u)*4;return p[i]===color[0]&&p[i+1]===color[1]&&p[i+2]===color[2]&&p[i+3]===255;};
   for(const [pose,seat] of [['stand'],['sit','chair'],['sit','ground'],['walk'],['run'],['lie'],['sleep']]){
    for(const profile of ['front','left','right']){
     const pair={pose,seat,profile};
     for(const hairStyle of ['curly','long']){
      const c=new OffscreenCanvas(1000,1000),ctx=c.getContext('2d');ctx.scale(2,2);
      const actor={...NavaStageHumanPresets.woman,pose,seat,profile,hairStyle,mood:'neutral',eyeStyle:'normal',x:250,y:440,scale:s,phase:0,actionStarted:0};
      NavaStageHumanRenderer(ctx,actor,0,false);
      const p=ctx.getImageData(0,0,1000,1000).data;
      const leg=57*s,torso=78*s,body=45*s,lying=pose==='lie'||pose==='sleep';
      const floor=lying?(leg+torso+2*r+8)/2:440;
      const hip=pose==='sit'?floor-(seat==='ground'?12:32)*s:floor-leg;
      const headY=hip-torso-r-8;
      const clearance=Math.max(r*1.08,body*.72,32*s);
      const point=(u,v)=>lying?[250+headY+v*r,440-clearance-u*r]:[250+u*r,headY+v*r];
      let faceSkin=0,faceHair=0,locks=0;
      for(let u=-.60;u<=.60;u+=.025)for(let v=-.16;v<=.64;v+=.025){
       const [x,y]=point(u,v);
       if(pixels(p,x,y,skin))faceSkin++;
       if(pixels(p,x,y,hair))faceHair++;
      }
      for(const side of [-1,1])for(let u=.82;u<=1.12;u+=.025)for(let v=1.02;v<=1.62;v+=.025){
       const [x,y]=point(side*u,v);if(pixels(p,x,y,hair))locks++;
      }
      pair[hairStyle]={faceSkin,faceHair,locks};
     }
     results.push(pair);
    }
   }
   return results;
  })()`);
  for(const entry of hairFaces){
   assert.ok(entry.curly.faceSkin>600,JSON.stringify(entry));
   assert.ok(entry.long.faceSkin>=entry.curly.faceSkin*.94,JSON.stringify(entry));
   assert.ok(entry.long.faceHair<=entry.curly.faceHair+12,JSON.stringify(entry));
   if(entry.profile==='front')assert.ok(entry.long.locks>20,JSON.stringify(entry));
  }
  console.log('PASS real browser: uncovered faces and visible long locks in '+hairFaces.length+' posture/view combinations');
  for(const [furniture,prompt] of [['chair','یک زن با موی بلند نشسته روی صندلی'],['sofa','یک زن با موی بلند نشسته روی مبل']]){
   const woman={...entity('longHairWoman','woman',350,150,300,620,'person'),character:{preset:'woman',pose:'sit',seat:'chair',profile:'front',hairStyle:'long',skinColor:'#edc3a5',hairColor:'#38251e'}};
   const seat=entity('furniture',furniture,250,390,500,390,'object');
   const scene=plan(woman,seat);
   scene.relations.push({subject:'longHairWoman',object:'furniture',relation:'on'});
   woman.spatial={placement:'supported',orientation:'seated on furniture',reason:'seat contact'};woman.supportId='furniture';woman.supportPoint={x:500,y:600};
   await run(prompt,[scene],background+'ctx.fillStyle="#956c4d";ctx.fillRect(250,390,500,300);ctx.fillStyle="#704a34";ctx.fillRect(250,675,500,50);',['longHairWoman','furniture']);
   const faceSkin=await evaluate(`(()=>{const p=document.querySelector('#art').getContext('2d').getImageData(350,150,300,225).data;let n=0;for(let i=0;i<p.length;i+=4)if(p[i]===237&&p[i+1]===195&&p[i+2]===165&&p[i+3]===255)n++;return n})()`);
   assert.ok(faceSkin>3000,furniture+': '+faceSkin+' face skin pixels');
   console.log('PASS real browser: long-haired woman on '+furniture+', visible face pixels: '+faceSkin);
  }
  const wrongWoman={...entity('elder','woman',350,150,300,620,'person'),character:{preset:'woman',gender:'female',age:'adult',hairStyle:'long',faceShape:'oval',hairColor:'#38251e'}};
  const elderContract=await run('یک پیرمرد نشسته',[plan(wrongWoman)],background,['elder']);
  assert.match(elderContract,/"gender": "male"/);assert.match(elderContract,/"age": "older"/);
  const oldHair=await bodyBounds('#b4b4ba');assert.ok(oldHair.count>100,JSON.stringify(oldHair));
  const distinctFaces=await evaluate(`(()=>{
   const images=[];
   for(const faceShape of ['angular','round','long','oval']){
    const c=new OffscreenCanvas(1000,1000),ctx=c.getContext('2d');ctx.scale(2,2);
    NavaStageHumanRenderer(ctx,{...NavaStageHumanPresets.human,profile:'front',pose:'stand',faceShape,hairStyle:'bald',x:250,y:440,scale:1.65,phase:0,actionStarted:0},0,false);
    images.push(ctx.getImageData(350,180,300,260).data);
   }
   const diffs=[];for(let j=1;j<images.length;j++){let n=0;for(let i=0;i<images[0].length;i+=4)if(images[0][i+3]!==images[j][i+3])n++;diffs.push(n);}
   return diffs;
  })()`);
  assert.ok(distinctFaces.every(n=>n>500),JSON.stringify(distinctFaces));
  console.log('PASS real browser: distinct face silhouettes and elderly male identity',distinctFaces);
  const parity=await evaluate(`(async()=>{
   const actor={...NavaStageHumanPresets.doctor,pose:'stand',phase:0,actionStarted:0,x:250,y:440,scale:1.65};
   const source=new OffscreenCanvas(1000,1000),sc=source.getContext('2d');sc.scale(2,2);
   NavaStageHumanRenderer(sc,actor,0,false);
   const p=sc.getImageData(0,0,1000,1000).data;
   let left=1000,top=1000,right=-1,bottom=-1;
   for(let y=0;y<1000;y++)for(let x=0;x<1000;x++)if(p[(y*1000+x)*4+3]){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
   const w=right-left+1,h=bottom-top+1,box={x:100,y:100,width:w,height:h};
   const expected=new OffscreenCanvas(1000,1000),ec=expected.getContext('2d');
   ec.drawImage(source,left,top,w,h,100,100,w,h);
   const output=document.createElement('canvas');output.width=output.height=1000;
   await NavaCanvasCodeSandbox.render('ctx.clearRect(0,0,1000,1000)',output,{humanEntities:[{id:'doctor',actor,box}]});
   const actual=output.getContext('2d').getImageData(0,0,1000,1000).data,ref=ec.getImageData(0,0,1000,1000).data;
   let diff=0,ink=0;for(let i=0;i<actual.length;i+=4){if(actual[i+3])ink++;if(Math.abs(actual[i]-ref[i])+Math.abs(actual[i+1]-ref[i+1])+Math.abs(actual[i+2]-ref[i+2])+Math.abs(actual[i+3]-ref[i+3])>12)diff++;}
   return {diff,ink,w,h};
  })()`);
  assert.ok(parity.ink>10000 && parity.h>400 && parity.diff<100,JSON.stringify(parity));
  console.log('PASS real browser: pixel parity with shared Character & Whiteboard painter',parity);
  const duplicateHuman=await evaluate(`(async()=>{const c=document.createElement('canvas');c.width=c.height=1000;try{await NavaCanvasCodeSandbox.render('try{drawHumanCharacter(ctx,{})}catch(e){}',c,{humanEntities:[]});return 'unexpected success'}catch(e){return String(e.message)}})()`);
  assert.match(duplicateHuman,/مجاز نیست/);
  console.log('PASS real browser: direct duplicate human renderer rejected');
  const rejected=await evaluate(`(async()=>{const c=document.createElement("canvas");c.width=c.height=1000;try{await NavaCanvasCodeSandbox.render('try{drawAnimalFigure(ctx,{species:"dog"})}catch(e){}',c,{animalEntities:[{id:"a",species:"dog",box:{x:50,y:50,width:300,height:300}}]});return "unexpected success"}catch(e){return String(e.message)}})()`);
  assert.match(rejected,/مجاز نیست/);
  console.log('PASS real browser: direct duplicate animal draw rejected');

  // Reproduce reported missing spatial descriptions and bad contacts.
  // The actual browser must send the rejected geometry back to NAVI, accept
  // only its corrected map, preserve identity and inventory, and then review.
  const room={...bg,id:'kitchen_interior',name:'kitchen_interior',visualDescription:'kitchen room'};
  const counter={...entity('wooden_counter','wooden_counter',200,500,700,400,'object'),depth:'middle',spatial:{placement:'environment',orientation:'horizontal top upward',reason:'fixed counter'}};
  const egg={...entity('morghaneh','morghaneh',300,450,50,80,'ingredient'),spatial:{placement:'supported',orientation:'upright',reason:'on counter'},supportId:counter.id,supportPoint:{x:325,y:510}};
  const spatula={...entity('kafگیر','kafگیر',500,440,60,90,'object'),spatial:{placement:'supported',orientation:'flat',reason:'on counter'},supportId:counter.id,supportPoint:{x:530,y:505}};
  const goodRepair={schema:'nava.visual.scene-plan.v1',subject:'cooking',action:{actor:person.id,verb:'cook',target:egg.id},composition:{viewpoint:'three-quarter'},entities:[room,counter,egg,spatula,person],relations:[{subject:egg.id,relation:'on',object:counter.id},{subject:spatula.id,relation:'on',object:counter.id}],requiredAssets:[{name:egg.name},{name:spatula.name}]};
  const badRepair=structuredClone(goodRepair);
  delete badRepair.entities[0].spatial;
  delete badRepair.entities[1].spatial.reason;
  badRepair.entities[2].supportPoint={x:990,y:50};
  badRepair.entities[3].position={x:50,y:150,width:60,height:90};
  const checkRepair=async()=>evaluate(`(()=>{
   const repair=window.requests.find(r=>r.message.includes('NAVI_SPATIAL_REPAIR:'));
   const prior=JSON.parse(repair.message.split('نقشه ردشده: ').at(-1));
   const reviewed=window.reviewedSpatialPlan;
   return {reviewed,prior,repair:repair.message,isolated:repair.isolatedContext&&repair.saveToMemory===false,storyMode:!!repair.graphicDesignPlan,calls:window.requests.length,review:window.requests.findIndex(r=>r.message.includes('NAVI_SPATIAL_REVIEW:'))>window.requests.indexOf(repair)};
  })()`);
  await run('آشپز در حال درست کردن نیمرو',[badRepair,goodRepair],background,goodRepair.entities.map(e=>e.id));
  const recovered=await checkRepair();
  assert.equal(recovered.calls,5);assert.equal(recovered.review,true);
  assert.deepEqual(recovered.reviewed.entities.find(e=>e.id===egg.id).supportPoint,egg.supportPoint);
  assert.deepEqual(recovered.reviewed.entities.find(e=>e.id===spatula.id).position,spatula.position);
  assert.deepEqual(recovered.prior.entities.find(e=>e.id===egg.id).supportPoint,{x:990,y:50});
  assert.deepEqual(recovered.reviewed.entities.map(e=>e.id),goodRepair.entities.map(e=>e.id));
  assert.equal(recovered.isolated,true);assert.equal(recovered.storyMode,false);
  for(const issue of ['spatial.orientation','spatial.reason','x=[300,350]','بدون اشتراک'])assert.ok(recovered.repair.includes(issue),issue);
  console.log('PASS real browser: NAVI repairs same invalid still geometry before independent review');

  // Incorrect schema, then a one-item response, then a complete 11-item
  // scene: both exact failures must be sent to NAVI, with no truncation of
  // the model's valid final inventory and no drawing before plan approval.
  const richPlan=structuredClone(goodRepair);
  for(let i=0;i<6;i++){
   const id='extra-tool-'+i,x=420+i*55;
   richPlan.entities.push({...entity(id,id,x,485,40,50,'object'),depth:'middle',spatial:{placement:'supported',orientation:'flat',reason:'placed on counter'},supportId:counter.id,supportPoint:{x:x+20,y:510}});
   richPlan.relations.push({subject:id,object:counter.id,relation:'on'});
  }
  const wrongStage={schema:'nava.visual.storyboard.v1',title:'wrong-stage-fixture',scenes:[]};
  const oneItem={...goodRepair,entities:[room],relations:[]};
  await run('آشپز در حال درست کردن نیمرو با ابزارهای لازم',[wrongStage,oneItem,richPlan],background,richPlan.entities.map(e=>e.id));
  const structureRecovery=await evaluate(`(()=>({repairs:window.requests.filter(r=>r.message.includes('NAVI_PLAN_REPAIR:')),reviewed:window.reviewedSpatialPlan,sequence:window.requests.map(r=>r.message.includes('NAVI_PLAN_REPAIR:')?'repair':r.message.includes('NAVI_SPATIAL_REVIEW:')?'review':r.canvasCode?'draw':'initial')}))()`);
  assert.equal(structureRecovery.repairs.length,2);
  assert.match(structureRecovery.repairs[0].message,/wrong-stage-fixture/);
  assert.match(structureRecovery.repairs[0].message,/این خطا مربوط به تعداد اجزاء نیست/);
  assert.match(structureRecovery.repairs[1].message,/نقشه فقط 1 جزء/);
  assert.match(structureRecovery.repairs[1].message,/"entityCount":1/);
  assert.deepEqual(structureRecovery.reviewed.entities.map(e=>e.id),richPlan.entities.map(e=>e.id));
  assert.deepEqual(structureRecovery.sequence,['initial','repair','repair','review','draw','review']);
  assert.ok(structureRecovery.repairs.every(r=>r.isolatedContext&&r.saveToMemory===false));
  console.log('PASS real browser: NAVI repairs invalid schema and entity count, then retains all eleven independent entities');

  // Negative review requests a full re-analysis or code repair, and two
  // negative image verdicts leave the download disabled.
  await evaluate('window.fixtureRejectPlan=1;window.stillCodeCalls=0;window.reviewCalls=0');
  await run('یک زن در باغ',[plan(person)],background,['person']);
  assert.equal(await evaluate('window.analysisCalls'),2);
  assert.equal(await evaluate('window.stillCodeCalls'),1);
  await evaluate('window.fixtureRejectVisual=1;window.stillCodeCalls=0;window.reviewCalls=0');
  await run('یک زن در باغ',[plan(person)],background,['person']);
  assert.equal(await evaluate('window.stillCodeCalls'),2);
  assert.equal(await evaluate('window.reviewCalls'),3);
  await evaluate('window.fixtureRejectVisual=2;window.stillCodeCalls=0');
  await evaluate(`(()=>{window.fixturePlans=${JSON.stringify([plan(person)])};window.fixtureCode=${JSON.stringify(background)};window.analysisCalls=0;window.requests=[];document.querySelector("#prompt").value="یک زن در باغ";document.querySelector("#design").click()})()`);
  await waitFor(()=>evaluate('!document.querySelector("#design").disabled'),45000);
  assert.ok(await evaluate('document.querySelector("#download").disabled'));
  assert.match(await evaluate('document.querySelector("#status").textContent'),/fixture: object appears suspended/);
  assert.equal(await evaluate('window.stillCodeCalls'),2);
  console.log('PASS real browser: NAVI plan rejection retries analysis; visual rejection repairs once and blocks an unapproved image');
  const layerCheck=await evaluate(`(async()=>{
   const candidate=document.createElement('canvas');candidate.width=candidate.height=1000;
   const options={actorLayering:true,humanEntities:[{id:'actor',actor:{...NavaStageHumanPresets.human,pose:'stand'},box:{x:200,y:100,width:500,height:800}}]};
   const red='ctx.fillStyle="#ff0000";ctx.fillRect(0,0,1000,1000);';
   const mark='placeSceneActor("actor");';
   const count=()=>{const p=candidate.getContext('2d').getImageData(0,0,1000,1000).data;let n=0;for(let i=0;i<p.length;i+=4)if(p[i]!==255||p[i+1]!==0||p[i+2]!==0)n++;return n};
   await NavaCanvasCodeSandbox.render(mark+red,candidate,options);const behind=count();
   await NavaCanvasCodeSandbox.render(red+mark,candidate,options);const front=count();
   let duplicateRejected=false;try{await NavaCanvasCodeSandbox.render(red+mark+mark,candidate,options)}catch(_){duplicateRejected=true}
   return {behind,front,duplicateRejected};
  })()`);
  assert.equal(layerCheck.behind,0,JSON.stringify(layerCheck));
  assert.ok(layerCheck.front>1000&&layerCheck.duplicateRejected,JSON.stringify(layerCheck));

  // Real end-to-end locked storyboard: three explicitly numbered scenes,
  // one environment request, two reusable prop appearances, attached hands.
  const gardener={...entity('gardener','gardener',320,100,360,680,'person'),character:{preset:'human',pose:'stand',profile:'front',shirtColor:'#1234ab',hairStyle:'short'}};
  const seedling={...entity('seedling','seedling',345,480,70,60,'object'),storyboardRole:'sprite',visualDescription:'a seedling',visualState:'dry'};
  const fixedPlan=plan(gardener,seedling);fixedPlan.requiredAssets=[{name:'seedling',kind:'plant',reason:'the seedling is picked up and planted across the sequence'}];
  // A larger base map is permitted without dropping the separate environment
  // elements. These background objects are drawn in the existing fixed layer.
  for(let i=0;i<8;i++){
   const id='environment-feature-'+i;
   fixedPlan.entities.push({...entity(id,id,10+i*80,50,60,220,'environment'),depth:'background',storyboardRole:'environment',spatial:{placement:'environment',orientation:'vertical',reason:'fixed environment element'}});
   fixedPlan.relations.push({subject:id,object:'bg',relation:'inside'});
  }
  const missingEntitiesPlan={schema:fixedPlan.schema,subject:fixedPlan.subject,composition:fixedPlan.composition};
  // Inject the same structural failure into the actual storyboard UI flow.
  const storySeed=fixedPlan.entities.find(e=>e.id==='seedling');
  storySeed.spatial={placement:'supported',orientation:'upright',reason:'placed on ground'};
  storySeed.supportId='bg';storySeed.supportPoint={x:380,y:510};
  const brokenStoryPlan=structuredClone(fixedPlan);
  delete brokenStoryPlan.entities[0].spatial;
  brokenStoryPlan.entities.find(e=>e.id==='seedling').supportPoint={x:999,y:0};
  const storySpatialPatch={schema:'nava.visual.spatial-revision.v1',updates:[{id:fixedPlan.entities[0].id,spatial:fixedPlan.entities[0].spatial},{id:'seedling',supportPoint:storySeed.supportPoint}]};
  const movement=(id,x0,x1,extra={})=>({id,assetMotions:[{id:'seedling',keyframes:[{t:0,x:x0,y:510,opacity:1,scale:1,rotation:0},{t:1,x:x1,y:510}],...extra}],actorMotions:[{actorId:'gardener',leftHand:[{t:0,x:x0,y:510},{t:1,x:x1,y:510}]}],grips:[]});
  const motionPlan={schema:'nava.visual.storyboard-motion.v1',newAssets:[],scenes:[
   {...movement('step-1',380,470),grips:[{actorId:'gardener',hand:'leftHand',assetId:'seedling',u:0,v:0}]},
   {...movement('step-2',470,560),grips:[{actorId:'gardener',hand:'leftHand',assetId:'seedling',u:0,v:0}]},
   movement('step-3',560,650,{visualState:'planted',visualDescription:'a planted seedling',stateAt:.65})
  ]};
  const storyPrompt='یک باغبان در باغ\n۱. نهال را برمی‌دارد.\n۲. آن را به سمت باغچه می‌برد.\n۳. آن را می‌کارد.\nشخصیت و محیط ثابت بمانند.';
  const outcome={name:'seedling',state:'planted',visible:true,support:null};
  const outline={schema:'nava.visual.storyboard.v1',title:'Plant a seedling',continuity:'SUBJECT_BIBLE gardener with fixed identity. ENVIRONMENT_BIBLE garden and ground. VISUAL_STYLE eye-level illustrated scene.',requiredAssets:fixedPlan.requiredAssets,scenes:[{id:'step-1',title:'Pick up',action:'Pick up seedling',visualPrompt:'Gardener picks up seedling from the ground in the garden.'},{id:'step-2',title:'Carry',action:'Carry seedling',visualPrompt:'Gardener carries the seedling to the planting site.'},{id:'step-3',title:'Plant',action:'Plant seedling',visualPrompt:'Gardener places seedling in the soil, visibly planted.'}],process:{goal:'Plant seedling',actors:['gardener'],inputs:[{name:'seedling',state:'dry',mobility:'movable',support:null}],created:[],steps:[{id:'step-1',uses:['gardener','seedling'],changes:['seedling'],end:[{name:'seedling',state:'dry',visible:true,support:null}]},{id:'step-2',uses:['gardener','seedling'],changes:['seedling'],end:[{name:'seedling',state:'dry',visible:true,support:null}]},{id:'step-3',uses:['gardener','seedling'],changes:['seedling'],end:[outcome]}],outputs:[outcome]}};
  motionPlan.scenes.forEach(scene=>{scene.assetMotions[0].supportId=null;});
  const atlasCode='ctx.fillStyle="#ff00aa";ctx.beginPath();ctx.ellipse(250,500,220,185,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="#00bb55";ctx.beginPath();ctx.ellipse(750,500,220,185,0,0,Math.PI*2);ctx.fill();';
  const setupStory=async(failure=null,plans=[missingEntitiesPlan,brokenStoryPlan,storySpatialPatch,motionPlan],options={})=>evaluate(`(()=>{
   window.fixturePlans=${JSON.stringify(plans)};window.fixtureOutline=${JSON.stringify(outline)};
   window.fixtureRejectProcess=${options.rejectProcess||0};
   window.fixtureProcessRevision={schema:'nava.visual.process-revision.v1',requiredAssets:window.fixtureOutline.requiredAssets,process:structuredClone(window.fixtureOutline.process)};
   if(window.fixtureRejectProcess)window.fixtureOutline.process.goal='Discard seedling';
   window.fixtureCodeSequence=${JSON.stringify([background,atlasCode])};window.codeCalls=0;window.analysisCalls=0;window.requests=[];window.fixtureFailureAt=${JSON.stringify(failure)};window.fixtureRejectVisual=${options.rejectVisual||0};window.fixtureRepairTarget=${JSON.stringify(options.repairTarget||null)};
   document.querySelector('#storyPrompt').value=${JSON.stringify(storyPrompt)};
   document.querySelector('#buildStoryboard').click();
  })()`);
  await setupStory(null,undefined,{rejectProcess:1});
  await waitFor(()=>evaluate('!document.querySelector("#buildStoryboard").disabled'),45000);
  const storyResult=await evaluate(`(()=>({status:document.querySelector('#storyboardStatus').textContent,frames:document.querySelectorAll('.story-frame').length,total:Number(document.querySelector('#storyboardSeek').max),requests:window.requests.length,codeCalls:window.codeCalls,outlines:window.requests.filter(r=>r.graphicDesignPlan).length,preview:!document.querySelector('#lockedTimeline').hidden}))()`);
  assert.equal(storyResult.frames,3,JSON.stringify(storyResult));assert.equal(storyResult.total,12);
  assert.equal(storyResult.requests,12,JSON.stringify(storyResult));assert.equal(storyResult.codeCalls,2);assert.equal(storyResult.outlines,10);assert.equal(storyResult.preview,true);
  const analysisRepair=await evaluate(`window.requests.filter(r=>r.message.startsWith('NAVI_PROCESS_REVISION:')||r.message.startsWith('NAVI_PROCESS_REVIEW:')||r.message.startsWith('PROCESS CONTRACT'))`);
  assert.equal(analysisRepair.length,4);
  assert.match(analysisRepair[2].message,/fixture: process goal contradicts/);
  assert.match(analysisRepair[2].message,/Discard seedling/);
  assert.match(analysisRepair[3].message,/Plant seedling/);
  assert.deepEqual(analysisRepair[2].processRevisionSceneIds,['step-1','step-2','step-3']);
  console.log('PASS real browser: semantic analysis rejection is repaired and re-reviewed without generating another outline');
  const repairedStory=await checkRepair();
  assert.equal(repairedStory.storyMode,true);assert.equal(repairedStory.review,true);assert.equal(repairedStory.isolated,true);
  assert.deepEqual(repairedStory.prior.entities.find(e=>e.id==='seedling').supportPoint,{x:999,y:0});
  assert.deepEqual(repairedStory.reviewed.entities.find(e=>e.id==='seedling').supportPoint,{x:380,y:510});
  assert.equal(repairedStory.reviewed.entities.length,11);
  const fullStoryRepair=await evaluate(`window.requests.find(r=>r.message.includes('NAVI_PLAN_REPAIR:'))`);
  assert.ok(fullStoryRepair.graphicDesignPlan&&fullStoryRepair.isolatedContext&&fullStoryRepair.saveToMemory===false);
  assert.match(fullStoryRepair.message,/آرایه entities/);
  assert.match(fullStoryRepair.message,/نقشه پایه برای کل داستان/);
  console.log('PASS real browser: storyboard repairs missing entities and spatial issues with all 11 entries preserved');
  const pixels=await evaluate(`(()=>{
   const slider=document.querySelector('#storyboardSeek'),ctx=document.querySelector('#storyboardLiveCanvas').getContext('2d');
   const seek=t=>{slider.value=t;slider.dispatchEvent(new Event('input'));return ctx.getImageData(0,0,1000,1000).data};
   const a=seek(0),b=seek(3.95),c=seek(4),beforeState=seek(9),d=seek(11.95);
   const count=(p,x0,y0,x1,y1,r,g,b)=>{let n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*1000+x)*4;if(p[i]===r&&p[i+1]===g&&p[i+2]===b)n++;}return n};
   const diff=(p,q,x0,y0,x1,y1)=>{let n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*1000+x)*4;if(p[i]!==q[i]||p[i+1]!==q[i+1]||p[i+2]!==q[i+2]||p[i+3]!==q[i+3])n++;}return n};
   return {old:count(a,340,470,420,550,255,0,170),oldAfter:count(b,340,470,420,550,255,0,170),moved:count(b,430,470,510,550,255,0,170),reused:count(c,430,470,510,550,255,0,170),earlyState:count(beforeState,520,470,650,550,255,0,170),newState:count(d,610,470,690,550,0,187,85),backgroundDiff:diff(a,d,0,0,110,1000),faceDiff:diff(a,d,430,110,570,290),armDiff:diff(a,b,350,380,600,560),requests:window.requests.length};
  })()`);
  assert.ok(pixels.old>1000&&pixels.moved>1000&&pixels.reused>1000&&pixels.newState>1000&&pixels.earlyState>1000&&pixels.oldAfter===0,JSON.stringify(pixels));
  assert.equal(pixels.backgroundDiff,0,JSON.stringify(pixels));assert.equal(pixels.faceDiff,0,JSON.stringify(pixels));
  assert.ok(pixels.armDiff>100,JSON.stringify(pixels));assert.equal(pixels.requests,12);
  console.log('PASS real browser: locked environment and face, hands and cached props move on a 12-second timeline',storyResult,pixels);
  await evaluate(`document.querySelector('#makeStoryboardVideo').click()`);
  await waitFor(()=>evaluate('!document.querySelector("#makeStoryboardVideo").disabled'),30000);
  const video=await evaluate(`(async()=>{const a=document.querySelector('#downloadStoryboardVideo'),v=document.querySelector('#storyboardVideoPreview');if(a.hidden||v.hidden)return {error:document.querySelector('#storyboardVideoStatus').textContent};const b=await(await fetch(a.href)).blob();return {size:b.size,type:b.type,filename:a.download,requests:window.requests.length}})()`);
  assert.ok(video.size>1000&&video.filename.endsWith('.webm')&&video.requests===12,JSON.stringify(video));
  console.log('PASS real browser: locked timeline video export',video);
  const atlasCheck=await evaluate(`(()=>{
   const M=window.NavaStoryboardMotion,a=document.createElement('canvas');a.width=a.height=1000;
   const c=a.getContext('2d'),slots=[{name:'rectangular worktop',position:{x:100,y:100,width:300,height:180}}];
   c.fillStyle='#bc8a55';c.fillRect(100,100,300,180);
   const full=M.validateAtlasIsolation(a,slots),sprite=M.cutSprite(a,slots[0]);
   c.clearRect(0,0,1000,1000);c.fillRect(110,110,40,50);
   const inset=M.cutSprite(a,slots[0]);const data=inset.getContext('2d').getImageData(0,0,300,180).data;
   c.fillRect(99,100,1,1);let edgeRejected=false;try{M.validateAtlasIsolation(a,slots)}catch(_){edgeRejected=true}
   c.clearRect(0,0,1000,1000);c.fillRect(500,500,30,30);let rejected=false;try{M.validateAtlasIsolation(a,slots)}catch(_){rejected=true}
   return {full,w:sprite.width,h:sprite.height,insetWidth:inset.width,insetAlpha:data[3],insideAlpha:data[(20*300+20)*4+3],edgeRejected,rejected};
  })()`);
  assert.deepEqual(atlasCheck,{full:true,w:300,h:180,insetWidth:300,insetAlpha:0,insideAlpha:255,edgeRejected:true,rejected:true});
  console.log('PASS real browser: solid rectangular object accepted; transparent grip alignment preserved; stray background rejected');
  await setupStory(null,[fixedPlan,motionPlan,motionPlan],{rejectVisual:1,repairTarget:'motion'});
  await waitFor(()=>evaluate('!document.querySelector("#buildStoryboard").disabled'),45000);
  const repairedMovement=await evaluate(`(()=>({frames:document.querySelectorAll('.story-frame').length,codeCalls:window.codeCalls,analysisCalls:window.analysisCalls,disabled:document.querySelector('#makeStoryboardVideo').disabled,motionRepair:window.requests.find(r=>r.message.includes('NAVI_MOTION_REPAIR:'))?.message,status:document.querySelector('#storyboardStatus').textContent}))()`);
  assert.equal(repairedMovement.frames,3,JSON.stringify(repairedMovement));assert.equal(repairedMovement.codeCalls,2);
  assert.equal(repairedMovement.analysisCalls,3);assert.equal(repairedMovement.disabled,false);assert.match(repairedMovement.motionRepair,/"grips"/);
  console.log('PASS real browser: visual grip rejection re-plans only movement and reuses approved base and sprites');
  const partialMotion={...motionPlan,scenes:[motionPlan.scenes[0],motionPlan.scenes[2]]};
  await setupStory(null,[fixedPlan,partialMotion,partialMotion,...motionPlan.scenes.map(s=>({...motionPlan,scenes:[s]}))]);
  await waitFor(()=>evaluate('!document.querySelector("#buildStoryboard").disabled'),45000);
  const recoveredMotion=await evaluate(`(()=>({frames:document.querySelectorAll('.story-frame').length,codeCalls:window.codeCalls,analysisCalls:window.analysisCalls,ids:window.requests.filter(r=>r.storyboardMotionSceneIds).map(r=>r.storyboardMotionSceneIds),status:document.querySelector('#storyboardStatus').textContent}))()`);
  assert.equal(recoveredMotion.frames,3,JSON.stringify(recoveredMotion));
  assert.equal(recoveredMotion.codeCalls,2);
  assert.equal(recoveredMotion.analysisCalls,6);
  assert.deepEqual(recoveredMotion.ids,[['step-1','step-2','step-3'],['step-1','step-2','step-3'],['step-1'],['step-2'],['step-3']]);
  console.log('PASS real browser: missing scene recovers through validated sequential motions on the same base');

  await setupStory(null,[fixedPlan,motionPlan,motionPlan,motionPlan],{rejectVisual:3,repairTarget:'motion'});
  await waitFor(()=>evaluate('!document.querySelector("#buildStoryboard").disabled'),45000);
  const draft=await evaluate(`(()=>({frames:document.querySelectorAll('.story-frame').length,downloads:document.querySelectorAll('.story-frame a[download]').length,codeCalls:window.codeCalls,disabled:document.querySelector('#makeStoryboardVideo').disabled,status:document.querySelector('#storyboardStatus').textContent}))()`);
  assert.equal(draft.frames,3,JSON.stringify(draft));assert.equal(draft.downloads,0);assert.equal(draft.codeCalls,2);assert.equal(draft.disabled,true);assert.match(draft.status,/هنوز تأیید نشده/);
  console.log('PASS real browser: unrepaired visual review preserves preview but disables exports');
  // A permanently invalid response must terminate with the precise problem
  // and cannot enter environment drawing or independent image review.
  await setupStory(null,[missingEntitiesPlan]);
  await waitFor(()=>evaluate('!document.querySelector("#buildStoryboard").disabled'),15000);
  const invalid=await evaluate(`(()=>({status:document.querySelector('#storyboardStatus').textContent,requests:window.requests.length,codeCalls:window.codeCalls,review:window.requests.some(r=>r.message.includes('NAVI_SPATIAL_REVIEW:'))}))()`);
  assert.equal(invalid.requests,5);assert.equal(invalid.codeCalls,0);assert.equal(invalid.review,false);
  assert.match(invalid.status,/نقشه پایه معتبر ساخته نشد: آرایه entities/);
  console.log('PASS real browser: unrecoverable base map stops safely with precise structural diagnosis');
  // Opening the story while provider-limited stops on the first failure.
  await setupStory(1);
  await waitFor(()=>evaluate('!document.querySelector("#buildStoryboard").disabled'),10000);
  const blocked=await evaluate(`(()=>({status:document.querySelector('#storyboardStatus').textContent,requests:window.requests.length}))()`);
  assert.equal(blocked.requests,1);assert.match(blocked.status,/fixture-429/);assert.match(blocked.status,/متوقف شدند/);
  console.log('PASS real browser: provider 429 stops automatic requests',blocked);
  assert.deepEqual(errors,[]);
 }finally{
  ws?.close();proc.kill();await new Promise(resolve=>server.close(resolve));await fs.rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200});
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
