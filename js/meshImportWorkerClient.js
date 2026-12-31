import {importAny3DModel} from "./meshImportAdapters.js";
let sequence=0;
function abortError(message="A modellimport megszakadt."){return Object.assign(new Error(message),{name:"AbortError"});}
export function importMeshInWorker(file,options={}, {onProgress=()=>{},signal}={}){
 if(!(file instanceof Blob))return Promise.reject(new TypeError("A model import requires a File or Blob."));
 if(signal?.aborted)return Promise.reject(abortError());
 const fallback=async reason=>{
  onProgress({stage:"Főszálas tartalékfeldolgozás",progress:0,detail:reason||"A Web Worker nem érhető el."});
  if(signal?.aborted)throw abortError();
  const result=await importAny3DModel(file,options);
  if(signal?.aborted)throw abortError();
  onProgress({stage:"Import kész",progress:100,detail:"Tartalékfeldolgozás"});
  return result;
 };
 if(typeof Worker==="undefined")return fallback("A böngésző nem támogatja a Web Workert.");
 return new Promise((resolve,reject)=>{
  let worker,settled=false;
  const id="mesh-import-"+(++sequence)+"-"+Date.now().toString(36);
  const cleanup=()=>{signal?.removeEventListener("abort",abort);if(worker){worker.onmessage=null;worker.onerror=null;worker.terminate();worker=null;}};
  const finish=(error,result)=>{if(settled)return;settled=true;cleanup();error?reject(error):resolve(result);};
  const abort=()=>{try{worker?.postMessage({id,type:"cancel"});}catch{}finish(abortError());};
  try{worker=new Worker(new URL("./meshImportWorker.js",import.meta.url),{type:"module"});}
  catch(error){fallback("A háttérszál nem indítható: "+(error.message||String(error))).then(result=>finish(null,result),failure=>finish(failure));return;}
  if(signal)signal.addEventListener("abort",abort,{once:true});
  worker.onmessage=event=>{
   const message=event.data||{};
   if(message.id!==id)return;
   if(message.type==="progress"){onProgress(message);return;}
   if(message.type==="main-thread-required"){
    worker.onmessage=null;worker.terminate();worker=null;
    fallback("A glTF/GLB betöltő a főszálon fut.").then(result=>finish(null,result),failure=>finish(failure));return;
   }
   if(message.type==="result")finish(null,message.result);
   else finish(message.name==="AbortError"?abortError(message.message):new Error(message.message||"A háttérszálas import sikertelen."));
  };
  worker.onerror=event=>finish(new Error(event.message||"A háttérszálas import hibát jelzett."));
  try{worker.postMessage({id,file,options});}
  catch(error){finish(new Error("A fájl nem adható át a háttérszálnak: "+(error.message||String(error))));}
 });
}
