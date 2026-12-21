const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'navi-first-frame-lab.html'),'utf8');
const sandbox=fs.readFileSync(path.join(root,'canvas-code-sandbox.js'),'utf8');
const main=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const helpers=main.slice(main.indexOf('function initialFrameExample('),main.indexOf('function clearResult('));
const api=fetch=>new Function('fetch','const MAX_CODE_LENGTH=28000;const API="https://nava-music-api.honrrpower.workers.dev/navi-chat";'+helpers+';return {initialFrameExample,initialCanvasInstruction,validateDirectCanvasCode,requestDirectCode}')(fetch);
const {initialFrameExample,initialCanvasInstruction,validateDirectCanvasCode}=api();
const sample='آشپز در حال درست کردن نیمرو';
const raw='ctx.fillStyle="#aaa"; ctx.fillRect(0,0,width,height); ctx.fillStyle="#222"; ctx.fillRect(50,50,300,300);';
test('page script parses and only loads the original drawing helpers and sandbox',()=>{
 new Function(main);
 assert.deepEqual([...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]),['canvas-human-figure.js','canvas-human-character.js','canvas-animal-figure.js','canvas-code-sandbox.js']);
});
test('instructions specify one still frame with all initial inventory and cook depth',()=>{
 assert.ok(initialFrameExample(sample));
 const prompt=initialCanvasInstruction(sample);
 for(const phrase of ['آشپز پشت اجاق','اجاق گاز','ماهیتابه','تخم‌مرغ','روغن','پیش‌زمینه','فقط تصویر آغازین','JavaScript خام','بدون JSON','محصول نهایی یا حرکت نساز'])assert.ok(prompt.includes(phrase),phrase);
 assert.ok(initialFrameExample('یک آشپز در حال درست کردن نیمرو است.'));
 assert.equal(initialFrameExample('باغبان نهال می‌کارد'),false);
 assert.ok(!initialCanvasInstruction('باغبان نهال می‌کارد').includes('آشپز'));
});
test('raw JavaScript and fenced JavaScript accepted without JSON extraction',()=>{
 assert.equal(validateDirectCanvasCode(raw),raw);
 assert.equal(validateDirectCanvasCode('\uFEFF  '+'```javascript\n'+raw+'\n```'),raw);
 assert.equal(validateDirectCanvasCode('const c=canvas.getContext("2d");c.fillRect(0,0,100,100);'),'const c=canvas.getContext("2d");c.fillRect(0,0,100,100);');
});
test('reject structured replies, empty/oversize text, HTML and disallowed API',()=>{
 for(const bad of [{code:raw},'', ' '.repeat(5),raw+' '.repeat(10)+'x'.repeat(28000),JSON.stringify({code:raw}),JSON.stringify(raw),'<script>'+raw+'</script>',raw+';fetch("https://example.invalid")',raw+';document.body.remove()',raw+';globalThis.localStorage',raw+';ctx.constructor',raw+';postMessage("x")',raw+';import("x")',raw+';new Worker("x")'])assert.throws(()=>validateDirectCanvasCode(bad),undefined,String(bad).slice(0,80));
});
test('single request uses existing canvas-code route; no maps or token in model input',async()=>{
 const calls=[];const {requestDirectCode}=api(async (url,options)=>{calls.push({url,options});return {ok:true,status:200,json:async()=>({success:true,reply:raw})}});
 assert.equal(await requestDirectCode(sample,'fixture-secret'),raw);
 assert.equal(calls.length,1);
 const {url,options}=calls[0];assert.equal(url,'https://nava-music-api.honrrpower.workers.dev/navi-chat');assert.equal(options.headers.Authorization,'Bearer fixture-secret');
 assert.ok(!options.body.includes('fixture-secret'));
 const b=JSON.parse(options.body);assert.deepEqual(Object.keys(b).sort(),['message','page','canvasCode','canvasLayer','isolatedContext','history','saveToMemory'].sort());
 assert.equal(b.page,'graphicDesignPage');assert.equal(b.canvasCode,true);assert.equal(b.canvasLayer,false);assert.equal(b.isolatedContext,true);assert.deepEqual(b.history,[]);assert.equal(b.saveToMemory,false);assert.ok(b.message.includes(sample));
});
test('server/schema/authorization errors surface without retry',async()=>{
 let count=0;const {requestDirectCode}=api(async()=>{count++;return {ok:true,status:200,json:async()=>({success:true,reply:'{"schema":"nava.visual.scene-plan.v1"}'})}});
 await assert.rejects(requestDirectCode(sample,'fixture'),/کد مستقیم/);assert.equal(count,1);
 const denied=api(async()=>({ok:false,status:401,json:async()=>({success:false})}));
 await assert.rejects(denied.requestDirectCode(sample,'fixture'),/نشست ورود/);
});
test('generated code is passed only to original isolated sandbox and rendered as text',()=>{
 assert.match(main,/await window\.NavaCanvasCodeSandbox\.render\(code,candidate\)/);
 assert.match(main,/codeView\.textContent=code/);
 assert.doesNotMatch(main,/\b(?:eval|new Function)\s*\(|\.innerHTML\s*=|\.srcdoc\s*=/);
 assert.match(main,/catch\(error\)\{clearResult\(\)/);
 assert.match(sandbox,/frame\.setAttribute\('sandbox','allow-scripts'\)/);
 assert.match(sandbox,/connect-src 'none'/);
 assert.match(sandbox,/self\.fetch=undefined/);
 assert.match(sandbox,/worker\.terminate\(\)/);
 assert.match(sandbox,/event\.source!==frame\.contentWindow/);
});
