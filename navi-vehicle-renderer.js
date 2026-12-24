/* NAVI vehicle renderer: shared geometry for car, motorcycle, bicycle and scooter.
 * Canvas 2D only. Vehicle geometry owns rider contact points so limbs stay attached.
 */
(function(root){
 'use strict';
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 const canonical=value=>{
  const v=String(value||'').toLowerCase();
  if(['car','auto','automobile','ماشین','خودرو'].includes(v))return 'car';
  if(['motorcycle','motorbike','moto','motor','موتور','موتورسیکلت'].includes(v))return 'motorcycle';
  if(['bicycle','bike','دوچرخه'].includes(v))return 'bicycle';
  if(['scooter','electric_scooter','اسکوتر'].includes(v))return 'scooter';
  return '';
 };
 function color(hex,amount){
  const raw=String(hex||'#2563eb').replace('#','');
  if(!/^[0-9a-f]{6}$/i.test(raw))return '#2563eb';
  const values=[0,2,4].map(i=>clamp(parseInt(raw.slice(i,i+2),16)+Math.round(255*amount),0,255));
  return '#'+values.map(v=>v.toString(16).padStart(2,'0')).join('');
 }
 function wheel(ctx,x,y,r,angle,spokes){
  ctx.fillStyle='#101820';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#64748b';ctx.lineWidth=Math.max(2,r*.12);ctx.beginPath();ctx.arc(x,y,r*.78,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle='#cbd5e1';ctx.beginPath();ctx.arc(x,y,r*.26,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#334155';ctx.beginPath();ctx.arc(x,y,r*.12,0,Math.PI*2);ctx.fill();
  if(spokes){ctx.strokeStyle='#cbd5e1';ctx.lineWidth=Math.max(1,r*.035);for(let i=0;i<10;i++){const a=angle+i*Math.PI/5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(a)*r*.76,y+Math.sin(a)*r*.76);ctx.stroke();}}
 }
 function beam(ctx,x,y,length,spread,night){
  if(!night)return;
  const g=ctx.createLinearGradient(x,y,x+length,y);
  g.addColorStop(0,'rgba(255,235,150,.36)');g.addColorStop(1,'rgba(255,235,150,0)');
  ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x,y-5);ctx.lineTo(x+length,y-spread);ctx.lineTo(x+length,y+spread);ctx.lineTo(x,y+5);ctx.closePath();ctx.fill();
 }
 function drawBack(ctx,a,t,options={}){
  const type=canonical(a.vehicleType);if(!type)return null;
  const unit=clamp((Number(a.scale)||1.65)/1.65,.58,1.35);
  const direction=(a.travelDirection==='left'||a.travelDirection===-1||a.facing==='left'||a.profile==='left')?-1:1;
  const x=Number(a.x)||0,y=Number(a.y)||0,speed=clamp(Number(a.speed)||1,0,3);
  const phase=t*speed,night=options.timeOfDay==='night'||options.night===true;
  const bump=(Math.sin(phase*(type==='motorcycle'?15:type==='scooter'?13:11))*(type==='car'?1.15:1.55))*unit;
  const vehicleY=y+bump;
  const wheelAngle=phase*(type==='car'?8.5:type==='motorcycle'?10.5:type==='bicycle'?8:type==='scooter'?13:8);
  const anchors=(hipY,handPoints,feet)=>({
   hip:{x:x+direction*hipY.x*unit,y:vehicleY+hipY.y*unit},
   hands:{left:{x:x+direction*handPoints.left.x*unit,y:vehicleY+handPoints.left.y*unit},right:{x:x+direction*handPoints.right.x*unit,y:vehicleY+handPoints.right.y*unit}},
   legs:{left:{foot:{x:x+direction*feet.left.x*unit,y:vehicleY+feet.left.y*unit},bend:direction},right:{foot:{x:x+direction*feet.right.x*unit,y:vehicleY+feet.right.y*unit},bend:direction}}
  });
  const local=(lx,ly)=>({x:x+direction*lx*unit,y:y+ly*unit});
  ctx.save();ctx.translate(x,vehicleY);ctx.scale(direction*unit,unit);
  ctx.fillStyle='rgba(2,8,18,.24)';ctx.beginPath();ctx.ellipse(0,3,type==='car'?142:type==='bicycle'?82:type==='scooter'?62:92,8,0,0,Math.PI*2);ctx.fill();
  if(options.travelMotion){ctx.strokeStyle='rgba(203,213,225,.46)';ctx.lineWidth=2;for(let i=0;i<3;i++){const yy=-34-i*18,tail=-126-i*12+Math.sin(phase*5+i)*5;ctx.beginPath();ctx.moveTo(tail,yy);ctx.lineTo(tail-24,yy);ctx.stroke();}}
  const paint=a.vehicleColor||a.vehiclePaint||'#e11d48',dark=color(paint,-.34),light=color(paint,.24);
  if(type==='car'){
   // Wheels and chassis first; the driver remains visible through the glass.
   wheel(ctx,-91,-25,27,wheelAngle,false);wheel(ctx,91,-25,27,wheelAngle,false);
   ctx.fillStyle='#263445';ctx.beginPath();ctx.moveTo(-137,-31);ctx.lineTo(-128,-66);ctx.quadraticCurveTo(-119,-78,-86,-80);ctx.lineTo(-57,-156);ctx.quadraticCurveTo(-49,-169,-28,-169);ctx.lineTo(57,-169);ctx.quadraticCurveTo(75,-143,88,-121);ctx.lineTo(117,-76);ctx.quadraticCurveTo(137,-70,141,-48);ctx.lineTo(138,-29);ctx.closePath();ctx.fill();
   ctx.fillStyle=paint;ctx.beginPath();ctx.moveTo(-136,-34);ctx.lineTo(-129,-65);ctx.quadraticCurveTo(-121,-76,-88,-78);ctx.lineTo(-58,-154);ctx.quadraticCurveTo(-50,-162,-29,-162);ctx.lineTo(55,-162);ctx.quadraticCurveTo(73,-137,85,-117);ctx.lineTo(116,-75);ctx.quadraticCurveTo(137,-69,140,-48);ctx.lineTo(137,-30);ctx.closePath();ctx.fill();
   ctx.strokeStyle=light;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-117,-65);ctx.lineTo(119,-65);ctx.stroke();
   // Window glass is translucent, never an opaque block over the driver.
   ctx.fillStyle=night?'rgba(147,197,253,.28)':'rgba(186,230,253,.43)';
   ctx.beginPath();ctx.moveTo(-53,-130);ctx.lineTo(-27,-154);ctx.lineTo(-27,-83);ctx.lineTo(-81,-83);ctx.closePath();ctx.fill();
   ctx.beginPath();ctx.moveTo(-18,-154);ctx.lineTo(53,-154);ctx.quadraticCurveTo(64,-153,72,-138);ctx.lineTo(92,-83);ctx.lineTo(-18,-83);ctx.closePath();ctx.fill();
   ctx.strokeStyle='#263445';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-22,-163);ctx.lineTo(-22,-78);ctx.stroke();
   // Steering wheel, seat and controls.
   ctx.strokeStyle='#111827';ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(55,-112,17,14,-.2,0,Math.PI*2);ctx.stroke();
   ctx.strokeStyle='#475569';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(-38,-82);ctx.lineTo(-38,-118);ctx.stroke();
   ctx.fillStyle='#fef3c7';ctx.fillRect(130,-58,7,9);ctx.fillStyle='#f87171';ctx.fillRect(-135,-57,6,9);
   beam(ctx,136,-54,130,25,night);
   const pose=anchors({x:-6,y:-72},{left:{x:45,y:-116},right:{x:62,y:-110}},{left:{x:27,y:-24},right:{x:65,y:-24}});ctx.restore();return pose;
  }
  if(type==='motorcycle'){
   wheel(ctx,-55,-25,25,wheelAngle,false);wheel(ctx,57,-25,25,wheelAngle,false);
   ctx.strokeStyle='#64748b';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(-76,-18);ctx.lineTo(-16,-28);ctx.lineTo(54,-22);ctx.stroke();
   ctx.fillStyle=paint;ctx.beginPath();ctx.moveTo(-53,-55);ctx.lineTo(-10,-52);ctx.quadraticCurveTo(24,-74,49,-58);ctx.lineTo(37,-30);ctx.lineTo(-31,-29);ctx.closePath();ctx.fill();
   ctx.fillStyle=dark;ctx.beginPath();ctx.moveTo(-33,-68);ctx.quadraticCurveTo(-4,-82,28,-67);ctx.lineTo(35,-57);ctx.lineTo(-35,-56);ctx.closePath();ctx.fill();
   ctx.strokeStyle='#111827';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(48,-25);ctx.lineTo(59,-116);ctx.lineTo(82,-119);ctx.stroke();
   ctx.strokeStyle='#0f172a';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(48,-116);ctx.lineTo(86,-116);ctx.stroke();
   ctx.fillStyle='#fde68a';ctx.beginPath();ctx.arc(57,-83,6,0,Math.PI*2);ctx.fill();
   beam(ctx,63,-82,135,25,night);
   ctx.fillStyle='#111827';ctx.beginPath();ctx.roundRect(-42,-79,66,8,4);ctx.fill();
   const pose=anchors({x:-13,y:-82},{left:{x:67,y:-116},right:{x:79,y:-113}},{left:{x:-25,y:-25},right:{x:-10,y:-25}});ctx.restore();return pose;
  }
  if(type==='bicycle'){
   wheel(ctx,-58,-27,28,wheelAngle,true);wheel(ctx,61,-27,28,wheelAngle,true);
   const crank={x:-3,y:-28},seat={x:-24,y:-82},stem={x:36,y:-78};
   ctx.strokeStyle=paint;ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();
   ctx.moveTo(-58,-27);ctx.lineTo(crank.x,crank.y);ctx.lineTo(stem.x,stem.y);ctx.lineTo(seat.x,seat.y);ctx.lineTo(-58,-27);
   ctx.moveTo(crank.x,crank.y);ctx.lineTo(seat.x,seat.y);ctx.moveTo(61,-27);ctx.lineTo(stem.x,stem.y);ctx.stroke();
   ctx.strokeStyle='#111827';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(seat.x-13,seat.y);ctx.lineTo(seat.x+13,seat.y);ctx.stroke();
   ctx.strokeStyle='#334155';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(stem.x,stem.y);ctx.lineTo(78,-142);ctx.lineTo(92,-139);ctx.stroke();
   ctx.strokeStyle='#0f172a';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(72,-142);ctx.lineTo(98,-142);ctx.stroke();
   const crankPhase=phase*8, radius=14;
   const foot=(offset)=>({x:crank.x+Math.cos(crankPhase+offset)*radius,y:crank.y+Math.sin(crankPhase+offset)*radius});
   const f1=foot(0),f2=foot(Math.PI);
   const result=anchors({x:-22,y:-83},{left:{x:83,y:-141},right:{x:94,y:-137}},{left:f1,right:f2});
   result.legs.left.bend=-direction;result.legs.right.bend=direction;
   ctx.strokeStyle='#64748b';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(crank.x,crank.y);ctx.lineTo(f1.x,f1.y);ctx.moveTo(crank.x,crank.y);ctx.lineTo(f2.x,f2.y);ctx.stroke();
   ctx.fillStyle='#fde68a';ctx.beginPath();ctx.arc(61,-44,3.8,0,Math.PI*2);ctx.fill();beam(ctx,65,-44,95,16,night);
   ctx.restore();return result;
  }
  // Standing scooter: both feet stay on the deck; the knees flex with suspension.
  wheel(ctx,-38,-12,12,wheelAngle,false);wheel(ctx,39,-12,12,wheelAngle,false);
  ctx.fillStyle='#1e293b';ctx.beginPath();ctx.roundRect(-52,-22,105,8,4);ctx.fill();
  ctx.strokeStyle=paint;ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(39,-18);ctx.lineTo(38,-153);ctx.stroke();
  ctx.strokeStyle='#0f172a';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(20,-153);ctx.lineTo(56,-153);ctx.stroke();
  ctx.fillStyle='#fde68a';ctx.beginPath();ctx.arc(38,-132,4.5,0,Math.PI*2);ctx.fill();
  beam(ctx,42,-130,130,23,night);
  const suspension=Math.sin(phase*13)*2.1;
  const pose=anchors({x:-3,y:-86+suspension},{left:{x:30,y:-151+suspension},right:{x:43,y:-149+suspension}},{left:{x:-20,y:-17+suspension},right:{x:13,y:-17+suspension}});ctx.restore();return pose;
 }
 function drawFront(ctx,a,t){
  if(canonical(a.vehicleType)!=='car')return;
  const unit=clamp((Number(a.scale)||1.65)/1.65,.58,1.35);
  const direction=(a.travelDirection==='left'||a.travelDirection===-1||a.facing==='left'||a.profile==='left')?-1:1;
  const x=Number(a.x)||0,y=Number(a.y)||0,speed=clamp(Number(a.speed)||1,0,3),phase=t*speed;
  const bump=Math.sin(phase*11)*1.15*unit,vehicleY=y+bump,paint=a.vehicleColor||a.vehiclePaint||'#e11d48';
  ctx.save();ctx.translate(x,vehicleY);ctx.scale(direction*unit,unit);
  // Door skin covers the rider's thighs below the window line, not the face or chest.
  ctx.fillStyle=paint;ctx.beginPath();ctx.moveTo(-133,-70);ctx.lineTo(137,-70);ctx.lineTo(138,-31);ctx.quadraticCurveTo(136,-18,121,-17);ctx.lineTo(-119,-17);ctx.quadraticCurveTo(-136,-18,-137,-33);ctx.closePath();ctx.fill();
  ctx.strokeStyle=color(paint,.22);ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-115,-63);ctx.lineTo(116,-63);ctx.stroke();
  ctx.strokeStyle='rgba(15,23,42,.55)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-8,-66);ctx.lineTo(-8,-21);ctx.stroke();
  ctx.fillStyle='#334155';ctx.beginPath();ctx.roundRect(25,-58,22,4,2);ctx.fill();
  ctx.restore();
 }
 root.NavaVehicleRenderer=Object.freeze({canonical,drawBack,drawFront});
})(window);
