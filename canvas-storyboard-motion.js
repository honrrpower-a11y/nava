/* Topic-neutral locked-scene timeline. No provider calls, model code or topic
 * templates live in this renderer. Time/identity/coordinates are deterministic. */
(function(root){
'use strict';
const SIZE=1000,SECONDS=4,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const surface=(w=SIZE,h=SIZE)=>{const c=new OffscreenCanvas(w,h);return c};
/* NAVI supplies a topic-independent process contract before any drawing.
 * Names bind the abstract inventory to concrete entity IDs. No topic dictionary
 * can supply a missing input, decide an action, or invent an output. */
const processKey=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[^\p{L}\p{N}]/gu,'');
const nonempty=v=>typeof v==='string'&&v.trim().length>0;
function processRepairGuidance(story,error){
 const p=story?.process||{},allowed=[...(p.actors||[]),...(p.inputs||[]).map(a=>a.name)].filter(nonempty),message=String(error||'');
 const fixedMatch=message.match(/جزء ثابت به عنوان متحرک معرفی شده:\s*(.+)$/);
 const fixedName=fixedMatch?.[1]?.trim(),fixedInput=(p.inputs||[]).find(a=>fixedName&&processKey(a.name)===processKey(fixedName));
 const fixedRepair=fixedInput?[
  'FIXED_ENVIRONMENT_REPAIR: خطا مربوط به تناقض یک جزء ثابت است، نه کمبود دارایی.',
  'جزء ثابت متناقض: '+fixedInput.name+'؛ وضعیت آغازین: '+fixedInput.state+'؛ تکیه‌گاه آغازین: '+String(fixedInput.support??'null'),
  'fixed فقط به معنی ثابت بودن مکانی است: مختصات، اندازه، چرخش، میزان دیده‌شدن و تکیه‌گاه این جزء نباید تغییر کند؛ اما وضعیت دیداری یا محتویات آن می‌تواند تغییر کند. اگر وضعیتش واقعاً عوض می‌شود، آن را در changes نگه دار و در end وضعیت واقعی جدید را ثبت کن؛ آن را به وضعیت اولیه برنگردان.',
  'اگر کنش واقعاً خاک، گیاه، آب، محصول یا محتویات داخل یک محیط ثابت را تغییر می‌دهد، فقط همان ماده/محتوا را به‌عنوان موجودیت مستقل و واقعی مدل کن، نه خود محیط را. باغچه/زمین/میز/دیوار/اجاق/ماهیتابه را فقط وقتی movable بدان که واقعاً جابه‌جا شود. هیچ جزء تازه‌ای را صرفاً برای دور زدن اعتبارسنجی اختراع نکن.'
 ].join('\\n'):'';
 const missingEndMatch=message.match(/وضعیت پایان جزء تغییریافته مشخص نیست:\s*(.+)$/);
 const missingEndName=missingEndMatch?.[1]?.trim();
 const missingEndKey=missingEndName?processKey(missingEndName):'';
 const missingEndStages=missingEndKey?p.steps.map((step,index)=>({
  step,index,scene:story?.scenes?.[index]
 })).filter(({step})=>Array.isArray(step?.changes)&&step.changes.some(name=>processKey(name)===missingEndKey)):[];
 const missingEndRepair=missingEndStages.length?[
  'MISSING_CHANGED_ASSET_END_REPAIR: خطا فقط به نبودن وضعیت پایان جزء تغییریافته مربوط است؛ کل تحلیل فرایند را از نو طراحی نکن.',
  'جزء دقیقاً مورد خطا: '+missingEndName,
  'فقط مرحله/مراحلی را اصلاح کن که همین نام دقیق در changes آن‌ها وجود دارد:',
  ...missingEndStages.map(({step,index,scene})=>'مرحله '+(index+1)+'؛ شناسه دقیق scene و process.steps: '+String(step.id)+'؛ عنوان صحنه: '+String(scene?.title||'')+'؛ کنش صحنه: '+String(scene?.action||'')),
  'برای هر مرحله فهرست‌شده، یک رکورد دقیقاً با name="'+missingEndName+'" در همان step.end اضافه کن؛ اگر رکوردی از قبل برای این نام وجود دارد همان را تکمیل کن و رکورد تکراری نساز.',
  'فیلد state باید وضعیت واقعی و قابل مشاهده همین جزء در پایان همان مرحله را توصیف کند؛ وضعیت را از کنش همان صحنه و توالی داستان استنباط کن، نه از یک وضعیت عمومی یا وضعیت مرحله بعد.',
  'ساختار اجباری رکورد در end همان مرحله: '+JSON.stringify({name:missingEndName,state:'شرح غیرخالی وضعیت واقعی در پایان همین مرحله',visible:true,support:'نام دقیق یکی از actors یا inputs یا null'})+'. این یک نمونه ساختاری است؛ state و support را با واقعیت همین صحنه جایگزین کن، اما هیچ‌یک از چهار فیلد را حذف نکن.',
  'فیلد visible باید boolean واقعی باشد و بر اساس حضور دیداری جزء در پایان مرحله true یا false تعیین شود. فیلد support باید نام دقیق یکی از actors یا inputs باشد، یا null فقط اگر جزء واقعاً تکیه‌گاه مستقل ندارد.',
  'اگر جزء در مرحله بعد دوباره تغییر می‌کند، وضعیت همان مرحله را جداگانه ثبت کن؛ وضعیت نهایی را به مراحل قبلی تعمیم نده. اگر جزء در مرحله‌ای تغییر نکرده، changes آن مرحله را دست‌کاری نکن.',
  'نام جزء، شناسه مرحله، ترتیب صحنه‌ها، requiredAssets، inputs، created، سایر changes و تمام endهای درست را حفظ کن. هیچ دارایی، مرحله، محصول یا نام جایگزینی اختراع نکن.',
  'نام‌های مجاز برای support: '+JSON.stringify(allowed)
 ].join('\\n'):'';
 const creationMatch=message.match(/پیدایش\s+(.+?)\s+در مرحله خودش ثبت نشده است/);
 const creationName=creationMatch?.[1]?.trim();
 const creation=p.created.find(a=>creationName&&processKey(a.name)===processKey(creationName));
 const creationIndex=creation?story.scenes.findIndex(s=>s.id===creation.scene):-1;
 const creationStep=creationIndex>=0?p.steps[creationIndex]:null;
 const existingEnd=creationStep?.end?.find(e=>processKey(e.name)===processKey(creation.name));
 const output=p.outputs.find(e=>processKey(e.name)===processKey(creation?.name));
 const creationRepair=creation?[
  'CREATED_ASSET_STAGE_REPAIR: این خطا فقط درباره ثبت لحظه پیدایش یک دارایی تازه است؛ موجودی و ترتیب داستان را از نو طراحی نکن.',
  'دارایی تازه با نام دقیق: '+creation.name,
  'شناسه دقیق صحنه پیدایش در story.scenes و process.steps: '+creation.scene+' (مرحله شماره '+(creationIndex+1)+')',
  'در process.steps فقط شیء دارای id="'+creation.scene+'" را اصلاح کن: نام دقیق "'+creation.name+'" را حتماً به changes همان مرحله اضافه کن و یک رکورد در end همان مرحله با name دقیق، state غیرخالی و واقعی، visible:true و support واقعی یا null ثبت کن.',
  'این دارایی نباید پیش از صحنه '+creation.scene+' در ورودی‌ها، requiredAssets یا موجودیت‌های پایه ظاهر شود. رکورد process.created را حفظ کن و scene آن را تغییر نده.',
  'اگر دارایی در آن مرحله توسط بازیگر یا ابزار ساخته/تکمیل می‌شود، نام آن را در uses همان مرحله نیز بیاور؛ اما هرگز آن را در مرحله قبل استفاده نکن.',
  existingEnd?'رکورد end موجود را اصلاح کن و تکراری نساز؛ وضعیت فعلی آن: '+JSON.stringify(existingEnd):'رکورد end این دارایی را در همان مرحله ایجاد کن.',
  output?'این دارایی خروجی نهایی هم هست؛ رکورد process.outputs را با همان name، state، visible:true و support هماهنگ با end آخرین مرحله نگه دار. وضعیت نهایی باید در آخرین مرحله نیز دیده شود.':'اگر این دارایی خروجی نهایی نیست، outputs را بی‌دلیل تغییر نده.',
  'هیچ نام جایگزین، دارایی تکراری یا صحنه جدیدی اختراع نکن. تمام ورودی‌ها، مراحل دیگر، هویت‌ها، تکیه‌گاه‌ها و بخش‌های درست تحلیل قبلی را بدون تغییر حفظ کن.'
 ].join('\\n'):'';
 return ['PROCESS_ANALYSIS_REPAIR: فقط خطای مشخص‌شده را در تحلیل فرایند اصلاح کن؛ نقشه داستانی، صحنه‌ها، هویت موجودیت‌ها و بخش‌های درست را حفظ کن.','خطای اعتبارسنجی دقیق: '+message.slice(0,500),missingEndRepair,creationRepair,fixedRepair,'نام‌های مجاز و دقیق برای فیلد support (فقط همین نام‌ها): '+JSON.stringify(allowed),'هر support غیر null باید دقیقاً با یکی از نام‌های مجاز بالا برابر باشد؛ نام تازه، مترادف، بخش داخلی یا توصیف سطح تماس را به‌عنوان support ننویس. اگر تکیه‌گاه یک سطح/بخشِ متعلق به یک شیء مستقل است و خودش در inputs نیست، نام همان شیء والد را به‌کار ببر. اگر آن سطح واقعاً یک شیء مستقل جداگانه است، آن را هم‌زمان و با همان نام دقیق به requiredAssets و process.inputs اضافه کن. null فقط وقتی مجاز است که واقعاً تکیه‌گاه فیزیکی مستقلی وجود نداشته باشد.','نام هر input باید دقیقاً با یک requiredAssets برابر باشد؛ همه ارجاعات support در inputs، steps.end و outputs باید به همین نام‌های مجاز اشاره کنند. سایر بخش‌های درست تحلیل، ترتیب مراحل و هویت موجودیت‌ها را حفظ کن.','تحلیل قبلی برای اصلاح: '+JSON.stringify({requiredAssets:story?.requiredAssets,process:p})].filter(Boolean).join('\\n');
}
function repairMissingFinalOutputEnds(story){
 const steps=story?.process?.steps,outputs=story?.process?.outputs;
 if(!Array.isArray(steps)||!steps.length||!Array.isArray(outputs))return [];
 const final=steps[steps.length-1];
 if(!Array.isArray(final?.changes)||!Array.isArray(final?.end))return [];
 const changed=new Set(final.changes.map(processKey)),present=new Set(final.end.map(e=>processKey(e?.name)));
 const repaired=[];
 for(const output of outputs){
  const key=processKey(output?.name);
  if(!key||!changed.has(key)||present.has(key))continue;
  // The declared final output is the authoritative end-state contract for the
  // final stage. Reuse it only when that same entity changes in that stage.
  final.end.push({...output});
  present.add(key);
  repaired.push(output.name);
 }
 return repaired;
}
function validateProcess(story){
 const p=story?.process;
 if(!p||!nonempty(p.goal)||!Array.isArray(p.actors)||!Array.isArray(p.inputs)||!Array.isArray(p.created)||!Array.isArray(p.steps)||!Array.isArray(p.outputs)||!p.outputs.length)throw Error('تحلیل فرایند NAVI باید هدف، بازیگران، ورودی‌ها، مراحل و خروجی قابل مشاهده را مشخص کند.');
 const fail=m=>{throw Error('تحلیل فرایند: '+m);};
 const names=new Map(),initial=new Set(),created=new Map(),actors=new Set();
 const register=(name,item)=>{const k=processKey(name);if(!k||names.has(k))fail('نام نامعتبر یا تکراری: '+name);names.set(k,item);return k;};
 for(const a of p.actors){if(!nonempty(a))fail('نام بازیگر ناقص است');actors.add(register(a,{name:a}));}
 for(const a of p.inputs){
  if(!a||!nonempty(a.name)||!nonempty(a.state)||!['fixed','movable'].includes(a.mobility)||!(a.support===null||nonempty(a.support)))fail('ورودی نیازمند نام، وضعیت اولیه، امکان حرکت و تکیه‌گاه (یا null) است.');
  initial.add(register(a.name,a));
 }
 if(!Array.isArray(story.requiredAssets))fail('فهرست requiredAssets باید حتی برای ورودی خالی تعریف شود.');
 const expected=story.requiredAssets.map(a=>processKey(a.name));
 if(expected.length!==initial.size||expected.some(k=>!initial.has(k)))fail('موجودی پایه باید دقیقاً تمام ورودی‌های تحلیل شده را داشته باشد.');
 if(p.created.length>6)fail('حداکثر شش دارایی تازه مجاز است.');
 const sceneIds=story.scenes.map(s=>s.id);
 for(const a of p.created){
  if(!a||!nonempty(a.name)||!sceneIds.includes(a.scene))fail('دارایی تازه باید نام و مرحله پیدایش داشته باشد.');
  created.set(register(a.name,a),sceneIds.indexOf(a.scene));
 }
 const checkSupport=(a,allowed)=>{if(a.support===null)return;const key=processKey(a.support);if(!nonempty(a.support)||!allowed.has(key)||key===processKey(a.name)){const candidates=[...allowed].map(k=>names.get(k)?.name||p.actors.find(n=>processKey(n)===k)||k).join('، ');fail('تکیه‌گاه نامعتبر برای '+a.name+': «'+String(a.support)+'». نام‌های مجاز: '+(candidates||'هیچ جزء مستقلی تعریف نشده است'));}};
 const startNames=new Set([...initial,...actors]);
 for(const a of p.inputs)checkSupport(a,startNames);
 if(p.steps.length!==sceneIds.length)fail('برای هر صحنه یک مرحله لازم است.');
 const checkEnd=(e,allowed)=>{if(!e||!allowed.has(processKey(e.name))||!nonempty(e.state)||typeof e.visible!=='boolean'||!(e.support===null||nonempty(e.support)))fail('وضعیت پایان مرحله ناقص یا ناشناخته است: '+e?.name);checkSupport(e,allowed);};
 for(let i=0;i<p.steps.length;i++){
  const step=p.steps[i],allowed=new Set([...startNames,...[...created].filter(([,n])=>n<=i).map(([k])=>k)]);
  if(!step||step.id!==sceneIds[i]||!Array.isArray(step.uses)||!step.uses.length||!Array.isArray(step.changes)||!Array.isArray(step.end))fail('مرحله '+sceneIds[i]+' باید اجزای مورد استفاده، تغییرات و وضعیت پایان داشته باشد.');
  for(const name of [...step.uses,...step.changes])if(!allowed.has(processKey(name)))fail('جزء ناشناخته یا استفاده پیش از پیدایش: '+name);
  const changes=new Set(step.changes.map(processKey));
  const seen=new Set();
  for(const e of step.end){checkEnd(e,allowed);const k=processKey(e.name);if(seen.has(k))fail('وضعیت تکراری: '+e.name);seen.add(k);}
  for(const k of changes)if(!actors.has(k)&&!seen.has(k))fail('وضعیت پایان جزء تغییریافته مشخص نیست: '+names.get(k).name);
  for(const [k,n] of created)if(n===i&&(!changes.has(k)||!step.end.some(e=>processKey(e.name)===k&&e.visible)))fail('پیدایش '+names.get(k).name+' در مرحله خودش ثبت نشده است.');
 }
 const final=p.steps.at(-1),seen=new Set();
 for(const e of p.outputs){
  checkEnd(e,new Set(names.keys()));const k=processKey(e.name);
  if(!e.visible||seen.has(k)||!final.end.some(f=>processKey(f.name)===k&&f.visible&&f.state===e.state&&processKey(f.support)===processKey(e.support)))fail('خروجی باید با وضعیت و تکیه‌گاه قابل مشاهده در آخرین مرحله ثبت شود: '+e.name);
  seen.add(k);
 }
 return p;
}
function bindProcessBase(story,plan,sprites){
 const p=validateProcess(story),map=new Map(),spriteIds=new Set(sprites.map(e=>e.id));
 for(const name of [...p.actors,...p.inputs.map(a=>a.name)]){
  const found=plan.entities.filter(e=>processKey(e.name)===processKey(name));
  if(found.length!==1)throw Error('جزء تحلیل‌شده در نقشه پایه دقیقاً یک‌بار لازم است: '+name);
  map.set(processKey(name),found[0]);
 }
 for(const a of p.inputs){
  const e=map.get(processKey(a.name)),support=a.support===null?null:map.get(processKey(a.support));
  if(!spriteIds.has(e.id))throw Error('ورودی مستقل در لایه اشیاء نیست: '+a.name);
  if(support&&e.supportId!==support.id)throw Error('تکیه‌گاه آغازین '+a.name+' باید '+a.support+' باشد.');
  if(!support&&e.supportId!=null&&spriteIds.has(e.supportId))throw Error('تکیه‌گاه مستقل اعلام نشده برای '+a.name);
  e.visualState=a.state;
 }
 for(const e of sprites)if(![...map.values()].some(item=>item.id===e.id))throw Error('شیء مستقل خارج از تحلیل: '+e.name);
 for(const a of p.created)if(plan.entities.some(e=>processKey(e.name)===processKey(a.name)))throw Error('محصول تازه نباید قبل از مرحله پیدایش در پایه باشد: '+a.name);
 return map;
}
function validateProcessSequence(story,basePlan,sprites,sequence,raw){
 const p=validateProcess(story),map=bindProcessBase(story,basePlan,sprites);
 const newByName=new Map((raw.newAssets||[]).map(e=>[processKey(e.name),e]));
 if(newByName.size!==p.created.length||(raw.newAssets||[]).length!==p.created.length)throw Error('دارایی‌های تازه باید دقیقاً مطابق تحلیل پیدایش باشند.');
 for(const a of p.created){const e=newByName.get(processKey(a.name));if(!e)throw Error('دارایی تازهٔ تحلیل‌شده وجود ندارد: '+a.name);map.set(processKey(a.name),e);}
 const assetIds=new Set([...sprites,...(raw.newAssets||[])].map(e=>e.id));
 const independentSupport=id=>id!=null&&(assetIds.has(id)||p.actors.some(name=>map.get(processKey(name)).id===id))?id:null;
 const previous=new Map(sequence.initial.map(e=>[e.id,sample(e.motion.keyframes,1)]));
 const originalStates=new Map(sequence.initial.map(e=>[e.id,e.visualState]));
 const previousSupport=new Map(sequence.initial.map(e=>[e.id,e.supportId??null]));
 const changedPose=(a,b)=>['x','y','opacity','scale','rotation'].some(k=>Math.abs(a[k]-b[k])>1e-5);
 for(let i=0;i<p.steps.length;i++){
  const step=p.steps[i],frame=sequence.frames[i],byId=new Map(frame.entities.map(e=>[e.id,e]));
  const changedIds=new Set(step.changes.map(n=>map.get(processKey(n)).id));
  const mobilityById=new Map(p.inputs.map(a=>[map.get(processKey(a.name)).id,a.mobility]));
  const movableIds=new Set(step.changes.filter(n=>mobilityById.get(map.get(processKey(n)).id)!=='fixed').map(n=>map.get(processKey(n)).id));
  for(const e of frame.entities){
   const before=previous.get(e.id),last=sample(e.motion.keyframes,1);
   const poseChanged=before&&e.motion.keyframes.some(k=>changedPose(k,before));
   const stateChanged=e.visualState!==originalStates.get(e.id);
   const supportChanged=(e.supportId??null)!==previousSupport.get(e.id);
   if(before&&((poseChanged&&!movableIds.has(e.id))||(stateChanged&&!changedIds.has(e.id))||(supportChanged&&!movableIds.has(e.id))))throw Error('حرکت یا تغییر ناخواسته در '+step.id+': '+e.name);
   const item=p.created.find(a=>processKey(a.name)===processKey(e.name));
   if(item&&i<story.scenes.findIndex(s=>s.id===item.scene)&&e.motion.keyframes.some(k=>k.opacity>.001))throw Error('دارایی پیش از زمان پیدایش دیده می‌شود: '+e.name);
   previous.set(e.id,last);originalStates.set(e.id,e.visualState);previousSupport.set(e.id,e.supportId??null);
  }
  for(const end of step.end){
   const id=map.get(processKey(end.name)).id;if(!assetIds.has(id))continue; // actor outcomes are reviewed in pixels
   const e=byId.get(id),pose=e&&sample(e.motion.keyframes,1),support=end.support===null?null:map.get(processKey(end.support));
   if(!e||!pose||(end.visible?pose.opacity<.85:pose.opacity>.01)||e.visualState!==end.state||independentSupport(e.supportId)!==(support?.id??null))throw Error('وضعیت پایان '+step.id+' مطابق تحلیل نیست: '+end.name+' / '+end.state+' / '+(end.support||'بدون تکیه‌گاه'));
   if(end.visible){
    if(i===p.steps.length-1&&p.outputs.some(o=>processKey(o.name)===processKey(end.name))){
     if(e.previousVisual&&(e.stateAt??0)>.85||sample(e.motion.keyframes,.85).opacity<.85)throw Error('خروجی نهایی باید پیش از آخرین لحظه به‌طور واضح دیده شود: '+end.name);
    }
    const w=e.position.width*pose.scale,h=e.position.height*pose.scale;
    if(pose.x-w/2<0||pose.y-h/2<0||pose.x+w/2>1000||pose.y+h/2>1000)throw Error('جزء خروجی از قاب بیرون است: '+end.name);
    if(support){
     const parent=byId.get(support.id)||support,pp=parent.motion?sample(parent.motion.keyframes,1):{x:parent.position.x+parent.position.width/2,y:parent.position.y+parent.position.height/2,scale:1,opacity:1};
     if(pp.opacity<.85||Math.abs(pp.x-pose.x)>(w+parent.position.width*pp.scale)/2+2||Math.abs(pp.y-pose.y)>(h+parent.position.height*pp.scale)/2+2)throw Error('خروجی با تکیه‌گاه واقعی تماس ندارد: '+end.name+' / '+end.support);
    }
   }
  }
 }
 return sequence;
}
function explicitOutline(prompt){
 const raw=String(prompt||'').trim();
 const norm=raw.replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
 const matches=[...norm.matchAll(/^\s*([1-4])\s*[.\)٬،:٫-]\s*(.+)$/gm)];
 if(matches.length<2||matches.length>4||matches.some((m,i)=>Number(m[1])!==i+1))return null;
 const intro=norm.slice(0,matches[0].index).trim();
 const final=norm.slice(matches.at(-1).index+matches.at(-1)[0].length).trim();
 const context=[intro,final].filter(Boolean).join('\n');
 if(!intro)return null;
 return {schema:'nava.visual.storyboard.v1',title:intro.split(/[\n.!؟]/)[0].slice(0,100),continuity:'SUBJECT_BIBLE / ENVIRONMENT_BIBLE / VISUAL_STYLE: '+context+'\nهمه ویژگی‌های هویتی و محیط و زاویه دوربین را طبق توصیف کاربر در تمام صحنه‌ها ثابت نگه دار. فقط رخداد هر مرحله تغییر کند.',scenes:matches.map((m,i)=>({id:'step-'+(i+1),title:m[2].slice(0,64),action:m[2].trim(),visualPrompt:context+'\nکنش این مرحله: '+m[2].trim()}))};
}
function track(value,defaults,limits){
 if(value==null)return [{t:0,...defaults}];
 if(!Array.isArray(value)||!value.length||value.length>8)throw Error('مسیر حرکت باید ۱ تا ۸ نقطه زمانی معتبر داشته باشد.');
 let previous=-1,prior={...defaults};
 return value.map(k=>{
  if(!k||!finite(k.t,0,1)||k.t<=previous)throw Error('زمان نقاط حرکت باید صعودی و بین صفر تا یک باشد.');
  previous=k.t;const out={t:k.t};
  for(const [name,[min,max]] of Object.entries(limits)){
   const v=k[name]??prior[name];if(!finite(v,min,max))throw Error('مختصات یا مقدار حرکت نامعتبر است: '+name);
   out[name]=v;
  }
  prior=out;return out;
 });
}
function angleDelta(from,to){return ((to-from+540)%360)-180;}
function sample(keys,t){
 if(!keys?.length)return null;
 t=clamp(t,0,1);if(t<=keys[0].t)return {...keys[0]};if(t>=keys.at(-1).t)return {...keys.at(-1)};
 const right=keys.findIndex(k=>k.t>=t),left=right-1,a=keys[left],b=keys[right],before=keys[Math.max(0,left-1)],after=keys[Math.min(keys.length-1,right+1)],dt=b.t-a.t,u=(t-a.t)/dt,u2=u*u,u3=u2*u;
 const h00=2*u3-3*u2+1,h10=u3-2*u2+u,h01=-2*u3+3*u2,h11=u3-u2,out={};
 for(const key of Object.keys(a)){
  if(key==='t')continue;
  if(typeof a[key]!=='number'||typeof b[key]!=='number'){out[key]=a[key];continue;}
  let av=a[key],bv=b[key],pv=before[key]??av,nv=after[key]??bv;
  if(key==='rotation'){bv=av+angleDelta(av,bv);pv=av-angleDelta(pv,av);nv=bv+angleDelta(b[key],nv);}
  const m0=left===0?0:(bv-pv)/(b.t-before.t)*dt;
  const m1=right===keys.length-1?0:(nv-av)/(after.t-a.t)*dt;
  const value=h00*av+h10*m0+h01*bv+h11*m1;
  const bounded=clamp(value,Math.min(av,bv),Math.max(av,bv));
  out[key]=key==='rotation'?((bounded+180)%360+360)%360-180:bounded;
 }
 return out;
}
function entityNameTokens(value){
 const aliases={'تابه':'ماهیتابه','ماهیتابه':'ماهیتابه','frying':'pan','skillet':'pan','pan':'pan','مانیتور':'نمایشگر','صفحه':'نمایشگر','نمایشگر':'نمایشگر','screen':'display','monitor':'display','display':'display','رایانه':'کامپیوتر','کامپیوتر':'کامپیوتر','computer':'computer','pc':'computer'};
 const modifiers=new Set(['کوچک','بزرگ','خالی','پر','داغ','سرد','تمیز','کثیف','small','large','mini','empty','full','hot','cold','clean','dirty','the','a','an']);
 return Array.from(new Set(String(value||'').normalize('NFKC').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).filter(token=>token&&!modifiers.has(token)).map(token=>aliases[token]||token)));
}
function sameFixedEntity(candidate,fixed){
 if(!candidate||!fixed)return false;
 const a=entityNameTokens(candidate.name),b=entityNameTokens(fixed.name);
 if(!a.length||!b.length)return false;
 return a.length===b.length&&a.every(token=>b.includes(token));
}
function validateDelta(plan,basePlan,humanIds){
 if(!plan||plan.schema!=='nava.visual.scene-plan.v1'||!Array.isArray(plan.entities)||plan.entities.length>9)throw Error('نقشه تغییرات صحنه معتبر نیست.');
 const fixedEntities=basePlan.entities||[],fixed=new Set(fixedEntities.map(e=>e.id)),names=new Set(fixedEntities.map(e=>String(e.name).trim().toLowerCase()));
 const ids=new Set(),actors=new Set(humanIds),seenActor=new Set();
 const entities=plan.entities.map(e=>{
  const p=e?.position;
  if(!e||typeof e.id!=='string'||!e.id.trim()||ids.has(e.id)||fixed.has(e.id)||names.has(String(e.name).trim().toLowerCase())||fixedEntities.some(item=>sameFixedEntity(e,item))||typeof e.name!=='string'||!e.name.trim()||typeof e.visualDescription!=='string'||!e.visualDescription.trim()||!p||!finite(p.x,0,999)||!finite(p.y,0,999)||!finite(p.width,1,1000-p.x)||!finite(p.height,1,1000-p.y)||/^(background|environment|sky|landscape|محیط|پس.?زمینه)$/i.test(String(e.kind)))throw Error('لایه متغیر شامل جزء تکراری یا هم‌معنای شیء ثابت، محیط ثابت یا کادر نامعتبر است.');
  ids.add(e.id);
  const keys=track(e.motion?.keyframes,{x:p.x+p.width/2,y:p.y+p.height/2,opacity:1,scale:1,rotation:0},{x:[0,1000],y:[0,1000],opacity:[0,1],scale:[.25,2],rotation:[-180,180]});
  return {...e,motion:{keyframes:keys}};
 });
 const moves=plan.actorMotions??[];
 if(!Array.isArray(moves)||moves.length>actors.size)throw Error('تعداد حرکت شخصیت‌ها نامعتبر است.');
 const actorMotions=moves.map(m=>{
  if(!m||!actors.has(m.actorId)||seenActor.has(m.actorId))throw Error('حرکت باید به شناسه انسانی ثابت و یکتا متصل باشد.');
  seenActor.add(m.actorId);
  const result={actorId:m.actorId};
  for(const key of ['leftHand','rightHand'])if(m[key]!=null){
   if(!Array.isArray(m[key])||!m[key].length||m[key].some(k=>!finite(k?.x,0,1000)||!finite(k?.y,0,1000)))throw Error('مسیر دست باید دارای مختصات مطلق معتبر باشد.');
   result[key]=track(m[key],{x:0,y:0},{x:[0,1000],y:[0,1000]});
  }
  return result;
 });
 return {...plan,entities,actorMotions};
}
/* One compact director contract for a complete sequence. Base inventory is
 * immutable; only its pose/state changes, and omitted assets persist. */
