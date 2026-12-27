import test from "node:test";
import assert from "node:assert/strict";
import {createDocument} from "../js/vector/document.js";
import {createGenericAssetFromMesh} from "../js/genericAssetCore.js";
import {normalizeLaserMachineProfile,normalizePrinterMachineProfile,normalizeMaterialProfile} from "../js/manufacturing/manufacturingProfiles.js";
import {createManufacturingJob,serializeManufacturingJob,parseManufacturingJob} from "../js/manufacturing/manufacturingJob.js";
import {validateManufacturingPackage} from "../js/manufacturing/manufacturingValidation.js";
import {estimateLaserManufacturing,estimate3DPrintManufacturing} from "../js/manufacturing/manufacturingEstimates.js";
import {exportManufacturingArtifact,validateBinarySTLBlob} from "../js/manufacturing/manufacturingExport.js";

const hashA="a".repeat(64),hashB="b".repeat(64);
const laserMachine=()=>normalizeLaserMachineProfile({id:"laser-a",version:"1",type:"laser",name:"Test laser",
  workAreaMm:{width:400,height:300},maxSpeedMmPerMin:1200,rapidSpeedMmPerMin:3000,
  minPowerPercent:0,maxPowerPercent:80,maxPasses:8,supportedModes:["cut","line","fill","image"]});
const laserMaterial=()=>normalizeMaterialProfile({id:"plywood-3",version:"2",type:"laser-material",name:"Plywood",thicknessMm:3,maxPowerPercent:70});
const printer=()=>normalizePrinterMachineProfile({id:"printer-a",version:"1",type:"3d-printer",name:"Test printer",
  buildVolumeMm:{x:200,y:200,z:200},nozzleDiameterMm:.4,layerHeightMm:{min:.08,max:.32},maxVolumetricFlowMm3PerSec:10});
const filament=()=>normalizeMaterialProfile({id:"pla-white",version:"1",type:"filament",name:"PLA white",filamentDiameterMm:1.75,densityGPerCm3:1.24});
function laserDocument(){
  const doc=createDocument();doc.width=100;doc.height=80;
  doc.objects=[{id:"cut-1",type:"rect",x:10,y:10,w:20,h:10,visible:true,operation:{mode:"cut",speed:500,power:40,passes:1,frequency:20000,lineInterval:.1}}];
  return doc;
}
const laserToolpaths={paths:[{objectId:"cut-1",mode:"cut",pass:1,closed:true,points:[{x:10,y:10},{x:30,y:10},{x:30,y:20},{x:10,y:20}]}],rasters:[]};
function laserJob(){
  return createManufacturingJob({id:"job-laser-1",name:"Plywood panel",process:"laser",createdAt:"2026-12-19T10:00:00.000Z",
    source:{type:"vector-document",id:"vector-1",version:9,hash:hashA},
    machineProfile:{id:"laser-a",version:"1"},materialProfile:{id:"plywood-3",version:"2"},
    operations:[{id:"op-cut",type:"laser-cut",objectIds:["cut-1"],settings:{speed:500,power:40,passes:1}}]});
}
const tetraMesh={id:"tetra",name:"Tetra",positions:[0,0,0,1,0,0,0,1,0,0,0,1],indices:[0,2,1,0,1,3,0,3,2,1,2,3]};
function printAsset(){return createGenericAssetFromMesh(tetraMesh,{id:"asset-tetra",name:"Tetra",source:{type:"test"}});}
function printJob(){
  return createManufacturingJob({id:"job-print-1",name:"Tetra print",process:"3d-print",createdAt:"2026-12-19T10:00:00.000Z",
    source:{type:"generic-asset",id:"asset-tetra",version:1,hash:hashB},
    machineProfile:{id:"printer-a",version:"1"},materialProfile:{id:"pla-white",version:"1"},
    operations:[{id:"op-print",type:"3d-print",objectIds:["tetra"],settings:{layerHeightMm:.2}}]});
}

