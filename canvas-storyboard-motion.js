/* Topic-neutral locked-scene timeline. No provider calls, model code or topic
 * templates live in this renderer. Time/identity/coordinates are deterministic. */
(function(root){
'use strict';
const SIZE=1000,SECONDS=4,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const surface=(w=SIZE,h=SIZE)=>{const c=new OffscreenCanvas(w,h);return c};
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
function sample(keys,t){
 if(!keys?.length)return null;
 t=clamp(t,0,1);if(t<=keys[0].t)return {...keys[0]};if(t>=keys.at(-1).t)return {...keys.at(-1)};
 const right=keys.findIndex(k=>k.t>=t),a=keys[right-1],b=keys[right],p=(t-a.t)/(b.t-a.t),ease=p*p*(3-2*p),out={};
 for(const k of Object.keys(a))if(k!=='t')out[k]=a[k]+(b[k]-a[k])*ease;
 return out;
}
function entityNameTokens(value){
 const aliases={'تابه':'ماهیتابه','ماهیتابه':'ماهیتابه','frying':'pan','skillet':'pan','pan':'pan','مانیتور':'نمایشگر','صفحه':'نمایشگر','نمایشگر':'نمایشگر','screen':'display','monitor':'display','display':'display','رایانه':'کامپیوتر','کامپیوتر':'کامپیوتر','computer':'computer','pc':'computer'};
 const modifiers=new Set(['کوچک','بزرگ','خالی','پر','داغ','سرد','تمیز','کثیف','small','large','mini','empty','full','hot','cold','clean','dirty','the','a','an']);
 return String(value||'').normalize('NFKC').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[^\\p{L}\\p{N}]+/gu,' ').trim().split(/\\s+/).filter(token=>token&&!modifiers.has(token)).map(token=>aliases[token]||token);
}
function sameFixedEntity(candidate,fixed){
 if(!candidate||!fixed)return false;
 const a=entityNameTokens(candidate.name),b=entityNameTokens(fixed.name);
 if(!a.length||!b.length)return false;
 const shared=a.filter(token=>b.includes(token));
 return shared.length>0&&shared.length/Math.min(a.length,b.length)>=.75;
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
function atlasLayout(entities){
 if(!entities.length)return [];
 const columns=Math.ceil(Math.sqrt(entities.length)),rows=Math.ceil(entities.length/columns);
 return entities.map((e,i)=>{
  const x=Math.floor(i%columns*SIZE/columns),y=Math.floor(Math.floor(i/columns)*SIZE/rows),r=Math.floor((i%columns+1)*SIZE/columns),b=Math.floor((Math.floor(i/columns)+1)*SIZE/rows);
  return {...e,position:{x:x+8,y:y+8,width:r-x-16,height:b-y-16}};
 });
}
function alphaBounds(canvas,box={x:0,y:0,width:canvas.width,height:canvas.height}){
 const {x,y,width,height}=box,rgba=canvas.getContext('2d').getImageData(x,y,width,height).data;
 let l=width,r=-1,t=height,b=-1,count=0;
 for(let j=0;j<height;j++)for(let i=0;i<width;i++)if(rgba[(j*width+i)*4+3]>16){l=Math.min(l,i);r=Math.max(r,i);t=Math.min(t,j);b=Math.max(b,j);count++;}
 return count?{x:x+l,y:y+t,width:r-l+1,height:b-t+1,count}:null;
}
function cutSprite(atlas,slot){
 const p=slot.position,b=alphaBounds(atlas,p);
 if(!b||b.count<12||b.width<3||b.height<3)throw Error('شیء متغیر در لایه رسم نشده: '+slot.name);
 // Full opaque tile is not a transparent independent asset.
 if(b.count>p.width*p.height*.97)throw Error('پس‌زمینه ناخواسته در لایه شیء: '+slot.name);
 const c=surface(b.width,b.height);c.getContext('2d').drawImage(atlas,b.x,b.y,b.width,b.height,0,0,b.width,b.height);return c;
}
function assetKey(e){return JSON.stringify([e.id,e.name,e.visualState||e.visualDescription,e.kind,e.bodyColor||'',e.accentColor||'',e.character||null]);}
function prepareHuman(spec){
 const c=surface(),ctx=c.getContext('2d');ctx.scale(2,2);
 const actor={...spec.actor,x:250,y:440,scale:1.65,phase:spec.actor.pose==='run'||spec.actor.pose==='walk'?Math.PI/3:0,actionStarted:0};
 const time=actor.pose==='jump'?.3:0;
 root.NavaStageHumanRenderer(ctx,actor,time,false);
 const b=alphaBounds(c);if(!b)throw Error('رندر ثابت شخصیت خالی است: '+spec.id);
 const box={...spec.box},fit=Math.min(box.width/b.width,box.height/b.height),w=b.width*fit,h=b.height*fit;
 const x=box.x+(box.width-w)/2-b.x*fit,y=box.y+box.height-h-b.y*fit;
 return {id:spec.id,actor,time,canvas:c,bounds:b,fit,x,y,box};
}
function drawHuman(ctx,rig,motion,t,drift=0){
 const left=sample(motion?.leftHand,t),right=sample(motion?.rightHand,t);
 if(!left&&!right){const b=rig.bounds;ctx.drawImage(rig.canvas,b.x,b.y,b.width,b.height,rig.x+b.x*rig.fit+drift,rig.y+b.y*rig.fit,b.width*rig.fit,b.height*rig.fit);return;}
 const inverse=p=>p&&({x:(p.x-rig.x)/(rig.fit*2),y:(p.y-rig.y)/(rig.fit*2)});
 ctx.save();ctx.translate(rig.x,rig.y);ctx.scale(rig.fit*2,rig.fit*2);
 root.NavaStageHumanRenderer(ctx,{...rig.actor,armTargets:{left:inverse(left),right:inverse(right)}},rig.time,false);
 ctx.restore();
}
function drawFrame(ctx,base,frame,t,drift=0){
 ctx.save();ctx.setTransform(ctx.canvas.width/SIZE,0,0,ctx.canvas.height/SIZE,0,0);
 ctx.clearRect(0,0,SIZE,SIZE);ctx.drawImage(base.environment,0,0,SIZE,SIZE);
 const actors=base.humans||[],motionById=new Map((frame?.actorMotions||[]).map(m=>[m.actorId,m]));
 // Static animal/other actor layer is rendered only once.
 if(base.foreground)ctx.drawImage(base.foreground,drift,0,SIZE,SIZE);
 for(const rig of actors)drawHuman(ctx,rig,motionById.get(rig.id),t,drift);
 for(const prop of frame?.props||[]){
  const p=sample(prop.entity.motion.keyframes,t),box=prop.entity.position;
  if(!p||p.opacity<=0)continue;
  const w=box.width*p.scale,h=box.height*p.scale,fit=Math.min(w/prop.image.width,h/prop.image.height);
  ctx.save();ctx.globalAlpha=p.opacity;ctx.translate(p.x,p.y);ctx.rotate(p.rotation*Math.PI/180);
  const dw=prop.image.width*fit,dh=prop.image.height*fit;
  ctx.drawImage(prop.image,-dw/2,-dh/2,dw,dh);ctx.restore();
 }
 ctx.restore();
}
function timeInfo(time,count){
 const seconds=clamp(Number(time)||0,0,count*SECONDS),index=count?Math.min(count-1,Math.floor(seconds/SECONDS)):0;
 return {index,progress:count?clamp((seconds-index*SECONDS)/SECONDS,0,1):0,seconds,total:count*SECONDS};
}
const api=Object.freeze({explicitOutline,validateDelta,track,sample,atlasLayout,cutSprite,assetKey,prepareHuman,drawFrame,timeInfo,SECONDS});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.NavaStoryboardMotion=api;
})(typeof window!=='undefined'?window:globalThis);
