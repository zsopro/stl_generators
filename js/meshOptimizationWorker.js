import { optimizeGenericAsset } from "./meshOptimization.js";

self.addEventListener("message",event=>{
  const request=event.data||{};
  try{
    const result=optimizeGenericAsset(request.asset,request.options||{});
    self.postMessage({ok:true,result});
  }catch(error){
    self.postMessage({ok:false,error:{name:error?.name||"Error",message:error?.message||String(error)}});
  }
});
