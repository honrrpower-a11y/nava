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
   const next={...old,...(changed?{previousVisual:old,stateAt}:{}),visualState:state,visualDescription:changed?delta.visualDescription:old.visualDescription,depth:['back','middle','front'].includes(delta.depth)?delta.depth:old.depth,motion:{keyframes:keys}};
   known.set(old.id,next);
  }
  // No repeated copies: every known asset is represented once, including
  // stationary/hidden assets. Atlas keys exclude coordinates and keyframes.
  const entities=[...known.values()].map(e=>touched.has(e.id)?e:{...e,motion:{keyframes:[{...e.motion.keyframes.at(-1),t:0}]}});
  const byId=new Map(entities.map(e=>[e.id,e]));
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
 const p=sample(entity.motion.keyframes,t),x=g.u*entity.position.width*p.scale,y=g.v*entity.position.height*p.scale,angle=p.rotation*Math.PI/180;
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

function vehicleKind(entity){
 const text=String([entity?.name,entity?.kind,entity?.visualDescription,entity?.spatial?.placement].filter(Boolean).join(' ')).normalize('NFKC').toLowerCase();
 if(/ماشین|خودرو|اتومبیل/.test(text))return 'car';
 if(/موتورسیکلت|موتور/.test(text))return 'motorcycle';
 if(/دوچرخه/.test(text))return 'bicycle';
 if(/اسکوتر/.test(text))return 'scooter';
 if(/\b(car|automobile|vehicle|sedan|ماشین|خودرو|اتومبیل)\b/.test(text))return 'car';
 if(/\b(motorcycle|motorbike|موتورسیکلت|موتور)\b/.test(text))return 'motorcycle';
 if(/\b(bicycle|bike|دوچرخه)\b/.test(text))return 'bicycle';
 if(/\b(scooter|اسکوتر)\b/.test(text))return 'scooter';
 return '';
}
function environmentProfile(plan){
 const lighting=String(plan?.composition?.lighting||'').normalize('NFKC').toLowerCase();
 const night=/\b(night|nighttime|evening|dusk|dark|moonlight)\b|شب|شبانه|غروب|تاریک|مهتاب/.test(lighting);
 const vehicles=(plan?.entities||[]).filter(e=>vehicleKind(e)).map(e=>({id:e.id,kind:vehicleKind(e),position:{...e.position},orientation:e.spatial?.orientation||''}));
 return {night,vehicles};
}
function linkedVehicle(spec,plan,profile){
 const relations=plan?.relations||[];
 const related=relations.find(r=>(r.subject===spec.id&&profile.vehicles.some(v=>v.id===r.object)&&/inside|in|on|ride|drive|داخل|روی|سوار|نشسته/i.test(String(r.relation)))||(r.object===spec.id&&profile.vehicles.some(v=>v.id===r.subject)&&/inside|in|on|ride|drive|داخل|روی|سوار|نشسته/i.test(String(r.relation))));
 const id=related?(related.subject===spec.id?related.object:related.subject):profile.vehicles.length===1&&(plan?.entities||[]).filter(e=>e.kind==='person').length===1?profile.vehicles[0].id:null;
 return profile.vehicles.find(v=>v.id===id)||null;
}
function drawEnvironmentAtmosphere(ctx,base,t,drift){
 const profile=base.environmentProfile||{night:false,vehicles:[]};
 const night=profile.night;
 if(night){
  ctx.fillStyle='rgba(5,12,29,.48)';ctx.fillRect(0,0,SIZE,SIZE);
  if(typeof ctx.createRadialGradient==='function'){const glow=ctx.createRadialGradient(790,135,8,790,135,270);glow.addColorStop(0,'rgba(148,163,184,.16)');glow.addColorStop(1,'rgba(148,163,184,0)');ctx.fillStyle=glow;ctx.fillRect(500,0,500,430);}
  ctx.fillStyle='rgba(226,232,240,.78)';
  [[90,92,1.3],[190,155,1],[330,75,1.5],[470,128,1],[640,62,1.2],[865,220,1.1],[930,90,1.4],[750,300,.9],[255,280,.8]].forEach(([x,y,r])=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()});
 }else{
  if(typeof ctx.createRadialGradient==='function'){const glow=ctx.createRadialGradient(810,120,5,810,120,260);glow.addColorStop(0,'rgba(255,232,163,.22)');glow.addColorStop(1,'rgba(255,232,163,0)');ctx.fillStyle=glow;ctx.fillRect(550,0,450,400);}
 }
 const vehicles=profile.vehicles||[];
 if(!vehicles.length)return;
 const phase=((Number(t)||0)*250+(Number(drift)||0)*9)%112;
 vehicles.forEach(v=>{
  const p=v.position||{},cx=p.x+p.width/2,roadY=Math.min(980,p.y+p.height*.98);
  ctx.save();
  ctx.globalAlpha=night?.48:.62;
  ctx.fillStyle=night?'#dbeafe':'#f8fafc';
  for(let i=-2;i<12;i++){
   const x=((i*112-phase)%112+112)%112-30;
   const y=Math.min(985,roadY+Math.max(20,p.height*.12));
   ctx.fillRect(x,y,42,4);
  }
  // Three independent parallax bands create forward travel without moving the locked vehicle.
  for(let band=0;band<3;band++){
   const speed=[.32,.68,1.15][band],offset=((Number(t)||0)*190*speed+(Number(drift)||0)*4)%170;
   ctx.strokeStyle=night?['rgba(148,163,184,.12)','rgba(191,219,254,.18)','rgba(226,232,240,.22)'][band]:['rgba(30,64,75,.08)','rgba(30,64,75,.12)','rgba(30,64,75,.17)'][band];
   ctx.lineWidth=band===2?2:1;
   for(let i=-2;i<9;i++){
    const x=((i*170-offset)%170+170)%170-25;
    const y=roadY-35+band*18;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+24+band*15,y);ctx.stroke();
   }
  }
  if(night){
   if(typeof ctx.createRadialGradient==='function'){const head=ctx.createRadialGradient(cx+p.width*.42,roadY-12,2,cx+p.width*.42,roadY-12,95);head.addColorStop(0,'rgba(253,230,138,.26)');head.addColorStop(1,'rgba(253,230,138,0)');ctx.fillStyle=head;ctx.fillRect(cx-10,roadY-110,150,130);}
  }
  ctx.restore();
 });
}

