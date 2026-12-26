import test from "node:test";
import assert from "node:assert/strict";
import {bakeDirectionalLightmap} from "../js/texture/lightmapBaker.js";
const triangle={positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],uv2:[0,0,1,0,0,1],normals:[0,0,1,0,0,1,0,0,1]};
test("bakes ambient plus directional light into UV2 raster",()=>{
 const result=bakeDirectionalLightmap(triangle,{resolution:32,ambient:.2,directional:.8,lightDirection:[0,0,-1]});
 assert.equal(result.width,32);assert.equal(result.height,32);
 assert.equal(result.report.rasterizedTriangleCount,1);
 assert.ok(result.report.coveredTexels>0);\n assert.ok(result.report.dilatedTexels>0);\n assert.equal(result.report.paddingPixels,4);
 const values=[];for(let i=0;i<result.coverage.length;i++)if(result.coverage[i])values.push(result.data[i*4]);
 assert.ok(values.every(value=>value===255));
});
test("validates UV2, resolution and light parameters",()=>{
 assert.throws(()=>bakeDirectionalLightmap({...triangle,uv2:null}),/UV2/);
 assert.throws(()=>bakeDirectionalLightmap(triangle,{resolution:8}),/resolution/);
 assert.throws(()=>bakeDirectionalLightmap(triangle,{ambient:2}),/ambient/);
 assert.throws(()=>bakeDirectionalLightmap({...triangle,indices:[0,1,9]}),/invalid triangle index/);
});
