import test from "node:test";
import assert from "node:assert/strict";
import {createImpostorViewDirections} from "../js/meshImpostorBaker.js";
test("impostor view directions are deterministic and evenly distributed",()=>{
 const views=createImpostorViewDirections(8);
 assert.equal(views.length,8);
 assert.deepEqual(views[0].direction,[1,0,0]);
 assert.ok(Math.abs(views[2].direction[1]-1)<1e-12);
 assert.ok(Math.abs(views[4].direction[0]+1)<1e-12);
 assert.throws(()=>createImpostorViewDirections(3),/4, 32/);
 assert.throws(()=>createImpostorViewDirections(33),/4, 32/);
});
