/* NAVI animal renderer.
 * The animal silhouettes, profile anatomy, facial details, tails and gait are
 * ported directly from the three-part Animal Studio Canvas reference supplied
 * by the user. Coordinates are local to the actor's ground anchor.
 * Canvas 2D only: no SVG, external images, or generated assets.
 */
(function(root){
  'use strict';

  function rRect(c,x,y,w,h,r){
    const radius=Math.max(0,Math.min(r||0,Math.abs(w)/2,Math.abs(h)/2));
    c.beginPath();
    if(typeof c.roundRect==='function') c.roundRect(x,y,w,h,radius);
    else{
      c.moveTo(x+radius,y);
      c.arcTo(x+w,y,x+w,y+h,radius);
      c.arcTo(x+w,y+h,x,y+h,radius);
      c.arcTo(x,y+h,x,y,radius);
      c.arcTo(x,y,x+w,y,radius);
      c.closePath();
    }
  }

  function drawTail(ctx,a,x,y,dir,s,t){
    const wag=Math.sin(t*(a.mood==='happy'||a.mood==='playful'?11:5)+(a.phase||0))*9*s;
    const backX=x-dir*28*s,tipX=x-dir*56*s,tipY=y-14*s+wag;
    ctx.save();ctx.lineCap='round';
    if(a.species==='fox'||a.species==='wolf'){
      ctx.strokeStyle=a.bodyColor;ctx.lineWidth=15*s;ctx.beginPath();
      ctx.moveTo(x,y);ctx.quadraticCurveTo(backX,y-18*s+wag*.5,tipX,tipY);ctx.stroke();
      if(a.species==='fox'){
        ctx.strokeStyle=a.accentColor;ctx.lineWidth=13*s;ctx.beginPath();
        ctx.moveTo(x-dir*42*s,y-10*s+wag*.8);ctx.lineTo(tipX,tipY);ctx.stroke();
      }
    }else if(a.species==='lion'){
      ctx.strokeStyle=a.bodyColor;ctx.lineWidth=5*s;ctx.beginPath();
      ctx.moveTo(x,y);ctx.quadraticCurveTo(backX,y+6*s,tipX,y-8*s+wag*.6);ctx.stroke();
      ctx.fillStyle=a.accentColor;ctx.beginPath();
      ctx.arc(tipX,y-8*s+wag*.6,8*s,0,Math.PI*2);ctx.fill();
    }else if(a.species==='cat'){
      ctx.strokeStyle=a.bodyColor;ctx.lineWidth=7*s;ctx.beginPath();
      ctx.moveTo(x,y-2*s);ctx.bezierCurveTo(backX,y-30*s+wag,backX-20*s,y-48*s+wag,tipX,y-35*s+wag);ctx.stroke();
    }else if(a.species==='horse'){
      ctx.strokeStyle=a.accentColor;ctx.lineWidth=10*s;ctx.beginPath();
      ctx.moveTo(x,y-2*s);ctx.quadraticCurveTo(backX,y-20*s+wag*.6,tipX+dir*6*s,y+8*s+wag);ctx.stroke();
      ctx.strokeStyle=a.bodyColor;ctx.lineWidth=4*s;ctx.beginPath();ctx.moveTo(tipX+dir*6*s,y+8*s+wag);ctx.lineTo(tipX-dir*3*s,y+18*s+wag);ctx.stroke();
    }else if(a.species==='dog'){
      ctx.strokeStyle=a.bodyColor;ctx.lineWidth=8*s;ctx.beginPath();
      ctx.moveTo(x,y-2*s);ctx.quadraticCurveTo(backX,y-26*s+wag,tipX,y-12*s+wag);ctx.stroke();
    }
    ctx.restore();
  }

  function drawHeadAndProfileDetails(ctx,a,headX,headY,headR,dir,isProfile,s){
    const species=a.species;
    const earBaseY=headY-headR*.55;
    // Species-specific ears: floppy dog, pointed cat/wolf/fox, upright horse.
    if(species==='rabbit'){
      const ears=isProfile?[headX-dir*3*s]:[headX-5*s,headX+5*s];
      ears.forEach((ex,i)=>{const tilt=isProfile?-dir:(i===0?-.12:.12);ctx.save();ctx.translate(ex,earBaseY-8*s);ctx.rotate(tilt);ctx.fillStyle=a.bodyColor;ctx.beginPath();ctx.ellipse(0,-17*s,6*s,22*s,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=a.accentColor;ctx.beginPath();ctx.ellipse(0,-17*s,2.7*s,15*s,0,0,Math.PI*2);ctx.fill();ctx.restore();});
    }else if(species==='sheep'){
      const ears=isProfile?[headX-dir*headR*.72]:[headX-headR*.78,headX+headR*.78];
      ears.forEach(ex=>{ctx.fillStyle=a.bodyColor;ctx.beginPath();ctx.ellipse(ex,earBaseY+5*s,8*s,4*s,0,0,Math.PI*2);ctx.fill();});
    }else if(species==='dog'){
      // Low-set floppy ears, unlike the pointed upright wolf and cat ears.
      const side=isProfile?[-dir]:[-1,1];
      side.forEach(v=>{
        ctx.fillStyle=a.bodyColor;ctx.beginPath();
        ctx.ellipse(headX+v*headR*.88,headY+headR*.12,headR*.34,headR*.62,v*.38,0,Math.PI*2);ctx.fill();
        ctx.fillStyle=a.accentColor;ctx.beginPath();
        ctx.ellipse(headX+v*headR*.88,headY+headR*.20,headR*.16,headR*.40,v*.38,0,Math.PI*2);ctx.fill();
      });
    }else if(species==='bear'){
      const ears=isProfile?[headX-dir*headR*.62]:[headX-headR*.68,headX+headR*.68];
      ears.forEach(ex=>{ctx.fillStyle=a.bodyColor;ctx.beginPath();ctx.arc(ex,earBaseY,headR*.30,0,Math.PI*2);ctx.fill();ctx.fillStyle=a.accentColor;ctx.beginPath();ctx.arc(ex,earBaseY,headR*.16,0,Math.PI*2);ctx.fill();});
    }else if(species==='horse'){
      const ears=isProfile?[headX-dir*5*s]:[headX-8*s,headX+8*s];
      ears.forEach((ex,i)=>{
        const v=isProfile?-dir:(i===0?-1:1);
        ctx.fillStyle=a.bodyColor;ctx.beginPath();
        ctx.moveTo(ex-5*s,earBaseY);ctx.quadraticCurveTo(ex+v*2*s,headY-headR-22*s,ex+v*7*s,headY-headR-27*s);
        ctx.quadraticCurveTo(ex+v*10*s,headY-headR-7*s,ex+5*s,earBaseY);ctx.closePath();ctx.fill();
        ctx.fillStyle=a.accentColor;ctx.beginPath();
        ctx.moveTo(ex-2*s,earBaseY-2*s);ctx.lineTo(ex+v*6*s,headY-headR-21*s);ctx.lineTo(ex+3*s,earBaseY-2*s);ctx.closePath();ctx.fill();
      });
    }else if(species==='cat'||species==='wolf'||species==='fox'){
      const ears=isProfile?[headX-dir*6*s]:[headX-10*s,headX+10*s];
      ears.forEach((ex,i)=>{
        const v=isProfile?-dir:(i===0?-1:1);
        const h=(species==='cat'?22:species==='wolf'?19:17)*s;
        ctx.fillStyle=a.bodyColor;ctx.beginPath();
        ctx.moveTo(ex-7*s,earBaseY+2*s);ctx.lineTo(ex+v*3*s,earBaseY-h);ctx.lineTo(ex+8*s,earBaseY+2*s);ctx.closePath();ctx.fill();
        ctx.fillStyle=a.accentColor;ctx.beginPath();
        ctx.moveTo(ex-3*s,earBaseY);ctx.lineTo(ex+v*3*s,earBaseY-h*.62);ctx.lineTo(ex+4*s,earBaseY);ctx.closePath();ctx.fill();
      });
    }else{
      const ears=isProfile?[headX-dir*5*s]:[headX-10*s,headX+10*s];
      ears.forEach((ex,i)=>{
        ctx.fillStyle=a.bodyColor;ctx.beginPath();ctx.ellipse(ex,earBaseY,6*s,8*s,0,0,Math.PI*2);ctx.fill();
      });
    }

    // Mane and neck ruff distinguish the lion and wolf silhouettes.
    if(species==='lion'||species==='wolf'){
      ctx.fillStyle=species==='lion'?a.accentColor:a.bodyColor;
      ctx.beginPath();
      ctx.ellipse(headX-(isProfile?dir*3*s:0),headY,headR*(species==='lion'?1.48:1.28),headR*(species==='lion'?1.42:1.2),0,0,Math.PI*2);
      ctx.fill();
    }

    ctx.fillStyle=a.bodyColor;ctx.beginPath();
    if(species==='horse')ctx.ellipse(headX,headY,headR*.78,headR*1.22,0,0,Math.PI*2);
    else if(species==='dog')ctx.ellipse(headX,headY,headR*1.12,headR*.94,0,0,Math.PI*2);
    else if(species==='cat')ctx.ellipse(headX,headY,headR*.92,headR*1.02,0,0,Math.PI*2);
    else ctx.ellipse(headX,headY,headR,headR,0,0,Math.PI*2);
    ctx.fill();

    // Muzzle is visible in both profile and front views.
    if(['fox','wolf','lion','bear','dog','horse','cat','sheep'].includes(species)){
      const len=(species==='horse'?27:species==='wolf'?23:species==='fox'?21:species==='dog'?18:species==='cat'?13:species==='sheep'?11:15)*s;
      const mh=(species==='horse'?13:species==='dog'?15:species==='bear'?14:species==='sheep'?9:10)*s;
      const muzzleY=headY+(species==='horse'?headR*.25:headR*.12);
      let mx;
      if(isProfile)mx=dir>0?headX+headR*.35:headX-headR*.35-len;
      else mx=headX-len*.5;
      ctx.fillStyle=(species==='fox'||species==='wolf'||species==='cat')?a.accentColor:a.bodyColor;
      ctx.beginPath();
      if(species==='horse'){
        ctx.moveTo(mx+len*.18,muzzleY-mh*.35);ctx.quadraticCurveTo(mx+len*.55,muzzleY-mh*.72,mx+len,muzzleY-mh*.15);
        ctx.lineTo(mx+len,muzzleY+mh*.42);ctx.quadraticCurveTo(mx+len*.48,muzzleY+mh*.72,mx,muzzleY+mh*.25);ctx.closePath();
      }else if(species==='bear'){
        ctx.ellipse(mx+len*.48,muzzleY,len*.58,mh*.78,0,0,Math.PI*2);
      }else if(species==='cat'||species==='wolf'||species==='fox'){
        ctx.moveTo(mx,muzzleY-mh*.35);ctx.quadraticCurveTo(mx+len*.55,muzzleY-mh*.85,mx+len,muzzleY);
        ctx.quadraticCurveTo(mx+len*.55,muzzleY+mh*.5,mx,muzzleY+mh*.25);ctx.closePath();
      }else{
        ctx.ellipse(mx+len*.5,muzzleY,len*.52,mh*.55,0,0,Math.PI*2);
      }
      ctx.fill();
      const noseX=isProfile?(dir>0?mx+len-2*s:mx+2*s):headX;
      ctx.fillStyle='#111827';ctx.beginPath();
      if(species==='horse')ctx.ellipse(noseX,muzzleY+mh*.2,4*s,3*s,0,0,Math.PI*2);
      else ctx.arc(noseX,muzzleY,3.4*s,0,Math.PI*2);
      ctx.fill();
      ctx.strokeStyle='#1f2937';ctx.lineWidth=1.5*s;ctx.beginPath();
      if(isProfile){
        ctx.moveTo(headX+dir*headR*.35,muzzleY+mh*.42);
        ctx.quadraticCurveTo(headX+dir*headR*.7,muzzleY+mh*.62,noseX,muzzleY+mh*.35);
      }else{
        ctx.moveTo(headX,muzzleY+mh*.25);ctx.lineTo(headX,muzzleY+mh*.72);
        ctx.moveTo(headX,muzzleY+mh*.72);ctx.quadraticCurveTo(headX-dir*5*s,muzzleY+mh*.92,headX-dir*8*s,muzzleY+mh*.65);
        ctx.moveTo(headX,muzzleY+mh*.72);ctx.quadraticCurveTo(headX+dir*5*s,muzzleY+mh*.92,headX+dir*8*s,muzzleY+mh*.65);
      }
      ctx.stroke();
      if(species==='cat'){
        ctx.strokeStyle=a.accentColor;ctx.lineWidth=1*s;
        for(const side of [-1,1])for(let k=0;k<2;k++){
          ctx.beginPath();ctx.moveTo(headX+side*8*s,muzzleY+mh*.35+k*3*s);ctx.lineTo(headX+side*25*s,muzzleY+mh*.1+k*7*s);ctx.stroke();
        }
      }
    }

    // Two separate eyes in front view; one visible eye in profile.
    const eyeY=headY-headR*.12;
    const eyeXs=isProfile?[headX+dir*headR*.43]:[headX-headR*.43,headX+headR*.43];
    eyeXs.forEach((eyeX)=>{
      ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(eyeX,eyeY,3.7*s,4.6*s,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#111827';ctx.beginPath();ctx.arc(eyeX+(isProfile?dir:0),eyeY,2.4*s,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(eyeX+(isProfile?dir:0)-.7*s,eyeY-.9*s,0.8*s,0,Math.PI*2);ctx.fill();
    });
  }

  function drawAnimalFigure(ctx,o){
    o=o||{};
    const species=o.species||'dog';
    const s=Math.max(.45,Math.min(2.2,Number(o.scale)||1));
    const facing=o.facing||'right';
    const isProfile=facing==='left'||facing==='right';
    const dir=facing==='left'?-1:1;
    const a={
      species,bodyColor:o.bodyColor||o.fur||'#b7793b',
      accentColor:o.accentColor||'#f5e6cf',
      mood:o.mood||'calm',phase:Number(o.phase)||0
    };
    const t=Number(o.time)||a.phase;
    const step=Math.sin(a.phase)*8.5*s;
    const flap=Math.sin(a.phase*1.4)*14*s;
    const slither=Math.sin(a.phase*1.35)*10*s;
    const baseX=0,baseY=0;

    ctx.save();
    ctx.translate(Number(o.x)||400,Number(o.y)||490);
    ctx.scale(s,s);
    // Scene composition measures the body separately from its much wider
    // translucent ground shadow. The board keeps its original default shadow.
    if(o.showShadow!==false){
      ctx.fillStyle='rgba(15,23,42,.25)';
      ctx.beginPath();ctx.ellipse(baseX,baseY+3,48,9,0,0,Math.PI*2);ctx.fill();
    }

    if(species==='snake'){
      ctx.strokeStyle=a.bodyColor;ctx.lineWidth=18;ctx.lineCap='round';ctx.beginPath();
      ctx.moveTo(-dir*56,-10);
      ctx.quadraticCurveTo(-dir*20,-26+slither*.45,dir*16,-12-slither*.45);
      ctx.quadraticCurveTo(dir*36,-6,dir*52,-22);ctx.stroke();
      const hx=dir*56,hy=-24;
      ctx.fillStyle=a.bodyColor;ctx.beginPath();ctx.ellipse(hx,hy,16,11,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(hx+dir*4,hy-3,3.5,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#0f172a';ctx.beginPath();ctx.arc(hx+dir*5,hy-3,1.8,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#ef4444';ctx.lineWidth=2;ctx.beginPath();
      ctx.moveTo(hx+dir*15,hy+2);ctx.lineTo(hx+dir*26,hy+2+Math.sin(t*16)*3);ctx.stroke();
    }else if(species==='chicken'){
      // Grounded chicken: compact feathered body, folded wing, comb, beak and legs.
      ctx.strokeStyle='#d97706';ctx.lineWidth=4;ctx.lineCap='round';
      for(const lx of [-9,9]){ctx.beginPath();ctx.moveTo(lx,-7);ctx.lineTo(lx+(lx<0?-2:2),-1);ctx.lineTo(lx+(lx<0?-7:7),1);ctx.moveTo(lx+(lx<0?-2:2),-1);ctx.lineTo(lx+(lx<0?4:-4),1);ctx.stroke();}
      ctx.fillStyle=a.bodyColor;ctx.beginPath();ctx.ellipse(0,-27,31,23,-.08,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=a.accentColor;ctx.beginPath();ctx.ellipse(-dir*5,-28,17,12,-.2,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=a.bodyColor;ctx.beginPath();ctx.moveTo(dir*12,-42);ctx.quadraticCurveTo(dir*23,-57,dir*29,-48);ctx.lineTo(dir*22,-32);ctx.closePath();ctx.fill();
      ctx.fillStyle='#dc2626';ctx.beginPath();ctx.arc(dir*23,-56,5,0,Math.PI*2);ctx.arc(dir*29,-53,4,0,Math.PI*2);ctx.arc(dir*17,-52,4,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#f59e0b';ctx.beginPath();ctx.moveTo(dir*34,-43);ctx.lineTo(dir*47,-38);ctx.lineTo(dir*34,-34);ctx.closePath();ctx.fill();
      ctx.fillStyle='#111827';ctx.beginPath();ctx.arc(dir*27,-45,2.5,0,Math.PI*2);if(!isProfile)ctx.arc(-dir*27,-45,2.5,0,Math.PI*2);ctx.fill();
    }else if(species==='eagle'||species==='bird'){
      const hoverY=-(species==='eagle'?54:36)+Math.sin(a.phase)*4;
      // Flying birds keep both legs folded beneath the body. Their feet are
      // anchored to the airborne body, never to the scene's ground coordinate.
      ctx.strokeStyle='#b7791f';ctx.lineWidth=species==='eagle'?3.2:2.5;ctx.lineCap='round';ctx.beginPath();
      for(const side of [-1,1]){
        const legX=side*7,legStartY=hoverY+10,ankleY=hoverY+22;
        ctx.moveTo(legX,legStartY);
        ctx.quadraticCurveTo(legX+side*2,hoverY+17,legX+side*1.5,ankleY);
        ctx.moveTo(legX+side*1.5,ankleY);
        if(species==='eagle'){
          ctx.quadraticCurveTo(legX+side*7,ankleY-1,legX+side*9,ankleY-5);
          ctx.moveTo(legX+side*1.5,ankleY);
          ctx.quadraticCurveTo(legX+side*4,ankleY+3,legX+side*7,ankleY+1);
        }else{
          ctx.quadraticCurveTo(legX+side*5,ankleY-1,legX+side*6,ankleY-3);
        }
      }
      ctx.stroke();
      ctx.fillStyle=a.bodyColor;ctx.beginPath();ctx.ellipse(0,hoverY,24,16,0,0,Math.PI*2);ctx.fill();
      const hx=dir*22,hy=hoverY-12;
      ctx.fillStyle=species==='eagle'?'#fff':a.bodyColor;ctx.beginPath();ctx.arc(hx,hy,12,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#eab308';ctx.beginPath();
      ctx.moveTo(hx+dir*10,hy-3);ctx.lineTo(hx+dir*23,hy+3);ctx.lineTo(hx+dir*10,hy+6);ctx.closePath();ctx.fill();
      ctx.fillStyle='#0f172a';ctx.beginPath();ctx.arc(hx+dir*3,hy-2,2.5,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=a.accentColor;ctx.beginPath();
      ctx.moveTo(-4,hoverY-4);
      ctx.quadraticCurveTo(-dir*16,hoverY-26-flap,-dir*28,hoverY-8-flap*.6);
      ctx.closePath();ctx.fill();
    }else if(species==='turtle'){
      ctx.strokeStyle=a.bodyColor;ctx.lineWidth=9;ctx.lineCap='round';ctx.beginPath();
      ctx.moveTo(-18,-10);ctx.lineTo(-20+step*.45,0);
      ctx.moveTo(18,-10);ctx.lineTo(20-step*.45,0);ctx.stroke();
      const hx=dir*34,hy=-15;
      ctx.fillStyle=a.bodyColor;ctx.beginPath();ctx.arc(hx,hy,10,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#0f172a';ctx.beginPath();ctx.arc(hx+dir*4,hy-2,2.2,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=a.accentColor;ctx.strokeStyle='#14532d';ctx.lineWidth=2.5;
      ctx.beginPath();ctx.arc(0,-12,28,Math.PI,Math.PI*2);ctx.closePath();ctx.fill();ctx.stroke();
    }else{
      const bodyW=species==='horse'?78:species==='wolf'?67:species==='dog'?62:species==='cat'?48:species==='bear'?68:species==='lion'?68:species==='rabbit'?43:species==='sheep'?64:54;
      const bodyH=species==='horse'?31:species==='wolf'?31:species==='dog'?39:species==='cat'?25:species==='bear'?46:species==='lion'?39:species==='rabbit'?27:species==='sheep'?43:34;
      const bodyY=-24-bodyH/2+Math.abs(Math.sin(a.phase))*2.5;
      drawTail(ctx,a,-dir*(bodyW/2-2),bodyY,dir,1,t);

      // Distinct silhouettes: horse has a raised neck, cat a slim arched back,
      // dog a deep chest, and wolf a lean torso with a visible shoulder ruff.
      if(species==='horse'){
        ctx.fillStyle=a.bodyColor;ctx.beginPath();
        ctx.moveTo(dir*bodyW*.22,bodyY-bodyH*.25);ctx.quadraticCurveTo(dir*bodyW*.42,bodyY-43,dir*bodyW*.52,bodyY-55);
        ctx.lineTo(dir*bodyW*.7,bodyY-50);ctx.lineTo(dir*bodyW*.53,bodyY+2);ctx.closePath();ctx.fill();
        ctx.strokeStyle=a.accentColor;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(dir*bodyW*.42,bodyY-48);ctx.quadraticCurveTo(dir*bodyW*.28,bodyY-24,dir*bodyW*.2,bodyY-7);ctx.stroke();
      }else if(species==='cat'){
        ctx.strokeStyle=a.bodyColor;ctx.lineWidth=bodyH*.72;ctx.lineCap='round';ctx.beginPath();
        ctx.moveTo(-bodyW*.45,bodyY+3);ctx.quadraticCurveTo(0,bodyY-bodyH*.8,bodyW*.45,bodyY+1);ctx.stroke();
      }else if(species==='dog'){
        ctx.fillStyle=a.bodyColor;ctx.beginPath();ctx.ellipse(0,bodyY,bodyW*.49,bodyH*.62,0,0,Math.PI*2);ctx.fill();
        ctx.fillStyle=a.accentColor;ctx.beginPath();ctx.ellipse(0,bodyY+bodyH*.35,bodyW*.22,bodyH*.18,0,0,Math.PI*2);ctx.fill();
      }else if(species==='rabbit'){
        ctx.fillStyle=a.bodyColor;ctx.beginPath();ctx.ellipse(-dir*bodyW*.08,bodyY,bodyW*.52,bodyH*.58,0,0,Math.PI*2);ctx.fill();
        ctx.fillStyle=a.accentColor;ctx.beginPath();ctx.ellipse(-dir*bodyW*.42,bodyY+bodyH*.38,bodyW*.23,bodyH*.23,0,0,Math.PI*2);ctx.fill();
      }else if(species==='sheep'){
        ctx.fillStyle=a.bodyColor;ctx.beginPath();ctx.ellipse(0,bodyY,bodyW*.55,bodyH*.58,0,0,Math.PI*2);ctx.fill();
        for(let i=0;i<9;i++){const ang=Math.PI*2*i/9;ctx.beginPath();ctx.arc(Math.cos(ang)*bodyW*.43,bodyY+Math.sin(ang)*bodyH*.40,10,0,Math.PI*2);ctx.fill();}
        ctx.fillStyle=a.accentColor;ctx.beginPath();ctx.ellipse(dir*bodyW*.43,bodyY-bodyH*.22,bodyW*.18,bodyH*.34,dir*.15,0,Math.PI*2);ctx.fill();
      }else if(species==='wolf'){
        // Lean, deep-chested runner with a raised shoulder and angular haunch.
        ctx.fillStyle=a.bodyColor;ctx.beginPath();
        ctx.moveTo(-bodyW*.52,bodyY+2);ctx.quadraticCurveTo(-bodyW*.48,bodyY-bodyH*.55,-bodyW*.12,bodyY-bodyH*.48);
        ctx.lineTo(bodyW*.22,bodyY-bodyH*.78);ctx.lineTo(bodyW*.48,bodyY-bodyH*.38);
        ctx.quadraticCurveTo(bodyW*.58,bodyY+bodyH*.12,bodyW*.28,bodyY+bodyH*.48);
        ctx.lineTo(-bodyW*.30,bodyY+bodyH*.38);ctx.closePath();ctx.fill();
        ctx.fillStyle=a.accentColor;ctx.beginPath();ctx.ellipse(dir*bodyW*.27,bodyY+bodyH*.10,bodyW*.16,bodyH*.36,0,0,Math.PI*2);ctx.fill();
      }else if(species==='bear'){
        // Bear: barrel-shaped torso, high shoulder hump and short heavy limbs.
        ctx.fillStyle=a.bodyColor;ctx.beginPath();ctx.ellipse(0,bodyY,bodyW*.56,bodyH*.58,0,0,Math.PI*2);ctx.fill();
        ctx.beginPath();ctx.ellipse(-dir*bodyW*.18,bodyY-bodyH*.30,bodyW*.34,bodyH*.36,0,0,Math.PI*2);ctx.fill();
        ctx.fillStyle=a.accentColor;ctx.beginPath();ctx.ellipse(dir*bodyW*.42,bodyY+bodyH*.12,bodyW*.16,bodyH*.20,0,0,Math.PI*2);ctx.fill();
      }
      ctx.strokeStyle=a.bodyColor;ctx.lineCap='round';
      const legBaseY=-2;
      const legXs=species==='horse'?[-.34,-.2,.22,.36]:[-.34,-.17,.16,.34];
      const legWidth=species==='horse'?6:species==='cat'?4:species==='dog'?11:species==='wolf'?6:species==='bear'?14:species==='rabbit'?8:species==='sheep'?5:8;
      ctx.lineWidth=legWidth;
      legXs.forEach((offsetRatio,idx)=>{
        const lx=bodyW*offsetRatio;
        const swing=(idx%2===0?1:-1)*step*(species==='horse'?1.25:1);
        const kneeY=species==='horse'?-19:species==='cat'?-15:species==='bear'?-7:species==='wolf'?-13:species==='rabbit'?-8:species==='sheep'?-12:-10;
        ctx.beginPath();ctx.moveTo(lx,bodyY+bodyH*.25);
        ctx.lineTo(lx+swing*.55,kneeY);ctx.lineTo(lx+swing,legBaseY);ctx.stroke();
        ctx.fillStyle=species==='horse'?'#292524':a.bodyColor;
        ctx.beginPath();ctx.ellipse(lx+swing,legBaseY,species==='horse'?6:species==='cat'?5:7,3,0,0,Math.PI*2);ctx.fill();
      });
      ctx.fillStyle=a.bodyColor;
      if(species==='horse')ctx.ellipse(0,bodyY,bodyW*.48,bodyH*.48,0,0,Math.PI*2);
      else if(species==='cat')ctx.ellipse(0,bodyY,bodyW*.5,bodyH*.48,0,0,Math.PI*2);
      else if(species==='wolf')ctx.ellipse(0,bodyY,bodyW*.52,bodyH*.5,0,0,Math.PI*2);
      else if(!['dog','rabbit','sheep'].includes(species))rRect(ctx,-bodyW/2,bodyY-bodyH/2,bodyW,bodyH,16);
      if(!['dog','rabbit','sheep'].includes(species))ctx.fill();
      const headX=isProfile?dir*(bodyW*(species==='horse'?.45:.45)):0;
      const headY=bodyY-(species==='horse'?bodyH*.7:species==='sheep'?bodyH*.50:bodyH*.42);
      const headR=species==='horse'?17:species==='cat'?16:species==='wolf'?19:species==='dog'?18:species==='rabbit'?15:species==='sheep'?16:19;
      drawHeadAndProfileDetails(ctx,a,headX,headY,headR,dir,isProfile,1);
    }

    ctx.restore();
  }

  // The sandbox worker evaluates this self-contained bundle; serializing only the
  // outer function would lose its lexical helpers (drawTail / head details / rRect).
  root.NavaAnimalFigureRenderer=drawAnimalFigure;
  root.NavaAnimalFigureRendererBundle=[rRect.toString(),drawTail.toString(),drawHeadAndProfileDetails.toString(),drawAnimalFigure.toString(),'return drawAnimalFigure;'].join('\n\n');
})(window);
