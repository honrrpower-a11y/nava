'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../navi-story-intelligence.js');

test('build always returns six renderer-compatible frames', () => {
  const plan = engine.build('ساخت گلخانه کوچک', 'cause_effect');
  assert.equal(plan.frames.length, 6);
  for (const frame of plan.frames) {
    for (const key of ['title', 'subtitle', 'keyword', 'preset', 'mood', 'palette', 'particle', 'camera', 'metric']) {
      assert.equal(typeof frame[key], 'string', key + ' must be a string');
      assert.ok(frame[key].length, key + ' must not be empty');
    }
    assert.equal(frame.customImg, null);
    assert.equal(frame.imgMode, 'replace');
  }
});

test('recognizes poultry and connects care, manure handling and mature compost', () => {
  const plan = engine.build('چرخه مرغ مقاوم به سرما و تولید کمپوست', 'step_by_step');
  assert.equal(plan.profile, 'poultry-compost');
  assert.match(plan.frames[0].subtitle, /جایگاه خشک/);
  assert.match(plan.frames[3].subtitle, /کود/);
  assert.match(plan.frames[4].subtitle, /هوادهی/);
  assert.match(plan.frames[5].subtitle, /کمپوست نارس/);
  assert.match(plan.continuity, /گله/);
});

test('recognizes saffron as a crop-processing cycle', () => {
  const plan = engine.build('چرخه کشت زعفران', 'cause_effect');
  assert.equal(plan.profile, 'saffron-crop');
  assert.match(plan.frames[0].subtitle, /پیاز/);
  assert.match(plan.frames[3].subtitle, /گل‌ها/);
  assert.match(plan.frames[4].subtitle, /کلاله‌ها/);
});

test('recognizes quail life stages before generic poultry topics', () => {
  const plan = engine.build('پرورش بلدرچین از تخم تا گله بالغ', 'step_by_step');
  assert.equal(plan.profile, 'quail-life-cycle');
  assert.match(plan.frames[1].title, /جوجه‌کشی/);
  assert.match(plan.frames[4].subtitle, /بلوغ/);
});

test('recognizes repair tutorials and includes a final safety check', () => {
  const plan = engine.build('آموزش تعویض لاستیک دوچرخه', 'cause_effect');
  assert.equal(plan.profile, 'repair-tutorial');
  assert.match(plan.frames[1].subtitle, /ایمن/);
  assert.match(plan.frames[4].subtitle, /ایمنی/);
  assert.match(plan.frames[5].subtitle, /کنترل نهایی/);
});

test('normalizes Arabic/Persian keyboard variants', () => {
  const plan = engine.build('کاشت زعفران', 'cause_effect');
  const normalized = engine.normalize('كاشت زعفران');
  assert.equal(normalized, 'کاشت زعفران');
  assert.equal(plan.profile, 'saffron-crop');
});

test('mistake-fix structure avoids invented percentages and guarantees', () => {
  const plan = engine.build('ساخت گلخانه کوچک', 'mistake_fix');
  assert.match(plan.frames[2].title, /خطای/);
  assert.match(plan.frames[3].title, /اصلاح/);
  assert.doesNotMatch(plan.frames.map(frame => frame.subtitle).join(' '), /\d+\s*٪|۱۰۰٪|تضمین/);
  assert.match(plan.claimsPolicy, /آمار/);
});

test('unknown topics use a coherent generic explanation rather than guessed domain facts', () => {
  const plan = engine.build('معرفی یک ایده تازه', 'unsupported-value');
  assert.equal(plan.profile, 'general-explainer');
  assert.equal(plan.formula, 'cause_effect');
  assert.equal(plan.frames.length, 6);
  assert.match(plan.frames[4].subtitle, /عدد یا ادعای ساختگی/);
});

test('story lab exposes a bounded multiline free-form creative brief', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '../experiments/navi-story-animation-lab.html'), 'utf8');
  assert.match(html, /<textarea id="topicInput"[^>]*maxlength="600"/);
  assert.match(html, /id="briefCount"/);
  assert.match(html, /تحلیل هوشمند و ساخت داستان با NAVI/);
  assert.match(html, /const request=briefInput\.value\.trim\(\)/);
  assert.match(html, /NAVIStoryDirector\.create\(request,formula\)/);
});


