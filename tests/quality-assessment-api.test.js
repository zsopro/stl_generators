import test from "node:test";
import assert from "node:assert/strict";
import { createQualityAssessmentApi, QAE_API_VERSION } from "../quality_assessment_engine/api/qualityAssessmentApi.js";
import { createAssessmentResult } from "../quality_assessment_engine/core/assessmentResult.js";

test("public QAE API registers profiles and runs a versioned assessment",async()=>{
 const api=createQualityAssessmentApi();
 assert.equal(api.version,QAE_API_VERSION);
 api.registerProfile({id:"geometry.basic",version:1,domain:"geometry.mesh",label:"Basic geometry"});
 const result=await api.assess({
  domain:"geometry.mesh",profileId:"geometry.basic",
  checks:[{id:"fixture",run:async()=>createAssessmentResult({
   domain:"fixture.geometry",profileId:"fixture.profile",status:"pass",
   coverage:{complete:true,performed:["fixture"]}
  })}]
 });
 assert.equal(result.status,"pass");
 assert.equal(result.profile.id,"geometry.basic");
 assert.equal(result.score,null);
 assert.equal(api.getProfile("geometry.basic",1).scoreEnabled,false);
});

test("public QAE API rejects unregistered and mismatched profiles",async()=>{
 const api=createQualityAssessmentApi();
 await assert.rejects(api.assess({
  domain:"geometry.mesh",profileId:"missing",
  checks:[{id:"fixture",run:async()=>{throw new Error("must not run");}}]
 }),/nincs regisztrálva/);
 api.registerProfile({id:"geometry.basic",version:1,domain:"geometry.mesh",label:"Basic geometry"});
 await assert.rejects(api.assess({
  domain:"image.raster",profileId:"geometry.basic",
  checks:[{id:"fixture",run:async()=>createAssessmentResult({domain:"fixture",profileId:"fixture",status:"pass"})}]
 }),/domainje/);
});
