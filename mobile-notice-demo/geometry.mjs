export const limit=(v,min,max)=>Math.min(max,Math.max(min,v));
export const turn=(a)=>Math.atan2(Math.sin(a),Math.cos(a));
export function pair(a,b){return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,a:Math.atan2(b.y-a.y,b.x-a.x),gap:Math.hypot(b.x-a.x,b.y-a.y)}}
export function size(w,h,a){return {x:Math.abs(w*Math.cos(a))+Math.abs(h*Math.sin(a)),y:Math.abs(w*Math.sin(a))+Math.abs(h*Math.cos(a))}}
export function fit(w,h,a,W,H){const b=size(w,h,a);return Math.min(1,Math.max(.32,Math.min((W-14)/b.x,(H-16)/b.y)))}
export function rotateAt(old,previous,next,k){
 const da=turn(next.a-previous.a), cos=Math.cos(da)*k,sin=Math.sin(da)*k, dx=old.x-previous.x,dy=old.y-previous.y;
 return {x:next.x+dx*cos-dy*sin,y:next.y+dx*sin+dy*cos,a:old.a+da,s:old.s*k};
}

export function pinch(current,previous,next){return limit(current * Math.max(12,next.gap)/Math.max(12,previous.gap),.55,2.4)}
