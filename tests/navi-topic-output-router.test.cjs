const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {MODES,carouselFromHeadline,dispatchOutput}=require('../navi-topic-output-router.js');
const plan={schema:'nava.visual.motion-steps.v1',title:'آموزش نیمرو',subtitle:'سه نکته',steps:[
 {title:'مواد لازم',description:'تخم‌مرغ تازه آماده است.',lines:['ماهیتابه تمیز','روغن کم','نمک']},
 {title:'شروع پخت',description:'روغن گرم می‌شود.',lines:['حرارت متوسط','شکستن تخم‌مرغ','سفیده در تابه']},
 {title:'نتیجه',description:'نیمرو آماده می‌شود.',lines:['سفیده بسته','زرده پخته','بشقاب سرو']}
]};
function fixture({failCarousel=false}={}){
 const calls=[],ready=[];
 return {calls,ready,engines:{load:async type=>{calls.push(['load',type]);return {generate:async(brief,options)=>{calls.push(['generate',type,brief,options]);if(failCarousel&&type==='carousel')throw Error('artwork unavailable');return type==='headline'?plan:{slideCount:3}}}}},done:key=>ready.push(key)};
}
test('exactly four explicit output choices exist, and scene dispatch belongs to the existing renderer',async()=>{
 assert.deepEqual(Object.keys(MODES),['scene','carousel','headline','both']);
 const f=fixture();await assert.rejects(dispatchOutput('scene','نیمرو',f.engines),/مسیر/);await assert.rejects(dispatchOutput('unknown','نیمرو',f.engines));await assert.rejects(dispatchOutput('carousel',' ',f.engines));assert.deepEqual(f.calls,[]);
});
test('carousel invokes only the existing carousel engine; headline invokes only the existing headline engine',async()=>{
 for(const mode of ['carousel','headline']){
  const f=fixture();assert.deepEqual(await dispatchOutput(mode,'  نیمرو  ',f.engines,f.done),[mode]);assert.deepEqual(f.calls.map(x=>x.slice(0,2)),[['load',mode],['generate',mode]]);assert.equal(f.calls[1][2],'نیمرو');assert.deepEqual(f.ready,[mode]);
 }
});
test('both uses the reviewed headline scenario exactly once and passes its matching headings and notes to carousel',async()=>{
 const f=fixture();assert.deepEqual(await dispatchOutput('both','نیمرو',f.engines,f.done),['headline','carousel']);
 assert.deepEqual(f.calls.map(x=>x.slice(0,2)),[['load','headline'],['generate','headline'],['load','carousel'],['generate','carousel']]);
 assert.equal(f.calls[1][3].shared,true);assert.deepEqual(f.calls[3][3].content,carouselFromHeadline(plan));
 assert.deepEqual(f.calls[3][3].content.slides.map(s=>s.title),plan.steps.map(s=>s.title));
 assert.deepEqual(f.calls[3][3].content.slides[0].items,[plan.steps[0].description,...plan.steps[0].lines]);assert.deepEqual(f.ready,['headline','carousel']);
});
test('invalid shared data is not silently replaced or hallucinated; partial result remains available',async()=>{
 const bad=structuredClone(plan);bad.steps[0].lines=[];
 assert.throws(()=>carouselFromHeadline(bad),/جزئیات/);
 const f=fixture({failCarousel:true});await assert.rejects(dispatchOutput('both','نیمرو',f.engines,f.done),/artwork unavailable/);assert.deepEqual(f.ready,['headline']);
});
test('main studio preserves its native scene button and connects real same-origin lab routes',()=>{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('video-studio.js','utf8');
 assert.match(html,/id="navaTopicOutputMode"/);assert.match(html,/id="navaVideoAskNavi" data-topic-scene-only/);
 assert.match(html,/id="navaTopicHeadlineFrame"[^>]+data-src="navi-prompt-motion-video-lab.html\?embed=topic/);
 assert.match(html,/id="navaTopicCarouselFrame"[^>]+data-src="navi-carousel-motion-lab.html\?embed=topic/);
 assert.ok(html.indexOf('src="navi-topic-output-router.js')<html.indexOf('src="video-studio.js'));
 assert.match(js,/if\(\(\$\("navaTopicOutputMode"\)\?\.value\|\|"scene"\)!=="scene"\)return/);
 assert.match(js,/window\.NavaTopicOutputRouter\?\.mount\(root/);
});
test('only embedded labs expose the trusted generation bridge, with no second content analysis in shared mode',()=>{
 const headline=fs.readFileSync('navi-prompt-motion-video-lab.html','utf8'),carousel=fs.readFileSync('navi-carousel-motion-lab.html','utf8'),art=fs.readFileSync('navi-carousel-artwork.js','utf8');
 for(const code of [headline,carousel]){assert.doesNotThrow(()=>new Function(code.match(/<script>\s*([\s\S]*?)<\/script>/)[1]));assert.match(code,/window.parent!==window/)}
 assert.match(headline,/if\(embeddedTopic\)window\.NavaHeadlineTopic/);
 assert.match(carousel,/if\(embeddedTopic\)window\.NavaCarouselTopic/);
 assert.match(carousel,/provided\?validateContent\(provided\):await requestContent\(request\)/);
 assert.match(carousel,/topicOnly:embeddedTopic/);assert.match(art,/topicOnly\)await window\.NavaCanvasCodeSandbox\.render\(code,artwork,\{humanEntities:\[\]\}\)/);
});
