/**
 * M8 – Portré dombormű QAE adapter.
 * A geometriai motort újrahasználja; nem duplikál mesh-validációt és nem ad
 * kalibrálatlan 1–10 pontszámot. A QAE eredmény csak műszaki állapotjelentés.
 */
import { createAssessmentResult } from "../../quality_assessment_engine/core/assessmentResult.js";
import { validatePortraitMesh } from "../core/portraitReliefMeshBuilder.js";

export const PORTRAIT_RELIEF_PROFILE_ID = "portrait-relief.geometry.v1";
export const PORTRAIT_RELIEF_ADAPTER_ID = "qae.adapter.portrait-relief.v1";

function finding(id, severity, message, evidence = {}) {
  return { id, category: "geometry", severity, count: null, message, evidence, source: PORTRAIT_RELIEF_ADAPTER_ID };
}

/**
 * A relief és opcionális keret külön hálóként kerül vizsgálatra.
 * A különálló, zárt komponensek elfogadhatók; Boolean-uniót ez az adapter nem végez.
 */
export function assessPortraitRelief({ reliefMesh, frameMesh = null, frameProfileMesh = null, source = {}, generatedAt } = {}) {
  if (!reliefMesh) throw new TypeError("A portré relief háló kötelező a minőségértékeléshez.");
  const parts = [
    ["relief", "Portré dombormű", reliefMesh],
    ...(frameMesh ? [["frame", "Keret", frameMesh]] : []),
    ...(frameProfileMesh ? [["frame-profile", "Keret díszítőprofil", frameProfileMesh]] : [])
  ];
  const findings = [], metrics = {}, performed = [];
  let blocked = false, warning = false;
  for (const [id, label, mesh] of parts) {
    const result = validatePortraitMesh(mesh);
    metrics[id] = {
      valid: result.valid,
      vertexCount: result.vertexCount,
      triangleCount: result.triangleCount,
      edgeCount: result.edgeCount ?? null,
      boundaryEdges: result.boundaryEdges ?? null,
      nonManifoldEdges: result.nonManifoldEdges ?? null,
      degenerateTriangles: result.degenerateTriangles ?? null
    };
    performed.push(`portrait.mesh.${id}.topology`);
    if (!result.valid) {
      blocked = true;
      findings.push(finding(`portrait.mesh.${id}.invalid`, "critical",
        `${label}: a háló nem felel meg a zárt, érvényes geometria követelményeinek.`,
        { errors: result.errors, validation: metrics[id] }));
    }
  }
  if (parts.length > 1) {
    warning = true;
    findings.push(finding("portrait.mesh.separate-components", "info",
      "A dombormű, a keret és a díszítőprofil külön hálóként szerepel. Ez önmagában nem hiba; az egyesítés és az érintkezés ellenőrzése külön feladat.",
      { componentCount: parts.length }));
  }
  if (!findings.length) findings.push(finding("portrait.mesh.valid", "info",
    "A vizsgált hálókomponensek topológiai ellenőrzése sikeres."));
  return createAssessmentResult({
    domain: "geometry.portrait-relief",
    profileId: PORTRAIT_RELIEF_PROFILE_ID,
    profileVersion: 1,
    generatedAt,
    source: { ...source, adapter: PORTRAIT_RELIEF_ADAPTER_ID, componentCount: parts.length },
    status: blocked ? "blocked" : warning ? "warning" : "pass",
    metrics,
    findings,
    coverage: {
      complete: !blocked,
      performed,
      skipped: [],
      unsupported: [
        "portrait.semantic-detail-preservation",
        "portrait.visual-likeness",
        "manufacturing.wall-thickness",
        "manufacturing.overhangs",
        "manufacturing.printer-profile-compatibility",
        "mesh.boolean-union",
        "mesh.self-intersections"
      ]
    },
    limitations: [
      "Ez az értékelés geometriai/topológiai ellenőrzés, nem vizuális portréminőség vagy nyomtathatósági tanúsítvány.",
      "Kalibrált, valós nyomtatási mintákon validált pontozási profil hiányában 1–10 minőségi pontszám nem készül.",
      "A különálló zárt komponensek nem bizonyítják, hogy a keret és a dombormű fizikailag megfelelően kapcsolódik."
    ]
  });
}
