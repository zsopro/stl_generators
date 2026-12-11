import test from "node:test";
import assert from "node:assert/strict";
import { serializeAnalysisResult, deserializeAnalysisResult } from "../js/imageAnalysisPersistence.js";

test("M06 analysis persistence round-trips typed arrays and nested region geometry",()=>{
  const source={version:"m06.5",source:{width:2,height:1,metadata:{stage:"M05-prepared"}},settings:{connectivity:8},tone:{luminance:{histogram:[1,2]}},segmentation:{mask:new Uint8Array([1,0]),labels:new Int32Array([3,0]),regions:[{id:3,geometry:{rings:[{points:[[0,0],[1,0],[1,1]],simplifiedPoints:[[0,0],[1,1]]}]}}]},statistics:{detectedRegions:1}};
  const restored=deserializeAnalysisResult(serializeAnalysisResult(source));
  assert.deepEqual(restored.segmentation.mask,new Uint8Array([1,0]));
  assert.deepEqual(restored.segmentation.labels,new Int32Array([3,0]));
  assert.deepEqual(restored.segmentation.regions[0].geometry.rings[0].points,[[0,0],[1,0],[1,1]]);
  assert.equal(restored.version,"m06.5");
});

test("M06 analysis persistence rejects unknown typed arrays and malformed records",()=>{
  assert.throws(()=>serializeAnalysisResult({version:"m06.5",segmentation:{regions:[]},bad:new BigInt64Array([1n])}));
  assert.throws(()=>deserializeAnalysisResult({schemaVersion:99,payload:{}}));
});
