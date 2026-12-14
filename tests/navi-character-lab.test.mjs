import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../navi-character-lab.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
const script = scripts.at(-1);

test('standalone NAVI character lab is syntactically valid and isolated from Video Studio', () => {
  assert.ok(script);
  assert.doesNotThrow(() => new Function(script));
  assert.ok(html.includes('id="apply"'));
  assert.ok(html.includes('id="scene"'));
  assert.ok(!html.includes('video-studio.js'));
  assert.ok(!html.includes('navi-canvas-design.html</script>'));
});

test('NAVI natural-language instructions produce constrained incremental JavaScript character commands', () => {
  assert.ok(script.includes('فقط ویژگی‌هایی را تغییر بده که کاربر صریحاً خواسته است'));
  assert.ok(script.includes('هیچ JSON، شیء تنظیمات، Markdown'));
  assert.ok(script.includes('setCharacter("gender"'));
  assert.ok(script.includes('setCharacterColor'));
  assert.ok(script.includes('isolatedContext:true'));
  assert.ok(script.includes('history:[]'));
  assert.ok(script.includes('saveToMemory:false'));
  assert.ok(script.includes('applyNaviCode(code)'));
});
test('character renderer applies body identity, clothing, face, and appearance settings', () => {
  for (const token of ['cfg.stature', 'cfg.body', 'cfg.age', 'cfg.hairStyle', 'cfg.facialHair', 'cfg.clothing', 'cfg.expression', 'cfg.glasses', 'cfg.headScale']) {
    assert.ok(script.includes(token), 'missing renderer support for ' + token);
  }
  assert.ok(script.includes('function capsule('));
  assert.ok(script.includes('function drawHuman('));
  assert.ok(script.includes('function drawDog('));
});

test('human movement supports standing, walking, running, waving, jumping, and pause', () => {
  for (const mode of ['stand', 'walk', 'run', 'wave', 'jump']) assert.ok(html.includes('data-mode="' + mode + '"'));
  assert.ok(script.includes("mode==='wave'"));
  assert.ok(script.includes("mode==='jump'"));
  assert.ok(script.includes('paused'));
  assert.ok(script.includes('requestAnimationFrame(loop)'));
});

test('character controls and PNG export are wired to the live renderer', () => {
  assert.ok(script.includes("addEventListener('input'"));
  assert.ok(script.includes("toDataURL('image/png')"));
  assert.ok(script.includes('updateView()'));
  assert.ok(script.includes('draw(time)'));
});

test('character identity supports gender, face shapes, hairstyle variety, detailed hands, and outfit silhouettes', () => {
  for (const token of ["gender:['female','male','androgynous']", "faceShape:['oval','round','angular','heart']", "'braid'", "'bob'", "const drawHand=", "shoulderWidth=", "hipWidth=", "/suit|formal|کت.?شلوار/", "/dress|لباس.?مجلسی|پیراهن.?زنانه/", "/coat|lab|پزشک|آزمایشگاه/"]) {
    assert.ok(script.includes(token), 'missing character identity feature: ' + token);
  }
  assert.ok(script.includes('setCharacter("gender", "female|male|androgynous")'));
});

test('character lab asks NAVI for direct JavaScript commands, never a JSON config contract', () => {
  assert.ok(script.includes('هیچ JSON، شیء تنظیمات، Markdown'));
  assert.ok(script.includes('setCharacterColor'));
  assert.ok(script.includes('setCharacterNumber'));
  assert.ok(script.includes('function extractNaviCode(value,depth=0)'));
  assert.ok(script.includes('function applyNaviCode(source)'));
  assert.ok(!script.includes('nava.character.config.v1'));
  assert.ok(!script.includes('function findConfig('));
  assert.ok(script.includes('applyNaviCode(code)'));
});
