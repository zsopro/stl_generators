/**
 * Felületi régiókra (szín, anyag, kijelölés) osztott zárt háló térfogati felosztása.
 * A régióhatárok mentén belső felületeket hoz létre; a szomszédos testek ugyanazt a
 * belső felületet kapják ellentétes körüljárással, ezért hézag és átfedés nélkül illeszkednek.
 *
 * - "cut":   a határhurkokat feszítő felület a teljes testet átvágja;
 * - "inlay": a színes régió megadott mélységű betét, az alaptest megfelelő zsebet kap;
 * - "auto":  átvágás, ha érvényes és nem túl vékony testeket ad, különben betét.
 *
 * A művelet fail-closed: nem ellenőrizhető vagy önmetsző eredményt nem ad vissza.
 */
import { buildCapGroups, traceCutLoops, triangulateRings } from "./meshLoopCaps.js";
import { validateClosedTriangleMesh } from "./parametric3d/geometryValidation.js";
import { findFocusedIntersections } from "../quality_assessment_engine/adapters/meshSelfIntersectionAdapter.js";

export const REGION_PARTITION_STRATEGIES = Object.freeze(["auto","cut","inlay"]);
export const DEFAULT_INLAY_DEPTH_MM = 1.2;

const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n);};
const edgeKey=(a,b)=>a<b?a+":"+b:b+":"+a;
const flip=t=>[t[0],t[2],t[1]];

function weld(mesh){
  const map=new Map(),points=[],faces=[];
  const ids=Array.from({length:mesh.positions.length/3},(_,i)=>{
    const p=[0,1,2].map(k=>Number(mesh.positions[i*3+k])),key=p.map(v=>Math.round(v*1e6)).join(",");
    if(!map.has(key)){map.set(key,points.length);points.push(p);}
    return map.get(key);
  });
  for(let i=0;i<mesh.indices.length;i+=3)faces.push([ids[mesh.indices[i]],ids[mesh.indices[i+1]],ids[mesh.indices[i+2]]]);
  return {points,faces};
}
const facetArea=(points,t)=>Math.hypot(...cross(sub(points[t[1]],points[t[0]]),sub(points[t[2]],points[t[0]])))/2;
function signedVolume(points,faces){
  const o=points[faces[0][0]];
  return faces.reduce((s,t)=>{const [a,b,c]=t.map(i=>sub(points[i],o));return s+dot(a,cross(b,c));},0)/6;
}

function assignRegions(regions,faceCount){
  const owner=new Int32Array(faceCount).fill(-1);
  regions.forEach((r,i)=>r.faces.forEach(f=>{
    if(!Number.isInteger(f)||f<0||f>=faceCount)throw new RangeError("A régió nem létező háromszögre hivatkozik.");
    if(owner[f]>=0&&owner[f]!==i)throw new Error("Egy háromszög több régióhoz is tartozik; a térfogati bontás nem egyértelmű.");
    owner[f]=i;
  }));
  const list=[...regions];
  if(owner.includes(-1)){owner.forEach((o,f)=>{if(o<0)owner[f]=regions.length;});list.push({id:"region-rest",label:"Maradék test",faces:[]});}
  return {owner,list};
}
function surfaceComponents(faces,owner,points,edges){
  const seen=new Uint8Array(faces.length),out=[];
  for(let s=0;s<faces.length;s++)if(!seen[s]){
    const stack=[s],ids=[];seen[s]=1;
    while(stack.length){const f=stack.pop(),t=faces[f];ids.push(f);
      for(let e=0;e<3;e++)for(const n of edges.get(edgeKey(t[e],t[(e+1)%3])))if(!seen[n]){seen[n]=1;stack.push(n);}}
    const area=new Map();for(const f of ids)area.set(owner[f],(area.get(owner[f])||0)+facetArea(points,faces[f]));
    out.push({faces:ids,area,volume:signedVolume(points,ids.map(f=>faces[f]))});
  }
  return out;
}

