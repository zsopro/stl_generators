/**
 * Zárt kontúrhurkok követése, egymásba ágyazása és háromszögelése.
 * Közös alap a síkvágás zárókupakjaihoz és a színhatár menti belső felületekhez.
 * Nem függ böngészőtől, Three.js-től vagy a hívó modultól.
 */
import earcut from "./vendor/earcut.js";

const EPS = 1e-9;
const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

export function pointInPolygon2D(point, polygon) {
  let inside=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];
    if(((a[1]>point[1])!==(b[1]>point[1])) &&
      point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1]||EPS)+a[0]) inside=!inside;
  }
  return inside;
}
export function polygonArea2D(points){
  let area=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];area+=a[0]*b[1]-b[0]*a[1];}
  return area/2;
}
export function traceCutLoops(segments,tolerance){
  const key=p=>p.map(v=>Math.round(v/tolerance)).join(",");
  const vertices=new Map(),edges=new Map();
  for(const [a,b] of segments){
    const ka=key(a),kb=key(b);if(ka===kb)continue;
    vertices.set(ka,a);vertices.set(kb,b);
    const ek=ka<kb?ka+"|"+kb:kb+"|"+ka;
    edges.set(ek,[ka,kb]);
  }
  const adjacency=new Map();
  for(const [a,b] of edges.values()){
    if(!adjacency.has(a))adjacency.set(a,[]);if(!adjacency.has(b))adjacency.set(b,[]);
    adjacency.get(a).push(b);adjacency.get(b).push(a);
  }
  for(const [k,links] of adjacency)if(links.length!==2)throw new Error("A vágási kontúr nem zárt vagy elágazó; a vágósík pontosan egy meglévő élre eshet. Mozgasd kissé a vágósíkot.");
  const unused=new Set(edges.keys()),loops=[];
  while(unused.size){
    const first=[...unused][0],edge=edges.get(first),loop=[edge[0]];
    let previous=edge[0],current=edge[1];unused.delete(first);
    while(current!==loop[0]){
      loop.push(current);
      const nexts=adjacency.get(current),next=nexts[0]===previous?nexts[1]:nexts[0];
      const ek=current<next?current+"|"+next:next+"|"+current;
      if(!unused.has(ek)){if(next!==loop[0])throw new Error("A vágási kontúr követése megszakadt.");break;}
      unused.delete(ek);previous=current;current=next;
      if(loop.length>edges.size+1)throw new Error("A vágási kontúr követése ciklushibába futott.");
    }
    if(loop.length<3)throw new Error("A vágási kontúr háromnál kevesebb pontból áll.");
    loops.push(loop.map(k=>vertices.get(k)));
  }
  return loops;
}
export function buildCapGroups(loops,origin,u,v){
  const projected=loops.map(points=>points.map(p=>{const d=sub(p,origin);return [dot(d,u),dot(d,v)];}));
  const parents=projected.map((poly,i)=>{
    const sample=poly[0];let parent=-1,parentArea=Infinity;
    for(let j=0;j<projected.length;j++)if(i!==j&&Math.abs(polygonArea2D(projected[j]))>Math.abs(polygonArea2D(poly))&&pointInPolygon2D(sample,projected[j])){
      const area=Math.abs(polygonArea2D(projected[j]));if(area<parentArea){parent=j;parentArea=area;}
    }
    return parent;
  });
  const depth=projected.map((_,i)=>{let d=0,p=parents[i],guard=0;while(p!==-1&&guard++<projected.length){d++;p=parents[p];}return d;});
  const groups=[];
  for(let i=0;i<loops.length;i++)if(depth[i]%2===0){
    const holes=[];for(let j=0;j<loops.length;j++)if(parents[j]===i&&depth[j]===depth[i]+1)holes.push(j);
    groups.push({outer:i,holes});
  }
  return {projected,groups};
}

function distanceToSegment2D(p,a,b){
  const x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));
  return Math.hypot(p[0]-a[0]-x*t,p[1]-a[1]-y*t);
}
/** Egyenesre eső pontok kihagyása; a lista a megtartott pontok sorszámát adja. */
function keepCorners(ring,tolerance){
  const kept=ring.map((_,i)=>i);
  for(let i=0;i<kept.length&&kept.length>3;){
    const n=kept.length,p=ring[kept[i]],a=ring[kept[(i+n-1)%n]],b=ring[kept[(i+1)%n]];
    if(distanceToSegment2D(p,a,b)<=tolerance)kept.splice(i,1);else i++;
  }
  return kept;
}

/**
 * Gyűrűk (első: külső, többi: lyuk) háromszögelése úgy, hogy MINDEN kontúrpont és
 * kontúrél megmaradjon. Az earcut önmagában elhagyhat egy egyenesre eső pontokat,
 * ami a szomszédos hálóhoz illesztve rést (T-csatlakozást) hagyna.
 * @returns {number[]} pozitív körüljárású indexhármasok az összefűzött gyűrűkbe
 */
