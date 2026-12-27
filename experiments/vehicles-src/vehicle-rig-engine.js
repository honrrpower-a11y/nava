/* Isolated vehicle-rider geometry adapter for the four-vehicle NAVI lab.
 * Vehicle geometry is authoritative for bicycle/motorcycle contact points.
 * Canvas 2D only; no dependencies and no changes to other NAVA studios.
 */
(function(root){
 'use strict';
 const clamp=(value,min,max,fallback)=>{
  const n=Number(value);
  return Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback;
 };
 const TYPES=new Set(['car','motorcycle','bicycle','scooter']);
 const LIMITS={
  car:{scale:[.42,.76,.62]},
  motorcycle:{scale:[.42,.78,.66],unitScale:[.3,1.4,.76],width:[20,260,165],height:[20,220,100],hipOffset:18},
  bicycle:{scale:[.42,.76,.64],unitScale:[.3,1.4,.72],width:[20,260,150],height:[20,220,95],hipOffset:18},
  scooter:{scale:[.42,.78,.66]}
 };
 function normalizeActor(source){
  if(!source||typeof source!=='object'||!TYPES.has(source.vehicleType))throw new Error('شناسنامه وسیله نقلیه برای اتصال شخصیت معتبر نیست.');
  const type=source.vehicleType,limits=LIMITS[type],actor={...source,character:{...(source.character||{})}};
  actor.scale=clamp(actor.scale,limits.scale[0],limits.scale[1],limits.scale[2]);
  actor.height=clamp(actor.height,.75,1.15,1);
  actor.weight=clamp(actor.weight,.75,1.25,1);
  actor.x=clamp(actor.x,0,960,480);
  actor.y=clamp(actor.y,0,540,405);
  if(type==='bicycle'||type==='motorcycle'){
   const raw=actor.character.storyRideRig&&typeof actor.character.storyRideRig==='object'?actor.character.storyRideRig:{};
   const width=clamp(raw.w,limits.width[0],limits.width[1],limits.width[2]);
   const height=clamp(raw.h,limits.height[0],limits.height[1],limits.height[2]);
   const unitScale=clamp(raw.unitScale,limits.unitScale[0],limits.unitScale[1],limits.unitScale[2]);
   const rigX=clamp(raw.x,-100,1060,actor.x-width*.5+limits.hipOffset*unitScale);
   const rigY=clamp(raw.y,-100,640,actor.y-height*.98);
   const floorY=clamp(rigY+height*.98,0,540,actor.y);
   // Hip anchor follows the vehicle frame, not a second model-generated coordinate.
   actor.x=clamp(rigX+width*.5-limits.hipOffset*unitScale,0,960,actor.x);
   actor.y=floorY;
   const point=key=>{const p=raw[key];return p&&Number.isFinite(Number(p.x))&&Number.isFinite(Number(p.y))?{x:clamp(p.x,0,960,actor.x),y:clamp(p.y,0,540,actor.y)}:null;};
   actor.character.storyRideRig={type,x:rigX,y:rigY,w:width,h:height,unitScale,floorY,seatAnchor:point('seatAnchor'),handlebarAnchor:point('handlebarAnchor'),footAnchor:point('footAnchor')};
  }else if(type==='car'){
   const raw=actor.character.cabinClip&&typeof actor.character.cabinClip==='object'?actor.character.cabinClip:{};
   actor.character.cabinClip={
    x:clamp(raw.x,actor.x-110,actor.x+40,actor.x-68),
    y:clamp(raw.y,0,540,Math.max(0,actor.y-180)),
    w:clamp(raw.w,70,230,136),
    h:clamp(raw.h,80,240,175)
   };
   actor.pose='drive';
  }else{
   // A scooter rider stands on the deck; the deck anchor is the rider's floor.
   actor.pose='ride';
  }
  return actor;
 }
 function validateActor(actor){
  const issues=[];
  if(!actor||!TYPES.has(actor.vehicleType))return {ok:false,issues:['نوع وسیله نقلیه نامعتبر است.']};
  if(!Number.isFinite(actor.x)||!Number.isFinite(actor.y)||!Number.isFinite(actor.scale))issues.push('مختصات یا مقیاس شخصیت معتبر نیست.');
  if(actor.vehicleType==='bicycle'||actor.vehicleType==='motorcycle'){
   const rig=actor.character&&actor.character.storyRideRig;
   if(!rig||rig.type!==actor.vehicleType)issues.push('اتصال پاها به شاسی وسیله تعریف نشده است.');
   else{
    if(Math.abs(rig.floorY-actor.y)>1)issues.push('کف پای شخصیت با خط تماس وسیله هم‌تراز نیست.');
    for(const key of ['seatAnchor','handlebarAnchor','footAnchor'])if(!rig[key]||!Number.isFinite(rig[key].x)||!Number.isFinite(rig[key].y))issues.push('نقطه هندسی '+key+' برای اتصال سوار تعریف نشده است.');
    if(rig.seatAnchor&&Math.abs(rig.seatAnchor.x-actor.x)>110)issues.push('مرکز لگن شخصیت با زین هم‌راستا نیست.');
    if(rig.handlebarAnchor&&rig.seatAnchor&&Math.hypot(rig.handlebarAnchor.x-rig.seatAnchor.x,rig.handlebarAnchor.y-rig.seatAnchor.y)>210)issues.push('فاصله فرمان از زین برای حالت سواری معتبر نیست.');
    if(rig.footAnchor&&rig.seatAnchor&&Math.hypot(rig.footAnchor.x-rig.seatAnchor.x,rig.footAnchor.y-rig.seatAnchor.y)>230)issues.push('فاصله پدال/جای پا از زین برای حالت سواری معتبر نیست.');
   }
  }
  if(actor.vehicleType==='car'&&(!actor.character||!actor.character.cabinClip))issues.push('محدوده کابین راننده تعریف نشده است.');
  return {ok:issues.length===0,issues};
 }
 root.NavaVehicleRigEngine=Object.freeze({normalizeActor,validateActor,types:Object.freeze(Array.from(TYPES))});
})(window);
