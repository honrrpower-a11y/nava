import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";
import { webcrypto } from "node:crypto";
import { createRequire } from "node:module";
const require=createRequire(import.meta.url);
const director=require("../navi-story-director.js");
const API="https://nava-music-api.honrrpower.workers.dev";
const ORIGIN="https://honrrpower-a11y.github.io";
const apiFetch=(url,options={})=>fetch(url,{...options,headers:{...(options.headers||{}),Origin:ORIGIN}});
const username=process.env.NAVA_E2E_USERNAME;
const password=process.env.NAVA_E2E_PASSWORD;
assert.ok(username&&password,"NAVA E2E credentials must be provided through GitHub Secrets");
const enc=new TextEncoder();
const b64url=bytes=>Buffer.from(bytes).toString("base64url");
async function login(){
 const challengeResponse=await apiFetch(API+"/navi-auth-challenge",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username})});
 const challenge=await challengeResponse.json();
 assert.equal(challengeResponse.status,200,"NAVI auth challenge failed");
 let body;
 if(challenge.mode==="legacy"){
  const salt=webcrypto.getRandomValues(new Uint8Array(16));
  const material=await webcrypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);
  const bits=await webcrypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt,iterations:310000},material,256);
  body={username,password,passwordHash:"pbkdf2$310000$"+b64url(salt)+"$"+b64url(new Uint8Array(bits))};
 }else{
  const salt=Buffer.from(challenge.salt,"base64url");
  const material=await webcrypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);
  const bits=await webcrypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt,iterations:challenge.iterations},material,256);
  const key=await webcrypto.subtle.importKey("raw",bits,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const message="navi-login|"+challenge.challengeId+"|"+username+"|"+challenge.nonce;
  const proof=b64url(new Uint8Array(await webcrypto.subtle.sign("HMAC",key,enc.encode(message))));
  body={username,challengeId:challenge.challengeId,proof};
 }
 const response=await apiFetch(API+"/navi-login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 const data=await response.json();
 assert.equal(response.status,200,"NAVI E2E login failed");
 assert.equal(data.success,true,"NAVI E2E login was not successful");
 return data.token;
}
const token=await login();
const plan=await director.create("داستان چوپانی که سگش گم شد و گرگ به گوسفندان حمله کرد","auto",{
 token,expiry:Date.now()+120000,apiUrl:API+"/navi-chat",fetchImpl:apiFetch,
 onResponse:data=>{const p=data.storyPlan,s=p&&p.slides||[];console.log("LIVE_PLAN_SHAPE",JSON.stringify({version:p&&p.version,slideCount:s.length,continuityLength:String(p&&p.continuity||"").length,keys:Object.keys(p||{}),characters:s.map(slide=>(slide.characters||[]).map(ch=>({id:ch.id,kind:ch.kind,appearanceLength:String(ch.appearance||"").length}))),sceneDescriptions:s.map(slide=>String(slide.sceneDescription||"").length)}))}
 });
assert.equal(plan.frames.length,6,"NAVI must return exactly six directed scenes");
assert.ok(plan.continuity.length>0,"NAVI must return character and environment continuity metadata");
console.log("LIVE_STORY_METRICS",JSON.stringify({continuityLength:plan.continuity.length,sceneCharacters:plan.frames.map(frame=>frame.aiSlide.characters.length),sceneElements:plan.frames.map(frame=>frame.aiSlide.elements.length)}));
const sceneShapeInventory=plan.frames.map(frame=>frame.aiSlide.elements.filter(item=>item.type==="shape").map(item=>item.shape||item.semantic||"rect"));
console.log("LIVE_SCENE_SHAPES",JSON.stringify(sceneShapeInventory));
for(const [index,frame] of plan.frames.entries()){
 assert.ok(frame.aiScenePlan,"Scene "+(index+1)+" must be AI-authored and renderer-ready");
 assert.ok(frame.aiSlide.elements.length>=1,"Scene "+(index+1)+" is missing renderer elements");
 assert.ok(sceneShapeInventory[index].length>=4,"Scene "+(index+1)+" needs at least four actual visual shapes, not only titles");
 assert.ok(frame.aiSlide.characters.length>0,"Scene "+(index+1)+" must include its directed character placements");
 assert.ok(frame.title&&frame.subtitle,"Scene "+(index+1)+" must include title and explanatory text");
}
assert.ok(sceneShapeInventory.flat().some(shape=>shape==="polygon"||shape==="path"),"The storyboard must use at least one NAVI-authored custom silhouette or curved path.");
const generatedSpecies=new Set(plan.frames.flatMap(frame=>frame.aiSlide.characters.map(character=>character.kind)));
assert.ok(generatedSpecies.has("wolf"),"NAVI must preserve the requested wolf as a distinct animal actor");
assert.ok(generatedSpecies.has("sheep"),"NAVI must preserve the requested sheep as distinct animal actors");
assert.ok(generatedSpecies.has("dog"),"NAVI must preserve the shepherd's dog as a distinct animal actor");


