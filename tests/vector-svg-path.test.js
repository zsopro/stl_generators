import test from "node:test";
import assert from "node:assert/strict";
import {svgPathData,compoundPathData,svgPathAttributes} from "../js/vector/svgPath.js";

test("SVG path serializer handles open and closed polylines",()=>{
  assert.equal(svgPathData([{x:0,y:0},{x:10,y:0},{x:10,y:5}]),"M 0 0 L 10 0 L 10 5");
  assert.equal(svgPathData([{x:0,y:0},{x:10,y:0},{x:10,y:5}],{closed:true}),"M 0 0 L 10 0 L 10 5 Z");
});
test("SVG path serializer preserves cubic Bezier handles",()=>{
  const points=[{x:0,y:0,out:{x:1,y:2}},{x:4,y:0,in:{x:3,y:2}}];
  assert.equal(svgPathData(points),"M 0 0 C 1 2, 3 2, 4 0");
});
test("compound SVG path keeps multiple rings in a single path payload",()=>{
  const d=compoundPathData([{points:[{x:0,y:0},{x:10,y:0},{x:10,y:10}]},{points:[{x:2,y:2},{x:2,y:4},{x:4,y:4}]}]);
  assert.equal((d.match(/M /g)||[]).length,2);
  assert.ok(d.includes("Z M "));
});
test("SVG serialization rejects invalid numbers and fill rules",()=>{
  assert.throws(()=>svgPathData([{x:0,y:0},{x:Infinity,y:1}]));
  assert.throws(()=>svgPathAttributes([],{fillRule:"invalid"}));
});
