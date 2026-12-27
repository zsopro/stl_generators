/** M09.1 – Persistent, bounded local archive for versioned manufacturing jobs. */
import {createManufacturingJob} from "./manufacturingJob.js";
export const MANUFACTURING_JOB_STORE_SCHEMA_VERSION=1;
export const MANUFACTURING_JOB_STORE_KEY="stl-generators.m09.jobs.v1";
function memoryStorage(){let value=null;return{getItem(){return value;},setItem(_key,next){value=String(next);},removeItem(){value=null;}};}
function defaultStorage(){try{return globalThis.localStorage||null;}catch{return null;}}
function clone(value){return JSON.parse(JSON.stringify(value));}
function validateState(raw){
 if(!raw)return{schemaVersion:MANUFACTURING_JOB_STORE_SCHEMA_VERSION,jobs:[]};
 let state;try{state=JSON.parse(raw);}catch(error){throw new Error("A mentett gyártási előzmény sérült JSON: "+error.message);}
 if(state?.schemaVersion!==MANUFACTURING_JOB_STORE_SCHEMA_VERSION||!Array.isArray(state.jobs))throw new Error("Nem támogatott Manufacturing Job előzményverzió.");
 const jobs=state.jobs.map(record=>{
  if(!record||typeof record!=="object")throw new TypeError("Hibás gyártási előzményrekord.");
  return{job:createManufacturingJob(record.job),savedAt:String(record.savedAt||record.job?.createdAt||"")};
 });
 return{schemaVersion:MANUFACTURING_JOB_STORE_SCHEMA_VERSION,jobs};
}
export function createManufacturingJobStore({storage=defaultStorage(),key=MANUFACTURING_JOB_STORE_KEY,maxJobs=100,clock=()=>new Date().toISOString()}={}){
 if(!Number.isInteger(maxJobs)||maxJobs<1||maxJobs>1000)throw new RangeError("A gyártási előzmény maximális elemszáma 1 és 1000 közötti egész legyen.");
 const backend=storage||memoryStorage(),persistent=!!storage;
 const read=()=>validateState(backend.getItem(key));
 const write=state=>backend.setItem(key,JSON.stringify(state));
 function list({process}={}){
  const records=read().jobs.filter(record=>!process||record.job.process===process);
  records.sort((a,b)=>(Date.parse(b.savedAt)||0)-(Date.parse(a.savedAt)||0));
  return clone(records);
 }
 function save(job){
  const normalized=createManufacturingJob(job),state=read();
  const next=state.jobs.filter(record=>record.job.id!==normalized.id);
  next.push({job:normalized,savedAt:String(clock())});
  next.sort((a,b)=>(Date.parse(b.savedAt)||0)-(Date.parse(a.savedAt)||0));
  write({schemaVersion:MANUFACTURING_JOB_STORE_SCHEMA_VERSION,jobs:next.slice(0,maxJobs)});
  return clone(normalized);
 }
 function get(id){return list().find(record=>record.job.id===String(id))||null;}
 function remove(id){const state=read(),next=state.jobs.filter(record=>record.job.id!==String(id));if(next.length===state.jobs.length)return false;write({...state,jobs:next});return true;}
 function clear(){write({schemaVersion:MANUFACTURING_JOB_STORE_SCHEMA_VERSION,jobs:[]});}
 function exportSnapshot(){return JSON.stringify(read(),null,2);}
 function importSnapshot(source,{replace=false}={}){
  let incoming;try{incoming=typeof source==="string"?JSON.parse(source):source;}catch(error){throw new Error("A gyártási előzmény export nem érvényes JSON: "+error.message);}
  const normalized=validateState(JSON.stringify(incoming));
  if(replace)clear();
  for(const record of normalized.jobs)save(record.job);
  return list();
 }
 return Object.freeze({key,persistent,maxJobs,list,save,get,remove,clear,exportSnapshot,importSnapshot});
}
