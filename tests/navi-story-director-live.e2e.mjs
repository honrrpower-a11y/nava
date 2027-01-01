import assert from "node:assert/strict";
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
const plan=await director.create("داستان مردی که دنبال سگ گمشده‌اش می‌گردد","auto",{
 token,expiry:Date.now()+120000,apiUrl:API+"/navi-chat",fetchImpl:apiFetch,
 onResponse:data=>{const p=data.storyPlan,s=p&&p.slides||[];console.log("LIVE_PLAN_SHAPE",JSON.stringify({version:p&&p.version,slideCount:s.length,continuityLength:String(p&&p.continuity||"").length,keys:Object.keys(p||{}),characters:s.map(slide=>(slide.characters||[]).map(ch=>({id:ch.id,kind:ch.kind,appearanceLength:String(ch.appearance||"").length}))),sceneDescriptions:s.map(slide=>String(slide.sceneDescription||"").length)}))}
 });
assert.equal(plan.frames.length,6,"NAVI must return exactly six directed scenes");
assert.ok(plan.continuity.length>0,"NAVI must return character and environment continuity metadata");
console.log("LIVE_STORY_METRICS",JSON.stringify({continuityLength:plan.continuity.length,sceneCharacters:plan.frames.map(frame=>frame.aiSlide.characters.length),sceneElements:plan.frames.map(frame=>frame.aiSlide.elements.length)}));
for(const [index,frame] of plan.frames.entries()){
 assert.ok(frame.aiScenePlan,"Scene "+(index+1)+" must be AI-authored and renderer-ready");
 assert.ok(frame.aiSlide.elements.length>=1,"Scene "+(index+1)+" is missing renderer elements");
 assert.ok(frame.aiSlide.characters.length>0,"Scene "+(index+1)+" must include its directed character placements");
 assert.ok(frame.title&&frame.subtitle,"Scene "+(index+1)+" must include title and explanatory text");
}

const canvasCode=await director.createCanvasCode("داستان مردی که دنبال سگ گمشده‌اش می‌گردد",plan,{
 token,expiry:Date.now()+300000,apiUrl:API+"/navi-chat",fetchImpl:apiFetch
});
assert.ok(canvasCode.length>=120,"NAVI must return substantive direct Canvas source");
assert.match(canvasCode,/sceneIndex/,"Canvas source must select among six scene designs");
assert.doesNotMatch(canvasCode,/<\/script|\b(?:document|window|globalThis|fetch|XMLHttpRequest|WebSocket|Worker|eval)\b|\bnew\s+Function\b/i,"Canvas source must stay inside the restricted drawing contract");
console.log("LIVE_CANVAS_CODE_METRICS",JSON.stringify({length:canvasCode.length,sceneIndexBranches:(canvasCode.match(/sceneIndex/g)||[]).length}));
console.log("PASS live NAVI Story Director and Canvas Code: authenticated request, six complete AI-directed scenes, visual elements and character continuity.");