function drawFrame(ctx,base,frame,t,drift=0){
 ctx.save();ctx.setTransform(ctx.canvas.width/SIZE,0,0,ctx.canvas.height/SIZE,0,0);
 ctx.clearRect(0,0,SIZE,SIZE);ctx.drawImage(base.environment,0,0,SIZE,SIZE);drawEnvironmentAtmosphere(ctx,base,t,drift);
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
 const depth=e=>({background:0,back:1,middle:2,front:3}[e.depth]??2);
 const ordered=[...props].sort((a,b)=>depth(a.entity)-depth(b.entity)||a.entity.position.y+a.entity.position.height-b.entity.position.y-b.entity.position.height);
 const sorted=[],visiting=new Set(),done=new Set(),propById=new Map(ordered.map(p=>[p.entity.id,p]));
 const visit=p=>{
  if(done.has(p.entity.id)||visiting.has(p.entity.id))return;
  visiting.add(p.entity.id);
  const support=propById.get(p.entity.supportId);
  if(support&&depth(support.entity)===depth(p.entity))visit(support);
  visiting.delete(p.entity.id);done.add(p.entity.id);sorted.push(p);
 };
 ordered.forEach(visit);
 const drawProp=prop=>{
  const p=sample(prop.entity.motion.keyframes,t),box=prop.entity.position;
  const image=prop.previousImage&&t<(prop.entity.stateAt??0)?prop.previousImage:prop.image;
  if(!p||p.opacity<=0||!image)return;
  const w=box.width*p.scale,h=box.height*p.scale;
  ctx.save();ctx.globalAlpha=p.opacity;ctx.translate(p.x,p.y);ctx.rotate(p.rotation*Math.PI/180);
  // The complete atlas slot preserves the same normalized box used by grips.
  const fit=base.props?null:Math.min(w/image.width,h/image.height),dw=fit===null?w:image.width*fit,dh=fit===null?h:image.height*fit;
  ctx.drawImage(image,-dw/2,-dh/2,dw,dh);ctx.restore();
 };
 // NAVI's declared depth governs both actors and props. Within one layer,
 // actors precede props so a held object can cover its contact point.
 for(let layer=0;layer<=3;layer++){
  if(layer===2&&base.foreground)ctx.drawImage(base.foreground,drift,0,SIZE,SIZE);
  for(const rig of actors)if(depth(rig)===layer&&!rig.vehicleId)drawHuman(ctx,rig,motionById.get(rig.id),t,drift);
  for(const prop of sorted)if(depth(prop.entity)===layer&&!vehicleKind(prop.entity))drawProp(prop);
  for(const prop of sorted)if(depth(prop.entity)===layer&&vehicleKind(prop.entity))drawProp(prop);
  for(const rig of actors)if(depth(rig)===layer&&rig.vehicleId){
   ctx.save();
   if(rig.vehicleClip){const b=rig.vehicleClip;ctx.beginPath();ctx.rect(b.x,b.y,b.width,b.height);ctx.clip();}
   drawHuman(ctx,rig,motionById.get(rig.id),t,drift);ctx.restore();
  }
 }
 ctx.restore();
}
function timeInfo(time,count){
 const seconds=clamp(Number(time)||0,0,count*SECONDS),index=count?Math.min(count-1,Math.floor(seconds/SECONDS)):0;
 return {index,progress:count?clamp((seconds-index*SECONDS)/SECONDS,0,1):0,seconds,total:count*SECONDS};
}
const api=Object.freeze({explicitOutline,validateDelta,validateSequence,rigAnchors,gripPoint,track,sample,atlasLayout,validateAtlasIsolation,cutSprite,assetKey,prepareHuman,drawFrame,timeInfo,environmentProfile,vehicleKind,linkedVehicle,SECONDS});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.NavaStoryboardMotion=api;
})(typeof window!=='undefined'?window:globalThis);
