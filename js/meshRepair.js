/** Conservative repair plus bounded planar boundary-loop capping. */
function faceArea2(p,a,b,c){
  const ia=a*3,ib=b*3,ic=c*3,ux=p[ib]-p[ia],uy=p[ib+1]-p[ia+1],uz=p[ib+2]-p[ia+2],vx=p[ic]-p[ia],vy=p[ic+1]-p[ia+1],vz=p[ic+2]-p[ia+2];
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;return x*x+y*y+z*z;
}
function validateRepairInput(mesh){
  if(!mesh||!mesh.positions||!mesh.indices||mesh.indices.length%3)throw new Error("A javításhoz érvényes háromszögindex-lista szükséges.");
  if(mesh.positions.length%3!==0||mesh.vertexCount!==mesh.positions.length/3)throw new Error("A csúcsadatok hossza és a csúcsszám nem egyezik.");
  if(mesh.triangleCount!==mesh.indices.length/3)throw new Error("A háromszögszám és az indexlista hossza nem egyezik.");
  if(!mesh.vertexCount||!mesh.triangleCount)throw new Error("Az üres háló nem javítható.");
  for(let i=0;i<mesh.positions.length;i++)if(!Number.isFinite(mesh.positions[i]))throw new Error(`Nem véges koordináta a(z) ${Math.floor(i/3)}. csúcsnál.`);
  for(let i=0;i<mesh.indices.length;i++){const v=mesh.indices[i];if(!Number.isInteger(v)||v<0||v>=mesh.vertexCount)throw new Error(`Érvénytelen hálóindex a(z) ${i}. pozíción.`);}
  for(const [key,stride] of [["vertexColors",null],["uvs",2],["normals",3]]){
    const values=mesh[key];if(!values)continue;
    const validColor=key==="vertexColors"&&(values.length===mesh.vertexCount*3||values.length===mesh.vertexCount*4);
    if(!validColor&&(stride===null||values.length!==mesh.vertexCount*stride))throw new Error(`A(z) ${key} attribútum hossza nem egyezik a csúcsszámmal.`);
  }
  if(mesh.triangleMaterials&&mesh.triangleMaterials.length!==mesh.triangleCount)throw new Error("A háromszög-anyagindexek száma nem egyezik a háromszögek számával.");
}
function findBoundaryLoops(indices){
  const edges=new Map();
  for(let i=0;i<indices.length;i+=3)for(const [a,b] of [[indices[i],indices[i+1]],[indices[i+1],indices[i+2]],[indices[i+2],indices[i]]]){
    const key=a<b?a+":"+b:b+":"+a,entry=edges.get(key)||{count:0,a,b};entry.count++;edges.set(key,entry);
  }
  const boundary=[...edges.values()].filter(e=>e.count===1),out=new Map(),incoming=new Map();
  for(const e of boundary){if(!out.has(e.a))out.set(e.a,[]);out.get(e.a).push(e.b);incoming.set(e.b,(incoming.get(e.b)||0)+1);}
  const eligible=new Set(boundary.filter(e=>out.get(e.a)?.length===1&&incoming.get(e.a)===1).map(e=>e.a));
  const used=new Set(),loops=[];
  for(const start of eligible){if(used.has(start))continue;const loop=[start];let current=start,closed=false;
    for(let guard=0;guard<=64;guard++){const nexts=out.get(current);if(!nexts||nexts.length!==1)break;const next=nexts[0];if(next===start){closed=true;break;}if(!eligible.has(next)||used.has(next))break;loop.push(next);current=next;}
    if(closed&&loop.length>=3&&loop.length<=64){loop.forEach(v=>used.add(v));loops.push(loop);}
  }
  return {loops,openBoundaryCount:boundary.length};
}
export function repairMeshConservatively(mesh,options={}){
  validateRepairInput(mesh);
  const capPlanarBoundaries=options.capPlanarBoundaries!==false;
  const kept=[],keptFaceIds=[],seen=new Set();let removedDegenerate=0,removedDuplicate=0;
  for(let i=0;i<mesh.indices.length;i+=3){
    const a=mesh.indices[i],b=mesh.indices[i+1],c=mesh.indices[i+2];
    if(a===b||b===c||c===a||faceArea2(mesh.positions,a,b,c)<=1e-16){removedDegenerate++;continue;}
    const key=[a,b,c].sort((x,y)=>x-y).join(":");if(seen.has(key)){removedDuplicate++;continue;}seen.add(key);kept.push(a,b,c);keptFaceIds.push(i/3);
  }
  if(!kept.length)throw new Error("A javítás után nem maradna egyetlen érvényes háromszög sem.");
  const positions=Array.from(mesh.positions),indices=kept.slice(),boundary=findBoundaryLoops(indices),capCenters=[];
  let filledLoops=0,filledTriangles=0,skippedLoops=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<positions.length;i+=3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],positions[i+k]);max[k]=Math.max(max[k],positions[i+k]);}
  const diagonal=Math.hypot(max[0]-min[0],max[1]-min[1],max[2]-min[2]),tolerance=Math.max(1e-5,diagonal*1e-5);
  for(const loop of (capPlanarBoundaries?boundary.loops:[])){
    const center=[0,0,0];for(const vertex of loop)for(let k=0;k<3;k++)center[k]+=positions[vertex*3+k]/loop.length;
    const a=loop[0],b=loop[1],c=loop[2],u=[positions[b*3]-positions[a*3],positions[b*3+1]-positions[a*3+1],positions[b*3+2]-positions[a*3+2]],v=[positions[c*3]-positions[a*3],positions[c*3+1]-positions[a*3+1],positions[c*3+2]-positions[a*3+2]];
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],nl=Math.hypot(...n);if(nl<1e-12){skippedLoops++;continue;}
    const maxDeviation=loop.reduce((d,id)=>Math.max(d,Math.abs((positions[id*3]-positions[a*3])*n[0]+(positions[id*3+1]-positions[a*3+1])*n[1]+(positions[id*3+2]-positions[a*3+2])*n[2])/nl),0);
    const diameter=Math.max(...loop.map(id=>Math.hypot(positions[id*3]-center[0],positions[id*3+1]-center[1],positions[id*3+2]-center[2])));
    if(maxDeviation>tolerance||diameter>Math.max(2,diagonal*.02)){skippedLoops++;continue;}
    const centerIndex=positions.length/3;positions.push(...center);capCenters.push({index:centerIndex,loop});
    for(let i=0;i<loop.length;i++){const from=loop[i],to=loop[(i+1)%loop.length];indices.push(to,from,centerIndex);filledTriangles++;}
    filledLoops++;
  }
  const originalVertexCount=mesh.vertexCount;
  const used=[...new Set(indices)].sort((a,b)=>a-b),remap=new Map(used.map((v,i)=>[v,i])),compactPositions=new Float32Array(used.length*3);
  used.forEach((old,i)=>compactPositions.set(positions.slice(old*3,old*3+3),i*3));
  const compactIndices=new Uint32Array(indices.map(v=>remap.get(v)));
  const capByIndex=new Map(capCenters.map(item=>[item.index,item.loop]));
  const vertexAttributes={};
  for(const key of ["vertexColors","uvs","normals"]){
    const source=mesh[key];if(!source)continue;
    const stride=source.length/originalVertexCount,target=new Float32Array(used.length*stride);
    used.forEach((old,i)=>{
      const offset=i*stride,loop=capByIndex.get(old);
      if(!loop){if(old<originalVertexCount)target.set(source.slice(old*stride,(old+1)*stride),offset);return;}
      for(let channel=0;channel<stride;channel++){let sum=0;for(const vertex of loop)sum+=source[vertex*stride+channel];target[offset+channel]=sum/loop.length;}
      if(key==="normals"&&stride===3){const length=Math.hypot(target[offset],target[offset+1],target[offset+2]);if(length>1e-12)for(let k=0;k<3;k++)target[offset+k]/=length;}
    });
    vertexAttributes[key]=target;
  }
  const compactTriangleMaterials=mesh.triangleMaterials?new Uint32Array([
    ...keptFaceIds.map(face=>mesh.triangleMaterials[face]??0xffffffff),
    ...Array(filledTriangles).fill(0xffffffff)
  ]):null;
  const boundsMin=[Infinity,Infinity,Infinity],boundsMax=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<compactPositions.length;i+=3)for(let k=0;k<3;k++){boundsMin[k]=Math.min(boundsMin[k],compactPositions[i+k]);boundsMax[k]=Math.max(boundsMax[k],compactPositions[i+k]);}
  const resultMesh={...mesh,...vertexAttributes,positions:compactPositions,indices:compactIndices,triangleMaterials:compactTriangleMaterials||mesh.triangleMaterials,vertexCount:used.length,triangleCount:compactIndices.length/3,bounds:{min:boundsMin,max:boundsMax,size:boundsMax.map((x,k)=>x-boundsMin[k])}};
  return {mesh:resultMesh,changes:{removedDegenerate,removedDuplicate,removedUnusedVertices:mesh.vertexCount-used.length+filledLoops,filledLoops,filledTriangles,skippedLoops,unclosedBoundaryEdges:boundary.openBoundaryCount-filledTriangles},changed:removedDegenerate+removedDuplicate+filledTriangles+(mesh.vertexCount-used.length)>0};
}
