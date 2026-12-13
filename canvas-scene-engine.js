/* NAVA Canvas Scene Engine v1
 * Declarative, validated Canvas 2D scene contracts. No eval, SVG, network, or image service.
 */
(function(root){
'use strict';
const MAX_NODES=240, MAX_COORD=4000;
const TYPES=new Set(['rect','roundRect','ellipse','circle','line','polygon','path','text']);
function finite(n){return typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=MAX_COORD}
function validate(scene){
 const errors=[];
 if(!scene||typeof scene!=='object'||!Array.isArray(scene.objects))return {ok:false,errors:['قرارداد صحنه باید objects داشته باشد.']};
 if(scene.objects.length>MAX_NODES)return {ok:false,errors:['تعداد اجزای صحنه بیش از حد مجاز است.']};
 scene.objects.forEach((o,i)=>{
  if(!o||!TYPES.has(o.type)){errors.push('نوع جزء '+i+' پشتیبانی نمی‌شود.');return}
  if(!o.id||typeof o.id!=='string')errors.push('شناسهٔ جزء '+i+' الزامی است.');
  const nums=['x','y','width','height','radius','radiusX','radiusY','x1','y1','x2','y2','rotation','angle','lineWidth'];
  nums.forEach(k=>{if(o[k]!==undefined&&!finite(o[k]))errors.push('مقدار '+k+' در جزء '+i+' معتبر نیست.')});
  if(o.type==='ellipse'&&(!finite(o.radiusX)||!finite(o.radiusY)||o.radiusX<0||o.radiusY<0))errors.push('ابعاد بیضی '+i+' معتبر نیست.');
  if(o.type==='polygon'&&(!Array.isArray(o.points)||o.points.length<3||o.points.length>100||o.points.some(p=>!p||!finite(p.x)||!finite(p.y))))errors.push('نقاط چندضلعی '+i+' معتبر نیستند.');
  if(o.type==='path'&&(!Array.isArray(o.commands)||!o.commands.length||o.commands.length>120||o.commands.some(c=>!c||!['M','L','Q','C','Z'].includes(c.op)||!Array.isArray(c.p)||c.p.some(n=>!finite(n)))))errors.push('دستورهای مسیر '+i+' معتبر نیستند.');
  if(o.type==='text'&&(typeof o.text!=='string'||o.text.length>180))errors.push('متن جزء '+i+' معتبر نیست.');
  if(o.fill!==undefined&&typeof o.fill!=='string')errors.push('رنگ جزء '+i+' معتبر نیست.');
 });
 return {ok:errors.length===0,errors};
}
function paint(ctx,o){
 ctx.save();if(o.opacity!==undefined)ctx.globalAlpha=Math.max(0,Math.min(1,o.opacity));
 if(o.rotation){ctx.translate(o.x||0,o.y||0);ctx.rotate(o.rotation);ctx.translate(-(o.x||0),-(o.y||0))}
 ctx.fillStyle=o.fill||'#777';ctx.strokeStyle=o.stroke||'transparent';ctx.lineWidth=o.lineWidth||1;
 if(o.shadow){ctx.shadowColor=o.shadow.color||'rgba(0,0,0,.2)';ctx.shadowBlur=o.shadow.blur||0;ctx.shadowOffsetX=o.shadow.x||0;ctx.shadowOffsetY=o.shadow.y||0}
 ctx.beginPath();switch(o.type){
 case 'rect':ctx.rect(o.x,o.y,o.width,o.height);break;
 case 'roundRect':ctx.roundRect(o.x,o.y,o.width,o.height,o.radius||12);break;
 case 'ellipse':ctx.ellipse(o.x,o.y,o.radiusX,o.radiusY,o.angle||0,0,Math.PI*2);break;
 case 'circle':ctx.arc(o.x,o.y,o.radius,0,Math.PI*2);break;
 case 'line':ctx.moveTo(o.x1,o.y1);ctx.lineTo(o.x2,o.y2);break;
 case 'polygon':o.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();break;
 case 'path':o.commands.forEach(c=>{const p=c.p||[];if(c.op==='M')ctx.moveTo(...p);if(c.op==='L')ctx.lineTo(...p);if(c.op==='Q')ctx.quadraticCurveTo(...p);if(c.op==='C')ctx.bezierCurveTo(...p);if(c.op==='Z')ctx.closePath()});break;
 case 'text':ctx.font=o.font||'bold 32px sans-serif';ctx.textAlign=o.align||'center';ctx.textBaseline=o.baseline||'middle';ctx.fillText(o.text,o.x,o.y);break;
 }
 if(o.type==='line'){ctx.strokeStyle=o.stroke||o.fill||'#222';ctx.stroke()}else{if(o.fill!==null&&o.type!=='text')ctx.fill();if(o.stroke)ctx.stroke()}ctx.restore();
}
function render(ctx,scene){const check=validate(scene);if(!check.ok)throw new Error(check.errors.join(' '));const objects=scene.objects.slice().sort((a,b)=>(a.z||0)-(b.z||0));objects.forEach(o=>paint(ctx,o));return {rendered:objects.length,sceneId:scene.id||'untitled'};}
root.NavaCanvasSceneEngine=Object.freeze({version:'1.0.0',validate,render});
})(window);
