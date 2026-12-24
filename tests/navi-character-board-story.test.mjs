import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html=readFileSync(new URL('../navi-character-board-lab.html',import.meta.url),'utf8');
const stageSource=readFileSync(new URL('../navi-character-stage.js',import.meta.url),'utf8');
const sandboxSource=readFileSync(new URL('../canvas-code-sandbox.js',import.meta.url),'utf8');
const inline=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match=>match[1]);
const script=inline.at(-1);

test('Character and Whiteboard story controls are wired and the page script parses',()=>{
  assert.ok(script);
  assert.doesNotThrow(()=>new Function(script));
  for(const id of ['storySceneName','storySceneDuration','storySceneList','storySceneStatus'])assert.ok(html.includes('id="'+id+'"'));
  for(const fn of ['saveStoryScene','showStoryScene','playStoryScenes','stopStoryPlayback','clearStoryScenes'])assert.ok(script.includes('function '+fn+'('));
});

test('each saved story beat preserves the full cast, background, and whiteboard state',()=>{
  for(const token of [
    "schema:'nava.character.story-scene.v1'",
    'stage:stageSnapshot',
    'scene:state.scene',
    'customBackground',
    'boardVisible:boardInteraction.visible',
    'boardText:state.boardText',
    'characterStage.snapshot()',
    'characterStage.restore(snapshot.stage)',
    'background.src=environment.customBackground',
    "setScenePreset(environment.scene||'studio')"
  ])assert.ok(script.includes(token),'missing story continuity field: '+token);
});

test('stage renderer accepts a composition scale and applies it to every actor without mutating snapshots',()=>{
  const drawStart=stageSource.indexOf('function draw(t,dt,compositionScale=1)');
  assert.ok(drawStart>=0,'stage draw must accept a shared composition scale');
  const drawEnd=stageSource.indexOf('// Return detached state',drawStart);
  const drawBlock=stageSource.slice(drawStart,drawEnd);
  assert.ok(drawBlock.includes('scale:source.scale*factor'));
  assert.ok(drawBlock.includes('source.x=original'));
  assert.ok(html.includes('function getSceneCompositionScale()'));
  assert.ok(html.includes('drawVehicleFleet(t,1)'));
  assert.ok(html.includes('characterStage.draw(t, dt, composition.human)'));
  assert.ok(!html.includes('Math.sqrt(2/Math.max(2,total))'),'the shared crowd multiplier must not shrink vehicles');
  assert.ok(html.includes('const humanBase=vehicleCount>0?.38:1'));
});

test('story playback restores scenes in order, then silences the final speaker',()=>{
  assert.ok(script.includes('storyPlaybackIndex=0'));
  assert.ok(script.includes('const index=storyPlaybackIndex++'));
  assert.ok(script.includes('setTimeout(advance,storyScenes[index].duration*1000)'));
  assert.ok(script.includes('clearTimeout(storyPlaybackTimer)'));
  assert.ok(script.includes('function silenceStoryActors()'));
  assert.ok(script.includes('characterStage.update(actor.id,{talking:false,speaking:false})'));
  const playback=script.slice(script.indexOf('function playStoryScenes('),script.indexOf('function clearStoryScenes('));
  assert.ok(playback.includes('storyPlaybackIndex>=storyScenes.length'));
  assert.ok(playback.includes('silenceStoryActors()'));
  assert.ok(playback.includes('پخش داستان به پایان رسید؛ شخصیت‌ها متوقف شدند.'));
  assert.ok(script.includes('storyScenes.splice(0,storyScenes.length)'));
});

test('automatic story normalizes optional identity fields instead of rejecting NAVI aliases',()=>{
  assert.ok(script.includes('const normalizeChoice='));
  assert.ok(script.includes("'bun'"));
  assert.ok(script.includes("'sunglasses'"));
  assert.ok(script.includes('const value=Number(spec[key])'));
  assert.ok(!script.includes("!['short','curly','spiky','long','receding','bald'].includes(spec.hairStyle)"));
});

test('isolated Canvas sandbox exposes a safe floorGrid helper to generated environment code',()=>{
  assert.ok(sandboxSource.includes('const floorGrid=(...args)=>'));
  assert.ok(sandboxSource.includes('"floorGrid"'));
  assert.ok(sandboxSource.includes(',floorGrid);'));
});