function initialAsset(e,opacity=1){
 const p=e.position;
 return {...e,motion:{keyframes:[{t:0,x:p.x+p.width/2,y:p.y+p.height/2,opacity,scale:1,rotation:0}]}};
}
function validAssetBox(p){
 return p&&finite(p.x,0,999)&&finite(p.y,0,999)&&finite(p.width,1,1000-p.x)&&finite(p.height,1,1000-p.y);
}
function rigAnchors(r){
 const a=r.actor,s=a.scale,h=(a.height||1)*s,w=(a.weight||1)*s,torso=78*h,body=45*w;
 const profile=a.profile==='left'||a.profile==='right',dir=a.profile==='left'?-1:1;
 const torsoCenter=a.x+(profile?dir*body*.10:0),offset=profile?body*.68*.18:body*.42;
 const moving=a.pose==='walk'||a.pose==='run',phase=r.time*(a.pose==='run'?11:6.5)+a.phase;
 const bob=moving?Math.abs(Math.sin(phase))*3.5:(a.pose==='jump'?Math.abs(Math.sin((r.time-a.actionStarted)*5))*18:Math.sin(r.time*2.5)*1.5);
 const hip=a.y-(a.pose==='sit'?(a.seat==='ground'?12:32)*h:57*h+bob),sy=hip-torso+12*w;
 const world=(x,y)=>({x:r.x+x*r.fit*2,y:r.y+y*r.fit*2});
 const restHand=(side)=>{
  let x,y;
  if(a.pose==='sit'){x=profile?a.x+dir*body*.40+side*3*w:a.x+side*body*.30;y=hip-7*h;}
  else{const swing=moving?Math.sin(phase):0,wave=a.pose==='wave',armWave=wave?Math.sin(r.time*12)*.35:0;x=profile?a.x+dir*body*(side<0?-.30:.38):a.x+side*body*(side<0?.55:.58)+(side<0&&moving?-swing*10:side>0&&wave?22:0);y=sy+31*w+(side<0&&moving?swing*5:side>0&&wave?-25-armWave*18:0);}
  return world(x,y);
 };
 return {actorId:r.id,leftShoulder:world(torsoCenter-offset,sy),rightShoulder:world(torsoCenter+offset,sy),restHands:{leftHand:restHand(-1),rightHand:restHand(1)},maxReach:(torso*.86-.01)*r.fit*2,pose:a.pose,profile:a.profile};
}
function clampHand(p,shoulder,reach){
 const dx=p.x-shoulder.x,dy=p.y-shoulder.y,d=Math.hypot(dx,dy);
 const ratio=d>reach?reach/d:1;
 return {...p,x:shoulder.x+dx*ratio,y:shoulder.y+dy*ratio};
}
function fitGripWithinReach(entity,g,shoulder,reach){
 const original=entity.motion.keyframes;
 const limit=Math.max(18,reach-8),start=g.start??0,end=g.end??1;
 const at=(time)=>gripPoint({...entity,motion:{keyframes:original}},g,time);
 const correction=(time)=>{
  const p=at(time),dx=p.x-shoulder.x,dy=p.y-shoulder.y,d=Math.hypot(dx,dy);
  if(d<=limit)return {x:0,y:0};
  const excess=d-limit;
  // Do not teleport an asset across the composition to satisfy a bad plan.
  if(excess>Math.max(120,reach*.85))return null;
  return {x:-dx/d*excess,y:-dy/d*excess};
 };
 const atStart=correction(start),atEnd=correction(end);
 if(!atStart||!atEnd)return false;
 const times=new Set([0,1,start,end,...original.map(k=>k.t)]);
 for(let i=0;i<=32;i++)times.add(i/32);
 const ordered=[...times].sort((a,b)=>a-b);
 const keys=[];
 for(const time of ordered){
  let shift;
  if(time<start){
   const f=start>0?time/start:1;
   shift={x:atStart.x*f,y:atStart.y*f};
  }else if(time<=end){
   shift=correction(time);
   if(!shift)return false;
  }else shift=atEnd;
  const p=sample(original,time),x=p.x+shift.x,y=p.y+shift.y;
  if(!finite(x,0,1000)||!finite(y,0,1000))return false;
  keys.push({...p,t:time,x,y});
 }
 entity.motion={keyframes:keys};
 return true;
}
function validateSequence(raw,basePlan,sprites,rigs,sceneIds){
 if(!raw||raw.schema!=='nava.visual.storyboard-motion.v1'||!Array.isArray(raw.scenes)||raw.scenes.length!==sceneIds.length)throw Error('نقشه حرکت باید همه صحنه‌ها را یک‌جا داشته باشد.');
 const anchors=new Map(rigs.map(r=>[r.actorId,r])),baseIds=new Set(basePlan.entities.map(e=>e.id));
 const known=new Map(sprites.map(e=>[e.id,initialAsset(e)])),initial=[...known.values()],all=[...initial];
 // New assets are reserved for genuinely new matter/effects, initially hidden.
 const newcomers=raw.newAssets??[];
 if(!Array.isArray(newcomers)||newcomers.length>6)throw Error('موجودی جدید بیش از ظرفیت نقشه است.');
 for(const e of newcomers){
  if(!e||typeof e.id!=='string'||!e.id.trim()||known.has(e.id)||baseIds.has(e.id)||typeof e.name!=='string'||!e.name.trim()||typeof e.visualDescription!=='string'||!e.visualDescription.trim()||!validAssetBox(e.position)||!['object','effect'].includes(e.kind)||!['back','middle','front'].includes(e.depth)||[...basePlan.entities,...known.values()].some(f=>sameFixedEntity(e,f)))throw Error('دارایی تازه نامعتبر یا تکراری است.');
  const item=initialAsset(e,0);known.set(e.id,item);
 }
 const frames=[],priorHands=new Map();
 for(let index=0;index<sceneIds.length;index++){
  const scene=raw.scenes[index];
  if(!scene||scene.id!==sceneIds[index])throw Error('شناسه یا ترتیب صحنه حرکت معتبر نیست.');
  const changes=scene.assetMotions??[],motions=scene.actorMotions??[],grips=scene.grips??[];
  if(!Array.isArray(changes)||changes.length>known.size||!Array.isArray(motions)||motions.length>anchors.size||!Array.isArray(grips)||grips.length>anchors.size*2)throw Error('تعداد تغییرات یا مسیرها نامعتبر است.');
  const touched=new Set();
  for(const delta of changes){
   const old=known.get(delta?.id);
   if(!old||touched.has(delta.id))throw Error('شناسه دارایی متحرک نامعتبر یا تکراری است: '+delta?.id);
   touched.add(delta.id);
   const prev=old.motion.keyframes.at(-1),state=delta.visualState??old.visualState;
   const changed=state!==old.visualState;
   if(changed&&(typeof state!=='string'||!state.trim()||state.length>100||typeof delta.visualDescription!=='string'||!delta.visualDescription.trim()))throw Error('برای تغییر ظاهر، نام وضعیت و توصیف جدید لازم است: '+old.name);
   const keys=track(delta.keyframes,{...prev},{x:[0,1000],y:[0,1000],opacity:[0,1],scale:[.25,2],rotation:[-180,180]});
   // Keep the frame boundary continuous; appearance can change between stages.
   if(keys[0].t>0)keys.unshift({...prev,t:0});
   else if(index>0||baseIds.has(old.id))keys[0]={...prev,t:0};
   const stateAt=delta.stateAt??0;
   if(changed&&!finite(stateAt,0,1))throw Error('زمان تغییر ظاهر نامعتبر است.');
   if(delta.supportId!==undefined&&(delta.supportId!==null&&(!baseIds.has(delta.supportId)&&!known.has(delta.supportId)||delta.supportId===old.id)))throw Error('شناسه تکیه‌گاه حرکت نامعتبر است: '+old.name);
   let position=old.position;
   if(delta.stateSize!=null){
    const {width,height}=delta.stateSize;
    if(!changed||!finite(width,1,1000)||!finite(height,1,1000))throw Error('اندازه وضعیت تازه نامعتبر است: '+old.name);
    position={...old.position,width,height};
   }
   const next={...old,position,...(delta.supportId!==undefined?{supportId:delta.supportId}:{}),...(changed?{previousVisual:old,stateAt}:{}),visualState:state,visualDescription:changed?delta.visualDescription:old.visualDescription,depth:['back','middle','front'].includes(delta.depth)?delta.depth:old.depth,motion:{keyframes:keys}};
   known.set(old.id,next);
  }
  // No repeated copies: every known asset is represented once, including
  // stationary/hidden assets. Atlas keys exclude coordinates and keyframes.
  const entities=[...known.values()].map(e=>touched.has(e.id)?e:{...e,motion:{keyframes:[{...e.motion.keyframes.at(-1),t:0}]}});
  const byId=new Map(entities.map(e=>[e.id,e]));
  for(const e of entities){
   const seen=new Set([e.id]);let parent=e;
   while(parent?.supportId!=null){if(seen.has(parent.supportId))throw Error('چرخه در زنجیره تکیه‌گاه حرکت: '+e.name);seen.add(parent.supportId);parent=byId.get(parent.supportId)||basePlan.entities.find(a=>a.id===parent.supportId);}
  }
  const actorMotions=new Map(),claimed=new Set();
  for(const m of motions){
   const anchor=anchors.get(m?.actorId);
   if(!anchor||actorMotions.has(m.actorId))throw Error('شناسه حرکت انسان نامعتبر است.');
   const result={actorId:m.actorId};
   for(const hand of ['leftHand','rightHand'])if(m[hand]!=null){
    if(!Array.isArray(m[hand])||m[hand].some(k=>!finite(k?.x,0,1000)||!finite(k?.y,0,1000)))throw Error('مختصات دست نامعتبر است.');
    const shoulder=anchor[hand==='leftHand'?'leftShoulder':'rightShoulder'];
    result[hand]=track(m[hand],{x:0,y:0},{x:[0,1000],y:[0,1000]}).map(p=>clampHand(p,shoulder,anchor.maxReach));
   }
   actorMotions.set(m.actorId,result);
  }
  // Solve all simultaneous grips on each asset together. Fitting one hand
  // at a time can move the object out of the other hand's reach.
  const gripsByAsset=new Map();
  for(const g of grips){
   const anchor=anchors.get(g?.actorId),entity=byId.get(g?.assetId),hand=g?.hand,key=g?.actorId+'|'+hand;
   if(!anchor||!entity||!['leftHand','rightHand'].includes(hand)||claimed.has(key)||!finite(g.u,-.5,.5)||!finite(g.v,-.5,.5))throw Error('اتصال دست به دارایی نامعتبر است.');
   claimed.add(key);
   const start=g.start??0,end=g.end??1;
   if(!finite(start,0,1)||!finite(end,0,1)||end<=start)throw Error('بازه گرفتن ابزار معتبر نیست.');
   if(!gripsByAsset.has(g.assetId))gripsByAsset.set(g.assetId,[]);
   gripsByAsset.get(g.assetId).push(g);
  }
  for(const [assetId,assetGrips] of gripsByAsset){
   const entity=byId.get(assetId),original=entity.motion.keyframes;
   const times=new Set([0,1,...original.map(k=>k.t)]);
   for(const g of assetGrips){times.add(g.start??0);times.add(g.end??1);}
   for(let i=0;i<=48;i++)times.add(i/48);
   const ordered=[...times].sort((a,b)=>a-b),solved=[];
   for(const time of ordered){
    const active=assetGrips.filter(g=>time>=(g.start??0)-1e-8&&time<=(g.end??1)+1e-8);
    if(!active.length){solved.push({t:time,shift:null});continue;}
    const constraints=active.map(g=>{
     const anchor=anchors.get(g.actorId),hand=g.hand,shoulder=anchor[hand==='leftHand'?'leftShoulder':'rightShoulder'];
     return {point:gripPoint({...entity,motion:{keyframes:original}},g,time),center:shoulder,radius:Math.max(18,anchor.maxReach-8),grip:g};
    });
    // Alternating projections find a shared translation inside every hand's
    // reachable disk. This keeps both hands attached to one rigid object.
    let shift={x:0,y:0};
    for(let pass=0;pass<128;pass++){
     let changed=false;
     for(const c of constraints){
      const cx=c.center.x-c.point.x,cy=c.center.y-c.point.y,dx=shift.x-cx,dy=shift.y-cy,d=Math.hypot(dx,dy);
      if(d>c.radius){const ratio=c.radius/d;shift={x:cx+dx*ratio,y:cy+dy*ratio};changed=true;}
     }
     if(!changed)break;
    }
    const valid=constraints.every(c=>Math.hypot(c.point.x+shift.x-c.center.x,c.point.y+shift.y-c.center.y)<=c.radius+0.75);
    if(!valid)throw Error('دو دست نمی‌توانند هم‌زمان به نقاط گرفتن «'+entity.name+'» برسند؛ NAVI باید فاصله دو دست، محل تماس و زمان گرفتن را در صحنه '+scene.id+' هماهنگ کند.');
    const maxCorrection=Math.max(...constraints.map(c=>Math.max(120,c.radius*.85)));
    if(Math.hypot(shift.x,shift.y)>maxCorrection)throw Error('نقطه گرفتن «'+entity.name+'» خارج از برد دست است و برای رسیدن طبیعی بیش از حد دور است؛ NAVI باید جای شیء و مسیر نزدیک‌شدن دست‌ها را اصلاح کند.');
    solved.push({t:time,shift});
   }
   // Interpolate the correction before/after contact so the object approaches
   // the hands smoothly instead of teleporting when a grip begins.
   const validIndices=solved.map((v,i)=>v.shift?i:-1).filter(i=>i>=0);
   for(let i=0;i<solved.length;i++)if(!solved[i].shift){
    const left=[...validIndices].reverse().find(j=>j<i),right=validIndices.find(j=>j>i);
    if(left!=null&&right!=null){
     const a=solved[left],b=solved[right],u=(solved[i].t-a.t)/(b.t-a.t||1);
     solved[i].shift={x:a.shift.x+(b.shift.x-a.shift.x)*u,y:a.shift.y+(b.shift.y-a.shift.y)*u};
    }else if(left!=null)solved[i].shift={...solved[left].shift};
    else if(right!=null){
     const b=solved[right],u=b.t>0?solved[i].t/b.t:1;
     solved[i].shift={x:b.shift.x*u,y:b.shift.y*u};
    }else solved[i].shift={x:0,y:0};
   }
   entity.motion={keyframes:solved.map(v=>{const p=sample(original,v.t);return {...p,t:v.t,x:p.x+v.shift.x,y:p.y+v.shift.y};})};
  }
  // During contact, each hand follows the exact same transformed grip point
  // used to draw the object. Both hands are sampled on the same time grid.
  for(const g of grips){
   const anchor=anchors.get(g.actorId),entity=byId.get(g.assetId),hand=g.hand;
   const shoulder=anchor[hand==='leftHand'?'leftShoulder':'rightShoulder'];
   const start=g.start??0,end=g.end??1;
   const result=actorMotions.get(g.actorId)||{actorId:g.actorId};
   const existing=result[hand]||[];
   const outside=existing.filter(k=>k.t<start-1e-8||k.t>end+1e-8);
   const resting=anchor.restHands?.[hand]||clampHand(gripPoint(entity,g,start),shoulder,anchor.maxReach);
   const previous=priorHands.get(g.actorId)?.[hand]?.at(-1);
   if(!outside.some(k=>k.t<start)&&start>0)outside.push({... (previous||resting),t:0});
   const contactTimes=new Set([start,end,...entity.motion.keyframes.map(k=>k.t).filter(t=>t>start&&t<end)]);
   for(let i=0;i<=24;i++)contactTimes.add(start+(end-start)*i/24);
   const contact=[...contactTimes].sort((a,b)=>a-b).map(t=>({t,...gripPoint(entity,g,t)}));
   const points=[...outside,...contact];
   if(end<1&&!outside.some(k=>k.t>end))points.push({...resting,t:1});
   result[hand]=points.sort((a,b)=>a.t-b.t);
   actorMotions.set(g.actorId,result);
  }
  // Final validation is simultaneous and checks every hand throughout contact.
  for(const g of grips){
   const anchor=anchors.get(g.actorId),entity=byId.get(g.assetId),shoulder=anchor[g.hand==='leftHand'?'leftShoulder':'rightShoulder'];
   const start=g.start??0,end=g.end??1;
   for(let i=0;i<=48;i++){
    const t=start+(end-start)*i/48,p=gripPoint(entity,g,t),pose=sample(entity.motion.keyframes,t);
    if(pose.opacity<.05||p.x<0||p.x>1000||p.y<0||p.y>1000||Math.hypot(p.x-shoulder.x,p.y-shoulder.y)>anchor.maxReach+1)throw Error('اتصال نهایی دست «'+g.hand+'» به «'+entity.name+'» در صحنه '+scene.id+' نامعتبر است؛ زمان گرفتن، محل تماس و مسیر هر دو دست را هماهنگ کن.');
   }
  }
  for(const [id,previous] of priorHands){
   const result=actorMotions.get(id)||{actorId:id};
   for(const hand of ['leftHand','rightHand'])if(!result[hand]&&previous[hand])result[hand]=[{...previous[hand].at(-1),t:0}];
   actorMotions.set(id,result);
  }
  priorHands.clear();for(const [id,m] of actorMotions)priorHands.set(id,m);
  const frame={entities,actorMotions:[...actorMotions.values()],grips};
  frames.push(frame);
  for(const e of entities){
   if(e.motion.keyframes.some(k=>k.opacity>0)){all.push(e);if(e.previousVisual)all.push(e.previousVisual);}
   const {previousVisual,stateAt,...persistent}=e;known.set(e.id,persistent);
  }
 }
 const unique=new Map(all.map(e=>[assetKey(e),e]));
 if(unique.size>24)throw Error('تعداد وضعیت‌های تصویری بیش از ظرفیت است؛ تغییرات مشابه را با همان دارایی انجام بده.');
 return {initial,frames,assets:[...unique.values()]};
}
function gripPoint(entity,g,t){
 const p=sample(entity.motion.keyframes,t),box=entity.previousVisual&&t<(entity.stateAt??0)?entity.previousVisual.position:entity.position,x=g.u*box.width*p.scale,y=g.v*box.height*p.scale,angle=p.rotation*Math.PI/180;
 return {x:p.x+x*Math.cos(angle)-y*Math.sin(angle),y:p.y+x*Math.sin(angle)+y*Math.cos(angle)};
}

