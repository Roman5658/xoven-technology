(() => {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const atlas=document.querySelector('.atlas');
  const stage=atlas?.querySelector('.atlas-stage');
  const film=atlas?.querySelector('.atlas-film');
  const buttons=atlas?.querySelector('.atlas-buttons');
  const output=atlas?.querySelector('.atlas-readout');
  const live=atlas?.querySelector('.atlas-status');
  const nodes=[...(atlas?.querySelectorAll('[data-branch]')||[])];
  const max=9;
  let branch=null, aimed=null, depth=0, focusFrame=-1, frames=[], wheel=0, lastWheel=0, wheelDir=0, touch=null;
  function aim(id){
    if(branch)return;
    aimed=id;
    nodes.forEach(node=>node.classList.toggle('is-aimed',node.dataset.branch===id));
    atlas.querySelectorAll('[data-route]').forEach(line=>line.classList.toggle('is-aimed',line.dataset.route===id));
  }
  function show(){
    atlas.style.setProperty('--d',depth);
    atlas.classList.toggle('is-deep',depth>0);
    output.textContent=String(depth).padStart(2,'0')+' / '+String(max).padStart(2,'0');
    if(!branch) return;
    const index=Math.min(2,Math.floor((depth-1)/3));
    const local=(depth-1)/3;
    frames.forEach((frame,i)=>{
      const rel=i-local;
      const focus=i===index;
      frame.classList.toggle('is-current',focus);
      frame.inert=!focus;
      frame.setAttribute('aria-hidden',String(!focus));
      frame.style.setProperty('--stack',focus?4:2-i);
      if(focus){
        frame.style.setProperty('--fx','0px');
        frame.style.setProperty('--fy','0px');
        frame.style.setProperty('--fz', ((depth-1)%3)*45+'px');
        frame.style.setProperty('--fr','0deg');
        frame.style.setProperty('--frame-opacity','1');
      }else if(rel>0){
        frame.style.setProperty('--fx', (i%2===0?-1:1)*Math.min(24,rel*18)+'%');
        frame.style.setProperty('--fy',Math.min(25,rel*14)+'%');
        frame.style.setProperty('--fz',Math.max(-720,-rel*320-88)+'px');
        frame.style.setProperty('--fr', (i%2===0?-1:1)*4+'deg');
        frame.style.setProperty('--frame-opacity',String(Math.max(.12,.58-rel*.17)));
      }else{
        frame.style.setProperty('--fx', (i%2===0?-1:1)*Math.min(135,(-rel*42+45))+'%');
        frame.style.setProperty('--fy',-15+'%');
        frame.style.setProperty('--fz',Math.min(530,(-rel*180+230))+'px');
        frame.style.setProperty('--fr',(i%2===0?-1:1)*10+'deg');
        frame.style.setProperty('--frame-opacity','0');
      }
    });
    buttons.querySelector('[data-step="1"]').disabled=depth>=max;
    if(index!==focusFrame){
      focusFrame=index;
      live.textContent=frames[index].querySelector('h3')?.textContent||'';
    }
  }
  function select(id){
    const t=document.getElementById('path-'+id);
    if(!(t instanceof HTMLTemplateElement)||branch)return false;
    aim(id);
    branch=id;depth=1;focusFrame=-1;
    film.replaceChildren(t.content.cloneNode(true));
    frames=[...film.querySelectorAll('.story-frame')];
    atlas.style.setProperty('--ray',t.dataset.color);
    buttons.hidden=false;
    for(const node of nodes)node.setAttribute('aria-pressed',String(node.dataset.branch===id));
    show();
    return true;
  }
  function reset(restoreFocus=false){
    const prev=branch;
    branch=null;depth=0;focusFrame=-1;
    wheel=0;wheelDir=0;
    film.replaceChildren();frames=[];
    atlas.style.removeProperty('--ray');
    buttons.hidden=true;
    for(const node of nodes)node.setAttribute('aria-pressed','false');
    aim(null);show();live.textContent='';
    if(restoreFocus)nodes.find(n=>n.dataset.branch===prev)?.focus({preventScroll:true});
  }
  function step(dir){
    if(!branch || (dir>0&&depth>=max))return false;
    if(depth+dir<1){reset(stage.contains(document.activeElement)||atlas.contains(document.activeElement));return true;}
    depth+=dir;show();return true;
  }
  function delta(e){
    return e.deltaY*(e.deltaMode===1?17:e.deltaMode===2?170:1);
  }
  if(atlas&&stage&&nodes.length){
    atlas.hidden=false;
    for(const node of nodes){
      const id=node.dataset.branch;
      node.addEventListener('pointerenter',ev=>{if(ev.pointerType!=='touch')aim(id);});
      node.addEventListener('focus',()=>aim(id));
      node.addEventListener('click',()=>{if(select(id))stage.focus({preventScroll:true});});
    }
    stage.addEventListener('pointerover',e=>{if(!branch&&e.pointerType!=='touch'&&e.target instanceof Element)aim(e.target.closest('[data-branch]')?.dataset.branch||e.target.closest('[data-hit]')?.dataset.hit||null);});
    stage.addEventListener('pointerleave',()=>{if(!branch){aim(null);wheel=0;wheelDir=0;}});
    stage.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
      const d=delta(e),dir=Math.sign(d);
      if(!dir)return;
      const under=e.target instanceof Element?(e.target.closest('[data-branch]')?.dataset.branch||e.target.closest('[data-hit]')?.dataset.hit):null;
      if(!branch&&!(under&&dir>0))return;
      if(branch&&depth>=max&&dir>0)return;
      e.preventDefault();
      const now=performance.now();
      if(now-lastWheel>210||dir!==wheelDir)wheel=0;
      lastWheel=now;wheelDir=dir;wheel+=Math.abs(d);
      if(wheel<28)return;
      wheel=0;
      if(branch)step(dir);
      else if(under)select(under);
    },{passive:false});
    stage.addEventListener('keydown',e=>{
      if(e.defaultPrevented||!branch||e.target instanceof HTMLAnchorElement)return;
      if(e.key==='Escape'){e.preventDefault();reset(true);return;}
      if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(e.key)){
        e.preventDefault();step(e.key==='ArrowRight'||e.key==='ArrowDown'?1:-1);
      }
    });
    stage.addEventListener('pointerdown',e=>{
      if(e.pointerType!=='touch'||!branch||e.target instanceof Element&&e.target.closest('a,button'))return;
      touch={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
    });
    stage.addEventListener('pointermove',e=>{
      if(!touch||e.pointerId!==touch.id||touch.moved)return;
      const x=e.clientX-touch.x,y=e.clientY-touch.y;
      if(Math.abs(y)>30&&Math.abs(y)>Math.abs(x)){touch=null;return;}
      if(Math.abs(x)>39&&Math.abs(x)>Math.abs(y)*1.3){touch.moved=true;step(x<0?1:-1);}
    });
    for(const name of ['pointerup','pointercancel','pointerleave'])stage.addEventListener(name,()=>{touch=null;});
    buttons.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(b.hasAttribute('data-reset'))reset(true);
      else if(b.dataset.step)step(Number(b.dataset.step));
    });
    reset();
  }
  const rail=document.querySelector('.rail');
  if(rail){
    let timer=0, idleId=0;
    rail.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return;
      const d=delta(e),maxX=rail.scrollWidth-rail.clientWidth;
      if(!d||(d<0&&rail.scrollLeft<=1)||(d>0&&rail.scrollLeft>=maxX-1))return;
      e.preventDefault();
      cancelAnimationFrame(idleId);
      rail.classList.add('is-wheeling');
      rail.scrollLeft+=Math.sign(d)*Math.min(165,Math.abs(d)*.96);
      clearTimeout(timer);
      timer=setTimeout(()=>{idleId=requestAnimationFrame(()=>rail.classList.remove('is-wheeling'));},250);
    },{passive:false});
  }
  // Existing studio depth remains responsive after replacing the old hero canvas.
  const legacyDepth=document.querySelector('.depth');
  if(legacyDepth){
    let pending=false;
    const update=()=>{
      pending=false;
      const rect=legacyDepth.getBoundingClientRect();
      let p=(innerHeight*.63-rect.top)/(innerHeight+rect.height);
      legacyDepth.style.setProperty('--depth',reduced.matches?0:Math.min(1,Math.max(0,p)));
    };
    addEventListener('scroll',()=>{if(!pending){pending=true;requestAnimationFrame(update);}},{passive:true});
    addEventListener('resize',update,{passive:true});
    reduced.addEventListener?.('change',update);
    update();
  }
})();
