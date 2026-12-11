import { APPLY_AUTHORITY, SESSION_AUTHORITY, VERIFIER_AUTHORITY } from "../js/intelligentMeshRepair/repairLifecycleAuthority.js";
import test from "node:test";
import assert from "node:assert/strict";
import { cloneMeshData } from "../js/intelligentMeshRepair/meshClone.js";
import { RepairSession } from "../js/intelligentMeshRepair/repairSession.js";
import { RepairCandidate, REPAIR_CANDIDATE_STATUS } from "../js/intelligentMeshRepair/repairCandidate.js";

function fixture() {
  return {
    positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
    indices: new Uint32Array([0, 1, 2]),
    vertexCount: 3,
    triangleCount: 1,
    vertexColors: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
    uvs: new Float32Array([0, 0, 1, 0, 0, 1]),
    normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
    triangleMaterials: new Uint32Array([7]),
    bounds: { min: [0, 0, 0], max: [1, 1, 0] },
    materials: [{ name: "test", color: "#ffffff" }]
  };
}

test("mesh clone deeply separates typed arrays, nested metadata and ArrayBuffer views", () => {
  const buffer = new ArrayBuffer(16);
  const first = new Uint8Array(buffer, 0, 8);
  const second = new DataView(buffer, 4, 8);
  const source = { first, second, nested: { values: [1, { enabled: true }] } };
  const copy = cloneMeshData(source);

  assert.notEqual(copy.first.buffer, buffer);
  assert.equal(copy.first.buffer, copy.second.buffer);
  copy.first[0] = 99;
  copy.nested.values[1].enabled = false;
  assert.equal(first[0], 0);
  assert.equal(source.nested.values[1].enabled, true);
});

test("mesh clone rejects host objects and class instances instead of retaining unsafe references", () => {
  class Metadata {}
  assert.throws(() => cloneMeshData({ metadata: new Metadata() }), /plain objects/);
  assert.throws(() => cloneMeshData({ metadata: new Date() }), /plain objects/);
});

test("session source snapshot cannot be mutated through constructor input or getter", () => {
  const source = fixture();
  const session = new RepairSession({ sourceMesh: source, sourceMetadata: { file: { name: "part.stl" } } });
  source.positions[0] = 123;
  const exposed = session.getSourceMesh();
  exposed.positions[1] = 456;
  exposed.bounds.min[0] = 789;

  const stored = session.getSourceMesh();
  assert.equal(stored.positions[0], 0);
  assert.equal(stored.positions[1], 0);
  assert.equal(stored.bounds.min[0], 0);
});

test("two candidates have independent meshes and neither can mutate the source or sibling", () => {
  const session = new RepairSession({ sourceMesh: fixture() });
  const first = session.createCandidate({ strategyId: "strategy-a" });
  const second = session.createCandidate({ strategyId: "strategy-b" });

  const firstMesh = first.getMesh();
  firstMesh.positions[0] = 11;
  first.replaceMesh(firstMesh);
  const secondMesh = second.getMesh();
  secondMesh.positions[1] = 22;
  second.replaceMesh(secondMesh);

  assert.equal(first.getMesh().positions[0], 11);
  assert.equal(second.getMesh().positions[0], 0);
  assert.equal(second.getMesh().positions[1], 22);
  assert.equal(session.getSourceMesh().positions[0], 0);
  assert.equal(session.getSourceMesh().positions[1], 0);
});

test("candidate preserves mesh attributes and material assignments exactly", () => {
  const source = fixture();
  const session = new RepairSession({ sourceMesh: source });
  const candidate = session.createCandidate({ strategyId: "copy-check" });
  const mesh = candidate.getMesh();

  for (const key of ["positions", "indices", "vertexColors", "uvs", "normals", "triangleMaterials"]) {
    assert.deepEqual(Array.from(mesh[key]), Array.from(source[key]), key);
    assert.notEqual(mesh[key].buffer, source[key].buffer, key);
  }
  assert.deepEqual(mesh.materials, source.materials);
  assert.deepEqual(mesh.bounds, source.bounds);
});

test("session rejects structurally inconsistent source meshes", () => {
  const invalid = fixture();
  invalid.triangleCount = 2;
  assert.throws(() => new RepairSession({ sourceMesh: invalid }), /számlálói/);
  const badIndex = fixture();
  badIndex.indices[2] = 99;
  assert.throws(() => new RepairSession({ sourceMesh: badIndex }), /Érvénytelen csúcsindex/);
});

test("candidate lifecycle requires selection and a passing identified verifier before application", () => {
  const session = new RepairSession({ sourceMesh: fixture() });
  const candidate = session.createCandidate({ strategyId: "test" });
  session.selectCandidate(candidate.id);

  assert.throws(() => candidate.markApplied(), /kizárólag/);
  assert.throws(() => candidate.markApplied(APPLY_AUTHORITY), /visszaellenőrzött/);
  assert.throws(() => candidate.markVerified({ status: "pass", verifierId: "" }), /kizárólag a belső verifier/);
  assert.throws(() => candidate.markVerified({ status: "pass", verifierId: "" }, VERIFIER_AUTHORITY), /azonosított/);
  assert.equal(candidate.status, REPAIR_CANDIDATE_STATUS.FAILED);
  assert.throws(() => candidate.markSelected(), /kizárólag a munkamenet/);
  assert.throws(() => candidate.markSelected(SESSION_AUTHORITY), /állapotváltás/);

  const valid = session.createCandidate({ strategyId: "valid" });
  session.selectCandidate(valid.id);
  assert.throws(() => valid.markVerified({ status: "pass", verifierId: "mesh-verifier-v1" }), /kizárólag a belső verifier/);
  valid.markVerified({ status: "pass", verifierId: "mesh-verifier-v1", checks: { topology: "pass" } }, VERIFIER_AUTHORITY);
  valid.markApplied(APPLY_AUTHORITY);
  assert.equal(valid.status, REPAIR_CANDIDATE_STATUS.APPLIED);
  assert.equal(valid.getVerification().verifierId, "mesh-verifier-v1");
  assert.throws(() => valid.replaceMesh(fixture()), /lezárt/);
});

test("session selection is exclusive and closing prevents new candidates", () => {
  const session = new RepairSession({ sourceMesh: fixture() });
  const first = session.createCandidate({ strategyId: "first" });
  const second = session.createCandidate({ strategyId: "second" });
  session.selectCandidate(first.id);
  session.selectCandidate(second.id);

  assert.equal(first.status, "previewed");
  assert.equal(second.status, "selected");
  assert.equal(session.selectedCandidateId, second.id);
  session.close();
  assert.throws(() => session.createCandidate({ strategyId: "late" }), /lezárt/);
});


test("session and candidate identity/status cannot be overwritten by consumers", () => {
  const session = new RepairSession({ sourceMesh: fixture() });
  const candidate = session.createCandidate({ strategyId: "immutable-state" });
  assert.throws(() => { session.status = "closed"; }, TypeError);
  assert.throws(() => { session.id = "forged-session"; }, TypeError);
  assert.throws(() => { candidate.status = "applied"; }, TypeError);
  assert.throws(() => { candidate.sourceId = "other-session"; }, TypeError);
  assert.equal(session.status, "open");
  assert.equal(candidate.status, "proposed");
});
