import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html=fs.readFileSync(new URL('../navi-carousel-motion-lab.html',import.meta.url),'utf8');
const worker=fs.readFileSync(new URL('../modules/navi.js',import.meta.url),'utf8');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match=>match[1]);

test('carousel motion lab has valid standalone JavaScript',()=>{
  assert.equal(scripts.length,1,'expected one inline application script');
  assert.doesNotThrow(()=>new vm.Script(scripts[0]));
});

test('content is generated from the current user request through isolated NAVI context',()=>{
  assert.match(html,/id="topic"/);
  assert.match(html,/page:'contentPage',isolatedContext:true,history:\[\],saveToMemory:false,canvasCode:false/);
  assert.match(worker,/"contentPage"/);
  assert.match(html,/function instruction\(userText,correction\)/);
  assert.match(html,/درخواست کاربر: '\+userText/);
  assert.doesNotMatch(html,/آموزش رسم جدول در word/);
});

test('background palettes and custom color are applied to rendered slides',()=>{
  assert.ok((html.match(/class="swatch/g)||[]).length>=4);
  assert.match(html,/id="customColor"/);
  assert.match(html,/gradient.addColorStop\(0,theme.bgTop\)/);
  assert.match(html,/gradient.addColorStop\(1,theme.bgBot\)/);
});

test('the same slide renderer powers PNG export and animated video capture',()=>{
  assert.match(html,/renderSlide\(canvas,slide,index,slides.length,1\)/);
  assert.match(html,/downloadCanvas\(canvas,'navi-slide-/);
  assert.match(html,/canvas\.captureStream\(30\)/);
  assert.match(html,/new MediaRecorder\(stream/);
  assert.match(html,/function drawAt\(elapsed,canvas\)/);
  assert.match(html,/<canvas id="animationCanvas"/);
  assert.match(html,/const canvas=\$\('animationCanvas'\)/);
  assert.match(html,/canvas\.hidden=false/);
  assert.match(html,/video\/webm/);
});

test('NAVI output is validated before it is rendered',()=>{
  assert.match(html,/function validateContent\(data\)/);
  assert.match(html,/data\.slides\.length<3\|\|data\.slides\.length>7/);
  assert.match(html,/items\.length<3\|\|items\.length>5/);
});

test('mint green palette replaces the old forest-green option',()=>{
  assert.match(html,/aria-label="سبز نعنایی"[^>]*data-theme="mint"/);
  assert.match(html,/id:'mint',bgTop:'#D8F9EC',bgBot:'#98F5D0'/);
  assert.match(html,/id:'lavender',bgTop:'#E4DEFF',bgBot:'#C4B5FD'/);
  assert.match(html,/id:'peach',bgTop:'#FFF1E6',bgBot:'#FED7AA'/);
  assert.match(html,/id:'sky',bgTop:'#E0F2FE',bgBot:'#BAE6FD'/);
  assert.match(html,/waveTop:/);
  assert.match(html,/pillBg:/);
  assert.match(html,/titleCol:/);
  assert.match(html,/footerText:/);
  assert.match(html,/monitorFrame:/);
  assert.match(html,/monitorScreen:/);
  assert.match(html,/clayPrimary:/);
  assert.match(html,/claySecondary:/);
  assert.match(html,/clayAccent:/);
  assert.match(html,/ctx\.fillStyle=theme\.clayPrimary/);
  assert.match(html,/ctx\.fillStyle=theme\.titleCol/);
  assert.match(html,/ctx\.fillStyle=theme\.subCol/);
  assert.match(html,/ctx\.fillStyle=theme\.footerText/);
  assert.doesNotMatch(html,/aria-label="سبز جنگلی"/);
});

test('legacy icon data remains optional while semantic Canvas artwork drives the carousel',()=>{
  assert.match(html,/itemVisuals/);
  assert.match(html,/function drawItemArtwork\(/);
  assert.match(html,/slide\.itemArtworks\[itemIndex\]/);
  assert.match(html,/drawCardVisuals\(ctx,slide\.itemVisuals&&slide\.itemVisuals\[itemIndex\]/);
  assert.match(html,/No text fallback: an unavailable illustration stays intentionally empty/);
});

test('each card entrance plays a synthesized sound and video records the audio track',()=>{
  assert.match(html,/async function ensureAudio\(\)/);
  assert.match(html,/const SOUND_PALETTE=\['pop','click','chime','wood','pluck','bubble','swoosh','thump','soft','sparkle'\]/);
  assert.match(html,/function playCardSound\(slideIndex,itemIndex\)/);
  assert.match(html,/function buildCarouselAudio\(duration\)/);
  assert.match(html,/function triggerCardSounds\(elapsed,sounded\)/);
  assert.match(html,/audioDestination\.stream\.getAudioTracks\(\)/);
  assert.match(html,/new AudioBufferSource\(\{codec:'aac'/);
  assert.match(html,/output\.addAudioTrack\(audioSource\)/);
  assert.match(html,/audioSource\.add\(audioBuffer\)/);
  assert.match(html,/stream\.addTrack\(audioTrack\)/);
  assert.match(html,/triggerCardSounds\(elapsed,sounded\)/);
});

test('visual animation starts independently of asynchronous audio initialization',()=>{
  const start=html.indexOf('function playAnimation(shouldRecord)');
  const end=html.indexOf("$('analyze').addEventListener",start);
  const body=html.slice(start,end);
  assert.ok(start>=0&&end>start,'playAnimation function should exist');
  assert.match(body,/renderSlide\(canvas,slides\[0\],0,slides\.length,1\)/);
  assert.match(body,/canvas\.style\.display='block'/);
  assert.match(body,/const schedule=typeof window\.requestAnimationFrame==='function'/);
  assert.match(body,/window\.setTimeout\(\(\)=>callback\(\),16\)/);
  assert.match(body,/performance\.now\(\)-start/);
  assert.ok(body.indexOf('animationId=schedule(frame)')<body.indexOf('ensureAudio().catch'));
  assert.doesNotMatch(body,/await\s+ensureAudio\(/);
  assert.match(body,/catch\(error\).*اجرای انیمیشن متوقف شد/s);
});

test('carousel slides reuse the semantic Canvas scene pipeline instead of relying only on a fixed icon catalog',()=>{
  const helper=fs.readFileSync(new URL('../navi-carousel-artwork.js',import.meta.url),'utf8');
  for(const src of ['canvas-scene-engine.js','canvas-composition-brain.js','canvas-human-figure.js','canvas-human-character.js','canvas-animal-figure.js','canvas-code-sandbox.js','navi-carousel-artwork.js?v=20261223-animal-classifier-2'])assert.match(html,new RegExp('<script src="'+src.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'"'));
  assert.match(helper,/nava\.visual\.scene-plan\.v1/);
  assert.match(helper,/۳ تا ۱۰ جزء واقعی و مستقل/);
  assert.match(helper,/itemMappings/);
  assert.match(helper,/ارتباط تصویر با تک‌تک نکته‌های اسلاید/);
  assert.match(helper,/const itemArtworks=plan\.itemMappings\.map/);
  assert.match(helper,/return \{canvas:artwork,plan,itemArtworks\}/);
  assert.match(helper,/روابط مکانی/);
  assert.match(helper,/canvasCode:\!\!canvasCode/);
  assert.match(helper,/NavaCanvasCodeSandbox\.render\(code,artwork\)/);
  assert.match(html,/NavaCarouselArtwork\.build\(slides\[i\],getToken\(\)/);
  assert.match(html,/slide\.artwork/);
  assert.match(html,/function drawItemArtwork\(/);
  assert.match(html,/slide\.itemArtworks\[itemIndex\]/);
  assert.match(html,/ctx\.drawImage\(slide\.artwork,artX,artY,artSize,artSize\)/);
  assert.match(helper,/رنگ هر شیء باید طبیعی و مستقل از تم رابط باشد/);
});
test('food object colors remain semantic rather than inheriting the selected UI palette',()=>{
  const helper=fs.readFileSync(new URL('../navi-carousel-artwork.js',import.meta.url),'utf8');
  assert.match(html,/ctx\.fillStyle='#E53935';ctx\.beginPath\(\);ctx\.ellipse\(0,s\*\.04/);
  assert.match(html,/ctx\.fillStyle='#2F7D32'/);
  assert.match(helper,/گوجه باید قرمز/);
  assert.match(helper,/رنگ‌ها طبیعی و ثابت باشند و به تم رابط وابسته نباشند/);
});

test('semantic carousel artwork bridge has valid standalone JavaScript',()=>{
  const helper=fs.readFileSync(new URL('../navi-carousel-artwork.js',import.meta.url),'utf8');
  assert.doesNotThrow(()=>new vm.Script(helper));
});


test('bulk PNG export packages every rendered slide into one ZIP without removing single-slide downloads',()=>{
  assert.match(html,/id="downloadAllPng"/);
  assert.match(html,/function zipPngFiles\(files\)/);
  assert.match(html,/function crc32\(bytes\)/);
  assert.match(html,/canvas\.toBlob\(/);
  assert.match(html,/navi-carousel-pngs\.zip/);
  assert.match(html,/renderedCanvases\.push\(canvas\)/);
  assert.match(html,/downloadCanvas\(canvas,'navi-slide-/);
  assert.match(html,/downloadAllPng\(\)/);
});

test('MP4 export uses H.264 muxing and adapts resolution, frame rate, and bitrate to device capacity',()=>{
  assert.match(html,/async function exportMp4\(\)/);
  assert.match(html,/import\('https:\/\/esm\.sh\/mediabunny(?:@[^']+)?'\)/);
  assert.match(html,/new Mp4OutputFormat/);
  assert.match(html,/new CanvasSource\(canvas,\{codec:'avc'/);
  assert.match(html,/new Quality\(\{bitrate:profile\.bitrate\}\)/);
  assert.match(html,/function chooseExportProfile\(\)/);
  assert.match(html,/navigator\.deviceMemory/);
  assert.match(html,/navigator\.hardwareConcurrency/);
  assert.match(html,/width:480,height:600,fps:20/);
  assert.match(html,/width:720,height:900,fps:24/);
  assert.match(html,/width:1080,height:1350,fps:30/);
  assert.match(html,/video\/mp4/);
  assert.match(html,/هیچ فایل WebM با نام MP4 تحویل داده نشد/);
  assert.match(html,/\$\('record'\)\.addEventListener\('click',exportMp4\)/);
});

test('semantic carousel plan infers omitted depth instead of rejecting otherwise valid NAVI output',()=>{
  const helper=fs.readFileSync(new URL('../navi-carousel-artwork.js',import.meta.url),'utf8');
  assert.match(helper,/function inferEntityDepth\(entity\)/);
  assert.match(helper,/function normalizePlanDepths\(plan\)/);
  assert.match(helper,/normalizePlanDepths\(p\);/);
  assert.match(helper,/اختیاری؛ اگر تعیین نشد از جایگاه جزء به‌صورت خودکار محاسبه می‌شود/);
  assert.match(helper,/if\(!\['background','back','middle','front'\]\.includes\(entity\?\.depth\)\)entity\.depth=inferEntityDepth\(entity\)/);
});
test('NAVI carousel retries transient failures with bounded requests and a timeout',()=>{
  const helper=fs.readFileSync(new URL('../navi-carousel-artwork.js',import.meta.url),'utf8');
  assert.match(helper,/async function post\(message,auth,canvasCode,resilient=false\)/);
  assert.match(helper,/if\(!resilient\)/);
  assert.match(helper,/for\(let attempt=0;attempt<3;attempt\+\+\)/);
  assert.match(helper,/signal:controller\.signal/);
  assert.match(helper,/setTimeout\(\(\)=>controller\.abort\(\),90000\)/);
  assert.match(helper,/response\.status===429\|\|response\.status>=500/);
  assert.match(helper,/درخواست NAVI پس از ۹۰ ثانیه پاسخ نداد/);
  assert.match(helper,/resilientRequests=options\.resilientRequests===true/);
  assert.match(helper,/auth,false,resilientRequests/);
  assert.match(helper,/auth,true,resilientRequests/);
});

test('animal renderer is required only for an actual animal entity, not chart/document descriptions',()=>{
  const helper=fs.readFileSync(new URL('../navi-carousel-artwork.js',import.meta.url),'utf8');
  const sandbox={window:{}};
  vm.runInNewContext(helper,sandbox);
  const isAnimal=sandbox.window.NavaCarouselArtwork.isAnimalEntity;
  assert.equal(isAnimal({kind:'animal',name:'dog'}),true);
  assert.equal(isAnimal({kind:'object',name:'cat'}),true);
  assert.equal(isAnimal({kind:'chart',name:'نمودار جمعیت حیوانات',visualDescription:'chart showing animal population'}),false);
  assert.equal(isAnimal({kind:'document',name:'Word chart about animal population',visualDescription:'A document containing animal data'}),false);
  assert.equal(isAnimal({kind:'object',name:'bar chart',visualDescription:'an animal icon is mentioned in the source text'}),false);
  assert.match(helper,/const animal=plan\.entities\.some\(animalEntity\)/);
  assert.doesNotMatch(helper,/const animal=\/animal\|bird\|cat\|dog/);
});
