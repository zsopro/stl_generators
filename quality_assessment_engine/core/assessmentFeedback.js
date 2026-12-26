/** S7 – felhasználói visszajelzés és újraértékelési esemény szerződése. */
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const nonEmpty = value => typeof value === "string" && value.trim().length > 0;

export function validateAssessmentFeedback(feedback) {
  return isRecord(feedback) && feedback.schemaVersion === "qae-feedback-v1" &&
    nonEmpty(feedback.assessmentId) && nonEmpty(feedback.suggestionId) &&
    Array.isArray(feedback.sourceFindingIds) && feedback.sourceFindingIds.every(nonEmpty) &&
    ["accepted", "rejected", "modified"].includes(feedback.decision) &&
    typeof feedback.note === "string" && Number.isFinite(Date.parse(feedback.createdAt)) &&
    (feedback.beforeArtifactHash === null || /^[a-f0-9]{64}$/i.test(feedback.beforeArtifactHash)) &&
    (feedback.afterArtifactHash === null || /^[a-f0-9]{64}$/i.test(feedback.afterArtifactHash));
}

export function createAssessmentFeedback({
  assessmentId, suggestionId, sourceFindingIds = [], decision, note = "",
  beforeArtifactHash = null, afterArtifactHash = null, createdAt = new Date().toISOString()
} = {}) {
  if (!nonEmpty(assessmentId) || !nonEmpty(suggestionId)) throw new TypeError("Az assessmentId és suggestionId kötelező.");
  if (!["accepted", "rejected", "modified"].includes(decision)) throw new TypeError("A visszajelzés döntése érvénytelen.");
  if (!Array.isArray(sourceFindingIds) || sourceFindingIds.some(id => !nonEmpty(id))) throw new TypeError("A sourceFindingIds szöveges azonosítók tömbje legyen.");
  if (!Number.isFinite(Date.parse(createdAt))) throw new TypeError("Érvényes createdAt időbélyeg szükséges.");
  for (const hash of [beforeArtifactHash, afterArtifactHash]) if (hash !== null && !/^[a-f0-9]{64}$/i.test(hash)) throw new TypeError("Az artifact hash SHA-256 formátumú legyen.");
  return Object.freeze({
    schemaVersion: "qae-feedback-v1", assessmentId, suggestionId,
    sourceFindingIds: Object.freeze([...new Set(sourceFindingIds)]),
    decision, note: String(note).slice(0, 2000), beforeArtifactHash, afterArtifactHash, createdAt
  });
}

/** Explicit persistence injection; no hidden network, browser storage or telemetry. */
export function createAssessmentFeedbackStore({ append } = {}) {
  if (typeof append !== "function") throw new TypeError("Explicit append persistence adapter szükséges.");
  return Object.freeze({
    async record(feedback) {
      if (!validateAssessmentFeedback(feedback)) throw new TypeError("Érvényes QAE feedback rekord szükséges.");
      return append(feedback);
    }
  });
}
