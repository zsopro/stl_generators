import test from "node:test";
import assert from "node:assert/strict";
import {fingerprintPortraitImage,createPortraitCalibrationCorpus,addPortraitGoldenCase,recordPortraitCalibrationAttempt,findBestPortraitCalibration,exportPortraitCalibrationCorpus,importPortraitCalibrationCorpus} from "../portrait-relief-studio/core/portraitCalibrationCorpus.js";
test("M10.7: fingerprints identical source pixels consistently",async()=>{
 const image={width:2,height:2,data:new Uint8Array(16).fill(127)};
 const a=await fingerprintPortraitImage(image),b=await fingerprintPortraitImage(image);
 assert.equal(a,b);assert.match(a,/^(sha256|fnv1a32):/);
});
test("M10.7: creates golden cases without storing image bytes",()=>{
 const c=createPortraitCalibrationCorpus();addPortraitGoldenCase(c,{caseId:"portrait-a",sourceFingerprint:"sha256:0123456789abcdef",referenceMetrics:{edgeRetention:1}});
 assert.equal(c.cases.length,1);assert.equal("image" in c.cases[0],false);
});
test("M10.8: retrieves only verified successful settings and ranks attempts",()=>{
 const c=createPortraitCalibrationCorpus();addPortraitGoldenCase(c,{caseId:"case-a",sourceFingerprint:"sha256:0123456789abcdef"});
 recordPortraitCalibrationAttempt(c,{caseId:"case-a",attemptId:"bad",settings:{gamma:1.2},metrics:{edgeRetention:.7,detailRetention:.8},outcome:"failed"});
 recordPortraitCalibrationAttempt(c,{caseId:"case-a",attemptId:"unknown",settings:{gamma:.9},metrics:{edgeRetention:1,detailRetention:1},outcome:"unverified"});
 recordPortraitCalibrationAttempt(c,{caseId:"case-a",attemptId:"good",settings:{gamma:1},metrics:{edgeRetention:1.1,detailRetention:1.05,contrastRetention:1},outcome:"success"});
 assert.deepEqual(findBestPortraitCalibration(c,"sha256:0123456789abcdef").settings,{gamma:1});
 assert.equal(findBestPortraitCalibration(c,"unknown"),null);
});
test("M10.7–10.8: round-trips JSON and rejects malformed/duplicate data",()=>{
 const c=createPortraitCalibrationCorpus();addPortraitGoldenCase(c,{caseId:"case-b",sourceFingerprint:"sha256:abcdef0123456789"});
 const copy=importPortraitCalibrationCorpus(exportPortraitCalibrationCorpus(c));assert.deepEqual(copy,c);
 assert.throws(()=>addPortraitGoldenCase(c,{caseId:"case-b",sourceFingerprint:"sha256:abcdef0123456789"}),/már létezik/);
 assert.throws(()=>importPortraitCalibrationCorpus("{"),/JSON/);
});
