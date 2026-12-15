import {limit,turn,pair,size,fit,rotateAt,pinch} from './geometry.mjs?v=2';
const $=id=>document.getElementById(id);
const bell=$('bell'), notice=$('notice'), mask=$('mask'), layer=$('layer'), dashboard=$('dashboard'), coach=$('coach'), controls=$('controls'), card=$('float-card');
const captions={original:'Porównanie: na wąskim ekranie lewa krawędź powiadomienia jest ucięta.',gesture:'Dwa palce na wiadomości poruszają kartą. Dotknij, by otworzyć treść. Dwa złote uchwyty obracają cały panel.',wrap:'Treść zawija się i mieści w pionie, bez gestu i bez obracania telefonu.'};
let mode='gesture', previous, state, selected=null, pending=null, animated=false, timer, frame;
const points=new Map();
const panelPoints=new Map(), grips=[$('grip-a'),$('grip-b')];
let panelPose=null, panelPair=null, singleTouch=null, ignoreTap=0;
const details=$('details'), detailTitle=$('detail-title'), detailTime=$('detail-time'), detailText=$('detail-text'), detailExtra=$('detail-extra');
let detailTrigger=null;
const extra=[
 'Na spotkaniu omówimy plan działania, terminy i kolejne kroki. Przygotuj krótką listę pytań oraz materiały, które chcesz pokazać konsultantowi.',
 'Zajrzyj do podsumowania przed kolejną konsultacją. Zapisz tematy, do których chcesz wrócić, i sprawdź terminy w harmonogramie.',
 'Przed rozmową przygotuj pytania i sprawdź godzinę spotkania. Jeśli termin Ci nie odpowiada, skontaktuj się z organizatorem.'
];
function showDetails(entry,trigger){
 if(!entry||details.open)return;
 detailTitle.textContent=entry.querySelector('h3').textContent;
 detailTime.textContent=entry.querySelector('time').textContent.trim();
 detailText.textContent=entry.querySelector('p').textContent;
 detailExtra.textContent=extra[Number(entry.dataset.demoIndex)]??'';
 detailTrigger=trigger; stopCoach();
 details.showModal();
 $('detail-close').focus({preventScroll:true});
}
$('detail-close').addEventListener('click',()=>details.close());
details.addEventListener('close',()=>{if(!layer.hidden&&detailTrigger?.isConnected)detailTrigger.focus({preventScroll:true});detailTrigger=null;});
for(const [i,entry] of [...notice.querySelectorAll('.entry')].entries()){
 entry.dataset.demoIndex=i;entry.tabIndex=0;entry.setAttribute('role','button');entry.setAttribute('aria-haspopup','dialog');
}
const baseRect=()=>notice.getBoundingClientRect();
const viewport=()=>({w:document.documentElement.clientWidth,h:window.innerHeight});
const from=e=>({x:e.clientX,y:e.clientY});
function paint(){card.style.transform='translate3d('+(state.x-card.offsetWidth/2)+'px,'+(state.y-card.offsetHeight/2)+'px,0) rotate('+state.a+'rad) scale('+state.s+')'}
function stopCoach(){clearTimeout(timer);coach.hidden=true}
function guide(){
 stopCoach();
 const {w,h}=viewport(), rect=notice.querySelector('.entry').getBoundingClientRect();
 const left=Math.max(rect.left,dashboard.getBoundingClientRect().left);
 coach.hidden=false;
 coach.style.left=limit((left+rect.right-coach.offsetWidth)/2,16,Math.max(16,w-coach.offsetWidth-16))+'px';
 coach.style.top=limit((Math.max(0,rect.top)+Math.min(h,rect.bottom))/2-60,8,Math.max(8,h-185))+'px';
 timer=setTimeout(stopCoach,3350);
}
function panelPaint(){
 notice.style.transform='translate3d('+(panelPose.x-notice.offsetWidth/2)+'px,'+(panelPose.y-notice.offsetHeight/2)+'px,0) rotate('+panelPose.a+'rad) scale('+panelPose.s+')';
 mask.classList.remove('clipped');
}
function panelStart(){
 if(!panelPose){const r=baseRect();panelPose={x:r.left+r.width/2,y:r.top+r.height/2,a:0,s:1}}
}
function constrain(p,width,height){
 const {w,h}=viewport(), b=size(width,height,p.a), bx=b.x*p.s/2, by=b.y*p.s/2, usable=Math.max(150,h-59);
 p.x=limit(p.x,Math.min(w/2,54-bx),Math.max(w/2,w-54+bx));
 p.y=limit(p.y,Math.min(usable/2,48-by),Math.max(usable/2,usable-48+by));return p;
}
function layout(){
 if(layer.hidden)return;
 if(mode==='gesture'&&panelPose){constrain(panelPose,notice.offsetWidth,notice.offsetHeight);panelPaint();return}
 const {w,h}=viewport(), rect=dashboard.getBoundingClientRect(), br=bell.getBoundingClientRect(), wrap=mode==='wrap';
 notice.style.width=wrap?Math.min(398,w-24,rect.width)+'px':'398px';
 notice.style.maxHeight=wrap?Math.max(110,h-24)+'px':'';
 const nw=notice.offsetWidth, nh=notice.offsetHeight;
 const right=wrap?limit(br.right,12+nw,w-12):Math.min(rect.right-10,br.right-6);
 const y=limit(br.bottom+3,8,Math.max(8,h-nh-70));
 notice.style.transform='translate3d('+(right-nw)+'px,'+y+'px,0)';
 mask.style.setProperty('--clip-left',Math.max(0,rect.left)+'px');
 mask.style.setProperty('--clip-right',Math.max(0,w-rect.right)+'px');
 mask.classList.toggle('clipped',!wrap);
}
function restoreCard(){
 points.clear();previous=null;pending=null;state=null;singleTouch=null;selected?.classList.remove('lifted');selected=null;card.hidden=true;card.replaceChildren();
 if(!panelPair)layer.classList.remove('dragging');
}
function reset(){
 restoreCard();panelPose=null;panelPair=null;panelPoints.clear();
 layer.classList.remove('dragging');stopCoach();layout();
}
function select(value){mode=value;document.querySelectorAll('[data-mode][aria-pressed]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.mode===mode)));$('caption').textContent=captions[mode];if(!layer.hidden){layer.dataset.mode=mode;controls.hidden=mode!=='gesture';reset();maybeGuide()}}
function maybeGuide(){
 const {w,h}=viewport(), r=notice.getBoundingClientRect(), board=dashboard.getBoundingClientRect();
 if(mode==='gesture'&&!animated&&(r.left<board.left-2||r.right>board.right+2||r.bottom>h||r.right>w)){animated=true;guide()}
}
function open(){
 layer.hidden=false;layer.dataset.mode=mode;controls.hidden=mode!=='gesture';
 bell.setAttribute('aria-expanded','true');bell.setAttribute('aria-label','Zamknij powiadomienia');reset();maybeGuide();
}
function close(refocus=false){
 layer.hidden=true;reset();
 bell.setAttribute('aria-expanded','false');bell.setAttribute('aria-label','Otwórz powiadomienia');
 if(refocus)bell.focus();
}
for(const button of document.querySelectorAll('.modes button'))button.addEventListener('click',()=>select(button.dataset.mode));
bell.addEventListener('click',()=>layer.hidden?open():close());
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!layer.hidden&&!details.open){e.preventDefault();close(true)}});
document.addEventListener('pointerdown',e=>{if(layer.hidden||details.open||notice.contains(e.target)||card.contains(e.target)||controls.contains(e.target)||bell.contains(e.target)||e.target.closest('.modes'))return;close()});
$('close').addEventListener('click',()=>close(true));$('exit').addEventListener('click',()=>close(true));
function read(){ $('badge').hidden=true;$('unread').hidden=true;card.querySelector('.copied-unread')?.setAttribute('hidden',''); }
$('mark').addEventListener('click',read);
$('replay').addEventListener('click',()=>{reset();guide()});
$('reset').addEventListener('click',reset);
function bound(p){return constrain(p,card.offsetWidth,card.offsetHeight)}
function lift(entry){
 if(entry===selected&&!card.hidden)return;
 selected?.classList.remove('lifted');
 const {w}=viewport(), rect=entry.getBoundingClientRect(), clone=entry.cloneNode(true);
 const indicator=clone.querySelector('#unread');if(indicator){indicator.removeAttribute('id');indicator.className='copied-unread';}
 clone.classList.remove('lifted');clone.removeAttribute('tabindex');clone.removeAttribute('role');clone.removeAttribute('aria-haspopup');
 card.style.width=Math.max(145,Math.min(384,w-22,entry.offsetWidth+14))+'px';
 const hint=document.createElement('p');hint.id='return-hint';hint.textContent='Dotknij, aby otworzyć treść';
 card.replaceChildren(clone,hint);card.hidden=false;selected=entry;entry.classList.add('lifted');
 state={x:rect.left+rect.width/2,y:rect.top+rect.height/2,a:panelPose?.a??0,s:panelPose?.s??1};
 stopCoach();paint();
}
function chosen(){return selected??notice.querySelector('.entry')}
$('rotate').addEventListener('click',()=>{
 lift(chosen());state.a+=Math.PI/2;
 const {w,h}=viewport();state.x=w/2;state.y=(h-62)/2;state.s=fit(card.offsetWidth,card.offsetHeight,state.a,w,h-62);paint();
});
for(const [id,k] of [['smaller',1/1.22],['larger',1.22]])$(id).addEventListener('click',()=>{
 const first=!selected;lift(chosen());
 if(first){const {w,h}=viewport();state.x=w/2;state.y=(h-62)/2;}
 state.s=limit(state.s*k,.55,2.4);bound(state);paint();
});
function start(e){
 if(mode!=='gesture'||e.pointerType!=='touch'||points.size>=2||panelPoints.size)return;
 const entry=e.currentTarget===card?selected:e.target.closest('.entry');
 if(!entry||points.size>0&&entry!==pending)return;
 pending=entry;points.set(e.pointerId,from(e));e.currentTarget.setPointerCapture(e.pointerId);
 if(points.size===1){singleTouch={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,trigger:e.currentTarget===card?card:entry};}
 if(points.size===2){singleTouch=null;ignoreTap=performance.now()+450;previous=pair(...points.values());stopCoach();layer.classList.add('dragging');}
}
function move(e){
 if(!points.has(e.pointerId))return;points.set(e.pointerId,from(e));
 if(singleTouch?.id===e.pointerId&&Math.hypot(e.clientX-singleTouch.x,e.clientY-singleTouch.y)>9)singleTouch.moved=true;
 if(!previous||points.size!==2)return;
 const p=pair(...points.values()), d=Math.abs(turn(p.a-previous.a));
 if(d<.003&&Math.abs(p.gap-previous.gap)<.8&&Math.hypot(p.x-previous.x,p.y-previous.y)<.8)return;
 lift(pending);
 const scale=pinch(state.s,previous,p);
 state=bound(rotateAt(state,previous,p,scale/state.s));previous=p;paint();
}
function end(e){
 if(!points.has(e.pointerId))return;
 const tap=e.type==='pointerup'&&points.size===1&&singleTouch?.id===e.pointerId&&!singleTouch.moved&&Math.hypot(e.clientX-singleTouch.x,e.clientY-singleTouch.y)<=9?singleTouch:null;
 const entry=pending;
 if(previous||singleTouch?.moved||tap)ignoreTap=performance.now()+450;
 if(singleTouch?.id===e.pointerId)singleTouch=null;
 points.delete(e.pointerId);previous=null;if(!points.size)pending=null;layer.classList.remove('dragging');
 if(tap)showDetails(entry,tap.trigger);
}
function detailsAction(e){
 const entry=e.currentTarget===card?selected:e.target.closest('.entry');
 if(!entry)return;
 if(e.type==='keydown'){
   if(e.key!=='Enter'&&e.key!==' ')return;
   e.preventDefault();
 }else if(mode==='gesture'&&(e.pointerType==='touch'||(e.detail>0&&performance.now()<ignoreTap)))return;
 showDetails(entry,e.currentTarget===card?card:entry);
}
for(const t of [notice,card]){
 t.addEventListener('click',detailsAction);t.addEventListener('keydown',detailsAction);
}
for(const grip of grips){
 grip.addEventListener('pointerdown',e=>{
   if(mode!=='gesture'||e.pointerType!=='touch'||points.size||panelPoints.size>=2||[...panelPoints.values()].some(point=>point.handle===grip))return;
   panelPoints.set(e.pointerId,{...from(e),handle:grip});grip.setPointerCapture(e.pointerId);
   if(panelPoints.size===2){panelPair=pair(...panelPoints.values());stopCoach();layer.classList.add('dragging')}
 });
 grip.addEventListener('pointermove',e=>{
   const point=panelPoints.get(e.pointerId);if(!point)return;
   panelPoints.set(e.pointerId,{...from(e),handle:point.handle});if(!panelPair||panelPoints.size!==2)return;
   const next=pair(...panelPoints.values()), d=Math.abs(turn(next.a-panelPair.a));
   if(d<.003&&Math.abs(next.gap-panelPair.gap)<.8&&Math.hypot(next.x-panelPair.x,next.y-panelPair.y)<.8)return;
   panelStart();
   const a=panelPose.a+turn(next.a-panelPair.a), {w,h}=viewport();
   const max=fit(notice.offsetWidth,notice.offsetHeight,a,w,h-62);
   const ratio=Math.max(18,next.gap)/Math.max(18,panelPair.gap), scale=limit(panelPose.s*ratio,.55,max);
   panelPose=constrain(rotateAt(panelPose,panelPair,next,scale/panelPose.s),notice.offsetWidth,notice.offsetHeight);panelPair=next;panelPaint();
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(type,e=>{
   if(!panelPoints.has(e.pointerId))return;panelPoints.delete(e.pointerId);panelPair=null;layer.classList.remove('dragging');
 });
 grip.addEventListener('click',e=>{
   if(e.detail!==0)return;
   panelStart();const {w,h}=viewport();panelPose.a+=Math.PI/2;panelPose.x=w/2;panelPose.y=(h-62)/2;panelPose.s=fit(notice.offsetWidth,notice.offsetHeight,panelPose.a,w,h-62);
   panelPaint();
 });
}
for(const t of [notice,card]){
 t.addEventListener('pointerdown',start);t.addEventListener('pointermove',move);
 for(const name of ['pointerup','pointercancel','lostpointercapture'])t.addEventListener(name,end);
}
function adjust(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(!layer.hidden){layout();if(state){bound(state);paint()}}})}
addEventListener('resize',adjust,{passive:true});
addEventListener('scroll',()=>{if(!layer.hidden)adjust()},{passive:true});
