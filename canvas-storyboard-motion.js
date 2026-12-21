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
function processInventoryDiagnostics(story){
 const required=Array.isArray(story?.requiredAssets)?story.requiredAssets:[];
 const inputs=Array.isArray(story?.process?.inputs)?story.process.inputs:[];
 const assetNames=required.map(a=>processKey(a?.name)),inputNames=inputs.map(a=>processKey(a?.name));
 const count=list=>{const seen=new Set(),duplicates=[];for(const key of list){if(!key)continue;if(seen.has(key)&&!duplicates.includes(key))duplicates.push(key);seen.add(key);}return duplicates;};
 const inputSet=new Set(inputNames.filter(Boolean)),assetSet=new Set(assetNames.filter(Boolean));
 const actors=Array.isArray(story?.process?.actors)?story.process.actors:[];
 const actorKeys=new Set(actors.map(processKey).filter(Boolean));
 const allowedSupport=new Set([...inputSet,...actorKeys]);
 const invalidSupports=inputs.filter(a=>a?.support!==null&&a?.support!==undefined&&(!allowedSupport.has(processKey(a.support))||processKey(a.support)===processKey(a.name))).map(a=>({name:String(a?.name??'(بی‌نام)'),support:String(a?.support??'null')}));
 return {
  requiredNames:required.map(a=>String(a?.name??'')).filter(Boolean),
  inputNames:inputs.map(a=>String(a?.name??'')).filter(Boolean),
  actorNames:actors.map(String),
  actorsInRequired:required.filter(a=>actorKeys.has(processKey(a?.name))).map(a=>String(a?.name??'(بی‌نام)')),
  actorsInInputs:inputs.filter(a=>actorKeys.has(processKey(a?.name))).map(a=>String(a?.name??'(بی‌نام)')),
  requiredWithoutInput:required.filter(a=>!processKey(a?.name)||!inputSet.has(processKey(a?.name))).map(a=>String(a?.name??'(نام خالی)')),
  inputWithoutRequired:inputs.filter(a=>!processKey(a?.name)||!assetSet.has(processKey(a?.name))).map(a=>String(a?.name??'(نام خالی)')),
  duplicateRequired:count(assetNames),
  duplicateInputs:count(inputNames),
  invalidSupports,
  malformedRequired:required.map((a,i)=>({index:i+1,name:a?.name??null})).filter(a=>!nonempty(a.name))
 };
}
function processRepairGuidance(story,error){
 const p=story?.process||{},allowed=[...(p.actors||[]),...(p.inputs||[]).map(a=>a.name)].filter(nonempty),message=String(error||'');
 const fixedMatch=message.match(/جزء ثابت به عنوان متحرک معرفی شده:\s*(.+)$/);
 const fixedName=fixedMatch?.[1]?.trim(),fixedInput=(p.inputs||[]).find(a=>fixedName&&processKey(a.name)===processKey(fixedName));
 const fixedRepair=fixedInput?[
  'FIXED_ENVIRONMENT_REPAIR: خطا مربوط به تناقض یک جزء ثابت است، نه کمبود دارایی.',
  'جزء ثابت متناقض: '+fixedInput.name+'؛ وضعیت آغازین: '+fixedInput.state+'؛ تکیه‌گاه آغازین: '+String(fixedInput.support??'null'),
  'fixed فقط به معنی ثابت بودن مکانی است: مختصات، اندازه، چرخش، میزان دیده‌شدن و تکیه‌گاه این جزء نباید تغییر کند؛ اما وضعیت دیداری یا محتویات آن می‌تواند تغییر کند. اگر وضعیتش واقعاً عوض می‌شود، آن را در changes نگه دار و در end وضعیت واقعی جدید را ثبت کن؛ آن را به وضعیت اولیه برنگردان.',
  'اگر کنش واقعاً خاک، گیاه، آب، محصول یا محتویات داخل یک محیط ثابت را تغییر می‌دهد، فقط همان ماده/محتوا را به‌عنوان موجودیت مستقل و واقعی مدل کن، نه خود محیط را. باغچه/زمین/میز/دیوار/اجاق/ماهیتابه را فقط وقتی movable بدان که واقعاً جابه‌جا شود. هیچ جزء تازه‌ای را صرفاً برای دور زدن اعتبارسنجی اختراع نکن.'
 ].join('\n'):'';
 const missingEndMatch=message.match(/وضعیت پایان جزء تغییریافته مشخص نیست:\s*(.+)$/);
 const missingEndName=missingEndMatch?.[1]?.trim();
 const missingEndKey=missingEndName?processKey(missingEndName):'';
 const missingEndStages=missingEndKey?(p.steps||[]).map((step,index)=>({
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
 ].join('\n'):'';
 const creationMatch=message.match(/پیدایش\s+(.+?)\s+در مرحله خودش ثبت نشده است/);
 const creationName=creationMatch?.[1]?.trim();
 const creation=(p.created||[]).find(a=>creationName&&processKey(a.name)===processKey(creationName));
 const creationIndex=creation?(story?.scenes||[]).findIndex(s=>s.id===creation.scene):-1;
 const creationStep=creationIndex>=0?(p.steps||[])[creationIndex]:null;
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
 ].join('\n'):'';
 const inventory=processInventoryDiagnostics(story);
 const inventoryRepair=(inventory.requiredWithoutInput.length||inventory.inputWithoutRequired.length||inventory.duplicateRequired.length||inventory.duplicateInputs.length||inventory.actorsInRequired.length||inventory.actorsInInputs.length||inventory.invalidSupports.length||inventory.malformedRequired.length)?[
  'INITIAL_INVENTORY_REPAIR: این خطا دقیقاً از نابرابری موجودی پایه و ورودی‌های فرایند است. requiredAssets باید فقط و دقیقاً همه اشیای فیزیکی حاضر در قاب آغازین را داشته باشد؛ process.inputs نیز باید دقیقاً همان اشیاء را با وضعیت اولیه، mobility و support ثبت کند. بازیگران فقط در process.actors هستند و هرگز قلم requiredAssets یا inputs نیستند. محصولات تازه فقط در process.created هستند و هرگز در موجودی آغازین نیستند.',
  'requiredAssets بدون ورودی متناظر (هر مورد را بررسی کن): '+JSON.stringify(inventory.requiredWithoutInput),
  'process.inputs بدون قلم موجودی متناظر (هر مورد را بررسی کن): '+JSON.stringify(inventory.inputWithoutRequired),
  'نام‌های تکراری requiredAssets: '+JSON.stringify(inventory.duplicateRequired)+'؛ نام‌های تکراری inputs: '+JSON.stringify(inventory.duplicateInputs),
  'بازیگرانی که اشتباهاً در requiredAssets آمده‌اند: '+JSON.stringify(inventory.actorsInRequired)+'؛ بازیگرانی که اشتباهاً در inputs آمده‌اند: '+JSON.stringify(inventory.actorsInInputs),
  'تکیه‌گاه‌های نامعتبر یا خودارجاع در inputs (مقدار support باید نام دقیق یک input یا actor باشد، نه «دست آشپز» و نه جزء بدنی): '+JSON.stringify(inventory.invalidSupports),
  'اقلام requiredAssets با فیلد ناقص name/kind/reason: '+JSON.stringify(inventory.malformedRequired),
  'requiredAssets فعلی: '+JSON.stringify(story?.requiredAssets||[]),
  'process.inputs فعلی: '+JSON.stringify(p.inputs||[]),
  'قاعده اصلاح: requiredAssets دقیقاً و فقط مجموعه اشیای مستقل فیزیکیِ موجود در process.inputs است؛ fixed بودن دلیل حذف نیست، پس سطح کار یا تکیه‌گاه ثابتِ واقعاً لازم باید در هر دو فهرست باشد. actors فقط در process.actors قرار می‌گیرند و هرگز در requiredAssets یا inputs نیستند. دیوار، فرش، چراغ سقف و تزئینات پس‌زمینه را اگر صرفاً دکورند از هر دو فهرست حذف کن و فقط در continuity توصیف کن؛ اگر واقعاً تکیه‌گاه/جزء ضروری کنش‌اند، به‌عنوان input و requiredAsset هر دو ثبت کن. support فقط null یا نام دقیق یک input/actor است: ابزار در دست بازیگر support=نام بازیگر؛ ابزار روی میز support=نام سطح کاری؛ «دست آشپز» یا هر عضو بدن نام مستقل معتبر نیست. اگر موردی محصولی است که بعداً ساخته می‌شود، فقط در created/outputs باشد، نه موجودی آغازین. نام‌ها را در تمام بخش‌ها دقیقاً یکسان نگه دار؛ چیزی را صرفاً برای برابر کردن تعدادها اختراع یا حذف نکن. پس از اصلاح، مجموعه نام‌های canonical requiredAssets و inputs باید دقیقاً برابر و بدون تکرار باشد.',
  'تمام صحنه‌ها، شناسه و ترتیب مراحل، کنش‌ها، بازیگران، مواد اولیه، ابزار و سطوح ضروری، وضعیت‌های درست، created، steps، outputs و سایر بخش‌های معتبر را حفظ کن. فقط موجودی و ارجاعات ضروری وابسته را اصلاح کن.'
 ].join('\\n'):'';
 return ['PROCESS_ANALYSIS_REPAIR: فقط خطای مشخص‌شده را در تحلیل فرایند اصلاح کن؛ نقشه داستانی، صحنه‌ها، هویت موجودیت‌ها و بخش‌های درست را حفظ کن.',inventoryRepair,'خطای اعتبارسنجی دقیق: '+message.slice(0,700),missingEndRepair,creationRepair,fixedRepair,'نام‌های مجاز و دقیق برای فیلد support (فقط همین نام‌ها): '+JSON.stringify(allowed),'هر support غیر null باید دقیقاً نام یک input یا actor باشد؛ هیچ نام دیگری مجاز نیست. برای چاقو/ابزاری که در دست بازیگر است support را نام actor بگذار (مثلاً «آشپز»)، نه «دست آشپز»؛ اگر روی سطح کار است نام همان سطح کاری را بگذار؛ در غیر این صورت null. null وقتی مجاز است که تکیه‌گاه فیزیکی مستقلی وجود نداشته باشد.','نام هر input باید دقیقاً با یک requiredAssets برابر باشد؛ همه ارجاعات support در inputs، steps.end و outputs باید به همین نام‌های مجاز اشاره کنند. سایر بخش‌های درست تحلیل، ترتیب مراحل و هویت موجودیت‌ها را حفظ کن.','تحلیل قبلی برای اصلاح: '+JSON.stringify({requiredAssets:story?.requiredAssets,process:p})].filter(Boolean).join('\\n');
}
function repairMissingFinalOutputEnds(story){
 // Deliberately non-mutating: a missing end state is semantic data, not a
 // formatting defect. NAVI must explicitly repair it; outputs are never copied.
 return [];
}
function validateProcess(story){
 const p=story?.process;
 const fail=m=>{throw Error('تحلیل فرایند: '+m);};
 const key=processKey, own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 if(!p||!Array.isArray(p.actors)||!Array.isArray(p.inputs)||!Array.isArray(p.created)||!Array.isArray(p.steps)||!Array.isArray(p.outputs)||!p.outputs.length)fail('ساختار process باید actors، inputs، created، steps و outputs را به‌صورت آرایه داشته باشد.');
 if(!Array.isArray(story.scenes)||story.scenes.length<2||story.scenes.length>4)fail('نقشه داستانی باید ۲ تا ۴ صحنه داشته باشد.');
 const sceneIds=story.scenes.map(s=>s?.id);
 if(sceneIds.some(id=>!nonempty(id))||new Set(sceneIds).size!==sceneIds.length)fail('شناسه صحنه‌ها باید غیرخالی و یکتا باشند.');
 if(p.steps.length!==sceneIds.length||p.steps.some((step,i)=>!step||step.id!==sceneIds[i]))fail('تطابق scenes و process.steps برقرار نیست؛ تعداد، شناسه و ترتیب باید دقیقاً یکسان باشد.');
 if(!Array.isArray(story.requiredAssets))fail('requiredAssets باید آرایه موجودی فیزیکی اولیه باشد.');
 const actors=new Map(),inputs=new Map(),created=new Map(),allNames=new Map();
 const register=(map,name,item,label,trackGlobal=true)=>{
  const k=key(name);
  if(!k||map.has(k)||(trackGlobal&&allNames.has(k)))fail('نام '+label+' خالی، تکراری یا هم‌نام با گروه دیگر است: '+String(name));
  map.set(k,item);if(trackGlobal)allNames.set(k,{name:String(name),group:label});return k;
 };
 for(const name of p.actors){
  if(!nonempty(name))fail('نام بازیگر ناقص است؛ actors فقط نام انسان یا حیوان را می‌پذیرد.');
  register(actors,name,{name},'بازیگر');
 }
 const required=story.requiredAssets,requiredMap=new Map();
 for(let i=0;i<required.length;i++){
  const asset=required[i];
  if(!asset||!nonempty(asset.name)||!nonempty(asset.kind)||!nonempty(asset.reason))fail('هر requiredAsset باید name، kind و reason غیرخالی داشته باشد؛ قلم شماره '+(i+1)+'.');
  register(requiredMap,asset.name,asset,'موجودی پایه',false);
 }
 for(let i=0;i<p.inputs.length;i++){
  const item=p.inputs[i];
  if(!item||!nonempty(item.name)||!nonempty(item.state)||!['fixed','movable'].includes(item.mobility)||!own(item,'support')||!(item.support===null||nonempty(item.support)))fail('هر input باید name، state، mobility و support صریح (نام یا null) داشته باشد؛ قلم شماره '+(i+1)+'.');
  register(inputs,item.name,item,'ورودی فیزیکی');
 }
 const requiredKeys=[...requiredMap.keys()],inputKeys=[...inputs.keys()];
 const missingInputs=requiredKeys.filter(k=>!inputs.has(k)),extraInputs=inputKeys.filter(k=>!requiredMap.has(k));
 if(requiredKeys.length!==inputKeys.length||missingInputs.length||extraInputs.length)fail('requiredAssets باید دقیقاً موجودی فیزیکی اولیه و یک‌به‌یک متناظر با process.inputs باشد؛ بدون input: '+missingInputs.map(k=>requiredMap.get(k).name).join('، ')+'؛ input بدون requiredAsset: '+extraInputs.map(k=>inputs.get(k).name).join('، ')+'.');
 const forbiddenSupport=/^(?:دست|انگشت|بازو|مچ|کفدست|پا|زانو|آرنج|hand|finger|arm|wrist|palm|foot|leg)(?:آشپز|بازیگر|شخصیت)?$/i;
 const supportKey=(value,owner)=>{
  if(value===null)return null;
  if(!nonempty(value))fail('support باید نام دقیق یک actor/input یا null باشد: '+owner);
  const k=key(value);
  if(forbiddenSupport.test(k)||/(دست|انگشت|بازو|مچ|hand|finger|arm|wrist)/i.test(String(value)))fail('عضو بدن نمی‌تواند support مستقل باشد؛ رابطه واقعی را با نام actor یا input ثبت کن: '+owner+' ← '+value);
  if(!actors.has(k)&&!inputs.has(k))fail('support به actor یا input معتبر ارجاع نمی‌دهد: '+owner+' ← '+value);
  if(k===key(owner))fail('یک جزء نمی‌تواند تکیه‌گاه خودش باشد: '+owner);
  return k;
 };
 const supportEdges=new Map();
 for(const item of p.inputs){
  const k=key(item.name),parent=supportKey(item.support,item.name);
  if(parent&&inputs.has(parent))supportEdges.set(k,parent);
 }
 const visiting=new Set(),visited=new Set();
 const visit=k=>{
  if(visiting.has(k))fail('چرخه در زنجیره تکیه‌گاه‌ها وجود دارد: '+inputs.get(k).name);
  if(visited.has(k))return;
  visiting.add(k);const parent=supportEdges.get(k);if(parent)visit(parent);visiting.delete(k);visited.add(k);
 };
 for(const k of supportEdges.keys())visit(k);
 for(const item of p.created){
  if(!item||!nonempty(item.name)||!nonempty(item.scene)||!sceneIds.includes(item.scene))fail('هر created باید name و شناسه صحنه پیدایش معتبر داشته باشد.');
  register(created,item.name,item,'محصول ایجادشده');
 }
 const createdAt=new Map([...created].map(([k,item])=>[k,sceneIds.indexOf(item.scene)]));
 const knownAt=(name,index,allowCreatedNow=false)=>{
  const k=key(name);
  return actors.has(k)||inputs.has(k)||(created.has(k)&&(createdAt.get(k)<index||(allowCreatedNow&&createdAt.get(k)===index)));
 };
 const checkEndSupport=(entry,owner)=>{
  if(!own(entry,'support'))fail('support در end/outputs باید صریح باشد (نام یا null): '+owner);
  return supportKey(entry.support,owner);
 };
 const outputNames=new Set();
 for(let i=0;i<p.steps.length;i++){
  const step=p.steps[i],scene=story.scenes[i];
  for(const field of ['uses','changes','end'])if(!Array.isArray(step[field]))fail('مرحله '+step.id+' آرایه '+field+' را ندارد.');
  if(!step.uses.length)fail('uses مرحله '+step.id+' خالی است؛ بازیگر و اشیای واقعاً استفاده‌شده را ثبت کن.');
  const uses=new Set();
  for(const name of step.uses){
   const k=key(name);
   if(!nonempty(name)||uses.has(k)||!knownAt(name,i,false))fail('uses مرحله '+step.id+' نام ناشناخته، تکراری یا هنوز ایجادنشده دارد: '+String(name));
   uses.add(k);
  }
  const changes=new Set();
  for(const name of step.changes){
   const k=key(name);
   if(!nonempty(name)||changes.has(k)||!knownAt(name,i,true))fail('changes مرحله '+step.id+' نام ناشناخته، تکراری یا زودهنگام دارد: '+String(name));
   if(!uses.has(k)&&!(created.has(k)&&createdAt.get(k)===i))fail('هر جزء تغییرکرده باید در uses همان مرحله باشد؛ مرحله '+step.id+': '+name);
   changes.add(k);
  }
  const ends=new Map();
  for(const entry of step.end){
   if(!entry||!nonempty(entry.name)||!nonempty(entry.state)||typeof entry.visible!=='boolean'||!knownAt(entry.name,i,true))fail('رکورد end مرحله '+step.id+' باید نام/وضعیت/visible معتبر و ارجاع شناخته‌شده داشته باشد.');
   const k=key(entry.name);
   if(ends.has(k)||actors.has(k))fail('end مرحله '+step.id+' نام تکراری دارد یا برای actor ثبت شده است: '+entry.name);
   if(!changes.has(k))fail('end فقط برای جزء واقعاً تغییرکرده همان مرحله مجاز است: '+entry.name);
   checkEndSupport(entry,entry.name);ends.set(k,entry);
  }
  for(const k of changes){
   if(actors.has(k))continue;
   if(!ends.has(k))fail('وضعیت پایان جزء تغییرکرده در همان مرحله ثبت نشده است: '+allNames.get(k).name);
  }
  for(const [k,item] of created){
   if(createdAt.get(k)===i){
    if(!changes.has(k)||!ends.has(k))fail('پیدایش '+item.name+' باید در changes و end همان صحنه ثبت شود.');
   }
  }
  // Fixed describes a locked physical relationship, not an arbitrary support.
  for(const item of p.inputs)if(item.mobility==='fixed'){
   const entry=ends.get(key(item.name));
   if(entry&&(entry.support!==item.support||entry.visible!==true))fail('تکیه‌گاه/دیدپذیری جزء fixed نباید در مرحله تغییر کند: '+item.name);
  }
  if(scene.id!==step.id)fail('شناسه صحنه و مرحله در جایگاه '+(i+1)+' یکسان نیست.');
 }
 const finalStep=p.steps.at(-1),finalEnds=new Map(finalStep.end.map(e=>[key(e.name),e]));
 for(const output of p.outputs){
  if(!output||!nonempty(output.name)||!nonempty(output.state)||output.visible!==true)fail('هر output باید نام، وضعیت و visible:true صریح داشته باشد.');
  const k=key(output.name);
  if(outputNames.has(k))fail('نام output تکراری است: '+output.name);
  outputNames.add(k);
  if(!knownAt(output.name,sceneIds.length-1,true)||actors.has(k))fail('output باید یک جزء فیزیکی موجود یا محصول ایجادشده باشد، نه actor: '+output.name);
  const support=supportKey(output.support,output.name),final=finalEnds.get(k);
  if(!final||final.visible!==true||final.state!==output.state||final.support!==output.support)fail('output باید دقیقاً با end همان نام در آخرین مرحله از نظر state، visible و support منطبق باشد: '+output.name);
  if(support!==null&&!actors.has(support)&&!inputs.has(support))fail('تکیه‌گاه output معتبر نیست: '+output.name);
 }
 return p;
}
function bindProcessBase(story,plan,sprites){
 const p=validateProcess(story),map=new Map(),spriteIds=new Set(sprites.map(e=>e.id));
 for(const name of [...p.actors,...p.inputs.map(a=>a.name)]){
  const found=plan.entities.filter(e=>processKey(e.name)===processKey(name));
  if(found.length!==1)throw Error('جزء تحلیل‌شده در نقشه پایه دقیقاً یک‌بار لازم است: '+name);
  const entity=found[0];
  if(p.actors.some(actor=>processKey(actor)===processKey(name))){
   const kind=String(entity.kind||'').toLowerCase();
   if(!['person','human','animal'].includes(kind))throw Error('actors فقط باید به موجودیت انسان/حیوان در نقشه پایه متصل شود: '+name+' / '+kind);
  }else if(['person','human','animal'].includes(String(entity.kind||'').toLowerCase())){
   throw Error('موجودیت انسان/حیوان باید در actors باشد، نه در inputs: '+name);
  }
  map.set(processKey(name),entity);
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
 if(!raw||!Array.isArray(raw.scenes)||raw.scenes.length!==sceneIds.length)throw Error('نقشه حرکت باید همه صحنه‌ها را یک‌جا داشته باشد؛ نقشه صحنه‌ها کامل نیست.');
 if(raw.schema!=='nava.visual.storyboard-motion.v1')throw Error('ساختار نقشه حرکت معتبر نیست.');
 const anchors=new Map((rigs||[]).map(r=>[r.actorId,r])),baseIds=new Set((basePlan.entities||[]).map(e=>e.id));
 const initial=sprites.map(e=>initialAsset(e)),known=new Map(initial.map(e=>[e.id,e])),all=[...initial];
 const newcomers=Array.isArray(raw.newAssets)?raw.newAssets:[];
 if(newcomers.length>6)throw Error('موجودی جدید بیش از ظرفیت نقشه است.');
 for(const e of newcomers){
  if(!e||typeof e.id!=='string'||!e.id.trim()||known.has(e.id)||baseIds.has(e.id)||typeof e.name!=='string'||!e.name.trim()||typeof e.visualDescription!=='string'||!e.visualDescription.trim()||!validAssetBox(e.position)||!['object','effect'].includes(e.kind)||!['back','middle','front'].includes(e.depth)||[...basePlan.entities,...known.values()].some(f=>sameFixedEntity(e,f)))throw Error('دارایی تازه نامعتبر یا تکراری است.');
  known.set(e.id,initialAsset(e,0));
 }
 const frames=[],priorHands=new Map();
 for(let index=0;index<sceneIds.length;index++){
  const scene=raw.scenes[index];
  if(!scene||scene.id!==sceneIds[index])throw Error('شناسه یا ترتیب صحنه حرکت معتبر نیست.');
  const changes=Array.isArray(scene.assetMotions)?scene.assetMotions:[],motions=Array.isArray(scene.actorMotions)?scene.actorMotions:[],grips=Array.isArray(scene.grips)?scene.grips:[];
  if(changes.length>known.size||motions.length>anchors.size||grips.length>anchors.size*2)throw Error('تعداد تغییرات یا مسیرهای حرکت نامعتبر است.');
  const touched=new Set();
  for(const delta of changes){
   const old=known.get(delta?.id);
   if(!old||touched.has(delta.id))throw Error('شناسه دارایی متحرک نامعتبر یا تکراری است: '+delta?.id);
   touched.add(delta.id);
   const previous=old.motion.keyframes.at(-1),keys=track(delta.keyframes,{...previous},{x:[0,1000],y:[0,1000],opacity:[0,1],scale:[.25,2],rotation:[-180,180]});
   if(keys[0].t>0)keys.unshift({...previous,t:0});else keys[0]={...previous,t:0};
   const state=typeof delta.visualState==='string'&&delta.visualState.trim()?delta.visualState:old.visualState;
   const changed=state!==old.visualState&&typeof delta.visualDescription==='string'&&!!delta.visualDescription.trim();
   if(state!==old.visualState&&!changed)throw Error('تغییر وضعیت دیداری بدون توصیف معتبر است: '+old.name);
   if(changed&&delta.stateAt!==undefined&&!finite(delta.stateAt,0,1))throw Error('زمان تغییر ظاهر نامعتبر است: '+old.name);
   const next={...old,...(changed?{previousVisual:old,stateAt:finite(delta.stateAt,0,1)?delta.stateAt:.5}:{}),visualState:changed?state:old.visualState,visualDescription:changed?delta.visualDescription:old.visualDescription,depth:['back','middle','front'].includes(delta.depth)?delta.depth:old.depth,motion:{keyframes:keys}};
   known.set(old.id,next);
  }
  const entities=[...known.values()].map(e=>touched.has(e.id)?e:{...e,motion:{keyframes:[{...e.motion.keyframes.at(-1),t:0}]}});
  const byId=new Map(entities.map(e=>[e.id,e])),actorMotions=new Map(),claimed=new Set();
  for(const motion of motions){
   const rig=anchors.get(motion?.actorId);
   if(!rig||actorMotions.has(motion.actorId))throw Error('شناسه حرکت شخصیت نامعتبر یا تکراری است.');
   const result={actorId:motion.actorId};
   for(const hand of ['leftHand','rightHand']){
    if(motion[hand]==null)continue;
    const points=motion[hand],rest=rig.restHands?.[hand]||{x:0,y:0};
    if(!Array.isArray(points)||!points.length||points.length>8||points.some(p=>!finite(p?.x,0,1000)||!finite(p?.y,0,1000)))throw Error('مسیر دست باید ۱ تا ۸ نقطه زمانی معتبر در محدوده تصویر داشته باشد.');
    result[hand]=track(points,rest,{x:[0,1000],y:[0,1000]});
   }
   actorMotions.set(motion.actorId,result);
  }
  for(const [actorId,previous] of priorHands){
   const current=actorMotions.get(actorId)||{actorId};
   for(const hand of ['leftHand','rightHand'])if(!current[hand]&&previous[hand]?.length)current[hand]=[{...previous[hand].at(-1),t:0}];
   actorMotions.set(actorId,current);
  }
  for(const grip of grips){
   const rig=anchors.get(grip?.actorId),entity=byId.get(grip?.assetId),hand=grip?.hand,key=grip?.actorId+'|'+hand;
   const start=grip?.start??0,end=grip?.end??1;
   if(!rig||!entity||!['leftHand','rightHand'].includes(hand)||claimed.has(key)||!finite(grip.u,-.5,.5)||!finite(grip.v,-.5,.5)||!finite(start,0,1)||!finite(end,0,1)||end<=start)throw Error('اتصال دست به ابزار یا بازه زمانی آن نامعتبر است.');
   claimed.add(key);
   const shoulder=rig[hand==='leftHand'?'leftShoulder':'rightShoulder'];
   for(let i=0;i<=12;i++){
    const time=start+(end-start)*i/12,point=gripPoint(entity,grip,time);
    if(!finite(point.x,0,1000)||!finite(point.y,0,1000))throw Error('نقطه تماس دست با ابزار از قاب خارج می‌شود: '+entity.name);
    if(shoulder&&Number.isFinite(rig.maxReach)&&Math.hypot(point.x-shoulder.x,point.y-shoulder.y)>rig.maxReach+24)throw Error('نقطه گرفتن '+entity.name+' خارج از برد طبیعی دست '+hand+' است؛ جای ابزار یا نقطه تماس را اصلاح کن.');
   }
  }
  const frame={entities,actorMotions:[...actorMotions.values()],grips,props:entities.map(entity=>({entity}))};
  frames.push(frame);
  for(const e of entities){if(e.motion.keyframes.some(k=>k.opacity>0)){all.push(e);if(e.previousVisual)all.push(e.previousVisual);}const {previousVisual,stateAt,...persistent}=e;known.set(e.id,persistent);}
  priorHands.clear();for(const [id,motion] of actorMotions)priorHands.set(id,motion);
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
const api=Object.freeze({validateProcess,processInventoryDiagnostics,processRepairGuidance,repairMissingFinalOutputEnds,bindProcessBase,validateProcessSequence,explicitOutline,validateDelta,validateSequence,rigAnchors,gripPoint,gripHandPose,drawGripHand,track,sample,atlasLayout,validateAtlasIsolation,cutSprite,assetKey,prepareHuman,drawFrame,timeInfo,SECONDS});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.NavaStoryboardMotion=api;
})(typeof window!=='undefined'?window:globalThis);
