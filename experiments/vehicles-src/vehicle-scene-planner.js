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
  if(!entity||isPerson(entity))return null;
  const kind=normalize(entity.kind),role=normalize(entity.role);
  const explicit=kind==='vehicle'||role==='vehicle'||!!vehicleTypeOf(kind);
  if(!explicit)return null;
  const value=vehicleTypeOf(entity.vehicleType)||vehicleTypeOf(kind);
  if(value)return value;
  const name=normalize(entity.name);
  if(/موتور|motorcycle|motorbike/.test(name))return 'motorcycle';
  if(/دوچرخه|bicycle/.test(name))return 'bicycle';
  if(/اسکوتر|scooter/.test(name))return 'scooter';
  if(/ماشین|خودرو|اتومبیل|car|automobile/.test(name))return 'car';
  return null;
 }
 function normalizeEnvironmentSpatialRoots(plan){
  const entities=(Array.isArray(plan?.entities)?plan.entities:[]).map(entity=>{
   const kind=normalize(entity?.kind),role=normalize(entity?.role),name=normalize(entity?.name);
   const isEnvironment=kind==='environment'||kind==='background'||role==='environment'||role==='background'||/(رشته ?کوه|کوهستان|کوه های دوردست|پس ?زمینه شهری|خط آسمان|cityscape|skyline|mountain range|distant mountains)/i.test(name);
   if(!isEnvironment)return entity;
   const spatial=entity.spatial&&typeof entity.spatial==='object'?{...entity.spatial}:{};
   spatial.placement='environment';
   if(typeof spatial.orientation!=='string'||!spatial.orientation.trim())spatial.orientation=entity.depth==='background'?'در دوردست و پشت لایه‌های پیش‌زمینه':'جزء مستقل محیط صحنه در صفحه مربوط به عمق خود';
   if(typeof spatial.reason!=='string'||!spatial.reason.trim())spatial.reason=entity.depth==='background'?'این جزء بخشی از محیط و پس‌زمینه دوردست است و تکیه‌گاه جسم دیگری نیست.':'این جزء یک لایه مستقل محیطی است و تکیه‌گاه جسم دیگری نیست.';
   const clean={...entity,spatial};delete clean.supportId;delete clean.supportPoint;
   return clean;
  });
  return {...plan,entities};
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
 function contactVehicleId(rider,plan){
  if(rider?.vehicleId)return String(rider.vehicleId);
  const vehicles=new Set((Array.isArray(plan?.entities)?plan.entities:[]).filter(e=>vehicleFor(e)).map(e=>String(e.id)));
  const contact=/^(on|on_top_of|rests_on|supported_by|held_by|held|attached_to|inside|in|contained_by|contained_in|روی|بر روی|متصل به|داخل)$/i;
  const targets=[...new Set((Array.isArray(plan?.relations)?plan.relations:[]).filter(r=>r?.subject===rider?.id&&contact.test(String(r.relation||''))).map(r=>String(r.object||'')).filter(id=>vehicles.has(id)))];
  if(targets.length===1)return targets[0];
  const support=String(rider?.supportId||rider?.spatial?.supportId||'');
  return support&&vehicles.has(support)?support:null;
 }
 function riderType(rider){return vehicleTypeOf(rider?.character?.vehicleType)||vehicleTypeOf(rider?.vehicleType);}
 function pairRiders(plan,requestedTypes){
  const entities=Array.isArray(plan?.entities)?plan.entities:[],types=Array.isArray(requestedTypes)?requestedTypes:TYPES;
  if(!types.length||new Set(types).size!==types.length||types.some(type=>!TYPES.includes(type)))throw new Error('فهرست وسایل درخواستی تکراری یا نامعتبر است.');
  const riders=entities.filter(isPerson);
  const declaredVehicles=entities.filter(e=>vehicleFor(e)||(!isPerson(e)&&(normalize(e.kind)==='vehicle'||normalize(e.role)==='vehicle')));
  const unknownVehicles=declaredVehicles.filter(e=>!vehicleFor(e));
  if(unknownVehicles.length)throw new Error('نوع وسیله در نقشه پشتیبانی نمی‌شود: '+unknownVehicles.map(e=>e.name||e.id).join('، '));
  const vehicles=declaredVehicles;
  for(const person of riders){const declared=vehicleTypeOf(person.vehicleType),profile=vehicleTypeOf(person.character?.vehicleType);if(declared&&profile&&declared!==profile)throw new Error('نوع وسیله در شناسنامه سوار '+person.name+' متناقض است.');}
  if(vehicles.length!==types.length)throw new Error('تعداد وسایل نقشه با تعداد وسایل درخواستی برابر نیست؛ هر وسیله باید فقط یک سوار داشته باشد. تعداد درخواستی: '+types.length+'؛ تعداد نقشه: '+vehicles.length);
  if(riders.length!==types.length)throw new Error('تعداد سوارها باید دقیقاً با تعداد وسایل درخواستی برابر باشد؛ هر وسیله فقط یک سوار و هر سوار فقط یک وسیله. تعداد سوارها: '+riders.length+'؛ تعداد درخواستی: '+types.length);
  const usedRiders=new Set(),usedVehicles=new Set(),pairs=[];
  for(const type of types){
   const matchingVehicles=vehicles.filter(v=>vehicleFor(v)===type);
   if(matchingVehicles.length===0)throw new Error('وسیله درخواستی در نقشه وجود ندارد: '+type);
   if(matchingVehicles.length!==1)throw new Error('برای '+type+' باید دقیقاً یک وسیله مستقل در نقشه وجود داشته باشد؛ تعداد فعلی: '+matchingVehicles.length);
   const vehicle=matchingVehicles[0],candidates=riders.filter(e=>riderType(e)===type);
   if(candidates.length!==1)throw new Error('برای وسیله '+type+' باید دقیقاً یک سوار مستقل وجود داشته باشد؛ تعداد فعلی: '+candidates.length);
   const rider=candidates[0],linkedVehicleId=contactVehicleId(rider,plan);
   if(!linkedVehicleId||linkedVehicleId!==String(vehicle.id))throw new Error('سوار '+rider.name+' باید با شناسه دقیقاً به همان یک وسیله '+type+' متصل باشد.');
   if(usedRiders.has(rider.id)||usedVehicles.has(vehicle.id))throw new Error('یک سوار یا وسیله بیش از یک بار در ریگ ثبت شده است.');
   usedRiders.add(rider.id);usedVehicles.add(vehicle.id);pairs.push({vehicle,rider,type});
  }
  if(riders.some(r=>!usedRiders.has(r.id))||vehicles.some(v=>!usedVehicles.has(v.id)))throw new Error('یک سوار یا وسیله بدون جفت متناظر باقی مانده است؛ اتصال یک‌به‌یک کامل نیست.');
  return pairs;
 }
 function validateUrbanSpatialRelationships(plan,request){
  if(!/(?:شهر|شهری|خیابان|معبر|urban|city|street)/i.test(normalize(request)))return plan;
  const entities=plan.entities||[];
  const roads=entities.filter(e=>!vehicleFor(e)&&/(?:road|street|خیابان|جاده|معبر)/i.test(normalize([e.name,e.kind].join(' '))));
  const skylines=entities.filter(e=>!vehicleFor(e)&&e.depth==='background'&&/(?:building|buildings|skyline|urban|cityscape|ساختمان|برج|آسمان شهر|پس.?زمینه شهر)/i.test(normalize([e.name,e.kind].join(' '))));
  if(roads.length!==1)throw new Error('در صحنه شهری باید دقیقاً یک جزء مستقل برای خیابان یا سطح جاده وجود داشته باشد.');
  if(skylines.length!==1)throw new Error('پس‌زمینه شهری باید به‌صورت یک جزء مستقلِ دارای ساختمان‌ها یا خط آسمان در عمق پس‌زمینه تعریف شود.');
  const road=roads[0],city=skylines[0],rp=road.position,cp=city.position;
  if(road.id===city.id||road.spatial?.placement!=='environment'||city.spatial?.placement!=='environment'||road.depth==='background'||city.depth!=='background'||!rp||!cp||rp.y<=cp.y||Math.min(rp.x+rp.width,cp.x+cp.width)<=Math.max(rp.x,cp.x))throw new Error('رابطه فضایی خیابان و پس‌زمینه شهری ناقص است؛ خیابان باید در لایه جلوتر و خط آسمان/ساختمان‌ها در پس‌زمینه قرار بگیرند.');
  const forward=/^(in_front_of|foreground_of|ahead_of|in_front|پیش.?روی|در.?جلوی|جلوی)$/i;
  const behind=/^(behind|background_of|پشت|در.?پشت)$/i;
  const links=plan.relations.filter(r=>(r.subject===road.id&&r.object===city.id)||(r.subject===city.id&&r.object===road.id));
  const linked=links.some(r=>(r.subject===road.id&&r.object===city.id&&forward.test(String(r.relation||'')))||(r.subject===city.id&&r.object===road.id&&behind.test(String(r.relation||''))));
  if(links.length&&!linked)throw new Error('رابطه فضایی خیابان و پس‌زمینه شهری با جهت هندسی اجزا متناقض است.');
  if(!linked)return {...plan,relations:[...plan.relations,{subject:road.id,relation:'in_front_of',object:city.id,meaning:'خیابان در پیش‌زمینه و ساختمان‌های شهر در دوردست قرار دارند.'}]};
  return plan;
 }
 function validate(input,request,requestedTypes){
  const brain=root.NavaCanvasCompositionBrain;
  if(!brain)throw new Error('موتور ارزیابی ترکیب‌بندی بارگذاری نشده است.');
  if(!input||input.schema!=='nava.visual.scene-plan.v1'||!Array.isArray(input.entities)||!Array.isArray(input.relations))throw new Error('ساختار نقشه معنایی NAVI ناقص است.');
  if(input.entities.length<3||input.entities.length>16)throw new Error('نقشه صحنه باید بین ۳ تا ۱۶ جزء مستقل داشته باشد.');
  if(typeof input.subject!=='string'||!input.subject.trim()||!input.action||typeof input.action.actor!=='string'||!input.action.actor.trim()||!input.composition||typeof input.composition.viewpoint!=='string'||!input.composition.viewpoint.trim())throw new Error('سوژه، کنش یا زاویه دوربین در نقشه صحنه مشخص نیست.');
  const rooted=normalizeEnvironmentSpatialRoots(input);
  const ids=new Set();
  for(const e of rooted.entities){
   if(!e||typeof e.id!=='string'||!e.id.trim()||ids.has(e.id)||typeof e.name!=='string'||!e.name.trim()||typeof e.kind!=='string'||!e.kind.trim()||typeof e.visualDescription!=='string'||!e.visualDescription.trim())throw new Error('یکی از اجزای صحنه شناسه، نام یا توصیف معتبر ندارد.');
   ids.add(e.id);const p=e.position;
   if(!p||![p.x,p.y,p.width,p.height].every(Number.isFinite)||p.x<0||p.y<0||p.width<8||p.height<8||p.x+p.width>960||p.y+p.height>540)throw new Error('موقعیت یا اندازه جزء «'+e.name+'» خارج از بوم ۹۶۰×۵۴۰ است.');
   if(!['background','back','middle','front'].includes(e.depth))throw new Error('عمق جزء «'+e.name+'» مشخص نیست.');
   if(!e.spatial||typeof e.spatial.placement!=='string'||!e.spatial.orientation||!e.spatial.reason)throw new Error('رابطه فضایی جزء «'+e.name+'» ناقص است.');
  }
  let normalized=repairVehicleSupportContacts(brain.normalizeSpatialPlan(rooted));brain.validateSpatialPlan(normalized);
  pairRiders(normalized,requestedTypes||detectTypes(request));
  normalized=validateUrbanSpatialRelationships(normalized,request);
  if(!normalized.entities.some(e=>e.depth==='background'&&/environment|background|محیط|پس.?زمینه/i.test(e.kind+' '+e.name)))throw new Error('محیط واقعی صحنه به‌صورت لایه پس‌زمینه مستقل تعریف نشده است.');
  return normalized;
 }
 function rigs(plan,requestedTypes){
  const pairs=pairRiders(plan,requestedTypes),result=[];
  for(const {vehicle,rider,type} of pairs){
   const actor=root.NavaVehicleRigEngine.buildActor(vehicle,rider,type),check=root.NavaVehicleRigEngine.validateActor(actor);
   if(!check.ok)throw new Error('ریگ محلی '+type+' معتبر نیست: '+check.issues.join('؛ '));
   actor.vehicleId=String(vehicle.id);actor.vehicleType=type;actor.riderId=String(rider.id);
   result.push({id:String(vehicle.id),vehicleId:String(vehicle.id),riderId:String(rider.id),vehicleType:type,vehicle:{id:String(vehicle.id),name:vehicle.name,vehicleType:type,position:{...vehicle.position},depth:vehicle.depth},actor});
  }
  if(result.length!==new Set(result.map(r=>r.vehicleId)).size||result.length!==new Set(result.map(r=>r.actor.vehicleId)).size||result.length!==new Set(result.map(r=>r.riderId)).size)throw new Error('ثبت ریگ نامعتبر است؛ هر سوار باید دقیقاً یک وسیله مستقل داشته باشد.');
  return result;
 }
 function actors(plan,requestedTypes){return rigs(plan,requestedTypes).map(r=>r.actor);}
 function renderContract(plan){
  return (plan&&Array.isArray(plan.entities)?plan.entities:[]).filter(e=>!isPerson(e)&&!vehicleFor(e)).map(e=>({
   id:e.id,name:e.name,kind:e.kind,vehicleType:vehicleFor(e),depth:e.depth,
   functionName:'drawEntity_'+String(e.id||'entity').replace(/[^a-zA-Z0-9_$]/g,'_')
  }));
 }
 function appendMarker(code,rigList,plan){
  const clean=String(code||'').replace(/\/\*NAVA_VEHICLE_CHARACTER_V1:[\s\S]*?\*\//g,'').trim();
  const vehicles=(plan&&Array.isArray(plan.entities)?plan.entities:[]).filter(e=>vehicleFor(e));
  if(!Array.isArray(rigList)||rigList.length!==vehicles.length)throw new Error('تعداد ریگ‌های سوار و وسایل برابر نیست.');
  const byVehicle=new Map(rigList.map(r=>[String(r.vehicleId||r.vehicle?.id||''),r]));
  if(byVehicle.size!==rigList.length)throw new Error('یک وسیله بیش از یک بار در فهرست ریگ ثبت شده است.');
  const rigs=vehicles.map(vehicle=>{
   const id=String(vehicle.id),rig=byVehicle.get(id);
   if(!rig||String(rig.actor?.vehicleId||'')!==id||rig.actor?.vehicleType!==vehicleFor(vehicle)||!rig.riderId||String(rig.actor?.riderId||'')!==String(rig.riderId))throw new Error('برای سوار باید دقیقاً یک وسیله متناظر در ریگ ثبت شود: '+id);
   return {id,vehicleId:id,riderId:String(rig.riderId),vehicleType:vehicleFor(vehicle),vehicle:{id,name:vehicle.name,vehicleType:vehicleFor(vehicle),position:{...vehicle.position},depth:vehicle.depth},actor:rig.actor};
  });
  if(rigs.length!==byVehicle.size||new Set(rigs.map(r=>r.riderId)).size!==rigs.length)throw new Error('هر سوار باید دقیقاً یک وسیله متناظر داشته باشد و هیچ سوار یا وسیله‌ای نباید تکراری ثبت شود.');
  return clean+'\n/*NAVA_VEHICLE_CHARACTER_V1:'+JSON.stringify({rigs,actors:rigs.map(r=>r.actor),vehicles:rigs.map(r=>r.vehicle)})+'*/';
 }
 function compact(plan){
  return {subject:plan.subject,action:plan.action,composition:plan.composition,
   entities:plan.entities.map(e=>({id:e.id,name:e.name,kind:e.kind,vehicleType:vehicleFor(e),vehicleId:e.vehicleId,position:e.position,depth:e.depth,visualDescription:String(e.visualDescription||'').slice(0,160),parts:Array.isArray(e.parts)?e.parts.slice(0,12):undefined,spatial:e.spatial,supportId:e.supportId,supportPoint:e.supportPoint,character:e.character,seatAnchor:e.seatAnchor,cabinClip:e.cabinClip,storyRideRig:e.storyRideRig})),
   relations:plan.relations.slice(0,24),renderContract:renderContract(plan)
  };
 }
 function buildPrompt(request,types,correction=''){
  const schema='{"schema":"nava.visual.scene-plan.v1","subject":"...","action":{"actor":"...","verb":"...","target":"..."},"composition":{"viewpoint":"...","background":"...","lighting":"..."},"entities":[{"id":"...","name":"...","kind":"environment|vehicle|person|object","vehicleType":"car|motorcycle|bicycle|scooter","vehicleId":"...","visualDescription":"...","position":{"x":0,"y":0,"width":0,"height":0},"depth":"background|back|middle|front","parts":["..."],"character":{"vehicleType":"...","gender":"...","age":"...","faceShape":"...","noseStyle":"...","browStyle":"...","mouthStyle":"...","mood":"...","eyeStyle":"...","hairStyle":"...","hairColor":"#000000","skinColor":"#d9a47f","shirtColor":"#2563eb","pantsColor":"#263449","glasses":false,"hat":false},"seatAnchor":{"x":0,"floorY":0,"scale":0.62},"cabinClip":{"x":0,"y":0,"w":0,"h":0},"storyRideRig":{"type":"motorcycle|bicycle","x":0,"y":0,"w":0,"h":0,"unitScale":0.72,"seatAnchor":{"x":0,"y":0},"handlebarAnchor":{"x":0,"y":0},"footAnchor":{"x":0,"y":0}},"spatial":{"placement":"environment|supported|held|attached|contained|free","orientation":"...","reason":"..."},"supportId":"...","supportPoint":{"x":0,"y":0}}],"relations":[{"subject":"...","relation":"on|inside|attached_to|near|in_front_of|behind","object":"...","meaning":"..."}]}';
  return [
   'تو کارگردان صحنه و طراح بصری آزمایشگاه چهار وسیله نقلیه NAVI هستی. ابتدا درخواست را بفهم و فقط یک نقشه معنایی کامل و قابل اجرا بساز؛ هنوز کد یا نقاشی تولید نکن.',
   'فقط یک JSON معتبر با schema=nava.visual.scene-plan.v1 برگردان؛ بدون Markdown، code fence یا توضیح. ساختار نمونه: '+schema,
   'subject و action.actor باید نام دقیق وسیله اصلی باشند؛ action.verb کنش اصلی و action.target سطح تماس یا مقصد باشد. سوژه اصلی را انسان یا محیط انتخاب نکن.',
   'فقط این وسایل مجازند و تعداد vehicle entityها باید دقیقاً '+types.length+' باشد؛ برای هر نوع درخواستی دقیقاً یک vehicle entity با همان vehicleType بساز و هیچ وسیله اضافی یا تکراری نساز: '+types.join(', ')+'. تعداد person/rider entityها نیز باید دقیقاً '+types.length+' باشد؛ برای هر وسیله فقط یک سوار مستقل بساز، vehicleId سوار را دقیقاً برابر id همان وسیله قرار بده و هیچ انسان/سوار اضافی نساز. تعداد وسیله‌ها و سوارها باید قبل از ارسال با فهرست درخواستی تطبیق داده شود. صحنه و محیط باید با درخواست اصلی منطبق باشند؛ جاده به‌تنهایی محیط نیست. راننده خودرو پشت شیشه کابین باشد؛ دوچرخه‌سوار و موتورسوار روی زین با هر دو دست روی فرمان و پا روی پدال/جای پا؛ اسکوترسوار روی عرشه بایستد. اگر درخواست کوهستان است خط‌الرأس چندلایه، اگر جنگل است درختان با عمق و تنه مستقل، اگر شهر است خیابان و پس‌زمینه شهری را دو entity مستقل بساز: ساختمان‌ها/خط آسمان در depth=background و خیابان در لایه جلوتر؛ رابطه صریح road.in_front_of.cityscape یا cityscape.behind.road را با idهای دقیق ثبت کن. کادر خیابان باید در پایین‌تر از پس‌زمینه و در امتداد افقی آن باشد. اگر ساحل است آب و خط ساحل مشخص بساز. حداقل یک entity محیط در depth=background و چند نشانه واقعی متناسب با مکان تعریف کن. هیچ وسیله یا شخصیت اضافی اختراع نکن.',
   'بوم ۹۶۰×۵۴۰ است؛ برای هر entity فقط کادر position معتبر و داخل بوم تعیین کن. برای هر وسیله یک vehicle entity و یک rider با ویژگی‌های ظاهری مشخص بساز. مختصات زین، فرمان، پدال، دست‌ها، پاها، کابین و نقاط تماس را تولید نکن؛ موتور محلی آن‌ها را مستقیماً از کادر وسیله محاسبه می‌کند. وسیله روی سطح زمین قرار بگیرد و سوار در جایگاه صحیح آن باشد.',
   'spatial.placement یکی از environment|supported|held|attached|contained|free؛ orientation و reason رشته غیرخالی. برای supported/held/attached/contained در سطح اصلی entity، فقط یک supportId به‌عنوان تکیه‌گاه اصلی و supportPoint با مختصات جهانی داخل هر دو کادر تعیین کن. برای هر entity وابسته، هر رابطه فیزیکی تماس مانند on، rests_on، supported_by، attached_to یا inside باید دقیقاً همان entity را در object داشته باشد که supportId آن است؛ رابطه تماس دوم با تکیه‌گاه متفاوت نساز. روابطی مثل near، beside، behind و overlaps را فقط وقتی تماس فیزیکی نیستند استفاده کن. برای محیط و free این دو فیلد را حذف کن. relations تمام اتصال‌های واقعی را با id دقیق ثبت کنند.',
   'زاویه دوربین، نور، عمق، مقیاس و پرسپکتیو را برای کل صحنه واحد تعیین کن. همه اجزای صریح درخواست در اولین فریم حاضر باشند؛ وسیله، شخصیت و محیط از هم جدا یا شناور نباشند.',
   'درخواست کاربر (عیناً): '+String(request).slice(0,1600),
   correction?'بازبینی قبلی این ایرادها را پیدا کرد؛ نقشه کامل را اصلاح کن: '+String(correction).slice(0,900):''
  ].filter(Boolean).join('\n\n');
 }
 root.NavaVehicleScenePlanner=Object.freeze({version:'1.3.0',types:Object.freeze(TYPES.slice()),detectTypes,extract,validate,actors,rigs,appendMarker,compact,renderContract,repairVehicleSupportContacts,buildPrompt});
})(window);
