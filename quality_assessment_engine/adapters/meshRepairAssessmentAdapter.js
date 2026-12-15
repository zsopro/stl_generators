/** Mesh Repair futás előtte/utána Geometry QA-ja a közös QAE adapterrel. */
import { assessMeshGeometry } from "./meshGeometryAdapter.js";
import { compareAssessments } from "../results/assessmentComparison.js";

/**
 * A forrás és a jelölt hálót külön értékeli; nem alkalmazza a candidate-et,
 * nem módosítja egyik bemenetet sem, és nem helyettesíti az IMR verifierét.
 */
export function assessMeshRepairRun({sourceMesh,candidateMesh,options={}}={}) {
  const before=assessMeshGeometry(sourceMesh,{
    ...options,assessmentId:options.beforeAssessmentId,subjectId:options.subjectId,
    sourceFormat:options.sourceFormat
  });
  const after=assessMeshGeometry(candidateMesh,{
    ...options,assessmentId:options.afterAssessmentId,subjectId:options.subjectId,
    sourceFormat:options.sourceFormat
  });
  return {
    schemaVersion:"qae-mesh-repair-assessment-v1",
    before,after,
    comparison:compareAssessments(before,after),
    authoritativeRepairVerification:false,
    note:"A QAE összehasonlítása nem engedélyezi a javítás alkalmazását és nem helyettesíti az Intelligent Mesh Repair független verifierét."
  };
}
