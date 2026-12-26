import { optimizeGenericAsset, decimateGenericAsset } from "./meshOptimization.js";
import { generateMeshLods } from "./meshLodGenerator.js";

self.addEventListener("message",event=>{
 const request=event.data||{},requestId=request.requestId??null;
 const send=(type,details={})=>self.postMessage({type,requestId,action:request.action||"cleanup",...details});
 try{
  send("progress",{progress:0,stage:"started",message:"Optimalizálási feladat elindult."});
  let result;
  if(request.action==="decimate")result=decimateGenericAsset(request.asset,request.options||{});
  else if(request.action==="generate-lods")result=generateMeshLods(request.asset,request.options||{});
  else result=optimizeGenericAsset(request.asset,request.options||{});
  send("progress",{progress:100,stage:"completed",message:"A háttérfeldolgozás befejeződött."});
  send("result",{ok:true,result});
 }catch(error){
  send("result",{ok:false,error:{name:error?.name||"Error",message:error?.message||String(error)}});
 }
});
