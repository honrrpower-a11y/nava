const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const video=fs.readFileSync(path.join(root,'video-studio.js'),'utf8');
const lab=fs.readFileSync(path.join(root,'navi-first-frame-lab.html'),'utf8');
const engineHelpers=video.slice(video.indexOf('  async function loadNaviBaseEngine()'),video.indexOf('  window.addEventListener("message",event=>{\n    if(event.origin!==location.origin||event.source!==canvasLabFrame'));
const mainHandler=video.slice(video.indexOf('  $("navaVideoAskNavi")?.addEventListener("click",async(event)=>{'),video.indexOf('  let renderTimer=0,renderWatchdog=0;'));
const png=new Blob([new Uint8Array(64)],{type:'image/png'});
const vision={mimeType:'image/jpeg',data:'AA=='};
const brief='آشپز زن در حال پخت نیمرو';
function createStudio({initial=[],request=brief,generate}={}){
 const calls=[],requests=[],revoked=[],status=[];
 const fixture={initial,request,calls,requests,revoked,status,engine:{generate:generate||async function(prompt,report){calls.push(prompt);report('drawing');return {blob:png,inventory:'آشپز، اجاق و ماهیتابه',visionImage:vision};}}};
 const code=`
 let scenes=fixture.initial,activeNaviOriginalBrief="",activeNaviCreativeDefaults={},naviBaseBuildPending=false,smartAutoBuild=false,naviGraphicTestMode=false,smartAutoBuildMode=null,naviPlanRetryCount=0,naviAutoRenderPending=false,activeNaviRequestedDuration=null,activeNaviPlanPrompt="",naviAnalysisRun=0,naviVideoAnalysisReady=!!scenes.length,naviVisionImages=scenes.map(x=>x.analysis?.visionImage).filter(Boolean),referenceVisionImages=[],referenceSummary="",musicFile=null;
 let handler;const briefInput={value:fixture.request},result={textContent:""},button={disabled:false,addEventListener(type,fn){handler=fn;}},label={};
 const $=id=>id==="navaVideoAskNavi"?button:id==="navaVideoNaviResult"?result:id==="navaVideoNaviPhotosLabel"?label:null;
 const activeBuildMode=()=>"navi",selectedImageMode=()=>"none",selectedVideoStyle=()=>"auto",videoStyleGuidance={auto:"auto"};
 const storyCards=()=>[],photoId=()=>"photo-1",stopPreview=()=>{},renderSceneList=()=>{},refreshScenePhotoOptions=()=>{},resize=()=>{},drawFrame=()=>{},updateReady=()=>{},saveModeState=()=>{};
 const resultStatusNavi=message=>{result.textContent=message;fixture.status.push(message);};
 const canvasLabFrame={contentWindow:{NavaFirstFrameLab:fixture.engine}};
 const URL={createObjectURL:()=>"blob:fixture",revokeObjectURL:url=>fixture.revoked.push(url)};
 class Image{set src(value){this.naturalWidth=1000;this.naturalHeight=1000;queueMicrotask(()=>this.onload());}}
 const window={navaVideoNaviRequest:request=>{fixture.requests.push(request);return true;}};
 `+engineHelpers+mainHandler+`
 return {run:()=>handler({currentTarget:button}),scenes:()=>scenes,result,button,label,changeScenes:value=>{scenes=value;},changeBrief:value=>{briefInput.value=value;}};
 `;
 const studio=new Function('fixture',code)(fixture);
 return {...studio,...fixture};
}
test('main video button designs the image and sends it in the same automatic request flow',async()=>{
 const studio=createStudio();
 await studio.run();
 assert.deepEqual(studio.calls,[brief]);assert.equal(studio.requests.length,1);
 assert.equal(studio.scenes().length,1);assert.equal(studio.scenes()[0].generatedByNavi,true);
 assert.equal(studio.scenes()[0].generatedPrompt,brief);assert.equal(studio.scenes()[0].file.type,'image/png');
 assert.deepEqual(studio.requests[0].images,[vision]);assert.ok(studio.requests[0].videoPlan);
 assert.match(studio.requests[0].message,/images=\[1\].*graphicElements=\[\]/);
 assert.match(studio.label.textContent,/تصویر اختصاصی/);assert.equal(studio.button.disabled,false);
});
test('existing user photos bypass drawing and are still sent to the video planner',async()=>{
 const photo={file:{name:'user.jpg'},url:'blob:user',analysis:{report:'user photo',visionImage:vision}};
 const studio=createStudio({initial:[photo]});await studio.run();
 assert.deepEqual(studio.calls,[]);assert.equal(studio.scenes()[0],photo);
 assert.deepEqual(studio.requests[0].images,[vision]);assert.deepEqual(studio.revoked,[]);
});
test('automatic drawing failure does not submit a graphic-only plan',async()=>{
 const studio=createStudio({generate:async()=>{throw Error('fixture render failed');}});
 await studio.run();assert.equal(studio.requests.length,0);assert.equal(studio.scenes().length,0);
 assert.match(studio.result.textContent,/fixture render failed/);assert.equal(studio.button.disabled,false);
});
test('a different brief replaces a previous generated picture only after successful drawing',async()=>{
 const old={generatedByNavi:true,generatedPrompt:'موضوع قبلی',file:{name:'old.png'},url:'blob:old',analysis:{visionImage:vision}};
 const failed=createStudio({initial:[old],generate:async()=>{throw Error('failed');}});
 await failed.run();assert.equal(failed.scenes()[0],old);assert.deepEqual(failed.revoked,[]);
 const ok=createStudio({initial:[old]});await ok.run();
 assert.equal(ok.scenes()[0].generatedPrompt,brief);assert.deepEqual(ok.revoked,['blob:old']);
});
test('a newer user photo selection wins over a pending automatic drawing',async()=>{
 let finish,started;
 const began=new Promise(resolve=>{started=resolve;});
 const studio=createStudio({generate:()=>{started();return new Promise(resolve=>{finish=resolve;});}});
 const run=studio.run();await began;
 const photo={file:{name:'new.jpg'},url:'blob:new'};
 studio.changeScenes([photo]);finish({blob:png,inventory:'fixture',visionImage:vision});await run;
 assert.equal(studio.scenes()[0],photo);assert.deepEqual(studio.revoked,[]);assert.equal(studio.requests.length,0);
});
test('embedded engine and lab share one direct, sandboxed drawing implementation',async()=>{
 const helper=lab.slice(lab.indexOf('async function generateBaseImage('),lab.indexOf("button.addEventListener('click',async()=>{"));
 const inventory='آشپز، اجاق و ماهیتابه';
 let renderArgs,requests=[];
 const candidate={toBlob(cb){cb(png);}};
 const window={NavaCanvasCodeSandbox:{render:async(...args)=>{renderArgs=args;}}};
 const code=helper+';return window.NavaFirstFrameLab;';
 const create=new Function('window','document','token','requestSceneInventory','requestDirectCode','humanActorForPrompt','vehicleEntityForPrompt','referenceJpeg','embeddedVideoMode',code);
 const api=create(window,{createElement:()=>candidate},()=> 'session',async(prompt,auth)=>{requests.push([prompt,auth]);return inventory;},async(prompt,auth,analysis)=>{requests.push([prompt,auth,analysis]);return 'ctx.fillRect(0,0,1000,1000);';},()=>null,()=>null,()=>vision,true);
 const result=await api.generate(brief,()=>{});
 assert.deepEqual(requests,[[brief,'session'],[brief,'session',inventory]]);
 assert.equal(renderArgs[1],candidate);assert.equal(candidate.width,1000);assert.equal(candidate.height,1000);
 assert.equal(result.blob,png);assert.equal(result.visionImage,vision);
 assert.match(lab,/await generateBaseImage\(prompt,setStatus\)/);
 assert.match(video,/const rawImages = generatedBase \? \[1\]/);
 assert.match(video,/graphicElements: generatedBase \? \[\]/);
 assert.match(video,/layout: generatedBase \? "single"/);
});
