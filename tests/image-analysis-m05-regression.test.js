import test from "node:test";
import assert from "node:assert/strict";
import { analyzeImage } from "../js/imageAnalysis.js";
import { createImageAnalysisInput } from "../js/imageAnalysisAdapter.js";
import { makeM05RingFixture, makeM05ColorFixture } from "./m06-m05-fixtures.js";

test("M06.8 M05 prepared grayscale lithophane fixture preserves annular topology",()=>{
  const prepared=makeM05RingFixture(),input=createImageAnalysisInput(prepared),before=Array.from(prepared.data);
  const result=analyzeImage(input,{threshold:127,invert:true,minRegionArea:4,connectivity:4,contourSimplifyTolerance:0.5});
  assert.equal(result.source.metadata.stage,"M05-prepared");
  assert.equal(result.source.metadata.shapeId,"circle");
  assert.equal(result.statistics.detectedRegions,1);
  const region=result.segmentation.regions[0];
  assert.equal(region.topology.outerContourCount,1);
  assert.equal(region.topology.holeCount,1);
  assert.equal(region.topology.unparentedHoleCount,0);
  assert.equal(region.topology.isValid,true);
  assert.equal(region.geometry.rings.find(r=>r.role==="hole").parentRingId,region.geometry.rings.find(r=>r.role==="outer").id);
  assert.deepEqual(Array.from(prepared.data),before,"M06 must not mutate the M05 prepared raster");
});

test("M06.8 M05 prepared color fixture keeps separate color regions and preparation metadata",()=>{
  const prepared=makeM05ColorFixture(),input=createImageAnalysisInput(prepared);
  const result=analyzeImage(input,{colorMode:"color",colorDistance:24,minRegionArea:4,connectivity:4});
  assert.equal(result.source.metadata.stage,"M05-prepared");
  assert.equal(result.source.metadata.flipHorizontal,true);
  assert.ok(result.statistics.detectedRegions>=2);
  assert.ok(result.segmentation.regions.every(region=>region.topology.isValid));
  const colors=result.segmentation.regions.map(region=>region.meanRgb);
  assert.ok(colors.some(rgb=>rgb[0]>150&&rgb[2]<100));
  assert.ok(colors.some(rgb=>rgb[2]>150&&rgb[0]<100));
});

test("M06.8 M05 transparent shape boundary is excluded from foreground",()=>{
  const prepared=makeM05RingFixture(40),input=createImageAnalysisInput(prepared);
  const result=analyzeImage(input,{threshold:127,invert:true,minRegionArea:1});
  assert.ok(result.tone.transparentPixels>0);
  assert.equal(result.segmentation.mask[0],0);
  assert.ok(result.segmentation.foregroundPixels<result.source.width*result.source.height);
});
