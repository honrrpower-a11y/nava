import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../navi-canvas-design.html', import.meta.url), 'utf8');
const inlineScripts = html.split('<script>').slice(1).map(part => part.split('</script>')[0]);
const mainScript = inlineScripts.at(-1);

test('NAVI decomposes the prompt before requesting Canvas drawing code', () => {
  assert.ok(mainScript, 'main inline design script exists');
  assert.ok(mainScript.includes('async function requestNaviAnalysis'));
  assert.ok(mainScript.includes('canvasCode:false'));
  assert.ok(mainScript.includes('nava.visual.scene-plan.v1'));
  assert.ok(mainScript.includes('validateVisualPlan'));
  assert.ok(mainScript.includes('نقشهٔ معنایی هیچ رابطهٔ مکانی بین اجزاء ندارد.'));
  assert.ok(mainScript.includes('for(let attempt=0;attempt<2;attempt++)'));
  assert.ok(mainScript.includes('requestCanvasCode(makeInstruction(userPrompt,plan),auth)'));
});

test('each semantic entity is instructed to render on an independent transparent layer', () => {
  assert.ok(mainScript.includes('OffscreenCanvas(1000,1000)'));
  assert.ok(mainScript.includes('drawImage'));
  assert.ok(mainScript.includes('ترتیب background، back، middle، front'));
  assert.ok(mainScript.includes('روابط داخل/روی/کنار'));
});

test('storyboard mode splits a narrative into validated sequential scenes with continuity constraints', () => {
  assert.ok(html.includes('id="storyPrompt"'));
  assert.ok(html.includes('id="buildStoryboard"'));
  assert.ok(html.includes('id="storyboardFrames"'));
  assert.ok(mainScript.includes('nava.visual.storyboard.v1'));
  assert.ok(mainScript.includes('async function requestStoryboardOutline'));
  assert.ok(mainScript.includes('function validateStoryboard'));
  assert.ok(mainScript.includes('story.scenes.length<2||story.scenes.length>4'));
  assert.ok(mainScript.includes('قفل تداوم بصری برای تمام صحنه‌ها'));
  assert.ok(mainScript.includes('همین آشپز و همین محیط فقط یک‌بار طراحی می‌شوند'));
});

test('storyboard defines a stable character identity bible across scenes', () => {
  assert.ok(mainScript.includes('دفترچه هویت شخصیت'));
  assert.ok(mainScript.includes('شناسه ثابت مانند CHARACTER_01'));
  assert.ok(mainScript.includes('مرجع هویت ثابت و غیرقابل‌تغییر شخصیت‌ها'));
  assert.ok(mainScript.includes('هیچ شخصیت جدید یا نسخه جایگزین نساز'));
});

test('NAVI storyboard prompts enforce exactly two connected human hands and assign each a scene role', () => {
  assert.ok(mainScript.includes('دقیقاً دو بازو و دو دست متعلق به همان بدن بساز'));
  assert.ok(mainScript.includes('هیچ دست اضافه، تکراری، شناور یا جدا از بدن نساز'));
  assert.ok(mainScript.includes('مسیر اتصال هر دست باید بدون گسست از شانه به بازو، آرنج، ساعد، مچ و کف دست ادامه داشته باشد'));
  assert.ok(mainScript.includes('قانون قطعی آناتومی برای هر شخصیت انسانی'));
  assert.ok(mainScript.includes('جای دقیق دست چپ و دست راست را جداگانه تعیین کن'));
  assert.ok(mainScript.includes('برای هرکدام فقط یک وظیفه روشن بنویس'));
});

test('storyboard scenes can be combined into one encoded video with transitions', () => {
  assert.ok(html.includes('id="makeStoryboardVideo"'));
  assert.ok(html.includes('id="storyboardVideoPreview"'));
  assert.ok(mainScript.includes('async function renderStoryboardVideo'));
  assert.ok(mainScript.includes('storyboardImageFrames'));
  assert.ok(mainScript.includes('transitionDuration=.4'));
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
  assert.ok(mainScript.includes('const isolatedCanvas=document.createElement(\'canvas\')'));
  assert.ok(mainScript.includes('NavaCanvasCodeSandbox.render(code,isolatedCanvas)'));
  assert.ok(mainScript.includes('composedCanvas.toDataURL(\'image/png\')'));
  assert.ok(handler.includes('const baseAsset=await renderStoryboardBaseWithRetry(basePrompt,auth)'));
  assert.ok(handler.includes('await renderStoryboardSceneWithRetry(scene,scenePrompt,index,story.scenes.length,auth,continuity,baseAsset.plan,baseAsset.canvas)'));
  assert.ok(handler.includes('failedScenes.push'));
  assert.ok(handler.includes('بقیه صحنه‌ها بدون توقف ادامه پیدا می‌کنند'));
  assert.ok(handler.includes('storyboardImageFrames.length>=2'));
  assert.ok(!handler.includes('renderCanvasVideo'));
  assert.ok(!handler.includes('video-studio.js'));
});

