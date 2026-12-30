const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {MODES,dispatchOutput}=require('../navi-topic-output-router.js');
function fixture(){
 const calls=[],ready=[];
 return {calls,ready,engines:{load:async type=>{calls.push(['load',type]);return {generate:async(brief,options)=>{calls.push(['generate',type,brief,options]);return {type}}}}},done:key=>ready.push(key)};
}
test('four explicit output choices exist; scene video remains on its original renderer',async()=>{
 assert.deepEqual(Object.keys(MODES),['scene','carousel','animation','headline']);
 const f=fixture();await assert.rejects(dispatchOutput('scene','نیمرو',f.engines),/مسیر/);await assert.rejects(dispatchOutput('unknown','نیمرو',f.engines));await assert.rejects(dispatchOutput('carousel',' ',f.engines));assert.deepEqual(f.calls,[]);
});
test('carousel, animation, and headline video dispatch to distinct output surfaces',async()=>{
 for(const mode of ['carousel','animation','headline']){
  const f=fixture();assert.deepEqual(await dispatchOutput(mode,'  نیمرو  ',f.engines,f.done),[mode]);
  assert.deepEqual(f.calls.map(x=>x.slice(0,2)),[['load',mode],['generate',mode]]);
  assert.equal(f.calls[1][2],'نیمرو');assert.deepEqual(f.ready,[mode]);
 }
});
test('carousel and animation share a renderer but remain separate selectable and display modes',()=>{
 const router=fs.readFileSync('navi-topic-output-router.js','utf8'),index=fs.readFileSync('index.html','utf8'),lab=fs.readFileSync('navi-carousel-motion-lab.html','utf8');
 assert.match(router,/carousel:'NavaCarouselTopic',animation:'NavaCarouselTopic'/);
 assert.match(index,/<option value="carousel">/);assert.match(index,/<option value="animation">/);assert.match(index,/<option value="headline">/);
 assert.match(index,/id="navaTopicAnimationFrame"[^>]+output=animation/);
 assert.match(lab,/topicParams.get\('output'\)==='animation'/);
 assert.match(lab,/embedded-topic\.embedded-animation \.video-box\{display:block!important\}/);
 assert.doesNotMatch(lab,/embedded-topic:not\(\.embedded-animation\) \.video-box\{display:none/);
 assert.match(MODES.carousel.hint,/MP4/);
 assert.match(lab,/embedded-topic\.embedded-animation #slides\{display:none!important\}/);
});
test('headline video remains its own lab and the scene/story renderer is not routed through carousel or animation',()=>{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('video-studio.js','utf8');
 assert.match(html,/id="navaVideoAskNavi" data-topic-scene-only/);
 assert.match(html,/id="navaTopicHeadlineFrame"[^>]+navi-prompt-motion-video-lab\.html/);
 assert.match(html,/id="navaTopicCarouselFrame"[^>]+navi-carousel-motion-lab\.html/);
 assert.match(js,/if\(\(\$\("navaTopicOutputMode"\)\?\.value\|\|"scene"\)!=="scene"\)return/);
 assert.match(js,/window\.NavaTopicOutputRouter\?\.mount\(root/);
});
test('embedded labs expose only their approved generation bridges',()=>{
 const headline=fs.readFileSync('navi-prompt-motion-video-lab.html','utf8'),carousel=fs.readFileSync('navi-carousel-motion-lab.html','utf8');
 for(const code of [headline,carousel]){assert.doesNotThrow(()=>new Function(code.match(/<script>\s*([\s\S]*?)<\/script>/)[1]));assert.match(code,/window\.parent!==window/)}
 assert.match(headline,/if\(embeddedTopic\)window\.NavaHeadlineTopic/);
 assert.match(carousel,/if\(embeddedTopic\)window\.NavaCarouselTopic/);
});

test('media router forwards the original prompt to the text-to-video lab and auto-exports MP4 once',()=>{
 const media=fs.readFileSync('navi-media-lab.html','utf8');
 const video=fs.readFileSync('navi-prompt-motion-video-lab.html','utf8');
 assert.match(media,/select\(tab,options=\{\}\)/);
 assert.match(media,/options\.autoTopic\?"\?embed=topic":""/);
 assert.match(media,/pendingAutoRun=null;[\s\S]*api\.generateAndExport\(job\.request\)/);
 assert.match(media,/pendingAutoRun=\{id:\+\+autoRunSequence,request\}/);
 assert.match(video,/async generateAndExport\(request\)/);
 assert.match(video,/await this\.generate\(request\)/);
 assert.match(video,/const completed=await makeMp4\(\)/);
 assert.match(video,/return true;/);
 assert.match(video,/nava-prompt-motion-video\.mp4/);
});

test('step-by-step instructional route automatically transfers the prompt and exports MP4',()=>{
 const media=fs.readFileSync('navi-media-lab.html','utf8');
 const step=fs.readFileSync('navi-step-video-lab.html','utf8');
 assert.match(media,/target==="navi-step-video-lab\.html"\?child&&child\.NavaStepVideo/);
 assert.match(media,/route\.target==="navi-prompt-motion-video-lab\.html"\|\|route\.target==="navi-step-video-lab\.html"/);
 assert.match(media,/await api\.generateAndExport\(job\.request\)/);
 assert.match(step,/if\(embeddedTopic\)window\.NavaStepVideo/);
 assert.match(step,/async generateAndExport\(request\)/);
 assert.match(step,/await analyze\(\);if\(!story\)/);
 assert.match(step,/await buildFrames\(\);if\(frames\.length!==story\.scenes\.length\)/);
 assert.match(step,/const completed=await makeMp4\(\)/);
 assert.match(step,/return true;/);
 assert.match(step,/return false/);
});
