import test from "node:test";
import assert from "node:assert/strict";
import { createAssessmentResult } from "../quality_assessment_engine/core/assessmentResult.js";
import { createAssessmentContext } from "../quality_assessment_engine/core/assessmentContext.js";
import { runAssessment } from "../quality_assessment_engine/core/assessmentOrchestrator.js";
import { validateAssessmentRequest, validateAssessmentResult } from "../quality_assessment_engine/api/assessmentContracts.js";

const passing = () => createAssessmentResult({
  domain: "test.geometry", profileId: "test.profile", status: "pass",
  coverage: { complete: true, performed: ["fixture"] }
});

test("assessment context is versioned, immutable and validates its inputs", () => {
  const context = createAssessmentContext({ domain: "geometry", profileId: "fixture", source: { file: "a.stl" } });
  assert.equal(context.profile.version, 1);
  assert.ok(Object.isFrozen(context));
  assert.ok(Object.isFrozen(context.profile));
  assert.throws(() => createAssessmentContext({ domain: "", profileId: "x" }), /domain/);
  assert.throws(() => createAssessmentContext({ domain: "x", profileId: "x", profileVersion: 0 }), /verzió/);
});

test("request and result contracts reject incomplete structures", () => {
  assert.equal(validateAssessmentRequest({ domain: "x", profileId: "p", checks: [{ id: "fixture", run: async () => passing() }] }).valid, true);
  assert.equal(validateAssessmentRequest({ domain: "x", profileId: "p", checks: [] }).valid, false);
  assert.equal(validateAssessmentResult(passing()).valid, true);
  assert.equal(validateAssessmentResult({ status: "pass" }).valid, false);
});

test("orchestrator aggregates successful checks without inventing a score", async () => {
  const result = await runAssessment({
    domain: "geometry.mesh", profileId: "mesh.basic.v1",
    checks: [{ id: "topology", run: async () => passing() }]
  });
  assert.equal(result.status, "pass");
  assert.equal(result.metrics.completedChecks, 1);
  assert.equal(result.score, null);
  assert.equal(result.scoreStatus, "not-calculated");
  assert.equal(result.coverage.complete, true);
});

test("failed or incomplete checks cannot produce a pass", async () => {
  const failed = await runAssessment({
    domain: "geometry.mesh", profileId: "mesh.basic.v1",
    checks: [{ id: "broken", run: async () => { throw new Error("fixture failure"); } }]
  });
  assert.equal(failed.status, "incomplete");
  assert.equal(failed.coverage.complete, false);
  assert.equal(failed.metrics.failedChecks, 1);

  const partial = await runAssessment({
    domain: "geometry.mesh", profileId: "mesh.basic.v1",
    checks: [{ id: "partial", run: async () => createAssessmentResult({
      domain: "test.partial", profileId: "test.profile", status: "incomplete",
      coverage: { complete: false, skipped: ["unsupported-case"] }
    }) }]
  });
  assert.equal(partial.status, "incomplete");
  assert.equal(partial.coverage.complete, false);
});

test("blocking findings remain visible when another check is incomplete", async () => {
  const result = await runAssessment({
    domain: "geometry.mesh", profileId: "mesh.basic.v1",
    checks: [
      { id: "blocker", run: async () => createAssessmentResult({
        domain: "test.blocked", profileId: "test.profile", status: "blocked",
        findings: [{ id: "critical", severity: "critical", message: "Blocking fixture" }],
        coverage: { complete: true, performed: ["fixture"] }
      }) },
      { id: "unavailable", run: async () => { throw new Error("not available"); } }
    ]
  });
  assert.equal(result.status, "blocked");
  assert.equal(result.coverage.complete, false);
  assert.ok(result.findings.some(item => item.severity === "critical"));
});

test("orchestrator resolves exact versions from the profile registry", async () => {
  const { createAssessmentProfileRegistry } = await import("../quality_assessment_engine/core/assessmentProfileRegistry.js");
  const registry = createAssessmentProfileRegistry();
  registry.register({
    id: "mesh.basic", version: 3, domain: "geometry.mesh", label: "Basic mesh",
    supportedChecks: ["topology"]
  });
  const result = await runAssessment({
    domain: "geometry.mesh", profileId: "mesh.basic",
    checks: [{ id: "topology", run: async () => passing() }]
  }, { profileRegistry: registry });
  assert.equal(result.profile.version, 3);
  await assert.rejects(runAssessment({
    domain: "image.raster", profileId: "mesh.basic",
    checks: [{ id: "topology", run: async () => passing() }]
  }, { profileRegistry: registry }), /domainje/);
});

test("orchestrator normalizes findings and fails closed on malformed finding data", async () => {
  const normalized = await runAssessment({
    domain: "geometry.mesh", profileId: "mesh.basic.v1",
    checks: [{ id: "legacy-finding", run: async () => createAssessmentResult({
      domain: "test.geometry", profileId: "test.profile", status: "warning",
      findings: [{ id: "legacy", message: "Severity and count were not supplied." }],
      coverage: { complete: true, performed: ["fixture"] }
    }) }]
  });
  assert.equal(normalized.findings[0].severity, "unknown");
  assert.equal(normalized.findings[0].count, null);
  assert.equal(normalized.findings[0].category, "quality");

  const rejected = await runAssessment({
    domain: "geometry.mesh", profileId: "mesh.basic.v1",
    checks: [{ id: "malformed-finding", run: async () => createAssessmentResult({
      domain: "test.geometry", profileId: "test.profile", status: "pass",
      findings: [{ message: "Missing finding ID." }],
      coverage: { complete: true, performed: ["fixture"] }
    }) }]
  });
  assert.equal(rejected.status, "incomplete");
  assert.equal(rejected.coverage.complete, false);
  assert.equal(rejected.metrics.failedChecks, 1);
});

test("orchestrator downgrades a nominal pass with incomplete coverage", async () => {
  const result = await runAssessment({
    domain: "geometry.mesh", profileId: "mesh.basic.v1",
    checks: [{ id: "partial", run: async () => createAssessmentResult({
      domain: "geometry.mesh.partial", profileId: "mesh.partial.v1", status: "pass",
      coverage: { complete: false, performed: ["basic"], unsupported: ["advanced"] }
    }) }]
  });
  assert.equal(result.status, "incomplete");
  assert.equal(result.coverage.complete, false);
});
