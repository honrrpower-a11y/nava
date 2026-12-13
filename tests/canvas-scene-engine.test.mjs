import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../canvas-scene-engine.js',import.meta.url),'utf8');
const window={};
vm.runInNewContext(source,{window});
const engine=window.NavaCanvasSceneEngine;

function context(){
 const calls=[];
 const gradient={addColorStop:(...args)=>calls.push(['stop',...args])};
 const ctx={
  calls,globalAlpha:1,
  save(){calls.push(['save'])},restore(){calls.push(['restore'])},
  translate(...a){calls.push(['translate',...a])},rotate(...a){calls.push(['rotate',...a])},scale(...a){calls.push(['scale',...a])},
  beginPath(){calls.push(['beginPath'])},rect(...a){calls.push(['rect',...a])},roundRect(...a){calls.push(['roundRect',...a])},
  moveTo(...a){calls.push(['moveTo',...a])},lineTo(...a){calls.push(['lineTo',...a])},
  quadraticCurveTo(...a){calls.push(['quadraticCurveTo',...a])},bezierCurveTo(...a){calls.push(['bezierCurveTo',...a])},
  ellipse(...a){calls.push(['ellipse',...a])},arc(...a){calls.push(['arc',...a])},closePath(){calls.push(['closePath'])},
  fill(){calls.push(['fill'])},stroke(){calls.push(['stroke'])},clip(){calls.push(['clip'])},fillText(...a){calls.push(['fillText',...a])},strokeText(...a){calls.push(['strokeText',...a])},
  createLinearGradient(...a){calls.push(['linearGradient',...a]);return gradient},
  createRadialGradient(...a){calls.push(['radialGradient',...a]);return gradient},
  setLineDash(...a){calls.push(['dash',...a])}
 };
 return ctx;
}

test('keeps backward compatibility with v1 flat Canvas scenes',()=>{
 const scene={id:'legacy',objects:[{id:'sky',type:'rect',x:0,y:0,width:1000,height:1000,fill:'#cdeeff',z:0},{id:'sun',type:'circle',x:800,y:150,radius:55,fill:'#ffd166',z:1}]};
 assert.equal(engine.validate(scene).ok,true);
 const ctx=context();
 const result=engine.render(ctx,scene);
 assert.equal(result.rendered,2);
 assert.equal(ctx.calls.filter(x=>x[0]==='fill').length,2);
});

test('renders nested semantic groups with local transforms and gradients',()=>{
 const scene={id:'compound',objects:[
  {id:'environment',type:'group',role:'environment',transform:{x:10,y:20,scaleX:1,scaleY:1},children:[
   {id:'sky',type:'rect',x:0,y:0,width:800,height:800,fill:{type:'linear',x0:0,y0:0,x1:0,y1:800,stops:[{offset:0,color:'#9bd7f2'},{offset:1,color:'#f7ead0'}]}}
  ]},
  {id:'main-subject',type:'group',role:'main-subject',transform:{x:100,y:100,scaleX:1.2,scaleY:1.2,rotation:-4},children:[
   {id:'body',type:'path',commands:[{op:'M',p:[100,500]},{op:'Q',p:[250,250,400,500]},{op:'L',p:[100,500]},{op:'Z',p:[]}],fill:'#d28b45',stroke:'#704522',lineWidth:8},
   {id:'detail',type:'circle',x:250,y:420,radius:30,fill:'#fff'}
  ]}
 ]};
 const check=engine.validate(scene);
 assert.equal(check.ok,true,check.errors.join('; '));
 assert.equal(check.nodeCount,5);
 const ctx=context();
 const result=engine.render(ctx,scene);
 assert.equal(result.rendered,5);
 assert.ok(ctx.calls.some(x=>x[0]==='translate'&&x[1]===100));
 assert.ok(ctx.calls.some(x=>x[0]==='scale'&&x[1]===1.2));
 assert.ok(ctx.calls.some(x=>x[0]==='linearGradient'));
 assert.ok(ctx.calls.some(x=>x[0]==='stop'));
});

test('rejects duplicate ids, malformed paths and invalid gradients',()=>{
 const duplicate={objects:[{id:'same',type:'circle',x:1,y:1,radius:2},{id:'same',type:'circle',x:2,y:2,radius:3}]};
 assert.equal(engine.validate(duplicate).ok,false);
 const badPath={objects:[{id:'p',type:'path',commands:[{op:'C',p:[1,2,3]}]}]};
 assert.equal(engine.validate(badPath).ok,false);
 const badGradient={objects:[{id:'g',type:'rect',x:0,y:0,width:10,height:10,fill:{type:'linear',stops:[{offset:0,color:'#fff'}]}}]};
 assert.equal(engine.validate(badGradient).ok,false);
});

