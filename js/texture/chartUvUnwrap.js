import {packUvIslands} from "./uvIslandPacker.js";
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const length=a=>Math.hypot(...a);
const normalize=a=>{const n=length(a);if(n<1e-12)throw new Error("UV chart contains a degenerate triangle.");return a.map(v=>v/n);};
const positionKey=(p,epsilon)=>p.map(v=>Math.round(v/epsilon)).join(",");
function unionFind(size){
 const parent=Array.from({length:size},(_,i)=>i),weight=Array(size).fill(1);
 const find=x=>parent[x]===x?x:(parent[x]=find(parent[x]));
 return{find,join(a,b,maxSize){a=find(a);b=find(b);if(a===b||weight[a]+weight[b]>maxSize)return false;if(weight[a]<weight[b])[a,b]=[b,a];parent[b]=a;weight[a]+=weight[b];return true;},size:x=>weight[find(x)]};
}
/** Angle-based connected chart unwrap with deterministic planar projection and safe island packing.
 * This is a practical charting approximation; strongly curved charts should use a conformal solver.
 */
export function unwrapUvCharts(mesh,{padding=.01,angleThresholdDegrees=55,maxChartFaces=2000,epsilon=1e-6}={}){
 if(!mesh?.positions||!mesh?.indices||mesh.positions.length%3||mesh.indices.length%3||!mesh.indices.length)throw new TypeError("UV chart unwrap requires indexed triangle geometry.");
 if(!Number.isFinite(padding)||padding<0||padding>=.25)throw new RangeError("UV chart padding must be in [0, 0.25).");
 if(!Number.isFinite(angleThresholdDegrees)||angleThresholdDegrees<=0||angleThresholdDegrees>180)throw new RangeError("angleThresholdDegrees must be in (0, 180].");
 if(!Number.isInteger(maxChartFaces)||maxChartFaces<1||maxChartFaces>100000)throw new RangeError("maxChartFaces must be in [1, 100000].");
 if(!Number.isFinite(epsilon)||epsilon<=0)throw new RangeError("UV chart epsilon must be positive and finite.");
 const vertexCount=mesh.positions.length/3,faceCount=mesh.indices.length/3;
 for(const v of mesh.positions)if(!Number.isFinite(v))throw new TypeError("UV chart positions must be finite.");
 for(const index of mesh.indices)if(!Number.isInteger(index)||index<0||index>=vertexCount)throw new RangeError("UV chart found an invalid index.");
 if(mesh.normals&&mesh.normals.length!==vertexCount*3)throw new TypeError("UV chart normal cardinality mismatch.");
 const colorWidth=mesh.vertexColors?mesh.vertexColors.length/vertexCount:0;
 if(mesh.vertexColors&&(!Number.isInteger(colorWidth)||colorWidth<3||colorWidth>4))throw new TypeError("UV chart vertex color cardinality mismatch.");
 const points=Array.from({length:vertexCount},(_,i)=>Array.from(mesh.positions.slice(i*3,i*3+3)));
 const faces=[],edgeFaces=new Map();
 for(let face=0;face<faceCount;face++){
  const ids=[mesh.indices[face*3],mesh.indices[face*3+1],mesh.indices[face*3+2]],p=ids.map(id=>points[id]);
  const raw=cross(sub(p[1],p[0]),sub(p[2],p[0])),area=length(raw);
  if(area<=epsilon)throw new Error("UV chart unwrap cannot process degenerate triangles.");
  faces.push({ids,normal:raw.map(v=>v/area),area});
  for(let e=0;e<3;e++){
   const a=positionKey(p[e],epsilon),b=positionKey(p[(e+1)%3],epsilon),key=a<b?a+"|"+b:b+"|"+a;
   const list=edgeFaces.get(key)||[];
   list.push(face);edgeFaces.set(key,list);
  }
 }
 // Rebuild adjacency by geometric edge; non-manifold edges may connect several faces.
 const adjacency=Array.from({length:faceCount},()=>new Set());
 for(const list of edgeFaces.values()){
  const faceIds=list;
  for(let i=0;i<faceIds.length;i++)for(let j=i+1;j<faceIds.length;j++)if(faceIds[i]>=0&&faceIds[j]>=0){adjacency[faceIds[i]].add(faceIds[j]);adjacency[faceIds[j]].add(faceIds[i]);}
 }
 const uf=unionFind(faceCount),cosLimit=Math.cos(angleThresholdDegrees*Math.PI/180);
 for(let face=0;face<faceCount;face++)for(const other of adjacency[face])if(other>face&&dot(faces[face].normal,faces[other].normal)>=cosLimit)uf.join(face,other,maxChartFaces);
 const groups=new Map();
 for(let face=0;face<faceCount;face++){const root=uf.find(face);if(!groups.has(root))groups.set(root,[]);groups.get(root).push(face);}
 const positions=[],indices=[],uvs=[],normals=mesh.normals?[]:null,vertexColors=mesh.vertexColors?[]:null,sourceVertexIndices=[],triangleMaterials=mesh.triangleMaterials?[]:null;
 const colorCount=colorWidth||0;
 let chartId=0;
 for(const chartFaces of groups.values()){
  const weighted=[0,0,0],unique=new Set();
  for(const face of chartFaces){const f=faces[face];for(let k=0;k<3;k++)weighted[k]+=f.normal[k]*f.area;for(const id of f.ids)unique.add(id);}
  const normal=length(weighted)>epsilon?normalize(weighted):faces[chartFaces[0]].normal,axis=Math.abs(normal[0])<.8?[1,0,0]:[0,1,0],u=normalize(cross(axis,normal)),v=cross(normal,u);
  const center=[0,0,0];for(const id of unique)for(let k=0;k<3;k++)center[k]+=points[id][k]/unique.size;
  const localMap=new Map(),offset=chartId*100;
  for(const face of chartFaces){
   const f=faces[face];
   for(const source of f.ids){
    let target=localMap.get(source);
    if(target===undefined){
     target=positions.length/3;localMap.set(source,target);sourceVertexIndices.push(source);
     positions.push(...points[source]);
     if(normals)normals.push(...mesh.normals.slice(source*3,source*3+3));
     if(vertexColors)vertexColors.push(...mesh.vertexColors.slice(source*colorCount,source*colorCount+colorCount));
     const delta=sub(points[source],center);uvs.push(dot(delta,u)+offset,dot(delta,v));
    }
    indices.push(target);
   }
   if(triangleMaterials)triangleMaterials.push(mesh.triangleMaterials[face]);
  }
  chartId++;
 }
 const expanded={...mesh,positions,indices,uvs,normals,vertexColors,materials:Array.isArray(mesh.materials)?mesh.materials.map(material=>({...material})):[],triangleMaterials,sourceVertexIndices};
 const packed=packUvIslands(expanded,{padding,epsilon});
 return Object.freeze({mesh:packed.mesh,report:Object.freeze({...packed.report,method:"angle-based-planar-charts",chartCount:groups.size,sourceTriangleCount:faceCount,angleThresholdDegrees,maxChartFaces,limitations:["Charts are segmented by shared geometric edges and face-normal angle; this is not a conformal or distortion-minimizing solver.","Highly curved charts may exhibit projection stretch; reduce angleThresholdDegrees to create smaller charts.","Packing uses axis-aligned bounding rectangles; rotate/polygon-pack optimization is not included."]})});
}

