/**
 * UV diagnostics for Generic Asset meshes.
 * This module validates existing UV0 data; it does not claim to unwrap or pack islands.
 */
export function analyzeUvLayout(mesh,{rangeTolerance=1e-6,degenerateAreaEpsilon=1e-12}={}){
  if(!mesh||!mesh.positions||!mesh.indices)throw new TypeError("UV audit: érvényes positions/indices mesh szükséges.");
  if(!Number.isFinite(rangeTolerance)||rangeTolerance<0)throw new RangeError("UV audit: rangeTolerance must be finite and non-negative.");
  if(!Number.isFinite(degenerateAreaEpsilon)||degenerateAreaEpsilon<0)throw new RangeError("UV audit: degenerateAreaEpsilon must be finite and non-negative.");
  const vertexCount=mesh.positions.length/3,triangleCount=mesh.indices.length/3;
  if(!Number.isInteger(vertexCount)||mesh.positions.length%3||mesh.indices.length%3)throw new TypeError("UV audit: invalid geometry buffer cardinality.");
  if(!mesh.uvs)return Object.freeze({status:"incomplete",coverage:{complete:false,performed:[],unsupported:["uv-island-overlap","uv-padding","uv-bleeding"]},metrics:{vertexCount,triangleCount,uvVertexCount:0,missingUv:true},findings:[{id:"uv.missing",severity:"high",count:vertexCount,message:"A háló nem tartalmaz UV0 koordinátákat."}],limitations:["UV-koordináták nélkül atlasz- és textúraminőség nem értékelhető."]});
  if(mesh.uvs.length!==vertexCount*2)throw new TypeError("UV audit: UV buffer must contain exactly two values per vertex.");
  let minU=Infinity,minV=Infinity,maxU=-Infinity,maxV=-Infinity,outOfRange=0,nonFinite=0,degenerateTriangles=0;
  for(let i=0;i<mesh.uvs.length;i+=2){
    const u=Number(mesh.uvs[i]),v=Number(mesh.uvs[i+1]);
    if(!Number.isFinite(u)||!Number.isFinite(v)){nonFinite++;continue;}
    minU=Math.min(minU,u);minV=Math.min(minV,v);maxU=Math.max(maxU,u);maxV=Math.max(maxV,v);
    if(u< -rangeTolerance||u>1+rangeTolerance||v< -rangeTolerance||v>1+rangeTolerance)outOfRange++;
  }
  for(let i=0;i<mesh.indices.length;i+=3){
    const a=mesh.indices[i],b=mesh.indices[i+1],c=mesh.indices[i+2];
    if(![a,b,c].every(index=>Number.isInteger(index)&&index>=0&&index<vertexCount))throw new RangeError("UV audit: invalid triangle index.");
    const au=mesh.uvs[a*2],av=mesh.uvs[a*2+1],bu=mesh.uvs[b*2],bv=mesh.uvs[b*2+1],cu=mesh.uvs[c*2],cv=mesh.uvs[c*2+1];
    if([au,av,bu,bv,cu,cv].every(Number.isFinite)&&Math.abs((bu-au)*(cv-av)-(bv-av)*(cu-au))*.5<=degenerateAreaEpsilon)degenerateTriangles++;
  }
  const findings=[];
  if(nonFinite)findings.push({id:"uv.non-finite",severity:"critical",count:nonFinite,message:"Nem véges UV-koordináták találhatók."});
  if(outOfRange)findings.push({id:"uv.out-of-range",severity:"medium",count:outOfRange,message:"A koordináták a 0–1 UV-tartományon kívülre esnek."});
  if(degenerateTriangles)findings.push({id:"uv.degenerate-triangles",severity:"medium",count:degenerateTriangles,message:"Nulla vagy közel nulla UV-területű háromszögek találhatók."});
  return Object.freeze({
    status:nonFinite?"blocked":findings.length?"warning":"pass",
    coverage:{complete:true,performed:["uv.buffer-cardinality","uv.finite-values","uv.range","uv.triangle-area"],unsupported:["uv-island-overlap","uv-island-packing","uv-padding","uv-bleeding","uv2-lightmap"]},
    metrics:{vertexCount,triangleCount,uvVertexCount:vertexCount,minU:Number.isFinite(minU)?minU:null,minV:Number.isFinite(minV)?minV:null,maxU:Number.isFinite(maxU)?maxU:null,maxV:Number.isFinite(maxV)?maxV:null,outOfRangeVertexCount:outOfRange,nonFiniteVertexCount:nonFinite,degenerateUvTriangleCount:degenerateTriangles,uvBoundsArea:Number.isFinite(minU)?(maxU-minU)*(maxV-minV):null},
    findings,limitations:["Az UV0 tartomány- és degeneráltságvizsgálata nem azonos az UV-szigetek átfedésvizsgálatával.","UV padding, texture bleeding, atlaszcsomagolás és UV2 lightmap koordináták ebben a profilban nem támogatottak."]
  });
}