/** Régiópáronként a közös határ hurkait feszítő, közösen használt vágófelület. */
function addCutSurfaces(ctx,parts){
  const {points,faces,owner,edges}=ctx,pairs=new Map();
  faces.forEach((t,f)=>{for(let e=0;e<3;e++){
    const a=t[e],b=t[(e+1)%3],g=edges.get(edgeKey(a,b)).find(n=>n!==f);
    if(owner[f]>=owner[g])continue;
    const key=owner[f]+":"+owner[g];if(!pairs.has(key))pairs.set(key,{r:owner[f],s:owner[g],edges:[]});
    pairs.get(key).edges.push([a,b]);
  }});
  for(const {r,s,edges:border} of pairs.values()){
    // A hurokkövető koordinátákat kap; a csúcsindexeket azonos objektumhivatkozás adja vissza.
    const idOf=new Map(points.map((p,i)=>[p,i]));
    const loops=traceCutLoops(border.map(([a,b])=>[points[a],points[b]]),1e-6);
    const planes=loops.map(loop=>{
      const c=[0,1,2].map(k=>loop.reduce((n,p)=>n+p[k],0)/loop.length);
      const normal=unit(loop.reduce((n,p,i)=>{const x=cross(sub(p,c),sub(loop[(i+1)%loop.length],c));return n.map((v,k)=>v+x[k]);},[0,0,0]));
      return {c,normal,flat:Math.max(...loop.map(p=>Math.abs(dot(sub(p,c),normal))))};
    });
    const tolerance=ctx.extent*1e-5,used=new Set();
    loops.forEach((_,i)=>{
      if(used.has(i))return;
      const base=planes[i],same=[i];used.add(i);
      if(base.flat<=tolerance)loops.forEach((loop,j)=>{if(!used.has(j)&&loop.every(p=>Math.abs(dot(sub(p,base.c),base.normal))<=tolerance)){used.add(j);same.push(j);}});
      const u=unit(cross(base.normal,Math.abs(base.normal[0])<0.8?[1,0,0]:[0,1,0])),v=cross(base.normal,u);
      const {projected,groups}=buildCapGroups(same.map(j=>loops[j]),base.c,u,v);
      for(const group of groups){
        const rings=[group.outer,...group.holes],ids=rings.flatMap(k=>loops[same[k]].map(p=>idOf.get(p)));
        const flat=triangulateRings(rings.map(k=>projected[k])),cap=[];
        for(let t=0;t<flat.length;t+=3)cap.push([ids[flat[t]],ids[flat[t+1]],ids[flat[t+2]]]);
        const directed=new Set(border.map(([a,b])=>a+">"+b));
        const along=cap.some(t=>[0,1,2].some(e=>directed.has(t[e]+">"+t[(e+1)%3])));
        parts[r].inner.push(...(along?cap.map(flip):cap));parts[s].inner.push(...(along?cap:cap.map(flip)));
      }
    });
  }
}

/** Befelé eltolt felület és oldalfalak: a nem alap régiók betétek, az alaptest zsebet kap. */
function addInlays(ctx,parts,depth,baseRegion){
  const {points,faces,owner,edges,components}=ctx,moved=new Map(),normals=new Map();
  faces.forEach(t=>{
    const n=unit(cross(sub(points[t[1]],points[t[0]]),sub(points[t[2]],points[t[0]])));
    t.forEach((id,k)=>{
      const a=unit(sub(points[t[(k+1)%3]],points[id])),b=unit(sub(points[t[(k+2)%3]],points[id]));
      if(!normals.has(id))normals.set(id,[]);normals.get(id).push([n,Math.acos(Math.max(-1,Math.min(1,dot(a,b))))]);
    });
  });
  const inside=id=>{
    if(moved.has(id))return moved.get(id);
    const list=normals.get(id),n=unit(list.reduce((s,[m,w])=>s.map((v,k)=>v+m[k]*w),[0,0,0]));
    // A mélység a szomszédos lapokra merőlegesen értendő, ezért éleknél hosszabb az eltolás.
    const lean=list.reduce((s,[m,w])=>s+dot(m,n)*w,0)/list.reduce((s,[,w])=>s+w,0),length=depth/Math.max(0.35,lean);
    points.push(points[id].map((x,k)=>x-n[k]*length));moved.set(id,points.length-1);return points.length-1;
  };
  const wall=(a,b)=>b<a?[[b,a,inside(a)],[b,inside(a),inside(b)]]:[[b,a,inside(b)],[a,inside(a),inside(b)]];
  for(const component of components){
    if(component.area.size<2)continue;
    const base=component.area.has(baseRegion)?baseRegion:[...component.area].sort((x,y)=>y[1]-x[1]||x[0]-y[0])[0][0];
    for(const f of component.faces){
      const t=faces[f],o=owner[f];
      if(o!==base){
        const floor=t.map(inside),n=x=>cross(sub(points[x[1]],points[x[0]]),sub(points[x[2]],points[x[0]]));
        if(dot(n(t),n(floor))<=0)throw new Error("A "+depth+" mm-es betétmélység nagyobb, mint amit a felület görbülete vagy részletessége megenged; adj meg kisebb mélységet.");
        parts[o].inner.push(flip(floor));parts[base].inner.push(floor);
      }
      for(let e=0;e<3;e++){
        const a=t[e],b=t[(e+1)%3],g=edges.get(edgeKey(a,b)).find(x=>x!==f);
        if(owner[g]!==o)parts[o].inner.push(...wall(a,b));
      }
    }
  }
}

