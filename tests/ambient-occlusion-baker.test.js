import test from "node:test";
import assert from "node:assert/strict";
import {bakeAmbientOcclusionLightmap} from "../js/texture/ambientOcclusionBaker.js";
test("AO bake returns bright unoccluded surface and reports complete bounded sampling",()=>{
 const mesh={positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],uv2:[0,0,1,0,0,1],normals:[0,0,1,0,0,1,0,0,1]};
 const result=bakeAmbientOcclusionLightmap(mesh,{resolution:32,samples:8,maxRayTriangleTests:1000,paddingPixels:1});
 assert.equal(result.report.status,"complete");
 assert.equal(result.report.rayCount,24);
 assert.ok(result.report.coveredTexels>0);
 for(let i=0;i<result.coverage.length;i++)if(result.coverage[i]===1)assert.equal(result.data[i*4],255);
});
test("AO bake detects an occluding triangle and returns incomplete on ray budget exhaustion",()=>{
 const mesh={positions:[0,0,0,1,0,0,0,1,0, 0,0,.1,0,1,.1,1,0,.1],
  indices:[0,1,2,3,4,5],uv2:[0,0,.4,0,0,.4, .6,.6,1,.6,.6,1],
  normals:[0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1]};
 const result=bakeAmbientOcclusionLightmap(mesh,{resolution:32,samples:8,maxRayTriangleTests:10000,paddingPixels:0});
 assert.equal(result.report.status,"complete");
 assert.ok(result.report.rayTriangleTests>0);
 assert.ok(result.report.bvhNodeCount>0);
 assert.ok(Array.from(result.coverage).some((covered,index)=>covered===1&&result.data[index*4]<255));
 const limited=bakeAmbientOcclusionLightmap(mesh,{resolution:32,samples:8,maxRayTriangleTests:1,paddingPixels:0});
 assert.equal(limited.report.status,"incomplete");
 assert.ok(limited.report.bvhNodeCount>0);
 assert.equal(limited.report.complete,false);
});
test("AO baker validates UV2, samples and ray budget",()=>{
 const mesh={positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],uv2:[0,0,1,0,0,1]};
 assert.throws(()=>bakeAmbientOcclusionLightmap({...mesh,uv2:null}),/UV2/);
 assert.throws(()=>bakeAmbientOcclusionLightmap(mesh,{samples:2}),/samples/);
 assert.throws(()=>bakeAmbientOcclusionLightmap(mesh,{maxRayTriangleTests:0}),/maxRayTriangleTests/);
});

test("AO budget exhaustion leaves unprocessed vertices neutral and validates indices",()=>{
 const mesh={positions:[0,0,0,1,0,0,0,1,0, .2,.2,-1,.3,.3,-2],indices:[0,1,2],uv2:[0,0,1,0,0,1,.5,.5,.6,.6],normals:[0,0,1,0,0,1,0,0,1,0,0,1,0,0,1]};
 const result=bakeAmbientOcclusionLightmap(mesh,{resolution:32,samples:8,maxRayTriangleTests:1,paddingPixels:0});
 assert.equal(result.report.complete,false);
 assert.equal(result.report.processedVertices,3);
 assert.equal(result.report.unprocessedVertices,2);
 assert.ok(Array.from(result.data).length>0);
 assert.throws(()=>bakeAmbientOcclusionLightmap({...mesh,indices:[0,1,9]}),/invalid triangle index/);
 assert.throws(()=>bakeAmbientOcclusionLightmap({...mesh,positions:[0,0,0,NaN,0,0,0,1,0,0,0,1]}),/positions must be finite/);
});

test("AO dilation expands the gutter to the requested mip level",()=>{
 const mesh={positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],uv2:[0,0,1,0,0,1],normals:[0,0,1,0,0,1,0,0,1]};
 const result=bakeAmbientOcclusionLightmap(mesh,{resolution:64,samples:4,maxRayTriangleTests:1000,paddingPixels:1,mipLevels:3});
 assert.equal(result.report.effectivePaddingPixels,8);
 assert.equal(result.report.mipLevels,3);
 assert.throws(()=>bakeAmbientOcclusionLightmap(mesh,{resolution:32,paddingPixels:4,mipLevels:4}),/padding/);
});
