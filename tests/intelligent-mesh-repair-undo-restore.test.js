import test from "node:test";
import assert from "node:assert/strict";
import { RepairSession } from "../js/intelligentMeshRepair/repairSession.js";
import { verifyJournalSeal } from "../js/intelligentMeshRepair/operationJournal.js";
import { verifyMeshFingerprint } from "../js/intelligentMeshRepair/meshFingerprint.js";

function fixture() {
  return {
    positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
    indices: new Uint32Array([0, 1, 2]),
    vertexCount: 3, triangleCount: 1,
    vertexColors: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
    uvs: new Float32Array([0, 0, 1, 0, 0, 1]),
    normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
    triangleMaterials: new Uint32Array([4]),
    metadata: { units: "mm" }
  };
}

test("undo and redo restore candidate snapshots without changing the source", async () => {
  const session = await RepairSession.create({ sourceMesh: fixture() });
  const candidate = session.createCandidate({ strategyId: "test" });
  const edit = candidate.getMesh();
  edit.positions[0] = 0.25;
  candidate.replaceMesh(edit);

  assert.equal(session.canUndo, true);
  assert.equal(session.canRedo, false);
  assert.equal(candidate.getMesh().positions[0], 0.25);
  await session.undo();
  assert.equal(candidate.getMesh().positions[0], 0);
  assert.equal(session.canRedo, true);
  await session.redo();
  assert.equal(candidate.getMesh().positions[0], 0.25);
  assert.equal(session.getSourceMesh().positions[0], 0);
  const events = session.getJournalEntries().map(entry => entry.type);
  assert.ok(events.includes("operation.recorded"));
  assert.ok(events.includes("operation.undone"));
  assert.ok(events.includes("operation.redone"));
});

test("a new edit after undo clears the redo branch and candidates remain isolated", async () => {
  const session = await RepairSession.create({ sourceMesh: fixture() });
  const first = session.createCandidate({ strategyId: "first" });
  const second = session.createCandidate({ strategyId: "second" });
  const a = first.getMesh(); a.positions[0] = 0.1; first.replaceMesh(a);
  await session.undo();
  const b = second.getMesh(); b.positions[1] = 0.2; second.replaceMesh(b);
  assert.equal(session.canRedo, false);
  assert.equal(first.getMesh().positions[0], 0);
  assert.ok(Math.abs(second.getMesh().positions[1] - 0.2) < 1e-6);
  assert.equal(session.getSourceMesh().positions[1], 0);
});

test("session bundle restores typed arrays, source fingerprint and append-only journal", async () => {
  const session = await RepairSession.create({ sourceMesh: fixture(), sourceMetadata: { filename: "sample.stl" } });
  const candidate = session.createCandidate({ strategyId: "roundtrip" });
  const edit = candidate.getMesh(); edit.positions[0] = 0.4; candidate.replaceMesh(edit);
  await session.undo();
  await session.redo();
  const bundle = await session.exportBundle();
  await assert.rejects(() => RepairSession.restore(bundle, { maxBundleBytes: 64 }), /byte limit/);
  const restored = await RepairSession.restore(bundle);

  assert.equal(restored.id, session.id);
  assert.equal(await verifyMeshFingerprint(restored.getSourceMesh(), session.sourceFingerprint), true);
  assert.ok(restored.getSourceMesh().positions instanceof Float32Array);
  assert.ok(restored.getSourceMesh().indices instanceof Uint32Array);
  assert.ok(Math.abs(restored.getCandidate(candidate.id).getMesh().positions[0] - 0.4) < 1e-6);
  assert.equal(restored.selectedCandidateId, null);
  assert.equal(restored.getCandidate(candidate.id).status, "proposed");
  assert.equal(restored.canUndo, true);
  assert.equal(restored.canRedo, false);
  assert.equal(await verifyJournalSeal(await restored.sealJournal()), true);
});

test("restore rejects altered source data and tampered journal seals", async () => {
  const session = await RepairSession.create({ sourceMesh: fixture() });
  const candidate = session.createCandidate({ strategyId: "integrity-check" });
  const edited = candidate.getMesh(); edited.positions[0] = 0.3; candidate.replaceMesh(edited);
  const bundle = await session.exportBundle();
  const changedHistory = structuredClone(bundle);
  changedHistory.history.undo[0].afterMesh.positions.values[0] = 77;
  await assert.rejects(() => RepairSession.restore(changedHistory), /session vagy Undo\/Redo adatok integritásellenőrzése/);
  const changedCandidate = structuredClone(bundle);
  changedCandidate.candidates[0].mesh.positions.values[0] = 88;
  await assert.rejects(() => RepairSession.restore(changedCandidate), /session vagy Undo\/Redo adatok integritásellenőrzése/);
  const changedStatus = structuredClone(bundle);
  changedStatus.session.status = "closed";
  await assert.rejects(() => RepairSession.restore(changedStatus), /session vagy Undo\/Redo adatok integritásellenőrzése/);
  const changedSource = structuredClone(bundle);
  changedSource.sourceMesh.positions.values[0] = 99;
  await assert.rejects(() => RepairSession.restore(changedSource), /fingerprintje/);

  const changedJournal = structuredClone(bundle);
  changedJournal.journalSeal.entries[0].payload.sessionId = "tampered";
  await assert.rejects(() => RepairSession.restore(changedJournal), /naplójának integritásellenőrzése/);
});

test("restored verified/applied states are never trusted and closed sessions stay closed", async () => {
  const session = await RepairSession.create({ sourceMesh: fixture() });
  const candidate = session.createCandidate({ strategyId: "status-reset" });
  session.selectCandidate(candidate.id);
  session.close();
  const restored = await RepairSession.restore(await session.exportBundle());
  assert.equal(restored.status, "closed");
  assert.equal(restored.getCandidate(candidate.id).status, "proposed");
  assert.throws(() => restored.createCandidate({ strategyId: "blocked" }), /lezárt/);
});

test("restored redo stack preserves reverse chronological replay order", async () => {
  const session = await RepairSession.create({ sourceMesh: fixture() });
  const candidate = session.createCandidate({ strategyId: "redo-order" });
  const first = candidate.getMesh(); first.positions[0] = 0.1; candidate.replaceMesh(first);
  const second = candidate.getMesh(); second.positions[1] = 0.2; candidate.replaceMesh(second);
  await session.undo();
  await session.undo();
  const restored = await RepairSession.restore(await session.exportBundle());
  const restoredCandidate = restored.getCandidate(candidate.id);
  assert.equal(restored.canRedo, true);
  await restored.redo();
  assert.ok(Math.abs(restoredCandidate.getMesh().positions[0] - 0.1) < 1e-6);
  assert.equal(restoredCandidate.getMesh().positions[1], 0);
  await restored.redo();
  assert.ok(Math.abs(restoredCandidate.getMesh().positions[0] - 0.1) < 1e-6);
  assert.ok(Math.abs(restoredCandidate.getMesh().positions[1] - 0.2) < 1e-6);
});