const proofDir="/tmp/nava-story-visual-proof";
fs.mkdirSync(proofDir,{recursive:true});
const browser=await chromium.launch({headless:true,args:["--autoplay-policy=no-user-gesture-required"]});
const context=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:1000}});
const page=await context.newPage();
page.setDefaultTimeout(30000);
const browserErrors=[];
page.on("pageerror",error=>browserErrors.push(String(error&&error.message||error)));
try{
 await page.addInitScript(({token,expiry})=>{
  localStorage.setItem("nava_navi_session",token);
  localStorage.setItem("nava_navi_expiry",String(expiry));
 },{token,expiry:Date.now()+3600000});
 const labUrl=ORIGIN+"/nava/experiments/navi-story-animation-lab.html?nava-live-visual="+Date.now();
 const response=await page.goto(labUrl,{waitUntil:"domcontentloaded",timeout:60000});
 assert.ok(response&&response.ok(),"Story Lab page failed to load for visual verification.");
 await page.locator("#sharedBriefInput").fill("داستان چوپانی که سگش گم شد و گرگ به گوسفندان حمله کرد");
 await page.locator("#sharedGenerateBtn").click();
 await page.waitForFunction(()=>!document.querySelector("#generateBtn")?.disabled&&document.querySelectorAll("#framePills .frame-pill").length===6&&/NAVI داستان را تحلیل کرد/.test(document.querySelector("#sharedBriefToast")?.textContent||""),null,{timeout:240000,polling:500});
 await page.waitForTimeout(1200);
 const visualMeta=await page.evaluate(()=>({
  title:document.title,
  storyStatus:document.querySelector("#sharedToast")?.textContent||document.querySelector("#storyIntelligenceMeta")?.textContent||"",
  sceneCount:document.querySelectorAll("#framePills .frame-pill").length,
  canvasWidth:document.querySelector("#scene")?.width||0,
  canvasHeight:document.querySelector("#scene")?.height||0,
  sceneTitles:Array.from(document.querySelectorAll("#framePills .frame-pill")).map(x=>x.title||x.textContent),
  storyContinuity:document.querySelector("#storyIntelligenceMeta")?.textContent||""
 }));
 assert.equal(visualMeta.sceneCount,6,"The live Story Lab did not display six generated scenes.");
 assert.ok(visualMeta.canvasWidth>0&&visualMeta.canvasHeight>0,"Canvas has no render dimensions.");
 for(let i=0;i<6;i++){
  await page.locator("#framePills .frame-pill").nth(i).click();
  await page.waitForTimeout(250);
  await page.locator("#scene").screenshot({path:proofDir+"/scene-"+(i+1)+".png"});
 }
 await page.locator("#durSlider").evaluate(el=>{el.value="3";el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}))});
 await page.evaluate(()=>{
  const original=window.setTimeout.bind(window);
  window.setTimeout=(fn,ms,...args)=>original(fn,ms===6000?18000:ms,...args);
 });
 await page.locator("#recBtn").click();
 await page.waitForFunction(()=>{const a=document.querySelector("#dlLink");return a&&!a.hidden&&a.href.startsWith("blob:")},null,{timeout:30000,polling:250});
 const [download]=await Promise.all([
  page.waitForEvent("download",{timeout:30000}),
  page.locator("#dlLink").click()
 ]);
 const videoPath=proofDir+"/navi-shepherd-story.webm";
 await download.saveAs(videoPath);
 const stat=fs.statSync(videoPath);
 assert.ok(stat.size>50000,"Recorded story video is unexpectedly small: "+stat.size);
 assert.deepEqual(browserErrors,[],"Story Lab browser errors: "+browserErrors.join(" | "));
 console.log("LIVE_STORY_VISUAL_PROOF "+JSON.stringify({...visualMeta,videoPath,videoBytes:stat.size,screenshotCount:6,browserErrors}));
}catch(error){
 try{await page.screenshot({path:proofDir+"/failure.png",fullPage:true})}catch{}
 console.error("LIVE_STORY_VISUAL_PROOF_FAILED "+String(error&&error.stack||error));
 throw error;
}finally{
 await context.close();
 await browser.close();
}