test('automatic story preserves NAVI-specific character identities instead of reusing a fixed cast',()=>{
  for(const key of ['faceShape','noseStyle','browStyle','mouthStyle','height','weight','hairStyle','hairColor','skinColor','eyeStyle','facialHair'])assert.ok(script.includes(key),'auto story must preserve '+key);
  assert.ok(script.includes('شباهت ظاهری ممنوع است'));
  assert.ok(script.includes('const fallback={gender:\'androgynous\''));
  assert.ok(script.includes('const seedText=[prompt,actor.label,actor.role||\'\',index].join(\'|\')'));
  assert.ok(script.includes('if(!isAnimal)'));
  assert.ok(!script.includes('const identityDefaults='));
  assert.ok(!script.includes('Object.assign(spec,candidate)'));
  for(const key of ['faceShape','hairStyle','noseStyle','hairColor','skinColor','facialHair'])assert.ok(stageSource.includes(key),'Canvas renderer must support '+key);
  assert.ok(stageSource.includes('const talking=!!a.talking||!!a.speaking'));
});


test('saving a story scene reads the actor count from the nested stage snapshot',()=>{
  const saveStart=script.indexOf('function saveStoryScene(');
  const saveEnd=script.indexOf('function showStoryScene(',saveStart);
  assert.ok(saveStart>=0&&saveEnd>saveStart,'saveStoryScene must exist');
  const saveBody=script.slice(saveStart,saveEnd);
  assert.ok(saveBody.includes('snapshot.stage.actors.length'),'success status must use the saved stage actors');
  assert.ok(!saveBody.includes('snapshot.actors.length'),'story-scene wrapper has no top-level actors array');
});


test('NAVI automatically creates validated multi-scene plans for the existing cast',()=>{
  for(const id of ['storyPromptInput','generateStoryWithNavi'])assert.ok(html.includes('id="'+id+'"'));
  for(const token of [
    'function generateStoryWithNavi(',
    'function parseNaviStoryPlan(',
    'nava.character.story-plan.v1',
    "characterStage.applyScene({schema:'nava.character.scene.v1'",
    'characterStage.restore(base)',
    'storyScenes.splice(0,storyScenes.length,...generated)',
    "isolatedContext:true,history:[],saveToMemory:false",
    'scene.actors.length!==base.actors.length'
  ])assert.ok(script.includes(token),'missing automatic story contract: '+token);
});


test('NAVI story JSON parser accepts fenced JSON and ignores braces inside strings',()=>{
  const start=script.indexOf('function parseNaviStoryPlan(');
  const end=script.indexOf('async function generateStoryWithNavi(',start);
  assert.ok(start>=0&&end>start,'story parser must exist');
  const parsePlan=new Function(script.slice(start,end)+';return parseNaviStoryPlan;')();
  const plan={schema:'nava.character.story-plan.v1',note:'a {brace} inside a string',scenes:[]};
  const fence=String.fromCharCode(96).repeat(3),newline=String.fromCharCode(10);
  assert.deepEqual(parsePlan(fence+'json'+newline+JSON.stringify(plan)+newline+fence),plan);
  assert.throws(()=>parsePlan('not JSON'));
});


test('Character Lab presents a guided two-step workspace and collapses advanced controls',()=>{
  const actor=html.indexOf('<div class="panel actor-workspace"'),story=html.indexOf('<div class="panel story-workspace"');
  assert.ok(actor>=0&&story>actor,'character setup must precede story creation');
  for(const token of ['<details class="secondary-tools">','<details class="subtools">','<details class="subtools manual-story-tools">','تخته، فرمان و صدا','میانبرها، ظاهر و محیط صحنه','تنظیمات دقیق چهره، پوشش و اندام','افزودن و تنظیم حیوانات','ویرایش دستی و مدیریت صحنه‌ها'])assert.ok(html.includes(token),'missing progressive disclosure section: '+token);
  assert.match(html,/\.app > \.stage\s*\{[^}]*order:\s*-1/,'preview must be presented before controls on small screens');
  assert.ok(html.includes('ساخت داستان'),'primary action should use simple language');
  assert.ok(html.includes('onclick="playStoryScenes()"'),'one-click story playback must remain visible');
  assert.equal((html.match(/<details\b/g)||[]).length,(html.match(/<\/details>/g)||[]).length,'all collapsible groups must be properly closed');
});


