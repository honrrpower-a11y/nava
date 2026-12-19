import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../navi-canvas-design.html', import.meta.url), 'utf8');
const inlineScripts = html.split('<script>').slice(1).map(part => part.split('</script>')[0]);
const worker = readFileSync(new URL('../modules/navi.js', import.meta.url), 'utf8');
const mainScript = inlineScripts.at(-1);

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
  assert.ok(mainScript.includes('async function requestStoryboardOutline'));
  assert.ok(mainScript.includes('function validateStoryboard'));
  assert.ok(mainScript.includes('story.scenes.length<2||story.scenes.length>4'));
  assert.ok(mainScript.includes('قفل تداوم بصری برای تمام صحنه‌ها'));
  assert.ok(mainScript.includes('نمای تمام‌رخ فقط برای پرتره یا خطاب مستقیم به مخاطب است'));
  assert.ok(mainScript.includes('شخصیت باید به سمت ابزار یا هدف واقعی کنش جهت‌گیری کند'));
  assert.ok(mainScript.includes('GLOBAL STORYBOARD ASSET INVENTORY'));
  assert.ok(mainScript.includes('همهٔ موجودیت‌های لازم برای هر مرحله باید هم‌زمان در تصویر اول حضور داشته باشند'));
  assert.ok(mainScript.includes('نسخه دوم یا شیء تودرتو بازسازی نکن'));
  assert.ok(mainScript.includes('character.profile را بر اساس سمت هدف کنش از left یا right انتخاب کن'));
  assert.ok(mainScript.includes('تمام سوژه‌های ثابت و محیط فقط یک‌بار طراحی می‌شوند'));
  assert.ok(mainScript.includes('چهره زن و مرد را با یک قالب مشترک نساز'));
  assert.ok(mainScript.includes("gender==='female'?'oval':gender==='male'?'angular'"));
  assert.ok(mainScript.includes("gender==='female'?(job==='chef'?'bun':'long')"));
  assert.ok(mainScript.includes('صفحه مانیتور، سطح کار و ابزار اصلی باید از دید دوربین خوانا و بدون پوشیدگی بمانند'));
  assert.ok(mainScript.includes('const targetIsDisplay=Boolean(targetEntity'));
  assert.ok(mainScript.includes('targetEntity?actionFacing:enumValue(c.profile||e.facing'));
  assert.ok(mainScript.includes('box.x=overlap(x1)<=overlap(x2)?x1:x2'));
  assert.ok(mainScript.includes('هیچ محیط یا وسیله‌ای از مثال‌های قبلی را تحمیل نکن'));
});

test('storyboard defines stable recurring-subject and environment bibles without inventing people', () => {
  assert.ok(mainScript.includes('SUBJECT_BIBLE'));
  assert.ok(mainScript.includes('ENVIRONMENT_BIBLE'));
  assert.ok(mainScript.includes('شناسه ثابت'));
  assert.ok(mainScript.includes('اگر شخصیت انسانی در داستان نیست، NONE بنویس و انسان نساز'));
  assert.ok(mainScript.includes('هیچ محیط یا وسیله‌ای از مثال‌های قبلی را تحمیل نکن'));
});

test('NAVI storyboard applies full human anatomy only when the story contains a human', () => {
  assert.ok(mainScript.includes('دقیقاً یک بدن با دو بازو، دو دست، دو پا و دو پای متصل'));
  assert.ok(mainScript.includes('هیچ دست اضافه، تکراری، شناور یا جدا از بدن نساز'));
  assert.ok(mainScript.includes('مسیر اتصال هر دست باید بدون گسست از شانه به بازو، آرنج، ساعد، مچ و کف دست ادامه داشته باشد'));
  assert.ok(mainScript.includes('اگر شخصیت انسانی وجود دارد'));
  assert.ok(mainScript.includes('اگر انسان وجود ندارد هیچ بدن انسانی نساز'));
});

test('storyboard scenes can be combined into one encoded video with transitions', () => {
  assert.ok(html.includes('id="makeStoryboardVideo"'));
  assert.ok(html.includes('id="storyboardVideoPreview"'));
  assert.ok(mainScript.includes('async function renderStoryboardVideo'));
  assert.ok(mainScript.includes('storyboardImageFrames'));
  assert.ok(mainScript.includes('paintStoryboardAt(frameCtx,i/fps,animateChef)'));
  assert.ok(mainScript.includes('exportStoryboardWebM'));
  assert.ok(mainScript.includes('new MB.Mp4OutputFormat'));
  assert.ok(mainScript.includes('navi-storyboard.'));
});

