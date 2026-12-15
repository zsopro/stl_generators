import test from "node:test";
import assert from "node:assert/strict";
import { assessMeshGeometry } from "../quality_assessment_engine/adapters/meshGeometryAdapter.js";
import { createAssessmentResult } from "../quality_assessment_engine/core/assessmentResult.js";
const tetra=()=>({positions:new Float32Array([0,0,0,1,0,0,0,1,0,0,0,1]),indices:new Uint32Array([0,2,1,0,1,3,1,2,3,2,0,3]),vertexCount:4,triangleCount:4});
const open=()=>({positions:new Float32Array([0,0,0,1,0,0,0,1,0]),indices:new Uint32Array([0,1,2]),vertexCount:3,triangleCount:1});
test("closed tetrahedron gets complete assessment without fabricated score",()=>{const r=assessMeshGeometry(tetra(),{assessmentId:"qae-test-closed"});assert.equal(r.schemaVersion,"qae-assessment-result-v1");assert.equal(r.status,"pass");assert.equal(r.coverage.complete,true);assert.equal(r.metrics.boundaryEdgeCount,0);assert.equal(r.score,null);assert.equal(r.scoreStatus,"not-calculated");});
test("open surface is a warning, not a silent pass",()=>{const r=assessMeshGeometry(open());assert.equal(r.status,"warning");assert.equal(r.metrics.boundaryEdgeCount,3);assert.ok(r.findings.some(x=>x.id==="mesh.boundary-edges"));});
test("disconnected components are informational, not automatically defects",()=>{const m={positions:new Float32Array([0,0,0,1,0,0,0,1,0,3,0,0,4,0,0,3,1,0]),indices:new Uint32Array([0,1,2,3,4,5]),vertexCount:6,triangleCount:2};const r=assessMeshGeometry(m);const f=r.findings.find(x=>x.id==="mesh.disconnected-components");assert.equal(f.count,2);assert.equal(f.severity,"info");assert.equal(r.status,"warning");});
test("invalid input yields incomplete coverage, never pass",()=>{const r=assessMeshGeometry({positions:[0,0,0],indices:[0],vertexCount:1,triangleCount:1});assert.equal(r.status,"incomplete");assert.equal(r.coverage.complete,false);assert.equal(r.score,null);});
test("result builder validates status and findings",()=>{assert.throws(()=>createAssessmentResult({domain:"geometry.mesh",profileId:"test",status:"great"}),/státusza érvénytelen/);assert.throws(()=>createAssessmentResult({domain:"geometry.mesh",profileId:"test",status:"pass",findings:{}}),/tömbnek kell/);});
test("assessment does not mutate source mesh",()=>{const m=open(),p=Array.from(m.positions),i=Array.from(m.indices);assessMeshGeometry(m);assert.deepEqual(Array.from(m.positions),p);assert.deepEqual(Array.from(m.indices),i);});

test("critical non-manifold topology findings block the baseline assessment",()=>{
  const mesh={positions:new Float32Array([0,0,0,1,0,0,0,1,0,0,-1,0,0,0,1]),
    indices:new Uint32Array([0,1,2,1,0,3,0,1,4]),vertexCount:5,triangleCount:3};
  const r=assessMeshGeometry(mesh);
  assert.equal(r.status,"blocked");
  assert.ok(r.findings.some(x=>x.id==="mesh.non-manifold-edges"&&x.severity==="critical"));
});
