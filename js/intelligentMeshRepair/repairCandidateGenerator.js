import { repairMeshConservatively } from "../meshRepair.js";
import { fingerprintMesh } from "./meshFingerprint.js";
import { analyzeMeshPatterns } from "./meshPatternAnalyzer.js";
import { matchMeshPatterns } from "./meshPatternMatcher.js";
import { RepairSession } from "./repairSession.js";

const GENERATOR_SCHEMA = "imr-repair-candidate-set-v1";
const SUPPORTED_STRATEGIES = new Set([
  "boundary.planar_cap",
  "geometry.remove_degenerate_face",
  "topology.remove_duplicate_face"
]);
const RISK_ORDER = Object.freeze({ low: 0, medium: 1, high: 2, unknown: 3 });

function checkCounts(checks = []) {
  const counts = { pass: 0, warn: 0, fail: 0, data: 0, unknown: 0 };
  for (const item of checks) {
    if (Object.hasOwn(counts, item.status)) counts[item.status]++;
    else counts.unknown++;
  }
  return counts;
}

function inspectCandidateMesh(mesh) {
  const analysis = analyzeMeshPatterns(mesh);
  const stats = analysis.statistics;
  const checks = [
    { name: "Csúcsok száma", status: "data", detail: String(mesh.vertexCount) },
    { name: "Háromszögek száma", status: "data", detail: String(mesh.triangleCount) },
    { name: "Nyitott élek", status: stats.boundaryEdgeCount ? "warn" : "pass", detail: String(stats.boundaryEdgeCount) },
    { name: "Nem-manifold élek", status: stats.nonManifoldEdgeCount ? "fail" : "pass", detail: String(stats.nonManifoldEdgeCount) },
    { name: "Élirányok konzisztenciája", status: stats.windingConflictCount ? "warn" : "pass", detail: String(stats.windingConflictCount) },
    { name: "Degenerált háromszögek", status: stats.degenerateFaceCount ? "warn" : "pass", detail: String(stats.degenerateFaceCount) },
    { name: "Duplikált háromszögek", status: stats.duplicateFaceCount ? "warn" : "pass", detail: String(stats.duplicateFaceCount) },
    { name: "Fel nem használt csúcsok", status: stats.unusedVertexCount ? "warn" : "pass", detail: String(stats.unusedVertexCount) }
  ];
  return { checks, analysis };
}

function compareAttribute(source, candidate, key) {
  const before = source[key], after = candidate[key];
  if (before == null && after == null) return { present: false, preserved: true, finite: true };
  if (before == null || after == null) return { present: true, preserved: false, finite: false };
  const expectedStride = key === "uvs" ? 2 : key === "normals" ? 3 :
    key === "vertexColors" ? null : 1;
  const finite = Array.from(after).every(Number.isFinite);
  const lengthValid = key === "triangleMaterials"
    ? after.length === candidate.triangleCount
    : key === "vertexColors"
      ? after.length === candidate.vertexCount * 3 || after.length === candidate.vertexCount * 4
      : after.length === candidate.vertexCount * expectedStride;
  return {
    present: true,
    preserved: lengthValid && finite,
    finite,
    sourceLength: before.length,
    candidateLength: after.length
  };
}

function candidateMetrics(source, candidate, beforeChecks, afterChecks, attributeReport, changes) {
  const before = checkCounts(beforeChecks), after = checkCounts(afterChecks);
  const resolvedWarnings = Math.max(0, before.warn - after.warn);
  const introducedFailures = Math.max(0, after.fail - before.fail);
  const introducedWarnings = Math.max(0, after.warn - before.warn);
  const attributeLosses = Object.values(attributeReport).filter(item => item.present && !item.preserved).length;
  const risk = attributeLosses ? "high" :
    introducedFailures ? "high" :
      introducedWarnings ? "medium" :
        changes.filledLoops ? "medium" : "low";
  const remainingIssues = after.fail * 100 + after.warn * 10 + after.unknown;
  const score = Math.max(0, 1000
    - after.fail * 300
    - after.warn * 35
    - after.unknown * 5
    - introducedFailures * 100
    - introducedWarnings * 25
    - attributeLosses * 120
    + resolvedWarnings * 20);
  return {
    score,
    risk,
    beforeChecks: before,
    afterChecks: after,
    resolvedWarnings,
    introducedFailures,
    introducedWarnings,
    remainingIssues,
    attributeLosses,
    geometricDelta: {
      vertices: candidate.vertexCount - source.vertexCount,
      triangles: candidate.triangleCount - source.triangleCount
    }
  };
}

/**
 * Produces independent, non-finalized repair candidates from deterministic
 * pattern matches. Only strategies backed by a real adapter are executed.
 * Unsupported matches remain explicit suggestions and never become fake
 * no-op candidates.
 */
