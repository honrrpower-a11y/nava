import { json, safeText } from "./shared.js";
import { ALLOWED_ORIGIN } from "./config.js";
import { authorizeNaviRequest } from "./navi-auth.js";
const MODEL="gemini-nano-banana-2.1";
const ASPECTS=new Set(["1:1","3:4","4:3","9:16","16:9","3:2","2:3"]);
const fail=(error,status,corsOrigin,extra={})=>json({success:false,error,...extra},status,corsOrigin);
export async function handleImageStudioRoute({request,env,origin,corsOrigin}){
 const url=new URL(request.url);if(url.pathname!=="/image/generate")return null;
 if(request.method!=="POST")return fail("روش درخواست پشتیبانی نمی‌شود.",405,corsOrigin);
 if(origin!==ALLOWED_ORIGIN)return fail("مبدأ درخواست مجاز نیست.",403,corsOrigin);
 const auth=await authorizeNaviRequest(request,env);if(!auth.valid)return fail(auth.error||"برای ساخت تصویر باید وارد حساب نوا شوی.",auth.status||401,corsOrigin,{code:auth.code||"NAVI_AUTH_REQUIRED"});
 if(!env.GEMINI_API_KEY)return fail("کلید سرویس تولید تصویر روی Worker تنظیم نشده است.",503,corsOrigin,{code:"IMAGE_PROVIDER_NOT_CONFIGURED"});
 let input;try{input=await request.json();}catch{return fail("درخواست تصویر معتبر نیست.",400,corsOrigin);}
 const prompt=safeText(input?.prompt,6000),aspect=ASPECTS.has(input?.aspectRatio)?input.aspectRatio:"1:1",style=safeText(input?.style,40);
 if(prompt.length<8)return fail("توضیح تصویر باید حداقل ۸ نویسه داشته باشد.",400,corsOrigin);
 const styles={poster:"Professional poster, strong hierarchy and negative space.",infographic:"Clear infographic, accurate supplied facts only, legible diagrams.",educational:"Educational explanatory visual, clear sequence and concise labels.",product:"Premium product advertising, preserve actual product identity and claims.",editorial:"Editorial magazine composition, asymmetric grid and refined details.",minimal:"Minimal design, generous negative space and a single focal point.",bold:"Bold graphic design, expressive geometry and strong contrast.",photographic:"Natural photographic image, credible lighting and perspective.",social:"Social-media-ready visual, mobile-first composition."};
 const parts=[{text:"You are NAVA's professional image art director and image generator. Generate one finished image, not a description. Follow the user's exact subject and facts. Persian text, if requested, must be right-to-left and spelled correctly; keep text concise and legible. Never fabricate data, logos, product features or claims. Avoid watermarks unless requested. Style: "+(styles[style]||"Choose the strongest visual direction and avoid repetitive templates.")+"\nBrief:\n"+prompt}];
 const ref=input?.reference;if(ref){if(ref.mimeType!=="image/jpeg"||typeof ref.data!=="string"||ref.data.length<100||ref.data.length>1500000||ref.data.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(ref.data))return fail("تصویر مرجع نامعتبر یا بیش از حد بزرگ است.",400,corsOrigin);parts.push({inlineData:{mimeType:"image/jpeg",data:ref.data}},{text:"Use the attached image as a visual reference or source for the requested edit. Preserve identity-critical details when relevant."});}
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),120000);
 try{
  const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+MODEL+":generateContent",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":env.GEMINI_API_KEY},signal:controller.signal,body:JSON.stringify({contents:[{role:"user",parts}],generationConfig:{responseModalities:["TEXT","IMAGE"],imageConfig:{aspectRatio:aspect,imageSize:"1K"}}})});
  const raw=await response.json().catch(()=>({}));if(!response.ok){console.error("[NAVA IMAGE] provider error",response.status,String(raw?.error?.message||"").slice(0,200));return fail(response.status===429?"سرویس تولید تصویر شلوغ است؛ کمی بعد تلاش کن.":"سرویس تولید تصویر نتوانست درخواست را کامل کند.",503,corsOrigin,{code:response.status===429?"IMAGE_RATE_LIMIT":"IMAGE_PROVIDER_ERROR",retryable:true});}
  const out=raw?.candidates?.[0]?.content?.parts||[],image=out.find(p=>p?.inlineData?.data&&String(p.inlineData.mimeType||"").startsWith("image/"));
  if(!image)return fail("مدل تصویر تولید نکرد؛ درخواست را دقیق‌تر کن.",502,corsOrigin,{code:"IMAGE_EMPTY_OUTPUT",retryable:true});
  return json({success:true,model:MODEL,mimeType:image.inlineData.mimeType==="image/jpeg"?"image/jpeg":"image/png",imageData:image.inlineData.data,notes:out.filter(p=>typeof p.text==="string").map(p=>p.text).join("\n").slice(0,1200),aspectRatio:aspect},200,corsOrigin);
 }catch(error){const timeout=error?.name==="AbortError";return fail(timeout?"زمان ساخت تصویر تمام شد؛ دوباره تلاش کن.":"ارتباط با سرویس تولید تصویر برقرار نشد.",503,corsOrigin,{code:timeout?"IMAGE_TIMEOUT":"IMAGE_NETWORK_ERROR",retryable:true});}finally{clearTimeout(timer);}
}