function finishPart(ctx,part){
  const map=new Map(),positions=[],indices=[],all=[...part.outer.map(f=>ctx.faces[f]),...part.inner];
  for(const t of all)for(const id of t){
    if(!map.has(id)){map.set(id,map.size);positions.push(...ctx.points[id]);}
    indices.push(map.get(id));
  }
  const label=part.region.label||part.region.id,volume=signedVolume(ctx.points,all);
  if(!(volume>0))throw new Error("A(z) "+label+" régió belső felülete a testen kívülre esne.");
  let check;
  try{check=validateClosedTriangleMesh({positions,indices});}
  catch(error){throw new Error("A(z) "+label+" régió nem zárható szabályos testté: "+error.message);}
  if(part.inner.length){
    const focus=part.inner.map((_,i)=>part.outer.length+i),hits=findFocusedIntersections({positions,indices},focus);
    if(!hits.complete)throw new Error("A(z) "+label+" régió önmetszés-vizsgálata túl nagy; egyszerűsítsd a hálót.");
    if(hits.intersections)throw new Error("A(z) "+label+" régió belső felülete metszi a testet ("+hits.intersections+" háromszögpár).");
  }
  const outerArea=part.outer.reduce((s,f)=>s+facetArea(ctx.points,ctx.faces[f]),0);
  return {region:part.region,positions,indices,sourceFaces:part.outer,innerTriangleCount:part.inner.length,volumeMm3:check.volumeMm3,meanThicknessMm:volume/outerArea};
}

/**
 * @param mesh indexelt, zárt háló mm-ben
 * @param regions [{id,label,faces:number[]}]; a lefedetlen lapok külön maradék testet kapnak
 * @returns {{strategy,parts,sourceVolumeMm3,warnings}} a testek első lapjai a `sourceFaces` sorrendjében
 *          a forrásfelület lapjai, utánuk az új belső lapok következnek
 */
export function partitionMeshIntoSolids(mesh,regions,{strategy="auto",inlayDepthMm=DEFAULT_INLAY_DEPTH_MM,baseRegionId=null}={}){
  if(!REGION_PARTITION_STRATEGIES.includes(strategy))throw new Error("Ismeretlen térfogati bontási eljárás: "+strategy+".");
  const depth=Number(inlayDepthMm);
  if(!(depth>0)||!Number.isFinite(depth))throw new RangeError("A betétmélység pozitív, véges mm érték legyen.");
  if(!regions?.length)throw new Error("A térfogati bontáshoz legalább egy régió szükséges.");
  const {points,faces}=weld(mesh),{owner,list}=assignRegions(regions,faces.length);
  try{validateClosedTriangleMesh({positions:points.flat(),indices:faces.flat()});}
  catch(error){throw new Error("A forrásmodell nem zárt térfogati test: "+error.message);}
  const edges=new Map();
  faces.forEach((t,f)=>{for(let e=0;e<3;e++){const k=edgeKey(t[e],t[(e+1)%3]);if(!edges.has(k))edges.set(k,[]);edges.get(k).push(f);}});
  const components=surfaceComponents(faces,owner,points,edges),warnings=[];
  const solids=components.filter(c=>c.volume>0),voids=components.filter(c=>c.volume<=0);
  const baseRegion=baseRegionId==null?-1:list.findIndex(r=>r.id===baseRegionId);
  if(baseRegionId!=null&&baseRegion<0)throw new Error("Ismeretlen alaprégió: "+baseRegionId+".");
  if(voids.length){
    if(solids.length!==1)throw new Error("Belső üreget tartalmazó modellnél egyszerre csak egy külső test bontható; válaszd szét előbb a testeket.");
    const area=solids[0].area,base=area.has(baseRegion)?baseRegion:[...area].sort((x,y)=>y[1]-x[1]||x[0]-y[0])[0][0];
    for(const c of voids)for(const f of c.faces)owner[f]=base;
    warnings.push("A belső üreg felülete az alaptesthez került; annak saját színezése nem lett külön alkatrész.");
  }
  let min=Infinity,max=-Infinity;for(const p of points)for(const v of p){min=Math.min(min,v);max=Math.max(max,v);}
  const run=mode=>{
    if(mode==="cut"&&voids.length&&new Set(owner).size>1)throw new Error("Belső üreget tartalmazó modell csak betétes eljárással bontható.");
    const ctx={points:points.slice(),faces,owner,edges,components:solids,extent:max-min};
    const parts=list.map(region=>({region,outer:[],inner:[]}));
    owner.forEach((o,f)=>parts[o].outer.push(f));
    if(mode==="cut")addCutSurfaces(ctx,parts);else addInlays(ctx,parts,depth,baseRegion);
    return parts.filter(p=>p.outer.length).map(p=>finishPart(ctx,p));
  };
  let mode=strategy,parts;
  if(strategy==="auto"){
    try{
      parts=run("cut");mode="cut";
      if(parts.some(p=>p.innerTriangleCount&&p.meanThicknessMm<depth/2))parts=null;
    }catch{parts=null;}
    if(!parts){parts=run("inlay");mode="inlay";}
  }else parts=run(mode);
  const sourceVolumeMm3=signedVolume(points,faces),sum=parts.reduce((s,p)=>s+p.volumeMm3,0);
  if(Math.abs(sum-sourceVolumeMm3)>Math.max(1e-5,sourceVolumeMm3*1e-5))throw new Error("Az alkatrészek össztérfogata eltér a forrásmodellétől.");
  return {strategy:mode,parts,sourceVolumeMm3,warnings};
}
