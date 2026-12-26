/**
 * UV0 diagnostics for Generic Asset meshes.
 * Includes a bounded sweep-line triangle-overlap test. It never mutates the input.
 */
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const area=poly=>Math.abs(poly.reduce((sum,p,i)=>{const q=poly[(i+1)%poly.length];return sum+p[0]*q[1]-q[0]*p[1];},0))*.5;
function clipPolygon(subject,clip,epsilon){
 let output=subject;
 const orientation=Math.sign(cross(clip[0],clip[1],clip[2]))||1;
 for(let edge=0;edge<3;edge++){
  const a=clip[edge],b=clip[(edge+1)%3],input=output;output=[];
  if(!input.length)break;
  const inside=p=>orientation*cross(a,b,p)>=-epsilon;
  const intersect=(p,q)=>{
   const dx=q[0]-p[0],dy=q[1]-p[1],ex=b[0]-a[0],ey=b[1]-a[1];
   const den=dx*ey-dy*ex;if(Math.abs(den)<=epsilon)return q;
   const t=((a[0]-p[0])*ey-(a[1]-p[1])*ex)/den;return[p[0]+t*dx,p[1]+t*dy];
  };
  let previous=input[input.length-1],previousInside=inside(previous);
  for(const current of input){const currentInside=inside(current);
   if(currentInside){if(!previousInside)output.push(intersect(previous,current));output.push(current);}
   else if(previousInside)output.push(intersect(previous,current));
   previous=current;previousInside=currentInside;
  }
 }
 return output;
}
function findOverlaps(uvs,indices,{areaEpsilon,maxCandidatePairs,maxOverlapPairs}){
 const triangles=[];
 for(let face=0;face<indices.length/3;face++){
  const ids=[indices[face*3],indices[face*3+1],indices[face*3+2]];
  const points=ids.map(i=>[uvs[i*2],uvs[i*2+1]]);
  if(!points.flat().every(Number.isFinite))continue;
  const minU=Math.min(...points.map(p=>p[0])),maxU=Math.max(...points.map(p=>p[0]));
  triangles.push({face,ids,points,minU,maxU,minV:Math.min(...points.map(p=>p[1])),maxV:Math.max(...points.map(p=>p[1]))});
 }
 triangles.sort((a,b)=>a.minU-b.minU||a.face-b.face);
 const active=[],pairs=[],overlapFaces=new Set();let candidatePairs=0,truncated=false;
 for(const tri of triangles){
  for(let i=active.length-1;i>=0;i--)if(active[i].maxU<tri.minU)active.splice(i,1);
  for(const other of active){
   if(other.maxV<tri.minV||tri.maxV<other.minV)continue;
   if(other.ids.filter(id=>tri.ids.includes(id)).length>=2)continue;
   if(++candidatePairs>maxCandidatePairs){truncated=true;break;}
   const intersection=clipPolygon(other.points,tri.points,areaEpsilon);
   const overlapArea=intersection.length>=3?area(intersection):0;
   if(overlapArea>areaEpsilon){
    overlapFaces.add(other.face);overlapFaces.add(tri.face);
    if(pairs.length<maxOverlapPairs)pairs.push({triangleA:other.face,triangleB:tri.face,intersectionArea:overlapArea});
    else truncated=true;
   }
  }
  if(truncated&&candidatePairs>maxCandidatePairs)break;
  active.push(tri);
 }
 return{overlapTriangleCount:overlapFaces.size,overlapPairCount:pairs.length,candidatePairCount:candidatePairs,overlapPairs:pairs,truncated};
}
export function analyzeUvLayout(mesh,{rangeTolerance=1e-6,degenerateAreaEpsilon=1e-12,overlapAreaEpsilon=1e-10,maxCandidatePairs=100000,maxOverlapPairs=1000}={}){
 if(!mesh||!mesh.positions||!mesh.indices)throw new TypeError("UV audit: érvényes positions/indices mesh szükséges.");
 for(const [name,value] of Object.entries({rangeTolerance,degenerateAreaEpsilon,overlapAreaEpsilon}))if(!Number.isFinite(value)||value<0)throw new RangeError(`UV audit: ${name} must be finite and non-negative.`);
 if(!Number.isInteger(maxCandidatePairs)||maxCandidatePairs<1||!Number.isInteger(maxOverlapPairs)||maxOverlapPairs<1)throw new RangeError("UV audit: pair limits must be positive integers.");
 const vertexCount=mesh.positions.length/3,triangleCount=mesh.indices.length/3;
 if(!Number.isInteger(vertexCount)||mesh.positions.length%3||mesh.indices.length%3)throw new TypeError("UV audit: invalid geometry buffer cardinality.");
 if(!mesh.uvs)return Object.freeze({status:"incomplete",coverage:{complete:false,performed:[],unsupported:["uv-island-packing","uv-padding","uv-bleeding","uv2-lightmap"]},metrics:{vertexCount,triangleCount,uvVertexCount:0,missingUv:true},findings:[{id:"uv.missing",severity:"high",count:vertexCount,message:"A háló nem tartalmaz UV0 koordinátákat."}],limitations:["UV-koordináták nélkül atlasz- és textúraminőség nem értékelhető."]});
 if(mesh.uvs.length!==vertexCount*2)throw new TypeError("UV audit: UV buffer must contain exactly two values per vertex.");
 let minU=Infinity,minV=Infinity,maxU=-Infinity,maxV=-Infinity,outOfRange=0,nonFinite=0,degenerateTriangles=0;
 for(let i=0;i<mesh.uvs.length;i+=2){const u=Number(mesh.uvs[i]),v=Number(mesh.uvs[i+1]);if(!Number.isFinite(u)||!Number.isFinite(v)){nonFinite++;continue;}minU=Math.min(minU,u);minV=Math.min(minV,v);maxU=Math.max(maxU,u);maxV=Math.max(maxV,v);if(u< -rangeTolerance||u>1+rangeTolerance||v< -rangeTolerance||v>1+rangeTolerance)outOfRange++;}
 for(let i=0;i<mesh.indices.length;i+=3){const ids=[mesh.indices[i],mesh.indices[i+1],mesh.indices[i+2]];if(!ids.every(index=>Number.isInteger(index)&&index>=0&&index<vertexCount))throw new RangeError("UV audit: invalid triangle index.");const p=ids.map(index=>[mesh.uvs[index*2],mesh.uvs[index*2+1]]);if(p.flat().every(Number.isFinite)&&Math.abs(cross(...p))*.5<=degenerateAreaEpsilon)degenerateTriangles++;}
 const overlaps=nonFinite?{overlapTriangleCount:0,overlapPairCount:0,candidatePairCount:0,overlapPairs:[],truncated:false}:findOverlaps(mesh.uvs,mesh.indices,{areaEpsilon:overlapAreaEpsilon,maxCandidatePairs,maxOverlapPairs});
 const findings=[];
 if(nonFinite)findings.push({id:"uv.non-finite",severity:"critical",count:nonFinite,message:"Nem véges UV-koordináták találhatók."});
 if(outOfRange)findings.push({id:"uv.out-of-range",severity:"medium",count:outOfRange,message:"A koordináták a 0–1 UV-tartományon kívülre esnek."});
 if(degenerateTriangles)findings.push({id:"uv.degenerate-triangles",severity:"medium",count:degenerateTriangles,message:"Nulla vagy közel nulla UV-területű háromszögek találhatók."});
 if(overlaps.overlapPairCount)findings.push({id:"uv.triangle-overlap",severity:"high",count:overlaps.overlapPairCount,message:"Egymást fedő UV-háromszögpárok találhatók; ez textúra- és lightmap-ütközést okozhat."});
 if(overlaps.truncated)findings.push({id:"uv.overlap-analysis-limited",severity:"medium",count:overlaps.candidatePairCount,message:"Az átfedésvizsgálat elérte a biztonsági párkorlátot; az eredmény részleges."});
 const complete=!overlaps.truncated;
 return Object.freeze({status:nonFinite?"blocked":overlaps.truncated?"incomplete":findings.length?"warning":"pass",coverage:{complete,performed:["uv.buffer-cardinality","uv.finite-values","uv.range","uv.triangle-area","uv.triangle-overlap"],unsupported:["uv-island-packing","uv-padding","uv-bleeding","uv2-lightmap"]},metrics:{vertexCount,triangleCount,uvVertexCount:vertexCount,minU:Number.isFinite(minU)?minU:null,minV:Number.isFinite(minV)?minV:null,maxU:Number.isFinite(maxU)?maxU:null,maxV:Number.isFinite(maxV)?maxV:null,outOfRangeVertexCount:outOfRange,nonFiniteVertexCount:nonFinite,degenerateUvTriangleCount:degenerateTriangles,uvBoundsArea:Number.isFinite(minU)?(maxU-minU)*(maxV-minV):null,...overlaps},findings,limitations:["Az átfedésvizsgálat pozitív területű háromszögmetszetet keres; közös él önmagában nem számít átfedésnek.","UV-szigetcsomagolás, padding, texture bleeding és UV2 lightmap koordináták ebben a profilban nem támogatottak."]});
}
