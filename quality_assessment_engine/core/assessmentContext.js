/** Magyar fejlesztési megjegyzés: egy értékelési futás változatlan kontextusának létrehozása.
 * A kontextus metaadat; nem módosítja a vizsgált modellt és nem állít elő minősítést.
 */
import { QAE_ENGINE_VERSION } from "./assessmentResult.js";

let contextSequence = 0;

export function createAssessmentContext({
  assessmentId,
  domain,
  profileId,
  profileVersion = 1,
  source = {},
  generatedAt = new Date().toISOString(),
  engineVersion = QAE_ENGINE_VERSION
} = {}) {
  if (typeof domain !== "string" || !domain.trim()) throw new TypeError("A domain megadása kötelező.");
  if (typeof profileId !== "string" || !profileId.trim()) throw new TypeError("A profilazonosító megadása kötelező.");
  if (!Number.isSafeInteger(profileVersion) || profileVersion < 1) throw new RangeError("A profilverzió pozitív egész szám legyen.");
  if (!Number.isFinite(Date.parse(generatedAt))) throw new TypeError("Érvényes ISO időbélyeg szükséges.");
  if (!source || typeof source !== "object" || Array.isArray(source)) throw new TypeError("A source objektum legyen.");
  contextSequence += 1;
  return Object.freeze({
    assessmentId: assessmentId || `qae-run-${Date.now()}-${contextSequence}`,
    generatedAt,
    engineVersion,
    domain: domain.trim(),
    profile: Object.freeze({ id: profileId.trim(), version: profileVersion }),
    source: Object.freeze({ ...source })
  });
}
