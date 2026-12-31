const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'navi-first-frame-lab.html'),'utf8');
const sandbox=fs.readFileSync(path.join(root,'canvas-code-sandbox.js'),'utf8');
const motionSandbox=fs.readFileSync(path.join(root,'navi-first-frame-motion.js'),'utf8');
const main=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const helpers=main.slice(main.indexOf('function initialFrameExample('),main.indexOf('function clearResult('));
const api=fetch=>new Function('fetch','const MAX_CODE_LENGTH=28000;const API="https://nava-music-api.honrrpower.workers.dev/navi-chat";'+helpers+';return {initialFrameExample,plantingExample,humanActorForPrompt,vehicleEntityForPrompt,motionRegionsForPrompt,validateSceneInventory,requestSceneInventory,initialCanvasInstruction,validateDirectCanvasCode,requestDirectCode,motionInstruction,motionPayload,requestMotionCode,requestDirectTimeline,validateDirectTimeline,retryPlacementInstruction}')(fetch);
const {initialFrameExample,plantingExample,humanActorForPrompt,vehicleEntityForPrompt,motionRegionsForPrompt,validateSceneInventory,requestSceneInventory,initialCanvasInstruction,validateDirectCanvasCode}=api();
const sample='آشپز در حال درست کردن نیمرو';
const raw='ctx.fillStyle="#aaa"; ctx.fillRect(0,0,width,height); ctx.fillStyle="#222"; ctx.fillRect(50,50,300,300);';
test('page script parses and loads the original still-image sandbox plus isolated motion lab',()=>{
 new Function(main);
 assert.deepEqual([...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]),['canvas-human-figure.js','canvas-human-character.js','canvas-animal-figure.js','navi-character-stage.js','canvas-code-sandbox.js?v=navi-actor-placement-fallback-20261223-1','navi-first-frame-motion.js?v=6']);
});
test('NAVI analyzes a request-specific inventory before drawing',async()=>{
 const inventory='موضوع و سوژه اصلی: لوازم سیاه‌قلم\\nفهرست کامل اقلام ضروری: مدادهای زغالی، کاغذ، پاک‌کن خمیری، محوکن، تراش\\nمحیط و سطوح: میز طراحی\\nچیدمان و روابط مکانی: همه اقلام مرتب روی میز\\nوضعیت آغازین: ابزارها آماده استفاده\\nموارد ممنوع: لیمو، خودرو و انسان نامرتبط';
 assert.equal(validateSceneInventory(inventory),inventory);
 assert.throws(()=>validateSceneInventory('{"schema":"nava.visual.scene-plan.v1"}'));
 assert.throws(()=>validateSceneInventory('کم'));
 const calls=[];const {requestSceneInventory}=api(async(url,options)=>{calls.push(JSON.parse(options.body));return {ok:true,status:200,json:async()=>({success:true,reply:inventory})}});
 assert.equal(await requestSceneInventory('لوازم مورد نیاز سیاه قلم','fixture-secret'),inventory);
 assert.equal(calls.length,1);const body=calls[0];assert.equal(body.canvasCode,false);assert.equal(body.isolatedContext,true);assert.equal(body.saveToMemory,false);assert.ok(body.message.includes('فهرست کامل اقلام ضروری'));assert.ok(body.message.includes('نامرتبط خودداری کن'));assert.ok(!JSON.stringify(body).includes('fixture-secret'));
});
test('video shot analysis retries invalid plain-text replies, then uses the existing shot description without passing JSON onward',async()=>{
 const good='موضوع و سوژه اصلی: ابزارهای تعمیر دوچرخه روی یک میز مرتب؛ در آغاز کار لاستیک و تلمبه کنار چرخ هستند.';
 for(const replies of [['{"schema":"nava.visual.scene-plan.v1"}',good],['کم','{"schema":"nava.visual.scene-plan.v1"}'],['x'.repeat(5300),'کم']]){
  const calls=[];
  const lab=api(async(url,options)=>{calls.push(JSON.parse(options.body));return {ok:true,status:200,json:async()=>({success:true,reply:replies[calls.length-1]})}});
  assert.equal(await lab.requestSceneInventory('تعویض لاستیک دوچرخه','fixture',true),replies[1]===good?good:'');
  assert.equal(calls.length,2);
  assert.ok(calls.every(c=>c.canvasCode===false&&c.isolatedContext&&!c.saveToMemory));
  assert.ok(!calls[1].message.includes(replies[0]));
 }
 const calls=[];const lab=api(async()=>{calls.push(true);return {ok:false,status:401,json:async()=>({success:false})}});
 await assert.rejects(lab.requestSceneInventory('موضوع','fixture',true),/نشست ورود/);assert.equal(calls.length,1);
});
test('actor-layer prompt exactly matches available IDs, even when inventory contains names',()=>{
 const inventory='نمای نزدیک؛ ابزار در دست مکانیک، چرخ روی میز و بدنه در پس زمینه.';
 const neither=initialCanvasInstruction('نمای بسته چرخ دوچرخه',inventory,true,{human:null,vehicle:null});
 assert.doesNotMatch(neither,/navi-human-1|navi-vehicle-1/);
 assert.match(neither,/تابع placeSceneActor را به هیچ وجه فراخوانی نکن/);
 const human=humanActorForPrompt(sample);
 const onlyHuman=initialCanvasInstruction(sample,inventory,true,{human,vehicle:null});
 assert.equal(onlyHuman.split('placeSceneActor("navi-human-1")').length,2);
 const hiddenRepair=initialCanvasInstruction(sample,inventory,true,{human,vehicle:null},'شخصیت ثبت‌شده در تصویر نهایی قابل مشاهده نیست');
 assert.match(hiddenRepair,/placeSceneActor را دوباره فراخوانی نکن/);
 assert.match(hiddenRepair,/صورت، کلاه و بالاتنهٔ آشپز باید در خروجی نهایی آشکار باشند/);
 assert.doesNotMatch(onlyHuman,/navi-vehicle-1/);
 const vehicle=vehicleEntityForPrompt('خودرو');
 const onlyVehicle=initialCanvasInstruction('خودرو',inventory,true,{human:null,vehicle});
 assert.doesNotMatch(onlyVehicle,/navi-human-1/);
 assert.equal(onlyVehicle.split('placeSceneVehicle("navi-vehicle-1")').length,2);
 const both=initialCanvasInstruction('مکانیک کنار خودرو',inventory,true,{human,vehicle},true);
 assert.match(both,/تلاش قبل به علت قرارداد لایه‌های آماده رد شد/);
 assert.match(initialCanvasInstruction('مکانیک کنار خودرو',inventory,true,{human,vehicle},'جانمایی‌نشده: navi-human-1 (انسان)'),/گزارش دقیق اعتبارسنجی: جانمایی‌نشده: navi-human-1/);
 assert.match(initialCanvasInstruction('مکانیک کنار خودرو',inventory,true,{human,vehicle},'جانمایی‌نشده: navi-human-1 (انسان)'),/برای هر شناسهٔ جانمایی‌نشده دقیقاً یک‌بار/);
 assert.equal(both.split('placeSceneActor("navi-human-1")').length,2);
 assert.equal(both.split('placeSceneVehicle("navi-vehicle-1")').length,2);
 assert.equal(humanActorForPrompt('آموزش پخت بامیه'),null,'a cooking topic alone must not invent a chef');
 const noActorRetry=initialCanvasInstruction('آموزش پخت بامیه','',true,{human:null,vehicle:null},'خروجی Canvas تقریباً خالی یا فقط پس‌زمینه است؛ سوژه اصلی باید بزرگ باشد.');
 assert.match(noActorRetry,/تلاش قبلی تصویر از اعتبارسنجی بصری عبور نکرد/);
 assert.match(noActorRetry,/سوژهٔ اصلی همین درخواست بازطراحی کن/);
 assert.match(noActorRetry,/هیچ انسان، آشپز، حیوان یا وسیله نامرتبطی اضافه نکن/);
 assert.match(noActorRetry,/اگر ثبت نشده، تابع جانمایی آن را فراخوانی نکن/);
 assert.doesNotMatch(noActorRetry,/placeSceneActor\("navi-human-1"\)/);
 assert.match(main,/sparseImageFailure/);
 assert.match(main,/if\(attempt===0&&\(placementFailure\|\|sparseImageFailure\|\|hiddenActorFailure\|\|syntaxFailure\|\|colorFailure\)\)/);
 assert.doesNotMatch(main,/allowSparse\s*:\s*true/);
 const noAnalysis=initialCanvasInstruction('تعویض لاستیک دوچرخه','',true,{human:null,vehicle:null});
 assert.match(noAnalysis,/موجودی و چیدمان لازم را خودت مستقیماً از شرح همین مرحله تعیین و رسم کن/);
 assert.doesNotMatch(noAnalysis,/تحلیل مصوب/);
});
test('topic mode never auto-places a human; standalone trusted fallback stays scoped',()=>{
 assert.match(main,/autoPlaceMissingHumans:!topicOnly&&shotMode&&attempt===1/);
 assert.match(sandbox,/if\(event\.data\.autoPlaceMissingHumans===true\)\{for\(const \[id,spec\] of approvedActors\.entries\(\)\)\{if\(spec\.human&&!placed\.has\(id\)\)placeSceneActor\(id\);\}\}/);
 assert.match(sandbox,/autoPlaceMissingHumans:event\.data\.autoPlaceMissingHumans/);
 assert.match(sandbox,/autoPlaceMissingHumans:renderOptions\.autoPlaceMissingHumans===true/);
});
test('bicycle is never registered as a generic car or vehicle rig',()=>{
 const start=html.indexOf('function vehicleEntityForPrompt('),end=html.indexOf('function motionRegionsForPrompt(',start);
 const detector=new Function(html.slice(start,end)+';return vehicleEntityForPrompt;')();
 assert.equal(detector('دوچرخه کامل، تعویض لاستیک پنچر و وسیله نقلیه'),null);
 assert.equal(detector('bicycle wheel and vehicle repair'),null);
 assert.ok(detector('ماشین سواری در جاده'));
});
test('embedded topic video ignores actor eligibility and inherited identity; standalone detector is retained',()=>{
 assert.match(main,/const actorSource=typeof options\.actorPrompt==='string'\?options\.actorPrompt:rawSubject/);
 assert.match(main,/const subject=shotMode&&actorSource\.trim\(\)/);
 assert.match(main,/const detected=topicOnly\?null:humanActorForPrompt\(actorSource\),identity=topicOnly\?null:options\.humanIdentity/);
 assert.match(main,/const human=identity\?\.id&&identity\.actor\?\{\.\.\.identity\}:detected/);
 assert.match(main,/if\(topicOnly\)renderOptions\.humanEntities=\[\];else if\(human\)renderOptions\.humanEntities=\[human\]/);
});
test('topic planning, drawing, and motion prohibit human figures while preserving the subject',async()=>{
 const calls=[],inventory='موضوع و سوژه اصلی: اجاق و ماهیتابه؛ آشپز پشت اجاق و تخم‌مرغ روی سطح کار قرار دارد.';
 const lab=api(async(url,options)=>{calls.push(JSON.parse(options.body));return {ok:true,status:200,json:async()=>({success:true,reply:inventory})}});
 await lab.requestSceneInventory(sample,'fixture',true,true);
 const prompt=initialCanvasInstruction(sample,inventory,false,{human:humanActorForPrompt(sample),vehicle:null},'',true);
 const motion=lab.motionInstruction(sample,{topicOnly:true});
 for(const message of [calls[0].message,prompt,motion]){
  assert.match(message,/قانون قطعی بخش موضوعی ویدئو/);
  assert.match(message,/هیچ انسان، شخصیت انسانی، چهره، بدن، دست، بازو یا سایهٔ انسانی رسم یا اضافه نکن/);
  assert.match(message,/ماهیتابه/);
  assert.doesNotMatch(message,/placeSceneActor\("navi-human-1"\)/);
 }
 assert.doesNotMatch(prompt,/سر و بالاتنه آشپز بالای اجاق پیدا باشند/);
 assert.doesNotMatch(motion,/دست آشپز به تخم‌مرغ خام/);
 const car=initialCanvasInstruction('مکانیک در حال تعمیر خودرو','',true,null,'',true);
 assert.match(car,/placeSceneVehicle\("navi-vehicle-1"\)/);
 assert.doesNotMatch(car,/مکانیک کنار خودرو و رو به محل کار بایستد/);
});
test('motion syntax repair is explicit and preserves the locked frame contract',()=>{
 const prompt=api().motionInstruction(sample,{shotMode:true,seconds:4,syntaxError:"Unexpected token '-'"}); 
 assert.match(prompt,/کد JavaScript حرکت قبلی در parser رد شد/);
 assert.match(prompt,/Unexpected token/);
 assert.match(prompt,/همان کنش را با JavaScript خام و نحوی کاملاً معتبر بازنویسی کن/);
 assert.match(main,/base\.shotOptions\.syntaxError=failure/);
});
test('invalid generated JavaScript receives one syntax-specific repair attempt',()=>{
 const prompt=api().retryPlacementInstruction("Unexpected token '-'");
 assert.match(prompt,/کد JavaScript مرحله قبل به علت خطای نحوی اجرا نشد/);
 assert.match(prompt,/نام ویژگی‌های دارای خط تیره را در صورت نیاز داخل کوتیشن بنویس/);
 assert.match(main,/const syntaxFailure=/);
 assert.match(main,/placementFailure\|\|sparseImageFailure\|\|hiddenActorFailure\|\|syntaxFailure/);
 assert.match(main,/if\(sparseImageFailure\|\|hiddenActorFailure\|\|syntaxFailure\|\|colorFailure\)placementError=failure/);
});
test('tutorial timeline parser removes a duplicated transition column without corrupting the visual description',()=>{
 const {validateDirectTimeline}=api();
 const raw=[
  '5 | 2 | برش | برش | نمای نزدیک ابزار و چرخ دوچرخه روی میز کار | ابزار را آماده کنید. بررسی کنید آچار مناسب باشد. | click',
  '5 | 2 | ادامه | ادامه | نمای نزدیک آچار که مهره محور چرخ را باز می‌کند | مهره را شل کنید. این کار چرخ را آزاد می‌کند. | impact',
  '5 | 2 | برش | برش | نمای نزدیک چرخ نصب‌شده و لاستیک سالم | در پایان چرخ را بررسی کنید. دوچرخه آماده حرکت است. | chime'
 ].join('\n');
 const result=validateDirectTimeline(raw,{includeText:true,includeSound:true,brief:'آموزش تعمیر دوچرخه'});
 assert.equal(result.shots.length,3);
 assert.match(result.shots[0].description,/نمای نزدیک ابزار/);
 assert.match(result.shots[1].description,/آچار که مهره/);
 assert.match(result.shots[2].caption,/دوچرخه آماده حرکت است/);
});
test('timeline retry explicitly repairs missing rows without inventing a fixed scene count',async()=>{
 const good='6 | 3 | برش | آشپز روغن را در ماهیتابه گرم می‌کند و سپس تخم‌مرغ را آماده می‌کند | روغن را گرم کنید.';
 const calls=[];const lab=api(async(url,options)=>{calls.push(JSON.parse(options.body));return {ok:true,status:200,json:async()=>({success:true,reply:calls.length===1?'روایت ناقص':good})}});
 const result=await lab.requestDirectTimeline(sample,{photoCount:0,includeText:true,includeSound:false},'fixture-session');
 assert.equal(result.shots.length,1);assert.equal(calls.length,2);
 assert.match(calls[1].message,/حداقل 1 ردیف مستقل و کامل/);
 assert.match(calls[1].message,/اگر عکس ورودی وجود ندارد، حداقل یک مرحلهٔ واقعی از شروع تا نتیجه بس است/);
 assert.match(calls[1].message,/هر مرحله را در یک سطر مستقل با پنج فیلد کامل بنویس/);
 assert.ok(!JSON.stringify(calls).includes('fixture-session'));
});
test('instructions specify one still frame with all initial inventory and cook depth',()=>{
 assert.ok(initialFrameExample(sample));
 const inventory='فهرست کامل اقلام ضروری: اجاق، ماهیتابه، تخم‌مرغ خام، روغن';
 const prompt=initialCanvasInstruction(sample,inventory);
 assert.ok(prompt.includes(inventory));assert.ok(prompt.includes('تحلیل مصوب موجودی و چیدمان NAVI را دقیقاً اجرا کن'));assert.ok(prompt.includes('قلم نامرتبط اضافه نکن'));
 for(const phrase of ['آشپز پشت اجاق','اجاق گاز','ماهیتابه','تخم‌مرغ','روغن','پیش‌زمینه','فقط تصویر آغازین','JavaScript خام','بدون JSON','محصول نهایی یا حرکت نساز'])assert.ok(prompt.includes(phrase),phrase);
 for(const phrase of ['کاملاً خالی از تخم‌مرغ و نیمرو','فقط روغن','تخم‌مرغ خام را کنار آن روی سطح کار','زرده، سفیده، نیمروی پخته'])assert.ok(prompt.includes(phrase),phrase);
 assert.ok(initialFrameExample('یک آشپز در حال درست کردن نیمرو است.'));
 assert.equal(initialFrameExample('باغبان نهال می‌کارد'),false);
 assert.ok(!initialCanvasInstruction('باغبان نهال می‌کارد').includes('آشپز'));
});

