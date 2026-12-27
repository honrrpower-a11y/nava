/* Vehicle-only semantic scene planner for the isolated four-vehicle lab.
 * Reuses NAVA's composition brain and human stage renderer; no shared studio changes.
 */
(function(root){
 'use strict';
 const TYPES=['car','motorcycle','bicycle','scooter'];
 const clamp=(n,a,b,d)=>Number.isFinite(Number(n))?Math.max(a,Math.min(b,Number(n))):d;
 const normalize=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d]/g,' ').replace(/\s+/g,' ');
 function detectTypes(prompt,fallback='car'){
  const s=normalize(prompt),out=[];
  if(/چهار وسیله|همه وسایل|all four/.test(s))return TYPES.slice();
  if(/ماشین|خودرو|اتومبیل|ماشین\s*سواری|car|automobile/.test(s))out.push('car');
  if(/موتور|موتورسیکلت|موتورسواری|موتورسوار|motorcycle|motorbike/.test(s))out.push('motorcycle');
  if(/دوچرخه|دوجرخه|دوچرخه سواری|دوچرخه سوار|bicycle|bike/.test(s))out.push('bicycle');
  if(/اسکوتر|scooter/.test(s))out.push('scooter');
  return out.length?[...new Set(out)]:[TYPES.includes(fallback)?fallback:'car'];
 }
 function extract(value){
  let raw=value;
  for(let depth=0;depth<4;depth++){
   if(raw&&typeof raw==='object'){
    if(raw.schema==='nava.visual.scene-plan.v1')return raw;
    raw=raw.plan??raw.scenePlan??raw.output??raw.content??raw.reply??raw.data;
    continue;
   }
   if(typeof raw!=='string')break;
   let text=raw.trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,'').trim();
   try{raw=JSON.parse(text);continue}catch(_){}
   const start=text.indexOf('{'),end=text.lastIndexOf('}');
   if(start>=0&&end>start){try{raw=JSON.parse(text.slice(start,end+1));continue}catch(_){}}
   break;
  }
  throw new Error('NAVI نقشه معنایی معتبر برای صحنه چهار وسیله نقلیه برنگرداند.');
 }
 function vehicleTypeOf(value){
  const v=normalize(value);
  if(TYPES.includes(v))return v;
  if(/^(motorbike|motor|moto|موتورسیکلت|موتور)$/.test(v))return 'motorcycle';
  if(/^(bike|bicycle|دوچرخه)$/.test(v))return 'bicycle';
  if(/^(auto|automobile|ماشین|خودرو|اتومبیل)$/.test(v))return 'car';
  if(/^(kick ?scooter|اسکوتر)$/.test(v))return 'scooter';
  return null;
 }
 function isPerson(e){
  const kind=normalize(e?.kind),role=normalize(e?.role);
  if(/person|human|rider|driver|انسان|شخص|راننده|سوار/.test(kind)||role==='rider'||role==='person')return true;
  if(role==='vehicle'||kind==='vehicle'||vehicleTypeOf(kind)||vehicleTypeOf(e?.vehicleType))return false;
  return !!(e?.character&&vehicleTypeOf(e.character.vehicleType));
 }
 function vehicleFor(entity){
  if(isPerson(entity))return null;
  const value=vehicleTypeOf(entity?.vehicleType)||vehicleTypeOf(entity?.kind);
  if(value)return value;
  const name=normalize(entity?.name);
  if(/موتور|motorcycle|motorbike/.test(name))return 'motorcycle';
  if(/دوچرخه|bicycle/.test(name))return 'bicycle';
  if(/اسکوتر|scooter/.test(name))return 'scooter';
  if(/ماشین|خودرو|اتومبیل|car|automobile/.test(name))return 'car';
  return null;
 }
 function repairVehicleSupportContacts(plan){
  const entities=Array.isArray(plan?.entities)?plan.entities:[],byId=new Map(entities.map(e=>[e.id,e]));
  const linked=new Set(['supported','held','attached','contained']);
  const repairedEntities=entities.map(entity=>{
   const placement=entity.spatial?.placement;
   if(!linked.has(placement)){
    // Environment and free entities are roots, never dependents. Drop contradictory
    // support metadata instead of changing their semantic placement or geometry.
    if((placement==='environment'||placement==='free')&&(entity.supportId!=null||entity.supportPoint!=null||entity.spatial?.supportId!=null||entity.spatial?.supportPoint!=null)){
     const clean={...entity,spatial:entity.spatial&&typeof entity.spatial==='object'?{...entity.spatial}:entity.spatial};
     delete clean.supportId;delete clean.supportPoint;
     if(clean.spatial&&typeof clean.spatial==='object'){delete clean.spatial.supportId;delete clean.spatial.supportPoint;}
     return clean;
    }
    return entity;
   }
   const support=byId.get(entity.supportId||entity.spatial?.supportId);
   const a=entity.position,b=support?.position;
   if(!support||!a||!b||![a.x,a.y,a.width,a.height,b.x,b.y,b.width,b.height].every(Number.isFinite))return entity;
   const left=Math.max(a.x,b.x),right=Math.min(a.x+a.width,b.x+b.width);
   const top=Math.max(a.y,b.y),bottom=Math.min(a.y+a.height,b.y+b.height);
   if(right<left||bottom<top)return entity;
   const point=entity.supportPoint||entity.spatial?.supportPoint;
   const x=Number.isFinite(point?.x)?point.x:(left+right)/2;
   const y=Number.isFinite(point?.y)?point.y:(top+bottom)/2;
   if(x>=left-2&&x<=right+2&&y>=top-2&&y<=bottom+2)return entity;
   // Correct only the contact coordinate; never move either object or invent a support.
   return {...entity,supportPoint:{x:clamp(x,left,right,(left+right)/2),y:clamp(y,top,bottom,(top+bottom)/2)}};
  });
  // The composition brain requires every physical-contact relation to agree with
  // the entity's single canonical supportId. Models sometimes emit an extra "on"
  // or "attached_to" edge to a nearby object; discard only that contradictory edge.
  const contact=/^(on|on_top_of|rests_on|supported_by|held_by|held|attached_to|inside|in|contained_by|contained_in|روی|بر روی|متصل به|داخل|در دست|نگه داشته شده توسط)$/i;
  const repairedById=new Map(repairedEntities.map(e=>[e.id,e]));
  const relations=(Array.isArray(plan?.relations)?plan.relations:[]).filter(relation=>{
   if(!contact.test(String(relation?.relation||'').trim()))return true;
   const subject=repairedById.get(relation.subject),target=repairedById.get(relation.object);
   if(!subject||!target||!linked.has(subject.spatial?.placement)||!subject.supportId)return true;
   return relation.object===subject.supportId;
  });
  return {...plan,entities:repairedEntities,relations};
 }
 function validate(input,request,requestedTypes){
  const brain=root.NavaCanvasCompositionBrain;
  if(!brain)throw new Error('موتور ارزیابی ترکیب‌بندی بارگذاری نشده است.');
  if(!input||input.schema!=='nava.visual.scene-plan.v1'||!Array.isArray(input.entities)||!Array.isArray(input.relations))throw new Error('ساختار نقشه معنایی NAVI ناقص است.');
  if(input.entities.length<3||input.entities.length>16)throw new Error('نقشه صحنه باید بین ۳ تا ۱۶ جزء مستقل داشته باشد.');
  if(typeof input.subject!=='string'||!input.subject.trim()||!input.action||typeof input.action.actor!=='string'||!input.action.actor.trim()||!input.composition||typeof input.composition.viewpoint!=='string'||!input.composition.viewpoint.trim())throw new Error('سوژه، کنش یا زاویه دوربین در نقشه صحنه مشخص نیست.');
  const ids=new Set();
  for(const e of input.entities){
   if(!e||typeof e.id!=='string'||!e.id.trim()||ids.has(e.id)||typeof e.name!=='string'||!e.name.trim()||typeof e.kind!=='string'||!e.kind.trim()||typeof e.visualDescription!=='string'||!e.visualDescription.trim())throw new Error('یکی از اجزای صحنه شناسه، نام یا توصیف معتبر ندارد.');
   ids.add(e.id);
   const p=e.position;
   if(!p||![p.x,p.y,p.width,p.height].every(Number.isFinite)||p.x<0||p.y<0||p.width<8||p.height<8||p.x+p.width>960||p.y+p.height>540)throw new Error('موقعیت یا اندازه جزء «'+e.name+'» خارج از بوم ۹۶۰×۵۴۰ است.');
   if(!['background','back','middle','front'].includes(e.depth))throw new Error('عمق جزء «'+e.name+'» مشخص نیست.');
   if(!e.spatial||typeof e.spatial.placement!=='string'||!e.spatial.orientation||!e.spatial.reason)throw new Error('رابطه فضایی جزء «'+e.name+'» ناقص است.');
  }
  const normalized=repairVehicleSupportContacts(brain.normalizeSpatialPlan(input));
  brain.validateSpatialPlan(normalized);
  const types=requestedTypes||detectTypes(request);
  const vehicles=normalized.entities.filter(e=>vehicleFor(e));
  for(const type of types){
   const v=vehicles.find(e=>vehicleFor(e)===type);
   if(!v)throw new Error('وسیله درخواستی در نقشه وجود ندارد: '+type);
   const rider=normalized.entities.find(e=>isPerson(e)&&(e.character?.vehicleType===type||e.vehicleType===type||e.vehicleId===v.id));
   if(!rider)throw new Error('شخصیت سوار برای وسیله '+type+' در نقشه تعریف نشده است.');
   if(!Array.isArray(rider.parts)||rider.parts.length<6)throw new Error('اجزای آناتومی شخصیت سوار کامل نیست: '+rider.name);
   if(type==='car'&&!((rider.seatAnchor||rider.character?.seatAnchor)&&(rider.cabinClip||rider.character?.cabinClip)))throw new Error('نقطه صندلی و محدوده کابین راننده مشخص نیست.');
   if(type==='motorcycle'||type==='bicycle'){
    const rig=rider.storyRideRig||rider.character?.storyRideRig;
    const anchors=['seatAnchor','handlebarAnchor','footAnchor'];
    if(!rig||rig.type!==type||anchors.some(key=>!rig[key]||!Number.isFinite(rig[key].x)||!Number.isFinite(rig[key].y)))throw new Error('هندسه زین، فرمان و پدال/جای پا برای '+type+' کامل نیست.');
    for(const key of anchors){const point=rig[key];if(point.x<v.position.x-8||point.x>v.position.x+v.position.width+8||point.y<v.position.y-8||point.y>v.position.y+v.position.height+8)throw new Error('نقطه '+key+' برای '+type+' بیرون از هندسه وسیله قرار دارد.');}
    const seat=rig.seatAnchor,bar=rig.handlebarAnchor,foot=rig.footAnchor;
    if(Math.hypot(bar.x-seat.x,bar.y-seat.y)>Math.max(180,v.position.width*.58)||Math.hypot(foot.x-seat.x,foot.y-seat.y)>Math.max(200,v.position.width*.62))throw new Error('فاصله زین، فرمان و جای پا برای '+type+' با ابعاد وسیله سازگار نیست.');
   }
   if(type==='scooter'&&!(rider.seatAnchor||rider.character?.seatAnchor))throw new Error('نقطه تماس پای اسکوترسوار با عرشه مشخص نیست.');
  }
  if(!normalized.entities.some(e=>e.depth==='background'&&/environment|background|محیط|پس.?زمینه/i.test(e.kind+' '+e.name)))throw new Error('محیط واقعی صحنه به‌صورت لایه پس‌زمینه مستقل تعریف نشده است.');
  return normalized;
 }
 function actors(plan,requestedTypes){
  const types=requestedTypes||TYPES,entities=plan.entities,vehicles=entities.filter(e=>vehicleFor(e));
  const result=[];
  const defaults={
   car:{gender:'female',age:'adult',hairStyle:'long',hairColor:'#38251f',shirtColor:'#0f766e',pantsColor:'#263449',mood:'focused',scale:.62},
   motorcycle:{gender:'male',age:'adult',hairStyle:'short',hairColor:'#292524',shirtColor:'#b45309',pantsColor:'#1e293b',mood:'serious',scale:.66},
   bicycle:{gender:'androgynous',age:'older',hairStyle:'receding',hairColor:'#9ca3af',shirtColor:'#7c3aed',pantsColor:'#334155',mood:'friendly',scale:.64},
   scooter:{gender:'female',age:'adult',hairStyle:'curly',hairColor:'#4c1d95',shirtColor:'#be185d',pantsColor:'#334155',mood:'happy',scale:.66}
  };
  for(const type of types){
   const vehicle=vehicles.find(e=>vehicleFor(e)===type);
   const rider=entities.find(e=>isPerson(e)&&(e.character?.vehicleType===type||e.vehicleType===type||e.vehicleId===vehicle?.id));
   if(!vehicle||!rider)throw new Error('اتصال شخصیت به وسیله کامل نیست: '+type);
   const p=vehicle.position,c=rider.character||{},seat=rider.seatAnchor||c.seatAnchor||{};
   const base=defaults[type],actor={...base,...c,vehicleType:type,
    x:clamp(seat.x??rider.x??(p.x+p.width*.5),0,960,p.x+p.width*.5),
    y:clamp(seat.floorY??seat.y??rider.y??(p.y+p.height*.88),0,540,p.y+p.height*.88),
    scale:clamp(seat.scale??c.scale, .42,type==='car'?.76:.78,base.scale),
    height:clamp(c.height,.75,1.15,1),weight:clamp(c.weight,.75,1.25,1)
   };
   if(type==='car'){
    const clip=rider.cabinClip||c.cabinClip||{};
    actor.character={cabinClip:{
     x:clamp(clip.x,p.x+p.width*.20,p.x+p.width*.52,p.x+p.width*.27),
     y:clamp(clip.y,p.y,p.y+p.height*.45,p.y+p.height*.08),
     w:clamp(clip.w,70,230,p.width*.46),h:clamp(clip.h,80,240,p.height*.78)
    }};
    actor.seatAnchor={x:actor.x,floorY:actor.y,scale:actor.scale};
   }else if(type==='motorcycle'||type==='bicycle'){
    const rig=rider.storyRideRig||c.storyRideRig||{};
    actor.character={storyRideRig:{
     type,x:clamp(rig.x,p.x,p.x+p.width,p.x+p.width*.08),
     y:clamp(rig.y,p.y,p.y+p.height,p.y+p.height*.12),
     w:clamp(rig.w,20,260,p.width*.84),h:clamp(rig.h,20,220,p.height*.76),
     unitScale:clamp(rig.unitScale,.3,1.4,type==='bicycle'?.72:.76),
     seatAnchor:rig.seatAnchor,handlebarAnchor:rig.handlebarAnchor,footAnchor:rig.footAnchor
    }};
   }else{
    actor.seatAnchor={x:actor.x,floorY:actor.y,scale:actor.scale};
   }
   result.push(root.NavaVehicleRigEngine.normalizeActor(actor));
  }
  const checks=result.map(root.NavaVehicleRigEngine.validateActor);
  if(checks.some(x=>!x.ok))throw new Error('هندسه اتصال سوار معتبر نیست: '+checks.flatMap(x=>x.issues).join('؛ '));
  return result;
 }
 function renderContract(plan){
  return (plan&&Array.isArray(plan.entities)?plan.entities:[]).filter(e=>!isPerson(e)).map(e=>({
   id:e.id,name:e.name,kind:e.kind,vehicleType:vehicleFor(e),depth:e.depth,
   functionName:'drawEntity_'+String(e.id||'entity').replace(/[^a-zA-Z0-9_$]/g,'_')
  }));
 }
 function appendMarker(code,actorList){
  const clean=String(code||'').replace(/\/\*NAVA_VEHICLE_CHARACTER_V1:[\s\S]*?\*\//g,'').trim();
  return clean+'\n/*NAVA_VEHICLE_CHARACTER_V1:'+JSON.stringify({actors:actorList})+'*/';
 }
 function compact(plan){
  return {subject:plan.subject,action:plan.action,composition:plan.composition,
   entities:plan.entities.map(e=>({id:e.id,name:e.name,kind:e.kind,vehicleType:vehicleFor(e),vehicleId:e.vehicleId,position:e.position,depth:e.depth,visualDescription:String(e.visualDescription||'').slice(0,160),parts:Array.isArray(e.parts)?e.parts.slice(0,12):undefined,spatial:e.spatial,supportId:e.supportId,supportPoint:e.supportPoint,character:e.character,seatAnchor:e.seatAnchor,cabinClip:e.cabinClip,storyRideRig:e.storyRideRig})),
   relations:plan.relations.slice(0,24),renderContract:renderContract(plan)
  };
 }
 function buildPrompt(request,types,correction=''){
  const schema='{"schema":"nava.visual.scene-plan.v1","subject":"...","action":{"actor":"...","verb":"...","target":"..."},"composition":{"viewpoint":"...","background":"...","lighting":"..."},"entities":[{"id":"...","name":"...","kind":"environment|vehicle|person|object","vehicleType":"car|motorcycle|bicycle|scooter","vehicleId":"...","visualDescription":"...","position":{"x":0,"y":0,"width":0,"height":0},"depth":"background|back|middle|front","parts":["..."],"character":{"vehicleType":"...","gender":"...","age":"...","faceShape":"...","noseStyle":"...","browStyle":"...","mouthStyle":"...","mood":"...","eyeStyle":"...","hairStyle":"...","hairColor":"#000000","skinColor":"#d9a47f","shirtColor":"#2563eb","pantsColor":"#263449","glasses":false,"hat":false},"seatAnchor":{"x":0,"floorY":0,"scale":0.62},"cabinClip":{"x":0,"y":0,"w":0,"h":0},"storyRideRig":{"type":"motorcycle|bicycle","x":0,"y":0,"w":0,"h":0,"unitScale":0.72,"seatAnchor":{"x":0,"y":0},"handlebarAnchor":{"x":0,"y":0},"footAnchor":{"x":0,"y":0}},"spatial":{"placement":"environment|supported|held|attached|contained|free","orientation":"...","reason":"..."},"supportId":"...","supportPoint":{"x":0,"y":0}}],"relations":[{"subject":"...","relation":"on|inside|attached_to|near","object":"...","meaning":"..."}]}';
  return [
   'تو کارگردان صحنه و طراح بصری آزمایشگاه چهار وسیله نقلیه NAVI هستی. ابتدا درخواست را بفهم و فقط یک نقشه معنایی کامل و قابل اجرا بساز؛ هنوز کد یا نقاشی تولید نکن.',
   'فقط یک JSON معتبر با schema=nava.visual.scene-plan.v1 برگردان؛ بدون Markdown، code fence یا توضیح. ساختار نمونه: '+schema,
   'subject و action.actor باید نام دقیق وسیله اصلی باشند؛ action.verb کنش اصلی و action.target سطح تماس یا مقصد باشد. سوژه اصلی را انسان یا محیط انتخاب نکن.',
   'فقط این وسایل مجازند و هر نوع درخواستی باید دقیقاً یک vehicle entity و یک rider مستقل داشته باشد: '+types.join(', ')+'. هر وسیله یک vehicleType دقیق و هر rider همان vehicleType و vehicleId همان وسیله را داشته باشد. صحنه و محیط باید با درخواست اصلی منطبق باشند؛ جاده به‌تنهایی محیط نیست. راننده خودرو پشت شیشه کابین باشد؛ دوچرخه‌سوار و موتورسوار روی زین با هر دو دست روی فرمان و پا روی پدال/جای پا؛ اسکوترسوار روی عرشه بایستد. اگر درخواست کوهستان است خط‌الرأس چندلایه، اگر جنگل است درختان با عمق و تنه مستقل، اگر شهر است ساختمان و نشانه خیابانی، و اگر ساحل است آب و خط ساحل مشخص بساز. حداقل یک entity محیط در depth=background و چند نشانه واقعی متناسب با مکان تعریف کن. هیچ وسیله یا شخصیت اضافی اختراع نکن.',
   'بوم ۹۶۰×۵۴۰ است؛ position کادر کامل هر entity به پیکسل و داخل بوم. هر entity شناسه یکتا، نام، نوع، توصیف بصری، عمق و spatial اجباری دارد. انسان kind=person، parts حداقل ۸ عضو آناتومی متصل. برای هر وسیله، rider با جنسیت، سن، چهره، مو و لباس مشخص و مستقل بساز. برای car seatAnchor و cabinClip دقیق؛ برای motorcycle/bicycle در storyRideRig سه نقطه جهانی و اجباری seatAnchor مرکز زین، handlebarAnchor مرکز محل گرفتن فرمان، و footAnchor محل پدال دوچرخه یا جای پای موتور را داخل کادر همان وسیله مشخص کن؛ این سه نقطه باید دقیقاً با قطعاتی که در کد Canvas رسم می‌کنی منطبق باشند و فاصله‌هایشان از نظر آناتومی سواری طبیعی باشد؛ برای scooter seatAnchor در سطح عرشه. نقاط تماس باید داخل اشتراک کادر هر دو entity باشند. هر وسیله روی road/ground و هر سوار داخل کابین یا روی زین/عرشه خودش باشد.',
   'spatial.placement یکی از environment|supported|held|attached|contained|free؛ orientation و reason رشته غیرخالی. برای supported/held/attached/contained در سطح اصلی entity، فقط یک supportId به‌عنوان تکیه‌گاه اصلی و supportPoint با مختصات جهانی داخل هر دو کادر تعیین کن. برای هر entity وابسته، هر رابطه فیزیکی تماس مانند on، rests_on، supported_by، attached_to یا inside باید دقیقاً همان entity را در object داشته باشد که supportId آن است؛ رابطه تماس دوم با تکیه‌گاه متفاوت نساز. روابطی مثل near، beside، behind و overlaps را فقط وقتی تماس فیزیکی نیستند استفاده کن. برای محیط و free این دو فیلد را حذف کن. relations تمام اتصال‌های واقعی را با id دقیق ثبت کنند.',
   'زاویه دوربین، نور، عمق، مقیاس و پرسپکتیو را برای کل صحنه واحد تعیین کن. همه اجزای صریح درخواست در اولین فریم حاضر باشند؛ وسیله، شخصیت و محیط از هم جدا یا شناور نباشند.',
   'درخواست کاربر (عیناً): '+String(request).slice(0,1600),
   correction?'بازبینی قبلی این ایرادها را پیدا کرد؛ نقشه کامل را اصلاح کن: '+String(correction).slice(0,900):''
  ].filter(Boolean).join('\n\n');
 }
 root.NavaVehicleScenePlanner=Object.freeze({version:'1.0.0',types:Object.freeze(TYPES.slice()),detectTypes,extract,validate,actors,appendMarker,compact,renderContract,repairVehicleSupportContacts,buildPrompt});
})(window);
