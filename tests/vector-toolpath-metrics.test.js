import test from "node:test";
import assert from "node:assert/strict";
import {validateToolpathResult,measureToolpathResult} from "../js/vector/toolpathMetrics.js";

const sample={paths:[
  {objectId:"a",mode:"cut",pass:1,points:[{x:0,y:0},{x:3,y:0},{x:3,y:4}],closed:false},
  {objectId:"b",mode:"fill",pass:1,points:[{x:10,y:0},{x:10,y:2}],closed:false}
],rasters:[]};
test("toolpath validator accepts finite paths linked to known objects",()=>{
  const result=validateToolpathResult(sample,{objects:[{id:"a"},{id:"b"}]});
  assert.equal(result.valid,true);assert.equal(result.pathCount,2);
});
test("toolpath validator reports invalid coordinates, modes and missing objects",()=>{
  const invalid={paths:[{objectId:"missing",mode:"warp",pass:0,points:[{x:0,y:NaN}]}],rasters:[]};
  const result=validateToolpathResult(invalid,{objects:[{id:"known"}]});
  assert.equal(result.valid,false);assert.ok(result.errors.length>=4);
});
test("toolpath metrics measure cutting and travel distances separately",()=>{
  const result=measureToolpathResult(sample);
  assert.equal(result.totalPathLengthMm,9);
  assert.ok(Math.abs(result.travelDistanceMm-Math.sqrt(65))<1e-12);
  assert.deepEqual(result.bounds,{x:0,y:0,w:10,h:4});
  assert.equal(result.byMode.cut,1);assert.equal(result.byMode.fill,1);
});

test("closed toolpaths finish at their start point when measuring next rapid travel",()=>{
  const result=measureToolpathResult({paths:[
    {objectId:"closed",mode:"cut",pass:1,closed:true,points:[{x:0,y:0},{x:3,y:0},{x:3,y:4},{x:0,y:4}]},
    {objectId:"next",mode:"cut",pass:1,closed:false,points:[{x:10,y:0},{x:11,y:0}]}
  ],rasters:[]});
  assert.equal(result.totalPathLengthMm,15);
  assert.equal(result.travelDistanceMm,10);
});
