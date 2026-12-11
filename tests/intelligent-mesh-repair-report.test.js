import test from "node:test";
import assert from "node:assert/strict";
import { buildRepairReport } from "../js/intelligentMeshRepair/repairReport.js";

function mesh(vertexCount, triangleCount) {
  return {
    positions: new Float32Array(vertexCount * 3),
    indices: new Uint32Array(triangleCount * 3),
    vertexCount,
    triangleCount,
    bounds: { min: [0,0,0], max: [1,1,1], size: [1,1,1] }
  };
}

test("repair report records before/after counts, deltas and resolved issues", () => {
  const report = buildRepairReport({
    sourceMesh: mesh(5, 3),
    candidateMesh: mesh(4, 4),
    format: "3MF",
    changes: { removedDegenerate: 1, filledLoops: 1, filledTriangles: 3 },
    beforeChecks: [
      { name: "Nyitott élek", status: "warn", detail: "3 határél" },
      { name: "Nem-manifold élek", status: "pass", detail: "0" }
    ],
    afterChecks: [
      { name: "Nyitott élek", status: "pass", detail: "0 határél" },
      { name: "Nem-manifold élek", status: "pass", detail: "0" }
    ]
  });
  assert.equal(report.format, "3mf");
  assert.deepEqual(report.delta, { vertices: -1, triangles: 1 });
  assert.equal(report.checks.resolvedIssues[0].name, "Nyitott élek");
  assert.equal(report.outcome, "checks-passed");
});

test("skipped topology checks are never reported as fully verified", () => {
  const report = buildRepairReport({
    sourceMesh: mesh(300001, 250001),
    candidateMesh: mesh(300001, 250001),
    beforeChecks: [{ name: "Részletes topológiai vizsgálat", status: "warn", detail: "A vizsgálat kimaradt." }],
    afterChecks: [{ name: "Részletes topológiai vizsgálat", status: "warn", detail: "A vizsgálat kimaradt." }]
  });
  assert.equal(report.checks.topologyComplete, false);
  assert.equal(report.checks.skippedChecks.length, 1);
  assert.equal(report.outcome, "needs-review");
});

test("remaining blockers keep the report blocked", () => {
  const report = buildRepairReport({
    sourceMesh: mesh(4, 2),
    candidateMesh: mesh(4, 2),
    beforeChecks: [{ name: "Nem-manifold élek", status: "fail", detail: "1" }],
    afterChecks: [{ name: "Nem-manifold élek", status: "fail", detail: "1" }]
  });
  assert.equal(report.checks.remainingIssues.length, 1);
  assert.equal(report.outcome, "blocked");
});

test("invalid mesh inputs are rejected", () => {
  assert.throws(() => buildRepairReport({ sourceMesh: null, candidateMesh: mesh(1,1) }), /érvényes mesh/);
});
