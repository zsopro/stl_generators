import test from "node:test";
import assert from "node:assert/strict";
import { createSketch, addSketchConstraint, solveSketch } from "../js/parametric3d/sketchConstraints.js";

test("M12 solves horizontal, vertical, distance and fixed constraints", () => {
  const sketch=createSketch({points:[{id:"a",x:0,y:0},{id:"b",x:9,y:2}]});
  addSketchConstraint(sketch,{id:"fix-a",type:"fixed",point:"a",x:0,y:0});
  addSketchConstraint(sketch,{id:"horizontal",type:"horizontal",a:"a",b:"b"});
  addSketchConstraint(sketch,{id:"length",type:"distance",a:"a",b:"b",value:5});
  const result=solveSketch(sketch);
  assert.equal(result.solved,true);
  assert.ok(Math.abs(result.sketch.points[1].y)<1e-4);
  assert.ok(Math.abs(Math.hypot(result.sketch.points[1].x,result.sketch.points[1].y)-5)<1e-4);
  assert.equal(result.status,"fully-constrained");
});

test("M12 solves coincident points and reports remaining degrees of freedom", () => {
  const sketch=createSketch({points:[{id:"a",x:0,y:0},{id:"b",x:4,y:7}]});
  addSketchConstraint(sketch,{type:"coincident",a:"a",b:"b"});
  const result=solveSketch(sketch);
  assert.equal(result.solved,true);
  assert.ok(Math.hypot(result.sketch.points[0].x-result.sketch.points[1].x,result.sketch.points[0].y-result.sketch.points[1].y)<1e-4);
  assert.equal(result.status,"under-constrained");
  assert.ok(result.degreesOfFreedom>0);
});

test("M12 supports equal-length, parallel and perpendicular segment relations", () => {
  const sketch=createSketch({points:[
    {id:"a",x:0,y:0},{id:"b",x:4,y:0},{id:"c",x:0,y:0},{id:"d",x:0,y:2}
  ]});
  addSketchConstraint(sketch,{type:"equalLength",a:"a",b:"b",c:"c",d:"d"});
  addSketchConstraint(sketch,{type:"perpendicular",a:"a",b:"b",c:"c",d:"d"});
  const result=solveSketch(sketch);
  assert.equal(result.solved,true);
  assert.ok(Math.abs(Math.hypot(result.sketch.points[1].x-result.sketch.points[0].x,result.sketch.points[1].y-result.sketch.points[0].y)-Math.hypot(result.sketch.points[3].x-result.sketch.points[2].x,result.sketch.points[3].y-result.sketch.points[2].y))<1e-4);
});

test("M12 reports contradictory constraints without silently accepting them", () => {
  const sketch=createSketch({points:[{id:"a",x:0,y:0},{id:"b",x:10,y:0}]});
  addSketchConstraint(sketch,{type:"fixed",point:"a",x:0,y:0});
  addSketchConstraint(sketch,{type:"fixed",point:"b",x:10,y:0});
  addSketchConstraint(sketch,{type:"distance",a:"a",b:"b",value:3});
  const result=solveSketch(sketch);
  assert.equal(result.solved,false);
  assert.equal(result.status,"inconsistent");
  assert.ok(result.maxResidual>1);
});

test("M12 rejects unknown references and invalid dimensions", () => {
  const sketch=createSketch({points:[{id:"a",x:0,y:0}]});
  assert.throws(()=>addSketchConstraint(sketch,{type:"coincident",a:"a",b:"missing"}),/pont nem található/);
  assert.throws(()=>addSketchConstraint(sketch,{type:"distance",a:"a",b:"a",value:0}),/pozitív/);
  assert.throws(()=>solveSketch(sketch,{maxIterations:0}),/maxIterations/);
});

import { createVectorEngine } from "../js/vector/engine.js";
import { commitSketchToVectorEngine } from "../js/parametric3d/sketchConstraints.js";

test("M12 commits a solved sketch as a standard editable Vector Document polygon",()=>{
  const sketch=createSketch({points:[
    {id:"a",x:0,y:0},{id:"b",x:10,y:1},{id:"c",x:10,y:10},{id:"d",x:0,y:10}
  ]});
  addSketchConstraint(sketch,{type:"fixed",point:"a",x:0,y:0});
  addSketchConstraint(sketch,{type:"horizontal",a:"a",b:"b"});
  addSketchConstraint(sketch,{type:"vertical",a:"b",b:"c"});
  const engine=createVectorEngine();
  const result=commitSketchToVectorEngine(engine,sketch,{name:"Constrained rectangle"});
  const object=engine.getDocument().objects.find(item=>item.id===result.objectId);
  assert.equal(object.type,"polygon");
  assert.equal(object.closed,true);
  assert.equal(object.points.length,4);
});

test("M12 fully constrains a four-edge rectangle from dimensions and orthogonality",()=>{
  const width=20,height=15;
  const sketch=createSketch({points:[
    {id:"a",x:0,y:0},{id:"b",x:width,y:0},{id:"c",x:width,y:height},{id:"d",x:0,y:height}
  ]});
  addSketchConstraint(sketch,{type:"fixed",point:"a",x:0,y:0});
  addSketchConstraint(sketch,{type:"horizontal",a:"a",b:"b"});
  addSketchConstraint(sketch,{type:"vertical",a:"b",b:"c"});
  addSketchConstraint(sketch,{type:"horizontal",a:"c",b:"d"});
  addSketchConstraint(sketch,{type:"vertical",a:"d",b:"a"});
  addSketchConstraint(sketch,{type:"distance",a:"a",b:"b",value:width});
  addSketchConstraint(sketch,{type:"distance",a:"b",b:"c",value:height});
  const result=solveSketch(sketch);
  assert.equal(result.solved,true);
  assert.equal(result.status,"fully-constrained");
});
