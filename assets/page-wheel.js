(() => {
  const fine=matchMedia('(hover:hover) and (pointer:fine)');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0,last=0,target=0,position=0,lastWritten=0,velocity=0,lastInput=0,direction=0;
  function stop(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;last=0;velocity=0;direction=0;
  }
  function paint(now){
    frame=0;
    const dt=last?Math.min(26,Math.max(1,now-last)):16;
    last=now;
    // Trust native scrolling/anchors if something else moved the document.
    if(Math.abs(scrollY-lastWritten)>4){stop();return;}
    const amount=target-position;
    if(Math.abs(amount)<.42&&Math.abs(velocity)<.035){
      window.scrollTo({top:target,behavior:'instant'});
      lastWritten=scrollY;last=0;velocity=0;direction=0;return;
    }
    // A critically damped response starts softly and carries the current rate
    // through consecutive wheel notches. The target still holds their exact distance.
    const coast=Math.min(1,Math.max(0,(now-lastInput-28)/135));
    const omega=.025;
    const glideDt=dt*(1-.51*coast*coast*(3-2*coast));
    const offset=-amount;
    const impulse=velocity+omega*offset;
    const decay=Math.exp(-omega*glideDt);
    const advanced=(offset+impulse*glideDt)*decay;
    velocity=(velocity-omega*impulse*glideDt)*decay;
    position=(Math.sign(advanced)!==Math.sign(offset))?target:target+advanced;
    window.scrollTo({top:position,behavior:'instant'});
    lastWritten=scrollY;
    frame=requestAnimationFrame(paint);
  }
  function innerScroll(element,direction){
    for(let node=element;node instanceof Element&&node!==document.body;node=node.parentElement){
      if(node.matches('input,textarea,select,[contenteditable="true"],[data-native-wheel]'))return true;
      if(node.scrollHeight>node.clientHeight+3&&/^(auto|scroll|overlay)$/.test(getComputedStyle(node).overflowY)
        &&(direction>0?node.scrollTop+node.clientHeight<node.scrollHeight-2:node.scrollTop>1))return true;
    }
    return false;
  }
  addEventListener('wheel',e=>{
    if(e.defaultPrevented){stop();return;} // the atlas owns this particular event
    if(!fine.matches||reduce.matches||!e.cancelable||e.ctrlKey||e.metaKey||e.shiftKey||!e.deltaY||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return;
    // High-resolution gestures are already paced by the OS. Smooth coarse wheel notches only.
    if(!frame&&!e.deltaMode&&(Math.abs(e.deltaY)<18||Math.abs(e.deltaY%1)>.001))return;
    if(innerScroll(e.target,e.deltaY)){stop();return;}
    const amount=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
    const bottom=Math.max(0,document.documentElement.scrollHeight-innerHeight);
    const y=scrollY;
    if(!frame||Math.abs(y-lastWritten)>4){position=y;target=y;lastWritten=y;last=0;velocity=0;}
    const sign=Math.sign(amount);
    // Drop remaining distance when a notch reverses, even if the new notch
    // would otherwise be smaller than the old backlog.
    if(direction&&sign!==direction){target=position=y;lastWritten=y;velocity=0;}
    const next=Math.max(0,Math.min(bottom,target+amount));
    if(!frame&&next===y)return;
    if(Math.sign(next-position)!==Math.sign(target-position))velocity=0;
    target=next;lastInput=performance.now();direction=sign;
    e.preventDefault();
    if(!frame)frame=requestAnimationFrame(paint);
  },{passive:false});
  addEventListener('pointerdown',stop,{passive:true,capture:true});
  addEventListener('touchstart',stop,{passive:true});
  addEventListener('keydown',stop,{passive:true});
  addEventListener('hashchange',stop,{passive:true});
  reduce.addEventListener?.('change',stop);
})();
