import { analyzeImage } from "./imageAnalysis.js";

let activeWorker=null;
let nextRequestId=0;
let activeReject=null;

export function cancelImageAnalysis() {
  if(activeWorker){activeWorker.terminate();activeWorker=null;}
  if(activeReject){const reject=activeReject;activeReject=null;const error=new Error("Az elemzés megszakítva.");error.name="AbortError";reject(error);}
}

export function runImageAnalysis(image,options={}) {
  cancelImageAnalysis();
  const requestId=++nextRequestId;
  if(typeof Worker==="undefined"){
    const started=performance.now();
    const result=analyzeImage(image,options);
    return Promise.resolve({result,durationMs:performance.now()-started,workerUsed:false,requestId});
  }
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL("./imageAnalysisWorker.js",import.meta.url),{type:"module"});
    activeWorker=worker;
    activeReject=reject;
    const started=performance.now();
    const data=new Uint8ClampedArray(image.data);
    worker.onmessage=event=>{
      if(event.data?.requestId!==requestId)return;
      activeWorker=null;activeReject=null;worker.terminate();
      if(event.data.error){const error=new Error(event.data.error.message);error.name=event.data.error.name||"Error";reject(error);return;}
      resolve({result:event.data.result,durationMs:performance.now()-started,workerUsed:true,requestId});
    };
    worker.onerror=event=>{
      activeWorker=null;activeReject=null;worker.terminate();
      reject(new Error(event.message||"A képelemző Worker hibát jelzett."));
    };
    worker.postMessage({requestId,image:{width:image.width,height:image.height,data,metadata:image.metadata||{}},options},[data.buffer]);
  });
}