test('all five story lab environments share a guarded free-form brief route', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const root = path.join(__dirname, '..');
  const parent = fs.readFileSync(path.join(root, 'experiments/navi-story-animation-lab.html'), 'utf8');
  assert.match(parent, /id="sharedBriefInput"[^>]*maxlength="1200"/);
  assert.match(parent, /id="sharedGenerateBtn"/);
  assert.match(parent, /NAVIStoryLabActiveMode/);
  assert.match(parent, /plan\.profile!==expected\[mode\]/);
  for (const [file, profile] of [
    ['navi-quail-farming.html', 'quail-life-cycle'],
    ['navi-snow-lite-studio.html', 'winter-story'],
    ['navi-saffron-storyboard.html', 'saffron-crop'],
    ['navi-poultry-compost-storyboard.html', 'poultry-compost']
  ]) {
    const html = fs.readFileSync(path.join(root, 'experiments', file), 'utf8');
    assert.match(html, /event\.source!==parent/);
    assert.ok(html.includes(profile), file + ' must accept only its matching story profile');
    assert.match(html, /NAVI_STORY_BRIEF/);
    assert.match(html, /NAVI_STORY_READY/);
  }
});

test('story intent produces a character-driven narrative arc, not an instructional sequence', () => {
  const plan = engine.build('داستان یک گربه که در برف راه خانه را گم می‌کند', 'auto');
  assert.equal(plan.intent, 'story');
  assert.equal(plan.profile, 'winter-story');
  assert.match(plan.frames[0].title, /قهرمان/);
  assert.match(plan.frames[1].title, /ماجرا/);
  assert.match(plan.frames[2].title, /مانع/);
  assert.match(plan.frames[4].title, /اوج/);
  assert.match(plan.frames[5].title, /پایان/);
  assert.match(plan.continuity, /قهرمان/);
});

test('educational intent defaults to six practical steps and keeps a matching domain profile', () => {
  const plan = engine.build('آموزش تعویض لاستیک دوچرخه', 'auto');
  assert.equal(plan.intent, 'education');
  assert.equal(plan.profile, 'repair-tutorial');
  assert.equal(plan.formula, 'step_by_step');
  assert.match(plan.frames[0].title, /گام 1/);
  assert.match(plan.frames[5].subtitle, /کنترل نهایی/);
});

test('generic educational topics use an educational structure instead of a generic explainer', () => {
  const plan = engine.build('آموزش اصول عکاسی با موبایل', 'auto');
  assert.equal(plan.profile, 'educational-storyboard');
  assert.equal(plan.formula, 'step_by_step');
  assert.match(plan.frames[1].title, /پیش‌نیاز/);
  assert.match(plan.frames[4].title, /خطایابی/);
});

test('promotion and presentation requests use their own six-frame structures', () => {
  const ad = engine.build('ساخت تبلیغ برای محصول جدید', 'auto');
  const deck = engine.build('ارائه پروژه انرژی خورشیدی', 'auto');
  assert.equal(ad.profile, 'promotional-storyboard');
  assert.match(ad.frames[0].title, /نیاز/);
  assert.match(ad.frames[5].title, /اقدام/);
  assert.equal(deck.profile, 'presentation-storyboard');
  assert.match(deck.frames[0].title, /عنوان/);
  assert.match(deck.frames[5].title, /جمع‌بندی/);
});

test('arbitrary story topics are not mapped to hardcoded narrative profiles', () => {
  const plan = engine.build('داستان مردی که دنبال سگش میگردد', 'auto');
  assert.equal(plan.intent, 'story');
  assert.equal(plan.profile, 'story-narrative');
  assert.equal(plan.frames.length, 6);
  assert.doesNotMatch(plan.frames.map(frame => frame.subtitle).join(' '), /بازماندن در|رد پنجه|پشت نیمکت/);
});

test('NAVI server extracts a six-scene story plan from nested model response envelopes', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const server = fs.readFileSync(path.join(__dirname, '../modules/navi.js'), 'utf8');
  assert.match(server, /const findStoryPlan = \(value, depth = 0\) =>/);
  assert.match(server, /for \(const key of \["storyPlan", "reply", "plan", "payload", "data", "result", "response", "output", "content", "text"\]\)/);
  assert.match(server, /const extractedStoryPlan = findStoryPlan\(parsed\)/);
  assert.match(server, /storyPlan: validStoryPlan \? extractedStoryPlan : null/);
});

