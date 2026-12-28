import test from "node:test";
import assert from "node:assert/strict";
import { createSketch, addSketchConstraint, solveSketch, addSketchContour, addSketchCircle, updateSketchCircle, commitSketchToVectorEngine } from "../js/parametric3d/sketchConstraints.js";
import { createVectorEngine } from "../js/vector/engine.js";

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


test("M12 adds midpoint and signed horizontal/vertical dimensions while preserving Sketch v1",()=>{
 const sketch=createSketch({points:[{id:"a",x:0,y:0},{id:"b",x:10,y:2},{id:"m",x:4,y:4}]});
 addSketchConstraint(sketch,{type:"fixed",point:"a",x:0,y:0});
 addSketchConstraint(sketch,{type:"horizontalDistance",a:"a",b:"b",value:8});
 addSketchConstraint(sketch,{type:"verticalDistance",a:"a",b:"b",value:0});
 addSketchConstraint(sketch,{type:"midpoint",a:"a",b:"b",point:"m"});
 const result=solveSketch(sketch);
 assert.equal(sketch.schemaVersion,1);
 assert.equal(result.solved,true);
 assert.ok(Math.abs(result.sketch.points[1].x-8)<1e-3);
 assert.ok(Math.abs(result.sketch.points[2].x-4)<1e-3);
 assert.ok(Math.abs(result.sketch.points[2].y)<1e-3);
});

test("M12 solves angular, point-on-line and symmetry constraints",()=>{
 const angular=createSketch({points:[{id:"a",x:0,y:0},{id:"b",x:10,y:0},{id:"c",x:0,y:0},{id:"d",x:5,y:5}]});
 addSketchConstraint(angular,{type:"fixed",point:"a",x:0,y:0});
 addSketchConstraint(angular,{type:"fixed",point:"b",x:10,y:0});
 addSketchConstraint(angular,{type:"angle",a:"a",b:"b",c:"c",d:"d",value:90});
 const angleResult=solveSketch(angular);
 assert.equal(angleResult.solved,true);
 const onLine=createSketch({points:[{id:"a",x:0,y:0},{id:"b",x:10,y:0},{id:"p",x:4,y:3}]});
 addSketchConstraint(onLine,{type:"pointOnLine",a:"a",b:"b",point:"p"});
 assert.equal(solveSketch(onLine).solved,true);
 const symmetric=createSketch({points:[{id:"a",x:0,y:0},{id:"b",x:0,y:10},{id:"c",x:-3,y:4},{id:"d",x:3,y:4}]});
 addSketchConstraint(symmetric,{type:"symmetric",a:"a",b:"b",c:"c",d:"d"});
 assert.equal(solveSketch(symmetric).solved,true);
});

test("M12 commits outer and hole Sketch contours as one validated compound profile",()=>{
 const sketch=createSketch({contours:[{id:"outer",role:"outer"},{id:"hole",role:"hole",parentContourId:"outer"}],points:[
  {id:"a",contourId:"outer",x:0,y:0},{id:"b",contourId:"outer",x:20,y:0},{id:"c",contourId:"outer",x:20,y:20},{id:"d",contourId:"outer",x:0,y:20},
  {id:"e",contourId:"hole",x:5,y:5},{id:"f",contourId:"hole",x:5,y:10},{id:"g",contourId:"hole",x:10,y:10},{id:"h",contourId:"hole",x:10,y:5}
 ]});
 const engine=createVectorEngine(),result=commitSketchToVectorEngine(engine,sketch);
 assert.equal(result.object.type,"compoundPath");
 assert.equal(result.object.rings.length,2);
 assert.equal(engine.validate().valid,true);
});


test("M12 circle primitive stores a parametric radius across every polygon vertex",()=>{
 const points=[{id:"center",x:0,y:0,construction:true}];
 for(let i=0;i<48;i++){const angle=i*Math.PI*2/48;points.push({id:"v"+i,x:12*Math.cos(angle),y:12*Math.sin(angle)});}
 const sketch=createSketch({points});
 addSketchConstraint(sketch,{type:"circleRadius",center:"center",pointIds:points.slice(1).map(point=>point.id),value:12});
 const result=solveSketch(sketch);
 assert.equal(result.solved,true);
 assert.ok(result.maxResidual<1e-5);
 assert.equal(result.sketch.constraints[0].pointIds.length,48);
 assert.equal(result.sketch.points[0].construction,true);
});

