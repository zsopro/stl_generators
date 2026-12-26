/** S9 – M08 Parametric Scene v1 adapter a közös Geometry QA motorhoz. */
import { validateParametricScene } from "../../js/parametric3d/sceneDocument.js";
import { createGenericAssetFromParametricScene } from "../../js/parametric3d/assetAdapter.js";
import { assessMeshGeometry } from "./meshGeometryAdapter.js";
import { createAssessmentResult } from "../core/assessmentResult.js";

export const PARAMETRIC_SCENE_QUALITY_PROFILE_ID = "geometry.parametric-scene.v1";

/** Primitive és mesh objektumok ellenőrzése a meglévő Parametric Asset adapteren át. */
export function assessParametricSceneGeometry(scene, { assessmentId, generatedAt, source = {} } = {}) {
  let asset;
  try {
    validateParametricScene(scene);
    asset = createGenericAssetFromParametricScene(scene);
  } catch (error) {
    return createAssessmentResult({
      assessmentId, generatedAt, domain: "geometry.parametric-scene",
      profileId: PARAMETRIC_SCENE_QUALITY_PROFILE_ID, status: "incomplete", source,
      findings: [{
        id: "parametric-scene.validation-incomplete", category: "coverage", severity: "unknown", count: null,
        message: "A Parametric Scene validációja vagy mesh-konverziója nem fejeződött be.",
        evidence: { reason: error instanceof Error ? error.message : String(error) }
      }],
      coverage: { complete: false, skipped: ["parametric-scene.mesh-geometry"], unsupported: ["parametric-scene.manufacturing-fit"] },
      limitations: ["Hibás vagy nem támogatott jelenetből nem adható pozitív geometriai minősítés."]
    });
  }

  const checks = asset.meshes.map((mesh, index) => ({
    objectId: mesh.id ?? scene.objects[index]?.id ?? null,
    result: assessMeshGeometry({
      positions: mesh.positions,
      indices: mesh.indices,
      vertexCount: mesh.positions.length / 3,
      triangleCount: mesh.indices.length / 3
    }, {
      subjectId: mesh.id ?? scene.objects[index]?.id ?? null,
      sourceFormat: "parametric-scene"
    })
  }));
  const findings = checks.flatMap(({ objectId, result }) => result.findings.map(item => ({
    ...item, evidence: { ...(item.evidence ?? {}), objectId }, sourceDomain: result.domain
  })));
  if (!checks.length) findings.push({
    id: "parametric-scene.no-mesh-objects", category: "coverage", severity: "unknown", count: null,
    message: "A jelenet nem tartalmaz geometriai vizsgálatra átadható mesh objektumot."
  });
  const blocked = checks.some(item => item.result.status === "blocked");
  const incomplete = checks.some(item => item.result.status === "incomplete" || !item.result.coverage.complete);
  const warning = checks.some(item => item.result.status === "warning");
  const status = blocked ? "blocked" : incomplete || !checks.length ? "incomplete" : warning ? "warning" : "pass";
  return createAssessmentResult({
    assessmentId, generatedAt, domain: "geometry.parametric-scene",
    profileId: PARAMETRIC_SCENE_QUALITY_PROFILE_ID,
    source: { ...source, sceneId: scene.id, sceneSchemaVersion: scene.schemaVersion, objectCount: scene.objects.length },
    status,
    metrics: {
      objectCount: scene.objects.length, meshCount: asset.meshes.length,
      objects: checks.map(({ objectId, result }) => ({
        objectId, status: result.status, complete: result.coverage.complete,
        vertexCount: result.metrics.vertexCount, triangleCount: result.metrics.triangleCount,
        boundaryEdgeCount: result.metrics.boundaryEdgeCount, nonManifoldEdgeCount: result.metrics.nonManifoldEdgeCount
      }))
    },
    findings,
    coverage: {
      complete: checks.length > 0 && checks.every(item => item.result.coverage.complete),
      performed: ["parametric-scene.schema-validation", "parametric-asset-conversion", "mesh.topology-and-geometry"],
      skipped: checks.length ? [] : ["parametric-scene.empty"],
      unsupported: ["parametric-scene.self-intersections", "parametric-scene.wall-thickness", "parametric-scene.process-fit"]
    },
    limitations: [
      "A geometriai QA a Parametric Asset konverzió eredményét vizsgálja; nem módosítja a forrásjelenetet.",
      "A geometriai pass nem bizonyít gyárthatóságot, falvastagságot vagy önmetszésmentességet.",
      "A primitívek konverziójának minősége az M08 Parametric Asset adapter verziójától függ."
    ]
  });
}
