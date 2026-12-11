import test from "node:test";
import assert from "node:assert/strict";
import { fingerprintMesh, verifyMeshFingerprint } from "../js/intelligentMeshRepair/meshFingerprint.js";
import { OperationJournal, verifyJournalSeal } from "../js/intelligentMeshRepair/operationJournal.js";
import { RepairSession } from "../js/intelligentMeshRepair/repairSession.js";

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
    metadata: { source: "fixture", unit: "mm" }
  };
}

test("mesh fingerprint is stable across plain-object key order", async () => {
  const first = { positions: new Float32Array([0, 1, 2]), metadata: { z: 1, a: "x" } };
  const second = { metadata: { a: "x", z: 1 }, positions: new Float32Array([0, 1, 2]) };
  assert.deepEqual(await fingerprintMesh(first), await fingerprintMesh(second));
});

test("mesh fingerprint changes when geometry, topology, attributes or metadata changes", async () => {
  const source = fixture();
  const baseline = await fingerprintMesh(source);
  const variants = [];

  const geometry = fixture();
  geometry.positions[0] = 0.25;
  variants.push(geometry);

  const topology = fixture();
  topology.indices[0] = 1;
  variants.push(topology);

  const color = fixture();
  color.vertexColors[0] = 0.5;
  variants.push(color);

  const material = fixture();
  material.triangleMaterials[0] = 8;
  variants.push(material);

  const metadata = fixture();
  metadata.metadata.unit = "inch";
  variants.push(metadata);

  for (const changed of variants) {
    assert.equal(await verifyMeshFingerprint(changed, baseline), false);
  }
  assert.equal(await verifyMeshFingerprint(source, baseline), true);
});

test("fingerprint rejects unsupported and oversized inputs", async () => {
  await assert.rejects(() => fingerprintMesh({ metadata: new Date() }), /plain objects/);
  await assert.rejects(() => fingerprintMesh(fixture(), { maxBytes: 8 }), /byte limit/);
});

test("repair session factory stores the fingerprint of its protected source snapshot", async () => {
  const source = fixture();
  const session = await RepairSession.create({ sourceMesh: source });
  const fingerprint = session.sourceFingerprint;
  source.positions[0] = 99;
  assert.ok(fingerprint.digest);
  assert.equal(fingerprint.algorithm, "SHA-256");
  assert.equal(await verifyMeshFingerprint(session.getSourceMesh(), fingerprint), true);
  assert.equal(await verifyMeshFingerprint(source, fingerprint), false);
  const exposed = session.sourceFingerprint;
  exposed.digest = "0".repeat(64);
  assert.equal(session.sourceFingerprint.digest, fingerprint.digest);
});

test("operation journal is append-only, returns defensive copies and seals with a verifiable hash chain", async () => {
  const journal = new OperationJournal();
  const payload = { candidate: "candidate-1", details: { score: 0.8 } };
  const returned = journal.append("candidate.created", payload);
  payload.details.score = 0;
  returned.payload.details.score = 0.1;

  journal.append("candidate.selected", { candidate: "candidate-1" });
  const seal = await journal.seal();
  assert.equal(seal.entryCount, 2);
  assert.equal(await verifyJournalSeal(seal), true);
  assert.equal(seal.entries[0].payload.details.score, 0.8);

  journal.append("candidate.status.changed", { from: "selected", to: "verified" });
  assert.equal(journal.length, 3);
  assert.equal(await verifyJournalSeal(seal), true);
  assert.equal(journal.getEntries()[0].payload.details.score, 0.8);
});

test("journal seal detects altered entries, ordering and hash-chain links", async () => {
  const journal = new OperationJournal();
  journal.append("session.created", { id: "s1" });
  journal.append("candidate.created", { id: "c1" });
  const seal = await journal.seal();

  const changedPayload = structuredClone(seal);
  changedPayload.entries[0].payload.id = "tampered";
  assert.equal(await verifyJournalSeal(changedPayload), false);

  const changedOrder = structuredClone(seal);
  changedOrder.entries.reverse();
  assert.equal(await verifyJournalSeal(changedOrder), false);

  const changedLink = structuredClone(seal);
  changedLink.entries[1].previousHash = "f".repeat(64);
  assert.equal(await verifyJournalSeal(changedLink), false);
});

test("repair session journal records source identity, candidate edits, selection and closure", async () => {
  const session = await RepairSession.create({ sourceMesh: fixture() });
  const candidate = session.createCandidate({ strategyId: "test-strategy" });
  const edited = candidate.getMesh();
  edited.positions[0] = 0.125;
  candidate.replaceMesh(edited);
  session.selectCandidate(candidate.id);
  session.close();

  const entries = session.getJournalEntries();
  const types = entries.map(entry => entry.type);
  assert.ok(types.includes("session.created"));
  assert.ok(types.includes("session.source.fingerprinted"));
  assert.ok(types.includes("candidate.created"));
  assert.ok(types.includes("candidate.mesh.replaced"));
  assert.ok(types.includes("candidate.status.changed"));
  assert.ok(types.includes("candidate.selected"));
  assert.ok(types.includes("session.closed"));

  const seal = await session.sealJournal();
  assert.equal(await verifyJournalSeal(seal), true);
  assert.equal(seal.entryCount, entries.length);
  assert.equal(seal.entries[1].payload.fingerprint.digest, session.sourceFingerprint.digest);
});


test("verified candidate mesh cannot be changed after successful verification", async () => {
  const { APPLY_AUTHORITY, VERIFIER_AUTHORITY } = await import("../js/intelligentMeshRepair/repairLifecycleAuthority.js");
  const session = new RepairSession({ sourceMesh: fixture() });
  const candidate = session.createCandidate({ strategyId: "verified-lock" });
  session.selectCandidate(candidate.id);
  candidate.markVerified({ status: "pass", verifierId: "verifier-test" }, VERIFIER_AUTHORITY);
  assert.throws(() => candidate.replaceMesh(fixture()), /lezárt/);
  candidate.markApplied(APPLY_AUTHORITY);
  assert.equal(candidate.status, "applied");
});

test("session preview and rejection reasons are captured in the journal", async () => {
  const session = new RepairSession({ sourceMesh: fixture() });
  const candidate = session.createCandidate({ strategyId: "preview-reject" });
  session.previewCandidate(candidate.id);
  candidate.reject("A geometriai feltételek nem teljesülnek.");
  const entries = session.getJournalEntries();
  assert.ok(entries.some(entry => entry.type === "candidate.previewed"));
  assert.ok(entries.some(entry => entry.type === "candidate.rejected" &&
    entry.payload.reason === "A geometriai feltételek nem teljesülnek."));
});
