import test from "node:test";
import assert from "node:assert/strict";
import { booleanCompoundPaths, polygonBooleanAdapter } from "../js/vector/polygonBoolean.js";

const square=(id,x1,y1,x2,y2)=>({id,type:"compoundPath",rings:[
  {id:id+"-outer",role:"outer",parentRingId:null,points:[{x:x1,y:y1},{x:x2,y:y1},{x:x2,y:y2},{x:x1,y:y2}]}
]});
const ring=(id,role,parentRingId,coords)=>({id,role,parentRingId,points:coords.map(([x,y])=>({x,y}))});
const withHole=()=>({id:"donut",type:"compoundPath",rings:[
  ring("outer","outer",null,[[0,0],[20,0],[20,20],[0,20]]),
  ring("hole","hole","outer",[[5,5],[5,10],[10,10],[10,5]])
]});
const backendReturning=(result,seen)=>({
  union(...args){seen.args=args;return result;},
  difference(...args){seen.args=args;return result;},
  intersection(...args){seen.args=args;return result;}
});

test("adapter exposes only the three supported compoundPath operations",()=>{
  assert.deepEqual(polygonBooleanAdapter.operations,["union","subtract","intersect"]);
  assert.equal(polygonBooleanAdapter.inputType,"compoundPath");
});
test("Boolean input bridge preserves outer and hole rings and closes GeoJSON rings",async()=>{
  const seen={},result=[[[[0,0],[20,0],[20,20],[0,20],[0,0]],[[5,5],[5,10],[10,10],[10,5],[5,5]]]];
  await booleanCompoundPaths([withHole(),square("clip",30,30,40,40)],"union",{backend:backendReturning(result,seen)});
  assert.equal(seen.args[0].length,1);
  assert.equal(seen.args[0][0].length,2);
  assert.deepEqual(seen.args[0][0][0][0],[0,0]);
  assert.deepEqual(seen.args[0][0][0].at(-1),[0,0]);
});
test("union, subtract and intersect map to backend methods and preserve multipolygon output",async()=>{
  const result=[[[[0,0],[10,0],[10,10],[0,10],[0,0]]],[[[20,0],[30,0],[30,10],[20,10],[20,0]]]];
  for(const [operation,method] of [["union","union"],["subtract","difference"],["intersect","intersection"]]){
    const seen={},out=await booleanCompoundPaths([square("a",0,0,10,10),square("b",20,0,30,10)],operation,{backend:backendReturning(result,seen),idPrefix:"boolean"});
    assert.equal(seen.args.length,2);
    assert.equal(out.compoundPaths.length,2);
    assert.equal(out.compoundPaths[1].rings[0].id,"boolean-1-ring-0");
    assert.equal(out.operation,operation);
  }
});
test("empty Boolean result is represented explicitly, not as invalid geometry",async()=>{
  const out=await booleanCompoundPaths([square("a",0,0,10,10),square("b",20,20,30,30)],"intersect",{backend:backendReturning([], {})});
  assert.equal(out.valid,true);assert.equal(out.empty,true);assert.deepEqual(out.compoundPaths,[]);
});
test("invalid inputs and malformed backend results are rejected",async()=>{
  const invalid=square("bad",0,0,10,10);invalid.rings[0].points[2].x=NaN;
  await assert.rejects(()=>booleanCompoundPaths([invalid,square("b",0,0,2,2)],"union",{backend:backendReturning([], {})}),/érvénytelen|véges/i);
  await assert.rejects(()=>booleanCompoundPaths([square("a",0,0,10,10),square("b",0,0,2,2)],"union",{backend:backendReturning([[[[0,0],[1,1]]]], {})}),/három pont|gyűrű/i);
  await assert.rejects(()=>booleanCompoundPaths([square("a",0,0,10,10)],"union",{backend:backendReturning([], {})}),/legalább két/);
});
test("result validation rejects a hole that is not contained by its outer ring",async()=>{
  const invalid=[[[[0,0],[10,0],[10,10],[0,10],[0,0]],[[20,20],[20,25],[25,25],[25,20],[20,20]]]];
  await assert.rejects(()=>booleanCompoundPaths([square("a",0,0,10,10),square("b",20,20,30,30)],"union",{backend:backendReturning(invalid,{})}),/topológiailag érvénytelen/);
});


import polygonClipping from "polygon-clipping";

