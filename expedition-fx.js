/* Visual-only effects; never change the board or wait on animation callbacks. */
(() => {
  'use strict';
  const colors=['#ff6577','#ffc55f','#c9ff6a','#d8a1ff','#fff0ab'];
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease=t=>1-(1-t)**3;
  let frame=0;
  const bursts=[], falling=new WeakMap();
  function blast(canvas,board,effect,old) {
    const box=canvas.getBoundingClientRect(), ctx=canvas.getContext('2d');
    if(!ctx||!box.width)return;
    const calm=reduced(), dpr=Math.min(devicePixelRatio||1,2);
    const width=Math.round(box.width*dpr),height=Math.round(box.height*dpr);
    const points=Array.from(board.children,tile=>{
      const b=tile.getBoundingClientRect();
      return {x:b.left-box.left+b.width/2,y:b.top-box.top+b.height/2,w:b.width};
    });
    if(canvas.width!==width||canvas.height!==height) {
      canvas.width=width;canvas.height=height;bursts.length=0;
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const from=points[effect.from], to=points[effect.land];
    const waves=effect.waves.slice(0,6).map((hit,i)=>{
      const p=points[hit.center];
      return {p,delay:calm?0:(effect.from!==effect.land?115:0)+i*45,range:p.w*(hit.radius===2?2.95:1.9),color:hit.merge?'#ffe085':i%2?'#ff94dc':'#fff4a6'};
    });
    const sparks=[];
    if(!calm)for(const i of [...effect.popped,...effect.thaw].slice(0,40)) {
      const p=points[i];
      for(let n=0;n<(waves.length?3:2);n++) {
        const angle=Math.random()*Math.PI*2, speed=8+Math.random()*(waves.length?41:22);
        sparks.push({p,dx:Math.cos(angle)*speed,dy:Math.sin(angle)*speed-8,
          size:1.8+Math.random()*2.7,color:effect.thaw.includes(i)?'#a3f7ff':colors[old[i].kind]});
      }
    }
    const at=performance.now(), life=calm?130:Math.max(440,400+(waves.at(-1)?.delay||0));
    bursts.push({at,life,from,to,waves,sparks,calm});
    if(bursts.length>4)bursts.shift();
    if(!frame)frame=requestAnimationFrame(draw);
    return life;
    function draw(now){
      ctx.clearRect(0,0,canvas.width/dpr,canvas.height/dpr);
      ctx.lineCap='round';
      for(let i=bursts.length-1;i>=0;i--){
        const b=bursts[i], age=now-b.at;
        if(age>=b.life){bursts.splice(i,1);continue;}
        if(!b.calm&&b.waves.length&&b.from!==b.to&&age<130) {
          const q=ease(Math.min(1,age/130));
          const x=b.from.x+(b.to.x-b.from.x)*q;
          const y=b.from.y+(b.to.y-b.from.y)*q-Math.sin(q*Math.PI)*32;
          ctx.globalAlpha=.9;ctx.strokeStyle='#ffaa55';ctx.lineWidth=3;
          ctx.beginPath();ctx.moveTo(b.from.x,b.from.y);ctx.quadraticCurveTo((b.from.x+x)/2,(b.from.y+y)/2-18,x,y);ctx.stroke();
          ctx.fillStyle='#fff8b2';ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fill();
        }
        for(const w of b.waves){
          const t=(age-w.delay)/(b.calm?130:360);
          if(t<0||t>=1)continue;
          const r=w.range*(b.calm ? .37 :Math.max(.12,ease(t)));
          ctx.globalAlpha=(1-t)*(b.calm ? .35 : .92);ctx.strokeStyle=w.color;ctx.lineWidth=Math.max(1,5*(1-t));
          ctx.beginPath();ctx.arc(w.p.x,w.p.y,r,0,Math.PI*2);ctx.stroke();
          if(t<.28) {
            const gradient=ctx.createRadialGradient(w.p.x,w.p.y,0,w.p.x,w.p.y,r*.82);
            gradient.addColorStop(0,'#fffadd');gradient.addColorStop(.4,w.color);gradient.addColorStop(1,'#fff1a600');
            ctx.globalAlpha=(1-t/.28)*.68;ctx.fillStyle=gradient;
            ctx.beginPath();ctx.arc(w.p.x,w.p.y,r,0,Math.PI*2);ctx.fill();
          }
        }
        const t=(age-(b.waves[0]?.delay||0))/390;
        if(t>=0&&t<1) for(const p of b.sparks) {
          ctx.globalAlpha=(1-t)*.94;ctx.fillStyle=p.color;
          const x=p.p.x+p.dx*ease(t),y=p.p.y+p.dy*ease(t)+t*t*21;
          ctx.beginPath();ctx.arc(x,y,p.size*(1-t*.55),0,Math.PI*2);ctx.fill();
        }
      }
      ctx.globalAlpha=1;
      frame=bursts.length?requestAnimationFrame(draw):0;
    }
  }
  function fall(board,old,current,cols){
    if(reduced())return;
    const oldSpot=new Map(old.map((tile,i)=>[tile,i]));
    const pitch=board.children[cols]?.offsetTop-board.children[0]?.offsetTop;
    if(!pitch||pitch<=0)return;
    current.forEach((tile,i)=>{
      const prior=oldSpot.get(tile);
      const distance=prior==null ? Math.min(2,Math.floor(i/cols)+1)*pitch*.65 : (i-prior)/cols*pitch;
      if(distance<=0)return;
      const art=board.children[i].firstElementChild;
      falling.get(art)?.cancel();
      falling.set(art,art.animate([{transform:`translateY(-${distance}px) scale(.8)`,opacity:.45},
        {transform:'translateY(2px) scale(1.08)',opacity:1,offset:.82},
        {transform:'translateY(0) scale(1)',opacity:1}],
        {duration:185+Math.min(85,distance),easing:'cubic-bezier(.22,.64,.4,1)'}));
    });
  }
  globalThis.ExpeditionFX={blast,fall,reduced};
})();