test('Character Lab exposes separate automatic and manual creation modes',()=>{
  assert.ok(html.includes('id="autoBuildModeButton"'));
  assert.ok(html.includes('id="manualBuildModeButton"'));
  assert.ok(html.includes('class="app mode-auto"'));
  assert.ok(script.includes("function setCharacterBuildMode(mode)"));
  assert.ok(script.includes("function generateFullStoryWithNavi()"));
  assert.ok(html.includes('onclick="generateFullStoryWithNavi()"'));
  assert.ok(html.includes('نیازی به افزودن قبلی شخصیت یا انتخاب محیط نیست'));
});

test('full automatic story plan defines cast, environment, dialogue, board text and per-scene motion',()=>{
  for(const token of [
    'nava.character.auto-story.v1',
    'allowedTypes=',
    'allowedEnvironments=',
    'characterStage.add(spec.type)',
    'characterStage.update(id,patch)',
    'scene.dialogue',
    'scene.boardText',
    'characterStage.applyScene({schema:\'nava.character.scene.v1\',actors:deltas})',
    'storyScenes.splice(0,storyScenes.length,...generated)',
  ])assert.ok(script.includes(token),'missing full-auto story behavior: '+token);
  assert.ok(html.includes('<option value="mountain">کوهستان</option>'));
  assert.ok(script.includes("if(kind==='mountain')"));
});

test('automatic story plan parser rejects a wrong schema and accepts a valid one',()=>{
  const start=script.indexOf('function parseNaviStoryPlan(');
  const end=script.indexOf('async function generateFullStoryWithNavi(',start);
  assert.ok(start>=0&&end>start);
  const parser=new Function(script.slice(start,end)+';return parseNaviAutoStoryPlan;')();
  const valid={schema:'nava.character.auto-story.v1',actors:[],scenes:[]};
  assert.deepEqual(parser(JSON.stringify(valid)),valid);
  assert.throws(()=>parser(JSON.stringify({schema:'wrong',scenes:[]})));
});

test('story playback restores the dialogue and progressively writes scene board text',()=>{
  assert.ok(script.includes("speechInput.value=scene.dialogue"));
  assert.ok(script.includes("state.writeProgress=state.boardText?0:1"));
  assert.ok(script.includes("state.isWriting=!!state.boardText"));
  assert.ok(script.includes("dialogue.textContent=scene.dialogue"));
});

test('starting a replacement story cancels the previous timeline before awaiting NAVI',()=>{
  const fullStart=script.indexOf('async function generateFullStoryWithNavi(');
  const manualStart=script.indexOf('async function generateStoryWithNavi(');
  const fullBody=script.slice(fullStart,manualStart);
  const manualEnd=script.indexOf('function saveStoryScene(',manualStart);
  const manualBody=script.slice(manualStart,manualEnd);
  assert.ok(fullBody.indexOf('stopStoryPlayback(false);storyPlaybackIndex=0;')<fullBody.indexOf('await fetch(API'), 'full auto generation must cancel old playback before the request');
  assert.ok(manualBody.indexOf('stopStoryPlayback(false);storyPlaybackIndex=0;')<manualBody.indexOf('await fetch(API'), 'manual director generation must cancel old playback before the request');
});

test('a successful full-auto replacement resets stale dialogue and replaces the complete timeline',()=>{
  const start=script.indexOf('async function generateFullStoryWithNavi(');
  const end=script.indexOf('async function generateStoryWithNavi(',start);
  const body=script.slice(start,end);
  assert.ok(body.includes('storyScenes.splice(0,storyScenes.length,...generated)'));
  assert.ok(body.includes('storyPlaybackIndex=0'));
  assert.ok(body.includes("firstDialogue.value=generated[0]?.dialogue||''"));
  assert.ok(body.includes('داستان قبلی با موفقیت جایگزین شد'));
});