test('storyboard creates one immutable character/environment base and renders only per-scene transparent action overlays', () => {
  assert.ok(html.includes('id="storyboardBasePreview"'));
  assert.ok(mainScript.includes('async function renderStoryboardBaseWithRetry'));
  assert.ok(mainScript.includes('function makeStoryboardOverlayAnalysisPrompt'));
  assert.ok(mainScript.includes('function makeStoryboardOverlayInstruction'));
  assert.ok(mainScript.includes('فقط یک‌بار تولید می‌شود'));
  assert.ok(mainScript.includes('لایه اتفاق متغیر'));
  assert.ok(mainScript.includes('بوم 1000×1000 و کاملاً شفاف است'));
  assert.ok(mainScript.includes('مطلقاً آشپز، سر و صورت، بدن، دست‌ها، لباس، آشپزخانه'));
  assert.ok(mainScript.includes('مختصات دقیق و تغییرناپذیر'));
  assert.ok(mainScript.includes('composedContext.drawImage(baseCanvas,0,0)'));
  assert.ok(mainScript.includes('composedContext.drawImage(isolatedCanvas,0,0)'));
  const start = mainScript.indexOf("buildStoryboard.addEventListener('click'");
  const end = mainScript.indexOf("document.querySelectorAll('[data-story-prompt]')", start);
  const handler = mainScript.slice(start, end);
  assert.equal((handler.match(/renderStoryboardBaseWithRetry\(basePrompt,auth\)/g)||[]).length, 1);
  assert.ok(handler.indexOf('renderStoryboardBaseWithRetry(basePrompt,auth)') < handler.indexOf('for(let index=0;index<story.scenes.length;index++)'));
  assert.ok(handler.includes('baseAsset.plan,baseAsset.canvas'));
});


