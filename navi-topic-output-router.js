/* Explicit topic-output routing; existing renderers remain independent. */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.NavaTopicOutputRouter=api;
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const MODES=Object.freeze({
  scene:{label:'ویدیو صحنه‌ای',hint:'نمایش فرایند با تصویر اختصاصی و حرکت اشیا؛ بدون شخصیت انسانی.'},
  carousel:{label:'کاروسل',hint:'اسلایدهای تصویری مستقل؛ پیش‌نمایش، PNG تکی و ZIP.'},
  headline:{label:'ویدیوساز از درخواست',hint:'کلیپ آموزشی یا موضوعی تیتر‌وار؛ با پیش‌نمایش، تنظیمات و MP4.'},
  both:{label:'کاروسل و ویدیوساز از درخواست',hint:'یک سناریوی مشترک برای تیترهای کلیپ و اسلایدهای کاروسل؛ هر خروجی جداگانه قابل دریافت است.'}
 });
 const LABS=Object.freeze({headline:'NavaHeadlineTopic',carousel:'NavaCarouselTopic'});
 const owns=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
 const cleanText=value=>typeof value==='string'?value.trim().replace(/[\r\n\t]+/g,' '):'';
 function carouselFromHeadline(plan){
  if(plan?.schema!=='nava.visual.motion-steps.v1'||!Array.isArray(plan.steps)||plan.steps.length<3||plan.steps.length>7)throw Error('سناریوی مشترک معتبر نیست.');
  const title=cleanText(plan.title);
  if(!title||title.length>100)throw Error('عنوان سناریوی مشترک معتبر نیست.');
  const slides=plan.steps.map((step,i)=>{
   const heading=cleanText(step?.title),description=cleanText(step?.description);
   const items=[...new Set([description,...(Array.isArray(step?.lines)?step.lines.slice(0,4).map(cleanText):[])].filter(Boolean))];
   if(!heading||heading.length>110||!description||items.length<3||items.length>5||items.some(x=>x.length>150))throw Error('جزئیات مرحله '+(i+1)+' برای ساخت هر دو خروجی کافی نیست؛ دوباره تلاش کن.');
   return {tag:'بخش '+(i+1),title:heading,items,itemVisuals:items.map(()=>[])};
  });
  return {title,slides};
 }
 async function dispatchOutput(mode,brief,engines,onReady=()=>{},onProgress=()=>{}){
  if(!owns(MODES,mode)||mode==='scene')throw Error('این مسیر فقط برای کاروسل و ویدیوساز تیتر‌وار است.');
  const request=String(brief||'').trim();
  if(!request)throw Error('ابتدا موضوع یا درخواست را بنویس.');
  if(mode==='carousel'){
   const carousel=await engines.load('carousel');
   await carousel.generate(request,{onProgress});
   onReady('carousel');return ['carousel'];
  }
  const headline=await engines.load('headline');
  const plan=await headline.generate(request,{shared:mode==='both'});
  onReady('headline');
  if(mode==='headline')return ['headline'];
  const shared=carouselFromHeadline(plan);
  const carousel=await engines.load('carousel');
  await carousel.generate(request,{content:shared,onProgress});
  onReady('carousel');return ['headline','carousel'];
 }
 function mount(root,{sceneBusy=()=>false,stopScenePreview=()=>{}}={}){
  const $=id=>root.querySelector('#'+id),mode=$('navaTopicOutputMode'),brief=$('navaVideoBrief'),button=$('navaTopicOutputBuild'),status=$('navaTopicOutputStatus'),hint=$('navaTopicOutputHint'),output=$('navaTopicOutputResults'),sceneButton=$('navaVideoAskNavi');
  if(!mode||!brief||!button||!status||!hint||!output||!sceneButton)return;
  const frames={headline:$('navaTopicHeadlineFrame'),carousel:$('navaTopicCarouselFrame')};
  if(!frames.headline||!frames.carousel)return;
  const completed={},exportObservers={};let busy=false,activeMode=owns(MODES,mode.value)?mode.value:'scene';
  const tabs=[...root.querySelectorAll('[data-build-mode]')];let savedTabs=null;
  const text=()=>brief.value.trim();
  const isNavi=()=>root.dataset.buildModeActive!=='manual';
  const wanted=(key)=>activeMode==='both'||activeMode===key;
  const getEngine=key=>{try{return frames[key].contentWindow?.[LABS[key]]||null}catch(_){return null}};
  const labBusy=()=>Object.keys(frames).some(key=>getEngine(key)?.isExporting?.()===true);
  function refresh(){
   const alt=isNavi()&&activeMode!=='scene';
   root.dataset.topicOutput=activeMode;
   hint.textContent=MODES[activeMode].hint;
   button.textContent='ساخت '+MODES[activeMode].label+' با NAVI';
   button.hidden=!alt;status.hidden=!alt;output.hidden=!alt;
   for(const key of Object.keys(frames)){
    const visible=alt&&wanted(key)&&completed[key]===text();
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
   activeMode=mode.value;report('آمادهٔ ساخت '+MODES[activeMode].label+' از درخواست فعلی.');
   refresh();
  }
  mode.addEventListener('change',select);
  brief.addEventListener('input',()=>{if(!busy){report('برای درخواست جدید، ساخت را بزن.');refresh()}});
  function load(key){
   const frame=frames[key];
   delete completed[key];exportObservers[key]?.disconnect();delete exportObservers[key];refresh();
   // A fresh run must not expose a previous topic or its download links.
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
   for(const key of Object.keys(frames))if(wanted(key))delete completed[key];
   refresh();report('NAVI در حال تحلیل درخواست برای '+MODES[chosen].label+' است…');
   let made=[];
   try{
    await dispatchOutput(chosen,request,{load},key=>{
     completed[key]=request;made.push(key);refresh();
     report(chosen==='both'&&key==='headline'?'سناریوی ویدیو آماده شد؛ ساخت کاروسل از همان تیترها و نکته‌ها ادامه دارد…':'خروجی آمادهٔ بررسی است.');
    },message=>report(message));
    report(chosen==='both'?'هر دو خروجی از یک سناریو آماده شدند؛ پیش‌نمایش و گزینه‌های دریافت در پایین هستند.':'خروجی آماده است؛ پیش‌نمایش را بررسی کن و فایل را دریافت کن.');
   }catch(error){report((made.length?'ویدیوی تیتر‌وار آماده است؛ ساخت کاروسل ناموفق بود. ':'ساخت ناموفق بود. ')+String(error?.message||error))}
   finally{busy=false;tabs.forEach((tab,i)=>tab.disabled=savedTabs[i]);savedTabs=null;refresh()}
  });
  const observer=new MutationObserver(refresh);
  observer.observe(root,{attributes:true,attributeFilter:['data-build-mode-active']});
  observer.observe(sceneButton,{attributes:true,attributeFilter:['disabled']});
  const render=$('navaVideoRender');if(render)observer.observe(render,{attributes:true,attributeFilter:['disabled']});
  // Child export buttons report busy state on their own events; refresh after focus returns.
  window.addEventListener('focus',refresh);
  refresh();
 }
 return Object.freeze({MODES,carouselFromHeadline,dispatchOutput,mount});
});
