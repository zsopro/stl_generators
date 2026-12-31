import {importAny3DModel,detectMeshImportFormatFromFile} from "./meshImportAdapters.js";
import {computeVertexNormalsChunked} from "./meshNormals.js";
import {splitImportedMesh} from "./meshComponents.js";
const cancelled=new Set();
self.onmessage=async event=>{
 const data=event.data||{},id=data.id;
 if(data.type==="cancel"){cancelled.add(id);return;}
 const {file,options={}}=data;if(!file)return;
 const report=(stage,progress,detail)=>self.postMessage({id,type:"progress",stage,progress,detail});
 const isCancelled=()=>cancelled.has(id);
 try{
  report("Fájl ellenőrzése",3,file.name||"Modell");
  await new Promise(resolve=>setTimeout(resolve,0));
  if(isCancelled())throw Object.assign(new Error("A modellimport megszakadt."),{name:"AbortError"});
  report(file.name?.toLowerCase().endsWith(".3mf")?"3MF ZIP-csomag és XML feldolgozása":"Geometria beolvasása",12,"Háttérszálon fut");
  // A Three.js importmap Web Workerben nem érvényes, ezért a glTF/GLB a főszálon töltődik be.
  if(["gltf","glb"].includes(await detectMeshImportFormatFromFile(file))){self.postMessage({id,type:"main-thread-required"});return;}
  const result=await importAny3DModel(file,options);
  if(isCancelled())throw Object.assign(new Error("A modellimport megszakadt."),{name:"AbortError"});
  const mesh=result.mesh;
  report("Geometria beolvasva",80,"Csúcsok: "+mesh.vertexCount.toLocaleString("hu-HU")+" · háromszögek: "+mesh.triangleCount.toLocaleString("hu-HU"));
  if(!mesh.normals&&mesh.indices.length>=3){
   mesh.normals=await computeVertexNormalsChunked(mesh,{
    chunkTriangles:20000,shouldCancel:isCancelled,
    onProgress:progress=>report(progress.phase==="faces"?"Felületi normálok számítása":"Normálvektorok normalizálása",82+Math.round(progress.progress*.16),progress.processed.toLocaleString("hu-HU")+" / "+progress.total.toLocaleString("hu-HU"))
   });
  }
  if(isCancelled())throw Object.assign(new Error("A modellimport megszakadt."),{name:"AbortError"});
  if(mesh.format==="stl"||mesh.format==="ply"){
   report("Alkatrészek és különálló héjak felismerése",98,"Kapcsolódó facetek összerendezése háttérszálon");
   splitImportedMesh(mesh);
  }
  const buffers=new Set();
  for(const key of ["positions","indices","triangleMaterials","vertexColors","uvs","uv2","normals"])if(mesh[key]?.buffer)buffers.add(mesh[key].buffer);
  for(const part of mesh.assemblyParts||[])for(const key of ["positions","indices","uvs","uv2","normals","colors"])if(part.geometry?.[key]?.buffer)buffers.add(part.geometry[key].buffer);
  report("Adatok átadása a megjelenítőnek",99,"A nagy tömbök másolás nélkül kerülnek átadásra.");
  self.postMessage({id,type:"result",result},[...buffers]);
 }catch(error){
  self.postMessage({id,type:"error",message:error?.message||String(error),name:error?.name||"Error"});
 }finally{cancelled.delete(id);}
};
