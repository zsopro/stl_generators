import test from "node:test";
import assert from "node:assert/strict";
import {createGenericAsset} from "../js/genericAssetCore.js";
import {estimateMeshWorkingSet,formatWorkingSetBytes,inspectWebGLCapabilities} from "../js/meshWorkingSetBenchmark.js";
const asset=()=>createGenericAsset({id:"memory-source",meshes:[{positions:new Float32Array(9),indices:new Uint32Array([0,1,2]),normals:new Float32Array(9),uvs:new Float32Array(6),vertexColors:new Uint8Array(12)}]});
test("working-set estimator counts retained CPU arrays and renderer buffers",()=>{
 const source=asset(),lod=asset();
 const result=estimateMeshWorkingSet(source,{lodAssets:[lod]});
 assert.equal(result.sourceCpuBytes,36+12+36+24+12);
 assert.equal(result.lodCpuBytes,result.sourceCpuBytes);
 assert.equal(result.gpuUploadBytes,(36+12+36+24+12)*2);
 assert.equal(result.lodCount,1);
 assert.equal(result.measurement,"deterministic-buffer-estimate");
});
test("working-set estimator validates multipliers and formats readable byte units",()=>{
 assert.throws(()=>estimateMeshWorkingSet(asset(),{rendererCopies:5}),/multipliers/);
 assert.throws(()=>estimateMeshWorkingSet(null),/source Generic Asset/);
 assert.equal(formatWorkingSetBytes(1024),"1.00 KiB");
 assert.equal(formatWorkingSetBytes(1024*1024),"1.00 MiB");
});

test("browser device benchmark measures mesh throughput and reports optional capabilities",async()=>{
 const {benchmarkMeshAsset}=await import("../js/meshWorkingSetBenchmark.js");
 let clock=0,yields=0;const progress=[];
 const result=await benchmarkMeshAsset(asset(),{iterations:1,chunkVertices:1024,now:()=>{clock+=2;return clock;},yieldControl:async()=>{yields++;},onProgress:item=>progress.push(item),
  navigatorRef:{hardwareConcurrency:8,deviceMemory:4},performanceRef:{memory:{usedJSHeapSize:1000,jsHeapSizeLimit:4000}}});
 assert.equal(result.measurement,"browser-runtime-mesh-scan");
 assert.equal(result.scannedVertices,3);
 assert.equal(result.scannedTriangles,1);
 assert.equal(result.device.hardwareConcurrency,8);
 assert.equal(result.device.deviceMemoryGiB,4);
 assert.equal(result.device.jsHeapUsedBytes,1000);
 assert.ok(yields>=2);
 assert.ok(progress.length>=3);assert.equal(progress.at(-1).progress,1);assert.equal(progress.at(-1).stage,"complete");
 assert.ok(progress.every((item,index)=>index===0||item.progress>=progress[index-1].progress));
});
test("browser device benchmark supports cancellation and validates settings",async()=>{
 const {benchmarkMeshAsset}=await import("../js/meshWorkingSetBenchmark.js");
 const controller=new AbortController();controller.abort();
 await assert.rejects(benchmarkMeshAsset(asset(),{signal:controller.signal,chunkVertices:1024}),{name:"AbortError"});
 const midRun=new AbortController();await assert.rejects(benchmarkMeshAsset(asset(),{signal:midRun.signal,chunkVertices:1024,yieldControl:async()=>midRun.abort()}),{name:"AbortError"});
 await assert.rejects(benchmarkMeshAsset(asset(),{iterations:0}),/iterations/);
});

test("WebGL capability inspection reports limits and renderer allocation counts without claiming VRAM bytes",()=>{
 const params=new Map([[1,"WebGL 2.0"],[2,"GLSL ES 3.00"],[3,8192],[4,4096],[5,16],[6,32],[7,16],[8,16]]);
 const gl={VERSION:1,SHADING_LANGUAGE_VERSION:2,MAX_TEXTURE_SIZE:3,MAX_RENDERBUFFER_SIZE:4,MAX_VERTEX_ATTRIBS:5,MAX_COMBINED_TEXTURE_IMAGE_UNITS:6,MAX_VERTEX_TEXTURE_IMAGE_UNITS:7,MAX_TEXTURE_IMAGE_UNITS:8,getParameter:key=>params.get(key)};
 const result=inspectWebGLCapabilities({getContext:()=>gl,info:{memory:{geometries:3,textures:2},render:{calls:10,triangles:120}}});
 assert.equal(result.available,true);assert.equal(result.maxTextureSize,8192);assert.equal(result.allocatedGeometryCount,3);assert.equal(result.triangles,120);
 assert.ok(result.limitations.some(value=>value.includes("VRAM")));
 assert.equal(inspectWebGLCapabilities(null).available,false);
});
