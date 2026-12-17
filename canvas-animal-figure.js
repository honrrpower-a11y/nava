/* NAVI multi-species animal renderer.
 * Hand-drawn Canvas 2D figures adapted from the supplied Animal Studio reference.
 * Each species has its own silhouette and facial landmarks; no SVG or image assets.
 */
(function(root){
'use strict';
function drawAnimalFigure(ctx,o){
 o=o||{};const species=o.species||'dog';\n const bird=species==='bird'||species==='eagle'||species==='chicken';\n const horse=species==='horse';\n const feline=species==='cat'||species==='lion';\n const s=Math.max(.45,Math.min(2.2,Number(o.scale)||1));
 const front=o.facing==='front',dir=o.facing==='left'?-1:1,body=o.bodyColor||o.fur||'#b7793b',accent=o.accentColor||'#f5e6cf';
 const mood=o.mood||'calm',phase=Number(o.phase)||0,pose=o.pose||'stand';
 const walk=pose==='walk'||pose==='run',step=walk?Math.sin(phase)*(pose==='run'?13:7):0;
 const flap=Math.sin(phase*1.4)*12,slither=Math.sin(phase*1.3)*8;
 const stroke='#493b32';
 const ell=(x,y,rx,ry,c,rot=0)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,rot,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();};
 const line=(x1,y1,x2,y2,c,w=5)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
 const path=(pts,c)=>{ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.closePath();ctx.fillStyle=c;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();};
 const face=(hx,hy,r,muzzle=accent)=>{
  ell(hx,hy,r,r*.9,body);if(muzzle)ell(front?hx:hx+dir*r*.48,hy+r*.25,front?r*.52:r*.52,r*.34,muzzle);
  const ex=hx+dir*r*.27,ey=hy-r*.12;
  if(front){ell(hx-r*.34,ey,3.2,3.8,'#171717');ell(hx+r*.34,ey,3.2,3.8,'#171717');}
  else ell(ex,ey,3.2,3.8,mood==='sleepy'?'#6b5548':'#171717');
  if(mood==='happy'){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.beginPath();ctx.arc(hx+dir*r*.52,hy+r*.55,5,0,Math.PI);ctx.stroke();}
  else if(mood==='alert'||mood==='curious'){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.beginPath();ctx.arc(ex,ey-5,5,Math.PI,Math.PI*2);ctx.stroke();}
  ell(front?hx:hx+dir*r*.91,hy+r*.27,3.8,2.8,'#30231d');
 };
 ctx.save();ctx.translate(Number(o.x)||400,Number(o.y)||490);ctx.scale(s*dir,s);
 ctx.fillStyle='rgba(15,23,42,.18)';ctx.beginPath();ctx.ellipse(0,4,58,9,0,0,Math.PI*2);ctx.fill();
 if(species==='snake'){
  ctx.strokeStyle=body;ctx.lineWidth=18;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-52,-10);ctx.quadraticCurveTo(-22,-30+slither*.5,8,-12-slither*.4);ctx.quadraticCurveTo(35,-5,53,-24);ctx.stroke();
  ell(58,-26,17,12,body);ell(64,-30,3,3,'#fff');ell(65,-30,1.5,2,'#111');
  line(73,-22,85,-20,'#e11d48',2);line(85,-20,90,-24,'#e11d48',1.5);line(85,-20,90,-16,'#e11d48',1.5);
 }else if(species==='turtle'){
  for(const x of [-20,18]){line(x,-12,x+step*.25,1,body,10);ell(x+step*.25,1,6,5,body);}
  ell(0,-24,36,26,accent);ctx.strokeStyle='#356b35';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-24,26,Math.PI,Math.PI*2);ctx.stroke();
  line(-20,-34,0,-12,'#477b3c',2);line(20,-34,0,-12,'#477b3c',2);
  ell(43,-24,13,12,body);ell(48,-28,2.5,2.5,'#111');
 }else if(species==='bird'||species==='eagle'||species==='chicken'){
  const flying=species!=='chicken',by=flying?-55+Math.sin(phase)*4:-24;
  ell(0,by,27,19,body,-.12);
  if(flying){path([[-7,by-5],[-28,by-31-flap],[-2,by-22],[19,by-8]],accent);path([[-22,by-1],[-45,by-14-flap*.7],[-34,by+9]],body);line(-5,by+14,-7,0,'#b77932',3);line(8,by+14,9,0,'#b77932',3);}
  else{path([[-8,by-4],[-28,by-28],[-2,by-19],[15,by-5]],accent);for(const x of [-8,8]){line(x,by+14,x,0,'#b77932',3);line(x,0,x+7,1,'#b77932',2);}path([[20,by-2],[34,by+3],[21,by+7]],'#d97706');}
  ell(22,by-18,14,13,species==='eagle'?'#f8f1df':body);path([[33,by-18],[49,by-14],[34,by-10]],'#eab308');ell(27,by-21,2.5,3,'#111');
  if(species==='eagle')path([[-22,by-3],[-42,by-18],[-38,by+7]],'#5b4636');
  if(species==='chicken'){ell(18,by-33,5,8,'#dc2626');ell(26,by-33,5,8,'#dc2626');}
 }else{
  // Head and muzzle proportions vary by family; silhouettes are specialized by species.\n  const bear=species==='bear',lion=species==='lion',rabbit=species==='rabbit',sheep=species==='sheep';
  const bodyW=horse?72:bear||lion?65:55,bodyH=bear?43:horse?34:35;
  if(species==='fox'||species==='wolf'){line(-bodyW*.45,-27,-bodyW*.9,-48,body,16);ell(-bodyW*.94,-49,12,10,accent);}
  else if(species==='cat'){ctx.strokeStyle=body;ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(-bodyW*.48,-27);ctx.quadraticCurveTo(-75,-55,-57,-72);ctx.stroke();}
  else if(horse){line(-bodyW*.48,-26,-60,-5,body,7);ell(-61,-3,6,10,accent);}else line(-bodyW*.48,-25,-57,-42,body,6);
  for(let i=0;i<4;i++){const lx=-bodyW*.36+i*bodyW*.24,sw=step*(i%2?-.7:.7),lw=bear?11:horse?7:8;line(lx,-15,lx+sw*.4,-2,body,lw);line(lx+sw*.4,-2,lx+sw,0,body,lw*.72);ell(lx+sw,0,horse?8:7,4,accent);}
  ell(0,-29,bodyW,bodyH,body);ell(-bodyW*.28,-25,bodyW*.42,bodyH*.88,body);
  if(sheep){for(let i=0;i<9;i++){const a=i/9*Math.PI*2;ell(Math.cos(a)*39,-30+Math.sin(a)*23,12,13,accent);}}
  if(lion){for(let i=0;i<14;i++){const a=i/14*Math.PI*2;ell(49+Math.cos(a)*20,-57+Math.sin(a)*21,11,12,accent);}ell(49,-57,23,22,accent);}
  if(horse){path([[27,-46],[43,-75],[62,-82],[58,-44]],body);line(35,-63,46,-84,accent,7);}
  const hx=horse?58:lion||bear?50:43,hy=horse?-66:-55,hr=horse?19:bear?23:lion?20:17;
  if(rabbit){ell(hx-8,-88,7,23,body,-.2);ell(hx+8,-89,7,25,body,.18);ell(hx-8,-88,3,16,'#eab3b3',-.2);ell(hx+8,-89,3,17,'#eab3b3',.18);}
  else if(species==='fox'||species==='wolf'||species==='cat'){path([[hx-12,hy-8],[hx-17,hy-34],[hx+1,hy-18]],body);path([[hx+5,hy-17],[hx+22,hy-35],[hx+19,hy-7]],body);}
  else if(species==='dog'){ell(hx-12,hy-11,9,18,accent,-.5);ell(hx+15,hy-11,9,18,accent,.5);}
  else if(bear){ell(hx-14,hy-15,9,9,body);ell(hx+14,hy-15,9,9,body);}
  face(hx,hy,hr,(horse||sheep)?accent:species==='fox'?'#fff1d9':accent);
  if(lion)ell(hx+dir*11,hy+8,9,7,'#f4c27a');
  if(species==='dog')ell(hx+dir*19,hy+8,12,8,accent);
  if(species==='cat'){ctx.strokeStyle='#f8fafc';ctx.lineWidth=1.5;for(let i=0;i<3;i++){line(hx+dir*10,hy+10+i*3,hx+dir*31,hy+7+i*5,'#f8fafc',1);}}
  if(species==='wolf')path([[hx+dir*15,hy+4],[hx+dir*34,hy+9],[hx+dir*16,hy+13]],accent);
  if(species==='fox')path([[hx+dir*12,hy+2],[hx+dir*39,hy+9],[hx+dir*13,hy+13]],accent);
  if(horse)ell(hx+dir*22,hy+9,4,3,'#30231d');
 }
 ctx.restore();
}
root.NavaAnimalFigureRenderer=drawAnimalFigure;
})(window);
