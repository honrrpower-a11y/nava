(function(root){"use strict";
function meterInfo(v){v=String(v||"4/4").replace(/[۰-۹]/g,c=>"۰۱۲۳۴۵۶۷۸۹".indexOf(c)).replace(/[٠-٩]/g,c=>"٠١٢٣٤٥٦٧٨٩".indexOf(c));let m=v.match(/^\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*$/);if(!m)throw Error("Invalid time signature");let beats=+m[1],den=+m[2];if(beats<1||beats>16||![1,2,4,8,16].includes(den))throw Error("Unsupported time signature");return{beats,denominator:den,quarterUnits:4/den}}
function vlq(v){if(!Number.isInteger(v)||v<0||v>0xfffffff)throw Error("Invalid MIDI delta");let b=v&127,o=[];while(v>>=7){b<<=8;b|=(v&127)|128}while(1){o.push(b&255);if(b&128)b>>=8;else break}return o}
function chunk(id,d){return[...id.split("").map(c=>c.charCodeAt(0)),d.length>>>24&255,d.length>>>16&255,d.length>>>8&255,d.length&255,...d]}
function midiBytes(p){let m=meterInfo(p.meter),ppq=480,us=Math.round(60000000/p.bpm),e=[{t:0,o:0,b:[255,81,3,us>>>16&255,us>>>8&255,us&255]},{t:0,o:1,b:[255,88,4,m.beats,Math.log2(m.denominator),24,8]}];if(!Number.isFinite(p.bpm)||p.bpm<1||p.bpm>1000)throw Error("Invalid tempo");for(let n of p.melody){let t=Math.round((n.bar*m.beats+n.beat)*m.quarterUnits*ppq),d=Math.max(1,Math.round(n.beats*m.quarterUnits*ppq));if(!Number.isInteger(n.midi)||n.midi<0||n.midi>127)throw Error("Invalid MIDI pitch");e.push({t,o:3,b:[144,n.midi,90]},{t:t+d,o:2,b:[128,n.midi,0]})}const end=p.melody.reduce((v,n)=>Math.max(v,(n.bar*m.beats+n.beat+n.beats)*m.quarterUnits*ppq),0),slot=end/Math.max(1,p.chords?.length||0);(p.chords||[]).forEach((ch,i)=>ch.forEach(v=>{const pitch=v<24?36+(v%12):v;if(pitch<0||pitch>127)throw Error("Invalid chord pitch");const t=Math.round(i*slot),d=Math.max(1,Math.round(slot*.9));e.push({t,o:3,b:[144,pitch,48]},{t:t+d,o:2,b:[128,pitch,0]})}));e.sort((a,b)=>a.t-b.t||a.o-b.o);let last=0,tr=[];for(let x of e){tr.push(...vlq(x.t-last),...x.b);last=x.t}tr.push(0,255,47,0);return new Uint8Array([...chunk("MThd",[0,0,0,1,1,224]),...chunk("MTrk",tr)])}
const sharp=[["C",0],["C",1],["D",0],["D",1],["E",0],["F",0],["F",1],["G",0],["G",1],["A",0],["A",1],["B",0]],flat=[["C",0],["D",-1],["D",0],["E",-1],["E",0],["F",0],["G",-1],["G",0],["A",-1],["A",0],["B",-1],["B",0]];
function musicXml(p){let m=meterInfo(p.meter),body="",capacity=m.beats*m.quarterUnits*8;const notation=d=>{const types=[["whole",32],["half",16],["quarter",8],["eighth",4],["16th",2],["32nd",1]];for(const [name,base] of types){if(Math.abs(d-base)<.001)return"<type>"+name+"</type>";if(Math.abs(d-base*1.5)<.001)return"<type>"+name+"</type><dot/>"}return""};const rest=d=>'<note><rest/><duration>'+Math.round(d)+'</duration>'+notation(d)+'</note>';for(let bar=0;bar<(p.bars||4);bar++){body+='<measure number="'+(bar+1)+'">';if(!bar)body+='<attributes><divisions>8</divisions><time><beats>'+m.beats+'</beats><beat-type>'+m.denominator+'</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>';let cursor=0;for(const n of p.melody.filter(x=>x.bar===bar).sort((a,b)=>a.beat-b.beat)){let at=n.beat*m.quarterUnits*8,dur=n.beats*m.quarterUnits*8;if(at>cursor+.001)body+=rest(at-cursor);let [step,alter]=(p.preferFlats?flat:sharp)[((n.midi%12)+12)%12],oct=Math.floor(n.midi/12)-1;body+='<note><pitch><step>'+step+'</step>'+(alter?'<alter>'+alter+'</alter>':"")+'<octave>'+oct+'</octave></pitch><duration>'+Math.round(dur)+'</duration>'+notation(dur)+'</note>';cursor=at+dur}if(cursor<capacity-.001)body+=rest(capacity-cursor);body+='</measure>'}let title=String(p.title||"NAVA Composition Draft").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");return'<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><work><work-title>'+title+'</work-title></work><part-list><score-part id="P1"><part-name>Melody</part-name></score-part></part-list><part id="P1">'+body+'</part></score-partwise>'}

function pitchClass(n){return((Number(n)%12)+12)%12}
function intervalName(n){return["unison","minor second","major second","minor third","major third","perfect fourth","tritone","perfect fifth","minor sixth","major sixth","minor seventh","major seventh"][pitchClass(n)]}
function analyze(p){
 const notes=Array.isArray(p?.melody)?p.melody:[], pcs=notes.map(n=>pitchClass(n.midi)), counts={}, intervals=[];
 pcs.forEach(pc=>counts[pc]=(counts[pc]||0)+1);
 for(let i=1;i<notes.length;i++)intervals.push(Number(notes[i].midi)-Number(notes[i-1].midi));
 const sorted=intervals.map(Math.abs).sort((a,b)=>a-b),mean=intervals.length?intervals.reduce((a,b)=>a+Math.abs(b),0)/intervals.length:0;
 const bars={};notes.forEach(n=>(bars[n.bar]??=[]).push(n));
 const repeated=intervals.filter(n=>n===0).length, leaps=intervals.filter(n=>Math.abs(n)>=8).length;
 const chordInfo=(p.chords||[]).map((ch,i)=>{const a=(ch||[]).map(pitchClass);return{index:i+1,notes:a,valid:a.length>=3&&new Set(a).size>=3,intervals:a.length>=2?a.slice(1).map((v,j)=>pitchClass(v-a[0])):[]};});
 const durations=notes.map(n=>Number(n.beats)),uniqueDurations=[...new Set(durations.map(v=>Math.round(v*100)/100))],gaps=[];Object.values(bars).forEach(list=>{const ordered=list.slice().sort((a,b)=>a.beat-b.beat);for(let i=1;i<ordered.length;i++){const gap=ordered[i].beat-(ordered[i-1].beat+ordered[i-1].beats);if(gap>.001)gaps.push(gap)}});return{noteCount:notes.length,distinctDurations:uniqueDurations.length,distinctDurationValues:uniqueDurations,internalRestCount:gaps.length,internalRestBeats:Number(gaps.reduce((a,b)=>a+b,0).toFixed(2)),barCount:Object.keys(bars).length,range:notes.length?[Math.min(...notes.map(n=>n.midi)),Math.max(...notes.map(n=>n.midi))]:null,meanAbsoluteInterval:Number(mean.toFixed(2)),largestLeap:intervals.length?Math.max(...intervals.map(Math.abs)):0,repeatedAdjacentNotes:repeated,largeLeaps:leaps,pitchClassCounts:counts,chords:chordInfo,warnings:[...(repeated>notes.length*.35?["تکرار نت‌های متوالی در ملودی زیاد است."]:[]),...(leaps>Math.max(2,notes.length*.2)?["پرش‌های بزرگ در ملودی زیاد است."]:[]),...(chordInfo.some(x=>!x.valid)?["برخی آکوردها سه نت مستقل ندارند."]:[])]};
}
function validateProposalLegacy(value,current){
 if(!value||value.kind!=="nava-composition-proposal"||!value.proposal)throw Error("ساختار پیشنهاد موسیقایی معتبر نیست.");
 const q=value.proposal,melody=q.melody,chords=q.chords;
 if(!Array.isArray(melody)||melody.length<8||melody.length>256)throw Error("تعداد نت‌های پیشنهادی باید بین ۸ تا ۶۴ باشد.");
 const meter=meterInfo(current.meter),barCount=Math.max(1,Number(q.bars)||0,...melody.map(n=>Number(n.bar)+1));
 const cleanMelody=melody.map(n=>{const midi=Number(n.midi),cents=n.cents===undefined?0:Number(n.cents),beats=Number(n.beats),bar=Number(n.bar),beat=Number(n.beat);if(!Number.isInteger(midi)||midi<36||midi>96||!Number.isFinite(cents)||Math.abs(cents)>50||!Number.isFinite(beats)||beats<=0||beats>meter.beats||!Number.isInteger(bar)||bar<0||bar>=barCount||!Number.isFinite(beat)||beat<0||beat>=meter.beats||beat+beats>meter.beats+1e-8||Math.abs(beat*4-Math.round(beat*4))>1e-8||Math.abs(beats*4-Math.round(beats*4))>1e-8)throw Error("یکی از نت‌ها یا جایگاه‌های ریتمیک خارج از محدودهٔ میزان‌نماست.");return{midi,cents,beats,bar,beat}});
 let previousEnd=-1;for(const n of cleanMelody){const at=n.bar*meter.beats+n.beat;if(at<previousEnd-1e-8)throw Error("نت‌های ملودی باید به ترتیب زمانی و بدون هم‌پوشانی باشند.");previousEnd=at+n.beats}
 const rhythmValues=new Set(cleanMelody.map(n=>Math.round(n.beats*1000)/1000));
 let internalRestCount=0;const byBar={};cleanMelody.forEach(n=>(byBar[n.bar]??=[]).push(n));Object.values(byBar).forEach(list=>{const ordered=list.slice().sort((a,b)=>a.beat-b.beat);for(let i=1;i<ordered.length;i++)if(ordered[i].beat-(ordered[i-1].beat+ordered[i-1].beats)>.001)internalRestCount++});
 if(rhythmValues.size<2)throw Error("ریتم پیشنهادی باید دست‌کم دو کشش متفاوت داشته باشد.");
 const rhythmBars=Array.from({length:barCount},(_,bar)=>cleanMelody.filter(n=>n.bar===bar).map(n=>n.beat+":"+n.beats).join("|")).filter(Boolean);
 if(rhythmBars.length<3||new Set(rhythmBars).size<Math.min(3,rhythmBars.length))throw Error("الگوی ریتم میزان‌ها بیش از حد تکراری است؛ برای هر جمله ریتم و جایگاه نت‌ها را بازطراحی کن.");
 // Internal rests are desirable phrasing, but their absence alone must not reject an otherwise valid proposal. Rhythm diversity and bar-pattern checks above remain enforced.
 if(!Array.isArray(chords)||chords.length!==current.chords.length||chords.some(ch=>!Array.isArray(ch)||ch.length<3||ch.length>4||ch.some(n=>!Number.isInteger(Number(n))||Number(n)<24||Number(n)>84)||new Set(ch.map(pitchClass)).size<3))throw Error("توالی آکورد پیشنهادی معتبر نیست.");
 const bpm=q.bpm===undefined?current.bpm:Number(q.bpm);if(!Number.isFinite(bpm)||bpm<30||bpm>240)throw Error("تمپوی پیشنهادی باید بین ۳۰ تا ۲۴۰ باشد.");
 let k=current.k;
 if(q.keyRoot!==undefined||q.mode!==undefined){
  const root=q.keyRoot===undefined?Number(current.k?.root):Number(q.keyRoot);
  const mode=q.mode===undefined?(current.k?.scale?.[2]===3?"minor":"major"):String(q.mode);
  if(!Number.isInteger(root)||root<0||root>11||!["major","minor"].includes(mode))throw Error("گام یا مُد پیشنهادی معتبر نیست.");
  k={...(current.k||{}),root,scale:mode==="minor"?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]};
 }
 return{...current,k,melody:cleanMelody,chords:chords.map(ch=>ch.map(Number)),bpm};
}


const legacyMidiBytes=midiBytes,legacyMusicXml=musicXml,legacyValidateProposal=validateProposalLegacy;
const gmPrograms={piano:0,grand_piano:0,acoustic_piano:0,guitar:24,acoustic_guitar:25,bass:32,acoustic_bass:32,strings:48,violin:40,cello:42,flute:73,clarinet:71,organ:16,harp:46,plucked:24,ney:73,santur:10,oud:24,tar:24,setar:24,pad:89};
function instrumentProgram(value){const s=String(value||"").toLowerCase();for(const [key,n] of Object.entries(gmPrograms))if(s.includes(key))return n;if(/پیانو/.test(s))return 0;if(/گیتار/.test(s))return 24;if(/باس/.test(s))return 32;if(/ویولن|کمانچه|زهی/.test(s))return 48;if(/فلوت|نی/.test(s))return 73;if(/سنتور/.test(s))return 10;if(/تار|عود|سه.?تار/.test(s))return 24;return 0}
function arrangementTracks(p){if(Array.isArray(p.tracks)&&p.tracks.length)return p.tracks;const m=meterInfo(p.meter),harmony=[];(p.chords||[]).forEach((ch,i)=>ch.forEach(midi=>harmony.push({midi,bar:Math.floor(i/2),beat:(i%2)*(m.beats/2),beats:m.beats/2,velocity:48})));return[{id:"lead",name:"Melody",instrument:p.instruments||"piano",role:"lead",notes:p.melody||[]},{id:"harmony",name:"Harmony",instrument:"piano",role:"harmony",notes:harmony}]}
function arrangementMidiBytes(p){
 const tracks=arrangementTracks(p),m=meterInfo(p.meter),ppq=480,us=Math.round(60000000/p.bpm),meta=[{t:0,o:0,b:[255,81,3,us>>>16&255,us>>>8&255,us&255]},{t:0,o:1,b:[255,88,4,m.beats,Math.log2(m.denominator),24,8]}];
 // Pitch Bend is channel-wide. Keep microtonal tracks strictly monophonic and reserve bends for the lead line.
 for(const track of tracks){
  const notes=Array.isArray(track.notes)?track.notes:[];
  if(!notes.some(n=>Math.abs(Number(n.cents)||0)>0))continue;
  const role=String(track.role||track.name||"");
  if(!/lead|melody|ملودی/i.test(role))throw Error("ریزپرده فقط در پارت تک‌خط ملودی مجاز است؛ پارت‌های همراهی باید بدون cents باشند.");
  const ordered=notes.slice().sort((a,b)=>(a.bar*m.beats+a.beat)-(b.bar*m.beats+b.beat));
  let previousEnd=-Infinity;
  for(const n of ordered){
   const start=Number(n.bar)*m.beats+Number(n.beat),end=start+Number(n.beats);
   if(!Number.isFinite(start)||!Number.isFinite(end)||start<previousEnd-1e-8)throw Error("پارت ملودی دارای ریزپرده باید کاملاً تک‌صدایی و بدون هم‌پوشانی نت‌ها باشد.");
   previousEnd=end;
  }
 }
 const all=[...tracks].map((track,index)=>{const channel=index===tracks.length-1&&/drum|percussion|درام|کوبه/.test(String(track.instrument||track.role||""))?9:index%9,events=[];const title=String(track.name||track.role||("Track "+(index+1))).replace(/[\x00-\x1f]/g," ").slice(0,80);const titleBytes=Array.from(title).map(ch=>{const n=ch.charCodeAt(0);return n<128?n:63});events.push({t:0,o:0,b:[255,3,...vlq(titleBytes.length),...titleBytes]});events.push({t:0,o:1,b:[192|channel,instrumentProgram(track.instrument)]});for(const n of track.notes||[]){const t=Math.round((n.bar*m.beats+n.beat)*m.quarterUnits*ppq),d=Math.max(1,Math.round(n.beats*m.quarterUnits*ppq)),pitch=Number(n.midi),cents=n.cents===undefined?0:Number(n.cents),velocity=Math.max(1,Math.min(127,Math.round(n.velocity||86)));if(!Number.isInteger(pitch)||pitch<0||pitch>127||!Number.isFinite(cents)||Math.abs(cents)>50)throw Error("Invalid arrangement pitch or microtone");const bend=Math.max(0,Math.min(16383,Math.round(8192+cents/200*8192)));events.push({t,o:2,b:[224|channel,bend&127,(bend>>7)&127]},{t,o:3,b:[144|channel,pitch,velocity]},{t:t+d,o:1,b:[128|channel,pitch,0]},{t:t+d,o:2,b:[224|channel,0,64]})}events.sort((a,b)=>a.t-b.t||a.o-b.o);let last=0,data=[];for(const e of events){data.push(...vlq(e.t-last),...e.b);last=e.t}data.push(0,255,47,0);return chunk("MTrk",data)});
 let last=0,metaData=[];meta.sort((a,b)=>a.t-b.t||a.o-b.o);for(const e of meta){metaData.push(...vlq(e.t-last),...e.b);last=e.t}metaData.push(0,255,47,0);
 return new Uint8Array([...chunk("MThd",[0,1,(all.length+1)>>>8,(all.length+1)&255,1,224]),...chunk("MTrk",metaData),...all.flat()]);
}
function arrangementMusicXml(p){
 const tracks=arrangementTracks(p);if((!Array.isArray(p.tracks)||!p.tracks.length)&&!p.chords?.length)return legacyMusicXml(p);
 const m=meterInfo(p.meter),divisions=16,capacity=m.beats*m.quarterUnits*divisions,escape=s=>String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
 let parts="",list="",partNo=0;
 for(const track of tracks){partNo++;const id="P"+partNo;list+='<score-part id="'+id+'"><part-name>'+escape(track.name||track.instrument||("Track "+partNo))+'</part-name></score-part>';
 let measures="";const bars=Number(p.bars)||16;
 for(let bar=0;bar<bars;bar++){measures+='<measure number="'+(bar+1)+'">';if(bar===0)measures+='<attributes><divisions>'+divisions+'</divisions><time><beats>'+m.beats+'</beats><beat-type>'+m.denominator+'</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>';
 let cursor=0,lastAt=-1;const notes=(track.notes||[]).filter(n=>n.bar===bar).slice().sort((a,b)=>a.beat-b.beat);
 for(const n of notes){const at=Math.round(n.beat*m.quarterUnits*divisions),dur=Math.round(n.beats*m.quarterUnits*divisions);if(at>cursor)measures+='<note><rest/><duration>'+(at-cursor)+'</duration></note>';const [step,baseAlter]=((p.preferFlats?flat:sharp)[pitchClass(n.midi)]),alter=baseAlter+(Number(n.cents)||0)/100,oct=Math.floor(n.midi/12)-1;measures+='<note>'+(at===lastAt?'<chord/>':'')+'<pitch><step>'+step+'</step>'+(alter?'<alter>'+alter+'</alter>':"")+'<octave>'+oct+'</octave></pitch>'+(Math.abs(Number(n.cents)||0)>=24?'<accidental>'+(Number(n.cents)>0?'quarter-sharp':'quarter-flat')+'</accidental>':'')+'<duration>'+dur+'</duration></note>';cursor=Math.max(cursor,at+dur);lastAt=at}
 if(cursor<capacity)measures+='<note><rest/><duration>'+(capacity-cursor)+'</duration></note>';measures+='</measure>'}
 parts+='<part id="'+id+'">'+measures+'</part>'}
 return'<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><work><work-title>'+escape(p.title||"NAVA Composition")+'</work-title></work><part-list>'+list+'</part-list>'+parts+'</score-partwise>';
}
function validateProposal(value,current){
 const raw=value?.proposal||{},expectedBars=Number(current.bars)||Math.max(1,...current.melody.map(n=>n.bar+1)),lead=(Array.isArray(raw.tracks)?raw.tracks.find(t=>/lead|melody|ملودی/i.test(String(t.role||t.name||""))):null);
 const normalized={...value,proposal:{...raw,melody:Array.isArray(raw.melody)?raw.melody:(lead?.notes||[])}};
 const legacyCurrent={...current,melody:Array.from({length:expectedBars},(_,bar)=>({bar})),chords:Array.isArray(raw.chords)?raw.chords:current.chords};
 const base=legacyValidateProposal(normalized,legacyCurrent),tracks=raw.tracks;
 if(!Array.isArray(tracks)||tracks.length<3||tracks.length>8)throw Error("تنظیم باید بین ۳ تا ۸ پارت مستقل داشته باشد.");
 const ids=new Set(),clean=tracks.map((track,index)=>{
  const id=String(track.id||("track-"+index)),instrument=String(track.instrument||"").trim(),role=String(track.role||"").trim(),notes=track.notes;
  if(ids.has(id)||!instrument||!role||!Array.isArray(notes)||notes.length<4||notes.length>512)throw Error("مشخصات یکی از پارت‌های تنظیم کامل یا معتبر نیست.");ids.add(id);
  const cleanNotes=notes.map(n=>{const midi=Number(n.midi),cents=n.cents===undefined?0:Number(n.cents),beats=Number(n.beats),bar=Number(n.bar),beat=Number(n.beat),velocity=n.velocity===undefined?86:Number(n.velocity);if(!Number.isInteger(midi)||midi<24||midi>100||!Number.isFinite(cents)||Math.abs(cents)>50||!Number.isFinite(beats)||beats<=0||beats>meterInfo(current.meter).beats||!Number.isInteger(bar)||bar<0||bar>=expectedBars||!Number.isFinite(beat)||beat<0||beat>=meterInfo(current.meter).beats||beat+beats>meterInfo(current.meter).beats+1e-8||!Number.isInteger(velocity)||velocity<1||velocity>127)throw Error("یکی از نت‌های پارت "+(index+1)+" خارج از محدودهٔ اجرایی است.");return{midi,cents,beats,bar,beat,velocity}});
  cleanNotes.sort((a,b)=>a.bar-b.bar||a.beat-b.beat);
  let end=-1,lastAt=-1;for(const n of cleanNotes){const at=n.bar*meterInfo(current.meter).beats+n.beat,simultaneous=/chord|pad|harmony|آکورد|هارمونی/i.test(role)&&Math.abs(at-lastAt)<1e-8;if(at<end-1e-8&&!simultaneous)throw Error("نت‌های پارت "+(index+1)+" هم‌پوشانی نامعتبر دارند؛ فقط نت‌های هم‌زمان یک آکورد می‌توانند روی هم قرار بگیرند.");end=Math.max(end,at+n.beats);lastAt=at}
  return{id,name:String(track.name||instrument),instrument,role,notes:cleanNotes};
 });
 const leadTrack=clean.find(t=>/lead|melody|ملودی/i.test(t.role+" "+t.name)),bassTrack=clean.find(t=>/bass|باس/i.test(t.role+" "+t.name)),harmonyTrack=clean.find(t=>/harmony|chord|accompaniment|آکورد|هارمونی|همراهی/i.test(t.role+" "+t.name));
 if(!leadTrack||!bassTrack||!harmonyTrack)throw Error("تنظیم باید پارت ملودی، باس و هارمونی/همراهی مستقل داشته باشد.");
 for(const [name,track] of [["ملودی",leadTrack],["باس",bassTrack],["هارمونی",harmonyTrack]]){const coverage=new Set(track.notes.map(n=>n.bar));if(coverage.size<expectedBars)throw Error("پارت "+name+" باید در تمام "+expectedBars+" میزان حضور داشته باشد.");}
 const shurRequested=/شور|موسیقی\s*ایرانی|ایرانی|ردیف/i.test(String(current.brief||"")+" "+String(current.style||""));const shurAnalysis=shurRequested?analyzeShur({melody:leadTrack.notes}):null;if(shurAnalysis&&!shurAnalysis.sectionalContrast.compositionReady)throw Error("چهار بخش شور هنوز تضاد موسیقایی کافی ندارند؛ پیشنهاد را بازنویسی کن. موارد لازم: "+shurAnalysis.sectionalContrast.failedRoles.join("، ")+"؛ "+shurAnalysis.warnings.filter(w=>/بخش|گسترش|فرود|پاسخ|قوس|امضای ریتمیک/.test(w)).join(" "));return{...base,bars:expectedBars,tracks:clean,melody:leadTrack.notes,instruments:clean.map(t=>t.instrument).join("، "),iranianShurAnalysis:shurAnalysis};
}

function generateMoodComposition(options={}){
 const text=[options.brief,options.style,options.task].filter(Boolean).join(" ").toLowerCase();
 const shur=/شور|موسیقی\s*ایرانی|ایرانی|ردیف/.test(text);
 const mood=/غمگین|اندوه|حزن|سوگ|sad|melanchol/.test(text)?"sad":/عاشقانه|رمانتیک|love|romantic/.test(text)?"romantic":/حماسی|قهرمان|پرشکوه|epic|heroic/.test(text)?"epic":/شاد|سرحال|رقص|پرانرژی|happy|joy/.test(text)?"happy":"reflective";
 const meter=meterInfo(options.meter||"4/4");if(meter.beats!==4||meter.denominator!==4)throw Error("نسخهٔ نخست موتور مستقل آهنگ‌سازی فعلاً میزان‌نمای ۴/۴ را پشتیبانی می‌کند؛ برای جلوگیری از خروجی نادرست، میزان‌نمای دیگری را به‌زور تبدیل نمی‌کنم.");
 const variant=Math.max(0,Math.min(1,Number(options.variant)||0));const hashText=[text,options.keyRoot,options.tempo,variant].join("|");let seed=2166136261;for(const ch of hashText)seed=Math.imul(seed^ch.charCodeAt(0),16777619);const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296};
 const root=Number.isInteger(options.keyRoot)?((options.keyRoot%12)+12)%12:(shur?7:0);
 const scale=shur?[0,1.5,3,5,7,8.5,10]:mood==="happy"?[0,2,4,5,7,9,11]:mood==="epic"?[0,1,5,7,8,10,11]:[0,2,3,5,7,8,10];
 const bpm=Number(options.tempo)||({happy:116,sad:68,romantic:78,epic:108,reflective:88}[mood]);
 const tonicMidi=shur?67:60+root;
 const pitchAt=(degree,octave=0)=>{let d=((degree%7)+7)%7,oct=Math.floor(degree/7)+octave,step=scale[d],whole=Math.round(step),cents=Math.round((step-whole)*100);return{midi:tonicMidi+whole+oct*12,cents}};
 const sectionDefs=[
  {name:"opening",count:3,beats:[0,1.5,3],dur:[1.25,1,.75],degrees:[3,4,3,2,1,2,3,4,3,2,1,0]},
  {name:"answer",count:4,beats:[0,.75,2,3],dur:[.5,.75,1,.75],degrees:[4,5,4,2,3,4,5,3,4,5,6,4,3,2,1,2]},
  {name:"development",count:5,beats:[0,.5,1.5,2,3],dur:[.5,.5,.5,.75,.75],degrees:[5,6,8,7,5,4,6,9,8,6,5,7,10,9,7,6,8,11,9,7]},
  {name:"closing",count:3,beats:[0,1.5,3],dur:[1.5,1.25,1],degrees:[5,4,3,2,1,0,2,1,0,1,0,0]}
 ];
 const moodTransforms={happy:[0,1,0,2,1,2,3,1],sad:[0,-1,-2,-1,0,-2,-3,-1],romantic:[0,2,1,0,-1,1,2,0],epic:[0,2,4,3,1,3,5,2],reflective:[0,1,-1,0,2,1,-1,0]};
 const transform=moodTransforms[mood],lead=[];
 sectionDefs.forEach((section,si)=>{
  for(let bar=0;bar<4;bar++){
   for(let j=0;j<section.count;j++){
    const idx=bar*section.count+j,base=section.degrees[idx%section.degrees.length];
    let degree=base+transform[(bar*2+j+si)%transform.length];if(variant===1){degree=6-degree+transform[(bar+j*3+si+2)%transform.length];}
    if(shur&&si===3&&bar===3&&j===2)degree=0;
    if(si===0)degree=Math.max(0,Math.min(5,degree));
    if(si===2)degree=Math.max(0,Math.min(13,degree));
    if(si===3)degree=Math.max(0,Math.min(7,degree));
    let octave=si===2&&j>=2?1:0, pitch=pitchAt(degree,octave);
    while(pitch.midi>96&&octave>-2){octave--;pitch=pitchAt(degree,octave)}
    while(pitch.midi<36&&octave<2){octave++;pitch=pitchAt(degree,octave)}
    let duration=section.dur[j%section.dur.length];
    if(mood==="happy"&&si===2&&j%2===0)duration=.5;
    if(mood==="sad"&&si===0&&j===0)duration=1.5;
    if(mood==="romantic"&&j===section.count-1)duration=Math.min(1.5,duration+.25);
    if(si===3&&j===2)duration=1;
    lead.push({midi:pitch.midi,cents:pitch.cents,bar:si*4+bar,beat:section.beats[j],beats:duration,velocity:Math.round(({happy:94,sad:66,romantic:74,epic:108,reflective:78}[mood])*(si===2?1.08:1))});
   }
  }
 });
 lead.sort((a,b)=>a.bar-b.bar||a.beat-b.beat);
 const bass=[],harmony=[],chords=[];
 for(let bar=0;bar<16;bar++){
  const rootDegree=shur?[0,3,0,2][Math.floor(bar/4)]:[0,3,4,0][Math.floor(bar/4)];
  const bassPitch=pitchAt(rootDegree-7,-1);
  bass.push({midi:bassPitch.midi,cents:0,bar,beat:0,beats:4,velocity:70});
  const d=rootDegree,triad=[pitchAt(d,0).midi,pitchAt(d+2,0).midi,pitchAt(d+4,0).midi].map(n=>Math.max(36,Math.min(84,n)));
  const unique=[...new Set(triad)];while(unique.length<3)unique.push(Math.min(84,unique[unique.length-1]+5));
  harmony.push(...unique.slice(0,3).map(midi=>({midi,cents:0,bar,beat:0,beats:4,velocity:42})));
  for(let half=0;half<2;half++)chords.push(unique.slice(0,3));
 }
 const tracks=[
  {id:"lead",name:"ملودی اصلی",instrument:options.instruments||"piano",role:"lead",notes:lead},
  {id:"bass",name:"خط باس",instrument:"bass",role:"bass",notes:bass},
  {id:"harmony",name:"همراهی مدال",instrument:"piano",role:"harmony",notes:harmony}
 ];
 const analysis={
  keyAndMode:shur?"شور با مایهٔ سل؛ درجه‌های سوم و ششم کرن در خط ملودی با تقریب ریزپرده‌ای.":("مرکز "+root+" و فضای "+({happy:"ماژور روشن",sad:"مینور",romantic:"مینور نرم",epic:"مد پرتنش",reflective:"مینور تأملی"}[mood])+"."),
  harmony:shur?"همراهی بر پایهٔ فواصل باز و حرکت مدال ساده طراحی شده، نه توالی آکورد ماژور/مینور.":"باس و همراهی هارمونیک مستقل از ملودی و هماهنگ با مرکز مدال ساخته شده‌اند.",
  melodyAndForm:"ملودی با دستور جمله‌بندی چهارمرحله‌ای درآمد، پاسخ، گسترش و فرود تولید شده؛ موتیف‌ها در هر بخش بسط یافته‌اند.",
  rhythmAndPhrasing:"الگوی زمانی بر اساس فضای "+({happy:"شاد و پرتحرک",sad:"غمگین و تأملی",romantic:"عاشقانه و نرم",epic:"حماسی و کوبنده",reflective:"آرام و درون‌گرا"}[mood])+" انتخاب شده؛ تعداد نت و الگوی ضرب در چهار بخش یکسان نیست.",
  instrumentation:"سه پارت مستقل ملودی، باس و همراهی ساخته شده‌اند؛ پخش با صداساز فعلی نوا انجام می‌شود.",
  tradeoffs:"این نسخه یک مولد الگوریتمی قاعده‌مند و قابل تکرار است، نه مدل آموزش‌دیدهٔ آهنگ‌سازی و نه داوری شنیداری متخصص."
 };
 return{kind:"nava-composition-proposal",summary:"برداشت "+(variant===0?"اول":"دوم")+" با موتور مستقل آهنگ‌سازی NAVI و بر اساس فضای "+mood+" ساخته شد.",analysis,proposal:{bars:16,bpm,meter:"4/4",melody:lead,chords,tracks}};
}

function analyzeShur(p,options={}){
 const notes=(Array.isArray(p?.melody)?p.melody:[]).slice().sort((a,b)=>a.bar-b.bar||a.beat-b.beat),tonic=Number.isInteger(options.tonicPitchClass)?((options.tonicPitchClass%12)+12)%12:7;
 const pitch=n=>({pc:pitchClass(n.midi),cents:Number(n.cents)||0}),isKoron=(n,pc)=>pitch(n).pc===pc&&pitch(n).cents<=-24&&pitch(n).cents>=-50;
 const profile=tonic===7?[2,3.5,5,7,8.5,10,0]:[2,3.5,5,7,8.5,10,0].map(v=>(v+tonic-7+12)%12),total=Math.max(1,notes.length);
 const inProfile=notes.filter(n=>profile.some(v=>Math.abs(((pitch(n).pc+pitch(n).cents/100-v+18)%12)-6)<.36)).length,thirdKoron=notes.filter(n=>isKoron(n,4)).length,sixthKoron=notes.filter(n=>isKoron(n,9)).length;
 const intervals=notes.slice(1).map((n,i)=>Number(n.midi)-Number(notes[i].midi)),motifKeys=[];
 for(let i=0;i+2<intervals.length;i++)motifKeys.push(intervals.slice(i,i+3).join(","));
 const motifCounts={};motifKeys.forEach(k=>motifCounts[k]=(motifCounts[k]||0)+1);const repeatedMotif=Object.values(motifCounts).some(v=>v>=2);
 const section=(from,to)=>notes.filter(n=>n.bar>=from&&n.bar<to),opening=section(0,4),answer=section(4,8),development=section(8,12),closing=section(12,16);
 const range=list=>list.length?Math.max(...list.map(n=>n.midi))-Math.min(...list.map(n=>n.midi)):0,openingRange=range(opening),developmentRange=range(development);
 const final=notes[notes.length-1],cadence=final?pitch(final).pc===tonic&&Math.abs(pitch(final).cents)<1:false;
 const rhythmBars=Array.from({length:16},(_,bar)=>notes.filter(n=>n.bar===bar).map(n=>({beat:Number(n.beat),duration:Number(n.beats),midi:Number(n.midi)})).sort((a,b)=>a.beat-b.beat));
 const rhythmKey=list=>list.map(n=>n.beat+":"+n.duration).join("|"),rhythmPatterns=rhythmBars.map(rhythmKey),rhythmPatternCounts={};
 rhythmPatterns.filter(Boolean).forEach(k=>rhythmPatternCounts[k]=(rhythmPatternCounts[k]||0)+1);
 const durationValues=[...new Set(notes.map(n=>Math.round(Number(n.beats)*100)/100))].sort((a,b)=>a-b);let internalRests=0,restBeats=0,syncopatedOnsets=0;
 rhythmBars.forEach(list=>{for(let i=0;i<list.length;i++){const n=list[i];if(n.beat%1!==0)syncopatedOnsets++;if(i){const gap=n.beat-(list[i-1].beat+list[i-1].duration);if(gap>.001){internalRests++;restBeats+=gap}}}});
 const distinctRhythmPatterns=new Set(rhythmPatterns.filter(Boolean)).size,maxRepeatedBarPattern=Math.max(0,...Object.values(rhythmPatternCounts));
 const rhythmicVarietyScore=Math.round(Math.min(1,(durationValues.length/4)*.3+(distinctRhythmPatterns/Math.max(1,rhythmPatterns.filter(Boolean).length))*.4+(Math.min(4,internalRests)/4)*.15+(Math.min(6,syncopatedOnsets)/6)*.15)*100);
 const sections=[{id:"opening",name:"درآمد",notes:opening,bars:[0,4]},{id:"answer",name:"پاسخ",notes:answer,bars:[4,8]},{id:"development",name:"گسترش",notes:development,bars:[8,12]},{id:"closing",name:"فرود",notes:closing,bars:[12,16]}];
 const sectionMetrics=sections.map(s=>{const ns=s.notes,ds=[...new Set(ns.map(n=>Math.round(Number(n.beats)*100)/100))],patterns=rhythmBars.slice(...s.bars),ordered=ns.slice().sort((a,b)=>a.bar-b.bar||a.beat-b.beat),steps=ordered.slice(1).map((n,i)=>Math.sign(n.midi-ordered[i].midi)),contour=steps.map(v=>v>0?"U":v<0?"D":"R").join(""),mean=ns.length?ns.reduce((v,n)=>v+Number(n.beats),0)/ns.length:0;
  return{id:s.id,name:s.name,noteCount:ns.length,notesPerBar:Number((ns.length/4).toFixed(2)),distinctDurations:ds.length,distinctBarPatterns:new Set(patterns.map(rhythmKey).filter(Boolean)).size,offbeatOnsets:ns.filter(n=>n.beat%1!==0).length,internalRests:patterns.reduce((sum,list)=>sum+list.slice(1).filter((n,i)=>n.beat-(list[i].beat+list[i].duration)>.001).length,0),rangeSemitones:range(ns),meanDuration:Number(mean.toFixed(2)),contourSignature:contour.slice(0,24),rhythmSignature:patterns.map(rhythmKey).join("/")};});
 const metric=id=>sectionMetrics.find(s=>s.id===id),o=metric("opening"),a=metric("answer"),d=metric("development"),f=metric("closing");
 const rhythmDistinct=new Set(sectionMetrics.map(s=>s.rhythmSignature)).size>=3,contourDistinct=new Set(sectionMetrics.map(s=>s.contourSignature)).size>=3;
 const roleChecks={allSectionsPopulated:sectionMetrics.every(s=>s.noteCount>=4),answerContrastsWithOpening:!!a&&!!o&&(a.rhythmSignature!==o.rhythmSignature||a.contourSignature!==o.contourSignature),developmentMoreActiveThanOpening:!!d&&!!o&&d.notesPerBar>o.notesPerBar,developmentExpandsRange:!!d&&!!o&&d.rangeSemitones>o.rangeSemitones,closingLessDenseThanDevelopment:!!f&&!!d&&f.notesPerBar<d.notesPerBar,closingUsesLongerNotesThanDevelopment:!!f&&!!d&&f.meanDuration>d.meanDuration};
 const failedRoles=Object.entries(roleChecks).filter(([,ok])=>!ok).map(([key])=>key),compositionReady=failedRoles.length===0&&rhythmDistinct&&contourDistinct,warnings=[];
 if(durationValues.length<3)warnings.push("تنوع کشش‌ها کم است؛ ملودی به سه یا چهار ارزش زمانی متفاوت نیاز دارد.");
 if(maxRepeatedBarPattern>3)warnings.push("یک الگوی کامل ریتمیک بیش از سه بار تکرار شده است.");
 if(internalRests===0)warnings.push("در خط ملودی سکوت درونی وجود ندارد؛ برای تنفس جمله‌ها سکوت‌های هدفمند اضافه کن.");
 if(syncopatedOnsets===0)warnings.push("همه نت‌ها روی ضرب‌های اصلی شروع می‌شوند؛ در بخش‌هایی از جمله جابه‌جایی تأکید ریتمیک را امتحان کن.");
 if(!rhythmDistinct)warnings.push("امضای ریتمیک چهار بخش به‌اندازه کافی متمایز نیست؛ الگوهای میزان را بازنویسی کن.");
 if(!contourDistinct)warnings.push("قوس حرکتی نت‌ها در چهار بخش به‌اندازه کافی متمایز نیست؛ فقط تغییر گستره کافی نیست.");
 if(!roleChecks.allSectionsPopulated)warnings.push("هر یک از چهار بخش باید دست‌کم چهار نت ملودیک داشته باشد.");
 if(!roleChecks.answerContrastsWithOpening)warnings.push("پاسخ باید از درآمد در ریتم یا جهت حرکت ملودی تفاوت روشن داشته باشد.");
 if(!roleChecks.developmentMoreActiveThanOpening)warnings.push("گسترش باید از درآمد پرتراکم‌تر باشد.");
 if(!roleChecks.developmentExpandsRange)warnings.push("گسترش باید نسبت به درآمد گستره صوتی بیشتری ایجاد کند.");
 if(!roleChecks.closingLessDenseThanDevelopment)warnings.push("فرود باید نسبت به گسترش کم‌تراکم‌تر باشد.");
 if(!roleChecks.closingUsesLongerNotesThanDevelopment)warnings.push("فرود باید نسبت به گسترش از کشش‌های بلندتری استفاده کند.");
 if(inProfile/total<.82)warnings.push("بخش قابل توجهی از نت‌ها بیرون از مجموعهٔ مرجع شورِ سل قرار دارند؛ مایه یا انتقال را بازبینی کن.");
 if(!thirdKoron)warnings.push("درجهٔ سومِ کرن در ملودی شنیده/ثبت نمی‌شود.");if(!sixthKoron)warnings.push("درجهٔ ششمِ کرن در ملودی شنیده/ثبت نمی‌شود.");
 if(!repeatedMotif)warnings.push("موتیف سه‌فاصله‌ای تکرارشونده و قابل تشخیص پیدا نشد.");if(development.length&&opening.length&&developmentRange<=openingRange)warnings.push("محدودهٔ صوتی بخش گسترش/اوج از درآمد بازتر نشده است.");
 if(final&&!cadence)warnings.push("نت پایانی روی مایهٔ مرجع شورِ سل (سل) فرود نیامده است.");
 return{tonicPitchClass:tonic,noteCount:notes.length,modalProfileCoverage:Number((inProfile/total).toFixed(3)),thirdKoronCount:thirdKoron,sixthKoronCount:sixthKoron,motifRepetitionFound:repeatedMotif,openingRangeSemitones:openingRange,developmentRangeSemitones:developmentRange,finalPitchClass:final?pitch(final).pc:null,finalCadenceOnTonic:cadence,sectionalContrast:{rhythmDistinct,contourDistinct,sections:sectionMetrics,roleChecks,failedRoles,compositionReady},rhythm:{distinctDurations:durationValues,distinctBarPatterns:distinctRhythmPatterns,barPatternCount:rhythmPatterns.filter(Boolean).length,maxRepeatedBarPattern,internalRestCount:internalRests,internalRestBeats:Number(restBeats.toFixed(2)),offbeatOnsets:syncopatedOnsets,varietyScore:rhythmicVarietyScore},warnings};
}
midiBytes=arrangementMidiBytes;musicXml=arrangementMusicXml;validateProposal=validateProposal;

function generateMoodCompositionOptions(options={}){return [0,1].map(variant=>generateMoodComposition({...options,variant}));}
let api={meterInfo,vlq,midiBytes,musicXml,analyze,analyzeShur,validateProposal,pitchClass,instrumentProgram,generateMoodComposition,generateMoodCompositionOptions};if(typeof module!=="undefined"&&module.exports)module.exports=api;root.NAVACompositionCore=api})(typeof window!=="undefined"?window:globalThis);