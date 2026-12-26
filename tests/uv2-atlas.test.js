import test from "node:test";
import assert from "node:assert/strict";
import {generateUv2Atlas} from "../js/texture/uv2Atlas.js";
test("generates non-overlapping UV2 while preserving existing UV0 and vertex attributes",()=>{
 const source={positions:[0,0,0,1,0,0,0,1,0,1,1,0],indices:[0,1,2,1,3,2],
  uvs:[0,0,1,0,0,1,1,1],normals:[0,0,1,0,0,1,0,0,1,0,0,1],
  vertexColors:[255,0,0,0,255,0,0,0,255,255,255,255]};
 const result=generateUv2Atlas(source,{padding:.02}),mesh=result.mesh;
 assert.equal(result.report.channel,"TEXCOORD_1");
 assert.equal(mesh.uv2.length,mesh.positions.length/3*2);
 assert.equal(mesh.uvs.length,mesh.uv2.length);
 assert.deepEqual(mesh.uvs,[0,0,1,0,0,1,1,1]);
 assert.ok(mesh.uv2.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
 assert.equal(result.report.sourceUv0Preserved,true);
 assert.equal(result.report.uv2Validation.status,"pass");
 assert.equal(result.report.uv2Validation.metrics.overlapPairCount,0);
});
test("generates UV2 when UV0 is missing",()=>{
 const result=generateUv2Atlas({positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2]});
 assert.equal(result.mesh.uv2.length,6);
 assert.equal(result.mesh.uvs,null);
});

test("UV2 atlas converts pixel gutters to normalized padding and validates resolution",()=>{
 const mesh={positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2]};
 const result=generateUv2Atlas(mesh,{resolution:2048,paddingPixels:8,mipLevels:0});
 assert.equal(result.report.resolution,2048);
 assert.equal(result.report.paddingPixels,8);
 assert.equal(result.report.effectivePadding,8/2048);
 assert.throws(()=>generateUv2Atlas(mesh,{resolution:8}),/resolution/);
 assert.throws(()=>generateUv2Atlas(mesh,{resolution:256,paddingPixels:0}),/paddingPixels/);
});

test("UV2 atlas expands base gutter for the selected mip chain",()=>{
 const mesh={positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2]};
 const result=generateUv2Atlas(mesh,{resolution:1024,paddingPixels:4,mipLevels:4});
 assert.equal(result.report.effectivePaddingPixels,64);
 assert.equal(result.report.effectivePadding,64/1024);
 assert.equal(result.report.mipSafe,true);
 const constrained=generateUv2Atlas(mesh,{resolution:64,paddingPixels:8,mipLevels:4});
 assert.equal(constrained.report.requestedMipLevels,4);
 assert.equal(constrained.report.mipLevels,0);
 assert.equal(constrained.report.mipSafe,false);
 assert.equal(constrained.report.effectivePaddingPixels,8);
});

test("UV2 atlas groups coplanar faces into charts and splits sharp edges",()=>{
 const flat={positions:[0,0,0,1,0,0,0,1,0,1,1,0],indices:[0,1,2,1,3,2]};
 const flatResult=generateUv2Atlas(flat,{resolution:256,paddingPixels:1,mipLevels:0});
 assert.equal(flatResult.report.chartCount,1);
 const bent={positions:[0,0,0,1,0,0,0,1,0,0,0,1],indices:[0,1,2,1,0,3]};
 const bentResult=generateUv2Atlas(bent,{resolution:256,paddingPixels:1,mipLevels:0,angleThresholdDegrees:45});
 assert.equal(bentResult.report.chartCount,2);
});
