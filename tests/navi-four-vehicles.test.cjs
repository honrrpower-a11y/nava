const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const names=['part0.txt','part1.txt','part2.txt','part3.txt','part4.txt'];
const source=names.map(n=>fs.readFileSync(path.join(root,'experiments/vehicles-src',n),'utf8')).join('');
test('assembled vehicle lab scripts parse',()=>{
 const scripts=source.split('<script>').slice(1).map(s=>s.split('</script>')[0]);
 assert.equal(scripts.length,2);
 for(const script of scripts)new Function(script);
});
test('NAVI returns direct Canvas JavaScript, not a JSON blueprint',()=>{
 assert.ok(source.includes('function validateNaviCanvasCode(code)'));
 assert.ok(source.includes('function extractNaviCanvasCode(reply)'));
 assert.ok(source.includes('خروجی فقط کد اجرایی JavaScript'));
 assert.ok(source.includes('کل صحنه درخواستی را از صفر بساز'));
 assert.ok(source.includes('580×326'));
 assert.ok(source.includes('حداقل ۳۰ و حداکثر ۶۰۰ فرمان رسم'));
 assert.ok(source.includes('راننده داخل کابین و پشت شیشه'));
 assert.ok(source.includes('کوهستان را با خط‌الرأس چندلایه'));
 assert.ok(source.includes('حرکت از نظر فیزیکی قابل فهم و مستقل باشد'));
 assert.ok(source.includes('یک بار کد را اصلاح می‌کند'));
 assert.ok(source.includes('علت دقیق خطا'));
 assert.ok(source.includes('new Function("ctx","time","width","height","Math"'));
 assert.doesNotMatch(source,/vehicleBlueprint|validateVehicleBlueprint|drawCustomVehicle\\(t\\).*parts/);
});
test('Canvas response extraction tolerates code fences and short natural-language wrappers',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 const helpers=new Function(source.slice(start,end)+';return {extractNaviCanvasCode,validateNaviCanvasCode};')();
 const good="ctx.fillStyle='#cc0000';ctx.beginPath();ctx.moveTo(10,10);ctx.lineTo(200,20);ctx.lineTo(100,120);ctx.closePath();ctx.fill();ctx.fillRect(20,20,30,40);";
 assert.equal(helpers.extractNaviCanvasCode("```javascript\n"+good+"\n```"),good);
 assert.equal(helpers.extractNaviCanvasCode("کد Canvas: "+good+"\nتوضیح: پایان"),good);
 assert.equal(helpers.validateNaviCanvasCode("کد زیر:\n"+good),good);
});
test('Canvas code is executed only in an opaque sandbox with restrictive CSP',()=>{
 assert.ok(source.includes('setAttribute("sandbox","allow-scripts")'));
 assert.ok(source.includes('default-src'));
 assert.ok(source.includes('connect-src'));
 assert.ok(source.includes('event.origin!=="null"'));
 assert.ok(source.includes('const safeCtx=new Proxy(raw'));
 assert.ok(source.includes('methods.has(key)'));
 assert.ok(source.includes('props.has(key)'));
});
test('Canvas code validator rejects browser access, loops, dynamic evaluation and unknown APIs',()=>{
 const start=source.indexOf('function extractNaviCanvasCode(reply){');
 const end=source.indexOf('let activeNaviSandbox=null;',start);
 assert.ok(start>=0&&end>start);
 const validate=new Function(source.slice(start,end)+';return validateNaviCanvasCode;')();
 const good="ctx.fillStyle='#cc0000';ctx.beginPath();ctx.moveTo(10,10);ctx.lineTo(200,20);ctx.lineTo(100,120);ctx.closePath();ctx.fill();ctx.fillRect(20,20,30,40);";
 assert.equal(validate(good),good);
 for(const bad of [
  good+'window.localStorage.getItem("x");',
  good+'while(true){}',
  good+'eval("alert(1)")',
  good+'ctx.canvas.width=999999;',
  good+'ctx.drawImage(document.body,0,0);',
  good+'new Image();',
  good+'ctx.unknownMethod();'
 ])assert.throws(()=>validate(bad));
});
test('custom Canvas output is passed as frames; no blueprint renderer remains',()=>{
 assert.ok(source.includes("navi:vehicle-code-start"));
 assert.ok(source.includes("navi:vehicle-code-frame"));
 assert.ok(source.includes("ctx.drawImage(frame,x,y,w,h)"));
 assert.ok(source.includes("drawCustomVehicle(x,y,w,h)"));
 assert.doesNotMatch(source,/vehicleBlueprint|validateVehicleBlueprint|navi:vehicle-plan/);
 assert.ok(!source.includes('eval('));
 assert.ok(!source.includes('.innerHTML ='));
});
