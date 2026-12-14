/* Character-aware human renderer layered over the anatomically connected base figure.
 * NAVI supplies identity and wardrobe descriptors; geometry remains deterministic and safe.
 * Canvas 2D only: no SVG, external assets, or network access.
 */
(function(root){
'use strict';
function drawHumanCharacter(ctx, options, baseRenderer){
 options=options||{};
 if(typeof baseRenderer!=='function')throw new Error('موتور پایه شخصیت انسانی در دسترس نیست.');
 const c=options.character||{};
 const body=String(c.body||'average').toLowerCase();
 const stature=String(c.stature||'average').toLowerCase();
 const widthFactor=({slim:.88,petite:.9,average:1,athletic:1.08,broad:1.16,heavy:1.22}[body]||1);
 const heightFactor=({short:.93,average:1,tall:1.07}[stature]||1);
 const x=Number.isFinite(Number(options.x))?Number(options.x):500;
 const y=Number.isFinite(Number(options.y))?Number(options.y):850;
 ctx.save();
 ctx.translate(x,y);ctx.scale(widthFactor,heightFactor);ctx.translate(-x,-y);
 baseRenderer(ctx,options);
 ctx.restore();

 // Identity details are drawn in scene coordinates, aligned to the base figure's anchor.
 const scale=Math.max(.35,Math.min(2.4,Number(options.scale)||1));
 const facing=options.facing==='left'?-1:1;
 const hx=x-130*scale*widthFactor+130*scale*widthFactor;
 const headX=x+(0)*facing, headY=y-357*scale*heightFactor;
 const hair=options.hair||'#302a28', outline=options.outline||'#282b30';
 ctx.save();ctx.translate(headX,headY);ctx.scale(scale*widthFactor,scale*heightFactor);
 const hairStyle=String(c.hairStyle||'short').toLowerCase();
 // Hair silhouettes extend beyond the fixed cap to create visibly distinct identities.
 if(hairStyle==='long'||hairStyle==='ponytail'){
  ctx.beginPath();ctx.moveTo(-24,-5);ctx.quadraticCurveTo(-38,18,-29,55);ctx.quadraticCurveTo(-22,69,-12,50);
  ctx.lineTo(-10,18);ctx.quadraticCurveTo(5,34,24,15);ctx.lineTo(26,-4);ctx.closePath();
  ctx.fillStyle=hair;ctx.strokeStyle=outline;ctx.lineWidth=2.2;ctx.fill();ctx.stroke();
 }
 if(hairStyle==='curly'){
  for(const p of [[-21,-22],[-9,-31],[5,-34],[19,-25],[27,-12],[-27,-8]]){
   ctx.beginPath();ctx.arc(p[0],p[1],9,0,Math.PI*2);ctx.fillStyle=hair;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=1.7;ctx.stroke();
  }
 }
 if(hairStyle==='bun'||hairStyle==='ponytail'){
  ctx.beginPath();ctx.arc(-27,-22,11,0,Math.PI*2);ctx.fillStyle=hair;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2;ctx.stroke();
 }
 const age=String(c.age||'adult').toLowerCase();
 if(age==='older'){
  ctx.strokeStyle='rgba(92,61,49,.72)';ctx.lineWidth=1.25;
  ctx.beginPath();ctx.moveTo(-17,9);ctx.quadraticCurveTo(-12,12,-7,9);ctx.moveTo(8,9);ctx.quadraticCurveTo(13,12,18,9);ctx.stroke();
  ctx.beginPath();ctx.arc(0,22,7,.15,Math.PI-.15);ctx.stroke();
 }
 const facialHair=String(c.facialHair||'none').toLowerCase();
 if(facialHair==='beard'||facialHair==='full'){
  ctx.beginPath();ctx.moveTo(-19,15);ctx.quadraticCurveTo(-18,39,0,42);ctx.quadraticCurveTo(19,39,19,15);ctx.quadraticCurveTo(12,27,0,27);ctx.quadraticCurveTo(-12,27,-19,15);ctx.closePath();
  ctx.fillStyle=hair;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=1.8;ctx.stroke();
 }else if(facialHair==='mustache'){
  ctx.beginPath();ctx.moveTo(-2,19);ctx.quadraticCurveTo(-13,12,-19,19);ctx.quadraticCurveTo(-11,28,-2,22);
  ctx.quadraticCurveTo(8,28,18,19);ctx.quadraticCurveTo(10,12,2,19);ctx.closePath();ctx.fillStyle=hair;ctx.fill();
 }
 ctx.restore();

 // Wardrobe overlays are semantic accessories, not replacements for the body silhouette.
 const clothing=String(c.clothing||'').toLowerCase();
 if(/chef|cook|آشپز/.test(clothing)){
  ctx.save();ctx.translate(x,y);ctx.scale(scale*widthFactor,scale*heightFactor);
  ctx.beginPath();ctx.moveTo(-22,-414-3);ctx.quadraticCurveTo(-25,-445,0,-448);ctx.quadraticCurveTo(25,-445,22,-414);ctx.closePath();
  ctx.fillStyle=options.shirtLight||'#f4f0e7';ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2.2;ctx.stroke();
  ctx.beginPath();ctx.moveTo(-18,-265);ctx.lineTo(18,-265);ctx.lineTo(25,-145);ctx.lineTo(-25,-145);ctx.closePath();
  ctx.fillStyle=c.apronColor||'#b94b38';ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2;ctx.stroke();
  ctx.beginPath();ctx.moveTo(-17,-265);ctx.lineTo(-29,-245);ctx.moveTo(17,-265);ctx.lineTo(29,-245);ctx.strokeStyle=options.shirtLight||'#f4f0e7';ctx.lineWidth=5;ctx.stroke();
  ctx.restore();
 }else if(/doctor|پزشک/.test(clothing)){
  ctx.save();ctx.translate(x,y);ctx.scale(scale*widthFactor,scale*heightFactor);
  ctx.beginPath();ctx.moveTo(-9,-270);ctx.lineTo(0,-250);ctx.lineTo(9,-270);ctx.lineTo(24,-145);ctx.lineTo(-24,-145);ctx.closePath();
  ctx.fillStyle='#f2f1e9';ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=2;ctx.stroke();
  ctx.restore();
 }
}
root.NavaHumanCharacterRenderer=drawHumanCharacter;
})(window);
