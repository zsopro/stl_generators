import test from "node:test";
import assert from "node:assert/strict";
import {bakeDirectionalLightmap} from "../js/texture/lightmapBaker.js";
const triangle={positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],uv2:[0,0,1,0,0,1],normals:[0,0,1,0,0,1,0,0,1]};
test("bakes ambient plus directional light into UV2 raster",()=>{
 const result=bakeDirectionalLightmap(triangle,{resolution:32,ambient:.2,directional:.8,lightDirection:[0,0,-1]});
 assert.equal(result.width,32);assert.equal(result.height,32);
 assert.equal(result.report.rasterizedTriangleCount,1);
 assert.ok(result.report.coveredTexels>0);
 assert.ok(result.report.dilatedTexels>0);
 assert.equal(result.report.paddingPixels,4);
 assert.equal(result.report.mipLevels,0);
 assert.equal(result.report.effectivePaddingPixels,4);
 const values=[];for(let i=0;i<result.coverage.length;i++)if(result.coverage[i])values.push(result.data[i*4]);
 assert.ok(values.every(value=>value===255));
});
test("validates UV2, resolution and light parameters",()=>{
 assert.throws(()=>bakeDirectionalLightmap({...triangle,uv2:null}),/UV2/);
 assert.throws(()=>bakeDirectionalLightmap(triangle,{resolution:8}),/resolution/);
 assert.throws(()=>bakeDirectionalLightmap(triangle,{ambient:2}),/ambient/);
 assert.throws(()=>bakeDirectionalLightmap({...triangle,indices:[0,1,9]}),/invalid triangle index/);
});

test("lightmap gutter scales for the requested mip chain and rejects impossible padding",()=>{
 const result=bakeDirectionalLightmap(triangle,{resolution:64,paddingPixels:1,mipLevels:3});
 assert.equal(result.report.effectivePaddingPixels,8);
 assert.equal(result.report.mipSafe,true);
 assert.ok(result.report.dilatedTexels>0);
 assert.throws(()=>bakeDirectionalLightmap(triangle,{resolution:32,paddingPixels:4,mipLevels:4}),/padding/);
});
test("lightmap gutter dilation stays within UV2 chart ownership and avoids cross-chart color bleed",()=>{
 const mesh={positions:[0,0,0,1,0,0,0,1,0, 2,0,0,3,0,0,2,1,0],
  indices:[0,1,2,3,4,5],uv2:[.1,.1,.3,.1,.1,.3,.35,.1,.55,.1,.35,.3],
  normals:[0,0,1,0,0,1,0,0,1, 0,0,-1,0,0,-1,0,0,-1]};
 const result=bakeDirectionalLightmap(mesh,{resolution:64,ambient:0,directional:1,lightDirection:[0,0,-1],paddingPixels:5});
 assert.equal(result.report.chartCount,2);
 assert.equal(result.report.bleedSafe,true);
 for(let i=0;i<result.coverage.length;i++){
  if(result.coverage[i]===1||result.coverage[i]===2){
   const owner=result.chartOwners[i],value=result.data[i*4];
   assert.ok(owner===0||owner===1);
   assert.equal(value,owner===0?255:0);
  }
 }
});
test("lightmap reports UV2 texel overlaps between disconnected charts",()=>{
 const mesh={positions:[0,0,0,1,0,0,0,1,0, 2,0,0,3,0,0,2,1,0],
  indices:[0,1,2,3,4,5],uv2:[.1,.1,.3,.1,.1,.3,.1,.1,.3,.1,.1,.3]};
 const result=bakeDirectionalLightmap(mesh,{resolution:64,paddingPixels:0});
 assert.equal(result.report.chartCount,2);
 assert.ok(result.report.overlapTexelCount>0);
 assert.equal(result.report.bleedSafe,false);
});
test("lightmap rejects UV2 coordinates outside the atlas instead of clipping them",()=>{
 assert.throws(()=>bakeDirectionalLightmap({...triangle,uv2:[-.1,0,1,0,0,1]}),/inside the 0..1 atlas/);
});
