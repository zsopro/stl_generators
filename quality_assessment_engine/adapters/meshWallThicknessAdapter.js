/** B – bounded vertex-normal wall-thickness sampling for triangle meshes.
 * Sampled surface separation only; never a slicer/manufacturing guarantee.
 */
import { createAssessmentResult } from "../core/assessmentResult.js";

const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(...a);
const unit=a=>{const n=norm(a);return n>0?a.map(v=>v/n):null;};

function rayTriangle(origin,direction,a,b,c,epsilon){
  const e1=sub(b,a),e2=sub(c,a),h=cross(direction,e2),det=dot(e1,h);
  if(Math.abs(det)<=epsilon)return null;
  const inv=1/det,s=sub(origin,a),u=inv*dot(s,h);
  if(u < -epsilon || u > 1+epsilon)return null;
  const q=cross(s,e1),v=inv*dot(direction,q);
  if(v < -epsilon || u+v > 1+epsilon)return null;
  const t=inv*dot(e2,q);
  return t>epsilon?t:null;
}
function trianglePoints(positions,indices,face){
  return [0,1,2].map(k=>{const i=indices[face*3+k];return [positions[i*3],positions[i*3+1],positions[i*3+2]];});
}

export function assessMeshWallThickness(mesh,{
  assessmentId,generatedAt,minThickness=0.8,maxSamples=2000,
  maxTriangleTests=5_000_000,epsilon=1e-8
}={}){
  const positions=mesh?.positions,indices=mesh?.indices;
  if(!positions||!indices||positions.length%3||indices.length%3||!indices.length)
    throw new TypeError("Érvényes, nem üres háromszögháló szükséges.");
  if(!Number.isFinite(minThickness)||minThickness<0)
    throw new RangeError("A minimális falvastagság nemnegatív szám legyen.");
  if(!Number.isSafeInteger(maxSamples)||maxSamples<1)
    throw new RangeError("A maxSamples pozitív egész szám legyen.");
  if(!Number.isSafeInteger(maxTriangleTests)||maxTriangleTests<1)
    throw new RangeError("A maxTriangleTests pozitív egész szám legyen.");
  if(!Number.isFinite(epsilon)||epsilon<=0)
    throw new RangeError("Az epsilon pozitív, véges szám legyen.");

  const vertexCount=positions.length/3,faceCount=indices.length/3;
  for(const value of positions)if(!Number.isFinite(value))
    throw new TypeError("Nem véges csúcskoordináta.");
  for(const index of indices)if(!Number.isInteger(index)||index<0||index>=vertexCount)
    throw new RangeError("Érvénytelen csúcsindex.");

  const normals=Array.from({length:vertexCount},()=>[0,0,0]);
  const incident=Array.from({length:vertexCount},()=>new Set());
  for(let face=0;face<faceCount;face++){
    const ids=[indices[face*3],indices[face*3+1],indices[face*3+2]];
    const [a,b,c]=ids.map(i=>[positions[i*3],positions[i*3+1],positions[i*3+2]]);
    const n=cross(sub(b,a),sub(c,a));
    for(const id of ids){normals[id]=normals[id].map((v,k)=>v+n[k]);incident[id].add(face);}
  }

  // A ceil stride guarantees the configured upper bound and makes coverage exact.
  const stride=Math.max(1,Math.ceil(vertexCount/maxSamples));
  const sampledIndices=[];
  for(let i=0;i<vertexCount;i+=stride)sampledIndices.push(i);
  const thickness=[];
  let triangleTests=0,truncated=false;
  for(const vertexIndex of sampledIndices){
    const normal=unit(normals[vertexIndex]);
    if(!normal)continue;
    const origin=[positions[vertexIndex*3],positions[vertexIndex*3+1],positions[vertexIndex*3+2]];
    let nearest=Infinity;
    for(let face=0;face<faceCount;face++){
      if(incident[vertexIndex].has(face))continue;
      if(triangleTests>=maxTriangleTests){truncated=true;break;}
      triangleTests++;
      const [a,b,c]=trianglePoints(positions,indices,face);
      const forward=rayTriangle(origin,normal,a,b,c,epsilon);
      const backward=rayTriangle(origin,normal.map(v=>-v),a,b,c,epsilon);
      if(forward!==null&&forward<nearest)nearest=forward;
      if(backward!==null&&backward<nearest)nearest=backward;
    }
    if(Number.isFinite(nearest))thickness.push(nearest);
    if(truncated)break;
  }

  thickness.sort((a,b)=>a-b);
  const quantile=q=>thickness.length?thickness[Math.floor((thickness.length-1)*q)]:null;
  const below=thickness.filter(value=>value<minThickness).length;
  const allVerticesSampled=sampledIndices.length===vertexCount;\n  const allSamplesHit=thickness.length===sampledIndices.length;\n  const complete=!truncated&&allVerticesSampled&&allSamplesHit;
  const findings=below?[{
    id:"manufacturing.thin-wall-samples",category:"manufacturing",severity:"high",
    count:below,message:"A mintavételezett falvastagság a megadott küszöb alá esik.",
    evidence:{minimumThickness:minThickness,sampleCount:thickness.length}
  }]:[];
  const status=!complete?"incomplete":below?"warning":"pass";
  return createAssessmentResult({
    assessmentId,generatedAt,domain:"manufacturing.mesh.wall-thickness",
    profileId:"mesh.wall-thickness.sampled.v2",status,
    metrics:{
      vertexCount,triangleCount:faceCount,sampledVertices:Math.min(sampledIndices.length,Math.ceil(vertexCount/stride)),
      validThicknessSamples:thickness.length,minThickness:quantile(0),p05Thickness:quantile(.05),
      medianThickness:quantile(.5),p95Thickness:quantile(.95),maxThickness:quantile(1),
      belowThresholdCount:below,threshold:minThickness,triangleTests,stride
    },
    findings,
    coverage:{
      complete,performed:["vertex-normal-bidirectional-ray-sampling"],
      skipped:[...(truncated?["remaining-rays"]:[]),...(!allVerticesSampled?["unsampled-vertices"]:[]),...(!allSamplesHit?["vertices-without-opposite-surface-hit"]:[])],
      unsupported:["continuous-wall-thickness","curved-surface-exact-thickness","slicer-wall-path-analysis"]
    },
    limitations:[
      "Korlátozott, csúcsnormál-alapú mintavétel; nem teljes falvastagság-térkép.",
      "Nyitott, önmetsző vagy rosszul orientált hálón a mérés félrevezető lehet.",
      "A koordinátaegységet a hívónak kell biztosítania; a küszöb csak ismert egység mellett értelmezhető.",
      "A pass kizárólag az összes csúcs vizsgálatára és a megtalált mintákra vonatkozik; nem gyártási tanúsítvány."
    ]
  });
}
