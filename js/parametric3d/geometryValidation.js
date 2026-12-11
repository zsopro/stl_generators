/**
 * Independent indexed-triangle mesh checks used after geometric-kernel operations.
 * This is a structural verifier, not a substitute for an external CAD/slicer check.
 */
export function validateClosedTriangleMesh({positions,indices}, {areaEpsilon=1e-10,volumeEpsilon=1e-9}={}) {
  if(!positions||positions.length<12||positions.length%3)throw new Error("A háló csúcsponttömbje érvénytelen.");
  if(!indices||indices.length<12||indices.length%3)throw new Error("A háló háromszögindex-tömbje érvénytelen.");
  const vertexCount=positions.length/3;
  for(let i=0;i<positions.length;i++)if(!Number.isFinite(Number(positions[i])))throw new Error(`Nem véges koordináta: ${i}.`);
  const edges=new Map(),faces=new Set();let signedVolume6=0,degenerate=0;
  const point=i=>[Number(positions[i*3]),Number(positions[i*3+1]),Number(positions[i*3+2])];
  for(let i=0;i<indices.length;i+=3){
    const a=Number(indices[i]),b=Number(indices[i+1]),c=Number(indices[i+2]);
    for(const index of [a,b,c])if(!Number.isInteger(index)||index<0||index>=vertexCount)throw new Error(`Érvénytelen csúcsindex: ${index}.`);
    if(a===b||b===c||c===a){degenerate++;continue;}
    const face=[a,b,c].sort((x,y)=>x-y).join(":");
    if(faces.has(face))throw new Error("Duplikált háromszög található a hálóban.");
    faces.add(face);
    const p=point(a),q=point(b),r=point(c);
    const ux=q[0]-p[0],uy=q[1]-p[1],uz=q[2]-p[2],vx=r[0]-p[0],vy=r[1]-p[1],vz=r[2]-p[2];
    const cx=uy*vz-uz*vy,cy=uz*vx-ux*vz,cz=ux*vy-uy*vx;
    if((cx*cx+cy*cy+cz*cz)*0.25<=areaEpsilon)degenerate++;
    signedVolume6+=p[0]*(q[1]*r[2]-q[2]*r[1])+p[1]*(q[2]*r[0]-q[0]*r[2])+p[2]*(q[0]*r[1]-q[1]*r[0]);
    for(const [u,v] of [[a,b],[b,c],[c,a]]){
      const key=u<v?`${u}:${v}`:`${v}:${u}`;
      const entry=edges.get(key)||{count:0,direction:0};
      entry.count++;entry.direction+=u<v?1:-1;edges.set(key,entry);
    }
  }
  if(degenerate)throw new Error(`Degenerált háromszög található: ${degenerate}.`);
  const boundary=[...edges.values()].filter(edge=>edge.count===1).length;
  const nonManifold=[...edges.values()].filter(edge=>edge.count>2).length;
  const inconsistent=[...edges.values()].filter(edge=>edge.count===2&&edge.direction!==0).length;
  const volume=Math.abs(signedVolume6/6);
  if(boundary)throw new Error(`Nyitott él található: ${boundary}.`);
  if(nonManifold)throw new Error(`Nem-manifold él található: ${nonManifold}.`);
  if(inconsistent)throw new Error(`Inkonzisztens élirány található: ${inconsistent}.`);
  if(!Number.isFinite(volume)||volume<=volumeEpsilon)throw new Error("A háló térfogata nulla vagy érvénytelen.");
  return {valid:true,vertexCount,triangleCount:indices.length/3,uniqueEdgeCount:edges.size,boundaryEdges:0,nonManifoldEdges:0,inconsistentEdges:0,volumeMm3:volume};
}
