import test from "node:test";
import assert from "node:assert/strict";
import { assessImageQuality } from "../quality_assessment_engine/adapters/imageQualityAssessmentAdapter.js";

const image=(pixels,width=2,height=2)=>({width,height,data:new Uint8ClampedArray(pixels.flatMap(([r,g,b,a=255])=>[r,g,b,a]))});

test("S2 Image QA reuses M06 tone and segmentation metrics without scoring",()=>{
 const result=assessImageQuality(image([[0,0,0],[255,255,255],[0,0,0],[255,255,255]]));
 assert.equal(result.domain,"image.raster");
 assert.equal(result.status,"incomplete");
 assert.equal(result.coverage.complete,false);
 assert.ok(result.findings.some(x=>x.id==="image.profile-thresholds-missing"));
 assert.equal(result.metrics.widthPx,2);
 assert.equal(result.metrics.detectedRegions>=0,true);
 assert.equal(result.score,null);
 assert.equal(result.scoreStatus,"not-calculated");
 assert.ok(result.coverage.unsupported.includes("image.blur"));
});

test("S2 applies only explicitly supplied profile thresholds",()=>{
 const result=assessImageQuality(image([[100,100,100],[100,100,100],[100,100,100],[100,100,100]]),{
  thresholds:{minWidthPx:4,minContrastStdDev:10,maxTransparentRatio:0.1}
 });
 assert.equal(result.status,"warning");
 assert.ok(result.findings.some(x=>x.id==="image.width-below-profile"));
 assert.ok(result.findings.some(x=>x.id==="image.contrast-below-profile"));
});

test("S2 marks transparent-only images incomplete and rejects invalid thresholds",()=>{
 const result=assessImageQuality(image([[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]]));
 assert.equal(result.status,"incomplete");
 assert.equal(result.coverage.complete,false);
 assert.throws(()=>assessImageQuality(image([[1,1,1],[1,1,1],[1,1,1],[1,1,1]]),{thresholds:{maxTransparentRatio:2}}),/0 és 1/);
});