test("M09 machine and material profiles require explicit, bounded values",()=>{
  assert.equal(laserMachine().workAreaMm.width,400);
  assert.equal(printer().layerHeightMm.max,.32);
  assert.equal(filament().densityGPerCm3,1.24);
  const configuredGrbl=normalizeLaserMachineProfile({...laserMachine(),postprocessor:{id:"grbl-laser-v1",sMax:1000}});
  assert.deepEqual(configuredGrbl.postprocessor,{id:"grbl-laser-v1",sMax:1000,dynamicLaserMode:false});
  const configuredGrblRaster=normalizeLaserMachineProfile({...laserMachine(),postprocessor:{id:"grbl-laser-v1",sMax:1000,dynamicLaserMode:true}});
  assert.deepEqual(configuredGrblRaster.postprocessor,{id:"grbl-laser-v1",sMax:1000,dynamicLaserMode:true});
  assert.throws(()=>normalizeLaserMachineProfile({...laserMachine(),postprocessor:{id:"grbl-laser-v1",sMax:0}}),/S maximum/);
  assert.throws(()=>normalizeLaserMachineProfile({type:"laser",id:"x",version:"1",name:"bad",workAreaMm:{width:0,height:20}}),/positive/);
  assert.throws(()=>normalizePrinterMachineProfile({type:"3d-printer",id:"x",version:"1",name:"bad",buildVolumeMm:{x:20,y:20,z:20},nozzleDiameterMm:.4,layerHeightMm:{min:.3,max:.1}}),/maximum layer/);
});

test("Manufacturing Job v1 round-trips and rejects missing source hashes",()=>{
  const job=laserJob(),serialized=serializeManufacturingJob(job),parsed=parseManufacturingJob(serialized);
  assert.equal(parsed.schemaVersion,1);
  assert.equal(parsed.source.hash,hashA);
  assert.equal(parsed.operations[0].objectIds[0],"cut-1");
  assert.throws(()=>createManufacturingJob({...job,source:{...job.source,hash:"bad"}}),/SHA-256/);
});

test("laser validation enforces machine limits and validates the toolpath",()=>{
  const job=laserJob(),document=laserDocument(),profiles={machineProfile:laserMachine(),materialProfile:laserMaterial()};
  const good=validateManufacturingPackage({job,...profiles,payload:{document,toolpaths:laserToolpaths,sourceHash:hashA,operatorSafetyConfirmation:{enclosureClosed:true,exhaustActive:true,materialVerified:true,fireWatchReady:true}}});
  assert.equal(good.valid,true,good.errors.map(item=>item.message).join("; "));
  const limited=normalizeLaserMachineProfile({...profiles.machineProfile,maxSpeedMmPerMin:300});
  const bad=validateManufacturingPackage({job,machineProfile:limited,materialProfile:profiles.materialProfile,
    payload:{document,toolpaths:laserToolpaths,sourceHash:hashA,operatorSafetyConfirmation:{enclosureClosed:true,exhaustActive:true,materialVerified:true,fireWatchReady:true}}});
  assert.equal(bad.valid,false);
  assert.ok(bad.errors.some(item=>item.code==="laser.speed-limit"));
});

test("3D validation checks closed meshes, build volume and source provenance",()=>{
  const job=printJob(),asset=printAsset();
  const good=validateManufacturingPackage({job,machineProfile:printer(),materialProfile:filament(),payload:{asset,sourceHash:hashB}});
  assert.equal(good.valid,true,good.errors.map(item=>item.message).join("; "));
  const wrongHash=validateManufacturingPackage({job,machineProfile:printer(),materialProfile:filament(),payload:{asset,sourceHash:hashA}});
  assert.ok(wrongHash.errors.some(item=>item.code==="source.hash-mismatch"));
  const tiny=normalizePrinterMachineProfile({...printer(),buildVolumeMm:{x:.5,y:.5,z:.5}});
  const tooLarge=validateManufacturingPackage({job,machineProfile:tiny,materialProfile:filament(),payload:{asset,sourceHash:hashB}});
  assert.ok(tooLarge.errors.some(item=>item.code==="printer.build-volume"));
});

test("M09 estimates expose methods and do not claim exact slicer time",()=>{
  const laser=estimateLaserManufacturing({document:laserDocument(),toolpaths:laserToolpaths,machineProfile:laserMachine(),operations:laserJob().operations});
  assert.ok(laser.estimatedTimeSeconds>0);
  assert.equal(laser.confidence,"approximate");
  const print=estimate3DPrintManufacturing({asset:printAsset(),machineProfile:printer(),materialProfile:filament()});
  assert.ok(print.solidVolumeMm3>0);
  assert.ok(print.estimatedMaterialMassG>0);
  assert.ok(print.estimatedTimeLowerBoundSeconds>0);
  assert.equal(print.confidence,"geometry-only lower-bound");
});

