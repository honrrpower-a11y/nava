const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const video=fs.readFileSync(path.join(root,'video-studio.js'),'utf8');
const lab=fs.readFileSync(path.join(root,'navi-first-frame-lab.html'),'utf8');
const engineHelpers=video.slice(video.indexOf('  async function loadNaviBaseEngine()'),video.indexOf('  window.addEventListener("message",event=>{\n    if(event.origin!==location.origin||event.source!==canvasLabFrame'));
const durationHelper=video.slice(video.indexOf('  function directCanvasDuration('),video.indexOf('  function applyDirectCanvasScenes('));
const mainHandler=video.slice(video.indexOf('  $("navaVideoAskNavi")?.addEventListener("click",async(event)=>{'),video.indexOf('  let renderTimer=0,renderWatchdog=0;'));
const png=new Blob([new Uint8Array(64)],{type:'image/png'}),vision={mimeType:'image/jpeg',data:'AA=='};
const brief='آشپز زن در حال پخت نیمرو';
const rasterFrames=()=>Array.from({length:25},(_,i)=>({width:640,height:640,i,closed:false,close(){this.closed=true;}}));
function createStudio({initial=[],request=brief,generate,animate,caption}={}){
 const calls=[],motions=[],copies=[],requests=[],revoked=[],status=[],applied=[],renders=[];
 const fixture={initial,request,calls,motions,copies,requests,revoked,status,applied,renders,engine:{generate:generate||async function(prompt,report){calls.push(prompt);report('drawing');return {blob:png,inventory:'آشپز، اجاق و ماهیتابه',visionImage:vision,baseCode:'ctx.fillRect(0,0,1000,1000);',motionRegions:[]};},animate:animate||async function(prompt,file,options){motions.push({prompt,file,options});return rasterFrames();},caption:caption||async function(prompt,options){copies.push({prompt,options});return {text:"تخم‌مرغ را در ماهیتابه بریزید.\nبگذارید بپزد.",sound:"chime"};}}};
 const code=`
 let scenes=fixture.initial,naviBaseBuildPending=false,smartAutoBuild=false,naviGraphicTestMode=false,recording=false,naviAutoRenderPending=false,naviAnalysisRun=0,naviVideoAnalysisReady=!!scenes.length,naviVisionImages=[];
 let handler;const briefInput={value:fixture.request},result={textContent:""},button={disabled:false,addEventListener(type,fn){handler=fn;}},label={};
 const $=id=>id==="navaVideoAskNavi"?button:id==="navaVideoNaviResult"?result:id==="navaVideoNaviPhotosLabel"?label:null;
 const activeBuildMode=()=>"navi",storyCards=()=>[],photoId=()=>"photo-1",stopPreview=()=>{},renderSceneList=()=>{},refreshScenePhotoOptions=()=>{},resize=()=>{},drawFrame=()=>{},updateReady=()=>{},saveModeState=()=>{};
 const resultStatusNavi=message=>{result.textContent=message;fixture.status.push(message);};
 const canvasLabFrame={contentWindow:{NavaFirstFrameLab:fixture.engine}};
 const URL={createObjectURL:()=>"blob:fixture",revokeObjectURL:url=>fixture.revoked.push(url)};
 const closeNaviMotionFrames=frames=>{for(const frame of frames||[])frame.close();};
 const disposeNaviAsset=asset=>{closeNaviMotionFrames(asset.directMotionFrames);URL.revokeObjectURL(asset.url);};
 class Image{set src(value){this.naturalWidth=1000;this.naturalHeight=1000;queueMicrotask(()=>this.onload());}}
 const window={navaVideoNaviRequest:request=>{fixture.requests.push(request);return true;}};
 const applyDirectCanvasScenes=(assets,brief,copy)=>fixture.applied.push({assets,brief,copy,timed:directCaptionSchedule(copy.text,assets.length,directCanvasDuration(brief,assets.length)/assets.length),duration:directCanvasDuration(brief,assets.length)});
 const renderBtn={disabled:false,click:()=>fixture.renders.push(true)};
 `+engineHelpers+durationHelper+mainHandler+`
 return {run:()=>handler({currentTarget:button}),scenes:()=>scenes,result,button,label,changeScenes:value=>{scenes=value;},changeBrief:value=>{briefInput.value=value;}};
 `;
 return {...new Function('fixture',code)(fixture),...fixture};
}
test('main button generates base and direct Canvas animation then renders without scene-plan JSON',async()=>{
 const studio=createStudio({request:brief+' ۸ ثانیه'});await studio.run();
 assert.equal(studio.calls.length,1);assert.equal(studio.motions.length,1);assert.equal(studio.requests.length,0);assert.equal(studio.renders.length,1);
 const asset=studio.scenes()[0];assert.equal(asset.generatedByNavi,true);assert.equal(asset.file.type,'image/png');assert.equal(asset.directMotionFrames.length,25);assert.equal(studio.applied[0].duration,8);assert.equal(studio.copies.length,1);assert.equal(studio.copies[0].options.seconds,8);assert.equal(studio.copies[0].options.vision,vision);assert.equal(studio.applied[0].copy.sound,"chime");assert.deepEqual(studio.applied[0].timed,[[{text:"تخم‌مرغ را در ماهیتابه بریزید.",delay:0},{text:"بگذارید بپزد.",delay:4}]]);
 assert.equal(studio.motions[0].options.baseCode,'ctx.fillRect(0,0,1000,1000);');assert.equal(studio.button.disabled,false);
 assert.doesNotMatch(mainHandler,/videoPlan|navaVideoNaviRequest|buildNaviScenePlan|JSON\.parse/);
});
test('user photos are animated directly without replacement or planner call',async()=>{
 const photo={file:{name:'user.jpg'},url:'blob:user'};const studio=createStudio({initial:[photo]});await studio.run();
 assert.deepEqual(studio.calls,[]);assert.equal(studio.scenes()[0],photo);assert.equal(studio.motions[0].file,photo.file);assert.deepEqual(studio.revoked,[]);assert.equal(studio.renders.length,1);assert.equal(studio.requests.length,0);
});
test('existing GIFs are retained and rendered without drawing code',async()=>{
 const photo={file:{name:'user.gif'},url:'blob:user',animated:true},studio=createStudio({initial:[photo]});await studio.run();assert.equal(studio.calls.length,0);assert.equal(studio.motions.length,0);assert.equal(studio.renders.length,1);
});
test('drawing failure stops without JSON or output',async()=>{
 const studio=createStudio({generate:async()=>{throw Error('fixture render failed');}});await studio.run();assert.equal(studio.requests.length,0);assert.equal(studio.renders.length,0);assert.equal(studio.scenes().length,0);assert.match(studio.result.textContent,/fixture render failed/);
});
test('invalid or refused motion preserves the rendered base and never calls old planner',async()=>{
 for(const animate of [async()=>{throw Error('motion rejected');},async()=>[{width:640,height:640,close(){}}]]){
  const studio=createStudio({animate});await studio.run();assert.equal(studio.scenes().length,1);assert.equal(studio.scenes()[0].directMotionFrames,undefined);assert.equal(studio.renders.length,0);assert.equal(studio.requests.length,0);assert.match(studio.result.textContent,/ناموفق/);assert.equal(studio.button.disabled,false);
 }
});
test('changed brief replaces prior generated asset only after successful drawing',async()=>{
 const old={generatedByNavi:true,generatedPrompt:'موضوع قبلی',file:{name:'old.png'},url:'blob:old'};
 const failed=createStudio({initial:[old],generate:async()=>{throw Error('failed');}});await failed.run();assert.equal(failed.scenes()[0],old);assert.deepEqual(failed.revoked,[]);
 const ok=createStudio({initial:[old]});await ok.run();assert.equal(ok.scenes()[0].generatedPrompt,brief);assert.deepEqual(ok.revoked,['blob:old']);
});
test('a newer user photo selection wins over pending drawing',async()=>{
 let finish,started;const began=new Promise(resolve=>{started=resolve;});const studio=createStudio({generate:()=>{started();return new Promise(resolve=>{finish=resolve;});}});
 const run=studio.run();await began;const photo={file:{name:'new.jpg'},url:'blob:new'};studio.changeScenes([photo]);finish({blob:png,inventory:'fixture',visionImage:vision});await run;
 assert.equal(studio.scenes()[0],photo);assert.deepEqual(studio.revoked,[]);assert.equal(studio.renders.length,0);assert.equal(studio.requests.length,0);
});
test('new selection during motion disposes uncommitted frames',async()=>{
 let finish,started;const began=new Promise(resolve=>{started=resolve;});const frames=rasterFrames();const studio=createStudio({animate:()=>{started();return new Promise(resolve=>{finish=resolve;});}});
 const run=studio.run();await began;const photo={file:{name:'new.jpg'},url:'blob:new'};studio.changeScenes([photo]);finish(frames);await run;
 assert.equal(studio.scenes()[0],photo);assert.ok(frames.every(frame=>frame.closed));assert.equal(studio.renders.length,0);
});
test('lab embedded API shares sandbox drawing and uses the existing locked motion renderer',async()=>{
 const helper=lab.slice(lab.indexOf('async function generateBaseImage('),lab.indexOf("button.addEventListener('click',async()=>{"));
 const inventory='آشپز، اجاق و ماهیتابه';let renderArgs,motionArgs,requests=[];
 const candidate={toBlob(cb){cb(png);},getContext(){return {fillRect(){},drawImage(){}};}};
 const window={NavaCanvasCodeSandbox:{render:async(...args)=>{renderArgs=args;}},NavaFirstFrameMotion:{render:async(...args)=>{motionArgs=args;return rasterFrames();}}};
 const create=new Function('window','document','token','requestSceneInventory','requestDirectCode','humanActorForPrompt','vehicleEntityForPrompt','referenceJpeg','motionRegionsForPrompt','requestMotionCode','createImageBitmap','embeddedVideoMode',helper+';return window.NavaFirstFrameLab;');
 const api=create(window,{createElement:()=>candidate},()=> 'session',async(prompt,auth)=>{requests.push([prompt,auth]);return inventory;},async(prompt,auth,analysis)=>{requests.push([prompt,auth,analysis]);return 'ctx.fillRect(0,0,1000,1000);';},()=>null,()=>null,()=>vision,()=>[],async(base,auth)=>{requests.push([base.prompt,auth]);return 'ctx.fillRect(progress,0,100,100);';},async()=>({width:1000,height:1000,close(){}}),true);
 const result=await api.generate(brief,()=>{});assert.deepEqual(requests,[[brief,'session'],[brief,'session',inventory]]);assert.equal(renderArgs[1],candidate);assert.equal(result.blob,png);
 const frames=await api.animate(brief,png,{baseCode:result.baseCode,motionRegions:result.motionRegions});assert.equal(frames.length,25);assert.equal(motionArgs[1],candidate);assert.equal(motionArgs[0],'ctx.fillRect(progress,0,100,100);');
 assert.match(lab,/await generateBaseImage\(prompt,setStatus\)/);assert.match(video,/ctx\.drawImage\(frame,x\+\(bw-dw\)\/2/);
});

test('plain text request respects explicit silent and text-free choice',async()=>{
 const studio=createStudio({request:brief+' بدون نوشته و بدون صدا'});await studio.run();
 assert.equal(studio.copies.length,0);assert.deepEqual(studio.applied[0].copy,{text:'',sound:'none'});assert.equal(studio.renders.length,1);
});
test('failed or stale caption does not silently export incomplete video; motion stays available',async()=>{
 const invalid=createStudio({caption:async()=>({text:'',sound:'none'})});await invalid.run();assert.equal(invalid.renders.length,0);assert.equal(invalid.scenes()[0].directMotionFrames.length,25);
 let finish,started;const began=new Promise(resolve=>started=resolve);const changed=createStudio({caption:()=>{started();return new Promise(resolve=>finish=resolve);}});const run=changed.run();await began;changed.changeBrief('درخواست جدید');finish({text:'متن قبلی',sound:'none'});await run;assert.equal(changed.renders.length,0);
});
test('NAVI authors real copy using ordinary text; rejects structured responses, never executes them',async()=>{
 const code=lab.slice(lab.indexOf('const DIRECT_VIDEO_SOUNDS='),lab.indexOf('function initialCanvasInstruction('));
 let calls=[];const reply=['{"caption":"bad"}','صدا: chime\nآماده‌سازی غذا\nروغن را گرم کنید'];
 const {validateDirectVideoCopy,requestDirectVideoCopy}=new Function('fetch','API',code+';return {validateDirectVideoCopy,requestDirectVideoCopy};')(async(url,args)=>{calls.push(JSON.parse(args.body));return {ok:true,status:200,json:async()=>({success:true,reply:reply.shift()})};},'/api');
 const copy=await requestDirectVideoCopy(brief,{seconds:8,sceneCount:1,descriptions:'عکس ماهیتابه',vision},'private-session');
 assert.deepEqual(copy,{text:'آماده‌سازی غذا\nروغن را گرم کنید',sound:'chime'});assert.equal(calls.length,2);
 for(const body of calls){assert.equal(body.canvasCode,false);assert.equal(body.videoPlan,undefined);assert.equal(body.isolatedContext,true);assert.equal(body.saveToMemory,false);assert.equal(body.image.data,vision.data);assert.ok(body.message.includes(brief));assert.ok(!JSON.stringify(body).includes('private-session'));}
 assert.throws(()=>validateDirectVideoCopy('<script>alert(1)</script>'));assert.equal(validateDirectVideoCopy('صدا: unknown\nسلام').sound,'none');assert.equal(validateDirectVideoCopy('صدا: chime\nسلام',true,false).sound,'none');
});
test('trusted Canvas draws timed Persian captions rather than running model text',()=>{
 const source=video.slice(video.indexOf('  function drawDirectCanvasCaption('),video.indexOf('  function drawFrame('));
 const draw=new Function('resolveVideoLayerFont',source+';return drawDirectCanvasCaption;')(()=> 'sans-serif');
 const texts=[];let saves=0;const g={save(){saves++},restore(){saves--},measureText(t){return {width:t.length*10}},beginPath(){},rect(){},fill(){},fillText(t){texts.push([t,this.direction]);}};
 const scene={layers:[{text:'آماده‌سازی غذا',delay:0},{text:'غذا آماده است',delay:4}]};
 draw(g,640,640,scene,1);draw(g,640,640,scene,5);assert.deepEqual(texts,[['آماده‌سازی غذا','rtl'],['غذا آماده است','rtl']]);assert.equal(saves,0);
});
