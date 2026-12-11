(() => {
  const film = document.querySelector('.atlas-film');
  if (!film) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = n => Math.max(0, Math.min(1, n));
  const ease = n => { n = clamp(n); return n * n * (3 - 2 * n); };
  const time = (t, start, end) => ease((t - start) / (end - start));
  const lerp = (a, b, t) => a + (b - a) * t;
  const coords = points => points.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ');
  const get = (parent, css) => parent.querySelector(css);
  // A shared irregular grid is projected onto the photographed sheet under the pen.
  const source = [[128,742], [685,746], [493,828], [43,824]];
  const paperAt = (u, v) => source[0].map((a,i) => lerp(lerp(a,source[1][i],u),lerp(source[3][i],source[2][i],u),v));
  const split = [0,.222,.472,.710,1], jag = [0,.075,-.065,.095,0];
  const screenAt = (u,v) => [216+767.5*u,72+371*v];
  // Each exploded coordinate is visited before the geometry locks into its screen tile.
  const accents = [
    [330,404,-32,1.34],[482,326,31,1.28],[661,370,-17,1.51],[825,318,33,1.38],
    [424,575,35,1.26],[600,529,-27,1.44],[749,535,38,1.23],[929,472,-32,1.39],
  ];
  let deck, observer, draw;
  function refresh() {
    const next = get(film, '.film-deck[data-project="automation"] > .automation-morph');
    if (next === deck) return;
    if (observer) observer.disconnect();
    draw = null;
    deck = next;
    if (!deck) return;
    const branch = deck.parentElement;
    const writer=get(deck,'.auto-morph-writer'), sheet=get(deck,'.auto-morph-whole-sheet');
    const display=get(deck,'.auto-morph-display'), draft=get(deck,'.auto-morph-draft');
    const rest=get(deck,'.auto-morph-rest'), foot=get(deck,'.auto-morph-foot');
    const letters=[...deck.querySelectorAll('[data-auto-text]')].map(e=>({e,text:[...e.dataset.autoText]}));
    const shards=[...deck.querySelectorAll('[data-auto-shard]')].map((group,i)=>{
      const row=Math.floor(i/4), c=i%4, a=split[c],b=split[c+1];
      const top=row===0?0:.50, bottom=row===0?.50:1;
      const shape=[[a,top+(row?jag[c]:0)],[b,top+(row?jag[c+1]:0)],
                   [b,bottom+(row?0:jag[c+1])],[a,bottom+(row?0:jag[c])]];
      const origin=shape.map(p=>paperAt(...p));
      const target=[[c/4,row/2],[(c+1)/4,row/2],[(c+1)/4,(row+1)/2],[c/4,(row+1)/2]].map(p=>screenAt(...p));
      const center=origin[0].map((_,axis)=>origin.reduce((sum,p)=>sum+p[axis],0)/origin.length);
      const base = get(group,'.auto-shard-base'), texture = get(group,'.auto-shard-texture'), edge = get(group,'.auto-shard-edge');
      const detail = texture.querySelector('polygon');
      detail.setAttribute('clip-path','url(#auto-sheet-visible)');
      detail.setAttribute('points',coords(origin));
      return {group,base,texture,edge,origin,target,center,accent:accents[i]};
    });
    let last = null;
    draw = () => {
      const t = clamp(Number(branch.style.getPropertyValue('--branch-progress')) || 0);
      const stationary = reduced.matches;
      const id=t+'|'+stationary;
      if(id===last)return;
      last=id;
      const broken=stationary?(t>=1/3?1:0):time(t,.155,.176);
      const leaving=stationary?(t>=1/3?1:0):time(t,.213,.357);
      const assembled=stationary?(t>=1/3?1:0):time(t,.433,.487);
      const exiting=stationary?(t>=2/3?1:0):time(t,.636,.734);
      const resting=stationary?(t>=2/3?1:0):time(t,.663,.765);
      const writing=stationary?(assembled?1:0):time(t,.489,.59);
      const typed=writing*(1-exiting);
      sheet.style.opacity=String(1-broken);
      writer.style.opacity=String(1-leaving);
      writer.setAttribute('transform','translate('+(-leaving*47).toFixed(2)+' '+(leaving*16).toFixed(2)+')');
      display.style.opacity=String(assembled*(1-exiting));
      draft.style.opacity=String((stationary?assembled:time(t,.489,.521))*(1-exiting));
      rest.style.opacity=String(resting);
      rest.setAttribute('transform',stationary?'':('translate('+((1-resting)*32).toFixed(2)+' 0)'));
      foot.style.opacity=String(time(typed,.90,1));
      letters.forEach(({e,text},i)=>{
        const local=clamp(typed*3.2-i);
        const length=Math.floor(text.length*local);
        const value=text.slice(0,length).join('')+(local>0&&local<.99?' ▏':'');
        if(e.textContent!==value)e.textContent=value;
      });
      // The exact raster texture follows each shard while it lifts; then its geometry
      // changes to glass and ends as one of the monitor's eight neighboring tiles.
      shards.forEach(({group,base,texture,edge,origin,target,center,accent},i)=>{
        const lift=time(t,.173+i*.004,.273+i*.005);
        const collect=time(t,.284+i*.005,.427+i*.006);
        const glass=time(t,.239,.445);
        const reveal=(stationary?0:time(t,.158,.176))*(1-assembled);
        group.style.opacity=String(reveal);
        if(reveal<.001)return;
        const [cx,cy]=center,[ax,ay,tilt,zoom]=accent;
        const x=lerp(cx,ax,lift), y=lerp(cy,ay,lift);
        const angle=tilt*lift, radians=angle*Math.PI/180, cos=Math.cos(radians), sin=Math.sin(radians);
        const scale=lerp(1,zoom,lift);
        const lifted=origin.map(([ox,oy])=>[
          x+scale*((ox-cx)*cos-(oy-cy)*sin),y+scale*((ox-cx)*sin+(oy-cy)*cos)
        ]);
        const corners=lifted.map((p,j)=>p.map((a,k)=>lerp(a,target[j][k],collect)));
        const points=coords(corners);
        base.setAttribute('points',points);
        edge.setAttribute('points',points);
        const warmth=[241,219,206], neon=[155,159,238], depth=[49,54,104];
        const char=k=>Math.round(glass<.52?lerp(warmth[k],neon[k],glass/.52):lerp(neon[k],depth[k],(glass-.52)/.48));
        base.setAttribute('fill','rgb('+[0,1,2].map(char).join(',')+')');
        base.style.opacity=String(time(t,.16,.214));
        texture.style.opacity=String((1-time(collect,.05,.43))*(1-time(t,.281,.37)));
        texture.setAttribute('transform',`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${angle.toFixed(2)}) scale(${scale.toFixed(3)}) translate(${-cx} ${-cy})`);
        edge.style.opacity=String(time(t,.15,.22)*.88);
      });
    };
    observer=new MutationObserver(draw);
    observer.observe(branch,{attributes:true,attributeFilter:['style']});
    draw();
  }
  new MutationObserver(refresh).observe(film,{childList:true});
  if(reduced.addEventListener)reduced.addEventListener('change',()=>draw?.());
  refresh();
})();
