/* NAVI carousel artwork bridge: reuses the direct Canvas design pipeline. */
(()=>{'use strict';
const API='https://nava-music-api.honrrpower.workers.dev/navi-chat';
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
function validatePlan(p){
 if(!p||p.schema!=='nava.visual.scene-plan.v1'||!Array.isArray(p.entities)||p.entities.length<3||p.entities.length>10)throw new Error('تحلیل تصویر باید ۳ تا ۱۰ جزء واقعی و مستقل داشته باشد.');
 if(!Array.isArray(p.relations)||!p.relations.length)throw new Error('روابط مکانی اجزای تصویر مشخص نشده است.');
 const ids=new Set();
 for(const e of p.entities){if(!e||!e.id||!e.name||!e.visualDescription||ids.has(e.id))throw new Error('یکی از اجزای تصویر نام یا توصیف معتبر ندارد.');ids.add(e.id);const a=e.position;if(!a||!['x','y','width','height'].every(k=>Number.isFinite(a[k]))||a.x<0||a.y<0||a.width<=0||a.height<=0||a.x+a.width>1000||a.y+a.height>1000)throw new Error('جایگاه یکی از اجزای تصویر معتبر نیست.');if(!['background','back','middle','front'].includes(e.depth))throw new Error('عمق یکی از اجزای تصویر مشخص نیست.')}
 for(const r of p.relations)if(!ids.has(r.subject)||!ids.has(r.object)||!r.relation)throw new Error('یکی از روابط مکانی به اجزای معتبر متصل نیست.');
 return p;
}
function analysisPrompt(slide){
 const topic=[slide.tag,slide.title,...slide.items].filter(Boolean).join('؛ ');
 return [
 'تو کارگردان هنری و تحلیل‌گر بصری هستی. موضوع این اسلاید را به یک صحنه واقعی و قابل‌فهم تجزیه کن؛ هنوز هیچ کد یا تصویر تولید نکن.',
 'فقط JSON معتبر با schema nava.visual.scene-plan.v1 برگردان: {schema,subject,action:{actor,verb,target},composition:{viewpoint,background,lighting},entities:[{id,name,kind,visualDescription,position:{x,y,width,height},depth,parts:[...]}],relations:[{subject,relation,object,meaning}]}',
 '۳ تا ۱۰ جزء واقعی و ضروری را شناسایی کن؛ ابزارهای مرتبط با کنش، مواد اولیه، ظرف، سطح کار و محیط را در صورت نیاز بیاور. برای موضوع آشپزی فقط غذای نهایی را نشان نده: مواد و ابزارهای واقعیِ مرتبط را هم تشخیص بده؛ مثلاً نمکدان فقط وقتی به روند یا محتوای همین اسلاید مربوط است. مثال‌ها را به موضوعات دیگر تحمیل نکن.',
 'هر جزء باید توصیف بصری دقیق، اندازه و جایگاه ۰ تا ۱۰۰۰ داشته باشد. رابطه‌های داخل، روی، کنار، در دست، پشت و زیر را با شناسه‌های دقیق ثبت کن. تصویر یک ترکیب‌بندی واحد و طبیعی باشد، نه شبکه‌ای از آیکون‌ها.',
 'رنگ هر شیء باید طبیعی و مستقل از تم رابط باشد: گوجه قرمز واقعی، سبزی سبز، گوشت با رنگ طبیعی، فلز و سرامیک با رنگ متناسب. پالت تم فقط برای رابط کاربری است و نباید رنگ اشیای واقعی را تغییر دهد.',
 'اجزای اصلی بزرگ، واضح و قابل‌شناسایی باشند؛ از شکل‌های تزئینی، حروف، آیکون‌های عمومی و اشیای نامرتبط خودداری کن. پس‌زمینه را متناسب با موضوع انتخاب کن.',
 'موضوع اسلاید: '+topic,
 'متن نکته‌ها: '+slide.items.join(' | ')
 ].join('\n\n');
}
function compactPlan(plan){
 const entities=plan.entities.map(e=>({id:e.id,name:e.name,kind:e.kind,visualDescription:String(e.visualDescription).slice(0,170),position:e.position,depth:e.depth,parts:Array.isArray(e.parts)?e.parts.slice(0,12):[]}));
 return {schema:plan.schema,subject:plan.subject,action:plan.action,composition:plan.composition,entities,relations:plan.relations};
}
function codePrompt(slide,plan){
 const p=JSON.stringify(compactPlan(plan));
 const human=/human|person|people|man|woman|boy|girl|chef|cook|پرسن|انسان|مرد|زن|آشپز/i.test(p);
 const animal=/animal|bird|cat|dog|wolf|horse|حیوان|پرنده|گربه|سگ|گرگ|اسب/i.test(p);
 return [
 'تو تصویرگر حرفه‌ای هستی. نقشه معنایی زیر را به یک تصویر Canvas باکیفیت و واقع‌گرایانه تبدیل کن.',
 'فقط JavaScript اجرایی برگردان؛ بدون Markdown، JSON یا توضیح. ctx، canvas، width و height آماده‌اند و بوم ۱۰۰۰×۱۰۰۰ است.',
 'نقشه اجزا و روابط را حفظ کن: '+p,
 'هر موجودیت را جداگانه روی OffscreenCanvas شفاف رسم و سپس با drawImage ترکیب کن. فرم واقعی، حجم، منحنی Bézier، نور، سایه تماس، بافت و جزئیات ضروری را به‌کار ببر. اشیای واقعی را با چند دایره و مستطیل ساده یا آیکون جایگزین نکن. رابطه مکانی و هم‌پوشانی طبیعی دقیق باشد.',
 'رنگ‌ها طبیعی و ثابت باشند و به تم رابط وابسته نباشند. گوجه باید قرمز، برگ سبز، تخم‌مرغ با پوسته طبیعی، ماهیتابه فلزی و مواد غذایی با رنگ واقعی خودشان باشند. از رنگ‌های تم برای رنگ‌کردن اشیای واقعی استفاده نکن.',
 'همه اجزای ضروری نقشه در قاب و واضح باشند؛ هیچ شیء نامرتبطی اضافه نکن. تصویر نهایی یک صحنه ترکیبی منسجم باشد.',
 human?'برای انسان حتماً از drawHumanCharacter(ctx,{x,y,scale,pose,skin,shirt,pants,shoes,hair,character:{body:"average",stature:"average",age:"adult",hairStyle:"short",facialHair:"none",clothing:"chef"}}) استفاده کن. مختصات محلی 260×414 است؛ x مرکز موجودیت و y خط مبنای کف پا و scale متناسب با قاب است. بدن را دستی یا با شکل هندسی نساز.':'اگر انسان در نقشه نیست، انسان اضافه نکن.',
 animal?'برای حیوان از drawAnimalFigure(ctx,{x,y,scale,pose,species,fur,light,dark,belly,muzzle,tailColor,outline}) استفاده کن؛ بدن حیوان را دستی یا با شکل هندسی نساز.':'اگر حیوان در نقشه نیست، حیوان اضافه نکن.',
 'از Canvas API و منحنی‌ها استفاده کن؛ از SVG، تصویر خارجی، شبکه، window و document استفاده نکن.',
 'اسلاید: '+slide.title
 ].join('\n\n');
}
async function post(message,auth,canvasCode){
 const res=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+auth},body:JSON.stringify({message,page:'graphicDesignPage',canvasCode:!!canvasCode,isolatedContext:true,history:[],saveToMemory:false})});
 const data=await res.json().catch(()=>({}));
 if(res.status===401||res.status===403)throw new Error('نشست NAVI منقضی شده است؛ دوباره وارد NAVA شو.');
 if(!res.ok||!data.success)throw new Error(data.error||data.diagnostic||'پاسخ NAVI ناموفق بود.');
 return data;
}
async function build(slide,auth,onProgress){
 if(!window.NavaCanvasCodeSandbox)throw new Error('موتور ایزوله Canvas بارگذاری نشده است.');
 if(onProgress)onProgress('تحلیل اجزای تصویر');
 let plan=null,lastError=null;
 for(let attempt=0;attempt<2;attempt++){
  const data=await post(analysisPrompt(slide)+(attempt?'\n\nاصلاح: '+lastError+'. فقط نقشه JSON معتبر را برگردان.':''),auth,false);
  try{plan=validatePlan(extractPlan(data));break}catch(error){lastError=error.message;if(attempt===1)throw error}
 }
 if(onProgress)onProgress('رسم '+plan.entities.length+' جزء واقعی');
 let codeData=await post(codePrompt(slide,plan),auth,true);
 let code=String(codeData.reply||'').trim().replace(/^\uFEFF/,'').replace(/^\x60{3}(?:javascript|js)?\s*/i,'').replace(/\s*\x60{3}$/,'').trim();
 if(!code||code.length>28000||/^\s*\{/.test(code))throw new Error('NAVI کد مستقیم Canvas معتبر برنگرداند.');
 const human=/human|person|people|man|woman|boy|girl|chef|cook|پرسن|انسان|مرد|زن|آشپز/i.test(JSON.stringify(plan.entities));
 const animal=/animal|bird|cat|dog|wolf|horse|حیوان|پرنده|گربه|سگ|گرگ|اسب/i.test(JSON.stringify(plan.entities));
 if(human&&!/\bdrawHumanCharacter\s*\(/.test(code))throw new Error('تصویر آشپز/شخصیت باید از رندر آناتومی انسان استفاده کند.');
 if(animal&&!/\bdrawAnimalFigure\s*\(/.test(code))throw new Error('تصویر حیوان باید از رندر گونه‌محور استفاده کند.');
 const artwork=document.createElement('canvas');artwork.width=1000;artwork.height=1000;
 await window.NavaCanvasCodeSandbox.render(code,artwork);
 return {canvas:artwork,plan};
}
window.NavaCarouselArtwork=Object.freeze({build});
})();
