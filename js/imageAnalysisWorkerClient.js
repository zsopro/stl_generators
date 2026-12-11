import { analyzeImage } from "./imageAnalysis.js";

let activeWorker=null;
let nextRequestId=0;
let activeReject=null;

function runMainThread(image,options,requestId){
  const now=()=>globalThis.performance?.now?.()??Date.now();
  const started=now();
  const result=analyzeImage(image,options);
  return Promise.resolve({result,durationMs:now()-started,workerUsed:false,requestId});
}

export function cancelImageAnalysis() {
  if(activeWorker){activeWorker.terminate();activeWorker=null;}
  if(activeReject){const reject=activeReject;activeReject=null;const error=new Error("Az elemzés megszakítva.");error.name="AbortError";reject(error);}
}

export function runImageAnalysis(image,options={}) {
  cancelImageAnalysis();
  const requestId=++nextRequestId;
  if(typeof Worker==="undefined")return runMainThread(image,options,requestId);
  let worker;
  try{worker=new Worker(new URL("./imageAnalysisWorker.js",import.meta.url),{type:"module"});}
  catch{return runMainThread(image,options,requestId);}
  return new Promise((resolve,reject)=>{
    activeWorker=worker;activeReject=reject;
    const now=()=>globalThis.performance?.now?.()??Date.now(),started=now();
    const data=new Uint8ClampedArray(image.data);
    const finish=()=>{if(activeWorker===worker)activeWorker=null;if(activeReject===reject)activeReject=null;worker.terminate();};
    worker.onmessage=event=>{
      if(event.data?.requestId!==requestId)return;
      finish();
      if(event.data.error){const error=new Error(event.data.error.message);error.name=event.data.error.name||"Error";reject(error);return;}
      resolve({result:event.data.result,durationMs:now()-started,workerUsed:true,requestId});
    };
    worker.onerror=()=>{
      finish();
      try{runMainThread(image,options,requestId).then(resolve,reject);}
      catch(error){reject(error);}
    };
    try{worker.postMessage({requestId,image:{width:image.width,height:image.height,data,metadata:image.metadata||{}},options},[data.buffer]);}
    catch(error){finish();try{runMainThread(image,options,requestId).then(resolve,reject);}catch(fallbackError){reject(fallbackError);}}
  });
}
