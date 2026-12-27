import test from "node:test";
import assert from "node:assert/strict";
import {postprocessGrblLaser} from "../js/manufacturing/postprocessors/grblLaserPostprocessor.js";
const machine={type:"laser",workAreaMm:{width:100,height:80},maxSpeedMmPerMin:1200,maxPowerPercent:80,maxPasses:4};
const job={id:"job-1",name:"Test plate",process:"laser",operations:[{objectIds:["cut-1"],settings:{speed:600,power:40,passes:2}}]};
const document={objects:[{id:"cut-1",name:"Outer contour"}]};
const toolpaths={paths:[{objectId:"cut-1",mode:"cut",pass:1,closed:true,points:[{x:10,y:10},{x:30,y:10},{x:30,y:20},{x:10,y:10}]}],rasters:[]};
test("GRBL adapter emits safe modal setup, bounded power and laser-off moves",()=>{
 const out=postprocessGrblLaser({job,document,toolpaths,machineProfile:machine,sMax:1000});
 assert.match(out.content,/G21\nG90\nG17\nG94\nM5/);
 assert.match(out.content,/M3 S400/);
 assert.match(out.content,/G1 X30 Y10 F600/);
 assert.match(out.content,/M5\nG0 X0 Y0\nM30/);
 assert.equal(out.metadata.sMax,1000);
});
test("GRBL adapter requires explicit controller S range and blocks raster payloads",()=>{
 assert.throws(()=>postprocessGrblLaser({job,document,toolpaths,machineProfile:machine}),/explicit GRBL S maximum/);
 assert.throws(()=>postprocessGrblLaser({job,document,toolpaths:{...toolpaths,rasters:[{objectId:"img"}]},machineProfile:{...machine,postprocessor:{id:"grbl-laser-v1",sMax:1000,dynamicLaserMode:true}},sMax:1000}),/Raster pixels must contain/);
 assert.throws(()=>postprocessGrblLaser({job,document,toolpaths:{paths:[],rasters:[]},machineProfile:machine,sMax:1000}),/empty toolpath/);
});
test("GRBL adapter blocks out-of-bounds paths and unsafe machine settings",()=>{
 const outside={...toolpaths,paths:[{...toolpaths.paths[0],points:[{x:101,y:2},{x:3,y:4}]}]};
 assert.throws(()=>postprocessGrblLaser({job,document,toolpaths:outside,machineProfile:machine,sMax:1000}),/work area/);
 const tooFast={...job,operations:[{objectIds:["cut-1"],settings:{speed:1500,power:40,passes:1}}]};
 assert.throws(()=>postprocessGrblLaser({job:tooFast,document,toolpaths,machineProfile:machine,sMax:1000}),/Speed exceeds/);
});

test("GRBL adapter merges source defaults and rejects a mismatched path mode",()=>{
 const partialJob={...job,operations:[{objectIds:["cut-1"],settings:{speed:600,passes:1}}]};
 const source={objects:[{id:"cut-1",name:"Contour",operation:{mode:"cut",speed:500,power:35,passes:1}}]};
 const valid=postprocessGrblLaser({job:partialJob,document:source,toolpaths,machineProfile:machine,sMax:1000});
 assert.match(valid.content,/M3 S350/);
 assert.throws(()=>postprocessGrblLaser({job:partialJob,document:source,toolpaths:{...toolpaths,paths:[{...toolpaths.paths[0],mode:"fill"}]},machineProfile:machine,sMax:1000}),/mode does not match/);
});

test("GRBL raster adapter emits bounded bidirectional M4 scanlines with per-pixel power",async()=>{
 const {validateLaserGcodeArtifact}=await import("../js/manufacturing/postprocessors/grblGcodeValidator.js");
 const rasterJob={...job,operations:[{objectIds:["img-1"],settings:{mode:"image",speed:600,power:40,passes:1,direction:"both",lineInterval:.1}}]};
 const rasterDocument={objects:[{id:"img-1",name:"Raster logo",operation:{mode:"image"}}]};
 const toolpaths={paths:[],rasters:[{objectId:"img-1",width:2,height:2,pixels:new Uint8Array([0,255,255,0]),x:10,y:10,w:4,h:2,speed:600,power:40,passes:1,direction:"both"}]};
 const out=postprocessGrblLaser({job:rasterJob,document:rasterDocument,toolpaths,machineProfile:{...machine,postprocessor:{id:"grbl-laser-v1",sMax:1000,dynamicLaserMode:true}},sMax:1000});
 assert.equal(out.metadata.rasterCount,1);assert.equal(out.metadata.rasterScanLines,2);
 assert.match(out.content,/M4 S0/);assert.match(out.content,/G1 .* S400/);assert.match(out.content,/G1 .* S0/);
 const readback=validateLaserGcodeArtifact(out.content,{machineProfile:{...machine,postprocessor:{id:"grbl-laser-v1",sMax:1000,dynamicLaserMode:true}},sMax:1000});
 assert.equal(readback.valid,true,readback.errors.map(item=>item.message).join("; "));
 assert.equal(readback.laserOffAtEnd,true);
});

test("GRBL raster export refuses dynamic mode when the machine profile does not declare it",()=>{
 const rasterJob={...job,operations:[{objectIds:["img-1"],settings:{mode:"image",speed:600,power:40,passes:1}}]};
 const rasterDocument={objects:[{id:"img-1",name:"Raster",operation:{mode:"image"}}]};
 const toolpaths={paths:[],rasters:[{objectId:"img-1",width:1,height:1,pixels:new Uint8Array([0]),x:10,y:10,w:1,h:1,speed:600,power:40,passes:1}]};
 assert.throws(()=>postprocessGrblLaser({job:rasterJob,document:rasterDocument,toolpaths,machineProfile:{...machine,postprocessor:{id:"grbl-laser-v1",sMax:1000,dynamicLaserMode:false}},sMax:1000}),/dynamicLaserMode:true/);
});
