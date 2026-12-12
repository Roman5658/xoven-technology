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
  let wheelFlight=null, retreating=false, alternate=null, pendingRoute=null;
  let routePointer=null, alternatePointer=null, filmDeck=null, cameraCarry=null;
  const wheelLead=.83; // maximum unfinished travel, in atlas depth units
  const wheelPause=170;
  const forwardStops=[2.5,5.5,8.52,max];
  const reverseStops=[6.5,3.5,.5,0];
  const core=atlas?.querySelector('.atlas-core');
  const coreWord=core?.querySelector('.oven-mark');
  let corePulseAt=-Infinity, corePulseHeat=0;
  let pageWaves=[], visibleWaves=[], waveFrame=0, waveSerial=0;
  function pointsAtCore(e){
    if(!core||!coreWord||pendingRoute)return false;
    if(branch&&Number(atlas.style.getPropertyValue('--map-opacity'))<.32)return false;
    if(e.target instanceof Element&&e.target.closest('.atlas-core'))return true;
    const r=core.getBoundingClientRect();
    if(r.width<12||r.height<12)return false;
    const dx=(e.clientX-r.left-r.width/2)/(r.width*.49+8);
    const dy=(e.clientY-r.top-r.height/2)/(r.height*.49+8);
    return dx*dx+dy*dy<=1;
  }
  const desktopPointer=matchMedia('(hover:hover) and (pointer:fine)');
  let wheelArmed=false, pointerKind='', routeDistance=1;
  let panX=0,panY=0,nextPanX=0,nextPanY=0,mapZoom=1,nextZoom=1,aimX=0,aimY=0,lookX=0,lookY=0,routeX=0,routeY=0;
  let dragging=null,pinch=null,skipClick=0,raf=0,last=0,mobileDrive=false;
  const coarsePointer=matchMedia('(any-pointer:coarse)');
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
    const exact=el instanceof Element?el.closest('[data-branch]')?.dataset.branch:null;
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
  function alternateAt(e){
    if(!branch||pendingRoute||pointsAtCore(e))return null;
    if(!retreating&&routePointer&&Math.hypot(e.clientX-routePointer.x,e.clientY-routePointer.y)<12)return null;
    let choice=null, best=Infinity;
    for(const node of nodes){
      const id=node.dataset.branch;
      if(id===branch)continue;
      const r=node.querySelector('.atlas-planet').getBoundingClientRect();
      if(r.width<10||r.height<10)continue;
      const distance=Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);
      const label=node.querySelector('span')?.getBoundingClientRect();
      const onLabel=label&&e.clientX>=label.left-3&&e.clientX<=label.right+3
        &&e.clientY>=label.top-3&&e.clientY<=label.bottom+3;
      const radius=depth<3.3?Math.max(38,r.width*.78+19):Math.max(27,r.width*.64+7);
      if((distance<=radius||onLabel)&&distance<best){best=distance;choice=id;}
    }
    return choice;
  }
  function showAlternate(id,ev=null){
    if(ev&&id)alternatePointer={x:ev.clientX,y:ev.clientY};
    if(!id)alternatePointer=null;
    if(alternate===id)return;
    alternate=id;
    nodes.forEach(node=>node.classList.toggle('is-route-preview',node.dataset.branch===id));
    lines.forEach(line=>line.classList.toggle('is-route-preview',line.dataset.route===id));
    queue();
  }
  function atlasPose(x,y,distance,progress,visibilityFloor){
    const c=smooth(progress/(2.45*distance)), magnification=1+c*.53;
    return {
      x:-x*c*magnification,y:-y*c*magnification,magnification,
      opacity:Math.max(visibilityFloor,1-c*.89),follow:(1-c)*.12,
      flareX:x*(1-c)*.58,flareY:y*(1-c)*.58,
      flare:.20+.75*smooth(progress/1.82)*(1-smooth((progress-4.9)/4)),
      ringX:x*(1-c)*.45,ringY:y*(1-c)*.45,travel:progress,
      starX:x*smooth(progress/1.6),starY:y*smooth(progress/1.6)
    };
  }
  function livePose(){
    return atlasPose(routeX,routeY,routeDistance,depth,alternate ? .42 : retreating ? .25 : .11);
  }
  function blendPose(a,b,t){
    const pose={};
    for(const key of Object.keys(a))pose[key]=ease(a[key],b[key],t);
    return pose;
  }
  function renderedPose(){
    if(pendingRoute){
      const route=pendingRoute, t=smooth(route.elapsed/(route.out+route.in));
      const pose=blendPose(route.from,route.to,t);
      // Take a small curved path between the two headings without recentering.
      const dx=route.to.x-route.from.x, dy=route.to.y-route.from.y;
      const arc=Math.sin(t*Math.PI)**2*.14, length=Math.max(150,Math.hypot(dx,dy));
      pose.x-=dy/length*arc*150;
      pose.y+=dx/length*arc*150;
      return pose;
    }
    const pose=livePose();
    return cameraCarry?blendPose(cameraCarry.from,pose,smooth(cameraCarry.elapsed/185)):pose;
  }
  function interruptTransfer(){
    if(!pendingRoute)return;
    cameraCarry=reduced.matches?null:{from:renderedPose(),elapsed:0};
    pendingRoute=null;
    atlas.style.setProperty('--ray',document.getElementById('path-'+branch)?.dataset.color||'#b7a5ff');
  }
  function turnToward(id,amount,e){
    const target=nodes.find(node=>node.dataset.branch===id);
    const template=document.getElementById('path-'+id);
    if(!target||!(template instanceof HTMLTemplateElement))return;
    const rect=stage.getBoundingClientRect(), r=target.querySelector('.atlas-planet').getBoundingClientRect();
    const from=renderedPose();
    // Recover the other's overview coordinates from the map's currently drawn transform.
    const offsetX=r.left+r.width/2-rect.left-rect.width*.5;
    const offsetY=r.top+r.height/2-rect.top-rect.height*.49;
    const position={
      x:(offsetX-panX-lookX*from.follow-from.x)/from.magnification+panX+lookX*.12,
      y:(offsetY-panY-lookY*from.follow-from.y)/from.magnification+panY+lookY*.12,
      distance:Number(target.dataset.distance)||1
    };
    const arrival=clamp(amount*.0063,.45,.57), point={x:e.clientX,y:e.clientY};
    if(reduced.matches){
      if(select(id,.55,false,point,position)){
        depth=0;wheelFlight=null;cameraCarry=null;
        steerWheel(amount,true);
      }
      return;
    }
    pendingRoute={
      id,point,position,from,to:atlasPose(position.x,position.y,position.distance,arrival,.11),
      start:depth,arrival,out:clamp(270+depth*83,295,960),in:235,elapsed:0,entered:false,extra:0,
      oldTone:atlas.style.getPropertyValue('--ray')||'#b7a5ff',newTone:template.dataset.color
    };
    cameraCarry=null;
    goal=0;
    wheelFlight=null;
    showAlternate(id);
    queue();
  }
  function skySize(){
    if(!stage)return;
    sceneW=Math.max(1,stage.clientWidth);sceneH=Math.max(1,stage.clientHeight);
    scaleFactor=Math.min(devicePixelRatio||1,coarsePointer.matches?1.25:1.65);
    if(stars){sky.width=Math.ceil(sceneW*scaleFactor);sky.height=Math.ceil(sceneH*scaleFactor);}
    drawScene();
  }
  function drawStars(pose){
    if(!stars)return;
    const cx=sceneW*.5,cy=sceneH*.49;
    const minSide=Math.min(sceneW,sceneH);
    const ox=(-lookX*.45-panX*.49-pose.starX*.36)*(reduced.matches?0:1);
    const oy=(-lookY*.45-panY*.49-pose.starY*.36)*(reduced.matches?0:1);
    const travel=reduced.matches?0:pose.travel;
    stars.setTransform(scaleFactor,0,0,scaleFactor,0,0);
    stars.clearRect(0,0,sceneW,sceneH);
    const stride=coarsePointer.matches?2:1;
    // Three inclined orbital planes create a spatial reference behind the map.
    // The thin back arc stays dim; the front arc catches light as it pivots.
    const desk=desktopPointer.matches;
    const lens=reduced.matches?0:1;
    const depthFade=(1-smooth((travel-.42)/2.35));
    if(depthFade>.025){
      for(let i=0;i<3;i++){
        const radius=minSide*(.28+i*.102);
        const scale=1+travel*(.013+i*.052);
        const tilt=[-.54,.22,.71][i]+(desk?lookX*.00128*lens:0);
        const squeeze=[.46,.68,.39][i]+(desk?lookY*.0012*lens:0);
        const layer=.055+i*.18;
        const x=cx+ox*layer,y=cy+oy*layer;
        const rgb=['157,204,255','186,147,255','166,239,214'][i];
        stars.lineWidth=.8;
        stars.beginPath();
        stars.ellipse(x,y,radius*scale,radius*squeeze*scale,tilt,0,Math.PI*2);
        stars.strokeStyle='rgba('+rgb+','+(depthFade*(i===1?.18:.12)).toFixed(3)+')';
        stars.stroke();
        stars.lineWidth=i===1?1.26:1.04;
        stars.beginPath();
        stars.ellipse(x,y,radius*scale,radius*squeeze*scale,tilt,.44+i*.27,2.38+i*.29);
        stars.strokeStyle='rgba('+rgb+','+(depthFade*(i===1?.46:.30)).toFixed(3)+')';
        stars.stroke();
      }
    }
    for(let i=0;i<cloud.length;i+=stride){
      const star=cloud[i];
      const foreground=star.l**2.2;
      const k=1+travel*(.042+foreground*.54);
      const parallax=.075+foreground*1.35;
      const x=cx+(star.x*sceneW-cx)*k+ox*parallax;
      const y=cy+(star.y*sceneH-cy)*k+oy*parallax;
      if(x<-2||x>sceneW+2||y<-2||y>sceneH+2)continue;
      const brightness=.17+star.l*.58;
      stars.strokeStyle=stars.fillStyle=star.l>.88?'rgba(181,221,255,'+brightness+')':'rgba(220,192,255,'+brightness+')';
      if(travel>.65&&star.l>.67){
        const r=1+travel*(1.9+foreground*5.2)*star.s;
        stars.beginPath();
        stars.moveTo(x,y);
        stars.lineTo(x-r*(x-cx)/Math.max(cx,1),y-r*(y-cy)/Math.max(cy,1));
        stars.lineWidth=.85+star.l*.36;
        stars.stroke();
      }else{
        const r=.48+star.s*(1+foreground*.86);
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
    const pose=renderedPose();
    atlas.style.setProperty('--d',unitless(depth));
    atlas.style.setProperty('--pan-x',px(panX+lookX*pose.follow));
    atlas.style.setProperty('--pan-y',px(panY+lookY*pose.follow));
    atlas.style.setProperty('--approach-x',px(reduced.matches?0:pose.x));
    atlas.style.setProperty('--approach-y',px(reduced.matches?0:pose.y));
    atlas.style.setProperty('--map-scale',unitless(mapZoom*(reduced.matches?1:pose.magnification)));
    atlas.style.setProperty('--map-opacity',unitless(reduced.matches?(branch?.14:1):pose.opacity));
    const story=reduced.matches?(branch?1:0):smooth(depth/(.78*routeDistance));
    const route=pendingRoute;
    const bridge=route&&!reduced.matches
      ? .38*(route.elapsed<route.out?smooth(route.elapsed/route.out):1-smooth((route.elapsed-route.out)/route.in))
      :0;
    const tunnel=Math.max(story,bridge);
    atlas.style.setProperty('--story-opacity',unitless(story));
    atlas.style.setProperty('--tunnel-opacity',unitless(tunnel));
    atlas.style.setProperty('--flare-x',px(sceneW*.5+pose.flareX+lookX*.13));
    atlas.style.setProperty('--flare-y',px(sceneH*.49+pose.flareY+lookY*.13));
    atlas.style.setProperty('--flare',unitless(pose.flare));
    atlas.style.setProperty('--rleft',px(sceneW*.5+pose.ringX));
    atlas.style.setProperty('--rtop',px(sceneH*.49+pose.ringY));
    if(pendingRoute){
      const mix=smooth(pendingRoute.elapsed/(pendingRoute.out+pendingRoute.in))*100;
      atlas.style.setProperty('--ray','color-mix(in srgb, '+pendingRoute.oldTone+', '+pendingRoute.newTone+' '+mix.toFixed(2)+'%)');
    }
    for(let i=0;i<rings.length;i++){
      const z=pose.travel*145-i*177-225, r=rings[i];
      r.style.setProperty('--ring-z',px(z));
      const range=clamp((i+1)/rings.length,0,1);
      const shear=(1-range)*.43;
      r.style.setProperty('--ring-spin',(7*i+pose.travel*4.8).toFixed(2)+'deg');
      r.style.setProperty('--ring-x',px(-lookX*shear+(i-3)*11));
      r.style.setProperty('--ring-y',px(-lookY*shear+(i-3)*5));
      r.style.setProperty('--ring-opacity',unitless((.36-i*.024)*(1-smooth((z-245)/385))));
    }
    if(branch){
      filmDeck?.style.setProperty('--branch-progress',unitless(clamp(depth/max,0,1)));
      const index=clamp(Math.floor(depth/3),0,2);
      frames.forEach((frame,i)=>{
        const travel=depth-i*3;
        const focus=i===index;
        const arrival=smooth(depth/(1.46*routeDistance));
        const cutOut=i<2?smooth((travel-2.63)/.37):0;
        const cutIn=i>0?1-smooth(travel/.47):0;
        const shutter=Math.max(cutIn,cutOut);
        const x=(1-arrival)*routeX*.27;
        const y=(1-arrival)*sceneH*.08;
        const z=-650+arrival*690+depth*10;
        const alpha=focus?smooth(depth/.49):0;
        const local=clamp(travel/3,0,1);
        frame.style.setProperty('--scene-progress',unitless(local));
        frame.style.setProperty('--scene-fx',unitless(smooth(local/.55)));
        frame.style.setProperty('--shot-shutter',unitless(reduced.matches?0:shutter));
        if(focus){
          for(const bus of (frame.motionBuses||[])){
            const route=bus.route;const point=route.getPointAtLength(bus.length*clamp(bus.start+local*.47,0,1));
            bus.node.setAttribute('cx',point.x);bus.node.setAttribute('cy',point.y);
          }
        }
        frame.style.setProperty('--fx',px(x));
        frame.style.setProperty('--fy',px(y));
        frame.style.setProperty('--fz',px(z));
        frame.style.setProperty('--fr',((1-arrival)*-5).toFixed(2)+'deg');
        frame.style.setProperty('--frame-opacity',unitless(reduced.matches?(focus?1:0):alpha));
        frame.style.setProperty('--text-alpha',unitless(reduced.matches?(focus?1:0):smooth(depth/.91)*(1-shutter*.3)));
        frame.style.setProperty('--stack','5');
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
    drawStars(pose);
  }
  function updateButtons(){
    if(!controls)return;
    controls.querySelector('[data-step="1"]').disabled=goal>=max-.01;
  }
  function animate(now){
    raf=0;
    const dt=last?Math.min(coarsePointer.matches?140:58,Math.max(1,now-last)):16;
    last=now;
    const wheelSpeed=wheelFlight?.speed??0;
    // Keep the first response as quick as before. After the last notch the
    // same bounded target settles more slowly; no extra flight or overshoot.
    const wheelCoast=wheelFlight?smooth((now-wheelFlight.at-24)/138):0;
    const easeTime=wheelFlight?ease(106,73,wheelSpeed)+wheelCoast*119:mobileDrive?50:285;
    const rate=wheelFlight?ease(.0028,.0092,wheelSpeed):mobileDrive?Infinity:.0027;
    const f=reduced.matches?1:1-Math.exp(-dt/easeTime);
    const p=reduced.matches?1:1-Math.exp(-dt/(dragging?48:111));
    const look=reduced.matches?1:1-Math.exp(-dt/160);
    panX=ease(panX,nextPanX,p);panY=ease(panY,nextPanY,p);mapZoom=ease(mapZoom,nextZoom,reduced.matches?1:1-Math.exp(-dt/(pinch?47:115)));
    lookX=ease(lookX,aimX,look);lookY=ease(lookY,aimY,look);
    if(cameraCarry){
      cameraCarry.elapsed+=dt;
      if(reduced.matches||cameraCarry.elapsed>=185)cameraCarry=null;
    }
    if(pendingRoute){
      const next=pendingRoute, duration=next.out+next.in;
      next.elapsed=reduced.matches?duration:Math.min(duration,next.elapsed+dt);
      if(next.elapsed<next.out)depth=next.start*(1-smooth(next.elapsed/next.out));
      else{
        if(!next.entered){
          // Swap the content only at zero local opacity. Keep the same world pose,
          // mounted controls, and route transition across this handoff.
          if(!select(next.id,next.arrival,false,next.point,next.position)){
            interruptTransfer();
            return queue();
          }
          next.entered=true;
        }
        depth=next.arrival*smooth((next.elapsed-next.out)/next.in);
      }
      if(next.elapsed>=duration){
        pendingRoute=null;
        depth=goal=next.arrival;
        atlas.style.setProperty('--ray',next.newTone);
        if(next.extra)steerWheel(next.extra);
        else updateButtons();
      }
    }else{
      const planned=(goal-depth)*f;
      depth+=reduced.matches?planned:clamp(planned,-dt*rate,dt*rate);
      if(branch&&goal===0&&depth<.045){
        end(film.contains(document.activeElement)||controls.contains(document.activeElement));
      }
    }
    const more=!!(pendingRoute||cameraCarry)||Math.abs(mapZoom-nextZoom)>.002||Math.abs(goal-depth)>(wheelFlight?.sign ? .003 : .009)||Math.abs(panX-nextPanX)>.18||Math.abs(panY-nextPanY)>.18||Math.abs(lookX-aimX)>.25||Math.abs(lookY-aimY)>.25;
    if(!more){mobileDrive=false;depth=goal;panX=nextPanX;panY=nextPanY;mapZoom=nextZoom;lookX=aimX;lookY=aimY;last=0;}
    if(!branch&&!reduced.matches&&desktopPointer.matches)paintOrbits(now,false,true);
    drawScene();
    if(more)queue();
  }
  function queue(){if(!raf)raf=requestAnimationFrame(animate);}
  function select(id,amount,focusStage=false,point=null,position=null){
    const template=document.getElementById('path-'+id);
    const node=nodes.find(node=>node.dataset.branch===id);
    if((branch&&!position)||!node||!(template instanceof HTMLTemplateElement))return false;
    if(position){
      routeX=position.x;routeY=position.y;
      branch=null;retreating=false;showAlternate(null);
      if(film.contains(document.activeElement))stage.focus({preventScroll:true});
    }else{
      const rect=stage.getBoundingClientRect(), target=node.querySelector('.atlas-planet').getBoundingClientRect();
      routeX=target.left+target.width/2-rect.left-rect.width*.5;
      routeY=target.top+target.height/2-rect.top-rect.height*.49;
    }
    mobileDrive=false;
    aim(id);
    routePointer=point;
    branch=id;inspected=id;routeDistance=position?.distance||Number(node.dataset.distance)||1;goal=clamp(amount,.55,max);focusFrame=-1;lastFrameLabel='';
    film.replaceChildren(template.content.cloneNode(true));
    film.querySelectorAll('img').forEach(image=>{image.draggable=false;});
    filmDeck=film.querySelector('.film-deck');
    frames=[...film.querySelectorAll('.story-frame')];
    for(const frame of frames){
      const route=frame.querySelector('.route-line');
      if(!route)continue;
      frame.motionBuses=[...frame.querySelectorAll('[data-bus]')].map(node=>({node,route,start:Number(node.dataset.bus),length:route.getTotalLength()}));
    }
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
    branch=null;depth=goal=0;focusFrame=-1;wheelFlight=null;pendingRoute=null;cameraCarry=null;retreating=false;showAlternate(null);
    routeX=routeY=0;routeDistance=1;
    frames=[];filmDeck=null;routePointer=null;film.replaceChildren();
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
    interruptTransfer();
    wheelFlight=null;
    mobileDrive=false;
    goal=clamp(goal+n,0,max);updateButtons();queue();
  }
  function steerWheel(amount,opening=false){
    const now=performance.now(),sign=Math.sign(amount);
    const previous=wheelFlight;
    const gap=previous?clamp(now-previous.at,15,155):60;
    const impulse=clamp(Math.abs(amount)*.0063,0,.57);
    const speed=clamp(Math.abs(amount)/(gap*2.7),0,1);
    // Discard the unfinished movement as soon as the user reverses. The new
    // target must be on the new side of the current rendered position.
    const continuing=previous?.sign===sign&&now-previous.at<wheelPause;
    const remainder=continuing?Math.max(0,(goal-depth)*sign):0;
    const lead=clamp(opening?Math.max(.45,impulse):remainder+impulse,0,wheelLead);
    // A fast cluster of wheel events is one gesture. Hold the readable part
    // of this shot at the end of the gesture; a fresh gesture can go farther.
    const stop=continuing?previous.stop:(sign>0
      ?forwardStops.find(value=>value>depth+.14)??max
      :reverseStops.find(value=>value<depth-.14)??0);
    goal=sign>0?clamp(depth+lead,depth,Math.max(depth,stop))
      :clamp(depth-lead,Math.min(depth,stop),depth);
    wheelFlight={at:now,sign,stop,speed:continuing?ease(previous.speed,speed,.68):speed};
    updateButtons();queue();
  }
  function stopWheelFlight(){
    if(!wheelFlight&&!pendingRoute)return;
    goal=depth;
    wheelFlight=null;
    interruptTransfer();
    retreating=false;
    showAlternate(null);
    updateButtons();
    queue();
  }
  if(atlas&&stage&&nodes.length){
    atlas.hidden=false;
    atlas.classList.toggle('ios-direct',iosTouch);
    document.querySelectorAll('[data-atlas-jump]').forEach(a=>a.setAttribute('href','#atlas'));
    const wheelHint=document.createElement('span');
    wheelHint.className='atlas-pointer-hint';
    wheelHint.setAttribute('aria-hidden','true');
    wheelHint.textContent={
      ru:'Кликни, затем прокрути над нужным объектом',
      pl:'Kliknij, a potem przewijaj nad wybranym obiektem',
      en:'Click, then scroll over the object you want'
    }[document.documentElement.lang]||'Click, then scroll over the object you want';
    stage.append(wheelHint);
    function placeWheelHint(ev){
      const exclude=ev.target instanceof Element&&ev.target.closest('a,.inspect-enter,[data-page-scroll]');
      if(wheelArmed||!desktopPointer.matches||(ev.pointerType&&ev.pointerType!=='mouse')||exclude||dragging?.moved){
        wheelHint.classList.remove('is-visible');return;
      }
      const r=stage.getBoundingClientRect();
      const x=clamp(ev.clientX-r.left+15,8,Math.max(8,r.width-wheelHint.offsetWidth-8));
      const y=clamp(ev.clientY-r.top+18,8,Math.max(8,r.height-wheelHint.offsetHeight-8));
      wheelHint.style.transform='translate3d('+px(x)+','+px(y)+',0)';
      wheelHint.classList.add('is-visible');
    }
    function arm(value){
      if(wheelArmed===value)return;
      wheelArmed=value;
      atlas.classList.toggle('is-wheel-armed',value);
      if(!value)stopWheelFlight();
    }
    function isMouseClick(e){return desktopPointer.matches&&(e.pointerType||pointerKind||'mouse')==='mouse'&&e.detail>0;}
    for(const node of nodes){
      node.addEventListener('focus',()=>aim(node.dataset.branch));
      node.addEventListener('click',e=>{
        if(performance.now()<=skipClick)return;
        if(!isMouseClick(e))select(node.dataset.branch,1.35,true);
      });
    }
    stage.addEventListener('click',e=>{
      if(!isMouseClick(e)||e.button!==0||performance.now()<=skipClick||!e.isTrusted)return;
      if(e.target instanceof Element&&e.target.closest('a,.inspect-enter'))return;
      arm(!wheelArmed);
      if(wheelArmed)stage.focus({preventScroll:true});
      placeWheelHint(e);
    });
    stage.addEventListener('pointerover',e=>{
      if(e.pointerType==='mouse'&&e.target instanceof Element&&e.target.closest('[data-page-scroll]'))showAlternate(null);
    });
    document.addEventListener('pointerdown',e=>{
      if(!stage.contains(e.target))arm(false);
    },{capture:true,passive:true});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')arm(false);});
    stage.addEventListener('pointermove',ev=>{
      if(pinch&&ev.pointerType==='touch')return;
      placeWheelHint(ev);
      if(dragging&&ev.pointerId===dragging.id){
        const dx=ev.clientX-dragging.x,dy=ev.clientY-dragging.y;
        if(!dragging.moved&&Math.hypot(dx,dy)>6){
          dragging.moved=true;
          if(branch){
            stopWheelFlight();
            pendingRoute=null;retreating=true;routePointer=null;showAlternate(null);
          }
          stage.setPointerCapture(ev.pointerId);
          stage.classList.add('is-dragging');
        }
        if(dragging.moved){
          ev.preventDefault();
          const bounds=mapBounds(nextZoom);
          nextPanX=clamp(dragging.px+dx,-bounds.x,bounds.x);
          nextPanY=clamp(dragging.py+dy,-bounds.y,bounds.y);
          aimX=aimY=0;queue();
        }
      } else if(branch&&ev.pointerType==='mouse'&&wheelArmed&&!pendingRoute){
        showAlternate(alternateAt(ev),ev);
      } else if(!branch&&ev.pointerType==='mouse'){
        const r=stage.getBoundingClientRect();
        aimX=clamp(ev.clientX-r.left-r.width/2,-90,90);
        aimY=clamp(ev.clientY-r.top-r.height/2,-85,85);
        aim(pointsAtCore(ev)?null:findNearest(ev.clientX,ev.clientY,ev.target));queue();
      }
    });
    stage.addEventListener('pointerdown',ev=>{
      pointerKind=ev.pointerType;
      if(ev.pointerType==='mouse'&&ev.button===0&&!(ev.target instanceof Element&&ev.target.closest('a,.inspect-enter,[data-page-scroll]'))){
        dragging={id:ev.pointerId,x:ev.clientX,y:ev.clientY,px:nextPanX,py:nextPanY,moved:false};

      }
    });
    function release(ev){
      if(dragging?.id===ev.pointerId){
        if(dragging.moved)skipClick=performance.now()+240;
        dragging=null;stage.classList.remove('is-dragging');
      }
    }
    stage.addEventListener('dragstart',e=>e.preventDefault());
    stage.addEventListener('pointerup',release);
    stage.addEventListener('pointercancel',release);
    stage.addEventListener('lostpointercapture',release);
    stage.addEventListener('pointerleave',ev=>{
      wheelHint.classList.remove('is-visible');
      if(ev.pointerType==='mouse'&&!dragging?.moved)showAlternate(null);
      if(!branch&&!dragging?.moved){aim(null);aimX=aimY=0;queue();release(ev);}
    });
    // A mobile interaction has one owner: TouchEvents when coordinates are
    // available, otherwise Safari GestureEvents. Never apply both streams.
    let single=null, pageDelta=0, pageFrame=0;
    function ownsPoint(x,y){
      if(!Number.isFinite(x)||!Number.isFinite(y))return false;
      const r=stage.getBoundingClientRect();
      return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
    }
    function touchGeometry(a,b){
      return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,span:Math.max(14,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))};
    }
    function cancel(e){if(e.cancelable)e.preventDefault();}
    function singleFrom(t,target,moved=false){
      const control=target instanceof Element&&target.closest('a,button');
      return {id:t.identifier,x:t.clientX,y:t.clientY,lastX:t.clientX,lastY:t.clientY,axis:null,moved,
        core:!moved&&!control&&pointsAtCore({clientX:t.clientX,clientY:t.clientY}),control};
    }
    function begin(g,source){
      const r=stage.getBoundingClientRect();
      single=null;
      pinch={source,span:g.span,branch,originX:r.left+r.width*.5,originY:r.top+r.height*.49};
      if(!branch){
        inspected=findNearest(g.x,g.y,null);
        aim(inspected);
      }else{
        interruptTransfer();
        wheelFlight=null;
        goal=depth;
      }
      aimX=aimY=0;
    }
    function steerTouch(change){
      if(!branch||!change)return;
      // Track the finger, not the queued destination, immediately on reversal.
      if((goal-depth)*change<0)goal=depth;
      mobileDrive=true;
      goal=clamp(goal+change,0,max);
      updateButtons();
      queue();
    }
    function zoomAt(g){
      if(!pinch||!Number.isFinite(g.span)||g.span<=0)return;
      const ratio=g.span/pinch.span;
      pinch.span=g.span;
      if(pinch.branch){
        if(pinch.branch===branch)steerTouch(Math.log2(ratio)*3.9);
      }else if(!branch){
        const x=g.x-pinch.originX,y=g.y-pinch.originY;
        const oldX=(pinch.lastX??x),oldY=(pinch.lastY??y);
        const zoom=clamp(nextZoom*ratio,1,2.55);
        const applied=zoom/nextZoom;
        const bounds=mapBounds(zoom);
        nextPanX=clamp(x-(oldX-nextPanX)*applied,-bounds.x,bounds.x);
        nextPanY=clamp(y-(oldY-nextPanY)*applied,-bounds.y,bounds.y);
        nextZoom=zoom;
        queue();
      }
      pinch.lastX=g.x-pinch.originX;pinch.lastY=g.y-pinch.originY;
    }
    function finishPinch(){
      if(!pinch)return;
      pinch=null;
      if(!branch&&nextZoom<1.035){nextZoom=1;nextPanX=nextPanY=0;inspected=null;queue();}
    }
    function startTouch(e){
      if(e.touches.length===1){
        const t=e.touches[0];
        single=ownsPoint(t.clientX,t.clientY)?singleFrom(t,e.target):null;
        return;
      }
      if(e.touches.length!==2){
        single=null;
        if(pinch)cancel(e);
        return;
      }
      const a=e.touches[0],b=e.touches[1];
      if(!pinch&&(!ownsPoint(a.clientX,a.clientY)||!ownsPoint(b.clientX,b.clientY))){single=null;return;}
      cancel(e);
      if(pinch?.source!=='touch')begin(touchGeometry(a,b),'touch');
    }
    function moveTouch(e){
      if(e.touches.length>=2){
        if(!pinch&&e.touches.length===2)startTouch(e);
        if(pinch){cancel(e);if(pinch.source==='touch'&&e.touches.length===2)zoomAt(touchGeometry(e.touches[0],e.touches[1]));}
        return;
      }
      if(!single||pinch||e.touches.length!==1)return;
      const t=e.touches[0];
      if(t.identifier!==single.id)return;
      const dx=t.clientX-single.x,dy=t.clientY-single.y;
      if(!single.axis&&Math.hypot(dx,dy)>8){
        single.axis=Math.abs(dx)>Math.abs(dy)*1.12?'x':'y';
        single.moved=true;
      }
      if(single.axis==='x'&&branch&&!single.control){
        cancel(e);
        steerTouch((single.lastX-t.clientX)/63);
      }else if(single.axis==='y'&&iosTouch){
        cancel(e);
        pageDelta+=single.lastY-t.clientY;
        if(!pageFrame)pageFrame=requestAnimationFrame(()=>{
          pageFrame=0;const top=pageDelta;pageDelta=0;
          if(top)window.scrollBy({top,behavior:'instant'});
        });
      }
      single.lastX=t.clientX;single.lastY=t.clientY;
    }
    function endTouch(e){
      if(e.type==='touchcancel'){finishPinch();single=null;return;}
      if(pinch){
        if(e.touches.length===1){
          const t=e.touches[0];
          finishPinch();
          single=singleFrom(t,null,true);
        }else if(!e.touches.length){finishPinch();single=null;}
        else if(pinch.source==='touch'&&e.touches.length===2){
          const g=touchGeometry(e.touches[0],e.touches[1]);
          pinch.span=g.span;pinch.lastX=g.x-pinch.originX;pinch.lastY=g.y-pinch.originY;
        }
        return;
      }
      if(e.touches.length)return;
      const t=e.changedTouches[0];
      if(single&&!single.moved&&t?.identifier===single.id&&Math.hypot(t.clientX-single.x,t.clientY-single.y)<=12){
        if(single.core&&pointsAtCore({clientX:t.clientX,clientY:t.clientY})){
          cancel(e);
          sendCorePulse(1.35);
        }else if(!branch&&single.control?.matches('[data-branch]')&&
          document.elementFromPoint(t.clientX,t.clientY)?.closest('[data-branch]')===single.control){
          cancel(e);
          if(select(single.control.dataset.branch,1.35,true))mobileDrive=true;
        }
      }
      single=null;
    }
    document.addEventListener('touchstart',startTouch,{capture:true,passive:false});
    document.addEventListener('touchmove',moveTouch,{capture:true,passive:false});
    for(const ev of ['touchend','touchcancel'])document.addEventListener(ev,endTouch,{capture:true,passive:false});
    function webkitPoint(e){
      const x=Number.isFinite(e.clientX)?e.clientX:Number.isFinite(e.pageX)?e.pageX-scrollX:NaN;
      const y=Number.isFinite(e.clientY)?e.clientY:Number.isFinite(e.pageY)?e.pageY-scrollY:NaN;
      if(ownsPoint(x,y))return {x,y,span:1};
      if(!(e.target instanceof Node&&stage.contains(e.target)))return null;
      const r=stage.getBoundingClientRect();
      return {x:r.left+r.width*.5,y:r.top+r.height*.49,span:1};
    }
    document.addEventListener('gesturestart',e=>{
      const g=webkitPoint(e);
      if(!pinch&&!g)return;
      cancel(e);
      if(!pinch){begin(g,'safari');pinch.center=g;}
    },{capture:true,passive:false});
    document.addEventListener('gesturechange',e=>{
      if(!pinch)return;
      cancel(e);
      if(pinch.source==='safari')zoomAt({...pinch.center,span:e.scale});
    },{capture:true,passive:false});
    document.addEventListener('gestureend',e=>{
      if(!pinch)return;
      cancel(e);
      if(pinch.source==='safari')finishPinch();
    },{capture:true,passive:false});
    inspect?.querySelector('.inspect-enter')?.addEventListener('click',()=>{if(inspected&&performance.now()>skipClick)select(inspected,1.35,true);});
    atlas.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey||!wheelArmed)return;
      const element=e.target instanceof Element?e.target:null;
      if(!element||!stage.contains(element)||element.closest('[data-page-scroll]'))return;
      // Only the flight field keeps wheel events at both limits.
      const bounds=stage.getBoundingClientRect();
      if(desktopPointer.matches){
        const lane=parseFloat(getComputedStyle(stage.querySelector('.atlas-lane')).width)||0;
        if(e.clientX<bounds.left+lane||e.clientX>bounds.right-lane)return;
      }
      e.preventDefault();
      if(Math.abs(e.deltaY)<Math.abs(e.deltaX)||e.deltaY===0)return;
      const movement=-delta(e,e.deltaY);
      if(pointsAtCore(e)){
        if(!branch)aim(null);else showAlternate(null);
        sendCorePulse(clamp(movement*.0106,-1.7,1.7));
        return;
      }
      if(!branch){
        if(movement>0){
          const id=findNearest(e.clientX,e.clientY,e.target);
          if(id&&select(id,.45,false,{x:e.clientX,y:e.clientY}))steerWheel(movement,true);
        }
      }else if(movement<0){
        interruptTransfer();
        if(!retreating){
          retreating=true;
          showAlternate(alternateAt(e),e);
        }
        steerWheel(movement);
      }else if(pendingRoute){
        pendingRoute.extra=Math.max(pendingRoute.extra,movement);
      }else{
        const nearMarked=alternate&&alternatePointer&&Math.hypot(e.clientX-alternatePointer.x,e.clientY-alternatePointer.y)<25;
        const id=alternateAt(e)||(nearMarked?alternate:null);
        if(id)turnToward(id,movement,e);
        else{
          retreating=false;
          showAlternate(null);
          steerWheel(movement);
        }
      }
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
      if(b.hasAttribute('data-reset')){interruptTransfer();wheelFlight=null;goal=0;stage.focus({preventScroll:true});queue();}
      else if(b.dataset.step)step(Number(b.dataset.step)*1.7);
    });
    if('ResizeObserver' in window)new ResizeObserver(skySize).observe(stage);
    else addEventListener('resize',skySize,{passive:true});
    reduced.addEventListener?.('change',()=>queue());
    skySize();
  }
  const depthSection=document.querySelector('.depth');
  const effects=[...document.querySelectorAll('.split,.steps li,.closing,.contact-copy,.contact-signal,.depth-content,.method>h2,.scroll-trace')];
  effects.forEach(el=>{el.classList.remove('reveal','go');el.classList.add('scroll-fx');});
  const sequences=[...document.querySelectorAll('.scroll-sequence')].map(el=>({
    el,paths:[...el.querySelectorAll('.seq-path :is(path,ellipse)')].map(shape=>{
      const length=shape.getTotalLength();
      shape.style.strokeDasharray=String(length);
      return {shape,length};
    })
  }));
  const svgNS='http://www.w3.org/2000/svg';
  const word='0101100001001111010101100100010101001110';
  const fibers=[...document.querySelectorAll('.fiber-route')].map((el,i)=>{
    const wire=el.querySelector('[data-fiber]');
    const stream=el.querySelector('.fiber-stream');
    const length=wire.getTotalLength();
    const points=Array.from({length:161},(_,n)=>wire.getPointAtLength(length*n/160));
    const xAt=y=>{
      let lo=0,hi=points.length-1;
      while(hi-lo>1){
        const mid=(hi+lo)>>1;
        if(points[mid].y<y)lo=mid;else hi=mid;
      }
      const a=points[lo],b=points[hi];
      return b.y-a.y<.01?b.x:ease(a.x,b.x,clamp((y-a.y)/(b.y-a.y),0,1));
    };
    const packets=Array.from({length:16},()=>{
      const group=document.createElementNS(svgNS,'g');
      const trail=document.createElementNS(svgNS,'line');
      const dot=document.createElementNS(svgNS,'circle');
      const bit=document.createElementNS(svgNS,'text');
      bit.setAttribute('y','-1.1');dot.setAttribute('r','1.55');
      group.append(trail,dot,bit);stream.append(group);
      return {group,trail,dot,bit};
    });
    return {el,xAt,packets,extra:i*101};
  });
  const web=document.querySelector('.fiber-web');
  // The pulse layer only paints viewport-sized cable segments. Even fast wheel input
  // never rerasterizes the entire tall SVG or restarts waves already on the cables.
  const fiberSource=web?.closest('.page-fibers');
  const fiberSurge=fiberSource?document.createElement('canvas'):null;
  const waveInk=fiberSurge?.getContext('2d',{alpha:true});
  let cableGeometry=[], cableDirty=true, canvasW=0,canvasH=0,canvasScale=1;
  if(fiberSurge){
    fiberSurge.className='page-fiber-surge';
    fiberSurge.setAttribute('aria-hidden','true');
    fiberSource.after(fiberSurge);
    if('ResizeObserver' in window)new ResizeObserver(()=>{cableDirty=true;}).observe(fiberSource);
    addEventListener('resize',()=>{cableDirty=true;},{passive:true});
  }
  function mapCables(){
    cableDirty=false;
    const paths=fiberSource.querySelectorAll('.wire-thread,.fiber-core,.fiber-return');
    const pageX=scrollX,pageY=scrollY;
    cableGeometry=[...paths].flatMap(path=>{
      const matrix=path.getScreenCTM(),length=path.getTotalLength();
      if(!matrix||!length)return [];
      const ink=getComputedStyle(path);
      const color=ink.getPropertyValue('--wire-ink').trim()||ink.getPropertyValue('--fiber-glow').trim()||'#cfeaff';
      const steps=Math.ceil(clamp(length*Math.max(Math.hypot(matrix.a,matrix.b),Math.hypot(matrix.c,matrix.d))/13,80,540));
      const points=Array.from({length:steps+1},(_,i)=>{
        const local=path.getPointAtLength(i/steps*length);
        const point=new DOMPoint(local.x,local.y).matrixTransform(matrix);
        return [point.x+pageX,point.y+pageY];
      });
      const segments=[];
      for(let i=1;i<points.length;i++){
        const [ax,ay]=points[i-1],[bx,by]=points[i];
        segments.push({ax,ay,bx,by,x:(ax+bx)/2,y:(ay+by)/2});
      }
      return [{color,segments,thin:path.classList.contains('fiber-return')||!!path.closest('.wire-branch')}];
    });
    fiberSurge.dataset.pulsePaths=String(cableGeometry.length);
  }
  let lastWavePaint=-Infinity;
  function paintPageWaves(now){
    waveFrame=0;
    if(!fiberSurge||!waveInk||!pageWaves.length)return;
    if(coarsePointer.matches&&now-lastWavePaint<30){waveFrame=requestAnimationFrame(paintPageWaves);return;}
    lastWavePaint=now;
    const minimal=reduced.matches;
    visibleWaves=pageWaves.map(w=>({...w,radius:minimal?510:34+(now-w.at)*2.02}))
      .filter(w=>minimal?now-w.at<285:w.radius<w.limit+140);
    pageWaves=visibleWaves;
    const screenW=innerWidth,screenH=innerHeight,scale=Math.min(devicePixelRatio||1,coarsePointer.matches?1.1:1.5);
    if(canvasW!==screenW||canvasH!==screenH||canvasScale!==scale){
      canvasW=screenW;canvasH=screenH;canvasScale=scale;
      fiberSurge.width=Math.ceil(screenW*scale);fiberSurge.height=Math.ceil(screenH*scale);
      waveInk.setTransform(scale,0,0,scale,0,0);cableDirty=true;
    }
    if(cableDirty&&pageWaves.length)mapCables();
    waveInk.clearRect(0,0,screenW,screenH);
    fiberSurge.classList.toggle('is-running',pageWaves.length>0);
    fiberSurge.dataset.pulseWaves=String(pageWaves.length);
    if(pageWaves.length){
      fiberSurge.style.setProperty('--surge-radius',px(visibleWaves.at(-1).radius));
      const left=scrollX,top=scrollY,bottom=top+screenH;
      const strengths=[.19,.40,.65,.95];
      for(const path of cableGeometry){
        const layers=strengths.map(()=>new Path2D());
        const used=strengths.map(()=>false);
        for(const s of path.segments){
          if(s.y<top-32||s.y>bottom+32)continue;
          let intensity=0;
          for(const pulse of visibleWaves){
            const dx=s.x-pulse.x,dy=s.y-pulse.y;
            const distance=Math.hypot(dx,dy);
            intensity=Math.max(intensity,(1-smooth(Math.abs(distance-pulse.radius)/73))*pulse.strength);
            if(intensity>.95)break;
          }
          if(intensity<.085)continue;
          const i=Math.min(3,Math.floor(intensity*4));
          layers[i].moveTo(s.ax-left,s.ay-top);layers[i].lineTo(s.bx-left,s.by-top);used[i]=true;
        }
        waveInk.strokeStyle=path.color;waveInk.shadowColor=path.color;
        waveInk.lineCap='round';
        for(let i=0;i<layers.length;i++){
          if(!used[i])continue;
          waveInk.globalAlpha=strengths[i]*(minimal?.38:1);
          waveInk.lineWidth=(path.thin?1.15:1.75)+i*.24;
          waveInk.shadowBlur=minimal||coarsePointer.matches?0:4+i*1.1;
          waveInk.stroke(layers[i]);
        }
      }
      waveInk.globalAlpha=1;
    }
    const age=now-corePulseAt;
    core?.style.setProperty('--core-pulse',unitless(Math.max(0,1-age/290)*.43));
    if(pageWaves.length)waveFrame=requestAnimationFrame(paintPageWaves);
  }
  let priorScroll=window.scrollY, scrollDirection=1, scrollPulseAt=performance.now();
  function paintFibers(vh,now=performance.now(),rectangles=null){
    const y=window.scrollY,diff=y-priorScroll;
    if(Math.abs(diff)>.05){scrollDirection=Math.sign(diff);scrollPulseAt=now;}
    priorScroll=y;
    const idle=Math.max(0,now-scrollPulseAt-200)*.028;
    const surges=reduced.matches?[]:visibleWaves;
    web?.style.setProperty('--wire-drive',unitless(-(y*.037+idle*.115)));
    for(let i=0;i<fibers.length;i++){
      const f=fibers[i], bounds=rectangles?rectangles[i]:f.el.getBoundingClientRect();
      if(bounds.bottom<0||bounds.top>vh||!bounds.width||!bounds.height)continue;
      const gx=96/bounds.width*(bounds.width<34?.88:1.04),gy=600/bounds.height;
      const spacing=bounds.width<34?155:208;
      // The light follows document travel, then gently resumes its idle drift.
      const drive=y*1.39+f.extra+idle;
      const first=Math.floor((-bounds.top-drive)/spacing)-1;
      for(let j=0;j<f.packets.length;j++){
        const {group,trail,dot,bit}=f.packets[j];
        const k=first+j;
        const local=drive+k*spacing;
        const screen=local+bounds.top;
        if(local<0||local>bounds.height||screen<-46||screen>vh+54){
          group.setAttribute('opacity','0');continue;
        }
        const py=local*gy, x=f.xAt(py);
        const ty=clamp(local-scrollDirection*(bounds.width<34?20:38),0,bounds.height)*gy;
        const tx=f.xAt(ty);
        const alpha=smooth(local/90)*smooth((bounds.height-local)/90);
        const bx=clamp(x+(x>63?-1:1)*6.8*gx,13,83);
        let near=0;
        for(const surge of surges){
          const distance=Math.hypot(bounds.left+x*bounds.width/96-surge.x,y+screen-surge.y);
          near=Math.max(near,1-smooth(Math.abs(distance-surge.radius)/84));
          if(near>.97)break;
        }
        group.classList.toggle('has-site-surge',near>.19);
        group.setAttribute('opacity',unitless(alpha*(.72+near*.28)));
        group.setAttribute('data-packet',String(k));
        trail.setAttribute('x1',x.toFixed(2));trail.setAttribute('y1',py.toFixed(2));
        trail.setAttribute('x2',tx.toFixed(2));trail.setAttribute('y2',ty.toFixed(2));
        dot.setAttribute('transform','translate('+x.toFixed(2)+' '+py.toFixed(2)+') scale('+gx.toFixed(3)+' '+gy.toFixed(3)+')');
        const digit=word[(k%word.length+word.length)%word.length];
        if(bit.textContent!==digit)bit.textContent=digit;
        bit.setAttribute('transform','translate('+bx.toFixed(2)+' '+py.toFixed(2)+') scale('+gx.toFixed(3)+' '+gy.toFixed(3)+')');
      }
    }
  }
  const orbitParts=nodes.map((node,i)=>{
    const line=lines.find(line=>line.dataset.route===node.dataset.branch);
    if(!line)return null;
    const hit=line.nextElementSibling;
    const diode=hit?.nextElementSibling;
    const burst=document.createElementNS(svgNS,'path');
    burst.setAttribute('class','orbit-light-burst');
    burst.setAttribute('pathLength','100');
    burst.style.setProperty('--tone',node.style.getPropertyValue('--tone'));
    const bits=document.createElementNS(svgNS,'text');
    bits.setAttribute('class','orbit-binary');
    bits.style.setProperty('--tone',node.style.getPropertyValue('--tone'));
    line.parentElement.append(burst,bits);
    const coordinates=getComputedStyle(node);
    const distance=Number(node.dataset.distance)||1;
    return {node,line,hit,diode,burst,bits,i,distance,orbit:'',
      bx:parseFloat(coordinates.getPropertyValue('--x')),by:parseFloat(coordinates.getPropertyValue('--y'))};
  }).filter(Boolean);
  function resizeOrbitOrigins(){
    for(const orbit of orbitParts){
      const xy=getComputedStyle(orbit.node);
      orbit.bx=parseFloat(xy.getPropertyValue('--x'));
      orbit.by=parseFloat(xy.getPropertyValue('--y'));
    }
  }
  addEventListener('resize',resizeOrbitOrigins,{passive:true});
  function paintOrbits(now,baseOnly=false,positionOnly=false){
    if(branch&&!baseOnly)return;
    const staticMode=reduced.matches;
    for(const orbit of orbitParts){
      const {node,line,hit,diode,burst,bits,i,bx,by,distance}=orbit;
      const phase=now*.00018*(1+i*.047)+i*1.7;
      const rx=bx-50,ry=by-49;
      // Near and far bodies move at different rates without tilting their labels.
      // Route wires use the very same projected coordinates as the buttons.
      const cameraDepth=staticMode||!desktopPointer.matches?0:clamp((1.39-distance)/.55,0,1)*.51;
      const dx=lookX*cameraDepth/sceneW*100,dy=lookY*cameraDepth/sceneH*100;
      const x=bx+(staticMode?0:rx*(Math.cos(phase)-1)*.025-ry*Math.sin(phase)*.078)+dx;
      const y=by+(staticMode?0:ry*(Math.cos(phase)-1)*.019+rx*Math.sin(phase)*.114)+dy;
      const sx=unitless(x),sy=unitless(y),path='M50 49L'+sx+' '+sy;
      if(orbit.orbit!==path){
        orbit.orbit=path;
        node.style.setProperty('--orbit-x',sx+'%');node.style.setProperty('--orbit-y',sy+'%');
        line.setAttribute('d',path);hit?.setAttribute('d',path);burst.setAttribute('d',path);
      }
      if(positionOnly)continue;
      burst.style.opacity='0';
      const k=(now/(30+i*3)+i*6)%100, along=staticMode?.5:.08+k*.0082;
      diode?.setAttribute('cx',unitless(ease(50,x,along)));diode?.setAttribute('cy',unitless(ease(49,y,along)));
      bits.setAttribute('x',unitless(ease(50,x,along)+.85));bits.setAttribute('y',unitless(ease(49,y,along)-.8));
      const letter=Math.floor(k/4)%28;
      const signal=word.slice(letter,letter+5);
      bits.textContent=staticMode?'':signal;
    }
  }
  function sendCorePulse(increment){
    const now=performance.now();
    corePulseAt=now;
    corePulseHeat=clamp(Math.abs(increment)*.44+.63,.67,1);
    const r=core.getBoundingClientRect(), site=fiberSource?.getBoundingClientRect();
    if(!fiberSurge||!site)return;
    const x=clamp(r.left+r.width/2,0,site.width),y=clamp(r.top+r.height/2+scrollY,0,site.height);
    const limit=Math.hypot(Math.max(x,site.width-x),Math.max(y,site.height-y));
    // Each wheel event launches a new wave; a later notch does not restart an older wave.
    pageWaves.push({at:now,x,y,limit,strength:corePulseHeat});
    if(pageWaves.length>28)pageWaves.shift(); // bounded for high-frequency trackpads
    fiberSurge.dataset.pulseSerial=String(++waveSerial);
    if(!waveFrame)waveFrame=requestAnimationFrame(paintPageWaves);
  }
  let pending=false;
  function paintScroll(){
    pending=false;
    if(reduced.matches){
      for(const seq of sequences){
        seq.lastP=undefined;
        seq.el.style.setProperty('--sequence','1');
        seq.el.style.setProperty('--sequence-x','0px');
        seq.el.style.setProperty('--sequence-rise','0px');
        for(const {shape} of seq.paths)shape.style.strokeDashoffset='0';
      }
      return;
    }
    const vh=innerHeight;
    // Read every animated section before writing transforms/SVG properties.
    const wireRects=fibers.map(f=>f.el.getBoundingClientRect());
    const sequenceRects=sequences.map(seq=>seq.el.getBoundingClientRect());
    const depthRect=depthSection?.getBoundingClientRect();
    const effectRects=effects.map(el=>el.getBoundingClientRect());
    paintFibers(vh,performance.now(),wireRects);
    for(let i=0;i<sequences.length;i++){
      const seq=sequences[i],r=sequenceRects[i];
      const p=Math.min(smooth((vh-r.top)/(vh*.43)),smooth(r.bottom/(vh*.45)));
      if(seq.lastP===p)continue;
      seq.lastP=p;
      seq.el.style.setProperty('--sequence',unitless(p));
      seq.el.style.setProperty('--sequence-x',px((p-.5)*Math.min(r.width*.75,710)));
      seq.el.style.setProperty('--sequence-rise',px((1-p)*42));
      for(const {shape,length} of seq.paths)shape.style.strokeDashoffset=String(length*(1-p));
    }
    if(depthRect){
      const rect=depthRect;
      depthSection.style.setProperty('--depth',unitless(clamp((vh*.65-rect.top)/(vh+rect.height),0,1)));
    }
    for(let i=0;i<effects.length;i++){
      const el=effects[i],r=effectRects[i];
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
  let atlasOnscreen=true;
  if(stage && 'IntersectionObserver' in window)new IntersectionObserver(([entry])=>{atlasOnscreen=entry.isIntersecting;}).observe(stage);
  setInterval(()=>{
    if(document.hidden||reduced.matches)return;
    const now=performance.now();
    if(atlasOnscreen&&!branch&&!dragging&&!pinch)paintOrbits(now);
    if(now-scrollPulseAt>200||pageWaves.length)paintFibers(innerHeight,now);
  },49);
  function refreshMotion(){paintOrbits(performance.now(),true);onScroll();}
  reduced.addEventListener?.('change',refreshMotion);
  addEventListener('resize',refreshMotion,{passive:true});
  refreshMotion();
})();