test('Story Lab routes story creation through the NAVI AI director and keeps the Snow Lite rig available', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'experiments/navi-story-animation-lab.html'), 'utf8');
  const director = fs.readFileSync(path.join(root, 'navi-story-director.js'), 'utf8');
  assert.match(html, /navi-story-director\.js/);
  assert.match(html, /NAVIStoryDirector\.create\(request,formula\)/);
  assert.match(html, /function aiDirectedVisual\(/);
  assert.match(html, /snowyCharacter\(x,y,scale,t,character\.mood/);
  assert.match(director, /page:"storyPage",storyPlan:true,storyDirector:true,isolatedContext:true/);
  assert.match(director, /length!==6/);
});

test('Story Lab Canvas renderer dispatches distinct visual compositions by creative intent', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '../experiments/navi-story-animation-lab.html'), 'utf8');
  for (const marker of ['function storyVisual(', 'function educationVisual(', 'function promotionVisual(', 'function presentationVisual(']) {
    assert.ok(html.includes(marker), 'missing dedicated renderer: ' + marker);
  }
  const sceneStart = html.indexOf('function scene(f,w,h,pal,t){');
  const sceneEnd = html.indexOf('function drawParticles', sceneStart);
  const scene = html.slice(sceneStart, sceneEnd);
  for (const intent of ["intent==='story'", "intent==='education'", "intent==='promotion'", "intent==='presentation'"]) {
    assert.ok(scene.includes(intent), 'scene dispatcher must handle ' + intent);
  }
});

test('AI-directed scenes use NAVI-authored environments; procedural scenery is reserved for the manual demo', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '../experiments/navi-story-animation-lab.html'), 'utf8');
  const renderer = html.slice(html.indexOf('function aiDirectedVisual'), html.indexOf('function scene('));
  assert.ok(html.includes('function drawStoryEnvironment(slide,w,h,z)'));
  assert.match(renderer, /if\(lastStoryPlan&&lastStoryPlan\.profile==="manual-shepherd-story"\)drawStoryEnvironment/);
  assert.match(renderer, /shape==='polygon'/);
  assert.match(renderer, /shape==='path'/);
  assert.ok(html.includes('const building='));
});