test("M09 export adapter refuses invalid jobs and exports validated laser/3D artifacts",async()=>{
  const laser=await exportManufacturingArtifact({job:laserJob(),machineProfile:laserMachine(),materialProfile:laserMaterial(),
    payload:{document:laserDocument(),toolpaths:laserToolpaths,sourceHash:hashA,operatorSafetyConfirmation:{enclosureClosed:true,exhaustActive:true,materialVerified:true,fireWatchReady:true}},format:"toolpath.json"});
  assert.equal(laser.filename,"Plywood-panel.toolpath.json");
  assert.ok(laser.blob.size>0);
  assert.match(laser.artifact.sha256,/^[a-f0-9]{64}$/);
  assert.equal(laser.job.artifacts.length,1);
  assert.equal(laser.metadata.readbackValidation.valid,true);
  assert.equal(laser.metadata.readbackValidation.pathCount,1);
  const print=await exportManufacturingArtifact({job:printJob(),machineProfile:printer(),materialProfile:filament(),
    payload:{asset:printAsset(),sourceHash:hashB},format:"stl"});
  assert.equal(print.filename,"Tetra-print.stl");
  assert.ok(print.blob.size>84);
  assert.equal(print.metadata.readbackValidation.valid,true);
  assert.equal(print.metadata.readbackValidation.format,"binary-stl");
  assert.match(print.artifact.sha256,/^[a-f0-9]{64}$/);
  await assert.rejects(()=>exportManufacturingArtifact({job:printJob(),machineProfile:printer(),materialProfile:filament(),
    payload:{asset:printAsset(),sourceHash:hashB},format:"gcode"}),/supports stl and 3mf/);
});

test("M09 exports SVG and 3MF through the shared adapters",async()=>{
  const svg=await exportManufacturingArtifact({job:laserJob(),machineProfile:laserMachine(),materialProfile:laserMaterial(),
    payload:{document:laserDocument(),toolpaths:laserToolpaths,sourceHash:hashA,operatorSafetyConfirmation:{enclosureClosed:true,exhaustActive:true,materialVerified:true,fireWatchReady:true}},format:"svg"});
  assert.match(svg.content,/<svg/i);
  assert.equal(svg.mimeType,"image/svg+xml");
  const threeMf=await exportManufacturingArtifact({job:printJob(),machineProfile:printer(),materialProfile:filament(),
    payload:{asset:printAsset(),sourceHash:hashB},format:"3mf"});
  assert.ok(threeMf.blob.size>100);
  assert.equal(threeMf.filename,"Tetra-print.3mf");
  assert.match(threeMf.artifact.sha256,/^[a-f0-9]{64}$/);
  if(typeof globalThis.DOMParser==="function")assert.equal(threeMf.metadata.readbackValidation.valid,true);
  else assert.equal(threeMf.metadata.readbackValidation.status,"deferred");
});

import {createManufacturingWorkflow} from "../js/manufacturing/manufacturingWorkflow.js";
test("M09 workflow blocks invalid packages and prepares valid jobs before export",async()=>{
  const workflow=createManufacturingWorkflow();
  const input={job:printJob(),machineProfile:printer(),materialProfile:filament(),payload:{asset:printAsset(),sourceHash:hashB}};
  const prepared=await workflow.prepare(input);
  assert.equal(prepared.status,"ready");
  assert.equal(prepared.readyForExport,true);
  assert.equal(prepared.estimate.process,"3d-print");
  assert.equal(prepared.assessment.domain,"manufacturing.readiness");
  assert.equal(prepared.assessment.metrics.validationValid,true);
  assert.equal(prepared.assessment.coverage.complete,true);
  assert.equal(prepared.assessment.metrics.estimateConfidence,"geometry-only lower-bound");
  const invalid=await workflow.prepare({...input,payload:{asset:printAsset(),sourceHash:hashA}});
  assert.equal(invalid.status,"blocked");
  assert.equal(invalid.assessment.status,"blocked");
  assert.equal(invalid.assessment.metrics.validationValid,false);
  await assert.rejects(()=>workflow.exportArtifact({...input,payload:{asset:printAsset(),sourceHash:hashA}},"stl"),/nem exportálható/);
});