test('storyboard retries a failed scene in isolation and continues with remaining scenes', () => {
  const start = mainScript.indexOf("buildStoryboard.addEventListener('click'");
  const end = mainScript.indexOf("document.querySelectorAll('[data-story-prompt]')", start);
  const handler = mainScript.slice(start, end);
  assert.ok(mainScript.includes('async function renderStoryboardSceneWithRetry'));
  assert.ok(mainScript.includes('for(let attempt=0;attempt<3;attempt++)'));
  assert.ok(mainScript.includes('اصلاح خودکار صحنه'));
  assert.ok(mainScript.includes('فقط همان لایه متغیر را اصلاح کن'));
  assert.ok(mainScript.includes('const atlas=document.createElement(\'canvas\')'));
  assert.ok(mainScript.includes('NavaCanvasCodeSandbox.render(code,atlas,{animalEntities:animalRenderSpecs(atlasPlan)'));
  assert.ok(mainScript.includes('composedCanvas.toDataURL(\'image/png\')'));
  assert.ok(handler.includes('const baseAsset=await renderStoryboardBaseWithRetry(basePrompt,auth)'));
  assert.ok(handler.includes('await renderStoryboardSceneWithRetry(scene,scenePrompt,index,story.scenes.length,auth,continuity,baseAsset.plan,baseAsset.canvas)'));
  assert.ok(handler.includes('failedScenes.push'));
  assert.ok(handler.includes('بقیه صحنه‌ها بدون توقف ادامه پیدا می‌کنند'));
  assert.ok(handler.includes('storyboardImageFrames.length>=2'));
  assert.ok(!handler.includes('renderCanvasVideo'));
  assert.ok(!handler.includes('video-studio.js'));
});

test('storyboard first frame inventories every essential asset across the complete sequence', () => {
  assert.ok(mainScript.includes('function makeStoryboardAssetInventory(story)'));
  assert.ok(mainScript.includes('GLOBAL STORYBOARD ASSET INVENTORY'));
  assert.ok(mainScript.includes('اجتماع موجودیت‌های ضروری همهٔ مراحل'));
  assert.ok(mainScript.includes('همهٔ موجودیت‌های لازم برای هر مرحله باید هم‌زمان در تصویر اول حضور داشته باشند'));
  assert.ok(mainScript.includes('مواد اولیه/ورودی‌ها باید همگی از ابتدا حاضر و قابل مشاهده باشند'));
  assert.ok(mainScript.includes('ماده اولیه باید جداگانه در محل آماده‌سازی دیده شود'));
  assert.ok(mainScript.includes("'توالی کامل مراحل برای استخراج موجودی: '+JSON.stringify(steps)"));
  const start = mainScript.indexOf("buildStoryboard.addEventListener('click'");
  const end = mainScript.indexOf("document.querySelectorAll('[data-story-prompt]')", start);
  const handler = mainScript.slice(start, end);
  assert.ok(handler.includes('makeStoryboardAssetInventory(story)'));
  assert.ok(handler.indexOf('makeStoryboardAssetInventory(story)') < handler.indexOf('renderStoryboardBaseWithRetry(basePrompt,auth)'));
  assert.ok(handler.indexOf('renderStoryboardBaseWithRetry(basePrompt,auth)') < handler.indexOf('for(let index=0;index<story.scenes.length;index++)'));
});

test('storyboard creates one immutable topic-driven subject/environment base and transparent action overlays', () => {
  assert.ok(html.includes('id="storyboardBasePreview"'));
  assert.ok(mainScript.includes('async function renderStoryboardBaseWithRetry'));
  assert.ok(mainScript.includes('if(!basePlan){lastStage='));
  assert.ok(mainScript.includes('const delay=900*(attempt+1)'));
  assert.ok(mainScript.includes('مرحله «'));
  assert.ok(mainScript.includes('پس از 3 تلاش ساخته نشد'));
  assert.ok(mainScript.includes('function makeStoryboardOverlayAnalysisPrompt'));
  assert.ok(mainScript.includes('function makeStoryboardOverlayInstruction'));
  assert.ok(mainScript.includes('فقط یک‌بار تولید می‌شود'));
  assert.ok(mainScript.includes('نقشه تغییرات همین لحظه روی تصویر پایه قفل‌شده'));
  assert.ok(mainScript.includes('یک اطلس اشیای متغیر مستقل و شفاف Canvas در اندازه 1000×1000'));
  assert.ok(mainScript.includes('هیچ یکی از id یا نام‌های پایه یا هم‌معنای آن‌ها را تکرار نکن'));
  assert.ok(mainScript.includes('مفصل‌های واقعی شخصیت‌ها'));
  assert.ok(mainScript.includes('StoryMotion.drawFrame(separatedContext,lockedStoryBase,null,0)'));
  assert.ok(mainScript.includes('StoryMotion.drawFrame(composedCanvas.getContext(\'2d\'),lockedStoryBase,frame,.65)'));
  const start = mainScript.indexOf("buildStoryboard.addEventListener('click'");
  const end = mainScript.indexOf("document.querySelectorAll('[data-story-prompt]')", start);
  const handler = mainScript.slice(start, end);
  assert.equal((handler.match(/renderStoryboardBaseWithRetry\(basePrompt,auth\)/g)||[]).length, 1);
  assert.ok(handler.indexOf('renderStoryboardBaseWithRetry(basePrompt,auth)') < handler.indexOf('for(let index=0;index<story.scenes.length;index++)'));
  assert.ok(handler.includes('baseAsset.plan,baseAsset.canvas'));
});