function atlasLayout(entities){
 if(!entities.length)return [];
 const columns=Math.ceil(Math.sqrt(entities.length)),rows=Math.ceil(entities.length/columns);
 return entities.map((e,i)=>{
  const x=Math.floor(i%columns*SIZE/columns),y=Math.floor(Math.floor(i/columns)*SIZE/rows),r=Math.floor((i%columns+1)*SIZE/columns),b=Math.floor((Math.floor(i/columns)+1)*SIZE/rows);
  const ratio=e.position.width/e.position.height,availableW=r-x-16,availableH=b-y-16;
  const w=Math.max(3,Math.floor(Math.min(availableW,availableH*ratio))),h=Math.max(3,Math.floor(Math.min(availableH,availableW/ratio)));
  return {...e,position:{x:Math.floor(x+(r-x-w)/2),y:Math.floor(y+(b-y-h)/2),width:w,height:h}};
 });
}
function alphaBounds(canvas,box={x:0,y:0,width:canvas.width,height:canvas.height}){
 const {x,y,width,height}=box,rgba=canvas.getContext('2d').getImageData(x,y,width,height).data;
 let l=width,r=-1,t=height,b=-1,count=0;
 for(let j=0;j<height;j++)for(let i=0;i<width;i++)if(rgba[(j*width+i)*4+3]>16){l=Math.min(l,i);r=Math.max(r,i);t=Math.min(t,j);b=Math.max(b,j);count++;}
 return count?{x:x+l,y:y+t,width:r-l+1,height:b-t+1,count}:null;
}
// The transparent gutters, not fill percentage inside a declared object box,
// distinguish atlas background leakage from a naturally rectangular object.
function validateAtlasIsolation(atlas,slots){
 const w=atlas.width,h=atlas.height,allowed=new Uint8Array(w*h),pixels=atlas.getContext('2d').getImageData(0,0,w,h).data;
 for(const {position:p} of slots){
  const left=Math.max(0,Math.floor(p.x)),right=Math.min(w,Math.ceil(p.x+p.width)),top=Math.max(0,Math.floor(p.y)),bottom=Math.min(h,Math.ceil(p.y+p.height));
  for(let y=top;y<bottom;y++)allowed.fill(1,y*w+left,y*w+right);
 }
 for(let i=0;i<allowed.length;i++)if(!allowed[i]&&pixels[i*4+3]>0)throw Error('اطلس در فاصله شفاف بیرون کادر اشیاء پیکسل ناخواسته دارد؛ فقط داخل کادر هر دارایی رسم کن.');
 return true;
}
function cutSprite(atlas,slot){
 const p=slot.position,b=alphaBounds(atlas,p);
 if(!b||b.count<12||b.width<3||b.height<3)throw Error('شیء متغیر در لایه رسم نشده: '+slot.name);
 // Preserve the model-authored box including transparent insets. Cropping
 // the silhouette and stretching it changes normalized grip coordinates.
 const c=surface(p.width,p.height);c.getContext('2d').drawImage(atlas,p.x,p.y,p.width,p.height,0,0,p.width,p.height);return c;
}
function assetKey(e){return JSON.stringify([e.id,e.name,e.visualState||'',e.visualDescription,e.kind,e.bodyColor||'',e.accentColor||'',e.character||null,e.spatial?.orientation||'',e.position?.width,e.position?.height]);}
function prepareHuman(spec){
 const c=surface(),ctx=c.getContext('2d');ctx.scale(2,2);
 const actor={...spec.actor,x:250,y:440,scale:1.65,phase:spec.actor.pose==='run'||spec.actor.pose==='walk'?Math.PI/3:0,actionStarted:0};
 const time=actor.pose==='jump'?.3:0;
 root.NavaStageHumanRenderer(ctx,actor,time,false);
 const b=alphaBounds(c);if(!b)throw Error('رندر ثابت شخصیت خالی است: '+spec.id);
 const box={...spec.box},fit=Math.min(box.width/b.width,box.height/b.height),w=b.width*fit,h=b.height*fit;
 const x=box.x+(box.width-w)/2-b.x*fit,y=box.y+box.height-h-b.y*fit;
 return {id:spec.id,depth:spec.depth||'middle',actor,time,canvas:c,bounds:b,fit,x,y,box};
}
function drawHuman(ctx,rig,motion,t,drift=0){
 const left=sample(motion?.leftHand,t),right=sample(motion?.rightHand,t);
 if(!left&&!right){const b=rig.bounds;ctx.drawImage(rig.canvas,b.x,b.y,b.width,b.height,rig.x+b.x*rig.fit+drift,rig.y+b.y*rig.fit,b.width*rig.fit,b.height*rig.fit);return;}
 const inverse=p=>p&&({x:(p.x-rig.x)/(rig.fit*2),y:(p.y-rig.y)/(rig.fit*2)}),rest=rigAnchors(rig).restHands;
 ctx.save();ctx.translate(rig.x,rig.y);ctx.scale(rig.fit*2,rig.fit*2);
 root.NavaStageHumanRenderer(ctx,{...rig.actor,armTargets:{left:inverse(left||rest.leftHand),right:inverse(right||rest.rightHand)}},rig.time,false);
 ctx.restore();
}
/* A wrist endpoint alone reads as a dot, not a hand. Draw a compact
 * palm and curled fingers over the held prop, using the same normalized
 * contact point and object transform as the arm/asset constraint solver. */
