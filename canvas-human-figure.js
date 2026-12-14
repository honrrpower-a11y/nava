/* Deterministic anatomical figure renderer for NAVI Canvas.
 * Coordinates are normalized to a 260 x 414 figure; x/y is the foot baseline.
 * Supported poses: run, walk, stand, wave. No external assets or SVG.
 */
(function(root){
'use strict';
function drawHumanFigure(ctx, options){
 options=options||{};
 const pose=['run','walk','stand','wave'].includes(options.pose)?options.pose:'stand';
 const facing=options.facing==='left'?-1:1;
 const scale=Math.max(.35,Math.min(2.4,Number(options.scale)||1));
 const skin=options.skin||'#bd8061',skinLight=options.skinLight||'#e3aa83';
 const shirt=options.shirt||'#287b72',shirtLight=options.shirtLight||'#54a99a';
 const pants=options.pants||'#263b57',pantsLight=options.pantsLight||'#496887';
 const shoe=options.shoes||'#e6e0d2',hair=options.hair||'#302a28';
 const outline=options.outline||'#282b30';
 let P={
 run:{head:[135,57],neck:[132,111],shoulderL:[105,139],shoulderR:[158,143],hipL:[113,257],hipR:[151,260],
  armL:[[105,145],[78,176],[58,158]],armR:[[158,147],[184,176],[170,198]],
  legL:[[116,258],[76,310],[48,270]],legR:[[150,260],[194,305],[236,344]]},
 walk:{head:[130,57],neck:[128,111],shoulderL:[101,140],shoulderR:[155,141],hipL:[111,257],hipR:[150,258],
  armL:[[103,145],[82,190],[69,229]],armR:[[155,145],[177,190],[190,229]],
  legL:[[115,258],[91,326],[82,397]],legR:[[149,258],[170,326],[181,397]]},
 stand:{head:[130,57],neck:[130,111],shoulderL:[101,140],shoulderR:[157,140],hipL:[111,258],hipR:[150,258],
  armL:[[103,145],[83,208],[78,267]],armR:[[155,145],[176,208],[181,267]],
  legL:[[116,258],[110,335],[108,397]],legR:[[148,258],[154,335],[158,397]]},
 wave:{head:[130,57],neck:[130,111],shoulderL:[101,140],shoulderR:[157,140],hipL:[111,258],hipR:[150,258],
  armL:[[103,145],[83,208],[78,267]],armR:[[155,145],[195,115],[207,68]],
  legL:[[116,258],[110,335],[108,397]],legR:[[148,258],[154,335],[158,397]]}
 }[pose];
 // NAVI may animate joints, but it must never detach a limb from the torso or pelvis.
 // Shoulder and hip anchors are owned by this renderer; only elbow/knee and wrist/ankle may vary.
 // All custom joints stay inside the local 260 x 414 figure and within plausible segment lengths.
 const validJoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=18&&p[0]<=242&&p[1]>=18&&p[1]<=410;
 const validSegment=(a,b,max)=>validJoint(b)&&Math.hypot(b[0]-a[0],b[1]-a[1])<=max;
 const articulated=(value,base,max1,max2)=>{
  if(!Array.isArray(value)||value.length!==3)return base;
  const [anchor,elbow,wrist]=value;
  if(!validJoint(anchor)||Math.hypot(anchor[0]-base[0][0],anchor[1]-base[0][1])>3)return base;
  if(!validSegment(base[0],elbow,max1)||!validSegment(elbow,wrist,max2))return base;
  return [base[0],elbow,wrist];
 };
 P.armL=articulated(options.leftArm,P.armL,132,112);
 P.armR=articulated(options.rightArm,P.armR,132,112);
 P.legL=articulated(options.leftLeg,P.legL,145,125);
 P.legR=articulated(options.rightLeg,P.legR,145,125);
 const mirror=p=>[130+(p[0]-130)*facing,p[1]];
 const pt=p=>mirror(p);
 const limb=(a,b,w1,w2,color,highlight)=>{
  a=pt(a);b=pt(b);const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
  const nx=-dy/len,ny=dx/len;
  ctx.beginPath();ctx.moveTo(a[0]+nx*w1/2,a[1]+ny*w1/2);
  ctx.quadraticCurveTo((a[0]+b[0])/2+nx*w1*.08,(a[1]+b[1])/2+ny*w1*.08,b[0]+nx*w2/2,b[1]+ny*w2/2);
  ctx.quadraticCurveTo(b[0]+nx*w2*.18,b[1]+ny*w2*.18,b[0]-nx*w2/2,b[1]-ny*w2/2);
  ctx.quadraticCurveTo((a[0]+b[0])/2-nx*w1*.08,(a[1]+b[1])/2-ny*w1*.08,a[0]-nx*w1/2,a[1]-ny*w1/2);
  ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2.2;ctx.stroke();
  ctx.beginPath();ctx.moveTo(a[0]+nx*w1*.12,a[1]+ny*w1*.12);ctx.quadraticCurveTo((a[0]+b[0])/2+nx*w1*.18,(a[1]+b[1])/2+ny*w1*.18,b[0]+nx*w2*.1,b[1]+ny*w2*.1);
  ctx.strokeStyle=highlight;ctx.lineWidth=Math.max(2,w2*.16);ctx.lineCap='round';ctx.stroke();
 };
 const joint=(p,r)=>{p=pt(p);ctx.beginPath();ctx.arc(p[0],p[1],r,0,Math.PI*2);ctx.fillStyle=skin;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=1.8;ctx.stroke()};
 const shoeShape=(ankle,dir)=>{const a=pt(ankle);ctx.save();ctx.translate(a[0],a[1]);ctx.rotate(dir*facing);ctx.beginPath();ctx.moveTo(-5,-7);ctx.quadraticCurveTo(10,-12,22,-4);ctx.quadraticCurveTo(39,1,39,9);ctx.quadraticCurveTo(36,15,4,13);ctx.quadraticCurveTo(-8,10,-5,-7);ctx.closePath();ctx.fillStyle=shoe;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2;ctx.stroke();ctx.beginPath();ctx.moveTo(0,8);ctx.quadraticCurveTo(18,12,37,8);ctx.strokeStyle='#8c8a83';ctx.lineWidth=2;ctx.stroke();ctx.restore()};
 const arm=(points,front)=>{
  const [s,e,w]=points;
  limb(s,e,front?22:19,front?15:13,skin,skinLight);joint(e,8);
  limb(e,w,14,10,skin,skinLight);joint(w,6);
  // Compact closed running fist; avoid detached finger strokes that read as extra hands.
  const h=pt(w);ctx.save();ctx.translate(h[0]+3*facing,h[1]+4);ctx.rotate(front?-.18*facing:.18*facing);
  const fist=ctx.createLinearGradient(-7,-7,8,8);fist.addColorStop(0,skinLight);fist.addColorStop(.55,skin);fist.addColorStop(1,'#8f5b49');
  ctx.beginPath();ctx.moveTo(-7,-5);ctx.quadraticCurveTo(-3,-10,4,-8);ctx.quadraticCurveTo(11,-5,9,2);ctx.quadraticCurveTo(7,9,-2,8);ctx.quadraticCurveTo(-10,6,-7,-5);ctx.closePath();
  ctx.fillStyle=fist;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=1.5;ctx.stroke();ctx.restore();
 };
 // Anchor x at the figure's horizontal center and y at its foot baseline.
 // Use finite checks rather than || so valid zero coordinates are preserved.
 const anchorX=Number.isFinite(Number(options.x))?Number(options.x):500;
 const anchorY=Number.isFinite(Number(options.y))?Number(options.y):850;
 ctx.save();ctx.translate(anchorX-130*scale,anchorY-414*scale);ctx.scale(scale,scale);
 ctx.save();
 // Soft contact shadow
 ctx.beginPath();ctx.ellipse(130,414,105,13,0,0,Math.PI*2);ctx.fillStyle='rgba(25,27,30,.18)';ctx.fill();
 // Rear leg and foot
 const rear=P.legL,front=P.legR;
 limb(rear[0],rear[1],42,28,pants,pantsLight);joint(rear[1],13);
 limb(rear[1],rear[2],25,17,pants,pantsLight);joint(rear[2],8);shoeShape(rear[2],Math.PI-.2);
 // Front leg
 limb(front[0],front[1],43,29,pants,pantsLight);joint(front[1],13);
 limb(front[1],front[2],26,17,pants,pantsLight);joint(front[2],8);shoeShape(front[2],.1);
 // Rear arm
 arm(P.armL,false);
 // Neck
 ctx.beginPath();ctx.moveTo(119,100);ctx.quadraticCurveTo(130,116,143,101);ctx.lineTo(146,139);ctx.quadraticCurveTo(130,151,113,138);ctx.closePath();ctx.fillStyle=skin;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2;ctx.stroke();
 // Torso silhouette: shoulder, rib cage, waist and pelvis form one continuous garment
 const lean=pose==='run'?8*facing:0;
 ctx.beginPath();ctx.moveTo(112+lean,128);ctx.quadraticCurveTo(130+lean,117,151+lean,130);
 ctx.quadraticCurveTo(171+lean,139,174+lean,170);ctx.quadraticCurveTo(179+lean,205,160+lean,244);
 ctx.quadraticCurveTo(157+lean,257,153+lean,267);ctx.quadraticCurveTo(130+lean,278,106+lean,266);
 ctx.quadraticCurveTo(101+lean,251,98+lean,231);ctx.quadraticCurveTo(86+lean,189,91+lean,157);
 ctx.quadraticCurveTo(96+lean,137,112+lean,128);ctx.closePath();
 const tg=ctx.createLinearGradient(90,130,178,250);tg.addColorStop(0,shirtLight);tg.addColorStop(.48,shirt);tg.addColorStop(1,'#173e43');
 ctx.fillStyle=tg;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2.5;ctx.stroke();
 // Fabric folds and shoulder seam
 ctx.beginPath();ctx.moveTo(105+lean,151);ctx.quadraticCurveTo(124+lean,166,145+lean,151);ctx.strokeStyle='rgba(235,255,245,.32)';ctx.lineWidth=3;ctx.stroke();
 ctx.beginPath();ctx.moveTo(109+lean,228);ctx.quadraticCurveTo(130+lean,237,157+lean,222);ctx.strokeStyle='rgba(12,35,39,.32)';ctx.lineWidth=3;ctx.stroke();
 // Front arm
 arm(P.armR,true);
 // Head, ear, face and hair
 const h=pt(P.head);
 ctx.beginPath();ctx.ellipse(h[0],h[1],27,34,.04,0,Math.PI*2);ctx.fillStyle=skin;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2.3;ctx.stroke();
 ctx.beginPath();ctx.ellipse(h[0]+23*facing,h[1]+5,6,9,0,0,Math.PI*2);ctx.fillStyle=skinLight;ctx.fill();ctx.stroke();
 // Hair cap and nape
 ctx.beginPath();ctx.moveTo(h[0]-27*facing,h[1]+1);ctx.quadraticCurveTo(h[0]-31*facing,h[1]-34,h[0]+1*facing,h[1]-37);
 ctx.quadraticCurveTo(h[0]+30*facing,h[1]-32,h[0]+27*facing,h[1]-3);
 ctx.quadraticCurveTo(h[0]+11*facing,h[1]-17,h[0]-2*facing,h[1]-13);
 ctx.quadraticCurveTo(h[0]-12*facing,h[1]-1,h[0]-27*facing,h[1]+1);ctx.closePath();ctx.fillStyle=hair;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2;ctx.stroke();
 // Face profile details
 ctx.beginPath();ctx.arc(h[0]+11*facing,h[1]+2,2.4,0,Math.PI*2);ctx.fillStyle='#24272a';ctx.fill();
 ctx.beginPath();ctx.moveTo(h[0]+18*facing,h[1]+12);ctx.quadraticCurveTo(h[0]+23*facing,h[1]+15,h[0]+17*facing,h[1]+17);ctx.strokeStyle='#70483d';ctx.lineWidth=1.5;ctx.stroke();
 // Small light accents on clothing
 ctx.beginPath();ctx.moveTo(117+lean,174);ctx.quadraticCurveTo(125+lean,182,133+lean,180);ctx.strokeStyle='rgba(255,255,255,.25)';ctx.lineWidth=2;ctx.stroke();
 ctx.restore();ctx.restore();
}
root.NavaHumanFigureRenderer=drawHumanFigure;
})(window);
