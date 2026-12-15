/** Nem autoritatív előtte/utána összehasonlítás azonos QAE profilon belül. */
import { QAE_RESULT_SCHEMA } from "../core/assessmentResult.js";

const SEVERITY={info:0,low:1,medium:2,high:3,critical:4,unknown:-1};
function compatible(before,after) {
  return before?.schemaVersion===QAE_RESULT_SCHEMA &&
    after?.schemaVersion===QAE_RESULT_SCHEMA &&
    before.domain===after.domain &&
    before.profile?.id===after.profile?.id &&
    before.profile?.version===after.profile?.version;
}
function metricDeltas(before={},after={}) {
  const out={};
  for(const key of Object.keys(before)) {
    if(typeof before[key]==="number"&&Number.isFinite(before[key])&&
       typeof after[key]==="number"&&Number.isFinite(after[key])) {
      out[key]={before:before[key],after:after[key],delta:after[key]-before[key]};
    }
  }
  return out;
}
export function compareAssessments(before,after) {
  if(!compatible(before,after)) return {
    schemaVersion:"qae-assessment-comparison-v1",status:"incomparable",
    reason:"Az összehasonlításhoz azonos QAE domain és profilverzió szükséges.",
    changes:{resolved:[],introduced:[],reduced:[],increased:[],severityChanged:[]},metricDeltas:{}
  };
  if(before.coverage?.complete!==true||after.coverage?.complete!==true) return {
    schemaVersion:"qae-assessment-comparison-v1",status:"incomplete",
    reason:"Legalább az egyik értékelés nem teljes; minőségjavulás nem állapítható meg.",
    changes:{resolved:[],introduced:[],reduced:[],increased:[],severityChanged:[]},
    metricDeltas:metricDeltas(before.metrics,after.metrics)
  };
  const oldMap=new Map((before.findings||[]).map(x=>[x.id,x]));
  const newMap=new Map((after.findings||[]).map(x=>[x.id,x]));
  const changes={resolved:[],introduced:[],reduced:[],increased:[],severityChanged:[]};
  for(const [id,current] of newMap) {
    const prior=oldMap.get(id);
    if(!prior) { changes.introduced.push({id,after:current}); continue; }
    const oldCount=prior.count,newCount=current.count;
    if(Number.isFinite(oldCount)&&Number.isFinite(newCount)&&newCount<oldCount)
      changes.reduced.push({id,before:oldCount,after:newCount,delta:newCount-oldCount});
    else if(Number.isFinite(oldCount)&&Number.isFinite(newCount)&&newCount>oldCount)
      changes.increased.push({id,before:oldCount,after:newCount,delta:newCount-oldCount});
    const oldSeverity=SEVERITY[prior.severity]??-1,newSeverity=SEVERITY[current.severity]??-1;
    if(oldSeverity!==newSeverity) changes.severityChanged.push({id,before:prior.severity,after:current.severity,direction:oldSeverity<0||newSeverity<0?"unresolved":newSeverity>oldSeverity?"worsened":"improved"});
  }
  for(const [id,prior] of oldMap) if(!newMap.has(id)) changes.resolved.push({id,before:prior});
  const regressed=changes.introduced.length>0||changes.increased.length>0||changes.severityChanged.some(x=>x.direction==="worsened");
  const improved=changes.resolved.length>0||changes.reduced.length>0||changes.severityChanged.some(x=>x.direction==="improved");
  return {
    schemaVersion:"qae-assessment-comparison-v1",
    status:regressed&&improved?"mixed":regressed?"regressed":improved?"improved":"unchanged",
    reason:null,changes,metricDeltas:metricDeltas(before.metrics,after.metrics),
    beforeAssessmentId:before.assessmentId,afterAssessmentId:after.assessmentId,
    profile:{...before.profile},domain:before.domain
  };
}
