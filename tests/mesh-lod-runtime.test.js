import test from "node:test";
import assert from "node:assert/strict";
import {createLodDistanceThresholds,createLodScreenSpaceDistances} from "../js/meshLodRuntime.js";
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

test("screen-space LOD distances adapt to viewport and camera field of view",()=>{
 const narrow=createLodScreenSpaceDistances(3,10,600,50,[180,90,45]);
 const tall=createLodScreenSpaceDistances(3,10,1200,50,[180,90,45]);
 assert.deepEqual(tall,narrow.map(value=>value*2));
 assert.ok(narrow[0]<narrow[1]&&narrow[1]<narrow[2]);
 assert.throws(()=>createLodScreenSpaceDistances(2,10,600,50,[90,120]),/strictly decreasing/);
});
