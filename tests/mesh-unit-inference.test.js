import test from "node:test";
import assert from "node:assert/strict";
import {inferMeshUnit} from "../js/meshUnitInference.js";
test("unit inference is non-destructive and explicitly requires confirmation",()=>{
 const mesh={positions:[0,0,0,10,0,0,0,10,0]};
 const before=[...mesh.positions],result=inferMeshUnit(mesh);
 assert.ok(result.candidates.length===5);
 assert.equal(result.requiresUserConfirmation,true);
 assert.equal(result.suggestedUnit,null);
 assert.equal(result.coordinatesChanged,false);
 assert.equal(result.warning.includes("bizonytalan"),true);
 assert.deepEqual(mesh.positions,before);
});
test("unit inference rejects malformed and non-finite coordinate buffers",()=>{
 assert.throws(()=>inferMeshUnit({positions:[0,1]}),/XYZ/);
 assert.throws(()=>inferMeshUnit({positions:[0,0,0,Infinity,1,1]}),/véges/);
});
