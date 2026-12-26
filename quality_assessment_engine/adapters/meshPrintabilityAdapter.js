/** B – conservative printability preflight assembled from existing QAE adapters. */
import {assessMeshGeometry} from "./meshGeometryAdapter.js";
import {assessMeshSurfaceOrientation} from "./meshSurfaceOrientationAdapter.js";
import {assessMeshSelfIntersections} from "./meshSelfIntersectionAdapter.js";
import {assessMeshWallThickness} from "./meshWallThicknessAdapter.js";
import {createAssessmentResult} from "../core/assessmentResult.js";

export function assessMeshPrintability(mesh,{
 assessmentId,generatedAt,unit="unknown",minWallThickness=0.8,
 selfIntersectionOptions={},wallThicknessOptions={}
}={}){
 const checks=[
  assessMeshGeometry(mesh),
  assessMeshSurfaceOrientation(mesh),
  assessMeshSelfIntersections(mesh,selfIntersectionOptions),
  assessMeshWallThickness(mesh,{...wallThicknessOptions,minThickness:minWallThickness})
 ];
 const findings=checks.flatMap((check,index)=>check.findings.map(item=>({...item,sourceAssessment:check.domain,checkIndex:index})));
 const unitKnown=unit==="mm";
 if(!unitKnown)findings.push({id:"printability.unit-unconfirmed",category:"manufacturing",severity:"high",count:1,message:"A fizikai mértékegység nincs megerősítve; a falvastagsági küszöb nem értelmezhető megbízhatóan."});
 const incomplete=!unitKnown||checks.some(x=>x.status==="incomplete"||!x.coverage.complete);
 const blocked=checks.some(x=>x.status==="blocked");
 const warning=checks.some(x=>x.status==="warning")||!unitKnown;
 const status=blocked?"blocked":incomplete?"incomplete":warning?"warning":"pass";
 return createAssessmentResult({
  assessmentId,generatedAt,domain:"manufacturing.mesh.printability-preflight",
  profileId:"manufacturing.printability.preflight.v1",
  source:{unit,adapterCount:checks.length,checks:checks.map(x=>x.domain)},
  status,metrics:{
   unitConfirmed:unitKnown,minimumWallThickness:minWallThickness,
   geometryStatus:checks[0].status,orientationStatus:checks[1].status,
   selfIntersectionStatus:checks[2].status,wallThicknessStatus:checks[3].status,
   wallThicknessSamples:checks[3].metrics.validThicknessSamples,
   wallThicknessBelowThreshold:checks[3].metrics.belowThresholdCount
  },
  findings,coverage:{
   complete:checks.every(x=>x.coverage.complete)&&unitKnown,
   performed:["mesh-topology","surface-orientation","bounded-self-intersection","sampled-wall-thickness"],
   skipped:checks.flatMap(x=>x.coverage.skipped),
   unsupported:["slicer-wall-paths","overhang-support-analysis","printer-material-specific-process-window","nested-shell-containment","continuous-wall-thickness-map"]
  },
  limitations:[
   "Ez konzervatív előzetes ellenőrzés, nem gyártási engedély és nem slicer-szimuláció.",
   "A falvastagság vertex-normal mintavételezés; a nem talált ellenfelület hiányos eredményt ad.",
   "A nyomtathatóság a nyomtató, anyag, fúvóka, rétegmagasság és slicer beállításaitól is függ.",
   "Pass kizárólag a lefuttatott, teljes lefedettségű ellenőrzésekre vonatkozik."
  ]
 });
}
