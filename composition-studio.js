(() => {
"use strict";
const form=document.querySelector(".composition-brief-card"), card=document.querySelector(".composition-score-card");
if(!form||!card||form.dataset.compositionReady)return;form.dataset.compositionReady="1";
const $=id=>document.getElementById(id), names=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
let piece=null,ctx=null,compositionProposal=null,previousPiece=null;
function hash(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
function rng(seed){return()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296}}
function keyInfo(){let s=($("studioKey-compose")?.value||"").toLowerCase();let m=s.match(/\b([a-g])\s*(#|b)?\s*(major|minor|ماژور|مینور)?\b/i);let fa=[["دو",0],["ر",2],["می",4],["فا",5],["سل",7],["لا",9],["سی",11]];let fm=fa.find(([n])=>s.includes(n));let root=m?names.indexOf(m[1].toUpperCase()+(m[2]==="#"?"#":"")):(fm?fm[1]:0);let minor=/minor|مینور/.test(s);return{root:root<0?0:root,scale:minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]}}
function make(){let k=keyInfo(),bpm=Math.max(30,Math.min(240,Number($("studioTempo-compose")?.value)||92)),meter=$("studioMeter-compose")?.value||"4/4",mi=window.NAVACompositionCore.meterInfo(meter),style=$("studioStyle-compose")?.value||"آزاد",brief=$("studioBrief-compose")?.value||"",r=rng(hash([k.root,bpm,meter,style,brief].join("|"))),steps=[0,2,4,2,1,3,5,4,2,1,3,2,0,1,2,0],melody=Array.from({length:mi.beats*4},(_,i)=>{let d=steps[i%steps.length];return{midi:60+k.root+k.scale[Math.max(0,Math.min(6,d+(r()>.82?(r()>.5?1:-1):0)))],beats:1,bar:Math.floor(i/mi.beats),beat:i%mi.beats}});let chords=[0,3,4,0,5,3,0,4].map(d=>{let ix=(d+2)%7,jx=(d+4)%7;return[k.root+k.scale[d],k.root+k.scale[ix]+(d+2>=7?12:0),k.root+k.scale[jx]+(d+4>=7?12:0)]});return{k,bpm,meter,style,brief,melody,chords}}
function label(n){return names[n%12]+(Math.floor(n/12)-1)}
function draw(){let c=$("compositionScoreCanvas");if(!c||!piece)return;let w=Math.max(620,c.clientWidth||760),h=230,d=Math.min(devicePixelRatio||1,2),x=c.getContext("2d");c.width=w*d;c.height=h*d;x.scale(d,d);x.clearRect(0,0,w,h);x.strokeStyle="rgba(135,155,185,.72)";for(let i=0;i<5;i++){x.beginPath();x.moveTo(72,48+i*13);x.lineTo(w-24,48+i*13);x.stroke()}x.fillStyle="currentColor";x.font="42px serif";x.fillText("𝄞",20,96);let usable=w-126;piece.melody.forEach((n,i)=>{let px=94+i*usable/(piece.melody.length-1),py=100-(n.midi-64)*3.25;x.fillStyle="#4f8cff";x.beginPath();x.ellipse(px,py,7,5,-.25,0,Math.PI*2);x.fill();x.beginPath();x.moveTo(px+6,py);x.lineTo(px+6,py-29);x.stroke()});x.fillStyle="currentColor";x.font="11px sans-serif";x.fillText("پیش‌نمایش شماتیک ملودی",72,205)}
function playSafely(target){play(target).catch(error=>{const status=card.querySelector(".composition-status-live");if(status)status.textContent="پخش پیش‌نمایش ناموفق بود: "+String(error?.message||error);});}
function render(){card.innerHTML='<span class="studio-step">میز کار آهنگ‌سازی</span><h2>پارتیتور و ملودی</h2><p class="composition-status-live" role="status">پیش‌نویس الگوریتمی ساخته شد؛ نت‌ها قابل ویرایش‌اند. این خروجی هنوز پیشنهاد تأییدشدهٔ NAVI نیست.</p><div class="composition-score-meta"><span>گام: '+names[piece.k.root]+' '+(piece.k.scale[2]===3?'مینور':'ماژور')+'</span><span>تمپو: '+piece.bpm+' BPM</span><span>میزان‌نما: '+piece.meter+'</span></div><canvas id="compositionScoreCanvas" class="composition-score-canvas" aria-label="پیش‌نمایش ملودی روی حامل"></canvas><h3>ملودی — ویرایش نت‌ها</h3><div class="composition-note-grid">'+piece.melody.map((n,i)=>'<label class="composition-note"><span>'+(i+1)+'</span><select data-note-index="'+i+'" aria-label="نت '+(i+1)+'">'+Array.from({length:25},(_,j)=>48+j).map(v=>'<option value="'+v+'" '+(v===n.midi?'selected':'')+'>'+label(v)+'</option>').join("")+'</select></label>').join("")+'</div><h3>توالی پیشنهادی آکورد</h3><div class="composition-chord-row">'+piece.chords.map((a,i)=>'<span class="composition-chord">'+(i+1)+'. '+a.map(v=>names[v%12]).join(" · ")+'</span>').join("")+'</div><div class="composition-editor-actions"><button type="button" class="btn-primary" id="compositionPlay">▶ شنیدن پیش‌نمایش</button><button type="button" class="btn-secondary" id="compositionRegenerate">پیشنهاد تازه</button><button type="button" class="btn-secondary" id="compositionMidi">خروجی MIDI</button><button type="button" class="btn-secondary" id="compositionMusicXml">خروجی MusicXML</button></div><p class="studio-note">پخش با صدای سادهٔ سینتی‌سایزر مرورگر است. فایل‌های MIDI و MusicXML را می‌توان در نرم‌افزارهای آهنگ‌سازی ادامه داد.</p>';
draw();card.querySelectorAll("[data-note-index]").forEach(el=>el.addEventListener("change",()=>{piece.melody[+el.dataset.noteIndex].midi=+el.value;draw()}));$("compositionPlay").onclick=()=>playSafely(piece);$("compositionRegenerate").onclick=()=>{piece=make();render()};$("compositionMidi").onclick=midi;$("compositionMusicXml").onclick=musicxml}
function save(name,data,type){let u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1200)}
function midi(){save("nava-composition.mid",window.NAVACompositionCore.midiBytes(piece),"audio/midi")}
function musicxml(){save("nava-composition.musicxml",window.NAVACompositionCore.musicXml(piece),"application/vnd.recordare.musicxml+xml")}
async function play(target=piece){let AC=window.AudioContext||window.webkitAudioContext;if(!AC){alert("مرورگر از پخش صوت پشتیبانی نمی‌کند.");return}ctx=ctx||new AC();if(ctx.state==="suspended")await ctx.resume();let now=ctx.currentTime+.08,beat=60/target.bpm,mi=window.NAVACompositionCore.meterInfo(target.meter);target.melody.forEach(n=>{let o=ctx.createOscillator(),g=ctx.createGain(),start=now+(n.bar*mi.beats+n.beat)*(4/mi.denominator)*beat,dur=n.beats*(4/mi.denominator)*beat*.88;o.type="triangle";o.frequency.value=440*Math.pow(2,(n.midi-69)/12);g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(.13,start+.02);g.gain.exponentialRampToValueAtTime(.0001,start+dur);o.connect(g);g.connect(ctx.destination);o.start(start);o.stop(start+dur+.03)});const totalBeats=Math.max(1,target.melody.reduce((v,n)=>Math.max(v,n.bar*mi.beats+n.beat+n.beats),0)*(4/mi.denominator)),slot=totalBeats/Math.max(1,target.chords?.length||0);(target.chords||[]).forEach((ch,i)=>{const pitches=ch.map(v=>v<24?36+(v%12):v);pitches.forEach((m,j)=>{const o=ctx.createOscillator(),g=ctx.createGain(),start=now+i*slot*beat+j*Math.min(.22,slot*beat/Math.max(1,pitches.length)),dur=Math.max(.12,slot*beat*.82);o.type="sine";o.frequency.value=440*Math.pow(2,(m-69)/12);g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(.035,start+.025);g.gain.exponentialRampToValueAtTime(.0001,start+dur);o.connect(g);g.connect(ctx.destination);o.start(start);o.stop(start+dur+.03)})})}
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
"پیشنهاد باید اجرایی و کامل باشد: ارتفاع نت‌ها را با MIDI و آکوردها را با آرایه‌های MIDI بده. ریتم را خودت آهنگ‌سازی کن؛ bar و beat و beats نت‌ها را متناسب با حس قطعه تغییر بده. از تنوع ارزش زمانی، سنکوپ، سکوت‌های کوتاه، نت‌های کشیده و موتیف‌های ریتمیک استفاده کن؛ ریتم یکنواختِ یک‌ضربی نساز. ملودی باید در چهار میزان جا بگیرد و نت‌ها هم‌پوشانی نداشته باشند.",
"برای اوج‌سازی از قوس ملودیک، بسط موتیف، تنش و رهایی هارمونیک و کنترل محدوده استفاده کن؛ صرفاً نت‌ها را تصادفی بالا نبر.",
"فقط یک شیء JSON معتبر و بدون Markdown برگردان. کلید kind دقیقاً nava-composition-proposal باشد؛ summary رشته؛ analysis شیئی با رشته‌های keyAndMode و harmony و melodyAndForm و rhythmAndPhrasing و instrumentation و tradeoffs؛ proposal شیئی با bpm عددی، melody آرایه‌ای از اشیای دارای midi و beats و bar و beat، و chords آرایه‌ای از آرایه‌های اعداد MIDI باشد.",
"melody دقیقاً "+piece.melody.length+" نت داشته باشد. bar و beat و beats را آزادانه برای ساخت ریتم متنوع تغییر بده؛ همهٔ نت‌ها باید در چهار میزان و داخل میزان‌نما قرار بگیرند، به ترتیب زمانی باشند و هم‌پوشانی نداشته باشند. جایگاه و طول نت‌ها را با گام‌های حداقل یک‌چهارم ضرب تنظیم کن تا در MIDI و MusicXML دقیق حفظ شوند. chords دقیقاً "+piece.chords.length+" عضو داشته باشد و هر آکورد ۳ یا ۴ نت MIDI در محدودهٔ ۲۴ تا ۸۴ باشد. تمپو بین ۳۰ تا ۲۴۰ باشد.",
"فقط بر اساس دادهٔ واقعی زیر قضاوت کن؛ ادعای شنیدن صدای واقعی نکن. اگر داده‌ای برای قضاوت کافی نیست، عدم قطعیت را توضیح بده.",
"پیش‌نویس: "+JSON.stringify({melody:piece.melody,chords:piece.chords,draftKey:context.draftKey,draftKeyProvisional:context.draftKeyProvisional,draftTempo:piece.bpm,draftTempoProvisional:context.draftTempoProvisional,meter:piece.meter}),
"تحلیل محاسباتی مستقل: "+JSON.stringify(musicalAnalysis),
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