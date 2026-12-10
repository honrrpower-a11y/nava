(() => {
"use strict";
const form=document.querySelector(".composition-brief-card"), card=document.querySelector(".composition-score-card");
if(!form||!card||form.dataset.compositionReady)return;form.dataset.compositionReady="1";
const $=id=>document.getElementById(id), names=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
let piece=null,ctx=null,compositionProposal=null,previousPiece=null;
function hash(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
function rng(seed){return()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296}}
function keyInfo(){let s=($("studioKey-compose")?.value||"").toLowerCase();let m=s.match(/\b([a-g])\s*(#|b)?\s*(major|minor|ماژور|مینور)?\b/i);let fa=[["دو",0],["ر",2],["می",4],["فا",5],["سل",7],["لا",9],["سی",11]];let fm=fa.find(([n])=>s.includes(n));let root=m?names.indexOf(m[1].toUpperCase()+(m[2]==="#"?"#":"")):(fm?fm[1]:0);let minor=/minor|مینور/.test(s);return{root:root<0?0:root,scale:minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]}}
function make(){let k=keyInfo(),bpm=Math.max(30,Math.min(240,Number($("studioTempo-compose")?.value)||92)),meter=$("studioMeter-compose")?.value||"4/4",mi=window.NAVACompositionCore.meterInfo(meter),style=$("studioStyle-compose")?.value||"آزاد",brief=$("studioBrief-compose")?.value||"",r=rng(hash([k.root,bpm,meter,style,brief].join("|"))),steps=[0,2,4,2,1,3,5,4,2,1,3,2,0,1,2,0],melody=[];for(let bar=0;bar<4;bar++){for(let j=0;j<mi.beats;j++){let offset=j===0?0:(r()>.66?0.25:0),at=Math.min(mi.beats-.25,j+offset),next=j===mi.beats-1?mi.beats:Math.min(mi.beats,j+1+(r()>.72?0.25:0)),available=Math.max(.25,next-at),choices=[.25,.5,.75,1,1.5].filter(v=>v<=available+1e-8),dur=choices[Math.floor(r()*choices.length)]||available,d=steps[(bar*mi.beats+j)%steps.length],shift=r()>.78?(r()>.5?1:-1):0;melody.push({midi:60+k.root+k.scale[Math.max(0,Math.min(6,d+shift))],beats:Math.min(dur,mi.beats-at),bar,beat:at})}}let chords=[0,3,4,0,5,3,0,4].map(d=>{let ix=(d+2)%7,jx=(d+4)%7;return[k.root+k.scale[d],k.root+k.scale[ix]+(d+2>=7?12:0),k.root+k.scale[jx]+(d+4>=7?12:0)]});return{k,bpm,meter,style,brief,melody,chords}}
function label(n){return names[n%12]+(Math.floor(n/12)-1)}
function durationLabel(n,denominator){let q=n*4/denominator;if(Math.abs(q-4)<.001)return"گرد";if(Math.abs(q-2)<.001)return"سفید";if(Math.abs(q-1)<.001)return"سیاه";if(Math.abs(q-.5)<.001)return"چنگ";if(Math.abs(q-.25)<.001)return"دولاچنگ";if(Math.abs(q-1.5)<.001)return"سیاه نقطه‌دار";if(Math.abs(q-3)<.001)return"سفید نقطه‌دار";return q+" ضرب"}
function restSegments(){const out=[];for(let bar=0;bar<4;bar++){const ns=piece.melody.filter(n=>n.bar===bar).sort((a,b)=>a.beat-b.beat);for(let i=1;i<ns.length;i++){const from=ns[i-1].beat+ns[i-1].beats,to=ns[i].beat;if(to-from>.001)out.push({bar,from,to,nextIndex:piece.melody.indexOf(ns[i]),beats:to-from})}}return out}
function restDurationOptions(rest){const mi=window.NAVACompositionCore.meterInfo(piece.meter),later=piece.melody.filter(n=>n.bar===rest.bar&&n.beat>=rest.to-1e-8).sort((a,b)=>a.beat-b.beat),last=later[later.length-1],room=last?mi.beats-(last.beat+last.beats):0;return[.25,.5,.75,1,1.5,2].filter(v=>v<=rest.beats+room+1e-8||Math.abs(v-rest.beats)<1e-8)}
function durationOptions(index,n,denominator){
 const next=piece.melody[index+1],max=next&&next.bar===n.bar?next.beat-n.beat:window.NAVACompositionCore.meterInfo(piece.meter).beats-n.beat;
 const values=[4,3,2,1.5,1,.75,.5,.25].map(q=>({beats:q*denominator/4,label:durationLabel(q*denominator/4,denominator)})).filter(v=>v.beats<=max+1e-8);
 if(!values.some(v=>Math.abs(v.beats-n.beats)<1e-8))values.push({beats:n.beats,label:durationLabel(n.beats,denominator)});
 values.sort((a,b)=>b.beats-a.beats);
 return values;
}
function draw(){
let c=$("compositionScoreCanvas");if(!c||!piece)return;
let w=Math.max(620,c.clientWidth||760),h=230,d=Math.min(devicePixelRatio||1,2),x=c.getContext("2d");
c.width=w*d;c.height=h*d;x.scale(d,d);x.clearRect(0,0,w,h);
const left=76,right=w-24,top=48,lineGap=13,staffBottom=top+4*lineGap,usable=right-left;
x.strokeStyle="rgba(135,155,185,.72)";x.lineWidth=1;
for(let i=0;i<5;i++){x.beginPath();x.moveTo(left,top+i*lineGap);x.lineTo(right,top+i*lineGap);x.stroke()}
x.fillStyle="currentColor";x.font="42px serif";x.fillText("𝄞",20,96);
const mi=window.NAVACompositionCore.meterInfo(piece.meter),bars=4,total=mi.beats*bars;
for(let b=1;b<bars;b++){let bx=left+usable*b/bars;x.strokeStyle="rgba(135,155,185,.45)";x.beginPath();x.moveTo(bx,top-4);x.lineTo(bx,staffBottom+8);x.stroke()}
const timeX=t=>left+usable*Math.max(0,Math.min(total,t))/total;
let events=[...piece.melody].sort((a,b)=>(a.bar*mi.beats+a.beat)-(b.bar*mi.beats+b.beat)),cursor=0;
function restMark(px,dur){x.save();x.fillStyle="#a87926";x.font="20px serif";let sym=dur>=3.5?"𝄻":dur>=1.5?"𝄼":dur>=.75?"𝄽":"𝄾";x.fillText(sym,px-5,staffBottom-3);x.restore()}
events.forEach(n=>{
let at=n.bar*mi.beats+n.beat,finish=at+n.beats,px=timeX(at),py=staffBottom-(n.midi-64)*2.35;
if(at>cursor+.001)restMark(timeX(cursor)+(timeX(at)-timeX(cursor))/2,at-cursor);
const dur=n.beats*4/mi.denominator,noteW=Math.max(7,Math.min(13,(timeX(finish)-px)*.24+7));
x.save();x.translate(px,py);x.rotate(-.28);x.beginPath();x.ellipse(0,0,noteW/2,5,0,0,Math.PI*2);
if(dur>=2){x.fillStyle="#f7f9fc";x.fill();x.strokeStyle="#3979cf";x.lineWidth=2;x.stroke()}else{x.fillStyle="#4f8cff";x.fill()}
x.restore();
if(Math.abs(dur-1.5)<.001||Math.abs(dur-3)<.001){x.fillStyle="#3979cf";x.beginPath();x.arc(px+noteW/2+4,py-1,2.2,0,Math.PI*2);x.fill()}
if(dur<4){x.strokeStyle="#3979cf";x.lineWidth=1.5;let stemX=px+noteW/2-1,stemTop=py-29;x.beginPath();x.moveTo(stemX,py);x.lineTo(stemX,stemTop);x.stroke();if(dur<=.5){x.beginPath();x.moveTo(stemX,stemTop);x.quadraticCurveTo(stemX+12,stemTop+7,stemX+5,stemTop+15);x.stroke()}if(dur<=.25){x.beginPath();x.moveTo(stemX,stemTop+8);x.quadraticCurveTo(stemX+12,stemTop+15,stemX+5,stemTop+23);x.stroke()}}
cursor=finish;
});
if(cursor<total-.001)restMark(timeX(cursor)+(right-timeX(cursor))/2,total-cursor);
x.fillStyle="currentColor";x.font="11px sans-serif";x.fillText("نمایش تقریبی نت‌ها، کشش‌ها و سکوت‌ها",left,212);
}
function playSafely(target){play(target).catch(error=>{const status=card.querySelector(".composition-status-live");if(status)status.textContent="پخش پیش‌نمایش ناموفق بود: "+String(error?.message||error);});}
function render(){
const denominator=window.NAVACompositionCore.meterInfo(piece.meter).denominator;
const noteItems=piece.melody.map((n,i)=>{
 const duration=durationLabel(n.beats,denominator);
 const pitchOptions=Array.from({length:25},(_,j)=>48+j).map(v=>'<option value="'+v+'" '+(v===n.midi?'selected':'')+'>'+label(v)+'</option>').join("");
 const rhythmOptions=durationOptions(i,n,denominator).map(v=>'<option value="'+v.beats+'" '+(Math.abs(v.beats-n.beats)<1e-8?'selected':'')+'>'+v.label+'</option>').join("");
 return '<label class="composition-note"><span>'+(i+1)+'</span><select class="composition-note-duration-select" data-duration-index="'+i+'" aria-label="کشش نت '+(i+1)+'">'+rhythmOptions+'</select><select data-note-index="'+i+'" aria-label="ارتفاع نت '+(i+1)+'">'+pitchOptions+'</select></label>';
}).join("");
const restItems=restSegments().map((r,i)=>'<label class="composition-rest"><span>سکوت '+(i+1)+' · میزان '+(r.bar+1)+'</span><select data-rest-index="'+i+'" aria-label="کشش سکوت '+(i+1)+'">'+restDurationOptions(r).map(v=>'<option value="'+v+'" '+(Math.abs(v-r.beats)<1e-8?'selected':'')+'>'+durationLabel(v,denominator)+'</option>').join('')+'</select></label>').join("");
card.innerHTML='<span class="studio-step">میز کار آهنگ‌سازی</span><h2>پارتیتور و ملودی</h2><p class="composition-status-live" role="status">پیش‌نویس الگوریتمی ساخته شد؛ نت‌ها قابل ویرایش‌اند. این خروجی هنوز پیشنهاد تأییدشدهٔ NAVI نیست.</p><div class="composition-score-meta"><span>گام: '+names[piece.k.root]+' '+(piece.k.scale[2]===3?'مینور':'ماژور')+'</span><span>تمپو: '+piece.bpm+' BPM</span><span>میزان‌نما: '+piece.meter+'</span></div><canvas id="compositionScoreCanvas" class="composition-score-canvas" aria-label="پیش‌نمایش ملودی روی حامل"></canvas><h3>ملودی — ویرایش نت‌ها و کشش زمانی</h3><p class="composition-duration-legend">راهنمای کشش: چنگ = نیم‌ضرب، سیاه = یک ضرب، سیاه نقطه‌دار = یک‌ونیم ضرب، سفید = دو ضرب.</p><div class="composition-note-grid">'+noteItems+'</div><h3>سکوت‌ها — ویرایش کشش</h3><div class="composition-rest-grid">'+(restItems||'<p>در این پیش‌نویس سکوت میان نت‌ها وجود ندارد.</p>')+'</div><h3>توالی پیشنهادی آکورد</h3><div class="composition-chord-row">'+piece.chords.map((a,i)=>'<span class="composition-chord">'+(i+1)+'. '+a.map(v=>names[v%12]).join(" · ")+'</span>').join("")+'</div><div class="composition-editor-actions"><button type="button" class="btn-primary" id="compositionPlay">▶ شنیدن پیش‌نمایش</button><button type="button" class="btn-secondary" id="compositionRegenerate">پیشنهاد تازه</button><button type="button" class="btn-secondary" id="compositionMidi">خروجی MIDI</button><button type="button" class="btn-secondary" id="compositionMusicXml">خروجی MusicXML</button></div><p class="studio-note">پیش‌نمایش با صدای ترکیبیِ سازمحور مرورگر اجرا می‌شود؛ این صدا نمونه‌برداری واقعی ساز نیست. برای صدای آکوستیک به SoundFont یا نمونهٔ ساز نیاز است.</p>';
draw();card.querySelectorAll("[data-note-index]").forEach(el=>el.addEventListener("change",()=>{piece.melody[+el.dataset.noteIndex].midi=+el.value;draw()}));card.querySelectorAll("[data-duration-index]").forEach(el=>el.addEventListener("change",()=>{const index=+el.dataset.durationIndex;piece.melody[index].beats=Number(el.value);const note=el.closest(".composition-note");const status=card.querySelector(".composition-status-live");if(status)status.textContent="کشش نت "+(index+1)+" به «"+durationLabel(piece.melody[index].beats,denominator)+"» تغییر کرد؛ پخش و خروجی‌ها از مقدار جدید استفاده می‌کنند.";render();renderUndo()}));card.querySelectorAll("[data-rest-index]").forEach(el=>el.addEventListener("change",()=>{const rest=restSegments()[+el.dataset.restIndex],delta=Number(el.value)-rest.beats,mi=window.NAVACompositionCore.meterInfo(piece.meter),later=piece.melody.filter(n=>n.bar===rest.bar&&n.beat>=rest.to-1e-8),last=later[later.length-1];if(last&&last.beat+last.beats+delta>mi.beats+1e-8){el.value=String(rest.beats);return}later.forEach(n=>{n.beat+=delta});const status=card.querySelector(".composition-status-live");if(status)status.textContent="کشش سکوت تغییر کرد؛ نت‌های بعدی در همان میزان جابه‌جا شدند و پخش و خروجی‌ها به‌روز شدند.";render();renderUndo()}));$("compositionPlay").onclick=()=>playSafely(piece);$("compositionRegenerate").onclick=()=>{piece=make();render()};$("compositionMidi").onclick=midi;$("compositionMusicXml").onclick=musicxml
}
function save(name,data,type){let u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1200)}
function midi(){save("nava-composition.mid",window.NAVACompositionCore.midiBytes(piece),"audio/midi")}
function musicxml(){save("nava-composition.musicxml",window.NAVACompositionCore.musicXml(piece),"application/vnd.recordare.musicxml+xml")}
function getPatch(target){
const raw=String(target.instruments||$("studioInstruments-compose")?.value||"").toLowerCase();
if(/تار|سه.?تار|عود|ساز زخمه|pluck/.test(raw))return{name:"plucked",partials:[[1,1],[2,.42],[3,.2],[4,.08]],attack:.006,decay:.16,sustain:.24,release:.12,cutoff:5200,vibrato:0};
if(/نی|فلوت|بادی|ney|flute/.test(raw))return{name:"wind",partials:[[1,1],[2,.18],[3,.06]],attack:.045,decay:.12,sustain:.72,release:.16,cutoff:3600,vibrato:3.2};
if(/سنتور|قانون|harp|dulcimer/.test(raw))return{name:"struck",partials:[[1,1],[2,.55],[3,.26],[4,.12],[5,.05]],attack:.004,decay:.42,sustain:.08,release:.24,cutoff:6800,vibrato:0};
if(/ویولن|کمانچه|string|violin/.test(raw))return{name:"strings",partials:[[1,1],[2,.34],[3,.12]],attack:.12,decay:.18,sustain:.68,release:.32,cutoff:4800,vibrato:4.4};
if(/پیانو|piano/.test(raw))return{name:"piano",partials:[[1,1],[2,.42],[3,.2],[4,.09]],attack:.004,decay:.34,sustain:.16,release:.22,cutoff:6200,vibrato:0};
return{name:"synth",partials:[[1,1],[2,.24],[3,.08]],attack:.018,decay:.2,sustain:.38,release:.18,cutoff:4600,vibrato:1.2};
}
function initAudio(){
if(ctx)return;
const AC=window.AudioContext||window.webkitAudioContext;ctx=new AC();
const master=ctx.createGain();master.gain.value=.72;
const comp=ctx.createDynamicsCompressor();comp.threshold.value=-18;comp.knee.value=18;comp.ratio.value=3;comp.attack.value=.008;comp.release.value=.22;
const dry=ctx.createGain();dry.gain.value=.82;master.connect(dry);dry.connect(comp);
const convolver=ctx.createConvolver(),length=Math.floor(ctx.sampleRate*1.65),impulse=ctx.createBuffer(2,length,ctx.sampleRate);
for(let ch=0;ch<2;ch++){const data=impulse.getChannelData(ch);for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/length,2.7)}
convolver.buffer=impulse;const wet=ctx.createGain();wet.gain.value=.22;master.connect(convolver);convolver.connect(wet);wet.connect(comp);comp.connect(ctx.destination);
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
patch.partials.forEach(([ratio,gain],index)=>{const osc=ctx.createOscillator(),level=ctx.createGain();osc.type=index===0?"sawtooth":"sine";osc.frequency.setValueAtTime(f*ratio,start);level.gain.value=gain;osc.connect(level);level.connect(filter);if(patch.vibrato&&index===0){const lfo=ctx.createOscillator(),depth=ctx.createGain();lfo.frequency.value=5.1;depth.gain.value=patch.vibrato;lfo.connect(depth);depth.connect(osc.frequency);lfo.start(start+.12);lfo.stop(start+duration)}osc.start(start);osc.stop(start+duration+.04)});
}
async function play(target=piece){
if(!target||!Array.isArray(target.melody))throw Error("ملودی برای پخش موجود نیست.");
const AC=window.AudioContext||window.webkitAudioContext;if(!AC){alert("مرورگر از پخش صوت پشتیبانی نمی‌کند.");return}
initAudio();if(ctx.state==="suspended")await ctx.resume();
const now=ctx.currentTime+.08,beat=60/target.bpm,mi=window.NAVACompositionCore.meterInfo(target.meter),patch=getPatch(target),unit=4/mi.denominator;
target.melody.forEach(n=>{const start=now+(n.bar*mi.beats+n.beat)*unit*beat,dur=Math.max(.06,n.beats*unit*beat*.94);voice(n.midi,start,dur,.105,patch)});
const totalBeats=4*mi.beats*unit,slot=totalBeats/Math.max(1,target.chords?.length||1),chordPatch={...patch,attack:Math.max(.04,patch.attack),sustain:.12,release:.28,cutoff:Math.min(3200,patch.cutoff)};
(target.chords||[]).forEach((ch,i)=>ch.forEach((m,j)=>{const start=now+i*slot*beat+j*.012,dur=Math.max(.1,slot*beat*.92),pitch=m<24?36+(m%12):m;voice(pitch,start,dur,.022,chordPatch)}));
}
function generateComposition(){
if(!window.NAVACompositionCore){const status=card.querySelector(".composition-status-live");if(status)status.textContent="هسته نت‌نویسی بارگذاری نشده است؛ صفحه را تازه‌سازی کن.";return}
piece=make();render();
const musicalAnalysis=window.NAVACompositionCore.analyze(piece);
const explicitKey=String($("studioKey-compose")?.value||"").trim();
const explicitTempo=String($("studioTempo-compose")?.value||"").trim();
const context={
 task:$("studioTask-compose")?.value||"",
 style:piece.style,
 key:explicitKey,
 keySpecified:Boolean(explicitKey),
 tempo:explicitTempo&&Number.isFinite(Number(explicitTempo))?Number(explicitTempo):null,
 tempoSpecified:Boolean(explicitTempo),
 draftKey:names[piece.k.root]+(piece.k.scale[2]===3?" minor":" major"),
 draftKeyProvisional:!explicitKey,
 draftTempo:piece.bpm,
 draftTempoProvisional:!explicitTempo,
 meter:piece.meter,
 instruments:$("studioInstruments-compose")?.value||"",
 brief:piece.brief,
 analysis:musicalAnalysis
};
const request=[
"تو آهنگ‌ساز و تنظیم‌کنندهٔ مسئول این پروژه هستی؛ پاسخ عمومی یا صرفاً نام‌بردن نت‌ها کافی نیست.",
"پیش‌نویس را از نظر تونالیته و مد، درجات گام، کیفیت و کارکرد آکوردها، فواصل ملودی، نت‌های تکیه و گذر، تنش و فرود، جمله‌بندی، تکرار و تنوع، محدودهٔ ساز و مسیر انرژی تحلیل کن.",
"تصمیم مستقل بگیر؛ اگر گام یا آکوردهای فعلی با ملودی و هدف سازگار نیستند، با دلیل روشن اصلاحشان کن. صرفاً دادهٔ فعلی را تأیید نکن.",
"پیشنهاد باید اجرایی و کامل باشد: ارتفاع نت‌ها را با MIDI و آکوردها را با آرایه‌های MIDI بده. ریتم را مستقل آهنگ‌سازی کن، نه اینکه فقط گام و حس را عوض کنی. در چهار میزان از چند ارزش زمانی متفاوت، سکوت‌های واقعی میان جمله‌ها، جابه‌جایی تأکیدها و سنکوپ کنترل‌شده استفاده کن. حداقل دو الگوی ریتمیک متمایز بساز؛ تکرار مکانیکی الگو یا نت‌های هم‌فاصله ممنوع است. سکوت با فاصلهٔ زمانی واقعی بین نت‌ها نمایش داده می‌شود. نت‌ها هم‌پوشانی نداشته باشند.",
"برای اوج‌سازی از قوس ملودیک، بسط موتیف، تنش و رهایی هارمونیک و کنترل محدوده استفاده کن؛ صرفاً نت‌ها را تصادفی بالا نبر.",
"فقط یک شیء JSON معتبر و بدون Markdown برگردان. کلید kind دقیقاً nava-composition-proposal باشد؛ summary رشته؛ analysis شیئی با رشته‌های keyAndMode و harmony و melodyAndForm و rhythmAndPhrasing و instrumentation و tradeoffs؛ proposal شیئی با bpm عددی، melody آرایه‌ای از اشیای دارای midi و beats و bar و beat، و chords آرایه‌ای از آرایه‌های اعداد MIDI باشد.",
"تعداد نت‌ها می‌تواند با پیش‌نویس متفاوت باشد، اما بین ۸ تا ۶۴ نت باشد. bar و beat و beats را آزادانه برای ساخت ریتم متنوع تغییر بده؛ همهٔ نت‌ها باید در چهار میزان و داخل میزان‌نما قرار بگیرند، به ترتیب زمانی باشند و هم‌پوشانی نداشته باشند. جایگاه و طول نت‌ها را با گام‌های حداقل یک‌چهارم ضرب تنظیم کن تا در MIDI و MusicXML دقیق حفظ شوند. chords دقیقاً "+piece.chords.length+" عضو داشته باشد و هر آکورد ۳ یا ۴ نت MIDI در محدودهٔ ۲۴ تا ۸۴ باشد. تمپو بین ۳۰ تا ۲۴۰ باشد.",
"فقط بر اساس دادهٔ واقعی زیر قضاوت کن؛ ادعای شنیدن صدای واقعی نکن. اگر داده‌ای برای قضاوت کافی نیست، عدم قطعیت را توضیح بده.",
"پیش‌نویس: "+JSON.stringify({melody:piece.melody,chords:piece.chords,draftKey:context.draftKey,draftKeyProvisional:context.draftKeyProvisional,draftTempo:piece.bpm,draftTempoProvisional:context.draftTempoProvisional,meter:piece.meter}),
"تحلیل محاسباتی مستقل: "+JSON.stringify(musicalAnalysis),
"الزام ریتم: طول نت‌ها و فاصلهٔ شروع نت‌ها را عمداً متنوع کن؛ دست‌کم سه سکوت داخلی در چهار میزان ایجاد کن، مگر آنکه سبک انتخابی به‌طور روشن پیوسته و legato باشد. پایان جمله‌ها را با سکوت یا نت کشیده صورت‌بندی کن.",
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
window.addEventListener("nava:composition-navi-error",event=>{
const status=card.querySelector(".composition-status-live");
if(status)status.textContent="NAVI نتوانست تحلیل را کامل کند: "+String(event.detail?.message||"خطای نامشخص");
});
form.addEventListener("submit",e=>{e.preventDefault();generateComposition()});
submitButton?.addEventListener("click",e=>{e.preventDefault();generateComposition()});
})();