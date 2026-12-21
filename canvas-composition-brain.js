/* NAVA Canvas Composition Brain
 * Deterministic structural review for NAVI scene plans. No image generation or network access.
 */
(function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function pointBounds(points){
 const valid=(points||[]).filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y));
 if(!valid.length)return null;
 return {minX:Math.min(...valid.map(p=>p.x)),minY:Math.min(...valid.map(p=>p.y)),maxX:Math.max(...valid.map(p=>p.x)),maxY:Math.max(...valid.map(p=>p.y))};
}
function union(a,b){
 if(!a)return b;if(!b)return a;
 return {minX:Math.min(a.minX,b.minX),minY:Math.min(a.minY,b.minY),maxX:Math.max(a.maxX,b.maxX),maxY:Math.max(a.maxY,b.maxY)};
}
function transformBounds(b,t){
 if(!b)return null;t=t||{};
 const sx=t.scaleX===undefined?1:t.scaleX,sy=t.scaleY===undefined?1:t.scaleY,rot=(t.rotation||0)*Math.PI/180,tx=t.x||0,ty=t.y||0;
 const corners=[[b.minX,b.minY],[b.maxX,b.minY],[b.maxX,b.maxY],[b.minX,b.maxY]].map(([x,y])=>{
  x*=sx;y*=sy;return {x:tx+x*Math.cos(rot)-y*Math.sin(rot),y:ty+x*Math.sin(rot)+y*Math.cos(rot)};
 });
 return pointBounds(corners);
}
function nodeInfo(o){
 if(!o||typeof o!=='object')return {bounds:null,leaves:0};
 if(o.type==='group'){
  let bounds=null,leaves=0;
  (o.children||[]).forEach(c=>{const x=nodeInfo(c);bounds=union(bounds,x.bounds);leaves+=x.leaves});
  return {bounds:transformBounds(bounds,o.transform),leaves};
 }
 let points=[];
 if(['polygon','volume','taperedPath'].includes(o.type))points=(o.points||[]).slice();
 else if(o.type==='path')points=(o.commands||[]).flatMap(c=>{const p=c.p||[];const a=[];for(let i=0;i+1<p.length;i+=2)a.push({x:p[i],y:p[i+1]});return a});
 else if(o.type==='rect'||o.type==='roundRect')points=[{x:o.x,y:o.y},{x:o.x+o.width,y:o.y+o.height}];
 else if(o.type==='ellipse')points=[{x:o.x-o.radiusX,y:o.y-o.radiusY},{x:o.x+o.radiusX,y:o.y+o.radiusY}];
 else if(o.type==='circle')points=[{x:o.x-o.radius,y:o.y-o.radius},{x:o.x+o.radius,y:o.y+o.radius}];
 else if(o.type==='line')points=[{x:o.x1,y:o.y1},{x:o.x2,y:o.y2}];
 else if(o.type==='text'){const w=Math.max(12,String(o.text||'').length*16);points=[{x:o.x-w/2,y:o.y-28},{x:o.x+w/2,y:o.y+28}]}
 let b=pointBounds(points);
 if(b&&o.type==='taperedPath'){const pad=Math.max(o.startWidth||0,o.endWidth||0)/2;b={minX:b.minX-pad,minY:b.minY-pad,maxX:b.maxX+pad,maxY:b.maxY+pad}}
 if(b&&o.type==='volume'){b=union(b,pointBounds((o.points||[]).map(p=>({x:p.x+(o.depth?.x||0),y:p.y+(o.depth?.y||0)}))))}
 return {bounds:b,leaves:1};
}
function roleOf(o){return String(o&&o.role||'').toLowerCase().replace(/[_\s]+/g,'-')}
function findGroups(list,out=[]){
 (list||[]).forEach(o=>{if(o&&o.type==='group'){out.push(o);findGroups(o.children,out)}});
 return out;
}
function collectTypes(list,out=[]){(list||[]).forEach(o=>{if(!o||typeof o!=='object')return;if(o.type==='group')collectTypes(o.children,out);else out.push(o.type)});return out}
function assess(plan,options={}){
 const issues=[];let score=100;
 const scene=plan&&plan.scene,objects=scene&&Array.isArray(scene.objects)?scene.objects:[];
 const groups=findGroups(objects);
 const subject=groups.find(g=>['main-subject','subject','primary-subject'].includes(roleOf(g))||roleOf(g).includes('main-subject'));
 const background=groups.some(g=>['background','environment','scene-background'].includes(roleOf(g)));
 let subjectRatio=0,subjectLeaves=0;
 if(!subject){issues.push('گروه معنایی مشخصی برای سوژه اصلی وجود ندارد.');score-=25;}
 else{
  const info=nodeInfo(subject);subjectLeaves=info.leaves;
  if(info.bounds){const w=Math.max(0,info.bounds.maxX-info.bounds.minX),h=Math.max(0,info.bounds.maxY-info.bounds.minY);subjectRatio=(w*h)/(1000*1000)}
  if(subjectLeaves<3){issues.push('سوژه اصلی کمتر از سه جزء قابل‌رسم دارد و احتمالاً بیش از حد ساده شده است.');score-=20;}
  if(subjectRatio<0.045){issues.push('سوژه اصلی نسبت به قاب بیش از حد کوچک است؛ سیلوئت باید فضای بیشتری از تصویر را بگیرد.');score-=20;}
  if(subjectRatio>0.92){issues.push('سوژه اصلی تقریباً تمام قاب را اشغال کرده و فضای تنفس ترکیب‌بندی کم است.');score-=10;}
 }
 if(!Array.isArray(plan&&plan.analysis&&plan.analysis.entities)||plan.analysis.entities.length===0){issues.push('تحلیل معنایی، اجزای واقعی سوژه را فهرست نکرده است.');score-=10;}
 if(!background){issues.push('لایه‌بندی مستقل پس‌زمینه یا محیط در گروه‌های معنایی مشخص نیست.');score-=5;}
 let humanNeedsRevision=false,humanStats=null;
 if(options.human&&subject){
  const types=collectTypes(subject.children),count=t=>types.filter(x=>x===t).length;
  humanStats={taperedPaths:count('taperedPath'),paths:count('path'),lines:count('line'),rectangles:count('rect')+count('roundRect'),simpleHeads:count('circle')+count('ellipse')};
  if(humanStats.taperedPaths<6){issues.push('آناتومی انسان ناقص است: کمتر از ۶ قطعه حجمی taperedPath برای اندام‌ها وجود دارد.');score-=22;humanNeedsRevision=true;}
  if(humanStats.paths<2){issues.push('فرم سر و تنه با مسیرهای منحنی مستقل ساخته نشده است؛ سر دایره‌ای و تنه مستطیلی قابل قبول نیست.');score-=22;humanNeedsRevision=true;}
  if(humanStats.lines>0){issues.push('در سوژه انسان از line استفاده شده؛ اندام خطی/چوب‌خطی باید با فرم‌های حجمی جایگزین شود.');score-=18;humanNeedsRevision=true;}
  if(humanStats.rectangles>0||humanStats.simpleHeads>0){issues.push('نشانه‌های طراحی آیکونی دیده می‌شود؛ مستطیل بدن و دایره ساده سر را با سیلوئت طبیعی و منحنی جایگزین کن.');score-=12;humanNeedsRevision=true;}
 }
 const rootInfo=objects.map(nodeInfo);
 const allBounds=rootInfo.reduce((a,x)=>union(a,x.bounds),null);
 if(allBounds&&(allBounds.minX< -80||allBounds.minY< -80||allBounds.maxX>1080||allBounds.maxY>1080)){issues.push('بخشی از هندسه از محدوده امن قاب بیرون زده است.');score-=8;}
 score=clamp(score,0,100);
 return {score,issues,shouldRevise:!subject||subjectLeaves<3||subjectRatio<0.045||humanNeedsRevision,subjectRatio:Number(subjectRatio.toFixed(3)),subjectLeaves,human:!!options.human,humanNeedsRevision,humanStats};
}

