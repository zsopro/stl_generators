/** Conservative, opt-in mesh repair. Only removes degenerate/duplicate faces and unused vertices. */
function faceArea2(p, a, b, c) {
  const ia=a*3, ib=b*3, ic=c*3;
  const ux=p[ib]-p[ia], uy=p[ib+1]-p[ia+1], uz=p[ib+2]-p[ia+2];
  const vx=p[ic]-p[ia], vy=p[ic+1]-p[ia+1], vz=p[ic+2]-p[ia+2];
  const x=uy*vz-uz*vy, y=uz*vx-ux*vz, z=ux*vy-uy*vx;
  return x*x+y*y+z*z;
}
export function repairMeshConservatively(mesh) {
  if (!mesh || !mesh.positions || !mesh.indices || mesh.indices.length % 3) throw new Error("A javításhoz érvényes háromszögindex-lista szükséges.");
  const kept=[], seen=new Set(); let removedDegenerate=0, removedDuplicate=0;
  for(let i=0;i<mesh.indices.length;i+=3){
    const a=mesh.indices[i],b=mesh.indices[i+1],c=mesh.indices[i+2];
    if (![a,b,c].every(v=>Number.isInteger(v)&&v>=0&&v<mesh.vertexCount) ||
        ![a,b,c].every(v=>Number.isFinite(mesh.positions[v*3])&&Number.isFinite(mesh.positions[v*3+1])&&Number.isFinite(mesh.positions[v*3+2]))) {
      throw new Error("Hibás index vagy nem véges koordináta miatt a biztonságos javítás leállt.");
    }
    if(a===b||b===c||c===a||faceArea2(mesh.positions,a,b,c)<=1e-16){removedDegenerate++;continue;}
    const key=[a,b,c].sort((x,y)=>x-y).join(":");
    if(seen.has(key)){removedDuplicate++;continue;}
    seen.add(key);kept.push(a,b,c);
  }
  if(!kept.length) throw new Error("A javítás után nem maradna egyetlen érvényes háromszög sem.");
  const used=[...new Set(kept)].sort((a,b)=>a-b), remap=new Map(used.map((v,i)=>[v,i]));
  const positions=new Float32Array(used.length*3);
  used.forEach((old,i)=>positions.set(mesh.positions.slice(old*3,old*3+3),i*3));
  const indices=new Uint32Array(kept.map(v=>remap.get(v)));
  return {mesh:{...mesh,positions,indices,vertexCount:used.length,triangleCount:indices.length/3},
    changes:{removedDegenerate,removedDuplicate,removedUnusedVertices:mesh.vertexCount-used.length},
    changed:removedDegenerate+removedDuplicate+(mesh.vertexCount-used.length)>0};
}
