/* Identity, face and wardrobe layer for NAVI's deterministic Canvas human renderer.
 * Canvas 2D only. The base renderer owns anatomy and motion; this layer adds recognizable identity.
 */
(function(root){
'use strict';
function drawHumanCharacter(ctx, options, baseRenderer){
 options=options||{};
 if(typeof baseRenderer!=='function')throw new Error('موتور پایه شخصیت انسانی در دسترس نیست.');
 const c=options.character||{};
 const x=Number.isFinite(Number(options.x))?Number(options.x):500;
 const y=Number.isFinite(Number(options.y))?Number(options.y):850;
 const scale=Math.max(.35,Math.min(2.4,Number(options.scale)||1));
 const facing=options.facing==='left'?-1:1;
 const body=String(c.body||'average').toLowerCase();
 const widthFactor=({slim:.88,petite:.9,average:1,athletic:1.08,broad:1.16,heavy:1.22}[body]||1);
 const heightFactor=({short:.93,average:1,tall:1.07}[String(c.stature||'average').toLowerCase()]||1);
 ctx.save();ctx.translate(x,y);ctx.scale(widthFactor,heightFactor);ctx.translate(-x,-y);
 baseRenderer(ctx,options);ctx.restore();

 const hair=options.hair||'#302a28', outline=options.outline||'#282b30';
 const skin=options.skin||'#bd8061';
 const headX=x, headY=y-337*scale*heightFactor;
 ctx.save();ctx.translate(headX,headY);ctx.scale(scale*widthFactor,scale*heightFactor);
 // Face details: brows, paired eyes, iris highlights, nose and expression-specific mouth.
 const eyeStyle=String(c.eyeStyle||'natural').toLowerCase();
 const mood=String(c.mood||'friendly').toLowerCase();
 const eyeY=-2, eyeGap=10;
 [-1,1].forEach(side=>{
  const ex=side*eyeGap;
  ctx.strokeStyle=hair;ctx.lineWidth=eyeStyle==='soft'?1.5:2.1;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(ex-4,-9);ctx.quadraticCurveTo(ex,-12,ex+4,-9);ctx.stroke();
  ctx.beginPath();
  if(eyeStyle==='closed'){ctx.moveTo(ex-3,eyeY);ctx.quadraticCurveTo(ex,eyeY+2,ex+3,eyeY);ctx.stroke();}
  else {ctx.ellipse(ex,eyeY,eyeStyle==='wide'?3.3:2.5,eyeStyle==='wide'?4:2.8,0,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=1;ctx.stroke();ctx.beginPath();ctx.arc(ex+.4,eyeY,1.35,0,Math.PI*2);ctx.fillStyle='#24272a';ctx.fill();ctx.beginPath();ctx.arc(ex+.8,eyeY-1,0.55,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();}
 });
 ctx.beginPath();ctx.moveTo(0,1);ctx.quadraticCurveTo(facing*3,7,facing*1,9);ctx.strokeStyle='rgba(91,55,43,.72)';ctx.lineWidth=1.2;ctx.stroke();
 ctx.beginPath();
 if(mood==='sad'){ctx.moveTo(-5,19);ctx.quadraticCurveTo(0,14,5,19);}
 else if(mood==='surprised'){ctx.ellipse(0,19,2.7,3.8,0,0,Math.PI*2);}
 else if(mood==='serious'){ctx.moveTo(-5,18);ctx.lineTo(5,18);}
 else {ctx.moveTo(-6,17);ctx.quadraticCurveTo(0,24,6,17);}
 ctx.strokeStyle='#713f39';ctx.lineWidth=1.8;ctx.lineCap='round';ctx.stroke();

 const hairStyle=String(c.hairStyle||'short').toLowerCase();
 // Hair silhouette variants extend the base cap rather than hiding the face.
 if(['long','ponytail','bun'].includes(hairStyle)){
  ctx.beginPath();ctx.moveTo(-23,-10);ctx.quadraticCurveTo(-37,7,-31,39);ctx.quadraticCurveTo(-30,56,-19,59);
  ctx.lineTo(-14,22);ctx.quadraticCurveTo(0,29,18,17);ctx.lineTo(25,-8);ctx.closePath();
  ctx.fillStyle=hair;ctx.strokeStyle=outline;ctx.lineWidth=2;ctx.fill();ctx.stroke();
 }
 if(hairStyle==='curly'||hairStyle==='wavy'){
  const curls=hairStyle==='curly'?[[-22,-20],[-13,-29],[0,-32],[14,-28],[23,-17],[-27,-5],[27,-5]]:[[-20,-20],[-7,-29],[8,-30],[22,-18]];
  curls.forEach(p=>{ctx.beginPath();ctx.arc(p[0],p[1],hairStyle==='curly'?8:6,0,Math.PI*2);ctx.fillStyle=hair;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=1.4;ctx.stroke();});
 }
 if(hairStyle==='spiky'){
  ctx.beginPath();ctx.moveTo(-25,-8);ctx.lineTo(-24,-25);ctx.lineTo(-12,-19);ctx.lineTo(-5,-35);ctx.lineTo(4,-20);ctx.lineTo(17,-32);ctx.lineTo(19,-15);ctx.lineTo(27,-7);ctx.closePath();ctx.fillStyle=hair;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=1.8;ctx.stroke();
 }
 if(hairStyle==='bun'||hairStyle==='ponytail'){
  ctx.beginPath();ctx.arc(-27,-19,10,0,Math.PI*2);ctx.fillStyle=hair;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=1.8;ctx.stroke();
 }
 const facialHair=String(c.facialHair||'none').toLowerCase();
 if(['beard','full'].includes(facialHair)){
  ctx.beginPath();ctx.moveTo(-18,14);ctx.quadraticCurveTo(-23,37,0,42);ctx.quadraticCurveTo(23,37,18,14);ctx.quadraticCurveTo(10,27,0,26);ctx.quadraticCurveTo(-10,27,-18,14);ctx.closePath();ctx.fillStyle=hair;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=1.6;ctx.stroke();
 }else if(facialHair==='mustache'){
  ctx.beginPath();ctx.moveTo(-2,17);ctx.quadraticCurveTo(-13,10,-18,18);ctx.quadraticCurveTo(-10,25,-2,21);ctx.quadraticCurveTo(8,25,18,18);ctx.quadraticCurveTo(10,10,2,17);ctx.closePath();ctx.fillStyle=hair;ctx.fill();
 }
 // Glasses are drawn over the eyes and remain readable at the stage's normal scale.
 const glasses=String(c.glasses||options.glasses||'none').toLowerCase();
 if(glasses!=='none'&&glasses!=='false'){
  ctx.strokeStyle=options.glassesColor||'#303943';ctx.lineWidth=2;
  [-10,10].forEach(ex=>{ctx.beginPath();ctx.ellipse(ex,eyeY,7,5.5,0,0,Math.PI*2);ctx.stroke();});
  ctx.beginPath();ctx.moveTo(-3,eyeY);ctx.lineTo(3,eyeY);ctx.moveTo(-17,eyeY-1);ctx.lineTo(-23,eyeY-3);ctx.moveTo(17,eyeY-1);ctx.lineTo(23,eyeY-3);ctx.stroke();
 }
 const hat=String(c.hat||options.hat||'none').toLowerCase();
 if(hat==='cap'||hat==='chef'||hat==='doctor'){
  ctx.beginPath();ctx.ellipse(0,-29,25,7,0,Math.PI,Math.PI*2);ctx.lineTo(25,-27);ctx.quadraticCurveTo(5,-20,-22,-25);ctx.closePath();
  ctx.fillStyle=hat==='doctor'?'#f7f7f2':(options.hatColor||'#315b7a');ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2;ctx.stroke();
  if(hat==='chef'){ctx.beginPath();ctx.arc(-12,-37,10,0,Math.PI*2);ctx.arc(0,-42,12,0,Math.PI*2);ctx.arc(13,-36,10,0,Math.PI*2);ctx.fillStyle='#f7f7f2';ctx.fill();ctx.stroke();}
 }else if(hat==='wizard'){
  ctx.beginPath();ctx.moveTo(-23,-27);ctx.lineTo(0,-66);ctx.lineTo(24,-27);ctx.closePath();ctx.fillStyle='#51447f';ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2;ctx.stroke();
 }
 ctx.restore();

 // Profession-specific garments/accessories follow the same body anchor as the base figure.
 const clothing=String(c.clothing||'').toLowerCase();
 ctx.save();ctx.translate(x,y);ctx.scale(scale*widthFactor,scale*heightFactor);
 if(/chef|cook|آشپز/.test(clothing)){
  ctx.beginPath();ctx.moveTo(-22,-265);ctx.lineTo(22,-265);ctx.lineTo(27,-145);ctx.lineTo(-27,-145);ctx.closePath();ctx.fillStyle=c.apronColor||'#b94b38';ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2;ctx.stroke();
  ctx.beginPath();ctx.moveTo(-16,-262);ctx.lineTo(-16,-150);ctx.moveTo(16,-262);ctx.lineTo(16,-150);ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=2;ctx.stroke();
 }else if(/doctor|پزشک/.test(clothing)){
  ctx.beginPath();ctx.moveTo(-10,-270);ctx.lineTo(0,-251);ctx.lineTo(10,-270);ctx.lineTo(25,-145);ctx.lineTo(-25,-145);ctx.closePath();ctx.fillStyle='#f4f4ed';ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2;ctx.stroke();
  ctx.beginPath();ctx.moveTo(0,-248);ctx.lineTo(0,-160);ctx.strokeStyle='#b8c2c9';ctx.lineWidth=2;ctx.stroke();
  ctx.beginPath();ctx.arc(0,-175,3,0,Math.PI*2);ctx.fillStyle='#718096';ctx.fill();
  // Stethoscope tubing and chest piece.
  ctx.beginPath();ctx.moveTo(-14,-267);ctx.bezierCurveTo(-30,-238,-22,-210,-8,-207);ctx.bezierCurveTo(7,-204,12,-222,8,-237);ctx.strokeStyle='#263746';ctx.lineWidth=3;ctx.stroke();
  ctx.beginPath();ctx.arc(8,-237,5,0,Math.PI*2);ctx.fillStyle='#9aa8b2';ctx.fill();ctx.stroke();
 }else if(/mechanic|مکانیک/.test(clothing)){
  ctx.beginPath();ctx.moveTo(-20,-260);ctx.lineTo(20,-260);ctx.lineTo(25,-145);ctx.lineTo(-25,-145);ctx.closePath();ctx.fillStyle=c.overallsColor||'#d28a35';ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2;ctx.stroke();
  ctx.beginPath();ctx.rect(-8,-232,16,19);ctx.strokeStyle='#704c2d';ctx.lineWidth=2;ctx.stroke();
 }else if(/athlete|ورزشکار/.test(clothing)){
  ctx.beginPath();ctx.moveTo(-20,-260);ctx.lineTo(20,-260);ctx.lineTo(23,-145);ctx.lineTo(-23,-145);ctx.closePath();ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=2;ctx.stroke();
 }
 if(c.stethoscope||options.stethoscope){
  ctx.beginPath();ctx.moveTo(-13,-267);ctx.bezierCurveTo(-29,-235,-22,-207,-7,-205);ctx.bezierCurveTo(8,-203,12,-220,8,-236);ctx.strokeStyle='#263746';ctx.lineWidth=3;ctx.stroke();
  ctx.beginPath();ctx.arc(8,-236,5,0,Math.PI*2);ctx.fillStyle='#aab5bc';ctx.fill();ctx.strokeStyle=outline;ctx.stroke();
 }
 ctx.restore();
}
root.NavaHumanCharacterRenderer=drawHumanCharacter;
})(window);
