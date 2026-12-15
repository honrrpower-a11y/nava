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
  assert.ok((html.match(/class="swatch/g)||[]).length>=5);
  assert.match(html,/id="customColor"/);
  assert.match(html,/gradient.addColorStop\(0,theme.bg1\)/);
  assert.match(html,/gradient.addColorStop\(1,theme.bg2\)/);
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
  assert.match(html,/items\.length<2\|\|items\.length>4/);
});

test('mint green palette replaces the old forest-green option',()=>{
  assert.match(html,/aria-label="سبز نعنایی"/);
  assert.match(html,/data-bg1="#123d32" data-bg2="#176b55" data-accent="#a7f3d0"/);
  assert.doesNotMatch(html,/aria-label="سبز جنگلی"/);
});

test('NAVI must return a semantic Canvas illustration for each content card',()=>{
  assert.match(html,/itemVisuals/);
  assert.match(html,/تصویرسازی‌های اسلاید/);
  assert.match(html,/برای هر نکته دقیقاً یک یا دو تصویرسازی/);
  assert.match(html,/function drawVisual\(ctx,visual,x,y,s\)/);
  assert.match(html,/case 'word':case 'document':drawWordIcon/);
  assert.match(html,/case 'chart':case 'graph':drawChartIcon/);
  assert.match(html,/case 'egg':drawEggIcon/);
  assert.match(html,/case 'tomato':drawTomatoIcon/);
  assert.match(html,/case 'pan':drawPanIcon/);
  assert.match(html,/case 'omelet':drawOmeletIcon/);
  assert.match(html,/drawCardVisuals\(ctx,slide\.itemVisuals\[itemIndex\]/);
});

test('each card entrance plays a synthesized sound and video records the audio track',()=>{
  assert.match(html,/async function ensureAudio\(\)/);
  assert.match(html,/function playCardSound\(index\)/);
  assert.match(html,/function triggerCardSounds\(elapsed,sounded\)/);
  assert.match(html,/audioDestination\.stream\.getAudioTracks\(\)/);
  assert.match(html,/stream\.addTrack\(audioTrack\)/);
  assert.match(html,/triggerCardSounds\(elapsed,sounded\)/);
});

test('visual animation starts independently of asynchronous audio initialization',()=>{
  const start=html.indexOf('function playAnimation(shouldRecord)');
  const end=html.indexOf("$('generate').addEventListener",start);
  const body=html.slice(start,end);
  assert.ok(start>=0&&end>start,'playAnimation function should exist');
  assert.match(body,/const audioReady=ensureAudio\(\)/);
  assert.doesNotMatch(body,/await\s+ensureAudio\(/);
  assert.ok(body.indexOf('animationId=requestAnimationFrame(frame)')>body.indexOf('const audioReady=ensureAudio()'));
  assert.match(body,/catch\(error\).*اجرای انیمیشن متوقف شد/s);
});


test('animation progress reads the browser clock inside each frame and paints an initial frame',()=>{
  const start=html.indexOf('function playAnimation(shouldRecord)');
  const end=html.indexOf("$('generate').addEventListener",start);
  const body=html.slice(start,end);
  assert.match(body,/function frame\(\).*performance\.now\(\)-start/s);
  assert.doesNotMatch(body,/function frame\(now\)/);
  assert.match(body,/drawAt\(0,canvas\);\s*animationId=requestAnimationFrame\(frame\)/);
});
