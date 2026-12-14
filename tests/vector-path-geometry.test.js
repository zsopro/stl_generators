import test from "node:test";
import assert from "node:assert/strict";
import {normalizePath,pathSegments,polylineLength,pointAtPathLength,closestPointOnSegment,pointInRing,ringSelfIntersections} from "../js/vector/geometry.js";

test("path normalization removes duplicate neighbours and repeated closing point",()=>{
  const path=normalizePath([{x:0,y:0},{x:0,y:0},{x:4,y:0},{x:4,y:4},{x:0,y:0}],{closed:true});
  assert.deepEqual(path,[{x:0,y:0},{x:4,y:0},{x:4,y:4}]);
});
test("open and closed paths expose correct non-degenerate segments",()=>{
  const points=[{x:0,y:0},{x:3,y:0},{x:3,y:4}];
  assert.equal(pathSegments(points).length,2);
  assert.equal(pathSegments(points,{closed:true}).length,3);
  assert.equal(polylineLength(points),7);
  assert.equal(polylineLength(points,{closed:true}),12);
});
test("distance-along-path returns interpolated point and unit tangent",()=>{
  const result=pointAtPathLength([{x:0,y:0},{x:3,y:0},{x:3,y:4}],5);
  assert.deepEqual(result.point,{x:3,y:2});
  assert.deepEqual(result.tangent,{x:0,y:1});
  assert.equal(result.segmentIndex,1);
});
test("closest point on segment clamps to endpoints",()=>{
  const result=closestPointOnSegment({x:4,y:3},{x:0,y:0},{x:2,y:0});
  assert.deepEqual(result.point,{x:2,y:0});assert.equal(result.t,1);assert.ok(Math.abs(result.distance-Math.sqrt(13))<1e-12);
});
test("point in ring distinguishes inside, outside and boundary",()=>{
  const ring=[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}];
  assert.equal(pointInRing({x:5,y:5},ring),"inside");
  assert.equal(pointInRing({x:12,y:5},ring),"outside");
  assert.equal(pointInRing({x:0,y:5},ring),"boundary");
});
test("ring self-intersection detects bow-tie crossing only",()=>{
  assert.equal(ringSelfIntersections([{x:0,y:0},{x:4,y:4},{x:0,y:4},{x:4,y:0}]).length,1);
  assert.equal(ringSelfIntersections([{x:0,y:0},{x:4,y:0},{x:4,y:4},{x:0,y:4}]).length,0);
});
