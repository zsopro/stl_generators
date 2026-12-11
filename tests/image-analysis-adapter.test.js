import test from "node:test";
import assert from "node:assert/strict";
import { createImageAnalysisInput } from "../js/imageAnalysisAdapter.js";

test("M05 adapter copies RGBA data and carries preparation metadata", () => {
  const data = new Uint8ClampedArray([10,20,30,255,40,50,60,0]);
  const input = createImageAnalysisInput({width:2,height:1,data,metadata:{shapeId:"circle",rasterScale:0.5}});
  assert.equal(input.width,2);
  assert.equal(input.height,1);
  assert.deepEqual(Array.from(input.data),Array.from(data));
  assert.equal(input.metadata.stage,"M05-prepared");
  assert.equal(input.metadata.shapeId,"circle");
  input.data[0]=255;
  assert.equal(data[0],10,"M06 input must not mutate the M05 source buffer");
});

test("M05 adapter rejects inconsistent RGBA buffers", () => {
  assert.throws(()=>createImageAnalysisInput({width:2,height:2,data:new Uint8Array(4)}),/RGBA/);
});
