import test from "node:test";
import assert from "node:assert/strict";
import {createLodDistanceThresholds} from "../js/meshLodRuntime.js";
test("runtime LOD thresholds scale with model radius and increase monotonically",()=>{
 const small=createLodDistanceThresholds(3,10),large=createLodDistanceThresholds(3,100);
 assert.deepEqual(small,[25,45,81]);
 assert.deepEqual(large,[250,450,810]);
 assert.ok(small.every((value,index)=>index===0||value>small[index-1]));
});
test("runtime LOD policy rejects unsafe thresholds",()=>{
 assert.throws(()=>createLodDistanceThresholds(-1,10),/levelCount/);
 assert.throws(()=>createLodDistanceThresholds(2,0),/boundingRadius/);
 assert.throws(()=>createLodDistanceThresholds(2,10,{growth:1}),/multipliers/);
});
