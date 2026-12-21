import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseNaviGeminiResponse } from '../modules/navi.js';

const html = readFileSync(new URL('../navi-canvas-design.html', import.meta.url), 'utf8');
const inlineScripts = html.split('<script>').slice(1).map(part => part.split('</script>')[0]);
const worker = readFileSync(new URL('../modules/navi.js', import.meta.url), 'utf8');
const composition = readFileSync(new URL('../canvas-composition-brain.js', import.meta.url), 'utf8');
const spatialApi = new Function('window', composition+';return window.NavaCanvasCompositionBrain')({});
const mainScript = inlineScripts.at(-1);

test('storyboard extraction handles provider envelopes, arrays, nested text and prose-wrapped JSON',()=>{
 const extract=spatialApi.extractStoryboard;
 const story={schema:'nava.visual.storyboard.v1',title:'Test',scenes:[]};
 const json=JSON.stringify(story);
 const fixtures=[
  story,
  {reply:json},
  {choices:[{message:{content:json}}]},
  {candidates:[{content:{parts:[{text:json}]}}]},
  {message:{parts:[{text:'پاسخ: '+json+' پایان'}]}},
  [{type:'text',text:'\u0060\u0060\u0060json\\n'+json+'\\n\u0060\u0060\u0060'}],
  {payload:{arbitraryWrapper:{body:{output_text:json}}}},
  'مقدمه\\n'+json+'\\nتوضیح پایانی'
 ];
 for(const fixture of fixtures)assert.deepEqual(extract(fixture),story);
 assert.equal(extract({choices:[{message:{content:'not JSON'}}]}),null);
 const partial={scenes:[{action:'آشپز تخم‌مرغ را می‌شکند'},{title:'پخت در ماهیتابه',visualPrompt:'آشپز در آشپزخانه کنار اجاق و ماهیتابه'}],process:{steps:[]}};
 const recovered=extract({choices:[{message:{content:JSON.stringify(partial)}}]});
 assert.equal(recovered.schema,'nava.visual.storyboard.v1');
 assert.equal(recovered.title,'نقشه داستانی');
 assert.equal(recovered.scenes.length,2);
 const oneScene=extract({reply:JSON.stringify({title:'نیمرو',scenes:[{id:'one',action:'شکستن تخم‌مرغ'}],process:{steps:[]}})});
 assert.equal(oneScene.scenes.length,1,'incomplete one-scene outlines must reach downstream validation instead of disappearing');
 const keyed=extract({reply:JSON.stringify({title:'نیمرو',scenes:{scene1:{title:'آماده‌سازی',action:'آماده‌کردن مواد'},scene2:{title:'پخت',action:'پخت تخم‌مرغ'}}})});
 assert.deepEqual(keyed.scenes.map(scene=>scene.id),['scene1','scene2'],'object-keyed scene collections are normalized without inventing scene content');
 const encoded=extract({reply:JSON.stringify({title:'نیمرو',scenes:JSON.stringify([{id:'one',action:'آماده‌سازی'},{id:'two',action:'پخت'}])})});
 assert.equal(encoded.scenes.length,2,'JSON-encoded scene arrays are normalized');
 assert.equal(extract({scenes:[{},{}]}),null,'unrelated objects must not be mistaken for storyboards');
});
test('NAVI decomposes the prompt before requesting Canvas drawing code', () => {
  assert.ok(mainScript, 'main inline design script exists');
  assert.ok(mainScript.includes('async function requestNaviAnalysis'));
  assert.ok(mainScript.includes('canvasCode:false'));
  assert.ok(mainScript.includes('nava.visual.scene-plan.v1'));
  assert.ok(mainScript.includes('validateVisualPlan'));
  assert.ok(mainScript.includes('نقشهٔ معنایی هیچ رابطهٔ مکانی بین اجزاء ندارد.'));
  assert.ok(mainScript.includes('for(let attempt=0;attempt<2;attempt++)'));
  assert.ok(mainScript.includes('NavaCanvasDesignPipeline.createStill'));
  assert.ok(mainScript.includes('compose:(prompt,plan,session)=>requestCanvasCode(makeInstruction(prompt,plan),session)'));
  assert.ok(mainScript.includes('NavaCanvasCompositionBrain.assessVisualPlan(plan)'));
});

test('each semantic entity is instructed to render on an independent transparent layer', () => {
  assert.ok(mainScript.includes('OffscreenCanvas(1000,1000)'));
  assert.ok(mainScript.includes('drawImage'));
  assert.ok(mainScript.includes('ترتیب background، back، middle، front'));
  assert.ok(mainScript.includes('روابط داخل/روی/کنار'));
});

test('storyboard mode splits a narrative into validated sequential scenes with topic-driven continuity', () => {
  assert.ok(html.includes('id="storyPrompt"'));
  assert.ok(html.includes('id="buildStoryboard"'));
  assert.ok(html.includes('id="storyboardFrames"'));
  assert.ok(mainScript.includes('nava.visual.storyboard.v1'));
  assert.ok(mainScript.includes('هر step.id دقیقاً برابر scene.id باشد و تعداد/ترتیب scenes و steps یکی باشد'));
  assert.ok(mainScript.includes("].join('\\n\\n')"));
  assert.ok(mainScript.includes('async function requestStoryboardOutline'));
  assert.ok(mainScript.includes('function validateStoryboard'));
  assert.ok(mainScript.includes('story.scenes.length<2||story.scenes.length>4'));
  assert.ok(mainScript.includes('continuity سه بخش SUBJECT_BIBLE, ENVIRONMENT_BIBLE, VISUAL_STYLE داشته باشد'));
  assert.ok(mainScript.includes('نگاه دوربین فقط با درخواست صریح'));
  assert.ok(mainScript.includes('شخصیت به ابزار/هدف نگاه کند'));
  assert.ok(mainScript.includes('GLOBAL STORYBOARD ASSET INVENTORY'));
  assert.ok(mainScript.includes('همه ابزار، مواد، ظروف و هدف در قاب آغازین واضح و فقط یک نسخه باشند'));
  assert.ok(mainScript.includes('هیچ نسخه تکراری از موجودیت پایه/شخصیت نساز'));
  assert.ok(mainScript.includes('character.profile را بر اساس سمت هدف کنش از left یا right انتخاب کن'));
  assert.ok(mainScript.includes('هویت و محیط فقط یک‌بار طراحی شوند'));
  assert.ok(mainScript.includes('چهره زن و مرد را با یک قالب مشترک نساز'));
  assert.ok(mainScript.includes("gender==='female'?'oval':gender==='male'?'angular'"));
  assert.ok(mainScript.includes("gender==='female'?(job==='chef'?'bun':'long')"));
  assert.ok(mainScript.includes('window.NavaCanvasCompositionBrain?.spatialContract'));
  assert.ok(mainScript.includes('const targetIsDisplay=Boolean(targetEntity'));
  assert.ok(mainScript.includes('targetEntity?actionFacing:enumValue(c.profile||e.facing'));
  assert.ok(mainScript.includes('box.x=overlap(x1)<=overlap(x2)?x1:x2'));
  assert.ok(mainScript.includes('هیچ انسان، شیء یا محیط نامرتبطی اختراع نکن'));
});


test('storyboard download controls have unique IDs and use real video readiness',()=>{
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]);
 assert.equal(ids.length,new Set(ids).size,'all DOM ids must be unique');
 assert.ok(html.includes('id="downloadStoryboardMotionVideoSecondary"'));
 assert.ok(mainScript.includes('function setStoryboardMotionDownload(url,extension)'));
 assert.ok(mainScript.includes('function canRenderStoryboardMotionVideo()'));
 assert.ok(mainScript.includes('makePartsVideo.addEventListener(\'click\',renderStoryboardMotionVideo)'));
 assert.ok(mainScript.includes('finally{storyboardEncoding=false;buildStoryboard.disabled=false;makeStoryboardVideo.disabled=storyboardImageFrames.length<2;syncStoryboardMotionButton()}'));
});
test('storyboard defines stable recurring-subject and environment bibles without inventing people', () => {
  assert.ok(mainScript.includes('SUBJECT_BIBLE'));
  assert.ok(mainScript.includes('ENVIRONMENT_BIBLE'));
  assert.ok(mainScript.includes('شناسه ثابت'));
  assert.ok(mainScript.includes('اگر سوژه تکرارشونده نیست NONE بنویس'));
  assert.ok(mainScript.includes('هیچ انسان، شیء یا محیط نامرتبطی اختراع نکن'));
});

test('NAVI storyboard applies full human anatomy only when the story contains a human', () => {
  assert.ok(mainScript.includes('بدن واحد با دو دست و دو پا متصل'));
  assert.ok(mainScript.includes('هر دست یک وظیفه مشخص و مسیر شانه تا انگشتان پیوسته'));
  assert.ok(mainScript.includes('مسیر شانه تا انگشتان پیوسته'));
  assert.ok(mainScript.includes('انسان فقط اگر واقعاً در درخواست لازم است'));
  assert.ok(mainScript.includes('هیچ انسان، شیء یا محیط نامرتبطی اختراع نکن'));
});

test('unextractable storyboard replies are normalized before the pipeline fails and raw diagnostics are retained',()=>{
 assert.ok(mainScript.includes('Last-resort format recovery'));
 assert.ok(mainScript.includes('const recoveryMessage=['));
 assert.ok(mainScript.includes('story=extractStoryboard(recoveryData)'));
 assert.ok(mainScript.includes("rawReply:lastError?.rawReply||''"));
 assert.ok(mainScript.includes("DESIGN_BUILD='1140'"));
});

