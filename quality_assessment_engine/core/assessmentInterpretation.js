/** S6 – AI Interpreter provider-kimeneti szerződés, bizonyíték-visszakövetéssel. */
export const QAE_INTERPRETATION_SCHEMA = "qae-interpretation-v1";
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const nonEmpty = value => typeof value === "string" && value.trim().length > 0;

export function validateAssessmentInterpretation(interpretation, assessment) {
  const errors = [];
  if (!isRecord(assessment) || !nonEmpty(assessment.assessmentId) || !Array.isArray(assessment.findings)) errors.push("Érvényes QAE assessment és assessmentId szükséges.");
  if (!isRecord(interpretation)) return { valid: false, errors: [...errors, "Az értelmezés objektum legyen."] };
  if (!nonEmpty(interpretation.summary)) errors.push("Az összefoglaló kötelező.");
  if (!Array.isArray(interpretation.claims)) errors.push("A claims mező tömb legyen.");
  const findings = new Set((Array.isArray(assessment?.findings) ? assessment.findings : []).map(item => item.id));
  for (const [index, claim] of (Array.isArray(interpretation.claims) ? interpretation.claims : []).entries()) {
    if (!isRecord(claim) || !nonEmpty(claim.text)) { errors.push(`A claims[${index}] szövege kötelező.`); continue; }
    if (!["fact", "inference", "recommendation"].includes(claim.type)) errors.push(`A claims[${index}] típusa érvénytelen.`);
    if (!Array.isArray(claim.evidenceFindingIds) || !claim.evidenceFindingIds.length) errors.push(`A claims[${index}] nem hivatkozik bizonyítékra.`);
    else for (const id of claim.evidenceFindingIds) if (!findings.has(id)) errors.push(`A claims[${index}] ismeretlen findingra hivatkozik: ${id}.`);
    if (claim.confidence !== undefined && (!Number.isFinite(claim.confidence) || claim.confidence < 0 || claim.confidence > 1)) errors.push(`A claims[${index}] confidence értéke érvénytelen.`);
    if (claim.type === "inference" && !nonEmpty(claim.uncertainty)) errors.push(`A claims[${index}] következtetéshez bizonytalansági megjegyzés szükséges.`);
  }
  if (!nonEmpty(interpretation.provider)) errors.push("A provider azonosító kötelező.");
  if (!nonEmpty(interpretation.model)) errors.push("A model azonosító kötelező.");
  return { valid: errors.length === 0, errors };
}

export function createAssessmentInterpretation(interpretation, assessment) {
  const validation = validateAssessmentInterpretation(interpretation, assessment);
  if (!validation.valid) throw new TypeError(`Érvénytelen QAE értelmezés: ${validation.errors.join(" ")}`);
  return Object.freeze({
    schemaVersion: QAE_INTERPRETATION_SCHEMA,
    assessmentId: assessment.assessmentId,
    provider: interpretation.provider.trim(),
    model: interpretation.model.trim(),
    generatedAt: interpretation.generatedAt ?? new Date().toISOString(),
    summary: interpretation.summary.trim(),
    claims: Object.freeze(interpretation.claims.map(claim => Object.freeze({
      ...claim, evidenceFindingIds: Object.freeze([...claim.evidenceFindingIds])
    }))),
    limitations: Object.freeze([
      "Az értelmezés nem mérési forrás; kizárólag a hivatkozott QAE findingok magyarázata.",
      "A provider/model metaadat és a finding-hivatkozás nem bizonyítja önmagában az állítás igazságát.",
      "A javítási javaslat nem hajtható végre automatikusan."
    ])
  });
}


/** Explicit provider injection. The core never makes an implicit network/model call. */
export function createAssessmentInterpreter({ provider } = {}) {
  if (!provider || typeof provider.interpret !== "function" || !nonEmpty(provider.id)) {
    throw new TypeError("Az AI Interpreterhez explicit provider és provider.id szükséges.");
  }
  return Object.freeze({
    async interpret(assessment, options = {}) {
      if (!assessment || !nonEmpty(assessment.assessmentId) || !Array.isArray(assessment.findings)) {
        throw new TypeError("Érvényes QAE assessment szükséges az értelmezéshez.");
      }
      const response = await provider.interpret(Object.freeze({
        assessmentId: assessment.assessmentId,
        domain: assessment.domain,
        profile: assessment.profile,
        status: assessment.status,
        metrics: assessment.metrics,
        findings: assessment.findings,
        coverage: assessment.coverage,
        limitations: assessment.limitations
      }), options);
      return createAssessmentInterpretation({
        ...response,
        provider: provider.id
      }, assessment);
    }
  });
}
