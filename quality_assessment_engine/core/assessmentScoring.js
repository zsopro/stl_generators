/** S5/S8 – csak emberileg jóváhagyott kalibrációs tanúsítvánnyal engedélyezett pontozás. */
const nonEmpty = value => typeof value === "string" && value.trim().length > 0;
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const sha256 = value => typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);

export function approveAssessmentCalibration(report, {
  reviewerId, approvedAt = new Date().toISOString(), datasetSha256
} = {}) {
  if (!report || report.schemaVersion !== "qae-calibration-report-v1" || report.status !== "candidate-pass") {
    throw new Error("Csak candidate-pass kalibrációs riport hagyható jóvá.");
  }
  if (!nonEmpty(reviewerId)) throw new TypeError("A kalibrációt jóváhagyó reviewer azonosítója kötelező.");
  if (!Number.isFinite(Date.parse(approvedAt))) throw new TypeError("Érvényes jóváhagyási időbélyeg szükséges.");
  if (!sha256(datasetSha256)) throw new TypeError("A referencia-adathalmaz SHA-256 lenyomata kötelező.");
  return Object.freeze({
    schemaVersion: "qae-calibration-certificate-v1",
    certificateId: `${report.profile.id}@${report.profile.version}:${report.dataset.id}@${report.dataset.version}:${datasetSha256.toLowerCase()}`,
    profile: Object.freeze({ ...report.profile }),
    dataset: Object.freeze({ ...report.dataset, sha256: datasetSha256.toLowerCase() }),
    sampleCount: report.sampleCount,
    metrics: Object.freeze({ ...report.metrics }),
    thresholds: Object.freeze({ ...report.thresholds }),
    reviewerId: reviewerId.trim(), approvedAt
  });
}

export function validateAssessmentCalibrationCertificate(certificate, profile) {
  if (!isRecord(certificate) || certificate.schemaVersion !== "qae-calibration-certificate-v1") return false;
  const dataset = certificate.dataset;
  const metrics = certificate.metrics;
  const thresholds = certificate.thresholds;
  const expectedId = `${profile?.id}@${profile?.version}:${dataset?.id}@${dataset?.version}:${dataset?.sha256}`;
  return certificate.profile?.id === profile?.id &&
    certificate.profile?.version === profile?.version &&
    certificate.certificateId === expectedId &&
    nonEmpty(dataset?.id) && nonEmpty(dataset?.version) && sha256(dataset?.sha256) &&
    Number.isSafeInteger(certificate.sampleCount) && Number.isSafeInteger(thresholds?.minSamples) && thresholds.minSamples >= 1 &&
    certificate.sampleCount >= thresholds.minSamples &&
    Number.isFinite(metrics?.accuracy) && metrics.accuracy >= 0 && metrics.accuracy <= 1 &&
    Number.isFinite(metrics?.criticalRecall) && metrics.criticalRecall >= 0 && metrics.criticalRecall <= 1 &&
    Number.isFinite(metrics?.criticalPrecision) && metrics.criticalPrecision >= 0 && metrics.criticalPrecision <= 1 &&
    Number.isFinite(thresholds?.minAccuracy) && thresholds.minAccuracy >= 0 && thresholds.minAccuracy <= 1 &&
    Number.isFinite(thresholds?.minCriticalRecall) && thresholds.minCriticalRecall >= 0 && thresholds.minCriticalRecall <= 1 &&
    Number.isFinite(thresholds?.minCriticalPrecision) && thresholds.minCriticalPrecision >= 0 && thresholds.minCriticalPrecision <= 1 &&
    metrics.accuracy >= thresholds.minAccuracy && metrics.criticalRecall >= thresholds.minCriticalRecall &&
    metrics.criticalPrecision >= thresholds.minCriticalPrecision &&
    Number.isSafeInteger(metrics.criticalGroundTruthCount) && metrics.criticalGroundTruthCount > 0 &&
    Number.isFinite(metrics.scoreMae) && metrics.scoreMae >= 0 &&
    Number.isFinite(thresholds.maxScoreMae) && thresholds.maxScoreMae >= 0 && metrics.scoreMae <= thresholds.maxScoreMae &&
    nonEmpty(certificate.reviewerId) && Number.isFinite(Date.parse(certificate.approvedAt));
}

/** Candidate score calculation used during calibration; does not require a certificate. */
export function calculateRawAssessmentScore(findings, scoring) {
  if (!Array.isArray(findings)) throw new TypeError("A score-értékelés findings tömböt igényel.");
  if (!isRecord(scoring) || scoring.baseScore !== 100 || !isRecord(scoring.severityPenalties)) {
    throw new TypeError("A pontozási profilnak 100 pontos alapot és severityPenalties táblát kell tartalmaznia.");
  }
  const penalties = scoring.severityPenalties;
  for (const severity of ["critical", "high", "medium", "low", "info"]) {
    if (!Number.isFinite(penalties[severity]) || penalties[severity] < 0 || penalties[severity] > 100) {
      throw new TypeError(`Érvénytelen pontlevonás: ${severity}.`);
    }
  }
  if (penalties.critical !== 100) throw new TypeError("A critical finding pontlevonása kötelezően 100 pont.");
  let totalPenalty = 0;
  const breakdown = [];
  for (const finding of findings) {
    if (!nonEmpty(finding.id) || !["critical", "high", "medium", "low", "info"].includes(finding.severity) ||
        !Number.isSafeInteger(finding.count) || finding.count < 0) {
      throw new Error("Ismeretlen súlyosságú vagy nem mért finding mellett a pontszám nem számítható ki.");
    }
    const penalty = Math.min(100, penalties[finding.severity] * finding.count);
    totalPenalty += penalty;
    breakdown.push(Object.freeze({ findingId: finding.id, severity: finding.severity, count: finding.count, penalty }));
  }
  return Object.freeze({ score: Math.max(0, Math.min(100, 100 - totalPenalty)), totalPenalty, breakdown: Object.freeze(breakdown) });
}

/** Deterministic score. Requires a reviewed, profile-bound certificate that validated this score formula. */
export function calculateAssessmentScore(assessment, profile) {
  if (!profile || profile.scoreEnabled !== true || profile.calibration?.status !== "validated" ||
      !validateAssessmentCalibrationCertificate(profile.calibration.certificate, profile)) {
    throw new Error("A pontozás csak emberileg jóváhagyott, profilhoz kötött kalibrációs tanúsítvánnyal engedélyezett.");
  }
  if (assessment?.domain !== profile.domain || assessment?.profile?.id !== profile.id || assessment?.profile?.version !== profile.version) {
    throw new Error("Az értékelés és a kalibrált pontozási profil verziója/domainje nem egyezik.");
  }
  if (assessment.coverage?.complete !== true || assessment.status === "incomplete") {
    throw new Error("Hiányos értékelés nem pontozható.");
  }
  const calculated = calculateRawAssessmentScore(assessment.findings ?? [], profile.parameters?.scoring);
  return Object.freeze({
    ...calculated, scoreStatus: "calculated", profileId: profile.id, profileVersion: profile.version,
    calibrationCertificateId: profile.calibration.certificate.certificateId
  });
}