function gripHandPose(entity,g,t,shoulder){
 const point=gripPoint(entity,g,t),motion=sample(entity.motion.keyframes,t),angle=motion.rotation*Math.PI/180;
 let nx=Number(g.u)||0,ny=Number(g.v)||0;
 if(Math.abs(nx)+Math.abs(ny)<.08&&shoulder){
  const dx=shoulder.x-point.x,dy=shoulder.y-point.y;
  nx=dx*Math.cos(angle)+dy*Math.sin(angle);
  ny=-dx*Math.sin(angle)+dy*Math.cos(angle);
 }
 if(Math.abs(nx)>=Math.abs(ny)){nx=Math.sign(nx)||1;ny=0;}else{ny=Math.sign(ny)||1;nx=0;}
 const c=Math.cos(angle),s=Math.sin(angle),normal={x:nx*c-ny*s,y:nx*s+ny*c},tangent={x:-normal.y,y:normal.x};
 const size=clamp(Math.min(entity.position.width,entity.position.height)*motion.scale*.16,5,12);
 return {contact:point,normal,tangent,palm:{x:point.x+normal.x*size*1.05,y:point.y+normal.y*size*1.05},size,angle:Math.atan2(normal.y,normal.x),rotation:motion.rotation};
}
function drawGripHand(ctx,entity,g,t,rig){
 const shoulder=rigAnchors(rig)[g.hand==='leftHand'?'leftShoulder':'rightShoulder'];
 const pose=gripHandPose(entity,g,t,shoulder),{contact,normal,tangent,palm,size}=pose;
 const skin=rig.actor.skinColor||rig.actor.skin||'#e8b99a';
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 // Three curled fingers cross the prop boundary; their strokes sit above
 // the prop while the forearm and wrist remain behind it.
 for(let i=-1;i<=1;i++){
  const offset=i*size*.62;
  const start={x:palm.x+tangent.x*offset*.62,y:palm.y+tangent.y*offset*.62};
  const control={x:contact.x+normal.x*size*.34+tangent.x*offset*.82,y:contact.y+normal.y*size*.34+tangent.y*offset*.82};
  const end={x:contact.x-normal.x*size*.16+tangent.x*offset*.68,y:contact.y-normal.y*size*.16+tangent.y*offset*.68};
  ctx.strokeStyle='rgba(55,38,29,.48)';ctx.lineWidth=Math.max(2,size*.58);
  ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.quadraticCurveTo(control.x,control.y,end.x,end.y);ctx.stroke();
  ctx.strokeStyle=skin;ctx.lineWidth=Math.max(1.6,size*.43);
  ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.quadraticCurveTo(control.x,control.y,end.x,end.y);ctx.stroke();
 }
 // Thumb closes from the side of the palm toward the contact point.
 const thumbStart={x:palm.x+tangent.x*size*.82,y:palm.y+tangent.y*size*.82};
 const thumbEnd={x:contact.x+normal.x*size*.1+tangent.x*size*1.12,y:contact.y+normal.y*size*.1+tangent.y*size*1.12};
 ctx.strokeStyle='rgba(55,38,29,.48)';ctx.lineWidth=Math.max(2,size*.62);
 ctx.beginPath();ctx.moveTo(thumbStart.x,thumbStart.y);ctx.quadraticCurveTo(contact.x+normal.x*size*.75+tangent.x*size*1.15,contact.y+normal.y*size*.75+tangent.y*size*1.15,thumbEnd.x,thumbEnd.y);ctx.stroke();
 ctx.strokeStyle=skin;ctx.lineWidth=Math.max(1.6,size*.46);
 ctx.beginPath();ctx.moveTo(thumbStart.x,thumbStart.y);ctx.quadraticCurveTo(contact.x+normal.x*size*.75+tangent.x*size*1.15,contact.y+normal.y*size*.75+tangent.y*size*1.15,thumbEnd.x,thumbEnd.y);ctx.stroke();
 ctx.translate(palm.x,palm.y);ctx.rotate(pose.angle);
 ctx.fillStyle='rgba(55,38,29,.42)';ctx.beginPath();ctx.ellipse(0,0,size*1.05,size*.78,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle=skin;ctx.beginPath();ctx.ellipse(0,0,size*.91,size*.67,0,0,Math.PI*2);ctx.fill();
 ctx.restore();
}
function drawFrame(ctx,base,frame,t,drift=0){
 ctx.save();ctx.setTransform(ctx.canvas.width/SIZE,0,0,ctx.canvas.height/SIZE,0,0);
 ctx.clearRect(0,0,SIZE,SIZE);ctx.drawImage(base.environment,0,0,SIZE,SIZE);
 const actors=base.humans||[],motionById=new Map((frame?.actorMotions||[]).map(m=>[m.actorId,{...m}]));
 const props=frame?.props??base.props??[];
 // Exact held-object contact uses the sampled object transformation.
 for(const g of frame?.grips||[]){
  if(t<(g.start??0)||t>(g.end??1))continue;
  const prop=props.find(p=>p.entity.id===g.assetId);
  if(!prop)continue;
  const m=motionById.get(g.actorId)||{actorId:g.actorId};
  m[g.hand]=[{t:0,...gripPoint(prop.entity,g,t)}];motionById.set(g.actorId,m);
 }
 const propIndex=new Map(props.map(p=>[p.entity.id,p.entity]));
 const depth=(e,seen=new Set())=>{
  const own=({background:0,back:1,middle:2,front:3}[e.depth]??2);
  if(seen.has(e.id))return own;
  seen.add(e.id);const parent=propIndex.get(e.supportId);
  return parent?Math.max(own,depth(parent,seen)):own;
 };
 const ordered=[...props].sort((a,b)=>depth(a.entity)-depth(b.entity)||a.entity.position.y+a.entity.position.height-b.entity.position.y-b.entity.position.height);
 const sorted=[],visiting=new Set(),done=new Set(),propById=new Map(ordered.map(p=>[p.entity.id,p]));
 const visit=p=>{
  if(done.has(p.entity.id)||visiting.has(p.entity.id))return;
  visiting.add(p.entity.id);
  const support=propById.get(p.entity.supportId);
  if(support)visit(support);
  visiting.delete(p.entity.id);done.add(p.entity.id);sorted.push(p);
 };
 ordered.forEach(visit);
 const drawProp=prop=>{
  const p=sample(prop.entity.motion.keyframes,t),box=prop.entity.previousVisual&&t<(prop.entity.stateAt??0)?prop.entity.previousVisual.position:prop.entity.position;
  const image=prop.previousImage&&t<(prop.entity.stateAt??0)?prop.previousImage:prop.image;
  if(!p||p.opacity<=0||!image)return;
  const w=box.width*p.scale,h=box.height*p.scale;
  ctx.save();ctx.globalAlpha=p.opacity;ctx.translate(p.x,p.y);ctx.rotate(p.rotation*Math.PI/180);
  // The complete atlas slot preserves the same normalized box used by grips.
  const fit=base.props?null:Math.min(w/image.width,h/image.height),dw=fit===null?w:image.width*fit,dh=fit===null?h:image.height*fit;
  ctx.drawImage(image,-dw/2,-dh/2,dw,dh);ctx.restore();
  // Draw only the grasping hand in front of its held object; never redraw
  // the actor or alter the approved base composition.
  for(const grip of frame?.grips||[])if(grip.assetId===prop.entity.id&&t>=(grip.start??0)&&t<=(grip.end??1)){
   const rig=actors.find(item=>item.id===grip.actorId);if(rig)drawGripHand(ctx,prop.entity,grip,t,rig);
  }
 };
 // NAVI's declared depth governs both actors and props. Within one layer,
 // actors precede props so a held object can cover its contact point.
 for(let layer=0;layer<=3;layer++){
  if(layer===2&&base.foreground)ctx.drawImage(base.foreground,drift,0,SIZE,SIZE);
  for(const rig of actors)if(depth(rig)===layer)drawHuman(ctx,rig,motionById.get(rig.id),t,drift);
  for(const prop of sorted)if(depth(prop.entity)===layer)drawProp(prop);
 }
 ctx.restore();
}
function timeInfo(time,count){
 const seconds=clamp(Number(time)||0,0,count*SECONDS),index=count?Math.min(count-1,Math.floor(seconds/SECONDS)):0;
 return {index,progress:count?clamp((seconds-index*SECONDS)/SECONDS,0,1):0,seconds,total:count*SECONDS};
}
const api=Object.freeze({validateProcess,processRepairGuidance,repairMissingFinalOutputEnds,bindProcessBase,validateProcessSequence,explicitOutline,validateDelta,validateSequence,rigAnchors,gripPoint,gripHandPose,drawGripHand,track,sample,atlasLayout,validateAtlasIsolation,cutSprite,assetKey,prepareHuman,drawFrame,timeInfo,SECONDS});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.NavaStoryboardMotion=api;
})(typeof window!=='undefined'?window:globalThis);
