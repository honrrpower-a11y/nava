(() => {
"use strict";
const form=document.querySelector(".composition-brief-card"), card=document.querySelector(".composition-score-card");
if(!form||!card||form.dataset.compositionReady)return;form.dataset.compositionReady="1";
const $=id=>document.getElementById(id), names=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
let piece=null,ctx=null;
function hash(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
function rng(seed){return()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296}}
function keyInfo(){let s=($("studioKey-compose")?.value||"").toLowerCase();let m=s.match(/\b([a-g])\s*(#|b)?\s*(major|minor|ماژور|مینور)?\b/i);let fa=[["دو",0],["ر",2],["می",4],["فا",5],["سل",7],["لا",9],["سی",11]];let fm=fa.find(([n])=>s.includes(n));let root=m?names.indexOf(m[1].toUpperCase()+(m[2]==="#"?"#":"")):(fm?fm[1]:0);let minor=/minor|مینور/.test(s);return{root:root<0?0:root,scale:minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]}}
function make(){let k=keyInfo(),bpm=Math.max(30,Math.min(240,Number($("studioTempo-compose")?.value)||92)),meter=$("studioMeter-compose")?.value||"4/4",mi=window.NAVACompositionCore.meterInfo(meter),style=$("studioStyle-compose")?.value||"آزاد",brief=$("studioBrief-compose")?.value||"",r=rng(hash([k.root,bpm,meter,style,brief].join("|"))),steps=[0,2,4,2,1,3,5,4,2,1,3,2,0,1,2,0],melody=Array.from({length:mi.beats*4},(_,i)=>{let d=steps[i%steps.length];return{midi:60+k.root+k.scale[Math.max(0,Math.min(6,d+(r()>.82?(r()>.5?1:-1):0)))],beats:1,bar:Math.floor(i/mi.beats),beat:i%mi.beats}});let chords=[0,3,4,0,5,3,0,4].map(d=>{let ix=(d+2)%7,jx=(d+4)%7;return[k.root+k.scale[d],k.root+k.scale[ix]+(d+2>=7?12:0),k.root+k.scale[jx]+(d+4>=7?12:0)]});return{k,bpm,meter,style,brief,melody,chords}}
function label(n){return names[n%12]+(Math.floor(n/12)-1)}
function draw(){let c=$("compositionScoreCanvas");if(!c||!piece)return;let w=Math.max(620,c.clientWidth||760),h=230,d=Math.min(devicePixelRatio||1,2),x=c.getContext("2d");c.width=w*d;c.height=h*d;x.scale(d,d);x.clearRect(0,0,w,h);x.strokeStyle="rgba(135,155,185,.72)";for(let i=0;i<5;i++){x.beginPath();x.moveTo(72,48+i*13);x.lineTo(w-24,48+i*13);x.stroke()}x.fillStyle="currentColor";x.font="42px serif";x.fillText("𝄞",20,96);let usable=w-126;piece.melody.forEach((n,i)=>{let px=94+i*usable/(piece.melody.length-1),py=100-(n.midi-64)*3.25;x.fillStyle="#4f8cff";x.beginPath();x.ellipse(px,py,7,5,-.25,0,Math.PI*2);x.fill();x.beginPath();x.moveTo(px+6,py);x.lineTo(px+6,py-29);x.stroke()});x.fillStyle="currentColor";x.font="11px sans-serif";x.fillText("پیش‌نمایش شماتیک ملودی",72,205)}
function render(){card.innerHTML='<span class="studio-step">میز کار آهنگ‌سازی</span><h2>پارتیتور و ملودی</h2><p class="composition-status-live" role="status">پیش‌نویس الگوریتمی ساخته شد؛ نت‌ها قابل ویرایش‌اند. این خروجی هنوز پیشنهاد تأییدشدهٔ NAVI نیست.</p><div class="composition-score-meta"><span>گام: '+names[piece.k.root]+'</span><span>تمپو: '+piece.bpm+' BPM</span><span>میزان‌نما: '+piece.meter+'</span></div><canvas id="compositionScoreCanvas" class="composition-score-canvas" aria-label="پیش‌نمایش ملودی روی حامل"></canvas><h3>ملودی — ویرایش نت‌ها</h3><div class="composition-note-grid">'+piece.melody.map((n,i)=>'<label class="composition-note"><span>'+(i+1)+'</span><select data-note-index="'+i+'" aria-label="نت '+(i+1)+'">'+Array.from({length:25},(_,j)=>48+j).map(v=>'<option value="'+v+'" '+(v===n.midi?'selected':'')+'>'+label(v)+'</option>').join("")+'</select></label>').join("")+'</div><h3>توالی پیشنهادی آکورد</h3><div class="composition-chord-row">'+piece.chords.map((a,i)=>'<span class="composition-chord">'+(i+1)+'. '+a.map(v=>names[v%12]).join(" · ")+'</span>').join("")+'</div><div class="composition-editor-actions"><button type="button" class="btn-primary" id="compositionPlay">▶ شنیدن پیش‌نمایش</button><button type="button" class="btn-secondary" id="compositionRegenerate">پیشنهاد تازه</button><button type="button" class="btn-secondary" id="compositionMidi">خروجی MIDI</button><button type="button" class="btn-secondary" id="compositionMusicXml">خروجی MusicXML</button></div><p class="studio-note">پخش با صدای سادهٔ سینتی‌سایزر مرورگر است. فایل‌های MIDI و MusicXML را می‌توان در نرم‌افزارهای آهنگ‌سازی ادامه داد.</p>';
draw();card.querySelectorAll("[data-note-index]").forEach(el=>el.addEventListener("change",()=>{piece.melody[+el.dataset.noteIndex].midi=+el.value;draw()}));$("compositionPlay").onclick=play;$("compositionRegenerate").onclick=()=>{piece=make();render()};$("compositionMidi").onclick=midi;$("compositionMusicXml").onclick=musicxml}
function save(name,data,type){let u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1200)}
function midi(){save("nava-composition.mid",window.NAVACompositionCore.midiBytes(piece),"audio/midi")}
function musicxml(){save("nava-composition.musicxml",window.NAVACompositionCore.musicXml(piece),"application/vnd.recordare.musicxml+xml")}
async function play(){let AC=window.AudioContext||window.webkitAudioContext;if(!AC){alert("مرورگر از پخش صوت پشتیبانی نمی‌کند.");return}ctx=ctx||new AC();if(ctx.state==="suspended")await ctx.resume();let now=ctx.currentTime+.08,beat=60/piece.bpm,mi=window.NAVACompositionCore.meterInfo(piece.meter);piece.melody.forEach(n=>{let o=ctx.createOscillator(),g=ctx.createGain(),start=now+(n.bar*mi.beats+n.beat)*(4/mi.denominator)*beat,dur=n.beats*(4/mi.denominator)*beat*.88;o.type="triangle";o.frequency.value=440*Math.pow(2,(n.midi-69)/12);g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(.13,start+.02);g.gain.exponentialRampToValueAtTime(.0001,start+dur);o.connect(g);g.connect(ctx.destination);o.start(start);o.stop(start+dur+.03)})}
function generateComposition(){
if(!window.NAVACompositionCore){const status=card.querySelector(".composition-status-live");if(status)status.textContent="هسته نت‌نویسی بارگذاری نشده است؛ صفحه را تازه‌سازی کن.";return}
piece=make();render();
const context={task:$("studioTask-compose")?.value||"",style:piece.style,key:$("studioKey-compose")?.value||"",tempo:piece.bpm,meter:piece.meter,instruments:$("studioInstruments-compose")?.value||"",brief:piece.brief};
const request=[
"تو همکار واقعی آهنگ‌ساز در استودیوی آهنگ‌سازی NAVA هستی، نه تولیدکننده پاسخ عمومی.",
"درخواست را از نظر موسیقایی تحلیل کن و تصمیم‌های مشخص و قابل اجرا پیشنهاد بده.",
"گام/مد، میزان‌نما، تمپو، ساختار، مسیر ملودی، توالی آکورد و نقش سازها را بررسی کن. برای هر انتخاب دلیل کوتاه موسیقایی بده.",
"اگر اطلاعات ضروری کم است حداکثر دو سؤال دقیق بپرس. اگر کاربر ملودی یا نت اولیه داده، همان را مبنا قرار بده.",
"پیش‌نویس فعلی این است: "+JSON.stringify({melody:piece.melody.map(n=>({midi:n.midi,beats:n.beats,bar:n.bar,beat:n.beat})),chords:piece.chords}),
"پیشنهادت را طوری بنویس که آهنگ‌ساز بتواند نت‌ها و آکوردها را با ویرایشگر فعلی اصلاح کند. فعلاً ادعا نکن که خودت نت‌های پارتیتور را تغییر داده‌ای یا فایل ساخته‌ای.",
"اطلاعات پروژه:\n"+JSON.stringify(context,null,2)
].join("\n\n");
const status=card.querySelector(".composition-status-live");
if(status)status.textContent="پیش‌نویس اولیه آماده شد؛ NAVI اکنون آن را از نظر آهنگ‌سازی بررسی می‌کند…";
const result=window.navaCompositionNaviRequest?.({message:request,context});
if(result===false||result===undefined){if(status)status.textContent="پیش‌نویس الگوریتمی آماده شد؛ اتصال NAVI در دسترس نیست. وارد حساب شو و دوباره تلاش کن."}
card.scrollIntoView({behavior:"smooth",block:"nearest"});
}
const submitButton=form.querySelector('button[type="submit"]');
window.addEventListener("nava:composition-navi-reply",event=>{
const reply=String(event.detail?.reply||"").trim();
if(!reply)return;
let host=card.querySelector(".composition-navi-response");
if(!host){host=document.createElement("section");host.className="composition-navi-response";host.setAttribute("aria-live","polite");const actions=card.querySelector(".composition-editor-actions");card.insertBefore(host,actions||null)}
host.replaceChildren();
const heading=document.createElement("h3");heading.textContent="تحلیل و پیشنهاد NAVI";host.append(heading);
const body=document.createElement("p");body.textContent=reply;host.append(body);
const status=card.querySelector(".composition-status-live");
if(status)status.textContent="پیشنهاد NAVI دریافت شد؛ فعلاً مشورتی است و به‌صورت خودکار نت‌های پارتیتور را تغییر نمی‌دهد.";
});
window.addEventListener("nava:composition-navi-error",event=>{
const status=card.querySelector(".composition-status-live");
if(status)status.textContent="NAVI نتوانست تحلیل را کامل کند: "+String(event.detail?.message||"خطای نامشخص");
});
form.addEventListener("submit",e=>{e.preventDefault();generateComposition()});
submitButton?.addEventListener("click",e=>{e.preventDefault();generateComposition()});
})();