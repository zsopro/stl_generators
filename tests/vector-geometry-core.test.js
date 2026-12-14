import test from "node:test";
import assert from "node:assert/strict";
import {
  point,add,subtract,scale,dot,cross,distance,signedArea,boundsOfPoints,
  pointOnSegment,intersectSegments,cubicBezierPoint,flattenCubicBezier,cubicBezierBounds
} from "../js/vector/geometry.js";

test("M07.3 point/vector operations are deterministic and reject non-finite input",()=>{
  assert.deepEqual(add(point(2,3),point(4,-1)),{x:6,y:2});
  assert.deepEqual(subtract(point(2,3),point(4,-1)),{x:-2,y:4});
  assert.deepEqual(scale(point(2,3),2),{x:4,y:6});
  assert.equal(dot(point(2,3),point(4,-1)),5);
  assert.equal(cross(point(2,3),point(4,-1)),-14);
  assert.equal(distance(point(0,0),point(3,4)),5);
  assert.throws(()=>point(Infinity,0),/véges/);
});
test("polygon area and point bounds handle orientation and negative coordinates",()=>{
  const polygon=[point(-2,-1),point(2,-1),point(2,3),point(-2,3)];
  assert.equal(signedArea(polygon),16);
  assert.deepEqual(boundsOfPoints(polygon),{x:-2,y:-1,w:4,h:4,minX:-2,minY:-1,maxX:2,maxY:3});
  assert.equal(signedArea([...polygon].reverse()),-16);
  assert.equal(boundsOfPoints([]),null);
});
test("segment intersection distinguishes disjoint, crossing, touching and overlap",()=>{
  assert.equal(intersectSegments(point(0,0),point(4,0),point(2,-1),point(2,1)).type,"point");
  assert.equal(intersectSegments(point(0,0),point(1,0),point(2,0),point(3,0)).type,"none");
  assert.equal(intersectSegments(point(0,0),point(3,0),point(2,0),point(4,0)).type,"overlap");
  assert.equal(intersectSegments(point(0,0),point(1,0),point(1,0),point(1,1)).type,"point");
  assert.equal(pointOnSegment(point(1,0),point(0,0),point(2,0)),true);
});
test("cubic Bezier evaluation and adaptive flattening preserve endpoints",()=>{
  const p0=point(0,0),p1=point(0,10),p2=point(10,10),p3=point(10,0);
  assert.deepEqual(cubicBezierPoint(p0,p1,p2,p3,0),p0);
  assert.deepEqual(cubicBezierPoint(p0,p1,p2,p3,1),p3);
  const coarse=flattenCubicBezier(p0,p1,p2,p3,{linear:.5});
  const fine=flattenCubicBezier(p0,p1,p2,p3,{linear:.01});
  assert.deepEqual(coarse[0],p0); assert.deepEqual(coarse.at(-1),p3);
  assert.deepEqual(fine[0],p0); assert.deepEqual(fine.at(-1),p3);
  assert.ok(fine.length>coarse.length);
});
test("cubic Bezier bounds include true interior extrema, not only control points",()=>{
  const result=cubicBezierBounds(point(0,0),point(0,10),point(10,10),point(10,0));
  assert.equal(result.x,0); assert.equal(result.w,10);
  assert.ok(Math.abs(result.maxY-7.5)<1e-9);
  assert.ok(Math.abs(result.h-7.5)<1e-9);
});
test("Bezier flattening rejects invalid tolerance",()=>{
  assert.throws(()=>flattenCubicBezier(point(0,0),point(0,1),point(1,1),point(1,0),{linear:0}),/pozitív/);
});

test("segment predicates keep millimetre tolerance scale-aware on large geometry",()=>{
  assert.equal(pointOnSegment({x:500000000,y:0.0001},{x:0,y:0},{x:1000000000,y:0}),false);
  assert.equal(pointOnSegment({x:500000000,y:0},{x:0,y:0},{x:1000000000,y:0}),true);
  assert.equal(intersectSegments({x:0,y:0},{x:1000000000,y:0},{x:500000000,y:-10},{x:500000000,y:10}).type,"point");
  assert.equal(intersectSegments({x:0,y:0},{x:1000000000,y:0},{x:0,y:0.001},{x:1000000000,y:0.001}).type,"none");
});
