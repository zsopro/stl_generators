import test from "node:test";
import assert from "node:assert/strict";
import {postprocessGrblLaser} from "../js/manufacturing/postprocessors/grblLaserPostprocessor.js";
import {validateGrblGcodeArtifact} from "../js/manufacturing/postprocessors/grblGcodeValidator.js";
const machine={type:"laser",workAreaMm:{width:100,height:80},maxSpeedMmPerMin:1200,maxPowerPercent:80,maxPasses:4};
const job={id:"job-1",name:"Test plate",process:"laser",operations:[{objectIds:["cut-1"],settings:{speed:600,power:40,passes:1}}]};
const document={objects:[{id:"cut-1",name:"Outer contour",operation:{mode:"cut"}}]};
const toolpaths={paths:[{objectId:"cut-1",mode:"cut",pass:1,points:[{x:10,y:10},{x:30,y:10},{x:30,y:20}]}],rasters:[]};
test("GRBL read-back accepts generated safe output",()=>{
 const generated=postprocessGrblLaser({job,document,toolpaths,machineProfile:machine,sMax:1000});
 const checked=validateGrblGcodeArtifact(generated.content,{machineProfile:machine,sMax:1000});
 assert.equal(checked.valid,true,checked.errors.map(e=>e.message).join("; "));
 assert.equal(checked.laserOffAtEnd,true);
 assert.equal(checked.rapidCount,2);
});
test("GRBL read-back blocks laser-on rapid moves, out-of-bounds and missing shutdown",()=>{
 const unsafe="G21\nG90\nG17\nG94\nM5\nG0 X10 Y10\nM3 S900\nG0 X200 Y10\nM30\n";
 const checked=validateGrblGcodeArtifact(unsafe,{machineProfile:machine,sMax:1000});
 assert.equal(checked.valid,false);
 assert.ok(checked.errors.some(e=>e.code==="gcode.rapid-with-laser"));
 assert.ok(checked.errors.some(e=>e.code==="gcode.out-of-bounds"));
 assert.ok(checked.errors.some(e=>e.code==="gcode.laser-on-at-end"));
});

test("GRBL read-back requires explicit dynamic laser mode configuration for M4",()=>{
 const content="G21\nG90\nG17\nG94\nM5\nG0 X10 Y10\nM4 S0\nG1 X11 Y10 F600 S200\nM5\nM5\nG0 X0 Y0\nM30\n";
 const rejected=validateGrblGcodeArtifact(content,{machineProfile:machine,sMax:1000});
 assert.equal(rejected.valid,false);
 assert.ok(rejected.errors.some(item=>item.code==="gcode.dynamic-mode-not-configured"));
 const accepted=validateGrblGcodeArtifact(content,{machineProfile:{...machine,postprocessor:{id:"grbl-laser-v1",dynamicLaserMode:true}},sMax:1000});
 assert.equal(accepted.valid,true,accepted.errors.map(item=>item.message).join("; "));
});
