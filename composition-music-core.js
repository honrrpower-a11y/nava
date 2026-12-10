(function(root){"use strict";
function meterInfo(v){v=String(v||"4/4").replace(/[۰-۹]/g,c=>"۰۱۲۳۴۵۶۷۸۹".indexOf(c)).replace(/[٠-٩]/g,c=>"٠١٢٣٤٥٦٧٨٩".indexOf(c));let m=v.match(/^\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*$/);if(!m)throw Error("Invalid time signature");let beats=+m[1],den=+m[2];if(beats<1||beats>16||![1,2,4,8,16].includes(den))throw Error("Unsupported time signature");return{beats,denominator:den,quarterUnits:4/den}}
function vlq(v){if(!Number.isInteger(v)||v<0||v>0xfffffff)throw Error("Invalid MIDI delta");let b=v&127,o=[];while(v>>=7){b<<=8;b|=(v&127)|128}while(1){o.push(b&255);if(b&128)b>>=8;else break}return o}
function chunk(id,d){return[...id.split("").map(c=>c.charCodeAt(0)),d.length>>>24&255,d.length>>>16&255,d.length>>>8&255,d.length&255,...d]}
function midiBytes(p){let m=meterInfo(p.meter),ppq=480,us=Math.round(60000000/p.bpm),e=[{t:0,o:0,b:[255,81,3,us>>>16&255,us>>>8&255,us&255]},{t:0,o:1,b:[255,88,4,m.beats,Math.log2(m.denominator),24,8]}];if(!Number.isFinite(p.bpm)||p.bpm<1||p.bpm>1000)throw Error("Invalid tempo");for(let n of p.melody){let t=Math.round((n.bar*m.beats+n.beat)*m.quarterUnits*ppq),d=Math.max(1,Math.round(n.beats*m.quarterUnits*ppq));if(!Number.isInteger(n.midi)||n.midi<0||n.midi>127)throw Error("Invalid MIDI pitch");e.push({t,o:3,b:[144,n.midi,90]},{t:t+d,o:2,b:[128,n.midi,0]})}const end=p.melody.reduce((v,n)=>Math.max(v,(n.bar*m.beats+n.beat+n.beats)*m.quarterUnits*ppq),0),slot=end/Math.max(1,p.chords?.length||0);(p.chords||[]).forEach((ch,i)=>ch.forEach(v=>{const pitch=v<24?36+(v%12):v;if(pitch<0||pitch>127)throw Error("Invalid chord pitch");const t=Math.round(i*slot),d=Math.max(1,Math.round(slot*.9));e.push({t,o:3,b:[144,pitch,48]},{t:t+d,o:2,b:[128,pitch,0]})}));e.sort((a,b)=>a.t-b.t||a.o-b.o);let last=0,tr=[];for(let x of e){tr.push(...vlq(x.t-last),...x.b);last=x.t}tr.push(0,255,47,0);return new Uint8Array([...chunk("MThd",[0,0,0,1,1,224]),...chunk("MTrk",tr)])}
const sharp=[["C",0],["C",1],["D",0],["D",1],["E",0],["F",0],["F",1],["G",0],["G",1],["A",0],["A",1],["B",0]],flat=[["C",0],["D",-1],["D",0],["E",-1],["E",0],["F",0],["G",-1],["G",0],["A",-1],["A",0],["B",-1],["B",0]];
function musicXml(p){let m=meterInfo(p.meter),body="",capacity=m.beats*m.quarterUnits*4;const notation=d=>{const types=[["whole",16],["half",8],["quarter",4],["eighth",2],["16th",1],["32nd",.5]];for(const [name,base] of types){if(Math.abs(d-base)<.001)return"<type>"+name+"</type>";if(Math.abs(d-base*1.5)<.001)return"<type>"+name+"</type><dot/>"}return""};const rest=d=>'<note><rest/><duration>'+Math.round(d)+'</duration>'+notation(d)+'</note>';for(let bar=0;bar<4;bar++){body+='<measure number="'+(bar+1)+'">';if(!bar)body+='<attributes><divisions>4</divisions><time><beats>'+m.beats+'</beats><beat-type>'+m.denominator+'</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>';let cursor=0;for(const n of p.melody.filter(x=>x.bar===bar).sort((a,b)=>a.beat-b.beat)){let at=n.beat*m.quarterUnits*4,dur=n.beats*m.quarterUnits*4;if(at>cursor+.001)body+=rest(at-cursor);let [step,alter]=(p.preferFlats?flat:sharp)[((n.midi%12)+12)%12],oct=Math.floor(n.midi/12)-1;body+='<note><pitch><step>'+step+'</step>'+(alter?'<alter>'+alter+'</alter>':"")+'<octave>'+oct+'</octave></pitch><duration>'+Math.round(dur)+'</duration>'+notation(dur)+'</note>';cursor=at+dur}if(cursor<capacity-.001)body+=rest(capacity-cursor);body+='</measure>'}let title=String(p.title||"NAVA Composition Draft").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");return'<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><work><work-title>'+title+'</work-title></work><part-list><score-part id="P1"><part-name>Melody</part-name></score-part></part-list><part id="P1">'+body+'</part></score-partwise>'}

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
 return{noteCount:notes.length,barCount:Object.keys(bars).length,range:notes.length?[Math.min(...notes.map(n=>n.midi)),Math.max(...notes.map(n=>n.midi))]:null,meanAbsoluteInterval:Number(mean.toFixed(2)),largestLeap:intervals.length?Math.max(...intervals.map(Math.abs)):0,repeatedAdjacentNotes:repeated,largeLeaps:leaps,pitchClassCounts:counts,chords:chordInfo,warnings:[...(repeated>notes.length*.35?["تکرار نت‌های متوالی در ملودی زیاد است."]:[]),...(leaps>Math.max(2,notes.length*.2)?["پرش‌های بزرگ در ملودی زیاد است."]:[]),...(chordInfo.some(x=>!x.valid)?["برخی آکوردها سه نت مستقل ندارند."]:[])]};
}
function validateProposal(value,current){
 if(!value||value.kind!=="nava-composition-proposal"||!value.proposal)throw Error("ساختار پیشنهاد موسیقایی معتبر نیست.");
 const q=value.proposal,melody=q.melody,chords=q.chords;
 if(!Array.isArray(melody)||melody.length!==current.melody.length||melody.length<1||melody.length>256)throw Error("تعداد نت‌های پیشنهادی باید با پیش‌نویس برابر باشد.");
 const meter=meterInfo(current.meter),barCount=Math.max(1,...current.melody.map(n=>n.bar+1));
 const cleanMelody=melody.map(n=>{const midi=Number(n.midi),beats=Number(n.beats),bar=Number(n.bar),beat=Number(n.beat);if(!Number.isInteger(midi)||midi<36||midi>96||!Number.isFinite(beats)||beats<=0||beats>meter.beats||!Number.isInteger(bar)||bar<0||bar>=barCount||!Number.isFinite(beat)||beat<0||beat>=meter.beats||beat+beats>meter.beats+1e-8)throw Error("یکی از نت‌ها یا جایگاه‌های ریتمیک خارج از محدودهٔ میزان‌نماست.");return{midi,beats,bar,beat}});
 let previousEnd=-1;for(const n of cleanMelody){const at=n.bar*meter.beats+n.beat;if(at<previousEnd-1e-8)throw Error("نت‌های ملودی باید به ترتیب زمانی و بدون هم‌پوشانی باشند.");previousEnd=at+n.beats}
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

let api={meterInfo,vlq,midiBytes,musicXml ,analyze,validateProposal,pitchClass};if(typeof module!=="undefined"&&module.exports)module.exports=api;root.NAVACompositionCore=api})(typeof window!=="undefined"?window:globalThis);