test('vehicle prompts produce a dynamic, per-instance fleet instead of a fixed two-car drawing',()=>{
  const start=script.indexOf('function promptRequestsVehicle(');
  const end=script.indexOf('function promptVehicleCount(',start);
  assert.ok(start>=0&&end>start,'semantic vehicle parser must exist');
  const parser=new Function(script.slice(start,end)+';return parseVehicleSpecs;')();
  const five=parser('۵ ماشین مسابقه می‌دهند');
  assert.equal(five.count,5);
  assert.equal(five.race,true);
  assert.equal(five.vehicles.length,5);
  assert.equal(new Set(five.vehicles.map(v=>v.color)).size,5,'default fleet colors must be distinct');
  assert.ok(five.vehicles.every(v=>v.style==='sport'&&v.motion==='race'));
  const colored=parser('سه ماشین قرمز، آبی و سبز مسابقه می‌دهند');
  assert.equal(colored.count,3);
  assert.deepEqual(colored.vehicles.map(v=>v.color),['#e53935','#1976d2','#159b62']);
  const crash=parser('تصادف دو ماشین با هم');
  assert.equal(crash.count,2);
  assert.equal(crash.collision,true);
  assert.deepEqual(crash.vehicles.map(v=>v.facing),[1,-1]);
  assert.equal(parser('یک ماشین قرمز').count,1);
  assert.equal(parser('بدون ماشین').count,0);
  assert.equal(parser('ten cars racing').count,8,'fleet size is safely capped at eight');
  assert.ok(script.includes('function drawVehicleFleet(t=0,compositionScale=1)'));
  assert.ok(script.includes('specs.forEach((vehicle,index)=>'));
  assert.ok(script.includes('drawWorkshopCar(vehicle)'));
  assert.ok(!script.includes('function drawCollisionCars()'),'no fixed two-car renderer may remain');
  assert.ok(script.includes('vehicleVisible:false,vehicleCount:1,vehicleSpecs:[]'),'auto story props are baked into the NAVI-generated custom background, not redrawn as a generic car');
  assert.ok(script.includes('vehicleSpecs:Array.isArray(state.vehicleSpecs)'),'manual story snapshots must preserve vehicle specifications');
  assert.ok(script.includes('state.vehicleSpecs=Array.isArray(environment.vehicleSpecs)'),'story playback must restore the fleet');
});
test('automatic stories send requested vehicles and physical props to NAVI Canvas instead of substituting a coded sedan',()=>{
  assert.ok(script.includes('function promptNeedsCustomSceneProps(value)'));
  const start=script.indexOf('function promptNeedsCustomSceneProps(');
  const end=script.indexOf('function parseVehicleSpecs(',start);
  const detect=new Function(script.slice(start,end)+';return promptNeedsCustomSceneProps;')();
  assert.equal(detect('تراکتور و کشاورز'),true);
  assert.equal(detect('ماشین ها فقط یه ماشین'),true);
  assert.equal(detect('یک کشاورز در مزرعه'),false);
  const renderStart=script.indexOf('async function renderNaviEnvironment(');
  const renderEnd=script.indexOf('async function generateUserScene(',renderStart);
  const render=script.slice(renderStart,renderEnd);
  assert.ok(render.includes('تمام دارایی‌های فیزیکیِ غیرزنده‌ای'));
  assert.ok(render.includes('تراکتور نباید شبیه خودروی سواری شود'));
  assert.ok(render.includes('اگر اسم وسیله جمع آمده و عدد ندارد، دست‌کم دو نمونه رسم کن'));
  const autoStart=script.indexOf('const originalStage=characterStage.snapshot()');
  const autoEnd=script.indexOf('async function generateStoryWithNavi()',autoStart);
  const auto=script.slice(autoStart,autoEnd);
  assert.ok(auto.includes('if(hasRequestedSceneProps){'));
  assert.ok(auto.includes("plan.environment='custom'"));
  assert.ok(auto.includes("'درخواست اصلی کاربر: '+prompt"));
  assert.ok(auto.includes('state.vehicleVisible=false;state.vehicleCount=1;state.vehicleSpecs=[];'));
  assert.ok(auto.includes('vehicleVisible:false,vehicleCount:1,vehicleSpecs:[]'));
});

