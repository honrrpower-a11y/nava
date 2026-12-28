(function(root){
'use strict';
const SCHEMA='nava.character.storyboard.v2';
const ENV=['kitchen','street','park','forest','mountain','farm','meadow','workshop','clinic','classroom','studio','home','beach','custom'];
const TYPES=['human','child','doctor','mechanic','chef','athlete','woman','older','dog','cat','fox','rabbit','chicken','wolf','lion','bear','snake','turtle','eagle','bird','horse','sheep'];
const ANIMALS=new Set(['dog','cat','fox','rabbit','chicken','wolf','lion','bear','snake','turtle','eagle','bird','horse','sheep']);
const POSES={human:new Set(['stand','walk','run','jump','sit','ride','drive','push','lie','sleep','wave']),animal:new Set(['stand','walk','run','jump'])};
const ASSETS=new Set(['car','suv-car','motorcycle','bicycle','scooter','tank','tractor','truck','bus','train','cart','wheelbarrow','stove','pan','pot','counter','table','chair','desk','computer','monitor','keyboard','book','whiteboard','plate','egg','cup','sink','toolbox','wrench','tree','house','bench','road','sign','plant','lamp','bed','door','window','box','rock','fence','generic']);
const finite=n=>typeof n==='number'&&Number.isFinite(n),clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),animal=t=>ANIMALS.has(t);

function extractJson(raw){
 let s=String(raw??'').trim();if(!s)throw new Error('پاسخ NAVI خالی است.');
 s=s.replace(/^\s*[\x60]{3}(?:json)?\s*/i,'').replace(/\s*[\x60]{3}$/,'').trim();
 try{return JSON.parse(s);}catch(_){}
 for(let start=0;start<s.length;start++){if(s[start]!=='{')continue;let d=0,q=false,e=false;
  for(let i=start;i<s.length;i++){const c=s[i];if(q){if(e){e=false;continue;}if(c==='\\'){e=true;continue;}if(c==='"')q=false;continue;}if(c==='"'){q=true;continue;}if(c==='{')d++;else if(c==='}'&&--d===0){try{return JSON.parse(s.slice(start,i+1));}catch(_){break;}}}
 }
 throw new Error('پاسخ NAVI به JSON معتبر تبدیل نشد.');
}
function unwrap(v){if(v?.story&&typeof v.story==='object')v=v.story;if(v?.plan&&typeof v.plan==='object')v=v.plan;return v;}
function normalizeAssetLayers(input){
 const p=unwrap(input);
 if(!p||typeof p!=='object'||!p.environment||!Array.isArray(p.environment.assets))return p;
 const vehicleTypes=new Set(['car','suv-car','motorcycle','bicycle','scooter','tank','tractor','truck','bus','train']);
 const back=new Set(['back','background','behind','rear','backdrop','background-layer']);
 const front=new Set(['front','foreground','in-front','frontmost','foreground-layer','vehicle']);
 const streetVehicles=new Set(['car','suv-car','truck','bus','motorcycle','bicycle','scooter','tank','tractor','train']);
 const roadWheelY=a=>a.type==='motorcycle'||a.type==='bicycle'||a.type==='scooter'?.68:a.type==='tractor'?.78:a.type==='train'?.86:a.type==='tank'?.78:.82;
 const assets=p.environment.assets.map(asset=>{
  if(!asset||typeof asset!=='object')return asset;
  const raw=typeof asset.layer==='string'?asset.layer.trim().toLowerCase().replace(/[ _]+/g,'-'):'';
  let layer;
  if(back.has(raw))layer='back';
  else if(front.has(raw))layer='front';
  else if(raw==='mid'||raw==='middle'||raw==='midground'||raw==='auto'||raw==='automatic'||!raw)layer=vehicleTypes.has(asset.type)?'front':'back';
  else layer=vehicleTypes.has(asset.type)?'front':'back';
  const grounded=p.environment.base==='street'&&streetVehicles.has(asset.type);
  // Buildings are anchored to the sidewalk/ground plane, never to NAVI's guessed floating y.
  const groundedHouse=asset.type==='house';
  const groundY=p.environment.base==='street'?424:455;
  return {...asset,...(grounded?{y:clamp(520-asset.h*roadWheelY(asset),0,600-asset.h)}:{}),...(groundedHouse?{y:clamp(groundY-asset.h,0,600-asset.h)}:{}),layer};
 });
 return {...p,environment:{...p.environment,assets}};
}
function normalizeCastTypes(input){
 const p=unwrap(input);
 if(!p||typeof p!=='object'||!Array.isArray(p.cast))return p;
 const aliases={
  man:'human',male:'human',adult_man:'human','adult-man':'human',person:'human',adult:'human',driver:'human',rider:'human',worker:'human',
  woman:'woman',female:'woman',adult_woman:'woman','adult-woman':'woman',
  boy:'child',girl:'child',kid:'child',teen:'child',teenager:'child',
  senior:'older',elderly:'older',old_man:'older','old-man':'older',old_woman:'older','old-woman':'older',
  cook:'chef',cooker:'chef',physician:'doctor',medic:'doctor',technician:'mechanic',
  puppy:'dog',kitten:'cat',horse_rider:'human'
 };
 const known=new Set(TYPES);
 const cast=p.cast.map((person,index)=>{
  if(!person||typeof person!=='object')return person;
  const raw=typeof person.type==='string'?person.type.trim().toLowerCase().replace(/[\s-]+/g,'_'):'';
  const alias=aliases[raw]||aliases[raw.replace(/_/g,'-')];
  const species=typeof person.species==='string'?person.species.trim().toLowerCase(): '';
  const type=known.has(raw)?raw:(known.has(species)?species:(alias||'human'));
  const label=typeof person.label==='string'&&person.label.trim()?person.label.trim().slice(0,32):
   (typeof person.role==='string'&&person.role.trim()?person.role.trim().slice(0,32):(type==='human'?'شخصیت '+(index+1):type));
  return {...person,type,label};
 });
 return {...p,cast};
}
function validatePlan(input){
 const p=normalizeAssetLayers(normalizeCastTypes(input));
 if(!p||typeof p!=='object'||Array.isArray(p)||p.schema!==SCHEMA)throw new Error('ساختار داستان NAVI با نسخه جدید سازگار نیست.');
 if(typeof p.title!=='string'||!p.title.trim()||p.title.length>90||typeof p.premise!=='string'||!p.premise.trim()||p.premise.length>600)throw new Error('عنوان یا خلاصه داستان ناقص است.');
 const env=p.environment;if(!env||typeof env!=='object'||!ENV.includes(env.base))throw new Error('محیط داستان معتبر نیست.');
 if(!Array.isArray(p.cast)||p.cast.length<1||p.cast.length>4)throw new Error('تعداد شخصیت‌ها باید بین یک تا چهار نفر باشد.');
 if(!Array.isArray(env.assets)||env.assets.length>16)throw new Error('فهرست اشیای صحنه معتبر نیست.');
 const assetIds=new Set();
 for(const a of env.assets){if(!a||typeof a.id!=='string'||!a.id.trim()||assetIds.has(a.id))throw new Error('شناسه شیء صحنه خالی یا تکراری است.');assetIds.add(a.id);
  if(!ASSETS.has(a.type))throw new Error('نوع شیء پشتیبانی نمی‌شود: '+String(a.type));
  if(![a.x,a.y,a.w,a.h].every(finite)||a.w<18||a.h<12||a.w>760||a.h>520||a.x<0||a.y<0||a.x+a.w>800||a.y+a.h>600)throw new Error('ابعاد یا جایگاه شیء '+a.id+' خارج از بوم ۸۰۰×۶۰۰ است.');
  if(a.layer!==undefined&&!['back','front'].includes(a.layer))throw new Error('لایه شیء '+a.id+' معتبر نیست.');
 }
 for(const a of p.cast){if(!a||!TYPES.includes(a.type)||typeof a.label!=='string'||!a.label.trim()||a.label.length>32)throw new Error('مشخصات یکی از شخصیت‌ها معتبر نیست.');
  if(!finite(a.x)||!finite(a.y)||a.x<60||a.x>740||a.y<250||a.y>570)throw new Error('مختصات شخصیت '+a.label+' معتبر نیست.');
  if(a.outfitStyle!==undefined&&!['solid','jacket','coat'].includes(a.outfitStyle))throw new Error('سبک لباس شخصیت '+a.label+' معتبر نیست.');
  if(a.shoeStyle!==undefined&&!['sneaker','boot','formal','sandal'].includes(a.shoeStyle))throw new Error('نوع کفش شخصیت '+a.label+' معتبر نیست.');
  if(a.shirtPattern!==undefined&&!['solid','stripe'].includes(a.shirtPattern))throw new Error('طرح لباس شخصیت '+a.label+' معتبر نیست.');
  if(a.accessory!==undefined&&!['none','scarf','necklace'].includes(a.accessory))throw new Error('اکسسوری شخصیت '+a.label+' معتبر نیست.');
  for(const key of ['jacketColor','shoeColor'])if(a[key]!==undefined&&(typeof a[key]!=='string'||!/^#[0-9a-f]{6}$/i.test(a[key])))throw new Error('رنگ '+key+' برای '+a.label+' معتبر نیست.');
  if(a.hairVolume!==undefined&&(!finite(a.hairVolume)||a.hairVolume<.8||a.hairVolume>1.3))throw new Error('حجم موی شخصیت '+a.label+' معتبر نیست.');
  if(a.vehicleType!==undefined&&!['car','suv-car','motorcycle','bicycle','scooter','tank','tractor','truck','bus','horse'].includes(a.vehicleType))throw new Error('نوع وسیله برای '+a.label+' معتبر نیست.');
 }
 if(!Array.isArray(p.scenes)||p.scenes.length<3||p.scenes.length>6)throw new Error('داستان باید سه تا شش صحنه داشته باشد.');
 const sceneIds=new Set();
 for(let n=0;n<p.scenes.length;n++){const s=p.scenes[n];if(!s||typeof s.id!=='string'||!s.id.trim()||sceneIds.has(s.id))throw new Error('شناسه صحنه خالی یا تکراری است.');sceneIds.add(s.id);
  if(typeof s.title!=='string'||!s.title.trim()||s.title.length>64||typeof s.purpose!=='string'||!s.purpose.trim()||s.purpose.length>180)throw new Error('عنوان یا کارکرد روایی صحنه '+(n+1)+' ناقص است.');
  if(!finite(s.duration)||s.duration<2||s.duration>12||typeof s.dialogue!=='string'||!s.dialogue.trim()||s.dialogue.length>360)throw new Error('مدت یا گفت‌وگوی صحنه '+(n+1)+' معتبر نیست.');
  if(!['day','dawn','sunset','night'].includes(s.timeOfDay))throw new Error('زمان روز صحنه '+(n+1)+' معتبر نیست.');
  if(!Array.isArray(s.actors)||s.actors.length!==p.cast.length)throw new Error('همه شخصیت‌ها باید در هر صحنه دقیقاً یک‌بار حضور داشته باشند.');
  if(s.speaker!==undefined&&(!Number.isInteger(s.speaker)||s.speaker<0||s.speaker>=p.cast.length||animal(p.cast[s.speaker].type)))throw new Error('گوینده صحنه '+(n+1)+' معتبر نیست.');
  const seen=new Set();for(const a of s.actors){if(!a||!Number.isInteger(a.index)||a.index<0||a.index>=p.cast.length||seen.has(a.index))throw new Error('شناسه شخصیت در صحنه '+(n+1)+' تکراری یا ناشناخته است.');seen.add(a.index);
   if(!POSES[animal(p.cast[a.index].type)?'animal':'human'].has(a.pose))throw new Error('حرکت '+String(a.pose)+' برای '+p.cast[a.index].label+' پشتیبانی نمی‌شود.');
   if(a.interactionAssetId!==undefined&&!assetIds.has(a.interactionAssetId))throw new Error('شیء هدف تعامل در صحنه '+(n+1)+' وجود ندارد.');
   if(['drive','ride','push'].includes(a.pose)){const riderHorse=a.pose==='ride'&&p.cast[a.index].vehicleType==='horse'&&p.cast.some((v,i)=>i!==a.index&&v.type==='horse');if(!riderHorse&&!a.interactionAssetId)throw new Error('برای حرکت '+a.pose+' باید شیء هدف فیزیکی مشخص شود.');if(riderHorse&&a.interactionAssetId)throw new Error('برای اسب‌سواری رابطه باید به اسب واقعی متصل باشد، نه وسیله جایگزین.');if(!riderHorse&&!['left','right'].includes(p.cast[a.index].profile))throw new Error('شخصیت سواره یا راننده باید نیم‌رخ left/right داشته باشد.');if(!riderHorse){const target=env.assets.find(v=>v.id===a.interactionAssetId),valid=a.pose==='drive'?['car','suv-car','truck','bus','tank','tractor','train'].includes(target?.type):a.pose==='ride'?['motorcycle','bicycle','scooter'].includes(target?.type):['cart','wheelbarrow'].includes(target?.type);if(!valid)throw new Error('نوع وسیله با حرکت فیزیکی شخصیت در صحنه '+(n+1)+' مطابقت ندارد.');const declared=p.cast[a.index].vehicleType;if(declared&&declared!==target.type)throw new Error('نوع وسیله شخصیت با شیء واقعی صحنه یکسان نیست.');}}
   if(a.x!==undefined&&(!finite(a.x)||a.x<60||a.x>740))throw new Error('مختصات افقی بازیگر نامعتبر است.');
   if(a.y!==undefined&&(!finite(a.y)||a.y<250||a.y>570))throw new Error('مختصات عمودی بازیگر نامعتبر است.');
  }
  if(s.boardText!==undefined&&(typeof s.boardText!=='string'||s.boardText.length>100))throw new Error('متن تخته بیش از حد طولانی است.');
  if(s.assetChanges!==undefined&&(!Array.isArray(s.assetChanges)||s.assetChanges.length>16||s.assetChanges.some(c=>!c||!assetIds.has(c.id)||typeof c.state!=='string'||c.state.length>40)))throw new Error('تغییر وضعیت اشیای صحنه نامعتبر است.');
 }
 return p;
}
function round(c,x,y,w,h,r,fill,stroke){c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else{c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}}
function line(c,x,y,X,Y,color,width=4){c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.moveTo(x,y);c.lineTo(X,Y);c.stroke();}
function oval(c,x,y,rx,ry,fill,stroke){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=3;c.stroke();}}
function wheel(c,x,y,r){oval(c,x,y,r,r,'#17212b','#d1d5db');oval(c,x,y,r*.62,r*.62,'#64748b','#cbd5e1');for(let i=0;i<8;i++){const a=i*Math.PI/4;line(c,x,y,x+Math.cos(a)*r*.58,y+Math.sin(a)*r*.58,'#dbeafe',2);}}
function drawVehicleMotion(ctx,vehicles,time){
 if(!Array.isArray(vehicles))return;
 for(const v of vehicles){
  if(!v||!finite(v.x)||!finite(v.y)||!finite(v.w)||!finite(v.h))continue;
  const x=v.x,y=v.y,w=v.w,h=v.h,t=v.type;
  let wheels=[];
  if(['car','suv-car','truck','bus'].includes(t))wheels=[[x+w*.24,y+h*.82,h*.19],[x+w*.76,y+h*.82,h*.19]];
  else if(['motorcycle','bicycle','scooter'].includes(t)){if(t==='scooter'){const fit=.82,cx=x+w*.5,midY=y+h*.5,fx=px=>cx+(px-cx)*fit,fy=py=>midY+(py-midY)*fit,r=h*.22*fit;wheels=[[fx(x+w*.18),fy(y+h*.68),r],[fx(x+w*.82),fy(y+h*.68),r]];}else{const r=h*.30,cy=y+h*.68;wheels=[[x+w*.18,cy,r],[x+w*.82,cy,r]];}}
  else if(t==='tractor')wheels=[[x+w*.25,y+h*.70,h*.27],[x+w*.76,y+h*.78,h*.17]];
  else if(t==='tank'){for(let i=0;i<7;i++)wheels.push([x+w*(.15+i*.105),y+h*.78,h*.09]);}
  else if(t==='train')wheels=[[x+w*.24,y+h*.86,h*.12],[x+w*.72,y+h*.86,h*.12]];
  for(const [cx,cy,r] of wheels){
   ctx.save();ctx.translate(cx,cy);ctx.fillStyle='#101820';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();
   ctx.strokeStyle='#647887';ctx.lineWidth=Math.max(2,r*.10);ctx.stroke();
   ctx.fillStyle='#c8d4dc';ctx.beginPath();ctx.arc(0,0,r*.62,0,Math.PI*2);ctx.fill();
   ctx.save();ctx.rotate(v.moving===true?time*11*(finite(v.speed)?v.speed:1):0);
   ctx.strokeStyle='#33434e';ctx.lineWidth=Math.max(2,r*.13);ctx.lineCap='round';
   for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(a)*r*.56,Math.sin(a)*r*.56);ctx.stroke();}
   ctx.restore();ctx.fillStyle='#1d272e';ctx.beginPath();ctx.arc(0,0,r*.15,0,Math.PI*2);ctx.fill();ctx.restore();
  }
 }
}
function backdrop(c,base,description=''){
 const p={kitchen:['#e8d9c2','#c9a982','#9a7652'],street:['#9bd4ef','#dcecf4','#687783'],park:['#9dd9f3','#b7dfaa','#4d8052'],forest:['#a9d8e8','#729b66','#31583d'],mountain:['#a9d6ec','#a8b8b2','#667b78'],farm:['#a8d9ed','#d5d39a','#788a49'],meadow:['#a8dded','#d7e8a7','#6c9b57'],workshop:['#8496a7','#64748b','#394b5e'],clinic:['#c4e7ef','#e2f0f3','#8aa7b0'],classroom:['#b8d7e8','#e7d6b8','#a78b69'],studio:['#34465b','#253448','#182537'],home:['#e9d8c2','#c7ad8c','#82664c'],beach:['#8fd4ec','#f0dfb0','#d3b77b'],custom:['#a7c7d7','#d6d2c6','#7c8a83']}[base]||['#a7c7d7','#d6d2c6','#7c8a83'];
 const g=c.createLinearGradient(0,0,0,600);g.addColorStop(0,p[0]);g.addColorStop(.72,p[1]);g.addColorStop(1,p[2]);c.fillStyle=g;c.fillRect(0,0,800,600);
 if(['kitchen','workshop','clinic','classroom','studio','home'].includes(base)){c.fillStyle=base==='workshop'?'#64748b':'#f1e7d7';c.fillRect(0,0,800,430);c.fillStyle=base==='workshop'?'#475569':'#d6c6b0';c.fillRect(0,430,800,170);line(c,0,430,800,430,'rgba(71,85,105,.45)',3);
  if(base==='kitchen'){for(let x=55;x<740;x+=170)round(c,x,65,145,145,7,'#c7a77e','#8b6b4c');round(c,35,330,730,28,5,'#8b6545','#5f4633');round(c,45,358,710,72,5,'#b68b61','#76553b');}
  if(base==='classroom')round(c,250,70,420,210,8,'#285d59','#164e48');if(base==='clinic')round(c,75,80,170,145,10,'#e0f2fe','#94a3b8');if(base==='studio'){oval(c,120,105,42,42,'#f8fafc');oval(c,680,105,42,42,'#f8fafc');}
 }else{if(base!=='street'){c.fillStyle=p[2];c.fillRect(0,455,800,145);}if(base==='street'){
   const alley=/کوچه|alley|lane/i.test(description);
   const blocks=alley?[{x:0,w:210,h:265,c:'#c79d79'},{x:215,w:180,h:225,c:'#b98b70'},{x:600,w:200,h:285,c:'#c7a17e'}]:[{x:0,w:155,h:205,c:'#d6b18b'},{x:160,w:175,h:255,c:'#b7c4c7'},{x:340,w:145,h:190,c:'#d7c19c'},{x:490,w:155,h:245,c:'#b9a2a0'},{x:650,w:150,h:210,c:'#d2b58e'}];
   for(let bi=0;bi<blocks.length;bi++){const q=blocks[bi],top=430-q.h;round(c,q.x,top,q.w,q.h,3,q.c,'#806b5b');round(c,q.x+q.w*.08,top+q.h*.08,q.w*.84,q.h*.09,2,'#8b735f');const cols=Math.max(2,Math.floor(q.w/48)),rows=Math.max(2,Math.floor(q.h/72));for(let ry=0;ry<rows;ry++)for(let rx=0;rx<cols;rx++){const wx=q.x+q.w*(.14+rx*.72/Math.max(1,cols-1)),wy=top+q.h*(.25+ry*.48/Math.max(1,rows-1));round(c,wx-10,wy-13,20,26,2,alley?'#9ed0df':'#a9d8e8','#806b5b');}if(!alley&&bi%2===0)round(c,q.x+q.w*.34,top+q.h*.72,q.w*.32,q.h*.28,2,'#805b3c','#5b3b27');}
   // A real perspective street: asphalt narrows toward the vanishing point,
   // with raised sidewalks and curb edges instead of a colored rectangle inside a road.
   c.fillStyle='#c9bba5';c.beginPath();c.moveTo(0,430);c.lineTo(800,430);c.lineTo(800,600);c.lineTo(0,600);c.closePath();c.fill();
   c.fillStyle='#414b55';c.beginPath();c.moveTo(310,430);c.lineTo(490,430);c.lineTo(760,600);c.lineTo(40,600);c.closePath();c.fill();
   line(c,310,430,40,600,'#e7d8bd',7);line(c,490,430,760,600,'#e7d8bd',7);
   line(c,318,438,53,600,'#a89a85',2);line(c,482,438,747,600,'#a89a85',2);
   for(let i=0;i<5;i++){const y=465+i*29,half=5+i*3,len=10+i*7;c.beginPath();c.moveTo(400-len,y);c.lineTo(400+len,y);c.lineTo(400+half+len,y+Math.max(7,10+i*2));c.lineTo(400-half-len,y+Math.max(7,10+i*2));c.closePath();c.fillStyle='#fef3c7';c.fill();}
   if(!alley){for(const x of [105,710]){line(c,x,425,x,295,'#475569',7);line(c,x,295,x+24,295,'#475569',5);oval(c,x+24,295,9,7,'#fde68a');}for(const x of [385,560]){round(c,x,388,14,34,4,'#795548');oval(c,x+7,375,29,24,'#4f8a58');}}
  }
  if(['park','forest','meadow','farm'].includes(base)){oval(c,120,420,100,36,'#4f8a4c');oval(c,690,430,125,42,'#477d45');for(const x of [80,160,650,730]){line(c,x,410,x,260,'#6b4b32',16);oval(c,x,245,65,62,'#3f7c4c');}}
  if(base==='mountain'){for(let i=0;i<4;i++){c.beginPath();c.moveTo(i*230-40,460);c.lineTo(i*230+95,180+(i%2)*65);c.lineTo(i*230+250,460);c.closePath();c.fillStyle=i%2?'#7b8d91':'#91a6a8';c.fill();}}
  if(base==='beach'){c.fillStyle='#f3dfaa';c.fillRect(0,440,800,160);c.fillStyle='#54b6d2';c.fillRect(0,390,800,50);}
 }
}
function drawVehicle(c,a,front){const x=a.x,y=a.y,w=a.w,h=a.h,t=a.type;
 if(['car','suv-car','truck','bus'].includes(t)){if(!front){wheel(c,x+w*.24,y+h*.82,h*.19);wheel(c,x+w*.76,y+h*.82,h*.19);const body=t==='suv-car'?'#256b91':t==='bus'?'#eab308':t==='truck'?'#c16b38':'#287c9e';round(c,x+w*.04,y+h*(t==='suv-car'?.38:.42),w*.92,h*(t==='suv-car'?.46:.42),18,body,'#183a50');c.beginPath();if(t==='suv-car'){c.moveTo(x+w*.16,y+h*.40);c.lineTo(x+w*.25,y+h*.12);c.lineTo(x+w*.72,y+h*.12);c.lineTo(x+w*.86,y+h*.40);}else{c.moveTo(x+w*.22,y+h*.42);c.lineTo(x+w*.35,y+h*.12);c.lineTo(x+w*.70,y+h*.12);c.lineTo(x+w*.84,y+h*.42);}c.closePath();c.fillStyle=t==='suv-car'?'#347fa5':'#326d88';c.fill();c.strokeStyle='#183a50';c.lineWidth=4;c.stroke();if(t==='suv-car'){round(c,x+w*.27,y+h*.17,w*.22,h*.20,5,'rgba(186,230,253,.78)','#dbeafe');round(c,x+w*.53,y+h*.17,w*.20,h*.20,5,'rgba(186,230,253,.78)','#dbeafe');round(c,x+w*.03,y+h*.43,w*.94,h*.07,4,'#17445d','#183a50');round(c,x+w*.01,y+h*.69,w*.08,h*.08,3,'#fef3c7','#183a50');round(c,x+w*.91,y+h*.69,w*.08,h*.08,3,'#fb7185','#183a50');}else round(c,x+w*.38,y+h*.16,w*.29,h*.22,5,'rgba(186,230,253,.72)','#dbeafe');// A steering wheel is a thin ring, not a filled black disk.
 oval(c,x+w*.57,y+h*.57,w*.055,h*.075,null,'#dbeafe');line(c,x+w*.57,y+h*.57,x+w*.57,y+h*.49,'#dbeafe',3);
 }else {
  // Story-only foreground cockpit: keep the driver's head visible through lightly
  // tinted glass while the opaque door skin hides the lower torso/legs outside the car.
  const door=t==='suv-car'?'#256b91':t==='bus'?'#eab308':t==='truck'?'#c16b38':'#287c9e';
  if(t==='suv-car'){
   // Transparent cabin stays above the driver; only the lower door skin occludes
   // the seated body. A shaped rocker panel replaces the old opaque rectangle.
   c.beginPath();c.moveTo(x+w*.10,y+h*.48);c.lineTo(x+w*.90,y+h*.48);
   c.lineTo(x+w*.88,y+h*.78);c.quadraticCurveTo(x+w*.86,y+h*.91,x+w*.73,y+h*.92);
   c.lineTo(x+w*.27,y+h*.92);c.quadraticCurveTo(x+w*.13,y+h*.90,x+w*.12,y+h*.78);c.closePath();
   c.fillStyle=door;c.fill();c.strokeStyle='#183a50';c.lineWidth=4;c.stroke();
   round(c,x+w*.29,y+h*.18,w*.39,h*.27,7,'rgba(186,230,253,.10)','#dbeafe');
   line(c,x+w*.29,y+h*.18,x+w*.25,y+h*.47,'#dbeafe',4);
   line(c,x+w*.68,y+h*.18,x+w*.73,y+h*.47,'#dbeafe',4);
   line(c,x+w*.50,y+h*.19,x+w*.50,y+h*.43,'rgba(219,234,254,.85)',3);
   line(c,x+w*.50,y+h*.49,x+w*.50,y+h*.84,'rgba(219,234,254,.48)',2);
   line(c,x+w*.15,y+h*.68,x+w*.85,y+h*.68,'rgba(15,42,59,.55)',3);
   round(c,x+w*.69,y+h*.57,w*.10,h*.035,3,'#dbeafe','#183a50');
   round(c,x+w*.43,y+h*.84,w*.14,h*.025,3,'#94a3b8');
  }else{
   round(c,x+w*.08,y+h*.47,w*.84,h*.49,12,door,'#183a50');
   round(c,x+w*.29,y+h*.17,w*.39,h*.27,7,'rgba(186,230,253,.16)','#dbeafe');
   line(c,x+w*.29,y+h*.17,x+w*.25,y+h*.48,'#dbeafe',4);
   line(c,x+w*.68,y+h*.17,x+w*.73,y+h*.48,'#dbeafe',4);
   line(c,x+w*.50,y+h*.18,x+w*.50,y+h*.43,'rgba(219,234,254,.85)',3);
   line(c,x+w*.12,y+h*.49,x+w*.88,y+h*.49,'#183a50',3);
   round(c,x+w*.69,y+h*.57,w*.10,h*.035,3,'#dbeafe','#183a50');
  }
 }return;}
 if(['motorcycle','bicycle','scooter'].includes(t)){if(!front){const r=h*(t==='scooter' ? .22 : .30),cy=y+h*.68;wheel(c,x+w*.18,cy,r);wheel(c,x+w*.82,cy,r);
  if(t==='bicycle'){
   const unit=(h*.30)/26,ground=y+h*.98,crankX=x+w*.5-4*unit,crankY=ground-26*unit,seatX=x+w*.5-16*unit,seatY=ground-64*unit,stemX=x+w*.68,stemY=ground-66*unit
   line(c,x+w*.18,cy,crankX,crankY,'#334155',7);line(c,crankX,crankY,stemX,stemY,'#334155',7);line(c,stemX,stemY,seatX,seatY,'#334155',7);line(c,seatX,seatY,x+w*.18,cy,'#334155',7);line(c,crankX,crankY,seatX,seatY,'#334155',6);line(c,x+w*.82,cy,stemX,stemY,'#334155',7);
   line(c,seatX,seatY,seatX,seatY-5*unit,'#64748b',4);round(c,seatX-13*unit,seatY-5*unit,26*unit,5*unit,5*unit,'#111827','#334155');
   oval(c,crankX,crankY,3*unit,3*unit,'#334155','#cbd5e1');line(c,stemX,stemY,stemX,stemY-12*unit,'#1f2937',5);line(c,stemX-12*unit,stemY-12*unit,stemX+12*unit,stemY-12*unit,'#1f2937',6);
  }
  else if(t==='scooter'){round(c,x+w*.20,y+h*.57,w*.48,h*.10,7,'#475569','#1e293b');line(c,x+w*.68,y+h*.12,x+w*.72,y+h*.58,'#334155',8);line(c,x+w*.62,y+h*.12,x+w*.75,y+h*.12,'#1e293b',7);}
  else{const unit=(h*.30)/24,ground=y+h*.98,seatX=x+w*.5-18*unit,seatY=ground-56*unit;line(c,x+w*.18,cy,x+w*.49,y+h*.46,'#334155',9);line(c,x+w*.49,y+h*.46,x+w*.80,cy,'#334155',9);round(c,x+w*.38,y+h*.36,w*.25,h*.13,12,'#d97706','#7c2d12');round(c,seatX-14*unit,seatY-3*unit,28*unit,6*unit,6*unit,'#111827','#334155');round(c,seatX-10*unit,seatY-2*unit,20*unit,3*unit,3*unit,'#334155','#475569');line(c,x+w*.74,y+h*.28,x+w*.91,y+h*.22,'#1f2937',7);}
 }else if(t==='motorcycle'){
  // Story-only front assembly: nose, lamp, fork tubes, mudguard and brake rotor.
  round(c,x+w*.36,y+h*.35,w*.29,h*.14,10,'#d97706','#7c2d12');
  oval(c,x+w*.53,y+h*.58,w*.12,h*.12,'#64748b','#1e293b');
  round(c,x+w*.59,y+h*.53,w*.13,h*.16,5,'#334155','#0f172a');
  line(c,x+w*.52,y+h*.68,x+w*.88,y+h*.76,'#94a3b8',7);
  c.beginPath();c.moveTo(x+w*.66,y+h*.31);c.lineTo(x+w*.73,y+h*.20);c.lineTo(x+w*.82,y+h*.25);c.lineTo(x+w*.79,y+h*.43);c.lineTo(x+w*.69,y+h*.43);c.closePath();c.fillStyle='#c2410c';c.fill();c.strokeStyle='#7c2d12';c.lineWidth=4;c.stroke();
  oval(c,x+w*.755,y+h*.285,w*.035,h*.045,'#fef3c7','#78350f');
  line(c,x+w*.72,y+h*.30,x+w*.815,y+h*.68,'#cbd5e1',7);
  line(c,x+w*.75,y+h*.29,x+w*.835,y+h*.68,'#64748b',6);
  c.beginPath();c.ellipse(x+w*.82,y+h*.54,w*.10,h*.055,-.18,Math.PI,Math.PI*2);c.strokeStyle='#b45309';c.lineWidth=8;c.stroke();
  oval(c,x+w*.82,y+h*.68,w*.105,h*.105,null,'#cbd5e1');
  // Side-view handlebar sits directly above the fork and extends across both grips.
  line(c,x+w*.62,y+h*.18,x+w*.86,y+h*.18,'#111827',8);
  oval(c,x+w*.62,y+h*.18,w*.018,h*.025,'#1f2937','#64748b');
  oval(c,x+w*.86,y+h*.18,w*.018,h*.025,'#1f2937','#64748b');
 }else if(t==='bicycle'){
  // Put the recognizable diamond frame and crank back over the rider's lower legs.
  const unit=(h*.30)/26,ground=y+h*.98,crankX=x+w*.5-4*unit,crankY=ground-26*unit,seatX=x+w*.5-16*unit,seatY=ground-64*unit,stemX=x+w*.68,stemY=ground-66*unit
  line(c,x+w*.18,y+h*.68,crankX,crankY,'#0f766e',7);line(c,crankX,crankY,stemX,stemY,'#0f766e',7);line(c,stemX,stemY,seatX,seatY,'#0f766e',7);line(c,seatX,seatY,x+w*.18,y+h*.68,'#0f766e',7);line(c,crankX,crankY,seatX,seatY,'#0f766e',7);line(c,x+w*.82,y+h*.68,stemX,stemY,'#0f766e',7);
  line(c,seatX,seatY,seatX,seatY-5*unit,'#64748b',4);round(c,seatX-13*unit,seatY-5*unit,26*unit,5*unit,5*unit,'#111827','#334155');
  oval(c,crankX,crankY,3*unit,3*unit,'#334155','#e2e8f0');line(c,stemX,stemY,stemX+4*unit,stemY-12*unit,'#334155',5);line(c,stemX+4*unit,stemY-12*unit,stemX+20*unit,stemY-12*unit,'#334155',5);
  const barX=x+w*.68,barY=y+h*.18;line(c,barX-12*unit,barY,barX+12*unit,barY,'#1f2937',6);line(c,barX-12*unit,barY-2*unit,barX-12*unit,barY+2*unit,'#334155',4);line(c,barX+12*unit,barY-2*unit,barX+12*unit,barY+2*unit,'#334155',4);
 }else{
  // Scooter deck and front fairing form a clear foreground silhouette.
  round(c,x+w*.20,y+h*.57,w*.49,h*.10,7,'#475569','#1e293b');
  round(c,x+w*.69,y+h*.38,w*.12,h*.25,6,'#0f766e','#164e63');
  line(c,x+w*.66,y+h*.14,x+w*.78,y+h*.14,'#111827',7);
 }return;}
 if(t==='tank'){if(!front){round(c,x+w*.06,y+h*.58,w*.88,h*.28,12,'#475569','#1e293b');for(let i=0;i<7;i++)wheel(c,x+w*(.15+i*.105),y+h*.78,h*.09);round(c,x+w*.28,y+h*.38,w*.42,h*.24,10,'#647b4c','#1e293b');line(c,x+w*.60,y+h*.45,x+w*.96,y+h*.42,'#334155',12);}else round(c,x+w*.07,y+h*.65,w*.86,h*.17,8,'#334155','#0f172a');return;}
 if(t==='tractor'){if(!front){wheel(c,x+w*.25,y+h*.70,h*.27);wheel(c,x+w*.76,y+h*.78,h*.17);round(c,x+w*.36,y+h*.42,w*.34,h*.25,8,'#ca8a04','#713f12');round(c,x+w*.45,y+h*.10,w*.23,h*.32,5,'rgba(186,230,253,.7)','#713f12');}else round(c,x+w*.35,y+h*.60,w*.36,h*.16,4,'#a16207','#713f12');return;}
 if(t==='train'){if(!front){round(c,x+w*.04,y+h*.20,w*.92,h*.65,10,'#b45309','#713f12');for(let i=0;i<4;i++)round(c,x+w*(.12+i*.20),y+h*.28,w*.15,h*.22,3,'#bae6fd','#713f12');wheel(c,x+w*.24,y+h*.86,h*.12);wheel(c,x+w*.72,y+h*.86,h*.12);}else round(c,x+w*.04,y+h*.69,w*.92,h*.13,4,'#92400e','#713f12');}
}
function drawAsset(c,a,front){const {x,y,w,h,type:t}=a;
 if(['car','suv-car','truck','bus','motorcycle','bicycle','scooter','tank','tractor','train'].includes(t)){drawVehicle(c,{...a,type:t},front);return;}
 if(front){if(['table','counter'].includes(t))round(c,x,y+h*.12,w,h*.16,5,'#805b3c','#4b3526');else if(['cart','wheelbarrow'].includes(t))round(c,x+w*.08,y+h*.25,w*.72,h*.34,8,'#a16207','#713f12');else if(t==='stove')round(c,x+w*.05,y+h*.12,w*.90,h*.18,5,'#475569','#0f172a');return;}
 switch(t){
 case 'stove':round(c,x,y,w,h,10,'#475569','#1e293b');round(c,x+w*.08,y+h*.08,w*.84,h*.18,5,'#1e293b','#94a3b8');for(let i=0;i<2;i++)for(let j=0;j<2;j++)oval(c,x+w*(.28+i*.43),y+h*(.43+j*.34),w*.12,w*.12,'#1f2937','#cbd5e1');round(c,x+w*.18,y+h*.82,w*.64,h*.12,4,'#111827','#94a3b8');break;
 case 'pan':oval(c,x+w*.38,y+h*.52,w*.32,h*.35,'#64748b','#e2e8f0');line(c,x+w*.64,y+h*.50,x+w*.98,y+h*.38,'#334155',Math.max(4,h*.12));if(a.state==='cooked'||a.state==='frying')oval(c,x+w*.38,y+h*.50,w*.20,h*.22,'#facc15','#fef3c7');break;
 case 'pot':round(c,x+w*.12,y+h*.25,w*.76,h*.65,12,'#94a3b8','#334155');round(c,x+w*.06,y+h*.20,w*.88,h*.12,6,'#475569','#1e293b');break;
 case 'counter':case 'table':round(c,x,y+h*.12,w,h*.16,5,'#9a6b45','#5b3b27');round(c,x+w*.08,y+h*.27,w*.10,h*.70,4,'#7c5235');round(c,x+w*.82,y+h*.27,w*.10,h*.70,4,'#7c5235');break;
 case 'chair':round(c,x+w*.22,y+h*.08,w*.58,h*.14,5,'#9a6b45','#5b3b27');round(c,x+w*.22,y+h*.12,w*.13,h*.50,5,'#9a6b45','#5b3b27');line(c,x+w*.30,y+h*.60,x+w*.22,y+h,'#5b3b27',7);line(c,x+w*.70,y+h*.60,x+w*.78,y+h,'#5b3b27',7);break;
 case 'desk':case 'computer':round(c,x,y+h*.54,w,h*.10,4,'#805b3c','#4b3526');line(c,x+w*.15,y+h*.63,x+w*.15,y+h,'#4b3526',7);line(c,x+w*.85,y+h*.63,x+w*.85,y+h,'#4b3526',7);if(t==='computer'){round(c,x+w*.28,y+h*.08,w*.44,h*.42,5,'#1e293b','#94a3b8');round(c,x+w*.32,y+h*.12,w*.36,h*.33,3,'#60a5fa');}break;
 case 'monitor':round(c,x,y,w,h*.72,6,'#1e293b','#cbd5e1');round(c,x+5,y+5,w-10,h*.62,3,'#60a5fa');line(c,x+w*.5,y+h*.72,x+w*.5,y+h*.90,'#475569',6);break;
 case 'keyboard':round(c,x,y,w,h,4,'#475569','#cbd5e1');for(let i=0;i<10;i++)round(c,x+6+i*w*.085,y+h*.22,w*.06,h*.16,2,'#e2e8f0');break;
 case 'book':round(c,x,y,w*.48,h,'#b45309','#78350f');round(c,x+w*.50,y,w*.48,h,'#d97706','#78350f');break;
 case 'whiteboard':round(c,x,y,w,h,7,'#f8fafc','#64748b');break;
 case 'plate':oval(c,x+w*.5,y+h*.5,w*.48,h*.34,'#f8fafc','#94a3b8');oval(c,x+w*.5,y+h*.5,w*.34,h*.23,'#e2e8f0','#cbd5e1');break;
 case 'egg':if(a.state==='cracked'){oval(c,x+w*.34,y+h*.63,w*.22,h*.27,'#fef3c7','#d6d3d1');oval(c,x+w*.68,y+h*.63,w*.20,h*.25,'#fef3c7','#d6d3d1');oval(c,x+w*.50,y+h*.42,w*.15,h*.15,'#facc15','#fef3c7');}else if(a.state==='cooked'){oval(c,x+w*.5,y+h*.58,w*.38,h*.28,'#facc15','#fef3c7');}else oval(c,x+w*.5,y+h*.52,w*.30,h*.46,'#fef3c7','#d6d3d1');break;
 case 'cup':round(c,x+w*.18,y+h*.12,w*.60,h*.75,8,'#f8fafc','#64748b');oval(c,x+w*.78,y+h*.45,w*.17,h*.22,null,'#64748b');break;
 case 'sink':round(c,x,y+h*.25,w,h*.35,8,'#cbd5e1','#64748b');line(c,x+w*.52,y+h*.05,x+w*.52,y+h*.25,'#64748b',6);break;
 case 'toolbox':round(c,x,y+h*.22,w,h*.68,7,'#b91c1c','#7f1d1d');round(c,x+w*.30,y+h*.08,w*.40,h*.18,5,'#475569','#1e293b');break;
 case 'wrench':line(c,x+w*.2,y+h*.85,x+w*.8,y+h*.2,'#94a3b8',Math.max(5,w*.08));oval(c,x+w*.2,y+h*.85,w*.13,w*.13,null,'#64748b');break;
 case 'tree':round(c,x+w*.42,y+h*.42,w*.16,h*.58,5,'#795548');oval(c,x+w*.5,y+h*.28,w*.42,h*.31,'#3f7c4c');break;
 case 'house':round(c,x+w*.12,y+h*.36,w*.76,h*.60,5,'#d6b48b','#76543b');c.beginPath();c.moveTo(x+w*.04,y+h*.38);c.lineTo(x+w*.50,y+h*.02);c.lineTo(x+w*.96,y+h*.38);c.closePath();c.fillStyle='#92400e';c.fill();round(c,x+w*.42,y+h*.60,w*.18,h*.36,3,'#805b3c');break;
 case 'bench':round(c,x,y+h*.25,w,h*.15,4,'#9a6b45','#5b3b27');round(c,x,y+h*.48,w,h*.13,4,'#9a6b45','#5b3b27');line(c,x+w*.15,y+h*.58,x+w*.12,y+h,'#5b3b27',6);line(c,x+w*.85,y+h*.58,x+w*.88,y+h,'#5b3b27',6);break;
 case 'plant':round(c,x+w*.40,y+h*.55,w*.20,h*.40,5,'#a16207','#713f12');for(let i=0;i<5;i++)line(c,x+w*.5,y+h*.62,x+w*(.15+i*.17),y+h*(.10+(i%2)*.12),'#3f7c4c',5);break;
 case 'lamp':line(c,x+w*.5,y+h*.20,x+w*.5,y+h*.92,'#475569',7);round(c,x+w*.2,y+h*.05,w*.6,h*.22,7,'#fbbf24','#92400e');break;
 case 'bed':round(c,x,y+h*.42,w,h*.34,8,'#64748b','#334155');round(c,x+w*.05,y+h*.30,w*.32,h*.16,7,'#f8fafc','#94a3b8');break;
 case 'door':round(c,x,y,w,h,4,'#9a6b45','#4b3526');oval(c,x+w*.82,y+h*.52,4,4,'#fbbf24');break;
 case 'window':round(c,x,y,w,h,4,'#bae6fd','#64748b');line(c,x+w*.5,y,x+w*.5,y+h,'#64748b',4);line(c,x,y+h*.5,x+w,y+h*.5,'#64748b',4);break;
 case 'cart':case 'wheelbarrow':round(c,x+w*.08,y+h*.22,w*.74,h*.35,8,'#b77935','#713f12');wheel(c,x+w*.80,y+h*.72,h*.17);line(c,x+w*.14,y+h*.58,x+w*.02,y+h*.92,'#713f12',7);line(c,x+w*.50,y+h*.58,x+w*.55,y+h*.94,'#713f12',7);break;
 default:round(c,x,y,w,h,6,a.color||'#94a3b8','#475569');
 }
}
function renderArtwork(env,scene){
 const bg=document.createElement('canvas'),fg=document.createElement('canvas');bg.width=fg.width=800;bg.height=fg.height=600;const b=bg.getContext('2d'),f=fg.getContext('2d');backdrop(b,env.base,env.description||'');
 const changes=new Map((scene.assetChanges||[]).map(c=>[c.id,c.state]));
 const vehicleTypes=new Set(['car','suv-car','truck','bus','motorcycle','bicycle','scooter','tank','tractor','train']);
 const drawFitted=(ctx,a,front)=>{if(a.type!=='scooter'){drawAsset(ctx,a,front);return;}const scale=.82,cx=a.x+a.w*.5,cy=a.y+a.h*.5;ctx.save();ctx.translate(cx,cy);ctx.scale(scale,scale);ctx.translate(-cx,-cy);drawAsset(ctx,a,front);ctx.restore();};
 for(const orig of env.assets){const a={...orig,state:changes.get(orig.id)||orig.state||''};
  // The street backdrop owns the road plane. NAVI's generic `road` asset is only a
  // rectangle primitive and must not be composited over the perspective asphalt.
  if(env.base==='street'&&a.type==='road')continue;
  // Vehicle depth labels must never suppress the physical body. Always render the complete
  // vehicle silhouette, wheels and cabin on the background; then add only its real
  // foreground details (e.g. handlebars or front track) above the character.
  if(vehicleTypes.has(a.type)){drawFitted(b,a,false);drawFitted(f,a,true);}
  else if(a.layer==='front')drawAsset(f,a,true);
  else drawAsset(b,a,false);
 }
 const has=env.assets.some(a=>['car','suv-car','truck','bus','motorcycle','bicycle','scooter','tank','tractor','train'].includes(a.type));
 return {background:bg.toDataURL('image/png'),foreground:has?fg.toDataURL('image/png'):null,hasForeground:has};
}
function contactTargets(actor,item,asset){
 if(!asset)return null;const x=asset.x,y=asset.y,w=asset.w,h=asset.h;let cx=x+w*.5,cy=y+h*.3,spread=clamp(w*.1,12,38);
 if(['car','suv-car','truck','bus'].includes(asset.type)){cx=x+w*.58;cy=y+h*.49;spread=w*.075;}
 else if(asset.type==='motorcycle'){cx=x+w*.74;cy=y+h*.18;spread=w*.09;}
 else if(asset.type==='bicycle'){cx=x+w*.68;cy=y+h*.18;spread=w*.055;}
 else if(asset.type==='scooter'){cx=x+w*.66;cy=y+h*.14;spread=w*.05;}
 else if(asset.type==='tank'){cx=x+w*.60;cy=y+h*.43;spread=w*.06;}
 else if(asset.type==='tractor'){cx=x+w*.58;cy=y+h*.20;spread=w*.07;}
 else if(['stove','counter','table'].includes(asset.type)){cx=x+w*.55;cy=y+h*.16;spread=w*.13;}
 else if(asset.type==='pan'){cx=x+w*.46;cy=y+h*.45;spread=w*.12;}
 else if(['cart','wheelbarrow'].includes(asset.type)){cx=x+w*.285;cy=y+h*.82;spread=w*.265;}
 const points={left:{x:clamp(cx-spread,0,800),y:clamp(cy,0,600)},right:{x:clamp(cx+spread,0,800),y:clamp(cy,0,600)}};
 if(['car','suv-car','truck','bus'].includes(asset.type)){actor.x=x+w*.58;actor.y=y+h*.98;}else if(asset.type==='scooter'){actor.x=x+w*.48;actor.y=y+h*.98;}else if(['motorcycle','bicycle','tank','tractor'].includes(asset.type)){actor.x=x+w*.60;actor.y=y+h*.96;}else if(['cart','wheelbarrow'].includes(asset.type)){actor.x=clamp(x+w*.285,70,730);actor.y=510;}else{actor.x=clamp(x+w*.68,70,730);actor.y=510;}
 return points;
}
function appearance(s){
 const p=(root.NavaStageHumanPresets||{})[s.type]||(root.NavaStageHumanPresets||{}).human||{},a=animal(s.type);
 return {label:s.label,x:s.x,y:s.y,targetX:s.x,scale:a?1.55:1.55,profile:s.profile||'front',facing:s.profile||'right',vehicleType:s.vehicleType||null,
 gender:s.gender||p.gender||'androgynous',age:s.age||p.age||'adult',faceShape:s.faceShape||p.faceShape||'oval',noseStyle:s.noseStyle||p.noseStyle||'straight',browStyle:s.browStyle||p.browStyle||'normal',mouthStyle:s.mouthStyle||p.mouthStyle||'normal',
 eyeStyle:s.eyeStyle||p.eyeStyle||'normal',eyeColor:s.eyeColor||'#4b3b32',skinColor:s.skinColor||p.skinColor||'#e8b99a',hairColor:s.hairColor||p.hairColor||'#292524',hairStyle:s.hairStyle||p.hairStyle||'short',facialHair:s.facialHair||'none',facialHairColor:s.facialHairColor||s.hairColor||'#292524',
 shirtColor:s.shirtColor||p.shirtColor||'#287b72',pantsColor:s.pantsColor||p.pantsColor||'#263449',height:finite(s.height)?clamp(s.height,.78,1.24):(p.height||1),weight:finite(s.weight)?clamp(s.weight,.78,1.28):(p.weight||1),
 glasses:!!s.glasses,hat:!!s.hat,hatStyle:s.hatStyle||'cap',stethoscope:!!s.stethoscope,kind:a?'animal':'human',species:a?s.type:undefined,bodyColor:s.bodyColor,accentColor:s.accentColor,naviDesigned:!a,outfitStyle:s.outfitStyle||(['doctor'].includes(s.type)?'coat':['mechanic','athlete'].includes(s.type)?'jacket':'solid'),jacketColor:s.jacketColor||s.shirtColor||p.shirtColor||'#287b72',shoeColor:s.shoeColor||'#f8fafc',shoeStyle:s.shoeStyle||'sneaker',hairVolume:finite(s.hairVolume)?clamp(s.hairVolume,.8,1.3):1,accessory:s.accessory||'none',shirtPattern:s.shirtPattern||'solid'};
}
function buildRequest(prompt){
 const get=id=>document.getElementById(id)?.value||'auto',prefs=['ژانر: '+get('storyGenre'),'مخاطب: '+get('storyAudience'),'لحن: '+get('storyTone'),'پایان: '+get('storyEnding'),'پیام: '+(document.getElementById('storyConflict')?.value.trim()||'از موضوع استخراج شود')].join('؛ ');
 return [
 'تو نویسنده، طراح جهان، طراح صحنه و کارگردان حرکت استودیوی داستان‌سازی NAVI هستی. از ایده خام کاربر یک داستان کامل و قابل اجرا بساز؛ بدون سؤال.',
 'مانند ابزارهای حرفه‌ای داستان‌نویسی premise و قوس داستان، شخصیت‌های مستقل، جهان، outline صحنه‌ها، هدف دراماتیک هر صحنه، دیالوگ و پایان را طراحی کن. داستان آغاز، مسئله، پیشرفت، اوج و پایان روشن داشته باشد. برای محتوای آموزشی مسئله، توضیح مرحله‌ای، مثال و نتیجه کاربردی بساز.',
 'فقط یک JSON معتبر برگردان؛ بدون Markdown، code fence، JavaScript یا توضیح. قرارداد دقیق: {"schema":"'+SCHEMA+'","title":"...","premise":"...","environment":{"base":"kitchen","description":"...","assets":[{"id":"stove-main","type":"stove","x":400,"y":350,"w":260,"h":180,"layer":"back","label":"اجاق"}]},"cast":[{"id":"chef-1","type":"chef","label":"آشپز","role":"...","x":590,"y":500,"profile":"left","gender":"female","faceShape":"oval","noseStyle":"small","browStyle":"arched","hairStyle":"bun","hairColor":"#292524","skinColor":"#edc3a5","shirtColor":"#f8fafc","pantsColor":"#334155","height":1,"weight":1}],"scenes":[{"id":"scene-1","title":"...","purpose":"...","duration":4,"dialogue":"...","speaker":0,"timeOfDay":"day","travelMotion":false,"boardText":"","actors":[{"index":0,"pose":"stand","mood":"focused","interactionAssetId":"stove-main"}],"assetChanges":[]}]}',
 'محیط پایه فقط یکی از این‌ها: '+ENV.join(', ')+'. محیط را فقط به یک کف یا جاده تقلیل نده؛ صحنه باید با معماری و نشانه‌های مکانی قابل تشخیص باشد. برای شهر/خیابان/کوچه، base=street و description دقیق انتخاب کن و حداقل 5 تا 9 شیء زمینه‌ای متناسب مثل ساختمان‌های دو طرف، خانه و مغازه، پنجره، در، درخت، چراغ خیابان، تابلو و پیاده‌رو را در assets تعریف کن؛ جاده فقط سطح حرکت است نه تمام محیط. برای خانه، اتاق‌ها و مبلمان متناسب را بچین. اشیا را در عمق‌های back/front درست قرار بده. برای چند خودرو در خیابان، همه چرخ‌ها باید روی یک سطح جاده باشند، هیچ خودرو معلق نباشد، فاصله و اندازه متناسب با عمق داشته باشند و هر خودرو جداگانه و کامل دیده شود. اشیای لازم را در environment.assets تعریف کن. هر شیء id یکتا، type، x/y و w/h داشته باشد. x/y گوشه بالا-چپ و اندازه‌ها پیکسل در بوم 800×600 هستند؛ از بوم بیرون نرود. انواع دقیق وسیله: car, motorcycle, bicycle, scooter, tank, tractor, truck, bus, train, cart, wheelbarrow. ابزار آشپزی stove, pan, pot, counter, table, plate, egg, cup. رایانه computer, monitor, keyboard, desk. سایر: chair, book, whiteboard, sink, toolbox, wrench, tree, house, bench, road, sign, plant, lamp, bed, door, window, box, rock, fence, generic.',
 'برای هر صحنه تمام شخصیت‌های cast را دقیقاً یک‌بار در actors بیاور؛ index صفرمبنا. هویت و ظاهر شخصیت‌ها ثابت است؛ فقط حالت، حرکت و موقعیت تغییر کند. pose انسان: stand/walk/run/jump/sit/ride/drive/push/lie/sleep/wave؛ حیوان: stand/walk/run/jump. interactionAssetId باید به id یکی از اشیای environment.assets اشاره کند. برای رانندگی/سواری وسیله واقعی تعریف و متصل کن؛ برای آشپزی interactionAssetId را به pan یا stove وصل کن. برای اسب‌سواری یک انسان با vehicleType=horse و یک حیوان horse بساز.',
 'راننده خودرو: profile left یا right، pose drive و vehicleType car؛ در کابین. موتورسوار/دوچرخه‌سوار/اسکوترسوار: نیم‌رخ، روی زین/عرشه، فرمان و تماس دست‌ها در یک ترکیب واحد. مختصات تماس دست را موتور صحنه از هندسه asset استخراج می‌کند. برای گاری/فرغون pose push و هدف تعامل همان وسیله. وسیله مشابه یا بازیگر تکراری نساز.',
 'برای هر شخصیت چهره و ظاهر مستقل بساز؛ فقط لباس یا رنگ را تغییر نده. gender, faceShape, noseStyle, browStyle, hairStyle, hairColor, skinColor, eyeStyle, height و weight را آگاهانه تعیین کن. برای طراحی تصویری، outfitStyle را از solid/jacket/coat انتخاب کن؛ jacketColor و shoeColor را به صورت رنگ hex بده؛ shoeStyle از sneaker/boot/formal/sandal؛ shirtPattern از solid/stripe؛ accessory از none/scarf/necklace. مو نباید bald باشد مگر کاربر صریحاً بخواهد. ظاهر هر شخصیت باید در تمام صحنه‌ها ثابت بماند. نمونه مشخصات: {gender:"female",faceShape:"oval",hairStyle:"long",hairVolume:1.12,skinColor:"#edc3a5",hairColor:"#38251e",shirtColor:"#2563a6",jacketColor:"#1d4ed8",pantsColor:"#263449",shoeColor:"#f8fafc",outfitStyle:"jacket",shoeStyle:"sneaker",shirtPattern:"solid",accessory:"scarf"}.',
 'سه تا شش صحنه بساز. هر صحنه title، purpose، duration بین 2 تا 12، dialogue واقعی حداکثر 360 نویسه، timeOfDay یکی از day/dawn/sunset/night، actors و assetChanges داشته باشد. speaker صفرمبنا و گوینده انسانی. boardText حداکثر 100 نویسه. تغییر وضعیت شیء را در assetChanges ثبت کن؛ مانند تخم‌مرغ سالم، شکسته و پخته.',
 'حرکت با داستان و شیء هماهنگ باشد: walk/run/jump برای جابه‌جایی، drive/ride برای وسیله، push برای هل دادن، wave برای اشاره. travelMotion فقط هنگام سفر/حرکت واقعی true باشد. ابزار معلق یا بدون تکیه‌گاه نساز. اشیای اصلی را از ابتدا در یک ترکیب فضایی واحد قرار بده.',
 'ترجیحات: '+prefs,'ایده کاربر: '+prompt.slice(0,700)
 ].join('\n\n');
}
async function askNavi(message,token){
 const response=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({message,page:'graphicDesignPage',canvasCode:false,canvasLayer:false,isolatedContext:true,history:[],saveToMemory:false})});
 let data;try{data=await response.json();}catch(_){throw new Error('پاسخ سرور NAVI قابل خواندن نیست.');}
 if(response.status===401||response.status===403)throw new Error('نشست ورود NAVA منقضی شده است؛ دوباره وارد نوا شو.');
 if(!response.ok||!data?.success)throw new Error(String(data?.error||data?.diagnostic||'ارتباط با NAVI ناموفق بود.').slice(0,300));
 return data.reply??data.output??data.text??'';
}
async function repair(raw,error,token){return askNavi(['خروجی قبلی JSON معتبر مطابق قرارداد داستان NAVI نبود. خطا: '+String(error?.message||error).slice(0,500),'فقط یک JSON کامل با schema='+SCHEMA+' برگردان. تمام فیلدهای الزامی، شناسه‌ها، ارجاع اشیا، تعداد شخصیت‌ها و صحنه‌ها را اصلاح کن. کد یا توضیح ننویس.','خروجی قبلی:\n'+String(raw||'').slice(0,10000)].join('\n\n'),token);}
function resolveActor(spec,item,scene,plan,ids){
 const actor={x:finite(item.x)?item.x:spec.x,y:finite(item.y)?item.y:spec.y},patch={pose:item.pose,mood:item.mood||'focused',talking:false,speaking:false,speechText:'',vehicleType:spec.vehicleType||null,armTargets:null,mountId:null,mountOffsetX:0,mountSeatOffset:spec.vehicleType==='horse'?74:28,speed:item.pose==='run'?1.25:1,motionIntensity:1};
 if(item.interactionAssetId){const a=plan.environment.assets.find(v=>v.id===item.interactionAssetId);if(a&&['car','motorcycle','bicycle','scooter','tank','tractor','truck','bus'].includes(a.type)){patch.vehicleType=spec.vehicleType||a.type;patch.scale=['motorcycle','bicycle','scooter'].includes(a.type)?1.45:['car','suv-car','truck','bus'].includes(a.type)?.82:1.9;}const pts=contactTargets(actor,item,a);if(pts)patch.armTargets=pts;
  if(item.pose==='drive'&&['car','suv-car','truck','bus'].includes(a.type)){
   // Align the driver's head with the actual cabin glazing. The anchor is derived
   // from this vehicle's geometry, actor proportions and the stage composition scale.
   const crowdScale=Math.max(.35,Math.sqrt(1/Math.max(1,plan.cast.length))),effectiveScale=patch.scale*.38*crowdScale;
   const headScale=29*effectiveScale*Math.min(1.12,Math.max(.88,Math.sqrt((spec.height||1)*(spec.weight||1))));
   actor.y=a.y+a.h*.30+(32+78)*effectiveScale*(spec.height||1)+headScale+8;
  }
  // Use the same seat/pedal rig as the supplied four-vehicle reference. The rig
  // is attached only to NAVI story actors, leaving manual characters untouched.
  if(item.pose==='ride'&&a&&['motorcycle','bicycle','scooter'].includes(a.type)){
   const storyCompositionScale=.38*Math.max(.35,Math.sqrt(1/Math.max(1,plan.cast.length)));
   const bodyHeight=(appearance(spec).height||1)*patch.scale*storyCompositionScale;
   if(a.type==='scooter'){
    const fit=.82,cx=a.x+a.w*.5,cy=a.y+a.h*.5;
    const deckY=cy+(a.y+a.h*.57-cy)*fit,deckX=cx+(a.x+a.w*.44-cx)*fit;
    actor.x=deckX;actor.y=deckY;
    patch.character={...(patch.character||{}),storyRideRig:{type:a.type,x:a.x,y:a.y,w:a.w,h:a.h,unitScale:1.0,floorY:deckY}};
   }else{
    const unit=(a.h*.30)/(a.type==='bicycle'?26:24),groundY=a.y+a.h*.98,hipY=groundY-(a.type==='bicycle'?68:54)*unit;
    const hipX=a.x+a.w*.5-18*unit;
    actor.x=hipX;actor.y=hipY+32*bodyHeight;
    patch.character={...(patch.character||{}),storyRideRig:{type:a.type,x:a.x,y:a.y,w:a.w,h:a.h,unitScale:unit,hipY}};
   }
   const gripX=a.x+a.w*(a.type==='bicycle'?.68:a.type==='motorcycle'?.74:.68),gripY=a.y+a.h*(a.type==='bicycle'?.18:a.type==='motorcycle'?.18:.14),spread=a.w*(a.type==='motorcycle'?.09:.035);
   patch.armTargets={left:{x:gripX-spread,y:gripY},right:{x:gripX+spread,y:gripY}};
  }
 }
 if(item.pose==='ride'&&spec.vehicleType==='horse'){const h=plan.cast.findIndex((v,i)=>i!==item.index&&v.type==='horse');if(h>=0){patch.mountId=ids[h];patch.mountOffsetX=0;patch.mountSeatOffset=74;actor.x=plan.cast[h].x;actor.y=plan.cast[h].y-40;}}
 const speaker=Number.isInteger(scene.speaker)?scene.speaker:-1;
 // Keep the speaker bubble for every human pose; the stage renderer places vehicle bubbles above the car silhouette.
 if(!animal(spec.type)&&speaker===item.index){patch.talking=true;patch.speechText=scene.dialogue;}
 const storyVehicleRider=!!patch.character?.storyRideRig;
 // The rendered car's nose/forward travel direction is right; keep the driver's face oriented to it.
 const storyCarDriver=item.pose==='drive'&&!!item.interactionAssetId&&['car','suv-car','truck','bus'].includes(plan.environment.assets.find(v=>v.id===item.interactionAssetId)?.type);
 const storyFacing=storyVehicleRider||storyCarDriver?'right':(spec.profile||'right');
 return {id:ids[item.index],state:{...patch,x:actor.x,y:actor.y,targetX:actor.x,profile:storyFacing,facing:storyFacing}};
}
function snapshotScene(plan,base,ids,scene,naviArtwork=null){
 if(!characterStage.restore(base))throw new Error('بازیابی شخصیت‌های پایه ناموفق بود.');
 const deltas=scene.actors.map(item=>resolveActor(plan.cast[item.index],item,scene,plan,ids)),result=characterStage.applyScene({schema:'nava.character.scene.v1',actors:deltas});
 if(!result.ok||result.applied!==plan.cast.length)throw new Error('اعمال حرکت صحنه '+scene.title+' کامل نشد.');
 const art=naviArtwork?{background:naviArtwork,foreground:null}:renderArtwork(plan.environment,scene);
 return {name:scene.title,duration:scene.duration,dialogue:scene.dialogue,purpose:scene.purpose,snapshot:{schema:'nava.character.story-scene.v1',stage:characterStage.snapshot(),environment:{scene:'custom',customBackground:art.background,customForeground:art.foreground,vehicleMotion:plan.environment.assets.filter(asset=>['car','suv-car','truck','bus','motorcycle','bicycle','scooter','tank','tractor','train'].includes(asset.type)).map(({type,x,y,w,h,id})=>{const driver=scene.actors.find(actor=>actor.interactionAssetId===id&&(actor.pose==='drive'||actor.pose==='ride'));return {type,x,y,w,h,moving:scene.travelMotion===true&&!!driver,speed:driver&&finite(driver.speed)?driver.speed:1};}),timeOfDay:scene.timeOfDay,travelMotion:scene.travelMotion===true,vehicleVisible:false,vehicleCount:1,vehicleSpecs:[],boardVisible:false,boardText:''}}};
}
async function generateFullStoryWithNavi(){
 const prompt=document.getElementById('storyPromptInput')?.value.trim()||'',status=document.getElementById('storySceneStatus'),button=document.getElementById('generateStoryWithNavi'),token=getNavaToken();
 if(!prompt){status.textContent='ابتدا موضوع داستان یا آموزش را بنویس.';return;}if(!token){status.textContent='نشست ورود NAVA معتبر نیست؛ دوباره وارد نوا شو.';return;}
 const original={stage:characterStage.snapshot(),scene:state.scene||'studio',sceneCanvas:state.sceneCanvas,sceneForegroundCanvas:state.sceneForegroundCanvas,stories:storyScenes.slice(),vehicleVisible:!!state.vehicleVisible,vehicleCount:state.vehicleCount||1,vehicleSpecs:Array.isArray(state.vehicleSpecs)?state.vehicleSpecs.map(v=>({...v})):[],boardVisible:boardInteraction.visible,boardText:state.boardText||document.getElementById('boardInput').value||'',timeOfDay:state.timeOfDay,travelMotion:state.travelMotion};
 button.disabled=true;stopStoryPlayback(false);status.textContent='NAVI در حال طراحی طرح داستان، شخصیت‌ها و محیط است...';
 try{
  const request=buildRequest(prompt);let raw=await askNavi(request,token),plan;
  try{plan=validatePlan(extractJson(raw));}catch(e){status.textContent='NAVI در حال اصلاح ساختار داستان و ارجاع اشیا است...';raw=await repair(raw,e,token);plan=validatePlan(extractJson(raw));}
  status.textContent='طرح داستان معتبر شد؛ در حال ساخت شخصیت‌ها و صحنه‌های تصویری...';
  characterStage.list().forEach(a=>characterStage.remove(a.id));const ids=[];
  plan.cast.forEach(spec=>{const id=characterStage.add(spec.type);ids.push(id);if(!characterStage.update(id,appearance(spec)))throw new Error('ساخت شخصیت '+spec.label+' ناموفق بود.');});
  const base=characterStage.snapshot();
  let naviVehicleArtwork=null;
  if(plan.environment.assets.some(asset=>['motorcycle','bicycle','scooter','car','suv-car','truck','bus','tank','tractor'].includes(asset.type))){
   status.textContent='NAVI در حال طراحی اختصاصی وسیله و محیط با Canvas است...';
   if(typeof root.buildNaviVehicleArtworkPrompt!=='function'||typeof root.renderNaviEnvironment!=='function')throw new Error('موتور طراحی Canvas اختصاصی NAVI در دسترس نیست.');
   const artworkPrompt=root.buildNaviVehicleArtworkPrompt(plan,prompt);
   const artwork=await root.renderNaviEnvironment(artworkPrompt,token,[],prompt,'',12000);
   if(!artwork?.scene||artwork.scene.width!==800||artwork.scene.height!==600)throw new Error('خروجی Canvas اختصاصی NAVI برای وسیله نقلیه معتبر نیست.');
   naviVehicleArtwork=artwork.scene.toDataURL('image/png');
   if(!naviVehicleArtwork.startsWith('data:image/png'))throw new Error('تصویر طراحی‌شده NAVI قابل ذخیره‌سازی نیست.');
  }
  const generated=plan.scenes.map(scene=>snapshotScene(plan,base,ids,scene,naviVehicleArtwork));
  if(!generated.length||!characterStage.restore(base))throw new Error('ساخت یا بازیابی صحنه‌های داستان کامل نشد.');
  state.vehicleVisible=false;state.vehicleCount=1;state.vehicleSpecs=[];state.scene='custom';state.sceneCanvas=null;state.sceneForegroundCanvas=null;
  const select=document.getElementById('scenePreset');if(select)select.value='custom';const hint=document.getElementById('scenePresetHint');if(hint)hint.textContent='محیط و اشیای داستان توسط کارگردان NAVI چیده شده‌اند.';
  setBoardVisible('off');state.boardText='';state.writeProgress=1;state.isWriting=false;document.getElementById('boardInput').value='';
  storyScenes.splice(0,storyScenes.length,...generated);renderStoryScenes();if(!showStoryScene(0))throw new Error('صحنه اول ساخته شد اما در استودیو بارگذاری نشد.');
  const speech=document.getElementById('speechTextInput');if(speech)speech.value=generated[0].dialogue;
  const bar=document.getElementById('statusBar');if(bar)bar.textContent='داستان «'+plan.title+'» آماده است؛ '+plan.cast.length+' شخصیت و '+generated.length+' صحنه ساخته شد.';
  status.textContent='داستان «'+plan.title+'» آماده شد: '+generated.length+' صحنه، '+plan.cast.length+' شخصیت. برای اجرا «پخش داستان» را بزن.';setCharacterBuildMode('auto');
 }catch(error){
  characterStage.restore(original.stage);storyScenes.splice(0,storyScenes.length,...original.stories);
  state.scene=original.scene;state.sceneCanvas=original.sceneCanvas;state.sceneForegroundCanvas=original.sceneForegroundCanvas;state.vehicleVisible=original.vehicleVisible;state.vehicleCount=original.vehicleCount;state.vehicleSpecs=original.vehicleSpecs;
  const select=document.getElementById('scenePreset');if(select)select.value=original.scene;setBoardVisible(original.boardVisible?'on':'off');state.boardText=original.boardText;document.getElementById('boardInput').value=original.boardText;
  transitionStoryLighting(original.timeOfDay||'day',1);state.travelMotion=original.travelMotion===true;refreshStageActorSelect();refreshAnimalActorSelect();renderStoryScenes();
  status.textContent='ساخت داستان انجام نشد: '+String(error?.message||'خطای نامشخص')+'؛ پروژه قبلی حفظ شد.';
 }finally{button.disabled=false;}
}
root.generateFullStoryWithNavi=generateFullStoryWithNavi;
root.NaviCharacterStoryDirector=Object.freeze({schema:SCHEMA,extractJson,normalizeAssetLayers,normalizeCastTypes,validatePlan,contactTargets,renderArtwork,drawVehicleMotion,buildRequest,resolveActor,assetTypes:Array.from(ASSETS)});
})(window);