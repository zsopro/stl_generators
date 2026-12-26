/** Mesh Repair futás előtte/utána Geometry QA-ja a közös QAE adapterekkel. */
import { assessMeshGeometry } from "./meshGeometryAdapter.js";
import { assessMeshGeometryDetail } from "./meshGeometryDetailAdapter.js";
import { assessMeshSurfaceOrientation } from "./meshSurfaceOrientationAdapter.js";
import { assessMeshSelfIntersections } from "./meshSelfIntersectionAdapter.js";
import { compareAssessments } from "../results/assessmentComparison.js";

/** A forrás és jelölt hálót értékeli; nem alkalmaz jelöltet és nem módosít bemenetet. */
export function assessMeshRepairRun({sourceMesh,candidateMesh,options={}}={}){
 const common={subjectId:options.subjectId,sourceFormat:options.sourceFormat};
 const before=assessMeshGeometry(sourceMesh,{...options,assessmentId:options.beforeAssessmentId,...common});
 const after=assessMeshGeometry(candidateMesh,{...options,assessmentId:options.afterAssessmentId,...common});
 const detailBefore=assessMeshGeometryDetail(sourceMesh,{assessmentId:options.beforeDetailAssessmentId,...common});
 const detailAfter=assessMeshGeometryDetail(candidateMesh,{assessmentId:options.afterDetailAssessmentId,...common});
 const orientationBefore=assessMeshSurfaceOrientation(sourceMesh,{assessmentId:options.beforeOrientationAssessmentId});
 const orientationAfter=assessMeshSurfaceOrientation(candidateMesh,{assessmentId:options.afterOrientationAssessmentId});
 const selfIntersectionBefore=assessMeshSelfIntersections(sourceMesh,{assessmentId:options.beforeSelfIntersectionAssessmentId,...options.selfIntersectionOptions});
 const selfIntersectionAfter=assessMeshSelfIntersections(candidateMesh,{assessmentId:options.afterSelfIntersectionAssessmentId,...options.selfIntersectionOptions});
 return {schemaVersion:"qae-mesh-repair-assessment-v3",before,after,comparison:compareAssessments(before,after),
  detailBefore,detailAfter,detailComparison:compareAssessments(detailBefore,detailAfter),
  orientationBefore,orientationAfter,orientationComparison:compareAssessments(orientationBefore,orientationAfter),
  selfIntersectionBefore,selfIntersectionAfter,selfIntersectionComparison:compareAssessments(selfIntersectionBefore,selfIntersectionAfter),
  authoritativeRepairVerification:false,
  note:"A QAE összehasonlítása nem engedélyezi a javítás alkalmazását és nem helyettesíti az Intelligent Mesh Repair független verifierét."};
}
