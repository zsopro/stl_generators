/** Magyar fejlesztési megjegyzés: a QAE külső kérés- és eredményszerződésének validálása.
 * A szerződés nem pontoz és nem ad gyártási engedélyt.
 */
import { QAE_RESULT_SCHEMA } from "../core/assessmentResult.js";

export const QAE_ASSESSMENT_STATUSES = Object.freeze(["pass", "warning", "blocked", "incomplete"]);

const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const nonEmpty = value => typeof value === "string" && value.trim().length > 0;

export function validateAssessmentRequest(request) {
  const errors = [];
  if (!isRecord(request)) return { valid: false, errors: ["A kérésnek objektumnak kell lennie."] };
  if (!nonEmpty(request.domain)) errors.push("A domain kötelező.");
  if (!nonEmpty(request.profileId)) errors.push("A profileId kötelező.");
  if (request.profileVersion !== undefined && (!Number.isSafeInteger(request.profileVersion) || request.profileVersion < 1))
    errors.push("A profileVersion pozitív egész szám legyen.");
  if (request.source !== undefined && !isRecord(request.source)) errors.push("A source objektum legyen.");
  if (request.adapterInput !== undefined && !isRecord(request.adapterInput)) errors.push("Az adapterInput objektum legyen.");
  const hasChecks = Array.isArray(request.checks) && request.checks.length > 0;
  const hasAdapters = Array.isArray(request.adapters) && request.adapters.length > 0;
  if (!hasChecks && !hasAdapters) errors.push("Legalább egy ellenőrzés vagy regisztrált adapter szükséges a minősítéshez.");
  if (hasChecks && hasAdapters) errors.push("Egy értékelési kérésben vagy checks, vagy adapters bemenet használható, egyszerre a kettő nem.");
  if (hasAdapters) request.adapters.forEach((adapter, index) => {
    if (!isRecord(adapter) || !nonEmpty(adapter.id)) errors.push(`Az adapters[${index}] elemhez id szükséges.`);
    if (adapter?.version !== undefined && (!Number.isSafeInteger(adapter.version) || adapter.version < 1)) errors.push(`Az adapters[${index}].version pozitív egész legyen.`);
    if (adapter?.input !== undefined && !isRecord(adapter.input)) errors.push(`Az adapters[${index}].input objektum legyen.`);
  });
  if (Array.isArray(request.checks)) {
    const ids = new Set();
    request.checks.forEach((check, index) => {
      if (!isRecord(check) || !nonEmpty(check.id) || typeof check.run !== "function") {
        errors.push(`A checks[${index}] elemhez id és run függvény szükséges.`);
        return;
      }
      if (ids.has(check.id)) errors.push(`Duplikált ellenőrzésazonosító: ${check.id}`);
      ids.add(check.id);
    });
  }
  return { valid: errors.length === 0, errors };
}

export function validateAssessmentResult(result) {
  const errors = [];
  if (!isRecord(result)) return { valid: false, errors: ["Az eredménynek objektumnak kell lennie."] };
  if (result.schemaVersion !== QAE_RESULT_SCHEMA) errors.push("Ismeretlen QAE eredményséma.");
  if (!nonEmpty(result.assessmentId)) errors.push("Hiányzó assessmentId.");
  if (!nonEmpty(result.engineVersion)) errors.push("Hiányzó engineVersion.");
  if (!nonEmpty(result.domain)) errors.push("Hiányzó domain.");
  if (!isRecord(result.profile) || !nonEmpty(result.profile.id) || !Number.isSafeInteger(result.profile.version) || result.profile.version < 1)
    errors.push("Érvénytelen vagy hiányos profilazonosító/verzió.");
  if (!QAE_ASSESSMENT_STATUSES.includes(result.status)) errors.push("Érvénytelen státusz.");
  if (result.scoreStatus === "not-calculated" && (result.score !== null || result.scoring !== undefined))
    errors.push("Nem számított QAE eredményben score és scoring breakdown nem szerepelhet.");
  if (result.scoreStatus === "calculated" && (!Number.isFinite(result.score) || result.score < 0 || result.score > 100 || !isRecord(result.scoring) || result.scoring.score !== result.score || result.scoring.profileId !== result.profile?.id || result.scoring.profileVersion !== result.profile?.version || !nonEmpty(result.scoring.calibrationCertificateId)))
    errors.push("Számított QAE pontszámhoz egyező profilú, tanúsítványhoz kötött scoring breakdown szükséges.");
  if (!["not-calculated", "calculated"].includes(result.scoreStatus)) errors.push("Érvénytelen scoreStatus.");
  if (!isRecord(result.metrics)) errors.push("A metrics mezőnek objektumnak kell lennie.");
  if (!Array.isArray(result.findings)) errors.push("A findings mezőnek tömbnek kell lennie.");
  if (!isRecord(result.coverage) || typeof result.coverage.complete !== "boolean" ||
      !Array.isArray(result.coverage.performed) || !Array.isArray(result.coverage.skipped) ||
      !Array.isArray(result.coverage.unsupported))
    errors.push("A coverage mező hiányos.");
  if (!Array.isArray(result.limitations)) errors.push("A limitations mezőnek tömbnek kell lennie.");
  return { valid: errors.length === 0, errors };
}

export function assertAssessmentResult(result) {
  const validation = validateAssessmentResult(result);
  if (!validation.valid) throw new TypeError(`Érvénytelen QAE eredmény: ${validation.errors.join(" ")}`);
  return result;
}
