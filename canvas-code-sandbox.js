/* Isolated NAVI Canvas-code runtime.
 * Model-authored JavaScript runs in an opaque-origin sandboxed iframe and a
 * dedicated Worker. The worker has no DOM, storage or network access; CSP
 * blocks network connections and external module loading.
 */
(function(root){
'use strict';
async function render(code,targetCanvas){
 if(typeof code!=='string'||!code.trim())throw new Error('کد طراحی خالی است.');
 if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')throw new Error('مرورگر این دستگاه اجرای ایزوله Canvas را پشتیبانی نمی‌کند.');
 const nonce=(root.crypto&&root.crypto.randomUUID)?root.crypto.randomUUID():String(Date.now())+'-'+Math.random().toString(36).slice(2);
 const workerSource=[
  'self.fetch=undefined;self.XMLHttpRequest=undefined;self.WebSocket=undefined;self.EventSource=undefined;self.importScripts=undefined;self.indexedDB=undefined;self.caches=undefined;',
  'self.onmessage=async function(event){try{',
  'const canvas=new OffscreenCanvas(1000,1000);const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Canvas 2D context unavailable");',
  'const prefix='+JSON.stringify('"use strict"; return (async()=>{')+';const suffix='+JSON.stringify('\n})();')+';const changedFigureBounds=(target,before)=>{const after=target.getImageData(0,0,target.canvas.width,target.canvas.height).data;let count=0,minX=target.canvas.width,minY=target.canvas.height,maxX=-1,maxY=-1;for(let y=0;y<target.canvas.height;y++){for(let x=0;x<target.canvas.width;x++){const i=(y*target.canvas.width+x)*4;if(after[i+3]>0&&(after[i]!==before[i]||after[i+1]!==before[i+1]||after[i+2]!==before[i+2]||after[i+3]!==before[i+3])){count++;if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;}}}return {count,width:maxX-minX+1,height:maxY-minY+1};};const validFigureTarget=target=>!!(target&&target.canvas&&typeof target.getImageData==="function");const rawDrawHumanFigure=new Function("return ("+event.data.humanRenderer+")")();let humanRenderCalls=0;const drawHumanFigure=(target,options)=>{if(!validFigureTarget(target))throw new Error("رندر انسان به context معتبر Canvas متصل نیست.");const before=target.getImageData(0,0,target.canvas.width,target.canvas.height).data;rawDrawHumanFigure(target,options);const bounds=changedFigureBounds(target,before);const scale=Math.max(.35,Math.min(2.4,Number(options&&options.scale)||1));if(bounds.count<30||bounds.height<300*scale||bounds.width<90*scale)throw new Error("بدن انسان کامل و قابل مشاهده نیست؛ سر، تنه و پاها باید همگی داخل قاب باشند. جایگاه یا اندازهٔ رندر را اصلاح کن.");humanRenderCalls++;};const rawDrawHumanCharacter=new Function("return ("+event.data.humanCharacterRenderer+")")();const drawHumanCharacter=(target,options)=>{if(!validFigureTarget(target))throw new Error("رندر شخصیت انسانی به context معتبر Canvas متصل نیست.");rawDrawHumanCharacter(target,options,rawDrawHumanFigure);const pixels=target.getImageData(0,0,target.canvas.width,target.canvas.height).data;let minX=target.canvas.width,minY=target.canvas.height,maxX=-1,maxY=-1,count=0;for(let y=0;y<target.canvas.height;y++)for(let x=0;x<target.canvas.width;x++){if(pixels[(y*target.canvas.width+x)*4+3]>0){count++;if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;}}const scale=Math.max(.35,Math.min(2.4,Number(options&&options.scale)||1));if(count<30||maxY-minY<300*scale||maxX-minX<75*scale)throw new Error("شخصیت انسانی کامل و قابل مشاهده نیست؛ سر، تنه و پاها باید همگی داخل قاب باشند.");humanRenderCalls++;};const rawDrawAnimalFigure=new Function("return ("+event.data.animalRenderer+")")();let animalRenderCalls=0;const drawAnimalFigure=(target,options)=>{if(!validFigureTarget(target))throw new Error("رندر حیوان به context معتبر Canvas متصل نیست.");const before=target.getImageData(0,0,target.canvas.width,target.canvas.height).data;rawDrawAnimalFigure(target,options);const bounds=changedFigureBounds(target,before);const scale=Math.max(.35,Math.min(2.5,Number(options&&options.scale)||1));if(bounds.count<30||bounds.width<220*scale||bounds.height<130*scale)throw new Error("بدن کامل حیوان روی بوم دیده نمی‌شود؛ گونه و مختصات رندر را اصلاح کن.");animalRenderCalls++;};const draw=new Function("ctx","canvas","width","height","drawHumanFigure","drawAnimalFigure","drawHumanCharacter",prefix+event.data.code+suffix);',
  'await draw(ctx,canvas,1000,1000,drawHumanFigure,drawAnimalFigure,drawHumanCharacter);if(/\\bdrawHumanFigure\\s*\\(/.test(event.data.code)&&humanRenderCalls===0)throw new Error("کد به تابع انسان اشاره کرده اما آن را اجرا نکرده است.");if(/\\bdrawAnimalFigure\\s*\\(/.test(event.data.code)&&animalRenderCalls===0)throw new Error("کد به تابع حیوان اشاره کرده اما آن را اجرا نکرده است.");const pixels=ctx.getImageData(0,0,1000,1000).data;let visible=0;for(let y=0;y<1000;y+=16){for(let x=0;x<1000;x+=16){if(pixels[(y*1000+x)*4+3]>0)visible++;}}if(visible<5)throw new Error("کد هیچ محتوای تصویری قابل مشاهده‌ای رسم نکرد.");const bitmap=canvas.transferToImageBitmap();self.postMessage({type:"rendered",bitmap},[bitmap]);',
  '}catch(error){self.postMessage({type:"error",message:String(error&&error.message||error)});}};'
 ].join('');
 const bootstrap=[
  '(()=>{const nonce=__NONCE__;const workerSource=__WORKER_SOURCE__;let worker=null,workerUrl="";try{',
  'workerUrl=URL.createObjectURL(new Blob([workerSource],{type:"text/javascript"}));worker=new Worker(workerUrl);',
  'worker.onmessage=event=>{const data=event.data||{};if(data.type==="rendered"&&data.bitmap){parent.postMessage({type:"navi-canvas-rendered",nonce,bitmap:data.bitmap},"*",[data.bitmap]);worker.terminate();URL.revokeObjectURL(workerUrl);worker=null;}else if(data.type==="error"){parent.postMessage({type:"navi-canvas-error",nonce,message:data.message},"*");worker.terminate();URL.revokeObjectURL(workerUrl);worker=null;}};',
  'worker.onerror=event=>{parent.postMessage({type:"navi-canvas-error",nonce,message:event.message||"Worker error"},"*");if(worker)worker.terminate();};',
  'addEventListener("message",event=>{if(event.source!==parent||event.data?.nonce!==nonce)return;worker.postMessage({code:event.data.code,humanRenderer:event.data.humanRenderer,animalRenderer:event.data.animalRenderer});},{once:true});',
  'setTimeout(()=>{if(worker){worker.terminate();worker=null;parent.postMessage({type:"navi-canvas-error",nonce,message:"زمان اجرای کد بیش از ۱۰ ثانیه شد."},"*");}},10000);',
  '}catch(error){parent.postMessage({type:"navi-canvas-error",nonce,message:String(error&&error.message||error)},"*");}})();'
 ].join('');
 const doc="<!doctype html><meta charset=\"utf-8\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; child-src blob:; connect-src 'none'; img-src data: blob:; style-src 'unsafe-inline'\"><script>__BOOTSTRAP__</scr"+'ipt>';
 const frameDoc=doc.replace('__BOOTSTRAP__',bootstrap.replace('__NONCE__',JSON.stringify(nonce)).replace('__WORKER_SOURCE__',JSON.stringify(workerSource)));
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
  frame.onload=()=>{try{frame.contentWindow.postMessage({nonce,code,humanRenderer:root.NavaHumanFigureRenderer.toString(),humanCharacterRenderer:root.NavaHumanCharacterRenderer.toString(),animalRenderer:root.NavaAnimalFigureRenderer.toString()},'*')}catch(error){finish(error)}};
  timer=root.setTimeout(()=>finish(new Error('زمان اجرای کد طراحی تمام شد.')),13000);
  frame.srcdoc=frameDoc;root.document.body.appendChild(frame);
 });
}
root.NavaCanvasCodeSandbox=Object.freeze({render});
})(window);
