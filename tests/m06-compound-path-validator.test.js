import test from "node:test";
import assert from "node:assert/strict";
import { validateCompoundPath } from "../js/vector/compoundPathValidator.js";

const ring=(id,role,points,parentRingId=null)=>({id,role,points,parentRingId});
const square=(x1,y1,x2,y2)=>[{x:x1,y:y1},{x:x2,y:y1},{x:x2,y:y2},{x:x1,y:y2}];

test("M06.13 validator accepts a contained hole with explicit parent",()=>{
 const result=validateCompoundPath({type:"compoundPath",rings:[ring("outer","outer",square(0,0,10,10)),ring("hole","hole",square(3,3,7,7),"outer")]});
 assert.equal(result.valid,true);
 assert.equal(result.rings.length,2);
});
test("M06.13 validator rejects self-intersecting rings",()=>{
 const bowtie=[{x:0,y:0},{x:10,y:10},{x:0,y:10},{x:10,y:0}];
 const result=validateCompoundPath({type:"compoundPath",rings:[ring("bowtie","outer",bowtie)]});
 assert.equal(result.valid,false);
 assert.ok(result.errors.some(error=>error.includes("önmetsző")));
});
test("M06.13 validator rejects holes outside their parent and crossing rings",()=>{
 const result=validateCompoundPath({type:"compoundPath",rings:[ring("outer","outer",square(0,0,10,10)),ring("hole","hole",square(12,12,14,14),"outer")]});
 assert.equal(result.valid,false);
 assert.ok(result.errors.some(error=>error.includes("kívül")||error.includes("belül")));
});
test("M06.13 validator reports short edges as warnings without mutating geometry",()=>{
 const points=square(0,0,10,10),compound={type:"compoundPath",rings:[ring("outer","outer",points)]};
 const before=JSON.stringify(compound),result=validateCompoundPath(compound,{minEdgeLengthMm:11});
 assert.equal(result.valid,true);
 assert.equal(result.warnings.length,1);
 assert.equal(JSON.stringify(compound),before);
});

test("M06.13 validator rejects nested outer rings that would invert even-odd fill",()=>{
 const result=validateCompoundPath({type:"compoundPath",rings:[ring("outer-a","outer",square(0,0,20,20)),ring("outer-b","outer",square(5,5,10,10))]});
 assert.equal(result.valid,false);
 assert.ok(result.errors.some(error=>error.includes("nem ágyazódhatnak")));
});

test("M06.13 validator rejects null ring entries without throwing",()=>{
 const result=validateCompoundPath({type:"compoundPath",rings:[null]});
 assert.equal(result.valid,false);
 assert.ok(result.errors.some(error=>error.includes("érvénytelen gyűrűbejegyzést")));
});
test("M06.13 validator rejects a hole nested inside another hole",()=>{
 const result=validateCompoundPath({type:"compoundPath",rings:[
  ring("outer","outer",square(0,0,20,20)),
  ring("hole-a","hole",square(2,2,18,18),"outer"),
  ring("hole-b","hole",square(5,5,10,10),"outer")
 ]});
 assert.equal(result.valid,false);
 assert.ok(result.errors.some(error=>error.includes("másik lyukba")));
});
