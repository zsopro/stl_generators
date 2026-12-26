import test from "node:test";
import assert from "node:assert/strict";
import { assessMeshWallThickness } from "../quality_assessment_engine/adapters/meshWallThicknessAdapter.js";
const mesh=(p,i)=>({positions:new Float64Array(p),indices:new Uint32Array(i)});
const tetra=mesh([0,0,0, 10,0,0, 0,10,0, 0,0,10],[0,2,1,0,1,3,0,3,2,1,2,3]);
test("wall thickness adapter returns bounded sampled metrics for a closed mesh",()=>{const r=assessMeshWallThickness(tetra,{minThickness:.01});assert.ok(["pass","warning","incomplete"].includes(r.status));assert.equal(r.metrics.triangleCount,4);assert.ok(r.metrics.sampledVertices>0);assert.equal(r.domain,"manufacturing.mesh.wall-thickness");});
test("wall thickness adapter marks a test-budget cutoff incomplete",()=>{const r=assessMeshWallThickness(tetra,{maxTriangleTests:1});assert.equal(r.status,"incomplete");assert.equal(r.coverage.complete,false);});
test("wall thickness adapter rejects invalid coordinates and thresholds",()=>{assert.throws(()=>assessMeshWallThickness(mesh([0,0,0,NaN,0,0,0,1,0],[0,1,2])),/Nem véges/);assert.throws(()=>assessMeshWallThickness(tetra,{minThickness:-1}),/nemnegatív/);});

test("wall thickness sampling never exceeds maxSamples and reports unsampled vertices",()=>{
 const r=assessMeshWallThickness(tetra,{maxSamples:2,minThickness:.01});
 assert.ok(r.metrics.sampledVertices<=2);
 assert.equal(r.status,"incomplete");
 assert.equal(r.coverage.complete,false);
 assert.ok(r.coverage.skipped.includes("unsampled-vertices"));
});
test("wall thickness adapter validates resource limits",()=>{
 assert.throws(()=>assessMeshWallThickness(tetra,{maxSamples:0}),/maxSamples/);
 assert.throws(()=>assessMeshWallThickness(tetra,{maxTriangleTests:0}),/maxTriangleTests/);
});