test("M12 circle radius constraint rejects incomplete or invalid circle references",()=>{
 const sketch=createSketch({points:[{id:"center",x:0,y:0,construction:true},{id:"a",x:1,y:0},{id:"b",x:0,y:1}]});
 assert.throws(()=>addSketchConstraint(sketch,{type:"circleRadius",center:"center",pointIds:["a","b"],value:2}),/legalább három/);
 assert.throws(()=>addSketchConstraint(sketch,{type:"circleRadius",center:"center",pointIds:["a","b","missing"],value:2}),/nem található/);
 assert.throws(()=>addSketchConstraint(sketch,{type:"circleRadius",center:"center",pointIds:["a","b","a"],value:2}),/egyedi/);
});


test("M12 circle diameter dimension constrains every circumference vertex",()=>{
 const points=[{id:"center",x:0,y:0,construction:true}];
 for(let i=0;i<48;i++){const angle=i*Math.PI*2/48;points.push({id:"v"+i,x:10*Math.cos(angle),y:10*Math.sin(angle)});}
 const sketch=createSketch({points});
 addSketchConstraint(sketch,{type:"circleDiameter",center:"center",pointIds:points.slice(1).map(point=>point.id),value:24});
 const result=solveSketch(sketch);
 assert.equal(result.solved,true);
 assert.ok(result.maxResidual<1e-5);
 assert.equal(result.sketch.constraints[0].value,24);
});

test("M12 concentric constraint aligns construction centers",()=>{
 const sketch=createSketch({points:[
  {id:"center-a",x:0,y:0,construction:true},
  {id:"center-b",x:8,y:-3,construction:true}
 ]});
 addSketchConstraint(sketch,{type:"concentric",centerA:"center-a",centerB:"center-b"});
 const result=solveSketch(sketch);
 assert.equal(result.solved,true);
 const a=result.sketch.points.find(point=>point.id==="center-a");
 const b=result.sketch.points.find(point=>point.id==="center-b");
 assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1e-5);
});

test("M12 tangent constraint solves a line-to-circle tangency relation",()=>{
 const sketch=createSketch({points:[
  {id:"line-a",x:-5,y:0},{id:"line-b",x:5,y:0},
  {id:"circle-center",x:0,y:4,construction:true},{id:"circle-radius",x:0,y:1}
 ]});
 addSketchConstraint(sketch,{type:"tangent",a:"line-a",b:"line-b",center:"circle-center",radiusPoint:"circle-radius"});
 const result=solveSketch(sketch);
 assert.equal(result.solved,true);
 assert.ok(result.maxResidual<1e-5);
});

test("M12 circle diameter and tangent constraints reject invalid geometry references",()=>{
 const sketch=createSketch({points:[
  {id:"center",x:0,y:0,construction:true},{id:"a",x:1,y:0},{id:"b",x:0,y:1},
  {id:"same-a",x:2,y:2},{id:"same-b",x:2,y:2},{id:"radius",x:2,y:3}
 ]});
 assert.throws(()=>addSketchConstraint(sketch,{type:"circleDiameter",center:"center",pointIds:["a","b"],value:4}),/legalább három/);
 assert.throws(()=>addSketchConstraint(sketch,{type:"tangent",a:"same-a",b:"same-b",center:"center",radiusPoint:"radius"}),/nem degenerált/);
});


test("M12 analytic circle remains an exact CAD entity and exports as an ellipse, not a 48-point polygon",()=>{
 const sketch=createSketch({circles:[{id:"circle-main",x:25,y:30,radius:12.5}]});
 const result=solveSketch(sketch);
 assert.equal(result.solved,true);
 assert.equal(result.sketch.circles.length,1);
 assert.deepEqual(result.sketch.circles[0],{id:"circle-main",type:"circle",cx:25,cy:30,radius:12.5});
 const engine=createVectorEngine(),committed=commitSketchToVectorEngine(engine,sketch,{name:"Analytic circle"});
 assert.equal(committed.object.type,"ellipse");
 assert.equal(committed.object.x,12.5);
 assert.equal(committed.object.y,17.5);
 assert.equal(committed.object.w,25);
 assert.equal(committed.object.h,25);
 assert.equal(committed.object.points.length,0);
 assert.equal(engine.validate().valid,true);
});

