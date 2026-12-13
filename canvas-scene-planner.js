/* NAVA semantic scene planner v1
 * Deterministic local semantic planner. It creates validated scene contracts; it does not call an LLM.
 */
(function(root){
'use strict';
const has=(s,re)=>re.test(s);
function plan(prompt){
 const text=String(prompt||'').trim();
 if(!text)return {ok:false,error:'موضوع تصویر خالی است.'};
 if(!has(text,/چراغ|آباژور|lamp|desk light/i))return {ok:false,error:'فعلاً طراح خودکار فقط مفهوم چراغ مطالعه/چراغ رومیزی را می‌شناسد.'};
 const desk=has(text,/میز|desk/i);
 const warm=has(text,/گرم|چوبی|wood|warm/i);
 const metal=has(text,/فلزی|metal|مشکی|black/i);
 const objects=[
  {id:'background',role:'environment',type:'rect',x:0,y:0,width:1000,height:1000,fill:warm?'#e7d2ad':'#eee5d3',z:0},
  {id:'desk-shadow',role:'support-shadow',type:'ellipse',x:500,y:835,radiusX:390,radiusY:45,fill:'#00000020',z:1},
 ];
 if(desk){
  objects.push({id:'desk-top',role:'support-surface',type:'roundRect',x:80,y:820,width:840,height:95,radius:18,fill:warm?'#8a6040':'#a17a55',z:2});
  objects.push({id:'desk-edge',role:'surface-edge',type:'rect',x:80,y:820,width:840,height:14,fill:'#bd8b5e',z:3});
 }
 const body=metal?'#283437':'#354c4b';
 objects.push(
  {id:'base-shadow',role:'object-base-shadow',type:'ellipse',x:500,y:810,radiusX:150,radiusY:22,fill:'#00000030',z:4},
  {id:'lamp-base',role:'lamp-base',type:'ellipse',x:500,y:790,radiusX:145,radiusY:28,fill:body,stroke:'#71817d',lineWidth:5,z:5},
  {id:'lamp-stem',role:'lamp-support',type:'line',x1:500,y1:785,x2:500,y2:390,stroke:body,lineWidth:28,z:6},
  {id:'lamp-joint',role:'articulation',type:'circle',x:500,y:390,radius:28,fill:'#d2a85e',stroke:'#795b2d',lineWidth:5,z:7},
  {id:'lamp-arm',role:'lamp-arm',type:'line',x1:500,y1:390,x2:620,y2:270,stroke:body,lineWidth:25,z:8},
  {id:'lamp-shade',role:'light-shade',type:'polygon',points:[{x:560,y:210},{x:720,y:210},{x:775,y:345},{x:520,y:345}],fill:metal?'#bdc4bd':'#d4a34e',stroke:'#805d2c',lineWidth:8,z:9},
  {id:'shade-rim',role:'shade-rim',type:'polygon',points:[{x:535,y:340},{x:760,y:340},{x:735,y:365},{x:555,y:365}],fill:'#fff0bd',z:10},
  {id:'light-beam',role:'illumination',type:'polygon',points:[{x:555,y:365},{x:735,y:365},{x:900,y:810},{x:100,y:810}],fill:'#f7d98a',opacity:.23,z:11},
  {id:'bulb-glow',role:'light-source',type:'ellipse',x:645,y:365,radiusX:95,radiusY:24,fill:'#fff2bd',opacity:.65,z:12}
 );
 return {ok:true,analysis:{subject:'چراغ مطالعه',environment:desk?'میز':'پس‌زمینهٔ ساده',style:warm?'گرم و چوبی':'تصویرسازی تمیز',relations:['چراغ روی سطح قرار دارد','پایه به بازوی چراغ متصل است','کلاهک در بالای بازو قرار دارد','پرتو نور از کلاهک به پایین می‌تابد']},scene:{id:'auto-lamp-scene',objects}};
}
root.NavaCanvasScenePlanner=Object.freeze({version:'1.0.0',plan});
})(window);