test('chef hand motion is a separate second stage applied after the composed storyboard video', () => {
  assert.ok(html.includes('id="makePartsVideo"'));
  assert.ok(html.includes('متحرک‌سازی دست روی ویدیو'));
  assert.ok(html.includes('id="storyboardMotionVideoPreview"'));
  assert.ok(!html.includes('id="buildHandMotion"'));
  assert.ok(!mainScript.includes('renderHandMotionExperiment'));
  assert.ok(mainScript.includes('function handMotionPatchInstruction'));
  assert.ok(mainScript.includes('async function requestChefArmMotionPlan'));
  assert.ok(mainScript.includes('schema برابر nava.canvas.scene.v1'));
  assert.ok(mainScript.includes('function validateHandMotionHierarchy'));
  assert.ok(mainScript.includes('depth===3'));
  assert.ok(mainScript.includes('upperArm → forearm → hand'));
  assert.ok(mainScript.includes('نه سه گروه هم‌سطح یا سه نسخه جدا از بازو'));
  assert.ok(mainScript.includes('هندسه upperArm در مختصات محلی از مبدأ (0,0) در شانه شروع شود'));
  assert.ok(mainScript.includes('transform گروه forearm دقیقاً محل آرنج نسبت به مبدأ upperArm باشد'));
  assert.ok(mainScript.includes('transform گروه hand دقیقاً محل مچ نسبت به مبدأ forearm باشد'));
  assert.ok(mainScript.includes('مختصات هندسه فرزند هرگز مختصات جهانی بوم نباشد'));
  assert.ok(mainScript.includes('دامنه‌ها به‌ترتیب upperArm=4، forearm=7 و hand=3 درجه'));
  assert.ok(mainScript.includes('فقط شکل آستین/بازوی بالایی را یک‌بار رسم کند'));
  assert.ok(mainScript.includes('if(motionRoots.length!==1)'));
  assert.ok(mainScript.includes('motion:{type:"wave",pivot:{x:0,y:0}'));
  assert.ok(mainScript.includes("['sway','wave'].includes(o.motion.type)"));
  assert.ok(mainScript.includes("const limit=motionType==='wave'?38:6.2"));
  assert.ok(mainScript.includes('makePartsVideo.addEventListener(\'click\',renderStoryboardMotionVideo)'));
  assert.ok(mainScript.includes('async function renderStoryboardMotionVideo'));
  assert.ok(mainScript.includes('renderMotionObjects(frameCtx,motionRoots,seconds)'));
  assert.ok(mainScript.includes('validateHandMotionPatch(patchCanvas)'));
  assert.ok(mainScript.includes('makePartsVideo.disabled=false'));
  const buildStart = mainScript.indexOf("buildStoryboard.addEventListener('click'");
  const buildEnd = mainScript.indexOf("document.querySelectorAll('[data-story-prompt]')", buildStart);
  const buildHandler = mainScript.slice(buildStart, buildEnd);
  assert.ok(!buildHandler.includes('requestChefArmMotionPlan'));
  assert.ok(!buildHandler.includes('makePartsVideo.disabled=false'));
  assert.ok(mainScript.includes('storyboardVideoUrl=URL.createObjectURL(blob)'));
  assert.ok(mainScript.includes('storyboardMotionVideoUrl=URL.createObjectURL(blob)'));
  assert.ok(!mainScript.includes("const poses=[['neutral'"));
  assert.ok(!mainScript.includes("handPoseInstruction"));
  assert.ok(!mainScript.includes('video-studio.js'));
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

const humanRenderer = readFileSync(new URL('../canvas-human-figure.js', import.meta.url), 'utf8');
const animalRenderer = readFileSync(new URL('../canvas-animal-figure.js', import.meta.url), 'utf8');
const sandbox = readFileSync(new URL('../canvas-code-sandbox.js', import.meta.url), 'utf8');

test('human figures support NAVI-authored articulated poses without changing preset poses', () => {
  assert.ok(humanRenderer.includes('options.leftArm'));
  assert.ok(humanRenderer.includes('options.rightArm'));
  assert.ok(humanRenderer.includes('options.leftLeg'));
  assert.ok(humanRenderer.includes('options.rightLeg'));
  assert.ok(html.includes('canvas-human-figure.js'));
  assert.ok(mainScript.includes('برای انسان و حیوان، خودت کد ترسیم آناتومی همین صحنه را بنویس'));
  assert.ok(!mainScript.includes('drawHumanFigure(ctx, options)'));
});

test('animal renderer is loaded and injected into the isolated drawing worker', () => {
  assert.ok(html.includes('canvas-animal-figure.js'));
  assert.ok(animalRenderer.includes('root.NavaAnimalFigureRenderer=drawAnimalFigure'));
  assert.ok(animalRenderer.includes('const bird='));
  assert.ok(animalRenderer.includes('const horse='));
  assert.ok(animalRenderer.includes('const feline='));
  assert.ok(sandbox.includes('animalRenderer:event.data.animalRenderer'));
  assert.ok(sandbox.includes('root.NavaAnimalFigureRenderer.toString()'));
  assert.ok(!mainScript.includes('drawAnimalFigure(ctx, options)'));
});

test('NAVI prompts require recognizable connected human and species-specific animal anatomy', () => {
  assert.ok(mainScript.includes('سر دایره‌ای روی تنه مستطیلی و اندام‌های خطی ممنوع است'));
  assert.ok(mainScript.includes('حداقل دو چشم متناسب با زاویه دید'));
  assert.ok(mainScript.includes('چشم را حذف نکن و صورت خالی تحویل نده'));
  assert.ok(mainScript.includes('ترسیم مستقل و اختصاصی'));
  assert.ok(mainScript.includes('reviewAndImproveCanvasCode'));
  assert.ok(mainScript.includes('فرم پوزه، گوش، دم و پنجه/سم'));
  assert.ok(mainScript.includes('شانه، آرنج، مچ، کف دست و انگشتان'));
});

test('new figure renderers and isolated sandbox remain syntactically valid', () => {
  assert.doesNotThrow(() => new Function(humanRenderer));
  assert.doesNotThrow(() => new Function(animalRenderer));
  assert.doesNotThrow(() => new Function(sandbox));
});

test('storyboard locks the environment bible and requires complete full-body human anatomy', () => {
  assert.ok(mainScript.includes('ENVIRONMENT_BIBLE'));
  assert.ok(mainScript.includes('توصیف کامل محیط ENVIRONMENT_BIBLE را عیناً و بدون بازنویسی'));
  assert.ok(mainScript.includes('موقعیت نسبی اجاق، کابینت، پنجره، سینک و پیشخوان در تمام صحنه‌ها ثابت بماند'));
  assert.ok(mainScript.includes('آشپز باید تمام‌قد، با دو دست و دو پای متصل و طبیعی دیده شود'));
  assert.ok(mainScript.includes('دقیقاً یک بدن با دو بازو، دو دست، دو پا و دو کف پا/کفش'));
  assert.ok(mainScript.includes('هر دو پا باید از لگن به ران، زانو، ساق، مچ و کف پا اتصال پیوسته داشته باشند'));
  assert.ok(mainScript.includes('سر تا کف هر دو پا را در تصویر جا بده'));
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
