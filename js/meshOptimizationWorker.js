import { optimizeGenericAsset, decimateGenericAsset } from "./meshOptimization.js";
import { generateMeshLods } from "./meshLodGenerator.js";

self.addEventListener("message",event=>{
 const request=event.data||{};
 try{
  let result;
  if(request.action==="decimate")result=decimateGenericAsset(request.asset,request.options||{});
  else if(request.action==="generate-lods")result=generateMeshLods(request.asset,request.options||{});
  else result=optimizeGenericAsset(request.asset,request.options||{});
  self.postMessage({ok:true,action:request.action||"cleanup",result});
 }catch(error){
  self.postMessage({ok:false,action:request.action||"cleanup",error:{name:error?.name||"Error",message:error?.message||String(error)}});
 }
});
