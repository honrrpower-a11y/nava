(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  if(root)root.NAVIStoryDirector=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const API="https://nava-music-api.honrrpower.workers.dev/navi-chat";
  const TOKEN_KEY="nava_navi_session",EXPIRY_KEY="nava_navi_expiry";
  function clean(value,max){return String(value==null?"":value).trim().slice(0,max||1200);}
  function normalizeCharacterKind(value){
    const kind=clean(value,24).toLowerCase();
    if(["human","person","man","woman","male","female","adult","child","boy","girl","older","elder","doctor","mechanic","chef","athlete"].includes(kind))return "human";
    if(["puppy"].includes(kind))return "dog";
    if(["kitten"].includes(kind))return "cat";
    return kind;
  }
  function normalizePlan(plan,topic){
    if(!plan||plan.version!=="nava.story.plan.v1"||!Array.isArray(plan.slides)||plan.slides.length!==6)
      throw new Error("NAVI طرح شش‌صحنه‌ای معتبر برنگرداند (نسخه: "+clean(plan&&plan.version,40)+"؛ تعداد صحنه: "+(Array.isArray(plan&&plan.slides)?plan.slides.length:"نامشخص")+"). دوباره تلاش کن.");
    const slides=plan.slides.map((slide,index)=>{
      if(!slide||!Array.isArray(slide.elements)||slide.elements.length<1||slide.elements.length>18)
        throw new Error("نقشه تصویری صحنه "+(index+1)+" ناقص است.");
      const elements=slide.elements.map(item=>{
        if(!item||!["text","shape","image"].includes(item.type))return null;
        const x=Number(item.x??item.left),y=Number(item.y??item.top);
        const w=Number(item.w??item.width),h=Number(item.h??item.height);
        if(![x,y,w,h].every(value=>Number.isFinite(value)&&value>=0&&value<=100))return null;
        const text=clean(item.text??item.value??item.content??item.label??"",500);
        return {...item,x,y,w,h,...(text?{text}:{})};
      }).filter(Boolean);
      if(!elements.some(item=>item.type==="text"&&clean(item.text,500))){
        const headline=clean(slide.headline||slide.title||("صحنه "+(index+1)),160);
        elements.push({type:"text",x:7,y:6,w:86,h:12,text:headline,color:"#ffffff",fontSize:66,fontWeight:900,align:"center"});
      }
      const characters=Array.isArray(slide.characters)?slide.characters.slice(0,5).map(character=>({
        id:clean(character.id,50),kind:normalizeCharacterKind(character.kind),role:clean(character.role,80),
        x:Math.max(0,Math.min(100,Number(character.x)||50)),y:Math.max(0,Math.min(100,Number(character.y)||72)),
        coatColor:clean(character.coatColor||character.clothingColor,24),hairColor:clean(character.hairColor,24),skinTone:clean(character.skinTone,24),
        bodyColor:clean(character.bodyColor||character.furColor||character.coatColor,24),accentColor:clean(character.accentColor||character.muzzleColor,24),
        faceShape:clean(character.faceShape,16),hairStyle:clean(character.hairStyle,16),eyeStyle:clean(character.eyeStyle,16),noseStyle:clean(character.noseStyle,16),facialHair:clean(character.facialHair,16),scarfColor:clean(character.scarfColor,24),
        scale:Math.max(.25,Math.min(2,Number(character.scale)||.8)),mood:clean(character.mood,30)||"normal",
        action:clean(character.action,180),appearance:clean(character.appearance,260),
        gaze:["left","right","center","up","down"].includes(clean(character.gaze,12).toLowerCase())?clean(character.gaze,12).toLowerCase():"center",
        facing:["left","right","front"].includes(clean(character.facing,12).toLowerCase())?clean(character.facing,12).toLowerCase():"front"
      })):[];
      const uniqueCharacters=[];
      const seenCharacterIds=new Set();
      characters.forEach(character=>{
        const key=character.id||("anonymous:"+uniqueCharacters.length);
        if(seenCharacterIds.has(key))return;
        seenCharacterIds.add(key);
        uniqueCharacters.push(character);
      });
      characters.length=0;
      characters.push(...uniqueCharacters);
      if(elements.filter(item=>item.type!=="text").length===0&&characters.length===0)
        throw new Error("NAVI برای صحنه "+(index+1)+" نه عنصر بصری و نه شخصیتی قابل رندر تولید کرد.");
      return {
        title:clean(slide.headline||slide.title||("صحنه "+(index+1)),160),
        subtitle:clean(slide.body||slide.subtitle||slide.sceneDescription||"",500),
        keyword:clean(slide.kicker||slide.keyword||"",60),
        preset:"studio_character",mood:"normal",
        palette:"tech_cyan",particle:"none",camera:["zoom_in","pan_right","zoom_out","pan_left","zoom_in","zoom_out"][index],
        metric:String(index+1),customImg:null,imgMode:"replace",
        aiSlide:{...slide,elements,characters},aiScenePlan:true,
        storyBeat:clean(slide.storyBeat||slide.scenePurpose||"",180)
      };
    });
    const continuity=clean(plan.continuity||plan.characterBible||"",1800);
    if(continuity.length<80)throw new Error("NAVI شناسنامه پیوستگی شخصیت‌ها و محیط را ناقص برگرداند؛ دوباره تلاش کن.");
    // Lock each recurring character's visual bible to its first valid appearance.
    // Actions, expressions, gaze and position remain scene-specific.
    const characterBible=new Map();
    slides.forEach(frame=>frame.aiSlide.characters.forEach(character=>{
      if(!character.id)return;
      const saved=characterBible.get(character.id);
      if(!saved){
        characterBible.set(character.id,{
          appearance:character.appearance,
          kind:character.kind,
          role:character.role,
          coatColor:character.coatColor,
          hairColor:character.hairColor,
          skinTone:character.skinTone,
          faceShape:character.faceShape,
          hairStyle:character.hairStyle,
          eyeStyle:character.eyeStyle,
          noseStyle:character.noseStyle,
          facialHair:character.facialHair,
          scarfColor:character.scarfColor,
          scale:character.scale
        });
      }else{
        character.appearance=saved.appearance;
        character.kind=saved.kind;
        character.role=saved.role;
        character.coatColor=saved.coatColor;
        character.hairColor=saved.hairColor;
        character.skinTone=saved.skinTone;
        character.faceShape=saved.faceShape;
        character.hairStyle=saved.hairStyle;
        character.eyeStyle=saved.eyeStyle;
        character.noseStyle=saved.noseStyle;
        character.facialHair=saved.facialHair;
        character.scarfColor=saved.scarfColor;
        character.scale=saved.scale;
      }
    }));
    const repeatedIds=new Map(),appearances=new Map();
    slides.forEach((frame,index)=>frame.aiSlide.characters.forEach(character=>{
      if(!character.id||!character.kind||character.appearance.length<20)
        throw new Error("مشخصات یک شخصیت در صحنه "+(index+1)+" ناقص است.");
      repeatedIds.set(character.id,(repeatedIds.get(character.id)||0)+1);
      const previous=appearances.get(character.id);
      if(previous&&previous!==character.appearance)
        throw new Error("ظاهر شخصیت تکرارشونده در صحنه‌های مختلف تغییر کرده است.");
      appearances.set(character.id,character.appearance);
    }));
    if(!Array.from(repeatedIds.values()).some(count=>count>=3))throw new Error("شخصیت اصلی در صحنه‌های مختلف شناسه ثابت ندارد؛ طرح پیوسته تولید نشد.");
    const intent=["story","education","promotion","presentation","explainer"].includes(plan.intent)?plan.intent:"story";
    return {topic:clean(topic,1200),intent,frames:slides,continuity,
      planningNote:clean(plan.planningNote||plan.narrativeArc||"روایت شش‌صحنه‌ای طراحی‌شده توسط NAVI",500),
      profileLabel:clean(plan.title||"کارگردانی هوشمند NAVI",120)};
  }
  function extractPlanPayload(data){
    const direct=[data&&data.storyPlan,data&&data.story_plan,data&&data.plan];
    for(const value of direct){
      if(value&&typeof value==="object")return value;
      if(typeof value==="string"){
        const parsed=parsePlanText(value);
        if(parsed)return parsed;
      }
    }
    const textCandidates=[data&&data.reply,data&&data.message,data&&data.output,data&&data.content];
    for(const value of textCandidates){
      if(typeof value!=="string")continue;
      const parsed=parsePlanText(value);
      if(parsed)return parsed;
    }
    return null;
  }
  function parsePlanText(value){
    const source=String(value||"").trim();
    if(!source)return null;
    const candidates=[source];
    const fenced=source.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if(fenced)candidates.unshift(fenced[1].trim());
    const first=source.indexOf("{"),last=source.lastIndexOf("}");
    if(first>=0&&last>first)candidates.push(source.slice(first,last+1));
    for(const candidate of candidates){
      try{
        const parsed=JSON.parse(candidate);
        if(parsed&&typeof parsed==="object"){
          if(parsed.storyPlan&&typeof parsed.storyPlan==="object")return parsed.storyPlan;
          if(parsed.story_plan&&typeof parsed.story_plan==="object")return parsed.story_plan;
          return parsed;
        }
      }catch{}
    }
    return null;
  }
  async function create(topic,formula,options){
    options=options||{};
    const storage=options.storage||(typeof localStorage!=="undefined"?localStorage:null);
    const token=options.token||(storage&&storage.getItem(TOKEN_KEY));
    const expiry=Number(options.expiry||(storage&&storage.getItem(EXPIRY_KEY))||0);
    if(!token||!expiry||Date.now()>=expiry)throw new Error("برای استفاده از کارگردانی هوشمند NAVI ابتدا در NAVA وارد شو.");
    const brief=clean(topic,1200);
    if(!brief)throw new Error("شرح داستان خالی است.");
    const prompt=[
      "وظیفه تو کارگردانی هوشمند یک استوری‌بورد شش‌صحنه‌ای برای درخواست آزاد کاربر است. ابتدا intent را خودت تشخیص بده: story، education، promotion، presentation یا explainer. سپس ساختار و ریتم متناسب همان intent را طراحی کن؛ داستان باید قوس روایی کامل داشته باشد، آموزش باید مراحل واقعی و کامل داشته باشد، تبلیغ باید نیاز/ارزش/شفافیت/اقدام را پوشش دهد و ارائه باید مسئله/زمینه/راهکار/نتیجه را منتقل کند. این یک پروژه واقعی طراحی است، نه پرکردن یک قالب ثابت.",
      "درخواست کاربر را خودت تحلیل کن: ژانر، هدف، شخصیت‌های لازم، خواسته و انگیزه، رویداد آغازگر، مانع، تلاش‌ها، اوج و پایان را از معنای متن استخراج کن. هیچ داستان آماده یا پروفایل موضوعی را کپی نکن. جزئیات داستان را برای همین درخواست اختراع خلاقانه کن، اما با منطق روایت و بدون تناقض.",
      "شش صحنه باید یک داستان کامل و علت‌ومعلولی بسازند؛ هر صحنه اتفاقی مشخص را نمایش دهد و وضعیت داستان نسبت به صحنه قبل تغییر کند. هرگز شش عنوان کلی یا بازگویی یک ایده تولید نکن. پایان باید مسئله آغازین را واقعاً حل کند.",
      "یک characterBible در سطح plan.continuity تعریف کن: برای هر شخصیت شناسه پایدار، گونه/نوع، سن تقریبی در صورت لزوم، شکل چهره، مو/پوشش، رنگ‌ها، نشانه‌های شاخص و نسبت اندازه را مشخص کن. محیط‌های تکرارشونده، اشیای کلیدی و سبک بصری را نیز تثبیت کن. در هر slide فیلد characters را برگردان؛ شخصیت تکرارشونده باید همان id و appearance را در تمام صحنه‌های حضورش داشته باشد. هر شخصیت فقط وقتی در صحنه حضور دارد که از نظر داستانی لازم است.",
      "ترکیب شخصیت‌ها را دقیقاً از درخواست کاربر استخراج کن. اگر کاربر دو یا سه نفر یا یک گروه را خواسته، همه آن‌ها را به‌عنوان شخصیت‌های مستقل در cast صحنه‌های مرتبط قرار بده؛ هرگز داستان چندنفره را به یک شخصیت تقلیل نده. شخصیت‌های انسانی را با kind=human مشخص کن (حتی کودک، زن، مرد، پزشک، مکانیک و آشپز) تا همگی با ریگ انسانی رندر شوند؛ برای هر نفر id، appearance، لباس، رنگ و اندازه متفاوت و ثابت تعریف کن. فیلدهای ساختاری چهره را نیز برای هر شخصیت صریح و متمایز تعیین کن: faceShape یکی از oval/round/square/long، hairStyle یکی از short/curly/long/spiky/bald/headscarf، eyeStyle یکی از almond/wide/close/round/narrow، noseStyle یکی از small/prominent و facialHair یکی از none/mustache/full. برای شخصیت‌های متفاوت حداقل سه ویژگی چهره/مو را متفاوت انتخاب کن؛ فقط رنگ پوست یا لباس را تغییر نده. این ویژگی‌ها باید در تمام صحنه‌های همان شخصیت ثابت بمانند. برای حیوان‌ها از kind دقیق گونه مثل dog/cat/sheep/wolf/fox/horse/rabbit/bear/lion/bird/eagle/chicken/turtle/snake استفاده کن؛ برای هرکدام bodyColor و accentColor مناسب گونه را تعیین کن. هر حیوان یا گروه حیوانی که کاربر صریحاً نام برده و در اتفاق داستان نقش دارد باید در characters صحنه‌های مربوط حاضر باشد؛ گله گوسفند را با شکل‌های محیطی یا متن جایگزین نکن. برای گله چند شناسه مستقل با kind=sheep بساز. گونه را هرگز به dog یا یک شکل عمومی نامرتبط تبدیل نکن. هر شخصیت در هر صحنه فقط یک بار ظاهر شود و مختصاتش با دیگران هم‌پوشانی نداشته باشد. سه انسان باید چهره/مو/رنگ لباس و فرم ظاهری متمایز داشته باشند؛ برای هر نفر coatColor و hairColor و skinTone متفاوت و معتبر تعیین کن؛ اما تمایز اصلی چهره باید از فرم صورت، مدل مو، فاصله و فرم چشم‌ها، بینی و ریش/سبیل بیاید، نه صرفاً رنگ پوست. اگر مختصات دقیق سخت است، موقعیت‌ها را از چپ به راست با فاصله کافی بچین؛ موتور رندر نیز چیدمان گروه را اصلاح می‌کند. شخصیت‌های فرعی لازم را در صحنه‌های حضورشان حفظ کن و آن‌ها را در تمام صحنه‌ها حذف نکن.",
      "هر slide باید sceneDescription، storyBeat، characters، headline، body و elements داشته باشد؛ رنگ‌های پس‌زمینه اختیاری‌اند. مهم: ترکیب‌بندی تصویری را خودت طراحی کن؛ رندرکننده فقط هندسه‌ای را که تو می‌سازی رسم می‌کند. در هر صحنه ۶ تا ۱۲ عنصر بصری معنادار از عقب به جلو بساز: آسمان/پس‌زمینه، خط افق، زمین یا سطح، دست‌کم دو نشانه مکانی اختصاصی، عناصر میانی و یک عنصر پیش‌زمینه. محیط هر صحنه باید دقیقاً با مکان همان اتفاق منطبق باشد؛ مرتع را با تپه و علفزار، جنگل را با تنه و تاج درختان، ساحل را با خط ساحل و آب، اتاق را با دیوار و کف و مبلمان، خیابان را با ساختمان و پیاده‌رو بساز. از یک پس‌زمینه عمومی برای همه صحنه‌ها استفاده نکن و عناصر شهری را به محیط غیرشهری وارد نکن. عناصر باید هندسه و نسبت ابعاد قابل‌تشخیص داشته باشند، نه چند مستطیل تزئینی. برای هر عنصر type یکی از text، shape یا image باشد؛ مختصات x,y,w,h درصدی بین ۰ تا ۱۰۰ باشند. shapeهای پایه: circle/ellipse/rect/line/diamond/arc/house/door/window/bench/lamp/tree/street/sidewalk/path/fence/cloud/grass/rock/water/river/bridge/tent/barn/bush/flower/sun/moon/stars/car/motorcycle/bicycle/scooter. برای سیلوئت‌های اختصاصی از shape=polygon استفاده کن و points را به‌صورت آرایه‌ای از نقاط محلی با x و y بین ۰ تا ۱۰۰ درون کادر همان عنصر بده؛ حداقل ۳ و حداکثر ۲۰ نقطه. برای مسیرهای منحنی از shape=path و commands با دستورهای M/L/Q/C/Z و آرایه p استفاده کن؛ همه مختصات محلی ۰ تا ۱۰۰ باشند. چند polygon/path مجزا را برای ساخت کوه، صخره، درخت، موج، حیوانات دوردست و معماری ترکیب کن. عناصر را از عقب به جلو مرتب کن. برای شکل‌ها از fill/stroke/strokeWidth/rotation استفاده کن. برای text از text، color، fontSize، fontWeight، align استفاده کن. شخصیت‌های انسانی را جداگانه در characters قرار بده؛ حیوانات نیز با kind دقیق گونه مثل dog/cat/sheep/wolf/fox/horse/rabbit/bear/lion/bird/eagle/chicken/turtle/snake مشخص شوند و bodyColor و accentColor واقعی داشته باشند. imageIndex=0 یعنی عکس کاربر وجود ندارد؛ عکس خیالی نساز.",
      "محیط‌سازی را به‌عنوان طراحی صحنه انجام بده، نه انتخاب یک پس‌زمینه ثابت. هر شش صحنه باید از نظر مکان، عمق، چیدمان و نشانه‌های محیطی با اتفاق روایت تغییر کند. برای هر صحنه ۵ تا ۹ عنصر محیطی مستقل و مرتبط بساز (علاوه بر شخصیت‌ها و نوشته‌ها)؛ دست‌کم یک لایه دوردست، یک لایه میانی، سطح زمین/کف و یک عنصر پیش‌زمینه داشته باشد. اگر مکان طبیعت است، هیچ ساختمان/خیابان نساز مگر داستان صریحاً لازم بداند؛ اگر مکان شهری است، معماری و خیابان را با پرسپکتیو بساز. از polygon و path برای سیلوئت‌های واقعی و چندبخشی استفاده کن؛ هر عنصر باید در نگاه اول به‌عنوان شیء/مکان قابل تشخیص باشد. صحنه‌ها را به یک پس‌زمینه پیش‌فرض یا تکرار چند شکل عمومی تقلیل نده.",
      "از تکثیر شخصیت جلوگیری کن: در هر صحنه هر شناسه شخصیت حداکثر یک بار در characters بیاید. اگر مرد در صحنه حضور دارد فقط یک نسخه از او بکش؛ سگ نیز فقط یک نسخه. شخصیت‌های فرعی فقط وقتی در متن داستان لازم‌اند اضافه شوند. یک شناسه ثابت به معنی یک موجودیت واحد است، نه چند کپی.",
      "جهت نگاه شخصیت باید با کنش صحنه عوض شود. در هر character فیلد gaze را دقیقاً با یکی از left/right/center/up/down تنظیم کن و جهت بدن را در facing با left/right/front مشخص کن. مرد نباید در تمام شش صحنه به یک سمت خیره باشد؛ هنگام نگاه به خانه یا داخل خانه gaze=left/right متناسب با ترکیب، هنگام جست‌وجوی روبه‌رو center، هنگام نگاه به سگ gaze به سمت محل سگ باشد. تغییر جهت نگاه باید با هدف و چیدمان همان صحنه هماهنگ باشد.",
      "برای هر صحنه یک تیتر کوتاه و یک توضیح کوتاه فارسی تولید کن. عنوان‌ها باید اتفاق واقعی همان صحنه باشند، نه «شروع»، «مرحله اول» یا «نتیجه» به‌صورت تکراری.",
      "درخواست کاربر: "+brief,
      "فرمول پیشنهادی رابط: "+clean(formula,40)+"؛ اگر auto است، ساختار روایی مناسب را خودت انتخاب کن.",
      "خروجی فقط طبق قرارداد storyPlan موجود در پیام سیستم باشد. storyPlan.version باید nava.story.plan.v1 باشد و دقیقاً شش slides داشته باشد. در سطح storyPlan فیلد intent را با یکی از مقادیر مجاز برگردان؛ continuity و فیلدهای اختصاصی بالا را حفظ کن. هیچ متن یا توضیح خارج از JSON ننویس. محدودیت حیاتی اندازه: کل JSON باید زیر ۸۵۰۰ نویسه باشد تا پاسخ قطع نشود. continuity را ۳۰۰ تا ۵۰۰ نویسه نگه دار؛ برای هر شخصیت appearance حداکثر ۱۲۰ نویسه و action حداکثر ۶۰ نویسه؛ sceneDescription حداکثر ۱۰۰ نویسه؛ هر صحنه ۶ تا ۱۲ عنصر بصری فشرده و معنادار داشته باشد؛ از مختصات محلی polygon/path کوتاه و هندسه‌های ساده اما دقیق استفاده کن تا خروجی زیر سقف نویسه بماند. از توضیحات تکراری، نثر طولانی، اشیای تزئینی و عناصر اضافه خودداری کن. اگر کاربر چند شخصیت خواسته، تعداد و هویت همه را حفظ کن و برای هر صحنه فقط افراد حاضر در همان صحنه را با مختصات جداگانه قرار بده."
    ].join("\n\n");
    const request=async(message,timeoutMs)=>{
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
      try{
        const response=await (options.fetchImpl||fetch)(options.apiUrl||API,{
          method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},
          body:JSON.stringify({message,page:"storyPage",storyPlan:true,storyDirector:true,isolatedContext:true,history:[]}),
          signal:controller.signal,cache:"no-store"
        });
        let data;
        try{data=await response.json();}catch{throw new Error("پاسخ سرویس NAVI قابل خواندن نیست.");}
        if(!response.ok||!data||data.success!==true)throw new Error(clean(data&&data.error,400)||"سرویس NAVI نتوانست داستان را طراحی کند.");
        return data;
      }catch(error){
        if(error&&error.name==="AbortError")throw new Error("زمان طراحی داستان توسط NAVI به پایان رسید؛ دوباره تلاش کن.");
        throw error;
      }finally{clearTimeout(timer);}
    };
    let data=await request(prompt,75000);
    let plan=extractPlanPayload(data);
    if(!plan){
      // A successful chat reply is not necessarily a structured storyboard. Ask NAVI
      // once more with a strict format-recovery instruction instead of failing the user.
      if(typeof options.onResponse==="function")options.onResponse(data);
      const recoveryPrompt=[
        "پاسخ قبلی ساختار storyPlan را برنگرداند. این بار فقط یک شیء JSON معتبر برگردان؛ هیچ متن توضیحی یا مقدمه ننویس.",
        "ساختار اجباری: {\"version\":\"nava.story.plan.v1\",\"intent\":\"story|education|promotion|presentation|explainer\",\"continuity\":\"...\",\"slides\":[شش شیء صحنه]}.",
        "هر صحنه باید headline، body، sceneDescription، characters و elements داشته باشد. هر character باید id و kind و x و y و scale و appearance داشته باشد. هر element باید type و shape و x و y و w و h داشته باشد.",
        "همان درخواست کاربر و تمام الزامات طراحی زیر را رعایت کن؛ خروجی باید شش صحنه کامل و قابل رندر باشد.",
        prompt
      ].join("\n\n");
      data=await request(recoveryPrompt,75000);
      plan=extractPlanPayload(data);
    }
    if(typeof options.onResponse==="function")options.onResponse(data);
    if(!plan)throw new Error("NAVI پس از دو تلاش، استوری‌بورد ساختاریافته را برنگرداند. لطفاً یک بار دیگر ساخت را اجرا کن.");
    return normalizePlan(plan,brief);
  }

  function validateCanvasCode(value){
    let code=String(value||"").trim().replace(/^\uFEFF/,"");
    code=code.replace(/^\s*`{3}(?:javascript|js)?\s*/i,"").replace(/\s*`{3}\s*$/,"").trim();
    if(code.length<120||code.length>30000)throw new Error("کد Canvas تولیدشده ناقص یا بیش از حد بزرگ است.");
    const executable=code.replace(/\/\*[\s\S]*?\*\//g," ").replace(/\/\/[^\n\r]*/g," ").replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,"''");
    const unsafeMatch=executable.match(/\b(?:document|window|globalThis|parent|self|fetch|XMLHttpRequest|WebSocket|Worker|eval|import|navigator|localStorage|sessionStorage|location|postMessage|setTimeout|setInterval)\b|\bnew\s+Function\b/i);
    if(/<\/script/i.test(code)||unsafeMatch)
      throw new Error("کد NAVI از محدوده امن Canvas خارج شد"+(unsafeMatch?" (شناسه ممنوع: "+unsafeMatch[0]+")":"")+" و اجرا نشد.");
    if(/\b(?:while|do)\s*(?:\(|\{)/i.test(executable))throw new Error("کد Canvas شامل حلقه نامحدود احتمالی است و اجرا نشد.");
    const loops=executable.match(/\bfor\s*\([^)]*\)/g)||[];
    for(const loop of loops){
      const bound=loop.match(/;\s*[A-Za-z_$][\w$]*\s*<\s*(\d+)\s*;/);
      if(!bound||Number(bound[1])>24)throw new Error("حلقه کد Canvas باید حد عددی ثابت حداکثر ۲۴ داشته باشد.");
    }
    return code;
  }
  async function createCanvasCode(topic,directed,options){
    options=options||{};
    const storage=options.storage||(typeof localStorage!=="undefined"?localStorage:null);
    const token=options.token||(storage&&storage.getItem(TOKEN_KEY));
    const expiry=Number(options.expiry||(storage&&storage.getItem(EXPIRY_KEY))||0);
    if(!token||!expiry||Date.now()>=expiry)throw new Error("نشست ورود منقضی شده است؛ دوباره وارد NAVA شو.");
    if(!directed||!Array.isArray(directed.frames)||directed.frames.length!==6)throw new Error("برای طراحی کد Canvas، ابتدا باید استوری‌بورد شش‌صحنه‌ای معتبر ساخته شود.");
    const scenes=directed.frames.map((frame,index)=>({
      index,title:frame.title,subtitle:frame.subtitle,sceneDescription:frame.aiSlide&&frame.aiSlide.sceneDescription,
      storyBeat:frame.storyBeat,characters:frame.aiSlide&&frame.aiSlide.characters,
      elements:frame.aiSlide&&frame.aiSlide.elements,
      backgroundColor:frame.aiSlide&&frame.aiSlide.backgroundColor,
      backgroundEndColor:frame.aiSlide&&frame.aiSlide.backgroundEndColor
    }));
    const prompt=[
      "اکنون مرحله طراحی گرافیک واقعی را انجام بده. تو باید خودت کد JavaScript Canvas 2D اختصاصی همین استوری‌بورد را بنویسی؛ این کار را به renderer قالبی یا مجموعه شکل‌های ازپیش‌ساخته واگذار نکن.",
      "موضوع: "+clean(topic,1200),
      "پیوستگی و سبک بصری: "+clean(directed.continuity,1800),
      "قصد روایی: "+clean(directed.intent,40),
      "داده دقیق شش صحنه (ترتیب، شخصیت‌ها، محیط و اشیای هر صحنه): "+JSON.stringify(scenes),
      "قابلیت‌های صفحه: Canvas 2D با ctx، عرض و ارتفاع پویا، خروجی عمودی ۹:۱۶ و افقی ۱۶:۹، زمان انیمیشن time، شش فریم با sceneIndex صفر تا پنج، متن فارسی، پخش و ضبط WebM. فقط از همین قابلیت‌ها استفاده کن.",
      "برای هر صحنه ترکیب‌بندی واقعی، عمق، پس‌زمینه مرتبط، نور/سایه، اشیای داستانی، شخصیت‌ها و کنش قابل مشاهده بساز. شخصیت انسانی را با طراحی اختصاصی مسیرهای Canvas بکش؛ صورت باید دارای فرم سر، گوش‌ها، مو، ابرو، دو چشم، بینی و دهان طبیعی باشد. روی صورت خط عمودی یا خطی که صورت را نصف کند نکش. جزئیات باید از تناسب و مسیرهای مستقل ساخته شوند، نه یک شکل ساده با چند خط تصادفی. وسایل نقلیه باید بدنه و چرخ و اجزای قابل تشخیص داشته باشند. در شش صحنه ظاهر شخصیت‌های تکراری ثابت بماند.",
      "بدنه کد در هر فراخوانی یک فریم را رسم می‌کند. ابتدا صحنه قبلی را با ctx.clearRect پاک کن، پس‌زمینه را بکش، سپس اجزا را از عقب به جلو رسم کن. از time برای حرکت‌های ظریف و پیوسته استفاده کن. هر شاخه باید بر اساس sceneIndex دقیقاً همان صحنه متناظر را بسازد و از sceneData برای داده‌هایش استفاده کند. اگر داده صحنه ناقص بود، طراحی تصویری مرتبط را از روی موضوع و sceneData کامل کن.",
      "فقط بدنه JavaScript را برگردان؛ امضای تابع لازم نیست. آرگومان‌های در دسترس: ctx, time, width, height, sceneIndex, sceneData, Math. فقط متدهای استاندارد Canvas 2D و Math. هیچ DOM، API مرورگر، شبکه، storage، کتابخانه، SVG یا دسترسی به متغیرهای سراسری نداشته باش. حلقه while/do ممنوع؛ حلقه for فقط با سقف عددی ثابت حداکثر ۲۴ بار. خروجی باید زیر ۲۸۰۰۰ نویسه و بدون Markdown یا code fence باشد."
    ].join("\n\n");
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),65000);
    try{
      const response=await (options.fetchImpl||fetch)(options.apiUrl||API,{
        method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},
        body:JSON.stringify({message:prompt,page:"storyPage",canvasCode:true,storyCanvasCode:true,canvasScene:true,isolatedContext:true,history:[]}),
        signal:controller.signal,cache:"no-store"
      });
      let data;
      try{data=await response.json();}catch{throw new Error("پاسخ سرویس طراحی Canvas قابل خواندن نیست.");}
      if(!response.ok||!data||data.success!==true)throw new Error(clean(data&&data.error,400)||"NAVI نتوانست کد Canvas را تولید کند.");
      return validateCanvasCode(data.reply||data.message||"");
    }catch(error){
      if(error&&error.name==="AbortError")throw new Error("زمان طراحی کد Canvas توسط NAVI به پایان رسید؛ دوباره تلاش کن.");
      throw error;
    }finally{clearTimeout(timer);}
  }
  return {create,normalizePlan,createCanvasCode,validateCanvasCode};
});
