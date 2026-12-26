import test from "node:test";
import assert from "node:assert/strict";
import { analyzeUvLayout } from "../js/texture/uvToolkit.js";

const mesh=(uvs)=>({positions:new Float32Array([0,0,0,1,0,0,0,1,0]),indices:new Uint32Array([0,1,2]),uvs:uvs==null?null:new Float32Array(uvs)});

test("UV audit accepts a finite in-range non-degenerate triangle",()=>{
 const result=analyzeUvLayout(mesh([0,0,1,0,0,1]));
 assert.equal(result.status,"pass");
 assert.equal(result.coverage.complete,true);
 assert.equal(result.metrics.degenerateUvTriangleCount,0);
 assert.equal(result.metrics.uvBoundsArea,1);
});

test("UV audit reports missing coordinates as incomplete, never as pass",()=>{
 const result=analyzeUvLayout(mesh(null));
 assert.equal(result.status,"incomplete");
 assert.equal(result.coverage.complete,false);
 assert.equal(result.metrics.missingUv,true);
});

test("UV audit identifies out-of-range and degenerate UV triangles",()=>{
 const result=analyzeUvLayout(mesh([-0.2,0,1.2,0,.5,0]));
 assert.equal(result.status,"warning");
 assert.equal(result.metrics.outOfRangeVertexCount,2);
 assert.equal(result.metrics.degenerateUvTriangleCount,1);
 assert.ok(result.findings.some(item=>item.id==="uv.out-of-range"));
 assert.ok(result.coverage.performed.includes("uv.triangle-overlap"));
});

test("UV audit blocks non-finite UV values and rejects malformed buffers",()=>{
 const result=analyzeUvLayout(mesh([0,0,1,0,NaN,1]));
 assert.equal(result.status,"blocked");
 assert.equal(result.metrics.nonFiniteVertexCount,1);
 assert.throws(()=>analyzeUvLayout({...mesh([0,0,1,0,0,1]),uvs:[0,0]}),/exactly two values/);
 assert.throws(()=>analyzeUvLayout(mesh([0,0,1,0,0,1]),{rangeTolerance:-1}),/rangeTolerance/);
});

test("UV audit detects positive-area overlap between separate triangles but ignores a shared edge",()=>{
 const overlapping={positions:[0,0,0,1,0,0,0,1,0, 0,0,1,1,0,1,0,1,1],indices:[0,1,2,3,4,5],uvs:[0,0,1,0,0,1,.1,.1,.9,.1,.1,.9]};
 const result=analyzeUvLayout(overlapping);
 assert.equal(result.metrics.overlapPairCount,1);
 assert.equal(result.metrics.overlapTriangleCount,2);
 assert.ok(result.findings.some(item=>item.id==="uv.triangle-overlap"));
 assert.equal(result.coverage.performed.includes("uv.triangle-overlap"),true);
 const adjacent={positions:[0,0,0,1,0,0,1,1,0,0,1,0],indices:[0,1,2,0,2,3],uvs:[0,0,1,0,1,1,0,1]};
 assert.equal(analyzeUvLayout(adjacent).metrics.overlapPairCount,0);
});
test("UV overlap audit is bounded and marks capped results incomplete",()=>{
 const mesh={positions:[0,0,0,1,0,0,0,1,0, 0,0,1,1,0,1,0,1,1, 0,0,2,1,0,2,0,1,2],indices:[0,1,2,3,4,5,6,7,8],uvs:[0,0,1,0,0,1,.1,.1,.9,.1,.1,.9,.2,.2,.8,.2,.2,.8]};
 const result=analyzeUvLayout(mesh,{maxCandidatePairs:1});
 assert.equal(result.status,"incomplete");
 assert.equal(result.coverage.complete,false);
 assert.throws(()=>analyzeUvLayout(mesh,{maxOverlapPairs:0}),/pair limits/);
});
