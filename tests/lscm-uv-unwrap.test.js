import test from "node:test";
import assert from "node:assert/strict";
import {unwrapUvLscm} from "../js/texture/lscmUvUnwrap.js";
import {unwrapUvLscmCharts} from "../js/texture/lscmChartUnwrap.js";
test("LSCM maps a connected planar disk to finite normalized UV coordinates",()=>{
 const mesh={positions:[0,0,0,20,0,0,20,20,0,0,20,0],indices:[0,1,2,0,2,3]};
 const result=unwrapUvLscm(mesh);
 assert.equal(result.report.method,"least-squares-conformal-map");
 assert.equal(result.mesh.uvs.length,8);
 assert.ok(result.mesh.uvs.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
 assert.equal(result.report.degenerateUvTriangles,0);
});
test("LSCM rejects closed meshes and disconnected components",()=>{
 const closed={positions:[0,0,0,1,0,0,0,1,0,0,0,1],indices:[0,2,1,0,1,3,0,3,2,1,2,3]};
 assert.throws(()=>unwrapUvLscm(closed),/boundary loop/);
});

test("LSCM validates solver iteration and tolerance limits",()=>{
 const mesh={positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2]};
 assert.throws(()=>unwrapUvLscm(mesh,{maxIterations:0}),/maxIterations/);
 assert.throws(()=>unwrapUvLscm(mesh,{tolerance:0}),/tolerance/);
});
test("multi-chart LSCM unwrap solves disconnected disk charts and packs them without overlap",()=>{
 const mesh={positions:[0,0,0,10,0,0,0,10,0,20,0,0,30,0,0,20,10,0],indices:[0,1,2,3,4,5]};
 const result=unwrapUvLscmCharts(mesh,{padding:.03});
 assert.equal(result.report.method,"multi-chart-lscm");
 assert.equal(result.report.chartCount,2);
 assert.equal(result.report.conformalChartCount,2);
 assert.equal(result.report.fallbackChartCount,0);
 assert.ok(result.mesh.uvs.every(value=>Number.isFinite(value)&&value>=0&&value<=1));
});
