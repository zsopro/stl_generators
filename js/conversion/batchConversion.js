/** Batch 3D conversion orchestration. Imports through the shared mesh adapters and exports through Export Manager. */
import { importAny3DModel } from "../meshImportAdapters.js";
import { createAssetFromImportedMesh } from "../genericAssetAdapters.js";
import { planExport, exportGenericAsset, registerThreeGltfExporters } from "../exportManager.js";

const TARGET_PRESERVATION = Object.freeze({
  stl: ["geometry"],
  "3mf": ["geometry","materials","colors","assembly"],
  obj: ["geometry","normals","uv","materials"],
  ply: ["geometry","normals","vertex-color"],
  gltf: ["geometry","normals","uv","materials","scene"],
  glb: ["geometry","normals","uv","materials","scene"]
});
function baseName(name){const value=String(name||"model");const dot=value.lastIndexOf(".");return (dot>0?value.slice(0,dot):value).replace(/[^a-zA-Z0-9._-]+/g,"_")||"model";}
function sourceFeatures(asset){
 const meshes=asset.meshes;
 return {normals:meshes.every(m=>!!m.normals),uv:meshes.every(m=>!!m.uvs),materials:meshes.some(m=>m.materials?.length),colors:meshes.some(m=>m.vertexColors||m.triangleMaterials),assembly:meshes.length>1,scene:meshes.length>1,textures:meshes.some(m=>m.metadata?.textures?.length)};
}
function lossReport(asset,target,plan){
 const f=sourceFeatures(asset),supported=new Set(TARGET_PRESERVATION[target]||["geometry"]),losses=[];
 for(const [key,label] of [["normals","Normáladatok"],["uv","UV-koordináták"],["materials","Anyagdefiníciók"],["colors","Szín-hozzárendelések"],["assembly","Többalkatrészes szerkezet"],["textures","Textúraképek"],["scene","Jelenethierarchia"]]){
  if(f[key]&&!supported.has(key))losses.push({attribute:key,severity:"loss",message:label+" nem garantált a célformátumban."});
 }
 for(const warning of plan.warnings)losses.push({attribute:"capability",severity:"warning",message:warning});
 return {complete:losses.length===0,losses,sourceFeatures:f,targetCapabilities:[...(TARGET_PRESERVATION[target]||[])]};
}
export function planBatchConversion(files,targetFormat){
 if(!Array.isArray(files)||!files.length)throw new TypeError("Legalább egy forrásfájl szükséges.");
 const target=String(targetFormat||"").toLowerCase().replace(/^\./,"");
 return {targetFormat:target,items:files.map(file=>({name:file?.name||"model",size:file?.size??null,targetFormat:target}))};
}
/** Each file is isolated: one failure never discards successful conversions. */
export async function convertFilesBatch(files,targetFormat,{signal,onProgress,onItem,exportOptions={},unitOverride=null,gltfDependencies=null}={}){
 const plan=planBatchConversion(files,targetFormat),results=[],total=files.length;
 if(gltfDependencies&&(targetFormat==="gltf"||targetFormat==="glb"))registerThreeGltfExporters(gltfDependencies,{replace:true});
 for(let index=0;index<total;index++){
  if(signal?.aborted)throw new DOMException("A kötegelt konvertálás megszakítva.","AbortError");
  const file=files[index],item={index,name:file?.name||"model",status:"processing",progress:0};
  try{
   const imported=await importAny3DModel(file);
   const asset=createAssetFromImportedMesh(imported.mesh,{unitOverride});
   const exportPlan=planExport(asset,targetFormat);
   const report=lossReport(asset,String(targetFormat).toLowerCase().replace(/^\\./,""),exportPlan);
   if(!exportPlan.available)throw new Error("A célformátumhoz nincs aktív exportadapter: "+targetFormat);
   if(signal?.aborted)throw new DOMException("A kötegelt konvertálás megszakítva.","AbortError");
   const exported=await exportGenericAsset(asset,targetFormat,exportOptions);
   item.status="success";item.blob=exported.blob||null;item.url=exported.url||null;
   item.filename=baseName(file.name)+"."+String(targetFormat).replace(/^\\./,"");
   item.lossReport=report;item.warnings=[...(imported.warnings||[]),...(exported.warnings||[])];
   item.assetSummary={meshCount:asset.meshes.length,vertexCount:asset.meshes.reduce((n,m)=>n+m.vertexCount,0),triangleCount:asset.meshes.reduce((n,m)=>n+m.triangleCount,0)};
  }catch(error){if(error?.name==="AbortError")throw error;item.status="failed";item.error=error instanceof Error?error.message:String(error);}
  results.push(item);onItem?.(Object.freeze({...item,blob:undefined}));onProgress?.({completed:index+1,total,ratio:(index+1)/total,item:Object.freeze({...item,blob:undefined})});
 }
 return {targetFormat:String(targetFormat).toLowerCase().replace(/^\\./,""),total,successful:results.filter(x=>x.status==="success").length,failed:results.filter(x=>x.status==="failed").length,results};
}
