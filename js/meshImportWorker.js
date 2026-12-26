import { importAny3DModel } from "./meshImportAdapters.js";
self.onmessage = async event => {
 const {id,file}=event.data||{};if(!file)return;
 const report=(stage,progress,detail)=>self.postMessage({id,type:"progress",stage,progress,detail});
 try{
  report("Fájl ellenőrzése",5,file.name);
  await new Promise(resolve=>setTimeout(resolve,0));
  report(file.name.toLowerCase().endsWith(".3mf")?"3MF ZIP-csomag és XML feldolgozása":"Geometria beolvasása",15,"Háttérszálon fut");
  const result=await importAny3DModel(file);
  report("Háló és anyag-hozzárendelések előkészítése",82,"Csúcsok: "+result.mesh.vertexCount.toLocaleString("hu-HU")+" · háromszögek: "+result.mesh.triangleCount.toLocaleString("hu-HU"));
  const transfer=[];for(const key of ["positions","indices","triangleMaterials","vertexColors","uvs","normals"])if(result.mesh[key]?.buffer)transfer.push(result.mesh[key].buffer);
  self.postMessage({id,type:"result",result},transfer);
 }catch(error){self.postMessage({id,type:"error",message:error?.message||String(error)});}
};