test("M04 is integrated into the laser preflight path as well",async()=>{
  const workflow=createManufacturingWorkflow();
  const input={job:laserJob(),machineProfile:laserMachine(),materialProfile:laserMaterial(),payload:{document:laserDocument(),toolpaths:laserToolpaths,sourceHash:hashA,operatorSafetyConfirmation:{enclosureClosed:true,exhaustActive:true,materialVerified:true,fireWatchReady:true}}};
  const prepared=await workflow.prepare(input);
  assert.equal(prepared.status,"ready");
  assert.equal(prepared.assessment.domain,"manufacturing.readiness");
  assert.equal(prepared.assessment.source.process,"laser");
  assert.equal(prepared.assessment.metrics.validationValid,true);
  assert.equal(prepared.assessment.metrics.estimateConfidence,"approximate");
  assert.equal(prepared.assessment.coverage.complete,true);
});

test("laser manufacturing validation fails closed without all operator safety confirmations",()=>{
 const job=laserJob(),document=laserDocument(),profiles={machineProfile:laserMachine(),materialProfile:laserMaterial()};
 const base={document,toolpaths:laserToolpaths,sourceHash:hashA};
 const missing=validateManufacturingPackage({job,...profiles,payload:base});
 assert.equal(missing.valid,false);
 assert.equal(missing.errors.filter(item=>item.code==="laser.safety-confirmation-required").length,4);
 const partial=validateManufacturingPackage({job,...profiles,payload:{...base,operatorSafetyConfirmation:{enclosureClosed:true,exhaustActive:true,materialVerified:true,fireWatchReady:false}}});
 assert.equal(partial.errors.filter(item=>item.code==="laser.safety-confirmation-required").length,1);
});

test("M09 GRBL G-code export runs only after laser preflight and records controller scaling",async()=>{
 const result=await exportManufacturingArtifact({job:laserJob(),machineProfile:laserMachine(),materialProfile:laserMaterial(),
  payload:{document:laserDocument(),toolpaths:laserToolpaths,sourceHash:hashA,operatorSafetyConfirmation:{enclosureClosed:true,exhaustActive:true,materialVerified:true,fireWatchReady:true}},
  format:"grbl.gcode",postprocessorOptions:{sMax:1000}});
 assert.equal(result.filename,"Plywood-panel.gcode");
 assert.match(result.content,/G21\nG90\nG17\nG94\nM5/);
 assert.match(result.content,/M3 S400/);
 assert.equal(result.metadata.postprocessor,"grbl-laser-v1");
 assert.equal(result.metadata.sMax,1000);
 assert.equal(result.metadata.readbackValidation.valid,true);
 assert.equal(result.metadata.readbackValidation.laserOffAtEnd,true);
 await assert.rejects(()=>exportManufacturingArtifact({job:laserJob(),machineProfile:laserMachine(),materialProfile:laserMaterial(),
  payload:{document:laserDocument(),toolpaths:laserToolpaths,sourceHash:hashA},format:"grbl.gcode",postprocessorOptions:{sMax:1000}}),/nem exportálható/);
});

test("M09 GRBL export can use an explicitly configured machine-profile S range",async()=>{
 const configured=normalizeLaserMachineProfile({...laserMachine(),postprocessor:{id:"grbl-laser-v1",sMax:500}});
 const result=await exportManufacturingArtifact({job:laserJob(),machineProfile:configured,materialProfile:laserMaterial(),
  payload:{document:laserDocument(),toolpaths:laserToolpaths,sourceHash:hashA,operatorSafetyConfirmation:{enclosureClosed:true,exhaustActive:true,materialVerified:true,fireWatchReady:true}},
  format:"grbl.gcode"});
 assert.match(result.content,/M3 S200/);
 assert.equal(result.metadata.sMax,500);
});

test("M09 Marlin G-code export passes shared read-back validation and records the selected adapter",async()=>{
 const configured=normalizeLaserMachineProfile({...laserMachine(),postprocessor:{id:"marlin-laser-v1",sMax:1000}});
 const result=await exportManufacturingArtifact({job:laserJob(),machineProfile:configured,materialProfile:laserMaterial(),
  payload:{document:laserDocument(),toolpaths:laserToolpaths,sourceHash:hashA,operatorSafetyConfirmation:{enclosureClosed:true,exhaustActive:true,materialVerified:true,fireWatchReady:true}},
  format:"marlin.gcode"});
 assert.equal(result.metadata.postprocessor,"marlin-laser-v1");
 assert.equal(result.metadata.readbackValidation.valid,true);
 assert.equal(result.metadata.readbackValidation.postprocessor,"marlin-laser-v1");
});

