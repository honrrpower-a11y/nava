const a=require("node:assert/strict"),c=require("../composition-music-core.js");const p={bpm:120,meter:"4/4",melody:Array.from({length:16},(_,i)=>({midi:60+i%5,bar:Math.floor(i/4),beat:i%4,beats:1}))};a.deepEqual(c.meterInfo("۳/۴"),{beats:3,denominator:4,quarterUnits:1});a.deepEqual(c.meterInfo("6/8"),{beats:6,denominator:8,quarterUnits:.5});a.throws(()=>c.meterInfo("7/7"));let b=c.midiBytes(p);a.equal(String.fromCharCode(...b.slice(0,4)),"MThd");a.equal(String.fromCharCode(...b.slice(14,18)),"MTrk");a.deepEqual([...b.slice(-4)],[0,255,47,0]);let q={...p,meter:"3/4",melody:Array.from({length:12},(_,i)=>({midi:60,bar:Math.floor(i/3),beat:i%3,beats:1}))},x=c.musicXml(q);a.equal((x.match(/<measure /g)||[]).length,4);a.match(x,/<beats>3<\/beats><beat-type>4<\/beat-type>/);a.equal((x.match(/<note>/g)||[]).length,12);a.match(c.musicXml({...p,melody:[{midi:61,bar:0,beat:0,beats:1}]}),/<step>C<\/step><alter>1<\/alter>/);a.match(c.musicXml({...p,preferFlats:true,melody:[{midi:61,bar:0,beat:0,beats:1}]}),/<step>D<\/step><alter>-1<\/alter>/);a.match(c.musicXml({...p,meter:"6/8",melody:[{midi:60,bar:0,beat:0,beats:1}]}),/<duration>4<\/duration><type>eighth<\/type>/);a.throws(()=>c.midiBytes({...p,melody:[{midi:200,bar:0,beat:0,beats:1}]}));console.log("composition export tests passed");
const current={k:{root:0,scale:[0,2,4,5,7,9,11]},bpm:120,meter:"4/4",melody:[{midi:60,bar:0,beat:0,beats:1}],chords:[[48,52,55]]};
const chosen=c.validateProposal({kind:"nava-composition-proposal",proposal:{keyRoot:9,mode:"minor",bpm:104,melody:[{midi:69,bar:0,beat:0,beats:1}],chords:[[45,48,52]]}},current);
a.equal(chosen.k.root,9);a.deepEqual(chosen.k.scale,[0,2,3,5,7,8,10]);a.equal(chosen.bpm,104);
a.throws(()=>c.validateProposal({kind:"nava-composition-proposal",proposal:{keyRoot:12,mode:"minor",melody:current.melody,chords:current.chords}},current));

const rhythmicCurrent={bpm:120,meter:"4/4",k:{root:0,scale:[0,2,4,5,7,9,11]},melody:[{midi:60,bar:0,beat:0,beats:1},{midi:62,bar:0,beat:1,beats:1},{midi:64,bar:0,beat:2,beats:1}],chords:[[48,52,55]]};
const rhythmicMelody=[{midi:60,bar:0,beat:0,beats:.5},{midi:62,bar:0,beat:.75,beats:1.25},{midi:64,bar:0,beat:2.5,beats:1.5}];
const rhythmicProposal=c.validateProposal({kind:"nava-composition-proposal",proposal:{melody:rhythmicMelody,chords:rhythmicCurrent.chords}},rhythmicCurrent);
a.deepEqual(rhythmicProposal.melody.map(n=>n.beats),[.5,1.25,1.5]);
a.throws(()=>c.validateProposal({kind:"nava-composition-proposal",proposal:{melody:[{midi:60,bar:0,beat:0,beats:2},{midi:62,bar:0,beat:1,beats:1},{midi:64,bar:0,beat:2,beats:1}],chords:rhythmicCurrent.chords}},rhythmicCurrent));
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

const variedMelody=Array.from({length:11},(_,i)=>({midi:60+i%7,bar:Math.floor(i/3),beat:[0,1,2][i%3],beats:1}));
const variedProposal=c.validateProposal({kind:"nava-composition-proposal",proposal:{melody:variedMelody,chords:rhythmicCurrent.chords}},rhythmicCurrent);
a.equal(variedProposal.melody.length,11);
a.throws(()=>c.validateProposal({kind:"nava-composition-proposal",proposal:{melody:variedMelody.slice(0,7),chords:rhythmicCurrent.chords}},rhythmicCurrent));
