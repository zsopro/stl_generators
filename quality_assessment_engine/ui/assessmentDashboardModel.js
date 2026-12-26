/** S10 – általános QAE dashboard view-model; nem állít elő pontszámot. */
const SEVERITY_ORDER = ["critical", "high", "medium", "low", "info", "unknown"];
export function buildAssessmentDashboardModel(assessment, interpretation = null) {
  if (!assessment || typeof assessment.assessmentId !== "string" || !Array.isArray(assessment.findings)) {
    throw new TypeError("Érvényes QAE assessment szükséges a dashboardhoz.");
  }
  const findingsBySeverity = Object.fromEntries(SEVERITY_ORDER.map(level => [level, []]));
  for (const finding of assessment.findings) (findingsBySeverity[finding.severity] ?? findingsBySeverity.unknown).push(finding);
  return Object.freeze({
    assessmentId: assessment.assessmentId, domain: assessment.domain, profile: assessment.profile,
    status: assessment.status, score: null, scoreStatus: "not-calculated",
    coverage: Object.freeze({ ...assessment.coverage }),
    findingsBySeverity: Object.freeze(Object.fromEntries(SEVERITY_ORDER.map(level => [level, Object.freeze([...findingsBySeverity[level]])]))),
    findingCounts: Object.freeze(Object.fromEntries(SEVERITY_ORDER.map(level => [level, findingsBySeverity[level].length]))),
    metrics: Object.freeze({ ...assessment.metrics }),
    interpretation: interpretation?.assessmentId === assessment.assessmentId ? interpretation : null,
    limitations: Object.freeze([...new Set([...(assessment.limitations ?? []), ...(interpretation?.limitations ?? [])])])
  });
}
