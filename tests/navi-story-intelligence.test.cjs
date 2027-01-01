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
  assert.match(html, /تحلیل درخواست و ساخت ۶ فریم/);
  assert.match(html, /const request=briefInput\.value\.trim\(\)/);
  assert.match(html, /generate\(state\.topic,state\.formula\)/);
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
