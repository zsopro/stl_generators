import test from "node:test";
import assert from "node:assert/strict";
import { assessMeshRepairRun } from "../quality_assessment_engine/adapters/meshRepairAssessmentAdapter.js";
import { assessMeshGeometry } from "../quality_assessment_engine/adapters/meshGeometryAdapter.js";
import { compareAssessments } from "../quality_assessment_engine/results/assessmentComparison.js";
const tetra=()=>({positions:new Float32Array([0,0,0,1,0,0,0,1,0,0,0,1]),indices:new Uint32Array([0,2,1,0,1,3,1,2,3,2,0,3]),vertexCount:4,triangleCount:4});
const open=()=>({positions:new Float32Array([0,0,0,1,0,0,0,1,0]),indices:new Uint32Array([0,1,2]),vertexCount:3,triangleCount:1});
test("repair assessment compares source and candidate with shared Geometry QA",()=>{
 const source=open(),candidate=tetra(),p=Array.from(source.positions),i=Array.from(source.indices);
 const result=assessMeshRepairRun({sourceMesh:source,candidateMesh:candidate});
 assert.equal(result.schemaVersion,"qae-mesh-repair-assessment-v5");
 assert.equal(result.comparison.status,"improved");
 assert.ok(result.comparison.changes.resolved.some(x=>x.id==="mesh.boundary-edges"));
 assert.equal(result.authoritativeRepairVerification,false);
 assert.equal(result.detailBefore.domain,"geometry.mesh.detail");
 assert.equal(result.orientationAfter.domain,"geometry.mesh.orientation");
 assert.equal(result.selfIntersectionBefore.domain,"geometry.mesh.self-intersection");
 assert.equal(result.selfIntersectionAfter.domain,"geometry.mesh.self-intersection");
 assert.equal(result.wallThicknessBefore.domain,"manufacturing.mesh.wall-thickness");
 assert.equal(result.wallThicknessAfter.domain,"manufacturing.mesh.wall-thickness");
 assert.equal(result.printabilityBefore.domain,"manufacturing.mesh.printability-preflight");
 assert.equal(result.printabilityAfter.status,"incomplete");
 assert.ok(["unchanged","improved"].includes(result.selfIntersectionComparison.status));
 assert.deepEqual(Array.from(source.positions),p);assert.deepEqual(Array.from(source.indices),i);
});
test("new topology findings mark a comparison as regressed",()=>{
 const result=assessMeshRepairRun({sourceMesh:tetra(),candidateMesh:open()});
 assert.equal(result.comparison.status,"regressed");
 assert.ok(result.comparison.changes.introduced.some(x=>x.id==="mesh.boundary-edges"));
});
test("incomplete assessment cannot be presented as improvement",()=>{
 const before=assessMeshGeometry(tetra()),after=assessMeshGeometry({positions:[0],indices:[0],vertexCount:1,triangleCount:1});
 assert.equal(compareAssessments(before,after).status,"incomplete");
});
test("different profiles are incomparable",()=>{
 const before=assessMeshGeometry(tetra());
 const after=assessMeshGeometry(tetra(),{profileId:"mesh.geometry.other.v1"});
 assert.equal(compareAssessments(before,after).status,"incomparable");
});
