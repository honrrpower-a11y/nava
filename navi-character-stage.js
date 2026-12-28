/* NAVI reference-style character engine.
 * Adapted from the supplied Canvas character model for the existing 800x600
 * Character/Whiteboard Studio. Keeps the public stage API used by NAVI.
 * Canvas 2D only; no SVG, remote image generation, or external assets.
 */
(function(root){
 'use strict';
 const presets={
   human:{label:'شخصیت انسانی',age:'adult',gender:'androgynous',faceShape:'angular',noseStyle:'straight',browStyle:'normal',mouthStyle:'normal',height:1,weight:1,profile:'front',mood:'neutral',eyeStyle:'normal',hairStyle:'short',skinColor:'#e8b99a',hairColor:'#292524',shirtColor:'#287b72',pantsColor:'#263449',glasses:false,hat:false,stethoscope:false},
   child:{label:'کودک',age:'child',gender:'androgynous',faceShape:'round',noseStyle:'small',browStyle:'thin',mouthStyle:'small',height:.76,weight:.9,profile:'right',mood:'happy',eyeStyle:'big',hairStyle:'curly',skinColor:'#f0c7a8',hairColor:'#65452f',shirtColor:'#f59e0b',pantsColor:'#2563eb',glasses:false,hat:false,stethoscope:false},
   doctor:{label:'پزشک',age:'adult',gender:'androgynous',faceShape:'long',noseStyle:'straight',browStyle:'normal',mouthStyle:'small',height:1.04,weight:1,profile:'front',mood:'serious',eyeStyle:'normal',hairStyle:'short',skinColor:'#e8b99a',hairColor:'#3f3f46',shirtColor:'#f8fafc',pantsColor:'#172033',glasses:true,hat:false,stethoscope:true},
   mechanic:{label:'مکانیک',age:'adult',gender:'androgynous',faceShape:'angular',noseStyle:'broad',browStyle:'bushy',mouthStyle:'normal',height:1.02,weight:1.12,profile:'front',mood:'focused',eyeStyle:'normal',hairStyle:'short',skinColor:'#d9a77f',hairColor:'#211c1a',shirtColor:'#ea580c',pantsColor:'#263449',glasses:false,hat:true,stethoscope:false},
   chef:{label:'آشپز',age:'adult',gender:'androgynous',faceShape:'round',noseStyle:'broad',browStyle:'normal',mouthStyle:'wide',height:1,weight:1.08,profile:'front',mood:'happy',eyeStyle:'happy',hairStyle:'short',skinColor:'#efc3a3',hairColor:'#292524',shirtColor:'#fffdf8',pantsColor:'#292524',glasses:false,hat:true,stethoscope:false},
   athlete:{label:'ورزشکار',age:'adult',gender:'androgynous',faceShape:'angular',noseStyle:'straight',browStyle:'normal',mouthStyle:'wide',height:1.08,weight:1.1,profile:'left',mood:'excited',eyeStyle:'normal',hairStyle:'spiky',skinColor:'#dca985',hairColor:'#171717',shirtColor:'#10b981',pantsColor:'#111827',glasses:false,hat:false,stethoscope:false},
   woman:{label:'شخصیت زن',age:'adult',gender:'female',faceShape:'oval',noseStyle:'small',browStyle:'arched',mouthStyle:'normal',height:1,weight:1,profile:'front',mood:'happy',eyeStyle:'normal',hairStyle:'long',skinColor:'#edc3a5',hairColor:'#38251e',shirtColor:'#a56bb5',pantsColor:'#30334b',glasses:false,hat:false,stethoscope:false},
   older:{label:'شخصیت سالمند',age:'older',gender:'androgynous',faceShape:'long',noseStyle:'long',browStyle:'bushy',mouthStyle:'small',height:.98,weight:1.02,profile:'front',mood:'friendly',eyeStyle:'narrow',hairStyle:'receding',skinColor:'#d8ad91',hairColor:'#a1a1aa',shirtColor:'#64748b',pantsColor:'#334155',glasses:true,hat:false,stethoscope:false}
  };
  function drawStageHuman(ctx,a,t,showLabel=true,suppressShadow=false){
  function rounded(x,y,w,h,r,fill,stroke){
   ctx.beginPath(); if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else{ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
   if(fill){ctx.fillStyle=fill;ctx.fill();} if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
  }
  // Long front-facing hair has two layers: a tapered silhouette behind the
  // torso/face and a small crown in front. Never paint a rectangle over skin.
  function drawFrontLongHairBack(a,x,y,r){
   ctx.fillStyle=a.hairColor||a.hair||'#292524';
   ctx.beginPath();
   ctx.moveTo(x,y-r*1.10);
   ctx.bezierCurveTo(x-r*.83,y-r*1.18,x-r*1.16,y-r*.57,x-r*1.12,y+r*.24);
   ctx.bezierCurveTo(x-r*1.10,y+r*.88,x-r*1.28,y+r*1.42,x-r*.93,y+r*1.70);
   ctx.quadraticCurveTo(x-r*.74,y+r*1.82,x-r*.54,y+r*1.60);
   ctx.quadraticCurveTo(x,y+r*1.42,x+r*.54,y+r*1.60);
   ctx.quadraticCurveTo(x+r*.74,y+r*1.82,x+r*.93,y+r*1.70);
   ctx.bezierCurveTo(x+r*1.28,y+r*1.42,x+r*1.10,y+r*.88,x+r*1.12,y+r*.24);
   ctx.bezierCurveTo(x+r*1.16,y-r*.57,x+r*.83,y-r*1.18,x,y-r*1.10);
   ctx.closePath();ctx.fill();
  }
  // Profile-facing women need a visible front crown as well as the rear hair mass.
  // The old profile path painted only the back silhouette before the face, leaving
  // the forehead almost bare and making long-haired women look bald.
  function drawFemaleProfileCrown(a,x,y,r,dir){
   ctx.save();
   ctx.fillStyle=a.hairColor||a.hair||'#292524';
   ctx.beginPath();
   ctx.moveTo(x-dir*r*.98,y+r*.10);
   ctx.bezierCurveTo(x-dir*r*1.10,y-r*.58,x-dir*r*.62,y-r*1.10,x,y-r*1.12);
   ctx.bezierCurveTo(x+dir*r*.62,y-r*1.10,x+dir*r*1.06,y-r*.56,x+dir*r*.94,y-r*.08);
   ctx.quadraticCurveTo(x+dir*r*.72,y-r*.27,x+dir*r*.48,y-r*.43);
   ctx.quadraticCurveTo(x+dir*r*.25,y-r*.63,x+dir*r*.03,y-r*.73);
   ctx.quadraticCurveTo(x-dir*r*.32,y-r*.61,x-dir*r*.60,y-r*.30);
   ctx.quadraticCurveTo(x-dir*r*.82,y-r*.08,x-dir*r*.98,y+r*.10);
   ctx.closePath();ctx.fill();
   // A narrow swept fringe makes the hairline deliberate without covering the eye.
   ctx.beginPath();
   ctx.moveTo(x-dir*r*.18,y-r*.70);
   ctx.quadraticCurveTo(x+dir*r*.18,y-r*.78,x+dir*r*.48,y-r*.43);
   ctx.quadraticCurveTo(x+dir*r*.28,y-r*.49,x+dir*r*.08,y-r*.46);
   ctx.closePath();ctx.fill();
   ctx.restore();
  }
  function drawHair(a,x,y,r,profile,dir){
   if(a.hairStyle==='bald')return;
   ctx.fillStyle=a.hairColor||a.hair||'#292524';
   if(profile){
    const back=-dir;
    if(a.hairStyle==='receding'){
     ctx.beginPath();ctx.moveTo(x+back*r*.20,y-r*.62);
     ctx.quadraticCurveTo(x+back*r*1.18,y-r*.84,x+back*r*1.10,y+r*.13);
     ctx.quadraticCurveTo(x+back*r*.92,y+r*.64,x+back*r*.62,y+r*.48);
     ctx.lineTo(x+back*r*.34,y+r*.18);ctx.closePath();ctx.fill();return;
    }
    // Profile hair is a rear silhouette only. The face is painted afterward,
    // so the hair cannot cover the eye, nose, or facial outline.
    ctx.beginPath();
    ctx.moveTo(x+dir*r*.42,y-r*.88);
    ctx.quadraticCurveTo(x+back*r*1.22,y-r*1.12,x+back*r*1.08,y-r*.05);
    ctx.quadraticCurveTo(x+back*r*1.12,y+r*.82,x+back*r*.48,y+r*.72);
    ctx.lineTo(x+back*r*.22,y+r*.36);
    ctx.quadraticCurveTo(x+back*r*.55,y-r*.02,x+dir*r*.42,y-r*.88);
    ctx.closePath();ctx.fill();
    if(a.hairStyle==='curly'){for(let i=0;i<6;i++){const ang=Math.PI*.62+i*.34;ctx.beginPath();ctx.arc(x+Math.cos(ang)*r*.92+back*5,y+Math.sin(ang)*r*.82-5,r*.24,0,Math.PI*2);ctx.fill();}}
    if(a.hairStyle==='long'){rounded(x+back*r*.82-(back<0?14:0),y-r*.2,16,r*1.85,8,a.hairColor||a.hair);}
    if(a.hairStyle==='bun'){ctx.beginPath();ctx.arc(x+back*r*.88,y-r*.55,r*.35,0,Math.PI*2);ctx.fill();}
   }else if(a.hairStyle==='receding'){
    // Receding hair follows both temples and leaves the crown visibly open.
    for(const side of [-1,1]){
     ctx.beginPath();ctx.moveTo(x+side*r*.93,y-r*.12);
     ctx.quadraticCurveTo(x+side*r*1.07,y-r*.63,x+side*r*.64,y-r*.91);
     ctx.quadraticCurveTo(x+side*r*.47,y-r*.67,x+side*r*.73,y-r*.43);
     ctx.quadraticCurveTo(x+side*r*.64,y-r*.17,x+side*r*.93,y-r*.12);
     ctx.closePath();ctx.fill();
    }
   }else if(a.hairStyle==='curly'){
    for(let i=0;i<8;i++){const ang=Math.PI*1.04+i/7*Math.PI*.92;ctx.beginPath();ctx.arc(x+Math.cos(ang)*r*.91,y+Math.sin(ang)*r*.84,r*.27,0,Math.PI*2);ctx.fill();}
   }else if(a.hairStyle==='spiky'){
    for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(x+i*10-8,y-r*.65);ctx.lineTo(x+i*13,y-r*1.35);ctx.lineTo(x+i*10+8,y-r*.65);ctx.closePath();ctx.fill();}
   }else if(a.hairStyle==='long'){
    // A parted crown follows the head, ending at the temples. The eyes,
    // cheeks, nose and mouth remain on uncovered skin.
    ctx.beginPath();
    ctx.moveTo(x-r*.93,y-r*.14);
    ctx.bezierCurveTo(x-r*1.09,y-r*.81,x-r*.62,y-r*1.12,x,y-r*1.10);
    ctx.bezierCurveTo(x+r*.62,y-r*1.12,x+r*1.09,y-r*.81,x+r*.93,y-r*.14);
    ctx.quadraticCurveTo(x+r*.70,y-r*.53,x+r*.23,y-r*.55);
    ctx.quadraticCurveTo(x+r*.03,y-r*.58,x-r*.05,y-r*.76);
    ctx.quadraticCurveTo(x-r*.35,y-r*.49,x-r*.93,y-r*.14);
    ctx.closePath();ctx.fill();
   }
   else{ctx.beginPath();ctx.arc(x,y-r*.12,r*1.03,Math.PI*1.02,Math.PI*1.98);ctx.closePath();ctx.fill();}
  }

  function facePath(x,y,r,shape){
   ctx.beginPath();
   if(shape==='round'){ctx.ellipse(x,y,r*.99,r*.93,0,0,Math.PI*2);return;}
   if(shape==='long'){ctx.ellipse(x,y,r*.83,r*1.06,0,0,Math.PI*2);return;}
   if(shape==='angular'||shape==='heart'){
    const jaw=shape==='heart'?.48:.73,cheek=shape==='heart'?.98:.89;
    ctx.moveTo(x,y-r);
    ctx.bezierCurveTo(x-r*.70,y-r*1.02,x-r*cheek,y-r*.60,x-r*cheek,y+r*.14);
    ctx.quadraticCurveTo(x-r*jaw,y+r*.68,x-r*.23,y+r*.94);
    ctx.quadraticCurveTo(x,y+r*1.02,x+r*.23,y+r*.94);
    ctx.quadraticCurveTo(x+r*jaw,y+r*.68,x+r*cheek,y+r*.14);
    ctx.bezierCurveTo(x+r*cheek,y-r*.60,x+r*.70,y-r*1.02,x,y-r);
    ctx.closePath();return;
   }
   ctx.ellipse(x,y,r*.91,r,0,0,Math.PI*2);
  }
  // A female profile uses a continuous, softer facial silhouette rather than
  // a front-facing oval with a second nose pasted onto its edge.
  function drawFemaleProfileFacePath(x,y,r,dir){
   ctx.beginPath();
   ctx.moveTo(x-dir*r*.38,y-r*.97);
   ctx.bezierCurveTo(x+dir*r*.22,y-r*1.04,x+dir*r*.70,y-r*.78,x+dir*r*.79,y-r*.43);
   ctx.quadraticCurveTo(x+dir*r*.84,y-r*.28,x+dir*r*.91,y-r*.19);
   ctx.quadraticCurveTo(x+dir*r*1.12,y-r*.015,x+dir*r*1.06,y+r*.075);
   ctx.quadraticCurveTo(x+dir*r*1.00,y+r*.13,x+dir*r*.84,y+r*.16);
   ctx.quadraticCurveTo(x+dir*r*.91,y+r*.205,x+dir*r*.91,y+r*.235);
   ctx.quadraticCurveTo(x+dir*r*.88,y+r*.285,x+dir*r*.76,y+r*.30);
   ctx.quadraticCurveTo(x+dir*r*.70,y+r*.63,x+dir*r*.25,y+r*.91);
   ctx.quadraticCurveTo(x-dir*r*.30,y+r*.96,x-dir*r*.68,y+r*.48);
   ctx.quadraticCurveTo(x-dir*r*.94,y+r*.06,x-dir*r*.72,y-r*.56);
   ctx.quadraticCurveTo(x-dir*r*.58,y-r*.91,x-dir*r*.38,y-r*.97);
   ctx.closePath();
  }
  function drawFrontNose(a,x,y,r){
   const style=a.noseStyle||'straight';
   const length=style==='long'?.39:style==='small'?.17:.27,breadth=style==='broad'?.15:style==='small'?.075:.10;
   ctx.save();ctx.strokeStyle='rgba(104,62,47,.70)';ctx.lineWidth=Math.max(1.1,r*.03);ctx.lineCap='round';
   ctx.beginPath();ctx.moveTo(x-r*.025,y-r*.10);ctx.quadraticCurveTo(x-r*.07,y+r*length*.4,x-r*breadth,y+r*length);
   ctx.quadraticCurveTo(x,y+r*(length+.07),x+r*breadth,y+r*length);ctx.stroke();ctx.restore();
  }
  function drawAgeDetails(a,x,y,r,profile,dir){
   if(a.age!=='older')return;
   ctx.save();ctx.strokeStyle='rgba(105,65,56,.50)';ctx.lineWidth=Math.max(1,r*.029);ctx.lineCap='round';
   for(const v of [-.50,-.40]){
    ctx.beginPath();ctx.moveTo(x-r*.24,y+r*v);ctx.quadraticCurveTo(x,y+r*(v-.035),x+r*.24,y+r*v);ctx.stroke();
   }
   const sides=profile?[dir]:[-1,1];
   for(const side of sides){
    const ex=x+side*r*.46;
    ctx.beginPath();ctx.moveTo(ex-r*.10,y+r*.15);ctx.quadraticCurveTo(ex,y+r*.23,ex+r*.10,y+r*.15);ctx.stroke();
    ctx.beginPath();ctx.moveTo(x+side*r*.57,y+r*.38);ctx.quadraticCurveTo(x+side*r*.63,y+r*.51,x+side*r*.54,y+r*.58);ctx.stroke();
   }
   ctx.restore();
  }
  function drawFacialHair(a,x,y,r,profile,dir,shape){
   if(a.facialHair!=='beard'&&a.facialHair!=='mustache')return;
   const color=a.facialHairColor||a.hairColor||'#4b3b32',cx=profile?x+dir*r*.43:x;
   ctx.save();facePath(x,y,r,shape);ctx.clip();ctx.fillStyle=color;
   if(a.facialHair==='beard'){
    ctx.beginPath();ctx.moveTo(x-r*.77,y+r*.14);
    ctx.quadraticCurveTo(x-r*.65,y+r*.62,x-r*.30,y+r*.96);
    ctx.quadraticCurveTo(x,y+r*1.10,x+r*.30,y+r*.96);
    ctx.quadraticCurveTo(x+r*.65,y+r*.62,x+r*.77,y+r*.14);
    ctx.quadraticCurveTo(x+r*.48,y+r*.46,x,y+r*.56);
    ctx.quadraticCurveTo(x-r*.48,y+r*.46,x-r*.77,y+r*.14);ctx.closePath();ctx.fill();
   }
   // Curved whiskers below the nose, with the lips left visible.
   const width=profile?r*.18:r*.30,top=y+r*.29;
   ctx.beginPath();ctx.moveTo(cx,top+r*.015);
   ctx.quadraticCurveTo(cx-width*.48,top-r*.075,cx-width,top+r*.14);
   ctx.quadraticCurveTo(cx-width*.55,top+r*.19,cx,top+r*.08);
   ctx.quadraticCurveTo(cx+width*.55,top+r*.19,cx+width,top+r*.14);
   ctx.quadraticCurveTo(cx+width*.48,top-r*.075,cx,top+r*.015);ctx.closePath();ctx.fill();ctx.restore();
  }

   const s=a.scale||1.0, h=(a.height||1)*s, w=(a.weight||1)*s;
   const storyRideRig=a.character&&a.character.storyRideRig;
   const x=a.x, floor=storyRideRig&&Number.isFinite(storyRideRig.floorY)?storyRideRig.floorY:(storyRideRig&&Number.isFinite(storyRideRig.hipY)?storyRideRig.hipY+32*h:(a.y??(ctx.canvas.height-105))), vehicleRide=a.pose==='drive'||a.pose==='ride', moving=a.pose==='walk'||a.pose==='run'||a.pose==='push';
   const rate=a.pose==='run'?11:6.5, phase=t*rate+a.phase, swing=moving?Math.sin(phase):0;
   const transitionAge=Number.isFinite(a.poseTransitionStarted)?Math.max(0,t-a.poseTransitionStarted):1;
   const transitionLinear=Math.max(0,Math.min(1,transitionAge/.34)),transitionEase=transitionLinear*transitionLinear*(3-2*transitionLinear);
   const wasMoving=['walk','run','push'].includes(a.poseFromTransition);
   const gaitBlend=transitionLinear<1?(wasMoving+(Number(moving)-Number(wasMoving))*transitionEase):(moving?1:0);
   const gaitActive=gaitBlend>.001;
   const ridePhase=Number.isFinite(a.mountPhase)?a.mountPhase:t*(a.vehicleType==='horse'?4.2:7)*(a.speed||1)+a.phase;
   const bob=moving?Math.abs(Math.sin(phase))*3.5:(vehicleRide&&!storyRideRig?Math.sin(ridePhase*(a.vehicleType==='horse'?2:1))*((a.vehicleType==='horse'?3.2:1.6)*(a.motionIntensity||1)):(a.pose==='jump'?Math.abs(Math.sin((t-a.actionStarted)*5))*18:0));
   const leg=57*h, torso=78*h, body=45*w, head=29*s*Math.min(1.12,Math.max(.88,Math.sqrt((a.height||1)*(a.weight||1))))*Math.max(.85,Math.min(1.15,Number(a.headScale)||1));
   const standingScooter=a.pose==='ride'&&a.vehicleType==='scooter';
   const seated=(a.pose==='sit'||a.pose==='ride'||a.pose==='drive')&&!standingScooter, groundSeat=seated&&a.seat==='ground';
   // Shift the center of mass over the supporting foot during locomotion.
   // Standing characters get only a restrained breathing-level balance sway.
   const balanceShift=vehicleRide||seated?0:(gaitActive?Math.sin(phase)*3.2*w*gaitBlend:0);
   const supportCompression=gaitActive?Math.max(0,Math.sin(phase+Math.PI/2))*1.8*h*gaitBlend:0;
   // The chest subtly counter-rotates against the pelvis while the head stays
   // comparatively level; this links the arm swing to the whole-body gait.
   const torsoCounterSway=gaitActive?Math.sin(phase+Math.PI/2)*2.4*w*gaitBlend:0;
   const headStabilize=gaitActive?Math.sin(phase)*1.15*h*gaitBlend:0;
   const fromSeated=Number.isFinite(a.poseTransitionStarted)&&Math.max(0,t-a.poseTransitionStarted)<.62&&(a.poseFromTransition==='sit'||a.poseFromTransition==='ride'||a.poseFromTransition==='drive')&&!(a.poseFromTransition==='ride'&&a.vehicleType==='scooter');
   const seatTransitionLinear=Math.max(0,Math.min(1,transitionAge/.62)),seatTransitionEase=seatTransitionLinear*seatTransitionLinear*(3-2*seatTransitionLinear);
   const sitBlend=seatTransitionLinear<1?(fromSeated+(Number(seated)-fromSeated)*seatTransitionEase):(seated?1:0),seatGeometry=seated||fromSeated;
   const seatPose=seated?a.pose:(a.poseFromTransition||'sit');
   const lying=a.pose==='lie'||a.pose==='sleep';
   if(lying){
    // Use the very same full-body painter and identity, rotated around its centre.
    // The ground contact is drawn in world coordinates, not rotated with the body.
    const length=leg+torso+2*head+8, clearance=Math.max(head*1.08,body*.72,32*w);
    const headRight=a.headSide==='right', sleeping=a.pose==='sleep';
    ctx.save();
    ctx.fillStyle='rgba(15,23,42,.2)';ctx.beginPath();ctx.ellipse(x,floor+2,length*.5,7,0,0,Math.PI*2);ctx.fill();
    ctx.translate(x,floor-clearance);ctx.rotate(headRight?Math.PI/2:-Math.PI/2);
    drawStageHuman(ctx,{...a,x:0,y:length*.5,pose:'stand',phase:0,actionStarted:0,eyeStyle:sleeping?'closed':a.eyeStyle,mood:sleeping?'neutral':a.mood,talking:sleeping?false:a.talking,speaking:sleeping?false:a.speaking},0,false,true);
    ctx.restore();
    if(showLabel&&!a.hideLabel){ctx.font='bold 10px Tahoma';ctx.textAlign='center';rounded(x-32,floor-clearance*2-24,64,17,6,'rgba(15,23,42,.78)');ctx.fillStyle='#f8fafc';ctx.fillText(a.label||'شخصیت',x,floor-clearance*2-12);ctx.textAlign='start';}
    return;
   }
   const seatHipOffset=(a.seat==='ground'?12:32)*h;
   const hip=floor-leg*(1-sitBlend)-seatHipOffset*sitBlend-bob*(1-sitBlend*.35)+supportCompression*(1-sitBlend), shoulder=hip-torso, headY=shoulder-head-8-headStabilize;
   const profile=a.profile==='left'||a.profile==='right',dir=a.profile==='left'?-1:1;
   const storyRideLegs=!!(storyRideRig&&a.pose==='ride'&&profile&&['motorcycle','bicycle'].includes(storyRideRig.type));
   // A profile character must read as side-on through the torso and shoulders too,
   // not merely show a profile face on a front-facing body.
   const torsoWidth=profile?body*.68:body,torsoCenter=x+balanceShift+torsoCounterSway+(profile?dir*body*.10:0),shoulderOffset=(profile?torsoWidth*.18:body*.42)*(1+(gaitActive?Math.cos(phase)*.035*gaitBlend:0));
   if(!suppressShadow){ctx.fillStyle='rgba(15,23,42,.2)';ctx.beginPath();ctx.ellipse(x+(sitBlend>.5&&profile?dir*14*h*sitBlend:0),floor+2,(29+13*sitBlend)*w,7,0,0,Math.PI*2);ctx.fill();}
   // Legs with articulated knees and shoes.
   ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=a.pantsColor||'#263449';ctx.lineWidth=12*w;
   for(const side of [-1,1]){
    const p=phase+(side===-1?0:Math.PI), cycle=((p+Math.PI/2)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);
    const stancePhase=Math.max(0,Math.min(1,1-cycle/Math.PI)), swingPhase=Math.max(0,Math.min(1,(cycle-Math.PI)/Math.PI));
    const inStance=cycle<Math.PI, stride=(a.pose==='run'?25:18)*w;
    const sw=gaitActive?Math.sin(p)*(a.pose==='run'?22:14)*gaitBlend:0;
    const lift=gaitActive&&!inStance?Math.sin(swingPhase*Math.PI)*(a.pose==='run'?15:9)*gaitBlend:0;
    const hx=(profile?x+dir*side*3*w:x+side*7*w)+balanceShift*.72;
    // During stance the foot stays at one world-space contact point. It only
    // travels forward during swing, then settles before accepting body weight.
    const plantedFootX=hx-stride*.5;
    const gaitFootX=inStance?plantedFootX:plantedFootX+stride*swingPhase;
    let kneeX=hx+sw*.48,kneeY=floor-28*h-lift*.55,footX=gaitActive?gaitFootX:hx,footY=floor-4-lift;
    const standKneeX=kneeX,standKneeY=kneeY,standFootX=footX,standFootY=footY;
    if(gaitActive){
     // The stance knee absorbs impact; the opposite leg clears the floor.
     kneeY+=stancePhase*2.2*h*gaitBlend;
    }
    if(seatGeometry){
     if(storyRideLegs){
      const unit=Number(storyRideRig.unitScale)||1,groundY=storyRideRig.y+storyRideRig.h*.98;
      let targetX,targetY;
      if(storyRideRig.type==='bicycle'){
       const pedal=t*7.5*(a.speed||1)+(a.phase||0)+(side===-1?Math.PI:0),radius=12*unit,crankX=storyRideRig.x+storyRideRig.w*.5-4*unit,crankY=groundY-26*unit;
       targetX=crankX+Math.cos(pedal)*radius;targetY=crankY+Math.sin(pedal)*radius;
      }else{
       targetX=storyRideRig.x+storyRideRig.w*.5-6*unit+side*2*unit;targetY=groundY-24*unit+side*1.5*unit;
      }
      const dx=targetX-hx,dy=targetY-hip,rawD=Math.hypot(dx,dy)||.0001,upper=27*unit,lower=26*unit;
      const reach=Math.max(Math.abs(upper-lower)+.001,Math.min(rawD,(upper+lower)*.995)),baseAngle=Math.atan2(dy,dx);
      const cosA=Math.max(-1,Math.min(1,(upper*upper+reach*reach-lower*lower)/(2*upper*reach))),jointAngle=baseAngle-Math.acos(cosA);
      kneeX=hx+Math.cos(jointAngle)*upper;kneeY=hip+Math.sin(jointAngle)*upper;footX=targetX;footY=targetY;
     }
     else if(groundSeat&&profile){kneeX=hx+dir*(25*h+side*3*w);kneeY=floor-20*h;footX=hx+dir*(49*h+side*3*w);}
     else if(groundSeat){kneeX=x+side*24*h;kneeY=hip-3*h;footX=x-side*5*w;}
     else if(profile&&seatPose==='ride'&&a.vehicleType==='bicycle'){
      // Pedal cycle: opposite legs stay half a turn apart and feet remain on the pedals.
      const pedal=t*9*(a.speed||1)+(a.phase||0)+(side===-1?Math.PI:0);
      kneeX=hx+dir*(15*h+Math.cos(pedal)*8*h);kneeY=hip+20*h+Math.sin(pedal)*9*h;
      footX=kneeX+dir*(12*h+Math.cos(pedal)*8*h);footY=hip+31*h+Math.sin(pedal)*9*h;
     }
     else if(profile&&seatPose==='ride'&&a.vehicleType==='horse'){
      // The rider's knees turn down around the horse's barrel; each leg occupies its own side.
      kneeX=hx+dir*(13*h+side*4*w);kneeY=hip+22*h+side*2*h;
      footX=hx+dir*(21*h+side*7*w);footY=floor-4;
     }
     else if(profile&&seatPose==='ride'&&(a.vehicleType==='motorcycle'||a.vehicleType==='scooter')){
      // Bent knees reach the foot pegs/deck instead of hanging straight down.
      kneeX=hx+dir*14*h;kneeY=hip+20*h;
      footX=kneeX+dir*14*h;footY=hip+34*h;
     }
     else if(profile&&seatPose==='drive'){
      // Driver's knees point toward the dashboard; feet remain inside the cabin.
      kneeX=hx+dir*24*h;kneeY=hip+25*h;footX=kneeX+dir*18*h;footY=floor-4;
     }
     else if(profile&&seatPose==='ride'){kneeX=hx+dir*16*h;kneeY=hip+28*h;footX=kneeX+dir*7*h;footY=floor-4;}
     else if(profile){kneeX=hx+dir*30*h;kneeY=hip+3*h;footX=kneeX+dir*3*h;}
     else{kneeX=hx+side*13*h;kneeY=hip+9*h;footX=kneeX;}
     if(!storyRideLegs&&!(profile&&seatGeometry&&seatPose==='ride'&&a.vehicleType==='bicycle')&&!(profile&&seatGeometry&&seatPose==='ride'&&(a.vehicleType==='motorcycle'||a.vehicleType==='scooter')))footY=floor-4;
     const blend=seated?sitBlend:1-sitBlend;
     kneeX=standKneeX+(kneeX-standKneeX)*blend;kneeY=standKneeY+(kneeY-standKneeY)*blend;
     footX=standFootX+(footX-standFootX)*blend;footY=standFootY+(footY-standFootY)*blend;
    }
    ctx.beginPath();ctx.moveTo(hx,hip);ctx.lineTo(kneeX,kneeY);ctx.lineTo(footX,footY);ctx.stroke();
    // Heel-to-toe roll: the shoe pivots at the ankle through stance and
    // lifts its toe during swing, rather than sliding as a rigid flat block.
    const footRoll=gaitActive&&!seatGeometry?((inStance?(-.16+stancePhase*.34):(.22-swingPhase*.38))*gaitBlend):0;
    ctx.save();ctx.translate(footX,footY);ctx.rotate(footRoll);
    rounded(-7*w,-3*w,19*w,9*w,4,'#172033');
    ctx.fillStyle='#64748b';ctx.fillRect(-5*w,4*w,15*w,1.5*w);
    ctx.restore();
   }
   if(!profile&&a.hairStyle==='long')drawFrontLongHairBack(a,x,headY,head);
   // Torso, neck and medical accessory.
   rounded(torsoCenter-torsoWidth/2,shoulder,torsoWidth,torso,13*w,a.shirtColor||a.shirt||'#287b72','rgba(15,23,42,.22)');
   ctx.fillStyle=a.skinColor||a.skin||'#e8b99a';rounded(x-6*w,shoulder-11*w,12*w,14*w,4,a.skinColor||a.skin||'#e8b99a');
   if(a.stethoscope){ctx.strokeStyle='#263449';ctx.lineWidth=2.5*w;ctx.beginPath();ctx.arc(x,shoulder+13*w,13*w,0,Math.PI);ctx.stroke();ctx.beginPath();ctx.arc(x,shoulder+26*w,3*w,0,Math.PI*2);ctx.stroke();}
   // Arms: waving gesture is independent from walking.
   ctx.strokeStyle=a.skinColor||a.skin||'#e8b99a';ctx.lineWidth=9*w;ctx.lineCap='round';
   const wave=a.pose==='wave', armWave=wave?Math.sin(t*12)*.35:0;
   const defaultGripTargets=vehicleRide?{
    left:{x:x+dir*(a.vehicleType==='horse'?43:a.vehicleType==='car'?48:57)*h,y:shoulder+(a.vehicleType==='horse'?25:34)*h},
    right:{x:x+dir*(a.vehicleType==='horse'?49:a.vehicleType==='car'?55:64)*h,y:shoulder+(a.vehicleType==='horse'?34:43)*h}
   }:null;
   const armTargets=a.armTargets||defaultGripTargets;
   if(armTargets){
    // Both wrists are solved toward explicit NAVI contact points, or sensible vehicle controls.
    for(const side of [-1,1]){
     const sx=torsoCenter+side*shoulderOffset,sy=shoulder+12*w;
     const target=armTargets[side<0?'left':'right'];
     const fallback={x:x+side*body*.58,y:shoulder+43*w};
     const tx=Number.isFinite(target?.x)?target.x:fallback.x,ty=Number.isFinite(target?.y)?target.y:fallback.y;
     let dx=tx-sx,dy=ty-sy,dist=Math.hypot(dx,dy);
     if(dist<.001){dx=side*.001;dy=0;dist=.001;}
     const upper=torso*(storyRideRig?.76:.43),fore=torso*(storyRideRig?.76:.43),reach=Math.max(upper*.12,Math.min(upper+fore-.01,dist));
     const ux=dx/dist,uy=dy/dist,hx=sx+ux*reach,hy=sy+uy*reach;
     const bend=Math.sqrt(Math.max(0,upper*upper-reach*reach/4));
     const ex=sx+ux*reach*.5-uy*bend*side,ey=sy+uy*reach*.5+ux*bend*side;
     ctx.lineJoin='round';ctx.lineCap='round';
     ctx.strokeStyle=a.shirtColor||a.shirt||'#287b72';ctx.lineWidth=12*w;ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(ex,ey);ctx.lineTo(ex+(hx-ex)*.55,ey+(hy-ey)*.55);ctx.stroke();
     ctx.strokeStyle=a.skinColor||a.skin||'#e8b99a';ctx.lineWidth=8*w;ctx.beginPath();ctx.moveTo(ex+(hx-ex)*.5,ey+(hy-ey)*.5);ctx.lineTo(hx,hy);ctx.stroke();
     ctx.fillStyle=a.skinColor||a.skin||'#e8b99a';ctx.beginPath();ctx.ellipse(hx,hy,5*w,5.7*w,0,0,Math.PI*2);ctx.fill();
    }
   }else if(seated){
    // Elbows bend and wrists land on the lap instead of hanging at the sides.
    for(const side of [-1,1]){
     ctx.beginPath();ctx.moveTo(torsoCenter+side*shoulderOffset,shoulder+12*w);
     ctx.lineTo(profile?torsoCenter+dir*body*.30+side*2*w:x+side*body*.48,shoulder+torso*.53);
     ctx.lineTo(profile?x+dir*body*.40+side*3*w:x+side*body*.30,hip-7*h);ctx.stroke();
    }
   }else{
    // Natural counter-swing: arms move opposite to the legs, with a soft elbow
    // bend and a wrist that follows the forearm instead of a single rigid line.
    for(const side of [-1,1]){
     const sx=torsoCenter+side*shoulderOffset,sy=shoulder+12*w;
     const armPhase=phase+(side===-1?Math.PI:0);
     const armSwing=gaitActive?Math.sin(armPhase)*12*w*gaitBlend:0;
     const elbowX=profile?x+balanceShift+dir*side*body*.22:x+balanceShift+side*body*.48+armSwing*.42;
     const elbowY=shoulder+34*w+(gaitActive?Math.max(0,Math.cos(armPhase))*3*w*gaitBlend:0);
     const wristX=profile?x+balanceShift+dir*side*body*.34:x+balanceShift+side*body*.58+armSwing;
     const wristY=shoulder+48*w+(gaitActive?Math.sin(armPhase+Math.PI/2)*5*w*gaitBlend:0);
     ctx.strokeStyle=a.shirtColor||a.shirt||'#287b72';ctx.lineWidth=12*w;ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(elbowX,elbowY);ctx.stroke();
     ctx.strokeStyle=a.skinColor||a.skin||'#e8b99a';ctx.lineWidth=8*w;ctx.beginPath();ctx.moveTo(elbowX,elbowY);ctx.lineTo(wristX,wristY);ctx.stroke();
     ctx.fillStyle=a.skinColor||a.skin||'#e8b99a';ctx.beginPath();ctx.ellipse(wristX,wristY,4.2*w,4.8*w,0,0,Math.PI*2);ctx.fill();
    }
   }
   // Back hair layer, head and profile nose.
   if(profile)drawHair(a,x,headY,head,true,dir);
   const femaleProfile=profile&&a.gender==='female';
   ctx.fillStyle=a.skinColor||a.skin||'#e8b99a';
   ctx.strokeStyle=femaleProfile?'rgba(92,65,57,.58)':'#30343b';
   ctx.lineWidth=femaleProfile?1.05:1.6;
   const faceShape=a.faceShape||'oval';
   if(femaleProfile)drawFemaleProfileFacePath(x,headY,head,dir);else facePath(x,headY,head,faceShape);
   ctx.fill();ctx.stroke();
   if(profile&&a.gender==='female'&&a.hairStyle!=='bald')drawFemaleProfileCrown(a,x,headY,head,dir);
   if(profile){
    if(femaleProfile){
     ctx.save();ctx.strokeStyle='rgba(105,68,57,.62)';ctx.lineWidth=1.05;ctx.lineCap='round';
     ctx.beginPath();ctx.moveTo(x+dir*head*.96,headY+head*.13);ctx.quadraticCurveTo(x+dir*head*1.00,headY+head*.17,x+dir*head*.94,headY+head*.18);ctx.stroke();ctx.restore();
    }else{
     const noseTip=a.noseStyle==='long'?1.23:a.noseStyle==='small'?1.04:a.noseStyle==='broad'?1.16:1.12;
     const noseBase=faceShape==='long'?.72:.78;
     ctx.beginPath();ctx.moveTo(x+dir*head*noseBase,headY-head*.10);ctx.quadraticCurveTo(x+dir*head*noseTip,headY+head*.04,x+dir*head*(noseTip-.035),headY+head*.15);ctx.lineTo(x+dir*head*noseBase,headY+head*.21);ctx.closePath();ctx.fill();ctx.stroke();
    }
   }
   if(!profile)drawHair(a,x,headY,head,false,dir);
   drawAgeDetails(a,x,headY,head,profile,dir);
   if(!profile)drawFrontNose(a,x,headY,head);
   drawFacialHair(a,x,headY,head,profile,dir,faceShape);
   // Eyes, brows and expression.
   const eyeY=headY-3, blink=Math.sin(t*2.7+a.phase)>0.994, eyeX=profile?x+dir*head*.4:x;
   const eyes=profile?[eyeX]:[x-9*w,x+9*w];
   if(femaleProfile){ctx.fillStyle='rgba(211,132,126,.13)';ctx.beginPath();ctx.ellipse(x+dir*head*.43,headY+head*.30,head*.15,head*.095,0,0,Math.PI*2);ctx.fill();}
   for(const ex of eyes){
    if(blink||a.eyeStyle==='closed'){
     ctx.strokeStyle=femaleProfile?'#59413d':'#263449';ctx.lineWidth=femaleProfile?1.35:2.2*w;ctx.beginPath();ctx.moveTo(ex-4*w,eyeY);ctx.quadraticCurveTo(ex,eyeY+(a.mood==='sad'?2:0),ex+4*w,eyeY);ctx.stroke();
    }else if(femaleProfile){
     ctx.fillStyle='#fffaf6';ctx.beginPath();ctx.ellipse(ex,eyeY,4.0*w,2.9*w,0,0,Math.PI*2);ctx.fill();
     ctx.fillStyle=a.eyeColor||'#594238';ctx.beginPath();ctx.arc(ex+dir*1.0*w,eyeY,2.05*w,0,Math.PI*2);ctx.fill();
     ctx.fillStyle='#211b1a';ctx.beginPath();ctx.arc(ex+dir*1.15*w,eyeY,1.15*w,0,Math.PI*2);ctx.fill();
     ctx.strokeStyle='#59413d';ctx.lineWidth=1.0;ctx.beginPath();ctx.moveTo(ex-dir*3.8*w,eyeY-1.7*w);ctx.quadraticCurveTo(ex,eyeY-4.0*w,ex+dir*4.1*w,eyeY-1.1*w);ctx.stroke();
    }else{
     const rx=a.eyeStyle==='big'?6*w:5*w, ry=a.eyeStyle==='narrow'?2.8*w:4.7*w;
     ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(ex,eyeY,rx,ry,0,0,Math.PI*2);ctx.fill();
     ctx.strokeStyle='#263449';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle=a.eyeColor||'#4b3b32';
     ctx.beginPath();ctx.arc(ex+(profile?dir:0),eyeY,2.7*w,0,Math.PI*2);ctx.fill();
     ctx.fillStyle='#111827';ctx.beginPath();ctx.arc(ex+(profile?dir:0),eyeY,1.55*w,0,Math.PI*2);ctx.fill();
    }
    ctx.strokeStyle=femaleProfile?'rgba(83,57,51,.88)':a.hairColor||'#292524';
    ctx.lineWidth=femaleProfile?1.0:a.gender==='female'?(a.browStyle==='thin'?1.2:1.55):a.browStyle==='bushy'?3.3:a.browStyle==='thin'?1.3:a.mood==='serious'||a.mood==='focused'?2.8:1.8;
    ctx.beginPath();
    if(femaleProfile){ctx.moveTo(ex-dir*4.6*w,eyeY-6.0*w);ctx.quadraticCurveTo(ex-dir*.5*w,eyeY-9.0*w,ex+dir*4.2*w,eyeY-6.1*w);}
    else if(a.gender==='female'&&a.browStyle==='arched'){ctx.moveTo(ex-5*w,eyeY-6*w);ctx.quadraticCurveTo(ex,eyeY-11*w,ex+5*w,eyeY-7*w);}
    else if(a.mood==='serious'||a.mood==='focused'){ctx.moveTo(ex-5*w,eyeY-8*w);ctx.lineTo(ex+5*w,eyeY-5*w);}
    else if(a.mood==='sad'){ctx.moveTo(ex-5*w,eyeY-5*w);ctx.lineTo(ex+5*w,eyeY-8*w);}
    else if(a.browStyle==='arched'){ctx.moveTo(ex-5*w,eyeY-6*w);ctx.quadraticCurveTo(ex,eyeY-11*w,ex+5*w,eyeY-7*w);}
    else{ctx.moveTo(ex-5*w,eyeY-7*w);ctx.lineTo(ex+5*w,eyeY-8*w);}
    ctx.stroke();
   }
   const talking=!!a.talking||!!a.speaking, mouthX=profile?x+dir*head*.52:x, mouthY=headY+13*w,mouthW=(a.mouthStyle==='small'?3.8:a.mouthStyle==='wide'?6.5:5)*w;
   if(femaleProfile){
    ctx.save();ctx.strokeStyle='#a65f62';ctx.fillStyle='rgba(177,91,99,.28)';ctx.lineWidth=1.05;
    if(talking){ctx.beginPath();ctx.ellipse(mouthX,mouthY,2.9*w,1.8*w+Math.abs(Math.sin(t*15))*2.2*w,0,0,Math.PI*2);ctx.fill();ctx.stroke();}
    else{ctx.beginPath();ctx.moveTo(mouthX-dir*3.0*w,mouthY);ctx.quadraticCurveTo(mouthX-dir*.8*w,mouthY-1.2*w,mouthX,mouthY+.25*w);ctx.quadraticCurveTo(mouthX+dir*2.3*w,mouthY-1.0*w,mouthX+dir*3.1*w,mouthY+.2*w);ctx.stroke();}
    ctx.restore();
   }else if(talking){ctx.fillStyle='#7f1d1d';ctx.beginPath();ctx.ellipse(mouthX,mouthY,profile?3.5*w:6*w,2*w+Math.abs(Math.sin(t*15))*4*w,0,0,Math.PI*2);ctx.fill();}
   else{ctx.strokeStyle='#7c2d12';ctx.lineWidth=1.8;ctx.beginPath();
    if(a.mood==='happy'||a.mood==='excited'||a.mood==='friendly')ctx.arc(mouthX,mouthY-2*w,mouthW,.12*Math.PI,.88*Math.PI);
    else if(a.mood==='sad')ctx.arc(mouthX,mouthY+3*w,mouthW,1.12*Math.PI,1.88*Math.PI);
    else if(a.mood==='surprised'){ctx.fillStyle='#7f1d1d';ctx.ellipse(mouthX,mouthY,3.8*w,5*w,0,0,Math.PI*2);ctx.fill();}
    else{ctx.moveTo(mouthX-mouthW,mouthY);ctx.lineTo(mouthX+mouthW,mouthY);}ctx.stroke();}
   // Glasses.
   if(a.glasses||a.eyeStyle==='sunglasses'){ctx.strokeStyle='#263449';ctx.fillStyle=a.eyeStyle==='sunglasses'?'rgba(15,23,42,.88)':'rgba(255,255,255,.12)';ctx.lineWidth=1.7*w;
    if(profile){rounded(eyeX-6*w,eyeY-5*w,13*w,10*w,3*w,ctx.fillStyle,ctx.strokeStyle);}
    else{for(const ex of eyes)rounded(ex-6*w,eyeY-5*w,12*w,10*w,3*w,ctx.fillStyle,ctx.strokeStyle);ctx.beginPath();ctx.moveTo(x-3*w,eyeY);ctx.lineTo(x+3*w,eyeY);ctx.stroke();}
   }
   // Hats.
   if(a.hat){if(a.hatStyle==='chef'||a.label==='آشپز'||a.label==='سرآشپز'){rounded(x-head*.7,headY-head*1.7,head*1.4,head*.72,9,'#fff','#cbd5e1');rounded(x-head*.82,headY-head*.98,head*1.64,7,3,'#fff','#cbd5e1');}
    else{ctx.fillStyle='#dc2626';ctx.beginPath();ctx.arc(x,headY-head*.55,head*.86,Math.PI,Math.PI*2);ctx.fill();rounded(x-head*.9,headY-head*.62,head*1.8,6,3,'#dc2626');}}
   // Character label.
   if(showLabel&&!a.hideLabel){ctx.font='bold 10px Tahoma';ctx.textAlign='center';ctx.fillStyle='rgba(15,23,42,.78)';rounded(x-32,headY-head-30,64,17,6,'rgba(15,23,42,.78)');ctx.fillStyle='#f8fafc';ctx.fillText(a.label||'شخصیت',x,headY-head-18);ctx.textAlign='start';}
  }
 function drawNaviDesignFinish(ctx,a,t){
  if(!a.naviDesigned||a.kind==='animal')return;
  const s=a.scale||1,h=(a.height||1)*s,w=(a.weight||1)*s;
  const floor=a.y??(ctx.canvas.height-105),seated=['sit','drive','ride'].includes(a.pose)&&!(a.pose==='ride'&&a.vehicleType==='scooter');
  const leg=57*h,torso=78*h,body=45*w;
  const hip=seated?floor-(a.seat==='ground'?12:32)*h:floor-leg,shoulder=hip-torso;
  const jacket=a.jacketColor||a.shirtColor||'#287b72',center=a.x,tw=body*(a.profile==='left'||a.profile==='right'?.68:1);
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  if(a.outfitStyle==='jacket'||a.outfitStyle==='coat'){
   ctx.globalAlpha=.92;ctx.fillStyle=jacket;
   ctx.beginPath();ctx.moveTo(center-tw*.49,shoulder+7*w);ctx.lineTo(center-tw*.08,shoulder+torso*.08);ctx.lineTo(center-tw*.12,shoulder+torso*.94);ctx.lineTo(center-tw*.48,shoulder+torso*.86);ctx.closePath();ctx.fill();
   ctx.beginPath();ctx.moveTo(center+tw*.49,shoulder+7*w);ctx.lineTo(center+tw*.08,shoulder+torso*.08);ctx.lineTo(center+tw*.12,shoulder+torso*.94);ctx.lineTo(center+tw*.48,shoulder+torso*.86);ctx.closePath();ctx.fill();ctx.globalAlpha=1;
  }
  ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=Math.max(.8,1.05*w);
  ctx.beginPath();ctx.moveTo(center,shoulder+torso*.18);ctx.lineTo(center,shoulder+torso*.91);ctx.stroke();
  ctx.fillStyle='rgba(255,255,255,.84)';
  ctx.beginPath();ctx.moveTo(center-8*w,shoulder+1*w);ctx.lineTo(center-2*w,shoulder+15*w);ctx.lineTo(center-13*w,shoulder+11*w);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(center+8*w,shoulder+1*w);ctx.lineTo(center+2*w,shoulder+15*w);ctx.lineTo(center+13*w,shoulder+11*w);ctx.closePath();ctx.fill();
  ctx.fillStyle='#e2e8f0';for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(center+1*w,shoulder+(24+i*12)*w,1.35*w,0,Math.PI*2);ctx.fill();}
  ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=.8*w;
  for(const side of [-1,1]){const px=center+side*tw*.27;ctx.strokeRect(px-6*w,shoulder+torso*.42,12*w,11*w);ctx.beginPath();ctx.moveTo(px-4*w,shoulder+torso*.47);ctx.lineTo(px+4*w,shoulder+torso*.47);ctx.stroke();}
  if(a.shirtPattern==='stripe'){ctx.strokeStyle='rgba(255,255,255,.22)';ctx.lineWidth=2*w;for(let i=-2;i<=2;i++){const px=center+i*tw*.13;ctx.beginPath();ctx.moveTo(px,shoulder+torso*.22);ctx.lineTo(px,shoulder+torso*.78);ctx.stroke();}}
  ctx.strokeStyle='rgba(226,232,240,.42)';ctx.lineWidth=.9*w;ctx.beginPath();ctx.moveTo(center,hip+5*w);ctx.lineTo(center,hip+23*w);ctx.stroke();
  for(const side of [-1,1]){const px=center+side*8*w;ctx.beginPath();ctx.moveTo(px,hip+7*w);ctx.lineTo(px+side*5*w,hip+17*w);ctx.stroke();}
  const shoe=a.shoeColor||'#f8fafc',feetY=floor-4;
  for(const side of [-1,1]){const fx=center+side*7*w;ctx.fillStyle=shoe;ctx.beginPath();ctx.ellipse(fx+3*w,feetY-1,9*w,4.6*w,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='rgba(30,41,59,.55)';ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(fx-4*w,feetY+2);ctx.lineTo(fx+10*w,feetY+2);ctx.stroke();if(a.shoeStyle==='boot'){ctx.fillStyle=shoe;ctx.fillRect(fx-2*w,feetY-9*w,10*w,7*w);ctx.strokeStyle='#64748b';ctx.beginPath();ctx.moveTo(fx-1*w,feetY-5*w);ctx.lineTo(fx+7*w,feetY-5*w);ctx.stroke();}else if(a.shoeStyle==='sandal'){ctx.strokeStyle='#64748b';ctx.beginPath();ctx.moveTo(fx-2*w,feetY-3*w);ctx.lineTo(fx+8*w,feetY-1*w);ctx.moveTo(fx+1*w,feetY-5*w);ctx.lineTo(fx+5*w,feetY+1*w);ctx.stroke();}else if(a.shoeStyle!=='formal'){ctx.strokeStyle='#64748b';ctx.beginPath();ctx.moveTo(fx+1*w,feetY-4*w);ctx.lineTo(fx+5*w,feetY);ctx.moveTo(fx+4*w,feetY-4*w);ctx.lineTo(fx+8*w,feetY);ctx.stroke();}}
  if(a.accessory==='scarf'){ctx.fillStyle=jacket;ctx.beginPath();ctx.moveTo(center-7*w,shoulder+2*w);ctx.lineTo(center+7*w,shoulder+2*w);ctx.lineTo(center+4*w,shoulder+27*w);ctx.lineTo(center,shoulder+21*w);ctx.lineTo(center-4*w,shoulder+27*w);ctx.closePath();ctx.fill();}
  ctx.restore();
 }
 function drawSpeechBubble(ctx,a){
  const text=String(a.speechText||'').trim();
  if(!text)return;
  const s=a.scale||1,h=(a.height||1)*s;
  const floor=a.y??(ctx.canvas.height-105),seated=['sit','drive','ride'].includes(a.pose),groundSeat=seated&&a.seat==='ground';
  const lying=a.pose==='lie'||a.pose==='sleep';
  const head=29*s*Math.min(1.12,Math.max(.88,Math.sqrt((a.height||1)*(a.weight||1))))*Math.max(.85,Math.min(1.15,Number(a.headScale)||1));
  const leg=57*h,torso=78*h;
  const hip=seated?floor-(groundSeat?12:32)*h:floor-leg;
  const shoulder=hip-torso,headY=shoulder-head-8;
  const targetY=lying?floor-head*1.5:headY-head*1.13;
  const mountedVehicle=(a.pose==='drive'||a.pose==='ride')&&!!a.vehicleType;
  const maxWidth=248,padding=12,font='bold 13px Tahoma',lineHeight=18,maxLines=3;
  const bubbleRect=(x,y,width,height,radius,fill,stroke)=>{ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,width,height,radius);else{ctx.moveTo(x+radius,y);ctx.arcTo(x+width,y,x+width,y+height,radius);ctx.arcTo(x+width,y+height,x,y+height,radius);ctx.arcTo(x,y+height,x,y,radius);ctx.arcTo(x,y,x+width,y,radius);ctx.closePath();}ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();};
  ctx.save();
  ctx.font=font;
  ctx.direction='rtl';
  const words=text.replace(/\s+/g,' ').split(' ');
  const lines=[];let line='';
  for(const word of words){
   const candidate=line?line+' '+word:word;
   if(ctx.measureText(candidate).width>maxWidth-padding*2&&line){lines.push(line);line=word;}
   else line=candidate;
  }
  if(line)lines.push(line);
  if(lines.length>maxLines){
   lines.length=maxLines;
   let last=lines[maxLines-1];
   while(last&&ctx.measureText(last+'…').width>maxWidth-padding*2)last=last.slice(0,-1);
   lines[maxLines-1]=last.replace(/[،؛,.\s]+$/,'')+'…';
  }
  const contentWidth=Math.max(92,...lines.map(value=>ctx.measureText(value).width));
  const width=Math.min(maxWidth,contentWidth+padding*2),height=lines.length*lineHeight+padding*2;
  // Dialogue is anchored to the actor's computed head position for every pose.
  // Vehicle speakers use a small rearward horizontal offset, never a fixed sky coordinate.
  const bubbleCenter=mountedVehicle?Math.max(width/2+8,Math.min(ctx.canvas.width-width/2-8,a.x+(a.profile==='right'?-1:1)*Math.min(132,width*.62))):a.x;
  const left=Math.max(8,Math.min(ctx.canvas.width-width-8,bubbleCenter-width/2));
  const top=Math.max(8,targetY-height-17);
  const tailX=Math.max(left+18,Math.min(left+width-18,a.x));
  const tailY=targetY;
  ctx.shadowColor='rgba(15,23,42,.22)';ctx.shadowBlur=9;ctx.shadowOffsetY=3;
  bubbleRect(left,top,width,height,12,'rgba(255,255,255,.97)','#0f766e');
  ctx.shadowColor='transparent';ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  ctx.fillStyle='#0f172a';ctx.font=font;ctx.textAlign='right';ctx.textBaseline='middle';ctx.direction='rtl';
  lines.forEach((value,index)=>ctx.fillText(value,left+width-padding,top+padding+lineHeight*(index+.5),width-padding*2));
  ctx.beginPath();ctx.moveTo(tailX-7,top+height-2);ctx.lineTo(tailX+7,top+height-2);ctx.lineTo(mountedVehicle?tailX:a.x,tailY);ctx.closePath();
  ctx.fillStyle='rgba(255,255,255,.97)';ctx.fill();ctx.strokeStyle='#0f766e';ctx.lineWidth=2;ctx.stroke();
  ctx.restore();
 }
 function create(canvas){
  const ctx=canvas.getContext('2d');
  if(!ctx) throw new Error('Canvas 2D در دسترس نیست.');
  const W=canvas.width, H=canvas.height, FLOOR=H-105;
  const actors=[]; let nextId=1;
  const animalPresets={
   fox:{kind:'animal',species:'fox',label:'روباه',x:W*.78,y:FLOOR,scale:1.05,bodyColor:'#ea580c',accentColor:'#fff7ed',pose:'stand',facing:'right',mood:'curious',speed:1},
   wolf:{kind:'animal',species:'wolf',label:'گرگ',x:W*.78,y:FLOOR,scale:1.08,bodyColor:'#64748b',accentColor:'#cbd5e1',pose:'stand',facing:'right',mood:'alert',speed:1},
   lion:{kind:'animal',species:'lion',label:'شیر',x:W*.78,y:FLOOR,scale:1.18,bodyColor:'#eab308',accentColor:'#78350f',pose:'stand',facing:'right',mood:'calm',speed:1},
   bear:{kind:'animal',species:'bear',label:'خرس',x:W*.78,y:FLOOR,scale:1.2,bodyColor:'#78350f',accentColor:'#b45309',pose:'stand',facing:'right',mood:'calm',speed:1},
   snake:{kind:'animal',species:'snake',label:'مار',x:W*.78,y:FLOOR,scale:1,bodyColor:'#16a34a',accentColor:'#bef264',pose:'stand',facing:'right',mood:'alert',speed:1},
   turtle:{kind:'animal',species:'turtle',label:'لاک‌پشت',x:W*.78,y:FLOOR,scale:1.05,bodyColor:'#15803d',accentColor:'#65a30d',pose:'walk',facing:'right',mood:'calm',speed:.6},
   eagle:{kind:'animal',species:'eagle',label:'عقاب',x:W*.78,y:FLOOR-95,scale:1.12,bodyColor:'#5c3a21',accentColor:'#fef08a',pose:'fly',facing:'right',mood:'alert',speed:1},
   bird:{kind:'animal',species:'bird',label:'پرنده',x:W*.78,y:FLOOR-75,scale:.92,bodyColor:'#0284c7',accentColor:'#fde047',pose:'fly',facing:'right',mood:'happy',speed:1},
   dog:{kind:'animal',species:'dog',label:'سگ',x:W*.78,y:FLOOR,scale:1.08,bodyColor:'#d97706',accentColor:'#fef3c7',pose:'stand',facing:'right',mood:'happy',speed:1},
   cat:{kind:'animal',species:'cat',label:'گربه',x:W*.78,y:FLOOR,scale:1.02,bodyColor:'#f97316',accentColor:'#ffedd5',pose:'stand',facing:'right',mood:'curious',speed:1},
   horse:{kind:'animal',species:'horse',label:'اسب',x:W*.78,y:FLOOR,scale:1.24,bodyColor:'#854d0e',accentColor:'#292524',pose:'stand',facing:'right',mood:'calm',speed:1},
   rabbit:{kind:'animal',species:'rabbit',label:'خرگوش',x:W*.78,y:FLOOR,scale:.98,bodyColor:'#f1f5f9',accentColor:'#fbcfe8',pose:'stand',facing:'right',mood:'curious',speed:1},
   sheep:{kind:'animal',species:'sheep',label:'گوسفند',x:W*.78,y:FLOOR,scale:1.08,bodyColor:'#f8fafc',accentColor:'#cbd5e1',pose:'stand',facing:'right',mood:'calm',speed:1},
   chicken:{kind:'animal',species:'chicken',label:'مرغ',x:W*.78,y:FLOOR,scale:.95,bodyColor:'#fef9c3',accentColor:'#dc2626',pose:'stand',facing:'right',mood:'alert',speed:1}
  };
  function add(type){
   const p=animalPresets[type]||presets[type]||presets.human;
   const humanSlots=[W*.61,W*.82,W*.39,W*.91,W*.25];
   const animalCount=actors.filter(item=>item.kind==='animal').length;
   const defaultX=p.kind==='animal'?W*(.18+.64*((animalCount%5)/4)):(p.x??humanSlots[actors.length%humanSlots.length]);
   const actor={...p,id:nextId++,x:defaultX,y:p.y??FLOOR,targetX:defaultX,scale:p.scale??1.65,pose:p.pose||'stand',facing:p.facing||p.profile||'right',phase:Math.random()*Math.PI*2,actionStarted:performance.now()/1000,character:{},...(p.kind==='animal'?{}:{kind:'human'})};
   if(actor.kind!=='animal'){actor.character={...p};}
   actors.push(actor); return actor.id;
  }
  function remove(id){const i=actors.findIndex(a=>a.id===Number(id));if(i>=0)actors.splice(i,1);}
  function cloneState(value){
   if(value===undefined)return undefined;
   return JSON.parse(JSON.stringify(value));
  }
  function update(id,patch){
   const a=actors.find(x=>x.id===Number(id)); if(!a||!patch||typeof patch!=='object')return false;
   const action=patch.action??patch.pose;
   if(typeof action==='string'&&action&&action!==a.pose){a.poseFromTransition=a.pose||'stand';a.pose=action;a.poseTransitionStarted=performance.now()/1000;a.actionStarted=a.poseTransitionStarted;}
   for(const k of ['x','y','targetX','scale','facing','shirt','hair','fur','bodyColor','accentColor','profile','mood','speed','species','eyeStyle','hairStyle','skinColor','hairColor','shirtColor','pantsColor','glasses','hat','hatStyle','stethoscope','height','weight','location','age','gender','faceShape','facialHair','facialHairColor','noseStyle','browStyle','mouthStyle','eyeColor','headScale','label','hideLabel','talking','speaking','speechText','vehicleType','seat','seatHeight','mountId','mountOffsetX','mountSeatOffset','mountPhase','travelDirection','motionIntensity','naviDesigned','outfitStyle','jacketColor','shoeColor','shoeStyle','hairVolume','accessory','shirtPattern']) if(patch[k]!==undefined)a[k]=patch[k];
   if(Object.prototype.hasOwnProperty.call(patch,'armTargets')){
    if(patch.armTargets&&typeof patch.armTargets==='object')a.armTargets=cloneState(patch.armTargets);
    else delete a.armTargets;
   }
   if(patch.character&&typeof patch.character==='object')a.character={...(a.character||{}),...cloneState(patch.character)};
   return true;
  }
  // A story snapshot is the complete cast state, not the abbreviated UI list.
  // This keeps identity, wardrobe, position, animal species, and interaction
  // targets intact when moving between authored scenes or restoring a take.
  function snapshot(){
   return {schema:'nava.character.stage.v1',width:W,height:H,actors:cloneState(actors)};
  }
  function restore(value){
   if(!value||value.schema!=='nava.character.stage.v1'||!Array.isArray(value.actors)||value.actors.length>40)return false;
   const restored=[];const ids=new Set();
   for(const source of value.actors){
    if(!source||!Number.isInteger(source.id)||source.id<1||ids.has(source.id)||!['human','animal'].includes(source.kind))return false;
    if(!Number.isFinite(source.x)||!Number.isFinite(source.y)||!Number.isFinite(source.scale)||source.scale<=0)return false;
    const actor=cloneState(source);
    if(actor.armTargets&&typeof actor.armTargets!=='object')return false;
    ids.add(actor.id);
    actor.phase=Number.isFinite(actor.phase)?actor.phase:0;
    actor.actionStarted=Number.isFinite(actor.actionStarted)?actor.actionStarted:performance.now()/1000;
    actor.character=actor.character&&typeof actor.character==='object'?actor.character:{};
    restored.push(actor);
   }
   actors.splice(0,actors.length,...restored);
   nextId=Math.max(0,...restored.map(actor=>actor.id))+1;
   return true;
  }
  // Apply only per-scene deltas to existing actor IDs. Actors are never
  // silently recreated, so a story cannot drift into a different character.
  function applyScene(scene){
   if(!scene||scene.schema!=='nava.character.scene.v1'||!Array.isArray(scene.actors))return {ok:false,applied:0,missing:[]};
   const missing=[];let applied=0;
   for(const item of scene.actors){
    if(!item||!Number.isInteger(Number(item.id))){missing.push(item?.id??null);continue;}
    const patch=item.state&&typeof item.state==='object'?item.state:item;
    if(update(item.id,patch))applied++;else missing.push(item.id);
   }
   return {ok:missing.length===0,applied,missing};
  }
  function rounded(x,y,w,h,r,fill,stroke){
   ctx.beginPath(); if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else{ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
   if(fill){ctx.fillStyle=fill;ctx.fill();} if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
  }
  function drawAnimal(a,t){
   if(typeof root.NavaAnimalFigureRenderer==='function'){
    root.NavaAnimalFigureRenderer(ctx,{x:a.x,y:a.y,scale:a.scale||1,pose:a.pose==='jump'?'leap':a.pose,facing:a.facing||'right',species:a.species,bodyColor:a.bodyColor||a.fur,accentColor:a.accentColor,mood:a.mood,phase:a.phase||t*4,time:t});
   }
   ctx.font='bold 10px Tahoma';ctx.textAlign='center';ctx.fillStyle='rgba(15,23,42,.78)';
   rounded(a.x-31,(a.y||FLOOR)-103,62,17,6,'rgba(15,23,42,.78)');
   ctx.fillStyle='#f8fafc';ctx.fillText(a.label||'حیوان',a.x,(a.y||FLOOR)-91);ctx.textAlign='start';
  }
  function draw(t,dt,compositionScale=1){
   const factor=Number.isFinite(compositionScale)?Math.max(.35,Math.min(1.25,compositionScale)):1;
   const drawX=new Map(),drawY=new Map();
   // Separate independent actors by object identity (not generated IDs) so
   // repeated/malformed IDs can never collapse two render positions into one.
   // The wider clearance accounts for the full articulated silhouette.
   const independent=actors.filter(actor=>!Number.isInteger(actor.mountId)).map(actor=>({actor,x:actor.x})).sort((a,b)=>a.x-b.x||a.actor.y-b.actor.y);
   const minActorGap=190,edge=100;
   if(independent.length){
    const center=independent.reduce((sum,item)=>sum+item.x,0)/independent.length;
    const span=(independent.length-1)*minActorGap;
    const start=Math.max(edge,Math.min(W-edge-span,center-span/2));
    independent.forEach((item,index)=>{
     const preferred=item.x;
     item.x=Math.max(start+index*minActorGap,preferred);
    });
    const overflow=independent[independent.length-1].x-(W-edge);
    if(overflow>0)for(const item of independent)item.x-=overflow;
    for(let i=independent.length-2;i>=0;i--)independent[i].x=Math.min(independent[i].x,independent[i+1].x-minActorGap);
    const underflow=edge-independent[0].x;
    if(underflow>0)for(const item of independent)item.x+=underflow;
    for(const item of independent)drawX.set(item.actor,item.x);
   }
   // Mounts and vehicles are painted first; their linked riders are always painted on top.
   const ordered=[...actors].sort((left,right)=>{
    const leftMounted=left.kind!=='animal'&&Number.isInteger(left.mountId)?1:0;
    const rightMounted=right.kind!=='animal'&&Number.isInteger(right.mountId)?1:0;
    return leftMounted-rightMounted||((left.y??FLOOR)-(right.y??FLOOR));
   });
   for(const source of ordered){
    const riderFactor=source.vehicleType==='horse'&&Number.isInteger(source.mountId)?Math.max(.7,factor):factor;
    const a={...source,scale:source.scale*(source.kind==='animal'?1:riderFactor)};
    const mount=Number.isInteger(source.mountId)?actors.find(item=>item.id===source.mountId&&item.kind==='animal'):null;
    const moving=a.pose==='walk'||a.pose==='run'||a.pose==='push',rate=(a.pose==='run'?8.5:4.2)*(a.speed||1);
    const travel=moving?Math.sin(t*(a.pose==='run'?1.5:.85)+a.phase)*(a.pose==='run'?30:18):0;
    if(mount){
     a.x=(drawX.get(mount)??mount.x)+(Number(source.mountOffsetX)||0);
     a.y=(drawY.get(mount)??mount.y)-(Number(source.mountSeatOffset)||(source.vehicleType==='horse'?72:28));
     a.mountPhase=mount.phase||0;
    }else a.x=(drawX.get(source)??source.x)+(moving?travel:0);
    // armTargets are absolute stage coordinates. Scale them around the rider's
    // body anchor with the same factor as the body, then follow any mount offset.
    if(source.armTargets&&source.kind!=='animal'){
     a.armTargets={};
     for(const side of ['left','right']){
      const point=source.armTargets[side];
      if(point&&Number.isFinite(point.x)&&Number.isFinite(point.y)){
       a.armTargets[side]={x:a.x+(point.x-source.x)*riderFactor,y:a.y+(point.y-source.y)*riderFactor};
      }
     }
    }
    if(a.kind==='animal'){
     if(['walk','run','jump'].includes(a.pose))source.phase=(Number(source.phase)||0)+dt*(a.speed||0)*6;
     a.phase=Number(source.phase)||0;
     drawAnimal(a,t);
    }else{
     const hasBubble=!!(a.talking&&a.speechText);
     drawStageHuman(ctx,a,t,!hasBubble);
     drawNaviDesignFinish(ctx,a,t);
     if(hasBubble)drawSpeechBubble(ctx,a);
    }
    drawX.set(source,a.x);drawY.set(source,a.y);
   }
  }
  // Return detached state for UI/story consumers; rendering continues to use the internal actor array.
  function list(){return cloneState(actors);}
  return Object.freeze({add,remove,update,draw,list,snapshot,restore,applyScene});
 }
 root.NavaStageHumanRenderer=drawStageHuman;
 root.NavaStageHumanPresets=Object.freeze(Object.fromEntries(Object.entries(presets).map(([key,value])=>[key,Object.freeze({...value})])));
 root.NavaCharacterStage=Object.freeze({create});
})(window);
