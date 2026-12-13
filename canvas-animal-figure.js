/* Species-aware local Canvas renderer for recognizable animal anatomy.
 * Coordinates are normalized to a 420 x 280 quadruped/bird figure.
 * No SVG, remote assets, or topic-specific scene templates.
 */
(function(root){
'use strict';
function drawAnimalFigure(ctx,options){
 options=options||{};
 const species=String(options.species||'wolf').toLowerCase();
 const bird=/bird|eagle|owl|duck|hen|chicken|پرنده|عقاب|جغد|اردک|مرغ/.test(species);
 const horse=/horse|اسب/.test(species),deer=/deer|stag|گوزن|آهو/.test(species);
 const feline=/cat|lion|tiger|گربه|شیر|ببر/.test(species),bear=/bear|خرس/.test(species);
 const fox=/fox|روباه/.test(species),rabbit=/rabbit|hare|خرگوش/.test(species);
 const facing=options.facing==='left'?-1:1,scale=Math.max(.35,Math.min(2.5,Number(options.scale)||1));
 const fur=options.fur||options.color||(horse?'#8a6045':deer?'#a8784f':bear?'#604b3d':feline?'#bd985f':fox?'#c8783e':'#78817c');
 const light=options.light||'#d5b18a',dark=options.dark||'#343536',belly=options.belly||'#d7c7ad',outline=options.outline||'#353638';
 const pose=['run','walk','stand','leap'].includes(options.pose)?options.pose:'stand';
 const limb=(a,b,w1,w2,color)=>{
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
  ctx.beginPath();ctx.moveTo(a[0]+nx*w1/2,a[1]+ny*w1/2);
  ctx.quadraticCurveTo((a[0]+b[0])/2+nx*w1*.08,(a[1]+b[1])/2+ny*w1*.08,b[0]+nx*w2/2,b[1]+ny*w2/2);
  ctx.quadraticCurveTo(b[0]+nx*w2*.18,b[1]+ny*w2*.18,b[0]-nx*w2/2,b[1]-ny*w2/2);
  ctx.quadraticCurveTo((a[0]+b[0])/2-nx*w1*.08,(a[1]+b[1])/2-ny*w1*.08,a[0]-nx*w1/2,a[1]-ny*w1/2);
  ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2.4;ctx.stroke();
 };
 const ellipse=(x,y,rx,ry,fill,rotation=0)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,rotation,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2.5;ctx.stroke()};
 ctx.save();ctx.translate((Number(options.x)||500)-210*scale*facing,(Number(options.y)||790)-145*scale);ctx.scale(scale*facing,scale);
 ctx.save();ctx.beginPath();ctx.ellipse(210,265,154,12,0,0,Math.PI*2);ctx.fillStyle='rgba(25,27,30,.17)';ctx.fill();
 if(bird){
  // A bird silhouette is built from a tapered body, breast, folded/raised wing,
  // neck, beak, tail and two scaled legs rather than a mammal body template.
  ellipse(205,145,112,61,fur,-.12);
  ctx.beginPath();ctx.moveTo(160,130);ctx.quadraticCurveTo(205,42,270,112);ctx.quadraticCurveTo(242,176,174,174);ctx.closePath();ctx.fillStyle=options.wing||dark;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=3;ctx.stroke();
  ctx.beginPath();ctx.moveTo(112,142);ctx.quadraticCurveTo(48,102,24,76);ctx.quadraticCurveTo(84,105,143,122);ctx.closePath();ctx.fillStyle=dark;ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(282,105);ctx.quadraticCurveTo(306,76,315,48);ctx.quadraticCurveTo(336,74,324,113);ctx.closePath();ctx.fillStyle=fur;ctx.fill();ctx.stroke();
  ellipse(311,105,30,34,fur,-.15);
  ctx.beginPath();ctx.moveTo(334,109);ctx.lineTo(382,121);ctx.lineTo(337,132);ctx.closePath();ctx.fillStyle=options.beak||'#d69a37';ctx.fill();ctx.stroke();
  ellipse(321,96,4,4,'#17191b');
  for(const x of [180,245]){limb([x,190],[x+2,238],9,6,options.legColor||'#b47b42');limb([x+2,238],[x+18,245],6,4,options.legColor||'#b47b42');}
 }else{
  const bodyY=horse?143:rabbit?151:157,bodyRX=horse?137:bear?130:122,bodyRY=horse?51:bear?76:62;
  // Tail is drawn behind the rump and has species-specific silhouette.
  ctx.beginPath();
  if(feline){ctx.moveTo(105,155);ctx.quadraticCurveTo(30,120,54,61);ctx.quadraticCurveTo(70,28,92,55);ctx.quadraticCurveTo(68,85,111,118)}
  else if(fox||rabbit){ctx.moveTo(103,158);ctx.quadraticCurveTo(34,125,18,161);ctx.quadraticCurveTo(52,205,111,177)}
  else if(horse||deer){ctx.moveTo(105,150);ctx.quadraticCurveTo(58,176,69,219);ctx.quadraticCurveTo(87,202,91,178)}
  else{ctx.moveTo(105,155);ctx.quadraticCurveTo(48,174,28,135);ctx.quadraticCurveTo(63,196,111,177)}
  ctx.closePath();ctx.fillStyle=options.tailColor||fur;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=3;ctx.stroke();
  // Rear legs first; knees/hocks and feet remain connected to the body.
  const gait=pose==='run'?[-24,22]:pose==='walk'?[-10,10]:pose==='leap'?[-38,35]:[0,0];
  const legColor=options.legs||fur;
  const legs=horse?[
   [[130,174],[118,220+gait[0]],[111,257]],[[166,176],[176,224+gait[1]],[183,257]],
   [[267,174],[276,221+gait[1]],[285,257]],[[294,171],[310,220+gait[0]],[320,257]]
  ]:[
   [[132,183],[116,222+gait[0]],[112,257]],[[166,183],[174,224+gait[1]],[180,257]],
   [[250,184],[260,223+gait[1]],[266,257]],[[278,180],[295,224+gait[0]],[302,257]]
  ];
  legs.forEach((p,i)=>{const width=horse?17:(bear?25:19);limb(p[0],p[1],width,width*.72,legColor);ellipse(p[1][0],p[1][1],width*.42,width*.42,legColor);limb(p[1],p[2],width*.72,width*.38,legColor);ellipse(p[2][0]+8,p[2][1]+2,horse?13:15,7,options.paw||dark);});
  // Main torso with shoulder and haunch masses gives the animal a continuous silhouette.
  ellipse(210,bodyY,bodyRX,bodyRY,fur,-.03);
  ellipse(145,bodyY+4,horse?58:bear?63:52,bodyRY*.88,fur,-.08);
  ellipse(270,bodyY+2,horse?50:bear?58:49,bodyRY*.92,fur,.06);
  // Neck rises from the shoulder; horses/deer have a longer, sloping neck.
  ctx.beginPath();
  if(horse||deer){ctx.moveTo(268,129);ctx.quadraticCurveTo(294,72,322,67);ctx.quadraticCurveTo(343,84,323,153);ctx.quadraticCurveTo(300,181,270,174)}
  else{ctx.moveTo(268,132);ctx.quadraticCurveTo(292,91,315,96);ctx.quadraticCurveTo(334,113,313,170);ctx.quadraticCurveTo(292,188,265,174)}
  ctx.closePath();ctx.fillStyle=fur;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=3;ctx.stroke();
  // Head and muzzle proportions vary by family: long equine muzzle, canine wedge,
  // feline short muzzle, or broad bear muzzle.
  const headX=horse||deer?329:fox?327:bear?323:315,headY=76;
  ellipse(headX,headY,horse?39:bear?43:34,horse?31:35,fur,.12);
  ctx.beginPath();
  if(horse){ctx.moveTo(344,82);ctx.quadraticCurveTo(388,89,397,111);ctx.quadraticCurveTo(371,132,339,106)}
  else if(feline||bear){ctx.moveTo(325,88);ctx.quadraticCurveTo(359,91,364,112);ctx.quadraticCurveTo(346,126,323,107)}
  else{ctx.moveTo(322,87);ctx.quadraticCurveTo(365,90,383,111);ctx.quadraticCurveTo(359,128,321,108)}
  ctx.closePath();ctx.fillStyle=options.muzzle||light;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2.5;ctx.stroke();
  // Ears, eyes and nose are the key species-recognition landmarks.
  if(rabbit){ctx.beginPath();ctx.ellipse(298,25,11,38,-.22,0,Math.PI*2);ctx.ellipse(326,23,10,35,.18,0,Math.PI*2);ctx.fillStyle=fur;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2.5;ctx.stroke()}
  else if(horse||deer){ctx.beginPath();ctx.moveTo(305,54);ctx.lineTo(299,12);ctx.quadraticCurveTo(321,25,320,58);ctx.moveTo(329,52);ctx.lineTo(343,15);ctx.quadraticCurveTo(348,41,340,62);ctx.strokeStyle=outline;ctx.lineWidth=5;ctx.stroke();ctx.fillStyle=fur;ctx.fill()}
  else if(feline||fox){ellipse(295,48,13,22,fur,-.35);ellipse(329,45,13,21,fur,.3);ctx.beginPath();ctx.moveTo(294,51);ctx.lineTo(297,30);ctx.lineTo(306,49);ctx.fillStyle=options.innerEar||'#b97876';ctx.fill()}
  else{ellipse(296,49,17,17,fur);ellipse(332,48,17,17,fur)}
  ellipse(headX+8,68,4.2,4.2,'#17191b');
  ctx.beginPath();ctx.ellipse(380,111,5,4,0,0,Math.PI*2);ctx.fillStyle=options.nose||dark;ctx.fill();
  if(deer){
   ctx.strokeStyle=options.antler||'#6d5540';ctx.lineWidth=5;ctx.lineCap='round';
   ctx.beginPath();ctx.moveTo(315,50);ctx.lineTo(300,19);ctx.lineTo(286,8);ctx.moveTo(300,19);ctx.lineTo(307,2);ctx.moveTo(337,50);ctx.lineTo(350,17);ctx.lineTo(364,7);ctx.moveTo(350,17);ctx.lineTo(345,1);ctx.stroke();
  }
  if(horse){ctx.beginPath();ctx.moveTo(290,54);ctx.quadraticCurveTo(267,90,282,133);ctx.strokeStyle=options.mane||dark;ctx.lineWidth=12;ctx.stroke()}
  if(feline){ctx.beginPath();ctx.moveTo(345,111);ctx.quadraticCurveTo(351,117,344,120);ctx.strokeStyle=outline;ctx.lineWidth=2;ctx.stroke()}
  if(fox){ctx.beginPath();ctx.moveTo(20,159);ctx.quadraticCurveTo(54,130,86,158);ctx.quadraticCurveTo(55,181,20,159);ctx.fillStyle=options.tailTip||'#f1e7d8';ctx.fill()}
 }
 ctx.restore();ctx.restore();
}
root.NavaAnimalFigureRenderer=drawAnimalFigure;
})(window);
