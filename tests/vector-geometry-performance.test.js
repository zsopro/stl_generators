import test from "node:test";
import assert from "node:assert/strict";
import {pathSegments,polylineLength,boundsOfPoints} from "../js/vector/geometry.js";
import {validateCompoundPath} from "../js/vector/compoundPathValidator.js";

test("large open paths retain deterministic segment counts and bounds",()=>{
  const points=Array.from({length:20000},(_,i)=>({x:i,y:Math.sin(i/100)}));
  const segments=pathSegments(points);
  assert.equal(segments.length,19999);
  assert.equal(segments[0].index,0);
  assert.equal(segments.at(-1).index,19998);
  assert.equal(boundsOfPoints(points).minX,0);
  assert.equal(boundsOfPoints(points).maxX,19999);
  assert.ok(polylineLength(points)>19999);
});
test("large compound rings pass the spatially-pruned topology validator",()=>{
  const count=4096,points=Array.from({length:count},(_,i)=>{
    const angle=2*Math.PI*i/count;
    return{x:100*Math.cos(angle),y:100*Math.sin(angle)};
  });
  const result=validateCompoundPath({type:"compoundPath",rings:[{id:"outer",role:"outer",parentRingId:null,points}]});
  assert.equal(result.valid,true,result.errors.join("; "));
  assert.equal(result.rings[0].pointCount,count);
});
