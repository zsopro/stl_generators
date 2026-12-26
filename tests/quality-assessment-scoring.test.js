import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAssessmentCalibration } from "../quality_assessment_engine/core/assessmentCalibration.js";
import { approveAssessmentCalibration, calculateAssessmentScore } from "../quality_assessment_engine/core/assessmentScoring.js";
import { createAssessmentResult } from "../quality_assessment_engine/core/assessmentResult.js";
import { createAssessmentProfileRegistry } from "../quality_assessment_engine/core/assessmentProfileRegistry.js";
import { createQualityAssessmentApi } from "../quality_assessment_engine/api/qualityAssessmentApi.js";

const hash="a".repeat(64);
function approvedProfile(){
 const cases=Array.from({length:30},(_,i)=>({expectedStatus:i===0?"blocked":"pass",actualStatus:i===0?"blocked":"pass",expectedCriticalFindingIds:i===0?["critical"]:[],findings:i===0?[{id:"critical",severity:"critical",count:1}]:[],expectedScore:i===0?0:100}));
 const scoring={baseScore:100,severityPenalties:{critical:100,high:25,medium:10,low:2,info:0}};
 const report=evaluateAssessmentCalibration({profileId:"mesh.score",profileVersion:1,datasetId:"mesh-ref",datasetVersion:"1",cases,scoring});
 const certificate=approveAssessmentCalibration(report,{reviewerId:"qa-reviewer",datasetSha256:hash});
 return {id:"mesh.score",version:1,domain:"geometry.mesh",label:"Validated mesh scoring",scoreEnabled:true,calibration:{status:"validated",certificate},parameters:{scoring}};
}

test("S5 score engine requires a reviewed profile-bound calibration certificate",()=>{
 const assessment=createAssessmentResult({domain:"geometry.mesh",profileId:"mesh.score",status:"warning",coverage:{complete:true,performed:["fixture"]},findings:[{id:"edge",category:"topology",severity:"high",count:2,message:"Open edges."}]});
 const result=calculateAssessmentScore(assessment,approvedProfile());
 assert.equal(result.score,50);
 assert.equal(result.scoreStatus,"calculated");
 assert.equal(result.breakdown[0].penalty,50);
});

test("S5 refuses uncalibrated, incomplete and unknown finding scores",()=>{
 const assessment=createAssessmentResult({domain:"geometry.mesh",profileId:"mesh.score",status:"pass",coverage:{complete:true,performed:["fixture"]}});
 assert.throws(()=>calculateAssessmentScore(assessment,{id:"mesh.score",version:1,scoreEnabled:false,calibration:{status:"uncalibrated"}}),/kalibrációs tanúsítvánnyal/);
 const profile=approvedProfile();
 const incomplete={...assessment,coverage:{complete:false,performed:[],skipped:["fixture"],unsupported:[]}};
 assert.throws(()=>calculateAssessmentScore(incomplete,profile),/Hiányos/);
 const unknown=createAssessmentResult({domain:"geometry.mesh",profileId:"mesh.score",status:"warning",coverage:{complete:true,performed:["fixture"]},findings:[{id:"unknown",category:"quality",severity:"unknown",count:null,message:"Unknown."}]});
 assert.throws(()=>calculateAssessmentScore(unknown,profile),/Ismeretlen súlyosságú/);
});

test("S5 scoring is wired through the public API only for a registered approved profile",async()=>{
 const profile=approvedProfile(),registry=createAssessmentProfileRegistry();
 registry.register(profile);
 const api=createQualityAssessmentApi({profileRegistry:registry});
 const result=await api.assess({
  domain:"geometry.mesh",profileId:"mesh.score",
  checks:[{id:"fixture",run:async()=>createAssessmentResult({
   domain:"geometry.mesh",profileId:"mesh.check",status:"warning",
   findings:[{id:"edge",category:"topology",severity:"high",count:2,message:"Open edges."}],
   coverage:{complete:true,performed:["fixture"]}
  })}]
 });
 assert.equal(result.score,50);
 assert.equal(result.scoreStatus,"calculated");
 assert.equal(result.scoring.calibrationCertificateId,profile.calibration.certificate.certificateId);
});
