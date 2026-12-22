/*
 * Isolated LAB only: render a bounded sequence of local edits to a locked
 * first-frame bitmap. Model code is never evaluated in the page or iframe.
 * The opaque iframe owns a disposable Worker with no network or same-origin
 * storage. Only verified-size raster frames cross back into the page.
 */
(function(root){
'use strict';
const SIZE=1000,PREVIEW_SIZE=640,FRAME_COUNT=24,MAX_FRAME_COUNT=540,DURATION_MS=4000;
const MAX_CHANGE=.35,MAX_SEMANTIC_CHANGE=.05,MIN_CHANGE=.0008,MIN_TRANSITION=.00008; // Accept small continuous movement between samples while retaining a visible cumulative-change floor.
function motionWorker(){
 'use strict';
 const transmit=self.postMessage.bind(self);
 // The CSP on the opaque iframe also applies to the blob worker.
 // Some WorkerGlobalScope properties (for example caches and indexedDB)
 // are getter-only. In strict mode assigning to them aborts startup.
 // Shadow each capability with an own, non-writable property instead.
 for(const name of ['fetch','XMLHttpRequest','WebSocket','EventSource','importScripts','indexedDB','caches','BroadcastChannel','WebTransport','Worker','SharedWorker']){
  Object.defineProperty(self,name,{value:undefined,writable:false,configurable:false});
 }
 let started=false,pendingAck=null;
 self.onmessage=async function(event){
  const message=event.data||{};
  if(message.type==='ack'){
   if(pendingAck&&message.key===pendingAck.key&&message.index===pendingAck.index){const resume=pendingAck.resume;pendingAck=null;resume();}
   return;
  }
  if(started)return;started=true;
  const {code,source,key,size,previewSize,frameCount,motionRegions}=message;
  try{
   if(typeof code!=='string'||code.length>28000||!source||
      size!==1000||previewSize!==640||!Number.isInteger(frameCount)||frameCount<12||frameCount>540)throw Error('ورودی اجرای حرکت معتبر نیست.');
   const draw=new Function('ctx','canvas','width','height','progress','reference','"use strict";\n'+code);
   // Each sample is a fresh copy. No accumulated trails and no rendering
   // over the original picture; reference itself is a disposable copy.
   const canvas=new OffscreenCanvas(size,size),reference=new OffscreenCanvas(size,size),frameCanvas=new OffscreenCanvas(size,size),preview=new OffscreenCanvas(previewSize,previewSize);
   if(motionRegions!==undefined&&(!Array.isArray(motionRegions)||motionRegions.length>16||motionRegions.some(poly=>!Array.isArray(poly)||poly.length<3||poly.length>24||poly.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.y<0||p.x>size||p.y>size))))throw Error("ناحیه‌های مجاز حرکت معتبر نیستند.");
   for(let index=1;index<=frameCount;index++){
    canvas.width=canvas.height=size;reference.width=reference.height=size;frameCanvas.width=frameCanvas.height=size;
    const ctx=canvas.getContext('2d'),refCtx=reference.getContext('2d');
    refCtx.drawImage(source,0,0);
    ctx.save();if(Array.isArray(motionRegions)&&motionRegions.length){ctx.beginPath();for(const poly of motionRegions){ctx.moveTo(poly[0].x,poly[0].y);for(let p=1;p<poly.length;p++)ctx.lineTo(poly[p].x,poly[p].y);ctx.closePath();}ctx.clip();}
    draw(ctx,canvas,size,size,index/frameCount,reference);ctx.restore();
    if(canvas.width!==size||canvas.height!==size)throw Error('اندازه تصویر در کد حرکت تغییر کرد.');
    const frameCtx=frameCanvas.getContext('2d');frameCtx.drawImage(source,0,0);frameCtx.drawImage(canvas,0,0);
    const out=preview.getContext('2d');out.clearRect(0,0,previewSize,previewSize);
    out.drawImage(frameCanvas,0,0,previewSize,previewSize);
    const bitmap=preview.transferToImageBitmap();
    transmit({key,type:'frame',index,bitmap},[bitmap]);
    // Bound in-flight full-resolution frames. The trusted parent validates
    // and compacts each raster before acknowledging a batch.
    if(index%8===0&&index<frameCount)await new Promise(resume=>{pendingAck={key,index,resume};});
   }
   transmit({key,type:'done'});
  }catch(error){transmit({key,type:'error',message:String(error?.message||error).slice(0,400)})}
  finally{try{source.close()}catch(_){}}
 };
}
function frameBootstrap(nonce,workerCode){
 'use strict';
 let worker=null,url='',timer=null,jobKey='',sent=false;
 function dispose(){if(timer)clearTimeout(timer);if(worker)worker.terminate();if(url)URL.revokeObjectURL(url);worker=null;url=''}
 function send(type,extra={},transfer=[]){parent.postMessage({type,nonce,...extra},'*',transfer)}
 try{
  url=URL.createObjectURL(new Blob([workerCode],{type:'text/javascript'}));
  worker=new Worker(url);jobKey=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  worker.onmessage=event=>{
   const d=event.data||{};
   if(d.key!==jobKey){d.bitmap?.close?.();return}
   if(d.type==='frame'&&d.bitmap)send('navi-lab-motion-frame',{index:d.index,bitmap:d.bitmap},[d.bitmap]);
   else if(d.type==='done'){send('navi-lab-motion-done');dispose()}
   else if(d.type==='error'){send('navi-lab-motion-error',{message:d.message});dispose()}
  };
  worker.onerror=event=>{send('navi-lab-motion-error',{message:'اجرای ایزوله کد حرکت ناموفق بود: '+String(event.message||'Worker error').slice(0,200)});dispose()};
  addEventListener('message',event=>{
   if(event.source!==parent||event.data?.nonce!==nonce||!worker)return;
   try{
    const d=event.data;
    if(d.type==='navi-lab-motion-ack'){if(sent&&Number.isInteger(d.index)&&d.index>0&&d.index<=540)worker.postMessage({type:'ack',key:jobKey,index:d.index});return;}
    if(sent)return;sent=true;
    clearTimeout(timer);timer=setTimeout(()=>{if(worker){send('navi-lab-motion-error',{message:'زمان اجرای کد حرکت بیش از حد مجاز شد.'});dispose()}},d.frameCount>24?Math.min(120000,18000+d.frameCount*180):18000);
    worker.postMessage({code:d.code,source:d.source,key:jobKey,size:d.size,previewSize:d.previewSize,frameCount:d.frameCount,motionRegions:d.motionRegions},[d.source]);
   }catch(_){send('navi-lab-motion-error',{message:'ارسال تصویر به موتور ایزوله ناموفق بود.'});dispose()}
  });
  timer=setTimeout(()=>{if(worker){send('navi-lab-motion-error',{message:'زمان اجرای کد حرکت بیش از حد مجاز شد.'});dispose()}},18000);
 }catch(_){send('navi-lab-motion-error',{message:'موتور ایزوله حرکت قابل راه‌اندازی نیست.'});dispose()}
}
// Raster checks are performed in the trusted parent, not by model code.
// They detect blank frames, wholesale redraws and absent/jump-only motion;
// they do NOT claim semantic recognition of a hand, egg, or other objects.
function samplePixels(ctx){
 const p=ctx.getImageData(0,0,PREVIEW_SIZE,PREVIEW_SIZE).data,step=4;
 const small=new Uint8ClampedArray((PREVIEW_SIZE/step)**2*4);
 let offset=0;
 for(let y=0;y<PREVIEW_SIZE;y+=step)for(let x=0;x<PREVIEW_SIZE;x+=step){
  const i=(y*PREVIEW_SIZE+x)*4;
  small[offset++]=p[i];small[offset++]=p[i+1];small[offset++]=p[i+2];small[offset++]=p[i+3];
 }
 return small;
}
function difference(a,b){
 let changed=0,erased=0;
 for(let i=0;i<a.length;i+=4){
  if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])+Math.abs(a[i+3]-b[i+3])>36)changed++;
  if(a[i+3]>245&&b[i+3]<245)erased++;
 }
 return {changed:changed/(a.length/4),erased:erased/(a.length/4)};
}
function closeFrames(frames){for(const b of frames||[]){try{b.close()}catch(_){}}}
async function render(code,base,onProgress,options){
 options=options||{};const motionRegions=options.motionRegions,frameCount=options.frameCount??FRAME_COUNT,storageSize=options.storageSize??PREVIEW_SIZE;
 if(!Number.isInteger(frameCount)||frameCount<12||frameCount>MAX_FRAME_COUNT||!Number.isInteger(storageSize)||storageSize<72||storageSize>PREVIEW_SIZE)throw Error('ظرفیت فریم حرکت معتبر نیست.');
 if(typeof code!=='string'||!code.trim()||code.length>28000||!base||base.width!==SIZE||base.height!==SIZE)throw Error('تصویر پایه یا کد حرکت معتبر نیست.');
 if(typeof root.Worker==='undefined'||typeof root.OffscreenCanvas==='undefined'||typeof root.createImageBitmap!=='function')throw Error('مرورگر از اجرای ایزوله حرکت پشتیبانی نمی‌کند.');
 const nonce=Array.from(root.crypto.getRandomValues(new Uint32Array(4))).join('-'),source=await root.createImageBitmap(base);
 const check=root.document.createElement('canvas');check.width=check.height=PREVIEW_SIZE;
 const checkCtx=check.getContext('2d',{willReadFrequently:true});checkCtx.drawImage(base,0,0,PREVIEW_SIZE,PREVIEW_SIZE);
 const reference=samplePixels(checkCtx);let previous=reference,transitions=0,maxDelta=0;
 // Judge continuity on comparable time samples as density increases.
 const transitionStride=Math.max(1,Math.ceil(frameCount/FRAME_COUNT));
 const compact=storageSize<PREVIEW_SIZE?new root.OffscreenCanvas(storageSize,storageSize):null;
 const compactCtx=compact?.getContext('2d');
 function compactFrame(bitmap){
  if(!compact)return bitmap;
  compactCtx.clearRect(0,0,storageSize,storageSize);compactCtx.drawImage(bitmap,0,0,storageSize,storageSize);
  const stored=compact.transferToImageBitmap();bitmap.close();return stored;
 }
 let first;try{first=compactFrame(await root.createImageBitmap(check))}catch(error){source.close();throw error}
 const frames=[first];
 // Only trusted, static bootstrap source plus a random nonce enters srcdoc.
 // The untrusted code and reference image are transferred after load.
 const workerCode='('+motionWorker.toString()+')();';
 const bootstrap='('+frameBootstrap.toString()+')('+JSON.stringify(nonce)+','+JSON.stringify(workerCode)+');';
 const doc='<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'unsafe-eval\' blob:; worker-src blob:; child-src blob:; connect-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'"><script>'+bootstrap.replace(/<\/script/gi,'<\\/script')+'</scr'+'ipt>';
 return new Promise((resolve,reject)=>{
  const frame=root.document.createElement('iframe');frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('aria-hidden','true');
  frame.style.cssText='position:fixed;left:-10000px;top:0;width:1px;height:1px;border:0;pointer-events:none;opacity:0';
  let done=false,timer=null,transferred=false;
  function finish(error){
   if(done)return;done=true;root.removeEventListener('message',onMessage);root.clearTimeout(timer);frame.remove();
   if(!transferred)source.close();
   if(error){closeFrames(frames);reject(error)}else resolve(frames)
  }
  function onMessage(event){
   if(done||event.source!==frame.contentWindow||event.data?.nonce!==nonce)return;
   const d=event.data;
   if(d.type==='navi-lab-motion-frame'){
    const bitmap=d.bitmap;
    if(!(bitmap instanceof root.ImageBitmap)||bitmap.width!==PREVIEW_SIZE||bitmap.height!==PREVIEW_SIZE||d.index!==frames.length||frames.length>frameCount){
     bitmap?.close?.();finish(Error('فریم حرکت نامعتبر است.'));return;
    }
    try{
     checkCtx.clearRect(0,0,PREVIEW_SIZE,PREVIEW_SIZE);checkCtx.drawImage(bitmap,0,0);
     const next=samplePixels(checkCtx),delta=difference(reference,next),maxAllowedChange=Array.isArray(motionRegions)&&motionRegions.length?MAX_SEMANTIC_CHANGE:MAX_CHANGE;
     if(delta.changed>MAX_CHANGE||delta.changed>maxAllowedChange||delta.erased>.01)throw Error('کد حرکت بخش زیادی از تصویر ثابت یا ناحیهٔ کاری را تغییر داده است؛ تصویر پایه دست‌نخورده ماند.');
     maxDelta=Math.max(maxDelta,delta.changed);
     if(d.index%transitionStride===0||d.index===frameCount){if(difference(previous,next).changed>=MIN_TRANSITION)transitions++;previous=next;}
     const stored=d.index===frameCount?bitmap:compactFrame(bitmap);
     frames.push(stored);onProgress?.(d.index,frameCount);
     if(d.index%8===0&&d.index<frameCount)frame.contentWindow.postMessage({nonce,type:'navi-lab-motion-ack',index:d.index},'*');
    }catch(error){if(frames.at(-1)!==bitmap)bitmap.close();finish(error)}
   }else if(d.type==='navi-lab-motion-error')finish(Error(String(d.message||'اجرای کد حرکت ناموفق بود.').slice(0,400)));
   else if(d.type==='navi-lab-motion-done'){
    if(frames.length!==frameCount+1||maxDelta<MIN_CHANGE||transitions<4)finish(Error('تغییر پیوسته و قابل مشاهده در فریم‌های حرکت ایجاد نشد؛ تصویر اول حفظ شد.'));
    else finish();
   }
  }
  root.addEventListener('message',onMessage);
  frame.onload=()=>{try{frame.contentWindow.postMessage({nonce,code,source,size:SIZE,previewSize:PREVIEW_SIZE,frameCount,motionRegions},'*',[source]);transferred=true}catch(error){finish(error)}};
  timer=root.setTimeout(()=>finish(Error('زمان اجرای حرکت به پایان رسید.')),frameCount>24?Math.min(120000,18000+frameCount*180)+3000:21000);
  frame.srcdoc=doc;root.document.body.appendChild(frame);
 });
}
root.NavaFirstFrameMotion=Object.freeze({render,closeFrames,FRAME_COUNT,DURATION_MS,PREVIEW_SIZE});
})(window);
