/** Egységes, bizonyíték-alapú QAE finding/risk modell. */
export const QAE_FINDING_SEVERITIES=Object.freeze(["critical","high","medium","low","info","unknown"]);
export const QAE_RISK_LEVELS=Object.freeze(["critical","high","medium","low","unknown"]);
const isRecord=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const nonEmpty=value=>typeof value==="string"&&value.trim().length>0;
const jsonSafe=(value,path="evidence")=>{
 if(value===null||typeof value==="string"||typeof value==="boolean")return true;
 if(typeof value==="number")return Number.isFinite(value);
 if(Array.isArray(value))return value.every((item,index)=>jsonSafe(item,`${path}[${index}]`));
 if(isRecord(value))return Object.entries(value).every(([key,item])=>typeof item!=="undefined"&&typeof item!=="function"&&jsonSafe(item,`${path}.${key}`));
 return false;
};
export function validateAssessmentFinding(finding){
 const errors=[];
 if(!isRecord(finding))return {valid:false,errors:["A finding objektum legyen."]};
 if(!nonEmpty(finding.id))errors.push("A finding azonosító kötelező.");
 if(!nonEmpty(finding.category))errors.push("A finding kategória kötelező.");
 if(!QAE_FINDING_SEVERITIES.includes(finding.severity))errors.push("Ismeretlen finding súlyosság.");
 if(finding.count!==null&&(!Number.isSafeInteger(finding.count)||finding.count<0))errors.push("A finding count nemnegatív egész vagy null legyen.");
 if(!nonEmpty(finding.message))errors.push("A finding üzenet kötelező.");
 if(finding.evidence!==undefined&&!isRecord(finding.evidence))errors.push("A finding evidence objektum legyen.");
 if(finding.evidence!==undefined&&!jsonSafe(finding.evidence))errors.push("A finding evidence csak JSON-kompatibilis adat lehet.");
 if(finding.risk!==undefined){
  if(!isRecord(finding.risk)||!QAE_RISK_LEVELS.includes(finding.risk.level))errors.push("A risk.level érvénytelen.");
  if(isRecord(finding.risk)&&finding.risk.likelihood!==undefined&&(!Number.isFinite(finding.risk.likelihood)||finding.risk.likelihood<0||finding.risk.likelihood>1))errors.push("A likelihood 0 és 1 közötti érték legyen.");
  if(isRecord(finding.risk)&&finding.risk.impact!==undefined&&(!Number.isSafeInteger(finding.risk.impact)||finding.risk.impact<1||finding.risk.impact>5))errors.push("Az impact 1 és 5 közötti egész legyen.");
 }
 return {valid:errors.length===0,errors};
}
export function normalizeAssessmentFinding(finding,defaults={}){
 const candidate={
  ...finding,
  id:finding?.id,
  category:finding?.category||defaults.category||"quality",
  severity:finding?.severity||"unknown",
  count:finding?.count??null,
  message:finding?.message,
  evidence:finding?.evidence||{},
  ...(finding?.risk?{risk:finding.risk}:{})
 };
 const validation=validateAssessmentFinding(candidate);
 if(!validation.valid)throw new TypeError(`Érvénytelen QAE finding: ${validation.errors.join(" ")}`);
 return Object.freeze({...candidate,evidence:Object.freeze({...candidate.evidence}),...(candidate.risk?{risk:Object.freeze({...candidate.risk})}:{})});
}