/** Measure angular and relative area distortion between source triangles and UV triangles. */
export function auditUvDistortion(mesh,{degenerateEpsilon=1e-12}={}){
 if(!mesh?.positions||!mesh?.indices||!mesh?.uvs||mesh.positions.length%3||mesh.uvs.length!==mesh.positions.length/3*2||mesh.indices.length%3)throw new TypeError("UV distortion audit requires matching indexed positions and UVs.");
 const angle=(opposite,sideA,sideB)=>Math.acos(Math.max(-1,Math.min(1,(sideA*sideA+sideB*sideB-opposite*opposite)/(2*sideA*sideB))));
 const triangles=[];let maxAngleError=0,totalAngleError=0,angleSamples=0,degenerateUv=0;
 for(let f=0;f<mesh.indices.length/3;f++){
  const ids=[mesh.indices[f*3],mesh.indices[f*3+1],mesh.indices[f*3+2]];
  if(ids.some(i=>!Number.isInteger(i)||i<0||i>=mesh.positions.length/3))throw new RangeError("UV distortion audit found an invalid index.");
  const p=ids.map(i=>[mesh.positions[i*3],mesh.positions[i*3+1],mesh.positions[i*3+2]]);
  const u=ids.map(i=>[mesh.uvs[i*2],mesh.uvs[i*2+1]]);
  const d3=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),d2=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const l3=[d3(p[0],p[1]),d3(p[1],p[2]),d3(p[2],p[0])],l2=[d2(u[0],u[1]),d2(u[1],u[2]),d2(u[2],u[0])];
  const area3=Math.sqrt(Math.max(0,((l3[0]+l3[1]+l3[2])*(-l3[0]+l3[1]+l3[2])*(l3[0]-l3[1]+l3[2])*(l3[0]+l3[1]-l3[2]))))/4;
  const area2=Math.abs((u[1][0]-u[0][0])*(u[2][1]-u[0][1])-(u[1][1]-u[0][1])*(u[2][0]-u[0][0]))/2;
  if(area3<=degenerateEpsilon)throw new Error("UV distortion audit cannot measure a degenerate source triangle.");
  if(area2<=degenerateEpsilon)degenerateUv++;
  const angles3=[angle(l3[1],l3[0],l3[2]),angle(l3[2],l3[0],l3[1]),angle(l3[0],l3[1],l3[2])];
  const angles2=[angle(l2[1],l2[0],l2[2]),angle(l2[2],l2[0],l2[1]),angle(l2[0],l2[1],l2[2])];
  const errors=angles3.map((value,i)=>Math.abs(value-angles2[i])*180/Math.PI);
  const localMax=Math.max(...errors);maxAngleError=Math.max(maxAngleError,localMax);totalAngleError+=errors.reduce((a,b)=>a+b,0);angleSamples+=3;
  triangles.push({triangle:f,areaScale:area2/area3,maxAngleErrorDegrees:localMax,degenerateUv:area2<=degenerateEpsilon});
 }
 let minScale=Infinity,maxScale=0;for(const triangle of triangles)if(triangle.areaScale>0){minScale=Math.min(minScale,triangle.areaScale);maxScale=Math.max(maxScale,triangle.areaScale);}if(!Number.isFinite(minScale))minScale=0;
 return Object.freeze({status:degenerateUv?"incomplete":"measured",triangleCount:triangles.length,degenerateUvTriangles:degenerateUv,
  maxAngleErrorDegrees:maxAngleError,meanAngleErrorDegrees:angleSamples?totalAngleError/angleSamples:0,
  minAreaScale:minScale,maxAreaScale:maxScale,areaScaleRatio:minScale>0?maxScale/minScale:Infinity,triangles:Object.freeze(triangles)});
}
