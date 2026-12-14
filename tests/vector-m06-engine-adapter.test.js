import test from "node:test";
import assert from "node:assert/strict";
import {analyzeImage} from "../js/imageAnalysis.js";
import {makeM05RingFixture} from "./m06-m05-fixtures.js";
import {createVectorEngineFromAnalysis} from "../js/vector/adapters/m06Engine.js";

test("M06 analysis creates a validated shared VectorEngine with compound holes and provenance",()=>{
  const result=analyzeImage(makeM05RingFixture(),{threshold:127,invert:true,minRegionArea:4,connectivity:4,contourSimplifyTolerance:.5});
  const integrated=createVectorEngineFromAnalysis(result,{pageWidthMm:100,pageHeightMm:80,artWidthMm:60,artHeightMm:60});
  assert.equal(integrated.validation.valid,true);
  assert.equal(integrated.engine.getDocument().version,9);
  const compound=integrated.engine.getDocument().objects.find(object=>object.type==="compoundPath");
  assert.ok(compound);
  assert.ok(compound.rings.some(ring=>ring.role==="hole"));
  assert.equal(integrated.summary.regionCount,1);
});
test("M06 engine integration preserves the existing document model without creating a parallel schema",()=>{
  const result=analyzeImage(makeM05RingFixture(),{threshold:127,invert:true,minRegionArea:4,connectivity:4});
  const {engine}=createVectorEngineFromAnalysis(result);
  assert.equal(engine.getDocument().units,"mm");
  assert.equal(engine.validate().valid,true);
  assert.equal(engine.canUndo,false);
});
