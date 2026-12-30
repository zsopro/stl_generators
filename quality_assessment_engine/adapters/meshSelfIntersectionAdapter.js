/** B – korlátozott, konzervatív 3D önmetszés-vizsgálat háromszöghálókhoz.
 * Nem módosít geometriát. A koplanáris eseteket nem minősíti, a páronkénti keretet jelzi.
 */
import { createAssessmentResult } from "../core/assessmentResult.js";
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function segmentTriangle(p0,p1,a,b,c,eps){
 const d=sub(p1,p0),e1=sub(b,a),e2=sub(c,a),h=cross(d,e2),det=dot(e1,h);
 if(Math.abs(det)<=eps)return {parallel:true};
 const inv=1/det,s=sub(p0,a),u=inv*dot(s,h),q=cross(s,e1),v=inv*dot(d,q),t=inv*dot(e2,q);
 if(u < -eps || v < -eps || u+v > 1+eps || t <= eps || t >= 1-eps)return {hit:false};
 return {hit:true};
}
function bounds(t){return [0,1,2].map(k=>[Math.min(t[0][k],t[1][k],t[2][k]),Math.max(t[0][k],t[1][k],t[2][k])]);}
function overlap(a,b,e){return a.every((r,k)=>r[0]<=b[k][1]+e&&b[k][0]<=r[1]+e);}
function coplanar(a,b,c,d,e){const n=cross(sub(b,a),sub(c,a)),l=Math.hypot(...n);return l>0&&Math.abs(dot(n,sub(d,a)))/l<=e;}
/** Koplanáris háromszögek belső átfedése; a közös él vagy csúcs nem átfedés. */
function coplanarOverlap(a,b,tolerance){
 const n=cross(sub(a[1],a[0]),sub(a[2],a[0])),drop=[0,1,2].reduce((m,k)=>Math.abs(n[k])>Math.abs(n[m])?k:m,0),axes=[0,1,2].filter(k=>k!==drop);
 const p=a.map(v=>axes.map(k=>v[k])),q=b.map(v=>axes.map(k=>v[k]));
 for(const poly of [p,q])for(let i=0;i<3;i++){
  const s=poly[i],e=poly[(i+1)%3],l=Math.hypot(e[0]-s[0],e[1]-s[1]);if(!l)continue;
  const x=[(e[1]-s[1])/l,(s[0]-e[0])/l],on=t=>t.map(v=>v[0]*x[0]+v[1]*x[1]),u=on(p),w=on(q);
  if(Math.min(Math.max(...u),Math.max(...w))-Math.max(Math.min(...u),Math.min(...w))<=tolerance)return false;
 }
 return true;
}
/**
 * Célzott, szigorú vizsgálat újonnan generált lapokhoz: csak azokat a párokat nézi,
 * amelyekben legalább egy `focusTriangles` lap szerepel, de a közös csúcsú és a
 * koplanáris párokat is minősíti. A bemenet összehegesztett, indexelt háló legyen.
 */
