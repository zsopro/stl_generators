import test from "node:test";
import assert from "node:assert/strict";
import { RepairSession } from "../js/intelligentMeshRepair/repairSession.js";
import { generateRepairCandidates } from "../js/intelligentMeshRepair/repairCandidateGenerator.js";
import { RepairPreviewController } from "../js/intelligentMeshRepair/repairPreview.js";
import { RepairGuidance } from "../js/intelligentMeshRepair/repairGuidance.js";

function tetrahedron() {
  return {
    positions: new Float32Array([0,0,0, 1,0,0, 0,1,0, 0,0,1]),
    indices: new Uint32Array([0,2,1, 0,1,3, 1,2,3, 2,0,3]),
    vertexCount: 4, triangleCount: 4
  };
}

test("preview navigates independent candidates without mutating source or selecting automatically", async () => {
  const source = { ...tetrahedron(), indices: new Uint32Array([0,2,1, 0,1,3, 1,2,3, 0,2,1]), triangleCount: 4 };
  const session = await RepairSession.create({ sourceMesh: source });
  const result = await generateRepairCandidates({ session });
  assert.equal(result.candidates.length, 2);
  const preview = new RepairPreviewController(session, result.candidates);
  const first = preview.show(0);
  assert.equal(first.count, 2);
  assert.equal(first.candidate.status, "previewed");
  assert.equal(session.selectedCandidateId, null);
  const second = preview.next();
  assert.equal(second.index, 1);
  assert.notEqual(second.candidate.id, first.candidate.id);
  assert.deepEqual(Array.from(session.getSourceMesh().positions), Array.from(source.positions));
  preview.select();
  assert.equal(session.selectedCandidateId, second.candidate.id);
  assert.equal(preview.getState().candidate.status, "selected");
});

test("preview rejects foreign candidates and supports explicit rejection", async () => {
  const firstSession = await RepairSession.create({ sourceMesh: tetrahedron() });
  const otherSession = await RepairSession.create({ sourceMesh: tetrahedron() });
  const foreign = otherSession.createCandidate({ strategyId: "foreign" });
  assert.throws(() => new RepairPreviewController(firstSession, [foreign]), /belong to the active/);

  const local = firstSession.createCandidate({ strategyId: "local" });
  const preview = new RepairPreviewController(firstSession, [local]);
  preview.show();
  preview.reject("Nem megfelelő előnézet");
  assert.equal(local.status, "rejected");
  assert.equal(preview.getState().candidate, null);
});

test("manual point, path and closed-contour guidance is anchored to source geometry", async () => {
  const source = tetrahedron();
  const before = Array.from(source.positions);
  const guidance = await RepairGuidance.create(source);
  const point = guidance.addPoint({ vertexIndex: 0 }, "Referenciapont");
  const path = guidance.addPath([
    { faceIndex: 0, barycentric: [1,0,0] },
    { faceIndex: 0, barycentric: [0,1,0] }
  ]);
  const contour = guidance.addClosedContour([
    { vertexIndex: 0 }, { vertexIndex: 1 }, { vertexIndex: 2 }
  ]);
  assert.equal(point.type, "point");
  assert.equal(path.anchors.length, 2);
  assert.equal(contour.closed, true);
  assert.equal(contour.coordinateSpace, "source-mesh-local");
  assert.equal(guidance.export().items.length, 3);
  assert.deepEqual(Array.from(source.positions), before);
  assert.equal(guidance.remove(path.id), true);
  assert.equal(guidance.getItems().length, 2);
});

test("manual guidance refuses malformed source geometry before fingerprinting", async () => {
  const invalidIndex = tetrahedron();
  invalidIndex.indices[0] = 99;
  await assert.rejects(() => RepairGuidance.create(invalidIndex), /invalid vertex index/);
  const nonFinite = tetrahedron();
  nonFinite.positions[0] = Infinity;
  await assert.rejects(() => RepairGuidance.create(nonFinite), /coordinates must be finite/);
});

test("manual guidance rejects invalid indices, barycentric weights and underspecified contours", async () => {
  const guidance = await RepairGuidance.create(tetrahedron());
  assert.throws(() => guidance.addPoint({ vertexIndex: 99 }), /outside/);
  assert.throws(() => guidance.addPath([{ vertexIndex: 0 }]), /at least two/);
  assert.throws(() => guidance.addClosedContour([{ vertexIndex: 0 }, { vertexIndex: 1 }]), /at least three/);
  assert.throws(() => guidance.addPoint({ faceIndex: 0, barycentric: [0.2,0.2,0.2] }), /barycentric/);
});
