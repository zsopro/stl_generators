import test from "node:test";
import assert from "node:assert/strict";
import { RepairSession } from "../js/intelligentMeshRepair/repairSession.js";
import { analyzeMeshPatterns } from "../js/intelligentMeshRepair/meshPatternAnalyzer.js";
import { matchMeshPatterns } from "../js/intelligentMeshRepair/meshPatternMatcher.js";
import { generateRepairCandidates, rankRepairCandidates } from "../js/intelligentMeshRepair/repairCandidateGenerator.js";
import { verifyRepairCandidate } from "../js/intelligentMeshRepair/repairVerifier.js";

function tetrahedron({ duplicate = false, omitFace = false } = {}) {
  const positions = new Float32Array([
    0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1
  ]);
  const faces = [
    0, 2, 1,
    0, 1, 3,
    1, 2, 3,
    2, 0, 3
  ];
  if (omitFace) faces.splice(9, 3);
  if (duplicate) faces.push(0, 2, 1);
  return {
    positions,
    indices: new Uint32Array(faces),
    vertexCount: 4,
    triangleCount: faces.length / 3
  };
}

test("candidate generator creates one independent candidate for repeated supported pattern matches", async () => {
  const source = tetrahedron({ duplicate: true });
  const originalPositions = Array.from(source.positions);
  const originalIndices = Array.from(source.indices);
  const session = await RepairSession.create({ sourceMesh: source });
  const analysis = analyzeMeshPatterns(session.getSourceMesh());
  const matches = matchMeshPatterns(analysis);
  const result = await generateRepairCandidates({ session, analysis, matches });

  assert.equal(result.schemaVersion, "imr-repair-candidate-set-v1");
  assert.equal(result.candidates.length, 1);
  const candidate = result.candidates[0];
  assert.equal(candidate.status, "proposed");
  assert.equal(candidate.strategyId, "legacy.conservative.cleanup-only.v1");
  assert.ok(candidate.getMetadata().matchedPatternIds.includes("topology.duplicate-face"));
  assert.equal(candidate.getMetadata().finalizationAllowed, false);
  assert.deepEqual(Array.from(session.getSourceMesh().positions), originalPositions);
  assert.deepEqual(Array.from(session.getSourceMesh().indices), originalIndices);
  assert.notEqual(candidate.getMesh().positions.buffer, session.getSourceMesh().positions.buffer);
});

test("candidate generator keeps distinct cleanup-only and planar-cap alternatives", async () => {
  const session = await RepairSession.create({
    sourceMesh: tetrahedron({ duplicate: true, omitFace: true })
  });
  const result = await generateRepairCandidates({ session });
  assert.equal(result.candidates.length, 2);
  assert.deepEqual(
    result.candidates.map(item => item.strategyId).sort(),
    ["legacy.conservative.cleanup-only.v1", "legacy.conservative.planar-cap.v1"]
  );
  assert.equal(result.candidates[0].strategyId, "legacy.conservative.planar-cap.v1");
  assert.ok(result.candidates[0].getDiagnostics().afterChecks.some(
    item => item.name === "Nyitott élek" && item.status === "pass"
  ));
  assert.ok(result.candidates[1].getDiagnostics().afterChecks.some(
    item => item.name === "Nyitott élek" && item.status === "warn"
  ));
});

test("candidate ranking is deterministic and does not change candidate lifecycle", async () => {
  const session = await RepairSession.create({ sourceMesh: tetrahedron({ duplicate: true }) });
  const result = await generateRepairCandidates({ session });
  const first = rankRepairCandidates(result.candidates);
  const second = rankRepairCandidates(result.candidates);
  assert.deepEqual(first.map(item => item.id), second.map(item => item.id));
  assert.equal(first[0].status, "proposed");
});

test("unsupported pattern strategies are reported without fabricating no-op candidates", async () => {
  const session = await RepairSession.create({ sourceMesh: tetrahedron() });
  const result = await generateRepairCandidates({
    session,
    matches: {
      schemaVersion: "imr-pattern-match-set-v1",
      matches: [{
        patternId: "manual-review-only",
        regionId: "region-1",
        suggestedStrategyIds: ["boundary.manual_guidance"]
      }]
    }
  });
  assert.equal(result.candidates.length, 0);
  assert.deepEqual(result.unsupportedStrategyIds, ["boundary.manual_guidance"]);
  assert.equal(session.getCandidates().length, 0);
});

test("independent verifier promotes a selected, watertight repaired candidate to verified", async () => {
  const session = await RepairSession.create({ sourceMesh: tetrahedron({ duplicate: true }) });
  const generated = await generateRepairCandidates({ session });
  const candidate = generated.candidates[0];
  session.selectCandidate(candidate.id);

  const result = await verifyRepairCandidate({ session, candidateId: candidate.id });
  assert.equal(result.status, "pass");
  assert.equal(result.verifierId, "imr.independent-mesh-verifier.v1");
  assert.equal(candidate.status, "verified");
  assert.ok(result.checks.every(item => item.status === "pass"));
  assert.equal(session.getSourceMesh().triangleCount, 5);
});

test("only a selected, verified candidate can be applied to an independent working mesh", async () => {
  const source = tetrahedron({ duplicate: true });
  const session = await RepairSession.create({ sourceMesh: source });
  const generated = await generateRepairCandidates({ session });
  const candidate = generated.candidates[0];
  await assert.rejects(() => session.applyCandidate(candidate.id), /aktuálisan kiválasztott/);
  session.selectCandidate(candidate.id);
  const verification = await verifyRepairCandidate({ session, candidateId: candidate.id });
  assert.equal(verification.status, "pass");
  const applied = await session.applyCandidate(candidate.id);
  assert.equal(candidate.status, "applied");
  assert.notEqual(applied.positions.buffer, session.getSourceMesh().positions.buffer);
  assert.equal(session.getSourceMesh().triangleCount, source.triangleCount);
  await assert.rejects(() => session.applyCandidate(candidate.id), /sikeresen, függetlenül visszaellenőrzött/);
});

test("independent verifier rejects an open mesh and never marks it verified", async () => {
  const session = await RepairSession.create({ sourceMesh: tetrahedron() });
  const candidate = session.createCandidate({ strategyId: "test.open-mesh", mesh: tetrahedron({ omitFace: true }) });
  session.selectCandidate(candidate.id);

  const result = await verifyRepairCandidate({ session, candidateId: candidate.id });
  assert.equal(result.status, "fail");
  assert.ok(result.checks.some(item => item.id === "topology.closed" && item.status === "fail"));
  assert.equal(candidate.status, "failed");
  const exposed = candidate.getMesh();
  exposed.positions[0] = 999; // Getter returns an isolated copy.
  assert.notEqual(candidate.getMesh().positions[0], 999);
  assert.equal(session.getSourceMesh().triangleCount, 4);
});

test("verifier requires the currently selected candidate", async () => {
  const session = await RepairSession.create({ sourceMesh: tetrahedron() });
  const candidate = session.createCandidate({ strategyId: "not-selected" });
  await assert.rejects(() => verifyRepairCandidate({ session, candidateId: candidate.id }), /currently selected/);
  assert.equal(candidate.status, "proposed");
});