const netArea=paths=>paths.reduce((sum,path)=>sum+path.rings.reduce((area,r)=>area+(r.role==="outer"?1:-1)*Math.abs(r.points.reduce((a,p,i)=>{const q=r.points[(i+1)%r.points.length];return a+p.x*q.y-q.x*p.y;},0)/2),0),0);

test("REAL backend: union merges overlapping rectangles and returns expected area",async()=>{
 const out=await booleanCompoundPaths([square("a",0,0,10,10),square("b",5,0,15,10)],"union",{backend:polygonClipping});
 assert.equal(out.compoundPaths.length,1);assert.equal(netArea(out.compoundPaths),150);
});
test("REAL backend: intersection returns only the shared overlap",async()=>{
 const out=await booleanCompoundPaths([square("a",0,0,10,10),square("b",5,0,15,10)],"intersect",{backend:polygonClipping});
 assert.equal(out.compoundPaths.length,1);assert.equal(netArea(out.compoundPaths),50);
});
test("REAL backend: subtraction creates and validates an interior hole",async()=>{
 const out=await booleanCompoundPaths([square("a",0,0,20,20),square("b",5,5,15,15)],"subtract",{backend:polygonClipping});
 assert.equal(out.compoundPaths.length,1);assert.equal(out.compoundPaths[0].rings.length,2);
 assert.equal(out.compoundPaths[0].rings[1].role,"hole");assert.equal(netArea(out.compoundPaths),300);
});
test("REAL backend: disjoint union returns separate components",async()=>{
 const out=await booleanCompoundPaths([square("a",0,0,10,10),square("b",20,0,30,10)],"union",{backend:polygonClipping});
 assert.equal(out.compoundPaths.length,2);assert.equal(netArea(out.compoundPaths),200);
});
test("REAL backend: edge-touching union produces one valid region",async()=>{
 const out=await booleanCompoundPaths([square("a",0,0,10,10),square("b",10,0,20,10)],"union",{backend:polygonClipping});
 assert.equal(out.compoundPaths.length,1);assert.equal(netArea(out.compoundPaths),200);
});
test("REAL backend: subtraction supports multiple cutter operands",async()=>{
 const out=await booleanCompoundPaths([square("subject",0,0,30,10),square("c1",5,0,10,10),square("c2",20,0,25,10)],"subtract",{backend:polygonClipping});
 assert.equal(netArea(out.compoundPaths),200);
});
test("REAL backend: pre-existing donut topology survives disjoint union",async()=>{
 const donut={id:"donut",type:"compoundPath",rings:[
  {id:"outer",role:"outer",parentRingId:null,points:[{x:0,y:0},{x:20,y:0},{x:20,y:20},{x:0,y:20}]},
  {id:"hole",role:"hole",parentRingId:"outer",points:[{x:5,y:5},{x:5,y:10},{x:10,y:10},{x:10,y:5}]}
 ]};
 const out=await booleanCompoundPaths([donut,square("other",30,0,40,10)],"union",{backend:polygonClipping});
 assert.equal(out.compoundPaths.length,2);assert.equal(out.compoundPaths[0].rings.length,2);
 assert.equal(netArea(out.compoundPaths),475);
});


test("Boolean result IDs use an explicit prefix when supplied",async()=>{
 const out=await booleanCompoundPaths([square("a",0,0,10,10),square("b",20,0,30,10)],"union",{backend:polygonClipping,idPrefix:"fixture-boolean"});
 assert.equal(out.compoundPaths[0].id,"fixture-boolean-0");
 assert.equal(out.compoundPaths[0].rings[0].id,"fixture-boolean-0-ring-0");
});
test("separate Boolean operations receive collision-resistant result IDs",async()=>{
 const operands=[square("a",0,0,10,10),square("b",20,0,30,10)];
 const first=await booleanCompoundPaths(operands,"union",{backend:polygonClipping});
 const second=await booleanCompoundPaths(operands,"union",{backend:polygonClipping});
 assert.notEqual(first.compoundPaths[0].id,second.compoundPaths[0].id);
 assert.notEqual(first.compoundPaths[0].rings[0].id,second.compoundPaths[0].rings[0].id);
});
test("Boolean result rejects an explicitly empty ID prefix",async()=>{
 await assert.rejects(()=>booleanCompoundPaths([square("a",0,0,10,10),square("b",20,0,30,10)],"union",{backend:polygonClipping,idPrefix:"  "}),/nem lehet üres/);
});
