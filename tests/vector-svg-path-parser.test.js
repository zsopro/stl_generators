import test from "node:test";
import assert from "node:assert/strict";
import { parseSvgPathData } from "../js/vector/svgPathParser.js";
test("parses absolute move, line and close commands",()=>{const [p]=parseSvgPathData("M 1 2 L 11 2 L 11 12 L 1 12 Z");assert.equal(p.closed,true);assert.equal(p.points.length,4);assert.deepEqual(p.points[0],{x:1,y:2});});
test("parses relative move, line, horizontal and vertical commands",()=>{const [p]=parseSvgPathData("m 2 3 l 4 0 h 3 v 5 z");assert.equal(p.closed,true);assert.deepEqual(p.points.map(({x,y})=>[x,y]),[[2,3],[6,3],[9,3],[9,8]]);});
test("preserves cubic Bezier control handles",()=>{const [p]=parseSvgPathData("M0 0 C 2 0 8 10 10 10");assert.deepEqual(p.points[0].out,{x:2,y:0});assert.deepEqual(p.points[1].in,{x:8,y:10});assert.deepEqual([p.points[1].x,p.points[1].y],[10,10]);});
test("smooth cubic command reflects the previous second control point",()=>{const [p]=parseSvgPathData("M0 0 C 2 0 8 10 10 10 S 18 20 20 20");assert.deepEqual(p.points[1].out,{x:12,y:10});assert.deepEqual(p.points[2].in,{x:18,y:20});});
test("quadratic and smooth quadratic commands convert to cubic handles",()=>{const [p]=parseSvgPathData("M0 0 Q 6 12 12 0 T 24 0");assert.ok(p.points[0].out);assert.ok(p.points[1].in);assert.ok(p.points[1].out);assert.ok(p.points[2].in);assert.deepEqual([p.points[2].x,p.points[2].y],[24,0]);});
test("parses multiple independent subpaths",()=>{const p=parseSvgPathData("M0 0 L10 0 Z M20 20 L30 20");assert.equal(p.length,2);assert.equal(p[0].closed,true);assert.equal(p[1].closed,false);});
test("preserves incoming Bezier handle on a closed path's closing segment",()=>{const [p]=parseSvgPathData("M0 0 L10 0 L10 10 C 8 12 2 12 0 0 Z");assert.deepEqual(p.points[0].in,{x:2,y:12});});
test("converts absolute elliptical arc commands into cubic Bezier segments",()=>{
  const [p]=parseSvgPathData("M0 0 A10 10 0 0 1 10 10");
  assert.equal(p.points.length,2);
  assert.deepEqual([p.points.at(-1).x,p.points.at(-1).y],[10,10]);
  assert.ok(p.points[0].out&&p.points[1].in);
  assert.ok(Number.isFinite(p.points[0].out.x)&&Number.isFinite(p.points[0].out.y));
});
test("supports relative arcs, rotated ellipses and repeated arc parameter groups",()=>{
  const [p]=parseSvgPathData("M5 5 a8 4 30 0 1 12 6 8 4 30 0 0 12 -6");
  assert.ok(p.points.length>=3);
  assert.deepEqual([p.points.at(-1).x,p.points.at(-1).y],[29,5]);
  assert.ok(p.points.some(point=>point.in&&point.out));
});
test("zero-radius arcs become straight segments and coincident endpoints add no geometry",()=>{
  const [p]=parseSvgPathData("M0 0 A0 4 0 0 1 5 5 A4 4 0 0 1 5 5");
  assert.equal(p.points.length,2);
  assert.deepEqual([p.points[1].x,p.points[1].y],[5,5]);
});
test("rejects malformed, non-finite and invalid arc flags",()=>{
  assert.throws(()=>parseSvgPathData("M0 0 L 10"),/Hiányos/);
  assert.throws(()=>parseSvgPathData("M0 0 L 1e999 2"),/hibás karakter|véges/);
  assert.throws(()=>parseSvgPathData("M0 0 A 2 2 0 2 1 5 5"),/csak 0 vagy 1/);
});
