/** S3 – M07 Vector Engine és M08 profilhíd alapú, nem módosító vektorgeometriai QA. */
import { createVectorProfile } from "../../js/parametric3d/vectorGeometryIntegration.js";
import { createAssessmentResult } from "../core/assessmentResult.js";

export const VECTOR_GEOMETRY_PROFILE_ID = "geometry.vector.compound-profile.v1";

/**
 * A dokumentumot az M08 hídon keresztül validálja, amely az M07 compound-path
 * konverziót és topológia-validátort használja. A forrásdokumentum nem módosul.
 */
export function assessVectorGeometry(documentOrEngine, {
  assessmentId, generatedAt, objectIds = null, source = {}
} = {}) {
  let profile;
  try {
    const document = typeof documentOrEngine?.getDocument === "function" ? documentOrEngine.getDocument() : documentOrEngine;
    const allObjectIds = objectIds ?? (Array.isArray(document?.objects) ? document.objects.map(object => object.id) : null);
    profile = createVectorProfile(documentOrEngine, { objectIds: allObjectIds, name: "QAE vector geometry audit" });
  } catch (error) {
    return createAssessmentResult({
      assessmentId, generatedAt, domain: "geometry.vector", profileId: VECTOR_GEOMETRY_PROFILE_ID,
      status: "incomplete", source,
      findings: [{
        id: "vector.profile-conversion-incomplete", category: "geometry", severity: "unknown", count: null,
        message: "A kiválasztott vektorobjektumok nem alakíthatók teljes, érvényes compound profilokká.",
        evidence: { reason: error instanceof Error ? error.message : String(error) }
      }],
      coverage: { complete: false, skipped: ["vector.compound-profile-validation"], unsupported: ["vector.open-path-manufacturing", "vector.boolean-overlap-proof"] },
      limitations: ["A konverziós hiba nem bizonyítja, hogy a forrásdokumentum minden objektuma hibás."]
    });
  }

  const ringCount = profile.ringMap.length;
  const outerCount = profile.ringMap.filter(ring => ring.role === "outer").length;
  const holeCount = profile.ringMap.filter(ring => ring.role === "hole").length;
  const findings = [];
  if (!ringCount || !outerCount) findings.push({
    id: "vector.no-closed-region", category: "geometry", severity: "high", count: null,
    message: "A kiválasztott dokumentum nem tartalmaz zárt, gyártható régiót."
  });
  return createAssessmentResult({
    assessmentId, generatedAt, domain: "geometry.vector", profileId: VECTOR_GEOMETRY_PROFILE_ID,
    source: { ...source, vectorDocumentVersion: profile.sourceDocumentVersion, adapter: "m07-m08-compound-profile-bridge" },
    status: findings.length ? "blocked" : "pass",
    metrics: {
      sourceObjectCount: profile.provenance.sources.length,
      contourGroupCount: profile.contourGroups.length,
      ringCount, outerRingCount: outerCount, holeRingCount: holeCount,
      sourceDocumentVersion: profile.sourceDocumentVersion,
      profileSchemaVersion: profile.schemaVersion
    },
    findings,
    coverage: {
      complete: true,
      performed: ["vector.document-version", "vector.object-conversion", "vector.compound-ring-topology", "vector.hole-parent-relations"],
      skipped: [],
      unsupported: ["vector.stroke-self-intersections-after-transform", "vector.boolean-overlap-proof", "vector.toolpath-collision", "vector.material-process-fit"]
    },
    limitations: [
      "A sikeres profilkonverzió nem bizonyítja a lézeres szerszámpálya vagy a gyártási folyamat megfelelőségét.",
      "A különálló forrásobjektumok közötti átfedés nem jelent automatikus topológiai uniót.",
      "A forrás dokumentum verziója és az M07/M08 algoritmusok verziója a reprodukálhatósághoz szükséges."
    ]
  });
}
