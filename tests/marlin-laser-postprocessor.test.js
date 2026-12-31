import test from "node:test";
import assert from "node:assert/strict";
import {postprocessMarlinLaser} from "../js/manufacturing/postprocessors/marlinLaserPostprocessor.js";
const machine={type:"laser",postprocessor:{id:"marlin-laser-v1",sMax:1000},workAreaMm:{width:100,height:80},maxSpeedMmPerMin:1200,maxPowerPercent:80,maxPasses:4};
const job={id:"marlin-1",name:"Test",process:"laser",operations:[{objectIds:["cut"],settings:{mode:"cut",speed:600,power:35,passes:1}}]};
const document={objects:[{id:"cut",name:"Contour"}]};
const toolpaths={paths:[{objectId:"cut",mode:"cut",pass:1,points:[{x:5,y:5},{x:20,y:5},{x:20,y:15}]}],rasters:[]};
test("Marlin adapter emits explicit M3 power, M5 shutdown and safe rapid moves",()=>{
 const out=postprocessMarlinLaser({job,document,toolpaths,machineProfile:machine,sMax:1000});
 assert.match(out.content,/G21\nG90\nG17\nG94\nM5/);assert.match(out.content,/M3 S350/);
 assert.match(out.content,/M5\nG0 X0 Y0\n$/);assert.doesNotMatch(out.content,/M30/);assert.equal(out.metadata.postprocessor,"marlin-laser-v1");
});
test("Marlin adapter requires declared profile, S range and bounded vector toolpaths",()=>{
 assert.throws(()=>postprocessMarlinLaser({job,document,toolpaths,machineProfile:{...machine,postprocessor:{id:"grbl-laser-v1"}},sMax:1000}),/Marlin laser machine profile/);
 assert.throws(()=>postprocessMarlinLaser({job,document,toolpaths,machineProfile:machine}),/explicit Marlin S maximum/);
 assert.throws(()=>postprocessMarlinLaser({job,document,toolpaths:{...toolpaths,paths:[{...toolpaths.paths[0],points:[{x:101,y:2},{x:2,y:3}]}]},machineProfile:machine,sMax:1000}),/work area/);
});