test("M09 GRBL raster export decodes pixels, emits dynamic scanlines and passes artifact read-back",async()=>{
 const machineProfile=normalizeLaserMachineProfile({...laserMachine(),postprocessor:{id:"grbl-laser-v1",sMax:1000,dynamicLaserMode:true}});
 const job={...laserJob(),operations:[{objectIds:["image-1"],settings:{mode:"image",speed:600,power:40,passes:1,frequency:20000,lineInterval:1,direction:"both"}}]};
 const document={...laserDocument(),objects:[{id:"image-1",name:"Raster logo",operation:{mode:"image",speed:600,power:40,passes:1,frequency:20000,lineInterval:1,direction:"both"}}]};
 const toolpaths={paths:[],rasters:[{objectId:"image-1",width:2,height:2,pixels:new Uint8Array([0,255,255,0]),dataUrl:"data:image/png;base64,AA==",x:10,y:10,w:4,h:2,speed:600,power:40,passes:1,direction:"both"}]};
 const result=await exportManufacturingArtifact({job,machineProfile,materialProfile:laserMaterial(),
  payload:{document,toolpaths,sourceHash:hashA,operatorSafetyConfirmation:{enclosureClosed:true,exhaustActive:true,materialVerified:true,fireWatchReady:true}},
  format:"grbl.gcode"});
 assert.equal(result.metadata.rasterCount,1);
 assert.equal(result.metadata.rasterScanLines,2);
 assert.equal(result.metadata.readbackValidation.valid,true);
 assert.equal(result.metadata.readbackValidation.postprocessor,"grbl-laser-v1");
});

test("M09 binary STL readback validates triangle structure and rejects truncation/degeneracy",async()=>{
 const bytes=new ArrayBuffer(134),view=new DataView(bytes);view.setUint32(80,1,true);
 [0,0,1,0,0,0,10,0,0,0,10,0].forEach((value,index)=>view.setFloat32(84+index*4,value,true));
 view.setUint16(132,0,true);
 const valid=await validateBinarySTLBlob(new Blob([bytes]));
 assert.equal(valid.valid,true);assert.equal(valid.triangleCount,1);
 await assert.rejects(()=>validateBinarySTLBlob(new Blob([new Uint8Array(20)])),/84-byte/);
 const degenerate=new ArrayBuffer(134),degenerateView=new DataView(degenerate);degenerateView.setUint32(80,1,true);
 await assert.rejects(()=>validateBinarySTLBlob(new Blob([degenerate])),/degenerate/);
});

test("M09 laser preflight blocks raster power above material limits and malformed/out-of-bounds extents",()=>{
 const job={...laserJob(),operations:[{objectIds:["image-1"],settings:{mode:"image",speed:600,power:40,passes:1,frequency:20000,lineInterval:1,direction:"both"}}]};
 const document={...laserDocument(),objects:[{id:"image-1",name:"Raster",operation:{mode:"image",speed:600,power:40,passes:1,frequency:20000,lineInterval:1,direction:"both"}}]};
 const raster={objectId:"image-1",width:2,height:2,dataUrl:"data:image/png;base64,AA==",x:395,y:10,w:10,h:2,speed:600,power:60,passes:1,direction:"both"};
 const payload={document,toolpaths:{paths:[],rasters:[raster]},sourceHash:hashA,operatorSafetyConfirmation:{enclosureClosed:true,exhaustActive:true,materialVerified:true,fireWatchReady:true}};
 const result=validateManufacturingPackage({job,machineProfile:laserMachine(),materialProfile:{...laserMaterial(),maxPowerPercent:30},payload});
 assert.equal(result.valid,false);
 assert.ok(result.errors.some(item=>item.code==="laser.raster-power-limit"));
 assert.ok(result.errors.some(item=>item.code==="laser.raster-out-of-bounds"));
 const malformed=validateManufacturingPackage({job,machineProfile:laserMachine(),materialProfile:laserMaterial(),payload:{...payload,toolpaths:{paths:[],rasters:[{...raster,x:"not-a-number",power:40}]}}});
 assert.ok(malformed.errors.some(item=>item.code==="laser.raster-bounds-invalid"));
});
