import test from "node:test";
import assert from "node:assert/strict";
import {normalizeCompoundPath,inspectCompoundPath,compoundPathGeometryAdapter} from "../js/vector/compoundPathGeometry.js";

const sample=()=>({id:"shape",type:"compoundPath",rings:[
  {id:"outer",role:"outer",parentRingId:null,points:[{x:0,y:0},{x:20,y:0},{x:20,y:20},{x:0,y:20},{x:0,y:0}]},
  {id:"hole",role:"hole",parentRingId:"outer",points:[{x:5,y:5},{x:5,y:10},{x:10,y:10},{x:10,y:5}]}
]});
test("compound path normalization is non-mutating and removes repeated closure point",()=>{
  const source=sample(),normalized=normalizeCompoundPath(source);
  assert.equal(source.rings[0].points.length,5);
  assert.equal(normalized.rings[0].points.length,4);
  assert.equal(normalized.rings[1].points.length,4);
});
test("compound geometry inspection delegates validity and reports ring metrics",()=>{
  const result=inspectCompoundPath(sample());
  assert.equal(result.valid,true);
  assert.equal(result.rings.length,2);
  assert.equal(result.rings[0].area,400);
  assert.equal(result.rings[0].perimeter,80);
  assert.deepEqual(result.bounds,{x:0,y:0,w:20,h:20,minX:0,minY:0,maxX:20,maxY:20});
  assert.equal(compoundPathGeometryAdapter.tolerance,1e-8);
});
test("compound adapter reports invalid topology without replacing validator diagnostics",()=>{
  const input=sample();input.rings[1].parentRingId="missing";
  const result=inspectCompoundPath(input);
  assert.equal(result.valid,false);
  assert.ok(result.errors.some(message=>message.includes("szülőgyűrű")));
});