test('AI story director has a dedicated server prompt and visible request feedback', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const root = path.join(__dirname, '..');
  const server = fs.readFileSync(path.join(root, 'modules/navi.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'experiments/navi-story-animation-lab.html'), 'utf8');
  assert.match(server, /input\.storyDirector === true/);
  assert.match(server, /کارگردانی هوشمند NAVI برای استوری‌بورد و انیمیشن روایی/);
  assert.match(html, /در حال تحلیل و طراحی شش صحنه/);
  assert.match(html, /ساخت استوری‌بورد ناموفق بود:/);
  assert.match(html, /if\(mode===0\).*?s\('generateBtn'\)\.click\(\);return/s);
});

test('AI story director normalizes visual dimensions and supplies a title layer when scenes are shape-led', () => {
  const director = require('../navi-story-director.js');
  const plan = {
    version: 'nava.story.plan.v1',
    intent: 'story',
    continuity: 'The same man wears a navy winter coat and red scarf. His golden dog has a white chest and blue collar. The search stays around the same brick houses and neighborhood park.',
    slides: Array.from({ length: 6 }, (_, index) => ({
      headline: 'Scene ' + (index + 1),
      body: 'A distinct narrative beat.',
      sceneDescription: 'The scene changes the story.',
      characters: [{ id: 'man', kind: 'human', x: 50, y: 70, scale: 0.8, appearance: 'Man with a navy winter coat, red scarf, dark hair and a round face.' }],
      elements: [
        { type: 'shape', shape: 'rect', x: 0, y: 0, width: 100, height: 100, fill: '#123456' },
        { type: 'shape', shape: 'circle', x: 20, y: 20, width: 10, height: 10, fill: '#ffffff' },
        { type: 'shape', shape: 'line', x: 10, y: 40, width: 80, height: 2, stroke: '#ffffff' }
      ]
    }))
  };
  const result = director.normalizePlan(plan, 'test story');
  assert.equal(result.frames.length, 6);
  assert.equal(result.frames[0].aiSlide.elements.at(-1).type, 'text');
  assert.equal(result.frames[0].aiSlide.elements.at(-1).text, 'Scene 1');
  assert.equal(result.frames[0].aiSlide.elements[0].w, 100);
});

test('AI story director accepts scenes with a small number of valid model-authored visual elements', () => {
  const director = require('../navi-story-director.js');
  const plan = {
    version: 'nava.story.plan.v1',
    continuity: 'The same protagonist wears a dark green coat and a red scarf. The neighborhood includes the same brick houses, street lamps and a small park bench.',
    slides: Array.from({ length: 6 }, (_, index) => ({
      headline: 'Scene ' + (index + 1),
      body: 'A distinct scene beat.',
      characters: [{ id: 'hero', kind: 'human', x: 50, y: 70, scale: 0.8, appearance: 'The same hero has a dark green coat, red scarf, short dark hair and a small round face.' }],
      elements: [{ type: 'shape', shape: 'circle', x: 20, y: 30, w: 15, h: 15, fill: '#fff' }]
    }))
  };
  const result = director.normalizePlan(plan, 'test');
  assert.equal(result.frames.length, 6);
  assert.equal(result.frames[0].aiSlide.elements.length, 2);
});

test('AI story director uses a bounded output budget and short request timeout', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const server = fs.readFileSync(path.join(__dirname, '../modules/navi.js'), 'utf8');
  const director = fs.readFileSync(path.join(__dirname, '../navi-story-director.js'), 'utf8');
  assert.match(server, /storyDirector \? 50000/);
  assert.match(server, /storyDirector \? 8192/);
  assert.match(server, /storyDirector && \(primaryError\.name === "AbortError"/);
  assert.ok(director.includes("setTimeout(()=>controller.abort(),timeoutMs)"));
  assert.match(director, /۶ تا ۱۲ عنصر بصری/);
});

test('AI story director requires a substantive continuity bible and recurring character identity', () => {
  const director = require('../navi-story-director.js');
  const base = {
    version: 'nava.story.plan.v1',
    continuity: 'The same man wears a navy winter coat and red scarf; his small golden dog has a white chest and a blue collar. The search takes place around the same brick houses and park bench.',
    slides: Array.from({ length: 6 }, (_, index) => ({
      headline: 'Scene ' + (index + 1),
      body: 'A distinct narrative beat.',
      characters: [{ id: 'same-man', kind: 'human', x: 50, y: 70, scale: 0.8, appearance: 'Man with a navy winter coat, red scarf, dark hair and round face.' }],
      elements: [{ type: 'shape', shape: 'circle', x: 20, y: 30, w: 15, h: 15, fill: '#fff' }]
    }))
  };
  assert.equal(director.normalizePlan(base, 'test').frames.length, 6);
  assert.throws(() => director.normalizePlan({ ...base, continuity: 'man and dog' }, 'test'), /شناسنامه پیوستگی/);
});



test('NAVI Canvas code validator accepts bounded drawing code and rejects unsafe APIs or loops', () => {
  const director = require('../navi-story-director.js');
  const valid = 'ctx.clearRect(0,0,width,height); ctx.fillStyle="#123456"; ctx.fillRect(0,0,width,height); '.repeat(3);
  assert.equal(director.validateCanvasCode(valid), valid.trim());
  assert.doesNotThrow(() => director.validateCanvasCode(valid + 'ctx.fillText("window",0,0); function drawDetail(){ctx.stroke();}'));
  assert.throws(() => director.validateCanvasCode(valid + ' window.alert("blocked");'), /شناسه ممنوع: window/);
  assert.throws(() => director.validateCanvasCode(valid + ' fetch("https://example.com");'), /شناسه ممنوع: fetch/);
  assert.throws(() => director.validateCanvasCode(valid + ' while(true){}'), /حلقه نامحدود/);
  assert.throws(() => director.validateCanvasCode(valid + ' for(let i=0;i<100;i++){ }'), /حد عددی ثابت/);
});

test('NAVI Canvas code request is isolated to Story Lab and returns executable source', async () => {
  const director = require('../navi-story-director.js');
  const requests = [];
  const code = 'ctx.clearRect(0,0,width,height); ctx.fillStyle="#123456"; ctx.fillRect(0,0,width,height); '.repeat(4);
  const result = await director.createCanvasCode('یک داستان آزمایشی', {
    intent: 'story', continuity: 'A consistent hero and location across six scenes.',
    frames: Array.from({ length: 6 }, (_, index) => ({
      title: 'Scene ' + index, subtitle: 'Beat ' + index, storyBeat: 'Beat',
      aiSlide: { sceneDescription: 'A unique scene', characters: [], elements: [] }
    }))
  }, {
    token: 'test-token', expiry: Date.now() + 60000,
    apiUrl: 'https://example.test/navi-chat',
    fetchImpl: async (_url, options) => {
      requests.push(JSON.parse(options.body));
      return { ok: true, json: async () => ({ success: true, reply: code }) };
    }
  });
  assert.equal(result, code.trim());
  assert.equal(requests.length, 1);
  assert.equal(requests[0].page, 'storyPage');
  assert.equal(requests[0].canvasCode, true);
  assert.equal(requests[0].storyCanvasCode, true);
  assert.equal(requests[0].canvasScene, true);
  assert.match(requests[0].message, /داده دقیق شش صحنه/);
});

test('Story Lab keeps the established Canvas renderer as the active visual renderer', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'experiments/navi-story-animation-lab.html'), 'utf8');
  assert.match(html, /function aiDirectedVisual\(f,w,h,pal,t\)/);
  assert.match(html, /scene\(f,w,h,pal,state\.totalTime\)/);
  assert.doesNotMatch(html, /createCanvasCode\(request,directed\)/);
  assert.doesNotMatch(html, /installStoryCanvasSandbox/);
});

