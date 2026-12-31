const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const video=fs.readFileSync(path.join(root,'video-studio.js'),'utf8');
const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
const lab=fs.readFileSync(path.join(root,'navi-first-frame-lab.html'),'utf8');
const engineHelpers=video.slice(video.indexOf('  async function loadNaviBaseEngine()'),video.indexOf('  window.addEventListener("message",event=>{\n    if(event.origin!==location.origin||event.source!==canvasLabFrame'));
const durationHelper=video.slice(video.indexOf('  function directRequestedDuration('),video.indexOf('  function applyDirectCanvasScenes('));
const mainHandler=video.slice(video.indexOf('  $("navaVideoAskNavi")?.addEventListener("click",async(event)=>{'),video.indexOf('  let renderTimer=0,renderWatchdog=0;'));
const png=new Blob([new Uint8Array(64)],{type:'image/png'}),vision={mimeType:'image/jpeg',data:'AA=='};
const brief='آشپز زن در حال پخت نیمرو';
const rasterFrames=(count=24)=>Array.from({length:count+1},(_,i)=>({width:640,height:640,i,closed:false,close(){this.closed=true;}}));
const shots=[{seconds:2,motionSeconds:2,mode:'cut',description:'آشپز روغن را در ماهیتابه گرم می‌کند',caption:'روغن را گرم کنید.',sound:'rustle'},{seconds:3,motionSeconds:3,mode:'continue',description:'آشپز تخم‌مرغ را در ماهیتابه گرم می‌شکند',caption:'تخم‌مرغ را در ماهیتابه بریزید.',sound:'impact'},{seconds:2,motionSeconds:2,mode:'continue',description:'تخم‌مرغ پخته می‌شود و نیمرو آماده سرو است',caption:'نیمرو آماده است.',sound:'chime'}];
function createStudio({initial=[],request=brief,generate,animate,timeline}={}){
 const calls=[],motions=[],timelines=[],requests=[],revoked=[],status=[],applied=[],renders=[],tails=[],allFrames=[];
 const fixture={initial,request,calls,motions,timelines,requests,revoked,status,applied,renders,tails,allFrames,engine:{
  generate:generate||async function(prompt,report,options){calls.push({prompt,options});report('drawing');return {blob:png,inventory:'آشپز، اجاق و ماهیتابه',visionImage:vision,baseCode:'ctx.fillRect(0,0,1000,1000);',motionRegions:[]};},
  animate:animate||async function(prompt,file,options){motions.push({prompt,file,options});const frames=rasterFrames(options.frameCount);allFrames.push(frames);return frames;},
  timeline:timeline||async function(prompt,options){timelines.push({prompt,options});const source=options.requestedSeconds!==null&&options.requestedSeconds<=10&&options.photoCount<=1?[{...shots[0],seconds:options.requestedSeconds}]:shots;return {shots:source.map(shot=>({...shot,caption:options.includeText?shot.caption:''})),sound:options.includeSound?'chime':'none'};}
 }};
 const code=`
 let scenes=fixture.initial,naviBaseBuildPending=false,smartAutoBuild=false,naviGraphicTestMode=false,recording=false,naviAutoRenderPending=false,naviAnalysisRun=0,naviVideoAnalysisReady=!!scenes.length,naviVisionImages=[];
 let handler,nextUrl=0;const briefInput={value:fixture.request},result={textContent:""},button={disabled:false,addEventListener(type,fn){handler=fn;}},label={};
 const $=id=>id==="navaVideoAskNavi"?button:id==="navaVideoNaviResult"?result:id==="navaVideoNaviPhotosLabel"?label:null;
 const activeBuildMode=()=>"navi",storyCards=()=>[],photoId=()=>"photo-1",stopPreview=()=>{},renderSceneList=()=>{},refreshScenePhotoOptions=()=>{},resize=()=>{},drawFrame=()=>{},updateReady=()=>{},saveModeState=()=>{};
 const resultStatusNavi=message=>{result.textContent=message;fixture.status.push(message);};
 const canvasLabFrame={contentWindow:{NavaFirstFrameLab:fixture.engine}};
 const URL={createObjectURL:()=>"blob:fixture-"+(++nextUrl),revokeObjectURL:url=>fixture.revoked.push(url)};
 const closeNaviMotionFrames=frames=>{for(const frame of frames||[])frame.close();};
 const disposeNaviAsset=asset=>{closeNaviMotionFrames(asset.directMotionFrames);URL.revokeObjectURL(asset.url);};
 class Image{set src(value){this.naturalWidth=1000;this.naturalHeight=1000;queueMicrotask(()=>this.onload());}}
 const document={createElement:()=>({getContext:()=>({fillRect(){},drawImage(frame){fixture.tails.push(frame);}}),toBlob(cb){cb(new Blob([new Uint8Array(64)],{type:'image/png'}));}})};
 const createImageBitmap=async(frame,options)=>({width:options.resizeWidth,height:options.resizeHeight,i:frame.i,closed:false,close(){this.closed=true;}});
 const window={navaVideoNaviRequest:request=>{fixture.requests.push(request);return true;}};
 const applyDirectCanvasScenes=(assets,brief,copy)=>fixture.applied.push({assets,brief,copy,timed:copy.shots.map(shot=>shot.caption?[{text:shot.caption,delay:0}]:[]),duration:copy.shots.reduce((sum,shot)=>sum+shot.seconds,0)});
 const renderBtn={disabled:false,click:()=>fixture.renders.push(true)};
 `+engineHelpers+durationHelper+mainHandler+`
 return {run:()=>handler({currentTarget:button}),scenes:()=>scenes,result,button,label,changeScenes:value=>{scenes=value;},changeBrief:value=>{briefInput.value=value;}};
 `;
 return {...new Function('fixture',code)(fixture),...fixture};
}
test('default complete video covers all phases with real motion and different timed captions, exports once',async()=>{
 const studio=createStudio();await studio.run();
 assert.equal(studio.timelines.length,1);assert.equal(studio.timelines[0].options.requestedSeconds,null);
 assert.equal(studio.calls.length,1);assert.equal(studio.calls[0].options.actorPrompt,brief,'every generated shot must inherit actor eligibility from the original brief');assert.equal(studio.motions.length,3);assert.equal(studio.requests.length,0);assert.equal(studio.renders.length,1);
 assert.equal(studio.scenes().length,3);assert.equal(studio.applied[0].duration,7);assert.deepEqual(studio.applied[0].copy.shots.map(x=>x.seconds),[2,3,2]);
 assert.deepEqual(studio.motions.map(x=>x.prompt),shots.map(x=>x.description));assert.deepEqual(studio.applied[0].timed.map(x=>x[0].text),shots.map(x=>x.caption));
 assert.equal(studio.motions[0].options.baseCode,'ctx.fillRect(0,0,1000,1000);');assert.equal(studio.motions[1].options.baseCode,'');
 assert.deepEqual(studio.tails.map(x=>x.i),[36,54]);assert.ok(studio.tails.every(x=>x.closed));
 assert.ok(studio.scenes().every(asset=>asset.directMotionFrames.length===({2:37,3:55}[asset.directMotionSeconds])));assert.equal(studio.button.disabled,false);
 assert.doesNotMatch(mainHandler,/videoPlan|navaVideoNaviRequest|buildNaviScenePlan|JSON\.parse/);
});
test('explicit Persian 8 seconds remains valid; requested minute and seconds are exact',async()=>{
 const studio=createStudio({request:brief+' ۸ ثانیه'});await studio.run();assert.equal(studio.renders.length,1);assert.equal(studio.applied[0].duration,8);assert.equal(studio.motions.length,1);
 const helper=new Function(durationHelper+';return {directRequestedDuration,normalizeDirectTimeline}')();
 assert.equal(helper.directRequestedDuration('ویدئوی ۱ دقیقه و ۳۰ ثانیه'),90);assert.equal(helper.directRequestedDuration('نیم دقیقه'),30);
 assert.equal(helper.directRequestedDuration('دو دقیقه‌ای'),120);assert.equal(helper.directRequestedDuration('90 seconds'),90);
 const five=[...shots,...shots.slice(0,2).map((shot,i)=>({...shot,description:shot.description+' نما '+i}))].map(shot=>({...shot,seconds:12}));
 const result=helper.normalizeDirectTimeline('ویدئو ۱ دقیقه',{shots:five,sound:'none'},0);
 assert.equal(Math.round(result.shots.reduce((n,x)=>n+x.seconds,0)*100),6000);
 assert.throws(()=>helper.directRequestedDuration('۱ ساعت ۲۰ دقیقه'),/مدت/);
});
test('new cut draws a new custom scene instead of restarting previous motion',async()=>{
 const studio=createStudio({timeline:async()=>({shots:shots.map((shot,i)=>({...shot,mode:i===2?'cut':shot.mode})),sound:'none'})});await studio.run();assert.equal(studio.calls.length,2);assert.equal(studio.tails.length,1);assert.equal(studio.renders.length,1);
});
test('user photos are all preserved, animated and extended with continued real frames',async()=>{
 const a={file:{name:'one.jpg'},url:'blob:one'},b={file:{name:'two.jpg'},url:'blob:two'},studio=createStudio({initial:[a,b]});await studio.run();
 assert.equal(studio.calls.length,0);assert.equal(studio.scenes()[0],a);assert.equal(studio.scenes()[2],b);assert.equal(studio.motions[0].file,a.file);assert.equal(studio.motions[2].file,b.file);assert.deepEqual(studio.revoked,[]);assert.equal(studio.renders.length,1);
});
test('GIF is preserved and subsequent unique phases are completed',async()=>{
 const photo={file:{name:'user.gif'},url:'blob:user',animated:true},studio=createStudio({initial:[photo]});await studio.run();assert.equal(studio.scenes()[0],photo);assert.equal(studio.motions.length,2);assert.equal(studio.calls.length,1);assert.equal(studio.renders.length,1);
});
test('drawing failure stops without JSON or output',async()=>{
 const studio=createStudio({generate:async()=>{throw Error('fixture render failed');}});await studio.run();assert.equal(studio.requests.length,0);assert.equal(studio.renders.length,0);assert.equal(studio.scenes().length,0);assert.match(studio.result.textContent,/fixture render failed/);
});
test('failing late motion tries once and does not export a teaser or damage old project',async()=>{
 for(const bad of [()=>{throw Error('motion rejected');},()=>[{width:640,height:640,close(){}}]]){
  const photo={file:{name:'old.jpg'},url:'blob:old'},frames=rasterFrames(36);let count=0;
  const studio=createStudio({initial:[photo],animate:async()=>{if(++count===1)return frames;return bad();}});await studio.run();assert.equal(count,3);assert.equal(studio.scenes()[0],photo);assert.equal(studio.scenes().length,1);assert.equal(photo.directMotionFrames,undefined);assert.equal(studio.renders.length,0);assert.ok(frames.every(frame=>frame.closed));assert.match(studio.result.textContent,/ناموفق/);assert.equal(studio.button.disabled,false);assert.ok(!studio.revoked.includes('blob:old'));
 }
});
test('changed brief replaces prior generated project only after all phases succeed',async()=>{
 const old={generatedByNavi:true,generatedPrompt:'موضوع قبلی',file:{name:'old.png'},url:'blob:old'};
 const failed=createStudio({initial:[old],generate:async()=>{throw Error('failed');}});await failed.run();assert.equal(failed.scenes()[0],old);assert.deepEqual(failed.revoked,[]);
 const ok=createStudio({initial:[old]});await ok.run();assert.equal(ok.scenes()[0].generatedPrompt,brief);assert.deepEqual(ok.revoked,['blob:old']);
});
test('a newer user photo selection wins over pending drawing',async()=>{
 let finish,started;const began=new Promise(resolve=>{started=resolve;});const studio=createStudio({generate:()=>{started();return new Promise(resolve=>{finish=resolve;});}});
 const run=studio.run();await began;const photo={file:{name:'new.jpg'},url:'blob:new'};studio.changeScenes([photo]);finish({blob:png,inventory:'fixture',visionImage:vision});await run;
 assert.equal(studio.scenes()[0],photo);assert.deepEqual(studio.revoked,[]);assert.equal(studio.renders.length,0);
});
test('new selection during motion disposes uncommitted frames and assets',async()=>{
 let finish,started;const began=new Promise(resolve=>{started=resolve;});const frames=rasterFrames(36);const studio=createStudio({animate:()=>{started();return new Promise(resolve=>{finish=resolve;});}});
 const run=studio.run();await began;const photo={file:{name:'new.jpg'},url:'blob:new'};studio.changeScenes([photo]);finish(frames);await run;
 assert.equal(studio.scenes()[0],photo);assert.ok(frames.every(frame=>frame.closed));assert.equal(studio.renders.length,0);assert.equal(studio.revoked.length,1);
});
test('silent or text-free request retains full duration and phases without unwanted additions',async()=>{
 const studio=createStudio({request:brief+' بدون نوشته و بدون صدا'});await studio.run();
 assert.equal(studio.timelines[0].options.includeText,false);assert.equal(studio.timelines[0].options.includeSound,false);assert.equal(studio.renders.length,1);assert.equal(studio.applied[0].duration,7);assert.equal(studio.applied[0].copy.sound,'none');assert.ok(studio.applied[0].timed.every(x=>x.length===0));
});
test('lesson audit uses a local structural check only when the AI audit provider is unavailable',()=>{
 assert.match(lab,/const localStructuralComplete=isDirectTutorialBrief\(brief\)&&shots\.length>=4/);
 assert.match(lab,/return \{complete:true,missingSteps:\[\],fallbackUsed:true\}/);
 assert.match(lab,/پاسخ مناسبی دریافت نشد/);
});
test('topic-video motion has an explicit local camera fallback when all motion providers fail',()=>{
 assert.match(lab,/if\(base\.shotOptions\?\.shotMode!==true\)throw error/);
 assert.match(lab,/ctx\.drawImage\(reference,-width\/2,-height\/2,width,height\)/);
 assert.match(lab,/مدل حرکت در دسترس نبود؛ برای کامل ماندن ویدئو/);
});
test('main video Canvas iframe cache key is refreshed consistently across primary and fallback URLs',()=>{
 const key='20261231-lesson-coverage-audit-30';
 assert.ok(index.includes('navi-first-frame-lab.html?embed=video&amp;v='+key));
 const fallback='navi-first-frame-lab.html?embed=video&v='+key;
 assert.equal(video.split(fallback).length-1,2);
});
test('per-scene sound effects are parsed, validated and preserved independently',()=>{
 const code=lab.slice(lab.indexOf('const DIRECT_VIDEO_SOUNDS='),lab.indexOf('function initialCanvasInstruction('));
 const {validateDirectTimeline}=new Function(code+';return {validateDirectTimeline};')();
 const source=[
  '6 | 3 | برش | دوچرخه کامل روی زمین قرار دارد و چرخ جلو بررسی می‌شود | دوچرخه را ثابت کنید. | rustle',
  '5 | 2 | ادامه | اهرم لاستیک زیر لبه لاستیک قرار می‌گیرد و آن را از رینگ جدا می‌کند | لاستیک را با اهرم از رینگ جدا کنید. | click',
  '4 | 2 | ادامه | تیوب سالم داخل لاستیک قرار می‌گیرد و چرخ دوباره نصب می‌شود | تیوب را جاگذاری و چرخ را نصب کنید. | impact'
 ].join('\n');
 const result=validateDirectTimeline(source,{includeText:true,includeSound:true});
 assert.deepEqual(result.shots.map(shot=>shot.sound),['rustle','click','impact']);
 assert.equal(result.sound,'rustle');
 const indexed='3.34 | 1.50 | 2 | برش | نمای نزدیک از چرخ عقب دوچرخه که دوباره روی فریم نصب شده است | چرخ را روی فریم محکم ببندید. | chime';
 const indexedResult=validateDirectTimeline(indexed,{includeText:true,includeSound:true});
 assert.equal(indexedResult.shots[0].mode,'cut');
 assert.equal(indexedResult.shots[0].caption,'چرخ را روی فریم محکم ببندید.');
 const markdown=['| مدت نمایش | مدت حرکت | اتصال | شرح بصری | نوشته | افکت صوتی |','|---|---|---|---|---|---|','| 6 | 3 | برش | دوچرخه کامل روی زمین قرار دارد و چرخ جلو بررسی می‌شود | دوچرخه را ثابت کنید. | rustle |'].join('\n');
 assert.equal(validateDirectTimeline(markdown,{includeText:true,includeSound:true}).shots[0].sound,'rustle');
 const labelled='مرحله اول\nمدت نمایش: 6 ثانیه\nمدت حرکت: 3 ثانیه\nاتصال: برش\nشرح بصری: دوچرخه کامل روی زمین قرار دارد و چرخ جلو بررسی می‌شود\nنوشته: دوچرخه را ثابت کنید.\nافکت صوتی: rustle';
 assert.equal(validateDirectTimeline(labelled,{includeText:true,includeSound:true}).shots[0].sound,'rustle');
 assert.throws(()=>validateDirectTimeline(source.replace(' | impact',' | none'),{includeText:true,includeSound:true}),/افکت صوتی/);
 assert.throws(()=>validateDirectTimeline(source.replace(' | click',' | rustle').replace(' | impact',' | rustle'),{includeText:true,includeSound:true}),/تکراری/);
 const normalized=new Function(durationHelper+';return normalizeDirectTimeline')()('ویدئوی ۱۵ ثانیه‌ای',result,0);
 assert.deepEqual(normalized.shots.map(shot=>shot.sound),['rustle','click','impact']);
});
test('explicit exactly-N-seconds Persian video briefs are treated as hard duration constraints',()=>{
 const directRequestedDuration=new Function(durationHelper+';return directRequestedDuration;')();
 assert.equal(directRequestedDuration('یک موشن‌گرافیک آموزشی دقیقاً ۲۰ ثانیه‌ای درباره سه روش تمرکز بساز.'),20);
 assert.equal(directRequestedDuration('یک ویدئوی آموزشی ۲۰ ثانیه‌ای درباره تعویض لاستیک دوچرخه بساز.'),20);
 assert.equal(directRequestedDuration('دقیقاً 15 seconds of a topic-only video.'),15);
 assert.equal(directRequestedDuration('روغن را برای ۱۰ دقیقه گرم کنید.'),null);
});
test('topic-only bicycle first-frame contract requires the complete bicycle rather than a detached tire',()=>{
 const start=lab.indexOf('function initialCanvasInstruction('),end=lab.indexOf('function canvasExecutableSource(',start);
 const source=lab.slice(start,end);
 assert.match(source,/قرارداد کامل‌بودن دوچرخه/);
 assert.match(lab,/const inventory=shotMode/);
 assert.match(lab,/شرح بصری همین مرحله/);
 assert.match(source,/فریم اصلی مثلثی/);
 assert.match(source,/هر دو چرخ/);
 assert.match(source,/دوچرخه قهرمان اصلی/);
 assert.match(source,/موضوع تصویر دوچرخه است، نه لاستیک جداافتاده/);
});
test('invalid or stale timeline cannot silently export a result',async()=>{
 const invalid=createStudio({timeline:async()=>({shots:[],sound:'none'})});await invalid.run();assert.equal(invalid.renders.length,0);assert.equal(invalid.calls.length,0);
 let finish,started;const began=new Promise(resolve=>started=resolve);const changed=createStudio({timeline:()=>{started();return new Promise(resolve=>finish=resolve);}});const run=changed.run();await began;changed.changeBrief('درخواست جدید');finish({shots,sound:'none'});await run;assert.equal(changed.renders.length,0);
});
test('timeline parser tolerates five-field silent and six-field per-scene audio formats',()=>{
 const code=lab.slice(lab.indexOf('const DIRECT_VIDEO_SOUNDS='),lab.indexOf('function initialCanvasInstruction('));
 const {validateDirectTimeline:validateDirectTimelineRaw}=new Function(code+';return {validateDirectTimeline};')();
 const validateDirectTimeline=(raw,options={})=>validateDirectTimelineRaw(raw,{...options,includeSound:false});
 const row='NAVI VIDEO TIMELINE\nمرحله ۱\n6 | 3 | برش | آشپز روغن را در ماهیتابه گرم می‌کند و نتیجه را نشان می‌دهد | نوشته شامل علامت | است';
 const parsed=validateDirectTimeline(row);
 assert.equal(parsed.shots[0].caption,'نوشته شامل علامت | است');
 const labeled='مدت نمایش: 6 ثانیه؛ مدت حرکت: 3 ثانیه؛ اتصال: پیوسته؛ شرح بصری: آشپز تخم‌مرغ را در ماهیتابه می‌شکند و زرده را نشان می‌دهد؛ نوشته: تخم‌مرغ را اضافه کنید.';
 const labeledResult=validateDirectTimeline(labeled);
 assert.equal(labeledResult.shots[0].seconds,6);
 const labeledPipe='مرحله ۱\nمدت نمایش: 6 ثانیه | مدت حرکت: 3 ثانیه | اتصال: برش | شرح بصری: آشپز روغن را در ماهیتابه گرم می‌کند و نتیجه را نشان می‌دهد | نوشته: روغن را گرم کنید.';
 assert.equal(validateDirectTimeline(labeledPipe).shots[0].seconds,6);
 const tab='4\t2\tبرش\tآشپز روغن را در ماهیتابه گرم می‌کند و نتیجه را نشان می‌دهد\tروغن را گرم کنید.\n5\t2\tادامه\tآشپز نیمروی پخته را از ماهیتابه به بشقاب منتقل می‌کند\tنیمرو را سرو کنید.';
 assert.equal(validateDirectTimeline(tab).shots[1].mode,'continue');
 const markdown='| مدت نمایش | مدت حرکت | اتصال | شرح بصری | نوشته |\n|---|---|---|---|---|\n| 4 | 2 | کات | آشپز روغن را در تابه گرم می‌کند و تخم‌مرغ را آماده می‌کند | روغن را گرم کنید |';
 assert.equal(validateDirectTimeline(markdown).shots[0].seconds,4);
 const indexedMarkdown=[
  '| مرحله | مدت نمایش | مدت حرکت | اتصال | شرح بصری | نوشته |',
  '| --- | --- | --- | --- | --- | --- |',
  '| 1 | 6 | 3 | برش | مکانیک چرخ دوچرخه را بررسی می‌کند و محل آسیب لاستیک را مشخص می‌کند | ابتدا محل آسیب را پیدا کنید. |',
  '| 2 | 4 | 2 | ادامه | مکانیک لاستیک را از رینگ جدا می‌کند و تیوب را برای تعویض آماده می‌کند | سپس لاستیک را با دقت جدا کنید. |'
 ].join('\n');
 const multilineLabels='مرحله اول\nمدت نمایش: 6 ثانیه\nمدت حرکت: 3 ثانیه\nاتصال: برش\nشرح بصری: آشپز روغن را در ماهیتابه گرم می‌کند و نتیجه را نشان می‌دهد\nنوشته: روغن را گرم کنید.\nمرحله دوم\nمدت نمایش: 4 ثانیه\nمدت حرکت: 2 ثانیه\nاتصال: ادامه\nشرح بصری: آشپز تخم‌مرغ را در ماهیتابه می‌شکند و سفیده را می‌پزد\nنوشته: تخم‌مرغ را اضافه کنید.';
 const multiline=validateDirectTimeline(multilineLabels);
 assert.deepEqual(multiline.shots.map(x=>x.seconds),[6,4]);
 assert.deepEqual(multiline.shots.map(x=>x.mode),['cut','continue']);
 const preamble=validateDirectTimeline('در ادامه مراحل تولید ویدئو آمده است.\nمرحله اول\n'+row.split('\n')[2]);
 assert.equal(preamble.shots.length,1);
 const indexed=validateDirectTimeline(indexedMarkdown);
 assert.deepEqual(indexed.shots.map(x=>x.seconds),[6,4]);
 assert.deepEqual(indexed.shots.map(x=>x.motionSeconds),[3,2]);
 assert.deepEqual(indexed.shots.map(x=>x.mode),['cut','continue']);
 assert.equal(indexed.shots[1].caption,'سپس لاستیک را با دقت جدا کنید.');
 const explicitIndex='| مرحله ۱ | 5 | 2 | برش | مکانیک چرخ را روی پایه ثابت می‌کند و مهره‌ها را باز می‌کند | چرخ را ثابت کنید. |';
 assert.equal(validateDirectTimeline(explicitIndex).shots[0].seconds,5);
 assert.equal(validateDirectTimeline(row).shots[0].caption,'نوشته شامل علامت | است');
 assert.throws(()=>validateDirectTimeline('6 | برش | آشپز روغن را در ماهیتابه گرم می‌کند و نتیجه را نشان می‌دهد | روغن را گرم کنید'),/مدت حرکت/);
});
test('plain-text timeline validates phases and calls ordinary NAVI route without scene-plan JSON',async()=>{
 const code=lab.slice(lab.indexOf('const DIRECT_VIDEO_SOUNDS='),lab.indexOf('function initialCanvasInstruction('));
 const {validateDirectTimeline,requestDirectTimeline}=new Function('fetch','API',code+';return {validateDirectTimeline,requestDirectTimeline};')(async(url,args)=>{calls.push(JSON.parse(args.body));return {ok:true,status:200,json:async()=>({success:true,reply:replies.shift()})};},'/api');
 const raw=shots.map(shot=>shot.seconds+' | '+shot.motionSeconds+' | '+(shot.mode==='cut'?'برش':'ادامه')+' | '+shot.description+' | '+shot.caption+' | '+shot.sound).join('\n'),calls=[],replies=['{"scene":"bad"}',raw];
 const opts={requestedSeconds:null,photoCount:0,includeText:true,includeSound:true,vision};
 const copy=await requestDirectTimeline(brief,opts,'private-session');
 assert.deepEqual(copy,{shots,sound:'rustle'});assert.equal(calls.length,2);assert.ok(calls.every(x=>x.canvasCode===false&&x.page==="avPage"&&x.directVideoTimeline===true&&x.isolatedContext&&!x.saveToMemory&&!x.videoPlan&&x.message.includes(brief)));
 assert.ok(calls.every(x=>!JSON.stringify(x).includes('private-session')));assert.ok(calls.every(x=>x.message.includes('قانون قطعی بخش موضوعی ویدئو')));
 assert.equal(validateDirectTimeline('2 | 2 | برش | '+shots[0].description+' | '+shots[0].caption+' | rustle',opts).shots[0].seconds,2);
 assert.throws(()=>validateDirectTimeline('<script>alert(1)</script>',opts));assert.throws(()=>validateDirectTimeline(raw+'\n'+raw.split('\n')[1],opts),/تکراری/);
});
test('lab embedded API shares sandbox drawing and uses the existing locked motion renderer',async()=>{
 const helper=lab.slice(lab.indexOf('async function generateBaseImage('),lab.indexOf("button.addEventListener('click',async()=>{"));
 const inventory='آشپز، اجاق و ماهیتابه';let renderArgs,motionArgs,requests=[];
 const candidate={toBlob(cb){cb(png);},getContext(){return {fillRect(){},drawImage(){}};}};
 const window={NavaCanvasCodeSandbox:{render:async(...args)=>{renderArgs=args;}},NavaFirstFrameMotion:{render:async(...args)=>{motionArgs=args;return rasterFrames();}}};
 const create=new Function('window','document','token','requestSceneInventory','requestDirectCode','humanActorForPrompt','vehicleEntityForPrompt','referenceJpeg','motionRegionsForPrompt','requestMotionCode','createImageBitmap','embeddedVideoMode',helper+';return window.NavaFirstFrameLab;');
 const api=create(window,{createElement:()=>candidate},()=> 'session',async(prompt,auth)=>{requests.push([prompt,auth]);return inventory;},async(prompt,auth,analysis)=>{requests.push([prompt,auth,analysis]);return 'ctx.fillRect(0,0,1000,1000);';},()=>{throw Error('topic mode must never detect a human')},()=>null,()=>vision,()=>[],async(base,auth)=>{requests.push([base.prompt,auth]);return 'ctx.fillRect(progress,0,100,100);';},async()=>({width:1000,height:1000,close(){}}),true);
 const stage='نمای نزدیک لاستیک پنچر که از رینگ دوچرخه خارج می‌شود';
 const result=await api.generate(stage,()=>{},{shotMode:true,humanIdentity:{id:'stale-human',actor:{label:'chef'}},actorPrompt:brief});assert.equal(result.humanIdentity,null);assert.deepEqual(renderArgs[2].humanEntities,[]);assert.equal(renderArgs[2].autoPlaceMissingHumans,false);assert.deepEqual(result.motionRegions,[]);assert.equal(requests.length,1);assert.equal(requests[0][0],'موضوع اصلی ویدئو: '+brief+'\nشرح بصری همین مرحله: '+stage);assert.match(requests[0][0],/دوچرخه/);assert.match(requests[0][2],/موجودی این نما از شرح بصری مرحله/);assert.equal(renderArgs[1],candidate);assert.equal(result.blob,png);
 const frames=await api.animate(brief,png,{baseCode:result.baseCode,motionRegions:result.motionRegions});assert.equal(requests.length,2);assert.equal(frames.length,25);assert.equal(motionArgs[1],candidate);assert.equal(motionArgs[0],'ctx.fillRect(progress,0,100,100);');
 assert.match(lab,/await generateBaseImage\(prompt,setStatus\)/);assert.match(video,/ctx\.drawImage\(frame,x\+\(bw-dw\)\/2/);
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
test('real scene assembly installs every individual duration in the actual render-card values',()=>{
 const source=video.slice(video.indexOf('  function applyDirectCanvasScenes('),video.indexOf('  function finishNaviGraphicTest('));
 const cards=[],makeField=(select=false)=>({tagName:select?'SELECT':'INPUT',value:'',options:[],add(option){this.options.push(option);}});
 const makeLayer=()=>{const fields=new Map();return {querySelector(s){if(!fields.has(s))fields.set(s,makeField(s!=='[data-layer-text]'));return fields.get(s);}};};
 const makeCard=()=>{const fields=new Map(),layers=[makeLayer()];return {dataset:{},querySelector(s){if(s==='[data-add-layer]')return {click(){layers.push(makeLayer());}};if(s==='[data-remove-story]')return {click:()=>cards.splice(cards.indexOf(this),1)};if(!fields.has(s)){const f=makeField(s==='[data-story-duration]');f.dataset={};fields.set(s,f);}return fields.get(s);},querySelectorAll(){return layers;}};};
 const fixture={cards,addStoryBtn:{click(){cards.push(makeCard());}},document:{createElement(){return {value:'',textContent:'',defaultSelected:false};}},formatInput:{},persistence:{},draws:0};
 cards.push(makeCard());
 const apply=new Function('fixture',durationHelper+source+`
 const storyCards=()=>fixture.cards,addStoryBtn=fixture.addStoryBtn,document=fixture.document,formatInput=fixture.formatInput,$=()=>fixture.persistence,photoId=asset=>asset.id;
 const refreshScenePhotoOptions=()=>{},resize=()=>{},drawFrame=()=>fixture.draws++,updateReady=()=>{},saveModeState=()=>{};
 return applyDirectCanvasScenes;`)(fixture);
 apply(shots.map((_,i)=>({id:'photo-'+i})),brief,{shots,sound:'chime'});
 assert.equal(cards.length,3);assert.deepEqual(cards.map(c=>Number(c.querySelector('[data-story-duration]').value)),[2,3,2]);
 assert.deepEqual(cards.map(c=>c.querySelector('[data-story-image-gallery]').dataset.selectedIds),['photo-0','photo-1','photo-2']);
 assert.deepEqual(cards.map(c=>c.querySelectorAll('[data-story-layer]')[0].querySelector('[data-layer-text]').value),shots.map(x=>x.caption));
 assert.equal(cards.reduce((n,c)=>n+Number(c.querySelector('[data-story-duration]').value),0),7);assert.equal(fixture.draws,1);
});

test('short complete videos have no forced minimum; extra display time does not slow natural motion',async()=>{
 const studio=createStudio({timeline:async()=>({shots:[{...shots[0],seconds:1.5,motionSeconds:1.5}],sound:'none'})});await studio.run();
 assert.equal(studio.renders.length,1);assert.equal(studio.applied[0].duration,1.5);
 assert.equal(studio.motions[0].options.frameCount,27);assert.equal(studio.scenes()[0].directMotionFrames.length,28);
 const {directMotionFrameIndex,directMotionFrameCount,directMotionStorageSize,normalizeDirectTimeline}=new Function(durationHelper+';return {directMotionFrameIndex,directMotionFrameCount,directMotionStorageSize,normalizeDirectTimeline}')();
 assert.equal(directMotionFrameCount(2),36);assert.equal(directMotionFrameCount(30),540);
 assert.equal(directMotionFrameIndex(37,.2,10,2),36);
 assert.equal(directMotionFrameIndex(37,.1,10,2),18);
 assert.equal(directMotionFrameIndex(37,.5,1,2),19);
 const exact=normalizeDirectTimeline('ویدئو ۸ ثانیه',{shots:[{...shots[0],seconds:8}],sound:'none'},0);
 assert.equal(exact.shots[0].seconds,8);assert.equal(exact.shots[0].motionSeconds,2);
 const many=Array.from({length:6},()=>({motionSeconds:30})),size=directMotionStorageSize(many);
 assert.ok(6*541*size*size*4<=72*1024*1024);
});



test('autonomous timing: 52-second lesson stays 52 seconds with independently chosen motion',async()=>{
 const planned=[...shots,{...shots[0],description:'آشپز نیمروی آماده را در بشقاب سرو می‌کند',caption:'نیمرو را سرو کنید.'}].map((shot,i)=>({...shot,seconds:[7,19,14,12][i],motionSeconds:[3,8,5.5,2][i]}));
 const studio=createStudio({timeline:async()=>({shots:planned,sound:'chime'})});
 await studio.run();
 assert.equal(studio.renders.length,1);
 assert.equal(studio.applied[0].duration,52);
 assert.deepEqual(studio.applied[0].copy.shots.map(x=>x.seconds),[7,19,14,12]);
 assert.deepEqual(studio.motions.map(x=>x.options.seconds),[3,8,5.5,2]);
 assert.deepEqual(studio.motions.map(x=>x.options.frameCount),[54,144,99,36]);
 assert.deepEqual(studio.motions.map(x=>x.prompt),planned.map(x=>x.description));
 assert.deepEqual(studio.applied[0].timed.map(x=>x[0].text),planned.map(x=>x.caption));
 assert.equal(studio.scenes().length,4);
 assert.ok(studio.scenes().every((asset,i)=>asset.directMotionSeconds===planned[i].motionSeconds&&asset.directMotionFrames.length===Math.ceil(planned[i].motionSeconds*18)+1));
 const {normalizeDirectTimeline,directMotionFrameIndex}=new Function(durationHelper+';return {normalizeDirectTimeline,directMotionFrameIndex}')();
 const exact=normalizeDirectTimeline(brief+' ویدئو ۵۲ ثانیه',{shots:planned,sound:'none'},0);
 assert.equal(exact.seconds,52);
 assert.deepEqual(exact.shots,planned);
 assert.equal(directMotionFrameIndex(145,8/19,19,8),144);
 assert.throws(()=>normalizeDirectTimeline('ویدئو ۲۰ ثانیه',{shots:planned,sound:'none'},0),/مطابقت/);
});
test('NAVI can decide a long action and text display or an intentional still scene',async()=>{
 const planned=[{...shots[0],seconds:1.5,motionSeconds:1.5,caption:'روغن را به‌آرامی گرم کنید. گرمای مناسب از سوختن زودهنگام جلوگیری می‌کند.'},{...shots[1],seconds:15,motionSeconds:8.5,caption:'این نوشته عمداً طولانی است تا زمان‌بندی متن را خود NAVI انتخاب کند. جمله دوم برای آزمون خوانایی و حفظ توضیح مستقل اضافه شده است.'},{...shots[2],seconds:9,motionSeconds:0,caption:'نیمرو را از ماهیتابه خارج کنید. آماده بودن آن را از بسته شدن سفیده و پخت مناسب زرده بررسی کنید.'}];
 const studio=createStudio({timeline:async()=>({shots:planned,sound:'none'})});await studio.run();
 assert.equal(studio.renders.length,1);assert.equal(studio.applied[0].duration,25.5);
 assert.equal(studio.motions.length,2);assert.equal(studio.motions[1].options.seconds,8.5);
 assert.equal(studio.scenes()[2].directMotionFrames,null);
 assert.deepEqual(studio.applied[0].timed.map(x=>x[0].text),planned.map(x=>x.caption));
 const {directRequestedDuration,normalizeDirectTimeline}=new Function(durationHelper+';return {directRequestedDuration,normalizeDirectTimeline}')();
 assert.equal(directRequestedDuration('آموزش پخت، تخم مرغ را به مدت ۵ دقیقه بپزید'),null);
 assert.equal(directRequestedDuration('آموزش: روغن را برای ۱۰ ثانیه گرم کنید'),null);
 assert.equal(directRequestedDuration('آموزش پخت با زمان انتظار در ۵ دقیقه'),null);
 assert.equal(directRequestedDuration('ویدئوی ۴۵ ثانیه‌ای درباره پخت تخم‌مرغ'),45);
 assert.equal(normalizeDirectTimeline('آموزش پخت، تخم مرغ را به مدت ۵ دقیقه بپزید',{shots:planned,sound:'none'},0).seconds,25.5);
});
test('direct timeline recovers a missing separator between visual description and caption',()=>{
 const source=lab.slice(lab.indexOf('const DIRECT_VIDEO_SOUNDS='),lab.indexOf('function initialCanvasInstruction('));
 const {validateDirectTimeline}=new Function(source+';return {validateDirectTimeline};')();
 const description='نمای نزدیک از چرخ عقب دوچرخه که از بدنه جدا شده و روی پایه ثابت قرار دارد.';
 const caption='چرخ را با احتیاط از بدنه جدا کنید. این کار دسترسی ایمن به تیوب پنچر را فراهم می‌کند.';
 const raw='6 | 3 | برش | '+description+' '+caption+' | click';
 const result=validateDirectTimeline(raw,{requestedSeconds:6,includeText:true,includeSound:true,brief:'نمایش یک صحنه از دوچرخه'});
 assert.equal(result.shots.length,1);
 assert.equal(result.shots[0].description,description);
 assert.equal(result.shots[0].caption,caption);
 assert.equal(result.shots[0].sound,'click');
});
test('scientific and practical lesson captions reject one-sentence scenes and accept two-sentence explanations',()=>{
 const {normalizeDirectTimeline}=new Function(durationHelper+';return {normalizeDirectTimeline}')();
 const scientific='یک ویدئوی علمی درباره منظومه شمسی بساز';
 const oneSentence={...shots[0],caption:'عطارد نزدیک‌ترین سیاره به خورشید است.'};
 assert.throws(()=>normalizeDirectTimeline(scientific,{shots:[oneSentence],sound:'none'},0),/نوشته مرحله.*دو جمله/);
 const twoSentences={...oneSentence,caption:'عطارد نزدیک‌ترین سیاره به خورشید است. سطح آن پر از دهانه‌های برخوردی است و به دلیل فاصله کم، گردش مداری کوتاهی دارد.'};
 assert.equal(normalizeDirectTimeline(scientific,{shots:[twoSentences],sound:'none'},0).shots[0].caption,twoSentences.caption);
});
test('educational captions keep explanatory detail instead of title-only copy',()=>{
 const {normalizeDirectTimeline}=new Function(durationHelper+';return {normalizeDirectTimeline}')();
 const educational='ابتدا گوشی را از دسترس خارج کنید تا اعلان‌ها تمرکز شما را قطع نکنند. سپس ۲۵ دقیقه فقط روی یک درس بمانید؛ در پایان، نکته‌های اصلی را مرور کنید تا میزان یادگیری را بسنجید. هنگام مطالعه، اگر فکر نامرتبطی به ذهنتان رسید، آن را یادداشت کنید و بعداً به آن برگردید؛ این کار کمک می‌کند رشتهٔ تمرکزتان قطع نشود و زمان مطالعه برای همان درس باقی بماند.';
 const planned=[{...shots[0],caption:educational}];
 const normalized=normalizeDirectTimeline(brief,{shots:planned,sound:'none'},0);
 assert.equal(normalized.shots[0].caption,educational);
 assert.ok(normalized.shots[0].caption.length>220);
 assert.ok(lab.includes('۲ تا ۳ جملهٔ کامل و توضیحی'));
 assert.ok(lab.includes('هیچ گام ضروری را برای کوتاه‌کردن حذف نکن'));
 assert.ok(video.includes('shot.caption.length>420'));
});

// Live production coverage: NAVI must repair its own exact duration without host-side rescaling.
// [run-live-navi-e2e] Verify the latest duration fitting change on the deployed site.
// [run-live-navi-e2e] Exercise the guarded fallback only after NAVI's repair attempt fails.
test('scientific and conceptual lessons receive the same completeness audit and an explicit closing summary',()=>{
 const source=lab.slice(lab.indexOf('function isDirectTutorialBrief('),lab.indexOf('async function auditDirectTimelineCoverage('));
 const {isDirectTutorialBrief}=new Function(source+';return {isDirectTutorialBrief};')();
 assert.equal(isDirectTutorialBrief('یک ویدئوی علمی درباره منظومه شمسی بساز'),true);
 assert.equal(isDirectTutorialBrief('یک ویدئوی آموزشی درباره رشد گیاه از دانه بساز'),true);
 assert.equal(isDirectTutorialBrief('یک ویدئوی آموزشی درباره پخت نان بساز'),true);
 assert.match(lab,/برای موضوعات علمی و مفهومی، صحنه پایانی باید جمع‌بندی روشن/);
 assert.match(lab,/قانون پایان‌بندی برای همهٔ موضوعات/);
});

test('lesson audit rechecks semantic paraphrases before rejecting an otherwise covered stage',async()=>{
 const source=lab.slice(lab.indexOf('async function auditDirectTimelineCoverage('),lab.indexOf('async function requestDirectTimeline('));
 const missing='بررسی داخل لاستیک و طوقه برای یافتن جسم تیز به صورت یک مرحله مستقل و مجزا';
 const timeline=[{description:'نمای نزدیک از ابزاری که داخل لاستیک و طوقه را به دقت بررسی می‌کند',caption:'درون لاستیک و طوقه را برای یافتن شیء تیز بازرسی کنید.'}];
 const replies=[JSON.stringify({complete:false,requiredSteps:[missing],coveredSteps:[],missingSteps:[missing]}),JSON.stringify({uncoveredSteps:[]})];
 const requests=[];let reviewAttempts=0;
 const {auditDirectTimelineCoverage}=new Function('fetch','API','setTimeout',source+';return {auditDirectTimelineCoverage};')(async(url,args)=>{const request=JSON.parse(args.body);requests.push(request);if(request.directVideoCoverageEvidenceReview&&reviewAttempts++===0)return {ok:false,status:502,json:async()=>({success:false,error:'temporary gateway failure'})};return {ok:true,status:200,json:async()=>({success:true,reply:replies.shift()})};},'/api',callback=>callback());
 const result=await auditDirectTimelineCoverage('آموزش بررسی و تعویض تیوب دوچرخه',timeline,'session');
 assert.equal(requests.length,3);
 assert.equal(requests[1].directVideoCoverageEvidenceReview,true);
 assert.equal(requests[2].directVideoCoverageEvidenceReview,true);
 assert.equal(result.complete,true);
 assert.deepEqual(result.missingSteps,[]);
});

test('lesson audit accepts explicit final safety evidence already present in one scene',async()=>{
 const source=lab.slice(lab.indexOf('async function auditDirectTimelineCoverage('),lab.indexOf('async function requestDirectTimeline('));
 const missing='بررسی چرخش آزاد چرخ، عملکرد ترمز و محکم بودن بست چرخ پیش از حرکت';
 const shots=[{description:'چرخ روی دوچرخه نصب و محکم می‌شود؛ سپس چرخش آزاد چرخ و عملکرد صحیح ترمز بررسی می‌گردد',caption:'در جمع‌بندی نهایی، پیش از شروع حرکت حتماً از سفت بودن بست چرخ و عملکرد صحیح ترمز اطمینان حاصل کنید.'}];
 const requests=[];
 const {auditDirectTimelineCoverage}=new Function('fetch','API',source+';return {auditDirectTimelineCoverage};')(async(url,args)=>{requests.push(JSON.parse(args.body));return {ok:true,status:200,json:async()=>({success:true,reply:JSON.stringify({complete:false,requiredSteps:[missing],coveredSteps:[],missingSteps:[missing]})})};},'/api');
 const result=await auditDirectTimelineCoverage('آموزش تعویض لاستیک دوچرخه',shots,'session');
 assert.equal(requests.length,1);
 assert.equal(requests[0].directVideoCoverageAudit,true);
 assert.equal(result.complete,true);
 assert.deepEqual(result.missingSteps,[]);
});
test('NAVI targets the exact lesson scene whose caption needs a second sentence',async()=>{
 const code=lab.slice(lab.indexOf('const DIRECT_VIDEO_SOUNDS='),lab.indexOf('function initialCanvasInstruction('));
 const durations=[3,3,3,3,3,3,2],sounds=['click','impact','rustle','pop','whoosh','chime','sparkle'];
 const row=(i,caption)=>durations[i]+' | 2 | '+(i?'ادامه':'برش')+' | شرح بصری کامل و مستقل مرحله '+(i+1)+' برای آموزش تعویض دوچرخه | '+caption+' | '+sounds[i];
 const initial=durations.map((_,i)=>row(i,i===6?'در پایان، چرخ و ترمز را بررسی کنید.':'این اقدام را با دقت انجام دهید. دلیل آن اهمیت ایمنی و نتیجه درست است.')).join('\n');
 const corrected=durations.map((_,i)=>row(i,i===6?'چرخش آزاد چرخ و عملکرد ترمز را بررسی کنید. در پایان، از محکم بودن بست‌ها و ایمنی دوچرخه مطمئن شوید.':'این اقدام را با دقت انجام دهید. دلیل آن اهمیت ایمنی و نتیجه درست است.')).join('\n');
 const requests=[],replies=[initial,corrected,JSON.stringify({complete:true,requiredSteps:['گام‌های اصلی'],coveredSteps:['گام‌های اصلی'],missingSteps:[]})];
 const api=new Function('fetch','API',code+';return {requestDirectTimeline};')(async(url,args)=>{const request=JSON.parse(args.body);requests.push(request);return {ok:true,status:200,json:async()=>({success:true,reply:replies.shift()})};},'/api');
 const brief='آموزش مرحله به مرحله تعویض لاستیک دوچرخه';const result=await api.requestDirectTimeline(brief,{requestedSeconds:20,includeText:true,includeSound:true,brief},'session');
 assert.equal(result.shots.length,7);
 assert.match(requests[1].message,/فقط ستون پنجم/);
 assert.match(requests[1].message,/مرحله‌ای را اصلاح کن که شماره‌اش در خطای بالا آمده/);
 assert.match(requests[1].message,/در پایان/);
 assert.match(result.shots[6].caption,/در پایان/);
});
test('NAVI safely fits a near-target timeline immediately without losing its final lesson scene',async()=>{
 const code=lab.slice(lab.indexOf('const DIRECT_VIDEO_SOUNDS='),lab.indexOf('function initialCanvasInstruction('));
 const durations=[3,3,3,3,3,3,5],sounds=['click','impact','rustle','pop','whoosh','chime','sparkle'];
 const row=(i)=>durations[i]+' | 2 | '+(i?'ادامه':'برش')+' | شرح بصری مستقل و کامل مرحله '+(i+1)+' برای آموزش تعویض لاستیک دوچرخه | '+(i===6?'چرخش آزاد چرخ و عملکرد ترمز را بررسی کنید. در پایان، از محکم بودن بست‌ها و آماده بودن دوچرخه مطمئن شوید.':'این اقدام را با دقت انجام دهید. دلیل آن اهمیت ایمنی و نتیجه درست است.')+' | '+sounds[i];
 const timeline=durations.map((_,i)=>row(i)).join('\n');
 const requests=[];
 const api=new Function('fetch','API',code+';return {requestDirectTimeline};')(async(url,args)=>{const request=JSON.parse(args.body);requests.push(request);const reply=request.directVideoTimeline?timeline:JSON.stringify({complete:true,requiredSteps:['گام‌های اصلی'],coveredSteps:['گام‌های اصلی'],missingSteps:[]});return {ok:true,status:200,json:async()=>({success:true,reply})};},'/api');
 const brief='آموزش مرحله به مرحله تعویض لاستیک دوچرخه';
 const result=await api.requestDirectTimeline(brief,{requestedSeconds:20,includeText:true,includeSound:true,brief},'session');
 assert.equal(requests.filter(request=>request.directVideoTimeline).length,1);
 assert.equal(result.shots.length,7);
 assert.equal(Math.round(result.shots.reduce((sum,shot)=>sum+shot.seconds,0)*100)/100,20);
 assert.match(result.shots[6].caption,/در پایان/);
 assert.match(result.shots[6].caption,/آماده بودن دوچرخه/);
});
test('NAVI fits a bounded duration discrepancy only after preserving all lesson scenes',async()=>{
 const code=lab.slice(lab.indexOf('const DIRECT_VIDEO_SOUNDS='),lab.indexOf('function initialCanvasInstruction('));
 const requests=[],raw=(scene,motion)=>scene+' | '+motion+' | برش | نمای نزدیک ماهیتابه که روغن روی سطح آن گرم می‌شود و آماده پخت است | روغن را گرم کنید.';
 const replies=[raw(6,2),raw(12,5)];
 const {validateDirectTimeline,requestDirectTimeline}=new Function('fetch','API',code+';return {validateDirectTimeline,requestDirectTimeline};')(async(url,args)=>{const request=JSON.parse(args.body);requests.push(request);const reply=request.directVideoCoverageAudit?JSON.stringify({complete:true,requiredSteps:['گام اصلی'],coveredSteps:['گام اصلی'],missingSteps:[]}):request.directVideoCoverageEvidenceReview?JSON.stringify({uncoveredSteps:[]}):(replies.shift()||raw(12,5));return {ok:true,status:200,json:async()=>({success:true,reply})};},'/api');
 const out=await requestDirectTimeline('ویدئو ۱۲ ثانیه',{requestedSeconds:12,includeSound:false},'session');
 assert.equal(requests.filter(request=>request.directVideoTimeline).length,2);assert.match(requests[1].message,/مجموع نمایش مراحل 6/);
 assert.match(requests[1].message,/نسبت 12 تقسیم بر مجموع فعلی/);
 assert.match(requests[1].message,/هیچ مرحله‌ای را حذف یا ادغام نکن/);
 assert.equal(out.shots[0].seconds,12);assert.equal(out.shots[0].motionSeconds,5);
 const fallbackReplies=[raw(18,10),raw(18,10),raw(18,10),raw(15,10)];const fallbackRequests=[];
 const fallbackApi=new Function('fetch','API',code+';return {requestDirectTimeline};')(async(url,args)=>{const request=JSON.parse(args.body);fallbackRequests.push(request);const reply=request.directVideoCoverageAudit?JSON.stringify({complete:true,requiredSteps:['گام اصلی'],coveredSteps:['گام اصلی'],missingSteps:[]}):request.directVideoCoverageEvidenceReview?JSON.stringify({uncoveredSteps:[]}):(fallbackReplies.shift()||raw(20,10));return {ok:true,status:200,json:async()=>({success:true,reply})};},'/api');
 const fitted=await fallbackApi.requestDirectTimeline('ویدئو ۱۲ ثانیه',{requestedSeconds:12,includeSound:false},'session');
 assert.equal(fallbackRequests.filter(request=>request.directVideoTimeline).length,4);assert.match(fallbackRequests[3].message,/مجموع نمایش مراحل 18/);assert.equal(Math.round(fitted.shots.reduce((sum,shot)=>sum+shot.seconds,0)*100)/100,12);assert.equal(fitted.shots[0].seconds,12);assert.equal(fitted.shots[0].motionSeconds,8);
 assert.throws(()=>validateDirectTimeline(raw(2,3)),/زمان/);
 assert.throws(()=>validateDirectTimeline('2 | برش | '+shots[0].description+' | '+shots[0].caption),/مدت حرکت/);
 assert.doesNotMatch(requests[0].message,/۱ تا ۴ ثانیه|حداکثر ۴ ثانیه/);
});

test('Canvas preflight accepts a local ctx alias used by NAVI motion output',()=>{
 const code=lab.slice(lab.indexOf('function canvasExecutableSource('),lab.indexOf('async function requestCanvasCodeWithRetry('));
 const {validateDirectCanvasCode}=new Function('MAX_CODE_LENGTH',code+';return {validateDirectCanvasCode};')(28000);
 const source='const cx = ctx;\\ncx.clearRect(0,0,1000,1000);\\ncx.beginPath();\\ncx.arc(100,100,20,0,Math.PI*2);\\ncx.stroke();';
 assert.equal(validateDirectCanvasCode(source),source);
 assert.throws(()=>validateDirectCanvasCode('const cx = window; cx.alert(1);'),/JavaScript Canvas/);
});

test('motion validator accepts gradual per-sample movement but still requires visible cumulative motion',()=>{
 const motion=fs.readFileSync(path.join(root,'navi-first-frame-motion.js'),'utf8');
 const labSource=fs.readFileSync(path.join(root,'navi-first-frame-lab.html'),'utf8');
 assert.match(motion,/MIN_CHANGE=\.0001,MIN_TRANSITION=\.000015/);
 assert.match(motion,/maxDelta<MIN_CHANGE\|\|transitions<4/);
 assert.match(labSource,/navi-first-frame-motion\.js\?v=6/);
 assert.match(labSource,/حرکت میکروسکوپی، لرزش یک‌پیکسلی یا تغییر صرفاً رنگی کافی نیست/);
});

test('main video studio iframe cache key tracks the direct timeline route',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const studio=fs.readFileSync(path.join(root,'video-studio.js'),'utf8');
 assert.match(html,/navi-first-frame-lab\.html\?embed=video&amp;v=20261231-lesson-coverage-audit-30/);
 assert.match(studio,/navi-first-frame-lab\.html\?embed=video&v=20261231-lesson-coverage-audit-30/);
});