export function triangulateRings(rings,{tolerance=null}={}){
  const all=rings.flat();
  if(tolerance===null){
    let size=0;for(const k of [0,1]){let lo=Infinity,hi=-Infinity;for(const p of all){lo=Math.min(lo,p[k]);hi=Math.max(hi,p[k]);}size=Math.max(size,hi-lo);}
    tolerance=size*1e-6;
  }
  const flat=[],holes=[],ids=[],chains=[];let base=0;
  rings.forEach((ring,r)=>{
    if(r)holes.push(ids.length);
    const kept=keepCorners(ring,tolerance);
    kept.forEach((from,k)=>{
      flat.push(ring[from][0],ring[from][1]);ids.push(base+from);
      const to=kept[(k+1)%kept.length],chain=[];
      for(let i=(from+1)%ring.length;i!==to;i=(i+1)%ring.length)chain.push(base+i);
      if(chain.length)chains.push({from:base+from,to:base+to,chain});
    });
    base+=ring.length;
  });
  const triangles=[],raw=earcut(flat,holes,2);
  for(let t=0;t<raw.length;t+=3){
    const [a,b,c]=[ids[raw[t]],ids[raw[t+1]],ids[raw[t+2]]];
    triangles.push(polygonArea2D([all[a],all[b],all[c]])<0?[a,c,b]:[a,b,c]);
  }
  const edgeKey=(a,b)=>a<b?a+":"+b:b+":"+a,edges=new Map();
  const link=(tri,delta)=>{for(let e=0;e<3;e++){const k=edgeKey(tri[e],tri[(e+1)%3]);let set=edges.get(k);if(!set)edges.set(k,set=new Set());if(delta>0)set.add(tri);else set.delete(tri);}};
  const live=new Set(triangles);for(const tri of live)link(tri,1);
  for(const {from,to,chain} of chains){
    const owners=[...(edges.get(edgeKey(from,to))||[])];
    if(owners.length!==1)throw new Error("A kontúr nem háromszögelhető egyértelműen.");
    const tri=owners[0],e=[0,1,2].find(i=>edgeKey(tri[i],tri[(i+1)%3])===edgeKey(from,to)),apex=tri[(e+2)%3];
    const path=tri[e]===from?[from,...chain,to]:[to,...chain.slice().reverse(),from];
    link(tri,-1);live.delete(tri);
    for(let i=0;i+1<path.length;i++){const part=[path[i],path[i+1],apex];live.add(part);link(part,1);}
  }
  // Delaunay-átfordítás: megszünteti a nulla területű és tűszerű lapokat (pl. amikor
  // egy lyuk sarka pontosan egy átlóra esik); a kontúréleket nem érinti.
  const area=t=>polygonArea2D([all[t[0]],all[t[1]],all[t[2]]]),angle=(o,p,q)=>{
    const x=[all[p][0]-all[o][0],all[p][1]-all[o][1]],y=[all[q][0]-all[o][0],all[q][1]-all[o][1]];
    return Math.abs(Math.atan2(x[0]*y[1]-x[1]*y[0],x[0]*y[0]+x[1]*y[1]));};
  const queue=[...edges.keys()];
  for(let step=0,limit=queue.length*30;queue.length&&step<limit;step++){
    const key=queue.pop(),owners=[...(edges.get(key)||[])];if(owners.length!==2)continue;
    const [t,o]=owners,e=[0,1,2].find(i=>edgeKey(t[i],t[(i+1)%3])===key),a=t[e],b=t[(e+1)%3],c=t[(e+2)%3],d=o.find(v=>v!==a&&v!==b);
    if(d===undefined||c===d||angle(c,a,b)+angle(d,a,b)<=Math.PI+1e-9)continue;
    const next=[[c,a,d],[d,b,c]];
    if(next.some(n=>area(n)<=tolerance*tolerance)||edges.get(edgeKey(c,d))?.size)continue;
    for(const old of owners){link(old,-1);live.delete(old);}
    for(const n of next){link(n,1);live.add(n);}
    queue.push(edgeKey(a,c),edgeKey(c,b),edgeKey(b,d),edgeKey(d,a));
  }
  const border=new Set();base=0;
  for(const ring of rings){for(let i=0;i<ring.length;i++)border.add(edgeKey(base+i,base+(i+1)%ring.length));base+=ring.length;}
  let open=0;
  for(const [key,owners] of edges){
    if(!owners.size)continue;
    if(owners.size>2||(owners.size===1)!==border.has(key))throw new Error("A kontúr önmetsző vagy elfajult; nem zárható le hézagmentesen.");
    if(owners.size===1)open++;
  }
  if(!live.size||open!==border.size)throw new Error("A kontúr háromszögelése hiányos.");
  return [...live].flat();
}