test('AI story director retries once when NAVI omits the structured storyboard', async () => {
  const director = require('../navi-story-director.js');
  const validPlan = {
    version: 'nava.story.plan.v1',
    intent: 'story',
    continuity: 'The same young man wears a dark blue coat and a red scarf. He has short dark hair and an oval face. The same small golden dog has a white chest and a blue collar. All scenes take place in the same quiet neighborhood with brick houses and a small park.',
    slides: Array.from({ length: 6 }, (_, index) => ({
      headline: 'Scene ' + (index + 1),
      body: 'A distinct narrative beat.',
      sceneDescription: 'The man continues searching for his missing dog.',
      characters: [{ id: 'hero', kind: 'human', x: 45, y: 70, scale: 0.8, appearance: 'Young man in a dark blue coat and red scarf, short dark hair, oval face.' }],
      elements: [{ type: 'shape', shape: 'house', x: 10, y: 25, w: 25, h: 40, fill: '#b88b65' }]
    }))
  };
  const responses = [
    { success: true, reply: 'Storyboard ready, but no structured plan was returned.', storyPlan: null },
    { success: true, reply: 'Structured storyboard returned.', storyPlan: validPlan }
  ];
  const requests = [];
  const result = await director.create('A man searches for his missing dog', 'auto', {
    token: 'test-token',
    expiry: Date.now() + 60000,
    apiUrl: 'https://example.test/navi-chat',
    fetchImpl: async (_url, options) => {
      requests.push(JSON.parse(options.body));
      return { ok: true, json: async () => responses.shift() };
    }
  });
  assert.equal(requests.length, 2, 'missing storyPlan must trigger one recovery request');
  assert.match(requests[1].message, /فقط یک شیء JSON معتبر/);
  assert.equal(result.frames.length, 6);
});

test('story director system contract requests complete semantic scene geometry and species-specific animal data', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const server = fs.readFileSync(path.join(__dirname, '../modules/navi.js'), 'utf8');
  assert.match(server, /elements آرایه ۶ تا ۱۲ عنصر/);
  assert.match(server, /shape=polygon/);
  assert.match(server, /shape=path/);
  assert.match(server, /اگر مکان طبیعت است، ساختمان یا خیابان نساز/);
  assert.match(server, /wolf, fox, horse, rabbit, bear, lion/);
  assert.match(server, /STORY_PLAN_OUTPUT_TRUNCATED/);
});
