import { fingerprintMesh } from "./meshFingerprint.js";
import { analyzeMeshPatterns } from "./meshPatternAnalyzer.js";
import { RepairSession } from "./repairSession.js";
import { VERIFIER_AUTHORITY } from "./repairLifecycleAuthority.js";

export const REPAIR_VERIFIER_ID = "imr.independent-mesh-verifier.v1";

function addCheck(checks, id, status, detail, evidence = null) {
  checks.push({ id, status, detail, evidence });
}

function validateMeshArrays(mesh, checks) {
  const validPositions = mesh && (ArrayBuffer.isView(mesh.positions) || Array.isArray(mesh.positions));
  const validIndices = mesh && (ArrayBuffer.isView(mesh.indices) || Array.isArray(mesh.indices));
  if (!validPositions || !validIndices) {
    addCheck(checks, "mesh.arrays.present", "fail", "A positions vagy indices tömb hiányzik.");
    return false;
  }
  const countsValid = mesh.positions.length > 0 && mesh.positions.length % 3 === 0 &&
    mesh.indices.length > 0 && mesh.indices.length % 3 === 0 &&
    mesh.vertexCount === mesh.positions.length / 3 &&
    mesh.triangleCount === mesh.indices.length / 3;
  addCheck(checks, "mesh.counts.consistent", countsValid ? "pass" : "fail",
    countsValid ? "A csúcs- és háromszögszám egyezik az adattömbökkel." : "A csúcs- vagy háromszögszám nem egyezik az adattömbökkel.");
  if (!countsValid) return false;

  let nonFinite = 0, invalidIndices = 0;
  for (const value of mesh.positions) if (!Number.isFinite(value)) nonFinite++;
  for (const value of mesh.indices) {
    if (!Number.isInteger(value) || value < 0 || value >= mesh.vertexCount) invalidIndices++;
  }
  addCheck(checks, "mesh.coordinates.finite", nonFinite === 0 ? "pass" : "fail",
    nonFinite === 0 ? "Minden koordináta véges." : nonFinite + " nem véges koordináta.", { nonFinite });
  addCheck(checks, "mesh.indices.valid", invalidIndices === 0 ? "pass" : "fail",
    invalidIndices === 0 ? "Minden index érvényes." : invalidIndices + " érvénytelen index.", { invalidIndices });
  return nonFinite === 0 && invalidIndices === 0;
}

function validateAttributes(mesh, checks) {
  const count = mesh.vertexCount, triangles = mesh.triangleCount;
  const specs = [
    ["vertexColors", [count * 3, count * 4]],
    ["uvs", [count * 2]],
    ["normals", [count * 3]],
    ["triangleMaterials", [triangles]]
  ];
  let valid = true;
  for (const [key, lengths] of specs) {
    const values = mesh[key];
    if (values == null) continue;
    const lengthValid = lengths.includes(values.length);
    let nonFinite = 0;
    if (key !== "triangleMaterials") {
      for (const value of values) if (!Number.isFinite(value)) nonFinite++;
    }
    const pass = lengthValid && nonFinite === 0;
    valid &&= pass;
    addCheck(checks, "attribute." + key, pass ? "pass" : "fail",
      pass ? key + " attribútum mérete és értékei megfelelőek." :
        key + " attribútum hibás méretű vagy nem véges értéket tartalmaz.",
      { length: values.length, expectedLengths: lengths, nonFinite });
  }
  if (mesh.triangleMaterials && Array.isArray(mesh.materials)) {
    let invalidMaterials = 0;
    for (const index of mesh.triangleMaterials) {
      if (!Number.isInteger(index) || (index !== 0xffffffff && (index < 0 || index >= mesh.materials.length))) invalidMaterials++;
    }
    const pass = invalidMaterials === 0;
    valid &&= pass;
    addCheck(checks, "attribute.material-references", pass ? "pass" : "fail",
      pass ? "A háromszögek anyaghivatkozásai érvényesek." : invalidMaterials + " érvénytelen anyaghivatkozás.",
      { invalidMaterials });
  }
  return valid;
}

/**
 * Independently verifies a selected candidate. A passing result is the only
 * route to the candidate's verified lifecycle state; this function never
 * applies the candidate to the source mesh.
 */