test('human prompts receive a fresh Character & Whiteboard identity; non-human prompts do not',()=>{
 const chef=humanActorForPrompt('آشپز در حال درست کردن نیمرو');
 const gardener=humanActorForPrompt('یک باغبان نهال می‌کارد');
 assert.equal(chef.id,'navi-human-1');assert.equal(gardener.id,'navi-human-1');
 assert.equal(chef.actor.hatStyle,'chef');assert.equal(gardener.actor.label,'باغبان');
 assert.ok(chef.actor.eyeStyle&&chef.actor.faceShape&&chef.actor.hairStyle);
 assert.ok(gardener.box.width>0&&gardener.box.height>0);
 assert.equal(humanActorForPrompt('یک منظره کوهستانی بدون انسان'),null);
 const old=Math.random;Math.random=()=>.1;
 try{const a=humanActorForPrompt('شخصی در حال قدم زدن');const b=humanActorForPrompt('شخصی در حال قدم زدن');assert.notDeepEqual(a.actor,b.actor);assert.notEqual(a.actor.hairColor,b.actor.hairColor);}
 finally{Math.random=old;}
});
test('vehicle requests use a single coherent dedicated vehicle layer',()=>{
 const vehicle=vehicleEntityForPrompt('مکانیک در حال تعمیر خودرو');
 assert.equal(vehicle.id,'navi-vehicle-1');
 assert.deepEqual(vehicle.bounds,{x:70,y:470,width:700,height:380});
 const prompt=initialCanvasInstruction('مکانیک در حال تعمیر خودرو','موجودی: خودرو و مکانیک');
 for(const phrase of ['placeSceneVehicle("navi-vehicle-1")','بدنه، سقف، شیشه‌ها، چرخ‌ها','شیء منسجم'])assert.ok(prompt.includes(phrase),phrase);
 assert.match(sandbox,/renderSemanticVehicle/);
 assert.match(sandbox,/kind.{0,12}vehicle/);
 assert.match(sandbox,/vehicleEntities/);
});
test('mechanic character has a stable side-facing placement and semantic arm-only motion zones',()=>{
 const mechanic=humanActorForPrompt('مکانیک در حال تعمیر خودرو');
 assert.equal(mechanic.actor.profile,'left');
 assert.ok(mechanic.box.x>=650&&mechanic.box.width<=300);
 const regions=motionRegionsForPrompt('مکانیک در حال تعمیر خودرو',mechanic);
 assert.ok(regions.length>=3);
 assert.ok(regions.every(poly=>poly.length>=3&&poly.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))));
 assert.ok(regions.every(poly=>Math.min(...poly.map(p=>p.y))>=400),'face/head area must remain outside the motion overlay');
});
test('human scene instruction delegates face and body to the shared character engine',()=>{
 const prompt=initialCanvasInstruction('آشپز در حال درست کردن نیمرو');
 for(const phrase of ['Character & Whiteboard','چشم‌های جفت','placeSceneActor("navi-human-1")','خودت حتی یک خط از بدن یا صورت انسان را نکش'])assert.ok(prompt.includes(phrase),phrase);
});