test('composition scaling keeps vehicles at their fleet size and normalizes people to vehicle scale',()=>{
  const start=html.indexOf('function getSceneCompositionScale(){');
  const end=html.indexOf('function drawVehicleFleet(',start);
  assert.ok(start>=0&&end>start,'composition scale function must exist');
  const scaleBody=html.slice(start,end);
  assert.ok(scaleBody.includes('const humanBase=vehicleCount>0?.38:1'),'a person beside vehicles must be rendered at a reduced human-to-car ratio');
  assert.ok(scaleBody.includes('const humanCrowdScale='),'only the cast count may reduce human scale');
  assert.ok(!scaleBody.includes('Math.sqrt(2/Math.max(2,total))'),'vehicle count must not shrink people and cars together');
  const fleetStart=html.indexOf('function drawVehicleFleet(');
  const sceneStart=html.indexOf('function drawScene(t)');
  const sceneEnd=html.indexOf('function getNavaToken()',sceneStart);
  const sceneBody=html.slice(sceneStart,sceneEnd);
  assert.ok(sceneBody.includes('drawVehicleFleet(t,1)'),'vehicle fleet must not receive the human crowd multiplier');
  assert.ok(html.includes('characterStage.draw(t, dt, composition.human)'));
});

test('full-auto cooking stories have a dedicated visible kitchen environment preset',()=>{
  assert.ok(script.includes("'kitchen'"),'kitchen must be an allowed auto-story environment');
  assert.ok(script.includes("if(kind==='kitchen')"),'kitchen must have its own Canvas renderer');
  assert.ok(script.includes('برای آشپزی kitchen، کشاورزی farm و کوهنوردی mountain را فقط وقتی انتخاب کن'),'NAVI must retain relevant preset guidance while allowing custom environments');
  assert.ok(html.includes('<option value="kitchen">آشپزخانه</option>'),'kitchen must also be manually selectable');
  const start=script.indexOf("if(kind==='kitchen')");
  const end=script.indexOf("if(kind==='clinic')",start);
  const kitchenRenderer=script.slice(start,end);
  for(const feature of ['Upper cabinets','Cooker hood','Sink and curved faucet','Stove and oven','Floor in front'])assert.ok(kitchenRenderer.includes(feature),'missing kitchen feature: '+feature);
});

test('full-auto stories can request a locally rendered custom environment outside the preset list',()=>{
  assert.ok(script.includes('async function renderNaviEnvironment(prompt, token)'));
  assert.ok(script.includes("plan.environment==='custom'"));
  assert.ok(script.includes("typeof plan.environmentPrompt!=='string'"));
  assert.ok(script.includes('customEnvironmentCanvas=await renderNaviEnvironment(plan.environmentPrompt,token)'));
  assert.ok(script.includes('customBackground:customEnvironmentData'));
  assert.ok(script.includes("state.scene='custom';state.sceneCanvas=customEnvironmentCanvas"));
  assert.ok(script.includes('background.src=environment.customBackground'));
  assert.ok(script.includes('اگر محیط در این فهرست نیست یا هیچ preset مناسبی نیست، environment را custom بگذار'));
  assert.ok(script.includes('فضای جلوی صحنه برای قرارگیری شخصیت‌ها خالی بماند'));
});

test('custom environment generation reuses the existing Canvas sandbox and excludes scene actors',()=>{
  const start=script.indexOf('async function renderNaviEnvironment(');
  const end=script.indexOf('async function generateUserScene(',start);
  assert.ok(start>=0&&end>start);
  const body=script.slice(start,end);
  assert.ok(body.includes('window.NavaCanvasCodeSandbox.render(code,scene)'));
  assert.ok(body.includes('هیچ انسان، حیوان، کاراکتر، تخته، نوشته یا لوگو نکش'));
  assert.ok(body.includes('isolatedContext:true,history:[],saveToMemory:false'));
  assert.ok(body.includes('scene.width=800;scene.height=600'));
});

