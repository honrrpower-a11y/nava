(() => {
"use strict";
const form=document.querySelector(".composition-brief-card"), card=document.querySelector(".composition-score-card");
if(!form||!card||form.dataset.compositionReady)return;form.dataset.compositionReady="1";
const $=id=>document.getElementById(id), names=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
let piece=null,ctx=null,compositionProposal=null,previousPiece=null,playbackTimer=null,playbackGeneration=0,staffPage=0;
function hash(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
function rng(seed){return()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296}}
function keyInfo(){let s=($("studioKey-compose")?.value||"").toLowerCase();let m=s.match(/\b([a-g])\s*(#|b)?\s*(major|minor|ماژور|مینور)?\b/i);let fa=[["دو",0],["ر",2],["می",4],["فا",5],["سل",7],["لا",9],["سی",11]];let fm=fa.find(([n])=>s.includes(n));let root=m?names.indexOf(m[1].toUpperCase()+(m[2]==="#"?"#":"")):(fm?fm[1]:0);let minor=/minor|مینور/.test(s);return{root:root<0?0:root,scale:minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]}}
function make(){
 const k=keyInfo(),bpm=Math.max(30,Math.min(240,Number($("studioTempo-compose")?.value)||92)),meter=$("studioMeter-compose")?.value||"4/4",mi=window.NAVACompositionCore.meterInfo(meter),style=$("studioStyle-compose")?.value||"آزاد",brief=$("studioBrief-compose")?.value||"",seed=(Math.random()*0xffffffff)>>>0,r=rng(seed),minor=k.scale[2]===3;
 const progressions=minor?[[0,5,6,4,0,3,4,0],[0,3,5,4,6,3,4,0],[0,6,3,7,0,5,4,0]]:[[0,5,3,4,0,5,4,0],[0,3,5,4,0,2,5,0],[0,5,1,4,0,3,4,0]];
 const progression=progressions[Math.floor(r()*progressions.length)];
 const degrees=Array.from({length:32},(_,i)=>progression[(i+Math.floor(i/8))%progression.length]);
 const chords=degrees.map(d=>{const root=60+k.root+k.scale[d],third=60+k.root+k.scale[(d+2)%7]+(d+2>=7?12:0),fifth=60+k.root+k.scale[(d+4)%7]+(d+4>=7?12:0);return[root-12,third-12,fifth-12]});
 // A memorable four-bar theme, a varied answer, a contrasting development,
 // then a return and a clear tonic cadence. Rhythm is phrase-shaped, not random.
 const rhythmPatterns=[
  [[0,.5],[.5,.5],[1,1],[2,.5],[2.5,.5],[3,1]],
  [[0,1],[1,.5],[1.5,.5],[2,1],[3,.5],[3.5,.5]],
  [[0,.5],[.5,1],[1.5,.5],[2,.5],[2.5,.5],[3,1]],
  [[0,1.5],[1.5,.5],[2,1],[3,1]]
 ];
 const phraseDegrees=[
  [0,2,4,2,1,0],[1,2,3,2,1,2],[2,4,5,4,2,1],[1,2,1,0,0,0]
 ];
 const melody=[],barPatterns=[];
 const scaleBeat=mi.beats/4;
 for(let bar=0;bar<16;bar++){
  const section=bar<4?0:bar<8?1:bar<12?2:3;
  const phraseBar=bar%4,pattern=rhythmPatterns[(phraseBar+(section===2?1:0))%rhythmPatterns.length];
  const base=phraseDegrees[phraseBar];
  const transposition=section===1?(phraseBar===3?0:1):section===2?(phraseBar===0?2:1):0;
  const octaveLift=section===2&&phraseBar>=1?12:0;
  const events=[];
  pattern.forEach(([at,dur],index)=>{
   const scaledAt=at*scaleBeat,scaledDur=Math.min(dur*scaleBeat,mi.beats-scaledAt);
   if(scaledAt>=mi.beats-.001||scaledDur<=0)return;
   let degree=base[index%base.length];
   if(section===1&&index%3===2)degree=Math.max(0,degree-1);
   if(section===2&&index%2===1)degree=Math.min(6,degree+1);
   if(section===3&&phraseBar===3&&index>=2)degree=0;
   const chord=chords[Math.min(chords.length-1,bar*2+(scaledAt>=mi.beats/2?1:0))]||chords[chords.length-1];
   const chordPcs=chord.map(v=>((v%12)+12)%12),pitchClass=(k.root+k.scale[degree])%12;
   if(index===0&&bar%4!==0&&!chordPcs.includes(pitchClass)){
    const chordDegree=k.scale.findIndex(v=>(k.root+v)%12===chordPcs[0]);if(chordDegree>=0)degree=chordDegree;
   }
   const midi=60+k.root+k.scale[degree]+octaveLift+(section===2&&phraseBar===2?12:0);
   const accent=(index===0||index===3)?1.0:.82;
   const velocity=Math.round(88*accent);
   events.push({midi,beats:scaledDur,bar,beat:scaledAt,velocity});
  });
  // Small phrase-end breath; never truncate a note or create overlaps.
  if(events.length&&phraseBar===3){const last=events[events.length-1];if(last.beat+last.beats>=mi.beats-.001)last.beats=Math.max(.25,last.beats-.25*scaleBeat)}
  melody.push(...events);barPatterns.push(pattern.map(v=>v.join(":")).join(","));
 }
 const leadInstrument=$("studioInstruments-compose")?.value||"piano";
 const bassNotes=[],harmonyNotes=[];
 chords.forEach((ch,i)=>{
  const bar=Math.floor(i/2),beat=(i%2)*(mi.beats/2),beats=mi.beats/2,bassMidi=Math.max(28,Math.min(52,Math.min(...ch)-12));
  bassNotes.push({midi:bassMidi,bar,beat,beats,velocity:76});
  // Broken-chord accompaniment gives the harmony a recognizable pulse,
  // instead of stacking the same block chord on every beat.
  ch.forEach((midi,n)=>harmonyNotes.push({midi:midi+12,bar,beat:beat+(n===0?0:n===1?.22:.44),beats:Math.max(.25,beats*.48),velocity:n===0?56:43}));
 });
 const tracks=[
  {id:"lead",name:"ملودی اصلی",instrument:leadInstrument,role:"lead",notes:melody},
  {id:"bass",name:"خط باس",instrument:"bass",role:"bass",notes:bassNotes},
  {id:"harmony",name:"آرپژ و همراهی",instrument:"strings",role:"harmony",notes:harmonyNotes}
 ];
 return{k,bpm,meter,style,brief,melody,chords,tracks,seed,barPatterns,bars:16};
}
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
card.innerHTML='<span class="studio-step">میز کار آهنگ‌سازی</span><h2>پارتیتور و ملودی</h2><p class="composition-status-live" role="status">پیش‌نویس موسیقایی ساخته شد؛ ملودی جمله‌بندی و فرود مشخص دارد. این خروجی هنوز پیشنهاد تأییدشدهٔ NAVI نیست.</p><div class="composition-score-meta"><span>گام: '+names[piece.k.root]+' '+(piece.k.scale[2]===3?'مینور':'ماژور')+'</span><span>تمپو: '+piece.bpm+' BPM</span><span>میزان‌نما: '+piece.meter+'</span></div><h3>پارتیتور — نمایش ۴ میزان در هر صفحه</h3><div class="composition-staff-pager"><button type="button" class="btn-secondary" id="compositionStaffPrev" aria-label="صفحه قبلی">صفحه قبل</button><span id="compositionStaffPageLabel" aria-live="polite"></span><button type="button" class="btn-secondary" id="compositionStaffNext" aria-label="صفحه بعد">صفحه بعد</button></div><canvas id="compositionScoreCanvas" class="composition-score-canvas" aria-label="پیش‌نمایش ملودی روی حامل"></canvas><details class="composition-fold"><summary>پارت‌های تنظیم و سازبندی</summary><div class="composition-track-list">'+trackItems+'</div></details><details class="composition-fold"><summary>نت‌ها و ویرایش ملودی ('+piece.melody.length+' نت)</summary><p class="composition-duration-legend">راهنمای کشش: چنگ = نیم‌ضرب، سیاه = یک ضرب، سیاه نقطه‌دار = یک‌ونیم ضرب، سفید = دو ضرب.</p><div class="composition-note-grid">'+noteItems+'</div></details><details class="composition-fold"><summary>سکوت‌ها و ویرایش کشش ('+restSegments().length+' مورد)</summary><div class="composition-rest-grid">'+(restItems||'<p>در این پیش‌نویس سکوت میان نت‌ها وجود ندارد.</p>')+'</div></details><details class="composition-fold"><summary>توالی آکوردها ('+piece.chords.length+' آکورد)</summary><div class="composition-chord-row">'+piece.chords.map((a,i)=>'<span class="composition-chord">'+(i+1)+'. '+a.map(v=>names[v%12]).join(" · ")+'</span>').join("")+'</div></details><div class="composition-editor-actions"><button type="button" class="btn-primary" id="compositionPlay">▶ شنیدن پیش‌نمایش</button><button type="button" class="btn-secondary" id="compositionRegenerate">پیشنهاد تازه</button><button type="button" class="btn-secondary" id="compositionMidi">خروجی MIDI</button><button type="button" class="btn-secondary" id="compositionMusicXml">خروجی MusicXML</button></div><p class="studio-note">پیش‌نمایش فعلی با سنتزگر داخلی مرورگر ساخته می‌شود؛ برای صدای آکوستیک واقعی سازها به نمونه‌های صوتی (SoundFont) نیاز است.</p>';
card.querySelectorAll(".composition-fold").forEach((el,i)=>{el.open=openFolds[i]===true});draw();$("compositionStaffPrev").onclick=()=>{staffPage=Math.max(0,staffPage-1);draw()};$("compositionStaffNext").onclick=()=>{staffPage=Math.min(Math.ceil((piece.bars||16)/4)-1,staffPage+1);draw()};card.querySelectorAll("[data-note-index]").forEach(el=>el.addEventListener("change",()=>{piece.melody[+el.dataset.noteIndex].midi=+el.value;draw()}));card.querySelectorAll("[data-duration-index]").forEach(el=>el.addEventListener("change",()=>{const index=+el.dataset.durationIndex;piece.melody[index].beats=Number(el.value);const note=el.closest(".composition-note");const status=card.querySelector(".composition-status-live");if(status)status.textContent="کشش نت "+(index+1)+" به «"+durationLabel(piece.melody[index].beats,denominator)+"» تغییر کرد؛ پخش و خروجی‌ها از مقدار جدید استفاده می‌کنند.";render();renderUndo()}));card.querySelectorAll("[data-rest-index]").forEach(el=>el.addEventListener("change",()=>{const rest=restSegments()[+el.dataset.restIndex],delta=Number(el.value)-rest.beats,mi=window.NAVACompositionCore.meterInfo(piece.meter),ns=piece.melody.filter(n=>n.bar===rest.bar).sort((a,b)=>a.beat-b.beat);if(rest.kind==="end"){const last=ns[ns.length-1],next=last.beats-delta;if(next<.25-1e-8){el.value=String(rest.beats);return}last.beats=next}else{const moving=rest.kind==="start"?ns:ns.filter(n=>n.beat>=rest.to-1e-8),last=ns[ns.length-1];if(last.beat+last.beats+delta>mi.beats+1e-8||moving.some(n=>n.beat+delta<-.001)){el.value=String(rest.beats);return}moving.forEach(n=>{n.beat+=delta})}const status=card.querySelector(".composition-status-live");if(status)status.textContent="کشش سکوت تغییر کرد؛ جایگاه یا کشش نت مجاور تنظیم شد و پخش و خروجی‌ها به‌روز شدند.";render();renderUndo()}));$("compositionPlay").onclick=()=>playSafely(piece);$("compositionRegenerate").onclick=()=>{piece=make();staffPage=0;render()};$("compositionMidi").onclick=midi;$("compositionMusicXml").onclick=musicxml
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
function voice(midi,start,duration,velocity,patch){
const f=440*Math.pow(2,(midi-69)/12),amp=ctx.createGain(),filter=ctx.createBiquadFilter();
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
 const addEvent=(n,patch,velocity)=>{const position=(Number(n.bar)*mi.beats+Number(n.beat))*unit,duration=Number(n.beats)*unit;if(!Number.isFinite(position)||!Number.isFinite(duration)||duration<=0)return;events.push({position,duration,patch,velocity:Math.max(.025,Math.min(.2,Number(velocity)||.105)),midi:Number(n.midi)})};
 const hasTracks=Array.isArray(target.tracks)&&target.tracks.length>0;
 if(hasTracks){target.tracks.forEach(track=>{const patch=getPatch(target,track.instrument);(track.notes||[]).forEach(n=>addEvent(n,patch,(n.velocity||86)/550))})}
 else{const patch=getPatch(target);target.melody.forEach(n=>addEvent(n,patch,.105));const totalBeats=(target.bars||16)*mi.beats*unit,slot=totalBeats/Math.max(1,target.chords?.length||1),chordPatch={...patch,attack:Math.max(.04,patch.attack),sustain:.12,release:.28,cutoff:Math.min(3200,patch.cutoff)};(target.chords||[]).forEach((ch,i)=>ch.forEach((m,j)=>{const pitch=m<24?36+(m%12):m;addEvent({midi:pitch,bar:0,beat:(i*slot+j*.012/beat)/unit,beats:Math.max(.1,slot*.92/unit)},chordPatch,.022)}))}
 if(!events.length)throw Error("نت قابل پخشی در تنظیم پیدا نشد.");
 events.sort((a,b)=>a.position-b.position||a.midi-b.midi);
 const firstEventBeat=events[0].position,origin=ctx.currentTime+.16-firstEventBeat*beat;
 events.forEach(event=>{event.start=origin+event.position*beat;event.end=event.start+event.duration*beat*.94});
 const finalTime=Math.max(...events.map(event=>event.end)),lookAhead=.18,intervalMs=25;let cursor=0;
 const schedule=()=>{
  if(generation!==playbackGeneration)return;
  const current=ctx.currentTime,horizon=current+lookAhead;
  while(cursor<events.length&&events[cursor].start<=horizon){
   const event=events[cursor++];if(event.end<=current+.005)continue;
   const start=Math.max(event.start,current+.008),duration=Math.max(.035,event.end-start);
   voice(event.midi,start,duration,event.velocity,event.patch);
  }
  if(cursor>=events.length&&current>=finalTime+.12){clearInterval(playbackTimer);playbackTimer=null}
 };
 schedule();
 if(cursor<events.length||ctx.currentTime<finalTime+.12)playbackTimer=setInterval(schedule,intervalMs);
}
function generateComposition(){
if(!window.NAVACompositionCore){const status=card.querySelector(".composition-status-live");if(status)status.textContent="هسته نت‌نویسی بارگذاری نشده است؛ صفحه را تازه‌سازی کن.";return}
piece=make();staffPage=0;render();
const explicitKey=String($("studioKey-compose")?.value||"").trim();
const explicitTempo=String($("studioTempo-compose")?.value||"").trim();
const context={
 task:$("studioTask-compose")?.value||"",
 style:piece.style,
 key:explicitKey,
 keySpecified:Boolean(explicitKey),
 tempo:explicitTempo&&Number.isFinite(Number(explicitTempo))?Number(explicitTempo):null,
 tempoSpecified:Boolean(explicitTempo),
 meter:piece.meter,
 instruments:$("studioInstruments-compose")?.value||"",
 brief:piece.brief
};
const request=[
"تو آهنگ‌ساز و تنظیم‌کنندهٔ مسئول این پروژه هستی؛ پاسخ عمومی یا صرفاً نام‌بردن نت‌ها کافی نیست.",
"از صفر یک قطعهٔ اصیل بساز؛ ملودی پیش‌نویس الگوریتمی را الگو قرار نده و آن را کپی یا فقط تزئین نکن. فقط خواسته‌ها و محدودیت‌های کاربر را مبنا بگیر. قطعه باید جملهٔ آغاز، پاسخ/توسعه و فرود مشخص داشته باشد؛ تحلیل را بر اساس پیشنهاد تازهٔ خودت بنویس.",
"یک قطعهٔ کامل ۱۶ میزانی با چهار بخش ۴ میزانی طراحی کن: بخش اول معرفی تم، بخش دوم پاسخ و تثبیت، بخش سوم توسعه و اوج، بخش چهارم بازگشت و فرود نهایی. هر بخش باید تحول موسیقایی داشته باشد و قطعه در پایان به فرود روشن برسد. در میزان‌های ۱ و ۲ موتیف را با تغییر واقعی در ریتم یا پایان جمله بازگردان؛ در میزان‌های ۳ و ۴ از تکرار مکانیکی پرهیز کن.",
"آکوردها باید توالی کارکردی و قابل شنیدن بسازند، نه فقط سه‌صدایی‌های تصادفی. نت‌های قوی ملودی را عمدتاً از آکورد جاری انتخاب کن؛ نت‌های گذر و همسایه را روی ضرب‌های ضعیف بگذار. آخر قطعه باید فرود متناسب با ماژور/مینور داشته باشد.",
"تصمیم مستقل بگیر؛ اگر گام یا آکوردهای فعلی با ملودی و هدف سازگار نیستند، با دلیل روشن اصلاحشان کن. صرفاً دادهٔ فعلی را تأیید نکن.",
"پیشنهاد باید اجرایی و کامل باشد: ارتفاع نت‌ها را با MIDI و آکوردها را با آرایه‌های MIDI بده. ریتم را مستقل آهنگ‌سازی کن، نه اینکه فقط گام و حس را عوض کنی. در تمام ۱۶ میزان از چند ارزش زمانی متفاوت، سکوت‌های واقعی میان جمله‌ها، جابه‌جایی تأکیدها و سنکوپ کنترل‌شده استفاده کن. حداقل دو الگوی ریتمیک متمایز بساز؛ تکرار مکانیکی الگو یا نت‌های هم‌فاصله ممنوع است. سکوت با فاصلهٔ زمانی واقعی بین نت‌ها نمایش داده می‌شود. نت‌ها هم‌پوشانی نداشته باشند.",
"برای اوج‌سازی از قوس ملودیک، بسط موتیف، تنش و رهایی هارمونیک و کنترل محدوده استفاده کن؛ صرفاً نت‌ها را تصادفی بالا نبر.",
"فقط یک شیء JSON معتبر و بدون Markdown برگردان. کلید kind دقیقاً nava-composition-proposal باشد؛ summary رشته؛ analysis شیئی با رشته‌های keyAndMode و harmony و melodyAndForm و rhythmAndPhrasing و instrumentation و tradeoffs؛ proposal شیئی با bars برابر 16، bpm عددی، melody آرایه‌ای از اشیای دارای midi و beats و bar و beat، chords آرایه‌ای از آرایه‌های اعداد MIDI، و tracks آرایه‌ای شامل ۳ تا ۵ پارت مستقل باشد. هر track باید id و name و instrument و role و notes داشته باشد؛ هر notes آرایه‌ای از اشیای دارای midi و beats و bar و beat و velocity باشد. پارت‌ها باید دست‌کم شامل lead/melody، bass و harmony یا accompaniment باشند؛ هر پارت ساز و نقش مستقل داشته باشد و نت‌هایش واقعاً با نقش ساز تناسب داشته باشد.",
"تعداد نت‌های ملودی بین ۴۰ تا ۲۵۶ باشد. bar و beat و beats را آزادانه برای ساخت ریتم متنوع تغییر بده؛ همهٔ نت‌ها باید در شانزده میزان و داخل میزان‌نما قرار بگیرند، به ترتیب زمانی باشند و هم‌پوشانی نداشته باشند. جایگاه و طول نت‌ها را با گام‌های حداقل یک‌چهارم ضرب تنظیم کن تا در MIDI و MusicXML دقیق حفظ شوند. chords دقیقاً "+piece.chords.length+" عضو داشته باشد و هر آکورد ۳ یا ۴ نت MIDI در محدودهٔ ۲۴ تا ۸۴ باشد. تنظیم باید ۳ تا ۵ پارت مستقل با نقش‌های lead، bass و harmony داشته باشد؛ هر پارت در تمام ۱۶ میزان نت داشته باشد. تمپو بین ۳۰ تا ۲۴۰ باشد.",
"فقط بر اساس دادهٔ واقعی زیر قضاوت کن؛ ادعای شنیدن صدای واقعی نکن. اگر داده‌ای برای قضاوت کافی نیست، عدم قطعیت را توضیح بده.",
"پارامترهای پروژه: "+JSON.stringify({key:context.key,keySpecified:context.keySpecified,tempo:context.tempo,tempoSpecified:context.tempoSpecified,meter:context.meter,style:context.style,instruments:context.instruments,brief:context.brief}),
"الزام ریتم: در هر میزان ترکیب متفاوتی از چنگ، سیاه، سیاه نقطه‌دار، سفید و سکوت بساز؛ هر شانزده میزان را با یک الگوی ضربی واحد پر نکن. حداقل یک سکوت آغازین یا پایانی و چند سکوت میان جمله‌ها به‌صورت فاصلهٔ زمانی واقعی بساز. تکیه‌ها را جابه‌جا کن و سنکوپ را فقط در جای موسیقایی مناسب به‌کار ببر. الگوی ریتمی میزان ۲ باید پاسخِ میزان ۱ باشد، نه کپی آن؛ میزان‌های ۳ و ۴ نیز باید توسعه و فرود داشته باشند.",
"اطلاعات پروژه:\n"+JSON.stringify(context,null,2)
].join("\n\n");
const status=card.querySelector(".composition-status-live");
if(status)status.textContent="پیش‌نویس اولیه آماده شد؛ NAVI اکنون آن را از نظر آهنگ‌سازی بررسی می‌کند…";
const result=window.navaCompositionNaviRequest?.({message:request,context});
if(result===false||result===undefined){if(status)status.textContent="پیش‌نویس الگوریتمی آماده شد؛ اتصال NAVI در دسترس نیست. وارد حساب شو و دوباره تلاش کن."}
card.scrollIntoView({behavior:"smooth",block:"nearest"});
}
const submitButton=form.querySelector('button[type="submit"]');
function renderNaviReply(reply){
 let host=card.querySelector(".composition-navi-response");
 if(!host){host=document.createElement("section");host.className="composition-navi-response";host.setAttribute("aria-live","polite");const actions=card.querySelector(".composition-editor-actions");card.insertBefore(host,actions||null)}
 host.replaceChildren();const heading=document.createElement("h3");heading.textContent="تحلیل موسیقایی NAVI";host.append(heading);
 const summary=document.createElement("p");summary.textContent=reply.summary||"تحلیل دریافت شد.";host.append(summary);
 const labels={keyAndMode:"گام و مد",harmony:"هارمونی",melodyAndForm:"ملودی و فرم",rhythmAndPhrasing:"ریتم و جمله‌بندی",instrumentation:"سازبندی",tradeoffs:"ملاحظات"};
 Object.entries(labels).forEach(([key,label])=>{if(!reply.analysis?.[key])return;const p=document.createElement("p"),strong=document.createElement("strong");strong.textContent=label+"؛ ";p.append(strong,document.createTextNode(String(reply.analysis[key])));host.append(p)});
 const actions=document.createElement("div");actions.className="composition-editor-actions";
 if(compositionProposal){const listen=document.createElement("button");listen.type="button";listen.className="btn-secondary";listen.textContent="شنیدن پیشنهاد NAVI";listen.onclick=()=>playSafely(compositionProposal);actions.append(listen);
 const apply=document.createElement("button");apply.type="button";apply.className="btn-primary";apply.textContent="اعمال پیشنهاد روی پارتیتور";apply.onclick=()=>{previousPiece=JSON.parse(JSON.stringify(piece));piece=JSON.parse(JSON.stringify(compositionProposal));compositionProposal=null;render();renderUndo();const status=card.querySelector(".composition-status-live");if(status)status.textContent="پیشنهاد NAVI اعمال شد؛ نسخهٔ قبلی قابل بازگردانی است."};actions.append(apply)}
 host.append(actions);const status=card.querySelector(".composition-status-live");if(status)status.textContent=compositionProposal?"پیشنهاد ساختاریافته آمادهٔ شنیدن و تأیید است؛ پیش‌نویس اصلی هنوز تغییر نکرده.":"تحلیل دریافت شد، اما پیشنهاد ساختاریافته‌ای برای اعمال وجود ندارد.";
}
function renderUndo(){if(!previousPiece)return;const area=card.querySelector(".composition-editor-actions");if(!area)return;const undo=document.createElement("button");undo.type="button";undo.className="btn-secondary";undo.textContent="بازگردانی نسخهٔ قبلی";undo.onclick=()=>{piece=previousPiece;previousPiece=null;render();const status=card.querySelector(".composition-status-live");if(status)status.textContent="نسخهٔ قبلی بازگردانی شد."};area.append(undo)}
window.addEventListener("nava:composition-navi-reply",event=>{
 const raw=String(event.detail?.reply||"").trim();if(!raw)return;compositionProposal=null;let parsed=null;
 try{const clean=raw.replace(/^\\uFEFF/,"").replace(/^\\s*```(?:json)?\\s*/i,"").replace(/\\s*```\\s*$/,"");parsed=JSON.parse(clean)}catch(_){const a=raw.indexOf("{"),b=raw.lastIndexOf("}");if(a>=0&&b>a){try{parsed=JSON.parse(raw.slice(a,b+1))}catch(__){}}}
 if(parsed?.kind==="nava-composition-proposal"){try{compositionProposal=window.NAVACompositionCore.validateProposal(parsed,piece)}catch(error){parsed={summary:"پیشنهاد ساختاریافته قابل اعمال نیست: "+error.message,analysis:{tradeoffs:"پیش‌نویس اصلی بدون تغییر ماند."}}}}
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
  summary:"تحلیل داخلی NAVI بر اساس نت‌ها و آکوردهای همین پارتیتور انجام شد. به‌دلیل محدودیت سهمیه مدل بیرونی، این تحلیل از داده‌های واقعی پروژه محاسبه شده و پاسخ تولیدشده توسط مدل زبانی نیست.",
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
  if(host){const heading=host.querySelector("h3");if(heading)heading.textContent="تحلیل موسیقایی داخلی NAVI";const note=document.createElement("p");note.className="composition-analysis-source";note.textContent="مدل هوش مصنوعی به سقف سهمیه رسیده است؛ این تحلیل از محاسبه مستقیم نت‌ها، کشش‌ها، دامنه ملودی و ساختار آکوردی ساخته شده است.";host.prepend(note)}
  if(status)status.textContent="تحلیل داخلی موسیقی آماده شد؛ محدودیت سهمیه مدل بیرونی همچنان برقرار است.";
  return;
 }
 if(status)status.textContent="NAVI نتوانست تحلیل را کامل کند: "+message;
});
form.addEventListener("submit",e=>{e.preventDefault();generateComposition()});
submitButton?.addEventListener("click",e=>{e.preventDefault();generateComposition()});
})();