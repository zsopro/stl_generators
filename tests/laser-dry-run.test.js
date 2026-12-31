import test from "node:test";
import assert from "node:assert/strict";
import {createDocument} from "../js/vector/document.js";
import {generateToolpaths} from "../js/vector/toolpathGenerator.js";
import {normalizeLaserMachineProfile,normalizeMaterialProfile} from "../js/manufacturing/manufacturingProfiles.js";
import {createManufacturingJob} from "../js/manufacturing/manufacturingJob.js";
import {exportManufacturingArtifact} from "../js/manufacturing/manufacturingExport.js";
import {createLaserDryRun} from "../js/manufacturing/postprocessors/laserDryRun.js";
import {validateLaserGcodeArtifact} from "../js/manufacturing/postprocessors/grblGcodeValidator.js";
const hash="a".repeat(64);
const machine=postprocessor=>normalizeLaserMachineProfile({id:"m",version:"1",type:"laser",name:"M",workAreaMm:{width:400,height:300},maxSpeedMmPerMin:1200,rapidSpeedMmPerMin:3000,maxPowerPercent:80,maxPasses:8,supportedModes:["cut","line","fill","image"],postprocessor});
const grbl=()=>machine({id:"grbl-laser-v1",sMax:1000,dynamicLaserMode:true}),marlin=()=>machine({id:"marlin-laser-v1",sMax:255});
async function run(machineProfile,format,confirmed=true){
 const document=createDocument();document.width=100;document.height=80;
 document.objects=[{id:"cut-1",type:"rect",x:10,y:10,w:20,h:10,visible:true,operation:{mode:"cut",speed:500,power:40,passes:1,frequency:20000,lineInterval:.1}}];
 const job=createManufacturingJob({id:"j",name:"Panel",process:"laser",createdAt:"2026-12-30T10:00:00.000Z",source:{type:"vector-document",id:"v",version:9,hash},
  machineProfile:{id:"m",version:"1"},materialProfile:{id:"p",version:"1"},operations:[{id:"op",type:"laser-cut",objectIds:["cut-1"],settings:{speed:500,power:40,passes:1}}]});
 return exportManufacturingArtifact({job,machineProfile,materialProfile:normalizeMaterialProfile({id:"p",version:"1",type:"laser-material",name:"P",thicknessMm:3,maxPowerPercent:70}),
  payload:{document,toolpaths:await generateToolpaths(document.objects),sourceHash:hash,operatorSafetyConfirmation:{enclosureClosed:confirmed,exhaustActive:true,materialVerified:true,fireWatchReady:true}},format});
}
test("closed contours return to their start point in both adapters",async()=>{
 for(const [profile,format] of [[grbl(),"grbl.gcode"],[marlin(),"marlin.gcode"]]){
  const result=await run(profile,format);
  assert.match(result.content,/G1 X10 Y20 F500\nG1 X10 Y10 F500\nM5/);
  assert.equal(result.metadata.readbackValidation.linearLengthMm,60);
 }
});
test("dry runs contain no laser command and keep the motion",async()=>{
 for(const profile of [grbl(),marlin()])for(const mode of ["frame","path"]){
  const result=await run(profile,`dryrun-${mode}.gcode`);
  const code=result.content.split("\n").filter(line=>!line.startsWith(";")).join("\n");
  assert.doesNotMatch(code,/M3(?!0)|M4|S/);
  assert.equal(/M30/.test(code),profile.postprocessor.id==="grbl-laser-v1");
  assert.equal(result.metadata.readbackValidation.linearLengthMm,60);
  assert.equal(result.filename,`Panel.dryrun-${mode}.gcode`);
 }
});
test("dry run keeps the safety gate and needs a configured controller",async()=>{
 await assert.rejects(()=>run(grbl(),"dryrun-frame.gcode",false),/nem exportálható/);
 await assert.rejects(()=>run(machine(null),"dryrun-frame.gcode"),/vezérlőt/);
});
test("raster rows collapse to one move and the frame covers them",()=>{
 const content="G21\nG90\nG17\nG94\nM5\nG0 X10 Y10\nM4 S0\nG1 X11 Y10 F600 S200\nG1 X12 Y10 F600 S0\nG1 X13 Y10 F600 S9\nM5\nM5\nG0 X0 Y0\nM30\n";
 assert.equal(createLaserDryRun({content,machineProfile:grbl(),mode:"path"}).content.match(/^G1 /gm).length,1);
 assert.deepEqual(createLaserDryRun({content,machineProfile:grbl()}).metadata.bounds,{minX:10,minY:10,maxX:13,maxY:10});
});
test("read-back rejects laser commands in a dry run and M30 in Marlin",()=>{
 const code=content=>options=>validateLaserGcodeArtifact(content,options).errors.map(item=>item.code);
 const live="G21\nG90\nG17\nG94\nM5\nG0 X1 Y1\nM3 S10\nG1 X2 Y1 F500\nM5\nG0 X0 Y0\nM30\n";
 assert.ok(code(live)({machineProfile:grbl(),sMax:1000,requireLaserOff:true}).includes("gcode.dry-run-laser"));
 assert.ok(code(live)({machineProfile:marlin(),sMax:255}).includes("gcode.command-unsupported"));
});
