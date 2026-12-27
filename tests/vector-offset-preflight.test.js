import test from "node:test";
import assert from "node:assert/strict";
import {prepareBooleanOperand,offsetRing} from "../js/vector/geometry.js";

const square=()=>[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}];
test("Boolean preflight accepts simple rings and rejects self-intersections",()=>{
  assert.equal(prepareBooleanOperand(square()).valid,true);
  const bowTie=[{x:0,y:0},{x:10,y:10},{x:0,y:10},{x:10,y:0}];
  const result=prepareBooleanOperand(bowTie);
  assert.equal(result.valid,false);assert.ok(result.intersections.length>0);
});
test("positive and negative miter offsets expand and contract a square",()=>{
  const expanded=offsetRing(square(),1),contracted=offsetRing(square(),-1);
  assert.equal(expanded.valid,true,expanded.errors.join("; "));
  assert.equal(contracted.valid,true,contracted.errors.join("; "));
  assert.deepEqual(expanded.bounds,{x:-1,y:-1,w:12,h:12,minX:-1,minY:-1,maxX:11,maxY:11});
  assert.deepEqual(contracted.bounds,{x:1,y:1,w:8,h:8,minX:1,minY:1,maxX:9,maxY:9});
});
test("bevel offset emits corner pairs and invalid inputs are rejected",()=>{
  const bevel=offsetRing(square(),1,{join:"bevel"});
  assert.equal(bevel.valid,true,bevel.errors.join("; "));
  assert.equal(bevel.points.length,8);
  assert.throws(()=>offsetRing(square(),0),/nem nulla/);
  assert.throws(()=>offsetRing(square(),1,{join:"round"}),/miter vagy bevel/);
});
test("collapsed inward offset is reported invalid instead of silently exported",()=>{
  const result=offsetRing(square(),-6);
  assert.equal(result.valid,false);
  assert.ok(result.errors.length>0);
});

test("round offset creates bounded arc joins on convex corners",()=>{
 const result=offsetRing(square(),1,{join:"round"});
 assert.equal(result.valid,true,result.errors.join("; "));
 assert.equal(result.join,"round");
 assert.ok(result.points.length>8);
 assert.deepEqual(result.bounds,{x:-1,y:-1,w:12,h:12,minX:-1,minY:-1,maxX:11,maxY:11});
});
test("round inward offset remains valid for a simple convex square",()=>{
 const result=offsetRing(square(),-1,{join:"round"});
 assert.equal(result.valid,true,result.errors.join("; "));
 assert.ok(result.points.length>=4);
});
