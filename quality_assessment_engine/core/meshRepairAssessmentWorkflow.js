/** QAE utóértékelés az alkalmazott Mesh Repair jelöltekhez. */
import { assessMeshRepairRun } from "../adapters/meshRepairAssessmentAdapter.js";

export async function applyCandidateWithAssessment({ session, candidateId } = {}) {
  if (!session || typeof session.getSourceMesh !== "function" || typeof session.applyCandidate !== "function") throw new TypeError("Érvényes Mesh Repair munkamenet szükséges.");
  const candidate = session.getCandidate?.(candidateId);
  if (!candidate) throw new Error("A javítási jelölt nem található.");
  if (candidate.status !== "verified" || candidate.getVerification?.()?.status !== "pass") throw new Error("Utóértékelés csak sikeresen, függetlenül ellenőrzött jelölt alkalmazása után indítható.");
  const sourceMesh = session.getSourceMesh();
  const appliedMesh = await session.applyCandidate(candidateId);
  const assessment = assessMeshRepairRun({ sourceMesh, candidateMesh: appliedMesh, options: { subjectId: session.id, sourceFormat: session.getSourceMetadata?.()?.format ?? null } });
  return Object.freeze({ schemaVersion:"qae-applied-mesh-repair-workflow-v1", applied:true, candidateId:candidate.id, mesh:appliedMesh, assessment, assessmentIsAuthoritative:false });
}
