import {importAny3DModel} from "./meshImportAdapters.js";
let sequence=0;
export function importMeshInWorker(file,options={}, {onProgress=()=>{},signal}={}){
 if(!(file instanceof Blob))return Promise.reject(new TypeError("A model import requires a File or Blob."));
 if(signal?.aborted)return Promise.reject(Object.assign(new Error("Import cancelled."),{name:"AbortError"}));
 if(typeof Worker==="undefined"){
  onProgress({stage:"Főszálas tartalékfeldolgozás",progress:0,detail:"A Web Worker nem érhető el."});
  return importAny3DModel(file,options).then(result=>{onProgress({stage:"Import kész",progress:100,detail:""});return result;});
 }
 return new Promise((resolve,reject)=>{
  let worker;
  const id="mesh-import-"+(++sequence)+"-"+Date.now().toString(36);
  const cleanup=()=>{signal?.removeEventListener("abort",abort);worker?.terminate();};
  const abort=()=>{try{worker?.postMessage({id,type:"cancel"});}catch{}cleanup();reject(Object.assign(new Error("A modellimport megszakadt."),{name:"AbortError"}));};
  try{worker=new Worker(new URL("./meshImportWorker.js",import.meta.url),{type:"module"});}
  catch(error){importAny3DModel(file,options).then(resolve,reject);return;}
  if(signal)signal.addEventListener("abort",abort,{once:true});
  worker.onmessage=event=>{
   const message=event.data||{};
   if(message.id!==id)return;
   if(message.type==="progress"){onProgress(message);return;}
   cleanup();
   if(message.type==="result")resolve(message.result);
   else reject(new Error(message.message||"A háttérszálas import sikertelen."));
  };
  worker.onerror=event=>{cleanup();reject(new Error(event.message||"A háttérszálas import hibát jelzett."));};
  worker.postMessage({id,file,options});
 });
}
