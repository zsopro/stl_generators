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
