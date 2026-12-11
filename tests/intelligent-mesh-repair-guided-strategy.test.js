import test from "node:test";
import assert from "node:assert/strict";
import { RepairSession } from "../js/intelligentMeshRepair/repairSession.js";
import { RepairGuidance } from "../js/intelligentMeshRepair/repairGuidance.js";
import { generateGuidedBoundaryCandidate } from "../js/intelligentMeshRepair/guidedRepairStrategy.js";
import { verifyRepairCandidate } from "../js/intelligentMeshRepair/repairVerifier.js";

function openTetrahedron(){
  return {
    positions:new Float32Array([0,0,0, 1,0,0, 0,1,0, 0,0,1]),
    indices:new Uint32Array([0,1,3, 1,2,3, 2,0,3]),
    vertexCount:4,triangleCount:3
  };
}
test("guided closed contour creates an independent cap candidate and verifier accepts the repaired tetrahedron",async()=>{
  const source=openTetrahedron(),session=await RepairSession.create({sourceMesh:source});
  const guidance=await RepairGuidance.create(source);
  guidance.addClosedContour([{vertexIndex:0},{vertexIndex:1},{vertexIndex:2}]);
  const result=await generateGuidedBoundaryCandidate({session,guidance});
  assert.equal(result.loopVertexCount,3);
  assert.equal(result.addedTriangleCount,1);
  assert.equal(result.candidate.strategyId,"guided.boundary.contour-cap.v1");
  assert.equal(result.candidate.getMesh().triangleCount,4);
  assert.equal(session.getSourceMesh().triangleCount,3);
  session.selectCandidate(result.candidate.id);
  const verified=await verifyRepairCandidate({session,candidateId:result.candidate.id});
  assert.equal(verified.status,"pass");
});
test("guided contour accepts sparse surface points along boundary edges",async()=>{
  const source=openTetrahedron(),session=await RepairSession.create({sourceMesh:source});
  const guidance=await RepairGuidance.create(source);
  guidance.addClosedContour([
    {faceIndex:0,barycentric:[0.5,0.5,0]},
    {faceIndex:1,barycentric:[0.5,0.5,0]},
    {faceIndex:2,barycentric:[0.5,0.5,0]}
  ]);
  const result=await generateGuidedBoundaryCandidate({session,guidance});
  assert.equal(result.loopVertexCount,3);
  assert.equal(result.addedTriangleCount,1);
});
test("guided repair rejects a contour that does not match the source boundary",async()=>{
  const source=openTetrahedron(),session=await RepairSession.create({sourceMesh:source});
  const guidance=await RepairGuidance.create(source);
  guidance.addClosedContour([{vertexIndex:0},{vertexIndex:1},{vertexIndex:3}]);
  await assert.rejects(()=>generateGuidedBoundaryCandidate({session,guidance}),/kontúr|határél|nem egyezik/i);
});
test("guided repair rejects stale source guidance and missing contours",async()=>{
  const source=openTetrahedron(),session=await RepairSession.create({sourceMesh:source});
  const guidance=await RepairGuidance.create({...source,positions:new Float32Array([0,0,0,2,0,0,0,1,0,0,0,1])});
  await assert.rejects(()=>generateGuidedBoundaryCandidate({session,guidance}),/másik vagy módosult/);
  const empty=await RepairGuidance.create(source);
  await assert.rejects(()=>generateGuidedBoundaryCandidate({session,guidance:empty}),/zárt kontúr/);
});

test("guided point selects one nearby boundary loop and creates an independent cap candidate",async()=>{
  const source=openTetrahedron(),session=await RepairSession.create({sourceMesh:source});
  const guidance=await RepairGuidance.create(source);
  guidance.addPoint({vertexIndex:0},"Lyuk kijelölése");
  const result=await generateGuidedBoundaryCandidate({session,guidance});
  assert.equal(result.guidanceType,"point");
  assert.equal(result.addedTriangleCount,1);
  assert.equal(result.candidate.getMetadata().guidanceType,"point");
  assert.equal(session.getSourceMesh().triangleCount,3);
});

test("guided path selects one boundary loop only when at least two distinct boundary edges are marked",async()=>{
  const source=openTetrahedron(),session=await RepairSession.create({sourceMesh:source});
  const guidance=await RepairGuidance.create(source);
  guidance.addPath([
    {faceIndex:0,barycentric:[0.5,0.5,0]},
    {faceIndex:1,barycentric:[0.5,0.5,0]}
  ],"Sérülés peremének vezetővonala");
  const result=await generateGuidedBoundaryCandidate({session,guidance});
  assert.equal(result.guidanceType,"path");
  assert.equal(result.loopVertexCount,3);
  assert.equal(result.addedTriangleCount,1);
});

test("guided point refuses anchors that are not near a boundary loop",async()=>{
  const source=openTetrahedron(),session=await RepairSession.create({sourceMesh:source});
  const guidance=await RepairGuidance.create(source);
  guidance.addPoint({faceIndex:0,barycentric:[0,0,1]},"Belső felületi pont");
  await assert.rejects(()=>generateGuidedBoundaryCandidate({session,guidance}),/nincs elég közel/);
});

test("multiple point marks may jointly identify the same boundary loop",async()=>{
  const source=openTetrahedron(),session=await RepairSession.create({sourceMesh:source});
  const guidance=await RepairGuidance.create(source);
  guidance.addPoint({vertexIndex:0},"Perem A");
  guidance.addPoint({vertexIndex:1},"Perem B");
  const result=await generateGuidedBoundaryCandidate({session,guidance});
  assert.equal(result.guidanceType,"point");
  assert.equal(result.loopVertexCount,3);
  assert.equal(result.candidate.getMetadata().guidanceId,"guidance-1+guidance-2");
});

test("guided square boundary offers distinct triangulation candidates for comparison",async()=>{
  const source={
    positions:new Float32Array([0,0,0, 1,0,0, 1,1,0, 0,1,0, 0.5,0.5,1]),
    indices:new Uint32Array([0,1,4, 1,2,4, 2,3,4, 3,0,4]),
    vertexCount:5,triangleCount:4
  };
  const session=await RepairSession.create({sourceMesh:source});
  const guidance=await RepairGuidance.create(source);
  guidance.addClosedContour([{vertexIndex:0},{vertexIndex:1},{vertexIndex:2},{vertexIndex:3}]);
  const result=await generateGuidedBoundaryCandidate({session,guidance});
  assert.equal(result.candidateCount,2);
  assert.equal(result.candidates.length,2);
  const first=result.candidates[0].getMesh().indices.slice(12);
  const second=result.candidates[1].getMesh().indices.slice(12);
  assert.notDeepEqual(Array.from(first),Array.from(second));
  assert.equal(session.getSourceMesh().triangleCount,4);
});

