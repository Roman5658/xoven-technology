(() => {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const atlas=document.querySelector('.atlas');
  const stage=atlas?.querySelector('.atlas-stage');
  const film=atlas?.querySelector('.atlas-film');
  const controls=atlas?.querySelector('.atlas-buttons');
  const output=atlas?.querySelector('.atlas-readout');
  const live=atlas?.querySelector('.atlas-status');
  const camera=atlas?.querySelector('.map-camera');
  const ident=atlas?.querySelector('.atlas-ident');
  const inspect=atlas?.querySelector('.atlas-inspect');
  const inspectName=inspect?.querySelector('.inspect-name'), inspectKind=inspect?.querySelector('.inspect-kind');
  const inspectMore=inspect?.querySelector('.inspect-more'), inspectTopics=inspect?.querySelector('ul');
  const inspectText=inspect?.querySelector('p');
  const sky=atlas?.querySelector('.atlas-sky canvas');
  const stars=sky?.getContext('2d');
  const nodes=[...(atlas?.querySelectorAll('[data-branch]')||[])];
  const lines=[...(atlas?.querySelectorAll('[data-route]')||[])];
  const rings=[...(atlas?.querySelectorAll('.tunnel-rings i')||[])];
  const max=9;
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const ease=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const px=n=>n.toFixed(2)+'px';
  const unitless=n=>n.toFixed(3);
  const delta=(e,v)=>v*(e.deltaMode===1?17:e.deltaMode===2?160:1);
  let seed=39541;
  const rnd=()=>((seed=16807*seed%2147483647)/2147483647);
  const cloud=Array.from({length:185},()=>({x:rnd(),y:rnd(),s:rnd(),l:rnd()}));
  let branch=null, aimed=null, goal=0, depth=0, focusFrame=-1, frames=[];
  let panX=0,panY=0,nextPanX=0,nextPanY=0,mapZoom=1,nextZoom=1,aimX=0,aimY=0,lookX=0,lookY=0,routeX=0,routeY=0;
  let dragging=null,touch=null,pinch=null,skipClick=0,raf=0,last=0;
  const iosTouch=/iP(?:hone|ad|od)/.test(navigator.userAgent)||/iP(?:hone|ad|od)/.test(navigator.platform)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>0);
  let sceneW=1,sceneH=1,scaleFactor=1;
  let lastFrameLabel='', inspected=null, renderedInspect=null;

  function aim(id){
    if(branch||aimed===id)return;
    aimed=id;
    nodes.forEach(node=>node.classList.toggle('is-aimed',node.dataset.branch===id));
    lines.forEach(line=>line.classList.toggle('is-aimed',line.dataset.route===id));
  }
  function findNearest(x,y,el){
    const exact=el instanceof Element?(el.closest('[data-branch]')?.dataset.branch||el.closest('[data-hit]')?.dataset.hit):null;
    if(exact)return exact;
    let min=Infinity,id=null;
    for(const node of nodes){
      const r=node.querySelector('.atlas-planet').getBoundingClientRect();
      const dx=x-r.left-r.width/2,dy=y-r.top-r.height/2;
      const d=dx*dx+dy*dy;
      if(d<min){min=d;id=node.dataset.branch;}
    }
    return id;
  }
  function skySize(){
    if(!stage)return;
    sceneW=Math.max(1,stage.clientWidth);sceneH=Math.max(1,stage.clientHeight);
    scaleFactor=Math.min(devicePixelRatio||1,1.65);
    if(stars){sky.width=Math.ceil(sceneW*scaleFactor);sky.height=Math.ceil(sceneH*scaleFactor);}
    drawScene();
  }
  function drawStars(){
    if(!stars)return;
    const cx=sceneW*.5,cy=sceneH*.49;
    const toward=smooth(depth/1.6);
    const ox=(-lookX*.12-panX*.23-routeX*toward*.24)*(reduced.matches?0:1);
    const oy=(-lookY*.12-panY*.23-routeY*toward*.24)*(reduced.matches?0:1);
    const travel=reduced.matches?0:depth;
    stars.setTransform(scaleFactor,0,0,scaleFactor,0,0);
    stars.clearRect(0,0,sceneW,sceneH);
    for(const star of cloud){
      const k=1+travel*(.095+star.l*.22);
      const x=cx+(star.x*sceneW-cx)*k+ox*(.2+star.l);
      const y=cy+(star.y*sceneH-cy)*k+oy*(.2+star.l);
      if(x<-2||x>sceneW+2||y<-2||y>sceneH+2)continue;
      const brightness=.20+star.l*.52;
      stars.strokeStyle=stars.fillStyle=star.l>.88?'rgba(181,221,255,'+brightness+')':'rgba(220,192,255,'+brightness+')';
      if(travel>.65&&star.l>.67){
        const r=1+travel*1.9*star.s;
        stars.beginPath();
        stars.moveTo(x,y);
        stars.lineTo(x-r*(x-cx)/Math.max(cx,1),y-r*(y-cy)/Math.max(cy,1));
        stars.lineWidth=.85+star.l*.36;
        stars.stroke();
      }else{
        const r=.55+star.s*1.15;
        stars.fillRect(x,y,r,r);
      }
    }
  }
  function mapBounds(zoom){return {x:sceneW*(.25+(zoom-1)*.52),y:sceneH*(.22+(zoom-1)*.54)};}
  function describeApproach(){
    if(!inspect||!ident)return;
    const id=branch||inspected;
    const template=id?document.getElementById('path-'+id):null;
    const valid=template instanceof HTMLTemplateElement;
    const heading=valid?template.dataset.label:'XOVEN / ATLAS';
    if(ident.textContent!==heading)ident.textContent=heading;
    const open=valid&&!branch&&mapZoom>=1.13;
    if(inspect.hidden===open)inspect.hidden=!open;
    if(!open)return;
    if(renderedInspect!==id){
      const snippets=[...template.content.querySelectorAll('.story-frame')];
      const first=snippets[0];
      inspectName.textContent=heading;
      inspectKind.textContent=first?.querySelector('.frame-head span:nth-child(2)')?.textContent||'';
      inspectText.textContent=first?.querySelector('p')?.textContent||'';
      inspectTopics.replaceChildren(...snippets.map(frame=>{
        const li=document.createElement('li');
        li.textContent=frame.querySelector('h3')?.textContent||'';
        return li;
      }));
      inspect.style.setProperty('--inspect-tone',template.dataset.color);
      renderedInspect=id;
    }
    const showDescription=mapZoom>=1.37,showTopics=mapZoom>=1.74;
    if(inspectMore.hidden===showDescription)inspectMore.hidden=!showDescription;
    if(inspectTopics.hidden===showTopics)inspectTopics.hidden=!showTopics;
  }
  function drawScene(){
    if(!atlas)return;
    const change=smooth(depth/2.45);
    const follow=(1-change)*.12;
    const scale=mapZoom*(1+change*.53);
    atlas.style.setProperty('--d',unitless(depth));
    atlas.style.setProperty('--pan-x',px(panX+lookX*follow));
    atlas.style.setProperty('--pan-y',px(panY+lookY*follow));
    atlas.style.setProperty('--approach-x',px(reduced.matches?0:-routeX*change*(1+change*.53)));
    atlas.style.setProperty('--approach-y',px(reduced.matches?0:-routeY*change*(1+change*.53)));
    atlas.style.setProperty('--map-scale',unitless(reduced.matches?mapZoom:scale));
    atlas.style.setProperty('--map-opacity',unitless(reduced.matches?(branch?0:1):1-change));
    atlas.style.setProperty('--story-opacity',unitless(reduced.matches?(branch?1:0):smooth(depth/.65)));
    atlas.style.setProperty('--flare-x',px(sceneW*.5+routeX*(1-change)*.58+lookX*.13));
    atlas.style.setProperty('--flare-y',px(sceneH*.49+routeY*(1-change)*.58+lookY*.13));
    atlas.style.setProperty('--flare',unitless(.20+.75*smooth(depth/1.82)*(1-smooth((depth-4.9)/4))));
    atlas.style.setProperty('--rleft',px(sceneW*.5+routeX*(1-change)*.45));
    atlas.style.setProperty('--rtop',px(sceneH*.49+routeY*(1-change)*.45));
    for(let i=0;i<rings.length;i++){
      const z=depth*126-i*153-135, r=rings[i];
      r.style.setProperty('--ring-z',px(z));
      r.style.setProperty('--ring-spin',(6*i+depth*4).toFixed(2)+'deg');
      r.style.setProperty('--ring-opacity',unitless((.26-i*.019)*(1-smooth((z-290)/360))));
    }
    if(branch){
      const index=clamp(Math.floor((depth+.15)/3),0,2);
      frames.forEach((frame,i)=>{
        const travel=depth-i*3;
        const focus=i===index;
        const sign=i%2?1:-1;
        const approach=smooth(travel/3.2);
        frame.style.setProperty('--fx',px((1-approach)*(sign*sceneW*.08+routeX*(1-change)*.34)+sign*sceneW*.032*smooth((travel-3.1)/2.3)));
        frame.style.setProperty('--fy',px((1-approach)*sceneH*.029));
        frame.style.setProperty('--fz',px(clamp((travel-1.6)*119,-890,875)));
        frame.style.setProperty('--fr',((1-approach)*sign*4+travel*.32).toFixed(2)+'deg');
        const arrival=smooth((travel+1.6)/1.98);
        const departure=i===2?1:1-smooth((travel-2.45)/1.3);
        const alpha=(.13+.87*arrival)*departure;
        const readable=smooth((travel+.32)/.72)*(i===2?1:1-smooth((travel-2.20)/1.12));
        frame.style.setProperty('--frame-opacity',unitless(reduced.matches?(focus?1:0):alpha));
        frame.style.setProperty('--text-alpha',unitless(reduced.matches?(focus?1:0):readable));
        frame.style.setProperty('--stack',9-i);
        frame.classList.toggle('is-current',focus);
        if(focusFrame!==index){frame.inert=!focus;frame.setAttribute('aria-hidden',String(!focus));}
      });
      if(index!==focusFrame){
        focusFrame=index;
        const title=frames[index]?.querySelector('h3')?.textContent||'';
        if(title!==lastFrameLabel){live.textContent=title;lastFrameLabel=title;}
      }
    }
    output.textContent=String(Math.round(depth)).padStart(2,'0')+' / '+String(max).padStart(2,'0');
    describeApproach();
    drawStars();
  }
  function updateButtons(){
    if(!controls)return;
    controls.querySelector('[data-step="1"]').disabled=goal>=max-.01;
  }
  function animate(now){
    raf=0;
    const dt=last?Math.min(34,Math.max(1,now-last)):16;
    last=now;
    const f=reduced.matches?1:1-Math.exp(-dt/295);
    const p=reduced.matches?1:1-Math.exp(-dt/(dragging?48:111));
    const look=reduced.matches?1:1-Math.exp(-dt/160);
    const planned=(goal-depth)*f;
    depth+=reduced.matches?planned:clamp(planned,-dt*.0041,dt*.0041);panX=ease(panX,nextPanX,p);panY=ease(panY,nextPanY,p);mapZoom=ease(mapZoom,nextZoom,reduced.matches?1:1-Math.exp(-dt/(pinch?47:115)));
    lookX=ease(lookX,aimX,look);lookY=ease(lookY,aimY,look);
    const more=Math.abs(mapZoom-nextZoom)>.002||Math.abs(goal-depth)>.009||Math.abs(panX-nextPanX)>.18||Math.abs(panY-nextPanY)>.18||Math.abs(lookX-aimX)>.25||Math.abs(lookY-aimY)>.25;
    if(!more){depth=goal;panX=nextPanX;panY=nextPanY;mapZoom=nextZoom;lookX=aimX;lookY=aimY;last=0;}
    if(branch&&goal===0&&depth<.045){
      end(film.contains(document.activeElement)||controls.contains(document.activeElement));
    }
    drawScene();
    if(more)queue();
  }
  function queue(){if(!raf)raf=requestAnimationFrame(animate);}
  function select(id,amount,focusStage=false){
    const template=document.getElementById('path-'+id);
    const node=nodes.find(node=>node.dataset.branch===id);
    if(branch||!node||!(template instanceof HTMLTemplateElement))return false;
    const rect=stage.getBoundingClientRect(), target=node.querySelector('.atlas-planet').getBoundingClientRect();
    routeX=target.left+target.width/2-rect.left-rect.width*.5;
    routeY=target.top+target.height/2-rect.top-rect.height*.49;
    aim(id);
    branch=id;inspected=id;goal=clamp(amount,.55,max);focusFrame=-1;lastFrameLabel='';
    film.replaceChildren(template.content.cloneNode(true));
    frames=[...film.querySelectorAll('.story-frame')];
    atlas.style.setProperty('--ray',template.dataset.color);
    atlas.classList.add('is-deep');
    camera.inert=true;
    controls.hidden=false;
    for(const item of nodes)item.setAttribute('aria-pressed',String(item===node));
    if(focusStage)stage.focus({preventScroll:true});
    updateButtons();queue();
    return true;
  }
  function end(restoreFocus=false){
    const previous=branch;
    branch=null;depth=goal=0;focusFrame=-1;
    routeX=routeY=0;
    frames=[];film.replaceChildren();
    controls.hidden=true;
    camera.inert=false;
    atlas.classList.remove('is-deep');
    atlas.style.removeProperty('--ray');
    for(const node of nodes)node.setAttribute('aria-pressed','false');
    aim(null);live.textContent='';
    if(restoreFocus) nodes.find(n=>n.dataset.branch===previous)?.focus({preventScroll:true});
  }
  function step(n){
    if(!branch)return;
    goal=clamp(goal+n,0,max);updateButtons();queue();
  }
  if(atlas&&stage&&nodes.length){
    atlas.hidden=false;
    atlas.classList.toggle('ios-direct',iosTouch);
    document.querySelectorAll('[data-atlas-jump]').forEach(a=>a.setAttribute('href','#atlas'));
    for(const node of nodes){
      node.addEventListener('focus',()=>aim(node.dataset.branch));
      node.addEventListener('click',()=>{if(performance.now()>skipClick)select(node.dataset.branch,1.35,true);});
    }
    stage.addEventListener('pointermove',ev=>{
      if(pinch&&ev.pointerType==='touch')return;
      if(dragging&&ev.pointerId===dragging.id){
        const dx=ev.clientX-dragging.x,dy=ev.clientY-dragging.y;
        if(!dragging.moved&&Math.hypot(dx,dy)>6){
          dragging.moved=true;
          stage.setPointerCapture(ev.pointerId);
          stage.classList.add('is-dragging');
        }
        if(dragging.moved){
          const bounds=mapBounds(nextZoom);
          nextPanX=clamp(dragging.px+dx,-bounds.x,bounds.x);
          nextPanY=clamp(dragging.py+dy,-bounds.y,bounds.y);
          aimX=aimY=0;queue();
        }
      } else if(touch&&ev.pointerId===touch.id&&!touch.moved){
        const dx=ev.clientX-touch.x,dy=ev.clientY-touch.y;
        if(Math.abs(dy)>27&&Math.abs(dy)>Math.abs(dx)){touch=null;return;}
        if(Math.abs(dx)>39&&Math.abs(dx)>Math.abs(dy)*1.3){touch.moved=true;step(dx<0?1.7:-1.7);}
      } else if(!branch&&ev.pointerType==='mouse'){
        const r=stage.getBoundingClientRect();
        aimX=clamp(ev.clientX-r.left-r.width/2,-90,90);
        aimY=clamp(ev.clientY-r.top-r.height/2,-85,85);
        aim(findNearest(ev.clientX,ev.clientY,ev.target));queue();
      }
    });
    stage.addEventListener('pointerdown',ev=>{
      if(ev.pointerType==='mouse'&&ev.button===0&&!branch){
        dragging={id:ev.pointerId,x:ev.clientX,y:ev.clientY,px:nextPanX,py:nextPanY,moved:false};
      }else if(ev.pointerType==='touch'&&!pinch&&branch&&!(ev.target instanceof Element&&ev.target.closest('a,button'))){
        touch={id:ev.pointerId,x:ev.clientX,y:ev.clientY,moved:false};
      }
    });
    function release(ev){
      if(dragging?.id===ev.pointerId){
        if(dragging.moved)skipClick=performance.now()+240;
        dragging=null;stage.classList.remove('is-dragging');
      }
      if(touch?.id===ev.pointerId)touch=null;
    }
    stage.addEventListener('dblclick',e=>{
      if(!branch&&!(e.target instanceof Element&&e.target.closest('button'))){nextPanX=nextPanY=0;nextZoom=1;inspected=null;queue();}
    });
    stage.addEventListener('pointerup',release);
    stage.addEventListener('pointercancel',release);
    stage.addEventListener('lostpointercapture',release);
    stage.addEventListener('pointerleave',ev=>{
      if(!branch&&!dragging?.moved){aim(null);aimX=aimY=0;queue();release(ev);}
    });
    // WebKit can dispatch GestureEvent in addition to TouchEvent. One owner
    // controls this map for the whole gesture; the document outside stays native.
    let nativeGesture=false, lastPinchMove=-Infinity, single=null, lastInside=-Infinity;
    function ownsPoint(x,y){
      if(!Number.isFinite(x)||!Number.isFinite(y))return false;
      const r=atlas.getBoundingClientRect();
      return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
    }
    function touchGeometry(e){
      const a=e.touches[0], b=e.touches[1];
      return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,span:Math.max(14,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))};
    }
    function local(g){
      const r=stage.getBoundingClientRect();
      return {x:g.x-r.left-r.width*.5,y:g.y-r.top-r.height*.49};
    }
    function cancel(e){if(e.cancelable)e.preventDefault();}
    function begin(g){
      const point=local(g);
      touch=null;single=null;skipClick=performance.now()+350;
      pinch={span:g.span,zoom:nextZoom,goal,branch,point,anchorX:(point.x-nextPanX)/nextZoom,anchorY:(point.y-nextPanY)/nextZoom};
      if(!branch){
        inspected=findNearest(g.x,g.y,null);
        aim(inspected);
      }
      aimX=aimY=0;
    }
    function zoomAt(ratio,point){
      if(!pinch||!Number.isFinite(ratio)||ratio<=0)return;
      if(pinch.branch){
        if(!branch)return;
        goal=clamp(pinch.goal+Math.log2(ratio)*3.1,0,max);
        updateButtons();
      }else if(!branch){
        nextZoom=clamp(pinch.zoom*ratio,1,2.55);
        const bounds=mapBounds(nextZoom);
        nextPanX=clamp(point.x-pinch.anchorX*nextZoom,-bounds.x,bounds.x);
        nextPanY=clamp(point.y-pinch.anchorY*nextZoom,-bounds.y,bounds.y);
      }
      queue();
    }
    function finishPinch(){
      if(!pinch)return;
      pinch=null;touch=null;single=null;skipClick=performance.now()+200;
      if(!branch&&nextZoom<1.035){nextZoom=1;nextPanX=nextPanY=0;inspected=null;queue();}
    }
    function startTouch(e){
      if(e.touches.length===1){
        const t=e.touches[0];
        if(!ownsPoint(t.clientX,t.clientY)){single=null;return;}
        lastInside=performance.now();
        if(iosTouch)single={id:t.identifier,x:t.clientX,y:t.clientY,lastY:t.clientY,axis:null};
        return;
      }
      if(e.touches.length!==2)return;
      const a=e.touches[0],b=e.touches[1];
      if(!pinch&&(!ownsPoint(a.clientX,a.clientY)||!ownsPoint(b.clientX,b.clientY)))return;
      cancel(e);
      if(!pinch){lastPinchMove=-Infinity;begin(touchGeometry(e));}
      else if(nativeGesture){pinch.span=touchGeometry(e).span;}
    }
    function moveTouch(e){
      if(e.touches.length===2){
        if(!pinch){startTouch(e);return;}
        cancel(e);
        const g=touchGeometry(e);
        lastPinchMove=performance.now();
        zoomAt(g.span/pinch.span,local(g));
        return;
      }
      if(!iosTouch||e.touches.length!==1||!single||pinch)return;
      const t=e.touches[0];
      if(t.identifier!==single.id)return;
      const dx=t.clientX-single.x,dy=t.clientY-single.y;
      if(!single.axis&&Math.hypot(dx,dy)>8)single.axis=Math.abs(dx)>Math.abs(dy)*1.12?'x':'y';
      if(single.axis==='y'){cancel(e);window.scrollBy({top:single.lastY-t.clientY,behavior:'instant'});}
      single.lastY=t.clientY;
    }
    function endTouch(e){
      if(e.touches.length<2&&!nativeGesture)finishPinch();
      if(e.touches.length===0)single=null;
    }
    document.addEventListener('touchstart',startTouch,{capture:true,passive:false});
    document.addEventListener('touchmove',moveTouch,{capture:true,passive:false});
    for(const ev of ['touchend','touchcancel'])document.addEventListener(ev,endTouch,{capture:true,passive:true});
    function webkitPoint(e){
      const x=Number.isFinite(e.clientX)?e.clientX:Number.isFinite(e.pageX)?e.pageX-scrollX:NaN;
      const y=Number.isFinite(e.clientY)?e.clientY:Number.isFinite(e.pageY)?e.pageY-scrollY:NaN;
      if((x!==0||y!==0)&&ownsPoint(x,y))return {x,y,span:1};
      const near=e.target instanceof Node&&atlas.contains(e.target);
      const noPoint=(!Number.isFinite(x)||!Number.isFinite(y)||(x===0&&y===0));
      if(!near&&!(noPoint&&performance.now()-lastInside<400))return null;
      const r=stage.getBoundingClientRect();
      return {x:r.left+r.width*.5,y:r.top+r.height*.49,span:1};
    }
    document.addEventListener('gesturestart',e=>{
      const g=webkitPoint(e);
      if(!pinch&&!g)return;
      cancel(e);nativeGesture=true;
      if(!pinch){lastPinchMove=-Infinity;begin(g);}
    },{capture:true,passive:false});
    document.addEventListener('gesturechange',e=>{
      if(!nativeGesture)return;
      cancel(e);
      // GestureEvent is the fallback where WebKit stops sending touch movement.
      if(pinch&&performance.now()-lastPinchMove>90)zoomAt(e.scale,pinch.point);
    },{capture:true,passive:false});
    document.addEventListener('gestureend',e=>{
      if(!nativeGesture)return;
      cancel(e);nativeGesture=false;finishPinch();
    },{capture:true,passive:false});
    inspect?.querySelector('.inspect-enter')?.addEventListener('click',()=>{if(inspected&&performance.now()>skipClick)select(inspected,1.35,true);});
    atlas.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey)return;
      const element=e.target instanceof Element?e.target:null;
      if(!element||!stage.contains(element)||element.closest('[data-page-scroll]'))return;
      // Only the flight field keeps wheel events at both limits.
      const bounds=stage.getBoundingClientRect();
      if(matchMedia('(hover:hover) and (pointer:fine)').matches){
        const lane=parseFloat(getComputedStyle(stage.querySelector('.atlas-lane')).width)||0;
        if(e.clientX<bounds.left+lane||e.clientX>bounds.right-lane)return;
      }
      e.preventDefault();
      if(Math.abs(e.deltaY)<Math.abs(e.deltaX)||e.deltaY===0)return;
      const increment=clamp(-delta(e,e.deltaY)*.0106,-1.7,1.7);
      if(!branch){
        if(increment>0){
          const id=findNearest(e.clientX,e.clientY,e.target);
          if(id)select(id,Math.max(.7,increment));
        }
      }else step(increment);
    },{passive:false});
    atlas.addEventListener('keydown',e=>{
      if(e.defaultPrevented||!branch||(e.target instanceof HTMLAnchorElement&&e.key!=='Escape'))return;
      if(e.key==='Escape'){e.preventDefault();end(true);drawScene();return;}
      if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(e.key)){
        e.preventDefault();step(e.key==='ArrowRight'||e.key==='ArrowUp'?1.5:-1.5);
      }
    });
    controls.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(b.hasAttribute('data-reset')){goal=0;stage.focus({preventScroll:true});queue();}
      else if(b.dataset.step)step(Number(b.dataset.step)*1.7);
    });
    if('ResizeObserver' in window)new ResizeObserver(skySize).observe(stage);
    else addEventListener('resize',skySize,{passive:true});
    reduced.addEventListener?.('change',()=>queue());
    skySize();
  }
  const rail=document.querySelector('.rail');
  if(rail){
    const cards=[...rail.querySelectorAll('.card')];
    let artFrame=0;
    function artProximity(){
      artFrame=0;
      if(reduced.matches)return;
      const view=rail.getBoundingClientRect();
      // Keep focus on the first fully visible card until its replacement moves in.
      const focusX=view.left+Math.min(view.width*.43,cards[0]?.getBoundingClientRect().width*.65||view.width*.43);
      for(const card of cards){
        const r=card.getBoundingClientRect();
        const d=(r.left+r.width*.5-focusX)/Math.max(r.width,view.width*.59);
        const focus=1-smooth(Math.abs(d));
        card.style.setProperty('--rail-focus',unitless(focus));
        card.style.setProperty('--rail-zoom',unitless(1+focus*.13));
        card.style.setProperty('--rail-shift',px(clamp(d,-1,1)*-13));
      }
    }
    function queueArt(){if(!artFrame)artFrame=requestAnimationFrame(artProximity);}
    rail.addEventListener('scroll',queueArt,{passive:true});
    addEventListener('resize',queueArt,{passive:true});
    reduced.addEventListener?.('change',queueArt);
    queueArt();
    let target=0,current=0,frame=0,last=0;
    function scrollFrame(now){
      frame=0;
      const dt=last?clamp(now-last,1,35):16;last=now;
      const diff=target-current;
      if(reduced.matches||Math.abs(diff)<.45){current=target;last=0;}
      else current+=clamp(diff*(1-Math.exp(-dt/151)),-dt*1.35,dt*1.35);
      rail.scrollLeft=current;
      if(last)frame=requestAnimationFrame(scrollFrame);
    }
    rail.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return;
      const d=delta(e,e.deltaY),limit=Math.max(0,rail.scrollWidth-rail.clientWidth);
      if(!d||!limit)return;
      if(!frame){current=rail.scrollLeft;target=current;}
      if((d<0&&current<=.6&&target<=.6)||(d>0&&current>=limit-1&&target>=limit-1))return;
      e.preventDefault();
      rail.classList.add('is-wheeling');
      target=clamp(target+Math.sign(d)*Math.min(220,Math.abs(d)*1.05),0,limit);
      if(!frame)frame=requestAnimationFrame(scrollFrame);
    },{passive:false});
    function stopWheel(){
      if(frame)cancelAnimationFrame(frame);
      frame=0;last=0;
      rail.classList.remove('is-wheeling');
    }
    rail.addEventListener('pointerleave',()=>{if(!frame)rail.classList.remove('is-wheeling');});
    rail.addEventListener('pointerdown',stopWheel,{passive:true});
    document.querySelectorAll('.rail-tools button').forEach(button=>button.addEventListener('click',stopWheel,{capture:true}));
    addEventListener('resize',stopWheel,{passive:true});
  }
  const depthSection=document.querySelector('.depth');
  const effects=[...document.querySelectorAll('.split,.rail-tools,.steps li,.closing,.contact-copy,.contact-signal,.depth-content,.method>h2,.scroll-trace')];
  effects.forEach(el=>{el.classList.remove('reveal','go');el.classList.add('scroll-fx');});
  const sequences=[...document.querySelectorAll('.scroll-sequence')].map(el=>({
    el,paths:[...el.querySelectorAll('.seq-path :is(path,ellipse)')].map(shape=>{
      const length=shape.getTotalLength();
      shape.style.strokeDasharray=String(length);
      return {shape,length};
    })
  }));
  const svgNS='http://www.w3.org/2000/svg';
  const fibers=[...document.querySelectorAll('.fiber-route')].map((el,i)=>{
    const wire=el.querySelector('[data-fiber]');
    const stream=el.querySelector('.fiber-stream');
    const length=wire.getTotalLength();
    const packets=Array.from({length:6},(_,j)=>{
      const group=document.createElementNS(svgNS,'g');
      const trail=document.createElementNS(svgNS,'line');
      const dot=document.createElementNS(svgNS,'circle');
      const bit=document.createElementNS(svgNS,'text');
      bit.textContent=((i*3+j+(j%3===0?1:0))%2).toString();
      bit.setAttribute('y','-1.6');
      dot.setAttribute('r',j%3===0?'1.75':'1.1');
      group.append(trail,dot,bit);
      stream.append(group);
      return {group,trail,dot,bit,phase:(j/6+i*.117)%1};
    });
    return {el,wire,length,packets};
  });
  let priorScroll=window.scrollY, scrollDirection=1;
  function paintFibers(vh){
    const y=window.scrollY, diff=y-priorScroll;
    if(Math.abs(diff)>.05)scrollDirection=Math.sign(diff);
    priorScroll=y;
    for(const f of fibers){
      const bounds=f.el.getBoundingClientRect();
      if(bounds.bottom<0||bounds.top>vh||!bounds.width||!bounds.height)continue;
      const bitX=96/bounds.width*(bounds.width<34?.86:1.04),bitY=360/bounds.height;
      for(const {group,trail,dot,bit,phase} of f.packets){
        // Position follows the page offset; it reverses immediately on reverse scroll.
        const unit=((y*.00042+phase)%1+1)%1;
        const d=f.length*unit;
        const loc=f.wire.getPointAtLength(d);
        const tail=f.wire.getPointAtLength(clamp(d-scrollDirection*9,0,f.length));
        const alpha=smooth(unit/.09)*smooth((1-unit)/.09);
        group.setAttribute('opacity',unitless(alpha*.83));
        trail.setAttribute('x1',loc.x.toFixed(2));trail.setAttribute('y1',loc.y.toFixed(2));
        trail.setAttribute('x2',tail.x.toFixed(2));trail.setAttribute('y2',tail.y.toFixed(2));
        dot.setAttribute('cx',loc.x.toFixed(2));dot.setAttribute('cy',loc.y.toFixed(2));
        const x=clamp(loc.x+(loc.x>64?-1:1)*6.8*bitX,12,84);
        bit.setAttribute('transform','translate('+x.toFixed(2)+' '+loc.y.toFixed(2)+') scale('+bitX.toFixed(3)+' '+bitY.toFixed(3)+')');
      }
    }
  }
  let pending=false;
  function paintScroll(){
    pending=false;
    if(reduced.matches){
      for(const seq of sequences){
        seq.el.style.setProperty('--sequence','1');
        seq.el.style.setProperty('--sequence-x','0px');
        seq.el.style.setProperty('--sequence-rise','0px');
        for(const {shape} of seq.paths)shape.style.strokeDashoffset='0';
      }
      return;
    }
    const vh=innerHeight;
    paintFibers(vh);
    for(const seq of sequences){
      const r=seq.el.getBoundingClientRect();
      const p=Math.min(smooth((vh-r.top)/(vh*.43)),smooth(r.bottom/(vh*.45)));
      seq.el.style.setProperty('--sequence',unitless(p));
      seq.el.style.setProperty('--sequence-x',px((p-.5)*Math.min(r.width*.75,710)));
      seq.el.style.setProperty('--sequence-rise',px((1-p)*42));
      for(const {shape,length} of seq.paths)shape.style.strokeDashoffset=String(length*(1-p));
    }
    if(depthSection){
      const rect=depthSection.getBoundingClientRect();
      depthSection.style.setProperty('--depth',unitless(clamp((vh*.65-rect.top)/(vh+rect.height),0,1)));
    }
    for(const el of effects){
      const r=el.getBoundingClientRect();
      const appliedY=parseFloat(el.style.getPropertyValue('--scroll-y'))||0;
      const entering=smooth((vh-r.top+appliedY)/(vh*.28));
      const leaving=smooth((r.bottom-appliedY)/(vh*.22));
      const visible=Math.min(entering,leaving);
      el.style.setProperty('--scroll-alpha',unitless(.14+visible*.86));
      el.style.setProperty('--scroll-y',px((1-entering)*27-(1-leaving)*19));
      el.style.setProperty('--trace',unitless(visible));
    }
  }
  function onScroll(){if(!pending){pending=true;requestAnimationFrame(paintScroll);}}
  addEventListener('scroll',onScroll,{passive:true});
  addEventListener('resize',onScroll,{passive:true});
  reduced.addEventListener?.('change',onScroll);
  onScroll();
})();
