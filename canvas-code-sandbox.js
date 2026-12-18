/* Isolated NAVI Canvas-code runtime.
 * Model-authored JavaScript runs in an opaque-origin sandboxed iframe and a
 * dedicated Worker. The worker has no DOM, storage or network access; CSP
 * blocks network connections and external module loading.
 */
(function(root){
'use strict';
function normalizeCanvasGradientFillCalls(code){
 let source=String(code||'');
 const names=Array.from(source.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:ctx|\w+)\.create(?:Linear|Radial|Conic)Gradient\s*\(/g),match=>match[1]);
 for(const name of names){
  const escaped=name.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&');
  source=source.replace(new RegExp('\\b'+escaped+'\\s*\\.\\s*fill\\s*\\(\\s*\\)','g'),'ctx.fillStyle='+name+';ctx.fill()');
 }
 return source;
}
async function render(code,targetCanvas,renderOptions){
 renderOptions=renderOptions||{};const animalEntities=Array.isArray(renderOptions.animalEntities)?renderOptions.animalEntities:[];
 if(typeof code!=='string'||!code.trim())throw new Error('کد طراحی خالی است.');
 if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')throw new Error('مرورگر این دستگاه اجرای ایزوله Canvas را پشتیبانی نمی‌کند.');
 const nonce=(root.crypto&&root.crypto.randomUUID)?root.crypto.randomUUID():String(Date.now())+'-'+Math.random().toString(36).slice(2);
 const workerSource=[
  'self.fetch=undefined;self.XMLHttpRequest=undefined;self.WebSocket=undefined;self.EventSource=undefined;self.importScripts=undefined;self.indexedDB=undefined;self.caches=undefined;',
  'self.onmessage=async function(event){try{',
  'const canvas=new OffscreenCanvas(1000,1000);const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Canvas 2D context unavailable");',
  'const prefix='+JSON.stringify('"use strict"; return (async()=>{')+';const suffix='+JSON.stringify('\n})();')+';const changedFigureBounds=(target,before)=>{const after=target.getImageData(0,0,target.canvas.width,target.canvas.height).data;let count=0,minX=target.canvas.width,minY=target.canvas.height,maxX=-1,maxY=-1;for(let y=0;y<target.canvas.height;y++){for(let x=0;x<target.canvas.width;x++){const i=(y*target.canvas.width+x)*4;if(after[i+3]>0&&(after[i]!==before[i]||after[i+1]!==before[i+1]||after[i+2]!==before[i+2]||after[i+3]!==before[i+3])){count++;if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;}}}return {count,width:maxX-minX+1,height:maxY-minY+1};};const validFigureTarget=target=>!!(target&&target.canvas&&typeof target.getImageData==="function");const rawDrawHumanFigure=new Function("return ("+event.data.humanRenderer+")")();let humanRenderCalls=0;const drawHumanFigure=(target,options)=>{if(!validFigureTarget(target))throw new Error("رندر انسان به context معتبر Canvas متصل نیست.");const before=target.getImageData(0,0,target.canvas.width,target.canvas.height).data;rawDrawHumanFigure(target,options);const bounds=changedFigureBounds(target,before);const scale=Math.max(.35,Math.min(2.4,Number(options&&options.scale)||1));if(bounds.count<30||bounds.height<300*scale||bounds.width<90*scale)throw new Error("بدن انسان کامل و قابل مشاهده نیست؛ سر، تنه و پاها باید همگی داخل قاب باشند. جایگاه یا اندازهٔ رندر را اصلاح کن.");humanRenderCalls++;};const rawDrawHumanCharacter=new Function("return ("+event.data.humanCharacterRenderer+")")();const drawHumanCharacter=(target,options)=>{if(!validFigureTarget(target))throw new Error("رندر شخصیت انسانی به context معتبر Canvas متصل نیست.");const before=target.getImageData(0,0,target.canvas.width,target.canvas.height).data;rawDrawHumanCharacter(target,options,rawDrawHumanFigure);const bounds=changedFigureBounds(target,before);const scale=Math.max(.35,Math.min(2.4,Number(options&&options.scale)||1));if(bounds.count<30||bounds.height<300*scale||bounds.width<75*scale)throw new Error("شخصیت انسانی کامل و قابل مشاهده نیست؛ سر، تنه و پاها باید همگی داخل قاب باشند.");humanRenderCalls++;};const rawDrawAnimalFigure=new Function(event.data.animalRendererBundle)();let animalRenderAttempts=0;const drawAnimalFigure=()=>{animalRenderAttempts++;throw new Error("حیوان فقط از نقشه معنایی توسط Sandbox رسم می‌شود.");};const renderSemanticAnimal=(target,options)=>{const box=options.box;if(!["cat","dog","wolf","fox","horse","bear","rabbit","lion","sheep","chicken","snake","turtle","eagle","bird"].includes(options.species)||!box||![box.x,box.y,box.width,box.height].every(Number.isFinite)||box.width<=0||box.height<=0||box.x<0||box.y<0||box.x+box.width>1000||box.y+box.height>1000)throw new Error("گونه یا کادر حیوان معتبر نیست.");const sprite=new OffscreenCanvas(256,256);const sc=sprite.getContext("2d");rawDrawAnimalFigure(sc,{...options,x:128,y:160,scale:1});const bounds=changedFigureBounds(sc,new Uint8ClampedArray(256*256*4));if(bounds.count<30||bounds.width<20||bounds.height<10)throw new Error("رندر گونهٔ حیوان خالی یا ناقص است.");const pixels=sc.getImageData(0,0,256,256).data;let left=256,top=256;for(let y=0;y<256;y++)for(let x=0;x<256;x++)if(pixels[(y*256+x)*4+3]>0){left=Math.min(left,x);top=Math.min(top,y);}const scale=Math.min(box.width/bounds.width,box.height/bounds.height);const w=bounds.width*scale,h=bounds.height*scale;target.drawImage(sprite,left,top,bounds.width,bounds.height,box.x+(box.width-w)/2,box.y+box.height-h,w,h);};const executableCode=event.data.code;const draw=new Function("ctx","canvas","width","height","drawHumanFigure","drawAnimalFigure","drawHumanCharacter",prefix+executableCode+suffix);',
  'await draw(ctx,canvas,1000,1000,drawHumanFigure,drawAnimalFigure,drawHumanCharacter);if(animalRenderAttempts)throw new Error("رسم مستقیم حیوان در کد مدل مجاز نیست.");const finalCanvas=new OffscreenCanvas(1000,1000),finalCtx=finalCanvas.getContext("2d");finalCtx.drawImage(canvas,0,0);const animals=Array.isArray(event.data.animalEntities)?event.data.animalEntities:[];const animalIds=new Set();for(const animal of animals){if(animalIds.has(animal.id))throw new Error("شناسه حیوان تکراری است.");animalIds.add(animal.id);renderSemanticAnimal(finalCtx,animal);}if(/\\bdrawHuman(?:Figure|Character)\\s*\\(/.test(event.data.code)&&humanRenderCalls===0)throw new Error("کد به تابع انسان اشاره کرده اما آن را اجرا نکرده است.");const pixels=finalCtx.getImageData(0,0,1000,1000).data;let visible=0,edgeCount=0,minX=1000,minY=1000,maxX=-1,maxY=-1;const palette=new Set(),step=6,grid=[];for(let y=0;y<1000;y+=step){const row=[];for(let x=0;x<1000;x+=step){const i=(y*1000+x)*4,a=pixels[i+3],r=pixels[i],g=pixels[i+1],b=pixels[i+2];row.push([r,g,b,a]);if(a>24){visible++;palette.add((r>>5)+":"+(g>>5)+":"+(b>>5)+":"+(a>>6));}}grid.push(row);}for(let gy=0;gy<grid.length;gy++){for(let gx=0;gx<grid[gy].length;gx++){const p=grid[gy][gx];if(p[3]<=24)continue;let contrast=false;for(const [ny,nx] of [[gy,gx+1],[gy+1,gx]]){if(ny>=grid.length||nx>=grid[ny].length)continue;const q=grid[ny][nx];if(q[3]<=24)continue;const delta=Math.abs(p[0]-q[0])+Math.abs(p[1]-q[1])+Math.abs(p[2]-q[2]);if(delta>105)contrast=true;}if(contrast){edgeCount++;const x=gx*step,y=gy*step;if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;}}}if(!event.data.allowSparse&&!animals.length&&(visible<120||palette.size<2||edgeCount<18||maxX-minX<100||maxY-minY<100))throw new Error("خروجی Canvas تقریباً خالی یا فقط پس‌زمینه است؛ سوژهٔ اصلی باید بزرگ، واضح و با جزئیات قابل مشاهده رسم شود.");const bitmap=finalCanvas.transferToImageBitmap();self.postMessage({type:"rendered",bitmap},[bitmap]);',
  '}catch(error){self.postMessage({type:"error",message:String(error&&error.message||error)});}};'
 ].join('');
 const bootstrap=[
  '(()=>{const nonce=__NONCE__;const workerSource=__WORKER_SOURCE__;let worker=null,workerUrl="";try{',
  'workerUrl=URL.createObjectURL(new Blob([workerSource],{type:"text/javascript"}));worker=new Worker(workerUrl);',
  'worker.onmessage=event=>{const data=event.data||{};if(data.type==="rendered"&&data.bitmap){parent.postMessage({type:"navi-canvas-rendered",nonce,bitmap:data.bitmap},"*",[data.bitmap]);worker.terminate();URL.revokeObjectURL(workerUrl);worker=null;}else if(data.type==="error"){parent.postMessage({type:"navi-canvas-error",nonce,message:data.message},"*");worker.terminate();URL.revokeObjectURL(workerUrl);worker=null;}};',
  'worker.onerror=event=>{parent.postMessage({type:"navi-canvas-error",nonce,message:event.message||"Worker error"},"*");if(worker)worker.terminate();};',
  'addEventListener("message",event=>{if(event.source!==parent||event.data?.nonce!==nonce)return;worker.postMessage({code:event.data.code,animalEntities:event.data.animalEntities,allowSparse:event.data.allowSparse,humanRenderer:event.data.humanRenderer,humanCharacterRenderer:event.data.humanCharacterRenderer,animalRendererBundle:event.data.animalRendererBundle});},{once:true});',
  'setTimeout(()=>{if(worker){worker.terminate();worker=null;parent.postMessage({type:"navi-canvas-error",nonce,message:"زمان اجرای کد بیش از ۱۰ ثانیه شد."},"*");}},10000);',
  '}catch(error){parent.postMessage({type:"navi-canvas-error",nonce,message:String(error&&error.message||error)},"*");}})();'
 ].join('');
 const doc="<!doctype html><meta charset=\"utf-8\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; child-src blob:; connect-src 'none'; img-src data: blob:; style-src 'unsafe-inline'\"><script>__BOOTSTRAP__</scr"+'ipt>';
 const frameDoc=doc.replace('__BOOTSTRAP__',()=>bootstrap.replace('__NONCE__',()=>JSON.stringify(nonce)).replace('__WORKER_SOURCE__',()=>JSON.stringify(workerSource)));
 return new Promise((resolve,reject)=>{
  const frame=root.document.createElement('iframe');
  frame.setAttribute('sandbox','allow-scripts');
  frame.setAttribute('aria-hidden','true');
  frame.style.cssText='position:fixed;left:-10000px;top:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
  let settled=false,timer=null;
  const cleanup=()=>{root.removeEventListener('message',onMessage);if(timer)root.clearTimeout(timer);try{frame.remove()}catch(_){}};
  const finish=error=>{if(settled)return;settled=true;cleanup();if(error)reject(error);else resolve()};
  const onMessage=event=>{
   if(event.source!==frame.contentWindow||event.data?.nonce!==nonce||settled)return;
   const data=event.data;
   if(data.type==='navi-canvas-rendered'&&data.bitmap&&typeof data.bitmap.close==='function'){
    try{const ctx=targetCanvas.getContext('2d');ctx.clearRect(0,0,targetCanvas.width,targetCanvas.height);ctx.drawImage(data.bitmap,0,0,targetCanvas.width,targetCanvas.height);data.bitmap.close();finish()}catch(error){finish(error)}
   }else if(data.type==='navi-canvas-error')finish(new Error(String(data.message||'اجرای کد طراحی ناموفق بود.')));
  };
  root.addEventListener('message',onMessage);
  frame.onload=()=>{try{frame.contentWindow.postMessage({nonce,code:normalizeCanvasGradientFillCalls(code),animalEntities,allowSparse:renderOptions.allowSparse===true,humanRenderer:root.NavaHumanFigureRenderer.toString(),humanCharacterRenderer:root.NavaHumanCharacterRenderer.toString(),animalRendererBundle:root.NavaAnimalFigureRendererBundle},'*')}catch(error){finish(error)}};
  timer=root.setTimeout(()=>finish(new Error('زمان اجرای کد طراحی تمام شد.')),13000);
  frame.srcdoc=frameDoc;root.document.body.appendChild(frame);
 });
}
root.NavaCanvasCodeSandbox=Object.freeze({render,normalizeCanvasGradientFillCalls});
})(window);
