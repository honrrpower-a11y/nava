/* NAVA Canvas Scene Engine v2
 * Hierarchical scene graph, local transforms, gradients and compound forms.
 * Backward-compatible with v1 flat scenes. No SVG, eval, network, or image service.
 */
(function(root){
'use strict';
const MAX_NODES=500, MAX_COORD=5000, MAX_DEPTH=10;
const TYPES=new Set(['rect','roundRect','ellipse','circle','line','polygon','path','text','group','volume','taperedPath']);
const finite=n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=MAX_COORD;
function validate(scene){
 const errors=[], ids=new Set();let count=0;
 if(!scene||typeof scene!=='object'||!Array.isArray(scene.objects))return {ok:false,errors:['قرارداد صحنه باید objects داشته باشد.'],nodeCount:0};
 function visit(list,depth){
  if(depth>MAX_DEPTH){errors.push('عمق گروه‌بندی صحنه بیش از حد مجاز است.');return}
  if(!Array.isArray(list)){errors.push('اجزای گروه باید آرایه باشند.');return}
  list.forEach((o,i)=>{
   count++;
   if(count>MAX_NODES){errors.push('تعداد اجزای صحنه بیش از حد مجاز است.');return}
   if(!o||typeof o!=='object'||!TYPES.has(o.type)){errors.push('نوع جزء '+count+' پشتیبانی نمی‌شود.');return}
   if(!o.id||typeof o.id!=='string')errors.push('شناسهٔ جزء '+count+' الزامی است.');
   else if(ids.has(o.id))errors.push('شناسهٔ تکراری: '+o.id);else ids.add(o.id);
   if(o.z!==undefined&&!finite(o.z))errors.push('ترتیب لایهٔ '+count+' معتبر نیست.');
   if(o.opacity!==undefined&&(!finite(o.opacity)||o.opacity<0||o.opacity>1))errors.push('شفافیت جزء '+count+' معتبر نیست.');
   ['x','y','width','height','radius','radiusX','radiusY','angle','rotation','x1','y1','x2','y2','lineWidth'].forEach(k=>{if(o[k]!==undefined&&!finite(o[k]))errors.push('مقدار '+k+' در جزء '+count+' معتبر نیست.')});
   if(o.type==='group'){
    const t=o.transform||{};
    ['x','y','scaleX','scaleY','rotation'].forEach(k=>{if(t[k]!==undefined&&!finite(t[k]))errors.push('تبدیل گروه '+count+' معتبر نیست.')});
    if(t.scaleX===0||t.scaleY===0)errors.push('مقیاس گروه نمی‌تواند صفر باشد.');
    visit(o.children,depth+1);return;
   }
   if(o.type==='polygon'&&(!Array.isArray(o.points)||o.points.length<3||o.points.length>300||o.points.some(p=>!p||!finite(p.x)||!finite(p.y))))errors.push('نقاط چندضلعی '+count+' معتبر نیستند.');
   if(o.type==='path'&&(!Array.isArray(o.commands)||!o.commands.length||o.commands.length>300||o.commands.some(c=>!c||!['M','L','Q','C','Z'].includes(c.op)||!Array.isArray(c.p)||c.p.some(n=>!finite(n))||({M:2,L:2,Q:4,C:6,Z:0}[c.op]!==c.p.length))))errors.push('دستورهای مسیر '+count+' معتبر نیستند.');
   if(o.type==='ellipse'&&(!finite(o.radiusX)||!finite(o.radiusY)||o.radiusX<0||o.radiusY<0))errors.push('ابعاد بیضی '+count+' معتبر نیست.');
   if(o.type==='circle'&&(!finite(o.radius)||o.radius<0))errors.push('شعاع دایره '+count+' معتبر نیست.');
   if(o.type==='text'&&(typeof o.text!=='string'||o.text.length>300))errors.push('متن جزء '+count+' معتبر نیست.');
   if(o.fill!==undefined&&o.fill!==null&&typeof o.fill!=='string'&&!(o.fill&&typeof o.fill==='object'&&['linear','radial'].includes(o.fill.type)))errors.push('رنگ جزء '+count+' معتبر نیست.');
   if(o.fill&&typeof o.fill==='object'){
    const g=o.fill;
    ['x0','y0','x1','y1','r0','r1'].forEach(k=>{if(g[k]!==undefined&&!finite(g[k]))errors.push('مختصات گرادیان '+count+' معتبر نیست.')});
    if(!Array.isArray(g.stops)||g.stops.length<2||g.stops.length>12||g.stops.some(s=>!s||!finite(s.offset)||s.offset<0||s.offset>1||typeof s.color!=='string'))errors.push('توقف‌های گرادیان '+count+' معتبر نیستند.');
   }

   if(o.type==='taperedPath'){
    if(!Array.isArray(o.points)||o.points.length!==4||o.points.some(p=>!p||!finite(p.x)||!finite(p.y)))errors.push('مسیر منحنی باریک‌شونده '+count+' باید چهار نقطهٔ معتبر داشته باشد.');
    if(!finite(o.startWidth)||!finite(o.endWidth)||o.startWidth<=0||o.endWidth<=0||o.startWidth>240||o.endWidth>240)errors.push('ضخامت ابتدا و انتهای مسیر '+count+' معتبر نیست.');
   }
   if(o.type==='volume'){
    if(!Array.isArray(o.points)||o.points.length<3||o.points.length>120||o.points.some(p=>!p||!finite(p.x)||!finite(p.y)))errors.push('سیلوئت حجم '+count+' معتبر نیست.');
    if(!o.depth||!finite(o.depth.x)||!finite(o.depth.y)||(o.depth.x===0&&o.depth.y===0))errors.push('بردار عمق حجم '+count+' معتبر نیست.');
    if(o.frontFill!==undefined&&typeof o.frontFill!=='string'&&!(o.frontFill&&['linear','radial'].includes(o.frontFill.type)))errors.push('رنگ سطح جلویی حجم '+count+' معتبر نیست.');
    if(o.sideFill!==undefined&&typeof o.sideFill!=='string')errors.push('رنگ سطح جانبی حجم '+count+' معتبر نیست.');
    if(o.facets!==undefined&&(!Array.isArray(o.facets)||o.facets.length>24||o.facets.some(f=>!f||!Array.isArray(f.points)||f.points.length<3||f.points.length>80||f.points.some(p=>!p||!finite(p.x)||!finite(p.y))||(typeof f.fill!=='string'&&!(f.fill&&['linear','radial'].includes(f.fill.type))))))errors.push('وجه‌های نور و سایهٔ حجم '+count+' معتبر نیستند.');
   }
   if(o.shadow&&typeof o.shadow!=='object')errors.push('سایهٔ جزء '+count+' معتبر نیست.');
  });
 }
 visit(scene.objects,0);
 return {ok:errors.length===0,errors,nodeCount:count};
}
function makePaint(ctx,fill){
 if(typeof fill==='string')return fill;
 if(!fill||typeof fill!=='object')return '#777';
 let g;
 if(fill.type==='radial')g=ctx.createRadialGradient(fill.x0||0,fill.y0||0,fill.r0||0,fill.x1||0,fill.y1||0,fill.r1||100);
 else g=ctx.createLinearGradient(fill.x0||0,fill.y0||0,fill.x1===undefined?100:fill.x1,fill.y1||0);
 (fill.stops||[]).forEach(s=>g.addColorStop(s.offset,s.color));
 return g;
}
function roundedRect(ctx,x,y,w,h,r){
 if(typeof ctx.roundRect==='function'){ctx.roundRect(x,y,w,h,r);return}
 const q=Math.max(0,Math.min(r,Math.abs(w)/2,Math.abs(h)/2));
 ctx.moveTo(x+q,y);ctx.lineTo(x+w-q,y);ctx.quadraticCurveTo(x+w,y,x+w,y+q);
 ctx.lineTo(x+w,y+h-q);ctx.quadraticCurveTo(x+w,y+h,x+w-q,y+h);
 ctx.lineTo(x+q,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-q);
 ctx.lineTo(x,y+q);ctx.quadraticCurveTo(x,y,x+q,y);ctx.closePath();
}

function drawVolume(ctx,o){
 const pts=o.points,dx=o.depth.x,dy=o.depth.y;
 ctx.beginPath();
 pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
 for(let i=pts.length-1;i>=0;i--)ctx.lineTo(pts[i].x+dx,pts[i].y+dy);
 ctx.closePath();ctx.fillStyle=o.sideFill||'#263342';ctx.fill();
 ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();
 ctx.fillStyle=makePaint(ctx,o.frontFill||o.fill||'#778899');ctx.fill();
 if(o.facets&&o.facets.length){
  ctx.save();ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.clip();
  o.facets.forEach(f=>{ctx.beginPath();f.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=makePaint(ctx,f.fill);ctx.fill()});
  ctx.restore();
 }
 if(o.stroke){ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.strokeStyle=o.stroke;ctx.lineWidth=o.lineWidth||1;ctx.stroke()}
}
function drawTaperedPath(ctx,o){
 const [p0,p1,p2,p3]=o.points,steps=24,center=[];
 for(let i=0;i<=steps;i++){
  const t=i/steps,u=1-t;
  const x=u*u*u*p0.x+3*u*u*t*p1.x+3*u*t*t*p2.x+t*t*t*p3.x;
  const y=u*u*u*p0.y+3*u*u*t*p1.y+3*u*t*t*p2.y+t*t*t*p3.y;
  center.push({x,y,width:o.startWidth+(o.endWidth-o.startWidth)*t});
 }
 const left=[],right=[];
 center.forEach((p,i)=>{
  const before=center[Math.max(0,i-1)],after=center[Math.min(steps,i+1)];
  let tx=after.x-before.x,ty=after.y-before.y,len=Math.hypot(tx,ty)||1;
  const nx=-ty/len,ny=tx/len;
  left.push({x:p.x+nx*p.width/2,y:p.y+ny*p.width/2});
  right.push({x:p.x-nx*p.width/2,y:p.y-ny*p.width/2});
 });
 ctx.beginPath();
 left.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
 for(let i=right.length-1;i>=0;i--)ctx.lineTo(right[i].x,right[i].y);
 ctx.closePath();ctx.fillStyle=makePaint(ctx,o.fill||'#66513b');ctx.fill();
 if(o.stroke){ctx.strokeStyle=o.stroke;ctx.lineWidth=o.lineWidth||1;ctx.stroke()}
}
function paint(ctx,o){
 ctx.save();
 if(o.type==='group'){
  const t=o.transform||{};
  ctx.translate(t.x||0,t.y||0);
  if(t.rotation)ctx.rotate(t.rotation*Math.PI/180);
  ctx.scale(t.scaleX===undefined?1:t.scaleX,t.scaleY===undefined?1:t.scaleY);
  if(o.opacity!==undefined)ctx.globalAlpha*=Math.max(0,Math.min(1,o.opacity));
  const children=o.children.slice().sort((a,b)=>(a.z||0)-(b.z||0));
  children.forEach(child=>paint(ctx,child));
  ctx.restore();return;
 }
 if(o.opacity!==undefined)ctx.globalAlpha*=Math.max(0,Math.min(1,o.opacity));
 if(o.rotation){ctx.translate(o.x||0,o.y||0);ctx.rotate(o.rotation*Math.PI/180);ctx.translate(-(o.x||0),-(o.y||0))}
 ctx.fillStyle=makePaint(ctx,o.fill);ctx.strokeStyle=o.stroke||'transparent';ctx.lineWidth=o.lineWidth||1;
 ctx.lineCap=o.lineCap||'round';ctx.lineJoin=o.lineJoin||'round';
 if(Array.isArray(o.dash)&&typeof ctx.setLineDash==='function')ctx.setLineDash(o.dash);
 if(o.shadow){ctx.shadowColor=o.shadow.color||'rgba(0,0,0,.2)';ctx.shadowBlur=o.shadow.blur||0;ctx.shadowOffsetX=o.shadow.x||0;ctx.shadowOffsetY=o.shadow.y||0}
 if(o.type==='volume'){drawVolume(ctx,o);ctx.restore();return}
 if(o.type==='taperedPath'){drawTaperedPath(ctx,o);ctx.restore();return}
 ctx.beginPath();
 switch(o.type){
 case 'rect':ctx.rect(o.x,o.y,o.width,o.height);break;
 case 'roundRect':roundedRect(ctx,o.x,o.y,o.width,o.height,o.radius||12);break;
 case 'ellipse':ctx.ellipse(o.x,o.y,o.radiusX,o.radiusY,o.angle||0,0,Math.PI*2);break;
 case 'circle':ctx.arc(o.x,o.y,o.radius,0,Math.PI*2);break;
 case 'line':ctx.moveTo(o.x1,o.y1);ctx.lineTo(o.x2,o.y2);break;
 case 'polygon':o.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();break;
 case 'path':o.commands.forEach(c=>{const p=c.p;if(c.op==='M')ctx.moveTo(p[0],p[1]);else if(c.op==='L')ctx.lineTo(p[0],p[1]);else if(c.op==='Q')ctx.quadraticCurveTo(...p);else if(c.op==='C')ctx.bezierCurveTo(...p);else if(c.op==='Z')ctx.closePath()});break;
 case 'text':ctx.font=o.font||'bold 32px sans-serif';ctx.textAlign=o.align||'center';ctx.textBaseline=o.baseline||'middle';break;
 }
 if(o.type==='line'){ctx.strokeStyle=o.stroke||o.fill||'#222';ctx.stroke()}
 else if(o.type==='text'){ctx.fillText(o.text,o.x,o.y);if(o.stroke)ctx.strokeText(o.text,o.x,o.y)}
 else {if(o.fill!==null)ctx.fill();if(o.stroke)ctx.stroke()}
 ctx.restore();
}
function render(ctx,scene){
 const check=validate(scene);if(!check.ok)throw new Error(check.errors.join(' '));
 scene.objects.slice().sort((a,b)=>(a.z||0)-(b.z||0)).forEach(o=>paint(ctx,o));
 return {rendered:check.nodeCount,sceneId:scene.id||'untitled'};
}
root.NavaCanvasSceneEngine=Object.freeze({version:'2.0.0',validate,render});
})(window);
