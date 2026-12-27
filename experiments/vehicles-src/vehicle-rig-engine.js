/* Deterministic vehicle + rider rig for the isolated NAVI vehicle lab.
 * Vehicle bounds are the single source of truth. Rider joints and vehicle geometry
 * are derived locally; the language model supplies intent and appearance only.
 * Canvas 2D only. */
(function(root){
 'use strict';
 const TYPES=['car','motorcycle','bicycle','scooter'];
 const clamp=(v,a,b,d)=>Number.isFinite(Number(v))?Math.max(a,Math.min(b,Number(v))):d;
 const point=(x,y)=>({x,y});
 function buildRig(vehicle,type){
  if(!vehicle||!vehicle.position||!TYPES.includes(type))throw new Error('هندسه وسیله برای ساخت ریگ معتبر نیست.');
  const p=vehicle.position,x=Number(p.x),y=Number(p.y),w=Number(p.width),h=Number(p.height);
  if(![x,y,w,h].every(Number.isFinite)||w<80||h<55)throw new Error('ابعاد وسیله برای اتصال شخصیت کافی نیست.');
  const cx=x+w*.5,groundY=y+h*.86,unit=clamp(Math.min(w/190,h/112),.52,.82,.72);
  const wheelR=type==='scooter'?clamp(h*.085,8,15):clamp(h*.145,13,30);
  const leftWheel=point(x+w*(type==='car'?.25:type==='scooter'?.22:.22),groundY-wheelR);
  const rightWheel=point(x+w*(type==='car'?.76:type==='scooter'?.78:.78),groundY-wheelR);
  let seat=point(cx-18*unit,groundY-32*unit),handle=point(cx+39*unit,groundY-76*unit),foot=point(cx-4*unit,groundY-26*unit),deck=null;
  if(type==='motorcycle'){seat=point(cx-18*unit,groundY-32*unit);handle=point(cx+39*unit,groundY-76*unit);foot=point(cx-4*unit,groundY-26*unit);}
  if(type==='car'){const driverScale=clamp(h/205,.46,.72,.61);seat=point(x+w*.43,groundY-32*driverScale);handle=point(x+w*.43+48*driverScale,groundY-76*driverScale);foot=point(x+w*.46,groundY-4);}
  if(type==='scooter'){const riderScale=clamp(h/170,.48,.76,.66),floor=groundY-8;deck=point(cx,floor);seat=point(cx-8*riderScale,floor);handle=point(cx+22*riderScale,floor-101*riderScale);foot=point(cx-8*riderScale,floor-4);}
  return {type,x,y,w,h,cx,groundY,unit,wheelR,leftWheel,rightWheel,seatAnchor:seat,handlebarAnchor:handle,footAnchor:foot,deckAnchor:deck,vehicleId:vehicle.id};
 }
 function buildActor(vehicle,rider,type){
  const rig=buildRig(vehicle,type),c=rider&&rider.character||{};
  const defaults={car:{gender:'female',age:'adult',hairStyle:'long',hairColor:'#38251f',shirtColor:'#0f766e',pantsColor:'#263449',mood:'focused'},motorcycle:{gender:'male',age:'adult',hairStyle:'short',hairColor:'#292524',shirtColor:'#b45309',pantsColor:'#1e293b',mood:'serious'},bicycle:{gender:'androgynous',age:'adult',hairStyle:'short',hairColor:'#292524',shirtColor:'#7c3aed',pantsColor:'#334155',mood:'friendly'},scooter:{gender:'female',age:'adult',hairStyle:'curly',hairColor:'#4c1d95',shirtColor:'#be185d',pantsColor:'#334155',mood:'happy'}}[type];
  const unit=rig.unit,x=type==='car'||type==='scooter'?rig.seatAnchor.x:rig.cx-18*unit,y=type==='scooter'?rig.groundY-8:rig.groundY;
  const scale=type==='car'?clamp(rig.h/205,.46,.72,.61):type==='scooter'?clamp(rig.h/170,.48,.76,.66):unit;
  const actor={...defaults,...c,vehicleType:type,vehicleId:vehicle.id,x,y,scale,height:clamp(c.height,.78,1.12,1),weight:clamp(c.weight,.78,1.2,1),profile:'right',pose:type==='car'?'drive':'ride',hideLabel:true,speed:1,phase:0,armTargets:{left:{x:rig.handlebarAnchor.x-3*unit,y:rig.handlebarAnchor.y},right:{x:rig.handlebarAnchor.x+3*unit,y:rig.handlebarAnchor.y+2*unit}}};
  if(type==='motorcycle'||type==='bicycle')actor.character={...(actor.character||{}),storyRideRig:{type,x:rig.cx-rig.w*.36,y:rig.groundY-rig.h*.98,w:rig.w*.72,h:rig.h*.98,unitScale:unit,floorY:rig.groundY,seatAnchor:rig.seatAnchor,handlebarAnchor:rig.handlebarAnchor,footAnchor:rig.footAnchor}};
  else if(type==='car')actor.character={...(actor.character||{}),cabinClip:{x:rig.x+rig.w*.27,y:rig.y+rig.h*.05,w:rig.w*.34,h:rig.h*.72}};
  return normalizeActor(actor);
 }
 function normalizeActor(source){
  if(!source||typeof source!=='object'||!TYPES.includes(source.vehicleType))throw new Error('شناسنامه وسیله نقلیه برای اتصال شخصیت معتبر نیست.');
  const actor={...source,character:{...(source.character||{})}};
  actor.x=clamp(actor.x,0,960,480);actor.y=clamp(actor.y,0,540,405);actor.scale=clamp(actor.scale,.42,.82,.64);actor.height=clamp(actor.height,.75,1.15,1);actor.weight=clamp(actor.weight,.75,1.25,1);
  if(actor.vehicleType==='motorcycle'||actor.vehicleType==='bicycle'){const r=actor.character.storyRideRig;if(!r||r.type!==actor.vehicleType)throw new Error('ریگ مشترک سوار و وسیله تعریف نشده است.');actor.character.storyRideRig={...r,unitScale:clamp(r.unitScale,.3,1.4,.8),floorY:Number(r.floorY??actor.y)};}
  if(actor.vehicleType==='car'&&!actor.character.cabinClip)throw new Error('محدوده کابین راننده تعریف نشده است.');
  return actor;
 }
 function validateActor(actor){
  const issues=[];if(!actor||!TYPES.includes(actor.vehicleType))return {ok:false,issues:['نوع وسیله نقلیه نامعتبر است.']};
  if(![actor.x,actor.y,actor.scale].every(Number.isFinite))issues.push('مختصات یا مقیاس شخصیت معتبر نیست.');
  if(actor.vehicleType==='motorcycle'||actor.vehicleType==='bicycle'){const r=actor.character&&actor.character.storyRideRig;if(!r||r.type!==actor.vehicleType)issues.push('شخصیت و وسیله از ریگ مشترک استفاده نمی‌کنند.');else if(Math.abs(r.floorY-actor.y)>1)issues.push('محور عمودی شخصیت و وسیله هم‌راستا نیست.');}
  if(actor.vehicleType==='car'&&!actor.character?.cabinClip)issues.push('محدوده کابین راننده تعریف نشده است.');
  if(actor.vehicleType==='scooter'&&actor.pose!=='ride')issues.push('حالت ایستاده اسکوترسوار تعریف نشده است.');
  return {ok:issues.length===0,issues};
 }
 function motionOffset(t){return {x:Math.sin(t*.72)*5,y:Math.sin(t*7.5)*1.6};}
 function wheel(ctx,x,y,r,angle){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillStyle='#101820';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#cbd5e1';ctx.lineWidth=Math.max(2,r*.12);ctx.beginPath();ctx.arc(0,0,r*.78,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#64748b';ctx.lineWidth=Math.max(1,r*.045);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(a)*r*.76,Math.sin(a)*r*.76);ctx.stroke();}
  ctx.fillStyle='#94a3b8';ctx.beginPath();ctx.arc(0,0,r*.16,0,Math.PI*2);ctx.fill();ctx.restore();
 }
 function drawVehicle(ctx,vehicle,t,options={}){
  const type=vehicle.vehicleType||vehicle.type,rig=buildRig(vehicle,type),c=options.color||'#dc3545',dark='#17212b',metal='#94a3b8',angle=t*(type==='bicycle'?7.5:type==='scooter'?12:10);
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.fillStyle='rgba(0,0,0,.2)';ctx.beginPath();ctx.ellipse(rig.cx,rig.groundY+3,rig.w*.42,Math.max(3,rig.h*.045),0,0,Math.PI*2);ctx.fill();
  if(type==='car'){
   const x=rig.x,y=rig.y,w=rig.w,h=rig.h,b=rig.groundY;wheel(ctx,x+w*.25,b-rig.wheelR,rig.wheelR,angle);wheel(ctx,x+w*.76,b-rig.wheelR,rig.wheelR,angle);
   ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(x+w*.04,b-h*.20);ctx.lineTo(x+w*.08,b-h*.43);ctx.quadraticCurveTo(x+w*.12,b-h*.49,x+w*.24,b-h*.50);ctx.lineTo(x+w*.34,b-h*.91);ctx.quadraticCurveTo(x+w*.38,b-h*.99,x+w*.47,b-h*.99);ctx.lineTo(x+w*.66,b-h*.99);ctx.quadraticCurveTo(x+w*.72,b-h*.96,x+w*.77,b-h*.73);ctx.lineTo(x+w*.94,b-h*.55);ctx.lineTo(x+w*.98,b-h*.25);ctx.lineTo(x+w*.96,b-h*.16);ctx.closePath();ctx.fill();
   ctx.fillStyle='rgba(191,224,242,.72)';ctx.beginPath();ctx.moveTo(x+w*.36,b-h*.84);ctx.lineTo(x+w*.40,b-h*.94);ctx.lineTo(x+w*.63,b-h*.94);ctx.lineTo(x+w*.69,b-h*.72);ctx.lineTo(x+w*.36,b-h*.72);ctx.closePath();ctx.fill();
   ctx.strokeStyle=dark;ctx.lineWidth=Math.max(2,w*.012);ctx.beginPath();ctx.moveTo(x+w*.35,b-h*.70);ctx.lineTo(x+w*.70,b-h*.70);ctx.stroke();ctx.fillStyle='#fef3c7';ctx.fillRect(x+w*.93,b-h*.46,w*.035,h*.07);ctx.fillStyle='#ef4444';ctx.fillRect(x+w*.04,b-h*.43,w*.025,h*.07);
  }else if(type==='motorcycle'){
   wheel(ctx,rig.leftWheel.x,rig.leftWheel.y,rig.wheelR,angle);wheel(ctx,rig.rightWheel.x,rig.rightWheel.y,rig.wheelR,angle);
   ctx.strokeStyle=metal;ctx.lineWidth=Math.max(3,rig.unit*6);ctx.beginPath();ctx.moveTo(rig.leftWheel.x,rig.leftWheel.y);ctx.lineTo(rig.cx-rig.w*.04,rig.groundY-rig.h*.17);ctx.lineTo(rig.rightWheel.x,rig.rightWheel.y);ctx.moveTo(rig.cx-rig.w*.04,rig.groundY-rig.h*.17);ctx.lineTo(rig.seatAnchor.x,rig.seatAnchor.y);ctx.stroke();
   ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(rig.cx-rig.w*.18,rig.groundY-rig.h*.35);ctx.quadraticCurveTo(rig.cx-rig.w*.02,rig.groundY-rig.h*.53,rig.cx+rig.w*.17,rig.groundY-rig.h*.39);ctx.lineTo(rig.cx+rig.w*.13,rig.groundY-rig.h*.20);ctx.lineTo(rig.cx-rig.w*.13,rig.groundY-rig.h*.20);ctx.closePath();ctx.fill();
   ctx.fillStyle=dark;ctx.beginPath();ctx.roundRect(rig.seatAnchor.x-rig.w*.14,rig.seatAnchor.y-rig.unit*4,rig.w*.27,rig.unit*8,rig.unit*3);ctx.fill();
   ctx.strokeStyle=dark;ctx.lineWidth=Math.max(3,rig.unit*4);ctx.beginPath();ctx.moveTo(rig.handlebarAnchor.x,rig.handlebarAnchor.y);ctx.lineTo(rig.rightWheel.x-rig.w*.02,rig.rightWheel.y);ctx.moveTo(rig.handlebarAnchor.x-rig.unit*18,rig.handlebarAnchor.y);ctx.lineTo(rig.handlebarAnchor.x+rig.unit*18,rig.handlebarAnchor.y);ctx.stroke();ctx.fillStyle='#fde68a';ctx.beginPath();ctx.arc(rig.handlebarAnchor.x,rig.handlebarAnchor.y+rig.unit*8,rig.unit*7,0,Math.PI*2);ctx.fill();
  }else if(type==='bicycle'){
   wheel(ctx,rig.leftWheel.x,rig.leftWheel.y,rig.wheelR,angle);wheel(ctx,rig.rightWheel.x,rig.rightWheel.y,rig.wheelR,angle);const crank=point(rig.cx-rig.unit*4,rig.groundY-rig.unit*26),seat=rig.seatAnchor,bar=rig.handlebarAnchor;
   ctx.strokeStyle=c;ctx.lineWidth=Math.max(3,rig.unit*4);ctx.beginPath();ctx.moveTo(rig.leftWheel.x,rig.leftWheel.y);ctx.lineTo(crank.x,crank.y);ctx.lineTo(rig.rightWheel.x,rig.rightWheel.y);ctx.lineTo(bar.x,bar.y);ctx.lineTo(seat.x,seat.y);ctx.lineTo(rig.leftWheel.x,rig.leftWheel.y);ctx.moveTo(crank.x,crank.y);ctx.lineTo(seat.x,seat.y);ctx.moveTo(rig.rightWheel.x,rig.rightWheel.y);ctx.lineTo(bar.x,bar.y);ctx.stroke();
   ctx.fillStyle=dark;ctx.fillRect(seat.x-rig.unit*13,seat.y-rig.unit*5,rig.unit*27,rig.unit*5);ctx.strokeStyle=dark;ctx.lineWidth=Math.max(2,rig.unit*3);ctx.beginPath();ctx.moveTo(bar.x,bar.y);ctx.lineTo(bar.x+rig.unit*5,bar.y-rig.unit*13);ctx.moveTo(bar.x-rig.unit*13,bar.y-rig.unit*13);ctx.lineTo(bar.x+rig.unit*17,bar.y-rig.unit*13);ctx.stroke();
   ctx.beginPath();ctx.arc(crank.x,crank.y,rig.unit*12,0,Math.PI*2);ctx.stroke();const pedal=angle;ctx.beginPath();ctx.moveTo(crank.x,crank.y);ctx.lineTo(crank.x+Math.cos(pedal)*rig.unit*12,crank.y+Math.sin(pedal)*rig.unit*12);ctx.moveTo(crank.x,crank.y);ctx.lineTo(crank.x-Math.cos(pedal)*rig.unit*12,crank.y-Math.sin(pedal)*rig.unit*12);ctx.stroke();
  }else{
   wheel(ctx,rig.leftWheel.x,rig.leftWheel.y,rig.wheelR,angle);wheel(ctx,rig.rightWheel.x,rig.rightWheel.y,rig.wheelR,angle);ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(rig.cx-rig.w*.22,rig.groundY-rig.unit*18,rig.w*.44,rig.unit*9,rig.unit*4);ctx.fill();ctx.strokeStyle=metal;ctx.lineWidth=Math.max(4,rig.unit*6);ctx.beginPath();ctx.moveTo(rig.rightWheel.x,rig.rightWheel.y);ctx.lineTo(rig.handlebarAnchor.x,rig.handlebarAnchor.y);ctx.stroke();ctx.strokeStyle=dark;ctx.lineWidth=Math.max(3,rig.unit*4);ctx.beginPath();ctx.moveTo(rig.handlebarAnchor.x-rig.unit*16,rig.handlebarAnchor.y);ctx.lineTo(rig.handlebarAnchor.x+rig.unit*16,rig.handlebarAnchor.y);ctx.stroke();ctx.fillStyle='#fde68a';ctx.beginPath();ctx.arc(rig.handlebarAnchor.x,rig.handlebarAnchor.y+rig.unit*7,rig.unit*5,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();return rig;
 }
 root.NavaVehicleRigEngine=Object.freeze({types:Object.freeze(TYPES.slice()),buildRig,buildActor,normalizeActor,validateActor,drawVehicle,motionOffset});
})(window);
