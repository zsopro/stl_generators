/**
 * Builds an auditable, non-authoritative before/after report for a repair run.
 * A report is not a verifier result: skipped checks remain explicitly unknown.
 */
const ISSUE_STATUSES = new Set(["warn", "fail"]);

function snapshotMesh(mesh) {
  if (!mesh || !mesh.positions || !mesh.indices) {
    throw new TypeError("A javítási jelentéshez érvényes mesh szükséges.");
  }
  return Object.freeze({
    vertexCount: Number(mesh.vertexCount),
    triangleCount: Number(mesh.triangleCount),
    positionValueCount: mesh.positions.length,
    indexValueCount: mesh.indices.length,
    bounds: mesh.bounds ? {
      min: Array.from(mesh.bounds.min ?? []),
      max: Array.from(mesh.bounds.max ?? []),
      size: Array.from(mesh.bounds.size ?? [])
    } : null
  });
}

function summarizeChecks(checks = []) {
  const summary = { pass: 0, warn: 0, fail: 0, data: 0, unknown: 0 };
  for (const check of checks) {
    if (Object.hasOwn(summary, check.status)) summary[check.status]++;
    else summary.unknown++;
  }
  return summary;
}

function checkMap(checks = []) {
  return new Map(checks.map(check => [check.name, check]));
}

export function buildRepairReport({
  sourceMesh,
  candidateMesh,
  changes = {},
  beforeChecks = [],
  afterChecks = [],
  format = null
} = {}) {
  const before = snapshotMesh(sourceMesh);
  const after = snapshotMesh(candidateMesh);
  const beforeMap = checkMap(beforeChecks);
  const afterMap = checkMap(afterChecks);
  const names = new Set([...beforeMap.keys(), ...afterMap.keys()]);
  const resolvedIssues = [];
  const remainingIssues = [];
  const newIssues = [];

  for (const name of names) {
    const prior = beforeMap.get(name);
    const current = afterMap.get(name);
    if (!current) continue;
    if (ISSUE_STATUSES.has(prior?.status) && current.status === "pass") {
      resolvedIssues.push({ name, before: prior.status, after: current.status });
    } else if (ISSUE_STATUSES.has(current.status)) {
      const item = { name, status: current.status, detail: current.detail ?? "" };
      remainingIssues.push(item);
      if (!prior || prior.status === "pass" || prior.status === "data") newIssues.push(item);
    }
  }

  const topologyCheck = afterMap.get("Részletes topológiai vizsgálat");
  const topologyComplete = topologyCheck ? topologyCheck.status !== "warn" : afterChecks.some(
    check => check.name === "Nyitott élek" || check.name === "Nem-manifold élek"
  );
  const skippedChecks = afterChecks
    .filter(check => check.status === "warn" && /kimaradt|kihagy|nem vizsgál/i.test(check.detail ?? ""))
    .map(check => ({ name: check.name, detail: check.detail }));

  return {
    schemaVersion: 1,
    reportType: "mesh-repair-run",
    format: format == null ? null : String(format).toLowerCase(),
    generatedAt: new Date().toISOString(),
    before,
    after,
    delta: {
      vertices: after.vertexCount - before.vertexCount,
      triangles: after.triangleCount - before.triangleCount
    },
    changes: { ...changes },
    checks: {
      before: summarizeChecks(beforeChecks),
      after: summarizeChecks(afterChecks),
      resolvedIssues,
      remainingIssues,
      newIssues,
      skippedChecks,
      topologyComplete
    },
    outcome: remainingIssues.some(issue => issue.status === "fail")
      ? "blocked"
      : remainingIssues.length || !topologyComplete
        ? "needs-review"
        : "checks-passed"
  };
}
