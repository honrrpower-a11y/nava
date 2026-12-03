import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";

const baseUrl=process.env.NAVA_BASE_URL||"https://honrrpower-a11y.github.io/nava/";
const statePath=process.env.NAVA_PLAYWRIGHT_STATE_PATH||"/tmp/nava-playwright-state.json";
const outputPath=process.env.NAVA_IMAGE_OUTPUT_PATH||"/tmp/nava-ai-image.png";
assert.ok(fs.existsSync(statePath),"Authenticated NAVA browser state is missing.");
const state=JSON.parse(fs.readFileSync(statePath,"utf8"));
const origin="https://honrrpower-a11y.github.io";
const originState=(state.origins||[]).find(item=>item.origin===origin);
const tokenItem=originState?.localStorage?.find(item=>item.name==="nava_navi_session");
assert.ok(tokenItem?.value,"Saved browser state has no NAVI session token.");

const refresh=await fetch("https://nava-music-api.honrrpower.workers.dev/navi-session-refresh",{
 method:"POST",headers:{Origin:origin,Authorization:"Bearer "+tokenItem.value}
});
const refreshed=await refresh.json().catch(()=>({}));
if(refresh.ok&&refreshed.success&&refreshed.token){
 tokenItem.value=refreshed.token;
 const expiry=String(Date.now()+Number(refreshed.expiresIn||43200)*1000);
 const old=originState.localStorage.find(item=>item.name==="nava_navi_expiry");
 if(old)old.value=expiry;else originState.localStorage.push({name:"nava_navi_expiry",value:expiry});
 fs.writeFileSync(statePath,JSON.stringify(state),{mode:0o600});
}

const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({storageState:statePath,acceptDownloads:true});
 const page=await context.newPage();page.setDefaultTimeout(30000);
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(String(error?.message||error)));
 const imageApiResponses=[];page.on("response",async response=>{if(response.url().includes("/image/generate")){let body={};try{body=await response.json();}catch(_){}const item={status:response.status(),code:body.code||null,error:body.error||null};imageApiResponses.push(item);console.log("IMAGE_API_RESPONSE "+JSON.stringify(item));}});
 const url=baseUrl+(baseUrl.includes("?")?"&":"?")+"image-e2e="+Date.now();
 const response=await page.goto(url,{waitUntil:"domcontentloaded",timeout:60000});
 assert.ok(response?.ok(),"Live NAVA site did not load.");
 const currentScript=await page.evaluate(()=>Array.from(document.scripts).some(s=>s.src.includes("ai-image-studio-20261203-1")));
 assert.ok(currentScript,"AI image studio script cache-buster is not deployed.");
 await page.waitForSelector("#navaImageForm",{state:"attached"});
 await page.evaluate(()=>{
  document.querySelector(".nava-access-panel")?.classList.add("is-dismissed");
  document.querySelector("main")?.removeAttribute("inert");
  window.showPage?.("imagePage");
 });
 await page.locator("#navaImagePrompt").fill("A premium photorealistic product photograph of a handcrafted ceramic coffee cup on a warm oak table, soft natural window light, refined editorial composition, realistic material texture, no text, no watermark.");
 await page.locator("#navaImageStyle").selectOption("photographic");
 await page.locator("#navaImageAspect").selectOption("1:1");
 await page.locator("#navaImageGenerate").click();
 await page.waitForFunction(()=>{
  const status=document.querySelector("#navaImageStatus")?.innerText||"";
  const state=document.querySelector("#navaImageStatus")?.dataset.state||"";
  return status.includes("تصویر با موفقیت تولید شد") || state==="error";
 },{timeout:180000});
 const status=await page.locator("#navaImageStatus").innerText();
 assert.match(status,/تصویر با موفقیت تولید شد/,"The image studio did not report successful generation: "+status);
 await page.waitForFunction(()=>{
  const link=document.querySelector("#navaImageDownload");
  return !!link && !link.hidden && !!link.href;
 },{timeout:10000});
 const downloadPromise=page.waitForEvent("download");
 await page.locator("#navaImageDownload").click();
 const download=await downloadPromise;
 await download.saveAs(outputPath);
 const bytes=fs.readFileSync(outputPath);
 assert.ok(bytes.length>20000,"Generated image file is unexpectedly small.");
 const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 const jpg=bytes[0]===0xff&&bytes[1]===0xd8;
 assert.ok(png||jpg,"Generated download is not a PNG or JPEG image.");
 assert.equal(pageErrors.length,0,"Browser errors: "+pageErrors.join("; "));
 console.log("PASS: authenticated live NAVI text-to-image generation produced a downloadable "+(png?"PNG":"JPEG")+" ("+bytes.length+" bytes).");
 await context.close();
}finally{await browser.close();}
