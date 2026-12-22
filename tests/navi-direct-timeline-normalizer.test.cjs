const assert = require("node:assert/strict");
const fs = require("node:fs");
const { normalize } = require("../navi-direct-timeline.js");
const sounds = ["none","whoosh","chime","click"];
const opts = extra => ({ requestedSeconds: 10, photoCount: 2, includeText: true, includeSound: true, sounds, ...extra });

{
 const indexedTable=[
  "| مرحله | مدت نمایش | مدت حرکت | اتصال | شرح بصری | نوشته |",
  "|---|---:|---:|---|---|---|",
  "| ۱ | 6 ثانیه | 3 ثانیه | برش | نمای نزدیک آشپز که روغن را در ماهیتابه گرم می‌کند و شعله را تنظیم می‌کند | روغن را گرم کنید |",
  "| ۲ | 4 ثانیه | 2 ثانیه | ادامه | آشپز تخم‌مرغ را در همان ماهیتابه می‌شکند و سفیده را تا بستن کامل می‌پزد | تخم‌مرغ را اضافه کنید |"
 ].join("\n");
 const result=normalize(indexedTable,opts());
 assert.deepEqual(result.shots.map(x=>x.seconds),[6,4]);
 assert.deepEqual(result.shots.map(x=>x.motionSeconds),[3,2]);
 assert.deepEqual(result.shots.map(x=>x.mode),["cut","continue"]);
 assert.equal(result.shots[1].caption,"تخم‌مرغ را اضافه کنید");
}
 
const pipe = [
  "مدت نمایش | مدت حرکت | اتصال | شرح بصری | نوشته",
  "| --- | --- | --- | --- | --- |",
  "6 | 3 | برش | نمای نزدیک آشپز که روغن را در ماهیتابه گرم می‌کند و سپس تخم‌مرغ را آماده می‌کند | روغن را گرم کنید.",
  "4 | 2 | ادامه | همان آشپز تخم‌مرغ را داخل ماهیتابه می‌شکند و سفیده را می‌پزد | تخم‌مرغ را اضافه کنید.",
  "صدا: chime"
].join("\n");
{
 const result=normalize(pipe,opts());
 assert.equal(result.shots.length,2);
 assert.deepEqual(result.shots.map(x=>x.seconds),[6,4]);
 assert.deepEqual(result.shots.map(x=>x.motionSeconds),[3,2]);
 assert.deepEqual(result.shots.map(x=>x.mode),["cut","continue"]);
 assert.match(result.shots[0].description,/روغن را در ماهیتابه گرم/);
 assert.equal(result.shots[1].caption,"تخم‌مرغ را اضافه کنید.");
 assert.equal(result.sound,"chime");
}

{
 const labeled="نوشته: روغن را گرم کنید؛ شرح بصری: آشپز در نمای نزدیک روغن را داخل ماهیتابه می‌ریزد و حرارت را تنظیم می‌کند؛ اتصال: برش؛ مدت حرکت: ۲ ثانیه؛ مدت نمایش: ۶ ثانیه\nنوشته: تخم‌مرغ را اضافه کنید؛ شرح بصری: آشپز تخم‌مرغ را داخل ماهیتابه می‌شکند و سفیده به‌آرامی می‌بندد؛ اتصال: ادامه؛ مدت حرکت: ۲ ثانیه؛ مدت نمایش: ۴ ثانیه";
 const result=normalize(labeled,opts());
 assert.deepEqual(result.shots.map(x=>x.seconds),[6,4]);
 assert.deepEqual(result.shots.map(x=>x.motionSeconds),[2,2]);
 assert.deepEqual(result.shots.map(x=>x.mode),["cut","continue"]);
 assert.equal(result.shots[0].caption,"روغن را گرم کنید");
}

{
 const json=JSON.stringify({sound:"whoosh",steps:[
  {displayDuration:"۶ ثانیه",movementDuration:"۳ ثانیه",connection:"برش",visualDescription:"نمای نزدیک آشپز که روغن را در ماهیتابه گرم می‌کند و شعله را تنظیم می‌کند",onScreenText:"روغن را گرم کنید."},
  {seconds:4,motionSeconds:2,transition:"continue",description:"آشپز تخم‌مرغ را در ماهیتابه می‌شکند و سفیده را تا بستن کامل می‌پزد",caption:"تخم‌مرغ را اضافه کنید."}
 ]});
 const result=normalize(json,opts());
 assert.equal(result.shots[0].seconds,6);
 assert.equal(result.shots[0].motionSeconds,3);
 assert.equal(result.shots[1].mode,"continue");
 assert.equal(result.sound,"whoosh");
}

{
 const markdown="| duration: 6 | motion duration: 3 | transition: cut | visual description: Chef warms oil in a pan and adjusts the heat carefully | caption: Warm the oil. |\n| duration: 4 | motion duration: 2 | transition: continue | visual description: Chef cracks an egg into the pan and cooks until the white sets | caption: Add the egg. |";
 const result=normalize(markdown,opts());
 assert.deepEqual(result.shots.map(x=>x.seconds),[6,4]);
 assert.deepEqual(result.shots.map(x=>x.motionSeconds),[3,2]);
 assert.equal(result.shots[1].mode,"continue");
 assert.equal(result.shots[1].caption,"Add the egg.");
}

{
 const result=normalize("6 | 0 | cut | A static establishing shot shows the full kitchen and the prepared ingredients | —",{
  requestedSeconds:6,photoCount:1,includeText:false,includeSound:false,sounds
 });
 assert.equal(result.shots[0].motionSeconds,0);
 assert.equal(result.shots[0].caption,"");
 assert.equal(result.sound,"none");
}

assert.throws(()=>normalize("6 | 7 | cut | A chef prepares the pan and checks the oil temperature | Heat the oil.",opts()),/مدت حرکت/);
assert.throws(()=>normalize("6 | 3 | cut | A chef prepares the pan and checks the oil temperature | Heat the oil.",{...opts({photoCount:1}),requestedSeconds:8}),/مدت کل درخواستی/);
assert.throws(()=>normalize("6 | 3 | cut | A chef prepares the pan and checks the oil temperature",opts()),/قالب یکی از ردیف‌ها/);
console.log("NAVI direct timeline normalization regression tests passed.");

{
 const html=fs.readFileSync(require.resolve("../index.html"),"utf8");
 const studio=fs.readFileSync(require.resolve("../video-studio.js"),"utf8");
 assert.doesNotMatch(html,/navi-direct-timeline\.js\?v=production-normalizer/,"The lab-only timeline parser must not be injected into the production studio.");
 assert.doesNotMatch(studio,/NavaDirectTimelineNormalizer|normalizer\.normalize\(timeline/,"Production video must consume the already-validated timeline returned by the isolated NAVI engine.");
 assert.match(studio,/const requested=directRequestedDuration\(brief\),preferences=directCopyPreferences\(brief\),shots=timeline\?\.shots/,"Production video keeps its stable validated timeline contract.");
}
{
 const rawShots=[{seconds:5,motionSeconds:2,mode:"cut",description:"A chef warms the pan and checks the oil temperature carefully",caption:"Warm the pan."}];
 normalize({shots:rawShots,sound:"chime"},{requestedSeconds:5,photoCount:0,includeText:true,includeSound:true,sounds});
 assert.equal(Object.hasOwn(rawShots,"sound"),false,"Normalization must not mutate NAVI's original shot array.");
}