function assessVisualPlan(plan){
 const issues=[];let score=100;const entities=Array.isArray(plan&&plan.entities)?plan.entities:[];
 const foreground=entities.filter(e=>e&&e.depth!=='background'&&!/background|environment|پس.?زمینه|محیط/i.test(String(e.kind||'')));
 const actor=String(plan&&plan.action&&plan.action.actor||'').trim().toLowerCase(),subject=String(plan&&plan.subject||'').trim().toLowerCase();
 const matches=e=>{const name=String(e&&e.name||'').toLowerCase(),id=String(e&&e.id||'').toLowerCase();return (actor&&(name.includes(actor)||actor.includes(name)||id===actor))||(subject&&(name.includes(subject)||subject.includes(name)))};
 const matched=foreground.find(matches),ranked=foreground.slice().sort((a,b)=>(Number(b.position&&b.position.width)||0)*(Number(b.position&&b.position.height)||0)-(Number(a.position&&a.position.width)||0)*(Number(a.position&&a.position.height)||0));
 const primary=matched||ranked[0]||null,area=e=>e&&e.position?Math.max(0,Number(e.position.width)||0)*Math.max(0,Number(e.position.height)||0)/1000000:0,subjectRatio=primary?area(primary):0;
 if(!primary){issues.push('سوژه اصلی از اجزای پیش‌زمینه قابل تشخیص نیست.');score-=35}
 else if(subjectRatio<0.035){issues.push('کادر سوژه اصلی کوچک است؛ سوژه باید وزن بصری بیشتری در تصویر داشته باشد.');score-=24}
 else if(subjectRatio>0.88){issues.push('کادر سوژه اصلی بیش از حد بزرگ است و فضای کافی برای محیط و روابط باقی نمی‌گذارد.');score-=10}
 if(!entities.some(e=>e&&e.depth==='background')){issues.push('محیط یا پس‌زمینه به‌صورت لایه مستقل مشخص نشده است.');score-=8}
 const relations=Array.isArray(plan&&plan.relations)?plan.relations:[];
 if(relations.length<1){issues.push('روابط مکانی میان اجزای صحنه تعریف نشده است.');score-=18}
 const people=entities.filter(e=>/human|person|people|man|woman|boy|girl|chef|cook|پرسن|انسان|مرد|زن|کودک|آشپز/i.test([e.kind,e.name,e.visualDescription].filter(Boolean).join(' ')));
 const incompletePeople=people.filter(e=>!Array.isArray(e.parts)||e.parts.length<6);
 if(incompletePeople.length){issues.push('برای '+incompletePeople.map(e=>e.name).join('، ')+' اجزای بدن و نقاط اتصال به‌اندازه کافی توصیف نشده است.');score-=Math.min(18,incompletePeople.length*9)}
 const shouldRevise=!primary||subjectRatio<0.035||relations.length<1||incompletePeople.length>0;
 const correction=shouldRevise?'بازبینی کیفیت ترکیب‌بندی: '+issues.join(' ')+' سوژه اصلی را بزرگ و خوانا قرار بده، محیط را از سوژه جدا کن، و روابط مکانی واقعی و قابل مشاهده را حفظ کن. همان موضوع کاربر را اصلاح کن و فقط نقشه JSON معتبر را برگردان.':'';
 return {score:clamp(score,0,100),issues,shouldRevise,subjectEntityId:primary&&primary.id||null,subjectRatio:Number(subjectRatio.toFixed(3)),entityCount:entities.length,relationCount:relations.length,correction};
}


