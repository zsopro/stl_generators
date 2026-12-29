/**
 * M10.7–M10.8 – lokális Golden Corpus és kalibrációs próbálkozás-nyilvántartó.
 * A modul nem tölt fel képet: csak azonosítót, mérőszámokat és beállításokat tárol.
 */
const VERSION=1,MAX_CASES=5000,MAX_ATTEMPTS_PER_CASE=200;
const finite=(v)=>typeof v==="number"&&Number.isFinite(v);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number(v)));
const clone=value=>JSON.parse(JSON.stringify(value));
function validateCorpus(corpus){
 if(!corpus||corpus.schema!=="portrait-relief.calibration-corpus"||corpus.version!==VERSION||!Array.isArray(corpus.cases))
  throw new TypeError("Ismeretlen vagy sérült portré-kalibrációs korpusz.");
 if(corpus.cases.length>MAX_CASES)throw new RangeError("A kalibrációs korpusz túl nagy.");
 const ids=new Set();
 for(const item of corpus.cases){
  if(!item||typeof item.caseId!=="string"||!item.caseId.trim()||item.caseId.length>128||ids.has(item.caseId))throw new TypeError("Hibás vagy ismétlődő korpusz-eset azonosító.");
  ids.add(item.caseId);
  if(typeof item.sourceFingerprint!=="string"||item.sourceFingerprint.length<8||item.sourceFingerprint.length>256)throw new TypeError("Hibás forráskép-ujjlenyomat.");
  if(!item.referenceMetrics||typeof item.referenceMetrics!=="object"||Array.isArray(item.referenceMetrics))throw new TypeError("Hibás referencia-mérőszámok.");
  if(!Array.isArray(item.tags)||item.tags.length>30||item.tags.some(tag=>typeof tag!=="string"||tag.length>64))throw new TypeError("Hibás Golden Corpus címkék.");
  if(!Array.isArray(item.attempts)||item.attempts.length>MAX_ATTEMPTS_PER_CASE)throw new TypeError("Hibás kalibrációs próbálkozáslista.");
  const attemptIds=new Set();
  for(const a of item.attempts){
   if(!a||typeof a.attemptId!=="string"||!a.attemptId.trim()||a.attemptId.length>128||attemptIds.has(a.attemptId)||
      !a.settings||typeof a.settings!=="object"||Array.isArray(a.settings)||
      !a.metrics||typeof a.metrics!=="object"||Array.isArray(a.metrics)||
      !["success","failed","unverified"].includes(a.outcome)||
      (a.score!==null&&a.score!==undefined&&!finite(a.score)))throw new TypeError("Hibás kalibrációs próbálkozás.");
   attemptIds.add(a.attemptId);
  }
 }
 return corpus;
}
export async function fingerprintPortraitImage(image){
 if(!image||!Number.isInteger(image.width)||!Number.isInteger(image.height)||!ArrayBuffer.isView(image.data)||image.data.length!==image.width*image.height*4)
  throw new TypeError("Érvénytelen RGBA kép az ujjlenyomat-képzéshez.");
 const header=new TextEncoder().encode(image.width+"x"+image.height+":");
 const bytes=new Uint8Array(header.length+image.data.length);bytes.set(header);bytes.set(image.data,header.length);
 if(globalThis.crypto?.subtle?.digest){
  const digest=await globalThis.crypto.subtle.digest("SHA-256",bytes);
  return "sha256:"+Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,"0")).join("");
 }
 // Deterministic fallback for non-secure or test environments; not cryptographic.
 let hash=2166136261;
 const stride=Math.max(1,Math.ceil(bytes.length/250000));
 for(let i=0;i<bytes.length;i+=stride){hash^=bytes[i];hash=Math.imul(hash,16777619);}
 return "fnv1a32:"+((hash>>>0).toString(16).padStart(8,"0"))+":"+bytes.length;
}
export function createPortraitCalibrationCorpus(metadata={}){
 return {schema:"portrait-relief.calibration-corpus",version:VERSION,createdAt:metadata.createdAt??new Date().toISOString(),
  description:String(metadata.description??"Helyi, klasszikus algoritmusú portré-kalibrációs referenciaadatok").slice(0,500),cases:[]};
}
export function addPortraitGoldenCase(corpus,{caseId,sourceFingerprint,referenceMetrics={},tags=[]}={}){
 validateCorpus(corpus);
 if(typeof caseId!=="string"||!caseId.trim())throw new TypeError("A Golden Corpus esethez caseId szükséges.");
 if(corpus.cases.some(x=>x.caseId===caseId))throw new Error("Ez az esetazonosító már létezik.");
 if(typeof sourceFingerprint!=="string"||sourceFingerprint.length<8||sourceFingerprint.length>256)throw new TypeError("A forráskép stabil ujjlenyomata kötelező.");
 const item={caseId,sourceFingerprint,referenceMetrics:clone(referenceMetrics),tags:Array.isArray(tags)?tags.map(x=>String(x).slice(0,64)).slice(0,30):[],attempts:[]};
 corpus.cases.push(item);return item;
}
function scoreMetrics(metrics){
 const edge=finite(metrics.edgeRetention)?clamp(metrics.edgeRetention,0,2):null;
 const detail=finite(metrics.detailRetention)?clamp(metrics.detailRetention,0,2):null;
 const contrast=finite(metrics.contrastRetention)?clamp(metrics.contrastRetention,0,2):null;
 const rmse=finite(metrics.rmse)?clamp(metrics.rmse,0,255):null;
 const available=[edge,detail,contrast].filter(v=>v!==null);
 if(!available.length)return null;
 const retention=available.reduce((s,v)=>s+v,0)/available.length;
 const penalty=rmse===null?0:Math.min(.5,rmse/510);
 return Number((retention-penalty).toFixed(6));
}
export function recordPortraitCalibrationAttempt(corpus,{caseId,attemptId,settings,metrics,outcome="unverified",note=""}={}){
 validateCorpus(corpus);
 const item=corpus.cases.find(x=>x.caseId===caseId);if(!item)throw new Error("A Golden Corpus eset nem található.");
 if(item.attempts.length>=MAX_ATTEMPTS_PER_CASE)throw new RangeError("Elérted az egy esetre engedélyezett próbálkozások számát.");
 if(typeof attemptId!=="string"||!attemptId.trim()||item.attempts.some(x=>x.attemptId===attemptId))throw new TypeError("Egyedi attemptId szükséges.");
 if(!settings||typeof settings!=="object"||Array.isArray(settings)||!metrics||typeof metrics!=="object")throw new TypeError("Beállítások és mérőszámok szükségesek.");
 if(!["success","failed","unverified"].includes(outcome))throw new RangeError("Ismeretlen próbálkozás-állapot.");
 const score=scoreMetrics(metrics);
 const attempt={attemptId,createdAt:new Date().toISOString(),settings:clone(settings),metrics:clone(metrics),outcome,score,note:String(note).slice(0,1000)};
 item.attempts.push(attempt);return attempt;
}
export function findBestPortraitCalibration(corpus,sourceFingerprint){
 validateCorpus(corpus);
 const matching=corpus.cases.filter(x=>x.sourceFingerprint===sourceFingerprint);
 const candidates=matching.flatMap(item=>item.attempts.filter(a=>a.outcome==="success"&&a.score!==null).map(a=>({caseId:item.caseId,attemptId:a.attemptId,score:a.score,settings:clone(a.settings),metrics:clone(a.metrics)})));
 candidates.sort((a,b)=>b.score-a.score||a.attemptId.localeCompare(b.attemptId));
 return candidates[0]??null;
}
export function exportPortraitCalibrationCorpus(corpus){validateCorpus(corpus);return JSON.stringify(corpus,null,2);}
export function importPortraitCalibrationCorpus(json){
 if(typeof json!=="string"||json.length>20_000_000)throw new TypeError("Érvénytelen vagy túl nagy korpusz JSON.");
 let parsed;try{parsed=JSON.parse(json);}catch{throw new TypeError("A korpusz JSON szintaktikailag hibás.");}
 validateCorpus(parsed);return parsed;
}
