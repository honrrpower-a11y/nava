/* Explicit topic-output routing; each output has its own isolated lab surface. */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.NavaTopicOutputRouter=api;
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const MODES=Object.freeze({
  scene:{label:'ویدیو صحنه‌ای',hint:'نمایش فرایند با تصویر اختصاصی و حرکت اشیا؛ بدون شخصیت انسانی.'},
  carousel:{label:'کاروسل',hint:'اسلایدهای تصویری، PNG تکی یا ZIP و ساخت انیمیشن MP4 از همان کاروسل، بدون تحلیل مجدد.'},
  animation:{label:'انیمیشن',hint:'تبدیل محتوای موضوع به انیمیشن متحرک؛ پیش‌نمایش و خروجی MP4.'},
  headline:{label:'ویدیوساز از درخواست',hint:'کلیپ آموزشی یا موضوعی تیتر‌وار؛ با پیش‌نمایش، ویرایش و خروجی MP4.'}
 });
 const LABS=Object.freeze({headline:'NavaHeadlineTopic',carousel:'NavaCarouselTopic',animation:'NavaCarouselTopic'});
 const owns=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
 async function dispatchOutput(mode,brief,engines,onReady=()=>{},onProgress=()=>{}){
  if(!owns(MODES,mode)||mode==='scene')throw Error('این مسیر فقط برای کاروسل، انیمیشن یا ویدیوساز تیتر‌وار است.');
  const request=String(brief||'').trim();
  if(!request)throw Error('ابتدا موضوع یا درخواست را بنویس.');
  const engine=await engines.load(mode);
  await engine.generate(request,{onProgress});
  onReady(mode);
  return [mode];
 }
 function mount(root,{sceneBusy=()=>false,stopScenePreview=()=>{}}={}){
  const $=id=>root.querySelector('#'+id),mode=$('navaTopicOutputMode'),brief=$('navaVideoBrief'),button=$('navaTopicOutputBuild'),status=$('navaTopicOutputStatus'),hint=$('navaTopicOutputHint'),output=$('navaTopicOutputResults'),sceneButton=$('navaVideoAskNavi');
  if(!mode||!brief||!button||!status||!hint||!output||!sceneButton)return;
  const frames={headline:$('navaTopicHeadlineFrame'),carousel:$('navaTopicCarouselFrame'),animation:$('navaTopicAnimationFrame')};
  if(Object.values(frames).some(frame=>!frame))return;
  const completed={},exportObservers={};let busy=false,activeMode=owns(MODES,mode.value)?mode.value:'scene';
  const tabs=[...root.querySelectorAll('[data-build-mode]')];let savedTabs=null;
  const text=()=>brief.value.trim();
  const isNavi=()=>root.dataset.buildModeActive!=='manual';
  const getEngine=key=>{try{return frames[key].contentWindow?.[LABS[key]]||null}catch(_){return null}};
  const labBusy=()=>Object.keys(frames).some(key=>getEngine(key)?.isExporting?.()===true);
  function refresh(){
   const alt=isNavi()&&activeMode!=='scene';
   root.dataset.topicOutput=activeMode;
   hint.textContent=MODES[activeMode].hint;
   button.textContent='ساخت '+MODES[activeMode].label+' با NAVI';
   button.hidden=!alt;status.hidden=!alt;output.hidden=!alt;
   for(const key of Object.keys(frames)){
    const visible=alt&&activeMode===key&&completed[key]===text();
    frames[key].hidden=!visible;
    if(!visible)getEngine(key)?.pause?.();
   }
   mode.disabled=busy||sceneBusy()||labBusy();
   button.disabled=busy||sceneBusy()||labBusy();
   brief.disabled=busy||labBusy();
  }
  function report(message){status.textContent=message}
  function select(){
   if(!owns(MODES,mode.value)||busy||sceneBusy()||labBusy()){mode.value=activeMode;return}
   if(activeMode==='scene'&&mode.value!=='scene')stopScenePreview();
   activeMode=mode.value;
   report('آمادهٔ ساخت '+MODES[activeMode].label+' از درخواست فعلی.');
   refresh();
  }
  mode.addEventListener('change',select);
  brief.addEventListener('input',()=>{if(!busy){report('برای درخواست جدید، ساخت را بزن.');refresh()}});
  function load(key){
   const frame=frames[key];
   delete completed[key];exportObservers[key]?.disconnect();delete exportObservers[key];refresh();
   return new Promise((resolve,reject)=>{
    let timer;
    const clean=()=>{clearTimeout(timer);frame.removeEventListener('load',ready);frame.removeEventListener('error',fail)};
    const fail=()=>{clean();reject(Error('بارگذاری '+MODES[key].label+' ناموفق بود. صفحه را تازه‌سازی کن.'))};
    const ready=()=>{
     const engine=getEngine(key);if(!engine?.generate){fail();return}
     clean();
     const record=frame.contentDocument?.getElementById('record');
     if(record){const childObserver=new MutationObserver(refresh);childObserver.observe(record,{attributes:true,attributeFilter:['disabled']});exportObservers[key]=childObserver}
     resolve(engine);
    };
    timer=setTimeout(fail,20000);
    frame.addEventListener('load',ready);frame.addEventListener('error',fail);
    frame.loading='eager';frame.src=frame.dataset.src;
   });
  }
  button.addEventListener('click',async()=>{
   if(!isNavi()||activeMode==='scene'||busy||sceneBusy()||labBusy())return;
   const request=text(),chosen=activeMode;
   if(!request){report('ابتدا موضوع یا درخواست را بنویس.');brief.focus();return}
   busy=true;brief.disabled=true;savedTabs=tabs.map(tab=>tab.disabled);tabs.forEach(tab=>tab.disabled=true);
   delete completed[chosen];refresh();report('NAVI در حال ساخت '+MODES[chosen].label+' است…');
   try{
    await dispatchOutput(chosen,request,{load},key=>{
     completed[key]=request;refresh();
     report('خروجی '+MODES[key].label+' آمادهٔ بررسی و دریافت است.');
    },message=>report(message));
    report('خروجی '+MODES[chosen].label+' آماده شد؛ پیش‌نمایش و ابزارهای مربوط به همین خروجی نمایش داده شده‌اند.');
   }catch(error){report('ساخت '+MODES[chosen].label+' ناموفق بود: '+String(error?.message||error))}
   finally{busy=false;tabs.forEach((tab,i)=>tab.disabled=savedTabs[i]);savedTabs=null;refresh()}
  });
  const observer=new MutationObserver(refresh);
  observer.observe(root,{attributes:true,attributeFilter:['data-build-mode-active']});
  observer.observe(sceneButton,{attributes:true,attributeFilter:['disabled']});
  const render=$('navaVideoRender');if(render)observer.observe(render,{attributes:true,attributeFilter:['disabled']});
  window.addEventListener('focus',refresh);
  refresh();
 }
 return Object.freeze({MODES,dispatchOutput,mount});
});
