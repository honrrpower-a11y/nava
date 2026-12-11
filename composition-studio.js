(() => {
"use strict";
const form=document.querySelector(".composition-brief-card"), card=document.querySelector(".composition-score-card");
if(!form||!card||form.dataset.compositionReady)return;form.dataset.compositionReady="1";
const midiActions=form.querySelector(".studio-brief-actions");
const midiButton=document.createElement("button");midiButton.type="button";midiButton.className="btn-secondary";midiButton.textContent="ورود فایل MIDI";
const midiInput=document.createElement("input");midiInput.type="file";midiInput.accept=".mid,.midi,audio/midi,audio/x-midi";midiInput.hidden=true;midiInput.setAttribute("aria-label","انتخاب فایل MIDI");
midiButton.addEventListener("click",()=>midiInput.click());
midiInput.addEventListener("change",async()=>{try{await importMidiFile(midiInput.files?.[0])}catch(error){let status=card.querySelector(".composition-status-live");if(!status){status=document.createElement("p");status.className="composition-status-live";card.append(status)}status.textContent="ورود MIDI ناموفق بود: "+String(error?.message||error)}finally{midiInput.value=""}});
midiActions?.append(midiButton,midiInput);

const $=id=>document.getElementById(id), names=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
let piece=null,validationBase=null,ctx=null,compositionProposal=null,previousPiece=null,playbackTimer=null,playbackGeneration=0,staffPage=0;
function hash(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
function rng(seed){return()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296}}
function keyInfo(){let s=($("studioKey-compose")?.value||"").toLowerCase();let m=s.match(/\b([a-g])\s*(#|b)?\s*(major|minor|ماژور|مینور)?\b/i);let fa=[["دو",0],["ر",2],["می",4],["فا",5],["سل",7],["لا",9],["سی",11]];let fm=fa.find(([n])=>s.includes(n));let root=m?names.indexOf(m[1].toUpperCase()+(m[2]==="#"?"#":"")):(fm?fm[1]:0);let minor=/minor|مینور/.test(s);return{root:root<0?0:root,scale:minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]}}
function label(n){return names[n%12]+(Math.floor(n/12)-1)}
function durationLabel(n,denominator){let q=n*4/denominator;if(Math.abs(q-4)<.001)return"گرد";if(Math.abs(q-2)<.001)return"سفید";if(Math.abs(q-1)<.001)return"سیاه";if(Math.abs(q-.5)<.001)return"چنگ";if(Math.abs(q-.25)<.001)return"دولاچنگ";if(Math.abs(q-1.5)<.001)return"سیاه نقطه‌دار";if(Math.abs(q-3)<.001)return"سفید نقطه‌دار";return q+" ضرب"}
function restSegments(){const out=[],mi=window.NAVACompositionCore.meterInfo(piece.meter);for(let bar=0;bar<(piece.bars||16);bar++){const ns=piece.melody.filter(n=>n.bar===bar).sort((a,b)=>a.beat-b.beat);if(!ns.length)continue;const first=ns[0],last=ns[ns.length-1],leading=first.beat;if(leading>.001)out.push({bar,kind:"start",from:0,to:first.beat,beats:leading});for(let i=1;i<ns.length;i++){const from=ns[i-1].beat+ns[i-1].beats,to=ns[i].beat;if(to-from>.001)out.push({bar,kind:"middle",from,to,beats:to-from})}const trailing=mi.beats-(last.beat+last.beats);if(trailing>.001)out.push({bar,kind:"end",from:last.beat+last.beats,to:mi.beats,beats:trailing})}return out}
function restDurationOptions(rest){const mi=window.NAVACompositionCore.meterInfo(piece.meter),ns=piece.melody.filter(n=>n.bar===rest.bar).sort((a,b)=>a.beat-b.beat),last=ns[ns.length-1],room=rest.kind==="end"?Math.max(0,last.beats-.25):Math.max(0,mi.beats-(last.beat+last.beats)),values=[.25,.5,.75,1,1.25,1.5,1.75,2,2.5,3].filter(v=>v<=rest.beats+room+1e-8);if(!values.some(v=>Math.abs(v-rest.beats)<1e-8))values.push(rest.beats);return values.sort((a,b)=>b-a)}
function durationOptions(index,n,denominator){
 const next=piece.melody[index+1],max=next&&next.bar===n.bar?next.beat-n.beat:window.NAVACompositionCore.meterInfo(piece.meter).beats-n.beat;
 const values=[4,3,2,1.5,1,.75,.5,.25].map(q=>({beats:q*denominator/4,label:durationLabel(q*denominator/4,denominator)})).filter(v=>v.beats<=max+1e-8);
 if(!values.some(v=>Math.abs(v.beats-n.beats)<1e-8))values.push({beats:n.beats,label:durationLabel(n.beats,denominator)});
 values.sort((a,b)=>b.beats-a.beats);
 return values;
}
function draw(){
 const c=$("compositionScoreCanvas");if(!c||!piece)return;
 const pageSize=4,pageCount=Math.max(1,Math.ceil((piece.bars||16)/pageSize));
 staffPage=Math.max(0,Math.min(pageCount-1,staffPage));
 const firstBar=staffPage*pageSize,lastBar=Math.min(piece.bars||16,firstBar+pageSize);
 const w=Math.max(620,c.clientWidth||760),h=250,d=Math.min(devicePixelRatio||1,2),x=c.getContext("2d");
 c.width=w*d;c.height=h*d;x.scale(d,d);x.clearRect(0,0,w,h);
 const left=76,right=w-24,top=64,lineGap=13,staffBottom=top+4*lineGap,usable=right-left;
 x.strokeStyle="rgba(135,155,185,.72)";x.lineWidth=1;
 for(let i=0;i<5;i++){x.beginPath();x.moveTo(left,top+i*lineGap);x.lineTo(right,top+i*lineGap);x.stroke()}
 x.fillStyle="currentColor";x.font="42px serif";x.fillText("𝄞",20,112);
 const mi=window.NAVACompositionCore.meterInfo(piece.meter),bars=piece.bars||16;
 const pageStart=firstBar*mi.beats,pageEnd=lastBar*mi.beats,total=Math.max(mi.beats,pageEnd-pageStart);
 for(let b=firstBar;b<=lastBar;b++){const bx=left+usable*(b-firstBar)/(lastBar-firstBar||1);x.strokeStyle=b===firstBar||b===lastBar?"rgba(135,155,185,.8)":"rgba(135,155,185,.45)";x.beginPath();x.moveTo(bx,top-5);x.lineTo(bx,staffBottom+12);x.stroke();if(b<lastBar){x.fillStyle="currentColor";x.font="11px sans-serif";x.fillText(String(b+1),bx+4,top-12)}}
 const timeX=t=>left+usable*Math.max(0,Math.min(total,t-pageStart))/total;
 const events=piece.melody.filter(n=>n.bar>=firstBar&&n.bar<lastBar).slice().sort((a,b)=>(a.bar*mi.beats+a.beat)-(b.bar*mi.beats+b.beat));
 let cursor=pageStart;
 function restMark(px,dur){x.save();x.fillStyle="#a87926";x.font="20px serif";const sym=dur>=3.5?"𝄻":dur>=1.5?"𝄼":dur>=.75?"𝄽":"𝄾";x.fillText(sym,px-5,staffBottom-3);x.restore()}
 events.forEach(n=>{
  const at=n.bar*mi.beats+n.beat,finish=at+n.beats,px=timeX(at),py=staffBottom-(n.midi-64)*2.35;
  if(at>cursor+.001)restMark(timeX(cursor)+(timeX(at)-timeX(cursor))/2,at-cursor);
  const dur=n.beats*4/mi.denominator,noteW=Math.max(7,Math.min(13,(timeX(finish)-px)*.24+7));
  x.save();x.translate(px,py);x.rotate(-.28);x.beginPath();x.ellipse(0,0,noteW/2,5,0,0,Math.PI*2);
  if(dur>=2){x.fillStyle="#f7f9fc";x.fill();x.strokeStyle="#3979cf";x.lineWidth=2;x.stroke()}else{x.fillStyle="#4f8cff";x.fill()}
  x.restore();
  if(Math.abs(dur-1.5)<.001||Math.abs(dur-3)<.001){x.fillStyle="#3979cf";x.beginPath();x.arc(px+noteW/2+4,py-1,2.2,0,Math.PI*2);x.fill()}
  if(dur<4){x.strokeStyle="#3979cf";x.lineWidth=1.5;const stemX=px+noteW/2-1,stemTop=py-29;x.beginPath();x.moveTo(stemX,py);x.lineTo(stemX,stemTop);x.stroke();if(dur<=.5){x.beginPath();x.moveTo(stemX,stemTop);x.quadraticCurveTo(stemX+12,stemTop+7,stemX+5,stemTop+15);x.stroke()}if(dur<=.25){x.beginPath();x.moveTo(stemX,stemTop+8);x.quadraticCurveTo(stemX+12,stemTop+15,stemX+5,stemTop+23);x.stroke()}}
  cursor=finish;
 });
 const pageFinish=pageEnd;if(cursor<pageFinish-.001)restMark(timeX(cursor)+(right-timeX(cursor))/2,pageFinish-cursor);
 x.fillStyle="currentColor";x.font="11px sans-serif";x.fillText("میزان‌های "+(firstBar+1)+" تا "+lastBar+" از "+bars+" · نمایش صفحه‌ای پارتیتور",left,232);
 const label=$("compositionStaffPageLabel");if(label)label.textContent="صفحه "+(staffPage+1)+" از "+pageCount+" · میزان‌های "+(firstBar+1)+" تا "+lastBar;
 const prev=$("compositionStaffPrev"),next=$("compositionStaffNext");if(prev)prev.disabled=staffPage===0;if(next)next.disabled=staffPage>=pageCount-1;
}
function playSafely(target){const status=card.querySelector(".composition-status-live");if(status)status.textContent="در حال آماده‌سازی پیش‌نمایش صوتی…";play(target).then(()=>{if(status)status.textContent="زمان‌بندی مرحله‌ای پیش‌نمایش آغاز شد؛ این پیام به‌تنهایی شنیده‌شدن صدا از بلندگوی دستگاه را تأیید نمی‌کند."}).catch(error=>{if(status)status.textContent="پخش پیش‌نمایش ناموفق بود: "+String(error?.message||error);});}
function render(){
const denominator=window.NAVACompositionCore.meterInfo(piece.meter).denominator;
const noteItems=piece.melody.map((n,i)=>{
 const duration=durationLabel(n.beats,denominator);
 const pitchOptions=Array.from({length:61},(_,j)=>36+j).map(v=>'<option value="'+v+'" '+(v===n.midi?'selected':'')+'>'+label(v)+'</option>').join("");
 const rhythmOptions=durationOptions(i,n,denominator).map(v=>'<option value="'+v.beats+'" '+(Math.abs(v.beats-n.beats)<1e-8?'selected':'')+'>'+v.label+'</option>').join("");
 return '<label class="composition-note"><span>'+(i+1)+'</span><select class="composition-note-duration-select" data-duration-index="'+i+'" aria-label="کشش نت '+(i+1)+'">'+rhythmOptions+'</select><select data-note-index="'+i+'" aria-label="ارتفاع نت '+(i+1)+'">'+pitchOptions+'</select></label>';
}).join("");
const trackItems=(piece.tracks||[{name:"ملودی",instrument:"پیانو",notes:piece.melody},{name:"همراهی هارمونیک",instrument:"آکوردها",notes:[]}]).map(t=>'<div class="composition-track-item"><strong>'+String(t.name||t.role||"پارت").replace(/[&<>"]/g,ch=>ch==="&"?"&amp;":ch==="<"?"&lt;":ch===">"?"&gt;":"&quot;")+'</strong><span>'+String(t.instrument||"ساز").replace(/[&<>"]/g,ch=>ch==="&"?"&amp;":ch==="<"?"&lt;":ch===">"?"&gt;":"&quot;")+'</span><small>'+(t.notes?.length||0)+' نت</small></div>').join("");
const openFolds=[...card.querySelectorAll(".composition-fold")].map(el=>el.open);
const restItems=restSegments().map((r,i)=>'<label class="composition-rest"><span>سکوت '+(i+1)+' · '+(r.kind==="start"?"ابتدای میزان":r.kind==="end"?"انتهای میزان":"میان نت‌ها")+' · میزان '+(r.bar+1)+'</span><select data-rest-index="'+i+'" aria-label="کشش سکوت '+(i+1)+'">'+restDurationOptions(r).map(v=>'<option value="'+v+'" '+(Math.abs(v-r.beats)<1e-8?'selected':'')+'>'+durationLabel(v,denominator)+'</option>').join('')+'</select></label>').join("");
card.innerHTML='<span class="studio-step">میز کار آهنگ‌سازی</span><h2>پارتیتور و ملودی</h2><p class="composition-status-live" role="status">پیش‌نویس موسیقایی ساخته شد؛ ملودی جمله‌بندی و فرود مشخص دارد. این خروجی هنوز پیشنهاد تأییدشدهٔ NAVI نیست.</p><div class="composition-score-meta"><span>گام: '+names[piece.k.root]+' '+(piece.k.scale[2]===3?'مینور':'ماژور')+'</span><span>تمپو: '+piece.bpm+' BPM</span><span>میزان‌نما: '+piece.meter+'</span></div><h3>پارتیتور — نمایش ۴ میزان در هر صفحه</h3><div class="composition-staff-pager"><button type="button" class="btn-secondary" id="compositionStaffPrev" aria-label="صفحه قبلی">صفحه قبل</button><span id="compositionStaffPageLabel" aria-live="polite"></span><button type="button" class="btn-secondary" id="compositionStaffNext" aria-label="صفحه بعد">صفحه بعد</button></div><canvas id="compositionScoreCanvas" class="composition-score-canvas" aria-label="پیش‌نمایش ملودی روی حامل"></canvas><details class="composition-fold"><summary>پارت‌های تنظیم و سازبندی</summary><div class="composition-track-list">'+trackItems+'</div></details><details class="composition-fold"><summary>نت‌ها و ویرایش ملودی ('+piece.melody.length+' نت)</summary><p class="composition-duration-legend">راهنمای کشش: چنگ = نیم‌ضرب، سیاه = یک ضرب، سیاه نقطه‌دار = یک‌ونیم ضرب، سفید = دو ضرب.</p><div class="composition-note-grid">'+noteItems+'</div></details><details class="composition-fold"><summary>سکوت‌ها و ویرایش کشش ('+restSegments().length+' مورد)</summary><div class="composition-rest-grid">'+(restItems||'<p>در این پیش‌نویس سکوت میان نت‌ها وجود ندارد.</p>')+'</div></details><details class="composition-fold"><summary>توالی آکوردها ('+piece.chords.length+' آکورد)</summary><div class="composition-chord-row">'+piece.chords.map((a,i)=>'<span class="composition-chord">'+(i+1)+'. '+a.map(v=>names[v%12]).join(" · ")+'</span>').join("")+'</div></details><div class="composition-editor-actions"><button type="button" class="btn-primary" id="compositionPlay">▶ شنیدن پیش‌نمایش</button><button type="button" class="btn-secondary" id="compositionMidi">خروجی MIDI</button><button type="button" class="btn-secondary" id="compositionMusicXml">خروجی MusicXML</button></div><p class="studio-note">پیش‌نمایش فعلی با سنتزگر داخلی مرورگر ساخته می‌شود؛ برای صدای آکوستیک واقعی سازها به نمونه‌های صوتی (SoundFont) نیاز است.</p>';
card.querySelectorAll(".composition-fold").forEach((el,i)=>{el.open=openFolds[i]===true});draw();$("compositionStaffPrev").onclick=()=>{staffPage=Math.max(0,staffPage-1);draw()};$("compositionStaffNext").onclick=()=>{staffPage=Math.min(Math.ceil((piece.bars||16)/4)-1,staffPage+1);draw()};card.querySelectorAll("[data-note-index]").forEach(el=>el.addEventListener("change",()=>{piece.melody[+el.dataset.noteIndex].midi=+el.value;draw()}));card.querySelectorAll("[data-duration-index]").forEach(el=>el.addEventListener("change",()=>{const index=+el.dataset.durationIndex;piece.melody[index].beats=Number(el.value);const note=el.closest(".composition-note");const status=card.querySelector(".composition-status-live");if(status)status.textContent="کشش نت "+(index+1)+" به «"+durationLabel(piece.melody[index].beats,denominator)+"» تغییر کرد؛ پخش و خروجی‌ها از مقدار جدید استفاده می‌کنند.";render();renderUndo()}));card.querySelectorAll("[data-rest-index]").forEach(el=>el.addEventListener("change",()=>{const rest=restSegments()[+el.dataset.restIndex],delta=Number(el.value)-rest.beats,mi=window.NAVACompositionCore.meterInfo(piece.meter),ns=piece.melody.filter(n=>n.bar===rest.bar).sort((a,b)=>a.beat-b.beat);if(rest.kind==="end"){const last=ns[ns.length-1],next=last.beats-delta;if(next<.25-1e-8){el.value=String(rest.beats);return}last.beats=next}else{const moving=rest.kind==="start"?ns:ns.filter(n=>n.beat>=rest.to-1e-8),last=ns[ns.length-1];if(last.beat+last.beats+delta>mi.beats+1e-8||moving.some(n=>n.beat+delta<-.001)){el.value=String(rest.beats);return}moving.forEach(n=>{n.beat+=delta})}const status=card.querySelector(".composition-status-live");if(status)status.textContent="کشش سکوت تغییر کرد؛ جایگاه یا کشش نت مجاور تنظیم شد و پخش و خروجی‌ها به‌روز شدند.";render();renderUndo()}));
$("compositionPlay").onclick=()=>playSafely(piece);$("compositionMidi").onclick=midi;$("compositionMusicXml").onclick=musicxml
}

function parseMidiFile(buffer){
 const bytes=new Uint8Array(buffer);let pos=0;
 const u16=()=>{if(pos+2>bytes.length)throw Error("فایل MIDI ناقص است.");const v=(bytes[pos]<<8)|bytes[pos+1];pos+=2;return v};
 const u32=()=>{if(pos+4>bytes.length)throw Error("فایل MIDI ناقص است.");const v=(bytes[pos]*0x1000000)+(bytes[pos+1]<<16)+(bytes[pos+2]<<8)+bytes[pos+3];pos+=4;return v};
 const ascii=n=>{if(pos+n>bytes.length)throw Error("ساختار فایل MIDI ناقص است.");let v="";for(let i=0;i<n;i++)v+=String.fromCharCode(bytes[pos++]);return v};
 const vlq=()=>{let value=0,count=0,b;do{if(pos>=bytes.length||count++>4)throw Error("زمان‌بندی MIDI نامعتبر است.");b=bytes[pos++];value=(value<<7)|(b&127)}while(b&128);return value};
 if(ascii(4)!=="MThd")throw Error("این فایل، MIDI معتبر نیست.");
 const headerLength=u32();if(headerLength<6||pos+headerLength>bytes.length)throw Error("سرآیند MIDI نامعتبر است.");
 const format=u16(),trackCount=u16(),division=u16();pos+=headerLength-6;
 if(format>1)throw Error("فرمت MIDI نوع ۲ پشتیبانی نمی‌شود.");
 if(division&0x8000)throw Error("فایل MIDI با زمان‌بندی SMPTE است؛ فقط زمان‌بندی مبتنی بر PPQ پشتیبانی می‌شود.");
 const ppq=division;if(!ppq)throw Error("وضوح زمانی MIDI معتبر نیست.");
 let tempo=500000,meterNumerator=4,meterDenominator=4;const parsedTracks=[];
 const programs=["پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","ارگ","ارگ","ارگ","ارگ","ارگ","ارگ","ارگ","ارگ","گیتار","گیتار","گیتار","گیتار","گیتار","گیتار","گیتار","گیتار","باس","باس","باس","باس","باس","باس","باس","باس","ویولن","ویولن","ویولا","ویولنسل","کنترباس","ویولن","ویولن","ویولن","هارپ","تیمپانی","گروه زهی","گروه زهی","گروه زهی","گروه زهی","گروه زهی","گروه زهی","گروه زهی","گروه زهی","ترومپت","ترومبون","توبا","ترومپت","هورن","هورن","هورن","هورن","ساکسوفون","ساکسوفون","ساکسوفون","ساکسوفون","ساکسوفون","ساکسوفون","ساکسوفون","ساکسوفون","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت"];
 for(let ti=0;ti<trackCount;ti++){
  if(ascii(4)!=="MTrk")throw Error("بخش یکی از ترک‌های MIDI پیدا نشد.");
  const length=u32(),end=pos+length;if(end>bytes.length)throw Error("دادهٔ یکی از ترک‌های MIDI ناقص است.");
  let tick=0,running=0,name="پارت "+(ti+1),programsByChannel={},active={},notes=[];
  while(pos<end){
   tick+=vlq();if(pos>=end)break;let status=bytes[pos];
   if(status<0x80){if(!running)throw Error("وضعیت اجرایی MIDI نامعتبر است.");status=running}else{pos++;if(status<0xf0)running=status;else running=0}
   if(status===0xff){
    const type=bytes[pos++],n=vlq();if(pos+n>end)throw Error("رویداد متای MIDI ناقص است.");
    if(type===0x03){name="";for(let i=0;i<n;i++)name+=String.fromCharCode(bytes[pos+i]);}
    if(type===0x51&&n===3)tempo=(bytes[pos]<<16)|(bytes[pos+1]<<8)|bytes[pos+2];
    if(type===0x58&&n>=2){meterNumerator=bytes[pos];meterDenominator=2**bytes[pos+1]}
    pos+=n;if(type===0x2f)break;continue;
   }
   if(status===0xf0||status===0xf7){const n=vlq();pos+=n;continue}
   const kind=status&0xf0,channel=status&15;
   if(kind===0xc0||kind===0xd0){if(pos>=end)throw Error("رویداد MIDI ناقص است.");const value=bytes[pos++];if(kind===0xc0)programsByChannel[channel]=value;continue}
   if(pos+2>end)throw Error("رویداد نت MIDI ناقص است.");const a=bytes[pos++],b=bytes[pos++];
   if(kind===0x90&&b>0){const key=channel+":"+a;(active[key]||(active[key]=[])).push({start:tick,midi:a,velocity:b,channel})}
   else if(kind===0x80||(kind===0x90&&b===0)){const key=channel+":"+a,queue=active[key];if(queue?.length){const on=queue.shift();if(tick>on.start)notes.push({...on,end:tick,program:programsByChannel[channel]||0})}}
  }
  Object.keys(active).forEach(key=>(active[key]||[]).forEach(on=>{if(tick>on.start)notes.push({...on,end:tick,program:programsByChannel[on.channel]||0})}));
  pos=end;parsedTracks.push({name,notes});
 }
 const meter=[1,2,4,8,16].includes(meterDenominator)?meterNumerator+"/"+meterDenominator:"4/4";
 const mi=window.NAVACompositionCore.meterInfo(meter),convert=(n)=>{const start=n.start/ppq,end=n.end/ppq,bar=Math.floor(start/mi.beats);return{midi:n.midi,bar,beat:Number((start-bar*mi.beats).toFixed(6)),beats:Number((end-start).toFixed(6)),velocity:n.velocity}};
 const tracks=parsedTracks.map((t,i)=>{const ns=t.notes.map(convert).sort((a,b)=>a.bar-b.bar||a.beat-b.beat);const first=t.notes[0],program=first?.program||0;return{id:"midi-"+i,name:t.name||"پارت "+(i+1),instrument:programs[program]||"پیانو",role:/drum|percussion/i.test(t.name)?"percussion":i===0?"lead":"accompaniment",notes:ns}}).filter(t=>t.notes.length);
 if(!tracks.length)throw Error("در فایل MIDI هیچ نت قابل اجرایی پیدا نشد.");
 const lead=tracks.find(t=>t.role==="lead")||tracks.slice().sort((a,b)=>b.notes.length-a.notes.length)[0];lead.role="lead";
 const all=tracks.flatMap(t=>t.notes),lastBeat=Math.max(...all.map(n=>n.bar*mi.beats+n.beat+n.beats));
 return{bpm:Math.max(1,Math.min(1000,Math.round(60000000/tempo))),meter,tracks,melody:lead.notes,chords:[],bars:Math.max(1,Math.ceil(lastBeat/mi.beats)),k:{root:0,scale:[0,2,4,5,7,9,11]},style:"واردشده از MIDI",brief:"فایل MIDI واردشده",instruments:tracks.map(t=>t.instrument).join("، "),seed:0};
}
async function importMidiFile(file){
 if(!file)return;if(file.size>20*1024*1024)throw Error("حجم فایل MIDI نباید بیشتر از ۲۰ مگابایت باشد.");
 const imported=parseMidiFile(await file.arrayBuffer());piece=imported;compositionProposal=null;previousPiece=null;staffPage=0;render();
 const status=card.querySelector(".composition-status-live");if(status)status.textContent="فایل MIDI با موفقیت خوانده شد: "+imported.tracks.length+" پارت، "+imported.melody.length+" نت در خط ملودی، "+imported.bars+" میزان. اکنون می‌توانی پارتیتور را ویرایش یا پخش کنی.";
}

function save(name,data,type){let u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1200)}
function midi(){save("nava-composition.mid",window.NAVACompositionCore.midiBytes(piece),"audio/midi")}
function musicxml(){save("nava-composition.musicxml",window.NAVACompositionCore.musicXml(piece),"application/vnd.recordare.musicxml+xml")}
function getPatch(target,instrument){
const raw=String(instrument||target.instruments||$("studioInstruments-compose")?.value||"").toLowerCase();
if(/تار|سه.?تار|عود|ساز زخمه|pluck/.test(raw))return{name:"plucked",partials:[[1,1],[2,.42],[3,.2],[4,.08]],attack:.006,decay:.16,sustain:.24,release:.12,cutoff:5200,vibrato:0};
if(/نی|فلوت|بادی|ney|flute/.test(raw))return{name:"wind",partials:[[1,1],[2,.18],[3,.06]],attack:.045,decay:.12,sustain:.72,release:.16,cutoff:3600,vibrato:3.2};
if(/سنتور|قانون|harp|dulcimer/.test(raw))return{name:"struck",partials:[[1,1],[2,.55],[3,.26],[4,.12],[5,.05]],attack:.004,decay:.42,sustain:.08,release:.24,cutoff:6800,vibrato:0};
if(/ویولن|کمانچه|string|violin/.test(raw))return{name:"strings",partials:[[1,1],[2,.34],[3,.12]],attack:.12,decay:.18,sustain:.68,release:.32,cutoff:4800,vibrato:4.4};
if(/باس|bass/.test(raw))return{name:"bass",partials:[[1,1],[2,.28],[3,.08]],attack:.012,decay:.22,sustain:.42,release:.18,cutoff:900,vibrato:0};
if(/پیانو|piano/.test(raw))return{name:"piano",partials:[[1,1],[2,.42],[3,.2],[4,.09]],attack:.004,decay:.34,sustain:.16,release:.22,cutoff:6200,vibrato:0};
return{name:"synth",partials:[[1,1],[2,.24],[3,.08]],attack:.018,decay:.2,sustain:.38,release:.18,cutoff:4600,vibrato:1.2};
}
function initAudio(){
if(ctx)return;
const AC=window.AudioContext||window.webkitAudioContext;ctx=new AC();
const master=ctx.createGain();master.gain.value=.9;
const comp=ctx.createDynamicsCompressor();comp.threshold.value=-18;comp.knee.value=18;comp.ratio.value=3;comp.attack.value=.008;comp.release.value=.22;
const dry=ctx.createGain();dry.gain.value=.95;master.connect(dry);dry.connect(comp);
const convolver=ctx.createConvolver(),length=Math.floor(ctx.sampleRate*1.65),impulse=ctx.createBuffer(2,length,ctx.sampleRate);
for(let ch=0;ch<2;ch++){const data=impulse.getChannelData(ch);for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/length,2.7)}
convolver.buffer=impulse;const wet=ctx.createGain();wet.gain.value=.12;master.connect(convolver);convolver.connect(wet);wet.connect(comp);comp.connect(ctx.destination);
ctx.__navaMaster=master;
}
function voice(midi,start,duration,velocity,patch,cents=0){
const f=440*Math.pow(2,(midi-69+cents/100)/12),amp=ctx.createGain(),filter=ctx.createBiquadFilter();
filter.type="lowpass";filter.frequency.setValueAtTime(patch.cutoff,start);filter.Q.value=.55;
const attack=Math.min(patch.attack,duration*.24),decay=Math.min(patch.decay,duration*.24),sustainAt=start+attack+decay,end=start+duration,releaseAt=Math.max(sustainAt,end-Math.min(patch.release,duration*.34));
amp.gain.setValueAtTime(.0001,start);amp.gain.linearRampToValueAtTime(Math.max(.008,velocity),start+attack);
amp.gain.exponentialRampToValueAtTime(Math.max(.006,velocity*patch.sustain),sustainAt);
amp.gain.setValueAtTime(Math.max(.006,velocity*patch.sustain),releaseAt);
amp.gain.exponentialRampToValueAtTime(.0001,end);
filter.connect(amp);amp.connect(ctx.__navaMaster);
patch.partials.forEach(([ratio,gain],index)=>{const osc=ctx.createOscillator(),level=ctx.createGain();osc.type=index===0?"sawtooth":"sine";osc.frequency.setValueAtTime(f*ratio,start);level.gain.value=gain;osc.connect(level);level.connect(filter);if(patch.vibrato&&index===0&&duration>.025){const lfo=ctx.createOscillator(),depth=ctx.createGain(),vibratoStart=start+Math.min(.12,duration*.2);lfo.frequency.value=5.1;depth.gain.value=patch.vibrato;lfo.connect(depth);depth.connect(osc.frequency);lfo.start(vibratoStart);lfo.stop(start+duration)}osc.start(start);osc.stop(start+duration+.04)});
}
function stopPlaybackScheduler(){
 if(playbackTimer!==null){clearInterval(playbackTimer);playbackTimer=null}
 playbackGeneration++;
}
async function play(target=piece){
 if(!target||!Array.isArray(target.melody))throw Error("ملودی برای پخش موجود نیست.");
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error("مرورگر از پخش صوت پشتیبانی نمی‌کند.");
 initAudio();if(ctx.state!=="running")await ctx.resume();if(ctx.state!=="running")throw Error("مرورگر اجازهٔ شروع صدای پیش‌نمایش را نداد؛ یک‌بار دیگر دکمهٔ پخش را لمس کن.");
 stopPlaybackScheduler();const generation=playbackGeneration,beat=60/target.bpm,mi=window.NAVACompositionCore.meterInfo(target.meter),unit=4/mi.denominator,events=[];
 const addEvent=(n,patch,velocity)=>{const position=(Number(n.bar)*mi.beats+Number(n.beat))*unit,duration=Number(n.beats)*unit;if(!Number.isFinite(position)||!Number.isFinite(duration)||duration<=0)return;events.push({position,duration,patch,velocity:Math.max(.025,Math.min(.2,Number(velocity)||.105)),midi:Number(n.midi),cents:Number(n.cents)||0})};
 const hasTracks=Array.isArray(target.tracks)&&target.tracks.length>0;
 if(hasTracks){target.tracks.forEach(track=>{const patch=getPatch(target,track.instrument);(track.notes||[]).forEach(n=>addEvent(n,patch,(n.velocity||86)/550))})}
 else{const patch=getPatch(target);target.melody.forEach(n=>addEvent(n,patch,.105));const totalBeats=(target.bars||16)*mi.beats*unit,slot=totalBeats/Math.max(1,target.chords?.length||1),chordPatch={...patch,attack:Math.max(.04,patch.attack),sustain:.12,release:.28,cutoff:Math.min(3200,patch.cutoff)};(target.chords||[]).forEach((ch,i)=>ch.forEach((m,j)=>{const pitch=m<24?36+(m%12):m;addEvent({midi:pitch,bar:0,beat:(i*slot+j*.012/beat)/unit,beats:Math.max(.1,slot*.92/unit)},chordPatch,.022)}))}
 if(!events.length)throw Error("نت قابل پخشی در تنظیم پیدا نشد.");
 events.sort((a,b)=>a.position-b.position||a.midi-b.midi);
 const firstEventBeat=events[0].position,origin=ctx.currentTime+.16-firstEventBeat*beat;
 events.forEach(event=>{event.start=origin+event.position*beat;event.end=event.start+event.duration*beat*.94});
 const finalTime=Math.max(...events.map(event=>event.end)),lookAhead=1.0,intervalMs=50;let cursor=0;
 const schedule=()=>{
  if(generation!==playbackGeneration)return;
  const current=ctx.currentTime,horizon=current+lookAhead;
  while(cursor<events.length&&events[cursor].start<=horizon){
   const event=events[cursor++];if(event.end<=current+.005)continue;
   const start=Math.max(event.start,current+.008),duration=Math.max(.035,event.end-start);
   voice(event.midi,start,duration,event.velocity,event.patch,event.cents);
  }
  if(cursor>=events.length&&current>=finalTime+.12){clearInterval(playbackTimer);playbackTimer=null}
 };
 schedule();
 if(cursor<events.length||ctx.currentTime<finalTime+.12)playbackTimer=setInterval(schedule,intervalMs);
}
function parseMidiFile(buffer){
 const bytes=new Uint8Array(buffer);let pos=0;
 const u16=()=>{if(pos+2>bytes.length)throw Error("فایل MIDI ناقص است.");const v=(bytes[pos]<<8)|bytes[pos+1];pos+=2;return v};
 const u32=()=>{if(pos+4>bytes.length)throw Error("فایل MIDI ناقص است.");const v=(bytes[pos]*0x1000000)+(bytes[pos+1]<<16)+(bytes[pos+2]<<8)+bytes[pos+3];pos+=4;return v};
 const ascii=n=>{if(pos+n>bytes.length)throw Error("ساختار فایل MIDI ناقص است.");let v="";for(let i=0;i<n;i++)v+=String.fromCharCode(bytes[pos++]);return v};
 const vlq=()=>{let value=0,count=0,b;do{if(pos>=bytes.length||count++>4)throw Error("زمان‌بندی MIDI نامعتبر است.");b=bytes[pos++];value=(value<<7)|(b&127)}while(b&128);return value};
 if(ascii(4)!=="MThd")throw Error("این فایل، MIDI معتبر نیست.");
 const headerLength=u32();if(headerLength<6||pos+headerLength>bytes.length)throw Error("سرآیند MIDI نامعتبر است.");
 const format=u16(),trackCount=u16(),division=u16();pos+=headerLength-6;
 if(format>1)throw Error("فرمت MIDI نوع ۲ پشتیبانی نمی‌شود.");
 if(division&0x8000)throw Error("فایل MIDI با زمان‌بندی SMPTE است؛ فقط زمان‌بندی مبتنی بر PPQ پشتیبانی می‌شود.");
 const ppq=division;if(!ppq)throw Error("وضوح زمانی MIDI معتبر نیست.");
 let tempo=500000,meterNumerator=4,meterDenominator=4;const parsedTracks=[];
 const programs=["پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","پیانو","ارگ","ارگ","ارگ","ارگ","ارگ","ارگ","ارگ","ارگ","گیتار","گیتار","گیتار","گیتار","گیتار","گیتار","گیتار","گیتار","باس","باس","باس","باس","باس","باس","باس","باس","ویولن","ویولن","ویولا","ویولنسل","کنترباس","ویولن","ویولن","ویولن","هارپ","تیمپانی","گروه زهی","گروه زهی","گروه زهی","گروه زهی","گروه زهی","گروه زهی","گروه زهی","گروه زهی","ترومپت","ترومبون","توبا","ترومپت","هورن","هورن","هورن","هورن","ساکسوفون","ساکسوفون","ساکسوفون","ساکسوفون","ساکسوفون","ساکسوفون","ساکسوفون","ساکسوفون","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت","فلوت"];
 for(let ti=0;ti<trackCount;ti++){
  if(ascii(4)!=="MTrk")throw Error("بخش یکی از ترک‌های MIDI پیدا نشد.");
  const length=u32(),end=pos+length;if(end>bytes.length)throw Error("دادهٔ یکی از ترک‌های MIDI ناقص است.");
  let tick=0,running=0,name="پارت "+(ti+1),programsByChannel={},active={},notes=[];
  while(pos<end){
   tick+=vlq();if(pos>=end)break;let status=bytes[pos];
   if(status<0x80){if(!running)throw Error("وضعیت اجرایی MIDI نامعتبر است.");status=running}else{pos++;if(status<0xf0)running=status;else running=0}
   if(status===0xff){
    const type=bytes[pos++],n=vlq();if(pos+n>end)throw Error("رویداد متای MIDI ناقص است.");
    if(type===0x03){name="";for(let i=0;i<n;i++)name+=String.fromCharCode(bytes[pos+i]);}
    if(type===0x51&&n===3)tempo=(bytes[pos]<<16)|(bytes[pos+1]<<8)|bytes[pos+2];
    if(type===0x58&&n>=2){meterNumerator=bytes[pos];meterDenominator=2**bytes[pos+1]}
    pos+=n;if(type===0x2f)break;continue;
   }
   if(status===0xf0||status===0xf7){const n=vlq();pos+=n;continue}
   const kind=status&0xf0,channel=status&15;
   if(kind===0xc0||kind===0xd0){if(pos>=end)throw Error("رویداد MIDI ناقص است.");const value=bytes[pos++];if(kind===0xc0)programsByChannel[channel]=value;continue}
   if(pos+2>end)throw Error("رویداد نت MIDI ناقص است.");const a=bytes[pos++],b=bytes[pos++];
   if(kind===0x90&&b>0){const key=channel+":"+a;(active[key]||(active[key]=[])).push({start:tick,midi:a,velocity:b,channel})}
   else if(kind===0x80||(kind===0x90&&b===0)){const key=channel+":"+a,queue=active[key];if(queue?.length){const on=queue.shift();if(tick>on.start)notes.push({...on,end:tick,program:programsByChannel[channel]||0})}}
  }
  Object.keys(active).forEach(key=>(active[key]||[]).forEach(on=>{if(tick>on.start)notes.push({...on,end:tick,program:programsByChannel[on.channel]||0})}));
  pos=end;parsedTracks.push({name,notes});
 }
 const meter=[1,2,4,8,16].includes(meterDenominator)?meterNumerator+"/"+meterDenominator:"4/4";
 const mi=window.NAVACompositionCore.meterInfo(meter),convert=(n)=>{const start=n.start/ppq,end=n.end/ppq,bar=Math.floor(start/mi.beats);return{midi:n.midi,bar,beat:Number((start-bar*mi.beats).toFixed(6)),beats:Number((end-start).toFixed(6)),velocity:n.velocity}};
 const tracks=parsedTracks.map((t,i)=>{const ns=t.notes.map(convert).sort((a,b)=>a.bar-b.bar||a.beat-b.beat);const first=t.notes[0],program=first?.program||0;return{id:"midi-"+i,name:t.name||"پارت "+(i+1),instrument:programs[program]||"پیانو",role:/drum|percussion/i.test(t.name)?"percussion":i===0?"lead":"accompaniment",notes:ns}}).filter(t=>t.notes.length);
 if(!tracks.length)throw Error("در فایل MIDI هیچ نت قابل اجرایی پیدا نشد.");
 const lead=tracks.find(t=>t.role==="lead")||tracks.slice().sort((a,b)=>b.notes.length-a.notes.length)[0];lead.role="lead";
 const all=tracks.flatMap(t=>t.notes),lastBeat=Math.max(...all.map(n=>n.bar*mi.beats+n.beat+n.beats));
 return{bpm:Math.max(1,Math.min(1000,Math.round(60000000/tempo))),meter,tracks,melody:lead.notes,chords:[],bars:Math.max(1,Math.ceil(lastBeat/mi.beats)),k:{root:0,scale:[0,2,4,5,7,9,11]},style:"واردشده از MIDI",brief:"فایل MIDI واردشده",instruments:tracks.map(t=>t.instrument).join("، "),seed:0};
}
async function importMidiFile(file){
 if(!file)return;if(file.size>20*1024*1024)throw Error("حجم فایل MIDI نباید بیشتر از ۲۰ مگابایت باشد.");
 const imported=parseMidiFile(await file.arrayBuffer());piece=imported;compositionProposal=null;previousPiece=null;staffPage=0;render();
 const status=card.querySelector(".composition-status-live");if(status)status.textContent="فایل MIDI با موفقیت خوانده شد: "+imported.tracks.length+" پارت، "+imported.melody.length+" نت در خط ملودی، "+imported.bars+" میزان. اکنون می‌توانی پارتیتور را ویرایش یا پخش کنی.";
}

async function generateComposition(){
 const brief=String($("studioBrief-compose")?.value||"").trim();
 const style=String($("studioStyle-compose")?.value||"").trim();
 const explicitKey=String($("studioKey-compose")?.value||"").trim();
 const explicitTempo=String($("studioTempo-compose")?.value||"").trim();
 const meter=String($("studioMeter-compose")?.value||"4/4").trim()||"4/4";
 const task=$("studioTask-compose")?.value||"پیشنهاد مناسب را NAVI انتخاب کند";
 const instruments=String($("studioInstruments-compose")?.value||"").trim();
 const iranianMode=/موسیقی\s*ایرانی|ایرانی|دستگاه|شور|آواز\s*ایرانی|ردیف/i.test([brief,style,task].join(" "));
 const dastgahShur=iranianMode&&/شور|موسیقی\s*ایرانی|ایرانی|ردیف/i.test([brief,style,task].join(" "));
 const hasCreativeInput=Boolean(brief||style||explicitKey||explicitTempo||instruments||task!=="پیشنهاد مناسب را NAVI انتخاب کند");
 if(!hasCreativeInput){
  let status=card.querySelector(".composition-status-live");
  if(!status){status=document.createElement("p");status.className="composition-status-live";status.setAttribute("role","status");card.append(status)}
  status.textContent="هنوز ایده‌ای برای آهنگ‌سازی وارد نشده است. توضیح کوتاهی درباره ملودی یا فضای موردنظرت بنویس، یا فایل MIDI وارد کن.";
  return;
 }
 if(!window.NAVACompositionCore){
  let status=card.querySelector(".composition-status-live");
  if(!status){status=document.createElement("p");status.className="composition-status-live";status.setAttribute("role","status");card.append(status)}
  status.textContent="هسته نت‌نویسی بارگذاری نشده است؛ صفحه را تازه‌سازی کن.";
  return;
 }
 const mi=window.NAVACompositionCore.meterInfo(meter);
 // Validation scaffold is internal only: it is never rendered, played, exported, or sent as musical content.
 validationBase={k:{root:0,scale:[0,2,4,5,7,9,11]},bpm:explicitTempo&&Number.isFinite(Number(explicitTempo))?Number(explicitTempo):92,meter,style,brief,melody:Array.from({length:16},(_,bar)=>({midi:60,bar,beat:0,beats:.25})),chords:Array.from({length:32},()=>[48,55,60]),tracks:[],bars:16,instruments,seed:0};
 piece=null;compositionProposal=null;previousPiece=null;staffPage=0;
 card.innerHTML='<span class="studio-step">میز کار آهنگ‌سازی</span><h2>در حال ساخت قطعه با NAVI</h2><p class="composition-status-live" role="status">درخواست آهنگ‌سازی ارسال می‌شود؛ تا دریافت نت‌ها هنوز هیچ ملودی ساخته یا پخش نشده است.</p>';
 const context={task,style,key:explicitKey,keySpecified:Boolean(explicitKey),tempo:explicitTempo&&Number.isFinite(Number(explicitTempo))?Number(explicitTempo):null,tempoSpecified:Boolean(explicitTempo),meter,instruments,brief,musicalTradition:iranianMode?"Iranian classical modal music":"unspecified",dastgah:dastgahShur?"Shur":null};
 const request=[
  "تو آهنگ‌ساز و تنظیم‌کنندهٔ این پروژه هستی. باید خودت موسیقی را از صفر بسازی، نه اینکه یک ملودی یا الگوی آماده را بازگردانی.",
  "هیچ نت، ملودی، توالی آکورد یا موتیف پیش‌فرضی به تو داده نشده است. بر اساس درخواست فعلی کاربر، تصمیم‌های واقعی آهنگ‌سازی را خودت بگیر. اگر توضیح آزاد خالی است اما کاربر گزینه ساخت ملودی از صفر را انتخاب کرده، با ایده‌ای اصیل و تازه آهنگ‌سازی کن. اگر هیچ درخواست معناداری ثبت نشده، از ساخت قطعه خودداری کن.",
  "قطعه باید ۱۶ میزان و دارای معرفی، پاسخ، توسعه/اوج و بازگشت/فرود باشد. موتیف باید قابل تشخیص باشد اما جمله‌ها نباید کپی مکانیکی یکدیگر باشند. ریتم، سکوت، آکورد و خط باس را مستقل و متناسب با فضای درخواستی طراحی کن.",
  "برای جلوگیری از یکنواختی ریتم، خط ملودی را با یک الگوی کشش ثابت نساز: حداقل ۳ ارزش زمانی متفاوت از میان ۰٫۵، ۰٫۷۵، ۱، ۱٫۵ و ۲ ضرب به‌کار ببر؛ در هر چهار میزان یک الگوی جمله‌بندی تازه یا تغییر معنادار موتیف ریتمیک بساز؛ بین جمله‌ها سکوت‌های واقعی با فاصلهٔ زمانی ایجاد کن؛ بخشی از نت‌ها را با شروع خارج از ضرب اصلی (مثل beat=0.5 یا 1.5 در میزان ۴/۴) قرار بده؛ الگوی کامل یک میزان را بیش از دو بار عیناً تکرار نکن. چهار بخش ۱۶ میزان باید شخصیت ریتمیک متمایز داشته باشند: درآمد آرام‌تر و باز، پاسخ با تغییر تکیه، توسعه با حرکت ریزتر/پرتحرک‌تر، و فرود با کشش‌های بلندتر. این تنوع باید در beat و beats نت‌های melody و پارت lead واقعاً دیده شود، نه فقط در توضیح متنی analysis.rhythmAndPhrasing. چهار بخش را با نقش‌های متفاوت و قابل اندازه‌گیری بساز: درآمد در میزان‌های ۱ تا ۴ با نت‌های کمتر، کشش‌های باز و مکث؛ پاسخ در ۵ تا ۸ با تغییر محل تکیه و پاسخ به موتیف؛ گسترش در ۹ تا ۱۲ باید به‌طور عددی از درآمد پرتراکم‌تر باشد: در خط lead دقیقاً ۲۰ تا ۲۸ نت در چهار میزان گسترش (۵ تا ۷ نت در هر میزان) و فقط ۱۲ تا ۱۶ نت در چهار میزان درآمد (۳ تا ۴ نت در هر میزان) قرار بده؛ بنابراین مجموع نت‌های گسترش باید دست‌کم ۴ نت بیشتر از درآمد باشد و شرط developmentMoreActiveThanOpening را قطعاً پاس کند. پاسخ در ۵ تا ۸ حدود ۱۶ تا ۲۰ نت و فرود در ۱۳ تا ۱۶ حدود ۱۲ تا ۱۶ نت داشته باشد. این شمارش را بر اساس notes پارت lead انجام بده و آرایه melody را دقیقاً با همان نت‌های lead همگام نگه دار؛ صرفاً تحلیل متنی یا نت‌های پارت‌های همراهی در این شمارش محسوب نمی‌شوند. گسترش علاوه بر تراکم بیشتر، حرکت فعال‌تر و گستره صوتی بازتر داشته باشد؛ فرود در ۱۳ تا ۱۶ با کاهش تدریجی تراکم، کشش‌های بلندتر و پایان مدال روشن طراحی شود. دست‌کم سه شاخص از این‌ها باید میان بخش‌ها تفاوت واقعی داشته باشد: میانگین کشش، تعداد نت در میزان، تنوع الگوی میزان، تعداد شروع خارج از ضرب و گستره صوتی. صرف تغییر چند نت یا جابه‌جایی تصادفی کافی نیست. پیش از تحویل، چهار بخش را جداگانه با این شاخص‌ها مقایسه کن؛ اگر دو بخش الگوی یکسان یا قوس مشابه دارند، همان بخش را بازنویسی کن. گزارش تحلیل باید صادقانه تفاوت هر چهار بخش را توضیح دهد.",
  "نت‌های ملودی باید به‌صورت واقعی و اجرایی در قالب MIDI تعریف شوند؛ آکوردها باید با ملودی سازگار و دارای حرکت هارمونیک هدفمند باشند. هر پارت ساز باید خط مستقل متناسب با نقش خود داشته باشد.",
  ...(dastgahShur?["حالت آهنگ‌سازی: موسیقی دستگاهی ایرانی، دستگاه شور. این یک تکلیف مدال/ردیفی است، نه قطعه‌ای در مینور غربی با نام شور. ابتدا یک درآمدِ قابل تشخیص بساز؛ سپس جملهٔ پرسش و پاسخ، گسترش تدریجی محدوده، اوج کوتاه و فرود روشن به مایه را طراحی کن. نت شاهد را به‌عنوان مرکز تأکید جمله‌ها مشخص کن و نت ایست/پایان جمله‌ها را آگاهانه به‌کار ببر؛ همه جمله‌ها را صرفاً با پایان تونیک مکانیکی یکسان نکن. از موتیف کوتاه اختصاصی استفاده کن و آن را با تغییر ریتم، جهت حرکت و نقطه شروع بسط بده. در الگوی مرجع شورِ سل، ساختار شناخته‌شده شامل D، E-koron، F، G، A-koron، Bb، C و گونه‌های D-koron یا D طبیعی است؛ این فقط یک الگوی مرجع برای انتقال به مایه انتخابی است، نه گام ثابت و جهان‌شمول. بسته به جمله و فرود می‌توان از درجه پنجم پایین‌آمده یا پنجم طبیعی استفاده کرد. فواصل اجرایی موسیقی ایرانی لزوماً مساوی با نیم‌پرده‌ها و ربع‌پرده‌های مساوی نیستند؛ چون موتور فعلی فقط cents در بازهٔ ±50 را پشتیبانی می‌کند، از آن فقط به‌عنوان تقریب اجرایی Koron/Sori استفاده کن و ادعای کوک دقیق تاریخی نکن. در proposal برای هر نت دارای ریزپرده، فیلد cents را با مقدار -50 یا +50 و توضیح نقش آن در analysis ثبت کن؛ باقی نت‌ها cents=0 باشند. ریزپرده را فقط در خط ملودی تک‌خطی قرار بده، نه در آکورد، باس یا پارت‌های هم‌زمان. از آکوردبندی ماژور/مینور غربی به‌عنوان منطق اصلی استفاده نکن؛ همراهی را ساده، کم‌تراکم و تابع حرکت مدال ملودی نگه دار. در تحلیل، مایه/نت شاهد/نت ایست، درجه‌های متغیر، طرح جمله‌ها و محل فرود را صریح نام ببر."]:[]),
  "فقط یک شیء JSON معتبر و بدون Markdown برگردان. kind دقیقاً nava-composition-proposal باشد؛ summary رشته؛ analysis شامل رشته‌های keyAndMode، harmony، melodyAndForm، rhythmAndPhrasing، instrumentation و tradeoffs؛ proposal شامل bars=16، bpm، melody، chords و tracks باشد. melody شامل ۴۰ تا ۲۵۶ نت با midi، beats، bar و beat؛ chords شامل ۳۲ آکورد سه یا چهارصدایی MIDI؛ tracks شامل ۳ تا ۸ پارت با id، name، instrument، role و notes باشد. نقش‌های lead، bass و harmony/accompaniment الزامی‌اند. هر پارت در تمام ۱۶ میزان نت داشته باشد. همه نت‌ها در محدوده میزان‌نما، مرتب و بدون هم‌پوشانی نامعتبر باشند.",
  "هیچ ملودی نمونه یا پیش‌نویس الگوریتمی را کپی نکن. اگر درخواست کاربر سبک یا ساز مشخص نکرده، خودت انتخاب کن و در تحلیل دلیل موسیقایی‌اش را توضیح بده.",
  "اطلاعات پروژه:\n"+JSON.stringify(context,null,2)
 ].join("\n\n");
 let status=card.querySelector(".composition-status-live");
 if(!status){status=document.createElement("p");status.className="composition-status-live";status.setAttribute("role","status");card.append(status)}
 status.textContent="درخواست آهنگ‌سازی به NAVI ارسال می‌شود؛ هنوز هیچ ملودی ساخته یا پخش نشده است.";
 const token=String(localStorage.getItem("nava_navi_session")||"").trim();
 if(!token){status.textContent="برای آهنگ‌سازی با NAVI ابتدا وارد حساب شو.";return}
 try{
  const response=await fetch("https://nava-music-api.honrrpower.workers.dev/navi-chat",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify({message:request,context:"اطلاعات پروژه:\\n"+JSON.stringify(context,null,2),page:"composePage",compositionNavi:true})});
  const data=await response.json();
  if(!response.ok)throw new Error(data?.error||data?.message||("خطای سرویس: "+response.status));
  const reply=String(data.reply||"").trim();
  if(!reply)throw new Error("پاسخ خالی از NAVI دریافت شد.");
  window.dispatchEvent(new CustomEvent("nava:composition-navi-reply",{detail:{reply}}));
 }catch(error){
  window.dispatchEvent(new CustomEvent("nava:composition-navi-error",{detail:{message:String(error?.message||error)}}));
 }
 card.scrollIntoView({behavior:"smooth",block:"nearest"});
}
function renderNaviReply(reply){
 let host=card.querySelector(".composition-navi-response");
 if(!host){host=document.createElement("section");host.className="composition-navi-response";host.setAttribute("aria-live","polite");const actions=card.querySelector(".composition-editor-actions");card.insertBefore(host,actions||null)}
 host.replaceChildren();const heading=document.createElement("h3");heading.textContent="تحلیل موسیقایی NAVI";host.append(heading);
 const summary=document.createElement("p");summary.textContent=reply.summary||"تحلیل دریافت شد.";host.append(summary);
 const labels={keyAndMode:"گام و مد",harmony:"هارمونی",melodyAndForm:"ملودی و فرم",rhythmAndPhrasing:"ریتم و جمله‌بندی",instrumentation:"سازبندی",tradeoffs:"ملاحظات"};
 Object.entries(labels).forEach(([key,label])=>{if(!reply.analysis?.[key])return;const p=document.createElement("p"),strong=document.createElement("strong");strong.textContent=label+"؛ ";p.append(strong,document.createTextNode(String(reply.analysis[key])));host.append(p)});
 if(compositionProposal?.iranianShurAnalysis){
  const report=compositionProposal.iranianShurAnalysis,section=document.createElement("section");section.className="composition-shur-diagnostics";
  const title=document.createElement("h4");title.textContent="بررسی ساختار ملودی شور";section.append(title);
  const metrics=document.createElement("p");metrics.textContent="پوشش نت‌های الگوی مرجع: "+Math.round(report.modalProfileCoverage*100)+"٪؛ کرن درجه سوم: "+report.thirdKoronCount+"؛ کرن درجه ششم: "+report.sixthKoronCount+"؛ تکرار موتیف: "+(report.motifRepetitionFound?"یافت شد":"یافت نشد")+"؛ فرود روی مایه: "+(report.finalCadenceOnTonic?"بله":"خیر")+".";section.append(metrics);if(report.sectionalContrast?.sections){const detail=document.createElement("ul");report.sectionalContrast.sections.forEach(s=>{const li=document.createElement("li");li.textContent=s.name+"؛ "+s.noteCount+" نت، "+s.distinctDurations+" کشش متفاوت، "+s.distinctBarPatterns+" الگوی میزان، گستره "+s.rangeSemitones+" نیم‌پرده، میانگین کشش "+s.meanDuration+" ضرب.";detail.append(li)});section.append(detail);const contrast=document.createElement("p");contrast.textContent="تمایز ریتمیک بخش‌ها: "+(report.sectionalContrast.rhythmDistinct?"قابل تشخیص":"ضعیف")+"؛ تمایز قوس ملودیک: "+(report.sectionalContrast.contourDistinct?"قابل تشخیص":"ضعیف")+". این دو شاخص محاسباتی‌اند و کیفیت هنری را به‌تنهایی تعیین نمی‌کنند.";section.append(contrast)}
  if(report.warnings.length){const list=document.createElement("ul");report.warnings.forEach(w=>{const item=document.createElement("li");item.textContent=w;list.append(item)});section.append(list)}
  else{const ok=document.createElement("p");ok.textContent="در شاخص‌های محاسباتی بررسی‌شده، نشانهٔ هشدار مهمی دیده نشد.";section.append(ok)}
  const note=document.createElement("small");note.textContent="این بررسی بر اساس الگوی مرجع شورِ سل و داده‌های نت‌نویسی است؛ جایگزین ارزیابی شنیداری متخصص نیست.";section.append(note);host.append(section);
 }
 if(compositionProposal){
  const trackList=document.createElement("div");trackList.className="composition-track-list composition-proposal-track-list";
  compositionProposal.tracks.forEach(track=>{
   const item=document.createElement("div");item.className="composition-track-item";
   const name=document.createElement("strong");name.textContent=String(track.name||track.role||"پارت");
   const instrument=document.createElement("span");instrument.textContent=String(track.instrument||"ساز");
   const count=document.createElement("small");count.textContent=(track.notes?.length||0)+" نت";
   item.append(name,instrument,count);trackList.append(item);
  });
  host.append(trackList);
 }
 const actions=document.createElement("div");actions.className="composition-editor-actions";
 if(compositionProposal){const listen=document.createElement("button");listen.type="button";listen.className="btn-secondary";listen.textContent="شنیدن پیشنهاد NAVI";listen.onclick=()=>playSafely(compositionProposal);actions.append(listen);
 const apply=document.createElement("button");apply.type="button";apply.className="btn-primary";apply.textContent="اعمال پیشنهاد روی پارتیتور";apply.onclick=()=>{previousPiece=piece?JSON.parse(JSON.stringify(piece)):null;piece=JSON.parse(JSON.stringify(compositionProposal));compositionProposal=null;render();if(previousPiece)renderUndo();const status=card.querySelector(".composition-status-live");if(status)status.textContent=previousPiece?"پیشنهاد NAVI اعمال شد؛ نسخهٔ قبلی قابل بازگردانی است.":"پیشنهاد واقعی NAVI روی پارتیتور اعمال شد."};actions.append(apply)}
 host.append(actions);const status=card.querySelector(".composition-status-live");if(status)status.textContent=compositionProposal?"پیشنهاد ساختاریافته آمادهٔ شنیدن و تأیید است؛ پیش‌نویس اصلی هنوز تغییر نکرده.":"تحلیل دریافت شد، اما پیشنهاد ساختاریافته‌ای برای اعمال وجود ندارد.";
}
function renderUndo(){if(!previousPiece)return;const area=card.querySelector(".composition-editor-actions");if(!area)return;const undo=document.createElement("button");undo.type="button";undo.className="btn-secondary";undo.textContent="بازگردانی نسخهٔ قبلی";undo.onclick=()=>{piece=previousPiece;previousPiece=null;render();const status=card.querySelector(".composition-status-live");if(status)status.textContent="نسخهٔ قبلی بازگردانی شد."};area.append(undo)}
window.addEventListener("nava:composition-navi-reply",event=>{
 const raw=String(event.detail?.reply||"").trim();if(!raw)return;compositionProposal=null;let parsed=null;
 try{const clean=raw.replace(/^\\uFEFF/,"").replace(/^\\s*```(?:json)?\\s*/i,"").replace(/\\s*```\\s*$/,"");parsed=JSON.parse(clean)}catch(_){const a=raw.indexOf("{"),b=raw.lastIndexOf("}");if(a>=0&&b>a){try{parsed=JSON.parse(raw.slice(a,b+1))}catch(__){}}}
 if(parsed?.kind==="nava-composition-proposal"){try{compositionProposal=window.NAVACompositionCore.validateProposal(parsed,validationBase)}catch(error){parsed={summary:"پیشنهاد ساختاریافته قابل اعمال نیست: "+error.message,analysis:{tradeoffs:"پیش‌نویس اصلی بدون تغییر ماند."}}}}
 if(parsed?.kind==="nava-composition-proposal")renderNaviReply(parsed);else{let host=card.querySelector(".composition-navi-response");if(!host){host=document.createElement("section");host.className="composition-navi-response";const actions=card.querySelector(".composition-editor-actions");card.insertBefore(host,actions||null)}host.replaceChildren();const h=document.createElement("h3");h.textContent="تحلیل NAVI";host.append(h);const p=document.createElement("p");p.textContent=parsed?.summary||raw;host.append(p);const status=card.querySelector(".composition-status-live");if(status)status.textContent="NAVI پاسخ متنی فرستاد، اما خروجی ساختاریافتهٔ نت و آکورد دریافت نشد؛ پارتیتور تغییر نکرد."}
});
function buildLocalCompositionAnalysis(target){
 const notes=Array.isArray(target?.melody)?target.melody:[],intervals=notes.slice(1).map((n,i)=>Number(n.midi)-Number(notes[i].midi));
 const range=notes.length?[Math.min(...notes.map(n=>n.midi)),Math.max(...notes.map(n=>n.midi))]:null;
 const durations=[...new Set(notes.map(n=>Number(n.beats).toFixed(2)))];
 const repeated=intervals.filter(v=>v===0).length,large=intervals.filter(v=>Math.abs(v)>=8).length;
 const contour=intervals.length?(intervals.reduce((a,b)=>a+Math.sign(b),0)>1?"صعودی":intervals.reduce((a,b)=>a+Math.sign(b),0)<-1?"نزولی":"ترکیبی و موج‌دار"):"نامشخص";
 const mode=target.k?.scale?.[2]===3?"مینور":"ماژور";
 const pitch=range?label(range[0])+" تا "+label(range[1]):"نامشخص";
 const chordCount=Array.isArray(target.chords)?target.chords.length:0;
 return {
  summary:"این تحلیل محاسباتی بر اساس نت‌ها، کشش‌ها، دامنه ملودی و ساختار آکوردی همین پارتیتور تهیه شده است؛ نه پاسخ تولیدشده توسط مدل زبانی.",
  analysis:{
   keyAndMode:"مرکز تونال "+names[target.k.root]+" "+mode+" است؛ تمپو "+target.bpm+" ضرب در دقیقه و میزان‌نما "+target.meter+" است.",
   harmony:"پارتیتور "+chordCount+" جایگاه آکوردی دارد. همراهی باس در محدوده بم و آرپژ در محدوده میانی طراحی شده تا خط ملودی تنها نماند.",
   melodyAndForm:"ملودی "+notes.length+" نت دارد و دامنه آن "+pitch+" است. جهت کلی حرکت "+contour+" است؛ تکرار نت‌های پیاپی "+repeated+" مورد و پرش‌های بزرگ "+large+" مورد است. ساختار جمله‌ها شامل معرفی، پاسخ، توسعه و بازگشت پایانی است.",
   rhythmAndPhrasing:"در ملودی "+durations.length+" نوع کشش متفاوت ثبت شده است. جایگاه‌های زمانی و فاصله‌های میان نت‌ها از خود پارتیتور خوانده شده‌اند؛ سکوت‌ها بخشی از جمله‌بندی‌اند.",
   instrumentation:"سه لایه مستقل ملودی، باس و آرپژ/همراهی در تنظیم ثبت شده‌اند؛ رنگ دقیق سازها در پیش‌نمایش به سنتزگر داخلی مرورگر وابسته است.",
   tradeoffs:"این بررسی محاسباتی و مبتنی بر داده‌های نت‌نویسی است؛ درباره کیفیت شنیداری واقعی یا آکوستیک سازها ادعایی نمی‌کند."
  }
 };
}
window.addEventListener("nava:composition-navi-error",event=>{
 const status=card.querySelector(".composition-status-live"),message=String(event.detail?.message||"خطای نامشخص");
 if(/سهمیه|quota|resource_exhausted|daily_quota/i.test(message)&&piece){
  compositionProposal=null;
  renderNaviReply(buildLocalCompositionAnalysis(piece));
  const host=card.querySelector(".composition-navi-response");
  if(host){const heading=host.querySelector("h3");if(heading)heading.textContent="تحلیل موسیقایی داخلی NAVI";const note=document.createElement("p");note.className="composition-analysis-source";note.textContent="این تحلیل بر پایه محاسبه مستقیم نت‌ها، کشش‌ها، دامنه ملودی و ساختار آکوردی همین قطعه تهیه شده است.";host.prepend(note)}
  if(status)status.textContent="تحلیل موسیقایی داخلی آماده شد.";
  return;
 }
 if(status)status.textContent="NAVI نتوانست تحلیل را کامل کند: "+message;
});
const submitButton=form.querySelector('button[type="submit"]');
form.addEventListener("submit",e=>{e.preventDefault();generateComposition()});
submitButton?.addEventListener("click",e=>{e.preventDefault();generateComposition()});
})();