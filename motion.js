(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const rail = document.querySelector('.rail');
  const controls = document.querySelector('.controls');
  if (rail && controls) {
    controls.hidden = false;
    const buttons = [...controls.querySelectorAll('button')];
    const update = () => {
      buttons[0].disabled = rail.scrollLeft <= 2;
      buttons[1].disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 3;
    };
    for (const button of buttons) button.addEventListener('click', () => {
      const cards = [...rail.querySelectorAll('article')];
      const stops = cards.map(card => card.offsetLeft - cards[0].offsetLeft);
      const current = stops.reduce((best, n, i) => Math.abs(n-rail.scrollLeft) < Math.abs(stops[best]-rail.scrollLeft) ? i : best, 0);
      const next = Math.max(0, Math.min(stops.length-1, current + Number(button.dataset.dir)));
      rail.scrollTo({left: stops[next], behavior: reduced.matches ? 'instant' : 'smooth'});
    });
    rail.addEventListener('scroll', update, {passive:true});
    addEventListener('resize', update, {passive:true});
    update();
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(items => {
      for (const item of items) if (item.isIntersecting) {
        item.target.classList.add('go'); observer.unobserve(item.target);
      }
    }, {threshold:.17});
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
  }
  const canvas = document.querySelector('#field');
  const stage = canvas?.parentElement;
  const scene = stage?.parentElement;
  const ctx = canvas?.getContext('2d');
  const depth = document.querySelector('.depth');
  if (!ctx || !scene) return;
  let width=1,height=1,dpr=1,frame=0,active=true,pointerX=0,pointerY=0,last=0;
  let seed=137;
  const random=() => ((seed=16807*seed%2147483647)/2147483647);
  const stars=Array.from({length:145},()=>[random(),random(),random(),random()]);
  const marks=[];
  for(let i=0;i<78;i++){
    const u=random()*2.9-1.45, v=(random()-.5)*.49;
    const sign=i%2?1:-1;
    marks.push([u+v,sign*(u-v),random()*.29+.08,random()]);
  }
  const outline=[[-1.42,-1.23],[-.96,-1.41],[0,-.50],[.96,-1.41],[1.42,-1.23],[.40,0],[1.42,1.23],[.96,1.41],[0,.50],[-.96,1.41],[-1.42,1.23],[-.40,0]];
  const TAU=Math.PI*2;
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  function resize(){
    width=Math.max(1,stage.clientWidth);height=Math.max(1,stage.clientHeight);
    dpr=Math.min(devicePixelRatio||1,1.8);
    canvas.width=Math.ceil(width*dpr);canvas.height=Math.ceil(height*dpr);
    paint(performance.now());
  }
  function paint(time){
    const t=reduced.matches?0:time/1000;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    const cx=width*.51, cy=height*.50, m=Math.min(width,height);
    const yRot=.42 + Math.sin(t*.42)*.24 + pointerX*.23;
    const xRot=-.28 + Math.sin(t*.38)*.17 - pointerY*.19;
    const rRot=-.15 + Math.sin(t*.37)*.12;
    const F=m*.256;
    function project(x,y,z){
      const a=x*Math.cos(yRot)+z*Math.sin(yRot);
      const b=-x*Math.sin(yRot)+z*Math.cos(yRot);
      const c=y*Math.cos(xRot)-b*Math.sin(xRot);
      const d=y*Math.sin(xRot)+b*Math.cos(xRot);
      const s=F/(1-d*.145);
      return [cx+(a*Math.cos(rRot)-c*Math.sin(rRot))*s,cy+(a*Math.sin(rRot)+c*Math.cos(rRot))*s];
    }
    function shape(points, close=false){
      ctx.beginPath();
      for(let i=0;i<points.length;i++){const [x,y]=points[i];if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}
      if(close)ctx.closePath();
    }
    function ring(r, skew,color, start=0,end=TAU){
      ctx.beginPath();ctx.ellipse(cx,cy,m*r,m*r*skew,-.30,start,end);ctx.strokeStyle=color;ctx.stroke();
    }
    ctx.lineWidth=1;
    ring(.43,.62,'rgba(169,146,255,.35)');
    ring(.44,.62,'rgba(169,146,255,.20)');
    ctx.setLineDash([2,6]);ring(.46,.79,'rgba(169,146,255,.32)');ctx.setLineDash([]);
    ring(.43,.62,'rgba(221,252,174,.74)',t*.28,t*.28+.7);
    ring(.36,.88,'rgba(172,145,255,.24)',t*-.2,t*-.2+3.1);
    for(const [x,y,r,p] of stars){
      const alpha=.18+.42*r+.17*Math.sin(t*.75+p*TAU);
      ctx.fillStyle='rgba(204,188,255,'+alpha+')';
      ctx.fillRect(x*width,y*height,r>.95?2:r>.68?1.4:1,r>.95?2:1);
    }
    const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,m*.49);
    glow.addColorStop(0,'rgba(146,93,255,.34)');glow.addColorStop(.55,'rgba(117,59,248,.15)');glow.addColorStop(1,'rgba(117,59,248,0)');
    ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
    for(let i=0;i<20;i++){
      const z=-.58+i*.052;
      const plane=outline.map(([x,y])=>project(x+.035*Math.sin(i*.48+y*3.4+t),y,z));
      shape(plane,true);
      if(i===19){
        const g=ctx.createLinearGradient(cx-m*.3,cy-m*.3,cx+m*.29,cy+m*.30);
        g.addColorStop(0,'#c7adee');g.addColorStop(.21,'#7954cf');g.addColorStop(.49,'#39275f');g.addColorStop(.69,'#b191ff');g.addColorStop(1,'#4e3689');
        ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='#e7d4ff';ctx.lineWidth=1.6;
        ctx.shadowBlur=15;ctx.shadowColor='#ad83ff';ctx.stroke();ctx.shadowBlur=0;ctx.lineWidth=1;
      }else{
        ctx.fillStyle=i%3?'rgba(75,41,134,.085)':'rgba(72,49,139,.23)';ctx.fill();
        ctx.strokeStyle=i%4===0?'rgba(213,182,255,.71)':'rgba(159,119,255,.40)';ctx.stroke();
      }
    }
    for(const [u,v,z,p] of marks){
      if(Math.abs(u)>1.26||Math.abs(v)>1.26)continue;
      const [x,y]=project(u,v,.43+z*.035);
      const w=p>.92?2.3:1.05;
      ctx.fillStyle=p>.92?'#e7ffad':'rgba(243,219,255,.56)';
      ctx.fillRect(x,y,w,w);
    }
    stage.classList.add('drawn');
  }
  function depthScroll(){
    if(!depth)return;
    const r=depth.getBoundingClientRect();
    const p=reduced.matches?0:clamp((innerHeight*.63-r.top)/(innerHeight+r.height),0,1);
    depth.style.setProperty('--depth',p.toFixed(3));
  }
  function loop(now){
    if(!active||document.hidden||reduced.matches){frame=0;return;}
    if(now-last>32){paint(now);last=now;}
    frame=requestAnimationFrame(loop);
  }
  function start(){if(!frame&&active&&!document.hidden&&!reduced.matches)frame=requestAnimationFrame(loop);}
  scene.addEventListener('pointermove',ev=>{
    if(ev.pointerType!=='mouse'||reduced.matches)return;
    const rect=scene.getBoundingClientRect();
    pointerX=(ev.clientX-rect.left)/rect.width-.5;pointerY=(ev.clientY-rect.top)/rect.height-.5;
  },{passive:true});
  scene.addEventListener('pointerleave',()=>{pointerX=0;pointerY=0;});
  let pending=false;
  addEventListener('scroll',()=>{if(!pending){pending=true;requestAnimationFrame(()=>{depthScroll();pending=false;});}},{passive:true});
  if('IntersectionObserver' in window)new IntersectionObserver(items=>{
    active=Boolean(items[0]?.isIntersecting);start();
  }).observe(scene);
  if('ResizeObserver' in window)new ResizeObserver(resize).observe(stage);
  else addEventListener('resize',resize,{passive:true});
  document.addEventListener('visibilitychange',start);
  reduced.addEventListener?.('change',()=>{pointerX=pointerY=0;resize();depthScroll();start();});
  resize();depthScroll();start();
})();