test('custom story environments clear previous studio and legacy presenter pixels on every frame',()=>{
  const start=script.indexOf('function drawScene(t)');
  const end=script.indexOf('function getNavaToken()',start);
  assert.ok(start>=0&&end>start,'drawScene renderer must exist');
  const body=script.slice(start,end);
  assert.ok(body.includes('ctx.clearRect(0, 0, canvas.width, canvas.height)'),'each frame must clear old canvas pixels');
  assert.ok(body.includes("fallback.addColorStop(0, '#dbeafe')"),'transparent custom backgrounds need a clean neutral base');
  assert.ok(body.includes('ctx.drawImage(state.sceneCanvas, 0, 0, canvas.width, canvas.height)'));
  assert.ok(!body.includes('drawHuman('),'the background renderer must not bake the legacy demo presenter into custom environments');
});


test('custom auto-story environment prompt uses the same 1800-character limit as the renderer',()=>{
  const start=script.indexOf("if(plan.environment==='custom'&&typeof plan.environmentPrompt==='string')");
  const end=script.indexOf("let customEnvironmentCanvas=null",start);
  assert.ok(start>=0&&end>start,'custom environment prompt must be normalized before validation');
  const block=script.slice(start,end);
  assert.ok(block.includes(".slice(0,1800)"),'custom environment prompt must be capped at the renderer limit');
  assert.ok(block.includes('plan.environmentPrompt.length>1800'),'validation must match renderNaviEnvironment 1800-character limit');
  assert.ok(!block.includes('length>700'),'stale 700-character limit must not reject the 1800-character custom scene brief');
  assert.ok(script.includes("description.length>1800"),'the renderer must retain the same maximum');
});

test('automatic story geometrically anchors wheelbarrow pushers behind the handles',()=>{
  assert.ok(script.includes("const wheelbarrowRequested=/فرغون"));
  assert.ok(script.includes("primaryHuman.x=260;primaryHuman.y=500;primaryHuman.profile='right';primaryHuman.scale=1.65"));
  assert.ok(script.includes("patch.armTargets={left:{x:340,y:390},right:{x:355,y:400}}"));
  assert.ok(script.includes("state.autoStoryProp=wheelbarrowRequested?'wheelbarrow'"));
  assert.ok(script.includes("environment.autoStoryProp"));
  assert.ok(script.includes("function drawAutoStoryProp(layer='rear')"));
  assert.ok(script.includes("ctx.arc(585,480,31"));
  assert.ok(script.includes("ctx.moveTo(405,410);ctx.lineTo(340,390)"));
  assert.ok(script.includes('فقط یک چرخ در جلوی سینی'));
  assert.ok(script.includes('نه جلوی چرخ و نه کنار سینی'));
});

test('automatic story places drivers inside a visible cabin and connects both hands to the steering wheel',()=>{
  assert.ok(script.includes("const drivingRequested=/رانندگ"));
  assert.ok(script.includes("primaryHuman.x=430;primaryHuman.y=465;primaryHuman.profile='right';primaryHuman.scale=1.12"));
  assert.ok(script.includes("patch.armTargets={left:{x:472,y:365},right:{x:490,y:372}}"));
  assert.ok(script.includes("scale:spec.isAnimal?1.8:(Number.isFinite(spec.scale)?spec.scale:1.65)"));
  assert.ok(script.includes("ctx.arc(x,455,49"));
  assert.ok(script.includes("ctx.arc(x,447,39"));
  assert.ok(script.includes("const bodyGrad=ctx.createLinearGradient(0,250,0,460)"));
  assert.ok(script.includes("ctx.lineTo(500,244)"));
  assert.ok(script.includes("ctx.moveTo(190,397);ctx.quadraticCurveTo(430,387,675,397)"));
  assert.ok(script.includes("drawAutoStoryProp('front')"));
  assert.ok(script.includes('پنجره سمت راننده را باز/بدون شیشه'));
  assert.ok(script.includes('انسان راننده را بیرون خودرو، روی سقف، جلوی کاپوت یا کنار خودرو نکش'));
  assert.ok(stageSource.includes('if(a.armTargets){'),'the stage renderer must draw hands at the supplied steering-wheel anchors');
});

