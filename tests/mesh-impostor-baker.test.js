import test from "node:test";
import assert from "node:assert/strict";
import {createImpostorViewDirections} from "../js/meshImpostorBaker.js";
test("impostor views deterministically cover the full sphere",()=>{
 const views=createImpostorViewDirections(12);
 assert.equal(views.length,12);
 assert.deepEqual(views,createImpostorViewDirections(12));
 const zs=views.map(view=>view.direction[2]);
 assert.ok(Math.min(...zs)<-.8);
 assert.ok(Math.max(...zs)>.8);
 assert.ok(Math.abs(zs.reduce((sum,value)=>sum+value,0))<1e-10);
 for(const view of views){
  assert.ok(Math.abs(Math.hypot(...view.direction)-1)<1e-12);
  assert.ok(view.elevation>=-Math.PI/2&&view.elevation<=Math.PI/2);
 }
 assert.throws(()=>createImpostorViewDirections(3),/4, 32/);
 assert.throws(()=>createImpostorViewDirections(33),/4, 32/);
});
