/* NAVI carousel artwork bridge: reuses the direct Canvas design pipeline. */
(()=>{'use strict';
const API='https://nava-music-api.honrrpower.workers.dev/navi-chat';
const TOPIC_ART_RULE='قانون بخش موضوعی: فقط اشیا، ابزار، محیط و خود فرایند را تصویرسازی کن؛ هیچ انسان، شخصیت انسانی، چهره، بدن، دست یا بازو اضافه نکن حتی اگر نام حرفه یا شخص در تیتر آمده باشد. عمل را با تغییر وضعیت خود اشیا بیان کن. این قانون بر شرح اسلاید و نقشه مقدم است.';
function topicHumanEntity(entity){
 const label=[entity?.kind,entity?.name].filter(Boolean).join(' ').replace(/[يى]/g,'ی').replace(/ك/g,'ک');
 return /\b(?:human|person|people|man|woman|boy|girl|chef|cook|worker|teacher|doctor|gardener|mechanic|driver|human[_ -]?character|hand|arm)\b/i.test(label)||/(?:^|[\s‌،؛:])(?:انسان|آدم|شخصیت انسانی|شخص|آشپز|باغبان|مکانیک|معلم|پزشک|کارگر|راننده|مرد|زن|دختر|پسر|دست انسان|بازوی انسان)(?:$|[\s‌،؛:])/.test(label);
}
function animalEntity(entity){
 const kind=String(entity?.kind||'').trim().replace(/[يى]/g,'ی').replace(/ك/g,'ک');
 const name=String(entity?.name||'').trim().replace(/[يى]/g,'ی').replace(/ك/g,'ک');
 const animalPattern=/\b(?:animal|bird|mammal|reptile|fish|cat|dog|wolf|horse|cow|sheep|goat|rabbit|fox|deer|lion|tiger|bear|elephant|monkey|duck|chicken|eagle|parrot|snake|turtle|frog|whale|dolphin)\b/i;
 const persianAnimalPattern=/(?:حیوان|جانور|پرنده|پستاندار|خزنده|ماهی|گربه|سگ|گرگ|اسب|گاو|گوسفند|بز|خرگوش|روباه|گوزن|شیر|ببر|خرس|فیل|میمون|اردک|مرغ|عقاب|طوطی|مار|لاک‌پشت|قورباغه|نهنگ|دلفین)/;
 if(animalPattern.test(kind)||persianAnimalPattern.test(kind))return true;
 // Names are accepted only when they identify the creature itself. Descriptive
 // labels such as "animal population chart" must not activate the animal renderer.
 return animalPattern.test(name)&&/^(?:an?\s+)?(?:animal|bird|mammal|reptile|fish|cat|dog|wolf|horse|cow|sheep|goat|rabbit|fox|deer|lion|tiger|bear|elephant|monkey|duck|chicken|eagle|parrot|snake|turtle|frog|whale|dolphin)$/i.test(name)
   ||/^(?:حیوان|جانور|پرنده|پستاندار|خزنده|ماهی|گربه|سگ|گرگ|اسب|گاو|گوسفند|بز|خرگوش|روباه|گوزن|شیر|ببر|خرس|فیل|میمون|اردک|مرغ|عقاب|طوطی|مار|لاک‌پشت|قورباغه|نهنگ|دلفین)$/.test(name);
}

function extractPlan(value,depth=0){
 if(depth>6||value==null)return null;
 if(typeof value==='object'){
  if(value.schema==='nava.visual.scene-plan.v1')return value;
  for(const key of ['reply','content','text','data','result','output','response']){const found=extractPlan(value[key],depth+1);if(found)return found}
  if(Array.isArray(value))for(const item of value){const found=extractPlan(item,depth+1);if(found)return found}
  return null;
 }
 if(typeof value!=='string')return null;
 const s=value.trim().replace(/^\uFEFF/,'').replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,'');
 try{const p=JSON.parse(s);const found=extractPlan(p,depth+1);if(found)return found}catch(_){}
 for(let start=0;start<s.length;start++){if(s[start]!=='{')continue;let level=0,q=false,e=false;for(let i=start;i<s.length;i++){const c=s[i];if(q){if(e)e=false;else if(c==='\\')e=true;else if(c==='"')q=false;continue}if(c==='"'){q=true;continue}if(c==='{')level++;else if(c==='}'&&--level===0){try{const p=JSON.parse(s.slice(start,i+1));if(p?.schema==='nava.visual.scene-plan.v1')return p}catch(_){}break}}}
 return null;
}
function inferEntityDepth(entity){
 const label=[entity?.kind,entity?.name,entity?.visualDescription].filter(Boolean).join(' ').toLowerCase();
 if(/background|backdrop|sky|wall|floor|محیط|پس.?زمینه|دیوار|آسمان|زمین/.test(label))return 'background';
 const position=entity?.position||{};
 const centerY=Number(position.y)+Number(position.height)/2;
 if(Number.isFinite(centerY)&&centerY<310)return 'back';
 if(Number.isFinite(centerY)&&centerY>690)return 'front';
 return 'middle';
}
function normalizePlanDepths(plan){
 if(!Array.isArray(plan?.entities))return plan;
 for(const entity of plan.entities){
  if(!['background','back','middle','front'].includes(entity?.depth))entity.depth=inferEntityDepth(entity);
 }
 return plan;
}
function validatePlan(p,slide,topicOnly=false){
 normalizePlanDepths(p);
 if(!p||p.schema!=='nava.visual.scene-plan.v1'||!Array.isArray(p.entities)||p.entities.length<3||p.entities.length>10)throw new Error('تحلیل تصویر باید ۳ تا ۱۰ جزء واقعی و مستقل داشته باشد.');
 if(topicOnly&&p.entities.some(topicHumanEntity))throw Error('در کاروسل موضوعی هیچ شخصیت انسانی مجاز نیست؛ فقط اشیا را تحلیل کن.');
 if(!Array.isArray(p.relations)||!p.relations.length)throw new Error('روابط مکانی اجزای تصویر مشخص نشده است.');
 if(!Array.isArray(p.itemMappings)||p.itemMappings.length!==slide.items.length)throw new Error('ارتباط تصویر با تک‌تک نکته‌های اسلاید مشخص نشده است.');
 const ids=new Set();
 for(const e of p.entities){if(!e||!e.id||!e.name||!e.visualDescription||ids.has(e.id))throw new Error('یکی از اجزای تصویر نام یا توصیف معتبر ندارد.');ids.add(e.id);const a=e.position;if(!a||!['x','y','width','height'].every(k=>Number.isFinite(a[k]))||a.x<0||a.y<0||a.width<=0||a.height<=0||a.x+a.width>1000||a.y+a.height>1000)throw new Error('جایگاه یکی از اجزای تصویر معتبر نیست.');if(!['background','back','middle','front'].includes(e.depth))throw new Error('عمق یکی از اجزای تصویر مشخص نیست.')}
 for(const r of p.relations)if(!ids.has(r.subject)||!ids.has(r.object)||!r.relation)throw new Error('یکی از روابط مکانی به اجزای معتبر متصل نیست.');
 const mapped=new Set();for(const m of p.itemMappings){if(!m||!Number.isInteger(m.itemIndex)||m.itemIndex<0||m.itemIndex>=slide.items.length||mapped.has(m.itemIndex)||!Array.isArray(m.entityIds)||!m.entityIds.length||m.entityIds.some(id=>!ids.has(id)))throw new Error('نماد یکی از نکته‌ها به اجزای واقعی صحنه متصل نیست.');mapped.add(m.itemIndex)}
 return p;
}
function analysisPrompt(slide,topicOnly=false){
 const topic=[slide.tag,slide.title,...slide.items].filter(Boolean).join('؛ ');
 return [
 'تو کارگردان هنری و تحلیل‌گر بصری هستی. موضوع این اسلاید را به یک صحنه واقعی و قابل‌فهم تجزیه کن؛ هنوز هیچ کد یا تصویر تولید نکن.',
 topicOnly?TOPIC_ART_RULE:'',
 'فقط JSON معتبر با schema nava.visual.scene-plan.v1 برگردان: {schema,subject,action:{actor,verb,target},composition:{viewpoint,background,lighting},entities:[{id,name,kind,visualDescription,position:{x,y,width,height},depth (اختیاری؛ اگر تعیین نشد از جایگاه جزء به‌صورت خودکار محاسبه می‌شود),parts:[...]}],relations:[{subject,relation,object,meaning}],itemMappings:[{itemIndex,entityIds,meaning}]}. برای تک‌تک نکته‌های اسلاید دقیقاً یک itemMapping بساز و شناسه جزء یا اجزایی را بده که همان نکته را به‌صورت تصویری نمایش می‌دهند.',
 '۳ تا ۱۰ جزء واقعی و ضروری را شناسایی کن؛ ابزارهای مرتبط با کنش، مواد اولیه، ظرف، سطح کار و محیط را در صورت نیاز بیاور. برای موضوع آشپزی فقط غذای نهایی را نشان نده: مواد و ابزارهای واقعیِ مرتبط را هم تشخیص بده؛ مثلاً نمکدان فقط وقتی به روند یا محتوای همین اسلاید مربوط است. مثال‌ها را به موضوعات دیگر تحمیل نکن.',
 'هر جزء باید توصیف بصری دقیق، اندازه و جایگاه ۰ تا ۱۰۰۰ داشته باشد. رابطه‌های داخل، روی، کنار، در دست، پشت و زیر را با شناسه‌های دقیق ثبت کن. تصویر یک ترکیب‌بندی واحد و طبیعی باشد، نه شبکه‌ای از آیکون‌ها.',
 'رنگ هر شیء باید طبیعی و مستقل از تم رابط باشد: گوجه قرمز واقعی، سبزی سبز، گوشت با رنگ طبیعی، فلز و سرامیک با رنگ متناسب. پالت تم فقط برای رابط کاربری است و نباید رنگ اشیای واقعی را تغییر دهد.',
 'اجزای اصلی بزرگ، واضح و قابل‌شناسایی باشند؛ از شکل‌های تزئینی، حروف، آیکون‌های عمومی و اشیای نامرتبط خودداری کن. پس‌زمینه را متناسب با موضوع انتخاب کن. مختصات position مرز واقعی هر جزء در بوم ۱۰۰۰×۱۰۰۰ است؛ اجزا را داخل همین محدوده‌ها رسم کن، از هم‌پوشانی غیرضروری پرهیز کن و هر جزء را طوری واضح بکش که بتوان آن را جداگانه برای نماد همان نکته برش داد.',
 'موضوع اسلاید: '+topic,
 'متن نکته‌ها: '+slide.items.join(' | ')
 ].join('\n\n');
}
function compactPlan(plan){
 const entities=plan.entities.map(e=>({id:e.id,name:e.name,kind:e.kind,visualDescription:String(e.visualDescription).slice(0,170),position:e.position,depth:e.depth,parts:Array.isArray(e.parts)?e.parts.slice(0,12):[]}));
 return {schema:plan.schema,subject:plan.subject,action:plan.action,composition:plan.composition,entities,relations:plan.relations,itemMappings:plan.itemMappings};
}
function codePrompt(slide,plan,topicOnly=false){
 const p=JSON.stringify(compactPlan(plan));
 const human=/human|person|people|man|woman|boy|girl|chef|cook|پرسن|انسان|مرد|زن|آشپز/i.test(p);
 const animal=plan.entities.some(animalEntity);
 return [
 'تو تصویرگر حرفه‌ای هستی. نقشه معنایی زیر را به یک تصویر Canvas باکیفیت و واقع‌گرایانه تبدیل کن.',
 'فقط JavaScript اجرایی برگردان؛ بدون Markdown، JSON یا توضیح. ctx، canvas، width و height آماده‌اند و بوم ۱۰۰۰×۱۰۰۰ است.',
 'نقشه اجزا و روابط را حفظ کن: '+p,
 'هر موجودیت را جداگانه روی OffscreenCanvas شفاف رسم و سپس با drawImage ترکیب کن. فرم واقعی، حجم، منحنی Bézier، نور، سایه تماس، بافت و جزئیات ضروری را به‌کار ببر. اشیای واقعی را با چند دایره و مستطیل ساده یا آیکون جایگزین نکن. رابطه مکانی و هم‌پوشانی طبیعی دقیق باشد. هر جزء باید داخل position ثبت‌شده خودش بماند و برای برش مستقل، به‌اندازه کافی واضح و کامل باشد.',
 'رنگ‌ها طبیعی و ثابت باشند و به تم رابط وابسته نباشند. گوجه باید قرمز، برگ سبز، تخم‌مرغ با پوسته طبیعی، ماهیتابه فلزی و مواد غذایی با رنگ واقعی خودشان باشند. از رنگ‌های تم برای رنگ‌کردن اشیای واقعی استفاده نکن.',
 'همه اجزای ضروری نقشه در قاب و واضح باشند؛ هیچ شیء نامرتبطی اضافه نکن. تصویر نهایی یک صحنه ترکیبی منسجم باشد.',
 topicOnly?TOPIC_ART_RULE:human?'برای انسان حتماً از drawHumanCharacter(ctx,{x,y,scale,pose,skin,shirt,pants,shoes,hair,character:{body:"average",stature:"average",age:"adult",hairStyle:"short",facialHair:"none",clothing:"chef"}}) استفاده کن. مختصات محلی 260×414 است؛ x مرکز موجودیت و y خط مبنای کف پا و scale متناسب با قاب است. بدن را دستی یا با شکل هندسی نساز.':'اگر انسان در نقشه نیست، انسان اضافه نکن.',
 animal?'برای حیوان از drawAnimalFigure(ctx,{x,y,scale,pose,species,fur,light,dark,belly,muzzle,tailColor,outline}) استفاده کن؛ بدن حیوان را دستی یا با شکل هندسی نساز.':'اگر حیوان در نقشه نیست، حیوان اضافه نکن.',
 'از Canvas API و منحنی‌ها استفاده کن؛ از SVG، تصویر خارجی، شبکه، window و document استفاده نکن.',
 'اسلاید: '+slide.title
 ].join('\n\n');
}
async function post(message,auth,canvasCode,resilient=false){
  if(!resilient){
   const response=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+auth},body:JSON.stringify({message,page:'graphicDesignPage',canvasCode:!!canvasCode,isolatedContext:true,history:[],saveToMemory:false})});
   const data=await response.json().catch(()=>({}));
   if(response.status===401||response.status===403)throw new Error('نشست NAVI منقضی شده است؛ دوباره وارد NAVA شو.');
   if(!response.ok||!data.success)throw new Error(data.error||data.diagnostic||('پاسخ NAVI ناموفق بود (HTTP '+response.status+').'));
   return data;
  }
  let lastError=null;
  for(let attempt=0;attempt<3;attempt++){
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),90000);
   try{
    const response=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+auth},body:JSON.stringify({message,page:'graphicDesignPage',canvasCode:!!canvasCode,isolatedContext:true,history:[],saveToMemory:false}),signal:controller.signal});
    const data=await response.json().catch(()=>({}));
    if(response.status===401||response.status===403)throw new Error('نشست NAVI منقضی شده است؛ دوباره وارد NAVA شو.');
    if(response.ok&&data.success)return data;
    const failure=new Error(data.error||data.diagnostic||('پاسخ NAVI ناموفق بود (HTTP '+response.status+').'));
    if((response.status===429||response.status>=500)&&attempt<2){lastError=failure;await new Promise(resolve=>setTimeout(resolve,700*(attempt+1)));continue}
    throw failure;
   }catch(error){
    lastError=error;
    if((error?.name==='AbortError'||error instanceof TypeError)&&attempt<2){await new Promise(resolve=>setTimeout(resolve,700*(attempt+1)));continue}
    throw new Error(error?.name==='AbortError'?'درخواست NAVI پس از ۹۰ ثانیه پاسخ نداد؛ فقط همین مرحله را دوباره اجرا کن.':(error?.message||'ارتباط با NAVI ناموفق بود.'));
   }finally{clearTimeout(timeout)}
  }
  throw lastError||new Error('ارتباط با NAVI ناموفق بود.');
 }
 async function build(slide,auth,onProgress,options={}){
 const topicOnly=options.topicOnly===true,resilientRequests=options.resilientRequests===true;
 if(!window.NavaCanvasCodeSandbox)throw new Error('موتور ایزوله Canvas بارگذاری نشده است.');
 if(onProgress)onProgress('تحلیل اجزای تصویر');
 let plan=null,lastError=null;
 for(let attempt=0;attempt<2;attempt++){
  const data=await post(analysisPrompt(slide,topicOnly)+(attempt?'\n\nاصلاح: '+lastError+'. فقط نقشه JSON معتبر را برگردان.':''),auth,false,resilientRequests);
  try{plan=validatePlan(extractPlan(data),slide,topicOnly);break}catch(error){lastError=error.message;if(attempt===1)throw error}
 }
 if(onProgress)onProgress('رسم '+plan.entities.length+' جزء واقعی');
 const human=/human|person|people|man|woman|boy|girl|chef|cook|پرسن|انسان|مرد|زن|آشپز/i.test(JSON.stringify(plan.entities));
 const animal=plan.entities.some(animalEntity);
 const artwork=document.createElement('canvas');artwork.width=1000;artwork.height=1000;
 let code='',rendered=false,lastRenderError='';
 for(let attempt=0;attempt<2;attempt++){
  if(onProgress)onProgress(attempt?'بازسازی همان صحنه؛ خروجی قبلی خالی یا کم‌جزئیات بود':'تولید تصویر Canvas');
  const repair=attempt?'\n\nاصلاح اجباری: اجرای کد قبلی در محیط ایزوله Canvas ناموفق بود. خطای دقیق اجرا: '+String(lastRenderError).slice(0,700)+'. ابتدا علت همین خطا را برطرف کن؛ همان نقشه، شناسه‌ها، جایگاه‌ها و ترکیب‌بندی را حفظ کن. سپس سوژه اصلی را بزرگ و کامل و همه اجزای ضروری را با رنگ و مرز واضح رسم کن. فقط از Canvas 2D استاندارد و کد JavaScript معتبر استفاده کن؛ از فراخوانی تابع ناموجود، ویژگی نامعتبر، دسترسی به DOM/شبکه یا خروجی خالی خودداری کن.':'';
  const codeData=await post(codePrompt(slide,plan,topicOnly)+repair,auth,true,resilientRequests);
  code=String(codeData.reply||'').trim().replace(/^\uFEFF/,'').replace(/^\x60{3}(?:javascript|js)?\s*/i,'').replace(/\s*\x60{3}$/,'').trim();
  try{
   if(!code||code.length>28000||/^\s*\{/.test(code))throw new Error('NAVI کد مستقیم Canvas معتبر برنگرداند.');
   if(!topicOnly&&human&&!/\bdrawHumanCharacter\s*\(/.test(code))throw new Error('تصویر آشپز/شخصیت باید از رندر آناتومی انسان استفاده کند.');
   if(animal&&!/\bdrawAnimalFigure\s*\(/.test(code))throw new Error('تصویر حیوان باید از رندر گونه‌محور استفاده کند.');
   if(topicOnly)await window.NavaCanvasCodeSandbox.render(code,artwork,{humanEntities:[]});else await window.NavaCanvasCodeSandbox.render(code,artwork);rendered=true;break;
  }catch(error){lastRenderError=error.message||String(error);if(attempt===1)throw new Error('بازسازی همین صحنه هم ناموفق بود: '+lastRenderError)}
 }
 if(!rendered)throw new Error('تصویر قابل‌نمایش از صحنه ساخته نشد: '+lastRenderError);
 const itemArtworks=plan.itemMappings.map(mapping=>{
  const selected=plan.entities.filter(entity=>mapping.entityIds.includes(entity.id));
  const left=Math.max(0,Math.min(...selected.map(e=>e.position.x))-24),top=Math.max(0,Math.min(...selected.map(e=>e.position.y))-24);
  const right=Math.min(1000,Math.max(...selected.map(e=>e.position.x+e.position.width))+24),bottom=Math.min(1000,Math.max(...selected.map(e=>e.position.y+e.position.height))+24);
  const side=Math.max(right-left,bottom-top),cx=(left+right)/2,cy=(top+bottom)/2,sx=Math.max(0,Math.min(1000-side,cx-side/2)),sy=Math.max(0,Math.min(1000-side,cy-side/2));
  const tile=document.createElement('canvas');tile.width=320;tile.height=320;const tileCtx=tile.getContext('2d');tileCtx.clearRect(0,0,320,320);tileCtx.drawImage(artwork,sx,sy,side,side,12,12,296,296);return tile;
 });
 return {canvas:artwork,plan,itemArtworks};
}
window.NavaCarouselArtwork=Object.freeze({build,isAnimalEntity:animalEntity});
})();