export function findFocusedIntersections(mesh,focusTriangles,{maxTrianglePairs=20_000_000,maxExamples=20}={}){
 const p=mesh.positions,ix=mesh.indices,count=ix.length/3,focus=new Uint8Array(count);for(const f of focusTriangles)focus[f]=1;
 let lo=Infinity,hi=-Infinity;for(const v of p){lo=Math.min(lo,v);hi=Math.max(hi,v);}
 const tolerance=Math.max(1e-7,(hi-lo)*1e-6);
 const tris=Array.from({length:count},(_,f)=>{const ids=[ix[f*3],ix[f*3+1],ix[f*3+2]],t=ids.map(i=>[p[i*3],p[i*3+1],p[i*3+2]]);return {f,ids,t,box:bounds(t)};}).sort((a,b)=>a.box[0][0]-b.box[0][0]);
 let pairs=0,hits=0;const examples=[];
 for(let i=0;i<count;i++)for(let j=i+1;j<count&&tris[j].box[0][0]<=tris[i].box[0][1]+tolerance;j++){
  const a=tris[i],b=tris[j];if(!focus[a.f]&&!focus[b.f]||!overlap(a.box,b.box,tolerance))continue;
  if(++pairs>maxTrianglePairs)return {complete:false,intersections:hits,examples,testedPairs:pairs-1};
  const shared=a.ids.filter(id=>b.ids.includes(id));let hit;
  const n=cross(sub(a.t[1],a.t[0]),sub(a.t[2],a.t[0])),l=Math.hypot(...n)||1;
  if(b.t.every(v=>Math.abs(dot(n,sub(v,a.t[0])))/l<=tolerance))hit=coplanarOverlap(a.t,b.t,tolerance);
  else if(shared.length>1)hit=false;
  else hit=[[a,b],[b,a]].some(([s,o])=>[0,1,2].some(e=>{
   const q=(e+1)%3;if(shared.includes(s.ids[e])||shared.includes(s.ids[q]))return false;
   return segmentTriangle(s.t[e],s.t[q],...o.t,1e-9).hit===true;
  }));
  if(hit){hits++;if(examples.length<maxExamples)examples.push([Math.min(a.f,b.f),Math.max(a.f,b.f)]);}
 }
 return {complete:true,intersections:hits,examples,testedPairs:pairs};
}
export function assessMeshSelfIntersections(mesh,{assessmentId,generatedAt,maxTrianglePairs=2_000_000,maxTriangles=20000,epsilon=1e-9}={}){
 const p=mesh?.positions,ix=mesh?.indices;
 if(!p||!ix||p.length%3||ix.length%3||ix.length===0)throw new TypeError("Érvényes háromszögháló szükséges.");
 const count=ix.length/3;if(count>maxTriangles) return createAssessmentResult({assessmentId,generatedAt,domain:"geometry.mesh.self-intersection",profileId:"mesh.self-intersection.v1",status:"incomplete",metrics:{triangleCount:count,testedPairs:0,intersections:null},coverage:{complete:false,skipped:[],unsupported:["self-intersection.size-limit"]},limitations:["A háló meghaladja a konfigurált háromszögkorlátot; nincs minősítés."]});
 const tris=Array.from({length:count},(_,f)=>{const ids=[ix[f*3],ix[f*3+1],ix[f*3+2]];if(ids.some(i=>!Number.isInteger(i)||i<0||i>=p.length/3))throw new RangeError("Érvénytelen csúcsindex.");const t=ids.map(i=>[p[i*3],p[i*3+1],p[i*3+2]]);if(t.flat().some(v=>!Number.isFinite(v)))throw new TypeError("Nem véges koordináta.");return {ids,t,box:bounds(t)};});
 let pairs=0,hits=0,coplanarPairs=0,truncated=false;const examples=[];
 outer:for(let i=0;i<count;i++)for(let j=i+1;j<count;j++){
  const a=tris[i],b=tris[j];if(a.ids.some(id=>b.ids.includes(id))||!overlap(a.box,b.box,epsilon))continue;
  if(++pairs>maxTrianglePairs){truncated=true;break outer;}
  const [a0,a1,a2]=a.t,[b0,b1,b2]=b.t;
  if(coplanar(a0,a1,a2,b0,epsilon)){coplanarPairs++;continue;}
  let hit=false;
  for(const [x,y] of [[a0,a1],[a1,a2],[a2,a0],[b0,b1],[b1,b2],[b2,b0]]){
   const tri=x===a0||x===a1||x===a2?b.t:a.t;
   if(segmentTriangle(x,y,...tri,epsilon).hit){hit=true;break;}
  }
  if(hit){hits++;if(examples.length<50)examples.push([i,j]);}
 }
 const complete=!truncated&&coplanarPairs===0;
 const findings=hits?[{id:"geometry.self-intersections",category:"geometry",severity:"critical",count:hits,message:"Nem szomszédos háromszöglapok térben metszik egymást.",evidence:{trianglePairs:examples}}]:[];
 return createAssessmentResult({assessmentId,generatedAt,domain:"geometry.mesh.self-intersection",profileId:"mesh.self-intersection.v1",status:!complete?"incomplete":hits?"blocked":"pass",metrics:{triangleCount:count,testedPairs:pairs,intersectionPairCount:hits,coplanarCandidatePairs:coplanarPairs,examples},findings,coverage:{complete,performed:["non-coplanar-triangle-intersection"],skipped:truncated?["remaining-triangle-pairs"]:[],unsupported:["coplanar-triangle-intersection","coincident-surfaces"]},limitations:["A közös csúcsú háromszögpárok kimaradnak; a szomszédos lapok szabályos érintkezése nem önmetszés.","A koplanáris jelölteket a jelen algoritmus nem minősíti; ilyen esetben az eredmény incomplete.","A vizsgálat páronkénti korlátos; incomplete eredményből nem következik önmetszésmentesség."]});
}
