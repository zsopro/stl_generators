import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAssessmentFinding, validateAssessmentFinding } from "../quality_assessment_engine/core/assessmentFinding.js";

test("finding contract normalizes evidence and preserves severity",()=>{
 const finding=normalizeAssessmentFinding({
  id:"mesh.open-boundary",category:"topology",severity:"high",count:4,
  message:"Open boundary edges found.",evidence:{edgeIds:[1,2,3,4]},
  risk:{level:"high",likelihood:0.8,impact:4}
 });
 assert.equal(finding.severity,"high");
 assert.equal(finding.risk.level,"high");
 assert.ok(Object.isFrozen(finding));
 assert.ok(Object.isFrozen(finding.evidence));
});

test("finding contract rejects invalid severity, counts and evidence",()=>{
 assert.equal(validateAssessmentFinding({id:"x",category:"geometry",severity:"super",count:1,message:"x"}).valid,false);
 assert.equal(validateAssessmentFinding({id:"x",category:"geometry",severity:"high",count:-1,message:"x"}).valid,false);
 assert.equal(validateAssessmentFinding({id:"x",category:"geometry",severity:"high",count:1,message:"x",evidence:[]}).valid,false);
 assert.throws(()=>normalizeAssessmentFinding({id:"x",category:"geometry",severity:"high",count:1,message:"x",risk:{level:"unknown",likelihood:2}}),/likelihood/);
});

test("finding defaults unknown count and never invents measured evidence",()=>{
 const finding=normalizeAssessmentFinding({id:"image.blur",message:"Blur cannot be assessed."});
 assert.equal(finding.severity,"unknown");
 assert.equal(finding.count,null);
 assert.deepEqual(finding.evidence,{});
});
