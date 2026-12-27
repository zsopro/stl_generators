/** Magyar fejlesztési megjegyzés: determinisztikus ellenőrzések futtatása egységes QAE borítékba.
 * Az ellenőrzések sorrendje a regisztráció sorrendje. Hiba esetén nincs hamis PASS.
 */
import { createAssessmentResult } from "./assessmentResult.js";
import { createAssessmentContext } from "./assessmentContext.js";
import { normalizeAssessmentFinding } from "./assessmentFinding.js";
import { calculateAssessmentScore } from "./assessmentScoring.js";
import { createAssessmentChecksFromAdapters } from "./assessmentAdapterRegistry.js";
import { validateAssessmentRequest, assertAssessmentResult } from "../api/assessmentContracts.js";

function statusFor(results, failed) {
  if (results.some(result => result.status === "blocked")) return "blocked";
  if (failed || results.some(result => result.status === "incomplete" || result.coverage?.complete !== true)) return "incomplete";
  if (results.some(result => result.status === "warning")) return "warning";
  return "pass";
}

export async function runAssessment(request = {}, { profileRegistry, monitor, adapterRegistry } = {}) {
  if (monitor != null && typeof monitor?.record !== "function") throw new TypeError("A QAE monitor record() függvénye szükséges.");
  const finish = async result => { if (monitor) { try { await monitor.record(result); } catch { /* Monitoring failure must not change the assessment. */ } } return result; };
  let effectiveRequest = request;
  if ((!Array.isArray(request?.checks) || request.checks.length === 0) && Array.isArray(request?.adapters) && request.adapters.length) {
    if (!adapterRegistry) throw new TypeError("Adapter-alapú értékeléshez QAE adapter-regiszter szükséges.");
    const { adapters, adapterInput, ...requestWithoutAdapterSelection } = request;
    effectiveRequest = {
      ...requestWithoutAdapterSelection,
      checks: createAssessmentChecksFromAdapters(adapterRegistry, adapters, adapterInput ?? {})
    };
  }
  const validation = validateAssessmentRequest(effectiveRequest);
  if (!validation.valid) throw new TypeError(`Érvénytelen QAE kérés: ${validation.errors.join(" ")}`);
  let profileVersion = effectiveRequest.profileVersion || 1;
  let profile = null;
  if (profileRegistry) {
    profile = profileRegistry.get(effectiveRequest.profileId, effectiveRequest.profileVersion);
    if (!profile) throw new Error("A kért QAE profilverzió nincs regisztrálva.");
    if (profile.domain !== effectiveRequest.domain) throw new Error("A QAE profil domainje nem egyezik a kért értékelési domainnel.");
    profileVersion = profile.version;
  }
  const context = createAssessmentContext({ ...effectiveRequest, profileVersion });
  const checks = effectiveRequest.checks || [];
  const results = [];
  const failures = [];
  for (const check of checks) {
    try {
      const result = assertAssessmentResult(await check.run(Object.freeze({ ...context, checkId: check.id })));
      const normalizedFindings = result.findings.map(finding => normalizeAssessmentFinding(finding, { category: "quality" }));
      results.push({ ...result, findings: normalizedFindings });
    } catch (error) {
      failures.push({ id: check.id, message: error instanceof Error ? error.message : "Ismeretlen ellenőrzési hiba." });
    }
  }
  const findings = results.flatMap(result => result.findings.map(finding => ({
    ...finding, sourceDomain: result.domain, sourceAssessmentId: result.assessmentId
  })));
  for (const failure of failures) findings.push({
    id: `qae-check-failed:${failure.id}`, category: "system", severity: "high", count: 1,
    message: `Az ellenőrzés nem fejeződött be: ${failure.id}`,
    evidence: { reason: failure.message }
  });
  const expected = checks.length;
  const completed = results.length;
  const complete = failures.length === 0 && results.every(result => result.coverage.complete);
  const status = statusFor(results, failures.length > 0);
  const baseResult = createAssessmentResult({
    assessmentId: context.assessmentId,
    generatedAt: context.generatedAt,
    domain: context.domain,
    profileId: context.profile.id,
    profileVersion: context.profile.version,
    source: { ...context.source, engineVersion: context.engineVersion, checkIds: checks.map(check => check.id) },
    status,
    metrics: {
      expectedChecks: expected,
      completedChecks: completed,
      failedChecks: failures.length,
      checks: results.map(result => ({ assessmentId: result.assessmentId, domain: result.domain, status: result.status, complete: result.coverage.complete }))
    },
    findings,
    coverage: {
      complete,
      performed: results.map(result => result.domain),
      skipped: failures.map(failure => failure.id),
      unsupported: [...new Set(results.flatMap(result => result.coverage.unsupported))]
    },
    limitations: [
      "Az összesítő státusz kizárólag a regisztrált ellenőrzések eredményeit foglalja össze.",
      "A részellenőrzések korlátai és nem támogatott vizsgálatai változatlanul érvényesek.",
      "Pontszám csak emberileg jóváhagyott, verziózott kalibrációs tanúsítvánnyal készülhet."
    ]
  });
  if (!profile?.scoreEnabled) return finish(baseResult);
  try {
    const score = calculateAssessmentScore(baseResult, profile);
    return finish(createAssessmentResult({
      assessmentId: baseResult.assessmentId, generatedAt: baseResult.generatedAt,
      domain: baseResult.domain, profileId: baseResult.profile.id, profileVersion: baseResult.profile.version,
      source: baseResult.source, status: baseResult.status, metrics: baseResult.metrics,
      findings: baseResult.findings, coverage: baseResult.coverage, limitations: baseResult.limitations,
      score: score.score, scoreStatus: score.scoreStatus, scoring: score
    }));
  } catch (error) {
    return finish(createAssessmentResult({
      assessmentId: baseResult.assessmentId, generatedAt: baseResult.generatedAt,
      domain: baseResult.domain, profileId: baseResult.profile.id, profileVersion: baseResult.profile.version,
      source: baseResult.source, status: baseResult.status, metrics: baseResult.metrics,
      findings: baseResult.findings, coverage: baseResult.coverage,
      limitations: [...baseResult.limitations, `Pontozás nem készült: ${error instanceof Error ? error.message : String(error)}`]
    }));
  }
}