test('storyboard separates generic foreground subjects from the environment for motion', () => {
  assert.ok(html.includes('id="makePartsVideo"'));
  assert.ok(html.includes('ساخت نسخه با حرکت ملایم سوژه اصلی'));
  assert.ok(html.includes('id="storyboardMotionVideoPreview"'));
  assert.ok(mainScript.includes('async function renderStoryboardCharacterLayers'));
  assert.ok(mainScript.includes('const humans=humanRenderSpecs(plan).map(StoryMotion.prepareHuman)'));
  assert.ok(mainScript.includes('return {background:environment,character:foreground,humans}'));
  assert.ok(mainScript.includes('storyboardBackgroundCanvas'));
  assert.ok(mainScript.includes('storyboardCharacterCanvas'));
  assert.ok(mainScript.includes('addStoryboardFrame(scene,index,imageUrl,motionFrame)'));
  assert.ok(mainScript.includes('storyAssets.get(StoryMotion.assetKey(entity))'));
  assert.ok(mainScript.includes('const drift=alternate&&!frame.props.length&&!frame.actorMotions.length'));
  assert.ok(mainScript.includes('async function renderStoryboardMotionVideo(){return renderStoryboardVideo(true);}'));
  assert.ok(mainScript.includes('storyboardVideoUrl=URL.createObjectURL(blob)'));
  assert.ok(mainScript.includes('storyboardMotionVideoUrl=URL.createObjectURL(blob)'));
  const buildStart = mainScript.indexOf("buildStoryboard.addEventListener('click'");
  const buildEnd = mainScript.indexOf("document.querySelectorAll('[data-story-prompt]')", buildStart);
  const buildHandler = mainScript.slice(buildStart, buildEnd);
  assert.ok(buildHandler.indexOf('renderStoryboardCharacterLayers(basePrompt,baseAsset.plan,auth,baseAsset.canvas)') < buildHandler.indexOf('for(let index=0;index<story.scenes.length;index++)'));
  assert.ok(!buildHandler.includes('requestChefArmMotionPlan'));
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
  assert.ok(mainScript.includes('FUNCTIONAL SPATIAL BLOCKING'));
  assert.ok(mainScript.includes('عامل انجام‌دهنده، هدف کنش، ابزار، سطح نگهدارنده و محیط'));
  assert.ok(mainScript.includes('کاراکتر در سمت مناسبِ کار و پشت/کنار سطح کار'));
  assert.ok(mainScript.includes('هیچ شیئی بدون تکیه‌گاه معلق نباشد'));
  assert.ok(mainScript.includes('رابطهٔ کاراکتر↔سطح کار↔ابزار↔هدف'));
  assert.ok(mainScript.includes('اجاق و ماهیتابه در جلوی او روی پایهٔ واقعی خود هستند'));
});

test('storyboard locks topic-derived environment continuity and conditionally requires complete human anatomy', () => {
  assert.ok(mainScript.includes('ENVIRONMENT_BIBLE'));
  assert.ok(mainScript.includes('محیط را فقط از موضوع واقعی استخراج کن'));
  assert.ok(mainScript.includes('هیچ محیط یا وسیله‌ای از مثال‌های قبلی را تحمیل نکن'));
  assert.ok(mainScript.includes('اگر شخصیت انسانی وجود دارد، دقیقاً یک بدن با دو بازو، دو دست، دو پا و دو پای متصل بساز'));
  assert.ok(mainScript.includes('هر دو پا، هر دو ساق و هر دو کفش/پا باید به همان بدن متصل باشند'));
  assert.ok(mainScript.includes('اگر انسان وجود ندارد هیچ بدن انسانی نساز'));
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
  assert.ok(mainScript.includes('فیلد continuity غیرخالی'));
  assert.ok(worker.includes('const isGraphicDesignPlanRequest = input.graphicDesignPlan === true'));
  assert.ok(worker.includes('page === "graphicDesignPage" && auth.user.role === "owner"'));
  assert.ok(worker.includes('graphicTest: isGraphicTestRequest,'));
  assert.ok(worker.includes('graphicDesignPlan: isGraphicDesignPlanRequest,'));
  assert.ok(!worker.includes('graphicTest: isGraphicTestRequest || isGraphicDesignPlanRequest'));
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