/* Spatial contract: NAVI chooses the geometry. This validator only rejects
 * inconsistent declared relationships; it never chooses objects or moves them. */
const spatialSchema='nava.visual.spatial-review.v1';
const spatialContract=[
 'SPATIAL CONTRACT: خودت از موضوع و عملکرد واقعی موجودیت‌ها نوع قرارگیری، جهت سه‌بعدی و نقاط تماس را استنباط کن؛ هیچ قالب موضوعی یا مختصات از پیش تعیین‌شده وجود ندارد.',
 'برای تک تک entityها، حتی محیط، پس‌زمینه، زمین و سطح کار، spatial:{placement,orientation,reason} اجباری است. placement دقیقاً یکی از environment|supported|held|attached|contained|free است؛ orientation و reason هر دو رشته غیرخالی‌اند. orientation شرح جهت واقعی، سطح جلو و بالا و زاویه نسبت به دوربین است؛ reason دلیل واقعی قرارگیری، از جمله علت معلق بودن برای free.',
 'برای supported|held|attached|contained فیلدهای supportId و supportPoint را در سطح اصلی همان entity (نه داخل spatial) قرار بده: supportId باید دقیقاً id موجودیت تکیه‌گاه/دارنده/محفظه باشد و supportPoint={x,y} نقطه تماس مشترک در مختصات جهانی ۰ تا ۱۰۰۰ و داخل هر دو position باشد. ساختار نمونه: {id,position,spatial:{placement,orientation,reason},supportId,supportPoint}. برای environment و free این دو فیلد را حذف کن. تکیه‌گاه‌ها را خودت از صحنه استنباط و در entities مستقل مشخص کن؛ هیچ جسمی بدون دلیل واقعی آزاد یا معلق نباشد.',
 'قبل از ارسال نقشه، برای هر تماس بازه مشترک را حساب کن: x بین max(x1,x2) و min(x1+width1,x2+width2)، y بین max(y1,y2) و min(y1+height1,y2+height2). اگر اشتراک وجود ندارد، ابتدا کادرها یا رابطه واقعی را خودت اصلاح کن؛ عدد تماس محلی یا خارج از اشتراک ننویس. نقطه تماس باید از نظر عملکرد واقعی نیز درست باشد.',
 'جهت جاذبه، سطوح افقی و عمودی، خط افق، کوتاه‌شدگی پرسپکتیو، عمق، مقیاس، نقاط تماس واقعی و انسدادهای طبیعی باید در یک دوربین مشترک سازگار باشند. موقعیت‌ها باید خودِ کنش را ممکن کنند؛ صورت، دست، هدف و ابزار لازم دیده شوند. زاویه کاربر را حفظ کن، در غیر این صورت خودت بهترین زاویه را انتخاب کن.',
 'برای اجزای عملکردی داخل هر شیء، جهت و سطح اتصال را در parts یا visualDescription مشخص کن. روابط واقعی را با id ثبت کن؛ در روابط تماس و اتکا، subject جسم وابسته و object تکیه‌گاه باشد.'
].join(' ');
function spatialPlanIssues(plan){
 const es=Array.isArray(plan?.entities)?plan.entities:[],ids=new Map(es.map(e=>[e.id,e])),issues=[];
 const placementKinds=['environment','supported','held','attached','contained','free'];
 const linked=new Set(['supported','held','attached','contained']);
 const inBox=(p,b)=>p&&b&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=b.x-2&&p.x<=b.x+b.width+2&&p.y>=b.y-2&&p.y<=b.y+b.height+2;
 for(const e of es){
  const s=e.spatial,label=(e.name||e.id)+' ['+e.id+']';
  const missing=[];
  if(!placementKinds.includes(s?.placement))missing.push('spatial.placement');
  if(typeof s?.orientation!=='string'||!s.orientation.trim())missing.push('spatial.orientation');
  if(typeof s?.reason!=='string'||!s.reason.trim())missing.push('spatial.reason');
  if(missing.length){issues.push(label+': توضیح جهت و قرارگیری فضایی ناقص است: '+missing.join(', ')+'.');continue;}
  if(linked.has(s.placement)){
   const support=ids.get(e.supportId);
   if(!support||support===e){issues.push(label+': تکیه‌گاه/دارنده معتبر نیست.');continue;}
   if(!inBox(e.supportPoint,e.position)||!inBox(e.supportPoint,support.position)){
    const a=e.position,b=support.position,left=Math.max(a?.x,b?.x),right=Math.min(a?.x+a?.width,b?.x+b?.width),top=Math.max(a?.y,b?.y),bottom=Math.min(a?.y+a?.height,b?.y+b?.height);
    const intersection=[left,right,top,bottom].every(Number.isFinite)&&left<=right&&top<=bottom?'x=['+left+','+right+'], y=['+top+','+bottom+']':'بدون اشتراک؛ خود کادرها یا رابطه را اصلاح کن';
    issues.push(label+': نقطه تماس مشترک در هر دو کادر قرار ندارد. supportId='+support.id+'؛ نقطه فعلی='+JSON.stringify(e.supportPoint??null)+'؛ محدوده مشترک: '+intersection+'.');
   }
  }else if(e.supportId!=null||e.supportPoint!=null)issues.push(label+': نوع قرارگیری با تکیه‌گاه اعلام‌شده ناسازگار است.');
  const visited=new Set([e.id]);let parent=e;
  while(parent?.supportId!=null){
   if(visited.has(parent.supportId)){issues.push(label+': چرخه در زنجیره تکیه‌گاه.');break;}
   visited.add(parent.supportId);parent=ids.get(parent.supportId);
  }
 }
 for(const r of plan?.relations||[]){
  const e=ids.get(r.subject),target=ids.get(r.object);
  if(e&&target&&/^(on|on_top_of|rests_on|supported_by|held_by|attached_to|روی|بر روی|متصل به)$/i.test(String(r.relation).trim())&&e.supportId!==target.id)issues.push(e.name+': رابطه تماس با شناسه تکیه‌گاه همخوان نیست.');
 }
 if(!String(plan?.composition?.viewpoint||'').trim())issues.push('زاویه دوربین مشخص نیست.');
 return [...new Set(issues)];
}
function normalizeSpatialPlan(plan){
 const entities=Array.isArray(plan?.entities)?plan.entities:[],relations=Array.isArray(plan?.relations)?plan.relations:[];
 const ids=new Map(entities.map(e=>[e.id,e]));
 const contact=/^(on|on_top_of|rests_on|supported_by|held_by|held|attached_to|inside|in|contained_by|contained_in|روی|بر روی|متصل به|داخل|در دست|نگه داشته شده توسط)$/i;
 const normalized=entities.map(entity=>{
  const e={...entity,spatial:entity.spatial&&typeof entity.spatial==='object'?{...entity.spatial}:entity.spatial};
  const placement=e.spatial?.placement;
  if(!['supported','held','attached','contained'].includes(placement))return e;
  const nestedId=e.spatial?.supportId;
  let supportId=ids.has(e.supportId)?e.supportId:ids.has(nestedId)?nestedId:null;
  if(!supportId){
   const targets=[...new Set(relations.filter(r=>r.subject===e.id&&contact.test(String(r.relation||'').trim())&&ids.has(r.object)&&r.object!==e.id).map(r=>r.object))];
   if(targets.length===1)supportId=targets[0];
  }
  if(!supportId)return e;
  e.supportId=supportId;
  const nestedPoint=e.spatial?.supportPoint;
  if(!e.supportPoint&&nestedPoint&&Number.isFinite(nestedPoint.x)&&Number.isFinite(nestedPoint.y))e.supportPoint={x:nestedPoint.x,y:nestedPoint.y};
  if(!e.supportPoint){
   const support=ids.get(supportId),a=e.position,c=support?.position;
   if(a&&c&&[a.x,a.y,a.width,a.height,c.x,c.y,c.width,c.height].every(Number.isFinite)){
    const left=Math.max(a.x,c.x),right=Math.min(a.x+a.width,c.x+c.width);
    const top=Math.max(a.y,c.y),bottom=Math.min(a.y+a.height,c.y+c.height);
    if(right>=left-2&&bottom>=top-2)e.supportPoint={x:(left+right)/2,y:(top+bottom)/2};
   }
  }
  return e;
 });
 return {...plan,entities:normalized};
}
function validateSpatialPlan(plan){
 const issues=spatialPlanIssues(plan);
 if(issues.length)throw Error('نقشه فضایی نامعتبر است: '+issues.join('؛ '));
 return plan;
}
// A model-authored revision can change geometry, not inventory or identities.
// Never silently move entities or accept an incomplete correction.
function mergeSpatialRevision(plan,revision){
 const current=plan?.entities,updated=revision?.entities;
 if(revision?.schema!=='nava.visual.scene-plan.v1'||!Array.isArray(current)||!Array.isArray(updated)||updated.length!==current.length||!Array.isArray(revision.relations)||typeof revision.composition?.viewpoint!=='string'||!revision.composition.viewpoint.trim())throw Error('NAVI اصلاح کامل نقشه فضایی را تحویل نداد.');
 const byId=new Map(updated.map(e=>[e?.id,e]));
 if(byId.size!==current.length||current.some(e=>!byId.has(e.id)))throw Error('اصلاح فضایی باید دقیقاً شناسه‌های موجود نقشه را حفظ کند.');
 const entities=current.map(e=>{
  const r=byId.get(e.id);
  const {supportId,supportPoint,...original}=e;
  const result={...original,position:r.position,depth:r.depth,spatial:r.spatial,supportId:r.supportId,supportPoint:r.supportPoint};
  if(e.character&&['front','left','right'].includes(r.character?.profile))result.character={...e.character,profile:r.character.profile};
  return result;
 });
 return {...plan,entities,relations:revision.relations,composition:{...plan.composition,viewpoint:revision.composition.viewpoint}};
}
// An explicit sparse correction is not an incomplete full map. Retain all
// unmentioned data from the actual rejected map and require validation/review
// of the resulting complete map. Never synthesize coordinates or identities.
function mergeSpatialPatch(plan,patch){
 if(patch?.schema!=='nava.visual.spatial-revision.v1'||!Array.isArray(plan?.entities)||!Array.isArray(patch.updates))throw Error('قرارداد اصلاح فضایی باید schema و آرایه updates معتبر داشته باشد.');
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),isObject=o=>o&&typeof o==='object'&&!Array.isArray(o);
 const allowed=new Set(['id','position','depth','spatial','supportId','supportPoint','profile']);
 const rootAllowed=new Set(['schema','updates','viewpoint','relations','reply']);
 if(Object.keys(patch).some(k=>!rootAllowed.has(k)))throw Error('اصلاح فضایی فیلد خارج از قرارداد دارد.');
 const ids=new Map(plan.entities.map(e=>[e.id,e])),updates=new Map();
 for(const delta of patch.updates){
  if(!isObject(delta)||!ids.has(delta.id)||updates.has(delta.id))throw Error('شناسه اصلاح فضایی ناشناخته یا تکراری است: '+String(delta?.id));
  if(Object.keys(delta).some(k=>!allowed.has(k)))throw Error('اصلاح فضایی حق تغییر هویت یا فیلد خارج از قرارداد را ندارد: '+delta.id);
  if(Object.keys(delta).length===1)throw Error('اصلاح فضایی بدون تغییر مشخص است: '+delta.id);
  const old=ids.get(delta.id),next={...old};
  if(own(delta,'position')){
   const p=delta.position;
   if(!isObject(p)||!['x','y','width','height'].every(k=>Number.isFinite(p[k]))||p.x<0||p.y<0||p.width<=0||p.height<=0||p.x+p.width>1000||p.y+p.height>1000)throw Error('کادر اصلاح شده معتبر نیست: '+delta.id);
   next.position={x:p.x,y:p.y,width:p.width,height:p.height};
  }
  if(own(delta,'depth')){
   if(!['background','back','middle','front'].includes(delta.depth))throw Error('عمق اصلاح شده معتبر نیست: '+delta.id);
   next.depth=delta.depth;
  }
  if(own(delta,'spatial')){
   const spatial=delta.spatial;
   if(!isObject(spatial)||!['environment','supported','held','attached','contained','free'].includes(spatial.placement)||typeof spatial.orientation!=='string'||!spatial.orientation.trim()||typeof spatial.reason!=='string'||!spatial.reason.trim())throw Error('شرح کامل فضایی اصلاح شده معتبر نیست: '+delta.id);
   next.spatial={placement:spatial.placement,orientation:spatial.orientation,reason:spatial.reason};
  }
  if(own(delta,'supportId')){
   if(delta.supportId!==null&&(!ids.has(delta.supportId)||delta.supportId===delta.id))throw Error('تکیه‌گاه اصلاح شده معتبر نیست: '+delta.id);
   next.supportId=delta.supportId;
  }
  if(own(delta,'supportPoint')){
   const p=delta.supportPoint;
   if(p!==null&&(!isObject(p)||!Number.isFinite(p.x)||!Number.isFinite(p.y)))throw Error('نقطه تماس اصلاح شده معتبر نیست: '+delta.id);
   next.supportPoint=p===null?null:{x:p.x,y:p.y};
  }
  if(own(delta,'profile')){
   if(!old.character||!['front','left','right'].includes(delta.profile))throw Error('جهت شخصیت اصلاح شده معتبر نیست: '+delta.id);
   next.character={...old.character,profile:delta.profile};
  }
  updates.set(delta.id,next);
 }
 let composition=plan.composition,relations=plan.relations;
 if(own(patch,'viewpoint')){
  if(typeof patch.viewpoint!=='string'||!patch.viewpoint.trim())throw Error('زاویه دوربین اصلاح شده معتبر نیست.');
  composition={...plan.composition,viewpoint:patch.viewpoint};
 }
 if(own(patch,'relations')){
  if(!Array.isArray(patch.relations)||!patch.relations.length||patch.relations.some(r=>!isObject(r)||!ids.has(r.subject)||!ids.has(r.object)||typeof r.relation!=='string'||!r.relation.trim()))throw Error('روابط کامل اصلاح شده معتبر نیستند.');
  relations=patch.relations.map(r=>({...r}));
 }
 const result={...plan,entities:plan.entities.map(e=>updates.get(e.id)||e),composition,relations};
 if(JSON.stringify(result)===JSON.stringify(plan))throw Error('پاسخ اصلاح فضایی هیچ تغییر واقعی در نقشه نداد.');
 return result;
}
function extractSpatialReview(value,depth=0){
 if(value==null||depth>16)return null;
 if(Array.isArray(value)){
  for(const item of value){const found=extractSpatialReview(item,depth+1);if(found)return found;}
  return null;
 }
 if(typeof value==='string'){
  const source=value.trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,'');
  if(!source||source.length>60000)return null;
  try{return extractSpatialReview(JSON.parse(source),depth+1)}catch(_){}
  for(let start=source.indexOf('{');start>=0;start=source.indexOf('{',start+1)){
   let level=0,inString=false,escaped=false;
   for(let end=start;end<source.length;end++){
    const ch=source[end];
    if(inString){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch==='"')inString=false;continue;}
    if(ch==='"'){inString=true;continue;}
    if(ch==='{')level++;
    else if(ch==='}'&&--level===0){
     try{const found=extractSpatialReview(JSON.parse(source.slice(start,end+1)),depth+1);if(found)return found;}catch(_){}
     break;
    }
   }
  }
  return null;
 }
 if(typeof value!=='object')return null;
 const schema=value.schema;
 if(schema!=null&&schema!==''&&schema!==spatialSchema)return null;
 const rawVerdict=String(value.verdict??value.status??value.decision??'').trim().toLowerCase();
 const verdict=({pass:'pass',passed:'pass',approved:'pass',approve:'pass',accept:'pass',accepted:'pass',ok:'pass',success:'pass',revise:'revise',revision:'revise',reject:'revise',rejected:'revise',fail:'revise',failed:'revise',needs_revision:'revise','needs revision':'revise'}[rawVerdict]||'');
 let rawIssues=value.issues??value.findings??value.problems??value.errors??value.feedback;
 if(typeof rawIssues==='string')rawIssues=rawIssues.trim()?[rawIssues.trim()]:[];
 if(!Array.isArray(rawIssues))rawIssues=null;
 const issues=rawIssues?.map(item=>typeof item==='string'?item:(item&&typeof item==='object'?String(item.issue??item.description??item.message??''):String(item))).filter(item=>item.trim())||null;
 if(verdict&&issues){
  if(verdict==='revise'&&issues.length===0){const reason=String(value.reason??value.summary??value.message??'').trim();if(!reason)return null;issues.push(reason);}
  return {...value,schema:spatialSchema,verdict,issues};
 }
 const keys=['reply','content','data','result','output','response','text','message','choices','parts','candidates','output_text','structuredContent','parsed','json','responseText','generated_text','review','spatialReview','spatial_review','payload','body'];
 for(const key of keys){
  if(!Object.prototype.hasOwnProperty.call(value,key))continue;
  const found=extractSpatialReview(value[key],depth+1);if(found)return found;
 }
 return null;
}
function normalizeStoryboardCandidate(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return value;
 let scenes=value.scenes;
 // Deterministic format aliases only: do not synthesize missing scene content.
 if(scenes===undefined){
  for(const alias of ['sceneList','storyboardScenes','shots'])if(value[alias]!==undefined){scenes=value[alias];break;}
 }
 if(scenes===undefined&&value.scene&&typeof value.scene==='object')scenes=[value.scene];
 if(typeof scenes==='string'){
  try{scenes=JSON.parse(scenes)}catch(_){}
 }
 if(scenes&&!Array.isArray(scenes)&&typeof scenes==='object'){
  if(Array.isArray(scenes.items))scenes=scenes.items;
  else scenes=Object.entries(scenes).map(([key,scene])=>scene&&typeof scene==='object'&&!Array.isArray(scene)?{...scene,id:typeof scene.id==='string'&&scene.id.trim()?scene.id:key}:scene);
 }
 return scenes!==value.scenes?{...value,scenes}:value;
}
function isStoryboardShape(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const candidate=normalizeStoryboardCandidate(value),scenes=candidate.scenes;
 // Accept recognizable but incomplete outlines so the dedicated validation
 // and repair pipeline can report/fix the actual defect. Extraction must not
 // discard a one-scene or overlong outline before repair can inspect it.
 if(!Array.isArray(scenes)||scenes.length<1||scenes.length>8)return false;
 const hasStoryEvidence=('continuity'in candidate)||('requiredAssets'in candidate)||('process'in candidate)||
  scenes.some(scene=>scene&&typeof scene==='object'&&['action','visualPrompt','description','title'].some(key=>typeof scene[key]==='string'&&scene[key].trim()));
 return hasStoryEvidence;
}
function extractStoryboard(value,depth=0,seen=new WeakSet(),budget={count:0}){
 if(value==null||depth>24||budget.count++>10000)return null;
 if(typeof value==='object'){
  if(seen.has(value))return null;
  seen.add(value);
  if(value.schema==='nava.visual.storyboard.v1')return normalizeStoryboardCandidate(value);
  // Some compatible model gateways preserve the full storyboard but omit or
  // rewrite the schema discriminator. Accept only the complete, unmistakable
  // storyboard shape; downstream validation still checks every contract field.
  if(isStoryboardShape(value)){const candidate=normalizeStoryboardCandidate(value);return {...candidate,title:typeof candidate.title==='string'&&candidate.title.trim()?candidate.title:'نقشه داستانی',schema:'nava.visual.storyboard.v1'};}
  const preferred=['reply','content','text','data','result','output','response','message','choices','parts','candidates','output_text','storyboard','payload','body','analysis','generated_text'];
  const keys=Object.keys(value),ordered=[...preferred.filter(k=>Object.prototype.hasOwnProperty.call(value,k)),...keys.filter(k=>!preferred.includes(k))].slice(0,200);
  for(const key of ordered){const found=extractStoryboard(value[key],depth+1,seen,budget);if(found)return found;}
  return null;
 }
 if(typeof value!=='string')return null;
 const source=value.trim().replace(/^\uFEFF/,'').replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,'');
 if(!source||source.length>500000)return null;
 try{const parsed=JSON.parse(source);const found=extractStoryboard(parsed,depth+1,seen,budget);if(found)return found;}catch(_){}
 for(let start=source.indexOf('{');start>=0;start=source.indexOf('{',start+1)){
  let level=0,inString=false,escaped=false;
  for(let end=start;end<source.length;end++){
   const ch=source[end];
   if(inString){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch==='"')inString=false;continue;}
   if(ch==='"'){inString=true;continue;}
   if(ch==='{')level++;
   else if(ch==='}'&&--level===0){
    try{const parsed=JSON.parse(source.slice(start,end+1));const found=extractStoryboard(parsed,depth+1,seen,budget);if(found)return found;}catch(_){}
    break;
   }
  }
 }
 return null;
}
function validateSpatialReview(value){
 const review=extractSpatialReview(value);
 if(!review||!['pass','revise'].includes(review.verdict)||!Array.isArray(review.issues)||review.issues.some(x=>typeof x!=='string'||!x.trim())||(review.verdict==='pass'&&review.issues.length)||(review.verdict==='revise'&&!review.issues.length)){
  throw Error('NAVI گزارش معتبر بازبینی فضایی تحویل نداد.');
 }
 if(review.verdict==='revise'){const error=Error('بازبینی فضایی NAVI: '+review.issues.slice(0,6).join('؛ '));error.spatialRejected=true;error.repairTarget=['base','motion','assets'].includes(review.repairTarget)?review.repairTarget:null;error.reviewIssues=review.issues.slice(0,6);error.assetIds=Array.isArray(review.assetIds)?review.assetIds.filter(id=>typeof id==='string').slice(0,16):[];throw error;}
 return review;
}

root.NavaCanvasCompositionBrain=Object.freeze({version:'1.6.5',assess,assessVisualPlan,spatialContract,normalizeSpatialPlan,validateSpatialPlan,mergeSpatialRevision,mergeSpatialPatch,extractStoryboard,validateSpatialReview});
})(window);
