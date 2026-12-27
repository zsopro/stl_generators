/** QAE reviewed reference-corpus contract. This validates provenance and review metadata; it cannot prove that a human review was honest. */
const STATUSES = ["pass", "warning", "blocked", "incomplete"];
const DOMAINS = ["m06.image-quality", "m07.vector-geometry", "m08.parametric-scene", "m09.manufacturing-readiness"];
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const nonEmpty = value => typeof value === "string" && value.trim().length > 0;
const isSha256 = value => typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);
const validDate = value => nonEmpty(value) && Number.isFinite(Date.parse(value));

export function validateAssessmentReferenceDataset(dataset, { minSamples = 30 } = {}) {
  const errors = [];
  if (!isRecord(dataset)) return { valid: false, errors: ["A referencia-adathalmaz objektum legyen."] };
  if (dataset.schemaVersion !== "qae-reference-dataset-v1") errors.push("Ismeretlen referencia-adathalmaz schemaVersion.");
  if (!nonEmpty(dataset.datasetId) || !nonEmpty(dataset.datasetVersion)) errors.push("A datasetId és datasetVersion kötelező.");
  if (!validDate(dataset.createdAt)) errors.push("Érvényes createdAt időbélyeg szükséges.");
  if (!Number.isSafeInteger(minSamples) || minSamples < 1) errors.push("A minSamples pozitív egész legyen.");
  if (!Array.isArray(dataset.cases)) errors.push("A cases tömb kötelező.");
  else {
    if (dataset.cases.length < minSamples) errors.push(`Legalább ${minSamples} referenciaeset szükséges.`);
    const caseIds = new Set();
    for (const [index, item] of dataset.cases.entries()) {
      const prefix = `cases[${index}]`;
      if (!isRecord(item) || !nonEmpty(item.caseId)) { errors.push(`${prefix}.caseId kötelező.`); continue; }
      if (caseIds.has(item.caseId)) errors.push(`${prefix}.caseId duplikált.`);
      caseIds.add(item.caseId);
      const source = item.source, measurement = item.measurement, review = item.review;
      if (!isRecord(source) || !DOMAINS.includes(source.adapterId) || !nonEmpty(source.sourceReference) ||
          !isSha256(source.sourceSha256) || !nonEmpty(source.license) || !validDate(source.capturedAt)) {
        errors.push(`${prefix}.source: adapter, forráshivatkozás, SHA-256, licenc és capturedAt szükséges.`);
      }
      if (!isRecord(measurement) || !nonEmpty(measurement.qaeVersion) || !nonEmpty(measurement.runId) ||
          !validDate(measurement.measuredAt) || !STATUSES.includes(measurement.actualStatus) ||
          !Array.isArray(measurement.findings)) {
        errors.push(`${prefix}.measurement: verziózott, dátumozott tényleges mérési eredmény szükséges.`);
      } else {
        const ids = new Set();
        for (const [findingIndex, finding] of measurement.findings.entries()) {
          if (!isRecord(finding) || !nonEmpty(finding.id) || ids.has(finding.id) ||
              !["critical", "high", "medium", "low", "info", "unknown"].includes(finding.severity) ||
              !(finding.count === null || (Number.isSafeInteger(finding.count) && finding.count >= 0))) {
            errors.push(`${prefix}.measurement.findings[${findingIndex}] érvénytelen vagy duplikált.`);
          } else ids.add(finding.id);
        }
      }
      if (!isRecord(review) || review.decision !== "approved" || !nonEmpty(review.reviewerId) ||
          !validDate(review.reviewedAt) || !STATUSES.includes(review.expectedStatus) ||
          !Array.isArray(review.expectedCriticalFindingIds) ||
          review.expectedCriticalFindingIds.some(id => !nonEmpty(id)) ||
          !Number.isFinite(review.expectedScore) || review.expectedScore < 0 || review.expectedScore > 100) {
        errors.push(`${prefix}.review: emberileg jóváhagyott státusz, kritikus finding címkék, pontszám és reviewer-adatok szükségesek.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (isRecord(value)) return `{${Object.keys(value).sort().map(key => JSON.stringify(key)+":"+canonicalJson(value[key])).join(",")}}`;
  return JSON.stringify(value);
}

export async function hashAssessmentReferenceDataset(dataset, { cryptoImpl = globalThis.crypto } = {}) {
  const validation = validateAssessmentReferenceDataset(dataset, { minSamples: 1 });
  if (!validation.valid) throw new TypeError(`Érvénytelen referencia-adathalmaz: ${validation.errors.join(" ")}`);
  if (!cryptoImpl?.subtle?.digest) throw new Error("Web Crypto SHA-256 támogatás szükséges a korpusz lenyomatához.");
  const bytes = new TextEncoder().encode(canonicalJson(dataset));
  const digest = await cryptoImpl.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export function toAssessmentCalibrationCases(dataset) {
  const validation = validateAssessmentReferenceDataset(dataset);
  if (!validation.valid) throw new TypeError(`A kalibrációhoz a referencia-korpusz nem elfogadható: ${validation.errors.join(" ")}`);
  return dataset.cases.map(item => ({
    expectedStatus: item.review.expectedStatus,
    actualStatus: item.measurement.actualStatus,
    expectedCriticalFindingIds: [...item.review.expectedCriticalFindingIds],
    findings: item.measurement.findings.map(finding => ({ ...finding })),
    expectedScore: item.review.expectedScore
  }));
}
