/** Deterministic UV island extraction and padded shelf packing for indexed meshes.
 * This first version packs existing UV islands; it does not unwrap meshes without UV0.
 * Vertices are duplicated at island boundaries so disconnected islands can be transformed independently.
 */
const keyPoint=(p,epsilon)=>p.map(v=>Math.round(Number(v)/epsilon)).join(",");
const close=(a,b,epsilon)=>Math.abs(a[0]-b[0])<=epsilon&&Math.abs(a[1]-b[1])<=epsilon;
function unionFind(size){const parent=Array.from({length:size},(_,i)=>i);const find=value=>{let root=value;while(parent[root]!==root)root=parent[root];while(parent[value]!==value){const next=parent[value];parent[value]=root;value=next;}return root;};return{find,join(a,b){a=find(a);b=find(b);if(a!==b)parent[b]=a;}};}
function edgeKey(a,b){return a<b?a+"|"+b:b+"|"+a;}
function minMax(values){let min=Infinity,max=-Infinity;for(const value of values){if(value<min)min=value;if(value>max)max=value;}return{min,max};}
function maxIslandDimension(islands,key){let max=0;for(const island of islands)if(island[key]>max)max=island[key];return max;}
function buildIslands(mesh,epsilon){
 const count=mesh.indices.length/3,uf=unionFind(count),edges=new Map();
 for(let face=0;face<count;face++){
  const ids=[mesh.indices[face*3],mesh.indices[face*3+1],mesh.indices[face*3+2]];
  for(let e=0;e<3;e++){
   const a=ids[e],b=ids[(e+1)%3],pa=keyPoint(mesh.positions.slice(a*3,a*3+3),epsilon),pb=keyPoint(mesh.positions.slice(b*3,b*3+3),epsilon);
   const key=edgeKey(pa,pb),entry={face,a,b,pa,pb,ua:[mesh.uvs[a*2],mesh.uvs[a*2+1]],ub:[mesh.uvs[b*2],mesh.uvs[b*2+1]]};
   const previous=edges.get(key)||[];
   for(const other of previous){
    const same=other.pa===pa;
    const uvA=same?other.ua:other.ub,uvB=same?other.ub:other.ua;
    if(close(uvA,entry.ua,epsilon)&&close(uvB,entry.ub,epsilon))uf.join(face,other.face);
   }
   previous.push(entry);edges.set(key,previous);
  }
 }
 const groups=new Map();
 for(let face=0;face<count;face++){const root=uf.find(face);if(!groups.has(root))groups.set(root,[]);groups.get(root).push(face);}
 return [...groups.values()].map((faces,index)=>({id:"uv-island-"+(index+1),faces}));
}
function packRectangles(islands,scale,padding){
 const sorted=[...islands].sort((a,b)=>Math.max(b.width,b.height)-Math.max(a.width,a.height)||b.height-a.height||a.id.localeCompare(b.id));
 let x=padding,y=padding,rowHeight=0;const placements=new Map();
 for(const island of sorted){
  const w=island.width*scale,h=island.height*scale;
  if(x+w+padding>1+1e-10){x=padding;y+=rowHeight+padding;rowHeight=0;}
  if(y+h+padding>1+1e-10)return null;
  placements.set(island.id,{x,y,width:w,height:h});
  x+=w+padding;rowHeight=Math.max(rowHeight,h);
 }
 return placements;
}
export function packUvIslands(mesh,{padding=0.01,epsilon=1e-6,maxBinaryIterations=36}={}){
 if(!mesh||!mesh.positions||!mesh.indices||!mesh.uvs)throw new TypeError("UV packing requires positions, indices and UV0 buffers.");
 if(!mesh.indices.length||mesh.positions.length%3||mesh.indices.length%3||mesh.uvs.length!==mesh.positions.length/3*2)throw new TypeError("UV packing received inconsistent geometry/UV buffers.");
 if(!Number.isFinite(padding)||padding<0||padding>=0.25)throw new RangeError("UV padding must be finite and in [0, 0.25).");
 if(!Number.isFinite(epsilon)||epsilon<=0)throw new RangeError("UV epsilon must be positive and finite.");
 const vertexCount=mesh.positions.length/3;
 for(const index of mesh.indices)if(!Number.isInteger(index)||index<0||index>=vertexCount)throw new RangeError("UV packing found an invalid mesh index.");
 for(const value of mesh.uvs)if(!Number.isFinite(value))throw new TypeError("UV packing cannot process non-finite UV coordinates.");
 const islands=buildIslands(mesh,epsilon);
 for(const island of islands){
  const vertices=new Set(island.faces.flatMap(face=>[mesh.indices[face*3],mesh.indices[face*3+1],mesh.indices[face*3+2]]));
  island.vertices=[...vertices];const u=island.vertices.map(i=>mesh.uvs[i*2]),v=island.vertices.map(i=>mesh.uvs[i*2+1]);
  const uRange=minMax(u),vRange=minMax(v);island.minU=uRange.min;island.maxU=uRange.max;island.minV=vRange.min;island.maxV=vRange.max;
  island.width=Math.max(island.maxU-island.minU,epsilon);island.height=Math.max(island.maxV-island.minV,epsilon);
 }
 let low=0,high=Math.min(1/maxIslandDimension(islands,"width"),1/maxIslandDimension(islands,"height")),best=null;
 for(let i=0;i<maxBinaryIterations;i++){const mid=(low+high)/2,layout=packRectangles(islands,mid,padding);if(layout){low=mid;best=layout;}else high=mid;}
 if(!best)throw new Error("UV islands cannot be packed with the requested padding.");
 const positions=[],indices=[],uvs=[],sourceVertexIndices=[],uv2=mesh.uv2?[]:null,normals=mesh.normals?[]:null,vertexColors=mesh.vertexColors?[]:null;
 const colorWidth=vertexColors?mesh.vertexColors.length/vertexCount:0,triangleMaterials=mesh.triangleMaterials?Array.from(mesh.triangleMaterials):null;
 const faceToIsland=new Map();for(const island of islands)for(const face of island.faces)faceToIsland.set(face,island);
 const vertexMap=new Map();
 for(let face=0;face<mesh.indices.length/3;face++){
  const island=faceToIsland.get(face),place=best.get(island.id);
  for(let corner=0;corner<3;corner++){
   const source=mesh.indices[face*3+corner],key=island.id+":"+source;
   let target=vertexMap.get(key);
   if(target===undefined){
    target=positions.length/3;vertexMap.set(key,target);
    positions.push(...mesh.positions.slice(source*3,source*3+3));
    sourceVertexIndices.push(mesh.sourceVertexIndices?.[source]??source);
    if(normals)normals.push(...mesh.normals.slice(source*3,source*3+3));
    if(uv2)uv2.push(...mesh.uv2.slice(source*2,source*2+2));
    if(vertexColors)vertexColors.push(...mesh.vertexColors.slice(source*colorWidth,source*colorWidth+colorWidth));
    const u=mesh.uvs[source*2]-island.minU,v=mesh.uvs[source*2+1]-island.minV;
    uvs.push(place.x+u*low,place.y+v*low);
   }
   indices.push(target);
  }
 }
 return Object.freeze({mesh:Object.freeze({...mesh,positions,indices,uvs,sourceVertexIndices,uv2,normals,vertexColors}),report:Object.freeze({
  islandCount:islands.length,sourceVertexCount:vertexCount,outputVertexCount:positions.length/3,triangleCount:indices.length/3,
  padding,scale:low,packed:true,atlasBounds:(()=>{let minU=Infinity,minV=Infinity,maxU=-Infinity,maxV=-Infinity;for(let i=0;i<uvs.length;i+=2){minU=Math.min(minU,uvs[i]);maxU=Math.max(maxU,uvs[i]);minV=Math.min(minV,uvs[i+1]);maxV=Math.max(maxV,uvs[i+1]);}return{minU,minV,maxU,maxV};})(),
  limitations:["Existing UV islands are packed; this function does not generate UVs for meshes without UV0.","Axis-aligned bounding rectangles are used, so packing efficiency may be lower than rotated polygon packing.","Disconnected islands are vertex-split; vertex/normal/color attributes are duplicated at island boundaries."]
 })});
}
