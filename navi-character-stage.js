/* Multi-actor layer for the Character/Whiteboard Studio.
 * Keeps actors independent from speech and from the legacy single-character controls.
 * Canvas 2D only; uses the shared deterministic NAVI renderers.
 */
(function(root){
 'use strict';
 function create(canvas){
  const ctx=canvas.getContext('2d');
  const actors=[];
  let nextId=1;
  const presets={
   human:{kind:'human',label:'شخصیت انسانی',x:520,y:535,scale:.62,pose:'stand',facing:'right',shirt:'#287b72',hair:'#302a28',skin:'#bd8061',character:{body:'average',stature:'average',age:'adult',hairStyle:'short',clothing:'casual'}},
   woman:{kind:'human',label:'شخصیت زن',x:350,y:535,scale:.62,pose:'stand',facing:'right',shirt:'#9b6bb3',hair:'#302a28',skin:'#bd8061',character:{body:'average',stature:'average',age:'adult',hairStyle:'long',clothing:'casual'}},
   older:{kind:'human',label:'شخصیت سالمند',x:350,y:535,scale:.62,pose:'stand',facing:'right',shirt:'#64748b',hair:'#a1a1aa',skin:'#bd8061',character:{body:'average',stature:'average',age:'older',hairStyle:'short',facialHair:'beard',clothing:'casual'}},
   dog:{kind:'animal',species:'wolf',label:'سگ',x:680,y:520,scale:.62,pose:'stand',facing:'left',fur:'#b87932'},
   cat:{kind:'animal',species:'cat',label:'گربه',x:680,y:520,scale:.62,pose:'stand',facing:'left',fur:'#bd985f'},
   bird:{kind:'animal',species:'bird',label:'پرنده',x:680,y:400,scale:.48,pose:'stand',facing:'left',fur:'#4f91b8'}
  };
  function add(type){
   const preset=presets[type];if(!preset)throw new Error('نوع کاراکتر پشتیبانی نمی‌شود.');
   const actor={...preset,id:nextId++,character:{...(preset.character||{})},phase:Math.random()*Math.PI*2,travel:0,actionStarted:performance.now()/1000};
   actors.push(actor);return actor.id;
  }
  function remove(id){const i=actors.findIndex(a=>a.id===Number(id));if(i>=0)actors.splice(i,1);}
  function update(id,patch){
   const a=actors.find(x=>x.id===Number(id));if(!a)return false;
   if(patch.action){a.pose=patch.action;a.actionStarted=performance.now()/1000;}
   for(const k of ['x','y','scale','facing','shirt','hair','fur'])if(patch[k]!==undefined)a[k]=patch[k];
   if(patch.character)a.character={...a.character,...patch.character};
   return true;
  }
  function draw(t,dt){
   for(const a of actors){
    const moving=a.pose==='walk'||a.pose==='run';
    const rate=a.pose==='run'?8.5:4.2;
    const phase=t*rate+a.phase;
    const bob=moving?Math.abs(Math.sin(phase))*4:0;
    const x=a.x+(moving?Math.sin(t*(a.pose==='run'?1.5:.85)+a.phase)*(a.pose==='run'?42:28):0);
    const y=a.y-bob-(a.pose==='jump'?Math.abs(Math.sin((t-a.actionStarted)*5))*28:0);
    ctx.save();
    if(a.kind==='human'){
     const options={x,y,scale:a.scale,pose:a.pose==='jump'?'run':a.pose==='wave'?'wave':a.pose, facing:a.facing,shirt:a.shirt,shirtLight:a.shirt,hair:a.hair,skin:a.skin||'#bd8061',character:a.character,outline:'#30343b'};
     if(typeof root.NavaHumanCharacterRenderer==='function'&&typeof root.NavaHumanFigureRenderer==='function'){
      root.NavaHumanCharacterRenderer(ctx,options,root.NavaHumanFigureRenderer);
     }
    }else if(typeof root.NavaAnimalFigureRenderer==='function'){
     root.NavaAnimalFigureRenderer(ctx,{x,y,scale:a.scale,pose:a.pose==='jump'?'leap':a.pose,facing:a.facing,species:a.species,fur:a.fur});
    }
    ctx.restore();
   }
  }
  function list(){return actors.map(a=>({id:a.id,label:a.label,kind:a.kind,pose:a.pose}));}
  return Object.freeze({add,remove,update,draw,list});
 }
 root.NavaCharacterStage=Object.freeze({create});
})(window);
