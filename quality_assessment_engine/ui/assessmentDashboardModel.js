import { validateAssessmentInterpretation } from "../core/assessmentInterpretation.js";
/** S10 – általános QAE dashboard view-model; nem állít elő pontszámot. */
const SEVERITY_ORDER = ["critical", "high", "medium", "low", "info", "unknown"];
export function buildAssessmentDashboardModel(assessment, interpretation = null) {
  if (!assessment || typeof assessment.assessmentId !== "string" || !Array.isArray(assessment.findings)) {
    throw new TypeError("Érvényes QAE assessment szükséges a dashboardhoz.");
  }
  const interpretationValidation = interpretation ? validateAssessmentInterpretation(interpretation, assessment) : { valid: false };
  const safeInterpretation = interpretationValidation.valid && interpretation.assessmentId === assessment.assessmentId ? interpretation : null;
  const scoreIsValid = assessment.scoreStatus === "calculated" &&
    Number.isFinite(assessment.score) && assessment.score >= 0 && assessment.score <= 100 &&
    assessment.coverage?.complete === true && assessment.scoring && typeof assessment.scoring === "object";
  const findingsBySeverity = Object.fromEntries(SEVERITY_ORDER.map(level => [level, []]));
  for (const finding of assessment.findings) (findingsBySeverity[finding.severity] ?? findingsBySeverity.unknown).push(finding);
  return Object.freeze({
    assessmentId: assessment.assessmentId, domain: assessment.domain, profile: assessment.profile,
    status: assessment.status, score: scoreIsValid ? assessment.score : null, scoreStatus: scoreIsValid ? "calculated" : "not-calculated",
    coverage: Object.freeze({ ...assessment.coverage }),
    findingsBySeverity: Object.freeze(Object.fromEntries(SEVERITY_ORDER.map(level => [level, Object.freeze([...findingsBySeverity[level]])]))),
    findingCounts: Object.freeze(Object.fromEntries(SEVERITY_ORDER.map(level => [level, findingsBySeverity[level].length]))),
    metrics: Object.freeze({ ...assessment.metrics }),
    interpretation: safeInterpretation,
    limitations: Object.freeze([...new Set([...(assessment.limitations ?? []), ...(interpretation?.limitations ?? [])])])
  });
}


function createNode(document, tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = String(value);
  return node;
}

/** Safe DOM renderer; user/model text is assigned through textContent only. */
export function renderAssessmentDashboard(container, assessment, interpretation = null) {
  if (!container || typeof container.replaceChildren !== "function" || !container.ownerDocument) {
    throw new TypeError("Érvényes dashboard célkonténer szükséges.");
  }
  const model = buildAssessmentDashboardModel(assessment, interpretation);
  const document = container.ownerDocument;
  const root = createNode(document, "section", "qae-assessment-dashboard");
  root.setAttribute("aria-label", "Quality Assessment");
  root.append(
    createNode(document, "h3", "", "Quality Assessment"),
    createNode(document, "p", "qae-assessment-status", `Állapot: ${model.status}`),
    createNode(document, "p", "qae-assessment-score",
      model.scoreStatus === "calculated" ? `Pontszám: ${model.score}/100` : "Pontszám: nem számított")
  );
  const coverage = createNode(document, "section", "qae-assessment-coverage");
  coverage.append(
    createNode(document, "h4", "", "Vizsgálati lefedettség"),
    createNode(document, "p", "", model.coverage.complete ? "Teljes" : "Nem teljes"),
    createNode(document, "p", "", `Elvégzett vizsgálatok: ${model.coverage.performed.length}`),
    createNode(document, "p", "", `Kihagyott vizsgálatok: ${model.coverage.skipped.length}`),
    createNode(document, "p", "", `Nem támogatott területek: ${model.coverage.unsupported.length}`)
  );
  root.append(coverage);
  const metrics = createNode(document, "section", "qae-assessment-metrics");
  metrics.append(createNode(document, "h4", "", "Mért adatok"));
  const list = createNode(document, "dl", "");
  for (const [key, value] of Object.entries(model.metrics)) {
    if (value === null || value === undefined || typeof value === "object") continue;
    list.append(createNode(document, "dt", "", key), createNode(document, "dd", "", value));
  }
  metrics.append(list);
  root.append(metrics);
  const findings = createNode(document, "section", "qae-assessment-findings");
  findings.append(createNode(document, "h4", "", "Megállapítások"));
  for (const severity of SEVERITY_ORDER) {
    const items = model.findingsBySeverity[severity];
    if (!items.length) continue;
    const group = createNode(document, "section", `qae-findings-${severity}`);
    group.append(createNode(document, "h5", "", `${severity} (${items.length})`));
    const ul = createNode(document, "ul", "");
    for (const item of items) {
      const li = createNode(document, "li", "");
      li.append(
        createNode(document, "strong", "", item.message),
        createNode(document, "span", "", ` · ${item.id} · érintett: ${item.count ?? "nem ismert"}`)
      );
      ul.append(li);
    }
    group.append(ul);
    findings.append(group);
  }
  if (!assessment.findings.length) findings.append(createNode(document, "p", "", "Nincs rögzített finding."));
  root.append(findings);
  if (model.interpretation) {
    const section = createNode(document, "section", "qae-assessment-interpretation");
    section.append(createNode(document, "h4", "", "Értelmezés"), createNode(document, "p", "", model.interpretation.summary));
    const ul = createNode(document, "ul", "");
    for (const claim of model.interpretation.claims ?? []) {
      ul.append(createNode(document, "li", "", `${claim.type}: ${claim.text} [${claim.evidenceFindingIds.join(", ")}]`));
    }
    section.append(ul);
    root.append(section);
  }
  if (model.limitations.length) {
    const section = createNode(document, "section", "qae-assessment-limitations");
    section.append(createNode(document, "h4", "", "Korlátozások"));
    const ul = createNode(document, "ul", "");
    for (const limitation of model.limitations) ul.append(createNode(document, "li", "", limitation));
    section.append(ul);
    root.append(section);
  }
  container.replaceChildren(root);
  return model;
}