test('automatic stories can draw every animal species supported by the stage renderer',()=>{
  const species=['dog','cat','fox','rabbit','chicken','wolf','lion','bear','snake','turtle','eagle','bird','horse','sheep'];
  const allowedStart=script.indexOf('const allowedTypes=');
  const allowedEnd=script.indexOf(';',allowedStart);
  assert.ok(allowedStart>=0&&allowedEnd>allowedStart,'automatic story must declare allowed actor types');
  const allowedTypes=script.slice(allowedStart,allowedEnd);
  const autoAnimalStart=script.indexOf('const isAnimal=');
  const autoAnimalEnd=script.indexOf(';',autoAnimalStart);
  const autoAnimal=script.slice(autoAnimalStart,autoAnimalEnd);
  const sceneAnimalStart=script.indexOf('animal=',script.indexOf('async function generateFullStoryWithNavi('));
  const sceneAnimalEnd=script.indexOf(';',sceneAnimalStart);
  const sceneAnimal=script.slice(sceneAnimalStart,sceneAnimalEnd);
  for(const type of species){
    assert.ok(allowedTypes.includes("'"+type+"'"),'NAVI auto-story prompt must allow '+type);
    assert.ok(autoAnimal.includes("'"+type+"'"),'appearance validation must recognize '+type+' as an animal');
    assert.ok(sceneAnimal.includes("'"+type+"'"),'scene pose validation must use animal poses for '+type);
    assert.ok(stageSource.includes(type+':{kind:\'animal\''),'stage renderer must provide a distinct '+type+' preset');
  }
  assert.ok(script.includes('برای حیوانات، گونه دقیق را'),'NAVI must be instructed to preserve the requested animal species');
});


test('automatic story accepts flight for birds and gives animals a balanced relative scale',()=>{
  assert.ok(html.includes("['eagle','bird'].includes(actor.type)?['stand','walk','run','jump','fly']"),'eagle and bird flight must pass scene validation');
  assert.ok(html.includes('spec.isAnimal=isAnimal;'),'animal classification must be copied onto the normalized actor spec');
  assert.ok(html.includes('scale:spec.isAnimal?1.8:(Number.isFinite(spec.scale)?spec.scale:1.65)'),'actor-specific scale overrides must remain outside the animal classification');
  assert.ok(!html.includes('scale:isAnimal?1.8:1.65'),'do not reference the map-local isAnimal variable while adding actors');
});


test('automatic story supports riding, driving, wheelbarrows and four-wheel produce carts as distinct actions',()=>{
  assert.ok(html.includes("['stand','walk','run','jump','sit','ride','drive','push','lie','sleep','wave']"));
  assert.ok(html.includes("const poseRule='انسان: stand, walk, run, jump, sit, ride, drive, push"));
  assert.ok(html.includes('pose=ride'));
  assert.ok(html.includes('pose=drive'));
  assert.ok(html.includes('pose=push'));
  assert.ok(html.includes('چرخ‌دستی میوه‌فروشی'));
  assert.ok(html.includes('دقیقاً چهار چرخ مستقل زیر کفی'));
  assert.ok(html.includes('فرغون جداگانه فقط یک چرخ جلو'));
  assert.ok(!html.includes('چهارچرخ/ATV'));
  assert.ok(!html.includes('quad\\s*bike'));
  const start=html.indexOf('function promptNeedsCustomSceneProps(');
  const end=html.indexOf('function parseVehicleSpecs(',start);
  const detect=new Function(html.slice(start,end)+';return promptNeedsCustomSceneProps;')();
  assert.equal(detect('فروشنده چرخ میوه‌فروشی را هل می‌دهد'),true);
  assert.equal(detect('مردی گاری چهارچرخ میوه می‌فروشد'),true);
  assert.equal(detect('فروشنده چرخ دستی میوه‌فروشی دارد'),true);
  assert.equal(detect('مردی فرغون را هل می‌دهد'),true);
  assert.equal(detect('مردی چهارچرخ ATV می‌راند'),false);
  assert.equal(detect('یک کشاورز در مزرعه'),false);
});
test('human stage renderer gives riders and drivers a seated posture and pushers a walking gait',()=>{
  assert.ok(stageSource.includes("a.pose==='sit'||a.pose==='ride'||a.pose==='drive'"));
  assert.ok(stageSource.includes("a.pose==='walk'||a.pose==='run'||a.pose==='push'"));
  assert.ok(stageSource.includes("profile&&a.pose==='ride'"));
});
