const a=require("node:assert/strict"),c=require("../composition-music-core.js");const p={bpm:120,meter:"4/4",melody:Array.from({length:16},(_,i)=>({midi:60+i%5,bar:Math.floor(i/4),beat:i%4,beats:1}))};a.deepEqual(c.meterInfo("۳/۴"),{beats:3,denominator:4,quarterUnits:1});a.deepEqual(c.meterInfo("6/8"),{beats:6,denominator:8,quarterUnits:.5});a.throws(()=>c.meterInfo("7/7"));let b=c.midiBytes(p);a.equal(String.fromCharCode(...b.slice(0,4)),"MThd");a.equal(String.fromCharCode(...b.slice(14,18)),"MTrk");a.deepEqual([...b.slice(-4)],[0,255,47,0]);let q={...p,meter:"3/4",melody:Array.from({length:12},(_,i)=>({midi:60,bar:Math.floor(i/3),beat:i%3,beats:1}))},x=c.musicXml(q);a.equal((x.match(/<measure /g)||[]).length,4);a.match(x,/<beats>3<\/beats><beat-type>4<\/beat-type>/);a.equal((x.match(/<note>/g)||[]).length,12);a.match(c.musicXml({...p,melody:[{midi:61,bar:0,beat:0,beats:1}]}),/<step>C<\/step><alter>1<\/alter>/);a.match(c.musicXml({...p,preferFlats:true,melody:[{midi:61,bar:0,beat:0,beats:1}]}),/<step>D<\/step><alter>-1<\/alter>/);a.match(c.musicXml({...p,meter:"6/8",melody:[{midi:60,bar:0,beat:0,beats:1}]}),/<duration>4<\/duration><type>eighth<\/type>/);a.throws(()=>c.midiBytes({...p,melody:[{midi:200,bar:0,beat:0,beats:1}]}));console.log("composition export tests passed");
const makeTracks=melody=>[{id:"lead",name:"Melody",instrument:"piano",role:"melody",notes:melody},{id:"bass",name:"Bass",instrument:"bass",role:"bass",notes:[0,1,2,3].map(bar=>({midi:40,bar,beat:0,beats:1}))},{id:"harmony",name:"Harmony",instrument:"strings",role:"harmony",notes:[0,1,2,3].flatMap(bar=>[48,52,55].map(midi=>({midi,bar,beat:0,beats:1})))}];
const current={k:{root:0,scale:[0,2,4,5,7,9,11]},bpm:120,meter:"4/4",style:"مینیمال",melody:[{midi:60,bar:0,beat:0,beats:.5},{midi:62,bar:0,beat:1,beats:.75},{midi:64,bar:1,beat:0,beats:1},{midi:65,bar:1,beat:2,beats:.5},{midi:67,bar:2,beat:0,beats:.5},{midi:69,bar:2,beat:2,beats:1},{midi:71,bar:3,beat:0,beats:.75},{midi:72,bar:3,beat:2,beats:1.5}],chords:[[48,52,55]]};
const chosen=c.validateProposal({kind:"nava-composition-proposal",proposal:{keyRoot:9,mode:"minor",bpm:104,melody:current.melody,chords:[[45,48,52]],tracks:makeTracks(current.melody)}},current);
a.equal(chosen.k.root,9);a.deepEqual(chosen.k.scale,[0,2,3,5,7,8,10]);a.equal(chosen.bpm,104);
a.throws(()=>c.validateProposal({kind:"nava-composition-proposal",proposal:{keyRoot:12,mode:"minor",melody:current.melody,chords:current.chords,tracks:makeTracks(current.melody)}},current));

const rhythmicCurrent={bpm:120,meter:"4/4",style:"مینیمال",k:{root:0,scale:[0,2,4,5,7,9,11]},melody:current.melody,chords:[[48,52,55]]};
const rhythmicMelody=[{midi:60,bar:0,beat:0,beats:.5},{midi:62,bar:0,beat:.75,beats:.75},{midi:64,bar:0,beat:2,beats:1},{midi:65,bar:1,beat:0,beats:.5},{midi:67,bar:1,beat:1,beats:1.5},{midi:69,bar:2,beat:0,beats:1},{midi:71,bar:2,beat:1.5,beats:.5},{midi:72,bar:3,beat:0,beats:1.5}];
const rhythmicProposal=c.validateProposal({kind:"nava-composition-proposal",proposal:{melody:rhythmicMelody,chords:rhythmicCurrent.chords,tracks:makeTracks(rhythmicMelody)}},rhythmicCurrent);
a.deepEqual(rhythmicProposal.melody.map(n=>n.beats),[.5,.75,1,.5,1.5,1,.5,1.5]);
a.throws(()=>c.validateProposal({kind:"nava-composition-proposal",proposal:{melody:[{midi:60,bar:0,beat:0,beats:2},{midi:62,bar:0,beat:1,beats:1},{midi:64,bar:0,beat:2,beats:1},...rhythmicMelody.slice(3)],chords:rhythmicCurrent.chords,tracks:makeTracks(rhythmicMelody)}},rhythmicCurrent));
const rhythmicXml=c.musicXml({...p,melody:[{midi:60,bar:0,beat:0,beats:.5},{midi:62,bar:0,beat:.75,beats:1.25}]});
a.match(rhythmicXml,/<rest\/>/);

