/* NAVA multi-image + music video studio; all source media remains local to the browser. */
(() => {
  "use strict";
  const root=document.getElementById("navaVideoEngine"); if(!root||root.dataset.ready==="1")return; root.dataset.ready="1";
  const $=id=>root.querySelector("#"+id);
  const imageInput=$("navaVideoImage"),gifInput=$("navaVideoGif"),musicInput=$("navaVideoMusic"),canvas=$("navaVideoCanvas"),ctx=canvas.getContext("2d",{alpha:false});
  const previewBtn=$("navaVideoPreview"),renderBtn=$("navaVideoRender"),status=$("navaVideoStatus"),progress=$("navaVideoProgress"),result=$("navaVideoResult");
  const bookTestRunBtn=$("navaVideoBookTestRun"),bookTestExitBtn=$("navaVideoBookTestExit"),naviGraphicTestBtn=$("navaVideoGraphicTest");
  const titleInput=$("navaVideoTitle"),subtitleInput=$("navaVideoSubtitle"),durationInput=$("navaVideoDuration"),formatInput=$("navaVideoFormat"),motionInput=$("navaVideoMotion"),textInput=$("navaVideoText");
  const sceneList=$("navaVideoSceneList"),musicVolume=$("navaVideoMusicVolume"),fadeInput=$("navaVideoFade");
  const wordMotionInput=$("navaVideoWordMotion"),wordSpeedInput=$("navaVideoWordSpeed");
  let scenes=[],referenceVisionImages=[],referenceSummary="",musicUrl="",musicFile=null,musicElement=null,audioContext=null,audioSource=null,audioDestination=null,musicGain=null,previewMasterGain=null,previewMuted=false,previewFrame=0,recorder=null,chunks=[],recording=false,startedAt=0,previewing=false,previewOffset=0,outputUrl="",lowPowerRender=false;
  let previewLoopIndex=0,previewStoryForLoop=[],activeNaviRequestedDuration=null,activeNaviCreativeDefaults={photoText:true,imageSound:true};
  let bookTestMode=false,naviGraphicTestMode=false,graphicTestTimeout=null,graphicTestRepairAttempted=false,naviBaseBuildPending=false;
  // Conservative capability-based profiles keep weaker phones responsive.
  const deviceProfile=(()=>{
    const memory=Number(navigator.deviceMemory)||0,cores=Number(navigator.hardwareConcurrency)||0;
    const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
    const saveData=!!connection?.saveData,android=/Android/i.test(navigator.userAgent||"");
    const low=saveData||memory>0&&memory<=2||memory>0&&memory<=4&&cores>0&&cores<=6||android&&cores>0&&cores<=4||!memory&&cores>0&&cores<=4;
    const high=!low&&memory>=8&&cores>=8;
    return {level:low?"low":high?"high":"balanced",memory,cores,saveData,android};
  })();
  const isLowPowerDevice=()=>deviceProfile.level==="low";
  const storyList=$("navaVideoStoryList"),addStoryBtn=$("navaVideoAddScene");
  const fontInput=$("navaVideoFont"),manualMotionInput=$("navaVideoManualMotion");
  const briefInput=$("navaVideoBrief"),manualBriefInput=$("navaVideoManualBrief"),applyBriefBtn=$("navaVideoApplyBrief");
  let smartAutoBuild=false,smartAutoBuildMode=null,naviPlanRetryCount=0,activeNaviPlanPrompt="",activeNaviOriginalBrief="",naviAutoRenderPending=false,depthMotionModule=null,depthMotionModulePromise=null,naviVideoAnalysisReady=false,naviVisionImages=[],naviAnalysisRun=0;
  const activeBuildMode=()=>root.querySelector("[data-build-mode].is-active")?.dataset.buildMode||"navi";
  const setupMode=()=>activeBuildMode();
  const imageChoice=$("navaVideoImageChoice"),musicChoice=$("navaVideoMusicChoice"),videoStyleInput=$("navaVideoStyle");
  const videoStyleGuidance={auto:"سبک را خودت از هدف، موضوع و مخاطب انتخاب کن و از تکرار قالب‌های قبلی پرهیز کن.",explainer:"سبک آموزشی و توضیحی: مفهوم را از ساده به پیچیده توضیح بده؛ از تیترهای روشن، مثال، نمودار/شکل ساده، مراحل و جمع‌بندی استفاده کن. هر صحنه یک نکته را منتقل کند.",infographic:"اینفوگرافیک و موشن‌گرافیک: داده و مفهوم را با کارت‌های گرافیکی، آیکون‌مانند، اعداد برجسته، خطوط، نمودارهای ساده و حرکت هدفمند توضیح بده؛ از اسلاید متنی یکنواخت پرهیز کن.",tutorial:"آموزش مرحله‌به‌مرحله: مراحل را شماره‌گذاری کن، هر مرحله را جدا و واضح نمایش بده، مسیر انجام کار و نتیجه هر مرحله را نشان بده و در پایان چک‌لیست خلاصه بده.",comparison:"ویدئوی مقایسه‌ای: دو وضعیت/گزینه را با چیدمان بصری متمایز و معیارهای روشن مقایسه کن؛ اگر داده قبل/بعد در ورودی نیست آن را جعل نکن.",listicle:"ویدئوی فهرستی: نکته‌ها را با شماره‌های بزرگ و صحنه‌های کوتاه و متفاوت ارائه کن؛ شروع قلاب‌دار و جمع‌بندی فشرده داشته باش.",timeline:"خط زمانی و روند: رویدادها یا مراحل را روی محور زمانی/مسیر بصری مرتب کن؛ تاریخ و مقدار فقط از ورودی استفاده شود و مورد نامعلوم ساخته نشود.",product:"معرفی محصول یا خدمت: مسئله، ویژگی‌های واقعی، نحوه استفاده و مزیت قابل اثبات را در روایت نشان بده؛ ادعای فروش، قیمت یا نتیجه تضمینی نساز.",story:"روایت داستانی و مستند کوتاه: شروع، گره/مسئله، تحول و پایان معنادار بساز؛ لحن تصویری و ریتم صحنه‌ها را متنوع کن."};
  const selectedVideoStyle=()=>videoStyleInput?.value||"auto";
  const referenceInput=$("navaVideoReferenceMedia");
  async function referenceImageFile(file){
    const engine=window.NaviLocalImageAnalysis;
    if(!engine?.analyze)throw new Error("موتور تحلیل تصویر برای بررسی نمونه در دسترس نیست.");
    const analysis=await engine.analyze(file);
    if(!analysis?.visionImage?.data)throw new Error("تحلیل تصویر نمونه کامل نشد.");
    return {visionImage:analysis.visionImage,report:analysis.report||""};
  }
  async function extractReferenceFrames(file){
    const url=URL.createObjectURL(file),video=document.createElement("video");
    video.preload="metadata";video.muted=true;video.playsInline=true;video.src=url;
    try{
      await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(new Error("خواندن ویدئوی نمونه ممکن نشد."));});
      if(!Number.isFinite(video.duration)||video.duration<=0)throw new Error("مدت ویدئوی نمونه معتبر نیست.");
      const count=Math.min(6,Math.max(3,Math.ceil(video.duration/8))),times=Array.from({length:count},(_,i)=>Math.min(Math.max(.05,video.duration-.05),(i+.5)*video.duration/count));
      const frames=[];
      for(let i=0;i<times.length;i++){
        video.currentTime=times[i];
        await new Promise((resolve,reject)=>{video.onseeked=resolve;video.onerror=()=>reject(new Error("استخراج فریم "+(i+1)+" از نمونه ناموفق بود."));});
        const scale=Math.min(1,1280/Math.max(video.videoWidth,video.videoHeight)),canvas=document.createElement("canvas");
        canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
        const context=canvas.getContext("2d",{alpha:false});if(!context)throw new Error("پردازش فریم نمونه در این دستگاه ممکن نیست.");
        context.drawImage(video,0,0,canvas.width,canvas.height);
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",.82));
        if(!blob)throw new Error("ذخیره فریم نمونه ناموفق بود.");
        frames.push(new File([blob],"nava-reference-frame-"+(i+1)+".jpg",{type:"image/jpeg"}));
      }
      return frames;
    }finally{video.pause();video.removeAttribute("src");video.load();URL.revokeObjectURL(url);}
  }
  referenceInput?.addEventListener("change",async()=>{
    const file=referenceInput.files?.[0],status=$("navaVideoReferenceStatus");if(!file)return;
    referenceVisionImages=[];referenceSummary="";
    if(status)status.textContent="در حال تحلیل نمونه…";
    try{
      let refs=[];
      if(file.type.startsWith("video/")||/\\.(mp4|mov|m4v|webm)$/i.test(file.name)){
        if(file.size>80*1024*1024)throw new Error("حجم ویدئوی نمونه باید حداکثر ۸۰ مگابایت باشد.");
        const frames=await extractReferenceFrames(file);
        for(let i=0;i<frames.length;i++){const analyzed=await referenceImageFile(frames[i]);referenceVisionImages.push(analyzed.visionImage);refs.push("فریم "+(i+1)+": "+analyzed.report);}
        referenceSummary="نمونه ویدئویی («"+file.name+"») با "+frames.length+" فریم کلیدی تحلیل شد. "+refs.join(" | ");
      }else if(file.type.startsWith("image/")){
        if(file.size>20*1024*1024)throw new Error("حجم تصویر نمونه باید حداکثر ۲۰ مگابایت باشد.");
        const analyzed=await referenceImageFile(file);referenceVisionImages.push(analyzed.visionImage);referenceSummary="نمونه تصویری («"+file.name+"») تحلیل شد: "+analyzed.report;
      }else throw new Error("فقط عکس یا ویدئوی MP4، WebM و MOV قابل استفاده است.");
      if(status)status.textContent="نمونه تحلیل شد؛ NAVI سبک بصری آن را در طراحی جدید لحاظ می‌کند.";
    }catch(error){referenceVisionImages=[];referenceSummary="";if(status)status.textContent=error.message||"تحلیل نمونه ناموفق بود.";}
  });

  const selectedImageMode=()=>imageChoice?.value||"none",selectedMusicMode=()=>(musicFile||musicUrl)?"own":"none";
  // Keep each creation tab's media, brief, and scene editor completely separate.
  const initialStoryMarkup=storyList?.innerHTML||"";
  const initialSceneListMarkup=sceneList?.innerHTML||"";
  const modeStates=Object.create(null);
  function saveModeState(mode){
    modeStates[mode]={
      scenes,musicUrl,musicFile,
      storyMarkup:storyList?.innerHTML||initialStoryMarkup,
      sceneMarkup:sceneList?.innerHTML||initialSceneListMarkup,
      naviBrief:briefInput?.value||"",
      manualBrief:manualBriefInput?.value||"",
      naviPhotosLabel:$("navaVideoNaviPhotosLabel")?.textContent||"اگر عکس ندهی، NAVI خودش تصویر مناسب را طراحی می‌کند.",
      naviMusicLabel:$("navaVideoNaviMusicLabel")?.textContent||"NAVI موسیقی بی‌کلام متناسب می‌سازد.",
      imageChoice:selectedImageMode(),musicChoice:selectedMusicMode()
    };
  }
  function restoreModeState(mode){
    const state=modeStates[mode];
    scenes=state?.scenes||[];
    if(mode==="navi"&&scenes.length===1&&scenes[0].generatedByNavi===true&&scenes[0].analysis?.visionImage){naviVisionImages=[scenes[0].analysis.visionImage];naviVideoAnalysisReady=true;}
    musicUrl=state?.musicUrl||"";
    musicFile=state?.musicFile||null;
    if(storyList)storyList.innerHTML=state?.storyMarkup||initialStoryMarkup;
    if(sceneList)sceneList.innerHTML=state?.sceneMarkup||initialSceneListMarkup;
    if(briefInput)briefInput.value=state?.naviBrief||"";
    if(manualBriefInput)manualBriefInput.value=state?.manualBrief||"";
    const photosLabel=$("navaVideoNaviPhotosLabel");if(photosLabel)photosLabel.textContent=state?.naviPhotosLabel||"عکس اختیاری است؛ در صورت نبود عکس، NAVI تصویر را طراحی می‌کند.";
    const musicLabel=$("navaVideoNaviMusicLabel");if(musicLabel)musicLabel.textContent=state?.naviMusicLabel||"موسیقی اختیاری است.";
    if(imageInput)imageInput.value="";
    if(musicInput)musicInput.value="";
    if(imageChoice)imageChoice.value=state?.imageChoice||"navi";
    if(musicChoice)musicChoice.value=state?.musicChoice||"navi";
    if(musicUrl||musicFile){
      if(!musicUrl&&musicFile)musicUrl=URL.createObjectURL(musicFile);
      if(!musicElement){musicElement=new Audio();musicElement.preload="auto";musicElement.loop=false;}
      if(musicElement.src!==musicUrl)musicElement.src=musicUrl;
    }else if(musicElement){
      musicElement.pause();musicElement.removeAttribute("src");musicElement.load();
    }
    refreshScenePhotoOptions();renderSceneList();resize();drawFrame(0);updateReady();
  }
  saveModeState("navi");
  function activateBuildMode(mode){
    const previous=activeBuildMode();
    if(previous===mode)return;
    saveModeState(previous);
    root.querySelectorAll("[data-build-mode]").forEach(tab=>tab.classList.toggle("is-active",tab.dataset.buildMode===mode));
    syncSetupMode();
    restoreModeState(mode);
    syncSetupMode();
  }
  const toLayerMotion=value=>({"slide-right":"from-right","slide-left":"from-left",rise:"from-bottom",cinematic:"from-bottom",type:"fade"}[value]||value);
  function applyBrief(){
    const source=activeBuildMode()==="manual"?manualBriefInput:briefInput;
    const brief=(source?.value||"").trim(),result=$("navaVideoNaviResult");
    if(!brief){result.textContent="ابتدا شرح درخواست را بنویس.";return;}
    const cards=storyCards();
    if(!cards.length){result.textContent="ابتدا حداقل یک صحنه بساز؛ سپس دستورها را اعمال کن.";return;}
    const norm=brief.replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).toLowerCase();
    const has=(...terms)=>terms.some(t=>norm.includes(t));
    let changes=0,missing=[];
    const choose=(el,value)=>{if(!el)return false;const opt=Array.from(el.options||[]).find(o=>o.value===String(value));if(!opt||el.value===String(value))return false;el.value=String(value);changes++;return true;};
    const motionRules=[[/محو|fade|شفاف|آرام ظاهر/,"fade"],[/بزرگ.?شونده|از مرکز|پاپ|pop|scale.?in/,"scale-in"],[/مورب از پایین.?چپ|پایین چپ/,"from-bottom-left"],[/مورب از بالا.?راست|بالا راست/,"from-top-right"],[/از پایین|پایین وارد|بالا بیاید|rise/,"from-bottom"],[/از بالا|بالا وارد/,"from-top"],[/از (سمت )?راست|از راست به چپ|سمت راست وارد|ورود از راست|slide.?right/,"from-right"],[/از (سمت )?چپ|از چپ به راست|سمت چپ وارد|ورود از چپ|slide.?left/,"from-left"],[/ثابت|بدون حرکت|بدون افکت/,"none"]];
    const findMotion=t=>{for(const [re,val] of motionRules)if(re.test(t))return val;return null;};
    const globalTypography=/همه\s*(?:متن|نوشته|لایه)|تمام\s*(?:متن|شعر|نوشته)|کل\s*(?:متن|شعر|نوشته)|سراسر\s*(?:ویدئو|کلیپ)|در\s*تمام\s*صحنه/.test(norm);
    const requestedFont=/نستعلیق|nastaliq/.test(norm)?"Noto Nastaliq Urdu":/گلزار|gulzar/.test(norm)?"Gulzar":/نسخ|naskh/.test(norm)?"Noto Naskh Arabic":/لاله.?زار|lalezar/.test(norm)?"Lalezar":/وزیرمتن|vazirmatn|وزیر/.test(norm)?"Vazirmatn":null;
    if(globalTypography&&requestedFont&&fontInput&&fontInput.value!==requestedFont){fontInput.value=requestedFont;activateFont(requestedFont);changes++;}
    const partialTypographyTarget=(Boolean(requestedFont)||/عمودی|افقی/.test(norm))&&!globalTypography;
    const direction=/چپ.?چین|چپ به راست|left.?to.?right|\bltr\b/.test(norm)?"ltr":/راست.?چین|راست به چپ|right.?to.?left|\brtl\b/.test(norm)?"rtl":null;
    if(direction&&textDirection!==direction){textDirection=direction;changes++;}
    const persistence=$("navaVideoTextPersistence");
    if(has("فقط متن صحنه جاری","جایگزین","جایگزینی متن","متن قبلی حذف","متن قبلی نماند","فقط متن جدید"))choose(persistence,"replace");
    else if(has("متن‌های قبلی باقی","متن قبلی بماند","همه متن‌ها بمانند"))choose(persistence,"keep");
    const ordinalPattern=/(?:متن|لایه)\s*(اول|اولی|1|یکم|دوم|دومی|2|سوم|سومی|3)/g;
    const ordinals=Array.from(norm.matchAll(ordinalPattern)).map(m=>({index:/دوم|2/.test(m[1])?1:/سوم|3/.test(m[1])?2:0,pos:m.index}));
    const hasOrdinal=ordinals.length>0;
    cards.forEach((card,cardIndex)=>{
      const layers=Array.from(card.querySelectorAll("[data-story-layer]"));
      layers.forEach((layer,li)=>{
        const target=ordinals.find(o=>o.index===li);
        if(hasOrdinal&&!target)return;
        if(partialTypographyTarget&&(cardIndex!==0||li!==0))return;
        let scoped=norm;
        if(hasOrdinal&&target){const next=ordinals.find(o=>o.pos>target.pos);scoped=norm.slice(target.pos,next?next.pos:norm.length);}
        const motion=findMotion(scoped);if(motion)choose(layer.querySelector("[data-layer-motion]"),motion);
        const delay=scoped.match(/(?:با|به)?\s*(?:تاخیر|تأخیر)\s*(\d+(?:\.\d+)?)\s*(?:ثانیه|ثانیه‌ای)?/);
        if(delay)choose(layer.querySelector("[data-layer-delay]"),String(Math.min(6,Math.max(0,Number(delay[1])))));
        const exit=/(?:حذف|ناپدید|محو|خارج|بیرون).{0,35}(?:متن قبلی|متن اول|این متن|کادر)|(?:متن قبلی|متن اول).{0,35}(?:حذف|ناپدید|محو|خارج)/.test(scoped);
        if(exit){const v=/به سمت راست|به راست|از راست خارج/.test(scoped)?"right":/به سمت چپ|به چپ|از چپ خارج/.test(scoped)?"left":/به بالا|از بالا خارج/.test(scoped)?"top":/به پایین|از پایین خارج/.test(scoped)?"bottom":"fade";choose(layer.querySelector("[data-layer-exit]"),v);}
        if(/زیرش خط|خط زیر|زیر متن خط|underline/.test(scoped)){const cb=layer.querySelector("[data-layer-underline]");if(cb&&!cb.checked){cb.checked=true;changes++;}}
        if(/وسط.?چین|وسط تصویر/.test(scoped))choose(layer.querySelector("[data-layer-align]"),"center");
        else if(/راست.?چین/.test(scoped))choose(layer.querySelector("[data-layer-align]"),"right");
        else if(/چپ.?چین/.test(scoped))choose(layer.querySelector("[data-layer-align]"),"left");
        if(/بالای تصویر|بالا قرار/.test(scoped))choose(layer.querySelector("[data-layer-position]"),"top");
        else if(/وسط تصویر|وسط قرار/.test(scoped))choose(layer.querySelector("[data-layer-position]"),"center");
        if(/نستعلیق|nastaliq/.test(scoped))choose(layer.querySelector("[data-layer-font]"),"Noto Nastaliq Urdu");
        else if(/گلزار|gulzar/.test(scoped))choose(layer.querySelector("[data-layer-font]"),"Gulzar");
        else if(/نسخ|naskh/.test(scoped))choose(layer.querySelector("[data-layer-font]"),"Noto Naskh Arabic");
        if(/عمودی/.test(scoped))choose(layer.querySelector("[data-layer-orientation]"),"vertical");
        else if(/افقی/.test(scoped))choose(layer.querySelector("[data-layer-orientation]"),"horizontal");
        if(/اریب|کج/.test(scoped))choose(layer.querySelector("[data-layer-style]"),"italic");
      });
      const duration=norm.match(/(?:مدت|زمان)\s*(?:نمایش\s*)?(\d+)\s*ثانیه/);
      if(duration){const field=card.querySelector("[data-story-duration]");if(field)field.value=String(Number(duration[1]));}
      const bg=card.querySelector("[data-scene-background]");
      if(bg){const v=/پس.?زمینه.{0,24}(?:مشکی|سیاه)/.test(norm)?"black":/پس.?زمینه.{0,24}(?:روشن|سفید)/.test(norm)?"light":/پس.?زمینه.{0,24}(?:گرم|خاکستری گرم)/.test(norm)?"warm":/(?:ترکیبی|گرادیانی|گرادینت|gradient)/.test(norm)?"gradient":/(?:آبی|blue)/.test(norm)?"solid":/(?:بنفش|ارغوانی|purple)/.test(norm)?"solid":/(?:سبز|green)/.test(norm)?"solid":/(?:قرمز|red)/.test(norm)?"solid":/(?:نارنجی|orange)/.test(norm)?"solid":null;if(v)choose(bg,v);const color=card.querySelector("[data-scene-background-color]");if(color){const hex=/(?:آبی|blue)/.test(norm)?"#2457a6":/(?:بنفش|ارغوانی|purple)/.test(norm)?"#7046a8":/(?:سبز|green)/.test(norm)?"#26745b":/(?:قرمز|red)/.test(norm)?"#a93645":/(?:نارنجی|orange)/.test(norm)?"#d46a28":null;if(hex&&color.value!==hex){color.value=hex;changes++;}}}
      const frame=card.querySelector("[data-scene-frame]");
      if(frame&&has("قاب","کادر ظریف","قاب مستطیل","قاب مستطیلی")&&!frame.checked){frame.checked=true;changes++;}
      const frameShape=card.querySelector("[data-scene-frame-shape]");
      if(frameShape){const shape=/قاب عمودی|مستطیل عمودی/.test(norm)?"portrait":/قاب مربعی|قاب مربع/.test(norm)?"square":/قاب افقی|مستطیل افقی|قاب مستطیل/.test(norm)?"landscape":null;if(shape)choose(frameShape,shape);}
      const layout=card.querySelector("[data-story-layout]");
      if(layout){const v=/پلکانی|پله.?ای|stagger/.test(norm)?"stagger":/سه قاب کنار|سه تصویر کنار|سه.?تایی/.test(norm)?"triptych":/چهارخانه|شبکه.?ای|grid/.test(norm)?"grid":/قاب.?های شناور|پولاروید/.test(norm)?"polaroid":/ترکیب آزاد|آزادانه/.test(norm)?"free":/سه عکس اریب|اریب/.test(norm)?"diagonal":/قاب بزرگ و کوچک|یک عکس بزرگ/.test(norm)?"hero-stack":null;if(v)choose(layout,v);}
      const photoMotion=card.querySelector("[data-photo-motion]");
      if(photoMotion){const m=/زوم معکوس|عقب.?کشیدن|zoom.?out/.test(norm)?"slow-pull":/حرکت به چپ|پن به چپ|pan.?left/.test(norm)?"pan-left":/حرکت به راست|پن به راست|pan.?right/.test(norm)?"pan-right":/حرکت رو به بالا|پن به بالا|pan.?up/.test(norm)?"pan-up":/حرکت رو به پایین|پن به پایین|pan.?down/.test(norm)?"pan-down":/بدون حرکت عکس|عکس ثابت/.test(norm)?"none":/زوم|نزدیک.?شدن|zoom.?in/.test(norm)?"slow-zoom":null;if(m)choose(photoMotion,m);}
    });
    if(hasOrdinal)ordinals.forEach(o=>{if(!cards.some(card=>Array.from(card.querySelectorAll("[data-story-layer]")).length>o.index))missing.push("لایه متن "+(o.index+1));});
    if(changes===0){result.textContent=missing.length?"این فرمان به "+missing.join(" و ")+" اشاره می‌کند، اما چنین لایه‌ای وجود ندارد. ابتدا لایه متن را اضافه کن.":"هیچ تنظیمی تغییر نکرد. ممکن است فرمان پشتیبانی نشود یا تنظیم موردنظر از قبل همین مقدار باشد.";return;}
    result.textContent="اعمال شد: "+changes+" تغییر واقعی در تنظیمات انجام شد و پیش‌نمایش به‌روزرسانی شد."+ (missing.length?" توجه: "+missing.join(" و ")+" در این صحنه وجود ندارد.":"");
    refreshStory();resize();drawFrame(0);updateReady();
  }
  const VIDEO_FONT_STACKS={"Vazirmatn":'"Vazirmatn",Tahoma,sans-serif',"Noto Naskh Arabic":'"Noto Naskh Arabic",serif',"Gulzar":'"Gulzar",serif',"Noto Nastaliq Urdu":'"Noto Nastaliq Urdu",serif',"Lalezar":'"Lalezar",serif',"Tahoma, sans-serif":'Tahoma,sans-serif'};
  const hashFontSeed=value=>{let h=2166136261;for(const ch of String(value||"")){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
  const normalizeVideoFontText=value=>String(value||"").replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[\\u200c\\u200f]/g," ").toLowerCase();
  function resolveVideoLayerFont(layer,scene,text,previousStack=null){
    const requested=String(layer?.font||"auto");
    if(requested!=="auto"&&VIDEO_FONT_STACKS[requested])return VIDEO_FONT_STACKS[requested];
    if(requested==="auto"&&layer?.resolvedFontStack)return layer.resolvedFontStack;
    const sample=normalizeVideoFontText(text);
    // NAVI's scene plan and image-analysis descriptions are the creative direction.
    // Read all available semantic signals, but never infer a mood from text length alone.
    const sceneMood=normalizeVideoFontText([
      scene?.artDirection,scene?.photoTreatment,scene?.background,scene?.style,
      scene?.mood,scene?.tone,scene?.visualStyle,scene?.creativeDirection,
      scene?.title,scene?.description,scene?.visualDescription,scene?.imageDescription,
      scene?.photoDescription,scene?.analysis?.report,scene?.imageAnalysis?.report,
      scene?.referenceDescription
    ].filter(Boolean).join(" "));
    const combined=sample+" "+sceneMood;
    const short=sample.length<=46;
    const layerIndex=Number.isInteger(layer?.layerIndex)?layer.layerIndex:Array.isArray(scene?.layers)?scene.layers.indexOf(layer):-1;
    const sceneIndex=Number.isInteger(scene?.sceneIndex)?scene.sceneIndex:Math.max(0,Number(activeStoryIndex)||0);
    const role=normalizeVideoFontText([layer?.role,layer?.kind,layer?.type].filter(Boolean).join(" "));
    const titleLike=short&&(layerIndex<=0||/title|heading|headline|تیتر|عنوان/.test(role)||layer?.position==="top"||Number(layer?.size)>=50);
    const educational=/آموزش|مرحله|نکته|روش|چگونه|ابتدا|سپس|تمرین|هشدار|توجه|راهنما|دستور|مراحل|راهنمایی|گام|tutorial|lesson|educational|explainer/.test(combined);
    const poetic=/شعر|شاعر|غزل|عشق|دلتنگ|رویا|قلب|احساس|خاطره|نوستالژ|یاد گذشته|poetic|romantic|emotional|nostalgic/.test(combined);
    const nostalgic=/نوستالژ|خاطره|کوچه قدیمی|قدیمی|گذشته|vintage|retro|nostalgic|heritage/.test(combined);
    const calmNature=/آرامش|طبیعت|سکوت|کوچه|پاییز|بهار|باران|سفر|قدم زدن|باغ|درخت|سبز|تماشا|منظره|جنگل|دریا|کوه|calm|nature|serene|organic/.test(combined);
    const fineArt=/هنری|نقاشی|آبرنگ|رنگ روغن|بوم|گالری|پرتره|انتزاعی|خوشنویسی|هنرمند|artwork|fine art|painting|watercolor|oil painting|portrait|abstract|gallery|calligraphy/.test(combined);
    const poster=/poster|editorial|luxury|تیزر|پوستر|نمایشی|fashion|magazine/.test(combined);
    const cinematic=/cinematic|documentary|سینمایی|مستند|روایی|داستانی/.test(combined);
    let pool;
    if(educational){
      pool=titleLike?["Vazirmatn","Noto Naskh Arabic","Lalezar"]:["Vazirmatn","Noto Naskh Arabic","Tahoma, sans-serif"];
    }else if(poetic&&titleLike&&short){
      pool=["Noto Nastaliq Urdu","Gulzar","Noto Naskh Arabic","Vazirmatn"];
    }else if(nostalgic&&titleLike){
      pool=["Gulzar","Noto Naskh Arabic","Noto Nastaliq Urdu","Vazirmatn"];
    }else if(fineArt&&titleLike){
      pool=["Gulzar","Noto Naskh Arabic","Lalezar","Vazirmatn"];
    }else if(poster&&titleLike){
      pool=["Lalezar","Gulzar","Noto Naskh Arabic","Vazirmatn"];
    }else if(cinematic&&titleLike){
      pool=["Noto Naskh Arabic","Gulzar","Vazirmatn","Lalezar"];
    }else if(calmNature&&titleLike){
      pool=["Noto Naskh Arabic","Gulzar","Vazirmatn","Noto Nastaliq Urdu"];
    }else if(poetic||nostalgic||fineArt||cinematic||calmNature){
      pool=["Noto Naskh Arabic","Vazirmatn","Gulzar"];
    }else if(titleLike){
      pool=["Vazirmatn","Noto Naskh Arabic","Gulzar","Lalezar"];
    }else{
      pool=["Vazirmatn","Noto Naskh Arabic","Tahoma, sans-serif"];
    }
    // Decorative faces are restricted to short headline roles; long copy stays readable.
    if(!short||!titleLike)pool=pool.filter(name=>!["Noto Nastaliq Urdu","Lalezar"].includes(name));
    if(!pool.length)pool=["Vazirmatn","Noto Naskh Arabic"];
    const seed=hashFontSeed((scene?.autoLayoutSeed||"scene")+"|"+sample+"|"+sceneMood+"|"+sceneIndex+"|"+layerIndex+"|"+role);
    let selectedIndex=seed%pool.length;
    // Keep adjacent scenes visually distinct when their semantic font pools overlap.
    if(previousStack&&pool.length>1&&VIDEO_FONT_STACKS[pool[selectedIndex]]===previousStack)selectedIndex=(selectedIndex+1)%pool.length;
    return VIDEO_FONT_STACKS[pool[selectedIndex]]||'Tahoma,sans-serif';
  }
  const VIDEO_FONT_WEIGHTS={"Vazirmatn":700,"Noto Naskh Arabic":600,"Gulzar":400,"Noto Nastaliq Urdu":400,"Lalezar":400};
  const VIDEO_FONT_FALLBACKS={
    "Noto Nastaliq Urdu":["Gulzar","Noto Naskh Arabic","Vazirmatn"],
    "Gulzar":["Noto Naskh Arabic","Lalezar","Vazirmatn"],
    "Lalezar":["Gulzar","Noto Naskh Arabic","Vazirmatn"],
    "Noto Naskh Arabic":["Gulzar","Vazirmatn","Lalezar"],
    "Vazirmatn":["Noto Naskh Arabic","Gulzar","Tahoma, sans-serif"]
  };
  const videoFontFamilyName=stack=>String(stack||"").match(/^"([^"]+)"/)?.[1]||"Vazirmatn";
  const videoFontWeight=stack=>VIDEO_FONT_WEIGHTS[videoFontFamilyName(stack)]||400;
  async function preloadVideoFonts(story){
    const pending=new Map(),previousByRole=new Map();
    (Array.isArray(story)?story:[]).forEach((scene,sceneIndex)=>{
      scene.sceneIndex=sceneIndex;
      (scene.layers||[]).forEach((layer,layerIndex)=>{
        layer.layerIndex=layerIndex;
        const role=layerIndex===0?"headline":"body";
        const stack=resolveVideoLayerFont(layer,scene,layer.text,previousByRole.get(role)||null);
        if(layer.font==="auto")layer.resolvedFontStack=stack;
        if(stack){if(!pending.has(stack))pending.set(stack,[]);pending.get(stack).push(layer);}
        if(layer.font==="auto")previousByRole.set(role,stack);
      });
    });
    for(const [stack,layers] of pending){
      const requestedFamily=videoFontFamilyName(stack);
      const candidates=[requestedFamily,...(VIDEO_FONT_FALLBACKS[requestedFamily]||[])];
      let resolved=stack;
      for(const family of candidates){
        const candidate=VIDEO_FONT_STACKS[family]||family;
        const weight=VIDEO_FONT_WEIGHTS[family]||400;
        const sample=layers.map(layer=>String(layer.text||"")).join(" ");
        try{
          const spec=weight+" 42px \""+family+"\"";
          const loaded=await document.fonts.load(spec,sample);
          if(loaded.length&&document.fonts.check(spec,sample)){
            resolved=candidate;
            break;
          }
        }catch(_){}
      }
      // A failed display face must not collapse every scene to Vazirmatn.
      // Fall back per requested family, preserving typographic variety.
      layers.forEach(layer=>{layer.resolvedFontStack=resolved;});
    }
    await document.fonts.ready;
  }
  let activeFont=fontInput?.value||"Vazirmatn",textDirection="rtl",fontLoadToken=0;
  async function activateFont(font){activeFont=font||"sans-serif";const token=++fontLoadToken;try{if(document.fonts?.load){await document.fonts.load("650 42px "+activeFont);await document.fonts.ready;}}catch(_){}if(token===fontLoadToken){resize();drawFrame(0);}}
  const syncSetupMode=()=>{const mode=setupMode();root.classList.toggle("navi-build-active",mode==="navi");root.dataset.buildModeActive=mode;root.querySelectorAll("[data-build-mode]").forEach(tab=>{const active=tab.dataset.buildMode===mode;tab.classList.toggle("is-active",active);tab.setAttribute("aria-selected",String(active));});root.querySelectorAll("[data-build-panel]").forEach(panel=>{panel.hidden=panel.dataset.buildPanel!==mode;});if(mode==="manual"){if(fontInput)activateFont(fontInput.value||"sans-serif");textDirection="rtl";storyCards().forEach(card=>card.querySelectorAll("[data-layer-motion]").forEach(el=>{if(manualMotionInput)el.value=toLayerMotion(manualMotionInput.value);}));}resize();drawFrame(0);};root.querySelectorAll("[data-build-mode]").forEach(tab=>tab.addEventListener("click",()=>activateBuildMode(tab.dataset.buildMode)));$("navaVideoNaviChoosePhotos")?.addEventListener("click",()=>{if(imageChoice)imageChoice.value="own";imageInput?.click();});$("navaVideoNaviChooseGif")?.addEventListener("click",()=>{if(imageChoice)imageChoice.value="own";gifInput?.click();});$("navaVideoNaviChooseReference")?.addEventListener("click",()=>referenceInput?.click());$("navaVideoNaviChooseMusic")?.addEventListener("click",()=>{if(musicChoice)musicChoice.value="own";musicInput?.click();});$("navaVideoManualChoosePhotos")?.addEventListener("click",()=>imageInput?.click());$("navaVideoManualChooseMusic")?.addEventListener("click",()=>musicInput?.click());
  imageChoice?.addEventListener("change",()=>{const label=$("navaVideoNaviPhotosLabel");if(label)label.textContent=imageChoice.value==="navi"?"اگر عکس انتخاب نکنی، NAVI خودش تصویر اختصاصی را طراحی می‌کند.":imageChoice.value==="none"?"NAVI از طراحی گرافیکی و تایپوگرافی استفاده می‌کند.":"عکس‌های خودت را انتخاب کن.";if(imageChoice.value!=="own"){scenes.forEach(disposeNaviAsset);scenes=[];naviVideoAnalysisReady=false;renderSceneList();refreshScenePhotoOptions();resize();drawFrame(0);updateReady();}if(imageChoice.value==="own"&&!scenes.length)imageInput?.click();saveModeState("navi");});
  musicChoice?.addEventListener("change",()=>{const label=$("navaVideoNaviMusicLabel");if(label)label.textContent=musicChoice.value==="navi"?"NAVI موسیقی بی‌کلام متناسب می‌سازد.":musicChoice.value==="none"?"ویدئو بدون موسیقی ساخته می‌شود.":"فایل موسیقی خودت را انتخاب کن.";if(musicChoice.value==="own"&&!musicFile)musicInput?.click();if(musicChoice.value==="none"){if(musicUrl)URL.revokeObjectURL(musicUrl);musicUrl="";musicFile=null;if(musicElement)musicElement.src="";}saveModeState("navi");});applyBriefBtn?.addEventListener("click",applyBrief);

  function buildNaviScenePlan(reply){
    const raw=String(reply||"");
    const blocks=[...raw.matchAll(/```(?:json)?\s*([\s\S]*?)\s*```/gi)].map(m=>m[1]);
    blocks.push(raw);
    const findPlan=(source,depth=0)=>{
      if(depth>8||source==null)return null;
      const candidate=String(source).replace(/^\uFEFF/,"").trim();
      if(!candidate)return null;
      // Gateways may JSON-encode the complete response several times.
      if(candidate[0]==='"'&&candidate[candidate.length-1]==='"'){
        try{const decoded=JSON.parse(candidate);if(typeof decoded==="string"){const nested=findPlan(decoded,depth+1);if(nested)return nested;}}catch(_){}
      }
      const fenced=[...candidate.matchAll(/\x60{3}(?:json)?\s*([\s\S]*?)\s*\x60{3}/gi)].map(match=>match[1]);
      for(const text of [...fenced,candidate]){
        // Keep offsets aligned after removing presentation-only scene headings.
        const scan=text.replace(/^[ \t]*(?:مقدمه|گام|صحنه|پایان|نتیجه|جمع‌بندی)[^\r\n]*\(\s*\d+(?:\.\d+)?\s*(?:ثانیه|seconds?)\s*\)[ \t]*\r?\n/gmi,"");
        for(let first=scan.indexOf("{");first>=0;first=scan.indexOf("{",first+1)){
          let level=0,inString=false,escaped=false;
          for(let i=first;i<scan.length;i++){
            const ch=scan[i];
            if(inString){if(escaped)escaped=false;else if(ch==="\\")escaped=true;else if(ch==='"')inString=false;continue;}
            if(ch==='"'){inString=true;continue;}
            if(ch==="{")level++;
            else if(ch==="}")level--;
            if(level!==0)continue;
            let parsed;
            try{parsed=JSON.parse(scan.slice(first,i+1));}catch(_){break;}
            if(parsed?.schema==="nava.video.scene-plan.v1"&&Array.isArray(parsed.scenes))return parsed;
            if(typeof parsed==="string"){const nested=findPlan(parsed,depth+1);if(nested)return nested;}
            if(parsed&&typeof parsed==="object"){
              for(const key of ["reply","content","text","data","result","response","output"]){
                const value=parsed[key];
                if(typeof value==="string"||(value&&typeof value==="object")){
                  const nested=findPlan(value,depth+1);if(nested)return nested;
                }
              }
            }
            break;
          }
        }
        try{const parsed=JSON.parse(scan);if(typeof parsed==="string"){const nested=findPlan(parsed,depth+1);if(nested)return nested;}}catch(_){}
      }
      return null;
    };
    let plan=null;
    for(const candidate of blocks){plan=findPlan(candidate);if(plan)break;}
    if(!plan){resultStatusNavi("پاسخ NAVI به JSON معتبرِ طرح صحنه تبدیل نشد؛ پاسخ مستقیم و پاسخِ داخل پاکت NAVI بررسی شدند اما طرح قابل استخراج نبود. طرح برای اصلاح خودکار بازگردانده می‌شود.");return false;}
    if(!plan.scenes.length||plan.scenes.length>20){resultStatusNavi("تعداد صحنه‌های طرح ناوی معتبر نیست؛ طرح باید بین ۱ تا ۲۰ صحنه داشته باشد.");return false;}
    // Normalize brief metadata from equivalent model field names and, where safe,
    // derive presentation-only directions from the scene plan itself. Missing
    // metadata must not discard an otherwise usable, renderer-valid scene plan.
    let creativeBrief=plan.creativeBrief&&typeof plan.creativeBrief==="object"&&!Array.isArray(plan.creativeBrief)?{...plan.creativeBrief}:{};
    const briefValue=(...values)=>values.find(value=>typeof value==="string"&&value.trim())?.trim()||"";
    const sceneCopy=plan.scenes.flatMap(scene=>(Array.isArray(scene?.layers)?scene.layers:[]).map(layer=>String(layer?.text||"").trim()).filter(Boolean));
    const suppliedOutline=Array.isArray(creativeBrief.contentOutline)?creativeBrief.contentOutline.map(item=>{
      if(typeof item==="string")return item.trim();
      if(item&&typeof item==="object")return briefValue(item.title,item.text,item.description,item.step,item.label);
      return "";
    }).filter(Boolean):[];
    const derivedOutline=plan.scenes.flatMap(scene=>(Array.isArray(scene?.layers)?scene.layers:[]).map(layer=>String(layer?.text||"").trim().slice(0,280))).filter(Boolean);
    creativeBrief.contentOutline=(suppliedOutline.length?suppliedOutline:derivedOutline).slice(0,20);
    const originalBriefForMetadata=String(activeNaviOriginalBrief||briefInput?.value||"").trim();
    const sceneStyles=[...new Set(plan.scenes.map(scene=>String(scene?.artDirection||"").trim()).filter(value=>value&&value!=="none"))];
    const sceneFonts=[...new Set(plan.scenes.flatMap(scene=>(Array.isArray(scene?.layers)?scene.layers:[]).map(layer=>String(layer?.font||"").trim())).filter(value=>value&&value!=="auto"))];
    const graphicReasons=plan.scenes.map(scene=>String(scene?.graphicReason||"").trim()).filter(Boolean);
    creativeBrief.title=briefValue(creativeBrief.title,creativeBrief.headline,creativeBrief.name,creativeBrief.contentOutline[0],originalBriefForMetadata.slice(0,120));
    creativeBrief.purpose=briefValue(creativeBrief.purpose,creativeBrief.objective,creativeBrief.goal,"ساخت ویدئو بر اساس درخواست اصلی کاربر");
    creativeBrief.audience=briefValue(creativeBrief.audience,creativeBrief.targetAudience,creativeBrief.viewer,"در بریف اصلی مشخص نشده");
    creativeBrief.keyMessage=briefValue(creativeBrief.keyMessage,creativeBrief.mainMessage,creativeBrief.message,creativeBrief.contentOutline[0],sceneCopy[0]);
    creativeBrief.narrative=briefValue(creativeBrief.narrative,creativeBrief.story,creativeBrief.summary,creativeBrief.contentOutline.join("؛ "));
    creativeBrief.visualDirection=briefValue(creativeBrief.visualDirection,creativeBrief.artDirection,"کارگردانی بصری بر اساس سبک‌های انتخاب‌شده برای صحنه‌ها: "+(sceneStyles.join("، ")||"ترکیب‌بندی و رنگ‌بندی صحنه‌ها"));
    creativeBrief.typographyDirection=briefValue(creativeBrief.typographyDirection,creativeBrief.typography,"تایپوگرافی خوانا بر اساس لایه‌های متنی"+(sceneFonts.length?" و فونت‌های "+sceneFonts.join("، "):""));
    if(!scenes.length)creativeBrief.graphicDirection=briefValue(creativeBrief.graphicDirection,creativeBrief.graphicStyle,"منطق گرافیک بر اساس تصمیم‌های اختصاصی صحنه‌ها: "+graphicReasons.join("؛ "));
    plan.creativeBrief=creativeBrief;
    if(!["title","purpose","keyMessage","narrative","visualDirection","typographyDirection"].every(key=>typeof creativeBrief[key]==="string"&&creativeBrief[key].trim())||
      (!scenes.length&&!(typeof creativeBrief.graphicDirection==="string"&&creativeBrief.graphicDirection.trim()))||
      !Array.isArray(creativeBrief.contentOutline)||creativeBrief.contentOutline.length<1){
      resultStatusNavi("اطلاعات محتوایی اصلی بریف از پاسخ و صحنه‌ها قابل بازیابی نبود؛ طرح برای اصلاح بازگردانده می‌شود.");
      return false;
    }

    // Ground every generated plan in the immutable brief submitted for this run.
    const normalizeTopicText=value=>String(value||"").normalize("NFKC").replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[\u064B-\u065F\u0670]/g,"").toLowerCase();
    const sourceBrief=normalizeTopicText(activeNaviOriginalBrief||briefInput?.value||"");
    const topicStopWords=new Set(["برای","خودت","لطفا","لطفاً","میخوام","می‌خوام","میخواهم","می‌خواهم","بساز","بسازید","درست","کن","کنید","یک","این","اون","ویدئو","کلیپ","آموزش","آموزشی","متن","عکس","تصویر","قرار","بده","بدهید","داخل","روی","با","از","به","که","را","رو","من","شود","باشه","باشد","موضوع","محتوا","تولید","ساخت"]);
    const distinctiveTerms=[...new Set((sourceBrief.match(/[\p{L}\p{N}]+/gu)||[]).filter(term=>term.length>=3&&!topicStopWords.has(term)))];
    const planParts=[creativeBrief.title,creativeBrief.purpose,creativeBrief.keyMessage,creativeBrief.narrative,...(creativeBrief.contentOutline||[]),...plan.scenes.flatMap(scene=>(Array.isArray(scene?.layers)?scene.layers:[]).map(layer=>layer?.text||""))].map(normalizeTopicText);
    const planText=planParts.join(" ");
    const matchesTopicTerm=term=>planText.split(/[\s\p{P}\p{S}]+/u).some(word=>word===term||(term.length>=5&&word.length>=5&&(word.startsWith(term.slice(0,Math.max(4,term.length-2)))||term.startsWith(word.slice(0,Math.max(4,word.length-2))))));
    const matchedTopicTerms=distinctiveTerms.filter(matchesTopicTerm);
    const topicCoverage=distinctiveTerms.length?matchedTopicTerms.length/distinctiveTerms.length:1;
    const requiredMatches=distinctiveTerms.length<=2?distinctiveTerms.length:Math.max(2,Math.ceil(distinctiveTerms.length*0.5));
    const titleAndMessage=normalizeTopicText(creativeBrief.title+" "+creativeBrief.keyMessage);
    const coreTopicMatch=distinctiveTerms.length===0||distinctiveTerms.some(term=>titleAndMessage.includes(term));
    if(distinctiveTerms.length&&(!coreTopicMatch||matchedTopicTerms.length<requiredMatches||topicCoverage<0.45)){
      resultStatusNavi("طرح NAVI با موضوع بریف اصلی هم‌خوانی کافی ندارد؛ برای جلوگیری از ساخت ویدئوی نامرتبط، رندر متوقف شد و طرح باید با همان موضوع اصلاح شود.");
      return false;
    }
    const allowed={transition:["cut","fade","slide-left","slide-right","zoom","page-turn"],colorMode:["auto","manual"],layout:["single","top-bottom","diagonal-pair","diagonal","triptych","grid","stagger","hero-stack","polaroid","free"],photoMotion:["","slow-zoom","slow-pull","pan-left","pan-right","pan-up","pan-down","diagonal-in","diagonal-out","depth-parallax","none"],position:["top","center","bottom"],align:["right","center","left"],motion:["auto","from-right","from-left","from-top","from-bottom","fade","none","from-bottom-left","from-top-right","scale-in"],reveal:["none","word","char"],sound:["none","type","impact","whoosh","sparkle","pop","chime","click","shutter","rustle","notification","alert","computer","web","virtual","social","ai","robot","network","message","glitch"],imageSound:["none","page-turn","whoosh","shutter","sparkle","impact","click","chime","rustle","pop","type","notification","alert","computer","web","virtual","social","ai","robot","network","message","glitch"],exit:["stay","fade","right","left","top","bottom"],font:["auto","Vazirmatn","Noto Naskh Arabic","Gulzar","Noto Nastaliq Urdu","Lalezar","Tahoma, sans-serif"],background:["default","black","light","warm","solid","gradient"],frameShape:["landscape","portrait","square"],contentMode:["text","image","mixed"],style:["normal","italic"],orientation:["horizontal","vertical"],artDirection:["none","cinematic","editorial","poster","luxury","tech","organic","documentary","minimal","glass"],photoTreatment:["natural","cinematic","monochrome","warm","cool","vivid","muted"]};
    const maxImages={single:1,"top-bottom":2,"diagonal-pair":2,diagonal:3,triptych:3,grid:4,stagger:4,"hero-stack":4,polaroid:4,free:4};
    // Normalize known NAVI vocabulary variants into the renderer contract.
    // Media is never fabricated: stray photo references are ignored in text-only jobs.
    const enumValue=(value,allowedValues,fallback)=>allowedValues.includes(value)?value:fallback;
    plan.scenes = plan.scenes.map(scene => {
      if (!scene || typeof scene !== "object") return scene;
      const generatedBase = scenes.length===1 && scenes[0].generatedByNavi===true;
      const rawImages = generatedBase ? [1] : !scenes.length ? []
        : Array.isArray(scene.images) && scene.images.length
          ? scene.images
          : Array.isArray(scene.photos) && scene.photos.length
            ? scene.photos.map(index => Number(index) + 1)
            : Array.isArray(scene.photoIndices)
              ? scene.photoIndices.map(index => Number(index) + 1)
              : [];
      const rawLayers = Array.isArray(scene.layers) ? scene.layers : [];
      const layers = rawLayers.filter(layer => layer && typeof layer === "object" && String(layer.text || "").trim());
      const hasImages = rawImages.length > 0;
      // Accept the model's common soundEffect alias, then store one canonical renderer field.
      const rawRequestedImageSound=scene.imageSound??scene.soundEffect;
      const soundAliases={wrench:"click",tools:"click",tool:"click",hammer:"impact",pump:"whoosh",airflow:"whoosh"};
      const requestedImageSound=soundAliases[String(rawRequestedImageSound||"").trim().toLowerCase()]||rawRequestedImageSound;
      const requestedImageSoundDelay=Number(scene.imageSoundDelay??scene.soundEffectDelay);
      const requestedImageSoundReason=scene.imageSoundReason??scene.soundEffectReason;
      if(activeNaviCreativeDefaults.imageSound&&!allowed.imageSound.includes(requestedImageSound))throw new Error("نوع افکت صوتی صحنه معتبر نیست.");
      if(activeNaviCreativeDefaults.imageSound&&requestedImageSound==="none")throw new Error("NAVI باید برای هر صحنه، چه عکس‌دار و چه گرافیکی بدون عکس، یک افکت صوتی متناسب انتخاب کند؛ سکوت فقط با درخواست صریح کاربر مجاز است.");
      if(activeNaviCreativeDefaults.imageSound&&(!Number.isFinite(requestedImageSoundDelay)||requestedImageSoundDelay<0||requestedImageSoundDelay>Number(scene.duration)))throw new Error("NAVI باید زمان افکت صوتی هر صحنه را با imageSoundDelay مشخص کند.");
      if(activeNaviCreativeDefaults.imageSound&&!String(requestedImageSoundReason||"").trim())throw new Error("NAVI باید دلیل کوتاه انتخاب افکت صوتی هر صحنه را ثبت کند.");
      if(hasImages&&activeNaviCreativeDefaults.photoText&&!layers.length)throw new Error("NAVI باید به‌طور پیش‌فرض برای هر عکس خودش متن معنادار و متناسب تولید کند؛ حذف متن فقط با درخواست صریح کاربر مجاز است.");
      const hasText = layers.length > 0;
      const requestedMode = scene.contentMode === "photo" ? "image" : scene.contentMode;
      const contentMode = hasImages ? (hasText ? "mixed" : "image") : (hasText ? "text" : requestedMode);
      let background = scene.background ?? "default";
      let backgroundColor = scene.backgroundColor ?? "#18243b";
      if (background && typeof background === "object" && !Array.isArray(background)) {
        const backgroundType = String(background.type || background.mode || "solid").trim().toLowerCase();
        const suppliedColor = String(background.color || background.backgroundColor || "");
        if (/^#[0-9a-f]{6}$/i.test(suppliedColor)) backgroundColor = suppliedColor;
        background = ["default","black","light","warm","solid","gradient"].includes(backgroundType)
          ? backgroundType
          : (/^#[0-9a-f]{6}$/i.test(suppliedColor) ? "solid" : "default");
      }
      if (typeof background === "string" && /^#[0-9a-f]{6}$/i.test(background)) {
        backgroundColor = background;
        background = "solid";
      }
      const safeLayers = layers.map(layer => ({
        ...layer,
        position: enumValue(layer.position, allowed.position, "bottom"),
        align: enumValue(layer.align, allowed.align, "center"),
        motion: enumValue(layer.motion === "fade-in" ? "fade" : layer.motion, allowed.motion, "auto"),
        reveal: enumValue(layer.reveal, allowed.reveal, "none"),
        sound: enumValue(layer.sound, allowed.sound, "none"),
        exit: enumValue(layer.exit, allowed.exit, "stay"),
        font: enumValue(layer.font,allowed.font,"auto"),
        style: enumValue(layer.style, allowed.style, "normal"),
        orientation: enumValue(layer.orientation, allowed.orientation, "horizontal"),
        colorMode: enumValue(layer.colorMode, allowed.colorMode, "auto"),
        delay: layer.delay ?? 0,
        size: Number.isFinite(Number(layer.size)) ? Number(layer.size)
          : ({xs:30,sm:30,small:30,md:42,medium:42,lg:56,large:56,xl:68,"extra-large":68}[String(layer.size || "").toLowerCase()] ?? 42),
        exit: enumValue(layer.exit === "fade-out" ? "fade" : layer.exit, allowed.exit, "stay"),
        color: /^#[0-9a-f]{6}$/i.test(String(layer.color || "")) ? layer.color : "#ffffff",
        underline: layer.underline ?? false
      }));
      return {
        ...scene,
        images: rawImages,
        layers: safeLayers,
        contentMode,
        transition: enumValue(!hasImages && scene.transition === "page-turn" ? "fade" : scene.transition, allowed.transition, "cut"),
        imageSound: activeNaviCreativeDefaults.imageSound ? enumValue(requestedImageSound, allowed.imageSound, "none") : "none",
        imageSoundDelay: activeNaviCreativeDefaults.imageSound ? Math.max(0,Math.min(requestedImageSoundDelay||0,Number(scene.duration)||4)) : 0,
        imageSoundReason: activeNaviCreativeDefaults.imageSound ? String(requestedImageSoundReason||"").slice(0,180) : "",
        graphicElements: generatedBase ? [] : Array.isArray(scene.graphicElements) ? scene.graphicElements.map(element => { if(!element||typeof element!=="object")return element; const rawType=String(element.type||"").toLowerCase(); const shapeType=String(element.shape||element.primitive||"").toLowerCase(); const rawSymbol=String(element.symbol||"").toLowerCase(); const symbol=({coffee:"cup",smartphone:"phone",mobile:"phone",cellphone:"phone",mobilephone:"phone",notebook:"laptop",sparkle:"sun",star:"trophy",stars:"trophy",seedling:"seedling"}[rawSymbol]||rawSymbol); const typeAliases={rectangle:"rect",card:"rect",ellipse:"circle",oval:"circle",roundedrect:"rect",rounded_rectangle:"rect",roundedrectangle:"rect",pill:"rect",stroke:"line",connector:"line",curve:"arc",polyline:"path",hex:"hexagon",starburst:"star",image:"icon",illustration:"icon",symbol:"icon",emoji:"icon"}; const requestedType=rawType==="shape"?(supportedGraphicTypes.has(shapeType)?shapeType:"circle"):(typeAliases[rawType]||rawType); const inferredSymbol=symbol|| (Object.prototype.hasOwnProperty.call(naviIllustrationIds,rawType)?rawType:""); const type=supportedGraphicTypes.has(requestedType)?requestedType:(shapeType&&supportedGraphicTypes.has(shapeType)?shapeType:(supportedIconSymbols.has(inferredSymbol)?"icon":(Number(element.width||0)>=Number(element.height||0)*2?"line":"circle"))); const rawSound=String(element.motion||"static"); return {...element,type,symbol,motion:["static","float","pulse","draw"].includes(rawSound)?rawSound:(rawSound==="spin"?"pulse":"static")}; }) : [],
        layout: generatedBase ? "single" : enumValue(scene.layout, allowed.layout, hasImages && rawImages.length > 1 ? "grid" : "single"),
        photoMotion: hasImages ? enumValue(scene.photoMotion, allowed.photoMotion, "slow-zoom") : "none",
        photoScale: scene.photoScale ?? 1,
        photoY: Number.isFinite(Number(scene.photoY)) ? Math.min(0.40, Math.max(0.16, Number(scene.photoY))) : 0.28,
        photoSpread: scene.photoSpread ?? 1,
        background: !hasImages && background === "default" ? "gradient" : background,
        backgroundColor,
        // A no-photo scene must still look art-directed: never silently downgrade it
        // to plain text on the default background. The renderer draws these motifs.
        artDirection: !hasImages
          ? (enumValue(scene.artDirection, allowed.artDirection, "none") === "none"
              ? ["editorial","poster","tech","organic","minimal"][plan.scenes.indexOf(scene)%5]
              : enumValue(scene.artDirection, allowed.artDirection, "editorial"))
          : enumValue(scene.artDirection, allowed.artDirection, "none"),
        photoTreatment: enumValue(scene.photoTreatment, allowed.photoTreatment, "natural"),
        frame: scene.frame && typeof scene.frame === "object"
          ? { ...scene.frame, enabled: scene.frame.enabled ?? false, shape: enumValue(scene.frame.shape, allowed.frameShape, "portrait"), title: scene.frame.title ?? "" }
          : { enabled: false, shape: "portrait", title: "" }
      };
    });
    // Deterministically repair incomplete no-photo graphics before validation.
    // These are renderer-safe primitives, so a missing icon/shape never triggers
    // a slow second model call for a repair the client can perform exactly.
    plan.scenes.forEach((scene, sceneIndex) => {
      if (!scene || typeof scene !== "object" || (scene.images || []).length) return;
      const elements = Array.isArray(scene.graphicElements) ? scene.graphicElements : [];
      // The creative model owns scene-specific visual meaning. Do not infer a subject
      // from keyword lists or replace its chosen illustration with a broad category icon:
      // that is how a cooking scene ended up with a generic pot or an unrelated book.
      // Keep only supported local PNG symbols; when none is suitable, let NAVI's
      // authored Canvas paths/primitives carry the concept instead.
      const aliases = { smartphone: "phone", mobile: "phone", cellphone: "phone", mobilephone: "phone", coffee: "cup", notebook: "laptop" };
      for (let i = elements.length - 1; i >= 0; i--) {
        const element = elements[i];
        if (!element || element.type !== "icon") continue;
        const symbol = String(element.symbol || "").toLowerCase();
        const normalized = aliases[symbol] || symbol;
        const hasLocalIllustration = Boolean(naviIllustrationIds[normalized]);
        if (!hasLocalIllustration) {
          elements.splice(i, 1);
          continue;
        }
        element.symbol = normalized;
      }
      // Do not disguise an incomplete semantic drawing with decorative filler shapes.
      scene.graphicElements = elements.slice(0, 16);
      // The model's optional explanation must never block an otherwise usable
      // no-photo scene. Derive a scene-local, auditable reason after its visual
      // language and semantic symbol have been normalized.
      if (!String(scene.graphicReason || "").trim()) {
        const subject = String(creativeBrief.contentOutline?.[sceneIndex] || creativeBrief.title || "").trim();
        const subjectLabel = subject ? "«" + subject.slice(0, 110) + "»" : "این بخش از روایت";
        const symbolLabel = elements.find(element => element?.type === "icon")?.symbol || "تصویرسازی اختصاصی با مسیرها و شکل‌های برداری";
        const motifLabel = [...new Set(elements.map(element => element?.type).filter(Boolean))].slice(0, 5).join("، ");
        scene.graphicReason = "برای نمایش " + subjectLabel + "، از زبان بصری " +
          String(scene.artDirection || "editorial") + " و موتیف " + symbolLabel +
          " استفاده می‌شود؛ عناصر " + (motifLabel || "ترکیب‌بندی لایه‌ای") +
          " برای هدایت نگاه و تفکیک این مرحله انتخاب شده‌اند. این تصمیم فقط بر محتوای همین صحنه تکیه دارد.";
      }
    });
    // Keep the no-photo contract renderer-safe without forcing an unrelated icon asset.
    // A semantic icon is preferred, but a coherent composition may be built
    // entirely from supported Canvas primitives when no matching PNG exists.
    if(!scenes.length&&plan.scenes.some(scene=>!(scene.images||[]).length&&(!Array.isArray(scene.graphicElements)||scene.graphicElements.length<8||scene.graphicElements.length>16||scene.graphicElements.some(element=>element?.type!=="path"||!Array.isArray(element.commands))))){resultStatusNavi("گرافیک صحنه بدون عکس پس از ترمیم خودکار هنوز کامل نیست؛ طرح تولید نشد.");return false;}
    // NAVI interprets the brief semantically before the renderer validates the plan.
    // Production instructions are metadata, never material that must be printed on screen.
    const normalizeBriefText=value=>String(value||"").toLowerCase()
      .replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d))
      .replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d))
      .replace(/[يى]/g,"ی").replace(/ك/g,"ک")
      .replace(/[\u200c\u200f\u200e]/g," ")
      .replace(/[^\p{L}\p{N}]+/gu," ").replace(/\s+/g," ").trim();
    const plannedCopy=normalizeBriefText(plan.scenes.flatMap(scene=>(scene.layers||[]).map(layer=>layer.text)).join(" "));
    const rawPlannedCopy=plan.scenes.flatMap(scene=>(scene.layers||[]).map(layer=>String(layer?.text||""))).join(" ");
    const briefCoverageIssues=[];
    const leakedProductionPatterns=[
      /(?:در بریف|درخواست کاربر|طبق درخواست|همانطور که گفتم|همان طور که گفتم)/,
      /(?:از فونت(?:های)? مختلف|فونت(?:های)? متفاوت|فونت نستعلیق استفاده|فونت را انتخاب کن|فونت انتخاب کن)/,
      /(?:خودت بنویس|متن را خودت|شعر را خودت|برایم بساز|برام بساز|تبدیل به کلیپ کن|تبدیلش کن به ویدئو)/,
      /(?:در این ویدئو استفاده کن|در صحنه استفاده کن|روی تصویر قرار بده|روی تصویر بنویس)/
    ];
    if(leakedProductionPatterns.some(pattern=>pattern.test(normalizeBriefText(rawPlannedCopy)))){
      resultStatusNavi("در متن صحنه‌ها دستورهای تولید یا توضیحات خطاب به NAVI دیده شد؛ این موارد نباید به مخاطب نمایش داده شوند. طرح برای بازنویسی محتوای صحنه‌ها بازگردانده می‌شود.");
      return false;
    }
    const allTextLayers=plan.scenes.flatMap(scene=>(scene.layers||[]).filter(layer=>String(layer?.text||"").trim()));
    const missingFontReasons=allTextLayers.filter(layer=>typeof layer.fontReason!=="string"||!layer.fontReason.trim());
    if(missingFontReasons.length){
      resultStatusNavi("بریف تایپوگرافی ناقص است؛ NAVI باید برای هر لایه متنی فونت متناسب و دلیل کوتاه انتخاب آن را مشخص کند. طرح برای تکمیل بازگردانده می‌شود.");
      return false;
    }
    const originalUserBrief=normalizeBriefText(activeNaviOriginalBrief||briefInput?.value||"");
    const requestsDetailedInstruction=/(?:آموزش|راهنما|یادگیری|گام به گام|گام‌به‌گام|روش تهیه|طرز تهیه|تهیه|روش ساخت|ساخت|تعویض|تعمیر|رشد|چطور|چگونه|مرحله به مرحله)/.test(originalUserBrief);
    if(requestsDetailedInstruction){
      const lessonWordCount=plannedCopy.split(" ").filter(word=>word.length>1).length;
      const lessonLayeredScenes=plan.scenes.filter(scene=>(scene.layers||[]).filter(layer=>String(layer?.text||"").trim()).length>=2).length;
      const durationDigits=String(briefInput?.value||"").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d));
      const shortDurationMatch=durationDigits.match(/(\d{1,3}(?:\.\d+)?)\s*(?:ثانیه(?:‌|\s)?ای?|seconds?|secs?)/i);
      const minimumLessonWords=shortDurationMatch&&Number(shortDurationMatch[1])<=20?24:40;
      const outline=Array.isArray(suppliedOutline)?suppliedOutline.filter(item=>typeof item==="string"&&item.trim()):[];
      const allLessonScenesLayered=plan.scenes.length>=3&&plan.scenes.every(scene=>(scene.layers||[]).filter(layer=>String(layer?.text||"").trim()).length>=2);
      const outlineCoverage=outline.map(item=>{
        const tokens=normalizeBriefText(item).split(" ").filter(token=>token.length>1);
        const covered=tokens.filter(token=>plannedCopy.includes(token)).length;
        return tokens.length>0&&covered/ tokens.length>=.72;
      });
      const closingText=normalizeBriefText((plan.scenes.at(-1)?.layers||[]).map(layer=>layer?.text||"").join(" "));
      const hasConclusion=/(?:جمع‌بندی|خلاصه|در پایان|در نهایت|نتیجه|اکنون|اکنون می‌توان|آماده است|تمام شد|بررسی نهایی|چک نهایی|final|conclusion|complete)/i.test(closingText);
      if(lessonWordCount<minimumLessonWords||outline.length<3||outline.length>8||!allLessonScenesLayered||outlineCoverage.some(covered=>!covered)||!hasConclusion){
        resultStatusNavi("طرح آموزشی ناقص است: باید حداقل سه بخش محتوایی مستقل را در متن صحنه‌ها پوشش بدهی، برای تمام صحنه‌ها دستور اجرایی و توضیح جداگانه بنویسی و صحنه پایانی را به نتیجه یا بررسی نهایی اختصاص بدهی. طرح برای تکمیل خودکار بازگردانده می‌شود.");
        return false;
      }
    }
    // briefInterpretation is supporting metadata, not a renderer prerequisite.
    // Recover incomplete metadata from the already-validated creativeBrief while
    // keeping the actual scene-content and renderer validations below intact.
    const suppliedBriefInterpretation=plan.briefInterpretation&&typeof plan.briefInterpretation==="object"&&!Array.isArray(plan.briefInterpretation)?plan.briefInterpretation:{};
    let briefCopyMode=["generate","verbatim"].includes(suppliedBriefInterpretation.copyMode)?suppliedBriefInterpretation.copyMode:"generate";
    let briefRequiredContent=Array.isArray(suppliedBriefInterpretation.requiredContent)?suppliedBriefInterpretation.requiredContent.filter(item=>typeof item==="string"&&item.trim()):[];
    if(!briefRequiredContent.length)briefRequiredContent=[creativeBrief.keyMessage||creativeBrief.title].filter(value=>typeof value==="string"&&value.trim());
    const briefProductionDirectives=Array.isArray(suppliedBriefInterpretation.productionDirectives)?suppliedBriefInterpretation.productionDirectives.filter(item=>typeof item==="string"&&item.trim()):[];
    const briefVerbatimText=typeof suppliedBriefInterpretation.verbatimText==="string"?suppliedBriefInterpretation.verbatimText:"";
    const originalBrief=normalizeBriefText(briefInput?.value||"");
    const requestsVerbatimCopy=/(?:عیناً|بدون تغییر|همین متن|متن زیر|کلمه به کلمه|عین عبارت|متن دقیق|دقیقاً همین عبارت|همین عبارت)/.test(originalBrief);
    if(briefCopyMode==="verbatim"&&(!briefVerbatimText.trim()||!requestsVerbatimCopy))briefCopyMode="generate";
    const briefInterpretation={...suppliedBriefInterpretation,copyMode:briefCopyMode,requiredContent:briefRequiredContent,productionDirectives:briefProductionDirectives,verbatimText:briefVerbatimText};
    plan.briefInterpretation=briefInterpretation;
    if(briefInterpretation.copyMode==="verbatim"){
      const exactText=normalizeBriefText(briefInterpretation.verbatimText);
      if(!exactText||!plannedCopy.includes(exactText))briefCoverageIssues.push("متن صریحی که کاربر خواسته عیناً درج شود");
    }
    for(const requirement of briefInterpretation.requiredContent){
      const requiredText=normalizeBriefText(requirement);
      const tokens=requiredText.split(" ").filter(token=>token.length>1);
      const covered=tokens.filter(token=>plannedCopy.includes(token)).length;
      // Persian paraphrases/inflections should not fail an exact-sentence check.
      if(tokens.length&&covered/tokens.length<.65)briefCoverageIssues.push("محتوای اصلی «"+requirement+"»");
    }
    const requestsNoPhotos=/بدون\s+(?:عکس|تصویر)/.test(originalBrief);
    if(requestsNoPhotos&&plan.scenes.some(scene=>(scene.images||[]).length>0))briefCoverageIssues.push("محدودیت ساختاری «بدون عکس»");
    const requestsNoMusic=/بدون\s+(?:موسیقی|آهنگ|موزیک)/.test(originalBrief);
    if(requestsNoMusic&&(musicFile||musicUrl))briefCoverageIssues.push("محدودیت ساختاری «بدون موسیقی»");
    const requestsGraphicDesign=/(?:خطوط?|اشکال|کارت(?:های)?\s+بصری|گرافیک|موشن\s*گرافیک)/.test(originalBrief);
    if(requestsGraphicDesign&&plan.scenes.some(scene=>!(scene.images||[]).length&&(!scene.artDirection||scene.artDirection==="none")))briefCoverageIssues.push("کارگردانی گرافیکی صحنه بدون عکس");
    if(briefCoverageIssues.length){
      resultStatusNavi("طرح ناوی بعضی جزئیات صریح بریف را حذف کرده است: "+[...new Set(briefCoverageIssues)].join("، ")+"؛ طرح برای اصلاح خودکار بازگردانده می‌شود.");
      return false;
    }
    if (plan.format == null) plan.format = "portrait";
    plan.textPersistence = "replace";
    const pageTurnCount=plan.scenes.filter(scene=>scene?.transition==="page-turn").length;
    if(pageTurnCount>1){resultStatusNavi("ناوی بیش از یک صحنه ورق‌زدن انتخاب کرده است؛ برای جلوگیری از تبدیل ویدئو به اسلایدشو، طرح باید حداکثر یک ورق‌زدن داشته باشد. طرح را دوباره تولید کن.");return false;}
    // Fit readable text windows inside the requested total instead of freezing
    // every AI-proposed scene duration. Extra time is redistributed from scenes
    // with slack, while the exact user-requested total remains unchanged.
    const exactTimingTotal=Number.isFinite(Number(activeNaviRequestedDuration))&&Number(activeNaviRequestedDuration)>0?Number(activeNaviRequestedDuration):null;
    const timingMinimums=plan.scenes.map(scene=>{
      if(!Array.isArray(scene?.layers))return Math.max(.8,Number(scene?.duration)||.8);
      const layers=scene.layers.filter(layer=>String(layer?.text||"").trim());
      if(!layers.length)return Math.max(.8,Number(scene?.duration)||.8);
      let cursor=0;
      layers.forEach((layer,index)=>{
        const words=String(layer.text||"").trim().split(/\\s+/).filter(Boolean).length;
        const minimumVisible=Math.max(2.4,words/2.4);
        const proposedDelay=Math.max(0,Number(layer.delay)||0);
        const delay=Math.max(cursor,proposedDelay);
        layer.delay=Number(delay.toFixed(2));
        cursor=delay+minimumVisible+(index<layers.length-1?.2:0);
      });
      return Number((cursor+.2).toFixed(2));
    });
    if(exactTimingTotal){
      const minimumTotal=timingMinimums.reduce((sum,value)=>sum+value,0);
      if(minimumTotal>exactTimingTotal+.01){
        resultStatusNavi("متن صحنه‌ها برای مدت دقیق "+exactTimingTotal+" ثانیه بیش از حد طولانی است؛ NAVI باید جمله‌ها را کوتاه‌تر کند تا خوانایی حفظ شود. هیچ متنی با سرعت غیرقابل‌خواندن نمایش داده نمی‌شود.");
        return false;
      }
      const weights=plan.scenes.map(scene=>Math.max(.1,Number(scene?.duration)||1));
      const weightTotal=weights.reduce((sum,value)=>sum+value,0);
      let assigned=0;
      plan.scenes.forEach((scene,index)=>{
        const duration=index===plan.scenes.length-1
          ?Number((exactTimingTotal-assigned).toFixed(2))
          :Number((timingMinimums[index]+(exactTimingTotal-minimumTotal)*weights[index]/weightTotal).toFixed(2));
        scene.duration=duration;
        assigned+=duration;
      });
    }else{
      plan.scenes.forEach((scene,index)=>{
        if(Number(scene.duration)<timingMinimums[index])scene.duration=timingMinimums[index];
      });
    }
    const timingIssue=plan.scenes.findIndex(scene=>{
      if(!Array.isArray(scene?.layers))return false;
      const layers=scene.layers.filter(layer=>String(layer?.text||"").trim());
      return layers.some((layer,index)=>{
        const words=String(layer.text||"").trim().split(/\\s+/).filter(Boolean).length;
        const minimumVisible=Math.max(2.4,words/2.4);
        const delay=Math.max(0,Number(layer.delay)||0);
        const nextDelay=index<layers.length-1?Math.max(0,Number(layers[index+1].delay)||0):Number(scene.duration)||0;
        return nextDelay-delay<minimumVisible-.05;
      });
    });
    if(timingIssue>=0){resultStatusNavi("زمان‌بندی متن صحنه "+(timingIssue+1)+" حتی پس از توزیع زمان بین صحنه‌ها کافی نیست؛ NAVI باید متن را کوتاه‌تر کند.");return false;}
    const invalidScene=plan.scenes.findIndex(scene=>{
      if(!scene||!Number.isFinite(Number(scene.duration))||Number(scene.duration)<=0||Number(scene.duration)>3600)return true;
      if(!Array.isArray(scene.images)||scene.images.some(n=>!Number.isInteger(Number(n))||Number(n)<1||Number(n)>scenes.length))return true;
      if(!allowed.transition.includes(scene.transition||"cut")||!allowed.contentMode.includes(scene.contentMode)||!allowed.layout.includes(scene.layout)||!allowed.photoMotion.includes(scene.photoMotion)||!allowed.background.includes(scene.background))return true;
      if((scene.artDirection!==undefined&&!allowed.artDirection.includes(scene.artDirection))||(scene.photoTreatment!==undefined&&!allowed.photoTreatment.includes(scene.photoTreatment))||(scene.accentColor!==undefined&&!/^#[0-9a-f]{6}$/i.test(String(scene.accentColor))))return true;
      if(scene.images.length>maxImages[scene.layout])return true;
      if(scene.transition==="page-turn"&&(scene.layout!=="single"||scene.images.length!==1))return true;
      if(!Number.isFinite(Number(scene.photoScale))||Number(scene.photoScale)<0.82||Number(scene.photoScale)>1.16||!Number.isFinite(Number(scene.photoY))||Number(scene.photoY)<0.16||Number(scene.photoY)>0.40||!Number.isFinite(Number(scene.photoSpread))||Number(scene.photoSpread)<0.7||Number(scene.photoSpread)>1.3||!/^#[0-9a-f]{6}$/i.test(String(scene.backgroundColor||"")))return true;
      if(!scene.frame||typeof scene.frame.enabled!=="boolean"||!allowed.frameShape.includes(scene.frame.shape))return true;
      if(!Array.isArray(scene.layers))return true;
      const graphicElements=Array.isArray(scene.graphicElements)?scene.graphicElements:[];
      // No-photo scenes require enough real path layers to build a recognizable subject.
      if(!scene.images.length&&(graphicElements.length<8||graphicElements.length>16||graphicElements.some(element=>element?.type!=="path"||!Array.isArray(element.commands))))return true;
      if(graphicElements.some(element=>!element||(!["rect","bar","circle","dot","line","arc","triangle","diamond","grid","arrow","wave","polygon","hexagon","star","ring","chevron","path","icon"].includes(element.type)||(element.type==="icon"&&!supportedIconSymbols.has(element.symbol)))||!["static","float","pulse","draw"].includes(element.motion||"static")||![element.x,element.y,element.width,element.height].every(value=>Number.isFinite(Number(value)))||Number(element.x)<0||Number(element.x)>100||Number(element.y)<0||Number(element.y)>100||Number(element.width)<=0||Number(element.width)>100||Number(element.height)<=0||Number(element.height)>100||!/^#[0-9a-f]{6}$/i.test(String(element.color||""))||!Number.isFinite(Number(element.opacity??.7))||Number(element.opacity??.7)<0||Number(element.opacity??.7)>1||!Number.isFinite(Number(element.rotation||0))||Math.abs(Number(element.rotation||0))>360))return true;
      if(graphicElements.some(element=>element?.type==="path"&&!(Array.isArray(element.commands)&&element.commands.length>=2&&element.commands.length<=64&&element.commands.every(command=>command&&["M","L","Q","C","Z","E"].includes(String(command.op||"").toUpperCase())&&["x","y","cx","cy","c1x","c1y","c2x","c2y","rx","ry"].every(key=>command[key]===undefined||Number.isFinite(Number(command[key]))&&Number(command[key])>=-1&&Number(command[key])<=1)))&&!(Array.isArray(element.points)&&element.points.length>=2&&element.points.length<=24&&element.points.every(point=>Array.isArray(point)&&point.length>=2&&point.slice(0,2).every(value=>Number.isFinite(Number(value))&&Number(value)>=-1&&Number(value)<=1)))))return true;
      const hasText=scene.layers.some(layer=>String(layer?.text||"").trim());
      if(scene.contentMode==="image"&&(hasText||!scene.images.length))return true;
      if(scene.contentMode==="text"&&(scene.images.length||!hasText))return true;
      if(scene.contentMode==="mixed"&&!hasText&&!scene.images.length)return true;
      if(!scene.images.length&&!hasText&&!scene.frame.enabled&&scene.background==="default")return true;
      return scene.layers.some(layer=>!layer||typeof layer.text!=="string"||!allowed.position.includes(layer.position)||!allowed.align.includes(layer.align)||!allowed.motion.includes(layer.motion)||!allowed.reveal.includes(layer.reveal||"none")||!allowed.sound.includes(layer.sound||"none")||!allowed.exit.includes(layer.exit)||!allowed.font.includes(layer.font)||!allowed.style.includes(layer.style)||!allowed.orientation.includes(layer.orientation)||!allowed.colorMode.includes(layer.colorMode||"auto")||!Number.isFinite(Number(layer.delay))||Number(layer.delay)<0||Number(layer.delay)>Number(scene.duration)||!Number.isFinite(Number(layer.size))||Number(layer.size)<=0||Number(layer.size)>240||!/^#[0-9a-f]{6}$/i.test(String(layer.color||"")));
    });
    if(invalidScene>=0){
      const failed=plan.scenes[invalidScene],issues=[];
      if(!failed||!Number.isFinite(Number(failed.duration))||Number(failed.duration)<=0||Number(failed.duration)>3600)issues.push("duration");
      if(!Array.isArray(failed?.images)||failed.images.some(n=>!Number.isInteger(Number(n))||Number(n)<1||Number(n)>scenes.length))issues.push("images");
      for(const key of ["transition","contentMode","layout","photoMotion","background"])if(!allowed[key].includes(failed?.[key]??(key==="transition"?"cut":undefined)))issues.push(key);
      if(!Number.isFinite(Number(failed?.photoScale))||Number(failed?.photoScale)<.82||Number(failed?.photoScale)>1.16)issues.push("photoScale");
      if(!Number.isFinite(Number(failed?.photoY))||Number(failed?.photoY)<.16||Number(failed?.photoY)>.40)issues.push("photoY");
      if(!Number.isFinite(Number(failed?.photoSpread))||Number(failed?.photoSpread)<.7||Number(failed?.photoSpread)>1.3)issues.push("photoSpread");
      if(!/^#[0-9a-f]{6}$/i.test(String(failed?.backgroundColor||"")))issues.push("backgroundColor");
      if(!failed?.frame||typeof failed.frame.enabled!=="boolean"||!allowed.frameShape.includes(failed.frame.shape))issues.push("frame");
      if(!Array.isArray(failed?.layers))issues.push("layers");
      if(!Array.isArray(failed?.graphicElements))issues.push("graphicElements");
      const failedGraphics=Array.isArray(failed?.graphicElements)?failed.graphicElements:[];
      if(!failed.images?.length&&(failedGraphics.length<8||failedGraphics.length>16||failedGraphics.some(element=>element?.type!=="path"||!Array.isArray(element.commands))))issues.push("graphicElements.layered-paths");
      failedGraphics.forEach((element,index)=>{
        const prefix="graphicElements["+(index+1)+"]";
        if(!element||!supportedGraphicTypes.has(element.type))issues.push(prefix+".type");
        if(element?.type==="path"&&!((Array.isArray(element.commands)&&element.commands.length>=2&&element.commands.length<=64&&element.commands.every(command=>command&&["M","L","Q","C","Z","E"].includes(String(command.op||"").toUpperCase())&&["x","y","cx","cy","c1x","c1y","c2x","c2y","rx","ry"].every(key=>command[key]===undefined||Number.isFinite(Number(command[key]))&&Number(command[key])>=-1&&Number(command[key])<=1)))||(Array.isArray(element.points)&&element.points.length>=2&&element.points.length<=24&&element.points.every(point=>Array.isArray(point)&&point.length>=2&&point.slice(0,2).every(value=>Number.isFinite(Number(value))&&Number(value)>=-1&&Number(value)<=1)))))issues.push(prefix+".commands");
        if(element?.type==="icon"&&!supportedIconSymbols.has(element.symbol))issues.push(prefix+".symbol="+String(element?.symbol||"missing"));
        if(!["static","float","pulse","draw"].includes(element?.motion||"static"))issues.push(prefix+".motion");
        if(![element?.x,element?.y,element?.width,element?.height].every(value=>Number.isFinite(Number(value))))issues.push(prefix+".geometry");
        if(!/^#[0-9a-f]{6}$/i.test(String(element?.color||"")))issues.push(prefix+".color");
      });
      if(Array.isArray(failed?.layers))failed.layers.forEach((layer,index)=>{
        const prefix="layers["+(index+1)+"]";
        for(const key of ["position","align","motion","exit","font","style","orientation"])if(!allowed[key].includes(layer?.[key]))issues.push(prefix+"."+key);
        if(!allowed.reveal.includes(layer?.reveal||"none"))issues.push(prefix+".reveal");
        if(!allowed.sound.includes(layer?.sound||"none"))issues.push(prefix+".sound");
        if(!Number.isFinite(Number(layer?.delay))||Number(layer.delay)<0||Number(layer.delay)>Number(failed.duration))issues.push(prefix+".delay");
        if(!Number.isFinite(Number(layer?.size))||Number(layer.size)<=0||Number(layer.size)>240)issues.push(prefix+".size");
        if(!/^#[0-9a-f]{6}$/i.test(String(layer?.color||"")))issues.push(prefix+".color");
      });
      resultStatusNavi("طرح ناوی در صحنه "+(invalidScene+1)+" با محدودیت‌های اجرایی موتور سازگار نیست ("+(issues.join("، ")||"جزئیات گرافیک یا لایه‌های متن")+"). هیچ تنظیمی اعمال نشد؛ طرح برای اصلاح خودکار بازگردانده می‌شود.");return false;
    }
    const briefDigits=String(briefInput?.value||"").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d));
    const durationMatch=briefDigits.match(/(\d{1,4}(?:\.\d+)?)\s*(?:ثانیه(?:‌|\s)?ای?|seconds?|secs?)/i);
    const requestedDuration=Number.isFinite(activeNaviRequestedDuration)?activeNaviRequestedDuration:(durationMatch?Number(durationMatch[1]):null);
    const plannedDuration=plan.scenes.reduce((sum,scene)=>sum+Number(scene?.duration||0),0);
    if(!Number.isFinite(plannedDuration)||plannedDuration<=0||plannedDuration>3600){resultStatusNavi("مدت کل طرح معتبر نیست؛ مجموع زمان باید بیشتر از صفر و حداکثر یک ساعت باشد.");return false;}
    if(requestedDuration&&Math.abs(plannedDuration-requestedDuration)>0.01){resultStatusNavi("مدت درخواستی "+requestedDuration+" ثانیه است اما طرح NAVI "+plannedDuration.toFixed(2)+" ثانیه شده؛ طرح باید با مدت دقیق بازسازی شود.");return false;}
    const plannedImages=new Set(plan.scenes.flatMap(scene=>Array.isArray(scene.images)?scene.images.map(Number):[]));
    const unplannedImages=scenes.map((_,i)=>i+1).filter(n=>!plannedImages.has(n));
    if(unplannedImages.length){resultStatusNavi("ناوی این عکس‌ها را در سناریو قرار نداده است: "+unplannedImages.join("، ")+"؛ هیچ عکس به‌صورت خودکار به صحنه‌ای اضافه نشد.");return false;}
    if(!["portrait","landscape"].includes(plan.format)||!["keep","replace"].includes(plan.textPersistence)){resultStatusNavi("تنظیمات کلی طرح ناوی معتبر نیست؛ هیچ تغییری اعمال نشد.");return false;}
    while(storyCards().length<plan.scenes.length)addStoryBtn?.click();
    while(storyCards().length>plan.scenes.length){const last=storyCards().at(-1);last?.querySelector("[data-remove-story]")?.click();}
    const activeCards=storyCards();
    const set=(el,value,list)=>{if(!el||!list.includes(value))return false;const option=Array.from(el.options||[]).find(o=>o.value===String(value));if(!option)return false;el.value=String(value);return true;};
    const setNumber=(el,value,min,max)=>{if(!el||!Number.isFinite(Number(value)))return;const wanted=Math.max(min,Math.min(max,Number(value))),options=Array.from(el.options||[]);if(options.length){const closest=options.reduce((best,o)=>Math.abs(Number(o.value)-wanted)<Math.abs(Number(best.value)-wanted)?o:best,options[0]);el.value=closest.value;}else el.value=String(wanted);};
    const setSceneDuration=(el,value)=>{if(!el||!Number.isFinite(Number(value))||Number(value)<=0)return;const wanted=String(Number(value));if(el.tagName==="SELECT"&&!Array.from(el.options).some(o=>o.value===wanted)){const option=document.createElement("option");option.value=wanted;option.textContent=wanted+" ثانیه (انتخاب NAVI)";el.add(option);}el.value=wanted;};
    plan.scenes.forEach((scene,index)=>{
      const card=activeCards[index];if(!card)return;
      const layers=Array.isArray(scene.layers)?scene.layers:[],holder=card.querySelector(".nava-video-text-layers");
      while(holder.querySelectorAll("[data-story-layer]").length<layers.length)card.querySelector("[data-add-layer]")?.click();
      const layerNodes=Array.from(card.querySelectorAll("[data-story-layer]"));
      layerNodes.forEach((node,li)=>{
        const item=layers[li],field=node.querySelector("[data-layer-text]");
        if(field)field.value=String(item?.text||"").slice(0,420);
        if(!item)return;
        // NAVI-generated typography always starts in automatic high-contrast mode.
        // The user can still change the mode manually after the plan is applied.
        set(node.querySelector("[data-layer-color-mode]"),"auto",allowed.colorMode);set(node.querySelector("[data-layer-position]"),item.position,allowed.position);set(node.querySelector("[data-layer-align]"),item.align,allowed.align);set(node.querySelector("[data-layer-motion]"),item.motion,allowed.motion);set(node.querySelector("[data-layer-reveal]"),item.reveal,allowed.reveal);set(node.querySelector("[data-layer-sound]"),item.sound,allowed.sound);setNumber(node.querySelector("[data-layer-delay]"),item.delay,0,Number(scene.duration));set(node.querySelector("[data-layer-exit]"),item.exit,allowed.exit);set(node.querySelector("[data-layer-font]"),item.font,allowed.font);setNumber(node.querySelector("[data-layer-size]"),item.size,1,240);set(node.querySelector("[data-layer-style]"),item.style,allowed.style);set(node.querySelector("[data-layer-orientation]"),item.orientation,allowed.orientation);
        const color=node.querySelector("[data-layer-color]");if(color&&/^#[0-9a-f]{6}$/i.test(String(item.color||"")))color.value=item.color;
        const underline=node.querySelector("[data-layer-underline]");if(underline)underline.checked=!!item.underline;
      });
      const imageIndexes=Array.isArray(scene.images)?[...new Set(scene.images.map(Number).filter(n=>Number.isInteger(n)&&n>=1&&n<=scenes.length))]:[];
      const gallery=card.querySelector("[data-story-image-gallery]");if(gallery)gallery.dataset.selectedIds=imageIndexes.map(n=>scenes[n-1]).filter(Boolean).map(photoId).join(",");
      const mode=card.querySelector("[data-scene-content-mode]"),hasText=layers.some(x=>String(x?.text||"").trim()),hasImages=imageIndexes.length>0;
      if(!set(mode,scene.contentMode,allowed.contentMode)&&mode)mode.value=hasImages?(hasText?"mixed":"image"):(hasText?"text":"image");
      set(card.querySelector("[data-scene-transition]"),scene.transition||"cut",allowed.transition);setSceneDuration(card.querySelector("[data-story-duration]"),scene.duration);set(card.querySelector("[data-story-layout]"),scene.layout,allowed.layout);set(card.querySelector("[data-photo-motion]"),scene.photoMotion,allowed.photoMotion);setNumber(card.querySelector("[data-photo-scale]"),scene.photoScale,.82,1.16);setNumber(card.querySelector("[data-photo-y]"),scene.photoY,.16,.40);setNumber(card.querySelector("[data-photo-spread]"),scene.photoSpread,.7,1.3);set(card.querySelector("[data-scene-background]"),scene.background,allowed.background);card.dataset.naviArtDirection=allowed.artDirection.includes(scene.artDirection)?scene.artDirection:"none";card.dataset.naviPhotoTreatment=allowed.photoTreatment.includes(scene.photoTreatment)?scene.photoTreatment:"natural";card.dataset.naviAccentColor=/^#[0-9a-f]{6}$/i.test(String(scene.accentColor||""))?scene.accentColor:"#e5bd62";card.dataset.naviGraphicElements=JSON.stringify(Array.isArray(scene.graphicElements)?scene.graphicElements:[]);card.dataset.naviImageSound=allowed.imageSound.includes(scene.imageSound)?scene.imageSound:"none";card.dataset.naviImageSoundDelay=String(Math.max(0,Math.min(Number(scene.imageSoundDelay)||0,Number(scene.duration)||4)));card.dataset.naviImageSoundReason=String(scene.imageSoundReason||"").slice(0,180);
      const frame=scene.frame&&typeof scene.frame==="object"?scene.frame:{},toggle=card.querySelector("[data-scene-frame]");if(toggle)toggle.checked=!!frame.enabled;
      set(card.querySelector("[data-scene-frame-shape]"),frame.shape,allowed.frameShape);
      const frameTitle=card.querySelector("[data-scene-frame-title]");if(frameTitle)frameTitle.value=String(frame.title||"").slice(0,32);
      const bgColor=card.querySelector("[data-scene-background-color]");if(bgColor&&/^#[0-9a-f]{6}$/i.test(String(scene.backgroundColor||"")))bgColor.value=scene.backgroundColor;
    });
    const persistence=$("navaVideoTextPersistence");if(persistence&&["keep","replace"].includes(plan.textPersistence))persistence.value=plan.textPersistence;
    if(["portrait","landscape"].includes(plan.format))formatInput.value=plan.format;
    creativeBrief.sceneGraphicReasons=plan.scenes.filter(scene=>!Array.isArray(scene.images)||!scene.images.length).map(scene=>String(scene.graphicReason||""));renderNaviBriefPreview(creativeBrief);refreshScenePhotoOptions();resize();drawFrame(0);updateReady();resultStatusNavi("بریف NAVI نمایش داده شد و محتوای آن در "+plan.scenes.length+" صحنه ویدئو قرار گرفت.");return true;
  }
  function renderNaviBriefPreview(brief){
    const status=$("navaVideoNaviResult");
    if(!status||!brief||typeof brief!=="object")return;
    let panel=$("navaVideoBriefPreview");
    if(!panel){
      panel=document.createElement("details");panel.id="navaVideoBriefPreview";panel.open=true;
      panel.style.cssText="margin:12px 0;padding:14px;border:1px solid var(--border-color,rgba(140,160,190,.45));border-radius:12px;background:var(--surface-secondary,rgba(120,140,170,.08));color:var(--text-primary,inherit)";
      const summary=document.createElement("summary");summary.textContent="بریف طراحی‌شده توسط NAVI";summary.style.cssText="cursor:pointer;font-weight:700";
      const body=document.createElement("div");body.id="navaVideoBriefPreviewBody";body.style.cssText="display:grid;gap:8px;margin-top:12px;line-height:1.9;white-space:pre-wrap";
      panel.append(summary,body);status.parentNode?.insertBefore(panel,status);
    }
    const body=panel.querySelector("#navaVideoBriefPreviewBody");if(!body)return;body.replaceChildren();
    const add=(label,value)=>{const text=String(value||"").trim();if(!text)return;const row=document.createElement("p");row.style.margin="0";const strong=document.createElement("strong");strong.textContent=label+"؛ ";const span=document.createElement("span");span.textContent=text;row.append(strong,span);body.append(row);};
    add("عنوان",brief.title);add("هدف",brief.purpose);add("مخاطب",brief.audience);add("پیام اصلی",brief.keyMessage);add("روایت",brief.narrative);add("کارگردانی هنری",brief.visualDirection);add("منطق گرافیک کلیپ بدون عکس",brief.graphicDirection);add("منطق تایپوگرافی و انتخاب فونت",brief.typographyDirection);if(Array.isArray(brief.sceneGraphicReasons))brief.sceneGraphicReasons.forEach((reason,index)=>add("تصمیم گرافیکی صحنه "+(index+1),reason));
    if(Array.isArray(brief.contentOutline)&&brief.contentOutline.length){const heading=document.createElement("strong");heading.textContent="محتوای اصلی ویدئو";body.append(heading);const list=document.createElement("ol");list.style.cssText="margin:0;padding-inline-start:24px";brief.contentOutline.forEach(item=>{const value=String(item||"").trim();if(value){const li=document.createElement("li");li.textContent=value;list.append(li);}});body.append(list);}
  }
  function resultStatusNavi(message){const el=$("navaVideoNaviResult");if(el)el.textContent=message;if(typeof window.navaVideoAssistantStatus==="function")window.navaVideoAssistantStatus(message);}
  window.addEventListener("nava:navi-error",event=>{
    if(naviGraphicTestMode){finishNaviGraphicTest("درخواست گرافیک NAVI ناموفق بود: "+String(event.detail&&event.detail.message||"ارتباط با ناوی برقرار نشد."));return;}
    if(!smartAutoBuild)return;
    const message=String(event.detail?.message||"ارتباط با ناوی ناموفق بود.");
    if(naviPlanRetryCount<2&&activeNaviPlanPrompt&&typeof window.navaVideoNaviRequest==="function"){
      naviPlanRetryCount++;
      const rateLimited=/(?:429|rate.?limit|too many requests|محدودیت درخواست|تعداد درخواست)/i.test(message);
      const retryDelay=rateLimited?(naviPlanRetryCount===1?30000:60000):(naviPlanRetryCount===1?1200:3500);
      resultStatusNavi(rateLimited
        ?"سرویس NAVI موقتاً محدودیت درخواست دارد؛ درخواست و عکس‌ها حفظ شده‌اند و تلاش "+naviPlanRetryCount+" از ۲ پس از مکث امن انجام می‌شود…"
        :"ارتباط با NAVI قطع شد؛ درخواست حفظ شده و تلاش "+naviPlanRetryCount+" از ۲ پس از مکث کوتاه انجام می‌شود…");
      setTimeout(()=>{
        if(!smartAutoBuild)return;
        const retry=window.navaVideoNaviRequest({message:activeNaviPlanPrompt+"\\n\\nتلاش قبلی به دلیل خطای ارتباطی متوقف شد: "+message+". همان درخواست را کامل پاسخ بده و فقط JSON معتبر طرح صحنه را برگردان.",videoPlan:true,images:naviVisionImages.concat(referenceVisionImages)});
        if(!retry){
          smartAutoBuild=false;smartAutoBuildMode=null;naviPlanRetryCount=0;naviAutoRenderPending=false;
          resultStatusNavi("ارسال دوباره درخواست NAVI آغاز نشد؛ بریف و عکس‌ها حفظ شده‌اند. کمی بعد دوباره تلاش کن.");
        }
      },retryDelay);
      return;
    }
    smartAutoBuild=false;smartAutoBuildMode=null;naviPlanRetryCount=0;naviAutoRenderPending=false;naviGraphicTestMode=false;
    resultStatusNavi("ارتباط با NAVI پس از تلاش‌های محدود ناموفق ماند: "+message+"؛ عکس‌ها و تحلیل آن‌ها حفظ شده‌اند. بعداً دوباره تلاش کن.");
  });
  window.addEventListener("nava:navi-reply",event=>{
    // Never interpret a normal NAVI guidance reply as an executable scene plan.
    if(event.detail?.videoPlan!==true||event.detail?.service!=="ویدئو و صدا")return;
    if(!naviGraphicTestMode&&smartAutoBuildMode&&activeBuildMode()!==smartAutoBuildMode)activateBuildMode(smartAutoBuildMode);
    const reply=String(event.detail.reply||"").trim();
    if(!reply)return;
    if(naviGraphicTestMode&&event.detail.graphicTest===true){
      try{applyNaviGraphicTestReply(reply,event.detail.provider);}catch(error){console.error("NAVA graphic test:",error);finishNaviGraphicTest("اجرای آزمایش گرافیک ناموفق بود: "+String(error.message||"خطای ناشناخته"));}
      return;
    }
    if(!smartAutoBuild)return;
    let applied=false,applyError="",retryStatus="";
    try{applied=buildNaviScenePlan(reply);}
    catch(error){applyError=String(error?.message||"خطای ناشناخته");console.error("NAVA video scene-plan apply failed:",error);}
    if(smartAutoBuild){
      if(!applied&&naviPlanRetryCount<2&&typeof window.navaVideoNaviRequest==="function"){
        naviPlanRetryCount++;
        const validationReason=(String($("navaVideoNaviResult")?.textContent||"طرح قبلی نامعتبر بود.")+(applyError?"؛ خطای اجرایی تحلیل پاسخ: "+applyError:"")).slice(0,1200);
        window.__navaVideoLastPlanValidation=validationReason;
        retryStatus="طرح اولیه نیاز به اصلاح داشت؛ ناوی در حال بازبینی و اصلاح خودکار آن است…";
        resultStatusNavi(retryStatus);if(event.detail)event.detail.status=retryStatus;
        const repairDurationRule=activeNaviRequestedDuration?"مدت دقیق انتخاب‌شده توسط کاربر "+activeNaviRequestedDuration+" ثانیه است؛ مجموع duration صحنه‌ها باید دقیقاً همین عدد باشد.":"کاربر مدت مشخص نکرده است؛ مدت کل و تعداد صحنه‌ها را با توجه به موضوع، پلتفرم، پیچیدگی روایت، حجم اطلاعات، مکث‌های لازم و موسیقی انتخاب کن؛ هیچ بازه یا تعداد پیش‌فرضی تحمیل نکن و ویدئو را نه بی‌دلیل کوتاه کن و نه بی‌محتوا طولانی."; 
        const repairPrompt="فقط طرح قبلی را با تمرکز بر خطای اعتبارسنجی اصلاح کن. بریف اصلی کاربر: "+String(briefInput?.value||"")+"\nخطای دقیق: "+validationReason+". خطا را دقیقاً بر اساس نام فیلد اصلاح کن و به بخش‌های سالم دست نزن: اگر خطا مربوط به graphicElements است، فقط همان صحنه را اصلاح کن: ۸ تا ۱۶ لایه path مستقل با commands معتبر M/L/Q/C/Z/E بساز؛ هر path باید بخشی واقعی از سوژه (سیلوئت، سطح، سایه، جزء شاخص یا جزئیات) باشد. از icon، PNG، SVG، عکس و primitiveهای تزئینی برای پُرکردن تعداد استفاده نکن. اگر خطا مربوط به فیلدهای لایه یا enum است، فقط همان مقدار نامعتبر را به نزدیک‌ترین مقدار مجاز تبدیل کن. اگر خطا شامل «هم‌خوانی کافی ندارد» است، موضوع دقیق و اسم‌های اصلی بریف کاربر را در creativeBrief.title و creativeBrief.keyMessage و دست‌کم یک لایه متنی مرتبط صریحاً حفظ کن؛ موضوع مشخص را به یک دسته کلی و مبهم تبدیل نکن. اگر خطا شامل «محتوای اصلی»، requiredContent، «نکته ضروری» یا پوشش بریف است، متن صحنه‌ها را با مراجعه هم‌زمان به بریف اصلی کاربر و creativeBrief.contentOutline اصلاح کن: عبارت کاملِ نقل‌شده پس از «محتوای اصلی» یک الزام واقعی است و تمام اجزای کلیدی آن باید در لایه متنی صحنه مرتبط منعکس شود، نه فقط در metadata یا عنوان؛ نکته جاافتاده را در یک یا چند لایه کوتاه و خوانا بیاور، از تکرار و توضیح غیرضروری خودداری کن و هیچ دستور تولیدی را به متن روی تصویر تبدیل نکن. فقط وقتی خطا صریحاً به requiredContent، «محتوای اصلی» یا متن ضروری اشاره می‌کند، متن صحنه را برای پوشش همان نکته اصلاح کن. خطای نماد یا شکل را با افزودن متن حل نکن و روایت، متن‌های درست، عکس‌ها و زمان‌بندی صحنه‌های سالم را بازنویسی نکن. ساختار روایت، عکس‌ها، مدت کل و مدت صحنه‌ها را حفظ کن و فقط در صورت ضرورت متن یا صحنه را اصلاح کن. خروجی یک JSON کامل و معتبر با schema nava.video.scene-plan.v1 باشد و فیلدهای الزامی طرح قبلی را نگه دارد. creativeBrief را کامل نگه دار و همه فیلدهای الزامی title و purpose و audience و keyMessage و narrative و visualDirection و typographyDirection را با رشته‌های غیرخالی ارائه کن؛ contentOutline باید آرایه‌ای با دست‌کم دو نکته واقعی و غیرخالی باشد؛ در کلیپ بدون عکس graphicDirection نیز باید رشته‌ای غیرخالی و اختصاصی موضوع باشد؛ اگر هرکدام در طرح قبلی ناقص است، فقط همان بخش را با اتکا به بریف اصلی و صحنه‌های موجود تکمیل کن؛ briefInterpretation را با copyMode برابر generate یا verbatim و requiredContent فقط شامل نکته‌های واقعی بریف بازسازی کن. textPersistence=replace. افکت صوتی هر صحنه را از enum مجاز page-turn|whoosh|shutter|sparkle|impact|click|chime|rustle|pop|type انتخاب کن و imageSoundDelay و imageSoundReason را بده. هر صحنه بدون عکس باید تصویرسازی لایه‌ای واقعی داشته باشد: ۸ تا ۱۶ graphicElements از نوع path با commands منحنی‌دار و مستقل؛ هر path یک لایه واقعی از سوژه باشد، نه شکل تزئینی. از PNG، SVG، عکس، icon و تصویر آماده استفاده نکن. گرافیک را مثل یک اثر موشن‌گرافیک واقعی کارگردانی کن، نه چند شکل پراکنده: یک عنصر قهرمانِ بزرگ و معنادار، عناصر ثانویه با مقیاس متفاوت، خطوط راهنما/مسیر، قاب‌بندی و جزئیات کوچک را با سلسله‌مراتب و فضای منفی ترکیب کن. از حداقل سه نوع متفاوت عنصر در هر صحنه استفاده کن؛ ترکیب و جایگاه عناصر بین صحنه‌های متوالی تکراری نباشد. برای هر صحنه ابتدا شیء و کنش اصلی را دقیق تحلیل کن و سپس تصویر را مانند نقاشی دستی به لایه‌های مستقل تقسیم کن: سیلوئت بسته و توپر، حجم، سطوح روشن، سایه، اجزای شاخص و جزئیات. هر لایه یک path جداگانه با commands منحنی‌دار باشد؛ مسیرها باید با هم یک تصویر واحد و قابل‌شناسایی بسازند، نه مجموعه‌ای از اشکال مستقل و تزئینی. برای path از commands محدود M,L,Q,C,Z,E استفاده کن؛ مختصات x,y,cx,cy,c1x,c1y,c2x,c2y,rx,ry در بازه -1 تا 1 و نسبت به کادر path باشند و حداکثر ۶۴ دستور مجاز است. Q و C برای منحنی طبیعی، Z برای بستن سطح و E برای بیضی است. چند path توپر و خطی را لایه‌لایه ترکیب کن تا شیء از نظر بصری قابل‌شناسایی باشد؛ از جمله‌بندی بصری انتزاعی و تزئینات بی‌ربط به‌جای سوژه پرهیز کن. فقط JSON داده‌ای تولید کن و JavaScript خام یا eval ننویس. شکل‌های مسیرمحور باید شبیه خود شیء باشند، نه صرفاً خطوط تزئینی. هیچ نماد موضوعی را از روی حدس یا تطبیق کلمه‌ای انتخاب نکن. از wave، polygon، hexagon و star فقط برای تکمیل ترکیب‌بندی استفاده کن، نه جایگزین تصویرک معنایی. از مستطیل بزرگ و مات پشت متن، دایره/بیضی تزئینیِ بی‌ارتباط، چند خط و نقطهٔ تکراری یا قاب‌های کلیشه‌ای پرهیز کن. graphicElements را با x,y,width,height درصدی، رنگ‌های هماهنگ، opacity و motion هدفمند طراحی کن؛ عناصر نباید متن را بپوشانند یا از کادر خارج شوند. enumها و محدودیت‌های رندر را تغییر نده. هیچ توضیحی بیرون JSON ننویس. JSON قبلی برای اصلاح: "+String(reply||"").slice(0,14000);
        if(window.navaVideoNaviRequest({message:repairPrompt,videoPlan:true,images:naviVisionImages}))return;
      }
      smartAutoBuild=false;
      if(applied){
        if(naviGraphicTestMode){
          naviGraphicTestMode=false;
          const doneStatus="طرح گرافیکی NAVI اعمال شد؛ "+storyCards().length+" صحنه آماده است. در حال بارگذاری تصویرک‌ها و نمایش پیش‌نمایش؛ هنوز هیچ ویدئویی ساخته نمی‌شود.";
          resultStatusNavi(doneStatus);if(event.detail)event.detail.status=doneStatus;
          setTimeout(()=>{preview().catch(error=>{console.warn("NAVA NAVI graphic test preview:",error);resultStatusNavi("طرح ساخته شد، اما پیش‌نمایش گرافیکی کامل نشد: "+(error?.message||"خطای ناشناخته"));});},180);
        }else{
          const doneStatus="طرح اختصاصی ناوی با موفقیت اعمال شد؛ "+storyCards().length+" صحنه آماده است و ساخت ویدئو آغاز می‌شود.";
          resultStatusNavi(doneStatus);if(event.detail)event.detail.status=doneStatus;
          naviAutoRenderPending=true;
          setTimeout(()=>{if(!renderBtn.disabled)renderBtn.click();else{naviAutoRenderPending=false;say("طرح ناوی اعمال شد، اما دکمه ساخت هنوز مشغول است.");}},250);
        }
      }else{
        naviGraphicTestMode=false;
        naviAutoRenderPending=false;
        const failedStatus=applyError
          ?"اعمال طرح ناوی با خطای اجرایی متوقف شد: "+applyError
          :"ناوی پس از دو بار بازبینی هم طرح معتبر تولید نکرد؛ هیچ تنظیمی حدسی اعمال نشد. بریف را دوباره ارسال کن.";
        const validationDetail=String($("navaVideoNaviResult")?.textContent||"").trim();
        const surfacedFailure=validationDetail&&validationDetail!==retryStatus?validationDetail:failedStatus;
        resultStatusNavi(surfacedFailure);if(event.detail)event.detail.status=surfacedFailure;
      }
      smartAutoBuildMode=null;
      naviPlanRetryCount=0;
    }else if(event.detail){
      event.detail.status=applied?"طرح اختصاصی ناوی با موفقیت اعمال شد.":applyError?"اعمال طرح با خطا متوقف شد: "+applyError:"طرح ناوی قابل اعمال نبود؛ جزئیات در پنل ساخت ویدئو نمایش داده شد.";
    }
  });
  manualMotionInput?.addEventListener("change",()=>{if(setupMode()==="manual")storyCards().forEach(card=>card.querySelectorAll("[data-layer-motion]").forEach(el=>{el.value=manualMotionInput.value==="slide-right"?"from-right":manualMotionInput.value==="slide-left"?"from-left":manualMotionInput.value==="rise"?"from-bottom":manualMotionInput.value;}));drawFrame(0);});
  fontInput?.addEventListener("change",()=>activateFont(fontInput.value));

  const storyCards=()=>storyList?Array.from(storyList.querySelectorAll("[data-story-scene]")):[];
  const transitionOptions=[["cut","بدون انتقال"],["fade","محو سینمایی"],["slide-left","ورود از راست"],["slide-right","ورود از چپ"],["zoom","زوم سینمایی"],["page-turn","ورق‌زدن صفحه"]];
  function ensureDepthMotionOption(card){
    const select=card?.querySelector("[data-photo-motion]");if(!select||select.querySelector('option[value="depth-parallax"]'))return;
    const option=document.createElement("option");option.value="depth-parallax";option.textContent="حرکت عمقی سه‌بعدی (AI)";select.append(option);
  }
  function ensureSceneTransitionControl(card){
    const fields=card?.querySelector(".nava-video-story-fields");if(!fields||fields.querySelector("[data-scene-transition]"))return;
    const label=document.createElement("label");label.textContent="انتقال از صحنه قبل";
    const select=document.createElement("select");select.setAttribute("data-scene-transition","");
    transitionOptions.forEach(([value,title])=>{const option=document.createElement("option");option.value=value;option.textContent=title;select.append(option);});
    select.value="cut";label.append(select);fields.append(label);
  }
  function ensureLayerColorMode(layer){
    if(!layer||layer.querySelector("[data-layer-color-mode]"))return;
    const colorLabel=layer.querySelector("[data-layer-color]")?.closest("label");if(!colorLabel)return;
    const label=document.createElement("label");label.textContent="انتخاب رنگ متن";
    const select=document.createElement("select");select.setAttribute("data-layer-color-mode","");
    [["auto","هوشمند بر اساس عکس و خوانایی"],["manual","رنگ دلخواه من"]].forEach(([value,title])=>{const option=document.createElement("option");option.value=value;option.textContent=title;select.append(option);});
    select.value="auto";label.append(select);colorLabel.before(label);
  }
  storyCards().forEach(card=>{ensureSceneTransitionControl(card);ensureDepthMotionOption(card);card.querySelectorAll("[data-story-layer]").forEach(ensureLayerColorMode);});
  const imageVisualCache=new WeakMap();
  const imageCompositionFocusCache=new WeakMap();
  function imageCompositionFocus(img){
    if(!img?.complete||!img.naturalWidth||!img.naturalHeight)return {x:.5,y:.5};
    if(imageCompositionFocusCache.has(img))return imageCompositionFocusCache.get(img);
    let focus={x:.5,y:.5};
    try{
      const size=32,sample=document.createElement("canvas");sample.width=size;sample.height=size;
      const sampleCtx=sample.getContext("2d",{willReadFrequently:true});
      sampleCtx.drawImage(img,0,0,size,size);
      const pixels=sampleCtx.getImageData(0,0,size,size).data,gray=new Float32Array(size*size),sat=new Float32Array(size*size);
      for(let i=0,p=0;i<pixels.length;i+=4,p++){
        const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
        gray[p]=(.2126*r+.7152*g+.0722*b)/255;
        sat[p]=(Math.max(r,g,b)-Math.min(r,g,b))/255;
      }
      let total=0,weightedX=0,weightedY=0;
      for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){
        const p=y*size+x;
        const edge=Math.abs(gray[p+1]-gray[p-1])+Math.abs(gray[p+size]-gray[p-size]);
        const weight=edge*.78+sat[p]*.22;
        total+=weight;weightedX+=x*weight;weightedY+=y*weight;
      }
      if(total>0)focus={x:Math.max(.12,Math.min(.88,weightedX/total/(size-1))),y:Math.max(.12,Math.min(.88,weightedY/total/(size-1)))};
    }catch(_){}
    imageCompositionFocusCache.set(img,focus);return focus;
  }
  function ensureNaviImageAnalysisPanel(){
    let panel=$("navaVideoImageAnalysis");if(panel)return panel;
    const label=$("navaVideoNaviPhotosLabel");const media=label?.closest(".nava-video-navi-media");if(!media)return null;
    panel=document.createElement("section");panel.id="navaVideoImageAnalysis";panel.className="nava-video-image-analysis";panel.hidden=true;panel.setAttribute("aria-live","polite");media.after(panel);return panel;
  }
  function renderNaviImageAnalysis(index,total,scene,analysis){
    const panel=ensureNaviImageAnalysisPanel();if(!panel)return;if(index===0)panel.replaceChildren();
    const card=document.createElement("article");card.className="nava-video-analysis-card";
    const heading=document.createElement("strong");heading.textContent=(index+1)+". "+scene.file.name;card.append(heading);
    const report=document.createElement("p");report.textContent=analysis.report;card.append(report);
    const paletteLine=analysis.report.match(/پالت تقریبی:\s*([^\n]+)/);
    if(paletteLine){const palette=document.createElement("div");palette.className="nava-video-image-palette";palette.setAttribute("aria-label","پالت رنگ تصویر");paletteLine[1].split(/[،,]/).map(v=>v.trim()).filter(v=>/^#[0-9a-f]{6}$/i.test(v)).slice(0,3).forEach(hex=>{const swatch=document.createElement("span");swatch.className="nava-video-palette-swatch";swatch.style.backgroundColor=hex;swatch.title=hex;swatch.textContent=hex.toUpperCase();palette.append(swatch);});card.append(palette);}
    const progressText=document.createElement("small");progressText.textContent="تحلیل "+(index+1)+" از "+total+" کامل شد";card.append(progressText);panel.append(card);panel.hidden=false;
  }
  async function analyzeNaviVideoImages(items){
    const run=++naviAnalysisRun;naviVideoAnalysisReady=false;naviVisionImages=[];const panel=ensureNaviImageAnalysisPanel();
    if(panel){panel.hidden=false;panel.textContent="در حال تحلیل جداگانه عکس‌ها روی همین دستگاه…";}
    if(!items.length){naviVideoAnalysisReady=true;if(panel)panel.hidden=true;return;}
    if(items.length>6)throw new Error("برای ساخت با ناوی حداکثر ۶ عکس انتخاب کن تا همه عکس‌ها تحلیل شوند.");
    const engine=window.NaviLocalImageAnalysis;if(!engine?.analyze)throw new Error("موتور تحلیل محلی تصویر در دسترس نیست.");
    for(let i=0;i<items.length;i++){const scene=items[i];try{const analysis=await engine.analyze(scene.file);if(run!==naviAnalysisRun)return;if(!analysis||typeof analysis.report!=="string"||!analysis.visionImage?.data)throw new Error("نسخه فشرده تصویر برای تحلیل معنایی آماده نشد.");scene.analysis=analysis;naviVisionImages.push(analysis.visionImage);renderNaviImageAnalysis(i,items.length,scene,analysis);const label=$("navaVideoNaviPhotosLabel");if(label)label.textContent=items.length+" تصویر/گیف انتخاب شد · تحلیل "+(i+1)+"/"+items.length;}catch(error){if(run!==naviAnalysisRun)return;throw new Error("تحلیل عکس «"+(scene.file?.name||("شماره "+(i+1)))+"» ناموفق بود: "+(error?.message||"خطای نامشخص"));}}
    naviVideoAnalysisReady=true;const label=$("navaVideoNaviPhotosLabel");if(label)label.textContent=items.length+" تصویر/گیف انتخاب شد · همه تحلیل شدند";
    if(panel){const note=document.createElement("p");note.className="nava-video-analysis-complete";note.textContent="تحلیل محلی و پالت رنگ همه عکس‌ها آماده است؛ تصاویر فشرده برای تحلیل معنایی گروهی به NAVI فرستاده می‌شوند.";panel.append(note);}
  }
  function imageVisualSummary(scene){
    const img=scene?.image;if(!img?.complete||!img.naturalWidth)return "اطلاعات بصری در دسترس نیست";
    if(imageVisualCache.has(img))return imageVisualCache.get(img);
    let summary="تصویر";
    try{
      // A tiny local-only sample estimates visual focus and quiet text areas.
      // 40x40 keeps the analysis cheap even on entry-level phones.
      const size=40,sample=document.createElement("canvas");sample.width=size;sample.height=size;
      const sampleCtx=sample.getContext("2d",{willReadFrequently:true});
      sampleCtx.drawImage(img,0,0,size,size);
      const pixels=sampleCtx.getImageData(0,0,size,size).data,gray=new Float32Array(size*size),sat=new Float32Array(size*size);
      let r=0,g=0,b=0,count=0,brightness=0,brightnessSq=0;
      for(let p=0,i=0;i<pixels.length;i+=4,p++){
        if(pixels[i+3]<32)continue;
        const pr=pixels[i],pg=pixels[i+1],pb=pixels[i+2],lum=(.2126*pr+.7152*pg+.0722*pb)/255;
        gray[p]=lum;sat[p]=(Math.max(pr,pg,pb)-Math.min(pr,pg,pb))/255;
        r+=pr;g+=pg;b+=pb;brightness+=lum;brightnessSq+=lum*lum;count++;
      }
      let total=0,focusX=0,focusY=0,topScore=0,bottomScore=0;
      for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){
        const p=y*size+x,edge=Math.abs(gray[p+1]-gray[p-1])+Math.abs(gray[p+size]-gray[p-size]);
        const weight=edge*.72+sat[p]*.22+Math.abs(gray[p]-.5)*.06;
        total+=weight;focusX+=x*weight;focusY+=y*weight;
        if(y<size*.3)topScore+=weight;
        if(y>=size*.7)bottomScore+=weight;
      }
      if(count){
        r=Math.round(r/count);g=Math.round(g/count);b=Math.round(b/count);
        const hex="#"+[r,g,b].map(v=>v.toString(16).padStart(2,"0")).join("");
        const bright=brightness/count,variance=Math.max(0,brightnessSq/count-bright*bright);
        const max=Math.max(r,g,b),min=Math.min(r,g,b);
        const tone=max-min<22?"خنثی":r>g*1.12&&r>b*1.08?"گرم":b>r*1.08?"سرد":"ترکیبی";
        const fx=total?focusX/total/(size-1):.5,fy=total?focusY/total/(size-1):.5;
        const horizontal=fx<.38?"چپ":fx>.62?"راست":"مرکز",vertical=fy<.38?"بالا":fy>.62?"پایین":"میانه";
        const topMean=topScore/(size*size*.3),bottomMean=bottomScore/(size*size*.3),globalMean=total/(size*size);
        const quietThreshold=globalMean*.78;
        const safeZone=topMean<quietThreshold&&topMean<=bottomMean?"بالا":bottomMean<quietThreshold?"پایین":"فضای خلوت قطعی ندارد";
        const detail=globalMean<.045?"کم":globalMean>.105?"زیاد":"متوسط";
        const contrast=variance<.035?"کم":variance>.095?"زیاد":"متوسط";
        summary="نسبت "+(img.naturalWidth/img.naturalHeight).toFixed(2)+
          "، رنگ میانگین "+hex+"، "+(bright>.58?"روشن":bright<.34?"تیره":"میانه")+"، طیف "+tone+
          "؛ کانون بصری تقریبی "+horizontal+"-"+vertical+
          "؛ فضای مناسب متن "+safeZone+
          "؛ جزئیات لبه‌ها "+detail+"؛ کنتراست "+contrast;
      }
    }catch(_){summary="نسبت "+(img.naturalWidth/img.naturalHeight).toFixed(2)+"؛ تحلیل بصری محدود بود";}
    imageVisualCache.set(img,summary);return summary;
  }
  let nextPhotoId=1;
  const photoId=scene=>scene.id||(scene.id="photo-"+(nextPhotoId++));
  const refreshScenePhotoOptions=()=>storyCards().forEach(card=>{const gallery=card.querySelector("[data-story-image-gallery]");if(!gallery)return;const selected=new Set((gallery.dataset.selectedIds||"").split(",").filter(Boolean));gallery.innerHTML="";scenes.forEach((scene,i)=>{const id=photoId(scene),tile=document.createElement("button");tile.type="button";tile.className="nava-video-photo-tile";tile.disabled=gallery.closest("[data-story-scene]")?.querySelector("[data-scene-content-mode]")?.value==="text";tile.dataset.photoId=id;tile.setAttribute("aria-pressed",String(selected.has(id)));const img=document.createElement("img");img.src=scene.url;img.alt="";const name=document.createElement("span");name.textContent=(i+1)+". "+scene.file.name;const mark=document.createElement("b");mark.textContent=selected.has(id)?"✓":"+";tile.append(img,name,mark);gallery.append(tile);});gallery.dataset.selectedIds=Array.from(selected).filter(id=>scenes.some(scene=>photoId(scene)===id)).join(",");});
  const storyData=()=>storyCards().map(card=>({cardRef:card,directCanvasCaption:card.dataset.naviDirectCaption==="true",transition:card.querySelector("[data-scene-transition]")?.value||"cut",imageSound:card.dataset.naviImageSound||"none",imageSoundDelay:Number(card.dataset.naviImageSoundDelay)||0,imageSoundReason:card.dataset.naviImageSoundReason||"",contentMode:card.querySelector("[data-scene-content-mode]")?.value||"mixed",photoBlur:Number(card.querySelector("[data-scene-photo-blur]")?.value)||0,layers:(card.querySelector("[data-scene-content-mode]")?.value==="image"?[]:Array.from(card.querySelectorAll("[data-story-layer]"))).map(layer=>({text:layer.querySelector("[data-layer-text]").value.trim(),position:layer.querySelector("[data-layer-position]").value,offset:Number(layer.querySelector("[data-layer-offset]")?.value)||0,align:layer.querySelector("[data-layer-align]").value,motion:layer.querySelector("[data-layer-motion]").value,reveal:layer.querySelector("[data-layer-reveal]")?.value||"none",sound:layer.querySelector("[data-layer-sound]")?.value||"none",font:layer.querySelector("[data-layer-font]")?.value||"auto",size:Number(layer.querySelector("[data-layer-size]").value)||42,delay:Number(layer.querySelector("[data-layer-delay]")?.value)||0,exit:layer.querySelector("[data-layer-exit]")?.value||"stay",underline:!!layer.querySelector("[data-layer-underline]")?.checked,underlineAlign:layer.querySelector("[data-layer-underline-align]")?.value||"match",underlineColor:layer.querySelector("[data-layer-underline-color]")?.value||"#ffffff",underlineThickness:Number(layer.querySelector("[data-layer-underline-thickness]")?.value)||4,underlineWidth:Number(layer.querySelector("[data-layer-underline-width]")?.value)||0.7,style:layer.querySelector("[data-layer-style]")?.value||"normal",orientation:layer.querySelector("[data-layer-orientation]")?.value||"horizontal",reveal:layer.querySelector("[data-layer-reveal]")?.value||"none",sound:layer.querySelector("[data-layer-sound]")?.value||"none",colorMode:layer.querySelector("[data-layer-color-mode]")?.value||"auto",color:layer.querySelector("[data-layer-color]")?.value||"#ffffff",})).filter(layer=>layer.text),duration:Number(card.querySelector("[data-story-duration]").value)||4,imageIds:(card.querySelector("[data-scene-content-mode]")?.value==="text"?[]:(card.querySelector("[data-story-image-gallery]")?.dataset.selectedIds||"").split(",").filter(Boolean)),layout:card.querySelector("[data-story-layout]")?.value||"single",autoLayoutSeed:(card.dataset.autoLayoutSeed||(card.dataset.autoLayoutSeed=Math.random().toString(36).slice(2))),photoScale:Number(card.querySelector("[data-photo-scale]")?.value)||1,photoY:Number(card.querySelector("[data-photo-y]")?.value)||.28,photoSpread:Number(card.querySelector("[data-photo-spread]")?.value)||1,photoMotion:card.querySelector("[data-photo-motion]")?.value||"",background:card.querySelector("[data-scene-background]")?.value||"default",backgroundColor:card.querySelector("[data-scene-background-color]")?.value||"#18243b",artDirection:card.dataset.naviArtDirection||"none",photoTreatment:card.dataset.naviPhotoTreatment||"natural",accentColor:card.dataset.naviAccentColor||"#e5bd62",graphicElements:JSON.parse(card.dataset.naviGraphicElements||"[]"),frame:!!card.querySelector("[data-scene-frame]")?.checked,frameShape:card.querySelector("[data-scene-frame-shape]")?.value||"landscape",frameTitle:card.querySelector("[data-scene-frame-title]")?.value||"",imageIndex:-1})).filter(s=>s.layers.length||s.imageIds.length||s.graphicElements.length||s.frame||s.background!=="default"||s.imageIndex>=0);
  const layerMarkup=(index=1)=>'<div class="nava-video-text-layer" data-story-layer><div class="nava-video-layer-head"><strong>لایه متن '+index+'</strong><button type="button" data-remove-layer>حذف لایه</button></div><label>متن<textarea data-layer-text rows="2" maxlength="420" placeholder="متن این لایه را بنویس..."></textarea></label><details class="nava-video-layer-settings"><summary>تنظیمات بیشتر</summary><div class="nava-video-layer-fields"><label>جای متن<select data-layer-position><option value="top">بالای تصویر</option><option value="center">وسط تصویر</option><option value="bottom" selected>پایین تصویر</option></select></label><label>فاصله عمودی<select data-layer-offset><option value="-30">خیلی بالاتر</option><option value="-20">بالاتر</option><option value="-10">کمی بالاتر</option><option value="0" selected>بدون جابه‌جایی</option><option value="10">کمی پایین‌تر</option><option value="20">پایین‌تر</option><option value="30">خیلی پایین‌تر</option></select></label><label>تراز<select data-layer-align><option value="right" selected>راست‌چین</option><option value="center">وسط‌چین</option><option value="left">چپ‌چین</option></select></label><label>ورود متن<select data-layer-motion><option value="auto" selected>هوشمند و متنوع بین صحنه‌ها</option><option value="from-right">از بیرون کادر راست</option><option value="from-left">از بیرون کادر چپ</option><option value="from-top">از بیرون کادر بالا</option><option value="from-bottom">از بیرون کادر پایین</option><option value="fade">محو و ظاهر شدن</option><option value="none">ثابت</option></select></label><label>روش نمایش متن<select data-layer-reveal><option value="none" selected>نمایش یک‌باره</option><option value="word">کلمه‌به‌کلمه</option><option value="char">حرف‌به‌حرف</option></select></label><label>افکت صوتی متن<select data-layer-sound><option value="none" selected>بدون افکت</option><option value="type">صدای تایپ</option><option value="impact">ضربه سینمایی</option><option value="whoosh">عبور نرم</option><option value="sparkle">درخشش</option><option value="pop">پاپ نرم</option><option value="chime">زنگ ملایم</option><option value="click">کلیک ظریف</option><option value="shutter">شاتر دوربین</option><option value="rustle">خش‌خش کاغذ</option></select></label><label>تأخیر شروع<select data-layer-delay><option value="0">بدون تأخیر</option><option value="0.5">نیم ثانیه</option><option value="1">۱ ثانیه</option><option value="1.5">۱٫۵ ثانیه</option><option value="2">۲ ثانیه</option><option value="2.5">۲٫۵ ثانیه</option><option value="3">۳ ثانیه</option><option value="4">۴ ثانیه</option><option value="5">۵ ثانیه</option><option value="6">۶ ثانیه</option></select></label><label>خروج هنگام ورود متن بعدی<select data-layer-exit><option value="stay" selected>باقی بماند</option><option value="fade">محو شود</option><option value="right">حرکت به بیرون راست</option><option value="left">حرکت به بیرون چپ</option><option value="top">حرکت به بیرون بالا</option><option value="bottom">حرکت به بیرون پایین</option></select></label><label>فونت نوشته<select data-layer-font><option value="auto" selected>انتخاب هوشمند NAVI</option><option value="Vazirmatn">وزیرمتن — خوانا</option><option value="Noto Naskh Arabic">نسخ — کلاسیک</option><option value="Gulzar">گلزار — هنری</option><option value="Noto Nastaliq Urdu">نستعلیق اردو — شاعرانه</option><option value="Lalezar">لاله‌زار — تیتر نمایشی</option><option value="Tahoma, sans-serif">تاهوما — ساده</option></select></label><label>اندازه نوشته<select data-layer-size><option value="30">کوچک</option><option value="42" selected>متوسط</option><option value="56">بزرگ</option><option value="68">خیلی بزرگ</option></select></label><label>حالت نوشته<select data-layer-style><option value="normal">معمولی</option><option value="italic">اریب</option></select></label><label>جهت نوشته<select data-layer-orientation><option value="horizontal">افقی</option><option value="vertical">عمودی</option></select></label><label>انتخاب رنگ متن<select data-layer-color-mode><option value="auto" selected>هوشمند بر اساس عکس و خوانایی</option><option value="manual">رنگ دلخواه من</option></select></label><label>رنگ فونت<input type="color" data-layer-color value="#ffffff"></label><div class="nava-video-underline-tools"><label class="nava-video-underline-toggle"><input type="checkbox" data-layer-underline> کشیدن خط زیر این متن</label><label>رنگ خط<select data-layer-underline-color><option value="#ffffff">سفید</option><option value="nava-gradient">ترکیبی نوا (طلایی، فیروزه‌ای، آبی)</option><option value="#e5bd62">طلایی</option><option value="#69c7bd">فیروزه‌ای</option><option value="#7da8ff">آبی</option><option value="#ff8d8d">قرمز ملایم</option></select></label><label>ضخامت خط<select data-layer-underline-thickness><option value="2">نازک</option><option value="4" selected>معمولی</option><option value="7">ضخیم</option></select></label><label>طول خط<select data-layer-underline-width><option value="0.4">کوتاه</option><option value="0.7" selected>متوسط</option><option value="1">به‌اندازه متن</option></select></label><label>تراز خط زیر<select data-layer-underline-align><option value="match" selected>هم‌تراز با متن</option><option value="right">راست‌چین</option><option value="center">وسط‌چین</option><option value="left">چپ‌چین</option></select></label></div></div></details></div>';
  // Bring the original first layer into the same compact settings layout as newly added layers.
  storyCards().forEach(layer=>{if(layer.querySelector(".nava-video-layer-settings"))return;const fields=layer.querySelector(".nava-video-layer-fields");if(!fields)return;const details=document.createElement("details");details.className="nava-video-layer-settings";const summary=document.createElement("summary");summary.textContent="تنظیمات بیشتر";details.append(summary);layer.insertBefore(details,fields);details.append(fields);const position=fields.querySelector("[data-layer-position]")?.closest("label");if(position){const label=document.createElement("label");label.textContent="فاصله عمودی";const select=document.createElement("select");select.setAttribute("data-layer-offset","");[["-30","خیلی بالاتر"],["-20","بالاتر"],["-10","کمی بالاتر"],["0","بدون جابه‌جایی"],["10","کمی پایین‌تر"],["20","پایین‌تر"],["30","خیلی پایین‌تر"]].forEach(([value,text])=>{const option=document.createElement("option");option.value=value;option.textContent=text;if(value==="0")option.selected=true;select.append(option);});label.append(select);position.after(label);}});
  storyCards().forEach(layer=>{const fields=layer.querySelector(".nava-video-layer-fields");let select=layer.querySelector("[data-layer-font]");if(select){select.innerHTML='<option value="auto">انتخاب هوشمند NAVI</option><option value="Vazirmatn">وزیرمتن — خوانا</option><option value="Noto Naskh Arabic">نسخ — کلاسیک</option><option value="Gulzar">گلزار — هنری</option><option value="Noto Nastaliq Urdu">نستعلیق اردو — شاعرانه</option><option value="Lalezar">لاله‌زار — تیتر نمایشی</option><option value="Tahoma, sans-serif">تاهوما — ساده</option>';select.value="auto";return;}if(!fields)return;const label=document.createElement("label");label.textContent="فونت نوشته";select=document.createElement("select");select.setAttribute("data-layer-font","");select.innerHTML='<option value="auto">انتخاب هوشمند NAVI</option><option value="Vazirmatn">وزیرمتن — خوانا</option><option value="Noto Naskh Arabic">نسخ — کلاسیک</option><option value="Gulzar">گلزار — هنری</option><option value="Noto Nastaliq Urdu">نستعلیق اردو — شاعرانه</option><option value="Lalezar">لاله‌زار — تیتر نمایشی</option><option value="Tahoma, sans-serif">تاهوما — ساده</option>';select.value="auto";label.append(select);const size=fields.querySelector("[data-layer-size]")?.closest("label");if(size)size.before(label);else fields.append(label);});
  const storyTotal=()=>storyData().reduce((sum,s)=>sum+s.duration,0);
  const totalDuration=()=>storyTotal()||Number(durationInput?.value)||8;
  const say=m=>{status.textContent=m;};
  async function prepareDepthMotion(story){
    const requested=(Array.isArray(story)?story:[]).filter(scene=>scene.photoMotion==="depth-parallax");
    if(!requested.length)return;
    if(isLowPowerDevice()){
      say("برای روان ماندن گوشی، تحلیل سنگین عمق اجرا نشد؛ حرکت سینمایی سبک جایگزین می‌شود.");
      return;
    }
    // Prepare each distinct photo NAVI assigned to depth motion; keep work sequential on mobile.
    const targetIds=[...new Set(requested.flatMap(scene=>Array.isArray(scene.imageIds)?scene.imageIds:[]))].slice(0,4);
    const targets=targetIds.map(id=>scenes.find(scene=>photoId(scene)===id)).filter(Boolean);
    if(!targets.length){say("ناوی حرکت عمقی را انتخاب کرده، اما برای آن صحنه عکسی تعیین نشده است؛ طرح ناوی را بررسی کن.");return;}
    try{
      say("در حال آماده‌سازی حرکت عمقی برای "+targets.length+" عکس؛ تحلیل روی همین دستگاه انجام می‌شود…");
      if(!depthMotionModulePromise)depthMotionModulePromise=import("./video-engine/depth-parallax.js");
      depthMotionModule=await depthMotionModulePromise;
      if(!depthMotionModule.canRenderDepthParallax())throw new Error("WebGL برای رندر عمقی در این مرورگر در دسترس نیست.");
      for(let i=0;i<targets.length;i++){
        const source=targets[i];
        if(!source.depthMap){say("در حال تحلیل عمق عکس "+(i+1)+" از "+targets.length+"…");source.depthMap=await depthMotionModule.estimateDepth(source.image);}
        if(!depthMotionModule.renderDepthParallax(source.image,source.depthMap,0))throw new Error("رندر عمقی عکس آماده نشد.");
      }
      say("حرکت عمقی برای "+targets.length+" عکس آماده شد؛ پیش‌نمایش و خروجی از همین نقشه‌های عمق استفاده می‌کنند.");
      if(new Set(requested.flatMap(scene=>scene.imageIds||[])).size>4)say("حرکت عمقی برای ۴ عکس اول آماده شد؛ برای حفظ روانی گوشی، عکس‌های اضافه با حرکت سینمایی جایگزین می‌شوند.");
    }catch(error){
      console.warn("NAVA depth motion fallback:",error);depthMotionModule=null;depthMotionModulePromise=null;
      say("حرکت عمقی در این دستگاه آماده نشد ("+(error?.message||"خطای ناشناخته")+"). طرح ناوی حفظ شد و فقط در این اجرا زوم سینمایی جایگزین می‌شود.");
    }
  }
  function dimensions(){
    const landscape=formatInput.value==="landscape";
    if(previewing&&!recording){
      if(isLowPowerDevice())return landscape?[640,360]:[360,640];
      return landscape?[960,540]:[540,960];
    }
    // NAVI scenes include image treatments, art direction and layered typography.
    // Keep its final export at a predictable 540p profile on phones to avoid
    // dropping capture frames; preview resolution remains unchanged above.
    if(activeBuildMode()==="navi")return landscape?[960,540]:[540,960];
    if(isLowPowerDevice())return landscape?[960,540]:[540,960];
    return landscape?[1280,720]:[720,1280];
  }
  function resize(){const [w,h]=dimensions();canvas.width=w;canvas.height=h;const wrap=root.querySelector(".nava-video-canvas-wrap");if(wrap)wrap.style.aspectRatio=w+" / "+h;}
  function closeNaviMotionFrames(frames){for(const frame of Array.isArray(frames)?frames:[]){try{frame.close?.();}catch(_){}}}
  function disposeNaviAsset(asset){closeNaviMotionFrames(asset?.directMotionFrames);if(asset)asset.directMotionFrames=null;if(asset?.url)URL.revokeObjectURL(asset.url);}
  function renderSceneList(){
    if(!scenes.length){sceneList.textContent="هنوز عکسی انتخاب نشده است.";return;}
    sceneList.innerHTML="";
    scenes.forEach((scene,i)=>{const row=document.createElement("div");row.className="nava-video-scene";
      const thumb=document.createElement("img");thumb.src=scene.url;thumb.alt="تصویر "+(i+1);
      const name=document.createElement("span");name.textContent=(i+1)+". "+scene.file.name;
      const up=document.createElement("button");up.type="button";up.textContent="↑";up.disabled=i===0;up.setAttribute("aria-label","انتقال به بالا");up.addEventListener("click",()=>moveScene(i,-1));
      const down=document.createElement("button");down.type="button";down.textContent="↓";down.disabled=i===scenes.length-1;down.setAttribute("aria-label","انتقال به پایین");down.addEventListener("click",()=>moveScene(i,1));
      const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.setAttribute("aria-label","حذف تصویر");remove.addEventListener("click",()=>{disposeNaviAsset(scene);scenes.splice(i,1);renderSceneList();refreshScenePhotoOptions();updateReady();drawFrame(0);});
      row.append(thumb,name,up,down,remove);sceneList.append(row);
    });
  }
  function moveScene(i,delta){const j=i+delta;if(j<0||j>=scenes.length)return;[scenes[i],scenes[j]]=[scenes[j],scenes[i]];renderSceneList();refreshScenePhotoOptions();drawFrame(0);}
  function chooseAutoPhotoLayout(images,seed){
    const count=images.length;
    if(!count)return "single";
    // A per-scene seed keeps the chosen composition stable during preview and recording,
    // while new scenes/builds can naturally receive a different arrangement.
    let hash=2166136261;
    for(const ch of String(seed||"nava")){hash^=ch.charCodeAt(0);hash=Math.imul(hash,16777619);}
    const ratios=images.map(img=>(img.naturalWidth||1)/(img.naturalHeight||1));
    const average=ratios.reduce((sum,value)=>sum+value,0)/ratios.length;
    let choices;
    if(count===1){
      // Preserve full-bleed for wide images more often; portrait/square photos
      // are more likely to benefit from a floating framed composition.
      choices=average>1.28?["single","single","polaroid"]:average<0.82?["polaroid","single","polaroid"]:["single","polaroid","single"];
    }else if(count===2){
      choices=["hero-stack","polaroid","free"];
    }else if(count===3){
      choices=["diagonal","stagger","hero-stack","polaroid","free"];
    }else{
      choices=["grid","stagger","hero-stack","polaroid","free"];
    }
    return choices[(hash>>>0)%choices.length];
  }
  const imageLuminanceCache=new WeakMap();
  function imageLuminance(img){
    if(!img?.naturalWidth)return .5;if(imageLuminanceCache.has(img))return imageLuminanceCache.get(img);
    let value=.5;try{const sample=document.createElement("canvas");sample.width=18;sample.height=18;const c=sample.getContext("2d",{willReadFrequently:true});c.drawImage(img,0,0,18,18);const data=c.getImageData(0,0,18,18).data;let sum=0,n=0;for(let i=0;i<data.length;i+=4){if(data[i+3]<32)continue;sum+=(.2126*data[i]+.7152*data[i+1]+.0722*data[i+2])/255;n++;}if(n)value=sum/n;}catch(_){}imageLuminanceCache.set(img,value);return value;
  }
  const hexLuminance=hex=>{const value=String(hex||"#ffffff").replace("#","");if(!/^[0-9a-f]{6}$/i.test(value))return 1;const rgb=[0,2,4].map(i=>parseInt(value.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];};
  const contrastRatio=(a,b)=>{const x=hexLuminance(a),y=hexLuminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
  function resolveLayerTextColor(layer,images,background){
    // Whole-image luminance cannot safely predict the brightness under a text line.
    // Automatic mode therefore uses a light foreground; manual mode remains untouched.
    return layer.colorMode==="auto"?"#fff4dc":(layer.color||"#ffffff");
  }
  let transitionCurrentCanvas=null,transitionPreviousCanvas=null;
  function transitionBuffers(w,h){
    if(!transitionCurrentCanvas){transitionCurrentCanvas=document.createElement("canvas");transitionPreviousCanvas=document.createElement("canvas");}
    for(const buffer of [transitionCurrentCanvas,transitionPreviousCanvas])if(buffer.width!==w||buffer.height!==h){buffer.width=w;buffer.height=h;}
  }
  function drawNaviArtDirection(style,accent,sceneIndex,elapsed,duration){
    const w=canvas.width,h=canvas.height;
    const color=/^#[0-9a-f]{6}$/i.test(String(accent||""))?accent:"#e5bd62";
    const pulse=Math.max(0,Math.min(1,(Number(elapsed)||0)/Math.max(1,Number(duration)||1)));
    ctx.save();ctx.lineCap="round";ctx.lineJoin="round";
    const line=(x1,y1,x2,y2,width=2,alpha=.7)=>{ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=Math.max(1,width);ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
    const rect=(x,y,w,h,fill,alpha=1)=>{ctx.globalAlpha=alpha;ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);};
    if(style==="cinematic"){
      const bar=Math.max(12,h*.055);rect(0,0,w,bar,"#05070c",.82);rect(0,h-bar,w,bar,"#05070c",.82);
      const edge=ctx.createLinearGradient(0,0,w,0);edge.addColorStop(0,"rgba(0,0,0,.3)");edge.addColorStop(.5,"rgba(0,0,0,0)");edge.addColorStop(1,"rgba(0,0,0,.3)");rect(0,bar,w,h-2*bar,edge,.7);
      line(w*.075,h*.13,w*.22,h*.13,3,.9);
    }else if(style==="editorial"){
      rect(w*.76,0,w*.24,h,"rgba(5,12,24,.34)",1);rect(w*.735,h*.12,w*.006,h*.76,color,.9);
      line(w*.08,h*.12,w*.28,h*.12,2,.7);line(w*.08,h*.88,w*.34,h*.88,2,.55);rect(w*.08,h*.12,w*.018,h*.018,color,.85);
    }else if(style==="poster"){
      const band=ctx.createLinearGradient(0,h*.58,0,h);band.addColorStop(0,"rgba(3,8,18,0)");band.addColorStop(.38,"rgba(3,8,18,.42)");band.addColorStop(1,"rgba(3,8,18,.82)");rect(0,h*.58,w,h*.42,band,1);
      rect(w*.075,h*.68,w*.018,h*.19,color,.95);rect(w*.075,h*.68,w*.24,h*.008,"rgba(255,255,255,.8)",.72);
      ctx.globalAlpha=.16;ctx.fillStyle=color;ctx.beginPath();ctx.arc(w*.83,h*.2,w*(.12+.018*Math.sin(pulse*Math.PI)),0,Math.PI*2);ctx.fill();
    }else if(style==="luxury"){
      const inset=w*.065;ctx.globalAlpha=.72;ctx.strokeStyle=color;ctx.lineWidth=Math.max(1,w*.0017);ctx.strokeRect(inset,h*.055,w-2*inset,h*.89);
      const len=w*.075;[[inset,h*.055,1,1],[w-inset,h*.055,-1,1],[inset,h*.945,1,-1],[w-inset,h*.945,-1,-1]].forEach(([x,y,sx,sy])=>{line(x,y,x+sx*len,y,2,.95);line(x,y,x,y+sy*len,2,.95);});line(w*.42,h*.09,w*.58,h*.09,1,.65);
    }else if(style==="tech"){
      ctx.globalAlpha=.13;ctx.strokeStyle=color;ctx.lineWidth=1;
      for(let x=w*.08;x<w*.94;x+=w*.12){ctx.beginPath();ctx.moveTo(x,h*.08);ctx.lineTo(x,h*.92);ctx.stroke();}
      for(let y=h*.12;y<h*.9;y+=h*.1){ctx.beginPath();ctx.moveTo(w*.06,y);ctx.lineTo(w*.94,y);ctx.stroke();}
      line(w*.08,h*(.18+.52*pulse),w*.92,h*(.18+.52*pulse),2,.42);
      [[w*.08,h*.12],[w*.92,h*.12],[w*.08,h*.88],[w*.92,h*.88]].forEach(([x,y])=>{ctx.globalAlpha=.85;ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,Math.max(2,w*.004),0,Math.PI*2);ctx.fill();});
    }else if(style==="organic"){
      ctx.globalAlpha=.55;ctx.strokeStyle=color;ctx.lineWidth=Math.max(2,w*.003);ctx.beginPath();ctx.moveTo(-w*.08,h*.28);ctx.bezierCurveTo(w*.18,h*.02,w*.3,h*.48,w*.54,h*.18);ctx.stroke();
      ctx.globalAlpha=.34;ctx.beginPath();ctx.arc(w*.92,h*.84,w*.2,Math.PI*1.05,Math.PI*1.82);ctx.stroke();
      ctx.globalAlpha=.13;ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(w*.08,h*.82,w*.12,h*.08,-.5,0,Math.PI*2);ctx.fill();
    }else if(style==="documentary"){
      const x=w*.055,y=h*.07,r=w*.945,b=h*.93,len=w*.055;
      [[x,y,1,1],[r,y,-1,1],[x,b,1,-1],[r,b,-1,-1]].forEach(([px,py,sx,sy])=>{line(px,py,px+sx*len,py,2,.85);line(px,py,px,py+sy*len,2,.85);});
      line(w*.08,h*.16,w*.2,h*.16,1,.55);line(w*.8,h*.84,w*.92,h*.84,1,.55);
    }else if(style==="glass"){
      const t=Number(elapsed)||0,drift=Math.sin(t*1.1+sceneIndex)*h*.008;
      const wash=ctx.createLinearGradient(0,0,w,h);wash.addColorStop(0,"rgba(255,255,255,.18)");wash.addColorStop(.48,"rgba(255,255,255,.035)");wash.addColorStop(1,"rgba(255,255,255,.16)");
      rect(0,0,w,h,wash,.8);
      const orb=(x,y,r,alpha)=>{const g=ctx.createRadialGradient(x-r*.2,y-r*.25,1,x,y,r);g.addColorStop(0,"rgba(255,255,255,"+(alpha+.16)+")");g.addColorStop(.42,color.replace("#","")?"rgba("+parseInt(color.slice(1,3),16)+","+parseInt(color.slice(3,5),16)+","+parseInt(color.slice(5,7),16)+","+alpha+")":"rgba(120,160,220,.2)");g.addColorStop(1,"rgba(255,255,255,0)");ctx.globalAlpha=1;ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();};
      orb(w*.12,h*.18,w*.22,.16);orb(w*.88,h*.78,w*.25,.13);orb(w*.83,h*.14,w*.11,.12);
      const panel=(x,y,pw,ph,rotation=0)=>{ctx.save();ctx.translate(x,y+drift);ctx.rotate(rotation);ctx.shadowColor="rgba(35,55,95,.16)";ctx.shadowBlur=w*.025;ctx.shadowOffsetY=h*.009;const r=Math.min(w*.035,ph*.08);ctx.beginPath();ctx.roundRect(-pw/2,-ph/2,pw,ph,r);const fill=ctx.createLinearGradient(-pw/2,-ph/2,pw/2,ph/2);fill.addColorStop(0,"rgba(255,255,255,.46)");fill.addColorStop(.5,"rgba(255,255,255,.18)");fill.addColorStop(1,"rgba(255,255,255,.30)");ctx.fillStyle=fill;ctx.fill();ctx.shadowColor="transparent";ctx.strokeStyle="rgba(255,255,255,.78)";ctx.lineWidth=Math.max(1,w*.002);ctx.stroke();ctx.beginPath();ctx.moveTo(-pw*.38,-ph*.34);ctx.lineTo(pw*.28,-ph*.34);ctx.strokeStyle="rgba(255,255,255,.62)";ctx.stroke();ctx.restore();};
      panel(w*.5,h*.25,w*.72,h*.16,-.018);panel(w*.22,h*.58,w*.32,h*.19,.035);panel(w*.78,h*.69,w*.30,h*.16,-.025);
      ctx.globalAlpha=.5;ctx.strokeStyle="rgba(255,255,255,.82)";ctx.lineWidth=Math.max(1,w*.002);ctx.beginPath();ctx.arc(w*.5,h*.49,w*.18,-.9,.8);ctx.stroke();
      line(w*.12,h*.86,w*.32,h*.86,2,.48);line(w*.68,h*.12,w*.88,h*.12,2,.42);
    }else if(style==="minimal"){
      rect(w*.075,h*.16,w*.009,h*.68,color,.92);line(w*.075,h*.87,w*.925,h*.87,1,.5);
      ctx.globalAlpha=.55;ctx.strokeStyle="rgba(255,255,255,.72)";ctx.lineWidth=1;ctx.strokeRect(w*.055,h*.055,w*.89,h*.89);
    }
    ctx.restore();
  }
  // Local Fluent Emoji 3D assets upgrade semantic icons; Canvas vectors remain the safe fallback.
  const naviIllustrationCache=new Map(),naviIllustrationPending=new Set();
  let naviIllustrationManifestPromise=null;
  const naviIllustrationIds={mountain:"mountain",brain:"brain",heart:"anatomical-heart","anatomical-heart":"anatomical-heart",runner:"running-shoe","person-running":"person-running",dumbbell:"muscle",muscle:"muscle",robot:"robot",smartphone:"mobile-phone","mobile-phone":"mobile-phone",phone:"mobile-phone","desktop-computer":"desktop-computer",computer:"desktop-computer",carrot:"carrot",broccoli:"broccoli",avocado:"avocado",banana:"banana",tomato:"tomato",strawberry:"strawberry",microbe:"microbe",microscope:"microscope",footprints:"footprints",dog:"dog",cat:"cat",sun:"sun",laptop:"laptop",book:"open-book",books:"books",rocket:"rocket",camera:"camera",briefcase:"briefcase","running-shoe":"running-shoe","running-shirt":"running-shirt","alarm-clock":"alarm-clock",clock:"alarm-clock",stopwatch:"stopwatch","timer-clock":"timer-clock","red-heart":"red-heart","heart-with-ribbon":"heart-with-ribbon",globe:"globe-with-meridians","globe-with-meridians":"globe-with-meridians",herb:"herb",leaf:"leaf",seedling:"seedling","potted-plant":"potted-plant",plant:"seedling",tree:"deciduous-tree","deciduous-tree":"deciduous-tree",blossom:"blossom",flower:"blossom",sunflower:"sunflower",hospital:"hospital",bicycle:"bicycle",house:"house-with-garden",home:"house-with-garden","house-with-garden":"house-with-garden",cloud:"cloud-with-rain","cloud-with-rain":"cloud-with-rain",water:"water-wave","water-wave":"water-wave",jar:"jar","fried-egg-pan":"cookingpot",utensils:"fork-and-knife","fork-and-knife":"fork-and-knife",chart:"chart-increasing","chart-increasing":"chart-increasing","bar-chart":"bar-chart",handshake:"handshake",palette:"artist-palette","artist-palette":"artist-palette",paintbrush:"paintbrush",pencil:"pencil",teacher:"teacher",scientist:"scientist",artist:"artist","money-bag":"money-bag",money:"money-bag",wallet:"money-bag",bank:"banknote",banknote:"banknote",doctor:"person-health-worker","person-health-worker":"person-health-worker",lightbulb:"light-bulb",school:"school","open-book":"open-book","video-camera":"video-camera",music:"musical-notes","musical-notes":"musical-notes"};
  const supportedGraphicTypes = new Set(["rect","bar","circle","dot","line","arc","triangle","diamond","grid","arrow","wave","polygon","hexagon","star","ring","chevron","path","icon"]);
  const supportedIconSymbols = new Set(["runner","dumbbell","barbell","yoga","ball","running-shoe","running-shirt","stopwatch","timer-clock","red-heart","heart-with-ribbon","anatomical-heart","herb","seedling","potted-plant","chart-increasing","fork-and-knife","book","brain","leaf","chart","lightbulb","globe","puzzle","palette","image","code","wifi","ruler","gear","carrot","avocado","banana","broccoli","tomato","strawberry","brain","microbe","footprints","dog","cat","rocket","briefcase","jar","cookingpot","apple","bread","cup","utensils","plane","suitcase","map","car","house","school","graduationcap","microscope","atom","stethoscope","heart","tooth","medicine","camera","music","microphone","film","shoppingcart","wallet","bank","plant","flower","sun","cloud","moon","water","mountain","trophy","clock","calendar","phone","laptop","lock","shield","people","handshake","megaphone","open-book","deciduous-tree","sunflower","hospital","bicycle","house-with-garden","cloud-with-rain","water-wave","desktop-computer","mobile-phone","robot","bar-chart","artist-palette","paintbrush","pencil","video-camera","musical-notes","person-running","muscle","teacher","scientist","artist","money-bag","banknote","laptop-computer","person-health-worker", ...Object.keys(naviIllustrationIds)]);
  function getNaviIllustration(symbol){
    const id=naviIllustrationIds[String(symbol||"").toLowerCase()];
    if(!id)return null;
    const cached=naviIllustrationCache.get(id);
    if(cached?.complete&&cached.naturalWidth>0)return cached;
    if(!naviIllustrationPending.has(id)){
      naviIllustrationPending.add(id);
      naviIllustrationManifestPromise ||= fetch(new URL("assets/navi-illustrations/fluent-emoji-3d/manifest.json",document.baseURI))
        .then(response=>{if(!response.ok)throw new Error("NAVI illustration manifest unavailable");return response.json();});
      naviIllustrationManifestPromise.then(manifest=>{
        const asset=Array.isArray(manifest?.assets)?manifest.assets.find(item=>item?.id===id&&item?.format==="png"):null;
        if(!asset?.path)throw new Error("NAVI illustration asset missing: "+id);
        return new Promise((resolve,reject)=>{
          const image=new Image();
          image.onload=()=>resolve(image);
          image.onerror=()=>reject(new Error("NAVI illustration failed to load: "+id));
          image.src=new URL(asset.path,document.baseURI).href;
        });
      }).then(image=>{
        naviIllustrationCache.set(id,image);
        naviIllustrationPending.delete(id);
        const seconds=previewing?Math.max(0,(performance.now()-startedAt)/1000+previewOffset):0;
        drawFrame(seconds);
      }).catch(error=>{
        naviIllustrationPending.delete(id);
        console.warn("NAVI illustration fallback:",error?.message||error);
      });
    }
    return null;
  }
  // Decode every semantic PNG used by a story before preview/export starts.
  // This prevents the first recorded frames from racing asynchronous image loads.
  async function preloadNaviIllustrations(story){
    const symbols=new Set();
    for(const scene of Array.isArray(story)?story:[]){
      for(const element of Array.isArray(scene?.graphicElements)?scene.graphicElements:[]){
        if(element?.type!=="icon")continue;
        const id=naviIllustrationIds[String(element.symbol||"").toLowerCase()];
        if(id&&!naviIllustrationCache.get(id)?.complete)symbols.add(id);
      }
    }
    if(!symbols.size)return;
    try{
      naviIllustrationManifestPromise ||= fetch(new URL("assets/navi-illustrations/fluent-emoji-3d/manifest.json",document.baseURI))
        .then(response=>{if(!response.ok)throw new Error("NAVI illustration manifest unavailable");return response.json();});
      const manifest=await naviIllustrationManifestPromise;
      const assets=new Map((Array.isArray(manifest?.assets)?manifest.assets:[]).filter(item=>item?.format==="png").map(item=>[item.id,item]));
      await Promise.all([...symbols].map(async id=>{
        if(naviIllustrationCache.get(id)?.complete)return;
        const asset=assets.get(id);
        if(!asset?.path)return;
        naviIllustrationPending.add(id);
        try{
          const image=await new Promise((resolve,reject)=>{
            const loaded=new Image();
            loaded.onload=()=>resolve(loaded);
            loaded.onerror=()=>reject(new Error("NAVI illustration failed to load: "+id));
            loaded.src=new URL(asset.path,document.baseURI).href;
          });
          naviIllustrationCache.set(id,image);
        }catch(error){console.warn("NAVI illustration fallback:",error?.message||error);}
        finally{naviIllustrationPending.delete(id);}
      }));
    }catch(error){
      // Keep the existing Canvas vector fallback if the local library cannot load.
      console.warn("NAVI illustration preload fallback:",error?.message||error);
    }
  }
  function drawNaviGraphicFallback(sceneIndex,scene,elapsed){
    // NAVI authors the composition as normalized primitives; the renderer only executes it.
    const elements=Array.isArray(scene?.graphicElements)?scene.graphicElements:[];
    if(!elements.length)return;
    const w=canvas.width,h=canvas.height;
    ctx.save();ctx.lineCap="round";ctx.lineJoin="round";
    // Give each no-photo scene one unmistakable semantic focal illustration.
    // NAVI still chooses the symbol in its scene brief; the renderer gives that
    // chosen local PNG a deliberate hero composition instead of leaving it tiny.
    const heroIconIndex=elements.findIndex(element=>{
      if(element?.type!=="icon")return false;
      const id=naviIllustrationIds[String(element.symbol||"").toLowerCase()];
      const image=id?naviIllustrationCache.get(id):null;
      return Boolean(image?.complete&&image.naturalWidth>0);
    });
    if(heroIconIndex>=0){
      const hero=elements[heroIconIndex],id=naviIllustrationIds[String(hero.symbol||"").toLowerCase()];
      const image=naviIllustrationCache.get(id),accent=/^#[0-9a-f]{6}$/i.test(String(hero.color||scene.accentColor||""))?(hero.color||scene.accentColor):"#e5bd62";
      // Choose a repeatable art-directed composition from this scene's meaning,
      // not a fixed centered badge. The same brief always renders consistently.
      const seed=[scene?.title,scene?.graphicReason,scene?.graphicDirection,hero.symbol,sceneIndex].join("|");
      let seedHash=2166136261;
      for(let i=0;i<seed.length;i++){seedHash^=seed.charCodeAt(i);seedHash=Math.imul(seedHash,16777619);}
      const composition= Math.abs(seedHash>>>0)%4;
      const layouts=[
        {x:.5,y:.405,scale:.60,shape:"orbit"},
        {x:.32,y:.415,scale:.54,shape:"bracket"},
        {x:.68,y:.415,scale:.54,shape:"orbit"},
        {x:.5,y:.405,scale:.58,shape:"pedestal"}
      ];
      const layout=layouts[composition],cx=w*layout.x,cy=h*layout.y;
      const size=Math.min(w*layout.scale,h*.37),radius=size*.62;
      ctx.save();
      const halo=ctx.createRadialGradient(cx,cy,radius*.08,cx,cy,radius);
      halo.addColorStop(0,"rgba(255,255,255,.13)");halo.addColorStop(.58,accent+"24");halo.addColorStop(1,"rgba(255,255,255,0)");
      ctx.fillStyle=halo;ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.fill();
      ctx.lineWidth=Math.max(2,w*.003);ctx.strokeStyle=accent+"88";
      if(layout.shape==="orbit"){
        ctx.beginPath();ctx.arc(cx,cy,radius*.78,-Math.PI*.82,Math.PI*.72);ctx.stroke();
        ctx.strokeStyle="rgba(255,255,255,.22)";ctx.lineWidth=Math.max(1,w*.0015);
        ctx.beginPath();ctx.arc(cx,cy,radius*.91,Math.PI*.12,Math.PI*1.04);ctx.stroke();
      }else if(layout.shape==="bracket"){
        const half=size*.52,corner=size*.16;
        ctx.beginPath();
        [[cx-half,cy-half,cx-half+corner,cy-half],[cx-half,cy-half,cx-half,cy-half+corner],
         [cx+half,cy-half,cx+half-corner,cy-half],[cx+half,cy-half,cx+half,cy-half+corner],
         [cx-half,cy+half,cx-half+corner,cy+half],[cx-half,cy+half,cx-half,cy+half-corner],
         [cx+half,cy+half,cx+half-corner,cy+half],[cx+half,cy+half,cx+half,cy+half-corner]]
          .forEach(([x1,y1,x2,y2])=>{ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();});
        ctx.strokeStyle=accent+"55";ctx.beginPath();ctx.moveTo(cx+half+size*.12,cy-size*.48);ctx.lineTo(cx+half+size*.12,cy+size*.48);ctx.stroke();
      }else{
        ctx.strokeStyle=accent+"99";ctx.beginPath();ctx.ellipse(cx,cy+radius*.72,radius*.72,radius*.19,0,0,Math.PI*2);ctx.stroke();
        ctx.strokeStyle="rgba(255,255,255,.3)";ctx.beginPath();ctx.ellipse(cx,cy+radius*.82,radius*.52,radius*.11,0,0,Math.PI*2);ctx.stroke();
        for(let ray=0;ray<5;ray++){const angle=-Math.PI*.9+ray*Math.PI*.45;ctx.beginPath();ctx.moveTo(cx+Math.cos(angle)*radius*.95,cy+Math.sin(angle)*radius*.95);ctx.lineTo(cx+Math.cos(angle)*radius*1.13,cy+Math.sin(angle)*radius*1.13);ctx.stroke();}
      }
      const iw=image.naturalWidth,ih=image.naturalHeight,scale=Math.min(size/iw,(size*.92)/ih),dw=iw*scale,dh=ih*scale;
      const progress=Math.max(0,Math.min(1,(Number(elapsed)||0)/Math.max(.1,Number(scene.duration)||1)));
      const floatY=Math.sin((Number(elapsed)||0)*1.25+composition*.7)*h*.006;
      ctx.globalAlpha=Math.min(1,.35+progress*2.2);ctx.shadowColor="rgba(0,0,0,.38)";ctx.shadowBlur=w*.035;ctx.shadowOffsetY=h*.012;
      ctx.drawImage(image,cx-dw/2,cy-dh/2+floatY,dw,dh);
      ctx.shadowColor="transparent";ctx.shadowBlur=0;ctx.shadowOffsetY=0;
      ctx.fillStyle=accent;ctx.globalAlpha=.9;
      const markerX=layout.shape==="bracket"?cx+radius*.82:cx+radius*.72;
      ctx.beginPath();ctx.arc(markerX,cy-radius*.48,Math.max(3,w*.007),0,Math.PI*2);ctx.fill();
      ctx.fillStyle="rgba(255,255,255,.78)";ctx.globalAlpha=.72;ctx.beginPath();ctx.arc(cx-radius*.76,cy+radius*.48,Math.max(2,w*.004),0,Math.PI*2);ctx.fill();
      ctx.restore();
    }
    elements.forEach((element,index)=>{
      if(index===heroIconIndex)return;
      const x=w*Number(element.x)/100,y=h*Number(element.y)/100;
      const bw=w*Number(element.width)/100,bh=h*Number(element.height)/100;
      if(![x,y,bw,bh].every(Number.isFinite)||bw<=0||bh<=0)return;
      // Prevent one opaque dark rectangle from hiding the no-photo composition.
      const rawOpacity=Math.max(0,Math.min(1,Number(element.opacity??.7)));
      const isFilledPanel=(element.type==="rect"||element.type==="bar")&&element.filled!==false;
      const panelArea=(Number(element.width)||0)*(Number(element.height)||0);
      const color=/^#[0-9a-f]{6}$/i.test(String(element.color||""))?element.color:"#e5bd62";
      const strokeColor=/^#[0-9a-f]{6}$/i.test(String(element.strokeColor||""))?element.strokeColor:color;
      const fillColor=/^#[0-9a-f]{6}$/i.test(String(element.fillColor||""))?element.fillColor:color;
      const fillGradient=element.fillGradient&&typeof element.fillGradient==="object"?element.fillGradient:null;
      const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
      const luminance=(.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2])/255;
      if(isFilledPanel&&panelArea>=520&&rawOpacity>=.38&&luminance<.30)return;
      const opacity=rawOpacity;
      const progress=Math.max(0,Math.min(1,(Number(elapsed)||0)/Math.max(.1,Number(scene.duration)||1)));
      const motion=element.motion||"static";
      const drift=motion==="float"?Math.sin((Number(elapsed)||0)*1.8+index*1.7)*h*.009:0;
      const pulse=motion==="pulse"?1+.055*Math.sin((Number(elapsed)||0)*2.4+index):1;
      const reveal=motion==="draw"?Math.max(.08,progress):1;
      ctx.save();ctx.translate(x+bw/2,y+bh/2+drift);ctx.rotate((Number(element.rotation)||0)*Math.PI/180);ctx.scale(pulse,pulse);
      ctx.globalAlpha=opacity*reveal;ctx.strokeStyle=strokeColor;ctx.fillStyle=fillColor;
      if(fillGradient&&/^#[0-9a-f]{6}$/i.test(String(fillGradient.startColor||""))&&/^#[0-9a-f]{6}$/i.test(String(fillGradient.endColor||""))){
        const direction=String(fillGradient.direction||"diagonal");
        const coords=direction==="vertical"?[-bw/2,-bh/2,-bw/2,bh/2]:direction==="horizontal"?[-bw/2,-bh/2,bw/2,-bh/2]:[-bw/2,-bh/2,bw/2,bh/2];
        const gradient=ctx.createLinearGradient(...coords);gradient.addColorStop(0,fillGradient.startColor);gradient.addColorStop(1,fillGradient.endColor);ctx.fillStyle=gradient;
      }
      ctx.lineWidth=Math.max(1,w*Math.max(.08,Math.min(2.5,Number(element.strokeWidth)||.35))/100);
      const filled=element.filled!==false;
      switch(element.type){
        case "rect":
        case "bar":
          if(filled)ctx.fillRect(-bw/2,-bh/2,bw,bh);else ctx.strokeRect(-bw/2,-bh/2,bw,bh);
          break;
        case "circle":
        case "dot":
          ctx.beginPath();ctx.ellipse(0,0,bw/2,bh/2,0,0,Math.PI*2);filled?ctx.fill():ctx.stroke();
          break;
        case "line":
          ctx.beginPath();ctx.moveTo(-bw/2,-bh/2);ctx.lineTo(bw/2,bh/2);ctx.stroke();
          break;
        case "arc":
          ctx.beginPath();ctx.ellipse(0,0,bw/2,bh/2,0,-Math.PI*.82,Math.PI*.82);ctx.stroke();
          break;
        case "triangle":
          ctx.beginPath();ctx.moveTo(0,-bh/2);ctx.lineTo(bw/2,bh/2);ctx.lineTo(-bw/2,bh/2);ctx.closePath();filled?ctx.fill():ctx.stroke();
          break;
        case "diamond":
          ctx.beginPath();ctx.moveTo(0,-bh/2);ctx.lineTo(bw/2,0);ctx.lineTo(0,bh/2);ctx.lineTo(-bw/2,0);ctx.closePath();filled?ctx.fill():ctx.stroke();
          break;
        case "grid":{
          const cols=Math.max(2,Math.min(8,Number(element.columns)||4)),rows=Math.max(2,Math.min(8,Number(element.rows)||4));
          ctx.beginPath();for(let col=0;col<=cols;col++){const gx=-bw/2+bw*col/cols;ctx.moveTo(gx,-bh/2);ctx.lineTo(gx,bh/2);}for(let row=0;row<=rows;row++){const gy=-bh/2+bh*row/rows;ctx.moveTo(-bw/2,gy);ctx.lineTo(bw/2,gy);}ctx.stroke();break;
        }
        case "arrow":{
          ctx.beginPath();ctx.moveTo(-bw/2,-bh/2);ctx.lineTo(bw/2,bh/2);ctx.stroke();
          const angle=Math.atan2(bh,bw),head=Math.min(bw,bh)*.24;
          ctx.beginPath();ctx.moveTo(bw/2,bh/2);ctx.lineTo(bw/2-head*Math.cos(angle-.55),bh/2-head*Math.sin(angle-.55));ctx.lineTo(bw/2-head*Math.cos(angle+.55),bh/2-head*Math.sin(angle+.55));ctx.closePath();ctx.fill();break;
        }
        case "wave":{
          const amplitude=bh*.28,cycles=Math.max(1,Math.min(5,Number(element.cycles)||2));
          ctx.beginPath();ctx.moveTo(-bw/2,0);
          for(let step=0;step<=48;step++){const t=step/48;ctx.lineTo(-bw/2+bw*t,Math.sin(t*Math.PI*2*cycles+(Number(elapsed)||0)*.7)*amplitude);}
          ctx.stroke();break;
        }
        case "ring":{
          const inner=Math.max(.12,Math.min(.88,Number(element.innerScale)||.68));
          ctx.beginPath();ctx.ellipse(0,0,bw/2,bh/2,0,0,Math.PI*2);ctx.stroke();
          if(element.double!==false){ctx.beginPath();ctx.ellipse(0,0,bw*inner/2,bh*inner/2,0,0,Math.PI*2);ctx.stroke();}
          break;
        }
        case "chevron":{
          ctx.beginPath();ctx.moveTo(-bw*.42,-bh*.38);ctx.lineTo(0,0);ctx.lineTo(-bw*.42,bh*.38);
          ctx.moveTo(0,-bh*.38);ctx.lineTo(bw*.42,0);ctx.lineTo(0,bh*.38);ctx.stroke();break;
        }
        case "path":{
          const commands=Array.isArray(element.commands)?element.commands.slice(0,64):[];
          if(commands.length){
            // NAVI supplies a declarative, bounded Canvas drawing language—not JavaScript.
            // Coordinates are normalized to the element box; unsupported commands are ignored.
            const point=(value)=>Math.max(-1,Math.min(1,Number(value)||0));
            ctx.beginPath();
            for(const command of commands){
              if(!command||typeof command!=="object")continue;
              const op=String(command.op||"").toUpperCase();
              if(op==="M"||op==="L"){
                const px=point(command.x)*bw/2,py=point(command.y)*bh/2;
                if(op==="M")ctx.moveTo(px,py);else ctx.lineTo(px,py);
              }else if(op==="Q"){
                ctx.quadraticCurveTo(point(command.cx)*bw/2,point(command.cy)*bh/2,point(command.x)*bw/2,point(command.y)*bh/2);
              }else if(op==="C"){
                ctx.bezierCurveTo(point(command.c1x)*bw/2,point(command.c1y)*bh/2,point(command.c2x)*bw/2,point(command.c2y)*bh/2,point(command.x)*bw/2,point(command.y)*bh/2);
              }else if(op==="Z")ctx.closePath();
              else if(op==="E"){
                const rx=Math.max(.001,Math.min(1,Number(command.rx)||.1))*Math.min(bw,bh)/2;
                const ry=Math.max(.001,Math.min(1,Number(command.ry)||.1))*Math.min(bw,bh)/2;
                ctx.ellipse(point(command.x)*bw/2,point(command.y)*bh/2,rx,ry,0,0,Math.PI*2);
              }
            }
            if(filled)ctx.fill();else ctx.stroke();
          }else{
            const points=Array.isArray(element.points)?element.points:[];
            if(points.length>=2){
              const segmentCount=points.length-1,progressSegments=motion==="draw"?segmentCount*reveal:segmentCount;
              const fullSegments=Math.min(segmentCount,Math.floor(progressSegments)),partial=progressSegments-fullSegments;
              const pointAt=i=>Array.isArray(points[i])?points[i]:[points[i]?.x,points[i]?.y];
              const first=pointAt(0);ctx.beginPath();ctx.moveTo(Number(first[0])*bw/2,Number(first[1])*bh/2);
              for(let i=1;i<=fullSegments;i++){const p=pointAt(i);ctx.lineTo(Number(p[0])*bw/2,Number(p[1])*bh/2);}
              if(partial>0&&fullSegments<segmentCount){const from=pointAt(fullSegments),to=pointAt(fullSegments+1);ctx.lineTo((Number(from[0])+(Number(to[0])-Number(from[0]))*partial)*bw/2,(Number(from[1])+(Number(to[1])-Number(from[1]))*partial)*bh/2);}
              if(element.closed===true&&reveal>=1)ctx.closePath();
              if(element.closed===true&&filled&&reveal>=1)ctx.fill();else ctx.stroke();
            }
          }
          break;
        }
        case "polygon":
        case "hexagon":
        case "star":{
          const points=element.type==="hexagon"?6:Math.max(3,Math.min(12,Number(element.points)||5));
          const star=element.type==="star",count=star?points*2:points;
          ctx.beginPath();for(let point=0;point<count;point++){const angle=-Math.PI/2+point*Math.PI*2/count,radius=Math.min(bw,bh)*.5*(star&&point%2?.46:1),px=Math.cos(angle)*radius,py=Math.sin(angle)*radius;if(point===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);}ctx.closePath();filled?ctx.fill():ctx.stroke();break;
        }
        case "icon":{
          const illustration=getNaviIllustration(element.symbol);
          if(illustration){ctx.drawImage(illustration,-bw/2,-bh/2,bw,bh);break;}
          const lw=Math.max(2,Math.min(bw,bh)*.065);ctx.lineWidth=lw;ctx.strokeStyle=color;ctx.fillStyle=color;
          const line=(x1,y1,x2,y2)=>{ctx.beginPath();ctx.moveTo(x1*bw,y1*bh);ctx.lineTo(x2*bw,y2*bh);ctx.stroke();};
          const circle=(x,y,r,filled=true)=>{ctx.beginPath();ctx.arc(x*bw,y*bh,r*Math.min(bw,bh),0,Math.PI*2);filled?ctx.fill():ctx.stroke();};
          if(element.symbol==="runner"){circle(-.12,-.34,.095);line(-.1,-.22,.08,.02);line(-.04,-.12,-.32,.02);line(.01,-.1,.28,-.23);line(.08,.02,-.2,.31);line(.08,.02,.34,.22);}
          else if(element.symbol==="dumbbell"||element.symbol==="barbell"){line(-.34,0,.34,0);ctx.fillRect(-bw*.42,-bh*.22,bw*.12,bh*.44);ctx.fillRect(bw*.30,-bh*.22,bw*.12,bh*.44);if(element.symbol==="barbell"){ctx.fillRect(-bw*.50,-bh*.34,bw*.08,bh*.68);ctx.fillRect(bw*.42,-bh*.34,bw*.08,bh*.68);}}
          else if(element.symbol==="yoga"){circle(0,-.31,.09);line(0,-.21,0,.08);line(0,-.04,-.28,.16);line(0,-.04,.28,.16);line(0,.08,-.30,.30);line(0,.08,.30,.30);}
          else if(element.symbol==="ball"){circle(0,0,.39,false);ctx.beginPath();ctx.arc(0,0,bw*.19,-1.2,1.2);ctx.stroke();ctx.beginPath();ctx.arc(0,0,bw*.19,Math.PI-.9,Math.PI+.9);ctx.stroke();}
          else if(element.symbol==="book"){ctx.beginPath();ctx.moveTo(-bw*.42,-bh*.30);ctx.quadraticCurveTo(-bw*.15,-bh*.42,0,-bh*.22);ctx.quadraticCurveTo(bw*.15,-bh*.42,bw*.42,-bh*.30);ctx.lineTo(bw*.42,bh*.30);ctx.quadraticCurveTo(bw*.15,bh*.18,0,bh*.34);ctx.quadraticCurveTo(-bw*.15,bh*.18,-bw*.42,bh*.30);ctx.closePath();ctx.stroke();line(0,-.22,0,.34);}
          else if(element.symbol==="brain"){circle(-.15,-.06,.23,false);circle(.15,-.06,.23,false);line(0,-.25,0,.27);line(-.28,.12,-.08,.12);line(.08,.12,.28,.12);}
          else if(element.symbol==="leaf"){ctx.beginPath();ctx.moveTo(-bw*.35,bh*.28);ctx.quadraticCurveTo(-bw*.48,-bh*.35,bw*.35,-bh*.30);ctx.quadraticCurveTo(bw*.48,bh*.35,-bw*.35,bh*.28);ctx.stroke();line(-.3,.25,.3,-.25);}
          else if(element.symbol==="chart"){line(-.38,.34,-.38,-.34);line(-.38,.34,.4,.34);ctx.fillRect(-bw*.25,bh*.02,bw*.12,bh*.30);ctx.fillRect(-bw*.04,-bh*.12,bw*.12,bh*.44);ctx.fillRect(bw*.17,-bh*.30,bw*.12,bh*.62);}
          else if(element.symbol==="lightbulb"){circle(0,-.08,.25,false);line(-.13,.18,-.1,.32);line(.13,.18,.1,.32);line(-.1,.32,.1,.32);line(-.1,.4,.1,.4);}
          else if(element.symbol==="globe"){circle(0,0,.42,false);ctx.beginPath();ctx.ellipse(0,0,bw*.19,bh*.42,0,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.ellipse(0,0,bw*.42,bh*.17,0,0,Math.PI*2);ctx.stroke();line(-.39,0,.39,0);}
          else if(element.symbol==="puzzle"){const p=Math.min(bw,bh)*.34;ctx.beginPath();ctx.moveTo(-bw*.34,-bh*.32);ctx.lineTo(-p*.35,-bh*.32);ctx.arc(0,-bh*.32,p*.35,Math.PI,0);ctx.lineTo(bw*.34,-bh*.32);ctx.lineTo(bw*.34,-bh*.06);ctx.arc(bw*.34,bh*.08,p*.35,-Math.PI/2,Math.PI/2);ctx.lineTo(bw*.34,bh*.34);ctx.lineTo(bw*.06,bh*.34);ctx.arc(-bw*.08,bh*.34,p*.35,0,Math.PI);ctx.lineTo(-bw*.34,bh*.34);ctx.closePath();ctx.stroke();}
          else if(element.symbol==="palette"){ctx.beginPath();ctx.ellipse(0,0,bw*.4,bh*.34,-.15,0,Math.PI*2);ctx.stroke();[[-.18,-.1],[.02,-.2],[.23,-.08],[-.12,.13],[.15,.16]].forEach(([px,py],i)=>{ctx.beginPath();ctx.arc(px*bw,py*bh,Math.min(bw,bh)*.045,0,Math.PI*2);i%2?ctx.stroke():ctx.fill();});}
          else if(element.symbol==="image"){ctx.strokeRect(-bw*.4,-bh*.3,bw*.8,bh*.6);circle(.22,-.13,.07);ctx.beginPath();ctx.moveTo(-bw*.32,bh*.2);ctx.lineTo(-bw*.08,-bh*.04);ctx.lineTo(bw*.08,bh*.08);ctx.lineTo(bw*.22,-bh*.12);ctx.lineTo(bw*.34,bh*.2);ctx.stroke();}
          else if(element.symbol==="code"){line(-.32,-.22,-.08,0);line(-.08,0,-.32,.22);line(.32,-.22,.08,0);line(.08,0,.32,.22);line(.06,-.32,-.06,.32);}
          else if(element.symbol==="wifi"){ctx.beginPath();ctx.arc(0,bh*.2,bw*.38,Math.PI*1.18,Math.PI*1.82);ctx.stroke();ctx.beginPath();ctx.arc(0,bh*.2,bw*.24,Math.PI*1.18,Math.PI*1.82);ctx.stroke();circle(0,.2,.055);}
          else if(element.symbol==="ruler"){ctx.save();ctx.rotate(-.55);ctx.strokeRect(-bw*.38,-bh*.14,bw*.76,bh*.28);for(let i=0;i<6;i++)line(-.3+i*.12,-.14,-.3+i*.12,i%2?-.02:.04);ctx.restore();}
          else if(element.symbol==="gear"){circle(0,0,.25,false);circle(0,0,.09,false);for(let i=0;i<8;i++){const a=i*Math.PI/4;line(Math.cos(a)*.27,Math.sin(a)*.27,Math.cos(a)*.42,Math.sin(a)*.42);}}
          else if(element.symbol==="carrot"){ctx.beginPath();ctx.moveTo(-bw*.04,-bh*.38);ctx.quadraticCurveTo(bw*.42,-bh*.22,bw*.18,bh*.18);ctx.lineTo(0,bh*.42);ctx.quadraticCurveTo(-bw*.12,bh*.18,-bw*.04,-bh*.38);ctx.stroke();line(-.03,-.12,-.28,-.3);line(.04,-.18,.25,-.36);line(.02,.02,-.24,.02);}
          else if(element.symbol==="jar"){ctx.strokeRect(-bw*.28,-bh*.25,bw*.56,bh*.62);ctx.strokeRect(-bw*.32,-bh*.36,bw*.64,bh*.1);line(-.18,-.08,.18,-.08);line(-.18,.08,.18,.08);}
          else if(element.symbol==="cookingpot"){ctx.beginPath();ctx.moveTo(-bw*.36,-bh*.08);ctx.lineTo(-bw*.3,bh*.28);ctx.quadraticCurveTo(0,bh*.42,bw*.3,bh*.28);ctx.lineTo(bw*.36,-bh*.08);ctx.stroke();line(-.42,-.08,.42,-.08);line(-.15,-.2,.15,-.2);line(0,-.2,0,-.34);}
          else if(element.symbol==="apple"){ctx.beginPath();ctx.moveTo(0,-bh*.18);ctx.bezierCurveTo(-bw*.52,-bh*.5,-bw*.48,bh*.3,0,bh*.38);ctx.bezierCurveTo(bw*.48,bh*.3,bw*.52,-bh*.5,0,-bh*.18);ctx.stroke();line(0,-.18,.05,-.38);ctx.beginPath();ctx.ellipse(.16*bw,-.34*bh,bw*.12,bh*.06,-.4,0,Math.PI*2);ctx.stroke();}
          else if(element.symbol==="bread"){ctx.beginPath();ctx.moveTo(-bw*.38,bh*.28);ctx.lineTo(-bw*.38,-bh*.08);ctx.quadraticCurveTo(-bw*.32,-bh*.4,0,-bh*.35);ctx.quadraticCurveTo(bw*.32,-bh*.4,bw*.38,-bh*.08);ctx.lineTo(bw*.38,bh*.28);ctx.closePath();ctx.stroke();for(let j=-1;j<=1;j++)line(j*.17,-.22,j*.17,-.08);}
          else if(element.symbol==="cup"){ctx.strokeRect(-bw*.3,-bh*.25,bw*.52,bh*.52);ctx.beginPath();ctx.arc(bw*.22,0,bw*.17,-Math.PI/2,Math.PI/2);ctx.stroke();line(-.24,-.34,.2,-.34);}
          else if(element.symbol==="utensils"){line(-.22,-.38,-.22,.38);line(-.34,-.38,-.34,-.12);line(-.1,-.38,-.1,-.12);line(.22,-.38,.22,.38);ctx.beginPath();ctx.ellipse(.22,-.22,bw*.11,bh*.16,0,0,Math.PI*2);ctx.stroke();}
          else if(element.symbol==="plane"){ctx.beginPath();ctx.moveTo(-bw*.42,bh*.04);ctx.lineTo(bw*.42,-bh*.08);ctx.lineTo(bw*.08,bh*.08);ctx.lineTo(bw*.02,bh*.36);ctx.lineTo(-bw*.08,bh*.38);ctx.lineTo(-bw*.1,bh*.1);ctx.closePath();ctx.stroke();}
          else if(element.symbol==="suitcase"){ctx.strokeRect(-bw*.32,-bh*.22,bw*.64,bh*.58);ctx.strokeRect(-bw*.14,-bh*.36,bw*.28,bh*.14);line(0,-.22,0,.36);}
          else if(element.symbol==="map"){ctx.beginPath();ctx.moveTo(-bw*.4,-bh*.25);ctx.lineTo(-bw*.12,-bh*.36,bw*.12,-bh*.22);ctx.lineTo(bw*.12,-bh*.22,bw*.4,-bh*.32);ctx.lineTo(bw*.4,bh*.3);ctx.lineTo(bw*.12,bh*.22);ctx.lineTo(-bw*.12,bh*.36);ctx.lineTo(-bw*.4,bh*.25);ctx.closePath();ctx.stroke();line(-.12,-.36,-.12,.36);line(.12,-.22,.12,.22);}
          else if(element.symbol==="car"){ctx.beginPath();ctx.moveTo(-bw*.4,bh*.16);ctx.lineTo(-bw*.3,-bh*.12);ctx.lineTo(bw*.22,-bh*.12);ctx.lineTo(bw*.4,bh*.16);ctx.lineTo(bw*.4,bh*.28);ctx.lineTo(-bw*.4,bh*.28);ctx.closePath();ctx.stroke();circle(-.24,.29,.08,false);circle(.24,.29,.08,false);}
          else if(element.symbol==="house"){ctx.beginPath();ctx.moveTo(-bw*.4,-bh*.02);ctx.lineTo(0,-bh*.38);ctx.lineTo(bw*.4,-bh*.02);ctx.lineTo(bw*.32,-bh*.02);ctx.lineTo(bw*.32,bh*.34);ctx.lineTo(-bw*.32,bh*.34);ctx.lineTo(-bw*.32,-bh*.02);ctx.closePath();ctx.stroke();ctx.strokeRect(-bw*.08,bh*.08,bw*.16,bh*.26);}
          else if(element.symbol==="school"){ctx.beginPath();ctx.moveTo(-bw*.42,-bh*.12);ctx.lineTo(0,-bh*.38,bw*.42,-bh*.12);ctx.lineTo(bw*.34,-bh*.12);ctx.lineTo(bw*.34,bh*.32);ctx.lineTo(-bw*.34,bh*.32);ctx.lineTo(-bw*.34,-bh*.12);ctx.stroke();for(let j=-1;j<=1;j++)ctx.strokeRect(j*bw*.17-bw*.045,-bh*.02,bw*.09,bh*.12);}
          else if(element.symbol==="graduationcap"){ctx.beginPath();ctx.moveTo(-bw*.42,-bh*.08);ctx.lineTo(0,-bh*.3);ctx.lineTo(bw*.42,-bh*.08);ctx.lineTo(0,bh*.14);ctx.closePath();ctx.stroke();line(-.26,.05,-.26,.27);line(-.26,.27,.12,.36);line(.42,-.08,.42,.2);}
          else if(element.symbol==="microscope"){line(-.18,.34,.22,.34);line(-.04,.28,.08,-.08);ctx.beginPath();ctx.arc(.04,-.18,bw*.2,-.1,Math.PI*.78);ctx.stroke();line(.2,-.32,.34,-.2);line(-.12,.12,.2,.12);}
          else if(element.symbol==="atom"){for(let j=0;j<3;j++){ctx.beginPath();ctx.ellipse(0,0,bw*.4,bh*.16,j*Math.PI/3,0,Math.PI*2);ctx.stroke();}circle(0,0,.06);}
          else if(element.symbol==="stethoscope"){ctx.beginPath();ctx.moveTo(-.28,-.34);ctx.lineTo(-.28,.02);ctx.quadraticCurveTo(-.28,.3,0,.3);ctx.quadraticCurveTo(.28,.3,.28,.02);ctx.lineTo(.28,-.12);ctx.stroke();circle(.28,-.18,.09,false);circle(0,.3,.07,false);}
          else if(element.symbol==="heart"){ctx.beginPath();ctx.moveTo(0,.34);ctx.bezierCurveTo(-bw*.55,-bh*.02,-bw*.48,-bh*.38,-bw*.18,-bh*.34);ctx.bezierCurveTo(-bw*.04,-bh*.32,0,-bh*.18,0,-bh*.18);ctx.bezierCurveTo(0,-bh*.18,bw*.04,-bh*.32,bw*.18,-bh*.34);ctx.bezierCurveTo(bw*.48,-bh*.38,bw*.55,-bh*.02,0,.34);ctx.stroke();}
          else if(element.symbol==="tooth"){ctx.beginPath();ctx.moveTo(-bw*.28,-bh*.3);ctx.quadraticCurveTo(0,-bh*.45,bw*.28,-bh*.3);ctx.lineTo(bw*.2,bh*.02);ctx.quadraticCurveTo(bw*.12,bh*.4,0,bh*.16);ctx.quadraticCurveTo(-bw*.12,bh*.4,-bw*.2,bh*.02);ctx.closePath();ctx.stroke();}
          else if(element.symbol==="medicine"){ctx.save();ctx.rotate(-.65);ctx.beginPath();ctx.roundRect(-bw*.34,-bh*.15,bw*.68,bh*.3,bh*.15);ctx.stroke();line(0,-.15,0,.15);ctx.restore();}
          else if(element.symbol==="camera"){ctx.strokeRect(-bw*.38,-bh*.24,bw*.76,bh*.5);ctx.strokeRect(-bw*.18,-bh*.34,bw*.25,bh*.1);circle(0,0,.18,false);}
          else if(element.symbol==="music"){line(-.18,-.3,-.18,.24);line(-.18,-.3,.28,-.4);line(.28,-.4,.28,.14);ctx.beginPath();ctx.ellipse(-.27,.25,bw*.13,bh*.08,-.2,0,Math.PI*2);ctx.ellipse(.18,.15,bw*.13,bh*.08,-.2,0,Math.PI*2);ctx.stroke();}
          else if(element.symbol==="microphone"){ctx.beginPath();ctx.roundRect(-bw*.13,-bh*.4,bw*.26,bh*.52,bw*.13);ctx.stroke();ctx.beginPath();ctx.arc(0,-.02,Math.min(bw,bh)*.28,0,Math.PI);ctx.stroke();line(0,.26,0,.4);line(-.16,.4,.16,.4);}
          else if(element.symbol==="film"){ctx.strokeRect(-bw*.3,-bh*.38,bw*.6,bh*.76);for(let j=-1;j<=1;j++){ctx.strokeRect(-bw*.43,j*bh*.2-bh*.06,bw*.1,bh*.12);ctx.strokeRect(bw*.33,j*bh*.2-bh*.06,bw*.1,bh*.12);}ctx.beginPath();ctx.moveTo(-bw*.08,-bh*.16);ctx.lineTo(bw*.2,0);ctx.lineTo(-bw*.08,bh*.16);ctx.closePath();ctx.stroke();}
          else if(element.symbol==="shoppingcart"){line(-.38,-.3,-.28,-.3);line(-.28,-.3,-.16,.18);line(-.16,.18,.34,.18);line(-.16,.18,-.08,-.16);line(-.08,-.16,.34,-.16);circle(-.08,.34,.07,false);circle(.25,.34,.07,false);}
          else if(element.symbol==="wallet"){ctx.strokeRect(-bw*.38,-bh*.25,bw*.76,bh*.5);ctx.strokeRect(bw*.08,-bh*.08,bw*.34,bh*.18);circle(.2,0,.025);}
          else if(element.symbol==="bank"){ctx.beginPath();ctx.moveTo(-bw*.42,-bh*.2);ctx.lineTo(0,-bh*.4);ctx.lineTo(bw*.42,-bh*.2);ctx.closePath();ctx.stroke();line(-.36,-.16,.36,-.16);for(let j=-1;j<=1;j++)ctx.strokeRect(j*bw*.2-bw*.045,-bh*.12,bw*.09,bh*.4);line(-.42,.34,.42,.34);}
          else if(element.symbol==="plant"){line(0,.38,0,-.2);ctx.beginPath();ctx.ellipse(-bw*.18,-bh*.12,bw*.2,bh*.1,-.6,0,Math.PI*2);ctx.ellipse(bw*.18,-bh*.26,bw*.2,bh*.1,.6,0,Math.PI*2);ctx.stroke();ctx.strokeRect(-bw*.22,bh*.12,bw*.44,bh*.24);}
          else if(element.symbol==="flower"){circle(0,0,.12,false);for(let j=0;j<6;j++){const a=j*Math.PI/3;ctx.beginPath();ctx.ellipse(Math.cos(a)*bw*.2,Math.sin(a)*bh*.2,bw*.12,bh*.09,a,0,Math.PI*2);ctx.stroke();}line(0,.12,0,.4);}
          else if(element.symbol==="sun"){circle(0,0,.2,false);for(let j=0;j<8;j++){const a=j*Math.PI/4;line(Math.cos(a)*.28,Math.sin(a)*.28,Math.cos(a)*.42,Math.sin(a)*.42);}}
          else if(element.symbol==="cloud"){ctx.beginPath();ctx.arc(-bw*.16,bh*.02,bw*.18,Math.PI,Math.PI*1.9);ctx.arc(0,-bh*.16,bw*.22,Math.PI*1.05,Math.PI*1.95);ctx.arc(bw*.2,bh*.02,bw*.16,Math.PI*1.2,Math.PI*2);ctx.lineTo(bw*.32,bh*.22);ctx.lineTo(-bw*.3,bh*.22);ctx.closePath();ctx.stroke();}
          else if(element.symbol==="moon"){ctx.beginPath();ctx.arc(0,0,bw*.32,-1.2,1.2);ctx.arc(bw*.18,-bh*.08,bw*.28,1.4,-1.4,true);ctx.stroke();}
          else if(element.symbol==="water"){for(let j=0;j<3;j++){ctx.beginPath();ctx.moveTo(-bw*.38,-bh*.2+j*bh*.18);ctx.quadraticCurveTo(-bw*.15,-bh*.34+j*bh*.18,0,-bh*.2+j*bh*.18);ctx.quadraticCurveTo(bw*.2,-bh*.06+j*bh*.18,bw*.38,-bh*.2+j*bh*.18);ctx.stroke();}}
          else if(element.symbol==="mountain"){ctx.beginPath();ctx.moveTo(-bw*.42,bh*.32);ctx.lineTo(-bw*.12,-bh*.3);ctx.lineTo(bw*.04,-bh*.02);ctx.lineTo(bw*.22,-bh*.38);ctx.lineTo(bw*.44,bh*.32);ctx.closePath();ctx.stroke();}
          else if(element.symbol==="trophy"){ctx.strokeRect(-bw*.16,-bh*.35,bw*.32,bh*.36);ctx.beginPath();ctx.arc(-bw*.2,-bh*.18,bw*.18,-Math.PI/2,Math.PI/2);ctx.arc(bw*.2,-bh*.18,bw*.18,Math.PI/2,-Math.PI/2);ctx.stroke();line(0,.02,0,.3);line(-.2,.34,.2,.34);}
          else if(element.symbol==="clock"){circle(0,0,.38,false);line(0,0,0,-.24);line(0,0,.22,.12);}
          else if(element.symbol==="calendar"){ctx.strokeRect(-bw*.34,-bh*.3,bw*.68,bh*.66);line(-.34,-.1,.34,-.1);line(-.18,-.42,-.18,-.2);line(.18,-.42,.18,-.2);for(let j=0;j<3;j++)for(let k=0;k<2;k++)circle(-.18+j*.18,.04+k*.16,.018);}
          else if(element.symbol==="phone"){ctx.beginPath();ctx.roundRect(-bw*.22,-bh*.42,bw*.44,bh*.84,bw*.07);ctx.stroke();line(-.06,.32,.06,.32);}
          else if(element.symbol==="laptop"){ctx.strokeRect(-bw*.32,-bh*.28,bw*.64,bh*.48);line(-.42,.28,.42,.28);line(-.3,.2,.3,.2);}
          else if(element.symbol==="lock"){ctx.strokeRect(-bw*.28,-bh*.08,bw*.56,bh*.42);ctx.beginPath();ctx.arc(0,-bh*.08,bw*.19,Math.PI,0);ctx.stroke();circle(0,.08,.035);}
          else if(element.symbol==="shield"){ctx.beginPath();ctx.moveTo(0,-bh*.4);ctx.lineTo(bw*.34,-bh*.26);ctx.lineTo(bw*.28,bh*.14);ctx.lineTo(0,bh*.4);ctx.lineTo(-bw*.28,bh*.14);ctx.lineTo(-bw*.34,-bh*.26);ctx.closePath();ctx.stroke();line(-.15,0,-.02,.14);line(-.02,.14,.18,-.12);}
          else if(element.symbol==="people"){circle(-.18,-.2,.12,false);circle(.18,-.2,.12,false);ctx.beginPath();ctx.arc(-.18,.24,bw*.2,Math.PI,Math.PI*2);ctx.arc(.18,.24,bw*.2,Math.PI,Math.PI*2);ctx.stroke();}
          else if(element.symbol==="handshake"){line(-.4,-.08,-.18,-.22);line(-.18,-.22,.02,-.04);line(.02,-.04,.2,-.2);line(.2,-.2,.4,-.06);line(-.22,.04,-.02,.22);line(-.02,.22,.12,.08);line(.12,.08,.24,.18);}
          else if(element.symbol==="megaphone"){ctx.beginPath();ctx.moveTo(-bw*.32,-bh*.12);ctx.lineTo(bw*.24,-bh*.34);ctx.lineTo(bw*.24,bh*.34);ctx.lineTo(-bw*.32,bh*.12);ctx.closePath();ctx.stroke();line(-.22,.12,-.12,.38);line(.32,-.2,.42,-.28);line(.34,0,.46,0);line(.32,.2,.42,.28);}
          else if(naviIllustrationIds[element.symbol]){circle(0,0,.34,false);line(-.2,.2,.2,-.2);}

          break;
        }
        default: break;
      }
      ctx.restore();
    });
    ctx.restore();
  }
  function drawWolfTestFrame(w,h){
    const X=v=>v*w,Y=v=>v*h;
    // Forest-at-dawn backdrop, painted entirely with Canvas.
    const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,"#102b31");sky.addColorStop(.42,"#47645a");sky.addColorStop(.72,"#b58a62");sky.addColorStop(1,"#172b27");ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    const glow=ctx.createRadialGradient(X(.68),Y(.34),2,X(.68),Y(.34),Math.max(w,h)*.42);glow.addColorStop(0,"rgba(255,211,145,.38)");glow.addColorStop(1,"rgba(255,211,145,0)");ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
    // Soft distant tree trunks and layered forest silhouettes.
    ctx.save();ctx.globalAlpha=.24;for(let i=0;i<13;i++){const x=X(i*.085-.02),top=Y(.12+(i%4)*.045);ctx.fillStyle=i%2?"#b9a17c":"#172f2a";ctx.fillRect(x,top,X(.012),Y(.58));}ctx.restore();
    for(let layer=0;layer<3;layer++){ctx.beginPath();const base=.68+layer*.075;ctx.moveTo(0,Y(base));for(let i=0;i<=18;i++){const x=i/18;const y=base-.06*(.5+.5*Math.sin(i*2.7+layer*1.8))-(i%3===0?.045:0);ctx.lineTo(X(x),Y(y));}ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fillStyle=["#29473b","#203a32","#152c27"][layer];ctx.fill();}
    // Ground plane and long soft contact shadow.
    const ground=ctx.createLinearGradient(0,Y(.72),0,h);ground.addColorStop(0,"#35483a");ground.addColorStop(1,"#111f1c");ctx.fillStyle=ground;ctx.fillRect(0,Y(.72),w,h*.28);
    ctx.save();ctx.filter="blur("+Math.max(8,w*.035)+"px)";ctx.fillStyle="rgba(3,10,8,.72)";ctx.beginPath();ctx.ellipse(X(.49),Y(.68),X(.34),Y(.035),-.02,0,Math.PI*2);ctx.fill();ctx.restore();
    // Rear legs first: bent, powerful hocks and paws in a suspended running stride.
    function shape(points,fill,stroke="#211f1a",line=.003){ctx.beginPath();ctx.moveTo(X(points[0][0]),Y(points[0][1]));for(let i=1;i<points.length;i++){const p=points[i];if(p.length===6)ctx.bezierCurveTo(X(p[0]),Y(p[1]),X(p[2]),Y(p[3]),X(p[4]),Y(p[5]));else ctx.lineTo(X(p[0]),Y(p[1]));}ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=Math.max(1,w*line);ctx.lineJoin="round";ctx.stroke();}}
    const fur=ctx.createLinearGradient(0,Y(.48),0,Y(.72));fur.addColorStop(0,"#b6aa91");fur.addColorStop(.38,"#777b6d");fur.addColorStop(1,"#343c35");
    // Far hind leg, stretched backward.
    shape([[.38,.54],[.34,.57,.31,.62,.27,.65],[.23,.68,.205,.70,.18,.69],[.205,.665,.235,.642,.27,.625],[.30,.59,.31,.55,.32,.52]],"#555c50");
    shape([[.185,.68],[.16,.69,.145,.70,.13,.69],[.145,.675,.17,.665,.19,.665],[.205,.666,.21,.68,.185,.68]],"#383d35");
    // Near hind leg, tucked forward under the belly.
    shape([[.36,.55],[.34,.60,.37,.635,.42,.64],[.47,.65,.49,.62,.46,.60],[.43,.57,.43,.54,.42,.52]],"#777b6d");
    shape([[.43,.62],[.46,.63,.48,.65,.50,.65],[.49,.67,.46,.675,.43,.665],[.40,.66,.40,.64,.43,.62]],"#4b5148");
    // Main torso silhouette: deep chest, tucked waist, strong shoulder and rump.
    ctx.save();ctx.beginPath();ctx.moveTo(X(.22),Y(.49));ctx.bezierCurveTo(X(.25),Y(.435),X(.32),Y(.405),X(.405),Y(.414));ctx.bezierCurveTo(X(.48),Y(.38),X(.57),Y(.395),X(.64),Y(.43));ctx.bezierCurveTo(X(.70),Y(.44),X(.735),Y(.47),X(.765),Y(.49));ctx.bezierCurveTo(X(.735),Y(.535),X(.70),Y(.57),X(.64),Y(.59));ctx.bezierCurveTo(X(.56),Y(.625),X(.47),Y(.61),X(.40),Y(.585));ctx.bezierCurveTo(X(.32),Y(.60),X(.25),Y(.565),X(.22),Y(.49));ctx.closePath();
    const coat=ctx.createLinearGradient(X(.25),Y(.40),X(.62),Y(.62));coat.addColorStop(0,"#d1c4a8");coat.addColorStop(.22,"#8d9181");coat.addColorStop(.52,"#555e54");coat.addColorStop(.78,"#343e37");coat.addColorStop(1,"#1d2925");ctx.fillStyle=coat;ctx.fill();ctx.strokeStyle="#202a25";ctx.lineWidth=Math.max(2,w*.004);ctx.stroke();
    // Warm shoulder and flank planes build volume rather than a flat silhouette.
    ctx.beginPath();ctx.moveTo(X(.25),Y(.48));ctx.bezierCurveTo(X(.31),Y(.42),X(.38),Y(.425),X(.43),Y(.46));ctx.bezierCurveTo(X(.405),Y(.51),X(.39),Y(.55),X(.35),Y(.575));ctx.bezierCurveTo(X(.29),Y(.57),X(.25),Y(.54),X(.25),Y(.48));ctx.closePath();const flank=ctx.createLinearGradient(X(.27),Y(.43),X(.42),Y(.58));flank.addColorStop(0,"#c0b49a");flank.addColorStop(1,"#5a6256");ctx.fillStyle=flank;ctx.fill();
    ctx.beginPath();ctx.moveTo(X(.44),Y(.43));ctx.bezierCurveTo(X(.52),Y(.41),X(.61),Y(.43),X(.68),Y(.47));ctx.bezierCurveTo(X(.64),Y(.52),X(.61),Y(.56),X(.55),Y(.585));ctx.bezierCurveTo(X(.49),Y(.58),X(.45),Y(.54),X(.44),Y(.43));ctx.closePath();ctx.fillStyle="rgba(24,34,29,.28)";ctx.fill();
    // Thick brush tail with a tapered, slightly lifted tip.
    ctx.beginPath();ctx.moveTo(X(.25),Y(.47));ctx.bezierCurveTo(X(.20),Y(.44),X(.17),Y(.39),X(.12),Y(.38));ctx.bezierCurveTo(X(.095),Y(.375),X(.075),Y(.40),X(.09),Y(.425));ctx.bezierCurveTo(X(.12),Y(.46),X(.16),Y(.47),X(.19),Y(.49));ctx.bezierCurveTo(X(.16),Y(.47),X(.13),Y(.45),X(.11),Y(.43));ctx.bezierCurveTo(X(.16),Y(.45),X(.20),Y(.50),X(.25),Y(.52));ctx.closePath();const tail=ctx.createLinearGradient(X(.09),Y(.38),X(.23),Y(.50));tail.addColorStop(0,"#343e37");tail.addColorStop(.5,"#8c9080");tail.addColorStop(1,"#c0b49b");ctx.fillStyle=tail;ctx.fill();ctx.strokeStyle="#303a32";ctx.lineWidth=Math.max(2,w*.003);ctx.stroke();
    // Neck ruff: layered pointed fur tufts flowing backward.
    shape([[.61,.43],[.66,.405,.70,.41,.735,.445],[.72,.45,.75,.47,.77,.49],[.735,.50,.72,.53,.70,.565],[.68,.59,.65,.585,.625,.57],[.64,.545,.62,.51,.61,.43]],"#a9a58e","#394239",.003);
    for(let i=0;i<7;i++){const yy=.455+i*.018;ctx.beginPath();ctx.moveTo(X(.68),Y(yy));ctx.quadraticCurveTo(X(.70),Y(yy+.01),X(.665),Y(yy+.035));ctx.strokeStyle=i%2?"rgba(34,43,36,.65)":"rgba(226,211,180,.55)";ctx.lineWidth=Math.max(1,w*.003);ctx.stroke();}
    // Front legs: one reaching forward, the other folded beneath the chest.
    shape([[.64,.52],[.68,.55,.70,.59,.72,.625],[.75,.65,.78,.655,.80,.65],[.805,.63,.78,.615,.755,.61],[.73,.58,.72,.54,.70,.50]],"#777d6e");
    shape([[.79,.645],[.82,.64,.84,.645,.86,.66],[.855,.68,.83,.685,.80,.675],[.775,.67,.775,.655,.79,.645]],"#343c35");
    shape([[.67,.49],[.70,.52,.71,.55,.70,.585],[.69,.61,.66,.62,.635,.60],[.615,.585,.62,.56,.63,.535],[.64,.51,.64,.49,.67,.49]],"#a29d87");
    shape([[.635,.59],[.62,.615,.605,.63,.59,.645],[.57,.66,.55,.655,.54,.645],[.55,.625,.575,.61,.60,.60],[.62,.59,.625,.585,.635,.59]],"#4a5147");
    shape([[.54,.64],[.52,.65,.50,.66,.49,.655],[.50,.635,.52,.625,.545,.625],[.56,.63,.56,.64,.54,.64]],"#343c35");
    // Head, wedge-shaped skull, long muzzle and black nose facing right.
    ctx.beginPath();ctx.moveTo(X(.69),Y(.455));ctx.bezierCurveTo(X(.70),Y(.405),X(.74),Y(.375),X(.79),Y(.38));ctx.bezierCurveTo(X(.82),Y(.375),X(.84),Y(.39),X(.855),Y(.405));ctx.bezierCurveTo(X(.89),Y(.405),X(.925),Y(.425),X(.955),Y(.45));ctx.bezierCurveTo(X(.925),Y(.47),X(.89),Y(.475),X(.85),Y(.47));ctx.bezierCurveTo(X(.82),Y(.50),X(.77),Y(.505),X(.735),Y(.48));ctx.closePath();const head=ctx.createLinearGradient(X(.74),Y(.38),X(.87),Y(.49));head.addColorStop(0,"#c5b99d");head.addColorStop(.42,"#8b8d7c");head.addColorStop(1,"#3d4940");ctx.fillStyle=head;ctx.fill();ctx.strokeStyle="#28332d";ctx.lineWidth=Math.max(2,w*.004);ctx.stroke();
    // Ears, dark backs and warm inner planes.
    shape([[.755,.405],[.745,.36,.748,.325,.77,.292],[.795,.325,.80,.36,.80,.397]],"#4a554b");
    shape([[.763,.365],[.765,.337,.771,.32,.78,.31],[.785,.345,.786,.365,.782,.382]],"#a77d68",null);
    shape([[.81,.397],[.818,.36,.84,.337,.856,.33],[.86,.365,.85,.395,.84,.415]],"#39453d");
    // Pale cheek and muzzle underside.
    ctx.beginPath();ctx.moveTo(X(.78),Y(.45));ctx.bezierCurveTo(X(.82),Y(.445),X(.85),Y(.45),X(.89),Y(.455));ctx.bezierCurveTo(X(.91),Y(.46),X(.93),Y(.455),X(.95),Y(.45));ctx.bezierCurveTo(X(.93),Y(.478),X(.90),Y(.49),X(.86),Y(.485));ctx.bezierCurveTo(X(.82),Y(.49),X(.79),Y(.475),X(.78),Y(.45));ctx.closePath();ctx.fillStyle="#d7c9ad";ctx.fill();
    // Mask, eye, nose and mouth make the animal read unmistakably as a wolf.
    ctx.beginPath();ctx.moveTo(X(.79),Y(.405));ctx.quadraticCurveTo(X(.83),Y(.39),X(.865),Y(.418));ctx.quadraticCurveTo(X(.84),Y(.44),X(.81),Y(.438));ctx.closePath();ctx.fillStyle="#333d35";ctx.fill();
    ctx.beginPath();ctx.ellipse(X(.837),Y(.416),X(.008),Y(.006),-.12,0,Math.PI*2);ctx.fillStyle="#e9c78b";ctx.fill();ctx.beginPath();ctx.arc(X(.839),Y(.416),Math.max(1,w*.0025),0,Math.PI*2);ctx.fillStyle="#101713";ctx.fill();
    ctx.beginPath();ctx.moveTo(X(.944),Y(.438));ctx.quadraticCurveTo(X(.96),Y(.44),X(.966),Y(.451));ctx.quadraticCurveTo(X(.955),Y(.465),X(.94),Y(.457));ctx.closePath();ctx.fillStyle="#111916";ctx.fill();
    ctx.beginPath();ctx.moveTo(X(.86),Y(.474));ctx.quadraticCurveTo(X(.90),Y(.482),X(.95),Y(.455));ctx.strokeStyle="#282b25";ctx.lineWidth=Math.max(1.5,w*.0025);ctx.stroke();
    // Directional fur strokes across the back, shoulder and cheek.
    ctx.save();ctx.lineCap="round";for(let i=0;i<24;i++){const x=.28+(i%12)*.032,y=.438+Math.floor(i/12)*.035;ctx.beginPath();ctx.moveTo(X(x),Y(y));ctx.quadraticCurveTo(X(x+.012),Y(y+.008),X(x+.026),Y(y+.004));ctx.strokeStyle=i%3===0?"rgba(226,211,181,.52)":"rgba(26,37,31,.38)";ctx.lineWidth=Math.max(1,w*.002);ctx.stroke();}
    for(let i=0;i<9;i++){const x=.78+i*.014;ctx.beginPath();ctx.moveTo(X(x),Y(.448));ctx.lineTo(X(x+.012),Y(.458+(i%2)*.006));ctx.strokeStyle="rgba(237,221,193,.7)";ctx.lineWidth=Math.max(1,w*.002);ctx.stroke();}ctx.restore();
    // Foreground grasses frame the paws without obscuring the silhouette.
    ctx.save();ctx.strokeStyle="rgba(191,169,121,.58)";ctx.lineWidth=Math.max(1,w*.002);for(let i=0;i<22;i++){const x=i/21;const base=.82+(i%4)*.025;ctx.beginPath();ctx.moveTo(X(x),Y(base));ctx.quadraticCurveTo(X(x-.018),Y(base-.045),X(x-.028),Y(base-.07));ctx.stroke();}ctx.restore();
    // Soft vignette and restrained title.
    const shade=ctx.createRadialGradient(X(.5),Y(.48),Y(.12),X(.5),Y(.48),Y(.78));shade.addColorStop(.55,"rgba(4,17,14,0)");shade.addColorStop(1,"rgba(4,17,14,.62)");ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    ctx.fillStyle="rgba(247,241,226,.96)";ctx.textAlign="center";ctx.font="700 "+Math.max(24,Math.round(w*.055))+"px Vazirmatn, sans-serif";ctx.fillText("گرگ در حال دویدن",w/2,Y(.92));
    ctx.fillStyle="rgba(228,235,220,.78)";ctx.font=Math.max(13,Math.round(w*.026))+"px Vazirmatn, sans-serif";ctx.fillText("CANVAS  •  HAND-DRAWN",w/2,Y(.95));
  }
  function drawDirectCanvasCaption(context,w,h,scene,elapsed){
    const active=(scene?.layers||[]).filter(layer=>String(layer.text||"").trim()&&(Number(layer.delay)||0)<=elapsed).at(-1);
    if(!active)return;
    const body=String(active.text).trim(),words=body.split(/\s+/).filter(Boolean);
    if(!words.length)return;
    context.save();try{
      const stack=resolveVideoLayerFont(active,scene,body),maxWidth=w*.84,padding=Math.max(7,w*.022);
      let size=Math.max(14,Math.min(w*.058,h*.072)),lines=[],height=0;
      for(let attempt=0;attempt<14;attempt++){
        context.font="600 "+Math.round(size)+"px "+stack;lines=[];let line="";
        for(const word of words){const next=line?line+" "+word:word;if(line&&context.measureText(next).width>maxWidth-2*padding){lines.push(line);line=word;}else line=next;}
        if(line)lines.push(line);height=lines.length*size*1.35+padding*2;
        if((height<=h*.34&&lines.every(line=>context.measureText(line).width<=maxWidth-2*padding))||size<=13)break;size=Math.max(13,size*.87);
      }
      const width=Math.min(maxWidth,Math.max(...lines.map(line=>context.measureText(line).width))+padding*2),x=(w-width)/2,y=h*.94-height;
      context.fillStyle="rgba(5,9,18,.84)";context.shadowBlur=0;context.beginPath();if(typeof context.roundRect==="function")context.roundRect(x,y,width,height,Math.min(padding,16));else context.rect(x,y,width,height);context.fill();
      context.fillStyle="#fff";context.textAlign="center";context.textBaseline="middle";context.direction=/[\u0600-\u06ff]/.test(body)?"rtl":"ltr";
      lines.forEach((line,i)=>context.fillText(line,w/2,y+padding+size*.675+i*size*1.35,maxWidth-2*padding));
    }finally{context.restore();}
  }
  function drawFrame(seconds,storyOverride,durationOverride,skipTransition=false){
    const [w,h]=dimensions();
    const sf=w/1080;if(canvas.width!==w||canvas.height!==h)resize();
    const duration=Number(durationOverride)||totalDuration(),hasImages=scenes.length>0,per=hasImages?duration/scenes.length:duration,index=hasImages?Math.min(scenes.length-1,Math.floor(Math.min(seconds,duration-.001)/per)):0,local=hasImages?(seconds-index*per)/per:seconds/duration;
    const story=Array.isArray(storyOverride)?storyOverride:storyData();let activeStory=null,activeStoryIndex=-1,storyLocal=seconds;
    if(story.length){let cursor=0;for(let i=0;i<story.length;i++){const item=story[i];if(seconds<cursor+item.duration){activeStory=item;activeStoryIndex=i;storyLocal=seconds-cursor;break;}cursor+=item.duration;}if(!activeStory){activeStory=story[story.length-1];activeStoryIndex=story.length-1;storyLocal=activeStory.duration;}}
    const activeImages=story.length?(activeStory?(activeStory.contentMode==="text"?[]:(activeStory.imageIds?.length?activeStory.imageIds.map(id=>scenes.find(scene=>photoId(scene)===id)).filter(Boolean):(activeStory.imageIndex>=0?[scenes[activeStory.imageIndex]].filter(Boolean):[]))):[]):(hasImages?[scenes[index]]:[]);
    ctx.fillStyle="#050912";ctx.fillRect(0,0,w,h);if(bookTestMode){drawWolfTestFrame(w,h);return;}
    const drawImageCover=(img,x,y,bw,bh,progress=local,layerIndex=0,blur=0)=>{const iw=img.naturalWidth,ih=img.naturalHeight;const directAsset=scenes.find(item=>item.image===img),frames=directAsset?.directMotionFrames;if(frames?.length){const frame=frames[directMotionFrameIndex(frames.length,progress,activeStory?.duration||per,directAsset.directMotionSeconds)];const fit=Math.min(bw/frame.width,bh/frame.height),dw=frame.width*fit,dh=frame.height*fit;ctx.drawImage(frame,x+(bw-dw)/2,y+(bh-dh)/2,dw,dh);return;}const generated=directAsset?.generatedByNavi===true;if(generated){const p=Math.max(0,Math.min(1,progress)),motion=activeStory?.photoMotion||"none",fit=Math.min(bw/iw,bh/ih),scale=fit*(motion==="none"?1:motion==="slow-pull"?1-.035*p:.965+.035*p),dw=iw*scale,dh=ih*scale;ctx.drawImage(img,x+(bw-dw)/2,y+(bh-dh)/2,dw,dh);return;}const modes=["slow-zoom","pan-left","pan-right","slow-pull","pan-up","pan-down","diagonal-in","diagonal-out","depth-parallax"],requestedMode=story.length?(activeStory?.photoMotion||modes[(activeStoryIndex*3+layerIndex*2)%modes.length]):modes[(index*3+layerIndex*2)%modes.length],sourceScene=scenes.find(item=>item.image===img),mode=requestedMode==="depth-parallax"&&!sourceScene?.depthMap?"slow-zoom":requestedMode,p=Math.max(0,Math.min(1,progress)),ease=p*p*(3-2*p),base=Math.max(bw/iw,bh/ih);let zoom=mode==="none"?1:mode==="slow-pull"?1.035:mode==="pan-left"||mode==="pan-right"?1.055:1.06;const scale=base*(mode==="slow-pull"?1.06-.06*ease:1+(zoom-1)*ease),dw=iw*scale,dh=ih*scale;let dx=0,dy=0;if(mode==="slow-zoom"||mode==="cinematic-depth"){dx=Math.sin(p*Math.PI*.5)*bw*.012;dy=-ease*bh*.018;}else if(mode==="pan-left"){dx=(.5-ease)*bw*.035;dy=-ease*bh*.008;}else if(mode==="pan-right"){dx=(ease-.5)*bw*.035;dy=ease*bh*.008;}else if(mode==="slow-pull"||mode==="ken-burns"){dx=(.5-p)*bw*.035;dy=(p-.5)*bh*.025;}else if(mode==="pan-up"){dx=Math.sin(p*Math.PI)*bw*.012;dy=(.5-ease)*bh*.055;}else if(mode==="pan-down"){dx=-Math.sin(p*Math.PI)*bw*.012;dy=(ease-.5)*bh*.055;}else if(mode==="diagonal-in"){dx=(.5-ease)*bw*.035;dy=(.5-ease)*bh*.035;}else if(mode==="diagonal-out"){dx=(ease-.5)*bw*.035;dy=(ease-.5)*bh*.035;}const focus=imageCompositionFocus(img),textLayer=(activeStory?.layers||[]).find(layer=>String(layer.text||"").trim()),textPosition=textLayer?.position||"bottom",textAlign=textLayer?.align||"center",targetX=textAlign==="right"?.38:textAlign==="left"?.62:.5,targetY=textPosition==="top"?.62:textPosition==="bottom"?.40:.5,baseX=(bw-dw)/2,baseY=(bh-dh)/2,focusX=Math.max(bw-dw,Math.min(0,targetX*bw-focus.x*dw)),focusY=Math.max(bh-dh,Math.min(0,targetY*bh-focus.y*dh));dx+=focusX-baseX;dy+=focusY-baseY;ctx.save();ctx.beginPath();ctx.rect(x,y,bw,bh);ctx.clip();const treatment=story.length?(activeStory?.photoTreatment||"natural"):"natural",treatmentFilter=({cinematic:"saturate(1.08) contrast(1.12)",monochrome:"grayscale(1) contrast(1.08)",warm:"sepia(.22) saturate(1.12)",cool:"saturate(.9) hue-rotate(8deg)",vivid:"saturate(1.28) contrast(1.06)",muted:"saturate(.72) contrast(1.03)"})[treatment]||"",blurFilter=blur>0?"blur("+Math.min(24,blur)*sf+"px)":"";ctx.filter=[treatmentFilter,blurFilter].filter(Boolean).join(" ")||"none";const depthFrame=mode==="depth-parallax"&&depthMotionModule&&sourceScene?.depthMap?depthMotionModule.renderDepthParallax(img,sourceScene.depthMap,p):null;ctx.drawImage(depthFrame||img,x+(bw-dw)/2+dx,y+(bh-dh)/2+dy,dw,dh);ctx.filter="none";ctx.restore();};
    const allUsableImages=activeImages.map(item=>item?.image).filter(img=>img?.complete&&img.naturalWidth>0&&img.naturalHeight>0);const usableImages=story.length&&activeStory?.transition==="page-turn"?allUsableImages.slice(0,1):allUsableImages;
    if(usableImages.length){
      const requestedLayout=story.length?(activeStory?.layout||"single"):"single";let sceneLayout=story.length&&activeStory?.transition==="page-turn"?"single":requestedLayout;if(usableImages.length===1&&["top-bottom","diagonal-pair"].includes(sceneLayout))sceneLayout="single";else if(usableImages.length===2){if(["triptych","grid"].includes(sceneLayout))sceneLayout="top-bottom";else if(["diagonal","hero-stack","polaroid","free"].includes(sceneLayout))sceneLayout="diagonal-pair";}const photoScale=story.length?(activeStory?.photoScale||1):1,photoY=story.length?(activeStory?.photoY||.28):.28,photoSpread=story.length?(activeStory?.photoSpread||1):1;
      const photo=(img,x,y,bw,bh,angle=0)=>{ctx.save();ctx.translate(x+bw/2,y+bh/2);ctx.rotate(angle*Math.PI/180);ctx.shadowColor="rgba(0,0,0,.48)";ctx.shadowBlur=Math.max(12,w*.022);ctx.shadowOffsetY=Math.max(5,h*.009);ctx.fillStyle="#f7f4ed";ctx.fillRect(-bw/2-5,-bh/2-5,bw+10,bh+10);ctx.shadowColor="transparent";drawImageCover(img,-bw/2,-bh/2,bw,bh,story.length?storyLocal/Math.max(.1,activeStory.duration):local,usableImages.indexOf(img),story.length?(activeStory?.photoBlur||0):0);ctx.strokeStyle="rgba(255,255,255,.86)";ctx.lineWidth=Math.max(1,w*.002);ctx.strokeRect(-bw/2,-bh/2,bw,bh);ctx.restore();};
      if(usableImages.length===1&&sceneLayout==="single")drawImageCover(usableImages[0],0,0,w,h,story.length?storyLocal/Math.max(.1,activeStory.duration):local,0,story.length?(activeStory?.photoBlur||0):0);
      else if(sceneLayout==="top-bottom"){const bw=w*.74*photoScale,bh=h*.29*photoScale,x=(w-bw)/2;usableImages.slice(0,2).forEach((img,k)=>photo(img,x,h*(k===0?.14:.53),bw,bh,k===0?-2*photoSpread:2*photoSpread));}
      else if(sceneLayout==="diagonal-pair"){const bw=Math.min(w*.52*photoScale,w*.56),bh=Math.min(h*.31*photoScale,h*.36);usableImages.slice(0,2).forEach((img,k)=>photo(img,w*(k===0?.06:.40),h*(photoY+(k===0?-.14:.13)),bw,bh,(k===0?-8:8)*photoSpread));}
      else if(sceneLayout==="grid"){const gap=w*.025*photoSpread,cw=(w-gap*3)/2*photoScale,ch=(h*.58-gap*3)/2*photoScale;usableImages.slice(0,4).forEach((img,k)=>photo(img,w/2+(k%2===0?-1:1)*(cw/2+gap/2),h*photoY+(Math.floor(k/2)-.5)*(ch+gap),cw,ch));}
      else if(sceneLayout==="triptych"){const gap=w*.018*photoSpread,cw=(w-gap*4)/3*photoScale,ch=h*.58*photoScale;usableImages.slice(0,3).forEach((img,k)=>photo(img,w/2+(k-1)*(cw+gap),h*photoY,cw,ch));}
      else if(sceneLayout==="diagonal"){const bw=w*.43*photoScale,bh=h*.43*photoScale,dx=[-.24,0,.24],ang=[-9,0,9];usableImages.slice(0,3).forEach((img,k)=>photo(img,w/2-bw/2+dx[k]*w*photoSpread,h*photoY,bw,bh,ang[k]*photoSpread));}
      else if(sceneLayout==="stagger"){if(usableImages.length===2){const bw=Math.min(w*.52*photoScale,w*.56),bh=Math.min(h*.30*photoScale,h*.35);usableImages.forEach((img,k)=>photo(img,w*(k===0?.06:.40),h*(photoY+(k===0?-.15:.14)),bw,bh,k===0?-5*photoSpread:5*photoSpread));}else{const bw=w*.56*photoScale,bh=h*.34*photoScale;usableImages.slice(0,4).forEach((img,k)=>photo(img,w*(k%2?.38:.06)*photoSpread,h*(photoY-.15+k*.17*photoSpread),bw,bh,k%2?5*photoSpread:-5*photoSpread));}}
       else if(sceneLayout==="hero-stack"){const main=usableImages[0],bw=w*.68*photoScale,bh=h*.52*photoScale;photo(main,(w-bw)/2,h*(photoY-.13),bw,bh,0);usableImages.slice(1,4).forEach((img,k)=>{const sw=w*.25*photoScale,sh=h*.2*photoScale;photo(img,w*(.08+k*.23),h*(photoY+.37),sw,sh,(k%2?4:-4));});}
      else if(sceneLayout==="polaroid"||sceneLayout==="free"){const bw=w*.46*photoScale,bh=h*.42*photoScale,xs=[.04,.48,.12,.43],ys=[photoY-.08,photoY-.03,photoY+.21,photoY+.24],angs=sceneLayout==="free"?[-12,8,-5,11]:[-7,6,-3,9];usableImages.slice(0,4).forEach((img,k)=>photo(img,w*(.5+(xs[k]-.5)*photoSpread),h*ys[k],bw,bh,angs[k]*photoSpread));}
      else drawImageCover(usableImages[0],0,0,w,h,local);
    }else{const bg=activeStory?.background||"default",custom=activeStory?.backgroundColor||"#18243b";if(bg==="black"){ctx.fillStyle="#050505";ctx.fillRect(0,0,w,h);}else if(bg==="light"){ctx.fillStyle="#e8e5df";ctx.fillRect(0,0,w,h);}else if(bg==="warm"){ctx.fillStyle="#34302d";ctx.fillRect(0,0,w,h);}else if(bg==="solid"){ctx.fillStyle=custom;ctx.fillRect(0,0,w,h);}else{const mix=(hex,other,amount)=>{const a=String(hex).replace("#",""),b=String(other).replace("#","");if(!/^[0-9a-f]{6}$/i.test(a)||!/^[0-9a-f]{6}$/i.test(b))return hex;return "#"+[0,2,4].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-amount)+parseInt(b.slice(i,i+2),16)*amount).toString(16).padStart(2,"0")).join("");};const gradient=ctx.createLinearGradient(0,0,w,h);if(bg==="default"){gradient.addColorStop(0,custom);gradient.addColorStop(.58,"#202f47");gradient.addColorStop(1,"#101827");}else{gradient.addColorStop(0,mix(custom,"#ffffff",.20));gradient.addColorStop(.52,custom);gradient.addColorStop(1,mix(custom,"#000000",.18));}ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);}}
    if(story.length&&activeStory)drawNaviArtDirection(activeStory.artDirection||"none",activeStory.accentColor,activeStoryIndex,storyLocal,activeStory.duration);
    if(story.length&&activeStory&&!usableImages.length)drawNaviGraphicFallback(activeStoryIndex,activeStory,storyLocal);
    ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
    if(usableImages.length){const shade=ctx.createLinearGradient(0,0,0,h);shade.addColorStop(0,"rgba(2,8,18,.12)");shade.addColorStop(.55,"rgba(2,8,18,.02)");shade.addColorStop(1,"rgba(2,8,18,.72)");ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);}
    if(activeStory?.frame){const shape=activeStory.frameShape||"landscape",fw=shape==="portrait"?w*.58:shape==="square"?Math.min(w*.82,h*.82):w*.84,fh=shape==="portrait"?h*.84:shape==="square"?fw:h*.82,left=(w-fw)/2,right=left+fw,top=(h-fh)/2,bottom=top+fh;ctx.save();ctx.shadowBlur=0;ctx.strokeStyle="rgba(255,255,255,.72)";ctx.lineWidth=Math.max(1.2,1.5*sf);ctx.beginPath();ctx.moveTo(left,top);ctx.lineTo(left,bottom);ctx.lineTo(right,bottom);ctx.lineTo(right,top);ctx.stroke();const label=(activeStory.frameTitle||"").trim();if(label){ctx.font="700 "+Math.max(14,24*sf)+"px sans-serif";ctx.textAlign="left";ctx.textBaseline="middle";ctx.fillStyle="rgba(255,255,255,.94)";ctx.fillText(label,left+12*sf,top+24*sf);}ctx.restore();}ctx.textAlign=textDirection==="ltr"?"left":"center";ctx.direction=textDirection;ctx.shadowColor="rgba(0,0,0,.65)";ctx.shadowBlur=16*sf;
    if(titleInput.value.trim()){ctx.font="700 "+Math.round(54*sf)+"px sans-serif";ctx.fillStyle="#fff";ctx.fillText(titleInput.value.trim(),w/2,h*.79,w*.84);}
    if(subtitleInput.value.trim()){ctx.font="400 "+Math.round(27*sf)+"px sans-serif";ctx.fillStyle="#fff";ctx.fillText(subtitleInput.value.trim(),w/2,h*.84,w*.82);}
    const persistence=$("navaVideoTextPersistence")?.value||"replace";
    const visibleScenes=activeStory?(persistence==="keep"?story.slice(0,activeStoryIndex+1):[activeStory]):[];
    if(activeStory?.directCanvasCaption)drawDirectCanvasCaption(ctx,w,h,activeStory,storyLocal);
    const layersToDraw=[];
    visibleScenes.forEach((scene,i)=>{if(scene.directCanvasCaption)return;(scene.layers||[]).forEach((layer,layerIndex)=>{const elapsed=i===visibleScenes.length-1?storyLocal:scene.duration,nextLayer=(scene.layers||[])[layerIndex+1],exitAt=nextLayer?Math.max(Number(layer.delay)||0,Number(nextLayer.delay)||0):scene.duration;layersToDraw.push({layer:{...layer,layerIndex},elapsed,sceneDuration:scene.duration,isCurrent:i===visibleScenes.length-1,exitAt});});});
    if(!story.length&&textInput?.value.trim())layersToDraw.push({layer:{text:textInput.value.trim(),position:"bottom",align:"center",motion:wordMotionInput?.value||"rise",size:42},elapsed:seconds,sceneDuration:duration});
    const textScale=w/1080,margin=w*.09,occupiedTextRegions=[];
    layersToDraw.forEach(({layer,elapsed,sceneDuration,isCurrent=true,exitAt=sceneDuration})=>{
      const body=String(layer.text||"").trim();if(!body)return;
      const fontSize=Math.max(Math.round(32*w/540),Math.round((layer.size||42)*textScale)),lineH=fontSize*1.45,maxWidth=w*.82;
      ctx.save();const layerFont=resolveVideoLayerFont(layer,activeStory,body);ctx.font=(layer.style==="italic"?"italic ":"")+videoFontWeight(layerFont)+" "+fontSize+"px "+layerFont;ctx.fillStyle=resolveLayerTextColor(layer,usableImages,activeStory?.background);ctx.textAlign="left";ctx.direction=textDirection;ctx.shadowColor="rgba(0,0,0,.72)";ctx.shadowBlur=18*sf;
      const layerElapsed=elapsed-(Number(layer.delay)||0);if(layerElapsed<0){ctx.restore();return;}const revealMode=layer.reveal||"none";let displayBody=body;if(revealMode!=="none"){const units=revealMode==="word"?body.split(/\s+/).filter(Boolean):Array.from(body);const rate=revealMode==="word"?1.8:8;const visible=Math.min(units.length,Math.ceil(Math.max(0,layerElapsed)*rate));if(visible<=0){ctx.restore();return;}displayBody=revealMode==="word"?units.slice(0,visible).join(" "):units.slice(0,visible).join("");}const words=displayBody.split(/\s+/).filter(Boolean),lines=[];let line="";
      words.forEach(word=>{const candidate=line?line+" "+word:word;if(line&&ctx.measureText(candidate).width>maxWidth){lines.push(line);line=word;}else line=candidate;});if(line)lines.push(line);
      const shown=lines.slice(0,6),blockHeight=shown.length*lineH,position=layer.position||"bottom",align=layer.align||"center";
      let baseY=(position==="top"?h*.15+fontSize:position==="center"?(h-blockHeight)/2+fontSize:h*.84-blockHeight+fontSize)+h*(Number(layer.offset)||0)/100;
      // Resolve collisions across every visible layer, including text retained from previous scenes.
      const regionAt=y=>({top:y-fontSize*.98,bottom:y+(shown.length-1)*lineH+fontSize*.38+(layer.underline?fontSize*.62:0)});
      const desiredY=baseY,minY=h*.105+fontSize,maxY=h*.89-(shown.length-1)*lineH-fontSize*.38;
      const candidates=[desiredY,...Array.from({length:9},(_,i)=>minY+(Math.max(0,maxY-minY)*i/8))].filter(y=>y>=minY&&y<=maxY).sort((a,b)=>Math.abs(a-desiredY)-Math.abs(b-desiredY));
      const collides=box=>occupiedTextRegions.some(other=>box.top<other.bottom+h*.018&&box.bottom>other.top-h*.018);
      const safeY=candidates.find(y=>!collides(regionAt(y)));
      if(safeY!==undefined)baseY=safeY;
      else if(candidates.length){baseY=candidates.reduce((best,y)=>{const box=regionAt(y),score=occupiedTextRegions.reduce((sum,other)=>sum+Math.max(0,Math.min(box.bottom,other.bottom)-Math.max(box.top,other.top)),0);return score<best.score?{y,score}:best;},{y:candidates[0],score:Infinity}).y;}
      occupiedTextRegions.push(regionAt(baseY));
      const anchorX=align==="right"?w-margin:align==="left"?margin:w/2;
      ctx.textAlign=align;ctx.textBaseline="alphabetic";
      const motion=layer.motion||"from-right",p=Math.max(0,Math.min(1,layerElapsed/.9)),ease=1-Math.pow(1-p,3);
      // layer delay was applied before measuring and revealing the text.
      const autoTextMotions=["from-right","from-left","from-bottom","fade","from-top","from-bottom-left","from-top-right","scale-in"];
      const resolvedMotion=motion==="auto"?autoTextMotions[(activeStoryIndex*3+(layer.layerIndex||0)*5)%autoTextMotions.length]:motion;
      const enterAlpha=resolvedMotion==="fade"?p:1;
      const enterDx=resolvedMotion==="from-right"?(1-ease)*(w+maxWidth):resolvedMotion==="from-left"?-(1-ease)*(w+maxWidth):resolvedMotion==="from-bottom-left"?-(1-ease)*(w*.65+maxWidth):resolvedMotion==="from-top-right"?(1-ease)*(w*.65+maxWidth):0;
      const enterDy=resolvedMotion==="from-top"||resolvedMotion==="from-top-right"?-(1-ease)*(h*.35+blockHeight):resolvedMotion==="from-bottom"||resolvedMotion==="from-bottom-left"?(1-ease)*(h*.35+blockHeight):0;
      const exitMode=layer.exit||"stay",exitElapsed=elapsed-exitAt,exitProgress=exitMode==="stay"?0:Math.max(0,Math.min(1,exitElapsed/.7)),exitEase=1-Math.pow(1-exitProgress,3);
      const exitDx=exitMode==="right"?exitEase*(w+maxWidth):exitMode==="left"?-exitEase*(w+maxWidth):0;
      const exitDy=exitMode==="top"?-exitEase*(h*.45+blockHeight):exitMode==="bottom"?exitEase*(h*.45+blockHeight):0;
      const exitAlpha=exitMode==="fade"?1-exitProgress:1;
      const fadeOut=isCurrent?Math.max(0,Math.min(1,(sceneDuration-elapsed)/.28)):1;
      ctx.globalAlpha=Math.min(enterAlpha,exitAlpha,fadeOut);ctx.translate(enterDx+exitDx,enterDy+exitDy);if(resolvedMotion==="scale-in"){const scale=.72+.28*ease;ctx.translate(anchorX,baseY);ctx.scale(scale,scale);ctx.translate(-anchorX,-baseY);}
      if(layer.frame){const frameTop=h*.065,frameBottom=h*.955,frameLeft=w*.085,frameRight=w*.915;ctx.save();ctx.shadowBlur=0;ctx.strokeStyle=layer.color||"#ffffff";ctx.globalAlpha*=.72;ctx.lineWidth=Math.max(1.2,1.5*sf);ctx.strokeRect(frameLeft,frameTop,frameRight-frameLeft,frameBottom-frameTop);if(layer.frameTitle){ctx.font="600 "+Math.max(13,fontSize*.38)+"px "+activeFont;ctx.textAlign="left";ctx.textBaseline="middle";const labelW=ctx.measureText(layer.frameTitle).width+fontSize*.55;ctx.fillStyle="rgba(8,13,25,.72)";ctx.fillRect(frameLeft+fontSize*.28,frameTop-fontSize*.1,labelW,fontSize*.45);ctx.fillStyle=layer.color||"#ffffff";ctx.fillText(layer.frameTitle,frameLeft+fontSize*.55,frameTop+fontSize*.12);}ctx.restore();}
      // Outline automatic text so it stays legible over both dark shadows and bright highlights.
      ctx.lineJoin="round";ctx.lineWidth=Math.max(2.5*sf,fontSize*.075);ctx.strokeStyle="rgba(4,9,18,.94)";
      const drawReadableLine=(text,x,y)=>{ctx.strokeText(text,x,y,maxWidth);ctx.fillText(text,x,y,maxWidth);};
      if(layer.orientation==="vertical"){ctx.save();ctx.translate(anchorX,baseY);ctx.rotate(Math.PI/2);shown.forEach((text,i)=>drawReadableLine(text,-i*lineH,0));ctx.restore();}else{shown.forEach((text,i)=>drawReadableLine(text,anchorX,baseY+i*lineH));}
      if(layer.underline){const underlineWait=motion==="none"?0:.9,underlineProgress=Math.max(0,Math.min(1,(layerElapsed-underlineWait)/.55));if(underlineProgress>0){const measured=shown.map(text=>Math.min(maxWidth,ctx.measureText(text).width));const longest=Math.max(0,...measured);const lineW=Math.max(fontSize*.55,longest*(Number(layer.underlineWidth)||.7));const underlineAlign=layer.underlineAlign&&layer.underlineAlign!=="match"?layer.underlineAlign:align;const lineX=underlineAlign==="right"?w-margin-lineW:underlineAlign==="left"?margin:(w-lineW)/2;const lineY=baseY+(shown.length-1)*lineH+Math.max(22*sf,fontSize*.62);ctx.save();ctx.globalAlpha*=underlineProgress;ctx.shadowBlur=0;if(layer.underlineColor==="nava-gradient"){const gradient=ctx.createLinearGradient(lineX,lineY,lineX+lineW,lineY);gradient.addColorStop(0,"#e5b85e");gradient.addColorStop(.48,"#25caff");gradient.addColorStop(.82,"#2878ff");gradient.addColorStop(1,"#e5b85e");ctx.strokeStyle=gradient;}else{ctx.strokeStyle=layer.underlineColor||"#ffffff";}ctx.lineWidth=(Number(layer.underlineThickness)||4)*sf;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(lineX,lineY);ctx.lineTo(lineX+lineW*underlineProgress,lineY);ctx.stroke();ctx.restore();}}
      ctx.restore();
    });
    ctx.restore();
    if(!skipTransition&&story.length>1&&activeStoryIndex>0){
      let sceneStart=0;for(let i=0;i<activeStoryIndex;i++)sceneStart+=Number(story[i].duration)||0;
      const transition=activeStory.transition||"cut",transitionDuration=.72;
      if(transition!=="cut"&&storyLocal<transitionDuration){
        const progress=Math.max(0,Math.min(1,storyLocal/transitionDuration));transitionBuffers(w,h);
        const currentCtx=transitionCurrentCanvas.getContext("2d"),previousCtx=transitionPreviousCanvas.getContext("2d");
        currentCtx.clearRect(0,0,w,h);currentCtx.drawImage(canvas,0,0,w,h);
        drawFrame(Math.max(0,sceneStart-.001),story,duration,true);
        previousCtx.clearRect(0,0,w,h);previousCtx.drawImage(canvas,0,0,w,h);
        ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.filter="none";ctx.clearRect(0,0,w,h);
        if(transition==="fade"){
          ctx.drawImage(transitionPreviousCanvas,0,0,w,h);ctx.globalAlpha=progress;ctx.drawImage(transitionCurrentCanvas,0,0,w,h);ctx.globalAlpha=1;
        }else if(transition==="slide-left"||transition==="slide-right"){
          const direction=transition==="slide-left"?1:-1;ctx.drawImage(transitionPreviousCanvas,-direction*progress*w,0,w,h);ctx.drawImage(transitionCurrentCanvas,direction*(1-progress)*w,0,w,h);
        }else if(transition==="zoom"){
          ctx.drawImage(transitionPreviousCanvas,0,0,w,h);const scale=.84+.16*progress;ctx.globalAlpha=progress;ctx.drawImage(transitionCurrentCanvas,(w-w*scale)/2,(h-h*scale)/2,w*scale,h*scale);ctx.globalAlpha=1;
        }else if(transition==="page-turn"){
          // A single-photo page: reveal the next page underneath while the previous sheet curls away.
          ctx.drawImage(transitionCurrentCanvas,0,0,w,h);
          const pageWidth=Math.max(0,w*(1-progress)),strips=48,stripWidth=w/strips;
          if(pageWidth>0){
            for(let i=0;i<strips;i++){
              const t=(i+.5)/strips;
              const sourceX=i*stripWidth,sourceW=Math.min(stripWidth,w-sourceX),fold=1-progress;
              const destX=sourceX*fold,destW=sourceW*fold;
              const curl=Math.sin(t*Math.PI)*Math.sin(progress*Math.PI)*h*.035;
              ctx.drawImage(transitionPreviousCanvas,sourceX,0,sourceW,h,destX,curl,destW,h);
            }
            const edge=pageWidth;
            const shadow=ctx.createLinearGradient(Math.max(0,edge-42),0,Math.min(w,edge+34),0);shadow.addColorStop(0,"rgba(0,0,0,.02)");shadow.addColorStop(.48,"rgba(0,0,0,.38)");shadow.addColorStop(.78,"rgba(0,0,0,.16)");shadow.addColorStop(1,"rgba(255,255,255,.22)");ctx.fillStyle=shadow;ctx.fillRect(Math.max(0,edge-42),0,76,h);
            ctx.strokeStyle="rgba(255,255,255,.58)";ctx.lineWidth=Math.max(1.5,w*.0022);ctx.beginPath();ctx.moveTo(edge,0);ctx.quadraticCurveTo(edge-18,h*.5,edge,h);ctx.stroke();
          }
        }
      }
    }
  }
  const previewSoundNodes=[];
  function stopSoundNodes(){while(previewSoundNodes.length){const node=previewSoundNodes.pop();try{node.stop(0);}catch(_){}}}
  function collectVideoSoundEvents(story){
    let cursor=0;const events=[];
    (Array.isArray(story)?story:[]).forEach(scene=>{
      // Execute NAVI's explicit sound decision for every scene, including
      // graphic-only scenes. Never infer a cue from a transition or invent one.
      if(scene.imageSound&&scene.imageSound!=="none"){
        const requestedDelay=Number(scene.imageSoundDelay);
        const delay=Number.isFinite(requestedDelay)?Math.max(0,Math.min(requestedDelay,Number(scene.duration)||0)):0;
        events.push({type:scene.imageSound,time:cursor+delay,source:"navi-image-sound",reason:String(scene.imageSoundReason||"").slice(0,180)});
      }
      (scene.layers||[]).forEach(layer=>{
        if(layer.sound&&layer.sound!=="none")events.push({type:layer.sound,time:cursor+(Number(layer.delay)||0),length:String(layer.text||"").length,wordCount:String(layer.text||"").trim().split(/\s+/).filter(Boolean).length,reveal:layer.reveal||"none"});
      });
      cursor+=Number(scene.duration)||0;
    });
    return events;
  }
  const naviSoundTypeMap={notification:"ui-confirm",alert:"ui-error",glitch:"ui-glitch",computer:"computer-noise-1",web:"digital-blip",virtual:"digital-rise",social:"digital-two-tone",ai:"digital-power",robot:"computer-noise-2",network:"digital-two-tone",message:"ui-click"};
  const naviSoundBuffers=new Map();
  let naviSoundManifestPromise=null;
  async function preloadNaviSoundEffects(story){
    if(!audioContext)return;
    const requested=[...new Set(collectVideoSoundEvents(story).map(event=>naviSoundTypeMap[event.type]).filter(Boolean))].filter(id=>!naviSoundBuffers.has(id));
    if(!requested.length)return;
    try{
      naviSoundManifestPromise ||= fetch(new URL("assets/navi-sounds/manifest.json",document.baseURI)).then(response=>{if(!response.ok)throw new Error("NAVI sound manifest unavailable");return response.json();});
      const manifest=await naviSoundManifestPromise;
      await Promise.all(requested.map(async id=>{
        const item=manifest?.sounds?.find(sound=>sound?.id===id);
        if(!item?.path)throw new Error("NAVI sound asset missing: "+id);
        const response=await fetch(new URL(item.path,document.baseURI));
        if(!response.ok)throw new Error("NAVI sound download failed: "+id);
        const buffer=await audioContext.decodeAudioData(await response.arrayBuffer());
        naviSoundBuffers.set(id,buffer);
      }));
    }catch(error){console.warn("NAVI sound asset fallback:",error?.message||error);}
  }
  function scheduleSoundEffects(story,destination,startAt,offset=0){
    if(!audioContext||!destination)return;
    const events=collectVideoSoundEvents(story);
    const readyEvents=events.filter(event=>event.time>=offset-.01);
    const transitionEvents=readyEvents.filter(event=>event.source==="navi-image-sound");
    const otherEvents=readyEvents.filter(event=>event.source!=="navi-image-sound").slice(0,48);
    [...transitionEvents,...otherEvents].sort((a,b)=>a.time-b.time).forEach(event=>{
      const at=startAt+Math.max(0,event.time-offset);
      const assetId=naviSoundTypeMap[event.type],assetBuffer=assetId&&naviSoundBuffers.get(assetId);
      if(assetBuffer){const source=audioContext.createBufferSource(),gain=audioContext.createGain();source.buffer=assetBuffer;gain.gain.setValueAtTime(event.source==="navi-image-sound"?.72:.48,at);source.connect(gain);gain.connect(destination);source.start(at);const maxDuration=(event.type==="computer"||event.type==="robot")?1.8:assetBuffer.duration;source.stop(at+Math.min(assetBuffer.duration,maxDuration));previewSoundNodes.push(source);return;}
      const makeTone=(frequency,endFrequency,offset,duration,volume,wave="sine")=>{
        const osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type=wave;osc.frequency.setValueAtTime(frequency,at+offset);if(endFrequency)osc.frequency.exponentialRampToValueAtTime(Math.max(30,endFrequency),at+offset+duration);gain.gain.setValueAtTime(.0001,at+offset);gain.gain.exponentialRampToValueAtTime(volume,at+offset+.012);gain.gain.exponentialRampToValueAtTime(.0001,at+offset+duration);osc.connect(gain);gain.connect(destination);osc.start(at+offset);osc.stop(at+offset+duration+.03);previewSoundNodes.push(osc);
      };
      if(event.type==="impact")makeTone(125,48,0,.38,.42,"sine");
      else if(event.type==="sparkle"){makeTone(1150,1950,0,.55,.13);makeTone(1720,2400,.06,.43,.08);}
      else if(event.type==="whoosh"){
        const length=Math.ceil(audioContext.sampleRate*.7),buffer=audioContext.createBuffer(1,length,audioContext.sampleRate),data=buffer.getChannelData(0);
        for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/length);
        const src=audioContext.createBufferSource(),filter=audioContext.createBiquadFilter(),gain=audioContext.createGain();filter.type="highpass";filter.frequency.value=550;gain.gain.setValueAtTime(.0001,at);gain.gain.linearRampToValueAtTime(.2,at+.24);gain.gain.linearRampToValueAtTime(.0001,at+.7);src.buffer=buffer;src.connect(filter);filter.connect(gain);gain.connect(destination);src.start(at);src.stop(at+.72);previewSoundNodes.push(src);
      }else if(event.type==="page-turn"){
        const length=Math.ceil(audioContext.sampleRate*.72),buffer=audioContext.createBuffer(1,length,audioContext.sampleRate),data=buffer.getChannelData(0);
        for(let i=0;i<length;i++){const p=i/length;data[i]=(Math.random()*2-1)*Math.sin(Math.PI*p)*(.72-.25*p)+Math.sin(2*Math.PI*(180-95*p)*i/audioContext.sampleRate)*Math.sin(Math.PI*p)*.16;}
        const src=audioContext.createBufferSource(),filter=audioContext.createBiquadFilter(),gain=audioContext.createGain();filter.type="bandpass";filter.frequency.value=760;filter.Q.value=.55;gain.gain.setValueAtTime(.0001,at);gain.gain.linearRampToValueAtTime(.55,at+.09);gain.gain.linearRampToValueAtTime(.0001,at+.72);src.buffer=buffer;src.connect(filter);filter.connect(gain);gain.connect(destination);src.start(at);src.stop(at+.74);previewSoundNodes.push(src);
      }else if(event.type==="type"){
        const units=event.reveal==="word"?Math.max(1,event.wordCount||1):Math.max(1,event.length||1);
        const count=event.reveal==="none"?4:Math.min(80,units);
        const interval=event.reveal==="word"?1/1.8:event.reveal==="char"?1/8:.16;
        for(let i=0;i<count;i++)makeTone(1750,1380,i*interval,.022,.038,"square");
      }else if(event.type==="pop")makeTone(520,190,0,.19,.14,"triangle");
      else if(event.type==="click")makeTone(1050,520,0,.055,.10,"square");
      else if(event.type==="shutter"){makeTone(2300,720,0,.11,.10,"square");makeTone(420,180,.025,.12,.045,"triangle");}
      else if(event.type==="chime"){makeTone(980,1580,0,.42,.12,"sine");makeTone(1480,2140,.07,.34,.065,"sine");}
      else if(event.type==="rustle"){makeTone(760,280,0,.28,.11,"triangle");makeTone(420,170,.04,.32,.055,"sine");}
      else if(naviSoundTypeMap[event.type])makeTone(760,420,0,.16,.10,"sine");
    });
  }
  function stopPreview(){if(previewFrame)cancelAnimationFrame(previewFrame);previewFrame=0;previewing=false;previewLoopIndex=0;previewStoryForLoop=[];stopSoundNodes();if(musicElement){musicElement.pause();musicElement.loop=false;}if(audioContext&&musicGain&&previewMasterGain){try{musicGain.disconnect(previewMasterGain);}catch(_){}}}
  function animate(now){if(!previewing)return;if(!startedAt)startedAt=now;const duration=Math.max(.01,totalDuration()),elapsed=Math.max(0,(now-startedAt)/1000),loopIndex=Math.floor((previewOffset+elapsed)/duration);if(loopIndex!==previewLoopIndex){previewLoopIndex=loopIndex;if(audioContext&&previewMasterGain&&previewStoryForLoop.length){stopSoundNodes();scheduleSoundEffects(previewStoryForLoop,previewMasterGain,audioContext.currentTime+.08,0);}}if(now-(animate.lastFrame||0)>=33){const t=(previewOffset+elapsed)%duration;drawFrame(t);animate.lastFrame=now;}previewFrame=requestAnimationFrame(animate); }
  async function startPreviewAudio(story){
    const hasEffects=collectVideoSoundEvents(story).length>0;
    if(!musicElement&&!hasEffects)return;
    const AudioContextClass=window.AudioContext||window.webkitAudioContext;
    if(!AudioContextClass)return;
    if(!audioContext||audioContext.state==="closed")audioContext=new AudioContextClass();
    if(!previewMasterGain){previewMasterGain=audioContext.createGain();previewMasterGain.connect(audioContext.destination);}
    previewMasterGain.gain.setValueAtTime(previewMuted?0:1,audioContext.currentTime);
    await audioContext.resume();
    await preloadNaviSoundEffects(story);
    if(hasEffects)scheduleSoundEffects(story,previewMasterGain,audioContext.currentTime+.035,previewOffset);
    if(musicElement){
      if(!audioSource||!musicGain){
        audioSource=audioContext.createMediaElementSource(musicElement);
        musicGain=audioContext.createGain();
        audioSource.connect(musicGain);
      }
      musicGain.connect(previewMasterGain);
      musicGain.gain.setValueAtTime(Math.max(0,Number(musicVolume.value)/100),audioContext.currentTime);
      musicElement.loop=true;
      const duration=Number(musicElement.duration);
      const offset=Math.max(0,Number(previewOffset)||0);
      try{musicElement.currentTime=Number.isFinite(duration)&&duration>0?offset%duration:offset;}catch(_){musicElement.currentTime=0;}
      await musicElement.play();
    }
  }
  async function preview(){if(bookTestMode){say("حالت آزمایش کتاب فعال است؛ برای پیش‌نمایش عادی، «خروج از تست» را بزن.");return;}if(!scenes.length&&!storyData().length&&!titleInput.value.trim()&&!subtitleInput.value.trim()&&!textInput?.value.trim()){say("برای پیش‌نمایش، یک صحنه متنی یا عکس اضافه کن؛ عنوان و نام اختیاری‌اند.");return;}stopPreview();const previewStory=storyData();await preloadVideoFonts(previewStory);await preloadNaviIllustrations(previewStory);await prepareDepthMotion(previewStory);previewStoryForLoop=previewStory;previewLoopIndex=0;startedAt=0;animate.lastFrame=0;previewing=true;resize();drawFrame(previewOffset,previewStory,totalDuration());startPreviewAudio(previewStory).catch(error=>{console.warn("NAVA preview audio:",error);say("پیش‌نمایش تصویر فعال است؛ پخش موسیقی در این مرورگر ممکن نشد.");});previewFrame=requestAnimationFrame(animate);say(scenes.length?"پیش‌نمایش تصویر و صدای ویدئو فعال است.":"پیش‌نمایش تصویر و صدای ویدئوی متن‌محور فعال است.");}
  function updateReady(){const ready=scenes.length>0||storyData().length>0||!!(titleInput.value.trim()||subtitleInput.value.trim()||textInput?.value.trim());previewBtn.disabled=!ready;renderBtn.disabled=!ready||!window.MediaRecorder||!canvas.captureStream;say(scenes.length?scenes.length+" تصویر/گیف آماده تدوین است.":ready?"ویدیوی متن‌محور آماده ساخت است.":"عکس، گیف یا متن ویدئو را وارد کن.");}
  const handleImageSelection=source=>{
    const skipNaviAnalysis=source?.skipNaviAnalysis===true;
    const files=Array.from(source.files||[]);if(!files.length)return;source.value="";
    if(activeBuildMode()==="navi"&&files.length>6){say("برای ساخت با ناوی حداکثر ۶ عکس انتخاب کن تا همه آن‌ها تحلیل شوند.");imageInput.value="";return;}
    if(files.length>20){say("حداکثر ۲۰ عکس می‌توانی انتخاب کنی.");imageInput.value="";return;}
    const imageExtension=/\.(avif|bmp|gif|heic|heif|jpe?g|png|svg|webp)$/i;
    const invalid=files.find(f=>(!(f.type||"").toLowerCase().startsWith("image/")&&!imageExtension.test(f.name||""))||f.size>20*1024*1024);
    if(invalid){say("هر فایل باید تصویر معتبر و حداکثر ۲۰ مگابایت باشد: "+invalid.name);imageInput.value="";return;}
    scenes.forEach(disposeNaviAsset);scenes=[];stopPreview();
    sceneList.textContent="در حال بارگذاری "+files.length+" تصویر…";
    say("در حال خواندن عکس‌ها و GIFهای انتخاب‌شده…");
    Promise.all(files.map(file=>new Promise((resolve,reject)=>{
      const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{
        if(!(img.naturalWidth>0&&img.naturalHeight>0)){URL.revokeObjectURL(url);reject(new Error("تصویر قابل‌خواندن نیست: "+file.name));return;}
        // Downsample oversized camera photos once at import. The editor and final
        // render then reuse this decoded surface instead of repeatedly handling
        // multi-megapixel originals on every frame.
        // Keep animated GIFs as decoded Image elements: copying them to a canvas
        // here would freeze the first frame and silently discard their animation.
        const isGif=file.type==="image/gif"||/\.gif$/i.test(file.name||"");
        if(isGif){resolve({file,url,image:img,animated:true});return;}
        // Downsample oversized still images once at import. Animated GIFs bypass
        // this path so the browser can advance their frames during preview/export.
        const maxEdge=isLowPowerDevice()?1280:1920,scale=Math.min(1,maxEdge/Math.max(img.naturalWidth,img.naturalHeight));
        if(scale<1){
          const width=Math.max(1,Math.round(img.naturalWidth*scale)),height=Math.max(1,Math.round(img.naturalHeight*scale));
          const optimized=document.createElement("canvas");optimized.width=width;optimized.height=height;
          const optimizedCtx=optimized.getContext("2d",{alpha:false});
          if(optimizedCtx){optimizedCtx.drawImage(img,0,0,width,height);optimized.naturalWidth=width;optimized.naturalHeight=height;optimized.complete=true;resolve({file,url,image:optimized,animated:false});}
          else resolve({file,url,image:img,animated:false});
        }else resolve({file,url,image:img,animated:false});
      };
      img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("خواندن تصویر ناموفق بود: "+file.name));};
      img.src=url;
    }))).then(items=>{
      scenes=items;resize();renderSceneList();refreshScenePhotoOptions();if(activeBuildMode()==="navi"&&storyCards().length){const card=storyCards()[0],gallery=card.querySelector("[data-story-image-gallery]");if(gallery)gallery.dataset.selectedIds=scenes.map(photoId).join(",");const mode=card.querySelector("[data-scene-content-mode]");if(mode)mode.value=card.querySelector("[data-layer-text]")?.value.trim()?"mixed":"image";refreshScenePhotoOptions();const label=$("navaVideoNaviPhotosLabel");if(label)label.textContent=scenes.length+" تصویر و GIF آماده شد.";}drawFrame(0);updateReady();
      saveModeState(activeBuildMode());say(items.length+" تصویر و GIF بارگذاری شد؛ حالا می‌توانی آن‌ها را به صحنه‌ها اضافه کنی.");
      if(activeBuildMode()==="navi"&&!skipNaviAnalysis)analyzeNaviVideoImages(items).then(()=>{if(activeBuildMode()==="navi"&&scenes===items)saveModeState("navi");say(items.length+" تصویر/گیف جداگانه تحلیل شد؛ گزارش و پالت رنگ هر مورد آماده است.");}).catch(error=>{naviVideoAnalysisReady=false;naviVisionImages=[];const panel=ensureNaviImageAnalysisPanel();if(panel){panel.hidden=false;const failure=document.createElement("p");failure.className="nava-video-analysis-error";failure.textContent=error.message+" عکس‌ها را دوباره انتخاب کن تا تحلیل تکرار شود.";panel.append(failure);}say(error.message||"تحلیل عکس‌ها ناموفق بود.");});
    }).catch(e=>{sceneList.textContent="بارگذاری عکس ناموفق بود؛ دوباره انتخاب کن.";say(e.message||"خواندن عکس‌ها ناموفق بود.");});
  };
  const canvasLabDetails=$("navaVideoCanvasLab"),canvasLabFrame=$("navaVideoCanvasLabFrame");
  canvasLabDetails?.addEventListener("toggle",()=>{
    if(canvasLabDetails.open&&canvasLabFrame&&!canvasLabFrame.src)canvasLabFrame.src=canvasLabFrame.dataset.src||"navi-first-frame-lab.html?embed=video&v=20261231-lesson-coverage-audit-24";
  });
  // The main NAVI button invokes the already isolated Canvas renderer while the
  // optional lab stays closed. Do not navigate or require the transfer button.
  async function loadNaviBaseEngine(){
    if(!canvasLabFrame)throw Error("موتور تصویر پایه در دسترس نیست؛ صفحه را تازه‌سازی کن.");
    const getEngine=()=>{try{return canvasLabFrame.contentWindow?.NavaFirstFrameLab;}catch(_){return null;}};
    if(getEngine()?.generate)return getEngine();
    return new Promise((resolve,reject)=>{
      let timer;
      const clean=()=>{clearTimeout(timer);canvasLabFrame.removeEventListener("load",ready);canvasLabFrame.removeEventListener("error",failed);};
      const ready=()=>{const engine=getEngine();if(!engine?.generate)return;clean();resolve(engine);};
      const failed=()=>{clean();reject(Error("بارگذاری موتور تصویر پایه ناموفق بود."));};
      canvasLabFrame.addEventListener("load",ready);
      canvasLabFrame.addEventListener("error",failed);
      timer=setTimeout(failed,15000);
      canvasLabFrame.loading="eager";
      if(!canvasLabFrame.getAttribute("src"))canvasLabFrame.src=canvasLabFrame.dataset.src||"navi-first-frame-lab.html?embed=video&v=20261231-lesson-coverage-audit-23";
      ready();
    });
  }
  async function prepareNaviBaseImage(brief){
    const previous=scenes;
    const validRun=()=>activeBuildMode()==="navi"&&scenes===previous&&String(briefInput?.value||"").trim()===brief;
    const engine=await loadNaviBaseEngine();
    if(!validRun())return false;
    const generated=await engine.generate(brief,message=>{if(validRun())resultStatusNavi(message);});
    if(!validRun())return false;
    const blob=generated?.blob,vision=generated?.visionImage;
    if(!blob||blob.type!=="image/png"||blob.size<24||blob.size>8*1024*1024||vision?.mimeType!=="image/jpeg"||!vision.data)throw Error("تصویر طراحی‌شده ناقص است؛ به صحنه‌ای اضافه نشد.");
    const file=new File([blob],"navi-designed-image.png",{type:"image/png"}),url=URL.createObjectURL(file),img=new Image();
    try{
      await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error("خواندن تصویر طراحی‌شده ناموفق بود."));img.src=url;});
      if(!validRun()){URL.revokeObjectURL(url);return false;}
      if(img.naturalWidth!==1000||img.naturalHeight!==1000)throw Error("اندازه تصویر طراحی‌شده معتبر نیست.");
      // Commit only a fully rendered/decoded image. Retain any old image until
      // successful generation, and never replace user-selected photos.
      const item={file,url,image:img,animated:false,generatedByNavi:true,generatedPrompt:brief,baseCode:typeof generated.baseCode==="string"?generated.baseCode:"",motionRegions:Array.isArray(generated.motionRegions)?generated.motionRegions:[],analysis:{report:"تصویر اختصاصی NAVI. طرح اولیه و موجودی: "+String(generated.inventory||"").slice(0,1800),visionImage:vision}};
      stopPreview();
      previous.forEach(disposeNaviAsset);
      scenes=[item];++naviAnalysisRun;naviVisionImages=[vision];naviVideoAnalysisReady=true;
      const first=storyCards()[0],gallery=first?.querySelector("[data-story-image-gallery]"),mode=first?.querySelector("[data-scene-content-mode]");
      if(gallery)gallery.dataset.selectedIds=photoId(item);
      if(mode)mode.value=first.querySelector("[data-layer-text]")?.value.trim()?"mixed":"image";
      const label=$("navaVideoNaviPhotosLabel");if(label)label.textContent="تصویر اختصاصی توسط NAVI طراحی و به صحنه اضافه شد.";
      renderSceneList();refreshScenePhotoOptions();resize();drawFrame(0);updateReady();saveModeState("navi");
      resultStatusNavi("تصویر اختصاصی NAVI آماده شد؛ طراحی صحنه‌ها به‌صورت خودکار ادامه دارد…");
      return true;
    }catch(error){if(!scenes.some(asset=>asset.url===url))URL.revokeObjectURL(url);throw error;}
  }
  window.addEventListener("message",event=>{
    if(event.origin!==location.origin||event.source!==canvasLabFrame?.contentWindow||event.data?.type!=="nava-canvas-video-image")return;
    const blob=event.data.blob;
    const acknowledge=(success,message)=>event.source.postMessage({type:"nava-canvas-video-image-ack",success,message},location.origin);
    if(!blob||typeof blob.size!=="number"||blob.size<24||blob.size>8*1024*1024||blob.type!=="image/png"){
      acknowledge(false,"فایل تصویر پایه معتبر نیست یا از سقف ۸ مگابایت بیشتر است.");
      return;
    }
    const currentFiles=scenes.map(item=>item.file).filter(Boolean);
    if(activeBuildMode()==="navi"&&currentFiles.length+1>6){
      acknowledge(false,"برای حفظ عکس‌های فعلی، انتقال انجام نشد؛ در حالت NAVI حداکثر ۶ تصویر قابل استفاده است.");
      return;
    }
    if(currentFiles.length+1>20){
      acknowledge(false,"با حفظ عکس‌های فعلی، تعداد تصاویر از سقف ۲۰ بیشتر می‌شود.");
      return;
    }
    try{
      const file=new File([blob],"navi-first-frame.png",{type:"image/png"});
      handleImageSelection({files:[...currentFiles,file],value:""});
      acknowledge(true,"تصویر پایه به فهرست تصاویر اضافه شد؛ عکس‌های قبلی نیز حفظ و دوباره تحلیل می‌شوند.");
    }catch(error){
      acknowledge(false,"افزودن تصویر به استودیو ناموفق بود: "+String(error?.message||error));
    }
  });
  imageInput.addEventListener("change",()=>handleImageSelection(imageInput));gifInput?.addEventListener("change",()=>handleImageSelection(gifInput));
  // A Canvas Lab handoff is a single still image. Reuse the normal scene-import
  // pipeline, but skip redundant NAVI vision analysis for an image already drawn locally.
  try{
    const pendingCanvasImage=sessionStorage.getItem("nava_canvas_video_import_v1");
    if(pendingCanvasImage){
      sessionStorage.removeItem("nava_canvas_video_import_v1");
      fetch(pendingCanvasImage).then(response=>{if(!response.ok)throw new Error("خواندن تصویر طراحی‌شده ناموفق بود.");return response.blob();}).then(blob=>{
        if(!blob.type.startsWith("image/"))throw new Error("فایل منتقل‌شده تصویر معتبر نیست.");
        const file=new File([blob],"nava-canvas-design."+(blob.type==="image/jpeg"?"jpg":"png"),{type:blob.type});
        handleImageSelection({files:[file],value:"",skipNaviAnalysis:true});
        say("تصویر Canvas به ورودی استودیوی ویدیو منتقل شد؛ حالا می‌توانی آن را در صحنه‌ها استفاده کنی.");
      }).catch(error=>{console.warn("NAVA Canvas-to-video import:",error);say(error.message||"انتقال تصویر Canvas به ویدیو ناموفق بود.");});
    }
  }catch(error){console.warn("NAVA Canvas-to-video handoff unavailable:",error);}

  musicInput.addEventListener("change",()=>{const file=musicInput.files&&musicInput.files[0];if(!file)return;if(!file.type.startsWith("audio/")){say("فایل صوتی معتبر انتخاب کن.");musicInput.value="";return;}if(musicUrl)URL.revokeObjectURL(musicUrl);musicUrl=URL.createObjectURL(file);musicFile=file;if(!musicElement){musicElement=new Audio();musicElement.preload="auto";musicElement.loop=false;}musicElement.src=musicUrl;if(activeBuildMode()==="navi"){const label=$("navaVideoNaviMusicLabel");if(label)label.textContent="موسیقی انتخاب شد: "+file.name;}saveModeState(activeBuildMode());say("موسیقی آماده است.");});
  [titleInput,subtitleInput,formatInput,motionInput,textInput,wordMotionInput,wordSpeedInput,durationInput].filter(Boolean).forEach(el=>el.addEventListener("input",()=>{resize();drawFrame(0);updateReady();}));
  previewBtn.addEventListener("click",preview);
  bookTestRunBtn?.addEventListener("click",()=>{
    const testCode="BOOK-2026";
    if(testCode!=="BOOK-2026")return;
    stopPreview();bookTestMode=true;resize();drawFrame(0);
    if(bookTestExitBtn)bookTestExitBtn.hidden=false;
    say("تست موفق: گرگ مستقیماً با Canvas رسم شد؛ بدون عکس آماده و بدون ساخت ویدئو.");
  });
  bookTestExitBtn?.addEventListener("click",()=>{
    bookTestMode=false;bookTestExitBtn.hidden=true;resize();drawFrame(0);
    say("از حالت آزمایش خارج شدی؛ پیش‌نمایش عادی ویدئو آماده است.");
  });
  const previewMuteBtn=$("navaVideoPreviewMute");previewMuteBtn?.addEventListener("click",()=>{previewMuted=!previewMuted;if(audioContext&&previewMasterGain)previewMasterGain.gain.setTargetAtTime(previewMuted?0:1,audioContext.currentTime,.015);previewMuteBtn.textContent=previewMuted?"وصل صدا":"قطع صدا";previewMuteBtn.setAttribute("aria-pressed",String(previewMuted));previewMuteBtn.setAttribute("aria-label",previewMuted?"وصل صدای پیش‌نمایش":"قطع صدای پیش‌نمایش");});
  if(storyList){
    const refreshStory=()=>{storyCards().forEach((card,i)=>{card.querySelector(".nava-video-story-card-head strong").textContent="صحنه "+(i+1);card.querySelector("[data-remove-story]").disabled=storyCards().length===1;});resize();drawFrame(0);updateReady();};
    addStoryBtn?.addEventListener("click",()=>{const card=document.createElement("article");card.className="nava-video-story-card";card.setAttribute("data-story-scene","");card.innerHTML='<div class="nava-video-story-card-head"><strong></strong><button type="button" data-remove-story>حذف صحنه</button></div><div class="nava-video-text-layers">'+layerMarkup(1)+'</div><button class="nava-video-add-layer" type="button" data-add-layer>＋ افزودن لایه متن</button><details class="nava-video-scene-design"><summary>پس‌زمینه و قاب مستقل صحنه</summary><div class="nava-video-scene-design-grid"><label>پس‌زمینه<select data-scene-background><option value="default" selected>هوشمند / پیش‌فرض</option><option value="gradient">ترکیبی و گرادیانی</option><option value="solid">رنگ یکدست دلخواه</option><option value="black">مشکی</option><option value="light">روشن</option><option value="warm">خاکستری گرم</option></select></label><label>رنگ دلخواه پس‌زمینه<input type="color" data-scene-background-color value="#18243b"></label><label class="nava-video-scene-frame-toggle"><input type="checkbox" data-scene-frame> قاب ظریف مستقل</label><label>شکل قاب<select data-scene-frame-shape><option value="landscape">مستطیل افقی</option><option value="portrait">مستطیل عمودی</option><option value="square">مربع</option></select></label><label>حرکت عکس<select data-photo-motion><option value="" selected>هوشمند و متنوع</option><option value="slow-zoom">زوم به داخل</option><option value="slow-pull">زوم معکوس</option><option value="pan-left">حرکت چپ</option><option value="pan-right">حرکت راست</option><option value="pan-up">حرکت بالا</option><option value="pan-down">حرکت پایین</option><option value="diagonal-in">حرکت مورب به داخل</option><option value="diagonal-out">حرکت مورب به بیرون</option><option value="none">بدون حرکت</option></select></label><label>نوشته گوشه قاب<input type="text" data-scene-frame-title maxlength="32" placeholder="مثلاً NAVA"></label></div></details><div class="nava-video-scene-content-tools"><label>محتوای صحنه<select data-scene-content-mode><option value="text">فقط متن</option><option value="image">فقط عکس</option><option value="mixed" selected>متن و عکس</option></select></label><label>میزان تاری عکس <output data-scene-photo-blur-value>۰</output><input type="range" data-scene-photo-blur min="0" max="12" step="1" value="0"></label></div><div class="nava-video-scene-media"><label>عکس‌های این صحنه <small>(برای انتخاب، روی عکس‌ها بزن)</small><div class="nava-video-photo-gallery" data-story-image-gallery data-selected-ids="" role="group" aria-label="انتخاب عکس‌های این صحنه"></div></label><label>چیدمان عکس‌ها<select data-story-layout><option value="single">تک‌عکس</option><option value="top-bottom">دو عکس از بالا به پایین</option><option value="diagonal-pair">دو عکس اریب</option><option value="diagonal">سه عکس اریب با سایه</option><option value="triptych">سه قاب کنار هم</option><option value="grid">چهارخانه</option><option value="stagger">پلکانی</option><option value="hero-stack">یک قاب بزرگ با قاب‌های کوچک</option><option value="polaroid">قاب‌های شناور</option><option value="free">ترکیب آزاد</option></select></label><details class="nava-video-photo-settings"><summary>تنظیمات چیدمان عکس‌ها</summary><div class="nava-video-photo-setting-grid"><label>اندازه عکس‌ها<select data-photo-scale><option value="0.82">کوچک</option><option value="1" selected>متوسط</option><option value="1.16">بزرگ</option></select></label><label>جایگاه عمودی<select data-photo-y><option value="0.16">بالاتر</option><option value="0.28" selected>وسط</option><option value="0.40">پایین‌تر</option></select></label><label>فاصله و زاویه<select data-photo-spread><option value="0.7">جمع‌وجور</option><option value="1" selected>معمولی</option><option value="1.3">بازتر و چرخش بیشتر</option></select></label></div></details></div><div class="nava-video-story-fields"><label>مدت نمایش (ثانیه)<input type="number" data-story-duration min="0.1" step="0.1" value="4" inputmode="decimal"></label></div>';storyList.append(card);ensureSceneTransitionControl(card);ensureDepthMotionOption(card);card.querySelectorAll("[data-story-layer]").forEach(ensureLayerColorMode);refreshScenePhotoOptions();refreshStory();card.querySelector("[data-layer-text]").focus();});storyList.addEventListener("input",e=>{if(e.target.matches("[data-scene-photo-blur]")){const out=e.target.closest("[data-story-scene]")?.querySelector("[data-scene-photo-blur-value]");if(out)out.textContent=String(e.target.value);}if(e.target.matches("[data-scene-background-color]")){const bg=e.target.closest("[data-story-scene]")?.querySelector("[data-scene-background]");if(bg)bg.value="solid";}refreshStory();});storyList.addEventListener("change",async e=>{if(e.target.matches("[data-scene-content-mode]"))refreshScenePhotoOptions();refreshStory();if(e.target.matches("[data-story-layout]")){const card=e.target.closest("[data-story-scene]");let elapsed=0;for(const prior of storyCards()){if(prior===card)break;const priorImage=!!prior.querySelector("[data-story-image-gallery]")?.dataset.selectedIds;const priorHasText=Array.from(prior.querySelectorAll("[data-layer-text]")).some(el=>el.value.trim());if(priorHasText||priorImage)elapsed+=Number(prior.querySelector("[data-story-duration]")?.value)||4;}requestAnimationFrame(()=>{const targetTime=Math.min(Math.max(0,totalDuration()-.001),elapsed+.015);previewOffset=targetTime;drawFrame(targetTime);});}});
    storyList.addEventListener("click",e=>{const photo=e.target.closest("[data-photo-id]");if(photo){if(photo.disabled)return;const gallery=photo.closest("[data-story-image-gallery]"),ids=new Set((gallery.dataset.selectedIds||"").split(",").filter(Boolean)),id=photo.dataset.photoId;ids.has(id)?ids.delete(id):ids.add(id);gallery.dataset.selectedIds=Array.from(ids).join(",");refreshScenePhotoOptions();refreshStory();const card=photo.closest("[data-story-scene]");let elapsed=0;for(const prior of storyCards()){if(prior===card)break;if(prior.querySelector("[data-layer-text]")?.value.trim()||prior.querySelector("[data-story-image-gallery]")?.dataset.selectedIds)elapsed+=Number(prior.querySelector("[data-story-duration]")?.value)||4;}previewOffset=Math.min(Math.max(0,totalDuration()-.001),elapsed+.015);drawFrame(previewOffset);return;}const add=e.target.closest("[data-add-layer]");if(add){const card=add.closest("[data-story-scene]"),holder=card.querySelector(".nava-video-text-layers");const nextIndex=holder.querySelectorAll("[data-story-layer]").length+1;holder.insertAdjacentHTML("beforeend",layerMarkup(nextIndex));const added=holder.querySelectorAll("[data-story-layer]")[nextIndex-1];const offset=added.querySelector("[data-layer-offset]"),delay=added.querySelector("[data-layer-delay]");if(offset)offset.value=String(Math.min(30,(nextIndex-1)*10));if(delay)delay.value=String(Math.min(6,nextIndex-1));refreshStory();return;}const remove=e.target.closest("[data-remove-layer]");if(remove){const card=remove.closest("[data-story-scene]"),holder=card.querySelector(".nava-video-text-layers");if(holder.querySelectorAll("[data-story-layer]").length>1){remove.closest("[data-story-layer]").remove();holder.querySelectorAll("[data-story-layer]").forEach((el,i)=>el.querySelector(".nava-video-layer-head strong").textContent="لایه متن "+(i+1));refreshStory();}}});$("navaVideoTextPersistence")?.addEventListener("change",()=>drawFrame(0));
    storyList.addEventListener("click",e=>{const btn=e.target.closest("[data-remove-story]");if(btn&&storyCards().length>1){btn.closest("[data-story-scene]").remove();refreshStory();}});
  }
  const sharedOutput=root.querySelector(".nava-video-shared-output");
  root.querySelectorAll("[data-video-tab]").forEach(btn=>btn.addEventListener("click",()=>{root.querySelectorAll("[data-video-tab]").forEach(b=>{const active=b===btn;b.classList.toggle("is-active",active);b.setAttribute("aria-selected",String(active));});root.querySelectorAll(".nava-video-panel").forEach(p=>{const active=p.id===btn.getAttribute("aria-controls");p.hidden=!active;p.classList.toggle("is-active",active);});if(sharedOutput&&btn.dataset.videoTab==="text")root.querySelector("#navaVideoPanelText").append(sharedOutput);}));


  // Legacy structured-plan implementation retained for compatibility with experimental diagnostics; not bound to a production control.
  async function legacyNaviJsonVideoBuild(event){
    if(naviBaseBuildPending||smartAutoBuild||naviGraphicTestMode)return;
    const userBrief=(briefInput?.value||"").trim(),result=$("navaVideoNaviResult"),imageMode=selectedImageMode();
    const normalizedCreativeBrief=userBrief.replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/\s+/g," ");
    const explicitlyNoPhotoText=/(?:بدون\s*متن|هیچ\s*متنی\s*(?:روی\s*ویدئو\s*)?(?:نباشد|نمی‌خوام|نمیخواهم)|متن\s*(?:روی\s*تصویر\s*)?(?:نذار|نگذار|نمایش\s*نده|حذف\s*کن|نمی‌خوام|نمیخواهم))/i.test(normalizedCreativeBrief);
    const explicitlyNoImageSound=/(?:بدون\s*(?:افکت\s*صوتی|افکت\s*صدا|صدای\s*افکت)|(?:افکت\s*صوتی|افکت\s*صدا|صدای\s*عکس‌ها?)\s*(?:نمی‌خوام|نمیخواهم|حذف\s*کن|نباشد|نذار|نگذار)|همه\s*افکت‌های\s*صوتی\s*را\s*حذف)/i.test(normalizedCreativeBrief);
    activeNaviCreativeDefaults={photoText:!explicitlyNoPhotoText,imageSound:!explicitlyNoImageSound};
    activeNaviOriginalBrief=userBrief;
    if(!userBrief&&!scenes.length){result.textContent="ابتدا ایده یا موضوع ویدئو را در کادر درخواست بنویس.";return;}
    if(imageMode==="own"&&!scenes.length&&!naviGraphicTestMode){result.textContent="روش عکس روی «عکس‌های خودم» تنظیم شده؛ ابتدا عکس‌هایت را انتخاب کن یا روش دیگری برگزین.";return;}
    // If no user photo exists, NAVI must draw the real base image before asking
    // for the video plan. A new brief must not reuse a previous generated picture.
    const needsBase=!scenes.length||(scenes.length===1&&scenes[0].generatedByNavi===true&&scenes[0].generatedPrompt!==userBrief);
    if(userBrief&&needsBase){
      const button=event.currentTarget;naviBaseBuildPending=true;if(button)button.disabled=true;
      try{
        resultStatusNavi("عکسی ارائه نشده؛ NAVI خودش تصویر موضوع را طراحی می‌کند…");
        if(!await prepareNaviBaseImage(userBrief))return;
      }catch(error){
        resultStatusNavi("طراحی تصویر اختصاصی NAVI ناموفق بود: "+String(error?.message||"خطای ناشناخته")+"؛ درخواست و تصاویر قبلی حفظ شدند.");
        return;
      }finally{naviBaseBuildPending=false;if(button)button.disabled=false;}
    }
    const brief=(userBrief||"کاربر بریف متنی مشخصی ارائه نکرده است. از مشاهده مستقیم همه عکس‌ها و موسیقی انتخاب‌شده، خودت بهترین ایده، موضوع، روایت، متن فارسی، ترتیب صحنه‌ها، سبک بصری و طراحی موشن را کشف و انتخاب کن. هیچ سؤال یا انتخابی از کاربر نخواه؛ اگر چند برداشت ممکن است، مناسب‌ترین و حرفه‌ای‌ترین برداشت را بر اساس خود تصاویر انتخاب کن. متن‌ها باید اصیل، دقیق و متناسب با محتوای واقعی عکس‌ها باشند و از شعارهای عمومی و متن‌های کلیشه‌ای پرهیز کن.")+"";
    if(scenes.length&&!naviVideoAnalysisReady){result.textContent="ابتدا صبر کن تحلیل همه عکس‌ها کامل شود؛ اگر تحلیلی ناموفق بود عکس مشخص‌شده را دوباره انتخاب کن.";return;}
    const generatedBase=scenes.length===1&&scenes[0].generatedByNavi===true;
    const imageNames=scenes.map((scene,i)=>(i+1)+". "+String(scene.file?.name||("تصویر "+(i+1))).slice(0,120)+"\n"+String(scene.analysis?.report||"تحلیل محلی در دسترس نیست.").slice(0,900));
    // Bound user-authored text and descriptive metadata independently. The actual
    // analyzed image objects are still attached below without alteration.
    const briefForNavi=String(brief||"").slice(0,7000);
    const imageBriefForNavi=imageNames.slice(0,12).map((item)=>item.slice(0,420)).join(" | ").slice(0,5200)
      +(imageNames.length>12?" | "+(imageNames.length-12)+" تصویر دیگر نیز به‌صورت پیوست کامل ارسال شده‌اند.":"");
    const selectedMusicFile=musicFile;
    const musicInfo=selectedMusicFile?selectedMusicFile.name+" ("+selectedMusicFile.type+")":"انتخاب نشده";
    const first=storyCards()[0],gallery=first?.querySelector("[data-story-image-gallery]");
    if(gallery)gallery.dataset.selectedIds=scenes.map(photoId).join(",");
    const contentMode=first?.querySelector("[data-scene-content-mode]");
    if(contentMode)contentMode.value=!scenes.length?"text":"image";
    refreshScenePhotoOptions();
    naviPlanRetryCount=0;smartAutoBuild=true;smartAutoBuildMode="navi";naviAutoRenderPending=false;
    if(typeof window.navaVideoAssistantOpen==="function")window.navaVideoAssistantOpen("در حال بررسی بریف، عکس‌ها و موسیقی و طراحی صحنه‌های ویدئو…");
    resultStatusNavi("ناوی در حال بررسی بریف، عکس‌ها و موسیقی و طراحی ویدئو است…");
    const normalizedBriefDigits=String(brief||"").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d));
    const requestedDurationMatch=normalizedBriefDigits.match(/(\d{1,4}(?:\.\d+)?)\s*(?:ثانیه(?:‌|\s)?ای?|seconds?|secs?)/i);
    const briefRequestedDuration=requestedDurationMatch?Number(requestedDurationMatch[1]):null;
    const requestedDuration=briefRequestedDuration;
    activeNaviRequestedDuration=requestedDuration;
    const durationDirection=requestedDuration
      ? "مدت دقیق انتخاب‌شده توسط کاربر "+requestedDuration+" ثانیه است؛ مجموع duration صحنه‌ها باید دقیقاً همین مقدار باشد (تلورانس محاسباتی حداکثر ۰٫۰۱ ثانیه). تعداد و طول صحنه‌ها را آزادانه و بر اساس ریتم روایت انتخاب کن؛ هیچ بازه یا تعداد پیش‌فرضی تحمیل نکن."
      : "کاربر مدت مشخص نکرده است؛ خودت با توجه به موضوع، پلتفرم، پیچیدگی آموزش/روایت و موسیقی مدت مناسب را انتخاب کن؛ حجم اطلاعات و نیاز به مکث را هم در این انتخاب لحاظ کن. هیچ مدت، تعداد صحنه یا ریتم پیش‌فرض اجباری وجود ندارد؛ ویدئو را نه بی‌دلیل کوتاه کن و نه برای پر کردن زمان طولانی کن.";
    // Prompt regression contract: همه متن‌ها را بی‌دلیل یک‌فونتی نکن.
    // Do not disguise an incomplete semantic drawing with decorative filler shapes.
    // منطق گرافیک کلیپ بدون عکس؛ تصمیم گرافیکی صحنه را برای هر برداشت مستقل ثبت کن.
    // creativeBrief را کامل نگه دار و همه فیلدهای الزامی title و purpose و audience را حفظ کن.
    // contentOutline باید آرایه‌ای با دست‌کم دو نکته واقعی باشد.
    // Prompt contract: fontReason:"خوانایی و تناسب با لحن این عبارت"
    // NAVI must choose a semantic font per layer; سوژه قهرمان باید دست‌کم ۶۰ درصد سطح تصویر را اشغال کند.
    // Keep the NAVI request comfortably below the 30k transport limit.
    // Image-analysis payloads remain attached separately and are never truncated here.
    const prompt = [
      "creativeBrief باید در JSON برگردد؛ فقط یک شیء JSON معتبر با schema دقیق nava.video.scene-plan.v1 تحویل بده. عنوان‌های عمومی مانند «راهنمای خلاقیت و تدوین تصویری» به‌جای موضوع کاربر ممنوع است. " +
      "فرایند اجباری دوخروجیِ پیوسته: ابتدا creativeBrief کامل بساز، سپس صحنه‌ها را دقیقاً از روی آن طراحی کن. " +
      "قانون سخت آموزش واقعی: برای هر مرحله دستور اجرایی مشخص و جزئیات کاربردی بده.  مواد و مقدارها/واحدها، ابزار، ترتیب مراحل، زمان یا نشانه دیداری و خطاهای رایج را پوشش بده؛ متن اجرایی و جزئیات واقعی بده؛ صرف ارائه فهرست مراحل، جمله راهنما یا ترتیب نکته‌ها درخواست verbatim نیست. حداکثر حدود ۲٫۴ کلمه در ثانیه برای خوانایی در نظر بگیر. " +
      "درخواست اصلی کاربر — مرجع نهایی محتوا: درخواست کوتاه کاربر را کامل و تخصصی پاسخ بده و موضوع را گم نکن. " +
      "در حالت پیش‌فرض برای تک‌تک صحنه‌ها، چه عکس‌دار و چه گرافیکی بدون عکس، افکت صوتی متناسب انتخاب کن؛ فقط با درخواست صریح کاربر آن را حذف کن. " +
      "نقش: کارگردان خلاق و طراح موشن‌گرافیک. فقط JSON معتبر با schema=nava.video.scene-plan.v1 برگردان؛ بدون Markdown یا توضیح بیرون JSON.",
      "ابتدا بریف را از درخواست کاربر استخراج کن: title، purpose، audience، keyMessage، narrative و contentOutline. سپس تمام نکته‌های لازم را در متن صحنه‌ها پوشش بده؛ موضوع را با عنوان عمومی جایگزین نکن.",
      "اگر درخواست آموزشی/مرحله‌ای است، قبل از ساخت صحنه‌ها یک طرح درس اتمی با ۳ تا ۸ بخش ضروری و به ترتیب تهیه کن و هر بخش را جداگانه در creativeBrief.contentOutline و briefInterpretation.requiredContent ثبت کن. تمام بخش‌ها باید در متن واقعی صحنه‌ها پوشش داده شوند؛ صرف حضور در metadata کافی نیست. حداقل ۳ صحنه آموزشی بساز و در تمام صحنه‌ها دست‌کم دو لایه متنی مستقل داشته باش: لایه اول دستور اجرایی دقیق، لایه دوم توضیح چرایی/نکته تشخیصی/خطای رایج. هر لایه باید در رندر به‌صورت جداگانه باقی بماند؛ همه توضیحات را در یک پاراگراف ادغام نکن. ابزار و مواد، مقدارها/واحدها، ترتیب، زمان یا نشانه درست‌بودن، خطاهای رایج و اقدام اصلاحی را فقط در صورت ارتباط با موضوع پوشش بده. صحنه پایانی باید نتیجه، بررسی نهایی یا چک‌لیست اتمام کار را آموزش دهد؛ با یک جمله کلی خداحافظی نکن. هیچ مرحله ضروری را برای کوتاه‌کردن حذف نکن؛ اگر مدت تعیین‌شده برای پوشش خوانا کافی نیست، صادقانه مدت مناسب‌تر را انتخاب کن مگر کاربر زمان دقیق تعیین کرده باشد.",
      "همه مراحل را به همان ترتیب در صحنه‌ها پوشش بده و ترتیب صریح بریف را حفظ کن. وفاداری کامل به بریف الزامی است؛ همه خواسته‌ها، مراحل، عددها، زمان‌ها و ترتیب صریح کاربر را حفظ کن و هیچ موردی را حذف نکن. درخواست کاربر مرجع اصلی است: " + briefForNavi,
      "سبک: " + (videoStyleGuidance[selectedVideoStyle()]||videoStyleGuidance.auto),
      "کارگردانی هنری باید در خود تصویر خروجی دیده شود؛ انتخاب رنگ، نور، قاب‌بندی و موتیف باید در رندر هر صحنه محسوس باشد.",
      "قاعده خلاقیت پیش‌فرض: اگر بریف خالی است، خودت با دیدن عکس‌ها پیام و روایت را انتخاب کن؛ برای هر صحنه عکس‌دار یک یا چند لایه متن فارسی اصیل و مرتبط بساز، مگر کاربر صریحاً متن را حذف کرده باشد. " +
      "نمونه مرجع: " + String(referenceSummary||"نمونه مرجعی ارائه نشده است.").slice(0,1200) + " فقط سبک، رنگ، قاب‌بندی و ریتم را استخراج کن؛ محتوا را کپی نکن.",
      generatedBase?"تصویر شماره ۱ را خود NAVI برای همین درخواست از صفر طراحی کرده است. آن تصویر مبنای بصری ویدئو است؛ در همه صحنه‌ها images=[1] و layout=single و graphicElements=[] بده. با حفظ ترکیب و شخصیت اصلی، حرکت و زمان‌بندی و روایت را طراحی کن. از اختراع گرافیک ناقص یا طرح جایگزین به جای آن خودداری کن.":"",
      "عکس‌های پیوست‌شده را واقعاً بررسی کن. برای هر عکس سوژه‌ها، اشیا، محیط و ترکیب‌بندی را تشخیص بده؛ سپس روایت و ترتیب مناسب را بساز. از تمام عکس‌های انتخاب‌شده حداقل یک‌بار استفاده کن. نام فایل فقط سرنخ است و جزئیات نامعلوم را جعل نکن.",
      "اگر کاربر موضوع نداده و عکس دارد، خودت بر اساس عکس‌ها پیام، روایت و متن فارسی اختصاصی بساز. متن و افکت صوتی پیش‌فرض فعال‌اند، مگر کاربر صریحاً حذفشان کند.",
      "روایت باید شروع جلب‌توجه‌کننده، میانه معنادار و پایان متناسب داشته باشد. تعداد صحنه‌ها و مدت را متناسب با محتوا تعیین کن؛ صحنه تکراری نساز. ترتیب عکس‌ها را بر اساس روایت انتخاب کن.",
      "حرکت را از روی کانون و کادر انتخاب کن؛ اگر سوژه نزدیک لبه است پن آرام را طوری انتخاب کن که برش نخورد؛ اگر کانون مرکزی است زوم ملایم مناسب است. " +
      "glassmorphism اجباری نیست و نباید سبک پیش‌فرض باشد. کارگردانی عکس: برای هر صحنه layout، مقیاس، جایگاه، پس‌زمینه، transition و photoMotion را مستقل انتخاب کن. سوژه را کوچک نکن؛ متن روی چهره، دست، محصول یا نقطه کنش قرار نگیرد. اگر عمق قابل تشخیص است depth-parallax، در غیر این صورت حرکت آرام و مطمئن انتخاب کن. از لرزش، چرخش و زوم تهاجمی پرهیز کن. صحنه اول transition=cut باشد؛ page-turn فقط در صورت ضرورت و حداکثر یک‌بار.",
      imageNames.length?"":"قانون اجباری طراحی گرافیکی بدون عکس: از کارت‌های گرافیکی، اشکال، خطوط، شماره‌گذاری، نمودارهای ساده و ترکیب‌بندی اختصاصی استفاده کن؛ اگر بریف خالی است، خودت با دیدن عکس‌ها روایت را انتخاب کن. مسیر اصلی فقط type=path و commands است؛ هر path فقط باید commands قابل‌اجرای Canvas داشته باشد، آرایه‌ای ۲ تا ۶۴ فرمانی که با M آغاز می‌شود؛ هیچ JavaScript خام، eval تولید نکن. نقشه معنایی موقت بساز؛ بازیگر، ابزار، شیء موردِ کار، سطح نگهدارنده و محیط را جدا کن و رابطه‌هایی مانند «روی»، «داخل»، «کنار»، «در دست»، «زیر» را دقیق نگه دار؛ مثلاً آشپز کنار اجاق می‌ایستد و تخم‌مرغ داخل ماهیتابه قرار می‌گیرد. pathها را از عقب به جلو رسم کن. " +
      "هر صحنه آموزشی باید دست‌کم دو لایه متنی مستقل داشته باشد. " +
      imageNames.length?"برای هر لایه متنی fontReason و font مشخص و مناسب بده؛ متن خوانا و کوتاه باشد و روی اجزای مهم تصویر قرار نگیرد.":"پروژه کاملاً متن‌محور است؛ پنل یا مستطیل سیاه/تیره و ماتِ بزرگ پشت متن نساز. هر خط یا بند می‌تواند یک درخواست جدا باشد. creativeBrief باید دو فیلد مستقل visualDirection و typographyDirection داشته باشد. خود NAVI است، نه یک الگوی ثابت یا انتخاب تصادفی. برای هر لایه متنی fontReason کوتاه و مشخص بده؛ fontReason:\"خوانایی و تناسب با لحن این عبارت\" ثبت کن. برای هر لایه یک خانواده فونت مشخص و مناسب در فیلد font انتخاب کن؛ font=auto نگذار؛ خودت خانواده فونت مشخص را انتخاب کن و مقدار font را صریحاً تعیین کن. commands آرایه‌ای از ۴ تا ۶۴ فرمان معتبر M/L/Q/C/Z/E باشند. سوژه را از صفر و مستقیماً با Canvas path رسم کن. graphicElements باید یک تصویرسازی لایه‌ای از خود سوژه باشند. برای هر لایه متنی fontReason:\"خوانایی و تناسب با لحن این عبارت\" ثبت کن. سیلوئت اصلی، حجم و سطوح، بخش‌های روشن و سایه باید در pathهای مستقل ساخته شوند. imageNames.length ? [] : [ برای گرافیک‌های اختصاصی بدون عکس. " +
      imageNames.length?"":"هر لایه یک graphicElement از نوع path با commands داشته باشد. کارگردانی گرافیک بدون عکس: از PNG، SVG، عکس، icon یا کتابخانه تصویر استفاده نکن؛ سوژه را با Canvas pathهای اختصاصی رسم کن. contentMode=text و images=[] باشد. خودِ سوژه اصلی را با graphicElements اختصاصی Canvas بساز، نه چند شکل تزئینی عمومی. ابتدا سوژه قهرمان، اجزای پشتیبان، محیط و فضای امن متن را مشخص کن؛ عناصر باید رابطه مکانی و تکیه‌گاه منطقی داشته باشند. سوژه قهرمان واضح و غالب باشد؛ سوژه قهرمان باید دست‌کم ۶۰ درصد سطح تصویر را اشغال کند؛ ابزارها معلق یا نامرتبط نباشند. برای هر صحنه artDirection و graphicReason اختصاصی بده و بین صحنه‌ها ترکیب‌بندی/پالت/موتیف را تغییر بده. pathها باید از چند بخش معنادار برای سیلوئت، حجم، نور، سایه و جزئیات استفاده کنند؛ ۸ تا ۱۶ لایه path مستقل و معنادار برای تصویرسازی سوژه بساز؛ هر path بخشی از سیلوئت، حجم، نور، سایه یا جزئیات واقعی باشد. حداقل سه path واقعی برای سوژه پیچیده. از عنصر تزئینی بی‌ارتباط، پنل مات بزرگ و پس‌زمینه خالی پرهیز کن.",
      "پایان صحنه متن‌های آن پاک شوند؛ متن هر صحنه فقط در همان صحنه نمایش داده شود و به صحنه بعدی نشت نکند. " +
      "کارگردانی چیدمان: برای هر صحنه مستقل تصمیم بگیر؛ برای دو عکس از چیدمان مناسب دو قاب و برای سه/چهار عکس از چیدمان چندقابی استفاده کن؛ page-turn پیش‌فرض نیست و در کل پروژه حداکثر یک بار مجاز است. " +
      "عناصر هر صحنه را به نقش‌های hero|support|environment|text-safe تقسیم کن. فقط یک hero اصلی؛ support نزدیک محل کنش و کوچک‌تر؛ environment عقب‌تر و کم‌کنتراست؛ text-safe فضای واقعی کم‌جزئیات. این نقش‌ها را برای هر صحنه از نو تعیین کن.",
      "برای هر عکس/عنصر، حرکت و افکت صوتی متناسب با لحظه انتخاب کن؛ افکت تکراری بی‌دلیل نده. imageSound فقط از none|page-turn|whoosh|shutter|sparkle|impact|click|chime|rustle|pop|type|notification|alert|computer|web|virtual|social|ai|robot|network|message|glitch باشد. اگر کاربر افکت را حذف نکرده، none انتخاب نکن. imageSoundDelay و imageSoundReason را ثبت کن.",
      "مدت: " + durationDirection,
      "عکس‌های انتخاب‌شده: " + (imageNames.length?imageBriefForNavi:"هیچ عکس واقعی انتخاب نشده؛ کلیپ متن‌محور است."),
      "موسیقی: " + musicInfo,
      "قواعد خروجی: یک JSON با schema دقیق nava.video.scene-plan.v1؛ format=portrait|landscape؛ textPersistence=keep|replace؛ contentMode=text|image|mixed. اگر contentMode=image است لایه متن نداشته باشد؛ اگر text است images=[]؛ اگر mixed است دست‌کم عکس یا متن لازم است. شماره عکس‌ها صحیح و بین ۱ تا " + scenes.length + " باشند و همه عکس‌ها حداقل یک‌بار استفاده شوند.",
      "creativeBrief شامل title,purpose,audience,keyMessage,narrative,visualDirection,graphicDirection,typographyDirection,contentOutline باشد. briefInterpretation شامل copyMode,verbatimText,requiredContent,productionDirectives باشد. هر scene شامل duration,images,contentMode,artDirection,photoTreatment,accentColor,graphicReason,layout,photoMotion,imageSound,imageSoundDelay,imageSoundReason,transition,photoScale,photoY,photoSpread,background,backgroundColor,graphicElements,frame,layers باشد.",
      "enumها را دقیق و انگلیسی بنویس: transition=cut|fade|slide-left|slide-right|zoom|page-turn؛ photoMotion=slow-zoom|slow-pull|pan-left|pan-right|pan-up|pan-down|diagonal-in|diagonal-out|depth-parallax|none؛ layout=single|top-bottom|diagonal-pair|diagonal|triptych|grid|stagger|hero-stack|polaroid|free؛ artDirection=none|cinematic|editorial|poster|luxury|tech|organic|documentary|minimal؛ background=default|black|light|warm|solid|gradient؛ layer.position=top|center|bottom؛ layer.align=right|center|left؛ layer.motion=auto|from-right|from-left|from-top|from-bottom|fade|none|from-bottom-left|from-top-right|scale-in؛ layer.exit=stay|fade|right|left|top|bottom.",
      "مجموع مدت صحنه‌ها باید دقیقاً با مدت درخواستی برابر باشد. photoScale بین 0.82 و 1.16، photoY بین 0.16 و 0.40، photoSpread بین 0.7 و 1.3. delay نامنفی و کمتر از مدت صحنه باشد. رنگ‌ها هگز شش‌رقمی باشند. JSON را پیش از ارسال اعتبارسنجی کن."
    ].join("\\n");
    // Keep the full directing brief when it fits. If accumulated studio rules
    // exceed NAVI's 30k request ceiling, switch to a compact equivalent rather
    // than failing the user's request. Photo analysis remains intact and images
    // continue to travel as separate image attachments.
    const finalVideoPrompt=prompt.length<=24000?prompt:[
      "نقش: کارگردان خلاق و تدوین‌گر ویدئوی کوتاه. فقط JSON معتبر با schema=nava.video.scene-plan.v1 برگردان؛ بدون Markdown یا توضیح بیرونی.",
      "بریف اصلی کاربر (مرجع قطعی موضوع و محتوا):",
      String(brief||"").slice(0,10000),
      "سبک انتخابی: "+String(videoStyleGuidance[selectedVideoStyle()]||videoStyleGuidance.auto).slice(0,1200),
      "نمونه مرجع: "+String(referenceSummary||"ندارد").slice(0,700),
      "تحلیل عکس‌ها به ترتیب (هر گزارش حفظ شود):",
      imageNames.length?imageNames.join("\\n").slice(0,6500):"هیچ عکس واقعی وجود ندارد؛ ویدئو را با گرافیک اختصاصی Canvas بساز.",
      "کارگردانی: موضوع و پیام اصلی را دقیق حفظ کن؛ محتوای مستقل و حرفه‌ای برای مخاطب تولید کن، نه دستورهای ساخت را روی تصویر. روایت شروع روشن، بدنه منظم و پایان مرتبط داشته باشد. در آموزش، مواد/ابزار، مراحل به ترتیب، جزئیات اجرایی و نشانه درست‌بودن را متناسب با موضوع پوشش بده. هر صحنه فقط متن مرتبط خودش را داشته باشد؛ متن فارسی خوانا، کوتاه و با مکث کافی باشد. عکس‌ها را جداگانه مشاهده کن و هر عکس را دست‌کم یک بار در طرح به‌کار ببر.",
      "چیدمان هر صحنه: یک سوژه قهرمان، پشتیبان‌های ضروری، محیط/عمق و ناحیه امن متن را مشخص کن. ابزار و اشیا روی سطح اتکای منطقی قرار گیرند؛ چیزی معلق، وارونه یا خارج قاب نباشد. از پوشاندن چهره، دست، محصول و نقطه کنش جلوگیری کن. در کلیپ بدون عکس، graphicElements تصویرسازی اختصاصی و معنادار همان موضوع باشند، نه چند شکل تزئینی یا پس‌زمینه ساده؛ صحنه‌ها از نظر ترکیب‌بندی و موتیف تنوع هدفمند داشته باشند.",
      "حرکت و صدا: حرکت عکس/گرافیک و متن نرم و متناسب با معنا باشد؛ عناصر مهم از فریم اول در جای صحیح حاضر باشند. هر صحنه افکت صوتی متناسب داشته باشد مگر کاربر صریحاً حذف کرده باشد. موسیقی انتخاب‌شده: "+musicInfo+".",
      "زمان‌بندی: "+durationDirection+"؛ مجموع duration دقیقاً با مدت درخواستی برابر باشد.",
      "ساختار خروجی: {schema:'nava.video.scene-plan.v1',format:'portrait|landscape',textPersistence:'replace',creativeBrief:{title,purpose,audience,keyMessage,narrative,visualDirection,graphicDirection,typographyDirection,contentOutline:[]},briefInterpretation:{copyMode:'generate|verbatim',verbatimText,requiredContent:[],productionDirectives:[]},scenes:[{duration,images:[],contentMode:'text|image|mixed',artDirection,photoTreatment,accentColor,graphicReason,layout,photoMotion,imageSound,imageSoundDelay,imageSoundReason,transition,photoScale,photoY,photoSpread,background,backgroundColor,graphicElements:[],frame:{enabled,shape,title},layers:[{text,colorMode,position,align,motion,delay,exit,font,fontReason,size,style,orientation,color,underline}]}]}.",
      "enumها: transition=cut|fade|slide-left|slide-right|zoom|page-turn؛ contentMode=text|image|mixed؛ layout=single|top-bottom|diagonal-pair|diagonal|triptych|grid|stagger|hero-stack|polaroid|free؛ photoMotion=slow-zoom|slow-pull|pan-left|pan-right|pan-up|pan-down|diagonal-in|diagonal-out|depth-parallax|none؛ artDirection=none|cinematic|editorial|poster|luxury|tech|organic|documentary|minimal؛ photoTreatment=natural|cinematic|monochrome|warm|cool|vivid|muted؛ background=default|black|light|warm|solid|gradient؛ layer.position=top|center|bottom؛ align=right|center|left؛ motion=auto|from-right|from-left|from-top|from-bottom|fade|none|from-bottom-left|from-top-right|scale-in؛ exit=stay|fade|right|left|top|bottom؛ font=auto|Vazirmatn|Noto Naskh Arabic|Gulzar|Noto Nastaliq Urdu|Lalezar|Tahoma, sans-serif؛ orientation=horizontal|vertical.",
      imageNames.length? (generatedBase?"تصویر طراحی‌شده شماره ۱ در همه صحنه‌ها با images=[1]، layout=single و graphicElements=[] استفاده شود.":"") : "برای کلیپ بدون عکس: همه صحنه‌ها contentMode=text و images=[]؛ graphicElements شامل مسیرهای path معنادار و لایه‌ای از خود سوژه با فرمان‌های M,L,Q,C,Z,E و مختصات نرمال‌شده -1..1 باشد. graphicReason و graphicDirection اختصاصی موضوع باشند.",
      "عکس‌ها فقط از پیوست واقعی استفاده شوند؛ هیچ تصویرسازی خارجی، SVG یا سرویس تولید تصویر نخواه. در صورت وجود دو عکس، از چیدمان متوازن غیرکنارهم استفاده کن؛ page-turn حداکثر یک بار و فقط با تک‌عکس. همه enumها دقیق و JSON کاملاً معتبر باشند.",
      "در پایان بررسی کن: عنوان، پیام، contentOutline و متن صحنه‌ها درباره همان موضوع‌اند؛ هر نکته مهم بریف پوشش داده شده؛ متن/عنصر نامرتبط، واقعیت یا عدد ساختگی وجود ندارد."
    ].join("\\n");
    activeNaviPlanPrompt=finalVideoPrompt;
    if(typeof window.navaVideoNaviRequest==="function"){
      const submitted=window.navaVideoNaviRequest({message:finalVideoPrompt,videoPlan:true,images:naviVisionImages.concat(referenceVisionImages)});
      if(!submitted){smartAutoBuild=false;result.textContent="درخواست به ناوی ارسال نشد؛ نشست ورود را بررسی کن.";}
    }else{smartAutoBuild=false;result.textContent="ارسال خودکار به NAVI در دسترس نیست؛ صفحه را به‌روزرسانی کن.";}

  }
  // The production route gets duration from NAVI's full editorial timeline;
  // an explicit user duration always has priority, including minutes.
  function directRequestedDuration(brief){
    const text=String(brief||"").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/٫/g,".").replace(/\u200c/g," ").replace(/\bhalf\s+(?:a\s+)?minute\b/gi,"0.5 minute").replace(/نیم\s*دقیقه/g,"0.5 دقیقه").replace(/(?:یک|یه)\s*دقیقه/g,"1 دقیقه").replace(/دو\s*دقیقه/g,"2 دقیقه").replace(/سه\s*دقیقه/g,"3 دقیقه").replace(/\bone\s+minute\b/gi,"1 minute").replace(/\btwo\s+minutes?\b/gi,"2 minutes").trim();
    // Only interpret an output-time request, never an instructional duration
    // such as "روغن را برای ۱۰ دقیقه گرم کنید".
    const unit="(?:ساعت|hours?|دقیقه|minutes?|mins?|ثانیه|seconds?|secs?)";
    const chunk="\\d{1,4}(?:\\.\\d+)?\\s*"+unit;
    const phrase=chunk+"(?:\\s*(?:و|and)?\\s*"+chunk+"){0,2}";
    const explicit=new RegExp("(?:مدت(?:\\s+کل)?\\s+(?:وید[یئ]و|کلیپ|فیلم|خروجی)|^مدت(?:\\s+کل)?|(?:وید[یئ]وی?|ویدیو|کلیپ|فیلم|خروجی)(?:\\s+(?:با\\s+)?مدت)?|(?:video|clip|output)(?:\\s+(?:duration|of|length))?)\\s*[:：=]?\\s*("+phrase+")","i").exec(text);
    const precise=new RegExp("(?:دقیقاً|دقيقاً|exactly)\\s*("+phrase+")(?:\\s*ای)?","i").exec(text);
    const contextual=new RegExp("(?:وید[یئ]و|ویدیو|کلیپ|فیلم|موشن.?گرافیک|video|clip)[^\\n,;؛.!؟]{0,24}? ("+phrase+")(?:\\s*ای)?","i").exec(text);
    const standalone=new RegExp("^("+phrase+")(?:\\s*ای)?[.؟!\\s]*$","i").exec(text);
    const trailing=new RegExp("("+phrase+")(?:\\s*ای)?[.؟!\\s]*$","i").exec(text);
    const tailPrefix=trailing?text.slice(0,trailing.index).trim():"";
    const plainAppend=trailing&&tailPrefix&&!/(?:^|[\s،])(?:مدت|برای|تا|در|پس از|بعد از|ظرف|طی|به مدت|حدود|گرم|بپز|بجوش|صبر|بمان|منتظر|حرارت|wait|cook|boil|for|after|within)\s*$/i.test(tailPrefix)&&!/(?:دقیقه|ساعت|minutes?|hours?)/i.test(trailing[1]);
    const value=explicit?.[1]||precise?.[1]||contextual?.[1]||standalone?.[1]||(plainAppend?trailing[1]:null);
    if(!value)return null;
    if(/(?:ساعت|hours?)/i.test(value))throw Error("مدت درخواستی باید بین ۱ ثانیه و ۳ دقیقه باشد؛ برای پروژه‌های طولانی‌تر درخواست را به چند ویدئو تقسیم کن.");
    const mins=value.match(/(\d{1,4}(?:\.\d+)?)\s*(?:دقیقه|minutes?|mins?)/i),secs=value.match(/(\d{1,4}(?:\.\d+)?)\s*(?:ثانیه|seconds?|secs?)/i);
    const total=(mins?Number(mins[1])*60:0)+(secs?Number(secs[1]):0);
    if(!Number.isFinite(total)||total<1||total>180)throw Error("مدت درخواستی باید بین ۱ ثانیه و ۳ دقیقه باشد؛ برای پروژه‌های طولانی‌تر درخواست را به چند ویدئو تقسیم کن.");
    return Math.round(total*100)/100;
  }
  function normalizeDirectTimeline(brief,timeline,photoCount){
    const requested=directRequestedDuration(brief),preferences=directCopyPreferences(brief),shots=timeline?.shots;
    if(!Array.isArray(shots)||shots.length<Math.max(1,photoCount||0)||shots.length>12)throw Error("روایت NAVI یا تصاویر اصلی ناقص‌اند.");
    const seen=new Set();
    const allowedTimelineSounds=new Set(["whoosh","impact","chime","sparkle","pop","click","shutter","rustle","type","notification","alert","computer","robot","network","message","glitch"]);
    for(const shot of shots){
      if(!shot||!Number.isFinite(shot.seconds)||shot.seconds<.1||shot.seconds>180||!Number.isFinite(shot.motionSeconds)||shot.motionSeconds<0||shot.motionSeconds>shot.seconds||!["cut","continue"].includes(shot.mode)||typeof shot.description!=="string"||shot.description.trim().length<12||shot.description.length>700||typeof shot.caption!=="string"||shot.caption.length>420||(preferences.includeText&&!shot.caption.trim())||(preferences.includeSound&&!allowedTimelineSounds.has(shot.sound)))throw Error("زمان، محتوای یکی از مراحل یا افکت صوتی مستقل آن معتبر نیست.");
      if(/(?:آموزش|آموزشی|علمی|science|educational|lesson|explain|overview|introduction|راهنما|یادگیری|گام\s*به\s*گام|مرحله\s*به\s*مرحله|طرز\s*تهیه|روش\s*تهیه|تهیه|روش\s*ساخت|تعویض|تعمیر|رشد|چطور|چگونه|توضیح|تبیین|معرفی|مروری|آشنایی|چیست|منظومه\s*شمسی|چرخه|فرایند|فرآیند)/i.test(String(brief||''))&&preferences.includeText){
        const sentenceCount=shot.caption.split(/[.!؟?]+/).filter(sentence=>sentence.trim().length>=8).length;
        if(sentenceCount<2)throw Error("نوشته مرحله باید دست‌کم دو جمله کامل و مستقل داشته باشد؛ برای موضوع عملی یک جمله اقدام و یک جمله دلیل/نشانه، و برای موضوع علمی یا مفهومی یک جمله گزاره و یک جمله توضیح رابطه/علت/نتیجه بنویس.");
      }
      if(/(?:آموزش|آموزشی|علمی|science|educational|lesson|explain|overview|introduction|راهنما|یادگیری|گام\s*به\s*گام|مرحله\s*به\s*مرحله|طرز\s*تهیه|روش\s*تهیه|تهیه|روش\s*ساخت|تعویض|تعمیر|رشد|چطور|چگونه|توضیح|تبیین|معرفی|مروری|آشنایی|چیست|منظومه\s*شمسی|چرخه|فرایند|فرآیند)/i.test(String(brief||''))&&preferences.includeText){
        const sentenceCount=shot.caption.split(/[.!؟?]+/).filter(sentence=>sentence.trim().length>=8).length;
        if(sentenceCount<2)throw Error("نوشته مرحله باید دست‌کم دو جمله کامل و مستقل داشته باشد؛ برای موضوع عملی یک جمله اقدام و یک جمله دلیل/نشانه، و برای موضوع علمی یا مفهومی یک جمله گزاره و یک جمله توضیح رابطه/علت/نتیجه بنویس.");
      }
      const key=shot.description.replace(/\\s+/g," ").trim();if(seen.has(key))throw Error("مراحل روایت تکراری‌اند.");seen.add(key);
    }
    const total=Math.round(shots.reduce((n,shot)=>n+shot.seconds,0)*100)/100;
    if(total<1||total>180)throw Error("مدت روایت از ظرفیت خروجی خارج است.");
    if(requested!=null&&Math.abs(total-requested)>.005)throw Error("زمان‌بندی NAVI با مدت صریح درخواستی مطابقت ندارد.");
    // No duration caps, reading-speed heuristics or proportional retiming:
    // the validated NAVI editorial timeline is the authoritative schedule.
    return {shots:shots.map((shot,i)=>({...shot,mode:i===0?"cut":shot.mode,caption:preferences.includeText?shot.caption:"",sound:preferences.includeSound?shot.sound:"none"})),seconds:total,sound:preferences.includeSound?(shots[0]?.sound||timeline.sound):"none"};
  }
  // Frame sampling is an implementation detail, not a duration decision.
  function directMotionFrameCount(seconds){return seconds>0?Math.max(12,Math.min(540,Math.ceil(seconds*18))):0;}
  function directMotionFrameIndex(count,progress,sceneSeconds,motionSeconds){
    const fraction=Math.max(0,Math.min(1,progress));
    const time=Number(motionSeconds),sceneTime=Number(sceneSeconds);
    const available=Math.min(time,sceneTime);
    // Reserve a single output-frame interval for the real outcome when the
    // action fills the scene. Longer captions already provide this interval.
    const outcomeHold=sceneTime<=time?Math.min(1/18,available*.1):0;
    const p=time>0&&sceneTime>0?Math.min(1,fraction*sceneTime/(available-outcomeHold)):fraction;
    return Math.round(p*(count-1));
  }
  function directMotionStorageSize(shots){
    const count=shots.reduce((n,shot)=>n+(shot.motionSeconds>0?directMotionFrameCount(shot.motionSeconds)+1:0),0);
    return Math.max(72,Math.min(640,Math.floor(Math.sqrt(72*1024*1024/(4*Math.max(1,count))))));
  }
  async function createDirectShotAsset(blob,brief,index,details={}){
    if(!blob||blob.type!=="image/png"||blob.size<24||blob.size>8*1024*1024)throw Error("تصویر مرحله ناقص یا بیش از اندازه است.");
    const file=new File([blob],"navi-scene-"+(index+1)+".png",{type:"image/png"}),url=URL.createObjectURL(file),img=new Image();
    try{
      await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error("خواندن تصویر مرحله ناموفق بود."));img.src=url;});
      if(img.naturalWidth!==img.naturalHeight||![640,1000].includes(img.naturalWidth))throw Error("اندازه تصویر مرحله معتبر نیست.");
      return {file,url,image:img,animated:false,generatedByNavi:true,naviTimelineDerived:true,generatedPrompt:brief,
        baseCode:typeof details.baseCode==="string"?details.baseCode:"",
        motionRegions:Array.isArray(details.motionRegions)?details.motionRegions:[],
        humanIdentity:details.humanIdentity||null,
        analysis:{report:String(details.inventory||details.description||"تصویر اختصاصی NAVI").slice(0,1800),visionImage:details.visionImage||null}};
    }catch(error){URL.revokeObjectURL(url);throw error;}
  }
  async function captureDirectTail(frame){
    if(!frame||frame.width!==640||frame.height!==640)throw Error("آخرین فریم مرحله در دسترس نیست.");
    const canvas=document.createElement("canvas");canvas.width=canvas.height=640;
    const context=canvas.getContext("2d");if(!context)throw Error("موتور پیوستگی تصویر در دسترس نیست.");
    context.drawImage(frame,0,0);
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error("ذخیره آخرین فریم ناموفق بود.")),"image/png"));
  }
  async function captureDirectStill(asset){
    const canvas=document.createElement("canvas");canvas.width=canvas.height=640;
    const context=canvas.getContext("2d");if(!context)throw Error("تصویر ثابت مرحله در دسترس نیست.");
    const image=asset.image,iw=image.naturalWidth,ih=image.naturalHeight,scale=Math.min(640/iw,640/ih),w=iw*scale,h=ih*scale;
    context.fillStyle="#050912";context.fillRect(0,0,640,640);context.drawImage(image,(640-w)/2,(640-h)/2,w,h);
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error("ذخیره تصویر ثابت ناموفق بود.")),"image/png"));
  }
  function directShotSource(shot,index,count,photos,previousPhoto){
    const photoIndex=photos.length?Math.min(photos.length-1,Math.floor(index*photos.length/count)):-1;
    return {photoIndex,original:photoIndex>=0&&photoIndex!==previousPhoto,continues:index>0&&(photoIndex>=0?photoIndex===previousPhoto:shot.mode==="continue")};
  }
  function directCopyPreferences(brief){
    const text=String(brief||"").replace(/[يى]/g,"ی").replace(/ك/g,"ک");
    return {includeText:!/(?:بدون\s*(?:متن|نوشته|زیرنویس)|متن\s*(?:روی\s*تصویر\s*)?(?:نذار|نگذار|حذف\s*کن|نمی.?خوام)|no\s+(?:text|captions|subtitles))/i.test(text),includeSound:!/(?:بدون\s*(?:هرگونه\s*)?(?:صدا|افکت(?:\s*صوتی)?)|(?:صدا|افکت صوتی)\s*(?:حذف|نباشد|نذار|نگذار|نمی.?خوام)|silent|no\s+(?:sound|audio))/i.test(text)};
  }
  function directCaptionReference(assets){
    if(assets.length===1&&assets[0].analysis?.visionImage)return assets[0].analysis.visionImage;
    try{
      const sheet=document.createElement("canvas");sheet.width=960;sheet.height=640;const g=sheet.getContext("2d");g.fillStyle="#111827";g.fillRect(0,0,960,640);
      const cols=assets.length>2?3:assets.length,rows=Math.ceil(assets.length/cols),cw=960/cols,ch=640/rows;
      assets.forEach((asset,i)=>{const image=asset.image,iw=image?.naturalWidth,ih=image?.naturalHeight;if(!(iw&&ih))return;const x=(i%cols)*cw,y=Math.floor(i/cols)*ch,scale=Math.min((cw-12)/iw,(ch-36)/ih),dw=iw*scale,dh=ih*scale;g.drawImage(image,x+(cw-dw)/2,y+(ch-30-dh)/2,dw,dh);g.fillStyle="#fff";g.font="20px sans-serif";g.textAlign="center";g.fillText(String(i+1),x+cw/2,y+ch-8);});
      const data=sheet.toDataURL("image/jpeg",.72).split(",")[1];return data&&data.length<=1500000?{mimeType:"image/jpeg",data}:null;
    }catch(_){return null;}
  }
  function applyDirectCanvasScenes(assets,brief,copy){
    const shots=copy?.shots;if(!Array.isArray(shots)||shots.length!==assets.length)throw Error("روایت و تصاویر هم‌تعداد نیستند.");
    const captions=shots.map(shot=>shot.caption?[{text:shot.caption,delay:0}]:[]);
    const allowedSounds=new Set(["none","whoosh","impact","chime","sparkle","pop","click","shutter","rustle","type","notification","alert","computer","robot","network","message","glitch"]);
    const includeSceneSound=directCopyPreferences(brief).includeSound;
    while(storyCards().length<assets.length){const before=storyCards().length;addStoryBtn?.click();if(storyCards().length===before)throw Error("ساخت کارت صحنه ناموفق بود.");}
    while(storyCards().length>assets.length){const before=storyCards().length;storyCards().at(-1)?.querySelector("[data-remove-story]")?.click();if(storyCards().length===before)throw Error("تنظیم کارت صحنه ناموفق بود.");}
    storyCards().forEach((card,i)=>{
      const set=(selector,value)=>{const field=card.querySelector(selector);if(field){field.value=value;if(field.tagName==="SELECT")Array.from(field.options).forEach(option=>option.defaultSelected=option.value===String(value));}};
      const gallery=card.querySelector("[data-story-image-gallery]");if(gallery){gallery.dataset.selectedIds=photoId(assets[i]);gallery.dataset.generatedByNavi=assets[i].generatedByNavi===true?"true":"false";}
      const timed=captions[i];card.dataset.naviDirectCaption=timed.length?"true":"false";
      set("[data-scene-content-mode]",timed.length?"mixed":"image");set("[data-story-layout]","single");set("[data-photo-motion]","none");set("[data-scene-transition]","cut");set("[data-scene-background]","default");set("[data-scene-photo-blur]","0");
      const duration=card.querySelector("[data-story-duration]"),seconds=String(shots[i].seconds);
      if(duration){if(duration.tagName==="SELECT"&&!Array.from(duration.options).some(option=>option.value===seconds)){const option=document.createElement("option");option.value=seconds;option.textContent=seconds+" ثانیه";duration.add(option);}duration.value=seconds;if(duration.tagName==="SELECT")Array.from(duration.options).forEach(option=>option.defaultSelected=option.value===seconds);}
      card.dataset.naviGraphicElements="[]";card.dataset.naviArtDirection="none";card.dataset.naviPhotoTreatment="natural";const sceneSound=includeSceneSound&&allowedSounds.has(shots[i].sound)?shots[i].sound:"none";card.dataset.naviImageSound=sceneSound;card.dataset.naviImageSoundDelay="0";card.dataset.naviImageSoundReason=sceneSound!=="none"?"افکت NAVI هماهنگ با کنش مرحله "+(i+1):"";
      const frame=card.querySelector("[data-scene-frame]");if(frame)frame.checked=false;
      const getLayers=()=>Array.from(card.querySelectorAll("[data-story-layer]"));
      while(getLayers().length<timed.length){const before=getLayers().length;card.querySelector("[data-add-layer]")?.click();if(getLayers().length===before)throw Error("ساخت لایه نوشته ناموفق بود.");}
      getLayers().forEach((node,j)=>{
        const caption=timed[j],field=node.querySelector("[data-layer-text]");if(field){field.value=caption?.text||"";field.defaultValue=field.value;}
        if(!caption)return;
        const assign=(selector,value)=>{const el=node.querySelector(selector);if(!el)return;const v=String(value);if(el.tagName==="SELECT"&&!Array.from(el.options).some(option=>option.value===v)){const option=document.createElement("option");option.value=v;option.textContent=v;el.add(option);}el.value=v;if(el.tagName==="SELECT")Array.from(el.options).forEach(option=>option.defaultSelected=option.value===v);};
        assign("[data-layer-delay]",caption.delay);assign("[data-layer-font]","Vazirmatn");assign("[data-layer-position]","bottom");assign("[data-layer-align]","center");assign("[data-layer-motion]","none");assign("[data-layer-reveal]","none");assign("[data-layer-sound]","none");assign("[data-layer-exit]","stay");
      });
    });
    const persistence=$("navaVideoTextPersistence");if(persistence)persistence.value="replace";
    const format=String(brief||"");if(/(?:افقی|landscape|16\s*[:×]\s*9)/i.test(format))formatInput.value="landscape";else if(/(?:عمودی|portrait|9\s*[:×]\s*16)/i.test(format))formatInput.value="portrait";
    refreshScenePhotoOptions();resize();drawFrame(0);updateReady();saveModeState("navi");
  }
  function finishNaviGraphicTest(message){
    naviGraphicTestMode=false;
    if(graphicTestTimeout){clearTimeout(graphicTestTimeout);graphicTestTimeout=null;}
    if(naviGraphicTestBtn)naviGraphicTestBtn.disabled=false;
    if(message)resultStatusNavi(message);
  }
  function normalizeNaviGraphicPathCommands(element){
    if(!element||typeof element!=="object")return element;
    const aliases={move:"M",moveto:"M",movetoabsolute:"M",lineto:"L",line:"L",quadraticcurveto:"Q",quadto:"Q",beziercurveto:"C",curveto:"C",close:"Z",closepath:"Z",ellipse:"E"};
    const keysByOp={M:["x","y"],L:["x","y"],Q:["cx","cy","x","y"],C:["c1x","c1y","c2x","c2y","x","y"],E:["x","y","rx","ry"],Z:[]};
    const normalize=command=>{
      const canonical=raw=>{
        const value=String(raw||"");
        return aliases[value.replace(/[ _-]/g,"").toLowerCase()]||value.toUpperCase();
      };
      if(Array.isArray(command)){
        const op=canonical(command[0]),keys=keysByOp[op];
        if(!keys)return command;
        return {op,...Object.fromEntries(keys.map((key,index)=>[key,command[index+1]]))};
      }
      if(!command||typeof command!=="object")return command;
      const raw=String(command.op??command.command??command.action??command.type??"");
      const op=canonical(raw);
      const args=Array.isArray(command.args)?command.args:Array.isArray(command.values)?command.values:null;
      const keys=keysByOp[op];
      if(args&&keys)return { ...command, op, ...Object.fromEntries(keys.map((key,index)=>[key,command[key]??args[index]])) };
      return {...command,op};
    };
    if(Array.isArray(element.commands))element.commands=element.commands.map(normalize);
    // Structured responses may encode a path as coordinate pairs. Convert only
    // when at least two real points exist; never fabricate missing geometry.
    if((!Array.isArray(element.commands)||element.commands.length<2||String(element.commands[0]?.op||"").toUpperCase()!=="M")&&Array.isArray(element.points)&&element.points.length>=2&&element.points.length<=64){
      const points=element.points.map(point=>Array.isArray(point)?point:[point?.x,point?.y]).filter(point=>point.length>=2&&point.slice(0,2).every(value=>Number.isFinite(Number(value))));
      if(points.length>=2)element.commands=points.map((point,index)=>({op:index===0?"M":"L",x:Number(point[0]),y:Number(point[1])}));
    }
    return element;
  }
  function validateNaviGraphicTestPlan(plan){
    if(!plan)return "هیچ طرحی از پاسخ دریافت نشد؛ پاسخ مدل خالی یا با ساختار طرح Canvas ناسازگار است.";
    if(plan.schema!=="nava.video.scene-plan.v1"||!Array.isArray(plan.scenes)||plan.scenes.length<1||plan.scenes.length>4)return "طرح دریافتی باید بین یک تا چهار برداشت تصویری داشته باشد.";
    for(const scene of plan.scenes){
    const els=scene&&scene.graphicElements;
    if(!Array.isArray(els)||!els.length)return "هر برداشت باید دست‌کم یک مسیر در graphicElements داشته باشد.";
    els.forEach(normalizeNaviGraphicPathCommands);
    if(Array.isArray(scene.images)&&scene.images.length)return "در این آزمایش فقط ترسیم Canvas مجاز است.";
    for(const el of els){
      if(!el||el.type!=="path")return "هر عنصر باید یک مسیر Canvas از نوع path باشد.";
      if(![el.x,el.y,el.width,el.height].every(v=>Number.isFinite(Number(v)))||Number(el.x)<0||Number(el.x)>100||Number(el.y)<0||Number(el.y)>100||Number(el.width)<=0||Number(el.width)>100||Number(el.height)<=0||Number(el.height)>100)return "مختصات یکی از لایه‌ها نامعتبر است.";
      if(!/^#[0-9a-f]{6}$/i.test(String(el.color||""))||!Number.isFinite(Number(el.opacity===undefined?1:el.opacity))||Number(el.opacity===undefined?1:el.opacity)<0||Number(el.opacity===undefined?1:el.opacity)>1)return "رنگ یا شفافیت یکی از لایه‌ها نامعتبر است.";
      if(el.strokeColor!==undefined&&!/^#[0-9a-f]{6}$/i.test(String(el.strokeColor)))return "رنگ لبه یکی از لایه‌ها نامعتبر است.";
      if(el.strokeWidth!==undefined&&(!Number.isFinite(Number(el.strokeWidth))||Number(el.strokeWidth)<0||Number(el.strokeWidth)>.08))return "ضخامت لبه یکی از لایه‌ها نامعتبر است.";
      if(el.fillGradient!==undefined&&(!el.fillGradient||!/^#[0-9a-f]{6}$/i.test(String(el.fillGradient.startColor||""))||!/^#[0-9a-f]{6}$/i.test(String(el.fillGradient.endColor||""))||!["vertical","horizontal","diagonal"].includes(String(el.fillGradient.direction||"diagonal"))))return "گرادیان یکی از سطوح نامعتبر است.";
      // Normalize optional shadow values instead of rejecting an otherwise valid illustration.
      // The renderer uses these same bounds, so clamping here preserves the intended depth safely.
      if(el.shadow!==undefined){
        if(!el.shadow||typeof el.shadow!=="object"||Array.isArray(el.shadow))delete el.shadow;
        else{
          const shadow=el.shadow;
          shadow.color=/^#[0-9a-f]{6}$/i.test(String(shadow.color||""))?String(shadow.color):"#000000";
          const bounded=(value,fallback,min,max)=>{const n=Number(value);return Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback;};
          shadow.blur=bounded(shadow.blur,0,0,.18);
          shadow.offsetX=bounded(shadow.offsetX,0,-.25,.25);
          shadow.offsetY=bounded(shadow.offsetY,0,-.25,.25);
        }
      }
      const commands=el.commands;
      if(!Array.isArray(commands)||commands.length<2||commands.length>64||!commands[0]||String(commands[0].op||"").toUpperCase()!=="M")return "فرمت مسیر قابل تبدیل نیست؛ هر مسیر باید دست‌کم دو نقطه معتبر داشته باشد و از M شروع شود.";
      for(const command of commands){
        const op=String(command&&command.op||"").toUpperCase();
        if(!["M","L","Q","C","Z","E"].includes(op))return "فرمان Canvas ناشناخته است.";
        for(const key of ["x","y","cx","cy","c1x","c1y","c2x","c2y","rx","ry"])if(command[key]!==undefined&&(!Number.isFinite(Number(command[key]))||Number(command[key]) < -1||Number(command[key])>1))return "مختصات فرمان Canvas خارج از محدوده است.";
      }
    }
    }
    return "";
  }
  function showNaviGraphicTest(plan){
    let panel=root.querySelector("[data-navi-graphic-test-preview]");
    if(!panel){
      panel=document.createElement("section");
      panel.dataset.naviGraphicTestPreview="1";
      panel.dir="rtl";
      panel.style.cssText="margin:16px 0;padding:14px;border:1px solid var(--border-color,rgba(128,128,128,.35));border-radius:14px;";
      const heading=document.createElement("strong");heading.textContent="پیش‌نمایش مستقل تصویرسازی NAVI";
      const choices=document.createElement("div");choices.dataset.naviGraphicChoices="1";
      choices.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0;";
      const canvas=document.createElement("canvas");canvas.dataset.naviGraphicCanvas="1";canvas.width=720;canvas.height=1280;
      canvas.style.cssText="display:block;width:min(100%,360px);height:auto;margin:auto;border-radius:12px;background:#172238;";
      const reason=document.createElement("p");reason.dataset.naviGraphicReason="1";reason.style.cssText="text-align:center;line-height:1.7;";
      panel.append(heading,choices,canvas,reason);
      naviGraphicTestBtn.insertAdjacentElement("afterend",panel);
    }
    const choices=panel.querySelector("[data-navi-graphic-choices]");
    const canvas=panel.querySelector("[data-navi-graphic-canvas]");
    const reason=panel.querySelector("[data-navi-graphic-reason]");
    function draw(scene){
      const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
      c.clearRect(0,0,w,h);
      const bg=/^#[0-9a-f]{6}$/i.test(String(scene.backgroundColor||""))?scene.backgroundColor:"#172238";
      const grad=c.createLinearGradient(0,0,w,h);grad.addColorStop(0,bg);grad.addColorStop(1,"#101827");c.fillStyle=grad;c.fillRect(0,0,w,h);
      // Draw in painter's order: each path is a real surface, not a decorative primitive.
      for(const el of scene.graphicElements){
        const bw=Number(el.width)*w/100,bh=Number(el.height)*h/100,minSide=Math.max(1,Math.min(bw,bh));
        c.save();c.translate((Number(el.x)+Number(el.width)/2)*w/100,(Number(el.y)+Number(el.height)/2)*h/100);
        c.rotate((Number(el.rotation)||0)*Math.PI/180);c.globalAlpha=Number(el.opacity===undefined?1:el.opacity);
        c.fillStyle=el.color;c.strokeStyle=el.strokeColor||el.color;
        c.lineWidth=Math.max(1,minSide*Math.max(.002,Math.min(.08,Number(el.strokeWidth)||.012)));
        c.lineJoin="round";c.lineCap="round";
        const shadow=el.shadow&&typeof el.shadow==="object"?el.shadow:null;
        if(shadow&&/^#[0-9a-f]{6}$/i.test(String(shadow.color||""))){
          c.shadowColor=shadow.color;
          c.shadowBlur=Math.min(100,minSide*Math.max(0,Math.min(.18,Number(shadow.blur)||0)));
          c.shadowOffsetX=minSide*Math.max(-.25,Math.min(.25,Number(shadow.offsetX)||0));
          c.shadowOffsetY=minSide*Math.max(-.25,Math.min(.25,Number(shadow.offsetY)||0));
        }
        const gradient=el.fillGradient&&typeof el.fillGradient==="object"?el.fillGradient:null;
        if(gradient&&/^#[0-9a-f]{6}$/i.test(String(gradient.startColor||""))&&/^#[0-9a-f]{6}$/i.test(String(gradient.endColor||""))){
          const direction=gradient.direction||"diagonal";
          const coords=direction==="vertical"?[0,-bh/2,0,bh/2]:direction==="horizontal"?[-bw/2,0,bw/2,0]:[-bw/2,-bh/2,bw/2,bh/2];
          const fill=c.createLinearGradient(...coords);fill.addColorStop(0,gradient.startColor);fill.addColorStop(1,gradient.endColor);c.fillStyle=fill;
        }
        c.beginPath();
        for(const cmd of el.commands){
          const p=v=>Math.max(-1,Math.min(1,Number(v)||0)),op=String(cmd.op).toUpperCase();
          if(op==="M")c.moveTo(p(cmd.x)*bw/2,p(cmd.y)*bh/2);
          else if(op==="L")c.lineTo(p(cmd.x)*bw/2,p(cmd.y)*bh/2);
          else if(op==="Q")c.quadraticCurveTo(p(cmd.cx)*bw/2,p(cmd.cy)*bh/2,p(cmd.x)*bw/2,p(cmd.y)*bh/2);
          else if(op==="C")c.bezierCurveTo(p(cmd.c1x)*bw/2,p(cmd.c1y)*bh/2,p(cmd.c2x)*bw/2,p(cmd.c2y)*bh/2,p(cmd.x)*bw/2,p(cmd.y)*bh/2);
          else if(op==="Z")c.closePath();
          else if(op==="E")c.ellipse(p(cmd.x)*bw/2,p(cmd.y)*bh/2,Math.max(1,p(cmd.rx)*minSide/2),Math.max(1,p(cmd.ry)*minSide/2),0,0,Math.PI*2);
        }
        if(el.filled===true)c.fill();
        if(el.filled!==true||el.strokeColor)c.stroke();
        c.restore();
      }
    }
    choices.replaceChildren();
    plan.scenes.forEach((scene,index)=>{
      const button=document.createElement("button");button.type="button";
      button.textContent=String(scene.graphicReason||scene.title||("برداشت "+(index+1))).slice(0,90);
      button.style.cssText="padding:9px;border:1px solid var(--border-color,rgba(128,128,128,.4));border-radius:9px;background:transparent;color:inherit;";
      button.setAttribute("aria-pressed",String(index===0));
      button.addEventListener("click",()=>{
        choices.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===button)));
        draw(scene);reason.textContent=String(scene.graphicReason||"برداشت تصویری "+(index+1));
      });
      choices.append(button);
    });
    draw(plan.scenes[0]);reason.textContent=String(plan.scenes[0].graphicReason||"برداشت تصویری اول");panel.hidden=false;
  }
  function applyNaviGraphicTestReply(reply,provider=null){
    const planKeys=["reply","scenePlan","videoPlan","plan","payload","data","result","response","output","content","text"];
    const findPlan=(value,depth=0)=>{
      if(depth>8||value==null)return null;
      if(typeof value==="string"){
        const source=value.trim().replace(/^\uFEFF/,"");
        if(!source||source.length>160000)return null;
        const fenced=source.match(/^\x60\x60\x60(?:json)?\s*([\s\S]*?)\s*\x60\x60\x60$/i);
        const candidates=[fenced?fenced[1]:source];
        for(const candidate of candidates){
          try{const parsed=JSON.parse(candidate);const found=findPlan(parsed,depth+1);if(found)return found;}catch(e){}
          // Also accept a JSON object embedded in a short explanatory wrapper.
          for(let start=candidate.indexOf("{");start>=0;start=candidate.indexOf("{",start+1)){
            let level=0,inString=false,escaped=false;
            for(let i=start;i<candidate.length;i++){
              const ch=candidate[i];
              if(inString){if(escaped)escaped=false;else if(ch==="\\")escaped=true;else if(ch==='"')inString=false;continue;}
              if(ch==='"'){inString=true;continue;}
              if(ch==="{")level++;else if(ch==="}")level--;
              if(level===0){
                try{const parsed=JSON.parse(candidate.slice(start,i+1));const found=findPlan(parsed,depth+1);if(found)return found;}catch(e){}
                break;
              }
            }
          }
        }
        return null;
      }
      if(Array.isArray(value)){for(const item of value){const found=findPlan(item,depth+1);if(found)return found;}return null;}
      if(typeof value!=="object")return null;
      if(value.schema==="nava.video.scene-plan.v1"&&Array.isArray(value.scenes))return value;
      for(const key of planKeys){if(value[key]!==undefined){const found=findPlan(value[key],depth+1);if(found)return found;}}
      return null;
    };
    const plan=findPlan(reply);
    const error=validateNaviGraphicTestPlan(plan);
    if(error){
      // A malformed first completion is not the end of the graphic test.
      // Give NAVI one bounded format-repair attempt using the actual failed
      // output, while keeping this isolated from the video scene workflow.
      if(!graphicTestRepairAttempted&&typeof window.navaVideoNaviRequest==="function"){
        graphicTestRepairAttempted=true;
        if(graphicTestTimeout){clearTimeout(graphicTestTimeout);graphicTestTimeout=null;}
        const topic=(briefInput?.value||"").trim();
        const previous=typeof reply==="string"?reply:JSON.stringify(reply);
        const repairPrompt=[
          "پاسخ قبلی نتوانست به طرح Canvas قابل‌نمایش تبدیل شود. این بار آن را اصلاح کن و فقط JSON معتبر برگردان.",
          "موضوع تصویر: "+topic,
          "خطای اعتبارسنجی: "+error,
          "پاسخ قبلی برای اصلاح: "+String(previous||"").slice(0,10000),
          "قالب اجباری: "+JSON.stringify({schema:"nava.video.scene-plan.v1",scenes:[{graphicReason:"توضیح کوتاه",backgroundColor:"#172238",graphicElements:[{type:"path",x:0,y:0,width:100,height:100,color:"#ffffff",opacity:1,filled:true,rotation:0,commands:[{op:"M",x:-0.8,y:-0.5},{op:"C",c1x:-0.4,c1y:-0.8,c2x:0.4,c2y:-0.8,x:0.8,y:-0.5},{op:"L",x:0.8,y:0.5},{op:"Z"}]}]}]}),
          "فقط کلیدهای schema و scenes و graphicReason و backgroundColor و graphicElements و فیلدهای مجاز path را استفاده کن. هر مسیر حداقل دو فرمان و با M آغاز شود؛ فرمان‌ها فقط M,L,Q,C,Z,E و مختصات بین -1 و 1 باشند. یک تا چهار صحنه مجاز است. از توضیح و Markdown خودداری کن. خودِ موضوع را با لایه‌های معنادار و منحنی‌های طبیعی تصویرسازی کن، نه آیکون ساده."
        ].join("\\n");
        resultStatusNavi("پاسخ اول قابل‌نمایش نبود؛ NAVI یک بار در حال اصلاح ساختار و طرح است…");
        try{
          const sent=window.navaVideoNaviRequest({message:repairPrompt,videoPlan:true,images:[],graphicTest:true});
          if(sent){
            graphicTestTimeout=setTimeout(()=>finishNaviGraphicTest("پاسخ اصلاحی NAVI در زمان مجاز نرسید؛ دوباره آزمایش کن."),115000);
            return false;
          }
        }catch(repairError){console.warn("NAVA graphic test repair:",repairError);}
      }
      finishNaviGraphicTest("طرح آزمایشی پذیرفته نشد: "+error);
      return false;
    }
    try{showNaviGraphicTest(plan);}catch(error){finishNaviGraphicTest("نمایش مستقل طرح ناموفق بود: "+String(error.message||"خطای Canvas"));return false;}
    const providerLabel=provider?.name==="openrouter"
      ? "؛ منبع واقعی پاسخ: OpenRouter"+(provider.model?" — "+String(provider.model).slice(0,100):"")
      : provider?.name==="gemini"||provider?.name==="gemini-fallback"
        ? "؛ منبع واقعی پاسخ: Gemini"+(provider.model?" — "+String(provider.model).slice(0,100):"")
        : "";
    finishNaviGraphicTest("طرح مستقل آماده شد؛ پیش‌نمایش نمایش داده شد و صحنه‌های ویدیو تغییر نکردند."+providerLabel);
    return true;
  }
  naviGraphicTestBtn?.addEventListener("click",()=>{
    if(bookTestMode||naviGraphicTestMode){resultStatusNavi("ابتدا آزمایش فعال دیگر را پایان بده.");return;}
    const topic=(briefInput?.value||"").trim();
    if(!topic){resultStatusNavi("موضوع یا توضیح تصویری را در کادر NAVI بنویس.");briefInput?.focus();return;}
    if(typeof window.navaVideoNaviRequest!=="function"){resultStatusNavi("اتصال NAVI در دسترس نیست.");return;}
    naviGraphicTestMode=true;graphicTestRepairAttempted=false;naviGraphicTestBtn.disabled=true;
    const prompt=[
      "فقط طراح تصویرسازی مستقل Canvas هستی؛ هیچ درخواست ساخت ویدئو، سناریو، بریف، روایت، زمان‌بندی، تدوین یا تغییر صحنه‌های پروژه وجود ندارد.",
      "موضوع کاربر: "+topic,
      "موضوع را به اجزای واقعی و قابل‌مشاهده تحلیل کن و یک تصویرسازی کامل و حرفه‌ای بساز؛ خروجی باید در نگاه اول خودِ موضوع را نشان دهد، نه یک آیکون ساده یا نماد انتزاعی. سوژه اصلی باید حدود ۶۵ تا ۸۰ درصد قاب را اشغال کند، ترکیب‌بندی نامتقارن و دارای عمق باشد و از فاصله موبایل هم فوراً قابل‌شناسایی بماند.",
      "استاندارد کیفیت اجباری: تصویر را به ۱۰ تا ۱۶ لایه path معنادار تقسیم کن؛ هر لایه باید یک سطح واقعی از شیء باشد (سیلوئت، سطح جلویی/پشتی، ضخامت، لبه، نور، سایه، بافت یا جزئیات شاخص)، نه شکل تزئینی. از منحنی‌های C و Q برای فرم طبیعی استفاده کن. چند سطح هم‌پوشان با روشنایی متفاوت بساز تا حجم سه‌بعدی خوانا شود. برای سطوح بزرگ از رنگ‌های هماهنگ و سایه/گرادیان واقعی استفاده کن؛ خطوط جزئیات باید ظریف و در مقیاس درست باشند. از تقارن مکانیکی، چند مستطیل یا بیضی ساده، فضای خالی زیاد، خطوط کوتاه تزئینی و ظاهر آیکونی پرهیز کن. اگر موضوع کتاب باز است، ساختار آن باید شامل دو جلد خمیده با ضخامت قابل‌دیدن، عطف مرکزی، دسته‌های متعدد لبه کاغذ، صفحات کرم با انحنای طبیعی و سایه تماس، گوشه‌های برگشته ظریف و چند خط چاپی کم‌رنگ روی صفحات باشد؛ دو ستون سفید یا دو صفحه تخت بدون ضخامت کتاب محسوب نمی‌شوند. این مثال فقط معیار کیفیت و تجزیه اجزاست؛ برای هر موضوع، اجزای واقعی همان موضوع را استخراج کن.",
      "مثل یک تصویرگر و برنامه‌نویس Canvas حرفه‌ای، خودِ سوژه را از صفر و با pathهای مستقل، رنگ‌های دقیق، منحنی، سایه و گرادیان بساز. فرمان‌ها را می‌توانی به شکل {op:'moveTo',args:[x,y]} یا {op:'M',x,y} یا آرایه ['moveTo',x,y] ارائه کنی؛ همچنین points به شکل [[x,y],...] پذیرفته می‌شود. از فرمان‌های moveTo,lineTo,quadraticCurveTo,bezierCurveTo,closePath,ellipse استفاده کن. همه مختصات نرمال‌شده بین -1 و 1 باشند. هیچ تصویر آماده، SVG یا سرویس تولید تصویر استفاده نکن؛ طراحی باید از صفر با Canvas باشد.",
      "خروجی فقط JSON معتبر با schema nava.video.scene-plan.v1 و یک تا چهار برداشت در scenes باشد. هر برداشت یک scene مستقل است و کلید graphicElements را دقیقاً با همین نام و به‌صورت آرایه دارد؛ از کلیدهای layers یا elements استفاده نکن. graphicElements دست‌کم یک path داشته باشد. هر graphicElement دارای type=path، x,y,width,height درصدی، color هگز، opacity، filled بولی، rotation و commands باشد. سایه اختیاری است و اگر ارائه شد از color هگز، blur بین 0 تا 0.18 و offsetX/offsetY بین -0.25 تا 0.25 استفاده کند. گرادیان اختیاری است و startColor/endColor هگز و direction یکی از vertical,horizontal,diagonal دارد. هیچ شرطی درباره تعداد pathها، بسته بودن مسیر، filled بودن یا تعداد منحنی‌ها وجود ندارد. هر path فقط باید commands قابل‌اجرای Canvas داشته باشد: آرایه‌ای ۲ تا ۶۴ فرمانی که با M آغاز می‌شود؛ فرمان‌های مجاز M,L,Q,C,Z,E هستند و مختصاتِ ارائه‌شده باید عددی و در بازه -1 تا 1 باشند. سوژه را تا حد امکان واضح، بزرگ و وفادار به ظاهر واقعی‌اش ترسیم کن.",
      "هیچ JavaScript خام، eval یا کد قابل اجرا تولید نکن؛ هیچ توضیحی بیرون JSON ننویس. خروجی فقط برای پیش‌نمایش ثابت در پنل آزمایش است؛ هیچ صحنه، کارت، تنظیم یا فایل ویدئویی را ایجاد یا تغییر نده."
    ].join("\n");
    resultStatusNavi("NAVI در حال طراحی یک تصویر مستقل است…");
    try{
      const sent=window.navaVideoNaviRequest({message:prompt,videoPlan:true,images:[],graphicTest:true});
      if(!sent)finishNaviGraphicTest("ارسال درخواست به NAVI آغاز نشد؛ اتصال را بررسی کن.");
      else graphicTestTimeout=setTimeout(()=>finishNaviGraphicTest("پاسخ NAVI در زمان مجاز نرسید؛ دوباره آزمایش کن."),115000);
    }catch(error){finishNaviGraphicTest("ارسال درخواست ناموفق بود: "+String(error.message||"خطای ناشناخته"));}
  });
  $("navaVideoAskNavi")?.addEventListener("click",async(event)=>{
    if(($("navaTopicOutputMode")?.value||"scene")!=="scene")return;
    if(naviBaseBuildPending||smartAutoBuild||naviGraphicTestMode||recording||naviAutoRenderPending)return;
    const brief=String(briefInput?.value||"").trim(),button=event.currentTarget;
    if(!brief&&!scenes.length){resultStatusNavi("ابتدا موضوع ویدئو را بنویس یا عکسی انتخاب کن.");return;}
    naviBaseBuildPending=true;if(button)button.disabled=true;
    const source=scenes,originals=source.slice(),photos=originals.filter(asset=>!asset.generatedByNavi&&!asset.naviTimelineDerived),assets=[],created=[],pending=[];
    const validRun=()=>activeBuildMode()==="navi"&&scenes===source&&scenes.length===originals.length&&originals.every((asset,i)=>scenes[i]===asset)&&String(briefInput?.value||"").trim()===brief;
    let committed=false,tail=null,previousPhoto=-2,humanIdentity=null;
    try{
      const requestedSeconds=directRequestedDuration(brief),preferences=directCopyPreferences(brief);
      const engine=await loadNaviBaseEngine();if(!validRun())return;
      if(!engine.timeline||!engine.animate||!engine.generate)throw Error("موتور کامل NAVI آماده نیست؛ صفحه را تازه‌سازی کن.");
      resultStatusNavi("NAVI در حال تعیین تمام مراحل، مدت مناسب و پایان واقعی ویدئو است…");
      const descriptions=photos.map((asset,i)=>(i+1)+". "+String(asset.analysis?.report||asset.file?.name||"").slice(0,400)).join("\n");
      const timeline=await engine.timeline(brief,{requestedSeconds,photoCount:photos.length,descriptions,vision:photos.length?directCaptionReference(photos):null,...preferences});
      if(!validRun())return;
      const copy=normalizeDirectTimeline(brief,timeline,photos.length),shots=copy.shots,storageSize=directMotionStorageSize(shots);
      resultStatusNavi("روایت کامل: "+shots.length+" مرحله، "+copy.seconds+" ثانیه؛ ساخت صحنه‌ها آغاز شد…");
      for(let i=0;i<shots.length;i++){
        if(!validRun())return;
        const shot=shots[i],choice=directShotSource(shot,i,shots.length,photos,previousPhoto);
        const status=message=>{if(validRun())resultStatusNavi("مرحله "+(i+1)+" از "+shots.length+" ("+shot.seconds+" ثانیه نمایش، "+shot.motionSeconds+" ثانیه حرکت) — "+message);};
        let asset;
        if(choice.original){
          asset=photos[choice.photoIndex];status("استفاده از تصویر اصلی کاربر");
        }else if(choice.continues&&tail){
          status("ادامهٔ حرکت از آخرین فریم واقعی مرحله قبل…");
          const prev=assets.at(-1);
          asset=await createDirectShotAsset(tail,brief,i,{description:shot.description,motionRegions:prev.motionRegions,humanIdentity:prev.humanIdentity});created.push(asset);
        }else{
          status("طراحی تصویر اختصاصی همین مرحله با Canvas…");
          const generated=await engine.generate(shot.description,status,{shotMode:true,humanIdentity,actorPrompt:brief});
          if(!validRun())return;
          if(generated?.visionImage?.mimeType!=="image/jpeg"||!generated.visionImage.data)throw Error("تصویر اختصاصی مرحله کامل نشده است.");
          asset=await createDirectShotAsset(generated.blob,brief,i,{...generated,description:shot.description});created.push(asset);
          if(generated.humanIdentity)humanIdentity=generated.humanIdentity;
        }
        if(!validRun())return;
        assets.push(asset);previousPhoto=choice.photoIndex;tail=null;
        if(asset.animated)continue;
        if(shot.motionSeconds===0){
          const next=i+1<shots.length?directShotSource(shots[i+1],i+1,shots.length,photos,previousPhoto):null;
          if(next?.continues)tail=await captureDirectStill(asset);
          pending.push({asset,frames:null,motionSeconds:0});
          continue;
        }
        status("در حال ساخت کل کنش همین مرحله…");
        const frameCount=directMotionFrameCount(shot.motionSeconds);let frames;
        for(let attempt=0;attempt<2;attempt++){
          try{
            frames=await engine.animate(shot.description,asset.file,{baseCode:asset.baseCode||"",motionRegions:asset.motionRegions||[],shotMode:true,seconds:shot.motionSeconds,frameCount,storageSize,retryMotion:attempt===1},status);
            if(!Array.isArray(frames)||frames.length!==frameCount+1||frames.some((frame,index)=>!frame||frame.width!==frame.height||(index===frames.length-1?frame.width!==640:![640,storageSize].includes(frame.width)))){closeNaviMotionFrames(frames);frames=null;throw Error("فریم‌های حرکت مرحله معتبر نیستند.");}
            break;
          }catch(error){if(attempt||!validRun()||/نشست ورود|وارد نوا/i.test(String(error?.message)))throw error;status("حرکت این مرحله نیاز به اصلاح دارد؛ تلاش ایمن دوباره…");}
        }
        if(!validRun()){closeNaviMotionFrames(frames);return;}
        try{
          const next=i+1<shots.length?directShotSource(shots[i+1],i+1,shots.length,photos,previousPhoto):null;
          if(next?.continues)tail=await captureDirectTail(frames.at(-1));
          if(!validRun()){closeNaviMotionFrames(frames);return;}
          // Bound raster memory on phones. Every phase is independently animated;
          // only the stored preview/export bitmaps are downsized, not the actual tail reference.
          const size=storageSize;
          if(size<640&&typeof createImageBitmap==="function"){
            const prepared=[];
            try{for(const frame of frames){if(frame.width===size){prepared.push(frame);continue;}prepared.push(await createImageBitmap(frame,{resizeWidth:size,resizeHeight:size,resizeQuality:"high"}));frame.close();}}
            catch(error){closeNaviMotionFrames(prepared);throw error;}
            closeNaviMotionFrames(frames.filter(frame=>!prepared.includes(frame)));frames=prepared;
          }
          pending.push({asset,frames,motionSeconds:shot.motionSeconds});
        }catch(error){closeNaviMotionFrames(frames);throw error;}
        if(!validRun())return;
      }
      if(!validRun())return;
      // Do not publish a teaser or overwrite existing photos if any stage failed.
      // Commit only once every stage and its real motion are ready.
      stopPreview();
      const previousFrames=pending.map(entry=>({asset:entry.asset,frames:entry.asset.directMotionFrames,prompt:entry.asset.directMotionPrompt,motionSeconds:entry.asset.directMotionSeconds}));
      for(const entry of pending){entry.asset.directMotionFrames=entry.frames;entry.asset.directMotionPrompt=brief;entry.asset.directMotionSeconds=entry.motionSeconds;}
      scenes=assets;
      try{
        renderSceneList();refreshScenePhotoOptions();
        applyDirectCanvasScenes(assets,brief,copy);
      }catch(error){
        scenes=source;for(const entry of previousFrames){entry.asset.directMotionFrames=entry.frames;entry.asset.directMotionPrompt=entry.prompt;entry.asset.directMotionSeconds=entry.motionSeconds;}
        renderSceneList();refreshScenePhotoOptions();throw error;
      }
      committed=true;
      for(const entry of previousFrames)closeNaviMotionFrames(entry.frames);
      for(const old of originals)if(!assets.includes(old))disposeNaviAsset(old);
      ++naviAnalysisRun;naviVisionImages=assets.map(asset=>asset.analysis?.visionImage).filter(Boolean).slice(0,6);naviVideoAnalysisReady=true;
      const label=$("navaVideoNaviPhotosLabel");if(label)label.textContent=shots.length+" مرحلهٔ کامل آماده است؛ تصاویر اصلی حفظ شده‌اند.";
      saveModeState("navi");
      resultStatusNavi("تمام "+shots.length+" مرحله، حرکت و نوشته آماده‌اند؛ در حال ساخت فایل نهایی "+copy.seconds+" ثانیه‌ای…");
      naviAutoRenderPending=true;if(!renderBtn.disabled)renderBtn.click();else{naviAutoRenderPending=false;resultStatusNavi("تمام مراحل آماده‌اند؛ موتور خروجی در این مرورگر آماده نیست.");}
    }catch(error){if(validRun()||committed)resultStatusNavi("ساخت ویدئوی کامل NAVI ناموفق بود: "+String(error?.message||"خطای ناشناخته")+"؛ فایل ناقص صادر نشد و پروژه قبلی حفظ شد.");}
    finally{if(!committed){for(const entry of pending)closeNaviMotionFrames(entry.frames);for(const asset of created)disposeNaviAsset(asset);}naviBaseBuildPending=false;if(button)button.disabled=false;}
  });
  let renderTimer=0,renderWatchdog=0;
  let navaFfmpegInstance=null,navaFfmpegLoadPromise=null;
  async function transcodeWebmToMp4(webmBlob){
    if(!webmBlob||webmBlob.size>80000000)return null;
    const loadScript=()=>new Promise((resolve,reject)=>{
      if(window.FFmpegWASM?.FFmpeg){resolve(window.FFmpegWASM);return;}
      const existing=document.querySelector('script[data-nava-ffmpeg]');
      if(existing){existing.addEventListener("load",()=>resolve(window.FFmpegWASM),{once:true});existing.addEventListener("error",reject,{once:true});return;}
      const script=document.createElement("script");script.src="https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.15/dist/umd/ffmpeg.js";script.async=true;script.dataset.navaFfmpeg="1";script.onload=()=>resolve(window.FFmpegWASM);script.onerror=()=>reject(new Error("FFmpeg loader unavailable"));document.head.appendChild(script);
    });
    let coreUrl="",wasmUrl="",ffmpeg=null,progressHandler=null;
    try{
      say("در حال آماده‌سازی مبدل MP4؛ دریافت موتور تبدیل ممکن است حدود ۳۰ مگابایت باشد…");
      const api=await loadScript();
      if(!api?.FFmpeg)throw new Error("FFmpeg API unavailable");
      if(!navaFfmpegInstance){
        if(!navaFfmpegLoadPromise)navaFfmpegLoadPromise=(async()=>{
          const instance=new api.FFmpeg();
          const base="https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd";
          const toBlob=async(url,type)=>{const response=await fetch(url);if(!response.ok)throw new Error("FFmpeg core download failed");return URL.createObjectURL(new Blob([await response.arrayBuffer()],{type}));};
          coreUrl=await toBlob(base+"/ffmpeg-core.js","text/javascript");
          wasmUrl=await toBlob(base+"/ffmpeg-core.wasm","application/wasm");
          await instance.load({coreURL:coreUrl,wasmURL:wasmUrl});
          return instance;
        })();
        navaFfmpegInstance=await navaFfmpegLoadPromise;
      }
      ffmpeg=navaFfmpegInstance;
      progressHandler=({progress:ratio})=>{if(Number.isFinite(ratio))progress.style.width=Math.min(99,Math.max(0,ratio*100))+"%";};
      ffmpeg.on("progress",progressHandler);
      const input=new Uint8Array(await webmBlob.arrayBuffer());
      await ffmpeg.writeFile("nava-input.webm",input);
      say("در حال تبدیل ویدئو به MP4؛ در گوشی ممکن است کمی زمان ببرد…");
      const exitCode=await ffmpeg.exec(["-i","nava-input.webm","-c:v","libx264","-preset","ultrafast","-crf","24","-pix_fmt","yuv420p","-c:a","aac","-b:a","128k","-movflags","+faststart","nava-output.mp4"]);
      if(exitCode!==0)throw new Error("FFmpeg conversion failed");
      const data=await ffmpeg.readFile("nava-output.mp4");
      if(!data||!data.length)throw new Error("Empty MP4 output");
      try{await ffmpeg.deleteFile("nava-input.webm");await ffmpeg.deleteFile("nava-output.mp4");}catch(_){}
      return new Blob([data],{type:"video/mp4"});
    }catch(error){
      if(!navaFfmpegInstance)navaFfmpegLoadPromise=null;
      console.warn("NAVA WebM to MP4 conversion:",error);
      say("تبدیل MP4 روی این گوشی در دسترس نشد؛ فایل WebM سالم نگه داشته می‌شود.");
      return null;
    }finally{
      if(ffmpeg&&progressHandler)try{ffmpeg.off("progress",progressHandler);}catch(_){}
      if(ffmpeg){try{ffmpeg.terminate();}catch(_){}if(navaFfmpegInstance===ffmpeg)navaFfmpegInstance=null;navaFfmpegLoadPromise=null;}
      if(coreUrl)URL.revokeObjectURL(coreUrl);
      if(wasmUrl)URL.revokeObjectURL(wasmUrl);
    }
  }
  async function tryMediabunnyMp4(renderStory,renderDuration){
    const MB=window.Mediabunny;
    if(!MB||!MB.Output||!MB.CanvasSource||!MB.Mp4OutputFormat||!MB.BufferTarget)return false;
    let output=null,videoSource=null,audioSource=null,audioEncodedPackets=0;
    try{
      const lowPower=isLowPowerDevice();
      let fps=activeBuildMode()==="navi"?18:20;
      let [width,height]=dimensions();
      let quality=new MB.Quality({bitrate:activeBuildMode()==="navi"?1500000:lowPower?1200000:2200000});
      let videoCodec=await MB.getFirstEncodableVideoCodec(["avc"],{width,height,frameRate:fps,quality});
      let isMp4=videoCodec==="avc";
      // Older Android encoders may reject AVC at 540p/15fps but accept a
      // smaller hardware profile. Retry once before falling back to WebM.
      if(!isMp4&&lowPower){
        const landscape=formatInput.value==="landscape";
        width=landscape?640:360;height=landscape?360:640;fps=15;
        quality=new MB.Quality({bitrate:600000});
        try{
          videoCodec=await MB.getFirstEncodableVideoCodec(["avc"],{width,height,frameRate:fps,quality});
          isMp4=videoCodec==="avc";
        }catch(_){videoCodec=null;}
        if(isMp4){
          canvas.width=width;canvas.height=height;
          const wrap=root.querySelector(".nava-video-canvas-wrap");
          if(wrap)wrap.style.aspectRatio=width+" / "+height;
        }
      }
      if(!isMp4){
        if(lowPower)return false;
        videoCodec=await MB.getFirstEncodableVideoCodec(["vp9"],{width,height,frameRate:fps,quality});
        if(videoCodec!=="vp9")return false;
      }
      let audioBuffer=null,audioCodec=isMp4?"aac":"opus";
      const musicEnabled=selectedMusicMode()!=="none";
      const soundEvents=collectVideoSoundEvents(renderStory);
      const transitionEvents=soundEvents.filter(event=>event.source==="navi-image-sound");
      if((musicEnabled&&(musicUrl||musicFile))||soundEvents.length){
        const AudioContextClass=window.AudioContext||window.webkitAudioContext;
        if(!AudioContextClass)return false;
        if(!audioContext)audioContext=new AudioContextClass();
        await audioContext.resume();
        await preloadNaviSoundEffects(renderStory);
        const sampleRate=lowPower?32000:48000,frameCount=Math.max(1,Math.ceil(renderDuration*sampleRate));
        audioBuffer=audioContext.createBuffer(2,frameCount,sampleRate);
        if(musicEnabled&&(musicUrl||musicFile)){
          let sourceBlob=musicFile;
          if(!sourceBlob&&musicUrl){const response=await fetch(musicUrl);if(!response.ok)return false;sourceBlob=await response.blob();}
          if(!sourceBlob)return false;
          const decoded=await audioContext.decodeAudioData(await sourceBlob.arrayBuffer());
          const gain=Math.max(0,Number(musicVolume.value)/100),fade=Math.max(0,Number(fadeInput.value)||0);
          for(let ch=0;ch<2;ch++){
            const input=decoded.getChannelData(Math.min(ch,decoded.numberOfChannels-1)),out=audioBuffer.getChannelData(ch);
            for(let n=0;n<frameCount;n++){
              const t=n/sampleRate,remaining=renderDuration-t,sourceIndex=Math.min(input.length-1,Math.floor(t*decoded.sampleRate));
              const envelope=fade>0?Math.max(0,Math.min(1,t/fade,remaining/fade)):1;
              // Keep the music at its selected level when scene/text sound effects play.
              // Effects are mixed as a separate foreground layer below, matching preview behavior.
              out[n]+=input[sourceIndex]*gain*envelope;
            }
          }
        }
        const addSample=(index,value)=>{if(index<0||index>=frameCount)return;audioBuffer.getChannelData(0)[index]+=value;audioBuffer.getChannelData(1)[index]+=value*.94;};
        const otherSoundEvents=soundEvents.filter(event=>event.source!=="navi-image-sound").slice(0,48);
        [...transitionEvents,...otherSoundEvents].sort((a,b)=>a.time-b.time).forEach(event=>{
          const start=Math.max(0,Math.floor(event.time*sampleRate));if(start>=frameCount)return;
          const assetId=naviSoundTypeMap[event.type],assetBuffer=assetId&&naviSoundBuffers.get(assetId);
          if(assetBuffer){const sourceData=assetBuffer.getChannelData(0),maxDuration=(event.type==="computer"||event.type==="robot")?1.8:assetBuffer.duration,count=Math.min(frameCount-start,Math.ceil(Math.min(assetBuffer.duration,maxDuration)*sampleRate));for(let n=0;n<count;n++){const sourceIndex=Math.min(sourceData.length-1,Math.floor(n*assetBuffer.sampleRate/sampleRate));addSample(start+n,sourceData[sourceIndex]*(event.source==="navi-image-sound"?.72:.48));}return;}
          const typeCount=event.reveal==="word"?Math.max(1,event.wordCount||1):Math.max(1,event.length||1);const duration=event.type==="page-turn"?.72:event.type==="whoosh"?.72:event.type==="sparkle"?.62:event.type==="impact"?.42:event.type==="chime"?.46:event.type==="rustle"?.36:event.type==="shutter"?.14:event.type==="click"?.07:event.type==="pop"?.22:event.type==="type"?(event.reveal==="word"?typeCount/1.8:event.reveal==="char"?typeCount/8:.64):.48;
          const count=Math.min(frameCount-start,Math.ceil(duration*sampleRate));
          for(let n=0;n<count;n++){
            const t=n/sampleRate,p=n/count;let sample=0;
            if(event.type==="impact"){
              sample=Math.sin(2*Math.PI*(105-58*p)*t)*Math.exp(-t*12)*.48+Math.sin(2*Math.PI*1450*t)*Math.exp(-t*95)*.12;
            }else if(event.type==="whoosh"){
              sample=Math.sin(n*12.9898)*Math.cos(n*4.1414)*Math.sin(Math.PI*p)*.2;
            }else if(event.type==="sparkle"){
              sample=(Math.sin(2*Math.PI*(1050+900*p)*t)+.55*Math.sin(2*Math.PI*(1680+700*p)*t))*Math.exp(-t*5)*.16;
            }else if(event.type==="page-turn"){
              // Use deterministic broadband paper noise in the offline export mixer.
              // The preview uses true random noise; the previous trigonometric pseudo-noise
              // could partially cancel and make the page-turn cue nearly inaudible in MP4.
              let noiseState=(n+1)^0x6d2b79f5;
              noiseState=Math.imul(noiseState^(noiseState>>>15),noiseState|1);
              noiseState^=noiseState+Math.imul(noiseState^(noiseState>>>7),noiseState|61);
              const paperNoise=((noiseState^(noiseState>>>14))>>>0)/2147483648-1;
              const paperEnvelope=Math.sin(Math.PI*p)*(.82-.18*p);
              sample=(paperNoise*paperEnvelope*.88+Math.sin(2*Math.PI*(210-115*p)*t)*paperEnvelope*.32);
            }else if(event.type==="type"){
              const interval=event.reveal==="word"?1/1.8:event.reveal==="char"?1/8:.16;
              const tick=t%interval;
              sample=tick<.018?Math.sin(2*Math.PI*1750*tick)*Math.exp(-tick*125)*.075:0;
            }else if(event.type==="pop"){
              sample=Math.sin(2*Math.PI*(520-330*p)*t)*Math.exp(-t*17)*.28;
            }else if(event.type==="click"){
              sample=(Math.sin(2*Math.PI*1250*t)+.35*Math.sin(2*Math.PI*720*t))*Math.exp(-t*85)*.20;
            }else if(event.type==="shutter"){
              sample=(Math.sin(n*31.7)*Math.cos(n*7.13)*.55+Math.sin(2*Math.PI*2400*t)*.45)*Math.exp(-t*34)*.16;
            }else if(event.type==="chime"){
              sample=(Math.sin(2*Math.PI*980*t)+.55*Math.sin(2*Math.PI*1580*t)+.25*Math.sin(2*Math.PI*2140*t))*Math.exp(-t*5)*.10;
            }else if(event.type==="rustle"){
              sample=(Math.sin(n*19.17)*Math.cos(n*5.41)*.45+Math.sin(2*Math.PI*(420-180*p)*t)*.35)*Math.sin(Math.PI*p)*.18;
            }else if(naviSoundTypeMap[event.type]){
              sample=Math.sin(2*Math.PI*(760-340*p)*t)*Math.exp(-t*8)*.12;
            }
            const envelope=Math.min(1,p*18)*(event.type==="whoosh"?Math.min(1,(1-p)*8):1);
            // Keep NAVI's image-turn cues clearly audible in the final mix.
            // The preview plays effects as a separate foreground layer; the offline
            // export must compensate for music masking rather than merely encode a track.
            const effectGain=event.type==="page-turn"?1.9:event.type==="rustle"?1.75:1;
            addSample(start+n,sample*envelope*effectGain);
          }
        });
        for(let ch=0;ch<2;ch++){
          const data=audioBuffer.getChannelData(ch);
          for(let n=0;n<data.length;n++)data[n]=Math.max(-.96,Math.min(.96,data[n]));
        }
        let audioReady=await MB.canEncodeAudio(audioCodec);
        if(!audioReady&&audioCodec==="aac"&&window.MediabunnyAacEncoder?.registerAacEncoder){
          window.MediabunnyAacEncoder.registerAacEncoder();
          audioReady=await MB.canEncodeAudio("aac");
        }
        if(!audioReady&&isMp4){
          videoCodec=await MB.getFirstEncodableVideoCodec(["vp9"],{width,height,frameRate:fps,quality});
          isMp4=false;audioCodec="opus";audioReady=videoCodec==="vp9"&&await MB.canEncodeAudio("opus");
        }
        if(!audioReady)return false;
      }
      // Put MP4 movie metadata (moov atom) at the beginning so Telegram and other
      // messaging apps can read the full duration before/while uploading.
      const outputFormat=isMp4?new MB.Mp4OutputFormat({fastStart:"in-memory"}):new MB.WebMOutputFormat();
      output=new MB.Output({format:outputFormat,target:new MB.BufferTarget()});
      videoSource=new MB.CanvasSource(canvas,{codec:videoCodec,quality,latencyMode:"quality",hardwareAcceleration:"prefer-hardware"});
      output.addVideoTrack(videoSource,{frameRate:fps});
      if(audioBuffer){
        audioSource=new MB.AudioBufferSource({
          codec:audioCodec,
          quality:new MB.Quality({bitrate:128000}),
          transform:{numberOfChannels:2,sampleRate:audioBuffer.sampleRate},
          onEncodedPacket:()=>{audioEncodedPackets++;}
        });
        output.addAudioTrack(audioSource);
      }
      await output.start();
      if(audioBuffer)await audioSource.add(audioBuffer);
      const totalFrames=Math.max(1,Math.ceil(renderDuration*fps));
      const hasAnimatedGif=renderStory.length
        ?renderStory.some(scene=>(scene.imageIds||[]).some(id=>scenes.some(asset=>photoId(asset)===id&&asset.animated))||(scene.imageIndex>=0&&scenes[scene.imageIndex]?.animated))
        :scenes.some(asset=>asset.animated);
      for(let frame=0;frame<totalFrames;frame++){
        if(!recording)throw new Error("render-cancelled");
        // Animated GIFs are advanced by the browser image decoder on its own
        // clock. The offline encoder normally renders faster than real time,
        // which repeatedly samples the same GIF frame. Pace only GIF exports
        // so the decoder can advance before each canvas capture.
        if(hasAnimatedGif)await new Promise(resolve=>setTimeout(resolve,Math.ceil(1000/fps)));
        const t=frame/fps;
        drawFrame(t,renderStory,renderDuration);
        await videoSource.add(t,1/fps,{keyFrame:frame===0});
        if(frame%5===0){
          progress.style.width=Math.min(99,(frame+1)/totalFrames*100)+"%";
          if(frame%20===0)await new Promise(resolve=>setTimeout(resolve,0));
        }
      }
      videoSource.close();videoSource=null;
      if(audioSource){audioSource.close();audioSource=null;}
      await output.finalize();
      const buffer=output.target.buffer;
      if(!buffer||!buffer.byteLength)throw new Error("empty-render-output");
      let finalBlob=new Blob([buffer],{type:isMp4?"video/mp4":"video/webm"});
      if(audioBuffer){
        if(audioEncodedPackets<1)throw new Error("music-audio-encoder-produced-no-packets");
        if(!MB.Input||!MB.BlobSource||!MB.ALL_FORMATS)throw new Error("music-track-validation-unavailable");
        const checkInput=new MB.Input({source:new MB.BlobSource(finalBlob),formats:MB.ALL_FORMATS});
        try{
          const encodedAudioTrack=await checkInput.getPrimaryAudioTrack();
          if(!encodedAudioTrack)throw new Error("music-track-missing-from-rendered-file");
        }finally{try{checkInput.dispose();}catch(_){}}
      }
      let extension=isMp4?"mp4":"webm";
      if(!isMp4){
        say("ویدئو با زمان‌بندی دقیق ساخته شد؛ در حال تبدیل به MP4…");
        const converted=await transcodeWebmToMp4(finalBlob);
        if(converted){finalBlob=converted;extension="mp4";}
      }
      if(outputUrl)URL.revokeObjectURL(outputUrl);
      outputUrl=URL.createObjectURL(finalBlob);
      const video=$("navaVideoOutput");video.src=outputUrl;
      const link=$("navaVideoDownload");link.href=outputUrl;link.download="nava-multiphoto-video."+extension;link.hidden=false;
      result.hidden=false;progress.style.width="100%";
      resize();drawFrame(0);
      say(extension==="mp4"?"ویدئوی MP4 آماده شد؛ می‌توانی آن را پخش یا دریافت کنی.":"ویدئوی روان با فرمت WebM آماده شد؛ این مرورگر تبدیل MP4 را پشتیبانی نکرد.");
      if(renderStory.some(scene=>scene.directCanvasCaption))resultStatusNavi("ویدئوی کامل همراه با نوشته آماده و قابل دریافت است ("+extension.toUpperCase()+").");
      if(naviAutoRenderPending){naviAutoRenderPending=false;if(typeof window.navaVideoAssistantClose==="function")window.navaVideoAssistantClose();}
      return true;
    }catch(error){
      try{videoSource?.close();}catch(_){}
      try{audioSource?.close();}catch(_){}
      try{if(output&&output.state!=="finalized"&&output.state!=="canceled")await output.cancel();}catch(_){}
      naviAutoRenderPending=false;
      if(error?.message!=="render-cancelled")console.warn("NAVA Mediabunny render:",error);
      return false;
    }
  }
  function finishRender(message){
    if(renderTimer){clearInterval(renderTimer);renderTimer=0;}
    if(renderWatchdog){clearTimeout(renderWatchdog);renderWatchdog=0;}
    if(recorder&&recorder.state!=="inactive"){try{recorder.stop();}catch(_){}}
    else if(recording){recording=false;renderBtn.disabled=false;previewBtn.disabled=false;say(message||"ضبط ویدئو متوقف شد.");}
  }
  renderBtn.addEventListener("click",async()=>{
    if(bookTestMode){say("برای ساخت ویدئوی عادی ابتدا از حالت آزمایش کتاب خارج شو.");return;}
    if((!scenes.length&&!storyData().length&&!titleInput.value.trim()&&!subtitleInput.value.trim()&&!textInput?.value.trim())||recording)return;
    if(!window.MediaRecorder||!canvas.captureStream){say("این مرورگر ضبط ویدئو را پشتیبانی نمی‌کند.");return;}
    try{
      stopPreview();
      const renderStory=storyData();
      await preloadVideoFonts(renderStory);
      await preloadNaviIllustrations(renderStory);
      await prepareDepthMotion(renderStory);
      const renderDuration=renderStory.length?renderStory.reduce((sum,s)=>sum+s.duration,0):(Number(durationInput?.value)||8);
      const naviExport=activeBuildMode()==="navi";
      if(renderStory.length>1) say("در حال ساخت "+renderStory.length+" صحنه متوالی…");
      resize();drawFrame(0,renderStory,renderDuration);
      // Route uploaded music through the same deterministic offline audio mixer as
      // generated sound effects. This embeds encoded AAC/Opus directly in the
      // rendered container instead of relying on MediaRecorder stream capture.
      const hasUploadedMusic=selectedMusicMode()!=="none"&&!!(musicFile||musicUrl);
      const hasNaviSceneAudio=collectVideoSoundEvents(renderStory).some(event=>event.source==="navi-image-sound");
      if(window.Mediabunny&&(hasUploadedMusic||naviExport||!hasNaviSceneAudio||isLowPowerDevice())){
        recording=true;renderBtn.disabled=true;previewBtn.disabled=true;progress.style.width="0%";
        say(naviExport?"در حال رندر آفلاین NAVI با زمان‌بندی ثابت فریم‌ها و صدای هماهنگ؛ لطفاً صفحه را باز و روشن نگه دار.":isLowPowerDevice()?"در حال ساخت MP4 سبک با وضوح ۵۴۰p؛ لطفاً صفحه را باز و روشن نگه دار.":"در حال ساخت MP4 با موتور رندر مستقیم؛ لطفاً صفحه را باز و روشن نگه دار.");
        const mp4Ready=await tryMediabunnyMp4(renderStory,renderDuration);
        recording=false;renderBtn.disabled=false;previewBtn.disabled=false;
        if(mp4Ready){if(naviAutoRenderPending){naviAutoRenderPending=false;if(typeof window.navaVideoAssistantClose==="function")window.navaVideoAssistantClose();}return;}
        resize();drawFrame(0,renderStory,renderDuration);
        say("این گوشی از رمزگذاری مستقیم MP4 پشتیبانی نکرد؛ مسیر سازگار مرورگر فعال می‌شود…");
      }
      // Prefer broadly compatible MP4/H.264 + AAC when this browser can record it.
      // Keep WebM as a truthful fallback; never rename a WebM blob to .mp4.
      const isAndroid=/Android/i.test(navigator.userAgent||"");
      const mp4Candidates=[
        'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
        'video/mp4;codecs=avc1.42E01E',
        "video/mp4"
      ];
      const webmCandidates=[
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm"
      ];
      // Prefer native MP4/H.264 on every platform for compatibility with
      // gallery apps and social platforms. Use WebM only when this browser
      // does not advertise a usable MP4 recording type.
      const mimeCandidates=[...mp4Candidates,...webmCandidates]
        .filter(type=>{try{return MediaRecorder.isTypeSupported(type);}catch(_){return false;}});
      // WebM fallback uses a lighter render profile on mobile encoders.
      lowPowerRender=isLowPowerDevice()||!!mimeCandidates[0]?.toLowerCase().startsWith("video/webm");
      resize();drawFrame(0,renderStory,renderDuration);
      const renderFps=naviExport?18:lowPowerRender?20:deviceProfile.level==="high"?24:20;
      const stream=canvas.captureStream(renderFps);
      const musicEnabled=selectedMusicMode()!=="none";
      const renderStorySounds=collectVideoSoundEvents(renderStory).length>0;
      if((musicEnabled&&musicElement)||renderStorySounds){
        const AudioContextClass=window.AudioContext||window.webkitAudioContext;
        if(!AudioContextClass)throw new Error("مرورگر از پردازش صدای موسیقی و افکت‌ها پشتیبانی نمی‌کند.");
        if(!audioContext||audioContext.state==="closed")audioContext=new AudioContextClass();
        if(!audioDestination||audioDestination.stream.getAudioTracks().every(track=>track.readyState==="ended")){audioDestination=audioContext.createMediaStreamDestination();if(musicGain)musicGain.connect(audioDestination);}
        if(musicElement&&!musicGain){
          audioSource=audioContext.createMediaElementSource(musicElement);
          musicGain=audioContext.createGain();
          audioSource.connect(musicGain);musicGain.connect(audioDestination);
        }
        await audioContext.resume();
        if(!audioDestination)throw new Error("اتصال صدای خروجی آماده نشد.");
        if(musicElement&&musicGain)musicGain.gain.value=Math.max(0,Number(musicVolume.value)/100);
        audioDestination.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
      }
      chunks=[];recording=true;renderBtn.disabled=true;previewBtn.disabled=true;progress.style.width="0%";
      let mime="";
      recorder=null;
      for(const candidate of mimeCandidates){
        try{
          recorder=new MediaRecorder(stream,{mimeType:candidate,videoBitsPerSecond:naviExport?1500000:lowPowerRender?1200000:deviceProfile.level==="high"?3200000:2200000});
          mime=recorder.mimeType||candidate;
          break;
        }catch(_){recorder=null;}
      }
      if(!recorder){
        stream.getTracks().forEach(t=>t.stop());
        recording=false;renderBtn.disabled=false;previewBtn.disabled=false;
        say("این مرورگر ضبط MP4 یا WebM سازگار را پشتیبانی نمی‌کند.");
        return;
      }
      recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data);};
      recorder.onerror=()=>{
        naviAutoRenderPending=false;
        stream.getTracks().forEach(t=>t.stop());if(musicElement)musicElement.pause();
        recording=false;renderBtn.disabled=false;previewBtn.disabled=false;
        if(renderTimer){clearInterval(renderTimer);renderTimer=0;}
        if(renderWatchdog){clearTimeout(renderWatchdog);renderWatchdog=0;}
        say("ضبط ویدئو با خطا متوقف شد؛ دوباره تلاش کن.");
      };
      recorder.onstop=async()=>{
        if(renderTimer){clearInterval(renderTimer);renderTimer=0;}
        if(renderWatchdog){clearTimeout(renderWatchdog);renderWatchdog=0;}
        stream.getTracks().forEach(t=>t.stop());if(musicElement)musicElement.pause();
        recording=false;renderBtn.disabled=true;previewBtn.disabled=true;
        lowPowerRender=false;resize();drawFrame(0);
        const actualMime=recorder?.mimeType||mime;
        let blob=new Blob(chunks,{type:actualMime});
        if(!blob.size){naviAutoRenderPending=false;renderBtn.disabled=false;previewBtn.disabled=false;say("فایل ویدئو خالی ساخته شد؛ لطفاً دوباره تلاش کن.");return;}
        let extension=actualMime.toLowerCase().startsWith("video/mp4")?"mp4":"webm";
        const expectsAudio=!!((musicEnabled&&musicElement)||renderStorySounds);
        // Do not hand out a silent export: verify the captured audio track before publishing it.
        if(expectsAudio&&window.Mediabunny?.Input&&window.Mediabunny?.BlobSource&&window.Mediabunny?.ALL_FORMATS){
          let hasAudioTrack=false;
          let checkInput=null;
          try{
            checkInput=new window.Mediabunny.Input({source:new window.Mediabunny.BlobSource(blob),formats:window.Mediabunny.ALL_FORMATS});
            hasAudioTrack=!!(await checkInput.getPrimaryAudioTrack());
          }catch(error){console.warn("NAVA export audio validation:",error);}
          finally{try{checkInput?.dispose();}catch(_){}}
          if(!hasAudioTrack){
            naviAutoRenderPending=false;renderBtn.disabled=false;previewBtn.disabled=false;
            say("ترک صدای خروجی تأیید نشد؛ برای جلوگیری از تحویل ویدئوی بی‌صدا، فایل منتشر نشد. دوباره با صدای ورودی امتحان کن.");
            return;
          }
        }
        if(extension==="webm"&&!isLowPowerDevice()){
          const converted=await transcodeWebmToMp4(blob);
          if(converted){blob=converted;extension="mp4";}
        }
        renderBtn.disabled=false;previewBtn.disabled=false;
        if(outputUrl)URL.revokeObjectURL(outputUrl);outputUrl=URL.createObjectURL(blob);
        const video=$("navaVideoOutput");video.src=outputUrl;
        const link=$("navaVideoDownload");link.href=outputUrl;link.download="nava-multiphoto-video."+extension;link.hidden=false;
        result.hidden=false;progress.style.width="100%";
        say(extension==="mp4"?"ویدئوی MP4 آماده شد؛ می‌توانی آن را پخش یا دریافت کنی.":"تبدیل MP4 روی این گوشی انجام نشد؛ فایل WebM آماده دریافت است.");
        if(renderStory.some(scene=>scene.directCanvasCaption))resultStatusNavi("ویدئوی کامل همراه با نوشته آماده و قابل دریافت است ("+extension.toUpperCase()+").");
        if(naviAutoRenderPending){naviAutoRenderPending=false;if(typeof window.navaVideoAssistantClose==="function")window.navaVideoAssistantClose();}
      };
      recorder.start(250);
      // Start captured audio only after MediaRecorder is running; otherwise short
      // opening effects can finish before the recorder begins collecting samples.
      if(renderStorySounds&&audioDestination&&audioContext){
        // Preview audio nodes are separate; schedule a fresh effect pass into the captured export stream.
        stopSoundNodes();
        scheduleSoundEffects(renderStory,audioDestination,audioContext.currentTime+.035);
      }
      if(musicEnabled&&musicElement){
        musicElement.currentTime=0;
        try{await musicElement.play();}catch(error){console.warn("NAVA export music playback:",error);}
      }
      const start=performance.now(),duration=renderDuration,fade=Number(fadeInput.value),baseVolume=Math.max(0,Number(musicVolume.value)/100);
      const tick=()=>{
        if(!recording)return;
        const t=Math.min((performance.now()-start)/1000,duration);
        drawFrame(t,renderStory,duration);
        if(musicEnabled&&musicElement&&musicGain){
          const remaining=duration-t;
          const factor=fade>0?Math.max(0,Math.min(1,t/fade,remaining/fade)):1;
          musicGain.gain.setTargetAtTime(baseVolume*factor,audioContext.currentTime,0.04);
        }
        progress.style.width=Math.min(100,t/duration*100)+"%";
        if(t>=duration){finishRender();return;}
      };
      say(naviExport?"حالت روان NAVI فعال است: خروجی ۵۴۰p با ۱۸ فریم بر ثانیه؛ صفحه را باز و روشن نگه دار.":isLowPowerDevice()?"حالت سبک فعال است: خروجی ۵۴۰p با ۲۰ فریم بر ثانیه؛ صفحه را باز و روشن نگه دار.":"در حال ساخت ویدئو با تنظیمات متناسب با توان دستگاه؛ لطفاً صفحه را باز و روشن نگه دار.");
      tick();
      // Match drawing cadence to the actual capture rate; avoid wasted frames.
      renderTimer=setInterval(tick,Math.round(1000/renderFps));
      renderWatchdog=setTimeout(()=>{if(recording)finishRender("ساخت ویدئو بیش از زمان مجاز طول کشید؛ دوباره با عکس‌های کم‌حجم‌تر امتحان کن.");},(duration+20)*1000);
    }catch(e){
      recording=false;
      if(recorder&&recorder.state!=="inactive"){try{recorder.stop();}catch(_){}}
      renderBtn.disabled=false;previewBtn.disabled=false;
      say("ساخت ویدئو ناموفق بود: "+(e.message||"خطای ناشناخته"));
    }
  });
  syncSetupMode();
  window.NavaTopicOutputRouter?.mount(root,{sceneBusy:()=>naviBaseBuildPending||smartAutoBuild||naviGraphicTestMode||recording||naviAutoRenderPending,stopScenePreview:stopPreview});
  say("چند عکس یا صحنه متنی اضافه کن تا ساخت ویدئو را شروع کنیم.");
})();