/** B – bounded vertex-normal wall-thickness sampling for triangle meshes.
 * Reports sampled local surface separation; it is not a slicer/manufacturing guarantee.
 */
import { createAssessmentResult } from "../core/assessmentResult.js";
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(...a),unit=a=>{const n=norm(a);return n>0?a.map(v=>v/n):null;};
function rayTriangle(o,d,a,b,c,eps){const e1=sub(b,a),e2=sub(c,a),h=cross(d,e2),det=dot(e1,h);if(Math.abs(det)<eps)return null;const inv=1/det,s=sub(o,a),u=inv*dot(s,h);if(u< -eps||u>1+eps)return null;const q=cross(s,e1),v=inv*dot(d,q);if(v< -eps||u+v>1+eps)return null;const t=inv*dot(e2,q);return t>eps?t:null;}
function triPoints(mesh,f){const ix=mesh.indices,p=mesh.positions;return [0,1,2].map(k=>{const i=ix[f*3+k];return [p[i*3],p[i*3+1],p[i*3+2]];});}
export function assessMeshWallThickness(mesh,{assessmentId,generatedAt,minThickness=0.8,maxSamples=2000,maxTriangleTests=5_000_000,epsilon=1e-8}={}){
 const p=mesh?.positions,ix=mesh?.indices;if(!p||!ix||p.length%3||ix.length%3||!ix.length)throw new TypeError("Érvényes háromszögháló szükséges.");
 const vertexCount=p.length/3,faceCount=ix.length/3;if(!Number.isFinite(minThickness)||minThickness<0)throw new RangeError("A minimális falvastagság nemnegatív szám legyen.");
 const vertices=Array.from({length:vertexCount},(_,i)=>[p[i*3],p[i*3+1],p[i*3+2]]);
 if(vertices.some(v=>v.some(x=>!Number.isFinite(x))))throw new TypeError("Nem véges csúcskoordináta.");
 const normals=Array.from({length:vertexCount},()=>[0,0,0]),incident=Array.from({length:vertexCount},()=>new Set());
 for(let f=0;f<faceCount;f++){const ids=[ix[f*3],ix[f*3+1],ix[f*3+2]];if(ids.some(i=>!Number.isInteger(i)||i<0||i>=vertexCount))throw new RangeError("Érvénytelen csúcsindex.");const [a,b,c]=ids.map(i=>vertices[i]),n=cross(sub(b,a),sub(c,a));for(const i of ids){normals[i]=normals[i].map((v,k)=>v+n[k]);incident[i].add(f);}}
 const samples=Math.min(vertexCount,Math.max(0,Math.floor(maxSamples))),step=Math.max(1,Math.floor(vertexCount/Math.max(1,samples))),thickness=[];let tests=0,truncated=false;
 for(let vi=0;vi<vertexCount;vi+=step){const n=unit(normals[vi]);if(!n)continue;let nearest=Infinity;const origin=vertices[vi];
  for(let f=0;f<faceCount;f++){if(incident[vi].has(f))continue;if(++tests>maxTriangleTests){truncated=true;break;}const [a,b,c]=triPoints(mesh,f);for(const d of [n,n.map(x=>-x)]){const t=rayTriangle(origin,d,a,b,c,epsilon);if(t!==null&&t<nearest)nearest=t;}}
  if(Number.isFinite(nearest))thickness.push(nearest);
  if(truncated)break;
 }
 thickness.sort((a,b)=>a-b);const q=x=>thickness.length?thickness[Math.min(thickness.length-1,Math.floor((thickness.length-1)*x))]:null;
 const below=thickness.filter(x=>x<minThickness).length,complete=!truncated&&samples>=vertexCount;
 const findings=below?[{id:"manufacturing.thin-wall-samples",category:"manufacturing",severity:"high",count:below,message:"A mintavételezett falvastagság a megadott küszöb alá esik.",evidence:{minimumThickness:minThickness,sampleCount:thickness.length}}]:[];
 return createAssessmentResult({assessmentId,generatedAt,domain:"manufacturing.mesh.wall-thickness",profileId:"mesh.wall-thickness.sampled.v1",status:!complete?"incomplete":below?"warning":thickness.length?"pass":"incomplete",
 metrics:{vertexCount,triangleCount:faceCount,sampledVertices:Math.min(samples,Math.ceil(vertexCount/step)),validThicknessSamples:thickness.length,minThickness:q(0),p05Thickness:q(.05),medianThickness:q(.5),p95Thickness:q(.95),maxThickness:q(1),belowThresholdCount:below,threshold:minThickness,triangleTests:tests},
 findings,coverage:{complete,performed:["vertex-normal-bidirectional-ray-sampling"],skipped:truncated?["remaining-rays"]:[],unsupported:["continuous-wall-thickness","curved-surface-exact-thickness","slicer-wall-path-analysis"]},
 limitations:["Ez korlátozott, csúcsnormál-alapú mintavétel; nem teljes falvastagság-térkép.","Nyitott, önmetsző vagy rosszul orientált hálón a mérés félrevezető lehet.","A koordinátaegységet a hívónak kell biztosítania; a küszöb csak ismert egység mellett értelmezhető.","A pass csak a vizsgált mintákra vonatkozik, nem gyártási megfelelőségi tanúsítvány."]});
}
