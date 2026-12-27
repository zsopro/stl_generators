/** M09.5 – Adapter-based exports; no machine-control protocol is implemented here. */
import { validateGenericAsset } from "../genericAssetCore.js";
import { exportGenericAssetToSTL } from "../stlGenericExporter.js";
import { exportGenericAssetTo3MF } from "../threeMFGenericExporter.js";
import { exportSvg } from "../vector/renderer.js";
import { createManufacturingJob } from "./manufacturingJob.js";
import { validateManufacturingPackage } from "./manufacturingValidation.js";
import { validateToolpathArtifact } from "./toolpathArtifactValidator.js";
import { normalizeOperation } from "../vector/operationModel.js";
import { postprocessGrblLaser } from "./postprocessors/grblLaserPostprocessor.js";
import { validateLaserGcodeArtifact } from "./postprocessors/grblGcodeValidator.js";
import { validateThreeMFBlob } from "../threeMFValidator.js";
import { parseSvgToVectorObjects } from "../vector/svgImport.js";
import { postprocessMarlinLaser } from "./postprocessors/marlinLaserPostprocessor.js";
import { decodeGrblRasterPayloads } from "./postprocessors/grblRasterDecoder.js";

export async function validateBinarySTLBlob(blob) {
  if (!(blob instanceof Blob)) throw new TypeError("STL readback validation requires a Blob.");
  const bytes=new Uint8Array(await blob.arrayBuffer());
  if(bytes.length<84)throw new Error("Binary STL is shorter than its 84-byte header.");
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),triangleCount=view.getUint32(80,true);
  if(!triangleCount)throw new Error("Binary STL contains no triangles.");
  const expected=84+triangleCount*50;
  if(!Number.isSafeInteger(expected)||bytes.length!==expected)throw new Error("Binary STL byte length does not match the triangle count.");
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let triangle=0;triangle<triangleCount;triangle++){
    const offset=84+triangle*50,values=[];
    for(let i=0;i<12;i++){const value=view.getFloat32(offset+i*4,true);if(!Number.isFinite(value))throw new Error("Binary STL contains a non-finite normal or vertex.");values.push(value);}
    const a=values.slice(3,6),b=values.slice(6,9),c=values.slice(9,12);
    const u=b.map((value,i)=>value-a[i]),v=c.map((value,i)=>value-a[i]);
    const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    if(Math.hypot(...cross)<=1e-12)throw new Error("Binary STL contains a degenerate triangle.");
    for(const point of [a,b,c])for(let axis=0;axis<3;axis++){min[axis]=Math.min(min[axis],point[axis]);max[axis]=Math.max(max[axis],point[axis]);}
  }
  return {valid:true,status:"validated",format:"binary-stl",triangleCount,bounds:{min,max},byteLength:bytes.length};
}

