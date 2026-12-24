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

test('vehicle is a prompt-driven scene asset independent of the selected environment',()=>{
  assert.ok(script.includes('function promptRequestsVehicle(value)'));
  assert.ok(script.includes('function promptVehicleCount(value)'));
  assert.ok(script.includes("return hasTwo||collision?2:1"),'two-car and collision prompts must request two vehicles');
  assert.ok(script.includes('if(state.vehicleCount>=2)drawCollisionCars()'),'two requested vehicles must render as a pair');
  assert.ok(script.includes('function drawCollisionCars()'),'collision scene must draw two opposing cars');
  assert.ok(script.includes('vehicleCount:promptVehicleCount(prompt)'),'vehicle count must be stored in generated story scenes');
  assert.ok(script.includes('vehicleCount:state.vehicleCount||1'),'vehicle count must persist in manual scene snapshots');
  assert.ok(script.includes('state.vehicleCount=environment.vehicleCount===2?2:1'),'vehicle count must restore with a story scene');
  assert.ok(script.indexOf('function promptRequestsVehicle(value)')<script.indexOf('function drawWorkshopCar()'),'prompt detector must be a top-level helper declared before the car renderer');
  assert.ok(script.includes('if(state.vehicleVisible){if(state.vehicleCount>=2)drawCollisionCars();else drawWorkshopCar();}'));
  assert.ok(script.includes('vehicleVisible:promptRequestsVehicle(prompt)'));
  assert.ok(script.includes('state.vehicleVisible=environment.vehicleVisible===true'));
  assert.ok(script.includes('vehicleVisible:!!state.vehicleVisible'));
  const start=script.indexOf("if(kind==='mechanic')");
  const end=script.indexOf("if(kind==='street')",start);
  assert.ok(!script.slice(start,end).includes('drawWorkshopCar()'),'mechanic preset must not force a car when prompt does not request one');
  for(const detail of ['NAVA','ctx.arc(x,452,34','ctx.lineTo(212,323)','ctx.fillStyle=\'#bde4f2\''])assert.ok(script.includes(detail),'missing recognizable vehicle detail: '+detail);
  assert.ok(script.indexOf('if(state.vehicleVisible)drawWorkshopCar()')<script.indexOf('function drawScene(')===false || script.includes('Vehicle is a semantic scene asset'));
  assert.ok(script.includes('no\\s+(car|vehicle)'));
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
