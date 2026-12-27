/** PHR Learning Engine domain contracts. No image bytes are embedded in JSON records. */
export const LEARNING_SCHEMA_VERSION = "1.0.0";
export const REVIEW_STATES = Object.freeze(["pending","approved","partially-approved","rejected","needs-more-work","not-assessable"]);
export const DAMAGE_CODES = Object.freeze(["SCR","TEA","FOL","REF","NOI","FADE","BLR","DST","COL","EXP","GRA","MIX","UNK"]);
const isoNow = () => new Date().toISOString();
const id = prefix => `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`;
const finite = n => Number.isFinite(n);
export function createLearningCase({caseId=id("PHRCASE"),sourceName,sourceMime,sourceSize,sourceSha256,width=null,height=null,diagnosis=null,createdAt=isoNow()}={}) {
 if(!sourceName || !sourceMime || !Number.isInteger(sourceSize) || sourceSize<=0 || !/^[a-f0-9]{64}$/i.test(sourceSha256||"")) throw new TypeError("Érvénytelen vagy hiányos forráskép-metaadat.");
 return Object.freeze({caseId,schemaVersion:LEARNING_SCHEMA_VERSION,createdAt,updatedAt:createdAt,source:{name:String(sourceName),mimeType:String(sourceMime),size:sourceSize,sha256:sourceSha256.toLowerCase(),width,height},diagnosis:diagnosis||{status:"unreviewed",machine:{damage:[],features:{},warnings:[]},human:{status:"pending",labels:[],reviewer:null,reviewedAt:null}},candidateIds:[],selectedCandidateId:null,learningStatus:"collecting"});
}
export function createDamageLabel({code="UNK",severity=0,confidence=null,region=null,source="human",note=""}={}) {
 if(!DAMAGE_CODES.includes(code)) throw new TypeError(`Ismeretlen sérüléskód: ${code}`);
 if(!finite(severity)||severity<0||severity>5) throw new RangeError("A súlyosság 0 és 5 közé essen.");
 if(confidence!==null&&(!finite(confidence)||confidence<0||confidence>1)) throw new RangeError("A bizonyosság 0 és 1 közé essen.");
 if(region && (![region.x,region.y,region.width,region.height].every(finite)||region.x<0||region.y<0||region.width<=0||region.height<=0)) throw new TypeError("Érvénytelen sérülésrégió.");
 return {labelId:id("LABEL"),code,severity,confidence,region:region?{...region}:null,source,note:String(note),createdAt:isoNow()};
}
export function createCandidate({candidateId=id("PHRCAND"),caseId,algorithmId,algorithmVersion,parameters={},imageSha256,metrics={},diagnostics={},createdAt=isoNow()}={}) {
 if(!caseId||!algorithmId||!algorithmVersion) throw new TypeError("A jelölthöz caseId, algorithmId és algorithmVersion szükséges.");
 if(imageSha256&&!/^[a-f0-9]{64}$/i.test(imageSha256)) throw new TypeError("Érvénytelen kimeneti SHA-256.");
 return Object.freeze({candidateId,caseId,schemaVersion:LEARNING_SCHEMA_VERSION,createdAt,algorithm:{id:algorithmId,version:algorithmVersion},parameters:{...parameters},imageSha256:imageSha256?.toLowerCase()||null,metrics:{...metrics},diagnostics:{...diagnostics},review:{state:"pending",reviewer:null,reviewedAt:null,note:""}});
}
export function reviewCandidate(candidate,{state,reviewer,note="",selected=false}={}) {
 if(!REVIEW_STATES.includes(state)) throw new TypeError("Érvénytelen értékelési állapot.");
 if(!reviewer) throw new TypeError("Az emberi értékelő azonosítása kötelező.");
 if(selected&&state!=="approved") throw new Error("Csak jóváhagyott jelölt választható ki.");
 return Object.freeze({...candidate,review:{state,reviewer:String(reviewer),reviewedAt:isoNow(),note:String(note)},selected:Boolean(selected)});
}
export function createLearningEvent({caseId,type,actor,details={},at=isoNow()}={}) {
 if(!caseId||!type||!actor) throw new TypeError("Az eseményhez caseId, type és actor szükséges.");
 return Object.freeze({eventId:id("PHREVT"),schemaVersion:LEARNING_SCHEMA_VERSION,caseId,type,actor,at,details:{...details}});
}
export function applyCandidateReview(caseRecord,candidateRecord,review) {
 if(candidateRecord.caseId!==caseRecord.caseId) throw new Error("A jelölt nem ehhez az esethez tartozik.");
 const candidate=reviewCandidate(candidateRecord,review);
 const selectedCandidateId=review.selected?candidate.candidateId:caseRecord.selectedCandidateId===candidate.candidateId?null:caseRecord.selectedCandidateId;
 return {caseRecord:{...caseRecord,updatedAt:isoNow(),selectedCandidateId,candidateIds:caseRecord.candidateIds.includes(candidate.candidateId)?caseRecord.candidateIds:[...caseRecord.candidateIds],learningStatus:candidate.review.state==="approved"?"human-approved":candidate.review.state},candidate,event:createLearningEvent({caseId:caseRecord.caseId,type:"candidate-reviewed",actor:review.reviewer,details:{candidateId:candidate.candidateId,state:review.state,selected:Boolean(review.selected),note:review.note||""}})};
}
export function buildLearningRecommendation(cases,{damageCodes=[],limit=5}={}) {
 const requested=new Set(damageCodes);
 const matches=cases.filter(c=>c.learningStatus==="human-approved"&&c.selectedCandidateId&&c.diagnosis?.human?.status==="approved"&&c.diagnosis.human.labels?.some(l=>requested.has(l.code)));
 return matches.slice(0,Math.max(1,limit)).map(c=>({caseId:c.caseId,candidateId:c.selectedCandidateId,reason:"Korábban emberileg jóváhagyott, egyező sérüléscímkéjű eset.",requiresReview:true}));
}
