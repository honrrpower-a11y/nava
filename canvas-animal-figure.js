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
    }else if(a.species==='horse'||a.species==='cat'||a.species==='dog'){
      ctx.strokeStyle=a.species==='horse'?a.accentColor:a.bodyColor;
      ctx.lineWidth=(a.species==='horse'?9:6)*s;ctx.beginPath();
      ctx.moveTo(x,y-2*s);
      ctx.quadraticCurveTo(backX,y-20*s+wag*.6,tipX+dir*6*s,y+8*s+wag);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHeadAndProfileDetails(ctx,a,headX,headY,headR,dir,isProfile,s){
    const earBackShift=isProfile?-dir*7*s:0;
    if(a.species==='rabbit'){
      [headX-8*s+earBackShift,headX+4*s+earBackShift].forEach((ex,idx)=>{
        const tilt=isProfile?-dir*(.15+idx*.12):(idx===0?-.15:.15);
        ctx.save();ctx.translate(ex,headY-headR*.8);ctx.rotate(tilt);
        ctx.fillStyle=a.bodyColor;rRect(ctx,-4*s,-24*s,8*s,26*s,4*s);ctx.fill();
        ctx.fillStyle=a.accentColor;rRect(ctx,-2*s,-19*s,4*s,17*s,2*s);ctx.fill();
        ctx.restore();
      });
    }else{
      const earH=(a.species==='fox'||a.species==='wolf'?15:11)*s;
      const earW=(a.species==='fox'||a.species==='wolf'?11:9)*s;
      const positions=isProfile?[headX+earBackShift]:[headX-11*s,headX+11*s];
      positions.forEach((ex,i)=>{
        const sign=isProfile?-dir:(i===0?-1:1);
        ctx.fillStyle=a.bodyColor;ctx.beginPath();
        ctx.moveTo(ex-earW*.5,headY-headR*.65);
        ctx.lineTo(ex+sign*4*s,headY-headR-earH);
        ctx.lineTo(ex+earW*.5,headY-headR*.65);ctx.closePath();ctx.fill();
        ctx.fillStyle=a.accentColor;ctx.beginPath();
        ctx.moveTo(ex-earW*.25,headY-headR*.72);
        ctx.lineTo(ex+sign*3*s,headY-headR-earH*.65);
        ctx.lineTo(ex+earW*.25,headY-headR*.72);ctx.closePath();ctx.fill();
      });
    }

    if(a.species==='lion'){
      ctx.fillStyle=a.accentColor;ctx.beginPath();
      ctx.arc(headX-(isProfile?dir*4*s:0),headY,headR*1.35,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle=a.bodyColor;ctx.beginPath();ctx.arc(headX,headY,headR,0,Math.PI*2);ctx.fill();

    if(isProfile&&['fox','wolf','lion','bear','dog','horse','cat'].includes(a.species)){
      const snoutLen=(a.species==='horse'?22:a.species==='fox'||a.species==='wolf'?18:14)*s;
      const snoutH=(a.species==='bear'||a.species==='lion'?13:10)*s;
      const snoutX=dir>0?headX+headR*.35:headX-headR*.35-snoutLen;
      const snoutY=headY-s;
      ctx.fillStyle=a.species==='fox'?a.accentColor:a.bodyColor;
      rRect(ctx,snoutX,snoutY,snoutLen,snoutH,6*s);ctx.fill();
      const noseX=dir>0?snoutX+snoutLen-2*s:snoutX+2*s;
      ctx.fillStyle='#0f172a';ctx.beginPath();ctx.arc(noseX,snoutY+3.5*s,3.3*s,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#1e293b';ctx.lineWidth=2*s;ctx.beginPath();
      const mouthStartX=dir>0?headX+headR*.45:headX-headR*.45;
      const mouthEndX=dir>0?snoutX+snoutLen*.72:snoutX+snoutLen*.28;
      const mouthY=snoutY+snoutH-1.5*s;
      const moodLift=a.mood==='happy'||a.mood==='playful'?-2.5*s:a.mood==='alert'?1.5*s:0;
      ctx.moveTo(mouthStartX,mouthY);
      ctx.quadraticCurveTo((mouthStartX+mouthEndX)/2,mouthY+moodLift,mouthEndX,mouthY);
      ctx.stroke();
    }

    const eyeX=isProfile?headX+dir*(headR*.36):headX;
    const eyeY=headY-3*s;
    ctx.fillStyle='#0f172a';ctx.beginPath();
    ctx.arc(eyeX,eyeY,(a.mood==='curious'?3.7:3)*s,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff';ctx.beginPath();
    ctx.arc(eyeX+dir*s,eyeY-s,1.1*s,0,Math.PI*2);ctx.fill();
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
    ctx.scale(s,1);
    ctx.fillStyle='rgba(15,23,42,.25)';
    ctx.beginPath();ctx.ellipse(baseX,baseY+3,48,9,0,0,Math.PI*2);ctx.fill();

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
    }else if(species==='eagle'||species==='bird'){
      const hoverY=-(species==='eagle'?54:36)+Math.sin(a.phase)*4;
      ctx.strokeStyle='#f59e0b';ctx.lineWidth=3.5;ctx.beginPath();
      ctx.moveTo(-6,hoverY+12);ctx.lineTo(-8,0);ctx.moveTo(6,hoverY+12);ctx.lineTo(8,0);ctx.stroke();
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
      const bodyW=(species==='bear'||species==='lion'||species==='horse'?68:54);
      const bodyH=species==='bear'?42:34;
      const bodyY=-24-bodyH/2+Math.abs(Math.sin(a.phase))*2.5;
      drawTail(ctx,a,-dir*(bodyW/2-2),bodyY,dir,1,t);

      ctx.strokeStyle=a.bodyColor;ctx.lineWidth=(species==='bear'?12:8);ctx.lineCap='round';
      const legBaseY=-2;
      [-.32,-.12,.14,.34].forEach((offsetRatio,idx)=>{
        const lx=bodyW*offsetRatio;
        const swing=(idx%2===0?1:-1)*step;
        ctx.beginPath();ctx.moveTo(lx,bodyY+bodyH*.35);
        ctx.lineTo(lx+swing,legBaseY);ctx.stroke();
      });
      ctx.fillStyle=a.bodyColor;
      rRect(ctx,-bodyW/2,bodyY-bodyH/2,bodyW,bodyH,16);ctx.fill();
      const headX=isProfile?dir*(bodyW*.45):0;
      const headY=bodyY-bodyH*.42;
      const headR=19;
      drawHeadAndProfileDetails(ctx,a,headX,headY,headR,dir,isProfile,1);
    }

    ctx.restore();
  }

  root.NavaAnimalFigureRenderer=drawAnimalFigure;
})(window);
