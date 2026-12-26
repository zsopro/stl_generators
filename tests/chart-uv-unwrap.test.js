import test from "node:test";
import assert from "node:assert/strict";
import {unwrapUvCharts} from "../js/texture/chartUvUnwrap.js";

test("joins adjacent coplanar faces into one chart",()=>{
 const mesh={positions:[0,0,0,1,0,0,0,1,0,1,1,0],indices:[0,1,2,1,3,2]};
 const result=unwrapUvCharts(mesh,{padding:.01});
 assert.equal(result.report.chartCount,1);
 assert.equal(result.report.sourceTriangleCount,2);
 assert.equal(result.mesh.indices.length,6);
 assert.equal(result.mesh.sourceVertexIndices.length,result.mesh.positions.length/3);
 assert.ok(result.mesh.uvs.every(value=>Number.isFinite(value)&&value>=0&&value<=1));
});

test("splits faces at a sharp edge and respects max chart size",()=>{
 const bent={positions:[0,0,0,1,0,0,0,1,0,0,0,1],indices:[0,1,2,1,0,3]};
 const split=unwrapUvCharts(bent,{angleThresholdDegrees:45});
 assert.equal(split.report.chartCount,2);
 const limited=unwrapUvCharts({positions:[0,0,0,1,0,0,0,1,0,1,1,0],indices:[0,1,2,1,3,2]},{maxChartFaces:1});
 assert.equal(limited.report.chartCount,2);
});

test("rejects malformed or degenerate geometry",()=>{
 assert.throws(()=>unwrapUvCharts({positions:[0,0,0,1,0,0,2,0,0],indices:[0,1,2]}),/degenerate/);
 assert.throws(()=>unwrapUvCharts({positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,3]}),/invalid index/);
});


test("preserves material table and per-triangle assignments through UV chart unwrap",()=>{
 const mesh={positions:[0,0,0,1,0,0,0,1,0,1,1,0],indices:[0,1,2,1,3,2],
  materials:[{name:"Red",color:"#FF0000"},{name:"Blue",color:"#0000FF"}],triangleMaterials:[0,1]};
 const result=unwrapUvCharts(mesh,{padding:.01});
 assert.deepEqual(result.mesh.materials,mesh.materials);
 assert.deepEqual(Array.from(result.mesh.triangleMaterials),[0,1]);
});

test("UV distortion audit reports conformal and stretched triangle quality",async()=>{
 const {auditUvDistortion}=await import("../js/texture/chartUvUnwrap.js");
 const planar={positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],uvs:[0,0,1,0,0,1]};
 const exact=auditUvDistortion(planar);
 assert.equal(exact.degenerateUvTriangles,0);
 assert.ok(exact.maxAngleErrorDegrees<1e-6);
 const stretched=auditUvDistortion({...planar,uvs:[0,0,2,0,0,1]});
 assert.ok(stretched.maxAngleErrorDegrees>1);
 assert.ok(stretched.areaScaleRatio>=1);
});
