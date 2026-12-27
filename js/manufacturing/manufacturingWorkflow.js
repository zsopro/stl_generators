/** M09.6 – Orchestrates preflight, estimates and validated export without owning UI state. */
import { validateManufacturingPackage } from "./manufacturingValidation.js";
import { estimateLaserManufacturing, estimate3DPrintManufacturing } from "./manufacturingEstimates.js";
import { exportManufacturingArtifact } from "./manufacturingExport.js";
import { assessManufacturingReadiness } from "../../quality_assessment_engine/adapters/manufacturingAssessmentAdapter.js";

export function createManufacturingWorkflow() {
  function withAssessment(input,prepared) {
    const assessment=assessManufacturingReadiness({...input,prepared:{validation:prepared.validation,estimate:prepared.estimate}});
    return {...prepared,assessment};
  }
  async function prepare(input={}) {
    const validation=validateManufacturingPackage(input);
    if(!validation.valid)return withAssessment(input,{status:"blocked",readyForExport:false,validation,estimate:null,job:validation.job||input.job||null});
    try {
      const estimate=input.job.process==="laser"
        ?estimateLaserManufacturing({document:input.payload.document,toolpaths:input.payload.toolpaths,
          machineProfile:input.machineProfile,operations:input.job.operations})
        :estimate3DPrintManufacturing({asset:input.payload.asset,machineProfile:input.machineProfile,materialProfile:input.materialProfile,slicerEstimate:input.payload.slicerEstimate||null,sourceHash:input.payload.sourceHash});
      return withAssessment(input,{status:"ready",readyForExport:true,validation,estimate,job:validation.job});
    } catch(error) {
      const report={...validation,valid:false,errors:[...validation.errors,{code:"estimate.failed",message:error.message,severity:"error",sourceId:null}]};
      return withAssessment(input,{status:"blocked",readyForExport:false,validation:report,estimate:null,job:validation.job});
    }
  }
  async function exportArtifact(input={},format) {
    const prepared=await prepare(input);
    if(!prepared.readyForExport) {
      const error=new Error("A gyártási feladat nem exportálható: "+prepared.validation.errors.map(item=>item.message).join(" "));
      error.preflight=prepared;throw error;
    }
    const result=await exportManufacturingArtifact({...input,job:prepared.job,format});
    return {...result,preflight:prepared};
  }
  return Object.freeze({prepare,exportArtifact});
}
export const manufacturingWorkflow=createManufacturingWorkflow();