test("M12 analytic circle edits validate atomically and preserve exact radius",()=>{
 const sketch=createSketch({circles:[{id:"c1",x:1,y:2,radius:4}]});
 updateSketchCircle(sketch,"c1",{x:5,y:-3,radius:8});
 assert.deepEqual(sketch.circles[0],{id:"c1",type:"circle",cx:5,cy:-3,radius:8});
 assert.throws(()=>updateSketchCircle(sketch,"c1",{radius:0}),/sugara legyen pozitív/);
 assert.equal(sketch.circles[0].radius,8);
 assert.throws(()=>addSketchCircle(sketch,{id:"c1",radius:2}),/egyedi/);
 assert.throws(()=>addSketchCircle(sketch,{id:"bad",radius:-1}),/sugara legyen pozitív/);
});

test("M12 rejects mixed polygon and analytic-circle export until compound entity conversion is supported",()=>{
 const sketch=createSketch({points:[{id:"a",x:0,y:0},{id:"b",x:10,y:0},{id:"c",x:0,y:10}],circles:[{id:"c1",x:20,y:20,radius:5}]});
 const engine=createVectorEngine();
 assert.throws(()=>commitSketchToVectorEngine(engine,sketch),/vegyes pont- és körentitású/);
 assert.equal(engine.getDocument().objects.length,0);
});


test("M12 exports multiple analytic circles in one atomic VectorEngine history step",()=>{
 const sketch=createSketch({circles:[
  {id:"left",x:10,y:12,radius:4},
  {id:"right",x:30,y:12,radius:7}
 ]});
 const engine=createVectorEngine(),result=commitSketchToVectorEngine(engine,sketch,{name:"Circle set"});
 assert.equal(result.objects.length,2);
 assert.deepEqual(result.objects.map(item=>item.type),["ellipse","ellipse"]);
 assert.equal(engine.getDocument().objects.length,2);
 assert.equal(engine.undo(),true);
 assert.equal(engine.getDocument().objects.length,0);
 assert.equal(engine.redo(),true);
 assert.equal(engine.getDocument().objects.length,2);
});


test("M12 analytic circle radius and diameter dimensions are solved without polygon vertices",()=>{
 const sketch=createSketch({circles:[{id:"exact-circle",x:7,y:9,radius:3}]});
 addSketchConstraint(sketch,{type:"analyticCircleRadius",circleId:"exact-circle",value:8});
 const radiusResult=solveSketch(sketch);
 assert.equal(radiusResult.solved,true);
 assert.ok(Math.abs(radiusResult.sketch.circles[0].radius-8)<1e-4);
 assert.equal(radiusResult.sketch.points.length,0);
 assert.equal(radiusResult.degreesOfFreedom,2);
 const diameterSketch=createSketch({circles:[{id:"diameter-circle",x:0,y:0,radius:2}]});
 addSketchConstraint(diameterSketch,{type:"analyticCircleDiameter",circleId:"diameter-circle",value:20});
 const diameterResult=solveSketch(diameterSketch);
 assert.equal(diameterResult.solved,true);
 assert.ok(Math.abs(diameterResult.sketch.circles[0].radius-10)<1e-4);
 assert.equal(diameterResult.sketch.points.length,0);
});

test("M12 analytic circle dimensions reject missing entities and non-positive values",()=>{
 const sketch=createSketch({circles:[{id:"c",radius:5}]});
 assert.throws(()=>addSketchConstraint(sketch,{type:"analyticCircleRadius",circleId:"missing",value:4}),/nem található/);
 assert.throws(()=>addSketchConstraint(sketch,{type:"analyticCircleDiameter",circleId:"c",value:0}),/pozitív/);
});
