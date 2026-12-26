import test from "node:test";
import assert from "node:assert/strict";
import {assessMeshSelfIntersections} from "../quality_assessment_engine/adapters/meshSelfIntersectionAdapter.js";
const mesh=(positions,indices)=>({positions:new Float64Array(positions),indices:new Uint32Array(indices)});
test("separate triangles pass bounded 3D self-intersection assessment",()=>{const r=assessMeshSelfIntersections(mesh([0,0,0,1,0,0,0,1,0, 3,0,0,4,0,0,3,1,0],[0,1,2,3,4,5]));assert.equal(r.status,"pass");assert.equal(r.coverage.complete,true);assert.equal(r.metrics.intersectionPairCount,0);});
test("crossing non-adjacent triangles are blocked",()=>{const r=assessMeshSelfIntersections(mesh([-1,0,0,1,0,0,0,1,0, 0,-1,-1,0,1,1,0,1,-1],[0,1,2,3,4,5]));assert.equal(r.status,"blocked");assert.equal(r.metrics.intersectionPairCount,1);assert.equal(r.findings[0].severity,"critical");});
test("coplanar candidate pairs are incomplete rather than false pass",()=>{const r=assessMeshSelfIntersections(mesh([0,0,0,2,0,0,0,2,0, 1,0,0,3,0,0,1,2,0],[0,1,2,3,4,5]));assert.equal(r.status,"incomplete");assert.equal(r.coverage.complete,false);});
test("pair budget exhaustion is incomplete",()=>{const p=[],ix=[];for(let i=0;i<5;i++){const o=p.length/3;p.push(0,0,0,1,0,0,0,1,0);ix.push(o,o+1,o+2);}const r=assessMeshSelfIntersections(mesh(p,ix),{maxTrianglePairs:1});assert.equal(r.status,"incomplete");assert.equal(r.coverage.complete,false);});
test("invalid triangle indices are rejected",()=>{assert.throws(()=>assessMeshSelfIntersections(mesh([0,0,0,1,0,0,0,1,0],[0,1,3]),{}),/Érvénytelen csúcsindex/);});