test('raw JavaScript and fenced JavaScript accepted without JSON extraction',()=>{
 assert.equal(validateDirectCanvasCode(raw),raw);
 assert.equal(validateDirectCanvasCode('\uFEFF  '+'```javascript\n'+raw+'\n```'),raw);
 assert.equal(validateDirectCanvasCode('const c=canvas.getContext("2d");c.fillRect(0,0,100,100);'),'const c=canvas.getContext("2d");c.fillRect(0,0,100,100);');
});
test('safe Canvas preflight ignores comments and quoted copy but rejects executable forbidden APIs',()=>{
 const harmless=raw+`
// Image and URL are explanatory words, not API calls
const label="Image and Blob are labels";
const note='URL is only a word';`;
 assert.equal(validateDirectCanvasCode(harmless),harmless);
 assert.equal(validateDirectCanvasCode(raw+' const markup="<svg>";'),raw+' const markup="<svg>";');
 assert.throws(()=>validateDirectCanvasCode(raw+' /* harmless note */ new Image()'));
 assert.throws(()=>validateDirectCanvasCode(raw+' const worker=new Worker("x");'));
 assert.throws(()=>validateDirectCanvasCode(raw+' const note=`safe ${new Worker("x")}`;'));
});
test('reject structured replies, empty/oversize text, HTML and disallowed API',()=>{
 for(const bad of [{code:raw},'', ' '.repeat(5),raw+' '.repeat(10)+'x'.repeat(28000),JSON.stringify({code:raw}),JSON.stringify(raw),'<script>'+raw+'</script>',raw+';fetch("https://example.invalid")',raw+';document.body.remove()',raw+';globalThis.localStorage',raw+';ctx.constructor',raw+';postMessage("x")',raw+';import("x")',raw+';new Worker("x")'])assert.throws(()=>validateDirectCanvasCode(bad),undefined,String(bad).slice(0,80));
});
test('single request uses existing canvas-code route; no maps or token in model input',async()=>{
 const calls=[];const {requestDirectCode}=api(async (url,options)=>{calls.push({url,options});return {ok:true,status:200,json:async()=>({success:true,reply:raw})}});
 const inventory='فهرست کامل اقلام ضروری: اجاق، ماهیتابه، تخم‌مرغ خام، روغن';
 assert.equal(await requestDirectCode(sample,'fixture-secret',inventory),raw);
 assert.equal(calls.length,1);
 const {url,options}=calls[0];assert.equal(url,'https://nava-music-api.honrrpower.workers.dev/navi-chat');assert.equal(options.headers.Authorization,'Bearer fixture-secret');
 assert.ok(!options.body.includes('fixture-secret'));
 const b=JSON.parse(options.body);assert.deepEqual(Object.keys(b).sort(),['message','page','canvasCode','canvasLayer','isolatedContext','history','saveToMemory'].sort());
 assert.equal(b.page,'graphicDesignPage');assert.equal(b.canvasCode,true);assert.equal(b.canvasLayer,false);assert.equal(b.isolatedContext,true);assert.deepEqual(b.history,[]);assert.equal(b.saveToMemory,false);assert.ok(b.message.includes(sample));assert.ok(b.message.includes(inventory));
});
test('server/schema/authorization errors surface without retry',async()=>{
 let count=0;const {requestDirectCode}=api(async()=>{count++;return {ok:true,status:200,json:async()=>({success:true,reply:'{"schema":"nava.visual.scene-plan.v1"}'})}});
 await assert.rejects(requestDirectCode(sample,'fixture'),/کد مستقیم/);assert.equal(count,1);
 const denied=api(async()=>({ok:false,status:401,json:async()=>({success:false})}));
 await assert.rejects(denied.requestDirectCode(sample,'fixture'),/نشست ورود/);
});
test('generated code is passed only to original isolated sandbox and rendered as text',()=>{
 assert.match(main,/renderOptions\.vehicleEntities=\[vehicle\]/);
 assert.match(main,/NavaCanvasCodeSandbox\.render\(code,candidate,\{\.\.\.renderOptions,autoPlaceMissingHumans:!topicOnly&&shotMode&&attempt===1\}\)/);
 assert.match(main,/codeView\.textContent=code/);
 assert.doesNotMatch(main,/\b(?:eval|new Function)\s*\(|\.innerHTML\s*=|\.srcdoc\s*=/);
 assert.match(main,/catch\(error\)\{clearResult\(\)/);
 assert.match(sandbox,/frame\.setAttribute\('sandbox','allow-scripts'\)/);
 assert.match(sandbox,/ctxProxy=new Proxy/);
 assert.match(sandbox,/kind:"character"/);
 assert.match(sandbox,/for\(const layer of layerStack\)finalCtx\.drawImage/);
 assert.match(sandbox,/connect-src 'none'/);
 assert.match(sandbox,/self\.fetch=undefined/);
 assert.match(sandbox,/worker\.terminate\(\)/);
 assert.match(sandbox,/event\.source!==frame\.contentWindow/);
});

test('planting motion is a staged physical process with a fixed garden and upright sapling',()=>{
 const prompt='یک باغبان نهال کوچکی را در باغچه می‌کارد و به آن آب می‌دهد.';
 assert.ok(plantingExample(prompt));
 assert.ok(!plantingExample(sample));
 const instruction=api().motionInstruction(prompt);
 for(const phrase of ['0.16','0.34','0.54','0.72','گودال کاشت','ریشه پایین و ساقه رو به بالا','خاک اطراف ریشه','جریان پیوسته','فقط آبپاش، دست و جریان آب حرکت کنند','باغچه و دوربین ثابت بمانند'])assert.ok(instruction.includes(phrase),phrase);
 assert.ok(instruction.length<11900);
});
test('motion uses one direct code request, complete source if it fits 1097 limit',async()=>{
 const motion='ctx.fillRect(progress*100,10,20,20);',calls=[];
 const {requestMotionCode}=api(async(url,options)=>{calls.push(JSON.parse(options.body));return {ok:true,status:200,json:async()=>({success:true,reply:motion})}});
 assert.equal(await requestMotionCode({prompt:sample,code:raw,canvas:{toDataURL(){throw Error('text route must not use vision')}}},'session-secret'),motion);
 assert.equal(calls.length,1);const b=calls[0];
 assert.equal(b.canvasCode,true);assert.equal(b.canvasLayer,false);assert.equal(b.page,'graphicDesignPage');
 assert.ok(b.isolatedContext&&!b.saveToMemory&&!b.image&&!b.graphicDesignPlan);assert.ok(b.message.length<=11900&&b.message.includes(raw));
 for(const phrase of ['progress','reference','تخم‌مرغ','ماهیتابه','ظرف روغن','لایه شفاف Motion','ناحیه‌های معنایی','بدون']){if(phrase==='بدون')continue;assert.ok(b.message.includes(phrase),phrase)}
 for(const phrase of ['0.18','0.38','0.60','0.76','فقط روغن','ابتدا سفیده و سپس زرده','نیمروی کامل فقط در انتهای توالی'])assert.ok(b.message.includes(phrase),phrase);
 assert.ok(!JSON.stringify(b).includes('session-secret'));
});
test('long or imported reference uses real image attachment, never truncated code',()=>{
 const {motionPayload}=api();
 const image={mimeType:'image/jpeg',data:'AA=='};
 for(const source of ['',raw.repeat(400)]){
  let called=0;const b=motionPayload(sample,source,()=>{called++;return image});
  assert.equal(called,1);assert.deepEqual(b.image,image);assert.ok(b.message.length<=11900);
  assert.ok(!b.message.includes(raw));assert.equal(b.canvasCode,true);assert.equal(b.canvasLayer,false);
 }
});
test('motion response cannot be JSON, disallowed code or code without progress',async()=>{
 for(const reply of ['{"scene":"motion"}','ctx.fillRect(0,0,100,100);','ctx.fillRect(progress*100,0,100,100);fetch("https://example.invalid")']){
  let calls=0;const {requestMotionCode}=api(async()=>{calls++;return {ok:true,status:200,json:async()=>({success:true,reply})}});
  await assert.rejects(requestMotionCode({prompt:sample,code:raw},'fixture'));assert.equal(calls,1);
 }
});
test('original base remains locked when motion fails; no host eval and worker is opaque',()=>{
 new Function(motionSandbox);
 assert.match(main,/Object\.freeze\(\{canvas:candidate,prompt,code,motionRegions:motionRegionsForPrompt/);
 assert.match(main,/NavaFirstFrameMotion\.render\(code,locked\.canvas/);
 assert.match(main,/clearMotion\(\);setMotionStatus\(error/);
 assert.match(motionSandbox,/frame\.setAttribute\('sandbox','allow-scripts'\)/);
 assert.match(motionSandbox,/connect-src \\'none\\'/);
 assert.match(motionSandbox,/event\.source!==frame\.contentWindow/);
 assert.match(motionSandbox,/frameCtx\.drawImage\(source,0,0\)/);
 assert.match(motionSandbox,/motionRegions/);
 assert.match(motionSandbox,/ctx\.clip\(\)/);
 assert.doesNotMatch(motionSandbox,/protectedDifference|MAX_PROTECTED_CHANGE|ناحیهٔ قفل‌شدهٔ سر و صورت/);
 assert.match(motionSandbox,/delta\.changed>MAX_CHANGE/);
 assert.match(motionSandbox,/MAX_SEMANTIC_CHANGE/);
 assert.match(motionSandbox,/transitions<4/);
 assert.match(motionSandbox,/worker\.terminate\(\)/);
 const host=motionSandbox.slice(motionSandbox.indexOf('async function render('));
 assert.doesNotMatch(host,/new Function\s*\(|\beval\s*\(/);
});
test('motion worker startup safely shadows getter-only network/storage capabilities',()=>{
 const workerFn=motionSandbox.slice(motionSandbox.indexOf('function motionWorker()'),motionSandbox.indexOf('function frameBootstrap('));
 const proto={};
 for(const name of ['indexedDB','caches'])Object.defineProperty(proto,name,{get(){throw Error('opaque origin must not access storage')}});
 const self=Object.assign(Object.create(proto),{postMessage(){},fetch(){},XMLHttpRequest(){}});
 require('node:vm').runInNewContext(workerFn+';motionWorker();',{self});
 for(const name of ['fetch','indexedDB','caches','XMLHttpRequest','Worker'])assert.equal(self[name],undefined,name);
 assert.equal(typeof self.onmessage,'function');
});