test('rejects unsupported excessive nesting and zero group scale',()=>{
 const zero={objects:[{id:'g',type:'group',transform:{scaleX:0},children:[]}]};
 assert.equal(engine.validate(zero).ok,false);
 let node={id:'leaf',type:'circle',x:1,y:1,radius:1};
 for(let i=0;i<12;i++)node={id:'g'+i,type:'group',children:[node]};
 assert.equal(engine.validate({objects:[node]}).ok,false);
});

test('renders a reusable volumetric silhouette with extruded side and clipped light facets',()=>{
 const scene={id:'volume-test',objects:[{id:'mountain',type:'volume',
  points:[{x:100,y:700},{x:360,y:180},{x:620,y:700}],
  depth:{x:90,y:35},frontFill:'#64748b',sideFill:'#172033',
  facets:[
   {points:[{x:100,y:700},{x:360,y:180},{x:360,y:700}],fill:'#cbd5e1'},
   {points:[{x:360,y:180},{x:620,y:700},{x:360,y:700}],fill:'#334155'}
  ],stroke:'#0f172a',lineWidth:5
 }]};
 const check=engine.validate(scene);
 assert.equal(check.ok,true,check.errors.join('; '));
 const ctx=context();
 const result=engine.render(ctx,scene);
 assert.equal(result.rendered,1);
 assert.ok(ctx.calls.some(x=>x[0]==='clip'));
 assert.ok(ctx.calls.filter(x=>x[0]==='fill').length>=4);
});
test('rejects malformed volume geometry',()=>{
 const bad={objects:[{id:'bad-volume',type:'volume',points:[{x:0,y:0},{x:1,y:1}],depth:{x:0,y:0}}]};
 assert.equal(engine.validate(bad).ok,false);
});

test('renders tapered cubic forms for connected limbs and branching structures',()=>{
 const scene={id:'organic-forms',objects:[
  {id:'arm',type:'taperedPath',points:[{x:100,y:100},{x:140,y:120},{x:170,y:190},{x:220,y:230}],startWidth:34,endWidth:12,fill:'#b97852'},
  {id:'branch',type:'taperedPath',points:[{x:300,y:400},{x:330,y:330},{x:380,y:300},{x:430,y:250}],startWidth:28,endWidth:5,fill:'#65452f'}
 ]};
 const check=engine.validate(scene);
 assert.equal(check.ok,true,check.errors.join('; '));
 const ctx=context();
 assert.equal(engine.render(ctx,scene).rendered,2);
 assert.equal(ctx.calls.filter(x=>x[0]==='fill').length,2);
 assert.ok(ctx.calls.filter(x=>x[0]==='lineTo').length>40);
});
test('rejects invalid tapered organic geometry',()=>{
 const bad={objects:[{id:'bad-limb',type:'taperedPath',points:[{x:0,y:0},{x:1,y:1}],startWidth:0,endWidth:-2}]};
 assert.equal(engine.validate(bad).ok,false);
});

test('composition brain flags undersized or ungrouped main subjects and accepts coherent semantic composition',()=>{
 const source=fs.readFileSync(new URL('../canvas-composition-brain.js',import.meta.url),'utf8');
 const browser={};vm.runInNewContext(source,{window:browser});
 const brain=browser.NavaCanvasCompositionBrain;
 const weak=brain.assess({analysis:{entities:[{id:'person'}]},scene:{objects:[{id:'head',type:'circle',x:500,y:300,radius:20}]}});
 assert.equal(weak.shouldRevise,true);
 assert.ok(weak.issues.some(x=>x.includes('گروه معنایی')));
 const good=brain.assess({analysis:{entities:[{id:'person',parts:['head','body','legs']}]},scene:{objects:[
  {id:'bg',type:'group',role:'background',children:[{id:'sky',type:'rect',x:0,y:0,width:1000,height:1000,fill:'#ddd'}]},
  {id:'person',type:'group',role:'main-subject',children:[
   {id:'head',type:'circle',x:500,y:250,radius:65},
   {id:'body',type:'path',commands:[{op:'M',p:[440,330]},{op:'L',p:[560,330]},{op:'L',p:[550,650]},{op:'L',p:[450,650]},{op:'Z',p:[]}]},
   {id:'leg1',type:'taperedPath',points:[{x:470,y:620},{x:450,y:700},{x:430,y:780},{x:420,y:850}],startWidth:40,endWidth:14},
   {id:'leg2',type:'taperedPath',points:[{x:530,y:620},{x:550,y:700},{x:570,y:780},{x:580,y:850}],startWidth:40,endWidth:14}
  ]}
 ]}});
 assert.equal(good.shouldRevise,false);
 assert.ok(good.score>=85);
});
