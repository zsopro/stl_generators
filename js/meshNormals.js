/** Chunked, cancellable area-weighted vertex-normal generation for large imported meshes. */
export async function computeVertexNormalsChunked(mesh,{chunkTriangles=20000,onProgress=()=>{},shouldCancel=()=>false,yieldControl=()=>new Promise(resolve=>setTimeout(resolve,0))}={}){
 const positions=mesh?.positions,indices=mesh?.indices;
 if(!positions||!indices||positions.length%3||indices.length%3)throw new TypeError("Normal generation requires valid indexed triangle geometry.");
 if(!Number.isInteger(chunkTriangles)||chunkTriangles<1||chunkTriangles>500000)throw new RangeError("chunkTriangles must be in [1, 500000].");
 const vertexCount=positions.length/3,triangleCount=indices.length/3,normals=new Float32Array(positions.length);
 for(let start=0;start<triangleCount;start+=chunkTriangles){
  if(shouldCancel())throw Object.assign(new Error("Normal generation was cancelled."),{name:"AbortError"});
  const end=Math.min(triangleCount,start+chunkTriangles);
  for(let face=start;face<end;face++){
   const ia=indices[face*3],ib=indices[face*3+1],ic=indices[face*3+2];
   if(!Number.isInteger(ia)||!Number.isInteger(ib)||!Number.isInteger(ic)||ia<0||ib<0||ic<0||ia>=vertexCount||ib>=vertexCount||ic>=vertexCount)throw new RangeError("Normal generation found an invalid triangle index.");
   const a=ia*3,b=ib*3,c=ic*3,abx=positions[b]-positions[a],aby=positions[b+1]-positions[a+1],abz=positions[b+2]-positions[a+2],acx=positions[c]-positions[a],acy=positions[c+1]-positions[a+1],acz=positions[c+2]-positions[a+2];
   const nx=aby*acz-abz*acy,ny=abz*acx-abx*acz,nz=abx*acy-aby*acx;
   normals[a]+=nx;normals[a+1]+=ny;normals[a+2]+=nz;normals[b]+=nx;normals[b+1]+=ny;normals[b+2]+=nz;normals[c]+=nx;normals[c+1]+=ny;normals[c+2]+=nz;
  }
  onProgress({phase:"faces",progress:Math.round(end/Math.max(1,triangleCount)*80),processed:end,total:triangleCount});
  await yieldControl();
 }
 for(let start=0;start<vertexCount;start+=chunkTriangles){
  if(shouldCancel())throw Object.assign(new Error("Normal generation was cancelled."),{name:"AbortError"});
  const end=Math.min(vertexCount,start+chunkTriangles);
  for(let vertex=start;vertex<end;vertex++){
   const i=vertex*3,length=Math.hypot(normals[i],normals[i+1],normals[i+2])||1;
   normals[i]/=length;normals[i+1]/=length;normals[i+2]/=length;
  }
  onProgress({phase:"normalize",progress:80+Math.round(end/Math.max(1,vertexCount)*20),processed:end,total:vertexCount});
  await yieldControl();
 }
 return normals;
}