test('storyboard scenes can be combined into one encoded video with transitions', () => {
  assert.ok(html.includes('id="makeStoryboardVideo"'));
  assert.ok(html.includes('id="storyboardVideoPreview"'));
  assert.ok(mainScript.includes('async function renderStoryboardVideo'));
  assert.ok(mainScript.includes('storyboardImageFrames'));
  assert.ok(mainScript.includes('paintStoryboardAt(frameCtx,i===totalFrames-1?totalDuration:i/fps,animateChef)'));
  assert.ok(mainScript.includes('exportStoryboardWebM'));
  assert.ok(mainScript.includes('new MB.Mp4OutputFormat'));
  assert.ok(mainScript.includes('navi-storyboard.'));
});

test('storyboard plans all motion once and renders cached assets locally', () => {
 const handler = mainScript.slice(mainScript.indexOf("buildStoryboard.addEventListener('click'"), mainScript.indexOf("document.querySelectorAll('[data-story-prompt]')"));
 assert.equal((handler.match(/requestStoryboardSequence\(story,baseAsset,auth,/g)||[]).length,1);
 assert.equal((handler.match(/prepareStoryboardAtlas\(sequence,auth,/g)||[]).length,1);
 assert.ok(handler.indexOf('prepareStoryboardAtlas(sequence,auth,')<handler.indexOf('for(let index=0;index<story.scenes.length;index++)'));
 const renderLoop=handler.slice(handler.indexOf('for(let index=0;index<story.scenes.length;index++)'),handler.indexOf('if(failedScenes.length)throw Error'));
 assert.ok(!renderLoop.includes('await '));
 assert.ok(renderLoop.includes('failedScenes.push'));
 assert.ok(renderLoop.includes('StoryMotion.drawFrame'));
 assert.ok(handler.includes('storyboardImageFrames.length>=2'));
 assert.ok(!handler.includes('renderCanvasVideo'));
 assert.ok(!handler.includes('video-studio.js'));
 assert.ok(handler.includes("target==='motion'?sequence?.rawMotion:null"));
 assert.ok(handler.includes("if(target==='base')"));
 assert.ok(handler.includes('showDraft(lastDraft,false,error)'));
});

test('storyboard base separates environment from all first-frame independent assets', () => {
 assert.ok(mainScript.includes('GLOBAL STORYBOARD ASSET INVENTORY'));
 assert.ok(mainScript.includes('storyboardSpriteEntities(plan)'));
 assert.ok(mainScript.includes('storyboardRole=environment'));
 assert.ok(mainScript.includes('storyboardRole=sprite'));
 assert.ok(mainScript.includes('approveSpatialPlan(plan,auth,userPrompt,story)'));
 assert.ok(mainScript.includes('const animalSafePlan=reconcileAnimalPlan(rawPlan,userPrompt)'));
 assert.ok(mainScript.includes('validateStoryboardInventory(story,rawPlan)'));
 assert.ok(composition.includes('supportPoint={x,y}'));
 assert.ok(mainScript.includes('makeStoryboardEnvironmentInstruction(basePlan,sprites)'));
 assert.ok(mainScript.includes('lockedStoryBase.props=storyboardFrameAssets(sequence.initial)'));
 assert.ok(mainScript.includes("StoryMotion.drawFrame(separatedPreview.getContext('2d'),lockedStoryBase,null,0)"));
 assert.ok(mainScript.includes('StoryMotion.drawFrame(composedCanvas.getContext(\'2d\'),lockedStoryBase,frame,t)'));
});

test('storyboard batches transparent atlas generation and uses the existing safe worker', () => {
 assert.ok(mainScript.includes('offset+=8'));
 assert.ok(mainScript.includes('StoryMotion.assetKey'));
 assert.ok(mainScript.includes('NavaCanvasCodeSandbox.render(code,atlas'));
 assert.ok(mainScript.includes('auth,true)'));
 assert.ok(worker.includes('isCanvasLayerRequest = isCanvasCodeRequest && input.canvasLayer === true'));
 assert.ok(worker.includes('schema=nava.visual.storyboard-motion.v1'));
 assert.ok(mainScript.includes('StoryMotion.validateSequence'));
 assert.ok(mainScript.includes('StoryMotion.rigAnchors'));
 assert.ok(mainScript.includes('const humans=humanRenderSpecs(plan).map(StoryMotion.prepareHuman)'));
 assert.ok(mainScript.includes('storyboardBackgroundCanvas'));
 assert.ok(mainScript.includes('storyboardCharacterCanvas'));
 assert.ok(mainScript.includes('async function renderStoryboardMotionVideo(){return renderStoryboardVideo(true);}'));
 assert.ok(mainScript.includes('storyboardVideoUrl=URL.createObjectURL(blob)'));
 assert.ok(mainScript.includes('storyboardMotionVideoUrl=URL.createObjectURL(blob)'));
});

test('the Canvas page script remains syntactically valid', () => {
  assert.doesNotThrow(() => new Function(mainScript));
});

test('NAVI composition prompts enforce hierarchy, natural grouping, spatial contact, and breathing room', () => {
  assert.ok(mainScript.includes('یک سوژه اصلی با بیشترین وزن بصری'));
  assert.ok(mainScript.includes('از فاصله‌های مساوی و اندازه‌های یکسانِ بی‌دلیل پرهیز کن'));
  assert.ok(mainScript.includes('نسبت طول به عرض و فرم طبیعی هر موجودیت را حفظ کن'));
  assert.ok(mainScript.includes('سایه تماس زیر اشیا'));
  assert.ok(mainScript.includes('اشیای ضروری هم‌زمان واضح و بدون انسداد دیده شوند'));
  assert.ok(mainScript.includes('compactCanvasPlan'));
  assert.ok(mainScript.includes('async function repairCanvasCode'));
  assert.ok(mainScript.includes('کد کامل JavaScript تازه و اصلاح‌شده بساز'));
});

const stageRenderer = readFileSync(new URL('../navi-character-stage.js', import.meta.url), 'utf8');
const humanRenderer = readFileSync(new URL('../canvas-human-figure.js', import.meta.url), 'utf8');
const animalRenderer = readFileSync(new URL('../canvas-animal-figure.js', import.meta.url), 'utf8');
const sandbox = readFileSync(new URL('../canvas-code-sandbox.js', import.meta.url), 'utf8');

test('legacy figure helper preserves articulated poses while Canvas uses the shared stage renderer', () => {
  assert.ok(humanRenderer.includes('options.leftArm'));
  assert.ok(humanRenderer.includes('options.rightArm'));
  assert.ok(humanRenderer.includes('options.leftLeg'));
  assert.ok(humanRenderer.includes('options.rightLeg'));
  assert.ok(html.includes('canvas-human-figure.js'));
  assert.ok(mainScript.includes('humanRenderSpecs(plan)'));
  assert.ok(mainScript.includes('حیوان‌ها را در کد مدل رسم نکن'));
  assert.ok(html.includes('navi-character-stage.js'));
  assert.ok(mainScript.includes('animalRenderSpecs(plan)'));
  assert.ok(mainScript.includes('characterRendererContract()'));
  assert.ok(!mainScript.includes('خودت کد ترسیم آناتومی همین صحنه را بنویس'));
});

test('semantic human and animal subjects prohibit direct model renderer calls', () => {
  assert.ok(mainScript.includes('function characterRendererRequirements(plan)'));
  assert.ok(mainScript.includes('function validateCharacterRendererUsage(code,plan)'));
  assert.ok(mainScript.includes('validateCharacterRendererUsage(code,plan)'));
  assert.ok(mainScript.includes('drawHuman(?:Figure|Character)\\s*\\('));
  assert.ok(mainScript.includes('drawAnimalFigure\\s*\\('));
  assert.ok(mainScript.includes('Sandbox تنها رندرر حیوان است'));
  assert.ok(mainScript.includes('آناتومی را دستی نساز'));
});

test('profile-facing actors receive a side-oriented torso and shoulder rig', () => {
  assert.ok(stageRenderer.includes('const torsoWidth=profile?body*.68:body'));
  assert.ok(stageRenderer.includes('rounded(torsoCenter-torsoWidth/2,shoulder,torsoWidth,torso'));
  assert.ok(stageRenderer.includes('const sx=torsoCenter+side*shoulderOffset'));
});

test('custom human poses cannot detach shoulders or hips from the renderer anatomy', () => {
  assert.ok(humanRenderer.includes('const articulated=(value,base,max1,max2)=>'));
  assert.ok(humanRenderer.includes('return [base[0],elbow,wrist]'));
  assert.ok(humanRenderer.includes('P.armL=articulated(options.leftArm,P.armL,132,112)'));
  assert.ok(humanRenderer.includes('P.legR=articulated(options.rightLeg,P.legR,145,125)'));
  assert.ok(humanRenderer.includes('const anchorX=Number.isFinite(Number(options.x))'));
});
test('human renderer defaults to a stable standing pose instead of an arbitrary running pose', () => {
  assert.ok(humanRenderer.includes("?options.pose:'stand'"));
});

test('Canvas sandbox rejects partial human bodies and missing animal renders', () => {
  assert.ok(sandbox.includes('let humanRenderCalls=0'));
  assert.ok(sandbox.includes('const rawDrawHumanFigure='));
  assert.ok(sandbox.includes('const rawDrawHumanCharacter='));
  assert.ok(sandbox.includes('humanCharacterRenderer:root.NavaHumanCharacterRenderer.toString()'));
  assert.ok(sandbox.includes('بدن انسان کامل و قابل مشاهده نیست'));
  assert.ok(sandbox.includes('bounds.height<300*scale'));
  assert.ok(sandbox.includes('humanCharacterRenderer:event.data.humanCharacterRenderer'));
  assert.ok(sandbox.includes('رندر گونهٔ حیوان خالی یا ناقص است'));
  assert.ok(sandbox.includes('if(animalRenderAttempts)'));
  assert.ok(sandbox.includes('for(const animal of animals)'));
  assert.ok(sandbox.includes('renderSemanticAnimal(finalCtx,animal)'));
  assert.ok(sandbox.includes('animalIds.has(animal.id)'));
});
test('animal renderer is loaded and injected into the isolated drawing worker', () => {
  assert.ok(html.includes('canvas-animal-figure.js'));
  assert.ok(animalRenderer.includes('root.NavaAnimalFigureRenderer=drawAnimalFigure'));
  assert.ok(animalRenderer.includes('function drawTail(ctx,a,x,y,dir,s,t)'));
  assert.ok(animalRenderer.includes('function drawHeadAndProfileDetails(ctx,a,headX,headY,headR,dir,isProfile,s)'));
  assert.ok(animalRenderer.includes('function drawAnimalFigure(ctx,o)'));
  assert.ok(sandbox.includes('animalRendererBundle:event.data.animalRendererBundle'));
  assert.ok(sandbox.includes('root.NavaAnimalFigureRendererBundle'));
  assert.ok(animalRenderer.includes('root.NavaAnimalFigureRendererBundle='));
  assert.ok(mainScript.includes('حیوان‌ها را در کد مدل رسم نکن'));
});

test('NAVI routes character anatomy through the dedicated human and species-aware animal renderers', () => {
  assert.ok(mainScript.includes('characterRendererContract()'));
  assert.ok(mainScript.includes('humanRenderSpecs(plan)'));
  assert.ok(mainScript.includes('حیوان‌ها را در کد مدل رسم نکن'));
  assert.ok(mainScript.includes('مشخصات واقعی شخصیت را از نقشه استخراج کن'));
  assert.ok(mainScript.includes('species دقیق انگلیسی'));
  assert.ok(mainScript.includes('آناتومی را دستی نساز'));
  assert.ok(animalRenderer.includes('function drawHeadAndProfileDetails'));
  assert.ok(animalRenderer.includes("a.species==='fox'||a.species==='wolf'"));
  assert.ok(animalRenderer.includes('quadraticCurveTo'));
  assert.ok(animalRenderer.includes('drawTail(ctx,a'));
});

test('new figure renderers and isolated sandbox remain syntactically valid', () => {
  assert.doesNotThrow(() => new Function(humanRenderer));
  assert.doesNotThrow(() => new Function(animalRenderer));
  const characterRenderer = readFileSync(new URL('../canvas-human-character.js', import.meta.url), 'utf8');
  assert.doesNotThrow(() => new Function(characterRenderer));
  assert.doesNotThrow(() => new Function(sandbox));
});

test('storyboard establishes functional spatial blocking and grounded object placement across topics', () => {
  assert.ok(composition.includes('SPATIAL CONTRACT'));
  assert.ok(mainScript.includes('سطح کار، ابزار، ماده اولیه و ظرف'));
  assert.ok(composition.includes('موقعیت‌ها باید خودِ کنش را ممکن کنند'));
  assert.ok(mainScript.includes('نه ابزار معلق'));
  assert.ok(mainScript.includes('هدف کار نزدیک شانه و دست'));
  assert.ok(composition.includes('supportPoint={x,y}'));
});

test('storyboard locks topic-derived environment continuity and conditionally requires complete human anatomy', () => {
  assert.ok(mainScript.includes('ENVIRONMENT_BIBLE'));
  assert.ok(mainScript.includes('روابط مکانی محیط واقعی'));
  assert.ok(mainScript.includes('هیچ انسان، شیء یا محیط نامرتبطی اختراع نکن'));
  assert.ok(mainScript.includes('بدن واحد با دو دست و دو پا متصل'));
  assert.ok(mainScript.includes('دو پا متصل'));
  assert.ok(mainScript.includes('هیچ انسان، شیء یا محیط نامرتبطی اختراع نکن'));
});

test('hand-motion patch removes the complete original hand silhouette and both video previews share a dedicated output area', () => {
  const patchStart = mainScript.indexOf('function handMotionPatchInstruction');
  const patchEnd = mainScript.indexOf('function chefArmMotionInstruction', patchStart);
  const patchPrompt = mainScript.slice(patchStart, patchEnd);
  assert.ok(patchPrompt.includes('مچ، کف دست و تک‌تک انگشتان'));
  assert.ok(patchPrompt.includes('دستِ دوتایی'));
  assert.ok(patchPrompt.includes('کاملاً مات'));
  const outputStart = html.indexOf('<div class="story-video">');
  const outputEnd = html.indexOf('<div id="storyboardStatus"', outputStart);
  const outputArea = html.slice(outputStart, outputEnd);
  assert.ok(outputArea.includes('id="storyboardVideoPreview"'));
  assert.ok(outputArea.includes('id="storyboardMotionVideoPreview"'));
  assert.ok(outputArea.includes('id="storyboardMotionStatus"'));
  const motionPanel = html.slice(html.indexOf('<section class="panel motion-test">'));
  assert.ok(!motionPanel.includes('id="storyboardMotionVideoPreview"'));
});

test('storyboard repairs each incomplete scene independently before final validation', () => {
  assert.ok(mainScript.includes('async function repairInvalidStoryboardScenes'));
  assert.ok(mainScript.includes('function storyboardSceneIssue'));
  assert.ok(mainScript.includes('function extractStoryboardRepairObject'));
  assert.ok(mainScript.includes('اصلاح خودکار صحنه'));
  assert.ok(mainScript.includes('فقط همین صحنه را با حفظ ترتیب علت‌ومعلولی'));
  assert.ok(mainScript.includes('visualPrompt.trim().length<30'));
  assert.ok(mainScript.includes('await repairInvalidStoryboardScenes(userPrompt,story,auth)'));
  assert.ok(mainScript.includes('شناسه‌های رزروشده و غیرقابل استفاده'));
});

test('storyboard outline uses isolated structured graphic routing and repairs missing continuity', () => {
  assert.ok(mainScript.includes('graphicDesignPlan:true'));
  assert.ok(mainScript.includes('for(let attempt=0;attempt<2;attempt++)'));
  assert.ok(mainScript.includes('requiredAssets حداکثر'));
  assert.ok(mainScript.includes('continuity و requiredAssets و process'));
  assert.ok(worker.includes('const isGraphicDesignPlanRequest = input.graphicDesignPlan === true'));
  assert.ok(worker.includes('page === "graphicDesignPage" && auth.user.role === "owner"'));
  assert.ok(worker.includes('graphicTest: isGraphicTestRequest,'));
  assert.ok(worker.includes('graphicDesignPlan: isGraphicDesignPlanRequest,'));
  assert.ok(!worker.includes('graphicTest: isGraphicTestRequest || isGraphicDesignPlanRequest'));
  assert.match(worker,/isGraphicDesignPlanRequest && !isCanvasCodeRequest\s*\? \[pageContext,/);
  assert.ok(worker.includes('Never wrap it in a conversational reply'));
  assert.ok(mainScript.includes('NAVI_STORYBOARD_OUTLINE:'));
});


test('resolved female identities reject accidental masculine renderer traits', () => {
  const rendererStart = mainScript.indexOf('function humanRenderSpecs');
  const rendererEnd = mainScript.indexOf('const animalAspectCache', rendererStart);
  const renderer = mainScript.slice(rendererStart, rendererEnd);
  assert.ok(renderer.includes("const femaleDefaults=gender==='female'&&!imported"));
  assert.ok(renderer.includes("enumValue(faceCandidate,['oval','round','heart'],'oval')"));
  assert.ok(renderer.includes("['bald','receding','spiky','short'].includes(chosenHair)?defaultHair"));
  assert.ok(renderer.includes("femaleDefaults&&!requestedFacialHair?'none'"));
  assert.ok(renderer.includes("enumValue(noseCandidate,['small','straight'],'small')"));
  assert.ok(renderer.includes("enumValue(browCandidate,['thin','normal','arched'],'arched')"));
  assert.ok(renderer.includes('Character Lab imports and explicitly described traits remain authoritative'));
});

const {default: motionModule}=await import('../canvas-storyboard-motion.js');
const {validateSequence,assetKey,drawFrame}=motionModule;
test('storyboard process reports exact requiredAssets/input differences and repair guidance',()=>{
 const story={
  requiredAssets:[
   {name:'ماهیتابه',kind:'tool',reason:'برای پخت'},
   {name:'اجاق گاز',kind:'appliance',reason:'منبع حرارت'},
   {name:'آشپز',kind:'person',reason:'انجام‌دهنده کنش'}
  ],
  process:{
   actors:['آشپز'],
   inputs:[{name:'ماهیتابه',state:'خالی',mobility:'fixed',support:'اجاق گاز'},{name:'میز کار',state:'آماده',mobility:'fixed',support:null}],
   outputs:[{name:'نیمروی آماده',state:'پخته',visible:true,support:'ماهیتابه'}]
  }
 };
 const diagnostic=motionModule.processInventoryDiagnostics(story);
 assert.deepEqual(diagnostic.requiredWithoutInput,['اجاق گاز','آشپز']);
 assert.deepEqual(diagnostic.inputWithoutRequired,['میز کار']);
 assert.deepEqual(diagnostic.duplicateRequired,[]);
 assert.deepEqual(diagnostic.actorsInRequired,['آشپز']);
 assert.deepEqual(diagnostic.invalidSupports,[{name:'ماهیتابه',support:'اجاق گاز'}]);
 const guidance=motionModule.processRepairGuidance(story,'موجودی پایه باید دقیقاً تمام ورودی‌های تحلیل شده را داشته باشد.');
 for(const value of ['INITIAL_INVENTORY_REPAIR','اجاق گاز','آشپز','میز کار','process.inputs','process.actors','محصولات تازه','support','دست آشپز','fixed بودن دلیل حذف نیست'])assert.ok(guidance.includes(value),value);
 assert.throws(()=>motionModule.validateProcess(story),/ساختار process/);
 const valid=structuredClone(story);
 valid.requiredAssets=valid.requiredAssets.filter(a=>a.name!=='آشپز'&&a.name!=='اجاق گاز');
 valid.requiredAssets.push({name:'میز کار',kind:'surface',reason:'سطح قرارگیری ابزار'});
 valid.process.inputs[0].support='میز کار';
 assert.throws(()=>motionModule.validateProcess(valid),/ساختار process/);
 const invalidSupport=structuredClone(valid);
 invalidSupport.process.inputs[0].support='دست آشپز';
 assert.deepEqual(motionModule.processInventoryDiagnostics(invalidSupport).invalidSupports,[{name:'ماهیتابه',support:'دست آشپز'}]);
 assert.deepEqual(motionModule.processInventoryDiagnostics(invalidSupport).invalidSupports,[{name:'ماهیتابه',support:'دست آشپز'}]);
 const heldTool=structuredClone(valid);
 heldTool.process.inputs.push({name:'چاقو',state:'در دست آشپز',mobility:'movable',support:'آشپز'});
 heldTool.requiredAssets.push({name:'چاقو',kind:'tool',reason:'برای برش مواد'});
 assert.deepEqual(motionModule.processInventoryDiagnostics(heldTool).invalidSupports,[]);
});

const worktop={id:'surface',name:'work surface',kind:'object',depth:'front',position:{x:200,y:560,width:500,height:300},visualDescription:'work surface'};
const tool={id:'tool',name:'hand tool',kind:'object',depth:'front',position:{x:420,y:520,width:80,height:40},supportId:'surface',visualDescription:'tool'};
const material={id:'material',name:'material',kind:'object',depth:'front',position:{x:530,y:520,width:60,height:40},supportId:'surface',visualDescription:'raw material'};
const sceneIds=['first','second','third'],basePlan={entities:[worktop,tool,material],relations:[]};
const actor={actorId:'human',leftShoulder:{x:420,y:400},rightShoulder:{x:490,y:400},maxReach:210};
const sequenceInput=()=>({schema:'nava.visual.storyboard-motion.v1',scenes:[
 {id:'first',assetMotions:[{id:'tool',keyframes:[{t:0,x:460,y:540},{t:1,x:500,y:480}]}],grips:[{actorId:'human',hand:'rightHand',assetId:'tool',u:-.25,v:0,start:.2,end:1}]},
 {id:'second',assetMotions:[{id:'material',visualState:'finished',visualDescription:'finished material',stateAt:.6,keyframes:[{t:0,x:560,y:540},{t:1,x:580,y:530}]}]},
 {id:'third',assetMotions:[]}
]});
const compileSequence=(raw=sequenceInput())=>validateSequence(raw,basePlan,[worktop,tool,material],[actor],sceneIds);
test('director preserves each asset identity and carries final transforms forward without duplicate sprites',()=>{
 const seq=compileSequence();
 assert.equal(seq.initial.length,3);
 assert.equal(seq.frames.length,3);
 assert.ok(seq.frames.every(f=>f.entities.length===3&&new Set(f.entities.map(e=>e.id)).size===3));
 const initial=seq.initial.find(e=>e.id==='tool'),moved=seq.frames[0].entities.find(e=>e.id==='tool'),persistent=seq.frames[1].entities.find(e=>e.id==='tool');
 assert.equal(assetKey(initial),assetKey(moved));
 assert.equal(persistent.motion.keyframes[0].x,500);
 assert.equal(persistent.motion.keyframes[0].y,480);
 const transformed=seq.frames[1].entities.find(e=>e.id==='material');
 assert.equal(transformed.stateAt,.6);
 assert.equal(transformed.previousVisual.visualDescription,'raw material');
 assert.equal(seq.frames[2].entities.find(e=>e.id==='material').previousVisual,undefined);
 assert.equal(seq.assets.length,4,'only one new appearance requires additional asset generation');
});
test('director draws support before its dependent prop and switches sprite at the planned time',()=>{
 const seq=compileSequence(),calls=[],ctx={canvas:{width:1000,height:1000},save(){},restore(){},setTransform(){},clearRect(){},translate(){},rotate(){},drawImage(image){calls.push(image.id)}};
 const image=id=>({id,width:100,height:100});
 const base={environment:image('environment'),humans:[],props:[]};
 const frame={props:seq.frames[1].entities.map(entity=>({entity,image:image(entity.id+'-new'),previousImage:entity.previousVisual?image(entity.id+'-old'):null}))};
 drawFrame(ctx,base,frame,.3);
 assert.ok(calls.indexOf('surface-new')<calls.indexOf('tool-new'));
 assert.ok(calls.includes('material-old'));
 assert.ok(!calls.includes('material-new'));
 calls.length=0;drawFrame(ctx,base,frame,.8);
 assert.ok(calls.includes('material-new'));
 assert.ok(!calls.includes('material-old'));
});

test('storyboard actor blocking aligns a person behind the related work surface',()=>{
 assert.ok(mainScript.includes('function storyboardWorkSurface(plan,targetEntity,actorBox)'));
 assert.ok(mainScript.includes('const workSurface=storyboardWorkSurface(plan,targetEntity,box)'));
 assert.ok(mainScript.includes('box.x=Math.max(0,Math.min(1000-box.width,center-box.width/2))'));
 assert.ok(mainScript.includes('const directlyBehind=Boolean(plan.storyboard&&workSurface&&targetEntity'));
});

test('storyboard outline inventories every required physical asset and validates exact base-plan coverage',()=>{
 assert.ok(mainScript.includes('requiredAssets:[{name,kind,reason}]'));
 assert.ok(mainScript.includes('function validateStoryboardInventory(story,plan)'));
 assert.ok(mainScript.includes('entity.name برابر نام همان مورد'));
 assert.ok(mainScript.includes('validateStoryboardInventory(story,rawPlan)'));
 assert.ok(mainScript.includes('مواد اولیه و خوراکی‌ها'));
});
test('camera is selected by NAVI and reviewed against the original request',()=>{
 assert.ok(mainScript.includes('function validateStoryboardCamera(plan,userPrompt)'));
 assert.ok(mainScript.includes('validateStoryboardCamera(rawPlan,userPrompt)'));
 assert.ok(composition.includes('زاویه کاربر را حفظ کن'));
 assert.ok(!mainScript.includes('topView&&!requestedTopView'));
});
test('happy expressions keep both eyes fully open instead of rendering as semicircle arcs',()=>{
 const happyEyeArc="else if(a.eyeStyle==='happy'||a.mood==='happy')";
 assert.ok(!stageRenderer.includes(happyEyeArc));
 assert.ok(stageRenderer.includes("ctx.ellipse(ex,eyeY,rx,ry,0,0,Math.PI*2)"));
});
test('both design paths ask NAVI, not topic-specific code, to infer spatial relations',()=>{
 assert.ok(mainScript.includes('approveSpatialPlan(normalized,auth,userPrompt)'));
 assert.ok(mainScript.includes('approveSpatialPlan(plan,auth,userPrompt,story)'));
 assert.ok(mainScript.includes('requestSpatialReview(plan,auth,rawPrompt,[candidate])'));
 assert.ok(mainScript.includes('requestSpatialReview(baseAsset.plan,auth,userPrompt,reviewCanvases,story,samples)'));
 assert.ok(mainScript.includes('storyboardMotionReviewMontage(lockedStoryBase,frame,scene)'));
 assert.ok(mainScript.includes('const reviewMoments=[0,.5,1]'));
 assert.ok(mainScript.includes('placeSceneActor(id)'));
 assert.ok(!mainScript.includes('function storyboardLayout('));
 assert.ok(!mainScript.includes('stove.supportId=cookingSurface.id'));
});
test('generic anchors validate physical contact without modifying or classifying objects',()=>{
 const box=(x,y,width,height)=>({x,y,width,height});
 const entity=(id,position,placement,links={})=>({id,name:id,position,spatial:{placement,orientation:'upright relative to camera',reason:'planned contact'},...links});
 const valid={composition:{viewpoint:'three-quarter'},entities:[
  entity('ground',box(0,600,1000,400),'environment'),
  entity('surface',box(200,350,400,300),'supported',{supportId:'ground',supportPoint:{x:400,y:640}}),
  entity('container',box(300,280,150,90),'supported',{supportId:'surface',supportPoint:{x:370,y:355}}),
  entity('item',box(320,260,90,35),'contained',{supportId:'container',supportPoint:{x:360,y:285}}),
  entity('flying',box(100,50,80,40),'free')
 ],relations:[{subject:'container',relation:'on',object:'surface'}]};
 const before=JSON.stringify(valid);
 assert.equal(spatialApi.validateSpatialPlan(valid),valid);
 assert.equal(JSON.stringify(valid),before);
 const floated=structuredClone(valid);floated.entities[2].position.y=100;
 assert.throws(()=>spatialApi.validateSpatialPlan(floated),/نقطه تماس/);
 const missing=structuredClone(valid);delete missing.entities[2].supportId;
 assert.throws(()=>spatialApi.validateSpatialPlan(missing),/تکیه‌گاه/);
 const wrong=structuredClone(valid);wrong.relations[0].object='ground';
 assert.throws(()=>spatialApi.validateSpatialPlan(wrong),/همخوان/);
 const cycle=structuredClone(valid);cycle.entities[1].supportId='container';
 assert.throws(()=>spatialApi.validateSpatialPlan(cycle),/چرخه/);
});
test('NAVI review accepts schema-less but structurally complete gateway envelopes',()=>{
 assert.equal(spatialApi.validateSpatialReview({reply:JSON.stringify({verdict:'pass',issues:[]})}).verdict,'pass');
 assert.equal(spatialApi.validateSpatialReview({choices:[{message:{content:JSON.stringify({verdict:'pass',issues:[]})}}]}).verdict,'pass');
 assert.throws(()=>spatialApi.validateSpatialReview({reply:JSON.stringify({schema:'other.review.v1',verdict:'pass',issues:[]})}),/معتبر/);
});

test('storyboard process normalizes object-shaped outputs and keeps review focused on inputs and outputs',()=>{
 assert.ok(mainScript.includes('process.outputs=asList(process.outputs)'));
 assert.ok(mainScript.includes("Array.isArray(p.outputs)?p.outputs:p.outputs&&typeof p.outputs==='object'?[p.outputs]:[]"));
 assert.ok(mainScript.includes('بررسی حرکت و جزئیات جابه‌جایی در این مرحله الزامی نیست'));
 assert.ok(!mainScript.includes('StoryMotion.validateProcessSequence(story,baseAsset.plan,baseAsset.sprites,seq,raw)'));
 assert.ok(mainScript.includes('async function requestSpatialReview('));
 assert.ok(mainScript.includes('window.NavaCanvasCompositionBrain.validateSpatialReview(data)'));
});
test('NAVI review rejects negative, contradictory and malformed reports',()=>{
 const schema='nava.visual.spatial-review.v1';
 assert.equal(spatialApi.validateSpatialReview({reply:JSON.stringify({schema,verdict:'pass',issues:[]})}).verdict,'pass');
 assert.throws(()=>spatialApi.validateSpatialReview({schema,verdict:'revise',issues:['floating item']}),e=>e.spatialRejected===true&&/floating item/.test(e.message));
 assert.throws(()=>spatialApi.validateSpatialReview({schema,verdict:'pass',issues:['floating item']}),/معتبر/);
 assert.throws(()=>spatialApi.validateSpatialReview({reply:'looks good'}),/معتبر/);
});

test('duplicate animal renderer IDs are repaired deterministically without colliding with human IDs', () => {
 const match=mainScript.match(/function uniqueAnimalRenderEntities\(entities,isAnimal\)\s*\{[\s\S]*?\n\}/);
 assert.ok(match,'animal renderer identity normalizer exists');
 const normalize=new Function(match[0]+'; return uniqueAnimalRenderEntities;')();
 const entities=[
  {id:'actor-1',kind:'human'},
  {id:'wolf-1',kind:'animal',name:'گرگ اول'},
  {id:'wolf-1',kind:'animal',name:'گرگ دوم'},
  {id:'wolf-1-2',kind:'animal',name:'روباه'},
  {id:'',kind:'animal',name:'خرگوش'}
 ];
 const animals=normalize(entities,e=>e.kind==='animal');
 assert.deepEqual(animals.map(e=>e.id),['wolf-1','wolf-1-2','wolf-1-2-2','animal-4']);
 assert.equal(new Set(animals.map(e=>e.id)).size,animals.length);
 assert.ok(!animals.some(e=>e.id==='actor-1'));
 assert.equal(entities[2].id,'wolf-1','source plan remains unchanged');
});


test('food egg is never classified as a chicken and unrequested animals are removed', () => {
 const normalizerStart=mainScript.indexOf('function normalizeAnimalText(value)');
 const aliasesStart=mainScript.indexOf('const animalAliases={',normalizerStart);
 const speciesStart=mainScript.indexOf('function speciesMatches(value)',aliasesStart);
 const humanStart=mainScript.indexOf('function isHumanEntity(entity)',speciesStart);
 assert.ok(normalizerStart>=0&&aliasesStart>normalizerStart&&speciesStart>aliasesStart&&humanStart>speciesStart);
 const helpers=mainScript.slice(normalizerStart,aliasesStart)+mainScript.slice(aliasesStart,speciesStart)+mainScript.slice(speciesStart,humanStart);
 const api=new Function(helpers+'; return {speciesMatches,animalEntitySpecies,isAnimalEntity,requestedAnimalCounts,reconcileAnimalPlan};')();
 assert.equal(api.speciesMatches('تخم مرغ').length,0);
 assert.equal(api.speciesMatches('سفیده تخم مرغ و زرده تخم مرغ').length,0);
 assert.equal(api.requestedAnimalCounts('آشپز در حال درست کردن نیمرو').size,0);
 const plan={
  entities:[
   {id:'chef',name:'آشپز',kind:'human'},
   {id:'egg',name:'تخم مرغ',kind:'ingredient'},
   {id:'stove',name:'اجاق',kind:'appliance'},
   {id:'ghost-chicken',name:'مرغ',kind:'animal'}
  ],
  relations:[
   {subject:'chef',object:'stove',relation:'uses'},
   {subject:'egg',object:'stove',relation:'cooks-on'},
   {subject:'ghost-chicken',object:'chef',relation:'near'}
  ]
 };
 const clean=api.reconcileAnimalPlan(plan,'آشپز در حال درست کردن نیمرو');
 assert.deepEqual(clean.entities.map(e=>e.id),['chef','egg','stove']);
 assert.equal(clean.relations.length,2);
 assert.equal(plan.entities.length,4,'source plan is not mutated');
 const requested=api.reconcileAnimalPlan(plan,'آشپز و یک مرغ در آشپزخانه');
 assert.ok(requested.entities.some(e=>e.id==='ghost-chicken'),'explicitly requested chicken is preserved');
});

test('animal filtering is applied to both single-frame and storyboard plans', () => {
 assert.ok(mainScript.includes('reconcileAnimalPlan(validated,animalPrompt===null?userPrompt:animalPrompt)'));
 assert.ok(mainScript.includes('const animalSafePlan=reconcileAnimalPlan(rawPlan,userPrompt)'));
 assert.ok(mainScript.includes('حیوان یا جانور را فقط در صورت درخواست صریح کاربر وارد نقشه کن'));
 assert.ok(mainScript.includes('تخم‌مرغ» مادهٔ غذایی است، نه مرغ زنده'));
});


// Regression coverage for canonical spatial support references across all scene topics.
test('spatial plan normalization promotes NAVI-declared nested support references', () => {
  const plan = {
    schema: 'nava.visual.scene-plan.v1',
    subject: 'object',
    composition: { viewpoint: 'three-quarter' },
    entities: [
      { id: 'surface', name: 'surface', position: { x: 100, y: 500, width: 700, height: 100 }, depth: 'middle', spatial: { placement: 'environment', orientation: 'horizontal', reason: 'work surface' } },
      { id: 'pan', name: 'pan', position: { x: 250, y: 430, width: 300, height: 100 }, depth: 'front', spatial: { placement: 'supported', orientation: 'upright', reason: 'rests on surface', supportId: 'surface', supportPoint: { x: 400, y: 500 } } }
    ],
    relations: [{ subject: 'pan', relation: 'rests_on', object: 'surface' }]
  };
  const normalized = spatialApi.normalizeSpatialPlan(plan);
  assert.equal(normalized.entities[1].supportId, 'surface');
  assert.deepEqual(normalized.entities[1].supportPoint, { x: 400, y: 500 });
  assert.doesNotThrow(() => spatialApi.validateSpatialPlan(normalized));
});

test('spatial plan normalization resolves a single explicit contact relation and derives its shared point', () => {
  const plan = {
    subject: 'object',
    composition: { viewpoint: 'side' },
    entities: [
      { id: 'table', name: 'table', position: { x: 100, y: 500, width: 700, height: 100 }, depth: 'middle', spatial: { placement: 'environment', orientation: 'horizontal', reason: 'support surface' } },
      { id: 'cup', name: 'cup', position: { x: 300, y: 450, width: 100, height: 100 }, depth: 'front', spatial: { placement: 'supported', orientation: 'upright', reason: 'rests on table' } }
    ],
    relations: [{ subject: 'cup', relation: 'on', object: 'table' }]
  };
  const normalized = spatialApi.normalizeSpatialPlan(plan);
  assert.equal(normalized.entities[1].supportId, 'table');
  assert.deepEqual(normalized.entities[1].supportPoint, { x: 350, y: 525 });
  assert.doesNotThrow(() => spatialApi.validateSpatialPlan(normalized));
});

test('spatial plan normalization does not invent an absent support relationship', () => {
  const plan = {
    subject: 'object',
    composition: { viewpoint: 'side' },
    entities: [
      { id: 'cup', name: 'cup', position: { x: 300, y: 450, width: 100, height: 100 }, depth: 'front', spatial: { placement: 'supported', orientation: 'upright', reason: 'rests somewhere' } }
    ],
    relations: []
  };
  const normalized = spatialApi.normalizeSpatialPlan(plan);
  assert.equal(normalized.entities[0].supportId, undefined);
  assert.throws(() => spatialApi.validateSpatialPlan(normalized), /تکیه‌گاه\/دارنده معتبر نیست/);
});

test('spatial errors expose missing fields and exact coordinate intersection for NAVI repair',()=>{
 const box=(x,y,width,height)=>({x,y,width,height});
 const e=(id,position,spatial,links={})=>({id,name:id,position,spatial,...links});
 const orientation={placement:'environment',orientation:'horizontal',reason:'fixed'};
 const plan={composition:{viewpoint:'three-quarter'},entities:[
  e('kitchen_interior',box(0,0,1000,1000),undefined),
  e('wooden_counter',box(200,500,700,400),{placement:'environment',orientation:'horizontal'}),
  e('morghaneh',box(300,450,50,80),{...orientation,placement:'supported'},{supportId:'wooden_counter',supportPoint:{x:990,y:50}}),
  e('kafگیر',box(50,150,60,90),{...orientation,placement:'supported'},{supportId:'wooden_counter',supportPoint:{x:80,y:200}})
 ],relations:[]};
 assert.throws(()=>spatialApi.validateSpatialPlan(plan),error=>{
  for(const key of ['kitchen_interior','wooden_counter','spatial.placement','spatial.orientation','spatial.reason','morghaneh','kafگیر','x=[300,350]','y=[500,530]','بدون اشتراک'])assert.ok(error.message.includes(key),key);
  return true;
 });
});

test('model spatial revision preserves inventory and identity, rejects missing/duplicate ids and does not invent geometry',()=>{
 const ground={id:'ground',name:'floor',kind:'environment',position:{x:0,y:500,width:1000,height:500},depth:'background',spatial:{placement:'environment',orientation:'horizontal',reason:'floor'}};
 const person={id:'actor',name:'person',kind:'person',position:{x:300,y:0,width:300,height:400},depth:'middle',spatial:{placement:'supported',orientation:'upright',reason:'standing'},supportId:'ground',supportPoint:{x:400,y:400},character:{profile:'front',shirtColor:'#123456'},parts:['head','body']};
 const plan={schema:'nava.visual.scene-plan.v1',subject:'person',composition:{viewpoint:'front',lighting:'day'},entities:[ground,person],relations:[{subject:'actor',relation:'on',object:'ground'}],requiredAssets:[{name:'person'}],storyboard:true};
 const revision={schema:plan.schema,composition:{viewpoint:'side'},entities:[ground,{...person,name:'wrong',kind:'animal',position:{x:300,y:140,width:300,height:400},supportPoint:{x:400,y:520},character:{profile:'left',shirtColor:'#ffffff'}}],relations:plan.relations};
 const result=spatialApi.mergeSpatialRevision(plan,revision);
 assert.deepEqual(result.entities[1].position,revision.entities[1].position);
 assert.equal(result.entities[1].name,'person');assert.equal(result.entities[1].kind,'person');
 assert.equal(result.entities[1].character.shirtColor,'#123456');assert.equal(result.entities[1].character.profile,'left');
 assert.deepEqual(result.entities[1].parts,person.parts);
 assert.deepEqual(result.requiredAssets,plan.requiredAssets);assert.equal(result.storyboard,true);
 assert.equal(result.composition.lighting,'day');assert.doesNotThrow(()=>spatialApi.validateSpatialPlan(result));
 assert.equal(plan.entities[1].position.y,0);
 assert.throws(()=>spatialApi.mergeSpatialRevision(plan,{...revision,entities:[ground]}),/کامل/);
 assert.throws(()=>spatialApi.mergeSpatialRevision(plan,{...revision,entities:[ground,ground]}),/شناسه/);
 const unchanged=spatialApi.mergeSpatialRevision(plan,{...revision,entities:[ground,person]});
 assert.throws(()=>spatialApi.validateSpatialPlan(unchanged),/نقطه تماس/);
});

test('spatial vision review retries oversized or failed preview uploads without dropping scenes',()=>{
 assert.ok(mainScript.includes("for(const profile of [{tile:480,quality:.58},{tile:320,quality:.42}])"));
 assert.ok(mainScript.includes("sample.width=profile.tile*pair.length;sample.height=profile.tile"));
 assert.ok(mainScript.includes("if(response.status!==413)break"));
 assert.ok(mainScript.includes("دو اندازه کم‌حجم‌تر امتحان شد"));
 assert.ok(mainScript.includes("const perImage=canvases.length>3?2:1"));
 assert.ok(mainScript.includes("pair.forEach((source,index)=>sampleCtx.drawImage(source,profile.tile*index,0,profile.tile,profile.tile))"));
});

test('both paths use actual rejected map for NAVI revision before independent review',()=>{
 assert.ok(mainScript.includes('NAVI_SPATIAL_REPAIR:'));
 assert.ok(mainScript.includes("fitSpatialMessage(head,'نقشه ردشده: ',projection)"));
 assert.ok(mainScript.includes('brain.mergeSpatialRevision(plan,raw)'));
 assert.ok(mainScript.includes('const expectedIds=plan.entities.map(e=>e.id)'));
 assert.ok(mainScript.includes('for(let attempt=0;attempt<2;attempt++)'));
 assert.ok(mainScript.includes('validateVisualPlan(revised)'));
 assert.ok(mainScript.includes('brain.validateSpatialPlan(revised)'));
 assert.ok(mainScript.includes('catch(error){plan=await requestSpatialRevision(plan,error,auth,userPrompt,story);}'));
 assert.ok(mainScript.includes('await requestSpatialReview(plan,auth,userPrompt,[],story)'));
 assert.ok(mainScript.includes('depth,storyboardRole,parts,character,spatial:{placement,orientation,reason}'));
});

// Exercise the actual inline parser, validator, retry prompt and message budget,
// rather than duplicating their implementation in the test fixture.
const scenePlanHelpers=(()=>{
 const take=(a,b)=>{const start=mainScript.indexOf(a),end=mainScript.indexOf(b,start);assert.ok(start>=0&&end>start,a);return mainScript.slice(start,end)};
 const constants=mainScript.match(/const SCENE_ENTITY_LIMIT=[^;]+;/)[0];
 const code=constants+'\n'+take('function spatialContractText()', 'function makeAnalysisInstruction(')+take('function extractVisualPlan(', '// Backend returns the provider diagnostic')+
  take('function fitSpatialMessage(', '// The same isolated NAVI reviewer')+
  take('function compactCanvasPlan(', 'function characterRendererContract()')+
  take('function normalizeAnimalText(', 'const animalAliases=')+
  take('function storyboardAssetKey(', 'function validateStoryboardCamera(');
 return new Function('window',code+';return {extractVisualPlan,validateVisualPlan,makePlanRepairInstruction,fitSpatialMessage,validateStoryboardInventory,storyboardInventoryDiagnostics,storyboardInventoryRepairGuidance,SCENE_ENTITY_LIMIT,STORYBOARD_ASSET_LIMIT}')( {NavaCanvasCompositionBrain:spatialApi} );
})();
function structuralFixture(count){
 return {schema:'nava.visual.scene-plan.v1',subject:'workshop',composition:{viewpoint:'three-quarter'},entities:Array.from({length:count},(_,i)=>({id:'entity-'+i,name:'component '+i,kind:'object',visualDescription:'independent physical object',position:{x:50+i*25,y:400,width:100,height:100},depth:'middle',spatial:{placement:'environment',orientation:'horizontal',reason:'fixed'}})),relations:count>=2?[{subject:'entity-1',object:'entity-0',relation:'near'}]:[]};
}
test('scene plan diagnostics distinguish invalid JSON or schema, missing array and actual counts',()=>{
 const {extractVisualPlan,validateVisualPlan,SCENE_ENTITY_LIMIT}=scenePlanHelpers;
 const p=structuralFixture(11);
 assert.equal(extractVisualPlan({reply:JSON.stringify({payload:{basePlan:p}})}).entities.length,11);
 const {schema,...unlabelled}=p;
 assert.equal(validateVisualPlan(extractVisualPlan(unlabelled)).schema,schema);
 assert.equal(extractVisualPlan({...unlabelled,schema:'wrong.schema'}),null);
 assert.equal(extractVisualPlan('prefix '+JSON.stringify({plan:p})+' suffix').entities.length,11);
 assert.equal(extractVisualPlan({schema:p.schema,payload:{plan:p}}).entities.length,11);
 assert.throws(()=>validateVisualPlan(extractVisualPlan({reply:'not JSON'})),/schema=.*JSON معتبر/);
 assert.throws(()=>validateVisualPlan({schema:p.schema}),/آرایه entities/);
 assert.throws(()=>validateVisualPlan(structuralFixture(0)),/فقط 0 جزء/);
 assert.throws(()=>validateVisualPlan(structuralFixture(1)),/فقط 1 جزء/);
 assert.doesNotThrow(()=>validateVisualPlan(p),'the old arbitrary ten-item limit no longer rejects a valid plan');
 assert.doesNotThrow(()=>validateVisualPlan(structuralFixture(SCENE_ENTITY_LIMIT)));
 assert.throws(()=>validateVisualPlan(structuralFixture(SCENE_ENTITY_LIMIT+1)),new RegExp('نقشه '+(SCENE_ENTITY_LIMIT+1)+' جزء'));
 const outside=structuralFixture(2);outside.entities[1].position={x:720,y:100,width:400,height:500};
 assert.throws(()=>validateVisualPlan(outside),/جزء «component 1» معتبر نیست .*x=720.*width=400/);
 const missing=structuralFixture(2);delete missing.entities[1].position;
 assert.throws(()=>validateVisualPlan(missing),/جزء «component 1» معتبر نیست .*position موجود نیست/);
});
test('expanded capacity preserves every required asset independently rather than slicing inventory',()=>{
 const {validateVisualPlan,validateStoryboardInventory,STORYBOARD_ASSET_LIMIT}=scenePlanHelpers;
 const p=structuralFixture(STORYBOARD_ASSET_LIMIT+2);
 const story={requiredAssets:p.entities.slice(2).map(e=>({name:e.name,kind:e.kind,reason:'needed in sequence'}))};
 assert.equal(validateVisualPlan(p),p);
 assert.equal(validateStoryboardInventory(story,p),p);
 assert.throws(()=>validateStoryboardInventory(story,{...p,entities:p.entities.slice(0,-1)}),/موجودی پایه ناقص/);
});
test('storyboard inventory errors identify bad fields and give NAVI a targeted repair contract',()=>{
 const {storyboardInventoryDiagnostics,storyboardInventoryRepairGuidance}=scenePlanHelpers;
 const story={
  requiredAssets:[
   {name:'تخم مرغ',kind:'ingredient',reason:'ماده اولیه نیمرو'},
   {name:'تخم‌مرغ',kind:'ingredient',reason:'برای شکستن در تابه'},
   {name:'ماهیتابه',kind:'',reason:'برای پخت'},
   {name:'اجاق گاز',kind:'appliance'}
  ],
  process:{inputs:[
   {name:'تخم مرغ',state:'خام',mobility:'movable',support:'ماهیتابه'},
   {name:'ماهیتابه',state:'خالی',mobility:'fixed',support:'اجاق گاز'},
   {name:'اجاق گاز',state:'خاموش',mobility:'fixed',support:null}
  ]}
 };
 const issues=storyboardInventoryDiagnostics(story);
 assert.equal(issues.length,3);
 assert.match(issues[0].problem,/تکراری/);
 assert.match(issues[1].problem,/kind/);
 assert.match(issues[2].problem,/reason/);
 const guidance=storyboardInventoryRepairGuidance(story,new Error('موجودی پایه نامعتبر است'));
 for(const value of ['STORYBOARD_INVENTORY_REPAIR','name و kind و reason','تخم مرغ','ماهیتابه','اجاق گاز','process.inputs','نام تکراری'])assert.ok(guidance.includes(value),value);
 assert.ok(guidance.length<4200);
});
test('full-plan repair sends the actual rejected reply and exact validation issue without losing required inventory',()=>{
 const {makePlanRepairInstruction}=scenePlanHelpers;
 const partial=structuralFixture(1),error=new Error('نقشه فقط 1 جزء واقعی دارد');
 const story={title:'workshop',continuity:'same scene',requiredAssets:[{name:'specific essential item',kind:'object',reason:'used'}],scenes:[{id:'one',action:'prepare',visualPrompt:'room'},{id:'two',action:'use item',visualPrompt:'room'}]};
 const message=makePlanRepairInstruction('نمای سه رخ',error,{reply:JSON.stringify(partial)},story);
 for(const value of ['NAVI_PLAN_REPAIR','نقشه فقط 1 جزء','specific essential item','entity-0','"entityCount":1','nava.visual.scene-plan.v1','نمای سه رخ','"id":"two"','x+width<=1000','مرکز شخصیت را به‌عنوان x/y استفاده نکن'])assert.ok(message.includes(value),value);
 assert.ok(message.length<=11800);
 const malformed=makePlanRepairInstruction('موضوع',new Error('JSON معتبر نیست'),{reply:'the broken response'});
 assert.ok(malformed.includes('the broken response'));assert.ok(malformed.includes('JSON معتبر نیست'));
 const huge=makePlanRepairInstruction('موضوع',new Error('wrong schema'),{reply:'a'.repeat(50000)},story);
 assert.ok(huge.length<=11800);assert.ok(huge.includes('[ادامه پاسخ طولانی حذف شد]'));
});
test('spatial message fitting preserves all entities, identifiers and relations even at larger capacity',()=>{
 const {fitSpatialMessage,SCENE_ENTITY_LIMIT}=scenePlanHelpers;
 const p=structuralFixture(SCENE_ENTITY_LIMIT);
 p.entities.forEach(e=>{e.visualDescription='d'.repeat(300);e.spatial.orientation='o'.repeat(240);e.spatial.reason='r'.repeat(240)});
 p.relations=Array.from({length:40},(_,i)=>({subject:'entity-'+(i%SCENE_ENTITY_LIMIT),object:'entity-'+((i+1)%SCENE_ENTITY_LIMIT),relation:'near',meaning:'m'.repeat(180)}));
 const msg=fitSpatialMessage('header','نقشه: ',p),body=JSON.parse(msg.split('نقشه: ').at(-1));
 assert.ok(msg.length<=11800);
 assert.deepEqual(body.entities.map(e=>e.id),p.entities.map(e=>e.id));
 assert.deepEqual(body.relations.map(r=>[r.subject,r.object,r.relation]),p.relations.map(r=>[r.subject,r.object,r.relation]));
});

test('eight-asset cooking storyboard repairs only changed geometry, preserves identities, and requires independent review',async()=>{
 const schema='nava.visual.scene-plan.v1',patchSchema='nava.visual.spatial-revision.v1';
 const source=(a,b)=>{const start=mainScript.indexOf(a),end=mainScript.indexOf(b,start);assert.ok(start>=0&&end>start,a);return mainScript.slice(start,end)};
 const code=mainScript.match(/const SCENE_ENTITY_LIMIT=[^;]+;/)[0]+source('function spatialContractText()', 'function makeAnalysisInstruction(')+source('function extractVisualPlan(', 'async function requestNaviAnalysis(')+source('function compactCanvasPlan(', 'function characterRendererContract()');
 const environment={id:'room',name:'آشپزخانه',kind:'environment',visualDescription:'room',position:{x:0,y:0,width:1000,height:1000},depth:'background',spatial:{placement:'environment',orientation:'upright',reason:'room'}};
 const counter={id:'counter',name:'پیشخوان',kind:'object',visualDescription:'counter',position:{x:100,y:500,width:800,height:400},depth:'middle',spatial:{placement:'environment',orientation:'horizontal',reason:'fixed work surface'}};
 const support=(id,name,x,w)=>({id,name,kind:'object',visualDescription:name,position:{x,y:470,width:w,height:80},depth:'front',spatial:{placement:'supported',orientation:'horizontal',reason:'on counter'},supportId:'counter',supportPoint:{x:x+w/2,y:520}});
 const chef={id:'chef',name:'آشپز',kind:'person',visualDescription:'chef',position:{x:340,y:80,width:320,height:810},depth:'middle',spatial:{placement:'supported',orientation:'upright',reason:'standing'},supportId:'room',supportPoint:{x:500,y:880},character:{profile:'front',shirtColor:'#123456'},parts:['head','body']};
 const assets=[counter,support('stove','اجاق‌گاز',180,190),support('pan','ماهیتابه',180,95),support('egg','تخم‌مرغ',390,55),support('butter','کره',455,65),support('bowl','کاسه',535,90),support('spatula','کاردک',640,65),support('plate','بشقاب',720,100)];
 // All eight distinct physical assets plus the actor and room must remain.
 const good={schema,subject:'پخت نیمرو',composition:{viewpoint:'front',lighting:'day'},entities:[environment,chef,...assets],relations:[{subject:'chef',relation:'on',object:'room'},...assets.slice(1).map(e=>({subject:e.id,object:'counter',relation:'on'}))],requiredAssets:assets.map(e=>({name:e.name,kind:e.kind})),storyboard:true};
 const bad=structuredClone(good);
 bad.entities.find(e=>e.id==='egg').supportPoint={x:999,y:50};
 delete bad.entities.find(e=>e.id==='pan').spatial;
 const story={title:'پخت نیمرو',requiredAssets:good.requiredAssets,process:{goal:'پخت و سرو نیمرو',actors:['آشپز']},scenes:['s1','s2','s3','s4'].map((id,i)=>({id,action:['ذوب کره','شکستن تخم‌مرغ','پخت','سرو'][i]}))};
 const correction={schema:patchSchema,updates:[{id:'egg',supportPoint:good.entities.find(e=>e.id==='egg').supportPoint},{id:'pan',spatial:good.entities.find(e=>e.id==='pan').spatial}]};
 const pass={schema:'nava.visual.spatial-review.v1',verdict:'pass',issues:[]};
 const reply=raw=>({success:true,reply:typeof raw==='string'?raw:JSON.stringify(raw),provider:{name:'gemini'}});
 const create=replies=>{
  const calls=[];
  const fetch=async(_url,init)=>{calls.push(JSON.parse(init.body));const data=replies[calls.length-1];assert.ok(data,'unexpected extra model call');return {status:200,ok:true,json:async()=>data};};
  const funcs=new Function('window','fetch','API','DESIGN_BUILD','setStatus','setStoryboardStatus',code+';return {requestSpatialRevision,approveSpatialPlan,requestSpatialReview,extractSpatialPatch}')({NavaCanvasCompositionBrain:spatialApi},fetch,'https://example.invalid','1127',()=>{},()=>{});
  return {calls,...funcs};
 };
 const before=JSON.stringify(bad);
 // Reproduce the reported old failure: a partial response labelled full map.
 const incomplete={schema,composition:{viewpoint:'front'},entities:[good.entities.find(e=>e.id==='egg')],relations:good.relations};
 const run=create([reply(incomplete),reply(correction),reply(pass)]);
 const final=await run.approveSpatialPlan(bad,'fixture-token','پخت نیمرو',story);
 assert.equal(run.calls.length,3);
 assert.deepEqual(run.calls[0].spatialRevisionEntityIds,good.entities.map(e=>e.id));
 assert.ok(run.calls[0].graphicDesignPlan&&run.calls[0].message.startsWith('NAVI_SPATIAL_REPAIR:'));
 assert.match(run.calls[1].message,/خطای دقیق آخرین اصلاح/);
 assert.match(run.calls[1].message,/NAVI اصلاح کامل نقشه فضایی را تحویل نداد/);
 assert.match(run.calls[2].message,/^NAVI_SPATIAL_REVIEW:/);
 assert.ok(run.calls[2].graphicDesignPlan);
 assert.deepEqual(final.entities,good.entities);
 assert.deepEqual(final.requiredAssets,good.requiredAssets);
 assert.equal(final.spatialReviewed,true);
 assert.equal(JSON.stringify(bad),before);
 assert.doesNotThrow(()=>spatialApi.validateSpatialPlan(final));
 // Explicit patch after a real semantic revise still requires another review.
 const semantic=create([reply({schema:pass.schema,verdict:'revise',issues:['جهت آشپز اصلاح شود']}),reply({schema:patchSchema,updates:[{id:'chef',profile:'left'}]}),reply(pass)]);
 const moved=await semantic.approveSpatialPlan(good,'fixture-token','پخت نیمرو',story);
 assert.equal(semantic.calls.length,3);
 assert.equal(moved.entities.find(e=>e.id==='chef').character.profile,'left');
 assert.equal(moved.entities.find(e=>e.id==='chef').character.shirtColor,'#123456');
 // A plain conversational approval is retried once, not accepted.
 const malformedReview=create([reply('همه چیز خوب است'),reply(pass)]);
 await malformedReview.requestSpatialReview(good,'fixture-token','پخت نیمرو',[],story);
 assert.equal(malformedReview.calls.length,2);
 const invalidReview=create([reply('خوب است'),reply('تأیید شد')]);
 await assert.rejects(invalidReview.requestSpatialReview(good,'fixture-token','پخت نیمرو',[],story),e=>e.spatialDiagnostic.attempts.length===2);
 // A partial patch that does not resolve actual issues must still fail validation.
 const half={schema:patchSchema,updates:[correction.updates[0]]};
 const failed=create([reply(half),reply(half)]);
 await assert.rejects(failed.approveSpatialPlan(bad,'fixture-token','پخت نیمرو',story),e=>{
  assert.equal(e.spatialDiagnostic.stage,'storyboard-spatial-revision');
  assert.equal(e.spatialDiagnostic.attempts.length,2);
  assert.match(e.spatialDiagnostic.attempts[0].error,/ماهیتابه/);
  assert.equal(e.spatialDiagnostic.expectedEntityIds.length,10);
  assert.ok(e.spatialDiagnostic.attempts[0].rawReply.includes('egg'));
  return true;
 });
 assert.equal(failed.calls.length,2);
 assert.throws(()=>spatialApi.mergeSpatialPatch(good,{schema:patchSchema,updates:[{id:'fake',depth:'front'}]}),/شناسه/);
 assert.throws(()=>spatialApi.mergeSpatialPatch(good,{schema:patchSchema,updates:[{id:'egg',name:'other'}]}),/هویت/);
 assert.throws(()=>spatialApi.mergeSpatialPatch(good,{schema:patchSchema,updates:[{id:'egg',depth:'front'},{id:'egg',depth:'middle'}]}),/تکراری/);
 assert.throws(()=>spatialApi.mergeSpatialPatch(good,{schema:patchSchema,updates:[]}),/هیچ تغییر واقعی/);
 assert.throws(()=>spatialApi.mergeSpatialPatch(good,{schema:patchSchema,updates:[{id:'egg',position:{x:-2,y:0,width:20,height:20}}]}),/کادر/);
 assert.equal(run.extractSpatialPatch({reply:'prefix '+JSON.stringify(correction)+' suffix'}).schema,patchSchema);
});

test('1127 rejected cooking analysis is repaired in place before base planning, with actual review findings and all support references',async()=>{
 const source=(a,b)=>{const start=mainScript.indexOf(a),end=mainScript.indexOf(b,start);assert.ok(start>=0&&end>start,a);return mainScript.slice(start,end)};
 const code=mainScript.match(/const SCENE_ENTITY_LIMIT=[^;]+;/)[0]+source('function extractSpatialPatch(', '// Repair malformed geometry')+source('function extractStoryboard(value)', 'function displayStoryboardProcess(')+source('function normalizeAnimalText(', 'function animalEntitySpecies(')+source('function storyboardAssetKey(', 'function validateStoryboardInventory(');
 const ids=['scene_1','scene_2','scene_3'],actor='آشپز',pan='ماهی تابه',egg='تخم مرغ',oil='روغن',spatula='کاردک',plate='بشقاب',stove='اجاق گاز',counter='پیشخوان';
 const end=(name,state,support)=>({name,state,visible:true,support});
 const input=(name,state,mobility,support)=>({name,state,mobility,support});
 const asset=name=>({name,kind:'object',reason:'ضروری برای فرایند'});
 const assets=[egg,pan,oil,spatula,plate];
 const story={schema:'nava.visual.storyboard.v1',title:'پخت نیمرو توسط آشپز',continuity:'SUBJECT_BIBLE آشپز با لباس ثابت. ENVIRONMENT_BIBLE پیشخوان استیل و فضای آشپزخانه. VISUAL_STYLE نور طبیعی و سبک واقع‌گرایانه.',requiredAssets:assets.map(asset),
  scenes:ids.map((id,i)=>({id,title:['روغن','شکستن تخم مرغ','سرو'][i],action:['آشپز روغن را در ماهی تابه روی اجاق می‌ریزد.','آشپز تخم مرغ را در ماهی تابه می‌شکند.','آشپز نیمرو را با کاردک به بشقاب روی پیشخوان منتقل می‌کند.'][i],visualPrompt:'نمای سینمایی ثابت از کنش آشپز در آشپزخانه با نور طبیعی و پیشخوان استیل.'})),
  process:{goal:'تهیه و سرو نیمرو',actors:[actor],inputs:[input(egg,'خام','movable',null),input(pan,'روی شعله','fixed',null),input(oil,'در بطری','movable',null),input(spatula,'تمیز','movable',null),input(plate,'خالی','fixed',null)],created:[{name:'نیمرو',scene:ids[2]}],
   steps:[{id:ids[0],uses:[actor,pan,oil],changes:[pan,oil],end:[end(pan,'داغ',null),end(oil,'در تابه',pan)]},{id:ids[1],uses:[actor,egg,pan],changes:[egg,pan],end:[end(egg,'شکسته',pan),end(pan,'حاوی تخم مرغ',null)]},{id:ids[2],uses:[actor,pan,spatula,plate],changes:[pan,spatula,plate,'نیمرو'],end:[end(pan,'خالی',null),end(spatula,'در دست',actor),end(plate,'حاوی نیمرو',null),end('نیمرو','آماده سرو',plate)]}],outputs:[end(plate,'حاوی نیمرو',null)]}};
 const issues=['اجاق گاز به عنوان ابزار/سطح تکیه‌گاه اولیه ماهی‌تابه در بخش ورودی‌ها و دارایی‌های لازم ثبت نشده است.','سطح تکیه‌گاه مشخص (مانند پیشخوان یا میز) برای بشقاب و ماهی‌تابه در حالت اولیه و نهایی تعیین نشده است.'];
 const review=(verdict,issues=[])=>({schema:'nava.visual.spatial-review.v1',verdict,issues});
 const revision={schema:'nava.visual.process-revision.v1',requiredAssets:[...story.requiredAssets,asset(stove),asset(counter)],process:structuredClone(story.process)};
 revision.process.inputs.push(input(stove,'آماده','fixed',counter),input(counter,'ثابت','fixed',null));
 for(const item of revision.process.inputs)if(item.name!==counter)item.support=item.name===pan?stove:counter;
 for(const step of revision.process.steps)for(const e of step.end){if(e.name===pan)e.support=stove;if(e.name===plate)e.support=counter;}
 revision.process.steps[2].uses.push(egg);
 revision.process.steps[2].changes.push(egg);
 revision.process.steps[2].end.push(end(egg,'نیمرو پخته شده',plate));
 revision.process.outputs=[end(egg,'نیمرو پخته شده',plate),end(plate,'حاوی نیمرو',counter)];
 const reply=raw=>({success:true,reply:JSON.stringify(raw),provider:{name:'gemini'}});
 const create=replies=>{
  const calls=[];
  const fetch=async(_url,init)=>{calls.push(JSON.parse(init.body));const data=replies[calls.length-1];assert.ok(data,'unexpected extra model call: '+calls.at(-1).message.slice(0,100));return {status:200,ok:true,json:async()=>structuredClone(data)};};
  const funcs=new Function('window','StoryMotion','fetch','API','DESIGN_BUILD','setStoryboardStatus','storyboardContract','displayStoryboardProcess',code+';return {requestStoryboardOutline,validateProcessRevision,requestProcessRevision}')({NavaCanvasCompositionBrain:spatialApi},motionModule,fetch,'https://example.invalid','1128',()=>{},{textContent:''},()=>{});
  return {calls,...funcs};
 };
 const providerOutline=parseNaviGeminiResponse(JSON.stringify({...story,reply:'نقشه داستانی آماده شد.'}),{graphicDesignPlan:true});
 const run=create([{success:true,reply:providerOutline.reply,provider:{name:'gemini'}},reply(review('revise',issues)),reply(revision),reply(review('pass'))]);
 const corrected=await run.requestStoryboardOutline('پخت نیمرو توسط آشپز','test-token');
 assert.equal(run.calls.length,4);
 assert.equal(run.calls.filter(c=>c.message.startsWith('PROCESS CONTRACT')).length,1);
 assert.match(run.calls[2].message,/^NAVI_PROCESS_REVISION:/);
 for(const issue of issues)assert.ok(run.calls[2].message.includes(issue));
 assert.deepEqual(run.calls[2].processRevisionSceneIds,ids);
 assert.deepEqual(corrected.scenes,story.scenes);
 assert.deepEqual(corrected.requiredAssets,revision.requiredAssets);
 assert.deepEqual(corrected.process,revision.process);
 assert.ok(run.calls[3].message.startsWith('NAVI_PROCESS_REVIEW:'));
 for(const name of [stove,counter])assert.ok(run.calls[3].message.includes(name));
 const incomplete=structuredClone(revision);incomplete.process.steps.pop();
 const retry=create([reply(story),reply(review('revise',issues)),reply(incomplete),reply(revision),reply(review('pass'))]);
 assert.deepEqual((await retry.requestStoryboardOutline('پخت نیمرو','test-token')).scenes,story.scenes);
 assert.match(retry.calls[3].message,/شناسه و ترتیب همه مراحل باید حفظ شود/);
 const reject=create([reply(story),reply(review('revise',issues)),reply(revision),reply(review('revise',['تکیه‌گاه همچنان نامعتبر است'])),reply(incomplete)]);
 await assert.rejects(reject.requestStoryboardOutline('پخت نیمرو','test-token'),e=>e.processDiagnostic?.attempts.length===2&&e.processDiagnostic.attempts[0].rawReply.includes(stove)&&e.processDiagnostic.originalIssues.length===2);
 assert.equal(reject.calls.filter(c=>c.message.startsWith('PROCESS CONTRACT')).length,1);
 const supportMissing=structuredClone(revision);delete supportMissing.process.inputs[1].support;
 assert.throws(()=>run.validateProcessRevision(story,supportMissing),/تکیه‌گاه اولیه/);
 const outputWrong=structuredClone(revision);outputWrong.process.outputs[0].support=counter;
 assert.throws(()=>run.validateProcessRevision(story,outputWrong),/خروجی با وضعیت پایان/);
 const unchanged={schema:revision.schema,requiredAssets:revision.requiredAssets,process:revision.process};
 assert.throws(()=>run.validateProcessRevision(corrected,unchanged),/هیچ اصلاحی/);
});

