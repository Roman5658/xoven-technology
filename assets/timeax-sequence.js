(() => {
 const film=document.querySelector('.atlas-film');
 if(!film)return;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const mobile=matchMedia('(max-width: 730px)');
 const clamp=n=>Math.min(1,Math.max(0,n));
 const lerp=(a,b,t)=>a+(b-a)*t;
 const ease=(t,a,b)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)};
 const n=x=>Math.round(x*100)/100;
 const map={pl:{week:'Pn,Wt,Śr,Cz,Pt,So,Nd',month:'Kalendarz pracy',stamp:'Początek zmiany zapisany',tap:'Zbliż do karty',table:'Ewidencja czasu pracy',pay:'Rozliczenie wynagrodzeń'},ru:{week:'Пн,Вт,Ср,Чт,Пт,Сб,Вс',month:'Календарь смен',stamp:'Начало смены записано',tap:'Поднеси к карте',table:'Табель за месяц',pay:'Расчётный листок'},en:{week:'Mon,Tue,Wed,Thu,Fri,Sat,Sun',month:'Shift calendar',stamp:'Clock-in recorded',tap:'Hold near the card',table:'Monthly timesheet',pay:'Payslip'}};
 const lex=map[document.documentElement.lang]||map.en;
 const crop=(file,w,h,box,x,y,width,height)=>'<svg x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" viewBox="'+box+'" preserveAspectRatio="xMinYMid meet" overflow="hidden"><image href="./assets/timeax-'+file+'.webp" width="'+w+'" height="'+h+'" class="tx-ink"/></svg>';
 const cols=lex.week.split(',').map((day,i)=>{
  let cells='';
  for(let r=0;r<5;r++){
   const k=r*7+i,v=k>=1&&k<=31;
   cells+='<g><rect x="0" y="'+(r*38+37)+'" width="70" height="32" rx="8" fill="#163c3c" fill-opacity="'+(v?.40:.15)+'" stroke="#8efcda" stroke-opacity="'+(v?.29:.12)+'"/>'+(v?'<text class="tx-day" x="13" y="'+(r*38+59)+'">'+k+'</text>':'')+([1,2,3,4,7,8,9,10].includes(k)?'<circle cx="55" cy="'+(r*38+52)+'" r="3" fill="#5cfbb3"/>':'')+'</g>';
  }
  return '<g data-tx-col="'+i+'"><text class="tx-label" text-anchor="middle" x="35" y="23">'+day+'</text>'+cells+'</g>';
 }).join('');
 const svgMarkup=() => `<svg class="tx-stage" viewBox="0 0 1000 460" aria-hidden="true" focusable="false">
 <defs>
  <filter id="tx-screen-ink" color-interpolation-filters="sRGB" x="0%" y="0%" width="100%" height="100%">
   <feColorMatrix type="matrix" values="0 0 0 0 .70  0 0 0 0 .98  0 0 0 0 .91  -.2126 -.7152 -.0722 0 1"/>
   <feComponentTransfer><feFuncA type="table" tableValues="0 .015 .21 .53 .77 .96 1"/></feComponentTransfer>
  </filter>
  <linearGradient id="tx-holder" x2=".95" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#30373d"/><stop offset=".48" stop-color="#151e26"/><stop offset="1" stop-color="#0a1119"/></linearGradient>
  <linearGradient id="tx-phone" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#171d2d"/><stop offset=".47" stop-color="#102636"/><stop offset="1" stop-color="#123630"/></linearGradient>
  <radialGradient id="tx-halo"><stop offset=".52" stop-color="#17fbe0" stop-opacity=".36"/><stop offset="1" stop-color="#17fbe0" stop-opacity="0"/></radialGradient>
  <linearGradient id="tx-wave"><stop stop-color="#00baff" stop-opacity="0"/><stop offset=".32" stop-color="#3bdeff"/><stop offset=".68" stop-color="#66ffab"/><stop offset="1" stop-color="#1affb8" stop-opacity="0"/></linearGradient>
  <linearGradient id="tx-edge"><stop stop-color="#82ffd9" stop-opacity="0"/><stop offset=".48" stop-color="#90ffd4" stop-opacity=".8"/><stop offset="1" stop-color="#82ffd9" stop-opacity="0"/></linearGradient>
  <clipPath id="tx-card-clip"><rect x="31" y="58" width="210" height="136" rx="13"/></clipPath>
 </defs>
 <g data-tx-cal class="tx-floating">
  <g data-tx-heading>
   <path d="M0 53H520" stroke="url(#tx-edge)" opacity=".55"/>
   <text class="tx-label" x="0" y="8">TIMEAX / 01</text>
   <text class="tx-title" x="0" y="42">${lex.month}</text>
   ${crop('calendar',1180,694,'40 160 286 106',343,-5,180,66)}
  </g>
  <g data-tx-grid>${cols}
   <g data-tx-marker><rect x="412.5" y="75" width="70" height="32" rx="8" fill="#42ffae" fill-opacity=".29" stroke="#92ffbe" stroke-width="2"/><circle cx="469.5" cy="91" r="5" fill="#9dffd0"/></g>
  </g>
 </g>
 <g data-tx-holder class="tx-floating">
  <ellipse cx="145" cy="124" rx="205" ry="183" fill="url(#tx-halo)"/>
  <rect x="11" y="8" width="260" height="242" rx="43" fill="#060d17" stroke="#32f3da" stroke-opacity=".50" stroke-width="2"/>
  <rect x="0" y="0" width="260" height="238" rx="41" fill="url(#tx-holder)" stroke="#717e80" stroke-width="2"/>
  <rect x="13" y="13" width="234" height="211" rx="32" fill="none" stroke="#465b62" stroke-opacity=".48"/>
  <rect x="30" y="57" width="212" height="139" rx="14" fill="#031018" stroke="#527c7e" stroke-width="1.5"/>
  <g clip-path="url(#tx-card-clip)">
   <path d="M16 123C97 36 123 143 163 145S220 112 256 100M12 133C93 48 127 153 165 154S224 119 262 100" fill="none" stroke="url(#tx-wave)" stroke-width="12" opacity=".14"/>
   <path d="M16 123C97 36 123 143 163 145S220 112 256 100M12 133C93 48 127 153 165 154S224 119 262 100" fill="none" stroke="url(#tx-wave)" stroke-width="2.3"/>
   <path d="M60 175Q124 199 170 175T255 149" fill="none" stroke="url(#tx-wave)" stroke-width="11" opacity=".17"/>
   <path d="M60 175Q124 199 170 175T255 149" fill="none" stroke="url(#tx-wave)" stroke-width="2"/>
  </g>
  <text class="tx-device-name" x="86" y="139">Timeax</text>
  <path d="M211 83q7 8 0 16m5-20q10 12 0 24m5-28q13 16 0 32" fill="none" stroke="#bdfff5" stroke-width="2" stroke-linecap="round"/>
  <path d="M29 117h9v39h-9q-5 0-5-5v-29q0-5 5-5m213 0h-9v39h9q5 0 5-5v-29q0-5-5-5" fill="#586066"/>
 </g>
 <path data-tx-link d="M180 190C310 178 297 290 425 275C520 261 548 140 672 165" fill="none" stroke="#68fbd4" stroke-width="1.6" stroke-dasharray="4 10"/>
 <g data-tx-rings fill="none" stroke="#a9ffe3" stroke-width="1.5">
  <ellipse cx="0" cy="0" rx="65" ry="38"/><ellipse cx="0" cy="0" rx="94" ry="58" opacity=".65"/><ellipse cx="0" cy="0" rx="123" ry="77" opacity=".35"/>
 </g>
 <g data-tx-phone class="tx-floating">
  <rect x="6" y="4" width="171" height="295" rx="28" fill="#060b17" stroke="#526279" stroke-width="2"/>
  <rect width="171" height="295" rx="28" fill="#080f1c" stroke="#9eaaa9" stroke-width="2"/>
  <rect x="7" y="8" width="157" height="279" rx="23" fill="url(#tx-phone)" stroke="#688691" stroke-opacity=".55"/>
  <path d="M14 210Q76 255 156 208M14 218Q76 263 156 216" fill="none" stroke="url(#tx-wave)" stroke-width="1.5"/>
  <rect x="58" y="17" width="55" height="12" rx="6" fill="#050911"/>
  <text class="tx-device-name" x="86" y="74" text-anchor="middle">Timeax</text>
  <g data-tx-wait>
   <circle cx="86" cy="121" r="28" fill="#1e8268" fill-opacity=".45" stroke="#94ffde"/>
   <path d="M78 113q6 8 0 16m7-21q9 13 0 26m7-32q12 18 0 36" fill="none" stroke="#dfdefe" stroke-width="2.4" stroke-linecap="round"/>
  </g>
  <g data-tx-ok>
   <circle cx="86" cy="121" r="28" fill="#31d883" stroke="#b3ffe2"/>
   <path d="M74 122l9 9 15-18" fill="none" stroke="#f8fffd" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <text data-tx-clock class="tx-clock" x="86" y="185" text-anchor="middle">06:00</text>
  <rect x="60" y="269" width="52" height="4" rx="2" fill="#e1fff6"/>
 </g>
 <g data-tx-feedback><path d="M-245 34H245" stroke="url(#tx-edge)" opacity=".68"/><text class="tx-status" data-tx-ready x="0" y="20">${lex.tap}</text><text class="tx-status" data-tx-stamped x="0" y="20">${lex.stamp} · 06:00</text></g>
 <g data-tx-table>
  <text class="tx-label" x="0" y="5">TIMEAX / 03</text><text class="tx-title" x="0" y="43">${lex.table}</text>
  <path d="M0 66H540M0 112H540M0 159H540M0 207H540M0 254H540" stroke="url(#tx-edge)" opacity=".7"/>
  ${crop('timesheet',1180,648,'35 334 1110 270',0,79,540,184)}
  <path d="M0 280H278" stroke="#69ffbe" opacity=".35"/>
  <text class="tx-pill" x="0" y="308">06:00 → 14:00</text>
 </g>
 <g data-tx-pay>
  <text class="tx-title" x="0" y="44">${lex.pay}</text>
  <path d="M0 66H370M0 256H370" stroke="url(#tx-edge)" opacity=".65"/>
  ${crop('payslip',960,645,'71 345 835 205',0,87,355,152)}
  <path d="M0 280H230" stroke="#69ffbe" opacity=".35"/>
  <path d="M6 306l8 8 15-18" fill="none" stroke="#adffcb" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <text class="tx-pill" x="48" y="314">2 135,63 zł</text>
 </g>
 </svg>`;
 let branch, styleObserver, draw;
 const attr=(e,key,value)=>{const v=String(value);if(e.getAttribute(key)!==v)e.setAttribute(key,v)};
 const op=(e,a)=>{const v=n(a);attr(e,'opacity',v);const display=v?'inline':'none';attr(e,'display',display)};
 const tr=(e,x,y,s=1,r=0)=>attr(e,'transform',`translate(${n(x)} ${n(y)}) rotate(${n(r)}) scale(${n(s)})`);
 function refresh(){
  const next=film.querySelector('.film-deck[data-project="timeax"]');
  if(next===branch)return;
  styleObserver?.disconnect();draw=null;branch=next;
  if(!branch)return;
  const scene=branch.querySelector('.tx-scene');
  if(!scene)return;
  scene.innerHTML=svgMarkup();
  const pick=key=>scene.querySelector('[data-tx-'+key+']');
  const cols=[...scene.querySelectorAll('[data-tx-col]')];
  const cal=pick('cal'),head=pick('heading'),grid=pick('grid'),mark=pick('marker');
  const holder=pick('holder'),phone=pick('phone'),rings=pick('rings'),link=pick('link'),wait=pick('wait'),ok=pick('ok');
  const clock=pick('clock'),feedback=pick('feedback'),ready=pick('ready'),stamped=pick('stamped'),table=pick('table'),pay=pick('pay');
  let last='';
  draw=()=>{
   const p=clamp(Number(branch.style.getPropertyValue('--branch-progress'))||0);
   const compact=mobile.matches,r=reduce.matches;
   const key=p+'|'+compact+'|'+r;if(last===key)return;last=key;
   // All movement is derived from depth; reversing the wheel reverses the sequence, including the clock-in.
   const t=r?(p<1/3?.26:p<2/3?.638:.98):p;
   attr(scene,'data-phase',t<.30?'assemble':t<.557?'approach':t<.667?'scan':'summary');
   const come=ease(t,0,.055), shift=ease(t,.287,.405), leave=ease(t,.657,.79), report=ease(t,.663,.85);
   const mount=ease(t,.293,.407), bring=ease(t,.367,.453), near=ease(t,.424,.567), touched=ease(t,.559,.598);
   const recoil=ease(t,.590,.666), sweep=ease(t,.555,.651);
   const form=ease(t,.02,.165);
   const flyX=[-97,-52,-18,36,55,91,137],flyY=[-67,104,-103,62,-88,99,-54],flyR=[-11,13,-8,16,-14,9,14];
   tr(cal,lerp(compact?200:240,compact?54:100,shift),lerp(compact?80:97,compact?149:92,shift)-leave*35,lerp(compact?1.13:1,compact?.74:.76,shift)-leave*.12);
   op(cal,come*(1-leave)*(1-shift*.06));tr(head,0,-38*(1-form));op(head,Math.max(.15,form));
   tr(grid,0,66);cols.forEach((g,i)=>{const a=ease(t,.025+i*.010,.214+i*.009), rev=1-a;
    tr(g,i*82.5+rev*flyX[i],rev*flyY[i],lerp(.72,1,a),rev*flyR[i]);op(g,.28+.72*a);
   });
   op(mark,ease(t,.589,.648));tr(mark,0,0);
   const holderX=compact?636:650,holderY=compact?83:87,hscale=compact?1.06:1.04;
   tr(holder,holderX+(1-mount)*118+leave*64,holderY-(1-mount)*42-leave*29,hscale*(.86+.14*mount),-5*(1-mount)-2);
   op(holder,mount*(1-leave));
   const startX=compact?402:455, endX=holderX+(compact?-7:7);
   tr(phone,lerp(startX,endX,near)+recoil*83,lerp(280,holderY+(compact?44:62),near)+recoil*54,(compact?1.18:1.02)*lerp(.84,.86,near),-19+near*22+recoil*5);
   op(phone,bring*(1-leave));op(wait,1-touched);op(ok,touched);op(clock,touched);
   const ringOpacity=ease(t,.552,.575)*(1-ease(t,.619,.668));
   tr(rings,holderX+120,holderY+127,.45+sweep*.98);op(rings,r?0:ringOpacity);
   op(link,r?0:ringOpacity*.7);attr(link,'stroke-dashoffset',n(-sweep*50));
   tr(feedback,compact?671:686,compact?436:427);op(feedback,bring*(1-leave));op(ready,1-touched);op(stamped,touched);
   tr(table,lerp(73,116,report),lerp(153,89,report),compact?.90:1);op(table,report);
   const final=ease(t,.738,.93);
   tr(pay,lerp(696,compact?605:674,final),lerp(147,compact?100:100,final),compact?.96:.92);op(pay,final);
  };
  styleObserver=new MutationObserver(draw);styleObserver.observe(branch,{attributes:true,attributeFilter:['style']});
  draw();
 }
 new MutationObserver(refresh).observe(film,{childList:true});
 reduce.addEventListener('change',()=>draw?.());
 mobile.addEventListener('change',()=>draw?.());
 refresh();
})();
