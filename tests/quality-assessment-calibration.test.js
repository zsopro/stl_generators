import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAssessmentCalibration } from "../quality_assessment_engine/core/assessmentCalibration.js";

test("S8 calibration reports quality metrics but never enables scoring",()=>{
 const cases=Array.from({length:30},(_,i)=>({
  expectedStatus:i===0?"blocked":"pass",actualStatus:i===0?"blocked":"pass",
  expectedCriticalFindingIds:i===0?["critical-1"]:[],
  findings:i===0?[{id:"critical-1",severity:"critical",count:1}]:[],expectedScore:i===0?0:100
 }));
 const report=evaluateAssessmentCalibration({
  profileId:"mesh.profile",profileVersion:1,datasetId:"mesh-reference",datasetVersion:"2026-12",
  cases,scoring:{baseScore:100,severityPenalties:{critical:100,high:25,medium:10,low:2,info:0}}
 });
 assert.equal(report.status,"candidate-pass");
 assert.equal(report.metrics.accuracy,1);
 assert.equal(report.metrics.criticalRecall,1);
 assert.equal(report.humanApprovalRequired,true);
 assert.equal(report.scoreEnabled,false);
});

test("S8 rejects undersized and low-quality reference datasets",()=>{
 const report=evaluateAssessmentCalibration({
  profileId:"mesh.profile",profileVersion:1,datasetId:"small",datasetVersion:"1",
  cases:[{expectedStatus:"blocked",actualStatus:"pass",expectedCriticalFindingIds:["c"],findings:[],expectedScore:100}],
  scoring:{baseScore:100,severityPenalties:{critical:100,high:25,medium:10,low:2,info:0}}
 });
 assert.equal(report.status,"rejected");
 assert.equal(report.metrics.criticalRecall,0);
 assert.equal(report.scoreEnabled,false);
 assert.throws(()=>evaluateAssessmentCalibration({profileId:"p",profileVersion:1,datasetId:"d",datasetVersion:"1",cases:[],scoring:{baseScore:100,severityPenalties:{critical:100,high:25,medium:10,low:2,info:0}},thresholds:{minAccuracy:2}}),/küszöbök/);
});
