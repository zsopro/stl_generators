/**
 * Közös hálóbontó: összefüggő héjak és fájlban tárolt lapcsoportok szétválasztása.
 * Környezetfüggetlen (főszál, Web Worker, Node); a bemeneti hálót nem módosítja.
 */
export const MAX_HEURISTIC_PARTS = 256;

export function computeBounds(positions) {
  if(!positions.length)return {min:[0,0,0],max:[0,0,0],size:[0,0,0]};
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<positions.length;i+=3)for(let a=0;a<3;a++){const v=positions[i+a];if(v<min[a])min[a]=v;if(v>max[a])max[a]=v;}
  return {min,max,size:max.map((v,i)=>v-min[i])};
}
function assertMesh(mesh) {
  const count=mesh?.vertexCount;
  if(!Number.isInteger(count)||count<1||!mesh.positions||mesh.positions.length!==count*3)throw new Error("Invalid mesh vertex buffer.");
  for(const index of mesh.indices)if(!Number.isInteger(index)||index<0||index>=count)throw new Error("Invalid mesh triangle index.");
}
function buildPart(mesh,faces,{id,name,splitMethod,metadata={}}) {
  const map=new Map(),positions=[],indices=[],triangleMaterialIndices=[],attributes=[];
  // A csatornaszám a forrásból adódik (pl. RGB vagy RGBA csúcsszín).
  for(const [source,target] of [["normals","normals"],["vertexColors","colors"],["uvs","uvs"]])
    if(mesh[source])attributes.push({target,data:mesh[source],stride:mesh[source].length/mesh.vertexCount,out:[]});
  for(const face of faces){
    for(let corner=0;corner<3;corner++){
      const old=mesh.indices[face*3+corner];
      let next=map.get(old);
      if(next===undefined){
        next=map.size;map.set(old,next);
        positions.push(mesh.positions[old*3],mesh.positions[old*3+1],mesh.positions[old*3+2]);
        for(const item of attributes)for(let c=0;c<item.stride;c++)item.out.push(item.data[old*item.stride+c]);
      }
      indices.push(next);
    }
    if(mesh.triangleMaterials){const material=Number(mesh.triangleMaterials[face]);triangleMaterialIndices.push(Number.isInteger(material)?material:0xffffffff);}
  }
  const typed=Float32Array.from(positions);
  const channels=Object.fromEntries(attributes.map(item=>[item.target,Float32Array.from(item.out)]));
  return {id,name,kind:"mesh",selectable:true,geometry:{positions:typed,indices:Uint32Array.from(indices),...channels},
    bounds:computeBounds(typed),vertexCount:typed.length/3,triangleCount:indices.length/3,
    materialIds:(mesh.materials||[]).map((_,i)=>String(i)),
    metadata:{sourceFormat:mesh.format,splitMethod,...(mesh.triangleMaterials?{triangleMaterialIndices}:{}),...metadata}};
}

/** Koordináta szerint hegesztett csúcsok alapján összefüggő héjakra bont. */
export function splitMeshConnectedComponents(mesh,{maxParts=Infinity}={}) {
  assertMesh(mesh);
  const count=mesh.vertexCount,positions=mesh.positions,parent=Uint32Array.from({length:count},(_,i)=>i);
  const find=x=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x];}return x;};
  const union=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[b]=a;};
  const {min,max,size}=computeBounds(positions);
  const magnitude=Math.max(...[...min,...max].map(Math.abs),Number.MIN_VALUE);
  const tolerance=Math.max(Math.max(...size)*1e-7,magnitude*Number.EPSILON*8,Number.MIN_VALUE),spatial=new Map();
  for(let i=0;i<count;i++){
    const key=Math.round(positions[i*3]/tolerance)+","+Math.round(positions[i*3+1]/tolerance)+","+Math.round(positions[i*3+2]/tolerance);
    const previous=spatial.get(key);
    if(previous===undefined)spatial.set(key,i);else union(previous,i);
  }
  spatial.clear();
  for(let i=0;i<mesh.indices.length;i+=3){union(mesh.indices[i],mesh.indices[i+1]);union(mesh.indices[i],mesh.indices[i+2]);}
  const groups=new Map();
  for(let face=0;face<mesh.indices.length/3;face++){const root=find(mesh.indices[face*3]);if(!groups.has(root))groups.set(root,[]);groups.get(root).push(face);}
  if(groups.size>maxParts)return null;
  return [...groups.values()].map((faces,i)=>buildPart(mesh,faces,{id:`part-${i+1}`,name:`Alkatrész ${i+1}`,splitMethod:"welded-vertex-connectivity"}));
}

/** A fájlban tárolt, háromszögenkénti csoportazonosító szerint bont. */
export function splitMeshByTriangleGroups(mesh,groupIds,{property="group"}={}) {
  assertMesh(mesh);
  if(groupIds?.length!==mesh.indices.length/3)throw new Error("Triangle group channel length does not match the mesh.");
  const groups=new Map();
  for(let face=0;face<groupIds.length;face++){const id=groupIds[face];if(!groups.has(id))groups.set(id,[]);groups.get(id).push(face);}
  return [...groups].map(([value,faces],i)=>buildPart(mesh,faces,{id:`part-${i+1}`,name:`${property} ${value}`,splitMethod:"file-group-attribute",metadata:{groupProperty:property,groupValue:value}}));
}

/** STL/PLY import utáni alkatrészbontás; más formátum natív assemblyParts listáját nem érinti. */
export function splitImportedMesh(mesh) {
  if(!["stl","ply"].includes(mesh.format)||mesh.assemblySplitProcessed)return mesh;
  mesh.assemblySplitProcessed=true;
  const warnings=mesh.assemblyWarnings=[];
  let parts;
  if(mesh.triangleGroups){
    parts=splitMeshByTriangleGroups(mesh,mesh.triangleGroups,{property:mesh.triangleGroupProperty});
    if(parts.length>1)warnings.push(`A PLY ${parts.length} objektuma a fájlban tárolt „${mesh.triangleGroupProperty}” mező alapján lett szétválasztva.`);
  }
  if(!parts||parts.length===1){
    parts=splitMeshConnectedComponents(mesh,{maxParts:mesh.format==="ply"?MAX_HEURISTIC_PARTS:Infinity});
    if(!parts)warnings.push(`A PLY több mint ${MAX_HEURISTIC_PARTS} különálló héjból áll (jellemzően szkennelési töredékek), ezért egy objektumként jelenik meg.`);
    else if(parts.length>1)warnings.push(mesh.format==="stl"
      ?`STL connected-component separation found ${parts.length} independent shells. STL itself does not store assembly hierarchy or part names.`
      :`A PLY ${parts.length} különálló héja geometriai összefüggőség alapján lett szétválasztva; a fájl nem tárol objektumneveket.`);
  }
  if(parts?.length>1)mesh.assemblyParts=parts;
  return mesh;
}
