import { analyzeImage } from "./imageAnalysis.js";

self.onmessage=event=>{
  const {requestId,image,options}=event.data||{};
  try {
    const result=analyzeImage(image,options);
    self.postMessage({requestId,result});
  } catch(error) {
    self.postMessage({requestId,error:{name:error?.name||"Error",message:error?.message||String(error)}});
  }
};
