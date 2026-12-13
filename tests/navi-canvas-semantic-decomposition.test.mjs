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
  assert.ok(mainScript.includes('background، back، middle، front'));
  assert.ok(mainScript.includes('روابط داخل/روی/کنار'));
});

test('the Canvas page script remains syntactically valid', () => {
  assert.doesNotThrow(() => new Function(mainScript));
});

test('NAVI composition prompts enforce hierarchy, natural grouping, spatial contact, and breathing room', () => {
  assert.ok(mainScript.includes('یک سوژه اصلی با بیشترین وزن بصری'));
  assert.ok(mainScript.includes('از فاصله‌های مساوی و اندازه‌های یکسانِ بی‌دلیل پرهیز کن'));
  assert.ok(mainScript.includes('قواعد کارگردانی صحنه'));
  assert.ok(mainScript.includes('نسبت طول به عرض و فرم طبیعی هر موجودیت را حفظ کن'));
  assert.ok(mainScript.includes('سایه تماس زیر اشیا'));
});
