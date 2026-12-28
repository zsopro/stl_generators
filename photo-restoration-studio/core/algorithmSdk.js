/** PHR 2.0-02 Algorithm SDK contracts and safe execution primitives. */
export const PHR_ALGORITHM_SDK_VERSION="2.0.0";
export const ALGORITHM_STATUSES=Object.freeze(["implemented","partial","planned","external"]);
export const EXECUTION_MODES=Object.freeze(["preview","full","region","sweep"]);
const clone=value=>value===undefined?undefined:structuredClone(value);
const finite=Number.isFinite;
export function defineAlgorithm(definition={}){
 const required=["id","name","version","module","task","run"];
 for(const key of required)if(!definition[key])throw new TypeError(`Algoritmus szerződés hiányos: ${key}`);
 if(!/^[A-Za-z][A-Za-z0-9]*(?:[.-][A-Za-z0-9]+)*$/.test(definition.id))throw new TypeError("Érvénytelen algoritmusazonosító.");
 if(typeof definition.run!=="function")throw new TypeError("Az algoritmus run művelete függvény legyen.");
 const inputs=definition.inputs||{},outputs=definition.outputs||{};
 const capabilities=definition.capabilities||{};
 const metadata=Object.fromEntries(Object.entries(definition).filter(([key,value])=>!["run","prepare","estimate","validateOutput"].includes(key)&&typeof value!=="function"));
 return Object.freeze({...clone(metadata),run:definition.run,prepare:definition.prepare,estimate:definition.estimate,validateOutput:definition.validateOutput,
  sdkVersion:PHR_ALGORITHM_SDK_VERSION,status:definition.status||"implemented",
  inputs:clone(inputs),outputs:clone(outputs),parameters:clone(definition.parameters||{}),
  prerequisites:[...(definition.prerequisites||[])],contraindications:[...(definition.contraindications||[])],
  dependencies:[...(definition.dependencies||[])],capabilities:{cpu:true,worker:false,gpu:false,...capabilities},
  quality:clone(definition.quality||{}),tests:[...(definition.tests||[])],
  deterministic:definition.deterministic!==false,events:[...(definition.events||["progress","complete","error"])],
  resourceEstimate:clone(definition.resourceEstimate||{memory:"unknown",runtime:"unknown"})
 });
}
export function validateAlgorithmInput(definition,context={}){
 const errors=[],input=context.input||{},spec=definition.inputs||{};
 if(spec.colorSpaces&&!spec.colorSpaces.includes(input.colorSpace||"srgb"))errors.push("Nem támogatott bemeneti színtér.");
 if(spec.sampleFormats&&!spec.sampleFormats.includes(input.sampleFormat||"uint8"))errors.push("Nem támogatott bitmélység.");
 if(spec.mimeTypes&&input.mimeType&&!spec.mimeTypes.includes(input.mimeType))errors.push("Nem támogatott MIME-típus.");
 if(spec.requiresAlpha&&input.alpha!==true)errors.push("Az algoritmus alpha-csatornát igényel.");
 for(const key of definition.prerequisites||[])if(!context.capabilities?.[key])errors.push(`Hiányzó előfeltétel: ${key}`);
 for(const key of definition.contraindications||[])if(context.flags?.[key])errors.push(`Ellenjavallat: ${key}`);
 return {valid:errors.length===0,errors};
}
export function validateAlgorithmParameters(definition,parameters={}){
 const errors=[],normalized={};
 for(const [key,s] of Object.entries(definition.parameters||{})){
  const value=parameters[key]??s.default;
  if(value===undefined){if(s.required)errors.push(`Kötelező paraméter hiányzik: ${key}`);continue;}
  if(s.type==="number"&&(!finite(value)||s.min!==undefined&&value<s.min||s.max!==undefined&&value>s.max))errors.push(`A(z) ${key} paraméter kívül esik a biztonságos tartományon.`);
  else if(s.type==="integer"&&(!Number.isSafeInteger(value)||s.min!==undefined&&value<s.min||s.max!==undefined&&value>s.max))errors.push(`A(z) ${key} paraméter egész értéke érvénytelen.`);
  else if(s.type==="boolean"&&typeof value!=="boolean")errors.push(`A(z) ${key} logikai érték legyen.`);
  else if(s.type==="string"&&typeof value!=="string")errors.push(`A(z) ${key} szöveg legyen.`);
  else if(s.enum&&!s.enum.includes(value))errors.push(`A(z) ${key} értéke nem engedélyezett.`);
  else normalized[key]=value;
 }
 for(const key of Object.keys(parameters))if(!(key in (definition.parameters||{})))errors.push(`Ismeretlen paraméter: ${key}`);
 return {valid:errors.length===0,errors,parameters:normalized};
}
export function createAlgorithmRegistry(){
 const entries=new Map();
 return Object.freeze({
  register(definition){const item=defineAlgorithm(definition);if(entries.has(item.id))throw new Error(`Duplikált algoritmusazonosító: ${item.id}`);entries.set(item.id,item);return item;},
  replace(definition){const item=defineAlgorithm(definition);if(!entries.has(item.id))throw new Error("Csak létező algoritmus cserélhető.");entries.set(item.id,item);return item;},
  get(id){return entries.get(id)||null;},
  list({module,status,task}={}){return [...entries.values()].filter(x=>(!module||x.module===module)&&(!status||x.status===status)&&(!task||x.task===task)).map(x=>({...x,run:undefined}));},
  has(id){return entries.has(id);},get size(){return entries.size;}
 });
}
export function createAlgorithmContext({signal,onEvent,mode="full",region=null,seed=null,qa=null,sourceHash=null}={}){
 if(!EXECUTION_MODES.includes(mode))throw new TypeError("Ismeretlen végrehajtási mód.");
 const emit=(type,details={})=>onEvent?.({type,at:new Date().toISOString(),details:clone(details)});
 return Object.freeze({signal,mode,region:region?clone(region):null,seed,qa,sourceHash,emit,
  checkCancelled(){if(signal?.aborted)throw new DOMException("Megszakítva","AbortError");}});
}
export async function executeAlgorithm(registry,id,{input,parameters={},context={},onEvent}={}){
 const algorithm=registry.get(id);if(!algorithm)throw new RangeError(`Nem regisztrált algoritmus: ${id}`);
 const inputCheck=validateAlgorithmInput(algorithm,{...context,input});
 const parameterCheck=validateAlgorithmParameters(algorithm,parameters);
 if(!inputCheck.valid||!parameterCheck.valid)return {status:"rejected",phase:"validate",errors:[...inputCheck.errors,...parameterCheck.errors]};
 const ctx=createAlgorithmContext({...context,onEvent});
 const started=Date.now();ctx.emit("started",{algorithmId:id,version:algorithm.version});
 try{
  ctx.checkCancelled();
  const prepared=algorithm.prepare?await algorithm.prepare({input,parameters:parameterCheck.parameters,context:ctx}):input;
  ctx.checkCancelled();
  const estimate=algorithm.estimate?await algorithm.estimate({input:prepared,parameters:parameterCheck.parameters,context:ctx}):algorithm.resourceEstimate;
  ctx.emit("estimate",estimate||{});
  if(context.dryRun)return {status:"estimated",algorithmId:id,estimate,parameters:parameterCheck.parameters};
  const result=await algorithm.run({input:prepared,parameters:parameterCheck.parameters,context:ctx});
  ctx.checkCancelled();
  if(!result||typeof result!=="object")throw new TypeError("Az algoritmus érvénytelen kimenetet adott.");
  const qa=algorithm.validateOutput?await algorithm.validateOutput({input:prepared,result,context:ctx}):{accepted:true,level:"contract-only",warnings:["Nincs algoritmusspecifikus QA-ellenőrző; a kimenet csak szerződés szerint érvényes."]};
  if(qa?.accepted!==true){ctx.emit("qa-rejected",{qa});return {status:"qa-rejected",algorithmId:id,result,qa,durationMs:Date.now()-started};}
  ctx.emit("complete",{durationMs:Date.now()-started});
  return {status:"completed",algorithmId:id,algorithmVersion:algorithm.version,result,qa,durationMs:Date.now()-started,parameters:parameterCheck.parameters};
 }catch(error){ctx.emit("error",{name:error.name,message:error.message});if(error.name==="AbortError")return {status:"cancelled",algorithmId:id,durationMs:Date.now()-started};return {status:"failed",algorithmId:id,error:{name:error.name,message:error.message},durationMs:Date.now()-started};}
}
