import { importAny3DModel } from "./meshImportAdapters.js";
self.onmessage = async event => {
 const {id,file}=event.data||{};if(!file)return;
 const report=(stage,progress,detail)=>self.postMessage({id,type:"progress",stage,progress,detail});
 try{
  report("Fájl ellenőrzése",5,file.name);
  await new Promise(resolve=>setTimeout(resolve,0));
  report(file.name.toLowerCase().endsWith(".3mf")?"3MF ZIP-csomag és XML feldolgozása":"Geometria beolvasása",15,"Háttérszálon fut");
  const result=await importAny3DModel(file);
  report("Normálvektorok és anyag-hozzárendelések előkészítése",82,"Csúcsok: "+result.mesh.vertexCount.toLocaleString("hu-HU")+" · háromszögek: "+result.mesh.triangleCount.toLocaleString("hu-HU"));
  const mesh=result.mesh;
  if(!mesh.normals && mesh.indices.length>=3){
   const normals=new Float32Array(mesh.positions.length);
   for(let i=0;i<mesh.indices.length;i+=3){
    const a=mesh.indices[i]*3,b=mesh.indices[i+1]*3,c=mesh.indices[i+2]*3;
    const abx=mesh.positions[b]-mesh.positions[a],aby=mesh.positions[b+1]-mesh.positions[a+1],abz=mesh.positions[b+2]-mesh.positions[a+2];
    const acx=mesh.positions[c]-mesh.positions[a],acy=mesh.positions[c+1]-mesh.positions[a+1],acz=mesh.positions[c+2]-mesh.positions[a+2];
    const nx=aby*acz-abz*acy,ny=abz*acx-abx*acz,nz=abx*acy-aby*acx;
    normals[a]+=nx;normals[a+1]+=ny;normals[a+2]+=nz;
    normals[b]+=nx;normals[b+1]+=ny;normals[b+2]+=nz;
    normals[c]+=nx;normals[c+1]+=ny;normals[c+2]+=nz;
   }
   for(let i=0;i<normals.length;i+=3){const length=Math.hypot(normals[i],normals[i+1],normals[i+2])||1;normals[i]/=length;normals[i+1]/=length;normals[i+2]/=length;}
   mesh.normals=normals;
  }
  const transfer=[];for(const key of ["positions","indices","triangleMaterials","vertexColors","uvs","normals"])if(mesh[key]?.buffer)transfer.push(mesh[key].buffer);
  for(const part of mesh.assemblyParts||[])for(const key of ["positions","indices","uvs","normals"])if(part.geometry?.[key]?.buffer)transfer.push(part.geometry[key].buffer);
  self.postMessage({id,type:"result",result},transfer);
 }catch(error){self.postMessage({id,type:"error",message:error?.message||String(error)});}
};