export async function verifyRepairCandidate({
  session,
  candidateId,
  analysisLimits = undefined
} = {}) {
  if (!(session instanceof RepairSession)) throw new TypeError("An active RepairSession is required.");
  if (session.status !== "open") throw new Error("Verification requires an open repair session.");
  const candidate = session.getCandidate(candidateId);
  if (!candidate) throw new Error("The repair candidate does not belong to this session.");
  if (candidate.sourceId !== session.id) throw new Error("Candidate source identity does not match the session.");
  if (session.selectedCandidateId !== candidate.id || candidate.status !== "selected") {
    throw new Error("Only the currently selected candidate can be independently verified.");
  }

  const checks = [];
  let sourceFingerprint = null, candidateFingerprintBefore = null;
  let analysis = null, studioChecks = [];
  const sourceMesh = session.getSourceMesh();
  const candidateMesh = candidate.getMesh();

  try {
    sourceFingerprint = await fingerprintMesh(sourceMesh);
    const expectedSource = session.sourceFingerprint;
    const sourceIntact = expectedSource == null || sourceFingerprint.digest === expectedSource.digest;
    addCheck(checks, "provenance.source-unchanged", sourceIntact ? "pass" : "fail",
      sourceIntact ? "A munkamenet forrásmodelljének fingerprintje változatlan." : "A forrásmodell fingerprintje eltér a munkamenet kezdeti értékétől.",
      { fingerprint: sourceFingerprint.digest });

    candidateFingerprintBefore = await fingerprintMesh(candidateMesh);
    const expectedCandidate = candidate.getMetadata().candidateFingerprint;
    const candidateMatchesRecord = !expectedCandidate || candidateFingerprintBefore.digest === expectedCandidate.digest;
    addCheck(checks, "provenance.candidate-record", candidateMatchesRecord ? "pass" : "fail",
      candidateMatchesRecord ? "A jelölt fingerprintje egyezik a generáláskor rögzített értékkel." : "A jelölt fingerprintje eltér a generáláskor rögzített értéktől.",
      { fingerprint: candidateFingerprintBefore.digest });

    const arraysValid = validateMeshArrays(candidateMesh, checks);
    if (!arraysValid) throw new Error("A jelölt geometriai tömbjei vagy indexei érvénytelenek.");
    validateAttributes(candidateMesh, checks);

    analysis = analyzeMeshPatterns(candidateMesh, { limits: analysisLimits });
    const stats = analysis.statistics;
    studioChecks = [
      { name: "Csúcsok száma", status: "data", detail: String(candidateMesh.vertexCount) },
      { name: "Háromszögek száma", status: "data", detail: String(candidateMesh.triangleCount) },
      { name: "Nyitott élek", status: stats.boundaryEdgeCount ? "warn" : "pass", detail: String(stats.boundaryEdgeCount) },
      { name: "Nem-manifold élek", status: stats.nonManifoldEdgeCount ? "fail" : "pass", detail: String(stats.nonManifoldEdgeCount) },
      { name: "Élirányok konzisztenciája", status: stats.windingConflictCount ? "warn" : "pass", detail: String(stats.windingConflictCount) },
      { name: "Degenerált háromszögek", status: stats.degenerateFaceCount ? "warn" : "pass", detail: String(stats.degenerateFaceCount) },
      { name: "Duplikált háromszögek", status: stats.duplicateFaceCount ? "warn" : "pass", detail: String(stats.duplicateFaceCount) },
      { name: "Fel nem használt csúcsok", status: stats.unusedVertexCount ? "warn" : "pass", detail: String(stats.unusedVertexCount) }
    ];
    const topologyChecks = [
      ["topology.closed", stats.boundaryEdgeCount === 0, stats.boundaryEdgeCount, "nyitott határél"],
      ["topology.manifold", stats.nonManifoldEdgeCount === 0, stats.nonManifoldEdgeCount, "nem-manifold él"],
      ["topology.winding", stats.windingConflictCount === 0, stats.windingConflictCount, "winding-konfliktus"],
      ["geometry.degenerate", stats.degenerateFaceCount === 0, stats.degenerateFaceCount, "degenerált háromszög"],
      ["topology.duplicates", stats.duplicateFaceCount === 0, stats.duplicateFaceCount, "duplikált háromszög"],
      ["topology.unused-vertices", stats.unusedVertexCount === 0, stats.unusedVertexCount, "nem használt csúcs"]
    ];
    for (const [id, pass, count, label] of topologyChecks) {
      addCheck(checks, id, pass ? "pass" : "fail",
        pass ? "Nem található " + label + "." : count + " " + label + " maradt.",
        { count });
    }
    addCheck(checks, "topology.analysis-coverage", "pass",
      "A független topológiai elemzés teljesen lefutott.",
      { vertices: analysis.source.vertexCount, triangles: analysis.source.triangleCount });

    const candidateFingerprintAfter = await fingerprintMesh(candidate.getMesh());
    const stableDuringVerification = candidateFingerprintAfter.digest === candidateFingerprintBefore.digest;
    addCheck(checks, "provenance.candidate-stable", stableDuringVerification ? "pass" : "fail",
      stableDuringVerification ? "A jelölt a visszaellenőrzés alatt nem változott." : "A jelölt a visszaellenőrzés alatt megváltozott.");
  } catch (error) {
    addCheck(checks, "verification.execution", "fail",
      error instanceof Error ? error.message : String(error));
  }

  const failed = checks.filter(item => item.status !== "pass");
  const result = {
    status: failed.length === 0 ? "pass" : "fail",
    verifierId: REPAIR_VERIFIER_ID,
    schemaVersion: "imr-verification-result-v1",
    generatedAt: new Date().toISOString(),
    sourceFingerprint,
    candidateFingerprint: candidateFingerprintBefore,
    checks,
    summary: {
      passed: checks.length - failed.length,
      failed: failed.length,
      total: checks.length
    },
    analysis: analysis ? {
      statistics: analysis.statistics,
      source: analysis.source
    } : null,
    studioChecks
  };

  if (result.status === "pass") {
    candidate.markVerified(result, VERIFIER_AUTHORITY);
  } else {
    candidate.fail(failed.map(item => item.id + ": " + item.detail).join("; "));
  }
  return result;
}