const notationFixture={...p,melody:[
 {midi:60,bar:0,beat:0,beats:4},
 {midi:62,bar:1,beat:0,beats:2},
 {midi:64,bar:1,beat:2,beats:1},
 {midi:65,bar:1,beat:3,beats:.5},
 {midi:67,bar:2,beat:0,beats:1}
]};
const notationXml=c.musicXml(notationFixture);
a.match(notationXml,/<type>whole<\/type>/);
a.match(notationXml,/<type>half<\/type>/);
a.match(notationXml,/<type>quarter<\/type>/);
a.match(notationXml,/<type>eighth<\/type>/);
a.match(notationXml,/<rest\/><duration>/);

const weakShur=Array.from({length:64},(_,i)=>({midi:60+(i%3),bar:Math.floor(i/4),beat:i%4,beats:1}));
const weakReport=c.analyzeShur({melody:weakShur});
a.equal(weakReport.sectionalContrast.compositionReady,false);
a.equal(weakReport.sectionalContrast.sections.length,4);
a.ok(weakReport.sectionalContrast.failedRoles.length>0);
const strongShur=[];
for(let bar=0;bar<4;bar++)strongShur.push({midi:62+bar%2,bar,beat:0,beats:2});
for(let bar=4;bar<8;bar++){strongShur.push({midi:64+(bar%2),bar,beat:0,beats:1},{midi:66+(bar%2),bar,beat:2,beats:1});}
for(let bar=8;bar<12;bar++){strongShur.push({midi:67+(bar%3),bar,beat:0,beats:.5},{midi:70+(bar%3),bar,beat:1,beats:.5},{midi:73+(bar%3),bar,beat:2,beats:1});}
for(let bar=12;bar<16;bar++)strongShur.push({midi:67,bar,beat:0,beats:3});
strongShur[strongShur.length-1].midi=67;
const strongReport=c.analyzeShur({melody:strongShur});
a.equal(strongReport.sectionalContrast.sections.length,4);
a.equal(strongReport.sectionalContrast.roleChecks.developmentMoreActiveThanOpening,true);
a.equal(strongReport.sectionalContrast.roleChecks.closingLessDenseThanDevelopment,true);
a.equal(strongReport.sectionalContrast.roleChecks.closingUsesLongerNotesThanDevelopment,true);


const engineBase={k:{root:7,scale:[0,2,3,5,7,8,10]},bpm:92,meter:"4/4",style:"",brief:"",melody:Array.from({length:16},(_,bar)=>({midi:67,bar,beat:0,beats:.25})),chords:Array.from({length:32},()=>[55,59,62]),bars:16};
const happyEngine=c.generateMoodComposition({brief:"یک موسیقی شاد و پرانرژی",meter:"4/4"});
const sadEngine=c.generateMoodComposition({brief:"یک قطعه غمگین و اندوهگین",meter:"4/4"});
a.equal(happyEngine.proposal.melody.length,60);
a.equal(sadEngine.proposal.melody.length,60);
a.notDeepEqual(happyEngine.proposal.melody.map(n=>n.beats),sadEngine.proposal.melody.map(n=>n.beats));
a.notDeepEqual(happyEngine.proposal.melody.map(n=>n.midi),sadEngine.proposal.melody.map(n=>n.midi));
const happyValidated=c.validateProposal(happyEngine,{...engineBase,brief:"یک موسیقی شاد"});
a.equal(happyValidated.tracks.length,3);
a.equal(happyValidated.bars,16);
const happyShurEngine=c.generateMoodComposition({brief:"یک قطعه شاد ایرانی در شور بساز",meter:"4/4"});
a.ok(happyShurEngine.proposal.melody.every(n=>n.midi>=36&&n.midi<=96));
a.doesNotThrow(()=>c.validateProposal(happyShurEngine,{...engineBase,brief:"یک قطعه شاد ایرانی در شور"}));
const shurEngine=c.generateMoodComposition({brief:"یک موسیقی ایرانی در دستگاه شور با حس غمگین",meter:"4/4"});
const shurValidated=c.validateProposal(shurEngine,{...engineBase,brief:"موسیقی ایرانی دستگاه شور غمگین"});
a.equal(shurValidated.iranianShurAnalysis.sectionalContrast.compositionReady,true);
a.ok(shurValidated.melody.some(n=>n.cents===-50));
a.equal(shurValidated.melody.at(-1).midi%12,7);
a.throws(()=>c.generateMoodComposition({brief:"موسیقی شاد",meter:"3/4"}),/۴\/۴/);
console.log("independent mood composition engine tests passed");