export async function generateRepairCandidates({
  session,
  analysis = null,
  matches = null,
  maxCandidates = 8
} = {}) {
  if (!(session instanceof RepairSession)) throw new TypeError("An active RepairSession is required.");
  if (session.status !== "open") throw new Error("Candidate generation requires an open repair session.");
  if (!Number.isInteger(maxCandidates) || maxCandidates < 1 || maxCandidates > 32) {
    throw new RangeError("maxCandidates must be an integer between 1 and 32.");
  }

  const sourceMesh = session.getSourceMesh();
  const sourceFingerprint = session.sourceFingerprint ?? await fingerprintMesh(sourceMesh);
  const patternAnalysis = analysis ?? analyzeMeshPatterns(sourceMesh);
  const patternMatches = matches ?? matchMeshPatterns(patternAnalysis);
  if (!patternMatches || patternMatches.schemaVersion !== "imr-pattern-match-set-v1" ||
      !Array.isArray(patternMatches.matches)) {
    throw new TypeError("A compatible deterministic pattern-match result is required.");
  }

  const supportedMatches = patternMatches.matches.filter(match =>
    Array.isArray(match.suggestedStrategyIds) &&
    match.suggestedStrategyIds.some(id => SUPPORTED_STRATEGIES.has(id))
  );
  const suggestedStrategyIds = [...new Set(patternMatches.matches.flatMap(item => item.suggestedStrategyIds ?? []))];
  const unsupportedStrategyIds = suggestedStrategyIds.filter(id => !SUPPORTED_STRATEGIES.has(id));
  if (!supportedMatches.length) {
    return {
      schemaVersion: GENERATOR_SCHEMA,
      deterministic: true,
      sourceFingerprint,
      candidates: [],
      unsupportedStrategyIds,
      skipped: [{ reason: "no-implemented-strategy", detail: "A felismert mintákhoz még nincs biztonságosan bekötött javítóalgoritmus." }]
    };
  }

  // Generate only materially distinct, real variants. The same legacy
  // adapter can preserve a defect for review or attempt a bounded planar cap.
  const variants = [
    {
      strategyId: "legacy.conservative.cleanup-only.v1",
      options: { capPlanarBoundaries: false }
    },
    {
      strategyId: "legacy.conservative.planar-cap.v1",
      options: { capPlanarBoundaries: true }
    }
  ];
  const beforeChecks = inspectCandidateMesh(sourceMesh).checks;
  const seenFingerprints = new Set([sourceFingerprint.digest]);
  const candidates = [];
  const skipped = [];

  for (const variant of variants) {
    const repaired = repairMeshConservatively(sourceMesh, variant.options);
    const candidateFingerprint = await fingerprintMesh(repaired.mesh);
    if (!repaired.changed || seenFingerprints.has(candidateFingerprint.digest)) {
      skipped.push({
        reason: !repaired.changed ? "no-geometric-change" : "duplicate-variant",
        strategyId: variant.strategyId
      });
      continue;
    }
    seenFingerprints.add(candidateFingerprint.digest);

    const afterChecks = inspectCandidateMesh(repaired.mesh).checks;
    const attributeReport = Object.fromEntries(
      ["vertexColors", "uvs", "normals", "triangleMaterials"].map(key =>
        [key, compareAttribute(sourceMesh, repaired.mesh, key)]
      )
    );
    const metrics = candidateMetrics(sourceMesh, repaired.mesh, beforeChecks, afterChecks, attributeReport, repaired.changes);
    const matchedPatternIds = [...new Set(supportedMatches.map(item => item.patternId))].sort();
    const matchedRegionIds = [...new Set(supportedMatches.map(item => item.regionId))].sort();

    candidates.push(session.createCandidate({
      strategyId: variant.strategyId,
      mesh: repaired.mesh,
      metadata: {
        generatorSchema: GENERATOR_SCHEMA,
        adapterId: "legacy.mesh-repair.conservative.v1",
        adapterOptions: variant.options,
        sourceFingerprint,
        candidateFingerprint,
        matchedPatternIds,
        matchedRegionIds,
        suggestedStrategyIds,
        unsupportedStrategyIds,
        risk: metrics.risk,
        changes: repaired.changes,
        attributes: attributeReport,
        ranking: metrics,
        finalizationAllowed: false
      },
      diagnostics: { beforeChecks, afterChecks, preliminary: true, authoritative: false }
    }));
  }

  return {
    schemaVersion: GENERATOR_SCHEMA,
    deterministic: true,
    sourceFingerprint,
    candidates: rankRepairCandidates(candidates).slice(0, maxCandidates),
    unsupportedStrategyIds,
    skipped
  };
}

/**
 * Stable lexicographic ranking. This score is a triage aid, not a probability
 * of success and never changes candidate lifecycle state.
 */
export function rankRepairCandidates(candidates = []) {
  if (!Array.isArray(candidates)) throw new TypeError("Candidates must be an array.");
  return candidates.slice().sort((left, right) => {
    const a = left.getMetadata().ranking ?? {};
    const b = right.getMetadata().ranking ?? {};
    return (a.remainingIssues ?? Infinity) - (b.remainingIssues ?? Infinity) ||
      (a.attributeLosses ?? Infinity) - (b.attributeLosses ?? Infinity) ||
      (RISK_ORDER[left.getMetadata().risk] ?? 9) - (RISK_ORDER[right.getMetadata().risk] ?? 9) ||
      (b.score ?? -Infinity) - (a.score ?? -Infinity) ||
      left.id.localeCompare(right.id);
  });
}

export const REPAIR_CANDIDATE_GENERATOR_SCHEMA = GENERATOR_SCHEMA;
