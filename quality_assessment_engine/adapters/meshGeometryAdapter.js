/**
 * QAE Geometry adapter. A meglévő IMR elemzőt használja, nem duplikál topológiai algoritmust.
 */
import { analyzeMeshPatterns } from "../../js/intelligentMeshRepair/meshPatternAnalyzer.js";
import { createAssessmentResult } from "../core/assessmentResult.js";
export const MESH_GEOMETRY_PROFILE_ID="mesh.geometry.baseline.v1";
export const MESH_GEOMETRY_ADAPTER_ID="qae.adapter.mesh-pattern-analyzer.v1";
const METRIC_IDS=["mesh.vertices","mesh.triangles","topology.edges","topology.boundary-edges","topology.boundary-loops","topology.non-manifold-edges","topology.winding-conflicts","geometry.degenerate-faces","topology.duplicate-faces","topology.unused-vertices","topology.connected-components"];
function finding(id,category,severity,count,message,evidence={}) {
  return {id,category,severity,count,message,evidence:{...evidence},source:MESH_GEOMETRY_ADAPTER_ID};
}
function collectFindings(a) {
  const s=a.statistics,out=[];
  if(s.boundaryEdgeCount)out.push(finding("mesh.boundary-edges","topology","high",s.boundaryEdgeCount,"A háló nyitott határéleket tartalmaz; a zárt test követelménye nem teljesül.",{boundaryLoopCount:s.boundaryLoopCount,openOrBranchingBoundaryCount:s.openOrBranchingBoundaryCount}));
  if(s.nonManifoldEdgeCount)out.push(finding("mesh.non-manifold-edges","topology","critical",s.nonManifoldEdgeCount,"A háló nem-manifold éleket tartalmaz."));
  if(s.windingConflictCount)out.push(finding("mesh.winding-conflicts","topology","medium",s.windingConflictCount,"Közös élek irányítása nem konzisztens."));
  if(s.degenerateFaceCount)out.push(finding("mesh.degenerate-faces","geometry","high",s.degenerateFaceCount,"A háló degenerált háromszögeket tartalmaz."));
  if(s.duplicateFaceCount)out.push(finding("mesh.duplicate-faces","geometry","medium",s.duplicateFaceCount,"A háló ismétlődő háromszögeket tartalmaz."));
  if(s.unusedVertexCount)out.push(finding("mesh.unused-vertices","geometry","low",s.unusedVertexCount,"A háló nem hivatkozott csúcsokat tartalmaz."));
  if(s.connectedComponentCount>1)out.push(finding("mesh.disconnected-components","structure","info",s.connectedComponentCount,"A háló több független komponensből áll; ez szándékos alkatrész-elrendezés is lehet."));
  return out;
}
/** Determinisztikus alap Geometry QA. A bemeneti hálót nem módosítja. */
export function assessMeshGeometry(mesh,options={}) {
  const source={subjectId:options.subjectId??null,format:options.sourceFormat??null,vertexCount:Number.isInteger(mesh?.vertexCount)?mesh.vertexCount:null,triangleCount:Number.isInteger(mesh?.triangleCount)?mesh.triangleCount:null};
  let a;
  try { a=analyzeMeshPatterns(mesh,options.analysisOptions||{}); }
  catch(error) {
    return createAssessmentResult({assessmentId:options.assessmentId,generatedAt:options.generatedAt,domain:"geometry.mesh",profileId:options.profileId||MESH_GEOMETRY_PROFILE_ID,profileVersion:options.profileVersion||1,source,status:"incomplete",
      findings:[{id:"mesh.analysis-incomplete",category:"coverage",severity:"unknown",count:null,message:"A geometriai elemzés nem fejeződött be; ebből nem adható pozitív minősítés.",evidence:{reason:error instanceof Error?error.message:String(error)},source:MESH_GEOMETRY_ADAPTER_ID}],
      coverage:{complete:false,skipped:["mesh.geometry.topology"],unsupported:["geometry.self-intersections","geometry.shell-orientation","manufacturing.wall-thickness"]},
      limitations:["Az elemzés hibával megszakadt; az eredmény nem teljes."]});
  }
  const findings=collectFindings(a),s=a.statistics;
  return createAssessmentResult({assessmentId:options.assessmentId,generatedAt:options.generatedAt,domain:"geometry.mesh",profileId:options.profileId||MESH_GEOMETRY_PROFILE_ID,profileVersion:options.profileVersion||1,
    source:{...source,analyzer:"imr.mesh-pattern-analyzer",analyzerSchema:a.schemaVersion},
    status:findings.some(x=>x.severity==="critical")?"blocked":findings.some(x=>x.severity!=="info")?"warning":"pass",
    metrics:{vertexCount:a.source.vertexCount,triangleCount:a.source.triangleCount,edgeCount:s.edgeCount,boundaryEdgeCount:s.boundaryEdgeCount,boundaryLoopCount:s.boundaryLoopCount,openOrBranchingBoundaryCount:s.openOrBranchingBoundaryCount,nonManifoldEdgeCount:s.nonManifoldEdgeCount,windingConflictCount:s.windingConflictCount,degenerateFaceCount:s.degenerateFaceCount,duplicateFaceCount:s.duplicateFaceCount,unusedVertexCount:s.unusedVertexCount,connectedComponentCount:s.connectedComponentCount,surfaceArea:a.source.surfaceArea,bounds:a.source.bounds},
    findings,coverage:{complete:true,performed:METRIC_IDS,skipped:[],unsupported:["geometry.self-intersections","geometry.shell-orientation","geometry.thin-walls","manufacturing.wall-thickness","manufacturing.overhangs","manufacturing.printer-compatibility"]},
    limitations:["Ez az alap Geometry QA profil nem gyártási vagy nyomtathatósági minősítés.","A több összefüggő komponens önmagában nem hiba; a komponensszám tájékoztató adat.","Kalibrált profil hiányában pontszám nem készül."]});
}
