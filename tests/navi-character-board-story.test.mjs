import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html=readFileSync(new URL('../navi-character-board-lab.html',import.meta.url),'utf8');
const stageSource=readFileSync(new URL('../navi-character-stage.js',import.meta.url),'utf8');
const directorSource=readFileSync(new URL('../navi-character-story-director.js',import.meta.url),'utf8');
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

test('stage renderer scales human actors while preserving mount scale and immutable actor state',()=>{
  const drawStart=stageSource.indexOf('function draw(t,dt,compositionScale=1)');
  assert.ok(drawStart>=0,'stage draw must accept a shared composition scale');
  const drawEnd=stageSource.indexOf('// Return detached state',drawStart);
  const drawBlock=stageSource.slice(drawStart,drawEnd);
  assert.ok(drawBlock.includes("source.kind==='animal'?1:riderFactor"),'animal mounts must not be reduced to the human-to-vehicle scale');
  assert.ok(drawBlock.includes('const drawX=new Map(),drawY=new Map()'));
  assert.ok(!drawBlock.includes('source.x='),'rendering must not mutate saved actor coordinates');
  assert.ok(html.includes('function getSceneCompositionScale()'));
  assert.ok(html.includes('drawVehicleFleet(t,1)'));
  assert.ok(html.includes('characterStage.draw(t, dt, composition.human)'));
  assert.ok(!html.includes('Math.sqrt(2/Math.max(2,total))'),'the shared crowd multiplier must not shrink vehicles');
  assert.ok(html.includes('const humanBase=vehicleCount>0?.38:1'));
  assert.ok(html.includes("const customVehicle=state.scene==='custom'&&!!state.sceneForegroundCanvas"),'NAVI vehicle scenes must activate the same human-to-vehicle scale as built-in vehicles');
  assert.ok(html.includes("(customVehicle?1:0)"),'custom vehicle depth layer must identify vehicle composition without drawing a second vehicle');
  assert.ok(html.includes("state.vehicleVisible&&state.scene!=='custom'"),'custom environment must not receive a duplicate legacy vehicle');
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

test('NAVI owns all requested scene assets and generic spatial relationships',()=>{
  assert.ok(!script.includes('function promptNeedsCustomSceneProps('));
  assert.ok(!script.includes('function drawAutoStoryProp('));
  for(const token of ['wheelbarrowRequested','drivingRequested','autoStoryProp'])assert.ok(!script.includes(token),'topic-specific override remains: '+token);
  const rs=script.indexOf('async function renderNaviEnvironment('),re=script.indexOf('async function generateUserScene(',rs);
  const render=script.slice(rs,re);
  assert.ok(render.includes('مختصات و نقش شخصیت‌ها'));
  assert.ok(render.includes('رابطه فیزیکی اعلام‌شده'));
  assert.ok(render.includes('برای وسیله‌ای که در فهرست نمونه‌های قبلی نیست'));
  assert.ok(render.includes('الگوی خودروی سواری را به تانک، اسکوتر'));
  const as=script.indexOf('async function generateFullStoryWithNavi('),ae=script.indexOf('async function generateStoryWithNavi()',as);
  const auto=script.slice(as,ae);
  assert.ok(auto.includes('const actorLayout=plan.actors.map((actor,index)=>'));
  assert.ok(auto.includes('interaction:actor.interaction||null')||auto.includes('...actor'),'actor interaction data must be preserved in the shared layout');
  assert.ok(auto.includes('NAVI باید پیش از ترسیم'));
  assert.ok(auto.includes('interaction.target'));
  assert.ok(auto.includes('برای pose=ride یا pose=drive، profile باید left یا right باشد'));
  assert.ok(script.includes('async function requestNaviVehicleRelationshipRepair'));
  assert.ok(script.includes('actorLayout تبدیل‌شده، مختصات قطعی شخصیت‌ها'));
  assert.ok(script.includes('لگن دقیقاً روی زین'));
  assert.ok(auto.includes('contactPoints'));
  assert.ok(auto.includes('بازبین مستقل صحنه‌پردازی فیزیکی NAVI'));
  assert.ok(auto.includes('نقشه اولیه برای بازبینی'));
  assert.ok(!auto.includes('قواعد هندسی اجباری تعامل با وسیله'));
  assert.ok(!auto.includes('قواعد هندسی اجباری رانندگی'));
  assert.ok(!auto.includes('x=390 و کف پا y=490'));
  assert.ok(!auto.includes('x=280 و کف پا را y=500'));
  assert.ok(auto.includes('plan.actors.map((actor,index)=>'));
  assert.ok(auto.includes('renderNaviEnvironment(plan.environmentPrompt,token'));
  assert.ok(!auto.includes('primaryHuman.x='));
  assert.ok(!auto.includes('patch.armTargets={left:{x:340'));
  assert.ok(!auto.includes('patch.armTargets={left:{x:472'));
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
  assert.ok(script.includes('از presetهای آماده'),'NAVI must retain generic preset selection guidance while allowing custom environments');
  assert.ok(html.includes('<option value="kitchen">آشپزخانه</option>'),'kitchen must also be manually selectable');
  const start=script.indexOf("if(kind==='kitchen')");
  const end=script.indexOf("if(kind==='clinic')",start);
  const kitchenRenderer=script.slice(start,end);
  for(const feature of ['Upper cabinets','Cooker hood','Sink and curved faucet','Stove and oven','Floor in front'])assert.ok(kitchenRenderer.includes(feature),'missing kitchen feature: '+feature);
});

test('full-auto stories can request a locally rendered custom environment outside the preset list',()=>{
  assert.ok(script.includes("async function renderNaviEnvironment(prompt, token, actorLayout=[], originalRequest='', codeOverride='', maxDescriptionLength=1800)"));
  assert.ok(script.includes("plan.environment==='custom'"));
  assert.ok(script.includes("typeof plan.environmentPrompt!=='string'"));
  assert.ok(script.includes('const renderedEnvironment=await renderNaviEnvironment(plan.environmentPrompt,token,actorLayout,prompt,sceneCode)'));
  assert.ok(script.includes('customEnvironmentCanvas=renderedEnvironment.scene'));
  assert.ok(script.includes('customBackground:customEnvironmentData'));
  assert.ok(script.includes("state.scene='custom';state.sceneCanvas=customEnvironmentCanvas"));
  assert.ok(script.includes('background.src=environment.customBackground'));
  assert.ok(script.includes('برای تانک، اسکوتر یا هر وسیله ناشناخته'));
  assert.ok(script.includes('تمام هندسه وسیله را حول همین مختصات تبدیل‌شده بساز'));
});

test('NAVI vehicle geometry uses the same 1000×1000 raster coordinates as the sandbox output',()=>{
  const start=script.indexOf('async function renderNaviEnvironment(');
  const end=script.indexOf('async function generateUserScene(',start);
  const body=script.slice(start,end);
  assert.ok(body.includes('const renderActorLayout=toRenderLayout(actorLayout)'));
  assert.ok(body.includes('x:point.x*1.25,y:point.y*(1000/600)'));
  assert.ok(body.includes('toNaviJsLiteral(renderActorLayout)'));
  assert.ok(body.includes('بوم رندر داخلی دقیقاً 1000×1000 است'));
  assert.ok(body.includes('هیچ مختصات 800×600 را مستقیماً روی بوم داخلی به کار نبر'));
  assert.ok(body.includes('لگن روی سطح صندلی، پاها داخل کابین'));
});

test('vehicle scene and foreground use the exact same NAVI Canvas geometry',()=>{
  assert.ok(script.includes("outputLayer:'scene'"));
  assert.ok(script.includes("outputLayer:'foreground'"));
  assert.ok(script.includes("const renderedEnvironment=await renderNaviEnvironment"));
  assert.ok(script.includes("customForegroundCanvas=renderedEnvironment.foreground"));
  assert.ok(!script.includes('renderNaviVehicleForeground('),'a second NAVI generation must not redraw a misaligned vehicle');
  assert.ok(script.includes("const hasVehicleInteraction=actorLayout.some(actor=>actor.pose==='drive'||actor.pose==='ride')"));
  assert.ok(script.includes('actorLayering:true,humanEntities,animalEntities,outputLayer'));
  assert.ok(sandboxSource.includes('sceneOnly=event.data.outputLayer===\\"scene\\"')||sandboxSource.includes('sceneOnly=event.data.outputLayer===\"scene\"'));
  assert.ok(sandboxSource.includes('layer.kind===\\"scene\\"')||sandboxSource.includes('layer.kind===\"scene\"'));
  assert.ok(sandboxSource.includes('layer.kind===\\"foreground\\"')||sandboxSource.includes('layer.kind===\"foreground\"'));
  assert.ok(sandboxSource.includes('if(!foregroundOnly&&!sceneOnly)'));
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
  assert.ok(script.includes("maxDescriptionLength=1800"),'the renderer must preserve the 1800-character default for ordinary custom environments');
  assert.ok(script.includes('description.length>maxDescriptionLength'),'the renderer must enforce its configured prompt maximum');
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


test('automatic story supports general actor-object interaction without hardcoded vehicle routing',()=>{
  assert.ok(html.includes("['stand','walk','run','jump','sit','ride','drive','push','lie','sleep','wave']"));
  assert.ok(html.includes("const poseRule='انسان: stand, walk, run, jump"));
  assert.ok(html.includes('pose=ride'));
  assert.ok(html.includes('pose=drive'));
  assert.ok(html.includes('pose=push'));
  assert.ok(html.includes('NAVI باید پیش از ترسیم'));
  assert.ok(html.includes('interaction.target'));
  assert.ok(html.includes('بازبین مستقل صحنه‌پردازی فیزیکی NAVI'));
  assert.ok(!html.includes('قواعد هندسی اجباری رانندگی'));
  assert.ok(!html.includes('قواعد هندسی اجباری تعامل با وسیله'));
  assert.ok(!html.includes('wheelbarrowRequested'));
  assert.ok(!html.includes('drivingRequested'));
});
test('walking gait rolls the shoe heel-to-toe and lifts the toe during swing',()=>{
  assert.ok(stageSource.includes('const footRoll=gaitActive&&!seatGeometry?'));
  assert.ok(stageSource.includes('(inStance?(-.16+stancePhase*.34):(.22-swingPhase*.38))*gaitBlend'));
  assert.ok(stageSource.includes('ctx.translate(footX,footY);ctx.rotate(footRoll)'));
  assert.ok(stageSource.includes('ctx.fillRect(-5*w,4*w,15*w,1.5*w)'));
});

test('walking gait plants the stance foot and lifts only the swing foot',()=>{
  assert.ok(stageSource.includes('cycle=((p+Math.PI/2)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)'));
  assert.ok(stageSource.includes('const inStance=cycle<Math.PI'));
  assert.ok(stageSource.includes('const plantedFootX=hx-stride*.5'));
  assert.ok(stageSource.includes('const gaitFootX=inStance?plantedFootX:plantedFootX+stride*swingPhase'));
  assert.ok(stageSource.includes('gaitActive&&!inStance?Math.sin(swingPhase*Math.PI)'));
});

test('walking gait coordinates torso counter-sway and stabilizes the head',()=>{
  assert.ok(stageSource.includes('const torsoCounterSway=gaitActive?'));
  assert.ok(stageSource.includes('const headStabilize=gaitActive?'));
  assert.ok(stageSource.includes('torsoCenter=x+balanceShift+torsoCounterSway'));
  assert.ok(stageSource.includes('headY=shoulder-head-8-headStabilize'));
});

test('walking gait eases into stop and seated poses without an abrupt cycle cut',()=>{
  assert.ok(stageSource.includes('const wasMoving=[\'walk\',\'run\',\'push\'].includes(a.poseFromTransition)'));
  assert.ok(stageSource.includes('const gaitBlend='));
  assert.ok(stageSource.includes('const gaitActive=gaitBlend>.001'));
  assert.ok(stageSource.includes('*.34'));
});

test('walking gait shifts the center of mass and absorbs stance impact',()=>{
  assert.ok(stageSource.includes('const balanceShift='));
  assert.ok(stageSource.includes('const supportCompression='));
  assert.ok(stageSource.includes('const stancePhase=Math.max(0,Math.min(1,1-cycle/Math.PI))'));
});

test('walking gait uses articulated counter-swing arms with elbow and wrist motion',()=>{
  assert.ok(stageSource.includes('Natural counter-swing'));
  assert.ok(stageSource.includes('const armPhase=phase+(side===-1?Math.PI:0)'));
  assert.ok(stageSource.includes('const elbowX='));
  assert.ok(stageSource.includes('const wristX='));
});

test('human stage renderer gives riders and drivers a seated posture and pushers a walking gait',()=>{
  assert.ok(stageSource.includes("a.pose==='sit'||a.pose==='ride'||a.pose==='drive'"));
  assert.ok(stageSource.includes("a.pose==='walk'||a.pose==='run'||a.pose==='push'"));
  assert.ok(stageSource.includes("profile&&seatPose==='ride'"));
});


test('automatic stories preserve per-scene day/night lighting and travel motion',()=>{
  for(const token of [
    "timeOfDay: 'day'",
    "function drawStoryLighting(t)",
    "function drawTravelMotion(t,dt=0)",
    "drawStoryLighting(t)",
    "drawTravelMotion(t,state.frameDelta||0)",
    "timeOfDay:state.timeOfDay||'day'",
    "travelMotion:!!state.travelMotion",
    "function transitionStoryLighting(mode,duration=3)",
    "const eased=progress*progress*(3-2*progress)",
    "transitionStoryLighting(['day','dawn','sunset','night'].includes(environment.timeOfDay)?environment.timeOfDay:'day',scene.duration||3)",
    "sceneTimeOfDay=scene.timeOfDay||'day'",
    "sceneTravelMotion=scene.travelMotion==='still'?false:(scene.travelMotion==='moving'||sceneHasRider)"
  ])assert.ok(html.includes(token),'missing lighting or travel-motion integration: '+token);
  const auto=script.slice(script.indexOf('async function generateFullStoryWithNavi()'),script.indexOf('async function generateStoryWithNavi()'));
  assert.ok(auto.includes('timeOfDay'));
  assert.ok(auto.includes('travelMotion'));
  assert.ok(auto.includes('vehicleType=bicycle'));
  assert.ok(auto.includes('vehicleType=scooter'));
});

test('vehicle-specific rider rigs preserve pedal travel and provide distinct car, motorcycle, scooter and horse poses',()=>{
  assert.ok(stageSource.includes("a.pose==='ride'&&a.vehicleType==='scooter'"));
  assert.ok(stageSource.includes("seatPose==='ride'&&a.vehicleType==='bicycle'"));
  assert.ok(stageSource.includes("a.vehicleType==='motorcycle'||a.vehicleType==='scooter'"));
  assert.ok(stageSource.includes("seatPose==='ride'&&a.vehicleType==='horse'"));
  assert.ok(stageSource.includes("a.pose==='drive'"));
  assert.ok(stageSource.includes('const pedal=t*9*(a.speed||1)'));
  assert.ok(stageSource.includes('const ridePhase=Number.isFinite(a.mountPhase)?a.mountPhase'));
  assert.ok(stageSource.includes('const defaultGripTargets=vehicleRide'));
  assert.ok(stageSource.includes("'vehicleType'"));
  assert.ok(stageSource.includes("else delete a.armTargets"));
  assert.ok(stageSource.includes("Number.isInteger(source.mountId)"));
});


test('reviewed custom Canvas code gets one focused NAVI repair when actor placement calls are missing',()=>{
  assert.ok(html.includes('ترمیم‌کننده کد Canvas داستان NAVI هستی'));
  assert.ok(html.includes('برای هر عضو story.actors دقیقاً یک فراخوانی placeSceneActor'));
  assert.ok(html.includes('بعد از ترسیم پس‌زمینه و قبل از return story'));
  assert.ok(html.includes('reviewedCanvasStory=await parseNaviAutoStoryPlan(repairData.reply,true)'));
  assert.ok(html.includes("if(!diagnostic.includes('لایه‌بندی Canvas با تعداد شخصیت‌ها منطبق نیست'))throw layerError"));
});

test('automatic story repair completes only missing actor placement calls after NAVI repair fails',()=>{
  assert.ok(html.includes('layerError.placements=placements.slice()'));
  assert.ok(html.includes('layerError.source=source'));
  assert.ok(html.includes('ensureActorPlacementCalls(repairSource,plan.actors.length,repairValidationError.placements||[])'));
  assert.ok(html.includes('parseNaviAutoStoryPlan(completedSource,true)'));
});

test('automatic NAVI stories use executable JavaScript and the isolated Canvas sandbox instead of JSON replies',()=>{
  const start=script.indexOf('async function generateFullStoryWithNavi()');
  const end=script.indexOf('async function generateStoryWithNavi()',start);
  const auto=script.slice(start,end);
  assert.ok(script.includes('function extractNaviStoryCode(raw)'));
  assert.ok(script.includes('async function parseNaviAutoStoryPlan(raw,requireActorLayers=false)'));
  assert.ok(script.includes('allowSparse:!requireActorLayers'),'the review pass must reject sparse or empty Canvas scene code');
  assert.ok(script.includes('async function parseNaviStoryPlan(raw)'),'the legacy interactive storyboard must use the sandboxed JavaScript parser too');
  assert.ok(script.includes('window.NavaCanvasCodeSandbox.render(source,probe,{allowSparse:true,captureResult:true})'),'story code must be executed in the isolated Canvas sandbox');
  assert.ok(auto.includes('canvasCode:true'),'NAVI must return executable code for automatic stories');
  assert.ok(auto.includes('await parseNaviAutoStoryPlan(data.reply)'));
  assert.ok(auto.includes('await parseNaviAutoStoryPlan(reviewData.reply,true)'));
  assert.ok(auto.includes('sceneCode=reviewedCanvasStory.code'));
  assert.ok(auto.includes('renderNaviEnvironment(plan.environmentPrompt,token,actorLayout,prompt,sceneCode)'),'the exact NAVI Canvas program must be reused for final scene rendering');
  assert.ok(auto.includes('toNaviJsLiteral(plan)'),'the spatial review must receive JavaScript data, not a JSON response contract');
  assert.ok(auto.includes('کد کامل Canvas 2D محیط و وسیله'));
  assert.ok(script.includes('captureResult:true'),'story code must be executed in the isolated sandbox to collect its return value');
  assert.ok(script.includes('captureResult:true,actorLayering:true'),'custom scene code must capture actor layer placements before final rendering');
  const renderStart=script.indexOf('async function renderNaviEnvironment('),renderEnd=script.indexOf('async function generateUserScene(',renderStart);
  const renderBody=script.slice(renderStart,renderEnd);
  assert.ok(renderBody.includes("let code=String(codeOverride||'').trim()"));
  assert.ok(renderBody.includes('if(!code){'),'the original Canvas program must be reused instead of requesting a second generated scene');
  assert.ok(renderBody.includes('const actorBox=(actor,width,height)=>'),'sandbox actor occlusion boxes must follow NAVI actor coordinates');
  assert.ok(renderBody.includes('box:actorBox(actor,230,450)'));
  assert.ok(sandboxSource.includes('sanitizeStoryResult'),'returned story data must be bounded and sanitized in the worker');
  assert.ok(sandboxSource.includes('captureResult:event.data.captureResult'));
  assert.ok(sandboxSource.includes('frame.setAttribute(\'sandbox\',\'allow-scripts\')'));
  assert.ok(sandboxSource.includes('connect-src \'none\''));
  assert.ok(sandboxSource.includes('worker.terminate()'));
});


test('auto-story output is restricted to plain JSON-compatible data with actionable path diagnostics',()=>{
  const start=script.indexOf('async function generateFullStoryWithNavi()');
  const end=script.indexOf('async function parseNaviStoryPlan(',start);
  const auto=script.slice(start,end);
  assert.ok(auto.includes('قرارداد داده داستان بسیار مهم است'));
  assert.ok(auto.includes('هرگز ctx، canvas، gradient، Path2D، ImageData، ImageBitmap'));
  assert.ok(auto.includes('اشیای کمکی رسم را جدا از story نگه دار'));
  assert.ok(sandboxSource.includes('const isPlainRecord=item=>'));
  assert.ok(sandboxSource.includes('مقدار غیرساده در داده داستان؛ مسیر:'));
  assert.ok(sandboxSource.includes('ویژگی محاسباتی در داده داستان مجاز نیست؛ مسیر:'));
  assert.ok(sandboxSource.includes('Object.getOwnPropertyDescriptor(item,key)'));
  assert.ok(sandboxSource.includes('proto===null||proto===Object.prototype'));
});


test('automatic NAVI story repairs any undefined-property runtime error in initial and reviewed Canvas code',()=>{
  assert.ok(script.includes('async function requestNaviCanvasRuntimeRepair(raw,error,phase,knownPlan,token)'));
  assert.ok(script.includes("diagnostic.match(/Cannot read (?:properties|property) of undefined"));
  assert.ok(script.includes("'ویژگی‌ای که هنگام اجرا از مقدار undefined خوانده شده: '+missingProperty"));
  assert.ok(script.includes("requestNaviCanvasRuntimeRepair(data.reply,runtimeError,'initial',null,token)"));
  assert.ok(script.includes("requestNaviCanvasRuntimeRepair(reviewData.reply,runtimeError,'review',plan,token)"));
  assert.ok(script.includes('قبل از خواندن هر ویژگی از actor مطمئن شو عضو آرایه واقعاً وجود دارد'));
  assert.ok(script.includes('initialCanvasStory=await parseNaviAutoStoryPlan(repairedReply)'));
  assert.ok(script.includes('reviewedCanvasStory=await parseNaviAutoStoryPlan(reviewData.reply,true)'));
  assert.ok(script.includes('اگر خود actor تعریف نشده، مرجع یا اندیس اشتباه را اصلاح کن'));
});

test('each generated story scene persists and restores its own time of day and travel motion',()=>{
  assert.ok(html.includes('id="storySceneTimeOfDay"'));
  assert.ok(html.includes('id="storySceneTravelMotion"'));
  assert.ok(html.includes("timeOfDay:['day','dawn','sunset','night'].includes(scene.timeOfDay)?scene.timeOfDay:'day'"));
  assert.ok(html.includes("travelMotion:scene.travelMotion==='moving'||scene.travelMotion===true"));
  assert.ok(html.includes("transitionStoryLighting(['day','dawn','sunset','night'].includes(environment.timeOfDay)?environment.timeOfDay:'day'"));
  const loop=html.slice(html.indexOf('function loop(now)'),html.indexOf('requestAnimationFrame(loop);',html.indexOf('function loop(now)')));
  assert.ok(loop.indexOf('drawStoryLighting(t)')>loop.indexOf('characterStage.draw(t, dt, composition.human)'),'lighting must affect the completed actor and prop composite');
  assert.ok(loop.includes('if(state.travelMotion)ctx.translate('),'travel should produce restrained camera movement');
});


test('vehicle rider contact points stay proportional to the scaled body and horse riders sit above the mount',()=>{
  const drawStart=stageSource.indexOf('function draw(t,dt,compositionScale=1)');
  const drawEnd=stageSource.indexOf('// Return detached state',drawStart);
  const drawBlock=stageSource.slice(drawStart,drawEnd);
  assert.ok(drawBlock.includes('(point.x-source.x)*riderFactor'));
  assert.ok(drawBlock.includes('(point.y-source.y)*riderFactor'));
  assert.ok(drawBlock.includes('(drawX.get(mount)??mount.x)+(Number(source.mountOffsetX)||0)'));
  assert.ok(drawBlock.includes("source.vehicleType==='horse'?72:28"));
  assert.ok(stageSource.includes("(a.vehicleType==='horse'?43:a.vehicleType==='car'?48:57)*h"));
  assert.ok(stageSource.includes("(a.vehicleType==='horse'?25:34)*h"));
  assert.ok(html.includes("mountSeatOffset:actor.vehicleType==='horse'?74:28"));
});

test('vehicle motion gives car wheels visible rotation and preserves the generated scene travel toggle',()=>{
  assert.ok(html.includes('ctx.rotate((Number(options.time)||0)*(options.speed||1)*5.5)'));
  assert.ok(html.includes('drawWorkshopCar({...vehicle,time:t,speed:state.travelMotion?1:0})'));
  assert.ok(html.includes('state.travelMotion?Math.sin(t*9+index)*2.2:0'));
  assert.ok(html.includes('drawTravelMotion(t,state.frameDelta||0)'));
});

test('story writing exposes narrative controls and directs NAVI through a complete plot arc',()=>{
  for(const id of ['storyGenre','storyAudience','storyTone','storyEnding','storyConflict'])assert.ok(html.includes('id="'+id+'"'));
  assert.ok(html.includes('const storyPreferences='));
  assert.ok(html.includes(`'ژانر: '+(document.getElementById('storyGenre')?.value||'auto')`));
  assert.ok(html.includes('قلاب آغازین، معرفی شخصیت و هدف، محرک یا مسئله، تشدید تعارض، نقطه عطف/اوج و فرجام روشن'));
  assert.ok(html.includes('گفت‌وگو باید کنش و شخصیت‌پردازی را جلو ببرد'));
  assert.ok(html.includes('در داستان آموزشی، مسئله، توضیح مرحله‌ای، مثال و جمع‌بندی کاربردی'));
});


test('undefined story return triggers bounded automatic code repair in both initial and reviewed generation',()=>{
  assert.ok(script.includes('function isMissingStoryReturnError(error)'));
  assert.ok(script.includes('کد داستان NAVI به‌جای شیء داستان مقدار undefined برگرداند'));
  assert.ok(script.includes('!isMissingStoryReturnError(runtimeError)'));
  assert.ok(script.includes('اگر خروجی فعلی undefined است، متغیر story را به‌صورت یک شیء literal معتبر تعریف کن'));
  assert.ok(sandboxSource.includes('if(value===undefined)throw new Error("کد داستان NAVI به‌جای شیء داستان مقدار undefined برگرداند'));
});

test('missing vehicle relationship fields invoke a model-authored repair instead of immediately aborting story creation',()=>{
  assert.ok(script.includes('function getVehicleRelationshipIssues(plan)'));
  assert.ok(script.includes('async function requestNaviVehicleRelationshipRepair(raw,plan,issues,originalRequest,token)'));
  assert.ok(script.includes('let vehicleIssues=getVehicleRelationshipIssues(plan)'));
  assert.ok(script.includes('const relationshipRepair=await requestNaviVehicleRelationshipRepair(reviewedCanvasStory.code,plan,vehicleIssues,prompt,token)'));
  assert.ok(script.includes('مختصات واقعی armTargets.left و armTargets.right'));
  assert.ok(script.includes('مختصات نمونه، نقطه ثابت عمومی یا حدس ساختگی نساز'));
  assert.ok(script.includes('NAVI پس از یک دور ترمیم هنوز نقاط تماس را کامل نکرد'));
});

test('stationary vehicles and idle characters do not sway; moving vehicles rotate wheels',()=>{
  assert.ok(stageSource.includes("const bob=moving?Math.abs(Math.sin(phase))*3.5:(a.pose==='jump'?"));
  assert.ok(stageSource.includes('phase:Number.isFinite(a.phase)?a.phase:0,time:active?t:0'));
  assert.ok(directorSource.includes("v.moving===true?time*11"));
  assert.ok(directorSource.includes('travelMotion:scene.travelMotion===true'));
  assert.ok(directorSource.includes('moving:scene.travelMotion===true&&!!driver'));
});

test('independent characters are separated by render identity and full-body clearance',()=>{
  assert.ok(stageSource.includes('const minActorGap=190'));
  assert.ok(stageSource.includes('drawX.set(item.actor,item.x)'));
  assert.ok(stageSource.includes("a.x=(drawX.get(source)??source.x)+(moving?travel:0)"));
  assert.ok(stageSource.includes('drawX.set(source,a.x);drawY.set(source,a.y)'));
  assert.ok(stageSource.includes("(storyRideRig?0:0)")==false);
  assert.ok(stageSource.includes("a.pose==='jump'?Math.abs(Math.sin((t-a.actionStarted)*5))*18:0"));
  assert.ok(stageSource.includes("a.pose==='stand'?Math.sin(t*1.7+a.phase)")==false);
  assert.ok(stageSource.includes("if(['walk','run','jump'].includes(a.pose))source.phase"));
});
