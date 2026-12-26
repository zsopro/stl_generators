/** S8 – reprodukálható referencia-készlet értékelés. Nem kalibrál automatikusan és nem engedélyez pontozást. */
const STATUSES = ["pass", "warning", "blocked", "incomplete"];
const nonEmpty = value => typeof value === "string" && value.trim().length > 0;

export function evaluateAssessmentCalibration({
  profileId, profileVersion, datasetId, datasetVersion, cases = [],
  thresholds = {}
} = {}) {
  if (!nonEmpty(profileId) || !Number.isSafeInteger(profileVersion) || profileVersion < 1) {
    throw new TypeError("Kalibrációs profilazonosító és pozitív verzió szükséges.");
  }
  if (!nonEmpty(datasetId) || !nonEmpty(datasetVersion)) throw new TypeError("Verziózott referencia-adathalmaz szükséges.");
  if (!Array.isArray(cases) || cases.some(item => !item || !STATUSES.includes(item.expectedStatus) || !STATUSES.includes(item.actualStatus))) {
    throw new TypeError("Minden referenciaesethez expectedStatus és actualStatus szükséges.");
  }
  const limits = {
    minSamples: thresholds.minSamples ?? 30,
    minAccuracy: thresholds.minAccuracy ?? 0.9,
    minCriticalRecall: thresholds.minCriticalRecall ?? 0.98,
    minCriticalPrecision: thresholds.minCriticalPrecision ?? 0.9
  };
  if (!Number.isSafeInteger(limits.minSamples) || limits.minSamples < 1 ||
      ["minAccuracy", "minCriticalRecall", "minCriticalPrecision"].some(key => !Number.isFinite(limits[key]) || limits[key] < 0 || limits[key] > 1)) {
    throw new RangeError("A kalibrációs küszöbök érvénytelenek.");
  }
  for (const [index, item] of cases.entries()) {
    const expectedIds = item.expectedCriticalFindingIds ?? [];
    const actualIds = item.actualCriticalFindingIds ?? [];
    if (!Array.isArray(expectedIds) || !Array.isArray(actualIds) ||
        expectedIds.some(id => !nonEmpty(id)) || actualIds.some(id => !nonEmpty(id))) {
      throw new TypeError(`A referenciaeset ${index} kritikus finding ID mezői nem üres szöveges azonosítók tömbjei legyenek.`);
    }
  }
  let correct = 0, criticalTp = 0, criticalFp = 0, criticalFn = 0;
  for (const item of cases) {
    if (item.expectedStatus === item.actualStatus) correct++;
    const expected = new Set(item.expectedCriticalFindingIds ?? []);
    const actual = new Set(item.actualCriticalFindingIds ?? []);
    for (const id of actual) expected.has(id) ? criticalTp++ : criticalFp++;
    for (const id of expected) if (!actual.has(id)) criticalFn++;
  }
  const accuracy = cases.length ? correct / cases.length : null;
  const criticalPrecision = criticalTp + criticalFp ? criticalTp / (criticalTp + criticalFp) : null;
  const criticalRecall = criticalTp + criticalFn ? criticalTp / (criticalTp + criticalFn) : null;
  const enoughSamples = cases.length >= limits.minSamples;
  const hasCriticalGroundTruth = criticalTp + criticalFn > 0;
  const qualityPass = accuracy !== null && accuracy >= limits.minAccuracy && hasCriticalGroundTruth &&
    criticalRecall !== null && criticalRecall >= limits.minCriticalRecall &&
    criticalPrecision !== null && criticalPrecision >= limits.minCriticalPrecision;
  return Object.freeze({
    schemaVersion: "qae-calibration-report-v1",
    profile: Object.freeze({ id: profileId, version: profileVersion }),
    dataset: Object.freeze({ id: datasetId, version: datasetVersion }),
    sampleCount: cases.length, correctCount: correct,
    metrics: Object.freeze({ accuracy, criticalPrecision, criticalRecall, criticalGroundTruthCount: criticalTp + criticalFn, criticalTruePositive: criticalTp, criticalFalsePositive: criticalFp, criticalFalseNegative: criticalFn }),
    thresholds: Object.freeze(limits),
    status: enoughSamples && qualityPass ? "candidate-pass" : "rejected",
    humanApprovalRequired: true,
    scoreEnabled: false,
    limitations: Object.freeze([
      "A candidate-pass kizárólag az átadott referenciaesetekre vonatkozó előzetes küszöbellenőrzés.",
      "A referencia-adathalmaz reprezentativitását és címkéinek helyességét külön emberi felülvizsgálatnak kell igazolnia.",
      "Ez a riport nem hoz létre validált profilt, nem kapcsolja be a pontozást és nem módosít profilregisztert."
    ])
  });
}
