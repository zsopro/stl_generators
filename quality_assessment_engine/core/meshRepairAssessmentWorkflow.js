/** QAE utóértékelés az alkalmazott Mesh Repair jelöltekhez. */
import { assessMeshRepairRun } from "../adapters/meshRepairAssessmentAdapter.js";

/** `assess` may be an async assessor (such as the Web Worker client) with the same result shape. */
export async function applyCandidateWithAssessment({ session, candidateId, assess = assessMeshRepairRun } = {}) {
  if (!session || typeof session.getSourceMesh !== "function" || typeof session.applyCandidate !== "function") throw new TypeError("Érvényes Mesh Repair munkamenet szükséges.");
  const candidate = session.getCandidate?.(candidateId);
  if (!candidate) throw new Error("A javítási jelölt nem található.");
  if (candidate.status !== "verified" || candidate.getVerification?.()?.status !== "pass") throw new Error("Utóértékelés csak sikeresen, függetlenül ellenőrzött jelölt alkalmazása után indítható.");
  const sourceMesh = session.getSourceMesh();
  const appliedMesh = await session.applyCandidate(candidateId);
  let assessment = null, assessmentError = null;
  try {
    assessment = await assess({ sourceMesh, candidateMesh: appliedMesh, options: { subjectId: session.id, sourceFormat: session.getSourceMetadata?.()?.format ?? null } });
  } catch (error) {
    // The IMR application has already succeeded. A diagnostic failure must not
    // misreport or roll back that lifecycle transition.
    assessmentError = error instanceof Error ? error.message : String(error);
  }
  return Object.freeze({ schemaVersion:"qae-applied-mesh-repair-workflow-v1", applied:true, candidateId:candidate.id, mesh:appliedMesh, assessment, assessmentError, assessmentIsAuthoritative:false });
}