function safeName(value){return String(value||"manufacturing-job").normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g,"-").replace(/^-+|-+$/g,"")||"manufacturing-job";}
async function sha256(blob) {
  const subtle=globalThis.crypto?.subtle;
  if(!subtle)throw new Error("Az export hash-eléséhez Web Crypto támogatás szükséges.");
  const digest=await subtle.digest("SHA-256",await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,"0")).join("");
}
function textArtifact(content,filename,mimeType) {
  return {blob:new Blob([content],{type:mimeType}),content,filename,mimeType};
}
export async function exportManufacturingArtifact({job,machineProfile,materialProfile,payload={},format,postprocessorOptions={}}={}) {
  const validation=validateManufacturingPackage({job,machineProfile,materialProfile,payload});
  if(!validation.valid) {
    const error=new Error("A gyártási csomag nem exportálható: "+validation.errors.map(item=>item.message).join(" "));
    error.validation=validation;throw error;
  }
  const base=safeName(job.name||job.id);
  let result;
  if(job.process==="laser") {
    if(format==="toolpath.json") {
      const content=JSON.stringify({schemaVersion:1,jobId:job.id,source:job.source,machineProfile,
        materialProfile,operations:job.operations.flatMap(operation=>operation.objectIds.map(objectId=>{
        const sourceObject=payload.document.objects.find(item=>item.id===objectId);
        return {...operation,objectIds:[objectId],settings:normalizeOperation({...sourceObject.operation,...operation.settings})};
      })),toolpaths:payload.toolpaths,
        validation:{valid:true,warnings:validation.warnings}},null,2);
      result=textArtifact(content,`${base}.toolpath.json`,"application/json");
    } else if(format==="svg") {
      const content=exportSvg(payload.document);
      result=textArtifact(content,`${base}.svg`,"image/svg+xml");
    } else if(format==="grbl.gcode"||format==="marlin.gcode") {
      const isMarlin=format==="marlin.gcode";
      const generated=isMarlin
        ?postprocessMarlinLaser({job,document:payload.document,toolpaths:payload.toolpaths,machineProfile,sMax:postprocessorOptions.sMax??(machineProfile.postprocessor?.id==="marlin-laser-v1"?machineProfile.postprocessor.sMax:undefined),programName:job.name||base})
        :postprocessGrblLaser({job,document:payload.document,toolpaths:await decodeGrblRasterPayloads(payload.toolpaths),machineProfile,sMax:postprocessorOptions.sMax??(machineProfile.postprocessor?.id==="grbl-laser-v1"?machineProfile.postprocessor.sMax:undefined),programName:job.name||base});
      const readback=validateLaserGcodeArtifact(generated.content,{machineProfile,sMax:generated.metadata.sMax});
      if(!readback.valid)throw new Error((isMarlin?"Marlin":"GRBL")+" G-code read-back validation failed: "+readback.errors.map(item=>item.message).join(" "));
      result=textArtifact(generated.content,generated.filename,"text/x.gcode");
      result.metadata={...generated.metadata,readbackValidation:readback};
    } else throw new TypeError("M09: laser export supports svg, toolpath.json, grbl.gcode and marlin.gcode.");
  } else {
    validateGenericAsset(payload.asset);
    if(format==="stl")result=exportGenericAssetToSTL(payload.asset,{filename:`${base}.stl`});
    else if(format==="3mf")result=await exportGenericAssetTo3MF(payload.asset,{filename:`${base}.3mf`});
    else throw new TypeError("M09: 3D export supports stl and 3mf.");
  }
  let readbackValidation=null;
  if(job.process==="laser"&&format==="toolpath.json"){
    readbackValidation=await validateToolpathArtifact(result.blob);
    if(!readbackValidation.valid){
      const error=new Error("A visszaolvasott toolpath artifact nem érvényes: "+readbackValidation.errors.map(item=>item.message).join(" "));
      error.validation=readbackValidation;throw error;
    }
  }
  else if(job.process==="laser"&&format==="svg"){
    if(typeof globalThis.DOMParser==="function"){
      const parsed=parseSvgToVectorObjects(result.content,{layerId:"m09-export-readback"});
      if(!parsed.objects.length)throw new Error("Az SVG export readback nem tartalmaz szerkeszthető vektorobjektumot.");
      readbackValidation={valid:true,status:"validated",format:"svg",objectCount:parsed.objects.length};
    }else readbackValidation={valid:null,status:"deferred",format:"svg",reason:"DOMParser is unavailable in this runtime."};
  }
  else if(job.process==="3d-print"&&format==="stl"){
    readbackValidation=await validateBinarySTLBlob(result.blob);
  }
  else if(job.process==="3d-print"&&format==="3mf"){
    if(typeof globalThis.DOMParser==="function"){
      const summary=await validateThreeMFBlob(result.blob);
      readbackValidation={valid:true,status:"validated",format:"3mf",...summary};
    }else readbackValidation={valid:null,status:"deferred",format:"3mf",reason:"DOMParser is unavailable in this runtime."};
  }
  const artifact={format,filename:result.filename,sha256:await sha256(result.blob)};
  const recordedJob=createManufacturingJob({...job,artifacts:[...(job.artifacts||[]),artifact]});
  return {...result,artifact,job:recordedJob,metadata:{...(result.metadata||{}),process:job.process,format,jobId:job.id,
    sha256:artifact.sha256,validation:{valid:true,warnings:validation.warnings},readbackValidation:result.metadata?.readbackValidation??readbackValidation}};
}
