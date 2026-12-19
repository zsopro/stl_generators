/** M09.4 – Transparent, explicitly approximate manufacturing estimates. */
import { estimateOperation } from "../vector/operationModel.js";
import { measureToolpathResult } from "../vector/toolpathMetrics.js";
import { validateClosedTriangleMesh } from "../parametric3d/geometryValidation.js";

export function estimateLaserManufacturing({document,toolpaths,machineProfile,operations=[]}={}) {
  if(!document||!Array.isArray(document.objects)||!toolpaths)throw new TypeError("M09: Vector Document and toolpath result are required for laser estimates.");
  const objects=new Map(document.objects.map(object=>[object.id,object]));
  let processSeconds=0,processPathMm=0;
  for(const operation of operations)for(const id of operation.objectIds||[]) {
    const object=objects.get(id);if(!object)continue;
    const estimate=estimateOperation(object,{...object.operation,...operation.settings});
    processSeconds+=estimate.estimatedSeconds;processPathMm+=estimate.pathMm;
  }
  const metrics=measureToolpathResult(toolpaths);
  const rapidSpeed=Number(machineProfile?.rapidSpeedMmPerMin);
  if(!Number.isFinite(rapidSpeed)||rapidSpeed<=0)throw new TypeError("M09: explicit rapidSpeedMmPerMin is required for laser travel-time estimates.");
  const travelSeconds=metrics.travelDistanceMm/rapidSpeed*60;
  return {process:"laser",estimatedTimeSeconds:Math.ceil(processSeconds+travelSeconds),
    processSeconds:Math.ceil(processSeconds),travelSeconds:+travelSeconds.toFixed(2),
    pathLengthMm:metrics.totalPathLengthMm,estimatedProcessLengthMm:+processPathMm.toFixed(2),
    travelDistanceMm:metrics.travelDistanceMm,method:"operation-model path estimate plus rapid-travel distance",
    confidence:"approximate",caveats:["Acceleration, deceleration, cornering, controller look-ahead and material-specific thermal behavior are not modeled.","The estimate is not a machine-reported runtime."]};
}

export function estimate3DPrintManufacturing({asset,machineProfile,materialProfile}={}) {
  if(!asset||!Array.isArray(asset.meshes)||!asset.meshes.length)throw new TypeError("M09: Generic Asset is required for 3D estimates.");
  let volumeMm3=0;
  for(const mesh of asset.meshes)volumeMm3+=validateClosedTriangleMesh(mesh).volumeMm3;
  const density=Number(materialProfile?.densityGPerCm3),diameter=Number(materialProfile?.filamentDiameterMm);
  const massG=Number.isFinite(density)&&density>0?volumeMm3*density/1000:null;
  const filamentCrossSection=Number.isFinite(diameter)&&diameter>0?Math.PI*(diameter/2)**2:null;
  const filamentLengthMm=filamentCrossSection?volumeMm3/filamentCrossSection:null;
  const flow=Number(machineProfile?.maxVolumetricFlowMm3PerSec);
  const timeLowerBoundSeconds=Number.isFinite(flow)&&flow>0?volumeMm3/flow:null;
  return {process:"3d-print",solidVolumeMm3:+volumeMm3.toFixed(3),
    estimatedMaterialMassG:massG==null?null:+massG.toFixed(3),
    estimatedFilamentLengthMm:filamentLengthMm==null?null:+filamentLengthMm.toFixed(1),
    estimatedTimeLowerBoundSeconds:timeLowerBoundSeconds==null?null:Math.ceil(timeLowerBoundSeconds),
    method:"sum of independently validated closed-mesh volumes",
    confidence:"geometry-only lower-bound",
    caveats:["Volume is solid geometry only; infill, walls, supports, purge, brim and waste are excluded.","Filament length assumes 100% solid volume and the profile filament diameter.","Volumetric-flow time is a theoretical lower bound, not a slicer time estimate.","Overlapping meshes may cause summed volume to overestimate the final fused part."]};
}
