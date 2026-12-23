(function(root){
 "use strict";
 const MAX_SHOTS=12;
 const aliases={
  duration:["seconds","duration","displayDuration","displaySeconds","displayTime","sceneDuration","showDuration","showTime","مدت نمایش","مدت صحنه","زمان نمایش","زمان صحنه"],
  motion:["motion","motionSeconds","motionDuration","movementDuration","movementSeconds","movementTime","actionDuration","actionTime","مدت حرکت","زمان حرکت"],
  mode:["mode","connection","connectionType","transition","continuity","اتصال","نوع اتصال"],
  description:["description","visualDescription","sceneDescription","visualPrompt","visual","action","visualAction","شرح بصری","شرح","کنش","تصویر"],
  caption:["caption","text","overlayText","onScreenText","subtitle","writtenText","نوشته","متن"]
 };
 const labelMatchers={
  duration:/(?:مدت\s*(?:نمایش|صحنه)|زمان\s*(?:نمایش|صحنه)|display\s*duration|scene\s*duration|(?<!motion )(?<!display )(?<!scene )duration|seconds)\s*[:：=]/ig,
  motion:/(?:مدت\s*حرکت|زمان\s*حرکت|movement\s*duration|motion\s*duration|motion\s*seconds)\s*[:：=]/ig,
  mode:/(?:اتصال|نوع\s*اتصال|transition|continuity|connection)\s*[:：=]/ig,
  description:/(?:شرح\s*بصری|شرح|کنش|تصویر|visual\s*description|scene\s*description|description|action)\s*[:：=]/ig,
  caption:/(?:نوشته|متن|caption|on[\s-]*screen\s*text|subtitle)\s*[:：=]/ig
 };
 const cleanText=value=>String(value??"").replace(/\u00a0/g," ").trim();
 const keyNorm=value=>String(value||"").replace(/[\s_-]+/g,"").toLowerCase();
 function getField(obj,kind){
  if(!obj||typeof obj!=="object")return undefined;
  const wanted=new Set(aliases[kind].map(keyNorm));
  for(const [key,value] of Object.entries(obj))if(wanted.has(keyNorm(key)))return value;
  return undefined;
 }
 function parseSeconds(value){
  if(typeof value==="number")return value;
  const text=cleanText(value).replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/٫/g,".");
  const normalized=text.trim().replace(/,/g,".").replace(/[\u200c\u200f\u202a-\u202e]/g,"");
  const match=normalized.match(/^(?:(?:مدت|زمان)\s*[:：=]\s*)?(\d{1,3}(?:\.\d{1,2})?)\s*(?:(?:ثانیه(?:ای)?|seconds?|secs?|sec|s))?[.!،؛]?$/i);
  return match?Number(match[1]):NaN;
 }
 function parseMode(value){
  const text=cleanText(value).replace(/[يى]/g,"ی").replace(/ك/g,"ک").toLowerCase();
  if(/(?:ادامه|پیوسته|تداوم|استمرار|بدون\s*برش|بدون\s*تغییر\s*نما|اتصال\s*به\s*مرحله\s*قبل|همان\s*صحنه|continue|same|match|dissolve)/i.test(text))return "continue";
  if(/(?:برش|کات|قطع|صحنه\s*جدید|نمای\s*مستقل|جدا|cut|new|hard\s*cut)/i.test(text))return "cut";
  return null;
 }
 function extractRowsFromObject(raw){
  let parsed=raw;
  if(typeof raw==="string"){
   const fence=String.fromCharCode(96).repeat(3);
   let source=raw.trim().replace(/^\uFEFF/,"");
   if(source.startsWith(fence))source=source.slice(3).replace(/^(?:json|javascript|js)\s*/i,"");
   if(source.endsWith(fence))source=source.slice(0,-3);
   source=source.trim();
   if(!/^[\[{]/.test(source))return null;
   try{parsed=JSON.parse(source);}catch(_){return null;}
  }
  if(Array.isArray(parsed))return parsed;
  if(!parsed||typeof parsed!=="object")return null;
  const sound=parsed.sound??parsed.audio??parsed.soundEffect??parsed.timeline?.sound;
  for(const key of ["shots","steps","scenes","stages","timeline","segments","items"]){
   if(Array.isArray(parsed[key])){const rows=parsed[key].slice();rows.sound=sound;return rows;}
   if(parsed[key]&&typeof parsed[key]==="object"){
    for(const nested of ["shots","steps","scenes","stages","segments","items"])if(Array.isArray(parsed[key][nested])){const rows=parsed[key][nested].slice();rows.sound=sound??parsed[key].sound;return rows;}
   }
  }
  return null;
 }
 function objectRow(row){
  if(Array.isArray(row)){
   if(row.length<5)return null;
   return {duration:row[0],motion:row[1],mode:row[2],description:row[3],caption:row.slice(4).join(" | ")};
  }
  if(!row||typeof row!=="object")return null;
  const strip=(value,pattern)=>typeof value==="string"?value.replace(pattern,"").trim():value;
  return {
   duration:strip(getField(row,"duration"),/^(?:مدت\s*(?:نمایش|صحنه)|زمان\s*(?:نمایش|صحنه)|display\s*duration|scene\s*duration|duration|seconds)\s*[:：=]\s*/i),
   motion:strip(getField(row,"motion"),/^(?:مدت\s*حرکت|زمان\s*حرکت|movement\s*duration|motion\s*duration|motion\s*seconds)\s*[:：=]\s*/i),
   mode:strip(getField(row,"mode"),/^(?:اتصال|نوع\s*اتصال|transition|continuity|connection)\s*[:：=]\s*/i),
   description:strip(getField(row,"description"),/^(?:شرح\s*بصری|شرح|کنش|تصویر|visual\s*description|scene\s*description|description|action)\s*[:：=]\s*/i),
   caption:strip(getField(row,"caption"),/^(?:نوشته|متن|caption|on[\s-]*screen\s*text|subtitle)\s*[:：=]\s*/i)
  };
 }
 function pipeRow(line){
  const trimmed=line.trim().replace(/^[|｜]/,"").replace(/[|｜]$/,"").trim();
  const separator=trimmed.includes("|")?"|":trimmed.includes("｜")?"｜":trimmed.includes("\t")?"\t":null;
  if(!separator)return null;
  const fields=trimmed.split(separator).map(cleanText);
  if(fields.length<5)return null;
  return {duration:fields[0],motion:fields[1],mode:fields[2],description:fields[3],caption:fields.slice(4).join(" | ")};
 }
 function labeledRow(line){
  const found=[];
  for(const [kind,re] of Object.entries(labelMatchers)){
   re.lastIndex=0;
   let match;
   while((match=re.exec(line)))found.push({kind,start:match.index,end:re.lastIndex});
  }
  found.sort((a,b)=>a.start-b.start);
  if(found.length!==5||new Set(found.map(x=>x.kind)).size!==5)return null;
  const values={};
  for(let i=0;i<found.length;i++)values[found[i].kind]=line.slice(found[i].end,i+1<found.length?found[i+1].start:line.length).replace(/^[\s؛;,|]+|[\s؛;,|]+$/g,"").trim();
  return values;
 }
  function tableHeader(fields){
   const kinds=fields.map(cell=>{
    const value=cleanText(cell).replace(/^\*+|\*+$/g,"").replace(/:$/,"").trim().toLowerCase();
    if(/^(?:ردیف|شماره|مرحله|صحنه|step|scene|no\.?|#)$/.test(value))return "index";
    if(/^(?:مدت\s*(?:نمایش|صحنه)|زمان\s*(?:نمایش|صحنه)|duration|display\s*duration|display\s*time|seconds?)$/.test(value))return "duration";
    if(/^(?:مدت\s*حرکت|زمان\s*حرکت|motion(?:\s*duration|\s*seconds?)?|movement\s*duration)$/.test(value))return "motion";
    if(/^(?:اتصال|نوع\s*اتصال|transition|mode|connection|continuity)$/.test(value))return "mode";
    if(/^(?:شرح(?:\s*بصری)?|کنش|تصویر|visual(?:\s*description)?|description|action)$/.test(value))return "description";
    if(/^(?:نوشته|متن|caption|subtitle|on[ -]*screen\s*text)$/.test(value))return "caption";
    return null;
   });
   const required=["duration","motion","mode","description","caption"];
   if(required.every(kind=>kinds.includes(kind))&&kinds.every(Boolean)&&kinds.filter(x=>x==="index").length<=1)return kinds;
   return null;
  }
  function parseLineRows(source){
   const rows=[];let columns=null;
   for(let line of source.split(/\r?\n/)){
    line=line.trim().replace(/^\s*(?:[-•*]+|[0-9۰-۹٠-٩]+[.)])\s+/,"").replace(/\*\*/g,"");
    if(!line)continue;
    const sound=line.match(/^(?:صدا|افکت صوتی|sound)\s*[:：]\s*([a-z-]+)\s*$/i);
    if(sound){rows.sound=sound[1].toLowerCase();continue;}
    if(/^(?:مرحله|صحنه)\s*[0-9۰-۹٠-٩]+\s*[:：]?$/i.test(line)||/^(?:NAVI\s*(?:—|-)?\s*(?:VIDEO\s*)?(?:TIMELINE|DIRECTOR)|(?:روایت|سناریو|زمان.?بندی|مراحل|صحنه‌ها|جدول)(?:\s*(?:ویدئو|ویدیویی))?\s*[:：]?)$/i.test(line))continue;
    const pipe=pipeRow(line);
    if(pipe){
     const separator=line.includes("|")?"|":line.includes("｜")?"｜":"\t";
     const fields=line.replace(/^[|｜]/,"").replace(/[|｜]$/,"").trim().split(separator).map(cleanText);
     const header=tableHeader(fields);
     if(header){columns=header;continue;}
     if(columns){
      if(fields.every(x=>/^:?-{2,}:?$/.test(x)))continue;
      if(fields.length<columns.length)throw Error("یکی از ردیف‌های جدول زمان‌بندی ناقص است.");
      const row={};
      for(let i=0;i<columns.length;i++)if(columns[i]!=="index")row[columns[i]]=fields[i];
      if(fields.length>columns.length&&columns.includes("caption"))row.caption=[row.caption,...fields.slice(columns.length)].join(" | ");
      rows.push(row);continue;
     }
     if(pipe.duration&&/^(?:مدت(?: نمایش| صحنه)?|زمان(?: نمایش| صحنه)?|duration|scene(?: duration)?|display duration|display time)$/i.test(pipe.duration)&&/^(?:اتصال|نوع|transition|mode|connection)$/i.test(pipe.mode))continue;
     if([pipe.duration,pipe.motion,pipe.mode,pipe.description,pipe.caption].every(x=>/^:?-{2,}:?$/.test(x)))continue;
     rows.push(pipe);continue;
    }
    const labeled=labeledRow(line);
    if(labeled){rows.push(labeled);continue;}
    if(/^(?:\*{0,2}(?:توضیح|یادداشت|راهنما|نکته|جمع.?بندی|مجموع مدت|مدت کل|زمان کل)\s*[:：]|[-—_=]{3,}$)/i.test(line))continue;
    throw Error("قالب یکی از ردیف‌های زمان‌بندی قابل تشخیص نیست؛ هر مرحله باید مدت نمایش، مدت حرکت، اتصال، شرح بصری و نوشته داشته باشد.");
   }
   rows.sound=rows.sound||"none";
   return rows;
  }

 function normalize(raw,options={}){
  const {requestedSeconds=null,photoCount=0,includeText=true,includeSound=true,sounds=[]}=options;
  let rows=extractRowsFromObject(raw),sound="none";
  if(rows)sound=rows.sound||"none";
  else{
   if(typeof raw!=="string"||raw.length>14000)throw Error("روایت ویدئو قابل خواندن نیست.");
   const fence=String.fromCharCode(96).repeat(3);
   let clean=raw.trim().replace(/^\uFEFF/,"");
   if(clean.startsWith(fence))clean=clean.slice(3).replace(/^(?:text|txt|plaintext|markdown)\s*/i,"");
   if(clean.endsWith(fence))clean=clean.slice(0,-3);
   rows=parseLineRows(clean.trim());sound=rows.sound||"none";
  }
  if(!Array.isArray(rows)||!rows.length)throw Error("روایت ویدئو یا مراحل اصلی ناقص‌اند.");
  if(rows.length>MAX_SHOTS)throw Error("روایت از ظرفیت امن تعداد صحنه‌ها بیشتر است.");
  const shots=[],seen=new Set();
  for(const rawRow of rows){
   const row=objectRow(rawRow);
   if(!row)throw Error("هر مرحله باید پنج فیلد استاندارد داشته باشد.");
   const seconds=parseSeconds(row.duration),motionSeconds=parseSeconds(row.motion),mode=parseMode(row.mode);
   const description=cleanText(row.description),caption=cleanText(row.caption);
   const stage="مرحله "+(shots.length+1)+": ";
   if(!Number.isFinite(seconds))throw Error(stage+"مدت نمایش قابل تبدیل به ثانیه نیست («"+String(row.duration??"").slice(0,70)+"»).");
   if(seconds<.1||seconds>180)throw Error(stage+"مدت نمایش باید بین ۰٫۱ تا ۱۸۰ ثانیه باشد؛ مقدار دریافتی "+seconds+" است.");
   if(!Number.isFinite(motionSeconds)||motionSeconds<0)throw Error(stage+"مدت حرکت معتبر نیست («"+String(row.motion??"").slice(0,70)+"»).");
   if(motionSeconds>seconds)throw Error(stage+"مدت حرکت "+motionSeconds+" ثانیه است اما مدت نمایش "+seconds+" ثانیه است؛ مدت حرکت باید کمتر یا مساوی مدت نمایش باشد.");
   if(!mode)throw Error(stage+"نوع اتصال باید «برش» یا «ادامه» باشد.");
   if(description.length<12||description.length>700)throw Error(stage+"شرح بصری باید بین ۱۲ تا ۷۰۰ نویسه باشد.");
   if(caption.length>420)throw Error(stage+"نوشته بیش از ۴۲۰ نویسه است.");
   if(includeText&&(!caption||/^(?:-|—|none|بدون متن)$/i.test(caption)))throw Error("نوشتهٔ یکی از مراحل ناقص است.");
   const key=description.replace(/\s+/g," ").trim();
   if(seen.has(key))throw Error("مراحل روایت تکراری‌اند.");
   seen.add(key);
   shots.push({seconds,motionSeconds,mode:shots.length===0?"cut":mode,description,caption:includeText?caption:""});
  }
  if(shots.length<Math.max(1,photoCount))throw Error("روایت یا تصاویر اصلی ناقص‌اند.");
  const total=Math.round(shots.reduce((sum,shot)=>sum+shot.seconds,0)*100)/100;
  if(total<1||total>180)throw Error("مدت روایت خارج از ظرفیت خروجی یک تا ۱۸۰ ثانیه است.");
  if(requestedSeconds!=null&&Math.abs(total-requestedSeconds)>.005)throw Error("مدت کل درخواستی "+requestedSeconds+" ثانیه است، اما مجموع نمایش مراحل "+total+" ثانیه شده است. خودت زمان‌بندی کامل را دقیق اصلاح کن.");
  return {shots,sound:includeSound&&sounds.includes(sound)?sound:"none"};
 }
 const api={normalize,parseSeconds,parseMode};
 root.NavaDirectTimelineNormalizer=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
